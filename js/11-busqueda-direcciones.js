// Búsqueda de direcciones: busca en Argentina y prueba variantes
// Geocodificar un punto via Google Geocoding API
// ── BÚSQUEDA DE DIRECCIONES: prueba variantes del nombre de la calle en Argentina
// Rango geográfico amplio de Argentina; no limita resultados a una ciudad o provincia.
const ROSARIO_BOX={latMin:-56,latMax:-21,lngMin:-74,lngMax:-53};
const enRosario=(lat,lng)=>Number.isFinite(Number(lat))&&Number.isFinite(Number(lng))&&Number(lat)>ROSARIO_BOX.latMin&&Number(lat)<ROSARIO_BOX.latMax&&Number(lng)>ROSARIO_BOX.lngMin&&Number(lng)<ROSARIO_BOX.lngMax;

// Títulos y tipos de calle que se sacan para probar variantes
const TITULOS=new Set(['dr','dra','doctor','doctora','gral','gl','general','cnel','coronel','tte','teniente','cap','capitan','brig','brigadier','ing','ingeniero','pres','presidente','gob','gobernador','alte','almirante','mons','monsenor','pbro','padre','fray','sgto','sargento','mtro','maestro','prof','profesor','don','dn','dip','diputado','sen','senador','min','ministro','arq','arquitecto','lic','licenciado','hno','hermano','cmte','comandante','cdte','sr','sra','dr','int','intendente']);
const TIPOS=new Set(['av','avda','avenida','bv','bvd','blvd','bulevar','boulevard','pje','pasaje','calle','ruta','autopista','diag','diagonal','cno','camino']);
const EXPANDIR={av:'avenida',avda:'avenida',bv:'bulevar',bvd:'bulevar',blvd:'bulevar',pje:'pasaje'};
// Palabras que solas no identifican una calle
const GENERICAS=new Set(['san','santa','del','de','la','las','los','el','y','sur','norte','este','oeste','bis','nueva','nuevo','viejo','vieja']);
const NOMBRES=new Set(['jose','juan','pedro','maria','carlos','luis','manuel','francisco','jorge','miguel','antonio','santiago','pablo','jesus','ricardo','roberto','alberto','eduardo','fernando','julio','hector','oscar','raul','mario','ramon','ernesto','enrique','rafael','rodolfo','horacio','hugo','armando','alfredo','alejandro','guillermo','domingo','angel','victor','ana','rosa','carmen','elena','laura','marta','julia']);

const sinAcentos=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'');
// Calles con fecha ("9 de Julio", "3 de Febrero"): un número + una palabra alcanzan para identificarlas
const esFecha=toks=>toks.some(t=>/^\d{1,2}$/.test(t))&&toks.some(t=>t.length>=3&&!/^\d+$/.test(t)&&t!=='de');
const esUtil=toks=>esFecha(toks)||toks.some(t=>t.length>=4&&!NOMBRES.has(t)&&!GENERICAS.has(t)&&!TITULOS.has(t)&&!TIPOS.has(t)&&!/^\d+$/.test(t))||(toks.length>=2&&toks.join('').length>=6&&toks.every(t=>!/^\d+$/.test(t))); // "Santa Fe", "San Luis": varias palabras cortas también identifican una calle

