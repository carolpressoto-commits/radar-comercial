"""Importação de SP por SH4, via (modal) e URF (porto, aeroporto ou ponto de fronteira de despacho), jan..M de Y e Y-1.
Fonte: Comexstat /general, estado = São Paulo (id 41). Gera data/logistica_sp.csv.
Uso: python3 scripts/build_logistica.py [ano] [mes_fim]"""
import csv, json, subprocess, sys, time, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = 'https://api-comexstat.mdic.gov.br'
meta = json.load(open(os.path.join(RAIZ, 'data', 'meta.json'))) if os.path.exists(os.path.join(RAIZ, 'data', 'meta.json')) else {}
Y = int(sys.argv[1]) if len(sys.argv) > 1 else int(meta.get('ano', 2026))
M = int(sys.argv[2]) if len(sys.argv) > 2 else int(meta.get('mes_fim', 10))
def post(body):
    for i in range(8):
        r = subprocess.run(['curl', '-s', '-m', '300', '-X', 'POST', API + '/general?language=pt', '-H', 'Content-Type: application/json', '-H', 'Accept: application/json', '-d', json.dumps(body)], capture_output=True, text=True)
        try: return json.loads(r.stdout)['data']['list']
        except Exception: time.sleep(15 * (i + 1))
    raise SystemExit('Comexstat /general falhou')
setor = {}
for r in csv.DictReader(open(os.path.join(RAIZ, 'data', 'fatos.csv'))):
    if r['fluxo'] == 'imp' and r['sh4'] != '0000': setor[r['sh4']] = r['setor']
sh4s = sorted(setor)
acc = {}
for y in (Y, Y - 1):
    for i in range(0, len(sh4s), 40):
        for x in post({"flow": "import", "monthDetail": False, "period": {"from": f"{y}-01", "to": f"{y}-{M:02d}"}, "filters": [{"filter": "state", "values": ["41"]}, {"filter": "heading", "values": sh4s[i:i + 40]}], "details": ["heading", "via", "urf"], "metrics": ["metricFOB", "metricKG"]}):
            k = (x.get('coSh4') or x.get('headingCode') or '', x['via'], x['urf'])
            o = acc.setdefault(k, [0, 0, 0, 0]); j = 0 if y == Y else 1
            o[j] += round(float(x['metricFOB'])); o[2 + j] += round(float(x['metricKG']))
        time.sleep(4)
with open(os.path.join(RAIZ, 'data', 'logistica_sp.csv'), 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['sh4', 'setor', 'via', 'urf', 'fob_2026', 'fob_2025', 'kg_2026', 'kg_2025'])
    for (s, v, u), o in sorted(acc.items()): w.writerow([s, setor.get(s, ''), v, u, o[0], o[1], o[2], o[3]])
print('linhas', len(acc))
