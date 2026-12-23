// Equipos: el verificador se une con una invitación, recibe la ruta que le asigna su jefe y le informa cada visita hecha.
// (El servidor está en /servidor; el PDF y las fotos siguen yendo al Drive de cada uno.)
const SERVIDOR_HOST='hivemind.tail38381c.ts.net';
const esHostOficial=h=>typeof h==='string'&&(h==='logimap.app'||h.endsWith('.logimap.app')||h===SERVIDOR_HOST);
const SERVIDOR_URL=(typeof location!=='undefined'&&esHostOficial(location.hostname))?location.origin:'https://app.logimap.app';
const SK_EQ='sube:eq',SK_EQCOLA='sube:eqcola',SK_EQVISTO='sube:eqvisto';
// Equipos y el panel del jefe todavía no se ofrecen: con false no se comparte ni se consulta nada, y se muestra «Próximamente».
// Para volver a activarlos: true acá y EQUIPOS=1 en el servidor.
const EQUIPOS_ACTIVO=false;
const equipo=()=>EQUIPOS_ACTIVO?(lsGet(SK_EQ)||null):null;

async function eqApi(metodo,ruta,cuerpo,eq){
  const e=eq||equipo();if(!e) throw new Error('Sin equipo');
  const c=new AbortController(),t=setTimeout(()=>c.abort(),10000); // si el servidor no contesta, no se queda esperando
  try{
    const r=await fetch(e.api.replace(/\/$/,'')+ruta,{method:metodo,signal:c.signal,headers:{'Content-Type':'application/json',...(e.token?{Authorization:'Bearer '+e.token}:{})},body:cuerpo?JSON.stringify(cuerpo):undefined});
    const j=await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(j.error||'No se pudo conectar con el equipo');
    return j;
  }catch(err){
    if(err&&err.name==='AbortError') throw new Error('El servidor no responde');
    throw err;
  }finally{clearTimeout(t);}
}
// acepta el enlace de invitación completo o solo el código (si ya hay un servidor guardado)
function eqLeerInvitacion(txt){
  txt=String(txt||'').trim();let codigo='',api='';
  try{const u=new URL(txt);codigo=u.searchParams.get('e')||'';api=u.searchParams.get('s')||'';}catch(e){codigo=txt.toUpperCase().replace(/[^A-Z0-9]/g,'');}
  return {codigo,api:servidorValido(api)};
}
// la invitación solo puede apuntar al servidor de Verific: con otro, nombre, foto, visitas y GPS irían a un tercero
function servidorValido(api){
  try{const u=new URL(api);return (u.protocol==='https:'&&esHostOficial(u.hostname))?u.origin:'';}catch(e){return '';}
}
async function eqUnirse(codigo,api){
  const nombre=(perfil&&perfil().nombre)||'';
  const foto=typeof dpMiniatura==='function'?await dpMiniatura():'';
  const r=await eqApi('POST','/api/unirse',{codigo,nombre,foto},{api});
  lsSet(SK_EQ,{api,token:r.token,equipo:r.equipo,codigo,nombre:r.nombre});
  showToast('Te uniste a «'+r.equipo+'» ✓');renderPerfilEquipo();
  eqRevisarRuta(true);
  if(!eqPosOn()) setTimeout(()=>confirm2('¿Querés que tu jefe vea dónde estás y tu recorrido del día? Solo se comparte mientras tenés la app abierta, y lo podés apagar en tu Perfil.',()=>{eqPosCambio(true);renderPerfilEquipo();}),2500);
}
async function eqUnirseDesdeCampo(){
  const {codigo,api}=eqLeerInvitacion(document.getElementById('eqInv').value);
  if(!codigo||!api){showToast('Pegá el enlace de invitación que te mandó tu jefe (de '+new URL(SERVIDOR_URL).host+')',true);return;}
  try{await eqUnirse(codigo,api);}catch(e){showToast(e.message,true);}
}
function eqSalir(){
  if(typeof closePerfil==='function') closePerfil();
  confirm2('¿Salir del equipo? Tus visitas ya hechas quedan como están.',()=>{lsDel(SK_EQ);lsDel(SK_EQCOLA);lsDel(SK_EQVISTO);renderPerfilEquipo();showToast('Saliste del equipo');});
}
function renderPerfilEquipo(){
  const box=document.getElementById('perfilEq');if(!box) return;
  const e=equipo(),d=typeof duplaTotal==='function'?duplaTotal():null;
  const ic=n=>`<svg class="ico pf-ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const bt=(n,t)=>`<svg class="ico" aria-hidden="true"><use href="#i-${n}"/></svg> ${t}`;
  let h='<div class="popc-t">Trabajo en grupo</div><div style="display:grid;gap:8px">';
  // EQUIPO (el jefe ve tu trabajo)
  if(e) h+=`<div class="popc-f" style="cursor:default">${ic('users')}<span>Equipo: ${escapeHtml(e.equipo)}<small>Tu jefe ve tus visitas y te puede asignar rutas</small></span></div>
    <label class="popc-f">${ic('pin')}<span>Compartir mi posición con el equipo<small>Tu jefe te ve en el mapa mientras tenés la app abierta</small></span><input type="checkbox" id="eqPos" onchange="eqPosCambio(this.checked)"${eqPosOn()?' checked':''}><i class="popc-sw"></i></label>
    <button class="sm sma" onclick="eqTraerRuta()">${bt('download','Traer mi ruta de hoy')}</button>`;
  else if(!EQUIPOS_ACTIVO) h+=`<div class="popc-f" style="cursor:default;">${ic('users')}<span>Panel de equipo <i class="pf-prox">Próximamente</i><small>Con el plan Empresarial</small></span></div>`;
  else h+=`<button class="sm smh" onclick="eqMostrarInvitacion()">${bt('users','Unirme al equipo')}</button>
    <div id="eqInvBox" style="display:none"><input type="text" id="eqInv" placeholder="Pegá la invitación" autocomplete="off" style="width:100%"><button class="sm sma" style="margin-top:6px;width:100%" onclick="eqUnirseDesdeCampo()">Unirme</button></div>`;
  // DUPLA (se puede tener junto con el equipo)
  h+=d?`<button class="sm sma" onclick="dpAbrir()">${bt('pair','Mi dupla'+(dpPausa()?' (en pausa)':d.companero?' con '+escapeHtml(d.companero.nombre):' (esperando compañero)'))}</button>`
      :`<button class="sm smh" onclick="dpAbrir()">${bt('pair','Trabajar en dupla')}</button>`;
  if(e) h+=`<button class="sm smh" onclick="eqSalir()">${bt('logout','Salir del equipo')}</button>`;
  box.innerHTML=h+'</div>';
}
function eqMostrarInvitacion(){
  const b=document.getElementById('eqInvBox');b.style.display=b.style.display==='none'?'':'none';
  if(b.style.display===''){const i=document.getElementById('eqInv');i.focus();
    // si copió la invitación, se pega sola
    try{navigator.clipboard.readText().then(t=>{if(!i.value&&/[?&]e=/.test(t||'')) i.value=t.trim();},()=>{});}catch(e){}}
}
// trae los puntos asignados y los suma a la ruta
async function eqTraerRuta(silencioso){
  try{
    const r=await eqApi('GET','/api/mi-ruta');
    if(r.plantillaMeta) eqSincronizarPlantilla(r.plantillaMeta).catch(()=>{});
    if(!r.puntos.length){if(!silencioso)showToast('Todavía no te asignaron una ruta para hoy');return 0;}
    let n=0;
    r.puntos.forEach(p=>{
      if(!puntos.find(x=>String(x.id)===String(p.id))){puntos.push({id:String(p.id),nombre:p.nombre||'',dir:p.dir||'',localidad:p.localidad||'',tipo:p.tipo||'',obs:'',lat:p.lat||null,lng:p.lng||null,geoErr:null});n++;}
      sel.add(String(p.id));
    });
    lsSet(SK.puntos,puntos);lsSet(SK.sel,[...sel]);renderP();updStats();if(typeof renderMapa==='function'&&mapa) renderMapa();
    lsSet(SK_EQVISTO,r.fecha+':'+r.puntos.map(p=>p.id).join(','));
    showToast('Ruta de hoy: '+r.puntos.length+' puntos ✓');
    if(n&&typeof geocodificarTodos==='function') setTimeout(()=>geocodificarTodos(true),400);
    closePerfil();showTab(0);
    return r.puntos.length;
  }catch(e){if(!silencioso) showToast(e.message,true);return 0;}
}
// al abrir la app: si el jefe asignó una ruta nueva, se ofrece traerla
async function eqRevisarRuta(forzar){
  const e=equipo();if(!e||!navigator.onLine) return;
  try{
    const r=await eqApi('GET','/api/mi-ruta');
    if(r.plantillaMeta) eqSincronizarPlantilla(r.plantillaMeta).catch(()=>{});
    const clave=r.fecha+':'+r.puntos.map(p=>p.id).join(',');
    if(!r.puntos.length||(!forzar&&lsGet(SK_EQVISTO)===clave)) return;
    confirm2('📥 '+r.nombre+', tu jefe te asignó '+r.puntos.length+' punto'+(r.puntos.length>1?'s':'')+' para hoy. ¿Traerlos a tu ruta?',()=>eqTraerRuta(),()=>lsSet(SK_EQVISTO,clave));
  }catch(err){}
}
async function eqSincronizarPlantilla(meta){
  if(!meta||!meta.updatedAt)return false;
  if(lsGet('sube:eqplts')===meta.updatedAt&&Array.isArray(planillas)&&planillas.some(x=>x.id==='eq_oficial'))return false;
  const r=await eqApi('GET','/api/equipo/plantilla');
  if(r&&r.plantilla&&r.plantilla.b64){
    const item={id:'eq_oficial',nombre:r.plantilla.nombre||'Plantilla del equipo',b64:r.plantilla.b64,fecha:hoy(),oficialEquipo:true};
    if(r.plantilla.campos)item.campos=r.plantilla.campos;if(r.plantilla.firma)item.firma=r.plantilla.firma;
    planillas=[item,...planillas.filter(x=>x.id!=='eq_oficial')].slice(0,10);lsSet(SK.planillas,planillas);lsSet('sube:eqplts',meta.updatedAt);
    if(typeof setPlDef==='function')setPlDef('eq_oficial');else{plDefId='eq_oficial';lsSet(SK.plDef,'eq_oficial');}
    showToast('Planilla oficial del equipo actualizada ✓');return true;
  }
  return false;
}
// nombre y foto de tu perfil, para que el jefe te vea con tu nombre y tu cara (se reenvía si los cambiás)
async function eqPerfilSync(){
  const e=equipo();if(!e||!navigator.onLine) return;
  const nombre=((typeof perfil==='function'&&perfil().nombre)||'').trim(),foto=typeof dpMiniatura==='function'?await dpMiniatura():'';
  const clave=e.token+'|'+nombre+'|'+foto.length+'|'+foto.slice(-40);
  if(lsGet('sube:eqperfil')===clave) return;
  try{await eqApi('POST','/api/miembro-perfil',{nombre,foto});lsSet('sube:eqperfil',clave);}catch(err){}
}
// nombre del compañero de dupla (vacío si trabaja solo): el jefe ve a la dupla como una sola unidad
const eqCompanero=()=>{try{const d=dupla();return (d&&d.companero&&d.companero.nombre)||'';}catch(e){return '';}};
async function eqDuplaAvisar(){
  const e=equipo();if(!e||!navigator.onLine) return;
  const con=eqCompanero(),clave=e.token+'|'+con;
  if(lsGet('sube:eqdupla')===clave) return;
  try{await eqApi('POST','/api/miembro-dupla',{con});lsSet('sube:eqdupla',clave);}catch(err){}
}
// el navegante informa al jefe lo que hizo el verificador (el celular del verificador puede no estar en el equipo)
function eqReportarRemota(id,v){
  const e=equipo();if(!e) return;
  const p=puntos.find(x=>String(x.id)===String(id))||{};
  const item={punto_id:String(id),nombre:p.nombre||(v&&v.nombre)||'',localidad:p.localidad||'',estado:v&&v.estado==='cerrado'?'cerrado':'ok',ts:(v&&v.ts)||Date.now(),lat:p.lat||null,lng:p.lng||null,dist:null,dur:null,irr:!!(v&&v.irr),dupla_con:eqCompanero()};
  const cola=(lsGet(SK_EQCOLA)||[]).filter(x=>x.punto_id!==item.punto_id);cola.push(item);lsSet(SK_EQCOLA,cola);
  eqVaciarCola();
}
// cada visita hecha se informa al panel del jefe (si no hay señal, queda en cola)
function eqReportarVisita(id){
  const e=equipo();if(!e) return;
  const v=visits[id];if(!v||!v.done) return;
  const pl=v.planilla;
  const p=puntos.find(x=>String(x.id)===String(id))||{};
  const g=pl&&pl.gps;
  const irr=pl&&typeof irregsDe==='function'?irregsDe(pl).length>0:false;
  const item={punto_id:String(id),nombre:p.nombre||'',localidad:p.localidad||'',estado:(v.noVisitado||visitaCerrada(pl))?'cerrado':'ok',ts:Date.now(),lat:g?g.lat:(p.lat||null),lng:g?g.lng:(p.lng||null),dist:pl&&pl.dist!=null?pl.dist:null,dur:pl&&pl.durMin!=null?pl.durMin:null,irr,dupla_con:eqCompanero(),obs:(pl&&pl.obs)?String(pl.obs).slice(0,1000):'',irregs:(pl&&typeof irregsDe==='function')?irregsDe(pl):[]};
  const cola=(lsGet(SK_EQCOLA)||[]).filter(x=>x.punto_id!==item.punto_id);cola.push(item);lsSet(SK_EQCOLA,cola);
  eqVaciarCola();
}
let _eqEnvio=false;
async function eqVaciarCola(){
  if(_eqEnvio||!equipo()||!navigator.onLine) return;
  _eqEnvio=true;
  try{
    let cola=lsGet(SK_EQCOLA)||[];
    while(cola.length){
      try{await eqApi('POST','/api/visita',cola[0]);cola=cola.slice(1);lsSet(SK_EQCOLA,cola);}catch(e){break;}
    }
  }finally{_eqEnvio=false;}
}
// invitación por enlace: ?e=CODIGO&s=https://servidor
function eqInvitacionEnUrl(){
  const q=new URLSearchParams(location.search),codigo=q.get('e'),s=q.get('s'),api=servidorValido(s);
  if(!codigo||!s) return;
  history.replaceState(null,'',location.pathname);
  if(!EQUIPOS_ACTIVO){showToast('Los equipos van a estar disponibles próximamente');return;}
  if(!api){showToast('Esa invitación apunta a un servidor que no es el de Verific: no la uso',true);return;}
  if(equipo()) return;
  const enApp=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  if(enApp) return confirm2('👥 Te invitaron a un equipo. ¿Unirte? Tu jefe va a ver cuántas visitas hacés y vas a poder recibir tus rutas.',()=>eqUnirse(codigo.toUpperCase(),api).catch(e=>showToast(e.message,true)));
  // abierto en el navegador: puede unirse acá, o copiar la invitación para pegarla en la app instalada
  const inv=location.origin+location.pathname+'?e='+encodeURIComponent(codigo)+'&s='+encodeURIComponent(api);
  confirm2('👥 Te invitaron a un equipo. Tocá «Sí, confirmar» para unirte desde esta ventana. Si usás LogiMap instalada en el celular, tocá «Cancelar»: te copio la invitación y la pegás en la app (Perfil → Unirme al equipo).',
    ()=>eqUnirse(codigo.toUpperCase(),api).catch(e=>showToast(e.message,true)),
    ()=>{try{navigator.clipboard.writeText(inv).then(()=>showToast('Invitación copiada ✓ Abrí LogiMap → Perfil → Unirme al equipo'),()=>showToast('No pude copiarla: pedile el enlace a tu jefe',true));}catch(e){showToast('No pude copiarla',true);}});
}

// posición en vivo para el mapa del jefe (opcional, apagada por defecto; solo con la app abierta)
const eqPosOn=()=>!!lsGet('sube:eqpos');
// pide la posición: primero con GPS y, si no llega (adentro, sin señal), con la ubicación aproximada
function eqPosPedir(){
  return new Promise(res=>{
    if(!navigator.geolocation) return res({err:'Este celular no permite usar la ubicación'});
    const pedir=(alta,ms,sig)=>navigator.geolocation.getCurrentPosition(
      p=>{_ubi={lat:+p.coords.latitude.toFixed(6),lng:+p.coords.longitude.toFixed(6),prec:Math.round(p.coords.accuracy||0),ts:Date.now()};res({pos:_ubi});},
      er=>{if(er.code===1) return res({err:'Permiso de ubicación denegado: activalo en los ajustes del navegador (candado → Permisos → Ubicación) y recargá'});
        if(sig) return sig();res({err:'No pude obtener tu ubicación (probá afuera o con el GPS prendido)'});},
      {enableHighAccuracy:alta,timeout:ms,maximumAge:120000});
    pedir(true,12000,()=>pedir(false,15000,null));
  });
}
async function eqPosEnviar(manual){
  if(!equipo()||!eqPosOn()||!navigator.onLine) return;
  if(document.hidden&&!manual) return;
  const r=await eqPosPedir();
  if(!r.pos){if(manual===true) showToast(r.err,true);return;}
  try{await eqApi('POST','/api/posicion',{lat:r.pos.lat,lng:r.pos.lng,prec:r.pos.prec});if(manual===true) showToast('Tu jefe ya te ve en el mapa ✓');}
  catch(e){if(manual===true) showToast('No pude avisarle a tu jefe: '+e.message,true);}
}
async function eqPosCambio(on){
  lsSet('sube:eqpos',on);
  if(on){showToast('Buscando tu ubicación…');eqPosEnviar(true);}
  else{try{await eqApi('POST','/api/posicion',{off:true});}catch(e){}showToast('Ya no compartís tu posición');}
}
