"""Receipts: verified quantities, private previews and atomic purchase reconciliation."""

import asyncio
import base64
from copy import deepcopy
from datetime import datetime, timedelta
from io import BytesIO
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from pypdf import PdfWriter
from pypdf.generic import DictionaryObject, NameObject, DecodedStreamObject
from pytest_homeassistant_custom_component.common import MockConfigEntry
from homeassistant.util import dt as dt_util

from custom_components.improved_shopping_list_dev.catalog import Catalog, CatalogError
from custom_components.improved_shopping_list_dev.const import DOMAIN, CONF_TODO_ENTITY
from custom_components.improved_shopping_list_dev.receipt_parser import parse_carrefour, parse_carrefour_invoice, parse_mercadona, extract_receipt, extract_carrefour_account_ticket
from custom_components.improved_shopping_list_dev.receipts import ReceiptManager, converted_quantity
from custom_components.improved_shopping_list_dev.stock import StockManager


def receipt_text():
    date = (dt_util.now()-timedelta(hours=2)).strftime('%d/%m/%Y %H:%M:%S')
    return f'''Centros Comerciales Carrefour S.A
SEITAN 250 G 2,65
FLAUTIN CEREALES
2 x ( 0,44 ) 0,88
ANACARDO CRUDO 200 2,69
SUBTOTAL 6,22
DTO. CUPON 4X60 EUR -1,00
4 ART. TOTAL A PAGAR : 5,22
NRF: TEST0001
{date}
VISA CONTACTLESS
PAN: PRIVATE_PAYMENT_DATA
SOCIO CLUB: PRIVATE_CUSTOMER
'''


def pdf_bytes(text):
    writer=PdfWriter();page=writer.add_blank_page(width=600,height=800)
    font=DictionaryObject({NameObject('/Type'):NameObject('/Font'),NameObject('/Subtype'):NameObject('/Type1'),NameObject('/BaseFont'):NameObject('/Helvetica'),NameObject('/Encoding'):NameObject('/WinAnsiEncoding')})
    page[NameObject('/Resources')]=DictionaryObject({NameObject('/Font'):DictionaryObject({NameObject('/F1'):writer._add_object(font)})})
    content=DecodedStreamObject()
    lines=[line.replace('\\','\\\\').replace('(','\\(').replace(')','\\)') for line in text.splitlines()]
    content.set_data(('BT /F1 10 Tf 20 760 Td 14 TL '+ ' '.join(f'({line}) Tj T*' for line in lines)+' ET').encode('cp1252'))
    page[NameObject('/Contents')]=writer._add_object(content)
    output=BytesIO();writer.write(output);return output.getvalue()


def test_carrefour_parser_pack_units_coupons_and_multiples():
    receipt=parse_carrefour(receipt_text())
    assert receipt['total']==5.22 and receipt['subtotal']==6.22 and receipt['discount']==1
    assert receipt['article_count']==4 and len(receipt['lines'])==3
    assert converted_quantity(receipt['lines'][0],'g')==250
    assert converted_quantity(receipt['lines'][0],'kg')==.25
    assert converted_quantity(receipt['lines'][0],'l') is None
    assert receipt['lines'][1]['count']==2 and receipt['lines'][1]['unit_price']==.44
    assert receipt['lines'][2]['pack_quantity'] is None
    assert 'PRIVATE_' not in str(receipt)
    with pytest.raises(CatalogError,match='subtotal'):
        parse_carrefour(receipt_text().replace('SUBTOTAL 6,22','SUBTOTAL 8,22'))
    with pytest.raises(CatalogError,match='artículos'):
        parse_carrefour(receipt_text().replace('4 ART.','5 ART.'))


def test_pdf_text_and_no_ocr_or_invalid_upload():
    assert extract_receipt(pdf_bytes(receipt_text()))['total']==5.22
    with pytest.raises(CatalogError,match='PDF'):
        extract_receipt(b'not a pdf')
    with pytest.raises(CatalogError,match='OCR'):
        extract_receipt(pdf_bytes(''))
    with pytest.raises(CatalogError,match='todavía'):
        parse_carrefour(receipt_text().replace('Carrefour','Another shop'))


async def setup_manager(hass):
    catalog=Catalog(hass);await catalog.async_load()
    product=await catalog.async_save_product({'name':'Seitán'})
    stock=StockManager(hass,catalog);await stock.async_load()
    item=await stock.async_add('Seitán')
    fields=('quantity','unit','mode','days','refill_quantity','reorder_enabled','reorder_at','list_entity','usage_entity','usage_state','usage_amount')
    config={key:item[key] for key in fields};config.update(quantity=20,unit='g',refill_quantity=250)
    item=await stock.async_save(item['id'],item['revision'],config)
    automation=SimpleNamespace(_lock=asyncio.Lock(),async_check=AsyncMock(),_snapshots={
        'todo.main':{'uid1':{'status':'needs_action','summary':'Seitan'}}},settings=SimpleNamespace(snapshot={'primary_entity':'todo.main'}))
    prices=SimpleNamespace(_notify=lambda:None)
    manager=ReceiptManager(hass,stock,automation,prices)
    return SimpleNamespace(manager=manager,stock=stock,item=item,product=product,automation=automation)


def mercadona_text():
    """Invented receipt; no household purchases, address or payment data."""
    date = (dt_util.now()-timedelta(hours=2)).strftime('%d/%m/%Y %H:%M')
    return f'''MERCADONA, S.A.
{date} OP: 999999
FACTURA SIMPLIFICADA: 9999-999-100001
Cnt. Descripció                        P. Unit      Import
1 CRUIXENT 200                                      1,23
2 BEGUDA CIVADA 1 L                    1,10         2,20
3 DAUS VEGETALS 250 G                  2,00         6,00
TOTAL (€)                                          9,43
TARGETA BANCÀRIA                                    9,43
PRIVATE_PAYMENT_DATA
PRIVATE_CUSTOMER
'''


@pytest.mark.parametrize('header', ['Cnt. Descripció', 'Cant. Descripción'])
def test_mercadona_pdf_counts_prices_formats_and_privacy(header):
    text = mercadona_text().replace('Cnt. Descripció', header)
    receipt = extract_receipt(pdf_bytes(text))
    assert receipt['store'] == 'mercadona' and receipt['total'] == 9.43
    assert receipt['article_count'] == 6 and len(receipt['lines']) == 3
    assert [line['count'] for line in receipt['lines']] == [1, 2, 3]
    assert [line['unit_price'] for line in receipt['lines']] == [1.23, 1.1, 2]
    assert receipt['lines'][0]['pack_quantity'] is None
    assert converted_quantity(receipt['lines'][1], 'l') == 2
    assert converted_quantity(receipt['lines'][2], 'g') == 750
    assert all(not line.get('ean') and not line.get('reference_id') for line in receipt['lines'])
    assert 'PRIVATE_' not in str(receipt)
    assert receipt['id'] == extract_receipt(pdf_bytes(text+'\nExtra footer'))['id']


@pytest.mark.parametrize(('old', 'new'), [
    ('TOTAL (€)                                          9,43', 'TOTAL (€) 8,43'),
    ('1,10         2,20', '1,10         2,30'),
    ('2 BEGUDA', '0 BEGUDA'),
    ('1,10         2,20', '2,20'),
    ('1 CRUIXENT 200', 'DESCUENTO CRUIXENT'),
    ('TOTAL (€)', '0,455 kg 3,50 €/kg\nTOTAL (€)'),
    ('Cnt. Descripció', 'Unknown header'),
    ('9999-999-100001', 'unknown'),
])
def test_mercadona_rejects_unverified_lines_and_totals(old, new):
    with pytest.raises(CatalogError):
        parse_mercadona(mercadona_text().replace(old, new))


async def test_mercadona_description_link_survives_reload_and_is_store_scoped(hass):
    env = await setup_manager(hass)
    before = deepcopy(env.stock.snapshot['items'])
    draft = await env.manager.async_preview(base64.b64encode(pdf_bytes(mercadona_text())).decode(), 'owner')
    assert not draft['receipt']['lines'][2]['matched']
    links = [{'id': line['id'], 'product_id': env.product['id'] if line['id']=='2' else ''} for line in draft['receipt']['lines']]
    await env.manager.async_link(draft['token'], 'owner', links)
    env.manager.discard(draft['token'], 'owner')
    assert env.stock.snapshot['items'] == before
    restored = StockManager(hass, env.stock.catalog)
    await restored.async_load()
    manager = ReceiptManager(hass, restored, env.automation, env.manager.prices)
    again = await manager.async_preview(base64.b64encode(pdf_bytes(mercadona_text().replace('100001', '100002'))).decode(), 'owner')
    line = again['receipt']['lines'][2]
    assert line['matched'] and line['product_id'] == env.product['id'] and line['quantity'] == 750
    assert not again['receipt']['lines'][0]['matched']
    other = parse_mercadona(mercadona_text())
    other.update(store='carrefour', store_name='Carrefour', id='another-store', digest='another-store')
    other = await manager._prepare_preview(other, 'owner')
    assert not other['receipt']['lines'][2]['matched']


async def test_catalan_milk_alias_survives_language_change_and_reload(hass):
    env=await setup_manager(hass)
    milk=await env.stock.catalog.async_save_product({'name':'Leche semidesnatada','commercial_references':[
        {'store':'mercadona','reference_id':'10381','url':'https://tienda.mercadona.es/product/10381',
         'name':'Llet semidesnatada Hacendado','sale_mode':'package'}]})
    text=mercadona_text().replace('CRUIXENT 200','LLET SEMI P6')
    draft=await env.manager.async_preview(base64.b64encode(pdf_bytes(text)).decode(),'owner')
    before=deepcopy(env.stock.snapshot['items'])
    await env.manager.async_link(draft['token'],'owner',[{'id':line['id'],'product_id':milk['id'] if line['id']=='0' else ''} for line in draft['receipt']['lines']])
    env.manager.discard(draft['token'],'owner')
    hass.data.setdefault(DOMAIN,{})['mercadona_account']=SimpleNamespace(catalog_language='es')
    restored=StockManager(hass,env.stock.catalog);await restored.async_load()
    manager=ReceiptManager(hass,restored,env.automation,env.manager.prices)
    again=await manager.async_preview(base64.b64encode(pdf_bytes(text.replace('100001','100002'))).decode(),'owner')
    line=again['receipt']['lines'][0]
    assert line['description']=='LLET SEMI P6' and line['matched'] and line['product_id']==milk['id']
    assert restored.snapshot['items']==before
    assert manager.snapshot['receipts']==[]