// "dr:pedro medrano 2870" → {calle:'dr pedro medrano', altura:'2870', bis:false}
function partirDireccion(dir){
  let t=sinAcentos(dir).toLowerCase().replace(/[.:;,()\/\\-]/g,' ').replace(/\bs\s*n\b/g,' ').replace(/\s+/g,' ').trim();
  t=t.replace(/(\s\d{1,6}(?:\s*bis)?\s+)\d{1,2}\s*[°º]\s*[a-z\d]{0,2}$/,'$1').replace(/[°º*#]/g,' ').replace(/\b(n|nro|num|numero)\s*(?=\d)/g,' ').replace(/\s+/g,' ').trim();
  // "pellegrini 1250 piso 3 dpto b", "san lorenzo 1055 local 4", "… 1350 esq corrientes": lo que sigue a la altura no se busca
  const c=t.match(/^(.*?[a-z].*?\s\d{1,6}(?:\s*bis)?)\s+(?:piso|pb|p b|planta|pta|\d{1,2}\s*(?:piso|er|do|to)|dto|dpto|depto|departamento|local|loc|of|ofic|oficina|casa|torre|timbre|esq|esquina|entre|e|y|galeria|puesto|stand|barrio|frente|fondo|interior|int|unidad|uf|lote|mz|manzana|[a-d])\b.*$/);
  if(c) t=c[1];
  // el "bis" se guarda aparte: "alberdi 763 bis", "alberdi 763bis" y "alberdi bis 763" son lo mismo
  const b=t.match(/^(.*\D)\s*(\d{1,6})\s*bis\b/)||t.match(/^(.*\D)\s+bis\s+(\d{1,6})$/);
  if(b) return {calle:b[1].trim(),altura:b[2],bis:true};
  const m=t.match(/^(.*\D)\s*(\d{1,6})$/);
  if(m) return {calle:m[1].trim(),altura:m[2],bis:false};
  return {calle:t,altura:'',bis:false};
}

// Variantes del nombre de la calle, de la más específica a la más general
function variantesCalle(calle){
  const toks=calle.split(' ').filter(Boolean);
  const out=[];
  const add=a=>{const c=a.join(' ').trim();if(c&&!out.includes(c)&&esUtil(a))out.push(c);};
  add(toks.map(t=>EXPANDIR[t]||t));                       // completo (av → avenida)
  const base=toks.filter(t=>!TITULOS.has(t)&&!TIPOS.has(t)); // sin títulos ni tipo de calle
  add(base);
  for(let n=1;n<=2;n++) if(base.length-n>=1) add(base.slice(0,base.length-n)); // sin las últimas palabras ("san martin jose" → "san martin")
  for(let n=1;n<=2;n++) if(base.length-n>=1) add(base.slice(n));               // sin las primeras ("pedro medrano" → "medrano")
  return out;
}

// El nombre que devuelve el servicio tiene que compartir al menos una palabra clave con lo buscado
function coincide(devuelto,buscado){
  const d=new Set(sinAcentos(devuelto).toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/));
  const bt=buscado.split(' ');
  if(esFecha(bt)) return bt.filter(t=>t!=='de').every(t=>d.has(t));
  const claves=bt.filter(t=>t.length>=4&&!NOMBRES.has(t)&&!GENERICAS.has(t)&&!TITULOS.has(t)&&!TIPOS.has(t));
  if(!claves.length) return bt.filter(t=>t.length>=2&&!/^\d+$/.test(t)).every(t=>d.has(t)); // calle de palabras cortas ("Santa Fe"): tienen que estar todas
  return claves.some(t=>d.has(t));
}

// Pide un JSON con reintentos. Un 4xx significa "sin resultados" (devuelve null); sólo los cortes
// de red, tiempos agotados, 429 y 5xx se reintentan y, si siguen, lanzan error.
async function fetchJson(url,reintentos=2){
  let ultimo;
  for(let i=0;i<=reintentos;i++){
    const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),12000);
    try{
      const r=await fetch(url,{signal:ctl.signal});
      if(r.status===429||r.status>=500) throw new Error('HTTP '+r.status);
      if(!r.ok) return null;
      return await r.json();
    }catch(e){
      ultimo=e;
      if(i<reintentos) await new Promise(res=>setTimeout(res,1500*(i+1)));
    }finally{clearTimeout(t);}
  }
  throw ultimo;
}

