"""Private original PDFs. Never exposed as static/public files or in snapshots."""
import asyncio
import base64
from hashlib import sha256

from homeassistant.helpers.storage import Store

from .catalog import CatalogError
from .const import DOMAIN
from .receipt_parser import MAX_PDF_BYTES


class ReceiptDocuments:
    def __init__(self, hass):
        self.hass = hass
        self._store = Store(hass, 1, f"{DOMAIN}.receipt_documents", private=True)
        self._index = {}
        self._loaded = False
        self._lock = asyncio.Lock()

    async def async_load(self):
        if not self._loaded:
            self._index = await self._store.async_load() or {}
            self._loaded = True

    @staticmethod
    def keys(receipt):
        store = receipt.get("store", "")
        values = [f"{kind}:{receipt[kind]}" for kind in ("identity", "account_key", "digest", "id") if receipt.get(kind)]
        return [sha256((store+":"+value).encode()).hexdigest() for value in values]

    def has(self, receipt):
        return any(key in self._index for key in self.keys(receipt))

    def _document_store(self, digest):
        return Store(self.hass, 1, f"{DOMAIN}.receipt_pdf.{digest}", private=True)

    async def async_save(self, receipt, content):
        if not content.startswith(b"%PDF-") or len(content) > MAX_PDF_BYTES:
            raise CatalogError("Sube un PDF de hasta 2 MB.")
        keys = self.keys(receipt)
        if not keys:
            raise CatalogError("El ticket no tiene una identidad válida.")
        async with self._lock:
            await self.async_load()
            digest = sha256(content).hexdigest()
            # One immutable original per ticket, even if a later mail has a new PDF encoding.
            digest = next((self._index[key] for key in keys if key in self._index), digest)
            if digest not in self._index.values():
                if len(set(self._index.values())) >= 2000:
                    raise CatalogError("El archivo privado ha alcanzado los 2000 PDF.")
                await self._document_store(digest).async_save({"pdf": base64.b64encode(content).decode("ascii")})
            updated = {**self._index, **dict.fromkeys(keys, digest)}
            await self._store.async_save(updated)
            self._index = updated

    async def async_get(self, receipt):
        await self.async_load()
        digest = next((self._index[key] for key in self.keys(receipt) if key in self._index), None)
        document = await self._document_store(digest).async_load() if digest else None
        if not document:
            raise CatalogError("Este ticket no tiene un PDF guardado. Recupéralo desde Ticket digital.")
        return {"pdf": document["pdf"]}
