# Fase 7 · Commercial Intelligence

Duas sub-abas novas:
- **Prospectar › Prioridades** (primeira da aba): as empresas no filtro com três notas separadas e o porquê de cada uma.
- **Conta › Minha carteira** (primeira da aba): as empresas salvas, com etapa, próximo passo com data e notas.

## Notas (0 a 100, motor RC, pesos fixos)
| Nota | Componentes |
|---|---|
| Fit | 35 atividade que importa (CNAE ligado a SH4 importados) · 25 percentil da importação da cidade no setor · 25 porte (log do capital, R$ 100 mil a R$ 1 bi) · 15 capital estrangeiro |
| Momento | 45 tendência da cidade no setor (−20% a +40%; novo = cheio) · 35 unidades abertas em 24 meses · 20 alerta positivo na cidade e setor · −15 unidades fechadas em 24 meses |
| Acesso | 40 distância da cidade base (até 30 km cheio, 200 km zero) · 25 unidades em SP · 20 matriz em SP · 15 telefone |
| Geral | 40% Fit + 35% Momento + 25% Acesso |

- A cidade base é escolhida na tela (padrão Campinas) e muda o Acesso na hora.
- Ordenação por qualquer uma das quatro notas. Mostra 15 e carrega mais de 15 em 15, até 50.
- Filtros aplicados: setor, região, cidade. País e produto não se aplicam (a nota é da empresa, não do fluxo).

## Carteira
- Guardada no painel, na área pessoal de cada usuário: só quem salvou vê.
- Etapas: A abordar, Contato feito, Reunião, Proposta, Cliente, Descartado. Contadores por etapa e de próximos passos vencidos.
- Editor com etapa, data, próximo passo e notas livres; botão para Preparar visita e para tirar da carteira (com confirmação).
- A tabela mostra as notas de hoje ao lado da etapa, para ver se a conta esquentou ou esfriou.
- No arquivo HTML avulso, a carteira fica no navegador (localStorage).

## Arquivos
- painel/radar_engine.js: RC.distKm, RC.PESOS_SCORE, RC.scoreFit, RC.scoreMomento, RC.scoreAcesso, RC.scoreTotal.
- painel/radar_comercial.js (novo): calcs com_base, com_scores, cart_lista; draws com_controles, com_ranking, cart_aviso, cart_resumo, cart_tabela, cart_editor.
- painel/index.html: duas sub-abas, textos de abertura, duas seções.
- painel/radar_theme.css: cartões, notas, etapas, formulário.
- analise/metricas.json: 4 métricas novas (25 no total).
- scripts/build_html.py: suporte a desenho com estado e carteira local no arquivo avulso.
- Novo dataset carteira (linhas salvas por usuário).

## Testes
- Motor: 28 de 28 (6 novos de nota e distância).
- Regressão: 60 de 60 saídas iguais à fase 6.
- Playwright desktop e celular: 15 cartões, salvar 2 empresas, ordenar por Momento com setor Automotivo (topo: GWM em Iracemápolis, 87), editar etapa, data, próximo passo e nota, contador de vencidos; zero erros.

## Problemas e decisões
- Saturação no topo: várias empresas grandes chegam a 100 em Fit e Momento. O desempate é pelo total e depois pelo capital.
- O Momento usa a tendência da cidade no setor, não da empresa (não existe dado público por CNPJ). Está escrito na tela e no registro.
- A página principal está em 251,5 KB de 256 KB. A próxima fase coloca tudo em módulos.
- Salvar depende do login no artefato; se falhar, a tela mostra o aviso e não perde o que foi digitado.
