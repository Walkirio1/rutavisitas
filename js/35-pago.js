// Suscripción a LogiMap Pro con Mercado Pago. El servidor pone el precio y confirma cada pago;
// acá solo se muestra y se abre la página de Mercado Pago.
const SK_PRECIO='logimap:precio',SK_PAGOYENDO='logimap:pagoyendo';
const PRECIO_BASE={activo:false,precio:9900,normal:14900,lanzamiento:true,lugares:100};
let _pago=null; // lo último que contestó el servidor
const plata=n=>'$'+Math.round(Number(n)||0).toString().replace(/\B(?=(\d{3})+$)/g,'.');
const precioPro=()=>({...PRECIO_BASE,...(lsGet(SK_PRECIO)||{}),...(_pago||{})});
const fechaCorta=t=>new Date(t).toLocaleDateString('es-AR',{day:'numeric',month:'long',timeZone:'America/Argentina/Buenos_Aires'});
async function pagoApi(metodo,ruta,cuerpo){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),30000),tk=lsGet(SK_SES_APP);
  try{
    const r=await fetch(baseServidorPlan()+ruta,{method:metodo,signal:c.signal,headers:{'Content-Type':'application/json',...(tk?{Authorization:'Bearer '+tk}:{})},body:cuerpo?JSON.stringify(cuerpo):undefined});
    const j=await r.json().catch(()=>({}));
    if(!r.ok){const e=new Error(j.error||'No se pudo conectar');e.status=r.status;e.datos=j;throw e;}
    return j;
  }catch(e){if(e.name==='AbortError'||e.message==='Failed to fetch'||e.message==='Load failed') throw new Error('Necesitás internet para esto');throw e;}
  finally{clearTimeout(t);}
}
const guardarPrecio=j=>{_pago=j;lsSet(SK_PRECIO,{activo:j.activo,precio:j.precio,normal:j.normal,lanzamiento:j.lanzamiento,lugares:j.lugares});};
async function traerPago(){
  try{
    let j;
    if(lsGet(SK_SES_APP)) j=await pagoApi('GET','/api/pago').catch(e=>{if(e.status===401) return null;throw e;});
    guardarPrecio(j||await pagoApi('GET','/api/precio'));
  }catch(e){console.warn('precio:',e.message);}
  pintarPrecio();
}
function pintarPrecio(){
  if(!document.getElementById('planNota')) return; // la página todavía se está armando
  const q=precioPro(),tienda=esAppPlay(),s=_pago&&_pago.suscripcion,ver=(id,si)=>{const e=document.getElementById(id);if(e) e.style.display=si?'':'none';return e;};
  // Google Play no permite mostrar dentro de la app un pago por fuera de la tienda
  ver('pcPrecio',!tienda);document.getElementById('pcPro').textContent=plata(q.precio);
  ver('planOferta',!tienda&&!s).classList.toggle('con-banda',q.lanzamiento);document.getElementById('ofPrecio').textContent=plata(q.precio);
  document.getElementById('pagoCab').classList.toggle('con-banda',q.lanzamiento);
  document.getElementById('planNota').textContent=q.lanzamiento?'Para los primeros '+q.lugares+' que se suscriban. Lo mantenés un año; después, '+plata(q.normal)+' por mes.':'Se paga por mes y lo cancelás cuando quieras.';
  document.getElementById('planPedir').textContent='Quiero LogiMap Pro · '+plata(q.precio)+' por mes';
  if(s) ver('planPedir',false);
  const caja=ver('planSus',!!s&&!tienda);
  if(s) document.getElementById('planSusTxt').textContent=s.estado==='paused'?'Tu suscripción está en pausa en Mercado Pago.':plata(s.monto)+' por mes.'+(s.proximo?' Próximo cobro: '+fechaCorta(s.proximo)+'.':'');
}
// ── Pagar
function abrirPago(){
  const q=precioPro();
  if(!q.activo){solicitarActivacionPro();return;} // mientras el cobro no esté conectado, se pide por correo
  if(!lsGet(SK_SES_APP)){showToast('Entrá con Google para suscribirte',true);return;}
  document.getElementById('pagoPrecio').textContent=plata(q.precio);
  document.getElementById('pagoLanz').textContent=q.lanzamiento?'Precio de lanzamiento, durante un año':'Se renueva solo cada mes';
  const quedan=planActual()==='gratis'?0:diasRestantesPlan()||0;
  const d=document.getElementById('pagoDias');d.style.display=quedan?'':'none';d.lastElementChild.textContent=quedan===1?'El día de Pro que te queda no se pierde: se suma.':'Los '+quedan+' días de Pro que te quedan no se pierden: se suman.';
  const m=document.getElementById('pagoMail');if(!m.value) m.value=emailPlan();
  pagoError('');cerrarModalPlan();document.getElementById('pagoDlg').classList.add('show');
}
function cerrarPago(){document.getElementById('pagoDlg').classList.remove('show');}
function pagoError(t){const e=document.getElementById('pagoErr');e.textContent=t;e.style.display=t?'':'none';}
const linkMpOk=u=>{try{const x=new URL(u);return x.protocol==='https:'&&/(^|\.)mercadopago\.com(\.ar)?$/.test(x.hostname);}catch(e){return false;}};
async function irAPagar(){
  const b=document.getElementById('pagoIr'),email=document.getElementById('pagoMail').value.trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){pagoError('Escribí el correo de tu cuenta de Mercado Pago.');return;}
  pagoError('');b.disabled=true;b.textContent='Abriendo Mercado Pago…';
  try{
    const r=await pagoApi('POST','/api/pago/crear',{email,precio:precioPro().precio});
    if(!linkMpOk(r.link)) throw new Error('No pude abrir Mercado Pago. Probá de nuevo.');
    lsSet(SK_PAGOYENDO,Date.now());location.href=r.link;
  }catch(e){
    if(e.datos&&e.datos.precio){guardarPrecio({..._pago,...e.datos});pintarPrecio();document.getElementById('pagoPrecio').textContent=plata(e.datos.precio);document.getElementById('pagoLanz').textContent='Se renueva solo cada mes';}
    pagoError(e.message);
  }finally{b.disabled=false;b.textContent='Pagar con Mercado Pago';}
}
// al volver de Mercado Pago se pregunta si el pago ya entró, y se insiste un par de minutos: a veces tarda en confirmarse
let _pagoMirando=false,_pagoT=null;
function pagoAlVolver(){clearTimeout(_pagoT);pagoMirar(0);}
async function pagoMirar(n){
  const t=lsGet(SK_PAGOYENDO);if(!t||_pagoMirando||document.hidden||!navigator.onLine) return;
  if(Date.now()-t>3*86400000){lsDel(SK_PAGOYENDO);return;}
  _pagoMirando=true;
  try{
    await traerPago();
    if(_pago&&_pago.suscripcion){
      await refrescarPlanServidor(false);cerrarPago();
      if(cuentaPlan().suscripto){lsDel(SK_PAGOYENDO);pintarPrecio();showToast('¡Listo! Ya tenés LogiMap Pro ✓');return;}
      if(!n) showToast('Mercado Pago está confirmando tu pago. Te activamos Pro apenas entre.');
    }
  }finally{_pagoMirando=false;}
  if(n<20) _pagoT=setTimeout(()=>pagoMirar(n+1),n<10?4000:10000);
}
function cancelarSuscripcion(){
  cerrarModalPlan();
  const h=planHastaMs(cuentaPlan());
  confirm2('¿Cancelar tu suscripción? No se te cobra más.'+(h?' Seguís con Pro hasta el '+fechaCorta(h)+' y después pasás a Gratis.':'')+' Lo que guardaste no se borra.',async()=>{
    try{await pagoApi('POST','/api/pago/cancelar',{});if(_pago) _pago.suscripcion=null;showToast('Suscripción cancelada ✓');refrescarPlanServidor(false);pintarPrecio();}
    catch(e){showToast(e.message,true);}
  });
}
function pagoIniciar(){
  if(/[?&]pago=/.test(location.search)) history.replaceState(null,'',location.pathname);
  document.addEventListener('visibilitychange',pagoAlVolver);window.addEventListener('pageshow',pagoAlVolver);
  setTimeout(pagoAlVolver,1500);
}