const _sleep=ms=>new Promise(r=>setTimeout(r,ms));
let _ultimaOsm=0;
async function esperarOsm(){ // Nominatim pide máx. 1 consulta por segundo
  const w=1100-(Date.now()-_ultimaOsm);
  if(w>0) await _sleep(w);
  _ultimaOsm=Date.now();
}

// ── LOCALIDAD: "Rosario" es Rosario (Santa Fe), no "Rosario de la Frontera" (Salta).
// Georef compara nombres por parecido, así que primero se averigua el código exacto de la localidad.
const ID_ROSARIO='82084270';
const LOC_ALIAS={caba:'02000010','capital federal':'02000010','ciudad de buenos aires':'02000010','ciudad autonoma de buenos aires':'02000010',rosario:ID_ROSARIO};
const normLoc=s=>sinAcentos(s).toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
// "Rosario, Santa Fe" / "Rosario (Santa Fe)" → {nombre:'rosario',prov:'santa fe'}
function partirLocalidad(loc){
  const [nombre,...resto]=String(loc||'').split(/[,(/]|\s-\s/);
  return {nombre:normLoc(nombre),prov:normLoc(resto.join(' '))};
}
const esLocRosario=loc=>partirLocalidad(loc).nombre==='rosario';
const _locCache=new Map();
// Códigos de las localidades que se llaman exactamente así ([] = ninguna: se busca por parecido, como antes)
async function idsLocalidad(loc){
  const {nombre,prov}=partirLocalidad(loc);
  if(!nombre) return [];
  if(LOC_ALIAS[nombre]) return [LOC_ALIAS[nombre]];
  const k=nombre+'|'+prov;
  if(_locCache.has(k)) return _locCache.get(k);
  const d=await fetchJson('https://apis.datos.gob.ar/georef/api/localidades-censales?max=50&campos=id,nombre,provincia.nombre&nombre='+encodeURIComponent(nombre));
  const lista=(d&&d.localidades_censales)||[];
  let ex=lista.filter(l=>normLoc(l.nombre)===nombre);
  if(!ex.length&&lista.length===1) ex=lista; // abreviada pero sin dudas ("Villa Gdor Galvez")
  const deProv=prov?ex.filter(l=>normLoc((l.provincia&&l.provincia.nombre)||'')===prov):[];
  const ids=(deProv.length?deProv:ex).map(l=>String(l.id));
  _locCache.set(k,ids);
  return ids;
}
const paramLocalidad=(ids,loc)=>ids.length?'&localidad_censal='+ids.join(','):(loc?'&localidad_censal='+encodeURIComponent(loc):'');

const kmEntre=(a,b,c,d)=>{const r=Math.PI/180,x=(d-b)*r*Math.cos((a+c)/2*r),y=(c-a)*r;return Math.sqrt(x*x+y*y)*6371;};
// Centro de los demás puntos ya ubicados (mediana: un pin perdido no lo corre). Sirve para elegir entre localidades con el mismo nombre.
function centroPuntos(menos){
  const l=(typeof puntos!=='undefined'&&Array.isArray(puntos)?puntos:[]).filter(p=>p!==menos&&p.lat&&p.lng);
  if(l.length<3) return null;
  const med=k=>l.map(p=>Number(p[k])).sort((a,b)=>a-b)[Math.floor(l.length/2)];
  return {lat:med('lat'),lng:med('lng')};
}

// ── ROSARIO: buscador oficial de la Municipalidad. Es el que distingue "763" de "763 bis" (son cuadras distintas).
// Devuelve coordenadas planas POSGAR 94 faja 5 (EPSG:22185): se pasan a latitud y longitud.
function posgar5aLatLng(x,y){
  const a=6378137,f=1/298.257223563,e2=f*(2-f),ep=e2/(1-e2),rad=Math.PI/180;
  const e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2));
  const M0=a*(1-e2/4-3*e2*e2/64-5*e2**3/256)*Math.PI/2; // el origen de "y" es el polo sur
  const mu=(y-M0)/(a*(1-e2/4-3*e2*e2/64-5*e2**3/256));
  const p=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1*e1/16-55*e1**4/32)*Math.sin(4*mu)+(151*e1**3/96)*Math.sin(6*mu);
  const s=Math.sin(p),c=Math.cos(p),t=Math.tan(p),T=t*t,C=ep*c*c,w=1-e2*s*s;
  const N=a/Math.sqrt(w),R=a*(1-e2)/Math.pow(w,1.5),D=(x-5500000)/N;
  const lat=p-(N*t/R)*(D*D/2-(5+3*T+10*C-4*C*C-9*ep)*D**4/24);
  const lng=(D-(1+2*T+C)*D**3/6)/c;
  return {lat:+(lat/rad).toFixed(7),lng:+(-60+lng/rad).toFixed(7)};
}
let _muniCaida=0; // si no responde, no se insiste por 5 minutos (se sigue con los otros buscadores)
async function buscarMuniRosario(calle,altura){
  if(Date.now()-_muniCaida<300000) throw new Error('Municipalidad sin respuesta');
  let d;
  try{d=await fetchJson('https://ws.rosario.gob.ar/ubicaciones/public/geojson/ubicaciones/all/all/'+encodeURIComponent(calle+' '+altura),1);}
  catch(e){_muniCaida=Date.now();throw e;}
  const claves=calle.split(' ').filter(t=>t.length>=3&&!GENERICAS.has(t)&&!TITULOS.has(t)&&!TIPOS.has(t));
  const out=[];
  for(const x of (d&&d.features)||[]){
    const q=x.properties||{},g=x.geometry&&x.geometry.coordinates;
    if(!g||x.geometry.type!=='Point'||String(q.altura)!==String(Number(altura))) continue;
    const pal=new Set(normLoc(q.nombreCalle).split(' ')); // nombre actual: no cuentan los "(ex …)"
    if(claves.length?!claves.every(t=>pal.has(t)):!coincide(q.nombreCalle||'',calle)) continue;
    const ll=posgar5aLatLng(g[0],g[1]);
    if(enRosario(ll.lat,ll.lng)) out.push({...ll,bis:q.bis===true,nombre:String(q.nombreCalle||'')+' '+q.altura+(q.bis===true?' bis':'')});
  }
  return out;
}

