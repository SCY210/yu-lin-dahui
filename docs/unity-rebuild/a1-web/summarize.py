import csv,json,sys,statistics
from pathlib import Path
src=Path(sys.argv[1] if len(sys.argv)>1 else 'a1-web-dec18/results')
groups={}
for f in sorted(src.rglob('raw-*.json')):
    r=json.loads(f.read_text())['row']
    groups.setdefault((r['profile'],r['variant']),[]).append(r)
keys=('activeFps','frameP50','frameP95','frameP99','rafP50','rafP95','submitP95','triangles','calls','tailInterval','coldReady','coldFirst','warmReady','warmFirst','coldBytes','coldPayloadBytes','warmBytes','coldResources','warmResources')
out=[]
for (p,k),rs in sorted(groups.items()):
    one={'profile':p,'fpsGoal':int(k.split('-')[0]),'quality':'lite' if k.endswith('1') else 'standard','n':len(rs),'renderer':rs[0]['renderer'],'canvas':'x'.join(map(str,rs[0]['canvas']))}
    for key in keys:
        v=[r[key] for r in rs if r[key] is not None]
        one[key]=round(statistics.median(v),3) if v else None
    one['model_payload']=round(statistics.median(r['model']['compressed'] for r in rs))
    one['triangles_per_second_est']=round(statistics.median(r['triangles']*r['activeFps'] for r in rs))
    out.append(one)
assert out,'no results'
with (src/'median.csv').open('w',newline='',encoding='utf-8-sig') as file:
    w=csv.DictWriter(file,list(out[0]));w.writeheader();w.writerows(out)
for x in out:print(json.dumps(x,ensure_ascii=False))
