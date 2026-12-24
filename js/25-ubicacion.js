// Prueba de visita: ubicación y hora en cada visita y en las fotos + reportes (hoy / semana / mes)
const ubiOn=()=>!!lsGet('sube:ubi'),selloOn=()=>!!lsGet('sube:sello'); // opciones del usuario (apagadas por defecto)
let _ubi=null,_tIni=0,_ubiUltErr=0; // última posición conocida y momento en que se abrió la planilla

function ubiPos(maxMs=7000){
  return new Promise(res=>{
    _ubiUltErr=0;
    if(!navigator.geolocation){res(null);return;}
    let listo=false;const fin=p=>{if(!listo){listo=true;res(p);}};
    const t=setTimeout(()=>fin(_ubi&&Date.now()-_ubi.ts<10*60000?_ubi:null),maxMs);
    const ok=p=>{
      _ubi={lat:+p.coords.latitude.toFixed(6),lng:+p.coords.longitude.toFixed(6),prec:Math.round(p.coords.accuracy||0),ts:Date.now()};
      clearTimeout(t);fin(_ubi);
    };
    const fail=e=>{_ubiUltErr=(e&&e.code)||0;clearTimeout(t);fin(null);};
    navigator.geolocation.getCurrentPosition(ok,e1=>{
      if(e1&&e1.code===1){fail(e1);return;}
      navigator.geolocation.getCurrentPosition(ok,fail,{enableHighAccuracy:true,timeout:maxMs,maximumAge:30000});
    },{enableHighAccuracy:false,timeout:Math.min(4500,maxMs),maximumAge:60000});
  });
}
function distM(a,b,c,d){
  const R=6371000,r=x=>x*Math.PI/180,dl=r(c-a),dn=r(d-b);
  const h=Math.sin(dl/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(dn/2)**2;
  return Math.round(2*R*Math.asin(Math.sqrt(h)));
}
const fmtDist=m=>m<1000?m+' m':(m/1000).toFixed(1).replace('.',',')+' km';
// qué tan cerca del local se registró la visita
function ubiEstado(gps,punto){
  if(!gps) return {clase:'no',txt:'Sin ubicación registrada'};
  if(!punto||!punto.lat||!punto.lng) return {clase:'ok',txt:'Ubicación registrada'};
  const d=distM(gps.lat,gps.lng,punto.lat,punto.lng);
  if(d<=150) return {clase:'ok',txt:'✅ En el local · a '+fmtDist(d),d};
  if(d<=500) return {clase:'cerca',txt:'Cerca del local · a '+fmtDist(d),d};
  return {clase:'lejos',txt:'⚠️ Lejos del local · a '+fmtDist(d),d};
}

// al abrir la planilla de una visita: se empieza a tomar la ubicación y a contar el tiempo
function ubiAlAbrir(punto,pl){
  _tIni=Date.now();
  const b=document.getElementById('plUbi');if(!b) return;
  if(!ubiOn()){b.className='plubi';b.textContent='';return;}
  if(pl&&pl.gps){const e=ubiEstado(pl.gps,punto);b.className='plubi '+e.clase;b.textContent=e.txt;return;}
  b.className='plubi';b.textContent='Buscando tu ubicación…';
  ubiPos().then(g=>{if(curId!==(punto&&punto.id)) return;const e=ubiEstado(g,punto);b.className='plubi '+e.clase;b.textContent=e.txt;});
}
// datos que se guardan con la visita
function ubiParaVisita(punto,previa){
  const gps=previa&&previa.gps?previa.gps:(!ubiOn()?null:_ubi&&Date.now()-_ubi.ts<30*60000?{..._ubi}:null);
  const o={gps};
  if(gps&&punto&&punto.lat&&punto.lng) o.dist=distM(gps.lat,gps.lng,punto.lat,punto.lng);
  o.durMin=previa&&previa.durMin!=null?previa.durMin:(_tIni?Math.max(1,Math.round((Date.now()-_tIni)/60000)):null);
  return o;
}

// sello en la foto: fecha, hora y coordenadas
async function sellarFoto(dataUrl,punto){
  if(!selloOn()) return dataUrl;
  try{
    const g=ubiOn()?await ubiPos(4000):null;
    const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=dataUrl;});
    const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
    const x=c.getContext('2d');x.drawImage(img,0,0);
    const f=Math.max(12,Math.round(c.width/42)),l1=hoy()+' '+ahora()+(punto&&punto.nombre?' · '+punto.nombre:''),
      l2=g?''+g.lat+', '+g.lng+(g.prec?' (±'+g.prec+' m)':''):'';
    const h=l2?f*2.9:f*1.9;
    x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,c.height-h,c.width,h);
    x.fillStyle='#fff';x.font='600 '+f+'px system-ui,sans-serif';x.textBaseline='top';
    x.fillText(l1.slice(0,70),f*.6,c.height-h+f*.45);
    if(l2){x.font=f+'px system-ui,sans-serif';x.fillText(l2,f*.6,c.height-h+f*1.6);}
    return c.toDataURL('image/jpeg',.8);
  }catch(e){console.warn('sello de la foto:',e);return dataUrl;}
}

