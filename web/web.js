// Página de LogiMap: el día sobre la maqueta (los cuadros avanzan al bajar) y los botones de instalar
(()=>{
document.documentElement.classList.remove('sinjs');
const q=s=>document.querySelector(s),todos=s=>[...document.querySelectorAll(s)];
const ua=navigator.userAgent,ios=/iphone|ipad|ipod/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),android=/android/i.test(ua),movil=ios||android;
const APP='https://app.logimap.app/app/?instalar=1';

// ── Instalar: en el celular el botón abre la app con el cartel de instalar; en la compu baja hasta el código QR
if(movil){
  document.documentElement.classList.add('tactil');
  const dentro=/Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Line\//i.test(ua); // navegador metido dentro de otra app: Google no deja iniciar sesión ahí
  const destino=dentro&&android?'intent://app.logimap.app/app/?instalar=1#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='+encodeURIComponent(APP)+';end':APP;
  if(!dentro||android) todos('[data-instalar],.abrir').forEach(a=>a.href=destino);
  if(dentro&&ios){
    q('#avisoNav').textContent='Safari';q('#aviso').hidden=false;q('#avisoX').onclick=()=>q('#aviso').hidden=true;
    todos('[data-instalar],.abrir').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();q('#aviso').hidden=false;}));
  }
}
const tabs=todos('[role=tab]');
function elegir(t,foco){tabs.forEach(x=>{const si=x===t;x.setAttribute('aria-selected',si);x.tabIndex=si?0:-1;q('#'+x.getAttribute('aria-controls')).hidden=!si;});if(foco)t.focus();}
tabs.forEach((t,i)=>{t.onclick=()=>elegir(t);t.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft')elegir(tabs[1-i],true);};});
if(ios) elegir(q('#t-ios'));

// ── El día sobre la maqueta
const V=q('.viaje'),E=q('.esc'),cv=q('#lienzo'),cx=cv.getContext('2d'),poster=q('#poster'),partes=todos('[data-p]').map(e=>({e,p:+e.dataset.p,fo:e.classList.contains('fo')}));
const chico=innerWidth<=980,N=chico?46:91,carpeta=chico?'img/dia-m/':'img/dia/',cuadros=[];
if(chico){cv.width=860;cv.height=668;}
const lento=matchMedia('(prefers-reduced-motion:reduce)').matches,ahorro=navigator.connection&&(navigator.connection.saveData||/2g/.test(navigator.connection.effectiveType||''));
// primero unos pocos repartidos por todo el día y después los del medio: aunque la conexión sea lenta, siempre hay algo para mostrar
const orden=[],visto=new Set();for(const salto of ahorro?[9]:[15,5,2,1])for(let i=0;i<N;i+=salto)if(!visto.has(i)){visto.add(i);orden.push(i);}if(!visto.has(N-1))orden.splice(3,0,N-1);
let bajando=0,puesto=-1,pedido=0;
function bajar(){while(bajando<6&&orden.length){const i=orden.shift(),m=new Image;bajando++;m.onload=()=>{cuadros[i]=m;bajando--;pedir();bajar();};m.onerror=()=>{bajando--;bajar();};m.src=carpeta+String(i).padStart(3,'0')+'.webp';}}
function cercano(n){for(let d=0;d<N;d++){if(cuadros[n-d])return n-d;if(cuadros[n+d])return n+d;}return -1;}
const cielo=[[0,'#cfe1fb','#eef4fd','#13203f','#435478'],[.6,'#d3e2fa','#f3f1f2','#13203f','#435478'],[.8,'#a594d2','#f8bd95','#241436','#3a2446'],[.89,'#2b2a6e','#a8597e','#ffffff','#eadcf2'],[1,'#070c26','#0b1236','#ffffff','#b9c4ec']];
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),mezcla=(a,b,t)=>'rgb('+rgb(a).map((v,i)=>Math.round(v+(rgb(b)[i]-v)*t)).join()+')';
function pintar(){
  pedido=0;const r=V.getBoundingClientRect();
  q('#fijo').classList.toggle('ver',r.bottom<innerHeight*.6&&q('#instalar').getBoundingClientRect().top>innerHeight*.9||q('#instalar').getBoundingClientRect().bottom<0);
  if(r.bottom<0) return;
  const u=Math.max(0,Math.min(1,-r.top/(r.height-E.offsetHeight)))*5,k=Math.min(4,Math.floor(u)),f=Math.max(0,Math.min(1,(u-k-.18)/.64)),p=(k+f*f*(3-2*f))/5; // cada hora descansa un rato antes de seguir
  const n=cercano(Math.round(p*(N-1)));
  if(n>=0&&n!==puesto){cx.clearRect(0,0,cv.width,cv.height);cx.drawImage(cuadros[n],0,0,cv.width,cv.height);if(puesto<0)poster.style.display='none';puesto=n;}
  let i=0;while(i<cielo.length-2&&p>cielo[i+1][0])i++;const t=(p-cielo[i][0])/(cielo[i+1][0]-cielo[i][0]);['--a','--b','--t','--s'].forEach((v,j)=>E.style.setProperty(v,mezcla(cielo[i][j+1],cielo[i+1][j+1],t)));
  for(const x of partes){const d=(p-x.p)/.2,o=Math.max(0,Math.min(1,1.15-Math.abs(d)*2.8));x.e.style.opacity=o;x.e.style.visibility=o?'visible':'hidden';if(!lento)x.e.style.transform='translateY('+(x.fo?Math.abs(d)*160:-d*90)+'px)';}
}
function pedir(){if(!pedido)pedido=requestAnimationFrame(pintar);}
addEventListener('scroll',pedir,{passive:true});addEventListener('resize',pedir);
pintar();bajar();window.__listos=()=>cuadros.filter(Boolean).length;
})();
