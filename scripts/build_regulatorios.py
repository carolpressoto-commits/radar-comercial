# Monta analise/alertas_regulatorios.csv (base inicial de 23/11/2026).
# Depois a tarefa semanal atualiza o CSV direto. Colunas:
# sh4 (2 ou 4 digitos, prefixo), ncm (8 digitos com pontos ou vazio = vale para o SH4 inteiro),
# tipo, orgao, aliquota_antes, aliquota_depois, vigencia (AAAA-MM-DD), status, resumo, fonte, link, atualizado
import csv, sys
HOJE = '2026-11-23'
G852 = 'https://www.reformatributaria.com/wp-content/uploads/2026/02/RESOLUCAO-GECEX-No-852-DE-2026.pdf'
rows = []
def add(sh4, ncm, tipo, orgao, antes, depois, vig, status, resumo, fonte, link):
    rows.append([sh4, ncm, tipo, orgao, antes, depois, vig, status, resumo, fonte, link, HOJE])

# 1) Resolucao Gecex 852/2026: realinhamento de II de BK e BIT (1.251 subitens transcritos do anexo)
for tok in open(sys.argv[1]).read().split():
    cod, aliq = tok.split(':')
    ex = ''
    if '/' in cod: cod, ex = cod.split('/')
    vig = '2026-03-01' if aliq == '7,2' else '2026-02-06'
    antes = '0' if vig == '2026-03-01' else ''
    txt = ('II subiu de 0% para 7,2% a partir de 01/03/2026 (o item tinha alíquota zero).' if antes == '0'
           else f'II passou a {aliq}% a partir de 06/02/2026 (a alíquota anterior era menor; confira o valor exato na TEC).')
    if ex: txt = f'Ex {ex}: ' + txt
    add(cod[:4], cod, 'II', 'Gecex/Camex', antes, aliq, vig, 'vigente', txt, 'Resolução Gecex 852/2026 (DOU 05/02/2026)', G852)

# 2) Demais medidas pesquisadas em 23/11/2026
add('8703', '', 'II', 'Gecex/Camex', '25 a 30', '35', '2026-07-01', 'vigente',
    'Carros elétricos (8703.80) e híbridos (8703.40 a 8703.70) importados montados: II subiu para 35% em 01/07/2026 (elétricos estavam em 25%, plug-in em 28%, híbridos em 30%). Fim do cronograma iniciado em 2024.',
    'Garagem360 e NSC Total, jun/2026', 'https://garagem360.com.br/?p=314465')
add('8544', '8544.70.10', 'ANTIDUMPING', 'Gecex/Camex', '', 'US$ 2,42/kg', '2025-12-22', 'vigente',
    'Cabos de fibra óptica da China pagam antidumping de US$ 2,42 por kg por até 5 anos. Não vale para cabos submarinos e OPGW.',
    'Resolução Gecex 837/2025 (DOU 22/12/2025)', 'https://www.normasbrasil.com.br/norma/resolucao-837-2025_488253.html')
add('9603', '9603.29.00', 'ANTIDUMPING', 'Gecex/Camex', '', 'US$ 8,78/kg', '2025-10-24', 'vigente',
    'Escovas de cabelo da China: antidumping de US$ 8,78 por kg prorrogado por até 5 anos.',
    'Resolução Gecex 801/2025 (DOU 24/10/2025)', 'https://www.normasbrasil.com.br/norma/resolucao-801-2025_485396.html')
for n in ('4015.12.00', '4015.19.00'):
    add('4015', n, 'ANTIDUMPING', 'Gecex/Camex', '', 'suspenso', '2025-12-22', 'suspenso',
        'Luvas para procedimento não cirúrgico (China, Malásia, Tailândia): o antidumping de 2024 está suspenso por interesse público por até um ano a partir de 22/12/2025. Pode voltar em dez/2026.',
        'Resolução Gecex 836/2025 (DOU 22/12/2025)', 'https://www.normasbrasil.com.br/norma/resolucao-836-2025_488412.html')
add('4011', '4011.40.00', 'ANTIDUMPING', 'Gecex/Camex', '', 'US$ 1,10 a 2,18/kg', '', 'vigente',
    'Pneus diagonais de moto da China e do Vietnã (US$ 2,18/kg) e da Tailândia (US$ 1,10/kg): antidumping prorrogado pelo Gecex em 2025. Confirme o subitem na resolução.',
    'Ata da 231ª reunião do Gecex (2025)', 'https://www.gov.br/mdic/pt-br/assuntos/camex/atas/gecex/2025/ata-da-231a-reuniao-ordinaria-do-gecex')
for n in ('8518.21.00', '8518.22.00', '8518.29.00'):
    add('8518', n, 'ANTIDUMPING', 'Secex/MDIC', '', 'em vigor', '2026-03-02', 'vigente',
        'Alto-falantes da China seguem com antidumping. Em 2026 a Secex confirmou origem chinesa em cargas declaradas como de outro país: atenção à prova de origem.',
        'Portaria Secex 476/2026 (DOU 02/03/2026)', 'https://www.gov.br/mdic/pt-br/assuntos/comercio-exterior/regimes-de-origem/investigacao-de-origem-nao-preferencial-1/SEI_19972.001816_2025_58.pdf')
