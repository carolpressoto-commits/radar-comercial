"""Sinais de mercado, Brasil inteiro (Prospecção > Sinais) e pontos de entrada por estado (Mercado > Rotas).
Gera, em data/:
  alertas_br.csv     mesmas regras e colunas de alertas.csv (SP), para todos os municípios, mais uf e ibge.
                     CRESCIMENTO, CARGA NOVA e QUEDA por cidade e SH4; NOVA ORIGEM por cidade, SH4 e país; ACELERAÇÃO por cidade e setor
                     (últimos 3 meses contra os mesmos meses do ano anterior, série de br_mensal.txt).
                     Motivo provável: participação da cidade no estado nesse item e aberturas de empresas do setor na cidade (fabricas_br.txt).
  logistica_br.csv   importação por estado, setor, via e URF de despacho (Comexstat /general), jan..M de Y e Y-1.
Depende de br_fatos.txt, br_mun.txt, br_mensal.txt e br_sh4.json (scripts/build_cidades_br.py).
Uso: python3 scripts/build_alertas_br.py [ano] [mes_fim]"""
import csv, json, subprocess, sys, time, os, re
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(RAIZ, 'data')
meta = json.load(open(os.path.join(OUT, 'meta.json')))
Y = int(sys.argv[1]) if len(sys.argv) > 1 else int(meta['ano'])
M = int(sys.argv[2]) if len(sys.argv) > 2 else int(meta['mes_fim'])
API = 'https://api-comexstat.mdic.gov.br'
CRESC_PCT, CRESC_MIN, NOVA_MIN, ACEL_PCT, ACEL_MIN, ORIG_MIN, QUEDA_PCT, QUEDA_MIN = 0.30, 1_000_000, 500_000, 0.30, 1_000_000, 500_000, 0.30, 1_000_000
MAX_TOTAL, MAX_TIPO_SETOR = 750, 25  # cota por tipo e setor, para um setor grande (petróleo, adubos) não esconder os outros
SET = {'A': 'Automotivo', 'C': 'Consumo', 'F': 'Farmacêutico', 'H': 'Hi tech', 'I': 'Industrial', 'O': 'Outros'}
UFN = {'Acre': 'AC', 'Alagoas': 'AL', 'Amazonas': 'AM', 'Amapá': 'AP', 'Bahia': 'BA', 'Ceará': 'CE', 'Distrito Federal': 'DF', 'Espírito Santo': 'ES', 'Goiás': 'GO', 'Maranhão': 'MA', 'Minas Gerais': 'MG', 'Mato Grosso do Sul': 'MS', 'Mato Grosso': 'MT', 'Pará': 'PA', 'Paraíba': 'PB', 'Pernambuco': 'PE', 'Piauí': 'PI', 'Paraná': 'PR', 'Rio de Janeiro': 'RJ', 'Rio Grande do Norte': 'RN', 'Rondônia': 'RO', 'Roraima': 'RR', 'Rio Grande do Sul': 'RS', 'Santa Catarina': 'SC', 'Sergipe': 'SE', 'São Paulo': 'SP', 'Tocantins': 'TO'}

def sector(sh4):
    s = str(sh4).zfill(4); ch = int(s[:2]); h = int(s)
    if ch == 30: return 'F'
    if h in {8471, 8473, 8517, 8523, 8541, 8542}: return 'H'
    if ch == 87 or h in {4011, 4013, 7007, 8407, 8408, 8409, 8511, 8512}: return 'A'
    if ch in (16, 17, 18, 19, 20, 21, 22, 33, 34, 42, 61, 62, 64, 94, 95, 96) or h in {8509, 8510, 8516, 8518, 8519, 8521, 8527, 8528, 2309, 4818}: return 'C'
    if ch in (39, 40, 73, 82, 83, 90, 84, 85): return 'I'
    return 'O'
def setor_cnae(c):
    c = str(c).zfill(7); d = c[:2]; cl = c[:4]
    if d == '21' or cl == '4644': return 'F'
    if cl in ('2610', '2621', '2622', '2631', '2632', '2640', '4651', '4652'): return 'H'
    if d == '29' or cl == '2211' or c in ('4530701', '4530702'): return 'A'
    if d in ('10', '11', '13', '14', '15', '31', '32') or cl in ('2062', '2063', '1742', '4637', '4639', '4641', '4642', '4643', '4646', '4649'): return 'C'
    if d in ('22', '24', '25', '26', '27', '28') or cl[:3] == '466': return 'I'
    return 'O'
