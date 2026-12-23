// Mapa propio: sirve los cuadros de un archivo .pmtiles (OpenStreetMap) y la numeración de las cuadras. Sin dependencias.
const fs=require('fs'),path=require('path'),zlib=require('zlib'),{promisify}=require('util');
const leer=promisify(fs.read),abrir=zlib.gunzipSync;
const entero=(b,o)=>Number(b.readBigUInt64LE(o));
function directorio(b){
  let p=0;const v=()=>{let r=0,m=1,c;do{c=b[p++];r+=(c&127)*m;m*=128;}while(c&128);return r;};
  const n=v(),ids=new Float64Array(n),run=new Uint32Array(n),len=new Uint32Array(n),off=new Float64Array(n);
  let id=0;for(let i=0;i<n;i++) ids[i]=id+=v();
  for(let i=0;i<n;i++) run[i]=v();
  for(let i=0;i<n;i++) len[i]=v();
  for(let i=0;i<n;i++){const o=v();off[i]=o===0&&i?off[i-1]+len[i-1]:o-1;}
  return {ids,run,len,off};
}
// orden de los cuadros dentro del archivo (curva de Hilbert)
function numeroDeCuadro(z,x,y){
  let acc=0,d=0,tx=x,ty=y;for(let i=0;i<z;i++) acc+=4**i;
  for(let s=2**(z-1);s>=1;s/=2){
    const rx=Math.floor(tx/s)%2,ry=Math.floor(ty/s)%2;d+=s*s*((3*rx)^ry);
    tx%=s;ty%=s;if(ry===0){if(rx===1){tx=s-1-tx;ty=s-1-ty;}[tx,ty]=[ty,tx];}
  }
  return acc+d;
}
class Mapa{
  constructor(f){
    this.fd=fs.openSync(f,'r');const h=Buffer.alloc(127);fs.readSync(this.fd,h,0,127,0);
    if(h.toString('latin1',0,7)!=='PMTiles'||h[7]!==3||h[97]!==2||h[98]!==2) throw new Error('El archivo del mapa no es válido');
    this.raiz=[entero(h,8),entero(h,16)];this.hojas=entero(h,40);this.datos=entero(h,56);this.max=h[101];this.cache=new Map();
    this.zona=[102,106,110,114].map(o=>h.readInt32LE(o)/1e7);
  }
  async trozo(o,n){const b=Buffer.alloc(n),r=await leer(this.fd,b,0,n,o);if(r.bytesRead!==n) throw new Error('El archivo del mapa está cortado');return b;}
  async dir(o,n){
    let d=this.cache.get(o);if(d){this.cache.delete(o);this.cache.set(o,d);return d;}
    d=directorio(abrir(await this.trozo(o,n)));this.cache.set(o,d);
    if(this.cache.size>200) this.cache.delete(this.cache.keys().next().value);
    return d;
  }
  async cuadro(z,x,y){ // los bytes ya comprimidos, o null si ahí no hay nada
    const id=numeroDeCuadro(z,x,y);let [o,n]=this.raiz;
    for(let i=0;i<4;i++){
      const d=await this.dir(o,n);let a=0,b=d.ids.length-1;
      while(a<=b){const m=(a+b)>>1;if(d.ids[m]<=id) a=m+1;else b=m-1;}
      if(b<0) return null;
      if(d.run[b]>0) return id-d.ids[b]<d.run[b]?this.trozo(this.datos+d.off[b],d.len[b]):null;
      o=this.hojas+d.off[b];n=d.len[b];
    }
    return null;
  }
}
// carpeta: mapa.pmtiles, alturas.json.gz y version.txt. Si se cambia el archivo por uno más nuevo, se toma solo.
function servirMapa(carpeta){
  let m=null,marca='',vista=0;
  const actual=()=>{
    if(Date.now()-vista<30000) return m;
    vista=Date.now();const f=path.join(carpeta,'mapa.pmtiles');
    try{const s=fs.statSync(f),k=s.mtimeMs+'-'+s.size;if(k!==marca){const n=new Mapa(f),v=m;m=n;marca=k;if(v) setTimeout(()=>fs.close(v.fd,()=>{}),60000);}}
    catch(e){if(!m) return null;}
    return m;
  };
  return async(ruta,res)=>{
    const cab={'Access-Control-Allow-Origin':'*'},no=(c,t)=>{res.writeHead(c,{...cab,'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});res.end(t);};
    const mp=actual();if(!mp) return no(503,'El mapa no está cargado');
    if(ruta==='/mapa/info.json'){
      let version='';try{version=fs.readFileSync(path.join(carpeta,'version.txt'),'utf8').trim().slice(0,40);}catch(e){}
      res.writeHead(200,{...cab,'Content-Type':'application/json','Cache-Control':'no-cache'});
      return res.end(JSON.stringify({ok:true,version,max:mp.max,zona:mp.zona,alturas:fs.existsSync(path.join(carpeta,'alturas.json.gz'))}));
    }
    if(ruta==='/mapa/alturas.json'){
      const f=path.join(carpeta,'alturas.json.gz');if(!fs.existsSync(f)) return no(404,'No existe');
      res.writeHead(200,{...cab,'Content-Type':'application/json','Content-Encoding':'gzip','Cache-Control':'public, max-age=604800'});return res.end(fs.readFileSync(f));
    }
    const q=/^\/mapa\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})\.mvt$/.exec(ruta);if(!q) return no(404,'No existe');
    const [z,x,y]=q.slice(1).map(Number);if(z>mp.max||x>=2**z||y>=2**z) return no(404,'No existe');
    const b=await mp.cuadro(z,x,y);
    const c={...cab,'Content-Type':'application/vnd.mapbox-vector-tile','Cache-Control':'public, max-age=604800'};
    if(!b){res.writeHead(200,{...c,'Content-Length':0});return res.end();} // campo o agua sin nada: cuadro vacío
    res.writeHead(200,{...c,'Content-Encoding':'gzip','Content-Length':b.length});res.end(b);
  };
}
module.exports={servirMapa,Mapa};
