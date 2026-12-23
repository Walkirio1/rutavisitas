// Emails, informe, confirmaciones y avisos (toast)
// ── EMAILS
function addEmail(){
  const inp=document.getElementById('ein');
  const v=inp.value.trim();
  if(!v||!v.includes('@')){showToast('Email inválido',true);return;}
  if(emails.includes(v)){showToast('Ya está',true);return;}
  emails.push(v);inp.value='';lsSet(SK.emails,emails);renderChips();showToast('Agregado ✓');
}
function removeEmail(i){emails.splice(i,1);lsSet(SK.emails,emails);renderChips();}
function renderChips(){
  document.getElementById('chips').innerHTML=emails.map((e,i)=>
    `<span class="chip">${escapeHtml(e)}<button onclick="removeEmail(${i})">✕</button></span>`
  ).join('');
}

// ── INFORME
function renderRes(){
  const enRuta=puntos.filter(p=>sel.has(p.id));
  const hchos=enRuta.filter(p=>visits[p.id]&&visits[p.id].done).length;
  const rc=document.getElementById('resCard');
  if(!enRuta.length){rc.innerHTML='<div class="empty" style="padding:14px 0"><p>Seleccioná puntos primero.</p></div>';return;}
  rc.innerHTML=`<div style="margin-bottom:10px;display:flex;align-items:baseline;gap:8px">
    <span style="font-family:monospace;font-size:22px;font-weight:700;color:#60a5fa">${hchos}/${enRuta.length}</span>
    <span style="font-size:12px;color:var(--text-mute)">verificaciones completadas</span>
  </div>`+enRuta.map(p=>{
    const v=visits[p.id]||{};
    const irr=(v.planilla&&v.planilla.chC?v.planilla.chC.filter(Boolean).length:0)+(v.planilla&&v.planilla.chV?v.planilla.chV.filter(Boolean).length:0);
    return `<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--line-2)">
      <span>${v.done?'✅':'⏳'}</span>
      <div style="flex:1;font-size:12px">
        <div>${escapeHtml(p.nombre)}</div>
        <div style="font-size:12px;color:var(--text-mute)">${escapeHtml(p.dir)} · ID: ${escapeHtml(p.id)}</div>
      </div>
      ${v.done?`<span class="bdg ${irr?'rd':'gr'}">${irr?irr+' irreg.':'OK'}</span>`:''}
    </div>`;
  }).join('');
}

