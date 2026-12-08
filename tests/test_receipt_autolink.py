"""Synthetic receipts: automatic links never replay stock/list side effects."""
import asyncio
from copy import deepcopy
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from custom_components.improved_shopping_list_dev.catalog import Catalog, CatalogError
from custom_components.improved_shopping_list_dev.const import DOMAIN
from custom_components.improved_shopping_list_dev.receipts import ReceiptManager
from custom_components.improved_shopping_list_dev.receipt_autolink import safe_candidate
from custom_components.improved_shopping_list_dev.stock import StockManager


CANDIDATE = {"name":"Llet semidesnatada Hacendado", "url":"https://tienda.mercadona.es/product/10381", "reference_id":"10381",
             "price":4.98, "pack_units":6, "content_quantity":6, "content_unit":"l", "search_complete":True}
OPTION = {"store":"mercadona", "name":CANDIDATE["name"], "reference_id":"10381", "url":CANDIDATE["url"],
          "unit_price":4.98, "content_quantity":6, "content_unit":"l", "checked_at":1800000000, "sale_mode":"package"}


def receipt(identifier="synthetic-1"):
    return {"id":identifier, "digest":identifier, "store":"mercadona", "store_name":"Mercadona", "purchased_at":"2026-12-01T10:00:00",
            "total":9.96, "lines":[{"id":"1", "description":"LLET SEMI P6", "count":2, "unit_price":4.98, "amount":9.96,
                                    "pack_quantity":None, "pack_unit":""}]}


@pytest.fixture
async def manager(hass):
    catalog=Catalog(hass);await catalog.async_load()
    stock=StockManager(hass,catalog);await stock.async_load()
    automation=SimpleNamespace(async_check=AsyncMock(), settings=SimpleNamespace(snapshot={"primary_entity":"todo.casa"}))
    manager=ReceiptManager(hass,stock,automation,SimpleNamespace(_notify=lambda:None))
    hass.data[DOMAIN]={"active":True,"mercadona_account":SimpleNamespace(auto_link=True,catalog_language="ca"),
                      "store_search":SimpleNamespace(async_search=AsyncMock(return_value={"results":[{"store":"mercadona","candidates":[CANDIDATE]}]})),
                      "option_lookup":SimpleNamespace(retrieve=AsyncMock(return_value=deepcopy(OPTION)))}
    return manager


async def test_import_creates_private_reviewable_product_and_reuses_learned_link(manager,hass,product_translation):
    before=deepcopy(manager.stock.snapshot)
    preview=await manager._prepare_preview(receipt(),"owner")
    product=manager.stock.catalog.products[0]
    assert preview["receipt"]["lines"][0]["product_id"]==product["id"]
    assert preview["receipt"]["lines"][0]["auto_linked"]
    assert product["automatic_origin"]["reviewed"] is False
    assert product["commercial_references"][0]["last_price"]["price"]==4.98
    assert manager.stock.snapshot["items"]==before["items"] and manager.stock.receipts["history"]=={}
    product_translation.assert_not_called()
    restored=Catalog(hass);await restored.async_load()
    assert restored.products[0]["automatic_origin"]==product["automatic_origin"]
    await manager._prepare_preview(receipt("synthetic-2"),"owner")
    assert len(manager.stock.catalog.products)==1
    hass.data[DOMAIN]["store_search"].async_search.assert_awaited_once_with("LLET semidesnatada","mercadona")
    assert (await manager.async_apply_confirmation_policy(preview,"owner"))==preview


async def test_disabled_setting_manual_retry_preserves_stock_and_can_mark_reviewed(manager,hass):
    hass.data[DOMAIN]["mercadona_account"].auto_link=False
    preview=await manager._prepare_preview(receipt(),"owner")
    assert manager.stock.catalog.products==[]
    hass.data[DOMAIN]["store_search"].async_search.assert_not_called()
    result=await manager.async_search_pending(preview["token"],"owner",[{"id":"1","product_id":""}])
    product=manager.stock.catalog.products[0]
    assert result["receipt"]["lines"][0]["matched"] and not manager.stock._items
    reviewed=await manager.stock.catalog.async_review_automatic(product["id"],product["revision"])
    assert reviewed["automatic_origin"]["reviewed"]
    assert not manager.stock._items and not manager.stock.receipts["history"]
    saved=await manager.stock.catalog.async_save_product({"id":reviewed["id"],"revision":reviewed["revision"],"name":"Leche"})
    assert saved["automatic_origin"]["reviewed"]
    with pytest.raises(CatalogError):
        await manager.async_search_pending(preview["token"],"another-owner",[{"id":"1","product_id":""}])


