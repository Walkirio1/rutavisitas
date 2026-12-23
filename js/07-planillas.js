// Planillas guardadas y ventana de la planilla de visita
// ── PLANILLAS GUARDADAS
function setPlDef(id){
  const elegida=id&&planillas.find(x=>x.id===id);
  if(elegida&&!elegida.campos&&!elegida.oficialEquipo&&tieneMiPlanilla()===false){detectarYRevisar(id);return;} // sin campos no se sabe qué completar: primero se buscan
  plDefId=id||null;
  if(plDefId)lsSet(SK.plDef,plDefId);else lsDel(SK.plDef);
  aplicarPlantilla();renderPlanillas();showToast('Planilla predeterminada actualizada ✓');
}

function renderPlanillas(){
  const plList=document.getElementById('plList');
  const plEmpty=document.getElementById('plEmpty');
  const maxPl=(typeof limitesActuales==='function'?limitesActuales().maxPlanillas:10)||10;
  document.getElementById('plCount').textContent=planillas.length?`(${planillas.length}/${maxPl})`:'';
  plEmpty.style.display='none';
  const fila=(nombre,sub,activa,onclick,extra,abajo,verbo,id)=>`
    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:11px 13px;background:var(--bg-2);border:1px solid ${activa?'rgba(16,185,129,.5)':'var(--line-2)'};border-radius:11px;margin-bottom:6px">
      <div style="flex:1;min-width:100px">
        <div style="font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(nombre)}</div>
        <div style="font-size:12px;color:var(--text-mute);margin-top:2px">${sub}</div>
      </div>
      ${activa?'<span style="font-size:13px;color:var(--ok-tx);font-weight:700;white-space:nowrap">✓ En uso</span>':`<button class="sm sma" data-id="${escapeHtml(id||'')}" onclick="${onclick}">${verbo||'Usar'}</button>`}
      ${extra||''}
      ${abajo?`<div style="flex-basis:100%;display:flex;gap:6px;flex-wrap:wrap">${abajo}</div>`:''}
    </div>`;
  const hayDef=plDefId&&planillas.some(x=>x.id===plDefId),modo=modoPlanilla();
  plList.innerHTML=
    fila(plantilla().titulo||'Planilla general','La podés cambiar a tu gusto',modo==='general','setPlModo(\'general\')','<button class="sm smh" onclick="editarPlantilla()">Editar</button>')+
    (tieneMiPlanilla()||modo==='sube'?fila('Planilla de mi empresa','Solo en tu cuenta',modo==='sube',"setPlModo('sube')",''):'')+
    planillas.map(pl=>{
      const falta=!pl.campos&&!pl.oficialEquipo&&!tieneMiPlanilla();
      return fila(pl.nombre,falta?'Falta terminarla':'PDF · '+(pl.campos?pl.campos.length+' lugares':(pl.firma?'con firma':'guardada el '+escapeHtml(pl.fecha||''))),hayDef&&plDefId===pl.id,falta?'abrirDisenador(this.dataset.id,true)':'setPlDef(this.dataset.id)',`${falta?'':`<button class="sm smh" data-id="${escapeHtml(pl.id)}" onclick="abrirDisenador(this.dataset.id)">Editar</button>`}<button class="sm smh" data-id="${escapeHtml(pl.id)}" onclick="plOpciones(this.dataset.id)" aria-label="Más opciones">⋮</button>`,'',falta?'Terminar':'',pl.id);
    }).join('');
}

