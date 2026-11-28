#!/usr/bin/env python3
# Atualiza os arquivos de dados do Radar Comercial (Comexstat + CNPJ da Receita).
# Uso: python3 refresh_radar.py <pasta_saida> [--sem-cnpj] [--so-alertas]
import json, subprocess, sys, time, os, csv, io, zipfile, glob, re, sqlite3, unicodedata, datetime
from concurrent.futures import ThreadPoolExecutor

OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/radar_out'
SEM_CNPJ = '--sem-cnpj' in sys.argv
os.makedirs(OUT, exist_ok=True)
WORK = '/tmp/radar_work'; os.makedirs(WORK, exist_ok=True)
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36'
API = 'https://api-comexstat.mdic.gov.br'

# Limites dos alertas de oportunidade (alertas.csv)
ALERTA_CRESC_PCT = 0.30          # CRESCIMENTO: alta minima no acumulado do ano (cidade + SH4)
ALERTA_CRESC_MIN = 1_000_000     # CRESCIMENTO: FOB minimo no ano atual (US$)
ALERTA_NOVA_MIN = 500_000        # CARGA NOVA: FOB minimo no ano atual com ano anterior zero (US$)
ALERTA_ACEL_PCT = 0.30           # ACELERACAO: alta minima dos ultimos 3 meses contra os mesmos meses do ano anterior (cidade + setor)
ALERTA_ACEL_MIN = 1_000_000      # ACELERACAO: FOB minimo somado nos ultimos 3 meses (US$), para evitar base pequena
ALERTA_ORIGEM_MIN = 500_000      # NOVA ORIGEM: FOB minimo no ano atual de um pais sem registro no ano anterior (US$)
ALERTA_QUEDA_PCT = 0.30          # QUEDA: baixa minima no acumulado do ano (cidade + SH4)
ALERTA_QUEDA_MIN = 1_000_000     # QUEDA: FOB minimo no ano anterior (US$)
ALERTAS_MAX = 200
ALERTAS_POR_TIPO = 40            # maximo por tipo, para um tipo grande nao esconder os outros (None = sem cota)

# Grupos de capitulos SH2 que cobrem todas as posicoes dos setores (a consulta com pais e dividida por grupo)
CAP_GRUPOS = [['84'], ['85'], ['87'], ['39', '40', '73', '82', '83', '90'], ['30', '33', '34'],
              ['16', '17', '18', '19', '20', '21', '22', '23', '42', '48', '61', '62', '64', '70', '94', '95', '96']]

