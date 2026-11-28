# Comparar rotas

Onde fica: Prospectar > Mapa e rotas > Comparar rotas (painel/radar_rotas.js, calc rt_base, draw rt_comparar).

## Para que serve
Mostrar com dado se uma rota país x Brasil tem volume que justifique prospecção. Você escolhe até 4 países e o painel mostra o tamanho de cada rota contra a maior do recorte.

## O que aparece
- **Mapa-múndi** com linhas das 12 maiores rotas e das escolhidas até Santos. A espessura da linha e a área do círculo são proporcionais ao volume (escala linear na linha, área no círculo), então uma rota pequena aparece como fio.
- **Quadrados de área proporcional:** líder contra os países escolhidos.
- **Cartão por país:** volume, posição no ranking (nº X de N), participação no total, quantas vezes o líder é maior e a comparação com 2025.
- **Ranking:** as 15 maiores rotas, mais as escolhidas que ficam abaixo disso.
- **Resumo pronto para copiar e enviar** (ex.: ao gestor).

## Visão por estado
- **Ver por: Estado.** Mapa do Brasil em blocos, um por estado, com cor proporcional ao volume, e ranking dos 27 estados com a principal origem (ou destino) de cada um e a fatia dela.
- **Filtro de origem (ou destino):** responde perguntas como "quais estados mais importam da China por via marítima em autopeças".
- **Ao tocar num estado:** aparecem as 5 principais origens e um resumo pronto para enviar.
- **Critério do estado:** na importação, é o de destino declarado no Comexstat, em geral onde está a importadora, e não por onde a carga entra. Por isso Santa Catarina e Espírito Santo aparecem alto: muitas importações passam por tradings sediadas lá. Na exportação, é o estado produtor.

## Filtros
- **Fluxo:** importação ou exportação.
- **Destino:** Brasil inteiro ou empresas com sede em SP.
- **Modal:** todos, marítimo, aéreo ou rodoviário.
- **Medida:** peso (t) ou valor FOB (US$).
- **Produto:** capítulo SH2.
- **Granéis:** sem produto escolhido, ficam fora os caps. 10, 12, 15, 17, 23, 25, 26, 27 e 31 (grãos, óleos, açúcar, farelo, sal e cimento, minérios, combustíveis, fertilizantes), porque distorcem a leitura de carga geral. Uma caixa permite incluí-los.

## Dados
- **rotas.csv:** Comexstat /general por país, via e capítulo, jan a out 2026 e 2025, FOB e kg, para o Brasil e para o estado de SP. Todos os produtos. Script: scripts/build_rotas.py.
- **mundo.json:** Natural Earth 110m projetado em Natural Earth I, com o centro de cada país (inclui países pequenos como Singapura e Hong Kong). Script: scripts/build_mundo.py.

- **rotas_uf.csv:** Comexstat /general por UF, país, via e capítulo, importação e exportação, jan a out 2026 e 2025. Linhas abaixo de US$ 50 mil somadas em "Outros países". Script: scripts/build_rotas_uf.py.

## Limites
- O país é o de origem ou destino declarado. Não é o porto de embarque nem a rota física do navio (transbordo não aparece).
- Peso não é TEU.
- Ficam fora: Brasil (reimportação), "Não definido" e organismos internacionais.
- rotas.csv e rotas_uf.csv ainda não entram na atualização mensal. Rodar build_rotas.py e build_rotas_uf.py junto com o refresh.
