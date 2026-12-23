// Lista de visitas e historial
// ── RENDER VISITAS (con filtro: 'ruta' = todas las de ruta, 'hechas', 'pend')
// (filtroV ya declarado arriba)

function setFiltroV(f){
  // Tocar el mismo filtro NO lo apaga: queda en ese filtro. Para "ver todas" se toca "En ruta".
  filtroV = f;
  // Actualizar visual de las cards
  document.querySelectorAll('.sc[data-flt]').forEach(el=>{
    el.classList.toggle('act', el.dataset.flt===f);
  });
  renderV();
}

function renderV(){
  renderPendientes();
  const enRuta=puntos.filter(p=>sel.has(p.id));
  if(ordenRuta.length){const o=new Map(ordenRuta.map((id,i)=>[id,i]));enRuta.sort((a,b)=>(o.has(a.id)?o.get(a.id):1e9)-(o.has(b.id)?o.get(b.id):1e9));}
  const vEmpty=document.getElementById('vEmpty');
  const vlist=document.getElementById('vlist');
  const fltInfo=document.getElementById('fltInfoV');
  document.getElementById('t1').classList.toggle('sin-ruta',!enRuta.length);
  if(!enRuta.length){
    document.getElementById('vEmptyTx').textContent=puntos.length?'Todavía no elegiste a quién visitar. Marcá los puntos de tu ruta.':'Acá vas a ver las visitas del día. Primero cargá tus puntos.';
    document.getElementById('vEmptyBt').textContent=puntos.length?'Elegir puntos':'Cargar mis puntos';
    vEmpty.style.display='block';vlist.innerHTML='';
    if(fltInfo)fltInfo.style.display='none';
    return;
  }
  vEmpty.style.display='none';

  // Asegurar visual de filtro activa al renderizar
  document.querySelectorAll('.sc[data-flt]').forEach(el=>{
    el.classList.toggle('act', el.dataset.flt===filtroV);
  });

  // Aplicar filtro (manteniendo índice original del orden de ruta para numeración)
  const indexados = enRuta.map((p,i)=>({p, i:i+1}));
  let filtradas;
  if(filtroV==='hechas'){
    filtradas = indexados.filter(x => visits[x.p.id] && visits[x.p.id].done);
  }else if(filtroV==='pend'){
    filtradas = indexados.filter(x => !(visits[x.p.id] && visits[x.p.id].done));
  }else{
    filtradas = indexados; // 'ruta' = todas
  }

  // Mostrar info del filtro activo (excepto cuando son "todas")
  if(fltInfo){
    if(filtroV==='hechas' || filtroV==='pend'){
      const lbl = filtroV==='hechas' ? '<svg class="ico" style="vertical-align:-2px"><use href="#i-check"/></svg> Solo hechas' : '<svg class="ico" style="vertical-align:-2px"><use href="#i-hourglass"/></svg> Solo pendientes';
      fltInfo.innerHTML = `${lbl} · mostrando <strong style="color:var(--text)">${filtradas.length}</strong> de ${enRuta.length}<span class="clr" onclick="setFiltroV('ruta')">Ver todas</span>`;
      fltInfo.style.display='block';
    }else{
      fltInfo.style.display='none';
    }
  }

  // Empty state del filtro
  if(!filtradas.length){
    vlist.innerHTML = `<div class="empty" style="padding:24px 14px"><span class="ei">${IC(filtroV==='hechas'?'check-circle':'hourglass')}</span><p>No hay visitas ${filtroV==='hechas'?'completadas':'pendientes'} todavía.</p></div>`;
    return;
  }

  // En "En ruta" van primero las que faltan; las terminadas quedan abajo. El número sigue siendo el del recorrido.
  const terminada=x=>!!(visits[x.p.id]&&visits[x.p.id].done);
  const faltan=filtradas.filter(x=>!terminada(x)),listas=filtradas.filter(terminada);
  const corte=faltan.length&&listas.length?listas[0]:null;
  filtradas=[...faltan,...listas];
  vlist.innerHTML=filtradas.map(({p,i})=>{
    const v=visits[p.id]||{};const pl=v.planilla;
    const irregs=irregsDe(pl);
    return `${corte&&corte.p.id===p.id?'<div class="v-corte">Terminadas · '+listas.length+'</div>':''}<div class="vi${v.done?' dn':''}${(!p.lat&&!v.done)?' geo-err':''}">
      <div class="vh">
        <div class="vnum ${v.done?'vd':'vp'}">${i}</div>
        <div class="vb">
          <div class="va">${escapeHtml(titPunto(p))}${!p.lat?' <span class="geo-tag err" style="vertical-align:middle"><svg class="ico" style="vertical-align:-2px"><use href="#i-alert"/></svg> Sin mapa</span>':''}</div>
          <div class="vid2">${escapeHtml([subPunto(p),idVisible(p.id)?'ID: '+p.id:''].filter(Boolean).join(' · '))}</div>
          ${p.obs?`<div class="obs-corta" style="font-size:12px;color:var(--text-mute)">${escapeHtml(p.obs)}</div>`:''}
          ${pl&&!v.noVisitado?`<div style="font-size:12px;color:#10b981;margin-top:4px">${IC("file")} ${irregs.length||'Sin'} irregularidad${irregs.length!==1?'es':''}${irregs.length?': '+escapeHtml(irregs.join(', ')):''}</div>`:''}
          ${pl&&pl.obs?`<div class="obs-corta" style="font-size:12px;color:var(--text-mute);margin-top:2px">${IC("edit")} ${escapeHtml(pl.obs)}</div>`:''}
        </div>
        ${v.done
          ?`<button class="vst ${estadoVisita(p.id)==='ok'?'vsd':(estadoVisita(p.id)==='no'?'vsn':'vsr')} vbtn" data-id="${escapeHtml(p.id)}" onclick="openPl(this.dataset.id)" aria-label="Abrir la planilla para modificarla">${estadoVisita(p.id)==='ok'?'<svg class="ico" style="vertical-align:-2px"><use href="#i-check"/></svg> Hecha ›':(estadoVisita(p.id)==='cerrado'?'✕ Cerrado ›':'✕ No visitada ›')}</button>`
          :`<span class="vst vsp">Pendiente</span>`}
      </div>
      ${!v.done?`<div class="v-bts">
        <button class="sm smb" data-id="${escapeHtml(p.id)}" onclick="openPl(this.dataset.id)"><svg class="ico" style="vertical-align:-2px"><use href="#i-list"/></svg> Planilla</button>
        <button class="sm smh" data-id="${escapeHtml(p.id)}" onclick="markDone(this.dataset.id)"><svg class="ico" style="vertical-align:-2px"><use href="#i-check"/></svg> Hecha</button>
        <button class="sm smh" data-id="${escapeHtml(p.id)}" onclick="marcarNoVisitado(this.dataset.id)">${IC("ban")} No se visitó</button>
      </div>`:`<div style="font-size:12px;color:${v.noVisitado?'var(--text-mute)':'#10b981'};margin-top:6px">${v.noVisitado?'No se visitó':'<svg class="ico" style="vertical-align:-2px"><use href="#i-check-circle"/></svg> Completada · '+(pl?escapeHtml(pl.fecha)+' '+escapeHtml(pl.hora):'')}${v.envio&&v.envio.estado==='pendiente'?' · <span style="color:#f59e0b">'+IC('cloud')+' Sin enviar'+(v.envio.local?' (copia en el celular)':'')+'</span>':''}</div>`}
    </div>`;
  }).join('');
}

