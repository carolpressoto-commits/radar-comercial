# Fábricas do Brasil para a busca de empresa da Visão geral.
# Fonte: cadastro aberto de CNPJ da Receita Federal (mês mais recente).
# Filtro: estabelecimento ativo de empresa de porte "demais" (médio e grande), todas as UFs, com atividade principal
# na indústria de transformação (CNAE 10 a 33), no comércio atacadista e distribuição (CNAE 46, menos representantes
# comerciais 461) ou no comércio de autopeças (4530). No comércio, só empresas com capital social de R$ 1 mi ou mais (filtro aplicado depois, para o arquivo caber no celular).
# Uso: python3 build_fabricas_br.py <pasta_saida> <pasta_trabalho>
import csv, io, os, re, subprocess, sys, time, zipfile
from concurrent.futures import ThreadPoolExecutor

OUT, WORK = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True); os.makedirs(WORK, exist_ok=True)
T = 'gn672Ad4CF8N6TK'; DAV = 'https://arquivos.receitafederal.gov.br/public.php/webdav/Dados/Cadastros/CNPJ/'
lst = subprocess.run(['curl', '-s', '-m', '60', '-X', 'PROPFIND', '-u', T + ':', '-H', 'Depth: 1', DAV], capture_output=True, text=True).stdout
mes = sorted(set(re.findall(r'/CNPJ/(\d{4}-\d{2})/', lst)))[-1]; base = DAV + mes + '/'
print('CNPJ mes', mes, flush=True)

def size(name):
    for k in range(8):
        h = subprocess.run(['curl', '-sI', '-m', '60', '-u', T + ':', base + name], capture_output=True, text=True).stdout
        m = re.search(r'(?i)content-length:\s*(\d+)', h)
        if m: return int(m.group(1))
        time.sleep(5 * (k + 1))
    raise RuntimeError('Sem tamanho para ' + name)

def baixa(name, partes=12):
    dest = WORK + '/' + name; tot = size(name)
    if os.path.exists(dest) and os.path.getsize(dest) == tot: return dest
    ch = (tot + partes - 1) // partes
    def parte(i):
        a = i * ch; b = min(tot - 1, a + ch - 1); fp = f'{dest}.p{i:02d}'
        for _ in range(15):
            have = os.path.getsize(fp) if os.path.exists(fp) else 0
            if have == b - a + 1: return
            if have > b - a + 1: os.remove(fp); have = 0
            subprocess.run(f"curl -s -u '{T}:' -r {a + have}-{b} '{base}{name}' >> '{fp}'", shell=True)
        raise SystemExit('falha baixando ' + name)
    with ThreadPoolExecutor(partes) as ex: list(ex.map(parte, range(partes)))
    with open(dest, 'wb') as o:
        for i in range(partes):
            fp = f'{dest}.p{i:02d}'; o.write(open(fp, 'rb').read()); os.remove(fp)
    zipfile.ZipFile(dest).testzip()
    print('baixado', name, round(tot / 1e6), 'MB', flush=True)
    return dest

def linhas(zp):
    z = zipfile.ZipFile(zp)
    for n in z.namelist():
        with z.open(n) as f:
            yield from csv.reader(io.TextIOWrapper(f, encoding='latin-1', newline=''), delimiter=';', quotechar='"')

csv.field_size_limit(10 ** 7)
mun = {r[0]: r[1].strip().title() for r in linhas(baixa('Municipios.zip', 1))}
cn = {r[0]: r[1].strip() for r in linhas(baixa('Cnaes.zip', 1))}

def alvo(c):
    if len(c) != 7: return False
    return '10' <= c[:2] <= '33' or (c[:2] == '46' and c[:3] != '461') or c[:4] == '4530'

# Empresas de porte "demais" primeiro, para filtrar os estabelecimentos sem guardar o país inteiro na memória
emp = {}
for i in range(10):
    zp = baixa(f'Empresas{i}.zip')
    for r in linhas(zp):
        if len(r) >= 6 and r[5] == '05': emp[r[0]] = (r[1].strip(), r[4])
    os.remove(zp); print('emp', i, len(emp), flush=True)

est = []
for i in range(10):
    zp = baixa(f'Estabelecimentos{i}.zip')
    for r in linhas(zp):
        if len(r) < 23 or r[5] != '02' or r[0] not in emp: continue
        c = r[11]
        if not alvo(c): continue
        est.append((r[0], r[1], r[2], r[3], r[4].strip(), r[10][:4], c, r[19], r[20], r[17].strip().title()))
    os.remove(zp); print('estab', i, len(est), flush=True)
bas = {e[0] for e in est}; emp = {k: v for k, v in emp.items() if k in bas}

FIXP = {'Italia': 'Itália', 'Franca': 'França', 'Suica': 'Suíça', 'Japao': 'Japão', 'China, República Popular': 'China', 'Suecia': 'Suécia', 'Canada': 'Canadá', 'Austria': 'Áustria', 'Belgica': 'Bélgica', 'Mexico': 'México', 'Coreia Republica Da': 'Coreia do Sul', 'Virgens, Ilhas (Britanicas)': 'Ilhas Virgens Britânicas', 'Panama': 'Panamá', 'India': 'Índia', 'Australia': 'Austrália', 'Finlandia': 'Finlândia', 'Cayman,Ilhas': 'Ilhas Cayman', 'Emirados Arabes Unidos': 'Emirados Árabes Unidos', 'Países Baixos (Holanda)': 'Países Baixos', 'Hong-Kong': 'Hong Kong'}
paisrfb = {r[0]: FIXP.get(r[1].strip().title(), r[1].strip().title()) for r in linhas(baixa('Paises.zip', 1))}
estr = {}
for i in range(10):
    zp = baixa(f'Socios{i}.zip')
    for r in linhas(zp):
        if len(r) < 7 or r[0] not in emp: continue
        p = r[6].strip()
        if r[1] == '3' or (p and p not in ('105', '0', '000')):
            estr.setdefault(r[0], paisrfb.get(p, '') if p else '')
    os.remove(zp)
print('socio estrangeiro', len(estr), flush=True)

usados = set(); n = 0
with open(OUT + '/fabricas_br.txt', 'w') as f:
    f.write('\t'.join(['uf', 'cidade', 'cnpj', 'razao_social', 'nome_fantasia', 'tipo', 'capital_social', 'cnae', 'desde', 'bairro', 'capital_origem', 'pais_socio']) + '\n')
    for e in est:
        if e[0] not in emp: continue
        cap = round(float(emp[e[0]][1].replace(',', '.') or 0))
        cnpj = f"{e[0][:2]}.{e[0][2:5]}.{e[0][5:8]}/{e[1]}-{e[2]}"
        row = [e[7], mun.get(e[8], ''), cnpj, emp[e[0]][0], e[4], 'Matriz' if e[3] == '1' else 'Filial', cap, e[6], e[5], e[9], 'Multinacional' if e[0] in estr else 'Brasileira', estr.get(e[0], '')]
        f.write('\t'.join(str(x).replace('\t', ' ').replace('\n', ' ') for x in row) + '\n'); usados.add(e[6]); n += 1
with open(OUT + '/fabricas_cnaes.txt', 'w') as f:
    f.write('cnae\tdescricao\n')
    for k in sorted(usados): f.write(f"{k}\t{cn.get(k, '')}\n")
print('FIM', mes, 'fabricas', n, flush=True)