async def test_reviewed_receipt_reprocessing_updates_formats_without_repeating_stock_or_purchase(hass):
    env=await setup_manager(hass)
    draft=await preview(env)
    saved=await env.manager.async_confirm(draft['token'],'owner',selections(draft,env.product),True)
    items=deepcopy(env.stock._items);purchases=deepcopy(env.stock.receipts['purchases']);coverage=deepcopy(env.stock.receipts['coverage'])
    review=await env.manager.async_review_saved(saved['id'],'owner')
    assert review['reprocess'] and all(not line['replenish'] for line in review['receipt']['lines'])
    with pytest.raises(CatalogError):
        await env.manager.async_confirm(review['token'],'owner',selections(review,env.product),True)
    updates=[{'id':line['id'],'pack_quantity':500 if line['id']=='0' else None,'pack_unit':'g' if line['id']=='0' else ''} for line in review['receipt']['lines']]
    with pytest.raises(CatalogError):
        await env.manager.async_reprocess(review['token'],'other-user',updates)
    changed=await env.manager.async_reprocess(review['token'],'owner',updates)
    assert env.stock._items==items and env.stock.receipts['purchases']==purchases and env.stock.receipts['coverage']==coverage
    assert len(env.stock.receipts['history'])==1
    assert changed['id']==saved['id'] and changed['total']==saved['total'] and changed['purchased_at']==saved['purchased_at']
    assert [(line['count'],line['unit_price'],line['price_saved'],line['replenished'],line['quantity']) for line in changed['lines']]==[(line['count'],line['unit_price'],line['price_saved'],line['replenished'],line['quantity']) for line in saved['lines']]
    assert env.stock.catalog.products[0]['commercial_references'][0]['content_quantity']==500
    first=await env.manager.async_review_saved(saved['id'],'owner')
    second=await env.manager.async_review_saved(saved['id'],'owner')
    updates[0]['pack_quantity']=600
    await env.manager.async_reprocess(first['token'],'owner',updates)
    with pytest.raises(CatalogError,match='cambiado'):
        await env.manager.async_reprocess(second['token'],'owner',updates)
    assert env.stock._items==items


async def preview(env):
    return await env.manager.async_preview(base64.b64encode(pdf_bytes(receipt_text())).decode(),'owner')


def selections(draft, product, quantity=250, purchase_id=''):
    return [{'id':line['id'],'product_id':product['id'] if index==0 else '',
        'replenish':index==0,'quantity':quantity if index==0 else None,'purchase_id':purchase_id if index==0 else ''}
        for index,line in enumerate(draft['receipt']['lines'])]


async def test_preview_confirm_atomic_history_restart_and_later_purchase(hass):
    env=await setup_manager(hass);draft=await preview(env)
    assert env.stock.snapshot['items'][0]['quantity']==20 and not env.manager.snapshot['receipts']
    assert draft['receipt']['lines'][0]['replenish'] is False  # Similarity is a proposal, not a proven match.
    with pytest.raises(CatalogError,match='caducado'):
        await env.manager.async_confirm(draft['token'],'different-owner',selections(draft,env.product),True)
    receipt=await env.manager.async_confirm(draft['token'],'owner',selections(draft,env.product),True)
    assert env.stock.snapshot['items'][0]['quantity']==270
    assert receipt['total']==5.22 and len(env.manager.snapshot['receipts'])==1
    assert env.manager.offers_for(env.product)[0]['price']==2.65
    assert 'PRIVATE_' not in str(env.stock.receipts)
    restored=StockManager(hass,env.stock.catalog);await restored.async_load()
    assert restored.receipts==env.stock.receipts and restored.snapshot==env.stock.snapshot
    item=env.stock.snapshot['items'][0]
    event={'id':'completion-1','at':datetime.now().timestamp(),'list_entity':'todo.main','uid':'uid1'}
    await env.stock.async_automatic(item['id'],item['config_revision'],'purchase',event)
    assert env.stock.snapshot['items'][0]['quantity']==270
    await env.stock.async_automatic(item['id'],item['config_revision'],'purchase',event)
    assert env.stock.snapshot['items'][0]['quantity']==270
    with pytest.raises(CatalogError,match='ya se ha importado'):
        await preview(env)
    assert len(env.manager.snapshot['receipts'])==1


async def test_receipt_adjusts_previous_refill_preserving_subsequent_consumption(hass):
    env=await setup_manager(hass)
    # A pre-upgrade automatic refill remains available for explicit reconciliation.
    event={'id':'previous','at':datetime.now().timestamp(),'list_entity':'todo.main','uid':'uid1'}
    items=deepcopy(env.stock._items);items[env.item['id']]['quantity']=270;items[env.item['id']]['revision']+=1
    data=deepcopy(env.stock.receipts);data['purchases']['previous']={**event,'item_id':env.item['id'],'quantity':250,'unit':'g','receipt_id':''}
    await env.stock._persist(items,receipts=data)
    await env.stock.async_adjust(env.item['id'],-1)
    assert env.stock.snapshot['items'][0]['quantity']==269
    draft=await preview(env)
    assert draft['purchases'][0]['id']=='previous'
    await env.manager.async_confirm(draft['token'],'owner',selections(draft,env.product,500,'previous'),False)
    assert env.stock.snapshot['items'][0]['quantity']==519
    assert env.manager.offers_for(env.product)==[]
    draft2=deepcopy(draft)
    env.manager._drafts[draft2['token']]={'receipt':draft2['receipt'],'owner':'owner','expires':datetime.now().timestamp()+100,'products':draft2['products']}
    with pytest.raises(CatalogError,match='ya se ha importado'):
        await env.manager.async_confirm(draft2['token'],'owner',selections(draft2,env.product),False)


async def test_import_disk_failure_stale_stock_and_confirmed_alias(hass,monkeypatch):
    env=await setup_manager(hass);draft=await preview(env)
    before=deepcopy(env.stock.snapshot)
    save=env.stock._store.async_save
    monkeypatch.setattr(env.stock._store,'async_save',AsyncMock(side_effect=OSError('disk')))
    with pytest.raises(OSError):
        await env.manager.async_confirm(draft['token'],'owner',selections(draft,env.product),True)
    assert env.stock.snapshot==before and env.manager.snapshot['receipts']==[]
    monkeypatch.setattr(env.stock._store,'async_save',save)
    await env.stock.async_adjust(env.item['id'],-1)
    with pytest.raises(CatalogError,match='stock ha cambiado'):
        await env.manager.async_confirm(draft['token'],'owner',selections(draft,env.product),True)
    draft=await preview(env)
    await env.manager.async_confirm(draft['token'],'owner',selections(draft,env.product),True)
    # A different receipt with the same label reuses only the explicitly confirmed conversion.
    text=receipt_text().replace('TEST0001','TEST0002')
    next_draft=await env.manager.async_preview(base64.b64encode(pdf_bytes(text)).decode(),'owner')
    assert next_draft['receipt']['lines'][0]['quantity']==250
    assert next_draft['receipt']['lines'][0]['replenish'] is True


async def test_list_completion_queued_during_review_does_not_block_or_double_stock(hass):
    env=await setup_manager(hass);draft=await preview(env)
    env.automation._events=[(env.item['id'],env.item['config_revision'],'completion',{'at':datetime.now().timestamp()})]
    await env.manager.async_confirm(draft['token'],'owner',selections(draft,env.product),False)
    assert env.stock.snapshot['items'][0]['quantity']==270
    assert len(env.manager.snapshot['receipts'])==1


async def test_distinct_receipts_can_replenish_while_list_entry_is_still_pending(hass):
    env=await setup_manager(hass)
    data=deepcopy(env.stock.receipts)
    data['coverage']['todo.main:uid1']={'item_id':env.item['id'],'quantity':250,'unit':'g','receipt_id':'legacy'}
    data['coverage']['awaiting:'+env.item['id']]={'item_id':env.item['id'],'at':datetime.now().timestamp()}
    await env.stock._persist(deepcopy(env.stock._items),receipts=data)
    first=await preview(env)
    await env.manager.async_confirm(first['token'],'owner',selections(first,env.product),False)
    second=await env.manager.async_preview(base64.b64encode(pdf_bytes(receipt_text().replace('TEST0001','TEST0002'))).decode(),'owner')
    await env.manager.async_confirm(second['token'],'owner',selections(second,env.product,500),False)
    assert env.stock.snapshot['items'][0]['quantity']==770
    assert 'awaiting:'+env.item['id'] not in env.stock.receipts['coverage']
    assert len(env.manager.snapshot['receipts'])==2
    with pytest.raises(CatalogError,match='ya se ha importado'):
        await env.manager.async_preview(base64.b64encode(pdf_bytes(receipt_text().replace('TEST0001','TEST0002'))).decode(),'owner')


async def test_receipt_prices_only_replace_older_observations_and_respect_disable(hass):
    from custom_components.improved_shopping_list_dev.price_manager import PriceManager
    env=await setup_manager(hass);draft=await preview(env)
    await env.manager.async_confirm(draft['token'],'owner',selections(draft,env.product),True)
    settings=SimpleNamespace(snapshot={'stores':{'carrefour':{'enabled':True,'sale_point':'005704'}},'price_updates_enabled':True})
    prices=PriceManager(hass,env.stock.catalog,settings,None);prices.receipts=env.manager
    assert prices.prices_for(env.product)[0]['source']=='receipt'
    product={**env.product,'store_links':{'carrefour':{'id':'R-test','url':'https://www.carrefour.es/test'}}}
    prices._data['offers']['retired-web-offer']={'store':'carrefour','price':3,'checked_at':datetime.now().timestamp(),'source':'web'}
    assert prices.prices_for(product)[0]['source']=='receipt'
    assert prices.prices_for(product)[0]['price']==2.65
    settings.snapshot['price_updates_enabled']=False
    assert prices.prices_for(product)==[]


