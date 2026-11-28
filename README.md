# Radar Comercial

Painel para quem vende frete internacional: mostra onde está a carga em São Paulo (importação e exportação), de quais países ela vem ou para onde vai, e quais empresas de médio e grande porte existem em cada cidade. Cobre cinco segmentos: consumo, automotivo, industrial, hi tech e farmacêutico. Usa só dados públicos (Comexstat e CNPJ da Receita).

## O que tem aqui

| Pasta | Conteúdo |
|---|---|
| `scripts/refresh_radar.py` | Pipeline mensal: baixa Comexstat (MDIC) e o cadastro aberto de CNPJ (Receita Federal) e gera os arquivos de dados |
| `data/` | Saída do pipeline (base Comexstat de 06/11/2026, dados até out/2026; CNPJ de nov/2026) |
| `analise/` | Leitura de mercado por setor, notícias e painel de mercado usados no painel |
| `painel/` | Código da página do painel. `versao-anterior.html` guarda o layout anterior (azul e âmbar) para quem quiser voltar a ele |

## Arquivos de dados

* `fatos.csv`: FOB e peso por fluxo (imp, exp), cidade e posição SH4, jan a out de 2025 e 2026
* `mensal.csv`: FOB mensal por fluxo, cidade e setor
* `origem.csv`: importação por cidade, SH4 e país de origem (FOB do ano atual e do anterior, peso do ano atual). A soma bate com a importação de `fatos.csv`
* `alertas.csv`: até 200 alertas de prospecção (crescimento, carga nova, aceleração, nova origem) com frase pronta para o vendedor
* `paises.csv`: FOB por fluxo, cidade, setor e país (8 maiores por cidade e setor, resto em Outros)
* `movimentos.json`: cidades e setores que cresceram 30% ou mais no último mês contra o mesmo mês do ano anterior
* `cidades.csv`: cidade, Região Intermediária e Região Imediata do IBGE
* `ncm.json`: descrição das posições SH4 e setor
* `empresas.txt` (TSV): estabelecimentos ativos em SP de empresas porte Demais com CNAE principal dos setores. Inclui a origem do capital (multinacional quando há sócio estrangeiro no CNPJ). O volume importado por empresa não é público.
* `cnaes.txt` (TSV): descrição dos CNAEs usados

## Como atualizar

```bash
python3 scripts/refresh_radar.py data/
```

Para recalcular só os alertas a partir dos arquivos já gerados, sem chamar a API: `python3 scripts/refresh_radar.py data/ --so-alertas`. Os limites de cada tipo de alerta ficam em constantes no topo do script.

A parte do CNPJ baixa cerca de 8 GB (estabelecimentos, empresas e sócios) e o script todo leva de 40 a 70 minutos. Use `--sem-cnpj` para atualizar só o Comexstat.

## HTML para abrir no navegador

`radar-comercial.html` é o painel completo num arquivo só, com os dados embutidos. Abre direto no Chrome, Edge, Firefox ou Safari, no computador ou no celular, sem login. Para gerar de novo depois de atualizar os dados:

```bash
python3 scripts/build_html.py scripts/d3.min.js radar-comercial.html
```

## Painel

O painel interativo roda como artifact no Claude e lê estes mesmos arquivos. A atualização mensal é feita por uma tarefa agendada no dia 10 de cada mês.

## Limites

Dados públicos e agregados: o município é o domicílio fiscal do importador, e não há volume importado por empresa.