async def test_same_reference_in_existing_catalog_is_reused_and_not_marked_new(manager):
    origin={"store":"mercadona","receipt_id":"old","reference_id":"10381","reviewed":True}
    existing=await manager.stock.catalog.async_save_product({"name":"Mi leche", "commercial_references":[{"store":"mercadona","reference_id":"10381","url":OPTION["url"],"name":"Leche"}]},receipt_origin=origin)
    await manager._prepare_preview(receipt(),"owner")
    assert len(manager.stock.catalog.products)==1 and manager.stock.catalog.products[0]["id"]==existing["id"]
    assert manager.stock.catalog.products[0]["automatic_origin"]==origin


@pytest.mark.parametrize("change", [{"price":5.0},{"pack_units":1},{"search_complete":False},{"name":"Bebida de avena"},{"approximate":True}])
async def test_unsafe_matches_remain_pending(manager,hass,change):
    hass.data[DOMAIN]["store_search"].async_search.return_value={"results":[{"store":"mercadona","candidates":[{**CANDIDATE,**change}]}]}
    preview=await manager._prepare_preview(receipt(),"owner")
    assert not preview["receipt"]["lines"][0]["matched"] and not manager.stock.catalog.products
    hass.data[DOMAIN]["option_lookup"].retrieve.assert_not_called()


async def test_fresh_price_change_error_and_tie_do_not_create(manager,hass):
    hass.data[DOMAIN]["option_lookup"].retrieve.return_value={**OPTION,"unit_price":5.1}
    await manager._prepare_preview(receipt(),"owner")
    assert not manager.stock.catalog.products
    assert safe_candidate(receipt()["lines"][0],[CANDIDATE,{**CANDIDATE,"url":"other"}]) is None
    hass.data[DOMAIN]["store_search"].async_search.return_value={"results":[{"store":"mercadona","error":"Unavailable","candidates":[]}]}
    preview=await manager._prepare_preview(receipt(),"owner")
    assert preview["receipt"]["autolink_notice"] and not manager.stock.catalog.products


async def test_parallel_imports_deduplicate_and_discarded_lines_are_not_created(manager,hass):
    await asyncio.gather(manager._prepare_preview(receipt(),"a"),manager._prepare_preview(receipt("other"),"b"))
    assert len(manager.stock.catalog.products)==1
    hass.data[DOMAIN]["mercadona_account"].auto_link=False
    other=receipt("third");other["lines"][0]["description"]="LLET SEMIDESNATADA P6"
    draft=await manager._prepare_preview(other,"owner")
    before=hass.data[DOMAIN]["store_search"].async_search.await_count
    await manager.async_search_pending(draft["token"],"owner",[{"id":"1","product_id":""}],["1"])
    assert hass.data[DOMAIN]["store_search"].async_search.await_count==before


async def test_correcting_an_auto_link_does_not_transfer_its_store_reference(manager):
    preview=await manager._prepare_preview(receipt(),"owner")
    other=await manager.stock.catalog.async_save_product({"name":"Otra leche"})
    await manager.async_link(preview["token"],"owner",[{"id":"1","product_id":other["id"]}])
    alias=manager.stock.receipts["aliases"]["mercadona:llet semi p6"]
    assert alias["product_id"]==other["id"] and not alias.get("automatic") and not alias.get("reference_id")
    corrected=next(p for p in manager.stock.catalog.products if p["id"]==other["id"])
    assert not any(ref.get("reference_id")=="10381" for ref in corrected["commercial_references"])


async def test_existing_receipt_search_preserves_applied_effects_and_can_correct_new_link(manager,hass):
    hass.data[DOMAIN]["mercadona_account"].auto_link=False
    preview=await manager._prepare_preview(receipt(),"owner")
    original=deepcopy(preview["receipt"])
    original.update(currency="EUR",list_actions=[{"state":"applied","product_id":"older","line_ids":["old-line"]}],list_reviewed_lines=["old-line"])
    manager.stock.receipts["history"][original["id"]]=deepcopy(original)
    draft=manager._draft(preview["token"],"owner");draft["reprocess_original"]=deepcopy(original)
    before=deepcopy(manager.stock.receipts["history"])
    await manager.async_search_pending(preview["token"],"owner",[{"id":"1","product_id":""}])
    assert manager.stock.receipts["history"]==before and not manager.stock._items
    other=await manager.stock.catalog.async_save_product({"name":"Leche elegida a mano"})
    result=await manager._async_reprocess_purchase(preview["token"],"owner",[{"id":"1","product_id":other["id"],"pack_quantity":None,"pack_unit":""}])
    assert result["lines"][0]["product_id"]==other["id"]
    assert result["list_actions"]==original["list_actions"] and not manager.stock._items
    assert not result["lines"][0].get("reference_id")


