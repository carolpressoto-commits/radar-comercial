# Visual v2: tema claro e escuro, pulso, globo e cadeias

Base: benchmark visual das plataformas de comex (reports/Benchmark visual plataformas comex.md).

## Tema
- **Botão Escuro/Claro** na barra de abas. A escolha fica no navegador; sem escolha, segue o sistema. Arquivos: painel/radar_tema.js e painel/radar_escuro.css.
- **Escuro:** fundo #060b16, superfícies #0d1729 a #16243e, texto #e6edf8, secundário #93a3bd e acento #2f6df0/#4f8cff. Brilho (glow) só em rotas, pontos e elos selecionados.
- **Verde e laranja** ficam só para variação (alta e queda).

## Hoje
- **Pulso** (painel/radar_hoje.js), com quatro indicadores:
  - importação (ou exportação) de SP nos 5 setores, com a variação e a linha mensal de jan/2025 a out/2026;
  - maior alta do ano, a partir dos alertas de crescimento;
  - frete Ásia x Brasil;
  - dólar, com a fonte de cada um.
- **Alerta de Ormuz:** aparece quando o painel de mercado marca o estreito como fechado.
- **Movimento:** números contam até o valor, a linha se desenha e o último ponto pulsa. Tudo para com o modo de movimento reduzido.

## Mapa e rotas
- **Globo 3D** (d3.geoOrthographic, SVG) como padrão do Comparar rotas:
  - gira sozinho, com botão de pausa;
  - arrasta com o mouse ou o dedo e responde às setas do teclado;
  - rotas em arco de círculo máximo até Santos, com espessura proporcional ao volume;
  - fluxo animado nas rotas escolhidas e nas 3 maiores.
- **Mapa plano** continua disponível. A comparação lado a lado fica no plano e no ranking, porque no globo parte das rotas fica do lado de trás.
- **Dados:** analise/mundo_geo.json (Natural Earth 110m em lon/lat, centros world-countries). Script: scripts/build_mundo_geo.py.

## Setores
- **Mapa da cadeia em prancheta técnica:** grade de fundo nos dois temas. No escuro vira blueprint, com contornos em azul, pontos e elos com brilho, sem mudar o desenho de cada setor.

## Não feito ainda (próximas rodadas)
- Seletor de período e "Top 8 que mais mudaram" com alternância Mercado x Minhas contas (recomendação P1 do benchmark).
- Cadeia em colunas com ordenação baricêntrica e tabela sincronizada (P3).