// Se elige el PDF y listo: se guarda con el nombre del archivo y se abre con todo lo que la app encontró
function loadNuevaPdf(input){
  const file=input.files[0];input.value='';if(!file)return;
  if(!file.name.toLowerCase().endsWith('.pdf')){showToast('Tiene que ser un archivo PDF',true);return;}
  const max=limitesActuales().maxPlanillas; // las que ya estaban no se borran: solo no se suman más
  if(planillas.length>=max){
    showToast(nombrePlan()+' incluye '+max+' planilla'+(max===1?'':'s')+' PDF',true);
    abrirModalPlan('planillas');return;
  }
  const reader=new FileReader();
  reader.onerror=()=>showToast('No se pudo leer el archivo',true);
  reader.onload=function(e){
    const bytes=new Uint8Array(e.target.result);let bin='';
    for(let i=0;i<bytes.length;i+=8192) bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));
    if(!bin.slice(0,1024).includes('%PDF')){showToast('Ese archivo no es un PDF válido',true);return;}
    const nombre=file.name.replace(/\.pdf$/i,'').replace(/_/g,' ').trim()||'Mi planilla',id='pl_'+Date.now();
    planillas=[{id,nombre,b64:btoa(bin),fecha:hoy()},...planillas];lsSet(SK.planillas,planillas);
    renderPlanillas();abrirDisenador(id,true);
  };
  reader.readAsArrayBuffer(file);
}
function plOpciones(id){
  const pl=planillas.find(x=>x.id===id);if(!pl) return;
  mostrarDlgEnvio(pl.nombre,[
    ...(pl.campos?[{txt:'Buscar los lugares de nuevo',cls:'bd',fn:()=>abrirDisenador(id,true)}]:[]),
    ...(!pl.campos&&tieneMiPlanilla()?[{txt:'Elegir dónde va la firma',cls:'bd',fn:()=>abrirPosFirma(id)}]:[]),
    ...(planillas.some(o=>o.id!==id&&o.campos&&o.campos.length)?[{txt:'Copiar los lugares de otra planilla',cls:'bd',fn:()=>cpAbrir(id)}]:[]),
    {txt:'Borrar esta planilla',cls:'bd',fn:()=>borrarPlanilla(id)},
    {txt:'Cancelar',cls:'bd'}
  ]);
}

function borrarPlanilla(id){
  confirm2('¿Eliminar esta planilla guardada?',function(){
    planillas=planillas.filter(p=>p.id!==id);
    if(plDefId===id){plDefId=null;lsDel(SK.plDef);}
    lsSet(SK.planillas,planillas);
    renderPlanillas();showToast('Planilla eliminada ✓');
  });
}

// ── MODAL PLANILLA VISITA
function openPl(id){
  curId=id;plC={};fotoData=null;
  if(typeof proxMarcarVisto==='function') proxMarcarVisto(id);
  const p=puntos.find(x=>x.id===id)||{};
  const v=visits[id]||{};const pl=v.planilla;

  // marcas (por nombre, así editar la planilla después no las corre)
  const _ic=(pl&&pl.itemsC)||CN,_iv=(pl&&pl.itemsV)||VN;
  if(pl&&pl.chC) CN.forEach((n,i)=>{const k=_ic.indexOf(n);if(k>=0&&pl.chC[k])plC['c'+i]=true;});
  if(pl&&pl.chV) VN.forEach((n,i)=>{const k=_iv.indexOf(n);if(k>=0&&pl.chV[k])plC['v'+i]=true;});
  // encabezado: la planilla general no lleva marcas de ninguna empresa
  const gen=modoPlanilla()==='general',esPdf=modoPlanilla()==='pdf',plPdf=esPdf?planillas.find(x=>x.id===plDefId):null;
  document.getElementById('plHizq').textContent=gen?plantilla().titulo:(esPdf&&plPdf?plPdf.nombre.replace(/\.pdf$/i,'').slice(0,22):'LogiMap');
  document.getElementById('plHizq').style.fontSize=(gen||esPdf)?'18px':'';
  document.getElementById('plHder').innerHTML=(gen||esPdf)?'Visita':'Mi empresa';
  document.getElementById('plLbId').textContent=(gen||esPdf)?'ID':'ID PS';
  document.getElementById('plBoxId').style.display=gen?'none':''; // la planilla general no muestra el ID
  document.getElementById('plFotoSec').style.display=fotoModo()==='no'?'none':'';
  const conC=!!pdfConCampos(); // planilla PDF con campos propios: no se muestran las irregularidades de la oficial
  document.getElementById('plTitA').textContent=TIT_A;
  document.getElementById('plTitA').style.display=CN.length?'':'none';
  document.getElementById('plTitB').textContent=TIT_B;
  document.getElementById('plTitB').style.display=VN.length?'':'none';
  document.getElementById('plCarga').innerHTML=CN.map((n,i)=>
    `<div class="plr${plC['c'+i]?' on':''}" onclick="plT('c${i}',this)"><div class="plrn">${escapeHtml(n)}</div><div class="plck"><span class="plx">✕</span></div></div>`
  ).join('');
  ['plTitA','plCarga','plTitB','plVenta'].forEach(i=>{const e=document.getElementById(i);if(e)e.style.display=conC?'none':e.style.display;});
  document.getElementById('plVenta').innerHTML=VN.map((n,i)=>
    `<div class="plr${plC['v'+i]?' on':''}" onclick="plT('v${i}',this)"><div class="plrn">${escapeHtml(n)}</div><div class="plck"><span class="plx">✕</span></div></div>`
  ).join('');

  { const b=borradorDe(id,pl); if(b) Object.keys(b.plC||{}).forEach(k=>{plC[k]=true;}); pintarCamposExtra(b&&!(pl&&pl.fecha)?{extra:b.extra}:pl); }
  document.getElementById('plF').value=(pl&&pl.fecha)||hoy();
  document.getElementById('plH').value=(pl&&pl.hora)||ahora();
  ubiAlAbrir(p,pl);
  document.getElementById('plI').value=p.id||'';
  document.getElementById('plD').value=p.dir||'';
  document.getElementById('plR').value=(pl&&pl.rubro)||(typeof rubroSoloDePunto==='function'?rubroSoloDePunto(p):'')||p.tipo||'';
  document.getElementById('plO').value=(pl&&pl.obs)||'';
  borradorRestaurar(id,pl);

  // foto
  fotoData=(pl&&pl.foto)||null;
  const fp=document.getElementById('fotoPrev');
  document.getElementById('fotoBtnLbl').style.display=fotoData?'none':'block';
  fp.style.display=fotoData?'block':'none';
  if(fotoData)fp.src=fotoData;
  document.getElementById('fotoOk').style.display=fotoData?'block':'none';
  document.getElementById('fotoQuit').style.display=fotoData?'block':'none';

  // Con Drive conectado el botón también envía: se llama "Enviar"
  const bg=document.getElementById('btnGuardarVisita');
  const bs=document.getElementById('btnSoloGuardar');
  if(bs) bs.style.display=drv.connected?'':'none'; // sin Drive, el botón principal ya solo guarda
  if(bg) bg.innerHTML=drv.connected?(v.done?IC('cloud')+' Reenviar':IC('cloud')+' Enviar visita'):IC('save')+' Guardar visita';

  const bd=document.getElementById('btnDesmarcar');
  if(bd) bd.style.display=v.done?'':'none'; // solo si ya estaba marcada como hecha

  document.getElementById('ov').classList.add('show');
  document.body.style.overflow='hidden';
}

