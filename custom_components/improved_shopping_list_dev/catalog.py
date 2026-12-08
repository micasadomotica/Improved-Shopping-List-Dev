"""Local shared product catalog, independent of any to-do list provider."""

from asyncio import Lock
from collections import Counter
from copy import deepcopy
from datetime import UTC, datetime
from decimal import Decimal, InvalidOperation
import re
import time
from typing import Any
from unicodedata import category as unicode_category, normalize
from urllib.parse import urlsplit
from uuid import uuid4

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

from .const import DOMAIN
from .product_translation import async_translate_name
from .store_links import normalize_links
from .community_data import fingerprint
from .quantity_values import DEFAULT_PURCHASE, normalize_purchase, positive_quantity, purchase_defaults
from .product_references import normalized_references, merge_reference, reference_from_line, matching_reference, gtin
from .ean_links import enrich_product

STORAGE_KEY = f"{DOMAIN}.catalog"
FIELDS = {
    "id", "revision", "name", "category", "tags", "barcode",
    "price", "currency", "image_url", "icon", "notes",
    "barcodes", "nfc_tags", "reader_actions", "recurrence", "store_links",
    "purchase_unit", "unit_quantity", "quantity_step", "scan_quantity", "commercial_references", "preferred_reference",
}
# Actions a product can override per reader.
PRODUCT_READER_ACTIONS = {"none", "add_list", "stock_remove", "stock_add"}
# Reader-wide actions (modes). "add_catalog" registers scanned codes instead
# of acting on known products, so it is never a per-product override.
READER_ACTIONS = PRODUCT_READER_ACTIONS | {"add_catalog"}
LEGACY_PRODUCT_FIELDS = {"brand", "format"}


def code_key(kind: str, code: str) -> str:
    code = code.strip()
    if kind == "nfc":
        if re.fullmatch(r"[0-9a-fA-F:-]+", code):
            return code.replace(":", "").replace("-", "").lower()
        return code.casefold()
    return code


def product_codes(product: dict, kind: str) -> list[str]:
    return ([product.get("barcode", "")] + product.get("barcodes", [])) if kind == "barcode" else product.get("nfc_tags", [])


def _codes(data: dict, field: str, kind: str) -> list[str]:
    values = data.get(field, [])
    if not isinstance(values, list) or len(values) > 50:
        raise CatalogError("Puedes asignar hasta 50 códigos de cada tipo.")
    result = {}
    for value in values:
        if not isinstance(value, str) or not value.strip() or len(value) > 1024 or any(ord(char) < 32 for char in value):
            raise CatalogError("Cada código debe ser un texto de entre 1 y 1024 caracteres, sin saltos de línea.")
        result.setdefault(code_key(kind, value), value.strip())
    return list(result.values())
CATEGORY_FIELDS = {"id", "revision", "name", "icon", "color"}
DEFAULT_CATEGORY_ICON = "mdi:tag"
DEFAULT_CATEGORY_COLOR = "#64748b"


def normalized_name(value: str) -> str:
    """Compare product names without accents, case or spacing differences."""
    value = "".join(char for char in normalize("NFKD", value) if not unicode_category(char).startswith("M"))
    return " ".join(value.split()).lower()


def _mdi_icon(value: Any, *, optional: bool = False) -> str:
    if optional and value == "":
        return ""
    if not isinstance(value, str) or len(value) > 100 or not re.fullmatch(r"mdi:[a-z0-9]+(?:-[a-z0-9]+)*", value):
        raise CatalogError("Utiliza un icono MDI como mdi:shopping.")
    return value


def normalize_category(data: dict[str, Any]) -> dict[str, Any]:
    """Validate category properties before using colors in the frontend."""
    if not isinstance(data, dict) or set(data) - CATEGORY_FIELDS:
        raise CatalogError("La categoría contiene campos no admitidos.")
    name = _text(data, "name", 80)
    if not name:
        raise CatalogError("El nombre de la categoría es obligatorio.")
    icon = _mdi_icon(data.get("icon", DEFAULT_CATEGORY_ICON))
    color = data.get("color", DEFAULT_CATEGORY_COLOR)
    if not isinstance(color, str) or not re.fullmatch(r"#[a-fA-F0-9]{6}", color):
        raise CatalogError("Selecciona un color hexadecimal válido, como #267052.")
    return {"name": name, "icon": icon, "color": color.lower()}


def _price_summary(reference: dict[str, Any] | None) -> dict[str, Any] | None:
    """Last known price of one reference, without its internal bookkeeping."""
    price = (reference or {}).get("last_price")
    if not price:
        return None
    result = {"price": price.get("price"), "currency": price.get("currency", "EUR"),
              "store": reference.get("store", ""), "checked_at": price.get("checked_at")}
    if price.get("estimated"):
        result["estimated"] = True
    return result


def _reference_summary(reference: dict[str, Any], preferred: bool) -> dict[str, Any]:
    result = {key: reference.get(key, "") for key in ("store", "name", "brand", "reference_id", "ean", "url")}
    result.update({"content_quantity": reference.get("content_quantity"), "content_unit": reference.get("content_unit", ""),
                   "preferred": preferred, "price": _price_summary(reference)})
    if measure := reference.get("measure_price"):
        result["measure_price"] = {"price": measure.get("price"), "unit": measure.get("unit", ""),
                                   "currency": measure.get("currency", "EUR")}
    return result


class CatalogError(ValueError):
    """An actionable catalog validation or concurrency error."""

    def __init__(self, message: str, code: str = "invalid_product") -> None:
        super().__init__(message)
        self.code = code


def _text(data: dict[str, Any], key: str, limit: int) -> str:
    value = data.get(key, "")
    if not isinstance(value, str) or len(value.strip()) > limit:
        raise CatalogError(f"El campo {key} debe ser un texto de hasta {limit} caracteres.")
    return value.strip()