async def test_reprocess_command_is_registered_and_updates_a_reviewed_receipt(hass,hass_ws_client,hass_admin_user,monkeypatch):
    entry=MockConfigEntry(domain=DOMAIN,data={CONF_TODO_ENTITY:'todo.bring'})
    entry.add_to_hass(hass);assert await hass.config_entries.async_setup(entry.entry_id)
    data=hass.data[DOMAIN];manager=data['receipts'];catalog=data['catalog']
    monkeypatch.setattr(manager.automation,'async_check',AsyncMock())
    product=await catalog.async_save_product({'name':'Café'})
    receipt={'id':'ws-reprocess','digest':'ws-reprocess','store':'carrefour','store_name':'Carrefour','currency':'EUR','purchased_at':dt_util.now().isoformat(),
        'total':3,'subtotal':3,'discount':0,'article_count':1,'lines':[{'id':'0','description':'CAFE','count':1,'unit_price':3,'amount':3,'pack_quantity':None,'pack_unit':''}]}
    draft=await manager._prepare_preview(receipt,hass_admin_user.id)
    saved=await manager.async_confirm(draft['token'],hass_admin_user.id,[{'id':'0','product_id':product['id'],'replenish':False,'quantity':None,'purchase_id':'','save_price':True}],True)
    before=deepcopy(data['stock']._items)
    client=await hass_ws_client(hass)
    await client.send_json({'id':1,'type':f'{DOMAIN}/receipts/review_saved','receipt_id':saved['id']})
    response=await client.receive_json()
    assert response['success'] and response['result']['reprocess']
    token=response['result']['token']
    await client.send_json({'id':2,'type':f'{DOMAIN}/receipts/reprocess','token':token,'lines':[{'id':'0','pack_quantity':500,'pack_unit':'g'}]})
    response=await client.receive_json()
    assert response['success'] and response['result']['id']==saved['id']
    assert catalog.products[0]['commercial_references'][0]['content_quantity']==500
    assert data['stock']._items==before and len(data['stock'].receipts['history'])==1
    assert data['stock'].receipts['history'][saved['id']]['lines'][0]['unit_price']==3
    await client.send_json({'id':3,'type':f'{DOMAIN}/receipts/review_saved','receipt_id':saved['id']})
    token=(await client.receive_json())['result']['token']
    await client.send_json({'id':4,'type':f'{DOMAIN}/receipts/list_preview','token':token,'entity':'','lines':[{'id':'0','product_id':product['id']}]})
    review=(await client.receive_json())['result']
    await client.send_json({'id':5,'type':f'{DOMAIN}/receipts/reprocess','token':token,'list_review':review,
        'lines':[{'id':'0','product_id':product['id'],'pack_quantity':500,'pack_unit':'g','replenish':False,'quantity':None,'unit':'uds'}]})
    response=await client.receive_json()
    assert response['success'] and response['result']['list_reviewed_lines']==['0']
    assert data['stock']._items==before
    assert await hass.config_entries.async_unload(entry.entry_id)
    await client.send_json({'id':6,'type':f'{DOMAIN}/receipts/reprocess','token':token,'lines':[]})
    assert (await client.receive_json())['error']['code']=='not_loaded'


async def test_receipt_api_is_admin_only_and_inactive_guard(hass,hass_ws_client,hass_read_only_user):
    entry=MockConfigEntry(domain=DOMAIN,data={CONF_TODO_ENTITY:'todo.bring'})
    entry.add_to_hass(hass);assert await hass.config_entries.async_setup(entry.entry_id)
    token=await hass.auth.async_create_refresh_token(hass_read_only_user,client_id='http://test.local')
    client=await hass_ws_client(hass,hass.auth.async_create_access_token(token))
    for i,operation in enumerate(['get','subscribe','preview'],1):
        await client.send_json({'id':i,'type':f'{DOMAIN}/receipts/{operation}',**({'pdf':'invalid'} if operation=='preview' else {})})
        assert (await client.receive_json())['error']['code']=='unauthorized'
    for i,operation in enumerate(['options','link','reprocess','list_preview'],4):
        await client.send_json({'id':i,'type':f'{DOMAIN}/receipts/{operation}','token':'missing',**({'lines':[]} if operation in ('link','reprocess','list_preview') else {})})
        assert (await client.receive_json())['error']['code']=='unauthorized'
    for i,operation in enumerate(['search_detection_ticket','preview_detection_ticket'],8):
        fields={'receipt_id':'missing','store':'carrefour'} if operation=='search_detection_ticket' else {'recovery_token':'missing','purchase_id':'missing'}
        await client.send_json({'id':i,'type':f'{DOMAIN}/receipts/{operation}',**fields})
        assert (await client.receive_json())['error']['code']=='unauthorized'
    await client.send_json({'id':10,'type':f'{DOMAIN}/receipts/list_retry','receipt_id':'missing'})
    assert (await client.receive_json())['error']['code']=='unauthorized'
    await client.send_json({'id':11,'type':f'{DOMAIN}/settings/receipt_confirmation','store':'lidl','mode':'automatic'})
    assert (await client.receive_json())['error']['code']=='unauthorized'
    await client.close()
    admin=await hass_ws_client(hass)
    await admin.send_json({'id':1,'type':f'{DOMAIN}/receipts/get'})
    assert (await admin.receive_json())['result']=={'receipts':[],'shops':[],'persons':[],'ticket_accounts':{'carrefour':False,'lidl':False,'mercadona':False}}
    assert await hass.config_entries.async_unload(entry.entry_id)
    await admin.send_json({'id':2,'type':f'{DOMAIN}/receipts/get'})
    assert (await admin.receive_json())['error']['code']=='not_loaded'


async def test_links_survive_without_stock_prices_or_finishing_the_ticket(hass):
    env=await setup_manager(hass)
    cereal=await env.stock.catalog.async_save_product({'name':'Flautines'})
    draft=await preview(env);before=deepcopy(env.stock.snapshot)
    links=[{'id':line['id'],'product_id':env.product['id'] if index==0 else cereal['id'] if index==1 else ''} for index,line in enumerate(draft['receipt']['lines'])]
    await env.manager.async_link(draft['token'],'owner',links)
    env.manager.discard(draft['token'],'owner')
    assert env.stock.snapshot['items']==before['items'] and env.manager.snapshot['receipts']==[]
    assert env.stock.snapshot['receipt_stores']=={env.product['id']:['carrefour'],cereal['id']:['carrefour']}
    assert env.manager.offers_for(env.product)==[]
    restored=StockManager(hass,env.stock.catalog);await restored.async_load()
    manager=ReceiptManager(hass,restored,env.automation,env.manager.prices)
    next_draft=await manager.async_preview(base64.b64encode(pdf_bytes(receipt_text())).decode(),'owner')
    assert next_draft['receipt']['lines'][1]['product_id']==cereal['id']
    assert next_draft['receipt']['lines'][1]['replenish'] is False
    assert next_draft['receipt']['lines'][0]['quantity']==250


async def test_product_can_be_linked_to_several_ticket_lines(hass):
    env=await setup_manager(hass);draft=await preview(env)
    links=[{'id':line['id'],'product_id':env.product['id'] if index<2 else ''} for index,line in enumerate(draft['receipt']['lines'])]
    await env.manager.async_link(draft['token'],'owner',links)
    edits=[{**line,'replenish':False,'quantity':None,'purchase_id':'','save_price':True} for line in links]
    saved=await env.manager.async_confirm(draft['token'],'owner',edits,True)
    assert [line['product_id'] for line in saved['lines'][:2]]==[env.product['id'],env.product['id']]
    assert env.stock.snapshot['items'][0]['quantity']==20


async def multiple_ean_preview(env,product):
    receipt={'id':'multi-ean','digest':'multi-ean','store':'carrefour','store_name':'Carrefour','currency':'EUR','purchased_at':datetime.now().astimezone().isoformat(),'total':6,'subtotal':6,'discount':0,'article_count':2,
             'lines':[{'id':'0','description':'PAN 500 G','ean':'8410199023094','count':1,'unit_price':2,'amount':2,'pack_quantity':500,'pack_unit':'g'},
                      {'id':'1','description':'PAN 1 KG','ean':'4006381333931','count':1,'unit_price':4,'amount':4,'pack_quantity':1,'pack_unit':'kg'}]}
    draft=await env.manager._prepare_preview(receipt,'owner')
    links=[{'id':line['id'],'product_id':product['id']} for line in receipt['lines']]
    await env.manager.async_link(draft['token'],'owner',links)
    return draft,links


async def test_same_product_keeps_two_eans_prices_and_one_summed_stock_refill(hass):
    env=await setup_manager(hass);draft,links=await multiple_ean_preview(env,env.product)
    edits=[{**link,'replenish':True,'quantity':500 if i==0 else 1,'unit':'g' if i==0 else 'kg','purchase_id':'','save_price':True,'pack_quantity':500 if i==0 else 1,'pack_unit':'g' if i==0 else 'kg'} for i,link in enumerate(links)]
    saved=await env.manager.async_confirm(draft['token'],'owner',edits,True)
    assert env.stock.item_for(env.product)['quantity']==1520
    assert env.stock.item_for(env.product)['full_quantity']==1520
    assert len(env.stock.receipts['purchases'])==1
    refs=env.stock.catalog.products[0]['commercial_references']
    assert {r['ean'] for r in refs}=={'8410199023094','4006381333931'}
    assert {offer['ean']:offer['price'] for offer in env.manager.offers_for(env.product)}=={'8410199023094':2,'4006381333931':4}
    assert [line['quantity'] for line in saved['lines']]==[500,1000]
    review=await env.manager.async_review_saved(saved['id'],'owner')
    await env.manager.async_reprocess(review['token'],'owner',[{**link,'pack_quantity':500 if i==0 else 1,'pack_unit':'g' if i==0 else 'kg'} for i,link in enumerate(links)])
    assert env.stock.item_for(env.product)['quantity']==1520
    assert env.stock.item_for(env.product)['full_quantity']==1520


async def test_multiple_lines_create_one_stock_item_and_incompatible_units_are_rejected(hass):
    env=await setup_manager(hass);pan=await env.stock.catalog.async_save_product({'name':'Pan'})
    draft,links=await multiple_ean_preview(env,pan)
    edits=[{**link,'replenish':True,'quantity':2 if i==0 else 3,'unit':'uds' if i==0 else 'g','purchase_id':'','save_price':False} for i,link in enumerate(links)]
    before=deepcopy(env.stock._items)
    with pytest.raises(CatalogError,match='unidades compatibles'):
        await env.manager.async_confirm(draft['token'],'owner',edits,False)
    assert env.stock._items==before
    edits[1]['unit']='uds'
    await env.manager.async_confirm(draft['token'],'owner',edits,False)
    assert env.stock.item_for(pan)['quantity']==5
    assert len([item for item in env.stock.snapshot['items'] if item['catalog_product_id']==pan['id']])==1


