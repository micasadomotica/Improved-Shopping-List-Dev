import test from 'node:test';
import assert from 'node:assert/strict';
import {receiptSearchChoice,receiptSearchDetails,receiptSearchFallback,receiptPriceMatches,cents} from '../custom_components/improved_shopping_list_dev/frontend/receipt-product-search.js';
const context={store:'mercadona',line:{description:'SALSA SALMO GOSSOS',count:2,unit_price:1.5,amount:3}};
const salmon={name:'Trozos de salmón y verduras en salsa perro adulto',url:'https://tienda.mercadona.es/product/1',price:1.5,search_complete:true};
const groups=items=>[{store:'mercadona',candidates:items}];
test('selects a unique compatible description using the unit price, in cents',()=>{
  assert.equal(receiptSearchChoice(context,groups([salmon,{...salmon,url:'other',price:3}])),salmon);
  assert.equal(cents(1.005),101);
});
test('ties, wrong store and incomplete search stay manual',()=>{
  assert.equal(receiptSearchChoice(context,groups([salmon,{...salmon,url:'other'}])),null);
  assert.equal(receiptSearchChoice({...context,store:'lidl'},groups([salmon])),null);
  assert.ok(receiptSearchChoice(context,groups([{...salmon,name:'Salsa de ternera para perro'}])));
  assert.equal(receiptSearchChoice(context,groups([{...salmon,search_complete:false}])),null);
  assert.equal(receiptSearchChoice(context,groups([{...salmon,price:3}])),null);
});
test('weighted lines and missing price stay manual',()=>{
  for(const fields of [{unit_price:null},{count:1.2},{ticket_measure_price:{price:1.5,unit:'kg'}}]){
    assert.equal(receiptSearchChoice({...context,line:{...context.line,...fields}},groups([salmon])),null);
  }
});

const milkContext={store:'mercadona',line:{description:'LLET SEMI P6',count:2,unit_price:4.98,amount:9.96}};
const milk={name:'Llet semidesnatada Hacendado',url:'https://tienda.mercadona.es/product/10381',price:4.98,search_complete:true,pack_units:6,content_quantity:6,content_unit:'l'};

test('separates P6 without translating the ticket or confusing packs purchased with pack size',()=>{
  assert.deepEqual(receiptSearchDetails(milkContext),{query:'LLET semidesnatada',packUnits:6,ambiguous:false});
  assert.equal(receiptSearchDetails(milkContext,'LECHE SEMI P 6').query,'LECHE semidesnatada');
  assert.equal(receiptSearchDetails(milkContext,'FORMATGE SEMI P3').query,'FORMATGE SEMI');
  assert.equal(receiptSearchDetails({...milkContext,store:'lidl'}).query,'LLET SEMI P6');
  const single={...milk,url:'single',price:.83,pack_units:1};
  assert.equal(receiptSearchChoice(milkContext,groups([single,milk])),milk);
  assert.equal(receiptSearchChoice({...milkContext,line:{...milkContext.line,description:'LECHE SEMI P6'}},groups([{...milk,name:'Leche semidesnatada Hacendado'}]))?.url,milk.url);
});

test('pack mismatch, unknown format, approximate price and tied candidates require Usar',()=>{
  for(const changed of [{pack_units:1},{pack_units:3},{pack_units:null},{approximate:true},{price:9.96}]){
    assert.equal(receiptSearchChoice(milkContext,groups([{...milk,...changed}])),null);
  }
  assert.equal(receiptSearchChoice(milkContext,groups([milk,{...milk,url:'other'}])),null);
  assert.equal(receiptSearchChoice(milkContext,groups([milk,{...milk,name:'Llet semidesnatada sense lactosa',url:'lactose'}])),null);
  assert.equal(receiptSearchChoice({...milkContext,line:{...milkContext.line,description:'LLET SEMI P6 P3'}},groups([milk])),null);
  assert.equal(receiptSearchChoice(milkContext,groups([{...milk,search_complete:false}])),null);
});

test('compares stated content in compatible units as well as pack count and price',()=>{
  const sized={...milkContext,line:{...milkContext.line,pack_quantity:6000,pack_unit:'ml'}};
  assert.equal(receiptSearchChoice(sized,groups([milk])),milk);
  for(const changed of [{content_quantity:1},{content_unit:'kg'},{content_quantity:null}])assert.equal(receiptSearchChoice(sized,groups([{...milk,...changed}])),null);
});

const hamContext={store:'mercadona',line:{description:'PERNIL SERRÀ SOBRE',count:1,unit_price:3.95}};
const ham={name:'Pernil serrà Incarlopsa talls',url:'https://tienda.mercadona.es/product/59124',price:3.95,packaging:'Paquet',content_quantity:.24,content_unit:'kg',search_complete:true};

