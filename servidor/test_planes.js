const fs=require('fs'),os=require('os'),path=require('path'),http=require('http'),{spawn}=require('child_process'),assert=require('assert/strict'),{DatabaseSync}=require('node:sqlite');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'planes-')),db=path.join(temp,'test.db');let current={email:'gratis@example.com',name:'Gratis',email_verified:true};
const mock=http.createServer((req,res)=>{res.setHeader('content-type','application/json');if(req.url==='/tokeninfo'){let b='';req.on('data',c=>b+=c);req.on('end',()=>res.end(JSON.stringify({aud:b.includes('ajeno')?'otra-app':'cliente-test'})));return;}if(req.headers.authorization!=='Bearer good'){res.statusCode=401;return res.end('{}');}res.end(JSON.stringify(current));});
(async()=>{await new Promise(r=>mock.listen(0,'127.0.0.1',r));const mp=mock.address().port,port=mp+1,key='clave-test';const child=spawn(process.execPath,['servidor/server.js'],{cwd:process.cwd(),env:{...process.env,PORT:String(port),DB:db,GOOGLE_USERINFO_URL:`http://127.0.0.1:${mp}/userinfo`,GOOGLE_TOKENINFO_URL:`http://127.0.0.1:${mp}/tokeninfo`,GOOGLE_CLIENT_IDS:'cliente-test',ESTADISTICAS_CLAVE:key,OSRM_URL:'http://127.0.0.1:1'}});const base=`http://127.0.0.1:${port}`;try{let ready=false;for(let i=0;i<80;i++){try{await fetch(base+'/api/salud');ready=true;break;}catch{}await new Promise(r=>setTimeout(r,100));}assert(ready,'server started');
const call=async(url,body={},token)=>{const r=await fetch(base+url,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});return {status:r.status,data:await r.json()};};
let login=await call('/api/auth/google',{accessToken:'good'});assert.equal(login.status,200);assert.equal(login.data.cuenta.plan,'pro');assert.equal(login.data.prueba,true);assert.equal(login.data.cuenta.dias_restantes,30);let token=login.data.token;
// prueba de Pro: al volver a entrar no se renueva, y al vencer queda en Gratis
const hasta0=login.data.cuenta.plan_hasta;login=await call('/api/auth/google',{accessToken:'good'});assert.equal(login.data.prueba,false);assert.equal(login.data.cuenta.plan_hasta,hasta0);
{const s=new DatabaseSync(db);s.prepare('UPDATE cuentas SET plan_hasta=? WHERE email=?').run(Date.now()-1000,'gratis@example.com');s.close();}
login=await call('/api/auth/google',{accessToken:'good'});assert.equal(login.data.cuenta.plan,'gratis');assert.equal(login.data.cuenta.vencido,true);token=login.data.token;
assert.equal((await call('/api/optimizar',{inicio:{lat:1,lng:1},puntos:[{id:'a',lat:2,lng:2}]},token)).status,403);assert.equal((await call('/api/dupla/crear',{},token)).status,403);
const email='pro@example.com';assert.equal((await call('/api/admin/plan',{email,plan:'pro',dias:10},key)).status,200);current={email,name:'Pro',email_verified:true};login=await call('/api/auth/google',{accessToken:'good'});assert.equal(login.data.cuenta.plan,'pro');token=login.data.token;assert.notEqual((await call('/api/optimizar',{inicio:{lat:1,lng:1},puntos:[{id:'a',lat:2,lng:2}]},token)).status,403);assert.equal((await call('/api/dupla/crear',{},token)).status,200);
const sql=new DatabaseSync(db);sql.prepare('UPDATE cuentas SET plan_hasta=? WHERE email=?').run(Date.now()-1000,email);sql.close();login=await call('/api/auth/google',{accessToken:'good'});assert.equal(login.data.cuenta.plan,'gratis');assert.equal(login.data.cuenta.vencido,true);token=login.data.token;assert.equal((await call('/api/optimizar',{},token)).status,403);assert.equal((await call('/api/dupla/crear',{},token)).status,403);
// token de otra aplicación, equipos cerrados y dupla
assert.equal((await call('/api/auth/google',{accessToken:'ajeno'})).status,401);
for(const u of ['/api/equipo/crear','/api/auth/registro','/api/auth/login','/api/auth/vincular'])assert.equal((await call(u,{nombre:'Trampa',email:'x@example.com',password:'12345678',nombreEquipo:'Trampa'})).status,403,u);
assert((await (await fetch(base+'/')).text()).includes('próximamente'));
await call('/api/admin/plan',{email,plan:'pro',dias:10},key);
const dup=await call('/api/dupla/crear',{nombre:'A'},token);assert.equal(dup.status,200);
const comp=await call('/api/unirse',{codigo:dup.data.codigo,nombre:'B'});assert.equal(comp.status,200);assert.equal(comp.data.tipo,'dupla');
assert.equal((await call('/api/dupla/estado',{puntos:[{id:'1',dir:'x'}]},dup.data.token)).status,200);
assert.equal((await call('/api/dupla/crear',{},comp.data.token)).status,403); // el acompañante no hereda la función paga
// la dupla tiene calles mientras dure el Pro de quien la creó; las de antes (sin cuenta) siguen igual
{const s=new DatabaseSync(db),st=async()=>(await call('/api/optimizar',{},comp.data.token)).status,cu=s.prepare("SELECT c.id,c.plan_hasta FROM cuentas c JOIN equipos e ON e.cuenta_id=c.id WHERE e.codigo=?").get(dup.data.codigo);
assert.ok(cu);assert.notEqual(await st(),403);s.prepare('UPDATE cuentas SET plan_hasta=? WHERE id=?').run(Date.now()-1000,cu.id);assert.equal(await st(),403);
s.prepare('UPDATE equipos SET cuenta_id=NULL WHERE codigo=?').run(dup.data.codigo);assert.notEqual(await st(),403);s.prepare('UPDATE cuentas SET plan_hasta=? WHERE id=?').run(cu.plan_hasta,cu.id);s.close();}
// equipo creado antes del cierre: su token ya no da funciones pagas
const s2=new DatabaseSync(db);s2.prepare("INSERT INTO equipos(id,nombre,codigo,admin_token,creado) VALUES(999,'Viejo','VIEJO1','tokviejo',1)").run();s2.close();
assert.equal((await call('/api/optimizar',{},'tokviejo')).status,403);assert.equal((await call('/api/unirse',{codigo:'VIEJO1',nombre:'Z'})).status,403);
const resp=fs.readdirSync(path.join(temp,'respaldos')).filter(x=>x.endsWith('.db'));assert.equal(resp.length,1);
const s3=new DatabaseSync(path.join(temp,'respaldos',resp[0]),{readOnly:true});assert.equal(s3.prepare('PRAGMA integrity_check').get().integrity_check,'ok');s3.close();
// planilla propia: cada cuenta recibe solo la suya, y sin sesión no se ve
const mia=async t=>{const r=await fetch(base+'/api/mi-planilla',{headers:t?{authorization:'Bearer '+t}:{}});return {status:r.status,data:await r.json()};};
const s5=new DatabaseSync(db),idDe=e=>s5.prepare('SELECT id FROM cuentas WHERE email=?').get(e).id;
fs.mkdirSync(path.join(temp,'planillas'));fs.writeFileSync(path.join(temp,'planillas',idDe(email)+'.pdf'),'pdf-pro');
current={email,name:'Pro',email_verified:true};const tp=(await call('/api/auth/google',{accessToken:'good'})).data.token;
assert.equal(Buffer.from((await mia(tp)).data.pdf,'base64').toString(),'pdf-pro');assert.equal((await mia()).status,401);
// eliminar cuenta: pide sesión y confirmación, borra solo la propia y deja la sesión inválida
assert.equal((await call('/api/auth/eliminar',{confirmar:true})).status,401);
current={email:'borrar@example.com',name:'Borrar',email_verified:true};const bo=(await call('/api/auth/google',{accessToken:'good'})).data.token;
assert.equal((await mia(bo)).data.pdf,null);const fb=path.join(temp,'planillas',idDe('borrar@example.com')+'.pdf');s5.close();fs.writeFileSync(fb,'x');
assert.equal((await call('/api/auth/eliminar',{},bo)).status,400);assert.equal((await call('/api/auth/eliminar',{confirmar:true},bo)).status,200);
assert.equal((await call('/api/auth/eliminar',{confirmar:true},bo)).status,401);
assert(!fs.existsSync(fb));const s4=new DatabaseSync(db);assert.equal(s4.prepare("SELECT count(*) n FROM cuentas WHERE email='borrar@example.com'").get().n,0);assert.equal(s4.prepare('SELECT count(*) n FROM cuentas WHERE email=?').get(email).n,1);s4.close();
// borrar la cuenta y volver a entrar no regala otra prueba
const vuelve=await call('/api/auth/google',{accessToken:'good'});assert.equal(vuelve.data.cuenta.email,'borrar@example.com');assert.equal(vuelve.data.cuenta.plan,'gratis');assert.equal(vuelve.data.prueba,false);
const al=await fetch(base+'/.well-known/assetlinks.json');assert.equal(al.status,200);assert(Array.isArray(await al.json()));
console.log('OK planes Google, gating y vencimiento');
}finally{child.kill();await new Promise(r=>child.once('exit',r));await new Promise(r=>mock.close(r));try{fs.rmSync(temp,{recursive:true,force:true});}catch{}}})().catch(e=>{console.error(e);process.exitCode=1;});
