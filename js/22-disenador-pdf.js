// Diseñador de planillas PDF: el usuario marca sobre la hoja dónde va cada campo (tilde, texto, número, fecha, firma,
// suma de puntos o dato automático). Con eso la app arma el formulario de la visita y rellena el PDF de esa empresa.
let _ds=null; // {id,pdf,pag,pw,ph,zoom,campos,tool}
const TOOLS_DS={
  tilde:{n:'✕ Tilde',w:14,h:14,c:'#dc2626'},
  texto:{n:'Aa Texto',w:150,h:14,c:'#2563eb'},
  numero:{n:'123 Número',w:50,h:14,c:'#7c3aed'},
  fecha:{n:'📅 Fecha',w:80,h:14,c:'#0891b2'},
  firma:{n:'✍️ Firma',w:170,h:62,c:'#16a34a'},
  foto:{n:'📷 Foto',w:160,h:120,c:'#be185d'},
  suma:{n:'Σ Suma',w:50,h:14,c:'#d97706'},
  auto:{n:'⚙ Dato auto',w:150,h:14,c:'#64748b'}
};
const FUENTES_AUTO={fecha:'Fecha de la visita',hora:'Hora',id:'ID del punto',direccion:'Dirección',localidad:'Localidad',nombre:'Nombre del local',rubro:'Rubro'};

function pdfConCampos(){
  if(modoPlanilla()!=='pdf') return null;
  const p=planillas.find(x=>x.id===plDefId);
  return p&&p.campos&&p.campos.length?p:null;
}

// Hojas giradas o con los bordes corridos (pasa al escanear): se dejan derechas, así todo cae en su lugar
async function enderezarPdf(bytes){
  if(!window.PDFLib) return null;
  const {PDFDocument,degrees}=window.PDFLib;let doc;
  try{doc=await PDFDocument.load(bytes.slice());}catch(e){if(/encrypt/i.test(String(e))) throw new Error('protegido encrypted');throw e;}
  const pp=doc.getPages(),giro=p=>((p.getRotation().angle%360)+360)%360;
  if(!pp.some(p=>{const m=p.getCropBox();return giro(p)||Math.abs(m.x)>1||Math.abs(m.y)>1;})) return null;
  try{if(doc.getForm().getFields().length) doc.getForm().flatten();}catch(e){}
  const n=await PDFDocument.create();
  for(const p of pp){
    const m=p.getCropBox(),g=giro(p),W=m.width,H=m.height,q=n.addPage(g%180?[H,W]:[W,H]);
    const e=await n.embedPage(p,{left:m.x,bottom:m.y,right:m.x+W,top:m.y+H});
    q.drawPage(e,{x:g===180?W:g===270?H:0,y:g===90?W:g===180?H:0,rotate:degrees(-g)});
  }
  return await n.save();
}

// ── Abrir la hoja. Con «buscar», la app marca sola lo que encuentra; nada se guarda hasta tocar «Usar esta planilla»
async function abrirDisenador(id,buscar){
  const pl=planillas.find(x=>x.id===id);if(!pl) return;
  try{
    const dlg=document.getElementById('dsDlg');
    _ds=null;dsMasCerrar();document.getElementById('dsMarcas').innerHTML='';document.getElementById('dsCv').width=0;
    document.getElementById('dsNombre').value=pl.nombre;document.getElementById('dsAviso').textContent='Buscando los lugares para completar…';
    document.getElementById('dsAcc').style.display='none';document.getElementById('dsPie').style.display='';document.getElementById('dsNav').style.display='none';
    ['dsDeshacer','dsUsar','dsProbar'].forEach(b=>{document.getElementById(b).disabled=true;});
    dlg.classList.add('show');
    await cargarPdfJs();
    const bin=atob(pl.b64.replace(/\s/g,''));let bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    let pdf=await window.pdfjsLib.getDocument({data:bytes.slice()}).promise;
    if(!(pl.campos&&pl.campos.length)){ // recién subida: si no se va a poder completar, mejor avisar ahora
      const der=await enderezarPdf(bytes);
      if(der){bytes=der;let b='';for(let i=0;i<der.length;i+=8192) b+=String.fromCharCode.apply(null,der.subarray(i,i+8192));pl.b64=btoa(b);lsSet(SK.planillas,planillas);pdf=await window.pdfjsLib.getDocument({data:der.slice()}).promise;}
    }
    if(!dlg.classList.contains('show')) return; // se cerró mientras cargaba
    const previos=JSON.parse(JSON.stringify(pl.campos||[]));
    _ds={id,pdf,pag:0,pw:0,ph:0,zoom:1,tool:null,sel:null,campos:previos,antes:[],foto:JSON.stringify(previos),frases:{}};
    _ds.ini=_ds.foto;
    await pintarPagDs();
    if(buscar||!previos.length){
      const ds=_ds;let hall=[];
      try{hall=await buscarCampos(bytes.slice(),pdf);}catch(e){console.error('buscar campos:',e);}
      if(_ds!==ds) return; // se cerró mientras buscaba
      if(hall.length){_ds.campos=hall;_ds.sel=null;dsCambio();}
      _ds.busco=true;_ds.hallo=hall.length;pintarMarcas();
    }
  }catch(e){
    console.warn('diseñador:',e);cerrarDisenador();
    const m=String(e&&(e.name+' '+e.message)||''),nueva=buscar&&!(pl.campos&&pl.campos.length);
    if(nueva&&!/conex|internet|network|fetch|cargar/i.test(m)){planillas=planillas.filter(x=>x.id!==id);lsSet(SK.planillas,planillas);renderPlanillas();} // no sirve: no queda en la lista
    showToast(/password|encrypt|protegid/i.test(m)?'Ese PDF tiene clave. Guardalo sin clave (Imprimir → Guardar como PDF) y subilo de nuevo':
      /invalid pdf|structure|missing pdf|parse/i.test(m)?'Ese PDF está dañado o incompleto. Probá bajarlo de nuevo':'No se pudo abrir la planilla. Probá de nuevo',true);
  }
}
function cerrarDisenador(){document.getElementById('dsDlg').classList.remove('show');_ds=null;}
function dsSalir(){
  if(!_ds){cerrarDisenador();return;}
  if(JSON.stringify(_ds.campos)===_ds.ini){cerrarDisenador();return;}
  dsMas('¿Salir sin guardar?',`<div class="pe-ayuda">El PDF queda en tu lista y lo podés terminar después.</div><button class="btn ba" onclick="dsMasCerrar()">Seguir acá</button><button class="btn bd" style="margin-top:8px" onclick="dsMasCerrar();cerrarDisenador()">Salir</button>`);
}
// Deshacer: después de cada acción se compara con la foto anterior
function dsCambio(){
  const f=JSON.stringify(_ds.campos);if(f===_ds.foto) return;
  _ds.antes.push(_ds.foto);if(_ds.antes.length>40) _ds.antes.shift();
  _ds.foto=f;pintarMarcas();
}
function dsDeshacer(){if(!_ds||!_ds.antes.length) return;_ds.foto=_ds.antes.pop();_ds.campos=JSON.parse(_ds.foto);_ds.sel=null;_ds.grupo=[];pintarMarcas();}
function dsMas(tit,html){
  document.getElementById('dsMasC').innerHTML=`<div class="mmas-h"><strong>${escapeHtml(tit)}</strong><button onclick="dsMasCerrar()" aria-label="Cerrar"><svg class="ico"><use href="#i-close"/></svg></button></div>${html}`;
  document.getElementById('dsMas').classList.add('show');
}
function dsMasCerrar(){document.getElementById('dsMas').classList.remove('show');}
// Se tocó un lugar vacío: ¿qué va ahí?
const DS_OPC=[['tilde',IC('check'),'Casilla para tildar','Se marca con una X'],['texto','Aa','Texto','Lo escribís en la visita'],['numero','123','Número','Cantidad, importe…'],['fecha','31','Fecha','La elegís en la visita'],['auto',IC('refresh'),'Se completa solo','Dirección, local, fecha u hora de la visita'],['firma',IC('edit'),'Firma','Con el dedo en la pantalla'],['foto',IC('camera'),'Foto','La foto de la visita, adentro de la planilla'],['suma','Σ','Total','Suma sola los números o los puntos']];
let _dsP=null;
function dsDonde(p){
  _dsP=p;_ds.punto={x:p.x,y:p.y,pag:_ds.pag};pintarMarcas();
  dsMas('¿Qué va en este lugar?',DS_OPC.map(([k,ic,n,d])=>peFila(ic,n,d,`dsPoner('${k}')`)).join(''));
}
function dsPoner(k){dsMasCerrar();_ds.punto=null;_ds.tool=k;dsAgregar(_dsP);}

