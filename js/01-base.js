// Constantes, fechas, almacenamiento, estado y fotos (IndexedDB)
// ── CONSTANTES
const CN_SUBE=["DOMICILIO INEXISTENTE","COMERCIO CERRADO","NO COMERCIALIZA SUBE","SIN SERVICIO DE CARGA","COBRO ADICIONAL","NO ENTREGA TICKET","TICKET CON OTRA DIRECCIÓN","SIN SEÑALÉTICA"];
const VN_SUBE=["COBRO ADICIONAL EN LA VENTA","SIN STOCK DE TARJETAS"];
// Listas activas (cambian según la planilla en uso: ver js/19-plantilla.js)
let CN=CN_SUBE.slice(),VN=VN_SUBE.slice(),TIT_A='Irregularidad de Carga',TIT_B='Irregularidad en la Venta';

// ── HELPERS FECHA
function hoy(){return new Date().toLocaleDateString('es-AR');}
function ahora(){return new Date().toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'});}

// ── STORAGE (localStorage con prefijo)
const SK_ORDEN='sube:orden';
// ícono de línea de la app (los símbolos están en index.html)
const IC=(n,st)=>'<svg class="ico" aria-hidden="true" style="vertical-align:-3px;'+(st||'')+'"><use href="#i-'+n+'"/></svg>';
// ── Datos sanos: lo guardado puede venir de una copia dañada, de otro celular o de una versión vieja.
// Todo lo que entra pasa por acá: lo que no se entiende se descarta y la app siempre abre.
const idVisible=id=>/^EJEMPLO-/.test(id)?'':String(id); // el código de los puntos de ejemplo no se muestra
const esObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const soloObj=a=>Array.isArray(a)?a.filter(esObj):[];
const enTexto=v=>v==null||typeof v==='object'?'':String(v);
const enIds=a=>Array.isArray(a)?a.filter(x=>typeof x==='string'||typeof x==='number').map(String):[];
function puntosSanos(a){
  const num=v=>v==null||v===''||!Number.isFinite(+v)?null:+v,vistos=new Set();let n=1;
  return soloObj(a).map(p=>{
    let id=enTexto(p.id).trim();if(!id||vistos.has(id)){while(vistos.has('P'+n)) n++;id='P'+n;}vistos.add(id);
    const lat=num(p.lat),lng=num(p.lng),va=lat!==null&&lng!==null&&Math.abs(lat)<=90&&Math.abs(lng)<=180;
    return {...p,id,nombre:enTexto(p.nombre)||enTexto(p.dir)||'Sin nombre',dir:enTexto(p.dir),localidad:enTexto(p.localidad),tipo:enTexto(p.tipo),rubro:enTexto(p.rubro),obs:enTexto(p.obs),lat:va?lat:null,lng:va?lng:null,geoErr:p.geoErr?enTexto(p.geoErr):null};
  });
}
function visitasSanas(o){
  const r={};if(esObj(o)) for(const [id,v] of Object.entries(o)) if(esObj(v)) r[id]=v.planilla&&!esObj(v.planilla)?{...v,planilla:undefined}:v;
  return r;
}
const historialSano=a=>soloObj(a).filter(h=>Array.isArray(h.puntos)||esObj(h.visits)).map(h=>({...h,puntos:puntosSanos(h.puntos),visits:visitasSanas(h.visits)}));
const listasSanas=a=>soloObj(a).filter(l=>Array.isArray(l.puntos)).map((l,i)=>({...l,id:enTexto(l.id)||'l'+i,nombre:enTexto(l.nombre)||'Lista',puntos:puntosSanos(l.puntos)}));
const planillasSanas=a=>soloObj(a).filter(p=>typeof p.b64==='string').map((p,i)=>{const q={...p,id:enTexto(p.id)||'p'+i,nombre:enTexto(p.nombre)||'Planilla'};if(q.campos!==undefined&&q.campos!==null){if(Array.isArray(q.campos)) q.campos=soloObj(q.campos);else delete q.campos;}return q;});
let ordenRuta=(function(){try{return enIds(JSON.parse(localStorage.getItem('sube:orden')));}catch(e){return [];}})();
const SK={
  puntos:'sube:puntos',sel:'sube:sel',visits:'sube:visits',
  historial:'sube:historial',emails:'sube:emails',planillas:'sube:planillas',
  listas:'sube:listas',listaActiva:'sube:listaactiva',
  clientId:'sube:clientid',
  folderName:'sube:foldername',
  rootFolderId:'sube:rootfolderid',
  autosave:'sube:autosave',
  lastSync:'sube:lastsync',
  plDef:'sube:pldef',
};
function lsGet(k){try{const v=localStorage.getItem(k);return v?JSON.parse(v):null;}catch{return null;}}
function lsSet(k,v){
  let s;try{s=JSON.stringify(v);}catch(e){if(k===SK.planillas||k===SK.historial||k===SK.listas)void datoPut(k,v).catch(()=>{});return;}
  if(k===SK.planillas||k===SK.historial||k===SK.listas) void datoPut(k,v).catch(()=>{});
  // Las pesadas tienen copia en IndexedDB y el Excel original es prescindible: esas pueden salir de localStorage.
  // El resto nunca se borra: si no entra, queda lo anterior y se avisa.
  const prescindible=k===SK.planillas||k===SK.historial||k===SK.listas||k==='sube:excel';
  if(prescindible&&s.length>=600000){try{localStorage.removeItem(k);}catch{}return true;}
  try{localStorage.setItem(k,s);return true;}
  catch(e){
    if(prescindible){try{localStorage.removeItem(k);}catch{}}
    else showToast('El celular no tiene más lugar para guardar. Exportá una copia desde Ajustes',true);
    return false;
  }
}
function lsDel(k){try{localStorage.removeItem(k);}catch{}if(k===SK.planillas||k===SK.historial||k===SK.listas)void datoDel(k).catch(()=>{});}

// Datos pesados separados de las fotos para no competir por espacio en localStorage.
let _datosDB=null;
function datosDB(){
  if(_datosDB)return _datosDB;
  _datosDB=new Promise((res,rej)=>{
    try{if(typeof indexedDB==='undefined')throw new Error('IndexedDB no disponible');
      const rq=indexedDB.open('logimap-datos',1);
      rq.onupgradeneeded=()=>{if(!rq.result.objectStoreNames.contains('kv'))rq.result.createObjectStore('kv');};
      rq.onsuccess=()=>res(rq.result);rq.onerror=()=>rej(rq.error);
    }catch(e){rej(e);}
  });
  _datosDB.catch(()=>{_datosDB=null;});return _datosDB;
}
async function datoOp(modo,tipo,...args){
  const limite=new Promise(res=>setTimeout(()=>res(null),5000));
  const op=(async()=>{try{const db=await datosDB();return await new Promise((res,rej)=>{const rq=db.transaction('kv',modo).objectStore('kv')[tipo](...args);rq.onsuccess=()=>res(rq.result);rq.onerror=()=>rej(rq.error);});}catch(e){return null;}})();
  return Promise.race([op,limite]);
}
const datoPut=(k,v)=>datoOp('readwrite','put',v,String(k));
const datoGet=k=>datoOp('readonly','get',String(k));
const datoDel=k=>datoOp('readwrite','delete',String(k));
async function hidratarDatosPesados(){
  if(typeof indexedDB==='undefined')return;
  try{
    const [p,h,l]=await Promise.all([datoGet(SK.planillas),datoGet(SK.historial),datoGet(SK.listas)]);
    let cambioP=false,cambioH=false,cambioL=false;
    if(p!==null&&p!==undefined){planillas=planillasSanas(p);cambioP=true;}else if(planillas&&planillas.length)await datoPut(SK.planillas,planillas);
    if(h!==null&&h!==undefined){historial=historialSano(h);cambioH=true;}else if(historial&&historial.length)await datoPut(SK.historial,historial);
    if(l!==null&&l!==undefined){listasGuardadas=listasSanas(l);cambioL=true;}else if(listasGuardadas&&listasGuardadas.length)await datoPut(SK.listas,listasGuardadas);
    if(cambioP){if(typeof renderPlanillas==='function')renderPlanillas();if(typeof aplicarPlantilla==='function')aplicarPlantilla();}
    if(cambioH&&typeof renderH==='function')renderH();
    if(cambioL){if(typeof renderListas==='function')renderListas();if(typeof renderListasMapa==='function')renderListasMapa();}
  }catch(e){}
}

// ── ESTADO
let puntos   = puntosSanos(lsGet(SK.puntos));
let sel      = new Set(enIds(lsGet(SK.sel)));
let visits   = visitasSanas(lsGet(SK.visits));

// ── VISITAS: van a localStorage y también a IndexedDB. Con muchas firmas localStorage se llena; ahí manda IndexedDB.
// Cada copia lleva su marca de tiempo, y al abrir se usa la más nueva.
const SK_VISTS='sube:visitsts';
const _visitsAlAbrir=JSON.stringify(visits);
let _avisoLleno=false,_visitsListas=false,_visitsPorGuardar=false,_visitsUltTs=0;
const _visitsTsLocal=()=>Number(lsGet(SK_VISTS))||0;
function escribirVisits(limpio){
  const s=JSON.stringify(limpio);
  let local=false;
  if(!_visitsListas){ // todavía no se leyó IndexedDB: se guarda acá sin marca nueva y se completa al terminar de leer
    _visitsPorGuardar=true;
    try{localStorage.setItem(SK.visits,s);}catch(e){}
    return;
  }
  const ts=_visitsUltTs=Math.max(Date.now(),_visitsUltTs+1,_visitsTsLocal()+1);
  try{localStorage.setItem(SK.visits,s);localStorage.setItem(SK_VISTS,String(ts));local=true;}catch(e){}
  void datoPut(SK.visits,{ts,visits:JSON.parse(s)}).then(r=>{
    if(local) return;
    if(r===null||r===undefined){ // no entró en ningún lado: tiene que verse sí o sí, encima de cualquier otro cartel
      if(_avisoLleno) return;_avisoLleno=true;
      mostrarDlgEnvio('El celular no tiene más lugar y la última visita NO quedó guardada.\n\nNo cierres la app. Bajá los archivos ahora y después liberá espacio.',[
        {txt:'Guardar los archivos',cls:'ba',fn:()=>{_avisoLleno=false;guardarEnCelular(Object.keys(visits).filter(id=>visits[id]&&visits[id].done&&visits[id].planilla));}},
        {txt:'Entendido',cls:'bd',fn:()=>{_avisoLleno=false;}}]);
    }
    else if(ts===_visitsUltTs){try{localStorage.removeItem(SK.visits);localStorage.setItem(SK_VISTS,String(ts-1));}catch(e){}} // ya está a salvo: se libera lugar
  });
}
async function hidratarVisits(){
  let g=null;
  for(let i=0;i<3&&!g;i++){g=await datoGet(SK.visits);if(!g&&localStorage.getItem(SK.visits)!==null) break;}
  if(g&&g.visits&&Number(g.ts)>_visitsTsLocal()){
    // lo que haya cambiado mientras se leía queda por encima de lo guardado
    const antes=JSON.parse(_visitsAlAbrir),nuevas=visitasSanas(g.visits);
    for(const id of Object.keys(visits)) if(JSON.stringify(visits[id])!==JSON.stringify(antes[id])) nuevas[id]=visits[id];
    visits=nuevas;_visitsUltTs=Number(g.ts);
    try{if(typeof renderV==='function')renderV();if(typeof updStats==='function')updStats();}catch(e){}
  }
  if(!g&&localStorage.getItem(SK.visits)===null&&_visitsTsLocal()){ // las visitas están en IndexedDB y no respondió: no se pisa nada
    showToast('No pude leer tus visitas guardadas. Cerrá la app y volvé a abrirla',true);return;
  }
  _visitsListas=true;
  if(_visitsPorGuardar||!g) guardarVisits();
}

// ── FOTOS: se guardan aparte (IndexedDB, mucho más espacio que localStorage) y achicadas
let _fotosDB=null;
function fotosDB(){
  if(_fotosDB) return _fotosDB;
  _fotosDB=new Promise((res,rej)=>{
    try{
      const rq=indexedDB.open('sube-fotos',1);
      rq.onupgradeneeded=()=>rq.result.createObjectStore('fotos');
      rq.onsuccess=()=>res(rq.result);
      rq.onerror=()=>rej(rq.error);
    }catch(e){rej(e);}
  });
  return _fotosDB;
}
async function fotoOp(modo,tipo,...args){
  // con límite de tiempo: si el navegador no deja usar IndexedDB (modo privado, etc.) nada queda colgado
  const limite=new Promise(res=>setTimeout(()=>res(null),5000));
  const op=(async()=>{
    try{
      const db=await fotosDB();
      return await new Promise((res,rej)=>{
        const st=db.transaction('fotos',modo).objectStore('fotos');
        const rq=st[tipo](...args);
        rq.onsuccess=()=>res(rq.result);
        rq.onerror=()=>rej(rq.error);
      });
    }catch(e){console.warn('fotos:',e);return null;}
  })();
  return Promise.race([op,limite]);
}
const fotoPut=(id,data)=>fotoOp('readwrite','put',data,String(id));
const fotoGet=id=>fotoOp('readonly','get',String(id));
const fotoDel=id=>fotoOp('readwrite','delete',String(id));
const fotosClear=()=>fotoOp('readwrite','clear');

// Ids de visitas cuya foto ya está CONFIRMADA en IndexedDB: sólo esas se sacan de localStorage
const fotosEnIDB=new Set();
async function guardarFotoSegura(id,data){
  const r=await fotoPut(id,data);
  if(r!==null&&r!==undefined){fotosEnIDB.add(String(id));return true;}
  return false;
}

// Guarda las visitas en localStorage sin las fotos que ya están a salvo en IndexedDB
function guardarVisits(){
  const limpio={};
  for(const [id,v] of Object.entries(visits)){
    if(v&&v.planilla){
      const {foto,...pl}=v.planilla;
      if(foto&&!fotosEnIDB.has(String(id))) limpio[id]=v; // sin confirmar: la foto se queda donde estaba
      else limpio[id]={...v,planilla:{...pl,tieneFoto:!!(foto||pl.tieneFoto)}};
    }else limpio[id]=v;
  }
  escribirVisits(limpio);
}
// Copia de las visitas sin fotos (para historial y para Drive)
function visitsSinFotos(src){
  const out={};
  for(const [id,v] of Object.entries(src||{})){
    if(v&&v.planilla){const {foto,...pl}=v.planilla;out[id]={...v,planilla:pl};}else out[id]=v;
  }
  return out;
}
// Al abrir: trae las fotos de IndexedDB y migra las que quedaron en localStorage de versiones anteriores
async function cargarFotosVisits(){
  let migrado=false;
  for(const [id,v] of Object.entries(visits)){
    const pl=v&&v.planilla;if(!pl) continue;
    if(pl.foto){
      if(await guardarFotoSegura(id,pl.foto)) migrado=true;   // sólo se libera de localStorage si se guardó bien
    }else if(pl.tieneFoto){
      const f=await fotoGet(id);
      if(f){pl.foto=f;fotosEnIDB.add(String(id));}
    }
  }
  if(migrado) guardarVisits();
  if(typeof renderV==='function') renderV();
}

// Achica la foto (máx. 1280 px, JPEG 72%): de 3-5 MB a ~150-250 KB
function comprimirFoto(file,maxLado=1280,calidad=.72){
  return new Promise((res,rej)=>{
    const url=URL.createObjectURL(file);
    const img=new Image();
    img.onload=()=>{
      const k=Math.min(1,maxLado/Math.max(img.naturalWidth,img.naturalHeight));
      const c=document.createElement('canvas');
      c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg',calidad));
    };
    img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error('No se pudo leer la foto'));};
    img.src=url;
  });
}
let historial= historialSano(lsGet(SK.historial));
let emails   = enIds(lsGet(SK.emails));
let planillas= planillasSanas(lsGet(SK.planillas));
let plDefId  = lsGet(SK.plDef) || null; // null = planilla oficial incluida
let listasGuardadas = listasSanas(lsGet(SK.listas));
let listaActivaId   = lsGet(SK.listaActiva) || null;

// modal state
let curId=null, plC={}, fotoData=null;
let dlgCb=null, histOpenIdx=null;

// compartir archivos con la hoja del sistema: solo en celulares (en la compu puede quedar esperando)
const compartirArchivosOk=()=>/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)&&!!navigator.canShare;