function plT(k,el){plC[k]=!plC[k];el.classList.toggle('on',plC[k]);}

async function loadFoto(input){
  const file=input.files[0];if(!file)return;
  showToast('Procesando foto...');
  try{
    fotoData=await sellarFoto(await comprimirFoto(file),puntos.find(x=>x.id===curId)); // con fecha, hora y ubicación
  }catch(e){
    // si el navegador no puede achicarla, se usa la original
    fotoData=await new Promise(res=>{const r=new FileReader();r.onload=ev=>res(ev.target.result);r.readAsDataURL(file);});
  }
  const fp=document.getElementById('fotoPrev');fp.src=fotoData;fp.style.display='block';
  document.getElementById('fotoBtnLbl').style.display='none';
  document.getElementById('fotoOk').style.display='block';
  document.getElementById('fotoQuit').style.display='block';
  showToast('Foto cargada ✓');
  input.value='';
}

function quitarFoto(){
  fotoData=null;
  document.getElementById('fotoPrev').style.display='none';
  document.getElementById('fotoPrev').src='';
  document.getElementById('fotoBtnLbl').style.display='block';
  document.getElementById('fotoOk').style.display='none';
  document.getElementById('fotoQuit').style.display='none';
}

// PDF activo: la planilla elegida como predeterminada en Configuración, o la de la empresa (si la cuenta la tiene)
async function pdfParaVisita(){
  if(modoPlanilla()==='general') return {b64:'GENERAL',nombre:'Planilla_General.pdf'};
  const plDef = plDefId && planillas.find(x=>x.id===plDefId);
  if(plDef) return {b64:plDef.b64,nombre:(plDef.nombre||'planilla')+'.pdf'};
  try{ return {b64:await miPlanillaB64(),nombre:'Planilla_Verificaciones.pdf'}; }
  catch(e){console.error('planilla de la empresa:',e);return {b64:null,nombre:'Planilla_Verificaciones.pdf'};}
}