test('searches the name without trailing SOBRE, keeping the packet constraint and original description',()=>{
  assert.deepEqual(receiptSearchDetails(hamContext),{query:'PERNIL SERRÀ',packUnits:null,ambiguous:false,packaging:'packet'});
  for(const description of ['PERNIL SERRÀ SOBRE','pernil serra sobre','PERNIL SERRA SOBRE P1']){
    const ctx={...hamContext,line:{...hamContext.line,description}};
    assert.equal(receiptSearchChoice(ctx,groups([{...ham,price:2.45,url:'other'},{...ham,pack_units:1}]))?.url,ham.url);
  }
  assert.equal(hamContext.line.description,'PERNIL SERRÀ SOBRE');
  assert.equal(receiptSearchChoice(hamContext,groups([ham,{...ham,name:'Cecina fumada natural talls',url:'cecina'}])),null);
  assert.equal(receiptSearchDetails(hamContext,'SALSA SOBRE PASTA').query,'SALSA SOBRE PASTA');
  assert.equal(receiptSearchDetails({...hamContext,store:'lidl'}).query,'PERNIL SERRÀ SOBRE');
  for(const packaging of ['Paquet','Paquete','Sobre'])assert.ok(receiptSearchChoice(hamContext,groups([{...ham,packaging}])));
});

test('SOBRE requires a known compatible packet, matching price and unique complete result',()=>{
  for(const changed of [{packaging:null},{packaging:'Peça'},{packaging:'Pot'},{packaging:'Paquet-2'},{price:2.45},{approximate:true},{search_complete:false}]){
    assert.equal(receiptSearchChoice(hamContext,groups([{...ham,...changed}])),null);
  }
  assert.equal(receiptSearchChoice(hamContext,groups([ham,{...ham,url:'other'}])),null);
});

const loinContext={store:'mercadona',line:{description:'LLOM EMPAPUSSAT',count:2,unit_price:2.55,amount:5.10}};
const loin={name:'Llom embotit Hacendado talls',url:'https://tienda.mercadona.es/product/86444',price:2.55,pack_units:4,content_quantity:.15,content_unit:'kg',search_complete:true};

test('empty Mercadona receipt search retries the first word only when a unit price can be compared',()=>{
  assert.equal(receiptSearchFallback(loinContext,'LLOM EMPAPUSSAT',groups([])),'LLOM');
  for(const query of ['LLOM','EL PRODUCTO','P6 LLOM'])assert.equal(receiptSearchFallback(loinContext,query,groups([])),null);
  for(const results of [[],groups([loin]),[{store:'mercadona',candidates:[],error:'Offline'}]])assert.equal(receiptSearchFallback(loinContext,'LLOM EMPAPUSSAT',results),null);
  for(const line of [{...loinContext.line,unit_price:null},{...loinContext.line,ticket_measure_price:{price:2.55,unit:'kg'}},{...loinContext.line,quantity_estimated:true}])assert.equal(receiptSearchFallback({...loinContext,line},'LLOM EMPAPUSSAT',groups([])),null);
  assert.equal(receiptSearchFallback({...loinContext,store:'lidl'},'LLOM EMPAPUSSAT',[{store:'lidl',candidates:[]}]),null);
});

test('fallback compares package price, never line total or weight rate, and prepares a unique editor candidate',()=>{
  assert.ok(receiptPriceMatches(loinContext,loin));
  for(const changed of [{price:5.10},{price:null},{price:2.54},{approximate:true}])assert.equal(receiptPriceMatches(loinContext,{...loin,...changed}),false);
  assert.equal(receiptPriceMatches({...loinContext,line:{...loinContext.line,ticket_measure_price:{price:2.55,unit:'kg'}}},loin),false);
  assert.equal(receiptSearchChoice(loinContext,[{...groups([loin])[0],fallback_query:'LLOM'}]),loin);
  // Preparing an editor does not save a permanent association.
  assert.equal(receiptSearchChoice(context,[{...groups([salmon])[0],fallback_query:'SALSA'}]),salmon);
});

test('MAXI PAVO FL finds the Catalan turkey packet by its current package price',()=>{
  const context={store:'mercadona',line:{description:'MAXI PAVO FL',count:1,unit_price:2.95}};
  const turkey={name:'Maxi gall dindi Hacendado talls fins',url:'https://tienda.mercadona.es/product/22430',price:2.95,packaging:'Paquet',content_quantity:.4,content_unit:'kg',search_complete:true};
  assert.equal(receiptSearchFallback(context,receiptSearchDetails(context).query,groups([])),'MAXI');
  const candidates=[{...turkey,name:'Maxi york Hacendado talls fins',url:'york',price:2.20},turkey,{...turkey,url:'old-price',price:3.05},{...turkey,url:'per-kg',price:7.38}];
  assert.deepEqual(candidates.filter(item=>receiptPriceMatches(context,item)),[turkey]);
  assert.equal(receiptSearchChoice(context,[{...groups([turkey])[0],fallback_query:'MAXI'}]),turkey);
});