async function pintarPagDs(){
  const pg=await _ds.pdf.getPage(_ds.pag+1),vp1=pg.getViewport({scale:1});
  _ds.pw=vp1.width;_ds.ph=vp1.height;
  const wrap=document.getElementById('dsWrap'),base=document.getElementById('dsScroll').clientWidth-16||360;
  const css=Math.min(base*_ds.zoom,2000);
  wrap.style.width=css+'px';
  const cv=document.getElementById('dsCv'),esc=Math.min(css*2,3000)/vp1.width,vp=pg.getViewport({scale:esc});
  cv.width=Math.round(vp.width);cv.height=Math.round(vp.height);
  await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;
  document.getElementById('dsHoja').textContent='Hoja '+(_ds.pag+1)+' de '+_ds.pdf.numPages;
  document.getElementById('dsNav').style.display=_ds.pdf.numPages>1?'':'none';
  if(!_ds.frases[_ds.pag]){const n=_ds.pag,ds=_ds;try{ds.frases[n]=await frasesDePagina(pg);}catch(e){ds.frases[n]=[];}if(_ds!==ds) return;}
  pintarMarcas();
}
async function dsHoja(d){const n=Math.max(0,Math.min(_ds.pdf.numPages-1,_ds.pag+d));if(n===_ds.pag) return;_ds.pag=n;await pintarPagDs();}
async function dsZoom(f){if(!_ds) return;_ds.zoom=Math.max(1,Math.min(4,_ds.zoom*f));await pintarPagDs();}

