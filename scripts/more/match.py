import json,re,glob,unicodedata,math,collections
city=json.load(open('.cache/open/city.json')); osm=json.load(open('.cache/open/osm.json')); cur=[p for p in json.load(open('data/curated.json'))['places'] if p.get('researched')]
LOC=set('tribeca uws ues chelsea flatiron nomad gramercy harlem midtown downtown fidi noho soho nolita nyc ny manhattan uptown village west east'.split())
STOP=set('the restaurant restaurants and cafe bar grill nyc ny inc llc corp of new york kitchen house bakery pizza pizzeria coffee co company at bistro a'.split())
def toks(s):
    s=unicodedata.normalize('NFD',s.replace('’',"'")).encode('ascii','ignore').decode().lower().replace('&',' and ').replace("'",'').replace('.','')
    return re.sub(r'[^a-z0-9 ]',' ',s).split()
def joined(t): return ''.join(t)
def score(a,b):
    """how surely two names are one place, 0..3"""
    A,B=toks(a),toks(b)
    if not A or not B: return 0
    ja,jb=joined(A),joined(B)
    if ja==jb: return 3
    sa=[t for t in A if t not in STOP]; sb=[t for t in B if t not in STOP]
    if sa and sa==sb: return 2.8
    la=[t for t in sa if t not in LOC] or sa; lb=[t for t in sb if t not in LOC] or sb
    if la and lb and joined(la)==joined(lb): return 2.5
    if len(la)>=2 and set(la)<=set(lb): return 2
    if len(lb)>=2 and set(lb)<=set(la): return 1.8
    if len(la)==1 and len(la[0])>=6 and lb and lb[0]==la[0] and len(lb)<=2: return 1.2
    return 0
def dist(a,b): return math.hypot((a[0]-b[0])*111000,(a[1]-b[1])*84300)
for c in city: c['p']=(float(c.get('lat') or 0),float(c.get('lng') or 0))
for o in osm: o['p']=(o.get('lat') or o['center']['lat'],o.get('lon') or o['center']['lon'])
byzip=collections.defaultdict(list)
for c in city: byzip[c.get('zip')].append(c)
zipmid={z:(sorted(x['p'][0] for x in L if x['p'][0])[len([x for x in L if x['p'][0]])//2],sorted(x['p'][1] for x in L if x['p'][0])[len([x for x in L if x['p'][0]])//2]) for z,L in byzip.items() if any(x['p'][0] for x in L)}
def zipof(p): return min(zipmid,key=lambda z:dist(zipmid[z],p))
rows=[];
for f in sorted(glob.glob('scripts/more/[0-9]*.txt')):
    for l in open(f):
        l=l.rstrip('\n')
        if l.startswith('## '):
            m=re.match(r'## (.+?)((?: \d{5})+)$',l); hood,zips=m[1],m[2].split(); continue
        if not l.strip(): continue
        x=l.split('|'); assert len(x)==6,(f,l); rows.append(dict(name=x[0],group=x[1],price=int(x[2]),cuisine=x[3].split(','),line=x[4],dishes=[d.strip() for d in x[5].split(',') if d.strip()],hood=hood,zips=zips))
used={}; out=[]; lost=[]
curpts=[(p['name'],(p['lat'],p['lng'])) for p in cur]
for r in rows:
    zc=[c for z in r['zips'] for c in byzip.get(z,[])]
    cs=sorted(((score(r['name'],c['dba']),c) for c in zc),key=lambda x:(-x[0],int(x[1]['camis'])))
    s,c=cs[0] if cs else (0,None)
    if s<1.2: c=None
    mids=[zipmid[z] for z in r['zips'] if z in zipmid]
    if c and c['p'][0]: near=[o for o in osm if dist(o['p'],c['p'])<130]
    else: near=[o for o in osm if any(dist(o['p'],m)<900 for m in mids)]
    os_=sorted(((score(r['name'],o['tags']['name']),o) for o in near),key=lambda x:-x[0]); so,o=os_[0] if os_ else (0,None)
    if so<(1.2 if c else 2): o=None
    if not c and not o: lost.append(r['name']+' ('+r['hood']+')'); continue
    key=c['camis'] if c else f"{o['type']}/{o['id']}"
    p=c['p'] if c and c['p'][0] else o['p'] if o else None
    if not p: lost.append(r['name']+' no spot'); continue
    if key in used: continue
    if any(score(r['name'],n)>=1.8 and dist(p,q)<200 for n,q in curpts): continue
    used[key]=1; out.append({**r,'match':max(s if c else 0,so if not c else 0),'city':c,'osm':o and {'id':f"{o['type']}/{o['id']}",'tags':o['tags'],'p':o['p']},'p':p})
json.dump(out,open('.cache/open/matched.json','w'),ensure_ascii=False)
print(len(rows),'→',len(out),'lost',len(lost)); print('city',sum(bool(x['city']) for x in out),'osm too',sum(bool(x['city'] and x['osm']) for x in out),'osm only',sum(not x['city'] for x in out))
print('web',sum(bool(x['osm'] and (x['osm']['tags'].get('website') or x['osm']['tags'].get('contact:website'))) for x in out),'hours',sum(bool(x['osm'] and x['osm']['tags'].get('opening_hours')) for x in out))
print('\nWEAK:','; '.join(f"{x['name']}~{x['city']['dba']}" for x in out if x['city'] and x['match']<2.5))
print('\nOSM ONLY:','; '.join(f"{x['name']}~{x['osm']['tags']['name']}" for x in out if not x['city']))
print('\nOLD:','; '.join(f"{x['name']} {x['city']['last'][:7]}" for x in out if x['city'] and '2000'<x['city']['last']<'2025-03'))
print('\nLOST:',', '.join(lost))