function buildMsg(){
  const enRuta=puntos.filter(p=>sel.has(p.id)||(visits[p.id]&&visits[p.id].done));
  const est=p=>estadoVisita(p.id);
  const hechas=enRuta.filter(p=>est(p)==='ok'),cerradas=enRuta.filter(p=>est(p)==='cerrado'),novis=enRuta.filter(p=>est(p)==='no'),pend=enRuta.filter(p=>!est(p));
  const irr=hechas.filter(p=>irregsDe((visits[p.id]||{}).planilla).length).length;
  const now=new Date(),total=enRuta.length,hechos=hechas.length+cerradas.length;
  const nombre=n=>(n||'').trim()||'Sin nombre';
  const linea=(p,i)=>{
    const v=visits[p.id]||{},pl=v.planilla,ir=irregsDe(pl),dir=[p.dir,p.localidad&&!new RegExp(p.localidad,'i').test(p.dir||'')?p.localidad:''].filter(Boolean).join(', ');
    return (i+1)+'. *'+nombre(p.nombre)+'*\n   📍 '+dir+(ir.length?'\n   ⚠️ '+ir.join(', '):'')+(pl&&pl.obs?'\n   📝 '+pl.obs.replace(/\s+/g,' ').slice(0,100)+(pl.obs.length>100?'…':''):'');
  };
  const bloque=(tit,lista)=>lista.length?'\n\n*'+tit+' ('+lista.length+')*\n'+lista.map(linea).join('\n'):'';
  return '📋 *INFORME DE VISITAS*\n📅 '+now.toLocaleDateString('es-AR')+' · '+now.toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})
    +'\n━━━━━━━━━━━━━━'
    +'\n✅ *'+hechos+' de '+total+'* verificados'+(total?' ('+Math.round(hechos/total*100)+'%)':'')
    +(pend.length?'\n⏳ Pendientes: '+pend.length:'')
    +(novis.length?'\n🚫 No visitados: '+novis.length:'')
    +(cerradas.length?'\n🔴 Cerrados / no atendidos: '+cerradas.length:'')
    +(irr?'\n⚠️ Con irregularidades: '+irr:'')
    +'\n━━━━━━━━━━━━━━'
    +bloque('✅ HECHAS',hechas)+bloque('🔴 CERRADOS',cerradas)+bloque('🚫 NO VISITADOS',novis)+bloque('⏳ PENDIENTES',pend)
    +'\n\n_Enviado desde LogiMap_';
}
// Resumen + PDF rellenado de cada visita + fotos, todo junto en la hoja de compartir (WhatsApp, mail, Drive…). No necesita Google.
async function compartirInforme(){
  const ids=puntos.filter(p=>(sel.has(p.id)||(visits[p.id]&&visits[p.id].done))&&visits[p.id]&&visits[p.id].done&&visits[p.id].planilla).map(p=>p.id);
  if(!ids.length){showToast('Todavía no hay visitas hechas para mandar',true);return;}
  showToast('Preparando PDFs y fotos...');
  let files;
  try{files=await prepararArchivos(ids);}catch(e){console.error(e);showToast('No se pudieron preparar los archivos',true);return;}
  if(!files.length){showToast('No hay archivos para mandar',true);return;}
  const datos={title:'Informe de visitas · '+new Date().toLocaleDateString('es-AR'),text:buildMsg(),files};
  if(compartirArchivosOk()&&navigator.canShare(datos)){
    try{await navigator.share(datos);return;}
    catch(e){
      if(e&&e.name==='AbortError') return;
      _archivosListos=files;
      mostrarDlgEnvio(files.length+' archivo'+(files.length>1?'s':'')+' listo'+(files.length>1?'s':'')+'. Tocá para elegir cómo mandarlos.',[
        {txt:'📤 Compartir',cls:'ba',fn:async()=>{try{await navigator.share(datos);}catch(e2){if(!e2||e2.name!=='AbortError')descargarArchivos(files);}}},
        {txt:'⬇️ Descargar',cls:'bd',fn:()=>descargarArchivos(files)},
        {txt:'Cancelar',cls:'bd'}
      ]);
      return;
    }
  }
  descargarArchivos(files);
  showToast('Se descargaron los archivos. Adjuntalos al mail o al WhatsApp (en la compu).');
}
function sendWA(){window.open('https://wa.me/?text='+encodeURIComponent(buildMsg()),'_blank');}
function sendEmail(){
  if(!emails.length){showToast('Agregá destinatarios',true);return;}
  window.location.href='mailto:'+emails.join(',')+'?subject='+encodeURIComponent('Informe de visitas · '+new Date().toLocaleDateString('es-AR'))+'&body='+encodeURIComponent(buildMsg());
}

