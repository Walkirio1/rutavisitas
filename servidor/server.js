// Servidor del equipo de Verific: un solo archivo, sin dependencias (Node 22+).
// Guarda equipos, miembros, rutas asignadas y el avance de las visitas (no guarda PDFs ni fotos: eso va al Drive de cada uno).
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {DatabaseSync}=require('node:sqlite');
const OSRM=(process.env.OSRM_URL||'http://osrm:5000').replace(/\/$/,'');
const PORT=+process.env.PORT||8787,DB=process.env.DB||path.join(__dirname,'datos','verific.db');
fs.mkdirSync(path.dirname(DB),{recursive:true});
const APP_DIR=process.env.APP_DIR?path.resolve(process.env.APP_DIR):null; // carpeta de la app (index.html, js/, css/…); si no se define, solo se sirve el panel
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon','.pdf':'application/pdf','.woff2':'font/woff2','.pbf':'application/x-protobuf','.txt':'text/plain; charset=utf-8'};
const mapaPropio=require('./mapa.js').servirMapa(process.env.MAPA_DIR||path.join(path.dirname(DB),'mapa'));
const db=new DatabaseSync(DB);
db.exec(`
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS equipos(id INTEGER PRIMARY KEY,nombre TEXT NOT NULL,codigo TEXT UNIQUE NOT NULL,admin_token TEXT UNIQUE NOT NULL,creado INTEGER);
CREATE TABLE IF NOT EXISTS cuentas(id INTEGER PRIMARY KEY,email TEXT UNIQUE NOT NULL,pass_hash TEXT NOT NULL,nombre TEXT,plan TEXT DEFAULT 'gratis',plan_hasta INTEGER,equipo_id INTEGER,creado INTEGER,ultimo_login INTEGER);
CREATE TABLE IF NOT EXISTS sesiones(token TEXT PRIMARY KEY,cuenta_id INTEGER NOT NULL,expira INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS recuperaciones(codigo TEXT PRIMARY KEY,cuenta_id INTEGER NOT NULL,expira INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS miembros(id INTEGER PRIMARY KEY,equipo_id INTEGER NOT NULL,nombre TEXT NOT NULL,token TEXT UNIQUE NOT NULL,creado INTEGER,visto INTEGER);
CREATE TABLE IF NOT EXISTS asignaciones(id INTEGER PRIMARY KEY,miembro_id INTEGER NOT NULL,fecha TEXT NOT NULL,puntos TEXT NOT NULL,creado INTEGER,UNIQUE(miembro_id,fecha));
CREATE TABLE IF NOT EXISTS posiciones(miembro_id INTEGER PRIMARY KEY,lat REAL,lng REAL,prec INTEGER,ts INTEGER);
CREATE TABLE IF NOT EXISTS trazas(id INTEGER PRIMARY KEY,miembro_id INTEGER NOT NULL,fecha TEXT NOT NULL,lat REAL,lng REAL,ts INTEGER);
CREATE INDEX IF NOT EXISTS trazas_i ON trazas(miembro_id,fecha);
CREATE TABLE IF NOT EXISTS visitas(id INTEGER PRIMARY KEY,equipo_id INTEGER NOT NULL,miembro_id INTEGER NOT NULL,punto_id TEXT NOT NULL,nombre TEXT,localidad TEXT,estado TEXT,ts INTEGER,fecha TEXT,lat REAL,lng REAL,dist INTEGER,dur INTEGER,irr INTEGER,UNIQUE(miembro_id,punto_id,fecha));
`);
for(const m of ["ALTER TABLE miembros ADD COLUMN dupla TEXT","ALTER TABLE visitas ADD COLUMN dupla_con TEXT","ALTER TABLE equipos ADD COLUMN tipo TEXT DEFAULT 'equipo'","ALTER TABLE miembros ADD COLUMN foto TEXT","ALTER TABLE miembros ADD COLUMN rol TEXT","ALTER TABLE visitas ADD COLUMN obs TEXT","ALTER TABLE visitas ADD COLUMN irregs TEXT","ALTER TABLE equipos ADD COLUMN plantilla_json TEXT","ALTER TABLE equipos ADD COLUMN plan TEXT DEFAULT 'equipos'","ALTER TABLE equipos ADD COLUMN max_miembros INTEGER DEFAULT 20","ALTER TABLE equipos ADD COLUMN cuenta_id INTEGER"]){try{db.exec(m);}catch(e){}}
db.exec('CREATE TABLE IF NOT EXISTS jornadas(equipo_id INTEGER PRIMARY KEY,json TEXT NOT NULL,version INTEGER NOT NULL,ts INTEGER)');
db.exec('CREATE TABLE IF NOT EXISTS usos(id TEXT PRIMARY KEY,primero INTEGER,ultimo INTEGER,dia TEXT,dias INTEGER DEFAULT 1,version TEXT,app INTEGER DEFAULT 0,pdf INTEGER DEFAULT 0,equipo INTEGER DEFAULT 0,dupla INTEGER DEFAULT 0,google INTEGER DEFAULT 0)');
// Prueba de Pro: cada correo nuevo la recibe una sola vez. Queda solo una huella del correo, así borrar la cuenta no la renueva.
db.exec('CREATE TABLE IF NOT EXISTS pruebas(huella TEXT PRIMARY KEY,ts INTEGER)');
const DIAS_PRUEBA=process.env.DIAS_PRUEBA===undefined?30:Math.max(0,Number(process.env.DIAS_PRUEBA)||0);
const archivoPlanilla=id=>path.join(path.dirname(DB),'planillas',Number(id)+'.pdf');
const huellaCorreo=email=>crypto.createHash('sha256').update('logimap-prueba:'+email).digest('hex');
const hoy=()=>new Date(Date.now()-3*3600*1000).toISOString().slice(0,10); // fecha de Argentina (UTC-3)
const tok=()=>crypto.randomBytes(24).toString('hex');
const cod=()=>{const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s='';for(let i=0;i<6;i++)s+=a[crypto.randomInt(a.length)];return s;};
const ult=(t,...a)=>db.prepare(t).get(...a);
const todos=(t,...a)=>db.prepare(t).all(...a);
const run=(t,...a)=>db.prepare(t).run(...a);

