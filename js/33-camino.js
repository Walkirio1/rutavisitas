/* LogiMap · js/33-camino.js · el camino por calles hasta un punto, dibujado en el mapa.
   Lo calcula nuestro servidor (sin tránsito en vivo). No da indicaciones de giro: para eso queda Google Maps.
   (scripts clásicos en orden: comparten variables; no usar import/export) */
let _camino=null,_caminoPedido=0; // {id,lat,lng,nombre,pts,acum,km,min,avance,idx,fuera,hora}
const CAMINO_LL='camino-linea',CAMINO_BO='camino-borde';

function caminoErrorTexto(cod){
  if(cod==='zona') return 'Por ahora el camino solo se calcula en el Gran Rosario. Podés ir con '+NAV_APPS[appNav()].nombre+'.';
  if(cod==='senal') return 'Sin señal no puedo calcular el camino';
  return 'No pude calcular el camino. Probá de nuevo en un rato';
}
async function pedirCamino(desde,hasta){
  if(!navigator.onLine) throw new Error('senal');
  const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);
  try{
    const r=await fetch(SERVIDOR_URL+'/api/camino',{method:'POST',headers:{'Content-Type':'application/json'},signal:c.signal,
      body:JSON.stringify({desde:{lat:desde.lat,lng:desde.lng},hasta:{lat:hasta.lat,lng:hasta.lng}})});
    if(r.status===422) throw new Error('zona');
    if(!r.ok) throw new Error('servidor');
    const j=await r.json();
    if(!Array.isArray(j.puntos)||j.puntos.length<2) throw new Error('servidor');
    return j;
  }finally{clearTimeout(t);}
}
function caminoArmar(p,j){
  const acum=[0];
  for(let i=1;i<j.puntos.length;i++) acum.push(acum[i-1]+distM(j.puntos[i-1][0],j.puntos[i-1][1],j.puntos[i][0],j.puntos[i][1]));
  return {id:p.id,lat:p.lat,lng:p.lng,nombre:p.nombre||p.dir||'Punto',pts:j.puntos,acum,km:j.km,min:j.min,avance:0,previo:0,fuera:0,hora:Date.now()};
}
async function verCamino(id){
  const p=puntos.find(x=>String(x.id)===String(id));
  if(!p||!p.lat||!mapa) return;
  const n=++_caminoPedido;
  mapa.closePopup();showToast('Calculando el camino...');
  const u=typeof _ubi!=='undefined'&&_ubi&&Date.now()-_ubi.ts<60000?_ubi:await ubicacionActual();
  if(n!==_caminoPedido) return;
  if(!u){showToast('Activá la ubicación para ver el camino',true);return;}
  if(distM(u.lat,u.lng,p.lat,p.lng)<40){showToast('Ya estás en '+(p.nombre||p.dir));return;}
  let j;
  try{j=await pedirCamino(u,p);}catch(e){if(n===_caminoPedido) showToast(caminoErrorTexto(e.message),true);return;}
  if(n!==_caminoPedido||!mapa) return;
  _camino=caminoArmar(p,j);
  _seguirAuto=false;
  pintarCamino();caminoTarjeta();caminoEncuadrar();
}
function quitarCamino(){_caminoPedido++;_camino=null;pintarCamino();caminoTarjeta();}
function caminoEncuadrar(){
  if(!_camino||!mapa) return;
  mapa.fitBounds(_camino.pts.concat([[_camino.lat,_camino.lng]]),{padding:[40,40],paddingTopLeft:[36,60],paddingBottomRight:[64,230],abajo:120,maxZoom:17});
}