def normalize_product(data: dict[str, Any]) -> dict[str, Any]:
    """Validate editable fields and keep identifiers as text, including leading zeros."""
    if not isinstance(data, dict) or set(data) - FIELDS - LEGACY_PRODUCT_FIELDS:
        raise CatalogError("El producto contiene campos no admitidos.")
    product = {
        key: _text(data, key, limit)
        for key, limit in (
            ("name", 160), ("category", 80),
            ("barcode", 1024), ("image_url", 2048), ("notes", 1000),
        )
    }
    if not product["name"]:
        raise CatalogError("El nombre del producto es obligatorio.")
    try:
        product.update(normalize_purchase(data))
        if "scan_quantity" in data:
            product["scan_quantity"] = positive_quantity(data["scan_quantity"])
    except ValueError as err:
        raise CatalogError(str(err)) from err
    product["icon"] = _mdi_icon(data.get("icon", ""), optional=True)
    product["barcodes"] = _codes(data, "barcodes", "barcode")
    if product["barcode"]:
        _codes({"barcode": [product["barcode"]]}, "barcode", "barcode")
    product["nfc_tags"] = _codes(data, "nfc_tags", "nfc")
    actions = data.get("reader_actions", {})
    if not isinstance(actions, dict) or len(actions) > 100 or any(
        not isinstance(key, str) or not 1 <= len(key) <= 100 or not isinstance(value, str) or value not in PRODUCT_READER_ACTIONS
        for key, value in actions.items()
    ):
        raise CatalogError("Las acciones de los lectores no son válidas.")
    product["reader_actions"] = dict(actions)
    recurrence = data.get("recurrence", {"enabled": False, "days": 7})
    if (not isinstance(recurrence, dict) or set(recurrence) != {"enabled", "days"}
        or type(recurrence["enabled"]) is not bool or type(recurrence["days"]) is not int
        or not 1 <= recurrence["days"] <= 3650):
        raise CatalogError("La recurrencia debe indicar si está activa y un número entero de días entre 1 y 3650.")
    product["recurrence"] = dict(recurrence)
    try:
        product["store_links"] = normalize_links(data.get("store_links", {}))
        product["commercial_references"] = normalized_references(data.get("commercial_references", []))
        preferred=data.get("preferred_reference","")
        # New, unsaved alternatives have no canonical ID in the browser yet.
        # Accept their validated reference; persist only its stable ID.
        if isinstance(preferred,dict):preferred=normalized_references([preferred])[0]["id"]
        if not isinstance(preferred,str) or preferred and not re.fullmatch(r"[a-f0-9]{32}",preferred):
            raise ValueError("La alternativa preferida no es válida.")
        if preferred and any(ref["id"]==preferred and ref["active"] for ref in product["commercial_references"]):
            product["preferred_reference"]=preferred
    except ValueError as err:
        raise CatalogError(str(err)) from err
    tags = data.get("tags", [])
    if not isinstance(tags, list) or len(tags) > 20:
        raise CatalogError("Puedes asignar hasta 20 etiquetas.")
    unique: dict[str, str] = {}
    for tag in tags:
        if not isinstance(tag, str) or len(tag.strip()) > 40:
            raise CatalogError("Cada etiqueta debe ser un texto de hasta 40 caracteres.")
        if tag.strip():
            unique.setdefault(tag.strip().casefold(), tag.strip())
    product["tags"] = list(unique.values())
    currency = data.get("currency", "EUR")
    if not isinstance(currency, str) or not re.fullmatch(r"[A-Z]{3}", currency):
        raise CatalogError("La moneda debe ser un código como EUR, USD o GBP.")
    product["currency"] = currency
    price = data.get("price")
    product["price"] = None
    if price is not None and price != "":
        if isinstance(price, bool) or not isinstance(price, (str, int, float)):
            raise CatalogError("El precio debe ser un número positivo o cero.")
        try:
            amount = Decimal(str(price).replace(",", "."))
            if not amount.is_finite() or not 0 <= amount <= 1000000:
                raise InvalidOperation
            rounded = amount.quantize(Decimal("0.01"))
            if rounded != amount:
                raise CatalogError("El precio admite como máximo dos decimales.")
            product["price"] = format(rounded, ".2f")
        except InvalidOperation as err:
            raise CatalogError("El precio debe estar entre 0 y 1000000.") from err
    _validate_image_url(product["image_url"])
    return product


def _validate_image_url(image: str) -> None:
    if image:
        try:
            parsed = urlsplit(image)
            local = image.startswith("/") and not image.startswith("//")
            remote = parsed.scheme in ("http", "https") and bool(parsed.hostname)
            if "\\" in image or any(ord(char) < 32 for char in image) or not (local or remote):
                raise ValueError
        except ValueError as err:
            raise CatalogError("Utiliza una URL http/https o una ruta local como /local/producto.png.") from err