// ── Reportes
let _repPer='hoy';
function repFecha(s){const m=String(s||'').match(/(\d+)\/(\d+)\/(\d+)/);return m?new Date(+m[3]<100?2000+ +m[3]:+m[3],+m[2]-1,+m[1]):null;}
// Todas las visitas, cada una una sola vez: el mismo punto en el mismo día no se repite aunque esté en
// varias jornadas (se volvió a abrir, o la mandó también el compañero de dupla).
function repRegistros(){
  const out=new Map();
  const sumar=(h,id,v)=>{
    const p=(h.puntos||[]).find(x=>String(x.id)===String(id));
    const f=fechaDeVisita(v,h),k=id+'|'+(f?+f:''),ya=out.get(k);
    if(!ya||(ya.remoto&&!v.remoto)) out.set(k,{id,p:p||{},pl:v.planilla||{fecha:v.fecha||h.fecha},remoto:!!v.remoto,f});
  };
  [{puntos,visits,fecha:hoy()},...historial].forEach(h=>visitasDeJornada(h).forEach(([id,v])=>sumar(h,id,v)));
  return [...out.values()];
}
function repDatos(per){
  const dias={hoy:1,semana:7,mes:30,todo:36500}[per]||1,hasta=new Date();hasta.setHours(23,59,59,999);
  const desde=new Date();desde.setHours(0,0,0,0);desde.setDate(desde.getDate()-(dias-1));
  const todas=repRegistros(),r=todas.filter(x=>x.f&&x.f>=desde&&x.f<=hasta);
  const pd=new Map();r.forEach(x=>pd.set(+x.f,(pd.get(+x.f)||0)+1));
  const porDia=[...pd].sort((a,b)=>b[0]-a[0]).map(([t,n])=>({d:new Date(t),n}));
  let ultima=null;todas.forEach(x=>{if(x.f&&(!ultima||x.f>ultima)) ultima=x.f;});const nUltima=ultima?todas.filter(x=>+x.f===+ultima).length:0;
  const cerr=r.filter(x=>visitaCerrada(x.pl)).length,irr=r.filter(x=>x.pl.irr||irregsDe(x.pl).length).length;
  const conGps=r.filter(x=>x.pl.gps).length,enLocal=r.filter(x=>x.pl.dist!=null&&x.pl.dist<=150).length;
  const durs=r.map(x=>x.pl.durMin).filter(n=>n>0),prom=durs.length?Math.round(durs.reduce((a,b)=>a+b,0)/durs.length):null;
  const loc={};r.forEach(x=>{const k=x.p.localidad||'Sin localidad';loc[k]=(loc[k]||0)+1;});
  return {n:r.length,ok:r.length-cerr,cerr,irr,conGps,enLocal,prom,loc:Object.entries(loc).sort((a,b)=>b[1]-a[1]).slice(0,5),dias,porDia,ultima,nUltima};
}
function repTexto(per){
  const d=repDatos(per),tit={hoy:'hoy',semana:'últimos 7 días',mes:'últimos 30 días',todo:'todo el historial'}[per];
  return `📋 Resumen (${tit})\n✅ Visitas hechas: ${d.n}\n🔴 Cerrados / no atendidos: ${d.cerr}\n⚠️ Con irregularidades: ${d.irr}${d.conGps?`\n📍 Con ubicación: ${d.conGps} (${Math.round(d.enLocal/d.conGps*100)}% en el local)`:''}${d.prom?`\n⏱️ Tiempo promedio por visita: ${d.prom} min`:''}${d.loc.length?'\n🏘️ '+d.loc.map(([k,n])=>k+' '+n).join(' · '):''}`;
}
function renderReporte(){
  const box=document.getElementById('hReporte');if(!box) return;
  const d=repDatos(_repPer);
  const max=Math.max(1,...d.porDia.map(x=>x.n)),dato=(n,t)=>`<div><b>${n}</b><span>${t}</span></div>`;
  const cual={hoy:'hoy',semana:'en los últimos 7 días',mes:'en los últimos 30 días',todo:'en total'}[_repPer];
  box.innerHTML=`<div class="hi-res">
    <div class="hi-per">${[['hoy','Hoy'],['semana','7 días'],['mes','30 días'],['todo','Todo']].map(([k,n])=>`<button type="button" class="${_repPer===k?'on':''}" aria-pressed="${_repPer===k}" onclick="_repPer='${k}';renderReporte()">${n}</button>`).join('')}</div>
    <div class="hi-n"><b>${d.n}</b><span>${d.n===1?'visita hecha':'visitas hechas'} ${cual}</span></div>
    ${!d.n?(d.ultima?`<p class="hi-ult">Tu último día fue el <b>${diaLargo(d.ultima).toLowerCase()}</b>, con ${nVis(d.nUltima)}.</p>`:'<p class="hi-ult">Cuando hagas tu primera visita, la vas a ver acá.</p>'):''}
    ${d.n?`<div class="hi-g">${dato(d.cerr,d.cerr===1?'cerrado':'cerrados')}${dato(d.irr,'con problemas')}${dato(d.conGps?Math.round(d.enLocal/d.conGps*100)+'%':'–','en el local')}${dato(d.prom?d.prom+' min':'–','por visita')}</div>`:''}
    ${_repPer!=='hoy'&&d.porDia.length?`<div class="hi-dd">${d.porDia.slice(0,10).map(x=>`<div><span>${x.d.toLocaleDateString('es-AR',{weekday:'short'}).replace('.','')} ${diaCorto(x.d)}</span><i><em style="width:${Math.max(4,Math.round(x.n/max*100))}%"></em></i><b>${x.n}</b></div>`).join('')}${d.porDia.length>10?`<small>y ${d.porDia.length-10} ${d.porDia.length===11?'día':'días'} más</small>`:''}</div>`:''}
    ${d.n&&d.loc.length>1?`<p class="hi-ult">${d.loc.map(([k,n])=>escapeHtml(k)+' <b>'+n+'</b>').join(' · ')}</p>`:''}
    ${d.n?`<button type="button" class="btn bd" onclick="repCompartir()">${IC('upload')} Compartir resumen</button>`:''}
  </div>`;
}
async function repCompartir(){
  const t=repTexto(_repPer);
  try{if(navigator.share){await navigator.share({title:'Resumen de visitas',text:t});return;}}catch(e){if(e&&e.name==='AbortError') return;}
  try{await navigator.clipboard.writeText(t);showToast('Resumen copiado ✓');}catch(e){showToast('No se pudo compartir',true);}
}

