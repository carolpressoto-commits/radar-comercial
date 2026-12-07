"""Aba Mercado > Cidades: importação e exportação por município, Brasil inteiro (Comexstat, domicílio fiscal de quem importa/exporta).
Gera, em data/:
  br_mun.txt     ibge, nome, uf, região do país, região intermediária e imediata (IBGE), lat, lon, capital
  br_fatos.txt   fluxo, ibge, sh4, fob ano, fob ano anterior, kg ano (jan..M). Linhas abaixo de US$ 100 mil nos dois anos
                 somadas por cidade e setor (sh4 = '0' + código do setor), então os totais fecham com o Comexstat.
  br_mensal.txt  fluxo, ibge, uf, ri, setor, mês inicial e FOB mês a mês separado por espaço (jan do ano anterior .. M). Cidades pequenas somadas na região intermediária (ibge vazio).
  br_sh4.json    nome curto de cada SH4
  br_paises.txt  fluxo, ibge, uf, ri, setor, país, fob ano, fob ano anterior. Top 8 por cidade e setor, resto em Outros.
Setores (mesma regra do refresh_radar): A Automotivo, C Consumo, F Farmacêutico, H Hi tech, I Industrial, O Outros.
Uso: python3 scripts/build_cidades_br.py [ano] [mes_fim]"""
import csv, json, subprocess, sys, time, os, glob, sqlite3, unicodedata, pickle
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(RAIZ, 'data')
API = 'https://api-comexstat.mdic.gov.br/cities?language=pt'
meta = json.load(open(os.path.join(OUT, 'meta.json')))
Y = int(sys.argv[1]) if len(sys.argv) > 1 else int(meta['ano'])
M = int(sys.argv[2]) if len(sys.argv) > 2 else int(meta['mes_fim'])
WORK = os.environ.get('RC_WORK', '/tmp/mun')

def sector(sh4):
    s = str(sh4).zfill(4); ch = int(s[:2]); h = int(s)
    if ch == 30: return 'F'
    if h in {8471, 8473, 8517, 8523, 8541, 8542}: return 'H'
    if ch == 87 or h in {4011, 4013, 7007, 8407, 8408, 8409, 8511, 8512}: return 'A'
    if ch in (16, 17, 18, 19, 20, 21, 22, 33, 34, 42, 61, 62, 64, 94, 95, 96) or h in {8509, 8510, 8516, 8518, 8519, 8521, 8527, 8528, 2309, 4818}: return 'C'
    if ch in (39, 40, 73, 82, 83, 90, 84, 85): return 'I'
    return 'O'

def post(body):
    for i in range(8):
        r = subprocess.run(['curl', '-s', '-m', '600', '-X', 'POST', API, '-H', 'Content-Type: application/json', '-H', 'Accept: application/json', '-d', json.dumps(body)], capture_output=True, text=True)
        try: return json.loads(r.stdout)['data']['list']
        except Exception: time.sleep(15 * (i + 1))
    raise SystemExit('Comexstat /cities falhou: ' + json.dumps(body)[:300])

# municípios (pacote npm municipios-br): nome + UF -> código IBGE e regiões
if not glob.glob(WORK + '/package/database/*.sqlite'):
    os.makedirs(WORK, exist_ok=True)
    subprocess.run('cd %s && npm pack municipios-br --silent && tar xzf municipios-br-*.tgz' % WORK, shell=True, check=True)
db = sqlite3.connect(glob.glob(WORK + '/package/database/*.sqlite')[0])
MUN = {r[0]: r for r in db.execute('select ibge_code,name,uf,region_name,regiao_intermediaria,regiao_imediata,latitude,longitude,capital from municipios')}
def norm(s): return unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().upper().replace("'", ' ').replace('-', ' ').replace('  ', ' ').strip()
IDX = {(norm(r[1]), r[2]): k for k, r in MUN.items()}
_AL = {('Embu', 'SP'): 'Embu das Artes', ('Moji Mirim', 'SP'): 'Mogi Mirim', ('Belém de São Francisco', 'PE'): 'Belém do São Francisco', ('Brasópolis', 'MG'): 'Brazópolis',
       ('Eldorado dos Carajás', 'PA'): 'Eldorado do Carajás', ('Itapagé', 'CE'): 'Itapajé', ('Lagoa do Itaenga', 'PE'): 'Lagoa de Itaenga', ('Parati', 'RJ'): 'Paraty',
       ('Piçarras', 'SC'): 'Balneário Piçarras', ('Presidente Castelo Branco', 'SC'): 'Presidente Castello Branco', ('Santa Teresinha', 'BA'): 'Santa Terezinha',
       ('Santana do Livramento', 'RS'): "Sant'Ana do Livramento", ('Santo Antônio do Leverger', 'MT'): 'Santo Antônio de Leverger', ('Seridó', 'PB'): 'São Vicente do Seridó',
       ('São Thomé das Letras', 'MG'): 'São Tomé das Letras', ('Santa Isabel do Pará', 'PA'): 'Santa Izabel do Pará'}
