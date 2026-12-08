/* Real-browser panel tests against a simulated Home Assistant WebSocket API. */
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "../custom_components/improved_shopping_list_dev/frontend");
const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Panel test</title><style>html,body{margin:0;height:100%;font-family:system-ui}</style><body><script src="/scoped-custom-element-registry.js"></script><script type="module">
import '/panel.js';
const data = {
  'todo.bring': [
    {uid:'cacao-1',summary:'Cacao',status:'needs_action'},
    {uid:'milk-1',summary:'Leche entera',description:'Para el desayuno',status:'needs_action'},
    {uid:'rice-1',summary:'Arroz',status:'completed'}
  ],
  'todo.local': [{uid:'other',summary:'Detergente',status:'needs_action'}],
  'todo.readonly': [{uid:'read',summary:'Lista compartida',status:'needs_action'}]
};
const listeners = new Map();
window.catalogProducts=JSON.parse(localStorage.getItem('catalog-fixture')??'[]');
window.catalogCategories=JSON.parse(localStorage.getItem('category-fixture')??'[]');
window.recommendationCategories=JSON.parse(localStorage.getItem('recommendation-fixture')??'[]');
window.catalogRecipes=JSON.parse(localStorage.getItem('recipe-fixture')??'[]');
window.dismissedSuggestions=JSON.parse(localStorage.getItem('dismissed-fixture')??'[]');
const normalizeName=name=>name.normalize('NFKC').trim().replace(/\\s+/g,' ').toLowerCase();
const snapshot=()=>({recipes:structuredClone(window.catalogRecipes),recommendation_categories:structuredClone(window.recommendationCategories),products:structuredClone(window.catalogProducts),dismissed_suggestions:[...window.dismissedSuggestions],categories:window.catalogCategories.map(category=>({...category,product_count:window.catalogProducts.filter(product=>product.category===category.name).length}))});
const emitCatalog=window.emitCatalog=()=>{
  localStorage.setItem('catalog-fixture',JSON.stringify(window.catalogProducts));
  localStorage.setItem('category-fixture',JSON.stringify(window.catalogCategories));
  localStorage.setItem('recommendation-fixture',JSON.stringify(window.recommendationCategories));
  localStorage.setItem('recipe-fixture',JSON.stringify(window.catalogRecipes));
  localStorage.setItem('dismissed-fixture',JSON.stringify(window.dismissedSuggestions));
  for(const listener of listeners.keys())if(listener.catalog)listener.callback(snapshot());
};
window.stockItems=JSON.parse(localStorage.getItem('stock-fixture')??'[]');
window.quantityEntries=JSON.parse(localStorage.getItem('quantity-fixture')??'{}');
window.emitQuantities=()=>{localStorage.setItem('quantity-fixture',JSON.stringify(window.quantityEntries));for(const listener of listeners.keys())if(listener.quantities)listener.callback({entries:structuredClone(window.quantityEntries)});};
window.receiptHistory=JSON.parse(localStorage.getItem('receipt-fixture')??'[]');
window.receiptLinks=[];
window.receiptStores=JSON.parse(localStorage.getItem('receipt-stores-fixture')??'{}');
const receiptOptions=()=>({products:[...new Map([{id:'cacao',name:'Seitán',unit:'g',refill_quantity:175,price:3.80,image_url:'/local/receipt-seitan.svg',icon:'mdi:food',stock_id:'s1',revision:1},...window.catalogProducts.filter(p=>p.id!=='cacao').map(p=>({id:p.id,name:p.name,image_url:p.image_url??'',icon:p.icon??'',unit:'uds',stock_id:'',revision:0}))].map(p=>[p.id,p])).values()],purchases:[]});
window.emitStock=()=>{localStorage.setItem('stock-fixture',JSON.stringify(window.stockItems));for(const listener of listeners.keys())if(listener.stock)listener.callback({items:structuredClone(window.stockItems),receipt_stores:structuredClone(window.receiptStores)});};
window.calls=[];window.fail=false;window.failCatalog=false;
window.logFixture={entries:[],limit:1000};window.failLogs=false;
window.emitLogs=()=>{for(const listener of listeners.keys())if(listener.logs)listener.callback(structuredClone(window.logFixture));};
window.listSettings=JSON.parse(localStorage.getItem('settings-fixture')??'{"entities":["todo.bring","todo.local","todo.readonly"],"primary_entity":"todo.bring"}');
const settingsSnapshot=()=>({...structuredClone(window.listSettings),available_stores:window.listSettings.available_stores??['mercadona','carrefour','alcampo','consum','lasirena','eroski','dia']});
window.failSettings=false;
window.readerFixture=JSON.parse(localStorage.getItem('reader-fixture')??'{"readers":[],"pending":[]}');
window.failReaders=false;
window.emitReaders=()=>{
  localStorage.setItem('reader-fixture',JSON.stringify(window.readerFixture));
  for(const listener of listeners.keys())if(listener.readers)listener.callback(structuredClone(window.readerFixture));
};
window.emitSettings=()=>{
  localStorage.setItem('settings-fixture',JSON.stringify(window.listSettings));
  for(const listener of listeners.keys())if(listener.settings)listener.callback(settingsSnapshot());
};
window.attentionFixture={catalog_new:0,low_stock:0,purchases:0};
window.emitAttention=()=>{for(const listener of listeners.keys())if(listener.attention)listener.callback(structuredClone(window.attentionFixture));};
const panel=document.createElement('improved-shopping-list-dev-panel');
const hass={
  user:{is_admin:true},
  services:{notify:{mobile_app_one:{name:"Móvil uno"},mobile_app_two:{name:"Móvil dos"},send_message:{name:"Enviar mensaje"},notify:{name:"Genérico"}}},
  states: {
    'notify.kitchen':{entity_id:'notify.kitchen',state:'unknown',attributes:{friendly_name:'Pantalla cocina'}},
    'todo.bring':{entity_id:'todo.bring',state:'2',attributes:{friendly_name:'Compra · Bring!',supported_features:5}},
    'todo.local':{entity_id:'todo.local',state:'1',attributes:{friendly_name:'Casa',supported_features:5}},
    'todo.readonly':{entity_id:'todo.readonly',state:'1',attributes:{friendly_name:'Solo lectura',supported_features:0}}
  },
  connection:{subscribeMessage:async(callback,msg)=>{
    if(msg.type==='improved_shopping_list_dev/catalog_sources/subscribe'){
      window.catalogSourceSubscriptions=(window.catalogSourceSubscriptions??0)+1;
      const listener={callback,catalogSource:true,source:msg.source??'alcampo'};listeners.set(listener,true);
      callback(structuredClone((msg.source==='mercadona'?window.mercadonaSourceFixture:msg.source==='elcorteingles'?window.eciSourceFixture:['masymas','bm','consum','lasirena','eroski'].includes(msg.source)?window.publicSourceFixtures?.[msg.source]:window.catalogSourceFixture)??{enabled:false,phase:'idle',total:0,processed:0,errors:[]}));
      window.emitCatalogSource=state=>{window.catalogSourceFixture=state;for(const item of listeners.keys())if(item.catalogSource&&item.source==='alcampo')item.callback(structuredClone(state));};
      window.emitMercadonaCatalogSource=state=>{window.mercadonaSourceFixture=state;for(const item of listeners.keys())if(item.catalogSource&&item.source==='mercadona')item.callback(structuredClone(state));};
      window.emitEciCatalogSource=state=>{window.eciSourceFixture=state;for(const item of listeners.keys())if(item.catalogSource&&item.source==='elcorteingles')item.callback(structuredClone(state));};
      return()=>{listeners.delete(listener);window.catalogSourceSubscriptions--;};
    }
    if(msg.type==='improved_shopping_list_dev/attention/subscribe'){
      const listener={callback,attention:true};listeners.set(listener,true);callback(structuredClone(window.attentionFixture));return()=>listeners.delete(listener);
    }
    if(msg.type==='improved_shopping_list_dev/quantities/subscribe'){
      const listener={callback,quantities:true};listeners.set(listener,true);callback({entries:structuredClone(window.quantityEntries)});return()=>listeners.delete(listener);
    }
    if(msg.type==='improved_shopping_list_dev/receipts/subscribe'){
      const listener={callback,receipts:true};listeners.set(listener,true);callback({receipts:structuredClone(window.receiptHistory)});return()=>listeners.delete(listener);
    }
    if(msg.type==='improved_shopping_list_dev/stock/subscribe'){
      const listener={callback,stock:true};listeners.set(listener,true);callback({items:structuredClone(window.stockItems),receipt_stores:structuredClone(window.receiptStores)});return()=>listeners.delete(listener);
    }
    if(msg.type==='improved_shopping_list_dev/settings/store_progress'){
      (window.storeProgressListeners??=new Set()).add(callback);callback(JSON.parse(localStorage.getItem('price-progress-fixture')??'null')??{running:false,last_updated:window.lastPriceUpdateFixture??0});
      return()=>window.storeProgressListeners.delete(callback);
    }
    if(msg.type==='improved_shopping_list_dev/logs/subscribe'){
      if(window.failLogs)throw new Error('Error al cargar logs');
      const listener={callback,logs:true};listeners.set(listener,true);callback(structuredClone(window.logFixture));return()=>listeners.delete(listener);
    }
    if(msg.type==='improved_shopping_list_dev/readers/capture'){
      if(window.failCapture)throw new Error('Lector ocupado');
      const captures=window.captureListeners??=new Map();
      captures.set(msg.reader_id,callback);return()=>captures.delete(msg.reader_id);
    }
    if(msg.type==='improved_shopping_list_dev/readers/subscribe'){
      const listener={callback,readers:true};listeners.set(listener,true);callback(structuredClone(window.readerFixture));return()=>listeners.delete(listener);
    }
    if(msg.type==='improved_shopping_list_dev/settings/subscribe'){
      const listener={callback,settings:true};listeners.set(listener,true);
      callback(settingsSnapshot());return ()=>listeners.delete(listener);
    }
    if(msg.type==='improved_shopping_list_dev/catalog/subscribe'){
      const listener={callback,catalog:true};listeners.set(listener,true);
      callback(snapshot());
      return ()=>listeners.delete(listener);
    }
    const listener={callback,entityId:msg.entity_id}; listeners.set(listener,true);
    callback({items:structuredClone(data[msg.entity_id]??[])});
    return ()=>listeners.delete(listener);
  }},
  callWS:async(msg)=>{
    if(msg.type==='improved_shopping_list_dev/panel_version')return {version:'0.92.0'};
    (window.wsRequests??=[]).push(msg.type);
    if(msg.type.startsWith('improved_shopping_list_dev/routines/')){
      if(window.failRoutine)throw new Error('No se ha podido guardar la rutina');
      window.routinesFixture??=[];
      if(msg.type.endsWith('/save')){const row={...structuredClone(msg.routine),id:msg.routine.id??crypto.randomUUID(),revision:(msg.routine.revision??0)+1};window.routinesFixture=window.routinesFixture.filter(r=>r.id!==row.id);window.routinesFixture.push(row);}
      if(msg.type.endsWith('/delete'))window.routinesFixture=window.routinesFixture.filter(r=>r.id!==msg.routine_id);
      return {routines:structuredClone(window.routinesFixture)};
    }
    if(msg.type==='improved_shopping_list_dev/catalog_sources/status'){
      window.catalogStatusReads=(window.catalogStatusReads??0)+1;
      return structuredClone((msg.source==='mercadona'?window.mercadonaSourceFixture:msg.source==='elcorteingles'?window.eciSourceFixture:['masymas','bm','consum','lasirena','eroski'].includes(msg.source)?window.publicSourceFixtures?.[msg.source]:window.catalogSourceFixture)??{enabled:false,phase:'idle',total:0,processed:0,errors:[]});
    }
    if(msg.type==='improved_shopping_list_dev/catalog_sources/visibility'){
      if(['masymas','bm','consum','lasirena','eroski'].includes(msg.source)){const state={...((window.publicSourceFixtures??={})[msg.source]??{}),show_store:msg.show_store};window.publicSourceFixtures[msg.source]=state;return structuredClone(state);}
      if(msg.source==='mercadona'){window.mercadonaSourceFixture={...(window.mercadonaSourceFixture??{}),show_store:msg.show_store};return structuredClone(window.mercadonaSourceFixture);}
      if(msg.source==='elcorteingles'){window.eciSourceFixture={...(window.eciSourceFixture??{}),show_store:msg.show_store};return structuredClone(window.eciSourceFixture);}
      const state={...(window.catalogSourceFixture??{}),show_store:msg.show_store};window.emitCatalogSource?.(state);return state;
    }
    if(msg.type==='improved_shopping_list_dev/catalog/refresh_pending/status')return structuredClone(window.pendingRefreshFixture??{phase:'idle',running:false,total:0,processed:0,errors:[]});
    if(msg.type==='improved_shopping_list_dev/catalog/refresh_pending/start'){
      window.pendingRefreshStarts=(window.pendingRefreshStarts??0)+1;
      if(!window.pendingRefreshFixture?.running)window.pendingRefreshFixture={phase:'running',running:true,total:2,processed:0,updated_products:[],errors:[]};
      return structuredClone(window.pendingRefreshFixture);
    }
    if(msg.type==='improved_shopping_list_dev/catalog_sources/set'){
      if(['masymas','bm','consum','lasirena','eroski'].includes(msg.source)){const state={...((window.publicSourceFixtures??={})[msg.source]??{}),enabled:msg.enabled,phase:msg.enabled?'finished':'idle',total:1,processed:1,updated:1,errors:[]};window.publicSourceFixtures[msg.source]=state;for(const item of listeners.keys())if(item.catalogSource&&item.source===msg.source)item.callback(structuredClone(state));return state;}
      if(msg.source==='mercadona'){window.mercadonaSourceSets=(window.mercadonaSourceSets??0)+1;const state={...(window.mercadonaSourceFixture??{}),enabled:msg.enabled,total:2,processed:0,phase:msg.enabled?'waiting':'idle'};window.emitMercadonaCatalogSource(state);return state;}
      if(msg.source==='elcorteingles'){window.eciSourceSets=(window.eciSourceSets??0)+1;window.eciSourceFixture={...(window.eciSourceFixture??{}),enabled:msg.enabled,total:0,processed:0,phase:'preparing'};const snapshot=structuredClone(window.eciSourceFixture);if(msg.enabled&&window.eciEnableGate)await window.eciEnableGate;return snapshot;}
      window.catalogSourceSets=(window.catalogSourceSets??0)+1;
      const state={...(window.catalogSourceFixture??{}),enabled:msg.enabled,phase:msg.enabled?'waiting':'idle',running:msg.enabled,total:2,processed:0,updated:0,errors:[],next_request:Date.now()/1000+20};
      window.emitCatalogSource?.(state);return state;
    }
    if(msg.type==='improved_shopping_list_dev/settings/name_mode'){
      (window.listSettings.description_as_name??={})[msg.entity_id]=msg.enabled;
      window.emitSettings();return settingsSnapshot();
    }
    if(msg.type==='improved_shopping_list_dev/settings/purchase_detection'){
      window.listSettings.purchase_detection=structuredClone(msg.config);window.emitSettings();return structuredClone(window.listSettings);
    }
    if(msg.type==='improved_shopping_list_dev/receipts/complete_detection'||msg.type==='improved_shopping_list_dev/receipts/discard_detection'){
      if(window.failDetectedPurchase)throw new Error('No se pudo guardar la compra');
      const receipt=window.receiptHistory.find(receipt=>receipt.id===msg.receipt_id);
      if(msg.type.endsWith('/discard_detection'))window.receiptHistory=window.receiptHistory.filter(receipt=>receipt.id!==msg.receipt_id);
      else Object.assign(receipt,{store:msg.store==='other'?'other:test':msg.store,store_name:msg.store==='other'?msg.store_name:msg.store,total:msg.total,needs_details:false});
      localStorage.setItem('receipt-fixture',JSON.stringify(window.receiptHistory));return receipt??{removed:true};
    }
    if(msg.type==='improved_shopping_list_dev/quantities/get')return {entries:structuredClone(window.quantityEntries)};
    if(msg.type==='improved_shopping_list_dev/catalog/scan_quantity'){
      if(window.failScanQuantity)throw new Error('No se pudo cambiar la cantidad por escaneo');
      const product=window.catalogProducts.find(p=>p.id===msg.product_id);
      if(product.revision!==msg.revision)throw new Error('Otra sesión ha modificado este producto');
      Object.assign(product,{scan_quantity:msg.quantity,revision:product.revision+1});window.emitCatalog();
      return {product:structuredClone(product)};
    }
    if(msg.type==='improved_shopping_list_dev/quantities/adjust'){
      if(window.failQuantities)throw new Error('No se pudo cambiar la cantidad');
      const item=data[msg.entity_id].find(item=>item.uid===msg.uid);
      const product=window.catalogProducts.find(product=>normalizeName(product.name)===normalizeName(item.summary));
      const record=window.quantityEntries[msg.entity_id]?.[msg.uid],unit=product?.purchase_unit??record?.unit??'uds';
      const current=record&&(!product||record.unit===unit)?record.quantity:product?.unit_quantity??1;
      const step=product?.quantity_step??record?.step??1,quantity=Math.round((current+msg.direction*step)*1000)/1000;
      if(quantity<=0)throw new Error('La cantidad debe ser positiva');
      (window.quantityEntries[msg.entity_id]??={})[msg.uid]={quantity,unit,step};window.emitQuantities();return {entries:structuredClone(window.quantityEntries)};
    }
    if(msg.type==='improved_shopping_list_dev/logs/get'){if(window.failLogs)throw new Error('Error al cargar logs');return structuredClone(window.logFixture);}
    if(msg.type==='improved_shopping_list_dev/icons/search'){
      (window.iconCalls??=[]).push(msg);
      if(window.failIconSearch)throw new Error('Iconify sin conexión');
      if(msg.query==='slow')await new Promise(resolve=>{window.releaseIconSearch=resolve;});
      const query=msg.translate?({Leche:'Milk',Pan:'Bread',Arroz:'Rice'}[msg.query]??msg.query):msg.query;
      if(msg.translate&&msg.product_id){const product=window.catalogProducts.find(product=>product.id===msg.product_id);if(product){product.name_en=query;emitCatalog();}}
      const count=query==='few'?3:query==='paged'?(msg.start?3:32):12;
      const icons=Array.from({length:count},(_,i)=>({id:'fluent-emoji-flat:milk-'+((msg.start??0)+i),label:query+' '+((msg.start??0)+i+1),collection:'Fluent Emoji Flat',author:'Microsoft',license:'MIT',preview_url:'/improved_shopping_list_dev_icons/fixture.svg'}));
      return {icons:['zzzz','Arroz','Leche'].includes(query)?[]:icons,next_start:(msg.start??0)+32,has_more:query==='paged'&&!msg.start,query};
    }
    if(msg.type==='improved_shopping_list_dev/icons/import'){
      (window.iconImports??=[]).push(msg);
      if(window.failIconImport)throw new Error('No se ha podido guardar el icono');
      if(window.delayIconImport)await new Promise(resolve=>{window.releaseIconImport=resolve;});
      const asset={id:msg.icon_id,url:'/improved_shopping_list_dev_icons/fixture.svg',collection:'Tabler Icons',author:'Paweł Kuna',author_url:'https://github.com/tabler/tabler-icons',license:'MIT',license_url:'https://github.com/tabler/tabler-icons/blob/master/LICENSE',source_url:'https://icon-sets.iconify.design/tabler/milk/'};
      localStorage.setItem('icon-asset-fixture',JSON.stringify(asset));return asset;
    }
    if(msg.type==='improved_shopping_list_dev/catalog/nutrition_details')return {records:structuredClone(window.nutritionDetailsFixture??[])};
    if(msg.type==='improved_shopping_list_dev/catalog/nutrition')return {status:'not_found'};
    if(msg.type==='improved_shopping_list_dev/catalog/nutrition_distribution'){
      if(window.failNutritionDistribution)throw new Error('Disconnected');
      const counts={a:0,b:0,c:0,d:0,e:0},product_ids={a:[],b:[],c:[],d:[],e:[]};
      for(const product of window.catalogProducts){
        const grade=[product.barcode,...(product.barcodes??[])].map(code=>window.nutriFixture?.[String(code).replace(/^0+/,'')]).find(value=>counts[value?.grade]!=null)?.grade;
        if(grade){counts[grade]++;product_ids[grade].push(product.id);}
      }
      return {counts,total:Object.values(counts).reduce((sum,count)=>sum+count,0),product_ids};
    }
    if(msg.type==='improved_shopping_list_dev/catalog/nutriscore'){
      (window.nutriCalls??=[]).push(msg.code);
      if(window.delayNutriCode===msg.code)await new Promise(resolve=>{window.releaseNutri=resolve;});
      if(window.failNutri||window.failNutriCode===msg.code)throw new Error('OFF sin conexión');
      return {code:msg.code,product_name:'Producto '+msg.code,nutriscore:window.nutriFixture?.[msg.code]??null,...(window.optionMetadata?.[msg.code]??{})};
    }
    if(msg.type==='improved_shopping_list_dev/community/status')return structuredClone(window.communityFixture??{sharing:false,connected:false,account:'',authorization:null});
    if(msg.type==='improved_shopping_list_dev/community/sharing'){
      window.communityFixture={sharing:msg.enabled,connected:false,account:'',authorization:msg.enabled?{user_code:'ABCD-EFGH',verification_uri:'https://github.com/login/device'}:null};
      return structuredClone(window.communityFixture);
    }
    if(msg.type==='improved_shopping_list_dev/community/export'){
      if(window.failCommunityExport)throw new Error('No se ha podido exportar el diccionario');
      return {data:'UEsFBgAAAAAAAAAAAAAAAAAAAAAAAA==',entries:2,images:1,skipped:0};
    }
    if(msg.type==='improved_shopping_list_dev/catalog/export'){
      if(window.failCatalogExport)throw new Error('Export failed');
      return {data:btoa(JSON.stringify({products:[{name:'Arroz',barcodes:['8410199023094']}]})),products:1};
    }
    if(msg.type==='improved_shopping_list_dev/icons/info')return JSON.parse(localStorage.getItem('icon-asset-fixture')??'null');
    if(msg.type==='improved_shopping_list_dev/readers/get')return structuredClone(window.readerFixture);
    if(msg.type==='improved_shopping_list_dev/readers/save'){
      if(window.failReaders)throw new Error('No se ha podido guardar el lector');
      if('last' in msg.reader)throw new Error('Runtime state must not be sent as reader configuration');
      const old=window.readerFixture.readers.find(reader=>reader.id===msg.reader.id);
      const reader={entity_id:'',attribute:'',device_id:'',list_entity:'',...msg.reader,id:old?.id??crypto.randomUUID(),revision:(old?.revision??0)+1};
      if(old?.last)reader.last=old.last;
      window.readerFixture.readers=window.readerFixture.readers.filter(item=>item.id!==reader.id);window.readerFixture.readers.push(reader);window.emitReaders();return reader;
    }
    if(msg.type==='improved_shopping_list_dev/readers/delete'){window.readerFixture.readers=window.readerFixture.readers.filter(reader=>reader.id!==msg.reader_id);window.emitReaders();return null;}
    if(msg.type==='improved_shopping_list_dev/readers/dismiss'){window.readerFixture.pending=window.readerFixture.pending.filter(item=>item.id!==msg.pending_id);window.emitReaders();return null;}
    if(msg.type==='improved_shopping_list_dev/stock/get')return {items:structuredClone(window.stockItems),receipt_stores:structuredClone(window.receiptStores)};
    if(msg.type==='improved_shopping_list_dev/attention/get')return structuredClone(window.attentionFixture);
    if(msg.type==='improved_shopping_list_dev/catalog/retrieve_option'){
      if(window.optionLookupGate)await window.optionLookupGate;
      if(window.failOptionLookup)throw new Error('La web ha rechazado la consulta (HTTP 403).');
      window.lastOptionLookup=structuredClone(msg);return structuredClone(window.optionLookupFixture);
    }
    if(msg.type==='improved_shopping_list_dev/receipts/get')return {receipts:structuredClone(window.receiptHistory),shops:structuredClone(window.listSettings.purchase_detection?.shops??[]),persons:window.listSettings.purchase_detection?.persons??[]};
    if(msg.type==='improved_shopping_list_dev/receipts/discard')return null;
    if(msg.type==='improved_shopping_list_dev/receipts/review_saved'){
      const receipt=structuredClone(window.receiptHistory.find(receipt=>receipt.id===msg.receipt_id));
      for(const line of receipt.lines)Object.assign(line,{matched:Boolean(line.product_id),replenish:false});
      return {token:'reprocess-ticket',receipt,...receiptOptions(),reprocess:true};
    }
    if(msg.type==='improved_shopping_list_dev/receipts/reprocess'){
      window.lastReceiptReprocess=structuredClone(msg);return structuredClone(window.receiptHistory[0]);
    }
    if(msg.type==='improved_shopping_list_dev/receipts/options')return receiptOptions();
    if(msg.type==='improved_shopping_list_dev/receipts/lidl_metadata'){
      (window.lidlMetadataCalls??=[]).push(structuredClone(msg));
      if(window.lidlMetadataWait)await window.lidlMetadataWait;
      return structuredClone(window.lidlMetadataResult??{reason:'Sin coincidencia pública'});
    }
    if(msg.type==='improved_shopping_list_dev/receipts/estimate_quantity'){
      (window.quantityCalls??=[]).push(structuredClone(msg));
      if(window.quantityWait)await window.quantityWait;
      return structuredClone(window.quantityResults?.[msg.line_id]??window.quantityResult??{quantity:null});
    }
    if(msg.type==='improved_shopping_list_dev/receipts/link'){
      if(window.receiptLinkWait)await window.receiptLinkWait;
      window.receiptLinks=structuredClone(msg.lines);return structuredClone(window.receiptOptionsOverride??receiptOptions());
    }
    if(msg.type==='improved_shopping_list_dev/analytics/comparison'){
      return structuredClone(window.comparisonFixture??{observations:[],purchases:[],stores:Object.keys(window.listSettings.stores??{}).filter(store=>window.listSettings.stores[store].enabled),historical_window_days:30});
    }
    if(msg.type==='improved_shopping_list_dev/alcampo/test_search'){
      window.lastAlcampoSearch=structuredClone(msg);
      return {status:'candidates',message:'La búsqueda ha devuelto 1 candidatos. Su EAN todavía no se ha confirmado.',product_id:msg.product_id,term:'Producto comercial del ticket',eans:['8410199023094'],candidates:[{reference_id:'10739',url:'https://www.compraonline.alcampo.es/products/producto/10739'}],http_requests:1,http_status:200};
    }
    if(msg.type.startsWith('improved_shopping_list_dev/alcampo/')){
      window.calls.push({type:msg.type});
      window.alcampoStatus??={search_enabled:false,refresh_enabled:false,days:30};
      if(msg.type.endsWith('/options'))window.alcampoStatus=structuredClone(msg.options);
      return structuredClone(window.alcampoStatus);
    }

    if(msg.type.startsWith('improved_shopping_list_dev/dia/prices/')){
      window.calls.push({type:msg.type});
      window.diaPricesStatus??={refresh_enabled:false,days:30};
      if(msg.type.endsWith('/options'))window.diaPricesStatus=structuredClone(msg.options);
      return structuredClone(window.diaPricesStatus);
    }
    if(msg.type.startsWith('improved_shopping_list_dev/dia_account/')){
      window.calls.push({type:msg.type,receipt_id:msg.receipt_id});
      window.diaStatus??={connected:false,credentials_saved:false,remembered_email:'',options:{history_enabled:false,auto_ticket:false}};
      const action=msg.type.split('/').at(-1);
      if(window.failDiaAccount&&action!=='status')throw new Error('DIA ha rechazado el acceso desde esta conexión (HTTP 403).');
      if(action==='status')return structuredClone(window.diaStatus);
      if(action==='login'){window.lastDiaLogin={username:msg.username,password_empty:msg.password==='',remember:msg.remember_credentials};window.diaStatus={connected:true,email:msg.username,credentials_saved:msg.remember_credentials,remembered_email:msg.remember_credentials?msg.username:'',options:{history_enabled:false,auto_ticket:false}};return structuredClone(window.diaStatus);}
      if(action==='disconnect'){window.diaStatus={...window.diaStatus,connected:false,email:'',options:{history_enabled:false,auto_ticket:false}};return structuredClone(window.diaStatus);}
      if(action==='options'){window.diaStatus.options=structuredClone(msg.options);if(msg.options.history_enabled&&!window.receiptHistory.some(r=>r.id==='dia-summary'))window.receiptHistory.push({id:'dia-summary',store:'dia',store_name:'DIA',purchased_at:new Date().toISOString(),total:4.91,article_count:null,lines:[],summary_only:true,account_key:'dia-private-ref',ticket_available:true});localStorage.setItem('receipt-fixture',JSON.stringify(window.receiptHistory));return structuredClone(window.diaStatus);}
      if(action==='preview_saved'){
        const draft={token:'dia-preview',receipt:{id:'dia-ticket',store:'dia',store_name:'DIA',purchased_at:new Date().toISOString(),total:4.91,subtotal:4.91,discount:0,article_count:1,lines:[{id:'0',description:'PRODUCTO DIA',count:1,unit_price:4.91,amount:4.91,pack_quantity:null,pack_unit:'',product_id:'',matched:false,quantity:null,replenish:false,ean:'',reference_id:'123456'}]},...receiptOptions()};window.receiptDraft=structuredClone(draft.receipt);return draft;
      }
    }
    if(msg.type.startsWith('improved_shopping_list_dev/carrefour_account/')){
      window.calls.push({type:msg.type,receipt_id:msg.receipt_id});
      window.cfStatus??={connected:false,verification_required:false,destinations:[],verification_sent:false};
      const action=msg.type.split('/').at(-1);
      if(action==='status')return structuredClone(window.cfStatus);
      if(action==='preview_saved'&&window.failCarrefourAccount)throw new Error('Carrefour ha rechazado el acceso (HTTP 403).');
      if(action==='login'){window.lastCfLogin={username:msg.username,password_empty:msg.password==='',remember:msg.remember_credentials};window.cfPendingEmail=msg.remember_credentials?msg.username:'';window.cfStatus={credentials_saved:Boolean(window.cfRememberedEmail),remembered_email:window.cfRememberedEmail??'',connected:false,verification_required:true,destinations:[{id:'0',label:'a***@example.test'}],verification_sent:false};return structuredClone(window.cfStatus);}
      if(action==='send_code'){window.cfStatus.verification_sent=true;return structuredClone(window.cfStatus);}
      if(action==='verify'){window.cfRememberedEmail=window.cfPendingEmail;window.cfStatus={credentials_saved:Boolean(window.cfRememberedEmail),remembered_email:window.cfRememberedEmail??'',connected:true,email:'test@example.test',options:{history_enabled:false,auto_ticket:false,public_prices:false},verification_required:false,destinations:[],verification_sent:false};return structuredClone(window.cfStatus);}
      if(action==='disconnect'){window.cfStatus={credentials_saved:Boolean(window.cfRememberedEmail),remembered_email:window.cfRememberedEmail??'',connected:false,verification_required:false,destinations:[],verification_sent:false};return structuredClone(window.cfStatus);}
      if(action==='options'){window.cfStatus.options=structuredClone(msg.options);if(msg.options.history_enabled){for(const [id,total] of [['summary-ticket',5.22],['summary-order',10]])if(!window.receiptHistory.some(r=>r.id===id))window.receiptHistory.push({id,store:'carrefour',store_name:'Carrefour',purchased_at:'2026-10-16T19:59:30',total,article_count:null,lines:[],summary_only:true,account_key:id,ticket_available:id==='summary-ticket'});localStorage.setItem('receipt-fixture',JSON.stringify(window.receiptHistory));}return structuredClone(window.cfStatus);}
      if(action==='sync_history'){if(window.failCarrefourAccount)throw new Error('Carrefour ha rechazado el acceso (HTTP 403).');for(const [id,total] of [['summary-ticket',5.22],['summary-order',10]])if(!window.receiptHistory.some(r=>r.id===id))window.receiptHistory.push({id,store:'carrefour',store_name:'Carrefour',purchased_at:'2026-10-16T19:59:30',total,article_count:null,lines:[],summary_only:true,account_key:id,ticket_available:id==='summary-ticket'});localStorage.setItem('receipt-fixture',JSON.stringify(window.receiptHistory));return {added:2,available:2,complete:true};}
      if(action==='purchases'){if(window.failCarrefourAccount)throw new Error('Carrefour ha rechazado el acceso (HTTP 403).');return {purchases:[{id:'private-purchase-key',purchased_at:'2026-10-16T19:59:30',amount:5.22,store:'Carrefour de prueba',reviewable:true,kind:'Ticket'},...(msg.cursor?[]:[{id:'online-key',purchased_at:'2026-10-16T19:59:30',amount:10,store:'Carrefour online',reviewable:false,kind:'Pedido online · factura pendiente de soporte'}])],next_cursor:msg.cursor?null:{ticketOffset:10}};}
    }
    if(msg.type==='improved_shopping_list_dev/receipts/preview'||msg.type==='improved_shopping_list_dev/carrefour_account/preview'||msg.type==='improved_shopping_list_dev/carrefour_account/preview_saved'){
      if(window.receiptHistory.some(receipt=>!receipt.summary_only))throw new Error('Este ticket ya se ha importado.');
      const draft={token:'preview',receipt:{id:'ticket1',store:'carrefour',store_name:'Carrefour',purchased_at:'2026-10-16T19:59:30',total:5.22,subtotal:6.22,discount:1,article_count:4,
        lines:[{id:'0',description:'SEITAN 250 G',count:1,unit_price:2.65,amount:2.65,pack_quantity:250,pack_unit:'g',product_id:'cacao',matched:!window.receiptSuggestionOnly,quantity:250,replenish:false},
          {id:'1',description:'FLAUTIN CEREALES',count:2,unit_price:.44,amount:.88,pack_quantity:null,pack_unit:'',product_id:'',quantity:null,replenish:false},
          {id:'2',description:'ANACARDO CRUDO 200',count:1,unit_price:2.69,amount:2.69,pack_quantity:null,pack_unit:'',product_id:'',quantity:null,replenish:false}]},
        ...receiptOptions()};
      if(window.receiptInvoice){Object.assign(draft.receipt,{id:'invoice1',document_type:'invoice',shipping:3.99,discount:0,total:10.21});Object.assign(draft.receipt.lines[0],{ean:'1234567890128',count:2,gross_amount:5.30,line_discount:2.65,quantity:500});}
      for(const line of draft.receipt.lines){const learned=window.receiptLinks.find(link=>link.id===line.id);if(learned)line.product_id=learned.product_id;}
      window.receiptDraft=structuredClone(draft.receipt);return draft;
    }
    if(msg.type==='improved_shopping_list_dev/receipts/list_preview'){
      if(window.failListReview)throw new Error('Lista no disponible');
      return {id:'list-preview',entity:msg.entity??'todo.bring',entities:['todo.bring','todo.local'],rows:window.receiptListRows??[],links:msg.lines,covered_lines:window.receiptCoveredLines??0};
    }
    if(msg.type==='improved_shopping_list_dev/settings/receipt_confirmation'){
      if(window.failReceiptConfirmation)throw new Error('No se pudo guardar la confirmación');
      window.listSettings.receipt_confirmation={...window.listSettings.receipt_confirmation,[msg.store]:msg.mode};window.emitSettings();return structuredClone(window.listSettings);
    }
    if(msg.type==='improved_shopping_list_dev/receipts/confirm'){

      if(window.failReceipt)throw new Error('No se ha podido guardar el ticket.');
      window.lastReceiptConfirmation=structuredClone(msg);
      const receipt=structuredClone(window.receiptDraft);
      for(const [index,line] of receipt.lines.entries()){
        const edit=msg.lines[index],product=receiptOptions().products.find(p=>p.id===edit.product_id);
        Object.assign(line,{product_id:edit.product_id,discarded:Boolean(edit.discarded),product_name:product?.name??'',replenished:edit.replenish,quantity:edit.quantity,unit:edit.unit,price_saved:edit.save_price});
        if(edit.replenish){let stock=window.stockItems.find(item=>item.catalog_product_id===edit.product_id);if(!stock){stock={id:crypto.randomUUID(),catalog_product_id:edit.product_id,name:product.name,quantity:0,unit:edit.unit,revision:0};window.stockItems.push(stock);}stock.quantity+=edit.quantity;stock.full_quantity=stock.quantity;stock.revision++;}
      }
      window.emitStock();
      window.receiptHistory.push(receipt);localStorage.setItem('receipt-fixture',JSON.stringify(window.receiptHistory));return receipt;
    }
    if(msg.type.startsWith('improved_shopping_list_dev/stock/')){
      if(window.failStock)throw new Error('No se ha podido guardar el stock');
      if(msg.type.endsWith('/save')){
        const item=window.stockItems.find(item=>item.id===msg.item_id);
        if(item?.revision!==msg.revision)throw new Error('El stock ha cambiado. Cierra y vuelve a abrir la ficha para actualizarla.');
        if(msg.config.quantity>item.quantity||msg.config.unit!==item.unit)item.full_quantity=msg.config.quantity;
        Object.assign(item,structuredClone(msg.config),{configured:true,config_revision:(item.config_revision??0)+1,revision:item.revision+1});
        window.emitStock();return structuredClone(item);
      }
      if(msg.type.endsWith('/remove')){
        const item=window.stockItems.find(item=>item.id===msg.item_id);
        if(item?.revision!==msg.revision)throw new Error('El stock del producto ha cambiado');
        window.stockItems=window.stockItems.filter(item=>item.id!==msg.item_id);window.emitStock();return null;
      }
      let item=msg.item_id?window.stockItems.find(item=>item.id===msg.item_id):window.stockItems.find(item=>normalizeName(item.name)===normalizeName(msg.name));
      if(!item){const product=window.catalogProducts.find(product=>normalizeName(product.name)===normalizeName(msg.name));item={id:crypto.randomUUID(),name:product?.name??msg.name,catalog_product_id:product?.id??'',quantity:0,revision:0};window.stockItems.push(item);}
      item.quantity=Math.max(0,item.quantity+(msg.delta??1));if((msg.delta??1)>0)item.full_quantity=item.quantity;item.revision++;window.emitStock();return structuredClone(item);
    }
    // Legacy scenarios intentionally exercise preserved store panels; the shipping-policy scenario below restricts this list.
    if(msg.type==='improved_shopping_list_dev/settings/get')return settingsSnapshot();
    if(msg.type==='improved_shopping_list_dev/settings/notifications'){
      if(window.failSettings)throw new Error('No se han podido guardar las notificaciones');
      for(const rule of Object.values(msg.notifications))if(rule.enabled&&!rule.targets.length)throw new Error('Selecciona al menos un dispositivo');
      window.listSettings.notifications=structuredClone(msg.notifications);window.emitSettings();return structuredClone(window.listSettings);
    }
    if(msg.type==='improved_shopping_list_dev/settings/personalization'){
      if(window.failSettings)throw new Error('No se ha podido guardar la personalización');
      window.listSettings.appearance=structuredClone(msg.appearance);window.emitSettings();return structuredClone(window.listSettings);
    }
    if(msg.type==='improved_shopping_list_dev/settings/store_products'){
      (window.storeProductCalls??=[]).push(msg);
      if(!msg.force&&window.holdAutomaticStoreRefresh)await new Promise(resolve=>window.finishAutomaticStoreRefresh=resolve);
      if(msg.force&&window.holdStoreRefresh)await new Promise(resolve=>window.finishStoreRefresh=resolve);
      return {warehouse:'mad3',enabled:true,products:[{name:'Tomate',ean:'8430543025611',store_name:'Tomate rallado',store_product_id:'69938',price:msg.force?1.55:1.45,reference_price:5,reference_unit:'kg',checked_at:1800000000}],error:window.failStoreProducts?'Mercadona ha rechazado la consulta (HTTP 403)':'',automatic_refresh_blocked:!!window.failStoreProducts,remaining:window.failStoreProducts?20:0,processed:0,total:20,retry_at:window.failStoreProducts?Date.now()/1000+900:0};
    }
    if(msg.type==='improved_shopping_list_dev/settings/mercadona_location'){
      if(window.failMercadonaLocation)throw new Error('No se ha podido confirmar la zona');
      window.listSettings.stores??={};
      window.listSettings.stores.mercadona={...window.listSettings.stores.mercadona,postal_code:msg.postal_code||'28024',warehouse:msg.postal_code?'test-shop':'mad1'};
      window.emitSettings();return structuredClone(window.listSettings);
    }
    if(msg.type==='improved_shopping_list_dev/settings/store_enabled'){
      if(window.failSettings)throw new Error('No se ha podido guardar la tienda');
      (window.storePostalCalls??=[]).push(structuredClone(msg));
      const defaults={mercadona:{postal_code:'28024',warehouse:'mad1'},carrefour:{postal_code:'28024',sale_point:'005704'},alcampo:{postal_code:'28024',region_id:'deb03a69-3104-4451-9ffa-3a55dc156d9f'},consum:{postal_code:'46409',area_id:'301D',zone:'301'},lasirena:{postal_code:'28024',area_id:'lasirena259'},eroski:{postal_code:'48001',area_id:'f7e80707-fd7a-437c-b451-698301f2cf77',zone:'244'},dia:{postal_code:'28024',area_id:'28024',zone:'28024'}};
      window.listSettings.stores={...window.listSettings.stores,[msg.store]:{enabled:msg.enabled,...defaults[msg.store]}};
      if(!window.listSettings.stores?.[window.listSettings.favorite_store]?.enabled)window.listSettings.favorite_store=Object.keys(window.listSettings.stores).find(key=>window.listSettings.stores[key].enabled)||'';
      window.listSettingsPush?.(structuredClone(window.listSettings));
      return structuredClone(window.listSettings);
    }
    if(msg.type==='improved_shopping_list_dev/settings/resolve_store'){
      if(msg.postal_code==='28024'&&msg.store==='consum')throw new Error('Consum no ofrece entrega para este código postal.');
      return {postal_code:msg.postal_code,areas:msg.store==='dia'?[{id:msg.postal_code,zone:msg.postal_code,name:'Código postal '+msg.postal_code}]:msg.store==='eroski'?[{id:'f7e80707-fd7a-437c-b451-698301f2cf77',zone:'244',name:'BIZKAIA - Eroski Deusto'}]:msg.store==='consum'?[{id:'301D',name:'Centro 301 · Cullera',zone:'301'}]:[{id:'lasirena102',name:'Centro 102'},{id:'lasirena259',name:'Centro 259'}]};
    }
    if(msg.type==='improved_shopping_list_dev/settings/store'){
      if(window.failSettings)throw new Error('Mercadona no está disponible');
      if(['consum','lasirena','eroski','dia'].includes(msg.store)){
        const previous=window.listSettings.stores?.[msg.store]??{};
        window.listSettings.stores={...window.listSettings.stores,[msg.store]:{...previous,enabled:msg.enabled,...(msg.verify?{postal_code:msg.postal_code,area_id:msg.area_id,area_name:msg.area_id,zone:msg.store==='dia'?msg.postal_code:msg.store==='consum'?'301':msg.store==='eroski'?'244':'',checked_at:12345}:{})}};
        const active=Object.keys(window.listSettings.stores).filter(key=>window.listSettings.stores[key].enabled);
        if(!active.includes(window.listSettings.favorite_store))window.listSettings.favorite_store=active[0]??'';
        window.emitSettings();return structuredClone(window.listSettings);
      }
      if(msg.store==='carrefour'||msg.store==='alcampo'){
        if(msg.store==='carrefour'&&msg.sale_point!==undefined&&!/^[0-9]{6}$/.test(msg.sale_point))throw new Error('El centro de Carrefour debe contener seis dígitos.');
        window.listSettings.stores={...window.listSettings.stores,[msg.store]:{...window.listSettings.stores?.[msg.store],enabled:msg.enabled,...(msg.store!=='carrefour'?{region_id:msg.region_id}: {sale_point:msg.sale_point??window.listSettings.stores?.carrefour?.sale_point??'005290'})}};
        const active=Object.keys(window.listSettings.stores).filter(key=>window.listSettings.stores[key].enabled);
        if(!active.includes(window.listSettings.favorite_store))window.listSettings.favorite_store=active[0]??'';
        window.emitSettings();return structuredClone(window.listSettings);
      }
      const previous=window.listSettings.stores?.mercadona??{};
      window.listSettings.stores={...window.listSettings.stores,mercadona:msg.enabled||msg.verify?{enabled:msg.enabled,postal_code:msg.postal_code||'28001',warehouse:'mad3',checked_at:12345}:{...previous,enabled:false}};
      window.listSettings.favorite_store=msg.enabled?'mercadona':'';
      window.emitSettings();return structuredClone(window.listSettings);
    }
    if(msg.type==='improved_shopping_list_dev/settings/favorite_store'){
      window.listSettings.favorite_store=msg.store;window.emitSettings();return structuredClone(window.listSettings);
    }
    if(msg.type==='improved_shopping_list_dev/settings/price_schedule'){
      window.listSettings.price_update_time=msg.time;window.listSettings.price_updates_enabled=msg.enabled;window.listSettings.price_update_days=msg.days;window.emitSettings();return structuredClone(window.listSettings);
    }
    if(msg.type==='improved_shopping_list_dev/settings/refresh_all_prices'){
      window.calls.push(structuredClone(msg));
      if(window.delayManualRefresh)await new Promise(resolve=>{window.releaseManualRefresh=resolve;});
      if(window.failManualPriceRefresh)throw new Error('La tienda ha indicado una pausa.');
      if(window.manualResumeProgress)return {resumed:true,queued:5,errors:[],progress:structuredClone(window.manualResumeProgress)};
      return {queued:4,errors:window.manualPriceErrors??[]};
    }
    if(msg.type==='improved_shopping_list_dev/catalog/store_prices'){
      (window.priceStoreRequests??=[]).push(msg.store??'');
      const products=window.storePriceFixture??((msg.codes??[]).includes('8431876279146')?[{store:'carrefour',store_name:'Alcaparras Carrefour',ean:'8431876279146',price:'1.35',currency:'EUR',url:'https://www.awin1.com/pclick.php?p=123&a=1535625&m=25399',checked_at:1792490400}]:[]);
      return {nightly:true,products:msg.store?products.filter(p=>p.store===msg.store):products,enabled:!!window.listSettings.stores?.[msg.store]?.enabled,warehouse:msg.store==='mercadona'?(window.listSettings.stores?.mercadona?.warehouse??''):'',update_time:window.listSettings.price_update_time??'01:00'};
    }
    if(msg.type==='improved_shopping_list_dev/settings/carrefour_products')return {
      enabled:!!window.listSettings.stores?.carrefour?.enabled,version:'published',generated_at:'2026-10-20T12:00:00+00:00',error:'',stale:false,
      products:[{ean:'8431876279146',name:'Alcaparras Carrefour',price:'1.35',currency:'EUR',affiliate_url:'https://www.awin1.com/pclick.php?p=123&a=1535625&m=25399'}]
    };
    if(msg.type==='improved_shopping_list_dev/settings/gateway_save'){
      if(window.failSettings)throw new Error('No se pudo guardar la pasarela');
      window.listSettings.gateway_lists=(window.listSettings.gateway_lists??[]).filter(item=>item.entity_id!==msg.entity_id);
      window.listSettings.gateway_lists.push({entity_id:msg.entity_id,target_entity:msg.target_entity,remove_after_transfer:msg.remove_after_transfer});
      window.listSettings.entities=window.listSettings.entities.filter(entity=>entity!==msg.entity_id);
      window.emitSettings();return structuredClone(window.listSettings);
    }
    if(msg.type==='improved_shopping_list_dev/settings/gateway_remove'){
      window.listSettings.gateway_lists=(window.listSettings.gateway_lists??[]).filter(item=>item.entity_id!==msg.entity_id);
      window.emitSettings();return structuredClone(window.listSettings);
    }
    if(msg.type==='improved_shopping_list_dev/settings/update'){
      if(window.failSettings)throw new Error('No se han podido guardar los ajustes');
      if(msg.action==='add'&&!window.listSettings.entities.includes(msg.entity_id))window.listSettings.entities.push(msg.entity_id);
      if(msg.action==='remove')window.listSettings.entities=window.listSettings.entities.filter(entity=>entity!==msg.entity_id);
      if(msg.action==='primary')window.listSettings.primary_entity=msg.entity_id;
      if(!window.listSettings.entities.includes(window.listSettings.primary_entity))window.listSettings.primary_entity=window.listSettings.entities[0]??'';
      window.emitSettings();return structuredClone(window.listSettings);
    }
    if(msg.type==='improved_shopping_list_dev/catalog/get')return snapshot();
    if(msg.type==='improved_shopping_list_dev/catalog/delete'){
      if(window.failDeleteProduct)throw new Error('No se ha podido eliminar el producto');
      const product=window.catalogProducts.find(item=>item.id===msg.product_id);
      if(!product||product.revision!==msg.revision)throw new Error('El producto ha cambiado');
      window.catalogProducts=window.catalogProducts.filter(item=>item.id!==msg.product_id);emitCatalog();return null;
    }
    if(msg.type==='improved_shopping_list_dev/catalog/suggestion'){
      if(window.failCatalog)throw new Error('No se ha podido guardar el cambio');
      if(msg.action==='dismiss'){
        window.dismissedSuggestions=[...new Set([...window.dismissedSuggestions,normalizeName(msg.name)])];emitCatalog();return {};
      }
      const existing=window.catalogProducts.find(product=>normalizeName(product.name)===normalizeName(msg.name));
      if(existing)return {product:existing};
      const product={name:msg.name,category:'',tags:[],brand:'',barcode:'',format:'',price:null,currency:'EUR',image_url:'',icon:'',notes:'',id:crypto.randomUUID(),revision:1};
      window.catalogProducts.push(product);emitCatalog();return {product};
    }
    if(msg.type==='improved_shopping_list_dev/catalog/category/save'){
      if(window.failCategory)throw new Error('No se ha podido guardar la categoría');
      const old=window.catalogCategories.find(category=>category.id===msg.category.id);
      const category={...msg.category,id:old?.id??crypto.randomUUID(),revision:(old?.revision??0)+1};
      if(old&&old.name!==category.name)window.catalogProducts=window.catalogProducts.map(product=>product.category===old.name?{...product,category:category.name,revision:product.revision+1}:product);
      window.catalogCategories=window.catalogCategories.filter(item=>item.id!==category.id);window.catalogCategories.push(category);
      emitCatalog();return {category};
    }
    if(msg.type==='improved_shopping_list_dev/catalog/category/delete'){
      const category=window.catalogCategories.find(item=>item.id===msg.category_id);
      window.catalogProducts=window.catalogProducts.map(product=>product.category===category.name?{...product,category:'',revision:product.revision+1}:product);
      window.catalogCategories=window.catalogCategories.filter(item=>item.id!==category.id);emitCatalog();return {};
    }
    if(msg.type==='improved_shopping_list_dev/catalog/recipe/save'){
      if(window.failCatalog)throw new Error('No se ha podido guardar la receta');
      const previous=window.catalogRecipes.find(recipe=>recipe.id===msg.recipe.id);
      const recipe={...msg.recipe,id:previous?.id??crypto.randomUUID(),revision:(previous?.revision??0)+1,season_months:previous?.season_months??[]};
      window.catalogRecipes=window.catalogRecipes.filter(item=>item.id!==recipe.id);window.catalogRecipes.push(recipe);emitCatalog();return {recipe};
    }
    if(msg.type==='improved_shopping_list_dev/catalog/recipe/delete'){
      window.catalogRecipes=window.catalogRecipes.filter(recipe=>recipe.id!==msg.recipe_id);
      for(const group of window.recommendationCategories)group.recipe_ids=(group.recipe_ids??[]).filter(id=>id!==msg.recipe_id);
      emitCatalog();return {};
    }
    if(msg.type==='improved_shopping_list_dev/catalog/recipe/season_months'){
      const recipe=window.catalogRecipes.find(recipe=>recipe.id===msg.recipe_id),months=new Set(recipe.season_months??[]);
      for(const month of msg.months)msg.enabled?months.add(month):months.delete(month);
      recipe.season_months=[...months];recipe.revision++;emitCatalog();return {recipe};
    }
    if(msg.type==='improved_shopping_list_dev/catalog/recipe/add'){
      const recipe=window.catalogRecipes.find(recipe=>recipe.id===msg.recipe_id);const applied=[];
      for(const ingredient of recipe.ingredients){
        const product=window.catalogProducts.find(product=>product.id===ingredient.product_id);
        let item=data[msg.entity_id].find(item=>item.summary===product.name&&item.status==='needs_action');
        const current=item?window.quantityEntries[msg.entity_id]?.[item.uid]?.quantity??product.unit_quantity??1:0;
        if(!item){await hass.callService('todo','add_item',{entity_id:msg.entity_id,item:product.name});item=data[msg.entity_id].find(item=>item.summary===product.name&&item.status==='needs_action');}
        (window.quantityEntries[msg.entity_id]??={})[item.uid]={quantity:current+ingredient.quantity,unit:ingredient.unit,step:product.quantity_step??1};applied.push({product_id:product.id});
      }
      window.emitQuantities();return {applied,error:''};
    }
    if(msg.type==='improved_shopping_list_dev/catalog/recommendation_category/save'){
      if(window.failCatalog)throw new Error('No se ha podido guardar la categoría');
      const previous=window.recommendationCategories.find(group=>group.id===msg.category.id);
      const category={...msg.category,id:previous?.id??crypto.randomUUID(),revision:(previous?.revision??0)+1};
      window.recommendationCategories=window.recommendationCategories.filter(group=>group.id!==category.id);window.recommendationCategories.push(category);
      emitCatalog();return {category};
    }
    if(msg.type==='improved_shopping_list_dev/catalog/recommendation_category/delete'){
      window.recommendationCategories=window.recommendationCategories.filter(group=>group.id!==msg.category_id);emitCatalog();return {};
    }
    if(msg.type==='improved_shopping_list_dev/catalog/season_months'){
      if(window.failCatalog)throw new Error('No se ha podido guardar la temporada');
      const product=window.catalogProducts.find(product=>product.id===msg.product_id);
      if(!product)throw new Error('El producto ya no existe');
      const months=new Set(product.season_months??[]);
      for(const month of msg.months)msg.enabled?months.add(month):months.delete(month);
      product.season_months=[...months].sort((a,b)=>a-b);product.revision++;
      emitCatalog();return {product:structuredClone(product)};
    }
    if(msg.type==='improved_shopping_list_dev/catalog/save'){
      if(window.failCatalog)throw new Error('No se ha podido guardar el catálogo');
      const old=window.catalogProducts.find(product=>product.id===msg.product.id);
      const product={...msg.product,season_months:old?.season_months??[],id:old?.id??crypto.randomUUID(),revision:(old?.revision??0)+1,price_updated_at:new Date().toISOString()};
      if(product.preferred_reference&&typeof product.preferred_reference==='object')product.preferred_reference=product.preferred_reference.id;
      if(msg.replenishment){
        window.lastReplenishment=structuredClone(msg.replenishment);
        const current=window.stockItems.find(item=>item.catalog_product_id===product.id),config=msg.replenishment.config;
        if(current||config.mode!=='manual'){
          const item={...current,...config,id:current?.id??'stock-'+product.id,catalog_product_id:product.id,name:product.name,quantity:current?.quantity??0,config_revision:(current?.config_revision??0)+1,revision:(current?.revision??0)+1};
          window.stockItems=window.stockItems.filter(row=>row.id!==item.id);window.stockItems.push(item);
        }
        product.recurrence={enabled:config.mode==='perishable',days:config.days};window.emitStock();
      }
      product.name_en=product.name==='Leche'?'Milk':'';
      delete product.brand;delete product.format;
      window.catalogProducts=window.catalogProducts.filter(item=>item.id!==product.id);window.catalogProducts.push(product);
      emitCatalog();
      return {product};
    }
    return {items:structuredClone(data[msg.entity_id]??[])};
  },
  callService:async(domain,service,args)=>{
    if(window.fail)throw new Error('Proveedor sin conexión');
    window.calls.push({domain,service,...args});
    if(service==='remove_completed_items'){if(window.delayClear)await new Promise(resolve=>{window.releaseClear=resolve;});data[args.entity_id]=data[args.entity_id].filter(item=>item.status!=='completed');}
    if(service==='add_item')data[args.entity_id].push({uid:crypto.randomUUID(),summary:args.item,status:'needs_action'});
    if(service==='update_item'){const item=data[args.entity_id].find(item=>item.uid===args.item);if(!item)throw new Error('Item missing');if('status' in args)item.status=args.status;if('rename' in args)item.summary=args.rename;if('description' in args)item.description=args.description;}
    window.emit(args.entity_id);
  }
};
window.emit=(entityId)=>{
  for(const listener of listeners.keys()) if(listener.entityId===entityId)listener.callback({items:structuredClone(data[entityId])});
};
window.listData=data;
window.rename=()=>{data['todo.bring'][0].summary='Cacao puro';window.emit('todo.bring');};
window.makeUnavailable=()=>{panel.hass={...hass,states:{...hass.states,'todo.bring':{...hass.states['todo.bring'],state:'unavailable'}}};};
window.listenerCount=()=>listeners.size;
window.logListenerCount=()=>[...listeners.keys()].filter(listener=>listener.logs).length;
panel.hass=hass;panel.panel={config:{default_entity:'todo.bring'}};panel.narrow=innerWidth<600;
document.body.append(panel);
window.testPanel=panel;
window.menuOpened=false;panel.addEventListener('hass-toggle-menu',()=>window.menuOpened=true);
</script></body></html>`;

async function selectList(page, entityId) {
  await page.getByRole("button", { name: "Seleccionar lista", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Seleccionar lista", exact: true });
  await dialog.locator(`[data-entity-id="${entityId}"]`).click();
  await dialog.waitFor({ state: "hidden" });
}

async function openAlternative(group){
  if(!await group.evaluate(node=>node.open))await group.locator(':scope > summary').click();
}
async function openStoreOption(option){
  await openAlternative(option.locator('..'));
  if(!await option.evaluate(node=>node.open))await option.getByRole('button',{name:/^Editar alternativa de /}).click();
}

async function editCatalogProduct(catalog, name) {
  if (!await catalog.locator("#catalog-grid").evaluate(node=>node.classList.contains("rows"))) {
    await catalog.getByRole("button",{name:"Cambiar a vista de filas",exact:true}).click();
  }
  await catalog.getByRole("button",{name,exact:true}).click();
}

async function captureProductCode(page, form, kind, code, expected = code) {
  await page.evaluate(kind=>{
    if(!window.readerFixture.readers.some(reader=>reader.kind===kind&&reader.enabled)){
      window.readerFixture.readers.push({id:'capture-'+kind,name:'Captura '+kind,kind,enabled:true,default_action:'none'});
      window.emitReaders();
    }
  },kind);
  await form.getByRole('button',{name:'Reposición',exact:true}).click();
  await form.locator('#product-automation details').evaluateAll(blocks=>blocks.forEach(block=>block.open=true));
  const group=form.locator('#product-'+kind+'-codes');
  await group.getByRole('button',{name:'Escanear',exact:true}).click();
  await page.waitForFunction(()=>window.captureListeners?.size>0);
  await page.evaluate(({kind,code})=>{
    for(const [readerId,callback] of window.captureListeners){
      const reader=window.readerFixture.readers.find(reader=>reader.id===readerId);
      if(reader.kind===kind)callback({status:'scanned',kind,reader_id:readerId,code});
    }
  },{kind,code});
  await group.getByText(expected,{exact:true}).waitFor();
  await group.getByRole('button',{name:'Detener',exact:true}).click();
}

async function expandCatalogGroups(catalog){
 for(const group of await catalog.locator('#catalog-grid > .category-group').all()){
  if(!await group.evaluate(el=>el.open))await group.locator(':scope > summary').click();
  await group.locator('.product').first().waitFor();
 }
}

async function checkReceiptStockRefresh(browser,url,errors){
 const context=await browser.newContext();await context.addInitScript(()=>{
  localStorage.setItem('catalog-fixture',JSON.stringify([{id:'pavo',name:'Pavo',tags:[],barcodes:[],commercial_references:[]}]));
 });
 const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
 await page.evaluate(()=>{window.stockItems=[{id:'pantry-pavo',catalog_product_id:'pavo',name:'Pavo',quantity:1,unit:'g',revision:1,mode:'manual',refill_quantity:2}];window.emitStock();});
 await page.getByRole('button',{name:'Stock',exact:true}).click();await page.locator('#stock-items .stock-amount').filter({hasText:'1 g'}).waitFor();
 await page.getByRole('button',{name:'Analítica',exact:true}).click();const purchases=page.locator('isl-dev-purchases');await page.waitForFunction(()=>document.querySelector('improved-shopping-list-dev-panel')?.shadowRoot.querySelector('isl-dev-purchases')?._session?.loaded);
 await purchases.evaluate(el=>{
  const receipt={id:'stock-refresh-ticket',store:'carrefour',store_name:'Carrefour',currency:'EUR',purchased_at:new Date().toISOString(),total:2,lines:[{id:'line',description:'PAVO',count:1,unit_price:2,amount:2,product_id:'pavo',matched:true}]};
  window.receiptDraft=structuredClone(receipt);el.openPreview({token:'stock-refresh-ticket',receipt,products:[{id:'pavo',name:'Pavo',unit:'g',refill_quantity:2,stock_id:'pantry-pavo',commercial_references:[]}],purchases:[]});
  Object.assign(el._edits[0],{product_id:'pavo',replenish:true,quantity:2,unit:'g'});
  const hass=el._hass,original=hass.callWS;window.historyGate=new Promise(resolve=>window.releaseHistory=resolve);hass.callWS=async message=>{if(message.type==='improved_shopping_list_dev/receipts/get'){window.waitingHistory=true;await window.historyGate;}return original(message);};
  void el._prepareListReview().then(()=>el._confirm(false));
 });
 await page.waitForFunction(()=>window.waitingHistory&&window.stockItems[0].quantity===3);
 await page.waitForFunction(()=>window.testPanel._stock.items[0]?.quantity===3);
 await page.getByRole('button',{name:'Stock',exact:true}).click();await page.locator('#stock-items .stock-amount').filter({hasText:'3 g'}).waitFor();
 await page.evaluate(()=>window.releaseHistory());await context.close();
}

async function checkResponsiveListCatalog(browser,url,errors){
 const context=await browser.newContext({viewport:{width:1280,height:960}});await context.addInitScript(()=>{
  localStorage.setItem('catalog-fixture',JSON.stringify(Array.from({length:300},(_,i)=>({id:'perf-'+i,name:i===0?'Cacao':'Producto '+i,category:'Grupo '+i%3,icon:'mdi:shopping',tags:[],barcodes:[],commercial_references:[]}))));
  localStorage.setItem('category-fixture',JSON.stringify(Array.from({length:3},(_,i)=>({id:'group-'+i,name:'Grupo '+i,color:'#267052',icon:'mdi:label'}))));
 });
 const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);const cacao=page.locator('#pending').getByRole('button',{name:'Marcar como comprado: Cacao',exact:true});await cacao.waitFor();
 await page.evaluate(()=>{const hass=window.testPanel._hass,original=hass.callService;window.completionGate=new Promise(resolve=>window.releaseCompletion=resolve);hass.callService=async(...args)=>{if(args[1]==='update_item'){await window.completionGate;throw new Error('Proveedor rechazado');}return original(...args);};});
 await cacao.click();await page.locator('#completed button[data-uid="cacao-1"]').waitFor({state:'attached'});
 await page.evaluate(()=>window.releaseCompletion());await cacao.waitFor();await page.getByRole('alert').filter({hasText:'Proveedor rechazado'}).waitFor();
 await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');await catalog.locator('#catalog-grid').waitFor({state:'attached'});await catalog.locator('#catalog-grid .product').nth(299).waitFor();
 const built=await catalog.evaluate(async el=>{const original=el._productCard;let count=0;el._productCard=function(...args){count++;return original.apply(this,args);};el.canAdd=!el._canAdd;el.canComplete=!el._canComplete;el.pendingItems=[{summary:'Producto 1'}];el.listItems=[{uid:'new',summary:'Producto 1',status:'needs_action'}];el.quantityData={entries:{},loaded:true};await Promise.resolve();el._productCard=original;return count;});assert.equal(built,300);
 const grouped=await catalog.evaluate(async el=>{el._productOrder='categories';el._groupBy='category';el._renderProducts();await Promise.resolve();return {groups:el.shadowRoot.querySelectorAll('.category-group').length,cards:el.shadowRoot.querySelectorAll('#catalog-grid .product').length};});assert.deepEqual(grouped,{groups:3,cards:0});
 const first=catalog.locator('.category-group').first();await first.locator('summary').click();await first.locator('.product').nth(99).waitFor();assert.equal(await catalog.locator('#catalog-grid .product').count(),100);
 await context.close();
}

async function checkListRowsNoNutrition(browser,url,errors) {
  const context=await browser.newContext();await context.addInitScript(()=>{
    localStorage.setItem('isl-dev-list-layout','rows');
    localStorage.setItem('catalog-fixture',JSON.stringify(['Cacao','Arroz'].map((name,index)=>({id:'nutrition-'+index,name,barcode:'3017620422003',barcodes:['3017620422003'],commercial_references:[{store:'carrefour',ean:'3017620422003',active:true,nutriscore:{grade:'b'}}]}))));
  });
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.locator('#pending').getByText('Cacao',{exact:true}).waitFor();await page.waitForFunction(()=>window.testPanel._catalogProducts.size===2);
  assert.equal(await page.locator('#toggle-list-layout').getAttribute('aria-label'),'Cambiar a vista de cuadrícula');
  assert.equal(await page.locator('#pending .row-nutriscore,#completed .row-nutriscore').count(),0);
  assert.equal(await page.evaluate(()=>window.nutriCalls?.length??0),0);
  await context.close();
}

async function checkCompactSettings(browser,url,errors) {
  const context=await browser.newContext({viewport:{width:1280,height:960}}),page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url);await page.getByRole('button',{name:'Ajustes',exact:true}).click();const settings=page.locator('isl-dev-settings');
  await settings.getByRole('button',{name:'General',exact:true}).waitFor();
  assert.deepEqual(await settings.locator('.settings-tabs button').allTextContents(),['General','Tiendas','Información']);
  for(const id of ['lists','gateways','appearance','notifications']){
    const section=settings.locator('#settings-'+id),summary=section.locator(':scope>.settings-disclosure>summary');
    assert.equal(await summary.count(),1);await summary.click();assert.equal(await section.locator(':scope>.settings-disclosure').evaluate(el=>el.open),false);
    await summary.click();assert.equal(await section.locator(':scope>.settings-disclosure').evaluate(el=>el.open),true);
  }
  await settings.locator('#desktop-columns').selectOption('4');await settings.locator('#settings-appearance>.settings-disclosure>summary').click();await settings.locator('#settings-appearance>.settings-disclosure>summary').click();assert.equal(await settings.locator('#desktop-columns').inputValue(),'4');
  for(const view of ['General','Tiendas','Información']){
    await settings.getByRole('button',{name:view,exact:true}).click();
    for(const width of [1280,390,320]){await page.setViewportSize({width,height:960});assert.ok(await settings.evaluate(el=>el.scrollWidth<=el.clientWidth+1));await page.screenshot({path:'test-results/compact-settings-'+view+'-'+width+'.png',fullPage:true});}
  }
  await settings.getByRole('button',{name:'Información',exact:true}).click();const community=settings.locator('#settings-community>.settings-disclosure');await community.locator('summary').click();assert.equal(await settings.getByRole('button',{name:'Exportar mi catálogo',exact:true}).isVisible(),false);assert.equal(await settings.locator('isl-dev-logs').isVisible(),true);await community.locator('summary').click();assert.equal(await settings.getByRole('button',{name:'Exportar mi catálogo',exact:true}).isVisible(),true);
  await context.close();
}

async function checkGeneralNotifications(browser,url,errors) {
    const notificationContext=await browser.newContext({viewport:{width:1280,height:960}});
    const notificationPage=await notificationContext.newPage();notificationPage.on('pageerror',error=>errors.push(error.message));
    await notificationPage.goto(url);await notificationPage.getByRole('button',{name:'Ajustes',exact:true}).click();
    const notificationSettings=notificationPage.locator('isl-dev-settings');
    await notificationSettings.getByRole('button',{name:'General',exact:true}).click();
    const notifications=notificationSettings.locator('isl-dev-notification-settings'),listRule=notifications.locator('[data-rule=shopping_list]'),stockRule=notifications.locator('[data-rule=low_stock]');
    assert.equal(await notificationSettings.locator('#settings-view-notifications').count(),0);
    assert.equal(await notifications.locator('.rule').count(),2);
    assert.ok(await notificationSettings.evaluate(el=>el.shadowRoot.querySelector('#settings-appearance').compareDocumentPosition(el.shadowRoot.querySelector('#settings-notifications')) & Node.DOCUMENT_POSITION_FOLLOWING));
    assert.ok(await notifications.locator('.destinations').first().evaluate(el=>el.getBoundingClientRect().height<=112));
    await notificationSettings.getByRole('button',{name:'Tiendas',exact:true}).click();
    assert.equal(await notifications.isVisible(),false);
    await notificationSettings.getByRole('button',{name:'General',exact:true}).click();
    assert.equal(await notifications.isVisible(),true);
    await listRule.getByRole('checkbox',{name:'Activar aviso de Lista de la compra',exact:true}).check();
    await listRule.getByLabel('Límite de productos de Lista de la compra',{exact:true}).fill('5');
    await listRule.locator('input[value="service:notify.mobile_app_one"]').check();await listRule.locator('input[value="service:notify.mobile_app_two"]').check();
    await listRule.getByLabel('Título',{exact:true}).fill('Compra: {lista}');await listRule.getByLabel('Mensaje',{exact:true}).fill('{cantidad} productos: {productos}');
    await stockRule.getByRole('checkbox',{name:'Activar aviso de Stock bajo',exact:true}).check();await stockRule.getByLabel('Límite de productos de Stock bajo',{exact:true}).fill('0');
    await stockRule.locator('input[value="entity:notify.kitchen"]').check();
    assert.equal(await notifications.locator('[data-rule=catalog_new]').count(),0);
    assert.equal(await notifications.locator('input[value="service:notify.notify"]').count(),0);
    await notifications.getByRole('button',{name:'Guardar notificaciones',exact:true}).click();
    await notificationPage.waitForFunction(()=>window.listSettings.notifications?.shopping_list?.threshold===5);
    assert.deepEqual(await notificationPage.evaluate(()=>window.listSettings.notifications.shopping_list.targets),['service:notify.mobile_app_two','service:notify.mobile_app_one']);
    assert.deepEqual(await notificationPage.evaluate(()=>window.listSettings.notifications.low_stock.targets),['entity:notify.kitchen']);
    assert.equal(await notificationPage.evaluate(()=>window.listSettings.notifications.catalog_new.enabled),false);
    await notificationPage.reload();await notificationPage.getByRole('button',{name:'Ajustes',exact:true}).click();await notificationSettings.getByRole('button',{name:'General',exact:true}).click();
    assert.equal(await listRule.getByLabel('Título',{exact:true}).inputValue(),'Compra: {lista}');assert.equal(await listRule.getByLabel('Límite de productos de Lista de la compra',{exact:true}).inputValue(),'5');
    assert.equal(await listRule.locator('input[value="service:notify.mobile_app_one"]').isChecked(),true);
    await notificationPage.evaluate(()=>{window.failSettings=true;});await listRule.getByLabel('Mensaje',{exact:true}).fill('Nuevo mensaje');
    await notifications.getByRole('button',{name:'Guardar notificaciones',exact:true}).click();await notifications.getByRole('alert').filter({hasText:'No se han podido guardar'}).waitFor();
    assert.equal(await listRule.getByLabel('Mensaje',{exact:true}).inputValue(),'Nuevo mensaje');
    await notificationPage.evaluate(()=>{window.failSettings=false;});await notifications.getByRole('button',{name:'Guardar notificaciones',exact:true}).click();
    await notificationPage.waitForFunction(()=>window.listSettings.notifications.shopping_list.message==='Nuevo mensaje');
    for(const width of [390,320]){await notificationPage.setViewportSize({width,height:844});assert.ok(await notifications.evaluate(node=>node.scrollWidth<=node.clientWidth+1));assert.equal(await notificationSettings.locator('.settings-tabs .tab-label:visible').count(),1);await notificationPage.screenshot({path:'test-results/notifications-'+width+'.png',fullPage:true});}
    assert.equal(await notificationPage.evaluate(()=>window.calls.some(call=>call.domain==='notify')),false);
    await notificationPage.evaluate(()=>{window.testPanel.hass={...window.testPanel._hass,user:{is_admin:false}};});
    assert.equal(await notifications.getByRole('button',{name:'Guardar notificaciones',exact:true}).isDisabled(),true);
    await notificationContext.close();
}

async function checkUniversalPurchaseSettings(browser,url,errors) {
  // Universal purchase setup separates accounts, physical shops and shoppers.
  const universalContext=await browser.newContext({viewport:{width:390,height:844}});
  await universalContext.route('https://tile.openstreetmap.org/**',route=>route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a20kAAAAASUVORK5CYII=','base64')}));
  await universalContext.route('**/local/ana.png',route=>route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a20kAAAAASUVORK5CYII=','base64')}));
  await universalContext.addInitScript(()=>{
    // Localhost is secure in Chromium; emulate HA's common plain-HTTP context.
    Object.defineProperty(Crypto.prototype,'randomUUID',{value:undefined,configurable:true});
    if(!localStorage.getItem('settings-fixture'))localStorage.setItem('settings-fixture',JSON.stringify({entities:['todo.bring'],primary_entity:'todo.bring',available_stores:['carrefour'],purchase_detection:{enabled:true,threshold:5,zone_assignment:false,minimum_minutes:5,persons:['person.one'],store_zones:{},shops:[]}}));
    localStorage.setItem('receipt-fixture',JSON.stringify([{id:'shop-buy',store:'shop:fruit',store_name:'Frutería',shop_id:'fruit',shop_name:'Frutería',shop_color:'#267052',shoppers:['person.one'],purchased_at:new Date().toISOString(),total:5,article_count:2,lines:[],summary_only:true},{id:'other-buy',store:'carrefour',store_name:'Carrefour',purchased_at:new Date().toISOString(),total:10,article_count:1,lines:[],summary_only:true}]));
  });
  const universalPage=await universalContext.newPage();universalPage.on('pageerror',error=>errors.push(error.message));
  await universalPage.goto(url);await universalPage.getByRole('button',{name:'Ajustes',exact:true}).click();
  await universalPage.locator('isl-dev-settings').getByRole('button',{name:'Tiendas',exact:true}).click();
  const universalSettings=universalPage.locator('isl-dev-settings');
  await universalSettings.getByRole('heading',{name:'Cuentas',exact:true}).waitFor();
  await universalSettings.getByRole('heading',{name:'Usuarios',exact:true}).waitFor();
  const places=universalSettings.locator('isl-dev-shopping-places');
  const addShop=places.getByRole('button',{name:'Añadir tienda',exact:true});
  const addShopBox=await addShop.boundingBox();assert.ok(Math.abs(addShopBox.width-addShopBox.height)<1);
  await addShop.click();
  const shopEditor=places.locator('dialog');await shopEditor.getByLabel('Nombre',{exact:true}).fill('Frutería');
  await shopEditor.getByRole('button',{name:'Guardar tienda',exact:true}).click();
  await universalPage.waitForFunction(()=>window.listSettings.purchase_detection.shops.length===1);
  await shopEditor.waitFor({state:'hidden'});await places.getByRole('button',{name:'Editar tienda Frutería',exact:true}).click();
  assert.equal(await shopEditor.getByLabel('Cuenta vinculada',{exact:true}).inputValue(),'');
  assert.ok(await shopEditor.evaluate(dialog=>dialog.querySelector('#account').getBoundingClientRect().top<dialog.querySelector('#name').getBoundingClientRect().top));
  await shopEditor.getByLabel('Cuenta vinculada',{exact:true}).selectOption('carrefour');
  assert.equal(await shopEditor.getByLabel('Nombre',{exact:true}).inputValue(),'Carrefour');
  assert.match(await shopEditor.getByLabel('Imagen',{exact:true}).inputValue(),/carrefour-logo/);
  assert.equal(await shopEditor.getByLabel('Color',{exact:true}).inputValue(),'#2388dc');
  await shopEditor.getByLabel('Cuenta vinculada',{exact:true}).selectOption('lidl');
  assert.equal(await shopEditor.getByLabel('Nombre',{exact:true}).inputValue(),'Lidl');
  assert.equal(await shopEditor.getByLabel('Imagen',{exact:true}).inputValue(),'https://logos-world.net/wp-content/uploads/2020/12/Lidl-Emblem.png');
  assert.equal(await shopEditor.getByLabel('Color',{exact:true}).inputValue(),'#ffcc00');
  await shopEditor.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
  await universalPage.evaluate(()=>{const panel=window.testPanel;panel.hass={...panel._hass,states:{...panel._hass.states,'zone.shop_one':{entity_id:'zone.shop_one',state:'0',attributes:{friendly_name:'Sucursal uno',latitude:40.41,longitude:-3.7,radius:100}},'zone.shop_two':{entity_id:'zone.shop_two',state:'0',attributes:{friendly_name:'Sucursal dos',latitude:40.42,longitude:-3.71,radius:150}}}};});
  await places.getByRole('button',{name:'Editar tienda Frutería',exact:true}).click();
  assert.equal(await shopEditor.getByLabel('Nombre',{exact:true}).inputValue(),'Frutería');
  assert.equal(await shopEditor.getByLabel('Cuenta vinculada',{exact:true}).inputValue(),'');
  await shopEditor.locator('#zones summary').click();
  await shopEditor.getByRole('checkbox',{name:'Sucursal uno',exact:true}).check();
  await shopEditor.getByRole('checkbox',{name:'Sucursal dos',exact:true}).check();
  assert.match(await shopEditor.locator('#zones-summary').textContent(),/Sucursal dos.*Sucursal uno/);
  await universalPage.evaluate(()=>window.emitSettings());
  assert.equal(await shopEditor.getByRole('checkbox',{name:'Sucursal dos',exact:true}).isChecked(),true);
  await universalPage.screenshot({path:'test-results/shop-zone-picker-mobile.png',fullPage:true});
  assert.ok(await shopEditor.evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth));
  await shopEditor.getByRole('button',{name:'Guardar tienda',exact:true}).click();
  await universalPage.waitForFunction(()=>window.listSettings.purchase_detection.shops[0].zones.length===2);
  await places.getByRole('button',{name:'Editar tienda Frutería',exact:true}).click();
  await shopEditor.locator('#zones summary').click();
  assert.equal(await shopEditor.getByRole('checkbox',{name:'Sucursal uno',exact:true}).isChecked(),true);
  await shopEditor.getByRole('checkbox',{name:'Sucursal dos',exact:true}).uncheck();
  await shopEditor.getByRole('button',{name:'Guardar tienda',exact:true}).click();
  await universalPage.waitForFunction(()=>window.listSettings.purchase_detection.shops[0].zones.length===1);
  assert.deepEqual(await universalPage.evaluate(()=>window.listSettings.purchase_detection.shops[0].zones),['zone.shop_one']);
  await places.getByRole('button',{name:'Editar tienda Frutería',exact:true}).click();
  await shopEditor.locator('isl-dev-zone-map').evaluate(async map=>{while(!map._map)await new Promise(resolve=>setTimeout(resolve,20));});
  assert.equal(await shopEditor.locator('isl-dev-zone-map').evaluate(map=>map._data.zones.length),1);
  await universalPage.evaluate(()=>{const hass=window.testPanel._hass,original=hass.callWS;window.zoneCreations=[];window.failZoneRegistry=true;
    hass.callWS=async message=>{
      if(message.type==='zone/create'){window.zoneCreations.push(message);return {...message,id:'created-zone-id'};}
      if(message.type==='config/entity_registry/list'){if(window.failZoneRegistry){window.failZoneRegistry=false;throw new Error('Registro temporalmente no disponible');}return [{platform:'zone',unique_id:'created-zone-id',entity_id:'zone.created_shop'}];}
      return original(message);
    };
  });
  await shopEditor.getByRole('button',{name:'Crear zona',exact:true}).click();
  assert.equal(await shopEditor.getByRole('button',{name:'Guardar tienda',exact:true}).isDisabled(),true);
  await shopEditor.getByLabel('Nombre de la zona',{exact:true}).fill('Nueva sucursal');
  await shopEditor.getByLabel('Radio (metros)',{exact:true}).fill('125');
  const zoneMap=shopEditor.locator('isl-dev-zone-map');
  const initialLatitude=await shopEditor.getByLabel('Latitud',{exact:true}).inputValue();
  await zoneMap.locator('.leaflet-container').click({position:{x:70,y:70}});
  assert.notEqual(await shopEditor.getByLabel('Latitud',{exact:true}).inputValue(),initialLatitude);
  assert.ok(Number.isFinite(Number(await shopEditor.getByLabel('Latitud',{exact:true}).inputValue())));
  await shopEditor.getByRole('button',{name:'Crear y seleccionar',exact:true}).click();
  await shopEditor.getByText('Registro temporalmente no disponible',{exact:true}).waitFor();
  await shopEditor.getByRole('button',{name:'Vincular zona creada',exact:true}).click();
  await shopEditor.locator('#zone-create').waitFor({state:'hidden'});
  assert.equal(await universalPage.evaluate(()=>window.zoneCreations.length),1);
  assert.equal(await zoneMap.evaluate(map=>map._data.zones.length),2);
  assert.equal(await zoneMap.evaluate(map=>map._layers.getLayers().length),4);
  assert.equal(await zoneMap.locator('.leaflet-control-attribution a[href="https://www.openstreetmap.org/copyright"]').count(),1);
  await shopEditor.locator('#zones summary').click();
  assert.equal(await shopEditor.getByRole('checkbox',{name:'Nueva sucursal',exact:true}).isChecked(),true);
  await universalPage.screenshot({path:'test-results/shop-zones-map-mobile.png',fullPage:true});
  assert.ok(await shopEditor.evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth));
  await shopEditor.getByRole('button',{name:'Guardar tienda',exact:true}).click();
  await universalPage.waitForFunction(()=>window.listSettings.purchase_detection.shops[0].zones.includes('zone.created_shop'));

  assert.equal(await universalSettings.getByLabel('Permanencia mínima en la zona (minutos)',{exact:true}).inputValue(),'5');
  assert.deepEqual(await universalSettings.locator('.store-row:visible h3').allTextContents(),['Carrefour','DIA','Lidl','Mercadona']);
  await universalPage.evaluate(()=>{const panel=window.testPanel;panel.hass={...panel._hass,states:{...panel._hass.states,
    'person.one':{entity_id:'person.one',state:'home',attributes:{friendly_name:'Ana',entity_picture:'/local/ana.png'}},
    'person.two':{entity_id:'person.two',state:'home',attributes:{friendly_name:'Luis'}}}};});
  const users=universalSettings.locator('.purchase-users');
  assert.equal(await users.locator('#purchase-zone-persons').isVisible(),true);
  assert.equal(await universalSettings.locator('select#purchase-zone-persons').count(),0);
  assert.equal(await universalSettings.getByText('Se suman todas las listas.',{exact:false}).count(),0);
  const zoneSwitch=users.getByRole('switch',{name:'Asignación de tienda basada en zona',exact:true});
  assert.equal(await zoneSwitch.isChecked(),false);
  assert.equal(await zoneSwitch.evaluate(input=>getComputedStyle(input).backgroundColor),'rgb(100, 116, 139)');
  assert.equal(await universalSettings.locator('#carrefour-enabled').evaluate(input=>getComputedStyle(input).backgroundColor),'rgb(100, 116, 139)');
  assert.equal(await users.getByRole('checkbox',{name:'Ana',exact:true}).isChecked(),true);
  assert.equal(await users.locator('.person-option .person-avatar').count(),2);
  assert.equal(await users.locator('#purchase-zone-persons summary').count(),0);
  assert.equal(await users.locator('#purchase-zone-persons').getAttribute('role'),'group');
  assert.equal(await users.locator('.person-avatar').first().evaluate(el=>el.getBoundingClientRect().width),56);
  assert.match(await users.locator('.person-option').filter({hasText:'Ana'}).locator('.person-avatar img').getAttribute('src'),/\/local\/ana\.png$/);
  assert.equal(await users.locator('.person-option').filter({hasText:'Luis'}).locator('.person-avatar').textContent(),'L');
  assert.equal(await universalSettings.locator('#purchase-zone-help').count(),0);
  await users.getByRole('checkbox',{name:'Luis',exact:true}).check();
  await universalPage.evaluate(()=>window.emitSettings());
  assert.equal(await users.getByRole('checkbox',{name:'Luis',exact:true}).isChecked(),true);
  await universalPage.screenshot({path:'test-results/shopping-users-mobile.png',fullPage:true});
  await users.getByRole('button',{name:'Guardar',exact:true}).click();
  await universalPage.waitForFunction(()=>window.listSettings.purchase_detection.persons.includes('person.two'));
  assert.deepEqual(await universalPage.evaluate(()=>window.listSettings.purchase_detection.persons),['person.one','person.two']);
  assert.equal(await universalPage.evaluate(()=>window.listSettings.purchase_detection.shops[0].name),'Frutería');
  await universalPage.setViewportSize({width:1280,height:960});
  await universalPage.screenshot({path:'test-results/shopping-users-desktop.png',fullPage:true});
  await universalPage.reload();
  await universalPage.getByRole('button',{name:'Ajustes',exact:true}).click();
  await universalSettings.getByRole('button',{name:'Tiendas',exact:true}).click();
  assert.equal(await users.getByRole('checkbox',{name:'person.one',exact:true}).isChecked(),true);
  assert.equal(await users.getByRole('checkbox',{name:'person.two',exact:true}).isChecked(),true);
  await universalPage.getByRole('button',{name:'Analítica',exact:true}).click();const universalPurchases=universalPage.locator('isl-dev-purchases');
  await universalPurchases.locator('#history .ticket').filter({hasText:'Frutería'}).waitFor();
  await universalPurchases.getByLabel('Filtrar por usuario',{exact:true}).selectOption('person.one');
  assert.equal(await universalPurchases.locator('#history .ticket').count(),1);
  assert.equal(await universalPurchases.locator('#history .ticket').getAttribute('data-id'),'shop-buy');
  await universalPage.screenshot({path:'test-results/universal-purchases-mobile.png',fullPage:true});
  await universalContext.close();

  // Older settings have no physical-store section; the same chooser still saves.
  const legacyContext=await browser.newContext();
  await legacyContext.addInitScript(()=>localStorage.setItem('settings-fixture',JSON.stringify({entities:['todo.bring'],primary_entity:'todo.bring',purchase_detection:{enabled:true,threshold:5,zone_assignment:false,persons:[],store_zones:{}}})));
  const legacyPage=await legacyContext.newPage();legacyPage.on('pageerror',error=>errors.push(error.message));
  await legacyPage.goto(url);await legacyPage.getByRole('button',{name:'Ajustes',exact:true}).click();
  const legacySettings=legacyPage.locator('isl-dev-settings');await legacySettings.getByRole('button',{name:'General',exact:true}).click();
  await legacyPage.evaluate(()=>{const panel=window.testPanel;panel.hass={...panel._hass,states:{...panel._hass.states,'person.ana':{entity_id:'person.ana',state:'home',attributes:{friendly_name:'Ana'}}}};});
  const legacyForm=legacySettings.locator('#purchase-detection-form');
  await legacyForm.getByRole('switch',{name:'Asignación de tienda basada en zona',exact:true}).check();
  await legacyForm.getByRole('checkbox',{name:'Ana',exact:true}).check();
  await legacyForm.getByRole('button',{name:'Guardar',exact:true}).click();
  await legacyPage.waitForFunction(()=>window.listSettings.purchase_detection.persons.includes('person.ana'));
  assert.equal(await legacyPage.evaluate(()=>window.listSettings.purchase_detection.zone_assignment),true);
  await legacyContext.close();
}

async function checkTwoLineNames(browser,url,errors) {
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.addInitScript(()=>localStorage.setItem('settings-fixture',JSON.stringify({entities:['todo.bring','todo.local'],primary_entity:'todo.bring',description_as_name:{'todo.bring':true}})));
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url);
  await page.evaluate(()=>{
    window.catalogProducts=[{id:'oat',revision:1,name:'Leche de avena',category:'',tags:[],image_url:'',icon:'mdi:cup',price:null,currency:'EUR',barcodes:[],nfc_tags:[],reader_actions:{},purchase_unit:'uds',unit_quantity:1,quantity_step:1}];window.emitCatalog();
    window.listData['todo.bring']=[{uid:'oat-list',summary:'Leche',description:'de avena',status:'needs_action'},{uid:'lactose-list',summary:'Leche',description:'sin lactosa',status:'needs_action'}];window.emit('todo.bring');
  });
  assert.deepEqual(await page.locator('#pending .summary').allTextContents(),['Leche de avena','Leche sin lactosa']);
  assert.equal(await page.locator('#pending .description:visible').count(),0);
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');
  const card=catalog.locator('#catalog-grid .product').filter({hasText:'Leche de avena'});
  await card.click();await page.waitForFunction(()=>window.listData['todo.bring'][0].status==='completed');
  await card.click();await page.waitForFunction(()=>window.listData['todo.bring'][0].status==='needs_action');
  assert.equal(await page.evaluate(()=>window.calls.filter(call=>call.domain==='todo'&&call.service==='add_item').length),0);
  assert.deepEqual(await page.evaluate(()=>window.listData['todo.bring'].map(item=>[item.uid,item.summary,item.description])),[['oat-list','Leche','de avena'],['lactose-list','Leche','sin lactosa']]);
  await catalog.getByRole('button',{name:'Pendiente',exact:true}).click();
  assert.match(await catalog.locator('#list-suggestions').textContent(),/Leche sin lactosa/);
  assert.doesNotMatch(await catalog.locator('#list-suggestions').textContent(),/Leche de avena/);
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();const settings=page.locator('isl-dev-settings');
  const option=settings.locator('#configured-lists [data-entity-id="todo.bring"]').getByRole('checkbox',{name:'Usar la descripción como parte del nombre',exact:true});
  assert.equal(await option.isChecked(),true);await option.uncheck();
  await page.waitForFunction(()=>window.listSettings.description_as_name['todo.bring']===false);
  await page.getByRole('button',{name:'Lista',exact:true}).click();
  assert.deepEqual(await page.locator('#pending .summary').allTextContents(),['Leche','Leche']);
  assert.equal(await page.locator('#pending .description:visible').count(),2);
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();await option.check();
  await page.waitForFunction(()=>window.listSettings.description_as_name['todo.bring']===true);
  await page.getByRole('button',{name:'Lista',exact:true}).click();
  assert.deepEqual(await page.locator('#pending .summary').allTextContents(),['Leche de avena','Leche sin lactosa']);
  await page.screenshot({path:'test-results/two-line-names-mobile.png',fullPage:true});
  await context.close();
}

async function checkLidlAccount(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.route('https://tile.openstreetmap.org/**',route=>route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a20kAAAAASUVORK5CYII=','base64')}));
  await context.addInitScript(()=>localStorage.setItem('settings-fixture',JSON.stringify({entities:['todo.bring'],primary_entity:'todo.bring',stores:{carrefour:{enabled:false},lidl:{enabled:false}},purchase_detection:{enabled:false,threshold:5,persons:[],shops:[]}})));
  await context.route('https://accounts.lidl.com/**',route=>route.fulfill({status:200,contentType:'text/html',body:'Official login placeholder'}));
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.evaluate(()=>{const original=window.testPanel._hass.callWS;const status={connected:false,email:'',options:{history_enabled:false,auto_ticket:false}};window.lidlCalls=[];
    window.testPanel._hass.callWS=async message=>{if(!message.type.startsWith('improved_shopping_list_dev/lidl_account/'))return original(message);window.lidlCalls.push(message);const action=message.type.split('/').pop();
      if(action==='begin')return {authorization_url:'https://accounts.lidl.com/connect/authorize?state=test-state&code_challenge=test-challenge'};
      if(action==='preview_saved'){
        const draft=await original({...message,type:'improved_shopping_list_dev/carrefour_account/preview_saved'});
        draft.receipt.store='lidl';draft.receipt.store_name='Lidl';return draft;
      }
      if(action==='finish')status.connected=true;
      if(action==='disconnect'){status.connected=false;status.options={history_enabled:false,auto_ticket:false};}
      if(action==='options')status.options=message.options;
      return structuredClone(status);
    };
  });
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();const settings=page.locator('isl-dev-settings');await settings.getByRole('button',{name:'Tiendas',exact:true}).click();
  await settings.locator('#lidl-row').waitFor();await settings.getByRole('button',{name:'Ajustes de Lidl',exact:true}).click();
  const account=settings.locator('isl-dev-lidl-account');assert.equal(await account.locator('#history-enabled').isDisabled(),true);
  await account.getByRole('button',{name:'Conectar cuenta',exact:true}).click();
  assert.equal(await account.locator('[data-step="1"]').isVisible(),true);
  assert.equal(await account.locator('#oauth-form').isVisible(),false);
  const popupPromise=page.waitForEvent('popup');await account.getByRole('link',{name:'Abrir acceso de Lidl',exact:true}).click();const popup=await popupPromise;await popup.waitForURL('https://accounts.lidl.com/**');
  await account.getByRole('button',{name:'Ya he preparado el navegador'}).click();
  assert.equal(await account.locator('[data-step="2"]').isVisible(),true);
  await account.getByRole('button',{name:'Ya he iniciado sesión'}).click();
  await account.getByRole('button',{name:'Volver',exact:true}).click();
  assert.equal(await account.locator('[data-step="2"]').isVisible(),true);
  await account.getByRole('button',{name:'Ya he iniciado sesión'}).click();
  assert.equal(await account.locator('[data-step-label="3"]').getAttribute('aria-current'),'step');
  await page.screenshot({path:'test-results/lidl-wizard-mobile.png',fullPage:true});
  assert.equal(await account.locator('#login-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  assert.equal(await account.locator('#login-form').isVisible(),false);
  assert.equal(await account.locator('#oauth-callback').count(),0);
  await account.getByLabel('Seleccionar archivo HAR de Lidl',{exact:true}).setInputFiles({name:'authorization.har',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({log:{entries:[{request:{url:'com.lidlplus.app://callback?state=test-state&code=private-code'}}]}}))});
  await account.getByRole('button',{name:'Desconectar cuenta',exact:true}).waitFor();assert.equal(await account.locator('#login-dialog').isVisible(),false);
  await account.locator('#history-enabled').check();await account.locator('#auto-ticket').check();
  assert.deepEqual(await page.evaluate(()=>window.lidlCalls.filter(x=>x.type.endsWith('/options')).at(-1).options),{history_enabled:true,auto_ticket:true});
  await page.screenshot({path:'test-results/lidl-account-mobile.png',fullPage:true});
  await account.getByRole('button',{name:'Desconectar cuenta',exact:true}).click();assert.equal(await account.locator('#auto-ticket').isDisabled(),true);
  await account.getByRole('button',{name:'Conectar cuenta',exact:true}).click();
  await account.getByRole('button',{name:'Ya he preparado el navegador'}).click();
  await account.getByRole('button',{name:'Ya he iniciado sesión'}).click();
  await account.getByRole('button',{name:'Reiniciar conexión',exact:true}).click();
  assert.equal(await account.locator('[data-step="1"]').isVisible(),true);
  assert.equal(await account.locator('#oauth-har').inputValue(),'');
  await account.getByRole('button',{name:'Ya he preparado el navegador'}).click();
  await account.getByRole('button',{name:'Ya he iniciado sesión'}).click();
  assert.equal(await account.getByLabel('Seleccionar archivo HAR de Lidl',{exact:true}).isVisible(),true);
  await account.locator('#oauth-har').setInputFiles({name:'invalid.har',mimeType:'application/json',buffer:Buffer.from('invalid json')});
  await account.locator('#login-error').getByText('No se reconoce el archivo HAR.',{exact:false}).waitFor();
  await account.locator('#oauth-har').setInputFiles({name:'wrong.har',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({log:{entries:[]}}))});
  await account.locator('#login-error').getByText('El archivo no contiene el retorno de esta conexión.',{exact:false}).waitFor();
  assert.equal(await page.evaluate(()=>window.lidlCalls.filter(x=>x.type.endsWith('/finish')).length),1);
  const har={log:{entries:[{request:{url:'https://accounts.lidl.com/connect/authorize/callback'},response:{headers:[{name:'Location',value:'com.lidlplus.app://callback?state=test-state&code=har-code'}]},private_other_data:'DO_NOT_SEND'}]}};
  await account.locator('#oauth-har').setInputFiles({name:'authorization.har',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(har))});
  await account.getByRole('button',{name:'Desconectar cuenta',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>JSON.stringify(window.lidlCalls).includes('DO_NOT_SEND')),false);
  await settings.locator('#lidl-dialog').evaluate(dialog=>dialog.close());
  await settings.locator('isl-dev-shopping-places').getByRole('button',{name:'Añadir tienda',exact:true}).click();await settings.locator('isl-dev-shopping-places #account').selectOption('lidl');
  assert.equal(await settings.locator('isl-dev-shopping-places #account').inputValue(),'lidl');
  await settings.locator('isl-dev-shopping-places').evaluate(el=>el.shadowRoot.querySelector('dialog').close());
  await page.getByRole('button',{name:'Analítica',exact:true}).click();await page.getByRole('tab',{name:'Compras',exact:true}).click();
  const purchases=page.locator('isl-dev-purchases');
  await purchases.evaluate(el=>{
    const base={store:'lidl',store_name:'Lidl',purchased_at:new Date().toISOString(),total:8.94,article_count:null,lines:[],summary_only:true,account_key:'lidl-purchase',ticket_available:true};
    el._session.receipts=[{...base,id:'lidl-summary'},{...base,id:'lidl-no-ticket',ticket_available:false},{...base,id:'lidl-reviewed',summary_only:false,lines:[{description:'Producto Lidl',discarded:true,count:1,unit_price:8.94,amount:8.94}]}];el._session.loaded=true;el._session.loading=false;el._render();
  });
  const lidlPurchase=purchases.locator('#history [data-id="lidl-summary"]');
  assert.equal(await lidlPurchase.locator('.ticket-open').count(),1);
  assert.equal(await purchases.locator('#history [data-id="lidl-no-ticket"] .ticket-open').count(),0);
  assert.equal(await purchases.locator('#history [data-id="lidl-reviewed"] .ticket-open.reviewed').count(),1);
  assert.equal(await purchases.locator('.store-segment[data-store="lidl"]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 204, 0)');
  await lidlPurchase.locator('.ticket-open').click();
  await purchases.getByRole('dialog',{name:'Revisar ticket',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.lidlCalls.filter(call=>call.type.endsWith('/preview_saved')).length),1);
  assert.equal(await page.evaluate(()=>window.lidlCalls.find(call=>call.type.endsWith('/preview_saved')).receipt_id),'lidl-summary');
  await purchases.locator('#review-steps').getByRole('button',{name:/Vinculación/}).waitFor();
  await page.screenshot({path:'test-results/lidl-purchase-review-mobile.png',fullPage:true});
  await context.close();
}

async function checkAnalyticsDashboard(browser,url,errors){
 const context=await browser.newContext({viewport:{width:1280,height:1000}});
 await context.addInitScript(()=>{
   const today=new Date().toISOString(),at=Date.now()/1000;
   const products=[{id:'coffee',name:'Café',category:'Despensa',barcode:'3017620422003'},{id:'eggs',name:'Huevos',category:'Fresco',barcode:'8410109115543'}].map(p=>({...p,revision:1,tags:[],barcodes:[p.barcode],nfc_tags:[],image_url:'',icon:'mdi:food',store_links:{},currency:'EUR',price:null}));
   localStorage.setItem('catalog-fixture',JSON.stringify(products));localStorage.setItem('category-fixture',JSON.stringify([{id:'despensa',name:'Despensa',color:'#e34455',icon:'mdi:food',revision:1},{id:'fresco',name:'Fresco',color:'#00aabb',icon:'mdi:leaf',revision:1}]));
   localStorage.setItem('receipt-fixture',JSON.stringify([{id:'bill',store:'carrefour',store_name:'Carrefour',purchased_at:today,currency:'EUR',total:10,shoppers:['person.one','person.two'],lines:[{id:'1',product_id:'coffee',description:'CAFÉ',ean:'3017620422003',count:1,amount:8,pack_quantity:500,pack_unit:'g'},{id:'2',product_id:'eggs',description:'HUEVOS',count:1,amount:2,pack_quantity:6,pack_unit:'uds'}]},{id:'summary',store:'lidl',store_name:'Lidl',purchased_at:today,currency:'EUR',total:5,summary_only:true,lines:[]} ]));
   window.nutriFixture={'3017620422003':{grade:'a'},'8410109115543':{grade:'b'}};
   window.nutritionDetailsFixture=[{product_id:'coffee',name:'Café natural',code:'03017620422003',grade:'a',fresh:true,nutrition:{nutrients:{'energy-kcal':4,fat:0.1,salt:0.02},nova:1,vegan:true,categories:['en:vegetables']}},{product_id:'eggs',name:'Huevos frescos',code:'08410109115543',grade:'b',fresh:true,nutrition:{nutrients:{'energy-kcal':140,proteins:12},nova:1}}];
   window.comparisonFixture={stores:['carrefour','alcampo'],observations:[{product_id:'coffee',store:'carrefour',price:8,currency:'EUR',at,pack_quantity:500,pack_unit:'g'},{product_id:'coffee',store:'alcampo',price:7,currency:'EUR',at,pack_quantity:500,pack_unit:'g'},{product_id:'eggs',store:'carrefour',price:2,currency:'EUR',at,pack_quantity:6,pack_unit:'uds'},{product_id:'eggs',store:'alcampo',price:3,currency:'EUR',at,pack_quantity:6,pack_unit:'uds'}]};
 });
 const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
 await page.evaluate(()=>{const p=window.testPanel;p.hass={...p._hass,states:{...p._hass.states,'person.one':{entity_id:'person.one',state:'home',attributes:{friendly_name:'Ana'}},'person.two':{entity_id:'person.two',state:'home',attributes:{friendly_name:'Luis'}}}};});
 await page.getByRole('button',{name:'Analítica',exact:true}).click();
 assert.equal(await page.getByRole('tab',{name:'Compras',exact:true}).getAttribute('aria-selected'),'true');
 assert.deepEqual(await page.locator('#analytics-heading [role=tab]').allTextContents(),['Compras','Gastos','Comparativa','Nutrición']);
 await page.getByRole('tab',{name:'Gastos',exact:true}).click();const analytics=page.locator('isl-dev-analytics'),expenses=analytics.locator('#expenses-insights');
 await expenses.locator('.stat strong').first().filter({hasText:'15,00'}).waitFor();
 assert.deepEqual(await expenses.locator('.stat strong').allTextContents(),['15,00 €','2','7,50 €']);
 assert.equal(await expenses.getByLabel('Moneda',{exact:true}).count(),0);assert.equal(await expenses.getByLabel('Orden de productos',{exact:true}).count(),0);assert.equal(await expenses.getByText('Gasto clasificado',{exact:true}).count(),0);
 const positions=await expenses.evaluate(el=>['expense-categories','expense-products'].map(id=>{const r=el.shadowRoot.getElementById(id).getBoundingClientRect();return {top:r.top,left:r.left,right:r.right};}));assert.equal(positions[0].top,positions[1].top);assert.ok(positions[0].right<=positions[1].left);
 await expenses.locator('.bar-row').filter({hasText:'Carrefour'}).click();await expenses.locator('.stat strong').first().filter({hasText:'10,00'}).waitFor();
 await expenses.locator('.filter-chip').filter({hasText:'Tienda:'}).click();
 assert.equal(await expenses.locator('#expense-categories .bar-row').filter({hasText:'Despensa'}).locator('.fill').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(227, 68, 85)');
 await expenses.locator('#expense-categories .bar-row').filter({hasText:'Otros'}).click();assert.equal(await expenses.locator('.stat strong').first().textContent(),'15,00 €');assert.equal(await expenses.locator('#expense-categories button,#expense-products button').count(),0);assert.equal(await expenses.locator('.stat small').count(),0);assert.equal(await expenses.getByText('Incluye compras compartidas.',{exact:false}).count(),0);
 for(const width of [1280,390,320]){await page.setViewportSize({width,height:1000});assert.ok(await expenses.evaluate(n=>n.scrollWidth<=n.clientWidth+1));assert.ok(await expenses.locator('.compact-chart .bar-label>span').evaluateAll(labels=>labels.every(el=>getComputedStyle(el).whiteSpace==='nowrap'&&getComputedStyle(el).textOverflow==='ellipsis')));await page.screenshot({path:'test-results/analytics-expenses-'+width+'.png',fullPage:true});}
 await page.setViewportSize({width:1280,height:1000});
 await page.getByRole('button',{name:'Analítica',exact:true}).click();await page.getByRole('tab',{name:'Gastos',exact:true}).click();assert.equal(await expenses.getByRole('heading',{name:'Compras del periodo',exact:true}).count(),0);
 await page.getByRole('tab',{name:'Comparativa',exact:true}).click();await analytics.locator('tbody tr').nth(1).waitFor();
 await analytics.getByRole('button',{name:'Ordenar por precios más bajos en Alcampo',exact:true}).click();assert.equal(await analytics.locator('tbody tr').first().getAttribute('data-product-id'),'coffee');
 await analytics.getByRole('button',{name:'Ordenar por precios más bajos en Alcampo',exact:true}).click();assert.equal(await analytics.locator('tbody tr').count(),1);
 await analytics.locator('.comparison-chip').click();assert.equal(await analytics.locator('tbody tr').count(),2);
 await analytics.getByLabel('Ordenar comparativa',{exact:true}).selectOption('percentage');assert.equal(await analytics.locator('tbody tr').first().getAttribute('data-product-id'),'eggs');
 await page.screenshot({path:'test-results/analytics-comparison-dashboard.png',fullPage:true});
 await page.getByRole('tab',{name:'Nutrición',exact:true}).click();const nutrition=analytics.locator('#nutrition-insights');await nutrition.locator('.nutrition-table tbody tr').nth(1).waitFor({state:'attached'});
 assert.equal(await nutrition.locator('#nutrition-table-card').isVisible(),false);assert.equal(await nutrition.getByText('Clasificación NOVA disponible',{exact:false}).count(),0);
 const processing=nutrition.locator('.processing-group[data-processing="1"]');const initialGrades=await nutrition.locator('.nutrition-value').allTextContents();assert.equal(await processing.locator('summary .processing-label').textContent(),'Sin procesar o mínimamente procesados');assert.equal(await processing.locator('.nutrition-products').isVisible(),false);await processing.locator('summary').click();assert.deepEqual(await processing.locator('li').allTextContents(),['Café','Huevos']);assert.deepEqual(await nutrition.locator('.nutrition-value').allTextContents(),initialGrades);await processing.locator('summary').click();assert.equal(await processing.locator('.nutrition-products').isVisible(),false);
 assert.deepEqual(await nutrition.locator('.processing-group .nutrition-bar').evaluateAll(bars=>bars.map(bar=>getComputedStyle(bar).backgroundColor)),['rgb(3, 129, 65)','rgb(254, 203, 2)','rgb(238, 129, 0)','rgb(230, 62, 17)']);const charts=await nutrition.evaluate(el=>['nutri-score-card','processing-chart-card'].map(id=>{const r=el.shadowRoot.getElementById(id).getBoundingClientRect();return {left:r.left,width:r.width,top:r.top,bottom:r.bottom};}));assert.equal(charts[0].left,charts[1].left);assert.equal(charts[0].width,charts[1].width);assert.ok(charts[0].bottom<charts[1].top);
 assert.equal(await nutrition.locator('#nutrition-total,.stats').count(),0);assert.equal(await nutrition.locator('.nutrition-group').count(),5);
 for(const label of ['Datos','Características','Buscar alimentos'])assert.equal(await nutrition.getByLabel(label,{exact:true}).count(),0);assert.equal(await nutrition.locator('.nutrition-table tbody tr').count(),2);assert.equal(await nutrition.locator('.filters').isVisible(),false);
 for(const width of [1280,390,320]){await page.setViewportSize({width,height:1000});assert.ok(await nutrition.evaluate(n=>n.scrollWidth<=n.clientWidth+1));await page.screenshot({path:'test-results/analytics-nutrition-dashboard-'+width+'.png',fullPage:true});}
 await page.getByRole('button',{name:'Lista',exact:true}).click();assert.equal(await page.evaluate(()=>[...window.testPanel.shadowRoot.querySelector('isl-dev-analytics').shadowRoot.querySelectorAll('isl-dev-analytics-insights')].some(el=>el.started)),false);
 await context.close();
}

async function checkSpendingChart(browser,url,errors){
    const spendingContext=await browser.newContext({viewport:{width:390,height:844}});
    await spendingContext.route('https://images.seeklogo.com/**',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="14" fill="blue"/></svg>'}));
    const spendingPage=await spendingContext.newPage();spendingPage.on('pageerror',error=>errors.push(error.message));
    // Keep the dynamic six-month fixture aligned with the explicit Jan–Apr checks.
    await spendingPage.clock.setFixedTime(new Date('2026-10-15T12:00:00Z'));
    await spendingPage.addInitScript(()=>{
      const now=new Date(),first=new Date(now.getFullYear(),now.getMonth()-5,1),before=new Date(first.getTime()-1);
      const receipts=[['recent','carrefour','Carrefour',now.toISOString(),9],['start','carrefour','Carrefour',first.toISOString(),2],['before','carrefour','Carrefour',before.toISOString(),3],['older','carrefour','Carrefour','2025-01-10T12:00:00',4],['j1','carrefour','Carrefour','2026-01-10T12:00:00',10.25],['j2','mercadona','Mercadona','2026-01-15T12:00:00',20],['j3','carrefour','Carrefour','2026-01-20T12:00:00',5.5],['f1','mercadona','Mercadona','2026-02-15T12:00:00',40]];
      localStorage.setItem('receipt-fixture',JSON.stringify(receipts.map(([id,store,store_name,purchased_at,total])=>({id,store,store_name,purchased_at,total,article_count:1,lines:[{description:'Producto '+id,discarded:true,count:1,unit_price:total,amount:total}]}))));
    });
    await spendingPage.goto(url);await spendingPage.getByRole('button',{name:'Stock',exact:true}).click();await spendingPage.getByRole('button',{name:'Analítica',exact:true}).click();await spendingPage.getByRole('tab',{name:'Compras',exact:true}).click();
    const spending=spendingPage.locator('isl-dev-purchases');await spending.locator('#history .ticket').first().waitFor();
    assert.equal(await spending.locator('#history details,#history summary').count(),0);
    assert.deepEqual(await spending.locator('#history .ticket').evaluateAll(cards=>cards.map(card=>card.dataset.id)),['recent','start']);
    const firstPurchase=spending.locator('#history .ticket').first();
    assert.match(await firstPurchase.locator('.store-image').getAttribute('src'),/carrefour-logo/);
    assert.ok(await firstPurchase.evaluate(card=>card.querySelector('.total').getBoundingClientRect().right<=card.querySelector('.ticket-open').getBoundingClientRect().left));
    await firstPurchase.locator('.title').click();assert.equal(await spending.locator('#purchase-detail').isVisible(),false);
    await firstPurchase.locator('.ticket-open').focus();await firstPurchase.locator('.ticket-open').press('Enter');
    const purchaseDetail=spending.getByRole('dialog',{name:'Detalle de la compra',exact:true});await purchaseDetail.waitFor();
    await purchaseDetail.getByText('Producto recent',{exact:true}).waitFor();
    await purchaseDetail.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    assert.equal(await spending.locator('.month-column').count(),6);
    const defaultMonths=await spendingPage.evaluate(()=>{const now=new Date();return Array.from({length:6},(_,i)=>{const month=new Date(now.getFullYear(),now.getMonth()-5+i,1);return month.getFullYear()+'-'+String(month.getMonth()+1).padStart(2,'0');});});
    assert.deepEqual(await spending.locator('.month-column').evaluateAll(columns=>columns.map(column=>column.dataset.month)),defaultMonths);
    const selectPeriod=async(from,to)=>{
      await spending.getByRole('button',{name:'Seleccionar periodo de compras',exact:true}).click();
      await spending.getByLabel('Fecha de inicio',{exact:true}).fill(from);await spending.getByLabel('Fecha de fin',{exact:true}).fill(to);
      await spending.getByRole('button',{name:'Aplicar',exact:true}).click();
    };
    const resetPeriod=async()=>{
      const dates=await spendingPage.evaluate(()=>{const now=new Date(),day=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;return [day(new Date(now.getFullYear(),now.getMonth()-5,1)),day(new Date(now.getFullYear(),now.getMonth()+1,0))];});
      await selectPeriod(...dates);
    };
    await selectPeriod('2026-01-01','2026-04-30');
    assert.deepEqual(await spending.locator('#history .ticket').evaluateAll(cards=>cards.map(card=>card.dataset.id)),['before','f1','j3','j2','j1']);
    const jan=spending.locator('.month-column[data-month="2026-01"]'),feb=spending.locator('.month-column[data-month="2026-02"]');
    assert.equal(await jan.getAttribute('data-total'),'35.75');assert.equal(await feb.getAttribute('data-total'),'40');
    assert.equal(await jan.locator('[data-store="carrefour"]').getAttribute('data-amount'),'15.75');
    assert.equal(await jan.locator('[data-store="mercadona"]').getAttribute('data-amount'),'20');
    assert.equal(await jan.locator('.store-segment').count(),2);assert.equal(await feb.locator('.store-segment').count(),1);
    assert.match(await jan.getAttribute('aria-label'),/Carrefour.*15,75.*Mercadona.*20,00/);
    await selectPeriod('2025-06-01','2025-12-31');
    assert.equal(await spending.locator('#history .ticket').count(),0);
    await spending.locator('#empty').getByText('No hay compras registradas en este periodo.',{exact:true}).waitFor();
    await selectPeriod('2025-01-01','2025-01-31');
    assert.equal(await spending.locator('#history [data-id="older"]').count(),1);
    await selectPeriod('2026-01-10','2026-01-15');
    assert.deepEqual(await spending.locator('#history .ticket').evaluateAll(cards=>cards.map(card=>card.dataset.id)),['j2','j1']);
    assert.equal(await spending.locator('.month-column[data-month="2026-01"]').getAttribute('data-total'),'30.25');
    await selectPeriod('2026-01-15','2026-01-15');
    assert.deepEqual(await spending.locator('#history .ticket').evaluateAll(cards=>cards.map(card=>card.dataset.id)),['j2']);
    assert.equal(await spending.locator('.month-column').count(),1);
    await selectPeriod('2026-02-01','2026-01-01');
    assert.equal(await spending.locator('#purchase-period-dialog').isVisible(),true);
    assert.equal(await spending.locator('#purchase-end').evaluate(el=>el.validity.customError),true);
    assert.equal(await spending.getByRole('button',{name:'Últimos seis meses',exact:true}).count(),0);
    await spending.locator('#purchase-period-dialog').getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await resetPeriod();
    assert.deepEqual(await spending.locator('#history .ticket').evaluateAll(cards=>cards.map(card=>card.dataset.id)),['recent','start']);

    assert.deepEqual(await spending.locator('.month-column').evaluateAll(columns=>columns.map(column=>column.dataset.month)),defaultMonths);
    for(const width of [320,390,1280]){
      await spendingPage.setViewportSize({width,height:844});
      assert.ok(await spending.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      assert.ok(await spending.locator('.monthly-bars').evaluate(el=>Math.abs(el.getBoundingClientRect().width-el.parentElement.getBoundingClientRect().width)<1));
      assert.equal(await spending.locator('.month-column').count(),6);
    }
    await spendingPage.screenshot({path:'test-results/purchases-monthly-chart-desktop.png',fullPage:true});
    await spendingPage.setViewportSize({width:390,height:844});await spendingPage.screenshot({path:'test-results/purchases-monthly-chart-mobile.png',fullPage:true});
    await firstPurchase.locator('.ticket-open').click();await spendingPage.screenshot({path:'test-results/purchase-detail-mobile.png',fullPage:true});
    await purchaseDetail.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await spending.evaluate(panel=>{
      const now=Date.now();
      panel._session.receipts=Array.from({length:23},(_,index)=>({id:'page-'+index,store:'carrefour',store_name:'Carrefour',purchased_at:new Date(now-index*60000).toISOString(),total:1,lines:[]})).reverse();
      panel._session.receipts.push({id:'old-page',store:'carrefour',store_name:'Carrefour',purchased_at:new Date(new Date().getFullYear()-1,0,1).toISOString(),total:1,lines:[]});
      panel._render();
    });
    const morePurchases=spending.getByRole('button',{name:'Mostrar más',exact:true});
    assert.equal(await spending.locator('#history .ticket').count(),10);
    assert.equal(await spending.locator('#history .ticket').first().getAttribute('data-id'),'page-0');
    await morePurchases.click();assert.equal(await spending.locator('#history .ticket').count(),20);
    await morePurchases.click();assert.equal(await spending.locator('#history .ticket').count(),23);
    assert.equal(await morePurchases.isVisible(),false);
    await selectPeriod('2020-01-01','2020-01-31');assert.equal(await spending.locator('#history .ticket').count(),0);
    await resetPeriod();assert.equal(await spending.locator('#history .ticket').count(),10);
    assert.equal(await morePurchases.isVisible(),true);
    await spendingContext.close();
}

async function checkDetectedPurchaseRecovery(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.addInitScript(()=>{if(!localStorage.getItem('receipt-fixture'))localStorage.setItem('receipt-fixture',JSON.stringify([{id:'unknown-purchase',detected_purchase:true,needs_details:true,summary_only:true,store:'unknown',store_name:'Tienda desconocida',purchased_at:new Date().toISOString(),total:null,article_count:6,lines:[],completed_products:[{name:'Pan'}]}]));});
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.evaluate(()=>{
    const hass=window.testPanel._hass,original=hass.callWS,subscribe=hass.connection.subscribeMessage;
    const accounts={carrefour:false,lidl:true};window.recoveryCalls=[];window.recoveryMode='none';
    hass.connection.subscribeMessage=(callback,message)=>subscribe(data=>callback(message.type==='improved_shopping_list_dev/receipts/subscribe'?{...data,ticket_accounts:accounts}:data),message);
    hass.callWS=async message=>{
      if(message.type==='improved_shopping_list_dev/receipts/get')return {...await original(message),ticket_accounts:accounts};
      if(message.type==='improved_shopping_list_dev/receipts/search_detection_ticket'){
        window.recoveryCalls.push(message);return {recovery_token:'manual-search',purchases:window.recoveryMode==='none'?[]:Array.from({length:window.recoveryMode==='many'?2:1},(_,index)=>({id:'candidate-'+index,purchased_at:new Date().toISOString(),amount:5.22+index}))};
      }
      if(message.type==='improved_shopping_list_dev/receipts/preview_detection_ticket'){
        window.recoveryCalls.push(message);const draft=await original({type:'improved_shopping_list_dev/carrefour_account/preview_saved',receipt_id:message.purchase_id});draft.receipt.store='lidl';draft.receipt.store_name='Lidl';draft.receipt.purchased_at=new Date().toISOString();const receipt={...draft.receipt,summary_only:true,pending_review:true,detection_id:'unknown-purchase'};window.receiptHistory=[receipt];localStorage.setItem('receipt-fixture',JSON.stringify(window.receiptHistory));return {receipt};
      }
      return original(message);
    };
  });
  await page.getByRole('button',{name:'Analítica',exact:true}).click();await page.getByRole('tab',{name:'Compras',exact:true}).click();const purchases=page.locator('isl-dev-purchases');
  const edit=purchases.getByRole('button',{name:'Completar compra detectada',exact:true});await edit.click();
  const dialog=purchases.getByRole('dialog',{name:'Compra detectada',exact:true}),recover=dialog.getByRole('button',{name:'Recuperar compra',exact:true});
  assert.equal(await recover.isDisabled(),true);
  assert.deepEqual(await dialog.getByLabel('Tienda',{exact:true}).locator('option').evaluateAll(options=>options.map(option=>option.value)),['','lidl']);
  await purchases.evaluate(el=>{
    el._session.shops=[{id:'yes',name:'Mi Lidl',account:'lidl'},{id:'no',name:'Mi Carrefour',account:'carrefour'},{id:'none',name:'Sin cuenta',account:''}];
    el._render();
  });
  assert.deepEqual(await dialog.getByLabel('Tienda',{exact:true}).locator('option').evaluateAll(options=>options.map(option=>option.value)),['','lidl','shop:yes']);
  await purchases.evaluate(el=>{el._session.ticketAccounts={carrefour:false,lidl:false};el._render();});
  assert.deepEqual(await dialog.getByLabel('Tienda',{exact:true}).locator('option').evaluateAll(options=>options.map(option=>option.value)),['']);
  assert.equal(await recover.isDisabled(),true);
  await purchases.evaluate(el=>{el._session.ticketAccounts={carrefour:false,lidl:true};el._render();});
  await dialog.getByLabel('Tienda',{exact:true}).selectOption('lidl');assert.equal(await recover.isDisabled(),false);
  assert.equal(await dialog.getByLabel('Importe total (€)',{exact:true}).inputValue(),'');
  await recover.click();await dialog.getByText('No se han encontrado tickets pendientes de revisión para ese día en esta cuenta.',{exact:false}).waitFor();
  assert.equal(await page.evaluate(()=>window.receiptHistory.length),1);
  await page.evaluate(()=>window.recoveryMode='many');await recover.click();await dialog.locator('.recovery-choice').nth(1).waitFor();
  assert.equal(await dialog.locator('.recovery-choice').count(),2);
  await page.screenshot({path:'test-results/manual-purchase-recovery-mobile.png',fullPage:true});
  assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth));
  await dialog.locator('.recovery-choice').first().click();await dialog.waitFor({state:'hidden'});
  assert.equal(await purchases.getByRole('dialog',{name:'Revisar ticket',exact:true}).isVisible(),false);
  await edit.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.receiptHistory.length),1);
  assert.equal(await page.evaluate(()=>window.receiptHistory[0].store),'lidl');
  assert.equal(await page.evaluate(()=>window.receiptHistory[0].pending_review),true);
  assert.equal(await page.evaluate(()=>window.stockItems.length),0);
  await page.reload();await page.getByRole('button',{name:'Analítica',exact:true}).click();await page.getByRole('tab',{name:'Compras',exact:true}).click();
  assert.equal(await edit.count(),0);
  await page.evaluate(()=>{window.receiptHistory=[{id:'unknown-purchase',detected_purchase:true,needs_details:true,summary_only:true,store:'unknown',store_name:'Tienda desconocida',purchased_at:new Date().toISOString(),total:null,article_count:6,lines:[]}];localStorage.setItem('receipt-fixture',JSON.stringify(window.receiptHistory));});
  await page.reload();
  await page.evaluate(()=>{
    const hass=window.testPanel._hass,original=hass.callWS,subscribe=hass.connection.subscribeMessage;
    hass.connection.subscribeMessage=(callback,message)=>subscribe(data=>callback(message.type==='improved_shopping_list_dev/receipts/subscribe'?{...data,ticket_accounts:{lidl:true}}:data),message);
    hass.callWS=async message=>{
      if(message.type==='improved_shopping_list_dev/receipts/get')return {...await original(message),ticket_accounts:{lidl:true}};
      if(message.type.endsWith('/search_detection_ticket'))return {recovery_token:'single',purchases:[{id:'one',purchased_at:new Date().toISOString(),amount:5}]};
      if(message.type.endsWith('/preview_detection_ticket')){window.receiptHistory=[{id:'recovered',store:'lidl',store_name:'Lidl',purchased_at:new Date().toISOString(),total:5,summary_only:true,pending_review:true,lines:[]}];return {receipt:window.receiptHistory[0]};}
      return original(message);
    };
  });
  await page.getByRole('button',{name:'Analítica',exact:true}).click();await page.getByRole('tab',{name:'Compras',exact:true}).click();
  await edit.click();await dialog.getByLabel('Tienda',{exact:true}).selectOption('lidl');await recover.click();await dialog.waitFor({state:'hidden'});await edit.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.receiptHistory[0].store),'lidl');
  await context.close();
}

async function checkStockFullReference(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}});await context.addInitScript(()=>localStorage.setItem('stock-fixture',JSON.stringify([{id:'pavo',name:'Pavo',catalog_product_id:'',revision:1,config_revision:1,mode:'perishable',quantity:300,full_quantity:600,refill_quantity:250,unit:'g',days:7,expires_at:Date.now()/1000+7*86400,quantity_at:Date.now()/1000,reorder_enabled:true,reorder_percent:20,reorder_at:0,usage_entity:'',usage_state:'',usage_amount:1,list_entity:'todo.bring'}])));
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.getByRole('button',{name:'Stock',exact:true}).click();
  assert.equal(await page.locator('.stock-life').textContent(),'(50%)');await page.getByRole('button',{name:'Configurar stock de Pavo',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Pavo · Stock',exact:true});assert.equal(await dialog.locator('#stock-editor-percent').textContent(),'50 % restante');
  await dialog.getByRole('spinbutton',{name:'Cantidad predeterminada de reposición',exact:true}).fill('900');assert.equal(await dialog.locator('#stock-editor-percent').textContent(),'50 % restante');
  await dialog.getByRole('spinbutton',{name:'Stock actual',exact:true}).fill('700');assert.equal(await dialog.locator('#stock-editor-percent').textContent(),'100 % restante');
  await dialog.getByRole('spinbutton',{name:'Stock actual',exact:true}).fill('150');assert.equal(await dialog.locator('#stock-editor-percent').textContent(),'25 % restante');await context.close();
}

async function checkMobileTicketAssociation(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));await page.goto(url);await page.getByRole('button',{name:'Analítica',exact:true}).tap();
  const purchases=page.locator('isl-dev-purchases');await purchases.locator('#ticket-file').waitFor({state:'attached'});
  await purchases.evaluate(el=>{const products=[{id:'seitan',name:'Seitán'},{id:'milk',name:'Leche de avena'},{id:'rice',name:'Arroz'}];el.openPreview({token:'mobile-link',receipt:{store:'carrefour',store_name:'Carrefour',purchased_at:new Date().toISOString(),total:2,lines:[{id:'0',description:'SEITAN BIO',count:1,amount:2}]},products,purchases:[]});});
  const review=purchases.getByRole('dialog',{name:'Revisar ticket',exact:true});await review.getByRole('button',{name:'Vincular producto para SEITAN BIO',exact:true}).tap();
  const dialog=purchases.locator('#association-dialog'),search=dialog.getByRole('combobox',{name:'Producto del catálogo',exact:true});
  assert.deepEqual(await dialog.getByRole('option').allTextContents(),['Arroz','Leche de avena','Seitán']);assert.equal(await search.getAttribute('list'),null);
  await search.fill('SEITAN');await dialog.getByRole('option',{name:'Seitán',exact:true}).tap();assert.equal(await search.inputValue(),'Seitán');
  await dialog.getByRole('button',{name:'Vincular',exact:true}).tap();await dialog.waitFor({state:'hidden'});assert.equal(await review.locator('.linked-name').textContent(),'→ Seitán');
  await review.locator('#linked-products-group > summary').tap();await review.getByRole('button',{name:'Vincular producto para SEITAN BIO',exact:true}).tap();
  await search.fill('inexistente');await dialog.getByRole('status').filter({hasText:'No hay productos'}).waitFor();assert.equal(await dialog.getByRole('option').count(),0);await dialog.getByRole('button',{name:'Vincular',exact:true}).tap();await dialog.getByRole('alert').waitFor();
  await search.fill('avena');await search.press('ArrowDown');await page.keyboard.press('Enter');assert.equal(await search.inputValue(),'Leche de avena');await dialog.getByRole('button',{name:'Vincular',exact:true}).tap();await dialog.waitFor({state:'hidden'});assert.equal(await review.locator('.linked-name').textContent(),'→ Leche de avena');
  for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});await review.getByRole('button',{name:'Vincular producto para SEITAN BIO',exact:true}).tap();await search.fill('');assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));await page.screenshot({path:'test-results/ticket-association-'+width+'.png',fullPage:true});await dialog.getByRole('button',{name:'Cerrar ventana',exact:true}).tap();}
  await context.close();
}


async function checkReceiptMissingStock(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));await page.goto(url);await page.getByRole('button',{name:'Analítica',exact:true}).click();
  const purchases=page.locator('isl-dev-purchases');await purchases.locator('#ticket-file').waitFor({state:'attached'});
  await purchases.evaluate(el=>{
    const products=[{id:'new',name:'Producto nuevo',unit:'uds',refill_quantity:1,stock_id:'',commercial_references:[]},{id:'old',name:'Producto repuesto',unit:'uds',refill_quantity:1,stock_id:'old-stock',revision:1,commercial_references:[]}];
    const base={count:2,unit_price:1,amount:2,pack_quantity:null,pack_unit:''};
    const receipt={id:'missing-stock',store:'mercadona',store_name:'Mercadona',purchased_at:new Date().toISOString(),total:6,lines:[
      {...base,id:'0',description:'FORMATO NUEVO',product_id:'new',matched:true,replenished:false},
      {...base,id:'1',description:'FORMATO ANTERIOR',product_id:'old',matched:true,replenished:true,quantity:2,unit:'uds'},
      {...base,id:'2',description:'OTRO FORMATO',product_id:'',matched:false,replenished:false}]};
    window.receiptListRows=[{product_id:'new',name:'Producto nuevo',uid:'new-list',before:6,quantity:4,unit:'uds',step:1,enabled:true,reason:''}];window.receiptCoveredLines=1;
    el.openPreview({token:'missing-stock',receipt,products,purchases:[],reprocess:true});
  });
  const dialog=purchases.getByRole('dialog',{name:'Reprocesar ticket',exact:true});
  const first=dialog.locator('.review-line[data-line-id="0"]');
  assert.equal(await first.getByRole('button',{name:'Incluir en Stock: Producto nuevo',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(await first.getByRole('spinbutton',{name:'Cantidad para FORMATO NUEVO'}).inputValue(),'2');
  assert.equal(await dialog.getByRole('button',{name:'Reponer stock: Producto repuesto',exact:true}).count(),0);
  await dialog.getByText('Stock ya aplicado: 2 uds. No se volverá a añadir.',{exact:true}).waitFor();
  await dialog.getByRole('button',{name:'Vincular producto para OTRO FORMATO',exact:true}).click();
  const association=purchases.locator('#association-dialog');await association.getByLabel('Producto del catálogo',{exact:true}).fill('Producto nuevo');await association.getByRole('button',{name:'Vincular',exact:true}).click();
  const third=dialog.locator('.review-line[data-line-id="2"]');assert.equal(await third.getByRole('button',{name:'Incluir en Stock: Producto nuevo',exact:true}).getAttribute('aria-pressed'),'true');
  await third.getByRole('spinbutton',{name:'Cantidad para OTRO FORMATO'}).fill('3');
  for(const width of [320,390,1280]){await page.setViewportSize({width,height:900});assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));assert.ok(await dialog.locator('.reprocess-stock').evaluateAll(rows=>rows.every(el=>el.scrollWidth<=el.clientWidth+1)));await page.screenshot({path:'test-results/receipt-missing-stock-'+width+'.png',fullPage:true});}
  await first.getByRole('spinbutton',{name:'Cantidad para FORMATO NUEVO'}).fill('');await dialog.getByRole('button',{name:'Revisar Lista',exact:true}).click();await dialog.getByRole('alert').filter({hasText:'Indica cantidades válidas'}).waitFor();
  assert.equal(await page.evaluate(()=>Boolean(window.lastReceiptReprocess)),false);
  await first.getByRole('spinbutton',{name:'Cantidad para FORMATO NUEVO'}).fill('2');
  const before=await page.evaluate(()=>window.wsRequests.filter(t=>t.endsWith('/list_preview')).length);
  await dialog.getByRole('button',{name:'Revisar Lista',exact:true}).click();
  await dialog.getByText('Quedarán 2 uds',{exact:true}).waitFor();
  assert.match(await dialog.locator('.list-receipt-review').textContent(),/1 línea ya gestionada/);
  await dialog.getByRole('button',{name:'Anterior',exact:true}).click();await dialog.getByRole('button',{name:'Revisar Lista',exact:true}).click();
  for(const width of [320,390,1280]){await page.setViewportSize({width,height:900});assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));await page.screenshot({path:'test-results/receipt-reprocess-list-'+width+'.png',fullPage:true});}
  await dialog.getByRole('spinbutton',{name:'Cantidad comprada de Producto nuevo'}).fill('3');await dialog.getByText('Quedarán 3 uds',{exact:true}).waitFor();
  await dialog.getByRole('button',{name:'Guardar datos',exact:true}).click();await dialog.waitFor({state:'hidden'});
  assert.deepEqual(await page.evaluate(()=>window.lastReceiptReprocess.lines.map(l=>[l.replenish,l.quantity,l.unit])),[[true,2,'uds'],[false,null,'uds'],[true,3,'uds']]);
  assert.equal(await page.evaluate(()=>window.wsRequests.filter(t=>t.endsWith('/list_preview')).length),before+2);
  assert.equal(await page.evaluate(()=>window.lastReceiptReprocess.list_review.rows[0].quantity),3);
  await context.close();
}

async function checkReceiptListReview(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));await context.addInitScript(()=>{if(!localStorage.getItem('settings-fixture'))localStorage.setItem('settings-fixture',JSON.stringify({entities:['todo.bring'],primary_entity:'todo.bring',purchase_detection:{shops:[]}}));});await page.goto(url);
  await page.getByRole('button',{name:'Analítica',exact:true}).click();const purchases=page.locator('isl-dev-purchases');
  await purchases.locator('#ticket-file').waitFor({state:'attached'});
  await purchases.evaluate(el=>{
    const products=[{id:'cacao',name:'Cacao',unit:'uds',refill_quantity:1,stock_id:'',commercial_references:[]}];
    const receipt={id:'list-review-ticket',store:'carrefour',store_name:'Carrefour',purchased_at:new Date().toISOString(),total:4,lines:[{id:'0',description:'CACAO',count:2,unit_price:2,amount:4,pack_quantity:null,pack_unit:'',product_id:'cacao',matched:true}]};
    window.receiptDraft=structuredClone(receipt);window.receiptOptionsOverride={products,purchases:[]};
    window.receiptListRows=[{product_id:'cacao',name:'Cacao',uid:'cacao-1',before:6,quantity:2,unit:'uds',step:1,enabled:true,reason:''}];
    el.openPreview({token:'review-list',receipt,products,purchases:[]});el._step=2;el._renderStep();
  });
  const dialog=purchases.getByRole('dialog',{name:'Revisar ticket',exact:true});
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  await dialog.getByText('Quedarán 4 uds',{exact:true}).waitFor();
  const quantity=dialog.getByRole('spinbutton',{name:'Cantidad comprada de Cacao'});
  await quantity.fill('6');await dialog.getByText('Se marcará como comprado',{exact:true}).waitFor();
  await quantity.fill('1');await dialog.getByText('Quedarán 5 uds',{exact:true}).waitFor();
  const toggle=dialog.getByRole('checkbox',{name:'Descontar Cacao de la Lista'});await toggle.uncheck();await dialog.getByText('Se mantiene pendiente',{exact:true}).waitFor();await toggle.check();
  for(const width of [1280,390,320]){await page.setViewportSize({width,height:844});assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));await page.screenshot({path:'test-results/receipt-list-review-'+width+'.png',fullPage:true});}
  await dialog.getByRole('button',{name:'Confirmar compra',exact:true}).click();await dialog.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.lastReceiptConfirmation.list_review.rows[0].quantity),1);
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();const settings=page.locator('isl-dev-settings');await settings.getByRole('button',{name:'Tiendas',exact:true}).click();
  assert.equal(await settings.locator('#receipt-confirmation-settings').count(),0);
  await settings.locator('#configure-lidl').click();
  const account=settings.locator('#lidl-dialog'),auto=account.getByRole('switch',{name:'Confirmar compras automáticamente',exact:true});
  assert.equal(await auto.isChecked(),false);await auto.check();await page.waitForFunction(()=>window.listSettings.receipt_confirmation?.lidl==='automatic');
  await account.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
  const source=settings.locator('isl-dev-mercadona-catalog');await source.getByRole('button',{name:'Configurar catálogo de Mercadona',exact:true}).click();
  const options=source.locator('#catalog-options-dialog'),mercadona=options.getByRole('switch',{name:'Confirmar compras automáticamente',exact:true});
  assert.equal(await mercadona.isChecked(),false);assert.equal(await options.getByRole('switch',{name:'Mostrar tienda en el catálogo',exact:true}).count(),1);
  await mercadona.check();await page.waitForFunction(()=>window.listSettings.receipt_confirmation?.mercadona==='automatic');
  assert.equal(await page.evaluate(()=>window.listSettings.receipt_confirmation.lidl),'automatic');
  await page.evaluate(()=>{window.failReceiptConfirmation=true;});await mercadona.click();await options.getByRole('alert').filter({hasText:'No se pudo guardar la confirmación'}).waitFor();
  assert.equal(await mercadona.isChecked(),true);await page.evaluate(()=>{window.failReceiptConfirmation=false;});
  for(const width of [1280,390,320]){await page.setViewportSize({width,height:844});assert.ok(await options.evaluate(el=>el.scrollWidth<=el.clientWidth+1));await page.screenshot({path:'test-results/store-confirmation-switch-'+width+'.png'});}
  await options.getByRole('button',{name:'Cerrar ventana',exact:true}).click();await page.reload();
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();await settings.getByRole('button',{name:'Tiendas',exact:true}).click();
  await source.getByRole('button',{name:'Configurar catálogo de Mercadona',exact:true}).click();assert.equal(await mercadona.isChecked(),true);
  await mercadona.uncheck();await page.waitForFunction(()=>window.listSettings.receipt_confirmation?.mercadona==='manual');
  assert.equal(await page.evaluate(()=>window.listSettings.receipt_confirmation.lidl),'automatic');
  await options.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
  await settings.locator('#configure-carrefour').click();const carrefour=settings.locator('#carrefour-dialog').getByRole('switch',{name:'Confirmar compras automáticamente',exact:true});assert.equal(await carrefour.isChecked(),false);
  await page.evaluate(()=>{window.testPanel._hass={...window.testPanel._hass,user:{is_admin:false}};window.testPanel._renderData();});
  assert.equal(await carrefour.isDisabled(),true);
  await context.close();
}

async function checkRepeatedReceiptProduct(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Analítica',exact:true}).click();const purchases=page.locator('isl-dev-purchases');
  await purchases.locator('#ticket-file').waitFor({state:'attached'});
  await purchases.evaluate(el=>{
    const products=[{id:'pan',name:'Pan',unit:'uds',refill_quantity:1,stock_id:'',commercial_references:[]}];
    const receipt={id:'two-breads',store:'carrefour',store_name:'Carrefour',purchased_at:new Date().toISOString(),total:6,lines:[
      {id:'0',description:'PAN 500 G',ean:'8410199023094',count:1,unit_price:2,amount:2,pack_quantity:500,pack_unit:'g',product_id:'pan',matched:true},
      {id:'1',description:'PAN 1 KG',ean:'4006381333931',count:1,unit_price:4,amount:4,pack_quantity:1,pack_unit:'kg',product_id:'pan',matched:true}]};
    window.catalogProducts=products;window.receiptDraft=structuredClone(receipt);window.stockItems=[];window.receiptOptionsOverride={products,purchases:[]};
    el.openPreview({token:'two-breads',receipt,products,purchases:[]});
  });
  const dialog=purchases.getByRole('dialog',{name:'Revisar ticket',exact:true});
  assert.equal(await dialog.locator('.linked-name').count(),2);
  await dialog.locator('#linked-products-group > summary').click();
  await dialog.getByRole('button',{name:'Vincular producto para PAN 1 KG',exact:true}).click();
  const association=purchases.locator('#association-dialog');
  assert.equal(await association.getByRole('option',{name:'Pan',exact:true}).count(),1);
  await association.getByLabel('Producto del catálogo',{exact:true}).fill('Pan');await association.getByRole('button',{name:'Vincular',exact:true}).click();
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  await dialog.locator('#unregistered-stock-group > summary').click();
  for(const [id,quantity] of [['0','2'],['1','3']]){
    const row=dialog.locator(`[data-line-id="${id}"]`);assert.equal(await row.getByRole('button',{name:'Incluir en Stock: Pan',exact:true}).getAttribute('aria-pressed'),'true');await row.getByRole('spinbutton').fill(quantity);
  }
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  assert.equal(await dialog.locator('.price-line').count(),2);
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();await dialog.getByRole('button',{name:'Confirmar compra',exact:true}).click();await dialog.waitFor({state:'hidden'});
  assert.deepEqual(await page.evaluate(()=>window.lastReceiptConfirmation.lines.map(line=>[line.product_id,line.quantity])),[['pan',2],['pan',3]]);
  assert.equal(await page.evaluate(()=>window.stockItems.filter(item=>item.catalog_product_id==='pan').length),1);
  assert.equal(await page.evaluate(()=>window.stockItems.find(item=>item.catalog_product_id==='pan').quantity),5);
  await context.close();
}

async function checkProductReplenishment(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');
  await catalog.getByRole('button',{name:'Nuevo producto',exact:true}).click();
  const form=catalog.getByRole('dialog',{name:'Nuevo producto',exact:true});
  await form.getByLabel('Nombre del producto',{exact:true}).fill('Reposición de prueba');
  await form.getByRole('button',{name:'Reposición',exact:true}).click();
  assert.deepEqual(await form.locator('#product-automation > details').evaluateAll(blocks=>blocks.map(b=>[b.id,b.open])),[['product-replenishment',false],['product-barcode-codes',false],['product-nfc-codes',false]]);
  assert.equal(await form.locator('[data-product-view="automation"] ha-icon').getAttribute('icon'),'mdi:reload');
  await form.locator('#product-replenishment > summary').click();
  const mode=form.getByRole('combobox',{name:'Reposición automática',exact:true});await mode.waitFor();
  await page.waitForFunction(()=>!document.querySelector('improved-shopping-list-dev-panel').shadowRoot.querySelector('isl-dev-catalog').shadowRoot.querySelector('[data-replenishment="mode"]').disabled);
  assert.equal(await mode.inputValue(),'manual');await mode.selectOption('perishable');
  await form.getByLabel('Días de recurrencia',{exact:true}).fill('9');
  await form.getByLabel('Cantidad predeterminada de reposición',{exact:true}).fill('250');
  assert.equal(await form.getByLabel('Unidades de Stock',{exact:true}).count(),0);
  assert.equal(await form.locator('[data-replenishment=refill_quantity] + [data-stock-unit]').textContent(),'uds');
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  assert.deepEqual(await page.evaluate(()=>window.lastReplenishment.config.mode),'perishable');
  assert.equal(await page.evaluate(()=>window.stockItems.find(item=>item.name==='Reposición de prueba').quantity),0);
  await editCatalogProduct(catalog,'Editar Reposición de prueba');
  const edit=catalog.getByRole('dialog',{name:'Editar producto',exact:true});await edit.getByRole('button',{name:'Reposición',exact:true}).click();
  await edit.locator('#product-replenishment > summary').click();
  const editMode=edit.getByRole('combobox',{name:'Reposición automática',exact:true});
  await page.waitForFunction(()=>!document.querySelector('improved-shopping-list-dev-panel').shadowRoot.querySelector('isl-dev-catalog').shadowRoot.querySelector('[data-replenishment="mode"]').disabled);
  assert.equal(await editMode.inputValue(),'perishable');assert.equal(await edit.getByLabel('Días de recurrencia',{exact:true}).inputValue(),'9');
  await editMode.selectOption('usage');
  await edit.getByLabel('Entidad de consumo',{exact:true}).fill('sensor.lavadora');
  await edit.getByLabel('Estado que representa un uso',{exact:true}).fill('fin');
  await edit.getByLabel('Cantidad consumida por uso',{exact:true}).fill('5');
  await page.screenshot({path:'test-results/product-replenishment-mobile.png',fullPage:true});
  await edit.getByRole('button',{name:'Guardar producto',exact:true}).click();await edit.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.stockItems.find(item=>item.name==='Reposición de prueba').mode),'usage');
  assert.equal(await page.evaluate(()=>window.catalogProducts.find(item=>item.name==='Reposición de prueba').recurrence.enabled),false);
  await catalog.evaluate(el=>{el.readerData={readers:[
    {id:'code-one',name:'Barras uno',kind:'barcode',enabled:true,default_action:'add_list'},
    {id:'code-two',name:'Barras dos',kind:'barcode',enabled:true,default_action:'stock_remove'},
    {id:'nfc-one',name:'NFC uno',kind:'nfc',enabled:true,default_action:'stock_add'}]};});
  await catalog.getByRole('button',{name:'Nuevo producto',exact:true}).click();
  await form.getByLabel('Nombre del producto',{exact:true}).fill('Acciones de prueba');
  await form.getByRole('button',{name:'Reposición',exact:true}).click();
  await form.locator('#product-barcode-codes > summary').click();
  assert.equal(await form.getByLabel('Barras uno',{exact:true}).inputValue(),'default');
  await form.getByLabel('Barras uno',{exact:true}).selectOption('none');
  await form.getByLabel('Lector para Códigos de barras/QR',{exact:true}).selectOption('code-two');
  assert.equal(await form.getByLabel('Barras dos',{exact:true}).inputValue(),'default');
  await form.getByLabel('Lector para Códigos de barras/QR',{exact:true}).selectOption('code-one');
  assert.equal(await form.getByLabel('Barras uno',{exact:true}).inputValue(),'none');
  await form.locator('#product-nfc-codes > summary').click();
  assert.equal(await form.getByLabel('NFC uno',{exact:true}).inputValue(),'default');
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  assert.deepEqual(await page.evaluate(()=>window.catalogProducts.find(item=>item.name==='Acciones de prueba').reader_actions),{'code-one':'none'});
  await context.close();
}

async function checkReplenishmentLayout(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.addInitScript(()=>{
    localStorage.setItem('settings-fixture',JSON.stringify({entities:['todo.bring'],primary_entity:'todo.bring'}));
    localStorage.setItem('catalog-fixture',JSON.stringify([{id:'pavo-layout',revision:1,name:'Pavo',category:'',image_url:'',icon:'',price:null,currency:'EUR',tags:[],barcodes:[],nfc_tags:[],reader_actions:{},commercial_references:[],recurrence:{enabled:false,days:7},purchase_unit:'uds'}]));
    localStorage.setItem('stock-fixture',JSON.stringify([{id:'pavo-stock',revision:1,config_revision:1,catalog_product_id:'pavo-layout',name:'Pavo',quantity:250,unit:'g',mode:'usage',days:7,refill_quantity:500,reorder_enabled:true,reorder_at:50,reorder_percent:0,usage_entity:'sensor.lavadora',usage_state:'fin',usage_amount:5,list_entity:'todo.bring',configured:true}]));
  });
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');await editCatalogProduct(catalog,'Editar Pavo');
  const form=catalog.getByRole('dialog',{name:'Editar producto',exact:true});await form.getByRole('button',{name:'Reposición',exact:true}).click();await form.locator('#product-replenishment > summary').click();
  const mode=form.getByRole('combobox',{name:'Reposición automática',exact:true});await mode.selectOption('usage');
  assert.equal(await form.getByLabel('Mínimo (%)',{exact:true}).inputValue(),'10');
  assert.equal(await form.locator('[data-replenishment=refill_quantity] + [data-stock-unit]').textContent(),'g');
  assert.equal(await form.locator('[data-replenishment=unit]').count(),0);
  assert.equal(await form.locator('#replenishment-list').isVisible(),false);
  for(const value of ['usage','perishable']){
    await mode.selectOption(value);
    for(const width of [1280,390,320]){
      await page.setViewportSize({width,height:844});
      assert.equal(await form.locator('#product-replenishment').evaluate(root=>root.scrollWidth<=root.clientWidth+1),true);
      const first=value==='usage'?'#replenishment-usage':'#replenishment-days';
      assert.equal(await form.locator('#replenishment-fields').evaluate((root,selector)=>Boolean(root.querySelector(selector).compareDocumentPosition(root.querySelector('[data-replenishment=refill_quantity]'))&Node.DOCUMENT_POSITION_FOLLOWING),first),true);
      assert.equal(await form.locator('#replenishment-minimum').evaluate(row=>{
        const label=row.querySelector('label').getBoundingClientRect(),field=row.querySelector('.replenishment-number').getBoundingClientRect();
        return field.left>=label.right-1&&Math.abs((label.top+label.bottom)-(field.top+field.bottom))<3;
      }),true);
      if(value==='perishable')assert.equal(await form.locator('#replenishment-days').evaluate(row=>{
        const field=row.querySelector('input').getBoundingClientRect(),parent=row.getBoundingClientRect();return Math.abs(field.right-parent.right)<2&&field.left>parent.left;
      }),true);
    }
  }
  await page.screenshot({path:'test-results/replenishment-layout-mobile.png',fullPage:true});
  await mode.selectOption('usage');await form.getByLabel('Mínimo (%)',{exact:true}).fill('20');
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  assert.deepEqual(await page.evaluate(()=>{const c=window.lastReplenishment.config;return [c.unit,c.reorder_basis,c.reorder_percent,c.list_entity];}),['g','percent',20,'todo.bring']);
  assert.equal(await page.evaluate(()=>window.stockItems[0].quantity),250);
  await page.evaluate(()=>{window.listSettings.entities=['todo.bring','todo.local'];window.emitSettings();});
  await editCatalogProduct(catalog,'Editar Pavo');await form.getByRole('button',{name:'Reposición',exact:true}).click();await form.locator('#product-replenishment > summary').click();
  await form.getByLabel('Lista para reponer',{exact:true}).selectOption('todo.local');
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.lastReplenishment.config.list_entity),'todo.local');
  await editCatalogProduct(catalog,'Editar Pavo');await form.getByRole('button',{name:'Reposición',exact:true}).click();await form.locator('#product-replenishment > summary').click();
  await mode.selectOption('manual');await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  await editCatalogProduct(catalog,'Editar Pavo');await form.getByRole('button',{name:'Reposición',exact:true}).click();await form.locator('#product-replenishment > summary').click();
  await mode.selectOption('usage');assert.equal(await form.getByLabel('Mínimo (%)',{exact:true}).inputValue(),'20');
  await context.close();
}

async function checkStockEditor(browser,url,errors){
    // Stock editor, units, modes, row-only controls, persistence and permissions.
    const stockContext=await browser.newContext({viewport:{width:1280,height:960}});
    await stockContext.addInitScript(()=>localStorage.setItem('catalog-fixture',JSON.stringify([{id:'stock-cacao',revision:1,name:'Cacao',category:'',tags:[],barcode:'',barcodes:[],nfc_tags:[],image_url:'',icon:'mdi:food',price:null,currency:'EUR'}])));
    const stockPage=await stockContext.newPage();stockPage.on('pageerror',error=>errors.push(error.message));
    await stockPage.goto(url);await stockPage.getByRole('button',{name:'Stock',exact:true}).click();
    const stockInput=stockPage.locator('#product-input');
    assert.equal(await stockInput.isVisible(),false);
    assert.equal(await stockPage.locator('#add-button').isVisible(),false);
    assert.equal(await stockPage.getByRole('button',{name:'Subir ticket',exact:true}).isVisible(),false);
    assert.equal(await stockPage.locator('#stock-heading h2').count(),0);
    await stockPage.getByRole('button',{name:'Añadir producto al stock',exact:true}).click();
    const stockAdd=stockPage.getByRole('dialog',{name:'Añadir producto al stock',exact:true});
    await stockAdd.getByLabel('Nombre del producto',{exact:true}).fill('Cacao');
    await stockPage.evaluate(()=>{window.failStock=true;});
    await stockAdd.getByRole('button',{name:'Añadir',exact:true}).click();
    await stockAdd.locator('#stock-add-error').filter({hasText:'No se ha podido guardar el stock'}).waitFor();
    assert.equal(await stockPage.evaluate(()=>window.stockItems.length),0);
    await stockPage.evaluate(()=>{window.failStock=false;});
    await stockAdd.getByLabel('Nombre del producto',{exact:true}).press('Enter');
    await stockAdd.waitFor({state:'hidden'});
    const stockCard=stockPage.locator('#stock-items li').filter({hasText:'Cacao'});
    await stockCard.getByLabel('Stock de Cacao: 1 uds',{exact:true}).waitFor();
    assert.equal(await stockPage.locator('#stock-count, #stock-units').count(),0);
    assert.equal(await stockPage.getByRole('button',{name:'Ordenar alfabéticamente',exact:true}).isVisible(),true);
    assert.equal(await stockCard.locator('.stock-controls, .stock-tools').count(),0);
    assert.equal(await stockCard.locator('.item').evaluate(node=>getComputedStyle(node).backgroundImage),'linear-gradient(rgb(245, 154, 35), rgb(198, 91, 12))');
    await selectList(stockPage,'todo.local');
    await stockCard.getByRole('button',{name:'Configurar stock de Cacao',exact:true}).click();
    const stockEditor=stockPage.getByRole('dialog',{name:'Cacao · Stock',exact:true}),stockForm=stockEditor.locator('form');
    assert.equal(await stockForm.getByLabel('Lista para reponer',{exact:true}).isVisible(),true);
    await stockPage.evaluate(()=>{const panel=window.testPanel;window.stockEditorLists=panel._settings.entities;window.stockEditorGateways=panel._settings.gatewayLists;panel._settings.entities=['todo.local'];panel._settings.gatewayLists=[{entity_id:'todo.bring',target_entity:'todo.local'}];panel._updateStockForm();});
    assert.equal(await stockForm.getByLabel('Lista para reponer',{exact:true}).isVisible(),false);
    assert.equal(await stockForm.getByLabel('Lista para reponer',{exact:true}).inputValue(),'todo.local');
    await stockPage.evaluate(()=>{const panel=window.testPanel;panel._settings.entities=window.stockEditorLists;panel._settings.gatewayLists=window.stockEditorGateways;panel._updateStockForm();});
    assert.equal(await stockForm.getByLabel('Lista para reponer',{exact:true}).isVisible(),true);
    for(const control of [stockForm.getByLabel('Stock actual',{exact:true}),stockForm.getByLabel('Unidades',{exact:true})])assert.equal(await control.evaluate(node=>getComputedStyle(node).textAlign),'center');
    await stockForm.getByRole('button',{name:'Incrementar stock',exact:true}).click();
    assert.equal(await stockForm.getByLabel('Stock actual',{exact:true}).inputValue(),'2');
    await stockForm.getByRole('button',{name:'Disminuir stock',exact:true}).click();
    await stockForm.getByLabel('Stock actual',{exact:true}).fill('3');
    await stockForm.getByLabel('Unidades',{exact:true}).selectOption('custom');
    await stockForm.getByLabel('Unidad personalizada',{exact:true}).fill('Latas');
    await stockForm.getByLabel('Control del stock',{exact:true}).selectOption('usage');
    assert.equal(await stockForm.locator('select[name="mode"] option:checked').textContent(),'Consumo registrado');
    await stockForm.getByLabel('Entidad de consumo',{exact:true}).fill('binary_sensor.lavadora');
    await stockForm.getByLabel('Estado que representa un uso',{exact:true}).fill('on');
    await stockForm.getByLabel('Cantidad consumida por uso',{exact:true}).fill('1');
    await stockForm.getByLabel('Cantidad predeterminada de reposición',{exact:true}).fill('4');
    assert.equal(await stockForm.getByRole('progressbar',{name:'Stock disponible'}).getAttribute('aria-valuenow'),'100');
    assert.equal(await stockForm.locator('#stock-editor-media ha-icon').getAttribute('icon'),'mdi:food');
    await stockForm.getByLabel('Añadir a la lista cuando el stock llegue al mínimo',{exact:true}).check();
    await stockForm.getByLabel('Stock mínimo',{exact:true}).fill('1');
    assert.equal(await stockForm.getByLabel('Lista para reponer',{exact:true}).inputValue(),'todo.local');
    await stockForm.getByRole('button',{name:'Guardar',exact:true}).click();await stockEditor.waitFor({state:'hidden'});
    await stockCard.getByLabel('Stock de Cacao: 3 Latas',{exact:true}).waitFor();
    assert.equal(await stockCard.getByRole('progressbar',{name:'Stock restante'}).getAttribute('aria-valuenow'),'100');
    assert.equal(await stockCard.locator('.stock-progress').evaluate(node=>node.style.getPropertyValue('--stock-remaining')),'100%');
    assert.deepEqual(await stockPage.evaluate(()=>({mode:window.stockItems[0].mode,unit:window.stockItems[0].unit,usage_amount:window.stockItems[0].usage_amount,refill_quantity:window.stockItems[0].refill_quantity})),{mode:'usage',unit:'Latas',usage_amount:1,refill_quantity:4});
    await stockCard.getByRole('button',{name:'Configurar stock de Cacao',exact:true}).click();
    await stockForm.getByLabel('Control del stock',{exact:true}).selectOption('perishable');
    await stockForm.getByLabel('Caduca cada cuántos días desde la compra',{exact:true}).fill('3');
    await stockForm.getByLabel('Porcentaje mínimo restante (%)',{exact:true}).fill('25');
    assert.equal(await stockForm.getByLabel('Porcentaje mínimo restante (%)',{exact:true}).getAttribute('max'),'100');
    assert.equal(await stockForm.locator('#stock-recurrence-help').count(),0);
    assert.equal(await stockForm.locator('#stock-usage-fields').isVisible(),false);
    for(const width of [390,320]){
      await stockPage.setViewportSize({width,height:844});
      assert.ok(await stockEditor.evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth+1));
      assert.ok(await stockForm.locator('.stock-expiry-refill').evaluate(row=>{
        const [days,refill]=row.querySelectorAll('input');
        return Math.abs(days.getBoundingClientRect().top-refill.getBoundingClientRect().top)<1;
      }));
      assert.ok(await stockForm.locator('.stock-reorder-row').evaluate(row=>{
        const [check,minimum]=row.querySelectorAll('label');
        return check.getBoundingClientRect().right<=minimum.getBoundingClientRect().left && Math.abs(check.getBoundingClientRect().top+check.getBoundingClientRect().height/2-minimum.getBoundingClientRect().top-minimum.getBoundingClientRect().height/2)<1;
      }));
      assert.ok(await stockForm.locator('.dialog-actions').evaluate(row=>{const [a,b]=[...row.children].map(n=>n.getBoundingClientRect());return Math.abs(a.width-b.width)<1&&Math.abs(a.top-b.top)<1;}));
      await stockPage.screenshot({path:'test-results/stock-editor-'+width+'.png',fullPage:true});
    }
    await stockForm.getByRole('button',{name:'Guardar',exact:true}).click();await stockEditor.waitFor({state:'hidden'});
    assert.equal(await stockPage.evaluate(()=>window.stockItems[0].reorder_percent),25);
    await stockPage.evaluate(()=>{
      const item=window.stockItems[0];item.quantity=3;item.full_quantity=4;item.expires_at=Date.now()/1000+item.days*86400;window.emitStock();
    });
    assert.equal(await stockCard.getByRole('progressbar',{name:'Stock restante'}).getAttribute('aria-valuenow'),'75');
    const highColor=await stockCard.locator('.item').evaluate(node=>getComputedStyle(node,'::before').backgroundImage);
    await stockPage.evaluate(()=>{window.stockItems[0].quantity=1;window.emitStock();});
    assert.equal(await stockCard.getByRole('progressbar',{name:'Stock restante'}).getAttribute('aria-valuenow'),'25');
    assert.notEqual(await stockCard.locator('.item').evaluate(node=>getComputedStyle(node,'::before').backgroundImage),highColor);
    await stockPage.evaluate(()=>{Object.assign(window.stockItems[0],{quantity:20,full_quantity:250,refill_quantity:250,unit:'g'});window.emitStock();});
    assert.equal(await stockCard.getByRole('progressbar',{name:'Stock restante'}).getAttribute('aria-valuenow'),'8');
    await stockPage.screenshot({path:'test-results/stock-perishable-eight-percent.png',fullPage:true});
    await stockPage.evaluate(()=>{Object.assign(window.stockItems[0],{quantity:2.5,full_quantity:4,refill_quantity:4,unit:'Latas'});window.emitStock();});
    await stockPage.setViewportSize({width:1280,height:960});
    await stockPage.getByRole('button',{name:'Cambiar a vista de filas',exact:true}).click();
    assert.ok(await stockCard.evaluate(card=>{
      const open=card.querySelector('.stock-open').getBoundingClientRect(),controls=card.querySelector('.stock-controls').getBoundingClientRect();
      return open.right<=controls.left && Math.abs((open.top+open.bottom-controls.top-controls.bottom)/2)<1;
    }));
    await stockCard.getByRole('button',{name:'Añadir una unidad de Cacao',exact:true}).click();
    await stockCard.getByLabel('Stock de Cacao: 4 Latas',{exact:true}).waitFor();
    await stockPage.evaluate(()=>{window.failStock=true;});
    await stockCard.getByRole('button',{name:'Añadir una unidad de Cacao',exact:true}).click();
    await stockPage.getByRole('alert').filter({hasText:'No se ha podido guardar el stock'}).waitFor();
    assert.equal(await stockPage.evaluate(()=>window.stockItems[0].quantity),3.5);
    await stockPage.evaluate(()=>{window.failStock=false;});
    for(let index=0;index<4;index++)await stockCard.getByRole('button',{name:'Quitar una unidad de Cacao',exact:true}).click();
    await stockCard.getByLabel('Stock de Cacao: 0 Latas',{exact:true}).waitFor();
    assert.equal(await stockCard.getByRole('button',{name:'Quitar una unidad de Cacao',exact:true}).isDisabled(),true);
    await stockPage.getByRole('button',{name:'Añadir producto al stock',exact:true}).click();
    await stockAdd.getByLabel('Nombre del producto',{exact:true}).fill('Producto sin catálogo');
    await stockAdd.getByRole('button',{name:'Añadir',exact:true}).click();
    await stockAdd.waitFor({state:'hidden'});
    await stockPage.reload();await stockPage.getByRole('button',{name:'Stock',exact:true}).click();
    await stockCard.getByLabel('Stock de Cacao: 0 Latas',{exact:true}).waitFor();
    assert.equal(await stockPage.evaluate(()=>window.stockItems[0].mode),'perishable');
    for(const width of [1280,390,320]){
      await stockPage.setViewportSize({width,height:844});
      assert.ok(await stockPage.locator('#stock-card').evaluate(node=>node.scrollWidth<=node.clientWidth+1));
      assert.equal(await stockCard.locator('.stock-controls').isVisible(),width>650);
      assert.ok(await stockPage.locator('#stock-heading').evaluate(node=>{
        const tabs=node.querySelector('.stock-tabs').getBoundingClientRect(),actions=node.querySelector('#stock-actions').getBoundingClientRect();
        return (tabs.bottom<=actions.top||tabs.right<=actions.left&&Math.abs((tabs.top+tabs.bottom-actions.top-actions.bottom)/2)<2)&&node.scrollWidth<=node.clientWidth+1;
      }));
      await stockPage.screenshot({path:'test-results/stock-rows-'+width+'.png',fullPage:true});
    }
    await stockPage.getByRole('button',{name:'Cambiar a vista de cuadrícula',exact:true}).click();
    assert.equal(await stockCard.locator('.stock-controls, .stock-tools').count(),0);
    await stockPage.screenshot({path:'test-results/stock-grid-mobile.png',fullPage:true});
    assert.deepEqual(await stockPage.locator('#stock-items .summary').allTextContents(),['Cacao','Producto sin catálogo']);
    await stockPage.getByRole('button',{name:'Ordenar alfabéticamente',exact:true}).click();
    // A second item sorts before Cacao alphabetically but after it by remaining stock.
    await stockPage.evaluate(()=>{window.stockItems[1].name='Arroz';window.emitStock();});
    assert.deepEqual(await stockPage.locator('#stock-items .summary').allTextContents(),['Arroz','Cacao']);
    await stockPage.getByRole('button',{name:'Agrupar por categorías',exact:true}).click();
    await stockPage.getByRole('button',{name:'Ordenar por menor stock',exact:true}).click();
    assert.deepEqual(await stockPage.locator('#stock-items .summary').allTextContents(),['Cacao','Arroz']);
    await stockPage.reload();await stockPage.getByRole('button',{name:'Stock',exact:true}).click();
    assert.equal(await stockPage.getByRole('button',{name:'Ordenar alfabéticamente',exact:true}).isVisible(),true);
    assert.equal(await stockCard.getByRole('progressbar',{name:'Stock restante'}).getAttribute('aria-valuenow'),'0');
    await stockCard.getByRole('button',{name:'Configurar stock de Cacao',exact:true}).click();
    await stockForm.getByRole('button',{name:'Eliminar',exact:true}).click();
    const stockDelete=stockPage.getByRole('dialog',{name:'Eliminar de Stock',exact:true});
    await stockDelete.getByRole('button',{name:'Cancelar',exact:true}).click();
    assert.equal(await stockPage.locator('#stock-items li').count(),2);
    await stockForm.getByRole('button',{name:'Eliminar',exact:true}).click();
    await stockDelete.getByRole('button',{name:'Eliminar producto',exact:true}).click();
    await stockCard.waitFor({state:'hidden'});await stockEditor.waitFor({state:'hidden'});
    assert.equal(await stockPage.evaluate(()=>window.catalogProducts.length),1);
    await stockPage.getByRole('button',{name:'Cambiar a vista de filas',exact:true}).click();
    await stockPage.evaluate(()=>{const panel=window.testPanel;panel.hass={...panel._hass,user:{is_admin:false}};});
    assert.equal(await stockInput.isDisabled(),true);
    assert.equal(await stockPage.locator('#stock-items [data-stock-action="increase"]').isDisabled(),true);
    await stockPage.locator('#stock-items .stock-open').click();
    assert.equal(await stockPage.locator('#save-stock-config').isDisabled(),true);
    await stockContext.close();
}

async function checkShoppingReceipt(browser,url,errors){
    const receiptContext=await browser.newContext({viewport:{width:390,height:844}});
    for (const domain of ['https://images.seeklogo.com/**','https://almeria.online/**']) await receiptContext.route(domain,route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="14" fill="green"/></svg>'}));
    await receiptContext.addInitScript(()=>{
      localStorage.setItem('settings-fixture',JSON.stringify({entities:['todo.bring','todo.local'],primary_entity:'todo.bring',favorite_store:'carrefour',stores:{alcampo:{enabled:true},carrefour:{enabled:true},mercadona:{enabled:false},dia:{enabled:true}}}));
      localStorage.setItem('catalog-fixture',JSON.stringify([
        {id:'ticket-cacao',name:'Cacao',price:99},{id:'ticket-milk',name:'Leche entera',price:99},{id:'ticket-rice',name:'Arroz',price:99}
      ].map(product=>({...product,revision:1,currency:'EUR',category:'',tags:[],barcode:'',barcodes:[],nfc_tags:[],image_url:'',icon:''}))));
      window.storePriceFixture=[
        {catalog_product_id:'ticket-cacao',store:'alcampo',price:'2.10',currency:'EUR',checked_at:1},
        {catalog_product_id:'ticket-cacao',store:'alcampo',price:'1.10',currency:'EUR',checked_at:2},
        {catalog_product_id:'ticket-milk',store:'alcampo',price:'0.20',currency:'EUR',checked_at:2},
        {catalog_product_id:'ticket-cacao',store:'carrefour',price:'0.50',currency:'EUR',checked_at:2},
        {catalog_product_id:'ticket-milk',store:'mercadona',price:'0.01',currency:'EUR',checked_at:2},
        {catalog_product_id:'ticket-rice',store:'dia',price:'0.01',currency:'EUR',checked_at:2}
      ];
    });
    const receiptPage=await receiptContext.newPage();
    receiptPage.on('pageerror',error=>errors.push(error.message));
    await receiptPage.goto(url);
    await receiptPage.locator('#pending-total').filter({hasText:'1,30'}).waitFor();
    assert.deepEqual(await receiptPage.locator('#pending-total').evaluate(node=>[getComputedStyle(node).backgroundColor,getComputedStyle(node).color]),['rgb(255, 255, 255)','rgb(0, 0, 0)']);
    assert.equal(await receiptPage.locator('#pending-total img').getAttribute('alt'),'Alcampo');
    await receiptPage.locator('#pending-total').press('Enter');
    const receipt=receiptPage.locator('#receipt');
    await receipt.waitFor();
    await receiptPage.evaluate(()=>{window.testPanel.style.setProperty('--card-background-color','#28354b');window.testPanel.style.setProperty('--primary-text-color','#f1f5f8');});
    assert.deepEqual(await receipt.locator('.receipt-paper').evaluate(node=>[getComputedStyle(node).backgroundColor,getComputedStyle(node).color]),['rgb(255, 255, 255)','rgb(32, 38, 46)']);
    assert.equal(await receipt.locator('.receipt-heading h3').textContent(),'Lista de la compra');
    assert.equal(await receiptPage.locator('#pending-count').evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(238, 82, 79)');
    assert.deepEqual(await receipt.locator('.receipt-stores button').evaluateAll(nodes=>nodes.map(node=>node.dataset.receiptStore)),['alcampo','mercadona','carrefour']);
    assert.match(await receipt.locator('[data-receipt-store="alcampo"]').textContent(),/1,30\s*€ \(2\/2\)/);
    assert.equal(await receipt.locator('.receipt-hint').count(),0);
    assert.deepEqual(await receipt.locator('.receipt-known .receipt-name').allTextContents(),['Cacao','Leche entera']);
    assert.match(await receipt.locator('.receipt-total').textContent(),/1,30/);
    assert.equal(await receiptPage.locator('#completed-details').isVisible(),false);
    await receipt.locator('[data-receipt-store="carrefour"]').click();
    assert.match(await receipt.locator('.receipt-total').textContent(),/0,50/);
    assert.deepEqual(await receipt.locator('.receipt-missing .receipt-name').allTextContents(),['Leche entera']);
    assert.equal(await receipt.locator('.receipt-missing').isVisible(),false);
    await receipt.locator('.receipt-unknown summary').click();
    assert.equal(await receipt.locator('.receipt-missing').isVisible(),true);
    await receiptPage.evaluate(()=>window.testPanel._renderData());
    assert.equal(await receipt.locator('.receipt-missing').isVisible(),true);
    assert.equal(await receiptPage.locator('#pending-total img').getAttribute('alt'),'Carrefour');
    for(const width of [1280,390,320]){
      await receiptPage.setViewportSize({width,height:844});
      assert.ok(await receipt.evaluate(node=>node.scrollWidth<=node.clientWidth));
      assert.ok(await receipt.locator('.receipt-row').evaluateAll(nodes=>nodes.every(node=>node.querySelector('.receipt-name').getBoundingClientRect().right<=node.querySelector('.receipt-price').getBoundingClientRect().left)));
      await receiptPage.screenshot({path:`test-results/list-receipt-${width}.png`,fullPage:true});
    }
    await receiptPage.locator('#pending-count').click();
    assert.equal(await receipt.isVisible(),false);
    await receiptPage.getByRole('button',{name:'Marcar como comprado: Cacao',exact:true}).click();
    await receiptPage.locator('#pending-total').filter({hasText:'0,01'}).waitFor();
    assert.equal(await receiptPage.locator('#pending-total img').getAttribute('alt'),'Mercadona');
    await receiptPage.locator('#pending-total').click();
    assert.deepEqual(await receipt.locator('.receipt-known .receipt-name').allTextContents(),['Leche entera']);
    await receiptPage.evaluate(()=>{window.listSettings.stores.alcampo.enabled=false;window.emitSettings();});
    assert.deepEqual(await receipt.locator('.receipt-stores button').evaluateAll(nodes=>nodes.map(node=>node.dataset.receiptStore)),['mercadona','alcampo']);
    await selectList(receiptPage,'todo.local');
    await receipt.locator('.receipt-unknown summary').click();
    await receipt.locator('.receipt-missing').getByText('Detergente',{exact:true}).waitFor();
    assert.match(await receipt.locator('.receipt-total').textContent(),/0,00/);
    // Five eligible shops: coverage wins over a lower subtotal, and only four fit the selector.
    await receiptPage.evaluate(()=>{
      const panel=window.testPanel;
      const stores=['carrefour','alcampo','consum','eroski','lasirena'];
      panel._settings.stores=Object.fromEntries(stores.map(store=>[store,{enabled:true}]));
      panel._rowPrices=stores.flatMap((store,index)=>[
        {catalog_product_id:'ticket-cacao',store,price:10-index,currency:'EUR',checked_at:2},
        ...(index===0?[{catalog_product_id:'ticket-milk',store,price:20,currency:'EUR',checked_at:2}]:[])
      ]);
      const items=[{summary:'Leche entera'},{summary:'Cacao'}];
      const receipts=panel._storeReceipts(items);
      panel._renderReceipt(items,receipts,receipts[0]);
    });
    assert.deepEqual(await receipt.locator('.receipt-stores button').evaluateAll(nodes=>nodes.map(node=>node.dataset.receiptStore)),['carrefour','lasirena','eroski','consum']);
    for(const width of [1280,390,320]){
      await receiptPage.setViewportSize({width,height:844});
      assert.ok(await receipt.evaluate(node=>node.scrollWidth<=node.clientWidth));
      assert.equal(await receipt.locator('.receipt-stores button').evaluateAll(nodes=>new Set(nodes.map(node=>node.getBoundingClientRect().top)).size),1);
      assert.ok(await receipt.locator('.receipt-stores button').evaluateAll(nodes=>nodes.every(node=>node.scrollWidth<=node.clientWidth)));
      await receiptPage.screenshot({path:`test-results/list-receipt-four-stores-${width}.png`,fullPage:true});
    }
    assert.equal(await receiptPage.evaluate(()=>window.calls.some(call=>/refresh_prices|refresh_all_prices|settings\/store_products/.test(call.type??''))),false);
    await selectList(receiptPage,'todo.bring');
    await receiptPage.evaluate(async()=>{
      const panel=window.testPanel,stores=['carrefour','alcampo','consum','eroski','lasirena'];
      await panel._session.setCompleted(panel._session.items.find(item=>item.summary==='Cacao'),false);
      panel._settings.stores=Object.fromEntries(stores.map(store=>[store,{enabled:true}]));
      panel._rowPrices=stores.flatMap((store,index)=>[{catalog_product_id:'ticket-cacao',store,price:10-index,currency:'EUR',checked_at:1800000000},...(index===0?[{catalog_product_id:'ticket-milk',store,price:20,currency:'EUR',checked_at:1800000000}]:[])]);
      panel._renderData();
    });
    await receiptPage.evaluate(()=>{
      const now=Date.now()/1000,stores=['carrefour','alcampo','consum','eroski','lasirena'];
      window.catalogProducts.push({id:'not-in-list',name:'Galletas',revision:1,category:'Despensa',barcodes:[],tags:[],store_links:{}});window.emitCatalog();
      window.comparisonFixture={stores,historical_window_days:30,observations:[
        ...stores.map((store,index)=>({product_id:'ticket-cacao',store,price:10-index,currency:'EUR',ean:'1234567890128',pack_quantity:1,pack_unit:'uds',at:now-2*86400})),
        {product_id:'ticket-cacao',store:'alcampo',price:1,currency:'EUR',ean:'1234567890128',pack_quantity:1,pack_unit:'uds',at:now-3600},
        {product_id:'ticket-milk',store:'carrefour',price:20,currency:'EUR',ean:'4006381333931',at:now-2*86400},
        {product_id:'not-in-list',store:'carrefour',price:1.2,currency:'EUR',pack_quantity:200,pack_unit:'g',at:now-3600},
        {product_id:'not-in-list',store:'alcampo',price:1.5,currency:'EUR',pack_quantity:250,pack_unit:'g',at:now-3600}
      ],purchases:[{id:'comparison-ticket',store:'carrefour',store_name:'Carrefour',at:now-86400,purchased_at:new Date((now-86400)*1000).toISOString(),total:10,shipping:0,discount:0,currency:'EUR',lines:[{id:'line',product_id:'ticket-cacao',description:'CACAO COMERCIAL',count:1,amount:10,ean:'1234567890128'}]}]};
    });
    await receiptPage.getByRole('button',{name:'Analítica',exact:true}).click();
    assert.equal(await receiptPage.getByRole('tab',{name:'Compras',exact:true}).getAttribute('aria-selected'),'true');
    await receiptPage.getByRole('tab',{name:'Comparativa',exact:true}).click();
    const analytics=receiptPage.locator('isl-dev-analytics');
    await analytics.locator('.rank-row').nth(1).waitFor();
    assert.equal(await analytics.locator('.rank-row').count(),2);
    assert.equal(await analytics.locator('tbody tr[data-product-id="not-in-list"]').count(),1);
    assert.equal(await analytics.getByLabel('Lista para comparar',{exact:true}).count(),0);
    assert.equal(await analytics.getByLabel('Buscar producto',{exact:true}).count(),0);
    assert.match(await analytics.locator('tbody tr[data-product-id="not-in-list"]').textContent(),/6,00/);
    for(const width of [1280,390,320]){
      await receiptPage.setViewportSize({width,height:960});
      assert.ok(await analytics.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
      await receiptPage.screenshot({path:'test-results/analytics-catalog-'+width+'.png',fullPage:true});
    }
    assert.equal(await analytics.getByRole('button',{name:'Compras pasadas',exact:true}).count(),0);
    assert.equal(await analytics.locator('tbody tr[data-product-id="ticket-milk"]').count(),0);
    assert.equal(await analytics.locator('.rank-row[data-store="alcampo"]').count(),1);
    assert.equal(await receiptPage.evaluate(()=>window.calls.some(call=>/refresh_prices|refresh_all_prices/.test(call.type??''))),false);
    await receiptContext.close();
}

async function checkCompactProductEditor(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.addInitScript(()=>{
    localStorage.setItem('category-fixture',JSON.stringify([{id:'fresh',revision:1,name:'Frescos',icon:'mdi:leaf',color:'#267052'}]));
    localStorage.setItem('catalog-fixture',JSON.stringify([{id:'pavo',revision:1,name:'Pavo',category:'Frescos',tags:[],price:null,currency:'EUR',barcode:'',barcodes:[],nfc_tags:[],reader_actions:{},image_url:'',icon:'mdi:food-drumstick',notes:'No borrar',store_links:{},commercial_references:[],recurrence:{enabled:false,days:7}}]));
  });
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');await editCatalogProduct(catalog,'Editar Pavo');
  const form=catalog.getByRole('dialog',{name:'Editar producto',exact:true});
  assert.equal(await form.locator('#product-heading-avatar ha-icon').getAttribute('icon'),'mdi:food-drumstick');
  assert.equal(await form.locator('#product-heading-name').textContent(),'Pavo');
  assert.deepEqual(await form.locator('.product-views ha-icon').evaluateAll(icons=>icons.map(icon=>icon.getAttribute('icon'))),['mdi:package-variant-closed','mdi:format-list-text','mdi:reload']);
  await form.getByLabel('Nombre del producto',{exact:true}).fill('Pavo fresco');
  assert.equal(await form.locator('#product-heading-name').textContent(),'Pavo fresco');
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:900});
    for(const name of ['Características','Alternativas','Reposición']){
      await form.getByRole('button',{name,exact:true}).click();
      assert.ok(await form.evaluate(el=>el.scrollWidth<=el.clientWidth+1),name+' overflow at '+width);
      assert.ok(await form.locator('.product-views').evaluate(nav=>[...nav.querySelectorAll('button')].every(button=>{const label=button.querySelector('.tab-label').getBoundingClientRect(),box=button.getBoundingClientRect();return label.right<=box.right+1&&label.left>=box.left-1;})),'Tab labels fit at '+width);
    }
  }
  assert.equal(await form.locator('#product-barcode-codes summary ha-icon').getAttribute('icon'),'mdi:barcode-scan');
  assert.equal(await form.locator('#product-nfc-codes summary ha-icon').getAttribute('icon'),'mdi:nfc-variant');
  const automationSelects=form.locator('[data-replenishment=mode],#barcode-reader-action select,#nfc-reader-action select,#barcode-capture-reader,#nfc-capture-reader');
  assert.equal(await automationSelects.count(),5);
  assert.ok(await automationSelects.evaluateAll(selects=>selects.every(select=>{const css=getComputedStyle(select);return ['Top','Right','Bottom','Left'].every(side=>css['border'+side+'Width']==='1px'&&css['border'+side+'Color']===css.borderTopColor);})));
  await form.getByRole('button',{name:'Características',exact:true}).click();
  await page.screenshot({path:'test-results/compact-product-desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:'test-results/compact-product-mobile.png',fullPage:true});
  const remove=form.getByRole('button',{name:'Eliminar producto',exact:true});
  await form.evaluate(dialog=>{dialog.querySelector('form').style.lineHeight='24px';});
  await remove.evaluate(button=>{button.style.maxWidth='110px';});
  assert.ok(await form.locator('.product-actions').evaluate(node=>{const remove=node.querySelector('#delete-product').getBoundingClientRect(),save=node.querySelector('#save-product').getBoundingClientRect();return remove.right<=save.left&&Math.abs(remove.top-save.top)<1;}));
  assert.equal(await remove.locator('ha-icon').getAttribute('icon'),'mdi:delete');
  assert.equal(await remove.evaluate(button=>getComputedStyle(button).backgroundColor),'rgba(0, 0, 0, 0)');
  assert.ok(await remove.evaluate(button=>{const icon=button.querySelector('ha-icon').getBoundingClientRect(),text=button.querySelector('span').getBoundingClientRect();return Math.abs((icon.top+icon.bottom)-(text.top+text.bottom))<2;}));
  assert.ok(await form.getByLabel('Categoría',{exact:true}).evaluate(select=>{const style=getComputedStyle(select);return ['Top','Right','Bottom','Left'].every(side=>style['border'+side+'Width']==='1px'&&style['border'+side+'Color']===style.borderTopColor);}));
  await remove.click();const confirmation=catalog.getByRole('dialog',{name:'Eliminar producto',exact:true});
  await confirmation.waitFor();assert.equal(await page.evaluate(()=>window.catalogProducts.length),1);
  await confirmation.getByRole('button',{name:'Cancelar',exact:true}).click();await confirmation.waitFor({state:'hidden'});
  assert.equal(await form.getByLabel('Nombre del producto',{exact:true}).inputValue(),'Pavo fresco');
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  assert.deepEqual(await page.evaluate(()=>[window.catalogProducts[0].name,window.catalogProducts[0].icon,window.catalogProducts[0].notes]),['Pavo fresco','mdi:food-drumstick','No borrar']);
  await catalog.getByRole('button',{name:'Nuevo producto',exact:true}).click();
  const fresh=catalog.getByRole('dialog',{name:'Nuevo producto',exact:true});
  await fresh.getByLabel('Categoría',{exact:true}).selectOption('Frescos');
  assert.equal(await fresh.locator('#product-heading-avatar ha-icon').getAttribute('icon'),'mdi:leaf');
  assert.equal(await fresh.getByRole('button',{name:'Eliminar producto',exact:true}).count(),0);
  await fresh.getByRole('button',{name:'Cerrar ventana',exact:true}).click();await context.close();
}

async function checkMealRoutines(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
  await context.route('**/avatars/ana.svg',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="32" fill="#267052"/></svg>'}));
  page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  assert.equal(await page.evaluate(()=>(window.wsRequests??[]).includes('improved_shopping_list_dev/routines/get')),false);
  await page.evaluate(()=>{const panel=window.testPanel;panel.hass={...panel._hass,states:{...panel._hass.states,
    'person.one':{entity_id:'person.one',state:'home',attributes:{friendly_name:'Ana',entity_picture:'/avatars/ana.svg'}},
    'person.two':{entity_id:'person.two',state:'home',attributes:{friendly_name:'Luis'}}}};});
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  assert.equal(await page.locator('isl-dev-settings').getByRole('button',{name:'Rutinas',exact:true}).count(),0);
  await page.getByRole('button',{name:'Stock',exact:true}).click();
  await page.getByRole('tab',{name:'Rutinas',exact:true}).click();
  await page.evaluate(()=>{window.savedRandomUUID=crypto.randomUUID;Object.defineProperty(crypto,'randomUUID',{value:undefined,configurable:true});});
  const routines=page.locator('isl-dev-meal-routines');await routines.getByRole('button',{name:'Nueva rutina',exact:true}).click();
  const routine=routines.getByRole('dialog',{name:'Nueva rutina',exact:true});
  assert.equal(await routine.getByRole('checkbox',{name:'Rutina activada',exact:true}).count(),0);
  assert.equal(await routine.getByText('Comidas',{exact:true}).count(),0);
  assert.equal(await routines.getByRole('button',{name:'Añadir comida',exact:true}).count(),0);
  await routine.getByLabel('Nombre de la rutina',{exact:true}).fill('Comidas en casa');
  await routine.getByRole('checkbox',{name:'Ana',exact:true}).check();await routine.getByRole('checkbox',{name:'Luis',exact:true}).check();
  assert.equal(await routine.getByLabel('Inicio',{exact:true}).inputValue(),'08:30');
  assert.equal(await routine.getByLabel('Fin',{exact:true}).inputValue(),'09:30');
  await routine.getByLabel('Fin',{exact:true}).fill('10:00');
  await routine.getByRole('checkbox',{name:'Domingo',exact:true}).uncheck();
  assert.equal(await routine.locator('.person-choice').count(),2);
  await routine.locator('.person-choice .avatar img').waitFor();
  assert.equal(await routine.locator('.person-choice').filter({hasText:'Luis'}).locator('.avatar').textContent(),'L');
  for(const width of [1280,390,320]){
    await page.setViewportSize({width,height:960});
    assert.ok(await routine.evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth+1));
    assert.ok(await routine.locator('.week').evaluate(row=>row.scrollWidth<=row.clientWidth+1));
    await page.screenshot({path:'test-results/routine-popup-'+width+'.png',fullPage:true});
  }
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>Object.defineProperty(crypto,'randomUUID',{value:window.savedRandomUUID,configurable:true}));
  await routine.getByRole('button',{name:'Guardar rutina',exact:true}).click();await routine.waitFor({state:'hidden'});
  assert.deepEqual(await page.evaluate(()=>window.routinesFixture[0].persons),['person.one','person.two']);
  assert.equal(await page.evaluate(()=>window.routinesFixture[0].meals.length),1);
  assert.equal(await page.evaluate(()=>window.routinesFixture[0].meals[0].days.includes(6)),false);
  assert.deepEqual(await page.evaluate(()=>{const meal=window.routinesFixture[0].meals[0];return [meal.start_time,meal.end_time];}),['08:30','10:00']);
  assert.equal(await page.evaluate(()=>Object.hasOwn(window.routinesFixture[0],'minimum_minutes')),false);
  assert.equal(await routines.getByRole('button',{name:'Guardar comidas',exact:true}).count(),0);
  const originalId=await page.evaluate(()=>window.routinesFixture[0].meals[0].id);
  assert.equal(await routines.locator('.routine-title ha-icon').getAttribute('icon'),'mdi:clock-outline');
  assert.equal(await routines.locator('.routine .delete').count(),0);
  assert.equal(await routines.locator('.routine .avatar').count(),2);
  assert.equal(await routines.locator('.routine .routine-day.selected').count(),6);
  for(const width of [1280,390,320]){
    await page.setViewportSize({width,height:960});
    assert.ok(await routines.locator('.routine').evaluate(card=>card.scrollWidth<=card.clientWidth+1));
    if(width===1280)assert.ok(await routines.locator('.routine').evaluate(card=>{const nodes=[card.querySelector('.routine-title'),card.querySelector('.routine-days'),card.querySelector('.routine-people'),card.querySelector('.actions')].map(n=>n.getBoundingClientRect());return nodes.every(n=>Math.abs((n.top+n.bottom)/2-(nodes[0].top+nodes[0].bottom)/2)<1)&&card.getBoundingClientRect().height<=72;}));
    await page.screenshot({path:'test-results/routine-cards-'+width+'.png',fullPage:true});
  }
  await page.setViewportSize({width:390,height:844});
  await routines.evaluate(el=>{el.savedRoutineRows=structuredClone(el.rows);el.rows[0].meals[0].days=[0,1,2,3,4,5,6];el.render();});
  assert.equal(await routines.locator('.routine-every-day').textContent(),'Todos los días');
  assert.equal(await routines.locator('.routine-person').first().getAttribute('title'),'Ana');
  await routines.evaluate(el=>{el.rows=el.savedRoutineRows;el.render();});
  await routines.locator('.routine-person').first().click();
  const editRoutine=routines.getByRole('dialog',{name:'Editar rutina',exact:true});
  assert.equal(await editRoutine.getByLabel('Fin',{exact:true}).inputValue(),'10:00');
  page.once('dialog',dialog=>dialog.dismiss());await editRoutine.getByRole('button',{name:'Eliminar rutina',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.routinesFixture.length),1);assert.equal(await editRoutine.isVisible(),true);
  await editRoutine.getByRole('button',{name:'Guardar rutina',exact:true}).click();await editRoutine.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.routinesFixture[0].meals[0].id),originalId);
  assert.equal(await routines.getByRole('heading',{name:'Rutinas',exact:true}).count(),1);
  assert.equal(await routines.getByText(/Define quién come en casa/).count(),0);
  const enabled=routines.getByRole('switch',{name:'Activar rutina Comidas en casa',exact:true});
  await enabled.uncheck();await page.waitForFunction(()=>window.routinesFixture[0].enabled===false);
  assert.equal(await routine.isVisible(),false);
  await page.evaluate(()=>{window.failRoutine=true;});await enabled.click();
  await routines.getByRole('status').filter({hasText:'No se ha podido guardar la rutina'}).waitFor();
  assert.equal(await enabled.isChecked(),false);
  await page.evaluate(()=>{window.failRoutine=false;});await enabled.check();await page.waitForFunction(()=>window.routinesFixture[0].enabled===true);
  await routines.getByRole('button',{name:'Nueva rutina',exact:true}).click();
  assert.equal(await routine.getByLabel('Nombre de la rutina',{exact:true}).inputValue(),'');
  assert.equal(await routine.locator('#routines,.routine').count(),0);
  assert.equal(await routine.getByText('Comidas en casa',{exact:true}).count(),0);
  assert.equal(await routine.locator('.meal').count(),0);
  assert.equal(await routine.getByRole('button',{name:'Eliminar rutina',exact:true}).count(),0);
  await routine.getByRole('button',{name:'Cerrar ventana',exact:true}).click();await routine.waitFor({state:'hidden'});

  await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');
  await catalog.getByRole('button',{name:'Nuevo producto',exact:true}).click();
  const product=catalog.getByRole('dialog',{name:'Nuevo producto',exact:true});await product.getByLabel('Nombre del producto',{exact:true}).fill('Chocolate de comidas');
  await product.getByRole('button',{name:'Reposición',exact:true}).click();await product.locator('#product-replenishment > summary').click();
  await product.getByRole('combobox',{name:'Reposición automática',exact:true}).selectOption('meals');
  const meals=product.locator('isl-dev-meal-consumption');await meals.getByText('Comidas en casa',{exact:true}).waitFor();
  await meals.getByRole('checkbox',{name:'Comidas en casa · Franja horaria',exact:true}).check();
  const breakfast=meals.locator('.meal').first();
  await breakfast.getByText('Cantidades distintas por persona',{exact:true}).click();
  await breakfast.getByLabel('Cantidad de Luis en Franja horaria',{exact:true}).fill('2');
  await product.getByRole('button',{name:'Guardar producto',exact:true}).click();await product.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.lastReplenishment.config.mode),'meals');
  assert.equal(await page.evaluate(()=>window.lastReplenishment.config.meal_rules.length),1);
  assert.deepEqual(await page.evaluate(()=>window.lastReplenishment.config.meal_rules[0].person_amounts),{'person.two':2});
  await page.getByRole('button',{name:'Stock',exact:true}).click();
  await page.getByRole('tab',{name:'Stock',exact:true}).click();
  await page.getByRole('button',{name:'Configurar stock de Chocolate de comidas',exact:true}).click();
  const stock=page.getByRole('dialog',{name:'Chocolate de comidas · Stock',exact:true});
  assert.equal(await stock.getByLabel('Control del stock',{exact:true}).inputValue(),'meals');
  const stockMeals=stock.locator('isl-dev-meal-consumption');await stockMeals.getByText('Comidas en casa',{exact:true}).waitFor();
  assert.equal(await stockMeals.locator('#rows > details').first().evaluate(el=>el.open),false);
  await stockMeals.locator('#rows > details > summary').first().click();
  assert.equal(await stockMeals.locator('#rows > details').first().evaluate(el=>el.open),true);
  assert.equal(await stockMeals.getByRole('checkbox',{name:'Comidas en casa · Franja horaria',exact:true}).isChecked(),true);
  await stockMeals.getByLabel('Cantidad por persona en Comidas en casa · Franja horaria',{exact:true}).fill('3');
  await stock.getByRole('button',{name:'Guardar',exact:true}).click();await stock.waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();await editCatalogProduct(catalog,'Editar Chocolate de comidas');
  const edit=catalog.getByRole('dialog',{name:'Editar producto',exact:true});await edit.getByRole('button',{name:'Reposición',exact:true}).click();await edit.locator('#product-replenishment > summary').click();
  const editedMeals=edit.locator('isl-dev-meal-consumption');await editedMeals.getByText('Comidas en casa',{exact:true}).waitFor();
  assert.equal(await editedMeals.getByLabel('Cantidad por persona en Comidas en casa · Franja horaria',{exact:true}).inputValue(),'3');
  await page.screenshot({path:'test-results/meal-product-mobile.png',fullPage:true});
  await edit.getByRole('button',{name:'Cerrar ventana',exact:true}).click();await edit.waitFor({state:'hidden'});
  // Existing multi-window routines retain every schedule and product key.
  await page.evaluate(()=>{const row=window.routinesFixture[0];row.meals.push({...structuredClone(row.meals[0]),id:'legacy_evening',name:'Cena',start_time:'20:00',end_time:'21:00'});});
  await page.getByRole('button',{name:'Stock',exact:true}).click();await page.getByRole('tab',{name:'Rutinas',exact:true}).click();
  await routines.getByRole('button',{name:'Editar Comidas en casa',exact:true}).click();
  assert.equal(await editRoutine.getByLabel('Inicio de franja 2',{exact:true}).inputValue(),'20:00');
  await editRoutine.getByRole('button',{name:'Guardar rutina',exact:true}).click();await editRoutine.waitFor({state:'hidden'});
  assert.deepEqual(await page.evaluate(()=>window.routinesFixture[0].meals.map(m=>m.id)),[originalId,'legacy_evening']);
  await routines.getByRole('button',{name:'Editar Comidas en casa',exact:true}).focus();await page.keyboard.press('Enter');
  await editRoutine.waitFor();page.once('dialog',dialog=>dialog.accept());
  await editRoutine.getByRole('button',{name:'Eliminar rutina',exact:true}).click();await editRoutine.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.routinesFixture.length),0);assert.equal(await routines.locator('.routine').count(),0);
  await routines.evaluate(el=>{el.rows=[
    {id:'dinner',name:'Cena',enabled:true,persons:[],meals:[{start_time:'21:30',end_time:'22:30',days:[0]}]},
    {id:'lunch',name:'Comida',enabled:true,persons:[],meals:[{time:'13:30',days:[0]}]},
    {id:'breakfast',name:'Desayuno',enabled:false,persons:[],meals:[{start_time:'20:00',end_time:'21:00',days:[0]},{start_time:'08:30',end_time:'09:30',days:[0]}]}
  ];el.render();});
  assert.deepEqual(await routines.locator('.routine-title strong').allTextContents(),['Desayuno','Comida','Cena']);
  assert.deepEqual(await routines.evaluate(el=>el.rows.map(row=>row.id)),['dinner','lunch','breakfast']);
  await context.close();
}

async function checkReferenceLogDescriptions(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.evaluate(()=>{window.logFixture.entries=[{id:'fuet',time:new Date().toISOString(),kind:'catalog.products.updated',source:'integration',message:'Producto modificado: Fuet',product:'Fuet',changed_fields:['commercial_references'],reference_changes:[{id:'new-id',store:'carrefour',ean:'8410762005014',action:'updated',added_fields:['reference_id','url'],updated_fields:[],removed_fields:[]}]}];});
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  await page.getByRole('button',{name:'Información',exact:true}).click();
  const settings=page.locator('isl-dev-settings');
  assert.equal(await settings.locator('#settings-view-community').count(),0);
  assert.equal(await settings.getByRole('heading',{name:'Comunidad',exact:true}).isVisible(),true);
  assert.ok(await settings.evaluate(el=>el.shadowRoot.querySelector('#settings-community').compareDocumentPosition(el.shadowRoot.querySelector('isl-dev-logs')) & Node.DOCUMENT_POSITION_FOLLOWING));
  assert.equal(await settings.getByRole('button',{name:'Exportar mi catálogo',exact:true}).isVisible(),true);
  const logs=page.locator('isl-dev-logs');
  await logs.getByText('Alternativa actualizada: Carrefour · EAN 8410762005014 · Añadidos: referencia de la tienda, URL',{exact:true}).waitFor();
  assert.equal(await logs.getByText(/Alternativa retirada|Nueva alternativa|Eliminados:/).count(),0);
  await page.screenshot({path:'test-results/reference-enrichment-log-mobile.png',fullPage:true});
  await context.close();
}

async function checkReceiptPackageFormats(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url);
  await page.getByRole('button',{name:'Analítica',exact:true}).click();
  const purchases=page.locator('isl-dev-purchases');await purchases.locator('#ticket-file').waitFor({state:'attached'});
  await purchases.evaluate(el=>{
    const products=[{id:'coffee',name:'Café',unit:'uds',refill_quantity:1,stock_id:'',commercial_references:[]},{id:'drink',name:'Bebida',unit:'uds',refill_quantity:1,stock_id:'',commercial_references:[]}];
    window.catalogProducts=products;window.optionMetadata={'3017620422003':{content_quantity:500,content_unit:'g'}};
    const receipt={id:'package-test',store:'carrefour',store_name:'Carrefour',purchased_at:new Date().toISOString(),total:28,lines:[
      {id:'0',description:'CAFE',count:2,unit_price:5,amount:10,ean:'3017620422003',product_id:'coffee',matched:true,pack_quantity:null,pack_unit:''},
      {id:'1',description:'PACK 6 X 330 ML',count:3,unit_price:6,amount:18,ean:'4006381333931',product_id:'drink',matched:true,pack_quantity:330,pack_unit:'ml'}]};
    window.receiptDraft=structuredClone(receipt);el.openPreview({token:'package-test',receipt,products,purchases:[]});
  });
  const dialog=purchases.getByRole('dialog',{name:'Revisar ticket',exact:true});
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  const rows=dialog.locator('.price-line');
  assert.equal(await rows.nth(0).getByLabel('Contenido por envase',{exact:true}).inputValue(),'500');
  assert.equal(await rows.nth(1).getByLabel('Contenido por envase',{exact:true}).inputValue(),'1980');
  assert.deepEqual(await page.evaluate(()=>window.nutriCalls),['3017620422003']);
  await dialog.getByRole('button',{name:'Revisar precios',exact:true}).click();await dialog.getByRole('button',{name:'Confirmar compra',exact:true}).click();await dialog.waitFor({state:'hidden'});
  const saved=await page.evaluate(()=>window.lastReceiptConfirmation);
  assert.deepEqual(saved.lines.map(line=>[line.pack_quantity,line.pack_unit]),[[500,'g'],[1980,'ml']]);
  await purchases.locator('#history .ticket-open').first().click();
  await purchases.locator('#purchase-detail').getByRole('button',{name:'Reprocesar datos',exact:true}).click();
  const reprocess=purchases.getByRole('dialog',{name:'Reprocesar ticket',exact:true});
  await reprocess.getByRole('button',{name:'Revisar Lista',exact:true}).waitFor();
  assert.equal(await reprocess.locator('#review-steps').isVisible(),false);
  assert.equal(await reprocess.locator('#stock-only').isVisible(),false);
  await reprocess.locator('.price-line').first().getByLabel('Contenido por envase',{exact:true}).fill('450');
  await reprocess.getByRole('button',{name:'Revisar Lista',exact:true}).click();await reprocess.getByRole('button',{name:'Guardar datos',exact:true}).click();await reprocess.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.lastReceiptReprocess.lines[0].pack_quantity),450);
  assert.equal(await page.evaluate(()=>window.receiptHistory.length),1);
  assert.deepEqual(await page.evaluate(()=>window.lastReceiptConfirmation),saved);
  await page.waitForFunction(()=>!document.querySelector('improved-shopping-list-dev-panel').shadowRoot.querySelector('isl-dev-purchases')._busy);
  await purchases.evaluate(el=>{
    const products=[{id:'cacao',name:'Seitán',unit:'g',refill_quantity:1000,stock_id:'s1',revision:1,commercial_references:[]}];
    window.catalogProducts=products;
    const receipt={id:'weight-test',store:'carrefour',store_name:'Carrefour',purchased_at:new Date().toISOString(),total:2.5,lines:[{id:'0',description:'SEITAN AL PESO',count:1,unit_price:2.5,amount:2.5,product_id:'cacao',matched:true,pack_quantity:null,pack_unit:''}]};
    window.quantityResult={quantity:.5,unit:'kg',estimated:true};window.quantityWait=new Promise(resolve=>window.finishQuantity=resolve);
    window.receiptDraft=structuredClone(receipt);el.openPreview({token:'weight-test',receipt,products,purchases:[]});
    el.shadowRoot.querySelector('dialog').dispatchEvent(new Event('close'));
  });
  assert.equal(await purchases.evaluate(el=>el._draft?.token),'weight-test');
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  const progress=purchases.getByRole('dialog',{name:'Completando cantidades',exact:true});await progress.waitFor();
  assert.equal(await progress.getByRole('progressbar').count(),1);
  await page.screenshot({path:'test-results/receipt-quantity-progress-mobile.png',fullPage:true});
  await page.evaluate(()=>{window.finishQuantity();window.quantityWait=null;});await progress.waitFor({state:'hidden'});
  const quantity=dialog.getByLabel('Cantidad para SEITAN AL PESO',{exact:true});assert.equal(await quantity.inputValue(),'500');
  await dialog.getByText('Cantidad estimada',{exact:true}).waitFor();
  await quantity.fill('475');assert.equal(await dialog.getByText('Cantidad estimada',{exact:true}).count(),0);
  await dialog.getByRole('button',{name:'Revisar reposición',exact:true}).click();await dialog.getByRole('button',{name:'Confirmar compra',exact:true}).click();await dialog.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.lastReceiptConfirmation.lines[0].quantity),475);
  assert.equal(await page.evaluate(()=>window.lastReceiptConfirmation.lines[0].pack_quantity),null);
  assert.equal(await page.evaluate(()=>window.lastReceiptConfirmation.lines[0].quantity_edited),true);
  // After cache expiry, progress opens before the save and new hints can be skipped.
  await purchases.evaluate(el=>{
    for(const entry of el._packageMetadataCache.values())entry.expires=0;
    const products=[{id:'coffee',name:'Café',unit:'uds',refill_quantity:1,stock_id:'',commercial_references:[]}];
    window.catalogProducts=products;window.nutriCalls=[];window.delayNutriCode='3017620422003';
    window.receiptLinkWait=new Promise(resolve=>window.finishReceiptLinks=resolve);
    const receipt={id:'slow-format',store:'carrefour',store_name:'Carrefour',purchased_at:new Date().toISOString(),total:5,lines:[{id:'0',description:'CAFE SIN FORMATO',count:1,unit_price:5,amount:5,ean:'3017620422003',product_id:'coffee',matched:true}]};
    window.receiptDraft=structuredClone(receipt);el.openPreview({token:'slow-format',receipt,products,purchases:[]});
  });
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  const preparing=purchases.locator('#quantity-progress'),skip=preparing.getByRole('button',{name:'Continuar con los datos disponibles',exact:true});
  await preparing.waitFor();assert.equal(await skip.isDisabled(),true);
  await preparing.getByText('Guardando vinculaciones…',{exact:true}).waitFor();
  await page.evaluate(()=>{window.finishReceiptLinks();window.receiptLinkWait=null;});
  await preparing.getByRole('heading',{name:'Completando formatos',exact:true}).waitFor();
  assert.equal(await skip.isEnabled(),true);await skip.click();await preparing.waitFor({state:'hidden'});
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  const format=dialog.getByLabel('Contenido por envase',{exact:true});await format.fill('250');
  await dialog.getByLabel('Unidad de medida',{exact:true}).selectOption('g');
  await page.evaluate(()=>{window.releaseNutri();window.delayNutriCode=null;});
  await page.waitForTimeout(100);assert.equal(await format.inputValue(),'250');
  assert.deepEqual(await page.evaluate(()=>window.nutriCalls),['3017620422003']);
  await dialog.getByRole('button',{name:'Revisar precios',exact:true}).click();await dialog.getByRole('button',{name:'Confirmar compra',exact:true}).click();await dialog.waitFor({state:'hidden'});
  // Skipping a pending estimate stops the remaining lines and never delays confirmation.
  await purchases.evaluate(el=>{
    const products=['a','b'].map(id=>({id,name:id,unit:'g',refill_quantity:1000,stock_id:'s'+id,revision:1,commercial_references:[]}));
    window.catalogProducts=products;window.quantityCalls=[];window.quantityWait=new Promise(resolve=>window.finishQuantity=resolve);
    const receipt={id:'skip-estimates',store:'carrefour',store_name:'Carrefour',purchased_at:new Date().toISOString(),total:5,lines:products.map((p,index)=>({id:String(index),description:p.name,count:1,unit_price:2.5,amount:2.5,product_id:p.id,matched:true}))};
    window.receiptDraft=structuredClone(receipt);el.openPreview({token:'skip-estimates',receipt,products,purchases:[]});
  });
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  await preparing.getByRole('heading',{name:'Completando cantidades',exact:true}).waitFor();
  await skip.click();await preparing.waitFor({state:'hidden'});
  assert.equal(await dialog.getByLabel('Cantidad para a',{exact:true}).inputValue(),'1');
  await dialog.locator('.review-group > summary').click();
  assert.equal(await dialog.getByRole('button',{name:'Incluir en Stock: a',exact:true}).getAttribute('aria-pressed'),'true');
  await dialog.getByRole('button',{name:'Revisar reposición',exact:true}).click();await dialog.getByRole('button',{name:'Confirmar compra',exact:true}).click();await dialog.waitFor({state:'hidden'});
  await page.evaluate(()=>{window.finishQuantity();window.quantityWait=null;});await page.waitForTimeout(100);
  assert.equal(await page.evaluate(()=>window.quantityCalls.length),1);
  assert.equal(await page.evaluate(()=>window.lastReceiptConfirmation.lines[0].quantity),1);
  // A shop pause ends enrichment automatically, retaining completed estimates.
  await purchases.evaluate(el=>{
    const products=['a','b','c'].map(id=>({id,name:id,unit:'g',refill_quantity:1000,stock_id:'',commercial_references:[]}));
    window.catalogProducts=products;window.quantityCalls=[];
    window.quantityResults={'0':{quantity:.5,unit:'kg',estimated:true},'1':{quantity:null,search_paused:true,reason:'Carrefour en pausa'}};
    const receipt={id:'blocked-estimates',store:'carrefour',store_name:'Carrefour',purchased_at:new Date().toISOString(),total:7.5,lines:products.map((p,index)=>({id:String(index),description:p.name,count:1,unit_price:2.5,amount:2.5,product_id:p.id,matched:true}))};
    window.receiptDraft=structuredClone(receipt);el.openPreview({token:'blocked-estimates',receipt,products,purchases:[]});
  });
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  await dialog.getByRole('button',{name:'Volver a vinculación',exact:true}).waitFor();
  assert.equal(await preparing.isVisible(),false);
  assert.deepEqual(await page.evaluate(()=>window.quantityCalls.map(call=>call.line_id)),['0','1']);
  assert.equal(await dialog.getByLabel('Cantidad para a',{exact:true}).inputValue(),'0.5');
  await dialog.getByRole('button',{name:'Volver a vinculación',exact:true}).click();
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  await dialog.getByRole('button',{name:'Volver a vinculación',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.quantityCalls.length),2);
  await dialog.getByRole('button',{name:'Revisar reposición',exact:true}).click();await dialog.getByRole('button',{name:'Confirmar compra',exact:true}).click();await dialog.waitFor({state:'hidden'});
  await page.evaluate(()=>{window.quantityResults=null;});
  // A retained kg rate is editable, and is sent separately from ticket money/weight.
  await purchases.evaluate(el=>{
    const ref={id:'weight-ref',store:'carrefour',reference_id:'R-weight',name:'Al peso',sale_mode:'weight',content_quantity:null,content_unit:'g',content_confirmed:true,
      measure_price:{price:5,quantity:1,unit:'kg',currency:'EUR',checked_at:100,source:'web'},last_price:{price:5,currency:'EUR',checked_at:100}};
    const products=[{id:'cacao',name:'Seitán',unit:'g',refill_quantity:1000,stock_id:'',commercial_references:[ref]}];
    window.catalogProducts=products;
    const receipt={id:'manual-kg-price',store:'carrefour',store_name:'Carrefour',purchased_at:new Date().toISOString(),total:2.5,lines:[{id:'0',description:'AL PESO',reference_id:'R-weight',count:1,unit_price:2.5,amount:2.5,purchased_quantity:.5,purchased_unit:'kg',product_id:'cacao',matched:true}]};
    window.receiptOptionsOverride={products,purchases:[]};
    window.receiptDraft=structuredClone(receipt);el.openPreview({token:'manual-kg-price',receipt,products,purchases:[]});
  });
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  const manualRate=dialog.getByRole('spinbutton',{name:'Precio por kg de Seitán',exact:true}),saveRate=dialog.getByRole('button',{name:'Guardar precio de Seitán',exact:true});
  assert.equal(await manualRate.inputValue(),'5');assert.equal(await manualRate.isEnabled(),true);
  assert.equal(await saveRate.isEnabled(),true);assert.equal(await saveRate.getAttribute('aria-pressed'),'false');
  assert.equal(await dialog.getByText('Se conserva el precio por kg',{exact:true}).count(),0);
  await manualRate.fill('6.25');assert.equal(await saveRate.getAttribute('aria-pressed'),'true');
  await page.screenshot({path:'test-results/receipt-manual-kg-price-mobile.png',fullPage:true});
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  await dialog.getByText(/Precio: 6,25.*kg/).waitFor();
  await dialog.getByRole('button',{name:'Confirmar compra',exact:true}).click();await dialog.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.lastReceiptConfirmation.lines[0].manual_measure_price),6.25);
  assert.equal(await page.evaluate(()=>window.lastReceiptConfirmation.lines[0].save_price),true);
  assert.equal(await page.evaluate(()=>window.receiptDraft.lines[0].amount),2.5);
  assert.equal(await page.evaluate(()=>window.receiptDraft.lines[0].purchased_quantity),.5);
  await page.waitForFunction(()=>!document.querySelector('improved-shopping-list-dev-panel').shadowRoot.querySelector('isl-dev-purchases')._busy);
  await purchases.evaluate(el=>el.openPreview({token:'manual-kg-reprocess',receipt:structuredClone(window.receiptDraft),...window.receiptOptionsOverride,reprocess:true}));
  const reprocessRate=purchases.getByRole('dialog',{name:'Reprocesar ticket',exact:true});
  await reprocessRate.getByRole('spinbutton',{name:'Precio por kg de Seitán',exact:true}).fill('7');
  await reprocessRate.getByRole('button',{name:'Revisar Lista',exact:true}).click();await reprocessRate.getByRole('button',{name:'Guardar datos',exact:true}).click();await reprocessRate.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.lastReceiptReprocess.lines[0].manual_measure_price),7);
  await page.evaluate(()=>{window.receiptOptionsOverride=null;});
  // Reopened receipt proposals arrive with saved links, avoiding quantity calls.
  await page.waitForFunction(()=>!document.querySelector('improved-shopping-list-dev-panel').shadowRoot.querySelector('isl-dev-purchases')._busy);
  await purchases.evaluate(el=>{
    const products=[{id:'cacao',name:'Seitán',unit:'g',refill_quantity:1000,stock_id:'s1',revision:1,commercial_references:[{id:'kg',store:'carrefour',reference_id:'R-weight',content_quantity:null,content_unit:'kg',content_confirmed:true,measure_price:{price:5,quantity:1,unit:'kg',currency:'EUR'}}]}];
    const receipt={id:'cached-quantity',store:'carrefour',store_name:'Carrefour',purchased_at:new Date().toISOString(),total:2.5,lines:[{id:'0',description:'PESO RECUPERADO',reference_id:'R-weight',count:1,unit_price:2.5,amount:2.5,product_id:'cacao',matched:true}]};
    window.catalogProducts=products;window.quantityCalls=[];
    window.receiptOptionsOverride={products,purchases:[{id:'old-refill',item_id:'s1',unit:'g',quantity:250,at:100}],quantity_estimates:{'0':{product_id:'cacao',quantity:.5,unit:'kg',estimated:true}}};
    window.receiptDraft=structuredClone(receipt);el.openPreview({token:'cached-quantity',receipt,products,purchases:[]});
  });
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  const cachedQuantity=dialog.getByLabel('Cantidad para PESO RECUPERADO',{exact:true});
  assert.equal(await cachedQuantity.inputValue(),'500');
  assert.equal(await page.evaluate(()=>window.quantityCalls.length),0);
  await cachedQuantity.fill('475');
  await dialog.getByRole('button',{name:'Volver a vinculación',exact:true}).click();
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  assert.equal(await cachedQuantity.inputValue(),'475');
  assert.equal(await page.evaluate(()=>window.quantityCalls.length),0);
  assert.equal(await dialog.getByText('Relacionar con una compra ya registrada',{exact:true}).count(),0);
  assert.equal(await dialog.getByRole('combobox',{name:'Reposición de PESO RECUPERADO',exact:true}).count(),0);
  await dialog.getByRole('button',{name:'Revisar reposición',exact:true}).click();await dialog.getByRole('button',{name:'Confirmar compra',exact:true}).click();await dialog.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.lastReceiptConfirmation.lines[0].purchase_id),'');
  assert.equal(await page.evaluate(()=>window.lastReceiptConfirmation.lines[0].quantity),475);
  await page.evaluate(()=>{window.receiptOptionsOverride=null;});
  // Package hints survive closing/reopening an unconfirmed receipt.
  await purchases.evaluate(el=>{
    const products=[{id:'format-cache',name:'Formato',unit:'g',refill_quantity:500,stock_id:'',commercial_references:[]}];
    const receipt={id:'format-cache',store:'carrefour',store_name:'Carrefour',purchased_at:new Date().toISOString(),total:2,lines:[{id:'0',description:'FORMATO CACHE',ean:'8410109115543',count:1,amount:2,unit_price:2,product_id:'format-cache',matched:true}]};
    window.optionMetadata={'8410109115543':{content_quantity:500,content_unit:'g'}};window.nutriCalls=[];
    window.catalogProducts=products;window.receiptOptionsOverride={products,purchases:[]};window.receiptDraft=structuredClone(receipt);
    window.formatCachePreview={token:'format-cache',receipt,products,purchases:[]};el.openPreview(structuredClone(window.formatCachePreview));
  });
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  await dialog.getByRole('button',{name:'Volver a vinculación',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.nutriCalls.filter(code=>code==='8410109115543').length),1);
  await dialog.getByRole('button',{name:'Cerrar ventana',exact:true}).click();await dialog.waitFor({state:'hidden'});
  await purchases.evaluate(el=>el.openPreview(structuredClone(window.formatCachePreview)));
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  await dialog.getByRole('button',{name:'Volver a vinculación',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.nutriCalls.filter(code=>code==='8410109115543').length),1);
  assert.equal(await dialog.getByLabel('Cantidad para FORMATO CACHE',{exact:true}).inputValue(),'500');
  await dialog.getByRole('button',{name:'Cerrar ventana',exact:true}).click();await dialog.waitFor({state:'hidden'});
  await page.evaluate(()=>{window.receiptOptionsOverride=null;});
  await context.close();
}

async function checkReferenceFormats(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.addInitScript(()=>{
    window.optionMetadata={'4006381333931':{brand:'Granja de origen',content_quantity:999,content_unit:'g'}};
    const base={revision:1,category:'',tags:[],price:null,currency:'EUR',barcode:'',barcodes:[],nfc_tags:[],reader_actions:{},image_url:'',icon:'',notes:'',store_links:{},recurrence:{enabled:false,days:7}};
    localStorage.setItem('catalog-fixture',JSON.stringify([
      {...base,id:'eggs',name:'Huevos',purchase_unit:'g',unit_quantity:250,quantity_step:50,commercial_references:[{id:'egg12',store:'lidl',name:'HUEVOS 12 UDS',reference_id:'egg12',ean:'1234567890128',url:'',content_quantity:12,content_unit:'uds',content_confirmed:false},
        {id:'egg6',store:'lidl',name:'HUEVOS 6 UDS',reference_id:'egg6',ean:'4006381333931',url:'',content_quantity:6,content_unit:'uds',content_confirmed:true}]},
      {...base,id:'bread',name:'Pan',commercial_references:[]},
    ]));
  });
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();
  const catalog=page.locator('isl-dev-catalog');
  await catalog.getByRole('button',{name:'Cambiar a vista de filas',exact:true}).click();
  assert.deepEqual(await catalog.locator('#catalog-grid .product .title').allTextContents(),['Huevos','Pan']);
  await catalog.getByRole('button',{name:'Editar Huevos',exact:true}).click();
  const dialog=catalog.getByRole('dialog',{name:'Editar producto',exact:true});
  await dialog.getByRole('button',{name:'Alternativas',exact:true}).click();
  assert.equal(await dialog.locator('.commercial-reference').count(),2);
  assert.equal(await dialog.locator('.product-option[open]').count(),0);
  await dialog.locator('.product-alternative > summary').last().getByText('HUEVOS 6 UDS',{exact:true}).waitFor();
  assert.equal(await dialog.getByRole('button',{name:'Alternativas',exact:true}).locator('ha-icon').getAttribute('icon'),'mdi:format-list-text');
  await openStoreOption(dialog.locator('.product-option').first());
  const first=dialog.locator('.commercial-reference').first(),firstCommon=dialog.locator('.product-alternative').first().locator(':scope > .reference-common-fields');
  assert.equal(await dialog.locator('#product-ean-summary').count(),0);
  assert.equal(await first.locator('..').locator('..').locator(':scope > summary .option-ean').textContent(),'EAN: 1234567890128');
  assert.equal(await firstCommon.getByLabel('Contenido por envase',{exact:true}).inputValue(),'12');
  assert.equal(await first.getByLabel('Formato confirmado',{exact:true}).count(),0);
  await firstCommon.getByLabel('Marca',{exact:true}).fill('Granja');
  assert.equal(await dialog.locator('.product-alternative > summary .option-name').first().textContent(),'HUEVOS 12 UDS');
  assert.equal(await dialog.locator('.product-option > summary .store-reference').first().textContent(),'');
  assert.equal(await first.getByLabel('URL de Lidl',{exact:true}).count(),1);
  await first.getByLabel('URL de Lidl',{exact:true}).fill('https://www.lidl.es/p/huevos/p100');
  await page.evaluate(()=>{window.optionLookupFixture={store:'lidl',reference_id:'100',url:'https://www.lidl.es/p/huevos/p100',name:'Huevos frescos 12 uds',brand:'Granja Web',image_url:'https://example.test/product.png',ean:'1234567890128',content_quantity:24,content_unit:'uds',price:2.5,currency:'EUR',checked_at:1800000000,nutriscore:{grade:'a',checked_at:1800000000}};});
  await first.getByRole('button',{name:'Recuperar datos',exact:true}).click();
  await dialog.getByText('Datos recuperados. Guarda el producto para conservarlos.',{exact:true}).waitFor();
  assert.equal(await dialog.locator('.option-thumbnail').count(),0);
  assert.equal(await first.getByLabel('Nombre comercial',{exact:true}).inputValue(),'Huevos frescos 12 uds');
  assert.equal(await firstCommon.getByLabel('Contenido por envase',{exact:true}).inputValue(),'24');
  assert.equal(await dialog.getByLabel('Nombre del producto',{exact:true}).inputValue(),'Huevos');
  assert.equal(await first.getByText(/Último precio:|Precio por unidad de medida:|^ID:/).count(),0);
  assert.equal(await first.locator('.option-open-store').getAttribute('target'),'_blank');
  assert.equal(await first.locator('.option-open-store').getAttribute('href'),'https://www.lidl.es/p/huevos/p100');
  const manualPrice=first.getByLabel('Precio por envase',{exact:true});
  assert.equal(await manualPrice.inputValue(),'2.5');
  await manualPrice.fill('-1');assert.equal(await manualPrice.evaluate(input=>input.validity.valid),false);
  await manualPrice.fill('3.75');
  assert.equal(await manualPrice.inputValue(),'3.75');
  assert.equal(await dialog.locator('.option-nutriscore').count(),0);
  assert.equal(await dialog.locator('#product-nutriscore').count(),0);
  assert.equal(await page.evaluate(()=>window.catalogProducts.find(p=>p.id==='eggs').commercial_references[0].last_price),undefined);
  for(const width of [320,1280]){await page.setViewportSize({width,height:960});assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));}
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'test-results/commercial-references-mobile.png',fullPage:true});
  await dialog.getByRole('button',{name:'Guardar producto',exact:true}).click();await dialog.waitFor({state:'hidden'});
  await page.waitForFunction(()=>window.catalogProducts.find(p=>p.id==='eggs').commercial_references[0].content_confirmed===true);
  assert.deepEqual(await page.evaluate(()=>{const p=window.catalogProducts.find(p=>p.id==='eggs');return [p.purchase_unit,p.unit_quantity,p.quantity_step];}),['g',250,50]);
  assert.equal(await catalog.locator('#catalog-grid .product').count(),2);
  await catalog.getByRole('button',{name:'Editar Huevos',exact:true}).click();
  await dialog.getByRole('button',{name:'Alternativas',exact:true}).click();
  assert.equal(await dialog.locator('.product-option[open]').count(),0);
  await openStoreOption(dialog.locator('.product-option').first());
  assert.equal(await first.getByLabel('Formato confirmado',{exact:true}).count(),0);
  assert.equal(await firstCommon.getByLabel('Marca',{exact:true}).inputValue(),'Granja Web');
  assert.equal(await dialog.locator('.option-thumbnail').count(),0);
  assert.equal(await first.getByLabel('Precio por envase',{exact:true}).inputValue(),'3.75');
  assert.equal(await page.evaluate(()=>window.catalogProducts.find(p=>p.id==='eggs').commercial_references[0].last_price.price),3.75);
  assert.equal(await page.evaluate(()=>window.catalogProducts.find(p=>p.id==='eggs').commercial_references[1].last_price),undefined);
  await page.evaluate(()=>window.failOptionLookup=true);
  await first.getByRole('button',{name:'Recuperar datos',exact:true}).click();
  await first.locator('.option-lookup-feedback').getByText('La web ha rechazado la consulta (HTTP 403).',{exact:true}).waitFor();
  assert.equal(await first.locator('.option-lookup-feedback').getAttribute('data-error'),'true');
  assert.equal(await first.locator('.option-lookup-feedback').evaluate(el=>getComputedStyle(el).color),await dialog.locator('#product-error').evaluate(el=>getComputedStyle(el).color));
  assert.equal(await first.getByLabel('URL de Lidl',{exact:true}).inputValue(),'https://www.lidl.es/p/huevos/p100');
  const correctedUrl='https://www.compraonline.alcampo.es/products/huevos/540978';
  await first.getByLabel('URL de Lidl',{exact:true}).fill(correctedUrl+'?srsltid=tracking');
  await page.evaluate(url=>{window.failOptionLookup=false;window.optionLookupFixture={store:'alcampo',reference_id:'540978',url,name:'Huevos frescos 12 uds',ean:'1234567890128',content_quantity:12,content_unit:'uds'};},correctedUrl);
  await first.getByRole('button',{name:'Recuperar datos',exact:true}).click();
  await dialog.getByText('Opción reclasificada en Alcampo. Datos recuperados. Guarda el producto para conservarlos.',{exact:true}).waitFor();
  const corrected=dialog.locator('.product-option[data-store="alcampo"]');
  await corrected.getByLabel('URL de Alcampo',{exact:true}).waitFor();
  assert.equal(await corrected.getByLabel('URL de Alcampo',{exact:true}).inputValue(),correctedUrl);
  assert.equal(await corrected.getByText(/Último precio:/).count(),0);
  await dialog.getByRole('button',{name:'Guardar producto',exact:true}).click();await dialog.waitFor({state:'hidden'});
  const moved=await page.evaluate(()=>{const p=window.catalogProducts.find(p=>p.id==='eggs');return {ref:p.commercial_references.find(r=>r.store==='alcampo'),links:p.store_links,lidl:p.commercial_references.filter(r=>r.store==='lidl').length};});
  assert.equal(moved.ref.reference_id,'540978');assert.equal(moved.ref.last_price,undefined);assert.equal(moved.links.lidl,undefined);assert.equal(moved.links.alcampo,correctedUrl);assert.equal(moved.lidl,1);
  await catalog.getByRole('button',{name:'Editar Huevos',exact:true}).click();
  await dialog.getByRole('button',{name:'Alternativas',exact:true}).click();
  assert.equal(await dialog.locator('#product-link-store').count(),0);
  await dialog.locator('#product-link-value').fill('R-521002958');
  await dialog.locator('#product-link-value').press('Enter');
  await dialog.locator('#option-lookup-status').getByText('Introduce una URL HTTPS de una tienda compatible.',{exact:true}).waitFor();
  assert.equal(await dialog.locator('#product-link-store').count(),0);
  assert.equal(await dialog.locator('.product-option').count(),2);
  await dialog.locator('#product-link-value').fill(correctedUrl);
  assert.equal(await dialog.locator('#product-link-store').count(),0);
  await dialog.locator('#retrieve-product-data').click();
  await dialog.getByText('Datos recuperados. Guarda el producto para conservarlos.',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.lastOptionLookup.store),'alcampo');
  assert.equal(await dialog.locator('.product-option[data-store="alcampo"]').count(),1);
  for(const width of [320,1280]){await page.setViewportSize({width,height:960});assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));}
  await dialog.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
  await context.close();
}

async function checkLidlReprocessLines(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Analítica',exact:true}).click();const purchases=page.locator('isl-dev-purchases');
  await page.waitForFunction(()=>Boolean(document.querySelector('improved-shopping-list-dev-panel').shadowRoot.querySelector('isl-dev-purchases')?._session));
  await purchases.evaluate(el=>{
    const products=[{id:'cacao',name:'Pan',unit:'uds',refill_quantity:1,stock_id:'',commercial_references:[]},{id:'tomato',name:'Tomate',unit:'g',refill_quantity:500,stock_id:'',commercial_references:[]}];
    const receipt={id:'all-lines',store:'lidl',store_name:'Lidl',purchased_at:new Date().toISOString(),total:2.83,lines:[
      {id:'0',description:'PAN',count:1,unit_price:1,amount:1,reference_id:'12345',product_id:'cacao',matched:true,pack_quantity:null,pack_unit:''},
      {id:'1',description:'TOMATE SWEET',count:1,unit_price:1.83,amount:1.83,reference_id:'83695',product_id:'',matched:false,pack_quantity:null,pack_unit:'',purchased_quantity:.464,purchased_unit:'kg',ticket_measure_price:{price:3.95,quantity:1,unit:'kg',currency:'EUR'}}]};
    el.openPreview({token:'all-lines',receipt,products,purchases:[],reprocess:true});
  });
  const dialog=purchases.getByRole('dialog',{name:'Reprocesar ticket',exact:true});
  await dialog.waitFor();await page.waitForFunction(()=>!document.querySelector('improved-shopping-list-dev-panel').shadowRoot.querySelector('isl-dev-purchases')._busy);
  assert.equal(await dialog.locator('.review-line').count(),2);
  assert.equal(await dialog.getByRole('button',{name:'Crear producto para TOMATE SWEET',exact:true}).count(),1);
  await dialog.getByRole('button',{name:'Vincular producto para TOMATE SWEET',exact:true}).click();
  const association=purchases.getByRole('dialog',{name:'Vincular TOMATE SWEET',exact:true});
  await association.getByLabel('Producto del catálogo',{exact:true}).fill('Tomate');
  await association.getByRole('button',{name:'Vincular',exact:true}).click();
  assert.match(await dialog.locator('.review-line[data-line-id="1"]').textContent(),/3,95.*kg/);
  assert.equal(await dialog.locator('.review-line[data-line-id="1"]').getByLabel('Contenido por envase',{exact:true}).count(),0);
  await dialog.getByRole('button',{name:'Revisar Lista',exact:true}).click();await dialog.getByRole('button',{name:'Guardar datos',exact:true}).click();await dialog.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.lastReceiptReprocess.lines[1].product_id),'tomato');
  assert.equal(await page.evaluate(()=>window.lastReceiptReprocess.lines[1].pack_quantity),null);
  await context.close();
}

async function checkLidlMetadata(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Analítica',exact:true}).click();const purchases=page.locator('isl-dev-purchases');
  await page.waitForFunction(()=>Boolean(document.querySelector('improved-shopping-list-dev-panel').shadowRoot.querySelector('isl-dev-purchases')?._session));
  await purchases.evaluate(el=>{
    const products=[{id:'cacao',name:'Yogur',unit:'g',refill_quantity:1000,stock_id:'s1',revision:1,commercial_references:[]}];
    const receipt={id:'lidl-web-format',store:'lidl',store_name:'Lidl',purchased_at:new Date().toISOString(),total:1.89,lines:[{id:'0',description:'GRIEGO LIGHT',count:1,unit_price:1.89,amount:1.89,reference_id:'5720480',product_id:'cacao',matched:true,pack_quantity:null,pack_unit:''}]};
    window.lidlMetadataResult={url:'https://www.lidl.es/p/milbona-griego-natural-light/p11139074',web_reference_id:'11139074',brand:'Milbona',content_quantity:1000,content_unit:'g',format_provisional:true};
    window.lidlMetadataWait=new Promise(resolve=>window.finishLidlMetadata=resolve);
    window.receiptDraft=structuredClone(receipt);el.openPreview({token:'lidl-web-format',receipt,products,purchases:[]});
  });
  const dialog=purchases.getByRole('dialog',{name:'Revisar ticket',exact:true});
  assert.equal(await page.evaluate(()=>window.lidlMetadataCalls?.length??0),0);
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  const progress=purchases.getByRole('dialog',{name:'Completando datos de Lidl',exact:true});await progress.waitFor();
  assert.equal(await progress.getByRole('progressbar').count(),1);
  await page.evaluate(()=>{window.finishLidlMetadata();window.lidlMetadataWait=null;});await progress.waitFor({state:'hidden'});
  await dialog.getByRole('button',{name:'Continuar',exact:true}).click();
  assert.equal(await dialog.getByLabel('Contenido por envase',{exact:true}).inputValue(),'1000');
  assert.equal(await dialog.getByLabel('Unidad de medida',{exact:true}).inputValue(),'g');
  assert.equal(await dialog.getByText(/Formato propuesto desde una oferta de Lidl/).count(),1);
  await dialog.getByLabel('Contenido por envase',{exact:true}).fill('750');
  await dialog.getByRole('button',{name:'Revisar precios',exact:true}).click();await dialog.getByRole('button',{name:'Confirmar compra',exact:true}).click();await dialog.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.lastReceiptConfirmation.lines[0].pack_quantity),750);
  assert.equal(await page.evaluate(()=>window.lastReceiptConfirmation.lines[0].pack_unit),'g');
  assert.equal(await page.evaluate(()=>window.lidlMetadataCalls.length),1);
  await context.close();
}

async function checkBulkOptionLookup(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.addInitScript(()=>{
    const ean='3017620422003',base={ean,name:'Pimiento rojo granel 1 kg aprox',brand:'Huerta',sale_mode:'package',content_quantity:1,content_unit:'kg',pack_count:1,content_confirmed:true};
    localStorage.setItem('catalog-fixture',JSON.stringify([{id:'pepper',revision:1,name:'Pimiento',category:'',tags:[],image_url:'',icon:'',barcodes:[ean],store_links:{},commercial_references:[{...base,id:'cf',store:'carrefour',reference_id:'R-532601619',url:'https://www.carrefour.es/supermercado/pimiento-rojo-granel-1-kg-aprox/R-532601619/p'}, {...base,id:'ac',store:'alcampo',reference_id:'pepper',url:''}]}]));
    window.optionLookupFixture={store:'carrefour',reference_id:'R-532601619',url:'https://www.carrefour.es/supermercado/pimiento-rojo-granel-1-kg-aprox/R-532601619/p',name:base.name,ean,sale_mode:'weight',content_quantity:null,content_unit:'kg',price:2.79,currency:'EUR',checked_at:1800000000,measure_price:{price:2.79,quantity:1,unit:'kg',currency:'EUR',source:'web',checked_at:1800000000}};
  });
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');await editCatalogProduct(catalog,'Editar Pimiento');
  const form=catalog.getByRole('dialog',{name:'Editar producto',exact:true});await form.getByRole('button',{name:'Alternativas',exact:true}).click();
  const common=form.locator('.product-ean-group > .reference-common-fields'),store=form.locator('.product-option[data-store="carrefour"]');
  await openStoreOption(store);assert.equal(await common.getByLabel('Tipo de venta',{exact:true}).inputValue(),'package');
  await store.getByRole('button',{name:'Recuperar datos',exact:true}).click();await form.getByText('Datos recuperados. Guarda el producto para conservarlos.',{exact:true}).waitFor();
  assert.equal(await common.getByLabel('Tipo de venta',{exact:true}).inputValue(),'weight');
  assert.equal(await common.getByLabel('Unidad de medida',{exact:true}).inputValue(),'kg');
  assert.equal(await common.getByLabel('Contenido por envase',{exact:true}).inputValue(),'');
  assert.equal(await common.getByLabel('Contenido por envase',{exact:true}).isDisabled(),true);
  assert.equal(await common.getByLabel('Unidades incluidas',{exact:true}).isDisabled(),true);
  assert.equal(await store.getByLabel('Precio por kg',{exact:true}).inputValue(),'2.79');
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  const refs=await page.evaluate(()=>window.catalogProducts[0].commercial_references);
  assert.ok(refs.every(ref=>ref.sale_mode==='weight'&&ref.content_quantity===null&&ref.content_unit==='kg'&&ref.pack_count===undefined));
  assert.equal(refs.find(ref=>ref.store==='carrefour').measure_price.price,2.79);
  assert.equal(refs.find(ref=>ref.store==='carrefour').last_price,undefined);
  await context.close();
}

async function checkReaderEditor(browser,url,errors){
    const readerContext=await browser.newContext({viewport:{width:1280,height:960}});
    const readerPage=await readerContext.newPage();readerPage.on("pageerror",error=>errors.push(error.message));
    await readerPage.clock.install();
    await readerPage.goto(url);
    await readerPage.evaluate(()=>{const panel=window.testPanel;panel.hass={...panel._hass,states:{...panel._hass.states,'sensor.lector_cb_codigo_leido':{entity_id:'sensor.lector_cb_codigo_leido',state:'',attributes:{friendly_name:'Código leído'}}}};});
    await readerPage.getByRole("button",{name:"Stock",exact:true}).click();
    await readerPage.getByRole("tab",{name:"Lectores",exact:true}).click();
    assert.equal(await readerPage.locator("#stock-readers-tab ha-icon").getAttribute("icon"),"mdi:barcode-scan");
    assert.equal(await readerPage.locator("#nav-readers").count(),0);
    const readersView=readerPage.locator("#stock-readers");
    assert.equal(await readersView.getByText("Los lectores funcionan aunque esta interfaz esté cerrada. Configura los códigos y la acción de cada lector en la ficha del producto.",{exact:true}).count(),0);
    assert.equal(await readersView.locator("#new-reader").textContent(),"");
    assert.equal(await readersView.locator("#new-reader ha-icon").getAttribute("icon"),"mdi:plus-thick");
    assert.equal(await readersView.locator("#reader-suggestions").count(),0);
    await readersView.getByRole("button",{name:"Añadir lector",exact:true}).click();
    const readerDialog=readersView.getByRole("dialog",{name:"Añadir lector",exact:true});
    assert.equal(await readerDialog.getByLabel("Lector activo",{exact:true}).count(),0);
    await readerDialog.getByLabel("Acción por defecto",{exact:true}).selectOption("add_list");
    await readerDialog.getByLabel("Nombre del lector",{exact:true}).fill("Cocina");
    await readerDialog.getByLabel("Entidad del lector",{exact:true}).fill("sensor.lector_cb_codigo_leido");
    await readerDialog.getByLabel("Lista de destino",{exact:true}).selectOption("todo.local");
    assert.equal(await readerDialog.getByLabel("Antirrepetición (segundos)",{exact:true}).inputValue(),"1");
    for(const width of [1280,390,320]){
      await readerPage.setViewportSize({width,height:960});
      assert.ok(await readerDialog.evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth+1));
      await readerPage.screenshot({path:'test-results/reader-popup-'+width+'.png',fullPage:true});
    }
    await readerPage.setViewportSize({width:1280,height:960});
    await readerPage.evaluate(()=>{window.failReaders=true;});
    await readerDialog.getByRole("button",{name:"Guardar lector",exact:true}).click();
    await readerDialog.getByRole("alert").filter({hasText:"No se ha podido guardar el lector"}).waitFor();
    assert.equal(await readerDialog.getByLabel("Nombre del lector",{exact:true}).inputValue(),"Cocina");
    await readerPage.evaluate(()=>{window.failReaders=false;});
    await readerDialog.getByRole("button",{name:"Guardar lector",exact:true}).click();
    await readersView.getByRole("heading",{name:"Cocina",exact:true}).waitFor();
    await readersView.getByRole("button",{name:"Añadir lector",exact:true}).click();
    await readerDialog.getByLabel("Nombre del lector",{exact:true}).fill("NFC despensa");
    await readerDialog.getByLabel("Tipo de lector",{exact:true}).selectOption("nfc");
    assert.equal(await readerDialog.getByLabel("Antirrepetición (segundos)",{exact:true}).inputValue(),"0");
    await readerDialog.getByLabel("Fuente de lectura",{exact:true}).selectOption("tag");
    await readerDialog.getByLabel("Device ID del lector NFC",{exact:true}).fill("nfc-device");
    await readerDialog.getByRole("button",{name:"Guardar lector",exact:true}).click();
    await readersView.getByRole("heading",{name:"NFC despensa",exact:true}).waitFor();
    assert.equal(await readerPage.evaluate(()=>window.readerFixture.readers.find(reader=>reader.name==='NFC despensa').cooldown),0);
    const barcodeReader=readersView.locator("#readers-grid article").filter({hasText:"Cocina"});
    const nfcReader=readersView.locator("#readers-grid article").filter({hasText:"NFC despensa"});
    assert.equal(await barcodeReader.locator(".reader-type").getAttribute("icon"),"mdi:barcode-scan");
    assert.equal(await nfcReader.locator(".reader-type").getAttribute("icon"),"mdi:nfc-variant");
    assert.equal(await barcodeReader.locator(".source").count(),0);
    assert.equal(await nfcReader.locator(".source").count(),0);
    assert.equal(await barcodeReader.locator(".last").textContent(),"Último uso: —");
    assert.deepEqual(await barcodeReader.locator(".actions button").allTextContents(),["","",""]);
    assert.deepEqual(await barcodeReader.locator(".actions ha-icon").evaluateAll(icons=>icons.map(icon=>icon.getAttribute("icon"))),["mdi:eye-outline","mdi:note-edit","mdi:delete"]);
    const viewReader = barcodeReader.getByRole("button",{name:"Ver lector Cocina",exact:true});
    assert.equal(await viewReader.evaluate(button => getComputedStyle(button).backgroundColor), "rgb(25, 118, 210)");
    await readerPage.evaluate(() => {
      window.moreInfoEvents = [];
      document.addEventListener("hass-more-info", event => window.moreInfoEvents.push({detail:event.detail,composed:event.composed,bubbles:event.bubbles}));
    });
    await viewReader.click();
    assert.deepEqual(await readerPage.evaluate(() => window.moreInfoEvents), [{detail:{entityId:"sensor.lector_cb_codigo_leido"},composed:true,bubbles:true}]);
    assert.equal(await readersView.locator("#reader-live-dialog").evaluate(dialog=>dialog.open), false);
    await nfcReader.getByRole("button",{name:"Ver lector NFC despensa",exact:true}).click();
    const liveDialog = readersView.locator("#reader-live-dialog");
    await liveDialog.getByText("Esperando una lectura…",{exact:true}).waitFor();
    await readerPage.evaluate(() => {
      window.readerFixture.readers.find(reader=>reader.name==='NFC despensa').last={code:'04:AB:CD',product:'Cacao',message:'Añadido a Casa',time:new Date().toISOString()};
      window.emitReaders();
    });
    await liveDialog.locator("#reader-live-code").filter({hasText:'04:AB:CD'}).waitFor();
    assert.equal(await liveDialog.locator("#reader-live-product").textContent(), 'Cacao');
    assert.equal(await liveDialog.locator("#reader-live-result").textContent(), 'Añadido a Casa');
    await readerPage.evaluate(() => {
      window.readerFixture.readers.find(reader=>reader.name==='NFC despensa').last={code:'<img src=x onerror=alert(1)>',product:null,message:'Código desconocido en Sugerencias',time:new Date().toISOString()};
      window.emitReaders();
    });
    await liveDialog.locator("#reader-live-result").filter({hasText:'Código desconocido'}).waitFor();
    assert.equal(await liveDialog.locator("#reader-live-code").textContent(), '<img src=x onerror=alert(1)>');
    assert.equal(await liveDialog.locator("#reader-live-code img").count(), 0);
    assert.equal(await liveDialog.locator("#reader-live-product").textContent(), 'Sin producto identificado');
    await readerPage.screenshot({path:'test-results/reader-live.png',fullPage:true});
    await liveDialog.getByRole("button",{name:"Cerrar",exact:true}).click();
    assert.equal((await barcodeReader.textContent()).includes("Lista:"),false);
    assert.equal((await barcodeReader.textContent()).includes("Barras / QR"),false);
    assert.equal(await barcodeReader.locator(".badge").count(),0);
    assert.ok(await barcodeReader.evaluate(card=>{
      const media=card.querySelector('.reader-media').getBoundingClientRect(),info=card.querySelector('.reader-info').getBoundingClientRect(),controls=card.querySelector('.reader-controls').getBoundingClientRect();
      return media.right<=info.left&&info.right<=controls.left&&card.getBoundingClientRect().height<130;
    }));
    const readerToggle=barcodeReader.getByRole("switch",{name:"Activar lector Cocina",exact:true});
    assert.equal(await readerToggle.isChecked(),true);
    await readerPage.evaluate(()=>{window.failReaders=true;});
    await readerToggle.click();
    await readersView.locator("#readers-error").filter({hasText:"No se ha podido guardar el lector"}).waitFor();
    assert.equal(await readerToggle.isChecked(),true);
    await readerPage.evaluate(()=>{window.failReaders=false;});
    await readerToggle.uncheck();
    assert.equal(await readerToggle.isChecked(),false);
    assert.equal(await readerPage.evaluate(()=>window.readerFixture.readers.find(reader=>reader.name==='Cocina').enabled),false);
    await barcodeReader.getByRole('button',{name:'Editar lector Cocina',exact:true}).click();
    const disabledReaderDialog=readersView.getByRole('dialog',{name:'Editar lector',exact:true});
    assert.equal(await disabledReaderDialog.getByLabel('Acción por defecto',{exact:true}).inputValue(),'add_list');
    assert.equal(await disabledReaderDialog.getByLabel('Lector activo',{exact:true}).count(),0);
    await disabledReaderDialog.getByRole('button',{name:'Guardar lector',exact:true}).click();
    await disabledReaderDialog.waitFor({state:'hidden'});
    assert.equal(await readerToggle.isChecked(),false);
    assert.equal(await readerPage.evaluate(()=>window.readerFixture.readers.find(reader=>reader.name==='Cocina').default_action),'add_list');
    await readerToggle.check();
    assert.equal(await readerToggle.isChecked(),true);
    await readerPage.evaluate(()=>{window.testPanel.hass={...window.testPanel._hass,user:{is_admin:false}};});
    assert.equal(await readerToggle.isDisabled(),true);
    assert.equal(await viewReader.isDisabled(),false);
    await viewReader.click();
    assert.equal(await readerPage.evaluate(()=>window.moreInfoEvents.length),2);
    await readerPage.evaluate(()=>{
      window.testPanel.hass={...window.testPanel._hass,user:{is_admin:true}};
      window.readerFixture.readers.find(reader=>reader.name==='Cocina').last={time:new Date(2026,9,22,7,5).toISOString(),code:'secret-code',message:'Añadido a la lista'};window.emitReaders();
    });
    assert.equal(await barcodeReader.locator(".last").textContent(),"Último uso: 22/10 07:05");
    assert.equal((await barcodeReader.textContent()).includes("secret-code"),false);
    await readerPage.clock.fastForward(60000);
    assert.equal(await barcodeReader.locator(".last").textContent(),"Último uso: 22/10 07:05");
    await readerPage.evaluate(()=>{const reader=window.readerFixture.readers[0];window.readerFixture.pending=[{id:'scan-1',kind:'barcode',code:'0012345678905',reader_id:reader.id,reader_name:reader.name,time:new Date().toISOString()}];window.emitReaders();});
    await readerPage.screenshot({path:"test-results/readers-desktop.png",fullPage:true});
    await readerPage.getByRole("button",{name:"Catálogo",exact:true}).click();
    const readerCatalog=readerPage.locator("isl-dev-catalog");
    await readerCatalog.getByRole("button",{name:"Pendiente",exact:true}).click();
    assert.equal(await readerCatalog.locator("#list-suggestions-group").evaluate(node => node.open),false);
    assert.equal(await readerCatalog.locator("#scan-suggestions-group").evaluate(node => node.open),false);
    assert.equal(await readerCatalog.locator("#scan-suggestions [data-pending-id]").count(),1);
    assert.equal(await readerCatalog.locator("#list-suggestions [data-pending-id]").count(),0);
    assert.equal(await readerCatalog.locator("#scan-suggestions-title").textContent(),"Productos escaneados (1)");
    await readerCatalog.locator("#scan-suggestions-summary").click();
    const scanCard = readerCatalog.locator('#scan-suggestions [data-pending-id="scan-1"]');
    assert.deepEqual(await scanCard.locator(".actions ha-icon").evaluateAll(icons => icons.map(icon => icon.getAttribute("icon"))), ["mdi:plus-thick","mdi:view-grid","mdi:delete"]);
    assert.deepEqual(await scanCard.locator(".actions button").allTextContents(), ["", "", ""]);
    assert.equal(await scanCard.getByRole("button",{name:"Asignar código 0012345678905 a un producto del catálogo",exact:true}).isDisabled(),true);
    await readerCatalog.getByRole("button",{name:"Crear producto con el código 0012345678905",exact:true}).click();
    const codeDialog=readerCatalog.getByRole("dialog",{name:"Nuevo producto",exact:true});
    assert.deepEqual(await codeDialog.locator("#barcode-code-list .code-value").allTextContents(),["0012345678905"]);
    assert.equal(await codeDialog.getByLabel("Nombre del producto",{exact:true}).inputValue(),"");
    await codeDialog.getByLabel("Nombre del producto",{exact:true}).fill("Cacao lector");
    await codeDialog.getByRole("button",{name:"Reposición",exact:true}).click();
  await codeDialog.locator('#product-automation details').evaluateAll(blocks=>blocks.forEach(block=>block.open=true));
    await codeDialog.getByRole("combobox",{name:"Reposición automática",exact:true}).waitFor();
    const recurrenceDays = codeDialog.locator('[data-replenishment=days]');
    assert.equal(await recurrenceDays.isDisabled(),true);
    await codeDialog.getByRole("combobox",{name:"Reposición automática",exact:true}).selectOption("perishable");
    assert.equal(await recurrenceDays.isDisabled(),false);
    await recurrenceDays.fill("12");
    assert.equal(await codeDialog.locator('[name="barcode"], [name="barcodes"], [name="nfc_tags"]').count(),0);
    await captureProductCode(readerPage,codeDialog,"barcode","https://example.test/cacao");
    await captureProductCode(readerPage,codeDialog,"barcode","0012345678906");
    await captureProductCode(readerPage,codeDialog,"barcode","0012345678906");
    assert.equal(await codeDialog.locator('#barcode-code-list .code-row').count(),3);
    await captureProductCode(readerPage,codeDialog,"nfc","AA:BB:CC:DD");
    await captureProductCode(readerPage,codeDialog,"nfc","aa-bb-cc-dd","AA:BB:CC:DD");
    await captureProductCode(readerPage,codeDialog,"nfc","tag-despensa");
    assert.equal(await codeDialog.locator('#nfc-code-list .code-row').count(),2);
    await captureProductCode(readerPage,codeDialog,"nfc","remove-me");
    await codeDialog.getByRole('button',{name:'Quitar código remove-me',exact:true}).click();
    assert.equal(await codeDialog.getByText('remove-me',{exact:true}).count(),0);
    assert.equal(await readerPage.evaluate(()=>window.captureListeners.size),0);
    assert.equal(await codeDialog.getByLabel('Cocina',{exact:true}).inputValue(),'default');
    assert.match(await codeDialog.getByLabel('Cocina',{exact:true}).locator('option:checked').textContent(),/Usar acción por defecto del lector.*Añadir a la lista/);
    await codeDialog.getByLabel("Cocina",{exact:true}).selectOption("add_list");
    await codeDialog.getByLabel("NFC despensa",{exact:true}).selectOption("stock_remove");
    await codeDialog.getByRole("button",{name:"Guardar producto",exact:true}).click();
    await codeDialog.waitFor({state:"hidden"});
    assert.equal(await readerCatalog.locator("#catalog-status").isVisible(),false);
    assert.equal(await readerCatalog.getByRole("button",{name:"Crear producto con el código 0012345678905",exact:true}).count(),0);
    assert.deepEqual(await readerPage.evaluate(()=>window.catalogProducts[0].barcodes),["https://example.test/cacao","0012345678906"]);
    assert.equal(await readerPage.evaluate(()=>Object.values(window.catalogProducts[0].reader_actions).includes("stock_remove")),true);
    assert.deepEqual(await readerPage.evaluate(()=>window.catalogProducts[0].recurrence),{enabled:true,days:12});
    await readerPage.evaluate(()=>{const reader=window.readerFixture.readers[1];window.readerFixture.pending=[{id:'scan-2',kind:'nfc',code:'11223344',reader_id:reader.id,reader_name:reader.name,time:new Date().toISOString()}];window.emitReaders();});
    assert.equal(await readerCatalog.locator('[data-pending-id="scan-2"] input').count(),0);
    await readerCatalog.getByRole("button",{name:"Asignar código 11223344 a un producto del catálogo",exact:true}).click();
    const assignDialog = readerCatalog.getByRole("dialog",{name:"Asignar código a un producto",exact:true});
    const assignButton = assignDialog.getByRole("button",{name:"Asignar",exact:true});
    const linkSearch = assignDialog.getByRole("combobox",{name:"Producto para el código 11223344",exact:true});
    assert.equal(await assignButton.isDisabled(),true);
    assert.equal(await readerCatalog.locator('[data-pending-id="scan-2"] input').count(),0);
    assert.equal(await readerCatalog.getByRole("button",{name:"Asignar código 11223344 a un producto del catálogo",exact:true}).evaluate(button=>getComputedStyle(button).backgroundColor),"rgb(25, 118, 210)");
    await linkSearch.fill("zzzz");
    await assignDialog.getByText("No hay productos que coincidan con la búsqueda.",{exact:true}).waitFor();
    await linkSearch.press("Enter");
    assert.equal(await assignButton.isDisabled(),true);
    await linkSearch.fill("CACÁO");
    await linkSearch.evaluate(input=>input.setSelectionRange(2,2));
    await readerPage.evaluate(()=>window.emitReaders());
    assert.equal(await linkSearch.inputValue(),"CACÁO");
    assert.equal(await linkSearch.evaluate(input=>input.getRootNode().activeElement===input && input.selectionStart===2),true);
    await linkSearch.press("Escape");
    assert.equal(await linkSearch.getAttribute("aria-expanded"),"false");
    assert.equal(await assignDialog.isVisible(),true);
    await linkSearch.press("ArrowDown");
    await linkSearch.press("Enter");
    assert.equal(await assignButton.isDisabled(),false);
    assert.equal(await linkSearch.inputValue(),"Cacao lector");
    assert.equal(await readerPage.evaluate(()=>window.catalogProducts[0].nfc_tags.includes('11223344')),false);
    await assignDialog.getByRole("button",{name:"Cancelar",exact:true}).click();
    assert.equal(await readerPage.evaluate(()=>window.catalogProducts[0].nfc_tags.includes('11223344')),false);
    await readerCatalog.getByRole("button",{name:"Asignar código 11223344 a un producto del catálogo",exact:true}).click();
    await assignDialog.getByRole("option",{name:"Cacao lector",exact:true}).click();
    await readerPage.evaluate(()=>{window.failCatalog=true;});
    await assignButton.click();
    await assignDialog.getByRole("alert").waitFor();
    assert.equal(await assignDialog.isVisible(),true);
    assert.equal(await assignButton.isDisabled(),false);
    assert.equal(await linkSearch.inputValue(),"Cacao lector");
    await readerPage.evaluate(()=>{window.failCatalog=false;});
    await assignButton.click();
    await assignDialog.waitFor({state:"hidden"});
    assert.equal(await readerCatalog.locator("#catalog-status").isVisible(),false);
    assert.equal(await readerPage.evaluate(()=>window.catalogProducts.length),1);
    assert.equal(await readerPage.evaluate(()=>window.catalogProducts[0].nfc_tags.includes('11223344')),true);
    assert.equal(await readerPage.evaluate(()=>Object.values(window.catalogProducts[0].reader_actions).includes('add_list')),true);
    assert.deepEqual(await readerPage.evaluate(()=>window.catalogProducts[0].recurrence),{enabled:true,days:12});
    await readerCatalog.getByRole('button',{name:'Productos',exact:true}).click();
    await readerPage.evaluate(()=>{window.savedReaderMetadata=window.readerFixture.readers;window.readerFixture.readers=[];window.emitReaders();});
    await editCatalogProduct(readerCatalog,'Editar Cacao lector');
    const inheritDialog=readerCatalog.getByRole('dialog',{name:'Editar producto',exact:true});
    await inheritDialog.getByRole('button',{name:'Reposición',exact:true}).click();
  await inheritDialog.locator('#product-automation details').evaluateAll(blocks=>blocks.forEach(block=>block.open=true));
    // Late metadata restores only explicit saved exceptions, never another form's selection.
    await readerPage.evaluate(()=>{window.readerFixture.readers=window.savedReaderMetadata;window.emitReaders();});
    assert.equal(await inheritDialog.getByLabel('Cocina',{exact:true}).inputValue(),'add_list');
    assert.equal(await inheritDialog.getByLabel('NFC despensa',{exact:true}).inputValue(),'stock_remove');
    await inheritDialog.getByLabel('Cocina',{exact:true}).selectOption('default');
    await readerPage.evaluate(()=>{window.readerFixture.readers.find(reader=>reader.name==='Cocina').default_action='stock_add';window.emitReaders();});
    assert.equal(await inheritDialog.getByLabel('Cocina',{exact:true}).inputValue(),'default');
    assert.match(await inheritDialog.getByLabel('Cocina',{exact:true}).locator('option:checked').textContent(),/Añadir stock/);
    assert.equal(await inheritDialog.getByLabel('NFC despensa',{exact:true}).inputValue(),'stock_remove');
    await readerPage.evaluate(()=>{window.readerFixture.readers.find(reader=>reader.name==='Cocina').default_action='add_list';window.emitReaders();});
    await inheritDialog.getByRole('button',{name:'Guardar producto',exact:true}).click();
    await inheritDialog.waitFor({state:'hidden'});
    assert.equal(await readerPage.evaluate(()=>{
      const id=window.readerFixture.readers.find(reader=>reader.name==='Cocina').id;
      return Object.hasOwn(window.catalogProducts[0].reader_actions,id);
    }),false);
    assert.equal(await readerPage.evaluate(()=>Object.values(window.catalogProducts[0].reader_actions).includes('stock_remove')),true);
    await readerCatalog.getByRole('button',{name:'Nuevo producto',exact:true}).click();
    const defaultActionsDialog=readerCatalog.getByRole('dialog',{name:'Nuevo producto',exact:true});
    await defaultActionsDialog.getByRole('button',{name:'Reposición',exact:true}).click();
  await defaultActionsDialog.locator('#product-automation details').evaluateAll(blocks=>blocks.forEach(block=>block.open=true));
    assert.equal(await defaultActionsDialog.getByLabel('Cocina',{exact:true}).inputValue(),'default');
    assert.equal(await defaultActionsDialog.getByLabel('NFC despensa',{exact:true}).inputValue(),'default');
    await defaultActionsDialog.getByLabel('Cocina',{exact:true}).selectOption('none');
    await defaultActionsDialog.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await readerCatalog.getByRole('button',{name:'Nuevo producto',exact:true}).click();
    await defaultActionsDialog.getByRole('button',{name:'Reposición',exact:true}).click();
  await defaultActionsDialog.locator('#product-automation details').evaluateAll(blocks=>blocks.forEach(block=>block.open=true));
    assert.equal(await defaultActionsDialog.getByLabel('Cocina',{exact:true}).inputValue(),'default');
    await defaultActionsDialog.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await readerCatalog.getByRole('button',{name:'Pendiente',exact:true}).click();
    await readerPage.evaluate(()=>{window.readerFixture.pending=[{id:'scan-discard',kind:'barcode',code:'999999',reader_name:'Cocina',time:new Date().toISOString()}];window.emitReaders();});
    await readerCatalog.getByRole("button",{name:"Descartar código 999999",exact:true}).click();
    assert.equal(await readerCatalog.locator('#scan-suggestions [data-pending-id="scan-discard"]').count(),0);
    const localCacao = await readerPage.evaluate(async()=>{
      const product=structuredClone(window.catalogProducts[0]);
      delete product.id;delete product.revision;
      const result=await window.testPanel._hass.callWS({type:'improved_shopping_list_dev/catalog/save',product:{...product,name:'Cacao',brand:'Marca local',format:'250 g',barcode:'',barcodes:[],nfc_tags:[],reader_actions:{}}});
      window.readerFixture.pending=[{id:'scan-off',kind:'barcode',code:'8410109115543',reader_name:'Cocina',identification:{status:'found',name:'Cacao soluble',product_name:'Cacao soluble comercial',brand:'Marca externa',quantity:'500 g'}}];
      window.emitReaders();
      return result.product.id;
    });
    const identified=readerCatalog.locator('#scan-suggestions [data-pending-id="scan-off"]');
    await identified.getByRole("heading",{name:"Cacao soluble",exact:true}).waitFor();
    await identified.getByText("Posible coincidencia: Cacao",{exact:true}).waitFor();
    assert.equal(await identified.getByRole("link").getAttribute("href"),"https://world.openfoodfacts.org/product/8410109115543");
    assert.equal(await readerPage.evaluate(()=>window.catalogProducts.length),2);
    await identified.getByRole("button",{name:"Crear producto con el código 8410109115543",exact:true}).click();
    assert.equal(await codeDialog.getByLabel("Nombre del producto",{exact:true}).inputValue(),"Cacao soluble");
    assert.equal(await codeDialog.getByLabel("Marca",{exact:true}).count(),0);
    assert.equal(await codeDialog.getByLabel("Formato",{exact:true}).count(),0);
    assert.equal(await identified.getByText("Marca externa · 500 g",{exact:true}).count(),0);
    await codeDialog.getByLabel("Nombre del producto",{exact:true}).fill("Nombre elegido por mí");
    await readerPage.evaluate(()=>window.emitReaders());
    assert.equal(await codeDialog.getByLabel("Nombre del producto",{exact:true}).inputValue(),"Nombre elegido por mí");
    await codeDialog.getByRole("button",{name:"Cerrar ventana",exact:true}).click();
    await identified.getByRole("button",{name:"Asignar código 8410109115543 a un producto del catálogo",exact:true}).click();
    assert.equal(await assignDialog.getByRole("option").first().textContent(),"Sugerido: Cacao");
    await readerPage.screenshot({path:"test-results/open-food-facts-suggestion.png",fullPage:true});
    await assignDialog.getByRole("option",{name:"Sugerido: Cacao",exact:true}).click();
    assert.equal(await assignDialog.locator("#link-code-selection").textContent(),"Producto seleccionado: Cacao");
    await assignButton.click();
    assert.equal(await identified.count(),0);
    assert.equal(await readerPage.evaluate(id=>window.catalogProducts.find(product=>product.id===id).barcode,localCacao),"8410109115543");
    assert.equal(await readerPage.evaluate(()=>window.catalogProducts.length),2);
    await readerPage.evaluate(()=>{window.readerFixture.pending=[{id:'scan-off-error',kind:'barcode',code:'3017620422003',reader_name:'Cocina',identification:{status:'error'}}];window.emitReaders();});
    await readerCatalog.getByText("Consulta no disponible. Puedes identificarlo manualmente.",{exact:true}).waitFor();
    await readerCatalog.getByRole("button",{name:"Crear producto con el código 3017620422003",exact:true}).click();
    assert.equal(await codeDialog.getByLabel("Nombre del producto",{exact:true}).inputValue(),"");
    assert.deepEqual(await codeDialog.locator("#barcode-code-list .code-value").allTextContents(),["3017620422003"]);
    await codeDialog.getByRole("button",{name:"Cerrar ventana",exact:true}).click();
    await readerPage.getByRole("button",{name:"Stock",exact:true}).click();
    await readerPage.getByRole("tab",{name:"Lectores",exact:true}).click();
    await readersView.getByRole("button",{name:"Editar lector Cocina",exact:true}).click();
    const editReader=readersView.getByRole("dialog",{name:"Editar lector",exact:true});
    await editReader.getByLabel("Antirrepetición (segundos)",{exact:true}).fill("90");
    await editReader.getByRole("button",{name:"Guardar lector",exact:true}).click();
    await readersView.getByRole("status").filter({hasText:"Lector guardado"}).waitFor();
    assert.equal(await readerPage.evaluate(()=>window.readerFixture.readers.find(reader=>reader.name==='Cocina').cooldown),90);
    await readerPage.setViewportSize({width:390,height:844});
    for(const width of [1280,390,320]){
      await readerPage.setViewportSize({width,height:844});
      assert.ok(await barcodeReader.evaluate(card=>card.scrollWidth<=card.clientWidth+1));
      assert.equal(await barcodeReader.locator('.reader-toggle').evaluate(input=>getComputedStyle(input).position==='static'),false);
      assert.ok(await barcodeReader.evaluate(card=>{const box=card.getBoundingClientRect(),toggle=card.querySelector('.reader-toggle').getBoundingClientRect(),actions=card.querySelector('.actions').getBoundingClientRect();return toggle.top-box.top>=16&&toggle.top-box.top<=20&&box.right-toggle.right>=16&&box.right-toggle.right<=20&&actions.top-toggle.bottom>=10;}),'Reader toggle keeps its corner margins and separation from action buttons');
    }
    await readerPage.setViewportSize({width:390,height:844});
    await readerPage.screenshot({path:"test-results/readers-mobile.png",fullPage:true});
    assert.equal(await readerPage.locator("main").evaluate(node=>node.scrollWidth>innerWidth),false);
    await readerPage.reload();
    await readerPage.getByRole("button",{name:"Stock",exact:true}).click();
    await readerPage.getByRole("tab",{name:"Lectores",exact:true}).click();
    await readersView.getByRole("heading",{name:"NFC despensa",exact:true}).waitFor();
    await readersView.getByRole("button",{name:"Quitar lector NFC despensa",exact:true}).click();
    await readersView.getByRole("dialog",{name:"Quitar lector",exact:true}).getByRole("button",{name:"Quitar lector",exact:true}).click();
    await readersView.getByRole("status").filter({hasText:"Lector quitado"}).waitFor();
    assert.equal(await readerPage.evaluate(()=>window.readerFixture.readers.length),1);
    await readerContext.close();
}

async function checkListQuantityControls(browser,url,errors){
  const context=await browser.newContext({viewport:{width:1280,height:960}});
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url);
  await page.evaluate(async()=>{
    window.catalogProducts=[{id:'bread',revision:1,name:'Pan',category:'',tags:[],notes:'',barcode:'',purchase_unit:'uds',unit_quantity:1,quantity_step:1,scan_quantity:4,price:.5,currency:'EUR'}];window.emitCatalog();
    window.listData['todo.bring']=[{uid:'bread-item',summary:'Pan',status:'needs_action'}];window.emit('todo.bring');
    window.quantityEntries={'todo.bring':{'bread-item':{quantity:4,unit:'uds',step:1}}};window.emitQuantities();
  });
  const card=page.getByRole('button',{name:'Marcar como comprado: Pan',exact:true});
  const row=card.locator('..'),controls=row.getByRole('group',{name:'Cantidad en la lista: Pan',exact:true});
  const minus=controls.getByRole('button',{name:'Disminuir cantidad en la lista: Pan',exact:true});
  const plus=controls.getByRole('button',{name:'Aumentar cantidad en la lista: Pan',exact:true});
  await minus.click();
  await controls.locator('.quantity-value').filter({hasText:'3 uds'}).waitFor();
  await page.locator('#pending-total').filter({hasText:'1,50'}).waitFor();
  assert.equal(await page.evaluate(()=>window.listData['todo.bring'][0].status),'needs_action');
  assert.equal(await card.locator('button').count(),0,'Quantity buttons must not be nested in the completion button');
  await plus.press('Enter');
  await controls.locator('.quantity-value').filter({hasText:'4 uds'}).waitFor();
  await page.evaluate(()=>{window.failQuantities=true;});
  await minus.click();
  await page.getByRole('alert').filter({hasText:'No se pudo cambiar la cantidad'}).waitFor();
  assert.equal(await controls.locator('.quantity-value').textContent(),'4 uds');
  await page.evaluate(()=>{window.failQuantities=false;window.quantityEntries['todo.bring']['bread-item'].quantity=1;window.emitQuantities();});
  assert.equal(await minus.isDisabled(),true);
  await plus.click();
  await controls.locator('.quantity-value').filter({hasText:'2 uds'}).waitFor();
  assert.equal(await page.evaluate(()=>window.catalogProducts[0].scan_quantity),4);
  for(const layout of ['grid','rows']){
    if(layout==='rows')await page.locator('#toggle-list-layout').click();
    for(const width of [1280,390,320]){
      await page.setViewportSize({width,height:960});
      assert.equal(await page.locator('main').evaluate(node=>node.scrollWidth>innerWidth),false);
      assert.ok(await controls.evaluate(node=>{const box=node.getBoundingClientRect();return [...node.children].every(child=>{const r=child.getBoundingClientRect();return r.left>=box.left-1&&r.right<=box.right+1;});}));
      await page.screenshot({path:`test-results/list-quantity-controls-${layout}-${width}.png`,fullPage:true});
    }
  }
  await page.reload();
  await page.evaluate(()=>{window.listData['todo.bring']=[{uid:'bread-item',summary:'Pan',status:'needs_action'}];window.emit('todo.bring');});
  await controls.locator('.quantity-value').filter({hasText:'2 uds'}).waitFor();
  assert.equal(await page.evaluate(()=>window.catalogProducts[0].scan_quantity),4);
  await page.evaluate(()=>{window.testPanel.hass={...window.testPanel._hass,user:{is_admin:false}};});
  assert.equal(await plus.isDisabled(),true);assert.equal(await minus.isDisabled(),true);
  await page.evaluate(()=>{window.testPanel.hass={...window.testPanel._hass,user:{is_admin:true}};});
  await card.click();
  await page.getByRole('button',{name:'Volver a poner por comprar: Pan',exact:true,includeHidden:true}).waitFor({state:'attached'});
  assert.equal(await page.getByRole('group',{name:'Cantidad en la lista: Pan',exact:true}).count(),0);
  await context.close();
}

async function checkPurchaseQuantities(browser,url,errors){
    const quantityContext=await browser.newContext({viewport:{width:1280,height:960}});
    const quantityPage=await quantityContext.newPage();quantityPage.on('pageerror',error=>errors.push(error.message));
    await quantityPage.goto(url);
    await quantityPage.evaluate(async()=>{
      window.catalogProducts=[{id:'pavo',revision:1,name:'Pavo',category:'',tags:[],notes:'',barcode:'',barcodes:[],nfc_tags:[],reader_actions:{},recurrence:{enabled:false,days:7},store_links:{},price:null,currency:'EUR',purchase_unit:'g',unit_quantity:250,quantity_step:50,image_url:'',icon:'mdi:food-drumstick'}];window.emitCatalog();
      window.listData['todo.bring']=[{uid:'pavo-entry',summary:'Pavo',status:'needs_action'},{uid:'default-entry',summary:'Sin catálogo',status:'needs_action'}];window.emit('todo.bring');
      window.listSettings.stores={carrefour:{enabled:true}};window.emitSettings();
      window.storePriceFixture=[{catalog_product_id:'pavo',store:'carrefour',price:'2.50',currency:'EUR',checked_at:1792490400}];
      await window.testPanel._refreshRowPrices();
    });
    const pavoCard=quantityPage.getByRole('button',{name:'Marcar como comprado: Pavo',exact:true});
    const pavoRow=pavoCard.locator('..');
    await pavoCard.locator('.quantity-corner').filter({hasText:'250'}).waitFor();
    assert.equal(await pavoCard.locator('.quantity-corner strong').textContent(),'250');
    assert.equal(await pavoCard.locator('.quantity-corner small').count(),0);
    assert.ok(await pavoCard.evaluate(card=>{const box=card.getBoundingClientRect(),corner=card.querySelector('.quantity-corner').getBoundingClientRect();return getComputedStyle(card).borderTopWidth==='0px'&&Math.abs(corner.left-box.left)<.5&&Math.abs(corner.top-box.top)<.5;}),'Triangle covers the top and left edges without a colored border');
    assert.equal(await quantityPage.getByRole('button',{name:'Marcar como comprado: Sin catálogo',exact:true}).locator('.quantity-corner').isVisible(),false);
    assert.equal(await pavoRow.getByRole('button',{name:'Aumentar cantidad: Pavo',exact:true}).count(),0);
    await quantityPage.screenshot({path:'test-results/purchase-quantity-grid.png',fullPage:true});
    for(const width of [1280,390,320]){
      await quantityPage.setViewportSize({width,height:960});const sizes=[];
      for(const amount of [6,12,250]){
        await quantityPage.evaluate(amount=>{window.catalogProducts[0].unit_quantity=amount;window.emitCatalog();},amount);
        sizes.push(await pavoCard.locator('.quantity-corner strong').evaluate(n=>parseFloat(getComputedStyle(n).fontSize)));
        assert.ok(await pavoCard.locator('.quantity-corner').evaluate(n=>{const c=n.getBoundingClientRect(),text=n.querySelector('strong').getBoundingClientRect();return text.right-c.left+text.bottom-c.top<=c.width+1;}),'Quantity fits the triangular corner');
      }
      assert.ok(sizes[0]>sizes[1]&&sizes[1]>sizes[2]);
      await quantityPage.screenshot({path:'test-results/quantity-number-'+width+'.png',fullPage:true});
    }
    await quantityPage.setViewportSize({width:1280,height:960});
    await quantityPage.locator('#toggle-list-layout').click();
    await pavoRow.locator('.row-quantity').filter({hasText:'250 g'}).waitFor();
    assert.equal(await pavoRow.locator('.row-quantity button').count(),2);
    await quantityPage.getByRole('button',{name:'Catálogo',exact:true}).click();
    const quantityCatalog=quantityPage.locator('isl-dev-catalog');
    assert.equal(await quantityCatalog.getByRole('group',{name:'Cantidad por escaneo de Pavo',exact:true}).count(),0);
    await quantityCatalog.locator('#toggle-catalog-layout').click();
    const quantityBadge=quantityCatalog.getByRole('group',{name:'Cantidad por escaneo de Pavo',exact:true});
    assert.equal(await quantityBadge.locator('.quantity-value').textContent(),'250 g');
    await quantityBadge.getByRole('button',{name:'Aumentar cantidad: Pavo',exact:true}).click();
    await quantityBadge.locator('.quantity-value').filter({hasText:'300 g'}).waitFor();
    await quantityPage.evaluate(()=>{window.failScanQuantity=true;});
    await quantityBadge.getByRole('button',{name:'Aumentar cantidad: Pavo',exact:true}).click();
    await quantityCatalog.locator('#catalog-error').filter({hasText:'No se pudo cambiar la cantidad'}).waitFor();
    assert.equal(await quantityBadge.locator('.quantity-value').textContent(),'300 g');
    await quantityPage.evaluate(()=>{window.failScanQuantity=false;});

    assert.equal(await quantityBadge.locator('ha-icon').first().getAttribute('icon'),'mdi:minus-thick');
    assert.equal(await quantityBadge.locator('ha-icon').last().getAttribute('icon'),'mdi:plus-thick');
    assert.equal(await quantityCatalog.locator('.add-product button').count(),0);
    assert.equal(await quantityPage.evaluate(()=>window.listData['todo.bring'].filter(item=>item.summary==='Pavo').length),1);
    assert.equal(await quantityPage.evaluate(()=>window.listData['todo.bring'].find(item=>item.uid==='pavo-entry').status),'needs_action');
    await quantityPage.getByRole('button',{name:'Lista',exact:true}).click();
    await quantityPage.locator('#pending-total').filter({hasText:'2,50'}).waitFor();
    // Receiving a scan total changes only the list, not the catalog setting or unit price.
    await quantityPage.evaluate(()=>{window.quantityEntries['todo.bring']={'pavo-entry':{quantity:900,unit:'g',step:50}};window.emitQuantities();});
    await pavoRow.locator('.row-quantity').filter({hasText:'900 g'}).waitFor();
    await quantityPage.locator('#pending-total').filter({hasText:'9,00'}).waitFor();
    await quantityPage.reload();
    // The simulated native provider lives in page memory; restore its unchanged entries.
    await quantityPage.evaluate(async()=>{
      window.listData['todo.bring']=[{uid:'pavo-entry',summary:'Pavo',status:'needs_action'},{uid:'default-entry',summary:'Sin catálogo',status:'needs_action'}];window.emit('todo.bring');
      window.storePriceFixture=[{catalog_product_id:'pavo',store:'carrefour',price:'2.50',currency:'EUR',checked_at:1792490400}];
      await window.testPanel._refreshRowPrices();
    });
    await pavoRow.locator('.row-quantity').filter({hasText:'900 g'}).waitFor();
    await quantityPage.getByRole('button',{name:'Catálogo',exact:true}).click();
    await quantityBadge.locator('.quantity-value').filter({hasText:'300 g'}).waitFor();
    await quantityCatalog.getByRole('button',{name:'Editar Pavo',exact:true}).click();
    const quantityForm=quantityCatalog.locator('#product-form');
    await quantityForm.getByRole('button',{name:'Características',exact:true}).click();
    for(const label of ['Unidades','Cantidad unitaria','Tamaño del paso'])assert.equal(await quantityForm.getByLabel(label,{exact:true}).count(),0);
    await quantityForm.getByRole('button',{name:'Guardar producto',exact:true}).click();
    await quantityCatalog.locator('dialog[aria-labelledby="product-dialog-title"]').waitFor({state:'hidden'});
    await quantityBadge.getByRole('button',{name:'Disminuir cantidad: Pavo',exact:true}).click();
    await quantityBadge.locator('.quantity-value').filter({hasText:'250 g'}).waitFor();
    for(const width of [1280,390,320]){
      await quantityPage.setViewportSize({width,height:844});
      await quantityPage.screenshot({path:'test-results/catalog-quantity-rows-'+width+'.png'});
      assert.equal(await quantityPage.locator('main').evaluate(node=>node.scrollWidth>innerWidth),false);
      assert.ok(await quantityBadge.evaluate(node=>{
        const [minus,label,plus]=[...node.children].map(child=>child.getBoundingClientRect());
        return minus.right<=label.left&&label.right<=plus.left&&Math.abs((minus.top+minus.bottom)/2-(plus.top+plus.bottom)/2)<1&&node.scrollWidth<=node.clientWidth+1;
      }));
    }
    await quantityPage.evaluate(()=>{window.listData['todo.bring']=window.listData['todo.bring'].filter(item=>item.summary!=='Pavo');window.emit('todo.bring');});
    await quantityBadge.getByRole('button',{name:'Aumentar cantidad: Pavo',exact:true}).isDisabled().then(value=>assert.equal(value,false));
    await quantityPage.evaluate(()=>{window.listData['todo.bring'].push({uid:'pavo-entry',summary:'Pavo',status:'needs_action'});window.emit('todo.bring');});
    await quantityPage.getByRole('button',{name:'Ajustes',exact:true}).click();
    const quantitySettings=quantityPage.locator('isl-dev-settings');
    await quantitySettings.getByRole('button',{name:'General',exact:true}).click();
    assert.equal(await quantitySettings.getByLabel('Color del indicador de cantidad',{exact:true}).count(),0);
    await quantitySettings.getByRole('button',{name:'Guardar personalización',exact:true}).click();
    await quantitySettings.getByRole('status').filter({hasText:'Personalización guardada'}).waitFor();
    await quantityPage.getByRole('button',{name:'Lista',exact:true}).click();await quantityPage.locator('#toggle-list-layout').click();
    assert.equal(await pavoCard.locator('.quantity-corner').evaluate(node=>getComputedStyle(node).backgroundColor),'rgba(36, 48, 68, 0.5)');
    assert.equal(await pavoCard.locator('.quantity-corner').evaluate(node=>getComputedStyle(node).color),'rgb(255, 255, 255)');
    await quantityContext.close();
}

async function checkRemoveOnlyEAN(browser,url,errors){
  for(const lostResponse of [false,true]){
  const context=await browser.newContext();
  await context.addInitScript(()=>{
    if(!localStorage.getItem('catalog-fixture'))localStorage.setItem('catalog-fixture',JSON.stringify([{id:'bread',revision:1,name:'Pan',category:'',tags:[],nfc_tags:[],barcode:'4006381333931',barcodes:[],currency:'EUR',image_url:'',icon:'',store_links:{},commercial_references:[{id:'bread-ean',store:'',ean:'4006381333931',name:'Pan',reference_id:'',url:'',content_quantity:null,content_unit:'',content_confirmed:false}]}]));
    localStorage.setItem('reader-fixture',JSON.stringify({readers:[{id:'reader',name:'Lector de prueba',kind:'barcode',enabled:true,default_action:'add_list'}],pending:[]}));
  });
  const page=await context.newPage();page.on('pageerror',error=>{errors.push(error.message);console.error(error.message);});await page.goto(url);
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');
  await editCatalogProduct(catalog,'Editar Pan');const form=catalog.getByRole('dialog',{name:'Editar producto',exact:true});
  await form.getByRole('button',{name:'Alternativas',exact:true}).click();
  const option=form.locator('.product-option');await openStoreOption(option);
  page.once('dialog',dialog=>dialog.accept());await option.getByRole('button',{name:'Desvincular referencia',exact:true}).click();
  assert.equal(await form.locator('.product-option').count(),0);
  if(lostResponse){
    await page.clock.install();
    await page.evaluate(()=>{
      const hass=window.testPanel._hass,call=hass.callWS.bind(hass);
      hass.callWS=async message=>{const result=await call(message);if(message.type.endsWith('/catalog/save'))return new Promise(resolve=>{window.finishLostSave=()=>resolve(result);});return result;};
      window.restoreCatalogConnection=()=>{hass.callWS=call;};
    });
  }
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();
  if(lostResponse){
    await page.waitForFunction(()=>Boolean(window.finishLostSave));
    await page.clock.fastForward(20001);
    await form.locator('#product-error').filter({hasText:'Puede haberse guardado'}).waitFor();
    assert.equal(await form.getByRole('button',{name:'Guardar producto',exact:true}).isEnabled(),true);
    await page.evaluate(()=>window.restoreCatalogConnection());
    await form.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
  }
  await form.waitFor({state:'hidden',timeout:5000});
  assert.equal(await page.evaluate(()=>window.catalogProducts[0].barcode),'');
  assert.deepEqual(await page.evaluate(()=>window.catalogProducts[0].barcodes),[]);
  await editCatalogProduct(catalog,'Editar Pan');await form.getByRole('button',{name:'Alternativas',exact:true}).click();
  assert.equal(await form.locator('.product-option').count(),0);
  if(lostResponse){await page.evaluate(()=>window.finishLostSave());assert.equal(await form.isVisible(),true);}
  await captureProductCode(page,form,'barcode','3017620422003');
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.catalogProducts[0].barcode),'3017620422003');
  await context.close();
  }
}

async function checkRemovedTicketAlternative(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.addInitScript(()=>localStorage.setItem('catalog-fixture',JSON.stringify([{id:'ham',revision:1,name:'Jamón',category:'',tags:[],nfc_tags:[],barcode:'',currency:'EUR',image_url:'',icon:'',barcodes:['8410422111086'],store_links:{},commercial_references:['lidl','carrefour'].map(store=>({id:store,store,ean:'8410422111086',name:'Jamón de teruel',reference_id:'ham-'+store,url:'',content_quantity:100,content_unit:'g',content_confirmed:true}))}])));
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');
  await catalog.evaluate(el=>{el.receiptStores={ham:['lidl','carrefour']};});
  await editCatalogProduct(catalog,'Editar Jamón');const form=catalog.getByRole('dialog',{name:'Editar producto',exact:true});
  await form.getByRole('button',{name:'Alternativas',exact:true}).click();
  for(const [index,store] of ['lidl','carrefour'].entries()){
    const option=form.locator('.product-option[data-store="'+store+'"]');await openStoreOption(option);
    page.once('dialog',dialog=>dialog.accept());await option.getByRole('button',{name:'Desvincular referencia',exact:true}).click();
    assert.equal(await option.count(),0);
    assert.equal(await form.locator('.product-alternative').count(),index===0?1:0);
  }
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.catalogProducts[0].commercial_references.filter(ref=>ref.active!==false).length),0);
  await catalog.evaluate(el=>{el.receiptStores={ham:['lidl','carrefour']};});
  await editCatalogProduct(catalog,'Editar Jamón');await form.getByRole('button',{name:'Alternativas',exact:true}).click();
  assert.equal(await form.locator('.product-alternative,.product-option').count(),0);
  await context.close();
}

async function checkDifferentOptionEAN(browser,url,errors){
  for(const previouslySavedWrongLink of [false,true]){
    const context=await browser.newContext({viewport:{width:390,height:844}});
    await context.addInitScript(wrong=>{
      const original={id:'original',store:'carrefour',ean:'8410422111086',name:'Envase original',brand:'Marca original',
        reference_id:wrong?'R-new':'R-old',url:`https://www.carrefour.es/supermercado/producto/${wrong?'R-new':'R-old'}/p`,
        content_quantity:70,content_unit:'ml',content_confirmed:true,last_price:{price:1.25,currency:'EUR',checked_at:1700000000}};
      localStorage.setItem('catalog-fixture',JSON.stringify([{id:'product',revision:1,name:'Producto',category:'',tags:[],image_url:'',icon:'',barcodes:['8410422111086'],store_links:{carrefour:{id:original.reference_id,url:original.url}},commercial_references:[original]}]));
      window.optionLookupFixture={store:'carrefour',reference_id:'R-new',url:'https://www.carrefour.es/supermercado/producto/R-new/p',
        ean:'3017620422003',name:'Otro envase 500 g',brand:'Otra marca',content_quantity:500,content_unit:'g',price:2.5,currency:'EUR',checked_at:1800000000};
    },previouslySavedWrongLink);
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
    await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');
    await catalog.getByRole('button',{name:'Cambiar a vista de filas',exact:true}).click();
    await catalog.getByRole('button',{name:'Editar Producto',exact:true}).click();
    const form=catalog.getByRole('dialog',{name:'Editar producto',exact:true});await form.getByRole('button',{name:'Alternativas',exact:true}).click();
    await openStoreOption(form.locator('.product-option'));
    let original=form.locator('.product-alternative').filter({hasText:'Envase original'});
    await original.getByLabel('URL de Carrefour',{exact:true}).fill('https://www.carrefour.es/supermercado/producto/R-new/p');
    const outbound=new URL(await original.locator('.option-open-store').getAttribute('href'));assert.equal(outbound.hostname,'www.awin1.com');assert.equal(outbound.searchParams.get('ued'),'https://www.carrefour.es/supermercado/producto/R-new/p');
    await original.getByRole('button',{name:'Recuperar datos',exact:true}).click();
    await form.getByText(/La ficha corresponde a otro EAN/).waitFor();
    assert.equal(await form.locator('.product-option').count(),2);
    assert.equal(await page.evaluate(()=>window.lastOptionLookup.ean),undefined);
    assert.equal(await page.evaluate(()=>window.catalogProducts[0].commercial_references.length),1);
    const discovered=form.locator('.product-alternative').filter({hasText:'Otro envase 500 g'});
    assert.equal(await discovered.getByLabel('Marca',{exact:true}).inputValue(),'Otra marca');
    assert.equal(await discovered.getByLabel('Contenido por envase',{exact:true}).inputValue(),'500');
    assert.equal(await discovered.getByLabel('Precio por envase',{exact:true}).inputValue(),'2.5');
    await openAlternative(original);
    assert.equal(await original.getByLabel('Contenido por envase',{exact:true}).inputValue(),'70');
    assert.equal(await original.getByLabel('Marca',{exact:true}).inputValue(),'Marca original');
    assert.equal(await original.getByLabel('Precio por envase',{exact:true}).inputValue(),'1.25');
    assert.equal(await original.getByLabel('URL de Carrefour',{exact:true}).inputValue(),previouslySavedWrongLink?'':'https://www.carrefour.es/supermercado/producto/R-old/p');
    // A second explicit lookup reuses the alternative rather than duplicating it.
    await discovered.getByRole('button',{name:'Recuperar datos',exact:true}).click();
    await form.getByText('Datos recuperados. Guarda el producto para conservarlos.',{exact:true}).waitFor();
    assert.equal(await form.locator('.product-option').count(),2);
    await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
    const saved=await page.evaluate(()=>window.catalogProducts[0]);
    assert.equal(saved.commercial_references.length,2);
    assert.equal(saved.commercial_references[0].ean,'8410422111086');
    assert.equal(saved.commercial_references[1].ean,'3017620422003');
    assert.equal(saved.commercial_references[0].reference_id,previouslySavedWrongLink?'':'R-old');
    assert.equal(saved.commercial_references[1].last_price.price,2.5);
    assert.ok([saved.barcode,...saved.barcodes].includes('3017620422003'));
    await context.close();
  }
}

async function checkStagedOptionURL(browser,url,errors){
  const context=await browser.newContext({viewport:{width:1280,height:960}});
  await context.addInitScript(()=>{
    localStorage.setItem('catalog-fixture',JSON.stringify([{id:'staged',revision:1,name:'Producto',category:'',tags:[],image_url:'',icon:'',store_links:{},barcodes:['8410422111086'],commercial_references:[
      {id:'original',store:'carrefour',name:'Envase original',ean:'8410422111086',reference_id:'R-old',url:'https://www.carrefour.es/supermercado/producto/R-old/p',brand:'Marca',content_quantity:70,content_unit:'ml',content_confirmed:true}]}]));
  });
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');
  await catalog.getByRole('button',{name:'Cambiar a vista de filas',exact:true}).click();
  await catalog.getByRole('button',{name:'Editar Producto',exact:true}).click();
  const form=catalog.getByRole('dialog',{name:'Editar producto',exact:true});await form.getByRole('button',{name:'Alternativas',exact:true}).click();
  const value='https://www.compraonline.alcampo.es/products/producto/722018';
  const input=form.getByRole('textbox',{name:'URL del producto',exact:true}),retrieve=form.locator('#retrieve-product-data');
  await page.evaluate(value=>{
    window.optionLookupFixture={store:'alcampo',reference_id:'722018',url:value,ean:'8410422111086',name:'Envase Alcampo',brand:'Marca',content_quantity:70,content_unit:'ml',price:2,currency:'EUR',checked_at:1800000000};
    window.optionLookupGate=new Promise(resolve=>{window.releaseOptionLookup=resolve;});
  },value);
  await input.fill(value);await retrieve.click();
  await form.getByText('Recuperando datos…',{exact:true}).waitFor();
  assert.equal(await form.locator('.product-option').count(),1);
  assert.equal(await catalog.evaluate(el=>el._commercialReferences.length),1);
  assert.equal(await input.inputValue(),value);
  await page.evaluate(()=>{window.releaseOptionLookup();delete window.optionLookupGate;});
  await form.getByText('Datos recuperados. Guarda el producto para conservarlos.',{exact:true}).waitFor();
  assert.equal(await form.locator('.product-option').count(),2);
  assert.equal(await form.locator('.product-ean-group').count(),1);
  assert.equal(await input.inputValue(),'');
  // A failed new URL stays editable and cannot leave a provisional option behind.
  await page.evaluate(()=>{window.failOptionLookup=true;});
  await input.fill(value.replace('722018','722019'));await retrieve.click();
  await form.getByText('La web ha rechazado la consulta (HTTP 403).',{exact:true}).waitFor();
  assert.equal(await form.locator('.product-option').count(),2);
  assert.equal(await catalog.evaluate(el=>el._commercialReferences.length),2);
  assert.equal(await input.inputValue(),value.replace('722018','722019'));
  // Editing the URL while waiting discards the old result rather than adding it.
  await page.evaluate(()=>{window.failOptionLookup=false;window.optionLookupGate=new Promise(resolve=>{window.releaseOptionLookup=resolve;});});
  await input.fill(value);await retrieve.click();await form.getByText('Recuperando datos…',{exact:true}).waitFor();
  await input.fill(value.replace('722018','722020'));
  await page.evaluate(()=>{window.releaseOptionLookup();delete window.optionLookupGate;});
  await form.getByText('El enlace ha cambiado. Pulsa Recuperar datos de nuevo.',{exact:true}).waitFor();
  assert.equal(await form.locator('.product-option').count(),2);
  assert.equal(await input.inputValue(),value.replace('722018','722020'));
  await context.close();
}

async function checkSavedOptionURL(browser,url,errors){
  const value='https://tienda.mercadona.es/product/3830/aguacate-pieza';
  for(const failedLookup of [false,true]){
    const context=await browser.newContext({viewport:{width:1280,height:960}});
    await context.addInitScript(()=>{if(!localStorage.getItem('catalog-fixture'))localStorage.setItem('catalog-fixture',JSON.stringify([
      {id:'avocado',revision:1,name:'Aguacate',category:'',tags:[],image_url:'',icon:'',store_links:{},barcodes:[],commercial_references:[]}
    ]));});
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
    const open=async()=>{
      await page.getByRole('button',{name:'Catálogo',exact:true}).click();
      const catalog=page.locator('isl-dev-catalog');
      await catalog.locator('#toggle-catalog-layout').waitFor();
      const rows=catalog.getByRole('button',{name:'Cambiar a vista de filas',exact:true});
      if(await rows.isVisible())await rows.click();
      await catalog.getByRole('button',{name:'Editar Aguacate',exact:true}).click();
      const form=catalog.getByRole('dialog',{name:'Editar producto',exact:true});
      await form.getByRole('button',{name:'Alternativas',exact:true}).click();return form;
    };
    let form=await open();const input=form.locator('#product-link-value');
    // Unsupported hosts cannot be silently discarded by Save.
    await input.fill('https://example.com/product/3830');
    await form.getByRole('button',{name:'Guardar producto',exact:true}).click();
    await form.getByText('Introduce una URL HTTPS de una tienda compatible.',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>window.catalogProducts[0].revision),1);
    await input.fill(value);
    if(failedLookup){
      await page.evaluate(()=>window.failOptionLookup=true);
      await form.locator('#retrieve-product-data').click();
      await form.getByText('La web ha rechazado la consulta (HTTP 403).',{exact:true}).waitFor();
    }
    await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
    const saved=await page.evaluate(()=>window.catalogProducts[0]);
    assert.equal(saved.commercial_references.length,1);
    assert.equal(saved.commercial_references[0].store,'mercadona');
    assert.equal(saved.commercial_references[0].url,value);
    assert.equal(saved.commercial_references[0].ean,'');
    assert.equal(saved.store_links.mercadona,value);
    await page.reload();form=await open();
    await openStoreOption(form.locator('.product-option[data-store="mercadona"]'));
    assert.equal(await form.getByRole('textbox',{name:'URL de Mercadona',exact:true}).inputValue(),value);
    // Saving the same staged URL again reuses the existing alternative.
    await form.locator('#product-link-value').fill(value);
    await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>window.catalogProducts[0].commercial_references.length),1);
    await context.close();
  }
}

async function checkPreferredAlternatives(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.addInitScript(()=>{
    const refs=[
      {id:'lidl-choice',store:'lidl',reference_id:'100001',name:'Malla',url:'https://www.lidl.es/aguacates/p100001',sale_mode:'package',content_quantity:3,content_unit:'uds',content_confirmed:true},
      {id:'piece-choice',store:'mercadona',reference_id:'3830',name:'Pieza',url:'https://tienda.mercadona.es/product/3830',sale_mode:'weight',content_unit:'kg',content_confirmed:true,last_price:{price:1.42,currency:'EUR',estimated:true}},
      {id:'tray-choice',store:'mercadona',reference_id:'3858',name:'Bandeja',url:'https://tienda.mercadona.es/product/3858',sale_mode:'package',content_unit:'',content_confirmed:false,last_price:{price:3.45,currency:'EUR',estimated:true}}
    ];
    if(!localStorage.getItem('catalog-fixture'))localStorage.setItem('catalog-fixture',JSON.stringify([{id:'avocado-choice',revision:1,name:'Aguacate',category:'',tags:[],barcodes:[],commercial_references:refs,store_links:{}}]));
    if(!localStorage.getItem('settings-fixture'))localStorage.setItem('settings-fixture',JSON.stringify({entities:['todo.bring'],primary_entity:'todo.bring',favorite_store:'lidl',stores:{lidl:{enabled:true},mercadona:{enabled:false}},purchase_detection:{enabled:false,threshold:5,shops:[]}}));
    window.storePriceFixture=refs.map((ref,i)=>({catalog_product_id:'avocado-choice',commercial_reference_id:ref.id,reference_id:ref.reference_id,store:ref.store,price:[2.49,5.6,3.45][i],currency:'EUR',checked_at:1800000000,pack_quantity:i===0?3:i===1?1:null,pack_unit:i===0?'uds':i===1?'kg':'',format_pending:i===2,estimated:i===2}));
  });
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();const settings=page.locator('isl-dev-settings');
  await settings.getByRole('button',{name:'Tiendas',exact:true}).click();
  const source=settings.locator('isl-dev-mercadona-catalog'),heart=source.getByRole('button',{name:'Marcar Mercadona como favorita',exact:true});
  await heart.click();await page.waitForFunction(()=>window.listSettings.favorite_store==='mercadona');
  assert.equal(await heart.getAttribute('aria-pressed'),'true');
  assert.equal(await settings.locator('#favorite-lidl').getAttribute('aria-pressed'),'false');
  assert.equal(await page.evaluate(()=>window.listSettings.stores.mercadona.enabled),false);
  assert.equal(await page.evaluate(()=>window.wsRequests.filter(type=>type.endsWith('/store_enabled')||type.endsWith('/catalog_sources/set')).length),0);
  assert.ok(await source.locator('.row').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.ok(await source.locator('.row').evaluate(el=>{const name=el.querySelector('.name').getBoundingClientRect(),controls=el.querySelector('.controls').getBoundingClientRect();return name.bottom<=controls.top||name.right<=controls.left;}));
  await page.screenshot({path:'test-results/catalog-favorite-mobile.png',fullPage:true});
  await page.reload();await page.getByRole('button',{name:'Ajustes',exact:true}).click();await settings.getByRole('button',{name:'Tiendas',exact:true}).click();
  assert.equal(await heart.getAttribute('aria-pressed'),'true');
  await settings.getByRole('button',{name:'Marcar Lidl como favorita',exact:true}).click();
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');
  await catalog.getByRole('button',{name:'Cambiar a vista de filas',exact:true}).click();
  const badge=catalog.locator('.product .row-price').first();
  assert.match(await badge.textContent(),/2,49.*envase/);
  const form=catalog.getByRole('dialog',{name:'Editar producto',exact:true});
  const open=async()=>{await catalog.getByRole('button',{name:'Editar Aguacate',exact:true}).click();await form.getByRole('button',{name:'Alternativas',exact:true}).click();};
  const save=async()=>{await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});};
  await open();
  const preferred=form.getByLabel('Alternativa preferida',{exact:true});
  const labels=await preferred.locator('option').allTextContents();
  assert.equal(labels[0],'Automática');
  assert.match(labels[1],/Lidl · Malla · 2,49.*\/ envase/);
  assert.match(labels[2],/Mercadona · Pieza · ≈ 1,42.*\/ ud\./);
  assert.match(labels[3],/Mercadona · Bandeja · ≈ 3,45.*\/ envase/);
  await preferred.selectOption('2');await save();
  assert.match(await badge.textContent(),/≈.*3,45.*envase/);
  await page.reload();await page.getByRole('button',{name:'Catálogo',exact:true}).click();await open();
  assert.equal(await form.getByLabel('Alternativa preferida',{exact:true}).inputValue(),'2');
  await form.getByLabel('Alternativa preferida',{exact:true}).selectOption('1');await save();
  assert.match(await badge.textContent(),/≈.*1,42.*ud/);
  await open();await form.getByLabel('Alternativa preferida',{exact:true}).selectOption('');await save();
  assert.match(await badge.textContent(),/2,49.*envase/);
  await open();await form.getByLabel('Alternativa preferida',{exact:true}).selectOption('2');
  const tray=form.locator('.product-option[data-store="mercadona"]').nth(1);await openStoreOption(tray);
  const trayPrice=tray.getByRole('spinbutton',{name:'Precio por envase',exact:true});
  await trayPrice.fill('3.60');
  assert.match(await preferred.locator('option[value="2"]').textContent(),/Bandeja · 3,60.*\/ envase/);
  assert.equal(await preferred.inputValue(),'2');
  await trayPrice.fill('');
  assert.match(await preferred.locator('option[value="2"]').textContent(),/Bandeja · Sin precio$/);
  await trayPrice.fill('3.45');
  await page.screenshot({path:'test-results/preferred-alternative-mobile.png',fullPage:true});
  assert.ok(await form.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  page.once('dialog',dialog=>dialog.accept());await tray.getByRole('button',{name:'Desvincular referencia',exact:true}).click();
  assert.equal(await form.getByLabel('Alternativa preferida',{exact:true}).inputValue(),'');await save();
  assert.match(await badge.textContent(),/2,49.*envase/);
  assert.ok(await catalog.locator('.product').first().evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await context.close();
}

async function checkMercadonaLocalReferences(browser,url,errors){
  const context=await browser.newContext({viewport:{width:1280,height:960}});
  await context.addInitScript(()=>{
    const original={id:'lidl',store:'lidl',name:'Bandeja Lidl',ean:'8410422111086',reference_id:'100001',url:'https://www.lidl.es/aguacates/p100001',content_quantity:500,content_unit:'g',content_confirmed:true};
    localStorage.setItem('catalog-fixture',JSON.stringify([{id:'avocado',revision:1,name:'Aguacate',category:'',tags:[],image_url:'',icon:'',store_links:{lidl:original.url},barcodes:[original.ean],commercial_references:[original]}]));
  });
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');
  await catalog.getByRole('button',{name:'Cambiar a vista de filas',exact:true}).click();
  await catalog.getByRole('button',{name:'Editar Aguacate',exact:true}).click();
  const form=catalog.getByRole('dialog',{name:'Editar producto',exact:true});await form.getByRole('button',{name:'Alternativas',exact:true}).click();
  for(const [identifier,price] of [['3830',5.6],['3858',5.3]]){
    await page.evaluate(({identifier,price})=>{window.optionLookupFixture={store:'mercadona',reference_id:identifier,url:'https://tienda.mercadona.es/product/'+identifier,name:identifier==='3830'?'Aguacate pieza':'Aguacates bandeja',sale_mode:identifier==='3830'?'weight':'package',content_unit:identifier==='3830'?'kg':'',price:identifier==='3830'?price:3.87,unit_price:identifier==='3830'?1.01:3.87,approximate:true,currency:'EUR',checked_at:1800000000,measure_price:{price,quantity:1,unit:'kg',currency:'EUR',checked_at:1800000000,source:'web'}};},{identifier,price});
    await form.locator('#product-link-value').fill('https://tienda.mercadona.es/product/'+identifier);
    await form.locator('#retrieve-product-data').click();
    await form.getByText('Datos recuperados. Guarda el producto para conservarlos.',{exact:true}).waitFor();
  }
  assert.equal(await form.locator('.product-option').count(),3);
  const piece=form.locator('.product-option[data-store="mercadona"]').nth(0),tray=form.locator('.product-option[data-store="mercadona"]').nth(1);
  await openStoreOption(piece);await openStoreOption(tray);
  assert.equal(await piece.locator('..').getByLabel('Tipo de venta',{exact:true}).inputValue(),'weight');
  assert.equal(await tray.locator('..').getByLabel('Tipo de venta',{exact:true}).inputValue(),'package');
  assert.match(await piece.locator('.option-summary-price').textContent(),/1,01.*ud.*5,60.*kg/);
  assert.equal(await tray.getByLabel('Precio por envase',{exact:true}).inputValue(),'3.87');
  assert.equal(await tray.locator('..').getByLabel('Unidad de medida',{exact:true}).inputValue(),'');
  await piece.locator('..').getByLabel('Tipo de venta',{exact:true}).selectOption('package');
  assert.equal(await piece.getByLabel('Precio por envase',{exact:true}).inputValue(),'1.01');
  await piece.locator('..').getByLabel('Tipo de venta',{exact:true}).selectOption('weight');
  assert.equal(await piece.getByLabel('Precio por kg',{exact:true}).inputValue(),'5.6');
  // Re-fetch repairs a previously misclassified tray and its visible price.
  await tray.locator('..').getByLabel('Tipo de venta',{exact:true}).selectOption('weight');
  assert.equal(await tray.getByLabel('Precio por kg',{exact:true}).inputValue(),'5.3');
  await tray.getByRole('button',{name:'Recuperar datos',exact:true}).click();
  await form.getByText('Datos recuperados. Guarda el producto para conservarlos.',{exact:true}).waitFor();
  assert.equal(await tray.locator('..').getByLabel('Tipo de venta',{exact:true}).inputValue(),'package');
  assert.equal(await tray.getByLabel('Precio por envase',{exact:true}).inputValue(),'3.87');
  assert.equal(await tray.locator('..').getByLabel('Unidad de medida',{exact:true}).inputValue(),'');
  const lidl=form.locator('.product-option[data-store="lidl"]');await openStoreOption(lidl);
  await lidl.getByLabel('URL de Lidl',{exact:true}).fill('https://tienda.mercadona.es/product/3858');
  await lidl.getByRole('button',{name:'Recuperar datos',exact:true}).click();
  await form.getByText(/La ficha no tiene un EAN compartido/).waitFor();
  assert.equal(await form.locator('.product-option').count(),3);
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  const saved=await page.evaluate(()=>window.catalogProducts[0]);
  const original=saved.commercial_references.find(ref=>ref.store==='lidl');
  assert.equal(original.ean,'8410422111086');assert.equal(original.content_quantity,500);
  assert.equal(original.url,'https://www.lidl.es/aguacates/p100001');
  const local=saved.commercial_references.filter(ref=>ref.store==='mercadona');
  assert.deepEqual(local.map(ref=>ref.reference_id),['3830','3858']);
  assert.deepEqual(local.map(ref=>ref.measure_price.price),[5.6,5.3]);
  assert.ok(local.every(ref=>!ref.ean&&ref.content_quantity==null));
  assert.deepEqual(local.map(ref=>ref.content_unit),['kg','']);
  assert.deepEqual(local.map(ref=>ref.sale_mode),['weight','package']);
  assert.deepEqual(local.map(ref=>ref.last_price.price),[1.01,3.87]);
  assert.ok(local.every(ref=>ref.last_price.estimated===true));
  assert.deepEqual([saved.barcode,...saved.barcodes],['8410422111086']);
  // Removing and saving keeps historical references inactive. Re-adding must
  // reactivate them, rather than append colliding active copies.
  await catalog.getByRole('button',{name:'Editar Aguacate',exact:true}).click();
  await form.getByRole('button',{name:'Alternativas',exact:true}).click();
  await openStoreOption(tray);
  await tray.locator('..').getByLabel('Unidad de medida',{exact:true}).selectOption('kg');
  for(let i=0;i<2;i++){
    const option=form.locator('.product-option[data-store="mercadona"]').first();
    await openStoreOption(option);page.once('dialog',dialog=>dialog.accept());
    await option.getByRole('button',{name:'Desvincular referencia',exact:true}).click();
  }
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.catalogProducts[0].commercial_references.filter(ref=>ref.active===false).length),2);
  await catalog.getByRole('button',{name:'Editar Aguacate',exact:true}).click();
  await form.getByRole('button',{name:'Alternativas',exact:true}).click();
  for(const identifier of ['3830','3858']){
    await page.evaluate(identifier=>{window.optionLookupFixture={...window.optionLookupFixture,reference_id:identifier,url:'https://tienda.mercadona.es/product/'+identifier,name:identifier==='3830'?'Aguacate pieza':'Aguacates bandeja',sale_mode:identifier==='3830'?'weight':'package',content_unit:identifier==='3830'?'kg':''};},identifier);
    await form.locator('#product-link-value').fill('https://tienda.mercadona.es/product/'+identifier);
    await form.locator('#retrieve-product-data').click();
    await form.getByText('Datos recuperados. Guarda el producto para conservarlos.',{exact:true}).waitFor();
  }
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  const restored=await page.evaluate(()=>window.catalogProducts[0].commercial_references);
  assert.equal(restored.length,3);assert.ok(restored.every(ref=>ref.active!==false));
  assert.deepEqual(restored.filter(ref=>ref.store==='mercadona').map(ref=>ref.reference_id),['3830','3858']);
  assert.deepEqual(restored.filter(ref=>ref.store==='mercadona').map(ref=>ref.content_unit),['kg','']);
  await context.close();
}

async function checkMercadonaLocation(browser,url,errors){
  for(const universal of [false,true]){
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
  if(universal)await context.addInitScript(()=>localStorage.setItem('settings-fixture',JSON.stringify({entities:['todo.bring'],primary_entity:'todo.bring',purchase_detection:{enabled:false,threshold:5,shops:[]}})));
  page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  const settings=page.locator('isl-dev-settings');
  await settings.getByRole('button',{name:'Tiendas',exact:true}).click();
  if(universal)await page.evaluate(()=>{window.testPanel._settings.saveMercadonaLocation=undefined;});
  const source=settings.locator('isl-dev-mercadona-catalog');
  const openLocation=async()=>{
    await source.getByRole('button',{name:'Configurar catálogo de Mercadona',exact:true}).click();
    await source.getByRole('button',{name:'Código postal de entrega',exact:true}).click();
  };
  if(universal)assert.equal(await settings.getByRole('button',{name:'Ajustes de Mercadona',exact:true}).count(),1);
  await openLocation();
  const dialog=settings.locator('#store-dialog'),postal=dialog.getByLabel('Código postal de entrega',{exact:true});
  await postal.fill('28001');await dialog.getByRole('button',{name:'Guardar zona',exact:true}).click();
  await dialog.getByText('Zona guardada. Recupera de nuevo las fichas para actualizar sus precios.',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.listSettings.stores.mercadona.postal_code),'28001');
  assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await dialog.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
  await openLocation();
  assert.equal(await postal.inputValue(),'28001');
  await page.evaluate(()=>{window.failMercadonaLocation=true;});
  await postal.fill('28002');await dialog.getByRole('button',{name:'Guardar zona',exact:true}).click();
  await dialog.getByText('No se ha podido confirmar la zona',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.listSettings.stores.mercadona.postal_code),'28001');
  await context.close();
  }
}

async function checkAppearanceInLists(browser,url,errors){
  const context=await browser.newContext({viewport:{width:1280,height:960}}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  const settings=page.locator('isl-dev-settings'),appearance=settings.locator('#settings-appearance');
  await appearance.waitFor();
  assert.equal(await settings.getByRole('button',{name:'Personalización',exact:true}).count(),0);
  assert.equal(await settings.locator('#recipe-gradient-start, #recipe-gradient-end, #recipe-appearance-preview').count(),0);
  const order=await settings.evaluate(el=>{
    const box=id=>el.shadowRoot.querySelector(id).getBoundingClientRect();
    return box('#settings-appearance').top>=box('#settings-gateways').bottom&&box('#settings-gateways').top>=box('#settings-lists').bottom;
  });assert.equal(order,true);
  for(const width of [1280,390,320]){
    await page.setViewportSize({width,height:960});
    const layout=await settings.evaluate(el=>{
      const ids=['#appearance-preview','#completed-appearance-preview','#stock-appearance-preview'];
      const boxes=ids.map(id=>el.shadowRoot.querySelector(id).getBoundingClientRect());
      const card=el.shadowRoot.querySelector('#settings-appearance');
      return boxes.every(box=>Math.abs(box.y-boxes[0].y)<1)&&boxes[0].right<=boxes[1].left&&boxes[1].right<=boxes[2].left&&card.scrollWidth<=card.clientWidth+1;
    });assert.equal(layout,true);
    if(width!==320)await appearance.screenshot({path:`test-results/appearance-in-lists-${width}.png`});
  }
  await settings.getByRole('button',{name:'Tiendas',exact:true}).click();assert.equal(await appearance.isVisible(),false);
  await settings.getByRole('button',{name:'General',exact:true}).click();assert.equal(await appearance.isVisible(),true);
  await settings.getByLabel('Color inicial de Stock',{exact:true}).evaluate(input=>{input.value='#ffcc80';input.dispatchEvent(new Event('input',{bubbles:true}));});
  await settings.getByRole('button',{name:'Guardar personalización',exact:true}).click();
  await settings.getByRole('status').filter({hasText:'Personalización guardada'}).waitFor();
  assert.equal(await page.evaluate(()=>window.listSettings.appearance.stock_gradient_start),'#ffcc80');
  await context.close();
}

async function checkMobileSpacing(browser,url,errors){
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.addInitScript(()=>{
    localStorage.setItem('catalog-fixture',JSON.stringify([{id:'cacao',revision:1,name:'Cacao',category:'Despensa',tags:[],barcodes:[],nfc_tags:[],image_url:'',icon:'mdi:food',currency:'EUR',price:null}]));
    localStorage.setItem('category-fixture',JSON.stringify([{id:'despensa',name:'Despensa',color:'#f9a825',icon:'mdi:food'}]));
  });
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  const catalog=page.locator('isl-dev-catalog');
  for(const width of [320,390,650]){
    await page.setViewportSize({width,height:844});
    for(const view of ['catalog','stock','analytics','settings','shopping']){
      await page.locator('#nav-'+view).click();
      assert.ok(await page.locator('header').evaluate(header=>{const nav=header.querySelector('.section-nav');return header.scrollWidth<=header.clientWidth+1&&parseFloat(getComputedStyle(nav).gap)>=10;}));
      assert.equal(await page.locator('.section-nav .nav-label:visible').count(),1);
      if(view==='catalog'){
        assert.ok(await catalog.locator('.catalog-tabs').evaluate(nav=>parseFloat(getComputedStyle(nav).gap)>=10));
        if(await catalog.getByRole('button',{name:'Agrupar por categorías',exact:true}).isVisible())await catalog.getByRole('button',{name:'Agrupar por categorías',exact:true}).click();
        const group=catalog.locator('.category-group').first();await group.waitFor();
        assert.equal(await group.evaluate(n=>getComputedStyle(n,'::before').content),'none');
        await page.screenshot({path:'test-results/mobile-catalog-spacing-'+width+'.png',fullPage:true});
      }
      if(view==='stock'){
        assert.ok(await page.locator('.stock-tabs').first().evaluate(nav=>parseFloat(getComputedStyle(nav).gap)>=10));
        assert.ok(await page.locator('#stock-heading').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
        await page.screenshot({path:'test-results/mobile-stock-spacing-'+width+'.png',fullPage:true});
      }
      if(view==='settings')assert.ok(await page.locator('isl-dev-settings .settings-tabs').evaluate(nav=>parseFloat(getComputedStyle(nav).gap)>=10));
    }
    assert.equal(await page.locator('main').evaluate(n=>n.getBoundingClientRect().right<=innerWidth+1),true);
  }
  await context.close();
}

async function checkStockReaders(browser,url,errors){
  const context=await browser.newContext({viewport:{width:1280,height:960}}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  const settings=page.locator('isl-dev-settings');await settings.locator('#settings-view-lists').waitFor();
  assert.equal(await settings.getByRole('button',{name:'Lectores',exact:true}).count(),0);
  assert.equal(await settings.locator('isl-dev-readers').count(),0);
  await page.getByRole('button',{name:'Stock',exact:true}).click();
  await page.locator('#stock-add-submit').waitFor({state:'attached'});
  for(const width of [1280,390,320]){
    await page.setViewportSize({width,height:960});
    await page.getByRole('tab',{name:'Lectores',exact:true}).click();
    const readers=page.locator('#stock-readers');await readers.getByRole('button',{name:'Añadir lector',exact:true}).waitFor();
    assert.equal(await page.locator('#stock-card').isVisible(),false);
    assert.equal(await page.locator('#stock-actions').isVisible(),false);
    assert.equal(await page.getByRole('tab',{name:'Lectores',exact:true}).getAttribute('aria-selected'),'true');
    await readers.getByRole('button',{name:'Añadir lector',exact:true}).click();
    await readers.getByRole('dialog',{name:'Añadir lector',exact:true}).waitFor();
    await page.locator('#stock-tab').evaluate(button=>button.click());
    assert.equal(await readers.locator('#reader-dialog').evaluate(dialog=>dialog.open),false);
    assert.equal(await page.locator('#stock-readers').isVisible(),false);
    assert.equal(await page.locator('#stock-card').isVisible(),true);
    assert.equal(await page.locator('#stock-actions').isVisible(),true);
    assert.ok(await page.locator('#stock-heading').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  await page.getByRole('tab',{name:'Lectores',exact:true}).click();
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  assert.equal(await page.locator('#stock-readers').isVisible(),false);
  assert.equal(await page.evaluate(()=>window.testPanel._readersRunning),false);
  await context.close();
}

async function checkGroupedCatalogBadges(browser,url,errors){
  const context=await browser.newContext({viewport:{width:1280,height:960}});
  await context.addInitScript(()=>{
    localStorage.setItem('catalog-fixture',JSON.stringify([{id:'ham',revision:1,name:'Jamón de teruel',category:'Embutido',tags:[],barcodes:[],nfc_tags:[],image_url:'',icon:'mdi:food-drumstick',currency:'EUR',price:34.90}]));
    localStorage.setItem('category-fixture',JSON.stringify([{id:'meat',name:'Embutido',color:'#e6a8d7',icon:'mdi:food-drumstick'}]));
  });
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');
  await catalog.getByRole('button',{name:'Cambiar a vista de filas',exact:true}).click();
  await catalog.getByRole('button',{name:'Agrupar por categorías',exact:true}).click();
  const group=catalog.locator('.category-group').first();await group.locator('summary').click();
  for(const width of [1280,650,390,320]){
    await page.setViewportSize({width,height:960});
    assert.equal(await group.evaluate(n=>getComputedStyle(n,'::before').content),'none');
    const product=group.locator('.product').first();
    assert.ok(await product.evaluate(card=>{const price=card.querySelector('.row-price').getBoundingClientRect(),quantity=card.querySelector('.row-quantity').getBoundingClientRect(),name=card.querySelector('.product-name').getBoundingClientRect(),edit=card.querySelector('.product-controls').getBoundingClientRect();return price.right<=quantity.left&&Math.abs((price.top+price.bottom-quantity.top-quantity.bottom)/2)<1&&name.width>=50&&name.right<=price.left&&quantity.right<=edit.left&&card.scrollWidth<=card.clientWidth+1;}),'Grouped price and quantity fit on one row without overlapping the name or edit button');
    await page.screenshot({path:'test-results/grouped-catalog-badges-'+width+'.png',fullPage:true});
  }
  await context.close();
}

async function checkCatalogViews(browser,url,errors){
  const context=await browser.newContext({viewport:{width:1280,height:960}});
  await context.addInitScript(()=>{
    localStorage.setItem('recipe-fixture',JSON.stringify([{id:'kept-recipe',name:'Receta guardada',ingredients:[]}]));
    localStorage.setItem('recommendation-fixture',JSON.stringify([{id:'kept-group',name:'Grupo guardado',product_ids:[]}]));
  });
  const page=await context.newPage();page.on('pageerror',error=>{errors.push(error.message);if(process.env.DEBUG_UI_ERRORS)console.error(error.stack);});await page.goto(url);
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');
  await catalog.locator('#view-products').waitFor();
  assert.deepEqual(await catalog.locator('.catalog-tabs .tab-label').allTextContents(),['Productos','Categorías','Pendiente']);
  assert.equal(await catalog.locator('#view-recipes,#view-recommendations').count(),0);
  for(const width of [1280,390,320]){
    await page.setViewportSize({width,height:960});
    for(const view of ['products','categories','suggestions']){
      await catalog.locator('#view-'+view).click();
      assert.equal(await catalog.locator('#view-'+view).getAttribute('aria-pressed'),'true');
      assert.equal(await catalog.locator('#recipes-view').isVisible(),false);
      assert.equal(await catalog.locator('#recommendations-view').isVisible(),false);
    }
    assert.ok(await catalog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  await catalog.evaluate(el=>{el.listItems=[];el.readerData={pending:[]};});
  assert.equal(await catalog.locator('#view-suggestions').isVisible(),true);
  assert.equal(await catalog.locator('#view-suggestions').getAttribute('aria-pressed'),'true');
  assert.equal(await catalog.locator('#suggestions-view').isVisible(),true);
  await catalog.evaluate(el=>{el.listItems=[{summary:'Producto nuevo',status:'needs_action'}];});
  await catalog.locator('#view-suggestions').waitFor();
  await catalog.locator('#view-suggestions').click();
  assert.equal(await catalog.locator('#suggestions-view').isVisible(),true);
  await catalog.evaluate(el=>{el.listItems=[];});
  assert.equal(await catalog.locator('#view-suggestions').isVisible(),true);
  assert.equal(await catalog.locator('#view-suggestions').getAttribute('aria-pressed'),'true');
  await catalog.evaluate(el=>{el.readerData={pending:[{id:'scan-test',code:'9999999999999',kind:'barcode',reader_name:'Lector'}]};});
  assert.equal(await catalog.locator('#view-suggestions').isVisible(),true);
  await catalog.evaluate(el=>{el.readerData={pending:[]};});
  assert.equal(await catalog.locator('#view-suggestions').isVisible(),true);
  assert.equal(await catalog.locator('#view-suggestions ha-icon').getAttribute('icon'),'mdi:circle-slice-5');
  assert.equal(await catalog.locator('#suggestions-list > details').count(),4);
  assert.equal(await catalog.locator('#automatic-products-title').textContent(),'Productos creados automáticamente pendientes de revisión (0)');
  await page.evaluate(()=>{
    window.catalogProducts=[
      {id:'pending-info',revision:1,name:'Producto incompleto',category:'',tags:[],barcodes:[],nfc_tags:[],image_url:'',icon:'mdi:shopping',store_links:{},commercial_references:[{id:'r1',store:'carrefour',url:'https://www.carrefour.es/supermercado/producto/R-123/p',name:'Alternativa',last_price:{price:2,currency:'EUR'}}]},
      {id:'complete-info',revision:1,name:'Producto completo',category:'',tags:[],barcodes:[],nfc_tags:[],image_url:'',icon:'mdi:shopping',store_links:{},commercial_references:[{id:'r2',store:'carrefour',name:'Alternativa completa',content_quantity:170,content_unit:'g',last_price:{price:2,currency:'EUR'}}]}
    ];window.emitCatalog();
  });
  const information=catalog.locator('#pending-information-group');
  assert.equal(await catalog.locator('#pending-information-title').textContent(),'Productos pendientes de información (1)');
  assert.equal(await information.locator('.pending-information-row').count(),0); // Rows are built only on expansion.
  assert.equal(await information.locator('isl-dev-pending-information-refresh').count(),0);
  assert.deepEqual(await catalog.locator('#suggestions-list > details > summary > ha-icon').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('icon'))),['mdi:cart-outline','mdi:barcode-scan','mdi:text-box-edit-outline','mdi:auto-fix']);
  assert.equal(await catalog.locator('#suggestions-list > details > summary').evaluateAll(nodes=>new Set(nodes.map(node=>getComputedStyle(node).padding)).size),1);
  await information.locator('summary').click();
  await information.getByRole('button',{name:'Completar información de Producto incompleto',exact:true}).click();
  const editor=catalog.getByRole('dialog',{name:'Editar producto',exact:true});await editor.waitFor();
  assert.equal(await editor.getByRole('button',{name:'Alternativas',exact:true}).getAttribute('aria-pressed'),'true');
  await editor.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
  await page.evaluate(()=>{window.catalogProducts[0].commercial_references[0].content_quantity=250;window.catalogProducts[0].commercial_references[0].content_unit='g';window.emitCatalog();});
  assert.equal(await catalog.locator('#pending-information-title').textContent(),'Productos pendientes de información (0)');
  assert.equal(await information.locator('.pending-information-row').count(),0);
  assert.equal(await catalog.locator('#view-suggestions').isVisible(),true);
  assert.equal(await page.evaluate(()=>window.catalogRecipes[0].id),'kept-recipe');
  assert.equal(await page.evaluate(()=>window.recommendationCategories[0].id),'kept-group');
  await context.close();
}

async function checkLidlCatalogPrices(browser,url,errors){
  const context=await browser.newContext({viewport:{width:1280,height:960}});
  await context.addInitScript(()=>{
    localStorage.setItem('catalog-fixture',JSON.stringify([{id:'yogurt',revision:1,name:'Yogur',category:'',tags:[],store_links:{},commercial_references:[
      {id:'lidl-option',store:'lidl',name:'GRIEGO NATURAL LIGHT',reference_id:'11139074',ticket_reference_id:'5720480',ean:'',url:''},
      {id:'carrefour-option',store:'carrefour',name:'YOGUR',reference_id:'R-prod123',ean:'',url:''}]}]));
    localStorage.setItem('isl-dev-catalog-layout','rows');localStorage.setItem('isl-dev-catalog-order','categories');localStorage.setItem('isl-dev-catalog-grouping','store');
    window.storePriceFixture=[{catalog_product_id:'yogurt',store:'lidl',price:1.39,currency:'EUR',source:'receipt',reference_id:'5720480',commercial_reference_id:'lidl-option'},
      {catalog_product_id:'yogurt',store:'carrefour',price:2.99,currency:'EUR',source:'receipt',commercial_reference_id:'carrefour-option'}];
  });
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=page.locator('isl-dev-catalog');
  const lidl=catalog.locator('.category-group[data-group-key="store:lidl"]'),carrefour=catalog.locator('.category-group[data-group-key="store:carrefour"]');
  await lidl.locator('summary').click();await carrefour.locator('summary').click();
  await lidl.locator('.row-price').waitFor();assert.match(await lidl.locator('.row-price').textContent(),/1,39/);
  assert.match(await carrefour.locator('.row-price').textContent(),/2,99/);
  assert.ok(await page.evaluate(()=>window.priceStoreRequests.includes('lidl')));
  assert.equal(await lidl.locator('.row-price').getAttribute('title'),'Último precio guardado · Lidl');
  for(const width of [390,320]){await page.setViewportSize({width,height:844});assert.match(await lidl.locator('.row-price').textContent(),/1,39/);}
  await context.close();
}

async function checkCatalogComparison(browser,url,errors){
  const context=await browser.newContext({viewport:{width:1280,height:960}});
  await context.addInitScript(()=>localStorage.setItem('catalog-fixture',JSON.stringify([
    {id:'compared',name:'Patatas',revision:1,category:'Despensa'},
    {id:'single',name:'Solo una tienda',revision:1},
    {id:'unknown',name:'Sin contenido',revision:1},
    {id:'none',name:'Sin precio',revision:1}
  ])));
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.evaluate(()=>{
    const at=Date.now()/1000-60;
    window.comparisonFixture={stores:['carrefour','alcampo','lidl'],observations:[
      {product_id:'compared',store:'carrefour',price:2,currency:'EUR',ean:'8410199023094',pack_quantity:500,pack_unit:'g',at},
      {product_id:'compared',store:'alcampo',price:1.5,currency:'EUR',ean:'4006381333931',pack_quantity:1,pack_unit:'kg',at},
      {product_id:'single',store:'alcampo',price:3,currency:'EUR',ean:'8410199023094',at},
      {product_id:'unknown',store:'carrefour',price:2,currency:'EUR',format_pending:true,at},
      {product_id:'unknown',store:'lidl',price:1,currency:'EUR',format_pending:true,at}
    ]};
  });
  await page.getByRole('button',{name:'Analítica',exact:true}).click();
  await page.getByRole('tab',{name:'Comparativa',exact:true}).click();
  const analytics=page.locator('isl-dev-analytics');await analytics.locator('tbody tr').first().waitFor();
  assert.equal(await analytics.locator('tbody tr').count(),1);
  assert.equal(await analytics.locator('tbody tr[data-product-id="compared"]').count(),1);
  assert.equal(await analytics.locator('tbody tr[data-product-id="unknown"]').count(),0);
  assert.equal(await analytics.locator('.rank-row[data-store="lidl"]').count(),0);
  assert.equal(await analytics.locator('.rank-row[data-store="carrefour"]').count(),0);
  assert.match(await analytics.locator('tbody tr[data-product-id="compared"]').textContent(),/4,00/);
  assert.match(await analytics.locator('tbody tr[data-product-id="compared"]').textContent(),/€\/kg/);
  assert.equal(await analytics.locator('tbody th small').count(),0);
  assert.equal(await analytics.locator('.stats .stat').count(),2);
  assert.equal(await analytics.getByText('Precio más antiguo del análisis',{exact:true}).count(),0);
  assert.equal(await analytics.locator('.rank-row[data-store="alcampo"]').count(),1);
  assert.equal(await analytics.getByRole('button',{name:'Compras pasadas',exact:true}).count(),0);
  for(const label of ['Tienda','Antigüedad del precio','Moneda'])assert.equal(await analytics.getByLabel(label,{exact:true}).count(),0);
  assert.equal(await analytics.getByText(/Comparamos precios por kg|Se cuentan los mínimos/).count(),0);
  assert.equal(await analytics.getByLabel('Categoría',{exact:true}).count(),0);assert.equal(await analytics.getByLabel('Buscar producto',{exact:true}).count(),0);
  assert.equal(await analytics.locator('tbody tr').count(),1);
  for(const width of [1280,390,320]){
    await page.setViewportSize({width,height:960});
    assert.ok(await analytics.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
    assert.equal(await analytics.locator('tbody td').first().evaluate(node=>getComputedStyle(node).textAlign),'center');
    assert.equal(await analytics.locator('tbody th').first().evaluate(node=>getComputedStyle(node).textAlign),'left');
    assert.equal(await analytics.locator('.stat').first().evaluate(node=>getComputedStyle(node).justifyContent),'center');
    await page.screenshot({path:`test-results/analytics-comparison-${width}.png`,fullPage:true});
  }
  await context.close();
}

async function checkCatalogSources(browser,url,errors){
  const context=await browser.newContext({viewport:{width:1280,height:960}}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  assert.equal(await page.evaluate(()=>window.catalogSourceSubscriptions??0),0);
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  const settings=page.locator('isl-dev-settings');await settings.getByRole('button',{name:'Tiendas',exact:true}).click();
  const source=settings.locator('isl-dev-catalog-sources'),toggle=source.getByRole('switch',{name:'Completar productos con Alcampo'});
  await toggle.waitFor();assert.equal(await toggle.isChecked(),false);
  await source.getByRole('button',{name:'Configurar catálogo de Alcampo',exact:true}).click();
  const options=source.locator('#catalog-options-dialog'),visible=options.getByRole('switch',{name:'Mostrar tienda en el catálogo',exact:true});
  assert.equal(await visible.isChecked(),false);
  await visible.check();assert.equal(await page.evaluate(()=>window.catalogSourceFixture.show_store),true);
  await options.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
  await toggle.check();const popup=source.getByRole('dialog',{name:'Catálogo de Alcampo',exact:true});await popup.waitFor();
  assert.equal(await popup.getByText(/Siguiente petición|aunque cierres este popup/).count(),0);
  await page.evaluate(()=>window.emitCatalogSource({...window.catalogSourceFixture,processed:1,updated:1}));
  assert.equal(await popup.locator('#percentage').textContent(),'50 %');
  assert.equal(await source.getByRole('button',{name:'Ver progreso de Alcampo',exact:true}).count(),0);
  assert.equal(await page.evaluate(()=>window.catalogSourceSets),1);
  await page.setViewportSize({width:390,height:844});
  assert.ok(await popup.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.screenshot({path:'test-results/catalog-source-progress-mobile.png',fullPage:true});
  await popup.getByRole('button',{name:'Cerrar ventana',exact:true}).click();await toggle.uncheck();
  const mercadona=source.locator('isl-dev-mercadona-catalog'),mercadonaToggle=mercadona.getByRole('switch',{name:'Completar productos con Mercadona',exact:true});
  assert.equal(await mercadonaToggle.isChecked(),false);
  await mercadona.getByRole('button',{name:'Configurar catálogo de Mercadona',exact:true}).click();
  const mercadonaOptions=mercadona.locator('#catalog-options-dialog');
  assert.equal(await mercadonaOptions.getByRole('switch',{name:'Mostrar tienda en el catálogo',exact:true}).isChecked(),false);
  await mercadonaOptions.getByRole('switch',{name:'Mostrar tienda en el catálogo',exact:true}).check();
  assert.equal(await page.evaluate(()=>window.mercadonaSourceFixture.show_store),true);
  await mercadonaOptions.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
  await mercadonaToggle.check();const mercadonaPopup=mercadona.getByRole('dialog',{name:'Catálogo de Mercadona',exact:true});await mercadonaPopup.waitFor();
  await page.evaluate(()=>window.emitMercadonaCatalogSource({...window.mercadonaSourceFixture,running:true,processed:1,total:2,current:'Tomate'}));
  assert.equal(await mercadonaPopup.locator('#percentage').textContent(),'50 %');
  assert.equal(await toggle.isChecked(),false);
  await page.evaluate(()=>{window.mercadonaSourceFixture={...window.mercadonaSourceFixture,processed:2,phase:'finished',running:false};});
  await mercadonaPopup.getByText('100 %',{exact:true}).waitFor();
  await page.evaluate(()=>window.emitMercadonaCatalogSource({...window.mercadonaSourceFixture,total:0,processed:0,updated:0,phase:'finished',ean_summary:{catalog_eans:79,matched_eans:0}}));
  await mercadonaPopup.getByText('No hay coincidencias exactas para los 79 EAN de tu catálogo.',{exact:true}).waitFor();
  await page.evaluate(()=>window.emitMercadonaCatalogSource({...window.mercadonaSourceFixture,ean_summary:{catalog_eans:79,matched_eans:3}}));
  await mercadonaPopup.getByText('3 EAN coincidentes. No hay cambios pendientes para esas coincidencias.',{exact:true}).waitFor();
  await page.evaluate(()=>window.emitMercadonaCatalogSource({...window.mercadonaSourceFixture,phase:'error'}));
  await mercadonaPopup.getByText('No se ha podido completar la revisión.',{exact:true}).waitFor();
  assert.equal(await mercadonaPopup.locator('.track').getAttribute('data-indeterminate'),'false');

  assert.ok(await page.evaluate(()=>window.catalogStatusReads>0));
  await mercadonaPopup.getByRole('button',{name:'Cerrar ventana',exact:true}).click();await mercadonaToggle.uncheck();
  for(const [key,name] of [['masymas','Masymas'],['bm','BM'],['consum','Consum'],['lasirena','La Sirena'],['eroski','Eroski']]){
    const tile=source.locator(`isl-dev-${key}-catalog`),enabled=tile.getByRole('switch',{name:`Completar productos con ${name}`,exact:true});
    assert.equal(await enabled.isChecked(),false);
    await tile.getByRole('button',{name:`Configurar catálogo de ${name}`,exact:true}).click();
    const options=tile.getByRole('dialog',{name:`Catálogo de ${name}`,exact:true});
    assert.equal(await options.getByRole('switch',{name:'Mostrar tienda en el catálogo',exact:true}).isChecked(),false);
    assert.equal(await options.getByRole('switch',{name:'Confirmar compras automáticamente',exact:true}).isChecked(),false);
    await options.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await enabled.check();
    const progress=tile.getByRole('dialog',{name:`Catálogo de ${name}`,exact:true});
    await progress.getByText('100 %',{exact:true}).waitFor();
    await progress.getByRole('button',{name:'Cerrar ventana',exact:true}).click();await enabled.uncheck();
  }
  assert.equal(await source.locator('isl-dev-eci-catalog').count(),0);
  assert.equal(await source.getByRole('switch',{name:'Completar productos con El Corte Inglés',exact:true}).count(),0);
  await settings.getByRole('button',{name:'General',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.catalogSourceSubscriptions),0);
  await context.close();
  const grouped=await browser.newContext({viewport:{width:390,height:844}});
  await grouped.addInitScript(()=>localStorage.setItem('catalog-fixture',JSON.stringify([{id:'one',revision:1,name:'Producto',category:'',tags:[],image_url:'',icon:'',store_links:{},barcodes:['8410199023094'],commercial_references:[
    {id:'a',store:'carrefour',ean:'8410199023094',name:'Producto de marca',url:'',reference_id:'a'},
    {id:'b',store:'alcampo',ean:'08410199023094',name:'Producto de marca',url:'',reference_id:'b'},
    {id:'c',store:'carrefour',ean:'8410422111086',name:'Otro formato',url:'',reference_id:'c'}]}])));
  const p=await grouped.newPage();p.on('pageerror',error=>errors.push(error.message));await p.goto(url);
  await p.getByRole('button',{name:'Catálogo',exact:true}).click();const catalog=p.locator('isl-dev-catalog');
  await catalog.getByRole('button',{name:'Cambiar a vista de filas',exact:true}).click();await catalog.getByRole('button',{name:'Editar Producto',exact:true}).click();
  const form=catalog.getByRole('dialog',{name:'Editar producto',exact:true});await form.getByRole('button',{name:'Alternativas',exact:true}).click();
  assert.equal(await form.locator('.product-ean-group').count(),1);assert.equal(await form.locator('.product-ean-group[open]').count(),0);
  assert.match(await form.locator('.product-ean-group > summary .option-ean').textContent(),/EAN: 0?8410199023094/);
  assert.equal(await form.locator('.product-ean-group .product-option .option-ean').count(),0);
  assert.equal(await form.locator('#retrieve-product-data').evaluate(button=>getComputedStyle(button).backgroundColor),'rgb(38, 112, 82)');
  assert.equal(await form.locator('#retrieve-product-data').evaluate(button=>getComputedStyle(button).borderTopWidth),'0px');
  assert.equal(await form.locator('.product-ean-group .product-option').count(),2);
  await form.locator('.product-ean-group > summary').click();
  const shared=form.locator('.product-ean-group > .reference-common-fields');
  assert.equal(await shared.count(),1);
  assert.equal(await shared.getByLabel('Unidades incluidas',{exact:true}).inputValue(),'1');
  assert.equal(await form.locator('.product-ean-group .product-option .reference-common-fields').count(),0);
  const individual=form.locator('.product-alternative').filter({hasText:'Otro formato'});
  await individual.locator(':scope > summary').click();
  for(const width of [1280,390,320]){
    await p.setViewportSize({width,height:844});
    assert.ok(await individual.evaluate(el=>{
      const brand=el.querySelector('.option-brand input').getBoundingClientRect();
      const mode=el.querySelector('.option-sale-mode select').getBoundingClientRect();
      return mode.left>=brand.right&&Math.abs(mode.bottom-brand.bottom)<2&&el.scrollWidth<=el.clientWidth+1;
    }),'Brand and sale mode must share a row at '+width+'px');
    assert.ok(await individual.locator('.option-sale-mode select,.reference-content-controls select').evaluateAll(selects=>selects.every(select=>{const css=getComputedStyle(select);return ['Top','Right','Bottom','Left'].every(side=>css['border'+side+'Width']==='1px'&&css['border'+side+'Color']===css.borderTopColor);})),'Alternative select borders at '+width);
  }
  await p.screenshot({path:'test-results/product-sale-price-row-mobile.png',fullPage:true});
  await individual.locator(':scope > summary').click();
  await shared.getByLabel('Marca',{exact:true}).fill('Marca compartida');
  await shared.getByLabel('Contenido por envase',{exact:true}).fill('500');
  await shared.getByLabel('Unidad de medida',{exact:true}).selectOption('g');
  await shared.getByLabel('Unidades incluidas',{exact:true}).fill('6');
  for(const width of [1280,390,320]){
    await p.setViewportSize({width,height:844});
    const aligned=await shared.evaluate(el=>{
      const inputs=['Contenido por envase','Unidad de medida'].map(name=>el.querySelector('[aria-label="'+name+'"]'));
      inputs.push(el.querySelector('.option-pack input'));
      const boxes=inputs.map(input=>input.getBoundingClientRect());
      return boxes.every(box=>Math.abs(box.bottom-boxes[0].bottom)<2)&&boxes[1].right<=boxes[0].left&&boxes[0].right<=boxes[2].left&&el.scrollWidth<=el.clientWidth+1;
    });
    assert.ok(aligned,'Package fields must fit on one line at '+width+'px');
  }
  await p.setViewportSize({width:390,height:844});
  await form.locator('.product-ean-group .product-option[data-store="alcampo"] > summary').click();
  await form.locator('.product-ean-group .product-option[data-store="alcampo"]').getByLabel('Precio por envase',{exact:true}).fill('2.50');
  await form.locator('.product-ean-group .product-option[data-store="carrefour"] > summary').click();
  await form.locator('.product-ean-group .product-option[data-store="carrefour"]').getByLabel('Precio por envase',{exact:true}).fill('3.75');
  assert.equal(await p.evaluate(()=>window.catalogProducts[0].commercial_references[0].brand),undefined);
  await p.screenshot({path:'test-results/product-ean-group-mobile.png',fullPage:true});
  assert.ok(await form.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  const savedOptions=await p.evaluate(()=>window.catalogProducts[0].commercial_references);
  assert.deepEqual(savedOptions.slice(0,2).map(ref=>[ref.brand,ref.content_quantity,ref.content_unit,ref.content_confirmed]),[['Marca compartida',500,'g',true],['Marca compartida',500,'g',true]]);
  assert.deepEqual(savedOptions.slice(0,2).map(ref=>ref.last_price.price),[3.75,2.5]);
  assert.equal(savedOptions[2].content_quantity,undefined);
  assert.deepEqual(savedOptions.slice(0,2).map(ref=>ref.pack_count),[6,6]);
  await catalog.getByRole('button',{name:'Editar Producto',exact:true}).click();
  await form.getByRole('button',{name:'Alternativas',exact:true}).click();
  await form.locator('.product-ean-group > summary').click();
  await shared.getByLabel('Unidad de medida',{exact:true}).selectOption('');
  await shared.getByLabel('Unidades incluidas',{exact:true}).fill('');
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  const optional=await p.evaluate(()=>window.catalogProducts[0].commercial_references.slice(0,2));
  assert.ok(optional.every(ref=>ref.content_quantity===500&&ref.content_unit===''&&!ref.content_confirmed&&ref.pack_count===undefined));
  await catalog.getByRole('button',{name:'Editar Producto',exact:true}).click();
  await form.getByRole('button',{name:'Alternativas',exact:true}).click();
  await form.locator('.product-ean-group > summary').click();
  assert.equal(await shared.getByLabel('Marca',{exact:true}).inputValue(),'Marca compartida');
  assert.equal(await shared.getByLabel('Contenido por envase',{exact:true}).inputValue(),'500');
  await shared.getByLabel('Marca',{exact:true}).fill('Cambio sin guardar');
  await form.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
  assert.equal(await p.evaluate(()=>window.catalogProducts[0].commercial_references[0].brand),'Marca compartida');
  await catalog.getByRole('button',{name:'Agrupar por categorías',exact:true}).click();
  await catalog.getByRole('button',{name:'Cambiar criterio de agrupación',exact:true}).click();
  await catalog.getByRole('dialog',{name:'Agrupar productos por',exact:true}).getByRole('button',{name:'Tienda',exact:true}).click();
  assert.deepEqual(await catalog.locator('.category-group-title').allTextContents(),['Alcampo (1)','Carrefour (1)']);
  assert.equal(await catalog.locator('.category-group[open]').count(),0);
  await catalog.evaluate(el=>{
    el._catalog.products[0].price=99;el._catalog.products[0].currency='EUR';
    el.priceData={enabled:true,favorite:'carrefour',offers:[
      {catalog_product_id:'one',store:'carrefour',price:3.75,currency:'EUR'},
      {catalog_product_id:'one',store:'alcampo',price:2.5,currency:'EUR'}]};
  });
  await expandCatalogGroups(catalog);
  const alcampoPrice=catalog.locator('.category-group[aria-label="Alcampo"] .row-price');
  const carrefourPrice=catalog.locator('.category-group[aria-label="Carrefour"] .row-price');
  assert.match(await alcampoPrice.textContent(),/2,50/);
  assert.match(await carrefourPrice.textContent(),/3,75/);
  await catalog.evaluate(el=>{el.priceData={...el._priceData,offers:el._priceData.offers.filter(offer=>offer.store==='carrefour')};});
  assert.equal(await alcampoPrice.count(),0);
  assert.match(await carrefourPrice.textContent(),/3,75/);
  await catalog.getByRole('button',{name:'Ordenar alfabéticamente',exact:true}).click();
  assert.match(await catalog.locator('.product .row-price').textContent(),/3,75/);
  await catalog.getByRole('button',{name:'Agrupar por tienda',exact:true}).click();
  // Explicit options work without legacy store_links or an enabled account.
  await p.evaluate(()=>{window.listSettings.stores={alcampo:{enabled:false},carrefour:{enabled:false}};window.emitSettings();});
  assert.deepEqual(await catalog.locator('.category-group-title').allTextContents(),['Alcampo (1)','Carrefour (1)']);
  await catalog.locator('.category-group[aria-label="Alcampo"] > summary').click();
  assert.equal(await catalog.locator('.category-group[aria-label="Alcampo"] .product').count(),1);
  await p.evaluate(()=>{window.catalogProducts[0].commercial_references.find(ref=>ref.store==='alcampo').active=false;window.emitCatalog();});
  assert.deepEqual(await catalog.locator('.category-group-title').allTextContents(),['Carrefour (1)']);
  await catalog.getByRole('button',{name:'Ordenar alfabéticamente',exact:true}).click();
  await catalog.getByRole('button',{name:'Editar Producto',exact:true}).click();
  await form.getByRole('button',{name:'Alternativas',exact:true}).click();
  await openStoreOption(form.locator('.product-option').first());
  const weighed=form.locator('.reference-common-fields').first();
  assert.equal(await weighed.getByLabel('Tipo de venta',{exact:true}).inputValue(),'package');
  await weighed.getByLabel('Contenido por envase',{exact:true}).fill('');
  await weighed.getByLabel('Unidad de medida',{exact:true}).selectOption('kg');
  assert.equal(await weighed.getByLabel('Contenido por envase',{exact:true}).isVisible(),true);
  assert.equal(await form.getByLabel('Precio por envase',{exact:true}).count(),2);
  await weighed.getByLabel('Tipo de venta',{exact:true}).selectOption('weight');
  assert.equal(await weighed.getByLabel('Contenido por envase',{exact:true}).isVisible(),true);
  assert.equal(await weighed.getByLabel('Contenido por envase',{exact:true}).isDisabled(),true);
  assert.equal(await weighed.getByLabel('Unidades incluidas',{exact:true}).isVisible(),true);
  assert.equal(await weighed.getByLabel('Unidades incluidas',{exact:true}).isDisabled(),true);
  assert.deepEqual(await weighed.getByLabel('Unidad de medida',{exact:true}).locator('option:enabled').evaluateAll(options=>options.map(o=>o.value)),['g','kg']);
  await form.locator('.product-option[data-store="carrefour"]').getByLabel('Precio por kg',{exact:true}).fill('10');
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  const weightedOption=await p.evaluate(()=>window.catalogProducts[0].commercial_references.find(ref=>ref.active!==false));
  assert.equal(weightedOption.content_confirmed,true);assert.equal(weightedOption.content_quantity,null);
  assert.equal(weightedOption.sale_mode,'weight');
  assert.equal(weightedOption.measure_price.price,10);assert.equal(weightedOption.measure_price.unit,'kg');
  await catalog.getByRole('button',{name:'Editar Producto',exact:true}).click();
  await form.getByRole('button',{name:'Alternativas',exact:true}).click();
  await openStoreOption(form.locator('.product-option').first());
  assert.equal(await weighed.getByLabel('Tipo de venta',{exact:true}).inputValue(),'weight');
  assert.equal(await weighed.getByLabel('Contenido por envase',{exact:true}).isVisible(),true);
  assert.equal(await weighed.getByLabel('Contenido por envase',{exact:true}).isDisabled(),true);
  await p.screenshot({path:'test-results/product-sale-mode-weight-mobile.png',fullPage:true});
  await weighed.getByLabel('Tipo de venta',{exact:true}).selectOption('package');
  assert.equal(await weighed.getByLabel('Contenido por envase',{exact:true}).isVisible(),true);
  assert.equal(await weighed.getByLabel('Contenido por envase',{exact:true}).isDisabled(),false);
  assert.equal(await weighed.getByLabel('Unidades incluidas',{exact:true}).isDisabled(),false);
  await weighed.getByLabel('Contenido por envase',{exact:true}).fill('500');
  await weighed.getByLabel('Unidad de medida',{exact:true}).selectOption('g');
  await weighed.getByLabel('Unidades incluidas',{exact:true}).fill('6');
  assert.equal(await form.getByLabel('Precio por envase',{exact:true}).count(),2);
  await weighed.getByLabel('Tipo de venta',{exact:true}).selectOption('weight');
  await weighed.getByLabel('Tipo de venta',{exact:true}).selectOption('package');
  assert.equal(await weighed.getByLabel('Contenido por envase',{exact:true}).inputValue(),'500');
  assert.equal(await weighed.getByLabel('Unidades incluidas',{exact:true}).inputValue(),'6');
  await form.getByRole('button',{name:'Guardar producto',exact:true}).click();await form.waitFor({state:'hidden'});
  const packagedOption=await p.evaluate(()=>window.catalogProducts[0].commercial_references.find(ref=>ref.active!==false));
  assert.equal(packagedOption.sale_mode,'package');assert.equal(packagedOption.content_quantity,500);assert.equal(packagedOption.content_unit,'g');
  await p.evaluate(()=>{
    const base={revision:1,category:'',image_url:'',icon:'',tags:[],barcodes:[],nfc_tags:[],store_links:{},commercial_references:[]};
    window.catalogProducts=[
      {...base,id:'no-price',name:'Sin precio',commercial_references:[{store:'carrefour',name:'Formato conocido',ean:'8410199023094',content_quantity:170,content_unit:'g'}]},
      {...base,id:'no-format',name:'Sin formato',commercial_references:[{store:'carrefour',name:'Formato pendiente',reference_id:'pending',last_price:{price:2.5,currency:'EUR'}}]},
      {...base,id:'name-only',name:'Solo nombre',commercial_references:[{store:'carrefour',name:'Identificado por nombre'}]},
      {...base,id:'legacy-only',name:'Vínculo antiguo',store_links:{carrefour:'https://www.carrefour.es/supermercado/ejemplo/R-prod1/p'}},
      {...base,id:'multiple',name:'Varias tiendas',commercial_references:[{store:'carrefour',name:'Opción incompleta'},{store:'alcampo',name:'Otra opción incompleta'}]},
      {...base,id:'excluded',name:'Excluido',store_links:{carrefour:'https://www.carrefour.es/supermercado/ejemplo/R-prod2/p'},commercial_references:[{store:'carrefour',name:'Desvinculado',active:false}]}
    ];window.listSettings.stores.carrefour.enabled=true;window.emitSettings();window.emitCatalog();
  });
  await catalog.getByRole('button',{name:'Agrupar por tienda',exact:true}).click();
  assert.deepEqual(await catalog.locator('.category-group-title').allTextContents(),['Alcampo (1)','Carrefour (5)']);
  const incompleteGroup=catalog.locator('.category-group[aria-label="Carrefour"]');
  await incompleteGroup.locator('> summary').click();
  assert.deepEqual(await incompleteGroup.locator('.product-name h2').allTextContents(),['Sin formato','Sin precio','Solo nombre','Varias tiendas','Vínculo antiguo']);
  assert.equal(await incompleteGroup.locator('.row-price').count(),0);
  await grouped.close();
}

async function checkLazySections(browser,url,errors){
  const context=await browser.newContext({viewport:{width:1280,height:960}}),page=await context.newPage();
  const requests=[];page.on('request',request=>requests.push(new URL(request.url()).pathname));page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url);await page.locator('#pending').getByText('Cacao',{exact:true}).waitFor();
  const heavy=['/stock-panel.js','/catalog-panel.js','/settings-panel.js','/analytics-panel.js','/purchases-panel.js','/vendor/leaflet/leaflet.js'];
  assert.deepEqual(requests.filter(path=>heavy.includes(path)),[]);
  assert.equal(await page.evaluate(()=>window.wsRequests.some(type=>/\/(stock|readers|receipts)\//.test(type))),false);
  assert.equal(await page.evaluate(()=>document.querySelector('improved-shopping-list-dev-panel').shadowRoot.querySelector('isl-dev-catalog').shadowRoot),null);
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();await page.locator('isl-dev-catalog #catalog-grid').waitFor({state:'attached'});
  assert.ok(requests.includes('/catalog-panel.js'));assert.ok(!requests.includes('/settings-panel.js'));assert.ok(!requests.includes('/vendor/leaflet/leaflet.js'));
  assert.equal(await page.evaluate(()=>document.querySelector('improved-shopping-list-dev-panel')._catalog===document.querySelector('improved-shopping-list-dev-panel').shadowRoot.querySelector('isl-dev-catalog')._catalog),true);
  const catalogGets=await page.evaluate(()=>window.wsRequests.filter(type=>type==='improved_shopping_list_dev/catalog/get').length);
  await page.getByRole('button',{name:'Lista',exact:true}).click();await page.locator('#pending').getByText('Cacao',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();await page.locator('isl-dev-catalog #catalog-grid').waitFor({state:'attached'});
  assert.equal(await page.evaluate(()=>window.wsRequests.filter(type=>type==='improved_shopping_list_dev/catalog/get').length),catalogGets);
  await page.getByRole('button',{name:'Analítica',exact:true}).click();await page.locator('isl-dev-purchases #history').waitFor({state:'attached'});
  assert.ok(requests.includes('/purchases-panel.js'));assert.ok(!requests.includes('/analytics-panel.js'));
  await page.getByRole('tab',{name:'Comparativa',exact:true}).click();await page.locator('isl-dev-analytics #comparison').waitFor({state:'attached'});
  assert.ok(requests.includes('/analytics-panel.js'));
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.locator('isl-dev-settings #settings-view-lists').waitFor();assert.ok(requests.includes('/settings-panel.js'));
  await page.getByRole('button',{name:'Lista',exact:true}).click();await page.locator('#pending').getByText('Cacao',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.listenerCount()),5);
  await page.evaluate(()=>{
    const old=window.testPanel,fresh=document.createElement('improved-shopping-list-dev-panel');
    fresh.hass=old._hass;fresh.panel=old._panel;old.replaceWith(fresh);window.testPanel=fresh;
  });
  await page.locator('#pending').getByText('Cacao',{exact:true}).waitFor();
  assert.equal(await page.locator('isl-dev-catalog dialog').count(),0);
  assert.equal(await page.locator('isl-dev-settings dialog').count(),0);
  assert.equal(await page.locator('#stock-editor-dialog').count(),0);
  assert.equal(await page.evaluate(()=>window.listenerCount()),5);
  await page.getByRole('button',{name:'Stock',exact:true}).click();await page.locator('#stock-editor-dialog').waitFor({state:'attached'});
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();await page.locator('isl-dev-catalog #catalog-grid').waitFor({state:'attached'});
  await page.evaluate(()=>window.testPanel.remove());assert.equal(await page.evaluate(()=>window.listenerCount()),0);
  console.log('Lazy sections: no hidden views, stock/readers/history requests or map at startup; shared catalog and navigation verified.');
  await context.close();
}

async function checkAttentionIndicators(browser,url,errors){
  const context=await browser.newContext({viewport:{width:1280,height:960}}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));await page.goto(url);
  await page.locator('#pending').getByText('Cacao',{exact:true}).waitFor();
  for(const id of ['nav-catalog','nav-stock','nav-analytics'])assert.equal(await page.locator('#'+id).getAttribute('data-attention'),'false');
  await page.evaluate(()=>{window.attentionFixture={catalog_new:2,low_stock:1,purchases:3};window.emitAttention();});
  await page.locator('#nav-catalog[data-attention=true]').waitFor();
  assert.equal(await page.evaluate(()=>window.wsRequests.some(type=>/\/(stock|readers|receipts)\//.test(type))),false);
  for(const id of ['nav-catalog','nav-stock','nav-analytics'])assert.equal(await page.locator('#'+id).getAttribute('data-attention'),'true');
  for(const width of [320,1280]){
    await page.setViewportSize({width,height:960});
    assert.deepEqual(await page.locator('#nav-catalog').evaluate(button=>{const dot=getComputedStyle(button,'::after');return [dot.width,dot.height,dot.borderRadius,dot.backgroundColor];}),['8px','8px','50%','rgb(211, 47, 47)']);
    assert.equal(await page.locator('header').evaluate(header=>header.scrollWidth>innerWidth),false);
  }
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();
  const catalog=page.locator('isl-dev-catalog');await catalog.locator('#view-suggestions[data-attention=true]').waitFor();
  assert.match(await catalog.locator('#view-suggestions').getAttribute('aria-description'),/2$/);
  await page.getByRole('button',{name:'Analítica',exact:true}).click();
  await page.locator('#purchases-tab[data-attention=true]').waitFor();
  await page.screenshot({path:'test-results/navigation-attention.png',fullPage:true});
  await page.evaluate(()=>{window.attentionFixture={catalog_new:0,low_stock:0,purchases:0};window.emitAttention();});
  await page.locator('#nav-analytics[data-attention=false]').waitFor();
  for(const id of ['nav-catalog','nav-stock','nav-analytics','purchases-tab']){
    assert.equal(await page.locator('#'+id).getAttribute('data-attention'),'false');
    assert.equal(await page.locator('#'+id).getAttribute('aria-description'),null);
  }
  await page.getByRole('button',{name:'Catálogo',exact:true}).click();
  assert.equal(await catalog.locator('#view-suggestions').getAttribute('data-attention'),'false');
  await page.evaluate(()=>window.testPanel.remove());assert.equal(await page.evaluate(()=>window.listenerCount()),0);
  await context.close();
}

async function checkPendingTicketFeatures(browser,url,errors){
  const page=await browser.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.testPanel?._versionNotice);
  await page.evaluate(async()=>{
    const panel=window.testPanel,original=panel._hass.callWS;window.featureCalls=[];window.searchMode='unique';
    panel._hass.callWS=async message=>{
      window.featureCalls.push(message);
      if(message.type.endsWith('/panel_version'))return {version:'0.93.0'};
      if(message.type.endsWith('/catalog/search_stores')){
        if(window.searchMode==='powdered-cheese'){
          const cheese={name:'Formatge en pols especial pasta barreja Hacendado',url:'https://tienda.mercadona.es/product/51151',reference_id:'51151',price:1.25,format:'Paquet · 0,15 kg',search_complete:true};
          return {results:[{store:'mercadona',store_name:'Mercadona',candidates:[cheese,{...cheese,name:'Formatge en pols grana padano Hacendado',url:'https://tienda.mercadona.es/product/51146',reference_id:'51146',price:1.65}]}],browser:[]};
        }
        if(window.searchMode==='divertida'){
          const chocolate={name:'Galetes Divertides xocolata amb llet Hacendado',url:'https://tienda.mercadona.es/product/52592',reference_id:'52592',price:1.80,pack_units:6,format:'Capsa · 0,251 kg',search_complete:true};
          return {results:[{store:'mercadona',store_name:'Mercadona',candidates:message.query==='DIVERTIDA'?[{...chocolate,name:'Galetes Divertides amb cereals Hacendado',price:1.90,url:'https://tienda.mercadona.es/product/22688'},chocolate]:[]}],browser:[]};
        }
        if(window.searchMode==='coques'){
          const corn={name:'Coquetes de blat de moro Hacendado',url:'https://tienda.mercadona.es/product/14158',reference_id:'14158',price:1.10,format:'Paquet · 0,12 kg',search_complete:true};
          return {results:[{store:'mercadona',store_name:'Mercadona',candidates:message.query==='COQUES'?[{...corn,price:2.15,url:'https://tienda.mercadona.es/product/82908'},corn,{...corn,name:"Coquetes d'arròs Hacendado",url:'https://tienda.mercadona.es/product/14013',reference_id:'14013',format:'Paquet · 0,124 kg'}]:[]}],browser:[]};
        }
        if(window.searchMode==='fuet'){
          const fuet={name:'Fuet espetec Hacendado',url:'https://tienda.mercadona.es/product/55108',reference_id:'55108',price:2.50,approximate:true,fixed_unit_price:true,format:'Peça · 0,24 kg aprox.',search_complete:true};
          return {results:[{store:'mercadona',store_name:'Mercadona',candidates:message.query==='FUET'?[fuet]:[]}],browser:[]};
        }
        if(window.searchMode==='maxi'){
          const turkey={name:'Maxi gall dindi Hacendado talls fins',url:'https://tienda.mercadona.es/product/22430',reference_id:'22430',price:2.95,packaging:'Paquet',format:'Paquet · 0,4 kg',search_complete:true};
          return {results:[{store:'mercadona',store_name:'Mercadona',candidates:message.query==='MAXI'?[{...turkey,name:'Maxi york Hacendado talls fins',price:2.20,url:'https://tienda.mercadona.es/product/56115'},turkey,{...turkey,price:3.05,url:'https://tienda.mercadona.es/product/1'}]:[]}],browser:[]};
        }
        if(window.searchMode.startsWith('loin')){
          const loin={name:'Llom embotit Hacendado talls',url:'https://tienda.mercadona.es/product/86444',reference_id:'86444',price:2.55,pack_units:4,format:'Pack de 4 · 0,15 kg',search_complete:true};
          const candidates=message.query!=='LLOM'?[]:[{...loin,price:5.10,url:'https://tienda.mercadona.es/product/1'},...(window.searchMode==='loin-none'?[]:[loin]),...(window.searchMode==='loin-tie'?[{...loin,url:'https://tienda.mercadona.es/product/2'}]:[])];
          if(window.searchMode==='loin-late'&&message.query==='LLOM')await new Promise(resolve=>window.releaseLoinSearch=resolve);
          return {results:[{store:'mercadona',store_name:'Mercadona',candidates}],browser:[]};
        }
        if(window.searchMode==='ham'){
          const ham={name:'Pernil serrà Incarlopsa talls',url:'https://tienda.mercadona.es/product/59124',reference_id:'59124',price:3.95,packaging:'Paquet',format:'Paquet · 0,24 kg',search_complete:true};
          return {results:[{store:'mercadona',store_name:'Mercadona',candidates:[{...ham,price:2.45,url:'https://tienda.mercadona.es/product/59151',reference_id:'59151'},ham]}],browser:[]};
        }
        if(window.searchMode.startsWith('milk')){
          const milk={name:window.testCatalogLanguage==='es'?'Leche semidesnatada Hacendado':'Llet semidesnatada Hacendado',url:'https://tienda.mercadona.es/product/10381',reference_id:'10381',price:4.98,pack_units:6,content_quantity:6,content_unit:'l',format:'Pack de 6 · 6 l',search_complete:true};
          return {results:[{store:'mercadona',store_name:'Mercadona',candidates:[{...milk,url:'https://tienda.mercadona.es/product/1',reference_id:'1',pack_units:1},milk,...(window.searchMode==='milk-tie'?[{...milk,url:'https://tienda.mercadona.es/product/2',reference_id:'2'}]:[])]}],browser:[]};
        }
        const candidate={name:'Trozos de salmón en salsa perro adulto',url:'https://tienda.mercadona.es/product/1',reference_id:'1',price:1.5,search_complete:true};
        const result={results:[{store:'mercadona',store_name:'Mercadona',candidates:window.searchMode==='multiple'?[candidate,{...candidate,url:'https://tienda.mercadona.es/product/2',reference_id:'2'}]:[candidate]}],browser:[]};
        if(window.searchMode==='delayed')await new Promise(resolve=>window.releaseSearch=resolve);
        return result;
      }
      if(message.type.endsWith('/catalog/retrieve_option')&&message.url.endsWith('/51151'))return {store:'mercadona',reference_id:'51151',url:message.url,name:'Formatge en pols especial pasta barreja Hacendado',sale_mode:'package',unit_price:1.25,currency:'EUR',checked_at:Date.now()/1000};
      if(message.type.endsWith('/catalog/retrieve_option')&&message.url.endsWith('/52592'))return {store:'mercadona',reference_id:'52592',url:message.url,name:'Galetes Divertides xocolata amb llet Hacendado',sale_mode:'package',unit_price:1.80,currency:'EUR',checked_at:Date.now()/1000};
      if(message.type.endsWith('/catalog/retrieve_option')&&message.url.endsWith('/14158'))return {store:'mercadona',reference_id:'14158',url:message.url,name:'Coquetes de blat de moro Hacendado',sale_mode:'package',unit_price:1.10,currency:'EUR',checked_at:Date.now()/1000};
      if(message.type.endsWith('/catalog/retrieve_option')&&message.url.endsWith('/55108'))return {store:'mercadona',reference_id:'55108',url:message.url,name:'Fuet espetec Hacendado',sale_mode:'package',unit_price:2.50,currency:'EUR',checked_at:Date.now()/1000};
      if(message.type.endsWith('/catalog/retrieve_option')&&message.url.endsWith('/22430'))return {store:'mercadona',reference_id:'22430',url:message.url,name:'Maxi gall dindi Hacendado talls fins',sale_mode:'package',unit_price:2.95,currency:'EUR',checked_at:Date.now()/1000};
      if(message.type.endsWith('/catalog/retrieve_option'))return {store:'mercadona',reference_id:message.url.split('/').pop(),url:message.url,name:message.url.endsWith('/59124')?'Pernil serrà Incarlopsa talls':message.url.endsWith('/10381')?(window.testCatalogLanguage==='es'?'Leche semidesnatada Hacendado':'Llet semidesnatada Hacendado'):'Salmón en salsa para perro',sale_mode:'package',unit_price:message.url.endsWith('/59124')?3.95:message.url.endsWith('/10381')?4.98:1.5,currency:'EUR',checked_at:Date.now()/1000};
      if(message.type.endsWith('/mercadona_account/status'))return {connected:true,mail:{connected:true,username:'tickets@example.test',tickets:2},options:{catalog_language:window.testCatalogLanguage??'ca',auto_link:window.testAutoLink??false}};
      if(message.type.endsWith('/mercadona_account/options')){window.testCatalogLanguage=message.options.catalog_language??window.testCatalogLanguage;window.testAutoLink=message.options.auto_link??window.testAutoLink;return {connected:true,mail:{connected:true,username:'tickets@example.test',tickets:2},options:{catalog_language:window.testCatalogLanguage,auto_link:window.testAutoLink}};}
      if(message.type.endsWith('/catalog/review_automatic')){const product=window.catalogProducts.find(p=>p.id===message.product_id);product.automatic_origin.reviewed=true;product.revision++;window.emitCatalog();return product;}
      if(message.type.endsWith('/receipts/search_pending')){
        const draft=structuredClone(document.querySelector('#ticket-price-test')._draft);
        draft.products.push({id:'auto-milk',name:'Leche',unit:'uds',commercial_references:[]});
        Object.assign(draft.receipt.lines.find(row=>row.id==='2'),{product_id:'auto-milk',matched:true,auto_linked:true});return draft;
      }
      if(message.type.endsWith('/mercadona_account/recover_documents'))return {connected:true,mail:{connected:true,username:'tickets@example.test',tickets:2},documents:{downloaded:1,existing:1,missing:0}};
      if(message.type.endsWith('/mercadona_account/mail_connect'))return {connected:true,mail:{connected:true,username:'tickets@example.test',tickets:2},...(window.mailRecoveryFails?{warnings:[{action:'recover_documents',message:'No se ha podido abrir la carpeta del correo.'}]}:{documents:{downloaded:1,existing:1,missing:0}})};
      if(message.type.endsWith('/receipts/pdf'))return {pdf:btoa('%PDF-1.4 synthetic')};
      return original(message);
    };
    await panel._versionNotice.check();
  });
  const banner=page.locator('#panel-version-notice');await banner.waitFor({state:'visible'});assert.match(await banner.textContent(),/0.92.0.*0.93.0/);
  page.once('dialog',dialog=>dialog.dismiss());await banner.getByRole('button',{name:'Recargar panel'}).click();assert.equal(await page.evaluate(()=>Boolean(window.testPanel)),true);
  const open=()=>page.evaluate(()=>{void window.testPanel._createReceiptProduct('SALSA SALMO GOSSOS',{store:'mercadona',line:{description:'SALSA SALMO GOSSOS',count:2,unit_price:1.5,amount:3}});});
  const close=async()=>{await page.locator('isl-dev-catalog').locator('dialog').first().evaluate(dialog=>dialog.close());await page.waitForFunction(()=>!window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._receiptCreate);};
  await open();const catalog=page.locator('isl-dev-catalog');await catalog.locator('#product-additional').waitFor({state:'visible'});
  await page.waitForFunction(()=>window.featureCalls.some(m=>m.type.includes('/catalog/')&&m.type!=='improved_shopping_list_dev/catalog/search_stores'&&m.url?.includes('/product/1')));
  assert.equal(await page.evaluate(()=>window.featureCalls.find(m=>m.type.endsWith('/catalog/search_stores')).store),'mercadona');
  assert.equal(await page.evaluate(()=>window.featureCalls.some(m=>m.type.endsWith('/catalog/save'))),false);
  await page.waitForFunction(()=>window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._commercialReferences[0]?.last_price?.price===1.5);
  await close();
  await page.evaluate(()=>{window.searchMode='multiple';window.featureCalls=[];});await open();await catalog.locator('.search-candidate').nth(1).waitFor();
  assert.equal(await catalog.locator('.search-candidate button').count(),2);
  assert.equal(await page.evaluate(()=>window.featureCalls.some(m=>m.url)),false);
  await catalog.locator('.search-candidate button').nth(1).click();await page.waitForFunction(()=>window.featureCalls.some(m=>m.url?.includes('/product/2')));
  await close();
  await page.evaluate(()=>{window.searchMode='delayed';window.featureCalls=[];});await open();await page.waitForFunction(()=>window.releaseSearch);
  await close();await page.evaluate(()=>window.releaseSearch());
  assert.equal(await page.evaluate(()=>window.featureCalls.some(m=>m.url)),false);
  await page.evaluate(async()=>{
    const {MercadonaAccountPanel}=await import('/mercadona-account.js?v=0.92.0');
    const account=new MercadonaAccountPanel();document.body.append(account);account.hass=window.testPanel._hass;await account.activate();
  });
  const account=page.locator('isl-dev-mercadona-account');
  assert.equal(await account.locator('#catalog-language').inputValue(),'ca');
  assert.equal(await account.locator('#auto-link').isChecked(),false);
  await account.locator('#auto-link').check();await page.waitForFunction(()=>window.testAutoLink===true);
  await page.evaluate(async()=>document.querySelector('isl-dev-mercadona-account').activate());
  assert.equal(await account.locator('#auto-link').isChecked(),true);
  assert.match(await account.locator('#language-help').textContent(),/localidad.*catalán o castellano.*búsquedas/);
  const openMilk=()=>page.evaluate(()=>{window.featureCalls=[];const name=window.testCatalogLanguage==='es'?'LECHE SEMI P6':'LLET SEMI P6';void window.testPanel._createReceiptProduct(name,{store:'mercadona',line:{description:name,count:2,unit_price:4.98,amount:9.96}});});
  for(const language of ['ca','es']){
    await account.locator('#catalog-language').selectOption(language);
    await account.locator('#status-note').filter({hasText:'Idioma guardado.'}).waitFor();
    await page.evaluate(async()=>document.querySelector('isl-dev-mercadona-account').activate());
    assert.equal(await account.locator('#catalog-language').inputValue(),language);
    await page.evaluate(()=>window.searchMode='milk');await openMilk();
    await page.waitForFunction(()=>window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._commercialReferences[0]?.last_price?.price===4.98);
    const calls=await page.evaluate(()=>window.featureCalls);
    assert.equal(calls.find(m=>m.type.endsWith('/catalog/search_stores')).query,language==='ca'?'LLET semidesnatada':'LECHE semidesnatada');
    assert.equal(calls.filter(m=>m.type.endsWith('/catalog/retrieve_option')).length,1);
    assert.ok(calls.some(m=>m.url?.endsWith('/10381')));
    assert.equal(calls.some(m=>m.type.endsWith('/catalog/save')),false);
    assert.equal(await page.evaluate(()=>window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._commercialReferences[0].name),language==='ca'?'Llet semidesnatada Hacendado':'Leche semidesnatada Hacendado');
    assert.equal(await catalog.locator('#store-search-results').textContent(),'');
    assert.equal(await catalog.locator('#store-search-status').textContent(),'');
    assert.match(await catalog.locator('#option-lookup-status').textContent(),/Datos recuperados/);
    await catalog.getByRole('button',{name:'Buscar en tiendas',exact:true}).click();
    await catalog.locator('.search-candidate').nth(1).waitFor();
    assert.equal(await catalog.locator('.search-candidate').count(),2);
    assert.equal(await page.evaluate(()=>window.featureCalls.filter(m=>m.type.endsWith('/catalog/retrieve_option')).length),1);
    assert.equal(await page.evaluate(()=>window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._commercialReferences.length),1);
    await close();
  }
  await page.evaluate(()=>window.searchMode='milk-tie');await openMilk();
  await catalog.locator('.search-candidate').nth(2).waitFor();
  assert.equal(await page.evaluate(()=>window.featureCalls.some(m=>m.type.endsWith('/catalog/retrieve_option'))),false);
  await close();
  await page.evaluate(()=>{
    window.searchMode='ham';window.featureCalls=[];
    void window.testPanel._createReceiptProduct('PERNIL SERRÀ SOBRE',{store:'mercadona',line:{description:'PERNIL SERRÀ SOBRE',count:1,unit_price:3.95}});
  });
  await page.waitForFunction(()=>window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._commercialReferences[0]?.last_price?.price===3.95);
  assert.equal(await page.evaluate(()=>window.featureCalls.find(m=>m.type.endsWith('/catalog/search_stores')).query),'PERNIL SERRÀ');
  assert.equal(await page.evaluate(()=>window.featureCalls.find(m=>m.type.endsWith('/catalog/retrieve_option')).url),'https://tienda.mercadona.es/product/59124');
  assert.equal(await catalog.locator('#store-search-results').textContent(),'');
  await catalog.getByRole('button',{name:'Buscar en tiendas',exact:true}).click();
  await catalog.locator('.search-candidate').nth(1).waitFor();
  assert.equal(await page.evaluate(()=>window.featureCalls.filter(m=>m.type.endsWith('/catalog/retrieve_option')).length),1);
  assert.equal(await page.evaluate(()=>window.featureCalls.some(m=>m.type.endsWith('/catalog/save'))),false);
  await close();
  const openLoin=()=>page.evaluate(()=>{window.featureCalls=[];void window.testPanel._createReceiptProduct('LLOM EMPAPUSSAT',{store:'mercadona',line:{description:'LLOM EMPAPUSSAT',count:2,unit_price:2.55,amount:5.10}});});
  for(const [mode,count] of [['loin',1],['loin-tie',2],['loin-none',0]]){
    await page.evaluate(mode=>window.searchMode=mode,mode);await openLoin();
    if(mode==='loin'){await page.waitForFunction(()=>window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._commercialReferences[0]?.last_price?.price===1.5);await catalog.getByRole('button',{name:'Buscar en tiendas',exact:true}).click();}
    await page.waitForFunction(()=>window.featureCalls.filter(m=>m.type.endsWith('/catalog/search_stores')).length>=2);
    await catalog.locator('#store-search-status').filter({hasText:count?'Búsqueda ampliada':'No hay productos con el mismo precio'}).waitFor();
    assert.deepEqual(await page.evaluate(()=>window.featureCalls.filter(m=>m.type.endsWith('/catalog/search_stores')).slice(0,2).map(m=>m.query)),['LLOM EMPAPUSSAT','LLOM']);
    assert.equal(await catalog.locator('.search-candidate').count(),count);
    assert.equal(await catalog.locator('.receipt-price-match').count(),count);
    assert.equal(await page.evaluate(()=>window.featureCalls.some(m=>m.type.endsWith('/catalog/retrieve_option'))),mode==='loin');
    if(count){
      assert.doesNotMatch(await catalog.locator('#store-search-results').textContent(),/5,10/);
      await catalog.locator('.search-candidate button').first().click();
      await page.waitForFunction(()=>window.featureCalls.some(m=>m.type.endsWith('/catalog/retrieve_option')&&m.url.endsWith('/86444')));
    }
    await close();
  }
  await page.evaluate(()=>window.searchMode='loin-late');await openLoin();
  await page.waitForFunction(()=>window.releaseLoinSearch);await close();await page.evaluate(()=>window.releaseLoinSearch());
  assert.equal(await page.evaluate(()=>window.featureCalls.some(m=>m.type.endsWith('/catalog/retrieve_option'))),false);
  await page.evaluate(()=>{
    window.searchMode='maxi';window.featureCalls=[];
    void window.testPanel._createReceiptProduct('MAXI PAVO FL',{store:'mercadona',line:{description:'MAXI PAVO FL',count:1,unit_price:2.95}});
  });
  await page.waitForFunction(()=>window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._commercialReferences[0]?.last_price?.price===2.95);
  assert.equal(await catalog.locator('.search-candidate').count(),0);
  await catalog.getByRole('button',{name:'Buscar en tiendas',exact:true}).click();
  await catalog.locator('#store-search-status').filter({hasText:'Búsqueda ampliada por «MAXI»'}).waitFor();
  assert.deepEqual(await page.evaluate(()=>window.featureCalls.filter(m=>m.type.endsWith('/catalog/search_stores')).slice(0,2).map(m=>m.query)),['MAXI PAVO FL','MAXI']);
  assert.equal(await catalog.locator('.search-candidate').count(),1);
  assert.match(await catalog.locator('.search-candidate').textContent(),/Maxi gall dindi.*0,4 kg.*2,95/);
  assert.equal(await page.evaluate(()=>window.featureCalls.some(m=>m.type.endsWith('/catalog/retrieve_option'))),true);
  await catalog.locator('.search-candidate button').click();
  await page.waitForFunction(()=>window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._commercialReferences[0]?.last_price?.price===2.95);
  assert.equal(await page.evaluate(()=>window.featureCalls.find(m=>m.type.endsWith('/catalog/retrieve_option')).url),'https://tienda.mercadona.es/product/22430');
  assert.equal(await page.evaluate(()=>window.featureCalls.some(m=>m.type.endsWith('/catalog/save'))),false);
  await close();
  await page.evaluate(()=>{
    window.searchMode='fuet';window.featureCalls=[];
    void window.testPanel._createReceiptProduct('FUET ESPETEC EXTRA',{store:'mercadona',line:{description:'FUET ESPETEC EXTRA',count:1,unit_price:2.50}});
  });
  await page.waitForFunction(()=>window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._commercialReferences[0]?.last_price?.price===2.50);
  assert.equal(await catalog.locator('.search-candidate').count(),0);
  await catalog.getByRole('button',{name:'Buscar en tiendas',exact:true}).click();
  await catalog.locator('#store-search-status').filter({hasText:'Búsqueda ampliada por «FUET»'}).waitFor();
  assert.deepEqual(await page.evaluate(()=>window.featureCalls.filter(m=>m.type.endsWith('/catalog/search_stores')).slice(0,2).map(m=>m.query)),['FUET ESPETEC EXTRA','FUET']);
  assert.equal(await catalog.locator('.search-candidate').count(),1);
  assert.match(await catalog.locator('.search-candidate').textContent(),/Fuet espetec.*0,24 kg aprox\..*2,50/);
  assert.equal(await page.evaluate(()=>window.featureCalls.some(m=>m.type.endsWith('/catalog/retrieve_option'))),true);
  await catalog.locator('.search-candidate button').click();
  await page.waitForFunction(()=>window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._commercialReferences[0]?.last_price?.price===2.50);
  assert.equal(await page.evaluate(()=>window.featureCalls.find(m=>m.type.endsWith('/catalog/retrieve_option')).url),'https://tienda.mercadona.es/product/55108');
  await close();
  await page.evaluate(()=>{
    window.searchMode='coques';window.featureCalls=[];
    void window.testPanel._createReceiptProduct('COQUES BLAT D MORO',{store:'mercadona',line:{description:'COQUES BLAT D MORO',count:1,unit_price:1.10}});
  });
  await catalog.locator('#store-search-status').filter({hasText:'Búsqueda ampliada por «COQUES»'}).waitFor();
  assert.deepEqual(await page.evaluate(()=>window.featureCalls.filter(m=>m.type.endsWith('/catalog/search_stores')).map(m=>m.query)),['COQUES BLAT D MORO','COQUES']);
  assert.equal(await catalog.locator('.search-candidate').count(),2);
  assert.match(await catalog.locator('.search-candidate').first().textContent(),/Coquetes de blat de moro.*1,10/);
  assert.match(await catalog.locator('.search-candidate').nth(1).textContent(),/Coquetes d'arròs.*1,10/);
  assert.equal(await page.evaluate(()=>window.featureCalls.some(m=>m.type.endsWith('/catalog/retrieve_option'))),false);
  await catalog.locator('.search-candidate button').first().click();
  await page.waitForFunction(()=>window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._commercialReferences[0]?.last_price?.price===1.10);
  assert.equal(await page.evaluate(()=>window.featureCalls.find(m=>m.type.endsWith('/catalog/retrieve_option')).url),'https://tienda.mercadona.es/product/14158');
  await close();
  await page.evaluate(()=>{
    window.searchMode='divertida';window.featureCalls=[];
    void window.testPanel._createReceiptProduct('DIVERTIDA CHOC LLET',{store:'mercadona',line:{description:'DIVERTIDA CHOC LLET',count:1,unit_price:1.80}});
  });
  await page.waitForFunction(()=>window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._commercialReferences[0]?.last_price?.price===1.80);
  assert.equal(await catalog.locator('.search-candidate').count(),0);
  await catalog.getByRole('button',{name:'Buscar en tiendas',exact:true}).click();
  await catalog.locator('#store-search-status').filter({hasText:'Búsqueda ampliada por «DIVERTIDA»'}).waitFor();
  assert.deepEqual(await page.evaluate(()=>window.featureCalls.filter(m=>m.type.endsWith('/catalog/search_stores')).slice(0,2).map(m=>m.query)),['DIVERTIDA CHOC LLET','DIVERTIDA']);
  assert.equal(await catalog.locator('.search-candidate').count(),1);
  assert.match(await catalog.locator('.search-candidate').textContent(),/Galetes Divertides xocolata amb llet.*1,80/);
  assert.equal(await page.evaluate(()=>window.featureCalls.some(m=>m.type.endsWith('/catalog/retrieve_option'))),true);
  await catalog.locator('.search-candidate button').click();
  await page.waitForFunction(()=>window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._commercialReferences[0]?.last_price?.price===1.80);
  assert.equal(await page.evaluate(()=>window.featureCalls.find(m=>m.type.endsWith('/catalog/retrieve_option')).url),'https://tienda.mercadona.es/product/52592');
  await close();
  await page.evaluate(()=>{
    window.searchMode='powdered-cheese';window.featureCalls=[];
    void window.testPanel._createReceiptProduct('FORMATGE RATLLAT POL',{store:'mercadona',line:{description:'FORMATGE RATLLAT POL',count:1,unit_price:1.25}});
  });
  await page.waitForFunction(()=>window.testPanel.shadowRoot.querySelector('isl-dev-catalog')._commercialReferences[0]?.last_price?.price===1.25);
  assert.deepEqual(await page.evaluate(()=>window.featureCalls.filter(m=>m.type.endsWith('/catalog/search_stores')).map(m=>m.query)),['FORMATGE RATLLAT POL']);
  assert.equal(await page.evaluate(()=>window.featureCalls.find(m=>m.type.endsWith('/catalog/retrieve_option')).url),'https://tienda.mercadona.es/product/51151');
  assert.equal(await catalog.locator('.search-candidate').count(),0);
  await catalog.getByRole('button',{name:'Buscar en tiendas',exact:true}).click();
  await catalog.locator('.search-candidate').nth(1).waitFor();
  assert.equal(await page.evaluate(()=>window.featureCalls.filter(m=>m.type.endsWith('/catalog/retrieve_option')).length),1);
  assert.equal(await page.evaluate(()=>window.featureCalls.some(m=>m.type.endsWith('/catalog/save'))),false);
  await close();
  await account.getByRole('button',{name:'Recuperar PDF antiguos del correo'}).click();
  await account.locator('#status-note').filter({hasText:'PDF recuperados: 1. Ya guardados: 1. No encontrados: 0.'}).waitFor();
  await account.getByRole('button',{name:'Cambiar conexión'}).click();
  await account.getByRole('button',{name:'Probar y conectar'}).click();
  await account.locator('#status-note').filter({hasText:'Ticket digital conectado. PDF recuperados: 1. Ya guardados: 1. No encontrados: 0.'}).waitFor();
  assert.equal(await account.locator('#mail-dialog').evaluate(dialog=>dialog.open),false);
  await page.evaluate(()=>window.mailRecoveryFails=true);
  await account.getByRole('button',{name:'Cambiar conexión'}).click();
  await account.getByRole('button',{name:'Probar y conectar'}).click();
  await account.locator('#status-error').filter({hasText:'Recuperación de PDF: No se ha podido abrir la carpeta del correo.'}).waitFor();
  assert.match(await account.locator('#mail-state').textContent(),/Conectado:/);
  assert.match(await account.locator('#status-note').textContent(),/Ticket digital conectado/);
  assert.equal(await account.locator('#mail-dialog').evaluate(dialog=>dialog.open),false);
  await page.evaluate(async()=>{const {receiptPdfButton}=await import('/receipt-pdf.js?v=0.92.0');document.body.append(receiptPdfButton(window.testPanel._hass,{receipt_id:'synthetic'},true));});
  const popupPromise=page.waitForEvent('popup');await page.getByRole('button',{name:'Ver ticket PDF',exact:true}).click();const popup=await popupPromise;
  await page.waitForFunction(()=>window.featureCalls.some(m=>m.type.endsWith('/receipts/pdf')&&m.receipt_id==='synthetic'));
  await popup.waitForURL(/blob:/);await popup.close();
  await page.setViewportSize({width:360,height:800});assert.ok(await banner.evaluate(el=>el.scrollWidth<=el.clientWidth));
  await page.screenshot({path:'test-results/pending-ticket-features.png',fullPage:true});
  await page.evaluate(async()=>{
    await import('/purchases-panel.js?v=0.92.0');
    const purchases=document.createElement('isl-dev-purchases');purchases.id='ticket-price-test';document.body.append(purchases);
    purchases.data={hass:window.testPanel._hass,active:false,pricesEnabled:true,history:[]};purchases._active=true;
    purchases.openPreview({token:'synthetic-prices',products:[{id:'p1',name:'Salsa para perro',unit:'uds',commercial_references:[]}],receipt:{store:'mercadona',store_name:'Mercadona',purchased_at:'2026-12-01T10:00:00',total:7.82,lines:[
      {id:'1',description:'SALSA SALMO GOSSOS',count:1,unit_price:1.5,amount:1.5,product_id:'p1'},
      {id:'2',description:'DOS ENVASES',count:2,unit_price:.7,amount:1.4},
      {id:'3',description:'CON DESCUENTO',count:2,unit_price:2,amount:3.5},
      {id:'4',description:'AL PESO',count:1,unit_price:1.42,amount:1.42,purchased_quantity:.254,purchased_unit:'kg',ticket_measure_price:{price:5.6,unit:'kg'}},
      {id:'5',description:'SIN PRECIO',count:1},
      {id:'6',description:'GRATIS',count:1,unit_price:0,amount:0}
    ]}});
  });
  const prices=page.locator('#ticket-price-test'),ticketPrice=id=>prices.locator(`.review-line[data-line-id="${id}"] .receipt-line-price`);
  const normalized=async id=>(await ticketPrice(id).textContent()).replace(/\s/g,' ');
  assert.equal(await normalized('1'),'Ticket: 1,50 €/ud.');
  assert.equal(await normalized('2'),'Ticket: 2 × 0,70 €/ud. · Total: 1,40 €');
  assert.equal(await normalized('3'),'Ticket: 2 × 2,00 €/ud. · Total: 3,50 €');
  assert.equal(await normalized('4'),'Ticket: 0,254 kg × 5,60 €/kg · Total: 1,42 €');
  assert.equal(await normalized('5'),'Precio no disponible en el ticket');
  assert.equal(await normalized('6'),'Ticket: 0,00 €/ud.');
  await prices.getByRole('button',{name:'Buscar productos pendientes',exact:true}).click();
  await prices.locator('#linked-products-group summary').click();
  await prices.locator('.review-line[data-line-id="2"]').getByText(/Vinculado automáticamente/).waitFor();
  assert.equal(await page.evaluate(()=>document.querySelector('#ticket-price-test')._edits[0].product_id),'p1');
  assert.equal(await page.evaluate(()=>window.featureCalls.some(m=>/receipts\/(confirm|reprocess|apply_list)$/.test(m.type))),false);
  for(const width of [320,1280]){
    await page.setViewportSize({width,height:900});
    assert.ok(await prices.locator('dialog').first().evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth+1));
    assert.ok(await prices.locator('.association-row').evaluateAll(rows=>rows.every(row=>row.scrollWidth<=row.clientWidth+1)));
  }
  await page.screenshot({path:'test-results/ticket-link-prices.png',fullPage:true});
  await page.evaluate(()=>{const panel=document.querySelector('#ticket-price-test');panel._draft.reprocess=true;panel._draft.relink_line_ids=['2'];panel._step=2;panel._renderStep();});
  await prices.locator('.reprocess-association').getByRole('button',{name:'Vincular producto para DOS ENVASES',exact:true}).click();
  await prices.locator('#association-dialog').waitFor({state:'visible'});
  await prices.locator('#association-dialog').evaluate(dialog=>dialog.close());
  await prices.locator('dialog').first().evaluate(dialog=>dialog.close());
  await page.evaluate(async()=>{
    window.catalogProducts.push({id:'auto-milk',name:'Leche semidesnatada',revision:1,category:'',icon:'mdi:food',barcodes:[],nfc_tags:[],tags:[],store_links:{},
      automatic_origin:{store:'mercadona',receipt_id:'synthetic',description:'LLET SEMI P6',purchased_at:'2026-12-01',reference_id:'10381',reviewed:false},
      commercial_references:[{id:'mercadona:10381',store:'mercadona',reference_id:'10381',name:'Leche pack 6',content_quantity:6,content_unit:'l',last_price:{price:4.98},sale_mode:'package',active:true}]});window.emitCatalog();
    const panel=window.testPanel;panel._switchView('catalog');
  });
  await catalog.locator('#view-suggestions').click();
  await catalog.locator('#automatic-products-title').filter({hasText:'(1)'}).waitFor();
  await catalog.locator('#automatic-products-group summary').click();
  await catalog.getByRole('button',{name:'Revisar ficha',exact:true}).waitFor();
  assert.match(await catalog.locator('#automatic-products').textContent(),/Mercadona.*LLET SEMI P6.*4,98/s);
  for(const width of [320,1280]){
    await page.setViewportSize({width,height:900});
    assert.ok(await catalog.locator('#automatic-products').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  await catalog.getByRole('button',{name:'Revisar ficha',exact:true}).click();
  await catalog.locator('#product-additional').waitFor({state:'visible'});
  await catalog.locator('dialog').first().evaluate(dialog=>dialog.close());
  await catalog.getByRole('button',{name:'Marcar como revisado',exact:true}).click();
  await catalog.locator('#automatic-products-title').filter({hasText:'(0)'}).waitFor();
  assert.equal(await page.evaluate(()=>window.catalogProducts.some(p=>p.id==='auto-milk')),true);
  await page.close();
}

async function main() {
  await fs.mkdir("test-results", { recursive: true });
  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, "http://localhost").pathname;
    if (pathname === "/improved_shopping_list_dev_icons/fixture.svg") {
      res.setHeader("content-type", "image/svg+xml");
      res.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#267052" d="M4 4h16v16H4z"/></svg>');
      return;
    }
    if (pathname === "/scoped-custom-element-registry.js") {
      res.setHeader("content-type", "text/javascript; charset=utf-8");
      res.end(await fs.readFile(require.resolve("@webcomponents/scoped-custom-element-registry")));
      return;
    }
    if (pathname === "/") { res.setHeader("content-type", "text/html; charset=utf-8"); res.end(html); return; }
    if(['/panel-version.js','/receipt-pdf.js','/receipt-product-search.js','/mercadona-account.js'].includes(pathname)){res.setHeader('content-type','text/javascript; charset=utf-8');res.end(await fs.readFile(path.join(root,pathname.slice(1))));return;}
    if (pathname === '/catalog-sources.js') {res.setHeader('content-type','text/javascript; charset=utf-8');res.end(await fs.readFile(path.join(root,'catalog-sources.js')));return;}
    if (!["/receipt-confirmation.js", "/meal-routines.js", "/meal-consumption.js", "/replenishment-editor.js", "/pending-information-refresh.js", "/masymas.png", "/bm.png", "/stock-panel.js", "/product-display.js", "/reference-formats.js", "/zone-map.js", "/vendor/leaflet/leaflet.js", "/vendor/leaflet/leaflet.css", "/vendor/leaflet/images/layers.png", "/vendor/leaflet/images/layers-2x.png", "/lidl-account.js", "/toggle-styles.js", "/shopping-places.js", "/dia-prices-settings.js", "/dia-account.js", "/analytics-panel.js", "/analytics-insights.js", "/alcampo-settings.js", "/carrefour-account.js", "/notification-settings.js", "/recipe-editor.js", "/quantity-client.js", "/panel.js", "/purchases-panel.js", "/stock-client.js", "/dialog-controls.js", "/todo-client.js", "/catalog-panel.js", "/catalog-client.js", "/category-panel.js", "/icon-picker.js", "/list-settings-client.js", "/settings-panel.js", "/readers-client.js", "/readers-panel.js", "/product-matching.js", "/product-names.js", "/logs-panel.js", "/logo.png", "/mercadona.png", "/consum.jpg", "/lasirena.jpg", "/eroski.svg", "/dia.png"].includes(pathname)) { res.writeHead(404).end(); return; }
    res.setHeader("content-type", pathname.endsWith(".css") ? "text/css; charset=utf-8" : pathname.endsWith(".svg") ? "image/svg+xml" : pathname.endsWith(".png") ? "image/png" : pathname.endsWith(".jpg") ? "image/jpeg" : "text/javascript; charset=utf-8");
    res.end(await fs.readFile(path.join(root, pathname.slice(1))));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  let browser;
  try {
    browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
    if(process.argv.includes('--pending-tickets-only')){const errors=[];await checkPendingTicketFeatures(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Version notice, receipt search, private PDF and historical recovery passed.');return;}
    if(process.argv.includes('--receipt-missing-stock-only')){const errors=[];await checkReceiptMissingStock(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Missing receipt stock review passed.');return;}
    if(process.argv.includes('--receipt-list-only')){const errors=[];await checkReceiptListReview(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Receipt List review and per-store confirmation passed.');return;}
    if(process.argv.includes('--receipt-formats-only')){const errors=[];await checkReceiptPackageFormats(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Receipt formats passed.');return;}
    if(process.argv.includes('--remove-ean-only')){const errors=[];await checkRemoveOnlyEAN(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Removing the only EAN passed.');return;}
    if(process.argv.includes('--preferences-only')){const errors=[];await checkPreferredAlternatives(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Preferred alternatives and catalog favorites passed.');return;}
    if(process.argv.includes('--mercadona-location-only')){const errors=[];await checkMercadonaLocation(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Mercadona location browser checks passed.');return;}
    if(process.argv.includes('--mercadona-local-only')){const errors=[];await checkMercadonaLocalReferences(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Mercadona local references browser checks passed.');return;}
    if(process.argv.includes('--product-url-only')){const errors=[];const url=`http://127.0.0.1:${server.address().port}`;await checkStagedOptionURL(browser,url,errors);await checkSavedOptionURL(browser,url,errors);assert.deepEqual(errors,[]);console.log('Product URL persistence browser checks passed.');return;}
    if(process.argv.includes('--lidl-prices-only')){const errors=[];await checkLidlCatalogPrices(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Lidl catalog prices passed.');return;}
    if(process.argv.includes('--readers-editor-only')){const errors=[];await checkReaderEditor(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Reader editor passed.');return;}
    if(process.argv.includes('--mobile-spacing-only')){const errors=[];await checkMobileSpacing(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Mobile spacing passed.');return;}
    if(process.argv.includes('--stock-readers-only')){const errors=[];await checkStockReaders(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Stock readers navigation passed.');return;}
    if(process.argv.includes('--grouped-badges-only')){const errors=[];await checkGroupedCatalogBadges(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Grouped catalog badges passed.');return;}
    if(process.argv.includes('--catalog-views-only')){const errors=[];await checkCatalogViews(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Catalog views passed.');return;}
    if(process.argv.includes('--comparison-only')){const errors=[];await checkCatalogComparison(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Catalog comparison passed.');return;}
    if(process.argv.includes('--receipt-stock-refresh-only')){const errors=[];await checkReceiptStockRefresh(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Receipt stock refresh independent of history passed.');return;}
    if(process.argv.includes('--responsiveness-only')){const errors=[];await checkResponsiveListCatalog(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Optimistic completion, rollback, batched catalog and lazy groups passed.');return;}
    if(process.argv.includes('--list-rows-only')){const errors=[];await checkListRowsNoNutrition(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('List rows without nutrition badges or queries passed.');return;}
    if(process.argv.includes('--compact-settings-only')){const errors=[];await checkCompactSettings(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Compact settings passed.');return;}
    if(process.argv.includes('--notifications-only')){const errors=[];await checkGeneralNotifications(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('General notifications passed.');return;}
    if(process.argv.includes('--appearance-only')){const errors=[];await checkAppearanceInLists(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Appearance in Lists passed.');return;}
    if(process.argv.includes('--attention-only')){const errors=[];await checkAttentionIndicators(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Navigation attention indicators passed.');return;}
    if(process.argv.includes('--lazy-only')){const errors=[];await checkLazySections(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);return;}
    if(process.argv.includes('--lidl-reprocess-only')){const errors=[];await checkLidlReprocessLines(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Lidl full reprocessing passed.');return;}
    if(process.argv.includes('--lidl-metadata-only')){const errors=[];await checkLidlMetadata(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Lidl receipt metadata passed.');return;}
    if(process.argv.includes('--quantities-only')){const errors=[];await checkPurchaseQuantities(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Purchase quantities passed.');return;}
    if(process.argv.includes('--list-quantities-only')){const errors=[];await checkListQuantityControls(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('List quantity controls passed.');return;}
    if(process.argv.includes('--option-ean-only')){const errors=[];await checkRemovedTicketAlternative(browser,`http://127.0.0.1:${server.address().port}`,errors);await checkDifferentOptionEAN(browser,`http://127.0.0.1:${server.address().port}`,errors);await checkStagedOptionURL(browser,`http://127.0.0.1:${server.address().port}`,errors);await checkBulkOptionLookup(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Alternative EAN discovery passed.');return;}
    if(process.argv.includes('--catalog-sources-only')){const errors=[];await checkCatalogSources(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Catalog sources and EAN grouping passed.');return;}
    if(process.argv.includes('--repeated-receipt-product-only')){const errors=[];await checkRepeatedReceiptProduct(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Repeated receipt product passed.');return;}
    if(process.argv.includes('--replenishment-layout-only')){const errors=[];await checkReplenishmentLayout(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Replenishment layout passed.');return;}
    if(process.argv.includes('--shopping-receipt-only')){const errors=[];await checkShoppingReceipt(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Shopping receipt passed.');return;}
    if(process.argv.includes('--compact-product-only')){const errors=[];await checkCompactProductEditor(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Compact product editor passed.');return;}
    if(process.argv.includes('--stock-editor-only')){const errors=[];await checkStockEditor(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Stock editor passed.');return;}
    if(process.argv.includes('--meals-only')){const errors=[];await checkMealRoutines(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Meal routines passed.');return;}
    if(process.argv.includes('--replenishment-only')){const errors=[];await checkProductReplenishment(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Product replenishment passed.');return;}
    if(process.argv.includes('--reference-logs-only')){const errors=[];await checkReferenceLogDescriptions(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Reference log descriptions passed.');return;}
    if(process.argv.includes('--formats-only')){const errors=[];await checkReferenceFormats(browser,`http://127.0.0.1:${server.address().port}`,errors);await checkReceiptPackageFormats(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Commercial reference browser checks passed.');return;}
    if(process.argv.includes('--recovery-only')){const errors=[];await checkDetectedPurchaseRecovery(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Manual purchase recovery browser checks passed.');return;}
    if(process.argv.includes('--stock-reference-only')){const errors=[];await checkStockFullReference(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Stock full reference passed.');return;}
    if(process.argv.includes('--ticket-association-only')){const errors=[];await checkMobileTicketAssociation(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Mobile ticket association passed.');return;}
    if(process.argv.includes('--analytics-dashboard-only')){const errors=[];await checkAnalyticsDashboard(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Analytics dashboard passed.');return;}
    if(process.argv.includes('--purchases-only')){const errors=[];await checkSpendingChart(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Purchase calendar browser checks passed.');return;}
    if(process.argv.includes('--lidl-only')){const errors=[];await checkLidlAccount(browser,`http://127.0.0.1:${server.address().port}`,errors);assert.deepEqual(errors,[]);console.log('Lidl account browser checks passed.');return;}
    if(process.argv.includes('--names-only')){
      const nameErrors=[];await checkTwoLineNames(browser,`http://127.0.0.1:${server.address().port}`,nameErrors);
      assert.deepEqual(nameErrors,[]);console.log('Two-line product names browser checks passed.');return;
    }
    if(process.argv.includes('--stores-only')){
      const storeErrors=[];
      await checkUniversalPurchaseSettings(browser,`http://127.0.0.1:${server.address().port}`,storeErrors);
      assert.deepEqual(storeErrors,[]);
      console.log('Purchase settings browser checks passed: HTTP-compatible shop creation, square add control, user choices, save/reload and unchecked switch colors.');
      return;
    }
    const page = await browser.newPage({ viewport: { width: 1280, height: 960 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const url = `http://127.0.0.1:${server.address().port}`;
    await checkPendingTicketFeatures(browser,url,errors);
    await page.goto(url);
    await page.locator("#pending").getByText("Cacao", { exact: true }).waitFor();
    await page.locator(".brand-logo").evaluate(image => image.decode());
    assert.equal(await page.locator(".brand-logo").evaluate(image => image.naturalWidth > 0), true);
    const header = await page.locator("header").evaluate(node => {
      const title = node.querySelector(".brand").getBoundingClientRect();
      const version = node.querySelector(".version").getBoundingClientRect();
      const logo = node.querySelector(".brand-logo").getBoundingClientRect();
      return { background: getComputedStyle(node).backgroundColor, gap: version.left - title.right, logoFirst: logo.right <= title.left };
    });
    assert.equal(header.background, "rgba(0, 0, 0, 0)");
    assert.ok(header.gap >= 0 && header.gap < 20);
    assert.equal(header.logoFirst, true);
    assert.equal(await page.locator("#nav-catalog ha-icon").getAttribute("icon"), "mdi:view-grid");
    assert.deepEqual(await page.locator("#completed .item.completed").first().evaluate(card =>
      [card,card.querySelector(".summary"),card.querySelector(".placeholder ha-icon")].map(node => getComputedStyle(node).color)
    ), ["rgb(255, 255, 255)","rgb(255, 255, 255)","rgb(255, 255, 255)"]);
    assert.equal(await page.locator("footer").count(), 0);
    assert.equal(await page.locator("#list-select").count(), 0);
    assert.equal(await page.locator("#add-button").textContent(), "");
    assert.equal(await page.locator("#add-button ha-icon").getAttribute("icon"), "mdi:plus-thick");
    assert.equal(await page.locator("#choose-list ha-icon").getAttribute("icon"), "mdi:format-list-checks");
    const assertCompactBar = async currentPage => {
      assert.ok(await currentPage.locator("#add-form").evaluate(form => {
        const controls = ["#product-input", "#add-button", "#choose-list"].map(selector => form.querySelector(selector).getBoundingClientRect());
        return controls.every(bounds => Math.abs(bounds.top - controls[0].top) < 2) &&
          controls[0].right <= controls[1].left && controls[1].right <= controls[2].left && controls[2].right <= innerWidth;
      }));
    };
    await assertCompactBar(page);
    assert.equal(await page.evaluate(() => {
      const dialogs = [];
      const visit = root => {
        dialogs.push(...root.querySelectorAll("dialog"));
        root.querySelectorAll("*").forEach(element => { if (element.shadowRoot) visit(element.shadowRoot); });
      };
      visit(document);
      return dialogs.filter(dialog => dialog.querySelectorAll(".isl-dev-dialog-close[aria-label='Cerrar ventana']").length === 1).length;
    }), 1);
    await page.getByRole("button", { name: "Seleccionar lista", exact: true }).click();
    const listDialog = page.getByRole("dialog", { name: "Seleccionar lista", exact: true });
    assert.equal(await listDialog.getByRole("button", { name: "Compra · Bring!", exact: true }).getAttribute("aria-pressed"), "true");
    assert.equal(await listDialog.locator(".list-option").count(), 3);
    await page.screenshot({ path: "test-results/list-selector-desktop.png", fullPage: true });
    const closeWindow = listDialog.getByRole("button", { name: "Cerrar ventana", exact: true });
    assert.ok(await closeWindow.evaluate(button => {
      const bounds = button.getBoundingClientRect(), popup = button.closest("dialog").getBoundingClientRect();
      return bounds.top >= popup.top && bounds.top < popup.top + 16 && bounds.right <= popup.right && bounds.right > popup.right - 16;
    }));
    await closeWindow.click();
    await listDialog.waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "Seleccionar lista", exact: true }).press("Enter");
    await listDialog.waitFor();
    await page.keyboard.press("Escape");
    await listDialog.waitFor({ state: "hidden" });
    assert.equal(await page.locator("#pending").evaluate(node => getComputedStyle(node).display), "grid");
    const listCards = page.locator("#pending > li");
    assert.equal(await listCards.first().locator(".placeholder ha-icon").getAttribute("icon"), "mdi:shopping");
    assert.ok(await listCards.first().evaluate(node => {
      const image = node.querySelector(".image").getBoundingClientRect();
      const title = node.querySelector(".summary").getBoundingClientRect();
      return image.bottom <= title.top && Math.abs((image.left + image.right) / 2 - (title.left + title.right) / 2) < 2;
    }));
    assert.ok(await listCards.evaluateAll(nodes => Math.abs(nodes[0].getBoundingClientRect().top - nodes[1].getBoundingClientRect().top) < 2));
    await page.screenshot({ path: "test-results/panel-desktop.png", fullPage: true });

    // Input is text, even if a provider supplies something resembling HTML.
    const dangerous = '<img src=x onerror="window.injected=true">';
    await page.getByLabel("Añadir producto", { exact: true }).fill(dangerous);
    await page.getByRole("button", { name: "Añadir", exact: true }).click();
    await page.locator("#pending").getByText(dangerous, { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.injected), undefined);
    assert.equal(await page.getByLabel("Añadir producto", { exact: true }).inputValue(), "");

    assert.equal(await page.locator("#items-card .purchase-control,#items-card input[type=checkbox]").count(), 0);
    assert.equal(await listCards.first().locator("button.item").evaluate(node => getComputedStyle(node).backgroundImage), "linear-gradient(rgb(238, 82, 79), rgb(181, 42, 39))");
    await page.getByRole("button", { name: "Marcar como comprado: Cacao", exact: true }).click();
    await page.getByText("Compras recientes (2)", { exact: true }).waitFor();
    assert.equal((await page.evaluate(() => window.calls)).at(-1).item, "cacao-1");
    await page.locator("#completed-summary").click();
    const completedCard = page.getByRole("button", { name: "Volver a poner por comprar: Cacao", exact: true });
    assert.equal(await completedCard.evaluate(node => getComputedStyle(node).backgroundImage), "linear-gradient(rgb(79, 171, 162), rgb(38, 133, 124))");
    assert.equal(await completedCard.getAttribute("aria-pressed"), "true");
    assert.equal(await completedCard.getByText("Por comprar", { exact:true }).count(), 0);
    await page.getByRole("button", { name: "Volver a poner por comprar: Cacao", exact: true }).press("Enter");
    await page.getByRole("button", { name: "Marcar como comprado: Cacao", exact: true }).waitFor();
    assert.equal((await page.evaluate(() => window.calls)).at(-1).service, "update_item");
    assert.equal((await page.evaluate(() => window.calls)).at(-1).status, "needs_action");

    await page.evaluate(() => window.rename());
    await page.locator("#pending").getByText("Cacao puro", { exact: true }).waitFor();
    await selectList(page, "todo.local");
    await page.locator("#pending").getByText("Detergente", { exact: true }).waitFor();
    assert.equal(await page.locator("#pending").getByText("Cacao puro", { exact: true }).count(), 0);
    assert.equal(await page.evaluate(() => window.listenerCount()), 5);

    await selectList(page, "todo.readonly");
    await page.locator("#pending").getByText("Lista compartida", { exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Añadir", exact: true }).isDisabled(), true);
    assert.equal(await page.getByRole("button", { name: "Marcar como comprado: Lista compartida", exact: true }).isDisabled(), true);

    await selectList(page, "todo.bring");
    await page.locator("#pending").getByText("Cacao puro", { exact: true }).waitFor();
    await page.evaluate(() => { window.fail = true; });
    await page.getByLabel("Añadir producto", { exact: true }).fill("Aceite");
    await page.getByRole("button", { name: "Añadir", exact: true }).click();
    await page.getByRole("alert").filter({ hasText: "Proveedor sin conexión" }).waitFor();
    assert.equal(await page.getByLabel("Añadir producto", { exact: true }).inputValue(), "Aceite");
    await page.evaluate(() => window.makeUnavailable());
    assert.equal(await page.getByRole("button", { name: "Añadir", exact: true }).isDisabled(), true);

    // Catalog form, persistence on reload, edit, filtering and native list add.
    await page.goto(url);
    await page.locator("#pending").getByText("Cacao", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Catálogo", exact: true }).click();
    const catalog = page.locator("isl-dev-catalog");
    const categories = catalog.locator("#catalog-categories");
    assert.equal(await catalog.locator(".heading #new-product").count(), 0);
    assert.equal(await catalog.locator(".catalog-product-controls #new-product ha-icon").getAttribute("icon"), "mdi:plus-thick");
    assert.equal(await catalog.getByRole("button",{name:"Actualizar catálogo",exact:true}).count(),0);
    assert.equal(await catalog.locator("#new-product").textContent(), "");
    await catalog.getByRole("button", { name: "Nuevo producto", exact: true }).click();
    await catalog.getByLabel("Nombre del producto", { exact: true }).fill("Yogur natural");
    const categoryEditor = catalog.locator("#product-category-editor");
    await catalog.getByRole("button", { name:"Nueva categoría", exact:true }).click();
    await categoryEditor.getByLabel("Nombre de la categoría", { exact:true }).fill("Cancelar categoría");
    await categoryEditor.getByRole("button", { name:"Cerrar ventana", exact:true }).click();
    assert.equal(await catalog.getByLabel("Nombre del producto", { exact:true }).inputValue(), "Yogur natural");
    assert.equal(await catalog.locator("#product-category").inputValue(), "");
    assert.equal(await page.evaluate(() => window.catalogCategories.length), 0);
    await catalog.getByRole("button", { name:"Nueva categoría", exact:true }).click();
    await categoryEditor.getByLabel("Nombre de la categoría", { exact:true }).fill("Lácteos");
    await categoryEditor.getByLabel("Icono MDI", { exact:true }).fill("mdi:food");
    await categoryEditor.getByLabel("Color", { exact:true }).evaluate(input => { input.value="#9c27b0";input.dispatchEvent(new Event("input", {bubbles:true})); });
    await page.evaluate(() => { window.failCategory=true; });
    await categoryEditor.getByRole("button", { name:"Guardar categoría", exact:true }).click();
    await categoryEditor.getByRole("alert").filter({hasText:"No se ha podido guardar la categoría"}).waitFor();
    assert.equal(await categoryEditor.getByLabel("Nombre de la categoría", { exact:true }).inputValue(), "Lácteos");
    await page.evaluate(() => { window.failCategory=false; });
    await categoryEditor.getByRole("button", { name:"Guardar categoría", exact:true }).click();
    await categoryEditor.getByRole("dialog", { name:"Nueva categoría", exact:true }).waitFor({state:"hidden"});
    assert.equal(await catalog.locator("#product-category").inputValue(), "Lácteos");
    assert.equal(await catalog.getByLabel("Nombre del producto", { exact:true }).inputValue(), "Yogur natural");
    assert.equal(await page.evaluate(() => window.catalogProducts.length), 0);
    assert.equal(await catalog.getByLabel("Etiquetas", { exact:true }).count(),0);
    assert.equal(await catalog.getByLabel("Icono del producto", { exact:true }).count(),0);
    assert.equal(await catalog.getByLabel("Notas", { exact:true }).count(),0);
    await catalog.getByRole("button",{name:"Reposición",exact:true}).click();
  await catalog.locator('#product-automation details').evaluateAll(blocks=>blocks.forEach(block=>block.open=true));
    assert.equal(await catalog.getByLabel("Marca", { exact: true }).count(), 0);
    assert.equal(await catalog.getByLabel("Formato", { exact: true }).count(), 0);
    await captureProductCode(page,catalog,"barcode","0012345678905");
    await catalog.getByRole("button",{name:"Alternativas",exact:true}).click();
    assert.equal(await catalog.getByLabel("Precio orientativo", { exact: true }).count(),0);
    assert.equal(await catalog.getByLabel("Moneda", { exact: true }).count(),0);
    await catalog.getByRole("button",{name:"Características",exact:true}).click();
    assert.equal(await catalog.getByLabel("Nombre del producto",{exact:true}).inputValue(),"Yogur natural");
    assert.equal(await catalog.locator("#product-automation").isVisible(),false);
    await catalog.getByRole("button", { name: "Guardar producto", exact: true }).click();
    await catalog.getByRole("heading", { name: "Yogur natural", exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.catalogProducts[0].barcode), "0012345678905");
    // Existing manual prices remain readable after removing their edit controls.
    await page.evaluate(async()=>{
      const product=structuredClone(window.catalogProducts[0]);
      await window.testPanel._hass.callWS({type:'improved_shopping_list_dev/catalog/save',product:{...product,price:2.59,currency:'EUR'}});
    });
    const productCard = catalog.locator("#catalog-grid article").first();
    const callsBeforeProductControls = await page.evaluate(()=>window.calls.length);
    assert.equal(await productCard.locator(".placeholder ha-icon").getAttribute("icon"), "mdi:food");
    assert.equal(await page.evaluate(() => window.catalogProducts[0].icon), "");
    assert.equal(await productCard.getByText("Lácteos", { exact: true }).count(), 0);
    assert.equal((await productCard.textContent()).includes("2,59"), false);
    assert.equal(await productCard.locator(".edit-product").evaluate(node => getComputedStyle(node).color), "rgb(255, 255, 255)");
    assert.equal(await productCard.locator(".edit-product").evaluate(node => getComputedStyle(node).backgroundColor), "rgb(249, 168, 37)");
    const assertCatalogBadge = async () => {
      if (!await catalog.locator("#catalog-grid").evaluate(node=>node.classList.contains("rows"))) {
        assert.equal(await productCard.locator(".edit-product").isVisible(),false);
        return;
      }
      assert.ok(await productCard.locator(".edit-product").evaluate(badge => {
        const bounds = badge.getBoundingClientRect();
        const icon = badge.querySelector("ha-icon").getBoundingClientRect();
        const style = getComputedStyle(badge);
        return bounds.width > 0 && Math.abs(bounds.width - bounds.height) < .1 &&
          icon.width > 0 && Math.abs(icon.width - icon.height) < .1 &&
          Math.abs((icon.left + icon.right) / 2 - (bounds.left + bounds.right) / 2) < .5 &&
          Math.abs((icon.top + icon.bottom) / 2 - (bounds.top + bounds.bottom) / 2) < .5 &&
          [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth].every(width => width === "0px") &&
          style.borderRadius === "50%" && style.boxShadow !== "none" && style.appearance === "none";
      }));
    };
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({width,height:960});
      const sizes = [];
      for (const columns of width > 650 ? [1,3,6] : [1,2,4]) {
        await catalog.evaluate((node,columns) => {
          node.style.setProperty("--isl-dev-columns", columns);
          node.style.setProperty("--isl-dev-mobile-columns", columns);
        }, columns);
        await assertCatalogBadge();
        assert.ok(await productCard.evaluate(card => {
          const bounds=card.getBoundingClientRect(),name=card.querySelector(".title").getBoundingClientRect();
          return Math.abs(bounds.width-bounds.height)<1 && name.left>=bounds.left && name.right<=bounds.right && name.top>=bounds.top && name.bottom<=bounds.bottom &&
            [...card.querySelectorAll(".product-controls button")].filter(button=>button.getClientRects().length).every(button=>{const rect=button.getBoundingClientRect();return Math.abs(rect.width-rect.height)<.1&&rect.left>=bounds.left&&rect.right<=bounds.right&&rect.bottom<=bounds.bottom;});
        }),`Square catalog card with content inside at ${width}px / ${columns} columns`);
        sizes.push(await productCard.evaluate(card => ({
          font:parseFloat(getComputedStyle(card.querySelector(".title")).fontSize),
          icon:card.querySelector(".placeholder ha-icon").getBoundingClientRect().width,
          image:card.querySelector(".image").getBoundingClientRect().width,
        })));
      }
      assert.ok(sizes[0].font > sizes.at(-1).font);
      assert.ok(sizes[0].icon > sizes.at(-1).icon);
      assert.ok(sizes[0].image > sizes.at(-1).image);
    }
    await catalog.evaluate(node => { node.style.removeProperty("--isl-dev-columns"); node.style.removeProperty("--isl-dev-mobile-columns"); });
    await page.setViewportSize({width:1280,height:960});
    assert.equal(await productCard.locator(".product-controls button").first().textContent(), "");
    assert.equal(await productCard.locator(".product-controls button").count(), 1);
    assert.equal(await productCard.locator(".product-controls button").first().locator("ha-icon").getAttribute("icon"), "mdi:note-edit");
    const assertEditButton = async () => {
      assert.equal(await productCard.locator(".edit-product").evaluate(button => getComputedStyle(button).backgroundColor), "rgb(249, 168, 37)");
      assert.equal(await productCard.locator(".edit-product").evaluate(button => getComputedStyle(button).borderWidth), "0px");
    };
    await assertEditButton();
    assert.equal(await productCard.locator(".delete-product").count(),0);
    assert.equal(await productCard.locator('ha-icon[icon="mdi:cart-plus"]').count(),0);
    assert.ok(await productCard.evaluate(card => {
      const image = card.querySelector(".image").getBoundingClientRect();
      const title = card.querySelector(".title").getBoundingClientRect();
      const bounds = card.getBoundingClientRect();
      return Math.abs((image.left + image.right) / 2 - (bounds.left + bounds.right) / 2) < 2 && image.bottom <= title.top;
    }));
    // Tags are no longer editable; legacy metadata survives unrelated product edits.
    await page.evaluate(async()=>{
      const product=window.catalogProducts[0];
      await window.testPanel._hass.callWS({type:'improved_shopping_list_dev/catalog/save',product:{...product,icon:'mdi:view-grid',tags:['Danóne','Carrefour','Desayuno'],notes:'Existing note'}});
    });
    await editCatalogProduct(catalog,"Editar Yogur natural");
    assert.equal(await catalog.locator("#product-main").isVisible(),true);
    assert.equal(await catalog.getByLabel("Etiquetas",{exact:true}).count(),0);
    await catalog.getByLabel("Nombre del producto", { exact: true }).fill("Yogur sin azúcar");
    assert.equal(await catalog.getByLabel("Icono del producto",{exact:true}).count(),0);
    await catalog.getByRole("button", { name: "Guardar producto", exact: true }).click();
    await catalog.getByRole("heading", { name: "Yogur sin azúcar", exact: true }).waitFor();
    await catalog.getByRole("button",{name:"Cambiar a vista de cuadrícula",exact:true}).click();
    assert.equal(await page.evaluate(() => window.catalogProducts.length), 1);
    assert.equal(await productCard.locator(".placeholder ha-icon").getAttribute("icon"), "mdi:view-grid");
    assert.deepEqual(await page.evaluate(()=>window.catalogProducts[0].tags),['Danóne','Carrefour','Desayuno']);
    assert.equal(await page.evaluate(()=>window.catalogProducts[0].notes),'Existing note');
    await catalog.getByLabel('Buscar productos',{exact:true}).fill('DANONE');
    assert.equal(await catalog.locator('#catalog-grid .product').count(),1);
    await catalog.getByLabel('Buscar productos',{exact:true}).fill('carrefour');
    assert.equal(await catalog.locator('#catalog-grid .product').count(),1);
    await catalog.getByLabel('Buscar productos',{exact:true}).fill('');
    await page.getByRole('button',{name:'Lista',exact:true}).click();
    await page.getByRole('combobox',{name:'Añadir producto',exact:true}).fill('danone');
    await page.getByRole('listbox',{name:'Productos del catálogo',exact:true}).getByRole('option').filter({hasText:'Yogur sin azúcar'}).waitFor();
    await page.getByRole('combobox',{name:'Añadir producto',exact:true}).fill('');
    await page.getByRole('button',{name:'Catálogo',exact:true}).click();
    await editCatalogProduct(catalog,'Editar Yogur sin azúcar');
    assert.equal(await catalog.getByLabel('Etiquetas',{exact:true}).count(),0);
    await catalog.getByRole('dialog',{name:'Editar producto',exact:true}).getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await catalog.getByRole('button',{name:'Cambiar a vista de cuadrícula',exact:true}).click();
    await catalog.getByRole("button", { name: "Categorías", exact: true }).click();
    await categories.getByRole("button", { name: "Editar categoría Lácteos", exact: true }).click();
    await categories.getByLabel("Nombre de la categoría", { exact: true }).fill("Lácteos y frescos");
    await categories.getByRole("button", { name: "Guardar categoría", exact: true }).click();
    await categories.getByRole("heading", { name: "Lácteos y frescos", exact: true }).waitFor();
    await categories.evaluate(node=>{
      node._testOriginalCategories=structuredClone(node._categories);
      node.categories=Array.from({length:8},(_,index)=>({...node._categories[0],id:`layout-${index}`,name:index?`Categoría con un nombre largo para comprobar el espacio ${index}`:node._categories[0].name}));
    });
    for (const width of [1280,390,320]) {
      await page.setViewportSize({width,height:960});
      for (const columns of width > 650 ? [1,3,6] : [1,2,4]) {
        await categories.evaluate((node,columns) => {
          node.style.setProperty("--isl-dev-columns",columns);
          node.style.setProperty("--isl-dev-mobile-columns",columns);
        },columns);
        assert.equal(await categories.locator("#category-grid").evaluate(grid=>getComputedStyle(grid).gridTemplateColumns.split(" ").length),Math.min(columns,width>650?5:2));
        assert.ok(await categories.locator("#category-grid article").evaluateAll(cards=>cards.every(card=>{
          const bounds=card.getBoundingClientRect();
          return Math.abs(bounds.width-bounds.height)<1 && [...card.querySelectorAll(".category-icon,h2,p,.actions")].every(child=>{
            const rect=child.getBoundingClientRect();
            return rect.left>=bounds.left&&rect.right<=bounds.right&&rect.top>=bounds.top&&rect.bottom<=bounds.bottom;
          }) && [...card.querySelectorAll(".actions button")].every(button=>{const rect=button.getBoundingClientRect();return Math.abs(rect.width-rect.height)<.1;});
        })),`Square category cards/buttons with content inside at ${width}px / ${columns} requested columns`);
        assert.ok(await categories.locator("#category-grid article").first().evaluate(card => {
          const buttons = [...card.querySelectorAll(".actions button")];
          const [edit] = buttons.map(button => button.getBoundingClientRect());
          const bounds = card.getBoundingClientRect();
          return buttons.every(button => getComputedStyle(button).borderWidth === "0px" && button.textContent === "") &&
            getComputedStyle(buttons[0]).backgroundColor === "rgb(249, 168, 37)" &&
            buttons.length === 1 &&
            buttons.every(button => getComputedStyle(button).borderRadius === "50%" && getComputedStyle(button).color === "rgb(255, 255, 255)") &&
            edit.left >= bounds.left && edit.right <= bounds.right &&
            edit.top-bounds.top <= 14 && bounds.right-edit.right <= 14 && edit.width > 0;
        }), `Category actions fit in one row at ${width}px / ${columns} columns`);
      }
      await page.screenshot({path:`test-results/categories-square-${width}.png`,fullPage:true});
    }
    await categories.evaluate(node => { node.categories=node._testOriginalCategories;delete node._testOriginalCategories;node.style.removeProperty("--isl-dev-columns"); node.style.removeProperty("--isl-dev-mobile-columns"); });
    await page.setViewportSize({width:1280,height:960});
    await page.screenshot({ path: "test-results/categories-desktop.png", fullPage: true });
    await catalog.getByRole("button", { name: "Productos", exact: true }).click();
    assert.equal(await productCard.locator(".category-badge").count(), 0);
    await catalog.getByLabel("Buscar productos", { exact: true }).fill("inexistente");
    await catalog.getByText("No hay productos que coincidan con estos filtros.", { exact: true }).waitFor();
    await catalog.getByLabel("Buscar productos", { exact: true }).fill("");
    assert.equal(await catalog.locator("#category-filter").count(),0);
    assert.equal(await catalog.locator("#toggle-catalog-order ha-icon").getAttribute("icon"),"mdi:label");
    await catalog.getByRole("button",{name:"Agrupar por categorías",exact:true}).click();
    assert.deepEqual(await catalog.locator(".category-group-title").allTextContents(),["Lácteos y frescos"]);
    assert.equal(await catalog.locator("#toggle-catalog-order ha-icon").getAttribute("icon"),"mdi:sort-alphabetical-ascending");
    await catalog.getByRole("button",{name:"Ordenar alfabéticamente",exact:true}).click();
    assert.equal(await catalog.locator("#tag-filter").count(), 0);
    assert.equal(await catalog.locator("#view-products ha-icon").getAttribute("icon"), "mdi:view-grid");
    assert.equal(await catalog.locator("#view-categories ha-icon").getAttribute("icon"), "mdi:label");
    assert.equal(await page.evaluate(()=>window.calls.length),callsBeforeProductControls);
    await catalog.getByRole("button", { name: "Añadir Yogur sin azúcar a la lista", exact: true }).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(()=>window.listData['todo.bring'].some(item=>item.summary==='Yogur sin azúcar'&&item.status==='needs_action'));
    assert.equal((await page.evaluate(() => window.calls)).at(-1).entity_id, "todo.bring");
    assert.equal((await page.evaluate(() => window.calls)).at(-1).item, "Yogur sin azúcar");
    assert.equal(await productCard.getAttribute("data-in-list"), "true");
    assert.equal(await productCard.locator(".add-product").isDisabled(),false);
    const catalogUid=await page.evaluate(()=>window.listData['todo.bring'].find(item=>item.summary==='Yogur sin azúcar').uid);
    await page.evaluate(()=>{const panel=window.testPanel;panel.hass={...panel._hass,states:{...panel._hass.states,'todo.bring':{...panel._hass.states['todo.bring'],attributes:{...panel._hass.states['todo.bring'].attributes,supported_features:1}}}};});
    assert.equal(await productCard.locator('.add-product').isDisabled(),true);
    await page.evaluate(()=>{const panel=window.testPanel;panel.hass={...panel._hass,states:{...panel._hass.states,'todo.bring':{...panel._hass.states['todo.bring'],attributes:{...panel._hass.states['todo.bring'].attributes,supported_features:4}}}};});
    assert.equal(await productCard.locator('.add-product').isDisabled(),false);
    await productCard.getByRole('button',{name:'Marcar Yogur sin azúcar como comprado',exact:true}).click({position:{x:8,y:8}});
    await page.waitForFunction(uid=>window.listData['todo.bring'].find(item=>item.uid===uid)?.status==='completed',catalogUid);
    assert.equal(await productCard.getAttribute('data-in-list'),'false');
    assert.equal(await productCard.locator('.add-product').isDisabled(),true);
    assert.deepEqual((await page.evaluate(()=>window.calls)).at(-1),{domain:'todo',service:'update_item',entity_id:'todo.bring',item:catalogUid,status:'completed'});
    await page.evaluate(()=>{const panel=window.testPanel;panel.hass={...panel._hass,states:{...panel._hass.states,'todo.bring':{...panel._hass.states['todo.bring'],attributes:{...panel._hass.states['todo.bring'].attributes,supported_features:7}}}};});
    await productCard.getByRole('button',{name:'Añadir Yogur sin azúcar a la lista',exact:true}).click({position:{x:8,y:8}});
    await page.waitForFunction(uid=>window.listData['todo.bring'].find(item=>item.uid===uid)?.status==='needs_action',catalogUid);
    assert.equal(await page.evaluate(()=>window.listData['todo.bring'].filter(item=>item.summary==='Yogur sin azúcar').length),1);
    assert.equal(await productCard.getAttribute('data-in-list'),'true');
    assert.equal(await catalog.getByRole("status").filter({hasText:"añadido"}).count(),0);
    await assertCatalogBadge();
    await assertEditButton();
    assert.equal(await productCard.evaluate(node => getComputedStyle(node).backgroundImage), "linear-gradient(rgb(238, 82, 79), rgb(181, 42, 39))");
    assert.ok((await productCard.evaluate(node => getComputedStyle(node).backgroundImage)).includes("linear-gradient"));
    await page.screenshot({ path: "test-results/catalog-desktop.png", fullPage: true });
    assert.equal(await productCard.locator(".edit-product").isVisible(),false);
    assert.equal(await catalog.locator("#toggle-catalog-layout").evaluate(node=>getComputedStyle(node).backgroundColor),
      await page.locator("#toggle-list-layout").evaluate(node=>getComputedStyle(node).backgroundColor));
    await catalog.getByRole("button",{name:"Cambiar a vista de filas",exact:true}).click();
    assert.equal(await catalog.locator("#toggle-catalog-layout ha-icon").getAttribute("icon"),"mdi:view-comfy");
    assert.equal(await productCard.locator(".edit-product").isVisible(),true);
    await assertCatalogBadge();
    assert.equal(await catalog.locator("#catalog-grid").evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(" ").length),1);
    assert.equal(await productCard.locator(".row-category").count(),0);
    assert.match(await productCard.locator(".row-price").textContent(),/2,59/);
    for(const width of [1280,390]){
      await page.setViewportSize({width,height:844});
      assert.ok(await catalog.locator(".catalog-product-controls").evaluate(node=>{
        const add=node.querySelector("#new-product").getBoundingClientRect(),order=node.querySelector("#toggle-catalog-order").getBoundingClientRect(),
          toggle=node.querySelector("#toggle-catalog-layout").getBoundingClientRect();
        return add.right<=order.left&&order.right<=toggle.left&&Math.abs(add.top-order.top)<1&&Math.abs(order.top-toggle.top)<1&&order.height===add.height;
      }));
      assert.ok(await productCard.evaluate(node=>node.getBoundingClientRect().width>node.getBoundingClientRect().height&&node.scrollWidth<=node.clientWidth));
      assert.equal(await productCard.locator(".title").evaluate(node=>getComputedStyle(node).textAlign),"left");
      assert.ok(await productCard.evaluate(node=>{
        const media=node.querySelector(".product-media").getBoundingClientRect(),title=node.querySelector(".title").getBoundingClientRect();
        return title.left>media.right&&title.left-media.right<=13;
      }));
      assert.equal(await productCard.locator(".row-category").count(),0);
      await page.screenshot({path:`test-results/catalog-rows-${width}.png`,fullPage:true});
    }
    const rowEditCalls=await page.evaluate(()=>window.calls.length);
    await productCard.getByRole("button",{name:"Editar Yogur sin azúcar",exact:true}).click();
    await catalog.getByRole("dialog",{name:"Editar producto",exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>window.calls.length),rowEditCalls);
    await catalog.locator("#product-form").locator("..").getByRole("button",{name:"Cerrar ventana",exact:true}).click();
    await catalog.getByRole("button",{name:"Cambiar a vista de cuadrícula",exact:true}).click();
    assert.equal(await catalog.locator("#toggle-catalog-layout ha-icon").getAttribute("icon"),"mdi:view-sequential");
    assert.equal(await productCard.locator(".edit-product").isVisible(),false);
    await page.setViewportSize({width:1280,height:844});
    await page.getByRole("button", { name: "Lista", exact: true }).click();
    await page.locator("#pending").getByText("Yogur sin azúcar", { exact: true }).waitFor();
    const yogurtListCard = page.locator("#pending > li").filter({ hasText: "Yogur sin azúcar" });
    assert.equal(await yogurtListCard.locator(".placeholder ha-icon").getAttribute("icon"), "mdi:view-grid");
    assert.equal(await yogurtListCard.locator(".category-badge").getAttribute("title"), "Lácteos y frescos");
    assert.equal(await yogurtListCard.locator(".category-badge").evaluate(node => getComputedStyle(node).color), "rgb(255, 255, 255)");
    assert.equal(await yogurtListCard.locator(".subtitle").count(), 0);
    assert.equal((await yogurtListCard.textContent()).includes("2,59"), false);
    assert.match(await page.locator("#pending-total").textContent(),/≈ 2,59/);
    await page.screenshot({ path: "test-results/list-grid-desktop.png", fullPage: true });
    assert.equal(await page.locator("#toggle-list-layout ha-icon").getAttribute("icon"),"mdi:view-sequential");
    await page.route("https://almeria.online/**",route=>route.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="red"/></svg>'}));
    await page.evaluate(()=>{window.nutriFixture={"0012345678905":{grade:"b"}};});
    await page.getByRole("button",{name:"Cambiar a vista de filas",exact:true}).click();
    assert.equal(await yogurtListCard.locator(".row-nutriscore").count(),0);
    for(const width of [1280,390,320]){
      await page.setViewportSize({width,height:960});
      const badges=await yogurtListCard.evaluate(node=>[...node.closest('li').querySelectorAll('.row-category,.row-price,.row-quantity')].map(badge=>({kind:badge.className,height:badge.getBoundingClientRect().height,radius:getComputedStyle(badge).borderRadius,background:getComputedStyle(badge).backgroundColor})));
      assert.ok(badges.length>=2);
      assert.equal(new Set(badges.map(badge=>badge.height)).size,1);
      assert.equal(new Set(badges.map(badge=>badge.radius)).size,1);

    }
    await page.setViewportSize({width:1280,height:960});

    assert.equal(await page.locator("#pending > li").filter({hasText:"Cacao"}).locator(".row-nutriscore").count(),0);
    assert.equal(await page.locator("#toggle-list-layout ha-icon").getAttribute("icon"),"mdi:view-comfy");
    assert.equal(await page.locator("#pending").evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(" ").length),1);
    assert.equal(await yogurtListCard.locator(".row-category").textContent(),"Lácteos y frescos");
    assert.match(await yogurtListCard.locator(".row-price").textContent(),/2,59/);
    await page.evaluate(()=>{
      window.listSettings.favorite_store="alcampo";window.emitSettings();
      window.storePriceFixture=[
        {catalog_product_id:window.catalogProducts[0].id,store:"alcampo",price:"2.15",currency:"EUR",checked_at:1},
        {catalog_product_id:window.catalogProducts[0].id,store:"carrefour",price:"2.25",currency:"EUR",checked_at:2}];
      for(const callback of window.storeProgressListeners)callback({running:false});
    });
    await yogurtListCard.locator(".row-price").filter({hasText:"2,15"}).waitFor();
    assert.equal(await yogurtListCard.locator(".row-price img").getAttribute("alt"),"Alcampo");
    assert.equal(await yogurtListCard.locator(".row-price ha-icon").count(),0);
    assert.ok(await yogurtListCard.locator(".row-price img").evaluate(node=>{
      const style=getComputedStyle(node);return style.backgroundColor==="rgb(255, 255, 255)"&&style.borderRadius==="50%"&&style.width===style.height;
    }));
    const nutritionCallsAfterLoad=await page.evaluate(()=>window.nutriCalls?.length??0);
    assert.match(await page.locator("#pending-total").textContent(),/≈ 2,15/);
    for(const width of [1280,390]){
      await page.setViewportSize({width,height:844});
      const bounds=await yogurtListCard.locator("button.item").evaluate(node=>{
        const card=node.getBoundingClientRect(),media=node.querySelector(".product-media").getBoundingClientRect(),
          text=node.querySelector(".item-text").getBoundingClientRect(),meta=node.querySelector(".row-meta").getBoundingClientRect();
        return {wide:card.width>card.height,ordered:media.right<=text.left&&(text.right<=meta.left||text.bottom<=meta.top),overflow:node.scrollWidth>node.clientWidth};
      });
      assert.deepEqual(bounds,{wide:true,ordered:true,overflow:false});
      assert.equal(await yogurtListCard.locator(".item-text").evaluate(node=>getComputedStyle(node).textAlign),"left");
      assert.ok(await page.locator("#pending .item-text").evaluateAll(nodes=>{
        const left=nodes[0].getBoundingClientRect().left;return nodes.every(node=>Math.abs(node.getBoundingClientRect().left-left)<1);
      }));
      assert.equal(await yogurtListCard.locator(".row-category span").isVisible(),width>540);
      assert.equal(await yogurtListCard.locator(".row-category").getAttribute("aria-label"),"Categoría: Lácteos y frescos");
    assert.ok(await page.locator("#items-card .list-totals").evaluate(node=>{
        const count=node.querySelector("#pending-count").getBoundingClientRect(),total=node.querySelector("#pending-total").getBoundingClientRect();
        return count.right<=total.left&&Math.abs(count.top-total.top)<1&&node.scrollWidth<=node.clientWidth;
      }));
      await page.screenshot({path:`test-results/list-rows-${width}.png`,fullPage:true});
    }
    await page.getByRole("button",{name:"Marcar como comprado: Yogur sin azúcar",exact:true}).click();
    await page.locator("#completed-summary").click();
    await page.locator("#completed .row-price").filter({hasText:"2,15"}).waitFor();
    assert.equal(await page.locator("#completed .row-nutriscore").count(),0);
    assert.equal(await page.evaluate(()=>window.nutriCalls?.length??0),nutritionCallsAfterLoad);
    assert.match(await page.locator("#pending-total").textContent(),/≈ 0,00/);
    await page.getByRole("button",{name:"Volver a poner por comprar: Yogur sin azúcar",exact:true}).click();
    await page.getByRole("button",{name:"Cambiar a vista de cuadrícula",exact:true}).click();
    await page.locator("#completed-details").evaluate(node=>{node.open=false;});
    assert.equal(await page.locator("#pending").evaluate(node=>node.classList.contains("rows")),false);
    assert.match(await page.locator("#pending-total").textContent(),/≈ 2,15/);
    await page.evaluate(()=>{window.storePriceFixture=undefined;window.listSettings.favorite_store="";window.emitSettings();});
    await page.setViewportSize({width:1280,height:844});
    await page.getByRole("button", { name: "Marcar como comprado: Yogur sin azúcar", exact: true }).click();
    await page.getByRole("button", { name: "Catálogo", exact: true }).click();
    assert.equal(await productCard.getAttribute("data-in-list"), "false");
    await page.getByRole("button", { name: "Lista", exact: true }).click();
    await page.locator("#completed-summary").click();
    await page.getByRole("button", { name: "Volver a poner por comprar: Yogur sin azúcar", exact: true }).click();
    await page.getByRole("button", { name: "Catálogo", exact: true }).click();
    assert.equal(await productCard.getAttribute("data-in-list"), "true");
    await page.getByRole("button", { name: "Lista", exact: true }).click();
    await selectList(page, "todo.local");
    await page.locator("#pending").getByText("Detergente", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Catálogo", exact: true }).click();
    assert.equal(await productCard.getAttribute("data-in-list"), "false");
    await catalog.getByRole("button", { name: "Categorías", exact: true }).click();
    await catalog.getByRole("button", { name: "Nueva categoría", exact: true }).click();
    assert.equal(await categories.locator('#delete-category').isVisible(),false);
    await categories.getByLabel("Nombre de la categoría", { exact: true }).fill("Temporal");
    await categories.getByRole("button", { name: "Guardar categoría", exact: true }).click();
    await categories.getByRole("heading", { name: "Temporal", exact: true }).waitFor();
    await catalog.getByRole("button", { name: "Productos", exact: true }).click();
    await editCatalogProduct(catalog,"Editar Yogur sin azúcar");
    await catalog.getByLabel("Categoría", { exact: true }).last().selectOption("Temporal");
    await catalog.getByRole("button", { name: "Guardar producto", exact: true }).click();
    await catalog.getByRole("button", { name: "Categorías", exact: true }).click();
    assert.equal(await categories.getByRole("button", { name: "Eliminar categoría Temporal", exact: true }).count(),0);
    await categories.getByRole("button", { name: "Editar categoría Temporal", exact: true }).click();
    const categoryDeleteEditor = categories.locator('#category-dialog');
    assert.equal(await categoryDeleteEditor.getByRole("button",{name:"Cancelar",exact:true}).count(),0);
    assert.ok(await categoryDeleteEditor.locator(".category-form-actions").evaluate(node=>{
      const remove=node.querySelector("#delete-category").getBoundingClientRect(),save=node.querySelector("#save-category").getBoundingClientRect();
      return remove.right<=save.left&&Math.abs(remove.top-save.top)<1;
    }));
    await categoryDeleteEditor.getByRole("button", { name: "Eliminar categoría", exact: true }).click();
    await categories.locator('#delete-category-dialog').getByRole('button',{name:'Cancelar',exact:true}).click();
    assert.equal(await categoryDeleteEditor.isVisible(),true);
    await categoryDeleteEditor.getByRole("button", { name: "Eliminar categoría", exact: true }).click();
    await categories.locator('#delete-category-dialog').getByRole("button", { name: "Eliminar categoría", exact: true }).click();
    await categoryDeleteEditor.waitFor({state:'hidden'});
    assert.equal(await categories.locator("#category-notice").count(),0);
    assert.equal(await page.evaluate(() => window.catalogProducts.length), 1);
    assert.equal(await page.evaluate(() => window.catalogProducts[0].category), "");
    await catalog.getByRole("button", { name: "Productos", exact: true }).click();
    assert.equal(await productCard.locator(".edit-product").evaluate(button => getComputedStyle(button).backgroundColor), "rgb(249, 168, 37)");
    await editCatalogProduct(catalog,"Editar Yogur sin azúcar");
    await catalog.getByLabel("Categoría", { exact: true }).last().selectOption("Lácteos y frescos");
    await catalog.getByLabel("URL Imagen/Icono", { exact: true }).fill("/logo.png");
    await catalog.getByRole("button", { name: "Guardar producto", exact: true }).click();
    await productCard.locator("img").evaluate(image => image.decode());
    assert.equal(await productCard.locator(".placeholder").count(), 0);
    await page.getByRole("button", { name: "Lista", exact: true }).click();
    await selectList(page, "todo.bring");
    await yogurtListCard.locator("img").evaluate(image => image.decode());
    assert.equal(await yogurtListCard.locator(".placeholder").count(), 0);
    assert.equal(await yogurtListCard.locator(".category-badge").getAttribute("title"), "Lácteos y frescos");
    await page.goto(url);
    await page.getByRole("button", { name: "Catálogo", exact: true }).click();
    await catalog.getByRole("heading", { name: "Yogur sin azúcar", exact: true }).waitFor();
    await editCatalogProduct(catalog,"Editar Yogur sin azúcar");
    await catalog.getByLabel("Nombre del producto", { exact: true }).fill("Conservar formulario");
    await page.evaluate(() => { window.failCatalog = true; });
    await catalog.getByRole("button", { name: "Guardar producto", exact: true }).click();
    await catalog.locator("#product-error").filter({ hasText: "No se ha podido guardar" }).waitFor();
    assert.equal(await catalog.getByLabel("Nombre del producto", { exact: true }).inputValue(), "Conservar formulario");
    await catalog.locator("#product-form").locator("..").getByRole("button", { name: "Cerrar ventana", exact: true }).click();

    // Actual narrow layout, sidebar access and horizontal overflow.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(url);
    await page.locator("#pending").getByText("Cacao", { exact: true }).waitFor();
    for (const width of [320, 390, 650]) {
      await page.setViewportSize({ width, height:844 });
      assert.equal(await page.locator(".brand-copy").isVisible(), false);
      assert.equal(await page.locator(".brand-logo").isVisible(), true);
      for (const view of ["catalog", "stock", "analytics", "settings", "shopping"]) {
        await page.locator(`#nav-${view}`).click();
        assert.equal(await page.locator(".section-nav .nav-label:visible").count(), 1);
        assert.equal(await page.locator(`#nav-${view} .nav-label`).isVisible(), true);
        if (view === "catalog") {
          for (const tab of ["products","categories","suggestions"]) {
            if(!await catalog.locator(`#view-${tab}`).isVisible())continue;
            await catalog.locator(`#view-${tab}`).click();
            assert.equal(await catalog.locator(".catalog-tabs .tab-label:visible").count(),1);
            assert.equal(await catalog.locator(`#view-${tab} .tab-label`).isVisible(),true);
            assert.equal(await catalog.locator(".catalog-tabs ha-icon:visible").count(),await catalog.locator(".catalog-tabs button:visible").count());
            const tabLayout = await catalog.locator(".catalog-toolbar").evaluate(toolbar=>{
              const tabs=toolbar.querySelector(".catalog-tabs");
              const bounds=toolbar.getBoundingClientRect();
              return {scroll:tabs.scrollWidth,client:tabs.clientWidth,left:bounds.left,right:bounds.right,buttons:[...toolbar.querySelectorAll("button")].filter(button=>button.getClientRects().length).map(button=>{const rect=button.getBoundingClientRect();return {id:button.id,left:rect.left,right:rect.right};})};
            });
            assert.ok(tabLayout.client>0 && tabLayout.right<=width && tabLayout.left>=0,`Compact catalog tabs fit at ${width}px with ${tab} active: ${JSON.stringify(tabLayout)}`);
          }
          await catalog.locator("#view-products").click();
        }
        assert.equal(await page.locator("header").evaluate(header => {
          const nav=header.querySelector('.section-nav'),bounds=nav.getBoundingClientRect();
          return bounds.right<=innerWidth&&bounds.width>0&&parseFloat(getComputedStyle(nav).gap)>=10&&header.scrollWidth<=header.clientWidth;
        }), true);
      }
    }
    await page.setViewportSize({ width:1280, height:960 });
    assert.equal(await page.locator(".brand-copy").isVisible(), true);
    assert.equal(await page.locator(".section-nav .nav-label:visible").count(), 5);
    await page.getByRole("button",{name:"Catálogo",exact:true}).click();
    assert.equal(await catalog.locator(".catalog-tabs .tab-label:visible").count(),await catalog.locator(".catalog-tabs button:visible").count());
    await page.getByRole("button",{name:"Lista",exact:true}).click();
    await page.setViewportSize({ width:390, height:844 });
    await page.getByRole("button", { name: "Abrir menú de Home Assistant" }).click();
    assert.equal(await page.evaluate(() => window.menuOpened), true);
    assert.equal(await page.evaluate(() => {
      const root = window.testPanel.shadowRoot;
      return root.querySelector("main").scrollWidth > window.innerWidth;
    }), false);
    await page.screenshot({ path: "test-results/panel-mobile.png", fullPage: true });
    await assertCompactBar(page);
    await page.getByRole("button", { name: "Seleccionar lista", exact: true }).click();
    await page.screenshot({ path: "test-results/list-selector-mobile.png", fullPage: true });
    await listDialog.getByRole("button", { name: "Cerrar", exact: true }).click();
    assert.equal(await page.locator(".version").isVisible(), false);
    assert.equal(await page.locator("#pending").evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length), 1);
    await page.locator("#completed-summary").click();
    assert.equal(await page.locator("#completed .item.completed").count(), 1);
    assert.equal(await page.locator("#completed").evaluate(node => getComputedStyle(node).display), "grid");
    await page.getByRole("button", { name: "Catálogo", exact: true }).click();
    await catalog.getByRole("heading", { name: "Yogur sin azúcar", exact: true }).waitFor();
    await page.screenshot({ path: "test-results/catalog-mobile.png", fullPage: true });
    assert.equal(await catalog.evaluate(node => node.shadowRoot.querySelector("#catalog-grid").scrollWidth > innerWidth), false);
    await catalog.getByRole("button", { name: "Categorías", exact: true }).click();
    await categories.getByRole("heading", { name: "Lácteos y frescos", exact: true }).waitFor();
    await page.screenshot({ path: "test-results/categories-mobile.png", fullPage: true });
    // Suggestions are derived from the current native list; dismissals live in shared catalog storage.
    const suggestionContext = await browser.newContext({ viewport: { width: 1280, height: 960 } });
    const suggestionPage = await suggestionContext.newPage();
    suggestionPage.on("pageerror", error => errors.push(error.message));
    await suggestionPage.goto(url);
    await suggestionPage.locator("#pending").getByText("Cacao", { exact: true }).waitFor();
    await suggestionPage.getByRole("button", { name: "Catálogo", exact: true }).click();
    const suggestionCatalog = suggestionPage.locator("isl-dev-catalog");
    await suggestionCatalog.getByRole("button", { name:"Categorías", exact:true }).click();
    const suggestionCategories = suggestionCatalog.locator("#catalog-categories");
    await suggestionCatalog.getByRole("button", { name:"Nueva categoría", exact:true }).click();
    await suggestionCategories.getByLabel("Nombre de la categoría", { exact:true }).fill("Despensa");
    await suggestionCategories.getByRole("button", { name:"Guardar categoría", exact:true }).click();
    await suggestionCategories.getByRole("heading", { name:"Despensa", exact:true }).waitFor();
    await suggestionCatalog.getByRole("button", { name: "Pendiente", exact: true }).click();
    assert.equal(await suggestionCatalog.locator("#view-suggestions ha-icon").getAttribute("icon"), "mdi:circle-slice-5");
    const suggestions = suggestionCatalog.locator("#suggestions-list");
    assert.equal(await suggestionCatalog.locator("#list-suggestions-group").evaluate(node => node.open), false);
    assert.equal(await suggestionCatalog.locator("#scan-suggestions-group").evaluate(node => node.open), false);
    assert.equal(await suggestionCatalog.locator("#list-suggestions-title").textContent(), "Productos añadidos a la lista (3)");
    assert.equal(await suggestionCatalog.locator("#scan-suggestions-title").textContent(), "Productos escaneados (0)");
    assert.equal(await suggestions.getByRole("button", {name:"Añadir al catálogo: Cacao",exact:true}).isVisible(), false);
    await suggestionCatalog.locator("#list-suggestions-summary").click();
    assert.equal(await suggestionCatalog.locator("#list-suggestions article > ha-icon").count(), 0);
    assert.deepEqual(await suggestionCatalog.locator("#list-suggestions article").first().locator(".actions ha-icon").evaluateAll(icons => icons.map(icon => icon.getAttribute("icon"))), ["mdi:plus-thick","mdi:delete"]);
    assert.deepEqual(await suggestionCatalog.locator("#list-suggestions article").first().locator(".actions button").allTextContents(), ["", ""]);
    await suggestionCatalog.locator("#scan-suggestions-summary").focus();
    await suggestionPage.keyboard.press("Enter");
    await suggestionCatalog.locator("#scan-suggestions-empty").waitFor();
    await suggestionPage.keyboard.press("Enter");
    assert.deepEqual(await suggestions.locator("h2").allTextContents(), ["Arroz", "Cacao", "Leche entera"]);
    await suggestionPage.evaluate(() => {
      window.listData['todo.bring'].push({uid:'duplicate',summary:'  CACAO  ',status:'needs_action'});
      window.emit('todo.bring');
    });
    assert.equal(await suggestions.locator("article").count(), 3);
    assert.equal(await suggestionCatalog.locator("#list-suggestions-group").evaluate(node => node.open), true);
    await suggestionPage.evaluate(() => { window.failCatalog = true; });
    await suggestions.getByRole("button", { name: "Descartar: Leche entera", exact: true }).click();
    await suggestionCatalog.locator("#suggestions-error").filter({ hasText: "No se ha podido guardar" }).waitFor();
    assert.equal(await suggestions.locator("article").count(), 3);
    await suggestionPage.evaluate(() => { window.failCatalog = false; });
    await suggestions.getByRole("button", { name: "Descartar: Leche entera", exact: true }).click();
    await suggestions.getByRole("button",{name:"Descartar: Leche entera",exact:true}).waitFor({state:"hidden"});
    assert.equal(await suggestionCatalog.locator("#catalog-status").isVisible(),false);
    await suggestions.getByRole("button", { name: "Añadir al catálogo: Cacao", exact: true }).click();
    const suggestionDialog = suggestionCatalog.getByRole("dialog", { name:"Nuevo producto", exact:true });
    await suggestionDialog.waitFor();
    assert.equal(await suggestionDialog.getByLabel("Nombre del producto", { exact:true }).inputValue(), "Cacao");
    assert.equal(await suggestionPage.evaluate(() => window.catalogProducts.length), 0);
    await suggestionDialog.getByRole("button", { name:"Cerrar ventana", exact:true }).click();
    assert.deepEqual(await suggestions.locator("h2").allTextContents(), ["Arroz", "Cacao"]);
    await suggestions.getByRole("button", { name:"Añadir al catálogo: Cacao", exact:true }).click();
    await suggestionDialog.getByLabel("Categoría", { exact:true }).selectOption("Despensa");
    assert.equal(await suggestionDialog.getByLabel("Etiquetas", { exact:true }).count(),0);
    await suggestionPage.evaluate(() => { window.failCatalog=true; });
    await suggestionDialog.getByRole("button", { name:"Guardar producto", exact:true }).click();
    await suggestionDialog.getByRole("alert").filter({ hasText:"No se ha podido guardar" }).waitFor();
    assert.equal(await suggestionDialog.getByLabel("Categoría", { exact:true }).inputValue(), "Despensa");
    assert.equal(await suggestionPage.evaluate(() => window.catalogProducts.length), 0);
    await suggestionPage.evaluate(() => { window.failCatalog=false; });
    await suggestionDialog.getByRole("button", { name:"Guardar producto", exact:true }).click();
    await suggestionDialog.waitFor({state:"hidden"});
    assert.equal(await suggestionCatalog.locator("#catalog-status").isVisible(),false);
    assert.equal(await suggestionPage.evaluate(() => window.catalogProducts[0].category), "Despensa");
    assert.equal(await suggestionPage.evaluate(() => 'brand' in window.catalogProducts[0] || 'format' in window.catalogProducts[0]), false);
    assert.deepEqual(await suggestions.locator("h2").allTextContents(), ["Arroz"]);
    assert.equal(await suggestionPage.evaluate(() => window.calls.length), 0);
    assert.equal(await suggestionPage.evaluate(() => window.catalogProducts.length), 1);
    await suggestionCatalog.getByRole("button", { name: "Productos", exact: true }).click();
    await suggestionCatalog.getByRole("heading", { name: "Cacao", exact: true }).waitFor();
    assert.equal(await suggestionCatalog.locator("#catalog-grid article").getAttribute("data-in-list"), "true");
    await suggestionPage.reload();
    await suggestionPage.getByRole("button", { name: "Catálogo", exact: true }).click();
    await suggestionCatalog.getByRole("button", { name: "Pendiente", exact: true }).click();
    assert.deepEqual(await suggestions.locator("h2").allTextContents(), ["Arroz"]);
    assert.equal(await suggestionCatalog.locator("#list-suggestions-group").evaluate(node => node.open), false);
    await suggestionCatalog.locator("#list-suggestions-summary").click();
    await suggestions.getByRole("button", { name: "Añadir al catálogo: Arroz", exact: true }).click();
    assert.equal(await suggestionDialog.getByLabel("Nombre del producto", { exact:true }).inputValue(), "Arroz");
    assert.equal(await suggestionDialog.getByLabel("Marca", { exact:true }).count(), 0);
    await suggestionDialog.getByRole("button", { name:"Guardar producto", exact:true }).click();
    await suggestions.locator("h2").waitFor({state:"detached"});
    await suggestionPage.getByRole("button", { name: "Lista", exact: true }).click();
    await selectList(suggestionPage, "todo.local");
    await suggestionPage.getByRole("button", { name: "Catálogo", exact: true }).click();
    await suggestionCatalog.getByRole("button", { name: "Pendiente", exact: true }).click();
    await suggestions.getByRole("heading", { name: "Detergente", exact: true }).waitFor();
    await suggestionPage.evaluate(() => {
      window.listData['todo.local'].push({uid:'dismissed',summary:' LECHE   entera ',status:'needs_action'});
      window.emit('todo.local');
    });
    assert.deepEqual(await suggestions.locator("h2").allTextContents(), ["Detergente"]);
    await suggestionPage.screenshot({ path: "test-results/suggestions-desktop.png", fullPage: true });
    await suggestionPage.setViewportSize({ width: 390, height: 844 });
    await suggestionPage.screenshot({ path: "test-results/suggestions-mobile.png", fullPage: true });
    assert.equal(await suggestionCatalog.evaluate(node => node.shadowRoot.querySelector("#suggestions-list").scrollWidth > innerWidth), false);
    await suggestionContext.close();
    // Predictive catalog search: canonical names, keyboard/touch, free text and provider failures.
    const predictiveContext = await browser.newContext({ viewport: { width: 1280, height: 960 } });
    const predictivePage = await predictiveContext.newPage();
    predictivePage.on("pageerror", error => errors.push(error.message));
    await predictivePage.goto(url);
    await predictivePage.evaluate(() => {
      const products = ["Café molido", "Cacao puro", "Leche sin lactosa"].map((name, index) => ({
        id: `predictive-${index}`, revision: 1, name, category: "", tags: index === 2 ? ["Desayuno"] : [],
        brand: index === 2 ? "Marca especial" : "", format: "250 g", barcode: `001234${index}`,
        image_url: index === 0 ? "/logo.png" : "", icon: "mdi:shopping", price: null, currency: "EUR", notes: "",
      }));
      localStorage.setItem("catalog-fixture", JSON.stringify(products));
    });
    await predictivePage.reload();
    const predictiveInput = predictivePage.getByRole("combobox", { name: "Añadir producto", exact: true });
    const predictions = predictivePage.getByRole("listbox", { name: "Productos del catálogo", exact: true });
    await predictiveInput.fill("CAFE");
    await predictions.getByRole("option", { name: "Café molido", exact: true }).waitFor();
    assert.equal(await predictiveInput.getAttribute("aria-expanded"), "true");
    await predictions.locator("img").evaluate(image => image.decode());
    await predictivePage.screenshot({ path: "test-results/predictive-desktop.png", fullPage: true });
    await predictiveInput.press("ArrowDown");
    assert.equal(await predictions.getByRole("option").getAttribute("aria-selected"), "true");
    assert.ok(await predictiveInput.getAttribute("aria-activedescendant"));
    await predictiveInput.press("Enter");
    await predictivePage.locator("#pending").getByText("Café molido", { exact: true }).waitFor();
    assert.equal((await predictivePage.evaluate(() => window.calls)).at(-1).item, "Café molido");
    assert.equal(await predictiveInput.inputValue(), "");
    await predictiveInput.fill("marca especial");
    assert.equal(await predictions.getByRole("option").count(), 0);
    await predictiveInput.press("Escape");
    assert.equal(await predictiveInput.getAttribute("aria-expanded"), "false");
    await predictiveInput.fill("0012342");
    await predictions.getByRole("option").filter({ hasText: "Leche sin lactosa" }).waitFor();
    await predictiveInput.fill("desayuno");
    assert.equal(await predictions.getByRole("option").count(), 1);
    await predictivePage.setViewportSize({ width: 390, height: 844 });
    await predictivePage.screenshot({ path: "test-results/predictive-mobile.png", fullPage: true });
    assert.ok(await predictions.evaluate(node => node.getBoundingClientRect().right <= innerWidth));
    await predictions.getByRole("option").click();
    await predictivePage.locator("#pending").getByText("Leche sin lactosa", { exact: true }).waitFor();
    assert.equal((await predictivePage.evaluate(() => window.calls)).at(-1).item, "Leche sin lactosa");
    await predictiveInput.fill("Producto nuevo");
    assert.equal(await predictiveInput.getAttribute("aria-expanded"), "false");
    await predictiveInput.press("Enter");
    await predictivePage.locator("#pending").getByText("Producto nuevo", { exact: true }).waitFor();
    await predictivePage.evaluate(() => { window.fail = true; });
    await predictiveInput.fill("cacao");
    await predictiveInput.press("ArrowUp");
    await predictiveInput.press("Enter");
    await predictivePage.getByRole("alert").filter({ hasText: "Proveedor sin conexión" }).waitFor();
    assert.equal(await predictiveInput.inputValue(), "Cacao puro");
    await predictivePage.evaluate(() => { window.fail = false; });
    await predictiveInput.press("Escape");
    await predictivePage.getByRole("button", { name: "Añadir", exact: true }).click();
    await predictivePage.locator("#pending").getByText("Cacao puro", { exact: true }).waitFor();
    assert.equal(await predictivePage.evaluate(() => window.calls.length), 4);
    await selectList(predictivePage, "todo.readonly");
    assert.equal(await predictiveInput.isDisabled(), true);
    assert.equal(await predictiveInput.getAttribute("aria-expanded"), "false");
    await predictiveContext.close();
    const totalContext = await browser.newContext({viewport:{width:390,height:844}});
    await totalContext.addInitScript(()=>{
      localStorage.setItem("catalog-fixture",JSON.stringify([
        {id:"total-cacao",name:"Cacao",price:"0.10"},
        {id:"total-milk",name:"Leche entera",price:"0.20"},
        {id:"total-rice",name:"Arroz",price:"99.99"}
      ].map(product=>({...product,currency:"EUR",category:"",tags:[],barcode:"",barcodes:[],nfc_tags:[],image_url:"",icon:"",revision:1}))));
    });
    const totalPage=await totalContext.newPage();
    totalPage.on("pageerror",error=>errors.push(error.message));
    await totalPage.goto(url);
    await totalPage.locator("#pending-total").filter({hasText:"0,30"}).waitFor();
    await totalPage.locator("#pending-total").click();
    assert.match(await totalPage.locator("#receipt .receipt-total").textContent(),/0,30/);
    assert.equal(await totalPage.locator("#pending").isVisible(),false);
    await totalPage.locator("#pending-count").click();
    await totalPage.getByRole("button",{name:"Marcar como comprado: Cacao",exact:true}).click();
    await totalPage.locator("#pending-total").filter({hasText:"0,20"}).waitFor();
    await selectList(totalPage,"todo.local");
    await totalPage.locator("#pending-total").filter({hasText:"0,00"}).waitFor();
    assert.equal(await totalPage.evaluate(()=>window.calls.some(call=>/refresh_prices|settings\/store_products/.test(call.type??""))),false);
    await totalContext.close();
    await checkShoppingReceipt(browser,url,errors);
    const resumeContext=await browser.newContext({viewport:{width:390,height:844}});
    await resumeContext.addInitScript(()=>{
      localStorage.setItem('settings-fixture',JSON.stringify({entities:['todo.bring'],primary_entity:'todo.bring',stores:{mercadona:{enabled:true,warehouse:'mad3'}}}));
      localStorage.setItem('price-progress-fixture',JSON.stringify({running:true,total:6,processed:1,batch_id:'background-batch',finished_at:null,errors:{},estimated_seconds:1500}));
    });
    const resumePage=await resumeContext.newPage();
    resumePage.on('pageerror',error=>errors.push(error.message));
    await resumePage.goto(url);
    const resumeSettings=resumePage.locator('isl-dev-settings');
    const resumeDialog=resumeSettings.getByRole('dialog',{name:'Actualización de precios',exact:true});
    for(let reload=0;reload<2;reload++){
      if(reload)await resumePage.reload();
      await resumePage.getByRole('button',{name:'Ajustes',exact:true}).click();
      await resumeSettings.getByRole('button',{name:'Tiendas',exact:true}).click();
      await resumeSettings.locator('#refresh-all-prices').click();
      await resumeDialog.waitFor();
      assert.equal(await resumeDialog.locator('#prices-progress-percentage').textContent(),'17 %');
      assert.match(await resumeDialog.locator('#prices-progress-status').textContent(),/1 de 6 referencias/);
      assert.equal(await resumePage.evaluate(()=>window.calls.filter(call=>call.type==='improved_shopping_list_dev/settings/refresh_all_prices').length),0);
      await resumeDialog.getByRole('button',{name:'Cerrar',exact:true}).click();
    }
    // A reconnect can leave the local cache empty before the initial subscription arrives.
    await resumePage.evaluate(()=>{
      window.testPanel.shadowRoot.querySelector('isl-dev-settings')._latestPriceProgress=null;
      window.manualResumeProgress=JSON.parse(localStorage.getItem('price-progress-fixture'));
    });
    await resumeSettings.locator('#refresh-all-prices').click();
    await resumeDialog.locator('#prices-progress-percentage').filter({hasText:'17 %'}).waitFor();
    assert.equal(await resumePage.evaluate(()=>window.testPanel.shadowRoot.querySelector('isl-dev-settings')._latestPriceProgress.batch_id),'background-batch');
    await resumeDialog.getByRole('button',{name:'Cerrar',exact:true}).click();
    await resumePage.evaluate(()=>{window.delayManualRefresh=true;window.testPanel.shadowRoot.querySelector('isl-dev-settings')._latestPriceProgress=null;});
    await resumeSettings.locator('#refresh-all-prices').click();
    await resumePage.waitForFunction(()=>typeof window.releaseManualRefresh==='function');
    await resumeDialog.getByRole('button',{name:'Cerrar',exact:true}).click();
    await resumeSettings.locator('#refresh-all-prices').click();
    assert.equal(await resumeDialog.isVisible(),true);
    assert.equal(await resumePage.evaluate(()=>window.calls.filter(call=>call.type==='improved_shopping_list_dev/settings/refresh_all_prices').length),2);
    await resumePage.evaluate(()=>{window.delayManualRefresh=false;window.releaseManualRefresh();});
    await resumeDialog.locator('#prices-progress-percentage').filter({hasText:'17 %'}).waitFor();
    await resumeContext.close();
    const settingsContext = await browser.newContext({ viewport: { width: 1280, height: 960 } });
    await settingsContext.route("https://logos-world.net/**",route=>route.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56"><rect width="56" height="56" fill="green"/></svg>'}));
    await settingsContext.route("https://images.seeklogo.com/**",route=>route.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56"><rect width="56" height="56" fill="blue"/></svg>'}));
    const settingsPage = await settingsContext.newPage();
    settingsPage.on("pageerror", error => errors.push(error.message));
    await settingsPage.goto(url);
    await settingsPage.locator("#pending").getByText("Cacao", { exact: true }).waitFor();
    assert.equal(await settingsPage.locator("#nav-settings ha-icon").getAttribute("icon"), "mdi:cog");
    const settingsView = settingsPage.locator("isl-dev-settings");
    await settingsPage.getByRole("button", { name: "Ajustes", exact: true }).click();
    await settingsView.getByRole("button",{name:"Tiendas",exact:true}).click();
    assert.equal(await settingsView.locator("#settings-view-stores ha-icon").getAttribute("icon"), "mdi:store");
    assert.deepEqual(await settingsView.locator(".stores-grid .store-name h3").allTextContents(),["Alcampo","Carrefour","Consum","DIA","Eroski","La Sirena","Lidl","Mercadona"]);
    // Store settings open without cached-product listings or count badges.
    for (const store of ['Mercadona','Carrefour','Alcampo','Consum','La Sirena','Eroski','DIA']) {
      const gear=settingsView.getByRole('button',{name:`Ajustes de ${store}`,exact:true});
      assert.equal(await gear.locator('ha-icon').getAttribute('icon'),'mdi:cog');
      assert.equal(await gear.locator('.store-associated-count').count(),0);
      await gear.click();const dialog=settingsView.getByRole('dialog',{name:store,exact:true});
      assert.equal(await dialog.locator('.store-products:visible,.store-cache-footer:visible').count(),0);
      await dialog.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    }
    assert.equal(await settingsView.getByRole('button',{name:'Código postal de las tiendas',exact:true}).count(),0);
    for(const [store,name] of [['consum','Consum'],['lasirena','La Sirena'],['eroski','Eroski'],['dia','DIA']]){
      await settingsView.getByLabel(`Habilitar ${name}`,{exact:true}).check();
      await settingsPage.waitForFunction(store=>window.listSettings.stores?.[store]?.enabled,store);
      assert.equal(await settingsPage.evaluate(store=>window.listSettings.stores[store].postal_code,store),{consum:'46409',lasirena:'28024',eroski:'48001',dia:'28024'}[store]);
      await settingsView.getByLabel(`Habilitar ${name}`,{exact:true}).uncheck();
    }
    await settingsView.getByLabel('Habilitar Mercadona').check();
    await settingsPage.waitForFunction(()=>window.listSettings.stores.mercadona.enabled);
    const storeRow=settingsView.locator('#mercadona-row');
    assert.equal(await storeRow.evaluate(node=>getComputedStyle(node).opacity),'1');
    assert.match(await storeRow.locator('img').getAttribute('src'),/\/mercadona\.png$/);
    assert.equal(await settingsView.locator('.stores-grid').evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(' ').length),2);
    await settingsView.getByLabel('Habilitar Carrefour',{exact:true}).check();
    await settingsView.getByRole('button',{name:'Marcar Carrefour como favorita',exact:true}).click();
    await settingsView.locator('#favorite-carrefour[aria-pressed="true"]').waitFor();
    assert.equal(await settingsView.locator('#favorite-mercadona').getAttribute('aria-pressed'),'false');
    assert.equal(await settingsView.locator('.store-favorite[aria-pressed="true"]').count(),1);
    await settingsPage.setViewportSize({width:390,height:844});
    const updateAll = settingsView.getByRole('button',{name:'Actualizar ahora',exact:true});
    assert.equal(await updateAll.count(),1);
    assert.equal(await updateAll.textContent(),'');
    assert.equal(await updateAll.locator('ha-icon').getAttribute('icon'),'mdi:refresh');
    await settingsPage.evaluate(()=>{
      document.querySelector('improved-shopping-list-dev-panel').shadowRoot.querySelector('isl-dev-settings')._data.hass.config={time_zone:'Europe/Madrid'};
      window.lastPriceUpdateFixture=Date.parse('2026-10-20T18:35:00Z')/1000;
      for(const callback of window.storeProgressListeners)callback({running:false,last_updated:window.lastPriceUpdateFixture});
    });
    await updateAll.click();
    const allPricesDialog=settingsView.getByRole('dialog',{name:'Actualización de precios',exact:true});
    await allPricesDialog.waitFor();
    await settingsView.locator('#refresh-all-prices:not([disabled])').waitFor();
    assert.equal(await settingsPage.evaluate(()=>window.calls.filter(call=>call.type==='improved_shopping_list_dev/settings/refresh_all_prices').length),1);
    assert.equal(await settingsView.locator('#stores-refresh-error').isVisible(),false);
    await settingsPage.evaluate(()=>{for(const callback of window.storeProgressListeners)callback({running:true,total:4,processed:1,estimated_seconds:900,errors:{},last_updated:window.lastPriceUpdateFixture});});
    assert.equal(await allPricesDialog.locator('#prices-progress-bar').evaluate(node=>node.value),1);
    assert.equal(await allPricesDialog.locator('#prices-progress-percentage').textContent(),'25 %');
    await allPricesDialog.getByRole('button',{name:'Cerrar',exact:true}).click();
    await updateAll.click();
    assert.equal(await settingsPage.evaluate(()=>window.calls.filter(call=>call.type==='improved_shopping_list_dev/settings/refresh_all_prices').length),1);
    assert.equal(await allPricesDialog.locator('#prices-progress-percentage').textContent(),'25 %');
    await settingsPage.screenshot({path:'test-results/all-prices-progress-mobile.png',fullPage:true});
    await settingsPage.evaluate(()=>{for(const callback of window.storeProgressListeners)callback({running:false,total:4,processed:4,estimated_seconds:0,errors:{},last_updated:window.lastPriceUpdateFixture});});
    assert.equal(await allPricesDialog.locator('#prices-progress-percentage').textContent(),'100 %');
    await settingsPage.evaluate(()=>{
      const view=window.testPanel.shadowRoot.querySelector('isl-dev-settings');
      view._manualQueued=null;view._refreshStartErrors=[];
      for(const callback of window.storeProgressListeners)callback({running:false,total:4,processed:4,batch_id:'finished-batch',finished_at:1792520000,log_pending:true,errors:{},last_updated:window.lastPriceUpdateFixture});
    });
    assert.equal(await allPricesDialog.locator('#prices-progress-percentage').textContent(),'100 %');
    assert.match(await allPricesDialog.locator('#prices-progress-status').textContent(),/Revisión finalizada/);
    assert.match(await allPricesDialog.locator('#prices-progress-time').textContent(),/pendiente de guardar/);
    await settingsPage.evaluate(()=>{for(const callback of window.storeProgressListeners)callback({running:false,total:4,processed:4,batch_id:'finished-batch',finished_at:1792520000,log_pending:false,errors:{},last_updated:window.lastPriceUpdateFixture});});
    assert.match(await allPricesDialog.locator('#prices-progress-time').textContent(),/Resumen disponible/);
    await allPricesDialog.getByRole('button',{name:'Cerrar',exact:true}).click();
    assert.doesNotMatch(await settingsView.locator('#settings-stores').textContent(),/referencias pendientes en cola/);
    await settingsPage.evaluate(()=>{window.failManualPriceRefresh=true;});
    await updateAll.click();
    await settingsView.locator('#stores-refresh-error').filter({hasText:'pausa'}).waitFor();
    await allPricesDialog.getByRole('button',{name:'Cerrar',exact:true}).click();
    await settingsPage.evaluate(()=>{window.failManualPriceRefresh=false;document.querySelector('improved-shopping-list-dev-panel').shadowRoot.querySelector('isl-dev-catalog').dispatchEvent(new CustomEvent('catalog-change',{detail:{products:window.catalogProducts,categories:window.catalogCategories}}));});
    await settingsPage.evaluate(()=>{window.manualPriceErrors=[{store:'consum',error:'Consum: Consum: Consum no ofrece entrega para el código postal 28024.'}];});
    await updateAll.click();
    assert.equal(await settingsView.locator('#stores-refresh-error').textContent(),'Consum: no ofrece entrega para el código postal 28024.');
    await allPricesDialog.getByRole('button',{name:'Cerrar',exact:true}).click();
    await settingsPage.evaluate(()=>{window.manualPriceErrors=[];});
    for(const row of await settingsView.locator('.store-row').all()){
      const geometry=await row.evaluate(node=>{const name=node.querySelector('.store-name').getBoundingClientRect(),logo=node.querySelector('.store-logo').getBoundingClientRect();return {difference:Math.abs(name.y+name.height/2-logo.y-logo.height/2),overflow:node.scrollWidth-node.clientWidth};});
      assert.ok(geometry.difference<2,'Store name and logo are vertically centered');
      assert.ok(geometry.overflow<=1,'Store controls fit the mobile card');
    }
    assert.match(await settingsView.locator('.stores-grid img[alt="Logo de Alcampo"]').getAttribute('src'),/almeria.online/);
    assert.equal(await settingsView.locator('.stores-grid').evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(' ').length),1);
    assert.equal(await settingsView.locator('#settings-stores #price-update-time').count(),0);
    await settingsView.getByRole("switch",{name:"Habilitar Mercadona",exact:true}).uncheck();
    assert.equal(await settingsView.getByRole("switch",{name:"Habilitar Mercadona",exact:true}).isChecked(),false);
    assert.equal(await settingsPage.evaluate(()=>window.listSettings.stores.mercadona.postal_code),"28024");
    await settingsPage.screenshot({path:"test-results/stores-mobile.png",fullPage:true});
    await settingsView.getByRole("button",{name:"Información",exact:true}).click();
    await settingsView.getByRole("heading",{name:"Comunidad",exact:true}).waitFor();
    assert.equal(await settingsView.locator("#settings-lists").isVisible(),false);
    assert.match(await settingsView.locator("#settings-community").textContent(),/sugerencia para mejorar la integración puedes unirte a través de Telegram/);
    assert.match(await settingsView.locator("#settings-community").textContent(),/conseguir contenido exclusivo, participar en sorteos y otras ventajas/);
    const patreon = settingsView.getByRole("link",{name:"Hacerme Patreon",exact:true});
    assert.equal(await patreon.getAttribute("href"),"https://www.patreon.com/c/aguacatec/membership");
    assert.equal(await patreon.getAttribute("target"),"_blank");
    assert.equal(await patreon.evaluate(node=>getComputedStyle(node).backgroundColor),"rgb(0, 0, 0)");
    for (const width of [1280,390]) {
      await settingsPage.setViewportSize({width,height:844});
      const actions = await settingsView.locator(".community-action").evaluateAll(nodes=>nodes.map(node=>{
        const rect=node.getBoundingClientRect(),icon=node.querySelector("svg, input").getBoundingClientRect();
        return {width:rect.width,iconWidth:icon.width,iconHeight:icon.height};
      }));
      assert.equal(actions.length,3);
      assert.ok(actions.every(action=>action.width===actions[0].width && action.iconWidth===16 && action.iconHeight===16));
      const exportLayout=await settingsView.locator('#export-catalog').evaluate(button=>{
        const a=button.getBoundingClientRect(),b=button.previousElementSibling.getBoundingClientRect();
        return {buttonLeft:a.left,paragraphRight:b.right,buttonTop:a.top,paragraphBottom:b.bottom};
      });
      assert.ok(width>540 ? exportLayout.buttonLeft>=exportLayout.paragraphRight : exportLayout.buttonTop>=exportLayout.paragraphBottom);
      await settingsPage.screenshot({path:`test-results/community-${width}.png`,fullPage:true});
    }
    assert.equal(await settingsView.locator('#community-sharing, #community-connection, #community-authorization').count(),0);
    assert.equal(await settingsPage.evaluate(()=>window.calls.some(call=>call.type==='improved_shopping_list_dev/community/status'||call.type==='improved_shopping_list_dev/community/sharing')),false);
    const catalogDownload=settingsPage.waitForEvent('download');
    await settingsView.getByRole('button',{name:'Exportar mi catálogo',exact:true}).click();
    const exportedCatalog=await catalogDownload;
    assert.equal(exportedCatalog.suggestedFilename(),'improved-shopping-list-catalog.json');
    const exportedData=JSON.parse(await fs.readFile(await exportedCatalog.path(),'utf8'));
    assert.deepEqual(exportedData.products[0].barcodes,['8410199023094']);
    await settingsPage.evaluate(()=>window.failCatalogExport=true);
    await settingsView.getByRole('button',{name:'Exportar mi catálogo',exact:true}).click();
    await settingsView.locator('#catalog-export-error').waitFor();
    assert.equal(await settingsView.getByRole('button',{name:'Exportar mi catálogo',exact:true}).isEnabled(),true);
    await settingsPage.evaluate(()=>window.failCatalogExport=false);
    assert.equal(await settingsPage.evaluate(()=>window.calls.some(call=>call.type==='improved_shopping_list_dev/community/export')),false);
    await settingsView.getByRole("button",{name:"General",exact:true}).click();
    const configured = settingsView.locator("#configured-lists article");
    assert.equal(await configured.count(), 3);
    assert.equal(await configured.filter({ hasText: "todo.bring" }).locator(".list-primary").getAttribute("aria-pressed"), "true");
    assert.equal(await configured.locator('.list-primary[aria-pressed="true"]').count(),1);
    const listActions=configured.filter({hasText:"todo.bring"}).locator('.actions button');
    assert.deepEqual(await listActions.locator('ha-icon').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('icon'))),['mdi:delete','mdi:star']);
    assert.deepEqual(await listActions.allTextContents(),['','']);
    assert.equal(await listActions.first().evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(211, 47, 47)');
    assert.equal(await listActions.last().evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(255, 202, 40)');
    await settingsView.getByRole("button", { name: "Quitar: Casa", exact: true }).click();
    await settingsView.getByRole("status").filter({ hasText: "Ajustes guardados" }).waitFor();
    assert.equal(await configured.count(), 2);
    assert.equal(await settingsPage.evaluate(() => window.listData['todo.local'].length), 1);
    await settingsPage.getByRole("button", { name: "Lista", exact: true }).click();
    await settingsPage.getByRole("button", { name: "Seleccionar lista", exact: true }).click();
    const configuredDialog = settingsPage.getByRole("dialog", { name: "Seleccionar lista", exact: true });
    assert.equal(await configuredDialog.locator(".list-option").count(), 2);
    assert.equal(await configuredDialog.getByRole("button", { name: "Casa", exact: true }).count(), 0);
    await configuredDialog.getByRole("button", { name: "Cerrar", exact: true }).click();
    await settingsPage.getByRole("button", { name: "Ajustes", exact: true }).click();
    await settingsView.getByLabel("Entidad todo", { exact: true }).selectOption("todo.local");
    await settingsView.getByRole("button", { name: "Añadir lista", exact: true }).click();
    await configured.filter({ hasText: "todo.local" }).waitFor();
    await settingsView.getByRole("button", { name: "Hacer principal: Casa", exact: true }).click();
    await configured.filter({ hasText: "todo.local" }).locator('.list-primary[aria-pressed="true"]').waitFor();
    assert.equal(await configured.locator('.list-primary[aria-pressed="true"]').count(),1);
    assert.equal(await configured.filter({hasText:"todo.local"}).locator('.list-primary').getAttribute('aria-pressed'),'true');
    assert.equal(await configured.filter({hasText:"todo.bring"}).locator('.list-primary').getAttribute('aria-pressed'),'false');
    await settingsPage.screenshot({ path: "test-results/settings-desktop.png", fullPage: true });
    await settingsPage.getByRole("button", { name: "Lista", exact: true }).click();
    await settingsPage.locator("#pending").getByText("Detergente", { exact: true }).waitFor();
    await settingsPage.reload();
    await settingsPage.locator("#pending").getByText("Detergente", { exact: true }).waitFor();
    await settingsPage.getByRole("button", { name: "Ajustes", exact: true }).click();
    await settingsPage.evaluate(() => { window.failSettings = true; });
    await settingsView.getByRole("button", { name: "Quitar: Casa", exact: true }).click();
    await settingsView.getByRole("alert").filter({ hasText: "No se han podido guardar" }).waitFor();
    assert.equal(await configured.count(), 3);
    await settingsPage.evaluate(() => { window.failSettings = false; });
    await settingsView.getByRole("button", { name: "Quitar: Casa", exact: true }).click();
    await configured.filter({ hasText: "todo.bring" }).locator('.list-primary[aria-pressed="true"]').waitFor();
    await settingsView.getByRole("button", { name: "Quitar: Compra · Bring!", exact: true }).click();
    await settingsView.getByRole("button", { name: "Quitar: Solo lectura", exact: true }).click();
    await settingsView.getByText("No hay listas añadidas. Añade una entidad todo para empezar.", { exact: true }).waitFor();
    await settingsPage.reload();
    assert.equal(await settingsPage.locator("#product-input").isDisabled(), true);
    await settingsPage.getByRole("button", { name: "Ajustes", exact: true }).click();
    assert.equal(await configured.count(), 0);
    await settingsPage.evaluate(() => {
      const panel = window.testPanel;
      panel.hass = {...panel._hass, states:{...panel._hass.states, 'todo.custom_provider':{entity_id:'todo.custom_provider',state:'0',attributes:{friendly_name:'Otra integración',supported_features:5}}}};
      window.listData['todo.custom_provider']=[];
    });
    await settingsView.getByLabel("Entidad todo", { exact: true }).selectOption("todo.custom_provider");
    await settingsView.getByRole("button", { name: "Añadir lista", exact: true }).click();
    await configured.filter({ hasText: "todo.custom_provider" }).locator('.list-primary[aria-pressed="true"]').waitFor();
    // A settings snapshot from another session updates the selected provider immediately.
    await settingsPage.evaluate(() => { window.listSettings={entities:['todo.bring','todo.custom_provider'],primary_entity:'todo.bring'};window.emitSettings(); });
    await configured.filter({ hasText: "todo.bring" }).locator('.list-primary[aria-pressed="true"]').waitFor();
    await settingsPage.setViewportSize({ width: 390, height: 844 });
    await settingsPage.screenshot({ path: "test-results/settings-mobile.png", fullPage: true });
    assert.equal(await settingsPage.locator("main").evaluate(node => node.scrollWidth > innerWidth), false);
    await settingsView.getByRole("button", { name: "General", exact: true }).click();
    assert.equal(await settingsView.getByLabel("Color inicial del degradado", { exact: true }).inputValue(), "#ee524f");
    assert.equal(await settingsView.getByLabel("Color final del degradado", { exact: true }).inputValue(), "#b52a27");
    assert.equal(await settingsView.getByLabel("Color inicial de Comprados", { exact:true }).inputValue(), "#4faba2");
    assert.equal(await settingsView.getByLabel("Color final de Comprados", { exact:true }).inputValue(), "#26857c");
    await settingsView.getByLabel("Color inicial del degradado", { exact: true }).evaluate(input => { input.value="#ffe082";input.dispatchEvent(new Event("input",{bubbles:true})); });
    await settingsView.getByLabel("Color final del degradado", { exact: true }).evaluate(input => { input.value="#ffb300";input.dispatchEvent(new Event("input",{bubbles:true})); });
    await settingsView.getByLabel("Color inicial de Comprados", { exact:true }).evaluate(input => { input.value="#80cbc4";input.dispatchEvent(new Event("input",{bubbles:true})); });
    await settingsView.getByLabel("Color final de Comprados", { exact:true }).evaluate(input => { input.value="#26a69a";input.dispatchEvent(new Event("input",{bubbles:true})); });
    assert.equal(await settingsView.getByLabel('Color inicial de Stock',{exact:true}).inputValue(),'#f59a23');
    await settingsView.getByLabel('Color inicial de Stock',{exact:true}).evaluate(input=>{input.value='#ffcc80';input.dispatchEvent(new Event('input',{bubbles:true}));});
    await settingsView.getByLabel('Color final de Stock',{exact:true}).evaluate(input=>{input.value='#ef6c00';input.dispatchEvent(new Event('input',{bubbles:true}));});
    assert.equal(await settingsView.locator('#stock-appearance-preview').evaluate(node=>getComputedStyle(node).backgroundImage),'linear-gradient(rgb(255, 204, 128), rgb(239, 108, 0))');
    assert.equal(await settingsView.locator('#recipe-appearance-preview, #recipe-gradient-start, #recipe-gradient-end').count(),0);
    assert.equal(await settingsView.getByRole('button',{name:'Personalización',exact:true}).count(),0);
    await settingsView.getByLabel("Productos por fila (ordenador)", { exact: true }).selectOption("4");
    await settingsView.getByLabel("Productos por fila (móvil)", { exact: true }).selectOption("2");
    assert.equal(await settingsView.locator("#appearance-preview").evaluate(node => getComputedStyle(node).color), "rgb(0, 0, 0)");
    assert.equal(await settingsView.locator("#completed-appearance-preview").evaluate(node => getComputedStyle(node).backgroundImage), "linear-gradient(rgb(128, 203, 196), rgb(38, 166, 154))");
    await settingsPage.evaluate(() => { window.failSettings=true; });
    await settingsView.getByRole("button", { name: "Guardar personalización", exact: true }).click();
    await settingsView.getByRole("alert").filter({ hasText:"No se ha podido guardar la personalización" }).waitFor();
    assert.equal(await settingsView.getByLabel("Productos por fila (ordenador)", { exact: true }).inputValue(), "4");
    assert.equal(await settingsView.getByLabel("Color inicial del degradado", { exact: true }).inputValue(), "#ffe082");
    await settingsPage.evaluate(() => { window.failSettings=false; });
    await settingsView.getByRole("button", { name: "Guardar personalización", exact: true }).click();
    await settingsView.getByRole("status").filter({ hasText: "Personalización guardada" }).waitFor();
    assert.equal(await settingsPage.evaluate(()=>window.listSettings.appearance.stock_gradient_start),'#ffcc80');
    assert.equal(await settingsPage.evaluate(()=>window.testPanel.style.getPropertyValue('--isl-dev-stock-gradient-end')),'#ef6c00');
    for(const width of [390,1280]) {
      await settingsPage.setViewportSize({width,height:960});
      const positions=await settingsView.evaluate(node=>{
        const bounds=id=>{const box=node.shadowRoot.querySelector(id).getBoundingClientRect();return {x:box.x,y:box.y,width:box.width};};
        return {stock:bounds('#stock-appearance-preview'),pending:bounds('#appearance-preview'),completed:bounds('#completed-appearance-preview'),start:bounds('#stock-gradient-start'),pendingStart:bounds('#gradient-start'),completedStart:bounds('#completed-gradient-start')};
      });
      assert.equal(positions.pending.y,positions.completed.y);assert.equal(positions.completed.y,positions.stock.y);
      assert.ok(positions.pending.x<positions.completed.x&&positions.completed.x<positions.stock.x);
      assert.equal(positions.start.y,positions.pendingStart.y);assert.equal(positions.start.y,positions.completedStart.y);
    }
    await settingsPage.setViewportSize({width:390,height:844});
    await settingsPage.screenshot({ path: "test-results/personalization-mobile.png", fullPage: true });
    await settingsPage.getByRole("button", { name: "Lista", exact: true }).click();
    assert.equal(await settingsPage.locator("#pending").evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length), 2);
    await settingsPage.getByRole("button", { name:"Catálogo", exact:true }).click();
    const settingsCatalog = settingsPage.locator("isl-dev-catalog");
    assert.equal(await settingsCatalog.locator("#catalog-grid").evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length), 2);
    await settingsCatalog.getByRole("button", { name:"Categorías", exact:true }).click();
    assert.equal(await settingsCatalog.locator("#catalog-categories #category-grid").evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length), 2);
    await settingsCatalog.getByRole("button", { name:"Productos", exact:true }).click();
    await settingsPage.getByRole("button", { name:"Lista", exact:true }).click();
    const customizedCard = settingsPage.locator("#pending .item").first();
    assert.equal(await customizedCard.evaluate(node => getComputedStyle(node).backgroundImage), "linear-gradient(rgb(255, 224, 130), rgb(255, 179, 0))");
    assert.equal(await customizedCard.evaluate(node => getComputedStyle(node).color), "rgb(0, 0, 0)");
    assert.equal(await settingsPage.locator("main").evaluate(node => node.scrollWidth > innerWidth), false);
    await settingsPage.screenshot({ path: "test-results/personalized-list-mobile.png", fullPage: true });
    await settingsPage.locator("#completed-summary").click();
    const customizedCompleted = settingsPage.getByRole("button", { name:"Volver a poner por comprar: Arroz", exact:true });
    assert.equal(await customizedCompleted.evaluate(node => getComputedStyle(node).backgroundImage), "linear-gradient(rgb(128, 203, 196), rgb(38, 166, 154))");
    assert.equal(await customizedCompleted.getByText("Por comprar", { exact:true }).count(), 0);
    await settingsPage.screenshot({ path:"test-results/completed-personalized-mobile.png",fullPage:true });
    await customizedCompleted.press("Space");
    await settingsPage.locator("#pending").getByText("Arroz", { exact:true }).waitFor();
    assert.equal((await settingsPage.evaluate(() => window.calls)).at(-1).item, "rice-1");
    assert.equal((await settingsPage.evaluate(() => window.calls)).at(-1).service, "update_item");
    await settingsPage.setViewportSize({ width:320,height:844 });
    await settingsPage.evaluate(async () => {
      window.listSettings.appearance.mobile_columns=4;window.emitSettings();
      await window.testPanel._hass.callWS({type:'improved_shopping_list_dev/catalog/category/save',category:{name:'Desayuno',icon:'mdi:food',color:'#64748b'}});
      await window.testPanel._hass.callWS({type:'improved_shopping_list_dev/catalog/save',product:{name:'Cacao',category:'Desayuno',tags:['a'.repeat(40)],brand:'Marca larga',format:'250 g',barcode:'',image_url:'/logo.png',icon:'',notes:'',price:null,currency:'EUR'}});
    });
    assert.equal(await settingsPage.locator("#pending").evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length), 4);
    assert.equal(await settingsPage.locator("#items-card").evaluate(node => node.scrollWidth > innerWidth), false);
    await settingsPage.getByRole("button", { name:"Catálogo", exact:true }).click();
    assert.equal(await settingsCatalog.locator("#catalog-grid").evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length), 4);
    assert.ok(await settingsCatalog.locator("#catalog-grid").evaluate(node => node.scrollWidth<=node.clientWidth+1));
    assert.ok(await settingsCatalog.locator("#catalog-grid .product").first().evaluate(card => {
      const bounds=card.getBoundingClientRect();
      return [...card.querySelectorAll('.image,.tag,.product-controls')].filter(child=>child.getClientRects().length>0).every(child=>{const rect=child.getBoundingClientRect();return rect.left>=bounds.left&&rect.right<=bounds.right;});
    }));
    await settingsPage.screenshot({path:"test-results/catalog-columns-mobile.png",fullPage:true});
    await settingsCatalog.getByRole("button", { name:"Categorías", exact:true }).click();
    assert.equal(await settingsCatalog.locator("#catalog-categories #category-grid").evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length), 2);
    assert.ok(await settingsCatalog.locator("#catalog-categories #category-grid").evaluate(node => node.scrollWidth<=node.clientWidth+1));
    await settingsPage.screenshot({path:"test-results/category-columns-mobile.png",fullPage:true});
    await settingsCatalog.getByRole("button", { name:"Productos", exact:true }).click();
    await settingsPage.getByRole("button", { name:"Lista", exact:true }).click();
    await settingsPage.setViewportSize({ width:1280,height:960 });
    assert.equal(await settingsPage.locator("#pending").evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length), 4);
    const listGradient = await settingsPage.locator("#pending .item").first().evaluate(node => getComputedStyle(node).backgroundImage);
    await settingsPage.getByRole("button", { name:"Catálogo", exact:true }).click();
    assert.equal(await settingsPage.locator("isl-dev-catalog #catalog-grid .product.in-list").first().evaluate(node => getComputedStyle(node).backgroundImage), listGradient);
    assert.equal(await settingsCatalog.locator("#catalog-grid").evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length), 4);
    await settingsCatalog.getByRole("button", { name:"Categorías", exact:true }).click();
    assert.equal(await settingsCatalog.locator("#catalog-categories #category-grid").evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length), 4);
    await settingsCatalog.getByRole("button", { name:"Productos", exact:true }).click();
    await settingsPage.getByRole("button", { name:"Lista", exact:true }).click();
    await settingsPage.reload();
    await settingsPage.locator("#pending").getByText("Cacao", { exact:true }).waitFor();
    assert.equal(await settingsPage.locator("#pending").evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length), 4);
    await settingsPage.getByRole("button", { name:"Ajustes", exact:true }).click();
    await settingsView.getByRole("button", { name:"General", exact:true }).click();
    assert.equal(await settingsView.getByLabel("Color inicial del degradado", { exact:true }).inputValue(), "#ffe082");
    assert.equal(await settingsView.getByLabel("Color inicial de Comprados", { exact:true }).inputValue(), "#80cbc4");
    assert.equal(await settingsView.getByLabel("Color final de Comprados", { exact:true }).inputValue(), "#26a69a");
    await settingsView.getByRole("button", { name:"Restablecer valores", exact:true }).click();
    assert.equal(await settingsView.getByLabel("Productos por fila (ordenador)", { exact:true }).inputValue(), "3");
    assert.equal(await settingsView.getByLabel("Color inicial de Comprados", { exact:true }).inputValue(), "#4faba2");
    assert.equal(await settingsView.getByLabel("Color final de Comprados", { exact:true }).inputValue(), "#26857c");
    await settingsView.getByRole("button", { name:"Guardar personalización", exact:true }).click();
    await settingsView.getByRole("status").filter({ hasText:"Personalización guardada" }).waitFor();
    await settingsPage.evaluate(() => { window.testPanel.hass={...window.testPanel._hass,user:{is_admin:false}}; });
    assert.equal(await settingsView.getByRole("button", { name:"Guardar personalización", exact:true }).isDisabled(), true);
    await settingsView.getByRole("button", { name:"General", exact:true }).click();
    assert.equal(await settingsView.getByRole("button", { name: "Añadir lista", exact: true }).isDisabled(), true);
    assert.equal(await settingsView.getByRole("button", { name: "Quitar: Compra · Bring!", exact: true }).isDisabled(), true);
    assert.equal(await settingsView.getByRole('button',{name:'Añadir pasarela',exact:true}).isDisabled(),true);
    await settingsPage.getByRole("button", { name:"Lista", exact:true }).click();
    await settingsPage.evaluate(() => {
      window.listData['todo.bring'].push({uid:'square-long',summary:'Producto con un nombre muy largo '.repeat(6),description:'Una descripción extensa '.repeat(20),status:'needs_action'});
      window.listData['todo.bring'].push({uid:'square-completed',summary:'Producto comprado de nombre largo',status:'completed'});
      window.listData['todo.bring'].push({uid:'square-completed-category',summary:'Cacao',status:'completed'});
      window.emit('todo.bring');
    });
    await settingsPage.locator("#completed-summary").click();
    for (const width of [1280,390,320]) {
      await settingsPage.setViewportSize({width,height:960});
      const sizes=[];
      for (let columns=1;columns<=(width>650?6:4);columns++) {
        await settingsPage.evaluate(({width,columns}) => {
          window.listSettings.appearance[width>650?'columns':'mobile_columns']=columns;window.emitSettings();
        },{width,columns});
        const metrics=await settingsPage.locator("#items-card .item").evaluateAll(cards => cards.map(card => {
          const bounds=card.getBoundingClientRect(),media=card.querySelector('.product-media').getBoundingClientRect(),name=card.querySelector('.summary').getBoundingClientRect();
          return {width:bounds.width,height:bounds.height,font:parseFloat(getComputedStyle(card.querySelector('.summary')).fontSize),mediaWidth:media.width,
            fits:media.top>=bounds.top&&media.bottom<=name.top+1&&name.bottom<=bounds.bottom&&name.left>=bounds.left&&name.right<=bounds.right};
        }));
        for (const card of metrics) {
          assert.ok(Math.abs(card.width-card.height)<1,`Square card at ${width}px / ${columns} columns: ${JSON.stringify(card)}`);
          assert.ok(card.fits,`Content fits at ${width}px / ${columns} columns: ${JSON.stringify(card)}`);
        }
        const badges = await settingsPage.locator("#items-card .category-badge:not([hidden])").evaluateAll(nodes => nodes.map(badge => {
          const bounds=badge.getBoundingClientRect(),icon=badge.querySelector("ha-icon").getBoundingClientRect(),style=getComputedStyle(badge);
          return {width:bounds.width,height:bounds.height,iconWidth:icon.width,iconHeight:icon.height,
            dx:Math.abs((bounds.left+bounds.right-icon.left-icon.right)/2),
            dy:Math.abs((bounds.top+bounds.bottom-icon.top-icon.bottom)/2),
            border:style.borderWidth,shadow:style.boxShadow,color:style.color};
        }));
        assert.ok(badges.length>=2,"Category badges exist on pending and purchased products");
        for (const badge of badges) {
          assert.ok(badge.width>0&&Math.abs(badge.width-badge.height)<.1,`Circular list badge at ${width}px / ${columns} columns: ${JSON.stringify(badge)}`);
          assert.ok(badge.iconWidth>0&&Math.abs(badge.iconWidth-badge.iconHeight)<.1&&badge.dx<.5&&badge.dy<.5);
          assert.equal(badge.border,"0px");
          assert.notEqual(badge.shadow,"none");
          assert.equal(badge.color,"rgb(255, 255, 255)");
        }
        sizes.push(metrics[0]);
        assert.ok(metrics[0].font>=12,"Product names remain readable in narrow cards");
        await settingsPage.getByRole("button",{name:"Catálogo",exact:true}).click();
        const catalogFont = await settingsCatalog.locator("#catalog-grid .title").first().evaluate(name=>parseFloat(getComputedStyle(name).fontSize));
        assert.ok(Math.abs(catalogFont-metrics[0].font)<.05,`Matching List/Catalog names at ${width}px / ${columns} columns: ${metrics[0].font} vs ${catalogFont}`);
        if (columns===(width>650?6:4)) await settingsPage.screenshot({path:`test-results/catalog-font-size-${width}.png`,fullPage:true});
        await settingsPage.getByRole("button",{name:"Lista",exact:true}).click();
      }
      assert.ok(sizes[0].font>sizes.at(-1).font);
      assert.ok(sizes[0].mediaWidth>sizes.at(-1).mediaWidth);
      await settingsPage.screenshot({path:`test-results/list-square-${width}.png`,fullPage:true});
    }
    await settingsContext.close();
    // Reader configuration and unknown-code association use the same product form.
    await checkPurchaseQuantities(browser,url,errors);
    await checkListQuantityControls(browser,url,errors);

    const gatewayContext=await browser.newContext({viewport:{width:390,height:844}});
    const gatewayPage=await gatewayContext.newPage();
    gatewayPage.on('pageerror',error=>errors.push(error.message));
    await gatewayPage.goto(url);
    await gatewayPage.getByRole('button',{name:'Ajustes',exact:true}).click();
    const gatewaySettings=gatewayPage.locator('isl-dev-settings');
    await gatewaySettings.locator('#gateway-entity').selectOption('todo.local');
    assert.equal(await gatewaySettings.locator('#gateway-target').inputValue(),'todo.bring');
    await gatewaySettings.locator('#gateway-remove').check();
    await gatewaySettings.getByRole('button',{name:'Añadir pasarela',exact:true}).click();
    const gatewayRow=gatewaySettings.locator('#configured-gateways article');
    await gatewayRow.waitFor();
    assert.equal(await gatewaySettings.locator('#configured-lists article').count(),2);
    assert.equal(await gatewaySettings.locator('#todo-entity option[value="todo.local"]').count(),0);
    assert.equal(await gatewayRow.getByRole('checkbox',{name:'Eliminar de la pasarela tras transferir',exact:true}).isChecked(),true);
    await gatewayRow.getByRole('checkbox',{name:'Eliminar de la pasarela tras transferir',exact:true}).uncheck();
    await gatewayPage.waitForFunction(()=>window.listSettings.gateway_lists[0].remove_after_transfer===false);
    await gatewaySettings.getByRole('button',{name:'Tiendas',exact:true}).click();
    assert.equal(await gatewaySettings.locator('#settings-gateways').isVisible(),false);
    await gatewayPage.reload();
    await gatewayPage.getByRole('button',{name:'Ajustes',exact:true}).click();
    await gatewayRow.waitFor();
    await gatewaySettings.locator('#configured-gateways').scrollIntoViewIfNeeded();
    await gatewayPage.screenshot({path:'test-results/gateway-lists-mobile.png'});
    assert.equal(await gatewaySettings.evaluate(node=>node.scrollWidth>innerWidth),false);
    await gatewayRow.getByRole('button',{name:'Quitar pasarela: Casa',exact:true}).click();
    await gatewayRow.waitFor({state:'hidden'});
    assert.equal(await gatewaySettings.locator('#todo-entity option[value="todo.local"]').count(),1);
    await gatewayPage.evaluate(()=>window.failSettings=true);
    await gatewaySettings.locator('#gateway-entity').selectOption('todo.local');
    await gatewaySettings.getByRole('button',{name:'Añadir pasarela',exact:true}).click();
    await gatewaySettings.locator('#settings-error').filter({hasText:'No se pudo guardar la pasarela'}).waitFor();
    assert.equal(await gatewayRow.count(),0);
    await gatewayContext.close();

    // Only configured shopping lists count: gateways and other todo entities do not.
    const singleListContext=await browser.newContext({viewport:{width:390,height:844}});
    const singleListPage=await singleListContext.newPage();singleListPage.on('pageerror',error=>errors.push(error.message));
    await singleListPage.goto(url);
    await singleListPage.evaluate(()=>{
      window.listSettings.entities=['todo.bring'];window.listSettings.gateway_lists=[{entity_id:'todo.local',target_entity:'todo.bring',remove_after_transfer:true}];window.emitSettings();
    });
    assert.equal(await singleListPage.locator('#choose-list').isVisible(),false);
    await singleListPage.getByRole('button',{name:'Stock',exact:true}).click();
    assert.equal(await singleListPage.locator('#choose-list').isVisible(),false);
    await singleListPage.evaluate(()=>{window.listSettings.entities.push('todo.readonly');window.emitSettings();});
    await singleListPage.locator('#choose-list').waitFor();
    await singleListPage.getByRole('button',{name:'Seleccionar lista',exact:true}).click();
    assert.equal(await singleListPage.locator('#list-options .list-option').count(),2);
    await singleListPage.evaluate(()=>{window.listSettings.entities=['todo.bring'];window.emitSettings();});
    await singleListPage.locator('#list-dialog').waitFor({state:'hidden'});
    assert.equal(await singleListPage.locator('#choose-list').isVisible(),false);
    await singleListPage.getByRole('button',{name:'Lista',exact:true}).click();
    assert.equal(await singleListPage.locator('#choose-list').isVisible(),false);
    await singleListPage.evaluate(()=>{window.listSettings.entities.push('todo.readonly');window.emitSettings();});
    await singleListPage.locator('#choose-list').waitFor();
    await singleListContext.close();

    const listGroupsContext=await browser.newContext({viewport:{width:320,height:844}});
    const listGroupsPage=await listGroupsContext.newPage();listGroupsPage.on('pageerror',error=>errors.push(error.message));
    await listGroupsPage.goto(url);
    await listGroupsPage.evaluate(()=>{
      window.catalogCategories=[{id:'d',name:'Despensa',icon:'mdi:food',color:'#ff9800'},{id:'v',name:'Verduras',icon:'mdi:carrot',color:'#4caf50'},{id:'l',name:'Lácteos',icon:'mdi:bottle-soda',color:'#2196f3'}];
      window.catalogProducts=[{id:'c',name:'Cacao',category:'Despensa'},{id:'a',name:'Arroz',category:'Despensa'},{id:'z',name:'Zanahoria',category:'Verduras'},{id:'l',name:'Leche entera',category:'Lácteos'}].map(product=>({tags:[],barcodes:[],barcode:'',icon:'',image_url:'',nfc_tags:[],reader_actions:{},...product}));window.emitCatalog();
      window.listData['todo.bring']=[{uid:'z',summary:'Zanahoria',status:'needs_action'},{uid:'c',summary:'Cacao',status:'needs_action'},{uid:'l',summary:'Leche entera',status:'needs_action'},{uid:'u',summary:'Sin ficha',status:'needs_action'},{uid:'a',summary:'Arroz',status:'completed'}];window.emit('todo.bring');
      window.stockItems=[{id:'c',catalog_product_id:'c',name:'Cacao',quantity:10,refill_quantity:100,unit:'uds',revision:1},{id:'a',catalog_product_id:'a',name:'Arroz',quantity:90,refill_quantity:100,unit:'uds',revision:1},{id:'z',catalog_product_id:'z',name:'Zanahoria',quantity:20,refill_quantity:100,unit:'uds',revision:1},{id:'u',name:'Sin ficha',quantity:5,refill_quantity:100,unit:'uds',revision:1}];window.emitStock();
    });
    assert.deepEqual(await listGroupsPage.locator('#pending .summary').allTextContents(),['Cacao','Leche entera','Sin ficha','Zanahoria']);
    await listGroupsPage.getByRole('button',{name:'Agrupar por categorías',exact:true}).click();
    assert.deepEqual(await listGroupsPage.locator('#pending .product-group-heading').allTextContents(),['Despensa','Lácteos','Verduras','Sin categoría']);
    assert.equal(await listGroupsPage.locator('#pending .product-group-heading ha-icon').first().evaluate(node=>getComputedStyle(node).color),'rgb(255, 255, 255)');
    await listGroupsPage.locator('#completed-summary').click();
    assert.deepEqual(await listGroupsPage.locator('#completed .product-group-heading').allTextContents(),['Despensa']);
    await listGroupsPage.getByRole('button',{name:'Marcar como comprado: Cacao',exact:true}).click();
    await listGroupsPage.locator('#completed .summary').filter({hasText:'Cacao'}).waitFor({state:'attached'});
    assert.deepEqual(await listGroupsPage.locator('#completed .summary').allTextContents(),['Arroz','Cacao']);
    await listGroupsPage.getByRole('button',{name:'Cambiar a vista de filas',exact:true}).click();
    assert.equal(await listGroupsPage.locator('#pending .product-group > ul.rows').count(),3);
    assert.ok(await listGroupsPage.locator('#add-form').evaluate(node=>node.scrollWidth<=node.clientWidth+1));
    await listGroupsPage.screenshot({path:'test-results/list-category-groups-mobile.png',fullPage:true});
    await listGroupsPage.getByRole('button',{name:'Stock',exact:true}).click();
    await listGroupsPage.locator('#stock-items .summary').first().waitFor();
    assert.equal(await listGroupsPage.locator('#toggle-product-grouping').getAttribute('aria-pressed'),'false');
    assert.deepEqual(await listGroupsPage.locator('#stock-items .summary').allTextContents(),['Sin ficha','Cacao','Zanahoria','Arroz']);
    assert.equal(await listGroupsPage.locator('#toggle-product-grouping').isVisible(),false);
    const stockOrder=listGroupsPage.locator('#toggle-stock-sort');
    assert.equal(await stockOrder.getAttribute('data-mode'),'lowest');
    await stockOrder.click();
    assert.deepEqual(await listGroupsPage.locator('#stock-items .summary').allTextContents(),['Arroz','Cacao','Sin ficha','Zanahoria']);
    assert.equal(await stockOrder.getAttribute('aria-label'),'Agrupar por categorías');
    assert.equal(await stockOrder.locator('ha-icon').getAttribute('icon'),'mdi:label');
    await stockOrder.click();
    assert.deepEqual(await listGroupsPage.locator('#stock-items .product-group-heading').allTextContents(),['Despensa','Verduras','Sin categoría']);
    assert.deepEqual(await listGroupsPage.locator('#stock-items .summary').allTextContents(),['Arroz','Cacao','Zanahoria','Sin ficha']);
    assert.equal(await listGroupsPage.locator('#stock-items .product-group-heading ha-icon').first().evaluate(node=>getComputedStyle(node).color),'rgb(255, 255, 255)');
    assert.equal(await stockOrder.getAttribute('aria-label'),'Ordenar por menor stock');
    await listGroupsPage.getByRole('button',{name:'Cambiar a vista de filas',exact:true}).click();
    assert.equal(await listGroupsPage.locator('#stock-items .product-group > ul.rows').count(),3);
    assert.ok(await listGroupsPage.locator('#stock-heading').evaluate(node=>node.scrollWidth<=node.clientWidth+1));
    await listGroupsPage.screenshot({path:'test-results/stock-category-groups-mobile.png',fullPage:true});
    await stockOrder.click();
    assert.deepEqual(await listGroupsPage.locator('#stock-items .summary').allTextContents(),['Sin ficha','Cacao','Zanahoria','Arroz']);
    assert.equal(await listGroupsPage.locator('#stock-items .product-group').count(),0);
    await stockOrder.click();await stockOrder.click();
    await listGroupsPage.reload();await listGroupsPage.getByRole('button',{name:'Stock',exact:true}).click();
    await listGroupsPage.locator('#stock-items .product-group').nth(2).waitFor();
    assert.equal(await stockOrder.getAttribute('data-mode'),'categories');
    assert.deepEqual(await listGroupsPage.locator('#stock-items .summary').allTextContents(),['Arroz','Cacao','Zanahoria','Sin ficha']);
    await listGroupsPage.setViewportSize({width:1280,height:900});
    await listGroupsPage.screenshot({path:'test-results/stock-category-groups-desktop.png',fullPage:true});
    await listGroupsPage.getByRole('button',{name:'Lista',exact:true}).click();
    assert.equal(await listGroupsPage.locator('#toggle-product-grouping').getAttribute('aria-pressed'),'true');
    await listGroupsPage.getByRole('button',{name:'Mostrar todos los productos',exact:true}).click();
    assert.equal(await listGroupsPage.locator('#pending .product-group').count(),0);
    assert.deepEqual(await listGroupsPage.locator('#pending .summary').allTextContents(),['Cacao','Leche entera']);
    await listGroupsContext.close();


    await checkReaderEditor(browser,url,errors);
    // Nutrition is code-specific, optional, lazy, and stale responses cannot cross product forms.
    const nutriContext = await browser.newContext({viewport:{width:390,height:844}});
    await nutriContext.route('https://static.openfoodfacts.org/**',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><rect width="120" height="60" fill="green"/></svg>'}));
    const nutriPage = await nutriContext.newPage();
    nutriPage.on('pageerror',error=>errors.push(error.message));
    await nutriPage.goto(url);
    await nutriPage.getByRole('button',{name:'Catálogo',exact:true}).click();
    const nutriCatalog=nutriPage.locator('isl-dev-catalog');
    const nutriForm=nutriCatalog.locator('#product-form');
    await nutriCatalog.getByRole('button',{name:'Nuevo producto',exact:true}).click();
    assert.equal(await nutriPage.evaluate(()=>window.nutriCalls?.length??0),0);
    await nutriPage.evaluate(()=>{window.nutriFixture={'8410109115543':{grade:'a',version:'2023',checked_at:1800000000},'3017620422003':{grade:'d',checked_at:1800000000}};});
    await nutriForm.getByRole('button',{name:'Reposición',exact:true}).click();
  await nutriForm.locator('#product-automation details').evaluateAll(blocks=>blocks.forEach(block=>block.open=true));
    for(const code of ['8410109115543','08410109115543','3017620422003','https://private.test/qr','3017620422004'])await captureProductCode(nutriPage,nutriForm,'barcode',code);
    await captureProductCode(nutriPage,nutriForm,'nfc','AA:BB:CC:DD');
    await nutriForm.getByRole('button',{name:'Alternativas',exact:true}).click();
    await nutriPage.waitForFunction(()=>document.querySelector('improved-shopping-list-dev-panel').shadowRoot.querySelector('isl-dev-catalog')._commercialReferences.some(ref=>ref.nutriscore?.grade==='d'));
    assert.equal(await nutriForm.locator('.option-nutriscore').count(),0);
    assert.equal(await nutriForm.locator('#product-nutriscore').count(),0);
    assert.deepEqual(await nutriPage.evaluate(()=>window.nutriCalls),['8410109115543','3017620422003']);
    await nutriForm.getByRole('button',{name:'Características',exact:true}).click();
    await nutriForm.getByRole('button',{name:'Alternativas',exact:true}).click();
    assert.equal(await nutriPage.evaluate(()=>window.nutriCalls.length),2);
    await nutriPage.evaluate(()=>{window.listSettings.stores={carrefour:{enabled:true}};window.emitSettings();});
    await nutriForm.getByRole('button',{name:'Reposición',exact:true}).click();
  await nutriForm.locator('#product-automation details').evaluateAll(blocks=>blocks.forEach(block=>block.open=true));
    await captureProductCode(nutriPage,nutriForm,'barcode','8431876279146');
    await nutriForm.getByRole('button',{name:'Alternativas',exact:true}).click();
    assert.equal(await nutriForm.locator('#product-store-prices').count(),0);
    assert.equal(await nutriForm.locator('#store-price-results').count(),0);
    await nutriForm.locator('..').getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await nutriCatalog.getByRole('button',{name:'Nuevo producto',exact:true}).click();
    await nutriForm.getByRole('button',{name:'Reposición',exact:true}).click();
  await nutriForm.locator('#product-automation details').evaluateAll(blocks=>blocks.forEach(block=>block.open=true));
    await captureProductCode(nutriPage,nutriForm,'barcode','3017620422003');
    await nutriPage.evaluate(()=>{window.delayNutriCode='3017620422003';});
    await nutriForm.getByRole('button',{name:'Alternativas',exact:true}).click();
    await nutriPage.waitForFunction(()=>typeof window.releaseNutri==='function');
    await nutriForm.locator('..').getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await nutriCatalog.getByRole('button',{name:'Nuevo producto',exact:true}).click();
    await nutriPage.evaluate(()=>window.releaseNutri());
    await nutriForm.getByRole('button',{name:'Alternativas',exact:true}).click();
    assert.equal(await nutriForm.locator('.option-nutriscore').count(),0);
    await nutriForm.getByRole('button',{name:'Reposición',exact:true}).click();
  await nutriForm.locator('#product-automation details').evaluateAll(blocks=>blocks.forEach(block=>block.open=true));
    const captureGroup=nutriForm.locator('#product-barcode-codes');
    await nutriPage.evaluate(()=>{window.failCapture=true;});
    await captureGroup.getByRole('button',{name:'Escanear',exact:true}).click();
    await captureGroup.getByRole('status').filter({hasText:'Lector ocupado'}).waitFor();
    await nutriPage.evaluate(()=>{window.failCapture=false;});
    await captureGroup.getByRole('button',{name:'Escanear',exact:true}).click();
    await nutriPage.evaluate(()=>{for(const callback of window.captureListeners.values())callback({status:'expired'});});
    await captureGroup.getByRole('status').filter({hasText:'Captura finalizada'}).waitFor();
    assert.equal(await nutriPage.evaluate(()=>window.captureListeners.size),0);
    await captureGroup.getByRole('button',{name:'Escanear',exact:true}).click();
    await nutriForm.locator('..').getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await nutriPage.waitForFunction(()=>window.captureListeners.size===0);
    await nutriContext.close();
    await checkStockEditor(browser,url,errors);
    // Numeric order compares percentages across units and modes, and is the initial default.
    const stockSortContext=await browser.newContext({viewport:{width:390,height:844}});
    await stockSortContext.addInitScript(()=>{
      if(!localStorage.getItem('stock-fixture'))localStorage.setItem('stock-fixture',JSON.stringify([
        {id:'sort-rice',name:'Arroz',quantity:1,refill_quantity:4,mode:'usage',unit:'kg',revision:1},
        {id:'sort-cacao',name:'Cacao',quantity:20,refill_quantity:250,mode:'perishable',unit:'g',revision:1},
        {id:'sort-cans',name:'Botes',quantity:50,refill_quantity:100,mode:'manual',unit:'uds',revision:1}
      ]));
    });
    const stockSortPage=await stockSortContext.newPage();
    stockSortPage.on('pageerror',error=>errors.push(error.message));
    await stockSortPage.goto(url);await stockSortPage.getByRole('button',{name:'Stock',exact:true}).click();
    const stockNames=stockSortPage.locator('#stock-items .summary');
    await stockNames.first().waitFor();
    assert.deepEqual(await stockNames.allTextContents(),['Cacao','Arroz','Botes']); // 8 %, 25 %, 50 %.
    await stockSortPage.getByRole('button',{name:'Ordenar alfabéticamente',exact:true}).click();
    assert.deepEqual(await stockNames.allTextContents(),['Arroz','Botes','Cacao']);
    await stockSortPage.reload();await stockSortPage.getByRole('button',{name:'Stock',exact:true}).click();
    await stockNames.first().waitFor();
    assert.deepEqual(await stockNames.allTextContents(),['Arroz','Botes','Cacao']);
    await stockSortPage.getByRole('button',{name:'Agrupar por categorías',exact:true}).click();
    await stockSortPage.getByRole('button',{name:'Ordenar por menor stock',exact:true}).click();
    assert.deepEqual(await stockNames.allTextContents(),['Cacao','Arroz','Botes']);
    await stockSortPage.reload();await stockSortPage.getByRole('button',{name:'Stock',exact:true}).click();
    await stockNames.first().waitFor();
    assert.deepEqual(await stockNames.allTextContents(),['Cacao','Arroz','Botes']);
    await stockSortContext.close();
    // Local PDF upload is a preview first; confirmed receipts survive reload and have a detail view.
    const purchaseContext=await browser.newContext({viewport:{width:390,height:844}});
    const purchasePage=await purchaseContext.newPage();purchasePage.on('pageerror',error=>errors.push(error.message));
    await purchasePage.route('**/local/receipt-seitan.svg',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="15" fill="green"/></svg>'}));
    await purchasePage.goto(url);await purchasePage.getByRole('button',{name:'Stock',exact:true}).click();
    await purchasePage.getByRole('button',{name:'Analítica',exact:true}).click();await purchasePage.getByRole('tab',{name:'Compras',exact:true}).click();
    const purchases=purchasePage.locator('isl-dev-purchases');
    await purchases.getByText('Todavía no has subido ningún ticket.',{exact:true}).waitFor();
    assert.equal(await purchasePage.locator('#list-controls').isVisible(),false);
    assert.equal(await purchasePage.getByRole('button',{name:'Subir ticket',exact:true}).isVisible(),true);
    assert.equal(await purchasePage.locator('#analytics-heading #upload-ticket').count(),0);
    const chartUpload=purchases.locator('.purchase-filters').getByRole('button',{name:'Subir ticket',exact:true});
    assert.equal(await purchases.locator('#spending-chart #upload-ticket').count(),0);
    for(const width of [1280,390,320]){
      await purchasePage.setViewportSize({width,height:844});
      assert.ok(await chartUpload.evaluate(button=>{
        const upload=button.getBoundingClientRect(),filters=button.closest('.purchase-filters'),store=filters.querySelector('#filter-shop').getBoundingClientRect(),person=filters.querySelector('#filter-person').getBoundingClientRect(),bounds=filters.getBoundingClientRect();
        return store.right<=person.left&&person.right<=upload.left&&[store,person].every(rect=>Math.abs((rect.top+rect.bottom-upload.top-upload.bottom)/2)<1)&&upload.right<=bounds.right&&filters.scrollWidth<=filters.clientWidth+1;
      }),'Upload is to the right of the store and user filters on the same row at '+width+'px');
    }
    await purchasePage.setViewportSize({width:390,height:844});

    assert.equal(await purchasePage.getByRole('button',{name:'Añadir producto al stock',exact:true}).isVisible(),false);
    assert.equal(await purchasePage.getByRole('button',{name:'Seleccionar lista',exact:true}).isVisible(),false);
    const ticketFile={name:'ticket.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-fixture')};
    const chooseTicket=purchasePage.waitForEvent('filechooser');await chartUpload.click();await (await chooseTicket).setFiles(ticketFile);
    const review=purchases.getByRole('dialog',{name:'Revisar ticket',exact:true});await review.waitFor();
    assert.equal(await review.locator('#step-help').textContent(),'Vincula los productos detectados en el ticket con los de tu catálogo. Si no existen, puedes crear un producto nuevo o simplemente ignorarlos.');
    assert.equal(await purchasePage.evaluate(()=>window.receiptHistory.length),0);
    assert.equal(await review.locator('.review-line').count(),3);
    await review.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    assert.equal(await purchasePage.evaluate(()=>window.receiptHistory.length),0);
    await purchases.locator('#ticket-file').setInputFiles(ticketFile);await review.waitFor();
    assert.equal(await review.locator('#step-title').isVisible(),false);
    assert.equal(await review.locator('#review-steps [aria-current=step]').evaluate(button=>getComputedStyle(button).backgroundColor),'rgb(33, 150, 243)');
    assert.deepEqual(await review.locator('.review-line').evaluateAll(rows=>rows.map(row=>row.dataset.lineId)),['1','2','0']);
    assert.equal(await review.locator('#linked-products-group').evaluate(group=>group.open),false);
    assert.equal(await review.locator('#links-only').evaluate(button=>getComputedStyle(button).backgroundColor),'rgb(38, 112, 82)');
    assert.equal(await review.locator('#confirm-ticket').evaluate(button=>getComputedStyle(button).backgroundColor),'rgb(33, 150, 243)');
    const cerealLine=review.locator('[data-line-id="1"]');
    assert.equal(await review.locator('#step-help').textContent(),'Vincula los productos detectados en el ticket con los de tu catálogo. Si no existen, puedes crear un producto nuevo o simplemente ignorarlos.');
    assert.equal(await cerealLine.locator('input,.original').count(),0);
    assert.equal(await cerealLine.locator('.link').evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(33, 150, 243)');
    assert.equal(await cerealLine.locator('.create').evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(38, 112, 82)');
    await cerealLine.getByRole('button',{name:'Vincular producto para FLAUTIN CEREALES',exact:true}).click();
    const association=purchases.locator('#association-dialog');
    assert.equal(await association.getByRole('option',{name:'Seitán',exact:true}).count(),1);
    await purchasePage.screenshot({path:'test-results/receipt-link-dialog-mobile.png',fullPage:true});
    await association.getByLabel('Producto del catálogo',{exact:true}).fill('Seitán');
    await association.getByRole('button',{name:'Vincular',exact:true}).click();
    await association.waitFor({state:'hidden'});
    assert.equal(await cerealLine.locator('.linked-name').textContent(),'→ Seitán');
    // A suggested catalog match must not supply the name when creating a new product.
    await review.locator('#linked-products-group > summary').click();
    const suggestedLine=review.locator('[data-line-id="0"]');
    const ticketProductName=await suggestedLine.locator('.association-name strong').textContent();
    assert.notEqual(ticketProductName,'Seitán');
    await suggestedLine.locator('.create').click();
    const suggestedProduct=purchasePage.locator('isl-dev-catalog').getByRole('dialog',{name:'Nuevo producto',exact:true});
    assert.equal(await suggestedProduct.getByLabel('Nombre del producto',{exact:true}).inputValue(),ticketProductName);
    await suggestedProduct.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await purchasePage.waitForFunction(()=>!window.testPanel.shadowRoot.querySelector('isl-dev-purchases')._busy);
    await cerealLine.getByRole('button',{name:'Crear producto para FLAUTIN CEREALES',exact:true}).click();
    const receiptProduct=purchasePage.locator('isl-dev-catalog').getByRole('dialog',{name:'Nuevo producto',exact:true});
    assert.equal(await receiptProduct.getByLabel('Nombre del producto',{exact:true}).inputValue(),'FLAUTIN CEREALES');
    assert.equal(await receiptProduct.getByRole('button',{name:'Alternativas',exact:true}).getAttribute('aria-pressed'),'true');
    await receiptProduct.getByRole('button',{name:'Características',exact:true}).click();
    await receiptProduct.getByLabel('Nombre del producto',{exact:true}).fill('Flautines');
    await receiptProduct.getByRole('button',{name:'Guardar producto',exact:true}).click();
    await receiptProduct.waitFor({state:'hidden'});
    // Closing the catalog dialog precedes the receipt's asynchronous options refresh.
    await purchasePage.waitForFunction(()=>window.testPanel.shadowRoot.querySelector('isl-dev-purchases')
      ?.shadowRoot.querySelector('[data-line-id="1"] .linked-name')?.textContent==='→ Flautines');
    assert.equal(await cerealLine.locator('.linked-name').textContent(),'→ Flautines');
    assert.equal(await review.locator('.ignore').count(),0);
    assert.equal(await review.locator('#linked-products-group').evaluate(group=>group.open),true);
    const linkedReceiptLine=review.locator('[data-line-id="0"]');
    await linkedReceiptLine.locator('.association-image img').waitFor();
    assert.equal(await linkedReceiptLine.locator('.association-image img').getAttribute('src'),new URL('/local/receipt-seitan.svg',url).href);
    assert.ok(await linkedReceiptLine.evaluate(row=>row.querySelector('.association-image').getBoundingClientRect().right<=row.querySelector('.association-name').getBoundingClientRect().left));
    assert.equal(await review.locator('[data-line-id="2"] .association-image').count(),0);

    await cerealLine.getByRole('button',{name:'Vincular producto para FLAUTIN CEREALES',exact:true}).click();
    await association.getByLabel('Producto del catálogo',{exact:true}).fill('flautines');
    await association.getByRole('button',{name:'Vincular',exact:true}).click();
    await association.waitFor({state:'hidden'});
    assert.equal(await cerealLine.locator('.linked-name').textContent(),'→ Flautines');
    for(const width of [320,1280]){await purchasePage.setViewportSize({width,height:844});assert.ok(await review.evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth+1));assert.ok(await cerealLine.evaluate(row=>{const actions=row.querySelector('.association-buttons').getBoundingClientRect(),name=row.querySelector('.association-name').getBoundingClientRect();return (name.right<=actions.left||name.bottom<=actions.top)&&actions.right<=row.getBoundingClientRect().right&&row.scrollWidth<=row.clientWidth+1;}));}
    await purchasePage.screenshot({path:'test-results/receipt-link-lines-desktop.png',fullPage:true});
    await purchasePage.setViewportSize({width:390,height:844});
    await purchasePage.screenshot({path:'test-results/receipt-link-lines-mobile.png',fullPage:true});
    await review.getByRole('button',{name:'Guardar vinculaciones y cerrar',exact:true}).click();
    await review.waitFor({state:'hidden'});
    assert.equal(await purchasePage.evaluate(()=>window.receiptHistory.length),0);
    assert.equal(await purchasePage.evaluate(()=>window.stockItems.length),0);
    assert.equal(await purchasePage.evaluate(()=>window.receiptLinks.filter(line=>line.product_id).length),2);
    await purchases.locator('#ticket-file').setInputFiles(ticketFile);await review.waitFor();
    assert.equal(await cerealLine.locator('.linked-name').textContent(),'→ Flautines');
    // Complete this receipt before testing its history detail; unlinked lines reopen review.
    await review.getByRole('button',{name:'Descartar línea ANACARDO CRUDO 200',exact:true}).click();
    await review.getByRole('button',{name:'Continuar',exact:true}).click();
    await review.locator('#stock-only').waitFor();
    assert.equal(await review.locator('#step-title').isVisible(),false);
    assert.equal(await review.locator('#step-help').textContent(),'Revisa las cantidades que se añadirán a Stock. Los productos vinculados están seleccionados; desmarca los que no quieras reponer.');
    assert.equal(await review.getByRole('button',{name:'Volver a vinculación',exact:true}).isVisible(),true);
    assert.equal(await review.locator('#unregistered-stock-group').evaluate(group=>group.open),false);
    assert.deepEqual(await review.locator('.review-line').evaluateAll(rows=>rows.map(row=>row.dataset.lineId)),['0','1']);
    assert.equal(await review.locator('[data-line-id="0"] .stock-select').getAttribute('aria-pressed'),'true');
    await review.locator('#unregistered-stock-group > summary').click();
    assert.equal(await cerealLine.locator('.stock-select').getAttribute('aria-pressed'),'true');
    assert.equal(await cerealLine.locator('input[type=checkbox],.original').count(),0);
    assert.equal(await cerealLine.textContent().then(text=>text.includes('€')),false);
    assert.equal(await review.locator('#stock-only').evaluate(button=>getComputedStyle(button).backgroundColor),'rgb(38, 112, 82)');
    assert.equal(await review.locator('#confirm-ticket').evaluate(button=>getComputedStyle(button).backgroundColor),'rgb(33, 150, 243)');
    await cerealLine.click({position:{x:8,y:8}});
    assert.equal(await cerealLine.locator('.stock-select').getAttribute('aria-pressed'),'false');
    await cerealLine.click({position:{x:8,y:8}});
    assert.equal(await cerealLine.locator('.stock-select').getAttribute('aria-pressed'),'true');
    assert.equal(await cerealLine.evaluate(row=>getComputedStyle(row).borderColor),'rgb(255, 152, 0)');
    assert.equal(await review.locator('[data-line-id="0"] .association-image img').getAttribute('src'),new URL('/local/receipt-seitan.svg',url).href);
    for(const width of [320,390,1280]){
      await purchasePage.setViewportSize({width,height:844});
      assert.equal(await review.locator('#review-lines').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),2);
      assert.ok(await review.locator('.stock-line-main').evaluateAll(rows=>rows.every(row=>row.scrollWidth<=row.clientWidth+1)));
      assert.ok(await review.locator('.stock-line-main').evaluateAll(rows=>rows.every(row=>{const name=row.querySelector('.stock-line-name').getBoundingClientRect(),fields=row.querySelector('.stock-quantity').getBoundingClientRect(),quantity=row.querySelector('.stock-quantity input').getBoundingClientRect(),unit=row.querySelector('.stock-quantity').lastElementChild.getBoundingClientRect();return name.right<=fields.left&&Math.abs((name.top+name.bottom-fields.top-fields.bottom)/2)<1&&quantity.right<=unit.left&&Math.abs((quantity.top+quantity.bottom-unit.top-unit.bottom)/2)<1;})));
      assert.ok(await review.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
    await purchasePage.setViewportSize({width:390,height:844});
    await review.getByRole('button',{name:'Volver a vinculación',exact:true}).click();
    assert.equal(await review.locator('#linked-products-group').evaluate(group=>group.open),false);
    await review.getByRole('button',{name:'Continuar',exact:true}).click();
    assert.equal(await cerealLine.locator('.stock-select').getAttribute('aria-pressed'),'true');
    assert.equal(await review.locator('#unregistered-stock-group').evaluate(group=>group.open),true);
    assert.equal(await review.getByRole('button',{name:'1. Vinculación',exact:true}).evaluate(button=>getComputedStyle(button).backgroundColor),'rgb(38, 112, 82)');
    assert.equal(await review.getByRole('button',{name:'2. Stock',exact:true}).getAttribute('aria-current'),'step');
    assert.equal(await review.getByRole('button',{name:'3. Precios',exact:true}).isDisabled(),true);
    const defaultRefill=review.locator('[data-line-id="0"] input[type="number"]');
    assert.equal(await defaultRefill.inputValue(),'250');
    await defaultRefill.evaluate(input=>{input.value='250';input.dispatchEvent(new Event('input',{bubbles:true}));});
    await review.getByRole('button',{name:'1. Vinculación',exact:true}).click();
    assert.equal(await review.locator('#links-only').isVisible(),true);
    assert.equal(await review.getByRole('button',{name:'1. Vinculación',exact:true}).getAttribute('aria-current'),'step');
    await review.getByRole('button',{name:'Continuar',exact:true}).click();
    assert.equal(await cerealLine.getByLabel('Cantidad para FLAUTIN CEREALES',{exact:true}).inputValue(),'2');
    assert.equal(await cerealLine.locator('.stock-select').getAttribute('aria-pressed'),'true');
    assert.equal(await cerealLine.getByLabel('Cantidad para FLAUTIN CEREALES',{exact:true}).inputValue(),'2');
    await purchasePage.screenshot({path:'test-results/receipt-wizard-stock-mobile.png',fullPage:true});
    assert.ok(await review.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await review.getByRole('button',{name:'Continuar',exact:true}).click();
    assert.equal(await review.locator('#step-title').isVisible(),false);
    assert.equal(await review.locator('#step-help').textContent(),'Selecciona los productos cuyo precio quieres actualizar en el catálogo, para esta tienda. El contenido corresponde a un envase de ese EAN; si es un pack, indica el contenido total del pack.');
    assert.equal(await review.locator('[data-line-id="2"]').count(),0);
    assert.equal(await review.locator('[data-line-id="0"] .price-product-name strong').textContent(),'Seitán');
    assert.equal(await review.locator('[data-line-id="0"] .association-image img').getAttribute('src'),new URL('/local/receipt-seitan.svg',url).href);
    assert.equal(await review.locator('.select-all-prices input[type=checkbox]').count(),1);
    assert.equal(await review.locator('.reference-content-controls').count(),2);
    assert.match(await review.locator('[data-line-id="0"] .price-value').textContent(),/2,65.*3,80/);
    assert.equal(await review.locator('[data-line-id="0"] .price-value del').count(),1);
    await purchases.evaluate(panel=>{panel._draft.products.find(p=>p.id==='cacao').price=2.65;panel._renderStep();});
    assert.equal(await review.locator('[data-line-id="0"] .price-value del').count(),0);
    await purchases.evaluate(panel=>{panel._draft.products.find(p=>p.id==='cacao').price=3.80;panel._renderStep();});
    assert.equal(await cerealLine.locator('.price-value del').count(),0);
    assert.ok(await review.locator('.select-all-prices').evaluate(el=>Math.abs(el.getBoundingClientRect().right-el.parentElement.getBoundingClientRect().right)<1));
    const priceToggle=review.getByRole('button',{name:'Guardar precio de Seitán',exact:true});
    await priceToggle.click();assert.equal(await priceToggle.getAttribute('aria-pressed'),'false');
    await review.getByLabel('Seleccionar todos los precios',{exact:true}).check();
    assert.equal(await priceToggle.getAttribute('aria-pressed'),'true');
    const selectedPriceColor=await review.locator('[data-line-id="0"]').evaluate(el=>getComputedStyle(el).backgroundColor);
    await priceToggle.click();assert.equal(await priceToggle.getAttribute('aria-pressed'),'false');
    assert.notEqual(await review.locator('[data-line-id="0"]').evaluate(el=>getComputedStyle(el).backgroundColor),selectedPriceColor);
    for(const width of [320,390,1280]){await purchasePage.setViewportSize({width,height:844});assert.equal(await review.locator('#review-lines').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),2);assert.ok(await review.evaluate(el=>el.scrollWidth<=el.clientWidth+1));}
    await purchasePage.setViewportSize({width:390,height:844});
    assert.equal(await review.locator('#review-steps [data-completed=true]').count(),2);
    await review.getByRole('button',{name:'2. Stock',exact:true}).focus();
    await review.getByRole('button',{name:'2. Stock',exact:true}).press('Enter');
    assert.equal(await review.locator('#stock-only').isVisible(),true);
    await review.getByRole('button',{name:'Continuar',exact:true}).click();
    assert.equal(await review.getByRole('button',{name:'Guardar precio de Seitán',exact:true}).getAttribute('aria-pressed'),'false');
    await purchasePage.screenshot({path:'test-results/receipt-wizard-prices-mobile.png',fullPage:true});
    assert.equal(await review.locator('#review-result').isVisible(),false);
    assert.equal(await review.getByRole('button',{name:'Revisar precios',exact:true}).isVisible(),true);
    await review.getByRole('button',{name:'Continuar',exact:true}).click();
    assert.equal(await review.locator('#review-result').isVisible(),true);
    assert.equal(await review.locator('#review-lines').isVisible(),false);
    assert.equal(await review.locator('#review-steps [data-completed=true]').count(),3);
    assert.equal(await purchasePage.evaluate(()=>window.receiptHistory.length),0);
    await review.getByRole('button',{name:'3. Precios',exact:true}).click();
    assert.equal(await review.getByRole('button',{name:'Guardar precio de Seitán',exact:true}).getAttribute('aria-pressed'),'false');
    await review.getByRole('button',{name:'Continuar',exact:true}).click();
    for(const width of [320,390,1280]){await purchasePage.setViewportSize({width,height:844});assert.ok(await review.evaluate(el=>el.scrollWidth<=el.clientWidth+1));}
    await purchasePage.setViewportSize({width:390,height:844});
    await purchasePage.screenshot({path:'test-results/receipt-wizard-summary-mobile.png',fullPage:true});
    await purchasePage.evaluate(()=>{window.failReceipt=true;});
    await review.getByRole('button',{name:'Confirmar compra',exact:true}).click();
    await review.getByText('No se ha podido guardar el ticket.',{exact:true}).waitFor();
    assert.equal(await purchasePage.evaluate(()=>window.receiptHistory.length),0);
    await purchasePage.evaluate(()=>{window.failReceipt=false;});
    await review.getByRole('button',{name:'Confirmar compra',exact:true}).click();
    await review.waitFor({state:'hidden'});await purchases.locator('#history .ticket-open').click();
    const confirmed=await purchasePage.evaluate(()=>window.lastReceiptConfirmation);
    assert.equal(confirmed.lines[0].save_price,false);assert.equal(confirmed.lines[1].save_price,true);
    assert.equal(confirmed.lines[1].quantity,2);assert.equal(confirmed.lines[1].unit,'uds');
    assert.equal(await purchasePage.evaluate(()=>window.stockItems.find(item=>item.name==='Flautines').quantity),2);
    assert.deepEqual(errors,[]);
    assert.equal(await purchases.locator('#purchase-detail').isVisible(),true);
    await purchases.getByText('Seitán: 250 g repuestos',{exact:true}).waitFor();
    assert.ok(await purchases.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await purchasePage.screenshot({path:'test-results/purchase-history-mobile.png',fullPage:true});
    await purchases.locator('#ticket-file').setInputFiles(ticketFile);
    await purchases.getByText('Este ticket ya se ha importado.',{exact:true}).waitFor();
    await purchasePage.reload();await purchasePage.getByRole('button',{name:'Stock',exact:true}).click();
    await purchasePage.getByRole('button',{name:'Analítica',exact:true}).click();await purchasePage.getByRole('tab',{name:'Compras',exact:true}).click();
    await purchases.locator('#history .ticket-open').waitFor();
    await purchasePage.getByRole('button',{name:'Stock',exact:true}).click();
    assert.equal(await purchasePage.locator('#list-controls').isVisible(),false);
    assert.equal(await purchasePage.getByRole('button',{name:'Subir ticket',exact:true}).isVisible(),false);
    assert.equal(await purchasePage.getByRole('button',{name:'Añadir producto al stock',exact:true}).isVisible(),true);
    await purchasePage.getByRole('button',{name:'Lista',exact:true}).click();
    assert.equal(await purchasePage.locator('#product-input').isVisible(),true);
    assert.equal(await purchasePage.getByRole('button',{name:'Seleccionar lista',exact:true}).isVisible(),true);
    await purchaseContext.close();
    // Finishing at Stock records one purchase and replenishes without saving prices.
    const stockOnlyContext=await browser.newContext({viewport:{width:390,height:844}});
    const stockOnlyPage=await stockOnlyContext.newPage();stockOnlyPage.on('pageerror',error=>errors.push(error.message));
    await stockOnlyPage.goto(url);await stockOnlyPage.getByRole('button',{name:'Stock',exact:true}).click();
    await stockOnlyPage.getByRole('button',{name:'Analítica',exact:true}).click();await stockOnlyPage.getByRole('tab',{name:'Compras',exact:true}).click();
    const stockOnlyPurchases=stockOnlyPage.locator('isl-dev-purchases');
    await stockOnlyPurchases.locator('#ticket-file').setInputFiles(ticketFile);
    const stockOnlyReview=stockOnlyPurchases.getByRole('dialog',{name:'Revisar ticket',exact:true});await stockOnlyReview.waitFor();
    await stockOnlyReview.getByRole('button',{name:'Continuar',exact:true}).click();
    assert.equal(await stockOnlyReview.locator('#unregistered-stock-group').count(),0);
    await stockOnlyPage.evaluate(()=>{window.failReceipt=true;});
    await stockOnlyReview.getByRole('button',{name:'Revisar reposición',exact:true}).click();await stockOnlyReview.getByRole('button',{name:'Confirmar compra',exact:true}).click();
    await stockOnlyReview.locator('#review-error').filter({hasText:'No se ha podido guardar el ticket.'}).waitFor();
    assert.equal(await stockOnlyPage.evaluate(()=>window.receiptHistory.length),0);
    await stockOnlyPage.evaluate(()=>{window.failReceipt=false;});
    await stockOnlyReview.getByRole('button',{name:'Confirmar compra',exact:true}).click();
    await stockOnlyReview.waitFor({state:'hidden'});
    assert.equal(await stockOnlyPage.evaluate(()=>window.lastReceiptConfirmation.update_prices),false);
    assert.equal(await stockOnlyPage.evaluate(()=>window.lastReceiptConfirmation.lines.some(line=>line.save_price)),false);
    assert.equal(await stockOnlyPage.evaluate(()=>window.stockItems.find(item=>item.catalog_product_id==='cacao').quantity),250);
    assert.equal(await stockOnlyPage.evaluate(()=>window.receiptHistory.length),1);
    await stockOnlyContext.close();

    // Purchase history uses a ticket button for details and stacks monthly spend by store.
    await checkStockFullReference(browser,url,errors);
    await checkMobileTicketAssociation(browser,url,errors);
    await checkAnalyticsDashboard(browser,url,errors);
    await checkSpendingChart(browser,url,errors);

    // Store bindings persist without barcodes; all product-price UI reads use cache.
    const linksContext=await browser.newContext({viewport:{width:390,height:844}});
    const linksPage=await linksContext.newPage();
    linksPage.on('pageerror',error=>errors.push(error.message));
    await linksPage.goto(url);
    await linksPage.getByRole('button',{name:'Catálogo',exact:true}).click();
    const linksCatalog=linksPage.locator('isl-dev-catalog');
    await linksCatalog.getByRole('button',{name:'Nuevo producto',exact:true}).click();
    const linksForm=linksCatalog.locator('#product-form');
    await linksForm.getByLabel('Nombre del producto',{exact:true}).fill('Arroz vinculado');
    await linksForm.getByRole('button',{name:'Alternativas',exact:true}).click();
    await linksForm.getByLabel('URL del producto',{exact:true}).fill('https://tienda.mercadona.es/product/69938/arroz');
    await linksForm.getByLabel('URL del producto',{exact:true}).press('Enter');
    await linksForm.getByLabel('URL del producto',{exact:true}).fill('https://www.compraonline.alcampo.es/products/arroz/24097');
    await linksForm.getByLabel('URL del producto',{exact:true}).press('Enter');
    assert.equal(await linksPage.evaluate(()=>window.catalogProducts.length),0);
    assert.equal(await linksForm.getByLabel('URL de Mercadona',{exact:true}).inputValue(),'https://tienda.mercadona.es/product/69938/arroz');
    assert.equal(await linksForm.locator('.product-option[open]').count(),0);
    await openStoreOption(linksForm.locator('.product-option').first());
    assert.equal(await linksForm.locator('.store-reference').count(),2);
    assert.equal(await linksForm.locator('.store-reference img').count(),2);
    assert.equal(await linksForm.locator('#product-store-links .reference-content-controls').count(),2);
    assert.equal(await linksForm.getByRole('button',{name:'Desvincular referencia',exact:true}).evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(211, 47, 47)');
    assert.ok(await linksForm.locator('.product-option[open] .commercial-reference-title').evaluate(row=>{
      const [input,remove]=[...row.children].map(node=>node.getBoundingClientRect());
      return input.right<=remove.left && Math.abs((input.top+input.height/2)-(remove.top+remove.height/2))<1;
    }));
    await linksPage.screenshot({path:'test-results/store-links-mobile.png',fullPage:true});
    assert.ok(await linksCatalog.locator('dialog[open]').evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth+1));
    await linksForm.getByRole('button',{name:'Guardar producto',exact:true}).click();
    assert.equal(await linksPage.evaluate(()=>window.catalogProducts[0].barcode),'');
    assert.equal(await linksPage.evaluate(()=>window.catalogProducts[0].store_links.mercadona),'https://tienda.mercadona.es/product/69938/arroz');
    await editCatalogProduct(linksCatalog,'Editar Arroz vinculado');
    await linksForm.getByRole('button',{name:'Alternativas',exact:true}).click();
    assert.match(await linksForm.getByLabel('URL de Alcampo',{exact:true}).inputValue(),/24097$/);
    await openStoreOption(linksForm.locator('.product-option[data-store="mercadona"]'));
    linksPage.once('dialog',dialog=>dialog.accept());
    await linksForm.locator('.product-option[data-store="mercadona"]').getByRole('button',{name:'Desvincular referencia',exact:true}).click();
    await linksForm.getByRole('button',{name:'Guardar producto',exact:true}).click();
    assert.equal(await linksPage.evaluate(()=>window.catalogProducts[0].store_links.mercadona),undefined);
    await linksPage.getByRole('button',{name:'Ajustes',exact:true}).click();
    const linkedSettings=linksPage.locator('isl-dev-settings');
    await linkedSettings.getByRole('button',{name:'Tiendas',exact:true}).click();
    await linkedSettings.getByRole('button',{name:'Actualización de precios',exact:true}).click();
    const priceScheduleDialog=linkedSettings.getByRole('dialog',{name:'Actualización de precios',exact:true});
    await priceScheduleDialog.waitFor();
    assert.equal(await priceScheduleDialog.getByRole("button",{name:"Cancelar",exact:true}).count(),0);
    assert.ok(await priceScheduleDialog.locator('.price-config-row').evaluateAll(rows=>rows.every(row=>{
      const label=row.querySelector('label').getBoundingClientRect(),input=row.querySelector('input').getBoundingClientRect();
      return label.right<=input.left && input.top<label.bottom && label.top<input.bottom;
    })));
    await priceScheduleDialog.getByLabel('Frecuencia de actualización (días)',{exact:true}).fill('3');
    await linkedSettings.locator('#price-update-time').fill('02:30');
    await linkedSettings.getByRole('button',{name:'Guardar',exact:true}).click();
    await linksPage.waitForFunction(()=>window.listSettings.price_update_time==='02:30' && window.listSettings.price_update_days===3);
    await priceScheduleDialog.waitFor({state:'hidden'});
    await linkedSettings.getByRole('button',{name:'Actualización de precios',exact:true}).click();
    assert.equal(await linkedSettings.locator('#price-update-time').inputValue(),'02:30');
    assert.equal(await priceScheduleDialog.getByLabel('Frecuencia de actualización (días)',{exact:true}).inputValue(),'3');
    await priceScheduleDialog.getByRole('switch',{name:'Actualización automática de precios',exact:true}).uncheck();
    await priceScheduleDialog.getByRole('button',{name:'Guardar',exact:true}).click();
    await priceScheduleDialog.waitFor({state:'hidden'});
    assert.equal(await linkedSettings.getByRole('button',{name:'Actualizar ahora',exact:true}).isDisabled(),true);
    await linksPage.getByRole('button',{name:'Lista',exact:true}).click();
    await linksPage.locator('#pending-total').waitFor({state:'hidden'});
    await linksPage.getByRole('button',{name:'Ajustes',exact:true}).click();
    await linkedSettings.getByRole('button',{name:'Actualización de precios',exact:true}).click();
    await priceScheduleDialog.getByRole('switch',{name:'Actualización automática de precios',exact:true}).check();
    await priceScheduleDialog.getByRole('button',{name:'Guardar',exact:true}).click();
    await priceScheduleDialog.waitFor({state:'hidden'});
    await linkedSettings.getByRole('button',{name:'Actualización de precios',exact:true}).click();
    await priceScheduleDialog.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await linkedSettings.getByLabel('Habilitar Alcampo',{exact:true}).check();
    await linkedSettings.getByRole('button',{name:'Ajustes de Alcampo',exact:true}).click();
    const alcampoDialog=linkedSettings.getByRole('dialog',{name:'Alcampo',exact:true});
    assert.equal(await alcampoDialog.getByRole('switch').count(),3);
    assert.equal(await alcampoDialog.getByRole('switch',{name:'Confirmar compras automáticamente',exact:true}).isChecked(),false);
    assert.equal(await alcampoDialog.getByRole('spinbutton').count(),1);
    await alcampoDialog.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    assert.equal(await linkedSettings.getByRole('button',{name:'Código postal de las tiendas',exact:true}).count(),0);
    await linksContext.close();
    // Clearing completed items uses the native provider action, with no effect on pending items.
    const clearContext = await browser.newContext({viewport:{width:320,height:844}});
    const clearPage = await clearContext.newPage();
    clearPage.on("pageerror", error => errors.push(error.message));
    await clearPage.goto(url);
    const clearButton = clearPage.getByRole("button",{name:"Limpiar productos",exact:true});
    await clearButton.waitFor();
    assert.equal(await clearButton.isDisabled(),true);
    await clearPage.evaluate(()=>{
      const panel=window.testPanel;
      panel.hass={...panel._hass,states:{...panel._hass.states,'todo.bring':{...panel._hass.states['todo.bring'],attributes:{...panel._hass.states['todo.bring'].attributes,supported_features:7}}}};
    });
    assert.ok(await clearButton.evaluate(button=>{
      const row=button.closest('summary').getBoundingClientRect();const rect=button.getBoundingClientRect();
      return Math.abs(row.right-rect.right)<1 && rect.right<=innerWidth && rect.width>0;
    }));
    await clearPage.evaluate(()=>{window.fail=true;});
    await clearButton.click();
    await clearPage.getByRole('alert').filter({hasText:'Proveedor sin conexión'}).waitFor();
    assert.equal(await clearPage.evaluate(()=>window.listData['todo.bring'].filter(item=>item.status==='completed').length),1);
    assert.equal(await clearPage.locator('#completed-details').evaluate(node=>node.open),false);
    await clearPage.evaluate(()=>{window.fail=false;window.delayClear=true;});
    await clearButton.click();
    await clearPage.waitForFunction(()=>typeof window.releaseClear==='function');
    assert.equal(await clearButton.isDisabled(),true);
    await clearPage.evaluate(()=>window.releaseClear());
    await clearPage.locator('#completed-details').waitFor({state:'hidden'});
    assert.equal(await clearPage.locator('#pending > li').count(),2);
    assert.equal(await clearPage.evaluate(()=>window.listData['todo.local'].length),1);
    assert.equal(await clearPage.evaluate(()=>window.calls.filter(call=>call.service==='remove_completed_items').length),1);
    await clearContext.close();
    // Automatic picker: up to six suggestions, no search field or pagination.
    const iconContext = await browser.newContext({viewport:{width:1280,height:960}});
    const iconPage = await iconContext.newPage();
    iconPage.on("pageerror", error => errors.push(error.message));
    await iconPage.route("https://api.iconify.design/**", route => route.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#267052" d="M4 4h16v16H4z"/></svg>'}));
    await iconPage.goto(url);
    await iconPage.getByRole("button",{name:"Catálogo",exact:true}).click();
    const iconCatalog = iconPage.locator("isl-dev-catalog");
    const iconForm = iconCatalog.getByRole("dialog",{name:"Nuevo producto",exact:true});
    const picker = iconCatalog.locator("isl-dev-icon-picker");
    const pickerDialog = picker;
    await iconCatalog.getByRole("button",{name:"Nuevo producto",exact:true}).click();
    await iconForm.getByLabel("Nombre del producto",{exact:true}).fill("Leche");
    await pickerDialog.getByRole("button",{name:"Elegir Milk 1 (Fluent Emoji Flat)",exact:true}).waitFor();
    assert.equal(await picker.getByRole("button",{name:"Buscar icono",exact:true}).count(),0);
    assert.equal(await picker.locator("dialog").count(),0);
    assert.deepEqual(await picker.locator("button.option").allTextContents(),["","","","","",""]);
    assert.equal(await pickerDialog.locator(".option").count(),6);
    assert.equal(await pickerDialog.locator("button.option").count(),6);
    assert.equal(await pickerDialog.getByLabel("Buscar iconos",{exact:true}).count(),0);
    assert.equal(await pickerDialog.locator('#more-icons').count(),0);
    assert.equal(await pickerDialog.getByText('Las sugerencias se actualizan con el nombre del producto.',{exact:false}).count(),0);
    await pickerDialog.getByRole('button',{name:'Elegir Milk 6 (Fluent Emoji Flat)',exact:true}).waitFor();
    assert.equal(await iconPage.evaluate(()=>window.iconCalls.length),1);
    // Product-name changes drive suggestions and stale responses cannot replace them.
    await iconForm.getByLabel('Nombre del producto',{exact:true}).fill('slow');
    await iconPage.waitForFunction(()=>typeof window.releaseIconSearch==='function');
    await iconForm.getByLabel('Nombre del producto',{exact:true}).fill('Leche');
    await pickerDialog.getByRole('button',{name:'Elegir Milk 1 (Fluent Emoji Flat)',exact:true}).waitFor();
    await iconPage.evaluate(()=>window.releaseIconSearch());
    assert.equal(await pickerDialog.getByRole('button',{name:'Elegir slow 1 (Fluent Emoji Flat)',exact:true}).count(),0);
    assert.equal(await iconPage.evaluate(()=>window.catalogProducts.length),0);
    await iconPage.evaluate(()=>{window.failIconSearch=true;});
    await iconForm.getByLabel('Nombre del producto',{exact:true}).fill('Pan');
    await pickerDialog.getByRole('status').filter({hasText:'Iconify sin conexión'}).waitFor();
    await iconPage.evaluate(()=>{window.failIconSearch=false;});
    await iconForm.getByLabel('Nombre del producto',{exact:true}).fill('zzzz');
    await pickerDialog.getByRole('status').filter({hasText:'No se han encontrado iconos. Puedes indicar una URL Imagen/Icono.'}).waitFor();
    assert.equal(await pickerDialog.locator('button.option').count(),0);
    await iconForm.getByLabel('Nombre del producto',{exact:true}).fill('few');
    await pickerDialog.getByRole('button',{name:'Elegir few 1 (Fluent Emoji Flat)',exact:true}).waitFor();
    assert.equal(await pickerDialog.locator('button.option').count(),3);
    await iconForm.getByLabel('Nombre del producto',{exact:true}).fill('Leche');
    await pickerDialog.getByRole('button',{name:'Elegir Milk 1 (Fluent Emoji Flat)',exact:true}).waitFor();
    await iconPage.evaluate(()=>{window.failIconImport=true;});
    await pickerDialog.getByRole("button",{name:"Elegir Milk 1 (Fluent Emoji Flat)",exact:true}).click();
    await pickerDialog.getByRole("status").filter({hasText:"No se ha podido guardar"}).waitFor();
    assert.equal(await iconForm.getByLabel("URL Imagen/Icono",{exact:true}).inputValue(),"");
    await iconPage.evaluate(()=>{window.failIconImport=false;});
    await iconPage.screenshot({path:"test-results/icon-picker-desktop.png",fullPage:true});
    await iconPage.setViewportSize({width:320,height:844});
    assert.equal(await pickerDialog.evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth),true);
    await iconPage.screenshot({path:"test-results/icon-picker-mobile.png",fullPage:true});
    assert.equal(await pickerDialog.evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth),true);
    await pickerDialog.getByRole("button",{name:"Elegir Milk 1 (Fluent Emoji Flat)",exact:true}).click();
    await picker.getByRole("link",{name:"Tabler Icons",exact:true}).waitFor();
    assert.equal(await picker.locator("button.option").count(),6);
    assert.equal(await iconForm.getByLabel("URL Imagen/Icono",{exact:true}).inputValue(),"/improved_shopping_list_dev_icons/fixture.svg");
    await picker.getByRole("link",{name:"Tabler Icons",exact:true}).waitFor();
    assert.equal(await iconPage.evaluate(()=>window.catalogProducts.length),0);
    await iconForm.getByRole("button",{name:"Guardar producto",exact:true}).click();
    await iconCatalog.getByRole("heading",{name:"Leche",exact:true}).waitFor();
    const savedIconProduct = await iconPage.evaluate(()=>structuredClone(window.catalogProducts[0]));
    assert.equal(savedIconProduct.name,"Leche");
    assert.equal(savedIconProduct.name_en,"Milk");
    assert.equal(savedIconProduct.image_url,"/improved_shopping_list_dev_icons/fixture.svg");
    await iconCatalog.locator(".product img").evaluate(image=>image.decode());
    // The chosen file and its attribution survive a panel reload without accessing the provider.
    await iconPage.reload();
    await iconPage.getByRole("button",{name:"Catálogo",exact:true}).click();
    await editCatalogProduct(iconCatalog,"Editar Leche");
    const editIconForm = iconCatalog.getByRole("dialog",{name:"Editar producto",exact:true});
    await picker.getByRole("link",{name:"Tabler Icons",exact:true}).waitFor();
    assert.equal(await editIconForm.getByLabel("URL Imagen/Icono",{exact:true}).inputValue(),savedIconProduct.image_url);
    await pickerDialog.getByRole("button",{name:"Elegir Milk 1 (Fluent Emoji Flat)",exact:true}).waitFor();
    assert.equal(await iconPage.evaluate(()=>window.iconCalls?.length??0),1);
    // Cancel a download, open a different draft, then resolve the old request: it must not change the draft.
    await pickerDialog.getByRole("button",{name:"Elegir Milk 1 (Fluent Emoji Flat)",exact:true}).waitFor();
    assert.equal(await pickerDialog.getByLabel("Buscar iconos",{exact:true}).count(),0);
    // Editing the displayed name must not reuse an English term for a different product.
    await editIconForm.getByLabel("Nombre del producto",{exact:true}).fill("Pan");
    await pickerDialog.getByRole("button",{name:"Elegir Bread 1 (Fluent Emoji Flat)",exact:true}).waitFor();
    await editIconForm.getByLabel("Nombre del producto",{exact:true}).fill("Leche");
    await pickerDialog.getByRole("button",{name:"Elegir Milk 1 (Fluent Emoji Flat)",exact:true}).waitFor();
    await iconPage.evaluate(()=>{window.delayIconImport=true;});
    await pickerDialog.getByRole("button",{name:"Elegir Milk 1 (Fluent Emoji Flat)",exact:true}).click();
    await iconPage.waitForFunction(()=>typeof window.releaseIconImport==='function');
    assert.equal(await editIconForm.getByRole("button",{name:"Guardar producto",exact:true}).isDisabled(),true);
    await editIconForm.getByRole("button",{name:"Cerrar ventana",exact:true}).click();
    await iconCatalog.getByRole("button",{name:"Nuevo producto",exact:true}).click();
    await iconForm.getByLabel("Nombre del producto",{exact:true}).fill("Pan");
    await iconPage.evaluate(()=>window.releaseIconImport());
    assert.equal(await iconForm.getByLabel("URL Imagen/Icono",{exact:true}).inputValue(),"");
    assert.equal(await iconForm.getByLabel("Nombre del producto",{exact:true}).inputValue(),"Pan");
    await iconForm.getByRole("button",{name:"Cerrar ventana",exact:true}).click();
    // Clicking the tile adds to the provider; deleting through the editor preserves the list.
    await iconCatalog.locator("#catalog-grid .product .add-product").click({position:{x:8,y:8}});
    await iconPage.waitForFunction(()=>window.listData['todo.bring'].some(item=>item.summary==='Leche'&&item.status==='needs_action'));
    const providerCallsBeforeDelete = await iconPage.evaluate(()=>window.calls.length);
    assert.equal(await iconCatalog.getByRole("button",{name:"Eliminar Leche",exact:true}).count(),0);
    await editCatalogProduct(iconCatalog,"Editar Leche");
    const productEditor = iconCatalog.locator('#product-form');
    assert.equal(await productEditor.getByRole("button",{name:"Cancelar",exact:true}).count(),0);
    assert.ok(await productEditor.locator(".product-actions").evaluate(node=>{
      const remove=node.querySelector("#delete-product").getBoundingClientRect(),save=node.querySelector("#save-product").getBoundingClientRect();
      return remove.right<=save.left&&Math.abs(remove.top-save.top)<1;
    }));
    await productEditor.getByRole("button",{name:"Eliminar producto",exact:true}).click();
    const deleteProductDialog = iconCatalog.getByRole("dialog",{name:"Eliminar producto",exact:true});
    await deleteProductDialog.getByRole("button",{name:"Cancelar",exact:true}).click();
    assert.equal(await productEditor.isVisible(),true);
    assert.equal(await iconPage.evaluate(()=>window.catalogProducts.length),1);
    await productEditor.getByRole("button",{name:"Eliminar producto",exact:true}).click();
    await iconPage.evaluate(()=>{window.failDeleteProduct=true;});
    await deleteProductDialog.getByRole("button",{name:"Eliminar producto",exact:true}).click();
    await deleteProductDialog.getByRole("alert").filter({hasText:"No se ha podido eliminar"}).waitFor();
    assert.equal(await iconPage.evaluate(()=>window.catalogProducts.length),1);
    await iconPage.evaluate(()=>{window.failDeleteProduct=false;});
    await deleteProductDialog.getByRole("button",{name:"Eliminar producto",exact:true}).click();
    await deleteProductDialog.waitFor({state:"hidden"});
    await productEditor.waitFor({state:'hidden'});
    assert.equal(await iconCatalog.locator("#catalog-status").isVisible(),false);
    assert.equal(await iconPage.evaluate(()=>window.catalogProducts.length),0);
    assert.equal(await iconPage.evaluate(()=>window.calls.length),providerCallsBeforeDelete);
    assert.equal(await iconPage.evaluate(()=>window.listData['todo.bring'].some(item=>item.summary==='Leche')),true);
    await iconPage.reload();
    await iconPage.getByRole("button",{name:"Catálogo",exact:true}).click();
    await iconCatalog.getByText("Tu catálogo empieza aquí.",{exact:false}).waitFor();
    await iconContext.close();
    // Older products without name_en translate on first search and retain the result.
    const oldIconContext=await browser.newContext({viewport:{width:1280,height:960}});
    const oldIconPage=await oldIconContext.newPage();
    oldIconPage.on('pageerror',error=>errors.push(error.message));
    await oldIconPage.route('https://api.iconify.design/**',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#f9a825" d="M2 2h20v20H2z"/></svg>'}));
    await oldIconPage.goto(url);
    await oldIconPage.getByRole('button',{name:'Catálogo',exact:true}).click();
    const oldCatalog=oldIconPage.locator('isl-dev-catalog');
    await oldCatalog.getByRole('button',{name:'Nuevo producto',exact:true}).click();
    await oldCatalog.locator('#product-form').getByLabel('Nombre del producto',{exact:true}).fill('Arroz');
    await oldCatalog.locator('#product-form').getByRole('button',{name:'Guardar producto',exact:true}).click();
    await oldCatalog.getByRole('heading',{name:'Arroz',exact:true}).waitFor();
    assert.equal(await oldIconPage.evaluate(()=>window.catalogProducts[0].name_en),'');
    await editCatalogProduct(oldCatalog,'Editar Arroz');
    const oldPicker=oldCatalog.locator('isl-dev-icon-picker');
    await oldPicker.getByRole('button',{name:'Elegir Rice 1 (Fluent Emoji Flat)',exact:true}).waitFor();
    assert.equal(await oldPicker.getByLabel('Buscar iconos',{exact:true}).count(),0);
    assert.equal(await oldIconPage.evaluate(()=>window.catalogProducts[0].name_en),'Rice');
    assert.equal(await oldIconPage.evaluate(()=>window.iconCalls.at(-1).translate),true);
    await oldCatalog.locator('#product-form').locator('..').getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await oldIconPage.reload();
    await oldIconPage.getByRole('button',{name:'Catálogo',exact:true}).click();
    await editCatalogProduct(oldCatalog,'Editar Arroz');
    await oldPicker.getByRole('button',{name:'Elegir Rice 1 (Fluent Emoji Flat)',exact:true}).waitFor();
    assert.equal(await oldIconPage.evaluate(()=>window.iconCalls.at(-1).translate),false);
    // A hand-entered URL wins over an in-flight icon import, and persists on save/reload.
    const customImage='https://example.test/custom-icon.svg';
    await oldIconContext.route(customImage,route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#f9a825" d="M2 2h20v20H2z"/></svg>'}));
    await oldIconPage.evaluate(()=>{window.delayIconImport=true;});
    await oldPicker.getByRole('button',{name:'Elegir Rice 1 (Fluent Emoji Flat)',exact:true}).click();
    await oldIconPage.waitForFunction(()=>typeof window.releaseIconImport==='function');
    await oldCatalog.locator('#product-form').getByLabel('URL Imagen/Icono',{exact:true}).fill(customImage);
    await oldIconPage.evaluate(()=>window.releaseIconImport());
    assert.equal(await oldCatalog.locator('#product-form').getByLabel('URL Imagen/Icono',{exact:true}).inputValue(),customImage);
    assert.equal(await oldCatalog.getByRole('button',{name:'Guardar producto',exact:true}).isDisabled(),false);
    await oldCatalog.getByRole('button',{name:'Guardar producto',exact:true}).click();
    await oldCatalog.getByRole('heading',{name:'Arroz',exact:true}).waitFor();
    await oldIconPage.reload();
    await oldIconPage.getByRole('button',{name:'Catálogo',exact:true}).click();
    assert.equal(await oldIconPage.evaluate(()=>window.catalogProducts[0].image_url),customImage);
    await editCatalogProduct(oldCatalog,'Editar Arroz');
    assert.equal(await oldCatalog.locator('#product-form').getByLabel('URL Imagen/Icono',{exact:true}).inputValue(),customImage);
    await oldIconContext.close();
    // Correcting a list suggestion renames original UIDs, preserving status and avoiding catalog duplicates on retry.
    const renameContext=await browser.newContext({viewport:{width:1280,height:960}});
    const renamePage=await renameContext.newPage();
    renamePage.on("pageerror",error=>errors.push(error.message));
    await renamePage.goto(url);
    await renamePage.evaluate(()=>{
      window.listData['todo.bring']=[
        {uid:'seitan-1',summary:'Seitan',status:'needs_action',description:'Conservar descripción'},
        {uid:'seitan-2',summary:'SEITÁN',status:'completed'},
        {uid:'avocado',summary:'Aguacat',status:'needs_action'},
      ];
      window.listData['todo.local']=[{uid:'other-seitan',summary:'Seitan',status:'needs_action'}];
      window.emit('todo.bring');
    });
    await renamePage.getByRole("button",{name:"Catálogo",exact:true}).click();
    const renameCatalog=renamePage.locator("isl-dev-catalog");
    await renameCatalog.getByRole("button",{name:"Pendiente",exact:true}).click();
    await renameCatalog.locator("#list-suggestions-summary").click();
    const renameSuggestions=renameCatalog.locator("#list-suggestions");
    assert.deepEqual(await renameSuggestions.locator("h2").allTextContents(),["Aguacat","Seitan"]);
    await renameSuggestions.getByRole("button",{name:"Añadir al catálogo: Seitan",exact:true}).click();
    const renameForm=renameCatalog.locator("#product-form");
    await renameForm.getByLabel("Nombre del producto",{exact:true}).fill("Seitán");
    assert.equal(await renameForm.getByLabel("Icono del producto",{exact:true}).count(),0);
    await renamePage.evaluate(()=>{window.fail=true;});
    await renameForm.getByRole("button",{name:"Guardar producto",exact:true}).click();
    await renameForm.getByRole("alert").filter({hasText:"guardado en el catálogo, pero"}).waitFor();
    assert.equal(await renamePage.evaluate(()=>window.catalogProducts.length),1);
    assert.equal(await renamePage.evaluate(()=>window.listData['todo.bring'][0].summary),"Seitan");
    await renamePage.evaluate(()=>{window.fail=false;});
    await renameForm.getByRole("button",{name:"Guardar producto",exact:true}).click();
    await renameCatalog.locator('dialog[aria-labelledby="product-dialog-title"]').waitFor({state:"hidden"});
    assert.equal(await renameCatalog.locator("#catalog-status").isVisible(),false);
    assert.equal(await renamePage.evaluate(()=>window.catalogProducts.length),1);
    assert.deepEqual(await renamePage.evaluate(()=>window.listData['todo.bring'].slice(0,2)),[
      {uid:'seitan-1',summary:'Seitán',status:'needs_action',description:'Conservar descripción'},
      {uid:'seitan-2',summary:'Seitán',status:'completed'},
    ]);
    assert.equal(await renamePage.evaluate(()=>window.listData['todo.local'][0].summary),"Seitan");
    assert.deepEqual(await renameSuggestions.locator("h2").allTextContents(),["Aguacat"]);
    assert.equal(await renamePage.evaluate(()=>window.calls.every(call=>call.service==='update_item'&&call.rename==='Seitán'&&!('status' in call))),true);
    await renameSuggestions.getByRole("button",{name:"Añadir al catálogo: Aguacat",exact:true}).click();
    await renameForm.getByLabel("Nombre del producto",{exact:true}).fill("Aguacate");
    await renameForm.getByRole("button",{name:"Guardar producto",exact:true}).click();
    await renameCatalog.locator('dialog[aria-labelledby="product-dialog-title"]').waitFor({state:"hidden"});
    assert.equal(await renameCatalog.locator("#catalog-status").isVisible(),false);
    assert.equal(await renamePage.evaluate(()=>window.listData['todo.bring'].find(item=>item.uid==='avocado').summary),"Aguacate");
    assert.equal(await renameSuggestions.locator("h2").count(),0);
    // Later accent/case variants remain associated with the catalog and do not become suggestions.
    await renamePage.evaluate(()=>{
      window.listData['todo.bring'].push({uid:'seitan-later',summary:'sEiTaN',status:'needs_action'});
      window.emit('todo.bring');
    });
    assert.equal(await renameSuggestions.locator("h2").count(),0);
    await renamePage.getByRole("button",{name:"Lista",exact:true}).click();
    assert.equal(await renamePage.getByRole("button",{name:"Marcar como comprado: sEiTaN",exact:true}).locator(".placeholder ha-icon").getAttribute("icon"),"mdi:shopping");
    await renamePage.evaluate(()=>{window.listData['todo.bring'].push({uid:'tea-1',summary:'Té',status:'needs_action'});window.emit('todo.bring');});
    await renamePage.getByRole("button",{name:"Catálogo",exact:true}).click();
    await renameCatalog.getByRole("button",{name:"Pendiente",exact:true}).click();
    if(!await renameCatalog.locator('#list-suggestions-group').evaluate(el=>el.open))await renameCatalog.locator('#list-suggestions-summary').click();
    await renameSuggestions.getByRole("button",{name:"Descartar: Té",exact:true}).click();
    await renamePage.evaluate(()=>{window.listData['todo.bring'].push({uid:'tea-2',summary:'TE',status:'needs_action'});window.emit('todo.bring');});
    assert.equal(await renameSuggestions.locator("h2").count(),0);
    await renameContext.close();
    // Category grouping sorts headings and products, preserves searching, layouts and user preference.
    await checkReceiptStockRefresh(browser,url,errors);
    await checkResponsiveListCatalog(browser,url,errors);
    await checkListRowsNoNutrition(browser,url,errors);
    await checkCompactSettings(browser,url,errors);
    await checkGeneralNotifications(browser,url,errors);

    await checkGroupedCatalogBadges(browser,url,errors);
    await checkCatalogViews(browser,url,errors);
    await checkLidlCatalogPrices(browser,url,errors);
    await checkMobileSpacing(browser,url,errors);
    await checkStockReaders(browser,url,errors);

    // Store grouping uses only active stores with bindings and permits shared products.
    const storeGroupingContext=await browser.newContext({viewport:{width:390,height:844}});
    await storeGroupingContext.addInitScript(()=>{
      localStorage.setItem('catalog-fixture',JSON.stringify([
        {id:'rice',name:'Arroz',store_links:{alcampo:{id:'10739',url:'https://www.compraonline.alcampo.es/products/producto/10739'},carrefour:{id:'R-prod1',url:'https://www.carrefour.es/supermercado/R-prod1/p'}}},
        {id:'cocoa',name:'Cacao',store_links:{carrefour:{id:'R-prod2',url:'https://www.carrefour.es/supermercado/R-prod2/p'}}},
        {id:'juice',name:'Zumo',store_links:{dia:{id:'123',url:'https://www.dia.es/p/123'}}},
        {id:'bread',name:'Pan',store_links:{}}
      ].map(product=>({revision:1,category:'',tags:[],price:null,currency:'EUR',barcode:'',barcodes:[],nfc_tags:[],reader_actions:{},image_url:'',icon:'',notes:'',...product}))));
    });
    const storeGroupingPage=await storeGroupingContext.newPage();storeGroupingPage.on('pageerror',error=>errors.push(error.message));
    await storeGroupingPage.goto(url);
    await storeGroupingPage.evaluate(()=>{window.listSettings.stores={alcampo:{enabled:true},carrefour:{enabled:true},mercadona:{enabled:true},dia:{enabled:false}};window.emitSettings();});
    await storeGroupingPage.getByRole('button',{name:'Catálogo',exact:true}).click();
    const storeCatalog=storeGroupingPage.locator('isl-dev-catalog');
    await storeCatalog.getByRole('button',{name:'Agrupar por categorías',exact:true}).click();
    await storeCatalog.getByRole('button',{name:'Cambiar criterio de agrupación',exact:true}).click();
    await storeCatalog.getByRole('dialog',{name:'Agrupar productos por',exact:true}).getByRole('button',{name:'Tienda',exact:true}).click();
    assert.deepEqual(await storeCatalog.locator('.category-group-title').allTextContents(),['Alcampo (1)','Carrefour (2)']);
    assert.equal(await storeCatalog.locator('.category-group[open]').count(),0);
    await storeCatalog.locator('.category-group[aria-label="Carrefour"] > summary').click();
    await storeCatalog.locator('.category-group[aria-label="Carrefour"] .product').first().waitFor();
    await expandCatalogGroups(storeCatalog);
    assert.equal(await storeCatalog.locator('#catalog-grid [data-product-id="rice"]').count(),2);
    assert.equal(await storeCatalog.locator('#catalog-grid [data-product-id="juice"],#catalog-grid [data-product-id="bread"]').count(),0);
    assert.deepEqual(await storeCatalog.locator('.category-group[aria-label="Carrefour"] .product .title').allTextContents(),['Arroz','Cacao']);
    await storeCatalog.locator('#catalog-search').fill('Arroz');
    assert.deepEqual(await storeCatalog.locator('.category-group-title').allTextContents(),['Alcampo (1)','Carrefour (1)']);
    await storeGroupingPage.evaluate(()=>{window.listSettings.stores.carrefour.enabled=false;window.emitSettings();});
    await storeCatalog.locator('.category-group-title').filter({hasText:'Alcampo (1)'}).waitFor();
    assert.deepEqual(await storeCatalog.locator('.category-group-title').allTextContents(),['Alcampo (1)']);
    await storeGroupingPage.evaluate(()=>{window.listSettings.stores.carrefour.enabled=true;window.emitSettings();});
    await storeCatalog.locator('#catalog-search').fill('');
    await storeCatalog.getByRole('button',{name:'Cambiar a vista de filas',exact:true}).click();
    await expandCatalogGroups(storeCatalog);
    assert.equal(await storeCatalog.locator('#catalog-grid .product').count(),3);
    await storeGroupingPage.reload();await storeGroupingPage.getByRole('button',{name:'Catálogo',exact:true}).click();
    await storeCatalog.locator('.category-group-title').nth(1).waitFor();
    assert.deepEqual(await storeCatalog.locator('.category-group-title').allTextContents(),['Alcampo (1)','Carrefour (2)']);
    assert.equal(await storeCatalog.locator('#catalog-grid').evaluate(el=>el.classList.contains('rows')),true);
    await storeGroupingPage.screenshot({path:'test-results/catalog-store-groups-mobile.png',fullPage:true});
    await storeGroupingPage.setViewportSize({width:1280,height:960});
    assert.ok(await storeCatalog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await storeGroupingPage.evaluate(()=>{window.receiptStores={bread:['carrefour','dia'],rice:['carrefour']};localStorage.setItem('receipt-stores-fixture',JSON.stringify(window.receiptStores));window.emitStock();});
    assert.deepEqual(await storeCatalog.locator('.category-group-title').allTextContents(),['Alcampo (1)','Carrefour (3)']);
    await expandCatalogGroups(storeCatalog);
    assert.equal(await storeCatalog.locator('#catalog-grid [data-product-id="rice"]').count(),2);
    await expandCatalogGroups(storeCatalog);
    assert.equal(await storeCatalog.locator('#catalog-grid [data-product-id="bread"]').count(),1);
    await storeGroupingPage.evaluate(()=>{window.listSettings.price_updates_enabled=false;window.emitSettings();});
    assert.deepEqual(await storeCatalog.locator('.category-group-title').allTextContents(),['Alcampo (1)','Carrefour (3)']);
    await storeGroupingPage.reload();await storeGroupingPage.getByRole('button',{name:'Catálogo',exact:true}).click();
    await storeCatalog.locator('.category-group-title').filter({hasText:'Carrefour (3)'}).waitFor();
    await expandCatalogGroups(storeCatalog);
    assert.equal(await storeCatalog.locator('#catalog-grid [data-product-id="bread"]').count(),1);
    await storeGroupingPage.evaluate(()=>{window.catalogProducts.find(product=>product.id==='bread').barcode='1234567890128';window.emitCatalog();});
    if(!await storeCatalog.locator('.category-group[aria-label="Carrefour"]').evaluate(el=>el.open))await storeCatalog.locator('.category-group[aria-label="Carrefour"] > summary').click();
    await storeCatalog.getByRole('button',{name:'Editar Pan',exact:true}).click();
    const storesProductForm=storeCatalog.locator('#product-form');
    await storesProductForm.getByRole('button',{name:'Alternativas',exact:true}).click();
    assert.equal(await storesProductForm.locator('.product-store-association[data-store="carrefour"]').count(),1);
    assert.equal(await storesProductForm.locator('.product-store-association[data-store="dia"]').count(),1);
    assert.ok((await storesProductForm.locator('.product-store-association[data-store="carrefour"]').textContent()).includes('Ticket/factura confirmado'));
    assert.equal(await storesProductForm.getByLabel('URL de Carrefour',{exact:true}).count(),0);
    assert.equal(await storesProductForm.locator('#product-ean-summary').count(),0);
    await storesProductForm.getByLabel('URL del producto',{exact:true}).fill('https://www.carrefour.es/supermercado/producto/R-prod1/p');
    await storesProductForm.getByLabel('URL del producto',{exact:true}).press('Enter');
    assert.equal(await storesProductForm.locator('.product-store-association[data-store="carrefour"] .association-source span').count(),2);
    await storesProductForm.getByRole('button',{name:'Características',exact:true}).click();
    for(const width of [1280,390,320]){
      await storeGroupingPage.setViewportSize({width,height:960});
      const layout=await storesProductForm.evaluate(form=>{
        const bounds=name=>form.elements[name].getBoundingClientRect();
        const name=bounds('name'),category=bounds('category');
        const quantityFieldsAbsent=['purchase_unit','unit_quantity','quantity_step'].every(key=>!form.elements[key]);
        return {top:[name.bottom,category.bottom],stacked:category.top>=name.bottom,tagsAbsent:!form.elements.tags,quantityFieldsAbsent,order:form.querySelector('[name="image_url"]').getBoundingClientRect().bottom<=form.querySelector('isl-dev-icon-picker').getBoundingClientRect().top,overflow:form.scrollWidth>form.clientWidth};
      });
      if(width>550)assert.ok(Math.max(...layout.top)-Math.min(...layout.top)<=1);else assert.equal(layout.stacked,true);
      assert.equal(layout.quantityFieldsAbsent,true);
      assert.equal(layout.tagsAbsent,true);assert.equal(layout.order,true);assert.equal(layout.overflow,false);
      await storeGroupingPage.screenshot({path:'test-results/product-form-main-'+width+'.png',fullPage:true});
    }
    await storesProductForm.getByRole('button',{name:'Alternativas',exact:true}).click();
    await openStoreOption(storesProductForm.locator('.product-option[data-store="carrefour"]'));
    for(const width of [320,390,1280]){
      await storeGroupingPage.setViewportSize({width,height:960});
      const storeLayout=await storesProductForm.locator('.product-store-association[data-store="carrefour"]').evaluate(card=>{
        const header=card.querySelector('summary').getBoundingClientRect(),input=card.querySelector('input').getBoundingClientRect(),remove=card.querySelector('.remove-store-link').getBoundingClientRect();
        return {below:input.top>=header.bottom,full:input.width>card.clientWidth*.5,centered:Math.abs((input.top+input.height/2)-(remove.top+remove.height/2))<1,overflow:card.scrollWidth>card.clientWidth};
      });
      assert.equal(storeLayout.below,true);assert.equal(storeLayout.full,true);assert.equal(storeLayout.centered,true);assert.equal(storeLayout.overflow,false);
      await storeGroupingPage.screenshot({path:'test-results/product-form-stores-'+width+'.png',fullPage:true});
    }
    await storeGroupingPage.screenshot({path:'test-results/product-form-stores-mobile.png',fullPage:true});
    await storeCatalog.locator('dialog[aria-labelledby="product-dialog-title"]').getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await storeGroupingPage.evaluate(()=>{window.listSettings.stores.carrefour.enabled=false;window.emitSettings();});
    assert.deepEqual(await storeCatalog.locator('.category-group-title').allTextContents(),['Alcampo (1)']);
    await storeGroupingContext.close();
    const groupingContext=await browser.newContext({viewport:{width:1280,height:960}});
    const groupingPage=await groupingContext.newPage();
    groupingPage.on('pageerror',error=>errors.push(error.message));
    await groupingPage.addInitScript(()=>{
      if(localStorage.getItem('grouping-fixture'))return;
      localStorage.setItem('grouping-fixture','1');
      localStorage.setItem('category-fixture',JSON.stringify([
        {id:'vegetables',name:'Verduras',icon:'mdi:carrot',color:'#008800'},
        {id:'pantry',name:'Despensa',icon:'mdi:food',color:'#aa8800'}]));
      localStorage.setItem('catalog-fixture',JSON.stringify([
        ['z','Zanahoria','Verduras'],['a','Azúcar','Despensa'],['p','Patatas','Verduras'],['r','Arroz','Despensa'],['u','Agua','']
      ].map(([id,name,category])=>({id,revision:1,name,category,tags:[],price:null,currency:'EUR',barcode:'',barcodes:[],nfc_tags:[],reader_actions:{},image_url:'',icon:'',notes:''}))));
    });
    await groupingPage.goto(url);
    await groupingPage.getByRole('button',{name:'Catálogo',exact:true}).click();
    const groupedCatalog=groupingPage.locator('isl-dev-catalog');
    const productNames=()=>groupedCatalog.locator('#catalog-grid .product .title').allTextContents();
    await groupedCatalog.locator('#catalog-grid .product').nth(4).waitFor();
    assert.deepEqual(await productNames(),['Agua','Arroz','Azúcar','Patatas','Zanahoria']);
    await groupedCatalog.getByRole('button',{name:'Agrupar por categorías',exact:true}).click();
    assert.deepEqual(await groupedCatalog.locator('.category-group-title').allTextContents(),['Despensa','Verduras','Sin categoría']);
    assert.equal(await groupedCatalog.locator('.category-group[open]').count(),0);
    const pantryGroup=groupedCatalog.locator('.category-group[aria-label="Despensa"]');
    assert.equal(await pantryGroup.locator('.product').first().isVisible(),false);
    await pantryGroup.locator('summary').click();
    await pantryGroup.locator('.product').first().waitFor();
    await pantryGroup.locator('summary').click();
    assert.equal(await pantryGroup.locator('.product').first().isVisible(),false);
    await pantryGroup.locator('summary').focus();await groupingPage.keyboard.press('Enter');
    await groupingPage.evaluate(()=>window.emitCatalog());
    assert.equal(await pantryGroup.evaluate(group=>group.open),true);
    assert.deepEqual(await groupedCatalog.locator('.category-group-title ha-icon').evaluateAll(nodes=>nodes.map(node=>[node.getAttribute('icon'),getComputedStyle(node).color])),[['mdi:food','rgb(255, 255, 255)'],['mdi:carrot','rgb(255, 255, 255)'],['mdi:label-outline','rgb(255, 255, 255)']]);
    await expandCatalogGroups(groupedCatalog);
    assert.deepEqual(await productNames(),['Arroz','Azúcar','Patatas','Zanahoria','Agua']);
    for (const group of await groupedCatalog.locator('.category-group').all()) {
      assert.ok(await group.locator('.product').count()>0);
    }
    await groupedCatalog.getByLabel('Buscar productos',{exact:true}).fill('Patatas');
    assert.deepEqual(await groupedCatalog.locator('.category-group-title').allTextContents(),['Verduras']);
    assert.deepEqual(await productNames(),['Patatas']);
    await groupedCatalog.getByLabel('Buscar productos',{exact:true}).fill('inexistente');
    assert.equal(await groupedCatalog.locator('.category-group').count(),0);
    assert.equal(await groupedCatalog.locator('#catalog-empty').isVisible(),true);
    await groupedCatalog.getByLabel('Buscar productos',{exact:true}).fill('');
    await groupedCatalog.getByRole('button',{name:'Cambiar a vista de filas',exact:true}).click();
    assert.equal(await groupedCatalog.locator('.category-products.rows').count(),3);
    await groupedCatalog.locator('.category-group[aria-label="Verduras"] > summary').click();
    await groupedCatalog.getByRole('button',{name:'Editar Patatas',exact:true}).waitFor();
    await groupingPage.reload();
    await groupingPage.getByRole('button',{name:'Catálogo',exact:true}).click();
    await groupedCatalog.locator('.category-group').nth(2).waitFor();
    assert.equal(await groupedCatalog.locator('.category-group[open]').count(),0);
    assert.equal(await groupedCatalog.locator('#toggle-catalog-order ha-icon').getAttribute('icon'),'mdi:sort-alphabetical-ascending');
    assert.equal(await groupedCatalog.locator('.category-products.rows').count(),3);
    await groupingPage.screenshot({path:'test-results/catalog-groups-desktop.png',fullPage:true});
    await groupedCatalog.getByRole('button',{name:'Cambiar a vista de cuadrícula',exact:true}).click();
    await groupedCatalog.locator('.category-group').first().locator('summary').click();
    await groupingPage.setViewportSize({width:390,height:844});
    assert.ok(await groupedCatalog.locator('.product').first().evaluate(card=>Math.abs(card.getBoundingClientRect().width-card.getBoundingClientRect().height)<1));
    assert.ok(await groupedCatalog.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
    await groupingPage.screenshot({path:'test-results/catalog-groups-mobile.png',fullPage:true});
    await groupedCatalog.getByRole('button',{name:'Ordenar alfabéticamente',exact:true}).click();
    assert.equal(await groupedCatalog.locator('.category-group').count(),0);
    assert.deepEqual(await productNames(),['Agua','Arroz','Azúcar','Patatas','Zanahoria']);
    assert.equal(await groupedCatalog.locator('#toggle-catalog-order ha-icon').getAttribute('icon'),'mdi:label');
    assert.equal(await groupingPage.evaluate(()=>window.calls.length),0);
    assert.equal(await groupedCatalog.locator('#configure-catalog-grouping').isVisible(),false);
    await groupingPage.evaluate(async()=>{
      const ean=prefix=>{
        const sum=[...prefix].reverse().reduce((sum,digit,index)=>sum+Number(digit)*(index%2?1:3),0);
        return prefix+String((10-sum%10)%10);
      };
      const codes=['123456789001','123456789002','123456789003','123456789004'].map(ean);
      window.groupingNutritionCodes=codes;
      window.nutriFixture={[codes[0]]:{grade:'b'},[codes[1]]:{grade:'e'},[codes[2]]:{grade:'a'}};
      window.failNutriCode=codes[3];
      for (const [id,code] of [['r',codes[0]],['a',codes[1]],['z',codes[2]],['p',codes[3]]]) {
        const product=structuredClone(window.catalogProducts.find(product=>product.id===id));
        product.barcode=code;
        if(id==='r')product.barcodes=[code.padStart(14,'0'),'https://example.test/qr'];
        await window.testPanel._hass.callWS({type:'improved_shopping_list_dev/catalog/save',product});
      }
    });
    assert.equal(await groupingPage.evaluate(()=>window.nutriCalls?.length??0),0);
    await groupedCatalog.getByRole('button',{name:'Agrupar por categorías',exact:true}).click();
    const groupingButton=groupedCatalog.getByRole('button',{name:'Cambiar criterio de agrupación',exact:true});
    await groupingButton.click();
    const groupingDialog=groupedCatalog.getByRole('dialog',{name:'Agrupar productos por',exact:true});
    assert.equal(await groupingDialog.getByRole('button',{name:'Categoría',exact:true}).getAttribute('aria-pressed'),'true');
    assert.equal(await groupingDialog.getByRole('button',{name:'Nutrición',exact:true}).count(),0);
    await groupingDialog.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await groupedCatalog.getByRole('button',{name:'Cambiar a vista de filas',exact:true}).click();
    await groupingPage.getByRole('button',{name:'Analítica',exact:true}).click();
    const nutritionSettings=groupingPage.locator('isl-dev-analytics');
    await groupingPage.getByRole('tab',{name:'Nutrición',exact:true}).click();
    await nutritionSettings.locator('.nutrition-value').first().filter({hasText:'1 (33,3 %)'}).waitFor();
    assert.deepEqual(await nutritionSettings.locator('.nutrition-value').allTextContents(),['1 (33,3 %)','1 (33,3 %)','0 (0 %)','0 (0 %)','1 (33,3 %)']);
    assert.equal(await nutritionSettings.locator('.nutrition-bar').first().evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(3, 129, 65)');
    const gradeA=nutritionSettings.locator('.nutrition-group[data-grade="a"]');
    assert.equal(await gradeA.locator('.nutrition-products').isVisible(),false);
    await gradeA.locator('summary').click();
    assert.equal(await gradeA.locator('.nutrition-products').isVisible(),true);
    assert.deepEqual(await gradeA.locator('li').allTextContents(),['Zanahoria']);
    const gradeB=nutritionSettings.locator('.nutrition-group[data-grade="b"]');
    await gradeB.locator('summary').focus();await groupingPage.keyboard.press('Enter');
    assert.deepEqual(await gradeB.locator('li').allTextContents(),['Arroz']);
    assert.equal(await gradeB.locator('.nutrition-products').isVisible(),true);
    await gradeA.locator('summary').click();
    assert.equal(await gradeA.locator('.nutrition-products').isVisible(),false);

    assert.equal(await groupingPage.evaluate(()=>window.nutriCalls?.length??0),0);
    await groupingPage.screenshot({path:'test-results/nutrition-distribution-mobile.png',fullPage:true});
    for(const width of [320,1280]){await groupingPage.setViewportSize({width,height:844});assert.ok(await nutritionSettings.locator('#analytics-nutrition').evaluate(node=>node.scrollWidth<=node.clientWidth+1));}
    await groupingPage.screenshot({path:'test-results/nutrition-distribution-desktop.png',fullPage:true});
    await groupingPage.evaluate(()=>{window.nutriFixture={};});
    await groupingPage.getByRole('tab',{name:'Comparativa',exact:true}).click();
    await groupingPage.getByRole('tab',{name:'Nutrición',exact:true}).click();
    await nutritionSettings.locator('#nutrition-status').filter({hasText:'Todavía no hay productos'}).waitFor();
    assert.equal(await nutritionSettings.locator('#nutrition-chart').isVisible(),false);
    await groupingPage.evaluate(()=>{window.failNutritionDistribution=true;});
    await groupingPage.getByRole('tab',{name:'Comparativa',exact:true}).click();
    await groupingPage.getByRole('tab',{name:'Nutrición',exact:true}).click();
    await nutritionSettings.locator('#nutrition-status').filter({hasText:'No se ha podido cargar'}).waitFor();
    await groupingPage.evaluate(()=>{window.failNutritionDistribution=false;localStorage.setItem('isl-dev-catalog-grouping','nutriscore');});
    await groupingPage.reload();
    await groupingPage.getByRole('button',{name:'Catálogo',exact:true}).click();
    await groupedCatalog.locator('.category-group').nth(2).waitFor();
    await groupingButton.click();
    assert.equal(await groupingDialog.getByRole('button',{name:'Categoría',exact:true}).getAttribute('aria-pressed'),'true');
    assert.equal(await groupingDialog.getByRole('button',{name:'Nutrición',exact:true}).count(),0);
    await groupingDialog.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await groupingPage.setViewportSize({width:390,height:844});
    // Removed grouping preferences fall back to categories after reloading.
    await groupingPage.evaluate(()=>localStorage.setItem('isl-dev-catalog-grouping','linked'));
    await groupingPage.reload();
    await groupingPage.getByRole('button',{name:'Catálogo',exact:true}).click();
    await groupedCatalog.locator('.category-group').nth(2).waitFor();
    await groupingButton.click();
    assert.equal(await groupingDialog.getByRole('button',{name:'Vinculados',exact:true}).count(),0);
    assert.equal(await groupingDialog.getByRole('button',{name:'Categoría',exact:true}).getAttribute('aria-pressed'),'true');
    await groupingDialog.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await groupedCatalog.getByRole('button',{name:'Ordenar alfabéticamente',exact:true}).click();
    assert.deepEqual(await productNames(),['Agua','Arroz','Azúcar','Patatas','Zanahoria']);
    assert.equal(await groupedCatalog.getByRole('button',{name:'Agrupar por categorías',exact:true}).count(),1);
    await groupingPage.getByRole('button',{name:'Lista',exact:true}).click();
    await groupingContext.close();
    // Invoices reuse the review workflow, preserve EAN and keep delivery out of product prices.
    const invoiceContext=await browser.newContext({viewport:{width:390,height:844}});
    const invoicePage=await invoiceContext.newPage();invoicePage.on('pageerror',error=>errors.push(error.message));
    await invoicePage.addInitScript(()=>{window.receiptInvoice=true;});
    await invoicePage.goto(url);await invoicePage.getByRole('button',{name:'Stock',exact:true}).click();
    await invoicePage.getByRole('button',{name:'Analítica',exact:true}).click();await invoicePage.getByRole('tab',{name:'Compras',exact:true}).click();
    const invoicePurchases=invoicePage.locator('isl-dev-purchases');
    await invoicePurchases.locator('#ticket-file').setInputFiles({name:'factura.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-fixture')});
    const invoiceReview=invoicePurchases.getByRole('dialog',{name:'Revisar ticket',exact:true});await invoiceReview.waitFor();
    assert.match(await invoiceReview.locator('#review-summary').textContent(),/Factura/);
    await invoiceReview.locator('#linked-products-group > summary').click();
    assert.equal(await invoiceReview.locator('[data-line-id="0"] .receipt-ean').textContent(),'EAN: 1234567890128');
    await invoiceReview.getByRole('button',{name:'Descartar línea FLAUTIN CEREALES',exact:true}).click();
    await invoiceReview.getByRole('button',{name:'Descartar línea ANACARDO CRUDO 200',exact:true}).click();
    await invoiceReview.getByRole('button',{name:'Continuar',exact:true}).click();
    await invoiceReview.getByRole('button',{name:'Continuar',exact:true}).click();
    assert.match(await invoiceReview.locator('#step-help').textContent(),/antes de descuentos y no incluye el envío/);
    assert.match(await invoiceReview.locator('[data-line-id="0"] .price-value').textContent(),/2,65/);
    assert.equal(await invoiceReview.locator('[data-line-id="0"] .original').count(),0);
    assert.equal(await invoiceReview.locator('#review-result').isVisible(),false);
    await invoiceReview.getByRole('button',{name:'Revisar precios',exact:true}).click();await invoiceReview.getByRole('button',{name:'Confirmar compra',exact:true}).click();await invoiceReview.waitFor({state:'hidden'});
    await invoicePurchases.locator('#history .ticket-open').click();
    assert.match(await invoicePurchases.locator('#purchase-detail').textContent(),/Gastos de envío/);
    assert.match(await invoicePurchases.locator('#purchase-detail').textContent(),/Descuento de línea/);
    assert.equal(await invoicePage.evaluate(()=>window.receiptHistory[0].lines[0].ean),'1234567890128');
    await invoicePage.screenshot({path:'test-results/carrefour-invoice-mobile.png',fullPage:true});
    assert.ok(await invoicePurchases.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
    await invoiceContext.close();
    // A proposed match is not a linked catalog product until the user confirms it.
    const suggestionReceiptContext=await browser.newContext({viewport:{width:390,height:844}});
    const suggestionReceiptPage=await suggestionReceiptContext.newPage();
    await suggestionReceiptPage.addInitScript(()=>{window.receiptSuggestionOnly=true;});
    await suggestionReceiptPage.goto(url);await suggestionReceiptPage.getByRole('button',{name:'Stock',exact:true}).click();
    await suggestionReceiptPage.getByRole('button',{name:'Analítica',exact:true}).click();await suggestionReceiptPage.getByRole('tab',{name:'Compras',exact:true}).click();
    const suggestionPurchase=suggestionReceiptPage.locator('isl-dev-purchases');
    await suggestionPurchase.locator('#ticket-file').setInputFiles({name:'ticket.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-fixture')});
    const suggestionReview=suggestionPurchase.getByRole('dialog',{name:'Revisar ticket',exact:true});await suggestionReview.waitFor();
    assert.equal(await suggestionReview.locator('[data-line-id="0"] .linked-name').count(),0);
    await suggestionReview.getByRole('button',{name:'Continuar',exact:true}).click();
    await suggestionReview.locator('#stock-only').waitFor();
    assert.equal(await suggestionReview.locator('.review-line').count(),0);
    assert.ok(await suggestionReceiptPage.evaluate(()=>window.receiptLinks.length>0&&window.receiptLinks.every(line=>!line.product_id)));
    await suggestionReview.getByRole('button',{name:'Continuar',exact:true}).click();
    assert.equal(await suggestionReview.locator('.price-select').count(),0);
    await suggestionReview.getByRole('button',{name:'Continuar',exact:true}).click();
    await suggestionReview.getByRole('button',{name:'Confirmar compra',exact:true}).waitFor();
    await suggestionReview.getByRole('button',{name:'Confirmar compra',exact:true}).click();
    await suggestionReview.waitFor({state:'hidden'});
    assert.equal(await suggestionReceiptPage.evaluate(()=>window.stockItems.length),0);
    await suggestionReceiptContext.close();
    // Alcampo options are explicit opt-ins; opening settings does not query the retailer.
    const alcampoContext=await browser.newContext({viewport:{width:390,height:844}});
    const alcampoPage=await alcampoContext.newPage();alcampoPage.on('pageerror',error=>errors.push(error.message));
    await alcampoPage.addInitScript(()=>localStorage.setItem('catalog-fixture',JSON.stringify([{id:'test-alcampo-product',name:'Patatas',revision:1,category:'',tags:[],store_links:{alcampo:{id:'10739',url:'https://www.compraonline.alcampo.es/products/producto/10739'}},barcodes:['8410199023094']}])));
    await alcampoPage.goto(url);await alcampoPage.getByRole('button',{name:'Ajustes',exact:true}).click();
    const alcampoSettings=alcampoPage.locator('isl-dev-settings');
    await alcampoSettings.getByRole('button',{name:'Tiendas',exact:true}).click();
    await alcampoSettings.getByRole('button',{name:'Ajustes de Alcampo',exact:true}).click();
    const alcampoOptions=alcampoSettings.locator('isl-dev-alcampo-settings');
    await alcampoOptions.getByRole('switch',{name:'Buscar coincidencias de productos en su catálogo',exact:true}).waitFor();
    assert.equal(await alcampoOptions.locator('#days').inputValue(),'30');
    assert.equal(await alcampoSettings.locator('#alcampo-enabled').evaluate(toggle=>toggle.closest('.store-row').querySelector('.store-linked-count').textContent),'1 producto');
    assert.equal(await alcampoOptions.getByRole('button',{name:'Buscar',exact:true}).isDisabled(),true);
    await alcampoOptions.getByLabel('Producto del catálogo para probar Alcampo',{exact:true}).selectOption('test-alcampo-product');
    await alcampoOptions.getByRole('button',{name:'Buscar',exact:true}).click();
    await alcampoOptions.getByText('Consulta: Producto comercial del ticket',{exact:true}).waitFor();
    assert.equal(await alcampoOptions.getByRole('link',{name:'Referencia 10739',exact:true}).count(),1);
    assert.equal(await alcampoPage.evaluate(()=>window.lastAlcampoSearch.product_id),'test-alcampo-product');
    assert.equal(await alcampoOptions.locator('#search-enabled').isChecked(),false);
    await alcampoOptions.getByRole('switch',{name:'Buscar coincidencias de productos en su catálogo',exact:true}).check();
    await alcampoPage.waitForFunction(()=>window.alcampoStatus.search_enabled);
    await alcampoOptions.getByRole('switch',{name:'Actualizar precios periódicamente',exact:true}).check();
    await alcampoPage.waitForFunction(()=>window.alcampoStatus.refresh_enabled);
    await alcampoOptions.locator('#days').fill('45');await alcampoOptions.locator('#days').press('Tab');
    await alcampoPage.waitForFunction(()=>window.alcampoStatus.days===45);
    assert.ok(await alcampoOptions.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await alcampoPage.screenshot({path:'test-results/alcampo-options-mobile.png',fullPage:true});
    await alcampoContext.close();
    // Carrefour account access is entirely manual; tickets open the existing review wizard.
    const accountContext=await browser.newContext({viewport:{width:390,height:844}});
    const accountPage=await accountContext.newPage();accountPage.on('pageerror',error=>errors.push(error.message));
    await accountPage.goto(url);await accountPage.getByRole('button',{name:'Ajustes',exact:true}).click();
    const accountSettings=accountPage.locator('isl-dev-settings');await accountSettings.getByRole('button',{name:'Tiendas',exact:true}).click();
    await accountSettings.getByRole('button',{name:'Ajustes de Carrefour',exact:true}).click();
    const account=accountSettings.locator('isl-dev-carrefour-account');
    await account.getByRole('button',{name:'Conectar cuenta',exact:true}).waitFor();
    assert.equal(await account.getByRole('button',{name:'Consultar compras',exact:true}).count(),0);
    assert.equal(await accountPage.evaluate(()=>window.calls.filter(call=>/carrefour_account\/(login|purchases|preview)/.test(call.type??'')).length),0);
    await account.getByRole('button',{name:'Conectar cuenta',exact:true}).click();
    const login=account.getByRole('dialog',{name:'Conectar cuenta de Carrefour',exact:true});
    await login.getByLabel('Correo',{exact:true}).fill('test@example.test');
    assert.equal(await login.getByLabel('Contraseña',{exact:true}).getAttribute('required'),'');
    await login.getByLabel('Contraseña',{exact:true}).fill('test-password');
    await login.getByLabel('Recordar credenciales',{exact:true}).check();
    await login.getByRole('button',{name:'Conectar',exact:true}).click();
    await login.getByRole('button',{name:'Enviar código',exact:true}).waitFor();
    assert.equal(await login.getByLabel('Contraseña',{exact:true}).inputValue(),'');
    assert.equal(await accountPage.evaluate(()=>window.calls.filter(call=>call.type==='improved_shopping_list_dev/carrefour_account/send_code').length),0);
    await login.getByRole('button',{name:'Enviar código',exact:true}).click();
    await login.getByLabel('Código de verificación',{exact:true}).fill('123456');
    await login.getByRole('button',{name:'Verificar',exact:true}).click();
    await account.getByRole('button',{name:'Desconectar cuenta',exact:true}).waitFor();
    assert.equal(await accountPage.evaluate(()=>window.receiptHistory.length),0);
    await accountPage.screenshot({path:'test-results/carrefour-account-login-mobile.png',fullPage:true});
    assert.ok(await login.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await login.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await account.getByRole('switch',{name:'Recuperar compras de los últimos 12 meses',exact:true}).check();
    await accountPage.waitForFunction(()=>window.receiptHistory.length===2);
    assert.equal(await account.locator('#account-email').textContent(),'Cuenta conectada');
    await account.getByRole('switch',{name:'Descargar ticket automáticamente',exact:true}).check();
    assert.equal(await account.getByRole('switch',{name:'Actualizar precios públicos en el catálogo',exact:true}).count(),0);
    await accountSettings.locator('#carrefour-dialog').getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await accountPage.getByRole('button',{name:'Stock',exact:true}).click();
    const accountHistory=accountPage.locator('isl-dev-purchases');
    await accountPage.getByRole('button',{name:'Analítica',exact:true}).click();await accountPage.getByRole('tab',{name:'Compras',exact:true}).click();
    await accountHistory.locator('#history .ticket').nth(1).waitFor();
    assert.equal(await accountHistory.locator('#history .ticket').count(),2);
    assert.equal(await accountHistory.locator('#history .ticket-open').count(),1);
    assert.ok((await accountHistory.locator('#history .muted').allTextContents()).every(text=>!text.includes('artículos')));
    assert.equal(await accountHistory.locator('.month-column[data-month="2026-10"]').getAttribute('data-total'),'15.22');
    await accountHistory.locator('#history .ticket-open').click();
    const accountReview=accountHistory.getByRole('dialog',{name:'Revisar ticket',exact:true});await accountReview.waitFor();
    assert.equal(await accountPage.evaluate(()=>window.calls.filter(call=>call.type==='improved_shopping_list_dev/carrefour_account/preview_saved').length),1);
    assert.equal(await accountPage.evaluate(()=>window.receiptHistory.length),2);
    assert.equal(await accountPage.evaluate(()=>window.stockItems.length),0);
    await accountPage.screenshot({path:'test-results/carrefour-account-purchases-mobile.png',fullPage:true});
    await accountReview.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await accountPage.evaluate(()=>window.failCarrefourAccount=true);
    await accountHistory.locator('#history .ticket-open').click();
    await accountHistory.locator('#message').filter({hasText:'HTTP 403'}).waitFor();
    await accountPage.getByRole('button',{name:'Ajustes',exact:true}).click();
    await accountSettings.getByRole('button',{name:'Ajustes de Carrefour',exact:true}).click();
    await account.getByRole('button',{name:'Desconectar cuenta',exact:true}).click();
    await account.getByRole('button',{name:'Conectar cuenta',exact:true}).waitFor();
    assert.equal(await account.getByRole('button',{name:'Consultar compras',exact:true}).count(),0);
    await account.getByRole('button',{name:'Conectar cuenta',exact:true}).click();
    const rememberedPassword=login.getByLabel('Contraseña',{exact:true});
    assert.equal(await login.getByLabel('Correo',{exact:true}).inputValue(),'test@example.test');
    assert.equal(await login.getByLabel('Recordar credenciales',{exact:true}).isChecked(),true);
    assert.equal(await rememberedPassword.inputValue(),'');
    assert.equal(await rememberedPassword.getAttribute('placeholder'),'••••••••');
    assert.equal(await rememberedPassword.evaluate(input=>input.readOnly&&!input.required),true);
    await login.getByText('Contraseña guardada. Se usará al conectar.',{exact:true}).waitFor();
    await login.getByRole('button',{name:'Cambiar contraseña',exact:true}).click();
    assert.equal(await rememberedPassword.evaluate(input=>!input.readOnly&&input.required),true);
    await login.getByRole('button',{name:'Usar contraseña guardada',exact:true}).click();
    await login.getByLabel('Recordar credenciales',{exact:true}).uncheck();
    assert.equal(await rememberedPassword.evaluate(input=>!input.readOnly&&input.required),true);
    await login.getByLabel('Recordar credenciales',{exact:true}).check();
    await login.getByLabel('Correo',{exact:true}).fill('another@example.test');
    assert.equal(await rememberedPassword.evaluate(input=>!input.readOnly&&input.required),true);
    await login.getByLabel('Correo',{exact:true}).fill('test@example.test');
    assert.equal(await login.locator('#login-form').evaluate(form=>form.checkValidity()),true);
    await accountPage.screenshot({path:'test-results/carrefour-remembered-password-mobile.png',fullPage:true});
    await login.getByRole('button',{name:'Conectar',exact:true}).click();
    await login.getByRole('button',{name:'Enviar código',exact:true}).waitFor();
    assert.deepEqual(await accountPage.evaluate(()=>window.lastCfLogin),{username:'test@example.test',password_empty:true,remember:true});
    await accountContext.close();

    await checkUniversalPurchaseSettings(browser,url,errors);
    await checkTwoLineNames(browser,url,errors);
    await checkLidlAccount(browser,url,errors);
    await checkDetectedPurchaseRecovery(browser,url,errors);
    await checkLazySections(browser,url,errors);
    await checkCatalogSources(browser,url,errors);
    await checkRemovedTicketAlternative(browser,url,errors);
    await checkDifferentOptionEAN(browser,url,errors);
    await checkBulkOptionLookup(browser,url,errors);
    await checkStagedOptionURL(browser,url,errors);
    await checkSavedOptionURL(browser,url,errors);
    await checkMercadonaLocalReferences(browser,url,errors);
    await checkMercadonaLocation(browser,url,errors);
    await checkRemoveOnlyEAN(browser,url,errors);
    await checkPreferredAlternatives(browser,url,errors);
    await checkLidlMetadata(browser,url,errors);
    await checkLidlReprocessLines(browser,url,errors);
    await checkReferenceFormats(browser,url,errors);
    await checkReceiptPackageFormats(browser,url,errors);
    await checkReceiptMissingStock(browser,`http://127.0.0.1:${server.address().port}`,errors);
    await checkReceiptListReview(browser,`http://127.0.0.1:${server.address().port}`,errors);
    await checkRepeatedReceiptProduct(browser,url,errors);
    await checkReplenishmentLayout(browser,`http://127.0.0.1:${server.address().port}`,errors);
    await checkCompactProductEditor(browser,url,errors);
    await checkMealRoutines(browser,`http://127.0.0.1:${server.address().port}`,errors);
    await checkProductReplenishment(browser,`http://127.0.0.1:${server.address().port}`,errors);
    await checkReferenceLogDescriptions(browser,url,errors);
    await checkAttentionIndicators(browser,url,errors);

    // Shipping policy: Alcampo and DIA are archived; the other stores remain available.
    const archivedContext=await browser.newContext({viewport:{width:390,height:844}});
    await archivedContext.addInitScript(()=>localStorage.setItem('settings-fixture',JSON.stringify({entities:['todo.bring'],primary_entity:'todo.bring',available_stores:['mercadona','carrefour','consum','lasirena','eroski'],stores:{carrefour:{enabled:true},alcampo:{enabled:false},dia:{enabled:false}}})));
    const archivedPage=await archivedContext.newPage();archivedPage.on('pageerror',error=>errors.push(error.message));
    await archivedPage.goto(url);await archivedPage.getByRole('button',{name:'Ajustes',exact:true}).click();
    await archivedPage.locator('isl-dev-settings').getByRole('button',{name:'Tiendas',exact:true}).click();
    assert.deepEqual(await archivedPage.locator('isl-dev-settings .store-row:visible h3').allTextContents(),['Carrefour','Consum','Eroski','La Sirena','Mercadona']);
    assert.equal(await archivedPage.getByRole('button',{name:'Ajustes de Alcampo',exact:true}).isVisible(),false);
    assert.equal(await archivedPage.getByRole('button',{name:'Ajustes de DIA',exact:true}).isVisible(),false);
    assert.equal(await archivedPage.evaluate(()=>window.calls.some(call=>/\/(?:alcampo|dia\/prices)\//.test(call.type))),false);
    await archivedPage.getByRole('button',{name:'Ajustes de Carrefour',exact:true}).click();
    await archivedPage.locator('isl-dev-carrefour-account').getByRole('button',{name:'Conectar cuenta',exact:true}).waitFor();
    await archivedContext.close();

    // DIA uses manual references and opt-in public refreshes, without account login.
    const diaContext=await browser.newContext({viewport:{width:390,height:844}});
    const diaPage=await diaContext.newPage();diaPage.on('pageerror',error=>errors.push(error.message));
    await diaPage.goto(url);await diaPage.getByRole('button',{name:'Ajustes',exact:true}).click();
    await diaPage.locator('isl-dev-settings').getByRole('button',{name:'Tiendas',exact:true}).click();
    await diaPage.getByRole('button',{name:'Ajustes de DIA',exact:true}).click();
    const diaOptions=diaPage.locator('isl-dev-dia-prices-settings'),diaDialog=diaPage.locator('isl-dev-settings #dia-dialog');
    assert.equal(await diaOptions.getByRole('button',{name:'Conectar cuenta',exact:true}).count(),0);
    assert.equal(await diaOptions.getByRole('switch',{name:'Buscar coincidencias de productos en su catálogo',exact:true}).count(),0);
    const diaRefresh=diaOptions.getByRole('switch',{name:'Actualizar precios periódicamente',exact:true});
    await diaPage.waitForFunction(()=>Boolean(window.diaPricesStatus));
    assert.equal(await diaRefresh.isChecked(),false);
    await diaRefresh.check();await diaPage.waitForFunction(()=>window.diaPricesStatus.refresh_enabled);
    await diaOptions.getByLabel('Periodo de actualización de DIA en días').fill('45');
    await diaOptions.getByLabel('Periodo de actualización de DIA en días').press('Tab');
    await diaPage.waitForFunction(()=>window.diaPricesStatus.days===45);
    assert.equal(await diaPage.evaluate(()=>window.calls.some(call=>call.type.startsWith('improved_shopping_list_dev/dia_account/'))),false);
    for(const width of [1280,390,320]){await diaPage.setViewportSize({width,height:844});assert.ok(await diaDialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));}
    await diaPage.screenshot({path:'test-results/dia-prices-mobile.png',fullPage:true});
    await diaDialog.getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    await diaPage.getByRole('button',{name:'Ajustes de DIA',exact:true}).click();
    assert.equal(await diaRefresh.isChecked(),true);
    assert.equal(await diaOptions.getByLabel('Periodo de actualización de DIA en días').inputValue(),'45');
    await diaContext.close();

    // Unknown detected purchases stay editable and do not contribute invented amounts.
    const detectedContext=await browser.newContext({viewport:{width:390,height:844}});
    await detectedContext.addInitScript(()=>localStorage.setItem('receipt-fixture',JSON.stringify([{id:'detected:today',digest:'detection',detected_purchase:true,needs_details:true,summary_only:true,store:'unknown',store_name:'Tienda desconocida',zone_candidates:['alcampo','carrefour'],purchased_at:new Date().toISOString(),currency:'EUR',total:null,article_count:6,lines:[],completed_products:[{name:'Cacao'},{name:'Leche'}]}])));
    const detectedPage=await detectedContext.newPage();detectedPage.on('pageerror',error=>errors.push(error.message));
    await detectedPage.goto(url);await detectedPage.getByRole('button',{name:'Ajustes',exact:true}).click();
    const detectionForm=detectedPage.locator('#purchase-detection-form');
    assert.equal(await detectionForm.getByRole('switch',{name:'Activar detección automática',exact:true}).isChecked(),false);
    await detectionForm.getByRole('switch',{name:'Activar detección automática',exact:true}).check();
    await detectionForm.getByLabel('Más de X productos completados en un día',{exact:true}).fill('7');
    await detectionForm.getByRole('button',{name:'Guardar',exact:true}).click();
    await detectedPage.waitForFunction(()=>window.listSettings.purchase_detection?.threshold===7);
    await detectedPage.evaluate(()=>{const panel=window.testPanel;panel.hass={...panel._hass,states:{...panel._hass.states,
      'person.ana':{entity_id:'person.ana',state:'home',attributes:{friendly_name:'Ana'}},
      'zone.market':{entity_id:'zone.market',state:'0',attributes:{friendly_name:'Mi supermercado'}},
      'zone.market_2':{entity_id:'zone.market_2',state:'0',attributes:{friendly_name:'Otra sucursal'}}}};});
    await detectionForm.getByRole('switch',{name:'Asignación de tienda basada en zona',exact:true}).check();
    await detectionForm.getByRole('checkbox',{name:'Ana',exact:true}).check();
    await detectionForm.getByRole('button',{name:'Guardar',exact:true}).click();
    await detectedPage.waitForFunction(()=>window.listSettings.purchase_detection?.zone_assignment===true);
    await detectedPage.locator('isl-dev-settings').getByRole('button',{name:'Tiendas',exact:true}).click();
    for(const [store,name] of [['carrefour','Carrefour'],['alcampo','Alcampo'],['mercadona','Mercadona'],['consum','Consum'],['lasirena','La Sirena'],['eroski','Eroski'],['dia','DIA']]){
      await detectedPage.getByRole('button',{name:'Ajustes de '+name,exact:true}).click();
      if(store==='dia')await detectedPage.getByRole('button',{name:'Cuenta de DIA',exact:true}).click();
      const section=detectedPage.locator('.zone-settings[data-store="'+store+'"]');
      await section.getByRole('listbox',{name:'Zonas de '+store,exact:true}).selectOption(store==='carrefour'?['zone.market','zone.market_2']:['zone.market']);
      await section.getByRole('button',{name:'Guardar zonas',exact:true}).click();
      await detectedPage.waitForFunction(store=>window.listSettings.purchase_detection?.store_zones?.[store]?.includes('zone.market'),store);
      assert.deepEqual(await detectedPage.evaluate(()=>window.listSettings.purchase_detection.persons),['person.ana']);
      await section.locator('..').getByRole('button',{name:'Cerrar ventana',exact:true}).click();
    }

    await detectedPage.getByRole('button',{name:'Analítica',exact:true}).click();await detectedPage.getByRole('tab',{name:'Compras',exact:true}).click();
    const detectedPurchases=detectedPage.locator('isl-dev-purchases');
    await detectedPurchases.locator('#history .needs-details').waitFor();
    assert.equal(await detectedPurchases.locator('#history .total').textContent(),'Importe pendiente');
    assert.equal(await detectedPurchases.locator('.store-segment').count(),0);
    await detectedPurchases.getByRole('button',{name:'Completar compra detectada',exact:true}).click();
    const detectedEditor=detectedPurchases.getByRole('dialog',{name:'Compra detectada',exact:true});
    assert.equal(await detectedEditor.locator('#detected-zone-candidates button').count(),0);
    await detectedPurchases.evaluate(el=>{el._session.ticketAccounts={carrefour:true};el._editDetectedPurchase(window.receiptHistory[0]);});
    await detectedEditor.getByLabel('Tienda',{exact:true}).selectOption('carrefour');
    await detectedEditor.getByLabel('Importe total (€)',{exact:true}).fill('42.55');
    for(const width of [1280,390,320]){await detectedPage.setViewportSize({width,height:844});assert.ok(await detectedEditor.evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth+1));await detectedPage.screenshot({path:'test-results/detected-purchase-'+width+'.png',fullPage:true});}
    await detectedPage.evaluate(()=>window.failDetectedPurchase=true);
    await detectedEditor.getByRole('button',{name:'Guardar',exact:true}).click();
    await detectedEditor.getByText('No se pudo guardar la compra',{exact:true}).waitFor();
    assert.equal(await detectedPage.evaluate(()=>window.receiptHistory[0].total),null);
    await detectedPage.evaluate(()=>window.failDetectedPurchase=false);
    await detectedEditor.getByRole('button',{name:'Guardar',exact:true}).click();await detectedEditor.waitFor({state:'hidden'});
    await detectedPurchases.locator('#history .title strong').filter({hasText:/carrefour/i}).waitFor();
    assert.match(await detectedPurchases.locator('#history .total').textContent(),/42,55/);
    assert.equal(await detectedPurchases.locator('.store-segment').getAttribute('data-amount'),'42.55');
    assert.equal(await detectedPage.evaluate(()=>window.stockItems.length),0);
    await detectedPurchases.getByRole('button',{name:'Editar compra detectada',exact:true}).click();
    detectedPage.once('dialog',dialog=>dialog.accept());
    await detectedEditor.getByRole('button',{name:'Eliminar detección',exact:true}).click();await detectedEditor.waitFor({state:'hidden'});
    assert.equal(await detectedPage.evaluate(()=>window.receiptHistory.length),0);
    await detectedContext.close();
    // Logs display live changes as text, filter by origin/type and clean up on navigation.
    await page.setViewportSize({width:1280,height:960});
    await page.evaluate(()=>{
      window.logFixture.entries=[
        {id:'auto',time:'2026-10-20T10:00:00Z',kind:'list.added',source:'automatic',message:'Añadido a la lista: Seitán',product:'Seitán',list_name:'La compra'},
        {id:'scan',time:'2026-10-20T09:00:00Z',kind:'reader.scan',source:'reader',message:'Código desconocido en Sugerencias',reader:'Cocina',code:'001234'},
        {id:'category',time:'2026-10-20T08:00:00Z',kind:'catalog.categories.updated',source:'integration',message:'Categoría modificada: <img src=x onerror=alert(1)>',category:'Despensa',changed_fields:['color','icon']},
        {id:'metadata',time:'2026-10-20T07:00:00Z',kind:'catalog.products.updated',source:'integration',message:'Producto modificado: Toallitas',product:'Toallitas',changed_fields:['commercial_references'],reference_changes:[{id:'r',store:'alcampo',ean:'8410199023094',action:'updated',added_fields:['brand','content_quantity','content_unit'],updated_fields:['last_price'],removed_fields:[]}]},
      ];
    });
    await page.getByRole('button',{name:'Ajustes',exact:true}).click();
    assert.equal(await page.locator('#nav-logs').count(),0);
    await page.getByRole('button',{name:'Información',exact:true}).click();
    const logs=page.locator('isl-dev-logs');
    await logs.locator('#entries > li').nth(2).waitFor();
    assert.equal(await page.locator('isl-dev-settings #settings-view-logs ha-icon').getAttribute('icon'),'mdi:information-outline');
    assert.equal(await logs.locator('#entries img').count(),0);
    assert.equal(await page.locator('isl-dev-settings #settings-view-logs').getAttribute('aria-pressed'),'true');
    assert.equal(await page.evaluate(()=>window.logListenerCount()),1);
    await page.locator('isl-dev-settings').getByRole('button',{name:'Tiendas',exact:true}).click();
    assert.equal(await logs.isVisible(),false);
    assert.equal(await page.evaluate(()=>window.logListenerCount()),0);
    await page.locator('isl-dev-settings').getByRole('button',{name:'Información',exact:true}).click();
    await logs.locator('#entries > li').nth(2).waitFor();
    assert.equal(await page.evaluate(()=>window.logListenerCount()),1);

    await logs.getByLabel('Buscar en el historial',{exact:true}).fill('SEITAN');
    assert.equal(await logs.locator('#entries > li').count(),1);
    await logs.getByLabel('Buscar en el historial',{exact:true}).fill('');
    await logs.getByLabel('Origen',{exact:true}).selectOption('reader');
    assert.equal(await logs.locator('#entries > li').count(),1);
    await logs.getByText('Código: 001234',{exact:true}).waitFor();
    await logs.getByLabel('Origen',{exact:true}).selectOption('');
    await logs.getByLabel('Actividad',{exact:true}).selectOption('catalog');
    await logs.getByText('Campos: color, icono',{exact:true}).waitFor();
    await logs.getByText('Alternativa actualizada: Alcampo · EAN 8410199023094 · Añadidos: marca, contenido por envase, unidades · Actualizados: precio',{exact:true}).waitFor();
    assert.equal(await logs.getByText('Campos: commercial_references',{exact:true}).count(),0);
    await logs.getByLabel('Buscar en el historial',{exact:true}).fill('marca');
    assert.equal(await logs.locator('#entries > li').count(),1);
    await logs.getByLabel('Buscar en el historial',{exact:true}).fill('');
    await logs.getByLabel('Actividad',{exact:true}).selectOption('');
    await page.evaluate(()=>{window.logFixture.entries.unshift({id:'new',time:new Date().toISOString(),kind:'list.removed',source:'manual',message:'Eliminado de la lista: Cacao'});window.emitLogs();});
    await logs.getByText('Eliminado de la lista: Cacao',{exact:true}).waitFor();
    await page.evaluate(()=>{
      window.logFixture.entries.unshift({id:'store-error',time:new Date().toISOString(),kind:'stores.error',source:'integration',message:'Mercadona: HTTP 403',diagnostics:{http_status:403,warehouse:'mad3',response_class:'service_misuse','x-request-id':'reference-test-403',query_type:'<img src=x onerror=alert(1)>'}});
      window.emitLogs();
    });
    await logs.getByLabel('Actividad',{exact:true}).selectOption('stores');
    assert.equal(await logs.locator('#entries > li').count(),1);
    await logs.getByText('Información técnica',{exact:true}).click();
    assert.match(await logs.locator('.technical pre').textContent(),/reference-test-403/);
    assert.equal(await logs.locator('.technical img').count(),0);
    await logs.getByLabel('Buscar en el historial',{exact:true}).fill('reference-test-403');
    assert.equal(await logs.locator('#entries > li').count(),1);
    await logs.getByLabel('Buscar en el historial',{exact:true}).fill('');
    await logs.getByLabel('Actividad',{exact:true}).selectOption('');
    await page.screenshot({path:'test-results/logs-desktop.png',fullPage:true});
    await page.setViewportSize({width:320,height:844});
    await logs.locator('[data-entry-id="store-error"] summary').click();
    assert.equal(await logs.evaluate(node=>node.scrollWidth<=node.clientWidth),true);
    await page.screenshot({path:'test-results/logs-mobile.png',fullPage:true});
    await page.evaluate(()=>{window.failLogs=true;});
    await logs.getByRole('button',{name:'Actualizar logs',exact:true}).click();
    await logs.getByRole('status').filter({hasText:'Error al cargar logs'}).waitFor();
    await page.evaluate(()=>{window.failLogs=false;});
    await logs.getByRole('button',{name:'Actualizar logs',exact:true}).click();
    await logs.getByRole('status').waitFor({state:'hidden'});
    await page.getByRole('button',{name:'Lista',exact:true}).click();
    assert.equal(await page.evaluate(()=>window.logListenerCount()),0);
    await page.evaluate(() => window.testPanel.remove());
    assert.equal(await page.evaluate(() => window.listenerCount()), 0);
    assert.deepEqual(errors, []);
    console.log("Browser checks passed: native list operations, UID, subscriptions, errors, permissions, HTML text, mobile layout and cleanup.");
  } finally {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