// opciones (en el perfil)
async function optUbiCambio(on){
  lsSet('sube:ubi',on);
  if(on){
    showToast('Activado: buscando tu ubicación…');
    const g=await ubiPos(9000);
    if(!g){
      if(_ubiUltErr===1) proxMostrarAyudaPermiso();
      else showToast('No se detectó señal GPS todavía (probá afuera o activá Ubicación del celular)',true);
    }
  }
}
function optSelloCambio(on){lsSet('sube:sello',on);showToast(on?'Las fotos nuevas llevan fecha y hora':'Sello desactivado');}

// ── Rubro / tipo de negocio del punto (también lo recupera del Excel ya guardado sin reimportar)
const _RX_RUBRO=/^(rubro|actividad|subrubro|giro|categor[ií]a|ramo|clase|tipo\s*(de\s*)?(negocio|comercio|local|establecimiento))$/i;
let _rubExcelTs=null,_rubExcelMap=null;
function rubroDesdeExcel(id){
  if(id==null) return '';
  const ex=lsGet('sube:excel');
  if(!ex||!Array.isArray(ex.aoa)||ex.aoa.length<2) return '';
  if(_rubExcelTs!==ex.ts||!_rubExcelMap){
    _rubExcelTs=ex.ts;_rubExcelMap=new Map();
    const cab=(ex.aoa[0]||[]).map(h=>String(h==null?'':h).trim());
    let cId=ex.cols&&ex.cols.id>=0?ex.cols.id:cab.findIndex(h=>/^(ubicaci[oó]n\s*id|id)$/i.test(h));if(cId<0) cId=0;
    const cRub=cab.findIndex(h=>_RX_RUBRO.test(h));
    if(cRub>=0){
      for(let i=1;i<ex.aoa.length;i++){
        const r=ex.aoa[i]||[];const k=String(r[cId]==null?'':r[cId]).trim();const v=String(r[cRub]==null?'':r[cRub]).trim();
        if(k&&v) _rubExcelMap.set(k,v);
      }
    }
  }
  return _rubExcelMap.get(String(id).trim())||'';
}
function rubroSoloDePunto(p){return String((p&&p.rubro)||rubroDesdeExcel(p&&p.id)||(p&&p.tipo)||'').trim();}
function rubroDePunto(p){
  const r=String((p&&p.rubro)||rubroDesdeExcel(p&&p.id)||'').trim();
  const t=String((p&&p.tipo)||'').trim();
  if(r&&t&&r.toLowerCase()!==t.toLowerCase()) return r+' · '+t;
  return r||t;
}

