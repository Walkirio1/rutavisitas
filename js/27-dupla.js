// Trabajar en dupla: dos personas comparten la misma jornada.
//  Navegante: arma la ruta en el mapa y avisa cuál es la siguiente parada.
//  Verificador: baja y completa la planilla; cada visita se ve al instante en el celu del navegante.
const SK_DUPLA='sube:dupla',SK_DPVISTO='sube:dpactual',SK_DPQUITAR='sube:dpquitar';
// "Hoy trabajo solo": la dupla queda en pausa. Para el resto de la app es como no estar en dupla (dupla() da null);
// duplaTotal() la devuelve siempre, para la pantalla de la dupla y para poder volver sin código.
const SK_DPPAUSA='sube:dppausa';
const duplaTotal=()=>lsGet(SK_DUPLA)||null;
const dpPausa=()=>duplaTotal()&&lsGet(SK_DPPAUSA)||null;
const dupla=()=>dpPausa()?null:duplaTotal();
const dpBase=()=>lsGet('sube:srv')||SERVIDOR_URL;
const dpEsNavegante=()=>{const d=dupla();return !!d&&d.rol==='navegante';};
let _dpHtml='',_dpEs=null,_dpUltimo='',_dpPush=null,_dpPoll=null;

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
    lsDel(SK_DPPAUSA);lsSet(SK_DUPLA,{api:dpBase(),token:j.token,codigo:j.codigo,rol:j.rol,companero:null,version:0});
    if(_dpEs){_dpEs.close();_dpEs=null;}
    dpArrancar();dpPintarDlg();dpPintarCabecera();
  }catch(e){
    const msg=e.message==='Failed to fetch'||e.name==='AbortError'?'No hay conexión con el servidor':e.message;
    showToast(msg,true);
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
    lsDel(SK_DPPAUSA);lsSet(SK_DUPLA,{api:dpBase(),token:r.token,codigo:cod,rol:r.rol,companero:r.companero,version:0});
    if(_dpEs){_dpEs.close();_dpEs=null;} // se escucha la dupla nueva, no la que se dejó
    _dpUltimo='';dpArrancar();dpPintarDlg();dpPintarCabecera();showToast('Conectado con '+(r.companero?r.companero.nombre:'tu compañero')+' ✓');
    dpPull(true);
  }catch(e){showToast(e.message==='Failed to fetch'?'No hay conexión con el servidor':e.message,true);}
}
function dpSalir(){
  dpCerrar(); // se cierra la pantalla de la dupla para que se vea la confirmación
  confirm2('¿Salir de la dupla? Dejan de compartir la jornada. Lo que ya tenés en tu celular se queda.',()=>{
    const d=duplaTotal();
    // primero se sale acá, sin esperar al servidor
    dpFrenar();
    lsDel(SK_DUPLA);lsDel(SK_DPPAUSA);lsDel(SK_DPVISTO);eqDuplaAvisar();dpPintarDlg();dpPintarCabecera();if(typeof renderPerfilEquipo==='function')renderPerfilEquipo();
    showToast('Saliste de la dupla');
    if(d) eqApi('POST','/api/dupla/salir',{},{api:d.api,token:d.token}).catch(()=>{}); // avisar al servidor, si se puede
  });
}
function dpFrenar(){if(_dpEs){_dpEs.close();_dpEs=null;}clearInterval(_dpPush);_dpPush=null;clearInterval(_dpPoll);_dpPoll=null;}

