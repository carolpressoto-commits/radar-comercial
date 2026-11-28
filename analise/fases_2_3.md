# Radar Comercial: fases 2 e 3 (modelagem e motor analítico)

Data: 23/11/2026. Leitura das decisões: motor no navegador (opção A), Radar sem marca de empregador, fases 2 e 3 liberadas, fonte paga em aberto (nada nesta entrega depende dela).

## O que mudou

| Item | Classe | Arquivo |
|---|---|---|
| Dimensão de municípios: 493 cidades de SP com código IBGE, regiões, latitude, longitude e população 2022 | O | `analise/dim_municipio.csv`, dataset `dim_municipio` |
| Dimensão de países: 281 países do Comexstat com código Comexstat, ISO alfa 3 e numérico, e 30 apelidos da Receita (ex.: "Países Baixos" para "Países Baixos (Holanda)", "Russia, Federacao Da" para "Rússia") | O | `analise/dim_pais.csv`, dataset `dim_pais` |
| Peso ausente não vira zero: 923 linhas tinham valor e peso 0 (peso não informado); agora ficam fora da soma e da variação de peso | O | `painel/radar_engine.js` (`RC.kg`) |
| Motor analítico único `RC`: fonte, regra de filtro, agregação, variação, share, CR-n, HHI, ranking, país canônico | O | `painel/radar_engine.js` (arquivo `files/radar_engine.js` no painel) |
| 9 cálculos de mercado passam a usar o motor: `filtrado`, `regioes`, `tendencia`, `segmentos`, `movimentos`, `top_paises`, `lista_paises`, `cidades_opcoes`, `drivers`; cada um declara os filtros que não aplica | O | `painel/index.html`, `painel/radar_extra.js` |
| Empresas com sócio de um país agora casam pela dimensão de países, não por comparação de texto | O | `empresas_cidade` |
| Registro de métricas (13 indicadores: definição, fórmula, filtros ignorados, validade) e método de segmentação por SH4 e CNAE | O | `analise/metricas.json`, dataset `metricas` |
| Nova sub-aba Aprender, Metodologia, que mostra o registro | I | `ap_metodologia` |
| 15 testes de fórmula com dados controlados | O | `tests/test_motor.mjs` (`node tests/test_motor.mjs`) |

## Testes

- Fórmulas: 15 de 15 passaram (ausente, peso, variação, situação, share, CR-n, HHI, ranking, fonte com e sem país, filtros, filtro ignorado, agregação, países com Outros, país canônico).
- Regressão: 12 cálculos comparados antes e depois em 5 contextos de filtro (sem filtro; Automotivo; Espanha; Hi tech em Campinas; Jundiaí e China). Resultado: 60 de 60 idênticos. A refatoração não mudou nenhum número na tela.
- Fumaça (Playwright, computador e celular): sem erros.

## Problemas identificados e não resolvidos

1. A checagem do painel ainda aponta escrita fora de desenho em Importações e Empresas (troca de sub-aba e campo de busca). É antiga, não afeta números; entra na fase 5.
2. `comparacao` e os cálculos `comp_*` (Comparar cidades) e os da Visita ainda têm filtro próprio, porque filtram por cidade A e B ou por empresa, não pelo contexto global. Migram junto com as fases 4 e 5.
3. Dados brutos por mês (snapshot) ainda não são guardados: exige mudar a tarefa mensal; proposto para a fase 4.
4. Não consegui conferir a versão online desta vez (o painel não estava aberto); a versão local passou em tudo.

## Dependências

Nenhuma nova. As dimensões são arquivos estáticos (não dependem da tarefa mensal). Fonte dos códigos: pacote `municipios-br` (IBGE) e API do Comexstat (`/tables/countries`).

## Próximo passo proposto (aguarda validação)

Fase 4, Market Intelligence: hierarquia navegável segmento → cidade → país → SH4, CR5 e HHI de cidades e países usando `RC.concentracao` e `RC.hhi`, e migração de Comparar cidades para o motor.
