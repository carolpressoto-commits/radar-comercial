"""Comparador de rotas: importação e exportação do Brasil e de SP (estado da empresa) por país, via e capítulo SH2,
jan..M de Y e Y-1, FOB e peso. Fonte: Comexstat /general. Gera data/rotas.csv e data/capitulos.json.
Uso: python3 scripts/build_rotas.py [ano] [mes_fim]"""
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
acc = {}; caps = {}
for fluxo, flow in (('imp', 'import'), ('exp', 'export')):
    for dest, filt in (('BR', []), ('SP', [{"filter": "state", "values": ["41"]}])):
        for y in (Y, Y - 1):
            for x in post({"flow": flow, "monthDetail": False, "period": {"from": f"{y}-01", "to": f"{y}-{M:02d}"}, "filters": filt, "details": ["country", "via", "chapter"], "metrics": ["metricFOB", "metricKG"]}):
                caps[x['chapterCode']] = x['chapter']
                o = acc.setdefault((fluxo, dest, x['country'], x['via'], x['chapterCode']), [0, 0, 0, 0]); j = 0 if y == Y else 1
                o[j] += round(float(x['metricFOB'])); o[2 + j] += round(float(x['metricKG']))
            time.sleep(4)
with open(os.path.join(RAIZ, 'data', 'rotas.csv'), 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['fluxo', 'dest', 'pais', 'via', 'cap', f'fob_{Y}', f'fob_{Y-1}', f'kg_{Y}', f'kg_{Y-1}'])
    for k, o in sorted(acc.items()):
        if any(o): w.writerow([*k, *o])
json.dump({'periodo': f'jan a {["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"][M-1]} de {Y} e {Y-1}', 'capitulos': dict(sorted(caps.items()))}, open(os.path.join(RAIZ, 'data', 'capitulos.json'), 'w'), ensure_ascii=False, indent=0)
print('linhas', len(acc), 'capitulos', len(caps))
