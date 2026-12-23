// Detección automática de campos en una planilla PDF: casillas (cuadraditos), datos como "Fecha:", totales, firma y más.
// Si el PDF es un formulario rellenable, se usan sus campos reales. El usuario solo revisa la lista (nada de marcar a mano).

// ── texto de la hoja agrupado en frases (con su posición en puntos del PDF)
const RX_GLIFO=/[☐□▢❏❐❑❒◻⬜🔲]|\(\s{1,4}\)|\[\s{0,4}\]/;
const RX_HUECO=/(?:_{3,}(?:\s*[\/\-]\s*_{2,}){1,2}|_{3,}|\.{5,}|…{2,})/g; // renglón para escribir: ______ · ........ · __/__/____
// dónde empieza cada letra: se mide con una letra parecida y se ajusta al ancho real del texto
let _medidor=null;
function posDeLetras(s,x,w){
  if(!_medidor) _medidor=document.createElement('canvas').getContext('2d');
  _medidor.font='20px Arial, Helvetica, sans-serif';const t=_medidor.measureText(s).width||1;
  return i=>x+_medidor.measureText(s.slice(0,i)).width*w/t;
}
// elementos de texto de la hoja; los caracteres de casilla (☐ □ …) se separan: quedan como casillas aparte
async function itemsDePagina(pg){
  const tc=await pg.getTextContent(),it=[],glifos=[];
  for(const i of tc.items){
    const str=i.str||'';if(!str.trim()) continue;
    const x=i.transform[4],y=i.transform[5],h=Math.abs(i.transform[3])||i.height||9;
    if(!RX_GLIFO.test(str)){it.push({s:str,x,y,w:i.width,h});continue;}
    const en=posDeLetras(str,x,i.width),rx=new RegExp(RX_GLIFO.source,'gu');let d=0,m;
    const trozo=(a,b)=>{const t=str.slice(a,b);if(!t.trim()) return;const i0=a+t.length-t.trimStart().length,i1=a+t.trimEnd().length;it.push({s:str.slice(i0,i1),x:en(i0),y,w:en(i1)-en(i0),h});};
    while((m=rx.exec(str))){
      trozo(d,m.index);d=m.index+m[0].length;
      const x0=en(m.index),x1=en(d),par=m[0].length>1,t=par?Math.min(h*.8,Math.max(6,x1-x0)):Math.min(x1-x0,h)*.8;
      glifos.push({x:(x0+x1-t)/2,y:y-h*(par?.1:.05),w:t,h:t});
    }
    trozo(d,str.length);
  }
  return {it,glifos};
}
async function frasesDePagina(pg){
  if(pg._ocr) return pg._ocr.map(q=>({...q})); // hoja escaneada que ya se leyó
  const it=(await itemsDePagina(pg)).it;
  it.sort((a,b)=>Math.abs(b.y-a.y)>2.5?b.y-a.y:a.x-b.x);
  const out=[];
  for(const t of it){
    const u=out[out.length-1];
    if(u&&Math.abs(u.y-t.y)<=2.5&&t.x-(u.x+u.w)<=7&&t.x>=u.x-1){u.s+=(t.x-(u.x+u.w)>1.5?' ':'')+t.s;u.w=t.x+t.w-u.x;u.h=Math.max(u.h,t.h);}
    else out.push({s:t.s,x:t.x,y:t.y,w:t.w,h:t.h});
  }
  return conHuecos(out);
}
// «Nombre: ________  Edad: ____» son dos datos, cada uno con su renglón: se separan y se guarda dónde está el lugar para escribir
function conHuecos(fr){
  const out=[];
  for(const f of fr){
    const ms=[...f.s.matchAll(RX_HUECO)];if(!ms.length){out.push(f);continue;}
    const en=posDeLetras(f.s,f.x,f.w);let d=0;
    ms.forEach((m,j)=>{
      const fin=m.index+m[0].length,crudo=f.s.slice(d,m.index),t=crudo.trim(),hueco={x:en(m.index),w:en(fin)-en(m.index)};
      if(t){const i0=d+crudo.length-crudo.trimStart().length;out.push({s:/[:?$]$/.test(t)?t:t+':',x:en(i0),y:f.y,w:en(i0+t.length)-en(i0),h:f.h,hueco});}
      else{const u=out[out.length-1];
        if(u&&!u.hueco&&!u.raya&&Math.abs(u.y-f.y)<=2.5&&hueco.x-(u.x+u.w)<60&&/[:?$]\s*$/.test(u.s)) u.hueco=hueco;
        else out.push({s:'',raya:true,x:hueco.x,y:f.y,w:hueco.w,h:f.h});}
      d=fin;
      if(j===ms.length-1){const r=f.s.slice(d);if(r.trim()&&/[A-Za-zÁÉÍÓÚÑáéíóúñ]{2}/.test(r)){const i0=d+r.length-r.trimStart().length;out.push({s:r.trim(),x:en(i0),y:f.y,w:f.x+f.w-en(i0),h:f.h});}}
    });
  }
  return out;
}
// Hoja escaneada (una foto adentro de un PDF): se lee con el mismo lector de las fotos de listas
async function leerHojaEscaneada(pg,worker){
  const v1=pg.getViewport({scale:1}),esc=Math.min(3,2600/Math.max(v1.width,v1.height)),vp=pg.getViewport({scale:esc}),cv=document.createElement('canvas');
  cv.width=Math.round(vp.width);cv.height=Math.round(vp.height);
  const cx=cv.getContext('2d',{willReadFrequently:true});cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);
  await pg.render({canvasContext:cx,viewport:vp}).promise;
  const im=cx.getImageData(0,0,cv.width,cv.height),g=new Uint8Array(cv.width*cv.height);
  for(let i=0,j=0;j<g.length;i+=4,j++) g[j]=im.data[i]*.3+im.data[i+1]*.59+im.data[i+2]*.11;
  try{borrarLineas(g,cv.width,cv.height);for(let i=0,j=0;j<g.length;i+=4,j++) im.data[i]=im.data[i+1]=im.data[i+2]=g[j];cx.putImageData(im,0,0);}catch(e){}
  const d=(await worker.recognize(cv)).data,it=[];
  (d.words||[]).forEach(q=>{
    const t=q.text.replace(/[|\[\]{}~«»]/g,'').trim();if(q.confidence<45||!/[A-Za-zÁÉÍÓÚÑáéíóúñ0-9$]/.test(t)) return;
    const a=vp.convertToPdfPoint(q.bbox.x0,q.baseline&&q.baseline.y0||q.bbox.y1),b=vp.convertToPdfPoint(q.bbox.x1,q.bbox.y0);
    it.push({s:t,x:a[0],y:a[1],w:b[0]-a[0],h:Math.max(6,b[1]-a[1])});
  });
  // renglones: palabras a la misma altura y cerca
  const fil=[];it.sort((a,b)=>b.y-a.y).forEach(t=>{const f=fil.find(f=>Math.abs(f.y-t.y)<=3.5);if(f) f.p.push(t);else fil.push({y:t.y,p:[t]});});
  const out=[];fil.forEach(f=>f.p.sort((a,b)=>a.x-b.x).filter((t,i,a)=>!(/^[LDUCJIOQ0]$/.test(t.s)&&a[i+1]&&a[i+1].x-(t.x+t.w)<16&&/^[A-ZÁÉÍÓÚÑ]/.test(a[i+1].s))).forEach(t=>{ // una «L» suelta antes del texto es la casilla mal leída
    const u=out[out.length-1];
    if(u&&u.fila===f&&t.x-(u.x+u.w)<=9&&!/:$/.test(u.s)){u.s+=' '+t.s;u.w=t.x+t.w-u.x;u.h=Math.max(u.h,t.h);}
    else out.push({s:t.s,x:t.x,y:f.y,w:t.w,h:t.h,fila:f});
  }));
  return conHuecos(out.map(({fila,...q})=>q));
}
async function leerEscaneadas(pdf){
  const pags=[];
  for(let p=0;p<Math.min(pdf.numPages,3);p++){const pg=await pdf.getPage(p+1);if((await itemsDePagina(pg)).it.length<3) pags.push(pg);}
  if(!pags.length) return;
  const av=document.getElementById('dsAviso');if(av) av.textContent='Es una hoja escaneada. La estoy leyendo, tarda unos segundos…';
  let w;try{
    await cargarTesseract();w=await Tesseract.createWorker('spa');
    await w.setParameters({tessedit_pageseg_mode:'11',user_defined_dpi:'200'});
    for(const pg of pags) pg._ocr=await leerHojaEscaneada(pg,w);
  }catch(e){console.warn('hoja escaneada:',e);}
  finally{if(w) try{await w.terminate();}catch(e){}}
}