ALIAS = {(norm(a), u): (norm(b), u) for (a, u), b in _AL.items()}
falta = set()
def ibge(mun):
    if ' - ' not in mun: return None
    n, uf = mun.rsplit(' - ', 1); k = (norm(n), uf.strip()); k = ALIAS.get(k, k)
    c = IDX.get(k)
    if c is None: falta.add(mun)
    return c

CAPS = [f'{c:02d}' for c in range(1, 98) if c != 77]
SOLO = {'84', '85', '87', '27', '29', '30', '39', '38', '31', '72', '90', '28', '73', '40', '10', '12', '26'}
GRUPOS = [[c] for c in CAPS if c in SOLO]
resto = [c for c in CAPS if c not in SOLO]
GRUPOS += [resto[i:i + 8] for i in range(0, len(resto), 8)]
FLX = (('imp', 'import'), ('exp', 'export'))

# 1) anual por cidade e SH4 (guarda em cache no WORK para retomar)
F = {}; HS = {'imp': {}, 'exp': {}}
CACHE = os.path.join(WORK, f'br_anual_{Y}_{M}.pkl')
if os.path.exists(CACHE): F, HS = pickle.load(open(CACHE, 'rb'))
for fx, flow in ([] if F else FLX):
    for y in (Y, Y - 1):
        for g in GRUPOS:
            for x in post({"flow": flow, "monthDetail": False, "period": {"from": f"{y}-01", "to": f"{y}-{M:02d}"}, "filters": [{"filter": "chapter", "values": g}], "details": ["city", "heading"], "metrics": ["metricFOB", "metricKG"]}):
                c = ibge(x.get('noMunMinsgUf') or '')
                if c is None: continue
                sh = x['headingCode']; HS[fx].setdefault(sector(sh), set()).add(sh)
                o = F.setdefault((fx, c, sh), [0, 0, 0]); fob = round(float(x['metricFOB']))
                if y == Y: o[0] += fob; o[2] += round(float(x['metricKG']))
                else: o[1] += fob
            time.sleep(1)
        print('anual', fx, y, len(F), flush=True)

pickle.dump((F, HS), open(CACHE, 'wb'))
tot = {}
for (fx, c, sh), o in F.items():
    t = tot.setdefault((fx, c), [0, 0]); t[0] += o[0]; t[1] += o[1]
usados = set()
with open(os.path.join(OUT, 'br_fatos.txt'), 'w', newline='') as f:
    w = csv.writer(f, delimiter='\t', lineterminator='\n'); w.writerow(['fluxo', 'ibge', 'sh4', 'fob_a', 'fob_b', 'kg_a'])
    mini = {}
    for (fx, c, sh), o in sorted(F.items()):
        usados.add(c)
        if max(o[0], o[1]) >= 100_000: w.writerow([fx, c, sh, o[0], o[1], o[2]])
        else:
            m = mini.setdefault((fx, c, sector(sh)), [0, 0, 0]); m[0] += o[0]; m[1] += o[1]; m[2] += o[2]
    for (fx, c, st), m in sorted(mini.items()): w.writerow([fx, c, '0' + st, m[0], m[1], m[2]])

with open(os.path.join(OUT, 'br_mun.txt'), 'w', newline='') as f:
    w = csv.writer(f, delimiter='\t', lineterminator='\n'); w.writerow(['ibge', 'nome', 'uf', 'regiao_pais', 'ri', 'rim', 'lat', 'lon', 'capital'])
    for c in sorted(usados):
        r = MUN[c]; w.writerow([c, r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]])

# cidades grandes (ao menos US$ 2 mi no fluxo, em algum dos anos) têm série e países próprios; as demais vão para a região intermediária
GRANDE = {(fx, c) for (fx, c), t in tot.items() if max(t) >= 2_000_000}
def chave(fx, c):
    r = MUN[c]
    return (str(c), '', '') if (fx, c) in GRANDE else ('', r[2], r[4])

