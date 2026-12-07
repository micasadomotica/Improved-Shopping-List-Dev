"""A native Home Assistant panel for existing to-do lists."""

from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers.typing import ConfigType

from .catalog import Catalog
from .ean_links import EANLinks
from .ean_common_index import CommonEANIndex
from .catalog_sources import CatalogSources
from .mercadona_catalog import MercadonaCatalog
from .public_catalogs import CatalogDiscovery, PublicCatalogSource
from .pending_information import PendingInformationRefresh
from .activity import ActivityLog
from .community import CommunityLibrary
from .community_sync import CommunitySync
from .icons import ICONS_URL, IconLibrary
from .list_settings import ListSettings
from .gateway_lists import GatewayLists
from .entity_data import EntityData
from .quantities import ListQuantities
from .notifications import NotificationManager
from .option_lookup import OptionLookup
from .lidl_catalog import LidlCatalog
from .readers import ReaderManager
from .stock import StockManager
from .stock_automation import StockAutomation
from .meal_routines import MealRoutines
from .receipts import ReceiptManager
from .carrefour_account import CarrefourAccount
from .dia_account import DiaAccount
from .lidl_account import LidlAccount
from .mercadona_account import MercadonaAccount
from .ticket_accounts import TicketAccounts
from .purchase_detection import PurchaseDetection
from .alcampo import AlcampoManager
from .dia_prices import DiaPriceManager
from .price_manager import PriceManager, StorePriceView
from .price_history import PriceHistory
from .recurrence import RecurrenceManager
from .const import (
    CONF_TODO_ENTITY,
    DOMAIN,
    NAME,
    PANEL_ELEMENT,
    PANEL_PATH,
    STATIC_URL,
    VERSION,
)
from .websocket import async_register_commands

