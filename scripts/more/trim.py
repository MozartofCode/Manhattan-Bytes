import json,re,math,collections
out=json.load(open('.cache/open/matched.json')); city=json.load(open('.cache/open/city.json')); cur=[p for p in json.load(open('data/curated.json'))['places'] if p.get('researched')]
def dist(a,b): return math.hypot((a[0]-b[0])*111000,(a[1]-b[1])*84300)
WRONG='''Vegetarian Dim Sum House|Great Jones Cafe|12 Chairs Cafe|Cipriani Wall Street|Chelsea Market|Union Square Cafe|Ambassador Grill|Sarabeth's Central Park South|Café Boulud Midtown|Hudson Yards Grill|John's of Times Square|Sushi by Bou|Santiago's Beer Garden|Camaradas El Barrio|Sasabune|Los Tacos|Massawa|Mamoun's Falafel MacDougal|Afghan Kebab House|Dig|Love Korean BBQ|Saravanaa Bhavan UWS'''.split('|')
BY={ # map-only names the city lists at the same spot
"Clinton St. Baking Company":"CLINTON STREET BAKING COMPANY","Kossar's Bagels & Bialys":"KOSSAR'S","Yonah Shimmel Knish Bakery":"YONAH SHIMMEL'S KNISH BAKERY","Banh Mi Saigon":"BANH MI SAIGON BAKERY","Nakaji":"NAKAJI","Golden Steamer":"GOLDEN STEAMER","Madame Vo":"MADAME VO'S","Proletariat":"PROLETARIAT / THIRD KINGDOM","Niagara":"NIAGARA / LOVERS OF TODAY / 96 TEARS/ THE CABIN","Kisa":"KISA","C as in Charlie":"C AS IN CHARLIE","Remedy Diner":"REMEDY DINER","The Wren":"THE WREN","Rezdôra Village":"REZDORA","Suprema Provisions":"SUPREMA","Cotenna":"COTENNA","Shukette":"SHUKETTE","King":"KING","Ruby's Cafe":"LITTLE RUBY'S","Ferrara Bakery":"FERRARA'S","Di Palo's":"C. DI PALO","Two Boots":"TWO BOOTS WEST VILLAGE","Ping's Seafood":"PING'S","Petrarca Cucina e Vino":"PETRARCA","Marc Forgione":"FORGIONE","Route 66 Smokehouse":"ROUTE 66 AMERICAN BBQ","O'Hara's Restaurant and Pub":"O'HARA'S","Cookshop":"10TH AVENUE COOKSHOP","Coppelia":"COPPELIA CUBAN LUNCHEONETTE","Beyond Sushi":"BEYOND SUSHI","Le Bain":"LE BAIN / BOOM / THE ROOFTOP","Pastis":"PASTIS","Catch NYC":"CATCH","ABCV":"ABC COCINA / ABC V","Atoboy":"ATOBOY","Hao Noodle":"HAO NOODLE","Milk Bar":"MILK BAR","Ess-a-Bagel":"ESS-A-BAGEL","Dhaba":"DHABA INDIAN CUISINE","Saravanaa Bhavan":"SARAVANA BHAVAN","Posto":"POSTO THIN CRUST PIZZA","Joe Junior":"JOE JR.","Noreetuh":"NOREETUH","Oscar Wilde":"OSCAR WILDE'S","Nonono":"YAKITORI NO NO NO","Dear Irving on Hudson Nomad":"FARM TO BURGER / DEAR IRVING ON HUDSON","The Grill":"THE GRILL / THE POOL","Best Bagel & Coffee":"BEST BAGELS","Trattoria dell'Arte":"TRATTORIA DELL'ARTE","The Blue Bar":"BLUE BAR LOBBY (ALGONQUIN HOTEL)","Pera":"PERA MEDITERRANEAN BRASSERIE","Chalong Southern Thai":"CHALONG","Skylight Diner":"SKYLIGHT DINER","Gari Columbus":"SUSHI OF GARI","Osteria Cotta":"COTTA","Cafe Sabarsky":"CAFE SABARSKY / NEUE GALERIE","Cafe Carlyle":"DOWLING'S / BEMELMANS BAR / CAFE CARLYLE / THE GALLERY","Sable's Smoked Fish":"SABLE'S","Amali":"AMALI / SOPRA","Kobrick Coffee":"COFFEE + COCKTAILS"}
# food shops the state, not the city, inspects (or that the city files under a landlord): own live site must give the address
SITE='''Economy Candy|Il Laboratorio del Gelato|Murray's Cheese Bar|Faicco's Italian Specialties|Breads Bakery|Eileen's Special Cheesecake|MarieBelle|Katagiri|Minamoto Kitchoan|La Maison du Chocolat|Butterfield Market|Orwashers UES|Murray's Sturgeon Shop|Silver Moon Bakery|Make My Cake|Masa|Tavern on the Green|Pikine|Teranga|Abyssinia|ROKC|The Grange|Harlem Pizza Co|Hamilton's Bakery|Le District|Carne Mare|Battery Gardens|Overstory|Patent Pending|Kee's Chocolates|Pastrami Queen UES|Bar 54|Épicerie Boulud|Moti Mahal Delux|Lee Lee's Baked Goods|Alice's Tea Cup|Lupa|Big Gay Ice Cream|Minton's Playhouse|Grandaisy Bakery|Billy's Bakery|Aretsky's Patroon|67 Orange Street|NY Dosas|Jimmy at the James|Gazala's|Taim|RH Rooftop'''.split('|')
NAME={} # clean display names
keep=[]; drop=collections.Counter()
EXIST={re.sub(r'[^a-z0-9]','',p['name'].lower()) for p in cur}
LOC=r" (Tribeca|UWS|UES|Chelsea|Flatiron|NoMad|Nomad|Gramercy|Harlem|Midtown|Downtown|FiDi|Uptown|Village|West|East|Madison|Amsterdam|Columbus|Ninth|Kitchen|Union Square|46|II|HK|Bar 54)$"
brand=collections.Counter()
for x in out:
    n=x['name']
    if n in WRONG: drop['wrong pairing']+=1; continue
    if not x['city']:
        if n in BY:
            c=min((c for c in city if c['dba'].strip().upper()==BY[n].upper() and c.get('lat') and c['last']>'2024-06'),key=lambda c:dist(x['p'],(float(c['lat']),float(c['lng']))),default=None)
            if c and dist(x['p'],(float(c['lat']),float(c['lng'])))<130: x['city']=c
            else: drop['not at spot']+=1; print('no city row',n); continue
        elif n in SITE: x['needSite']=True
        else: drop['map only, someone else there']+=1; continue
    if x['city'] and x['city']['last']<'2024-06' and not x['city']['last'].startswith('1900'): drop['not seen lately']+=1; print('stale',n); continue
    b=n
    for _ in range(2): b=re.sub(LOC,'',b)
    k=re.sub(r'[^a-z0-9]','',b.lower())
    if k in EXIST or any(len(e)>5 and (k==e or k.startswith(e) and len(b)!=len(k)) for e in EXIST): drop['brand already on the map']+=1; print('have',n); continue
    if brand[k]: drop['second branch']+=1; print('branch',n); continue
    brand[k]+=1; x['brand']=b; keep.append(x)