# Nome curto e generico de cada posicao SH4, para a pagina e os alertas
NOMES = {"1601": "Embutidos de carne", "1602": "Conservas de carne", "1603": "Extratos de carne e peixe", "1604": "Conservas de peixe", "1605": "Frutos do mar preparados", "1701": "Açúcar", "1702": "Outros açúcares (glicose, lactose)", "1703": "Melaço", "1704": "Balas e confeitos", "1801": "Cacau em grão", "1802": "Resíduos de cacau", "1803": "Pasta de cacau", "1804": "Manteiga de cacau", "1805": "Cacau em pó", "1806": "Chocolates", "1901": "Preparações de farinha e malte", "1902": "Massas", "1903": "Tapioca", "1904": "Cereais matinais e salgadinhos", "1905": "Pães, bolos e biscoitos", "2001": "Conservas em vinagre", "2002": "Tomate em conserva", "2003": "Cogumelos em conserva", "2004": "Vegetais congelados", "2005": "Vegetais em conserva", "2006": "Frutas cristalizadas", "2007": "Geleias e doces de fruta", "2008": "Frutas em conserva e castanhas", "2009": "Sucos de fruta", "2101": "Café solúvel e extratos de chá", "2102": "Leveduras e fermentos", "2103": "Molhos e temperos", "2104": "Caldos e sopas", "2105": "Sorvetes", "2106": "Preparações alimentícias diversas", "2201": "Água mineral", "2202": "Refrigerantes e bebidas não alcoólicas", "2203": "Cerveja", "2204": "Vinho", "2205": "Vermute", "2206": "Sidra e fermentados", "2207": "Álcool etílico", "2208": "Destilados (uísque, vodca, gin)", "2209": "Vinagre", "2309": "Ração animal", "3001": "Glândulas e extratos para uso terapêutico", "3002": "Vacinas e derivados de sangue", "3003": "Medicamentos a granel", "3004": "Medicamentos", "3005": "Curativos e gazes", "3006": "Artigos farmacêuticos diversos", "3301": "Óleos essenciais", "3302": "Essências e fragrâncias industriais", "3303": "Perfumes", "3304": "Maquiagem e cuidados com a pele", "3305": "Produtos para cabelo", "3306": "Higiene bucal", "3307": "Desodorantes e higiene pessoal", "3401": "Sabonetes", "3402": "Detergentes e tensoativos", "3403": "Lubrificantes", "3404": "Ceras", "3405": "Polidores e graxas", "3406": "Velas", "3407": "Massas de modelar", "3901": "Polietileno", "3902": "Polipropileno", "3903": "Poliestireno", "3904": "PVC", "3905": "Polímeros de vinila", "3906": "Acrílicos", "3907": "Poliéster, PET e resinas epóxi", "3908": "Poliamida (náilon)", "3909": "Poliuretano e resinas", "3910": "Silicones", "3911": "Resinas de petróleo", "3912": "Derivados de celulose", "3913": "Polímeros naturais", "3914": "Resinas de troca iônica", "3915": "Sucata de plástico", "3916": "Perfis e filamentos de plástico", "3917": "Tubos de plástico", "3918": "Pisos de plástico", "3919": "Fitas e filmes adesivos", "3920": "Filmes e chapas de plástico", "3921": "Chapas de plástico", "3922": "Louças sanitárias de plástico", "3923": "Embalagens plásticas", "3924": "Utilidades domésticas de plástico", "3925": "Itens de plástico para construção", "3926": "Artigos de plástico diversos", "4001": "Borracha natural", "4002": "Borracha sintética", "4003": "Borracha regenerada", "4004": "Resíduos de borracha", "4005": "Borracha misturada", "4006": "Perfis de borracha", "4007": "Fios de borracha", "4008": "Chapas de borracha", "4009": "Mangueiras de borracha", "4010": "Correias de borracha", "4011": "Pneus", "4012": "Pneus recauchutados", "4013": "Câmaras de ar", "4014": "Artigos de higiene de borracha", "4015": "Luvas e vestuário de borracha", "4016": "Peças de borracha", "4017": "Borracha endurecida", "4201": "Artigos de selaria", "4202": "Malas, bolsas e mochilas", "4203": "Vestuário de couro", "4205": "Artigos de couro", "4206": "Artigos de tripa", "4818": "Papel higiênico e guardanapos", "6101": "Casacos masculinos de malha", "6102": "Casacos femininos de malha", "6103": "Ternos e calças masculinas de malha", "6104": "Vestidos e saias de malha", "6105": "Camisas masculinas de malha", "6106": "Blusas femininas de malha", "6107": "Cuecas e pijamas masculinos", "6108": "Lingerie e pijamas femininos", "6109": "Camisetas", "6110": "Suéteres e moletons", "6111": "Roupas de bebê de malha", "6112": "Roupas esportivas de malha", "6113": "Roupas de malha técnica", "6114": "Outras roupas de malha", "6115": "Meias", "6116": "Luvas de malha", "6117": "Acessórios de malha", "6201": "Casacos masculinos", "6202": "Casacos femininos", "6203": "Ternos e calças masculinas", "6204": "Vestidos, saias e calças femininas", "6205": "Camisas masculinas", "6206": "Blusas femininas", "6207": "Roupas íntimas masculinas", "6208": "Roupas íntimas femininas", "6209": "Roupas de bebê", "6210": "Roupas de tecido técnico", "6211": "Roupas esportivas", "6212": "Sutiãs e cintas", "6213": "Lenços", "6214": "Xales e cachecóis", "6215": "Gravatas", "6216": "Luvas", "6217": "Acessórios de vestuário", "6401": "Calçados impermeáveis", "6402": "Calçados de borracha ou plástico", "6403": "Calçados de couro", "6404": "Calçados de tecido", "6405": "Outros calçados", "6406": "Partes de calçados", "7007": "Vidros de segurança", "7301": "Estacas de aço", "7302": "Material ferroviário", "7303": "Tubos de ferro fundido", "7304": "Tubos de aço sem costura", "7305": "Tubos de aço de grande diâmetro", "7306": "Tubos e perfis de aço", "7307": "Conexões para tubos", "7308": "Estruturas metálicas", "7309": "Reservatórios de aço", "7310": "Latas e tambores de aço", "7311": "Cilindros de gás", "7312": "Cabos de aço", "7313": "Arame farpado", "7314": "Telas metálicas", "7315": "Correntes", "7316": "Âncoras", "7317": "Pregos e tachas", "7318": "Parafusos e porcas", "7319": "Agulhas e alfinetes", "7320": "Molas", "7321": "Fogões e aquecedores", "7322": "Radiadores", "7323": "Utensílios domésticos de aço", "7324": "Artigos sanitários de aço", "7325": "Peças de ferro fundido", "7326": "Artigos de aço diversos", "8201": "Ferramentas agrícolas manuais", "8202": "Serras e lâminas", "8203": "Alicates e limas", "8204": "Chaves de boca e soquetes", "8205": "Ferramentas manuais", "8206": "Jogos de ferramentas", "8207": "Brocas, fresas e ferramentas de corte", "8208": "Lâminas para máquinas", "8209": "Pastilhas de metal duro", "8210": "Utensílios mecânicos de cozinha", "8211": "Facas", "8212": "Lâminas de barbear", "8213": "Tesouras", "8214": "Cutelaria diversa", "8215": "Talheres", "8301": "Cadeados e fechaduras", "8302": "Ferragens para móveis e portas", "8303": "Cofres", "8304": "Artigos de escritório de metal", "8305": "Ferragens para fichários", "8306": "Sinos e enfeites de metal", "8307": "Tubos flexíveis de metal", "8308": "Fechos e fivelas", "8309": "Tampas e rolhas de metal", "8310": "Placas de sinalização", "8311": "Eletrodos de solda", "8401": "Reatores nucleares", "8402": "Caldeiras de vapor", "8403": "Caldeiras de aquecimento", "8404": "Acessórios de caldeiras", "8405": "Geradores de gás", "8406": "Turbinas a vapor", "8407": "Motores a gasolina", "8408": "Motores a diesel", "8409": "Partes de motores", "8410": "Turbinas hidráulicas", "8411": "Turbinas e motores de avião", "8412": "Motores hidráulicos e pneumáticos", "8413": "Bombas", "8414": "Compressores e ventiladores", "8415": "Ar condicionado", "8416": "Queimadores", "8417": "Fornos industriais", "8418": "Refrigeradores e freezers", "8419": "Equipamentos de aquecimento e secagem", "8420": "Calandras", "8421": "Filtros e centrífugas", "8422": "Máquinas de embalagem e lava louças", "8423": "Balanças", "8424": "Pulverizadores e extintores", "8425": "Talhas e macacos", "8426": "Guindastes e pontes rolantes", "8427": "Empilhadeiras", "8428": "Elevadores e esteiras", "8429": "Tratores de esteira e escavadeiras", "8430": "Máquinas de terraplenagem e perfuração", "8431": "Partes de máquinas pesadas", "8432": "Máquinas agrícolas", "8433": "Colheitadeiras", "8434": "Máquinas para laticínios", "8435": "Prensas para bebidas", "8436": "Equipamentos agropecuários", "8437": "Máquinas para grãos", "8438": "Máquinas para alimentos", "8439": "Máquinas para celulose", "8440": "Máquinas de encadernação", "8441": "Máquinas para papel e papelão", "8442": "Equipamentos gráficos de pré impressão", "8443": "Impressoras", "8444": "Extrusoras de fibras", "8445": "Máquinas de fiação", "8446": "Teares", "8447": "Teares de malha", "8448": "Acessórios para máquinas têxteis", "8449": "Máquinas para feltro", "8450": "Máquinas de lavar roupa", "8451": "Máquinas de lavanderia industrial", "8452": "Máquinas de costura", "8453": "Máquinas para couro e calçados", "8454": "Equipamentos de fundição", "8455": "Laminadores", "8456": "Máquinas de corte a laser e plasma", "8457": "Centros de usinagem", "8458": "Tornos", "8459": "Furadeiras e fresadoras", "8460": "Retificadoras", "8461": "Máquinas de corte de metal", "8462": "Prensas e dobradeiras", "8463": "Outras máquinas para metal", "8464": "Máquinas para pedra e vidro", "8465": "Máquinas para madeira", "8466": "Partes de máquinas ferramenta", "8467": "Ferramentas elétricas e pneumáticas", "8468": "Máquinas de solda a gás", "8470": "Calculadoras", "8471": "Computadores e servidores", "8472": "Máquinas de escritório", "8473": "Partes de computadores", "8474": "Máquinas para mineração e construção", "8475": "Máquinas para lâmpadas e vidro", "8476": "Máquinas de venda automática", "8477": "Injetoras de plástico", "8478": "Máquinas para tabaco", "8479": "Máquinas industriais diversas", "8480": "Moldes", "8481": "Válvulas e torneiras", "8482": "Rolamentos", "8483": "Eixos e engrenagens", "8484": "Juntas e vedações", "8485": "Impressoras 3D", "8486": "Máquinas para semicondutores", "8487": "Partes de máquinas diversas", "8501": "Motores elétricos", "8502": "Geradores", "8503": "Partes de motores elétricos", "8504": "Transformadores e fontes", "8505": "Ímãs", "8506": "Pilhas", "8507": "Baterias", "8508": "Aspiradores de pó", "8509": "Eletrodomésticos de cozinha", "8510": "Barbeadores elétricos", "8511": "Ignição e partida de motores", "8512": "Faróis e sinalização de veículos", "8513": "Lanternas", "8514": "Fornos elétricos industriais", "8515": "Máquinas de solda elétrica", "8516": "Eletroportáteis de aquecimento", "8517": "Celulares e equipamentos de rede", "8518": "Fones e caixas de som", "8519": "Aparelhos de som", "8521": "Videocassetes e gravadores", "8522": "Partes de aparelhos de som", "8523": "Cartões de memória e mídias", "8524": "Telas e displays", "8525": "Câmeras e transmissores", "8526": "Radares e GPS", "8527": "Rádios", "8528": "Monitores e televisores", "8529": "Partes de TV e rádio", "8530": "Sinalização ferroviária", "8531": "Alarmes e painéis indicadores", "8532": "Capacitores", "8533": "Resistores", "8534": "Placas de circuito impresso", "8535": "Disjuntores de alta tensão", "8536": "Componentes elétricos de baixa tensão", "8537": "Quadros elétricos", "8538": "Partes de quadros elétricos", "8539": "Lâmpadas e LEDs", "8540": "Válvulas eletrônicas", "8541": "Semicondutores e células solares", "8542": "Chips e circuitos integrados", "8543": "Aparelhos elétricos diversos", "8544": "Fios e cabos elétricos", "8545": "Eletrodos de carvão", "8546": "Isoladores elétricos", "8547": "Peças isolantes", "8548": "Resíduos de baterias", "8549": "Sucata eletrônica", "8701": "Tratores", "8702": "Ônibus", "8703": "Automóveis", "8704": "Caminhões e utilitários", "8705": "Veículos especiais", "8706": "Chassis com motor", "8707": "Carrocerias", "8708": "Autopeças", "8709": "Veículos industriais de carga", "8711": "Motos", "8712": "Bicicletas", "8713": "Cadeiras de rodas", "8714": "Peças de motos e bicicletas", "8715": "Carrinhos de bebê", "8716": "Reboques", "9001": "Fibra óptica e lentes", "9002": "Lentes e componentes ópticos", "9003": "Armações de óculos", "9004": "Óculos", "9005": "Binóculos", "9006": "Câmeras fotográficas", "9007": "Câmeras de cinema", "9008": "Projetores", "9010": "Equipamentos de laboratório fotográfico", "9011": "Microscópios ópticos", "9012": "Microscópios eletrônicos", "9013": "Telas de cristal líquido e lasers", "9014": "Instrumentos de navegação", "9015": "Instrumentos de topografia", "9016": "Balanças de precisão", "9017": "Instrumentos de desenho e medição", "9018": "Equipamentos médicos", "9019": "Aparelhos de fisioterapia e respiração", "9020": "Máscaras respiratórias", "9021": "Próteses e ortopedia", "9022": "Raio X e tomografia", "9023": "Modelos para ensino", "9024": "Máquinas de ensaio de materiais", "9025": "Termômetros e densímetros", "9026": "Medidores de vazão e pressão", "9027": "Instrumentos de análise", "9028": "Medidores de gás, água e luz", "9029": "Contadores e velocímetros", "9030": "Osciloscópios", "9031": "Instrumentos de medição e controle", "9032": "Termostatos e controladores", "9033": "Partes de instrumentos", "9401": "Assentos e cadeiras", "9402": "Mobiliário médico", "9403": "Móveis", "9404": "Colchões e travesseiros", "9405": "Luminárias", "9406": "Construções pré fabricadas", "9503": "Brinquedos", "9504": "Jogos e videogames", "9505": "Artigos de festa", "9506": "Artigos esportivos", "9507": "Artigos de pesca", "9508": "Parques de diversão", "9601": "Artigos de osso e marfim", "9602": "Artigos entalhados", "9603": "Vassouras e escovas", "9604": "Peneiras", "9605": "Kits de viagem", "9606": "Botões", "9607": "Zíperes", "9608": "Canetas", "9609": "Lápis", "9610": "Lousas", "9611": "Carimbos", "9612": "Fitas para impressora", "9613": "Isqueiros", "9614": "Cachimbos", "9615": "Pentes e acessórios de cabelo", "9616": "Borrifadores", "9617": "Garrafas térmicas", "9618": "Manequins", "9619": "Fraldas e absorventes", "9620": "Tripés"}

