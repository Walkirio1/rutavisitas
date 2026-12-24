// Planilla general de la app (sin marca de empresa, editable) y elección de la planilla en uso
// Modos: 'general' (la de la app) · 'sube' (la de la empresa, solo en las cuentas que la tienen) · 'pdf' (un PDF cargado por el usuario, mismo formato que la oficial)
const SK_PLTPL='sube:plantilla', SK_PLMODO='sube:plmodo';
const PLANTILLA_BASE={
  titulo:'Planilla de visita',
  foto:'aparte', // 'aparte' (archivo propio) · 'planilla' (dentro del PDF) · 'no'
  secA:{nombre:'¿Hubo algún problema?',items:['Local cerrado','Dirección inexistente','No me atendieron','Otro problema']},
  secB:{nombre:'Para avisar',items:['Hay que volver']},
  campos:[ // campos adicionales: {id,tipo,etiqueta,obligatorio,opciones} (ver js/20-campos.js)
    {id:'b_atendio',tipo:'texto',etiqueta:'¿Quién atendió?',obligatorio:false},
    {id:'b_firma',tipo:'firma',etiqueta:'Firma',obligatorio:false,pos:'final'}
  ]
};
// Modelos para empezar: se pueden cambiar enteros después
const MODELOS_PLANILLA=[
  {n:'Visita simple',d:'Problemas, quién atendió y firma',t:PLANTILLA_BASE},
  {n:'Control de comercio',d:'Cartelería, servicio, stock y cobros',t:{titulo:'Control de comercio',foto:'aparte',
    secA:{nombre:'Irregularidades del local',items:['Domicilio inexistente','Local cerrado','No atiende / sin responsable','Sin cartelería','Sin servicio','Cobro adicional','Otra irregularidad']},
    secB:{nombre:'Otras observaciones',items:['Sin stock','Otro']},campos:[]}},
  {n:'Visita a domicilio',d:'Entregas, encuestas o relevamientos',t:{titulo:'Visita a domicilio',foto:'aparte',
    secA:{nombre:'No se pudo hacer porque',items:['Domicilio inexistente','No había nadie','No quiso atender']},secB:{nombre:'',items:[]},
    campos:[{tipo:'texto',etiqueta:'Nombre y apellido'},{tipo:'numero',etiqueta:'Teléfono'},{tipo:'si_no',etiqueta:'¿Hay que volver?'},{tipo:'firma',etiqueta:'Firma',pos:'final'}]}},
  {n:'Mantenimiento',d:'Trabajo hecho, estado y repuestos',t:{titulo:'Orden de mantenimiento',foto:'planilla',
    secA:{nombre:'Problemas encontrados',items:['Lugar cerrado','Equipo roto','Falta un repuesto']},secB:{nombre:'',items:[]},
    campos:[{tipo:'texto',etiqueta:'Trabajo realizado'},{tipo:'opciones',etiqueta:'¿Cómo quedó?',opciones:['Funcionando','Con fallas','Sin arreglar']},{tipo:'texto',etiqueta:'Repuestos usados'},{tipo:'firma',etiqueta:'Firma del cliente',pos:'final'}]}},
  {n:'En blanco',d:'Armala desde cero',t:{titulo:'Mi planilla',foto:'aparte',secA:{nombre:'',items:[]},secB:{nombre:'',items:[]},campos:[]}}
];
let _plVista=null; // mientras se arma la vista previa del editor, se usa la planilla sin guardar
function plantilla(){
  if(_plVista) return _plVista;
  const t=lsGet(SK_PLTPL);
  return t&&t.secA&&t.secB?t:JSON.parse(JSON.stringify(PLANTILLA_BASE));
}
function modoPlanilla(){
  if(plDefId&&planillas.some(x=>x.id===plDefId)) return 'pdf';
  const m=lsGet(SK_PLMODO)||'general';
  return m==='sube'&&tieneMiPlanilla()===false?'general':m;
}
// Ajusta las listas que usan el formulario, el Excel y el PDF según la planilla en uso
function aplicarPlantilla(){
  if(!lsGet(SK_PLMODO)){
    // primera vez: quien ya usaba la app sigue con la oficial; quien empieza de cero arranca con la general
    const usaba=localStorage.getItem('sube:puntos')||localStorage.getItem('sube:historial')||localStorage.getItem('sube:drvon');
    lsSet(SK_PLMODO,usaba?'sube':'general');
  }
  if(modoPlanilla()==='general'){
    const t=plantilla();
    CN=t.secA.items.slice();VN=t.secB.items.slice();TIT_A=t.secA.nombre;TIT_B=t.secB.nombre;
  }else if(pdfConCampos()){
    CN=[];VN=[]; // el formulario sale de los campos marcados en la planilla PDF
  }else{
    CN=CN_SUBE.slice();VN=VN_SUBE.slice();TIT_A='Irregularidad de Carga';TIT_B='Irregularidad en la Venta';
  }
}
// Dónde va la foto de la visita (solo la planilla general lo permite elegir; las otras la mandan aparte)
function fotoModo(){
  if(modoPlanilla()==='general') return plantilla().foto||'aparte';
  const pc=pdfConCampos();
  return pc&&pc.campos.some(c=>c.tipo==='foto')?'planilla':'aparte'; // planilla PDF con un recuadro de foto: la foto va adentro
}
function nombrePlanillaActiva(){
  const m=modoPlanilla();
  if(m==='general') return 'general de la app';
  if(m==='pdf'){const p=planillas.find(x=>x.id===plDefId);return (p&&p.nombre)||'mi planilla';}
  return 'de mi empresa';
}
function setPlModo(m){
  plDefId=null;lsDel(SK.plDef);lsSet(SK_PLMODO,m);
  aplicarPlantilla();renderPlanillas();showToast('Planilla en uso actualizada ✓');
}
// Irregularidades marcadas en una visita; usa los nombres guardados con la visita (así editar la planilla no cambia visitas viejas)
function irregsDe(pl){
  if(!pl) return [];
  const a=pl.itemsC||CN,b=pl.itemsV||VN;
  const tild=(pl.extraDef||[]).filter(c=>c.tipo==='tilde'&&(c.irregular||c.cierra)&&pl.extra&&pl.extra[c.id]==='Sí').map(c=>c.etiqueta); // solo las casillas que el usuario marcó como irregularidad
  return a.filter((_,i)=>pl.chC&&pl.chC[i]).concat(b.filter((_,i)=>pl.chV&&pl.chV[i])).concat(tild);
}

