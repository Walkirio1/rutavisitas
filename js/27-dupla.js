// Trabajar en dupla: dos personas comparten la misma jornada.
//  🚗 Navegante: arma la ruta en el mapa y avisa cuál es la siguiente parada.
//  🚶 Verificador: baja y completa la planilla; cada visita se ve al instante en el celu del navegante.
const SK_DUPLA='sube:dupla',SK_DPVISTO='sube:dpactual',SK_DPQUITAR='sube:dpquitar';
const dupla=()=>lsGet(SK_DUPLA)||null;
const dpBase=()=>lsGet('sube:srv')||SERVIDOR_URL;
const dpEsNavegante=()=>{const d=dupla();return !!d&&d.rol==='navegante';};
let _dpEs=null,_dpUltimo='',_dpPush=null,_dpPoll=null;

async function dpApi(metodo,ruta,cuerpo){
  const d=dupla();if(!d) throw new Error('Sin dupla');
  return eqApi(metodo,ruta,cuerpo,{api:d.api,token:d.token});
}
// miniatura chica de tu foto (para que tu compañero te vea arriba)
function dpMiniatura(){
  const f=(typeof perfil==='function'&&perfil().foto)||'';if(!f) return Promise.resolve('');
  return new Promise(res=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=c.height=96;const s=Math.min(i.naturalWidth,i.naturalHeight);c.getContext('2d').drawImage(i,(i.naturalWidth-s)/2,(i.naturalHeight-s)/2,s,s,0,0,96,96);res(c.toDataURL('image/jpeg',.8));};i.onerror=()=>res('');i.src=f;});
}
const dpNombre=()=>((typeof perfil==='function'&&perfil().nombre)||'').trim()||'Yo';