test('FUET with approximate weight and explicit fixed piece price can be reviewed',()=>{
  const context={store:'mercadona',line:{description:'FUET ESPETEC EXTRA',count:1,unit_price:2.50}};
  const fuet={name:'Fuet espetec Hacendado',url:'https://tienda.mercadona.es/product/55108',price:2.50,approximate:true,fixed_unit_price:true};
  assert.equal(receiptSearchFallback(context,receiptSearchDetails(context).query,groups([])),'FUET');
  assert.ok(receiptPriceMatches(context,fuet));
  for(const changed of [{fixed_unit_price:false},{fixed_unit_price:undefined},{price:2.51}])assert.equal(receiptPriceMatches(context,{...fuet,...changed}),false);
  assert.equal(receiptSearchChoice(context,[{...groups([fuet])[0],fallback_query:'FUET'}]),fuet);
});

test('COQUES BLAT D MORO keeps both corn and rice cakes with the same price for review',()=>{
  const context={store:'mercadona',line:{description:'COQUES BLAT D MORO',count:1,unit_price:1.10}};
  const corn={name:'Coquetes de blat de moro Hacendado',url:'https://tienda.mercadona.es/product/14158',price:1.10,pack_units:4,content_quantity:.12,content_unit:'kg',search_complete:true};
  const rice={...corn,name:"Coquetes d'arròs Hacendado",url:'https://tienda.mercadona.es/product/14013',content_quantity:.124};
  assert.equal(receiptSearchFallback(context,receiptSearchDetails(context).query,groups([])),'COQUES');
  const candidates=[{...corn,name:"Coques d'oli Inés Rosales",url:'oil',price:2.15},corn,{...corn,url:'flavored',price:1.75},rice];
  assert.deepEqual(candidates.filter(item=>receiptPriceMatches(context,item)),[corn,rice]);
  assert.equal(receiptSearchChoice(context,[{...groups([corn,rice])[0],fallback_query:'COQUES'}]),null);
});

test('DIVERTIDA CHOC LLET filters the Catalan variants by box price, not each inner packet',()=>{
  const context={store:'mercadona',line:{description:'DIVERTIDA CHOC LLET',count:1,unit_price:1.80}};
  const chocolate={name:'Galetes Divertides xocolata amb llet Hacendado',url:'https://tienda.mercadona.es/product/52592',price:1.80,pack_units:6,content_quantity:.251,content_unit:'kg',search_complete:true};
  const cereals={...chocolate,name:'Galetes Divertides amb cereals Hacendado',url:'https://tienda.mercadona.es/product/22688',price:1.90,pack_units:10,content_quantity:.411};
  assert.equal(receiptSearchFallback(context,receiptSearchDetails(context).query,groups([])),'DIVERTIDA');
  assert.deepEqual([cereals,chocolate].filter(item=>receiptPriceMatches(context,item)),[chocolate]);
  assert.equal(receiptPriceMatches(context,{...chocolate,price:.30}),false);
  assert.equal(receiptSearchChoice(context,[{...groups([chocolate])[0],fallback_query:'DIVERTIDA'}]),chocolate);
});

test('FORMATGE RATLLAT POL recognizes powdered cheese and retrieves only a unique price match',()=>{
  const context={store:'mercadona',line:{description:'FORMATGE RATLLAT POL',count:1,unit_price:1.25}};
  const cheese={name:'Formatge en pols especial pasta barreja Hacendado',url:'https://tienda.mercadona.es/product/51151',price:1.25,search_complete:true};
  const grana={...cheese,name:'Formatge en pols grana padano Hacendado',url:'https://tienda.mercadona.es/product/51146',price:1.65};
  assert.equal(receiptSearchChoice(context,groups([cheese,grana])),cheese);
  assert.equal(receiptSearchChoice(context,groups([grana,cheese])),cheese);
  assert.equal(receiptSearchChoice(context,groups([cheese,{...grana,price:1.25}])),null);
  for(const changed of [{price:1.30},{search_complete:false}])assert.equal(receiptSearchChoice(context,groups([{...cheese,...changed}])),null);
  for(const description of ['FORMATGE RATLLAT','FORMATGE RATLLAT POL GRANA PADANO'])assert.equal(receiptSearchChoice({...context,line:{...context.line,description}},groups([cheese])),cheese);
  assert.equal(receiptSearchChoice({...context,store:'lidl'},[{store:'lidl',candidates:[cheese]}]),cheese);
  assert.equal(context.line.description,'FORMATGE RATLLAT POL');
});