// Un punto de la ruta que no se pudo visitar: queda en rojo en el mapa y en rojo en el Excel
function marcarNoVisitado(id){
  confirm2('¿Marcar este punto como NO visitado? Queda en rojo en el mapa y en el Excel.',function(){
    visits[id]={...(visits[id]||{}),done:true,noVisitado:true};
    guardarVisits();
    if(typeof eqReportarVisita==='function') eqReportarVisita(id);
    if(typeof dpReportarVisita==='function') dpReportarVisita(id);
    renderV();updStats();
    if(typeof mapa!=='undefined'&&mapa&&typeof renderMapa==='function') renderMapa(true);
    if(typeof proxActualizar==='function') proxActualizar();
    showToast('Marcado como no visitado');
    triggerAutosave();
  });
}

function markDone(id){
  if(!visits[id])visits[id]={};
  visits[id].done=true;if(!visits[id].fecha) visits[id].fecha=hoy();
  guardarVisits();
  if(typeof eqReportarVisita==='function') eqReportarVisita(id);
  if(typeof dpReportarVisita==='function') dpReportarVisita(id);
  renderV();updStats();
  if(typeof mapa!=='undefined'&&mapa&&typeof renderMapa==='function') renderMapa(true);
  if(typeof proxActualizar==='function') proxActualizar();
  showToast('Marcada como hecha ✓');
  triggerAutosave();
}

