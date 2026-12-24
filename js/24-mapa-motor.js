// Mapa moderno: gira con vos, con los nombres siempre derechos. Lo sirve nuestro servidor (/mapa/) y lo dibuja MapLibre.
// Por fuera se usa igual que Leaflet (setView, fitBounds, marcadores…), que queda como respaldo: si el celular
// no puede con este mapa o el servidor no responde, la app sigue con el de siempre.
const MAPA_LIB='lib/mapa/';
const mapaServidor=()=>SERVIDOR_URL+'/mapa';
let _glCarga=null,_glFalla='';
function _script(src){return new Promise((ok,mal)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();mal(new Error('No se pudo cargar '+src));};document.head.appendChild(s);});}
function cargarMapaModerno(){
  if(!_glCarga) _glCarga=(async()=>{
    const css=document.createElement('link');css.rel='stylesheet';css.href=MAPA_LIB+'maplibre-gl.css';document.head.prepend(css);
    await Promise.all([window.maplibregl?0:_script(MAPA_LIB+'maplibre-gl.js'),window.basemaps?0:_script(MAPA_LIB+'basemaps.js')]);
  })().catch(e=>{_glCarga=null;throw e;});
  return _glCarga;
}
function hayWebGL2(){try{const g=document.createElement('canvas').getContext('webgl2');if(!g) return false;const x=g.getExtension('WEBGL_lose_context');if(x) x.loseContext();return true;}catch(e){return false;}}
const mapaClasicoElegido=()=>lsGet('sube:motor')==='clasico';
// ¿se puede usar? sin señal alcanza con haberlo usado antes: los cuadros guardados están en el celular
async function mapaModernoDisponible(){
  if(mapaClasicoElegido()) return false;
  if(!hayWebGL2()){_glFalla='este celular no soporta el mapa moderno';return false;}
  const c=new AbortController(),t=setTimeout(()=>c.abort(),5000);
  try{
    const r=await fetch(mapaServidor()+'/info.json',{signal:c.signal,cache:'no-store'});
    if(!r.ok) throw new Error('servidor '+r.status);
    const d=await r.json();if(!d.ok) throw new Error('servidor sin mapa');
    lsSet('sube:mapainfo',{version:d.version,zona:d.zona,alturas:!!d.alturas,ts:Date.now()});return true;
  }catch(e){
    _glFalla='el servidor del mapa no respondió';
    return !!lsGet('sube:mapainfo')&&navigator.onLine===false;
  }finally{clearTimeout(t);}
}

// ── CÓMO SE VE
const MAPA_CLARO={background:'#e9edf2',earth:'#f0f2f5',park_a:'#d3edd2',park_b:'#c4e6c3',wood_a:'#d3edd2',wood_b:'#c4e6c3',scrub_a:'#dcefd6',scrub_b:'#d3e9cc',hospital:'#fbe6e8',school:'#f3ecdf',industrial:'#e9ecf1',pedestrian:'#efece6',sand:'#f3ecd2',beach:'#f6eecb',aerodrome:'#e4e8f0',runway:'#cfd6e2',water:'#a6d3f2',zoo:'#d3edd2',military:'#e9ebee',
  buildings:'#dde1e8',minor_service_casing:'#ccd3dd',minor_casing:'#bcc5d2',link_casing:'#dcb95c',major_casing_late:'#dcb95c',major_casing_early:'#dcb95c',highway_casing_late:'#d99a3a',highway_casing_early:'#d99a3a',
  other:'#ffffff',minor_service:'#ffffff',minor_a:'#ffffff',minor_b:'#ffffff',link:'#ffe9a8',major:'#ffe9a8',highway:'#ffcf7a',railway:'#a9b2bf',boundaries:'#98a2b3',
  bridges_other_casing:'#bcc5d2',bridges_minor_casing:'#bcc5d2',bridges_link_casing:'#dcb95c',bridges_major_casing:'#dcb95c',bridges_highway_casing:'#d99a3a',bridges_other:'#ffffff',bridges_minor:'#ffffff',bridges_link:'#ffe9a8',bridges_major:'#ffe9a8',bridges_highway:'#ffcf7a',
  roads_label_minor:'#3b4556',roads_label_minor_halo:'#ffffff',roads_label_major:'#2a3342',roads_label_major_halo:'#fff6dc',ocean_label:'#2d6fa8',subplace_label:'#5b6678',subplace_label_halo:'#ffffff',city_label:'#1f2937',city_label_halo:'#ffffff',address_label:'#6b7587',address_label_halo:'#ffffff'};
