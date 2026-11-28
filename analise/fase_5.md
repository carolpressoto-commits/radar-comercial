# Radar Comercial: fase 5 (Company Intelligence)

Data: 23/11/2026.

## O que mudou

| Item | Classe | Onde |
|---|---|---|
| Perfil por empresa (raiz de CNPJ) no motor: unidade de referência (matriz, ou a de maior capital), CNAE, setor, cidade, região, capital, origem do capital, unidades e cidades | O | `RC.perfis`, cálculo `emp_perfis` |
| Posição da empresa por capital social no setor e na classe CNAE (Company Ranking) | I | `RC.posicao`, `emp_benchmark` |
| Movimento em 24 meses: unidades abertas e encerradas (Company Behavior) | I | `emp_benchmark` |
| Empresas comparáveis (Similar Company Discovery): nota de 0 a 100 com motivos e 5 focos de peso (equilibrado, atividade, porte, região, origem do capital); cada comparável tem botão "Preparar visita" | I | `RC.similaridade`, nova sub-aba Conta › Comparáveis |
| Busca unificada: escolher a empresa em Grupo e unidades agora também a escolhe em Preparar visita (e vice-versa, já existia) | O | `emp_grupos` (`cnpj_matriz`), `em_lista` |
| Nome fantasia mascarado pela Receita ("********") cai para a razão social | O | `RC.perfis` |
| Escritas fora de desenho: estado inicial das sub-abas no HTML; botão "Ver top 15" dos rankings dentro da própria tabela; produto escolhido destacado no ranking | O | `index.html` (`rcTable`) |
| Registro de métricas: 18 indicadores (novos: posição, comparáveis, movimento) | O | `analise/metricas.json` |

## Testes

- Fórmulas: 22 de 22 (novos: perfil por raiz, similaridade alta e baixa, efeito dos pesos, posição por capital).
- Regressão: 60 comparações em 5 recortes, todas idênticas à fase 4.
- Fluxo: Bosch (matriz Campinas) › Comparáveis: 19ª do setor automotivo e 1ª da classe CNAE 2941 por capital; comparáveis Mahle, KSPG, Thyssenkrupp Campo Limpo; foco "origem do capital" troca a lista; "Preparar visita" abre a visita da comparável e Grupo e unidades acompanha. Computador e celular, sem erros.

## Limites assumidos

- Comparável por cadastro, não por comex: a base pública não diz o que cada empresa importa. Por isso a tela avisa e o botão leva à visita, onde o mercado provável e o regulatório aparecem.
- Grupos com mais de uma raiz de CNPJ (ex.: Mahle Metal Leve e Mahle) aparecem como empresas separadas.
- Capital social mede porte da empresa inteira, não volume importado.

## Próximo passo proposto (aguarda validação)

Fase 6, Geographic Intelligence: mapa de SP por município com as coordenadas da dimensão, corredores país → cidade, e portos e aeroportos (URF e via) por NCM no nível do estado via Comexstat.
