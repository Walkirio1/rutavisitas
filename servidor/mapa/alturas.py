"""Arma alturas.json.gz (el número de cada cuadra de Rosario) con los datos abiertos de la Municipalidad.
Uso: python3 alturas.py ejes.csv alturas.json.gz      Fuente: datosabiertos.rosario.gob.ar, "Ejes de calles" (ODC-BY)."""
import csv,gzip,io,json,re,sys
csv.field_size_limit(10**8)
prim=lambda s:int((re.findall(r'\d+',s or '') or ['0'])[0])
o=[]
for r in csv.DictReader(io.StringIO(open(sys.argv[1],'rb').read().decode('utf-8-sig'))):
    n=prim(r['NUMERACION'])
    if not n:
        d=[x for x in (prim(r['ALTDESDER']),prim(r['ALTDESIZQ'])) if x]
        if not d: continue
        n=min(d)//100*100 or min(d)
    g=json.loads(r['GEOJSON'])['geometry']
    if n>=100000 or g['type']!='LineString': continue
    t=str(n)+r['LETRA'].strip()+(' bis' if r['BIS']=='1' else '')
    o.append({'type':'Feature','properties':{'n':t},'geometry':{'type':'LineString','coordinates':[[round(x,5),round(y,5)] for x,y in g['coordinates']]}})
if len(o)<15000: sys.exit(f'Solo {len(o)} cuadras: el archivo vino incompleto, no se cambia nada')
b=json.dumps({'type':'FeatureCollection','features':o},separators=(',',':')).encode()
open(sys.argv[2],'wb').write(gzip.compress(b,9)); print(len(o),'cuadras')