// ── EDITOR
// La planilla se edita sobre una hoja parecida al PDF: se toca un texto y se cambia ahí mismo
let _plEd=null,_plEdAntes=[],_plEdIni='';
const PE_TIPOS=[
  ['casilla','☑','Casilla para tildar','Ej.: Local cerrado'],
  ['texto','Aa','Texto','Para escribir algo. Ej.: Nombre de quien atendió'],
  ['numero','123','Número','Ej.: Cantidad, importe, teléfono'],
  ['si_no','Sí/No','Sí o No','Una pregunta con dos respuestas'],
  ['opciones','A·B','Elegir de una lista','Ej.: Bueno, regular, malo'],
  ['fecha','31','Fecha','Ej.: Próxima visita'],
  ['firma','✍','Firma','Se firma con el dedo en la pantalla']
];
const PE_FOTO={aparte:'Va en un archivo aparte',planilla:'Va adentro del PDF',no:'Sin foto'};
const peClon=x=>JSON.parse(JSON.stringify(x));
function editarPlantilla(){
  _plEd=peClon(plantilla());_plEd.campos=_plEd.campos||[];_plEdAntes=[];_plEdIni=JSON.stringify(_plEd);
  peMasCerrar();pintarEditorPlantilla();
  document.getElementById('plEditDlg').classList.add('show');
  document.getElementById('peCuerpo').scrollTop=0;
}
// Todo cambio pasa por acá: guarda cómo estaba antes, para poder deshacerlo
function peCambiar(fn,sinPintar){
  const antes=JSON.stringify(_plEd);fn(_plEd);
  if(JSON.stringify(_plEd)===antes) return;
  _plEdAntes.push(antes);if(_plEdAntes.length>50) _plEdAntes.shift();
  if(sinPintar) document.getElementById('peDeshacer').disabled=false;else pintarEditorPlantilla();
}
function plEdDeshacer(){if(!_plEdAntes.length) return;_plEd=JSON.parse(_plEdAntes.pop());pintarEditorPlantilla();}
const peLista=l=>l==='campos'?_plEd.campos:_plEd[l].items;
function peTexto(l,i,v){v=v.trim();peCambiar(e=>{if(l==='titulo') e.titulo=v;else if(i<0) e[l].nombre=v;else if(l==='campos') e.campos[i].etiqueta=v;else e[l].items[i]=v;},true);}
function peTecla(ev,l,i){
  if(ev.key!=='Enter') return;
  ev.preventDefault();const el=ev.target;
  if(i<0||l==='campos'||l==='titulo'||!el.value.trim()){el.blur();return;}
  peTexto(l,i,el.value);peNuevaCasilla(l,i+1); // Enter en una casilla: sigue con la de abajo
}
function peFoco(l,i){
  const el=document.querySelector(`#peHoja [data-l="${l}"][data-i="${i}"]`);
  if(el){el.focus();el.select();el.scrollIntoView({block:'center'});}
}
function peNuevaCasilla(l,pos){
  if(peLista(l).length>=14){showToast('Máximo 14 casillas por grupo',true);return;}
  if(pos===undefined) pos=peLista(l).length;
  peCambiar(e=>{if(!e[l].nombre) e[l].nombre=l==='secA'?'Para tildar':'Otros';e[l].items.splice(pos,0,'');});peFoco(l,pos);
}
function peAgregar(tipo){
  peMasCerrar();
  if(tipo==='casilla'){peNuevaCasilla(_plEd.secB.items.length?'secB':'secA');return;}
  if(_plEd.campos.length>=12){showToast('Máximo 12 datos por planilla',true);return;}
  const nom={texto:'Nuevo texto',numero:'Nuevo número',si_no:'Nueva pregunta',opciones:'Nueva lista',fecha:'Nueva fecha',firma:'Firma'}[tipo];
  peCambiar(e=>e.campos.push({id:idCampoNuevo(),tipo,etiqueta:nom,obligatorio:false,...(tipo==='opciones'?{opciones:['Bueno','Regular','Malo']}:{}),...(tipo==='firma'?{pos:'final'}:{})}));
  peFoco('campos',_plEd.campos.length-1);
}
function pintarEditorPlantilla(){
  const e=_plEd,E=escapeHtml;
  const inp=(l,i,v,cls,ph)=>`<input class="pe-in ${cls}" type="text" data-l="${l}" data-i="${i}" value="${E(v||'')}" placeholder="${ph}" aria-label="${ph}" enterkeyhint="${i>=0&&l!=='campos'?'next':'done'}" onchange="peTexto('${l}',${i},this.value)" onkeydown="peTecla(event,'${l}',${i})">`;
  const mas=(l,i)=>`<button class="pe-mas" onclick="peOpciones('${l}',${i})" aria-label="Mover o borrar">⋮</button>`;
  const grupo=l=>`<div class="pe-sec">${inp(l,-1,e[l].nombre,'pe-st','Nombre del grupo')}</div>`+
    e[l].items.map((t,i)=>`<div class="pe-f"><i class="pe-ck"></i>${inp(l,i,t,'','Escribí la casilla')}${mas(l,i)}</div>`).join('')+
    `<button class="pe-add" onclick="peNuevaCasilla('${l}')">+ Agregar casilla</button>`;
  const muestra=c=>c.tipo==='si_no'?'<span class="pe-op">Sí</span><span class="pe-op">No</span>'
    :c.tipo==='opciones'?(c.opciones||[]).map(o=>`<span class="pe-op">${E(o)}</span>`).join('')
    :c.tipo==='firma'?'<span class="pe-firma">✍ Se firma con el dedo</span>'
    :`<span class="pe-raya">${({numero:'123',fecha:'día / mes / año'})[c.tipo]||'Se escribe en la visita'}</span>`;
  document.getElementById('peHoja').innerHTML=
    inp('titulo',-1,e.titulo,'pe-tit','Título de la planilla')+
    `<div class="pe-auto"><b>Se completan solos</b>Fecha · Hora · Dirección · Local · Rubro</div>`+
    (e.secA.items.length||e.secA.nombre?grupo('secA'):'')+
    (e.secB.items.length||e.secB.nombre?grupo('secB'):'')+
    (e.campos.length?`<div class="pe-sec"><span class="pe-st">Datos para completar</span></div>`:'')+
    e.campos.map((c,i)=>`<div class="pe-f pe-c"><div>${inp('campos',i,c.etiqueta,'','Escribí la pregunta')}<div class="pe-m">${muestra(c)}${c.obligatorio?'<em>Obligatorio</em>':''}</div></div>${mas('campos',i)}</div>`).join('')+
    `<div class="pe-sec"><span class="pe-st">Siempre al final</span></div><div class="pe-f pe-fijo"><span>Observaciones</span></div>`+
    `<button class="pe-f pe-fijo" onclick="peHojaFoto()"><span>Foto</span><em>${PE_FOTO[e.foto]||PE_FOTO.aparte} ›</em></button>`;
  document.getElementById('peDeshacer').disabled=!_plEdAntes.length;
}
// ── Hojas de abajo
function peMas(tit,html){
  document.getElementById('peMasC').innerHTML=`<div class="mmas-h"><strong>${escapeHtml(tit)}</strong><button onclick="peMasCerrar()" aria-label="Cerrar"><svg class="ico"><use href="#i-close"/></svg></button></div>${html}`;
  document.getElementById('peMas').classList.add('show');
}
function peMasCerrar(){document.getElementById('peMas').classList.remove('show');}
const peFila=(ic,n,d,fn,on)=>`<button class="pe-o${on?' on':''}" onclick="${fn}"><i>${ic}</i><span><b>${escapeHtml(n)}</b>${d?`<small>${escapeHtml(d)}</small>`:''}</span></button>`;
function peHojaAgregar(){peMas('¿Qué querés agregar?',PE_TIPOS.map(([k,ic,n,d])=>peFila(ic,n,d,`peAgregar('${k}')`)).join(''));}
function peHojaFoto(){peMas('Foto de la visita',Object.entries(PE_FOTO).map(([k,n])=>peFila(_plEd.foto===k?'✓':'',n,'',`peCambiar(e=>{e.foto='${k}'});peMasCerrar()`,_plEd.foto===k)).join(''));}
function peHojaModelos(){peMas('Elegí un modelo',MODELOS_PLANILLA.map((m,i)=>peFila(IC('file'),m.n,m.d,`peModelo(${i})`)).join('')+'<div class="pe-ayuda">Reemplaza lo que tenés en la hoja. Si te arrepentís, tocá Deshacer.</div>');}
function peModelo(i){
  peMasCerrar();const t=peClon(MODELOS_PLANILLA[i].t);t.campos.forEach(c=>{c.id=c.id||idCampoNuevo();c.obligatorio=!!c.obligatorio;});
  peCambiar(()=>{_plEd=t;});document.getElementById('peCuerpo').scrollTop=0;
}
function peOpciones(l,i){
  const a=peLista(l),c=l==='campos'?a[i]:null;
  peMas((c?c.etiqueta:a[i])||'Sin nombre',
    `<div class="pe-mov"><button class="btn bd" ${i?'':'disabled'} onclick="peMover('${l}',${i},-1)">↑ Subir</button><button class="btn bd" ${i<a.length-1?'':'disabled'} onclick="peMover('${l}',${i},1)">↓ Bajar</button></div>`+
    (c?peFila(c.obligatorio?'Sí':'No','Obligatorio','No deja guardar la visita si falta',`peCambiar(e=>{const c=e.campos[${i}];c.obligatorio=!c.obligatorio});peOpciones('campos',${i})`,c.obligatorio):'')+
    (c&&c.tipo==='opciones'?`<label class="pe-lb">Opciones, una por renglón<textarea class="pli" rows="4" onchange="peOpcLista(${i},this.value)">${escapeHtml((c.opciones||[]).join('\n'))}</textarea></label>`:'')+
    (c&&c.tipo==='firma'?`<div class="pe-lb">¿Dónde va en el PDF?</div>`+[['final','Al final de los datos'],['pie_izq','Abajo a la izquierda'],['pie_centro','Abajo en el centro'],['pie_der','Abajo a la derecha']].map(([k,n])=>peFila((c.pos||'final')===k?'✓':'',n,'',`peCambiar(e=>{e.campos[${i}].pos='${k}'});peOpciones('campos',${i})`,(c.pos||'final')===k)).join(''):'')+
    `<button class="btn pe-borrar" onclick="peBorrar('${l}',${i})">Borrar</button>`);
}
function peOpcLista(i,v){const o=[...new Set(v.split('\n').map(x=>x.trim()).filter(Boolean))];if(o.length) peCambiar(e=>{e.campos[i].opciones=o;});}
function peMover(l,i,d){peCambiar(()=>{const a=peLista(l);[a[i],a[i+d]]=[a[i+d],a[i]];});peOpciones(l,i+d);}
function peBorrar(l,i){
  peMasCerrar();peCambiar(e=>{peLista(l).splice(i,1);if(l!=='campos'&&!e[l].items.length) e[l].nombre='';});
  showToast('Borrado. Si fue sin querer, tocá Deshacer');
}
// Lo que está en la hoja, sin renglones vacíos (para guardar y para ver el PDF)
function plEdLimpia(){
  if(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#plEditDlg')) document.activeElement.blur(); // toma lo que se está escribiendo
  const e=peClon(_plEd);
  e.titulo=e.titulo||'Mi planilla';
  ['secA','secB'].forEach(l=>{e[l].items=e[l].items.map(x=>String(x).trim()).filter(Boolean).slice(0,14);e[l].nombre=e[l].items.length?(e[l].nombre||'Para tildar'):'';});
  e.campos=e.campos.filter(c=>c.etiqueta).slice(0,12);
  return e;
}
function plEdGuardar(){
  const e=plEdLimpia();
  if(!e.secA.items.length&&!e.secB.items.length&&!e.campos.length){showToast('Agregá al menos una casilla o un dato',true);return;}
  lsSet(SK_PLTPL,e);aplicarPlantilla();renderPlanillas();
  document.getElementById('plEditDlg').classList.remove('show');
  if(modoPlanilla()==='general'){showToast('Planilla guardada ✓ Ya la podés usar');return;}
  mostrarDlgEnvio('Planilla guardada ✓\n\nAhora estás usando otra: «'+nombrePlanillaActiva()+'». ¿Con cuál seguimos?',[
    {txt:'Usar la que acabo de editar',cls:'ba',fn:()=>setPlModo('general')},
    {txt:'Seguir con la de ahora',cls:'bd'}
  ]);
}
function plEdCerrar(){
  if(document.activeElement) document.activeElement.blur();
  const salir=()=>document.getElementById('plEditDlg').classList.remove('show');
  if(JSON.stringify(_plEd)===_plEdIni) salir();else confirm2('¿Salir sin guardar los cambios?',salir);
}

// Recorta el espacio en blanco de la firma y la dibuja a 2,25 veces el tamaño que tenía al principio (+50 % sobre el último ajuste) en la misma caja
async function firmaRecortada(doc,dataUrl,cajaW,cajaH,ajustar){
  const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=dataUrl;});
  const cw=img.naturalWidth,ch=img.naturalHeight;
  const c=document.createElement('canvas');c.width=cw;c.height=ch;
  const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);
  const d=x.getImageData(0,0,cw,ch).data;
  let x0=cw,y0=ch,x1=0,y1=0;
  for(let j=0;j<ch;j++)for(let i=0;i<cw;i++){const k=(j*cw+i)*4;if(d[k+3]>20&&(d[k]<235||d[k+1]<235||d[k+2]<235)){if(i<x0)x0=i;if(i>x1)x1=i;if(j<y0)y0=j;if(j>y1)y1=j;}}
  if(x1<x0||y1<y0){x0=0;y0=0;x1=cw-1;y1=ch-1;}
  const m=6;x0=Math.max(0,x0-m);y0=Math.max(0,y0-m);x1=Math.min(cw-1,x1+m);y1=Math.min(ch-1,y1+m);
  const bw=x1-x0+1,bh=y1-y0+1;
  const r=document.createElement('canvas');r.width=bw;r.height=bh;
  const rx=r.getContext('2d',{willReadFrequently:true});rx.drawImage(c,x0,y0,bw,bh,0,0,bw,bh);
  { // fondo transparente: el blanco del lienzo no tapa las líneas ni el texto de la planilla
    const id=rx.getImageData(0,0,bw,bh),dd=id.data;
    for(let k=0;k<dd.length;k+=4){const mn=Math.min(dd[k],dd[k+1],dd[k+2]);if(mn>=240)dd[k+3]=0;else if(mn>170)dd[k+3]=Math.min(dd[k+3],Math.round((240-mn)/70*255));}
    rx.putImageData(id,0,0);
  }
  const im=await doc.embedPng(Uint8Array.from(atob(r.toDataURL('image/png').split(',')[1]),ch2=>ch2.charCodeAt(0)));
  // escala de antes: la imagen entera entraba en la caja; ahora la tinta mide 2,25 veces lo que medía
  if(ajustar){const e2=Math.min(cajaW/bw,cajaH/bh);return {im,w:bw*e2,h:bh*e2};} // firma que entra justo en un recuadro elegido por el usuario
  const s0=Math.min(cajaH/ch,cajaW/cw),esc=s0*2.25;
  let w=bw*esc,h=bh*esc;
  const tope=cajaW*2.25;if(w>tope){h*=tope/w;w=tope;}
  return {im,w,h};
}