# 6) Alertas de oportunidade (sem chamadas novas: so os arquivos ja gerados em OUT)
def gera_alertas(Y, M):
    MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
    def usd(v):
        if v >= 1e9: return 'US$ ' + f'{v / 1e9:.1f}'.replace('.', ',') + ' bi'
        if v >= 1e6: return 'US$ ' + f'{v / 1e6:.1f}'.replace('.', ',') + ' mi'
        return 'US$ ' + f'{v / 1e3:.0f}' + ' mil'
    def pct(v): return f'{v * 100:.0f}%'
    STOP = {'e', 'de', 'do', 'da', 'dos', 'das', 'para', 'com', 'ou', 'a', 'o', 'em', 'os', 'as', 'por'}
    nomes = {}
    for n in json.load(open(OUT + '/ncm.json')):
        if n['sh4'] in NOMES:
            t = NOMES[n['sh4']]; nomes[n['sh4']] = t if t[:2].isupper() else t[:1].lower() + t[1:]; continue
        t = re.split(r' \(|, |; | exceto ', n['descricao'])[0].rstrip('…').strip()
        if len(t) > 50: t = t[:50].rsplit(' ', 1)[0]
        w = t.split()
        while w and w[-1].lower() in STOP: w.pop()
        t = ' '.join(w)
        nomes[n['sh4']] = t[:1].lower() + t[1:]
    PREP = {'da': ['Alemanha', 'China', 'Itália', 'Franca', 'França', 'Espanha', 'Suíça', 'Suica', 'Índia', 'India', 'Coreia', 'Argentina', 'Áustria', 'Bélgica', 'Suécia', 'Polônia', 'Tailândia', 'Malásia', 'Indonésia', 'Turquia', 'Irlanda', 'Finlândia', 'Dinamarca', 'Noruega', 'Hungria', 'República', 'Rússia', 'Colômbia', 'Bolívia', 'Venezuela', 'Austrália', 'África', 'Nova Zelândia', 'Romênia', 'Eslováquia', 'Eslovênia', 'Croácia', 'Grécia', 'Arábia', 'Bulgária', 'Lituânia', 'Letônia', 'Estônia', 'Ucrânia', 'Sérvia', 'Tunísia', 'Jordânia', 'Costa Rica', 'Guatemala', 'Nicarágua', 'Jamaica'],
            'dos': ['Estados Unidos', 'Países Baixos', 'Emirados'],
            'do': ['Japão', 'México', 'Canadá', 'Chile', 'Peru', 'Uruguai', 'Paraguai', 'Reino Unido', 'Vietnã', 'Paquistão', 'Egito', 'Marrocos', 'Equador', 'Catar', 'Kuwait', 'Líbano', 'Irã', 'Iraque', 'Sri Lanka', 'Camboja', 'Bangladesh', 'Panamá', 'Brasil', 'Taiti', 'Laos', 'Nepal']}
    def de(pais):
        for pr, l in PREP.items():
            if any(pais.startswith(x) for x in l): return pr + ' ' + pais
        return 'de ' + pais
    fat = [r for r in csv.DictReader(open(OUT + '/fatos.csv')) if r.get('fluxo', 'imp') == 'imp']
    men = [r for r in csv.DictReader(open(OUT + '/mensal.csv')) if r.get('fluxo', 'imp') == 'imp']
    tem_origem = os.path.exists(OUT + '/origem.csv')
    org = list(csv.DictReader(open(OUT + '/origem.csv'))) if tem_origem else []
    principal = {}
    for r in org:
        k = (r['cidade'], r['sh4']); v = int(r['fob_ano_atual'])
        if v > principal.get(k, ('', 0))[1]: principal[k] = (r['pais'], v)
    A = []
    for r in fat:
        cur, prev = int(r['fob_2026']), int(r['fob_2025']); d = nomes.get(r['sh4'], r['sh4'])
        if prev > 0 and cur > ALERTA_CRESC_MIN and cur / prev - 1 > ALERTA_CRESC_PCT:
            pp = principal.get((r['cidade'], r['sh4']))
            txt = f"{r['cidade']}: importação de {d} ({r['sh4']}) subiu {pct(cur / prev - 1)} no ano, {usd(cur)}" + (f"; principal origem: {pp[0]}." if pp else '.')
            A.append(['CRESCIMENTO', r['cidade'], r['setor'], r['sh4'], pp[0] if pp else '', cur, prev, round((cur / prev - 1) * 100, 1), txt])
        elif prev == 0 and cur > ALERTA_NOVA_MIN:
            pp = principal.get((r['cidade'], r['sh4']))
            txt = f"{r['cidade']}: começou a importar {d} ({r['sh4']}) em {Y}, {usd(cur)} no ano, sem registro no mesmo período de {Y - 1}" + (f"; vem principalmente {de(pp[0])}." if pp else '.')
            A.append(['CARGA NOVA', r['cidade'], r['setor'], r['sh4'], pp[0] if pp else '', cur, 0, '', txt])
    meses_cur = [f"{Y}-{m:02d}" for m in range(max(1, M - 2), M + 1)]
    meses_ant = [f"{Y - 1}-{m:02d}" for m in range(max(1, M - 2), M + 1)]
    ag = {}
    for r in men:
        k = (r['cidade'], r['setor']); a = ag.setdefault(k, [0, 0])
        if r['mes'] in meses_cur: a[0] += int(r['fob'])
        elif r['mes'] in meses_ant: a[1] += int(r['fob'])
    per = f"{MES[max(1, M - 2) - 1]} a {MES[M - 1]}"
    for (c, st), (cur, prev) in ag.items():
        if prev > 0 and cur >= ALERTA_ACEL_MIN and cur / prev - 1 > ALERTA_ACEL_PCT:
            txt = f"{c}: importação de {st.lower()} acelerou {pct(cur / prev - 1)} de {per} contra o mesmo período de {Y - 1}, {usd(cur)} nos três meses."
            A.append(['ACELERAÇÃO', c, st, '', '', cur, prev, round((cur / prev - 1) * 100, 1), txt])
    if tem_origem:
        for r in org:
            cur, prev = int(r['fob_ano_atual']), int(r['fob_ano_anterior'])
            if prev == 0 and cur > ALERTA_ORIGEM_MIN:
                d = nomes.get(r['sh4'], r['sh4'])
                txt = f"{r['cidade']}: passou a importar {d} ({r['sh4']}) {de(r['pais'])} em {Y}, {usd(cur)} no ano, origem sem registro no mesmo período de {Y - 1}."
                A.append(['NOVA ORIGEM', r['cidade'], r['setor'], r['sh4'], r['pais'], cur, 0, '', txt])
    for r in fat:
        cur, prev = int(r['fob_2026']), int(r['fob_2025'])
        if prev >= ALERTA_QUEDA_MIN and cur / prev - 1 <= -ALERTA_QUEDA_PCT:
            d = nomes.get(r['sh4'], r['sh4'])
            txt = f"{r['cidade']}: importação de {d} ({r['sh4']}) caiu {pct(1 - cur / prev)} no ano, de {usd(prev)} para {usd(cur)}."
            A.append(['QUEDA', r['cidade'], r['setor'], r['sh4'], '', cur, prev, round((cur / prev - 1) * 100, 1), txt])

    # Possivel motivo: participacao da cidade no estado + aberturas, encerramentos e mudancas no cadastro da Receita
    tot_sh4, tot_set = {}, {}
    for r in fat:
        a = tot_sh4.setdefault(r['sh4'], [0, 0]); a[0] += int(r['fob_2026']); a[1] += int(r['fob_2025'])
    for r in men:
        a = tot_set.setdefault(r['setor'], [0, 0])
        if r['mes'] in meses_cur: a[0] += int(r['fob'])
        elif r['mes'] in meses_ant: a[1] += int(r['fob'])
    ev = list(csv.DictReader(open(OUT + '/eventos.txt'), delimiter='\t')) if os.path.exists(OUT + '/eventos.txt') else []
    ativos = {}
    if os.path.exists(OUT + '/empresas.txt'):
        for e in csv.DictReader(open(OUT + '/empresas.txt'), delimiter='\t'):
            ativos[(e['cidade'], e['setor'])] = ativos.get((e['cidade'], e['setor']), 0) + 1
    abre, fecha = {}, {}
    for e in ev:
        (abre if e['evento'] == 'abertura' else fecha).setdefault(e['basico'], []).append(e)
    def nome(e): return (e['nome_fantasia'] or e['razao_social']).title() if (e['nome_fantasia'] or e['razao_social']).isupper() else (e['nome_fantasia'] or e['razao_social'])
    def mes(d): return MES[int(d[5:7]) - 1] + '/' + d[:4]
    def brl(v): return 'R$ ' + (f'{v / 1e9:.1f} bi' if v >= 1e9 else f'{v / 1e6:.0f} mi' if v >= 1e6 else f'{v / 1e3:.0f} mil').replace('.', ',')
    def motivo(tipo, c, st, sh4, cur, prev):
        partes = []
        if sh4 and sh4 in tot_sh4 and tot_sh4[sh4][0] and tot_sh4[sh4][1]:
            sc, sp = cur / tot_sh4[sh4][0], prev / tot_sh4[sh4][1]
            if abs(sc - sp) >= 0.03: partes.append(f"{c} passou a responder por {sc * 100:.0f}% da importação do estado nesse item (era {sp * 100:.0f}%).")
        elif not sh4 and st in tot_set and tot_set[st][0] and tot_set[st][1]:
            sc, sp = cur / tot_set[st][0], prev / tot_set[st][1]
            if abs(sc - sp) >= 0.03: partes.append(f"{c} passou a responder por {sc * 100:.0f}% da importação de {st.lower()} do estado no período (era {sp * 100:.0f}%).")
        if tipo == 'QUEDA':
            sai = [(e, abre.get(e['basico'], [])) for b, l in fecha.items() for e in l if e['cidade'] == c and e['setor'] == st]
            sai.sort(key=lambda x: -int(x[0]['capital_social']))
            mud = [(e, [a for a in ab if a['cidade'] != c]) for e, ab in sai if any(a['cidade'] != c for a in ab)]
            if mud:
                e, ab = mud[0]; partes.append(f"Possível motivo: {nome(e)} fechou a unidade de {c} em {mes(e['data'])} e abriu em {ab[0]['cidade']}.")
            elif sai and int(sai[0][0]['capital_social']) >= 5_000_000:
                e = sai[0][0]; partes.append(f"Possível motivo: {nome(e)} ({e['tipo'].lower()} de empresa com capital de {brl(int(e['capital_social']))}) encerrou a unidade de {c} em {mes(e['data'])}.")
            elif ev: partes.append("Sem encerramento relevante no cadastro: pode ser menos volume, troca de fornecedor ou o importador ter passado a registrar a compra por outra cidade.")
            return ' '.join(partes)
        ent = [e for l in abre.values() for e in l if e['cidade'] == c and e['setor'] == st]
        ent.sort(key=lambda e: -int(e['capital_social']))
        mud = [(e, [f for f in fecha.get(e['basico'], []) if f['cidade'] != c]) for e in ent]
        mud = [x for x in mud if x[1]]
        if mud:
            e, fl = mud[0]; partes.append(f"Possível motivo: {nome(e)} abriu unidade em {c} em {mes(e['data'])} e fechou a de {fl[0]['cidade']}, o que sugere mudança de operação ou de endereço fiscal.")
        elif ent and int(ent[0]['capital_social']) >= 10_000_000:
            e = ent[0]; partes.append(f"Possível motivo: {nome(e)} abriu {'matriz' if e['tipo'] == 'Matriz' else 'filial'} em {c} em {mes(e['data'])} (empresa com capital de {brl(int(e['capital_social']))}).")
        n, at = len(ent), ativos.get((c, st), 0)
        if n >= 5 and at and n / at >= 0.15:
            partes.append(f"{n} empresas de {st.lower()} abriram unidade em {c} desde {Y - 1} ({n / at * 100:.0f}% das ativas): a cidade está atraindo empresas do setor.")
        if not ent and not mud and ev:
            partes.append("Sem abertura relevante no cadastro: a alta deve vir de mais volume das empresas que já estão na cidade ou de troca de fornecedor.")
        return ' '.join(partes)
    for a in A: a.append(motivo(a[0], a[1], a[2], a[3], a[5], a[6]))

    cont = {}
    for a in A: cont[a[0]] = cont.get(a[0], 0) + 1
    A.sort(key=lambda a: -max(a[5], a[6]))
    if ALERTAS_POR_TIPO:
        usados = {}; sel = []
        for a in A:
            if usados.get(a[0], 0) < ALERTAS_POR_TIPO: sel.append(a); usados[a[0]] = usados.get(a[0], 0) + 1
        sel = sel[:ALERTAS_MAX]
    else: sel = A[:ALERTAS_MAX]
    with open(OUT + '/alertas.csv', 'w', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['tipo', 'cidade', 'setor', 'sh4', 'pais', 'fob_atual', 'fob_anterior', 'variacao_pct', 'texto', 'motivo'])
        w.writerows(sel)
    fin = {}
    for a in sel: fin[a[0]] = fin.get(a[0], 0) + 1
    print('Alertas encontrados por tipo:', cont)
    print('Alertas no arquivo (ate', ALERTAS_MAX, 'por valor, ate', ALERTAS_POR_TIPO, 'por tipo):', fin)

