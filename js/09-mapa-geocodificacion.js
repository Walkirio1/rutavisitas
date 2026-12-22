// Mapa (Leaflet) y geocodificación
// ═══════════════════════════════════════════════════════════
// ── MAPA Y GEOCODIFICACIÓN (OpenStreetMap + Georef AR / Nominatim, gratis y sin clave)
// ═══════════════════════════════════════════════════════════
let mapa = null;
let markersLayer = null;
let miUbicLayer = null;
let ubicando = null;      // índice en puntos[] del punto que se está ubicando a mano
let sinGeoAbierto = false;
let modoMarcar = false;     // true: tocar un pin lo marca/desmarca (azul); false: tocar un pin abre su info
let manualQ = {};          // texto escrito en el buscador manual, por índice de punto
let manualRes = {};        // resultados de la búsqueda manual, por índice de punto
let geocodingInProgress = false;

// Iconos SVG vectoriales nítidos dentro de cada pin (evita fallos de fuentes emoji en mapas)
const PIN_SVG_ICONS={
  '🏛️':'<g><polygon points="8.5,11.5 15,7.8 21.5,11.5" fill="#1e293b"/><rect x="8.5" y="11.8" width="13" height="1.3" fill="#1e293b"/><rect x="8.5" y="18.2" width="13" height="1.6" fill="#1e293b"/><rect x="9.6" y="13.1" width="1.6" height="5.1" fill="#1e293b"/><rect x="14.2" y="13.1" width="1.6" height="5.1" fill="#1e293b"/><rect x="18.8" y="13.1" width="1.6" height="5.1" fill="#1e293b"/></g>',
  '🏫':'<g><path d="M8.5 13 L15 8.2 L21.5 13 V19.8 H8.5 Z" fill="#1e293b"/><rect x="13.5" y="15.2" width="3" height="4.6" fill="#fff"/><circle cx="15" cy="12.2" r="1.2" fill="#fff"/></g>',
  '⚽':'<g><circle cx="15" cy="14.5" r="6.2" fill="#fff" stroke="#1e293b" stroke-width="1.3"/><polygon points="15,12 17.4,13.8 16.5,16.6 13.5,16.6 12.6,13.8" fill="#1e293b"/><path d="M15 8.5V12 M20.5 12.5L17.4 13.8 M18.5 19.5L16.5 16.6 M11.5 19.5L13.5 16.6 M9.5 12.5L12.6 13.8" stroke="#1e293b" stroke-width="1.1"/></g>',
  '🏪':'<g><rect x="9" y="12.5" width="12" height="7" rx="0.8" fill="#1e293b"/><path d="M8.2 12.5 L9.4 9.2 H20.6 L21.8 12.5 Z" fill="#0f172a"/><rect x="11" y="14.2" width="3.5" height="3" fill="#fff"/><rect x="16" y="14.2" width="3" height="5.3" fill="#fff"/></g>',
  '🏥':'<g><path d="M13.2 8.8 H16.8 V12.7 H20.7 V16.3 H16.8 V20.2 H13.2 V16.3 H9.3 V12.7 H13.2 Z" fill="#dc2626"/></g>',
  '🏢':'<g><rect x="10.2" y="8.2" width="9.6" height="11.8" rx="0.8" fill="#1e293b"/><rect x="11.8" y="9.8" width="2" height="2" fill="#fff"/><rect x="16.2" y="9.8" width="2" height="2" fill="#fff"/><rect x="11.8" y="13.2" width="2" height="2" fill="#fff"/><rect x="16.2" y="13.2" width="2" height="2" fill="#fff"/><rect x="14" y="16.6" width="2" height="3.4" fill="#fff"/></g>',
  '📍':'<g><circle cx="15" cy="14.5" r="4.8" fill="none" stroke="#1e293b" stroke-width="2"/><circle cx="15" cy="14.5" r="2" fill="#1e293b"/></g>',
  '⭐':'<g><polygon points="15,7.8 17.1,12.1 21.8,12.8 18.4,16.1 19.2,20.8 15,18.6 10.8,20.8 11.6,16.1 8.2,12.8 12.9,12.1" fill="#f59e0b" stroke="#b45309" stroke-width="1"/></g>'
};
function makeIcon(color, icono){
  const hayIc=Boolean(icono);
  const w=hayIc?38:34,h=hayIc?52:48;
  const circ=hayIc?'<circle cx="15" cy="14.5" r="10.5" fill="#fff"/>':'<circle cx="15" cy="15" r="6" fill="#fff"/>';
  const glifo=hayIc?(PIN_SVG_ICONS[icono]||`<text x="15" y="19" text-anchor="middle" font-size="13" fill="#1e293b">${escapeHtml(icono)}</text>`):'';
  const svg=`<svg width="${w}" height="${h}" viewBox="0 0 30 42" xmlns="http://www.w3.org/2000/svg">
    <path d="M15 0 C6.7 0 0 6.7 0 15 c0 11 15 27 15 27 s15-16 15-27 C30 6.7 23.3 0 15 0 z" fill="${color}"/>
    ${circ}${glifo}
  </svg>`;
  return L.divIcon({
    html:`<div class="pin-marker" style="position:relative;width:${w}px;height:${h}px">${svg}</div>`,
    className:'',
    iconSize:[w,h],
    iconAnchor:[Math.round(w/2),h],
    popupAnchor:[0,4-h]
  });
}
const ICON_SEL = (ic) => makeIcon('#3b82f6', ic);                  // azul: voy a visitarlo
const ICON_DEF = (ic, col) => makeIcon(col || '#94a3b8', ic);     // gris o color de lista: no en ruta
const ICON_DONE = (ic) => makeIcon('#10b981', ic);                 // verde: visitado
const ICON_CERRADO = (ic) => makeIcon('#ef4444', ic);              // rojo: cerrado o no se visitó
// punto de partida: pin naranja con una banderita
let inicioId = lsGet('sube:inicio') || null;   // id del punto donde arranco (vacío = desde mi ubicación)
let modoInicio = false;                          // true: el próximo pin que se toca es el de partida
const ICON_INICIO = (ic) => {
  const base=makeIcon('#f97316',ic).options.html;
  const inner=base.replace(/^<div class="pin-marker"[^>]*>/,'').replace(/<\/div>$/,'');
  const w=ic?38:34,h=ic?52:48;
  return L.divIcon({
    html:`<div class="pin-marker" style="position:relative;width:${w}px;height:${h}px">${inner}<span style="position:absolute;top:-16px;left:50%;transform:translateX(-50%);font-size:20px;line-height:1">🚩</span></div>`,
    className:'',iconSize:[w,h],iconAnchor:[Math.round(w/2),h],popupAnchor:[0,-50]
  });
};

