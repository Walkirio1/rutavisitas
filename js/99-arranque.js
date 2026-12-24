// Arranque: lo que se ejecuta al cargar la página, después de definir todas las funciones.
// (Estas instrucciones estaban sueltas entre las funciones; se juntan acá y mantienen su orden.)

aplicarPlantilla(); // listas de la planilla en uso (antes de dibujar nada)
if (typeof hidratarDatosPesados === 'function') hidratarDatosPesados();
const _visitsCargadas=hidratarVisits(); // las visitas más nuevas pueden estar en IndexedDB

// de 02-puntos.js
document.getElementById('fechaHdr').textContent=hoy();

// de 02-puntos.js
renderP();
if(typeof renderListas==='function') renderListas();

// de 02-puntos.js
renderH();

// de 02-puntos.js
renderPlanillas();

// de 02-puntos.js
renderChips();

// de 02-puntos.js
updStats();

// de 02-puntos.js
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && document.getElementById('cfgPanel').classList.contains('show')) closeCfg();
});

// de 07-planillas.js
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && document.getElementById('ov').classList.contains('show')){
    closeOv();
  }
});

// de 10-tema-navegacion.js
try{window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(temaPref()==='auto')aplicarTema();});}catch(e){}

// de 10-tema-navegacion.js
aplicarTema();

// de 10-tema-navegacion.js
mostrarAppNav();
mostrarVehiculo();

// de 10-tema-navegacion.js
actualizarIAEst();
actualizarPulsoEst();

// de 12-drive-sesion.js
document.addEventListener('click',()=>{
  if(_toqueUsado||drv.connected||!lsGet(SK_DRV_ON)||!drv.tokenClient) return;
  _toqueUsado=true;drv.silentTry=true;
  try{drv.tokenClient.requestAccessToken({prompt:'',login_hint:drv.user||undefined});}catch(e){}
},true);

// de 14-envios-pendientes.js
window.addEventListener('online',()=>{
  setTimeout(()=>{if(typeof revisarActualizacion==='function') revisarActualizacion();},1500);
  setTimeout(()=>{
    if(!drv.connected && lsGet(SK_DRV_ON)) reconectarDrive();
    else if(drv.connected){
      reintentarPendientes(true);
      if(drv.autosave && drv.autosavePending) triggerAutosave();
    }
  },2500);
});

// de 14-envios-pendientes.js
setInterval(()=>{
  if(drv.connected&&pendientesEnvio().length) reintentarPendientes(true);
  else if(!drv.connected&&lsGet(SK_DRV_ON)&&navigator.onLine!==false&&pendientesEnvio().length) reconectarDrive();
},60000);

// de 16-app-instalacion.js
document.getElementById('appVersion').textContent='Versión '+APP_VERSION;

// de 16-app-instalacion.js
ajustarAltoApp();

// de 16-app-instalacion.js
['resize','orientationchange','pageshow'].forEach(ev=>window.addEventListener(ev,ajustarAltoApp));

// de 16-app-instalacion.js
document.addEventListener('visibilitychange',()=>{if(!document.hidden)ajustarAltoApp();});

// de 16-app-instalacion.js
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();_instalarEvt=e;});

// de 16-app-instalacion.js
window.addEventListener('appinstalled',()=>{_instalarEvt=null;const b=document.getElementById('btnInstalar');if(b)b.style.display='none';showToast('App instalada ✓');});

// de 16-app-instalacion.js
if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone||(typeof esAppNativa==='function'&&esAppNativa())){
  setTimeout(()=>{const b=document.getElementById('btnInstalar');if(b)b.style.display='none';},0);
}

// de 16-app-instalacion.js
setTimeout(()=>{
  const ya=navigator.standalone||window.matchMedia('(display-mode: standalone)').matches||(typeof esAppNativa==='function'&&esAppNativa());
  const forzar=new URLSearchParams(location.search).get('instalar')==='1'; // abrir la app con ?instalar=1 muestra siempre el aviso
  const cerrado=lsGet('sube:instdismiss2'); // clave nueva: ignora los cierres viejos
  if(ya||(!forzar&&cerrado&&Date.now()-cerrado<864e5)) return;
  if(forzar&&!document.documentElement.classList.contains('logged')&&/iphone|ipad|ipod/i.test(navigator.userAgent)){instGuiaAbrir();return;} // en iPhone se instala a mano: directo los pasos
  const ib=document.getElementById('instBar');if(ib) ib.classList.add('show');
},new URLSearchParams(location.search).get('instalar')==='1'?900:2500);

// de 16-app-instalacion.js
if('serviceWorker' in navigator && location.protocol==='https:' && !(typeof esAppNativa==='function'&&esAppNativa())){
  window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(e=>console.warn('sw:',e)));
}

