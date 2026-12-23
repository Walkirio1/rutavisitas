// Lista de direcciones desde una foto (OCR) y lector con IA (apagado)
// ── LECTOR CON IA (letra a mano): usa la clave que cada persona pega en Ajustes (queda solo en su celular)
const SK_IA='sube:iakey';
const FUNC_IA=false; // lector con IA: se deja apagado; se activará más adelante para quienes quieran la versión paga
const PROMPT_IA='Esta foto es una lista de direcciones de la ciudad de Rosario, Argentina (puede estar escrita a mano). Transcribila: una dirección por línea, en formato "Calle Altura" (por ejemplo "Pedro Medrano 2870"). Si una línea trae un ID o un nombre de local, ponelo antes separado con " ; " (ID ; nombre ; dirección). No numeres las líneas, no agregues explicaciones ni texto extra: solo las líneas. Si no podés leer una palabra, escribí tu mejor intento.';
async function fotoParaIA(file){
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url;});
    const r=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight));
    const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*r);c.height=Math.round(img.naturalHeight*r);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    return c.toDataURL('image/jpeg',.85).split(',')[1];
  }finally{URL.revokeObjectURL(url);}
}
async function leerConIA(file,key){
  const b64=await fotoParaIA(file);
  if(key.startsWith('AIza')){
    let ult=null;
    for(const m of ['gemini-2.5-flash','gemini-2.0-flash','gemini-flash-latest']){
      const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+m+':generateContent?key='+encodeURIComponent(key),{
        method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({contents:[{parts:[{inline_data:{mime_type:'image/jpeg',data:b64}},{text:PROMPT_IA}]}]})});
      if(r.status===404){ult=r;continue;}
      if(!r.ok) throw new Error(errorIA(r.status));
      const d=await r.json();
      return ((d.candidates||[])[0]?.content?.parts||[]).map(x=>x.text||'').join('\n');
    }
    throw new Error(errorIA(ult?ult.status:0));
  }
  const r=await fetch('https://api.anthropic.com/v1/messages',{
    method:'POST',
    headers:{'content-type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
    body:JSON.stringify({model:'claude-sonnet-5-5',max_tokens:1500,messages:[{role:'user',content:[
      {type:'image',source:{type:'base64',media_type:'image/jpeg',data:b64}},{type:'text',text:PROMPT_IA}]}]})});
  if(!r.ok) throw new Error(errorIA(r.status));
  const d=await r.json();
  return (d.content||[]).map(x=>x.text||'').join('\n');
}
function errorIA(st){
  if(st===401||st===403||st===400) return 'La clave no sirve o no tiene permiso. Revisala en Ajustes → Lector con IA.';
  if(st===429) return 'Se pasó el límite de uso de la clave. Probá en un rato.';
  if(st===402) return 'La clave no tiene saldo.';
  return 'El servicio de IA no respondió (código '+st+').';
}
function configurarIA(){
  closeCfg();
  const act=lsGet(SK_IA);
  const k=prompt('Lector con IA para letra a mano.\n\nPegá tu clave:\n• Gratis: de Google AI Studio (empieza con AIza)\n• O de Anthropic (empieza con sk-ant-)\n\nQueda guardada solo en este celular. Dejá vacío para quitarla.',act||'');
  if(k===null) return;
  const v=k.trim();
  if(!v){lsDel(SK_IA);actualizarIAEst();showToast('Lector con IA desactivado');return;}
  if(!/^(AIza|sk-ant-)/.test(v)){showToast('Esa clave no parece válida (AIza… o sk-ant-…)',true);return;}
  lsSet(SK_IA,v);actualizarIAEst();showToast('Lector con IA activado ✓');
}
function actualizarIAEst(){const b=document.getElementById('btnIA');if(b&&FUNC_IA)b.style.display='';const e=document.getElementById('iaEst');if(e)e.textContent=lsGet(SK_IA)?'Activado ✓ (lee letra a mano)':'Sin activar · tocá para configurar';}

