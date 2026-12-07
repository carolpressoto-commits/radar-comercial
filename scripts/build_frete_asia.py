"""Frete Ásia x Brasil, série histórica (Início > Frete Ásia x Brasil).
Comexstat /general (MDIC): importação marítima vinda da Ásia (China, Índia, Coreia do Sul, Japão, Vietnã, Indonésia, Tailândia,
Taiwan, Malásia, Singapura, Bangladesh, Paquistão, Filipinas, Camboja, Hong Kong), só capítulos de carga conteinerizada
(plásticos, borracha, couro, papel, têxteis e vestuário, calçados, obras de ferro, ferramentas, máquinas, eletroeletrônicos,
instrumentos, móveis, brinquedos e manufaturas diversas), para não misturar granel (adubo, aço, minério).
Frete = frete internacional declarado na importação (metricFreight), registrado no mês do desembaraço.
Gera data/frete_asia.json: série mensal desde jan/2019 por país (China) e total Ásia, com FOB, kg e frete.
Uso: python3 scripts/build_frete_asia.py [ano] [mes_fim]"""
import json, subprocess, sys, time, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(RAIZ, 'data')
meta = json.load(open(os.path.join(OUT, 'meta.json')))
Y = int(sys.argv[1]) if len(sys.argv) > 1 else int(meta['ano'])
M = int(sys.argv[2]) if len(sys.argv) > 2 else int(meta['mes_fim'])
ASIA = {'China', 'Índia', 'Coreia do Sul', 'Japão', 'Vietnã', 'Indonésia', 'Tailândia', 'Taiwan (Formosa)', 'Malásia', 'Singapura', 'Bangladesh', 'Paquistão', 'Filipinas', 'Camboja', 'Hong Kong'}
CAPS = ['39', '40', '42', '48', '61', '62', '63', '64', '73', '82', '83', '84', '85', '90', '94', '95', '96']

def post(body):
    for i in range(8):
        r = subprocess.run(['curl', '-s', '-m', '600', '-X', 'POST', 'https://api-comexstat.mdic.gov.br/general?language=pt', '-H', 'Content-Type: application/json', '-H', 'Accept: application/json', '-d', json.dumps(body)], capture_output=True, text=True)
        try: return json.loads(r.stdout)['data']['list']
        except Exception: time.sleep(15 * (i + 1))
    raise SystemExit('Comexstat falhou')

S = {}
for y in range(2019, Y + 1):
    fim = M if y == Y else 12
    for x in post({"flow": "import", "monthDetail": True, "period": {"from": f"{y}-01", "to": f"{y}-{fim:02d}"}, "filters": [{"filter": "via", "values": ["01"]}, {"filter": "chapter", "values": CAPS}], "details": ["country"], "metrics": ["metricFOB", "metricKG", "metricFreight"]}):
        if x['country'] not in ASIA: continue
        mes = f"{x['year']}-{int(x['monthNumber']):02d}"
        for k in (['asia', 'china'] if x['country'] == 'China' else ['asia']):
            o = S.setdefault((k, mes), [0, 0, 0])
            o[0] += round(float(x['metricFreight'])); o[1] += round(float(x['metricKG'])); o[2] += round(float(x['metricFOB']))
    print(y, len(S), flush=True); time.sleep(2)
out = {'origem': 'Comexstat (MDIC), importação marítima, capítulos de carga conteinerizada', 'paises_asia': sorted(ASIA), 'capitulos': CAPS, 'ate': f'{Y}-{M:02d}',
       'serie': {k: [{'mes': mes, 'frete': o[0], 'kg': o[1], 'fob': o[2]} for (kk, mes), o in sorted(S.items()) if kk == k] for k in ('asia', 'china')}}
json.dump(out, open(os.path.join(OUT, 'frete_asia.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
ult = out['serie']['asia'][-1]; print('Último', ult['mes'], round(ult['frete'] / ult['kg'] * 1000), 'US$/t')
