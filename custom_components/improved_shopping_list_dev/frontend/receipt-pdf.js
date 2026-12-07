// Originals travel only over the authenticated HA connection, then a local Blob.
export function receiptPdfButton(hass, fields, available){
  const button=document.createElement('button');button.type='button';button.textContent='Ver ticket PDF';
  button.disabled=!available;button.dataset.locked=String(!available);
  button.title=available?'Abrir el original guardado en Home Assistant':'PDF no guardado. Puedes recuperarlo en Ajustes → Mercadona → Ticket digital.';
  button.addEventListener('click',async()=>{
    const viewer=window.open('about:blank','_blank');
    if(!viewer){button.textContent='Permite abrir la pestaña del PDF';return;}
    viewer.opener=null;viewer.document.title='Ticket PDF';viewer.document.body.textContent='Cargando ticket…';button.disabled=true;
    try{
      const result=await hass.callWS({type:'improved_shopping_list_dev/receipts/pdf',...fields});
      const bytes=Uint8Array.from(atob(result.pdf),char=>char.charCodeAt(0));
      const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
      if(viewer.closed){URL.revokeObjectURL(url);return;}
      viewer.location.replace(url);
      const cleanup=setInterval(()=>{if(viewer.closed){clearInterval(cleanup);URL.revokeObjectURL(url);}},1000);
    }catch(error){if(!viewer.closed)viewer.document.body.textContent=error.message??'No se ha podido abrir el PDF.';}
    finally{button.disabled=false;}
  });return button;
}