const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Private-Network':'true','Access-Control-Allow-Headers':'Authorization,Content-Type','Access-Control-Allow-Methods':'GET,POST,DELETE,OPTIONS'};
const json=(res,code,obj)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8',...CORS});res.end(JSON.stringify(obj));};
const falla=(codigo,texto)=>Object.assign(new Error(texto),{codigo});
// cada pedido tiene su tamaño: solo la jornada de una dupla y la planilla de un equipo llevan mucho
const TOPE_CUERPO={'/api/dupla/estado':1e6,'/api/equipo/plantilla':4.5e6,'/api/asignar':1e6};
const leer=(req,ruta)=>new Promise((ok,mal)=>{
  const tope=TOPE_CUERPO[ruta]||1.5e5,partes=[];let n=0,corte=false;
  if(Number(req.headers['content-length'])>tope){req.resume();return mal(falla(413,'El pedido es demasiado grande'));}
  req.on('data',c=>{if(corte)return;n+=c.length;if(n>tope){corte=true;mal(falla(413,'El pedido es demasiado grande'));req.destroy();return;}partes.push(c);});
  req.on('error',()=>mal(falla(400,'Pedido cortado')));req.on('aborted',()=>mal(falla(400,'Pedido cortado')));
  req.on('end',()=>{let b;try{b=n?JSON.parse(Buffer.concat(partes).toString('utf8')):{};}catch(e){return mal(falla(400,'Pedido inválido'));}if(!b||typeof b!=='object'||Array.isArray(b)) return mal(falla(400,'Pedido inválido'));ok(b);});
});
const bearer=req=>((req.headers.authorization||'').match(/^Bearer\s+(\S+)/)||[])[1]||'';
const admin=req=>{const t=bearer(req);return t?ult('SELECT * FROM equipos WHERE admin_token=?',t):null;};
const miembro=req=>{const t=bearer(req);const m=t?ult('SELECT * FROM miembros WHERE token=?',t):null;if(m)run('UPDATE miembros SET visto=? WHERE id=?',Date.now(),m.id);return m;};
const hashPass=p=>{const salt=crypto.randomBytes(16).toString('hex');return salt+':'+crypto.scryptSync(String(p),salt,64).toString('hex');};
const checkPass=(p,stored)=>{try{const [salt,hex,...rest]=String(stored||'').split(':');if(!salt||!hex||rest.length)return false;const a=Buffer.from(hex,'hex'),b=crypto.scryptSync(String(p),salt,64);return a.length===b.length&&crypto.timingSafeEqual(a,b);}catch(e){return false;}};
const limitesPlan=plan=>plan==='gratis'?{maxPuntosDia:10,maxPlanillas:1,maxMiembros:1,calles:false,dupla:false,panel:false}:plan==='pro'?{maxPuntosDia:150,maxPlanillas:5,maxMiembros:2,calles:true,dupla:true,panel:false}:{maxPuntosDia:500,maxPlanillas:10,maxMiembros:5,calles:true,dupla:true,panel:true};
const cuentaDe=req=>{const s=ult('SELECT * FROM sesiones WHERE token=? AND expira>?',bearer(req),Date.now());return s?ult('SELECT * FROM cuentas WHERE id=?',s.cuenta_id):null;};
const planEfectivo=cuenta=>cuenta.plan!=='gratis'&&cuenta.plan_hasta&&cuenta.plan_hasta<Date.now()?'gratis':(cuenta.plan||'gratis');
const diasRestantes=planHasta=>planHasta&&planHasta>Date.now()?Math.ceil((planHasta-Date.now())/86400000):0;
// Equipos y panel del jefe: todavía no se ofrecen. EQUIPOS=1 los vuelve a habilitar (los datos guardados no se tocan).
// Antes de habilitarlos hay que verificar el correo en el registro y ponerles vencimiento a los planes de los equipos.
const EQUIPOS=process.env.EQUIPOS==='1';
const SOLO_EQUIPOS=new Set(['/api/equipo/crear','/api/equipo/plantilla','/api/auth/registro','/api/auth/login','/api/auth/vincular','/api/auth/cambiar-clave','/api/mi-ruta','/api/visita','/api/posicion','/api/panel','/api/asignar','/api/miembro-perfil','/api/miembro-dupla']);
// plan de quien pide: el de su cuenta; una dupla usa el de quien la creó, mientras le dure
const planPedido=req=>{
  const c=cuentaDe(req);if(c) return planEfectivo(c);
  const a=admin(req),m=miembro(req),eq=a||(m?ult('SELECT * FROM equipos WHERE id=?',m.equipo_id):null);
  if(!eq||(!EQUIPOS&&eq.tipo!=='dupla')) return 'gratis';
  if(eq.tipo==='dupla'){
    if(eq.cuenta_id==null) return 'pro'; // duplas de antes de la 125: no se sabe quién la creó, siguen como estaban
    const d=ult('SELECT * FROM cuentas WHERE id=?',eq.cuenta_id);return d&&limitesPlan(planEfectivo(d)).dupla?'pro':'gratis';
  }
  return eq.plan||'equipos';
};
// El token de Google tiene que haber sido emitido para LogiMap, no para otra aplicación
const GOOGLE_CLIENTES=(process.env.GOOGLE_CLIENT_IDS||'197847834069-dagdtb4k8mq45vakhipof65j0gf286ro.apps.googleusercontent.com').split(',').map(x=>x.trim()).filter(Boolean);
async function tokenEsDeLogiMap(accessToken){
  const r=await fetch(process.env.GOOGLE_TOKENINFO_URL||'https://oauth2.googleapis.com/tokeninfo',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({access_token:accessToken})});
  if(!r.ok) return false;
  const t=await r.json();return GOOGLE_CLIENTES.includes(t.aud);
}
// clave para ver las estadísticas: la define ESTADISTICAS_CLAVE o se crea sola la primera vez (queda en datos/clave-estadisticas.txt)
const CLAVE_STATS=(()=>{
  if(process.env.ESTADISTICAS_CLAVE) return process.env.ESTADISTICAS_CLAVE;
  const f=path.join(path.dirname(DB),'clave-estadisticas.txt');
  try{return fs.readFileSync(f,'utf8').trim();}catch(e){}
  const k=crypto.randomBytes(9).toString('hex');fs.writeFileSync(f,k+'\n');console.log('Clave de estadísticas (guardada en '+f+'): '+k);return k;
})();
// se comparan huellas: tarda lo mismo acierte o no, así no se puede adivinar de a una letra
const esClaveStats=req=>{const h=x=>crypto.createHash('sha256').update(String(x)).digest(),t=bearer(req);return !!t&&!!CLAVE_STATS&&crypto.timingSafeEqual(h(t),h(CLAVE_STATS));};
const txt=(v,n=200)=>String(v==null?'':v).slice(0,n);
const ENV_LABEL=txt(process.env.ENV_LABEL||'',40).trim();
const metaPlantilla=jsonStr=>{try{const p=JSON.parse(jsonStr);return {nombre:p.nombre,updatedAt:p.updatedAt,campos:Array.isArray(p.campos)?p.campos.length:0};}catch(e){return null;}};
// foto de perfil: solo una imagen en data: base64 (lo que arma la app); cualquier otra cosa se descarta
const foto=v=>{const s=txt(v,60000);return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)?s:'';};

// límite simple de pedidos por usuario (o por IP si no hay sesión), contra abusos
const cuenta=new Map(),limitesEstrictos=new Map(),fallos=new Map();setInterval(()=>{cuenta.clear();limitesEstrictos.clear();fallos.clear();},60000);
// Los pedidos entran por Cloudflare o Tailscale, que anotan al FINAL de x-forwarded-for quién los hizo. Lo que venga antes lo puede inventar cualquiera.
const ipConfiable=req=>{
  const remote=String(req.socket&&req.socket.remoteAddress||'?').toLowerCase().replace(/^::ffff:/,'');
  const privada=remote==='::1'||/^(127|10)\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\./.test(remote);
  if(process.env.TRUST_PROXY!=='1'&&!privada) return remote;
  const anota=String(req.headers['x-forwarded-for']||'').split(',').pop().trim()||String(req.headers['cf-connecting-ip']||'').trim();
  const ip=(anota||remote).slice(0,64).toLowerCase();
  return /^[0-9a-f:]+$/.test(ip)&&ip.includes(':')?ip.split(':').slice(0,4).join(':'):ip; // IPv6: cada casa tiene millones, se cuenta por red
};
const limiteEstricto=(req,limite,grupo='auth')=>{const k=grupo+':'+ipConfiable(req),ahora=Date.now();let x=limitesEstrictos.get(k);if(!x||ahora-x.inicio>=60000)x={inicio:ahora,n:0};x.n++;limitesEstrictos.set(k,x);return x.n>limite;};
const sumar=(m,k)=>{const n=(m.get(k)||0)+1;m.set(k,n);return n;};
// por persona 300 por minuto; por conexión 1200 (un celular comparte la suya con muchos vecinos); y 60 llaves equivocadas
const abuso=req=>{
  const t=bearer(req),ip=ipConfiable(req);
  if((fallos.get(ip)||0)>=60||sumar(cuenta,'ip:'+ip)>1200) return true;
  return sumar(cuenta,t?'t:'+t.slice(0,80):'solo:'+ip)>300;
};
// avisos en vivo al panel del jefe (Server-Sent Events)
const oyentes=new Map(); // equipo_id -> Set(res)
const ticketsEventos=new Map();
const quitarOyente=(set,r)=>{set.delete(r);if(!set.size)for(const [id,s] of oyentes)if(s===set){oyentes.delete(id);break;}};
const avisar=(equipoId,tipo)=>{const set=oyentes.get(equipoId);if(set)for(const r of set)try{r.write('data: '+JSON.stringify({tipo,ts:Date.now()})+'\n\n');}catch(e){quitarOyente(set,r);}};
setInterval(()=>{for(const set of oyentes.values())for(const r of set)try{r.write(': latido\n\n');}catch(e){quitarOyente(set,r);}},25000);