// de 16-app-instalacion.js
setTimeout(()=>{
  updateDriveBadge();
  renderDriveTab();
  reconectarDrive();
  if(!lsGet(SK_DRV_ON)) waitForGoogleLibs().catch(()=>{}); // primera vez: Google queda listo antes de que toquen «Entrar»
  _visitsCargadas.then(cargarFotosVisits);
  actualizarGate();
},300);

// de 16-app-instalacion.js
actualizarGate();
if((document.getElementById('gateErr')||{}).textContent) errorGate('Listo. Tocá «Entrar con Google».'); // tocó antes de que terminara de cargar

// de 26-equipo.js
eqInvitacionEnUrl();
setTimeout(()=>{eqRevisarRuta();eqVaciarCola();},2500);
window.addEventListener('online',()=>setTimeout(eqVaciarCola,2500));
setInterval(eqVaciarCola,60000);
setInterval(eqDuplaAvisar,60000);
setTimeout(eqPerfilSync,3000);setInterval(eqPerfilSync,60000);
setInterval(()=>{if(document.visibilityState==='visible') eqRevisarRuta();},60000);
setInterval(()=>eqPosEnviar(),60000);setTimeout(()=>eqPosEnviar(),4000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden) setTimeout(()=>eqPosEnviar(),1500);});

// de 27-dupla.js
dpIniciar();

// plan real: con sesión Google y red, se pide al servidor sin tapar la pantalla
setTimeout(()=>{
  if(lsGet(SK_MODO)==='google'&&navigator.onLine!==false&&typeof refrescarPlanServidor==='function') refrescarPlanServidor(false).then(()=>{avisoPlan();return actualizarMiPlanilla();}).catch(e=>console.warn('mi planilla:',e));
},2500);

// de 11-busqueda-direcciones.js (corrige una vez los pines mal ubicados por versiones anteriores)
setTimeout(()=>{if(navigator.onLine!==false&&puntos.some(p=>ubicacionDudosa(p))) geocodificarTodos(true);},6000);

// de 28-contador.js
setTimeout(contadorPing,4000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden) setTimeout(contadorPing,3000);});

// de 25-ubicacion.js (aviso automático al acercarse a ≤160 m)
setTimeout(()=>{if(typeof proxActualizar==='function') proxActualizar();},2000);
document.addEventListener('visibilitychange',()=>{gpsAnotar(document.hidden?'app atrás':'app adelante');proxActualizar();if(!document.hidden) proxDespertar();});
window.addEventListener('pageshow',e=>{if(e.persisted) proxDespertar();});

// de 16-app-instalacion.js (aviso obligatorio de actualización al abrir, cada 3 min y al volver)
setTimeout(()=>{if(typeof revisarActualizacion==='function') revisarActualizacion();},3000);
setInterval(()=>{if(typeof revisarActualizacion==='function') revisarActualizacion();},180000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&typeof revisarActualizacion==='function') revisarActualizacion();});


// Dos pestañas abiertas a la vez: la que estaba de fondo recarga los datos al volver, así no pisa lo que cargó la otra
let _datosCambiaron=false;
window.addEventListener('storage',e=>{
  if(![SK.puntos,SK.visits,SK_VISTS,SK.sel,SK.planillas].includes(e.key)) return;
  if(document.hidden) _datosCambiaron=true;
  else showToast('Esto se cambió desde otra ventana de LogiMap. Dejá abierta una sola para no perder datos.',true);
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&_datosCambiaron){_datosCambiaron=false;location.reload();}});

// Nombre para lectores de pantalla en los botones que solo tienen un ícono
function etiquetarBotones(){
  document.querySelectorAll('button:not([aria-label])').forEach(b=>{
    const t=b.textContent.trim();
    if(/[A-Za-zÁ-ú]{2}/.test(t)) return; // ya tiene texto
    const uso=b.querySelector('use'),ic=uso?(uso.getAttribute('href')||'').replace('#i-',''):'';
    const mapa={'✕':'Cerrar','×':'Cerrar','+':'Agregar','−':'Quitar','-':'Quitar','🗑️':'Borrar','✏️':'Editar'};
    const nom=b.title||mapa[t]||(ic?ic.replace(/-/g,' '):'')||(t?t:'Botón');
    b.setAttribute('aria-label',nom);
  });
}
etiquetarBotones();
{let _tmEt=null;new MutationObserver(()=>{clearTimeout(_tmEt);_tmEt=setTimeout(etiquetarBotones,400);}).observe(document.body,{childList:true,subtree:true});}
pagoIniciar();