const MAPA_OSCURO={background:'#0b1220',earth:'#141c2b',park_a:'#17302a',park_b:'#17332a',wood_a:'#17302a',wood_b:'#17332a',scrub_a:'#182c2a',scrub_b:'#182e2a',hospital:'#2b2130',school:'#232534',industrial:'#182131',pedestrian:'#1a2333',sand:'#25283a',beach:'#282b3a',aerodrome:'#1b2436',runway:'#2c374c',water:'#12385c',zoo:'#17302a',military:'#1a2230',
  buildings:'#1e2839',minor_service_casing:'#141c2b',minor_casing:'#0f1624',link_casing:'#0f1624',major_casing_late:'#0f1624',major_casing_early:'#0f1624',highway_casing_late:'#0f1624',highway_casing_early:'#0f1624',
  other:'#2b374b',minor_service:'#2b374b',minor_a:'#334158',minor_b:'#334158',link:'#6b6242',major:'#6b6242',highway:'#8a6d35',railway:'#3d495e',boundaries:'#5b6880',
  bridges_other_casing:'#0f1624',bridges_minor_casing:'#0f1624',bridges_link_casing:'#0f1624',bridges_major_casing:'#0f1624',bridges_highway_casing:'#0f1624',bridges_other:'#2b374b',bridges_minor:'#334158',bridges_link:'#6b6242',bridges_major:'#6b6242',bridges_highway:'#8a6d35',
  roads_label_minor:'#d5dcea',roads_label_minor_halo:'#111827',roads_label_major:'#f5ecd0',roads_label_major_halo:'#1a1a1c',ocean_label:'#7db6e8',subplace_label:'#a8b4c9',subplace_label_halo:'#0b1220',city_label:'#eef2f9',city_label_halo:'#0b1220',address_label:'#94a1b8',address_label_halo:'#111827'};