// ── HISTORIAL
// Visitas verificadas de una jornada (hechas + cerradas), también en las guardadas con versiones anteriores.
// No cuenta las que mandó el compañero de dupla sobre puntos que no son de esa jornada: son repetidas de otra anterior.
function visitasDeJornada(h){
  const ids=new Set(((h&&h.puntos)||[]).map(p=>String(p.id)));
  return Object.entries((h&&h.visits)||{}).filter(([id,v])=>v&&v.done&&!v.noVisitado&&(!v.remoto||ids.has(String(id))));
}
function verificadasDe(h){
  return Object.keys((h&&h.visits)||{}).length?visitasDeJornada(h).length:((h&&h.hechos)||0);
}
const fechaDeVisita=(v,h)=>repFecha((v.planilla&&v.planilla.fecha)||v.fecha||(h&&h.fecha));
const diaLargo=d=>{const t=d.toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long',...(d.getFullYear()!==new Date().getFullYear()?{year:'numeric'}:{})}).replace(',','');return t.charAt(0).toUpperCase()+t.slice(1);};
const diaCorto=d=>d.getDate()+'/'+(d.getMonth()+1);
const nVis=n=>n+(n===1?' visita':' visitas');
function renderH(){
  if(typeof renderReporte==='function') renderReporte();
  const hlist=document.getElementById('hlist'),hEmpty=document.getElementById('hEmpty'),btnBH=document.getElementById('btnBorrarHist');
  hEmpty.style.display=historial.length?'none':'block';btnBH.style.display=historial.length?'':'none';
  // la jornada de ahora todavía no está en el historial: se muestra aparte para que no parezca perdida
  const enRuta=puntos.filter(p=>sel.has(p.id)),hechas=enRuta.filter(p=>['ok','cerrado'].includes(estadoVisita(p.id))).length;
  const curso=hechas&&!(typeof esEjemplo==='function'&&esEjemplo())?`<div class="hi-curso"><span class="hi-pt" aria-hidden="true"></span><div><b>Jornada en curso</b><small>${hechas} de ${nVis(enRuta.length)}. Se guarda acá cuando toques «Finalizar jornada».</small></div></div>`:'';
  if(!historial.length){hlist.innerHTML=curso;return;}
  hlist.innerHTML=curso+`<div class="hi-sub">Jornadas guardadas <span>${historial.length}</span></div>`+historial.map((h,i)=>{
    const open=histOpenIdx===i,vis=visitasDeJornada(h),n=verificadasDe(h),f=repFecha(h.fecha)||new Date();
    // una jornada puede juntar varios días si no se finalizó antes
    const dias=[...new Set(vis.map(([,v])=>+(fechaDeVisita(v,h)||f)))].sort((a,b)=>a-b);
    const varios=dias.length>1?`Hechas en ${dias.length} días, del ${diaCorto(new Date(dias[0]))} al ${diaCorto(new Date(dias[dias.length-1]))}`:(dias.length&&dias[0]!==+f?'Hechas el '+diaCorto(new Date(dias[0])):'');
    const rows=!open?'':(h.puntos||[]).map(p=>{
      const v=h.visits&&h.visits[p.id]||{},pl=v.planilla,irregs=irregsDe(pl);
      const est=v.noVisitado||visitaCerrada(pl)?['ban','rojo',v.noVisitado?'No visitada':'Cerrado']:(v.done?['check','verde','Hecha']:['clock','','Pendiente']);
      const cuando=v.done?fechaDeVisita(v,h):null;
      return `<div class="hi-v"><span class="hi-e ${est[1]}">${IC(est[0],'vertical-align:0')}</span><div>
          <b>${escapeHtml(titPunto(p))}</b>${subPunto(p)?`<small>${escapeHtml(subPunto(p))}</small>`:''}
          <small>${est[2]}${cuando?' · '+diaCorto(cuando)+(pl&&pl.hora?' '+escapeHtml(pl.hora):''):''}</small>
          ${irregs.length?`<small class="hi-irr">${escapeHtml(irregs.join(', '))}</small>`:''}
          ${pl&&pl.obs?`<small class="obs-corta">${escapeHtml(pl.obs)}</small>`:''}</div></div>`;
    }).join('');
    return `<div class="hi-j${open?' ab':''}">
      <button type="button" class="hi-c" aria-expanded="${open}" onclick="toggleHist(${i})">
        <span class="hi-f" aria-hidden="true"><b>${f.getDate()}</b>${f.toLocaleDateString('es-AR',{month:'short'}).replace('.','')}</span>
        <span class="hi-t"><b>${diaLargo(f)}</b><small>${n} de ${nVis(+h.total||n)}${h.hora?' · guardada '+escapeHtml(h.hora):''}</small>${varios?`<small class="hi-dias">${varios}</small>`:''}</span>
        <svg class="ico hi-fl" aria-hidden="true"><use href="#i-arrow-right"/></svg>
      </button>
      ${open?`<div class="hi-d">${rows}
        <button type="button" class="btn ba" onclick="reabrirJornada(${i})">Volver a abrir esta jornada</button>
        <button type="button" class="du-sal" onclick="borrarJornada(${i})">Borrar esta jornada</button></div>`:''}
    </div>`;
  }).join('');
}

function toggleHist(i){histOpenIdx=histOpenIdx===i?null:i;renderH();}

function aplicarJornadaHistorial(h){
  puntos=JSON.parse(JSON.stringify(h.puntos||[]));
  sel=new Set(Array.isArray(h.sel)?h.sel.map(String):puntos.map(p=>String(p.id)));
  ordenRuta=Array.isArray(h.orden)?h.orden.map(String):[];
  if(typeof inicioId!=='undefined'){
    inicioId=h.inicioId||null;
    if(inicioId) lsSet('sube:inicio',inicioId); else lsDel('sube:inicio');
  }
  visits=JSON.parse(JSON.stringify(h.visits||{}));
  // el historial no guarda fotos: se vacían las de la otra jornada para que no aparezcan en un punto con el mismo ID
  fotosClear();fotosEnIDB.clear();
  Object.values(visits).forEach(v=>{if(v&&v.planilla){delete v.planilla.foto;v.planilla.tieneFoto=false;}});
  lsSet(SK.puntos,puntos);lsSet(SK.sel,[...sel]);lsSet(SK_ORDEN,ordenRuta);guardarVisits();
  if(typeof borradorBorrar==='function') borradorBorrar();
  renderP();renderV();updStats();renderH();
  if(typeof mapa!=='undefined'&&mapa&&typeof renderMapa==='function') renderMapa();
  if(typeof proxActualizar==='function') proxActualizar();
  if(typeof renderPerfilBtn==='function') renderPerfilBtn();
  triggerAutosave();
  showToast('Jornada del '+(h.fecha||'')+' abierta ✓');
  if(typeof showTab==='function') showTab(1);
}

function reabrirJornada(i){
  const h=historial[i];
  if(!h||!(h.puntos&&h.puntos.length)){showToast('Esta jornada no tiene puntos para abrir',true);return;}
  const sinSubir=visitasSinSubir().length;
  const hayActiva=puntos.length>0||Object.keys(visits).length>0;
  if(hayActiva){
    mostrarDlgEnvio(
      'Ya tenés una jornada en curso ('+puntos.length+' punto'+(puntos.length===1?'':'s')+').\n\n¿Qué querés hacer antes de volver a abrir la del '+h.fecha+' '+(h.hora||'')+'?'+(sinSubir?'\n\n⚠️ Hay '+sinSubir+' visita'+(sinSubir===1?'':'s')+' sin subir a Drive: al cambiar de jornada se borran sus fotos.':''),
      [
        ...(sinSubir?[{txt:'📁 Guardar en el celular primero',cls:'ba',fn:()=>guardarEnCelular(visitasSinSubir())}]:[]),
        {txt:'💾 Guardar la actual en Historial y abrir esa',cls:'ba',fn:()=>{
          const copia=JSON.parse(JSON.stringify(h));
          const act=typeof crearEntradaHistorial==='function'?crearEntradaHistorial():{
            fecha:hoy(),hora:ahora(),puntos:JSON.parse(JSON.stringify(puntos)),sel:[...sel],
            orden:ordenRuta.slice(),visits:visitsSinFotos(visits),total:puntos.length,
            hechos:Object.values(visits).filter(v=>v&&v.done).length,completa:true
          };
          historial=[act,...historial].slice(0,MAX_HISTORIAL);lsSet(SK.historial,historial);
          aplicarJornadaHistorial(copia);
        }},
        {txt:'Reemplazar la actual sin guardar',cls:'bd',fn:()=>aplicarJornadaHistorial(h)},
        {txt:'Cancelar',cls:'bd'}
      ]
    );
    return;
  }
  confirm2('¿Volver a abrir la jornada del '+h.fecha+' '+(h.hora||'')+' ('+h.puntos.length+' puntos)? Seguirá guardada también en el Historial.',()=>aplicarJornadaHistorial(h));
}

function borrarJornada(i){
  confirm2('¿Borrar esta jornada del historial?',function(){
    historial=historial.filter((_,j)=>j!==i);
    lsSet(SK.historial,historial);
    histOpenIdx=null;renderH();showToast('Jornada borrada ✓');
  });
}

function borrarHistorial(){
  confirm2('¿Borrar TODO el historial? No se puede deshacer.',function(){
    historial=[];lsDel(SK.historial);renderH();showToast('Historial borrado ✓');
  });
}