// ── PDF de la planilla general (se arma desde cero, sin marca de empresa)
async function generarPlanillaGeneralPDF(punto,visita){
  if(!window.PDFLib) throw new Error('pdf-lib no cargó');
  const {PDFDocument,StandardFonts,rgb}=window.PDFLib;
  const doc=await PDFDocument.create();
  let page=doc.addPage([595,842]);
  const f=await doc.embedFont(StandardFonts.Helvetica),fb=await doc.embedFont(StandardFonts.HelveticaBold);
  const pl=visita.planilla||{},t=plantilla();
  // WinAnsi (Helvetica) no tiene todos los caracteres: se limpian los que no entran
  const L=s=>String(s==null?'':s).replace(/[^\x20-\x7E\xA1-\xFF]/g,'');
  const azul=rgb(.05,.16,.47),gris=rgb(.35,.4,.5),negro=rgb(0,0,0);
  let y=800;
  const hace=h=>{if(y-h<50){page=doc.addPage([595,842]);y=800;}}; // si no entra, sigue en otra hoja
  page.drawText(L(t.titulo),{x:40,y,size:20,font:fb,color:azul});y-=10;
  page.drawLine({start:{x:40,y},end:{x:555,y},thickness:1.5,color:azul});y-=24;
  const campo=(k,v)=>{page.drawText(k,{x:40,y,size:9,font:fb,color:gris});page.drawText(L(v).slice(0,80),{x:120,y,size:11,font:f,color:negro});y-=18;};
  campo('Fecha',pl.fecha||hoy());campo('Hora',pl.hora||ahora());
  campo('Dirección',(punto.dir||'')+(punto.localidad?' - '+punto.localidad:''));
  campo('Local',punto.nombre||'');campo('Rubro',pl.rubro||punto.tipo||'');
  y-=8;
  const seccion=(nombre,items,marc)=>{
    hace(40);
    page.drawRectangle({x:40,y:y-4,width:515,height:18,color:rgb(.88,.93,1)});
    page.drawText(L(nombre).toUpperCase(),{x:46,y:y+1,size:10,font:fb,color:azul});y-=24;
    items.forEach((it,i)=>{
      hace(20);
      page.drawRectangle({x:48,y:y-2,width:11,height:11,borderColor:negro,borderWidth:.8});
      if(marc&&marc[i]) page.drawText('X',{x:49.6,y:y-1,size:11,font:fb,color:negro});
      page.drawText(L(it),{x:68,y,size:10.5,font:f,color:negro});y-=17;
    });
    y-=8;
  };
  if((pl.itemsC||t.secA.items).length) seccion(pl.titA||t.secA.nombre,pl.itemsC||t.secA.items,pl.chC);
  if((pl.itemsV||t.secB.items).length) seccion(pl.titB||t.secB.nombre,pl.itemsV||t.secB.items,pl.chV);
  // campos adicionales (texto, número, fecha, sí/no, opciones, firma)
  const defs=pl.extraDef||[];
  if(defs.length){
    hace(60);
    page.drawRectangle({x:40,y:y-4,width:515,height:18,color:rgb(.88,.93,1)});
    page.drawText('DATOS ADICIONALES',{x:46,y:y+1,size:10,font:fb,color:azul});y-=26;
    for(const c of defs){
      const v=(pl.extra||{})[c.id];
      if(c.tipo==='firma'&&String(c.pos||'').startsWith('pie_')) continue; // se dibuja al pie de la última hoja
      if(c.tipo==='firma'){
        hace(100);
        page.drawText(L(c.etiqueta),{x:48,y,size:9,font:fb,color:gris});y-=6;
        if(v){
          try{
            const f1=await firmaRecortada(doc,v,190,70);  // misma caja de antes, pero la firma (la tinta) sale 125 % más grande que al principio
            hace(f1.h+60);
            page.drawImage(f1.im,{x:48,y:y-f1.h,width:f1.w,height:f1.h});y-=f1.h+4;
          }catch(e){console.warn('firma en PDF:',e);y-=20;}
        }else y-=36;
        page.drawLine({start:{x:48,y},end:{x:248,y},thickness:.8,color:negro});y-=18;
      }else{
        hace(20);
        page.drawText(L(c.etiqueta),{x:48,y,size:9,font:fb,color:gris});
        page.drawText(L(v==null||v===''?'-':v).slice(0,90),{x:200,y,size:11,font:f,color:negro});y-=18;
      }
    }
    y-=6;
  }
  hace(60);
  page.drawText('OBSERVACIONES',{x:40,y,size:10,font:fb,color:azul});y-=16;
  const obs=L(pl.obs||'');
  if(obs){
    const pal=obs.split(/\s+/);let lin='',ls=[];
    for(const w of pal){if((lin+' '+w).trim().length<=95)lin=(lin+' '+w).trim();else{ls.push(lin);lin=w;}}
    if(lin)ls.push(lin);
    for(const l of ls.slice(0,6)){hace(16);page.drawText(l,{x:40,y,size:10,font:f,color:negro});y-=13;}
  }
  y-=6;
  if(pl.foto&&fotoModo()==='planilla'){
    try{
      const raw=pl.foto.replace(/^data:image\/\w+;base64,/,'');
      const img=await doc.embedJpg(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)));
      let esc=Math.min(300/img.width,1);
      if(y-img.height*esc<50&&y<400){page=doc.addPage([595,842]);y=800;}
      esc=Math.min(300/img.width,Math.max(60,y-40)/img.height,1);
      page.drawImage(img,{x:40,y:y-img.height*esc,width:img.width*esc,height:img.height*esc});
    }catch(e){console.warn('foto en PDF:',e);}
  }
  // firmas al pie de la última hoja: izquierda, centro o derecha
  const pie=defs.filter(c=>c.tipo==='firma'&&String(c.pos||'').startsWith('pie_'));
  if(pie.length){
    if(y<165){page=doc.addPage([595,842]);y=800;}
    const ancho=170,xs={pie_izq:40,pie_centro:(595-ancho)/2,pie_der:555-ancho};
    for(const c of pie){
      const v=(pl.extra||{})[c.id],x0=xs[c.pos]!==undefined?xs[c.pos]:40;
      if(v){
        try{
          const f1=await firmaRecortada(doc,v,ancho,62); // la línea y el lugar quedan como antes; la firma sale 125 % más grande que al principio
          page.drawImage(f1.im,{x:Math.max(20,Math.min(575-f1.w,x0+(ancho-f1.w)/2)),y:78,width:f1.w,height:f1.h});
        }catch(e){console.warn('firma en PDF:',e);}
      }
      page.drawLine({start:{x:x0,y:76},end:{x:x0+ancho,y:76},thickness:.8,color:negro});
      const et=L(c.etiqueta).slice(0,34);
      page.drawText(et,{x:x0+(ancho-f.widthOfTextAtSize(et,8.5))/2,y:63,size:8.5,font:f,color:gris});
    }
  }
  if(!esPro()) doc.getPages().forEach(p=>p.drawText('Generado con LogiMap',{x:40,y:20,size:8,font:f,color:gris}));
  await marcaDeAgua(doc,'grande');
  return await doc.saveAsBase64({dataUri:false});
}


