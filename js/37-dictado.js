// Lista por voz: la persona dicta y la app separa los lugares, pasa los números a cifras y muestra la lista antes de cargarla.
// La voz la pasa a texto el celular (gratis). Si el navegador no deja, se usa el micrófono del teclado y lo dictado se ordena igual.

// ── Números hablados → cifras: "mil cuatrocientos cincuenta y dos", "catorce cincuenta y dos" y "14 52" son 1452
const VOZ_U={cero:0,un:1,uno:1,una:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9};
const VOZ_E={diez:10,once:11,doce:12,trece:13,catorce:14,quince:15,dieciseis:16,diecisiete:17,dieciocho:18,diecinueve:19,veintiuno:21,veintiun:21,veintidos:22,veintitres:23,veinticuatro:24,veinticinco:25,veintiseis:26,veintisiete:27,veintiocho:28,veintinueve:29};
const VOZ_D={veinte:20,treinta:30,cuarenta:40,cincuenta:50,sesenta:60,setenta:70,ochenta:80,noventa:90};
const VOZ_C={cien:100,ciento:100,doscientos:200,trescientos:300,cuatrocientos:400,quinientos:500,seiscientos:600,setecientos:700,ochocientos:800,novecientos:900};
const VOZ_CALLE_NUM=/^(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)$/;
const _voz=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const _esNumVoz=w=>/^\d+$/.test(w)||w in VOZ_U||w in VOZ_E||w in VOZ_D||w in VOZ_C||w==='mil';

// un número "bien dicho" desde t[i]: devuelve [valor, cuántas palabras usó]
function _numeroVoz(t,i,fin){
  let k=i;
  const chico=()=>{ // hasta 999
    let v=0,hay=false;const w=()=>k<fin?t[k]:'';
    if(/^\d+$/.test(w())) return +t[k++];
    if(w() in VOZ_C){v+=VOZ_C[t[k++]];hay=true;}
    if(w() in VOZ_E){v+=VOZ_E[t[k++]];hay=true;}
    else if(w() in VOZ_D){v+=VOZ_D[t[k++]];hay=true;if(w()==='y'&&k+1<fin&&VOZ_U[t[k+1]]>0){v+=VOZ_U[t[k+1]];k+=2;}}
    else if(w() in VOZ_U&&(!hay||VOZ_U[w()]>0)){v+=VOZ_U[t[k++]];hay=true;}
    return hay?v:null;
  };
  let v=t[i]==='mil'?1:chico();
  if(v===null) return null;
  if(k<fin&&t[k]==='mil'&&v<100){
    k++;v*=1000;
    if(k<fin&&t[k]!=='mil'&&_esNumVoz(t[k])&&t[k]!=='cero'){const a=k,r=chico();if(r!==null&&r<1000) v+=r;else k=a;}
  }
  return [v,k-i];
}
// ¿en t[i] empieza una calle con número? "9 de Julio", "veintisiete de febrero", "33 Orientales"
function _calleConNumero(t,i){
  for(const n of [1,3]){
    if(n===3&&t[i+1]!=='y') break;
    const r=_numeroVoz(t,i,i+n);if(!r||r[1]!==n||r[0]>33) continue;
    if(t[i+n]==='de'&&VOZ_CALLE_NUM.test(t[i+n+1]||'')) return [r[0],n];
    if(r[0]===33&&t[i+n]==='orientales') return [33,n];
  }
  return null;
}
const VOZ_UNSOLO=/^(ruta|calle|pasaje|kilometro|km|piso|local|oficina|departamento|depto|dto|torre|lote|manzana|casa|timbre|puesto|escuela|jardin|sucursal|linea|n|nro|°)$/;
function numerosDeVoz(linea){
  const o=linea.replace(/(\d)[.](?=\d{3}\b)/g,'$1').replace(/([^\s\d])(\d)/g,'$1 $2').replace(/(\d)([^\s\d])/g,'$1 $2').split(/\s+/).filter(Boolean),t=o.map(_voz),r=[];
  let i=0;
  while(i<t.length){
    if(!_esNumVoz(t[i])){r.push(o[i++]);continue;}
    const c=_calleConNumero(t,i);if(c){r.push(String(c[0]));i+=c[1];continue;}
    // hasta dónde sigue el número, sin comerse el de la calle siguiente ("… 1200 9 de Julio 500")
    let fin=i;while(fin<t.length&&(_esNumVoz(t[fin])||(t[fin]==='y'&&_esNumVoz(t[fin+1]||'')))&&!(fin>i&&_calleConNumero(t,fin))&&!(t[fin]==='y'&&_calleConNumero(t,fin+1))) fin++;
    const solo=VOZ_UNSOLO.test(t[i-1]||'')||(/^(numero)$/.test(t[i-1]||'')&&VOZ_UNSOLO.test(t[i-2]||''));
    let k=i,txt='',ult=null,n=0;
    while(k<fin){
      if(t[k]==='y') break;
      const x=_numeroVoz(t,k,fin);if(!x) break;
      const s=String(x[0]);
      if(n&&(solo||ult>99||x[0]>99||(txt+s).length>4)) break;
      txt+=s;ult=x[0];k+=x[1];n++;
    }
    // un numerito suelto dicho con palabras suele ser parte de un nombre: "Los Tres Amigos"
    if(n===1&&ult<10&&!/^\d/.test(t[i])&&!solo&&t[k]!=='bis'){r.push(o[i++]);continue;}
    if(!n){r.push(o[i++]);continue;}
    r.push(txt);i=k;
  }
  return r.join(' ');
}