async def test_new_stock_and_individually_selected_prices_are_atomic(hass,monkeypatch):
    env=await setup_manager(hass)
    cereal=await env.stock.catalog.async_save_product({'name':'Flautines'})
    nuts=await env.stock.catalog.async_save_product({'name':'Anacardos'})
    draft=await preview(env)
    products=[env.product,cereal,nuts]
    links=[{'id':line['id'],'product_id':products[index]['id']} for index,line in enumerate(draft['receipt']['lines'])]
    await env.manager.async_link(draft['token'],'owner',links)
    edits=[{**link,'replenish':index==1,'quantity':2 if index==1 else None,'unit':'uds','purchase_id':'','save_price':index!=1} for index,link in enumerate(links)]
    before=deepcopy(env.stock.snapshot);save=env.stock._store.async_save
    monkeypatch.setattr(env.stock._store,'async_save',AsyncMock(side_effect=OSError('disk')))
    with pytest.raises(OSError):
        await env.manager.async_confirm(draft['token'],'owner',edits,True)
    assert env.stock.snapshot==before and env.manager.snapshot['receipts']==[]
    monkeypatch.setattr(env.stock._store,'async_save',save)
    await env.manager.async_confirm(draft['token'],'owner',edits,True)
    item=env.stock.item_for(cereal)
    assert item['quantity']==2 and item['unit']=='uds' and item['refill_quantity']==2
    assert env.stock.item_for(env.product)['quantity']==20 and env.stock.item_for(nuts) is None
    assert env.manager.offers_for(cereal)==[]
    assert env.manager.offers_for(env.product)[0]['price']==2.65
    assert env.manager.offers_for(nuts)[0]['price']==2.69


async def test_link_step_checks_owner_and_unique_preview_proposals(hass):
    env=await setup_manager(hass)
    draft=await preview(env)
    with pytest.raises(CatalogError,match='caducado'):
        await env.manager.async_options(draft['token'],'someone-else')
    links=[{'id':line['id'],'product_id':''} for line in draft['receipt']['lines']]
    with pytest.raises(CatalogError,match='caducado'):
        await env.manager.async_link(draft['token'],'someone-else',links)
    ids=[line['product_id'] for line in draft['receipt']['lines'] if line['product_id']]
    assert len(ids)==len(set(ids))


async def test_receipt_link_choices_include_catalog_image_and_icon(hass):
    env = await setup_manager(hass)
    current = next(product for product in env.stock.catalog.products if product["id"] == env.product["id"])
    await env.stock.catalog.async_save_product({"id": current["id"], "revision": current["revision"], "name": "Seitán", "image_url": "/local/seitan.png", "icon": "mdi:food"})
    draft = await preview(env)
    choices = await env.manager.async_options(draft["token"], "owner")
    product = next(product for product in choices["products"] if product["id"] == env.product["id"])
    assert product["image_url"] == "/local/seitan.png"
    assert product["icon"] == "mdi:food"


def invoice_text():
    date = (dt_util.now()-timedelta(days=1)).strftime('%d/%m/%Y')
    return f'''Carrefour
FACTURA Nº: TEST-INVOICE-0001 NOMBRE: PRIVATE_CUSTOMER
FECHA FACTURA: {date} CIF/NIF: PRIVATE_TAX_ID
PEDIDO Nº: PRIVATE_ORDER DIRECCIÓN: PRIVATE_ADDRESS
FECHA PEDIDO: 01/01/2020
EAN DESCRIPCIÓN CANTIDAD PVP DESCUENTO TOTAL PVP BASE % IVA
1234567890128 PRODUCTO ALFA 250 G 2,000 6,58 0,00 6,58 5,98 10,00
4006381333931 PRODUCTO BETA 3,000 9,75 -3,25 6,50 5,37 21,00
8410109115543 PRODUCTO GAMMA 1,000 2,65 -2,65 0,00 0,00 4,00
EAN DESCRIPCIÓN CANTIDAD PVP DESCUENTO TOTAL PVP BASE % IVA
TOTAL IMPUESTOS INCLUIDOS 13,08 EUR
BASE IMPONIBLE GASTOS DE ENVÍO 3,30 EUR
IVA GASTOS DE ENVÍO 21,00% 0,69 EUR
TOTAL GASTOS DE ENVÍO 3,99 EUR
OTROS DESCUENTOS/BONIF. FACTURA 0,00 EUR
TOTAL FACTURA 17,07 EUR
Pago con Tarjeta PRIVATE_PAYMENT
C.C. CARREFOUR, S.A.
'''


def test_carrefour_invoice_ean_line_prices_promotions_shipping_and_privacy():
    receipt = parse_carrefour_invoice(invoice_text())
    assert receipt['document_type'] == 'invoice'
    assert receipt['subtotal'] == 13.08 and receipt['shipping'] == 3.99 and receipt['total'] == 17.07
    assert receipt['article_count'] == 6 and len(receipt['lines']) == 3
    first, promotion, free = receipt['lines']
    assert first['ean'] == '1234567890128' and first['count'] == 2 and first['unit_price'] == 3.29
    assert converted_quantity(first, 'g') == 500
    assert promotion['unit_price'] == 3.25 and promotion['amount'] == 6.5 and promotion['line_discount'] == 3.25
    assert free['amount'] == 0 and free['unit_price'] == 2.65
    assert 'PRIVATE_' not in str(receipt)
    assert receipt['purchased_at'].startswith((dt_util.now()-timedelta(days=1)).strftime('%Y-%m-%d'))
    assert extract_receipt(pdf_bytes(invoice_text()))['document_type'] == 'invoice'


@pytest.mark.parametrize(('before', 'after'), [
    ('1234567890128', '1234567890129'),
    ('2,000 6,58', '0,000 6,58'),
    ('6,50 5,37', '6,61 5,37'),
    ('TOTAL IMPUESTOS INCLUIDOS 13,08', 'TOTAL IMPUESTOS INCLUIDOS 14,08'),
    ('TOTAL GASTOS DE ENVÍO 3,99', 'TOTAL GASTOS DE ENVÍO 2,99'),
    ('TOTAL FACTURA 17,07', 'TOTAL FACTURA 18,07'),
])
def test_carrefour_invoice_rejects_unbalanced_or_invalid_lines(before, after):
    with pytest.raises(CatalogError):
        parse_carrefour_invoice(invoice_text().replace(before, after))


async def test_invoice_matches_saved_ean_confirms_stock_prices_and_duplicate(hass):
    env = await setup_manager(hass)
    current = next(p for p in env.stock.catalog.products if p['id'] == env.product['id'])
    await env.stock.catalog.async_save_product({'id':current['id'], 'revision':current['revision'], 'name':'Seitán', 'barcodes':['01234567890128']})
    encoded = base64.b64encode(pdf_bytes(invoice_text())).decode()
    draft = await env.manager.async_preview(encoded, 'owner')
    first = draft['receipt']['lines'][0]
    assert first['product_id'] == env.product['id'] and first['matched'] is True
    assert first['quantity'] == 500 and first['replenish'] is True
    confirmed = await env.manager.async_confirm(draft['token'], 'owner', selections(draft, env.product, 500), True)
    assert confirmed['total'] == 17.07 and confirmed['shipping'] == 3.99
    assert env.stock.snapshot['items'][0]['quantity'] == 520
    assert env.stock.snapshot['items'][0]['full_quantity'] == 520
    assert env.manager.offers_for(env.product)[0]['price'] == 3.29
    assert 'PRIVATE_' not in str(env.stock.receipts)
    # Same invoice identity is rejected even if PDF bytes change.
    with pytest.raises(CatalogError, match='ya se ha importado'):
        await env.manager.async_preview(base64.b64encode(pdf_bytes(invoice_text()+'\n')).decode(), 'owner')


def test_account_ticket_detail_matches_pdf_identity_and_keeps_no_personal_data():
    text=receipt_text()
    detail={"ticketId":"test-ticket", "header":{"netAmount":5.22}, "lines":text.splitlines(),
            "clientId":"PRIVATE_CUSTOMER", "cardNumber":"PRIVATE_PAYMENT"}
    receipt=extract_carrefour_account_ticket(detail,"test-ticket",5.22)
    pdf=extract_receipt(pdf_bytes(text))
    assert receipt["id"]==pdf["id"]
    assert receipt["lines"]==pdf["lines"]
    assert receipt["total"]==5.22
    assert "PRIVATE" not in str(receipt)
    for bad,reference,total in [({**detail,"ticketId":"other"},"test-ticket",5.22),
        ({**detail,"header":{"netAmount":8}},"test-ticket",5.22),
        (detail,"test-ticket",7),({**detail,"lines":[{}]},"test-ticket",5.22),
        ({**detail,"lines":["x"*2001]},"test-ticket",5.22),
        ({**detail,"lines":text.replace("SUBTOTAL 6,22","SUBTOTAL 8,00").splitlines()},"test-ticket",5.22)]:
        with pytest.raises(CatalogError):
            extract_carrefour_account_ticket(bad,reference,total)


async def test_account_ticket_detail_only_previews_and_cannot_reimport_pdf(hass):
    env=await setup_manager(hass)
    text=receipt_text()
    detail={"ticketId":"test-ticket", "header":{"netAmount":5.22}, "lines":text.splitlines()}
    draft=await env.manager.async_preview_carrefour_ticket(detail,"test-ticket",5.22,"owner")
    assert env.stock.snapshot["items"][0]["quantity"]==20
    assert env.manager.snapshot["receipts"]==[]
    await env.manager.async_confirm(draft["token"],"owner",selections(draft,env.product),False)
    with pytest.raises(CatalogError,match="ya se ha importado"):
        await env.manager.async_preview(base64.b64encode(pdf_bytes(text)).decode(),"owner")


