// Compara lo que sirve mapa.js con la herramienta oficial:  node test_mapa.js mapa.pmtiles pmtiles(.exe)
const {Mapa}=require('./mapa.js'),{execFileSync}=require('child_process'),zlib=require('zlib'),assert=require('assert');
(async()=>{
  const [,,f,exe]=process.argv,m=new Mapa(f);let ok=0,vacios=0;
  const xy=(la,lo,z)=>{const n=2**z,r=la*Math.PI/180;return [Math.floor((lo+180)/360*n),Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*n)];};
  const [o,s,e,n]=m.zona;
  for(let i=0;i<36;i++){
    const z=i%16,[x,y]=xy(s+(n-s)*((i*7%36)+.5)/36,o+(e-o)*((i*11%36)+.5)/36,z),a=await m.cuadro(z,x,y);
    let b=null;try{b=execFileSync(exe,['tile',f,z,x,y],{maxBuffer:1e8,stdio:['ignore','pipe','ignore']});}catch(err){}
    if(!a||!b||!b.length){assert(!a&&(!b||!b.length),`distinto en ${z}/${x}/${y}`);vacios++;continue;}
    const d=v=>v[0]===31&&v[1]===139?zlib.gunzipSync(v):v;assert(d(a).equals(d(b)),`distinto en ${z}/${x}/${y}`);ok++;
  }
  const t=performance.now();for(let i=0;i<500;i++){const [x,y]=xy(-32.95+i%20/500,-60.66+i%25/500,15);await m.cuadro(15,x,y);}
  console.log('OK mapa:',ok,'cuadros iguales a los de la herramienta oficial,',vacios,'vacíos ·',((performance.now()-t)/500).toFixed(2),'ms por cuadro');
})().catch(e=>{console.error('MAL',e.message);process.exit(1);});