// Georef (datos.gob.ar): muy bueno con calle + altura en Argentina
const esCalleBis=n=>/\bbis$/i.test(String(n||'').trim());
async function buscarGeoref(calle,altura,localidad,ids,bis,ref){
  const url='https://apis.datos.gob.ar/georef/api/direcciones?max=10'+paramLocalidad(ids,localidad)+
            '&direccion='+encodeURIComponent(calle+(altura?' '+altura:''));
  const d=await fetchJson(url);
  let l=((d&&d.direcciones)||[]).filter(r=>{
    const u=r.ubicacion;
    return u&&u.lat!=null&&enRosario(u.lat,u.lon)&&coincide((r.calle&&r.calle.nombre)||'',calle);
  });
  // En Rosario las cuadras bis son otra calle ("AV ALBERDI BIS"): si se pidió bis tiene que ser esa
  if(ids[0]===ID_ROSARIO){
    const con=l.filter(r=>esCalleBis(r.calle.nombre)),sin=l.filter(r=>!esCalleBis(r.calle.nombre));
    l=bis?con:(sin.length?sin:con);
  }
  if(!l.length) return null;
  if(ref) l.sort((a,b)=>kmEntre(ref.lat,ref.lng,a.ubicacion.lat,a.ubicacion.lon)-kmEntre(ref.lat,ref.lng,b.ubicacion.lat,b.ubicacion.lon));
  return {lat:l[0].ubicacion.lat,lng:l[0].ubicacion.lon};
}