// Deja el punto como si nunca se hubiera visitado (vuelve a "pendiente", sin color en el mapa)
function desmarcarHecha(id){
  delete visits[id];dpReportarVisita(id);
  fotoDel(id);fotosEnIDB.delete(String(id));
  guardarVisits();
  closeOv();renderV();updStats();
  if(typeof mapa!=='undefined'&&mapa) renderMapa(true);
  showToast('Quedó como no visitada ↩');
  triggerAutosave();
}
function confirmarDesmarcar(){
  confirm2('¿Dejar este punto como NO visitado? Se borra la planilla y la foto guardadas en la app (lo que ya se envió a tu Drive no se borra).',function(){desmarcarHecha(curId);});
}

async function guardarVisita(soloGuardar,confirmado){
  // Editando una visita ya hecha y sin nada marcado ni escrito: probablemente se marcó por error
  const yaHecha=visits[curId]&&visits[curId].done;
  if(yaHecha&&!confirmado&&!Object.values(plC).some(Boolean)&&!document.getElementById('plO').value.trim()&&!fotoData&&!Object.values(plExtra).some(Boolean)){
    mostrarDlgEnvio('No hay nada marcado en la planilla, ni observaciones ni foto.\n\n¿Esta visita no se hizo (por ejemplo, te confundiste de dirección)?',[
      {txt:'↩ Sí, dejarla como no visitada',cls:'ba',fn:()=>desmarcarHecha(curId)},
      {txt:'No, guardarla como hecha (sin irregularidades)',cls:'bd',fn:()=>guardarVisita(soloGuardar,true)},
      {txt:'Volver a la planilla',cls:'bd'}
    ]);
    return;
  }
  const chC=CN.map((_,i)=>!!plC['c'+i]);
  const chV=VN.map((_,i)=>!!plC['v'+i]);
  const ti=chC.filter(Boolean).length+chV.filter(Boolean).length;
  if(fotoModo()==='no') fotoData=null;
  if(faltaCampoObligatorio()) return;
  const previa=visits[curId]&&visits[curId].planilla; // si se está editando una visita ya hecha, se conserva su fecha y hora
  if(!visits[curId])visits[curId]={};
  let pdfActivoB64 = null, pdfActivoNombre = 'Planilla_Verificaciones.pdf';
  if(drv.connected&&!soloGuardar){ const r=await pdfParaVisita(); pdfActivoB64=r.b64; pdfActivoNombre=r.nombre; }
  visits[curId]={done:true,planilla:{
    chC,chV,ti,extra:{...plExtra},extraDef:camposActivos().map(c=>({id:c.id,tipo:c.tipo,etiqueta:c.etiqueta,pos:c.pos||'final',irregular:!!c.irregular,cierra:!!c.cierra})),itemsC:CN.slice(),itemsV:VN.slice(),titA:TIT_A,titB:TIT_B,cierra:camposActivos().some(c=>c.tipo==='tilde'&&c.cierra&&plExtra[c.id]==='Sí'),obs:document.getElementById('plO').value,
    rubro:document.getElementById('plR').value,
    foto:fotoData,fecha:previa?previa.fecha:hoy(),hora:previa?previa.hora:ahora(),
    ...ubiParaVisita(puntos.find(x=>x.id===curId),previa),
    driveFotoUrl:null,drivePdfUrl:null,
  }};
  guardarVisits();borradorBorrar();
  if(fotoData){ const idv=curId; guardarFotoSegura(idv,fotoData).then(ok=>{if(ok)guardarVisits();}); }
  else{ fotoDel(curId); fotosEnIDB.delete(String(curId)); }
  eqReportarVisita(curId);dpReportarVisita(curId);
  renderV();updStats();if(typeof proxActualizar==='function') proxActualizar();closeOv();showToast(soloGuardar?'Visita guardada (sin enviar) ✓':'Visita guardada ✓');

  // Enviar a Drive; si no se puede, queda pendiente y se avisa
  const idv=curId;
  const punto = puntos.find(p=>p.id===idv);
  if(soloGuardar){
    // solo guardada en la app: no se envía ni queda pendiente (al finalizar la jornada se avisa)
    visits[idv].envio={estado:'local',ts:Date.now(),local:false};
    guardarVisits();renderV();
    if(!drv.connected) mostrarDlgEnvio('Visita guardada en la app. ¿Querés guardar también el PDF y la foto en el celular?',[
      {txt:'Guardar en el celular',cls:'ba',fn:()=>guardarEnCelular([idv])},
      {txt:'Más tarde',cls:'bd'}
    ]);
  }else if(punto){
    if(drv.connected){
      subirVisitaADrive(punto, visits[idv], pdfActivoB64, pdfActivoNombre)
        .then(ok=>{if(!ok)avisarNoEnviado(idv);})
        .catch(e=>{console.error('Error subiendo a Drive:',e);marcarEnvio(idv,'pendiente','Error de envío');avisarNoEnviado(idv);});
    }else{
      marcarEnvio(idv,'pendiente','Sin conexión con Drive');
      avisarNoEnviado(idv);
    }
  }
  // Autosave de jornada
  triggerAutosave();
}

