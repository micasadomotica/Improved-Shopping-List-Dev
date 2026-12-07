"""Synthetic PDFs only: persistence, access control and archive isolation."""
import base64
from copy import deepcopy
from unittest.mock import AsyncMock

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.improved_shopping_list_dev.catalog import CatalogError
from custom_components.improved_shopping_list_dev.const import DOMAIN, CONF_TODO_ENTITY
from custom_components.improved_shopping_list_dev.receipt_documents import ReceiptDocuments


async def test_documents_survive_reload_deduplicate_and_keep_original(hass):
    documents = ReceiptDocuments(hass)
    receipt = {"store": "mercadona", "identity": "SYNTHETIC", "id": "one"}
    original = b"%PDF-1.4 synthetic private original"
    await documents.async_save(receipt, original)
    restored = ReceiptDocuments(hass)
    await restored.async_load()
    assert restored.has(receipt)
    await restored.async_save({**receipt, "account_key": "alias"}, b"%PDF-later encoding")
    assert base64.b64decode((await restored.async_get({"store":"mercadona", "account_key":"alias"}))["pdf"]) == original
    assert len(set(restored._index.values())) == 1
    with pytest.raises(CatalogError):
        await restored.async_get({"store":"lidl", "identity":"SYNTHETIC"})
    for data in (b"not a PDF", b"%PDF-" + b"0"*(2*1024*1024)):
        with pytest.raises(CatalogError):
            await restored.async_save(receipt, data)


async def test_document_api_requires_admin_and_draft_owner(hass, hass_ws_client, hass_read_only_user):
    entry=MockConfigEntry(domain=DOMAIN,data={CONF_TODO_ENTITY:"todo.shopping_list"});entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    manager=hass.data[DOMAIN]["receipts"]
    receipt={"id":"synthetic", "store":"mercadona", "identity":"test", "purchased_at":"2026-01-02T10:00:00", "total":1, "lines":[]}
    manager.stock.receipts["history"][receipt["id"]]=deepcopy(receipt)
    await manager.documents.async_save(receipt,b"%PDF-private")
    assert "pdf" not in manager.snapshot["receipts"][0]
    assert manager.snapshot["receipts"][0]["has_pdf"]
    client=await hass_ws_client(hass)
    await client.send_json({"id":1,"type":f"{DOMAIN}/receipts/pdf","receipt_id":"synthetic"})
    assert base64.b64decode((await client.receive_json())["result"]["pdf"])==b"%PDF-private"
    manager._drafts["private-token"]={"owner":"another-user","expires":99999999999,"receipt":receipt}
    await client.send_json({"id":2,"type":f"{DOMAIN}/receipts/pdf","token":"private-token"})
    assert not (await client.receive_json())["success"]
    token=await hass.auth.async_create_refresh_token(hass_read_only_user,client_id="http://test.local")
    readonly=await hass_ws_client(hass,hass.auth.async_create_access_token(token))
    await readonly.send_json({"id":1,"type":f"{DOMAIN}/receipts/pdf","receipt_id":"synthetic"})
    assert not (await readonly.receive_json())["success"]
    assert manager.stock.receipts["history"]["synthetic"]==receipt
    account=hass.data[DOMAIN]["mercadona_account"]
    account.async_recover_documents=AsyncMock(return_value={"downloaded":1,"existing":0,"missing":0})
    await client.send_json({"id":3,"type":f"{DOMAIN}/mercadona_account/recover_documents"})
    assert (await client.receive_json())["result"]["documents"]["downloaded"]==1
    await readonly.send_json({"id":2,"type":f"{DOMAIN}/mercadona_account/recover_documents"})
    assert not (await readonly.receive_json())["success"]
    assert account.async_recover_documents.await_count==1
    await client.send_json({"id":4,"type":f"{DOMAIN}/panel_version"})
    from custom_components.improved_shopping_list_dev.const import VERSION
    assert (await client.receive_json())["result"]["version"]==VERSION
    assert await hass.config_entries.async_unload(entry.entry_id)