// ── Aviso automático al acercarse (≤160 m) a un punto de la ruta
const PROX_M=160,PROX_SALIR_M=300,PROX_COOLDOWN_MS=5*60000;
const proxOn=()=>lsGet('sube:prox')!==false; // activado por defecto
let _proxWatch=null,_proxEstado='off',_proxCercano=null,_proxUltimoFixTs=0,_proxGuard=null,_proxReintento=null,_proxAudio=null,_proxAlta=true,_proxPermInit=false;
const _proxAvisados=new Map();

function _proxDesbloquearAudio(){
  try{
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC) return;
    if(!_proxAudio) _proxAudio=new AC();
    if(_proxAudio.state==='suspended') _proxAudio.resume().catch(()=>{});
  }catch(e){}
}
if(typeof document!=='undefined'&&document.addEventListener){
  ['pointerdown','click','touchstart'].forEach(ev=>document.addEventListener(ev,_proxDesbloquearAudio,{once:true,passive:true}));
}
function proxSonar(){
  try{
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC) return;
    if(!_proxAudio) _proxAudio=new AC();
    if(_proxAudio.state==='suspended') _proxAudio.resume().catch(()=>{});
    const t0=_proxAudio.currentTime;
    [[880,0,0.14],[1175,0.16,0.14]].forEach(([freq,off,dur])=>{
      const osc=_proxAudio.createOscillator(),gain=_proxAudio.createGain();
      osc.type='sine';osc.frequency.setValueAtTime(freq,t0+off);
      gain.gain.setValueAtTime(0.001,t0+off);
      gain.gain.exponentialRampToValueAtTime(0.22,t0+off+0.02);
      gain.gain.exponentialRampToValueAtTime(0.001,t0+off+dur);
      osc.connect(gain);gain.connect(_proxAudio.destination);
      osc.start(t0+off);osc.stop(t0+off+dur+0.02);
    });
  }catch(e){}
}

function proxMarcarVisto(id){_proxAvisados.set(String(id),{ts:Date.now(),lejos:false});}
function proxFueAvisadoReciente(id){
  const st=_proxAvisados.get(String(id));
  return !!st&&(!st.lejos||(Date.now()-st.ts)<PROX_COOLDOWN_MS);
}

const _esIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent||'');