async def test_account_summaries_persist_without_stock_prices_and_upgrade_once(hass):
    env=await setup_manager(hass)
    text=receipt_text()
    parsed=parse_carrefour(text)
    purchase={"purchaseId":"private-account-reference","purchaseDate":parsed["purchased_at"],"amount":5.22}
    assert await env.manager.async_import_carrefour_purchases([purchase])==1
    assert await env.manager.async_import_carrefour_purchases([purchase])==0
    basic=env.manager.snapshot["receipts"]
    assert len(basic)==1 and basic[0]["summary_only"]
    assert basic[0]["article_count"] is None and basic[0]["lines"]==[]
    assert "private-account-reference" not in str(env.stock.receipts)
    assert env.stock.snapshot["items"][0]["quantity"]==20
    assert env.manager.offers_for(env.product)==[]
    reloaded=StockManager(hass,env.stock.catalog);await reloaded.async_load()
    assert reloaded.receipts["history"]==env.stock.receipts["history"]
    # A manually uploaded PDF upgrades the summary by date/amount; it is not a duplicate.
    draft=await env.manager.async_preview(base64.b64encode(pdf_bytes(text)).decode(),"owner")
    assert len(env.manager.snapshot["receipts"])==1
    confirmed=await env.manager.async_confirm(draft["token"],"owner",selections(draft,env.product),False)
    assert not confirmed.get("summary_only") and confirmed["article_count"]==4
    assert len(env.manager.snapshot["receipts"])==1
    assert env.stock.snapshot["items"][0]["quantity"]==270
    assert await env.manager.async_import_carrefour_purchases([purchase])==0
    assert len(env.manager.snapshot["receipts"])==1
    with pytest.raises(CatalogError,match="ya se ha importado"):
        await env.manager.async_preview(base64.b64encode(pdf_bytes(text)).decode(),"owner",account_reference=purchase["purchaseId"])


async def test_summary_sync_after_review_does_not_duplicate_existing_purchase(hass):
    env=await setup_manager(hass)
    draft=await preview(env)
    receipt=await env.manager.async_confirm(draft["token"],"owner",selections(draft,env.product),False)
    purchase={"purchaseId":"account-id","purchaseDate":receipt["purchased_at"],"amount":receipt["total"]}
    assert await env.manager.async_import_carrefour_purchases([purchase])==0
    assert len(env.manager.snapshot["receipts"])==1
    assert env.stock.snapshot["items"][0]["quantity"]==270
    assert env.manager.snapshot["receipts"][0]["account_key"]==env.manager._account_key("account-id")


async def test_downloaded_ticket_waits_for_review_and_survives_summary_sync(hass):
    env=await setup_manager(hass)
    draft=await env.manager.async_preview(base64.b64encode(pdf_bytes(receipt_text())).decode(),"automatic_carrefour",account_reference="account-ticket")
    saved=await env.manager.async_archive_account_ticket(draft["token"],"automatic_carrefour")
    assert saved["pending_review"] and saved["summary_only"]
    assert env.stock.snapshot["items"][0]["quantity"]==20
    assert env.manager.offers_for(env.product)==[]
    await env.manager.async_import_carrefour_purchases([{"purchaseId":"account-ticket","purchaseDate":saved["purchased_at"],"amount":saved["total"]}])
    assert env.manager.snapshot["receipts"][0]["pending_review"]
    assert env.manager.account_ticket_available("account-ticket")
    reviewed=await env.manager.async_review_saved(saved["id"],"owner")
    assert not reviewed["receipt"].get("summary_only")
    await env.manager.async_confirm(reviewed["token"],"owner",selections(reviewed,env.product),False)
    assert len(env.manager.snapshot["receipts"])==1
    assert not env.manager.snapshot["receipts"][0].get("pending_review")
    assert env.stock.snapshot["items"][0]["quantity"]==270


def structured_account_detail():
    return {"ticketId":"structured-ticket", "date":parse_carrefour(receipt_text())["purchased_at"],
        "header":{"netAmount":5.22,"numberItems":4,"numberLinesItems":3}, "totalDiscount":-1,
        "items":[
            {"code":"1234567890128","description":"SEITAN 250 G","numberUnits":1,"netAmount":2.65},
            {"code":"internal-reference","description":"FLAUTIN CEREALES","numberUnits":2,"netAmount":0.88},
            {"code":"4006381333931","description":"ANACARDO CRUDO 200","numberUnits":1,"netAmount":2.69},
        ], "lines":["Carrefour", "UNSUPPORTED PRINT LAYOUT", "NRF: TEST0001"],
        "clientId":"PRIVATE_CUSTOMER", "cardNumber":"PRIVATE_PAYMENT", "auxiliaryData":{"private":"PRIVATE_DATA"}}


def test_structured_carrefour_items_work_without_print_layout_and_keep_pdf_identity():
    detail=structured_account_detail()
    receipt=extract_carrefour_account_ticket(detail,"structured-ticket",5.22)
    assert receipt["article_count"]==4 and len(receipt["lines"])==3
    assert receipt["subtotal"]==6.22 and receipt["discount"]==1 and receipt["total"]==5.22
    assert receipt["id"]==extract_receipt(pdf_bytes(receipt_text()))["id"]
    assert receipt["lines"][0]["ean"]=="1234567890128"
    assert receipt["lines"][1]["unit_price"]==0.44 and "ean" not in receipt["lines"][1]
    assert receipt["lines"][0]["pack_quantity"]==250 and receipt["lines"][0]["pack_unit"]=="g"
    assert "PRIVATE" not in str(receipt) and "structured-ticket" not in str(receipt)
    # Structured items do not require any printable lines.
    detail.pop("lines")
    assert extract_carrefour_account_ticket(detail,"structured-ticket",5.22)["total"]==5.22


@pytest.mark.parametrize("change",["amount","count","line_count","discount","date","reference","expected_total","negative","bool","nan"])
def test_structured_carrefour_detail_rejects_inconsistent_data_even_with_valid_printable_ticket(change):
    detail=structured_account_detail();expected_total=5.22
    detail["lines"]=receipt_text().splitlines()
    if change=="amount":detail["items"][0]["netAmount"]=8
    elif change=="count":detail["header"]["numberItems"]=5
    elif change=="line_count":detail["header"]["numberLinesItems"]=4
    elif change=="discount":detail["totalDiscount"]=-2
    elif change=="date":detail["date"]="2026-99-99T00:00:00"
    elif change=="reference":detail["ticketId"]="another-ticket"
    elif change=="expected_total":expected_total=8
    elif change=="negative":detail["items"][0]["numberUnits"]=-1
    elif change=="bool":detail["items"][0]["numberUnits"]=True
    elif change=="nan":detail["items"][0]["netAmount"]=float("nan")
    with pytest.raises(CatalogError):
        extract_carrefour_account_ticket(detail,"structured-ticket",expected_total)


def test_unknown_structured_schema_retains_legacy_printable_fallback():
    detail=structured_account_detail();detail["items"]=[{"unknown":"format"}];detail["lines"]=receipt_text().splitlines()
    assert extract_carrefour_account_ticket(detail,"structured-ticket",5.22)["article_count"]==4


async def test_structured_account_preview_matches_ean_and_never_imports_until_confirmation(hass):
    env=await setup_manager(hass)
    product=next(p for p in env.stock.catalog.products if p["id"]==env.product["id"])
    await env.stock.catalog.async_save_product({"id":product["id"],"revision":product["revision"],"name":"Seitán","barcodes":["1234567890128"]})
    draft=await env.manager.async_preview_carrefour_ticket(structured_account_detail(),"structured-ticket",5.22,"owner")
    assert draft["receipt"]["lines"][0]["product_id"]==env.product["id"]
    assert draft["receipt"]["lines"][0]["matched"]
    assert env.stock.snapshot["items"][0]["quantity"]==20
    assert env.manager.snapshot["receipts"]==[]
    await env.manager.async_confirm(draft["token"],"owner",selections(draft,env.product),False)
    with pytest.raises(CatalogError,match="ya se ha importado"):
        await env.manager.async_preview_carrefour_ticket(structured_account_detail(),"structured-ticket",5.22,"owner")
    with pytest.raises(CatalogError,match="ya se ha importado"):
        await env.manager.async_preview(base64.b64encode(pdf_bytes(receipt_text())).decode(),"owner")


async def test_confirmed_receipt_links_learn_eans_preserving_codes_and_restart(hass):
    env = await setup_manager(hass)
    current = env.stock.catalog.products[0]
    saved = await env.stock.catalog.async_save_product({'id':current['id'], 'revision':current['revision'], 'name':current['name'], 'barcode':'my-qr', 'barcodes':['4006381333931'], 'tags':['test']})
    draft = await env.manager.async_preview(base64.b64encode(pdf_bytes(invoice_text())).decode(), 'owner')
    assert env.stock.catalog.products[0] == saved  # Preview is read-only.
    links = [{'id':line['id'], 'product_id':saved['id'] if index == 0 else ''} for index,line in enumerate(draft['receipt']['lines'])]
    await env.manager.async_link(draft['token'], 'owner', links)
    product = env.stock.catalog.products[0]
    assert product['barcode'] == 'my-qr'
    assert product['barcodes'] == ['4006381333931', '1234567890128']
    assert product['tags'] == ['test'] and product['revision'] == saved['revision'] + 1
    await env.manager.async_link(draft['token'], 'owner', links)
    assert env.stock.catalog.products[0] == product  # Reconfirming does not duplicate or revise.
    restored = Catalog(hass)
    await restored.async_load()
    assert restored.products[0] == product
    assert not env.manager.snapshot['receipts'] and env.stock.snapshot['items'][0]['quantity'] == 20


async def test_direct_receipt_confirmation_learns_only_linked_valid_eans(hass):
    env = await setup_manager(hass)
    draft = await env.manager.async_preview(base64.b64encode(pdf_bytes(invoice_text())).decode(), 'owner')
    await env.manager.async_confirm(draft['token'], 'owner', selections(draft, env.product, 500), True)
    assert env.stock.catalog.products[0]['barcodes'] == ['1234567890128']


async def test_receipt_ean_conflict_rejects_entire_batch_before_aliases_or_stock(hass):
    env = await setup_manager(hass)
    second = await env.stock.catalog.async_save_product({'name':'Otro'})
    await env.stock.catalog.async_save_product({'name':'Dueño', 'barcodes':['04006381333931']})
    draft = await env.manager.async_preview(base64.b64encode(pdf_bytes(invoice_text())).decode(), 'owner')
    links = [{'id':line['id'], 'product_id':[env.product['id'],second['id'],''][index]} for index,line in enumerate(draft['receipt']['lines'])]
    before = deepcopy(env.stock.catalog.products)
    ledger = deepcopy(env.stock.receipts)
    with pytest.raises(CatalogError, match='ya está asociado'):
        await env.manager.async_link(draft['token'], 'owner', links)
    assert env.stock.catalog.products == before and env.stock.receipts == ledger