// ── MARCA DE AGUA (plan gratis) · Pro y Equipos salen sin marca
function esPro(){return planActual()!=='gratis';}
let _logoMarcaBytes=null;
async function marcaDeAgua(doc,modo){
  if(esPro()) return;
  try{
    if(!_logoMarcaBytes){const r=await fetch('icons/marca-agua.png');_logoMarcaBytes=new Uint8Array(await r.arrayBuffer());}
    const im=await doc.embedPng(_logoMarcaBytes),{StandardFonts,rgb}=window.PDFLib;
    const f=await doc.embedFont(StandardFonts.HelveticaBold);
    for(const pg of doc.getPages()){
      const {width:W,height:H}=pg.getSize();
      if(modo==='grande'){ // planilla armada por la app: logo grande y muy suave en el centro
        const w=Math.min(W,H)*.5,h=w*im.height/im.width;
        pg.drawImage(im,{x:(W-w)/2,y:(H-h)/2,width:w,height:h,opacity:.1});
      }else{ // planilla de la empresa: el mismo logo, más chico y transparente, en el centro (tamaño y lugar a definir)
        const w=Math.min(W,H)*.26,h=w*im.height/im.width;
        pg.drawImage(im,{x:(W-w)/2,y:(H-h)/2,width:w,height:h,opacity:.12});
      }
    }
  }catch(e){console.warn('marca de agua:',e);}
}