function pintarMarcas(){
  const lay=document.getElementById('dsMarcas'),pos=(c)=>`left:${c.x/_ds.pw*100}%;top:${(1-(c.y+c.h)/_ds.ph)*100}%;width:${c.w/_ds.pw*100}%;height:${c.h/_ds.ph*100}%`;
  lay.innerHTML=_ds.campos.map((c,i)=>{
    let h='';
    if(c.tipo==='suma'&&c.zona&&c.zona.pag===_ds.pag){
      const z=c.zona,sel=_ds.sel&&_ds.sel.i===i&&_ds.sel.parte==='zona';
      h+=`<div class="ds-m ds-zona${sel?' ds-sel':''}" data-i="${i}" data-p="zona" style="--c:#d97706;${pos(z)}"><span>Σ zona de suma</span>${sel?manijas():''}</div>`;
    }
    if(c.pag===_ds.pag){
      const t=TOOLS_DS[c.tipo]||TOOLS_DS.texto,sel=_ds.sel&&_ds.sel.i===i&&_ds.sel.parte==='campo';
      const gr=_ds.todos&&_ds.grupo&&_ds.grupo.includes(i);
      h+=`<div class="ds-m ds-${c.tipo}${sel?' ds-sel':''}${gr?' ds-grupo':''}" data-i="${i}" data-p="campo" style="--c:${t.c};${pos(c)}"><span>${c.tipo==='tilde'?'✕':escapeHtml(c.etiqueta||'')}</span>${sel?manijas():''}</div>`;
    }
    return h;
  }).join('');
  if(_ds.punto&&_ds.punto.pag===_ds.pag) lay.insertAdjacentHTML('beforeend',`<i class="ds-punto" style="left:${_ds.punto.x/_ds.pw*100}%;top:${(1-_ds.punto.y/_ds.ph)*100}%"></i>`);
  const n=_ds.campos.length,av=document.getElementById('dsAviso'),acc=document.getElementById('dsAcc');
  av.innerHTML=n?`<b>${n} ${n===1?'lugar marcado':'lugares marcados'}.</b> Tocá uno para cambiarlo, o un espacio vacío para agregar.`
    :(_ds.busco?'<b>No pude encontrar los lugares solo</b> (puede ser una hoja escaneada). Tocá donde va cada cosa.':'Tocá la hoja donde va cada cosa.');
  document.getElementById('dsDeshacer').disabled=!_ds.antes.length;
  document.getElementById('dsUsar').disabled=!n;document.getElementById('dsProbar').disabled=!n;
  acc.style.display=_ds.sel?'':'none';document.getElementById('dsPie').style.display=_ds.sel?'none':'';
  lay.classList.toggle('lejos',_ds.zoom<1.9); // de lejos los nombres no entran y las esquinas tapan todo
  if(_ds.sel){
    const c=_ds.campos[_ds.sel.i],zona=_ds.sel.parte==='zona',nt=(_ds.grupo||[]).length;
    av.innerHTML=zona?'<b>Zona a sumar</b><small>Movela o estirala hasta cubrir los números</small>':`<b>${escapeHtml(c.etiqueta||'Sin nombre')}</b><small>${escapeHtml(DS_NOMBRE[c.tipo]||'')} · arrastrala para moverla</small>`;
    document.getElementById('dsAccEd').style.display=zona?'none':'';
    const bt=document.getElementById('dsAccTodos');bt.style.display=!zona&&nt>1?'':'none';bt.textContent='Mover '+nt+' juntas';bt.classList.toggle('sma',!!_ds.todos);bt.classList.toggle('smh',!_ds.todos);
  }
}
// campos del mismo tipo alineados con el elegido (misma fila o misma columna): se pueden editar todos juntos
function calcGrupo(){
  _ds.grupo=[];
  if(!_ds.sel||_ds.sel.parte!=='campo') return;
  const s=_ds.campos[_ds.sel.i],mismos=_ds.campos.map((c,i)=>i).filter(i=>{const c=_ds.campos[i];return c.pag===s.pag&&c.tipo===s.tipo;});
  const fila=mismos.filter(i=>Math.abs(_ds.campos[i].y-s.y)<=6),col=mismos.filter(i=>Math.abs(_ds.campos[i].x-s.x)<=6);
  const g=fila.length>=col.length?fila:col;
  _ds.grupo=g.length>1?g:[];
}
const manijas=()=>['nw','ne','sw','se'].map(k=>`<i class="ds-h ${k}" data-h="${k}"></i>`).join('');
function dsSel(i,parte){_ds.sel=i===null?null:{i,parte:parte||'campo'};calcGrupo();pintarMarcas();}
function dsTodos(){_ds.todos=!_ds.todos;pintarMarcas();}
function dsAccEditar(){if(_ds.sel) dsEditar(_ds.sel.i);}
const DS_NOMBRE=Object.fromEntries(DS_OPC.map(o=>[o[0],o[2]]));
function dsAccBorrar(){
  if(!_ds.sel) return;
  if(_ds.sel.parte==='zona'){delete _ds.campos[_ds.sel.i].zona;}
  else _ds.campos.splice(_ds.sel.i,1);
  _ds.sel=null;_ds.grupo=[];pintarMarcas();dsCambio();
}
function dsAccListo(){_ds.sel=null;_ds.grupo=[];_ds.todos=false;pintarMarcas();}
function rectSel(){const c=_ds.campos[_ds.sel.i];return _ds.sel.parte==='zona'?c.zona:c;}

