// Mapa sin señal y copia de seguridad
// ── MAPA SIN SEÑAL: guarda en el celular los cuadraditos de mapa alrededor de los puntos ubicados
const TILES_CACHE='sube-tiles';
function tileXY(lat,lng,z){const n=2**z,r=lat*Math.PI/180;return [Math.floor((lng+180)/360*n),Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*n)];}
async function guardarMapaOffline(){
  const pts=puntos.filter(p=>p.lat&&p.lng);
  if(!pts.length){showToast('Primero ubicá los puntos en el mapa',true);return;}
  if(!('caches' in window)){showToast('Este navegador no permite guardar mapas',true);return;}
  const nuevo=mapa?mapa.moderno:!mapaClasicoElegido()&&!!lsGet('sube:mapainfo');
  if(nuevo) return guardarMapaModerno(pts);
  const urls=new Set();
  for(const z of [12,13,14,15,16]){
    const r=z>=15?1:0;
    for(const p of pts){
      const [x,y]=tileXY(p.lat,p.lng,z);
      for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++)urls.add(`https://tile.openstreetmap.org/${z}/${x+dx}/${y+dy}.png`);
    }
  }
  const lista=[...urls].slice(0,1800);
  const est=document.getElementById('mapaOffEst');
  const c=await caches.open(TILES_CACHE);
  let hechos=0,fallos=0,i=0;
  showToast('Guardando mapa… no cierres la app ('+lista.length+' cuadros)');
  mantenerPantalla(true);
  async function worker(){
    while(i<lista.length){
      const u=lista[i++];
      try{
        if(!(await c.match(u))){
          const r=await fetch(u,{mode:'cors'});
          if(r.ok) await c.put(u,r); else fallos++;
        }
        hechos++;
      }catch(e){fallos++;}
      if(est&&(hechos+fallos)%10===0) est.textContent='Guardando… '+Math.round((hechos+fallos)/lista.length*100)+'%';
      await _sleep(60);
    }
  }
  await Promise.all([worker(),worker(),worker()]);
  mantenerPantalla(false);
  const msg=fallos>lista.length/2?'No se pudo guardar el mapa (sin conexión)':'Mapa guardado ✓ ('+hechos+' cuadros)';
  if(est) est.textContent=fallos>lista.length/2?'Guarda el mapa de tus puntos en el celular':'Guardado: '+hechos+' cuadros del mapa';
  showToast(msg,fallos>lista.length/2);
}

// El mapa moderno pesa mucho menos: toda la zona de un recorrido son pocos MB
async function guardarMapaModerno(pts,callado){
  const est=document.getElementById('mapaOffEst'),c=await caches.open(TILES_CACHE);
  const lista=[...cuadrosParaGuardar(pts),mapaServidor()+'/alturas.json',mapaServidor()+'/info.json'];
  let i=0,hechos=0,fallos=0;
  if(!callado){showToast('Guardando el mapa… no cierres la app');mantenerPantalla(true);}
  const worker=async()=>{while(i<lista.length){
    const u=lista[i++];
    try{if(!(await c.match(u))||u.endsWith('.json')){const r=await fetch(u,{mode:'cors'});if(r.ok) await c.put(u,r);else if(!u.endsWith('.json')) fallos++;}hechos++;}catch(e){fallos++;}
    if(est&&!callado&&(hechos+fallos)%20===0) est.textContent='Guardando… '+Math.round((hechos+fallos)/lista.length*100)+'%';
  }};
  await Promise.all([worker(),worker(),worker(),worker()]);
  const ok=fallos<=lista.length*.05;
  if(ok){lsSet('sube:mapaoff',Date.now());for(const k of await c.keys()) if(k.url.startsWith('https://tile.openstreetmap.org/')) await c.delete(k);} // los cuadros viejos ya no hacen falta
  if(!callado){mantenerPantalla(false);showToast(ok?'Mapa guardado ✓ Ya podés usarlo sin señal':'No se pudo guardar todo el mapa: probá con mejor señal',!ok);}
  if(est) est.textContent=ok?'Guardado: tus puntos se ven sin señal':'Guarda el mapa de tus puntos en el celular';
}
// Quien ya tenía guardado el mapa anterior no se queda sin mapa: se le guarda solo el nuevo
async function pasarMapaGuardado(){
  try{
    if(!('caches' in window)||!mapa||!mapa.moderno||lsGet('sube:mapaoff')||!navigator.onLine) return;
    const c=await caches.open(TILES_CACHE),pts=puntos.filter(p=>p.lat&&p.lng);
    if(pts.length&&(await c.keys()).some(k=>k.url.startsWith('https://tile.openstreetmap.org/'))) await guardarMapaModerno(pts,true);
  }catch(e){console.warn('mapa guardado:',e);}
}

