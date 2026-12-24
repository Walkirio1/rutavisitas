// Prueba del cobro con un Mercado Pago de mentira: node servidor/test_pagos.js
const fs=require('fs'),os=require('os'),path=require('path'),http=require('http'),{spawn}=require('child_process'),assert=require('assert/strict'),{DatabaseSync}=require('node:sqlite');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'pagos-')),DB=path.join(temp,'t.db'),DIA=86400000;
let yo='ana@example.com',n=0,caido=false;const subs={},cobros={},pedidos=[],devueltos=new Set() /* como el de verdad: la lista de cobros no se entera de la devolución */;
const mock=http.createServer((q,r)=>{let b='';q.on('data',c=>b+=c);q.on('end',()=>{
  const u=new URL(q.url,'http://x'),ok=(o,c=200)=>{r.writeHead(c,{'content-type':'application/json'});r.end(JSON.stringify(o));};
  if(u.pathname==='/tokeninfo') return ok({aud:'cli'});if(u.pathname==='/userinfo') return ok({email:yo,name:'X',email_verified:true});
  if(caido) return ok({message:'caido'},500);if(q.headers.authorization!=='Bearer TEST') return ok({},401);
  if(u.pathname==='/authorized_payments/search') {const l=cobros[u.searchParams.get('preapproval_id')]||[],d=+u.searchParams.get('offset')||0;return ok({paging:{total:l.length},results:l.slice(d,d+Math.min(15,+u.searchParams.get('limit')||12))});}
  if(u.pathname.startsWith('/v1/payments/')){const id=u.pathname.split('/')[3],x=Object.values(cobros).flat().find(c=>String(c.payment.id)===id);return x?ok({id,status:devueltos.has(id)?'refunded':x.payment.status}):ok({},404);}
  if(q.method==='POST'){const p=JSON.parse(b),id='s'+(++n);pedidos.push(p);subs[id]={id,...p};return ok({...subs[id],init_point:'https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id='+id},201);}
  const s=subs[u.pathname.split('/')[2]];if(!s) return ok({},404);if(q.method==='PUT') Object.assign(s,JSON.parse(b));ok(s);
});});
(async()=>{
  await new Promise(r=>mock.listen(0,'127.0.0.1',r));const mu='http://127.0.0.1:'+mock.address().port,hijos=[];
  const abrir=async(token,db)=>{const port=20000+require('crypto').randomInt(20000);const h=spawn(process.execPath,[path.join(__dirname,'server.js')],{env:{...process.env,PORT:String(port),DB:db,GOOGLE_USERINFO_URL:mu+'/userinfo',GOOGLE_TOKENINFO_URL:mu+'/tokeninfo',GOOGLE_CLIENT_IDS:'cli',MP_URL:mu,MP_TOKEN:token,MP_SEGUIDO:'1500',MP_REPASO:'700',NODE_NO_WARNINGS:'1'},stdio:['ignore','ignore','inherit']});hijos.push(h);h.on('exit',c=>{if(c) console.log('MAL el servidor se cayo',c);});
    const base='http://127.0.0.1:'+port;for(let i=0;i<60;i++){try{await fetch(base+'/api/precio');return base;}catch(e){await new Promise(r=>setTimeout(r,100));}}throw new Error('no abre');};
  try{
    const base=await abrir('TEST',DB),q=new DatabaseSync(DB);q.exec('PRAGMA busy_timeout=3000');
    const pedir=async(m,u,b,t)=>{const r=await fetch(base+u,{method:m,headers:{connection:'close','content-type':'application/json',...(t?{authorization:'Bearer '+t}:{})},body:b?JSON.stringify(b):undefined});return {st:r.status,...await r.json()};};
    const entrar=async e=>{yo=e;return (await pedir('POST','/api/auth/google',{accessToken:'x'})).token;};
    const viejo=()=>q.exec('UPDATE suscripciones SET revisado=0'),cta=e=>q.prepare('SELECT * FROM cuentas WHERE email=?').get(e);
    const cobrar=(s,id,estado='approved',monto=subs[s].auto_recurring.transaction_amount)=>(cobros[s]=cobros[s]||[]).push({preapproval_id:s,transaction_amount:monto,currency_id:'ARS',payment:{id,status:estado}});
    // precio
    let p=await pedir('GET','/api/precio');assert.deepEqual([p.activo,p.precio,p.normal],[true,9900,14900]);
    assert.equal((await pedir('POST','/api/pago/crear',{email:'a@b.com',precio:9900})).st,401);
    const t=await entrar('ana@example.com'),h0=cta('ana@example.com').plan_hasta;
    assert.equal((await pedir('POST','/api/pago/crear',{email:'nada',precio:9900},t)).st,400);
    assert.equal((await pedir('POST','/api/pago/crear',{email:'a@b.com',precio:1},t)).st,409);assert.equal(n,0);
    // arranca el pago: se manda el precio del servidor, y todavía no da nada
    let c=await pedir('POST','/api/pago/crear',{email:'MP@b.com',precio:9900},t);assert.equal(c.st,200);assert(c.link.includes('preapproval_id=s1'));
    assert.equal(pedidos[0].payer_email,'mp@b.com');assert.equal(pedidos[0].auto_recurring.transaction_amount,9900);assert.equal(pedidos[0].status,'pending');
    viejo();await pedir('GET','/api/plan',null,t);assert.equal(cta('ana@example.com').plan_hasta,h0);
    // intento abandonado: el segundo cancela al primero
    await pedir('POST','/api/pago/crear',{email:'mp@b.com',precio:9900},t);assert.equal(subs.s1.status,'cancelled');
    // autorizada sin cobro, cobro rechazado o por menos plata: no suma
    subs.s2.status='authorized';cobrar('s2',1,'rejected');cobrar('s2',2,'approved',10);viejo();await pedir('GET','/api/plan',null,t);assert.equal(cta('ana@example.com').plan_hasta,h0);
    // cobro aprobado: un mes sobre lo que quedaba, una sola vez aunque se pregunte muchas
    cobrar('s2',3);viejo();await Promise.all([1,2,3,4].map(()=>pedir('GET','/api/plan',null,t)));viejo();let pl=await pedir('GET','/api/plan',null,t);
    const h1=cta('ana@example.com').plan_hasta,d=(h1-h0)/DIA;assert(d>=31&&d<=34.01,'dias '+d);assert.equal(pl.suscripto,true);assert.equal(pl.plan,'pro');
    assert.equal((await pedir('POST','/api/pago/crear',{email:'mp@b.com',precio:9900},t)).st,409);
    // más de un año pagando: se leen todos los cobros, no solo la primera tanda
    cobros.s2.unshift(...Array.from({length:30},(_,i)=>({preapproval_id:'s2',transaction_amount:9900,currency_id:'ARS',payment:{id:500+i,status:'rejected'}})));
    // segundo mes y devolución
    cobrar('s2',4);viejo();await pedir('GET','/api/plan',null,t);const h2=cta('ana@example.com').plan_hasta;assert((h2-h1)/DIA>=28&&(h2-h1)/DIA<=31);
    devueltos.add('4');for(let i=0;i<2;i++){viejo();await pedir('GET','/api/plan',null,t);}assert.equal(cta('ana@example.com').plan_hasta,h1);
    // Mercado Pago caído: el plan sigue, y no se cancela de mentira
    caido=true;viejo();assert.equal((await pedir('GET','/api/plan',null,t)).plan,'pro');assert.equal((await pedir('POST','/api/pago/cancelar',{},t)).st,502);assert.equal((await pedir('POST','/api/auth/eliminar',{confirmar:true},t)).st,502);assert(cta('ana@example.com'));caido=false;
    // cancelar: corta el cobro y conserva lo pagado
    assert.equal((await pedir('POST','/api/pago/cancelar',{},t)).st,200);assert.equal(subs.s2.status,'cancelled');assert.equal(cta('ana@example.com').plan_hasta,h1);
    // devuelto después de cancelar, aunque el primer pago sea viejo: se descuenta solo, sin que abra la app, y una sola vez
    const pp=q.prepare("SELECT primer_pago p FROM suscripciones WHERE mp_id='s2'").get().p;q.exec("UPDATE suscripciones SET primer_pago=1 WHERE mp_id='s2'");devueltos.add('3');for(let i=0;i<40&&cta('ana@example.com').plan_hasta===h1;i++) await new Promise(r=>setTimeout(r,200));assert.equal(cta('ana@example.com').plan_hasta,h0);
    await new Promise(r=>setTimeout(r,900));assert.equal(cta('ana@example.com').plan_hasta,h0);q.prepare("UPDATE suscripciones SET primer_pago=? WHERE mp_id='s2'").run(pp);
    // Pro vencido y sin vencimiento
    const t2=await entrar('beto@example.com');q.prepare('UPDATE cuentas SET plan_hasta=? WHERE email=?').run(Date.now()-DIA,yo);await pedir('POST','/api/pago/crear',{email:'x@b.com',precio:9900},t2);subs.s3.status='authorized';cobrar('s3',9);viejo();
    assert.equal((await pedir('GET','/api/plan',null,t2)).plan,'pro');assert((cta(yo).plan_hasta-Date.now())/DIA>30);
    // vuelve antes de que Mercado Pago confirme: a los pocos segundos ya se lo damos, y también si no vuelve a abrir la app
    const t4=await entrar('dani@example.com');await pedir('POST','/api/pago/crear',{email:'d@b.com',precio:9900},t4);const s4='s'+n;await pedir('GET','/api/pago',null,t4);
    subs[s4].status='authorized';cobrar(s4,77);await new Promise(r=>setTimeout(r,2700));assert.equal((await pedir('GET','/api/pago',null,t4)).suscripcion.estado,'authorized');assert.equal((await pedir('GET','/api/plan',null,t4)).suscripto,true);
    const t5=await entrar('eva@example.com');await pedir('POST','/api/pago/crear',{email:'e@b.com',precio:9900},t5);const s5='s'+n;subs[s5].status='authorized';cobrar(s5,78);
    for(let i=0;i<30&&!q.prepare('SELECT primer_pago p FROM suscripciones WHERE mp_id=?').get(s5).p;i++) await new Promise(r=>setTimeout(r,200));assert(q.prepare('SELECT primer_pago p FROM suscripciones WHERE mp_id=?').get(s5).p,'sin volver');
    // un cobro que ya se devolvió antes de que lo veamos no suma nada
    const t6=await entrar('fede@example.com'),h6=cta(yo).plan_hasta;await pedir('POST','/api/pago/crear',{email:'f@b.com',precio:9900},t6);const s6='s'+n;subs[s6].status='authorized';devueltos.add('90');cobrar(s6,90);viejo();await pedir('GET','/api/plan',null,t6);assert.equal(cta('fede@example.com').plan_hasta,h6);
    // otra persona no ve ni cancela la de Beto; borrar la cuenta corta el cobro
    assert.equal((await pedir('POST','/api/pago/cancelar',{},t)).st,404);assert.equal(subs.s3.status,'authorized');
    assert.equal((await pedir('POST','/api/auth/eliminar',{confirmar:true},t2)).st,200);assert.equal(subs.s3.status,'cancelled');
    // lugar 100 y 101
    q.exec('BEGIN');for(let i=0;i<96;i++) q.prepare("INSERT INTO suscripciones(mp_id,cuenta_id,monto,lanz,estado,creado,primer_pago) VALUES(?,?,9900,1,'cancelled',1,1)").run('f'+i,5000+i);q.exec('COMMIT');
    assert.equal((await pedir('GET','/api/precio')).precio,14900);const t3=await entrar('caro@example.com');
    c=await pedir('POST','/api/pago/crear',{email:'c@b.com',precio:9900},t3);assert.equal(c.st,409);assert.equal(c.precio,14900);
    assert.equal((await pedir('GET','/api/pago',null,t)).precio,9900); // quien ya lo tenía lo conserva su año
    q.prepare('UPDATE suscripciones SET primer_pago=? WHERE mp_id=?').run(Date.now()-366*DIA,'s2');assert.equal((await pedir('GET','/api/pago',null,t)).precio,14900);q.close();
    // sin credencial no se cobra
    const b2=await abrir('',path.join(temp,'t2.db'));assert.equal((await (await fetch(b2+'/api/precio')).json()).activo,false);
    console.log('OK pagos: precio, cobro unico, devolucion, cancelar, lugares y Mercado Pago caido');
  }finally{for(const h of hijos){h.kill();await new Promise(r=>h.once('exit',r));}mock.close();try{fs.rmSync(temp,{recursive:true,force:true});}catch(e){}}
})().catch(e=>{console.error(e);process.exit(1);});