// Estado de una visita: 'ok' (visitado), 'cerrado' (comercio cerrado / domicilio inexistente),
// 'no' (marcado como no visitado) o null (sin visitar)
// Local cerrado: por una casilla del PDF que lo indica o por el NOMBRE del ítem marcado (no por su posición en la lista)
const RE_CERRADO=/\bcerrad[oa]s?\b|inexistente|no existe/i;
function visitaCerrada(pl){
  if(!pl) return false;
  if(pl.cierra) return true;
  const items=pl.itemsC||CN;
  return (pl.chC||[]).some((m,i)=>m&&RE_CERRADO.test(items[i]||''));
}
function estadoVisita(id){
  const v=visits[id];if(!v) return null;
  if(v.noVisitado) return 'no';
  if(v.done) return visitaCerrada(v.planilla)?'cerrado':'ok';
  return null;
}

// Inicializar mapa una sola vez
function initMapa(){
  if(mapa)return;
  // Default: Rosario, Argentina
  mapa = L.map('mapa',{zoomControl:true,attributionControl:true}).setView([-32.9442,-60.6505],12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,
    attribution:'© OSM'
  }).addTo(mapa);
  markersLayer = L.layerGroup().addTo(mapa);
  mapa.on('zoomend',marcarTapados);
  mapa.on('dragstart',()=>{_seguirAuto=false;_mapaArrastrado=true;});
  miUbicLayer = L.layerGroup().addTo(mapa);
  mapa.on('click',e=>{
    if(ubicando===null) return;
    const pt=puntos[ubicando];
    ubicando=null;
    mapa.getContainer().style.cursor='';
    if(!pt) return;
    pt.lat=e.latlng.lat;pt.lng=e.latlng.lng;pt.geoErr=null;pt.geoProbadas=null;
    lsSet(SK.puntos,puntos);
    if(typeof listasSincronizarGeo==='function') listasSincronizarGeo();
    showToast('✓ Ubicado: '+(pt.nombre||pt.dir));
    renderMapa();
  });
  // El contenedor puede estar oculto o sin tamaño cuando se crea: se recalcula cada vez que cambia de tamaño
  try{new ResizeObserver(()=>{if(mapa) mapa.invalidateSize();}).observe(document.getElementById('mapa'));}catch(e){}
  setTimeout(()=>mapa.invalidateSize(),200);
}
// Si el mapa quedó en blanco (sin tamaño o sin cuadros dibujados), lo redibuja: evita tener que cerrar y abrir la app
function mapaMas(si){document.getElementById('mapaMas').classList.toggle('show',si);}
function repararMapa(intento){
  if(!mapa) return;
  const el=document.getElementById('mapa');
  if(!el||el.style.display==='none'||!el.offsetHeight) return;
  mapa.invalidateSize();
  const hay=el.querySelectorAll('.leaflet-tile-loaded').length;
  if(!hay&&(intento||0)<4){
    mapa.eachLayer(l=>{if(l.redraw) l.redraw();});
    setTimeout(()=>repararMapa((intento||0)+1),1500);
  }
}

