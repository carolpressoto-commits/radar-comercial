# Radar Comercial: fase 4 (Market Intelligence)

Data: 23/11/2026.

## O que mudou

| Item | Classe | Onde |
|---|---|---|
| Navegar o mercado: trilha Mercado de SP › segmento › cidade › país › produto, com os 8 maiores do próximo nível (valor, share do recorte, variação). Cada clique desce um nível; cada passo da trilha volta | I | Prospectar › Mercado e empresas › Resumo (`mercado_nivel`, `mi_navegar`) |
| Concentração: CR5 e HHI de cidades, países e produtos no recorte, com leitura (pulverizado, moderado, concentrado) e como usar na venda | I | `concentracao` |
| Filtro por produto (SH4) no motor: vale para todos os indicadores; ranking de produtos, série mensal e movimentos declaram que não o aplicam | O | `RC.passa`, chip "Produto", clique na tabela de produtos |
| Rankings de cidades e de produtos mostram o ranking completo e destacam o escolhido (antes, com cidade filtrada, a tabela mostrava 1 linha) | O | `top_cidades`, `top_ncm` |
| Comparar cidades migrou para o motor: respeita setor, país e produto; não aplica região e cidade, porque a comparação escolhe as duas | O | `comparacao`, `comp_ncm`, `comp_paises` |
| Empresas prováveis por produto: com SH4 escolhido, só empresas cuja atividade (CNAE) se liga ao produto, em cidades que o importam | I | `empresas_cidade` |
| Registro de métricas: 15 indicadores (novos: navegação e comparação; concentração, ranking, série e movimentos atualizados) | O | `analise/metricas.json`, Aprender › Metodologia |

## Testes

- Fórmulas: 18 de 18 (novos: filtro por produto, produto ignorado, série mensal sem SH4, concentração de cidades).
- Regressão: 60 comparações em 5 recortes. Única diferença, esperada: ranking de cidades com cidade filtrada passou de 1 para 15 linhas, com os valores da cidade iguais aos de antes.
- Navegação: percorrida do mercado até produto (Industrial › São Paulo › China › Equipamentos médicos 9018) e de volta, no computador e no celular, sem erros.

## Não feito nesta fase

- Guardar os dados brutos de cada mês: exige reescrever a tarefa mensal agendada (o script é conferido por hash). Proponho fazer isso numa revisão dedicada da tarefa, para não arriscar a carga de dezembro.
- Série mensal e movimentos continuam sem país e sem produto (limite da fonte mensal atual).
- A versão online não estava aberta para conferência; a local passou em tudo.

## Próximo passo proposto (aguarda validação)

Fase 5, Company Intelligence: unificar as duas buscas de empresa, benchmark por CNAE, porte, cidade e sócio estrangeiro, e as escritas fora de desenho em Importações e Empresas.