async def test_receipt_ean_equivalence_invalid_codes_and_storage_failure(hass, monkeypatch):
    env = await setup_manager(hass)
    catalog = env.stock.catalog
    await catalog.async_bind_receipt_eans([(env.product['id'],'01234567890128')])
    before = deepcopy(catalog.products)
    await catalog.async_bind_receipt_eans([(env.product['id'],'1234567890128'), (env.product['id'],'1234567890129'), (env.product['id'],'internal-reference')])
    assert catalog.products == before
    monkeypatch.setattr(catalog._store, 'async_save', AsyncMock(side_effect=OSError('disk')))
    with pytest.raises(OSError):
        await catalog.async_bind_receipt_eans([(env.product['id'],'4006381333931')])
    assert catalog.products == before


async def test_receipt_quantity_prefers_recovered_weight_and_preserves_manual_override(hass):
    env = await setup_manager(hass)
    item = env.stock._items[env.item['id']]
    item['refill_quantity'] = 175
    draft = await env.manager.async_preview(base64.b64encode(pdf_bytes(invoice_text())).decode(), 'owner')
    choice = next(p for p in draft['products'] if p['id'] == env.product['id'])
    assert choice['refill_quantity'] == 175 and choice['unit'] == 'g'
    links = [{'id':line['id'], 'product_id':env.product['id'] if index == 0 else ''} for index,line in enumerate(draft['receipt']['lines'])]
    options = await env.manager.async_link(draft['token'], 'owner', links)
    assert next(p for p in options['products'] if p['id'] == env.product['id'])['refill_quantity'] == 175
    env.manager.discard(draft['token'], 'owner')
    again = await env.manager.async_preview(base64.b64encode(pdf_bytes(invoice_text())).decode(), 'owner')
    assert again['receipt']['lines'][0]['quantity'] == 500  # Recovered weight wins over the configured 175 g.
    await env.manager.async_confirm(again['token'], 'owner', selections(again, env.product, 200), False)
    assert env.stock.item_for(env.product)['quantity'] == 220  # User can override the recovered weight.


async def test_receipt_quantity_uses_catalog_units_when_not_in_stock(hass):
    env = await setup_manager(hass)
    product = await env.stock.catalog.async_save_product({'name':'Nuevo', 'purchase_unit':'Latas', 'unit_quantity':6})
    draft = await preview(env)
    choice = next(p for p in draft['products'] if p['id'] == product['id'])
    assert choice['stock_id'] == '' and choice['unit'] == 'Latas' and choice['refill_quantity'] == 6


async def test_confirmed_ticket_links_push_store_association_without_stock_or_price_update(hass):
    env=await setup_manager(hass)
    draft=await preview(env)
    assert env.stock.snapshot['receipt_stores']=={}
    notifications=[]
    stop=env.stock.subscribe(lambda:notifications.append(env.stock.snapshot['receipt_stores']))
    links=[{'id':line['id'],'product_id':env.product['id'] if index==0 else ''} for index,line in enumerate(draft['receipt']['lines'])]
    await env.manager.async_link(draft['token'],'owner',links)
    assert notifications[-1]=={env.product['id']:['carrefour']}
    assert env.stock.snapshot['items'][0]['quantity']==20
    assert env.manager.offers_for(env.product)==[]
    restored=StockManager(hass,env.stock.catalog);await restored.async_load()
    assert restored.snapshot['receipt_stores']==notifications[-1]
    stop()


async def test_manual_recovery_confirmation_replaces_unknown_without_automatic_stock(hass):
    env=await setup_manager(hass)
    draft=await env.manager.async_preview(base64.b64encode(pdf_bytes(receipt_text())).decode(),'owner',account_reference='manual-account-ticket')
    detected=await env.manager.async_save_detected_purchase('manual-detection',draft['receipt']['purchased_at'],[])
    detected['shoppers']=['person.one']
    env.stock.receipts['history'][detected['id']]=deepcopy(detected)
    env.manager._draft(draft['token'],'owner')['manual_detection']={'snapshot':deepcopy(detected),'shop':None}
    saved=await env.manager.async_archive_account_ticket(draft['token'],'owner')
    assert saved['pending_review']
    reviewed=await env.manager.async_review_saved(saved['id'],'owner')
    edits=selections(reviewed,env.product)
    for edit in edits:edit['replenish']=False
    saved=await env.manager.async_confirm(reviewed['token'],'owner',edits,False)
    assert saved['detection_id']=='manual-detection' and saved['shoppers']==['person.one']
    assert len(env.stock.receipts['history'])==1 and 'manual-detection' not in env.stock.receipts['history']
    assert env.stock.snapshot['items'][0]['quantity']==20


async def shopping_env(hass, *, pending=6, count=2, extra=False):
    """Synthetic catalogue/receipt; no real account or household data."""
    from homeassistant.core import SupportsResponse
    from custom_components.improved_shopping_list_dev.quantities import ListQuantities

    env = await setup_manager(hass)
    env.automation._operation_lock = asyncio.Lock()
    settings = SimpleNamespace(snapshot={"entities": ["todo.main", "todo.other"], "primary_entity": "todo.main", "receipt_confirmation": {}})
    env.manager.settings = settings
    quantities = ListQuantities(hass, env.stock.catalog, settings, SimpleNamespace(record=lambda *args, **kwargs: None))
    await quantities.async_load()
    quantities._active = True
    quantities._entries = {"todo.main": {"line": {"quantity": pending, "unit": "uds", "step": 1}}}
    env.automation.quantities = quantities
    env.todo_items = {"todo.main": [{"uid": "line", "summary": env.product["name"], "status": "needs_action"}], "todo.other": []}
    env.todo_writes = []
    for entity in env.todo_items:
        hass.states.async_set(entity, "1", {"supported_features": 7})
    async def read(call):
        entity = call.data["entity_id"]
        return {entity: {"items": deepcopy(env.todo_items[entity])}}
    async def update(call):
        env.todo_writes.append(dict(call.data))
        row = next(item for item in env.todo_items[call.data["entity_id"]] if item["uid"] == call.data["item"])
        row["status"] = call.data["status"]
    hass.services.async_register("todo", "get_items", read, supports_response=SupportsResponse.ONLY)
    hass.services.async_register("todo", "update_item", update)
    receipt = parse_carrefour(receipt_text())
    receipt.update(id="synthetic-reconciliation", digest="synthetic-reconciliation")
    line = receipt["lines"][0]
    line.update(description=env.product["name"], count=count, amount=count*2.65)
    receipt["lines"] = [line]
    if extra:
        receipt["lines"].append({**deepcopy(line), "id": "later", "description": "Desconocido", "count": 1, "amount": 2.65})
    receipt["total"] = sum(row["amount"] for row in receipt["lines"])
    env.draft = await env.manager._prepare_preview(receipt, "owner")
    env.links = [{"id": line["id"], "product_id": env.product["id"] if line["id"] == "0" else ""} for line in receipt["lines"]]
    return env


async def test_ticket_review_reduces_list_independently_of_catalog_and_stock_units(hass):
    env = await shopping_env(hass)
    catalog_before = deepcopy(env.stock.catalog.products)
    review = await env.manager.async_preview_list(env.draft["token"], "owner", env.links)
    assert review["rows"][0]["quantity"] == 2
    assert review["rows"][0]["before"] == 6
    receipt = await env.manager.async_confirm(env.draft["token"], "owner", selections(env.draft, env.product, 500), False, review)
    assert env.stock._items[env.item["id"]]["quantity"] == 520
    assert env.automation.quantities._entries["todo.main"]["line"]["quantity"] == 4
    assert env.todo_items["todo.main"][0]["status"] == "needs_action"
    assert env.stock.catalog.products[0]["unit_quantity"] == catalog_before[0]["unit_quantity"]
    assert not receipt["list_pending"] and receipt["list_actions"][0]["after"] == 4
    await env.manager.async_retry_list(receipt["id"], "owner")
    assert env.automation.quantities._entries["todo.main"]["line"]["quantity"] == 4
    assert env.stock._items[env.item["id"]]["quantity"] == 520


@pytest.mark.parametrize("pending", [1, 2])
async def test_ticket_covers_list_marks_completed_once(hass, pending):
    env = await shopping_env(hass, pending=pending)
    review = await env.manager.async_preview_list(env.draft["token"], "owner", env.links)
    receipt = await env.manager.async_confirm(env.draft["token"], "owner", selections(env.draft, env.product, 500), False, review)
    assert env.todo_items["todo.main"][0]["status"] == "completed"
    await env.manager.async_retry_list(receipt["id"], "owner")
    assert len(env.todo_writes) == 1


async def test_ticket_list_review_can_correct_quantity_or_leave_list_untouched(hass):
    env = await shopping_env(hass)
    review = await env.manager.async_preview_list(env.draft["token"], "owner", env.links)
    review["rows"][0]["quantity"] = 1
    await env.manager.async_confirm(env.draft["token"], "owner", selections(env.draft, env.product, 500), False, review)
    assert env.automation.quantities._entries["todo.main"]["line"]["quantity"] == 5


async def test_ticket_stale_list_review_fails_before_stock_changes(hass):
    env = await shopping_env(hass)
    review = await env.manager.async_preview_list(env.draft["token"], "owner", env.links)
    await env.automation.quantities.async_adjust("todo.main", "line", 1)
    with pytest.raises(CatalogError, match="cantidades"):
        await env.manager.async_confirm(env.draft["token"], "owner", selections(env.draft, env.product, 500), False, review)
    assert env.stock._items[env.item["id"]]["quantity"] == 20
    assert not env.stock.receipts["history"]