// ── VISTA PREVIA de la planilla general mientras se edita (con datos de ejemplo)
async function plEdVista(){
  const dlg=document.getElementById('plVistaDlg'),box=document.getElementById('plVistaBox');
  box.innerHTML='<div class="pv-carga">Armando la vista previa…</div>';dlg.classList.add('show');
  try{
    const e=plEdLimpia();
    const extra={};
    (e.campos||[]).forEach(c=>{extra[c.id]=c.tipo==='numero'?'1250':c.tipo==='fecha'?hoy():c.tipo==='si_no'?'Sí':c.tipo==='opciones'?((c.opciones||[])[0]||''):c.tipo==='firma'?'':'Ejemplo';});
    const punto={id:'ej',nombre:'Kiosco de ejemplo',dir:'Calle Ejemplo 123',localidad:'Rosario',tipo:'Kiosco'};
    const visita={done:true,planilla:{fecha:hoy(),hora:ahora(),chC:e.secA.items.map((_,i)=>i===2),chV:e.secB.items.map((_,i)=>i===0),obs:'Así se ve una observación escrita en la visita.',extra,extraDef:e.campos}};
    _plVista=e;
    let b64;try{b64=await generarPlanillaGeneralPDF(punto,visita);}finally{_plVista=null;}
    await pintarVistaPdf(b64,box);
  }catch(err){console.error(err);box.innerHTML='<div class="pv-carga">No se pudo armar la vista previa. Probá de nuevo.</div>';}
}
async function pintarVistaPdf(b64,box){
  await cargarPdfJs();
  const bin=atob(b64),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  const pdf=await window.pdfjsLib.getDocument({data:bytes}).promise;
  box.innerHTML='';
  for(let n=1;n<=Math.min(pdf.numPages,3);n++){
    const pg=await pdf.getPage(n),vp=pg.getViewport({scale:1.6}),c=document.createElement('canvas');
    c.width=vp.width;c.height=vp.height;c.className='pv-hoja';
    await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;box.appendChild(c);
  }
}
function plVistaCerrar(){document.getElementById('plVistaDlg').classList.remove('show');}