// ── Gestos: tocar = seleccionar / agregar · arrastrar una marca = moverla · arrastrar la hoja = desplazarla
//           dos dedos sobre la marca elegida = cambiar su tamaño · dos dedos en otro lado = zoom
(function(){
  const ptrs=new Map();let down=null,pinch=null;
  const wrap=()=>document.getElementById('dsWrap'),sc=()=>document.getElementById('dsScroll');
  const pt=(x,y)=>{const r=wrap().getBoundingClientRect();return {x:(x-r.left)/r.width*_ds.pw,y:(1-(y-r.top)/r.height)*_ds.ph};};
  const activo=()=>_ds&&document.getElementById('dsDlg').classList.contains('show');
  // las casillas se ven chicas en el celular: vale tocar cerca
  function cercana(p){
    const tol=14*_ds.pw/wrap().getBoundingClientRect().width;let mejor=null,dm=tol;
    _ds.campos.forEach((c,i)=>{if(c.pag!==_ds.pag) return;
      const d=Math.hypot(Math.max(c.x-p.x,0,p.x-c.x-c.w),Math.max(c.y-p.y,0,p.y-c.y-c.h));if(d<dm){dm=d;mejor={i,parte:'campo'};}});
    return mejor;
  }
  function dentroSel(x,y){
    if(!_ds.sel) return false;
    const r=rectSel(),a=pt(x,y),mx=Math.max(30,_ds.pw*.04);
    return a.x>=r.x-mx&&a.x<=r.x+r.w+mx&&a.y>=r.y-mx&&a.y<=r.y+r.h+mx;
  }
  document.addEventListener('pointerdown',e=>{
    if(!activo()||!sc().contains(e.target)) return; // también se puede pellizcar sobre el fondo gris
    ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(ptrs.size===1){
      const m=e.target.closest&&e.target.closest('.ds-m');
      const hnd=e.target.closest&&e.target.closest('.ds-h');
      down={sx:e.clientX,sy:e.clientY,lx:e.clientX,ly:e.clientY,mov:false,cancel:false,m:m?{i:+m.dataset.i,parte:m.dataset.p}:null,res:hnd?hnd.dataset.h:null};
      if(down.res&&_ds.sel){const r=rectSel(),fx=down.res.includes('w')?r.x+r.w:r.x,fy=down.res.includes('n')?r.y:r.y+r.h;down.fijo={x:fx,y:fy};}
      if(down.m){const r=down.m.parte==='zona'?_ds.campos[down.m.i].zona:_ds.campos[down.m.i],p=pt(e.clientX,e.clientY);down.dx=p.x-r.x;down.dy=p.y-r.y;}
    }else if(ptrs.size===2){
      if(down) down.cancel=true;
      const [a,b]=[...ptrs.values()];
      const w0=wrap().getBoundingClientRect();
      pinch={dx0:Math.max(30,Math.abs(a.x-b.x)),dy0:Math.max(30,Math.abs(a.y-b.y)),d0:Math.hypot(a.x-b.x,a.y-b.y),zoom0:_ds.zoom,
        modo:'zoom',
        r0:_ds.sel?{...rectSel()}:null,fx:((a.x+b.x)/2-w0.left)/w0.width,fy:((a.y+b.y)/2-w0.top)/w0.height};
    }
  });
  document.addEventListener('pointermove',e=>{
    if(!activo()||!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch&&ptrs.size>=2){
      const [a,b]=[...ptrs.values()];
      if(pinch.modo==='tam'){
        const r=rectSel(),rx=Math.max(30,Math.abs(a.x-b.x))/pinch.dx0,ry=Math.max(30,Math.abs(a.y-b.y))/pinch.dy0;
        const cx=pinch.r0.x+pinch.r0.w/2,cy=pinch.r0.y+pinch.r0.h/2;
        r.w=Math.max(8,Math.min(_ds.pw-10,pinch.r0.w*rx));r.h=Math.max(8,Math.min(_ds.ph-10,pinch.r0.h*ry));
        r.x=Math.max(0,Math.min(_ds.pw-r.w,cx-r.w/2));r.y=Math.max(0,Math.min(_ds.ph-r.h,cy-r.h/2));
        pintarMarcas();
      }else{
        const base=document.getElementById('dsScroll').clientWidth-16||360,z=Math.max(1,Math.min(5,pinch.zoom0*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d0));
        _ds.zoom=z;wrap().style.width=Math.min(base*z,2400)+'px';
        const w1=wrap().getBoundingClientRect(),cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
        sc().scrollLeft+=(w1.left+pinch.fx*w1.width)-cx;sc().scrollTop+=(w1.top+pinch.fy*w1.height)-cy;
      }
      return;
    }
    if(!down||down.cancel) return;
    if(!down.mov&&Math.hypot(e.clientX-down.sx,e.clientY-down.sy)<7) return;
    down.mov=true;
    if(down.res&&down.fijo&&_ds.sel){ // estirar desde la esquina: la esquina opuesta queda fija
      const r=rectSel(),p=pt(e.clientX,e.clientY),fx=down.fijo.x,fy=down.fijo.y;
      let x0=Math.min(fx,p.x),x1=Math.max(fx,p.x),y0=Math.min(fy,p.y),y1=Math.max(fy,p.y);
      x0=Math.max(0,x0);x1=Math.min(_ds.pw,x1);y0=Math.max(0,y0);y1=Math.min(_ds.ph,y1);
      if(x1-x0<8) x1=x0+8; if(y1-y0<8) y1=y0+8;
      const w0=r.w,h0=r.h;
      r.x=x0;r.y=y0;r.w=x1-x0;r.h=y1-y0;
      if(_ds.todos&&_ds.grupo&&_ds.sel.parte==='campo'){ // todos los alineados toman la misma forma
        _ds.grupo.forEach(gi=>{if(gi===_ds.sel.i) return;const m=_ds.campos[gi];
          const nx=down.res.includes('w')?(m.x+m.w)-r.w:m.x,ny=down.res.includes('s')?(m.y+m.h)-r.h:m.y;
          m.w=r.w;m.h=r.h;m.x=Math.max(0,Math.min(_ds.pw-m.w,nx));m.y=Math.max(0,Math.min(_ds.ph-m.h,ny));});
      }
      pintarMarcas();
    }else if(down.m&&_ds.sel&&_ds.sel.i===down.m.i&&_ds.sel.parte===down.m.parte){ // mover la marca: solo si ya estaba elegida, así no se corre nada al desplazar la hoja
      const r=rectSel(),p=pt(e.clientX,e.clientY),ox=r.x,oy=r.y;
      r.x=Math.max(0,Math.min(_ds.pw-r.w,p.x-down.dx));r.y=Math.max(0,Math.min(_ds.ph-r.h,p.y-down.dy));
      if(_ds.todos&&_ds.grupo&&_ds.sel.parte==='campo'&&_ds.grupo.includes(_ds.sel.i)){ // se mueven todos juntos
        const dx=r.x-ox,dy=r.y-oy;
        _ds.grupo.forEach(gi=>{if(gi===_ds.sel.i) return;const m=_ds.campos[gi];m.x=Math.max(0,Math.min(_ds.pw-m.w,m.x+dx));m.y=Math.max(0,Math.min(_ds.ph-m.h,m.y+dy));});
      }
      pintarMarcas();
    }else{ // desplazar la hoja
      sc().scrollLeft-=e.clientX-down.lx;sc().scrollTop-=e.clientY-down.ly;
    }
    down.lx=e.clientX;down.ly=e.clientY;
  });
  function fin(e){
    if(!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if(pinch&&ptrs.size<2){
      const era=pinch.modo;pinch=null;
      if(era==='zoom'&&activo()) pintarPagDs(); // se vuelve a dibujar nítida al nuevo zoom
    }
    if(ptrs.size===0&&down){
      const d=down;down=null;
      if(!activo()) return;
      if(d.cancel||d.mov||d.res){dsCambio();return;}
      const p=pt(d.sx,d.sy),m=d.m||cercana(p);
      if(m) dsSel(m.i,m.parte);
      else if(_ds.sel) dsAccListo();
      else if(p.x>=0&&p.x<=_ds.pw&&p.y>=0&&p.y<=_ds.ph) dsDonde(p);
    }
  }
  document.addEventListener('pointerup',fin);document.addEventListener('pointercancel',fin);
})();

// texto de la hoja que le da nombre a un lugar: el del mismo renglón, primero a la izquierda
function dsTextoDe(x0,x1,yc,pag){
  const fr=(_ds.frases[pag]||[]).filter(f=>Math.abs(f.y+f.h*.35-yc)<=9&&f.s.replace(/[_\.\s]/g,'').length>=2);
  const izq=fr.filter(f=>f.x+f.w<=x0+4).sort((a,b)=>(b.x+b.w)-(a.x+a.w))[0];
  if(izq) return {f:izq,lado:'izq'};
  const der=fr.filter(f=>f.x>=x1-4&&f.x-x1<=40).sort((a,b)=>a.x-b.x)[0];
  return der?{f:der,lado:'der'}:null;
}
const dsEtiqueta=s=>{const p=puntosDe(s);return {n:limpiarEt(p.s).slice(0,60),p:p.p};};
function dsSeccion(c){
  const o=_ds.campos.filter(k=>k!==c&&k.pag===c.pag&&k.seccion).sort((a,b)=>Math.abs(a.y-c.y)-Math.abs(b.y-c.y))[0];
  if(o) c.seccion=o.seccion;
}
function dsAgregar(p){
  const t=TOOLS_DS[_ds.tool],tipo=_ds.tool;_ds.tool=null;
  const c={id:'p'+Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36),tipo,etiqueta:'',pag:_ds.pag,w:t.w,h:t.h,x:p.x-t.w/2,y:p.y-t.h/2};
  if(tipo==='firma') c.etiqueta='Firma';
  else if(tipo==='foto') c.etiqueta='Foto de la visita';
  else{
    const r=dsTextoDe(p.x-(tipo==='tilde'?t.w/2:2),p.x+(tipo==='tilde'?t.w/2:2),p.y,_ds.pag);
    if(r){ // toma el nombre del renglón y se acomoda a su altura
      const e=dsEtiqueta(r.f.s);c.etiqueta=e.n;
      if(tipo==='tilde'){c.y=r.f.y+r.f.h*.35-c.h/2;if(e.p) c.puntos=e.p;if(RE_CERRADO.test(e.n)) c.cierra=true;}
      else if(r.lado==='izq'&&p.x-(r.f.x+r.f.w)<170){
        const x=r.f.x+r.f.w+4,sig=Math.min(_ds.pw-30,...(_ds.frases[_ds.pag]||[]).filter(f=>Math.abs(f.y-r.f.y)<6&&f.x>=x).map(f=>f.x-4));
        c.x=x;c.y=r.f.y-2.5;c.w=Math.max(30,Math.min(tipo==='texto'||tipo==='auto'?300:90,sig-x));
      }
    }
    if(tipo==='auto'){const a=RX_AUTO.find(q=>q[0].test(c.etiqueta));c.fuente=a?a[1]:'fecha';c.etiqueta=FUENTES_AUTO[c.fuente];c.dudoso=!a;}
  }
  c.x=Math.max(0,Math.min(_ds.pw-c.w,c.x));c.y=Math.max(0,Math.min(_ds.ph-c.h,c.y));
  const dudoso=c.dudoso;delete c.dudoso;dsSeccion(c);
  _ds.campos.push(c);const i=_ds.campos.length-1;_ds.sel={i,parte:'campo'};calcGrupo();pintarMarcas();
  if(!c.etiqueta||dudoso||tipo==='suma'){dsEditar(i,true);return;}
  dsCambio();if(tipo==='tilde') dsOfrecerColumna(i);
}
// Con una casilla puesta, los demás renglones de la misma lista (mismo alineado, sin saltos grandes)
function dsColumna(i){
  const c=_ds.campos[i],yc=c.y+c.h/2,r=dsTextoDe(c.x,c.x+c.w,yc,c.pag);if(!r) return [];
  const L=r.f,fr=(_ds.frases[c.pag]||[]),medio=f=>f.y+f.h*.35,dy=yc-medio(L);
  const lista=fr.filter(f=>f!==L&&Math.abs(f.h-L.h)<1.5&&f.s.trim().length>2&&(Math.abs(f.x-L.x)<4||Math.abs(f.x+f.w/2-L.x-L.w/2)<8||Math.abs(f.x+f.w-L.x-L.w)<4)&&(r.lado==='izq'?f.x+f.w<=c.x+4:f.x>=c.x+c.w-4));
  const res=[];
  [1,-1].forEach(s=>{
    let y=medio(L),paso=0;
    for(const f of lista.filter(f=>(medio(f)-y)*s>3).sort((a,b)=>(medio(a)-medio(b))*s)){
      const d=Math.abs(medio(f)-y);if(d>(paso?paso*1.6:45)) break;
      if(fr.some(q=>q!==f&&Math.abs(medio(q)-medio(f))<6&&q.x<c.x+c.w+4&&q.x+q.w>c.x-4)) break; // en esa columna ya hay un texto: es el encabezado
      paso=paso?Math.max(paso,d):d;y=medio(f);
      const yy=y+dy-c.h/2;
      if(!_ds.campos.some(k=>k.pag===c.pag&&k.tipo==='tilde'&&Math.abs(k.y-yy)<c.h*.7&&Math.abs(k.x-c.x)<c.w)) res.push({f,y:yy});
    }
  });
  return res.sort((a,b)=>b.y-a.y);
}
function dsOfrecerColumna(i){
  const n=dsColumna(i).length;if(!n) return;
  dsMas('¿Pongo las demás casillas?',`<div class="pe-ayuda">Hay ${n} ${n===1?'renglón más':'renglones más'} en la misma lista. Puedo ponerle casilla a cada uno, con su nombre.</div><button class="btn ba" onclick="dsMasCerrar();dsCompletar(${i})">Sí, completar la lista</button><button class="btn bd" style="margin-top:8px" onclick="dsMasCerrar()">No, solo esta</button>`);
}
function dsCompletar(i){
  const c=_ds.campos[i],col=dsColumna(i);
  col.forEach(({f,y},j)=>{
    const e=dsEtiqueta(f.s),k={id:'p'+Date.now().toString(36)+j.toString(36)+Math.floor(Math.random()*1296).toString(36),tipo:'tilde',etiqueta:e.n||'Casilla',pag:c.pag,x:c.x,y,w:c.w,h:c.h};
    if(e.p) k.puntos=e.p;if(RE_CERRADO.test(k.etiqueta)) k.cierra=true;if(c.seccion) k.seccion=c.seccion;
    _ds.campos.push(k);
  });
  _ds.sel=null;pintarMarcas();dsCambio();showToast('Listo ✓ Agregué '+col.length+(col.length===1?' casilla':' casillas'));
}