if '--so-alertas' in sys.argv:
    # Recalcula so alertas.csv a partir dos arquivos ja existentes em OUT, sem chamar a API
    _m = json.load(open(OUT + '/meta.json'))
    gera_alertas(int(_m['ano']), int(_m['mes_fim']))
    sys.exit(0)

def sector(sh4):
    s = str(sh4).zfill(4); ch = int(s[:2]); h = int(s)
    if ch == 30: return 'Farmacêutico'
    if h in {8471, 8473, 8517, 8523, 8541, 8542}: return 'Hi tech'
    if ch == 87 or h in {4011, 4013, 7007, 8407, 8408, 8409, 8511, 8512}: return 'Automotivo'
    if ch in (16, 17, 18, 19, 20, 21, 22, 33, 34, 42, 61, 62, 64, 94, 95, 96) or h in {8509, 8510, 8516, 8518, 8519, 8521, 8527, 8528, 2309, 4818}: return 'Consumo'
    if ch in (39, 40, 73, 82, 83, 90, 84, 85): return 'Industrial'
    return None

def setor_cnae(c):
    c = str(c).zfill(7); d = c[:2]; cl = c[:4]
    if d == '21' or cl == '4644': return 'Farmacêutico'
    if cl in ('2610', '2621', '2622', '2631', '2632', '2640', '4651', '4652'): return 'Hi tech'
    if d == '29' or cl == '2211' or c in ('4530701', '4530702'): return 'Automotivo'
    if d in ('10', '11', '13', '14', '15', '31', '32') or cl in ('2062', '2063', '1742', '4637', '4639', '4641', '4642', '4643', '4646', '4649'): return 'Consumo'
    if d in ('22', '24', '25', '26', '27', '28') or cl[:3] == '466': return 'Industrial'
    return None

