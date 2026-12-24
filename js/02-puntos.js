// Estado de la interfaz, arranque, pestañas, panel de ajustes, lista de puntos, importar Excel
// ── ESTADO UI (declarado antes del init para evitar temporal dead zone)
let filtroGeoP = false;   // filtro de pestaña Puntos: si true, muestra solo los sin geocodificar
let filtroV = 'ruta';     // filtro de pestaña Visitas: 'ruta' | 'hechas' | 'pend'
let toastTm = null;       // timer del toast

// ── INIT
/* (se ejecuta al final, en js/99-arranque.js) */
/* (se ejecuta al final, en js/99-arranque.js) */ /* (se ejecuta al final, en js/99-arranque.js) */ /* (se ejecuta al final, en js/99-arranque.js) */ /* (se ejecuta al final, en js/99-arranque.js) */ /* (se ejecuta al final, en js/99-arranque.js) */

// ── TABS
function showTab(n){
  // Marcar tab visible "on" sólo si es 0,1,2 (las que quedan en la barra)
  const pos=n<3?n:3; // las pantallas del menú de ajustes (3-6) cuentan como "Ajustes"
  _tabPos=pos;
  document.querySelectorAll('.tab').forEach((t,i)=>t.classList.toggle('on',i===pos));
  document.querySelector('.tabs').style.setProperty('--i',pos);
  document.querySelectorAll('.pnl').forEach((p,i)=>p.classList.toggle('on',i===n));
  // Mostrar barra "Volver a Configuración" sólo en paneles del menú config (3-6)
  const bar=document.getElementById('backCfgBar');
  if(bar) bar.classList.toggle('show', n>=3);
  document.body.classList.toggle('sin-inst',n===2||n>=3); // el cartel de instalar no tapa el mapa ni Ajustes
  if(n===1){renderV();updStats();}
  if(n===2){const listo=()=>{if(_tabPos!==2&&!document.getElementById('t2').classList.contains('on')) return;renderMapa();ubicarAutoAlAbrirMapa();proxActualizar();llegadaPintar();};if(mapa) listo();else{renderMapa();abrirMapa().then(listo);}[60,300,900].forEach(ms=>setTimeout(()=>{if(_tabPos===2) repararMapa();},ms));}
  if(n===5){renderDriveTab();}
  if(n===6) renderRes();
}

// ── PANEL DE CONFIGURACIÓN (slide-in) ──
let _tabPos=0;
function ponerPastilla(pos){
  document.querySelectorAll('.tab').forEach((t,i)=>t.classList.toggle('on',i===pos));
  document.querySelector('.tabs').style.setProperty('--i',pos);
}
function openCfg(){
  document.body.classList.add('sin-inst');
  ponerPastilla(3);
  document.getElementById('cfgOverlay').classList.add('show');
  document.getElementById('cfgPanel').classList.add('show');
}
function closeCfg(){
  ponerPastilla(_tabPos);
  document.body.classList.toggle('sin-inst',_tabPos>=2);
  document.getElementById('cfgOverlay').classList.remove('show');
  document.getElementById('cfgPanel').classList.remove('show');
}
function openFromCfg(n){
  closeCfg();
  // Pequeño delay para que se vea la animación de cierre antes de cambiar el panel
  setTimeout(()=>showTab(n), 180);
}
// Cerrar el panel con ESC
/* (se ejecuta al final, en js/99-arranque.js) */

// ── RENDER PUNTOS
// (filtroGeoP ya declarado arriba)