// ── Editar un campo
let _dsEdI=null,_dsEdNuevo=false;
function dsEditar(i,nuevo){
  _dsEdI=i;_dsEdNuevo=!!nuevo;
  const c=_ds.campos[i];
  document.getElementById('dsEdTit').textContent=nuevo?'Agregar: '+DS_NOMBRE[c.tipo].toLowerCase():'Cambiar';
  document.getElementById('dsEdTipo').innerHTML=DS_OPC.map(o=>`<option value="${o[0]}"${o[0]===c.tipo?' selected':''}>${o[2]}</option>`).join('');
  document.getElementById('dsEdTipoBox').style.display=nuevo||c.via==='form'?'none':'';
  document.getElementById('dsEdMas').open=false;
  const nom=document.getElementById('dsEdNom');nom.value=c.etiqueta||'';
  nom.placeholder=c.tipo==='suma'?'Ej: Total de puntos':(c.tipo==='tilde'?'Ej: Comercio cerrado':'Nombre del campo');
  document.getElementById('dsEdNomBox').style.display=c.tipo==='auto'?'none':'';
  document.getElementById('dsEdAuto').style.display=c.tipo==='auto'?'':'none';
  document.getElementById('dsEdFuente').innerHTML=Object.entries(FUENTES_AUTO).map(([k,n])=>`<option value="${k}"${c.fuente===k?' selected':''}>${n}</option>`).join('');
  document.getElementById('dsEdPuntosBox').style.display=c.tipo==='tilde'?'':'none';
  document.getElementById('dsEdPuntos').value=c.puntos||'';
  document.getElementById('dsEdCierraBox').style.display=c.tipo==='tilde'?'':'none';
  document.getElementById('dsEdCierra').checked=!!c.cierra;
  document.getElementById('dsEdIrregBox').style.display=c.tipo==='tilde'?'':'none';
  document.getElementById('dsEdIrreg').checked=!!c.irregular;
  document.getElementById('dsEdObligBox').style.display=(c.tipo==='auto'||c.tipo==='suma'||c.tipo==='foto')?'none':'';
  document.getElementById('dsEdOblig').checked=!!c.obligatorio;
  // suma: de qué campos
  const sb=document.getElementById('dsEdSumaBox');
  if(c.tipo==='suma'){
    document.getElementById('dsEdModoZona').checked=!!c.zona;document.getElementById('dsEdModoLista').checked=!c.zona;
    dsEdModoSuma();
    const fuentes=_ds.campos.filter(x=>x!==c&&(x.tipo==='numero'||(x.tipo==='tilde'&&x.puntos)));
    sb.style.display='';
    document.getElementById('dsEdSuma').innerHTML=fuentes.length?fuentes.map(x=>`<label class="ds-chk"><input type="checkbox" value="${x.id}" ${(!c.suma||c.suma.includes(x.id))?'checked':''}> ${escapeHtml(x.etiqueta||'(sin nombre)')}${x.tipo==='tilde'?' · '+x.puntos+' pts':''}</label>`).join(''):'<div class="pled-nota">Todavía no marcaste campos de número ni tildes con puntos. Marcalos y volvé a editar este total.</div>';
  }else sb.style.display='none';
  document.getElementById('dsEdDlg').classList.add('show');
}
// Cambiar qué es (por si la app lo tomó por otra cosa)
function dsEdTipoCambia(k){
  const c=_ds.campos[_dsEdI];if(c.tipo===k) return;
  const nom=document.getElementById('dsEdNom').value.trim();if(nom) c.etiqueta=nom;
  c.tipo=k;['puntos','cierra','irregular','suma','zona','fuente','moneda'].forEach(x=>delete c[x]);
  const t=TOOLS_DS[k],cy=c.y+c.h/2;
  if(k==='tilde'||k==='firma'||k==='foto'||c.h>40||c.w<30){c.w=t.w;c.h=t.h;c.x=Math.min(c.x,_ds.pw-c.w);c.y=Math.max(0,Math.min(_ds.ph-c.h,cy-c.h/2));}
  if(k==='auto'){const a=RX_AUTO.find(q=>q[0].test(c.etiqueta));c.fuente=a?a[1]:'fecha';}
  if(k==='foto') c.etiqueta='Foto de la visita';
  calcGrupo();pintarMarcas();dsEditar(_dsEdI);
}
function dsEdModoSuma(){
  const z=document.getElementById('dsEdModoZona').checked;
  document.getElementById('dsEdSuma').style.display=z?'none':'';
  document.getElementById('dsEdZonaBox').style.display=z?'':'none';
  const c=_ds.campos[_dsEdI];
  document.getElementById('dsEdZonaEst').textContent=c&&c.zona?'✓ Zona marcada. Tocá el botón para moverla o cambiarla.':'Todavía no marcaste la zona.';
}
// pasa a marcar la zona sobre la hoja (se mueve y se estira con los dedos)
function dsMarcarZona(){
  const c=_ds.campos[_dsEdI];
  if(!document.getElementById('dsEdNom').value.trim()){showToast('Primero escribí el nombre del total',true);return;}
  c.etiqueta=document.getElementById('dsEdNom').value.trim();
  if(!c.zona){
    const sc=document.getElementById('dsScroll'),w=document.getElementById('dsWrap').getBoundingClientRect(),r=sc.getBoundingClientRect();
    const cx=((r.left+r.width/2-w.left)/w.width)*_ds.pw,cy=(1-((r.top+r.height/2-w.top)/w.height))*_ds.ph;
    const zw=_ds.pw*.55,zh=_ds.ph*.07;
    c.zona={pag:_ds.pag,w:zw,h:zh,x:Math.max(0,Math.min(_ds.pw-zw,cx-zw/2)),y:Math.max(0,Math.min(_ds.ph-zh,cy-zh/2))};
  }
  _ds.pag=c.zona.pag;document.getElementById('dsEdDlg').classList.remove('show');
  _ds.sel={i:_dsEdI,parte:'zona'};pintarPagDs();
  showToast('Estirá la zona con dos dedos y arrastrala sobre los números a sumar');
}
function dsEdGuardar(){
  const c=_ds.campos[_dsEdI];
  if(c.tipo==='auto'){c.fuente=document.getElementById('dsEdFuente').value;c.etiqueta=FUENTES_AUTO[c.fuente];}
  else{
    const n=document.getElementById('dsEdNom').value.trim();
    if(!n){showToast('Escribí el nombre del campo',true);return;}
    c.etiqueta=n;
  }
  if(c.tipo==='tilde'){c.puntos=parseFloat(document.getElementById('dsEdPuntos').value)||0;if(!c.puntos)delete c.puntos;c.cierra=document.getElementById('dsEdCierra').checked;c.irregular=document.getElementById('dsEdIrreg').checked;if(!c.irregular)delete c.irregular;}
  if(c.tipo!=='auto'&&c.tipo!=='suma') c.obligatorio=document.getElementById('dsEdOblig').checked;
  if(c.tipo==='suma'){
    if(document.getElementById('dsEdModoZona').checked){
      if(!c.zona){showToast('Marcá la zona de suma o elegí «Campos que elijo»',true);return;}
      delete c.suma;
    }else{
      delete c.zona;
      const marc=[...document.querySelectorAll('#dsEdSuma input:checked')].map(i=>i.value),todos=document.querySelectorAll('#dsEdSuma input').length;
      if(marc.length===todos) delete c.suma; else c.suma=marc; // sin lista = todos
    }
  }
  document.getElementById('dsEdDlg').classList.remove('show');calcGrupo();pintarMarcas();dsCambio();
  if(_dsEdNuevo&&c.tipo==='tilde') dsOfrecerColumna(_dsEdI);
}
function dsEdTamano(f){const ids=(_ds.todos&&_ds.grupo&&_ds.grupo.includes(_dsEdI))?_ds.grupo:[_dsEdI];ids.forEach(i=>{const c=_ds.campos[i];if(!c) return;const cx=c.x+c.w/2,cy=c.y+c.h/2;c.w*=f;c.h*=f;c.x=Math.max(0,Math.min(_ds.pw-c.w,cx-c.w/2));c.y=Math.max(0,Math.min(_ds.ph-c.h,cy-c.h/2));});pintarMarcas();}
function dsEdBorrar(){
  _ds.sel=null;_ds.campos.splice(_dsEdI,1);document.getElementById('dsEdDlg').classList.remove('show');pintarMarcas();dsCambio();
}
function dsEdCancelar(){
  if(!_dsEdNuevo){_ds.campos=JSON.parse(_ds.foto);} // lo que se tocó en la ventana no queda
  else{_ds.campos.splice(_dsEdI,1);_ds.sel=null;}
  document.getElementById('dsEdDlg').classList.remove('show');pintarMarcas();
}