// ── Crear la dupla o unirse con el código de 6 letras
async function dpCrear(){
  if(typeof esPro==='function'&&!esPro()){
    if(typeof abrirModalPlan==='function') abrirModalPlan('dupla');
    const box=document.getElementById('dpBox');
    if(box&&!dupla()) box.innerHTML='<div class="dp-t">Modo Dupla es del plan Pro</div><div style="font-size:13px;color:var(--text-soft);margin:6px 0 12px">Con el plan Gratis no podés compartir la jornada en vivo.</div><button class="btn ba" type="button" onclick="abrirModalPlan(\'dupla\')">Ver Gratis vs Pro</button>';
    return;
  }
  try{
    const token=lsGet('logimap:ses')||'';
    const ctrl=new AbortController(),tm=setTimeout(()=>ctrl.abort(),10000);
    let r,j;
    try{
      r=await fetch(String(dpBase()).replace(/\/$/,'')+'/api/dupla/crear',{method:'POST',signal:ctrl.signal,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({nombre:dpNombre(),foto:await dpMiniatura(),rol:'navegante'})});
      j=await r.json().catch(()=>({}));
    }finally{clearTimeout(tm);}
    if(r.status===403){
      if(typeof abrirModalPlan==='function') abrirModalPlan('dupla');
      throw new Error(j.error||'El modo Dupla es del plan Pro');
    }
    if(!r.ok) throw new Error(j.error||'No se pudo crear la dupla');
    lsSet(SK_DUPLA,{api:dpBase(),token:j.token,codigo:j.codigo,rol:j.rol,companero:null,version:0});
    if(_dpEs){_dpEs.close();_dpEs=null;}
    dpArrancar();dpPintarDlg();dpPintarCabecera();
  }catch(e){
    const msg=e.message==='Failed to fetch'||e.name==='AbortError'?'No hay conexión con el servidor':e.message;
    showToast(msg,true);
    const box=document.getElementById('dpBox');
    if(box&&!dupla()) box.innerHTML='<div class="dp-t">No pude crear la dupla</div><div style="font-size:13px;color:var(--text-soft);margin:6px 0 12px">'+escapeHtml(msg)+'. Revisá tu internet y probá de nuevo.</div><button class="btn ba" onclick="dpPintarDlg();dpCrear()">Reintentar</button>';
  }
}
async function dpUnirse(){
  const cod=(document.getElementById('dpCod').value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(cod.length<6){showToast('Escribí el código de 6 letras de tu compañero',true);return;}
  try{
    const vieja=dupla();
    const r=await eqApi('POST','/api/unirse',{codigo:cod,nombre:dpNombre(),foto:await dpMiniatura()},{api:dpBase()});
    if(r.tipo!=='dupla'){showToast('Ese código no es de una dupla',true);return;}
    if(vieja){try{await dpApi('POST','/api/dupla/salir',{});}catch(e){}}
    lsSet(SK_DUPLA,{api:dpBase(),token:r.token,codigo:cod,rol:r.rol,companero:r.companero,version:0});
    if(_dpEs){_dpEs.close();_dpEs=null;} // se escucha la dupla nueva, no la que se dejó
    _dpUltimo='';dpArrancar();dpPintarDlg();dpPintarCabecera();showToast('Conectado con '+(r.companero?r.companero.nombre:'tu compañero')+' ✓');
    dpPull(true);
  }catch(e){showToast(e.message==='Failed to fetch'?'No hay conexión con el servidor':e.message,true);}
}
function dpSalir(){
  dpCerrar(); // se cierra la pantalla de la dupla para que se vea la confirmación
  confirm2('¿Salir de la dupla? Dejan de compartir la jornada. Lo que ya tenés en tu celular se queda.',()=>{
    const d=dupla();
    // primero se sale acá, sin esperar al servidor
    if(_dpEs){_dpEs.close();_dpEs=null;}clearInterval(_dpPush);_dpPush=null;clearInterval(_dpPoll);_dpPoll=null;
    lsDel(SK_DUPLA);lsDel(SK_DPVISTO);eqDuplaAvisar();dpPintarDlg();dpPintarCabecera();if(typeof renderPerfilEquipo==='function')renderPerfilEquipo();
    showToast('Saliste de la dupla');
    if(d) eqApi('POST','/api/dupla/salir',{},{api:d.api,token:d.token}).catch(()=>{}); // avisar al servidor, si se puede
  });
}
async function dpCambiarRol(rol){
  const d=dupla();if(!d||d.rol===rol) return;
  try{await dpApi('POST','/api/dupla/rol',{rol});d.rol=rol;if(d.companero)d.companero.rol=rol==='navegante'?'verificador':'navegante';lsSet(SK_DUPLA,d);dpPintarDlg();_dpUltimo='';showToast(rol==='navegante'?'Ahora navegás vos 🚗':'Ahora bajás vos a completar 🚶');}
  catch(e){showToast(e.message,true);}
}
function dpCompartir(){
  const d=dupla();if(!d) return;
  const t='Trabajemos en dupla en LogiMap. Abrí la app, entrá a tu perfil → Trabajar en dupla y escribí este código: '+d.codigo;
  if(navigator.share) navigator.share({title:'Dupla en LogiMap',text:t}).catch(()=>{});
  else navigator.clipboard&&navigator.clipboard.writeText(d.codigo).then(()=>showToast('Código copiado ✓'));
}

// ── Pantalla "Trabajar en dupla"
function dpAbrir(){
  document.getElementById('perfilDlg').classList.remove('show');
  document.getElementById('dpDlg').classList.add('show');
  if(!dupla()) dpCrear();else{dpPintarDlg();dpPull();}
}
function dpCerrar(){document.getElementById('dpDlg').classList.remove('show');}
// la foto del compañero llega del servidor: solo se usa si es una imagen data: en base64 (lo que arma
// dpMiniatura). Esos caracteres no pueden cerrar un atributo, así que ya validada es segura en HTML.
const dpFotoOk=f=>typeof f==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f);
function dpPintarDlg(){
  const box=document.getElementById('dpBox');if(!box) return;
  const d=dupla();
  if(!d){box.innerHTML='<div class="dp-t">Creando tu dupla…</div>';return;}
  const c=d.companero,av=c&&dpFotoOk(c.foto)?`<img src="${c.foto}" alt="">`:escapeHtml((c&&c.nombre||'?').slice(0,1).toUpperCase());
  box.innerHTML=`
    <div class="dp-cod"><small>Tu código</small><b>${escapeHtml(d.codigo)}</b><button class="sm sma" onclick="dpCompartir()"><svg class="ico" aria-hidden="true"><use href="#i-upload"/></svg> Mandar</button></div>
    <div class="dp-comp">${c?`<span class="dp-av">${av}</span><div><b>${escapeHtml(c.nombre)}</b><small>${c.rol==='navegante'?'Navegante':'Verificador'}</small></div>`:'<div class="dp-esp">Esperando a tu compañero…<small>Que escriba este código en su app, en Perfil → Trabajar en dupla.</small></div>'}</div>
    <div class="dp-t">Mi rol</div>
    <div class="dp-roles"><button class="${d.rol==='navegante'?'on':''}" onclick="dpCambiarRol('navegante')"><svg class="ico" aria-hidden="true"><use href="#i-nav"/></svg>Navegante<small>Mapa y ruta</small></button><button class="${d.rol==='verificador'?'on':''}" onclick="dpCambiarRol('verificador')"><svg class="ico" aria-hidden="true"><use href="#i-check"/></svg>Verificador<small>Baja y completa</small></button></div>
    <div class="dp-t" style="margin-top:12px">¿Tu compañero ya tiene un código?</div>
    <div style="display:flex;gap:6px"><input id="dpCod" maxlength="6" autocapitalize="characters" placeholder="ABC123" style="flex:1;min-width:0;text-align:center;letter-spacing:.15em;font-weight:800;text-transform:uppercase"><button class="sm sma" onclick="dpUnirse()">Conectar</button></div>
    <button class="btn bd" style="margin-top:12px" onclick="dpSalir()">Salir de la dupla</button>`;
}
// foto del compañero al lado de la tuya, arriba
function dpPintarCabecera(){
  const b=document.getElementById('dupBtn');if(!b) return;
  const d=dupla();
  if(!d){b.style.display='none';return;}
  b.style.display='';const c=d.companero;
  b.classList.toggle('esp',!c);
  // la foto la carga el compañero: se asigna como propiedad, nunca dentro de HTML, y solo si es válida
  if(c&&dpFotoOk(c.foto)){
    const img=document.createElement('img');img.alt='';img.src=c.foto;b.replaceChildren(img);
  }else b.innerHTML=`<span>${c?escapeHtml((c.nombre||'?').slice(0,1).toUpperCase()):'<svg class="ico" aria-hidden="true"><use href="#i-pair"/></svg>'}</span>`;
}