PLATFORMS = [Platform.SENSOR, Platform.BINARY_SENSOR, Platform.SWITCH, Platform.NUMBER, Platform.TIME]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register public frontend assets once, including after entry reloads."""
    if DOMAIN not in hass.data:
        catalog = Catalog(hass)
        await catalog.async_load()
        settings = ListSettings(hass)
        stock = StockManager(hass, catalog)
        await stock.async_load()
        await catalog.async_migrate_references(stock.receipts)
        ean_links = EANLinks(hass, catalog)
        await ean_links.async_load()
        catalog.ean_links = ean_links
        common_eans=CommonEANIndex(hass,catalog)
        await common_eans.async_load()
        catalog.common_index=common_eans
        readers = ReaderManager(hass, catalog, settings)
        readers.lookup.common_index=common_eans
        readers.stock = stock
        await readers.async_load()
        activity = ActivityLog(hass, catalog, settings, readers)
        await activity.async_load()
        readers.activity = activity
        stock.activity = activity
        meals=MealRoutines(hass,stock,activity)
        await meals.async_load()
        quantities = ListQuantities(hass, catalog, settings, activity)
        await quantities.async_load()
        readers.quantities = quantities
        notifications = NotificationManager(hass, settings, stock, activity, catalog, readers)
        await notifications.async_load()
        gateways = GatewayLists(hass, settings, activity, readers._operation_lock)
        await gateways.async_load()
        stock_automation = StockAutomation(hass,stock,settings,activity,readers._operation_lock)
        stock_automation.quantities = quantities
        prices = PriceManager(hass, catalog, settings, activity)
        await prices.async_load()
        history = PriceHistory(hass)
        await history.async_load()
        prices.history = history
        receipts = ReceiptManager(hass, stock, stock_automation, prices)
        await receipts.documents.async_load()
        receipts.settings = settings
        carrefour_account = CarrefourAccount(hass, receipts, activity)
        await carrefour_account.async_load()
        carrefour_account.settings=settings
        stock_automation.carrefour_account=carrefour_account
        dia_account = DiaAccount(hass,receipts,activity)
        await dia_account.async_load()
        dia_account.settings = settings
        lidl_account = LidlAccount(hass, receipts, activity)
        await lidl_account.async_load()
        receipts.lidl_account = lidl_account
        lidl_account.settings = settings
        mercadona_account = MercadonaAccount(hass, receipts, activity)
        await mercadona_account.async_load()
        mercadona_account.settings = settings
        ticket_accounts = TicketAccounts({"carrefour":carrefour_account, "lidl":lidl_account, "mercadona":mercadona_account},activity,hass)
        await ticket_accounts.async_load()
        receipts.ticket_accounts = ticket_accounts
        stock_automation.ticket_accounts = ticket_accounts
        carrefour_account.ticket_accounts = ticket_accounts
        dia_account.ticket_accounts = ticket_accounts
        lidl_account.ticket_accounts = ticket_accounts
        mercadona_account.ticket_accounts = ticket_accounts
        purchase_detection = PurchaseDetection(hass,settings,receipts,activity,ticket_accounts)
        await purchase_detection.async_load()
        stock_automation.purchase_detection = purchase_detection
        carrefour_account.purchase_detection = purchase_detection
        dia_account.purchase_detection = purchase_detection
        lidl_account.purchase_detection = purchase_detection
        mercadona_account.purchase_detection = purchase_detection
        ticket_accounts.purchase_detection = purchase_detection
        prices.receipts = receipts
        alcampo = AlcampoManager(hass, catalog, settings, prices, receipts, activity)
        await alcampo.async_load()
        prices.alcampo = alcampo
        dia_prices = DiaPriceManager(hass, catalog, settings, prices, receipts, activity)
        await dia_prices.async_load()
        prices.dia_prices = dia_prices
        store_products = StorePriceView(prices, "mercadona")
        recurrence = RecurrenceManager(hass, catalog, settings, activity, readers._operation_lock, stock)
        await recurrence.async_load()
        await recurrence.async_sync_stock()
        icons = IconLibrary(hass)
        await icons.async_load()
        community = CommunityLibrary(hass, icons)
        await community.async_load()
        community_sync = CommunitySync(hass, catalog, icons, prices, readers.lookup)
        await community_sync.async_load()
        prices.community = community_sync
        readers.lookup.community = community_sync
        catalog.community = community_sync
        await hass.http.async_register_static_paths(
            [StaticPathConfig(STATIC_URL, str(Path(__file__).parent / "frontend"), False),
             StaticPathConfig(ICONS_URL, str(icons.directory), True)]
        )
        hass.data[DOMAIN] = {"catalog": catalog, "stock":stock, "receipts":receipts, "stock_automation":stock_automation, "settings": settings, "price_manager":prices, "store_products": store_products, "recurrence": recurrence, "readers": readers, "icons": icons, "community": community, "community_sync": community_sync, "activity": activity, "active": False}
        hass.data[DOMAIN]["purchase_detection"] = purchase_detection
        hass.data[DOMAIN]["carrefour_account"] = carrefour_account
        hass.data[DOMAIN]["dia_account"] = dia_account
        hass.data[DOMAIN]["lidl_account"] = lidl_account
        hass.data[DOMAIN]["mercadona_account"] = mercadona_account
        hass.data[DOMAIN]["ticket_accounts"] = ticket_accounts
        hass.data[DOMAIN]["alcampo"] = alcampo
        hass.data[DOMAIN]["dia_prices"] = dia_prices
        hass.data[DOMAIN]["price_history"] = history
        hass.data[DOMAIN]["gateway_lists"] = gateways
        hass.data[DOMAIN]["quantities"] = quantities
        hass.data[DOMAIN]["entity_data"] = EntityData(hass, hass.data[DOMAIN])
        hass.data[DOMAIN]["notifications"] = notifications
        hass.data[DOMAIN]["option_lookup"] = OptionLookup(hass)
        receipts.option_lookup = hass.data[DOMAIN]["option_lookup"]
        lidl_catalog=LidlCatalog(hass,ean_links,receipts.option_lookup,activity)
        await lidl_catalog.async_load()
        receipts.lidl_catalog=lidl_catalog
        hass.data[DOMAIN]["lidl_catalog"]=lidl_catalog
        hass.data[DOMAIN]["ean_links"] = ean_links
        hass.data[DOMAIN]["common_eans"] = common_eans
        hass.data[DOMAIN]["meal_routines"] = meals
        sources = CatalogSources(hass,catalog,ean_links,hass.data[DOMAIN]["option_lookup"],activity)
        await sources.async_load()
        hass.data[DOMAIN]["catalog_sources"] = sources
        mercadona_catalog=MercadonaCatalog(hass,catalog,ean_links,hass.data[DOMAIN]["option_lookup"],activity)
        await mercadona_catalog.async_load()
        hass.data[DOMAIN]["mercadona_catalog"]=mercadona_catalog
        discovery=CatalogDiscovery(hass,catalog,ean_links,hass.data[DOMAIN]["option_lookup"])
        await discovery.async_load()
        public_catalogs={}
        for store in ("masymas","bm","consum","lasirena","eroski"):
            source=PublicCatalogSource(hass,catalog,ean_links,hass.data[DOMAIN]["option_lookup"],activity,store,discovery)
            await source.async_load()
            public_catalogs[store]=source
        discovery.managers={"alcampo":sources,"mercadona":mercadona_catalog,**public_catalogs}
        readers.lookup.catalog_discovery=discovery
        hass.data[DOMAIN]["public_catalogs"]=public_catalogs
        hass.data[DOMAIN]["catalog_discovery"]=discovery
        pending_refresh=PendingInformationRefresh(hass,catalog,hass.data[DOMAIN]["option_lookup"],prices,activity)
        await pending_refresh.async_load()
        hass.data[DOMAIN]["pending_information_refresh"]=pending_refresh
        async_register_commands(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Add the sidebar panel. List data stays in the selected to-do provider."""
    hass.data[DOMAIN]["settings"].attach(entry)
    await _async_register_panel(hass, entry)
    hass.data[DOMAIN]["active"] = True
    hass.data[DOMAIN]["carrefour_account"].start()
    hass.data[DOMAIN]["lidl_account"].start()
    hass.data[DOMAIN]["mercadona_account"].start()
    hass.data[DOMAIN]["dia_prices"].start()
    hass.data[DOMAIN]["activity"].start()
    hass.data[DOMAIN]["quantities"].start()
    hass.data[DOMAIN]["gateway_lists"].start()
    hass.data[DOMAIN]["stock"].start()
    hass.data[DOMAIN]["purchase_detection"].start()
    hass.data[DOMAIN]["stock_automation"].start()
    if meals:=hass.data[DOMAIN].get('meal_routines'):meals.start()
    hass.data[DOMAIN]["readers"].start()
    hass.data[DOMAIN]["recurrence"].start()
    hass.data[DOMAIN]["community_sync"].start()
    hass.data[DOMAIN]["ean_links"].start()
    if common:=hass.data[DOMAIN].get("common_eans"):common.start()
    hass.data[DOMAIN]["catalog_sources"].start()
    hass.data[DOMAIN]["mercadona_catalog"].start()
    for source in hass.data[DOMAIN]["public_catalogs"].values():source.start()
    hass.data[DOMAIN]["pending_information_refresh"].start()
    hass.data[DOMAIN]["price_manager"].start()
    hass.data[DOMAIN]["alcampo"].start()
    hass.data[DOMAIN]["entity_data"].start()
    hass.data[DOMAIN]["notifications"].start()
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    hass.data[DOMAIN]["settings"].notify()
    entry.async_on_unload(entry.add_update_listener(_async_options_updated))
    return True