async def test_automatic_partial_ticket_review_only_applies_remaining_lines(hass):
    env = await shopping_env(hass, extra=True)
    env.manager.settings.snapshot["receipt_confirmation"]["carrefour"] = "automatic"
    result = await env.manager.async_apply_confirmation_policy(env.draft, "owner")
    receipt = result["receipt"]
    assert result["automatic"] and receipt["pending_review"]
    assert [line["confirmed"] for line in receipt["lines"]] == [True, False]
    assert receipt["lines"][1]["product_id"] == ""
    assert env.stock._items[env.item["id"]]["quantity"] == 520
    assert env.automation.quantities._entries["todo.main"]["line"]["quantity"] == 4
    draft = await env.manager.async_review_saved(receipt["id"], "owner")
    assert len(draft["receipt"]["lines"]) == 1
    assert draft["receipt"]["lines"][0]["id"] == "later"
    links = [{"id": "later", "product_id": env.product["id"]}]
    review = await env.manager.async_preview_list(draft["token"], "owner", links)
    saved = await env.manager.async_confirm(draft["token"], "owner", selections(draft, env.product, 250), False, review)
    assert not saved["pending_review"] and len(saved["lines"]) == 2
    assert env.stock._items[env.item["id"]]["quantity"] == 770
    assert env.automation.quantities._entries["todo.main"]["line"]["quantity"] == 3
    assert len(env.stock.receipts["history"]) == 1
    assert next(iter(env.stock.receipts["purchases"].values()))["quantity"] == 750


async def test_automatic_ticket_defers_estimated_or_ambiguous_lines(hass):
    env = await shopping_env(hass)
    env.manager.settings.snapshot["receipt_confirmation"]["carrefour"] = "automatic"
    env.todo_items["todo.main"].append({"uid": "second", "summary": env.product["name"], "status": "needs_action"})
    result = await env.manager.async_apply_confirmation_policy(env.draft, "owner")
    assert result["receipt"]["pending_review"]
    assert not result["receipt"]["lines"][0]["confirmed"]
    assert env.stock._items[env.item["id"]]["quantity"] == 20
    assert not env.todo_writes


async def test_receipt_debit_ledger_survives_history_write_failure_and_restart(hass, monkeypatch):
    from custom_components.improved_shopping_list_dev.quantities import ListQuantities
    env = await shopping_env(hass)
    review = await env.manager.async_preview_list(env.draft["token"], "owner", env.links)
    persist = env.stock._persist
    calls = 0
    async def fail_final(*args, **kwargs):
        nonlocal calls
        calls += 1
        if calls == 2:
            raise OSError("synthetic disk failure")
        await persist(*args, **kwargs)
    monkeypatch.setattr(env.stock, "_persist", fail_final)
    with pytest.raises(OSError):
        await env.manager.async_confirm(env.draft["token"], "owner", selections(env.draft, env.product, 500), False, review)
    saved = next(iter(env.stock.receipts["history"].values()))
    assert saved["list_pending"]
    quantities = ListQuantities(hass, env.stock.catalog, env.manager.settings, None)
    await quantities.async_load()
    env.automation.quantities = quantities
    monkeypatch.setattr(env.stock, "_persist", persist)
    retried = await env.manager.async_retry_list(saved["id"], "owner")
    assert not retried["list_pending"]
    assert quantities._entries["todo.main"]["line"]["quantity"] == 4
    assert env.stock._items[env.item["id"]]["quantity"] == 520


async def test_provider_timeout_after_completion_recovers_without_second_write(hass):
    env = await shopping_env(hass, pending=2)
    async def uncertain(call):
        env.todo_writes.append(dict(call.data))
        env.todo_items["todo.main"][0]["status"] = "completed"
        raise TimeoutError("synthetic delayed response")
    hass.services.async_register("todo", "update_item", uncertain)
    review = await env.manager.async_preview_list(env.draft["token"], "owner", env.links)
    saved = await env.manager.async_confirm(env.draft["token"], "owner", selections(env.draft, env.product, 500), False, review)
    assert saved["list_pending"]
    retried = await env.manager.async_retry_list(saved["id"], "owner")
    assert not retried["list_pending"] and len(env.todo_writes) == 1
    assert env.stock._items[env.item["id"]]["quantity"] == 520


def test_weight_ticket_does_not_treat_kilograms_as_item_count():
    line = {"count": 1, "purchased_quantity": .7, "purchased_unit": "kg", "ticket_measure_price": {"unit": "kg"}, "pack_quantity": None, "pack_unit": ""}
    assert ReceiptManager._receipt_amount(line, "uds") is None
    assert ReceiptManager._receipt_amount(line, "g") == 700


async def test_manual_store_import_only_previews_until_confirmation(hass):
    env = await shopping_env(hass)
    result = await env.manager.async_apply_confirmation_policy(env.draft, "owner")
    assert result is env.draft
    assert not env.stock.receipts["history"]
    assert env.stock._items[env.item["id"]]["quantity"] == 20
    assert env.automation.quantities._entries["todo.main"]["line"]["quantity"] == 6


async def test_automatic_account_archive_confirms_known_lines_and_retains_pending(hass):
    env = await shopping_env(hass, extra=True)
    env.manager.settings.snapshot["receipt_confirmation"]["carrefour"] = "automatic"
    saved = await env.manager.async_archive_account_ticket(env.draft["token"], "owner")
    assert saved["pending_review"] and not saved.get("summary_only")
    assert saved["lines"][0]["confirmed"] and not saved["lines"][1]["confirmed"]
    assert env.stock._items[env.item["id"]]["quantity"] == 520


async def test_manual_confirmation_can_skip_shopping_list(hass):
    env = await shopping_env(hass)
    review = await env.manager.async_preview_list(env.draft["token"], "owner", env.links, "")
    saved = await env.manager.async_confirm(env.draft["token"], "owner", selections(env.draft, env.product, 500), False, review)
    assert not saved["list_actions"]
    assert env.automation.quantities._entries["todo.main"]["line"]["quantity"] == 6
    assert env.stock._items[env.item["id"]]["quantity"] == 520


async def test_changed_list_after_stock_commit_can_be_kept_without_double_stock(hass, monkeypatch):
    env = await shopping_env(hass)
    review = await env.manager.async_preview_list(env.draft["token"], "owner", env.links)
    original_apply = env.automation.quantities.async_apply_receipt_action
    async def changed(action, item):
        env.automation.quantities._entries["todo.main"]["line"]["quantity"] = 9
        await original_apply(action, item)
    monkeypatch.setattr(env.automation.quantities, "async_apply_receipt_action", changed)
    saved = await env.manager.async_confirm(env.draft["token"], "owner", selections(env.draft, env.product, 500), False, review)
    assert saved["list_pending"]
    saved = await env.manager.async_retry_list(saved["id"], "owner", saved["list_actions"][0]["id"])
    assert not saved["list_pending"] and saved["list_actions"][0]["state"] == "skipped"
    assert env.automation.quantities._entries["todo.main"]["line"]["quantity"] == 9
    assert env.stock._items[env.item["id"]]["quantity"] == 520


async def test_automatic_estimates_are_left_pending_for_manual_quantity_review(hass):
    env = await shopping_env(hass)
    env.manager.settings.snapshot["receipt_confirmation"]["carrefour"] = "automatic"
    env.draft["receipt"]["lines"][0]["quantity_estimated"] = True
    result = await env.manager.async_apply_confirmation_policy(env.draft, "owner")
    assert result["receipt"]["pending_review"]
    assert not result["receipt"]["lines"][0]["confirmed"]
    assert env.stock._items[env.item["id"]]["quantity"] == 20


async def test_mercadona_manual_default_and_automatic_known_lines_update_stock_and_list(hass):
    env = await shopping_env(hass)
    content = base64.b64encode(pdf_bytes(mercadona_text())).decode()
    draft = await env.manager.async_preview(content, 'owner')
    assert await env.manager.async_apply_confirmation_policy(draft, 'owner') == draft
    assert env.stock._items[env.item['id']]['quantity'] == 20
    assert env.automation.quantities._entries['todo.main']['line']['quantity'] == 6
    links = [{'id': row['id'], 'product_id': env.product['id'] if row['id']=='2' else ''} for row in draft['receipt']['lines']]
    await env.manager.async_link(draft['token'], 'owner', links)
    env.manager.discard(draft['token'], 'owner')
    env.manager.settings.snapshot['receipt_confirmation']['mercadona'] = 'automatic'
    draft = await env.manager.async_preview(content, 'owner')
    result = await env.manager.async_apply_confirmation_policy(draft, 'owner')
    assert result['automatic'] and result['receipt']['pending_review']
    assert [row['confirmed'] for row in result['receipt']['lines']] == [False, False, True]
    assert env.stock._items[env.item['id']]['quantity'] == 770
    assert env.automation.quantities._entries['todo.main']['line']['quantity'] == 3
    with pytest.raises(CatalogError):
        await env.manager.async_preview(content, 'owner')
    assert env.stock._items[env.item['id']]['quantity'] == 770
    second = mercadona_text().replace('100001', '100003')
    second = '\n'.join(line for line in second.splitlines() if not line.startswith(('1 CRUIXENT', '2 BEGUDA'))).replace('9,43', '6,00')
    draft = await env.manager.async_preview(base64.b64encode(pdf_bytes(second)).decode(), 'owner')
    result = await env.manager.async_apply_confirmation_policy(draft, 'owner')
    assert not result['receipt']['pending_review']
    assert env.todo_items['todo.main'][0]['status'] == 'completed'
    assert env.stock._items[env.item['id']]['quantity'] == 1520


def reprocess_selections(draft, links=None):
    return [{
        'id': line['id'], 'product_id': (links or {}).get(line['id'], line.get('product_id', '')),
        'pack_quantity': line.get('pack_quantity'), 'pack_unit': line.get('pack_unit', ''),
        'replenish': False, 'quantity': None, 'unit': 'uds',
    } for line in draft['receipt']['lines']]


