import test from 'node:test';
import assert from 'node:assert/strict';
import {receiptSearchChoice,receiptSearchDetails,cents} from '../custom_components/improved_shopping_list_dev/frontend/receipt-product-search.js';
const context={store:'mercadona',line:{description:'SALSA SALMO GOSSOS',count:2,unit_price:1.5,amount:3}};
const salmon={name:'Trozos de salmón y verduras en salsa perro adulto',url:'https://tienda.mercadona.es/product/1',price:1.5,search_complete:true};
const groups=items=>[{store:'mercadona',candidates:items}];
test('selects a unique compatible description using the unit price, in cents',()=>{
  assert.equal(receiptSearchChoice(context,groups([salmon,{...salmon,url:'other',price:3}])),salmon);
  assert.equal(cents(1.005),101);
});
test('same price, wrong store, unrelated description and incomplete search stay manual',()=>{
  assert.equal(receiptSearchChoice(context,groups([salmon,{...salmon,url:'other'}])),null);
  assert.equal(receiptSearchChoice({...context,store:'lidl'},groups([salmon])),null);
  assert.equal(receiptSearchChoice(context,groups([{...salmon,name:'Salsa de ternera para perro'}])),null);
  assert.equal(receiptSearchChoice(context,groups([{...salmon,search_complete:false}])),null);
  assert.equal(receiptSearchChoice(context,groups([{...salmon,price:3}])),null);
});
test('weighted lines, missing price and ambiguous one-word descriptions stay manual',()=>{
  for(const fields of [{unit_price:null},{count:1.2},{ticket_measure_price:{price:1.5,unit:'kg'}},{description:'SALSA'}]){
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
  for(const changed of [{pack_units:1},{pack_units:3},{pack_units:null},{approximate:true},{price:9.96},{name:'Llet desnatada Hacendado'}]){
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
