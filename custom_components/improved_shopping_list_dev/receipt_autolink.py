"""Private, conservative catalog enrichment for previously unknown receipt lines."""
from copy import deepcopy
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
import re
import time

from homeassistant.exceptions import HomeAssistantError

from .catalog import CatalogError, normalized_name
from .const import DOMAIN
from .price_sources import PriceError
from .product_references import reference_from_line, matching_reference, SCALES
from .store_location import mercadona_language, mercadona_location
from .store_search import StoreSearch


def cents(value):
    if type(value) not in (int, float):
        return None
    try:
        amount = Decimal(str(value))
        return int((amount * 100).quantize(Decimal(1), rounding=ROUND_HALF_UP)) if amount.is_finite() and amount > 0 else None
    except (InvalidOperation, ValueError):
        return None


def search_details(description):
    packs = re.findall(r"\bP\s*([1-9]\d{0,2})\b", description, re.I)
    query = re.sub(r"\bP\s*[1-9]\d{0,2}\b", " ", description, flags=re.I).strip()
    packet = bool(re.search(r"\s+SOBRE$", query, re.I))
    if packet:
        query = re.sub(r"\s+SOBRE$", "", query, flags=re.I)
    if re.search(r"\b(llet|leche)\b", query, re.I):
        query = re.sub(r"\bsemi\b", "semidesnatada", query, flags=re.I)
    return " ".join(query.split()), {int(count) for count in packs}, packet


def comparable_line(line):
    return (cents(line.get("unit_price")) is not None and type(line.get("count")) in (int, float)
            and line["count"] >= 1 and float(line["count"]).is_integer()
            and not any(line.get(key) for key in ("ticket_measure_price", "manual_measure_price", "quantity_estimated")))


def safe_candidate(line, candidates):
    """Saving a permanent association requires more than one matching price."""
    if not comparable_line(line) or not candidates or any(not item.get("search_complete") for item in candidates):
        return None
    matches = {item["url"]: item for item in candidates if cents(item.get("price")) == cents(line["unit_price"])
               and (not item.get("approximate") or item.get("fixed_unit_price") is True)}
    if len(matches) != 1:
        return None
    item = next(iter(matches.values()))
    query, packs, packet = search_details(line["description"])
    if len(packs) > 1 or packs and item.get("pack_units") not in packs:
        return None
    if packet and normalized_name(item.get("packaging", "")) not in ("paquet", "paquete", "sobre"):
        return None
    if line.get("pack_quantity") is not None:
        wanted, found = SCALES.get(line.get("pack_unit")), SCALES.get(item.get("content_unit"))
        if not wanted or not found or wanted[0] != found[0] or item.get("content_quantity") is None:
            return None
        if abs(line["pack_quantity"] * wanted[1] - item["content_quantity"] * found[1]) > 1e-6:
            return None
    aliases = {"llet": "leche", "formatge": "queso", "choc": "xocolata", "divertida": "divertides", "pol": "pols"}
    ignored = {"de", "del", "en", "amb", "la", "el", "i", "y", "d", "con"}
    def words(value):
        return {aliases.get(word, word) for word in re.findall(r"[a-z0-9]+", normalized_name(value)) if word not in ignored}
    wanted, found = words(query), words(item.get("name", ""))
    # Prefix matching expands printed abbreviations, but never discards descriptors.
    if len(wanted) < 2 or not all(word in found or len(word) >= 3 and any(token.startswith(word) for token in found) for word in wanted):
        return None
    return item


