// Generado: motor 3D de la app (js/32-vehiculo-3d.js) + el giro de la tarjeta Pro
(()=>{
// Vehículos en 3D: un dibujante chico propio (sin librerías). Un solo lienzo oculto dibuja y se copia donde haga falta.
// Si el celular no puede o el modelo no cargó, queda el dibujo plano de siempre.
// [modelo, largo en el mapa, largo en la muestra grande, largo en los botones]
const VEH3D={camioneta:['traffic',76,150,50],chata:['chata',77,150,50],auto:['auto',70,140,50],moto:['moto',66,118,48],flecha:['flecha',56,104,40]};
const _v3={gl:null,falla:false,mod:{},pide:{}};
const V3_VERT=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in float ao;layout(location=2) in vec3 n;layout(location=3) in vec4 a;layout(location=4) in vec4 b;
uniform vec2 giro,incl;uniform vec4 esc;out vec3 vn,vo;out vec4 va,vb;out float vao;
void main(){vec3 q=p*3.0;vec3 w=vec3(giro.x*q.x+giro.y*q.y,-giro.y*q.x+giro.x*q.y,q.z);
 vn=vec3(giro.x*n.x+giro.y*n.y,-giro.y*n.x+giro.x*n.y,n.z);vo=q;va=a;vb=b;vao=ao;
 vec3 v=vec3(w.x,w.y*incl.x+(w.z-esc.z)*incl.y,-w.y*incl.y+(w.z-esc.z)*incl.x);float k=1.-v.z/esc.w;
 gl_Position=vec4(v.xy*esc.xy,-v.z*.06*k,k);}`;
const V3_FRAG=`#version 300 es
precision highp float;in vec3 vn,vo;in vec4 va,vb;in float vao;uniform vec3 color,logo,tilde;uniform vec2 incl;out vec4 o;
float corte(float d){float w=max(fwidth(d),.004);return smoothstep(-w*.75,w*.75,d-.5);}
vec3 cielo(vec3 r){float h=r.z;vec3 c=mix(vec3(.30,.32,.36),vec3(.62,.72,.85),smoothstep(-.15,.25,h));c=mix(c,vec3(.20,.42,.78),smoothstep(.25,1.,h));return c+vec3(1.,.95,.85)*smoothstep(.86,.99,dot(r,normalize(vec3(-.5,.25,.83))))*1.6;}
void main(){
 vec3 n=normalize(vn),v=vec3(0.,-incl.y,incl.x),l=normalize(vec3(-.52,.18,.83));
 float vid=corte(va.x),osc=corte(va.y),far=corte(va.z),roj=corte(va.w),lin=corte(vb.x),log=corte(vb.y),bla=corte(vb.z),met=corte(vb.w);
 vec3 c=color*color;float bri=.5,pul=.10;
 c=mix(c,c*.18,lin);
 c=mix(c,vec3(.018,.021,.028),osc);bri=mix(bri,.12,osc);pul=mix(pul,.02,osc);
 c=mix(c,vec3(.006,.018,.04),vid);bri=mix(bri,1.5,vid);pul=mix(pul,.17,vid);
 c=mix(c,vec3(.42,.45,.5),met*(1.-osc));
 c=mix(c,vec3(.98,.96,.86),far);c=mix(c,vec3(.72,.02,.02),roj);
 c=mix(c,logo*logo,log);c=mix(c,tilde*tilde,bla);bri*=1.-.7*max(log,bla);pul*=1.-.8*max(log,bla);
 float d=max(dot(n,l),0.),som=vao*vao*.35+vao*.65;
 vec3 luz=vec3(1.0,.96,.88)*d*.74*smoothstep(.15,.6,vao)+mix(vec3(.27,.28,.31),vec3(.36,.39,.44),n.z*.5+.5)*som;
 vec3 r=reflect(-v,n);float f=pul+(1.-pul)*pow(1.-max(dot(n,v),0.),4.)*.55*step(.05,pul);
 vec3 s=c*luz+cielo(r)*f*som;s+=vec3(1.)*pow(max(dot(n,normalize(l+v)),0.),60.)*bri*.7;
 s+=c*(far*.75+roj*.55+max(log,bla)*.22);
 o=vec4(pow(clamp(s,0.,1.),vec3(1./2.2)),1.);}`;
// en el piso: la sombra blanda y la luz de los faros
const V3_PV=`#version 300 es
layout(location=0) in vec2 p;uniform vec2 giro,incl;uniform vec4 esc;out vec2 g;
void main(){vec2 q=p;g=q;vec3 w=vec3(giro.x*q.x+giro.y*q.y,-giro.y*q.x+giro.x*q.y,0.);vec3 v=vec3(w.x,w.y*incl.x+(w.z-esc.z)*incl.y,-w.y*incl.y+(w.z-esc.z)*incl.x);float k=1.-v.z/esc.w;gl_Position=vec4(v.xy*esc.xy,.95*k,k);}`;
const V3_PF=`#version 300 es
precision highp float;in vec2 g;uniform vec4 caja;uniform float faros;out vec4 o;
float r(vec2 p,vec2 h,float k){vec2 d=abs(p)-h+k;return length(max(d,0.))+min(max(d.x,d.y),0.)-k;}
void main(){vec2 h=caja.xy;float d=r(g-caja.zw,h,.35),s=.30*(1.-smoothstep(-.3,.55,d))+.28*(1.-smoothstep(-.12,.14,r(g,h*.96,.3)));
 if(faros<.5){vec2 q=g-caja.zw*2.;s=.42*(1.-smoothstep(-.45,.35,max(abs(q.x)*.93+q.y*.37-.72,-q.y-1.45)));}
 float t=(g.y-h.y+.5)/(h.y+.55),an=h.x*(.75+t*.95);float z=step(0.,t)*(1.-smoothstep(0.,1.,t))*(1.-smoothstep(an*.45,an,abs(g.x)))*0.*faros;
 vec3 c=vec3(1.,.86,.42)*z;float a=max(s*(1.-z),z);o=vec4(c+vec3(.03,.05,.1)*s*(1.-z),a);}`;
function _v3Prog(gl,v,f){
  const p=gl.createProgram();
  for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)&&!gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x));gl.attachShader(p,x);}
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
  const u={};['giro','incl','esc','color','logo','tilde','caja','faros'].forEach(k=>u[k]=gl.getUniformLocation(p,k));return {p,u};
}
function _v3Iniciar(){
  if(_v3.gl||_v3.falla) return !!_v3.gl;
  try{
    const c=document.createElement('canvas'),gl=c.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true});
    if(!gl) throw new Error('sin WebGL2');
    _v3.lienzo=c;_v3.auto=_v3Prog(gl,V3_VERT,V3_FRAG);_v3.piso=_v3Prog(gl,V3_PV,V3_PF);
    _v3.pvao=gl.createVertexArray();gl.bindVertexArray(_v3.pvao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-6,-6,6,-6,-6,6,6,6]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    // si el celular le quita la placa, se arma de nuevo en el próximo dibujo
    c.addEventListener('webglcontextlost',()=>{_v3.gl=null;for(const k in _v3.mod) _v3.mod[k].vao=null;setTimeout(()=>{if(typeof vehRepintar==='function') vehRepintar();},1500);});
    _v3.gl=gl;
  }catch(e){console.warn('vehículo 3D:',e);_v3.falla=true;}
  return !!_v3.gl;
}
// ¿ya se puede dibujar en 3D? Si falta el modelo lo pide y avisa cuando llega
function veh3dListo(v){
  const m=VEH3D[v]&&VEH3D[v][0];if(!m||_v3.falla) return false;
  if(_v3.mod[m]) return _v3Iniciar();
  if(!_v3.pide[m]) _v3.pide[m]=fetch('img/vehiculos/'+m+'.json').then(r=>{if(!r.ok) throw new Error(r.status);return r.json();}).then(d=>{
    const b=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
    const c=b(d.v),n=c.length/20,v=new Uint8Array(c.length),e=new Int16Array(b(d.i).buffer),ix=new Uint16Array(e.length); // viene por columnas y con diferencias, para que pese menos
    for(let k=0;k<20;k++) for(let j=0;j<n;j++) v[j*20+k]=c[k*n+j];
    for(let j=0,a=0;j<e.length;j++) ix[j]=a+=e[j];
    _v3.mod[m]={v,i:ix,ancho:d.ancho,largo:d.largo,faros:d.faros,vao:null};if(typeof vehRefrescar==='function') vehRefrescar();
  }).catch(e=>{console.warn('modelo 3D:',e);setTimeout(()=>{_v3.pide[m]=null;},30000);});
  return false;
}
function _v3Malla(gl,m){
  if(m.vao) return;
  m.vao=gl.createVertexArray();gl.bindVertexArray(m.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,m.v,gl.STATIC_DRAW);
  [[0,3,gl.SHORT,0],[1,1,gl.UNSIGNED_BYTE,6],[2,3,gl.BYTE,8],[3,4,gl.UNSIGNED_BYTE,12],[4,4,gl.UNSIGNED_BYTE,16]].forEach(([l,n,t,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,true,20,o);});
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.i,gl.STATIC_DRAW);
}
// Dibuja el vehículo v en un lienzo común. rumbo: hacia dónde mira en la pantalla (0 = arriba) · incl: inclinación en grados · px: largo en pantalla
function veh3dDibujar(cv,v,color,rumbo,incl,px){
  if(!veh3dListo(v)) return false;
  const gl=_v3.gl,m=_v3.mod[VEH3D[v][0]],L=_v3.lienzo,w=cv.width,h=cv.height,dpr=w/(parseFloat(cv.style.width)||w);
  if(gl.isContextLost()) return false;
  if(L.width<w||L.height<h){L.width=Math.max(L.width,w);L.height=Math.max(L.height,h);}
  _v3Malla(gl,m);
  gl.viewport(0,0,w,h);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const r=rumbo*Math.PI/180,t=incl*Math.PI/180,e=2*px*dpr/m.largo,n=[1,3,5].map(i=>parseInt(color.substr(i,2),16)/255);
  const comun=u=>{gl.uniform2f(u.giro,Math.cos(r),Math.sin(r));gl.uniform2f(u.incl,Math.cos(t),Math.sin(t));gl.uniform4f(u.esc,e/w,e/h,.75,15);};
  gl.useProgram(_v3.piso.p);comun(_v3.piso.u);gl.uniform4f(_v3.piso.u.caja,m.ancho/2,m.largo/2,.12*Math.cos(r),.12*Math.sin(r));gl.uniform1f(_v3.piso.u.faros,m.faros);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.bindVertexArray(_v3.pvao);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
  gl.useProgram(_v3.auto.p);comun(_v3.auto.u);gl.uniform3fv(_v3.auto.u.color,n);
  const claro=n[0]*.299+n[1]*.587+n[2]*.114>.8,flecha=!m.faros; // sobre colores fuertes el logo va blanco, si no se pierde
  gl.uniform3fv(_v3.auto.u.logo,claro?[.11,.31,.85]:[1,1,1]);gl.uniform3fv(_v3.auto.u.tilde,flecha?(claro?[.40,.47,.58]:[1,1,1]):claro?[1,1,1]:n.map(x=>x*.8));gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.i.length,gl.UNSIGNED_SHORT,0);
  const x=cv.getContext('2d');x.clearRect(0,0,w,h);x.drawImage(L,0,L.height-h,w,h,0,0,w,h);
  return true;
}

// ── En la página: el vehículo gira en la tarjeta Pro y en cada vuelta, cuando está de espaldas, cambia por el siguiente
const cv=document.querySelector('#giro'),nom=document.querySelector('#giroN'),foto=document.querySelector('.van');
if(!cv||!window.IntersectionObserver) return;
const B='#f4f7fb',N='#2b3240',R='#dc2626',O='#f97316',A='#facc15',V='#16a34a',P='#ec4899'; // colores de la app, sin los azules: se pierden en la tarjeta
// en cada ronda, cada vehículo sale con su color siguiente
const FLOTA=[['camioneta','Traffic',[B,A,N,V,R]],['chata','Chata',[R,B,V,O,A]],['auto','Auto',[A,R,B,P,N]],['moto','Moto',[O,V,P,B,V]],['flecha','Flecha',[B,O,A,R,P]]];
const TAM={camioneta:1,chata:1,auto:.93,moto:.8,flecha:.74},VUELTA=4400,INI=128,quieto=matchMedia('(prefers-reduced-motion:reduce)').matches;
let i=0,u=0,ronda=0,lado=1,antes=0,cuadro=0,visto=false,cerca=false;
function medir(){const d=Math.min(2,window.devicePixelRatio||1),r=cv.getBoundingClientRect();const w=Math.round(r.width*d),h=Math.round(r.height*d);if(w&&(cv.width!==w||cv.height!==h)){cv.width=w;cv.height=h;}}
function pintar(){
  const a=INI+lado*360*(u-.72*Math.sin(2*Math.PI*u)/(2*Math.PI)),v=FLOTA[i],w=Math.min(1,Math.abs(u-.5)/.055),s=w*w*(3-2*w); // despacio de frente, rápido de espaldas
  if(!veh3dDibujar(cv,v[0],v[2][ronda%v[2].length],(a+720)%360,63,cv.width*(innerWidth<=980?.68:.62)*TAM[v[0]]*(.8+.2*s))) return false;
  cv.style.opacity=s;if(foto&&!foto.hidden){foto.hidden=true;nom.parentNode.classList.add('va');}
  return true;
}
function paso(t){
  cuadro=0;if(!visto||document.hidden) {antes=0;return;}
  const dt=antes?Math.min(60,t-antes):0,previo=u;antes=t;
  if(!quieto&&_v3.mod[VEH3D[FLOTA[i][0]][0]]) u+=dt/VUELTA;
  if(previo<.5&&u>=.5){lado=-lado;let k=(i+1)%FLOTA.length;while(k!==i&&!veh3dListo(FLOTA[k][0]))k=(k+1)%FLOTA.length;if(k<=i)ronda++;i=k;nom.textContent=FLOTA[i][1];} // si alguno todavía no bajó, lo saltea
  if(u>=1)u-=1;
  const ok=pintar();if(_v3.falla) return;
  if(!quieto||!ok) cuadro=requestAnimationFrame(paso);
}
const seguir=()=>{if(!cuadro)cuadro=requestAnimationFrame(paso);};
new IntersectionObserver((e,o)=>{if(!e[0].isIntersecting||cerca)return;cerca=true;o.disconnect();veh3dListo('camioneta');const p=_v3.pide.traffic;if(p&&!quieto)p.then(()=>{for(const f of FLOTA)veh3dListo(f[0]);});},{rootMargin:'1200px 0px'}).observe(cv);
new IntersectionObserver(e=>{visto=e[e.length-1].isIntersecting;if(visto){medir();seguir();}}).observe(cv);
addEventListener('resize',medir);document.addEventListener('visibilitychange',()=>{if(!document.hidden)seguir();});
window.__giro=(k,uu,r=0)=>{visto=false;i=k;u=uu;ronda=r;lado=1;medir();return pintar();}; // para las pruebas
})();
