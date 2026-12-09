"""Frete médio por rota (Início > Frete: estudo com origem, modal e unidade).
Comexstat /general (MDIC), importação, por país de origem, mês a mês desde jan/2019:
  marítimo (via 01) só nos capítulos de carga conteinerizada (os mesmos do frete Ásia), para não misturar granel;
  aéreo (via 04) sem os capítulos de granel (minérios, combustíveis, químicos básicos, adubos, grãos, açúcar, aço) e sem
  aeronaves (88): há registros de granel declarado como aéreo (ex.: dezenas de milhares de t de químicos orgânicos dos EUA)
  que derrubam a média por kg.
Frete = frete internacional declarado na importação (metricFreight), no mês do desembaraço.
A exportação não tem frete declarado no Comexstat, por isso o destino é sempre o Brasil.
Gera data/frete_rotas.txt (TSV): via (m|a), pais, mes (AAAAMM), frete (US$), kg, fob (US$). Linhas com menos de 100 kg ficam fora.
Uso: python3 scripts/build_frete_rotas.py [ano] [mes_fim]"""
import json, subprocess, sys, time, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(RAIZ, 'data')
meta = json.load(open(os.path.join(OUT, 'meta.json')))
Y = int(sys.argv[1]) if len(sys.argv) > 1 else int(meta['ano'])
M = int(sys.argv[2]) if len(sys.argv) > 2 else int(meta['mes_fim'])
CAPS = ['39', '40', '42', '48', '61', '62', '63', '64', '73', '82', '83', '84', '85', '90', '94', '95', '96']
EXCL_AR = {10, 11, 12, 13, 14, 15, 17, 23, 25, 26, 27, 28, 29, 31, 72, 77, 88}
CAPS_AR = [f'{i:02d}' for i in range(1, 98) if i not in EXCL_AR]
FORA = {'Brasil', 'Não Definido', 'Não declarados', 'Zona Franca de Manaus'}

def post(body):
    for i in range(8):
        r = subprocess.run(['curl', '-s', '-m', '600', '-X', 'POST', 'https://api-comexstat.mdic.gov.br/general?language=pt', '-H', 'Content-Type: application/json', '-H', 'Accept: application/json', '-d', json.dumps(body)], capture_output=True, text=True)
        try: return json.loads(r.stdout)['data']['list']
        except Exception: time.sleep(15 * (i + 1))
    raise SystemExit('Comexstat falhou')

linhas = []
for y in range(2019, Y + 1):
    fim = M if y == Y else 12
    for via, filtros in (('m', [{"filter": "via", "values": ["01"]}, {"filter": "chapter", "values": CAPS}]), ('a', [{"filter": "via", "values": ["04"]}, {"filter": "chapter", "values": CAPS_AR}])):
        for x in post({"flow": "import", "monthDetail": True, "period": {"from": f"{y}-01", "to": f"{y}-{fim:02d}"}, "filters": filtros, "details": ["country"], "metrics": ["metricFOB", "metricKG", "metricFreight"]}):
            if x['country'] in FORA: continue
            kg = round(float(x['metricKG']))
            if kg < 100: continue
            linhas.append((via, x['country'], f"{x['year']}{int(x['monthNumber']):02d}", round(float(x['metricFreight'])), kg, round(float(x['metricFOB']))))
        time.sleep(2)
    print(y, len(linhas), flush=True)
linhas.sort()
with open(os.path.join(OUT, 'frete_rotas.txt'), 'w') as f:
    f.write('via\tpais\tmes\tfrete\tkg\tfob\n')
    for l in linhas: f.write('\t'.join(map(str, l)) + '\n')
print('ok', len(linhas), 'linhas')
