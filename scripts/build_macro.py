# Cenário macro do Brasil para a aba "Cenário macro".
# Fontes: Comexstat (MDIC), API pública; IBGE (contorno dos estados); municípios com coordenadas (kelvins/municipios-brasileiros).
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
    raise SystemExit('Comexstat falhou: ' + path)

def norm(s):
    s = unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().upper()
    return re.sub(r'[^A-Z0-9]+', ' ', s).strip()

up = json.loads(subprocess.run(['curl', '-s', '-m', '60', API + '/general/dates/updated'], capture_output=True, text=True).stdout)['data']
Y, M = int(up['year']), int(up['monthNumber'])
per = lambda y: {'from': f'{y}-01', 'to': f'{y}-{M:02d}'}
print('Comexstat até', Y, M, flush=True)

UF_COD = {'11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO', '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL', '28': 'SE', '29': 'BA', '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP', '41': 'PR', '42': 'SC', '43': 'RS', '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF'}
UF_NOME = {'Rondônia': 'RO', 'Acre': 'AC', 'Amazonas': 'AM', 'Roraima': 'RR', 'Pará': 'PA', 'Amapá': 'AP', 'Tocantins': 'TO', 'Maranhão': 'MA', 'Piauí': 'PI', 'Ceará': 'CE', 'Rio Grande do Norte': 'RN', 'Paraíba': 'PB', 'Pernambuco': 'PE', 'Alagoas': 'AL', 'Sergipe': 'SE', 'Bahia': 'BA', 'Minas Gerais': 'MG', 'Espírito Santo': 'ES', 'Rio de Janeiro': 'RJ', 'São Paulo': 'SP', 'Paraná': 'PR', 'Santa Catarina': 'SC', 'Rio Grande do Sul': 'RS', 'Mato Grosso do Sul': 'MS', 'Mato Grosso': 'MT', 'Goiás': 'GO', 'Distrito Federal': 'DF'}

# Municípios com coordenadas
mun = {}
for r in csv.DictReader(open(MUNCSV, encoding='utf-8')):
    uf = UF_COD.get(r['codigo_uf'])
    if uf: mun[(uf, norm(r['nome']))] = r

# 1. Brasil: totais e série mensal
brasil = {}
for fluxo, flow in (('imp', 'import'), ('exp', 'export')):
    serie = {}
    for y in (Y - 1, Y):
        for x in call('/general', {'flow': flow, 'monthDetail': True, 'period': {'from': f'{y}-01', 'to': f'{y}-12'}, 'filters': [], 'details': [], 'metrics': ['metricFOB']}):
            serie[f"{x['year']}-{x['monthNumber']}"] = round(float(x['metricFOB']))
        time.sleep(3)
    meses = [f'{y}-{m:02d}' for y in (Y - 1, Y) for m in range(1, 13) if (y < Y or m <= M)]
    s = [serie.get(k, 0) for k in meses]
    brasil[fluxo] = {'ytd': sum(s[12:]), 'ytd_ant': sum(s[:M]), 'meses': meses, 'serie': s}
print('brasil ok', flush=True)

# 2. Estados
ufs = {}
for fluxo, flow in (('imp', 'import'), ('exp', 'export')):
    for y in (Y, Y - 1):
        for x in call('/general', {'flow': flow, 'monthDetail': False, 'period': per(y), 'filters': [], 'details': ['state'], 'metrics': ['metricFOB']}):
            sg = UF_NOME.get(x['state'])
            if not sg: continue
            o = ufs.setdefault(sg, {'uf': sg, 'imp': [0, 0], 'exp': [0, 0]})
            o[fluxo][0 if y == Y else 1] += round(float(x['metricFOB']))
        time.sleep(3)
print('ufs ok', len(ufs), flush=True)

# 3. Cidades: totais
cid = {}
falta = set()
ALIAS = {('SP', 'EMBU'): 'EMBU DAS ARTES', ('SC', 'PICARRAS'): 'BALNEARIO PICARRAS', ('PA', 'SANTA ISABEL DO PARA'): 'SANTA IZABEL DO PARA',
         ('MG', 'BRASOPOLIS'): 'BRAZOPOLIS', ('RS', 'SANTANA DO LIVRAMENTO'): 'SANT ANA DO LIVRAMENTO', ('SC', 'PRESIDENTE CASTELO BRANCO'): 'PRESIDENTE CASTELLO BRANCO',
         ('PE', 'LAGOA DO ITAENGA'): 'LAGOA DE ITAENGA', ('PE', 'SAO CAITANO'): 'SAO CAETANO'}
def chave_cidade(nome):
    m = re.match(r'^(.*) - ([A-Z]{2})$', nome)
    if not m: return None
    uf, nk = m.group(2), norm(m.group(1)); nk = ALIAS.get((uf, nk), nk)
    nome_ok = mun[(uf, nk)]['nome'] if (uf, nk) in mun else m.group(1)
    return (uf, nk, nome_ok)
for fluxo, flow in (('imp', 'import'), ('exp', 'export')):
    for y in (Y, Y - 1):
        for x in call('/cities', {'flow': flow, 'monthDetail': False, 'period': per(y), 'filters': [], 'details': ['city'], 'metrics': ['metricFOB']}):
            k = chave_cidade(x['noMunMinsgUf'])
            if not k: continue
            o = cid.setdefault(k[:2], {'nome': k[2], 'uf': k[0], 'imp': [0, 0], 'exp': [0, 0]})
            o[fluxo][0 if y == Y else 1] += round(float(x['metricFOB']))
        time.sleep(3)
print('cidades ok', len(cid), flush=True)

