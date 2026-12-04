"""Briefing de comex: importação e exportação por município e SH4, Brasil inteiro, só para os SH4 ligados às atividades do Radar
(matérias-primas de analise/cnae_perfil.json e produtos de analise/cnae_sh4.json). Município = domicílio fiscal de quem importa/exporta.
Importação traz os 2 maiores países de origem. Linhas abaixo de US$ 50 mil nos dois anos ficam fora.
Gera data/cidade_sh4.txt e data/sh4_nomes.json. Uso: python3 scripts/build_cidade_sh4.py [ano] [mes_fim]"""
import csv, json, subprocess, sys, time, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = 'https://api-comexstat.mdic.gov.br/cities?language=pt'
meta = json.load(open(os.path.join(RAIZ, 'data', 'meta.json'))) if os.path.exists(os.path.join(RAIZ, 'data', 'meta.json')) else {}
Y = int(sys.argv[1]) if len(sys.argv) > 1 else int(meta.get('ano', 2026))
M = int(sys.argv[2]) if len(sys.argv) > 2 else int(meta.get('mes_fim', 10))
P = json.load(open(os.path.join(RAIZ, 'analise', 'cnae_perfil.json'))); CS = json.load(open(os.path.join(RAIZ, 'analise', 'cnae_sh4.json')))
SH = set()
for g in P['grupos'].values():
    for _, sh, _ in g['i']: SH.update(sh.split())
for x in CS: SH.update(p for p in str(x.get('prefixos', '')).split() if len(p) == 4)
SH = sorted(SH)
def post(body):
    for i in range(8):
        r = subprocess.run(['curl', '-s', '-m', '600', '-X', 'POST', API, '-H', 'Content-Type: application/json', '-H', 'Accept: application/json', '-d', json.dumps(body)], capture_output=True, text=True)
        try: return json.loads(r.stdout)['data']['list']
        except Exception: time.sleep(15 * (i + 1))
    raise SystemExit('Comexstat /cities falhou')
acc = {}; nomes = {}
for fluxo, flow, det in (('imp', 'import', ['city', 'heading', 'country']), ('exp', 'export', ['city', 'heading'])):
    for y in (Y, Y - 1):
        for i in range(0, len(SH), 60):
            lote = SH[i:i + 60]
            for x in post({"flow": flow, "monthDetail": False, "period": {"from": f"{y}-01", "to": f"{y}-{M:02d}"}, "filters": [{"filter": "heading", "values": lote}], "details": det, "metrics": ["metricFOB", "metricKG"]}):
                mun = x.get('noMunMinsgUf') or ''
                if ' - ' not in mun: continue
                cid, uf = mun.rsplit(' - ', 1); sh = x['headingCode']
                nomes.setdefault(sh, x.get('heading', ''))
                o = acc.setdefault((fluxo, uf, cid, sh), {'f': [0, 0], 'k': 0, 'p': {}})
                j = 0 if y == Y else 1; fob = round(float(x['metricFOB']))
                o['f'][j] += fob
                if j == 0:
                    o['k'] += round(float(x['metricKG']))
                    if 'country' in x: o['p'][x['country']] = o['p'].get(x['country'], 0) + fob
            time.sleep(3)
            print(fluxo, y, i, len(acc), flush=True)
with open(os.path.join(RAIZ, 'data', 'cidade_sh4.txt'), 'w', newline='') as f:
    w = csv.writer(f, delimiter='\t', lineterminator='\n'); w.writerow(['fluxo', 'uf', 'cidade', 'sh4', f'fob_{Y}', f'fob_{Y-1}', f'kg_{Y}', 'pais1', 'share1', 'pais2', 'share2'])
    n = 0
    for (fl, uf, cid, sh), o in sorted(acc.items()):
        if max(o['f']) < 50000: continue
        tp = sum(o['p'].values()) or 1; pp = sorted(o['p'].items(), key=lambda t: -t[1])[:2] + [('', 0), ('', 0)]
        w.writerow([fl, uf, cid, sh, o['f'][0], o['f'][1], o['k'], pp[0][0], round(pp[0][1] / tp, 3) if pp[0][0] else '', pp[1][0], round(pp[1][1] / tp, 3) if pp[1][0] else '']); n += 1
def curto(t):
    t = str(t).replace('\xa0', ' ').split(';')[0].split(',')[0].strip()
    return t[:70]
json.dump({k: curto(v) for k, v in nomes.items()}, open(os.path.join(RAIZ, 'data', 'sh4_nomes.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('SH4', len(SH), 'linhas', n)