def get(path):
    for i in range(8):
        r = subprocess.run(['curl', '-s', '-m', '120', '-A', UA, '-H', 'Accept: application/json', API + path], capture_output=True, text=True)
        try: return json.loads(r.stdout)
        except Exception: time.sleep(15 * (i + 1))
    raise SystemExit('Comexstat GET falhou: ' + path)

def post(body):
    for i in range(8):
        r = subprocess.run(['curl', '-s', '-m', '300', '-A', UA, '-X', 'POST', API + '/cities?language=pt', '-H', 'Content-Type: application/json', '-H', 'Accept: application/json', '-d', json.dumps(body)], capture_output=True, text=True)
        try:
            d = json.loads(r.stdout); return d['data']['list']
        except Exception: time.sleep(20 * (i + 1))
    raise SystemExit('Comexstat POST falhou')

# 1) Periodo disponivel
upd = get('/general/dates/updated')['data']
Y, M = int(upd['year']), int(upd['monthNumber'])
print('Comexstat ate', Y, M, 'atualizado em', upd.get('updated'))
states = get('/cities/filters/state')['data'][0]
SP = [s['id'] for s in states if s['text'] == 'São Paulo'][0]

# 2) Municipio -> regiao IBGE (pacote npm municipios-br)
if not glob.glob(WORK + '/package/database/*.sqlite'):
    subprocess.run('cd %s && npm pack municipios-br --silent && tar xzf municipios-br-*.tgz' % WORK, shell=True, check=True)