function renderProxBar(){
  const bar=document.getElementById('proxBar');if(!bar) return;
  const faltan=typeof faltanVisitar==='function'?faltanVisitar():[];
  if(!proxOn()||!faltan.length){bar.style.display='none';return;}
  bar.style.display='flex';
  let bg='var(--bg-2)',bd='var(--line-2)',col='var(--text)',tx='',ac='';
  if(_proxEstado==='denegado'){
    bg='rgba(245,158,11,.14)';bd='rgba(245,158,11,.5)';col='#b45309';
    tx='Activá el GPS para saber qué punto tenés cerca';
  }else if(_proxEstado==='esperando'){
    bg='rgba(59,130,246,.12)';bd='rgba(59,130,246,.45)';col='#1d4ed8';
    tx='Tocá acá para activar el GPS';
  }else if(_proxEstado==='activo'&&_proxCercano){
    const {p,d}=_proxCercano;
    const acc=typeof dpEsNavegante==='function'&&dpEsNavegante()?'tocá para avisar':'tocá para abrir';
    tx='Cerca: '+titPunto(p)+' · '+fmtDist(d);ac=acc.replace('tocá para ','');
    if(d<=PROX_M){bg='rgba(16,185,129,.15)';bd='rgba(16,185,129,.55)';col='#047857';}
    else if(d<=350){bg='rgba(59,130,246,.12)';bd='rgba(59,130,246,.45)';col='#1d4ed8';}
  }else{
    tx='Buscando tu ubicación…';
  }
  bar.style.background=bg;bar.style.borderColor=bd;bar.style.color=col;
  bar.innerHTML=IC('nav','flex:none')+'<span class="pb-t">'+escapeHtml(tx)+'</span>'+(ac?'<span class="pb-a">'+escapeHtml(ac[0].toUpperCase()+ac.slice(1))+' ›</span>':'');
}

function proxDetener(){
  if(_proxWatch!==null&&navigator.geolocation){try{navigator.geolocation.clearWatch(_proxWatch);}catch(e){}}
  _proxWatch=null;
  if(_proxGuard){clearInterval(_proxGuard);_proxGuard=null;}
  if(_proxReintento){clearTimeout(_proxReintento);_proxReintento=null;}
  if(_proxEstado!=='denegado') _proxEstado='off';
  _proxCercano=null;
  renderProxBar();
}
function proxReiniciar(){_proxAvisados.clear();_proxCercano=null;_proxUltimoFixTs=0;proxActualizar();renderProxBar();}

function proxMostrarAyudaPermiso(err){
  const det=err?'\n\n(Detalle: código '+err.code+(err.message?' · '+err.message:'')+')':'';
  const pasos=_esIOS()
    ?'Esta app instalada usa los permisos de Safari (no aparece como "LogiMap" en Ajustes).\n\n'
      +'1) Ajustes → Privacidad y seguridad → Localización → Sitios web de Safari → «Al usar la app» (y activá «Ubicación precisa»).\n'
      +'2) Ajustes → Apps → Safari → Ubicación (en iOS anterior: Ajustes → Safari → Ubicación) → cambiá de «Preguntar» a «Permitir».\n'
      +'3) Cerrá LogiMap deslizando hacia arriba (multitarea) y volvé a abrirla.'+det
    :'En Android: mantené apretado el ícono de LogiMap → Información de la app → Permisos → Ubicación → Permitir.\n\nSi la usás desde Chrome: tocá el ícono a la izquierda de la dirección → Permisos → Ubicación → Permitir.'+det;
  mostrarDlgEnvio(
    '📍 El permiso de ubicación quedó bloqueado en este celular (una vez bloqueado, el navegador no vuelve a preguntar solo).\n\n'+pasos,
    [
      {txt:'Ya lo activé · Probar ahora',cls:'ba',fn:()=>proxForzarPedido()},
      {txt:'Recargar app',cls:'bd',fn:()=>location.reload()},
      {txt:'Cerrar',cls:'bd'}
    ]
  );
}

function proxIniciarWatch(porToque){
  if(_proxWatch!==null&&navigator.geolocation){try{navigator.geolocation.clearWatch(_proxWatch);}catch(e){}_proxWatch=null;}
  if(_proxEstado==='off'||_proxEstado==='error'||_proxEstado==='esperando'||porToque) _proxEstado='buscando';
  renderProxBar();
  _proxWatch=navigator.geolocation.watchPosition(
    pos=>proxEvaluar(pos.coords.latitude,pos.coords.longitude,pos.coords.accuracy,pos.coords.heading),
    err=>{
      if(err&&err.code===1){
        lsDel('sube:proxok');_proxEstado='denegado';proxDetener();
        if(porToque) proxMostrarAyudaPermiso(err);
        return;
      }
      if(err&&(err.code===2||err.code===3)){
        if(_proxWatch!==null&&navigator.geolocation){try{navigator.geolocation.clearWatch(_proxWatch);}catch(e){}}
        _proxWatch=null;_proxAlta=!_proxAlta;_proxEstado='buscando';renderProxBar();
        if(!_proxReintento) _proxReintento=setTimeout(()=>{_proxReintento=null;proxActualizar();},3000);
      }
    },
    {enableHighAccuracy:_proxAlta,maximumAge:3000,timeout:12000}
  );
}