add('8414', '8414.30.11', 'INVESTIGACAO', 'Secex/MDIC', '', '', '2026-04-30', 'investigacao',
    'Investigação antidumping aberta sobre compressores alternativos para refrigeração da China. Se houver direito provisório, o custo de importação sobe.',
    'Circular Secex 34/2026 (30/04/2026)', 'https://tozzinifreire.com.br/en/boletins/nova-investigacao-antidumping-sobre-compressores')
add('7306', '', 'INVESTIGACAO', 'Secex/MDIC', '', '', '2026-07-03', 'investigacao',
    'Investigação antidumping aberta sobre tubos de condução soldados de aço carbono da China. Confirme o subitem na circular.',
    'Circular Secex 51/2026 (03/07/2026)', 'https://atlaspublico.com.br/noticias/brasil-abre-investigacao-antidumping-sobre-tubos-de-67221')
for cap in ('84', '85', '90'):
    add(cap, '', 'EX_TARIFARIO', 'Gecex/Camex', '0', '', '2026-06-28', 'vencido',
        'Os Ex tarifários de BK e BIT concedidos na transição da Gecex 852 (Gecex 866/2026) valeram de 01/03 a 28/06/2026. Quem não renovou paga a alíquota cheia: pergunte se o cliente tem Ex vigente.',
        'Resolução Gecex 866/2026', 'https://portalspedbrasil.com.br/?p=20773')
for sh in ('3002', '3003', '3004'):
    add(sh, '', 'ANUENCIA', 'Anvisa', '', '', '', 'vigente',
        'Medicamentos: importação comercial exige LI/LPCO com anuência da Anvisa (RDC 81/2008) e AFE do importador.',
        'Anvisa, modelos de LI/LPCO', 'https://www.gov.br/anvisa/pt-br/assuntos/educacaoepesquisa/webinar/importacao-e-exportacao/arquivos/13.Integrao_LILPCO.pdf')
add('3004', '', 'ANUENCIA', 'Anvisa', '', '', '2026-04-06', 'vigente',
    'Canetas GLP-1 (semaglutida, tirzepatida): Anvisa endureceu o controle de importação e manipulação em abr/2026. Espere mais exigência documental e inspeção.',
    'Agência Gov, 06/04/2026', 'https://agenciagov.ebc.com.br/noticias/202604/anvisa-anuncia-novas-medidas-de-combate-a-irregularidades-na-importacao-e-manipulacao-de-canetas-emagrecedoras')
for sh in ('3303', '3304', '3305', '3306', '3307'):
    add(sh, '', 'ANUENCIA', 'Anvisa', '', '', '', 'vigente',
        'Cosméticos e higiene: importação comercial com LI/LPCO e anuência da Anvisa (modelo de cosméticos).',
        'Anvisa, modelos de LI/LPCO', 'https://www.gov.br/anvisa/pt-br/assuntos/educacaoepesquisa/webinar/importacao-e-exportacao/arquivos/13.Integrao_LILPCO.pdf')
for sh in ('9018', '9019', '9021', '9022'):
    add(sh, '', 'ANUENCIA', 'Anvisa', '', '', '', 'vigente',
        'Dispositivos médicos: LI/LPCO com anuência da Anvisa; importador precisa de AFE e regularização do produto.',
        'Anvisa, Manual de Importação de Dispositivos Médicos', 'https://www.gov.br/anvisa/pt-br/assuntos/educacaoepesquisa/webinar/importacao-e-exportacao/arquivos/ManualdeImportaodeDispositivosMdicos.pdf')
for sh in ('8509', '8516'):
    add(sh, '', 'ANUENCIA', 'Inmetro', '', '', '', 'vigente',
        'Eletrodomésticos com avaliação de conformidade compulsória (Portaria Inmetro 148/2022): LI com anuência do Inmetro. Desde 25/05/2026 o enquadramento depende de atributos no Catálogo de Produtos.',
        'Siscomex, Comunicado Importação 046/2026', 'https://www.gov.br/siscomex/pt-br/noticias/noticias-siscomex-importacao/Comunicados/importacao-no-2026-046')
for cap in ('16', '17', '18', '19', '20', '21', '22'):
    add(cap, '', 'ANUENCIA', 'MAPA e Anvisa', '', '', '', 'vigente',
        'Alimentos e bebidas podem exigir LPCO do MAPA (origem animal ou vegetal) e/ou anuência da Anvisa, conforme composição. O LPCO deferido é condição para registrar a Duimp.',
        'MAPA, FAQ Novo Processo de Importação (fev/2026)', 'https://www.gov.br/agricultura/pt-br/assuntos/vigilancia-agropecuaria/tratamento-administrativo/tratamento-administrativo-arq/FAQ_NPI_24.02.26.pdf')

import re
for r in rows:
    r[9] = re.sub(r'\s*\(([^)]*)\)', r', \1', r[9])
with open(sys.argv[2], 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n')
    w.writerow(['sh4', 'ncm', 'tipo', 'orgao', 'aliquota_antes', 'aliquota_depois', 'vigencia', 'status', 'resumo', 'fonte', 'link', 'atualizado'])
    w.writerows(rows)
print(len(rows))
