"""Ranking de estados no comparador de rotas: importação e exportação por UF (UF do produto no Comexstat: na importação,
estado de destino declarado, em geral o domicílio da importadora), país, via e capítulo SH2, jan..M de Y e Y-1, FOB e kg.
Linhas abaixo de US$ 50 mil nos dois anos são somadas em 'Outros países' (mesma UF, via e capítulo), o que preserva os totais.
Gera data/rotas_uf.csv. Uso: python3 scripts/build_rotas_uf.py [ano] [mes_fim]"""
import csv, json, subprocess, sys, time, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = 'https://api-comexstat.mdic.gov.br'
meta = json.load(open(os.path.join(RAIZ, 'data', 'meta.json'))) if os.path.exists(os.path.join(RAIZ, 'data', 'meta.json')) else {}
Y = int(sys.argv[1]) if len(sys.argv) > 1 else int(meta.get('ano', 2026))
M = int(sys.argv[2]) if len(sys.argv) > 2 else int(meta.get('mes_fim', 10))
UF = {'Acre': 'AC', 'Alagoas': 'AL', 'Amapá': 'AP', 'Amazonas': 'AM', 'Bahia': 'BA', 'Ceará': 'CE', 'Distrito Federal': 'DF', 'Espírito Santo': 'ES', 'Goiás': 'GO', 'Maranhão': 'MA', 'Mato Grosso': 'MT', 'Mato Grosso do Sul': 'MS', 'Minas Gerais': 'MG', 'Pará': 'PA', 'Paraíba': 'PB', 'Paraná': 'PR', 'Pernambuco': 'PE', 'Piauí': 'PI', 'Rio de Janeiro': 'RJ', 'Rio Grande do Norte': 'RN', 'Rio Grande do Sul': 'RS', 'Rondônia': 'RO', 'Roraima': 'RR', 'Santa Catarina': 'SC', 'São Paulo': 'SP', 'Sergipe': 'SE', 'Tocantins': 'TO'}
VIA = {'MARITIMA': 'M', 'AEREA': 'A', 'RODOVIARIA': 'R'}
def post(body):
    for i in range(8):
        r = subprocess.run(['curl', '-s', '-m', '400', '-X', 'POST', API + '/general?language=pt', '-H', 'Content-Type: application/json', '-H', 'Accept: application/json', '-d', json.dumps(body)], capture_output=True, text=True)
        try: return json.loads(r.stdout)['data']['list']
        except Exception: time.sleep(15 * (i + 1))
    raise SystemExit('Comexstat /general falhou')
acc = {}; fora = set()
for fluxo, flow in (('imp', 'import'), ('exp', 'export')):
    for y in (Y, Y - 1):
        for x in post({"flow": flow, "monthDetail": False, "period": {"from": f"{y}-01", "to": f"{y}-{M:02d}"}, "filters": [], "details": ["state", "country", "via", "chapter"], "metrics": ["metricFOB", "metricKG"]}):
            uf = UF.get(x['state'])
            if not uf: fora.add(x['state']); continue
            o = acc.setdefault((fluxo, uf, x['country'], VIA.get(x['via'], 'O'), x['chapterCode']), [0, 0, 0, 0]); j = 0 if y == Y else 1
            o[j] += round(float(x['metricFOB'])); o[2 + j] += round(float(x['metricKG']))
        time.sleep(4)
out = {}
for (fl, uf, pais, via, cap), o in acc.items():
    k = (fl, uf, pais if max(o[0], o[1]) >= 50000 else 'Outros países', via, cap)
    t = out.setdefault(k, [0, 0, 0, 0])
    for i in range(4): t[i] += o[i]
with open(os.path.join(RAIZ, 'data', 'rotas_uf.csv'), 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['fluxo', 'uf', 'pais', 'via', 'cap', f'fob_{Y}', f'fob_{Y-1}', f'kg_{Y}', f'kg_{Y-1}'])
    for k, o in sorted(out.items()):
        if any(o): w.writerow([*k, *o])
print('linhas', len(out), 'ignoradas', sorted(fora))