// ── Hoy trabajo solo (pausa) y volver
function dpRefrescar(){dpPintarDlg();dpPintarCabecera();eqDuplaAvisar();if(typeof renderPerfilEquipo==='function') renderPerfilEquipo();renderP();renderV();updStats();if(typeof proxActualizar==='function') proxActualizar();}
function dpPausar(){
  const d=dupla();if(!d) return;
  dpFrenar();lsSet(SK_DPPAUSA,{dia:hoy()});
  dpRefrescar();showToast('Hoy trabajás solo. La dupla queda en pausa ✓');
}
let _dpVolviendo=false;
async function dpVolver(seguro){
  const d=duplaTotal(),pa=dpPausa();if(!d||!pa||_dpVolviendo) return;
  if(!navigator.onLine){showToast('Para volver a la dupla necesitás internet',true);return;}
  const api=(m,r,c)=>eqApi(m,r,c,{api:d.api,token:d.token});
  _dpVolviendo=true;
  try{
    const r=await api('GET','/api/dupla'),rol=r.yo.rol||d.rol,nom=dpCorto(r.companero&&r.companero.nombre);
    if(rol==='verificador'&&r.companero){
      // la ruta la pone el navegante: lo que se hizo solo no se puede perder al recibirla
      const suyos=new Set(((r.estado&&r.estado.puntos)||[]).map(p=>String(p.id)));
      const hechas=Object.keys(visits).filter(id=>visits[id]&&visits[id].done&&!visits[id].remoto&&!suyos.has(String(id))).length;
      if(hechas){
        dpCerrar();
        mostrarDlgEnvio('Antes de volver, finalizá tu jornada\n\nHiciste '+hechas+(hechas===1?' visita':' visitas')+' por tu cuenta. Al volver recibís la ruta de '+nom+', así que primero hay que guardarlas en el historial.',[
          {txt:'Finalizar mi jornada',cls:'ba',fn:()=>finalizarJornada()},{txt:'Seguir solo por ahora',cls:'bd'}]);
        return;
      }
      if(!seguro&&puntos.some(p=>!suyos.has(String(p.id)))){
        dpCerrar();
        mostrarDlgEnvio('¿Volver a la dupla?\n\nTu lista de puntos se cambia por la de '+nom+'.',[{txt:'Volver con '+nom,cls:'ba',fn:()=>dpVolver(true)},{txt:'Seguir solo',cls:'bd'}]);
        return;
      }
    }
    if(rol==='navegante'){
      // si cerró el día estando solo, en el servidor quedó la jornada vieja: se limpia para que no vuelva a contarse
      if(pa.fin) await api('POST','/api/dupla/estado',{reiniciar:true,puntos:[],sel:[],orden:[]});
      else for(const id of pa.quitar||[]) await api('POST','/api/dupla/estado',{quitarVisita:id});
    }
    const act=duplaTotal();if(!act||act.token!==d.token) return;
    act.rol=rol;act.companero=r.companero;lsSet(SK_DUPLA,act);lsDel(SK_DPPAUSA);_dpUltimo='';
    dpArrancar();if(rol==='navegante') await dpEmpujar();
    await dpPull(true);dpRefrescar();
    showToast(r.companero?'De nuevo en dupla con '+nom+' ✓':'Tu compañero salió de la dupla',!r.companero);
  }catch(e){showToast(e.message==='Failed to fetch'||e.name==='AbortError'?'No hay conexión con el servidor':e.message,true);}
  finally{_dpVolviendo=false;}
}
// al otro día se pregunta una vez, sin volver solo: podría cambiarle la ruta a alguno de los dos
function dpPreguntarDia(){
  const pa=dpPausa(),d=duplaTotal();
  if(!pa||pa.dia===hoy()||document.hidden||document.querySelector('.ov.show,.dlg.show,.firma-full.show,#tutDlg.on')) return;
  const nom=dpCorto(d.companero&&d.companero.nombre);
  mostrarDlgEnvio('¿Hoy trabajás con '+nom+'?\n\nLa última vez saliste solo y la dupla quedó en pausa.',[
    {txt:'Sí, con '+nom,cls:'ba',fn:()=>dpVolver()},
    {txt:'Hoy también solo',cls:'bd',fn:()=>{const p=dpPausa();if(p) lsSet(SK_DPPAUSA,{...p,dia:hoy()});}}]);
}
async function dpCambiarRol(rol){
  const d=dupla();if(!d||d.rol===rol) return;
  try{await dpApi('POST','/api/dupla/rol',{rol});d.rol=rol;if(d.companero)d.companero.rol=rol==='navegante'?'verificador':'navegante';lsSet(SK_DUPLA,d);dpPintarDlg();_dpUltimo='';showToast(rol==='navegante'?'Ahora manejás vos':'Ahora bajás vos a completar');}
  catch(e){showToast(e.message,true);}
}
function dpCompartir(){
  const d=dupla();if(!d) return;
  const t='Trabajemos en dupla en LogiMap. Entrá a https://app.logimap.app/app/ , tocá tu perfil → Trabajar en dupla y escribí este código: '+d.codigo;
  if(navigator.share) navigator.share({title:'Dupla en LogiMap',text:t}).catch(()=>{});
  else navigator.clipboard&&navigator.clipboard.writeText(d.codigo).then(()=>showToast('Código copiado ✓'));
}