const mapaOscuro=()=>document.documentElement.getAttribute('data-theme')==='dark';
function estiloMapa(){
  const osc=mapaOscuro(),n=osc?'dark':'light',base=new URL(MAPA_LIB,location.href).href;
  const f=Object.assign({},basemaps.namedFlavor(n),osc?MAPA_OSCURO:MAPA_CLARO,{regular:'regular',bold:'medium',italic:'italic'});
  const capas=basemaps.layers('m',f,{lang:'es'});
  const cap=id=>capas.find(c=>c.id===id),lay=(id,o)=>{const c=cap(id);if(c) Object.assign(c.layout=c.layout||{},o);},pin=(id,o)=>{const c=cap(id);if(c) Object.assign(c.paint=c.paint||{},o);};
  // se mira manejando y al sol: nombres más grandes que lo habitual
  lay('roads_labels_minor',{'text-size':['interpolate',['linear'],['zoom'],15,12.5,17,16],'text-padding':4,'symbol-spacing':280,'text-pitch-alignment':'viewport'});pin('roads_labels_minor',{'text-halo-width':1.8});
  lay('roads_labels_major',{'text-font':['medium'],'text-size':['interpolate',['linear'],['zoom'],12,12,15,14,17,17],'text-padding':4,'symbol-spacing':300,'text-pitch-alignment':'viewport'});pin('roads_labels_major',{'text-halo-width':2});
  const dir=cap('address_label');if(dir){dir.minzoom=16.6;dir.layout['text-font']=['regular'];dir.layout['text-size']=['interpolate',['linear'],['zoom'],16.6,10.5,18,13];dir.paint['text-halo-width']=1.2;}
  // el número de la cuadra, debajo de los nombres: si no entran los dos, gana el nombre de la calle
  const alt={id:'alturas',type:'symbol',source:'alturas',minzoom:14.8,layout:{'symbol-placement':'line-center','text-field':['get','n'],'text-font':['medium'],'text-size':['interpolate',['linear'],['zoom'],14.8,10.5,17,14],'text-padding':3,'text-max-angle':40,'text-pitch-alignment':'viewport'},
    paint:{'text-color':osc?'#8fb6ff':'#1d4ed8','text-halo-color':osc?'#111827':'#ffffff','text-halo-width':1.8}};
  // de abajo para arriba: comercios, número de cuadra, nombres de calles. Al chocar gana el de más arriba
  const sacar=id=>{const i=capas.findIndex(c=>c.id===id);return i<0?null:capas.splice(i,1)[0];};
  const locales=sacar('pois'),chicas=sacar('roads_labels_minor'),grandes=sacar('roads_labels_major');
  if(locales) locales.minzoom=Math.max(15,locales.minzoom||0);
  const barrios=capas.findIndex(c=>c.id==='places_subplace');
  capas.splice(barrios<0?capas.length:barrios,0,...[locales,alt,chicas,grandes].filter(Boolean));
  return {version:8,glyphs:base+'fonts/{fontstack}/{range}.pbf',sprite:base+n,
    sources:{m:{type:'vector',tiles:[mapaServidor()+'/{z}/{x}/{y}.mvt'],maxzoom:15,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · Numeración: Municipalidad de Rosario'},
      alturas:{type:'geojson',data:{type:'FeatureCollection',features:[]},maxzoom:16,buffer:32,tolerance:0}},
    layers:capas};
}

// ── LAS PIEZAS, CON LOS MISMOS NOMBRES QUE EN LEAFLET
const _ll=v=>Array.isArray(v)?{lat:+v[0],lng:+v[1]}:{lat:v.lat,lng:v.lng};
class GrupoGL{
  constructor(){this.items=new Set();}
  addTo(m){this.mapa=m;return this;}
  addLayer(x){this.items.add(x);x.grupo=this;x.poner(this.mapa);return this;}
  removeLayer(x){if(this.items.delete(x)) x.sacar();return this;}
  clearLayers(){this.items.forEach(x=>x.sacar());this.items.clear();return this;}
  eachLayer(f){this.items.forEach(f);return this;}
  hasLayer(x){return this.items.has(x);}
  getLayers(){return [...this.items];}
}
class MarcaGL{
  constructor(ll,o){this.ll=_ll(ll);this.o=o||{};this.rumbo=0;this.armar(this.o.icon);}
  armar(icono){
    const i=icono.options,el=document.createElement('div');
    el.className='leaflet-marker-icon marca-gl '+(i.className||'');el.innerHTML=i.html||'';
    el.style.width=i.iconSize[0]+'px';el.style.height=i.iconSize[1]+'px';
    el.addEventListener('click',e=>{e.stopPropagation();if(this.alTocar) this.alTocar(e);else if(this.html) this.abrir();});
    const plano=this.o.plano&&!i.tresd; // el dibujo plano del vehículo va acostado sobre la calle; el 3D y los puntos, parados
    this.gl=new maplibregl.Marker(plano?{element:el,anchor:'center',rotationAlignment:'map',pitchAlignment:'map',rotation:this.rumbo}
      :i.tresd?{element:el,anchor:'center'}:{element:el,anchor:'top-left',offset:[-i.iconAnchor[0],-i.iconAnchor[1]]}).setLngLat(this.ll);
    this.el=el;this.alto=i.popupAnchor?-i.popupAnchor[1]:0;
  }
  addTo(g){g.addLayer(this);return this;}
  poner(m){this.mapa=m;if(m){this.gl.addTo(m.gl);this.orden();}}
  sacar(){if(this.mapa&&this.mapa.globoDe===this) this.mapa.closePopup();this.gl.remove();this.mapa=null;}
  orden(){if(this.mapa) this.el.style.zIndex=Math.round((this.o.zIndexOffset||0)*10+Math.max(0,Math.min(9000,this.mapa.gl.project(this.ll).y)));}
  setLatLng(ll){this.ll=_ll(ll);this.gl.setLngLat(this.ll);return this;}
  getLatLng(){return this.ll;}
  girar(r){this.rumbo=r;if(!this.o.icon.options.tresd) this.gl.setRotation(r);}
  setIcon(ic){const m=this.mapa;this.o.icon=ic;this.gl.remove();this.armar(ic);if(m) this.poner(m);return this;}
  getElement(){return this.mapa?this.el:null;}
  bindPopup(h){this.html=h;return this;}
  on(ev,f){if(ev==='click') this.alTocar=f;return this;}
  abrir(){
    const m=this.mapa,ya=m.globoDe===this;m.closePopup();if(ya) return;
    const p=new maplibregl.Popup({offset:[0,-this.alto],anchor:'bottom',maxWidth:'300px',className:'globo-gl',focusAfterOpen:false}).setLngLat(this.ll).setHTML(this.html).addTo(m.gl);
    m.globo=p;m.globoDe=this;p.on('close',()=>{if(m.globo===p){m.globo=null;m.globoDe=null;}});
    _seguirAuto=false; // está mirando un punto: que el mapa no se le escape
    const a=p.getElement().getBoundingClientRect(),b=m.el.getBoundingClientRect(),mg=10;
    const dx=a.left<b.left+mg?a.left-b.left-mg:a.right>b.right-mg?a.right-b.right+mg:0,dy=a.top<b.top+mg?a.top-b.top-mg:0;
    if(dx||dy) m.gl.panBy([dx,dy],{duration:300});
  }
}
class MapaGL{
  constructor(id){
    this.moderno=true;this.el=document.getElementById(id);this.oyen={};this.gesto=false;this.camHasta=0;this.dedos=0;
    this.gl=new maplibregl.Map({container:this.el,style:estiloMapa(),center:[-60.6505,-32.9442],zoom:11,maxZoom:20,maxPitch:60,fadeDuration:120,attributionControl:false,
      canvasContextAttributes:{antialias:false,powerPreference:'default'},
      locale:{'NavigationControl.ZoomIn':'Acercar','NavigationControl.ZoomOut':'Alejar','Popup.Close':'Cerrar','AttributionControl.ToggleAttribution':'Ver de dónde sale el mapa','Map.Title':'Mapa','Marker.Title':'Punto en el mapa'},
      // solo llevamos las letras que se usan acá: cualquier otra da un archivo vacío en vez de un error
      transformRequest:u=>{const f=/\/fonts\/[^/]+\/(\d+)-\d+\.pbf$/.exec(u);return f&&f[1]!=='0'&&f[1]!=='8192'?{url:new URL(MAPA_LIB+'fonts/vacio.pbf',location.href).href}:{url:u};}});
    this.gl.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-left');
    this.gl.addControl(new maplibregl.AttributionControl({compact:false}),'bottom-right');
    const g=this.gl,avisar=(ev,x)=>(this.oyen[ev]||[]).forEach(f=>f(x));this.avisar=avisar;
    g.on('click',e=>avisar('click',{latlng:{lat:e.lngLat.lat,lng:e.lngLat.lng},originalEvent:e.originalEvent}));
    g.on('zoomend',()=>avisar('zoomend'));
    ['dragstart','zoomstart','rotatestart','pitchstart'].forEach(ev=>g.on(ev,e=>{if(e.originalEvent){this.gesto=true;if(ev==='dragstart') avisar('dragstart',e);}}));
    g.on('moveend',()=>{if(this.gesto&&!g.isMoving()) this.gesto=false;this.ordenar();this.pedirAlturas();});
    g.on('rotate',()=>this.brujula());
    // el segundo dedo suele llegar un instante después del primero: era para agrandar, no para arrastrar
    this.el.addEventListener('touchstart',e=>{this.dedos=e.touches.length;this.dedoT=Date.now();if(e.touches.length>1&&Date.now()-_segSolto<500){_seguirAuto=true;_mapaArrastrado=false;pintarSeguir();}},{passive:true});
    const soltar=e=>{this.dedos=e.touches.length;if(!this.dedos) setTimeout(()=>{if(mapa!==this||this.dedos) return;if(this.gesto&&!g.isMoving()) this.gesto=false;if(_seguirAuto) vehAndar();},400);};
    this.el.addEventListener('touchmove',()=>{this.dedoT=Date.now();},{passive:true});
    // en toda la pantalla: si lo que tocaste se redibujó mientras tanto, el mapa no se entera de que lo soltaste
    ['touchend','touchcancel'].forEach(ev=>{this.el.addEventListener(ev,soltar,{passive:true});document.addEventListener(ev,soltar,{passive:true,capture:true});});
    g.on('move',()=>vehPintar3d());
    g.on('style.load',()=>{this._alt=0;this.pedirAlturas();if(mapa===this) pintarCamino();});
    g.on('error',e=>{if(e&&e.sourceId==='m') this.fallas=(this.fallas||0)+1;});
    g.on('sourcedata',e=>{if(e.sourceId==='m'&&e.tile&&e.tile.state==='loaded') this.vivos=(this.vivos||0)+1;});
    this.grupos=[];
    // el celular puede quitarle la placa gráfica (por ejemplo, al cambiar de app). MapLibre se rearma solo; si no vuelve, el clásico
    g.on('webglcontextlost',()=>{this.sinPlaca=true;const ver=()=>{if(!this.sinPlaca||mapa!==this) return;if(document.hidden||_tabPos!==2) return setTimeout(ver,3000);_glFalla='el celular cortó el dibujo del mapa';cambiarMapa(false);};setTimeout(ver,5000);});
    g.on('webglcontextrestored',()=>{this.sinPlaca=false;});
  }
  on(ev,f){(this.oyen[ev]=this.oyen[ev]||[]).push(f);return this;}
  fire(ev){this.avisar(ev,{});return this;}
  grupo(){const g=new GrupoGL().addTo(this);this.grupos.push(g);return g;}
  ordenar(){this.grupos.forEach(g=>g.eachLayer(x=>x.orden&&x.orden()));}
  pedirAlturas(){ // la numeración solo existe para Rosario: se pide recién al acercarse ahí
    const c=this.gl.getCenter(),i=lsGet('sube:mapainfo');
    if(this._alt||!i||!i.alturas||this.gl.getZoom()<14||c.lng<-60.85||c.lng>-60.58||c.lat<-33.06||c.lat>-32.85) return;
    const s=this.gl.getSource('alturas');if(!s) return;this._alt=1;s.setData(mapaServidor()+'/alturas.json');
  }
  // Leaflet cuenta los acercamientos con uno más
  getZoom(){return this.gl.getZoom()+1;}
  getCenter(){const c=this.gl.getCenter();return {lat:c.lat,lng:c.lng};}
  setZoom(z){this.gl.easeTo({zoom:z-1,duration:300});return this;}
  setView(ll,z,o){
    const c=Object.assign({center:_ll(ll),zoom:(z===undefined?this.getZoom():z)-1},_seguirAuto?vehCamara():{bearing:0,pitch:0,padding:{top:0,bottom:0,left:0,right:0}});
    const lejos=!this.usado||(o&&o.animate===false)||!this.gl.getBounds().contains(c.center);this.usado=true;
    if(lejos) this.gl.jumpTo(c);else{this.camHasta=Date.now()+520;this.gl.easeTo(Object.assign(c,{duration:500}));}
    this.brujula();return this;
  }
  panTo(ll,o){return this.setView(ll,undefined,o);}
  fitBounds(b,o){
    const r=b.reduce((a,p)=>a.extend([p[1],p[0]]),new maplibregl.LngLatBounds([b[0][1],b[0][0]],[b[0][1],b[0][0]])),m=o&&o.padding?o.padding[0]:0;
    if(!this.el.clientHeight) return this;
    this.gl.setPadding({top:0,bottom:0,left:0,right:0});
    this.gl.fitBounds(r,{padding:{top:m+14,left:m-10,right:m-10,bottom:m+90+((o&&o.abajo)||0)},maxZoom:((o&&o.maxZoom)||18)-1,bearing:0,pitch:0,duration:this.usado?600:0});this.usado=true;return this;
  }
  latLngToLayerPoint(ll){return this.gl.project(_ll(ll));}
  getContainer(){return this.gl.getCanvasContainer();}
  invalidateSize(){this.gl.resize();return this;}
  closePopup(){const p=this.globo;this.globo=null;this.globoDe=null;if(p) p.remove();return this;}
  eachLayer(){return this;}
  remove(){this.closePopup();this.gl.remove();}
  tema(){this.gl.setStyle(estiloMapa(),{diff:false});}
  brujula(){const e=document.getElementById('mapaAguja');if(e) e.style.transform='rotate('+(-this.gl.getBearing()).toFixed(1)+'deg)';}
}
const mapaGira=()=>lsGet('sube:mapagira2')!==false; // (hasta la 136 era 'mapagira': un toque para acomodarlo lo dejaba apagado sin querer)
function marcaMapa(ll,o){return mapa.moderno?new MarcaGL(ll,o):L.marker(ll,o);}
function grupoMapa(){return mapa.moderno?mapa.grupo():L.layerGroup().addTo(mapa);}

// ── ABRIRLO (y pasar al de siempre si algo no anda)
let _mapaAbriendo=null;
function abrirMapa(){
  if(mapa) return Promise.resolve();
  if(!_mapaAbriendo) _mapaAbriendo=(async()=>{
    let moderno=false;
    try{moderno=await mapaModernoDisponible();if(moderno) await cargarMapaModerno();}catch(e){moderno=false;_glFalla=e.message;}
    if(moderno){
      try{mapa=new MapaGL('mapa');}catch(e){console.warn('mapa moderno:',e);_glFalla=e.message;mapa=null;document.getElementById('mapa').textContent='';}
    }
    if(!mapa) mapa=crearMapaClasico();
    prepararMapa();
    if(mapa.moderno){setTimeout(vigilarMapa,9000);setTimeout(pasarMapaGuardado,15000);}
  })().finally(()=>{_mapaAbriendo=null;});
  return _mapaAbriendo;
}
// con señal y sin un solo cuadro después de un rato: el servidor no está dando el mapa
function vigilarMapa(){if(mapa&&mapa.moderno&&!mapa.vivos&&mapa.fallas&&navigator.onLine&&_tabPos===2) cambiarMapa(false);}
async function cambiarMapa(moderno){
  if(!mapa) return;
  const c=mapa.getCenter(),z=mapa.getZoom();
  _seguirAuto=false;soltarVehiculo();mapa.remove();mapa=null;markersLayer=null;miUbicLayer=null;
  const el=document.getElementById('mapa');el.textContent='';el.className='';el.removeAttribute('style');
  if(moderno) await abrirMapa();
  else{mapa=crearMapaClasico();prepararMapa();}
  if(!mapa) return;
  mapa.setView([c.lat,c.lng],Math.round(z),{animate:false});renderMapa(true);
  if(typeof _ubi!=='undefined'&&_ubi) actualizarAutoMapa(_ubi.lat,_ubi.lng,_ubi.prec,_ubi.heading);
}
async function elegirMapa(){
  const aClasico=!!(mapa&&mapa.moderno);
  if(aClasico) lsSet('sube:motor','clasico');else lsDel('sube:motor');
  await cambiarMapa(!aClasico);
  if(!aClasico&&mapa&&!mapa.moderno) showToast('No se pudo abrir el mapa nuevo: '+_glFalla,true);
  else showToast(aClasico?'Mapa clásico':'Mapa nuevo ✓');
}
// botón de la brújula: el mapa gira con vos, o siempre con el norte arriba
function pintarBrujula(){
  const b=document.getElementById('btnBrujula');if(!b) return;
  const m=!!(mapa&&mapa.moderno);b.style.display=m?'':'none';if(!m) return;
  b.classList.toggle('on',mapaGira());b.setAttribute('aria-pressed',mapaGira());mapa.brujula();
}
function tocarBrujula(){
  if(!mapa||!mapa.moderno) return;
  // el que la toca manejando quiere que se acomode: solo se apaga si ya te estaba siguiendo y apuntando bien
  const bien=_seguirAuto&&!mapa.gesto&&_veh&&_veh.conRumbo&&Math.abs(vehGiro(mapa.gl.getBearing(),_veh.rumbo))<20;
  const gira=!mapaGira()||!bien;lsSet('sube:mapagira2',gira);pintarBrujula();_camRumbo=null;gpsAnotar('brújula '+(gira?'sí':'no'));
  if(gira&&typeof proxDespertar==='function') proxDespertar();
  if(_veh&&_autoMarker){_seguirAuto=true;_mapaArrastrado=false;mapa.closePopup();mapa.setView([_veh.lat,_veh.lng],Math.max(mapa.getZoom(),gira?17:16));}
  else mapa.setView([mapa.getCenter().lat,mapa.getCenter().lng]);
  pintarSeguir();
  showToast(gira?(_veh?'El mapa gira con vos':'El mapa va a girar cuando te muevas'):'Norte arriba. Tocá la brújula para que vuelva a girar');
}

// ── SIN SEÑAL: los cuadros de alrededor de cada punto quedan en el celular (los guarda el service worker)
function cuadrosParaGuardar(pts){
  const s=new Set();
  for(const p of pts) for(let z=0;z<=15;z++){
    const [x,y]=tileXY(p.lat,p.lng,z),r=z===15?2:z>=12?1:0,n=2**z;
    for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++) if(x+a>=0&&y+b>=0&&x+a<n&&y+b<n) s.add(`${mapaServidor()}/${z}/${x+a}/${y+b}.mvt`);
  }
  return [...s].sort((a,b)=>a.split('/').at(-3)-b.split('/').at(-3)).slice(0,2500);
}
