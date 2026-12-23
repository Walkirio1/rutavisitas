/* LogiMap · js/34-primeros-pasos.js · lo que ve quien recién llega: prueba con datos de ejemplo, Excel modelo y soporte.
   (scripts clásicos en orden: comparten variables; no usar import/export) */
const CORREO_SOPORTE='logimap.soporte@gmail.com';
const EJEMPLO=[
  ['Kiosco El Faro','Córdoba 1452','Kiosco',-32.9462,-60.6419],['Almacén Don Pedro','San Martín 780','Almacén',-32.9466,-60.6372],
  ['Librería Punto y Coma','Entre Ríos 645','Librería',-32.9441,-60.6408],['Farmacia del Parque','Mitre 910','Farmacia',-32.9486,-60.6393],
  ['Panadería La Espiga','Santa Fe 1530','Panadería',-32.945,-60.6428]];
const esEjemplo=()=>puntos.length>0&&puntos.every(p=>String(p.id).startsWith('EJEMPLO-'));
function verEjemplo(callado){ // callado: lo pone la guía
  if(puntos.length||Object.keys(visits).length){showToast('Ya tenés puntos cargados');return;}
  puntos=EJEMPLO.map(([nombre,dir,tipo,lat,lng],i)=>({id:'EJEMPLO-'+(i+1),nombre,dir,localidad:'Rosario',tipo,obs:'',lat,lng,geoErr:null}));
  sel=new Set(puntos.map(p=>p.id));
  lsSet(SK.puntos,puntos);lsSet(SK.sel,[...sel]);
  renderP();renderV();updStats();
  if(mapa) renderMapa(true);
  if(!callado) showTab(2);
  let n=0;const t=setInterval(()=>{if(mapa&&_tabPos===2){clearInterval(t);setTimeout(()=>{if(esEjemplo()) centrarEnPuntos();},700);}else if(++n>40) clearInterval(t);},200); // el mapa abre donde está la persona: se lo lleva a los comercios
  if(!callado) showToast('Son 5 comercios inventados. Probá tocar uno');
}
// Saca solo el ejemplo. No toca Drive ni la dupla: ahí puede haber una jornada de verdad.
function quitarEjemplo(callado){
  if(!esEjemplo()) return;
  puntos=[];sel=new Set();visits={};ordenRuta=[];inicioId=null;
  lsSet(SK.puntos,[]);lsSet(SK.sel,[]);lsDel(SK_ORDEN);lsDel('sube:inicio');guardarVisits();
  fotosClear();fotosEnIDB.clear();borradorBorrar();quitarCamino();
  if(typeof proxReiniciar==='function') proxReiniciar();
  renderP();renderV();updStats();if(mapa) renderMapa(true);
  if(!callado){showTab(0);showToast('Listo. Ahora cargá tus puntos');}
}
function pintarEjemplo(){
  const si=esEjemplo(),e=document.getElementById('ejBarra');
  if(e) e.style.display=si?'flex':'none';
}
function bajarExcelModelo(){
  try{
    const h=XLSX.utils.aoa_to_sheet([['ID','Nombre','Dirección','Localidad','Rubro','Observaciones'],['1','Kiosco El Faro','Córdoba 1452','Rosario','Kiosco','Tocar timbre'],['2','Almacén Don Pedro','San Martín 780','Rosario','Almacén','']]);
    h['!cols']=[8,26,26,18,16,28].map(wch=>({wch}));
    const l=XLSX.utils.book_new();XLSX.utils.book_append_sheet(l,h,'Puntos');
    const b=XLSX.write(l,{bookType:'xlsx',type:'array'});
    descargarArchivos([new File([b],'LogiMap - modelo de puntos.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})]);
    showToast('Excel modelo descargado ✓ Borrá los dos ejemplos y poné tus lugares');
  }catch(e){console.warn('modelo:',e);showToast('No se pudo armar el Excel modelo',true);}
}
// El Pro de prueba no se corta de sorpresa: se avisa desde 5 días antes (una vez por día) y una vez cuando terminó
function avisoPlan(){
  const c=cuentaPlan(),hasta=planHastaMs(c);if(!hasta||(planActual()==='gratis'&&Date.now()<hasta)) return;
  if(document.querySelector('.dlg.show')||document.getElementById('ov').classList.contains('show')) return; // no interrumpe una visita
  const max=10,d=diasRestantesPlan(),clave=Date.now()>hasta?'fin'+hasta:(d!=null&&d<=5?'d'+d+'-'+hasta:'');
  if(!clave||lsGet('sube:avisoplan')===clave) return;
  lsSet('sube:avisoplan',clave);
  const queda='Con el plan Gratis seguís con hasta '+max+' puntos por día, 1 planilla PDF con marca de agua y la ruta en línea recta. Lo que ya guardaste no se borra.';
  mostrarDlgEnvio(clave[0]==='f'?'Terminó tu Pro.\n\n'+queda:'Tu Pro termina '+(d<=1?'mañana':'en '+d+' días')+'.\n\nDespués no se cobra nada solo. '+queda,[
    {txt:'Ver los planes',cls:'ba',fn:()=>abrirModalPlan()},{txt:'Entendido',cls:'bd'}]);
}
// Ayuda: el correo sale desde la casilla de la persona, que ve todo lo que manda antes de enviarlo
function pedirAyuda(){
  closeCfg();
  mostrarDlgEnvio('¿Algo no anda o tenés una duda?\n\nEscribinos a '+CORREO_SOPORTE+' y contanos qué estabas haciendo. Si podés, sumá una captura de pantalla.',[
    {txt:'Escribir un correo',cls:'ba',fn:()=>{location.href='mailto:'+CORREO_SOPORTE+'?subject='+encodeURIComponent('Ayuda con LogiMap')+'&body='+encodeURIComponent('Hola, necesito ayuda con esto:\n\n\n\n---\nVersión '+APP_VERSION+' · '+navigator.userAgent);}},
    {txt:'Copiar la dirección',cls:'bd',fn:async()=>{try{await navigator.clipboard.writeText(CORREO_SOPORTE);showToast('Copiado ✓');}catch(e){showToast(CORREO_SOPORTE);}}},
    {txt:'Ver cómo se usa',cls:'bd',fn:()=>tutAbrir()},
    {txt:'Cerrar',cls:'bd'}
  ]);
}
