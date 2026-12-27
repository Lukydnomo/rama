# Medir o desempenho das campanhas

Ferramentas de desenvolvimento: nada aqui é carregado pelo site nem copiado para o Apps Script. Rodam o backend e a página da campanha **deste projeto**, com dados sintéticos e um relógio simulado, e contam o que cada cenário custa. Cada comando leva de poucos segundos a cerca de um minuto.

```bash
deno run --allow-read testes/desempenho/cenarios.js                  # 10 minutos: parada, com rolagens, em combate
deno run --allow-read testes/desempenho/cenarios.js --so A,C,D,E,F,G,H,I --servico
deno run --allow-read testes/desempenho/sessao.js                    # sessão de 4 horas
deno run --allow-read testes/desempenho/sessao.js --intensa
deno run --allow-read testes/desempenho/operacoes.js                 # cada pedido, sozinho
deno run --allow-read testes/desempenho/mesas.js --so goblins,hda    # a mesa de um sistema, quando as fichas mudam
```

As opções de cada um estão no alto do arquivo. O custo de uma falha: `cenarios.js --so J,K,L`. As imagens de quem está com a vez: `--so M,N,O` (repetindo as mesmas pessoas, sem fotos, e com trocas e remoções). A aba Rolagens: `--so D,P` (com 25 e com 100 abertas) e `--so Q,R,S` (uma rolagem: sem falha, com uma falha por pessoa e com 4 minutos dela).

## O que é medição e o que é projeção

A segunda linha da saída diz qual das duas é.

- **IMPLEMENTAÇÃO** (o padrão): os arquivos de `js/` de verdade, no DOM mínimo dos testes. É só este que diz quanto o código de agora custa.
- **MODELO** (`--modelo`) e **PROJEÇÃO** (`--ideias nome`): uma imitação curta da página, em `comum.js`, para ensaiar uma ideia antes de escrevê-la. A ideia nova entra em `paginaModelo`; compare a projeção com `--modelo`, nunca com a implementação. Ideia implementada sai de `--ideias` e passa a fazer parte do modelo.
  - Nenhuma ideia em ensaio agora. `dup` (a aba Rolagens não busca as rolagens duas vezes) foi implementada em 26/12/2026, e a medida bateu com a projeção.
  - Os cenários de BRUTAL (`--so brutal --modelo`) só existem no modelo.

## Comparar o antes e o depois

Antes de mexer, copie `js/` e `backend/` para uma pasta fora do projeto. Depois, rode o mesmo comando com e sem ela:

```bash
deno run --allow-read testes/desempenho/sessao.js --site=C:/caminho/antes --backend=C:/caminho/antes/backend
deno run --allow-read testes/desempenho/sessao.js
```

A semente dos sorteios é fixa: duas rodadas iguais dão o mesmo resultado.

## O que os números não dizem

São contagens do simulador. Não há tempo do Google, fila entre execuções, cota nem descarte espontâneo do cache. As fotos e as miniaturas da página, o combate e as rolagens recebidas entram; a ficha aberta conta só os pedidos de abrir e de gravar.

Resultados guardados: [docs/PERFORMANCE.md](../../docs/PERFORMANCE.md), "Buscas juntas na campanha aberta".