class ReceiptAutoLink:
    def autolink_enabled(self):
        account = self.hass.data.get(DOMAIN, {}).get("mercadona_account")
        return bool(account and getattr(account, "auto_link", False))

    async def _auto_link_lines(self, receipt, *, force=False):
        if receipt["store"] != "mercadona" or not (force or self.autolink_enabled()):
            return
        async with self._autolink_lock:
            runtime = self.hass.data.get(DOMAIN, {})
            search = runtime.setdefault("store_search", StoreSearch(self.hass))
            lookup = runtime.get("option_lookup")
            if not lookup:
                return
            location = deepcopy(mercadona_location(self.hass))
            language = mercadona_language(self.hass)
            started = time.monotonic()
            for line in receipt["lines"]:
                if line.get("matched") or line.get("discarded") or line.get("auto_link_rejected") or not comparable_line(line):
                    continue
                if time.monotonic() - started > 120:
                    receipt["autolink_notice"] = "Quedan líneas pendientes. Puedes continuar con Buscar productos pendientes."
                    break
                if (not force and not self.autolink_enabled()) or not runtime.get("active", True):
                    break
                try:
                    # Previously learned links win, including a different line in this batch.
                    alias = self.stock.receipts["aliases"].get("mercadona:" + normalized_name(line["description"]))
                    product = next((p for p in self.stock.catalog.products if alias and p["id"] == alias["product_id"]), None)
                    if product and alias.get("reference_id"):
                        ref = matching_reference(product, "mercadona", {"reference_id":alias["reference_id"]})
                        if ref and ref.get("active") is False:
                            continue
                    option = None
                    if not product:
                        query, _, _ = search_details(line["description"])
                        result = await search.async_search(query, "mercadona")
                        group = next((g for g in result["results"] if g["store"] == "mercadona"), {})
                        first = query.split()[0] if query else ""
                        if not group.get("error") and not group.get("candidates") and first != query and len(first) >= 3 and first.isalpha():
                            result = await search.async_search(first, "mercadona")
                            group = next((g for g in result["results"] if g["store"] == "mercadona"), {})
                        if group.get("error"):
                            receipt["autolink_notice"] = "No se ha podido completar la búsqueda. Puedes reintentarlo con Buscar productos pendientes."
                            break
                        candidate = safe_candidate(line, group.get("candidates", []))
                        if not candidate:
                            continue
                        option = await lookup.retrieve(candidate["url"], "mercadona")
                        if (cents(option.get("unit_price", option.get("price"))) != cents(line["unit_price"])
                                or option.get("reference_id") != candidate.get("reference_id") or option.get("sale_mode") == "weight"):
                            continue
                        if candidate.get("content_quantity") is not None:
                            expected, actual = SCALES.get(candidate.get("content_unit")), SCALES.get(option.get("content_unit"))
                            if (not expected or not actual or expected[0] != actual[0] or option.get("content_quantity") is None
                                    or abs(candidate["content_quantity"] * expected[1] - option["content_quantity"] * actual[1]) > 1e-6):
                                continue
                        if language != mercadona_language(self.hass) or location != mercadona_location(self.hass):
                            raise CatalogError("El idioma o la zona ha cambiado. Repite la búsqueda.")
                        if not runtime.get("active", True) or not force and not self.autolink_enabled():
                            break
                        ref = reference_from_line("mercadona", {**option, "pack_quantity": option.get("content_quantity"), "pack_unit": option.get("content_unit", "")})
                        ref.update(sale_mode=option.get("sale_mode", "package"), content_confirmed=bool(option.get("content_quantity")),
                                   last_price={"price":option.get("unit_price", option.get("price")), "currency":"EUR", "checked_at":option.get("checked_at", time.time())})
                        product = await self.stock.catalog.async_save_product({"name": option["name"], "commercial_references": [ref]},
                            receipt_origin={"store":"mercadona", "receipt_id":receipt["id"], "description":line["description"],
                                            "purchased_at":receipt["purchased_at"], "reference_id":option["reference_id"], "reviewed":False})
                    async with self.stock._lock:
                        data = deepcopy(self.stock.receipts)
                        if option:
                            line.update(reference_id=option["reference_id"], url=option["url"])
                        elif alias and alias.get("reference_id"):
                            line["reference_id"] = alias["reference_id"]
                        self._remember_alias(data, "mercadona", line, product)
                        data["aliases"]["mercadona:" + normalized_name(line["description"])]["automatic"] = True
                        await self.stock._persist(deepcopy(self.stock._items), receipts=data)
                    line.update(product_id=product["id"], matched=True, auto_linked=True)
                except (CatalogError, PriceError, HomeAssistantError, ValueError, OSError, TimeoutError):
                    receipt["autolink_notice"] = "Algunas líneas siguen pendientes de vincular. Puedes reintentar la búsqueda."
                    continue

    async def async_search_pending(self, token, owner, selections, skip_ids=()):
        """Explicit retry only enriches links. It never confirms or replays purchases."""
        draft = self._draft(token, owner)
        linked = self._links(draft["receipt"], selections)
        receipt = deepcopy(draft["receipt"])
        if not isinstance(skip_ids, (list, tuple)) or any(identifier not in {line["id"] for line in receipt["lines"]} for identifier in skip_ids):
            raise CatalogError("Las líneas descartadas no son válidas.")
        for line, product in linked:
            target = next(row for row in receipt["lines"] if row["id"] == line["id"])
            target.update(product_id=product["id"] if product else "", matched=bool(product))
            target["discarded"] = line["id"] in skip_ids
        receipt.pop("autolink_notice", None)
        await self._auto_link_lines(receipt, force=True)
        if self._draft(token, owner) is not draft:
            raise CatalogError("La revisión ha cambiado. Abre de nuevo el ticket.", "conflict")
        draft["receipt"] = receipt
        draft["products"] = self._choices(receipt["store"])
        return {"token":token, "receipt":deepcopy(receipt), "products":draft["products"], "reprocess":"reprocess_original" in draft,
                "relink_line_ids":[line["id"] for line in draft.get("reprocess_original",{}).get("lines",[]) if not line.get("product_id")],
                "warning":receipt.get("autolink_notice", "")}