// ── Pantalla "Trabajar en dupla"
function dpAbrir(){
  document.getElementById('perfilDlg').classList.remove('show');
  document.getElementById('dpDlg').classList.add('show');
  _dpHtml='';dpPintarDlg();if(dupla()) dpPull();
}
function dpCerrar(){document.getElementById('dpDlg').classList.remove('show');}
// la foto del compañero llega del servidor: solo se usa si es una imagen data: en base64 (lo que arma
// dpMiniatura). Esos caracteres no pueden cerrar un atributo, así que ya validada es segura en HTML.
const dpFotoOk=f=>typeof f==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f);
// Tiene tres momentos: empezar (invitar o escribir un código), esperando al compañero y trabajando juntos.
// Se vuelve a pintar solo si algo cambió, para no borrar lo que se está escribiendo.
const dpIco=n=>`<svg class="ico" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const dpCorto=n=>String(n||'').trim().split(/\s+/)[0]||'Tu compañero';
const dpCasilla=()=>`<div class="du-cas"><input id="dpCod" maxlength="7" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Código de tu compañero" placeholder="ABC123" onkeydown="if(event.key==='Enter')dpUnirse()"><button type="button" class="btn ba" onclick="dpUnirse()">Conectar</button></div>`;
function dpEnLinea(c){
  const min=c&&c.visto?(Date.now()-c.visto)/60000:null;
  if(min===null) return ['',''];
  if(min<1.5) return ['on','Con la app abierta'];
  return ['',min<60?'Activo hace '+Math.round(min)+' min':min<1440?'Activo hace '+Math.round(min/60)+' h':'Activo hace más de un día'];
}
function dpPintarDlg(){
  const box=document.getElementById('dpBox');if(!box) return;
  const d=duplaTotal(),c=d&&d.companero;let html;
  if(dpPausa()){
    const nom=escapeHtml(dpCorto(c&&c.nombre));
    html=`<div class="du-par du-pau"><div class="du-fotos"><span class="du-av" id="duYo"></span></div>
        <b>Hoy trabajás solo</b><p>Armás tu ruta y completás tus planillas. ${nom} no ve lo que hacés ni te cambia la ruta.</p></div>
      <button type="button" class="btn ba du-gr" onclick="dpVolver()">${dpIco('pair')} Volver con ${nom}</button>
      <p class="du-ay">No hace falta el código.</p>
      <button type="button" class="du-sal" onclick="dpSalir()">Salir de la dupla</button>`;
  }else if(!d){
    const pro=typeof esPro!=='function'||esPro();
    html=`<div class="du-ini"><span class="du-aro">${dpIco('pair')}</span><p>Dos celulares, <b>una misma jornada</b>. Uno maneja y arma la ruta; el otro baja y completa las planillas. Los dos ven todo al momento.</p></div>
      <button type="button" class="btn ba du-gr" onclick="dpCrear()">Invitar a mi compañero${pro?'':' <span class="du-pro">Pro</span>'}</button>
      <div class="du-o"><span>¿Te invitaron?</span></div>
      <p class="du-ay">Escribí el código que te mandó tu compañero.</p>${dpCasilla()}`;
  }else if(!c){
    html=`<div class="du-cod"><small>Tu código</small><b>${escapeHtml(d.codigo)}</b><button type="button" class="btn ba du-gr" onclick="dpCompartir()">${dpIco('upload')} Mandar a mi compañero</button></div>
      <div class="du-esp"><i aria-hidden="true"></i><div><b>Esperando a tu compañero…</b><small>Tiene que escribir este código en su app: Perfil → Trabajar en dupla.</small></div></div>
      <div class="du-o"><span>¿O te mandaron uno a vos?</span></div>${dpCasilla()}
      <button type="button" class="du-sal" onclick="dpSalir()">Cancelar la dupla</button>`;
  }else{
    const [on,txt]=dpEnLinea(c),ids=[...sel],hechas=ids.filter(id=>visits[id]&&visits[id].done).length,nom=escapeHtml(dpCorto(c.nombre));
    const rol=(r,ico,tit,sub)=>`<button type="button" class="${d.rol===r?'on':''}" aria-pressed="${d.rol===r}" onclick="dpCambiarRol('${r}')"><span class="du-ri">${dpIco(ico)}</span><span class="du-rt"><b>${tit}</b><small>${sub}</small></span><em>${d.rol===r?'Vos':nom}</em></button>`;
    html=`<div class="du-par"><div class="du-fotos"><span class="du-av" id="duYo"></span><i aria-hidden="true">${dpIco('check')}</i><span class="du-av" id="duEl"></span></div>
        <b>Trabajás con ${escapeHtml(c.nombre)}</b>${txt?`<small class="${on}">${txt}</small>`:''}</div>
      ${ids.length?`<div class="du-av-hoy"><div><span>Hoy, entre los dos</span><b>${hechas} de ${ids.length} visitas</b></div><div class="du-barra"><i style="width:${Math.round(hechas/ids.length*100)}%"></i></div></div>`:''}
      <div class="du-sub">Quién hace qué</div>
      <div class="du-roles">${rol('navegante','nav','Navegante','Maneja y arma la ruta')}${rol('verificador','list','Verificador','Baja y completa la planilla')}</div>
      <p class="du-ay">Tocá el otro rol para cambiar de lugar.</p>
      <button type="button" class="btn bd du-gr du-solo" onclick="dpPausar()">Hoy trabajo solo</button>
      <p class="du-ay">Pausa la dupla. Después vuelven sin código.</p>
      <button type="button" class="du-sal" onclick="dpSalir()">Salir de la dupla</button>`;
  }
  if(html===_dpHtml&&box.firstChild) return;
  const antes=document.getElementById('dpCod'),txtCod=antes?antes.value:'',foco=antes&&document.activeElement===antes;
  _dpHtml=html;box.innerHTML=html;
  const cod=document.getElementById('dpCod');if(cod&&txtCod){cod.value=txtCod;if(foco) cod.focus();}
  if(c){dpPonerFoto('duYo',(typeof perfil==='function'&&perfil().foto)||'',dpNombre());dpPonerFoto('duEl',dpFotoOk(c.foto)?c.foto:'',c.nombre);}
}
// la foto se asigna como propiedad, nunca dentro de HTML
function dpPonerFoto(id,foto,nombre){
  const e=document.getElementById(id);if(!e) return;
  const letra=()=>{e.textContent=(String(nombre||'').trim()||'?').slice(0,1).toUpperCase();};
  if(!foto){letra();return;}
  const i=document.createElement('img');i.alt='';i.onerror=letra;i.src=foto;e.replaceChildren(i);
}
// foto del compañero al lado de la tuya, arriba
function dpPintarCabecera(){
  const b=document.getElementById('dupBtn');if(!b) return;
  const d=duplaTotal(),pau=!!dpPausa();
  if(!d){b.style.display='none';return;}
  b.classList.toggle('pau',pau);b.setAttribute('aria-label',pau?'Dupla en pausa':'Mi dupla');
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
    const antes=d.companero;d.rol=r.yo.rol||d.rol;d.companero=r.companero;eqDuplaAvisar();
    if(!antes&&r.companero) showToast(dpCorto(r.companero.nombre)+' ya está en tu dupla ✓');
    else if(antes&&!r.companero) showToast(dpCorto(antes.nombre)+' salió de la dupla');
    const visSrv=(r.estado&&r.estado.visitas)||{};
    const faltanLoc=d.rol==='navegante'&&Object.keys(visSrv).some(id=>!(visits[id]&&visits[id].done)&&puntos.some(p=>String(p.id)===id));
    const nueva=forzar||r.version>(d.version||0)||faltanLoc;
    lsSet(SK_DUPLA,d);dpPintarCabecera();if(document.getElementById('dpDlg').classList.contains('show')) dpPintarDlg();
    if(nueva){d.version=r.version;lsSet(SK_DUPLA,d);dpAplicar(r.estado);if(document.getElementById('dpDlg').classList.contains('show')) dpPintarDlg();}
    if(d.rol==='verificador'){
      let q=(lsGet(SK_DPQUITAR)||[]).map(String);
      while(q.length){
        const qid=q[0];
        if(visits[qid]&&visits[qid].done){q=q.slice(1);lsSet(SK_DPQUITAR,q);continue;}
        try{await dpApi('POST','/api/dupla/estado',{quitarVisita:qid});q=q.slice(1);lsSet(SK_DPQUITAR,q);}
        catch(e){break;}
      }
      // Se mandan solo las que nunca llegaron. Si ya había llegado y ahora falta, es que el navegante cerró
      // el día: volver a mandarla la contaría otra vez con la fecha de hoy.
      let marcada=false;
      Object.keys(visSrv).forEach(id=>{const v=visits[id];if(v&&v.done&&!v.remoto&&v.enDupla!==d.codigo){v.enDupla=d.codigo;marcada=true;}});
      if(marcada) guardarVisits();
      const ayer=new Date();ayer.setHours(0,0,0,0);ayer.setDate(ayer.getDate()-1);
      const pend=Object.entries(visits).filter(([id,v])=>v&&v.done&&!v.remoto&&!visSrv[id]&&v.enDupla!==d.codigo&&(fechaDeVisita(v)||new Date())>=ayer).slice(0,30);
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
    puntos=puntosSanos(est.puntos).map(p=>{const x=loc.get(String(p.id));return {id:String(p.id),nombre:p.nombre||'',dir:p.dir||'',localidad:p.localidad||'',tipo:p.tipo||'',obs:x?x.obs||'':'',lat:p.lat!=null?p.lat:(x?x.lat:null),lng:p.lng!=null?p.lng:(x?x.lng:null),geoErr:x?x.geoErr:null};});
    sel=new Set(enIds(est.sel));ordenRuta=enIds(est.orden);
    lsSet(SK.puntos,puntos);lsSet(SK.sel,[...sel]);lsSet(SK_ORDEN,ordenRuta);cambio=true;
    if(puntos.some(p=>p.lat==null&&!p.geoErr)&&typeof geocodificarTodos==='function') setTimeout(()=>geocodificarTodos(true),400);
  }
  // el navegante ve en su mapa lo que va completando el verificador
  if(d.rol==='navegante'&&est.visitas){
    const mios=new Set(puntos.map(p=>String(p.id)));
    Object.entries(est.visitas).forEach(([id,v])=>{
      if(!esObj(v)) return;
      if(!mios.has(id)) return; // de un punto que ya se cerró: no se vuelve a sumar
      if(!visits[id]||!visits[id].done){const f=new Date(v.ts);visits[id]={done:true,remoto:true,planilla:{fecha:f.toLocaleDateString('es-AR'),hora:f.toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'}),cierra:v.estado==='cerrado',por:v.por||'',irr:!!v.irr}};cambio=true;eqReportarRemota(id,v);}
      else if(visits[id].remoto&&visits[id].planilla&&visits[id].planilla.cierra!==(v.estado==='cerrado')){visits[id].planilla.cierra=v.estado==='cerrado';cambio=true;}
    });
    Object.keys(visits).forEach(id=>{if(visits[id]&&visits[id].remoto&&(!est.visitas[id]||!mios.has(id))){delete visits[id];cambio=true;}});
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
      if(typeof enviarNotif==='function') enviarNotif('Próxima parada: '+titPunto(p),[subPunto(p),p.localidad].filter(Boolean).join(' · '),'dupla-'+p.id,p.id);
      avisoParada(p,'Próxima parada');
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
  const pa=dpPausa();if(pa){lsSet(SK_DPPAUSA,{...pa,fin:true});return;}
  const d=dupla();if(!d||!navigator.onLine) return;
  const body={reiniciar:true};
  if(conRuta&&d.rol==='navegante'){body.puntos=[];body.sel=[];body.orden=[];_dpUltimo='';}
  try{await dpApi('POST','/api/dupla/estado',body);}catch(e){}
}
// quita de la dupla las visitas cerradas o huérfanas sin borrar las demás que sigan activas
async function dpLimpiarVisitas(ids){
  const pa=dpPausa();if(pa){lsSet(SK_DPPAUSA,{...pa,quitar:[...new Set([...(pa.quitar||[]),...ids.map(String)])]});return;}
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
    showToast('Llegando a '+(nombre||id)+(rubro?' · '+rubro:'')+(dist!=null?' ('+fmtDist(dist)+')':'')+' · avisé a tu compañero');
  }catch(e){}
}
// el verificador informa cada visita hecha (o la deshace)
async function dpReportarVisita(id){
  const tot=duplaTotal();
  if(dpPausa()&&tot.rol==='verificador'&&!(visits[id]&&visits[id].done)){const q=lsGet(SK_DPQUITAR)||[];if(!q.includes(String(id))) lsSet(SK_DPQUITAR,[...q,String(id)]);} // se deshizo en pausa: se avisa al volver
  const d=dupla();if(!d||d.rol!=='verificador') return;
  const sid=String(id),v=visits[id],p=puntos.find(x=>String(x.id)===sid)||{};
  const sacarDeCola=()=>{const q=(lsGet(SK_DPQUITAR)||[]).filter(x=>String(x)!==sid);if(q.length)lsSet(SK_DPQUITAR,q);else lsDel(SK_DPQUITAR);};
  try{
    if(v&&v.done){
      sacarDeCola();
      const est=(v.noVisitado||visitaCerrada(v.planilla))?'cerrado':'ok';
      const irr=!!(v.planilla&&typeof irregsDe==='function'&&irregsDe(v.planilla).length>0);
      await dpApi('POST','/api/dupla/estado',{visita:{id:sid,estado:est,irr,nombre:p.nombre||p.dir||''}});
      if(visits[id]===v){v.enDupla=d.codigo;guardarVisits();}
    }else{
      await dpApi('POST','/api/dupla/estado',{quitarVisita:sid});
      sacarDeCola();
    }
  }catch(e){
    if(v&&v.done) delete v.enDupla; // no llegó: se reintenta
    else{
      const q=lsGet(SK_DPQUITAR)||[];
      if(!q.includes(sid)){q.push(sid);lsSet(SK_DPQUITAR,q);}
    }
  }
}
function dpIniciar(){
  dpPintarCabecera();
  if(dupla()){dpArrancar();setTimeout(()=>dpPull(true),1500);}
  window.addEventListener('online',()=>setTimeout(()=>{dpAbrirSSE();dpPull(true);},1500));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){dpPull();setTimeout(dpPreguntarDia,900);}});
  setTimeout(dpPreguntarDia,2500);
}
