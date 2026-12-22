// Vehículo del mapa: el dibujo que marca dónde estás (camioneta, auto o flecha) y su movimiento suave
// Los tres están vistos desde arriba y apuntando al norte, en una caja de 48x88
const VEH_DEFS=`<defs>
<linearGradient id="@lz" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fde68a" stop-opacity=".75"/><stop offset="1" stop-color="#fde68a" stop-opacity="0"/></linearGradient>
<linearGradient id="@cz" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1536a8"/><stop offset=".16" stop-color="#2f6bff"/><stop offset=".5" stop-color="#5b93ff"/><stop offset=".84" stop-color="#2f6bff"/><stop offset="1" stop-color="#1536a8"/></linearGradient>
<linearGradient id="@bl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#aab6c8"/><stop offset=".15" stop-color="#f1f5f9"/><stop offset=".5" stop-color="#ffffff"/><stop offset=".85" stop-color="#f1f5f9"/><stop offset="1" stop-color="#aab6c8"/></linearGradient>
<linearGradient id="@vd" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#7dc4ee"/><stop offset=".45" stop-color="#1e3a5f"/><stop offset="1" stop-color="#0b1a30"/></linearGradient>
<linearGradient id="@f1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6ea2ff"/><stop offset=".5" stop-color="#3b7bff"/><stop offset=".5" stop-color="#1d4ed8"/><stop offset="1" stop-color="#1a41b4"/></linearGradient>
</defs>`;
const VEH_AUTO=`<path d="M12 8 L-4 -34 Q24 -46 52 -34 L36 8 Z" fill="url(#@lz)"/><g><rect x="3" y="18" width="5" height="14" rx="2" fill="#0b1220"/><rect x="40" y="18" width="5" height="14" rx="2" fill="#0b1220"/><rect x="3" y="60" width="5" height="14" rx="2" fill="#0b1220"/><rect x="40" y="60" width="5" height="14" rx="2" fill="#0b1220"/>
<path d="M24 3 C34 3 41 6 42 15 L43 34 L43 70 C43 81 38 85 24 85 C10 85 5 81 5 70 L5 34 L6 15 C7 6 14 3 24 3 Z" fill="url(#@cz)" stroke="#fff" stroke-width="2"/>
<path d="M12 8 Q24 4 36 8 L37 25 Q24 20 11 25 Z" fill="#fff" opacity=".13"/><path d="M15 9 L14 23 M33 9 L34 23" stroke="#12328f" stroke-width="1" opacity=".6"/>
<path d="M9.5 31 Q24 21 38.5 31 L35.5 41 Q24 36.5 12.5 41 Z" fill="url(#@vd)"/>
<path d="M12.5 72 Q24 77 35.5 72 L34 64.5 Q24 67 14 64.5 Z" fill="url(#@vd)"/>
<path d="M8.5 35 L11.5 43 L11.5 62 L8.5 68 Z M39.5 35 L36.5 43 L36.5 62 L39.5 68 Z" fill="#0f2442"/>
<rect x="13" y="42" width="22" height="22" rx="5" fill="#fff" opacity=".17"/><path d="M16 44 Q17 54 16 62" stroke="#fff" stroke-width="2" opacity=".4" fill="none" stroke-linecap="round"/>
<path d="M8 10 Q10 6 15 5.5 L13 11 Q10 11 8.5 14 Z M40 10 Q38 6 33 5.5 L35 11 Q38 11 39.5 14 Z" fill="#fffbe6"/>
<path d="M7.5 77 Q9 81.5 15 82.5 L14 79 Q10 78 8 74 Z M40.5 77 Q39 81.5 33 82.5 L34 79 Q38 78 40 74 Z" fill="#ff3b3b"/>
<path d="M5 33 L0.5 36 L1 39 L5 38 Z M43 33 L47.5 36 L47 39 L43 38 Z" fill="#1d4ed8" stroke="#fff" stroke-width=".8"/></g>`;
const VEH_CAMIONETA=`<path d="M12 8 L-4 -34 Q24 -46 52 -34 L36 8 Z" fill="url(#@lz)"/><g><rect x="2" y="16" width="5" height="14" rx="2" fill="#0b1220"/><rect x="41" y="16" width="5" height="14" rx="2" fill="#0b1220"/><rect x="2" y="64" width="5" height="14" rx="2" fill="#0b1220"/><rect x="41" y="64" width="5" height="14" rx="2" fill="#0b1220"/>
<path d="M24 2 C35 2 42 5 42.5 13 L44 26 L44 82 Q44 86 40 86 L8 86 Q4 86 4 82 L4 26 L5.5 13 C6 5 13 2 24 2 Z" fill="url(#@bl)" stroke="#64748b" stroke-width="1.2"/>
<path d="M9 19 Q24 10 39 19 L37 29 Q24 24.5 11 29 Z" fill="url(#@vd)"/>
<rect x="8" y="33" width="32" height="49" rx="3" fill="#fff" stroke="#cbd5e1"/><path d="M8 41 H40 M8 74 H40" stroke="#e2e8f0"/>
<path d="M24 45 c-6 0-10 4.3-10 9.7 C14 62 24 71 24 71 s10-9 10-16.3 C34 49.3 30 45 24 45 Z" fill="#1d4ed8"/><path d="M19.5 54.5 l3.3 3.4 6-6.5" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M7 11 Q9 5 15 4 L13 9.5 Q9.5 10 8 14 Z M41 11 Q39 5 33 4 L35 9.5 Q38.5 10 40 14 Z" fill="#fff3b0" stroke="#d6a419" stroke-width=".6"/>
<rect x="6" y="83" width="7" height="2.6" fill="#ef2b2b"/><rect x="35" y="83" width="7" height="2.6" fill="#ef2b2b"/>
<path d="M4.5 22 L-1 25 L0 29 L4.5 28 Z M43.5 22 L49 25 L48 29 L43.5 28 Z" fill="#334155"/></g>`;
const VEH_FLECHA=`<circle cx="24" cy="44" r="33" fill="#2563eb" opacity=".16"/><g>
<path d="M24 12 L48 70 Q49 75 44 73.5 L24 64 L4 73.5 Q-1 75 0 70 Z" fill="#fff" stroke="#fff" stroke-width="7" stroke-linejoin="round"/>
<path d="M24 12 L48 70 Q49 75 44 73.5 L24 64 L4 73.5 Q-1 75 0 70 Z" fill="url(#@f1)" stroke="url(#@f1)" stroke-width="1" stroke-linejoin="round"/></g>`;
const VEHICULOS={
  camioneta:{nombre:'Camioneta',det:'Con el logo de LogiMap en el techo',svg:VEH_CAMIONETA},
  auto:{nombre:'Auto',det:'Azul, con las luces prendidas',svg:VEH_AUTO},
  flecha:{nombre:'Flecha',det:'Como la de los GPS: sirve también a pie o en moto',svg:VEH_FLECHA}
};
let _vehN=0;
function vehiculoActual(){const v=lsGet('sube:vehiculo');return Object.prototype.hasOwnProperty.call(VEHICULOS,v)?v:'camioneta';}
// cada dibujo lleva sus propios nombres de degradé: si se repiten, el navegador puede tomar los de otro
function vehiculoSvg(v,w){
  const p='v'+(++_vehN)+'_';
  return `<svg width="${w}" height="${Math.round(w*88/48)}" viewBox="0 0 48 88" aria-hidden="true">${(VEH_DEFS+VEHICULOS[v].svg).replace(/@/g,p)}</svg>`;
}
function vehiculoEscala(z){return z>=16?1:z>=14?.82:.66;} // de lejos, más chico: no tapa los puntos
function iconoVehiculo(rumbo){
  return L.divIcon({
    html:`<div class="veh" style="transform:rotate(${rumbo.toFixed(1)}deg) scale(${vehiculoEscala(mapa.getZoom())})">${vehiculoSvg(vehiculoActual(),33)}</div>`,
    className:'veh-caja',iconSize:[44,60],iconAnchor:[22,30],popupAnchor:[0,-30]
  });
}

