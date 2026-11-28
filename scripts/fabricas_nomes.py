# Troca o nome do município da Receita (sem acento) pelo nome oficial do IBGE, por UF.
# Uso: python3 fabricas_nomes.py data/fabricas_br.txt ibge_municipios.json
import csv, json, sys, unicodedata, re

def norm(s):
    s = unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().upper()
    return re.sub(r"[^A-Z0-9]+", ' ', s).strip()

arq, ibge = sys.argv[1], json.load(open(sys.argv[2]))
mapa = {(m['UF-sigla'], norm(m['municipio-nome'])): m['municipio-nome'] for m in ibge}
linhas = [l.rstrip('\n').split('\t') for l in open(arq, encoding='utf-8')]
cab, corpo = linhas[0], linhas[1:]
iu, ic = cab.index('uf'), cab.index('cidade')
faltam = set()
for r in corpo:
    k = (r[iu], norm(r[ic]))
    if k in mapa: r[ic] = mapa[k]
    else: faltam.add(k)
with open(arq, 'w', encoding='utf-8') as f:
    for r in [cab] + corpo: f.write('\t'.join(r) + '\n')
print('linhas', len(corpo), 'sem correspondencia', len(faltam), sorted(faltam)[:15])