function proxForzarPedido(){
  _proxDesbloquearAudio();
  if(!navigator.geolocation||!window.isSecureContext){showToast('Este navegador no permite ubicación',true);return;}
  proxIniciarWatch(true);
}
function proxBarClick(){
  _proxDesbloquearAudio();
  if(_proxEstado!=='activo'||!_proxCercano){proxForzarPedido();return;}
  if(typeof dpEsNavegante==='function'&&dpEsNavegante()) dpAvisarParada(_proxCercano.p.id);
  else openPl(_proxCercano.p.id);
}

// Con el mapa abierto hace falta el GPS aunque no queden visitas o el aviso esté apagado
const proxHaceFalta=()=>(proxOn()&&typeof faltanVisitar==='function'&&faltanVisitar().length>0)||(!!mapa&&_tabPos===2&&!document.hidden);
// El iPhone deja de mandar la ubicación cuando la app vuelve de atrás (Maps, WhatsApp, pantalla apagada) y no avisa: hay que pedirla de nuevo
let _proxDespTs=0;
function proxDespertar(){
  if(document.hidden||_proxWatch===null||_proxEstado==='denegado'||!navigator.geolocation||Date.now()-_proxDespTs<4000) return;
  _proxDespTs=Date.now();_proxAlta=true;gpsAnotar('GPS pedido de nuevo');proxIniciarWatch(false);
}
function proxEvaluar(lat,lng,acc,heading){
  _proxUltimoFixTs=Date.now();
  _proxEstado='activo';
  if(!lsGet('sube:proxok')) lsSet('sube:proxok',true);
  _ubi={lat:+lat.toFixed(6),lng:+lng.toFixed(6),prec:Math.round(acc||0),heading:Number.isFinite(heading)?heading:(_ubi&&_ubi.heading!=null?_ubi.heading:null),ts:Date.now()};
  if(typeof _ultimaUbic!=='undefined') _ultimaUbic={lat,lng};
  if(typeof actualizarAutoMapa==='function') actualizarAutoMapa(lat,lng,acc,heading);
  const faltan=typeof faltanVisitar==='function'?faltanVisitar():[];
  if(!proxHaceFalta()){proxDetener();return;}
  if(typeof llegadaMover==='function') llegadaMover(lat,lng);
  for(const [id,st] of _proxAvisados.entries()){
    const p=faltan.find(x=>String(x.id)===id);
    if(p&&distM(lat,lng,p.lat,p.lng)>PROX_SALIR_M) st.lejos=true;
  }
  let masCerca=null,mejor=null;
  const precOk=!(acc&&acc>250);
  for(const p of faltan){
    const d=distM(lat,lng,p.lat,p.lng);
    if(!masCerca||d<masCerca.d) masCerca={p,d,acc};
    if(precOk&&!proxFueAvisadoReciente(p.id)&&d<=PROX_M&&(!mejor||d<mejor.d)) mejor={p,d};
  }
  _proxCercano=masCerca;
  renderProxBar();
  if(!mejor||!proxOn()) return;
  if(typeof dpEsNavegante==='function'&&dpEsNavegante()){
    proxMarcarVisto(mejor.p.id);
    proxSonar();
    try{if(navigator.vibrate)navigator.vibrate([180,80,180]);}catch(e){}
    if(typeof enviarNotif==='function') enviarNotif('📍 Llegando: '+titPunto(mejor.p),'A '+fmtDist(mejor.d)+(subPunto(mejor.p)?' · '+subPunto(mejor.p):''),'prox-'+mejor.p.id,mejor.p.id);
    if(typeof dpAvisarParadaAuto==='function') dpAvisarParadaAuto(mejor.p.id,titPunto(mejor.p),mejor.d,rubroDePunto(mejor.p));
    return;
  }
  const abierto=document.querySelector('.ov.show, .dlg.show, .firma-full.show');
  if(abierto){
    if(document.getElementById('ov').classList.contains('show')&&curId===mejor.p.id) proxMarcarVisto(mejor.p.id);
    return;
  }
  proxMarcarVisto(mejor.p.id);
  proxSonar();
  try{if(navigator.vibrate)navigator.vibrate([180,80,180]);}catch(e){}
  if(typeof enviarNotif==='function') enviarNotif('📍 Estás llegando: '+titPunto(mejor.p),'A '+fmtDist(mejor.d)+(subPunto(mejor.p)?' · '+subPunto(mejor.p):''),'prox-'+mejor.p.id,mejor.p.id);
  if(dupla()) avisoParada(mejor.p,'Estás llegando',fmtDist(mejor.d));else llegadaAvisar(mejor.p,mejor.d);
}