db = sqlite3.connect(glob.glob(WORK + '/package/database/*.sqlite')[0])
mun = {r[0]: (r[1], r[2]) for r in db.execute("select name,regiao_intermediaria,regiao_imediata from municipios where uf='SP'")}
def norm(s): return unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().upper().replace("'", ' ').replace('-', ' ').replace('  ', ' ').strip()
NM = {norm(k): k for k in mun}; NM['EMBU'] = 'Embu das Artes'
def cidade(nome):
    k = nome if nome in mun else NM.get(norm(nome))
    return k

# 3) Importacao (com pais de origem) e exportacao por cidade e SH4, jan..M de Y e Y-1
FLUXOS = (('imp', 'import'), ('exp', 'export'))
F, desc, O = {}, {}, {}
def consulta_ano(flow, y, filtros, details):
    """Uma chamada para o ano; se falhar, divide por trimestre e soma."""
    body = {"flow": flow, "monthDetail": False, "period": {"from": f"{y}-01", "to": f"{y}-{M:02d}"}, "filters": filtros, "details": details, "metrics": ["metricFOB", "metricKG"]}
    try:
        return post(body)
    except SystemExit:
        out = []
        for a in (1, 4, 7, 10):
            if a > M: break
            body["period"] = {"from": f"{y}-{a:02d}", "to": f"{y}-{min(a + 2, M):02d}"}
            out += post(body); time.sleep(8)
        return out
def acumula(fx, y, x):
    s = sector(x['headingCode'])
    if not s: return None
    k = cidade(x['noMunMinsgUf'].rsplit(' - ', 1)[0])
    if not k: return None
    d = F.setdefault((fx, k, x['headingCode']), {'fluxo': fx, 'cidade': k, 'setor': s, 'sh4': x['headingCode'], 'cur': 0, 'prev': 0, 'kg': 0, 'kgp': 0})
    fob, kg = round(float(x['metricFOB'])), round(float(x['metricKG']))
    if y == Y: d['cur'] += fob; d['kg'] += kg
    else: d['prev'] += fob; d['kgp'] += kg
    t = re.sub(r'\s+', ' ', x['heading'].replace('\xa0', ' ')).strip()
    desc[x['headingCode']] = t if len(t) <= 90 else t[:90].rsplit(' ', 1)[0] + '…'
    return k, s, fob, kg
for y in (Y - 1, Y):
    for caps in CAP_GRUPOS:
        for x in consulta_ano('import', y, [{"filter": "state", "values": [SP]}, {"filter": "chapter", "values": caps}], ["city", "heading", "country"]):
            r = acumula('imp', y, x)
            if not r: continue
            k, s, fob, kg = r
            o = O.setdefault((k, x['headingCode'], x['country']), {'cidade': k, 'setor': s, 'sh4': x['headingCode'], 'pais': x['country'], 'cur': 0, 'prev': 0, 'kg': 0, 'kgp': 0})
            if y == Y: o['cur'] += fob; o['kg'] += kg
            else: o['prev'] += fob; o['kgp'] += kg
        time.sleep(10)
for y in (Y - 1, Y):
    for x in consulta_ano('export', y, [{"filter": "state", "values": [SP]}], ["city", "heading"]):
        acumula('exp', y, x)
    time.sleep(10)
rows = [v for v in F.values() if v['cur'] or v['prev']]
with open(OUT + '/fatos.csv', 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['fluxo', 'cidade', 'setor', 'sh4', 'fob_2026', 'fob_2025', 'kg_2026', 'kg_2025'])
    for r in rows: w.writerow([r['fluxo'], r['cidade'], r['setor'], r['sh4'], r['cur'], r['prev'], r['kg'], r['kgp']])
vivos = {(r['cidade'], r['sh4']) for r in rows if r['fluxo'] == 'imp'}
orig = [v for v in O.values() if (v['cidade'], v['sh4']) in vivos and (v['cur'] or v['prev'] or v['kg'] or v['kgp'])]
with open(OUT + '/origem.csv', 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['cidade', 'setor', 'sh4', 'pais', 'fob_ano_atual', 'fob_ano_anterior', 'kg_ano_atual', 'kg_ano_anterior'])
    for r in orig: w.writerow([r['cidade'], r['setor'], r['sh4'], r['pais'], r['cur'], r['prev'], r['kg'], r['kgp']])
# versao leve para a pagina: linhas abaixo de US$ 50 mil nos dois anos somadas por cidade, setor e pais (sh4 0000)
mini = {}
with open(OUT + '/origem_painel.csv', 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['cidade', 'setor', 'sh4', 'pais', 'fob_ano_atual', 'fob_ano_anterior', 'kg_ano_atual', 'kg_ano_anterior'])
    for r in orig:
        if max(r['cur'], r['prev']) >= 50_000: w.writerow([r['cidade'], r['setor'], r['sh4'], r['pais'], r['cur'], r['prev'], r['kg'], r['kgp']])
        else:
            m = mini.setdefault((r['cidade'], r['setor'], r['pais']), [0, 0, 0, 0]); m[0] += r['cur']; m[1] += r['prev']; m[2] += r['kg']; m[3] += r['kgp']
    for (c, st, pa), v in mini.items(): w.writerow([c, st, '0000', pa, v[0], v[1], v[2], v[3]])