// ── CONFIRM DIALOG
let dlgNoCb=null;
// ── AVISOS: todos los carteles de la app se arman acá (ícono, título, texto y notas).
// Los textos se escriben igual que siempre: la primera línea o frase es el título, y un renglón
// que empieza con ⚠️ o ℹ️ sale como nota. Los emojis del texto se cambian por los íconos de la app.
const AV_EMOJI=/^\s*(?:\p{Extended_Pictographic}\uFE0F?\s*)+/u;
const AV_ICONOS=[ // [cuándo, ícono, tono]
  [/^¿(borrar|eliminar|quitar|cancelar tu)/i,'trash','rojo'],[/no se envi|bloqueado|no visitado|no visitada|sin subir|sin enviar/i,'alert','ambar'],
  [/^¡listo!|^(planilla|visita) guardada|listos?$/i,'check-circle','verde'],[/drive|copia de seguridad|restaurar/i,'cloud',''],[/\bpro\b|suscripci/i,'star',''],
  [/ubicaci|dónde estás/i,'pin',''],[/ruta|navegar/i,'nav',''],[/dupla/i,'pair',''],[/equipo|jefe/i,'users',''],
  [/planilla/i,'file',''],[/jornada|historial|día/i,'clock',''],[/lista|puntos|archivo/i,'list',''],[/duda/i,'chat','']
];
function partirAviso(msg){
  let s=String(msg==null?'':msg).trim();
  const alerta=/^⚠/.test(s);s=s.replace(AV_EMOJI,'');
  let tit=s,resto='';
  const n=s.indexOf('\n');if(n>0){tit=s.slice(0,n).trim();resto=s.slice(n).trim();}
  if(tit.length>70||!resto){ // una sola tirada de texto: el título es la primera frase
    const re=/[?.!](?=\s+\S)/g;let m;
    while((m=re.exec(tit))){
      const a=tit.slice(0,m.index+1),abre=(a.match(/[«(]/g)||[]).length,cierra=(a.match(/[»)]/g)||[]).length;
      if(a.length>=12&&abre===cierra&&(m[0]!=='.'||/[\p{L}\d»)]{3}\.$/u.test(a))){resto=(tit.slice(m.index+1).trim()+(resto?'\n\n'+resto:''));tit=a;break;}
    }
  }
  return {tit:tit.replace(/([^.])\.$/,'$1'),partes:resto?resto.split(/\n{2,}/).map(x=>x.trim()).filter(Boolean):[],alerta};
}
function pintarAviso(cont,msg){
  const {tit,partes,alerta}=partirAviso(msg);
  const regla=AV_ICONOS.find(r=>r[0].test(tit))||AV_ICONOS.find(r=>r[0].test(partes[0]||''))||[0,'info',''];
  const ico=alerta?'alert':regla[1],tono=alerta?'ambar':regla[2];
  cont.textContent='';
  const nodo=(cls,txt)=>{const e=document.createElement('div');e.className=cls;if(txt!=null)e.textContent=txt;cont.appendChild(e);return e;};
  nodo('av-ico '+tono).innerHTML='<svg class="ico" aria-hidden="true"><use href="#i-'+ico+'"/></svg>';
  nodo('av-tit',tit);
  partes.forEach(p=>{
    const nota=/^[⚠ℹ]/.test(p);
    nodo(nota?'av-nota'+(p[0]==='⚠'?' ambar':''):'av-tx',p.split('\n').map(l=>l.replace(AV_EMOJI,'')).join('\n'));
  });
  return tono;
}
// Llegada o próxima parada: a quién visitar, bien grande, para leerlo de un vistazo en la calle.
function avisoParada(p,titulo,dist){
  mostrarDlgEnvio(titulo,[{txt:'Abrir la planilla',cls:'ba',fn:()=>openPl(p.id)},{txt:'Después',cls:'bd'}]);
  const cont=document.getElementById('envioMsg'),rub=rubroDePunto(p);
  cont.classList.add('parada');
  cont.innerHTML='<div class="av-pin" aria-hidden="true"><i></i><i></i><svg viewBox="-160 -160 320 430"><path d="M0 -150C-83 -150 -150 -83 -150 0C-150 95 -45 170 0 262C45 170 150 95 150 0C150 -83 83 -150 0 -150Z" fill="#ffc531"/><circle r="56" fill="#1741bd"/></svg></div>'
    +'<div class="av-sobre"></div><div class="av-tit"></div><div class="av-dir"></div>';
  cont.querySelector('.av-sobre').textContent=titulo+(dist?' · a '+dist:'');
  cont.querySelector('.av-tit').textContent=p.nombre||p.dir||'';
  cont.querySelector('.av-dir').textContent=[p.nombre?p.dir:'',p.localidad].filter(Boolean).join(' · ');
  if(rub){const e=document.createElement('span');e.className='av-rub';e.textContent=rub;cont.appendChild(e);}
  if(p.obs){const e=document.createElement('div');e.className='av-nota';e.textContent=p.obs;cont.appendChild(e);}
}
function confirm2(msg,cb,cbNo){
  const tono=pintarAviso(document.getElementById('dlgMsg'),msg);
  const si=document.getElementById('dlgSi');if(si) si.classList.toggle('peligro',tono==='rojo');
  dlgCb=cb;dlgNoCb=cbNo||null;document.getElementById('dlg').classList.add('show');
}
function dlgOk(){const f=dlgCb;dlgNoCb=null;closeDlg();if(f)f();}
function dlgNo(){const f=dlgNoCb;closeDlg();if(f)f();}
function closeDlg(){document.getElementById('dlg').classList.remove('show');dlgCb=null;}

// ── TOAST
// (toastTm ya declarado arriba)
// Escapa el texto y deja pasar sólo los íconos propios de la app (<svg class="ico" ...><use href="#i-xxx"/></svg>)
function htmlConIconos(msg){
  const esc=String(msg==null?'':msg).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  return esc.replace(/&lt;svg class=&quot;ico&quot; style=&quot;vertical-align:-2px&quot;&gt;&lt;use href=&quot;#(i-[a-z-]+)&quot;\/&gt;&lt;\/svg&gt;/g,
    '<svg class="ico" style="vertical-align:-2px"><use href="#$1"/></svg>');
}
function showToast(msg,err){
  if(toastTm)clearTimeout(toastTm);
  const t=document.getElementById('toast');
  t.innerHTML=htmlConIconos(msg);t.classList.toggle('err',!!err);
  t.classList.add('show');
  toastTm=setTimeout(()=>t.classList.remove('show'),err?3400:2400);
}