// Nominatim (OpenStreetMap), limitado al país
async function buscarNominatim(calle,altura,localidad,ids){
  await esperarOsm();
  const {nombre}=partirLocalidad(localidad);
  const url='https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=ar'+
            '&street='+encodeURIComponent((altura?altura+' ':'')+calle)+(localidad?'&city='+encodeURIComponent(localidad):'');
  const d=await fetchJson(url);
  for(const r of d||[]){
    const lat=parseFloat(r.lat),lng=parseFloat(r.lon),a=r.address||{};
    // "Rosario" también es un departamento: Álvarez o Roldán no sirven si se pidió la ciudad
    const lugares=[a.city,a.town,a.village,a.hamlet,a.suburb].filter(Boolean).map(normLoc);
    if(nombre&&ids.length&&!LOC_ALIAS_CABA(ids)&&lugares.length&&!lugares.includes(nombre)) continue;
    if(enRosario(lat,lng)&&coincide(r.display_name||'',calle)) return {lat,lng};
  }
  return null;
}
const LOC_ALIAS_CABA=ids=>ids[0]==='02000010'; // OSM la llama "Buenos Aires"

async function geocodeOne(p){
  const {calle,altura,bis}=partirDireccion(p.dir||'');
  if(!calle) return {lat:null,lng:null,err:'Sin dirección',fuente:'georef',probadas:[]};
  const loc=(p.localidad||'').trim(),num=altura?' '+altura+(bis?' bis':''):'';
  const cands=variantesCalle(calle);
  const probadas=cands.map(c=>c+num);
  let hubo=cands.length===0; // sin variantes útiles no se consultó la red: no es un problema de conexión
  let ids=[];
  try{ids=await idsLocalidad(loc);}catch(e){console.warn('localidad:',e);return {lat:null,lng:null,err:'Sin conexión',fuente:'georef',probadas};}
  const rosario=ids[0]===ID_ROSARIO;
  let sinBis=false,muniFallo=false;
  if(rosario&&altura){
    for(const c of cands){
      try{
        const l=await buscarMuniRosario(c,altura);hubo=true;
        const r=l.find(x=>x.bis===bis)||(bis?null:l[0]); // sin "bis" escrito y la altura solo existe como bis: es esa
        if(r) return {lat:r.lat,lng:r.lng,err:null,fuente:'rosario',usada:r.nombre};
        if(l.length) sinBis=true;
      }catch(e){console.warn('rosario:',e);muniFallo=true;break;}
    }
  }
  const ref=centroPuntos(p);
  for(const c of cands){
    try{
      const r=await buscarGeoref(c,altura,loc,ids,bis,ref);hubo=true;
      if(r) return {...r,err:null,fuente:'georef',usada:c+num};
    }catch(e){console.warn('georef:',e);}
  }
  // OpenStreetMap no distingue el bis: en Rosario pondría el pin en otra cuadra
  if(!(rosario&&bis)) for(const c of cands.slice(0,3)){
    try{
      const r=await buscarNominatim(c,altura,loc,ids);hubo=true;
      if(r) return {...r,err:null,fuente:'osm',usada:c+num};
    }catch(e){console.warn('nominatim:',e);}
  }
  const err=!hubo?'Sin conexión':sinBis?'Esa altura existe, pero no como "bis": revisá la dirección'
    :(bis&&muniFallo)?'No pude confirmar el "bis": probá de nuevo en unos minutos':'No encontrada';
  return {lat:null,lng:null,err,fuente:rosario&&bis?'georef':'osm',probadas};
}

// Pines guardados por versiones anteriores que pueden estar mal: se vuelven a buscar una sola vez.
// Nunca se tocan los que se eligieron a mano.
const GEO_V=2;
function ubicacionDudosa(p){
  if(!p||!p.lat||p.geoV===GEO_V||String(p.geoUsada||'').startsWith('manual')) return '';
  if(typeof dupla==='function'){const d=dupla();if(d&&d.rol==='verificador') return '';} // la ruta la corrige el navegante
  if(esLocRosario(p.localidad)){
    if(kmEntre(p.lat,p.lng,-32.95,-60.68)>25) return 'lejos';
    return p.geoUsada&&partirDireccion(p.dir).bis?'bis':'';
  }
  const c=p.geoUsada&&p.localidad?centroPuntos(p):null;
  return c&&kmEntre(p.lat,p.lng,c.lat,c.lng)>150?'lejos':'';
}

