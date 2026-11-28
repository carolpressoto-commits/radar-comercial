# Fase 6 · Geographic Intelligence

Nova sub-aba **Prospectar › Mapa e rotas**, com os mesmos filtros de Mercado e empresas (setor, região, cidade, país, produto).

## O que entrou
1. **Mapa da importação.** Um círculo por município na sede (IBGE). Área = valor importado no recorte; cor = cresceu, caiu, novo em 2026. Toque numa cidade filtra o painel inteiro. Região e cidade não filtram o mapa: ele mostra todas e destaca a escolhida.
2. **Rotas país → cidade.** Os 12 maiores pares no recorte, com participação e variação sobre 2025. Toque aplica país e cidade. Só importação; o agregado "Outros" fica fora.
3. **Por onde a carga entra.** Modal (marítimo, aéreo, rodoviário) e top 10 URFs de despacho, com tipo (porto, aeroporto, fronteira, recinto interior), no setor e produto escolhidos. Leitura automática: peso do aéreo, Alfândega de São Paulo como sinal de DTA e recinto no interior, e quanto foi desembaraçado fora da 8ª Região Fiscal.

## Dados
- Novo dataset `logistica_sp` (scripts/build_logistica.py): Comexstat /general, estado do importador = SP, detalhes SH4 × via × URF, jan a out 2026 e 2025. 7.389 linhas, US$ 50,0 bi (bate com o total do estado).
- Totais 2026: Santos 48,1%, Viracopos 24,3%, Guarulhos 13,8%, Alfândega de São Paulo 10,2% (+453% sobre 2025), fronteiras do Sul cerca de 2%. Marítimo 53%, aéreo 44%, rodoviário 2%.
- **Limite declarado:** a base de modal e URF é estadual. Cidade, região e país não se aplicam a esse bloco (o texto da tela diz isso).
- **Retrato estático** de 23/11/2026: ainda não entra na atualização mensal (pendente na revisão da tarefa agendada).

## Arquivos
- painel/radar_geo.js (novo): calcs `geo_cidades`, `geo_corredores`, `geo_logistica`; draws `chips_geo`, `geo_mapa`, `geo_rotas`, `geo_portas`.
- painel/index.html: sub-aba `geografia`, linha em RC_LEAD, seção do painel, script.
- painel/radar_theme.css: estilos do mapa e colunas ocultas no celular.
- analise/metricas.json: 3 métricas novas (21 no total).
- scripts/build_html.py: inclui `logistica_sp`.

## Testes
- Motor: 22 de 22.
- Regressão: 60 de 60 saídas idênticas à fase 5 (nenhum calc antigo mudou).
- Playwright desktop 1440 e celular 390: 411 municípios no mapa, clique filtra a cidade, troca de setor recalcula modal e URF (Automotivo: marítimo 88%, Santos 84%, São Borja 5,6%), zero erros de página.

## Problemas e decisões
- Círculos sobrepostos na Grande SP: a cidade pequena fica atrás da grande. Mitigação: ordem por tamanho e tooltip; filtro por região esmaece o resto.
- Nomes de URF vêm sem acento na fonte (Sao Paulo, Itajai, Paranagua): corrigidos na exibição.
- No celular, colunas secundárias (tipo, participação) ficam ocultas para caber.
- O módulo publicado é carregado como asset; se a aba abrir vazia no artefato, a correção é mover o arquivo para files/radar_geo.js.
