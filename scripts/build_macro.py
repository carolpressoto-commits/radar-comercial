# Cenário macro do Brasil, ano a ano (2021 até o ano corrente), para a aba "Cenário macro".
# Fontes: Comexstat (MDIC), API pública; IBGE (contorno dos estados); municípios com coordenadas (kelvins/municipios-brasileiros).
# Cada ano fechado é comparado com o ano anterior inteiro. O ano corrente vai de janeiro ao último mês publicado
# e é comparado com os mesmos meses do ano anterior (período "AAAAytd").
# Saídas: data/macro_cidades.csv, analise/macro_br.json, analise/br_ufs.json
# Uso: python3 build_macro.py <raiz_repo> <municipios.csv> <br_ufs_ibge.json>
import csv, json, os, re, subprocess, sys, time, unicodedata

RAIZ, MUNCSV, UFJSON = sys.argv[1], sys.argv[2], sys.argv[3]
API = 'https://api-comexstat.mdic.gov.br'
MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

def call(path, body):
    for i in range(8):
        r = subprocess.run(['curl', '-s', '-m', '600', '-X', 'POST', API + path + '?language=pt', '-H', 'Content-Type: application/json', '-H', 'Accept: application/json', '-d', json.dumps(body)], capture_output=True, text=True)
        try: return json.loads(r.stdout)['data']['list']
        except Exception: time.sleep(15 * (i + 1))
    raise SystemExit('Comexstat falhou: ' + path + ' ' + json.dumps(body)[:200])

def norm(s):
    s = unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().upper()
    return re.sub(r'[^A-Z0-9]+', ' ', s).strip()

up = json.loads(subprocess.run(['curl', '-s', '-m', '60', API + '/general/dates/updated'], capture_output=True, text=True).stdout)['data']
Y, M = int(up['year']), int(up['monthNumber'])
ANOS = list(range(2021, Y + 1))
PER = {str(y): {'from': f'{y}-01', 'to': f'{y}-12'} for y in ANOS if y < Y}
PER[str(Y)] = {'from': f'{Y}-01', 'to': f'{Y}-{M:02d}'}
PER[f'{Y - 1}ytd'] = {'from': f'{Y - 1}-01', 'to': f'{Y - 1}-{M:02d}'}
ROT = {k: (f'jan a {MESES[M - 1]} de {k[:4]}' if (k == str(Y) or k.endswith('ytd')) else k) for k in PER}
print('Comexstat até', Y, M, 'períodos', list(PER), flush=True)

UF_COD = {'11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO', '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL', '28': 'SE', '29': 'BA', '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP', '41': 'PR', '42': 'SC', '43': 'RS', '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF'}
UF_NOME = {'Rondônia': 'RO', 'Acre': 'AC', 'Amazonas': 'AM', 'Roraima': 'RR', 'Pará': 'PA', 'Amapá': 'AP', 'Tocantins': 'TO', 'Maranhão': 'MA', 'Piauí': 'PI', 'Ceará': 'CE', 'Rio Grande do Norte': 'RN', 'Paraíba': 'PB', 'Pernambuco': 'PE', 'Alagoas': 'AL', 'Sergipe': 'SE', 'Bahia': 'BA', 'Minas Gerais': 'MG', 'Espírito Santo': 'ES', 'Rio de Janeiro': 'RJ', 'São Paulo': 'SP', 'Paraná': 'PR', 'Santa Catarina': 'SC', 'Rio Grande do Sul': 'RS', 'Mato Grosso do Sul': 'MS', 'Mato Grosso': 'MT', 'Goiás': 'GO', 'Distrito Federal': 'DF'}

mun = {}
for r in csv.DictReader(open(MUNCSV, encoding='utf-8')):
    uf = UF_COD.get(r['codigo_uf'])
    if uf: mun[(uf, norm(r['nome']))] = r
ALIAS = {('SP', 'EMBU'): 'EMBU DAS ARTES', ('SC', 'PICARRAS'): 'BALNEARIO PICARRAS', ('PA', 'SANTA ISABEL DO PARA'): 'SANTA IZABEL DO PARA',
         ('MG', 'BRASOPOLIS'): 'BRAZOPOLIS', ('RS', 'SANTANA DO LIVRAMENTO'): 'SANT ANA DO LIVRAMENTO', ('SC', 'PRESIDENTE CASTELO BRANCO'): 'PRESIDENTE CASTELLO BRANCO',
         ('PE', 'LAGOA DO ITAENGA'): 'LAGOA DE ITAENGA', ('PE', 'SAO CAITANO'): 'SAO CAETANO',
         # nomes antigos que aparecem nos anos anteriores
         ('CE', 'ITAPAGE'): 'ITAPAJE', ('PE', 'BELEM DE SAO FRANCISCO'): 'BELEM DO SAO FRANCISCO', ('MT', 'POXOREO'): 'POXOREU', ('RJ', 'PARATI'): 'PARATY',
         ('PA', 'ELDORADO DOS CARAJAS'): 'ELDORADO DO CARAJAS', ('PB', 'SAO SEBASTIAO DA LAGOA DE ROCA'): 'SAO SEBASTIAO DE LAGOA DE ROCA', ('PB', 'SERIDO'): 'SAO VICENTE DO SERIDO'}