// ── rectángulos pequeños y cuadrados (casillas) a partir de las instrucciones de dibujo del PDF
async function cuadradosDePagina(pg){
  const OPS=window.pdfjsLib.OPS,ol=await pg.getOperatorList(),res=[],segs=[],cajas=[];
  const mul=(m,n)=>[m[0]*n[0]+m[1]*n[2],m[0]*n[1]+m[1]*n[3],m[2]*n[0]+m[3]*n[2],m[2]*n[1]+m[3]*n[3],m[4]*n[0]+m[5]*n[2]+n[4],m[4]*n[1]+m[5]*n[3]+n[5]];
  let ctm=[1,0,0,1,0,0];const pila=[];
  const aplicar=(x,y)=>[ctm[0]*x+ctm[2]*y+ctm[4],ctm[1]*x+ctm[3]*y+ctm[5]];
  const MIN=5,MAX=28;
  const cuadrado=(x0,y0,x1,y1)=>{const w=x1-x0,h=y1-y0;if(w>=60&&h>=13&&h<=420) cajas.push({x:x0,y:y0,w,h});if(w>=MIN&&w<=MAX&&h>=MIN&&h<=MAX&&Math.max(w,h)/Math.min(w,h)<=1.4) res.push({x:x0,y:y0,w,h});};
  const agregar=pts=>{
    const P=pts.map(p=>aplicar(p[0],p[1])),xs=P.map(p=>p[0]),ys=P.map(p=>p[1]);
    cuadrado(Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys));
  };
  // un trazo recto (horizontal o vertical) corto: puede ser el lado de una casilla dibujada con 4 líneas
  const trazo=(p,q)=>{
    const A=aplicar(p[0],p[1]),B=aplicar(q[0],q[1]);
    if(Math.abs(A[1]-B[1])<.6&&Math.abs(A[0]-B[0])>=MIN&&Math.abs(A[0]-B[0])<=MAX) segs.push({h:true,c:(A[1]+B[1])/2,a:Math.min(A[0],B[0]),b:Math.max(A[0],B[0])});
    else if(Math.abs(A[0]-B[0])<.6&&Math.abs(A[1]-B[1])>=MIN&&Math.abs(A[1]-B[1])<=MAX) segs.push({h:false,c:(A[0]+B[0])/2,a:Math.min(A[1],B[1]),b:Math.max(A[1],B[1])});
  };
  const imgs=[]; // imágenes chiquitas y cuadradas: hay planillas que dibujan cada casilla con la misma imagen
  const imagen=(id,m)=>{const g=ctm;if(m) ctm=mul(m,ctm);const P=[[0,0],[1,0],[0,1],[1,1]].map(p=>aplicar(p[0],p[1]));ctm=g;
    const xs=P.map(p=>p[0]),ys=P.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
    if(w>=MIN&&w<=MAX&&h>=MIN&&h<=MAX&&Math.max(w,h)/Math.min(w,h)<=1.4) imgs.push({id,x,y,w,h});};
  for(let i=0;i<ol.fnArray.length;i++){
    const fn=ol.fnArray[i],a=ol.argsArray[i];
    if(fn===OPS.paintImageXObject) imagen(a[0]);
    else if(fn===OPS.paintImageXObjectRepeat) for(let k=0;k<a[3].length;k+=2) imagen(a[0],[a[1],0,0,a[2],a[3][k],a[3][k+1]]);
    else if(fn===OPS.paintFormXObjectBegin){pila.push(ctm.slice());if(a[0]) ctm=mul(a[0],ctm);}
    else if(fn===OPS.paintFormXObjectEnd) ctm=pila.pop()||[1,0,0,1,0,0];
    if(fn===OPS.save) pila.push(ctm.slice());
    else if(fn===OPS.restore) ctm=pila.pop()||[1,0,0,1,0,0];
    else if(fn===OPS.transform) ctm=mul(a,ctm);
    else if(fn===OPS.constructPath){
      const ops=a[0],co=a[1];let k=0,sub=[],lineas=0,curvas=0;
      const cerrar=()=>{
        if(sub.length===2) trazo(sub[0],sub[1]);
        else if(sub.length>=4&&sub.length<=5&&!curvas){const axis=sub.every((p,j)=>j===0||Math.abs(p[0]-sub[j-1][0])<.5||Math.abs(p[1]-sub[j-1][1])<.5);if(axis)agregar(sub);}
        else if(curvas&&curvas<=8&&lineas>=3&&sub.length<=13) agregar(sub); // casilla con esquinas redondeadas
        sub=[];lineas=0;curvas=0;
      };
      for(const op of ops){
        if(op===OPS.rectangle){
          const x=co[k],y=co[k+1],w=co[k+2],h=co[k+3];k+=4;
          if(Math.min(Math.abs(w),Math.abs(h))<1.2) trazo([x,y],[x+w,y+h]); // borde dibujado como rectángulo finito
          else agregar([[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);
        }
        else if(op===OPS.moveTo){cerrar();sub=[[co[k],co[k+1]]];k+=2;}
        else if(op===OPS.lineTo){sub.push([co[k],co[k+1]]);lineas++;k+=2;}
        else if(op===OPS.curveTo){sub.push([co[k+4],co[k+5]]);curvas++;k+=6;}
        else if(op===OPS.curveTo2||op===OPS.curveTo3){sub.push([co[k+2],co[k+3]]);curvas++;k+=4;}
        else if(op===OPS.closePath) cerrar();
      }
      cerrar();
    }
  }
  imgs.filter(g=>imgs.filter(o=>o.id===g.id).length>=2).forEach(g=>res.push({x:g.x,y:g.y,w:g.w,h:g.h})); // una sola puede ser un logo
  // casillas dibujadas con cuatro líneas sueltas: dos horizontales y dos verticales que forman un cuadrado
  const H=segs.filter(s=>s.h),V=segs.filter(s=>!s.h);
  for(const t of H)for(const u of H){
    const d=u.c-t.c;if(d<MIN||d>MAX||Math.abs(t.a-u.a)>2||Math.abs(t.b-u.b)>2) continue;
    if(Math.abs((t.b-t.a)-d)>Math.max(2.5,d*.25)) continue;
    const izq=V.some(v=>Math.abs(v.c-t.a)<2.5&&Math.abs(v.a-t.c)<2.5&&Math.abs(v.b-u.c)<2.5),der=V.some(v=>Math.abs(v.c-t.b)<2.5&&Math.abs(v.a-t.c)<2.5&&Math.abs(v.b-u.c)<2.5);
    if(izq&&der) cuadrado(t.a,t.c,t.b,u.c);
  }
  // casillas escritas como carácter (☐ □ …)
  try{(await itemsDePagina(pg)).glifos.forEach(g=>res.push(g));}catch(e){}
  // casillas que se ven en la imagen aunque el PDF las dibuje de otra manera
  try{(await cuadradosPorImagen(pg)).forEach(r=>res.push(r));}catch(e){console.warn('casillas por imagen:',e);}
  // sin duplicados (mismo cuadrado dibujado dos veces: relleno y borde)
  const u=[];res.forEach(r=>{if(!u.some(q=>Math.abs(q.x-r.x)<3&&Math.abs(q.y-r.y)<3)) u.push(r);});
  u.cajas=cajas; // recuadros grandes: ahí se escribe
  return u;
}

// Casillas buscadas en la imagen de la hoja: sirve aunque estén dibujadas de cualquier manera (imagen, trazos raros, fuente…).
// Se busca un contorno cuadrado, hueco y aislado (si toca otras líneas, como en una tabla, no se toma).
async function cuadradosPorImagen(pg){
  const v1=pg.getViewport({scale:1}),esc=Math.min(4,3400/Math.max(v1.width,v1.height)),vp=pg.getViewport({scale:esc});
  const W=Math.round(vp.width),H=Math.round(vp.height),cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
  await pg.render({canvasContext:ctx,viewport:vp}).promise;
  const d=ctx.getImageData(0,0,W,H).data,N=W*H,osc=new Uint8Array(N);
  for(let i=0,j=0;j<N;i+=4,j++) osc[j]=(d[i]*.3+d[i+1]*.59+d[i+2]*.11)<225?1:0;
  const vis=new Uint8Array(N),pila=new Int32Array(N),mn=Math.round(5*esc),mx=Math.round(28*esc),band=Math.max(1,Math.round(esc*.9)),res=[];
  const frac=(x0,y0,x1,y1)=>{let o=0,t=0;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){t++;o+=osc[y*W+x];}return t?o/t:0;};
  for(let y0=0;y0<H;y0++)for(let x0=0;x0<W;x0++){
    const i0=y0*W+x0;if(!osc[i0]||vis[i0]) continue;
    let sp=0,x1=x0,x2=x0,y1=y0,y2=y0;pila[sp++]=i0;vis[i0]=1;
    while(sp){
      const p=pila[--sp],px=p%W,py=(p/W)|0;
      if(px<x1)x1=px;if(px>x2)x2=px;if(py<y1)y1=py;if(py>y2)y2=py;
      for(let dy=-1;dy<=1;dy++){const qy=py+dy;if(qy<0||qy>=H) continue;
        for(let dx=-1;dx<=1;dx++){const qx=px+dx;if(qx<0||qx>=W) continue;const q=qy*W+qx;if(osc[q]&&!vis[q]){vis[q]=1;pila[sp++]=q;}}}
    }
    const w=x2-x1+1,h=y2-y1+1;
    if(w<mn||w>mx||h<mn||h>mx||Math.max(w,h)/Math.min(w,h)>1.5) continue;
    const lado=(h,a,b,c)=>{let m=0;for(let k=0;k<band;k++){const f=h?frac(b,a+k,c,a+k):frac(a+k,b,a+k,c);if(f>m)m=f;}return m;};
    const lados=[lado(true,y1,x1,x2),lado(true,y2-band+1,x1,x2),lado(false,x1,y1,y2),lado(false,x2-band+1,y1,y2)];
    const ins=Math.max(band+1,Math.round(Math.min(esc*2.2,w*.2)));if(w-2*ins<2||h-2*ins<2) continue;
    const inter=frac(x1+ins,y1+ins,x2-ins,y2-ins);
    const firme=lados.every(f=>f>=.85)&&inter<=.08&&Math.max(w,h)/Math.min(w,h)<=1.35;
    const flojo=!firme&&lados.filter(f=>f>=.7).length>=3&&inter<=.15; // línea muy fina o cortada: solo vale si está pegada a un texto
    if(!firme&&!flojo) continue;
    const a=vp.convertToPdfPoint(x1,y2+1),b=vp.convertToPdfPoint(x2+1,y1);
    res.push({x:a[0],y:a[1],w:b[0]-a[0],h:b[1]-a[1],flojo});
  }
  return res;
}

