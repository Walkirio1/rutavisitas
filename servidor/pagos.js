// Cobro de LogiMap Pro con suscripciones de Mercado Pago.
// Nunca se confía en lo que diga el celular ni en un aviso de afuera: el servidor le pregunta a Mercado Pago
// y suma un mes de Pro por cada pago aprobado, una sola vez. LogiMap no ve ni guarda datos de tarjetas.
// Se enciende poniendo MP_TOKEN (la credencial de producción) en servidor/.env; sin eso la app ofrece pedirlo por correo.
const PRECIO=14900,PRECIO_LANZAMIENTO=9900,LUGARES=100,ANIO=365*86400000,DIA=86400000,VIGILA=60*DIA; // cuánto tiempo se sigue mirando si un pago se devolvió
module.exports=({db,ult,todos,run,cuentaDe,volver})=>{
  const TOKEN=process.env.MP_TOKEN||'',API=(process.env.MP_URL||'https://api.mercadopago.com').replace(/\/$/,'');
  db.exec(`CREATE TABLE IF NOT EXISTS suscripciones(mp_id TEXT PRIMARY KEY,cuenta_id INTEGER NOT NULL,monto INTEGER NOT NULL,lanz INTEGER DEFAULT 0,estado TEXT NOT NULL,creado INTEGER,revisado INTEGER DEFAULT 0,proximo INTEGER,primer_pago INTEGER);
CREATE TABLE IF NOT EXISTS pagos(id TEXT PRIMARY KEY,mp_id TEXT NOT NULL,cuenta_id INTEGER NOT NULL,monto INTEGER,ts INTEGER,suma INTEGER,devuelto INTEGER DEFAULT 0);`);
  const mp=async(metodo,ruta,cuerpo)=>{
    const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);
    try{
      const r=await fetch(API+ruta,{method:metodo,signal:c.signal,headers:{Authorization:'Bearer '+TOKEN,'Content-Type':'application/json'},body:cuerpo?JSON.stringify(cuerpo):undefined});
      const j=await r.json().catch(()=>({}));
      if(!r.ok){const e=new Error('Mercado Pago '+r.status+': '+String(j.message||'').slice(0,160));e.status=r.status;throw e;}
      return j;
    }finally{clearTimeout(t);}
  };
  // precio que le toca: el de lanzamiento es para las primeras 100 cuentas que pagan, y a cada una le dura un año
  const precioPara=id=>{
    const propia=id&&ult('SELECT MIN(primer_pago) t FROM suscripciones WHERE cuenta_id=? AND lanz=1 AND primer_pago IS NOT NULL',id).t;
    const usados=ult('SELECT COUNT(DISTINCT cuenta_id) n FROM suscripciones WHERE lanz=1 AND primer_pago IS NOT NULL').n;
    const lanz=propia?Date.now()-propia<ANIO:usados<LUGARES;
    return {precio:lanz?PRECIO_LANZAMIENTO:PRECIO,normal:PRECIO,lanzamiento:lanz,lugares:LUGARES};
  };
  const mesDespues=t=>{const d=new Date(t),dia=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);d.setUTCDate(Math.min(dia,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));return d.getTime();};
  const ESTADOS=['pending','authorized','paused','cancelled'];
  // trae de Mercado Pago el estado y los cobros de una suscripción
  const revisar=async s=>{
    const p=await mp('GET','/preapproval/'+encodeURIComponent(s.mp_id));
    const lista=[]; // Mercado Pago entrega los cobros de a 15 como mucho
    for(let q,l;!q||(l.length&&lista.length<((q.paging||{}).total||0)&&lista.length<600);){
      q=await mp('GET','/authorized_payments/search?preapproval_id='+encodeURIComponent(s.mp_id)+'&limit=15&offset='+lista.length);l=q.results||[];lista.push(...l);
    }
    // esa lista sigue diciendo "aprobado" aunque se haya devuelto la plata: el estado verdadero se le pregunta al pago mismo
    const real=new Map();
    for(const id of new Set([...lista.filter(a=>a.payment&&a.payment.id&&a.payment.status==='approved').map(a=>String(a.payment.id)),...todos('SELECT id FROM pagos WHERE mp_id=?',s.mp_id).map(x=>x.id)])){
      const ya=ult('SELECT * FROM pagos WHERE id=?',id);
      if(!ya||(!ya.devuelto&&ya.ts>Date.now()-VIGILA)) real.set(id,(await mp('GET','/v1/payments/'+encodeURIComponent(id))).status);
    }
    db.exec('BEGIN');
    try{
      for(const a of lista){
        const x={...a.payment};if(real.has(String(x.id))) x.status=real.get(String(x.id));if(!x.id||(a.preapproval_id&&a.preapproval_id!==s.mp_id)) continue;
        const ya=ult('SELECT * FROM pagos WHERE id=?',String(x.id)),c=ult('SELECT * FROM cuentas WHERE id=?',s.cuenta_id);
        if(!ya&&x.status==='approved'&&Number(a.transaction_amount)>=s.monto&&(!a.currency_id||a.currency_id==='ARS')){
          // no se pierden los días que quedaban; el primer pago lleva 3 días de margen por si un cobro se demora
          const vale=c&&c.plan!=='gratis'&&c.plan_hasta>Date.now()?c.plan_hasta:Date.now(),primero=!ult('SELECT 1 FROM pagos WHERE mp_id=?',s.mp_id);
          const hasta=mesDespues(vale)+(primero?3*DIA:0);
          run('INSERT INTO pagos(id,mp_id,cuenta_id,monto,ts,suma) VALUES(?,?,?,?,?,?)',String(x.id),s.mp_id,s.cuenta_id,Number(a.transaction_amount),Date.now(),hasta-vale);
          run('UPDATE suscripciones SET primer_pago=COALESCE(primer_pago,?) WHERE mp_id=?',Date.now(),s.mp_id);
          if(c&&!(c.plan!=='gratis'&&!c.plan_hasta)) run("UPDATE cuentas SET plan=CASE WHEN plan='equipos' AND plan_hasta>? THEN plan ELSE 'pro' END,plan_hasta=? WHERE id=?",Date.now(),hasta,c.id);
        }else if(ya&&!ya.devuelto&&['refunded','charged_back'].includes(x.status)){
          run('UPDATE pagos SET devuelto=1 WHERE id=?',ya.id);
          if(c&&c.plan_hasta) run('UPDATE cuentas SET plan_hasta=? WHERE id=?',c.plan_hasta-ya.suma,c.id);
        }
      }
      const prox=Date.parse(p.next_payment_date||'');
      run('UPDATE suscripciones SET estado=?,proximo=?,revisado=? WHERE mp_id=?',ESTADOS.includes(p.status)?p.status:s.estado,Number.isFinite(prox)?prox:null,Date.now(),s.mp_id);
      db.exec('COMMIT');
    }catch(e){db.exec('ROLLBACK');throw e;}
    return p;
  };
  // de a una por vez: si dos pedidos llegan juntos, el segundo espera al primero
  const enCurso=new Map();
  const revisarUna=s=>{if(!enCurso.has(s.mp_id)) enCurso.set(s.mp_id,revisar(s).finally(()=>enCurso.delete(s.mp_id)));return enCurso.get(s.mp_id);};
  const abiertas=id=>todos("SELECT * FROM suscripciones WHERE cuenta_id=? AND estado<>'cancelled' ORDER BY creado DESC",id);
  // recién salió a pagar: se pregunta seguido, para que vea su Pro apenas vuelve
  const reciente=s=>!s.primer_pago&&Date.now()-s.creado<3600000;
  const alDia=async(id,ya)=>{if(!TOKEN) return;for(const s of abiertas(id)) if(ya||Date.now()-s.revisado>(reciente(s)?2500:60000)) await revisarUna(s).catch(e=>console.error('pago:',e.message));};
  const repaso=async()=>{
    if(!TOKEN) return;
    // las canceladas se miran unos días más, por si hubo un cobro o una devolución a último momento
    for(const s of todos("SELECT * FROM suscripciones WHERE estado IN('authorized','paused') OR (estado='pending' AND creado>?) OR (estado='cancelled' AND mp_id IN(SELECT mp_id FROM pagos WHERE devuelto=0 AND ts>?))",Date.now()-95*DIA,Date.now()-VIGILA))
      await revisarUna(s).catch(e=>console.error('pago:',e.message));
  };
  setInterval(repaso,Number(process.env.MP_REPASO)||3600000);
  // y si pagó pero no volvió a abrir la app, igual se le activa en un minuto
  setInterval(async()=>{if(TOKEN) for(const s of todos("SELECT * FROM suscripciones WHERE primer_pago IS NULL AND estado<>'cancelled' AND creado>?",Date.now()-3600000)) await revisarUna(s).catch(e=>console.error('pago:',e.message));},Number(process.env.MP_SEGUIDO)||60000);
  const vigente=id=>ult("SELECT * FROM suscripciones WHERE cuenta_id=? AND estado IN('authorized','paused') ORDER BY creado DESC",id);
  const cancelar=async s=>{await mp('PUT','/preapproval/'+encodeURIComponent(s.mp_id),{status:'cancelled'});run("UPDATE suscripciones SET estado='cancelled' WHERE mp_id=?",s.mp_id);};
  const FALLA=[502,{error:'Mercado Pago no respondió. Probá de nuevo en un rato; no se te cobró nada.'}];
  return {
    alDia,
    suscripto:id=>!!ult("SELECT 1 FROM suscripciones WHERE cuenta_id=? AND estado='authorized' AND primer_pago IS NOT NULL",id),
    // el número de una cuenta borrada se puede volver a usar: sus pagos no los puede heredar nadie
    soltar:id=>{const n=-Date.now();run('UPDATE suscripciones SET cuenta_id=? WHERE cuenta_id=?',n,id);run('UPDATE pagos SET cuenta_id=? WHERE cuenta_id=?',n,id);},
    // antes de borrar una cuenta: que no le sigan cobrando
    cortar:async id=>{for(const s of abiertas(id)){if(!TOKEN) throw new Error('sin MP_TOKEN');await cancelar(s);}},
    rutas:{
      'GET /api/precio':async()=>[200,{activo:!!TOKEN,...precioPara(null)}],
      'GET /api/pago':async req=>{
        const c=cuentaDe(req);if(!c) return [401,{error:'Sesión inválida'}];
        await alDia(c.id);const s=vigente(c.id);
        return [200,{activo:!!TOKEN,...precioPara(c.id),suscripcion:s?{estado:s.estado,monto:s.monto,proximo:s.proximo}:null}];
      },
      'POST /api/pago/crear':async(req,b)=>{
        const c=cuentaDe(req);if(!c) return [401,{error:'Entrá con Google para suscribirte'}];
        if(!TOKEN) return [503,{error:'El pago todavía no está disponible'}];
        const email=String(b.email||'').trim().toLowerCase().slice(0,120);
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return [400,{error:'Escribí el correo de tu cuenta de Mercado Pago'}];
        try{
          for(const s of abiertas(c.id)) await revisarUna(s);
          if(vigente(c.id)) return [409,{error:'Ya tenés una suscripción activa'}];
          const q=precioPara(c.id);
          if(Number(b.precio)!==q.precio) return [409,{error:'El precio cambió. Fijate el nuevo antes de seguir.',...q}]; // nunca se cobra otro precio que el que vio
          for(const s of abiertas(c.id)) await cancelar(s); // un intento anterior sin terminar no puede quedar dando vueltas
          const p=await mp('POST','/preapproval',{reason:'LogiMap Pro, por mes',external_reference:'logimap-'+c.id,payer_email:email,back_url:volver,status:'pending',auto_recurring:{frequency:1,frequency_type:'months',transaction_amount:q.precio,currency_id:'ARS'}});
          if(!p.id||!p.init_point) throw new Error('respuesta sin link');
          run('INSERT INTO suscripciones(mp_id,cuenta_id,monto,lanz,estado,creado) VALUES(?,?,?,?,?,?)',String(p.id),c.id,q.precio,q.lanzamiento?1:0,'pending',Date.now());
          return [200,{link:p.init_point}];
        }catch(e){console.error('pago:',e.message);return FALLA;}
      },
      'POST /api/pago/cancelar':async req=>{
        const c=cuentaDe(req);if(!c) return [401,{error:'Sesión inválida'}];
        const s=vigente(c.id);if(!s) return [404,{error:'No tenés una suscripción activa'}];
        try{await cancelar(s);}catch(e){console.error('pago:',e.message);return [502,{error:'No se pudo cancelar. Probá de nuevo o cancelala desde Mercado Pago, en Suscripciones.'}];}
        return [200,{ok:true,plan_hasta:ult('SELECT plan_hasta FROM cuentas WHERE id=?',c.id).plan_hasta}];
      }
    }
  };
};