def post(path, body):
    for i in range(8):
        r = subprocess.run(['curl', '-s', '-m', '600', '-X', 'POST', API + path + '?language=pt', '-H', 'Content-Type: application/json', '-H', 'Accept: application/json', '-d', json.dumps(body)], capture_output=True, text=True)
        try: return json.loads(r.stdout)['data']['list']
        except Exception: time.sleep(15 * (i + 1))
    raise SystemExit('Comexstat falhou: ' + json.dumps(body)[:200])

# ---------- pontos de entrada por estado ----------
L = {}
for y in (Y, Y - 1):
    for x in post('/general', {"flow": "import", "monthDetail": False, "period": {"from": f"{y}-01", "to": f"{y}-{M:02d}"}, "details": ["state", "via", "urf", "heading"], "metrics": ["metricFOB", "metricKG"]}):
        uf = UFN.get(x['state'])
        if not uf: continue
        o = L.setdefault((uf, SET[sector(x['headingCode'])], x['via'], x['urf']), [0, 0, 0, 0]); j = 0 if y == Y else 1
        o[j] += round(float(x['metricFOB'])); o[2 + j] += round(float(x['metricKG']))
    print('logística', y, len(L), flush=True); time.sleep(3)
with open(os.path.join(OUT, 'logistica_br.csv'), 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['uf', 'setor', 'via', 'urf', 'fob_2026', 'fob_2025', 'kg_2026', 'kg_2025'])
    for k, o in sorted(L.items()):
        if o[0] or o[1]: w.writerow(list(k) + o)

# ---------- sinais ----------
MUN = {r['ibge']: r for r in csv.DictReader(open(os.path.join(OUT, 'br_mun.txt')), delimiter='\t')}
NOME = {(r['nome'].upper(), r['uf']): k for k, r in MUN.items()}
SH = json.load(open(os.path.join(OUT, 'br_sh4.json')))
def nome_sh(s):
    t = SH.get(s, s); return t if t[:2].isupper() else t[:1].lower() + t[1:]
fat = [r for r in csv.DictReader(open(os.path.join(OUT, 'br_fatos.txt')), delimiter='\t') if r['fluxo'] == 'imp' and len(r['sh4']) == 4]
# país principal e novas origens por cidade e SH4 (consulta cidade x SH4 x país, por grupo de capítulos)
CAPS = [f'{c:02d}' for c in range(1, 98) if c != 77]
SOLO = {'84', '85', '87', '27', '29', '30', '39', '38', '31', '72', '90', '28', '73', '40', '10', '12', '26'}
GR = [[c] for c in CAPS if c in SOLO]; rs = [c for c in CAPS if c not in SOLO]; GR += [rs[i:i + 8] for i in range(0, len(rs), 8)]
import unicodedata
def norm(s): return unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().upper().replace("'", ' ').replace('-', ' ').replace('  ', ' ').strip()
IDX = {(norm(r['nome']), r['uf']): k for k, r in MUN.items()}
AL = {('EMBU', 'SP'): 'EMBU DAS ARTES', ('MOJI MIRIM', 'SP'): 'MOGI MIRIM', ('PARATI', 'RJ'): 'PARATY', ('SANTANA DO LIVRAMENTO', 'RS'): 'SANT ANA DO LIVRAMENTO', ('PICARRAS', 'SC'): 'BALNEARIO PICARRAS', ('ITAPAGE', 'CE'): 'ITAPAJE', ('BRASOPOLIS', 'MG'): 'BRAZOPOLIS', ('SANTA ISABEL DO PARA', 'PA'): 'SANTA IZABEL DO PARA'}
def ibge(mun):
    if ' - ' not in mun: return None
    n, uf = mun.rsplit(' - ', 1); n = norm(n); uf = uf.strip(); n = AL.get((n, uf), n)
    return IDX.get((n, uf))
import pickle
CACHE = f'/tmp/radar_alertas_paises_{Y}_{M}.pkl'
P = pickle.load(open(CACHE, 'rb')) if os.path.exists(CACHE) else {}
for y in ([] if P else (Y, Y - 1)):
    for g in GR:
        for x in post('/cities', {"flow": "import", "monthDetail": False, "period": {"from": f"{y}-01", "to": f"{y}-{M:02d}"}, "filters": [{"filter": "chapter", "values": g}], "details": ["city", "heading", "country"], "metrics": ["metricFOB"]}):
            c = ibge(x.get('noMunMinsgUf') or '')
            if not c: continue
            o = P.setdefault((c, x['headingCode'], x['country']), [0, 0]); o[0 if y == Y else 1] += round(float(x['metricFOB']))
        time.sleep(1)
    print('países', y, len(P), flush=True)
pickle.dump(P, open(CACHE, 'wb'))
principal = {}
for (c, s, pa), (a, b) in P.items():
    if a > principal.get((c, s), ('', 0))[1]: principal[(c, s)] = (pa, a)