const RX_AUTO=[[/^(localidad|ciudad)/i,'localidad'],[/^fecha(?! de (nac|venc|alta|inicio|entrega|fabric|pago|compra))/i,'fecha'],[/^(hora|hs\b)/i,'hora'],[/^(direcci[oó]n|domicilio)/i,'direccion'],[/^(local\b|comercio|nombre del (local|comercio|establecimiento)|raz[oó]n social|establecimiento|punto de venta)/i,'nombre'],[/^(id|c[oó]digo|n[uú]mero de (local|punto))/i,'id'],[/^(rubro|tipo( de (local|comercio|negocio|establecimiento))?$)/i,'rubro']];
function limpiarEt(s){return String(s).replace(/[\s:_\.]+$/,'').replace(/\s+/g,' ').trim();}
function puntosDe(s){const m=String(s).match(/\(?\s*(\d+(?:[.,]\d+)?)\s*(?:pts?\.?|puntos?)\s*\)?/i);return m?{p:parseFloat(m[1].replace(',','.')),s:s.replace(m[0],'').replace(/[\s\-–:]+$/,'').trim()}:{p:0,s};}

// ── detecta todo y devuelve la lista de campos propuestos
async function detectarCampos(pdf){
  await leerEscaneadas(pdf);
  const campos=[];let n=0;const nid=()=>'d'+Date.now().toString(36)+(n++);
  for(let p=0;p<pdf.numPages;p++){
    const pg=await pdf.getPage(p+1),vp=pg.getViewport({scale:1}),frases=await frasesDePagina(pg),cuad=await cuadradosDePagina(pg);
    const usadas=new Set();
    // casillas: filas con 1 o varias casillas
    // las casillas dudosas (línea muy fina o cortada) solo valen si están separadas un poco de una frase, a su lado
    for(let q=cuad.length-1;q>=0;q--){const c=cuad[q];
      if(c.flojo&&!frases.some(f=>f.y>=c.y-3&&f.y<=c.y+c.h+3&&((f.x>=c.x+c.w&&f.x-(c.x+c.w)<=16)||(c.x>=f.x+f.w&&c.x-(f.x+f.w)<=16)))) cuad.splice(q,1);}
    cuad.sort((a,b)=>b.y-a.y||a.x-b.x);
    const filas=[];cuad.forEach(c=>{const f=filas.find(f=>Math.abs(f.y-c.y)<5);if(f)f.c.push(c);else filas.push({y:c.y,c:[c]});});
    for(const f of filas){
      f.c.sort((a,b)=>a.x-b.x);
      const enFila=frases.filter(s=>s.y>=f.y-5&&s.y<=f.y+f.c[0].h+3);
      const izq=enFila.filter(s=>s.x+s.w<=f.c[0].x+3).sort((a,b)=>(b.x+b.w)-(a.x+a.w));
      const der=c=>enFila.filter(s=>s.x>=c.x+c.w-2&&s.x-(c.x+c.w)<=16).sort((a,b)=>a.x-b.x)[0]||null;
      const dere=f.c.map(der),modoDer=dere.every(Boolean); // casilla + texto a su derecha (varias por fila, en columnas)
      for(let j=0;j<f.c.length;j++){
        const c=f.c[j];let fila=null;
        if(modoDer) fila=dere[j];
        else if(f.c.length===1){fila=izq[0]||dere[0]||null;}
        else{ // varias casillas en la fila: el texto de la fila + el encabezado de la columna (Sí / No, etc.)
          fila=enFila.filter(s=>s.x+s.w<=f.c[0].x+3).sort((a,b)=>a.x-b.x)[0]||null;
        }
        let et=fila?fila.s:'';if(fila&&!(modoDer&&/[:_]\s*$/.test(et))) usadas.add(fila);
        if(f.c.length>1&&!modoDer){
          const cx=c.x+c.w/2,enc=frases.filter(s=>s.y>c.y+c.h&&s.y-c.y<220&&Math.abs(s.x+s.w/2-cx)<=Math.max(30,s.w/2+8)&&s.s.length<24).sort((a,b)=>a.y-b.y)[0];
          if(enc){et=(et?et+' · ':'')+enc.s;usadas.add(enc);}
        }
        if(modoDer&&f.c.length>1){ // «¿Conforme?  ( ) Sí  ( ) No»: la pregunta va adelante
          const q=enFila.filter(s=>s.x+s.w<=c.x+3&&/[:?]\s*$/.test(s.s)&&!s.hueco&&!dere.includes(s)).sort((a,b)=>(b.x+b.w)-(a.x+a.w))[0];
          if(q){et=limpiarEt(q.s)+' · '+et;usadas.add(q);}
        }
        const pt=puntosDe(et||('Casilla '+(campos.filter(x=>x.tipo==='tilde').length+1)));
        const k={id:nid(),tipo:'tilde',etiqueta:limpiarEt(pt.s)||'Casilla',pag:p,x:c.x,y:c.y,w:c.w,h:c.h};
        if(pt.p&&j===0) k.puntos=pt.p; // con columnas Sí / No, los puntos van solo en la primera columna
        if(j===0&&/cerrad|inexistente|no se pudo|no atiende|no existe/i.test(k.etiqueta)) k.cierra=true;
        campos.push(k);
      }
    }
    // signo $: a su lado siempre va un número (importe); se toma el texto de la izquierda como nombre
    for(const s of frases){
      if(!/\$\s*[_\.]*\s*$/.test(s.s.trim())) continue;
      const solo=s.s.replace(/[$_\.\s:]/g,'').length===0;
      let nom='Importe';
      const hermanos=frases.filter(q=>q!==s&&/\$\s*[_\.]*\s*$/.test(q.s.trim())&&Math.abs(q.y-s.y)<=3);
      if(hermanos.length){ // varias columnas de importes en la misma fila: nombre de la fila + encabezado de la columna
        const fil=frases.filter(q=>Math.abs(q.y-s.y)<=3&&!/\$/.test(q.s)&&q.x+q.w<=Math.min(s.x,...hermanos.map(h=>h.x))+2).sort((a,b)=>a.x-b.x)[0];
        const enc=frases.filter(q=>q.y>s.y&&q.y-s.y<120&&Math.abs(q.x+q.w/2-(s.x+s.w/2))<70&&q.s.length<28&&!/\$/.test(q.s)).sort((a,b)=>a.y-b.y)[0];
        const col=enc?limpiarEt(enc.s):'Importe '+(1+[s,...hermanos].sort((a,b)=>a.x-b.x).indexOf(s));
        nom=(fil?limpiarEt(fil.s)+' · ':'')+col;usadas.add(s);if(fil)usadas.add(fil);if(enc)usadas.add(enc);
        const x=s.x+s.w+3,w=Math.max(40,Math.min(90,vp.width-30-x));
        campos.push({id:nid(),tipo:/total|suma|puntaje/i.test(nom)?'suma':'numero',moneda:true,etiqueta:nom,pag:p,x,y:s.y-2.5,w,h:14});
        continue;
      }
      if(!solo){const n=limpiarEt(s.s.replace(/\$/g,'').trim());if(n.length>=2) nom=n;usadas.add(s);}
      else{
        const izq=frases.filter(q=>q!==s&&Math.abs(q.y-s.y)<=4&&q.x+q.w<=s.x+2&&s.x-(q.x+q.w)<260).sort((a,b)=>(b.x+b.w)-(a.x+a.w))[0];
        if(izq){nom=limpiarEt(izq.s)||nom;usadas.add(izq);}
        else{const enc=frases.filter(q=>q.y>s.y&&q.y-s.y<120&&Math.abs(q.x+q.w/2-(s.x+s.w/2))<60&&q.s.length<28).sort((a,b)=>a.y-b.y)[0];if(enc){nom=limpiarEt(enc.s)||nom;usadas.add(enc);}}
        usadas.add(s);
      }
      const x=s.x+s.w+3,w=Math.max(40,Math.min(90,vp.width-30-x));
      // si la fila o la columna dice Total / Subtotal / Suma, el $ es el casillero del total: ahí va la suma
      const esTotal=/total|suma|puntaje/i.test(nom);
      campos.push({id:nid(),tipo:esTotal?'suma':'numero',moneda:true,etiqueta:nom,pag:p,x,y:s.y-2.5,w,h:14});
    }
    // recuadro de foto: una frase como "pegar o insertar fotografía aquí" marca el lugar de la foto de la visita
    if(!campos.some(k=>k.tipo==='foto')){
      const fr=frases.find(f=>/(foto|imagen)/i.test(f.s)&&/(aqu[ií]|insertar|pegar|adjuntar|colocar)/i.test(f.s));
      if(fr){const cx=fr.x+fr.w/2,w=Math.min(300,vp.width-60),h=150;
        campos.push({id:nid(),tipo:'foto',etiqueta:'Foto de la visita',pag:p,x:Math.max(20,Math.min(vp.width-w-20,cx-w/2)),y:Math.max(20,fr.y-h/2),w,h});usadas.add(fr);}
    }
    // datos automáticos, totales, firma y otros campos "Etiqueta:"
    for(const s of frases){
      if(usadas.has(s)) continue;
      const t=s.s.trim(),hasta=Math.min(vp.width-30,s.x+s.w+190);
      if(s.raya) continue;
      // dónde se escribe: en el renglón dibujado, o adentro (o abajo) del recuadro
      const caja=cuad.cajas.filter(b=>b.w<vp.width-20&&b.h>=16&&s.x>=b.x-2&&s.x<=b.x+b.w&&s.y>=b.y-1&&s.y<=b.y+b.h).sort((a,b)=>a.w*a.h-b.w*b.h)[0]||null;
      const abajoDe=!caja&&cuad.cajas.filter(b=>b.h>=26&&b.w>=110&&b.y+b.h<=s.y+3&&s.y-(b.y+b.h)<=16&&s.x>=b.x-12&&s.x<=b.x+b.w*.4).sort((a,b)=>b.y-a.y)[0]||null;
      if(/firma|aclaraci[oó]n/i.test(t)&&t.length<40){
        const soloAcl=!/firma/i.test(t); // «Aclaración» es el nombre escrito, no otra firma
        if(s.hueco){
          const arr=Math.min(64,...frases.filter(q=>q!==s&&q.y>s.y+3&&q.x<s.hueco.x+s.hueco.w&&q.x+q.w>s.hueco.x).map(q=>q.y-s.y-2));
          campos.push(soloAcl?{id:nid(),tipo:'texto',etiqueta:limpiarEt(t),pag:p,x:s.hueco.x,y:s.y-1.5,w:s.hueco.w,h:14}
            :{id:nid(),tipo:'firma',etiqueta:limpiarEt(t)||'Firma',pag:p,x:s.hueco.x,y:s.y-4,w:Math.max(90,Math.min(190,s.hueco.w)),h:Math.max(18,arr+2)});continue;}
        if(soloAcl){const der=/[:_]\s*$/.test(t);campos.push({id:nid(),tipo:'texto',etiqueta:limpiarEt(t),pag:p,x:der?s.x+s.w+4:Math.max(10,s.x-20),y:der?s.y-2.5:s.y+s.h+3,w:140,h:14});continue;}
        // el recuadro de la firma va del lado que tiene lugar libre: arriba de la leyenda (línea de firma abajo) o abajo de ella
        const bx=Math.max(10,Math.min(vp.width-180,s.x)),choques=(y0,y1)=>frases.filter(q=>q!==s&&!q.raya&&q.y+q.h>y0&&q.y<y1&&q.x<bx+170&&q.x+q.w>bx).length;
        const dx=s.x+s.w+8; // «Firma:» con lugar libre al lado: va ahí
        if(/[:_]\s*$/.test(t)&&dx+140<vp.width-20&&!frases.some(q=>q!==s&&q.x+q.w>dx&&q.x<dx+140&&q.y+q.h>s.y-20&&q.y<s.y+34)){
          campos.push({id:nid(),tipo:'firma',etiqueta:limpiarEt(t)||'Firma',pag:p,x:dx,y:Math.max(4,s.y-24),w:Math.min(170,vp.width-20-dx),h:62});continue;}
        const arriba=choques(s.y+6,s.y+68),abajo=choques(s.y-66,s.y-4);
        const yy=(abajo<arriba&&s.y-66>10)?s.y-66:s.y+6;
        campos.push({id:nid(),tipo:'firma',etiqueta:limpiarEt(t)||'Firma',pag:p,x:bx,y:yy,w:170,h:62});continue;}
      if(!/[:_]\s*$/.test(t)&&t.length>26) continue; // solo etiquetas cortas o que terminan en ":"
      if(!/[:_]\s*$/.test(t)) continue;
      const base=limpiarEt(t),x=s.hueco?s.hueco.x:s.x+s.w+4,sig=Math.min(vp.width-40,...frases.filter(q=>q!==s&&Math.abs(q.y-s.y)<6&&q.x>=x).map(q=>q.x-4)),w0=Math.max(40,Math.min(160,hasta-x)),wl0=Math.max(40,Math.min(360,sig-x));
      const largo=/observ|coment|detalle|descrip|notas?\b|trabajo|diagn[oó]stico|motivo|recomend/i.test(base);
      if((abajoDe&&(largo||abajoDe.h>=40))||(caja&&caja.h>=40&&largo)){ // recuadro grande: varios renglones
        const b=abajoDe||caja,al=abajoDe?b.h-6:s.y-4-b.y-3;
        if(al>=20){campos.push({id:nid(),tipo:'texto',etiqueta:base,pag:p,x:b.x+4,y:b.y+3,w:b.w-8,h:al});continue;}
      }
      const enCelda=caja&&caja.x+caja.w-x>=40?caja.x+caja.w-x-3:0; // no se pasa de su casillero
      const libre=s.hueco?Math.max(s.hueco.w,Math.min(120,sig-x)):0; // renglón cortito con lugar al lado: se aprovecha
      const w=s.hueco?libre:enCelda?Math.min(enCelda,sig-x+4):w0,wl=s.hueco?Math.max(libre,40):enCelda?Math.min(enCelda,Math.max(40,sig-x+4)):wl0;
      const auto=RX_AUTO.find(r=>r[0].test(base));
      if(auto){campos.push({id:nid(),tipo:'auto',etiqueta:FUENTES_AUTO[auto[1]],fuente:auto[1],pag:p,x,y:s.y-2.5,w:wl,h:14});continue;}
      if(/total|puntaje|suma/i.test(base)){campos.push({id:nid(),tipo:'suma',etiqueta:base,pag:p,x,y:s.y-2.5,w:Math.min(w,60),h:14});continue;}
      if(base.length>=2&&base.length<=60) campos.push({id:nid(),tipo:/cantidad|n[uú]mero|importe|monto|edad|\bn[°º]|\((m|m2|m²|cm|kg|mts?)\)|altura|ancho|largo|superficie|a[nñ]os?\b|niveles|pisos/i.test(base)?'numero':'texto',etiqueta:base,pag:p,x,y:s.y-2.5,w,h:14});
    }
    const hs=frases.map(f=>f.h).sort((a,b)=>a-b),hMed=hs[Math.floor(hs.length/2)]||10;
    // sección de cada campo: el título (en mayúsculas) más cercano por encima
    const pcs=campos.filter(k=>k.pag===p),tits=frases.filter(s=>!usadas.has(s)&&esTituloSec(s,hMed)&&!pcs.some(k=>Math.abs(k.y-s.y)<8));
    pcs.forEach(k=>{const e=tits.filter(s=>s.y>=k.y+Math.min(k.h,16)-2).sort((a,b)=>a.y-b.y)[0];if(e) k.seccion=limpiarEt(e.s);});
  }
  // lo que queda sin título en una hoja sigue en la sección de la anterior
  let ult='';campos.forEach(k=>{if(k.seccion) ult=k.seccion;else if(ult&&!campos.some(o=>o.pag===k.pag&&o.seccion)) k.seccion=ult;});
  return campos;
}
function esTituloSec(f,hMed){ // título de sección: todo en mayúsculas, o con letra más grande que el resto
  const t=f.s.trim();
  if(t.length<3||t.length>45||/[:_]\s*$/.test(t)||/\d{3,}/.test(t)||!/[A-Za-zÁÉÍÓÚÑáéíóúñ]{3}/.test(t)) return false;
  return (/[A-ZÁÉÍÓÚÑ]{3}/.test(t)&&t===t.toUpperCase())||f.h>=hMed*1.2;
}