// búsqueda tolerante: sin tildes ni mayúsculas, varias palabras (todas deben estar) y una letra de error en palabras largas ("Corrientez" encuentra "Corrientes")
const _bn=t=>String(t==null?'':t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function _dist1(a,b){ // ¿difieren en como mucho una letra (cambiada, sobrante o faltante)?
  if(a===b) return true;if(Math.abs(a.length-b.length)>1) return false;
  let i=0;while(i<a.length&&i<b.length&&a[i]===b[i]) i++;
  if(a.length===b.length) return a.slice(i+1)===b.slice(i+1);
  return a.length>b.length?a.slice(i+1)===b.slice(i):b.slice(i+1)===a.slice(i);
}
function coincideBusqueda(p,q){
  const texto=_bn(p.nombre+' '+p.dir+' '+(p.localidad||'')+' '+p.id),pals=texto.split(/[^a-z0-9]+/).filter(Boolean);
  return _bn(q).split(/\s+/).filter(Boolean).every(w=>texto.includes(w)||(w.length>=5&&pals.some(x=>x.length>=4&&_dist1(w,x.slice(0,w.length+1))||_dist1(w,x))));
}
// En la calle se busca por dirección: es lo principal en toda la app y el nombre del lugar va abajo
const titPunto=p=>(p&&(p.dir||p.nombre))||'';
const subPunto=p=>p&&p.dir&&p.nombre&&_bn(p.nombre)!==_bn(p.dir)?p.nombre:'';
// "Av. Pellegrini 1200" se ordena por la P; la altura, como número (780 antes que 1107)
const calleOrden=p=>_bn(titPunto(p)).trim().replace(/^(avenida|avda|av|bulevar|boulevard|blvd|bvar|bv|calle|pasaje|pje)\b[.\s]*(?=\S)/,'').replace(/^[^a-z0-9]+/,'');
const _compCalle=new Intl.Collator('es',{numeric:true});
const porDireccion=l=>l.map(p=>[calleOrden(p),p]).sort((a,b)=>_compCalle.compare(a[0],b[0])).map(x=>x[1]);
const letraPunto=p=>{const c=calleOrden(p)[0]||'';return /[a-z]/.test(c)?c.toUpperCase():(c?'0-9':'#');};
function irALetra(l){
  const e=[...document.querySelectorAll('#plist .p-letra')].find(x=>x.dataset.l===l),c=document.getElementById('t0'),b=document.getElementById('pLetras');
  if(e) c.scrollTop+=e.getBoundingClientRect().top-c.getBoundingClientRect().top-b.offsetHeight-4;
}
function renderP(){
  if(typeof renderListas==='function') renderListas();
  const q=(document.getElementById('qin')||{value:''}).value;
  let list = q.trim() ? puntos.filter(p=>coincideBusqueda(p,q)) : puntos;
  if(filtroGeoP) list = list.filter(p=>p.geoErr || (!p.lat && !p.geoErr)); // sin ubicación
  list=porDireccion(list);
  document.getElementById('cntBadge').textContent=list.length;
  document.getElementById('t0').classList.toggle('con-puntos',puntos.length>0);
  document.getElementById('btnLimpiar').style.display=puntos.length?'':'none';
  document.getElementById('sbWrap').style.display=puntos.length?'':'none';
  document.getElementById('pVacio').style.display=puntos.length?'none':'block';
  pintarEjemplo();

  // Banner de puntos sin ubicación
  const sinGeo = puntos.filter(p=>p.geoErr || (!p.lat && !p.geoErr));
  const warnEl = document.getElementById('geoWarnP');
  if(warnEl){
    if(sinGeo.length && puntos.length){
      const txt = filtroGeoP
        ? `Mostrando solo los <strong>${sinGeo.length}</strong> puntos sin ubicación. <strong>Ver todos</strong>`
        : `Hay <strong>${sinGeo.length}</strong> punto${sinGeo.length>1?'s':''} sin ubicación en el mapa. <strong>Ver cuáles</strong>`;
      warnEl.innerHTML = `<span class="gw-ic"><svg class="ico" style="vertical-align:-2px"><use href="#i-alert"/></svg></span><span class="gw-tx">${txt}</span><span class="gw-ar">${filtroGeoP?'<svg class="ico" style="vertical-align:-2px"><use href="#i-close"/></svg>':'<svg class="ico" style="vertical-align:-2px"><use href="#i-arrow-right"/></svg>'}</span>`;
      warnEl.style.display='flex';
    }else{
      warnEl.style.display='none';
    }
  }

  // Botones bulk
  const bulk=document.getElementById('bulkActions');
  const btnAdd=document.getElementById('btnAddAll');
  const btnRem=document.getElementById('btnRemoveAll');
  if(puntos.length){
    bulk.style.display='flex';
    const noSel = puntos.filter(p=>!sel.has(p.id)).length;
    const siSel = puntos.length - noSel;
    btnAdd.style.display = noSel>0 ? '' : 'none';
    btnAdd.innerHTML = noSel===puntos.length ? '<svg class="ico" style="vertical-align:-2px"><use href="#i-plus"/></svg> Sumar todos a la ruta' : `<svg class="ico" style="vertical-align:-2px"><use href="#i-plus"/></svg> Sumar ${noSel} más`;
    btnRem.style.display = siSel>0 ? '' : 'none';
    btnRem.innerHTML = siSel===puntos.length ? '<svg class="ico" style="vertical-align:-2px"><use href="#i-minus"/></svg> Quitar todos' : `<svg class="ico" style="vertical-align:-2px"><use href="#i-minus"/></svg> Quitar ${siSel}`;
  }else{
    bulk.style.display='none';
  }

  const plist=document.getElementById('plist'),letras=[...new Set(list.map(letraPunto))],conLetras=list.length>=12&&letras.length>2;
  const barra=document.getElementById('pLetras');
  barra.style.display=conLetras?'':'none';
  barra.innerHTML=conLetras?letras.map(l=>`<button type="button" aria-label="Ir a ${l}" onclick="irALetra('${l}')">${l}</button>`).join(''):'';
  const variasLoc=new Set(list.map(p=>_bn(p.localidad).trim()).filter(Boolean)).size>1;let letra='';
  if(!list.length){
    plist.innerHTML = filtroGeoP ? '<div class="empty" style="padding:24px 14px"><span class="ei"><svg class="ico" style="vertical-align:-2px"><use href="#i-check-circle"/></svg></span><p>No hay puntos sin ubicación.</p></div>' : '';
    document.getElementById('pEmpty').style.display=(puntos.length&&!filtroGeoP)?'block':'none';
    return;
  }
  document.getElementById('pEmpty').style.display='none';
  plist.innerHTML=list.map(p=>{
    const l=letraPunto(p),corte=conLetras&&l!==letra?`<div class="p-letra" data-l="${l}">${l}</div>`:'';letra=l;
    const s=sel.has(p.id);
    const geoOk = p.lat && p.lng;
    const geoErr = !!p.geoErr;
    const geoPen = !geoOk && !geoErr;
    const geoBadge = geoOk
      ? `<span class="geo-tag ok" title="Ubicación en mapa"><svg class="ico" style="vertical-align:-2px"><use href="#i-pin"/></svg> En mapa</span>`
      : geoErr
        ? `<span class="geo-tag err" title="No se pudo ubicar: ${escapeHtml(p.geoErr)}"><svg class="ico" style="vertical-align:-2px"><use href="#i-alert"/></svg> Sin ubicación</span>`
        : `<span class="geo-tag pen"><svg class="ico" style="vertical-align:-2px"><use href="#i-hourglass"/></svg> Pendiente</span>`;
    return corte+`<div class="pi${s?' sel':''}${geoErr?' geo-err':''}">
      <div class="pb">
        <div class="pno">${escapeHtml(titPunto(p))}${variasLoc&&p.localidad?` <small>${escapeHtml(p.localidad)}</small>`:''}</div>
        ${subPunto(p)?`<div class="pd">${escapeHtml(subPunto(p))}</div>`:''}
        ${idVisible(p.id)?`<div class="pid">ID: ${escapeHtml(p.id)}</div>`:''}
        ${p.obs?`<div class="pobs" onclick="this.classList.toggle('todo')">${escapeHtml(p.obs)}</div>`:''}
        <span class="ptag ${(p.tipo||'').includes('Venta')?'tv':'tr'}">${escapeHtml(p.tipo)}</span>
        ${geoBadge}
        ${geoErr?`<div style="font-size:12px;color:#f59e0b;margin-top:3px">${escapeHtml(p.geoErr)}</div>`:''}
      </div>
      <button class="sm ${s?'smg':'smh'}" data-id="${escapeHtml(p.id)}" onclick="toggleSel(this.dataset.id)">${s?'<svg class="ico" style="vertical-align:-2px"><use href="#i-check"/></svg> En ruta':'+ A la ruta'}</button>
    </div>`;
  }).join('');
}

// Con puntos cargados, las formas de agregar quedan plegadas detrás de un botón
function agregarAbrir(si){
  const t=document.getElementById('t0'),b=document.getElementById('btnAgregar');
  const ab=t.classList.toggle('agregando',si);
  b.setAttribute('aria-expanded',String(ab));
  b.innerHTML=ab?IC('close')+' Cerrar':IC('plus')+' Agregar';
}
function toggleFiltroGeoP(){
  filtroGeoP = !filtroGeoP;
  renderP();
}

// tope de la ruta del día según el plan; la lista cargada solo se recorta en Gratis
const topePuntosRuta=()=>limitesActuales().maxPuntosDia;
function topePuntosGratis(){
  if(typeof esPro==='function'&&esPro()) return Infinity;
  const max=typeof limitesActuales==='function'?limitesActuales().maxPuntosDia:10;
  return Number(max)>0?Number(max):10;
}
// true si entra uno más en la ruta; si no, avisa del límite del plan
function hayLugarEnRuta(){
  const max=topePuntosRuta();
  if(sel.size<max) return true;
  if(typeof abrirModalPlan==='function') abrirModalPlan('puntos');
  showToast(nombrePlan()+' permite hasta '+max+' puntos por día',true);
  return false;
}
function agregarTodosARuta(){
  let noSel = puntos.filter(p=>!sel.has(p.id));
  if(!noSel.length){showToast('Ya están todos en la ruta');return;}
  const max=topePuntosRuta();
  if(sel.size>=max){
    if(typeof abrirModalPlan==='function') abrirModalPlan('puntos');
    showToast(nombrePlan()+' permite hasta '+max+' puntos por día',true);
    return;
  }
  if(sel.size+noSel.length>max){
    noSel=noSel.slice(0,max-sel.size);
    if(typeof abrirModalPlan==='function') abrirModalPlan('puntos');
  }
  noSel.forEach(p=>sel.add(p.id));
  lsSet(SK.sel,[...sel]);
  renderP();updStats();if(typeof proxActualizar==='function') proxActualizar();
  showToast(`✓ ${noSel.length} punto${noSel.length>1?'s':''} agregado${noSel.length>1?'s':''} a la ruta`);
  triggerAutosave();
}

function quitarTodosDeRuta(){
  const enRuta = puntos.filter(p=>sel.has(p.id)).length;
  if(!enRuta) return;
  confirm2(`¿Quitar los ${enRuta} puntos de la ruta? No se borran de la lista de puntos, solo de tu ruta del día.`,()=>{
    puntos.forEach(p=>sel.delete(p.id));
    lsSet(SK.sel,[...sel]);
    renderP();updStats();if(typeof proxActualizar==='function') proxActualizar();
    showToast(`Ruta vaciada (${enRuta} quitados)`);
    triggerAutosave();
  });
}

function toggleSel(id){
  const punto = puntos.find(p=>p.id===id);
  const agregando = !sel.has(id);
  if(agregando){
    if(!hayLugarEnRuta()) return;
    sel.add(id);
  }else sel.delete(id);
  lsSet(SK.sel,[...sel]);
  renderP();updStats();if(typeof proxActualizar==='function') proxActualizar();
  // Aviso especial si está agregando un punto sin ubicación
  if(agregando && punto && !punto.lat){
    showToast('<svg class="ico" style="vertical-align:-2px"><use href="#i-alert"/></svg> Agregado, pero este punto NO está en el mapa',true);
  }else{
    showToast(agregando?'Agregado a la ruta ✓':'Quitado de la ruta');
  }
  triggerAutosave();
}
// (la carga de listas está en js/36-leer-listas.js)