// Renderizar markers en el mapa + lista de pendientes
function renderMapa(noFit){
  if(typeof renderListasMapa==='function') renderListasMapa();
  if(!mapa)return;
  markersLayer.clearLayers();

  const conGeo = puntos.filter(p=>p.lat&&p.lng);
  const sinGeo = puntos.filter(p=>!p.lat);

  // empty state
  document.getElementById('mapaVacio').style.display = puntos.length?'none':'block';
  document.getElementById('mapa').style.display = puntos.length?'block':'none';

  // leyenda con colores, cantidades y el interruptor de modo
  const nVisit=puntos.filter(p=>p.lat&&estadoVisita(p.id)==='ok').length;
  const nCerr=puntos.filter(p=>p.lat&&(estadoVisita(p.id)==='cerrado'||estadoVisita(p.id)==='no')).length;
  const nRuta=puntos.filter(p=>p.lat&&sel.has(p.id)&&!estadoVisita(p.id)).length;
  const nSin=conGeo.length-nVisit-nCerr-nRuta;
  const pt=(c)=>`<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${c};margin-right:4px;vertical-align:-1px"></span>`;
  const ley=document.getElementById('mapaLeyenda');
  const dato=(c,n,tx)=>n?`<span>${pt(c)}<b>${n}</b> ${tx}</span>`:'';
  if(ley) ley.innerHTML=dato('#3b82f6',nRuta,'por visitar')+dato('#10b981',nVisit,nVisit===1?'hecha':'hechas')+dato('#ef4444',nCerr,nCerr===1?'cerrada':'cerradas')+dato('#94a3b8',nSin,'fuera de ruta');
  const pIni=inicioId&&puntos.find(x=>x.id===inicioId);
  const opc=document.getElementById('mapaMasOpc');
  if(opc) opc.innerHTML=`<button class="btn bd" type="button" onclick="mapaMas(false);toggleModoInicio()">${IC('flag')} ${pIni?'Arranco en: '+escapeHtml((pIni.nombre||'').slice(0,22)):'Elegir dónde arranco'}</button>
    <button class="btn bd" type="button" onclick="mapaMas(false);toggleModoMapa()">${IC('check')} ${modoMarcar?'Dejar de marcar puntos':'Marcar puntos tocando el mapa'}</button>`;
  // si hay un modo activo se ve siempre sobre el mapa, con la forma de salir
  const modo=document.getElementById('mapaModo');
  if(modo) modo.innerHTML=modoInicio?`<button type="button" onclick="toggleModoInicio()">Tocá el punto donde arrancás ${IC('close')}</button>`:(modoMarcar?`<button type="button" onclick="toggleModoMapa()">Tocá los puntos que vas a visitar ${IC('close')}</button>`:'');

  // lista de puntos sin geocodificar (el cartel se puede tocar para ver cuáles son)
  const pendList=document.getElementById('geoPendList');
  if(sinGeo.length&&puntos.length){
    const items=sinGeo.map(p=>{
      const i=puntos.indexOf(p);
      return `<div style="padding:8px 0;border-top:1px solid rgba(212,165,116,.2)">
        <div style="font-weight:700;color:var(--text)">${escapeHtml(p.nombre||'(sin nombre)')} <span style="color:var(--text-mute);font-weight:500">· ID ${escapeHtml(p.id)}</span></div>
        <div style="color:var(--text-soft);margin:2px 0">${escapeHtml(p.dir)}${p.localidad?' · '+escapeHtml(p.localidad):''}</div>
        <div style="color:var(--text-mute);margin-bottom:6px">Motivo: ${escapeHtml(p.geoErr||'todavía no se buscó')}${p.geoProbadas&&p.geoProbadas.length?'<br>Probé: '+escapeHtml(p.geoProbadas.join(' · ')):''}</div>
        <div style="display:flex;gap:6px;margin-bottom:6px">
          <input type="text" value="${escapeHtml(manualQ[i]!==undefined?manualQ[i]:(p.dir||''))}" placeholder="Corregí la dirección o escribí el nombre del lugar"
                 oninput="manualQ[${i}]=this.value" onkeydown="if(event.key==='Enter')buscarManual(${i})" style="flex:1;min-width:0"/>
          <button class="sm sma" onclick="buscarManual(${i})">${IC('search')} Buscar</button>
        </div>
        ${htmlResultadosManual(i)}
        <button class="sm smh" onclick="ubicarManual(${i})">${IC("target")} Ubicar tocando el mapa</button>
      </div>`;
    }).join('');
    pendList.innerHTML=`<div class="geo-pend">
      <div onclick="toggleSinGeo()" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:8px">
        <span>${IC('alert')} <strong>${sinGeo.length}</strong> punto${sinGeo.length>1?'s':''} sin ubicación</span>
        <span style="text-decoration:underline">${sinGeoAbierto?'Ocultar ▲':'Ver cuáles ▼'}</span>
      </div>
      ${ubicando!==null?`<div style="margin-top:8px;padding:7px;background:rgba(16,185,129,.12);border-radius:8px;color:#10b981;font-weight:600">👆 Tocá el mapa donde está el punto. <a href="#" onclick="cancelarUbicar();return false" style="color:#10b981">Cancelar</a></div>`:''}
      ${sinGeoAbierto?`<div style="margin-top:8px">${items}</div>`:''}
    </div>`;
  }else{
    pendList.innerHTML='';
  }

  // markers
  const bounds=[];
  conGeo.forEach((p,i)=>{
    const enRuta = sel.has(p.id);
    const est = estadoVisita(p.id);
    const esInicio = inicioId===p.id && !est;
    const listaAct = (typeof listaActivaId!=='undefined'&&listaActivaId&&Array.isArray(listasGuardadas))?listasGuardadas.find(x=>x.id===listaActivaId):null;
    const ico = p.listaIcono || (listaAct && listaAct.icono) || '';
    const colLista = p.listaColor || (listaAct && listaAct.color) || '';
    const icon = est==='ok'?ICON_DONE(ico):(est?ICON_CERRADO(ico):(esInicio?ICON_INICIO(ico):(enRuta?ICON_SEL(ico):ICON_DEF(ico, colLista))));
    // los colores (voy / visitado / cerrado) quedan por encima de los grises
    const prio = (est||enRuta||esInicio)?1:0;
    const marker = L.marker([p.lat,p.lng],{icon,zIndexOffset:prio*1000}).addTo(markersLayer);
    marker._puntoId=p.id;marker._prio=prio;
    const gmUrl = urlNavegar(p.lat,p.lng);
    const rub = typeof rubroDePunto==='function'?rubroDePunto(p):(p.tipo||'');
    const popup = `
      <div class="popup-title">${escapeHtml(p.nombre)}</div>
      ${p.listaNombre?`<div class="popup-id" style="color:var(--text-soft);font-weight:700">${escapeHtml(p.listaIcono||'📁')} ${escapeHtml(p.listaNombre)}</div>`:''}
      ${rub?`<div class="popup-id" style="color:var(--text-soft);font-weight:600">🏪 ${escapeHtml(rub)}</div>`:''}
      <div class="popup-dir">${escapeHtml(p.dir)}</div>
      <div class="popup-id">ID: ${escapeHtml(p.id)}${p.localidad?' · '+escapeHtml(p.localidad):''}</div>
      <a href="${gmUrl}" target="_blank" rel="noopener" class="popup-btn gm"><svg class="ico" style="vertical-align:-2px"><use href="#i-nav"/></svg> Ir con ${NAV_APPS[appNav()].nombre}</a>
      <button class="popup-btn" style="margin-top:5px;background:${esInicio?'#f97316':''};color:${esInicio?'#fff':''}" data-id="${escapeHtml(p.id)}" onclick="fijarInicio(this.dataset.id)">${IC('flag')} ${esInicio?'Arrancás acá (quitar)':'Arrancar desde acá'}</button>
      <button class="popup-btn" style="margin-top:5px" data-id="${escapeHtml(p.id)}" onclick="toggleSelFromMap(this.dataset.id)">${enRuta?'<svg class="ico" style="vertical-align:-2px"><use href="#i-check"/></svg> En ruta':'<svg class="ico" style="vertical-align:-2px"><use href="#i-plus"/></svg> Agregar a ruta'}</button>
      <button class="popup-btn" style="margin-top:5px;${est==='ok'?'':'background:#10b981;color:#fff'}" data-id="${escapeHtml(p.id)}" onclick="toggleHechaFromMap(this.dataset.id)">${est==='ok'?'↩ Desmarcar hecha':'<svg class="ico" style="vertical-align:-2px"><use href="#i-check"/></svg> Marcar como hecha'}</button>
    `;
    if(modoInicio){
      marker.on('click',()=>fijarInicio(p.id));
    }else if(modoMarcar){
      marker.on('click',()=>marcarDesdeMapa(p.id));
    }else{
      marker.bindPopup(popup);
    }
    bounds.push([p.lat,p.lng]);
  });

  marcarTapados();

  // Al abrir el mapa priorizar la ubicación actual del auto si hay GPS reciente
  const tieneUbiReciente=typeof _ubi!=='undefined'&&_ubi&&Date.now()-_ubi.ts<5*60000;
  if(noFit){
    // sin reencuadrar
  }else if(tieneUbiReciente){
    _seguirAuto=true;_mapaArrastrado=false;
    mapa.setView([_ubi.lat,_ubi.lng],Math.max(mapa.getZoom()||16,16));
  }else if(bounds.length===1){
    mapa.setView(bounds[0],15);
  }else if(bounds.length>1){
    mapa.fitBounds(bounds,{padding:[40,40],maxZoom:15});
  }
  if(tieneUbiReciente){
    actualizarAutoMapa(_ubi.lat,_ubi.lng,_ubi.prec,_ubi.heading);
  }
}