// ── PDF rellenable (con campos reales de formulario)
async function camposDeFormulario(bytes,pdf){
  if(!window.PDFLib) return []; // sin pdf-lib se sigue con la detección de la hoja
  const {PDFDocument}=window.PDFLib;
  let doc;try{doc=await PDFDocument.load(bytes);}catch(e){return [];}
  const form=doc.getForm(),fields=form.getFields(),pages=doc.getPages(),res=[];let n=0;
  const frases=[];for(let p=0;p<pdf.numPages;p++) frases.push(await frasesDePagina(await pdf.getPage(p+1)));
  for(const f of fields){
    const L=window.PDFLib,ws=f.acroField.getWidgets();if(!ws.length) continue;
    const w0=ws[0],r=w0.getRectangle(),pr=w0.P(),pag=Math.max(0,pages.findIndex(pp=>pp.ref===pr));
    let t=null;
    if(f instanceof L.PDFCheckBox) t='tilde';else if(f instanceof L.PDFTextField) t='texto';else continue;
    const fr=frases[pag]||[],fila=fr.filter(s=>s.y>=r.y-5&&s.y<=r.y+r.height+3&&s.x+s.w<=r.x+3).sort((a,b)=>(b.x+b.w)-(a.x+a.w))[0]||fr.filter(s=>s.y>=r.y-5&&s.y<=r.y+r.height+3&&s.x>=r.x+r.width-3).sort((a,b)=>a.x-b.x)[0];
    const pt=puntosDe(fila?fila.s:f.getName());
    const k={id:'f'+Date.now().toString(36)+(n++),tipo:t,etiqueta:limpiarEt(pt.s)||f.getName(),pag,x:r.x,y:r.y,w:r.width,h:r.height,via:'form',nombreForm:f.getName()};
    if(pt.p&&t==='tilde') k.puntos=pt.p;
    const au=t==='texto'&&RX_AUTO.find(r=>r[0].test(k.etiqueta));if(au){k.tipo='auto';k.fuente=au[1];k.etiqueta=FUENTES_AUTO[au[1]];}
    res.push(k);
  }
  return res;
}

// ── flujo: detectar → revisar la lista → usar
// Busca los campos y los muestra pintados sobre la hoja
function detectarYRevisar(id){return abrirDisenador(id,true);}
async function buscarCampos(bytes,pdf){
  const c=await camposDeFormulario(bytes,pdf);
  return c.length?c:await detectarCampos(pdf);
}