// ── PLAN: lo define el servidor (POST /api/auth/google y GET /api/plan). Sin clave local.
const SK_SES_APP='logimap:ses';
const SK_PLAN_INFO='logimap:plan';
const LIMITES_GRATIS={maxPuntosDia:10,maxPlanillas:1,calles:false,dupla:false};
const LIMITES_PRO={maxPuntosDia:150,maxPlanillas:5,calles:true,dupla:true};
const LIMITES_EMPRESA={maxPuntosDia:500,maxPlanillas:10,calles:true,dupla:true};
function cuentaPlan(){
  const c=lsGet(SK_PLAN_INFO);
  return c&&typeof c==='object'?c:{};
}
function planHastaMs(c){
  const n=Number(c&&c.plan_hasta);
  return Number.isFinite(n)&&n>0?n:0;
}
function planActual(){
  const c=cuentaPlan();
  let plan=c.plan||'gratis';
  if(plan!=='gratis'&&planHastaMs(c)&&Date.now()>planHastaMs(c)) plan='gratis';
  return plan==='pro'||plan==='equipos'?plan:'gratis';
}
const nombrePlan=()=>({pro:'El plan Pro',equipos:'El plan Empresarial'})[planActual()]||'El plan Gratis';
function limitesActuales(){
  if(!esPro()) return LIMITES_GRATIS;
  const lim=cuentaPlan().limites,base=planActual()==='equipos'?LIMITES_EMPRESA:LIMITES_PRO;
  if(lim&&typeof lim==='object'){
    return {
      maxPuntosDia:Number(lim.maxPuntosDia)>0?Number(lim.maxPuntosDia):base.maxPuntosDia,
      maxPlanillas:Number(lim.maxPlanillas)>0?Number(lim.maxPlanillas):base.maxPlanillas,
      calles:lim.calles!==false,
      dupla:lim.dupla!==false
    };
  }
  return base;
}
function diasRestantesPlan(){
  const hasta=planHastaMs(cuentaPlan());
  if(!hasta||planActual()==='gratis'||cuentaPlan().suscripto) return null; // con suscripción se renueva solo: no hay cuenta regresiva
  return Math.max(0,Math.ceil((hasta-Date.now())/86400000));
}
function emailPlan(){
  const c=cuentaPlan();
  return c.email||(typeof perfil==='function'&&perfil().email)||(typeof drv!=='undefined'&&drv.user)||'';
}
function baseServidorPlan(){
  const u=typeof SERVIDOR_URL==='string'?SERVIDOR_URL:'https://app.logimap.app';
  return String(u).replace(/\/$/,'');
}
function guardarCuentaPlan(cuenta){
  if(!cuenta||typeof cuenta!=='object') return;
  const prev=cuentaPlan();
  lsSet(SK_PLAN_INFO,{...prev,...cuenta,limites:cuenta.limites||prev.limites||null});
}
function proSync(){
  if(typeof renderPerfilBtn==='function') renderPerfilBtn();
  const p=planActual();
  const d=diasRestantesPlan();
  const c=cuentaPlan();
  const vencio=p==='gratis'&&planHastaMs(c)>0&&Date.now()>planHastaMs(c); // el servidor ya contesta "gratis" cuando venció
  const faltan=d===0?'termina hoy':d===1?'queda 1 día':'quedan '+d+' días';
  const nombre=p==='pro'?'Plan Pro':p==='equipos'?'Plan Empresarial':'Plan Gratis';
  const poner=(id,t)=>{const e=document.getElementById(id);if(e) e.textContent=t;};
  const tarjeta=document.getElementById('planCard');if(tarjeta) tarjeta.className='pf-plan '+p;
  poner('planBadge',nombre);
  poner('planVer',p==='gratis'?'Ver qué suma Pro ›':'Ver planes ›');
  poner('planSub',vencio?'Terminó tu Pro. Lo que guardaste no se borra.'
    :p==='gratis'?'Hasta 10 puntos por día y ruta en línea recta.':(d!=null?faltan.charAt(0).toUpperCase()+faltan.slice(1)+'. ':'')+limitesActuales().maxPuntosDia+' puntos por día, calles reales y modo Dupla.');
  poner('planMail',emailPlan()?'Tu cuenta: '+emailPlan():'');
  poner('planEstadoDlg',vencio?'Tu Pro terminó. Estás en Gratis.':p==='gratis'?'Tenés el plan Gratis':d==null?(p==='pro'?'Tenés el plan Pro':'Tenés el plan Empresarial'):(d===0?'Tu Pro termina hoy':d===1?'Te queda 1 día de Pro':'Te quedan '+d+' días de Pro'));
  // la barra solo tiene sentido en la recta final: 30 días es lo que dura la prueba
  for(const id of ['planBarra','planBarraDlg']){const b=document.getElementById(id);if(!b) continue;
    b.style.display=p!=='gratis'&&d!=null&&d<=30?'':'none';b.firstElementChild.style.width=Math.max(4,Math.min(100,(d||0)/30*100))+'%';}
}
async function sincronizarPlanGoogle(accessToken){
  if(!accessToken) return null;
  const r=await fetch(baseServidorPlan()+'/api/auth/google',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({accessToken})
  });
  const j=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(j.error||'No se pudo validar el plan');
  if(j.token) lsSet(SK_SES_APP,j.token);
  if(j.cuenta) guardarCuentaPlan(j.cuenta);
  proSync();
  if(j.token) actualizarMiPlanilla().catch(e=>console.warn('mi planilla:',e));
  if(j.prueba) setTimeout(()=>showToast('Tenés '+((j.cuenta&&j.cuenta.dias_restantes)||30)+' días de Pro gratis para probar todo'),1500);
  return j;
}
async function refrescarPlanServidor(mostrarToast){
  try{
    let token=lsGet(SK_SES_APP);
    if(!token){
      if(!drv.accessToken) throw new Error('Entrá con Google para actualizar el plan');
      await sincronizarPlanGoogle(drv.accessToken);
      token=lsGet(SK_SES_APP);
      if(!token) throw new Error('No hay sesión del servidor');
    }
    const pedir=tk=>fetch(baseServidorPlan()+'/api/plan',{headers:{Authorization:'Bearer '+tk}});
    let r=await pedir(token);
    if((r.status===401)&&drv.accessToken){
      await sincronizarPlanGoogle(drv.accessToken);
      token=lsGet(SK_SES_APP);
      if(token) r=await pedir(token);
    }
    const j=await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(j.error||'No se pudo actualizar el plan');
    const prev=cuentaPlan();
    lsSet(SK_PLAN_INFO,{...prev,plan:j.plan||'gratis',plan_hasta:j.plan_hasta||null,suscripto:!!j.suscripto,limites:j.limites||prev.limites||null,email:j.email||prev.email||emailPlan()||''});
    proSync();
    if(mostrarToast) showToast(esPro()?'Plan actualizado: '+(planActual()==='equipos'?'Empresarial':'Pro'):'Plan actualizado: Gratis');
  }catch(e){
    if(mostrarToast) showToast((e&&e.message)||'No se pudo actualizar el plan',true);
    else console.warn('plan:',e);
  }
}
function abrirModalPlan(motivo){
  proSync();
  const m=document.getElementById('planMotivo');
  const maxP=(limitesActuales().maxPuntosDia)||10;
  const maxPl=(limitesActuales().maxPlanillas)||1;
  const textos={
    puntos:nombrePlan()+' permite hasta '+maxP+' puntos por día en la ruta.'+(esPro()?'':' Pro llega a '+LIMITES_PRO.maxPuntosDia+'.'),
    planillas:esPro()?nombrePlan()+' permite hasta '+maxPl+' planillas PDF propias. Para sumar otra, borrá una que no uses.':'El plan Gratis incluye '+maxPl+' planilla PDF propia, con marca de agua. Pro permite '+LIMITES_PRO.maxPlanillas+' sin marca.',
    calles:'El plan Gratis ordena la ruta en línea recta. Pro la ordena por calles reales.',
    dupla:'El modo Dupla (2 personas en vivo) está incluido en Pro.'
  };
  if(m){
    if(textos[motivo]){m.style.display='';m.textContent=textos[motivo];}
    else m.style.display='none';
  }
  // Google Play no permite ofrecer dentro de la app un pago por fuera de la tienda
  const pedir=document.getElementById('planPedir');
  if(pedir) pedir.style.display=esAppPlay()||(planActual()!=='gratis'&&(diasRestantesPlan()==null||diasRestantesPlan()>30))?'none':''; // a quien ya lo tiene (no de prueba) no se le ofrece
  pintarPrecio();traerPago();
  const dlg=document.getElementById('planDlg');
  if(dlg){dlg.classList.add('show');dlg.firstElementChild.scrollTop=0;}
}
function cerrarModalPlan(){
  const dlg=document.getElementById('planDlg');
  if(dlg) dlg.classList.remove('show');
}
// Borra la cuenta del servidor (Google Play lo exige). Lo del celular y lo de Drive es de la persona y no se toca.
async function eliminarCuentaServidor(){
  let token=lsGet(SK_SES_APP);
  if(!token&&drv.accessToken){await sincronizarPlanGoogle(drv.accessToken);token=lsGet(SK_SES_APP);}
  if(!token) throw new Error('Entrá con Google de nuevo para poder eliminar la cuenta');
  const pedir=tk=>fetch(baseServidorPlan()+'/api/auth/eliminar',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tk},body:JSON.stringify({confirmar:true})});
  let r=await pedir(token);
  if(r.status===401&&drv.accessToken){await sincronizarPlanGoogle(drv.accessToken);r=await pedir(lsGet(SK_SES_APP));}
  const j=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(j.error||'No se pudo eliminar la cuenta');
}
async function solicitarActivacionPro(){
  const email=emailPlan()||'(sin email de Google)';
  const msg='Hola, quiero activar LogiMap Pro.\nMi cuenta de Google es: '+email+'\nGracias.';
  let copiado=false;
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(msg);copiado=true;}
  }catch(e){}
  if(!copiado){
    try{
      const ta=document.createElement('textarea');
      ta.value=msg;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.left='-9999px';
      document.body.appendChild(ta);ta.select();
      copiado=document.execCommand('copy');
      ta.remove();
    }catch(e){}
  }
  showToast(copiado?'Mensaje copiado. Si no se abre el correo, mandalo a '+CORREO_SOPORTE:'Escribinos a '+CORREO_SOPORTE);
  location.href='mailto:'+CORREO_SOPORTE+'?subject='+encodeURIComponent('Quiero LogiMap Pro')+'&body='+encodeURIComponent(msg);
}
