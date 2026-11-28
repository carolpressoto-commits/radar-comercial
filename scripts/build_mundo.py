"""Mapa-múndi leve para o comparador de rotas: países do Natural Earth 110m (pacote world-atlas 2.0.2)
já projetados em Natural Earth I e escritos como caminhos SVG num viewBox fixo, com o centro de cada país
(world-countries) para desenhar as rotas, inclusive de países pequenos que o 110m não desenha.
Uso: python3 scripts/build_mundo.py <countries-110m.json> <world-countries/countries.json> analise/mundo.json"""
import csv, json, math, os, sys
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
topo, wc, saida = sys.argv[1], sys.argv[2], sys.argv[3]
T = json.load(open(topo)); C = json.load(open(wc))
def ne(lon, lat):
    l, p = math.radians(lon), math.radians(lat); p2 = p * p; p4 = p2 * p2
    return (l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))),
            p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4))))
W = 960; LATMIN = -58
x0, _ = ne(-180, 0); x1, _ = ne(180, 0); _, ytop = ne(0, 84); _, ybot = ne(0, LATMIN)
k = (W - 8) / (x1 - x0); H = round(k * (ytop - ybot) + 8)
def scr(lon, lat):
    x, y = ne(lon, max(lat, LATMIN)); return (round(4 + (x - x0) * k, 1), round(4 + (ytop - y) * k, 1))
sc, tr = T['transform']['scale'], T['transform']['translate']
arcs = []
for a in T['arcs']:
    x = y = 0; pts = []
    for dx, dy in a: x += dx; y += dy; pts.append((x * sc[0] + tr[0], y * sc[1] + tr[1]))
    arcs.append(pts)
def ring(idx):
    out = []
    for i in idx:
        pts = arcs[i] if i >= 0 else arcs[~i][::-1]
        out.extend(pts if not out else pts[1:])
    return out
def caminho(rings):
    s = []
    for r in rings:
        pts = [scr(*p) for p in r]; q = [pts[0]]
        for p in pts[1:]:
            if abs(p[0] - q[-1][0]) + abs(p[1] - q[-1][1]) >= 0.6: q.append(p)
        if len(q) < 3: continue
        s.append('M' + 'L'.join(f'{a:g},{b:g}' for a, b in q) + 'Z')
    return ''.join(s)
paises = {}
for g in T['objects']['countries']['geometries']:
    iid = g.get('id'); nome = g['properties'].get('name')
    if not iid or iid == '010' or 'arcs' not in g: continue
    polys = g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]
    d = caminho([ring(r) for poly in polys for r in poly])
    if d: paises[iid] = {'d': d, 'nome_en': nome}
centro = {}
for c in C:
    if c.get('ccn3') and c.get('latlng'):
        la, lo = c['latlng']; centro[c['ccn3']] = scr(lo, la)
dim = list(csv.DictReader(open(os.path.join(RAIZ, 'analise', 'dim_pais.csv'))))
lista = []
for r in dim:
    n = r['iso_num'].zfill(3)
    if n in centro: lista.append({'pais': r['pais'], 'iso_num': n, 'x': centro[n][0], 'y': centro[n][1], 'd': paises.get(n, {}).get('d', '')})
usados = {x['iso_num'] for x in lista}
fundo = ''.join(v['d'] for k2, v in paises.items() if k2 not in usados)
br = scr(-46.3, -23.96)
json.dump({'viewbox': [W, H], 'brasil': {'x': br[0], 'y': br[1], 'nome': 'Santos'}, 'paises': lista, 'fundo': fundo,
           'fonte': 'Natural Earth 110m (world-atlas 2.0.2, domínio público) e centros de world-countries 5.1 (ODbL), projeção Natural Earth I'},
          open(saida, 'w'), ensure_ascii=False, separators=(',', ':'))
print('paises', len(lista), 'com contorno', sum(1 for x in lista if x['d']), 'viewbox', W, H, 'bytes', os.path.getsize(saida))
