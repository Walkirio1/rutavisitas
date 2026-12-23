// Leer listas de lugares de cualquier formato: Excel, CSV o texto pegado.
// Entiende hojas con títulos arriba, sin encabezado, con el código adelante o con solo la dirección, y muestra lo que entendió antes de cargar.
const _normCol=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[.:°º*()"]/g,' ').replace(/\s+/g,' ').trim();
const _val=v=>String(v==null?'':v).replace(/\s+/g,' ').trim();

// Qué dato hay en una columna, según su título
const COL_EXACTA={
  id:['id','codigo','cod','legajo','#','ubicacion id','ref','matricula'],
  nom:['ubicacion','lugar','institucion','escuela','club','comercio','comercios','local','cliente','clientes','entidad','establecimiento','descripcion','titulo','name','punto','punto de venta','empresa','negocio','sucursal','fantasia'],
  num:['altura','puerta','numeracion'],nro:['n','nro','no','num','numero'],
  loc:['localidad','ciudad','municipio','partido','city','poblacion','localidad y provincia'],
  tipo:['tipo','tipo centro','categoria','clase','nivel'],rubro:['rubro','actividad','subrubro','giro','ramo','especialidad'],
  obs:['observaciones','observacion','obs','notas','nota','comentarios','comentario','detalle','detalles','referencia','referencias','aclaracion']
};
function tipoCol(h){
  const n=_normCol(h);if(!n||n.length>45) return '';
  for(const k in COL_EXACTA) if(COL_EXACTA[k].includes(n)) return k;
  if(/^(codigo postal|cp|telefono|tel|celular|cel|whatsapp|contacto|horario|responsable|e ?mail|mail|correo|provincia|barrio|zona|distrito|piso|depto|dpto|departamento|entre calles|entre|cuit|dni|fecha|estado|vendedor|latitud|longitud|lat|lng|lon)\b/.test(n)) return 'extra';
  if(/\b(localidad|ciudad)\b/.test(n)) return 'loc';
  if(/^(id|cod|codigo)\b|\bid$|^(n|nro|no|num|numero) (de )?(cliente|comercio|punto|orden|local|cuenta|socio|legajo|pv|ps)\b/.test(n)) return 'id';
  if(/^(n|nro|no|num|numero) (de )?(calle|puerta|casa)\b/.test(n)) return 'num';
  if(/\b(direccion|direcciones|domicilio|domicilios|calle|address)\b/.test(n)||n==='dir') return 'dir';
  if(/^(nombre|razon social|apellido|denominacion|titular)\b|^nombre$/.test(n)) return 'nom';
  if(/^rubro\b/.test(n)) return 'rubro';if(/^tipo\b/.test(n)) return 'tipo';if(/^observ/.test(n)) return 'obs';
  return '';
}

// ¿Parece una dirección? 2 = seguro, 1 = puede ser, 0 = no
const RX_VIA=/^(av|avda|avenida|bv|bvd|blvd|bulevar|boulevard|calle|pasaje|pje|ruta|diagonal|diag|camino|autopista)\b/i;
function pareceDir(v){
  const s=_normCol(v);if(s.length<4||!/[a-z]{3}/.test(s)) return 0;
  if(RX_VIA.test(s)) return 2;
  if(/[a-z]{2,}.*\s\d{1,5}(\s*bis)?(\s|,|$)/.test(s)) return /^(kiosco|escuela|club|local|sucursal|almacen|farmacia|comercio|jardin|lote|linea)\s+(n|nro|no)?\s*\d+$/.test(s)?1:2;
  return /\b(esquina|esq|km)\b/.test(s)||/^[a-z .]{3,} y [a-z .]{3,}$/.test(s)?1:0;
}
// "Córdoba 1452, Rosario" → la localidad aparte; "piso 3", "local 4" y "esq. …" se quedan con la dirección
const RX_COMPLEMENTO=/^(piso|pb|p b|planta|dto|dpto|depto|departamento|local|loc|of|oficina|casa|lote|mz|manzana|torre|timbre|esq|esquina|entre|e\/|frente|fondo|km|bis|y|galeria|puesto|stand|barrio|b[°º]|\d)/i;
function separarDir(s){
  const pt=_val(s).split(/\s*[,;]\s*|\s+[–—-]\s+/).filter(Boolean);
  if(pt.length<2) return {nombre:'',dir:_val(s),loc:''};
  let i=pt.findIndex(x=>pareceDir(x)===2);
  if(i<0) return {nombre:'',dir:_val(s),loc:''};
  const nombre=pt.slice(0,i).join(', ');let dir=pt[i];i++;
  while(i<pt.length&&(RX_COMPLEMENTO.test(_normCol(pt[i]))||/\d/.test(pt[i])&&!/^\(?[a-z]?\d{4}/i.test(pt[i]))) dir+=', '+pt[i++];
  const loc=pt.slice(i).map(x=>x.replace(/^\(?[A-Z]?\d{4}[A-Z]{0,3}\)?\s*/,'')).filter(x=>x&&!/^argentina$/i.test(x)).join(', ');
  return /^[^\d]*$/.test(loc)?{nombre,dir,loc}:{nombre,dir:dir+', '+loc,loc:''};
}
const sinNumeracion=s=>_val(s).replace(/^\(?\d{1,3}\s*(?:[.)]|[-–]\s)\s*(?=\D)/,'').replace(/^[•*·–—-]+\s*/,'');

// filas crudas → lugares. "elegidas" fuerza columnas (las que la persona eligió a mano).
function parsearFilasExcel(aoa,elegidas){
  const vacio={nuevos:[],aoaConId:[],cols:{},titulos:[],idCol:0,adivinado:true};
  const raw=(aoa||[]).filter(r=>Array.isArray(r)&&r.some(c=>_val(c)!==''));
  if(!raw.length) return vacio;
  const ncols=Math.min(60,Math.max(...raw.map(r=>r.length)));
  // el encabezado puede venir después de un título o de renglones sueltos
  let iCab=-1,mejor=0;
  raw.slice(0,15).forEach((r,i)=>{
    const llenas=r.filter(c=>_val(c)!=='');
    if(llenas.some(c=>pareceDir(c)===2&&/\d/.test(c))) return;
    const t=r.map(tipoCol),n=new Set(t.filter(x=>x&&x!=='extra')).size;
    const sirve=n>=2||(n===1&&(t.includes('dir')||(i===0&&llenas.length<=2)));
    if(sirve&&n>mejor){mejor=n;iCab=i;}
  });
  const cab=iCab>=0?raw[iCab]:null,claveCab=cab?cab.map(_normCol).join('|'):'';
  const datos=raw.slice(iCab+1).filter(r=>!cab||r.map(_normCol).join('|')!==claveCab); // el encabezado se repite en cada hoja impresa
  if(!datos.length) return vacio;
  const muestra=datos.slice(0,200),nM=muestra.length;
  const llenas=c=>muestra.filter(r=>_val(r[c])!=='').length;
  const puntaje=c=>muestra.reduce((a,r)=>a+pareceDir(r[c]),0);
  const C={id:-1,nom:-1,dir:-1,num:-1,loc:-1,tipo:-1,rubro:-1,obs:-1},usada=new Set();
  const poner=(k,c)=>{if(c>=0&&C[k]<0&&!usada.has(c)){C[k]=c;usada.add(c);}};
  const libres=()=>Array.from({length:ncols},(_,c)=>c).filter(c=>!usada.has(c)&&llenas(c)>0);
  const tipos=cab?Array.from({length:ncols},(_,c)=>tipoCol(cab[c])):[];
  const extra=new Set(tipos.map((t,c)=>t==='extra'?c:-1).filter(c=>c>=0));
  if(cab){
    for(const k of ['id','dir','nom','num','loc','tipo','rubro','obs']) poner(k,tipos.indexOf(k));
    const nro=tipos.indexOf('nro');
    if(nro>=0){ // "N°" puede ser la altura o el número de renglón: depende de si la dirección ya trae altura
      const conAltura=C.dir>=0&&muestra.filter(r=>/\d\s*(bis)?$|\d+\D/i.test(_val(r[C.dir]).replace(/^\d+\s+de\s/i,''))).length>nM/2;
      if(C.num<0&&C.dir>=0&&!conAltura) poner('num',nro);else if(C.id<0) poner('id',nro);
    }
  }
  if(C.dir<0){
    const cand=libres().filter(c=>!extra.has(c)).map(c=>[puntaje(c),c]).sort((a,b)=>b[0]-a[0]||a[1]-b[1])[0];
    if(cand&&cand[0]>=nM*.5) poner('dir',cand[1]);
    else if(C.nom>=0&&puntaje(C.nom)>=nM*.5){C.dir=C.nom;C.nom=-1;usada.add(C.dir);} // la columna "Ubicación" era la dirección
  }
  const esNum=c=>muestra.every(r=>_val(r[c])===''||/^\d{1,5}$/.test(_val(r[c])));
  if(C.dir<0&&!cab) for(const c of libres()) if(!usada.has(c+1)&&!esNum(c)&&llenas(c+1)>nM*.5&&esNum(c+1)&&/[a-z]{3}/i.test(_val(muestra[0][c]))){poner('dir',c);poner('num',c+1);break;} // "Córdoba | 1452"
  if(!cab){
    const distintos=c=>new Set(muestra.map(r=>_normCol(r[c])).filter(Boolean)).size;
    if(C.dir<0){const l=libres();poner(l.length>1?'nom':'dir',l[0]);poner('dir',l[1]);}
    // código: valores cortos, todos distintos, con números y sin espacios
    const cId=libres().find(c=>c<C.dir&&llenas(c)===nM&&distintos(c)===nM&&muestra.every(r=>/^[\w./-]{1,14}$/.test(_val(r[c]))&&/\d/.test(_val(r[c]))));
    if(cId!==undefined) poner('id',cId);
    const sinNum=c=>muestra.every(r=>/^[^\d]{0,45}$/.test(_val(r[c])));
    if(nM>=3){const cl=libres().filter(c=>sinNum(c)&&distintos(c)<=Math.max(1,nM*.5)).pop();if(cl!==undefined&&(libres().length>1||C.nom>=0||distintos(cl)===1)) poner('loc',cl);}
    if(C.nom<0){const l=libres().filter(c=>muestra.some(r=>/[a-z]{2}/i.test(_val(r[c]))));if(l.length) poner('nom',l[0]);}
    if(C.loc<0){const l=libres().filter(c=>c>C.dir&&sinNum(c));if(l.length&&nM<3) poner('loc',l[0]);}
  }else if(C.nom<0){const l=libres().filter(c=>!extra.has(c)&&!tipos[c]&&muestra.some(r=>/[a-z]{2}/i.test(_val(r[c]))));if(l.length) poner('nom',l[0]);}
  if(elegidas) for(const k of Object.keys(elegidas)){const c=elegidas[k];for(const q in C) if(q!==k&&C[q]===c&&c>=0) C[q]=-1;C[k]=c;}
  if(C.dir<0) C.dir=C.nom>=0?C.nom:0;

  const otras=[];for(let c=0;c<ncols;c++) if(!Object.values(C).includes(c)&&llenas(c)) otras.push(c);
  const tit=c=>cab?_val(cab[c]):'',usados=new Set(),nuevos=[],filas=[],vistas=new Set();
  let auto=1;const autoId=()=>{while(usados.has('P'+auto)) auto++;return 'P'+auto;};
  for(const row of datos){
    const v=c=>c>=0?_val(row[c]):'';
    const piso=v(C.num),cruda=(sinNumeracion(v(C.dir))+(piso?' '+piso:'')).trim();
    const s=C.num>=0?{nombre:'',dir:cruda,loc:''}:separarDir(cruda);
    let nombre=C.nom===C.dir?'':v(C.nom);const localidad=v(C.loc)||s.loc,dir=C.loc>=0&&v(C.loc)&&s.loc&&_normCol(s.loc)!==_normCol(v(C.loc))&&!_normCol(s.loc).startsWith(_normCol(v(C.loc)))?cruda:s.dir;
    if(!nombre) nombre=s.nombre;
    if(!dir&&!nombre) continue;
    if(/^(sub)?total(es)?\b|^cantidad\b/.test(_normCol(nombre||dir))&&(!v(C.dir)||pareceDir(dir)===0)) continue;
    if(cab&&!v(C.dir)&&row.filter(c=>_val(c)!=='').length===1&&ncols>2) continue; // renglón suelto: "Firma:", "Página 2"
    if(!/[a-záéíóúñ]{2}/i.test(dir||nombre)) continue;
    const idFila=v(C.id),clave=[idFila,nombre,dir,localidad].map(_normCol).join('|');
    if(vistas.has(clave)) continue;vistas.add(clave);
    const id=idFila&&!usados.has(idFila)?idFila:autoId();usados.add(id);
    const obs=[v(C.obs),...otras.map(c=>v(c)&&(tit(c)?tit(c)+': '+v(c):v(c)))].filter(Boolean).join(' · ');
    nuevos.push({id,nombre:nombre||dir,dir:dir||nombre,localidad,tipo:v(C.tipo),rubro:v(C.rubro),obs,lat:null,lng:null,geoErr:null});
    const pad=Array.from({length:ncols},(_,c)=>row[c]??'');
    if(C.id>=0&&cab){pad[C.id]=id;filas.push(pad);}else filas.push([id,...pad]);
  }
  const nomCol={id:'Código',nom:'Ubicación',dir:'Dirección',num:'Altura',loc:'Localidad'};
  const titulos=Array.from({length:ncols},(_,c)=>tit(c)||nomCol[Object.keys(C).find(k=>C[k]===c)]||'Columna '+(c+1));
  return {nuevos,aoaConId:nuevos.length?[C.id>=0&&cab?titulos:['ID',...titulos],...filas]:[],cols:C,titulos,idCol:C.id>=0&&cab?C.id:0,adivinado:!cab||C.dir<0||!!elegidas,ncols};
}

// Abre el archivo: Excel de verdad, CSV o texto (con acentos de Windows o UTF-8)
function hojasDeArchivo(bytes){
  const zip=bytes[0]===0x50&&bytes[1]===0x4B,viejo=bytes[0]===0xD0&&bytes[1]===0xCF;
  let wb;
  if(zip||viejo) wb=XLSX.read(bytes,{type:'array'});
  else{
    if(bytes.subarray(0,4000).includes(0)&&!(bytes[0]===0xFF||bytes[0]===0xFE)) throw new Error('no es una lista');
    let t;
    if(bytes[0]===0xFF&&bytes[1]===0xFE) t=new TextDecoder('utf-16le').decode(bytes);
    else try{t=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch(e){t=new TextDecoder('windows-1252').decode(bytes);}
    t=t.replace(/^\ufeff/,'');
    if(!/^\s*<|^ID;P/i.test(t)) return [{nombre:'',aoa:filasDeTexto(t)}];
    wb=XLSX.read(t,{type:'string'});
  }
  return wb.SheetNames.filter((n,i)=>!((wb.Workbook&&wb.Workbook.Sheets&&wb.Workbook.Sheets[i]||{}).Hidden)).map(n=>({nombre:n,aoa:XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:'',blankrows:false})}));
}
// Texto → filas. El separador es el que aparece en casi todos los renglones; con comas solo si arma columnas parejas
function filasDeTexto(t){
  const lin=t.split(/\r\n|\r|\n/).filter(l=>l.trim());if(!lin.length) return [];
  const partir=(l,sep)=>{const o=[];let a='',q=false;for(let i=0;i<l.length;i++){const c=l[i];if(c==='"'&&(q||a.trim()==='')){if(q&&l[i+1]==='"'){a+='"';i++;}else q=!q;}else if(c===sep&&!q){o.push(a);a='';}else a+=c;}o.push(a);return o.map(x=>x.trim());};
  for(const sep of ['\t',';','|']) if(lin.filter(l=>l.includes(sep)).length>=lin.length*.6) return lin.map(l=>partir(l,sep));
  const n=lin.map(l=>partir(l,',').length),max=Math.max(...n),pareja=lin.length>1&&max>1&&n.every(x=>x===n[0]);
  if(pareja&&(partir(lin[0],',').filter(tipoCol).length>=2||max>=3)) return lin.map(l=>partir(l,','));
  return lin.map(l=>/[\t;|]/.test(l)?l.split(/\s*[\t;|]\s*/):[l]);
}

// ── Cargar desde un archivo
let _imp=null;
function importXL(input){
  const file=input.files[0];input.value='';if(!file) return;
  if(file.size>15e6){showToast('El archivo es muy grande. Dejá solo la hoja con los lugares',true);return;}
  const reader=new FileReader();
  reader.onerror=()=>showToast('No se pudo abrir el archivo',true);
  reader.onload=e=>{
    try{
      const hojas=hojasDeArchivo(new Uint8Array(e.target.result)).map(h=>({...h,r:parsearFilasExcel(h.aoa)})).map(h=>({...h,dirs:h.r.nuevos.filter(n=>pareceDir(n.dir)).length}));
      const buenas=hojas.filter(h=>h.dirs>0),lista=buenas.length?buenas:hojas.filter(h=>h.r.nuevos.length);
      if(!lista.length||(!buenas.length&&lista.every(h=>h.r.adivinado&&h.r.ncols<2))){showToast('No encontré direcciones en ese archivo',true);return;}
      abrirCarga({nombre:file.name,hojas:lista,i:lista.reduce((m,h,i)=>h.dirs>lista[m].dirs?i:m,0)});
    }catch(err){console.warn('lista:',err);showToast('No pude leer ese archivo. Tiene que ser Excel o CSV',true);}
  };
  reader.readAsArrayBuffer(file);
}
function abrirCarga(imp){
  _imp={...imp,elegidas:null,r:imp.hojas[imp.i].r};
  const r=_imp.r,falta=r.nuevos.some(n=>!n.localidad);
  if((!puntos.length||esEjemplo())&&!falta&&!r.adivinado&&_imp.hojas.length===1){aplicarCarga('sumar');return;} // está todo claro: se carga directo
  pintarCarga();document.getElementById('impDlg').classList.add('show');
}
function cerrarCarga(){const d=document.getElementById('impDlg');if(d) d.classList.remove('show');_imp=null;}
function pintarCarga(abierto){
  let d=document.getElementById('impDlg');
  if(!d){d=document.createElement('div');d.id='impDlg';d.className='dlg alto';document.body.appendChild(d);}
  const r=_imp.r,n=r.nuevos.length,falta=r.nuevos.filter(x=>!x.localidad).length,sinAlt=r.nuevos.filter(x=>!pareceDir(x.dir)).length;
  const locAnt=(document.getElementById('impLoc')||{}).value,sug=locAnt!==undefined?locAnt:localidadSugerida();
  const op=(k)=>`<option value="-1">No está</option>`+r.titulos.map((t,c)=>`<option value="${c}"${r.cols[k]===c?' selected':''}>${escapeHtml(t)}</option>`).join('');
  const hay=puntos.length&&!(typeof esEjemplo==='function'&&esEjemplo());
  d.innerHTML=`<div class="dlgw cu" role="dialog" aria-label="Cargar lista">
    <div class="cu-h"><b>${n===1?'Encontré 1 lugar':'Encontré '+n+' lugares'}</b><button type="button" class="pf-x" onclick="cerrarCarga()" aria-label="Cerrar">${IC('close')}</button></div>
    <p class="im-a">${escapeHtml(_imp.nombre)}</p>
    ${_imp.hojas.length>1?`<label for="impHoja">Hoja</label><select id="impHoja" onchange="cargaHoja(+this.value)">${_imp.hojas.map((h,i)=>`<option value="${i}"${i===_imp.i?' selected':''}>${escapeHtml(h.nombre)} (${h.r.nuevos.length})</option>`).join('')}</select>`:''}
    <div class="im-l">${r.nuevos.slice(0,3).map(x=>`<div><b>${escapeHtml(x.nombre)}</b><small>${escapeHtml((x.nombre!==x.dir?x.dir:'')+(x.localidad?(x.nombre!==x.dir?' · ':'')+x.localidad:''))}</small></div>`).join('')}${n>3?`<em>y ${n-3} más</em>`:''}</div>
    ${sinAlt?`<div class="av-nota ambar">${sinAlt===1?'1 no parece una dirección':sinAlt+' no parecen direcciones'}. Si están mal, elegí las columnas acá abajo.</div>`:''}
    ${r.ncols>1?`<details class="im-c"${abierto||sinAlt>n/2?' open':''}><summary>¿Algo quedó en el lugar equivocado?</summary>
      ${[['dir','Dirección'],['num','Altura (si está aparte)'],['nom','Nombre'],['loc','Localidad'],['id','Código']].map(([k,t])=>`<label for="im_${k}">${t}</label><select id="im_${k}" onchange="cargaColumna('${k}',+this.value)">${op(k)}</select>`).join('')}</details>`:''}
    ${falta?`<label for="impLoc">¿De qué localidad ${falta===1?'es':'son'}?</label><input type="text" id="impLoc" value="${escapeHtml(sug)}" placeholder="Ej: Rosario" autocomplete="off"><p class="cu-ay im-ay">${falta===n?'La lista no lo dice, y hace falta para ubicarlos en el mapa.':falta+' no tienen localidad.'}</p>`:''}
    <div class="cu-b">${hay?`<button type="button" class="btn ba" id="impOk" onclick="aplicarCarga('reemplazar')">Empezar una lista nueva</button><button type="button" class="btn bd" onclick="aplicarCarga('sumar')">Sumar a ${puntos.length===1?'la que tengo':'los '+puntos.length+' que tengo'}</button>`:`<button type="button" class="btn ba" id="impOk" onclick="aplicarCarga('sumar')">Cargar ${n===1?'el lugar':'los '+n+' lugares'}</button>`}</div>
  </div>`;
}
function localidadSugerida(){
  const n={};puntos.forEach(p=>{const l=(p.localidad||'').trim();if(l)n[l]=(n[l]||0)+1;});
  const top=Object.entries(n).sort((a,b)=>b[1]-a[1])[0];
  return (top&&top[0])||lsGet('sube:ultloc')||'';
}
function cargaHoja(i){_imp.i=i;_imp.elegidas=null;_imp.r=_imp.hojas[i].r;pintarCarga();}
function cargaColumna(k,c){
  _imp.elegidas={..._imp.elegidas,[k]:c};
  const r=parsearFilasExcel(_imp.hojas[_imp.i].aoa,_imp.elegidas);
  if(!r.nuevos.length){showToast('Con esa columna no queda ningún lugar',true);delete _imp.elegidas[k];}else _imp.r=r;
  pintarCarga(true);
}
// Junta los lugares leídos con los que ya había. Lo que ya estaba conserva su código (y con él sus visitas).
function sumarLugares(r,modo,max=Infinity){
  const prev=puntos.slice(),k=x=>_normCol(x.nombre)+'|'+_normCol(x.dir),kd=p=>_normCol(p.dir)+'|'+_normCol(p.localidad);
  const porClave=new Map(prev.map(p=>[k(p)+'|'+_normCol(p.localidad),p])),porDir=new Map(prev.map(p=>[kd(p),p])),porId=new Map(prev.map(p=>[String(p.id),p]));
  const ocupados=new Set([...porId.keys(),...r.nuevos.map(n=>n.id)]);let aut=1,rep=0;
  let lista=r.nuevos.map((n,i)=>{
    let ya=porClave.get(k(n)+'|'+_normCol(n.localidad));const mismo=porId.get(n.id);let id=n.id;
    if(!ya&&mismo&&(_normCol(mismo.dir)===_normCol(n.dir)||(_normCol(mismo.nombre)===_normCol(n.nombre)&&n.nombre!==n.dir))) ya=mismo;
    if(modo==='sumar'){
      if(ya){id=ya.id;rep++;}
      else if(mismo){while(ocupados.has('P'+aut)) aut++;id='P'+aut;ocupados.add(id);} // mismo código, otro lugar
    }
    if(id!==n.id&&r.aoaConId[i+1]) r.aoaConId[i+1][r.idCol]=id;
    const geo=porDir.get(kd(n));
    return geo&&geo.lat&&geo.lng?{...n,id,lat:geo.lat,lng:geo.lng,geoUsada:geo.geoUsada||null,...(geo.geoV?{geoV:geo.geoV}:{})}:{...n,id};
  });
  if(modo==='reemplazar') reiniciarEstadoLocal({conservarExcel:true});
  else if(!prev.length&&Object.keys(visits).length) limpiarVisitasHuerfanas(); // visitas viejas de una lista que ya no está
  const suma=new Map(lista.map(n=>[n.id,n]));
  const todas=modo==='reemplazar'?lista:[...prev.map(p=>{const x=suma.get(p.id);if(!x) return p;suma.delete(p.id);return {...p,...x,tipo:x.tipo||p.tipo,rubro:x.rubro||p.rubro,obs:x.obs||p.obs,...(x.lat?{}:{lat:null,lng:null})};}),...suma.values()];
  const corto=todas.length>max;
  puntos=corto?todas.slice(0,max):todas;
  return {lista,rep,corto,antes:modo==='reemplazar'?0:prev.length};
}
function aplicarCarga(modo){
  const {r,nombre}=_imp,campo=document.getElementById('impLoc'),falta=r.nuevos.some(n=>!n.localidad);
  if(falta&&campo){
    const loc=campo.value.trim();if(!loc){showToast('Escribí la localidad',true);campo.focus();return;}
    lsSet('sube:ultloc',loc);r.nuevos.forEach(n=>{if(!n.localidad) n.localidad=loc;});
  }
  cerrarCarga();
  quitarEjemplo(true); // lo de verdad reemplaza al ejemplo
  const exAntes=lsGet('sube:excel'),max=topePuntosGratis(),{rep,corto,antes}=sumarLugares(r,modo,max);
  // el Excel que se exporta al final conserva todas las columnas del original
  const corr=r.cols.id>=0&&r.idCol===r.cols.id&&r.aoaConId[0][0]!=='ID'?0:(r.aoaConId[0].length-r.titulos.length),cols={};
  for(const q in r.cols) cols[q]=r.cols[q]>=0?r.cols[q]+corr:-1;cols.id=r.idCol;
  let aoa=r.aoaConId;
  if(modo==='sumar'&&exAntes&&Array.isArray(exAntes.aoa)&&JSON.stringify(exAntes.aoa[0])===JSON.stringify(aoa[0])){
    const ids=new Set(aoa.slice(1).map(f=>String(f[r.idCol])));aoa=[aoa[0],...exAntes.aoa.slice(1).filter(f=>!ids.has(String(f[r.idCol]))),...aoa.slice(1)];
  }
  lsSet('sube:excel',{name:nombre,aoa,cols,ts:Date.now()});
  lsSet(SK.puntos,puntos);
  agregarAbrir(false);renderP();renderV();updStats();
  if(typeof renderMapa==='function'&&mapa) renderMapa(true);
  const nv=puntos.length-antes;
  showToast((antes?(nv?(nv===1?'Se sumó 1 lugar':'Se sumaron '+nv+' lugares'):'No había lugares nuevos')+(rep?' · '+rep+' ya '+(rep===1?'estaba':'estaban'):''):puntos.length+(puntos.length===1?' lugar cargado':' lugares cargados'))+' ✓'+(corto?' · el plan Gratis llega hasta '+max:''));
  if(corto&&typeof abrirModalPlan==='function') setTimeout(()=>abrirModalPlan('puntos'),350);
  setTimeout(()=>geocodificarTodos(true),400);
  triggerAutosave();
}