PREP = {'da': ['Alemanha', 'China', 'Itália', 'França', 'Espanha', 'Suíça', 'Índia', 'Coreia', 'Argentina', 'Áustria', 'Bélgica', 'Suécia', 'Polônia', 'Tailândia', 'Malásia', 'Indonésia', 'Turquia', 'Irlanda', 'Finlândia', 'Dinamarca', 'Noruega', 'Hungria', 'República', 'Rússia', 'Colômbia', 'Bolívia', 'Venezuela', 'Austrália', 'África', 'Nova Zelândia', 'Romênia', 'Eslováquia', 'Eslovênia', 'Croácia', 'Grécia', 'Arábia', 'Bulgária', 'Lituânia', 'Letônia', 'Estônia', 'Ucrânia', 'Sérvia', 'Tunísia', 'Jordânia', 'Costa Rica', 'Guatemala', 'Nicarágua', 'Jamaica', 'Guiana'],
        'dos': ['Estados Unidos', 'Países Baixos', 'Emirados'],
        'do': ['Japão', 'México', 'Canadá', 'Chile', 'Peru', 'Uruguai', 'Paraguai', 'Reino Unido', 'Vietnã', 'Paquistão', 'Egito', 'Marrocos', 'Equador', 'Catar', 'Kuwait', 'Líbano', 'Irã', 'Iraque', 'Sri Lanka', 'Camboja', 'Bangladesh', 'Panamá', 'Taiti', 'Laos', 'Nepal', 'Cazaquistão', 'Omã']}
def de(pais):
    for pr, l in PREP.items():
        if any(pais.startswith(x) for x in l): return pr + ' ' + pais
    return 'de ' + pais
def usd(v):
    if v >= 1e9: return 'US$ ' + f'{v / 1e9:.1f}'.replace('.', ',') + ' bi'
    if v >= 1e6: return 'US$ ' + f'{v / 1e6:.1f}'.replace('.', ',') + ' mi'
    return 'US$ ' + f'{v / 1e3:.0f}' + ' mil'
def pct(v): return f'{v * 100:.0f}%'
MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

A = []  # tipo, cidade, setor, sh4, pais, fob_atual, fob_anterior, variacao_pct, texto, uf, ibge
for r in fat:
    c = r['ibge']; m = MUN.get(c)
    if not m: continue
    s = r['sh4']; cur, prev = int(r['fob_a']), int(r['fob_b']); d = nome_sh(s); st = SET[sector(s)]; cid = m['nome']
    pp = principal.get((c, s))
    if prev > 0 and cur > CRESC_MIN and cur / prev - 1 > CRESC_PCT:
        A.append(['CRESCIMENTO', cid, st, s, pp[0] if pp else '', cur, prev, round((cur / prev - 1) * 100, 1), f"{cid} ({m['uf']}): importação de {d} ({s}) subiu {pct(cur / prev - 1)} no ano, {usd(cur)}" + (f"; principal origem: {pp[0]}." if pp else '.'), m['uf'], c])
    elif prev == 0 and cur > NOVA_MIN:
        A.append(['CARGA NOVA', cid, st, s, pp[0] if pp else '', cur, 0, '', f"{cid} ({m['uf']}): começou a importar {d} ({s}) em {Y}, {usd(cur)} no ano, sem registro no mesmo período de {Y - 1}" + (f"; vem principalmente {de(pp[0])}." if pp else '.'), m['uf'], c])
    if prev >= QUEDA_MIN and cur / prev - 1 <= -QUEDA_PCT:
        A.append(['QUEDA', cid, st, s, '', cur, prev, round((cur / prev - 1) * 100, 1), f"{cid} ({m['uf']}): importação de {d} ({s}) caiu {pct(1 - cur / prev)} no ano, de {usd(prev)} para {usd(cur)}.", m['uf'], c])
for (c, s, pa), (cur, prev) in P.items():
    m = MUN.get(c)
    if not m or prev or cur <= ORIG_MIN or pa in ('Não Declarados', 'Não Definido'): continue
    A.append(['NOVA ORIGEM', m['nome'], SET[sector(s)], s, pa, cur, 0, '', f"{m['nome']} ({m['uf']}): passou a importar {nome_sh(s)} ({s}) {de(pa)} em {Y}, {usd(cur)} no ano, origem sem registro no mesmo período de {Y - 1}.", m['uf'], c])
