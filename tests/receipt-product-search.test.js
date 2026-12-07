import test from 'node:test';
import assert from 'node:assert/strict';
import {receiptSearchChoice,cents} from '../custom_components/improved_shopping_list_dev/frontend/receipt-product-search.js';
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