imp = [r for r in rows if r['fluxo'] == 'imp']
print('Conferencia FOB origem x fatos (imp)', Y, ':', sum(r['cur'] for r in orig), sum(r['cur'] for r in imp))
print('Conferencia FOB origem x fatos (imp)', Y - 1, ':', sum(r['prev'] for r in orig), sum(r['prev'] for r in imp))
print('Conferencia KG origem x fatos (imp)', Y, ':', sum(r['kg'] for r in orig), sum(r['kg'] for r in imp))
print('Conferencia KG origem x fatos (imp)', Y - 1, ':', sum(r['kgp'] for r in orig), sum(r['kgp'] for r in imp))
with open(OUT + '/cidades.csv', 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['cidade', 'regiao', 'regiao_imediata'])
    for k in sorted({r['cidade'] for r in rows}): w.writerow([k, mun[k][0], mun[k][1]])
json.dump([{'sh4': k, 'nome': NOMES.get(k, v), 'descricao': v, 'setor': sector(k)} for k, v in sorted(desc.items())], open(OUT + '/ncm.json', 'w'), ensure_ascii=False)

# 4) Mensal por fluxo, cidade e setor (jan Y-1 .. M de Y), por trimestre
Mm = {}
per = [(Y - 1, a, a + 2) for a in (1, 4, 7, 10)] + [(Y, a, min(a + 2, M)) for a in (1, 4, 7, 10) if a <= M]
for fx, flow in FLUXOS:
    hs = sorted({r['sh4'] for r in rows if r['fluxo'] == fx})
    for y, a, b in per:
        for x in post({"flow": flow, "monthDetail": True, "period": {"from": f"{y}-{a:02d}", "to": f"{y}-{b:02d}"}, "filters": [{"filter": "state", "values": [SP]}, {"filter": "heading", "values": hs}], "details": ["city", "heading"], "metrics": ["metricFOB"]}):
            k = cidade(x['noMunMinsgUf'].rsplit(' - ', 1)[0]); s = sector(x['headingCode'])
            if not k or not s: continue
            mes = f"{x['year']}-{int(x['monthNumber']):02d}"
            Mm[(fx, k, s, mes)] = Mm.get((fx, k, s, mes), 0) + round(float(x['metricFOB']))
        time.sleep(8)
with open(OUT + '/mensal.csv', 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['fluxo', 'cidade', 'setor', 'mes', 'fob'])
    for (fx, k, s, mes), v in Mm.items(): w.writerow([fx, k, s, mes, v])
for fx, _ in FLUXOS:
    tot_cur = sum(r['cur'] for r in rows if r['fluxo'] == fx); tot_m = sum(v for (f2, k, s, mes), v in Mm.items() if f2 == fx and mes.startswith(str(Y)))
    print('Conferencia FOB', fx, Y, 'anual x mensal:', tot_cur, tot_m)

# 4b) Paises de origem (imp) e destino (exp) por cidade e setor; top 8 por cidade e setor, resto em Outros
P = {}
for fx, flow in FLUXOS:
    for setor in sorted({r['setor'] for r in rows}):
        hs = sorted({r['sh4'] for r in rows if r['fluxo'] == fx and r['setor'] == setor})
        if not hs: continue
        for y in (Y - 1, Y):
            for x in post({"flow": flow, "monthDetail": False, "period": {"from": f"{y}-01", "to": f"{y}-{M:02d}"}, "filters": [{"filter": "state", "values": [SP]}, {"filter": "heading", "values": hs}], "details": ["city", "country"], "metrics": ["metricFOB"]}):
                k = cidade(x['noMunMinsgUf'].rsplit(' - ', 1)[0])
                if not k: continue
                d = P.setdefault((fx, k, setor, x['country']), [0, 0])
                d[0 if y == Y else 1] += round(float(x['metricFOB']))
            time.sleep(6)
grp = {}
for (fx, k, setor, pais), v in P.items(): grp.setdefault((fx, k, setor), []).append((pais, v))
with open(OUT + '/paises.csv', 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['fluxo', 'cidade', 'setor', 'pais', 'fob_2026', 'fob_2025'])
    for (fx, k, setor), lst in grp.items():
        lst.sort(key=lambda t: -t[1][0]); top, resto = lst[:8], lst[8:]
        for pais, v in top: w.writerow([fx, k, setor, pais, v[0], v[1]])
        if resto: w.writerow([fx, k, setor, 'Outros', sum(v[0] for _, v in resto), sum(v[1] for _, v in resto)])
print('Paises: conferencia', sum(v[0] for v in P.values()), sum(r['cur'] for r in rows))

# 4c) Movimentos do ultimo mes vs mesmo mes do ano anterior (base para alerta)
ult = f"{Y}-{M:02d}"; ant = f"{Y - 1}-{M:02d}"; mov = []
for (fx, k, s, mes), v in Mm.items():
    if mes != ult: continue
    base = Mm.get((fx, k, s, ant), 0)
    if base >= 2_000_000 and v >= base * 1.3: mov.append({'fluxo': fx, 'cidade': k, 'setor': s, 'mes': ult, 'fob': v, 'fob_ano_anterior': base, 'variacao': round(v / base - 1, 4)})
mov.sort(key=lambda m: -(m['fob'] - m['fob_ano_anterior']))
json.dump(mov[:40], open(OUT + '/movimentos.json', 'w'), ensure_ascii=False)
print('Movimentos', len(mov))
meta = {'ano': Y, 'mes_fim': M, 'comexstat_atualizado': upd.get('updated'), 'cnpj_mes': None}

# 4d) Importacao de SP por subitem NCM de 8 digitos (base dos alertas regulatorios: subitens afetados e nao afetados)
def post_geral(body):
    for i in range(8):
        r = subprocess.run(['curl', '-s', '-m', '300', '-A', UA, '-X', 'POST', API + '/general?language=pt', '-H', 'Content-Type: application/json', '-H', 'Accept: application/json', '-d', json.dumps(body)], capture_output=True, text=True)
        try:
            d = json.loads(r.stdout); return d['data']['list']
        except Exception: time.sleep(20 * (i + 1))
    raise SystemExit('Comexstat POST /general falhou')
sh4s = sorted(desc)
N8 = {}
for y in (Y - 1, Y):
    for i in range(0, len(sh4s), 40):
        for x in post_geral({"flow": "import", "monthDetail": False, "period": {"from": f"{y}-01", "to": f"{y}-{M:02d}"}, "filters": [{"filter": "state", "values": [SP]}, {"filter": "heading", "values": sh4s[i:i + 40]}], "details": ["ncm"], "metrics": ["metricFOB", "metricKG"]}):
            d = N8.setdefault(x['coNcm'], {'desc': x['ncm'], 'f': [0, 0], 'k': [0, 0]})
            j = 0 if y == Y else 1
            d['f'][j] += round(float(x['metricFOB'])); d['k'][j] += round(float(x['metricKG']))
            if y == Y: d['desc'] = x['ncm']
        time.sleep(8)