// ── COPIA DE SEGURIDAD
function menuCopia(){
  closeCfg();
  mostrarDlgEnvio('Copia de seguridad\n\nExportar guarda un archivo con tus puntos, visitas, fotos, historial y ajustes. Restaurar lo carga en este u otro celular.',[
    {txt:'📤 Exportar copia',cls:'ba',fn:exportarCopia},
    {txt:'📥 Restaurar copia',cls:'bd',fn:()=>document.getElementById('copiaFile').click()},
    {txt:'Cancelar',cls:'bd'}
  ]);
}
async function exportarCopia(){
  try{
    showToast('Armando la copia…');
    const datos={};
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      if(k&&k.startsWith('sube:')&&k!==SK_DRV_ON&&k!==SK_DRV_USER&&k!==SK_IA) datos[k]=localStorage.getItem(k);
    }
    datos[SK.visits]=JSON.stringify(visitsSinFotos(visits)); // pueden estar solo en IndexedDB
    delete datos[SK_VISTS];
    datos[SK.planillas]=JSON.stringify(planillas||[]);
    datos[SK.historial]=JSON.stringify(historial||[]);
    datos[SK.listas]=JSON.stringify(listasGuardadas||[]);
    const fotos={};
    for(const id of Object.keys(visits||{})){
      const f=await fotoGet(id);if(f) fotos[id]=f;
    }
    const json=JSON.stringify({app:'logimap',version:1,fecha:new Date().toISOString(),datos,fotos});
    const nombre='LogiMap_copia_'+new Date().toISOString().slice(0,10)+'.json';
    const file=new File([json],nombre,{type:'application/json'});
    if(compartirArchivosOk()&&navigator.canShare({files:[file]})){
      try{await navigator.share({files:[file],title:nombre});showToast('Copia lista ✓');return;}
      catch(e){if(e&&e.name==='AbortError') return;}
    }
    descargarArchivos([file]);
  }catch(e){console.error(e);showToast('No se pudo armar la copia',true);}
}
const COPIA_CLAVES_PERMITIDAS=new Set([
  'sube:puntos','sube:sel','sube:visits','sube:historial','sube:emails','sube:orden','sube:inicio','sube:tema','sube:nav','sube:vehiculo','sube:vehcolor','sube:mapagira2','sube:ubi','sube:sello','sube:prox','sube:notif',
  'sube:planillas','sube:listas','sube:listaactiva','sube:autosave','sube:pldef','sube:excel','sube:errores','sube:tut','sube:instdismiss2','sube:dszoomvisto',
  'sube:borrador','sube:foldername','sube:plantilla','sube:plmodo'
]);
const COPIA_CLAVES_BLOQUEADAS=new Set(['sube:pro','sube:srv','sube:equipo','sube:dupla','sube:perfil','sube:modo','sube:drvuser','sube:drvon','sube:iakey','sube:clientid','sube:cid','sube:eq','sube:eqcola','sube:eqdupla','sube:eqperfil','sube:eqpos','sube:eqvisto','sube:rootfolderid','sube:compartidos','sube:cping','sube:contar','sube:dpactual','sube:dpquitar','sube:lastsync','sube:mkpulso','sube:proxok','sube:limpiadots','sube:mapainfo','sube:mapaoff','sube:motor']);
function esClaveCopiaPermitida(k){return typeof k==='string'&&COPIA_CLAVES_PERMITIDAS.has(k)&&!COPIA_CLAVES_BLOQUEADAS.has(k)&&!['__proto__','prototype','constructor'].includes(k);}
function restaurarCopia(input){
  const file=input.files[0];input.value='';
  if(!file) return;
  const r=new FileReader();
  r.onload=()=>{
    let c;
    try{c=JSON.parse(r.result);if((c.app!=='verific'&&c.app!=='logimap')||!c.datos)throw 0;}
    catch(e){showToast('Ese archivo no es una copia de LogiMap',true);return;}
    confirm2('¿Restaurar la copia del '+(c.fecha||'').slice(0,10)+'? Reemplaza lo que hay ahora en este celular.',async function(){
      try{
        for(const [k,v] of Object.entries(c.datos)) if(esClaveCopiaPermitida(k)&&typeof v==='string'){
          if(k===SK.planillas||k===SK.historial||k===SK.listas){
            let valor;try{valor=JSON.parse(v);}catch(e){continue;}
            if(v.length<600000){try{localStorage.setItem(k,v);}catch(e){try{localStorage.removeItem(k);}catch{}}}else{try{localStorage.removeItem(k);}catch{}}
            if(typeof datoPut==='function')await datoPut(k,valor);
          }else if(k===SK.visits){
            let valor;try{valor=JSON.parse(v);}catch(e){continue;}
            const ts=_visitsUltTs=Math.max(Date.now(),_visitsUltTs+1);
            const enIdb=await datoPut(SK.visits,{ts,visits:valor});
            try{localStorage.setItem(k,v);localStorage.setItem(SK_VISTS,String(ts));}
            catch(e){if(enIdb===null||enIdb===undefined) throw e;localStorage.removeItem(k);localStorage.removeItem(SK_VISTS);}
          }else localStorage.setItem(k,v);
        }
        await fotosClear();
        for(const [id,f] of Object.entries(c.fotos||{})) await fotoPut(id,f);
        showToast('Copia restaurada ✓ Reiniciando…');
        setTimeout(()=>location.reload(),900);
      }catch(e){console.error(e);showToast('No se pudo restaurar',true);}
    });
  };
  r.readAsText(file);
}
