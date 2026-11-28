"""Globo do comparador de rotas: contornos Natural Earth 110m (world-atlas 2.0.2) em lon/lat com 1 casa decimal,
e o centro (lat/lon) de cada país do Comexstat (world-countries 5.1). Gera analise/mundo_geo.json.
Uso: python3 scripts/build_mundo_geo.py <countries-110m.json> <world-countries/countries.json> analise/mundo_geo.json"""
import csv, json, os, sys
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = json.load(open(sys.argv[1])); C = json.load(open(sys.argv[2]))
sc, tr = T['transform']['scale'], T['transform']['translate']
arcs = []
for a in T['arcs']:
    x = y = 0; pts = []
    for dx, dy in a: x += dx; y += dy; pts.append((round(x * sc[0] + tr[0], 1), round(y * sc[1] + tr[1], 1)))
    arcs.append(pts)
def ring(idx):
    out = []
    for i in idx:
        pts = arcs[i] if i >= 0 else arcs[~i][::-1]
        out.extend(pts if not out else pts[1:])
    q = [out[0]]
    for p in out[1:]:
        if p != q[-1]: q.append(p)
    return [list(p) for p in q]
geo = []
for g in T['objects']['countries']['geometries']:
    if 'arcs' not in g or g.get('id') == '010': continue
    polys = g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]
    ps = []
    for poly in polys:
        rs = [r for r in (ring(x) for x in poly) if len(r) >= 4 and len({tuple(q) for q in r}) >= 3]
        for r in rs:
            if r[0] != r[-1]: r.append(r[0])
        if rs: ps.append(rs)
    geo.append(ps)
centro = {c['ccn3']: c['latlng'] for c in C if c.get('ccn3') and c.get('latlng')}
dim = list(csv.DictReader(open(os.path.join(RAIZ, 'analise', 'dim_pais.csv'))))
pontos = {r['pais']: [centro[r['iso_num'].zfill(3)][1], centro[r['iso_num'].zfill(3)][0]] for r in dim if r['iso_num'].zfill(3) in centro}
json.dump({'terra': {'type': 'MultiPolygon', 'coordinates': [p for g in geo for p in g]}, 'centros': pontos, 'santos': [-46.3, -23.96],
           'fonte': 'Natural Earth 110m (world-atlas 2.0.2, domínio público); centros world-countries 5.1 (ODbL)'}, open(sys.argv[3], 'w'), ensure_ascii=False, separators=(',', ':'))
print('poligonos', sum(len(g) for g in geo), 'paises', len(pontos), 'bytes', os.path.getsize(sys.argv[3]))