json.dump(keep,open('.cache/open/kept.json','w'),ensure_ascii=False)
print(len(keep),drop)
import itertools
print('\nNAMES shortened:',', '.join(f"{x['name']}→{x['brand']}" for x in keep if x['name']!=x['brand']))
print('\nSHORT LINES:',', '.join(f"{x['name']}[{x['city'] and x['city'].get('cuisine')}]" for x in keep if len(x['line'].split())<3))
print('\nNAME+CUISINE:'); 
G={'i':'Italian|Pizza','a':'Chinese|Japanese|Korean|Thai|Asian|Indian|Viet|Bangla|Pakis|Indones|Filip|Southeast','l':'Mexic|Latin|Span|Peru|Carib|Tex|Brazil|Chile','m':'Medit|Middle|Greek|Turk|Africa|Span|Tapas|Afghan|Ethiop|Egypt|Iran|Lebanese|Moroc','c':'Coffee|Baker|Dessert|Donut|Frozen|Bagel|Juice|Choc','f':'French','b':'American|Irish|English|Other|Tapas|Bottled|New Amer|Continental','u':'American|Steak|Seafood|Sandw|Hamb|Bagel|Jewish|Barb|Hotdog|Soul|Chicken|Vegetarian|New Am|Conti|German|Eastern|Delic|Russian|Salad|Bakery|Coffee'}
for x in keep:
    c=x['city']
    if c and not re.search(G[x['group']],c.get('cuisine') or ''): print(f"{x['name']}~{c['dba']}={c.get('cuisine')}",end='; ')