// ── Sincronización
function dpAbrirSSE(){
  const d=dupla();if(!d||typeof EventSource==='undefined') return;
  if(_dpEs&&_dpEs.readyState!==2) return;
  try{
    _dpEs=new EventSource(d.api.replace(/\/$/,'')+'/api/eventos?t='+d.token);
    _dpEs.onmessage=()=>dpPull();
    _dpEs.onerror=()=>{try{_dpEs.close();}catch(e){}_dpEs=null;};
  }catch(e){}
}
function dpArrancar(){
  const d=dupla();if(!d) return;
  dpAbrirSSE();
  if(!_dpPush) _dpPush=setInterval(dpEmpujar,4000);
  if(!_dpPoll) _dpPoll=setInterval(()=>{
    if(document.hidden||!dupla()||!navigator.onLine) return;
    dpAbrirSSE();
    dpPull();
  },6000);
}
async function dpPull(forzar){
  const d=dupla();if(!d||!navigator.onLine) return;
  try{
    const r=await dpApi('GET','/api/dupla');
    d.rol=r.yo.rol||d.rol;d.companero=r.companero;eqDuplaAvisar();
    const visSrv=(r.estado&&r.estado.visitas)||{};
    const faltanLoc=d.rol==='navegante'&&Object.keys(visSrv).some(id=>!(visits[id]&&visits[id].done));
    const nueva=forzar||r.version>(d.version||0)||faltanLoc;
    lsSet(SK_DUPLA,d);dpPintarCabecera();if(document.getElementById('dpDlg').classList.contains('show')) dpPintarDlg();
    if(nueva){d.version=r.version;lsSet(SK_DUPLA,d);dpAplicar(r.estado);}
    if(d.rol==='verificador'){
      let q=(lsGet(SK_DPQUITAR)||[]).map(String);
      while(q.length){
        const qid=q[0];
        if(visits[qid]&&visits[qid].done){q=q.slice(1);lsSet(SK_DPQUITAR,q);continue;}
        try{await dpApi('POST','/api/dupla/estado',{quitarVisita:qid});q=q.slice(1);lsSet(SK_DPQUITAR,q);}
        catch(e){break;}
      }
      const pend=Object.entries(visits).filter(([id,v])=>v&&v.done&&!v.remoto&&!visSrv[id]).slice(0,30);
      for(const [id] of pend){
        if(!navigator.onLine) break;
        await dpReportarVisita(id);
      }
    }
  }catch(e){}
}
function dpAplicar(est){
  const d=dupla();if(!d||!est) return;
  let cambio=false;
  // el verificador recibe la ruta que arma el navegante
  if(d.rol==='verificador'&&Array.isArray(est.puntos)){
    const loc=new Map(puntos.map(p=>[String(p.id),p]));
    puntos=est.puntos.map(p=>{const x=loc.get(String(p.id));return {id:String(p.id),nombre:p.nombre||'',dir:p.dir||'',localidad:p.localidad||'',tipo:p.tipo||'',obs:x?x.obs||'':'',lat:p.lat!=null?p.lat:(x?x.lat:null),lng:p.lng!=null?p.lng:(x?x.lng:null),geoErr:x?x.geoErr:null};});
    sel=new Set((est.sel||[]).map(String));ordenRuta=(est.orden||[]).map(String);
    lsSet(SK.puntos,puntos);lsSet(SK.sel,[...sel]);lsSet(SK_ORDEN,ordenRuta);cambio=true;
    if(puntos.some(p=>p.lat==null&&!p.geoErr)&&typeof geocodificarTodos==='function') setTimeout(()=>geocodificarTodos(true),400);
  }
  // el navegante ve en su mapa lo que va completando el verificador
  if(d.rol==='navegante'&&est.visitas){
    Object.entries(est.visitas).forEach(([id,v])=>{
      if(!visits[id]||!visits[id].done){const f=new Date(v.ts);visits[id]={done:true,remoto:true,planilla:{fecha:f.toLocaleDateString('es-AR'),hora:f.toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'}),cierra:v.estado==='cerrado',por:v.por||'',irr:!!v.irr}};cambio=true;eqReportarRemota(id,v);}
      else if(visits[id].remoto&&visits[id].planilla&&visits[id].planilla.cierra!==(v.estado==='cerrado')){visits[id].planilla.cierra=v.estado==='cerrado';cambio=true;}
    });
    Object.keys(visits).forEach(id=>{if(visits[id]&&visits[id].remoto&&!est.visitas[id]){delete visits[id];cambio=true;}});
    if(cambio) guardarVisits();
  }
  if(cambio){renderP();renderV();updStats();if(typeof mapa!=='undefined'&&mapa&&typeof renderMapa==='function') renderMapa(true);if(typeof proxActualizar==='function') proxActualizar();}
  // "Próxima parada" que manda el navegante
  if(d.rol==='verificador'&&est.actual&&String(est.actual.ts)!==String(lsGet(SK_DPVISTO))){
    lsSet(SK_DPVISTO,String(est.actual.ts));
    const p=puntos.find(x=>String(x.id)===String(est.actual.id));
    const yaAbierta=document.getElementById('ov').classList.contains('show')&&curId===(p&&p.id);
    const yaAvisada=p&&typeof proxFueAvisadoReciente==='function'&&proxFueAvisadoReciente(p.id);
    if(p&&!(visits[p.id]&&visits[p.id].done)&&!yaAbierta&&!yaAvisada){
      if(typeof proxMarcarVisto==='function') proxMarcarVisto(p.id);
      if(typeof proxSonar==='function') proxSonar();
      try{if(navigator.vibrate)navigator.vibrate([120,70,120]);}catch(e){}
      if(typeof enviarNotif==='function') enviarNotif('Próxima parada: '+(p.nombre||p.dir),p.dir+(p.localidad?' · '+p.localidad:''),'dupla-'+p.id,p.id);
      const txt=typeof textoParada==='function'?textoParada(p,'Próxima parada'):('Próxima parada\n\n'+(p.nombre||p.dir)+'\n'+p.dir+(p.localidad?' · '+p.localidad:''));
      mostrarDlgEnvio(txt,[{txt:'Abrir la planilla',cls:'ba',fn:()=>openPl(p.id)},{txt:'Después',cls:'bd'}]);
    }
  }
}
// el navegante sube sus cambios de ruta (puntos, marcados y orden)
async function dpEmpujar(){
  const d=dupla();if(!d||d.rol!=='navegante'||!navigator.onLine) return;
  const ptsEnv=puntos.map(p=>({...p,tipo:(typeof rubroDePunto==='function'?rubroDePunto(p):p.tipo)||''}));
  const clave=JSON.stringify([ptsEnv.map(p=>[p.id,p.nombre,p.dir,p.localidad,p.tipo,p.lat,p.lng]),[...sel],ordenRuta]);
  if(clave===_dpUltimo||(!ptsEnv.length&&!_dpUltimo)) return; // no se sube una ruta vacía
  try{await dpApi('POST','/api/dupla/estado',{puntos:ptsEnv,sel:[...sel],orden:ordenRuta});_dpUltimo=clave;}catch(e){}
}
// reinicia las visitas compartidas de la dupla (y si es navegante, opcionalmente vacía la ruta en el servidor)
async function dpReiniciar(conRuta){
  const d=dupla();if(!d||!navigator.onLine) return;
  const body={reiniciar:true};
  if(conRuta&&d.rol==='navegante'){body.puntos=[];body.sel=[];body.orden=[];_dpUltimo='';}
  try{await dpApi('POST','/api/dupla/estado',body);}catch(e){}
}
// quita de la dupla las visitas cerradas o huérfanas sin borrar las demás que sigan activas
async function dpLimpiarVisitas(ids){
  const d=dupla();if(!d||!navigator.onLine) return;
  if(!Object.keys(visits).length){await dpReiniciar(false);return;}
  for(const id of ids){try{await dpApi('POST','/api/dupla/estado',{quitarVisita:String(id)});}catch(e){}}
}
// el navegante avisa cuál es la siguiente parada
async function dpAvisarParada(id){
  try{await dpApi('POST','/api/dupla/estado',{actual:id});showToast('Le avisé a tu compañero ✓');}catch(e){showToast('No pude avisarle: '+e.message,true);}
}
// aviso automático del navegante al llegar a ≤100 m (sin cartel bloqueante para quien maneja)
async function dpAvisarParadaAuto(id,nombre,dist,rubro){
  try{
    await dpApi('POST','/api/dupla/estado',{actual:id});
    showToast('📍 Llegando a '+(nombre||id)+(rubro?' · '+rubro:'')+(dist!=null?' ('+fmtDist(dist)+')':'')+' · avisé a tu compañero');
  }catch(e){}
}
// el verificador informa cada visita hecha (o la deshace)
async function dpReportarVisita(id){
  const d=dupla();if(!d||d.rol!=='verificador') return;
  const sid=String(id),v=visits[id],p=puntos.find(x=>String(x.id)===sid)||{};
  const sacarDeCola=()=>{const q=(lsGet(SK_DPQUITAR)||[]).filter(x=>String(x)!==sid);if(q.length)lsSet(SK_DPQUITAR,q);else lsDel(SK_DPQUITAR);};
  try{
    if(v&&v.done){
      sacarDeCola();
      const est=(v.noVisitado||(v.planilla&&v.planilla.cierra))?'cerrado':'ok';
      const irr=!!(v.planilla&&typeof irregsDe==='function'&&irregsDe(v.planilla).length>0);
      await dpApi('POST','/api/dupla/estado',{visita:{id:sid,estado:est,irr,nombre:p.nombre||p.dir||''}});
    }else{
      await dpApi('POST','/api/dupla/estado',{quitarVisita:sid});
      sacarDeCola();
    }
  }catch(e){
    if(!(v&&v.done)){
      const q=lsGet(SK_DPQUITAR)||[];
      if(!q.includes(sid)){q.push(sid);lsSet(SK_DPQUITAR,q);}
    }
  }
}
function dpIniciar(){
  dpPintarCabecera();
  if(dupla()){dpArrancar();setTimeout(()=>dpPull(true),1500);}
  window.addEventListener('online',()=>setTimeout(()=>{dpAbrirSSE();dpPull(true);},1500));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) dpPull();});
}