// ── LISTA DE DIRECCIONES DESDE UNA FOTO (OCR en el celular con Tesseract, gratis)
let _tessP=null;
function cargarTesseract(){
  if(window.Tesseract) return Promise.resolve();
  if(_tessP) return _tessP;
  _tessP=new Promise((res,rej)=>{
    const sc=document.createElement('script');
    sc.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    sc.onload=res;sc.onerror=()=>{_tessP=null;rej(new Error('No se pudo cargar el lector. Revisá tu internet.'));};
    document.head.appendChild(sc);
  });
  return _tessP;
}
// Deja la foto lista para leer: empareja la luz (sombras), la endereza y borra las líneas de las tablas, que no dejan leer nada
async function prepararFotoOCR(file,giro=0){
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('no pude abrir esa foto'));i.src=url;});
    const m=2200,r=Math.min(2,m/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.round(img.naturalWidth*r),h=Math.round(img.naturalHeight*r);
    const pintar=ang=>{
      const deRo=giro%180!==0,c=document.createElement('canvas');c.width=deRo?h:w;c.height=deRo?w:h;
      const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
      x.translate(c.width/2,c.height/2);x.rotate((giro+ang)*Math.PI/180);x.drawImage(img,-w/2,-h/2,w,h);x.setTransform(1,0,0,1,0,0);
      return [c,x];
    };
    let [c,x]=pintar(0),g=emparejarLuz(x,c.width,c.height);
    const ang=anguloTexto(g,c.width,c.height);
    if(Math.abs(ang)>.25){[c,x]=pintar(ang);g=emparejarLuz(x,c.width,c.height);}
    const cols=borrarLineas(g,c.width,c.height);
    const d=x.createImageData(c.width,c.height);
    for(let i=0,j=0;i<g.length;i++,j+=4){d.data[j]=d.data[j+1]=d.data[j+2]=g[i];d.data[j+3]=255;}
    x.putImageData(d,0,0);c.columnas=cols;let tinta=0;for(let i=0;i<g.length;i+=7) if(g[i]<110) tinta++;c.vacia=tinta*7<g.length*.0004;
    return c;
  }finally{URL.revokeObjectURL(url);}
}
// cada punto se compara con el promedio de alrededor: el papel queda blanco aunque tenga sombra
function emparejarLuz(x,w,h){
  const a=x.getImageData(0,0,w,h).data,g=new Uint8ClampedArray(w*h),S=new Float64Array((w+1)*(h+1)),R=Math.round(Math.max(w,h)/45);
  for(let y=0,p=0;y<h;y++){let f=0;for(let i=0;i<w;i++,p++){const v=(a[p*4]*.3+a[p*4+1]*.59+a[p*4+2]*.11)|0;g[p]=v;f+=v;S[(y+1)*(w+1)+i+1]=S[y*(w+1)+i+1]+f;}}
  const o=new Uint8ClampedArray(w*h);
  for(let y=0;y<h;y++){const y0=Math.max(0,y-R),y1=Math.min(h,y+R+1);for(let i=0;i<w;i++){
    const x0=Math.max(0,i-R),x1=Math.min(w,i+R+1),m=(S[y1*(w+1)+x1]-S[y0*(w+1)+x1]-S[y1*(w+1)+x0]+S[y0*(w+1)+x0])/((y1-y0)*(x1-x0));
    const q=g[y*w+i]/(m||1);o[y*w+i]=q>.88||m<45?255:q<.45?0:(q-.45)/.43*255;
  }}
  return o;
}
// inclinación de los renglones: se prueba cada ángulo y gana el que mejor separa renglón de espacio
function anguloTexto(g,w,h){
  const p=Math.max(1,Math.round(w/700)),xs=[],ys=[];
  for(let y=0;y<h;y+=p) for(let x=0;x<w;x+=p) if(g[y*w+x]<110){xs.push(x-w/2);ys.push(y-h/2);}
  if(xs.length<200) return 0;
  const punt=a=>{const t=Math.tan(a*Math.PI/180),b=new Float32Array(Math.ceil(h*1.6/p)+4);for(let i=0;i<xs.length;i++){const k=Math.round((ys[i]+xs[i]*t+h*.8)/p);if(k>=0&&k<b.length)b[k]++;}let s=0;for(let i=1;i<b.length;i++){const d=b[i]-b[i-1];s+=d*d;}return s;};
  let mejor=0,mp=punt(0)*1.02;
  for(let a=-9;a<=9;a+=.5){const v=punt(a);if(v>mp){mp=v;mejor=a;}}
  for(const a of [mejor-.25,mejor+.25]){const v=punt(a);if(v>mp){mp=v;mejor=a;}}
  return mejor;
}
// borra rayas largas (horizontales y verticales) y devuelve dónde estaban las verticales: son las columnas
function borrarLineas(g,w,h){
  const n=v=>v<150,quitar=[],LH=Math.round(w*.07),LV=Math.round(h*.055),cu=new Uint32Array(w);
  for(let y=0;y<h;y++){let ini=-1,hue=0;for(let x=0;x<=w;x++){if(x<w&&n(g[y*w+x])){if(ini<0)ini=x;hue=0;}else if(ini>=0&&(++hue>3||x===w)){if(x-hue-ini>LH)quitar.push([ini,y,x-hue+1,y+1]);ini=-1;hue=0;}}}
  for(let x=0;x<w;x++){let ini=-1,hue=0;for(let y=0;y<=h;y++){if(y<h&&n(g[y*w+x])){if(ini<0)ini=y;hue=0;}else if(ini>=0&&(++hue>3||y===h)){if(y-hue-ini>LV){quitar.push([x,ini,x+1,y-hue+1]);cu[x]+=y-hue-ini;}ini=-1;hue=0;}}}
  for(const [x0,y0,x1,y1] of quitar){const vert=x1-x0===1;for(let y=Math.max(0,y0-(vert?0:1));y<Math.min(h,y1+(vert?0:1));y++)for(let x=Math.max(0,x0-(vert?1:0));x<Math.min(w,x1+(vert?1:0));x++)g[y*w+x]=255;}
  const cols=[];for(let x=0;x<w;x++) if(cu[x]>h*.2&&(!cols.length||x-cols[cols.length-1]>w*.02)) cols.push(x);
  return cols;
}
// Palabras sueltas con su lugar → renglones; un hueco grande (o la línea de la tabla) separa una columna de otra
function renglonesDeOCR(words,cols){
  const p=(words||[]).filter(q=>q.confidence>25&&/[\p{L}\d#°]|^[-–—;]$/u.test(q.text)).map(q=>({t:q.text.replace(/[|_[\]{}]/g,''),x0:q.bbox.x0,x1:q.bbox.x1,y:(q.bbox.y0+q.bbox.y1)/2,h:q.bbox.y1-q.bbox.y0})).filter(q=>q.t);
  if(!p.length) return [];
  const alto=p.filter(q=>/[\p{L}\d]/u.test(q.t)).map(q=>q.h).sort((a,b)=>a-b)[p.length>>1]||p[0].h,ren=[];
  p.sort((a,b)=>a.y-b.y);
  for(const q of p){const r=ren.find(k=>Math.abs(k.y-q.y)<alto*.6);if(r){r.p.push(q);r.y+=(q.y-r.y)/r.p.length;}else ren.push({y:q.y,p:[q]});}
  ren.sort((a,b)=>a.y-b.y);
  const enCol=x=>{let i=0;while(i<cols.length&&cols[i]<x) i++;return i;},tabla=cols.length>=2;
  return ren.map(r=>{
    r.p.sort((a,b)=>a.x0-b.x0);let s='';
    r.p.forEach((q,i)=>{const a=r.p[i-1];if(a){if(tabla){for(let k=enCol((a.x0+a.x1)/2);k<enCol((q.x0+q.x1)/2);k++) s+=' ;';}else if(q.x0-a.x1>alto*1.7) s+=' ;';s+=' ';}else if(tabla) for(let k=Math.max(1,enCol((q.x0+q.x1)/2));k>1;k--) s+='; ';s+=q.t;});
    return s;
  });
}
// confusiones típicas del lector: "l452" → "1452", "q de Julio" → "9 de Julio"
function corregirOCR(l){
  return l.replace(/(\s)[agq](?=\d{2,3}(?:\s*bis)?(?:\s*;|$))/g,'$19').replace(/(^|[\s;])[qg](?= de (?:julio|agosto|septiembre|diciembre)\b)/gi,'$19')
    .replace(/(^|[\s;])[Il|](?=º? de (?:mayo|enero)\b)/g,'$11')
    .replace(/(^|\s)(?=[\dOoIlSB]*\d[\dOoIlSB]*\d|[OoIlSB]?\d{2})([\dOoIlSB]{3,5})(?=\s|;|$)/g,(m,a,n)=>a+n.replace(/[Oo]/g,'0').replace(/[Il]/g,'1').replace(/S/g,'5').replace(/B/g,'8'));
}
async function leerFotoOCR(file){
  let worker;
  try{
    worker=await Tesseract.createWorker('spa',1,{logger:m=>{
      if(m.status==='recognizing text') ocrEstado('Leyendo la lista… '+Math.round(m.progress*100)+'%',.2+m.progress*.8);
      else if(/loading|initializ/.test(m.status||'')) ocrEstado('Preparando el lector…',.1);
    }});
    await worker.setParameters({tessedit_pageseg_mode:'11',user_defined_dpi:'200'});
    let mejor=null;
    for(const giro of [0,90,270,180]){ // si no se entiende, puede estar girada
      const c=await prepararFotoOCR(file,giro),d=(await worker.recognize(c)).data;
      const lineas=limpiarLineasOCR(renglonesDeOCR(d.words,c.columnas).join('\n')).map(corregirOCR);
      const n=lineas.filter(l=>l.split(';').some(x=>pareceDir(x))).length,letras=(d.words||[]).filter(q=>q.confidence>70&&q.text.length>3).length;
      if(!mejor||n>mejor.n||(n===mejor.n&&letras>mejor.letras)) mejor={n,letras,lineas};
      if(mejor.n>=2||c.vacia) break;
    }
    // numeración de los renglones (aunque se haya perdido el punto) y manchas que no son parte de la lista
    let l=mejor.lineas.map((t,i)=>{const m=t.match(/^(\d{1,3})[.)]?\s+(?=[A-ZÁÉÍÓÚÑ])/);return m&&Math.abs(m[1]-i-1)<=2?t.slice(m[0].length):t;});
    const conDir=t=>t.split(/;|\s[-–—]\s/).some(x=>pareceDir(x));
    if(mejor.n>=2&&mejor.n>=l.length*.4) l=l.filter(t=>conDir(t)||t.split(';').filter(tipoCol).length>=2);
    const filas=l.map(t=>t.split(';').map(x=>x.trim())),nc=Math.max(0,...filas.map(f=>f.length)); // columnas que quedaron vacías (el borde de la hoja)
    const util=Array.from({length:nc},(_,c)=>filas.filter(f=>f[c]).length>Math.max(1,filas.length*.15)||filas.length<3&&filas.some(f=>f[c]));
    return filas.map(f=>f.filter((_,c)=>util[c]).join(' ; ').replace(/(\s*;)+\s*$/,'')).filter(Boolean);
  }finally{if(worker) try{await worker.terminate();}catch(e){}}
}
function ocrEstado(msg,pct){
  const e=document.getElementById('ocrEst');if(e)e.textContent=msg;
  const b=document.getElementById('ocrBarIn');if(b&&pct!=null)b.style.width=Math.round(pct*100)+'%';
}
function ocrEscribir(){
  ocrSugerirLoc();
  const dlg=document.getElementById('ocrDlg'),txt=document.getElementById('ocrTxt');
  txt.value='';document.getElementById('ocrOk').disabled=false;
  document.getElementById('ocrBar').style.display='none';
  document.getElementById('ocrTit').textContent='Escribí o pegá tu lista';
  ocrEstado('Una dirección por línea, con calle y altura.',null);
  dlg.classList.add('show');setTimeout(()=>txt.focus(),300);
}
// localidad sugerida: la más repetida en la lista actual o la última que se usó
function ocrSugerirLoc(){
  const n={};puntos.forEach(p=>{const l=(p.localidad||'').trim();if(l)n[l]=(n[l]||0)+1;});
  const top=Object.entries(n).sort((a,b)=>b[1]-a[1])[0];
  document.getElementById('ocrLoc').value=(top&&top[0])||lsGet('sube:ultloc')||'';
}
function ocrCerrar(){document.getElementById('ocrDlg').classList.remove('show');}
async function ocrArchivo(input){
  const file=input.files[0];input.value='';
  if(!file) return;
  ocrSugerirLoc();
  const dlg=document.getElementById('ocrDlg'),txt=document.getElementById('ocrTxt'),ok=document.getElementById('ocrOk');
  document.getElementById('ocrTit').textContent='Lista leída de la foto';
  txt.value='';ok.disabled=true;dlg.classList.add('show');
  document.getElementById('ocrBar').style.display='block';
  try{
    const claveIA=FUNC_IA&&lsGet(SK_IA);
    if(claveIA){
      ocrEstado('Leyendo la lista con IA (aguantá unos segundos)…',.4);
      try{
        const t=await leerConIA(file,claveIA);
        txt.value=t.split(/\r?\n/).map(l=>l.replace(/^[\s\-•*]+/,'').replace(/^\d{1,3}\s*[.)]\s+(?=\D)/,'').trim()).filter(l=>l.length>=4).join('\n');
        ocrEstado(txt.value?'Listo. Revisá el texto y corregí lo que haga falta.':'La IA no encontró direcciones. Probá con otra foto.',1);
        ok.disabled=false;return;
      }catch(e){
        console.error('ia:',e);
        ocrEstado((e&&e.message?e.message:'Error con la IA')+' Probando con el lector común…',.1);
      }
    }
    ocrEstado('Preparando la foto…',.03);
    ocrEstado('Cargando el lector (la primera vez baja unos 10 MB)…',.06);
    await cargarTesseract();
    txt.value=(await leerFotoOCR(file)).join('\n');
    ocrEstado(txt.value?'Listo. Revisá el texto y corregí lo que haga falta.':'No se pudo leer texto. Probá con otra foto más derecha y con buena luz.',1);
  }catch(e){
    console.error('ocr:',e);
    ocrEstado('Error: '+(e&&e.message?e.message:'no se pudo leer la foto')+'. Podés escribir o pegar la lista acá.',0);
  }
  ok.disabled=false;
}
function limpiarLineasOCR(t){
  return t.split(/\r?\n/).map(l=>l
      .replace(/^[\s\-–—•*·|_\[\]()]+/,'')           // viñetas
      .replace(/^\d{1,3}\s*[.)\-:]\s+(?=\D)/,'')    // numeración "1. " / "2) "
      .replace(/[|_]+/g,' ').replace(/(\s*;)+\s*$/,'').replace(/\s+/g,' ').trim())
    .filter(l=>l.length>=5&&/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(l));
}
function ocrArmarRuta(){
  let lineas=document.getElementById('ocrTxt').value.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  if(!lineas.length){showToast('No hay direcciones para cargar',true);return;}
  const loc=document.getElementById('ocrLoc').value.trim();
  if(!loc){showToast('Escribí la localidad de estas direcciones',true);document.getElementById('ocrLoc').focus();return;}
  const r=parsearFilasExcel(filasDeTexto(lineas.join('\n')));
  if(!r.nuevos.some(n=>pareceDir(n.dir))){showToast('No encontré direcciones en ese texto',true);return;}
  if(cargarEnRuta(r,loc)) ocrCerrar();
}
// suma los lugares leídos (de una foto, escritos o dictados) y los pone en la ruta
function cargarEnRuta(r,loc){
  quitarEjemplo(true);
  // mismo límite que al importar un Excel: se cargan las que entran y se avisa
  const max=topePuntosRuta(),lugar=Math.max(0,max-(esPro()?sel.size:Math.max(puntos.length,sel.size))),corto=r.nuevos.length>lugar;
  if(!lugar){hayLugarEnRuta()&&showToast(nombrePlan()+' permite hasta '+max+' puntos por día',true);return false;}
  if(corto) r.nuevos=r.nuevos.slice(0,lugar);
  lsSet('sube:ultloc',loc);
  r.nuevos.forEach(n=>{if(!n.localidad) n.localidad=loc;});
  const nuevos=sumarLugares(r,'sumar').lista;
  nuevos.forEach(n=>sel.add(n.id));
  lsSet(SK.puntos,puntos);lsSet(SK.sel,[...sel]);
  agregarAbrir(false);renderP();updStats();
  showToast((nuevos.length===1?'1 dirección cargada':nuevos.length+' direcciones cargadas')+' y en la ruta ✓'+(corto?' · tu plan llega hasta '+max:''));
  if(corto&&typeof abrirModalPlan==='function') setTimeout(()=>abrirModalPlan('puntos'),350);
  setTimeout(()=>geocodificarTodos(true),400);
  triggerAutosave();
  return true;
}
