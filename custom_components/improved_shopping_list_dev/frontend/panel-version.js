// Keep the build version literal: reading it from HA would hide a cached bundle.
export const PANEL_VERSION = '0.92.0';

export class PanelVersionNotice {
  constructor(host, getHass) {
    this.host=host;this.getHass=getHass;this.generation=0;
    this.visibility=()=>{if(document.visibilityState==='visible')void this.check();};
  }
  start(){
    this.stop();this.active=true;
    document.addEventListener('visibilitychange',this.visibility);
    this.timer=setInterval(this.visibility,60000);void this.check();
  }
  stop(){this.active=false;this.generation++;clearInterval(this.timer);document.removeEventListener('visibilitychange',this.visibility);}
  async check(){
    const hass=this.getHass();if(!this.active||!hass?.callWS||this.pending)return;
    const generation=this.generation;this.pending=true;
    try{
      const {version}=await hass.callWS({type:'improved_shopping_list_dev/panel_version'});
      if(!this.active||generation!==this.generation)return;
      if(!this.banner){
        const banner=document.createElement('aside');banner.id='panel-version-notice';banner.role='status';banner.hidden=true;
        banner.style.cssText='padding:14px 20px;background:#fff3cd;color:#3b3000;display:flex;gap:12px;align-items:center;flex-wrap:wrap';
        const message=document.createElement('span'),button=document.createElement('button');button.textContent='Recargar panel';button.type='button';
        button.style.cssText='padding:8px 14px;cursor:pointer';
        button.addEventListener('click',()=>{if(window.confirm('Se recargará el panel. Guarda antes los cambios que quieras conservar. ¿Continuar?'))window.location.reload();});
        banner.append(message,button);this.host.shadowRoot.prepend(banner);this.banner=banner;
      }
      const different=typeof version==='string'&&version!==PANEL_VERSION;
      this.banner.hidden=!different;this.banner.style.display=different?'flex':'none';
      this.banner.firstChild.textContent=`Este panel tiene cargada la versión ${PANEL_VERSION}. Home Assistant está usando la ${version}. Recarga para usar la versión instalada.`;
    }catch{/* Old backends and temporary disconnections must not block the panel. */}
    finally{this.pending=false;}
  }
}
