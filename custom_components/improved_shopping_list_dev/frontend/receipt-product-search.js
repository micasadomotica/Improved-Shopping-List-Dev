// Conservative description matching for printed ES/CA receipt abbreviations.
const aliases={salmo:'salmon',gossos:'perro',gos:'perro',perros:'perro',gats:'gato',gat:'gato',gatos:'gato',vedella:'ternera',pollastre:'pollo',gall:'pollo',llet:'leche',formatge:'queso',blanc:'blanco',negre:'negro',cuinar:'cocinar',batre:'montar',patates:'patata',patatas:'patata',tomaquet:'tomate'};
const ignored=new Set(['de','del','la','el','en','con','y','i','per','para','a','al','los','las','un','una','uds','ud','g','kg','ml','l']);
const tokens=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[^a-z0-9]+/).filter(t=>t&&!ignored.has(t)).map(t=>aliases[t]??t);
export const cents=value=>typeof value==='number'&&Number.isFinite(value)&&value>0?Math.round((value+Number.EPSILON)*100):null;

// Separate receipt shorthand from the words sent to the store. Keep format
// constraints for matching; P6 is six items per pack, not six packs purchased.
export function receiptSearchDetails(context, description=context?.line?.description){
  let query=String(description??'').trim();
  if(context?.store!=='mercadona')return {query,packUnits:null,ambiguous:false};
  const packs=[...query.matchAll(/\bP\s*([1-9]\d{0,2})\b/gi)].map(match=>Number(match[1]));
  query=query.replace(/\bP\s*[1-9]\d{0,2}\b/gi,' ');
  if(/\b(llet|leche)\b/i.test(query))query=query.replace(/\bsemi\b/gi,'semidesnatada');
  const units=new Set(packs);
  return {query:query.replace(/\s+/g,' ').trim(),packUnits:units.size===1?packs[0]:null,ambiguous:units.size>1};
}

const measures={kg:['mass',1],g:['mass',.001],gr:['mass',.001],l:['volume',1],ml:['volume',.001],cl:['volume',.01]};
function compatibleFormat(line,item,packUnits){
  if(item.approximate)return false;
  if(packUnits!==null&&item.pack_units!==packUnits)return false;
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
  if(line.ticket_measure_price||line.manual_measure_price||line.quantity_estimated||!Number.isInteger(line.count)||line.count<1)return null;
  const price=cents(line.unit_price);if(price===null)return null;
  const group=groups.find(g=>g.store===context.store);
  if(!group||group.error||group.candidates.some(item=>item.search_complete===false))return null;
  const {query,packUnits,ambiguous}=receiptSearchDetails(context);
  if(ambiguous)return null;
  const wanted=[...new Set(tokens(query))];
  // Short/ambiguous descriptions require the explicit Usar action.
  if(wanted.length<2)return null;
  const matches=[...new Map(group.candidates.filter(item=>{
    const found=new Set(tokens(item.name));
    return cents(item.price)===price&&compatibleFormat(line,item,packUnits)&&wanted.every(token=>found.has(token));
  }).map(item=>[item.url,item])).values()];
  return matches.length===1?matches[0]:null;
}