function guardarDisenador(){
  const pl=planillas.find(x=>x.id===_ds.id);if(!pl) return;
  const campos=_ds.campos.filter(c=>c.tipo==='auto'||c.etiqueta);
  if(!campos.length){showToast('Marcá al menos un lugar para poder usarla',true);return;}
  pl.campos=campos;pl.nombre=document.getElementById('dsNombre').value.trim()||pl.nombre;
  delete pl.firma; // la firma ahora es un campo más (si hacía falta)
  lsSet(SK.planillas,planillas);plDefId=pl.id;lsSet(SK.plDef,pl.id);
  cerrarDisenador();aplicarPlantilla();renderPlanillas();
  showToast('Listo ✓ Ya estás usando «'+pl.nombre+'»');
}
// Probar: la planilla completada con una visita inventada, sin guardar nada
async function dsProbar(){
  const dlg=document.getElementById('plVistaDlg'),box=document.getElementById('plVistaBox'),pl=planillas.find(x=>x.id===_ds.id);
  box.innerHTML='<div class="pv-carga">Completando una visita de ejemplo…</div>';dlg.classList.add('show');
  try{
    const campos=JSON.parse(JSON.stringify(_ds.campos)),extra={};
    campos.forEach(c=>{extra[c.id]=c.tipo==='tilde'?'Sí':c.tipo==='numero'?'125':c.tipo==='fecha'?hoy():c.tipo==='firma'?dsFirmaEjemplo():c.tipo==='texto'?'Ejemplo':'';});
    const b64=await rellenarPorCampos(pl.b64,{campos},{id:'123',nombre:'Kiosco de ejemplo',dir:'Calle Ejemplo 123',localidad:'Rosario',tipo:'Kiosco'},{planilla:{fecha:hoy(),hora:ahora(),extra}});
    await pintarVistaPdf(b64,box);
  }catch(err){console.error('probar:',err);box.innerHTML='<div class="pv-carga">No se pudo armar la prueba con este PDF.</div>';}
}
function dsFirmaEjemplo(){
  const c=document.createElement('canvas');c.width=500;c.height=200;const x=c.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,500,200);x.strokeStyle='#0b1b4d';x.lineWidth=6;x.lineCap='round';x.beginPath();x.moveTo(60,140);x.bezierCurveTo(130,10,170,190,230,80);x.bezierCurveTo(270,20,300,170,440,90);x.stroke();
  return c.toDataURL('image/png');
}