// Geocodificar todos los puntos pendientes
// Mantiene la pantalla encendida mientras se busca (si se apaga, el celular corta las conexiones)
let _wakeLock=null;
async function mantenerPantalla(on){
  try{
    if(on&&navigator.wakeLock&&!_wakeLock){
      _wakeLock=await navigator.wakeLock.request('screen');
      _wakeLock.addEventListener('release',()=>{_wakeLock=null;});
    }else if(!on&&_wakeLock){await _wakeLock.release();_wakeLock=null;}
  }catch(e){/* no disponible: se sigue igual */}
}

// Si no hay red, espera hasta 30 s a que vuelva
async function esperarRed(){
  for(let i=0;i<30&&navigator.onLine===false;i++) await _sleep(1000);
  return navigator.onLine!==false;
}

async function geocodificarTodos(silent){
  if(geocodingInProgress){if(!silent)showToast('Ya hay un proceso en curso',true);return;}
  const dudosos=new Map(puntos.map(p=>[p,ubicacionDudosa(p)]).filter(x=>x[1]));
  const pendientes=puntos.filter(p=>!p.lat||dudosos.has(p));
  if(!pendientes.length){
    if(!silent)showToast('No hay puntos pendientes ✓');
    return;
  }

  geocodingInProgress=true;
  const prog=document.getElementById('geoProgress');
  const progN=document.getElementById('geoProgressN');
  if(prog){prog.classList.add('show');}
  mantenerPantalla(true);

  let ok=0,fail=0,cortado=false,sinRed=0;
  try{
    for(let i=0;i<pendientes.length;i++){
      const p=pendientes[i];
      if(progN)progN.textContent=(i+1)+'/'+pendientes.length;
      if(p.lat&&!dudosos.has(p)) continue; // ya resuelto (misma dirección repetida)

      if(!(await esperarRed())){cortado=true;break;}
      const res=await geocodeOne(p);

      // Se actualiza el punto y cualquier otro pendiente con la misma dirección
      const mismos=new Set([p,...puntos.filter(pp=>(!pp.lat||dudosos.has(pp))&&pp.dir===p.dir&&pp.localidad===p.localidad)]);
      if(res.lat){
        sinRed=0;
        mismos.forEach(t=>{t.lat=res.lat;t.lng=res.lng;t.geoErr=null;t.geoProbadas=null;t.geoUsada=res.usada||null;t.geoV=GEO_V;dudosos.delete(t);});
        ok+=mismos.size;
      }else if(res.err==='Sin conexión'){
        // un corte puntual no frena todo: este punto queda pendiente y se sigue con el siguiente
        mismos.forEach(t=>{if(!t.lat)t.geoErr='Sin conexión (volvé a tocar Geocodificar pendientes)';});
        if(++sinRed>=3){cortado=true;break;}
      }else{
        sinRed=0;
        mismos.forEach(t=>{
          if(dudosos.get(t)==='bis'){t.geoV=GEO_V;dudosos.delete(t);return;} // no se pudo mejorar: queda donde estaba
          t.lat=null;t.lng=null;t.geoUsada=null;dudosos.delete(t);
          t.geoErr=res.err;t.geoProbadas=res.probadas||null;fail++;
        });
      }
      lsSet(SK.puntos,puntos); // el avance se guarda siempre: si se corta, no se pierde lo hecho
      if(mapa&&(i%5===4))renderMapa(true);
      // Nominatim pide máx. 1 consulta por segundo; Georef tolera más
      await _sleep(res.fuente==='osm'?1100:150);
    }
  }catch(e){
    console.error('geocodificar:',e);cortado=true;
  }finally{
    lsSet(SK.puntos,puntos);
    if(typeof listasSincronizarGeo==='function') listasSincronizarGeo();
    if(prog)prog.classList.remove('show');
    geocodingInProgress=false;
    mantenerPantalla(false);
    if(mapa)renderMapa();
    renderP(); // la lista se entera sola de que ya hay ubicación
  }

  const quedan=puntos.filter(p=>!p.lat).length;
  let msg=`✓ ${ok} ubicado${ok!==1?'s':''} en el mapa`;
  if(fail)msg+=` · ${fail} sin ubicar`;
  if(cortado){
    showToast(`Se cortó la conexión (${ok} ubicados, ${quedan} pendientes). Tocá "Geocodificar pendientes" para seguir`,true);
  }else{
    showToast(msg);
  }
}