with open(OUT + '/ncm8_sp.csv', 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['sh4', 'ncm', 'descricao', 'fob_' + str(Y), 'fob_' + str(Y - 1), 'kg_' + str(Y), 'kg_' + str(Y - 1)])
    for k in sorted(N8): d = N8[k]; w.writerow([k[:4], k, d['desc'], d['f'][0], d['f'][1], d['k'][0], d['k'][1]])
print('NCM 8 digitos SP:', len(N8))

# 5) CNPJ (Receita)
if not SEM_CNPJ:
    T = 'gn672Ad4CF8N6TK'; DAV = 'https://arquivos.receitafederal.gov.br/public.php/webdav/Dados/Cadastros/CNPJ/'
    lst = subprocess.run(['curl', '-s', '-m', '60', '-X', 'PROPFIND', '-u', T + ':', '-H', 'Depth: 1', DAV], capture_output=True, text=True).stdout
    meses = sorted(set(re.findall(r'/CNPJ/(\d{4}-\d{2})/', lst)))
    mes = meses[-1]; meta['cnpj_mes'] = mes; base = DAV + mes + '/'
    print('CNPJ mes', mes)
    RFB = WORK + '/rfb'; os.makedirs(RFB, exist_ok=True)
    def size(name):
        for k in range(8):
            h = subprocess.run(['curl', '-sI', '-m', '60', '-u', T + ':', base + name], capture_output=True, text=True).stdout
            m = re.search(r'(?i)content-length:\s*(\d+)', h)
            if m: return int(m.group(1))
            time.sleep(5 * (k + 1))
        raise RuntimeError('Sem tamanho para ' + name)
    def baixa(name, partes=12):
        dest = RFB + '/' + name; tot = size(name)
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
        return dest
    def linhas(zp):
        z = zipfile.ZipFile(zp)
        for n in z.namelist():
            with z.open(n) as f:
                yield from csv.reader(io.TextIOWrapper(f, encoding='latin-1', newline=''), delimiter=';', quotechar='"')
    csv.field_size_limit(10 ** 7)
    munrfb = {r[0]: r[1] for r in linhas(baixa('Municipios.zip', 1))}
    cn = {r[0]: r[1] for r in linhas(baixa('Cnaes.zip', 1))}
    est, enc = [], []
    for i in range(10):
        zp = baixa(f'Estabelecimentos{i}.zip')
        for r in linhas(zp):
            if len(r) < 23 or r[19] != 'SP' or r[5] not in ('02', '08'): continue
            s = setor_cnae(r[11])
            if not s: continue
            if r[5] == '08':
                # encerrada (baixada) desde o inicio do ano anterior: usada para explicar quedas nos alertas
                if r[6] >= f'{Y - 1}0101': enc.append((r[0], r[1], r[2], r[3], r[4].strip(), r[6], r[11], s, r[17].strip(), r[20]))
                continue
            est.append((r[0], r[1], r[2], r[3], r[4].strip(), r[10], r[11], s, r[17].strip(), r[20], (r[21].strip() + ' ' + r[22].strip()).strip(), re.sub(r'\D', '', r[18])[:8], re.sub(r'\s+', ' ', (r[13].strip() + ' ' + r[14].strip()).strip().title() + (', ' + r[15].strip() if r[15].strip() and r[15].strip().upper() != 'SN' else ''))))
        os.remove(zp)
    bas = {e[0] for e in est} | {e[0] for e in enc}; emp = {}
    for i in range(10):
        zp = baixa(f'Empresas{i}.zip')
        for r in linhas(zp):
            if len(r) >= 6 and r[0] in bas and r[5] == '05': emp[r[0]] = (r[1].strip(), r[4])
        os.remove(zp)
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
    print('Empresas com socio estrangeiro', len(estr))
    usados = set()
    with open(OUT + '/empresas.txt', 'w') as f:
        f.write('\t'.join(['cidade', 'setor', 'cnpj', 'razao_social', 'nome_fantasia', 'tipo', 'capital_social', 'cnae', 'bairro', 'desde', 'telefone', 'capital_origem', 'pais_socio', 'cep', 'endereco']) + '\n')
        n = 0
        for e in est:
            if e[0] not in emp: continue
            k = cidade(munrfb.get(e[9], ''))
            if not k: continue
            cap = round(float(emp[e[0]][1].replace(',', '.') or 0))
            cnpj = f"{e[0][:2]}.{e[0][2:5]}.{e[0][5:8]}/{e[1]}-{e[2]}"
            row = [k, e[7], cnpj, emp[e[0]][0], e[4], 'Matriz' if e[3] == '1' else 'Filial', cap, e[6], e[8].title(), e[5][:4], e[10], 'Multinacional' if e[0] in estr else 'Brasileira', estr.get(e[0], ''), e[11], e[12]]
            f.write('\t'.join(str(x).replace('\t', ' ').replace('\n', ' ') for x in row) + '\n'); usados.add(e[6]); n += 1
    with open(OUT + '/cnaes.txt', 'w') as f:
        f.write('cnae\tdescricao\n')
        for k in sorted(usados): f.write(f"{k}\t{cn.get(k, '')}\n")
    # Aberturas (desde o inicio do ano anterior) e encerramentos, para explicar os alertas
    corte = f'{Y - 1}0101'; nev = 0
    with open(OUT + '/eventos.txt', 'w') as f:
        f.write('\t'.join(['cidade', 'setor', 'cnpj', 'basico', 'razao_social', 'nome_fantasia', 'tipo', 'capital_social', 'evento', 'data', 'cnae', 'bairro', 'capital_origem']) + '\n')
        for e, ev, dt in [(e, 'abertura', e[5]) for e in est if e[5] >= corte] + [(e, 'encerramento', e[5]) for e in enc]:
            if e[0] not in emp: continue
            k = cidade(munrfb.get(e[9], ''))
            if not k: continue
            cap = round(float(emp[e[0]][1].replace(',', '.') or 0))
            cnpj = f"{e[0][:2]}.{e[0][2:5]}.{e[0][5:8]}/{e[1]}-{e[2]}"
            row = [k, e[7], cnpj, e[0], emp[e[0]][0], e[4], 'Matriz' if e[3] == '1' else 'Filial', cap, ev, f'{dt[:4]}-{dt[4:6]}-{dt[6:8]}', e[6], e[8].title(), 'Multinacional' if e[0] in estr else 'Brasileira']
            f.write('\t'.join(str(x).replace('\t', ' ').replace('\n', ' ') for x in row) + '\n'); nev += 1
    print('Empresas', n, '| eventos (aberturas e encerramentos)', nev)
gera_alertas(Y, M)
json.dump(meta, open(OUT + '/meta.json', 'w'))
print('OK', json.dumps(meta))