// ── MOVIMIENTO: entre un dato del GPS y el siguiente el dibujo se desliza y dobla de a poco
let _veh=null; // {lat,lng,rumbo} lo que se ve · {ancla} último lugar firme · {de,a,t0,dur} tramo en curso
let _vehCuadro=0;
function vehGiro(de,a){return ((a-de)%360+540)%360-180;} // por el lado corto: de 350° a 10° son 20, no 340
function vehPintar(){
  const ll=[_veh.lat,_veh.lng];
  _autoMarker.setLatLng(ll);_autoCirculo.setLatLng(ll);
  const el=_autoMarker.getElement(),d=el&&el.firstElementChild;
  if(d) d.style.transform=`rotate(${_veh.rumbo.toFixed(1)}deg) scale(${vehiculoEscala(mapa.getZoom())})`;
}
function vehPaso(){
  _vehCuadro=0;
  if(!_veh||!_veh.a||!mapa||!_autoMarker) return;
  const {de,a}=_veh,t=Date.now()-_veh.t0,k=Math.max(0,Math.min(1,t/_veh.dur));
  const g=Math.max(0,Math.min(1,t/Math.min(700,_veh.dur))),gs=g*g*(3-2*g);
  _veh.lat=de.lat+(a.lat-de.lat)*k;_veh.lng=de.lng+(a.lng-de.lng)*k;
  _veh.rumbo=de.rumbo+vehGiro(de.rumbo,a.rumbo)*gs;
  if(!mapa._animatingZoom) vehPintar();
  if(k<1||g<1||mapa._animatingZoom) _vehCuadro=requestAnimationFrame(vehPaso);
  else _veh.a=null;
}
function vehMover(lat,lng,acc,heading){
  const ahora=Date.now(),radio=Math.max(15,Math.min(acc||25,120));
  const puesto=_veh&&_autoMarker&&miUbicLayer.hasLayer(_autoMarker);
  if(!puesto){
    if(_vehCuadro){cancelAnimationFrame(_vehCuadro);_vehCuadro=0;}
    const r=Number.isFinite(heading)?heading:(_veh?_veh.rumbo:0);
    _veh={lat,lng,rumbo:r,ancla:{lat,lng},ts:ahora,a:null};
    if(_autoCirculo) miUbicLayer.removeLayer(_autoCirculo);
    _autoCirculo=L.circle([lat,lng],{radius:radio,color:'#3b82f6',weight:1,fillOpacity:.12,interactive:false}).addTo(miUbicLayer);
    _autoMarker=L.marker([lat,lng],{icon:iconoVehiculo(r),zIndexOffset:2000}).addTo(miUbicLayer).bindPopup('Estás acá');
    if(_seguirAuto) mapa.panTo([lat,lng],{animate:true,duration:.6});
    return;
  }
  _autoCirculo.setRadius(radio);
  const entre=ahora-_veh.ts;_veh.ts=ahora;
  const m=distM(_veh.ancla.lat,_veh.ancla.lng,lat,lng);
  // parado, el GPS igual baila unos metros: ni se mueve ni gira hasta alejarse de verdad
  if(m<Math.max(4,Math.min(15,(acc||0)*.25))) return;
  const rumbo=Number.isFinite(heading)?heading:(m>8?calcularRumbo(_veh.ancla.lat,_veh.ancla.lng,lat,lng):(_veh.a?_veh.a.rumbo:_veh.rumbo));
  _veh.ancla={lat,lng};
  const salto=m>400||document.hidden||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(salto){
    Object.assign(_veh,{lat,lng,rumbo,a:null});vehPintar();
    if(_seguirAuto) mapa.panTo([lat,lng],{animate:false});
    return;
  }
  // dura lo mismo que tardó en llegar el dato: así un tramo empalma con el otro
  const dur=Math.max(400,Math.min(2500,entre*1.05));
  Object.assign(_veh,{de:{lat:_veh.lat,lng:_veh.lng,rumbo:_veh.rumbo},a:{lat,lng,rumbo},t0:ahora,dur});
  if(!_vehCuadro) _vehCuadro=requestAnimationFrame(vehPaso);
  if(_seguirAuto) mapa.panTo([lat,lng],{animate:true,duration:dur/1000,easeLinearity:1});
}
function vehZoom(){if(_veh&&_autoMarker&&miUbicLayer&&miUbicLayer.hasLayer(_autoMarker)) vehPintar();}

