// Vehículo del mapa: el dibujo que marca dónde estás (traffic, chata, auto, moto o flecha), su color y su movimiento suave
// Todos están vistos desde arriba y apuntando al norte, en una caja de 48x88.
// {o} {b} {c}: el color elegido en oscuro, normal y claro · {l} borde · {g} logo · {h} tilde del logo
const VEH_DEFS=`<defs>
<linearGradient id="@lz" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fde68a" stop-opacity=".75"/><stop offset="1" stop-color="#fde68a" stop-opacity="0"/></linearGradient>
<linearGradient id="@cz" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{o}"/><stop offset=".16" stop-color="{b}"/><stop offset=".5" stop-color="{c}"/><stop offset=".84" stop-color="{b}"/><stop offset="1" stop-color="{o}"/></linearGradient>
<linearGradient id="@vd" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#7dc4ee"/><stop offset=".45" stop-color="#1e3a5f"/><stop offset="1" stop-color="#0b1a30"/></linearGradient>
<linearGradient id="@f1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{c}"/><stop offset=".5" stop-color="{b}"/><stop offset=".5" stop-color="{m}"/><stop offset="1" stop-color="{o}"/></linearGradient>
</defs>`;
const VEH_AUTO=`<path d="M12 8 L-4 -34 Q24 -46 52 -34 L36 8 Z" fill="url(#@lz)"/><g><rect x="3" y="18" width="5" height="14" rx="2" fill="#0b1220"/><rect x="40" y="18" width="5" height="14" rx="2" fill="#0b1220"/><rect x="3" y="60" width="5" height="14" rx="2" fill="#0b1220"/><rect x="40" y="60" width="5" height="14" rx="2" fill="#0b1220"/>
<path d="M24 3 C34 3 41 6 42 15 L43 34 L43 70 C43 81 38 85 24 85 C10 85 5 81 5 70 L5 34 L6 15 C7 6 14 3 24 3 Z" fill="url(#@cz)" stroke="{l}" stroke-width="2"/>
<path d="M12 8 Q24 4 36 8 L37 25 Q24 20 11 25 Z" fill="#fff" opacity=".13"/><path d="M15 9 L14 23 M33 9 L34 23" stroke="{o}" stroke-width="1" opacity=".8"/>
<path d="M9.5 31 Q24 21 38.5 31 L35.5 41 Q24 36.5 12.5 41 Z" fill="url(#@vd)"/>
<path d="M12.5 72 Q24 77 35.5 72 L34 64.5 Q24 67 14 64.5 Z" fill="url(#@vd)"/>
<path d="M8.5 35 L11.5 43 L11.5 62 L8.5 68 Z M39.5 35 L36.5 43 L36.5 62 L39.5 68 Z" fill="#0f2442"/>
<rect x="13" y="42" width="22" height="22" rx="5" fill="#fff" opacity=".17"/><path d="M16 44 Q17 54 16 62" stroke="#fff" stroke-width="2" opacity=".4" fill="none" stroke-linecap="round"/>
<path d="M8 10 Q10 6 15 5.5 L13 11 Q10 11 8.5 14 Z M40 10 Q38 6 33 5.5 L35 11 Q38 11 39.5 14 Z" fill="#fffbe6"/>
<path d="M7.5 77 Q9 81.5 15 82.5 L14 79 Q10 78 8 74 Z M40.5 77 Q39 81.5 33 82.5 L34 79 Q38 78 40 74 Z" fill="#ff3b3b"/>
<path d="M5 33 L0.5 36 L1 39 L5 38 Z M43 33 L47.5 36 L47 39 L43 38 Z" fill="{b}" stroke="{l}" stroke-width=".8"/></g>`;
const VEH_CAMIONETA=`<path d="M12 8 L-4 -34 Q24 -46 52 -34 L36 8 Z" fill="url(#@lz)"/><g><rect x="2" y="16" width="5" height="14" rx="2" fill="#0b1220"/><rect x="41" y="16" width="5" height="14" rx="2" fill="#0b1220"/><rect x="2" y="64" width="5" height="14" rx="2" fill="#0b1220"/><rect x="41" y="64" width="5" height="14" rx="2" fill="#0b1220"/>
<path d="M24 2 C35 2 42 5 42.5 13 L44 26 L44 82 Q44 86 40 86 L8 86 Q4 86 4 82 L4 26 L5.5 13 C6 5 13 2 24 2 Z" fill="url(#@cz)" stroke="{l}" stroke-width="1.6"/>
<path d="M9 19 Q24 10 39 19 L37 29 Q24 24.5 11 29 Z" fill="url(#@vd)"/>
<rect x="8" y="33" width="32" height="49" rx="3" fill="{c}" stroke="{o}" stroke-opacity=".45"/><path d="M8 41 H40 M8 74 H40" stroke="{o}" stroke-opacity=".3"/>
<path d="M24 45 c-6 0-10 4.3-10 9.7 C14 62 24 71 24 71 s10-9 10-16.3 C34 49.3 30 45 24 45 Z" fill="{g}"/><path d="M19.5 54.5 l3.3 3.4 6-6.5" stroke="{h}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M7 11 Q9 5 15 4 L13 9.5 Q9.5 10 8 14 Z M41 11 Q39 5 33 4 L35 9.5 Q38.5 10 40 14 Z" fill="#fff3b0" stroke="#d6a419" stroke-width=".6"/>
<rect x="6" y="83" width="7" height="2.6" fill="#ef2b2b"/><rect x="35" y="83" width="7" height="2.6" fill="#ef2b2b"/>
<path d="M4.5 22 L-1 25 L0 29 L4.5 28 Z M43.5 22 L49 25 L48 29 L43.5 28 Z" fill="#334155"/></g>`;
const VEH_FLECHA=`<circle cx="24" cy="44" r="33" fill="{b}" opacity=".2"/><g>
<path d="M24 12 L48 70 Q49 75 44 73.5 L24 64 L4 73.5 Q-1 75 0 70 Z" fill="{l}" stroke="{l}" stroke-width="7" stroke-linejoin="round"/>
<path d="M24 12 L48 70 Q49 75 44 73.5 L24 64 L4 73.5 Q-1 75 0 70 Z" fill="url(#@f1)" stroke="url(#@f1)" stroke-width="1" stroke-linejoin="round"/></g>`;
const VEH_CHATA=`<path d="M12 8 L-4 -34 Q24 -46 52 -34 L36 8 Z" fill="url(#@lz)"/><g><rect x="2" y="14" width="5" height="14" rx="2" fill="#0b1220"/><rect x="41" y="14" width="5" height="14" rx="2" fill="#0b1220"/><rect x="2" y="63" width="5" height="14" rx="2" fill="#0b1220"/><rect x="41" y="63" width="5" height="14" rx="2" fill="#0b1220"/>
<path d="M24 2 C34 2 41 5 42 13 L43.5 27 L43.5 82 Q43.5 86 39.5 86 L8.5 86 Q4.5 86 4.5 82 L4.5 27 L6 13 C7 5 14 2 24 2 Z" fill="url(#@cz)" stroke="{l}" stroke-width="2"/>
<path d="M16 7 L15 20 M32 7 L33 20" stroke="{o}" stroke-width="1.2" opacity=".8"/>
<path d="M9 26 Q24 16 39 26 L36.5 35 Q24 30.5 11.5 35 Z" fill="url(#@vd)"/>
<path d="M12.5 49.5 Q24 47 35.5 49.5 L36.5 54 L11.5 54 Z" fill="url(#@vd)"/>
<path d="M8 30 L10.5 37 L10.5 49 L8 52 Z M40 30 L37.5 37 L37.5 49 L40 52 Z" fill="#0f2442"/>
<rect x="13" y="36" width="22" height="11.5" rx="3" fill="#fff" opacity=".18"/>
<rect x="9" y="57.5" width="30" height="24.5" rx="2" fill="#1b2432" stroke="{o}" stroke-width="1"/><path d="M14 59 V81 M19 59 V81 M24 59 V81 M29 59 V81 M34 59 V81" stroke="#3b485c" stroke-width="1.5"/>
<path d="M8 10 Q10 5 15 4 L13 9.5 Q10 10 8.5 13.5 Z M40 10 Q38 5 33 4 L35 9.5 Q38 10 39.5 13.5 Z" fill="#fffbe6"/>
<rect x="6" y="83" width="6" height="2.6" fill="#ff3b3b"/><rect x="36" y="83" width="6" height="2.6" fill="#ff3b3b"/>
<path d="M4.5 27 L-1 29.5 L0 33.5 L4.5 32.5 Z M43.5 27 L49 29.5 L48 33.5 L43.5 32.5 Z" fill="{b}" stroke="{l}" stroke-width=".8"/></g>`;
const VEH_MOTO=`<path d="M20 10 L5 -30 Q24 -41 43 -30 L28 10 Z" fill="url(#@lz)"/><g>
<rect x="19.5" y="1" width="9" height="23" rx="4.5" fill="#0b1220" stroke="#fff" stroke-width="1"/><rect x="19" y="66" width="10" height="21" rx="4.5" fill="#0b1220" stroke="#fff" stroke-width="1"/>
<path d="M24 7 Q29 8 28.5 14 L33 22 Q35 34 31 46 L30 68 Q24 72 18 68 L17 46 Q13 34 15 22 L19.5 14 Q19 8 24 7 Z" fill="url(#@cz)" stroke="{l}" stroke-width="1.8"/>
<path d="M20 17 Q24 13.5 28 17 L27.5 21 Q24 19 20.5 21 Z" fill="#fffbe6"/>
<path d="M5 31 Q14 24.5 24 25.5 Q34 24.5 43 31" fill="none" stroke="#1f2937" stroke-width="3.4" stroke-linecap="round"/>
<path d="M10 28 L7 21 M38 28 L41 21" stroke="#1f2937" stroke-width="1.6"/><ellipse cx="6.5" cy="20" rx="3.6" ry="2.3" fill="#1f2937"/><ellipse cx="41.5" cy="20" rx="3.6" ry="2.3" fill="#1f2937"/>
<path d="M13 49 Q6.5 41 7.5 32 M35 49 Q41.5 41 40.5 32" fill="none" stroke="#334155" stroke-width="7" stroke-linecap="round"/><circle cx="7.5" cy="31.5" r="3.3" fill="#0b1220"/><circle cx="40.5" cy="31.5" r="3.3" fill="#0b1220"/>
<path d="M9.5 50 Q11 40 24 40 Q37 40 38.5 50 Q38 61 24 62 Q10 61 9.5 50 Z" fill="#334155" stroke="#fff" stroke-width="1"/>
<circle cx="24" cy="46" r="9.5" fill="url(#@cz)" stroke="{l}" stroke-width="1.6"/><path d="M16.5 42.5 Q24 32.5 31.5 42.5 Q24 38.5 16.5 42.5 Z" fill="#0f2442"/><path d="M20 47 Q24 45 28 47" stroke="#fff" stroke-width="1.5" opacity=".5" fill="none" stroke-linecap="round"/>
<rect x="12.5" y="61" width="23" height="19" rx="4" fill="{b}" stroke="{l}" stroke-width="1.6"/><path d="M24 63.5 c-3.3 0-5.5 2.4-5.5 5.3 C18.5 73.5 24 78 24 78 s5.5-4.5 5.5-9.2 C29.5 65.9 27.3 63.5 24 63.5 Z" fill="{g}"/><path d="M21.6 68.6 l1.8 1.9 3.2-3.5" stroke="{h}" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="20" y="81.5" width="8" height="2.8" rx="1" fill="#ff3b3b"/></g>`;
const VEHICULOS={
  camioneta:{nombre:'Traffic',color:'#f4f7fb',svg:VEH_CAMIONETA},
  chata:{nombre:'Chata',color:'#dc2626',svg:VEH_CHATA},
  auto:{nombre:'Auto',color:'#2f6bff',svg:VEH_AUTO},
  moto:{nombre:'Moto',color:'#f97316',svg:VEH_MOTO},
  flecha:{nombre:'Flecha',color:'#2f6bff',svg:VEH_FLECHA}
};
const VEH_COLORES={'#f4f7fb':'Blanco','#8a95a5':'Gris','#2b3240':'Negro','#dc2626':'Rojo','#f97316':'Naranja','#facc15':'Amarillo','#16a34a':'Verde','#38bdf8':'Celeste','#2f6bff':'Azul','#7c3aed':'Violeta','#ec4899':'Rosa'};
let _vehN=0;
function vehiculoActual(){const v=lsGet('sube:vehiculo');return Object.prototype.hasOwnProperty.call(VEHICULOS,v)?v:'camioneta';}
// cada vehículo recuerda su propio color
function vehiculoColor(v){const g=lsGet('sube:vehcolor'),c=g&&typeof g==='object'?g[v]:null;return /^#[0-9a-f]{6}$/i.test(c)?c.toLowerCase():VEHICULOS[v].color;}
function vehTonos(hex){
  const n=[1,3,5].map(i=>parseInt(hex.substr(i,2),16));
  const mez=(con,k)=>'#'+n.map(x=>Math.round(x+(con-x)*k).toString(16).padStart(2,'0')).join('');
  const luz=(n[0]*.299+n[1]*.587+n[2]*.114)/255,claro=luz>.8;
  return {o:mez(0,claro?.3:.45),m:mez(0,claro?.12:.22),b:hex,c:mez(255,claro?.6:.25),
    l:claro?'#64748b':'#ffffff',g:claro?'#1d4ed8':'#ffffff',h:claro?'#ffffff':mez(0,.25)}; // un blanco con borde blanco no se vería en el mapa
}
// cada dibujo lleva sus propios nombres de degradé: si se repiten, el navegador puede tomar los de otro
function vehiculoSvg(v,w){
  const p='v'+(++_vehN)+'_',t=vehTonos(vehiculoColor(v));
  return `<svg width="${w}" height="${Math.round(w*88/48)}" viewBox="0 0 48 88" aria-hidden="true">${(VEH_DEFS+VEHICULOS[v].svg).replace(/@/g,p).replace(/\{([ombclgh])\}/g,(_,k)=>t[k])}</svg>`;
}
function vehiculoEscala(z){return z>=16?1:z>=14?.82:.66;} // de lejos, más chico: no tapa los puntos
const VEH_LADO=160; // lienzo del vehículo en el mapa, con lugar para la luz de los faros
function iconoVehiculo(rumbo){
  const v=vehiculoActual(),tresd=veh3dListo(v);
  return L.divIcon({
    html:(mapa.moderno?'<span class="veh-anillo"></span>':'')+(tresd?veh3dLienzo(VEH_LADO,VEH_LADO,'veh3d'):`<div class="veh" style="transform:${mapa.moderno?'':`rotate(${rumbo.toFixed(1)}deg) `}scale(${vehiculoEscala(mapa.getZoom())})">${vehiculoSvg(v,33)}</div>`),
    className:'veh-caja',iconSize:[44,60],iconAnchor:[22,30],popupAnchor:[0,-30],tresd
  });
}
// en 3D no se gira el dibujo: se dibuja visto desde donde mira el mapa
function vehPintar3d(){
  const el=_veh&&_autoMarker&&_autoMarker.getElement(),c=el&&el.querySelector('.veh3d');
  if(!c) return false;
  const v=vehiculoActual(),col=vehiculoColor(v),giro=mapa.moderno?mapa.gl.getBearing():0,pitch=mapa.moderno?mapa.gl.getPitch():0;
  const r=((_veh.rumbo-giro)%360+360)%360,px=VEH3D[v][1]*vehiculoEscala(mapa.getZoom()),t=Math.max(42,pitch); // desde arriba de todo solo se vería el techo
  const clave=[v,col,r.toFixed(1),t.toFixed(1),px].join();
  if(c.vClave!==clave&&veh3dDibujar(c,v,col,r,t,px)) c.vClave=clave;
  const a=el.querySelector('.veh-anillo');if(a) a.style.transform=`translate(-50%,-50%) scaleY(${Math.cos(pitch*Math.PI/180).toFixed(3)})`;
  return true;
}
function vehRepintar(){ // el celular borró los dibujos: se hacen de nuevo
  const c=document.querySelector('.veh-caja .veh3d');if(c) c.vClave='';
  if(mapa&&_autoMarker) vehPintar3d();
  const d=document.getElementById('vehDlg');if(d) vehPintarMuestras(d);
}

// ── MOVIMIENTO: entre un dato del GPS y el siguiente el dibujo se desliza y dobla de a poco
let _veh=null; // {lat,lng,rumbo} lo que se ve · {ancla} último lugar firme · {de,a,t0,dur} tramo en curso
let _vehCuadro=0;
function vehGiro(de,a){return ((a-de)%360+540)%360-180;} // por el lado corto: de 350° a 10° son 20, no 340
function vehPintar(){
  const ll=[_veh.lat,_veh.lng],m=mapa.moderno;
  _autoMarker.setLatLng(ll);_autoCirculo.setLatLng(ll);
  if(vehPintar3d()) return;
  if(m) _autoMarker.girar(_veh.rumbo);
  const el=_autoMarker.getElement(),d=el&&el.querySelector('.veh');
  if(d) d.style.transform=(m?'':`rotate(${_veh.rumbo.toFixed(1)}deg) `)+`scale(${vehiculoEscala(mapa.getZoom())})`;
}
// el círculo de "más o menos por acá": en el mapa moderno va pegado al vehículo
function circuloVehiculo(ll,radio){
  if(!mapa.moderno) return L.circle(ll,{radius:radio,color:'#3b82f6',weight:1,fillOpacity:.12,interactive:false}).addTo(miUbicLayer);
  return {r:radio,setLatLng(){return this;},setRadius(r){this.r=r;this.pintar();return this;},
    pintar(){const e=_autoMarker&&_autoMarker.getElement(),a=e&&e.querySelector('.veh-anillo');if(a) a.style.width=a.style.height=Math.min(900,2*this.r/(40075016.7*Math.cos(_veh.lat*Math.PI/180)/256/2**mapa.getZoom())).toFixed(0)+'px';}};
}
// ── LA CÁMARA (mapa moderno): te sigue, y si la brújula está prendida gira para que vayas siempre hacia arriba
let _camRumbo=null,_camT=0;
function vehCamara(){
  const gira=mapaGira()&&_veh&&_veh.conRumbo,h=mapa.el.clientHeight||500;
  if(!gira) _camRumbo=null;else if(_camRumbo===null) _camRumbo=_veh.rumbo;
  return gira?{bearing:_camRumbo,pitch:45,padding:{top:Math.round(h*.3),bottom:_camino||_llega?150:0,left:0,right:0}}:{bearing:0,pitch:0,padding:{top:0,bottom:_camino||_llega?150:0,left:0,right:0}};
}
function vehSeguir(ahora){ // devuelve true si todavía le falta girar
  if(mapa.dedos&&Date.now()-mapa.dedoT>4000) mapa.dedos=0; // quedó anotado un dedo que ya no está
  if(mapa.gesto&&!mapa.dedos&&!mapa.gl.isMoving()) mapa.gesto=false;
  if(!mapa.moderno||!_seguirAuto||mapa.gesto||mapa.dedos) return false; // con un dedo apoyado la cámara espera: si no, corta el gesto
  if(ahora<mapa.camHasta) return true;
  const dt=Math.min(200,ahora-_camT);if(dt<28) return true; // 30 cuadros por segundo alcanzan y cuidan la batería
  _camT=ahora;
  const antes=mapa.gl.getPitch(),c=vehCamara();
  let falta=0;
  if(_camRumbo!==null){const g=vehGiro(_camRumbo,_veh.rumbo);falta=Math.abs(g);_camRumbo+=falta<.4?g:g*(1-Math.exp(-dt/420));c.bearing=_camRumbo;}
  if(Math.abs(antes-c.pitch)>1){mapa.camHasta=ahora+620;mapa.gl.easeTo(Object.assign(c,{center:[_veh.lng,_veh.lat],duration:600}));return true;}
  mapa.gl.jumpTo(Object.assign(c,{center:[_veh.lng,_veh.lat]}));
  return falta>=.4;
}
function vehPaso(){
  _vehCuadro=0;
  if(!_veh||!mapa||!_autoMarker) return;
  const ahora=Date.now();let sigue=false;
  if(_veh.a){
    const {de,a}=_veh,t=ahora-_veh.t0,k=Math.max(0,Math.min(1,t/_veh.dur));
    const g=Math.max(0,Math.min(1,t/Math.min(700,_veh.dur))),gs=g*g*(3-2*g);
    _veh.lat=de.lat+(a.lat-de.lat)*k;_veh.lng=de.lng+(a.lng-de.lng)*k;
    _veh.rumbo=de.rumbo+vehGiro(de.rumbo,a.rumbo)*gs;
    if(!mapa._animatingZoom) vehPintar();
    if(k<1||g<1||mapa._animatingZoom) sigue=true;else _veh.a=null;
  }
  if(vehSeguir(ahora)) sigue=true;
  if(sigue) vehAndar();
}
function vehAndar(){if(!_vehCuadro) _vehCuadro=requestAnimationFrame(vehPaso);}
function soltarVehiculo(){if(_vehCuadro) cancelAnimationFrame(_vehCuadro);_vehCuadro=0;_autoMarker=null;_autoCirculo=null;_veh=null;_camRumbo=null;}
// ¿Hacia dónde va? Lo que dice el GPS del celular, salvo que no cierre con lo que se movió de verdad.
// El iPhone, parado o en los primeros metros, a veces manda 0 (el norte justo): eso no es un dato
function vehRumboDe(heading,m,lat,lng){
  const hecho=m>8?calcularRumbo(_veh.ancla.lat,_veh.ancla.lng,lat,lng):null;
  if(!Number.isFinite(heading)||(heading===0&&(hecho===null||Math.abs(vehGiro(0,hecho))>12))) return hecho;
  return m>12&&Math.abs(vehGiro(heading,hecho))>60?hecho:heading;
}
// ── VOLVER A SEGUIRTE: si tocaste el mapa, un punto o miraste el camino, el mapa se queda quieto; cuando seguís viaje vuelve solo
let _segP=null,_segSolto=0; // desde cuándo y dónde dejó de seguirte · último arrastre con un dedo
function pintarSeguir(){const b=document.getElementById('btnYo');if(b) b.classList.toggle('falta',!!_veh&&!_seguirAuto);}
function seguirme(){
  if(!mapa||!_veh||!_autoMarker) return false;
  _seguirAuto=true;_mapaArrastrado=false;_segP=null;mapa.closePopup();
  const a=_veh.a||_veh,z=mapa.getZoom();mapa.setView([a.lat,a.lng],z>=15.5?z:17);pintarSeguir();vehAndar();return true;
}
function vehRetomar(lat,lng,acc){
  if(_seguirAuto||ubicando!==null){_segP=null;return;}
  if(!_segP){_segP={t:Date.now(),lat,lng};return;}
  if((acc||0)>60||mapa.gesto||Date.now()-_segP.t<8000||document.hidden||_tabPos!==2||document.querySelector('.ov.show,.dlg.show,.firma-full.show')) return;
  if(distM(_segP.lat,_segP.lng,lat,lng)>(document.querySelector('.maplibregl-popup,.leaflet-popup')?80:Math.max(25,(acc||0)*1.5))) seguirme(); // con un punto abierto espera más
}
document.getElementById('mapa').addEventListener('touchstart',()=>{_segP=null;},{passive:true,capture:true}); // cada toque empieza la espera de nuevo
function vehMover(lat,lng,acc,heading){
  vehMoverA(lat,lng,acc,heading);
  gpsAnotarDato(acc,heading);
  if(mapa&&_veh&&_autoMarker){vehRetomar(lat,lng,acc);pintarSeguir();}
}
function vehMoverA(lat,lng,acc,heading){
  const ahora=Date.now(),radio=Math.max(15,Math.min(acc||25,120));
  const puesto=_veh&&_autoMarker&&miUbicLayer.hasLayer(_autoMarker);
  if(!puesto){
    if(heading===0) heading=null;
    if(_vehCuadro){cancelAnimationFrame(_vehCuadro);_vehCuadro=0;}
    const r=Number.isFinite(heading)?heading:(_veh?_veh.rumbo:0);
    _veh={lat,lng,rumbo:r,conRumbo:Number.isFinite(heading)||!!(_veh&&_veh.conRumbo),ancla:{lat,lng},ts:ahora,a:null};
    if(_autoCirculo) miUbicLayer.removeLayer(_autoCirculo);
    _autoCirculo=circuloVehiculo([lat,lng],radio);
    _autoMarker=marcaMapa([lat,lng],{icon:iconoVehiculo(r),zIndexOffset:2000,plano:true}).addTo(miUbicLayer).bindPopup('Estás acá');
    if(mapa.moderno){_autoMarker.girar(r);_autoCirculo.pintar();}
    vehPintar3d();
    if(_seguirAuto) mapa.panTo([lat,lng],{animate:true,duration:.6});
    return;
  }
  _autoCirculo.setRadius(radio);
  const entre=ahora-_veh.ts;_veh.ts=ahora;
  const m=distM(_veh.ancla.lat,_veh.ancla.lng,lat,lng);
  // parado, el GPS igual baila unos metros: ni se mueve ni gira hasta alejarse de verdad
  if(m<Math.max(4,Math.min(15,(acc||0)*.25))) return;
  const va=vehRumboDe(heading,m,lat,lng),rumbo=va===null?(_veh.a?_veh.a.rumbo:_veh.rumbo):va;
  _veh.ancla={lat,lng};if(va!==null) _veh.conRumbo=true;
  const salto=m>400||document.hidden||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(salto){
    Object.assign(_veh,{lat,lng,rumbo,a:null});vehPintar();
    if(_seguirAuto){if(mapa.moderno) _camRumbo=null;mapa.panTo([lat,lng],{animate:false});}
    return;
  }
  // dura lo mismo que tardó en llegar el dato: así un tramo empalma con el otro
  const dur=Math.max(400,Math.min(2500,entre*1.05));
  Object.assign(_veh,{de:{lat:_veh.lat,lng:_veh.lng,rumbo:_veh.rumbo},a:{lat,lng,rumbo},t0:ahora,dur});
  vehAndar();
  if(_seguirAuto&&!mapa.moderno) mapa.panTo([lat,lng],{animate:true,duration:dur/1000,easeLinearity:1});
}
function vehZoom(){if(_veh&&_autoMarker&&miUbicLayer&&miUbicLayer.hasLayer(_autoMarker)){vehPintar();if(mapa.moderno) _autoCirculo.pintar();}}

// ── ELEGIRLO EN AJUSTES (cada toque ya queda guardado)
function mostrarVehiculo(){const e=document.getElementById('vehActual');if(e)e.textContent=VEHICULOS[vehiculoActual()].nombre;}
function cerrarVehiculos(){const d=document.getElementById('vehDlg');if(d) d.remove();}
function elegirVehiculo(){
  cerrarVehiculos();
  const d=document.createElement('div');
  d.id='vehDlg';d.className='mmas show veh-dlg';
  d.onclick=e=>{if(e.target===d) cerrarVehiculos();};
  d.innerHTML=`<div class="mmas-c" role="dialog" aria-label="Tu vehículo en el mapa">
    <div class="mmas-h"><strong>¿Cómo te ves en el mapa?</strong><button type="button" onclick="cerrarVehiculos()" aria-label="Cerrar"><svg class="ico" aria-hidden="true"><use href="#i-close"/></svg></button></div>
    <div class="veh-ver" id="vehVer"></div>
    <div class="veh-ops" id="vehOps"></div>
    <div class="veh-tit">Color</div>
    <div class="veh-cols">${Object.keys(VEH_COLORES).map(c=>`<button type="button" class="veh-col" data-c="${c}" style="--c:${c}" aria-label="${VEH_COLORES[c]}" title="${VEH_COLORES[c]}" onclick="pintarVehiculo('${c}')"></button>`).join('')}<label class="veh-col veh-otro" title="Otro color"><input type="color" id="vehOtro" aria-label="Otro color" oninput="pintarVehiculo(this.value)"></label></div>
    <button type="button" class="btn ba veh-fin" onclick="cerrarVehiculos()">Listo</button>
  </div>`;
  document.body.appendChild(d);vehPintarDlg();
}
// la muestra grande da vueltas despacio mientras la hoja está abierta
let _vehVuelta=35,_vehGira=0,_vehGiraT=0;
function vehVuelta(t){
  const c=document.querySelector('#vehVer canvas');
  if(!c){_vehGira=0;return;}
  if(t-_vehGiraT>=30){_vehVuelta=(_vehVuelta+Math.min(100,t-_vehGiraT)*.03)%360;_vehGiraT=t;const v=c.dataset.v;veh3dDibujar(c,v,vehiculoColor(v),_vehVuelta,58,+c.dataset.px);}
  _vehGira=requestAnimationFrame(vehVuelta);
}
function vehPintarDlg(){
  const v=vehiculoActual(),c=vehiculoColor(v),ver=document.getElementById('vehVer');
  if(!ver) return;
  const grande=vehMuestra(v,260,190,_vehVuelta,VEH3D[v][2]);
  ver.classList.toggle('tresd',!!grande);
  ver.innerHTML=grande||`<span class="veh-calle"></span><span class="veh-gr">${vehiculoSvg(v,58)}</span>`;
  document.getElementById('vehOps').innerHTML=Object.keys(VEHICULOS).map(k=>`<button type="button" class="veh-op${k===v?' on':''}" aria-pressed="${k===v}" onclick="usarVehiculo('${k}')"><span class="veh-mini">${vehMuestra(k,64,72,k==='flecha'?25:38,VEH3D[k][3])||vehiculoSvg(k,31)}</span>${VEHICULOS[k].nombre}</button>`).join('');
  vehPintarMuestras(document.getElementById('vehDlg'));
  if(grande&&!_vehGira&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches) _vehGira=requestAnimationFrame(vehVuelta);
  document.querySelectorAll('#vehDlg button.veh-col').forEach(b=>{const on=b.dataset.c===c;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});
  document.querySelector('#vehDlg .veh-otro').classList.toggle('on',!VEH_COLORES[c]);
  const o=document.getElementById('vehOtro');if(o.value!==c) o.value=c;
}
function vehRefrescar(){
  mostrarVehiculo();vehPintarDlg();
  if(_veh&&_autoMarker&&mapa){_autoMarker.setIcon(iconoVehiculo(_veh.rumbo));if(mapa.moderno){_autoMarker.girar(_veh.rumbo);_autoCirculo.pintar();}vehPintar3d();}
}
function usarVehiculo(k){
  if(!Object.prototype.hasOwnProperty.call(VEHICULOS,k)) return;
  lsSet('sube:vehiculo',k);vehRefrescar();
}
function pintarVehiculo(c){
  if(!/^#[0-9a-f]{6}$/i.test(c)) return;
  const g=lsGet('sube:vehcolor');
  lsSet('sube:vehcolor',Object.assign({},g&&typeof g==='object'&&!Array.isArray(g)?g:{},{[vehiculoActual()]:c.toLowerCase()}));vehRefrescar();
}
