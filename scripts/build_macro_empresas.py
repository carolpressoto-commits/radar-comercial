# Aberturas e baixas de empresas por município, a partir do cadastro aberto de CNPJ (Receita Federal).
# Saída: data/macro_empresas.csv (por município) e data/macro_empresas_serie.csv (Brasil, por mês).
# Conta estabelecimentos (matriz e filiais). "Indústria" = CNAE principal 10 a 33.
# Uso: python3 build_macro_empresas.py <pasta_saida> <pasta_trabalho>
import csv, io, os, re, subprocess, sys, time, zipfile
from concurrent.futures import ThreadPoolExecutor
from collections import defaultdict

OUT, WORK = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True); os.makedirs(WORK, exist_ok=True)
T = 'gn672Ad4CF8N6TK'; DAV = 'https://arquivos.receitafederal.gov.br/public.php/webdav/Dados/Cadastros/CNPJ/'
lst = subprocess.run(['curl', '-s', '-m', '60', '-X', 'PROPFIND', '-u', T + ':', '-H', 'Depth: 1', DAV], capture_output=True, text=True).stdout
mes = sorted(set(re.findall(r'/CNPJ/(\d{4}-\d{2})/', lst)))[-1]; base = DAV + mes + '/'
print('CNPJ mes', mes, flush=True)
# Janela de 12 meses fechados antes do mês do arquivo
ay, am = int(mes[:4]), int(mes[5:])
def mesmenos(y, m, k):
    t = y * 12 + (m - 1) - k; return t // 12, t % 12 + 1
fy, fm = mesmenos(ay, am, 1)            # último mês fechado
iy, im = mesmenos(ay, am, 12)           # primeiro mês da janela de 12
py, pm = mesmenos(ay, am, 24)           # primeiro mês da janela anterior
fim = f'{fy}{fm:02d}99'; ini = f'{iy}{im:02d}00'; ini_ant = f'{py}{pm:02d}00'
print('janela', ini[:6], 'a', fim[:6], 'anterior desde', ini_ant[:6], flush=True)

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
# Por (uf, siafi): ativos hoje e, por ano civil, aberturas e baixas (total e indústria).
# Anos: 2021 até o ano do último mês fechado; o ano corrente vai até esse mês. O ano anterior também ganha a versão "ytd" (mesmos meses).
ANOS = list(range(2021, fy + 1))
mun = defaultdict(lambda: defaultdict(int))
serie = defaultdict(lambda: [0, 0, 0, 0])   # yyyymm -> aberturas, baixas, aberturas_ind, baixas_ind
ytd_mes = f'{fm:02d}'
def conta(o, pre, data, ind):
    y = int(data[:4])
    if y < 2021 or data[:6] > fim[:6]: return
    o[f'{pre}_{y}'] += 1
    if ind: o[f'{pre}i_{y}'] += 1
    if y == fy - 1 and data[4:6] <= ytd_mes:
        o[f'{pre}_{y}ytd'] += 1
        if ind: o[f'{pre}i_{y}ytd'] += 1
for i in range(10):
    zp = baixa(f'Estabelecimentos{i}.zip')
    for r in linhas(zp):
        if len(r) < 21: continue
        uf, cod = r[19], r[20]
        if uf == 'EX' or not cod: continue
        ind = len(r[11]) == 7 and '10' <= r[11][:2] <= '33'
        o = mun[(uf, cod)]
        sit, dsit, dini = r[5], r[6], r[10]
        if sit == '02':
            o['ativos'] += 1
            if ind: o['ativos_ind'] += 1
        if len(dini) == 8:
            conta(o, 'ab', dini, ind)
            if '20210101' <= dini <= fim: s = serie[dini[:6]]; s[0] += 1; s[2] += ind
        if sit == '08' and len(dsit) == 8:
            conta(o, 'bx', dsit, ind)
            if '20210101' <= dsit <= fim: s = serie[dsit[:6]]; s[1] += 1; s[3] += ind
    os.remove(zp); print('estab', i, len(mun), flush=True)

cols = ['ativos', 'ativos_ind'] + [f'{p}_{y}' for y in ANOS for p in ('ab', 'abi', 'bx', 'bxi')] + [f'{p}_{fy - 1}ytd' for p in ('ab', 'abi', 'bx', 'bxi')]
with open(OUT + '/macro_empresas.csv', 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['uf', 'siafi'] + cols)
    for (uf, cod), o in sorted(mun.items()): w.writerow([uf, cod] + [o.get(c, 0) for c in cols])
with open(OUT + '/macro_empresas_serie.csv', 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['mes', 'aberturas', 'baixas', 'aberturas_ind', 'baixas_ind'])
    for k in sorted(serie): w.writerow([k, *serie[k]])
print('FIM', mes, 'ate', fim[:6], len(mun), flush=True)