# aceleração: últimos 3 meses contra os mesmos do ano anterior, por cidade e setor
ag = {}
mc = [f"{Y}-{k:02d}" for k in range(max(1, M - 2), M + 1)]; ma = [f"{Y - 1}-{k:02d}" for k in range(max(1, M - 2), M + 1)]
for r in csv.DictReader(open(os.path.join(OUT, 'br_mensal.txt')), delimiter='\t'):
    if r['fluxo'] != 'imp' or not r['ibge']: continue
    y0, m0 = map(int, r['ini'].split('-')); vals = [int(v) for v in r['fob'].split()]
    for i, v in enumerate(vals):
        t = m0 - 1 + i; mes = f"{y0 + t // 12}-{t % 12 + 1:02d}"
        a = ag.setdefault((r['ibge'], r['setor']), [0, 0])
        if mes in mc: a[0] += v
        elif mes in ma: a[1] += v
per = f"{MES[max(1, M - 2) - 1]} a {MES[M - 1]}"
for (c, sk), (cur, prev) in ag.items():
    m = MUN.get(c)
    if m and prev > 0 and cur >= ACEL_MIN and cur / prev - 1 > ACEL_PCT:
        st = SET[sk]
        A.append(['ACELERAÇÃO', m['nome'], st, '', '', cur, prev, round((cur / prev - 1) * 100, 1), f"{m['nome']} ({m['uf']}): importação de {st.lower()} acelerou {pct(cur / prev - 1)} de {per} contra o mesmo período de {Y - 1}, {usd(cur)} nos três meses.", m['uf'], c])

# motivo provável: participação no estado e aberturas recentes do setor na cidade
tot_uf = {}
for r in fat:
    m = MUN.get(r['ibge'])
    if not m: continue
    t = tot_uf.setdefault((m['uf'], r['sh4']), [0, 0]); t[0] += int(r['fob_a']); t[1] += int(r['fob_b'])
ab = {}; ativos = {}
for e in csv.DictReader(open(os.path.join(OUT, 'fabricas_br.txt')), delimiter='\t'):
    c = IDX.get((norm(e['cidade']), e['uf']))
    if not c: continue
    k = (c, SET[setor_cnae(e['cnae'])]); ativos[k] = ativos.get(k, 0) + 1
    if str(e['desde']) >= str(Y - 1): ab.setdefault(k, []).append(e)
def nm(e):
    t = (e['nome_fantasia'] or e['razao_social']).strip(); return t.title() if t.isupper() else t
def brl(v): return 'R$ ' + (f'{v / 1e9:.1f} bi' if v >= 1e9 else f'{v / 1e6:.0f} mi' if v >= 1e6 else f'{v / 1e3:.0f} mil').replace('.', ',')
def motivo(a):
    tipo, cid, st, s, _, cur, prev = a[:7]; uf, c = a[9], a[10]; partes = []
    if s and (uf, s) in tot_uf:
        ta, tb = tot_uf[(uf, s)]
        if ta and tb:
            sc, sp = cur / ta, prev / tb
            if abs(sc - sp) >= 0.03: partes.append(f"{cid} passou a responder por {sc * 100:.0f}% da importação de {uf} nesse item (era {sp * 100:.0f}%).")
    if tipo != 'QUEDA' and st != 'Outros':
        ent = sorted(ab.get((c, st), []), key=lambda e: -int(e['capital_social'] or 0))
        if ent and int(ent[0]['capital_social'] or 0) >= 10_000_000:
            e = ent[0]; partes.append(f"Possível motivo: {nm(e)} abriu {'matriz' if e['tipo'] == 'Matriz' else 'filial'} em {cid} em {e['desde']} (capital de {brl(int(e['capital_social']))}).")
        n, at = len(ent), ativos.get((c, st), 0)
        if n >= 5 and at and n / at >= 0.15: partes.append(f"{n} empresas de {st.lower()} de médio e grande porte abriram unidade em {cid} desde {Y - 1} ({n / at * 100:.0f}% das ativas).")
    return ' '.join(partes)
cont = {}
for a in A: cont[a[0]] = cont.get(a[0], 0) + 1
A.sort(key=lambda a: -max(a[5], a[6]))
usados = {}; sel = []
for a in A:
    k = (a[0], a[2])
    if usados.get(k, 0) < MAX_TIPO_SETOR: sel.append(a); usados[k] = usados.get(k, 0) + 1
sel = sel[:MAX_TOTAL]
with open(os.path.join(OUT, 'alertas_br.csv'), 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['tipo', 'cidade', 'setor', 'sh4', 'pais', 'fob_atual', 'fob_anterior', 'variacao_pct', 'texto', 'motivo', 'uf', 'ibge'])
    for a in sel: w.writerow(a[:9] + [motivo(a), a[9], a[10]])
print('Sinais encontrados por tipo:', cont, '· no arquivo:', len(sel))