async def test_reprocess_adds_missing_stock_once_without_second_list_debit(hass):
    env = await shopping_env(hass)
    review = await env.manager.async_preview_list(env.draft['token'], 'owner', env.links)
    edits = selections(env.draft, env.product)
    edits[0].update(replenish=False, quantity=None)
    saved = await env.manager.async_confirm(env.draft['token'], 'owner', edits, False, review)
    assert not saved['lines'][0]['replenished']
    assert env.automation.quantities._entries['todo.main']['line']['quantity'] == 4
    list_before = deepcopy(env.automation.quantities._entries)
    draft = await env.manager.async_review_saved(saved['id'], 'owner')
    other = await env.manager.async_review_saved(saved['id'], 'owner')
    edits = reprocess_selections(draft)
    edits[0].update(replenish=True, quantity=500, unit='g')
    result = await env.manager.async_reprocess(draft['token'], 'owner', edits)
    assert result['lines'][0]['replenished'] and result['lines'][0]['quantity'] == 500
    assert env.stock._items[env.item['id']]['quantity'] == 520
    assert result['list_actions'] == saved['list_actions']
    assert env.automation.quantities._entries == list_before and not env.todo_writes
    with pytest.raises(CatalogError, match='cambiado'):
        await env.manager.async_reprocess(other['token'], 'owner', edits)
    restored = StockManager(hass, env.stock.catalog)
    await restored.async_load()
    assert restored.receipts['history'][saved['id']]['lines'][0]['replenished']
    draft = await env.manager.async_review_saved(saved['id'], 'owner')
    with pytest.raises(CatalogError, match='dos veces'):
        await env.manager.async_reprocess(draft['token'], 'owner', edits)
    assert env.stock._items[env.item['id']]['quantity'] == 520
    assert len(env.stock.receipts['purchases']) == 1


async def test_reprocess_can_link_unmatched_lines_and_create_one_stock_item(hass):
    env = await setup_manager(hass)
    draft = await preview(env)
    saved = await env.manager.async_confirm(draft['token'], 'owner', selections(draft, env.product), False)
    fresh = await env.stock.catalog.async_save_product({'name': 'Producto nuevo'})
    draft = await env.manager.async_review_saved(saved['id'], 'owner')
    edits = reprocess_selections(draft, {'1': fresh['id'], '2': fresh['id']})
    edits[1].update(replenish=True, quantity=2)
    edits[2].update(replenish=True, quantity=1)
    result = await env.manager.async_reprocess(draft['token'], 'owner', edits)
    new = env.stock.item_for(fresh)
    assert new['quantity'] == 3 and new['unit'] == 'uds'
    assert len(env.stock._items) == 2
    assert env.stock._items[env.item['id']]['quantity'] == 270
    assert {key: result['lines'][0][key] for key in ('replenished', 'quantity', 'unit', 'product_id', 'count')} == {key: draft['receipt']['lines'][0][key] for key in ('replenished', 'quantity', 'unit', 'product_id', 'count')}
    assert [line['replenished'] for line in result['lines']] == [True, True, True]
    assert result['lines'][1]['product_name'] == fresh['name']
    assert sum(p['quantity'] for p in env.stock.receipts['purchases'].values() if p['item_id'] == new['id']) == 3


@pytest.mark.parametrize('case', ['invalid_quantity', 'wrong_unit', 'stale_stock', 'missing_product', 'non_boolean', 'partial_fields'])
async def test_reprocess_stock_validation_leaves_history_and_quantities_unchanged(hass, case):
    env = await setup_manager(hass)
    draft = await preview(env)
    edits = selections(draft, env.product)
    edits[0].update(replenish=False, quantity=None)
    saved = await env.manager.async_confirm(draft['token'], 'owner', edits, False)
    draft = await env.manager.async_review_saved(saved['id'], 'owner')
    edits = reprocess_selections(draft)
    edits[0].update(replenish=True, quantity=250, unit='g')
    if case == 'invalid_quantity': edits[0]['quantity'] = -1
    if case == 'wrong_unit': edits[0]['unit'] = 'l'
    if case == 'stale_stock': env.stock._items[env.item['id']]['revision'] += 1
    if case == 'missing_product': edits[1].update(replenish=True, quantity=1)
    if case == 'non_boolean': edits[0]['replenish'] = 1
    if case == 'partial_fields': del edits[0]['unit']
    before = deepcopy(env.stock.snapshot)
    receipts = deepcopy(env.stock.receipts)
    with pytest.raises(CatalogError):
        await env.manager.async_reprocess(draft['token'], 'owner', edits)
    assert env.stock.snapshot == before and env.stock.receipts == receipts


@pytest.mark.parametrize('legacy', [False, True])
async def test_reprocess_new_link_debits_only_new_line_of_same_product(hass, legacy):
    env = await shopping_env(hass, extra=True)
    review = await env.manager.async_preview_list(env.draft['token'], 'owner', env.links)
    saved = await env.manager.async_confirm(env.draft['token'], 'owner', selections(env.draft, env.product, 500), False, review)
    if legacy:
        stored = env.stock.receipts['history'][saved['id']]
        stored.pop('list_reviewed_lines', None)
        for action in stored['list_actions']: action.pop('line_ids', None)
    draft = await env.manager.async_review_saved(saved['id'], 'owner')
    edits = reprocess_selections(draft, {'later': env.product['id']})
    edits[1].update(replenish=True, quantity=250, unit='g')
    links = [{key: row[key] for key in ('id', 'product_id')} for row in edits]
    review = await env.manager.async_preview_list(draft['token'], 'owner', links)
    assert review['rows'][0]['quantity'] == 1 and review['rows'][0]['before'] == 4
    assert review['rows'][0]['line_ids'] == ['later']
    result = await env.manager.async_reprocess(draft['token'], 'owner', edits, review)
    assert env.stock._items[env.item['id']]['quantity'] == 770
    assert env.automation.quantities._entries['todo.main']['line']['quantity'] == 3
    assert [a['line_ids'] for a in result['list_actions']] == [['0'], ['later']]
    await env.manager.async_retry_list(result['id'], 'owner')
    assert env.automation.quantities._entries['todo.main']['line']['quantity'] == 3
    draft = await env.manager.async_review_saved(result['id'], 'owner')
    review = await env.manager.async_preview_list(draft['token'], 'owner', links)
    assert review['rows'] == [] and review['covered_lines'] == 2
    await env.manager.async_reprocess(draft['token'], 'owner', reprocess_selections(draft), review)
    assert env.stock._items[env.item['id']]['quantity'] == 770
    assert env.automation.quantities._entries['todo.main']['line']['quantity'] == 3


async def test_reprocess_old_stock_only_purchase_can_apply_missing_list_debit(hass):
    env = await shopping_env(hass)
    saved = await env.manager.async_confirm(env.draft['token'], 'owner', selections(env.draft, env.product, 500), False)
    assert env.stock._items[env.item['id']]['quantity'] == 520
    draft = await env.manager.async_review_saved(saved['id'], 'owner')
    review = await env.manager.async_preview_list(draft['token'], 'owner', env.links)
    assert review['rows'][0]['quantity'] == 2
    await env.manager.async_reprocess(draft['token'], 'owner', reprocess_selections(draft), review)
    assert env.stock._items[env.item['id']]['quantity'] == 520
    assert env.automation.quantities._entries['todo.main']['line']['quantity'] == 4


@pytest.mark.parametrize('choice', ['excluded', 'no_list', 'absent'])
async def test_reviewed_old_lines_do_not_reduce_a_later_shopping_trip(hass, choice):
    env = await shopping_env(hass)
    if choice == 'absent': env.todo_items['todo.main'] = []
    review = await env.manager.async_preview_list(env.draft['token'], 'owner', env.links, '' if choice == 'no_list' else None)
    for row in review['rows']: row['enabled'] = False
    saved = await env.manager.async_confirm(env.draft['token'], 'owner', selections(env.draft, env.product, 500), False, review)
    env.todo_items['todo.main'] = [{'uid': 'line', 'summary': env.product['name'], 'status': 'needs_action'}]
    draft = await env.manager.async_review_saved(saved['id'], 'owner')
    review = await env.manager.async_preview_list(draft['token'], 'owner', env.links)
    assert review['rows'] == []
    assert env.automation.quantities._entries['todo.main']['line']['quantity'] == 6


async def test_reprocess_new_link_rejects_stale_list_before_stock_changes(hass):
    env = await shopping_env(hass, extra=True)
    saved = await env.manager.async_confirm(env.draft['token'], 'owner', selections(env.draft, env.product, 500), False)
    draft = await env.manager.async_review_saved(saved['id'], 'owner')
    edits = reprocess_selections(draft, {'later': env.product['id']})
    edits[1].update(replenish=True, quantity=250, unit='g')
    review = await env.manager.async_preview_list(draft['token'], 'owner', [{key: row[key] for key in ('id', 'product_id')} for row in edits])
    await env.automation.quantities.async_adjust('todo.main', 'line', 1)
    items, history = deepcopy(env.stock._items), deepcopy(env.stock.receipts)
    with pytest.raises(CatalogError, match='cantidades'):
        await env.manager.async_reprocess(draft['token'], 'owner', edits, review)
    assert env.stock._items == items and env.stock.receipts == history


async def test_reprocess_pending_debit_retries_without_second_stock_replenishment(hass, monkeypatch):
    env = await shopping_env(hass, pending=3, extra=True)
    review = await env.manager.async_preview_list(env.draft['token'], 'owner', env.links)
    saved = await env.manager.async_confirm(env.draft['token'], 'owner', selections(env.draft, env.product, 500), False, review)
    draft = await env.manager.async_review_saved(saved['id'], 'owner')
    edits = reprocess_selections(draft, {'later': env.product['id']})
    edits[1].update(replenish=True, quantity=250, unit='g')
    links = [{key: row[key] for key in ('id', 'product_id')} for row in edits]
    review = await env.manager.async_preview_list(draft['token'], 'owner', links)
    original = env.automation.quantities.async_apply_receipt_action
    monkeypatch.setattr(env.automation.quantities, 'async_apply_receipt_action', AsyncMock(side_effect=OSError('Unavailable')))
    saved = await env.manager.async_reprocess(draft['token'], 'owner', edits, review)
    assert saved['list_pending'] and env.stock._items[env.item['id']]['quantity'] == 770
    draft = await env.manager.async_review_saved(saved['id'], 'owner')
    with pytest.raises(CatalogError, match='pendiente'):
        await env.manager.async_preview_list(draft['token'], 'owner', links)
    monkeypatch.setattr(env.automation.quantities, 'async_apply_receipt_action', original)
    saved = await env.manager.async_retry_list(saved['id'], 'owner')
    assert not saved['list_pending'] and env.todo_items['todo.main'][0]['status'] == 'completed'
    await env.manager.async_retry_list(saved['id'], 'owner')
    assert env.stock._items[env.item['id']]['quantity'] == 770 and len(env.todo_writes) == 1
