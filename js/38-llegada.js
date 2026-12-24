// ── LLEGADA CUANDO TRABAJÁS SOLO: primero el aviso grande, después queda chico abajo del mapa
// (en dupla se usa el aviso de siempre: el que verifica no va manejando)
let _llega=null,_llegaT=0; // {id,d,hecha}
const LLEGA_GRANDE_MS=6000;
function llegadaAvisar(p,d){
  clearTimeout(_llegaT);
  _llega={id:p.id,d,hecha:false};
  avisoParada(p,'Estás llegando',fmtDist(d),[
    {txt:'Abrir la planilla',cls:'ba',fn:()=>{clearTimeout(_llegaT);openPl(p.id);llegadaPintar();}},
    {txt:'Seguir en el mapa',cls:'bd llega-seguir',fn:llegadaAchicar}]);
  _llegaT=setTimeout(llegadaAchicar,LLEGA_GRANDE_MS);
}
function llegadaAchicar(){
  clearTimeout(_llegaT);
  // si mientras tanto salió otro cartel, ese no se toca
  if(document.querySelector('#envioDlg.show .llega-seguir')) document.getElementById('envioDlg').classList.remove('show');
  llegadaPintar();
}
function llegadaCerrar(){clearTimeout(_llegaT);_llega=null;llegadaPintar();}
function llegadaMover(lat,lng){
  if(!_llega) return;
  const p=puntos.find(x=>x.id===_llega.id);
  if(!p||!p.lat||(_llega.d=distM(lat,lng,p.lat,p.lng))>PROX_SALIR_M){llegadaCerrar();return;}
  const e=document.getElementById('llegaDist');if(e&&!_llega.hecha) e.textContent=llegadaTexto();
}
const llegadaTexto=()=>_llega.d<=25?'Llegaste':'Estás llegando · a '+fmtDist(_llega.d);
function llegadaHecha(){
  if(!_llega) return;
  const id=_llega.id;_llega.hecha=true; // antes de marcarla: al redibujar el mapa se cerraría sin dejar deshacer
  if(!visits[id]||!visits[id].done) toggleHechaFromMap(id);
  if(!_llega) return;
  if(!visits[id]||!visits[id].done){_llega.hecha=false;llegadaPintar();return;}
  llegadaPintar();
  clearTimeout(_llegaT);_llegaT=setTimeout(llegadaCerrar,6000); // un rato para poder deshacerlo
}
function llegadaDeshacer(){
  if(!_llega) return;
  clearTimeout(_llegaT);const id=_llega.id;_llega.hecha=false;
  desmarcarHecha(id);llegadaPintar();
}
function llegadaPintar(){
  const e=document.getElementById('llegaCard');if(!e) return;
  const p=_llega&&puntos.find(x=>x.id===_llega.id);
  if(_llega&&(!p||(!_llega.hecha&&visits[p.id]&&visits[p.id].done))) _llega=null; // ya la completó por otro lado
  e.parentElement.classList.toggle('con-llega',!!_llega);
  if(!_llega){e.innerHTML='';return;}
  const ico=n=>`<svg class="ico" aria-hidden="true"><use href="#i-${n}"/></svg>`,sub=[subPunto(p),p.localidad].filter(Boolean).join(' · ');
  if(_llega.hecha){
    e.innerHTML=`<div class="cam-fila"><div class="cam-txt"><div class="llega-ok">${ico('check-circle')} Marcada como hecha</div><div class="cam-nom">${escapeHtml(titPunto(p))}</div></div></div>
      <div class="cam-bts"><button type="button" class="cam-b" onclick="llegadaDeshacer()">Deshacer</button><button type="button" class="cam-b cam-ir" onclick="llegadaCerrar()">Listo</button></div>`;
    return;
  }
  e.innerHTML=`<div class="llega-d" id="llegaDist">${llegadaTexto()}</div><div class="llega-t">${escapeHtml(titPunto(p))}</div>${sub?`<div class="cam-nota">${escapeHtml(sub)}</div>`:''}
    <div class="cam-bts"><button type="button" class="cam-b llega-h" onclick="llegadaHecha()">${ico('check')} Hecha</button><button type="button" class="cam-b cam-ir" onclick="openPl(_llega.id)">${ico('file')} Planilla</button><button type="button" class="cam-b" onclick="llegadaCerrar()">Después</button></div>`;
}

// ── DIARIO DEL GPS: los últimos minutos, sin lugares ni direcciones. Queda en el celular y solo sale si lo mandás vos en el diagnóstico
const _gpsDiario=[];
function gpsAnotar(t){_gpsDiario.push(new Date().toTimeString().slice(0,8)+' '+t);if(_gpsDiario.length>150) _gpsDiario.shift();}
let _gpsDatoT=0;
function gpsAnotarDato(acc,heading){
  const n=Date.now();if(n-_gpsDatoT<3000||!mapa||!_veh) return;
  const pasó=_gpsDatoT?Math.round((n-_gpsDatoT)/1000):0;_gpsDatoT=n;
  gpsAnotar(`+${pasó}s ±${Math.round(acc||0)}m celular ${Number.isFinite(heading)?Math.round(heading):'-'} auto ${Math.round(((_veh.a||_veh).rumbo+360)%360)} mapa ${mapa.moderno?Math.round((mapa.gl.getBearing()+360)%360):'clásico'}${_seguirAuto?'':' SUELTO'}${mapaGira()?'':' SIN GIRO'}${mapa.gesto?' gesto':''}${mapa.dedos?' dedo':''}`);
}
