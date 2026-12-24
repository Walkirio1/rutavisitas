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

// ── Comparador: 20 visitas en el orden de la lista y ordenadas (números calculados con el mismo ordenador de la app)
const C=q('.cmp'),bo=q('#ordenar'),ckm=q('#cKm'),cmin=q('#cMin'),LISTA=[90.7,154],ORD=[34.5,64];let ahora=LISTA,vuelta=0,solo=0;
const poner=(k,m)=>{ckm.textContent=k.toFixed(1).replace('.',',');m=Math.round(m);cmin.textContent=Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')+' min';};
function comparar(si){
  clearTimeout(solo);solo=-1;C.dataset.modo=si?'logimap':'lista';bo.setAttribute('aria-pressed',si);bo.textContent=si?'Ver el orden de la lista':'Ordenar las visitas';
  const de=ahora,a=si?ORD:LISTA,v=++vuelta,t0=performance.now(),d=matchMedia('(prefers-reduced-motion:reduce)').matches?1:si?2400:700;ahora=a;
  requestAnimationFrame(function paso(t){if(v!==vuelta)return;const u=Math.max(0,Math.min(1,(t-t0)/d)),w=1-(1-u)**3;poner(de[0]+(a[0]-de[0])*w,de[1]+(a[1]-de[1])*w);if(u<1)requestAnimationFrame(paso);});
}
bo.onclick=()=>comparar(C.dataset.modo==='lista');
if(window.IntersectionObserver)new IntersectionObserver((e,o)=>{if(e[0].isIntersecting&&!solo){o.disconnect();solo=setTimeout(()=>comparar(true),3200);}},{threshold:.6}).observe(q('.mp')); // si no lo toca, se ordena solo

// ── El día sobre la maqueta. La cámara está quieta: la ciudad es una serie de fotos que se funden (cambia la luz) y la camioneta va aparte, en 320 pasos cortos
const V=q('.viaje'),E=q('.esc'),cv=q('#lienzo'),cx=cv.getContext('2d'),poster=q('#poster'),fijo=q('#fijo'),inst=q('#instalar'),cielos=todos('.cielo i'),partes=todos('[data-p]').map(e=>({e,p:+e.dataset.p,fo:e.classList.contains('fo'),o:-1}));
const chico=innerWidth<=980,carpeta=chico?'img/dia-m/':'img/dia/',N=31,luces=[];let van=null;
const PASOS=[0,1888,121,92,476,636,643,1695,122,94,473,635,203,1595,123,97,470,634,1318,1389,124,101,468,634,462,1282,123,104,466,634,1004,1171,121,107,465,634,1844,1048,121,109,461,634,1129,1048,121,110,458,634,1252,1048,123,110,453,637,1377,1048,126,110,447,640,1335,1282,126,103,444,649,1463,1282,124,103,443,651,1557,1389,123,100,441,653,652,1595,122,96,440,656,1492,1982,129,90,431,660,871,2347,126,82,430,667,999,2347,130,82,423,669,1623,1982,124,90,426,664,197,1792,119,93,427,662,861,1494,113,98,428,659,0,1494,106,99,430,657,790,1048,107,111,427,643,1505,1048,107,110,425,641,479,1171,110,108,421,641,1127,1171,109,107,421,639,1589,1282,111,103,418,639,1444,1389,111,101,416,639,108,1494,111,99,414,639,776,1595,111,96,409,640,767,1695,108,94,407,638,877,1695,107,94,404,636,1634,1888,106,91,403,633,322,1389,104,102,402,621,428,1389,104,102,400,619,534,1389,108,102,394,617,587,1282,111,104,388,613,644,1389,109,102,388,613,1682,1389,106,100,388,612,889,1595,103,96,388,612,986,1695,101,94,388,612,318,1792,99,93,388,612,1742,1888,104,91,379,612,1848,1888,101,91,378,610,1749,1982,100,90,378,608,123,1888,97,92,378,604,419,1792,95,93,377,601,516,1792,96,93,375,599,1089,1695,96,94,373,596,614,1792,97,93,370,594,222,1888,100,92,365,592,0,1982,100,91,363,590,324,1888,100,92,360,588,713,1792,100,93,358,585,1187,1695,105,94,350,583,1294,1695,103,94,351,581,1311,1595,104,95,349,578,1417,1595,104,95,347,576,815,1792,98,93,345,575,1380,2075,99,89,343,575,1481,2075,99,89,341,573,1582,2075,101,89,338,571,1685,2075,100,89,336,569,1523,1595,101,95,333,561,994,1595,102,96,330,558,1626,1595,103,95,328,557,915,1792,102,93,327,556,1399,1695,101,94,326,554,1019,1792,101,93,325,552,1851,1982,102,90,323,553,752,2167,102,88,321,552,0,2075,101,90,319,550,102,1982,102,91,316,548,426,1888,102,92,314,546,1502,1695,102,94,312,544,1731,1595,103,95,309,541,103,2075,102,90,307,539,207,2075,101,90,305,537,1787,2075,102,89,302,535,530,1888,104,92,298,533,1891,2075,102,89,296,531,0,2167,102,89,293,529,310,2075,102,90,291,527,414,2075,107,90,284,524,523,2075,106,90,283,522,206,1982,103,91,283,520,631,2075,102,90,281,518,1836,1595,102,95,277,511,1122,1792,101,93,276,510,311,1982,100,91,275,509,413,1982,99,91,273,507,514,1982,100,91,270,505,735,2075,99,90,268,504,104,2167,99,89,266,502,205,2167,99,89,264,500,836,2075,98,90,262,497,1225,1792,99,93,259,492,636,1888,110,92,248,491,616,1982,109,91,247,490,1326,1792,108,93,245,487,1436,1792,108,93,243,487,1546,1792,108,93,241,486,1940,1595,99,95,244,484,976,1494,94,98,247,481,221,1494,92,99,248,478,1072,1494,79,98,247,476,328,1595,93,97,236,474,0,1695,102,95,232,473,727,1982,109,91,231,473,838,1982,114,91,232,471,748,1888,115,92,236,469,865,1888,115,92,239,468,104,1695,115,95,242,466,1153,1494,113,98,246,464,1268,1494,112,98,250,463,315,1494,111,99,254,461,428,1494,111,99,257,459,541,1494,108,99,263,458,423,1595,108,97,266,456,1382,1494,106,98,270,454,1490,1494,106,98,273,453,1606,1695,109,94,274,451,1717,1695,109,94,276,449,1656,1792,112,93,277,448,1790,1389,114,100,280,439,1598,1494,114,98,283,439,221,1695,113,95,286,439,982,1888,113,92,289,439,405,2258,111,86,292,440,1497,2167,107,87,296,438,1606,2167,106,87,298,436,856,2167,103,88,301,434,518,2258,100,86,304,434,1131,2347,95,82,308,436,1343,2347,108,80,310,436,1563,2347,114,78,311,436,1797,2347,115,75,313,435,1914,2347,116,73,315,433,1679,2347,116,77,317,429,414,2347,116,85,320,424,936,2075,115,90,323,422,1931,1171,110,105,329,408,216,1048,104,117,335,402,1346,915,101,122,340,403,1864,915,101,121,342,406,1449,915,100,122,345,407,1551,915,101,122,347,409,1654,915,100,122,349,411,126,915,102,130,350,405,1211,748,104,133,350,403,880,748,106,135,350,403,988,748,109,135,350,404,656,748,110,138,351,404,545,748,109,140,355,405,768,748,110,138,356,409,0,1048,107,121,360,428,1756,915,106,122,363,430,109,1048,105,120,365,433,1614,1048,99,110,373,444,899,1048,99,111,376,445,441,1048,101,112,377,445,544,1048,101,112,379,446,651,1494,100,99,382,460,1714,1494,100,98,384,462,1816,1494,99,98,386,464,1917,1494,99,98,388,466,1098,1595,104,96,388,470,1053,2075,110,90,387,474,620,2258,112,86,388,478,645,2347,112,83,392,483,1453,2347,108,80,397,487,759,2347,110,83,399,485,532,2347,111,85,400,482,1714,2167,108,87,404,479,734,2258,107,86,408,477,1824,2167,107,87,411,475,843,2258,107,86,414,474,952,2258,105,86,419,472,1933,2167,105,87,422,470,0,2258,106,87,424,468,1059,2258,106,86,426,467,1167,2258,107,86,429,465,1276,2258,107,86,432,463,306,2167,105,89,437,459,1204,1595,105,96,439,451,753,1494,106,99,442,448,1906,1389,106,100,445,446,0,1595,105,98,448,445,336,1695,104,95,451,445,1828,1695,105,94,453,444,1935,1695,105,94,456,444,1770,1792,105,93,459,445,1097,1888,105,92,462,445,954,1982,105,91,465,445,1165,2075,105,90,467,443,1204,1888,105,92,470,441,1061,1982,105,91,473,439,1311,1888,105,92,476,437,1418,1888,105,92,479,435,961,2167,110,88,482,434,1168,1982,108,91,484,431,442,1695,106,95,487,426,1525,1888,107,92,488,426,0,1792,105,94,490,425,1272,2075,106,90,493,424,108,2258,106,87,494,424,1385,2258,104,86,497,422,413,2167,103,89,499,417,1073,2167,100,88,502,417,1491,2258,96,86,505,417,1589,2258,92,86,510,415,216,2258,92,87,512,413,1683,2258,91,86,517,412,1776,2258,88,86,521,410,1866,2258,87,86,523,408,1955,2258,87,86,525,407,0,2347,104,86,526,405,106,2347,104,86,529,403,212,2347,105,86,534,401,1175,2167,113,88,536,399,518,2167,116,89,539,397,636,2167,114,89,542,395,1278,1982,112,91,545,393,1290,2167,109,88,548,392,755,1389,107,102,550,378,1877,1792,99,93,552,379,1392,1982,98,91,556,378,1401,2167,94,88,557,379,310,2258,93,87,558,379,319,2347,93,86,559,379,0,2435,100,71,568,379,102,2435,105,71,569,379,209,2435,112,71,570,379,1228,2347,113,81,572,379,700,1282,115,104,574,347,1603,1171,117,106,576,345,1238,1171,127,107,569,343,591,1171,127,108,571,342,0,1171,127,109,573,340,1000,1048,127,111,576,338,1715,1048,127,110,579,339,129,1171,112,109,597,338,243,1171,115,109,597,337,1367,1171,117,107,597,337,817,1282,114,104,604,336,1702,1282,115,103,605,337,1722,1171,117,106,605,337,0,1282,117,105,606,338,533,1595,117,97,609,342,107,1792,88,94,640,345,550,1695,91,95,640,344,107,1595,94,98,640,341,1819,1282,102,103,640,336,1923,1282,113,103,642,335,1486,1171,115,107,643,331,322,1048,117,114,644,329,360,1171,117,109,646,328,864,1389,117,102,649,327,983,1389,116,102,653,326,1101,1389,112,102,656,324,119,1282,102,105,658,322,1841,1171,88,106,664,320,223,1282,95,105,660,318,0,1389,98,103,657,316,1215,1389,101,102,652,314,100,1389,108,103,643,311,210,1389,110,103,639,308,933,1282,120,104,627,305,1055,1282,137,104,625,302,1194,1282,139,104,623,300,320,1282,140,105,621,296,720,1171,140,108,618,294,862,1171,140,108,616,294,647,1048,141,112,613,290,230,915,142,130,609,272,1317,748,122,132,607,270,1686,748,123,131,605,270,1811,748,109,131,616,270,1099,748,110,134,613,268,1234,915,110,125,610,265,746,915,120,129,599,261,1922,748,119,131,599,259,1441,748,118,132,598,257,1561,748,123,132,592,254,374,915,125,130,588,253,501,915,125,130,586,251,0,915,124,131,584,249,1107,915,125,128,582,249,868,915,118,129,586,247,628,915,116,130,586,244,988,915,117,129,584,243,1829,0,185,261,517,166,787,0,263,273,497,164,1052,0,263,273,497,164,1541,0,286,264,489,163,0,302,205,250,496,163,207,302,201,247,498,164,1808,554,159,166,528,197,384,748,159,159,521,193,0,748,181,165,499,189,1624,554,182,169,497,186,401,554,185,178,494,167,193,554,206,179,474,166,588,554,201,177,472,165,183,748,199,165,471,165,1012,554,192,176,470,163,836,302,192,232,466,144,1030,302,193,232,462,153,0,554,191,192,460,153,644,302,190,243,460,148,1444,302,201,210,447,150,1421,554,201,172,454,151,791,554,219,177,452,152,1225,302,217,225,443,154,410,302,232,246,440,151,1206,554,213,176,445,148,523,0,262,289,431,107,223,0,298,293,427,105,1317,0,222,266,436,109,0,0,221,300,433,100,1647,302,224,193,429,123],PN=PASOS.length/6; // por paso: lugar en van.webp (x, y, ancho, alto) y lugar en la maqueta de 1200 (x, y)
if(chico){cv.width=860;cv.height=668;}
const K=cv.width/1200,lento=matchMedia('(prefers-reduced-motion:reduce)').matches,ahorro=navigator.connection&&(navigator.connection.saveData||/2g/.test(navigator.connection.effectiveType||''));
// las imágenes se abren fuera del hilo de la página, así dibujarlas no traba el movimiento
async function traer(n){const u=carpeta+n+'.webp';if(window.createImageBitmap)try{const r=await fetch(u);if(!r.ok)throw 0;return await createImageBitmap(await r.blob());}catch(e){}const m=new Image;m.src=u;await m.decode();return m;}
const orden=[],visto=new Set();for(const salto of ahorro?[6]:[10,5,2,1])for(let i=0;i<N;i+=salto)if(!visto.has(i)){visto.add(i);orden.push(i);}
async function cola(){while(orden.length){const i=orden.shift();try{luces[i]=await traer('b'+String(i).padStart(2,'0'));dibujado=-1;pedir();}catch(e){}}}
const suave=u=>u*u*(3-2*u),lim=u=>Math.max(0,Math.min(1,u)),rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),mezcla=(a,b,t)=>'rgb('+rgb(a).map((v,i)=>Math.round(v+(rgb(b)[i]-v)*t)).join()+')';
const camino=p=>p<=.06?0:p<=.86?.87*suave((p-.06)/.8):.87+.03*suave((p-.86)/.14); // cuánto anduvo la camioneta en cada momento (igual que en la escena 3D)
const cielo=[[0,'#13203f','#435478'],[.6,'#13203f','#435478'],[.8,'#241436','#3a2446'],[.89,'#ffffff','#eadcf2'],[1,'#ffffff','#b9c4ec']];
function pieza(i,a){const o=i*6,[x,y,w,h,X,Y]=[0,1,2,3,4,5].map(j=>PASOS[o+j]*K);cx.globalAlpha=a;cx.drawImage(van,x,y,w,h,X,Y,w,h);}
function dibujar(p){
  if(!van||!luces[0]) return;
  const u=p*(N-1);let a=Math.floor(u),b=Math.ceil(u);while(a>0&&!luces[a])a--;while(b<N-1&&!luces[b])b++;if(!luces[b])b=a;
  cx.globalAlpha=1;cx.clearRect(0,0,cv.width,cv.height);cx.drawImage(luces[a],0,0,cv.width,cv.height);
  if(b>a&&u>a){cx.globalAlpha=(u-a)/(b-a);cx.drawImage(luces[b],0,0,cv.width,cv.height);}
  const s=camino(p)/.9*(PN-1),i=Math.min(PN-1,Math.floor(s));pieza(i,1);if(i<PN-1&&s>i)pieza(i+1,s-i);
  if(poster){poster.style.visibility='hidden';}
}
let pedido=0,actual=-1,dibujado=-1,antes=0,altoV=0;
const medir=()=>{altoV=V.offsetHeight-E.offsetHeight;};
function meta(){const u=lim(scrollY/altoV)*5,k=Math.min(4,Math.floor(u));return(k+suave(lim((u-k-.1)/.8)))/5;} // cada hora descansa un rato antes de seguir
function cuadro(t){
  pedido=0;const f=inst.getBoundingClientRect(),v=V.getBoundingClientRect().bottom;const k=C.getBoundingClientRect();fijo.classList.toggle('ver',k.bottom<innerHeight*.55&&f.top>innerHeight*.9||f.bottom<0); // no tapa el comparador
  const m=meta();if(actual<0||lento||v<0)actual=m;else actual+=(m-actual)*(1-Math.exp(-Math.min(50,t-antes||16)/85)); // sigue al dedo con un poquito de inercia
  antes=t;if(Math.abs(m-actual)<.0002)actual=m;
  if(actual!==dibujado&&v>0){
    const p=dibujado=actual;dibujar(p);
    [[0,.6],[.6,.8],[.8,.89],[.89,1]].forEach(([a,b],i)=>cielos[i].style.opacity=lim((p-a)/(b-a)));
    let i=0;while(i<cielo.length-2&&p>cielo[i+1][0])i++;const w=lim((p-cielo[i][0])/(cielo[i+1][0]-cielo[i][0]));E.style.setProperty('--t',mezcla(cielo[i][1],cielo[i+1][1],w));E.style.setProperty('--s',mezcla(cielo[i][2],cielo[i+1][2],w));
    for(const x of partes){const d=(p-x.p)/.2,o=lim(1.15-Math.abs(d)*2.8);if(!o&&!x.o)continue;x.o=o;x.e.style.opacity=o;x.e.style.visibility=o?'visible':'hidden';if(!lento)x.e.style.transform='translate3d(0,'+(x.fo?Math.abs(d)*160:-d*90).toFixed(2)+'px,0)';}
  }
  if(actual!==m)pedir();else antes=0;
}
function pedir(){if(!pedido)pedido=requestAnimationFrame(cuadro);}
addEventListener('scroll',pedir,{passive:true});addEventListener('resize',()=>{medir();pedir();});
medir();pedir();
traer('van').then(m=>{van=m;dibujado=-1;pedir();}).catch(()=>{});for(let i=0;i<4;i++)cola();
window.__listos=()=>luces.filter(Boolean).length+(van?1:0);
})();