// ── DIBUJO: por debajo de los nombres de las calles y de los puntos
function caminoResto(){ // lo que falta, desde donde vas
  const c=_camino,m=c.previo;let i=1;
  while(i<c.acum.length-1&&c.acum[i]<=m) i++;
  const largo=c.acum[i]-c.acum[i-1],k=largo?Math.min(1,Math.max(0,(m-c.acum[i-1])/largo)):0,a=c.pts[i-1],b=c.pts[i];
  return [[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]].concat(c.pts.slice(i));
}
let _caminoClasico=null;
function pintarCamino(){
  if(!mapa) return;
  const l=_camino?caminoResto():[];
  if(!mapa.moderno){
    if(_caminoClasico){_caminoClasico.forEach(x=>mapa.removeLayer(x));_caminoClasico=null;}
    if(l.length) _caminoClasico=[L.polyline(l,{color:'#fff',weight:11,opacity:.95,interactive:false}).addTo(mapa),L.polyline(l,{color:'#2563eb',weight:7,interactive:false}).addTo(mapa)];
    return;
  }
  _caminoClasico=null;
  const g=mapa.gl,datos={type:'FeatureCollection',features:l.length?[{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:l.map(p=>[p[1],p[0]])}}]:[]};
  const s=g.getSource('camino');
  if(s){s.setData(datos);return;}
  if(!l.length||!g.getStyle()) return;
  try{
    g.addSource('camino',{type:'geojson',data:datos});
    const antes=(g.getStyle().layers.find(c=>c.type==='symbol')||{}).id,forma={'line-cap':'round','line-join':'round'};
    const ancho=x=>['interpolate',['linear'],['zoom'],10,4+x,15,7+x,18,11+x];
    g.addLayer({id:CAMINO_BO,type:'line',source:'camino',layout:forma,paint:{'line-color':'#ffffff','line-width':ancho(4)}},antes);
    g.addLayer({id:CAMINO_LL,type:'line',source:'camino',layout:forma,paint:{'line-color':'#2563eb','line-width':ancho(0)}},antes);
  }catch(e){console.warn('camino:',e.message);}
}
function caminoFalta(){const c=_camino,tot=c.acum[c.acum.length-1]||1,k=Math.max(0,1-c.avance/tot);return {km:c.km*k,min:Math.max(1,Math.round(c.min*k))};}
function caminoTarjeta(){
  const e=document.getElementById('caminoCard');if(!e) return;
  e.parentElement.classList.toggle('con-camino',!!_camino);
  if(!_camino){e.innerHTML='';return;}
  const f=caminoFalta(),km=f.km<1?Math.max(10,Math.round(f.km*100)*10)+' m':f.km.toFixed(1).replace('.',',')+' km';
  const nums=document.getElementById('caminoNums');
  if(nums&&e.dataset.id===String(_camino.id)){nums.textContent=fmtMin(f.min)+' · '+km;return;}
  e.dataset.id=_camino.id;
  e.innerHTML=`<div class="cam-fila"><div class="cam-txt"><div class="cam-nums" id="caminoNums">${fmtMin(f.min)} · ${km}</div><div class="cam-nom">${escapeHtml(_camino.nombre)}</div><div class="cam-nota">Tiempo estimado, sin contar el tránsito</div></div>
    <button type="button" class="cam-x" onclick="quitarCamino()" aria-label="Quitar el camino"><svg class="ico" aria-hidden="true"><use href="#i-close"/></svg></button></div>
    <div class="cam-bts"><button type="button" class="cam-b" onclick="centrarEnMiUbicacion()">Seguirlo acá</button>
    <a class="cam-b cam-ir" href="${escapeHtml(urlNavegar(_camino.lat,_camino.lng))}" target="_blank" rel="noopener"><svg class="ico" aria-hidden="true"><use href="#i-nav"/></svg> Ir con ${escapeHtml(NAV_APPS[appNav()].nombre)}</a></div>`;
}

// ── MIENTRAS ANDÁS: se borra lo recorrido, y si te desviás se calcula de nuevo
function caminoUbicar(lat,lng,desde,hasta){ // punto del camino más cercano, entre dos distancias recorridas
  const c=_camino,kx=Math.cos(lat*Math.PI/180)*111320,ky=110574;let mejor={d:Infinity,m:0};
  for(let i=1;i<c.pts.length;i++){
    if(c.acum[i]<desde||c.acum[i-1]>hasta) continue;
    const ax=(c.pts[i-1][1]-lng)*kx,ay=(c.pts[i-1][0]-lat)*ky,dx=(c.pts[i][1]-lng)*kx-ax,dy=(c.pts[i][0]-lat)*ky-ay,q=dx*dx+dy*dy;
    const k=q?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/q)):0,d=Math.hypot(ax+dx*k,ay+dy*k);
    if(d<mejor.d) mejor={d,m:c.acum[i-1]+(c.acum[i]-c.acum[i-1])*k};
  }
  return mejor;
}
function caminoAvanzar(lat,lng,acc){
  const c=_camino;if(!c) return;
  if((acc||0)>80) return; // con el GPS tan impreciso no se decide nada
  if(distM(lat,lng,c.lat,c.lng)<35){showToast('Llegaste a '+c.nombre+' ✓');quitarCamino();return;}
  const tope=Math.max(45,(acc||0)*1.5);
  let u=caminoUbicar(lat,lng,c.avance-30,c.avance+500);
  if(u.d>tope) u=caminoUbicar(lat,lng,0,Infinity);
  if(u.d>tope){
    if(++c.fuera>=3&&Date.now()-c.hora>15000) recalcularCamino(lat,lng);
    return;
  }
  c.fuera=0;
  c.previo=Math.min(c.avance,u.m);c.avance=u.m; // se borra hasta el dato anterior: el vehículo todavía viene de ahí
  pintarCamino();caminoTarjeta();
}
async function recalcularCamino(lat,lng){
  const c=_camino,n=_caminoPedido;c.hora=Date.now();
  let j;try{j=await pedirCamino({lat,lng},c);}catch(e){return;} // sin señal queda el camino que ya estaba
  if(_camino!==c||n!==_caminoPedido) return;
  _camino=caminoArmar(c,j);pintarCamino();caminoTarjeta();
  showToast('Te calculé el camino de nuevo');
}
function caminoRevisar(){ // la visita ya se hizo, o el punto se movió o se borró
  if(!_camino) return;
  const p=puntos.find(x=>x.id===_camino.id);
  if(!p||!p.lat||estadoVisita(p.id)||distM(p.lat,p.lng,_camino.lat,_camino.lng)>30) quitarCamino();
}
