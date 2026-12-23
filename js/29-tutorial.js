// Guía de un minuto: recorre la app de verdad y va iluminando cada botón, con una frase por paso.
// Sale sola la primera vez (con 5 comercios de ejemplo, si no hay nada cargado) y queda en Ajustes → «Cómo se usa».
const SK_TUT='sube:tut';
const TUT_PASOS=[
  {tab:0,en:'#btnAgregar',t:'Cargá tus lugares',d:'Con un Excel, con una foto de la lista o escribiéndolos. La app los ubica sola en el mapa.'},
  {tab:0,en:'#plist [onclick*="toggleSel"]',t:'Elegí los de hoy',d:'Los que están «En ruta» son los que vas a visitar. Tocá el botón para sumar o sacar uno.'},
  {tab:2,en:'#mapa',t:'Miralos en el mapa',d:'Cada pin es un lugar. Tocalo para que te marque el camino o para abrir su planilla.'},
  {tab:1,en:'#t1 .v-sig',t:'Salí a la calle',d:'«Siguiente punto» te lleva al que tenés más cerca.'},
  {tab:1,en:'#vlist [onclick*="openPl"].sm, #t1 [onclick*="openPl"].sm',t:'Completá la visita',d:'Tildás, sacás la foto y firman con el dedo. Al guardar, el PDF se arma solo.'},
  {tab:1,en:'#t1 button[onclick="finalizarJornada()"]',t:'Cerrá el día',d:'Queda todo en el Historial y la app lista para mañana.'},
  {tab:1,en:'.tab-cfg',t:'Y acá, lo demás',d:'La planilla de tu empresa, tu Google Drive, el informe para tu jefe y esta guía.'}
];
let _tutI=-1,_tutEj=false,_tutEsp=0;
function tutCss(){
  if(document.getElementById('tutCss')) return;
  const s=document.createElement('style');s.id='tutCss';
  s.textContent=`#tutDlg{position:fixed;inset:0;z-index:9500;display:none;overflow:hidden;font-family:'IBM Plex Sans',system-ui,sans-serif}
#tutDlg.on{display:block}
#tutLuz{position:absolute;border-radius:16px;box-shadow:0 0 0 3px #fff,0 0 0 6px #2563eb,0 0 0 200vmax rgba(8,14,28,.66);transition:left .28s,top .28s,width .28s,height .28s}
#tutDlg.solo #tutLuz{left:50%!important;top:50%!important;width:0!important;height:0!important;box-shadow:0 0 0 200vmax rgba(8,14,28,.72)}
#tutCaja{position:absolute;left:14px;right:14px;max-width:420px;margin:0 auto;background:var(--bg-1,#fff);color:var(--text,#0f172a);border-radius:20px;padding:18px 18px 14px;box-shadow:0 18px 44px -12px rgba(0,0,0,.55);transition:top .28s}
#tutDlg.solo #tutCaja{top:50%!important;transform:translateY(-50%);text-align:center;padding:26px 20px 18px}
#tutCaja h3{margin:0 0 6px;font-size:20px;font-weight:700;letter-spacing:-.2px}
#tutCaja p{margin:0;font-size:16px;line-height:1.45;color:var(--text-soft,#475569)}
#tutCaja .tu-ic{width:64px;height:64px;border-radius:18px;margin:0 auto 14px;display:block}
#tutCaja .tu-p{display:flex;gap:5px;margin:14px 0 12px}#tutCaja .tu-p i{flex:1;height:4px;border-radius:3px;background:var(--line,#dbe3ef)}#tutCaja .tu-p i.a{background:#2563eb}
#tutCaja .tu-b{display:flex;gap:8px;align-items:center}#tutCaja .tu-b .btn{margin:0;flex:1;min-height:50px}
#tutCaja .tu-s{border:0;background:none;color:var(--text-mute,#64748b);font:600 15px 'IBM Plex Sans',system-ui,sans-serif;min-height:48px;padding:0 14px;cursor:pointer}
#tutDlg.solo .tu-b{flex-direction:column;margin-top:18px}#tutDlg.solo .tu-b>*{width:100%;flex:none}
@media (prefers-reduced-motion:reduce){#tutLuz,#tutCaja{transition:none}}`;
  document.head.appendChild(s);
}
const tutVisible=q=>[...document.querySelectorAll(q)].find(e=>{const r=e.getBoundingClientRect();return r.width>8&&r.height>8&&e.offsetParent!==null;})||null;
function tutCaja(html,solo){
  const d=document.getElementById('tutDlg'),c=document.getElementById('tutCaja');
  d.classList.toggle('solo',!!solo);c.innerHTML=html;
  const b=c.querySelector('.btn');if(b) try{b.focus({preventScroll:true});}catch(e){}
}
function tutAbrir(){
  tutCss();closeCfg();
  let d=document.getElementById('tutDlg');
  if(!d){
    d=document.createElement('div');d.id='tutDlg';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label','Cómo se usa LogiMap');
    d.innerHTML='<div id="tutLuz"></div><div id="tutCaja" aria-live="polite"></div>';document.body.appendChild(d);
    d.addEventListener('click',e=>{ // tocar lo iluminado también avanza
      if(_tutI<0||e.target.closest('#tutCaja')) return;
      const r=document.getElementById('tutLuz').getBoundingClientRect();
      if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom) tutSig();
    });
    d.addEventListener('keydown',e=>{if(e.key==='Escape') tutCerrar();});
    window.addEventListener('resize',()=>{if(_tutI>=0&&d.classList.contains('on')) tutUbicar();});
  }
  _tutI=-1;_tutEj=false;d.classList.add('on');
  tutCaja(`<img class="tu-ic" src="icons/icon-192.png" alt=""><h3>Te muestro LogiMap en un minuto</h3><p>${puntos.length?'Son 7 pasos cortos, sobre tus propios puntos.':'Son 7 pasos cortos, con 5 comercios inventados para que veas cómo queda.'}</p>
    <div class="tu-b"><button class="btn ba" onclick="tutSig()">Empezar</button><button class="tu-s" onclick="tutCerrar()">Ahora no</button></div>`,true);
}
function tutSig(d=1){
  if(_tutI<0&&d>0&&!puntos.length&&!Object.keys(visits).length&&!(typeof dupla==='function'&&dupla())){verEjemplo(true);_tutEj=esEjemplo();}
  _tutI+=d;
  if(_tutI<0) return tutAbrir();
  if(_tutI>=TUT_PASOS.length) return tutFin();
  const p=TUT_PASOS[_tutI],ult=_tutI===TUT_PASOS.length-1;
  if(_tabPos!==p.tab) showTab(p.tab);
  tutCaja(`<h3>${p.t}</h3><p>${p.d}</p><div class="tu-p" aria-label="Paso ${_tutI+1} de ${TUT_PASOS.length}">${TUT_PASOS.map((_,i)=>`<i class="${i<=_tutI?'a':''}"></i>`).join('')}</div>
    <div class="tu-b"><button class="tu-s" onclick="${_tutI?'tutSig(-1)':'tutCerrar()'}">${_tutI?'Atrás':'Saltar'}</button><button class="btn ba" onclick="tutSig()">${ult?'Listo':'Siguiente'}</button></div>`);
  const e=tutVisible(p.en);if(e&&p.en!=='#mapa') e.scrollIntoView({block:'center'});
  tutUbicar();clearTimeout(_tutEsp);_tutEsp=setTimeout(tutUbicar,350); // la pantalla termina de acomodarse
}
// La luz va sobre el botón y el cartel donde haya más lugar: abajo o arriba
function tutUbicar(){
  if(_tutI<0||_tutI>=TUT_PASOS.length) return;
  const p=TUT_PASOS[_tutI],luz=document.getElementById('tutLuz'),caja=document.getElementById('tutCaja'),H=innerHeight,e=tutVisible(p.en),ch=caja.offsetHeight;
  if(!e){luz.style.cssText='left:50%;top:0;width:0;height:0';caja.style.top=Math.max(12,(H-ch)/2)+'px';return;}
  const r=e.getBoundingClientRect(),m=6,mapa=p.en==='#mapa';
  const x=Math.max(6,r.left-m),y=Math.max(6,r.top-m),w=Math.min(innerWidth-6,r.right+m)-x;let h=r.bottom+m-y;
  if(mapa) h=Math.min(h,H-ch-y-40); // el mapa ocupa todo: se ilumina la parte de arriba
  luz.style.cssText=`left:${x}px;top:${y}px;width:${w}px;height:${Math.max(40,h)}px`;
  const abajo=y+h+18;caja.style.top=(abajo+ch<=H-10?abajo:Math.max(10,y-ch-18))+'px';
}
function tutFin(){
  _tutI=TUT_PASOS.length;lsSet(SK_TUT,1);
  if(!esEjemplo()){tutCerrar();showToast('¡Listo! La guía queda en Ajustes');return;}
  tutCaja(`<img class="tu-ic" src="icons/icon-192.png" alt=""><h3>¡Eso es todo!</h3><p>Ahora cargá tus lugares, o quedate un rato probando con el ejemplo: no se guarda nada.</p>
    <div class="tu-b"><button class="btn ba" onclick="tutCerrar();quitarEjemplo(true);showTab(0)">Cargar mis lugares</button><button class="tu-s" onclick="tutCerrar();showTab(2)">Seguir con el ejemplo</button></div>`,true);
}
function tutCerrar(){
  lsSet(SK_TUT,1);clearTimeout(_tutEsp);
  const d=document.getElementById('tutDlg');if(d) d.classList.remove('on');
  if(_tutEj&&_tutI<TUT_PASOS.length){quitarEjemplo(true);showTab(0);} // se saltó la guía: el ejemplo que puso se va con ella
  _tutI=-1;_tutEj=false;
}
// la primera vez: cuando ya entró a la app (no mientras se ve la pantalla de entrada)
(function(){
  if(lsGet(SK_TUT)) return;
  const t=setInterval(()=>{
    const g=document.getElementById('gate');
    if(lsGet(SK_MODO)&&(!g||!g.classList.contains('show'))&&!document.querySelector('.dlg.show,.ov.show')){clearInterval(t);setTimeout(()=>{if(!lsGet(SK_TUT)) tutAbrir();},700);}
  },800);
})();