async def _async_register_panel(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_PATH,
        webcomponent_name=PANEL_ELEMENT,
        sidebar_title=NAME,
        sidebar_icon="mdi:shopping",
        module_url=f"{STATIC_URL}/panel.js?v={VERSION}",
        config={
            "default_entity": entry.options.get(
                CONF_TODO_ENTITY, entry.data[CONF_TODO_ENTITY]
            ),
            "version": VERSION,
        },
        require_admin=False,
    )


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Remove the panel without changing any shopping-list items."""
    if not await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        return False
    await hass.data[DOMAIN]["notifications"].async_stop()
    hass.data[DOMAIN]["entity_data"].stop()
    frontend.async_remove_panel(hass, PANEL_PATH)
    hass.data[DOMAIN]["active"] = False
    await hass.data[DOMAIN]["pending_information_refresh"].async_stop()
    await hass.data[DOMAIN]["catalog_sources"].async_stop()
    await hass.data[DOMAIN]["mercadona_catalog"].async_stop()
    for source in hass.data[DOMAIN]["public_catalogs"].values():await source.async_stop()
    hass.data[DOMAIN]["option_lookup"].close()
    hass.data[DOMAIN]["lidl_catalog"].close()
    await hass.data[DOMAIN]["purchase_detection"].async_stop()
    await hass.data[DOMAIN]["carrefour_account"].async_stop()
    await hass.data[DOMAIN]["dia_account"].async_stop()
    await hass.data[DOMAIN]["lidl_account"].async_stop()
    await hass.data[DOMAIN]["mercadona_account"].async_stop()
    await hass.data[DOMAIN]["dia_prices"].async_stop()
    await hass.data[DOMAIN]["quantities"].async_stop()
    await hass.data[DOMAIN]["gateway_lists"].async_stop()
    await hass.data[DOMAIN]["community_sync"].async_stop()
    await hass.data[DOMAIN]["ean_links"].async_stop()
    if common:=hass.data[DOMAIN].get("common_eans"):await common.async_stop()
    hass.data[DOMAIN]["stock"].stop()
    await hass.data[DOMAIN]["stock_automation"].async_stop()
    if meals:=hass.data[DOMAIN].get('meal_routines'):await meals.async_stop()
    await hass.data[DOMAIN]["alcampo"].async_stop()
    await hass.data[DOMAIN]["price_manager"].async_stop()
    await hass.data[DOMAIN]["recurrence"].async_stop()
    hass.data[DOMAIN]["settings"].detach()
    await hass.data[DOMAIN]["readers"].async_stop()
    await hass.data[DOMAIN]["activity"].async_stop()
    return True


async def _async_options_updated(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Notify open panels while keeping provider subscriptions alive."""
    if not hass.data[DOMAIN]["active"]:
        return
    hass.data[DOMAIN]["settings"].notify()
    panel = hass.data.get(frontend.DATA_PANELS, {}).get(PANEL_PATH)
    if panel:
        frontend.async_register_built_in_panel(
            hass, component_name="custom", sidebar_title=NAME, sidebar_icon="mdi:shopping",
            frontend_url_path=PANEL_PATH, require_admin=False, update=True,
            config={**panel.config, "default_entity": entry.options.get(CONF_TODO_ENTITY, entry.data[CONF_TODO_ENTITY])},
        )