// Centrar mapa en mi ubicación
function centrarEnMiUbicacion(){
  if(!mapa){showToast('Abrí primero el mapa',true);return;}
  if(!navigator.geolocation||!window.isSecureContext){
    showToast('Este navegador no permite ubicación. Abrí la app en Chrome o Safari (no desde WhatsApp)',true);return;
  }
  // si el GPS ya viene andando se usa ese lugar: el que guarda el celular puede tener un minuto de atraso
  if(typeof _ubi!=='undefined'&&_ubi&&Date.now()-_ubi.ts<8000&&seguirme()){showToast('Siguiendo tu ubicación en tiempo real ✓');return;}
  showToast('Buscando tu ubicación...');
  const ok=pos=>{
    const la=pos.coords.latitude,lo=pos.coords.longitude,ac=pos.coords.accuracy,hd=pos.coords.heading;
    if(typeof _seguirAuto!=='undefined') _seguirAuto=true;
    if(typeof proxEvaluar==='function') proxEvaluar(la,lo,ac,hd);
    if(typeof proxActualizar==='function') proxActualizar(true);
    if(typeof actualizarAutoMapa==='function'){
      actualizarAutoMapa(la,lo,ac,hd);
      mapa.setView([la,lo],Math.max(mapa.getZoom()||15,16));
      showToast('Siguiendo tu ubicación en tiempo real ✓');
    }
  };
  const fail=err=>{
    const msg={
      1:'Permiso denegado: tocá el candado junto a la dirección → Permisos → Ubicación → Permitir, y recargá',
      2:'No se detecta la posición: activá el GPS / Ubicación del celular',
      3:'Tardó demasiado: probá afuera o con mejor señal'
    }[err&&err.code]||'No se pudo obtener la ubicación';
    showToast(msg,true);
  };
  // 1º intento rápido (red/WiFi); si no, GPS de alta precisión con más tiempo
  navigator.geolocation.getCurrentPosition(ok,e1=>{
    if(e1&&e1.code===1){fail(e1);return;}
    navigator.geolocation.getCurrentPosition(ok,fail,{timeout:20000,enableHighAccuracy:true,maximumAge:0});
  },{timeout:8000,enableHighAccuracy:false,maximumAge:60000});
}

// Centrar para ver todos los puntos
function centrarEnPuntos(){
  if(!mapa)return;
  if(typeof _seguirAuto!=='undefined')_seguirAuto=false;
  if(typeof _mapaArrastrado!=='undefined')_mapaArrastrado=true;
  const conGeo=puntos.filter(p=>p.lat&&p.lng);
  if(!conGeo.length){showToast('No hay puntos en el mapa',true);return;}
  const bounds=conGeo.map(p=>[p.lat,p.lng]);
  if(bounds.length===1)mapa.setView(bounds[0],15);
  else mapa.fitBounds(bounds,{padding:[40,40],maxZoom:15});
}
