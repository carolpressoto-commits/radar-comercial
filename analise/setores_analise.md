# Aprender › Setores · Análise do segmento

Bloco novo no topo de Aprender › Setores, com seletor dos 5 segmentos.

## Mapa da cadeia
Cada segmento tem um desenho próprio:
| Segmento | Desenho | Elos |
|---|---|---|
| Automotivo | carro com pontos clicáveis (motor, freios e pneus, direção, eletrônica, bancos, transmissão, carroceria) | Tier 3 → Tier 2 → Tier 1 → OEM → Reposição |
| Farmacêutico | cápsula | IFA, Embalagem → Laboratórios, Saúde animal → Distribuição |
| Hi tech | placa de circuito com chips | Componentes, Conexão → Equipamentos (EMS) → Distribuição |
| Consumo | gôndola e carrinho | Matérias-primas, Embalagens → Alimentos e bebidas, Higiene e beleza, Moda e casa → Atacado |
| Industrial | engrenagens girando | Insumos básicos → Componentes → Máquinas, Elétricos → Distribuição |

- Cada elo mostra o número de empresas de SP (médio e grande porte, pela atividade CNAE), o que produz e o que costuma importar.
- Ao tocar no elo: lista das empresas de SP daquele elo, ordenadas pela nota comercial.
- Ao tocar na empresa: perfil com atividade, capital, origem, unidades, de quem compra e para quem vende (por elo), notas Fit, Momento e Acesso, as maiores empresas do elo seguinte (clientes potenciais, não confirmados), Preparar visita e Salvar na carteira.
- Limite honesto: não existe dado público de quem fornece para quem; as ligações são entre elos, não contratos entre empresas.

## Tendências e futuro
Abas: Tecnologia e IA · Geopolítica e regras · Concorrentes e modelos · Cresce e cai · 3, 5 e 10 anos · No frete. Fontes listadas por segmento. Perspectivas são leitura do Radar, não previsão.

## Arquivos
- analise/industria.json (novo dataset `industria`, pesquisa de nov/2026 com fontes)
- painel/radar_industria.js (calcs ind_elos, ind_empresas, ind_perfil; draws ind_sel, ind_mapa, ind_elo_det, ind_perfil, ind_tend)
- painel/index.html (bloco no topo de Setores, texto de abertura); painel/radar_theme.css

## Testes
- Motor 28/28; regressão 60/60 igual à fase 7.
- Playwright desktop e celular: os 5 desenhos, clique em ponto do carro, elo, empresa e perfil; zero erros.
- Correção extra: o cálculo de regulatório em Preparar visita quebrava quando um alerta vinha sem NCM (visto no registro do painel); corrigido.

## Pendente
- Conteúdo de tendências é estático (nov/2026); revisar a cada trimestre ou junto da tarefa mensal.
- Página principal em 253 KB de 256 KB.