// ── ELEGIRLO EN AJUSTES
function mostrarVehiculo(){const e=document.getElementById('vehActual');if(e)e.textContent='Usando: '+VEHICULOS[vehiculoActual()].nombre+' (tocá para cambiar)';}
function cerrarVehiculos(){const d=document.getElementById('vehDlg');if(d) d.remove();}
function elegirVehiculo(){
  cerrarVehiculos();
  const act=vehiculoActual(),d=document.createElement('div');
  d.id='vehDlg';d.className='mmas show veh-dlg';
  d.onclick=e=>{if(e.target===d) cerrarVehiculos();};
  d.innerHTML=`<div class="mmas-c" role="dialog" aria-label="Tu vehículo en el mapa">
    <div class="mmas-h"><strong>¿Cómo te ves en el mapa?</strong><button type="button" onclick="cerrarVehiculos()" aria-label="Cerrar"><svg class="ico" aria-hidden="true"><use href="#i-close"/></svg></button></div>
    ${Object.keys(VEHICULOS).map(k=>`<button type="button" class="veh-op${k===act?' on':''}" aria-pressed="${k===act}" onclick="usarVehiculo('${k}')">
      <span class="veh-mini">${vehiculoSvg(k,33)}</span><span class="veh-tx"><b>${VEHICULOS[k].nombre}</b><small>${VEHICULOS[k].det}</small></span>${k===act?'<span class="veh-ok">✓ En uso</span>':''}</button>`).join('')}
  </div>`;
  document.body.appendChild(d);
}
function usarVehiculo(k){
  if(!Object.prototype.hasOwnProperty.call(VEHICULOS,k)) return;
  lsSet('sube:vehiculo',k);mostrarVehiculo();cerrarVehiculos();
  if(_veh&&_autoMarker&&mapa) _autoMarker.setIcon(iconoVehiculo(_veh.rumbo));
  showToast('Listo ✓ '+VEHICULOS[k].nombre);
}