# 2) mensal por cidade e setor
per = [(Y - 1, 1, 12), (Y, 1, M)]
Mm = {}
for fx, flow in FLX:
    for st, hs in sorted(HS[fx].items()):
        hs = sorted(hs)
        for y, a, b in per:
            for i in range(0, len(hs), 400):
                for x in post({"flow": flow, "monthDetail": True, "period": {"from": f"{y}-{a:02d}", "to": f"{y}-{b:02d}"}, "filters": [{"filter": "heading", "values": hs[i:i + 400]}], "details": ["city"], "metrics": ["metricFOB"]}):
                    c = ibge(x.get('noMunMinsgUf') or '')
                    if c is None: continue
                    k = (fx,) + chave(fx, c) + (st, f"{x['year']}-{int(x['monthNumber']):02d}")
                    Mm[k] = Mm.get(k, 0) + round(float(x['metricFOB']))
                time.sleep(1)
        print('mensal', fx, st, len(Mm), flush=True)
MESES = [f'{Y - 1}-{m:02d}' for m in range(1, 13)] + [f'{Y}-{m:02d}' for m in range(1, M + 1)]
ser = {}
for k, v in Mm.items(): ser.setdefault(k[:5], {})[k[5]] = v
with open(os.path.join(OUT, 'br_mensal.txt'), 'w', newline='') as f:
    w = csv.writer(f, delimiter='\t', lineterminator='\n'); w.writerow(['fluxo', 'ibge', 'uf', 'ri', 'setor', 'ini', 'fob'])
    for k, d in sorted(ser.items()):
        if any(d.values()): w.writerow(list(k) + [MESES[0], ' '.join(str(d.get(m, 0)) for m in MESES)])

# 3) países por cidade e setor
P = {}
for fx, flow in FLX:
    for st, hs in sorted(HS[fx].items()):
        hs = sorted(hs)
        for y in (Y, Y - 1):
            for i in range(0, len(hs), 400):
                for x in post({"flow": flow, "monthDetail": False, "period": {"from": f"{y}-01", "to": f"{y}-{M:02d}"}, "filters": [{"filter": "heading", "values": hs[i:i + 400]}], "details": ["city", "country"], "metrics": ["metricFOB"]}):
                    c = ibge(x.get('noMunMinsgUf') or '')
                    if c is None: continue
                    d = P.setdefault((fx,) + chave(fx, c) + (st, x['country']), [0, 0])
                    d[0 if y == Y else 1] += round(float(x['metricFOB']))
                time.sleep(1)
        print('paises', fx, st, len(P), flush=True)
grp = {}
for k, v in P.items(): grp.setdefault(k[:5], []).append((k[5], v))
with open(os.path.join(OUT, 'br_paises.txt'), 'w', newline='') as f:
    w = csv.writer(f, delimiter='\t', lineterminator='\n'); w.writerow(['fluxo', 'ibge', 'uf', 'ri', 'setor', 'pais', 'fob_a', 'fob_b'])
    for k, lst in sorted(grp.items()):
        lst.sort(key=lambda t: -t[1][0]); top, rs = lst[:8], lst[8:]
        for pais, v in top: w.writerow(list(k) + [pais, v[0], v[1]])
        if rs: w.writerow(list(k) + ['Outros', sum(v[0] for _, v in rs), sum(v[1] for _, v in rs)])

for fx, _ in FLX:
    a = sum(o[0] for (f2, c, sh), o in F.items() if f2 == fx)
    m = sum(v for k, v in Mm.items() if k[0] == fx and k[5].startswith(str(Y)))
    p = sum(v[0] for k, v in P.items() if k[0] == fx)
    print('Conferência', fx, Y, 'anual', a, 'mensal', m, 'países', p)
# 4) nomes curtos de todos os SH4 (nome do Radar quando existe; senão o texto do Comexstat até a primeira vírgula)
NC = {str(x['sh4']).zfill(4): x['nome'] for x in json.load(open(os.path.join(OUT, 'ncm.json')))}
NOMES, FULL = {}, {}
for flow in ('import', 'export'):
    for x in post({"flow": flow, "monthDetail": False, "period": {"from": f"{Y - 1}-01", "to": f"{Y}-{M:02d}"}, "details": ["heading"], "metrics": ["metricFOB"]}):
        FULL[x['headingCode']] = ' '.join(str(x['heading']).replace('\xa0', ' ').split())
for k, t in FULL.items(): NOMES[k] = NC.get(k) or t.split(';')[0].split(',')[0].strip()[:70]
from collections import Counter
rep = Counter(NOMES.values())
for k, t in FULL.items():  # nome curto repetido (ex.: adubos 3102, 3104, 3105): usa o texto longo
    if rep[NOMES[k]] > 1 and k not in NC: t = t.split(';')[0]; NOMES[k] = t if len(t) <= 78 else t[:78].rsplit(' ', 1)[0] + '…'
json.dump(NOMES, open(os.path.join(OUT, 'br_sh4.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('Sem código IBGE:', len(falta), sorted(falta)[:30])