def chave_cidade(nome):
    m = re.match(r'^(.*) - ([A-Z]{2})$', nome)
    if not m: return None
    uf, nk = m.group(2), norm(m.group(1)); nk = ALIAS.get((uf, nk), nk)
    return (uf, nk, mun[(uf, nk)]['nome'] if (uf, nk) in mun else m.group(1))

FLUXOS = (('imp', 'import'), ('exp', 'export'))

CACHE = os.environ.get('MACRO_CACHE')  # opcional: guarda a coleta do Comexstat para remontar sem baixar de novo
if CACHE and os.path.exists(CACHE):
    _c = json.load(open(CACHE)); brasil, tot, ufs, nomes, nac, porcid = (_c[x] for x in ('brasil', 'tot', 'ufs', 'nomes', 'nac', 'porcid'))
    cid = {tuple(k.split('|')): v for k, v in _c['cid'].items()}
    porcid = {f: {sh: {tuple(k.split('|')): v for k, v in d.items()} for sh, d in porcid[f].items()} for f in porcid}
else:
    # 1. Série mensal do Brasil desde 2021
    brasil = {}
    for fluxo, flow in FLUXOS:
        serie = {}
        for y in ANOS:
            for x in call('/general', {'flow': flow, 'monthDetail': True, 'period': {'from': f'{y}-01', 'to': f'{y}-12'}, 'filters': [], 'details': [], 'metrics': ['metricFOB']}):
                serie[f"{x['year']}-{x['monthNumber']}"] = round(float(x['metricFOB']))
            time.sleep(2)
        meses = [f'{y}-{m:02d}' for y in ANOS for m in range(1, 13) if (y < Y or m <= M)]
        brasil[fluxo] = {'meses': meses, 'serie': [serie.get(k, 0) for k in meses]}
    print('serie ok', flush=True)

    # 2. Por período: totais, estados, cidades, produtos e cidade x produto
    tot = {f: {} for f, _ in FLUXOS}
    ufs, cid, nomes = {}, {}, {}
    nac = {f: {} for f, _ in FLUXOS}
    porcid = {f: {} for f, _ in FLUXOS}
    for k, per in PER.items():
        for fluxo, flow in FLUXOS:
            s = 0
            for x in call('/general', {'flow': flow, 'monthDetail': False, 'period': per, 'filters': [], 'details': ['state'], 'metrics': ['metricFOB']}):
                v = round(float(x['metricFOB'])); s += v
                sg = UF_NOME.get(x['state'])
                if not sg: continue
                o = ufs.setdefault(sg, {'uf': sg, 'imp': {}, 'exp': {}})
                o[fluxo][k] = o[fluxo].get(k, 0) + v
            tot[fluxo][k] = s
            for x in call('/cities', {'flow': flow, 'monthDetail': False, 'period': per, 'filters': [], 'details': ['city'], 'metrics': ['metricFOB']}):
                c = chave_cidade(x['noMunMinsgUf'])
                if not c: continue
                o = cid.setdefault(c[:2], {'nome': c[2], 'uf': c[0], 'imp': {}, 'exp': {}})
                o[fluxo][k] = o[fluxo].get(k, 0) + round(float(x['metricFOB']))
            for x in call('/general', {'flow': flow, 'monthDetail': False, 'period': per, 'filters': [], 'details': ['heading'], 'metrics': ['metricFOB', 'metricKG']}):
                nac[fluxo].setdefault(x['headingCode'], {})[k] = [round(float(x['metricFOB'])), round(float(x['metricKG']))]
                nomes[x['headingCode']] = x['heading'].replace('\xa0', ' ')
            for x in call('/cities', {'flow': flow, 'monthDetail': False, 'period': per, 'filters': [], 'details': ['city', 'heading'], 'metrics': ['metricFOB']}):
                c = chave_cidade(x['noMunMinsgUf'])
                if not c: continue
                o = porcid[fluxo].setdefault(x['headingCode'], {}).setdefault(c[:2], {'cidade': c[2], 'uf': c[0]})
                o[k] = o.get(k, 0) + round(float(x['metricFOB']))
            time.sleep(2)
        print('periodo', k, 'ok', flush=True)
    if CACHE:
        json.dump({'brasil': brasil, 'tot': tot, 'ufs': ufs, 'nomes': nomes, 'nac': nac, 'cid': {'|'.join(k): v for k, v in cid.items()},
                   'porcid': {f: {sh: {'|'.join(k): v for k, v in d.items()} for sh, d in porcid[f].items()} for f in porcid}}, open(CACHE, 'w'))