// ── Cálculo de sumas (en el formulario y en el PDF)
function valorSuma(c,valores,campos){
  let fuentes;
  if(c.zona){ // zona de la hoja: se suman todos los números (y tildes con puntos) cuyo centro cae adentro
    const z=c.zona;
    fuentes=campos.filter(x=>x!==c&&(x.tipo==='numero'||(x.tipo==='tilde'&&x.puntos))&&(x.pag||0)===z.pag&&x.x+x.w/2>=z.x&&x.x+x.w/2<=z.x+z.w&&x.y+x.h/2>=z.y&&x.y+x.h/2<=z.y+z.h);
  }else fuentes=campos.filter(x=>x!==c&&(c.suma?c.suma.includes(x.id):(x.tipo==='numero'||(x.tipo==='tilde'&&x.puntos))));
  let t=0;
  fuentes.forEach(x=>{
    if(x.tipo==='numero') t+=parseFloat(String(valores[x.id]).replace(',','.'))||0;
    else if(x.tipo==='tilde'&&valores[x.id]==='Sí') t+=x.puntos||0;
  });
  return Math.round(t*100)/100;
}

// ── Rellenar el PDF según los campos marcados
async function rellenarPorCampos(pdfB64,plPdf,punto,visita){
  if(!window.PDFLib) throw new Error('pdf-lib no cargó');
  const {PDFDocument,StandardFonts,rgb}=window.PDFLib;
  const bin=atob(pdfB64.replace(/\s/g,''));const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  const doc=await PDFDocument.load(bytes),f=await doc.embedFont(StandardFonts.Helvetica),fb=await doc.embedFont(StandardFonts.HelveticaBold);
  let form=null;try{form=doc.getForm();}catch(e){}
  const pl=visita.planilla||{},val=pl.extra||{},campos=plPdf.campos||[],paginas=doc.getPages();
  const L=s=>String(s==null?'':s).replace(/[^\x20-\x7E\xA1-\xFF]/g,'');
  const auto={fecha:pl.fecha||hoy(),hora:pl.hora||ahora(),id:punto.id||'',direccion:(punto.dir||'')+(punto.localidad?' - '+punto.localidad:''),localidad:punto.localidad||'',nombre:punto.nombre||'',rubro:pl.rubro||punto.tipo||''};
  if(campos.some(c=>c.fuente==='localidad')) auto.direccion=punto.dir||''; // si la hoja tiene su lugar para la localidad, no se repite
  const monto=(c,v)=>(c.tipo==='numero'&&c.moneda&&v!==undefined&&String(v).trim()!=='')?fmtMonto(parseFloat(String(v).replace(',','.'))||0):(c.tipo==='fecha'&&/^\d{4}-\d\d-\d\d$/.test(v||'')?v.split('-').reverse().join('/'):v); // 12,50 y 23/12/2026, como en pantalla
  const texto=(pg,c,s)=>{
    if(c.h>=26&&c.tipo==='texto'){ // recuadro grande: en varios renglones
      const pars=String(s==null?'':s).split(/\n/).map(L);if(!pars.join('').trim()) return;
      let tam=10,lin;
      for(;;tam-=.5){
        lin=[];
        for(const q of pars){let r='';for(const w of q.split(/\s+/)){const t=r?r+' '+w:w;if(r&&f.widthOfTextAtSize(t,tam)>c.w-4){lin.push(r);r=w;}else r=t;}lin.push(r);}
        if(tam<=5.5||(lin.length*tam*1.22<=c.h-2&&lin.every(l=>f.widthOfTextAtSize(l,tam)<=c.w-2))) break;
      }
      lin.slice(0,Math.max(1,Math.floor((c.h-1)/(tam*1.22)))).forEach((l,i)=>pg.drawText(l,{x:c.x+2,y:c.y+c.h-tam*(1+i*1.22),size:tam,font:f,color:rgb(0,0,0)}));
      return;
    }
    s=L(s);if(!s) return;
    let tam=Math.max(7,Math.min(12,c.h*.8));
    while(tam>6&&f.widthOfTextAtSize(s,tam)>c.w-2) tam-=.5;
    pg.drawText(s,{x:c.x+1,y:c.y+(c.h-tam)/2+tam*.18,size:tam,font:f,color:rgb(0,0,0)});
  };
  for(const c of campos){
    const pg=paginas[Math.min(c.pag||0,paginas.length-1)],v=monto(c,val[c.id]);
    if(c.via==='form'&&form){ // campo real del formulario del PDF
      try{
        if(c.tipo==='tilde'){const cb=form.getCheckBox(c.nombreForm);if(v==='Sí')cb.check();else cb.uncheck();}
        else if(c.tipo==='texto'||c.tipo==='numero'||c.tipo==='fecha'||c.tipo==='auto'||c.tipo==='suma'){
          const txt=c.tipo==='auto'?auto[c.fuente]:(c.tipo==='suma'?(c.moneda?fmtMonto(valorSuma(c,val,campos)):String(valorSuma(c,val,campos))):v);
          if(txt) form.getTextField(c.nombreForm).setText(L(txt));
        }
      }catch(e){console.warn('campo del formulario:',e);}
      continue;
    }
    if(c.tipo==='tilde'){
      if(v==='Sí'){const t=Math.min(c.w,c.h)*1.15;pg.drawText('X',{x:c.x+(c.w-fb.widthOfTextAtSize('X',t))/2,y:c.y+(c.h-t)/2+t*.12,size:t,font:fb,color:rgb(0,0,0)});}
    }else if(c.tipo==='auto') texto(pg,c,auto[c.fuente]);
    else if(c.tipo==='suma') texto(pg,c,c.moneda?fmtMonto(valorSuma(c,val,campos)):String(valorSuma(c,val,campos)));
    else if(c.tipo==='foto'){ // la foto de la visita va dentro de la planilla, en este recuadro
      if(pl.foto){
        try{
          const im=await doc.embedJpg(Uint8Array.from(atob(pl.foto.replace(/^data:image\/\w+;base64,/,'')),ch=>ch.charCodeAt(0)));
          const e=Math.min(c.w/im.width,c.h/im.height),w=im.width*e,h=im.height*e;
          pg.drawImage(im,{x:c.x+(c.w-w)/2,y:c.y+(c.h-h)/2,width:w,height:h});
        }catch(e){console.warn('foto en la planilla:',e);}
      }
    }else if(c.tipo==='firma'){
      if(v){
        try{const f1=await firmaRecortada(doc,v,c.w,c.h,true);pg.drawImage(f1.im,{x:c.x+(c.w-f1.w)/2,y:c.y+(c.h-f1.h)/2,width:f1.w,height:f1.h});}
        catch(e){console.warn('firma en la planilla:',e);}
      }
    }else texto(pg,c,v);
  }
  try{if(form) form.flatten();}catch(e){}
  await marcaDeAgua(doc,'discreta');
  return await doc.saveAsBase64({dataUri:false});
}
