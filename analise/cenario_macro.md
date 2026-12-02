# Cenário macro

Aba do Radar com o Brasil inteiro. Atualizado em 01/12/2026.

## O que mostra
- Indicadores: importação ou exportação do Brasil (ou do estado escolhido) no ano, saldo comercial, saldo de empresas e de fábricas abertas menos baixadas em 12 meses.
- Mapa do Brasil: estados coloridos pelo crescimento (comércio exterior no ano ou saldo de fábricas sobre as ativas) e círculos nas 120 maiores cidades. Clique no estado para aproximar; clique na cidade para abrir a ficha.
- Cidades em crescimento: ranking por ganho em US$ no ano (comércio exterior) ou por saldo de fábricas em 12 meses (empresas), em alta ou em queda.
- Ficha da cidade: importação, exportação, empresas e fábricas ativas com saldo, e as maiores empresas da base na cidade (abre o briefing).
- Produtos em alta e em queda (SH4): valor, volume e preço médio. Ao escolher um produto: as cidades que mais importam e as empresas prováveis importadoras nessas cidades.
- Empresas abertas e fechadas no Brasil: série mensal de 24 meses, todas ou só indústria.

## Fontes e regras
- Comexstat (MDIC), API pública: totais do Brasil, por estado, por município e por município e SH4. Período: jan a out de 2026 contra jan a out de 2025. Município = domicílio fiscal da empresa importadora ou exportadora (matriz e centros de distribuição pesam mais que a fábrica).
- Cadastro aberto de CNPJ (Receita Federal, nov/2026): estabelecimentos ativos; abertos e baixados de nov/2025 a out/2026 e nos 12 meses anteriores. Indústria = CNAE principal 10 a 33. O total inclui MEI.
- Empresas prováveis importadoras: atividade principal ligada ao produto (tabela atividade e produto do Radar) e unidade numa das 20 cidades que mais importam o produto. Não há dado público de importação por empresa. Só para importação.
- Coordenadas: kelvins/municipios-brasileiros (código SIAFI liga ao cadastro da Receita). Contorno dos estados: IBGE.

## Arquivos
- scripts/build_macro_empresas.py: baixa o cadastro da Receita e gera data/macro_empresas.csv e data/macro_empresas_serie.csv.
- scripts/build_macro.py: consulta o Comexstat, junta empresas e coordenadas e gera data/macro_cidades.csv, analise/macro_br.json e analise/br_ufs.json.
- painel/radar_macro.js: cálculos e telas da aba.