# 4. Produtos (SH4): Brasil e por cidade
prods = {}
for fluxo, flow in (('imp', 'import'), ('exp', 'export')):
    nac = {}; nomes = {}
    for y in (Y, Y - 1):
        for x in call('/general', {'flow': flow, 'monthDetail': False, 'period': per(y), 'filters': [], 'details': ['heading'], 'metrics': ['metricFOB', 'metricKG']}):
            o = nac.setdefault(x['headingCode'], [0, 0, 0, 0]); j = 0 if y == Y else 1
            o[j] += round(float(x['metricFOB'])); o[2 + j] += round(float(x['metricKG'])); nomes[x['headingCode']] = x['heading'].replace('\xa0', ' ')
        time.sleep(3)
    porcid = {}
    for y in (Y, Y - 1):
        for x in call('/cities', {'flow': flow, 'monthDetail': False, 'period': per(y), 'filters': [], 'details': ['city', 'heading'], 'metrics': ['metricFOB']}):
            k = chave_cidade(x['noMunMinsgUf'])
            if not k: continue
            o = porcid.setdefault(x['headingCode'], {}).setdefault(k[:2], [k[2], k[0], 0, 0])
            o[2 if y == Y else 3] += round(float(x['metricFOB']))
        time.sleep(3)
    lista = []
    for sh4, (v26, v25, k26, k25) in nac.items():
        if v26 < 30e6 and v25 < 30e6: continue
        cs = sorted(porcid.get(sh4, {}).values(), key=lambda c: -c[2])
        lista.append({'sh4': sh4, 'nome': nomes[sh4], 'v': v26, 'v_ant': v25, 'kg': k26, 'kg_ant': k25,
                      'cidades': [{'cidade': c[0], 'uf': c[1], 'v': c[2], 'v_ant': c[3]} for c in cs[:20] if c[2] > 0 or c[3] > 0],
                      'n_cidades': sum(1 for c in cs if c[2] > 0)})
    prods[fluxo] = sorted(lista, key=lambda p: -(p['v'] - p['v_ant']))
    print('produtos', fluxo, len(lista), flush=True)

# 5. Junta empresas (se a base da Receita já foi gerada)
emp = {}
pe = os.path.join(RAIZ, 'data', 'macro_empresas.csv')
siafi = {r['siafi_id']: r for r in mun.values()}
if os.path.exists(pe):
    for r in csv.DictReader(open(pe)):
        m = siafi.get(r['siafi'].lstrip('0')) or siafi.get(r['siafi'])
        if m: emp[m['codigo_ibge']] = r

# 6. Escreve macro_cidades.csv: todos os municípios com coordenadas
cols = ['ibge', 'cidade', 'uf', 'lat', 'lon', 'capital', 'imp', 'imp_ant', 'exp', 'exp_ant', 'ativos', 'ativos_ind', 'abertos_12m', 'abertos_12m_ind', 'baixados_12m', 'baixados_12m_ind', 'abertos_12m_ant', 'baixados_12m_ant']
n_sem = 0
with open(os.path.join(RAIZ, 'data', 'macro_cidades.csv'), 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(cols)
    for (uf, nk), m in sorted(mun.items(), key=lambda x: x[1]['codigo_ibge']):
        c = cid.get((uf, nk), {'imp': [0, 0], 'exp': [0, 0]})
        e = emp.get(m['codigo_ibge'], {})
        w.writerow([m['codigo_ibge'], m['nome'], uf, round(float(m['latitude']), 3), round(float(m['longitude']), 3), m['capital'],
                    c['imp'][0], c['imp'][1], c['exp'][0], c['exp'][1],
                    *[e.get(k, '') for k in cols[10:]]])
    n_sem = sum(1 for k in cid if k not in mun)
print('cidades do Comexstat sem coordenada', n_sem, [cid[k]['nome'] + '/' + k[0] for k in cid if k not in mun], flush=True)

# 7. Série de empresas do Brasil
serie_emp = []
ps = os.path.join(RAIZ, 'data', 'macro_empresas_serie.csv')
if os.path.exists(ps): serie_emp = [{k: (int(v) if k != 'mes' else v) for k, v in r.items()} for r in csv.DictReader(open(ps))]

out = {'atualizado': up['updated'], 'ano': Y, 'mes': M, 'periodo': f'jan a {MESES[M - 1]} de {Y}', 'periodo_ant': f'jan a {MESES[M - 1]} de {Y - 1}',
       'brasil': brasil, 'ufs': sorted(ufs.values(), key=lambda u: -u['imp'][0]),
       'produtos': {f: [p for p in v if p['v'] - p['v_ant'] > 0][:40] + [p for p in v if p['v'] - p['v_ant'] < 0][-15:] for f, v in prods.items()},
       'empresas_serie': serie_emp}
json.dump(out, open(os.path.join(RAIZ, 'analise', 'macro_br.json'), 'w'), ensure_ascii=False, separators=(',', ':'))

# 8. Contorno dos estados com sigla, coordenadas com 2 casas
g = json.load(open(UFJSON))
def arred(c):
    return [arred(x) for x in c] if isinstance(c[0], list) else [round(c[0], 2), round(c[1], 2)]
for ft in g['features']:
    ft['properties'] = {'uf': UF_COD.get(str(ft['properties'].get('codarea')), '')}
    ft['geometry']['coordinates'] = arred(ft['geometry']['coordinates'])
json.dump(g, open(os.path.join(RAIZ, 'analise', 'br_ufs.json'), 'w'), separators=(',', ':'))
print('FIM', os.path.getsize(os.path.join(RAIZ, 'analise', 'macro_br.json')), os.path.getsize(os.path.join(RAIZ, 'data', 'macro_cidades.csv')), flush=True)