// ── Optimizador de rutas por calles reales (usa OSRM para las distancias y ordena acá)
async function osrmGet(p){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);
  try{const r=await fetch(OSRM+p,{signal:c.signal});if(!r.ok) throw new Error('osrm '+r.status);return await r.json();}finally{clearTimeout(t);}
}
// camino abierto que arranca en el punto 0: vecino más cercano + 2-opt + mover paradas, con la matriz de duraciones
function ordenar(T){
  const n=T.length,resto=[];for(let i=1;i<n;i++) resto.push(i);
  let ruta=[0];while(resto.length){let k=0,m=Infinity;resto.forEach((q,i)=>{const x=T[ruta[ruta.length-1]][q];if(x<m){m=x;k=i;}});ruta.push(resto.splice(k,1)[0]);}
  const costo=r=>{let c=0;for(let i=1;i<r.length;i++) c+=T[r[i-1]][r[i]];return c;};
  let mejor=costo(ruta),mejora=true,vueltas=0;
  while(mejora&&vueltas++<40){
    mejora=false;
    for(let i=1;i<n-1;i++)for(let j=i+1;j<n;j++){ // invertir un tramo
      const r=ruta.slice(0,i).concat(ruta.slice(i,j+1).reverse(),ruta.slice(j+1)),c=costo(r);
      if(c+1e-6<mejor){ruta=r;mejor=c;mejora=true;}
    }
    for(let i=1;i<n;i++)for(let j=1;j<n;j++){ // mover una parada a otro lugar
      if(i===j) continue;const r=ruta.slice(),[x]=r.splice(i,1);r.splice(j,0,x);const c=costo(r);
      if(c+1e-6<mejor){ruta=r;mejor=c;mejora=true;}
    }
  }
  return ruta;
}
async function optimizar(b){
  const ini=b.inicio,pts=Array.isArray(b.puntos)?b.puntos:[];
  const ok=p=>p&&Number.isFinite(+p.lat)&&Number.isFinite(+p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
  if(!ok(ini)||!pts.length||pts.length>80||!pts.every(ok)) return [400,{error:'Datos de ruta inválidos (hasta 80 puntos)'}];
  const todos=[ini,...pts],coords=todos.map(p=>(+p.lng).toFixed(6)+','+(+p.lat).toFixed(6)).join(';');
  let t;try{t=await osrmGet('/table/v1/driving/'+coords+'?annotations=duration,distance');}catch(e){return [503,{error:'El mapa de calles no está disponible'}];}
  if(!t.durations||t.durations.some(f=>f.some(x=>x==null))) return [422,{error:'Hay puntos fuera de la zona del mapa'}];
  const r=ordenar(t.durations);let min=0,km=0;const tramos=[];
  for(let i=1;i<r.length;i++){const d=t.durations[r[i-1]][r[i]],m=t.distances[r[i-1]][r[i]];min+=d;km+=m;tramos.push({id:String(pts[r[i]-1].id),min:Math.round(d/60),km:Math.round(m/100)/10});}
  return [200,{fuente:'calles',orden:r.slice(1).map(i=>String(pts[i-1].id)),km:Math.round(km/100)/10,min:Math.round(min/60),tramos}];
}

// Camino por calles entre dos lugares, para dibujarlo en el mapa. No se guarda nada.
async function camino(b){
  const ok=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
  if(!ok(b.desde)||!ok(b.hasta)) return [400,{error:'Datos de camino inválidos'}];
  const c=[b.desde,b.hasta].map(p=>p.lng.toFixed(6)+','+p.lat.toFixed(6)).join(';');
  let r;try{r=await osrmGet('/route/v1/driving/'+c+'?overview=full&geometries=geojson');}catch(e){return [503,{error:'El mapa de calles no está disponible'}];}
  // fuera de la zona cargada OSRM igual contesta, pegado a la calle más cercana que tenga: eso no es un camino
  if(!r.waypoints||r.waypoints.some(w=>w.distance>400)) return [422,{error:'Fuera de la zona del mapa'}];
  const x=r.routes&&r.routes[0];if(!x||x.geometry.coordinates.length<2) return [422,{error:'No hay camino por calles'}];
  return [200,{km:Math.round(x.distance/10)/100,min:Math.max(1,Math.round(x.duration/60)),puntos:x.geometry.coordinates.map(p=>[+p[1].toFixed(5),+p[0].toFixed(5)])}];
}

const pagos=require('./pagos')({db,ult,todos,run,cuentaDe,volver:process.env.MP_VOLVER||'https://app.logimap.app/app/?pago=1'});
const rutas={
  ...pagos.rutas,
  'POST /api/auth/google':async(req,b)=>{const accessToken=String(b.accessToken||'');if(!accessToken)return [401,{error:'Token de Google inválido'}];let p;try{if(!await tokenEsDeLogiMap(accessToken))return [401,{error:'Token de Google inválido'}];const r=await fetch(process.env.GOOGLE_USERINFO_URL||'https://www.googleapis.com/oauth2/v3/userinfo',{headers:{Authorization:'Bearer '+accessToken}});if(!r.ok)return [401,{error:'Token de Google inválido'}];p=await r.json();}catch(e){return [401,{error:'Token de Google inválido'}];}if(!p.email||p.email_verified===false)return [401,{error:'Token de Google inválido'}];const email=String(p.email).toLowerCase();let c=ult('SELECT * FROM cuentas WHERE email=?',email),prueba=false;if(!c){prueba=DIAS_PRUEBA>0&&run('INSERT OR IGNORE INTO pruebas(huella,ts) VALUES(?,?)',huellaCorreo(email),Date.now()).changes>0;const nombre=txt(p.name,80).trim()||email.split('@')[0],r=run('INSERT INTO cuentas(email,pass_hash,nombre,plan,plan_hasta,creado) VALUES(?,?,?,?,?,?)',email,'google:'+tok(),nombre,prueba?'pro':'gratis',prueba?Date.now()+DIAS_PRUEBA*86400000:null,Date.now());c=ult('SELECT * FROM cuentas WHERE id=?',Number(r.lastInsertRowid));}else if(!c.pass_hash.startsWith('google:'))run('DELETE FROM sesiones WHERE cuenta_id=?',c.id);/* cuenta creada con contraseña y sin verificar el correo: se cierran esas sesiones */run('UPDATE cuentas SET ultimo_login=? WHERE id=?',Date.now(),c.id);const token=tok();run('INSERT INTO sesiones(token,cuenta_id,expira) VALUES(?,?,?)',token,c.id,Date.now()+30*86400000);const plan=planEfectivo(c),vencido=Boolean(c.plan!=='gratis'&&c.plan_hasta&&c.plan_hasta<Date.now());return [200,{token,prueba,cuenta:{id:c.id,email:c.email,nombre:c.nombre,plan,plan_hasta:c.plan_hasta||null,dias_restantes:diasRestantes(c.plan_hasta),vencido,limites:limitesPlan(plan)}}];},
  'POST /api/auth/registro':async(req,b)=>{const email=txt(b.email,120).trim().toLowerCase(),pass=String(b.password||''),nombre=txt(b.nombre,80).trim(),nombreEquipo=txt(b.nombreEquipo,60).trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||pass.length<8)return [400,{error:'Email o contraseña inválidos (mínimo 8 caracteres)'}];if(ult('SELECT id FROM cuentas WHERE email=?',email))return [409,{error:'Ya existe una cuenta con ese email'}];let eq=null,plan='gratis',plan_hasta=null,equipo_id=null;if(nombreEquipo.length>=2){let codigo=cod();while(ult('SELECT 1 FROM equipos WHERE codigo=?',codigo))codigo=cod();const admin_token=tok(),r=run('INSERT INTO equipos(nombre,codigo,admin_token,creado,plan,max_miembros) VALUES(?,?,?,?,?,?)',nombreEquipo,codigo,admin_token,Date.now(),'equipos',5);eq={id:Number(r.lastInsertRowid),nombre:nombreEquipo,codigo,admin_token};equipo_id=eq.id;plan='equipos';plan_hasta=Date.now()+14*86400000;}const r=run('INSERT INTO cuentas(email,pass_hash,nombre,plan,plan_hasta,equipo_id,creado) VALUES(?,?,?,?,?,?,?)',email,hashPass(pass),nombre||email.split('@')[0],plan,plan_hasta,equipo_id,Date.now()),id=Number(r.lastInsertRowid),token=tok();run('INSERT INTO sesiones(token,cuenta_id,expira) VALUES(?,?,?)',token,id,Date.now()+30*86400000);return [200,{token,adminToken:eq?eq.admin_token:null,cuenta:{id,email,nombre:nombre||email.split('@')[0],plan,plan_hasta},equipo:eq?{id:eq.id,nombre:eq.nombre,codigo:eq.codigo}:null}];},
  'POST /api/auth/login':async(req,b)=>{const email=txt(b.email,120).trim().toLowerCase(),pass=String(b.password||''),c=ult('SELECT * FROM cuentas WHERE email=?',email);if(!c||!checkPass(pass,c.pass_hash))return [401,{error:'Email o contraseña incorrectos'}];run('UPDATE cuentas SET ultimo_login=? WHERE id=?',Date.now(),c.id);const token=tok();run('INSERT INTO sesiones(token,cuenta_id,expira) VALUES(?,?,?)',token,c.id,Date.now()+30*86400000);const eq=c.equipo_id?ult('SELECT * FROM equipos WHERE id=?',c.equipo_id):null;return [200,{token,adminToken:eq?eq.admin_token:null,cuenta:{id:c.id,email:c.email,nombre:c.nombre,plan:c.plan,plan_hasta:c.plan_hasta},equipo:eq?{id:eq.id,nombre:eq.nombre,codigo:eq.codigo}:null}];},
  'GET /api/auth/yo':async(req)=>{const c=cuentaDe(req);if(!c)return [401,{error:'Sesión inválida'}];const eq=c.equipo_id?ult('SELECT * FROM equipos WHERE id=?',c.equipo_id):null,plan=planEfectivo(c);return [200,{cuenta:{id:c.id,email:c.email,nombre:c.nombre,plan,plan_hasta:c.plan_hasta,dias_restantes:diasRestantes(c.plan_hasta),vencido:Boolean(c.plan!=='gratis'&&c.plan_hasta&&c.plan_hasta<Date.now()),limites:limitesPlan(plan)},equipo:eq?{id:eq.id,nombre:eq.nombre,codigo:eq.codigo,adminToken:eq.admin_token,plan:eq.plan||'equipos',max_miembros:eq.max_miembros||20}:null}];},
  'POST /api/auth/vincular':async(req,b)=>{const c=cuentaDe(req);if(!c)return [401,{error:'Sesión inválida'}];const eq=ult('SELECT * FROM equipos WHERE admin_token=?',txt(b.adminToken,80).trim());if(!eq)return [404,{error:'Equipo no encontrado'}];run('UPDATE cuentas SET equipo_id=?,plan=? WHERE id=?',eq.id,eq.plan||'equipos',c.id);return [200,{ok:true,equipo:{id:eq.id,nombre:eq.nombre,codigo:eq.codigo,adminToken:eq.admin_token}}];},
  'POST /api/auth/logout':async(req)=>{const t=bearer(req);if(t)run('DELETE FROM sesiones WHERE token=?',t);return [200,{ok:true}];},
  // Eliminar la cuenta a pedido de su dueño. Si maneja un equipo se resuelve por soporte: hay datos de otras personas.
  // Planilla propia de una cuenta: el PDF se carga a mano en datos/planillas/<id de cuenta>.pdf y solo lo recibe su dueño.
  'GET /api/mi-planilla':async(req)=>{const c=cuentaDe(req);if(!c)return [401,{error:'Sesión inválida'}];let pdf=null;try{pdf=fs.readFileSync(archivoPlanilla(c.id)).toString('base64');}catch(e){if(e.code!=='ENOENT')throw e;}return [200,{email:c.email,pdf}];},
  'POST /api/auth/eliminar':async(req,b)=>{const c=cuentaDe(req);if(!c)return [401,{error:'Sesión inválida'}];if(b.confirmar!==true)return [400,{error:'Falta confirmar'}];if(c.equipo_id)return [409,{error:'Tu cuenta maneja un equipo. Escribinos a logimap.soporte@gmail.com y la eliminamos.'}];
    try{await pagos.cortar(c.id);}catch(e){console.error('pago:',e.message);return [502,{error:'No pudimos cancelar tu suscripción, así que no borramos la cuenta. Probá de nuevo en un rato.'}];}
    db.exec('BEGIN');try{pagos.soltar(c.id);run('UPDATE equipos SET cuenta_id=-1 WHERE cuenta_id=?',c.id);run('DELETE FROM sesiones WHERE cuenta_id=?',c.id);run('DELETE FROM recuperaciones WHERE cuenta_id=?',c.id);run('DELETE FROM cuentas WHERE id=?',c.id);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
    try{fs.rmSync(archivoPlanilla(c.id),{force:true});}catch(e){console.error('planilla:',e.message);}
    return [200,{ok:true}];},
  'POST /api/auth/cambiar-clave':async(req,b)=>{const c=cuentaDe(req);if(!c)return [401,{error:'Sesión inválida'}];const actual=String(b.actual||''),nueva=String(b.nueva||'');if(nueva.length<8)return [400,{error:'La contraseña debe tener al menos 8 caracteres'}];if(!checkPass(actual,c.pass_hash))return [401,{error:'Contraseña actual incorrecta'}];run('UPDATE cuentas SET pass_hash=? WHERE id=?',hashPass(nueva),c.id);return [200,{ok:true}];},
  'GET /api/plan':async(req)=>{const c0=cuentaDe(req);if(c0)await pagos.alDia(c0.id);const c=cuentaDe(req),a=admin(req),m=miembro(req);if(!c&&!a&&!m)return [401,{error:'Sin permiso'}];const plan=planPedido(req),planHasta=c?c.plan_hasta:null;return [200,{plan,plan_hasta:planHasta||null,dias_restantes:diasRestantes(planHasta),vencido:Boolean(c&&c.plan!=='gratis'&&c.plan_hasta&&c.plan_hasta<Date.now()),suscripto:Boolean(c&&pagos.suscripto(c.id)),limites:limitesPlan(plan)}];},
  'POST /api/admin/plan':async(req,b)=>{if(!esClaveStats(req))return [401,{error:'Sin permiso'}];const email=txt(b.email,120).trim().toLowerCase(),plan=['gratis','pro','equipos'].includes(b.plan)?b.plan:null;if(!email||!plan)return [400,{error:'Email o plan inválido'}];let c=ult('SELECT * FROM cuentas WHERE email=?',email);const dias=Number(b.dias)>0?Number(b.dias):(plan==='pro'?10:30),plan_hasta=plan==='gratis'?null:Date.now()+dias*86400000,maxM=Number(b.max_miembros)>0?Math.round(Number(b.max_miembros)):limitesPlan(plan).maxMiembros;if(!c){const r=run('INSERT INTO cuentas(email,pass_hash,nombre,plan,plan_hasta,creado) VALUES(?,?,?,?,?,?)',email,'google:'+tok(),email.split('@')[0],plan,plan_hasta,Date.now());c=ult('SELECT * FROM cuentas WHERE id=?',Number(r.lastInsertRowid));}else{run('UPDATE cuentas SET plan=?,plan_hasta=? WHERE id=?',plan,plan_hasta,c.id);if(c.equipo_id)run('UPDATE equipos SET plan=?,max_miembros=? WHERE id=?',plan,maxM,c.equipo_id);}return [200,{ok:true,email,plan,plan_hasta,max_miembros:maxM}];},
  'GET /api/salud':async()=>{let calles=false;try{await osrmGet('/nearest/v1/driving/-60.65,-32.95');calles=true;}catch(e){}return [200,{ok:true,hora:Date.now(),calles}];},
  'POST /api/camino':async(req,b)=>limiteEstricto(req,60,'camino')?[429,{error:'Demasiados pedidos. Esperá un minuto.'}]:camino(b||{}),
  'POST /api/optimizar':async(req,b)=>{if(!limitesPlan(planPedido(req)).calles)return [403,{error:'PLAN_PRO_REQUERIDO',mensaje:'La optimización por calles reales requiere Plan Pro.'}];return optimizar(b);},
  'POST /api/eventos/ticket':async(req)=>{
    const t=bearer(req);let e=t?ult('SELECT * FROM equipos WHERE admin_token=?',t):null;
    if(!e){const mm=t?ult('SELECT equipo_id FROM miembros WHERE token=?',t):null;if(mm)e=ult('SELECT * FROM equipos WHERE id=?',mm.equipo_id);}
    if(!e)return [401,{error:'Sin permiso'}];
    const ahora=Date.now();for(const [id,d] of ticketsEventos)if(d.expira<ahora)ticketsEventos.delete(id);
    const ticket=crypto.randomBytes(32).toString('hex');ticketsEventos.set(ticket,{equipo_id:e.id,expira:ahora+60000});return [200,{ticket}];
  },
  // contador anónimo: la app avisa que está en uso (código al azar + versión + sí/no de 5 funciones). No recibe nada personal.
  'POST /api/ping':async(req,b)=>{
    const i=txt(b.i,40);if(!/^[a-f0-9]{12,40}$/.test(i)) return [400,{error:'Dato inválido'}];
    const f=b.f||{},bit=x=>f[x]===true?1:0,d=hoy(),now=Date.now(),v=/^[\w.+ -]{1,40}$/.test(txt(b.v,40))?txt(b.v,40):'otra';
    const u=ult('SELECT dia FROM usos WHERE id=?',i);
    if(!u) run('INSERT INTO usos(id,primero,ultimo,dia,dias,version,app,pdf,equipo,dupla,google) VALUES(?,?,?,?,1,?,?,?,?,?,?)',i,now,now,d,v,bit('app'),bit('pdf'),bit('equipo'),bit('dupla'),bit('google'));
    else run('UPDATE usos SET ultimo=?,dias=dias+?,dia=?,version=?,app=?,pdf=?,equipo=?,dupla=?,google=? WHERE id=?',now,u.dia===d?0:1,d,v,bit('app'),bit('pdf'),bit('equipo'),bit('dupla'),bit('google'),i);
    return [200,{ok:true}];
  },
  'GET /api/estadisticas':async(req)=>{
    if(!esClaveStats(req)) return [401,{error:'Sin permiso'}];
    const dia=n=>new Date(Date.now()-3*3600*1000-n*86400000).toISOString().slice(0,10);
    const tot=ult('SELECT COUNT(*) n,SUM(app) app,SUM(pdf) pdf,SUM(equipo) equipo,SUM(dupla) dupla,SUM(google) google FROM usos');
    const act=n=>ult('SELECT COUNT(*) n FROM usos WHERE ultimo>=?',Date.now()-n*86400000).n;
    const nuevos=todos("SELECT strftime('%Y-%m-%d',(primero/1000)-10800,'unixepoch') d,COUNT(*) n FROM usos WHERE primero>=? GROUP BY d ORDER BY d",Date.now()-30*86400000);
    return [200,{total:tot.n,instalada:tot.app||0,conPdf:tot.pdf||0,conEquipo:tot.equipo||0,conDupla:tot.dupla||0,conGoogle:tot.google||0,
      hoy:act(1),semana:act(7),mes:act(30),nuevosHoy:ult('SELECT COUNT(*) n FROM usos WHERE primero>=?',Date.now()-86400000).n,
      versiones:todos('SELECT version v,COUNT(*) n FROM usos GROUP BY version ORDER BY n DESC LIMIT 8'),nuevosPorDia:nuevos}];
  },
  'POST /api/equipo/crear':async(req,b)=>{
    const nombre=txt(b.nombre,60).trim();if(nombre.length<2) return [400,{error:'Poné el nombre del equipo'}];
    let codigo=cod();while(ult('SELECT 1 FROM equipos WHERE codigo=?',codigo)) codigo=cod();
    const admin_token=tok();run('INSERT INTO equipos(nombre,codigo,admin_token,creado) VALUES(?,?,?,?)',nombre,codigo,admin_token,Date.now());
    return [200,{nombre,codigo,adminToken:admin_token}];
  },
  'POST /api/unirse':async(req,b)=>{
    const e=ult('SELECT * FROM equipos WHERE codigo=?',txt(b.codigo,10).toUpperCase().trim());if(!e) return [404,{error:'Ese código no existe'}];
    if(!EQUIPOS&&e.tipo!=='dupla') return [403,{error:'Los equipos van a estar disponibles próximamente'}];
    const otros=todos('SELECT * FROM miembros WHERE equipo_id=?',e.id);
    if(e.tipo==='dupla'&&otros.length>=2) return [409,{error:'Esa dupla ya tiene dos personas'}];
    if(e.tipo!=='dupla'&&e.max_miembros>0&&otros.length>=e.max_miembros)return [409,{error:'Este equipo alcanzó el límite de integrantes de su plan'}];
    const nombre=txt(b.nombre,60).trim()||'Sin nombre',fot=foto(b.foto),token=tok();
    const rol=e.tipo==='dupla'?(otros[0]&&otros[0].rol==='verificador'?'navegante':'verificador'):null;
    const r=run('INSERT INTO miembros(equipo_id,nombre,token,creado,visto,foto,rol) VALUES(?,?,?,?,?,?,?)',e.id,nombre,token,Date.now(),Date.now(),fot,rol);
    avisar(e.id,'miembro');
    const c=otros[0];
    return [200,{token,miembroId:Number(r.lastInsertRowid),nombre,equipo:e.nombre,tipo:e.tipo||'equipo',rol,companero:c?{nombre:c.nombre,foto:c.foto||'',rol:c.rol}:null}];
  },
  // ── Dupla: dos personas que comparten la misma jornada (uno navega, el otro baja a completar)
  'POST /api/dupla/crear':async(req,b)=>{
    const c=cuentaDe(req);if(!limitesPlan(c?planEfectivo(c):'gratis').dupla)return [403,{error:'PLAN_PRO_REQUERIDO',mensaje:'El Modo Dupla requiere Plan Pro.'}];
    const nombre=txt(b.nombre,60).trim()||'Sin nombre';let codigo=cod();while(ult('SELECT 1 FROM equipos WHERE codigo=?',codigo)) codigo=cod();
    const r=run('INSERT INTO equipos(nombre,codigo,admin_token,creado,tipo,cuenta_id) VALUES(?,?,?,?,?,?)','Dupla de '+nombre,codigo,tok(),Date.now(),'dupla',c.id);
    const rol=b.rol==='verificador'?'verificador':'navegante',token=tok();
    const m=run('INSERT INTO miembros(equipo_id,nombre,token,creado,visto,foto,rol) VALUES(?,?,?,?,?,?,?)',Number(r.lastInsertRowid),nombre,token,Date.now(),Date.now(),foto(b.foto),rol);
    return [200,{token,miembroId:Number(m.lastInsertRowid),codigo,rol,equipo:'Dupla de '+nombre,tipo:'dupla'}];
  },
  'GET /api/dupla':async(req)=>{
    const m=miembro(req);if(!m) return [401,{error:'Sesión inválida'}];
    const e=ult('SELECT * FROM equipos WHERE id=?',m.equipo_id),c=ult('SELECT nombre,foto,rol,visto FROM miembros WHERE equipo_id=? AND id<>?',m.equipo_id,m.id);
    const j=ult('SELECT json,version FROM jornadas WHERE equipo_id=?',m.equipo_id);
    return [200,{codigo:e.codigo,yo:{rol:m.rol},companero:c||null,version:j?j.version:0,estado:j?JSON.parse(j.json):{}}];
  },
  'POST /api/dupla/rol':async(req,b)=>{
    const m=miembro(req);if(!m) return [401,{error:'Sesión inválida'}];
    const eq=ult('SELECT tipo FROM equipos WHERE id=?',m.equipo_id);if(!eq||eq.tipo!=='dupla') return [403,{error:'Solo disponible en modo dupla'}];
    const rol=b.rol==='verificador'?'verificador':'navegante',otro=rol==='navegante'?'verificador':'navegante';
    run('UPDATE miembros SET rol=? WHERE id=?',rol,m.id);run('UPDATE miembros SET rol=? WHERE equipo_id=? AND id<>?',otro,m.equipo_id,m.id);
    avisar(m.equipo_id,'rol');return [200,{ok:true,rol}];
  },
  'POST /api/dupla/estado':async(req,b)=>{
    const m=miembro(req);if(!m) return [401,{error:'Sesión inválida'}];
    const eq=ult('SELECT tipo FROM equipos WHERE id=?',m.equipo_id);if(!eq||eq.tipo!=='dupla') return [403,{error:'Solo disponible en modo dupla'}];
    const j=ult('SELECT json,version FROM jornadas WHERE equipo_id=?',m.equipo_id),est=j?JSON.parse(j.json):{},v=(j?j.version:0)+1;
    const lista=(a,n)=>Array.isArray(a)?a.slice(0,n):null;
    if(b.puntos){const l=lista(b.puntos,500);if(l) est.puntos=l.map(p=>({id:txt(p.id,60),nombre:txt(p.nombre),dir:txt(p.dir),localidad:txt(p.localidad,80),tipo:txt(p.tipo,60),lat:Number.isFinite(+p.lat)&&p.lat!=null?+p.lat:null,lng:Number.isFinite(+p.lng)&&p.lng!=null?+p.lng:null}));}
    if(b.sel){const l=lista(b.sel,500);if(l) est.sel=l.map(x=>txt(x,60));}
    if(b.orden){const l=lista(b.orden,500);if(l) est.orden=l.map(x=>txt(x,60));}
    if('actual' in b) est.actual=b.actual?{id:txt(b.actual,60),ts:Date.now()}:null;
    if(b.visita&&b.visita.id&&!['__proto__','constructor','prototype'].includes(String(b.visita.id))){est.visitas=est.visitas||{};const ids=Object.keys(est.visitas);if(ids.length>=800) ids.sort((x,y)=>(est.visitas[x].ts||0)-(est.visitas[y].ts||0)).slice(0,ids.length-799).forEach(x=>delete est.visitas[x]);est.visitas[txt(b.visita.id,60)]={estado:b.visita.estado==='cerrado'?'cerrado':'ok',ts:Date.now(),por:m.nombre,irr:!!b.visita.irr,nombre:txt(b.visita.nombre)};}
    if(b.quitarVisita) {if(est.visitas) delete est.visitas[txt(b.quitarVisita,60)];}
    if(b.reiniciar){est.visitas={};est.actual=null;}
    run('INSERT INTO jornadas(equipo_id,json,version,ts) VALUES(?,?,?,?) ON CONFLICT(equipo_id) DO UPDATE SET json=excluded.json,version=excluded.version,ts=excluded.ts',m.equipo_id,JSON.stringify(est),v,Date.now());
    avisar(m.equipo_id,'estado');return [200,{ok:true,version:v}];
  },
  'POST /api/dupla/salir':async(req)=>{
    const m=miembro(req);if(!m) return [401,{error:'Sesión inválida'}];
    // solo una dupla se disuelve sola; en un equipo del jefe se sale desde el equipo y nunca se borra su llave
    const e=ult('SELECT tipo FROM equipos WHERE id=?',m.equipo_id);if(!e||e.tipo!=='dupla') return [400,{error:'No estás en una dupla'}];
    run('DELETE FROM miembros WHERE id=?',m.id);avisar(m.equipo_id,'miembro');
    if(!ult('SELECT 1 FROM miembros WHERE equipo_id=?',m.equipo_id)){run('DELETE FROM jornadas WHERE equipo_id=?',m.equipo_id);run('DELETE FROM equipos WHERE id=?',m.equipo_id);}
    return [200,{ok:true}];
  },
  'POST /api/equipo/plantilla':async(req,b)=>{
    const e=admin(req);if(!e)return [401,{error:'Sin permiso'}];
    if(b.borrar){run('UPDATE equipos SET plantilla_json=NULL WHERE id=?',e.id);avisar(e.id,'plantilla');return [200,{ok:true,plantillaMeta:null}];}
    const nombre=txt(b.nombre,120).trim()||'Plantilla del equipo',b64=typeof b.b64==='string'?b.b64.trim():'';
    if(!(b64.length>20&&b64.length<=3.5e6&&/^[A-Za-z0-9+/=]+$/.test(b64)))return [400,{error:'Plantilla inválida o supera el límite'}];
    const plantilla={nombre,b64,campos:Array.isArray(b.campos)?b.campos:null,firma:b.firma||null,updatedAt:Date.now()},jsonStr=JSON.stringify(plantilla);
    run('UPDATE equipos SET plantilla_json=? WHERE id=?',jsonStr,e.id);avisar(e.id,'plantilla');return [200,{ok:true,plantillaMeta:metaPlantilla(jsonStr)}];
  },
  'GET /api/equipo/plantilla':async(req)=>{
    const m=miembro(req),eq=admin(req)||(m?ult('SELECT * FROM equipos WHERE id=?',m.equipo_id):null);if(!eq)return [401,{error:'Sin permiso'}];
    return [200,{plantilla:eq.plantilla_json?JSON.parse(eq.plantilla_json):null}];
  },
  'GET /api/mi-ruta':async(req)=>{
    const m=miembro(req);if(!m) return [401,{error:'Sesión inválida'}];
    const e=ult('SELECT nombre,plantilla_json FROM equipos WHERE id=?',m.equipo_id),f=hoy();
    const a=ult('SELECT puntos FROM asignaciones WHERE miembro_id=? AND fecha=?',m.id,f);
    return [200,{equipo:e.nombre,nombre:m.nombre,fecha:f,puntos:a?JSON.parse(a.puntos):[],plantillaMeta:metaPlantilla(e.plantilla_json),envLabel:ENV_LABEL}];
  },
  'POST /api/visita':async(req,b)=>{
    const m=miembro(req);if(!m) return [401,{error:'Sesión inválida'}];
    const f=hoy(),n=x=>Number.isFinite(+x)&&x!==''&&x!=null?+x:null,pid=txt(b.punto_id,60),con=txt(b.dupla_con,80)||null;
    // si quien informa trabaja en dupla, la visita cuenta para quien tiene el punto asignado (puede informarla cualquiera de los dos celulares, se guarda una sola vez)
    let dueno=m.id;
    if(con){
      const as=todos('SELECT m2.id,a.puntos FROM miembros m2 JOIN asignaciones a ON a.miembro_id=m2.id WHERE m2.equipo_id=? AND a.fecha=?',m.equipo_id,f);
      const d=as.find(x=>{try{return JSON.parse(x.puntos).some(p=>String(p.id)===pid);}catch(e){return false;}});
      // solo si los dos celulares declararon la dupla entre sí (cada uno avisa con quién está por
      // /api/miembro-dupla); si no, la visita queda a nombre de quien la informa
      if(d&&d.id!==m.id){const o=ult('SELECT nombre,dupla FROM miembros WHERE id=?',d.id);if(o&&o.nombre===con&&o.dupla===m.nombre) dueno=d.id;}
      run('UPDATE miembros SET dupla=? WHERE id=?',con,m.id);
    }
    const obs=txt(b.obs,1000),irregs=Array.isArray(b.irregs)?JSON.stringify(b.irregs.slice(0,30).map(x=>txt(x,120)).filter(Boolean)):'';
    run(`INSERT INTO visitas(equipo_id,miembro_id,punto_id,nombre,localidad,estado,ts,fecha,lat,lng,dist,dur,irr,dupla_con,obs,irregs) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(miembro_id,punto_id,fecha) DO UPDATE SET estado=excluded.estado,ts=excluded.ts,lat=excluded.lat,lng=excluded.lng,dist=excluded.dist,dur=excluded.dur,irr=excluded.irr,dupla_con=excluded.dupla_con,obs=excluded.obs,irregs=excluded.irregs`,
      m.equipo_id,dueno,pid,txt(b.nombre),txt(b.localidad,80),b.estado==='cerrado'?'cerrado':'ok',n(b.ts)||Date.now(),f,n(b.lat),n(b.lng),n(b.dist),n(b.dur),b.irr?1:0,con,obs,irregs);
    avisar(m.equipo_id,'visita');return [200,{ok:true}];
  },
  // el celular avisa con quién está en dupla (vacío = ya no está en dupla)
  'POST /api/miembro-dupla':async(req,b)=>{
    const m=miembro(req);if(!m) return [401,{error:'Sesión inválida'}];
    run('UPDATE miembros SET dupla=? WHERE id=?',txt(b.con,80)||null,m.id);
    avisar(m.equipo_id,'miembro');return [200,{ok:true}];
  },
  'POST /api/miembro-perfil':async(req,b)=>{ // nombre y foto actuales del perfil
    const m=miembro(req);if(!m) return [401,{error:'Sesión inválida'}];
    const nombre=txt(b.nombre,60).trim();
    run('UPDATE miembros SET nombre=COALESCE(NULLIF(?,\'\'),nombre),foto=? WHERE id=?',nombre,foto(b.foto),m.id);
    avisar(m.equipo_id,'miembro');return [200,{ok:true}];
  },
  'POST /api/posicion':async(req,b)=>{
    const m=miembro(req);if(!m) return [401,{error:'Sesión inválida'}];
    if(b.off){run('DELETE FROM posiciones WHERE miembro_id=?',m.id);avisar(m.equipo_id,'posicion');return [200,{ok:true}];}
    if(!Number.isFinite(+b.lat)||!Number.isFinite(+b.lng)) return [400,{error:'Falta la posición'}];
    run('INSERT INTO posiciones(miembro_id,lat,lng,prec,ts) VALUES(?,?,?,?,?) ON CONFLICT(miembro_id) DO UPDATE SET lat=excluded.lat,lng=excluded.lng,prec=excluded.prec,ts=excluded.ts',m.id,+b.lat,+b.lng,Math.round(+b.prec||0),Date.now());
    const f=hoy(),u=ult('SELECT lat,lng FROM trazas WHERE miembro_id=? AND fecha=? ORDER BY id DESC LIMIT 1',m.id,f);
    const mov=!u||Math.hypot((+b.lat-u.lat)*111000,(+b.lng-u.lng)*111000*Math.cos(+b.lat*Math.PI/180))>25; // solo si se movió más de 25 m
    if(mov) run('INSERT INTO trazas(miembro_id,fecha,lat,lng,ts) VALUES(?,?,?,?,?)',m.id,f,+b.lat,+b.lng,Date.now());
    avisar(m.equipo_id,'posicion');return [200,{ok:true}];
  },
  'GET /api/panel':async(req,b,url)=>{
    const e=admin(req);if(!e) return [401,{error:'Sin permiso'}];
    const f=url.searchParams.get('fecha')||hoy();
    const ms=todos('SELECT * FROM miembros WHERE equipo_id=? ORDER BY nombre',e.id).map(m=>{
      const a=ult('SELECT puntos FROM asignaciones WHERE miembro_id=? AND fecha=?',m.id,f),pts=a?JSON.parse(a.puntos):[];
      const v=todos('SELECT * FROM visitas WHERE miembro_id=? AND fecha=?',m.id,f);
      const pos=ult('SELECT lat,lng,prec,ts FROM posiciones WHERE miembro_id=? AND ts>?',m.id,Date.now()-15*60000)||null;
      const traza=todos('SELECT lat,lng,ts FROM trazas WHERE miembro_id=? AND fecha=? ORDER BY id LIMIT 1500',m.id,f).map(x=>[x.lat,x.lng,x.ts]);
      return {id:m.id,nombre:m.nombre,foto:m.foto||'',dupla:m.dupla||null,visto:m.visto,pos,traza,asignados:pts.length,hechos:v.filter(x=>x.estado==='ok').length,cerrados:v.filter(x=>x.estado==='cerrado').length,pendientes:pts.filter(p=>!v.some(x=>x.punto_id===String(p.id))).length,puntos:pts};
    });
    const visitas=todos('SELECT v.*,m.nombre AS miembro FROM visitas v JOIN miembros m ON m.id=v.miembro_id WHERE v.equipo_id=? AND v.fecha=? ORDER BY v.ts DESC LIMIT 500',e.id,f);
    for(const v of visitas){try{v.irregs=v.irregs?JSON.parse(v.irregs):[];if(!Array.isArray(v.irregs))v.irregs=[];}catch(err){v.irregs=[];}v.obs=v.obs||'';}
    return [200,{equipo:e.nombre,codigo:e.codigo,fecha:f,miembros:ms,visitas,envLabel:ENV_LABEL,plantillaMeta:metaPlantilla(e.plantilla_json),plan:e.plan||'equipos',maxMiembros:e.max_miembros||20}];
  },
  'POST /api/asignar':async(req,b)=>{
    const e=admin(req);if(!e) return [401,{error:'Sin permiso'}];
    const f=txt(b.fecha,10)||hoy(),lista=Array.isArray(b.reparto)?b.reparto:[{miembro_id:b.miembro_id,puntos:b.puntos}];
    let n=0;
    for(const r of lista){
      const m=ult('SELECT id FROM miembros WHERE id=? AND equipo_id=?',+r.miembro_id,e.id);if(!m) continue;
      const pts=(Array.isArray(r.puntos)?r.puntos:[]).slice(0,500).map(p=>({id:txt(p.id,60),nombre:txt(p.nombre),dir:txt(p.dir),localidad:txt(p.localidad,80),tipo:txt(p.tipo,60),lat:Number.isFinite(+p.lat)&&p.lat!==''&&p.lat!=null?+p.lat:null,lng:Number.isFinite(+p.lng)&&p.lng!==''&&p.lng!=null?+p.lng:null})).filter(p=>p.id&&p.dir);
      run('INSERT INTO asignaciones(miembro_id,fecha,puntos,creado) VALUES(?,?,?,?) ON CONFLICT(miembro_id,fecha) DO UPDATE SET puntos=excluded.puntos,creado=excluded.creado',m.id,f,JSON.stringify(pts),Date.now());n+=pts.length;
    }
    avisar(e.id,'ruta');return [200,{ok:true,asignados:n}];
  },
};

// Lo único del repositorio que se puede bajar: lo que usa la app. Lo demás (pruebas, servidor, herramientas) no existe para afuera.
const PUBLICO=/^(?:index\.html|sw\.js|manifest\.webmanifest|privacidad\.html|terminos\.html|eliminar-cuenta\.html|(?:css|js|lib|icons|fonts)\/(?!.*(?:^|\/)\.)[\w./@ -]+)$/;
// De dónde puede cargar y a dónde puede mandar datos la app. Si alguien lograra colar código, no tendría a dónde enviar nada.
const CSP=[
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://accounts.google.com https://apis.google.com https://cdn.jsdelivr.net",
  "worker-src 'self' blob:","style-src 'self' 'unsafe-inline' https://accounts.google.com","font-src 'self' data:",
  "img-src 'self' data: blob: https://*.googleusercontent.com https://tile.openstreetmap.org",
  "connect-src 'self' data: blob: https://app.logimap.app https://accounts.google.com https://oauth2.googleapis.com https://www.googleapis.com https://content.googleapis.com https://apis.google.com https://apis.datos.gob.ar https://ws.rosario.gob.ar https://nominatim.openstreetmap.org https://tile.openstreetmap.org https://cdn.jsdelivr.net",
  "frame-src 'self' blob: https://accounts.google.com https://content.googleapis.com https://apis.google.com",
  "object-src 'none'","base-uri 'none'","form-action 'self'","frame-ancestors 'self'"].join('; ');
const PERMISOS='geolocation=(self), camera=(self), microphone=(self), payment=(), usb=(), serial=(), bluetooth=(), midi=()';
// La página de LogiMap (carpeta web/): se ve en logimap.app y también en app.logimap.app/web/
const WEB_PUBLICO=/^(?:index\.html|web\.css|web\.js|vehiculos\.js|robots\.txt|sitemap\.xml|img\/(?:dia\/|dia-m\/)?[\w-]+\.(?:webp|svg|png|jpg)|img\/vehiculos\/[a-z]+\.json)$/;
const WEB_MIME={...MIME,'.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8'};
const WEB_CSP="default-src 'none'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; style-src-attr 'unsafe-inline'; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
function paginaWeb(rel,req,res){
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);return res.end();}
  const f=path.join(APP_DIR,'web',rel||'index.html'),ext=path.extname(f).toLowerCase();
  if(!WEB_PUBLICO.test(rel||'index.html')||!fs.existsSync(f)){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});return res.end('No existe');}
  res.writeHead(200,{'Content-Type':WEB_MIME[ext],'Cache-Control':rel.startsWith('img/')?'public, max-age=604800':'no-cache',...(ext==='.html'?{'Content-Security-Policy':WEB_CSP}:{})});
  if(req.method==='HEAD') return res.end();
  const arch=fs.createReadStream(f);arch.on('error',e=>{console.error('web:',e.message);res.destroy();});res.on('close',()=>arch.destroy());return arch.pipe(res);
}
const servidor=http.createServer(async(req,res)=>{
  try{
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','SAMEORIGIN');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('Strict-Transport-Security','max-age=15552000');
    if(req.method==='OPTIONS'){res.writeHead(204,CORS);return res.end();}
    const url=new URL(req.url,'http://x');
    const casa=String(req.headers.host||'').toLowerCase().split(':')[0];
    if(APP_DIR&&(casa==='logimap.app'||casa==='www.logimap.app')){
      if(casa!=='logimap.app'){res.writeHead(301,{Location:'https://logimap.app'+(url.pathname==='/'?'/':url.pathname)});return res.end();}
      if(url.pathname==='/app'||url.pathname.startsWith('/app/')){res.writeHead(302,{Location:'https://app.logimap.app/app/'});return res.end();}
      return paginaWeb(url.pathname.slice(1),req,res);
    }
    if(APP_DIR&&url.pathname==='/web'){res.writeHead(302,{Location:'/web/'});return res.end();}
    if(APP_DIR&&url.pathname.startsWith('/web/')) return paginaWeb(url.pathname.slice(5),req,res);
    if(url.pathname==='/.well-known/assetlinks.json'){ // le confirma a Android que la app de Play y este sitio son del mismo dueño
      const f=path.join(APP_DIR||path.join(__dirname,'..'),'servidor','assetlinks.json');
      if(!fs.existsSync(f)){res.writeHead(404);return res.end('No existe');}
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-cache'});return res.end(fs.readFileSync(f));
    }
    if(url.pathname.startsWith('/mapa/')) return await mapaPropio(url.pathname,res); // el mapa propio (público, sin datos de nadie)
    if(url.pathname==='/app') {res.writeHead(302,{Location:'/app/'});return res.end();}
    if(url.pathname.startsWith('/app/')&&APP_DIR){ // la app (PWA) servida desde acá
      let rel;try{rel=decodeURIComponent(url.pathname.slice(5))||'index.html';}catch(e){res.writeHead(400);return res.end('Dirección inválida');}
      if(rel.endsWith('/')) rel+='index.html';
      const f=path.normalize(path.join(APP_DIR,rel));
      const ext=path.extname(f).toLowerCase();
      const pub=path.relative(APP_DIR,f).split(path.sep).join('/');
      if(!f.startsWith(APP_DIR+path.sep)||!PUBLICO.test(pub)||!MIME[ext]||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end('No existe');}
      res.writeHead(200,{'Content-Type':MIME[ext],'Cache-Control':'no-cache',...(ext==='.html'?{'Content-Security-Policy':CSP,'Permissions-Policy':PERMISOS}:{})});
      if(req.method==='HEAD') return res.end();
      const arch=fs.createReadStream(f);arch.on('error',e=>{console.error('archivo:',e.message);res.destroy();});res.on('close',()=>arch.destroy());return arch.pipe(res);
    }
    if(!url.pathname.startsWith('/api/')){ // el panel web
      const f=path.join(__dirname,url.pathname==='/'||url.pathname==='/panel'?(EQUIPOS?'panel.html':'proximamente.html'):url.pathname==='/estadisticas'?'estadisticas.html':'nada');
      if(fs.existsSync(f)){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(fs.readFileSync(f));}
      res.writeHead(404);return res.end('No existe');
    }
    if(url.pathname==='/api/eventos'){ // el panel se queda escuchando
      let e=null;const ticket=url.searchParams.get('ticket')||'';
      if(ticket){const dato=ticketsEventos.get(ticket);ticketsEventos.delete(ticket);if(dato&&dato.expira>=Date.now())e=ult('SELECT * FROM equipos WHERE id=?',dato.equipo_id);}
      else {const tk=url.searchParams.get('t')||'';e=ult('SELECT * FROM equipos WHERE admin_token=?',tk);
        if(!e){const mm=ult('SELECT equipo_id FROM miembros WHERE token=?',tk);if(mm)e=ult('SELECT * FROM equipos WHERE id=?',mm.equipo_id);}}
      if(!e) return json(res,401,{error:'Sin permiso'});
      res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache',Connection:'keep-alive','X-Accel-Buffering':'no',...CORS});try{res.write('retry: 4000\n\n');}catch(e){return;}
      if(!oyentes.has(e.id)) oyentes.set(e.id,new Set());const grupo=oyentes.get(e.id);grupo.add(res);
      res.on('error',()=>quitarOyente(grupo,res));if(grupo.size>12){const viejo=grupo.values().next().value;grupo.delete(viejo);viejo.end();} // cada celular usa una; las que quedaron colgadas se cierran
      req.on('close',()=>{const st=oyentes.get(e.id);if(st){st.delete(res);if(!st.size) oyentes.delete(e.id);}});return;
    }
    if(req.method==='POST'&&(url.pathname==='/api/auth/google'&&limiteEstricto(req,40,'google')||url.pathname==='/api/ping'&&limiteEstricto(req,40,'ping'))||url.pathname==='/api/estadisticas'&&limiteEstricto(req,30,'clave')||url.pathname==='/api/admin/plan'&&limiteEstricto(req,30,'clave')) return json(res,429,{error:'Demasiados pedidos seguidos, esperá un minuto'});
    if(req.method==='POST'&&(['/api/equipo/crear','/api/dupla/crear','/api/unirse','/api/auth/registro','/api/auth/login','/api/auth/cambiar-clave','/api/pago/crear','/api/pago/cancelar'].includes(url.pathname)||url.pathname==='/api/optimizar')){
      const esOpt=url.pathname==='/api/optimizar';
      if(limiteEstricto(req,esOpt?40:20,esOpt?'opt':'auth'))return json(res,429,{error:'Demasiados pedidos seguidos, esperá un minuto'});
    }
    if(abuso(req)) return json(res,429,{error:'Demasiados pedidos, esperá un momento'});
    if(!EQUIPOS&&SOLO_EQUIPOS.has(url.pathname)) return json(res,403,{error:'Los equipos van a estar disponibles próximamente'});
    let m=url.pathname.match(/^\/api\/miembro\/(\d+)$/);
    if(m&&req.method==='DELETE'){const e=admin(req);if(!e) return json(res,401,{error:'Sin permiso'});run('DELETE FROM miembros WHERE id=? AND equipo_id=?',+m[1],e.id);return json(res,200,{ok:true});}
    const h=rutas[req.method+' '+url.pathname];if(!h) return json(res,404,{error:'No existe'});
    const body=req.method==='POST'?await leer(req,url.pathname):{};
    const [code,obj]=await h(req,body,url);if(code===401&&bearer(req)) sumar(fallos,ipConfiable(req));json(res,code,obj);
  }catch(e){
    if(!e.codigo) console.error(e);
    if(res.headersSent||res.destroyed){res.destroy();return;}
    if(e.codigo===413) res.setHeader('Connection','close');
    json(res,e.codigo||500,{error:e.codigo?e.message:'Error del servidor'});
  }
});
servidor.requestTimeout=60000;servidor.headersTimeout=20000;servidor.maxHeadersCount=60; // quien manda el pedido gota a gota no ocupa lugar
servidor.listen(PORT,()=>console.log('Verific servidor en el puerto '+PORT));
const purgarTrazas=()=>{run('DELETE FROM trazas WHERE ts<?',Date.now()-30*86400000);};
const purgarSesiones=()=>{const t=Date.now();run('DELETE FROM sesiones WHERE expira<?',t);run('DELETE FROM recuperaciones WHERE expira<?',t);};
purgarTrazas();setInterval(purgarTrazas,86400000);purgarSesiones();setInterval(purgarSesiones,3600000);
// Copia diaria de la base en datos/respaldos (quedan las últimas 14). Protege de errores y borrados; no de un disco roto.
const respaldar=()=>{
  try{
    const dir=path.join(path.dirname(DB),'respaldos'),f=path.join(dir,'verific-'+hoy()+'.db');
    fs.mkdirSync(dir,{recursive:true});
    if(!fs.existsSync(f)){const tmp=f+'.tmp';fs.rmSync(tmp,{force:true});db.prepare('VACUUM INTO ?').run(tmp);fs.renameSync(tmp,f);}
    fs.readdirSync(dir).filter(x=>/^verific-\d{4}-\d\d-\d\d\.db$/.test(x)).sort().slice(0,-14).forEach(x=>fs.rmSync(path.join(dir,x)));
  }catch(e){console.error('respaldo:',e);}
};
respaldar();setInterval(respaldar,3600000);
