// Conservative description matching for printed ES/CA receipt abbreviations.
const aliases={salmo:'salmon',gossos:'perro',gos:'perro',perros:'perro',gats:'gato',gat:'gato',gatos:'gato',vedella:'ternera',pollastre:'pollo',gall:'pollo',llet:'leche',formatge:'queso',blanc:'blanco',negre:'negro',cuinar:'cocinar',batre:'montar',patates:'patata',patatas:'patata',tomaquet:'tomate'};
const ignored=new Set(['de','del','la','el','en','con','y','i','per','para','a','al','los','las','un','una','uds','ud','g','kg','ml','l']);
const tokens=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[^a-z0-9]+/).filter(t=>t&&!ignored.has(t)).map(t=>aliases[t]??t);
export const cents=value=>typeof value==='number'&&Number.isFinite(value)&&value>0?Math.round((value+Number.EPSILON)*100):null;

export function receiptSearchChoice(context, groups){
  const line=context?.line;if(!line)return null;
  // A weighed line's rate or paid total is not the price of one package.
  if(line.ticket_measure_price||line.manual_measure_price||line.quantity_estimated||!Number.isInteger(line.count)||line.count<1)return null;
  const price=cents(line.unit_price);if(price===null)return null;
  const group=groups.find(g=>g.store===context.store);
  if(!group||group.error||group.candidates.some(item=>item.search_complete===false))return null;
  const matches=[...new Map(group.candidates.filter(item=>cents(item.price)===price).map(item=>[item.url,item])).values()];
  if(matches.length!==1)return null;
  const candidate=matches[0],wanted=[...new Set(tokens(line.description))],found=new Set(tokens(candidate.name));
  // Short/ambiguous descriptions require the explicit Usar action.
  if(wanted.length<2||!wanted.every(token=>found.has(token)))return null;
  return candidate;
}