// ── Texto dictado → lugares
const VOZ_CIUDADES=['villa gobernador galvez','puerto general san martin','capitan bermudez','fray luis beltran','granadero baigorria','villa constitucion','venado tuerto','pueblo esther','general lagos','arroyo seco','casilda','ibarlucea','san lorenzo','san nicolas','buenos aires','mar del plata','la plata','santa fe','rosario','funes','roldan','perez','soldini','alvear','zavalla','fighiera','rafaela','parana','cordoba','mendoza','ricardone','timbues','carcarana','san jeronimo sud'];
const VOZ_CIUDAD_BIEN={'villa gobernador galvez':'Villa Gobernador Gálvez','puerto general san martin':'Puerto General San Martín','capitan bermudez':'Capitán Bermúdez','fray luis beltran':'Fray Luis Beltrán','villa constitucion':'Villa Constitución','san nicolas':'San Nicolás','roldan':'Roldán','perez':'Pérez','parana':'Paraná','cordoba':'Córdoba','timbues':'Timbúes','carcarana':'Carcarañá','san jeronimo sud':'San Jerónimo Sud'};
const VOZ_RUBRO=/^(el |la |los |las |un |una )?(kiosco|quiosco|kiosko|maxikiosco|maxi|almacen|farmacia|escuela|club|local|libreria|panaderia|ferreteria|verduleria|carniceria|bazar|supermercado|super|autoservicio|despensa|bar|restaurante|resto|pizzeria|rotiseria|heladeria|cafe|cafeteria|peluqueria|tienda|negocio|comercio|jardin|jardín|hospital|sanatorio|clinica|centro|estacion|loteria|agencia|polirrubro|regaleria|jugueteria|zapateria|veterinaria|optica|gimnasio|taller|deposito|sucursal|banco|correo|iglesia|vecinal|biblioteca|drugstore|minimercado|granja|fiambreria|dietetica|perfumeria|pinturería|pintureria|corralon|gomeria|lavadero|estudio|consultorio|inmobiliaria|hotel|terminal)\b/;
const VOZ_CORTE=/\s*(?:[,;:\n]|\.(?!\d)|\b(?:punto y coma|coma|punto|despu[eé]s|luego|m[aá]s tarde|siguiente|pr[oó]xim[oa]|la otra|el otro|otra|otro|tambi[eé]n|y despu[eé]s|y luego)(?![\p{L}]))\s*/giu;
const VOZ_MULETILLA=/^(?:(?:eh+|em+|ah+|este|bueno|bien|dale|listo|a ver|che|mir[aá]|o sea|ok|hola|y|e|an[oó]t[aá](?:me)?|pon[eé](?:me|le)?|agreg[aá](?:me)?|carg[aá](?:me)?|sum[aá](?:me)?|tengo que ir a|tengo que ir|tengo|hay que ir a|vamos a|voy a|va|ir a|la direcci[oó]n(?: es)?|direcci[oó]n|la lista(?: es)?|son|es|la primera(?: es)?|el primero(?: es)?|la segunda(?: es)?|la tercera(?: es)?|la [uú]ltima(?: es)?|el [uú]ltimo(?: es)?|por [uú]ltimo|primero(?! de)|segundo|tercero|el|que est[aá]|queda)(?![\p{L}])\s*)+/iu;
const VOZ_COMPL=/^(?:bis\b|piso \d+\b|planta baja\b|(?:departamento|depto|dto) (?:\d+|[a-z])(?: [a-z])?\b|local \d+\b|oficina \d+\b|(?:al )?fondo\b|casa \d+\b|torre \d+\b)/i;

