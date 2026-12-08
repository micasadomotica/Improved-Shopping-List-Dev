// Price and format matching prepares an editable receipt product, never saves it.
const ignored=new Set(['de','del','la','el','en','con','y','i','per','para','a','al','los','las','un','una','uds','ud','g','kg','ml','l']);
export const cents=value=>typeof value==='number'&&Number.isFinite(value)&&value>0?Math.round((value+Number.EPSILON)*100):null;

// One bounded retry for empty receipt searches, never for connection errors.
export function receiptSearchFallback(context,query,groups){
  if(context?.store!=='mercadona'||receiptUnitPrice(context)===null)return null;
  const group=groups.find(group=>group.store===context.store);
  if(!group||group.error||group.candidates.length)return null;
  const words=query.trim().split(/\s+/),first=words[0];
  return words.length>1&&/^\p{L}{3,}$/u.test(first)&&!ignored.has(first.toLowerCase())?first:null;
}

function receiptUnitPrice(context){
  const line=context?.line;
  if(!line||line.ticket_measure_price||line.manual_measure_price||line.quantity_estimated||!Number.isInteger(line.count)||line.count<1)return null;
  return cents(line.unit_price);
}

export function receiptPriceMatches(context,item){
  const price=receiptUnitPrice(context);
  return price!==null&&(!item.approximate||item.fixed_unit_price===true)&&cents(item.price)===price;
}

// Separate receipt shorthand from the words sent to the store. Keep format
// constraints for matching; P6 is six items per pack, not six packs purchased.
export function receiptSearchDetails(context, description=context?.line?.description){
  let query=String(description??'').trim();
  if(context?.store!=='mercadona')return {query,packUnits:null,ambiguous:false};
  const packs=[...query.matchAll(/\bP\s*([1-9]\d{0,2})\b/gi)].map(match=>Number(match[1]));
  query=query.replace(/\bP\s*[1-9]\d{0,2}\b/gi,' ');
  // A trailing SOBRE is receipt packaging shorthand. Keep it as a constraint,
  // not a required word in the catalog name. Do not remove the preposition.
  const packaging=/\s+SOBRE\s*$/i.test(query)?'packet':null;
  if(packaging)query=query.replace(/\s+SOBRE\s*$/i,'');
  if(/\b(llet|leche)\b/i.test(query))query=query.replace(/\bsemi\b/gi,'semidesnatada');
  const units=new Set(packs);
  return {query:query.replace(/\s+/g,' ').trim(),packUnits:units.size===1?packs[0]:null,ambiguous:units.size>1,...(packaging?{packaging}:{})};
}

const measures={kg:['mass',1],g:['mass',.001],gr:['mass',.001],l:['volume',1],ml:['volume',.001],cl:['volume',.01]};
function compatibleFormat(line,item,packUnits,packaging){
  if(item.approximate&&item.fixed_unit_price!==true)return false;
  if(packUnits!==null&&item.pack_units!==packUnits)return false;
  if(packaging==='packet'&&!/^(paquet|paquete|sobre)$/i.test(String(item.packaging??'').trim()))return false;
  if(line.pack_quantity!=null){
    const wanted=measures[line.pack_unit],found=measures[item.content_unit];
    if(!wanted||!found||wanted[0]!==found[0]||!Number.isFinite(item.content_quantity))return false;
    if(Math.abs(line.pack_quantity*wanted[1]-item.content_quantity*found[1])>1e-6)return false;
  }
  return true;
}

export function receiptSearchChoice(context, groups){
  const line=context?.line;if(!line)return null;
  // A weighed line's rate or paid total is not the price of one package.
  const price=receiptUnitPrice(context);if(price===null)return null;
  const group=groups.find(g=>g.store===context.store);
  if(!group||group.error||group.candidates.some(item=>item.search_complete===false))return null;
  const {query,packUnits,packaging,ambiguous}=receiptSearchDetails(context);
  if(ambiguous)return null;
  // This only prepares the editor, never saves a product or a permanent link.
  // Server-side automatic creation additionally verifies the description.
  if(!query)return null;
  const matches=[...new Map(group.candidates.filter(item=>{
    return cents(item.price)===price&&compatibleFormat(line,item,packUnits,packaging);
  }).map(item=>[item.url,item])).values()];
  return matches.length===1?matches[0]:null;
}