class Catalog:
    """Own durable catalog data and serialize writes from different clients."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store = Store(hass, 1, STORAGE_KEY)
        self._products: dict[str, dict[str, Any]] = {}
        self._categories: dict[str, dict[str, Any]] = {}
        self._recommendation_categories: dict[str, dict[str, Any]] = {}
        self._recipes: dict[str, dict[str, Any]] = {}
        self._source_options = {}
        self._source_visibility = {}
        self._dismissed_suggestions: set[str] = set()
        self._lock = Lock()
        self._listeners: set = set()
        self.recurrence_peer = lambda _product: 0
        self.ean_links = None

    async def async_load(self) -> None:
        """Load existing products without overwriting an unreadable catalog."""
        data = await self._store.async_load()
        if data is not None:
            if not isinstance(data, dict) or not isinstance(data.get("products"), dict):
                raise CatalogError("No se ha podido leer el catálogo guardado.", "storage_error")
            self._products = data["products"]
            hidden=data.get("source_options",{})
            if not isinstance(hidden,dict):
                raise CatalogError("No se han podido leer las alternativas de fuentes.", "storage_error")
            self._source_options={store:{uid:normalized_references(rows) for uid,rows in products.items() if uid in self._products}
                for store,products in hidden.items() if store in ("alcampo","elcorteingles","mercadona","masymas","bm","consum","lasirena","eroski") and isinstance(products,dict)}
            groups = data.get("recommendation_categories", {})
            if not isinstance(groups, dict) or any(not isinstance(group, dict) or not isinstance(group.get("product_ids", []), list) for group in groups.values()):
                raise CatalogError("No se han podido leer las categorías de sugerencias.", "storage_error")
            self._recommendation_categories = deepcopy(groups)
            recipes = data.get("recipes", {})
            if not isinstance(recipes, dict):
                raise CatalogError("No se han podido leer las recetas.", "storage_error")
            self._recipes = deepcopy(recipes)
            dismissed = data.get("dismissed_suggestions", [])
            if not isinstance(dismissed, list) or any(not isinstance(name, str) for name in dismissed):
                raise CatalogError("No se han podido leer las sugerencias descartadas.", "storage_error")
            self._dismissed_suggestions = {normalized_name(name) for name in dismissed}
            categories = data.get("categories", {})
            if not isinstance(categories, dict):
                raise CatalogError("No se han podido leer las categorías guardadas.", "storage_error")
            categories = deepcopy(categories)
            known = {category["name"].casefold() for category in categories.values()}
            inherit_reader_defaults = data.get("reader_action_defaults_version", 0) < 1
            migrated = "categories" not in data or inherit_reader_defaults
            # Earlier installations stored category names directly on products.
            # Promote those names without dropping products or their metadata.
            for product in self._products.values():
                # Before reader defaults existed, forms saved "none" implicitly.
                # Remove those legacy overrides once, not on every restart: a
                # deliberate "none" selected after migration must still work.
                actions = product.get("reader_actions", {})
                if inherit_reader_defaults and "none" in actions.values():
                    product["reader_actions"] = {key: value for key, value in actions.items() if value != "none"}
                    product["revision"] += 1
                    product["updated_at"] = datetime.now(UTC).isoformat()
                for key, default in DEFAULT_PURCHASE.items():
                    if key not in product:
                        product[key] = default
                        migrated = True
                links = product.get("store_links")
                for field in LEGACY_PRODUCT_FIELDS:
                    if field in product:
                        del product[field]
                        migrated = True
                name = product.get("category", "")
                if name and name.casefold() not in known:
                    now = datetime.now(UTC).isoformat()
                    category_id = str(uuid4())
                    categories[category_id] = {
                        "id": category_id, "revision": 1, "name": name,
                        "icon": DEFAULT_CATEGORY_ICON, "color": DEFAULT_CATEGORY_COLOR,
                        "created_at": now, "updated_at": now,
                    }
                    known.add(name.casefold())
                    migrated = True
            if migrated:
                await self._store.async_save({"products": self._products, "categories": categories,
                                              "dismissed_suggestions": sorted(self._dismissed_suggestions),
                                              "recommendation_categories": self._recommendation_categories, "recipes": self._recipes, "source_options":self._source_options,
                                              "reader_action_defaults_version": 1})
            self._categories = categories

    @property
    def products(self) -> list[dict[str, Any]]:
        """Return a snapshot so callers cannot mutate stored products."""
        return deepcopy(sorted(self._products.values(), key=lambda item: item["name"].casefold()))

    def find_by_code(self, kind: str, code: str) -> dict | None:
        key = code_key(kind, code)
        for product in self._products.values():
            if key and any(value and code_key(kind, value) == key for value in product_codes(product, kind)):
                return deepcopy(product)
        return None

    @property
    def categories(self) -> list[dict[str, Any]]:
        """Include usage counts without persisting derived information."""
        counts = Counter(product["category"].casefold() for product in self._products.values())
        return [
            {**deepcopy(category), "product_count": counts[category["name"].casefold()]}
            for category in sorted(self._categories.values(), key=lambda item: item["name"].casefold())
        ]

    @property
    def recommendation_categories(self) -> list[dict]:
        return [{**deepcopy(group), "product_ids": [uid for uid in group["product_ids"] if uid in self._products]}
                for group in sorted(self._recommendation_categories.values(), key=lambda item: item["name"].casefold())]

    @property
    def recipes(self) -> list[dict]:
        return deepcopy(sorted(self._recipes.values(), key=lambda item: item["name"].casefold()))

    @property
    def snapshot(self) -> dict[str, Any]:
        return {"products": self.products, "categories": self.categories,
                "recommendation_categories": self.recommendation_categories, "recipes": self.recipes,
                "dismissed_suggestions": sorted(self._dismissed_suggestions)}

    def summary(self, *, include_references: bool = True, category: str | None = None,
                query: str = "") -> dict[str, Any]:
        """Compact read model for assistants: names, categories, prices and store references."""
        wanted = category.casefold() if category is not None else None
        needle = normalized_name(query) if query else ""
        products = []
        for product in self.products:
            if wanted is not None and product["category"].casefold() != wanted:
                continue
            if needle and needle not in normalized_name(product["name"]):
                continue
            references = [ref for ref in product.get("commercial_references", []) if ref.get("active", True)]
            preferred = next((ref for ref in references if ref["id"] == product.get("preferred_reference")), None)
            priced = preferred if preferred and preferred.get("last_price") else next(
                (ref for ref in references if ref.get("last_price")), None)
            item = {
                "id": product["id"], "revision": product["revision"], "name": product["name"],
                "category": product["category"], "purchase_unit": product.get("purchase_unit", ""),
                "price": _price_summary(priced),
            }
            if include_references:
                item["references"] = [_reference_summary(ref, ref is preferred) for ref in references]
            products.append(item)
        return {
            "product_count": len(products),
            "uncategorized": [item["name"] for item in products if not item["category"]],
            "categories": [{key: item[key] for key in ("id", "revision", "name", "icon", "color", "product_count")}
                           for item in self.categories],
            "products": products,
        }

    def resolve_product(self, value: str) -> dict[str, Any]:
        """Find one product by id or by name, ignoring accents, case and spacing."""
        if value in self._products:
            return deepcopy(self._products[value])
        key = normalized_name(value)
        matches = [item for item in self._products.values() if normalized_name(item["name"]) == key]
        if len(matches) != 1:
            raise CatalogError(
                "No existe ningún producto con ese nombre." if not matches
                else "Hay varios productos con ese nombre. Usa su identificador.", "not_found")
        return deepcopy(matches[0])

    async def async_set_product_category(self, product: str, category: str) -> dict[str, Any]:
        """Change only a product's category, keeping every other field as stored."""
        if not isinstance(category, str) or len(category.strip()) > 80:
            raise CatalogError("La categoría debe ser un texto de hasta 80 caracteres.")
        wanted = category.strip()
        match = next((item for item in self._categories.values() if item["id"] == wanted), None) or next(
            (item for item in self._categories.values() if normalized_name(item["name"]) == normalized_name(wanted)), None)
        if wanted and match is None:
            raise CatalogError("La categoría no existe. Créala antes en Categorías.", "category_not_found")
        name = match["name"] if match else ""
        for _attempt in range(2):
            current = self.resolve_product(product)
            previous = current["category"]
            if previous == name:
                return {"product": current, "previous_category": previous, "changed": False}
            data = {key: current[key] for key in FIELDS if key in current}
            data["category"] = name
            try:
                saved = await self.async_save_product(data)
            except CatalogError as err:
                if err.code == "conflict":
                    continue
                raise
            return {"product": saved, "previous_category": previous, "changed": True}
        raise CatalogError("Otra sesión está modificando este producto. Inténtalo de nuevo.", "conflict")

    async def _persist(self, products, categories, dismissed=None, recommendation_categories=None, recipes=None, source_options=None) -> None:
        """Commit related category and product changes together under the lock."""
        if dismissed is None:
            dismissed = self._dismissed_suggestions
        source_options=self._source_options if source_options is None else source_options
        source_options={store:{uid:rows for uid,rows in entries.items() if uid in products} for store,entries in source_options.items()}
        recipes = self._recipes if recipes is None else recipes
        groups = deepcopy(self._recommendation_categories if recommendation_categories is None else recommendation_categories)
        for group in groups.values():
            members = [uid for uid in group["product_ids"] if uid in products]
            recipe_members = [uid for uid in group.get("recipe_ids", []) if uid in recipes]
            if members != group["product_ids"] or recipe_members != group.get("recipe_ids", []):
                group.update(product_ids=members, recipe_ids=recipe_members, revision=group["revision"] + 1,
                             updated_at=datetime.now(UTC).isoformat())
        await self._store.async_save({"products": products, "categories": categories,
                                      "dismissed_suggestions": sorted(dismissed), "recommendation_categories": groups, "recipes": recipes, "source_options":source_options,
                                      "reader_action_defaults_version": 1})
        self._source_options = source_options
        self._recipes = recipes
        self._recommendation_categories = groups
        self._products = products
        self._categories = categories
        self._dismissed_suggestions = dismissed

    @callback
    def _notify(self) -> None:
        for listener in tuple(self._listeners):
            listener()

    @callback
    def subscribe(self, listener):
        """Subscribe without coupling catalog storage to WebSockets."""
        self._listeners.add(listener)

        @callback
        def unsubscribe():
            self._listeners.discard(listener)

        return unsubscribe

    async def async_apply_community(self, community):
        return  # Community data is reserved for icon suggestions.

    async def async_apply_ean_links(self, resolved):
        """Complete existing options locally, without resetting stock or prices."""
        changed = False
        async with self._lock:
            resolved={key:value for key,value in resolved.items() if not any(key.startswith(store+":") and visible is False for store,visible in self._source_visibility.items())}
            products = deepcopy(self._products)
            for product in products.values():
                if enrich_product(product, resolved):
                    product["revision"] += 1
                    product["updated_at"] = datetime.now(UTC).isoformat()
                    changed = True
            if changed:
                await self._persist(products, self._categories)
        if changed:
            self._notify()

    async def async_save_measure_price(self, product_id, reference_id, url, price):
        """Persist only the reusable rate; a receipt's weight never becomes a pack."""
        from .receipt_quantities import measure_price
        validated=measure_price(price)
        async with self._lock:
            products=deepcopy(self._products)
            product=products.get(product_id)
            ref=next((ref for ref in (product or {}).get("commercial_references",[]) if ref["id"]==reference_id and ref.get("active",True)),None)
            if not ref or ref.get("url","")!=url:
                raise CatalogError("La opción de compra ha cambiado. Vuelve a revisar el ticket.","conflict")
            ref["measure_price"]=validated
            if ref.get("content_quantity") is None and ref.get("sale_mode")!="package" and validated["unit"]=="kg":
                ref.update(content_unit=ref.get("content_unit") or "kg",content_confirmed=True)
            product["revision"]+=1
            product["updated_at"]=datetime.now(UTC).isoformat()
            await self._persist(products,self._categories)
        self._notify()

    async def async_source_visibility(self, store, visible, legacy=()):
        """Archive automatic shop alternatives atomically, keeping shared EAN metadata."""
        if store not in ("alcampo","elcorteingles","mercadona","masymas","bm","consum","lasirena","eroski") or type(visible) is not bool:
            raise CatalogError("La visibilidad del catálogo no es válida.")
        changed=False
        async with self._lock:
            products=deepcopy(self._products);archive=deepcopy(self._source_options)
            hidden=archive.setdefault(store,{})
            for uid,product in products.items():
                refs=product.get("commercial_references",[]);before=deepcopy(refs)
                if visible:
                    remaining=[]
                    for row in hidden.get(uid,[]):
                        if len(refs)<200 and not any(r["store"]==store and (r["id"]==row["id"] or gtin(r.get("ean"))==gtin(row.get("ean"))) for r in refs):
                            refs.append(row)
                        else:
                            remaining.append(row)
                    if remaining:hidden[uid]=remaining
                    else:hidden.pop(uid,None)
                else:
                    removed=[r for r in refs if r["store"]==store and (r.get("catalog_source") or (gtin(r.get("ean")),r.get("url")) in legacy)]
                    refs=[r for r in refs if r not in removed]
                    saved={r["id"]:r for r in hidden.get(uid,[])}
                    for row in removed:
                        saved[row["id"]]={**row,"catalog_source":True}
                        siblings=[r for r in refs if gtin(r.get("ean"))==gtin(row.get("ean")) and r.get("active",True)]
                        if not siblings and row.get("ean"):
                            neutral={key:deepcopy(row[key]) for key in ("ean","name","brand","content_quantity","content_unit","content_confirmed","nutriscore","pack_count","common_sources","sale_mode") if key in row}
                            neutral["store"]="";refs.append(neutral);siblings=[neutral]
                        for other in siblings:
                            if not other.get("brand") and row.get("brand"):other["brand"]=row["brand"]
                            if not other.get("pack_count") and row.get("pack_count"):other["pack_count"]=row["pack_count"]
                            if not other.get("content_quantity") and row.get("content_quantity"):
                                other.update({key:row[key] for key in ("content_quantity","content_unit","content_confirmed")})
                    if saved:hidden[uid]=list(saved.values())
                validated=normalized_references(refs) if refs!=before else before
                if validated!=before:
                    product["commercial_references"]=validated;product["revision"]+=1
                    product["updated_at"]=datetime.now(UTC).isoformat();changed=True
            if changed or archive!=self._source_options:
                await self._persist(products,self._categories,source_options=archive)
            self._source_visibility[store]=visible
        if changed:self._notify()

    async def async_apply_common_ean_data(self,entries):
        """Fill active packages by exact EAN, without creating shops or replacing local data."""
        from .ean_common import validate, source, brand_key, content_key
        from .ean_links import product_eans
        from .receipt_quantities import weight_format, SCALES
        prepared={}
        for code,data in entries.items():
            if not gtin(code) or gtin(code)!=code:raise CatalogError("El EAN de los datos comunes no es válido.")
            values=validate({key:value for key,value in data.items() if key!="source"})
            provenance=source(data.get("source"))
            if any(values.get(field) for field in ("brand","content_quantity","pack_count")):prepared[code]=(values,provenance)
        if not prepared:return 0
        changed=0
        async with self._lock:
            products=deepcopy(self._products)
            for product in products.values():
                refs=product.get("commercial_references",[]);before=deepcopy(refs)
                for code in product_eans(product).keys() & prepared.keys():
                    data,provenance=prepared[code]
                    siblings=[ref for ref in refs if gtin(ref.get("ean"))==code and ref.get("active",True)]
                    if not siblings and not any(gtin(ref.get("ean"))==code for ref in refs):
                        if len(refs)>=200:continue
                        neutral=reference_from_line("",{"ean":code,"name":product["name"]})
                        refs.append(neutral);siblings=[neutral]
                    local_brands={brand_key(ref["brand"]) for ref in siblings if ref.get("brand")}
                    local_content={content_key(ref.get("content_quantity"),ref.get("content_unit")) for ref in siblings if ref.get("content_quantity")}
                    local_packs={ref["pack_count"] for ref in siblings if ref.get("pack_count")}
                    for ref in siblings:
                        filled=[]
                        if data.get("brand") and not ref.get("brand") and (not local_brands or local_brands=={brand_key(data["brand"])}):
                            ref["brand"]=data["brand"];filled.append("brand")
                        if data.get("content_quantity") and ref.get("content_quantity") is None and not weight_format(ref) and ref.get('sale_mode')!='weight' and (not local_content or local_content=={content_key(data["content_quantity"],data["content_unit"])}):
                            quantity,unit=data['content_quantity'],data['content_unit']
                            target=SCALES.get(ref.get('content_unit'));origin=SCALES[unit]
                            if not ref.get('content_unit') or target and target[0]==origin[0]:
                                if target:quantity,unit=quantity*origin[1]/target[1],ref['content_unit']
                                if not ref.get('content_unit'):filled.append('content_unit')
                                ref.update(content_quantity=quantity,content_unit=unit,content_confirmed=True)
                                filled.append('content_quantity')
                        elif data.get('content_quantity')==ref.get('content_quantity') and ref.get('content_quantity') is not None and not ref.get('content_unit') and ref.get('sale_mode')!='weight' and (not local_content-{None} or local_content-{None}=={content_key(data['content_quantity'],data['content_unit'])}):
                            ref.update(content_unit=data['content_unit'],content_confirmed=True);filled.append('content_unit')
                        if data.get("pack_count") and not ref.get("pack_count") and not weight_format(ref) and ref.get('sale_mode')!='weight' and (not local_packs or local_packs=={data["pack_count"]}):
                            ref["pack_count"]=data["pack_count"];filled.append("pack_count")
                        for field in filled:ref.setdefault("common_sources",{})[field]=deepcopy(provenance)
                if refs!=before:
                    product["commercial_references"]=normalized_references(refs)
                    product["revision"]+=1;product["updated_at"]=datetime.now(UTC).isoformat();changed+=1
            if changed:await self._persist(products,self._categories)
        if changed:self._notify()
        return changed

    async def async_complete_store_option(self, store, code, link, data, *, create=False, show_store=True, catalog_source=False):
        """Merge one verified EAN into current options without losing concurrent edits."""
        key = gtin(code)
        if not key or data.get("ean") and gtin(data["ean"]) != key:
            raise CatalogError("El EAN de la ficha no coincide con el producto.")
        from .store_links import normalize_link
        from .price_sources import amount
        link = normalize_link(store, link)
        checked_at = int(data.get("checked_at",time.time()))
        changed = 0
        async with self._lock:
            if catalog_source:show_store=self._source_visibility.get(store,show_store)
            products = deepcopy(self._products)
            for product in products.values():
                refs = product.get("commercial_references", [])
                target = next((ref for ref in refs if ref["store"] == store and gtin(ref.get("ean")) == key
                               and ref.get("active",True) and ref.get("url") == link["url"]), None)
                before = deepcopy(refs)
                if not show_store:
                    from .ean_links import product_eans
                    if key not in product_eans(product):continue
                    target=next((ref for ref in refs if not ref["store"] and gtin(ref.get("ean"))==key and ref.get("active",True)),None)
                    if not target and not any(gtin(ref.get("ean"))==key and ref.get("active",True) for ref in refs):
                        target=normalized_references([{"store":"","ean":data.get("ean") or code,"name":data.get("name",product["name"])}])[0]
                        refs.append(target)
                if show_store and not target and create:
                    from .ean_links import product_eans
                    if key not in product_eans(product) or any(ref["store"]==store and gtin(ref.get("ean"))==key for ref in refs):
                        continue
                    target=next((ref for ref in refs if ref["store"]==store and not gtin(ref.get("ean")) and ref.get("active",True) and ref.get("url")==link["url"]),None)
                    if target:
                        target["ean"]=data["ean"]
                    else:
                        target=normalized_references([{"store":store,"ean":data["ean"],"reference_id":link["id"],"url":link["url"],"name":data.get("name", ""),**({"catalog_source":True} if catalog_source else {})}])[0]
                        refs.append(target)
                if show_store and not target:
                    continue
                siblings = [ref for ref in refs if gtin(ref.get("ean")) == key and ref.get("active",True)]
                known_brand = next((ref["brand"] for ref in siblings if ref.get("brand")),data.get("brand"))
                known_content = next((ref for ref in siblings if ref.get("content_quantity") and ref.get("content_confirmed")),
                                     next((ref for ref in siblings if ref.get("content_quantity")),data))
                known_nutrition = next((ref["nutriscore"] for ref in siblings if ref.get("nutriscore")),data.get("nutriscore"))
                known_pack = next((ref["pack_count"] for ref in siblings if ref.get("pack_count")),data.get("pack_count"))
                if target and data.get("name") and target.get("name") in ("", product["name"]):
                    target["name"] = data["name"]
                for ref in refs:
                    if gtin(ref.get("ean")) != key or not ref.get("active",True):
                        continue
                    if not ref.get("brand") and known_brand:
                        ref["brand"] = known_brand
                    if not ref.get("pack_count") and known_pack:ref["pack_count"]=known_pack
                    if ref.get("content_quantity") is None and known_content.get("content_quantity") and known_content.get("content_unit"):
                        ref.update(content_quantity=known_content["content_quantity"], content_unit=known_content["content_unit"], content_confirmed=True)
                    if not ref.get("nutriscore") and known_nutrition:
                        grade = known_nutrition.get("grade") if isinstance(known_nutrition,dict) else known_nutrition
                        if grade in tuple("abcde"):
                            ref["nutriscore"] = {"grade":grade,"checked_at":known_nutrition.get("checked_at",checked_at) if isinstance(known_nutrition,dict) else checked_at}
                if show_store and data.get("price") is not None and data.get("currency") == "EUR":
                    if checked_at >= target.get("last_price",{}).get("checked_at",0):
                        target["last_price"] = {"price":float(amount(data["price"])),"currency":"EUR","checked_at":checked_at}
                if show_store and not target.get("measure_price") and data.get("measure_price"):
                    target["measure_price"] = data["measure_price"]
                validated = normalized_references(refs)
                if validated != before:
                    product["commercial_references"] = validated
                    product["revision"] += 1
                    product["updated_at"] = datetime.now(UTC).isoformat()
                    changed += 1
            if changed:
                await self._persist(products,self._categories)
        if changed:
            self._notify()
        return changed

    async def async_save_product(self, data: dict[str, Any], *, from_suggestion: bool = False, receipt_origin=None) -> dict[str, Any]:
        """Persist before publishing, preserving the previous state on write failure."""
        product = normalize_product(data)
        async with self._lock:
            if receipt_origin:
                reference = product["commercial_references"][0]
                for existing in self._products.values():
                    match = matching_reference(existing, reference["store"], reference)
                    if match:
                        if match.get("active", True):
                            return deepcopy(existing)
                        raise CatalogError("La alternativa fue desvinculada. Revisa el ticket.", "conflict")
                if any(normalized_name(existing["name"]) == normalized_name(product["name"]) for existing in self._products.values()):
                    raise CatalogError("Ya hay un producto con ese nombre. Revisa su vinculación.", "conflict")
            if from_suggestion:
                for existing in self._products.values():
                    if normalized_name(existing["name"]) == normalized_name(product["name"]):
                        return deepcopy(existing)
            product_id = data.get("id")
            if product_id is not None and not isinstance(product_id, str):
                raise CatalogError("Identificador de producto no válido.")
            current = self._products.get(product_id) if product_id else None
            if product_id and current is None:
                raise CatalogError("El producto ya no existe.", "not_found")
            if current and data.get("revision") != current["revision"]:
                raise CatalogError(
                    "Otra sesión ha modificado este producto. Cierra y vuelve a abrir su ficha.",
                    "conflict",
                )
            # Older panel sessions must not erase newly introduced reader fields.
            if current:
                if "scan_quantity" not in data and "scan_quantity" in current:
                    product["scan_quantity"] = current["scan_quantity"]
                for key, default in DEFAULT_PURCHASE.items():
                    if key not in data:
                        product[key] = current.get(key, default)
                for field in ("barcodes", "nfc_tags", "reader_actions"):
                    if field not in data:
                        product[field] = deepcopy(current.get(field, {} if field == "reader_actions" else []))
                if "recurrence" not in data:
                    product["recurrence"] = deepcopy(current.get("recurrence", {"enabled": False, "days": 7}))
                if "store_links" not in data:
                    product["store_links"] = deepcopy(current.get("store_links", {}))
                if "commercial_references" not in data:
                    product["commercial_references"] = deepcopy(current.get("commercial_references", []))
            references=product["commercial_references"]
            if current and "preferred_reference" not in data and current.get("preferred_reference"):
                product["preferred_reference"]=current["preferred_reference"]
            if product.get("preferred_reference") and not any(ref["id"]==product["preferred_reference"] and ref.get("active",True) for ref in references):
                product.pop("preferred_reference",None)
            previous_refs={ref["id"]:ref for ref in (current or {}).get("commercial_references",[])}
            for ref in references:
                previous=previous_refs.get(ref["id"])
                if previous and ref.get("common_sources"):
                    changed_content=any(ref.get(field)!=previous.get(field) for field in ("content_quantity","content_unit"))
                    ref["common_sources"]={field:value for field,value in ref["common_sources"].items()
                        if ref.get("ean")==previous.get("ean") and ref.get(field)==previous.get(field)
                        and not (changed_content and field in ("content_quantity","content_unit"))}
                    if not ref["common_sources"]:ref.pop("common_sources")
            for store,link in product["store_links"].items():
                if not any(ref["store"]==store and ref["reference_id"]==link["id"] for ref in references):
                    references.append(reference_from_line(store,{"reference_id":link["id"],"url":link["url"],"name":product["name"]}))
            for code in product_codes(product,"barcode"):
                if gtin(code) and not any(gtin(ref["ean"])==gtin(code) for ref in references):
                    references.append(reference_from_line("",{"ean":code,"name":product["name"]}))
            for ref in references:
                if ref.get("active",True) and ref["ean"] and not any(gtin(code)==gtin(ref["ean"]) for code in product_codes(product,"barcode")):
                    product["barcodes"].append(ref["ean"])
            if self.ean_links:
                enrich_product(product, self.ean_links.resolved)
            if len(references)>200 or len(product["barcodes"])>50:
                raise CatalogError("Revisa el límite de referencias o códigos de barras del producto.")
            if product["category"]:
                category = next((item for item in self._categories.values()
                                 if item["name"].casefold() == product["category"].casefold()), None)
                if category is None:
                    raise CatalogError("La categoría ya no existe. Selecciona otra o créala en Categorías.")
                product["category"] = category["name"]
            for kind in ("barcode", "nfc"):
                keys = {code_key(kind, value) for value in product_codes(product, kind) if value}
                if any(item["id"] != product_id and keys.intersection(code_key(kind, value) for value in product_codes(item, kind) if value)
                       for item in self._products.values()):
                    raise CatalogError("Ya existe un producto con uno de esos códigos.", "duplicate_barcode" if kind == "barcode" else "duplicate_nfc")
            product["season_months"] = list((current or {}).get("season_months", []))
            if (current or {}).get("automatic_origin") or receipt_origin:
                product["automatic_origin"] = deepcopy((current or {}).get("automatic_origin") or receipt_origin)
            # Translation is server-owned metadata; old clients cannot erase it.
            product["community_fields"] = deepcopy((current or {}).get("community_fields", {}))
            community = getattr(self, "community", None)
            shared = None
            shared_translation = shared.get("name_en", "") if shared and "name_en" in shared["confirmed_fields"] else ""
            product["name_en"] = (
                current["name_en"]
                if current and current.get("name_en") and normalized_name(current["name"]) == normalized_name(product["name"])
                else shared_translation or ("" if receipt_origin else await async_translate_name(self.hass, product["name"]))
            )
            if shared_translation and product["name_en"] == shared_translation:
                product["community_fields"]["name_en"] = fingerprint(shared_translation)
            if not current and shared and normalized_name(product["name"]) == normalized_name(shared.get("name", "")):
                product["community_fields"]["name"] = fingerprint(product["name"])
            now = datetime.now(UTC).isoformat()
            recurrence_changed = (current or {}).get("recurrence", {"enabled": False, "days": 7}) != product["recurrence"]
            product["recurrence_updated_at"] = (
                max(datetime.now(UTC).timestamp(), (current or {}).get("recurrence_updated_at", 0), self.recurrence_peer(current or product)) + 0.000001
                if recurrence_changed else (current or {}).get("recurrence_updated_at", 0)
            )
            product["recurrence_started_at"] = (
                current.get("recurrence_started_at")
                if current and current.get("recurrence_started_at") and current.get("recurrence") == product["recurrence"]
                else now if product["recurrence"]["enabled"] else None
            )
            product.update({
                "id": current["id"] if current else str(uuid4()),
                "revision": current["revision"] + 1 if current else 1,
                "created_at": current["created_at"] if current else now,
                "updated_at": now,
                "price_updated_at": (
                    current["price_updated_at"]
                    if current and current["price"] == product["price"]
                    and current["currency"] == product["currency"]
                    else now if product["price"] is not None else None
                ),
            })
            updated = {**self._products, product["id"]: product}
            await self._persist(updated, self._categories)
        self._notify()
        return deepcopy(product)

    async def async_review_automatic(self, product_id, revision):
        async with self._lock:
            current = self._products.get(product_id)
            if not current or current["revision"] != revision:
                raise CatalogError("El producto ha cambiado. Actualiza el catálogo.", "conflict")
            product = deepcopy(current)
            if not product.get("automatic_origin"):
                raise CatalogError("El producto no fue creado automáticamente.")
            product["automatic_origin"]["reviewed"] = True
            product["revision"] += 1
            product["updated_at"] = datetime.now(UTC).isoformat()
            await self._persist({**self._products, product_id:product}, self._categories)
        self._notify()
        return deepcopy(product)

    async def async_bind_receipt_eans(self, bindings, *, references=None):
        """Learn only confirmed ticket associations, preserving concurrent product edits."""
        from .product_lookup import is_product_barcode

        async with self._lock:
            products = deepcopy(self._products)
            changed = False
            for product_id, ean in bindings:
                if not is_product_barcode(ean) or (len(ean) == 13 and ean.startswith("2")):
                    continue
                current = products.get(product_id)
                if not current:
                    raise CatalogError("El producto vinculado ya no existe.", "conflict")
                key = ean.zfill(14)
                for other_id, other in products.items():
                    if other_id != product_id and any(is_product_barcode(code) and code.zfill(14) == key for code in product_codes(other, "barcode")):
                        raise CatalogError(f'El EAN {ean} ya está asociado a «{other["name"]}». Revisa la vinculación del ticket.', "duplicate_barcode")
                if any(is_product_barcode(code) and code.zfill(14) == key for code in product_codes(current, "barcode")):
                    continue
                codes = current.get("barcodes", [])
                if len(codes) >= 50:
                    raise CatalogError("El producto ya tiene 50 códigos de barras. Revisa sus códigos antes de vincular el ticket.")
                current["barcodes"] = [*codes, ean]
            for product_id,store,line,confirmed in references or []:
                product=products.get(product_id)
                if not product:
                    continue
                refs=product.setdefault("commercial_references",[])
                merge_reference(refs,store,line,confirmed=confirmed)
                try:
                    product["commercial_references"]=normalized_references(refs)
                except ValueError as err:
                    raise CatalogError(str(err)) from err
            for product_id,product in products.items():
                if self.ean_links:
                    enrich_product(product, self.ean_links.resolved)
                if product!=self._products[product_id]:
                    product["revision"]+=1
                    product["updated_at"]=datetime.now(UTC).isoformat()
            changed=products!=self._products
            if changed:
                await self._persist(products, self._categories)
        if changed:
            self._notify()

    async def async_register_references(self, bindings):
        """Keep confirmed associations even when no stock or price is imported."""
        await self.async_bind_receipt_eans([],references=bindings)

    async def async_migrate_references(self, receipt_data):
        """One-time conservative migration; never infer package size from stock."""
        missing={p["id"] for p in self.products if "commercial_references" not in p}
        bindings=[]
        for product in self.products:
            if product["id"] not in missing:
                continue
            for store,link in product.get("store_links",{}).items():
                bindings.append((product["id"],store,{"reference_id":link["id"],"url":link["url"],"name":product["name"]},False))
            for code in product_codes(product,"barcode"):
                if gtin(code):
                    bindings.append((product["id"],"",{"ean":code,"name":product["name"]},False))
        for receipt in receipt_data.get("history",{}).values():
            for line in receipt.get("lines",[]):
                if line.get("product_id") in missing:
                    bindings.append((line["product_id"],receipt["store"],line,False))
        for key,alias in receipt_data.get("aliases",{}).items():
            if alias.get("product_id") in missing and ":" in key:
                store,name=key.split(":",1)
                if not any(product_id==alias["product_id"] and shop==store and name==line.get("description","").lower() for product_id,shop,line,_ in bindings):
                    bindings.append((alias["product_id"],store,{"description":name,"reference_id":alias.get("reference_id","")},False))
        await self.async_register_references(bindings)

    async def async_bind_alcampo(self, product_id, ean, link):
        """Bind only a still-scanned exact EAN; never replace a user's binding."""
        async with self._lock:
            current = self._products.get(product_id)
            if not current or ean not in product_codes(current, "barcode") or current.get("store_links", {}).get("alcampo"):
                return False
            product = deepcopy(current)
            product["store_links"] = {**product.get("store_links", {}), "alcampo":link}
            product["revision"] += 1
            product["updated_at"] = datetime.now(UTC).isoformat()
            await self._persist({**self._products, product_id:product}, self._categories)
        self._notify()
        return True

    async def async_sync_recurrence(self, product_id, revision, recurrence, stamp, anchor):
        """Reconcile a durable pantry edit without translating or changing other fields."""
        async with self._lock:
            current = self._products.get(product_id)
            if not current or current["revision"] != revision:
                raise CatalogError("El producto ha cambiado durante la sincronización de Stock.", "conflict")
            if current.get("recurrence") == recurrence and current.get("recurrence_updated_at") == stamp:
                return deepcopy(current)
            product = {**deepcopy(current), "recurrence":deepcopy(recurrence), "recurrence_updated_at":stamp,
                "recurrence_started_at":datetime.fromtimestamp(anchor,UTC).isoformat() if recurrence["enabled"] else None,
                "revision":revision+1, "updated_at":datetime.now(UTC).isoformat()}
            await self._persist({**self._products, product_id:product}, self._categories)
        self._notify()
        return deepcopy(product)

    async def async_set_scan_quantity(self, product_id, revision, quantity):
        """Set the amount per barcode/NFC scan without changing current list quantities."""
        try:
            quantity = positive_quantity(quantity)
        except ValueError as err:
            raise CatalogError(str(err)) from err
        async with self._lock:
            current = self._products.get(product_id)
            if current is None:
                raise CatalogError("El producto ya no existe.", "not_found")
            if current["revision"] != revision:
                raise CatalogError("Otra sesión ha modificado este producto. Actualiza el catálogo.", "conflict")
            product = {**deepcopy(current), "scan_quantity": quantity,
                       "revision": revision + 1, "updated_at": datetime.now(UTC).isoformat()}
            await self._persist({**self._products, product_id: product}, self._categories)
        self._notify()
        return deepcopy(product)

    async def async_set_season_months(self, product_id: str, months: list[int], enabled: bool) -> dict:
        """Atomically associate a product with months without overwriting other edits."""
        if (not isinstance(months, list) or not 1 <= len(months) <= 12
            or any(type(month) is not int or not 1 <= month <= 12 for month in months)
            or type(enabled) is not bool):
            raise CatalogError("Selecciona uno o varios meses válidos.")
        async with self._lock:
            current = self._products.get(product_id)
            if current is None:
                raise CatalogError("El producto ya no existe.", "not_found")
            previous = set(current.get("season_months", []))
            updated = sorted(previous.union(months) if enabled else previous.difference(months))
            if updated == sorted(previous):
                return deepcopy(current)
            product = {**deepcopy(current), "season_months": updated,
                       "revision": current["revision"] + 1, "updated_at": datetime.now(UTC).isoformat()}
            await self._persist({**self._products, product_id: product}, self._categories)
        self._notify()
        return deepcopy(product)

    async def async_delete_product(self, product_id: str, revision: int) -> None:
        """Remove a catalog entry and its codes, leaving provider list items alone."""
        async with self._lock:
            current = self._products.get(product_id)
            if current is None:
                raise CatalogError("El producto ya no existe.", "not_found")
            if current["revision"] != revision:
                raise CatalogError("Otra sesión ha modificado este producto. Vuelve a abrir la confirmación.", "conflict")
            await self._persist({key: value for key, value in self._products.items() if key != product_id}, self._categories)
        self._notify()

    async def async_icon_query(self, product_id: str, name: str) -> str:
        """Backfill missing translations without invalidating the open edit form."""
        current = self._products.get(product_id)
        if not current or normalized_name(current["name"]) != normalized_name(name):
            return name
        if current.get("name_en"):
            return current["name_en"]
        translated = await async_translate_name(self.hass, current["name"])
        if not translated:
            return name
        async with self._lock:
            current = self._products.get(product_id)
            if current and normalized_name(current["name"]) == normalized_name(name):
                if current.get("name_en"):
                    return current["name_en"]
                # Server-owned metadata is disjoint from editable fields. Keep revision.
                await self._persist({**self._products, product_id: {**current, "name_en": translated}}, self._categories)
        self._notify()
        return translated

    async def async_dismiss_suggestion(self, name: str) -> None:
        """Persist shared dismissals without modifying the native shopping list."""
        name = _text({"name": name}, "name", 160)
        key = normalized_name(name)
        if not key:
            raise CatalogError("El nombre de la sugerencia es obligatorio.")
        async with self._lock:
            if key in self._dismissed_suggestions:
                return
            await self._persist(self._products, self._categories, self._dismissed_suggestions | {key})
        self._notify()

    async def async_save_recipe(self, data: dict) -> dict:
        if not isinstance(data, dict) or set(data) - {"id", "revision", "name", "ingredients", "image_url"}:
            raise CatalogError("La receta contiene campos no admitidos.")
        name = _text(data, "name", 160)
        ingredients = data.get("ingredients")
        if not name or not isinstance(ingredients, list) or not 1 <= len(ingredients) <= 100:
            raise CatalogError("Indica un nombre y entre 1 y 100 ingredientes del catálogo.")
        async with self._lock:
            uid = data.get("id")
            if uid is not None and not isinstance(uid, str):
                raise CatalogError("Identificador de receta no válido.")
            current = self._recipes.get(uid) if uid else None
            if uid and current is None:
                raise CatalogError("La receta ya no existe.", "not_found")
            if current and data.get("revision") != current["revision"]:
                raise CatalogError("Otra sesión ha modificado esta receta. Vuelve a abrirla.", "conflict")
            if any(item["id"] != uid and normalized_name(item["name"]) == normalized_name(name) for item in self._recipes.values()):
                raise CatalogError("Ya existe una receta con ese nombre.")
            image_url = _text(data, "image_url", 2048) if "image_url" in data else (current or {}).get("image_url", "")
            _validate_image_url(image_url)
            normalized, seen, seen_names = [], set(), set()
            for ingredient in ingredients:
                if not isinstance(ingredient, dict) or set(ingredient) - {"product_id", "quantity", "unit"} or not isinstance(ingredient.get("product_id"), str):
                    raise CatalogError("Selecciona ingredientes válidos del catálogo.")
                product = self._products.get(ingredient["product_id"])
                if product is None or product["id"] in seen or normalized_name(product["name"]) in seen_names:
                    raise CatalogError("Hay un ingrediente repetido o que ya no existe en el catálogo.")
                unit = purchase_defaults(product)["purchase_unit"]
                if ingredient.get("unit", unit) != unit:
                    raise CatalogError(f"Han cambiado las unidades de {product['name']}. Quita y vuelve a añadir ese ingrediente.")
                try:
                    amount = positive_quantity(ingredient.get("quantity"))
                except ValueError as err:
                    raise CatalogError(str(err)) from err
                normalized.append({"product_id": product["id"], "quantity": amount, "unit": unit})
                seen.add(product["id"])
                seen_names.add(normalized_name(product["name"]))
            now = datetime.now(UTC).isoformat()
            recipe = {"id": uid or str(uuid4()), "revision": current["revision"] + 1 if current else 1,
                      "name": name, "image_url": image_url, "ingredients": normalized, "season_months": list((current or {}).get("season_months", [])),
                      "created_at": current["created_at"] if current else now, "updated_at": now}
            await self._persist(self._products, self._categories, recipes={**self._recipes, recipe["id"]: recipe})
        self._notify()
        return deepcopy(recipe)

    async def async_delete_recipe(self, recipe_id: str, revision: int) -> None:
        async with self._lock:
            current = self._recipes.get(recipe_id)
            if current is None:
                raise CatalogError("La receta ya no existe.", "not_found")
            if current["revision"] != revision:
                raise CatalogError("Otra sesión ha modificado esta receta. Vuelve a abrirla.", "conflict")
            await self._persist(self._products, self._categories, recipes={uid: item for uid, item in self._recipes.items() if uid != recipe_id})
        self._notify()

    async def async_set_recipe_season_months(self, recipe_id, months, enabled):
        if (not isinstance(months, list) or not 1 <= len(months) <= 12 or type(enabled) is not bool
            or any(type(month) is not int or not 1 <= month <= 12 for month in months)):
            raise CatalogError("Selecciona uno o varios meses válidos.")
        async with self._lock:
            current = self._recipes.get(recipe_id)
            if current is None:
                raise CatalogError("La receta ya no existe.", "not_found")
            previous = set(current.get("season_months", []))
            months = sorted(previous.union(months) if enabled else previous.difference(months))
            if months == sorted(previous):
                return deepcopy(current)
            recipe = {**deepcopy(current), "season_months": months, "revision": current["revision"] + 1,
                      "updated_at": datetime.now(UTC).isoformat()}
            await self._persist(self._products, self._categories, recipes={**self._recipes, recipe_id: recipe})
        self._notify()
        return deepcopy(recipe)

    async def async_save_recommendation_category(self, data: dict) -> dict:
        """Save an independent suggestion group; products can belong to several groups."""
        if not isinstance(data, dict) or set(data) - CATEGORY_FIELDS - {"product_ids", "recipe_ids"}:
            raise CatalogError("La categoría de sugerencias contiene campos no admitidos.")
        group = normalize_category({key: value for key, value in data.items() if key not in ("product_ids", "recipe_ids")})
        members = data.get("product_ids", [])
        recipe_ids = data.get("recipe_ids", [])
        if not isinstance(recipe_ids, list) or len(recipe_ids) > 10000 or any(not isinstance(uid, str) for uid in recipe_ids):
            raise CatalogError("Selecciona recetas válidas del catálogo.")
        if not isinstance(members, list) or len(members) > 10000 or any(not isinstance(uid, str) for uid in members):
            raise CatalogError("Selecciona productos válidos del catálogo.")
        async with self._lock:
            uid = data.get("id")
            if uid is not None and not isinstance(uid, str):
                raise CatalogError("Identificador de categoría no válido.")
            current = self._recommendation_categories.get(uid) if uid else None
            if uid and current is None:
                raise CatalogError("La categoría de sugerencias ya no existe.", "not_found")
            if current and data.get("revision") != current["revision"]:
                raise CatalogError("Otra sesión ha modificado esta categoría. Vuelve a abrirla.", "conflict")
            if normalized_name(group["name"]) == "productos de temporada" or any(
                item["id"] != uid and normalized_name(item["name"]) == normalized_name(group["name"])
                for item in self._recommendation_categories.values()):
                raise CatalogError("Ya existe una categoría de sugerencias con ese nombre.", "duplicate_category")
            if current and "recipe_ids" not in data:
                recipe_ids = current.get("recipe_ids", [])
            if any(uid not in self._recipes for uid in recipe_ids):
                raise CatalogError("Alguna de las recetas ya no existe. Vuelve a abrir la categoría.", "not_found")
            if any(product_id not in self._products for product_id in members):
                raise CatalogError("Alguno de los productos ya no existe. Vuelve a abrir la categoría.", "not_found")
            now = datetime.now(UTC).isoformat()
            group.update(id=uid or str(uuid4()), revision=current["revision"] + 1 if current else 1,
                         created_at=current["created_at"] if current else now, updated_at=now,
                         product_ids=sorted(set(members)), recipe_ids=sorted(set(recipe_ids)))
            await self._persist(self._products, self._categories,
                                recommendation_categories={**self._recommendation_categories, group["id"]: group})
        self._notify()
        return deepcopy(group)

    async def async_delete_recommendation_category(self, category_id: str, revision: int) -> None:
        async with self._lock:
            current = self._recommendation_categories.get(category_id)
            if current is None:
                raise CatalogError("La categoría de sugerencias ya no existe.", "not_found")
            if current["revision"] != revision:
                raise CatalogError("Otra sesión ha modificado esta categoría. Vuelve a abrirla.", "conflict")
            await self._persist(self._products, self._categories, recommendation_categories={
                key: value for key, value in self._recommendation_categories.items() if key != category_id})
        self._notify()

    async def async_save_category(self, data: dict[str, Any]) -> dict[str, Any]:
        """Create or rename a category and keep product references consistent."""
        category = normalize_category(data)
        async with self._lock:
            category_id = data.get("id")
            if category_id is not None and not isinstance(category_id, str):
                raise CatalogError("Identificador de categoría no válido.")
            current = self._categories.get(category_id) if category_id else None
            if category_id and current is None:
                raise CatalogError("La categoría ya no existe.", "not_found")
            if current and data.get("revision") != current["revision"]:
                raise CatalogError("Otra sesión ha modificado esta categoría. Vuelve a abrirla.", "conflict")
            if any(item["name"].casefold() == category["name"].casefold() and item["id"] != category_id
                   for item in self._categories.values()):
                raise CatalogError("Ya existe una categoría con ese nombre.", "duplicate_category")
            now = datetime.now(UTC).isoformat()
            category.update({
                "id": current["id"] if current else str(uuid4()),
                "revision": current["revision"] + 1 if current else 1,
                "created_at": current["created_at"] if current else now,
                "updated_at": now,
            })
            products = self._products
            if current and current["name"] != category["name"]:
                products = self._reassign_category(current["name"], category["name"], now)
            await self._persist(products, {**self._categories, category["id"]: category})
        self._notify()
        return deepcopy(category)

    async def async_delete_category(self, category_id: str, revision: int) -> None:
        """Remove only the category, retaining its products without a category."""
        async with self._lock:
            current = self._categories.get(category_id)
            if current is None:
                raise CatalogError("La categoría ya no existe.", "not_found")
            if revision != current["revision"]:
                raise CatalogError("Otra sesión ha modificado esta categoría. Vuelve a abrirla.", "conflict")
            now = datetime.now(UTC).isoformat()
            products = self._reassign_category(current["name"], "", now)
            categories = {key: value for key, value in self._categories.items() if key != category_id}
            await self._persist(products, categories)
        self._notify()

    def _reassign_category(self, previous: str, replacement: str, now: str) -> dict:
        return {
            key: {**product, "category": replacement, "revision": product["revision"] + 1,
                  "updated_at": now}
            if product["category"].casefold() == previous.casefold() else product
            for key, product in self._products.items()
        }