# 3. Produtos em alta e em queda para cada ano selecionável (2022 em diante)
anos, produtos, usados = [], {}, set()
for y in ANOS[1:]:
    cur = str(y); ant = str(y - 1) if y < Y else f'{Y - 1}ytd'
    anos.append({'ano': y, 'cur': cur, 'ant': ant, 'rot_cur': ROT[cur], 'rot_ant': ROT[ant]})
    produtos[cur] = {}
    for fluxo, _ in FLUXOS:
        lista = []
        for sh4, o in nac[fluxo].items():
            v, kg = o.get(cur, [0, 0]); va, kga = o.get(ant, [0, 0])
            if max(v, va) < 30e6: continue
            lista.append((v - va, sh4, v, va, kg, kga))
        lista.sort(reverse=True)
        esc = [x for x in lista if x[0] > 0][:30] + [x for x in lista if x[0] < 0][-12:]
        out = []
        for g, sh4, v, va, kg, kga in esc:
            cs = [c for c in porcid[fluxo].get(sh4, {}).values() if c.get(cur, 0) > 0 or c.get(ant, 0) > 0]
            cs.sort(key=lambda c: -c.get(cur, 0))
            out.append({'sh4': sh4, 'v': v, 'v_ant': va, 'kg': kg, 'kg_ant': kga, 'n_cidades': sum(1 for c in cs if c.get(cur, 0) > 0),
                        'cidades': [{'cidade': c['cidade'], 'uf': c['uf'], 'v': c.get(cur, 0), 'v_ant': c.get(ant, 0)} for c in cs[:15]]})
            usados.add(sh4)
        produtos[cur][fluxo] = out
print('produtos ok', flush=True)

# 4. Empresas (base da Receita, se já gerada)
emp, emp_cols = {}, []
pe = os.path.join(RAIZ, 'data', 'macro_empresas.csv')
siafi = {r['siafi_id']: r for r in mun.values()}
if os.path.exists(pe):
    rd = csv.DictReader(open(pe)); emp_cols = [c for c in rd.fieldnames if c not in ('uf', 'siafi')]
    for r in rd:
        m = siafi.get(r['siafi'].lstrip('0')) or siafi.get(r['siafi'])
        if m: emp[m['codigo_ibge']] = r

# 5. macro_cidades.csv: todos os municípios com coordenadas
pk = list(PER)
cols = ['ibge', 'cidade', 'uf', 'lat', 'lon', 'capital'] + [f'{f}_{k}' for f, _ in FLUXOS for k in pk] + emp_cols
with open(os.path.join(RAIZ, 'data', 'macro_cidades.csv'), 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(cols)
    for (uf, nk), m in sorted(mun.items(), key=lambda x: x[1]['codigo_ibge']):
        c = cid.get((uf, nk), {'imp': {}, 'exp': {}}); e = emp.get(m['codigo_ibge'], {})
        w.writerow([m['codigo_ibge'], m['nome'], uf, round(float(m['latitude']), 3), round(float(m['longitude']), 3), m['capital']]
                   + [c[fl].get(k, 0) for fl, _ in FLUXOS for k in pk] + [e.get(x, '') for x in emp_cols])
print('cidades do Comexstat sem coordenada', sum(1 for k in cid if k not in mun), [cid[k]['nome'] + '/' + k[0] for k in cid if k not in mun], flush=True)

serie_emp = []
ps = os.path.join(RAIZ, 'data', 'macro_empresas_serie.csv')
if os.path.exists(ps): serie_emp = [{k: (int(v) if k != 'mes' else v) for k, v in r.items()} for r in csv.DictReader(open(ps))]

out = {'atualizado': up['updated'], 'ano': Y, 'mes': M, 'periodos': ROT, 'anos': anos,
       'brasil': brasil, 'totais': tot, 'ufs': sorted(ufs.values(), key=lambda u: -u['imp'].get(str(Y), 0)),
       'nomes': {k: nomes[k] for k in sorted(usados)}, 'produtos': produtos, 'empresas_serie': serie_emp}
json.dump(out, open(os.path.join(RAIZ, 'analise', 'macro_br.json'), 'w'), ensure_ascii=False, separators=(',', ':'))

# 6. Contorno dos estados com sigla, coordenadas com 2 casas
g = json.load(open(UFJSON))
def arred(c):
    return [arred(x) for x in c] if isinstance(c[0], list) else [round(c[0], 2), round(c[1], 2)]
for ft in g['features']:
    if 'uf' not in ft['properties']:
        ft['properties'] = {'uf': UF_COD.get(str(ft['properties'].get('codarea')), '')}
    ft['geometry']['coordinates'] = arred(ft['geometry']['coordinates'])
json.dump(g, open(os.path.join(RAIZ, 'analise', 'br_ufs.json'), 'w'), separators=(',', ':'))
print('FIM', os.path.getsize(os.path.join(RAIZ, 'analise', 'macro_br.json')), os.path.getsize(os.path.join(RAIZ, 'data', 'macro_cidades.csv')), flush=True)
