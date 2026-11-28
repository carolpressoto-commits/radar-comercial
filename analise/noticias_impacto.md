# Notícias que podem impactar cada empresa + tendências automáticas

## O que entrou
- **Base semanal de notícias de impacto** (`noticias_impacto`): cada notícia traz quem ela afeta (CNPJ citado, nome, atividades CNAE com o motivo, produtos SH, países, setores).
- **Motor RC.impacto**: casa a notícia com a empresa e dá aderência (CNPJ 100, nome 90, CNAE 60, SH da atividade 45, país do sócio 25, setor amplo 30) e o "por que esta empresa".
- **Onde aparece**: Conta › Preparar visita (empresa escolhida), Aprender › Setores (perfil aberto no mapa), Conta › Minha carteira (conta selecionada) e Hoje › "Sua carteira nas notícias".
- **Tendências** de Aprender › Setores mostram a data da última revisão.

## Atualização semanal
- Tarefa agendada "Radar: tendências e notícias de impacto (semanal)", toda segunda às 05:41 (São Paulo), aprovação automática, aviso no celular.
- Ela pesquisa a semana por segmento, os temas transversais (EUDR, CBAM, PPWR, tarifa EUA, Mercosul e UE, reforma tributária, Redata e chips) e as empresas da carteira, e regrava os dois arquivos.
- Validação e junção pelo script `scripts/semanal_radar.py` (asset d777a6eb…, sha 3146a151…): rejeita campos faltando, link sem https, hífen ou travessão, CNAE ou CNPJ mal formados; tira notícias vencidas e as sem validade com mais de 180 dias; mantém até 60.

## Base inicial (13 notícias, 24/11/2026)
EUDR (30/12/2026), PPWR, CBAM, tarifa de 25% dos EUA, Mercosul e UE, imposto de 35% sobre eletrificados, autopeças da China, Redata, licença dos EUA para chips de IA, genérico de semaglutida, reforma tributária, Abimaq, Natura 3T26.

## Testes
Motor 32/32 (4 novos), regressão 60/60, Playwright desktop e celular sem erro (Natura em Preparar visita, carteira com Natura e EMS, Hoje, perfil no mapa).

## Limites
- O casamento por atividade e produto indica exposição provável, não confirma que a empresa é afetada.
- A notícia sobre empresa específica depende de a tarefa achar a notícia; empresas fora da carteira só casam por atividade, produto, país ou setor.