function _nombrePropio(s){
  s=s.replace(/\s+/g,' ').trim();if(!s) return '';
  return s.split(' ').map((w,i)=>/[A-ZÁÉÍÓÚÑ]/.test(w)?(i&&/^(De|Del|La|Las|Los|El|Y|Bis|Al|En)$/.test(w)&&/^(De|Del|Y|Bis|Al|En)$/.test(w)?w.toLowerCase():w):i&&/^(de|del|la|las|los|el|y|e|al|a|en|bis|piso|entre|esquina|km)$/i.test(w)&&!(i===1&&/^(el|la|los|las)$/i.test(w)&&!/^(de|del|en|a|y|por)$/i.test(s.split(' ')[0]))?w:w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
}
const _ciudadBien=c=>VOZ_CIUDAD_BIEN[_voz(c).trim()]||_nombrePropio(c);
// una ciudad conocida al principio del texto (y que no sea una calle: "Santa Fe 1530")
function _ciudadEn(s){
  const v=_voz(s);
  for(const c of VOZ_CIUDADES) if(v.startsWith(c)&&!/^\p{L}/u.test(v.slice(c.length))){
    const sig=v.slice(c.length).trim();
    if(/^(?:al\s+|altura\s+|numero\s+)?\d+/.test(sig)&&!_calleConNumero(sig.split(/\s+/),0)) return null;
    if(/^(y|esquina|entre)\b/.test(sig)) return null;
    return [s.slice(0,c.length),s.slice(c.length)];
  }
  return null;
}
function listaDeVoz(texto){
  let t=String(texto||'').normalize('NFC').replace(/\r/g,'').replace(/(\d{1,2}):(\d{2})(?!\d)(?:\s*(?:hs?\b\.?|[ap]\.?\s?m\b\.?))?/gi,'$1$2').replace(/(\d)[\u00a0\u202f](?=\d{3}(?!\d))/g,'$1').replace(/\bn\s?[.]?\s?[º°]\s*(?=\d)/gi,'').replace(/[¿?¡!"“”]/g,' '),loc='';
  // "todo en Rosario", "son todas de Funes"
  t=t.replace(/(?:^|[\s,;.])(?:(?:y |son |es |est[aá]n? )*(?:todos?|todas?)(?: (?:es|son|est[aá]n?|las direcciones|los lugares|esto|eso))*(?: (?:en|de))(?: la ciudad de| la localidad de)?) ([^\n,;.\d]+)/giu,(m,c)=>{
    const k=_ciudadEn(c.trim());loc=_ciudadBien(k?k[0]:c.trim());return '\n'+(k?k[1]:'');});
  // un corte del reconocedor en el medio de una dirección no la parte: "Córdoba ⏎ 1452"
  const partes=t.replace(VOZ_CORTE,'\n').split('\n').map(p=>numerosDeVoz(p.trim())).filter(Boolean);
  const out=[];let nombre='',ciudad='',suelto=[];
  const calleDe=d=>d.replace(/\s+\d+(?: bis)?(?:,.*)?$/,'');
  const agregar=(txt)=>{
    // txt = "[nombre en] calle altura"
    let n='',d=txt.replace(VOZ_MULETILLA,'').trim();
    const m=d.match(/^(.*\S)\s+(?:que (?:est[aá]|queda) )?(?:en|sobre)\s+(?:la calle |calle |la )?(\S.*)$/iu);
    if(m){n=m[1].replace(/\s+que (?:est[aá]|queda)$/iu,'');d=m[2];}
    d=d.replace(/^(?:en |sobre )/i,'').replace(/^(?:la )?calle (?=\p{L})/iu,'').replace(/\s+(?:al|a la altura(?: del?)?|altura|n[uú]mero|nro|n°)\s+(?=\d+(?: bis)?$)/iu,' ').trim();
    if(!d) return;
    if(suelto.length&&!n){n=suelto.join(' ');}else if(suelto.length) n=suelto.join(' ')+' '+n;
    suelto=[];n=n.replace(VOZ_MULETILLA,'').trim();
    const x={nombre:_nombrePropio(n),dir:_nombrePropio(d),loc:ciudad};
    x.duda=!n&&VOZ_RUBRO.test(_voz(d)); // "Farmacia Central Córdoba 1452": no se sabe dónde termina el nombre
    out.push(x);
  };
  for(let p of partes){
    if(/^(?:no )?(?:borr[aá]r?|sac[aá]r?|elimin[aá]r?)(?: (?:la|el|esa|ese|eso))?(?: [uú]ltim[oa])?$/iu.test(p)){if(suelto.length) suelto=[];else out.pop();continue;}
    let resto=p,vueltas=0;
    while(resto&&vueltas++<200){
      const antes=resto;resto=resto.replace(/^y (?=\d)/i,'').trim();
      const u=out[out.length-1];
      if(u&&!suelto.length){ // lo que sigue a una altura: "bis", "piso 3", "esquina Mitre", "en Funes", "y 1460"
        const c=resto.match(VOZ_COMPL);
        if(c&&/\d/.test(u.dir)){u.dir+=(/^bis/i.test(c[0])?' bis':', '+c[0].toLowerCase().replace(/\b([a-z])$/,x=>x.toUpperCase()));resto=resto.slice(c[0].length).trim();continue;}
        const e=resto.match(/^(esquina|entre) ([^\d]+)$/i);
        if(e&&/\d/.test(u.dir)){u.dir+=', '+e[1].toLowerCase()+' '+_nombrePropio(e[2]);resto='';continue;}
        const q=resto.match(/^(?:en |de )(?:la ciudad de |la localidad de )?(.+)$/i),k=_ciudadEn(q?q[1]:resto);
        if(k){u.loc=_ciudadBien(k[0]);resto=k[1].trim();continue;}
        if(q&&!/\d/.test(q[1])&&/\d/.test(u.dir)&&q[1].split(' ').length<4&&/^en /i.test(resto)){u.loc=_ciudadBien(q[1]);resto='';continue;}
        const s=antes.match(/^(?:y |al )*(\d{2,5})( bis)?$/i);
        if(s&&/\d/.test(u.dir)){out.push({nombre:'',dir:calleDe(u.dir)+' '+s[1]+(s[2]||''),loc:u.loc,duda:false});resto='';continue;}
        const s2=antes.match(/^y (\d{2,5})( bis)?(?= )/i);
        if(s2&&/\d/.test(u.dir)&&!_calleConNumero(_voz(antes.slice(2)).split(' '),0)){out.push({nombre:'',dir:calleDe(u.dir)+' '+s2[1]+(s2[2]||''),loc:u.loc,duda:false});resto=antes.slice(s2[0].length).trim();continue;}
      }
      const limpio=resto.replace(VOZ_MULETILLA,'').trim();if(!limpio){resto='';break;}
      // "en Rosario …" al empezar: vale para lo que sigue
      const ini=limpio.match(/^(?:en|de) (.+)$/i),ki=ini&&!suelto.length&&_ciudadEn(ini[1]);
      if(ki){ciudad=_ciudadBien(ki[0]);resto=ki[1].trim();continue;}
      // buscar la altura: el primer número que no es de una calle ("9 de Julio"), una ruta ni "Escuela 123"
      const w=limpio.split(' '),v=w.map(_voz);let a=-1;
      for(let i=0;i<w.length;i++){
        if(!/^\d+$/.test(w[i])||_calleConNumero(v,i)) continue;
        const pre=v.slice(0,i),ant=pre[pre.length-1]||'';
        if(!pre.length&&i+1<w.length&&w[i].length<3) continue; // numeración: "1 Córdoba 1452"
        if(/^(ruta|calle|pasaje|km|kilometro)$/.test(ant)&&/\d/.test(w.slice(i+1).join(' '))) continue;
        if(VOZ_RUBRO.test(pre.join(' '))&&!pre.includes('en')&&(/^(escuela|jardin|club|local|sucursal|agencia|numero|nro|n|°)$/.test(ant)||/^en$/.test(v[i+1]||''))&&/\d/.test(w.slice(i+1).join(' '))) continue;
        a=i;break;
      }
      if(a<0){ // sin altura: una esquina ("Córdoba y Mitre") es un lugar; lo demás es el nombre de lo que viene
        const s=limpio.replace(/^\d{1,2} (?!de )/,'');
        if(!VOZ_RUBRO.test(_voz(s))&&/^\p{L}[\p{L}. ]{2,} (?:y|esquina) \p{L}[\p{L}. ]{2,}$/iu.test(s)||/ en .+ (?:y|esquina) \p{L}{3,}/iu.test(s)) agregar(s.replace(/ esquina /i,' y '));
        else suelto.push(s);
        resto='';break;
      }
      const tramo=w.slice(0,a+1).join(' ').replace(/^\d{1,2} (?!de |orientales)/i,'');
      const junto=suelto.length&&(/^\d+$/.test(tramo)||/^(?:al|altura|n[uú]mero) \d+$/i.test(tramo)||/ (?:en|sobre|de|del|la|san|santa|y)$/i.test(suelto[suelto.length-1]));
      if(junto) agregar(suelto.splice(0).join(' ')+' '+tramo);else agregar(tramo);
      resto=w.slice(a+1).join(' ');
    }
  }
  // "Mitre 910, kiosco Pepe, Salta 1385, Farmacia Sur": acá el nombre va después de la dirección
  if(suelto.length&&out.length){
    if(!out[0].nombre&&(out.length===1||out.slice(1).every(x=>x.nombre))&&VOZ_RUBRO.test(_voz(suelto[0]))){
      for(let i=0;i<out.length-1;i++) out[i].nombre=out[i+1].nombre;
      out[out.length-1].nombre=_nombrePropio(suelto.join(' '));suelto=[];
    }
  }
  if(suelto.length) out.push({nombre:'',dir:_nombrePropio(suelto.join(' ')),loc:ciudad,duda:true});
  const vis=new Set();
  return {loc,lugares:out.filter(x=>{const k=_voz(x.nombre+'|'+x.dir+'|'+x.loc);if(vis.has(k)) return false;vis.add(k);return true;})};
}

// ── Pantalla: escuchar → revisar → cargar
const SK_DIC='sube:dictado';
let _dic=null; // {lugares, loc, texto, vivo, sesion, rec, oyendo, vista, aviso}
// En el iPhone el reconocedor del navegador se cuelga con la app instalada y no deja ni cerrar: ahí se usa siempre el micrófono del teclado
const _vozIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const _RecVoz=()=>_vozIOS()?null:window.SpeechRecognition||window.webkitSpeechRecognition||null;
const _dicEl=id=>document.getElementById(id);
function dictarLista(){
  const g=lsGet(SK_DIC),vale=g&&Array.isArray(g.lugares)&&g.lugares.length&&Date.now()-(g.ts||0)<12*36e5;
  _dic={lugares:vale?g.lugares.slice(0,500).map(x=>({nombre:String(x.nombre||''),dir:String(x.dir||''),loc:String(x.loc||''),duda:!!x.duda})):[],loc:vale?String(g.loc||''):'',texto:'',vivo:'',sesion:[],rec:null,oyendo:false,vista:'',aviso:''};
  let d=_dicEl('dicDlg');
  if(!d){d=document.createElement('div');d.id='dicDlg';d.className='dlg alto';document.body.appendChild(d);}
  d.classList.remove('quieto');d.classList.add('show');setTimeout(()=>d.classList.add('quieto'),400);
  if(_dic.lugares.length){dicRevisar();return;}
  const v=_RecVoz()&&!lsGet('sube:dicteclado');dicPintar(v?'voz':'teclado');if(!v) _dicEl('dicEscr').focus();
}
function dicGuardar(){if(_dic&&_dic.lugares.length) lsSet(SK_DIC,{lugares:_dic.lugares,loc:_dic.loc,ts:Date.now()});else lsDel(SK_DIC);}
function dicCerrar(){
  if(!_dic) return;
  dicParar();
  if(_dic.vista==='rev') dicLeerCampos();else dicSumar(); // lo dictado no se pierde: vuelve a aparecer al abrir
  const n=_dic.lugares.length;dicGuardar();_dic=null;
  _dicEl('dicDlg').classList.remove('show');
  if(n) showToast('Guardé lo que dictaste. Tocá «Dictá tu lista» para seguir');
}
function dicPintar(vista){
  _dic.vista=vista;_dicEl('dicDlg').classList.toggle('dic-te',vista==='teclado');
  const cab=t=>`<div class="cu-h"><b>${t}</b><button type="button" class="pf-x" onclick="dicCerrar()" aria-label="Cerrar">${IC('close')}</button></div>`;
  const ej='<div class="dic-ej"><small>Por ejemplo</small>«Córdoba 1452, San Martín al 780, kiosco Pepe en Mitre 910, todo en Rosario»</div>';
  const pie=`<button type="button" class="btn ba" id="dicListo" onclick="dicListo()">Ver la lista</button>`;
  _dicEl('dicDlg').innerHTML='<div class="dlgw cu dic" role="dialog" aria-label="Dictar una lista">'+(vista==='voz'?cab('Dictá tu lista')+`
    <button type="button" class="dic-mic" id="dicMic" onclick="dicTocar()" aria-label="Empezar a dictar">${IC('mic')}</button>
    <p class="dic-est" id="dicEst" role="status"></p>
    <div class="dic-txt" id="dicTxt" hidden></div>
    <div class="av-nota ambar" id="dicAviso" hidden></div>
    <div id="dicEj">${ej}</div>${pie}
    <button type="button" class="dic-otro" onclick="dicTeclado()">Usar el micrófono del teclado</button>`:cab('Dictá tu lista')+`
    ${_dic.aviso?`<div class="av-nota ambar" style="margin:0 0 14px">${escapeHtml(_dic.aviso)}</div>`:''}
    <p>Tocá el <b>micrófono del teclado</b> ${IC('mic')} y hablá. La app ordena la lista.</p>
    <textarea id="dicEscr" rows="4" aria-label="Lo que dictás" spellcheck="false" placeholder="Córdoba 1452, San Martín al 780, kiosco Pepe en Mitre 910…" oninput="dicEscribe(this.value)"></textarea>
    <p class="cu-ay" id="dicEst" role="status"></p>${pie}
    ${_RecVoz()?'<button type="button" class="dic-otro" onclick="dicVolverVoz()">Probar con el botón de micrófono</button>':''}`)+'</div>';
  dicMostrar();
}
// lo que se lleva entendido, en vivo
function dicMostrar(){
  if(!_dic||_dic.vista==='rev') return;
  const t=dicTexto(),r=t?listaDeVoz(t):{lugares:[]},n=r.lugares.filter(x=>pareceDir(x.dir)).length,est=_dicEl('dicEst'),ok=_dicEl('dicListo'),mic=_dicEl('dicMic');
  ok.disabled=!t.trim();ok.textContent=n?'Ver '+(n===1?'el lugar':'los '+n+' lugares'):'Ver la lista';
  if(!mic){est.textContent=n?'Van '+nLug(n)+'.':'';return;}
  mic.classList.toggle('on',_dic.oyendo);mic.setAttribute('aria-label',_dic.oyendo?'Parar':'Empezar a dictar');
  est.innerHTML=_dic.oyendo?(n?'<b>Te escucho.</b> Van '+nLug(n):'<b>Te escucho.</b> Decí las direcciones'):(t?'En pausa. Tocá para seguir':'Tocá el micrófono y hablá');
  const c=_dicEl('dicTxt');c.hidden=!t;_dicEl('dicEj').hidden=!!t;
  if(t){c.innerHTML=r.lugares.slice(-4).map(x=>`<div><b>${escapeHtml(x.nombre||x.dir)}</b>${x.nombre?`<small>${escapeHtml(x.dir)}</small>`:''}</div>`).join('')||`<div>${escapeHtml(t)}</div>`;c.scrollTop=c.scrollHeight;}
  const a=_dicEl('dicAviso');a.hidden=!_dic.aviso;a.textContent=_dic.aviso;
}
const dicTexto=()=>_dic?[_dic.texto,..._dic.sesion,_dic.vivo].filter(Boolean).join('\n'):'';
function dicEscribe(v){_dic.texto=v;clearTimeout(_dic.t);_dic.t=setTimeout(dicMostrar,250);}
function dicTocar(){_dic.oyendo?dicParar():dicEscuchar();}
function dicTeclado(aviso){
  dicParar();_dic.aviso=typeof aviso==='string'?aviso:'';dicPintar('teclado');
  const c=_dicEl('dicEscr');c.value=dicTexto();_dic.texto=c.value;_dic.sesion=[];_dic.vivo='';dicMostrar();
  if(typeof aviso!=='string') c.focus();
}
function dicVolverVoz(){lsDel('sube:dicteclado');_dic.aviso='';dicPintar('voz');dicEscuchar();}
// Algunos celulares repiten cada frase agrandada ("Córdoba", "Córdoba 1452"): queda solo la última
function dicFrases(l){
  const o=[];
  for(const x of l){const f=String(x||'').trim();if(!f) continue;const u=o[o.length-1];
    if(u&&(_voz(f)===_voz(u)||_voz(f).startsWith(_voz(u)+' '))) o[o.length-1]=f;else o.push(f);}
  return o;
}
function dicEscuchar(){
  const R=_RecVoz();if(!R){dicTeclado('');return;}
  if(_dic.oyendo) return;
  const yo=_dic;yo.oyendo=true;yo.aviso='';yo.fallas=0;
  const abrir=()=>{
    const rec=new R();yo.rec=rec;rec.lang='es-AR';rec.continuous=true;rec.interimResults=true;rec.maxAlternatives=1;
    let algo=false;const t0=Date.now();
    rec.onresult=e=>{
      if(yo.rec!==rec) return;
      const f=[];let v='';
      for(let i=0;i<e.results.length;i++){const s=e.results[i][0].transcript;if(e.results[i].isFinal) f.push(s);else v+=s;}
      if(v.trim()||f.some(x=>x.trim())){algo=true;if(!yo.oyo) yo.aviso='';yo.oyo=true;} // hay navegadores que contestan con el texto vacío
      yo.sesion=dicFrases(f);const u=yo.sesion[yo.sesion.length-1];v=v.trim();
      if(u&&v&&_voz(v).startsWith(_voz(u))) yo.sesion.pop();
      yo.vivo=v;if(_dic===yo) dicMostrar();
    };
    rec.onerror=e=>{
      if(yo.rec!==rec||_dic!==yo) return;
      const c=e.error;if(c==='no-speech'||c==='aborted') return;
      yo.oyendo=false;
      if(c==='not-allowed'&&!yo.oyo&&Date.now()-t0>1200) dicFin('El micrófono está bloqueado. Permitilo en los ajustes del celular o usá el micrófono del teclado.');
      else if(c==='network') dicFin('Para escucharte hace falta internet. Con el micrófono del teclado quizás puedas igual.');
      else if(c==='audio-capture') dicFin('No pude usar el micrófono. Fijate si lo está usando otra app.');
      else{lsSet('sube:dicteclado',1);dicFin();dicTeclado('Este celular no deja usar el botón acá, pero con el micrófono del teclado anda igual.');}
    };
    rec.onend=()=>{
      if(yo.rec!==rec) return;
      yo.rec=null;dicAsentar(yo);
      if(_dic!==yo) return;
      // el celular corta solo cuando hacés silencio: si no tocaste parar, sigue escuchando
      yo.fallas=algo?0:yo.fallas+1;
      if(yo.oyendo&&yo.fallas<4&&document.visibilityState==='visible') setTimeout(()=>{if(_dic===yo&&yo.oyendo&&!yo.rec) abrir();},250);
      else{if(yo.oyendo&&!yo.oyo) yo.aviso='No te escuché. Si no anda, usá el micrófono del teclado.';yo.oyendo=false;}
      dicMostrar();
    };
    try{rec.start();}catch(e){yo.rec=null;yo.oyendo=false;dicTeclado('No pude abrir el micrófono acá. Usá el del teclado, que anda igual.');}
  };
  abrir();
  // hay celulares que dicen que sí y no escuchan nada
  setTimeout(()=>{if(_dic===yo&&yo.oyendo&&!yo.oyo){yo.aviso='¿No te escucha? Tocá «Usar el micrófono del teclado», acá abajo.';dicMostrar();}},9000);
  dicMostrar();
}
function dicAsentar(yo){yo.texto=[yo.texto,...yo.sesion,yo.vivo].filter(Boolean).join('\n');yo.sesion=[];yo.vivo='';}
function dicFin(aviso){const r=_dic.rec;_dic.rec=null;_dic.oyendo=false;if(r) setTimeout(()=>{try{r.abort();}catch(e){}},60);dicAsentar(_dic);if(aviso) _dic.aviso=aviso;dicMostrar();}
function dicParar(){if(!_dic) return;if(_dic.rec||_dic.oyendo) dicFin();}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible') dicParar();});
function dicSumar(){
  dicAsentar(_dic);const r=listaDeVoz(_dic.texto),k=x=>_voz(x.nombre+'|'+x.dir+'|'+x.loc),hay=new Set(_dic.lugares.map(k));
  _dic.lugares.push(...r.lugares.filter(x=>!hay.has(k(x))));
  if(r.loc) _dic.loc=r.loc;_dic.texto='';
}
function dicListo(){
  dicParar();clearTimeout(_dic.t);const antes=_dic.lugares.length,t=_dic.texto;dicSumar();
  if(!_dic.lugares.length){_dic.texto=t;showToast('No encontré direcciones. Decí la calle y la altura',true);return;}
  if(antes===_dic.lugares.length&&t.trim()) showToast('Eso ya estaba en la lista');
  dicRevisar();
}
const dicRaro=x=>x.duda?'¿Cuál es el nombre y cuál la calle?':!x.dir.trim()?'Falta la dirección':!pareceDir(x.dir)?'Le falta la altura':'';
function dicRevisar(){
  _dic.vista='rev';dicGuardar();_dicEl('dicDlg').classList.remove('dic-te');
  const l=_dic.lugares,n=l.length,mal=l.filter(dicRaro).length,falta=l.some(x=>!x.loc);
  const loc=_dic.loc||localidadSugerida();
  _dicEl('dicDlg').innerHTML=`<div class="dlgw cu dic" role="dialog" aria-label="Revisar la lista">
    <div class="cu-h"><b>${n?'Entendí '+nLug(n):'La lista quedó vacía'}</b><button type="button" class="pf-x" onclick="dicCerrar()" aria-label="Cerrar">${IC('close')}</button></div>
    <p>${n?'Fijate que estén bien. Tocá el texto para corregirlo.':'Tocá «Seguir dictando» para sumar lugares.'}</p>
    ${mal?`<div class="av-nota ambar" style="margin:0 0 12px">${mal===1?'Hay 1 para revisar, está marcado':'Hay '+mal+' para revisar, están marcados'}.</div>`:''}
    ${n?`<div class="dic-l">${l.map((x,i)=>{const r=dicRaro(x);return `<div class="dic-f${r?' mal':''}"><i>${i+1}</i><div>
      <input type="text" class="dic-n" id="dicN${i}" value="${escapeHtml(x.nombre)}" placeholder="Nombre (opcional)" aria-label="Nombre del lugar ${i+1}" autocomplete="off">
      <input type="text" class="dic-d" id="dicD${i}" value="${escapeHtml(x.dir)}" placeholder="Calle y altura" aria-label="Dirección del lugar ${i+1}" autocomplete="off">
      ${x.loc?`<small>${escapeHtml(x.loc)}</small>`:''}${r?`<small class="r">${r}</small>`:''}</div>
      <button type="button" onclick="dicQuitar(${i})" aria-label="Quitar el lugar ${i+1}">${IC('trash')}</button></div>`;}).join('')}</div>`:''}
    ${n&&falta?`<label for="dicLoc" style="margin-top:14px">¿De qué localidad ${l.filter(x=>!x.loc).length===1?'es':'son'}?</label><input type="text" id="dicLoc" value="${escapeHtml(loc)}" placeholder="Ej: Rosario" autocomplete="off">`:'<div style="height:14px"></div>'}
    <div class="cu-b">${n?`<button type="button" class="btn ba" id="dicOk" onclick="dicCargar()">Armar la ruta con ${n===1?'este lugar':'los '+n}</button>`:''}
    <button type="button" class="btn bd" onclick="dicSeguir()">${IC('mic')} Seguir dictando</button></div>
    ${n?'<button type="button" class="dic-otro" onclick="dicDeNuevo()">Borrar y empezar de nuevo</button>':''}</div>`;
}
function dicLeerCampos(){
  _dic.lugares.forEach((x,i)=>{const a=_dicEl('dicN'+i),b=_dicEl('dicD'+i);if(!a||!b) return;const n=a.value.trim(),d=b.value.trim();if(n!==x.nombre||d!==x.dir) x.duda=false;x.nombre=n;x.dir=d;});
  const l=_dicEl('dicLoc');if(l) _dic.loc=l.value.trim();
}
function dicQuitar(i){const c=document.querySelector('#dicDlg .dlgw'),y=c.scrollTop;dicLeerCampos();_dic.lugares.splice(i,1);dicRevisar();document.querySelector('#dicDlg .dlgw').scrollTop=y;}
function dicSeguir(){dicLeerCampos();dicGuardar();_dic.aviso='';const v=_RecVoz()&&!lsGet('sube:dicteclado');dicPintar(v?'voz':'teclado');if(v) dicEscuchar();else _dicEl('dicEscr').focus();}
function dicDeNuevo(){confirm2('¿Borrar lo que dictaste? Los puntos que ya tenías cargados no se tocan.',()=>{
  if(!_dic) return;_dic.lugares=[];_dic.texto='';_dic.loc='';dicGuardar();dicPintar(_RecVoz()&&!lsGet('sube:dicteclado')?'voz':'teclado');
});}
function dicCargar(){
  dicLeerCampos();
  const l=_dic.lugares.filter(x=>x.dir||x.nombre),vacia=l.findIndex(x=>!x.dir);
  if(vacia>=0||!l.length){dicRevisar();showToast(l.length?'A un lugar le falta la dirección':'No hay lugares para cargar',true);return;}
  if(l.some(x=>!x.loc)&&!_dic.loc){showToast('Escribí la localidad',true);_dicEl('dicLoc').focus();return;}
  const r=parsearFilasExcel([['Nombre','Dirección','Localidad'],...l.map(x=>[x.nombre,x.dir,x.loc||_dic.loc])]);
  dicGuardar();
  if(!cargarEnRuta(r,_dic.loc||l[0].loc)) return;
  _dic=null;lsDel(SK_DIC);_dicEl('dicDlg').classList.remove('show');
}