function closeOv(){
  document.getElementById('ov').classList.remove('show');
  document.body.style.overflow='';
  if(typeof _updPendiente!=='undefined'&&_updPendiente) setTimeout(()=>mostrarCartelActualizacion(_updPendiente),250);
  else if(typeof _envioOkPendiente!=='undefined'&&_envioOkPendiente){
    const lista=_envioOkPendiente;_envioOkPendiente=null;
    setTimeout(()=>avisarEnvioCompletoDrive(lista),250);
  }
}
// Cerrar la planilla con ESC (en PC)
/* (se ejecuta al final, en js/99-arranque.js) */

// Copiar los campos de otra planilla (para planillas parecidas: no se prepara una por una)
let _cpDest=null;
function cpAbrir(id){
  _cpDest=id;const dest=planillas.find(p=>p.id===id);
  const fuentes=planillas.filter(p=>p.id!==id&&p.campos&&p.campos.length);
  document.getElementById('cpTxt').textContent='Elegí de cuál planilla copiar los campos para «'+dest.nombre+'».'+(dest.campos&&dest.campos.length?' Los que tiene ahora se reemplazan.':'')+' Después podés ajustarlos en Campos.';
  document.getElementById('cpLista').innerHTML=fuentes.map(p=>`<button type="button" class="cp-f" data-id="${escapeHtml(p.id)}" onclick="cpHacer(this.dataset.id)"><span class="aj-i">${IC("file")}</span><span><b>${escapeHtml(p.nombre)}</b><small>${p.campos.length} campos</small></span></button>`).join('');
  document.getElementById('cpDlg').classList.add('show');
}
function cpCerrar(){document.getElementById('cpDlg').classList.remove('show');}
function cpHacer(idOrigen){
  const o=planillas.find(p=>p.id===idOrigen),d=planillas.find(p=>p.id===_cpDest);if(!o||!d) return;
  let n=0;d.campos=o.campos.map(c=>({...c,id:'c'+Date.now().toString(36)+(n++)}));
  // las sumas que apuntan a otros campos se reenlazan a las copias
  const mapa={};o.campos.forEach((c,i)=>{mapa[c.id]=d.campos[i].id;});
  d.campos.forEach(c=>{if(Array.isArray(c.suma)) c.suma=c.suma.map(x=>mapa[x]||x);});
  delete d.firma;lsSet(SK.planillas,planillas);cpCerrar();renderPlanillas();
  showToast('Campos copiados ✓ ('+d.campos.length+')');
}

// Borrador: lo que se escribe a mitad de una visita se guarda solo, por si se cierra o se recarga la app
let _borT=null;
function borradorGuardar(){
  if(!curId||!document.getElementById('ov').classList.contains('show')) return;
  lsSet('sube:borrador',{id:curId,ts:Date.now(),obs:document.getElementById('plO').value,extra:plExtra,plC});
}
function borradorDe(id,pl){
  const b=lsGet('sube:borrador');
  if(!b||b.id!==id||Date.now()-b.ts>24*3600*1000) return null;
  if(pl&&pl.fecha) return null; // la visita ya estaba guardada: se abre la guardada
  return b;
}
function borradorRestaurar(id,pl){
  const b=borradorDe(id,pl);if(!b) return;
  if(b.obs) document.getElementById('plO').value=b.obs;
  showToast('Recuperé lo que habías escrito ✓');
}
function borradorBorrar(){lsDel('sube:borrador');}
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('#ov')){clearTimeout(_borT);_borT=setTimeout(borradorGuardar,500);}},true);
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#ov .plr, #ov .sc-f, #ov .sc-chip, #ov .plsino')){clearTimeout(_borT);_borT=setTimeout(borradorGuardar,500);}},true);