function proxVigilarPermiso(){
  if(_proxPermInit||!navigator.permissions||!navigator.permissions.query) return;
  _proxPermInit=true;
  navigator.permissions.query({name:'geolocation'}).then(st=>{
    if(st.state==='denied'){_proxEstado='denegado';renderProxBar();}
    st.onchange=()=>{
      if(st.state==='granted'){_proxEstado='buscando';proxActualizar(true);}
      else if(st.state==='denied'){lsDel('sube:proxok');_proxEstado='denegado';proxDetener();}
    };
  }).catch(()=>{});
}

function proxActualizar(forzar){
  if(!navigator.geolocation||!window.isSecureContext||!proxHaceFalta()){
    proxDetener();return;
  }
  if(_esIOS()&&!forzar&&!lsGet('sube:proxok')){
    _proxEstado='esperando';renderProxBar();return;
  }
  proxVigilarPermiso();
  if(forzar||_proxWatch===null) proxIniciarWatch(!!forzar);
  else renderProxBar();
  if(!_proxGuard){
    _proxGuard=setInterval(()=>{
      if(document.hidden||_proxEstado==='denegado'||!proxHaceFalta()) return;
      if(_proxWatch===null) proxActualizar();
      if(_proxEstado==='activo'&&Date.now()-Math.max(_proxUltimoFixTs,_proxDespTs)>9000&&navigator.geolocation){
        proxDespertar();
        navigator.geolocation.getCurrentPosition(
          pos=>proxEvaluar(pos.coords.latitude,pos.coords.longitude,pos.coords.accuracy,pos.coords.heading),
          ()=>{},
          {enableHighAccuracy:true,maximumAge:2000,timeout:8000}
        );
      }
    },5000);
  }
}

function optProxCambio(on){
  lsSet('sube:prox',on);
  if(on&&_proxEstado==='denegado') _proxEstado='buscando';
  proxActualizar(on);
  renderProxBar();
  showToast(on?'Aviso automático al llegar activado (160 m) ✓':'Aviso automático al llegar desactivado');
}

function notifOn(){
  return !!lsGet('sube:notif');
}

function enviarNotif(titulo,cuerpo,tag,puntoId){
  if(!notifOn()||typeof Notification==='undefined'||Notification.permission!=='granted') return false;
  const opts={body:cuerpo||'',tag:tag||'rutavisas',icon:'icons/icon-192.png',badge:'icons/icon-192.png',data:{puntoId:puntoId||null}};
  try{
    if(navigator.serviceWorker&&navigator.serviceWorker.ready){
      navigator.serviceWorker.ready.then(reg=>{
        if(reg&&typeof reg.showNotification==='function') return reg.showNotification(titulo,opts);
        new Notification(titulo,opts);
      }).catch(()=>{try{new Notification(titulo,opts);}catch(e){}});
      return true;
    }
  }catch(e){}
  try{new Notification(titulo,opts);return true;}catch(e){return false;}
}

function optNotifCambio(on){
  const cb=document.getElementById('optNotif');
  if(!on){
    lsSet('sube:notif',false);
    showToast('Notificaciones desactivadas');
    return;
  }
  if(typeof Notification==='undefined'){
    lsSet('sube:notif',false);
    if(cb) cb.checked=false;
    showToast('Este navegador no soporta notificaciones',true);
    return;
  }
  if(Notification.permission==='granted'){
    lsSet('sube:notif',true);
    showToast('Notificaciones activadas ✓');
    return;
  }
  if(Notification.permission==='denied'){
    lsSet('sube:notif',false);
    if(cb) cb.checked=false;
    showToast('Tenés bloqueadas las notificaciones para este sitio en el navegador',true);
    return;
  }
  Notification.requestPermission().then(res=>{
    const ok=res==='granted';
    lsSet('sube:notif',ok);
    if(cb) cb.checked=ok;
    showToast(ok?'Notificaciones activadas ✓':'Permiso de notificaciones denegado',!ok);
  }).catch(()=>{
    lsSet('sube:notif',false);
    if(cb) cb.checked=false;
  });
}
