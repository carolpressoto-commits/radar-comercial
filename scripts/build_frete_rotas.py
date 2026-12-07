#!/usr/bin/env python3
"""Radar Comercial: frete, peso e FOB por rota (país x porto ou aeroporto brasileiro), mês a mês desde 2019.

Uso:
  python3 build_frete_rotas.py SAIDA.json [--ate AAAA-MM]

Fonte: Comexstat /general (MDIC). Para cada fluxo (importação, exportação) e modal (marítimo, aéreo), uma consulta
por ano com detalhe país x URF e mês. O frete só existe na importação (é declarado na DI ou DUIMP); na exportação
o Comexstat registra só FOB e peso.

Recorte de carga, para que o US$ por tonelada compare coisas parecidas:
  marítimo importação: capítulos de carga conteinerizada (os mesmos do estudo Ásia x Brasil);
  marítimo exportação: todos os capítulos menos os de granel (10, 12, 23, 25, 26, 27, 31);
  aéreo importação: todos os capítulos; aéreo exportação: todos menos o 27 (combustível de bordo de aeronaves).

Limpeza de via declarada errada (linha = país x URF x mês, só com 1 t ou mais):
  importação aérea com frete abaixo de US$ 0,50 por kg sai (é carga de navio declarada como aérea);
  importação marítima com frete acima de US$ 5 por kg sai (é carga aérea declarada como marítima);
  países "Brasil" e "Não Definido" saem (provisão de bordo e registros sem país).

Formato da saída (compacto):
  {"inicio": "2019-01", "ate": "AAAA-MM", "urfs": {codigo: nome}, "recorte": {...},
   "s": {"imp|mar": {pais: {urf: [[i, frete, kg, fob], ...]}}, "exp|aer": {pais: {urf: [[i, kg, fob], ...]}}}}
  i é o índice do mês a partir de inicio.
"""
import json, subprocess, sys, time

API = 'https://api-comexstat.mdic.gov.br'
UA = 'Mozilla/5.0 (RadarComercial)'
INICIO = 2019
CAP_CONT = ['39', '40', '42', '48', '61', '62', '63', '64', '73', '82', '83', '84', '85', '90', '94', '95', '96']
GRANEL = ['10', '12', '23', '25', '26', '27', '31']
CAP_EXP = [f'{c:02d}' for c in range(1, 98) if c != 77 and f'{c:02d}' not in GRANEL]
CAP_EXP_AER = [f'{c:02d}' for c in range(1, 98) if c not in (77, 27)]
FORA = {'Brasil', 'Não Definido'}


def descarta(fk, vk, frete, kg):
    if fk != 'imp' or kg < 1000:
        return False
    return frete / kg < 0.5 if vk == 'aer' else frete / kg > 5
VIAS = {'mar': '01', 'aer': '04'}
FLUXOS = {'imp': 'import', 'exp': 'export'}


def get(path):
    r = subprocess.run(['curl', '-s', '-m', '120', '-A', UA, API + path], capture_output=True, text=True)
    return json.loads(r.stdout)


def post(body):
    for i in range(8):
        r = subprocess.run(['curl', '-s', '-m', '300', '-A', UA, '-X', 'POST', API + '/general?language=pt', '-H', 'Content-Type: application/json',
                            '-H', 'Accept: application/json', '-d', json.dumps(body)], capture_output=True, text=True)
        try:
            return json.loads(r.stdout)['data']['list']
        except Exception:
            time.sleep(15 * (i + 1))
    raise SystemExit('Comexstat POST /general falhou: ' + json.dumps(body)[:200])


def nome_urf(s):
    nome = s.split(' - ', 1)[-1].strip().title()
    for a, b in [(' De ', ' de '), (' Do ', ' do '), (' Da ', ' da '), (' Dos ', ' dos '), (' Das ', ' das '), (' E ', ' e '), ('Sao ', 'São '), ('Paranagua', 'Paranaguá'), ('Itajai', 'Itajaí'),
                 ('Belem', 'Belém'), ('Vitoria', 'Vitória'), ('Manaus', 'Manaus'), ('Pecem', 'Pecém'), ('Suape', 'Suape'), ('Itaguai', 'Itaguaí'), ('Aeroporto Internacional', 'Aeroporto Int.'),
                 ('Alf ', 'Alfândega '), ('Irf ', 'IRF '), ('Drf ', 'DRF '), ('Eadi', 'EADI'), ('Clia', 'CLIA')]:
        nome = nome.replace(a, b)
    return nome


def main():
    out = sys.argv[1]
    ate = sys.argv[sys.argv.index('--ate') + 1] if '--ate' in sys.argv else get('/general/dates/updated')['data']['updated'][:7]
    Y, M = int(ate[:4]), int(ate[5:7])
    urfs, S, LIMPA = {}, {}, {}
    for fk, flow in FLUXOS.items():
        for vk, via in VIAS.items():
            chave = fk + '|' + vk
            D = S.setdefault(chave, {})
            filtros = [{'filter': 'via', 'values': [via]}]
            if vk == 'mar':
                filtros.append({'filter': 'chapter', 'values': CAP_CONT if fk == 'imp' else CAP_EXP})
            elif fk == 'exp':
                filtros.append({'filter': 'chapter', 'values': CAP_EXP_AER})
            metr = ['metricFOB', 'metricKG'] + (['metricFreight'] if fk == 'imp' else [])
            for y in range(INICIO, Y + 1):
                fim = f'{y}-12' if y < Y else ate
                L = post({'flow': flow, 'monthDetail': True, 'period': {'from': f'{y}-01', 'to': fim}, 'filters': filtros,
                          'details': ['country', 'urf'], 'metrics': metr})
                for x in L:
                    cod = x['urf'].split(' - ', 1)[0].strip()
                    urfs.setdefault(cod, nome_urf(x['urf']))
                    i = (int(x['year']) - INICIO) * 12 + int(x['monthNumber']) - 1
                    kg, fob = round(float(x['metricKG'])), round(float(x['metricFOB']))
                    linha = [i, round(float(x['metricFreight'])), kg, fob] if fk == 'imp' else [i, kg, fob]
                    if x['country'] in FORA or (fk == 'imp' and descarta(fk, vk, linha[1], kg)):
                        lz = LIMPA.setdefault(chave, [0, 0]); lz[0] += 1; lz[1] += kg
                        continue
                    D.setdefault(x['country'], {}).setdefault(cod, []).append(linha)
                print(chave, y, len(L), flush=True)
                time.sleep(4)
            for pais in D.values():
                for lst in pais.values():
                    lst.sort()
    json.dump({'inicio': f'{INICIO}-01', 'ate': ate, 'urfs': urfs,
               'recorte': {'mar_imp_capitulos': CAP_CONT, 'mar_exp_sem_capitulos': GRANEL, 'aer_imp': 'todos os capítulos', 'aer_exp_sem_capitulos': ['27']},
               'limpeza': {k: {'linhas': v[0], 'kg': v[1]} for k, v in LIMPA.items()},
               's': S}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('ok', out)


if __name__ == '__main__':
    main()