async def test_storage_failure_leaves_retryable_link_without_duplicate_product(manager,monkeypatch):
    persist=manager.stock._persist
    monkeypatch.setattr(manager.stock,"_persist",AsyncMock(side_effect=OSError("disk")))
    preview=await manager._prepare_preview(receipt(),"owner")
    assert not preview["receipt"]["lines"][0]["matched"] and preview["receipt"]["autolink_notice"]
    assert len(manager.stock.catalog.products)==1 and not manager.stock.receipts["aliases"]
    monkeypatch.setattr(manager.stock,"_persist",persist)
    await manager.async_search_pending(preview["token"],"owner",[{"id":"1","product_id":""}])
    assert len(manager.stock.catalog.products)==1 and manager.stock.receipts["aliases"]


async def test_review_and_search_websockets_require_admin(hass,hass_ws_client,hass_read_only_user):
    from pytest_homeassistant_custom_component.common import MockConfigEntry
    from custom_components.improved_shopping_list_dev.const import CONF_TODO_ENTITY
    entry=MockConfigEntry(domain=DOMAIN,data={CONF_TODO_ENTITY:"todo.shopping_list"});entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    token=await hass.auth.async_create_refresh_token(hass_read_only_user,client_id="http://test.local")
    client=await hass_ws_client(hass,hass.auth.async_create_access_token(token))
    for identifier,command in enumerate([
        {"type":f"{DOMAIN}/catalog/review_automatic","product_id":"x","revision":1},
        {"type":f"{DOMAIN}/receipts/search_pending","token":"x","lines":[]},
    ],1):
        await client.send_json({"id":identifier,**command})
        assert (await client.receive_json())["error"]["code"]=="unauthorized"
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_origin_is_private_and_failed_review_is_not_published(manager,monkeypatch):
    import base64
    from custom_components.improved_shopping_list_dev.community import build_catalog_export
    await manager._prepare_preview(receipt(),"owner")
    product=manager.stock.catalog.products[0]
    exported=base64.b64decode(build_catalog_export([product],[])["data"]).decode()
    assert "automatic_origin" not in exported and "synthetic-1" not in exported and "LLET SEMI P6" not in exported
    monkeypatch.setattr(manager.stock.catalog,"_persist",AsyncMock(side_effect=OSError("disk")))
    with pytest.raises(OSError):
        await manager.stock.catalog.async_review_automatic(product["id"],product["revision"])
    assert not manager.stock.catalog.products[0]["automatic_origin"]["reviewed"]
    assert manager.stock.receipts["aliases"]["mercadona:llet semi p6"]["reference_id"]=="10381"


async def test_changed_format_and_inactive_reference_are_not_relinked(manager,hass):
    hass.data[DOMAIN]["option_lookup"].retrieve.return_value={**OPTION,"content_quantity":1}
    await manager._prepare_preview(receipt(),"owner")
    assert not manager.stock.catalog.products
    hass.data[DOMAIN]["option_lookup"].retrieve.return_value=deepcopy(OPTION)
    await manager._prepare_preview(receipt("second"),"owner")
    product=manager.stock.catalog.products[0];product["commercial_references"][0]["active"]=False
    await manager.stock.catalog.async_save_product({key:product[key] for key in ("id","revision","name","commercial_references")})
    preview=await manager._prepare_preview(receipt("third"),"owner")
    assert not preview["receipt"]["lines"][0]["matched"] and len(manager.stock.catalog.products)==1


async def test_auto_purchase_policy_confirms_safe_new_product_only_once(manager):
    manager.settings=SimpleNamespace(snapshot={"receipt_confirmation":{"mercadona":"automatic"}})
    manager.automation._operation_lock=asyncio.Lock()
    manager.automation._lock=asyncio.Lock()
    preview=await manager._prepare_preview(receipt(),"owner")
    result=await manager.async_apply_confirmation_policy(preview,"owner")
    assert result["automatic"] and result["receipt"]["lines"][0]["confirmed"]
    assert manager.stock.snapshot["items"][0]["quantity"]==2
    assert not manager.stock.catalog.products[0]["automatic_origin"]["reviewed"]
    before=deepcopy(manager.stock.snapshot)
    reviewed=await manager.async_review_saved(result["receipt"]["id"],"owner")
    await manager.async_search_pending(reviewed["token"],"owner",[{"id":"1","product_id":manager.stock.catalog.products[0]["id"]}])
    assert manager.stock.snapshot==before