function ubicarAutoAlAbrirMapa(){
  if(!mapa) return;
  _mapaArrastrado=false;
  if(typeof _ubi!=='undefined'&&_ubi&&Date.now()-_ubi.ts<5*60000){
    _seguirAuto=true;
    mapa.setView([_ubi.lat,_ubi.lng],Math.max(mapa.getZoom()||16,16));
    actualizarAutoMapa(_ubi.lat,_ubi.lng,_ubi.prec,_ubi.heading);
    return;
  }
  if(typeof _esIOS==='function'&&_esIOS()&&!lsGet('sube:proxok')) return;
  if(!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(pos=>{
    const lat=pos.coords.latitude,lng=pos.coords.longitude,prec=pos.coords.accuracy||0,heading=pos.coords.heading;
    if(typeof _ubi!=='undefined') _ubi={lat,lng,prec,heading,ts:Date.now()};
    actualizarAutoMapa(lat,lng,prec,heading);
    if(mapa&&!_mapaArrastrado&&(typeof _tabPos==='undefined'||_tabPos===2)){
      _seguirAuto=true;
      mapa.setView([lat,lng],Math.max(mapa.getZoom()||16,16));
    }
  },()=>{},{enableHighAccuracy:true,maximumAge:60000,timeout:8000});
}

// ── AUTITO GPS EN TIEMPO REAL
let _autoMarker=null,_autoCirculo=null,_seguirAuto=false,_mapaArrastrado=false,_autoUltPos=null,_autoRumbo=0;
function calcularRumbo(aLat,aLng,bLat,bLng){
  const r=x=>x*Math.PI/180,dl=r(bLng-aLng),y=Math.sin(dl)*Math.cos(r(bLat)),
    x=Math.cos(r(aLat))*Math.sin(r(bLat))-Math.sin(r(aLat))*Math.cos(r(bLat))*Math.cos(dl);
  return (Math.atan2(y,x)*180/Math.PI+360)%360;
}
function iconoAuto(deg){
  const d=Math.round(deg||0);
  const html=`<div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center">
    <div style="position:absolute;inset:0;transform:rotate(${d}deg);pointer-events:none">
      <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><polygon points="22,1 27,10 17,10" fill="#2563eb" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>
    </div>
    <div style="width:30px;height:30px;border-radius:50%;background:#2563eb;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(37,99,235,.55);display:flex;align-items:center;justify-content:center">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11v7a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H8v1a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7zm2.2-4L6.3 10h11.4L16.8 7H7.2zM7.5 14a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5zm9 0a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5z"/></svg>
    </div>
  </div>`;
  return L.divIcon({html,className:'',iconSize:[44,44],iconAnchor:[22,22],popupAnchor:[0,-22]});
}
function actualizarAutoMapa(lat,lng,acc,heading){
  if(!mapa||!miUbicLayer) return;
  let nuevoRumbo=_autoRumbo;
  if(Number.isFinite(heading)) nuevoRumbo=heading;
  else if(_autoUltPos&&typeof distM==='function'&&distM(_autoUltPos.lat,_autoUltPos.lng,lat,lng)>8){
    nuevoRumbo=calcularRumbo(_autoUltPos.lat,_autoUltPos.lng,lat,lng);
  }
  _autoUltPos={lat,lng};
  const rad=Math.max(15,Math.min(acc||25,120));
  if(_autoCirculo&&miUbicLayer.hasLayer(_autoCirculo)){
    _autoCirculo.setLatLng([lat,lng]);_autoCirculo.setRadius(rad);
  }else{
    _autoCirculo=L.circle([lat,lng],{radius:rad,color:'#3b82f6',weight:1,fillOpacity:.12}).addTo(miUbicLayer);
  }
  if(_autoMarker&&miUbicLayer.hasLayer(_autoMarker)){
    _autoMarker.setLatLng([lat,lng]);
    if(Math.abs(nuevoRumbo-_autoRumbo)>10){_autoRumbo=nuevoRumbo;_autoMarker.setIcon(iconoAuto(_autoRumbo));}
  }else{
    _autoRumbo=nuevoRumbo;
    _autoMarker=L.marker([lat,lng],{icon:iconoAuto(_autoRumbo),zIndexOffset:2000}).addTo(miUbicLayer).bindPopup('🚗 Tu posición en tiempo real');
  }
  if(_seguirAuto) mapa.panTo([lat,lng],{animate:true,duration:0.6});
}

// Resultados de la búsqueda manual de un punto
function htmlResultadosManual(i){
  const r=manualRes[i];
  if(r===undefined) return '';
  if(r==='buscando') return '<div style="color:var(--text-mute);margin-bottom:6px">⏳ Buscando…</div>';
  if(r==='sinred')   return '<div style="color:#f59e0b;margin-bottom:6px">Sin conexión: probá de nuevo en un momento</div>';
  if(!r.length)      return '<div style="color:#f59e0b;margin-bottom:6px">No encontré nada. Probá con otra forma de escribirla o tocá el mapa.</div>';
  return '<div style="margin-bottom:6px;color:var(--text-mute)">Elegí el correcto:'+r.map((x,j)=>
    `<button class="sm smh" style="display:block;width:100%;text-align:left;margin-top:5px;white-space:normal" onclick="elegirResultado(${i},${j})">📍 ${escapeHtml(x.label)}</button>`
  ).join('')+'</div>';
}

// Busca candidatos para un texto libre (dirección corregida o nombre del lugar) en Argentina
async function buscarCandidatos(texto,localidad){
  const out=[],vistos=new Set();
  let hubo=false;
  const add=(lat,lng,label)=>{
    lat=Number(lat);lng=Number(lng);
    if(!enRosario(lat,lng)) return;
    const k=lat.toFixed(4)+','+lng.toFixed(4),kl='t:'+String(label).trim().toLowerCase();
    if(vistos.has(k)||vistos.has(kl)) return; // mismo lugar o mismo texto: no repetir
    vistos.add(k);vistos.add(kl);out.push({lat,lng,label});
  };
  const {calle,altura,bis}=partirDireccion(texto);
  const cands=calle?variantesCalle(calle):[];
  const loc=(localidad||'').trim();
  let ids=[];try{ids=await idsLocalidad(loc);}catch(e){console.warn('manual localidad:',e);}
  // en Rosario, primero el buscador de la Municipalidad (distingue el bis); el que coincide con lo escrito va arriba
  if(ids[0]===ID_ROSARIO&&altura) for(const c of cands.slice(0,4)){
    try{
      const l=await buscarMuniRosario(c,altura);hubo=true;
      l.sort((a,b)=>(b.bis===bis)-(a.bis===bis)).forEach(x=>add(x.lat,x.lng,x.nombre+', Rosario'));
      if(l.length) break;
    }catch(e){console.warn('manual rosario:',e);break;}
  }
  for(const c of cands.slice(0,4)){
      try{
        const url='https://apis.datos.gob.ar/georef/api/direcciones?max=3'+paramLocalidad(ids,loc)+'&direccion='+encodeURIComponent(c+(altura?' '+altura:''));
        const d=await fetchJson(url);hubo=true;
        for(const r of (d&&d.direcciones)||[]){
          const u=r.ubicacion;
          if(u){
            const loca=(r.localidad_censal&&r.localidad_censal.nombre)||loc;
            const prov=(r.provincia&&r.provincia.nombre)||'';
            add(u.lat,u.lon,(((r.calle&&r.calle.nombre)||c)+' '+((r.altura&&r.altura.valor)||altura)).trim()+[loca,prov].filter(Boolean).map(x=>', '+x).join(''));
          }
        }
      }catch(e){console.warn('manual georef:',e);}
  }
  const pedidos=['&q='+encodeURIComponent(texto+(loc?', '+loc:''))];
  if(cands[0]) pedidos.unshift('&street='+encodeURIComponent((altura?altura+' ':'')+cands[0])+(loc?'&city='+encodeURIComponent(loc):''));
  for(const extra of pedidos){
    try{
      await esperarOsm();
      const d=await fetchJson('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=ar'+extra);hubo=true;
      for(const r of d||[]) add(parseFloat(r.lat),parseFloat(r.lon),(r.display_name||'').split(',').slice(0,4).join(','));
    }catch(e){console.warn('manual nominatim:',e);}
  }
  return {lista:out.slice(0,6),hubo};
}

async function buscarManual(i){
  const pt=puntos[i];if(!pt) return;
  const texto=(manualQ[i]!==undefined?manualQ[i]:pt.dir||'').trim();
  if(!texto){showToast('Escribí una dirección o un lugar',true);return;}
  manualRes[i]='buscando';renderMapa(true);
  const {lista,hubo}=await buscarCandidatos(texto,pt.localidad);
  manualRes[i]=lista.length?lista:(hubo?[]:'sinred');
  renderMapa(true);
}

// Al elegir un resultado el punto sale de "sin ubicación" y aparece en el mapa
function elegirResultado(i,j){
  const pt=puntos[i],x=manualRes[i]&&manualRes[i][j];
  if(!pt||!x) return;
  pt.lat=x.lat;pt.lng=x.lng;pt.geoErr=null;pt.geoProbadas=null;pt.geoUsada='manual: '+x.label;
  delete manualRes[i];delete manualQ[i];
  lsSet(SK.puntos,puntos);
  if(typeof listasSincronizarGeo==='function') listasSincronizarGeo();
  renderMapa();
  mapa.setView([pt.lat,pt.lng],17);
  showToast('✓ Ubicado en el mapa: '+(pt.nombre||pt.dir));
}

function toggleSinGeo(){sinGeoAbierto=!sinGeoAbierto;renderMapa(true);}

function ubicarManual(i){
  if(!puntos[i]) return;
  ubicando=i;
  mapa.getContainer().style.cursor='crosshair';
  showToast('Tocá el mapa donde está: '+(puntos[i].nombre||puntos[i].dir));
  renderMapa(true);
  document.getElementById('mapa').scrollIntoView({behavior:'smooth',block:'center'});
}

function cancelarUbicar(){
  ubicando=null;
  if(mapa)mapa.getContainer().style.cursor='';
  renderMapa(true);
}

// ── PUNTOS TAPADOS: si un pin queda tapado (≥85 %) por otro, el de abajo titila suave para saber que hay un comercio ahí atrás
function pulsoTapadosActivo(){return lsGet('sube:mkpulso')!==false;}
function marcarTapados(){
  if(!mapa||!markersLayer) return;
  const items=[];
  markersLayer.eachLayer(mk=>{
    if(mk._puntoId===undefined||!mk.getElement) return;
    const el=mk.getElement();if(!el) return;
    el.classList.remove('mk-tapado');
    items.push({el,p:mapa.latLngToLayerPoint(mk.getLatLng()),prio:mk._prio||0});
  });
  if(!pulsoTapadosActivo()) return;
  const W=34,H=48; // tamaño del pin
  for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
    const a=items[i],b=items[j],dx=Math.abs(a.p.x-b.p.x),dy=Math.abs(a.p.y-b.p.y);
    if(dx>=W||dy>=H) continue;
    if((W-dx)*(H-dy)/(W*H)<0.85) continue;
    // abajo queda el de menor prioridad (gris); si son iguales, el más al norte (Leaflet dibuja encima al de más al sur)
    const abajo=a.prio!==b.prio?(a.prio<b.prio?a:b):(a.p.y<=b.p.y?a:b);
    abajo.el.classList.add('mk-tapado');
  }
}
function togglePulsoTapados(){
  lsSet('sube:mkpulso',!pulsoTapadosActivo());
  marcarTapados();actualizarPulsoEst();
  showToast(pulsoTapadosActivo()?'Los puntos tapados titilan en el mapa':'Aviso de puntos tapados desactivado');
}
function actualizarPulsoEst(){const e=document.getElementById('pulsoEst');if(e)e.textContent=pulsoTapadosActivo()?'Activado · el pin de abajo titila':'Desactivado';}
