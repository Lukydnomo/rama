# O formato da ficha.

O que é uma ficha. Definido em `js/ficha.js`, que também é quem cria a ficha
padrão e normaliza o que chega de fora. Onde ela é guardada — inteira em
`fichaJson` (formato antigo) ou em blocos (v2.15) — é assunto do backend, e não muda
nada aqui: ver [DATABASE.md](DATABASE.md).

## Hora de Aventura — schema 42 (entrega em desenvolvimento)

`tipoFicha: "hda"` e o bloco `hda` (`js/hda/regras.js`, `RAMAHdA.normalizar`). As regras estão
em [HDA.md](HDA.md).

```jsonc
"hda": {
  "versao": 1,
  "tipo": "heroi",                    // heroi | principal | secundaria | figurante (p. 16–17)
  "conceito", "ocupacao", "aparencia", "conhecidos", "familia", "notas", "diario",   // texto
  "historico": "",                    // a BIOGRAFIA, texto da pessoa (folha, página 1)
  "registro": [{ "id", "em", "tipo", "texto", "autor" }],   // o registro mecânico (compras, mesa)
  "tamanho": "medio",                 // diminuto | pequeno | medio | grande | gigante
  "modoCriacao": "padrao",            // padrao (5, 4 e 3) | alternativa (seis pontos)
  "mestreAutorizou6": false,
  "atributos": { "jeitinho": 2, "confusao": 2, "musculos": 2, "cachola": 2, "contatos": 2,
                 "esperteza": 2, "falastrice": 2, "maneirice": 2, "teimosia": 2 },   // 2 = sem destaque
  "proezas": [{ "id", "chave", "atributo?", "especificacao", "origem": "criacao|xp|manual|homebrew|temporaria",
                "compra?", "inativa?": { "porCompra" }, "anulada?", "notas" }],   // inativa/anulada: não vale
  "proezasHomebrew": { "hbp-…": { /* a cópia da proeza da biblioteca */ } },
  "defeito": { "tipo", "descricao?", "acao?", "nome?", "gatilho?", "consequencia?",
               "enfrentamento?", "homebrewId?" } | null,
  "equipamento": [{ "id", "nome", "chave", "tipo", "atributo", "bonus", "automaticos", "acoes",
                    "equipado", "disponivel", "origem", "notas", "pocao?", "efeitos?", "homebrewId?" }],
  "magia": { "escola", "foco": { "nome", "disponivel" },
             "encantamentos": [{ "id", "nome", "escola", "nivel", "efeito" }] },
  "xp": { "lancamentos": [{ "id", "valor", "motivo", "em" }],
          "compras": [{ "id", "tipo", "custo", "em", "autor", "proezaNova", "proezaAntiga", …,
                        "desfeita?": { "em", "autor" } }] },   // desfeita: fica no histórico, não vale
  "criacao": { "concluida", "etapa", "equipamentoInicial", "objetos", "objetoUnico",
               "narrativos", "beneficiosAplicados", "concluidaEm" },
  "estado": { "dano", "danoEspecial", "ph", "saudeTemporaria", "derrotado",
              "estados": [{ "chave", "parametro?", "duracao", "homebrew?" }],
              "formas", "tamanhoAtual", "marcadores", "usosPH", "temporarios",
              "tempo": { "aventura", "sessao", "cena", "rodada", "turno" } },
  "local": null,                      // a mesa local, numa ficha sem campanha
  "operacoes": []                     // opId da Mesa de Ooo já aplicados
}
```

Nada calculado é gravado (saúde, reserva, limiares e espaços saem do motor). Estados Homebrew
levam a cópia (`homebrew`) e a chave versionada `hbe-…`. Sem conversão: as outras fichas não
mudam; o schema subiu para uma aba antiga recusar a ficha em vez de tratá-la como de um sistema
desconhecido.

**Biografia, registro e diário são três coisas.** `historico` é o texto que a pessoa escreve;
`registro` guarda as linhas que o sistema anota (compras com XP, operações da mesa; as 120 mais
recentes); `diario` é o diário de aventuras da página 2. Uma ficha gravada antes desta separação,
com `historico` em lista, tem a lista lida como `registro` e o histórico fica vazio — nada vira
`"[object Object]"` e nada é inventado. Os limites de texto são os mesmos na tela e na gravação
(`RAMAHdA.LIMITES_TEXTO`): conceito 300, ocupação 200, família 300, aparência 2000, histórico,
conhecidos e notas 6000, diário 12000.

**O que entra em contas permanentes não é cortado.** Lançamentos e compras de XP, proezas e
objetos têm um limite declarado (`RAMAHdA.LIMITES`: 2000 lançamentos, 600 compras, 150 proezas,
200 objetos, 120 encantamentos); no limite, a inclusão nova é recusada com motivo **antes** de
gravar — nada antigo some do saldo. Compras desfeitas continuam na lista, marcadas.

## Progressão personalizada da Universal — schema 41 (entrega em desenvolvimento)

Módulo **opcional** (`modulos.progressao === true`; nasce desligado e uma ficha
até a 40 abre como estava). Motor: `js/progressao.js` (`RAMAProgressao`). Desligar
o módulo só esconde a aba: nada é apagado nem reaplicado.

```jsonc
"progressao": {
  "versao": 1,
  "modelo": {                       // a definição — separada do estado
    "id", "nome", "descricao?", "manual?": true, "rev": 1,
    "fonte?": { "homebrewId", "rev", "nome" },          // de onde veio (Homebrew)
    "contadores": [{ "id", "nome", "sigla", "inicial", "modo": "acumulado|saldo", "unidade?", "descricao?" }],
    "eixos": [{ "id", "nome", "sigla", "inicial", "passo", "maximo": null, "unidade?", "descricao?",
      "avanco": { "manual", "contadorId", "limiarInicial", "limiarPasso" },
      "rotulos": [{ "id", "valor", "texto" }],
      "etapas": [{ "id", "valor", "nome?", "descricao?", "limiar?", "manual?", "requisitos?", "ganhos": [] }],
      "repeticoes": [{ "id", "nome", "inicio", "cada", "fim?", "ganhos": [] }] }],
    "melhorias": [{ "id", "nome", "descricao?", "custo", "contadorId", "maximo?", "requisitos?", "ganhos": [] }]
  },
  "estado": {
    "modeloId",
    "lancamentos": [{ "id", "contadorId", "valor", "motivo", "autor", "em", "estornoDe?" }],   // estorno: lançamento ao contrário que aponta para o original
    "aquisicoes": [{ "id", "tipo": "etapa|compra", "eixoId?", "valor?", "geracao?", "melhoriaId?", "vez?",
      "nome", "motivo": "contador|requisitos|manual|compra|adocao", "modo": "aplicado|incorporado|texto",
      "custo?": { "contadorId", "valor" }, "modeloRev", "digital?", "digitalDef?", "ativa", "autor", "em",
      "desfeita?": { "autor", "em", "motivo" }, "revisoes?": [{ "em", "autor", "ref", "motivo", "antes" }],
      "ganhos": [{ "ref", "nome?", "resumo?", "estado": "aplicado|pendente|concluida|manual|incorporado",
        "escolhidas?": [id], "distribuicao?": { "opcaoId": pontos },
        "efeitos": [{ "alvo", "op", "delta?", "resultado?", "anterior?", "novo?", "criado?": { "tipo", "id", "donoId?", "nome" },
          "rolagem?": { "formula", "total" } }] }] }],
    "arquivados": [{ "id", "modeloNome", "em", "autor", "aquisicoes", "lancamentos" }],  // ao trocar de modelo
    "adocao?": { "id", "em", "autor" }   // a última adoção confirmada (reenviar a mesma prévia não aplica de novo)
  }
}
```

- **Ganho:** `{ id, tipo: fixo|escolha|distribuicao|texto, nome?, descricao?, manual?,
  alvo?, op?: somar|definir|conceder|recuperar, valor?, concessao?, alternativas?,
  opcoes?, quantidade?, pontos?, componente? }`. **Alvo:** `{ tipo, id, parte, chave,
  periciaId? }`, com tipos atributo, status, defesa, pericia, novaPericia, habilidade,
  custom, campo e contador; `chave` (sigla ou nome) religa o alvo noutra ficha.
- **Requisito:** `{ op: e|ou, itens }` (até 3 níveis, 12 itens) de folhas `{ fonte, alvo,
  chave?, cmp, valor }`, com fontes eixo, contador, aquisicao, atributo, status, pericia,
  custom e campo.
- **Valores derivados, nunca gravados:** o patamar de cada eixo (o maior valor das etapas
  ativas) e cada contador (inicial + lançamentos + ganhos de contador − custos ativos,
  estes só no modo `saldo`). `@SIGLA` de eixo ou contador vale nas fórmulas e nas regras
  da Universal (fonte `progressao` das condições).
- **Os ganhos escrevem direto na ficha** e a aquisição guarda o efeito (`delta`, ou
  `anterior`/`novo`, ou `criado`). Desfazer reverte só o próprio efeito; o que mudou à
  mão depois fica e vira nota. O componente concedido é uma regra `sempre` com
  `concedida: "Progressão"` na perícia ou no atributo.
- **Ids determinísticos** (`aq-` + hash da etapa/geração ou da compra/número; `pg-`
  para o que é concedido): repetir o envio, recarregar ou sincronizar duas abas não
  duplica; a mesma aquisição nas duas abas fica com a do servidor, com o que ela criou
  (`RAMASync`, `prepararMescla`); o gasto novo de uma aba que não cabe no saldo deixado
  pela outra é recusado inteiro, com aviso. O sorteio de um ganho fica em `rolagem` e não
  é refeito.
- **A oferta autorizada:** `digitalDef` é o hash da definição do passo confirmado (custo,
  contador, forma de aplicar, cada ganho e se ele é manual); `digital` soma a isso o valor
  previsto de cada ganho (o `+@FOR` calculado). Uma aquisição que só uma aba tem sai da
  ficha antes de juntar os campos (o conflito mostra só a edição à mão) e é decidida depois
  das escolhas do conflito (`validarMescla`): se a definição, o valor efetivo, o saldo ou os
  requisitos não valem mais com o que ficou, ela sai inteira, com aviso; se valem, é
  aplicada de novo pelas regras da confirmação sobre o estado escolhido (limite do atual,
  recuperação até o máximo de agora), com as escolhas e os sorteios registrados. O valor
  efetivo das alternativas e distribuições escolhidas é conferido nessa reaplicação, e a
  prévia refeita usa essas escolhas (uma alternativa de +2 em Força alimenta o `+@FOR`
  seguinte da mesma compra). As edições à mão feitas entre as novas voltam no lugar delas,
  como o número digitado, quando a outra aba não editou o mesmo número. Quando as duas
  editaram, o conflito mostra o número digitado aqui. Se a pessoa fica com ele, ele não
  muda: a compra aceita entra no histórico como foi feita aqui. Aquisição antiga sem `digitalDef` confere a `digital` contra as duas
  formas; sem nenhuma, só passa pelo saldo e pelos requisitos.
- **`valor` e `delta`:** `valor` é o ganho autorizado (+5); `delta` é o que entrou de fato
  (+5 em 19/20 entra +1). Desfazer usa o `delta`.
- **`absorvido` (opcional, só `true`):** um total foi digitado no número depois deste
  efeito (os campos da ficha chamam `RAMAProgressao.marcarTotal`; os botões − e + não).
  Desfazer devolve o custo e reverte o resto da aquisição, mas não mexe nesse número. Na
  conciliação, a edição volta como o total digitado; sem a marca, pela diferença.
  Históricos antigos não têm o campo e desfazem pela diferença.
- **`resultado` da soma:** o valor logo depois de aplicar o `delta`. Desfazer uma soma
  baixa, pelo mesmo `delta`, o `resultado` das somas seguintes e o "antes" da primeira
  definição posterior, enquanto a corrente não tiver uma edição à mão no meio. Sem
  definição adiante, o número inteiro baixa. Desfazer uma definição move pelo mesmo tanto
  o `resultado` das somas registradas depois dela.
- **Estorno pelo vínculo:** `estornoDe` é o id do lançamento desfeito (atravessa a
  exportação como `#ref:progLancamento:n`). Um estorno antigo `est-…` sem o campo ganha o
  vínculo na normalização quando `est-` + hash(id do original) confere; o que não confere
  fica sem vínculo e a tela avisa, sem casar por motivo e valor.
- **Substituições empilhadas:** desfazer um `definir` ou uma soma com um `definir`
  posterior ativo no mesmo alvo mantém o número e corrige o `anterior` do posterior. Duas
  definições feitas ao mesmo tempo em abas diferentes (mesmo `anterior`) não se desfazem
  uma à outra.
- **Importação:** listas novas em `#ref:` (`progModelo`, `progEixo`, `progEtapa`,
  `progGanho`, `progAquisicao`…); as refs de ganho viajam como arrays e voltam com os
  ids novos. O registro Homebrew (`tipo: "progressao"`, `modelo: { sistema: "universal",
  grupo: "estrutural", subtipo: "progressao", def }`) leva os ids internos como `pid`.

## Testes da ficha Universal — schema 39 (entrega em desenvolvimento)

Quem compõe, prevê e rola é `js/testes-universais.js`. Todos os campos abaixo só
existem quando usados: uma perícia simples não mudou.

- **Atributo:** `contagem` (`maior`, `menor`, `soma`) vale também para o `dado`, não
  só para a `formula`. Numa ficha até a 38, um atributo sem fórmula volta a `maior`
  (é como ele rolava). `-2d20` continua sendo "vale o menor". `regras?`.
- **Perícia:** `descricao?`, `paiId?` (a principal; um nível só), `modos?`
  (`atributo`: herdar|proprio; `formula`: herdar|propria; `bonus` e `dados`:
  herdar|somar|substituir; `regras`: somar|substituir), `padroes?` e `semPadroes?`
  (vinculados e dispensados), `semRegras?` (regras herdadas que não valem aqui),
  `regras?`, `campos?` (`{ idDoCampo: valor }`).
- **`testes?`:** `{ campos: [{ id, nome, tipo: marcador|numero|texto|opcao, escopo:
  pericia|ficha, opcoes?: [{ id, nome }], valor }], padroes: [{ id, nome, todas,
  formula, contagem, bonus, dadosExtras, regras }] }`.
- **Regra:** `{ id, nome, ativa, ramos: [{ id, tipo: se|senaoSe|senao, condicao?,
  efeitos }] }`. Condição é um grupo `{ op: e|ou, itens }` de grupos e comparações
  `{ fonte, alvo?, cmp, valor? }`. Efeitos: `componente` (nome, operacao, valor,
  acumula?), `bonus`, `dados`, `rolagem` (formula), `contagem`. Listas fechadas, sem
  código. Condição que aponta para algo que saiu da ficha: a regra não roda.
- **Ordem:** padrões de todas → vinculados → principal → a própria → regras, na mesma
  ordem. O que vem depois vale sobre o que veio antes.
- **Fórmulas:** `@FOR` é o valor; `rolar(@FOR)`, uma rolagem nova; `ultimo(@FOR)`, o
  último resultado real da página aberta (não é gravado); `@ATRIBUTO`, o vinculado.
- **Importação:** os ids trocam e os vínculos são refeitos por `#ref:` (listas novas:
  `custom`, `campo`, `opcao`, `padrao`, `regra`).
- O número também protege campos da v9.28 que entraram sem subir o schema:
  `ordem.idade` e os efeitos de itens, habilidades e rituais de Ordem.
- **Efeitos de Ordem** (`ordem.condicoes.efeitos[]`): modificador de tipo `rolagem`
  `{ alvo, tipo: "rolagem", operacao: soma|subtrai, expressao, frequencia: uso|aplicar,
  tipoDano?, resultado? }`. `resultado` `{ rolagem, expressao, total, detalhe, em }` só
  existe em `aplicar`: é o sorteio guardado, nunca refeito ao ler, copiar ou importar.
  `vinculo` `{ tipo: arma|municao, item, nome }` limita o efeito a um item do inventário;
  a importação refaz `item` por `#ref:`. Se o item sai da ficha, o efeito não soma.
- **Amaldiçoar Arma:** `ordem.opcionais.amaldicoarDinamico` (`true` = elemento Dinâmico;
  ausente = Fixo). O elemento do aprendizado continua em `ordem.elemento` do ritual nos dois
  modos, e pode faltar em quem o adquiriu no Dinâmico. O elemento de cada conjuração mora só
  no efeito aplicado (`tipoDano`).
- **Revisões e exceções de Ordem** (todos os campos só existem quando há o que guardar):
  - `registrosDoSistema[]`, na raiz da ficha: `{ ref, tipo, titulo, etapa?, motivo?, mudancas?:
    [{ alvo, rotulo, de, para }], divergencias?: [{ codigo, regra, esperado, escolhido, fonte }],
    relacionados?: [ref], quando, em?, autor?, papel?, importado?, copiadoDe? }`. Sem `em`, está
    pendente; `em`, `autor` e `papel` só o servidor escreve. Confirmado não muda nem sai.
  - `ordem.criacao` `{ atributos, regra, classe: [perícia], livres: [perícia], herdadas? }`: de onde
    veio cada perícia (as da origem seguem em `periciasDaOrigem`) e a distribuição original.
  - `ordem.grausRevisados[pericia]` `{ grau, etapa, absorvidos }`: o novo ponto de partida.
    `absorvidos` são as fontes que já contavam no momento da revisão e não contam outra vez.
  - `ordem.excecoes` `{ trilha?: chave, carga?: true }`; `ordem.escolhas[].ignorarRequisitos`
    continua valendo para as vagas da progressão.
  - `ordem.idade.mesa` `{ beneficios?, desvantagens?: { valor, previsto } }` e
    `companheiro.aceitas` `{ vaga: problema aceito }`.

## Arquivos Secretos 11 — schema 38

- `ordem.arquivo11` **saiu em 27/12/2026** com a missão pronta do livro. Ao ler uma
  ficha antiga, os temporários que a missão deu e ainda restavam saem de
  `ordem.temporarios` (nunca abaixo de zero) e o bloco é descartado. O que veio de
  outra fonte fica. O schema não mudou.
- Veículo operacional (`ordem.arquivo3.veiculos[]`): aceita as 11 regalias do
  AS11 e ganha `reservas: { estepe, extintor }` (ausente = cheio).
- Sem conversão. Uma aba antiga descartaria as regalias novas e o registro; com
  o schema maior ela recusa.

## Reconstrução da importação e aquisições extras — v9.16 / schema 37

Dois campos novos no bloco de Ordem, opcionais; uma ficha 36 abre igual. O
schema sobe para uma aba antiga recusar a ficha em vez de descartá-los.

**`ordem.importacao.reconstrucao`** (`normalizarReconstrucao` em
`js/ordem/regras.js`):

```jsonc
{
  "versao": 1,
  "retrato": { "atributos": { "for": 3 }, "pericias": { "luta": "veterano" } },  // valores do CRIS
  "vagas": { "d6.poderClasse": "vazia" | "desconhecida" },                        // etapas sem escolha
  "absorvidos": { "d4.atributo": { "atributos": { "for": 1 }, "graus": {} },     // o que a base devolveu
                  "extra.x…": { "atributos": {}, "graus": { "medicina": 1 } } }
}
```

As aquisições importadas ganham `entrada` (a chave da entrada do CRIS;
`poder:<id>~<parte>` numa entrada dividida), `componente` e, conforme a
`representacao` nova: `"progressao"` + `vaga`, `"extra"` + `extra`,
`"parte"` + `parteDe`. As etapas reconstruídas são registros comuns de
`ordem.escolhas` (com `procedencia: "cris:<entrada>"`).

**`ordem.extras`** (`normalizarExtras` em `js/ordem/progressao.js`), até 120:

```jsonc
[{ "ref": "x…", "tipo": "poder" | "atributo" | "treino",
   "chave": "golpePesado", "opcoes": {},          // poder
   "atributo": "vig", "valor": 1,                 // atributo
   "pericia": "medicina", "grau": "treinado",     // treino
   "nome": "", "procedencia": "recompensa da missão 3",
   "quando": { "degrau": 6 } | null,
   "depende": { "tipo": "item", "item": "<id do item>", "emUso": true }
            | { "tipo": "aquisicao", "chave": "…" } | { "tipo": "condicao", "texto": "…", "ativa": true } | null,
   "excecao": { "motivo": "…" } | null,
   "importacao": "imp-…", "registradoEm": "ISO" }]
```

A identidade é `ref`, não `id`: a exportação apaga todo `id`. O item de
`depende` atravessa o arquivo como `#ref:item:<posição>`.

## Imagens da ficha — v9.13 / schema 36

Em todos os sistemas. A nota ganhou `imagens: [{ ref, legenda }]` (até 12, na
ordem em que aparecem) e a ficha, `retratos`:

```
retratos: null | {
  v: 1,
  ativo: "<id do conjunto>",
  modo: "auto" | "fixo",
  fixo: "normal" | "machucado" | "enlouquecendo",
  conjuntos: [{ id, nome, posicoes: { normal, machucado, enlouquecendo } }]   // até 12
}
```

As posições guardam REFS da biblioteca (`PERSONAGENS_IMAGENS`, ver
[DATABASE.md](DATABASE.md)): a mesma imagem em vários conjuntos é a mesma ref,
nunca outro arquivo. A posição em uso não é gravada — o automático a calcula na
tela pelo estado da ficha (`js/retratos.js`). Sem `retratos`, a foto de sempre
(`PERSONAGENS_FOTOS`), que continua acompanhando o Normal do conjunto ativo para
as listas e a mesa. Sem conversão: nota antiga abre com `imagens: []`.

## Ordem Paranormal RPG II — v9.0 / schema 35

`tipoFicha: "ordem2"` e o bloco `ordem2` (`js/ordem2/regras.js`). O formato
completo está em [ORDEM2.md](ORDEM2.md#a-ficha-fichaordem2-schema-do-bloco-1-ficha-schema-35);
os campos do Playtest Gamma, na seção “Playtest Gamma” de lá (mesmo schema).
Dados-base (atributos e perícias) ficam separados dos efeitos temporários; PV e
PD são os impressos (fichas prontas) ou os decididos (livre/guiada) — nada é
calculado por fórmula. Perfil de regras, ambientação, modo de criação e
procedência (com a versão dos dados do preset) ficam gravados. Sistema à parte
de `ordem`: nenhuma conversão entre os dois. Sem conversão de schema.
Exportar não leva `operacoes`, o estado local da mesa nem o vínculo de relação
com outra ficha; importar dá ids novos. A vocação, a ocupação e as condições
atravessam com a entrada do catálogo em `ref`.

## Tormenta20 — v8.0 / schema 34

`tipoFicha: "tormenta20"` e o bloco `tormenta20` (`js/tormenta20/regras.js`).
O formato completo, campo a campo, está em [TORMENTA20.md](TORMENTA20.md#a-ficha-fichatormenta20).
Nada calculado é gravado (PV, PM, Defesa e perícias saem do motor); o estado
atual (PV, PM, temporários, condições, efeitos ativos, usos) é gravado e
preservado quando um atributo muda. Exportar leva os ids de catálogo do bloco
como `idT20` (a importação apaga `id`) e os devolve; itens, efeitos ativos,
engenhocas e parceiros nascem com ids novos. Sem conversão: uma ficha 33 abre
igual; uma aba ainda na 33 recusa a ficha 34 em vez de descartar o bloco.

## Fórmulas nos atributos — v7.1 / schema 33

Ficha Universal: cada item de `atributos` ganhou `formula` (texto, até 200
caracteres, o mesmo formato da fórmula das perícias: `@SIGLA`, `@{Nome}`,
`NdX`, `+ - * /`, piso/teto/arred/min/max/abs) e `contagem` (`maior`, `menor`
ou `soma`; padrão `maior`, como o dado do atributo sempre valeu). Vazia, o
atributo rola `dado`. `@` é o VALOR de um atributo, nunca outra rolagem. Sem
conversão: uma ficha 32 abre sem fórmula.

## BRUTAL — v7.0 / schema 32

`tipoFicha: "brutal"` e o bloco `brutal` (js/brutal/regras.js):

```
brutal: {
  versao: 1,
  arquetipo: "atleta" | "cetica" | "esbelta" | "heroina" | "inocente" | "nerd" | "relaxada" | "valentona" | "",
  pronomes, interprete,
  apegos: { item: { nome, texto }, relacao: { nome, texto }, desejo: { texto, revelado, reveladoEm } },
  detalhes: { aparencia, historia, notas },
  treino: <Thriller de uma Sobrevivente, sem campanha> | null,
  operacoes: [opId…]
}
```

O estado de jogo de uma campanha NÃO fica na ficha: mora no Thriller da Mesa da
Diretora (`CAMPANHA_BRUTAL`), por campanha. O Desejo Obscuro revelado é a única
marca de jogo que a ficha guarda (vale em qualquer Thriller). Sem conversão: o
schema subiu para uma aba antiga recusar a ficha em vez de tratá-la como de um
sistema desconhecido.

## Evolução por Patentes — v6.13 / schema 31

Ficha de Ordem, campo novo `ordem.patenteConquistada` (inteiro 0 a 4: recruta,
operador, agente especial, oficial de operações, agente de elite). Guardado à
parte de `ordem.prestigio`: com a regra opcional `evolucaoPatentes` ligada,
`R.normalizar` o sobe até a patente que os PP alcançam e nunca o baixa (perder PP
não rebaixa, SAH p. 109); só a correção da mesa, no modo edição, o diminui. Com a
regra desligada, o campo fica guardado sem efeito. Sem conversão: uma ficha 30
abre com 0. As escolhas das patentes ficam em `ordem.escolhas` com etapas
`p<índice>.<tipo>` (por exemplo `p2.trilha`, `p4.trilhaElite`,
`p3.rituaisPatente`).

## Arquivos Secretos 9 — v6.9 / schema 30

Ficha de Ordem, campo novo `ordem.arquivo9` (normalizado por
`RAMAOrdemArquivo9.normalizar`, chamado de `R.normalizar`), sem conversão: uma
ficha 29 abre com o estado vazio e nada mais muda.

```
"arquivo9": {
  "tatica": { "planos": [{ "id", "ameaca", "total", "dados", "restantes", "cena", "em" }] },   // até 10
  "analisar": { "cena", "bonus", "efeitoId" },                               // uma vez por cena
  "municiar": { "pacotes", "cena", "rolagens": [] },
  "alvo": { "nome", "vd", "em" } | null,                                      // alvo-prioritário
  "refens": { "rodada", "nomes": [] },                                        // até 3 por rodada
  "ripostar": { "pendente", "rodada" },
  "drones": { "escolha99": "" | "seis" | "segundo", "metralhar" },
  "usos": [{ "opId", "tipo", "em" }]                                          // operações já feitas (60)
}
```

- `item.ordem.as9` (drone de combate tático): `tipo`, `pericia` (Utilitário,
  fixa), `estado` (`danificado`/`quebrado`; ausente = funcionando), `daTrilha`,
  `segundo`. Modificações da trilha levam `daTrilha` e
  `semAcrescimoDeCategoria` no registro.
- Exportar/importar: os ids de `arquivo9` viajam como `ref9` e voltam.

## Arquivos Secretos 7 — v6.5 / schema 29

Ficha de Ordem, campo novo `ordem.arquivo7` (normalizado por
`RAMAOrdemArquivo7.normalizar`, chamado de `R.normalizar`), sem conversão: uma
ficha 28 abre com o estado vazio e nada mais muda.

```
"arquivo7": {
  "contatos": [{ "id", "cena", "elemento", "perdeu", "em" }],          // Exorcizado, 1 por cena
  "procedimento": {
    "registros": [{ "id", "dia", "trilha", "elemento", "marco", "cura", "componente", "sacrificio", "temporarios", "em" }],
    "semProcedimento": [dia], "usos": [{ "id", "chave", "periodo", "alvo", "em" }],
    "tocados": [{ "id", "nome", "escolha", "em" }],
    "periciasConhecimento": [], "periciasApavorante": [], "rituaisMarcados": [],
    "rituais99": { "elemento", "medo" }, "corporeidade": "", "acoplado": ""
  },
  "vampirismo": { "corpos": [{ "id", "alvo", "forma", "cena", "porMim", "encerrado", "em" }],
                  "consumos": [{ "id", "corpoId", "vaso", "forma", "cena", "beneficiario", "paraMim", "escolha", "modo", "valor", "efeitoId", "em" }] },
  "submerso": { "ativo", "profundidade", "natacao", "oxigenio", "testes", "efeitoId", "cena", "em" },
  "infeccao": { "ativa", "desde", "estagio", "treinoPorBonus", "falhasSeguidas", "testes": [...], "efeitos": [], "curadaEm" },
  "exposicoes": [{ "id", "tipo", "valor", "dobro", "em" }],
  "usos": [{ "opId", "tipo", "em" }]                                     // operações já feitas
}
```

- Listas com teto (40; consumos, 80) e ids únicos (repetido entra uma vez).
- `item.ordem.as7` guarda o estado dos itens do AS7 (Carranca, Pé de Coelho,
  Sal, Terço) — só o que vale; registro sem id ganha um.
- `ordem.condicoes.limiteExtra.morrendo`: turnos a mais em morrendo (Ser
  Testado de Morte), posto e tirado conforme o dia — não acumula ao recarregar.
- Exportar/importar: os ids de `arquivo7` viajam como `ref7` (a importação
  apaga todo `id`) e voltam; os `usos` mantêm os opIds, então nada se repete
  depois de importar. As listas são mescladas por id na sincronização
  (`js/sync.js`).

## Suplementos — v6.1 / schema 28

Campo novo no nível da ficha, comum a todo sistema que tem suplementos
(`js/suplementos.js`):

```
"suplementos": ["ordem.sah", "ordem.as2"]   // ligados
```

- **Ausente**: ficha anterior à v6.1 — todos os suplementos ligados, como antes.
- **Lista vazia**: só o livro básico.
- Ids desconhecidos saem na normalização; a ordem é a do cadastro.
- Vale só para NOVAS escolhas: nada que a ficha já tem é removido ou recalculado.
- Acompanha salvar, duplicar, copiar e exportar/importar (é parte do JSON).

## Malditos Goblins — v6.0 / schema 27

Um quinto tipo: `tipoFicha: "goblins"`, com o bloco `goblins` normalizado por
`RAMAGoblins.normalizar` (`js/goblins/regras.js`). O schema sobe para **27 sem
conversão**: nenhuma ficha antiga muda; uma aba aberta numa versão anterior
recusa gravar.

```
"tipoFicha": "goblins",
"goblins": {
  "v": 1,
  "criacao": { "modo", "concluida", "sorteios": [...], "equipamentoAplicado", "nomeSugerido", "pendenciaDeNome" },
  "nomeDeFamilia", "ocupacao", "descritor", "supimpa", "modEscolhido",
  "caracteristicas": [{ "id", "chave", "quantidade" }],
  "equipamentoInicial": índice | null,
  "escolhas": { "armaFavorita", "especieInimiga", "magias": [3], "grupoWar", "equipamentoWar": [2], "inicialCthulin" },
  "nivel": 1..4, "epicas": [{ "ocupacao", "nivel" }],
  "ajustes": [{ "id", "atributo", "valor", "motivo", "pagina", "dia" }],
  "ferimentos",
  "itens": [{ "id", "chave", "categoria", "nome", "equipado", "quantidade", "municao", "durabilidade",
              "precisaRecarregar", "arremessado", "destruido", "consumido", "aceso", "magico", "personalizado", "nota" }],
  "efeitos": [{ "id", "chave", "nome", "ate", "turnos", "mods", "dados", "ataque", "item", "alvo",
                "semAtaque", "semAgir", "semEsquiva", "imuneFogo", "porMinuto" }],
  "marcas": { "dia": {}, "batalha": {}, "turno": {} },
  "tempo": { "dia", "batalha", "turno" },
  "estado": { "situacao", "causa", "marcas", "vozGoblin", "pendenteEpico" },
  "opcoes": { "vozGoblin", "deuRuim", "niveisEpicos", "explosoesManuais", "adaptacoes": { "cthulin", "pokepragas", "wargoblin", "goblinHigh", "vale" } },
  "adaptacoes": { "cthulin": {medo}, "pokepragas": {...}, "goblinHigh": {...}, "vale": {...} },
  "linhagem": { "anterior": {id,nome}|null, "seguinte": {id,nome}|null },
  "historico": [...], "operacoes": [ids], "seq"
}
```

- `ate`: `proximoAtaque`, `proximoTeste`, `turnos`, `fimDaBatalha`, `fimDoDia`,
  `manual` — marcos do jogo, nunca relógio.
- `situacao`: `ativo`, `morto`, `explodiu`, `explodiuDeAlegria`, `louco`,
  `sumiu`, `mortoVivo`. Fim de jogo não apaga nada.
- Os atributos NÃO são gravados: `calcular()` os monta em camadas a cada vez.
- Desligar uma adaptação não apaga o bloco dela.
- Junto de cada gravação vai `resumoGoblins`; o servidor calcula a projeção do
  painel de novo, com o motor.

## Vampiro: A Máscara — v5.0 / schema 25

Um quarto tipo: `tipoFicha: "vampiro"`, com o bloco `vampiro` normalizado por
`RAMAVampiro.normalizar` (`js/vampiro/regras.js`). O schema sobe para **25 sem
conversão** — só para uma aba aberta na versão anterior recusar a ficha em vez
de descartar o bloco ao gravar. Fichas de Ordem, Oblívio e Universais não mudam
e passam ao 25 na primeira gravação. Detalhes e regras: [VAMPIRO.md](VAMPIRO.md).

```
"tipoFicha": "vampiro",
"vampiro": {
  "v": 1, "natureza": "vampiro" | "carnical" | "mortal",
  "conceito", "cla", "senhor", "geracao", "idade", "predador", "ambicao", "desejo",
  "perdicaoParametro",                 // Malkaviano: categoria; Ventrue: presa
  "atributos": { forca, destreza, … },  // BASE da criação
  "habilidades": { … }, "disciplinas": { … },
  "especializacoes": [{ id, habilidade, nome, origem }],
  "poderes": [{ id, chave, origem }], "rituais": [ … ], "formulas": [ … ], "metodoAlquimia",
  "vantagens": [{ id, chave, pontos, nota, origem }],
  "fichas": [{ id, ficha, nivel, origem }],        // Fichas de Conhecimento, nível a nível
  "sangueRalo": { qualidades: [], defeitos: [] },
  "convicoes": [{ id, texto }], "pilares": [{ id, nome, convicaoId, estado }],
  "humanidadeBase", "maculas", "potenciaBase", "fome", "fracaoDeFome",
  "vitalidade": { superficial, agravado }, "forcaDeVontade": { superficial, agravado },
  "ressonancia": { tipo, temperamento, discrasia, fonte } | null,
  "estado": { torpor, estacado, morteFinal, frenesi, compulsao, degeneracao, wassail, … },
  "efeitos": [{ id, chave, nome, origem, duracao, dados }], "lacos": [ … ], "formulasProntas": [ … ],
  "compras": [{ id, tipo, alvo, de, para, custo, credito, noite }],   // XP nível a nível
  "ajustes": [{ id, tipo, alvo, valor, origem, motivo }],
  "xp": { recebido, historico: [ … ], creditos },
  "criacao": { concluida, distribuicao, predador: { especializacao, disciplina, poder, escolhas }, … },
  "equipamento": [ … ], "notas",
  "tempo": { sessao, noite, cena, turno }, "marcas": { sessao, noite, cena },
  "historicoDeEventos": [ … ], "operacoes": [ opIds ]
}
```

- **Camadas**: o valor de um Atributo, Habilidade, Disciplina, da Humanidade e
  da Potência é base + concessões (clã, idade, Predador — calculadas, nunca
  gravadas) + compras + ajustes. **Saldos** (dano, Fome, Máculas, estados,
  efeitos) são guardados e nunca recalculados.
- Junto de cada gravação vai `resumoVampiro` (clã, natureza, geração, trilhas,
  Fome, Humanidade, Máculas, Potência, estado, Ressonância, XP) — recalculado no
  servidor com o motor. Convicções, Pilares, Laços e notas nunca entram nele.

## O sistema da ficha — v4.0 (schema 24, sem mudança de forma)

`tipoFicha` é lido pelo registro central (`js/sistemas.js`):

- vazio → a regra das fichas antigas (Universal);
- conhecido (`ordem`, `oblivio`, `vampiro`, `goblins`, `universal`) → ele;
- um identificador que esta versão não conhece → **fica como veio**, nunca vira
  Universal. A ficha abre só para leitura e nada é gravado por cima dela;
- o que nem identificador é (um arquivo adulterado) → a regra das antigas.

O bloco de regras de cada sistema (`ordem`, `oblivio`) é normalizado pelo motor
do sistema e **preservado como veio** quando o motor não está na página (antes
da v4.0, o bloco de Ordem sumia numa página sem `js/ordem/regras.js`). Um bloco
de outro sistema que exista na ficha também fica. As perícias padrão e os
módulos configuráveis são capacidades do sistema no registro.

## Oblívio — v3.0 / schema 24

Um terceiro tipo: `tipoFicha: "oblivio"`, com o bloco `oblivio` normalizado por
`RAMAOblivio.normalizar` (`js/oblivio/regras.js`). Ficha antiga não é convertida:
universal e Ordem continuam como estão e passam ao schema 24 na primeira
gravação sem mudar de tipo. O tipo não muda depois de criado. Sem o motor
carregado na página, o bloco cru é preservado como veio (nunca vira universal).

```jsonc
"tipoFicha": "oblivio",
"oblivio": {
  "v": 1, "papel": "age|cuida|protege|resolve|sabe",
  "atributos": { "carne", "forca", "fuga", "determinacao", "mente" },   // 0–10
  "maximos": { … }, "perdas": { "determinacao" },
  "escolhas": { "dano": "carne|fuga", "inventario": "carne|forca", "menosRegioes": "|proteses|aprimorar|irAlem", "protecaoContra": "carne|fuga" },
  "especializacoes": [ { "id", "conhecimento", "origem": "papel|mente|habilidade|mesa", "ref" } ],
  "motivacao": { "chave", "texto", "abandonada" },
  "corpo": { "regioes": [ { "chave": "torso|bracoE|bracoD|pernaE|pernaD", "estado": "organica|protese|ausente",
                            "limite", "estresse", "falhasExtremas", "curaTemporaria" } ] },
  "limiteAjustes": [ { "id", "valor", "origem", "ref", "nota" } ],
  "coragem": 0, "coragemIniciada": true,            // SALDO: recalcular não devolve gasto
  "habilidades": [ { "id", "chave", "origem", "ref", "param" } ],
  "mazelas": [ { "id", "chave", "param", "origem" } ],
  "foraDeAcao": { "ativo", "retorno", "historico": [ { "id", "vez", "missao", "fardo", "quando", "contaComo" } ] },
  "morte": { "causa", "quando" } | null,
  "fardos": [ { "id", "chave", "param" } ],
  "inventario": { "itens": [ { "id", "chave", "nome", "estado": "carregado|guardado|derrubado|arremessado|destruido",
                               "regiao", "qtd", "usos", "estresse", "ataques", "modificacoes": [ { "chave", "param" } ],
                               "fabricado", "corrompido", "prontidao" } ], "moedas" },
  "usos": [ … ], "efeitos": [ … ], "reservas": { … },
  "missao": { "id", "concluidas", "aplicadas": [] },
  "descansos": …, "escolhasPendentes": [ { "id", "tipo", "texto", … } ],
  "contexto": { "cena", "tipoDeCena", "rodada", "partida", "n" },   // o tempo da ficha avulsa
  "ajustes": { "bonusEspecializacao": 2|3, "zona": "d20|d6|2d6", "testeDeFuga", "desgasteParcial", "errante" },
  "operacoes": [ "op-…" ]                             // ids já aplicados (até 300)
}
```

Junto de cada gravação vai `resumoOblivio` (Papel, Estresse por região, Coragem,
Mazelas, estado, Proteção, Velocidade, Dano, Fôlego, Fora de Ação na Missão),
calculado no navegador como o `resumoRecursos` de Ordem; o servidor confere a
forma ao montar o painel da mesa. Exportar e importar levam o bloco inteiro; a
importação troca todos os ids (como em toda ficha) e a Missão em andamento não
viaja. Regras, páginas e interpretações: [OBLIVIO.md](OBLIVIO.md).

## Arquivos Secretos 5 — v2.48 / schema 23

O bloco `ordem` ganha `arquivo5` (vazio numa ficha antiga; nada é convertido).
Tempo é o do jogo (cena, rodada, interlúdio da ficha; missão da cronologia):

```jsonc
"arquivo5": {
  "teorias": [ { "id", "missao", "texto", "em", "resultado": "|correta|incorreta", "por": "mestre|mesa", "resolvidaEm", "concedido" } ],
  "turnos": [ { "id", "missao", "interludio", "em" } ],          // Turno Invertido
  "folego": [ { "id", "cena", "recurso": "pv|pe|pd", "rolagem", "valor", "em" } ],
  "meditacoes": [ { "id", "interludio", "condicao", "limite", "recuperado", "em" } ],
  "ruidos": [ { "id", "cena", "alvo", "efeito", "de": "bonus|penalidade", "em" } ],
  "desafios": [ { "id", "cena", "rodada", "aliado", "ataque", "resultado": "pendente|acerto|erro", "danoExtra", "devolvido", "em" } ],
  "rodada": { "cena", "numero" } | null,                          // a rodada da ficha
  "acido": { "cena", "alvo": "desarmado|arma", "itemId", "itemNome", "amaldicoado", "afinidade", "em" } | null,
  "destruir": [ { "itemId", "itemNome", "cena", "motivo", "em" } ],  // esperando confirmação
  "deadMan": { "id", "cena", "alvos": [], "pericias": [], "graus": { "<perícia>": "treinado|veterano|expert" },
               "afinidade", "encerrado": { "em", "motivo" } | null, "morreu", "missao" } | null,
  "recebidos": [ { "id", "tipo": "aura|parede|direcao|gaiola|deadMan", "de", "ate": "cena|missao|remover", "cena", "missao", "pericia"?, "grau"? } ],
  "aliados": { "aura"|"parede"|"conexao": { "cena", "nomes": [] } },
  "telas": { "armado": true, "cena", "em" } | null,
  "dirigindo": { "cena", "veiculo" } | null,
  "larva": { "efeitoId", "cena", "hostilNaRodada" } | null,
  "nitro": [ { "veiculoId", "cena", "rodada" } ],
  "transmissao": {
    "sino": { "registrado", "registradoEm", "nota", "confirmado", "confirmadoPor": "mestre|mesa", "confirmadoEm" },
    "portadores": { "<poder de Transmissão>": [ "nome", … ] },     // outros portadores, nunca a própria ficha
    "conexao": { "cena", "presentes": [] } | null,
    "sincronia": { "id", "cena", "entrouEm", "participantes": [ { "nome", "personagemId" } ],
                   "iniciativa": { "propria", "usada", "de", "rodadaUsada" } | null, "intencao",
                   "operacoes": [ { "opId", "tipo": "pe|redirecionar", "papel": "autor|alvo", "outro", "valor", "recurso", "natureza": "dano|perda", "em" } ] } | null,
    "pericia": { "cena", "de", "pericia", "atributo", "dados", "grau", "bonus", "em" } | null,
    "poder": { "cena", "de", "chave", "em" } | null,
    "ritual": { "cena", "de", "ritual": { /* retrato */ }, "em" } | null,
    "usos": { "pericia": "<cena>", "poder": "<cena>", "ritual": "<cena>" }
  },
  "selos": { "fabricacoes": [ { "id", "interludio", "quantidade", "custo", "em" } ],
             "usos": [ { "opId", "itemId", "ritual", "em" } ] }      // um selo por opId
}
```

- **Efeito** (`ordem.condicoes.efeitos[]`): `invertido { por, cena, em }` (Ruído de
  Comunicação). Só vale na cena gravada e só vira o sinal de modificadores
  `dados`; fora dela a instância volta ao normal sem migração.
- **Item** (`item.ordem`): `selo { ritual, ritualId, circulo, elemento, custo,
  versao, autor { nome, personagemId }, autoria { caligrafia, supremo },
  fabricacao, criadoEm }` (a autoria vai junto com o selo), `pecas { piercing,
  brinco }` (Joias da Mente; nasce das `pecasPadrao` do catálogo) e `modoSkate:
  "transporte|escudo|arma"`.
- **Veículo** (AS3): `regalias[]` aceita `extra: true` e `por` (Apaixonado por
  Veículos: uma por pessoa, fora do limite) e o veículo guarda
  `direcaoDefensiva`. O tanque máximo passa a sair das regalias (até 10).
- **Criatura**: `ordem.manifestacao: "transmissao"` só com os dois elementos reais
  (Conhecimento e Energia).

Na sincronização, `teorias`, `turnos`, `folego`, `meditacoes`, `ruidos`,
`desafios`, `recebidos` e `selos.fabricacoes` casam pelo `id`; `destruir` pelo
`itemId`; `nitro` pelo `veiculoId`; `selos.usos` e `sincronia.operacoes` pelo
`opId`. Uma aba aberta numa versão anterior recusa a ficha 23 em vez de descartar
esses campos.

## Campos da Defesa na universal — v2.45 / schema 22

```jsonc
"defesa": {
  "dt": 12, "esquiva": 3, "bloqueio": 1, "resistencia": 0,   // os de sempre
  "campos": [ { "id": "uuid", "nome": "Armadura", "valor": 4 } ],  // criados na ficha (até 30, -999 a 999)
  "ocultos": [ "bloqueio" ]                                  // de sempre removidos da tela; o valor fica
}
```

Campo sem nome é descartado; `ocultos` só aceita `dt`, `esquiva`, `bloqueio` e
`resistencia`, sem repetir. Ficha anterior abre com `campos` e `ocultos` vazios. A
sincronização casa `defesa.campos` pelo `id`. Uma aba anterior recusa a ficha 22.

## Compartilhamento — v2.44 (schema continua 21)

O formato da ficha **não muda**: quem tem acesso a uma ficha mora em
`PERSONAGENS_ACESSOS`, fora dela (ver [DATABASE.md](DATABASE.md)). Exportar, importar,
duplicar ou copiar nunca leva concessões de acesso nem troca o dono — o arquivo
exportado já não carrega `id` nem `ownerId`. Fichas sem registros de compartilhamento
continuam com as permissões de antes.

## Fórmulas nas perícias da universal — v2.43 / schema 21

A perícia ganhou `formula` e `contagem`, e `atributoId` pode ser `null`:

```jsonc
{
  "atributoId": null,                       // null = sem atributo, rola só pela fórmula
  "formula": "(@FOR/2 + 1)d6 + @INT",       // "" = o dado do atributo, como antes
  "contagem": "soma"                        // soma | maior | menor
}
```

A fórmula é lida por `js/dados.js` (`lerFormula`, `previaDaFormula`, `formula`),
sem `eval`: números, `@SIGLA` ou `@{Nome do atributo}` (o **valor** do atributo),
dados `NdF` em que quantidade e faces podem ser contas (`@FOR d6`, `(@FOR/2+1)d6`,
`d20`), `+ − * /`, parênteses e `piso teto arred abs min max`. Dado liga mais forte
que `*` e `/`; quantidade, faces e o total arredondam para baixo. Até 12 dados por
fórmula, 100 por grupo e 1000 faces; a quantidade e as faces não podem ter dado.

`contagem`: `soma` (todos os dados somam, sem natural), `maior`/`menor` (o primeiro
grupo da fórmula elege um dado, que é o natural e decide crítico; os outros
somam). Bônus, temporário e dados extras somam por cima nos dois caminhos.

`null` explícito fica `null`; um id que não existe (ou ausente) continua sendo
religado ao primeiro atributo. A fórmula é guardada como foi escrita, mesmo com
erro — quem recusa é a rolagem, com o motivo. Renomear a sigla ou o nome de um
atributo reescreve as fórmulas que o citam (a referência segue o atributo, não o
texto: `RAMATestes.reescrever`), e uma sigla ou nome que já é de outro atributo,
de um eixo ou contador da Progressão ou o `@ATRIBUTO` não é aceito; remover um atributo deixa sem atributo
as perícias com fórmula e avisa quantas fórmulas o citavam. Na importação, `null`
não é tratado como vínculo perdido.

O limite de uma fórmula é 200 caracteres (`RAMADados.MAX_FORMULA`), e quem o
aplica é a digitação e a leitura: guardar nunca corta. Uma fórmula mais longa
fica inteira e não rola. Renomear usa a forma mais curta sem ambiguidade (`@FOR`
no lugar de `@{Nome}`) e, se alguma ainda não couber, não reescreve nenhuma. Na
sincronização, a referência a um atributo que saiu ou perdeu o nome, e dois
atributos que ficariam com o mesmo nome, param a gravação até a pessoa decidir
(`RAMATestes.pendenciasDaMescla`, `js/paginas/ficha-referencias.js`). O tamanho é
conferido no estado final, depois de todos os nomes: uma fórmula que valia nunca é
gravada acima do limite. Eixos e contadores da Progressão seguem as mesmas regras,
pelo id (`eixo:<id>`, `contador:<id>`), inclusive nas fórmulas do próprio modelo;
trocar o modelo passa por `RAMAReferencias.mudarModelo`.

## Ordem das perícias da universal — v2.42 / schema 20

A ficha ganhou `organizacao`, fora do bloco `ordem` (a ficha de Ordem guarda a
dela em `ordem.organizacao`):

```jsonc
"organizacao": {
  "pericias": { "modo": "az" | "maior" | "menor" | "personalizada", "arrumada": true }  // arrumada: opcional
}
```

Os modos são os da ficha de Ordem: alfabética (o padrão, e o que uma ficha
anterior abre), maior ou menor bônus primeiro (bônus fixo + temporário, sem os
dados extras; empate pelo nome) e personalizada. A ordem personalizada é a própria
ordem de `pericias`; `arrumada` marca que a lista já foi posta na ordem da tela
uma vez, e a partir daí escolher a personalizada não a reordena. Modo
desconhecido volta para `az`. Uma aba anterior recusa a ficha 20.

## Fonte Extra e Revoltado — v5.1 (schema 25, sem mudança de forma)

- `ordem.estadoDasOrigens.revoltado = { semAliados: bool }` — a marca "Sem aliados
  em alcance curto" do poder Antes só…. Campo novo dentro de uma coleção aberta;
  fichas antigas abrem iguais.
- A referência de um ritual Extra é `{ fonte: "EXTRA", material }`, sem página. Um
  ritual Barganha Insana copiado antes da v5.1 (`referencia: { fonte: "OPRPG" }`)
  passa a ser lido como Extra ao normalizar a ficha — mesmo id, mesmo
  `origemCatalogoId`, mesma mecânica.

## Barganha Insana — v2.41 / schema 19

O bloco `ordem` ganha `barganhaInsana`, fora da lista de rituais:

```jsonc
"barganhaInsana": {
  "pendentes":  [ { "id": "ritual-…", "cena": "cena-…", "em": "…", "d4": 3 } ],   // d4 só depois de rolado
  "resolvidas": [ { "id": "ritual-…", "cena": "…", "em": "…", "d4": 3, "resolvidaEm": "…" },
                  { "id": "…", "cena": "…", "em": "…", "ignorada": true, "resolvidaEm": "…" } ]  // Jogando sem Sanidade
}
```

Cada `d4` resolvido (não ignorado) sai do máximo da Sanidade. Ids únicos entre as
duas listas (um id nas duas conta como resolvido); até 500 em cada. Na
sincronização, as listas casam pelo `id`; na exportação, o `id` atravessa como
`chave`. Uma aba aberta numa versão anterior recusa a ficha 19.

## Tema dos dados — v2.40 / schema 18

`aparencia` ganha `dados`, o tema de dados do personagem — independente das cores:

```jsonc
"aparencia": { "v": 1, "modo": "conta", "dados": { "id": "sigilo-violeta" } }
```

Sem `dados`, o dado padrão, que acompanha o tema efetivo da ficha. Só a forma do
id é conferida no navegador (`/^[a-z0-9][a-z0-9-]{0,39}$/`): um tema que não está no
catálogo deste navegador não apaga a escolha (a tela usa a reserva). O servidor
mantém a escolha só se a conta dona tem o tema. Trocar as cores não apaga `dados`,
e trocar `dados` não apaga as cores. Na exportação, `dados.id` atravessa como
`dados.tema` (a limpeza apaga todo `id`) e volta na importação; importar para uma
conta sem o tema deixa a ficha no padrão, com aviso. Duplicar na mesma conta leva
a escolha. Uma aba aberta numa versão anterior recusa a ficha 18; uma gravação de
schema < 18 sem `dados` mantém o gravado.

## Arquivos Secretos 4 — v2.38 / schema 17

O bloco `ordem` ganha `arquivo4` (vazio numa ficha antiga; nada é convertido):

```jsonc
"arquivo4": {
  "influencer": { "registros": [ { "id", "tipo": "criatura|ritual", "nome", "catalogoId", "circulo", "cena", "em" } ],
                  "cena": "", "memorizado": { "registroId", "interludio", "ritual": { /* retrato do ritual */ }, "em" } | null },
  "cacador": { "pendente": false, "cena": "", "em": "" },
  "exercicios": { "bonus": 0, "missao": 0, "rolagens": [] },
  "analises": [ { "id", "cena", "em", "participantes": [ { "nome", "valor", "voce" } ] } ],
  "profissao": { "missao", "de", "para", "em" },
  "explorador": { "cena", "membrana", "reduz", "em" } | null,
  "sinestesia": { "ativa", "pares": [["atletismo","percepcao"],[…]], "dia", "san", "em" },
  "terrores": { "interludio", "d100", "pesadelo", "san", "escolha": { "tipo", "chave", "nome", "ritual" }, "usado", "em" } | null,
  "gororoba": { "interludio" }, "ruido": { "cena" }, "olhada": { "cena" },
  "foco": { "itens": [ "<id do item>" ] },           // até 3
  "sobrepor": [ { "id", "cena", "dados", "escolhido", "iniciativaAntes", "iniciativaDepois" } ],
  "granadeiro": { "missoes": [ 1, 2 ] },               // entregas de Meus Bebês
  "backup": { "ativo", "versao": "normal|discente|verdadeiro", "frase", "aparencia", "dia", "sentidos", "efeitos": [], "historico": [] } | null,
  "explosoes": [ { "id", "texto", "em" } ],
  "timers": [ { "id", "nome", "turnos", "restantes", "resolvido", "nota", "em" } ]
}
```

No item de inventário (`item.ordem`): `autoral { autor, autorId, apressado, missao }`,
`foraDoLimite`, `modeloGranada: "40mm"`, `lancador { capacidade, carregadas: [ { id,
nome, origemCatalogoId, espacos, modificacoes, autoral } ] }` e `quaseNovo { pvExtra,
interludio }`; uma modificação pode ter `temporaria: "interludio"` e `interludio`.
Na sincronização, `influencer.registros`, `analises`, `sobrepor`, `explosoes`,
`timers` e `lancador.carregadas` casam pelo `id`. Uma aba aberta numa versão
anterior recusa a ficha 17 em vez de descartar esses campos.

## Tema da ficha — v2.36 / schema 16

Um bloco novo, opcional, **fora** de `ordem` — igual nos dois modelos:

```jsonc
"aparencia": {
  "v": 1,
  "modo": "conta" | "sistema" | "claro" | "escuro" | "personalizado",
  "tema": { ... }     // só com "personalizado": um tema sem id (ver API.md)
}
```

- `"conta"` (o padrão, e o valor de toda ficha sem o campo): a ficha usa o tema
  da conta **de quem está vendo**.
- `"sistema"`: segue o aparelho, mesmo que a conta de quem vê esteja em Claro.
- `"claro"` / `"escuro"`: um tema pronto, fixo.
- `"personalizado"`: uma CÓPIA independente de um tema — apagar ou editar o tema
  da conta de onde ela veio não muda a ficha.

`normalizarFicha()` passa o bloco por `RAMATemaModelo.normalizarAparencia()`:
inválido vira `{ v: 1, modo: "conta" }`, valores inválidos dentro do tema caem
fora. As cores de Ordem Paranormal (elementos e graus) só ficam no tema de uma
ficha de Ordem (v2.37); numa universal, caem fora como as inválidas. O servidor repete a mesma limpeza. O schema sobe para 16 sem conversão,
para uma aba ainda aberta na v2.35 recusar a ficha em vez de descartar o tema ao
gravar (e o servidor mantém o bloco quando uma versão antiga grava sem ele).

## Importação do CRIS — v2.34 / schema 15

> O importador foi retirado do R.A.M.A. Estes campos continuam: são dado de
> fichas existentes, lidos, gravados, exportados e reimportados como sempre.
> Nada novo os cria. Não remover, não converter e não baixar o schema.

Três campos novos, todos opcionais; uma ficha 14 abre igual. O schema sobe para
15 para uma aba antiga não descartar o marco ao gravar.

**`ordem.importacao`** — o marco de uma ficha importada (`js/ordem/regras.js`,
`normalizarImportacao`):

```jsonc
{
  "versao": 1, "sistema": "cris",
  "fonte": { "url": "https://crisordemparanormal.com/agente/ID", "documentId": "ID",
             "lidoEm": "ISO", "updateTime": "ISO", "adaptador": "cris-firestore-v1" },
  "marco": { "modo": "nex" | "nivel" | "estagio", "nex": 40, "nivel": null, "estagio": null, "degrau": 8 },
  "estadoAtualComoBase": true,
  "aquisicoes": [ { "ref": "imp-…", "chave": "golpePesado", "nome": "Golpe Pesado", "nomeOriginal": "Golpe Pesado",
                    "tipo": "classe", "elemento": "", "afinidade": false,
                    "representacao": "importada" | "regras" | "item" | "texto", "procedencia": "desconhecida" } ],
  "rituais": [ "<id de ritual da ficha>" ],
  "revisoes": [ { "codigo": "", "campo": "", "valor": "", "texto": "" } ],
  "observacoes": [ "texto" ],
  "ajustes": [ { "alvo": "", "valor": 0, "motivo": "" } ],
  "criticos": [ { "item": "", "origem": "", "rama": "" } ]
}
```

Não guarda o documento do CRIS. A importação é pontual: nada sincroniza depois.
O que cada parte faz na progressão está em
[ORDEM-REGRAS.md](ORDEM-REGRAS.md#ficha-importada-v234).

**`ordem.ajustesImportados`** num item — a diferença que sobrou entre o valor
observado e o calculado depois da base do catálogo e das modificações
reconhecidas: `categoria` (−6…6), `espacos` (−20…20), `defesa` (−30…30),
`ataque` (−30…30), `dano` (−100…100), `dadosDano` (−10…10), `margem` (−19…19),
`multiplicador` (−5…5) e `motivo` (até 300 caracteres). Entra nas contas como
parcela com origem ("Importação (diferença observada)"), nunca como base nova:
tirar uma modificação ou mudar um atributo continua mudando o resultado.

**`ordem.equipadoNaOrigem`** num item — o estado de uso que a origem registrava
num item que o R.A.M.A. não liga a uma conta (arma empunhada, amaldiçoado
guardado).

`ordem.arma.atributoDano` aceita também `int`, `vig` e `nenhum`.

## Módulos e aliados — v2.24 / schema 14

`modulos` guarda booleanos: `atributos`, `status`, `defesa`, `pericias`,
`habilidades`, `rituais`, `inventario`, `anotacoes` e `aliados`. Só `false` oculta
a parte correspondente na **universal**. Ausentes recebem `true`, preservando
a apresentação antiga. Ordem não aplica essa configuração. Geral, identificação,
edição, salvamento e configuração ficam disponíveis; ocultar a aba ativa seleciona Geral.

Nenhum conteúdo ou vínculo é removido. Perícias e ataques usam atributos/perícias
ocultos; armaduras continuam na defesa e ações podem consumir recursos ocultos.
O diálogo explica essas dependências. Não muda autorização ou visibilidade na campanha.

`aliados: []` existe nos dois tipos. Cada ocorrência guarda:

```js
{ id: "uuid-da-ocorrencia", origemId: "id-do-modelo-ou-null",
  criatura: { /* RAMACriaturas.normalizar: mesmo schema da biblioteca */ },
  imagem: "data:image/...;base64,..." /* opcional */ }
```

O ID externo identifica o aliado; os IDs internos identificam seus elementos.
`origemId` é procedência: nenhuma alteração/exclusão do modelo afeta a cópia.
A criatura interna não tem ID de Homebrew e fica privada, subordinada ao acesso
da ficha. Aliados não são publicados nem entram automaticamente em combate.

Modo normal: consulta, valores atuais dos recursos e rolagens. Modo edição:
criar, importar, alterar estrutura e remover com confirmação. O editor da
biblioteca recebe callback para salvar na ficha; conflitos usam a conciliação
existente por ID, inclusive com alterações recebidas enquanto o editor está aberto.

Exportar converte vínculos atributo → perícia → ataque em posições; importar
cria novas identidades e reconstrói os vínculos. Campos e imagens acompanham o
arquivo. `versaoFormato` continua em 1. Normalização acrescenta os campos sem
migração manual; abas anteriores ao schema 14 recusam abrir uma ficha atualizada.

O nome de Ordem usa o campo validado da universal. Renomear mantém o registro,
ID, progressão e vínculos.

## As duas ideias

**Nada é campo fixo além do que precisa ser.** Força e PV são *padrões
iniciais*, não estrutura da tabela. Quem quiser CORRUPÇÃO, SANGUE ou uma perícia
nova acrescenta — por isso tudo é lista de objetos com `id`, e não coluna.

**Todo registro carrega um id permanente.** Nome muda, ordem muda, atributo
vinculado muda; o id não. É o que permite renomear "Vigor" sem quebrar as
perícias que apontam para ele.

## As três naturezas

Fazem parte do **dado**, não só da tela:

| Natureza      | O que é                                                        |
|---------------|----------------------------------------------------------------|
| `informacao`  | texto que se lê: nome, classe, origem                          |
| `rolavel`     | tem **valor** e tem **dado**, que são coisas diferentes         |
| `dependente`  | rola através de outro: a perícia usa o dado do atributo         |

> **Valor e dado não são a mesma informação.** Vigor 2 **não** quer dizer 2d20.
> Pode existir um Vigor de valor 2 que rola 3d20. São dois campos, e um não
> deriva do outro.

---

## A ficha

```jsonc
{
  "schemaVersion": 14,
  "tipoFicha": "universal",

  "nome": "Michael",
  "campanhaId": null,          // campanha em que o dono é mestre ou jogador, ou null; só o dono troca
  "classe": "",
  "origem": "",

  "criadoEm": "2026-03-14T18:20:00.000Z",
  "atualizadoEm": "2026-09-03T16:30:00.000Z",

  "atributos": [ /* ... */ ],
  "status": [ /* ... */ ],
  "defesa": { "dt": 0, "esquiva": 0, "bloqueio": 0, "resistencia": 0 },
  "pericias": [ /* ... */ ],
  "modulos": { "atributos": true, "status": true, "defesa": true, "pericias": true,
    "habilidades": true, "rituais": true, "inventario": true, "anotacoes": true, "aliados": true },
  "aliados": [],
  "habilidades": { "filhos": [] },
  "rituais": { "rotuloSecao": "Rituais", "rotulos": { }, "itens": [] },

  "inventario": { "limite": 0, "itens": [] },
  "anotacoes": { "pastas": [], "soltas": [] },
  "camposCustomizados": []
}
```

`id` e `ownerId` **não** ficam aqui: vivem nas colunas da planilha, onde o
servidor os controla.

---

## Atributos

```jsonc
{
  "id": "uuid",
  "natureza": "rolavel",
  "nome": "Agilidade",
  "sigla": "AGI",
  "valor": 3,
  "dado": "2d20"
}
```

Padrão inicial: Força (FOR), Agilidade (AGI), Presença (PRE), Intelecto (INT),
Vigor (VIG) — todos com valor `0` e dado `1d20`.

Clicar num atributo no modo normal rola o **dado**, não o valor.

---

## Status

```jsonc
{ "id": "uuid", "nome": "PV", "atual": 12, "maximo": 20 }
```

Padrão inicial: PV, PE e Sanidade, zerados. Nada é calculado automaticamente —
nem PV por classe, nem PE, nem Sanidade. São valores configuráveis.

- **modo normal:** só `atual` muda;
- **modo edição:** tudo, e status podem nascer e morrer.

---

## Defesa

```jsonc
{ "dt": 0, "esquiva": 0, "bloqueio": 0, "resistencia": 0 }
```

Valores configuráveis, sem fórmula. As armaduras do inventário somam um número
que a ficha **mostra ao lado**, mas não aplica sozinha: cada mesa conta a
armadura de um jeito, e um número calculado que não bate com a mesa é pior do
que um digitado à mão.

---

## Perícias

```jsonc
{
  "id": "uuid",
  "natureza": "dependente",
  "nome": "Acrobacia",
  "atributoId": "uuid-da-agilidade",
  "atributosPermitidos": ["uuid-int", "uuid-pre"],   // só quando há escolha
  "bonus": 2,
  "bonusTemporario": 0,
  "dadosExtras": [
    { "id": "uuid", "operacao": "+", "dado": "1d6" }
  ],
  "formula": "",            // v2.43: os dados numa conta; ver acima
  "contagem": "soma"
}
```

Novas universais começam com `pericias: []`; normalizar, salvar e reabrir mantém
essa lista vazia. Perícias antigas são preservadas. As 28 perícias padrão legadas
abaixo continuam na criação de Ordem; as efetivas vêm do catálogo e bloco `ordem`:

| | | | |
|---|---|---|---|
| Acrobacia (AGI) | Adestramento\* (PRE) | Artes\* (PRE) | Atletismo (FOR) |
| Atualidades (INT) | Ciências\* (INT) | Crime\* (AGI) | Diplomacia (PRE) |
| Enganação (PRE) | Fortitude (VIG) | Furtividade (AGI) | Iniciativa (AGI) |
| Intimidação (PRE) | Intuição (INT) | Investigação (INT) | Luta (FOR) |
| Medicina (INT) | Ocultismo\* (INT) | Percepção (PRE) | Pilotagem\* (AGI) |
| Pontaria (AGI) | Profissão\* (INT) | Reflexos (AGI) | Religião\* (INT) |
| Sobrevivência (INT **ou** PRE) | Tática\* (INT) | Tecnologia\* (INT) | Vontade (PRE) |

**O asterisco faz parte do nome** e fica onde está: ele marca a perícia que se
especializa, e apagar o símbolo apagaria a informação.

**Sobrevivência** é a única com dois atributos possíveis. Ela carrega
`atributosPermitidos`, e cada ficha escolhe o seu no modo edição.

`dadosExtras` guarda operação e expressão **separadas**, e não achatadas num
texto tipo `"+1d6-1d4"`. Achatado, seria preciso reinterpretar a string toda vez
que alguém quisesse tirar só um deles.

---

## Inventário

```jsonc
{
  "limite": 12,
  "itens": [ /* ... */ ]
}
```

O **peso atual não é armazenado** — é calculado:

```
peso = soma dos pesos dos itens − soma das reduções das mochilas   (mínimo 0)
```

Um peso digitado à mão para de bater com o inventário na primeira troca de item,
e aí ninguém sabe qual dos dois está certo. O `limite` é configurável.

Todo item aceita a mesma `etiqueta` opcional das habilidades (ver
[Etiqueta colorida](#etiqueta-colorida)): `{ "texto": "Sangue", "cor": "#A33B3B" }`.
Duplicar um item copia a etiqueta junto, com id novo.

### Os quatro tipos

Cada um tem os seus campos, e só os seus:

```jsonc
// item
{ "id", "tipo": "item", "nome", "peso", "descricao", "origemHomebrewId" }

// arma
{ "id", "tipo": "arma", "nome", "peso", "descricao", "origemHomebrewId",
  "periciaId": "uuid-da-luta",
  "dano": "2d10",
  "danoExtra": "4",          // número ou expressão de dado
  "critico": 18,             // face a partir da qual é crítico; 0 desliga
  "multiplicador": 2 }

// armadura
{ "id", "tipo": "armadura", "nome", "peso", "descricao", "defesa": 3 }

// mochila
{ "id", "tipo": "mochila", "nome", "descricao", "reducaoPeso": 3 }
```

A mochila **não tem peso**: ela é o que tira peso.

`origemHomebrewId` é **rastro, não vínculo**. O item na ficha é uma cópia; editar
o modelo na biblioteca não muda as fichas que já o usam.

`origemCatalogoId` é o mesmo rastro para o **catálogo oficial de itens** de Ordem
Paranormal (`"op.arma.katana"`, `"sah.amaldicoado.fuzil-alheio"`): o item foi
trazido pela janela "Da biblioteca". Vale para os três tipos que o catálogo
produz (item, arma e armadura) e serve para contar quantas cópias a ficha já tem
e para achar a entrada de origem — nunca para recalcular o item a partir dela.
Corrigir o catálogo numa versão futura **não** muda o que já está na ficha.

`adicionadoEm` (ISO) é gravado quando o item entra pela biblioteca, oficial ou
Homebrew.

---

## Anotações

```jsonc
{
  "pastas": [
    { "id": "uuid", "nome": "Investigação",
      "notas": [ { "id": "uuid", "titulo": "...", "conteudo": "...",
                   "criadoEm": "...", "atualizadoEm": "..." } ] }
  ],
  "soltas": [ /* notas sem pasta */ ]
}
```

Esta é a **única seção editável no modo normal**: anotar acontece durante a
sessão, não antes dela. Obrigar a destravar a estrutura inteira da ficha para
escrever uma frase seria pedir que a pessoa esquecesse de travar de volta.

---

## Campos personalizados

```jsonc
// informação
{ "id": "uuid", "natureza": "informacao", "nome": "Contato", "valor": "Gina" }

// rolável — tem valor E dado próprios
{ "id": "uuid", "natureza": "rolavel", "nome": "Carga", "valor": 2, "dado": "1d6" }

// schema 40 — os mesmos tipos dos campos de Ordem
{ "id": "uuid", "natureza": "formula",  "nome": "Golpe", "formula": "1d20 + @FOR" }
{ "id": "uuid", "natureza": "contador", "nome": "Balas", "valor": 2, "minimo": 0, "maximo": 6 }   // null: sem limite
{ "id": "uuid", "natureza": "recurso",  "nome": "Fôlego", "valor": 4, "maximo": 10 }
{ "id": "uuid", "natureza": "marcador", "nome": "Inspirado", "marcado": true }
```

`informacao` aparece na tela como **Anotação**. Natureza desconhecida vira
`informacao`, sem perder o nome. A fórmula aceita `@` com a sigla ou o nome
de um atributo, e renomear a sigla leva a fórmula junto. Nas regras de teste,
contador, recurso e rolável contam como número; marcador, como ligado ou
desligado. Sem conversão: uma ficha 39 abre como estava.

---

## O motor de dados

Vive em `js/dados.js` — o **único lugar do sistema onde um número aleatório
nasce**. Se um dado rolasse em outro arquivo, ele fugiria dos testes e das
regras daqui.

### Expressão

```
[-]NdX      N ≥ 1,  X ≥ 1,  ambos inteiros
```

Aceita `1d20`, `2d20`, `-2d20`, `3d6`, `10d100`.
Recusa `d20`, `2d`, `0d20`, `2d0`, `2.5d20`, `abc`, `2x20`.

### As três operações

| | O que faz | Onde se usa |
|---|---|---|
| `rolar` | sorteia N dados e **elege um** | atributo |
| `somar` | sorteia N dados e **soma todos** | dano |
| `dependente` | usa o principal do atributo e aplica o que é da perícia | perícia |

**`2d20`** rola dois d20 e vale o **maior**.
**`-2d20`** rola dois d20 e vale o **menor**.

```js
RAMADados.rolar("2d20")
→ { expressao: "2d20", rolagens: [6, 15], principal: 15, selecao: "maior" }

RAMADados.rolar("-2d20")
→ { expressao: "-2d20", rolagens: [6, 15], principal: 6, selecao: "menor" }
```

### Fórmulas: a sintaxe do Rollem — v9.21.0

As fórmulas (`RAMADados.formula`: rolagem livre da ficha em todos os sistemas,
rolagem livre da campanha, fórmulas de atributo e de perícia) aceitam a
sintaxe v1 do [Rollem](https://rollem.rocks/docs/v1-syntax) inteira e as
funções de estatística planejadas no v2:

| Sintaxe | O que faz |
|---|---|
| `XdY`, `dY`, `d%`, `XdF` | dados; `d%` = d100; Fate vale −1, 0, +1 (escrito − 0 +) |
| `XdY!`, `XdY!Z` | explode no máximo / de Z para cima, em cadeia (até 100 dados a mais) |
| `XdYkZ` = `XdYkhZ`, `XdYklZ` | mantém os Z maiores / menores |
| `XdYdZ` = `XdYdlZ`, `XdYdhZ` | descarta os Z menores / maiores (aparecem entre colchetes, riscados) |
| `XdYcZ` | destaca os dados de Z para cima (crítico); não combina com manter/descartar |
| `2dYdaro`, `3dYtaro`, `XdYaro` | todos iguais: rola de novo o mesmo tanto e soma (até 20 vezes) |
| `XdYns` | aceito; a saída já vem na ordem rolada (o padrão do v2) |
| `XdY++N`, `XdY--N` | soma / tira N de cada dado (fora de um dado, `5--2` é 5 − (−2)) |
| `A<<B`, `A>>B` | conta os dados ≤ B / ≥ B |
| `BX`, `GX`, `WX` (`!`) | Burning Wheel: `Xd6 >> 4`, `>> 3`, `>> 2` (explodindo) |
| `A<B` `A<=B` `A>B` `A>=B` `A=B` | comparação, só como última conta e fora de parênteses: o total vem com "sucesso" ou "falha" |
| `X#A` | repete A X vezes (até 20), cada uma com o seu total: `6#4d6d1` |
| `min(A)`, `max(A)`, `ev(A)` | com um dado dentro: o mínimo, o máximo e a média possíveis, sem rolar (média exata quando dá; senão, simulação fixa). Com vários valores, `min`/`max` continuam sendo o menor/maior |

Continuam valendo `@atributos`, `+ − * /`, parênteses e `piso()`, `teto()`,
`arred()`, `abs()`. Espaços e maiúsculas não importam. O resultado ganha
`marcas` por face (`explosao`, `descartado`, `critico`), `totalTexto` nas
repetições e comparações (`"18 · 15 · 12"`, `"17 · sucesso"`), `repeticoes` e
`sucesso`. Testes: o grupo "a sintaxe do Rollem" em `testes/casos.js`.

### Rolagem de perícia

1. pega o atributo vinculado;
2. rola o dado **dele**;
3. determina o principal;
4. soma bônus fixo e temporário;
5. rola os dados extras e soma (ou subtrai);
6. **tudo isso só no principal.**

> Agilidade `2d20` → **6** e **15**, principal **15**.
> Acrobacia `+2` e `+1d6`, que sai **5**.
> Total: **15 + 2 + 5 = 22**.
> O 6 continua sendo 6 — ele foi descartado e não recebe nada.

### Dano

Todos os dados somam. Não existe dado principal.

> `2d10` → 6 + 9 = **15**

### Crítico

O crítico é conferido pelo **resultado natural principal** do ataque, antes de
qualquer bônus. Um `+5` de perícia não pode transformar um 13 em crítico.

No dano crítico multiplica-se a **quantidade de dados-base**, não o resultado
somado. **O dano extra fica de fora.**

> Dano `2d10`, extra `+4`, crítico `18`, multiplicador `x2`, ataque natural `19`.
> Dano crítico = **4d10 + 4**
> e **não** `(2d10 + 4) × 2`.

---

## Importação e exportação

```jsonc
{
  "rama": true,
  "tipo": "personagem",        // ou "homebrew-item"
  "versaoFormato": 1,
  "geradoEm": "2026-09-03T16:30:00.000Z",
  "dados": { }
}
```

Ao importar, nesta ordem:

1. confere que é um arquivo do R.A.M.A., do tipo certo e de uma versão
   conhecida;
2. **arranca** `ownerId`, `userId`, `id`, `rev`, `token`, `senha`, `hashSenha`,
   `salt` e afins, em qualquer nível — um arquivo que declara `ownerId` está
   tentando escrever no arquivo de outra pessoa. Numa ficha, a campanha
   também sai (`campanhaId` e `ordem.hexatombe.campanhaId`): a nova começa sem
   campanha. A exportação já não as leva;
3. normaliza a estrutura, consertando o que dá e descartando o que não dá;
4. mostra a **prévia**;
5. só então grava, sempre como registro **novo**, sob a conta de quem importou.

A importação cria ids novos para os nós da árvore de habilidades. Por isso, desde
a v2.19, o que aponta para eles na apresentação (`organizacao.habilidades.lugares`
e `ordem`) sai no arquivo pelo **caminho na árvore** (`#arv:0.2` = terceiro filho
do primeiro nó) e volta para o id novo ao importar. E os eventos das condições
saem com o id em `evento`: o `id` seria arrancado no passo 2, e um personagem
importado "morrendo, 2 de 3" voltaria "0 de 3".

**Vínculos internos (v2.34).** Toda referência a uma parte da ficha — o
atributo de uma perícia da ficha principal, a perícia de um item, o item da
arma favorita, o ritual de um marco importado: qualquer valor ou chave igual ao
id de um atributo, perícia, status, item ou ritual — sai como
`#ref:<lista>:<posição>` (`#ref:atributo:1`) e volta para o id novo na
importação. Até a 2.33 o `atributoId` ia com o id antigo, que deixava de
existir, e a perícia voltava ligada ao primeiro atributo (FOR). Um arquivo
anterior à 2.34 é reconstruído pelo que dá para saber — a perícia com o nome de
uma perícia padrão volta para o atributo padrão dela — e o resto aparece como
aviso na prévia, nunca como o primeiro atributo em silêncio.

**Nenhuma ficha existente é sobrescrita**, nem quando o arquivo traz o mesmo id.
O servidor repete essa limpeza — o frontend avisa cedo, o servidor é quem
protege.

---

## Habilidades

Modelo em `js/habilidades.js`. **Habilidade é INFORMAÇÃO** — não tem valor, não
tem dado, não tem atributo vinculado. Clicar nela abre o texto; não rola nada.

A árvore é **recursiva de verdade**. Não é "pasta → habilidade": uma pasta
guarda filhos, e um filho pode ser outra pasta. Modelar isso como dois níveis
fixos condenaria a estrutura a uma reescrita no dia em que alguém quisesse
`Classe → Passivas → Defensivas`.

```jsonc
"habilidades": {
  "filhos": [
    { "id", "tipo": "pasta", "nome": "Classe", "aberta": true, "filhos": [
      { "id", "tipo": "pasta", "nome": "Passivas", "aberta": true, "filhos": [
        { "id", "tipo": "habilidade", "nome": "Habilidade X",
          "texto": "...", "origem": "Classe",
          "cor": "#C6564B", "negrito": false,
          "etiqueta": { "texto": "Energia", "cor": "#7E6BB5" },   // opcional
          "origemHabilidadeId": null }
      ] }
    ] }
  ]
}
```

O teto de profundidade é **6**, e é limite da TELA, não do modelo: mais que isso
e o recuo de cada nível não cabe num celular. O teto também protege a
normalização de recursão infinita num JSON importado que aponte para si mesmo.

**A cor é validada como hexadecimal** (`#abc` ou `#A33B3B`) e aplicada por
`style.setProperty`, nunca concatenada numa string de CSS. Nome de cor, `var()`,
`javascript:` e qualquer outra coisa viram vazio. E a cor nunca é a única forma
de identificar algo: nome e origem continuam valendo.

`origemHabilidadeId` é **rastro, não vínculo**: editar o modelo na biblioteca
não muda a cópia que já está na ficha.

### Etiqueta colorida

`etiqueta` é a marca abaixo do nome ("ENERGIA" em roxo). Vale igual para
habilidades e itens, nas fichas Universal e de Ordem e na Homebrew.

- `texto`: até 32 caracteres, uma linha só (quebras e caracteres de controle
  viram espaço). Vazio = **sem etiqueta**, e o campo não é gravado.
- `cor`: hexadecimal de seis dígitos (`#abc` vira `#AABBCC`). Qualquer outra
  coisa vira a cor padrão `#7E6BB5`. A cor do texto não é gravada: é preto ou
  branco, o de maior contraste com o fundo, calculado na tela.

**É apresentação, nunca regra.** Nenhum cálculo, requisito, elemento, afinidade,
categoria ou permissão lê a etiqueta. Ela não reaproveita `cor` (o contorno da
habilidade), `categoria` (a gaveta do item) nem o elemento de um poder. O texto
entra na tela por `textContent` e a cor por `style.setProperty`, depois de
validada — nada vira HTML ou CSS. Registros antigos simplesmente não têm o campo.

### Data de adição

Habilidades, pastas, itens e rituais ganham `adicionadoEm` (ISO) **no momento em
que entram na ficha**: criar, trazer da biblioteca, duplicar (a cópia é um
registro novo) e transformar uma versão personalizada em habilidade comum. Editar
não muda a data. O campo só é **preservado** pela normalização — nunca inventado:
um registro anterior à v2.7 não tem data e não ganha uma. Data inválida é
descartada. É o que a ordem "de adição" usa (ver `ordem.organizacao`).

## Rituais

> **v2.32:** um ritual pode ter `complemento` (texto, até 8000) — regras
> gerais, notas, divergências e fonte, mostrados à parte da descrição. Só existe
> quando tem texto; o editor o mostra e esvaziá-lo o remove. Cópias oficiais novas
> guardam o efeito em `descricao`, as formas avançadas em `versoes` e o resto em
> `complemento`; as antigas ficam como estavam.

```jsonc
"rituais": {
  "rotuloSecao": "Rituais",
  "rotulos": {
    "circulo": "Círculo", "elemento": "Elemento", "execucao": "Execução",
    "alcance": "Alcance", "alvo": "Alvo", "area": "Área", "efeito": "Efeito",
    "duracao": "Duração", "resistencia": "Resistência", "descricao": "Descrição"
  },
  "itens": [
    {
      "id", "nome",
      "circulo", "elemento", "execucao", "alcance",
      "alvo", "area", "efeito",        // três campos diferentes; um ritual usa um
      "duracao", "resistencia",
      "descricao",                     // o texto longo do ritual
      "origemCatalogoId",              // rastro do catálogo oficial
      "origemHomebrewId",              // rastro da biblioteca Homebrew
      "ordem": { /* … */ },            // os números que as regras de Ordem leem
      "versoes": [
        { "id": "uuid", "nome": "Normal",   "dano": "6d8" },
        { "id": "uuid", "nome": "Discente", "dano": "10d8", "custo": 3 },
        { "id": "uuid", "nome": "Ritual",   "dano": "" }
      ]
    }
  ]
}
```

**De onde um ritual veio não fica gravado nele.** A concessão de progressão que
cada ritual ocupa — os três iniciais, o ritual daquele NEX, o grimório de
Graduado, Aprender Ritual — mora em `ordem.escolhas`, apontando para o `id` do
ritual (ver "O vínculo de ritual", adiante). O ritual continua sendo só o ritual:
uma fonte só para "quem concedeu o quê", e nenhuma migração quando a progressão
muda.

**Alvo, Área e Efeito são três campos.** O livro de Ordem Paranormal usa uma das
três linhas em cada ritual: um ritual tem um *alvo* (1 ser), ou afeta uma *área*
(esfera de 6 m de raio), ou cria algo — o *efeito* (1 clone seu). São informações
diferentes, e um campo só as misturaria. Um ritual normalmente preenche um; Dissipar
Ritual, que o livro apresenta como "Alvo ou Área", preenche dois.

**O nome da seção e os rótulos são configuráveis; as CHAVES internas não.**

Trocar "Círculo" por "Nível" muda o que a tela escreve, não o que está gravado —
então nenhum ritual precisa ser migrado e nada se perde. A aba da ficha também
passa a mostrar o nome escolhido.

**Os rótulos pertencem à SEÇÃO, não a cada ritual.** Se cada registro carregasse
os próprios nomes de campo, dois rituais da mesma ficha poderiam chamar a mesma
coisa de dois jeitos.

Rótulo deixado em branco volta ao padrão.

### Versões

Um ritual pode ser conjurado de mais de um jeito, e cada jeito tem o próprio
dano. Em Ordem Paranormal o costume é Normal, Discente e Verdadeiro; isso é
vocabulário de uma mesa, não estrutura do R.A.M.A.

Por isso as versões são uma **coleção**, e não três campos fixos chamados
`dano`, `danoDiscente` e `danoVerdadeiro`. A diferença não é estética:

- campos fixos obrigariam todo ritual a ter os três, e um sistema com quatro
  níveis não caberia sem mexer no código;
- o nome exibido deixaria de ser texto e viraria chave. Renomear "Discente"
  para "Ampliado" mudaria onde o dado está gravado, e quem renomeasse perderia
  o valor.

Aqui o **nome é conteúdo** e o **id é identidade**. Renomear não move nada,
remover não desloca as outras, e duas versões podem até se chamar igual sem uma
sobrescrever a outra.

| campo | o que é |
|---|---|
| `id` | uuid, estável. Sobrevive a renomear, salvar, exportar e importar. |
| `nome` | texto livre, até 40 caracteres. Em branco vira `Normal`. |
| `dano` | expressão `NdX`, **opcional**. |
| `danoExtra` | a parte fixa de um dano como `3d4+3`: número ou dado. Nunca é multiplicada no crítico. |
| `custo` | os PE **adicionais** desta versão ("Discente (+3 PE)"). A forma básica não tem: o custo dela é o do círculo. |
| `requisito` | texto: "3º círculo e afinidade". |
| `alteracoes` | texto: o que muda em relação à forma básica. O que não estiver aqui continua igual. |
| `rolagens` | as rolagens que **não** são dano: `{ id, tipo, rotulo, expressao, extra }`, com `tipo` em `dano`, `cura` ou `outra`. No máximo 6 por versão. |

**Custo adicional nunca é custo total.** `custo` guarda só o acréscimo; o total sai
de `RAMAOrdemRituais.custoDaVersao(ritual, versao)`, que soma o custo da forma
básica uma vez. Gravar o total levaria a somar o básico duas vezes na primeira
edição.

**Cura não é dano.** Um ritual que recupera PV tem `dano` vazio e uma rolagem de
`tipo: "cura"`; a ficha rola pelo mesmo motor de dados, e o resultado aparece
como "Cura — Ritual · Versão" no mostrador e no histórico da campanha. Rolagem de
outro tipo (PV temporários, um dado de auxílio) usa `outra`, com o rótulo do
livro.

**O dano é opcional de verdade.** Existe ritual que não causa dano, e campo
vazio é uma resposta legítima — nunca zero. Versão sem dano não aparece na
ficha; ela existe, guarda o nome e espera.

**Expressão válida é gravada na forma canônica** (`6 D 8` vira `6d8`), para dois
aparelhos não brigarem por um espaço. **Expressão inválida é gravada como veio**:
apagá-la em silêncio faria alguém perder o que digitou sem nunca saber por quê.
Ela volta a aparecer na tela, o editor recusa salvar por cima dela com a mesma
mensagem que o dano de uma arma recebe, e a rolagem explica o motivo.

**Todo ritual tem pelo menos uma versão.** É isso que faz um ritual gravado
antes da 2.2 abrir com a `Normal` em branco — e é isso que impede a normalização
seguinte de acrescentar uma segunda, porque quando já existe uma ela não
acrescenta nada.

**Duplicar um ritual gera ids novos para as versões.** Uma cópia que
reaproveitasse os ids do original ficaria colada nele na hora de conciliar duas
edições.

Teto de 12 versões por ritual: é contra um arquivo importado trazer mil, não
uma regra de jogo.

## Migração

`schemaVersion` é `16`. Toda ficha lida passa por `normalizarFicha()`, que aceita
o que faltar e conserta o que dá.

**A v2.36 subiu o schema de 15 para 16 sem converter nada.** A ficha ganhou
`aparencia` (o tema desta ficha); sem o campo, ela usa o tema da conta de quem a
vê. A v2.34 subiu de 14 para 15 pelo marco da importação do CRIS.

**A v2.19 subiu o schema de 9 para 10 sem converter nada.** O bloco `ordem`
ganhou `condicoes`, `recursos.pd` e, em `organizacao`, `rituais.criterios`,
`pericias` e `habilidades.lugares`/`ordem`. Uma ficha 9 abre igual: sem condição
ativa, sem PD gasto e com as listas na ordem de antes. A subida protege os campos
novos de uma aba ainda aberta na v2.18, que os descartaria ao gravar.

**A v2.18 subiu o schema de 8 para 9 sem converter nada.** O bloco `ordem` ganhou
`registrosDeRitual` (o estudo em campo e a concessão da mesa), e a escolha de
Aprender Ritual ganhou `substituicao`, guardada mais fundo do que a limpeza de
opções da v2.17 alcançava. Uma ficha 8 abre igual, com a lista vazia. Sem a
subida, uma aba ainda aberta na v2.17 abriria uma ficha da v2.18 e, na gravação
seguinte, descartaria os dois — com o schema 9 ela recusa a ficha e pede para
recarregar.

**A v2.14 subiu o schema de 7 para 8 — e é a ÚNICA subida com migração.** O ritual
ganhou `elemento`, `execucao`, `area`, `resistencia` e `descricao`, além do rastro
de origem, do bloco `ordem` e dos campos novos das versões. O texto longo do
ritual, que morava em `efeito`, passou para `descricao`, e `efeito` virou a linha
"Efeito:" do livro.

A migração acontece **na leitura de uma ficha de schema 7 ou menor**, e move duas
coisas: o texto de `efeito` para `descricao`, e o rótulo personalizado de "Efeito"
para "Descrição" (quem chamava o texto de "O que faz" continua vendo "O que faz").
Nada é apagado, e uma ficha já no schema 8 não é tocada — um ritual novo, com a
linha do livro preenchida e sem descrição, fica como está.

**A v2.13 subiu o schema de 6 para 7 sem converter nada.** Os campos novos são os
do catálogo de itens — `origemCatalogoId` no item e, dentro de `ordem`,
`pericia`, `arma`, `protecao`, `elemento`, `amaldicoado`, `marcadores`,
`referencia` e `modificacoes`. Todos opcionais: uma ficha 6 abre igual, e um item
criado à mão continua sem eles.

**A v2.6 subiu o schema de 5 para 6 sem converter nada.** Os campos novos
(`etiqueta` em habilidades e itens; `ordem.personalizacoes` e `ordem.excluidas`)
são opcionais, e uma ficha 5 abre igual.

As subidas sem conversão existem para proteger os dados: uma aba ainda aberta com
a versão anterior do aplicativo não conhece esses campos e os descartaria ao
gravar — com o schema maior ela recusa abrir a ficha e pede para recarregar.

**Ficha gravada na v1 continua abrindo.** Ela não tem `habilidades`, não tem
`rituais` e os itens não têm `categoria`; a normalização cria a árvore vazia, a
estrutura padrão de rituais e a categoria em branco. Nenhuma migração manual,
nenhum aviso, nenhuma célula editada à mão — e nada é inventado: a ficha
antiga não ganha habilidade nem ritual nenhum, só as estruturas vazias.

**Ritual gravado na v2 continua abrindo.** Ele não tem `versoes`; a normalização
acrescenta a `Normal` com dano em branco. Rodar a normalização de novo não
acrescenta uma segunda, e o id da que existe sobrevive — é o que permite salvar,
recarregar, exportar e importar sem a versão trocar de identidade no caminho.

**Ficha gravada antes da v2.3 continua abrindo, e é Universal.** Ela não tem
`tipoFicha`; a normalização a lê como `"universal"` — que é o único modelo que
existia e o único que não impõe regra nenhuma. Nenhum dado é convertido.

## Tipo de ficha

```jsonc
"tipoFicha": "universal" | "ordem"
```

**O tipo é um campo, e só um campo.** Nada no sistema o deduz do conteúdo: uma
ficha universal cujo dono chamou os atributos de AGI, FOR, INT, PRE e VIG
continua universal, e uma ficha de Ordem com a seção de rituais renomeada para
"Magias" continua de Ordem.

Valor desconhecido vira `universal`. Errar para o lado do modelo que não impõe
nada é o único erro seguro: um arquivo adulterado dizendo `"ordem"` faria a
ficha ser desenhada com cálculos que os dados dela não sustentam.

**Não existe conversão automática entre os dois.** Ela teria de adivinhar qual
atributo livre vira Agilidade, qual perícia vira qual e o que fazer com o que
não tem equivalente — e cada adivinhação dessas apaga trabalho em silêncio.

### O bloco `ordem`

Só existe na ficha de Ordem. Guarda **escolhas**, **recursos gastos** e
**ajustes manuais** — nunca valores calculados.

```jsonc
"ordem": {
  "nex": 5,                       // exposição paranormal, 0-99
  "nivel": 1,                     // só usado com a regra NEX & Experiência
  "classe": "especialista",
  "origem": "investigador",
  "trilha": "medico",
  "atributos": { "agi": 2, "for": 0, "int": 3, "pre": 3, "vig": 1 },  // os da criação
  "pericias": { "investigacao": "treinado" },   // graus da criação; o que falta é destreinado
  "prestigio": 0,
  "escolhas": [ {                 // uma decisão por vaga de progressão
    "id": "uuid",
    "etapa": "d3.poderClasse",    // id estável da vaga, nunca o texto mostrado
    "tipo": "poderClasse",
    "valor": "transcender",       // chave do catálogo
    "opcoes": { "poder": { "valor": "resistirAElemento", "opcoes": { "elemento": "morte" } } },
        // poder repetível (opcionais, ao lado de "valor"): "nova": true, mais uma aquisição;
        // "aprimora": "d6.poderClasse|<chave>", desenvolve a afinidade daquela aquisição.
        // "duvida": "<id>", ficou guardada das duas formas e espera resposta (não soma).
        // No máximo um dos três. Vale também num poder extra. Ausentes: uma aquisição, como sempre.
    "nome": "Transcender → Resistir a Morte",   // retrato do rótulo, só para leitura
    "ignorarRequisitos": false,   // "manter mesmo assim", decisão da mesa
    "registradoEm": "2026-09-12T10:00:00.000Z"
  }, {
    "id": "uuid",
    "etapa": "d1.rituaisIniciais",  // uma concessão de ritual
    "tipo": "rituais",
    "valor": "",
    "opcoes": { "rituais": [       // o VÍNCULO com rituais de `rituais.itens`
      { "id": "uuid-do-ritual", "nome": "Luz", "circulo": 1,
        "elemento": "energia", "catalogo": "op.ritual.luz" }
    ] },
    "nome": "Luz, Cicatrização, Ouvir os Sussurros",
    "ignorarRequisitos": false,
    "registradoEm": "2026-09-23T10:00:00.000Z"
  } ],
  "registrosDeRitual": [ {        // aquisições de ritual FORA da progressão (v2.18)
    "id": "uuid",
    "tipo": "campo",              // "campo" (estudo, SAH p.113), "mesa" (concessão da mesa) ou
                                  // "maldicao" (Compreensão de Maldições, AS1 p.45 — v2.29)
    "ritualId": "uuid-do-ritual", // o ritual de `rituais.itens`
    "nome": "Tecer Ilusão", "circulo": 1,   // retrato, para ler sem a lista
    "degrau": 6,                  // a etapa em que foi registrado (NEX 30%, ou o nível)
    "fonte": "selo",              // só no estudo: "texto", "objeto" ou "selo"
    "nota": "Selo da missão 2",
    "confirmado": true,           // a mesa confirmou a fonte e o teste; sem isso, não vale
    "registradoEm": "2026-09-24T10:00:00.000Z"
  } ],
  "afinidade": { "elemento": "", "nomeOutro": "", "adiada": false },
  "personalizacoes": [ {          // versão desta ficha de uma habilidade oficial
    "id": "uuid",
    "aquisicao": "d3.poderClasse|reflexosDefensivos",   // id estável da aquisição
    "poder": "reflexosDefensivos",
    "nome": "Reflexos de Gato", "texto": "...", "origem": "Poder de classe",
    "cor": "", "negrito": false,
    "etiqueta": { "texto": "Agilidade", "cor": "#3B6EA3" },   // opcional
    "efeitos": "herdados",        // ou "desativados"
    "homebrewId": null,           // rastro, se foi salva na biblioteca
    "criadoEm": "...", "atualizadoEm": "..."
  } ],
  "excluidas": [ {                // habilidades automáticas tiradas da ficha
    "id": "uuid", "aquisicao": "t.cascaGrossa|cascaGrossa", "poder": "cascaGrossa",
    "nome": "Casca Grossa", "excluidaEm": "..."
  } ],
  "patente": { "aplicar": true, "limites": null },
  "progressao": [ { "id", "nex", "tipo", "valor", "rotulo" } ],   // texto livre da v2.3, preservado
  "recursos": { "pv": null, "pe": null, "san": null, "pd": null },   // pd: com "Jogando sem Sanidade" (v2.19)
  "ajustes": [ { "id", "alvo", "valor", "motivo", "manual": true } ],   // regras da mesa desta ficha:
  //   somar { valor } (os ajustes antigos e do CRIS), multiplicar { operacao, fator },
  //   formula { operacao, formula }, + arredondar ("cima"|"proximo"), ativo: false
  //   o ajuste feito no painel de resistências tem id fixo por alvo ("resistencia-manual:rd:sangue")
  "proficienciasManuais": [ { "id": "armas taticas", "texto": "Armas táticas" }, { "id", "texto", "retirada": true } ],
  //   só a diferença para as regras, feita no modo Edição (opcional; ausente = nenhuma)
  "heranca": { "pe": { "modo": "complementar", "antes": true } },  // herdar|complementar|substituir, por valor (opcional)
  "temporarios": { "pv": 0, "pe": 0, "san": 0, "defesa": 0, "capacidade": 0 },
  "bonusExtra": { "defesa": 2, "bloqueio": 3, "esquiva": -1 },   // −99 a +99; fica até mudar
  "periciasAjustes": {            // só o que difere do padrão
    "luta": { "atributo": "agi" },            // atributo escolhido na ficha
    "fortitude": { "extra": 2 }               // bônus extra da perícia
  },
  "organizacao": {                // como cada aba ordena a lista — só apresentação
    "habilidades": {
      "modo": "personalizada",
      "regras": [ "auto|ataqueEspecial" ],
      "lugares": { "d3.poderClasse|reflexosDefensivos": "uuid-da-pasta" },  // v2.19
      "ordem": { "*": [ "r:auto|ataqueEspecial", "n:uuid-do-no" ] }        // v2.19
    },
    "rituais": { "modo": "az", "criterios": [ "circulo", "elemento" ] },   // v2.19
    "inventario": { "modo": "adicao" },
    "pericias": { "modo": "maior", "ordem": [ "luta", "pontaria" ] }        // v2.19
  },
  "condicoes": {                  // morrendo e enlouquecendo (v2.19); efeitos aplicados (v2.20)
    "cena": { "id": "cena-uuid", "iniciadaEm": "2026-09-25T20:00:00.000Z" },
    "integrarCombate": true,
    "morrendo": { "ativa": true, "desde": "...", "eventos": [
      { "id": "cb:<combate>:2:<participante>", "origem": "combate", "cena": "cena-uuid",
        "em": "...", "rodada": 2, "combate": "<combate>" },
      { "id": "m-uuid", "origem": "manual", "cena": "cena-uuid", "em": "..." }
    ], "descartados": [] },
    "inconsciente": { "ativa": true, "desde": "..." },
    "enlouquecendo": { "ativa": false, "desde": "", "eventos": [], "descartados": [] },
    "perturbado": { "ativa": false, "desde": "" },
    "efeitos": [                  // v2.20: cada aplicação é uma instância
      { "id": "ef-uuid", "modelo": "cond:abalado", "tipo": "condicao", "nome": "Abalado",
        "descricao": "...", "versao": "", "origem": { "tipo": "criatura", "nome": "Existido" },
        "alvo": { "nome": "Lia" }, "modificadores": [ { "alvo": "testes", "tipo": "dados", "valor": -1 } ],
        "inclui": [], "restricoes": [], "acumula": false,
        "duracao": { "tipo": "turnos", "turnos": 2, "contador": "alvo", "momento": "inicio" },
        "eventos": [ { "id": "cb:<combate>:3:<participante>", "origem": "combate", "em": "..." } ],
        "descartados": [], "aplicadoEm": "...", "aplicadoPor": { "id": "...", "nome": "Mestra", "papel": "mestre" },
        "cena": "cena-uuid", "combate": "<combate>", "personalizado": false, "encerrado": null }
    ],
    "imunidades": [ "abalado", "categoria:medo" ]
  },
  "componentes": {                // v2.20, regra opcional "Controle de componentes"
    "elementos": { "sangue": { "modo": "posse", "tem": true, "quantidade": 0, "unidade": "usos", "porUso": 1 },
                   "morte": { ... }, "conhecimento": { ... }, "energia": { ... } },
    "extras": [ { "id": "cx-...", "nome": "Componentes da mesa", "modo": "quantidade", ... } ]
  },
  "consumos": [                   // v2.20: o registro do que foi gasto, pelo id do uso
    { "id": "ataque-uuid", "tipo": "ataque", "em": "...", "resumo": "Pistola: 1 disparo · sobram 11 carregadas" }
  ],
  "opcionais": { "nexExperiencia": true }
}
```

**As escolhas guardam decisões, não efeitos.** Um aumento de atributo não soma
nada em `atributos`; um Grau de Treinamento não troca nada em `pericias`. Os
dois campos continuam sendo o que a criação definiu e a mesa ajustou à mão, e o
motor de progressão recalcula o efeito de cada escolha a cada leitura. É isso
que impede recarregar a ficha de conceder o mesmo benefício de novo.

Ids de vaga (`etapa`):

| formato | vaga |
|---|---|
| `d<degrau>.<tipo>` | vaga da progressão da classe: `poderClasse`, `atributo`, `grauTreinamento`, `versatilidade`, `perito` |
| `b.<chave>` | opção interna de uma habilidade automática de trilha |
| `b.origem.<chave>` | opção interna do poder de origem |
| `x<nex>.transcender`, `x<nex>.alteracao` | vagas de exposição, só com NEX & Experiência |
| `d1.rituaisIniciais` | os três rituais de 1º círculo do ocultista |
| `d<degrau>.ritualClasse` | o ritual daquele avanço de NEX ou de nível |
| `d<degrau>.saberAmpliado`, `d<degrau>.grimorio` | as concessões da trilha Graduado |
| `d<degrau>.<chaveDoPoder>` | o ritual que uma trilha concede pelo nome (`d20.conhecendoOMedo`) |

### Arquivos Secretos 1 no bloco `ordem` (v2.29)

Campos novos, todos opcionais — uma ficha antiga abre com eles vazios, e nada é
convertido:

```jsonc
"ordem": {
  "temporariosDeCena": [ {        // pontos que somem com a cena; a mesma fonte substitui
    "chave": "saudeSobrenatural", "recurso": "pv", "valor": 30,
    "cena": "id-da-cena", "fonte": "Saúde Sobrenatural"
  } ],
  "retencoes": [ {                // Reter Ritual (regra opcional, AS1 p. 58)
    "id": "uuid", "ritualId": "uuid-do-ritual", "nome": "Amaldiçoar Arma",
    "versao": "Discente", "pe": 3, "circulo": 1, "recurso": "pe",
    "negativo": false, "cena": "id-da-cena", "desde": "2026-10-02T10:00:00.000Z"
  } ],
  "maldicoesMemorizadas": [ {     // Reproduzir Maldição (AS1 p. 45)
    "id": "uuid", "catalogoId": "op.maldicao.arma.sanguinaria", "nome": "Sanguinária",
    "elemento": "sangue", "resumo": "…", "em": "2026-10-02T10:00:00.000Z"
  } ],
  "contadores": { "rubra": 2 },   // doses de rubra já usadas (a DT sobe +2 por uso)
  "estadoDasOrigens": { "feridoPorRitual": { "cena": "id-da-cena" } }   // Mácula usada
}
```

Os PE retidos saem do máximo só com a regra ligada; desligada, as retenções ficam
guardadas sem efeito. Nas maldições de um item, `temporaria: "missao"` marca a
reproduzida e `transferidaDe` guarda de onde ela veio. As armas podem ter
`arma.tipoDanoExtra` ("Sangue") ao lado do `danoExtra` da ficha.

### Arquivos Secretos 2 no bloco `ordem` (v2.30)

> **v2.31:** tudo abaixo só vale com a regra opcional correspondente ligada em
> `ordem.opcionais` (`poderesDeIntencao`, `formasSupremas`,
> `participacaoHexatombe`, `aliadosEmPerigo`), todas `false` por padrão. Os campos
> existem em toda ficha e nunca servem de sinal de ativação. No histórico da forma
> suprema, `tipo: "suspender"` marca o encerramento ao desligar a regra.

Campos novos e opcionais, normalizados em `js/ordem/arquivo2.js` e vazios numa
ficha antiga. Sem subida de schema e sem conversão.

```jsonc
"ordem": {
  "intencao": {                      // poderes de Intenção (AS2 p. 94–95)
    "contato": { "registrado": true, "em": "…", "nota": "Hexatombe", "por": "mesa" },
    "poderes": [ {
      "id": "int-…", "chave": "filhoDaDor", "concedidoEm": "…", "nota": "",
      "gatilho": { "atendido": false, "em": "", "cena": "", "por": "" },
      "ferimentos": [ { "id": "fer-…", "dano": 7, "em": "…", "cena": "cena-…" } ],
      "ativo": null,                 // { desde, cena } enquanto o efeito dura
      "usos": [ { "cena": "cena-…", "em": "…" } ]
    } ]
  },
  "formaSuprema": {                  // As Máscaras na Sua Mesa (AS2 p. 96–97)
    "configurada": true, "aprovada": true, "nome": "", "descricao": "", "sugestoes": [],
    "custoComPd": "",                // "" | "ignorar" | "pd" (Jogando sem Sanidade)
    "ativa": null,                   // { desde, cena, rodadasExtras }
    "historico": [ { "id": "fs-…", "tipo": "ativar", "em": "…", "custo": 6, "recurso": "san" } ]
  },
  "sintonizacoes": [ { "id": "sin-…", "tipo": "arma", "itemId": "uuid", "atributo": "int", "interludio": 3, "em": "…" } ],
  "pendentes": [ { "id": "pen-…", "tipo": "dano", "valor": 5, "fonte": "Arte da Música Macabra", "cena": "cena-…", "em": "…", "consumido": "" } ],
  "fortalecimentos": [ { "id": "lit-…", "ritualId": "uuid", "nome": "…", "interludio": 3, "em": "…" } ],
  "reservas": [ { "id": "res-…", "fonte": "catalisador", "cena": "cena-…", "total": 3, "gastos": 1, "rituais": ["…"] } ],
  "marcas": { "incensoDia": 2, "tratamentoAlvos": ["cena|alvo"], "vitimas": [], "zonas": [], "pressaoAlvos": [], "kianCena": "" },
  "hexatombe": {                     // o que o modo Hexatombe lança na ficha
    "campanhaId": "uuid", "dia": 2,
    "lancamentos": [ {
      "id": "hx.sede.pt-1.d1",       // estável: repetir não duplica
      "tipo": "pvMax",               // pvMax | peMax | pvMetade | rd | testes | dadosTestes | dano | nota
      "valor": -10, "dia": 2, "motivo": "Sem água no dia 1…", "origem": "Hexatombe",
      "em": "…", "por": "Mestre", "desfeito": ""   // desfazer marca, nunca apaga
    } ]
  }
}
```

Nos itens (`item.ordem`): `empunhada` e `vestida` (A Antena, Elmo do Colosso),
`amolada` (`{ desde, cena }`, Pedra de Amolar), `antena` (`{ ritualId, nome, versao,
custo, em }`, o ritual contido) e `acoplavel` (`{ par, aprimoramento: "margem" |
"multiplicador", acoplada, principal }`). Nos aliados: `perigo` (`{ cena, feridas,
morto, pendente, registros: [{ id, em, cena, d6, ferido, situacao }] }`, Aliados em
Perigo). Na criatura de Ordem (aliado ou combate): `ordem.formas` (as fichas
publicadas da forma, com `pv`, estatísticas, perícias, habilidades e ações),
`ordem.pvBase`, `ordem.aliada`, `ordem.ficha` e `instancia.forma`; nos ataques,
`multiplicaTudo` (o dano extra também multiplica no crítico).

### Arquivos Secretos 3 no bloco `ordem` (v2.33)

Campo novo e opcional, normalizado em `js/ordem/arquivo3.js` (sem o módulo, passa
como veio). Sem subida de schema e sem conversão; tudo só vale com a regra
opcional correspondente em `ordem.opcionais` (`poderesDeSacrificio`,
`trilhaGeral`, `batalhasDeIntencoes`, `jogosDoCirco`, `boasRecordacoes`,
`regrasDaPaixao`, `veiculosOperacionais`, `animaisTreinados`), todas `false` por
padrão — salvo o que vem de um poder ou item do AS3.

```jsonc
"ordem": {
  "trilha": "performatico",          // trilha geral: fica guardada fora do combatente
  "arquivo3": {
    "cronologia": { "missao": 0, "dia": 0, "semana": 0, "sessao": 0 },
    "sacrificio": { "digno": true, "dignoEm": "…", "dignoPor": "…", "dignoNota": "…",
                    "estigma": "rancor", "estigmaEm": "…", "estigmaPor": "…",
                    "fruto": { "tipo": "poder" | "ritual", "chave": "…", "nome": "…" } | null,
                    "usos": [{ "poder": "odioSuprimido", "cena": "…", "em": "…", "nota": "" }] },
    "flagelo": { "pvGastos": 0, "interludio": 0, "recuperacoes": 0 },
    "guardiao": [{ "id": "gua-…", "cena": "…", "em": "…", "resultado": "pendente" | "san" | "semSan" }],
    "entrada": { "sessao": -1, "pendente": false, "transferida": false, "em": "" },
    "ensaio": { "interludio": 3, "bonus": 2, "origem": "propria" | "aliado", "nome": "", "cena": "…" } | null,
    "ritmo": { "cena": "…", "origem": "propria" | "aliado", "nome": "", "bonus": 5, "criticos": ["atk-…"] } | null,
    "frase": { "cena": "…", "multiplicador": 4 } | null,
    "ambidestria": { "cena": "…", "em": "…", "semPenalidade": false } | null,
    "instrumento": { "itemId": "…", "nome": "…", "criadoEm": "…", "quebrados": [{ "nome": "…", "em": "…" }] },
    "paixoes": [{ "id": "pai-…", "nome": "…", "pv": 5, "pe": 3, "comBonus": true, "origem": "intimidade", "perdida": null }],
    "recordacoes": { "fotos": [{ "id": "fot-…", "nome": "…", "recurso": "pv", "valor": 3 }], "missaoUsada": -1, "bonusDia": -1, "bonusGasto": false },
    "batalha": { "contra": "…", "cena": "…", "em": "…" } | null,
    "circo": [{ "id": "cir-…", "jogo": "dardos" | "soco", "pontos": 700, "detalhe": "…", "quebrou": false }],
    "veiculos": [{ "id": "vei-…", "modelo": "categoria3", "nome": "…", "pvAtual": 150, "combustivel": 5,
                   "regalias": [{ "chave": "latariaReforcada", "pericia": "", "tipoDeDano": "" }],
                   "defeitos": ["tanqueFurado"], "danos": { "pneus": 0, "janelas": false, "farois": false, "tanque": false },
                   "manobra": { "cena": "…", "dt": 15, "total": 17 } | null, "motorista": "…", "agiMotorista": 3,
                   "usos": { "arsenal": 0, "missao": 0 }, "notas": "", "registro": [] }],
    "animais": [{ "id": "ani-…", "nome": "Lupi", "especie": "cão", "modo": "aliado" | "ficha", "perfil": "",
                  "aliadoId": "", "treinado": true, "treino": "…", "aprovado": false, "aprovadoPor": "" }],
    "aliados": [{ "aliadoId": "…", "catalogoId": "as3.criatura.caio-aliado", "nome": "Caio", "ativo": true, "pericias": [] }],
    "itens": { "pacocaDia": -1, "cranioDia": -1, "gaiolaAberta": false,
               "couracas": [{ "itemId": "…", "semanas": 0, "vontade": "", "fortitude": "", "dt": 0, "semana": -1, "missao": -1 }] }
  }
}
```

Ids estáveis e listas com teto (veículos 8, animais 8, paixões 12, registros
30–60). Normalizar duas vezes dá o mesmo resultado. Numa criatura: `formas[]
.somaAtuais` (PV atuais somados ao entrar na forma) e `especial` numa habilidade
(`rolarDeNovoMelhor`, `rolarDeNovoObrigatorio`, `trocarPorGuardado`); os valores
guardados de Prever Resultados vivem em `instancia.usos` do aliado.

### O vínculo de ritual (v2.17)

Uma concessão de ritual guarda, em `opcoes.rituais`, o **vínculo** com rituais que
estão em `rituais.itens` — nunca uma cópia do ritual:

| campo | para que serve |
|---|---|
| `id` | o id do ritual NA FICHA. É ele que diz "este ritual, e não outro com o mesmo nome" |
| `nome` | retrato, para a Progressão continuar legível sem a lista de rituais à mão |
| `circulo`, `elemento` | retrato, usado só quando a lista de rituais não está por perto; com ela, vale o ritual de verdade |
| `catalogo` | o id do catálogo oficial, quando o ritual veio de lá |

**Um ritual ocupa uma aquisição só.** A aquisição da etapa mais antiga reivindica
primeiro (as vagas de progressão, na ordem das etapas; depois os registros de
ritual, na ordem em que foram feitos); a segunda que apontar para o mesmo ritual
aparece com o motivo, sem apagar nada. Um ritual que nenhuma aquisição reivindica
continua na ficha como **registro**, para consulta, e não é conhecido.

**Nada disso é calculado e gravado.** A conta de quantos rituais faltam, o limite
por Intelecto e a separação entre conhecido, grimório e registro saem do motor de
progressão a cada leitura, a partir de `escolhas`, `registrosDeRitual` e
`rituais.itens`.

Aprender Ritual guarda o vínculo dentro das opções do poder, onde quer que ele
esteja (numa vaga de poder, em Transcender, em Versatilidade → Transcender):

```jsonc
"opcoes": { "poder": { "valor": "aprenderRitual", "opcoes": {
  "aprendido": { "id": "uuid-do-ritual", "nome": "Luz", "circulo": 1, "elemento": "energia" },
  "substituicao": {                        // opcional — OPRPG p.114 (v2.18)
    "sai":   { "id": "uuid-de-outro", "nome": "Cicatrização" },
    "entra": { "id": "uuid-do-novo", "nome": "Arma Atroz", "circulo": 1, "elemento": "sangue" }
  },
  "elemento": "energia"                    // o do ritual aprendido — conferido
} } }
```

Uma ficha anterior à v2.17 guarda só o nome, em `opcoes.ritual`: ela continua
completa, o texto fica à vista, e a tela oferece prendê-lo a um ritual de verdade
— nunca pelo nome. A v2.17 chegou a guardar `opcoes.substituido` (só o que saía,
sem o que entrava): o campo continua guardado até a troca ser refeita, aparece
como nota e não vale como troca.

**A limpeza das opções vai a 8 níveis (v2.18).** Até a v2.17 ela cortava no
quarto, e o que ficava mais fundo — o ritual de Versatilidade → Transcender →
Aprender Ritual, a troca dentro de Transcender — sumia na gravação seguinte.

### Registros de ritual (v2.18)

`registrosDeRitual` guarda as duas aquisições que não são vaga de progressão:

| tipo | o que é | vale quando |
|---|---|---|
| `campo` | o estudo em campo da regra B de SAH p.113 | a regra está ligada, o personagem é ocultista, `confirmado` é `true`, o círculo cabia no `degrau` do registro e a ficha alcança esse degrau |
| `mesa` | a mesa concedeu o ritual fora das regras | a ficha alcança o `degrau`. É exceção declarada e **não resolve pendência nenhuma** |

Nos dois, o ritual precisa estar na aba Rituais e não ter outra aquisição. Um
registro que deixou de valer **não é apagado**: fica guardado, com o motivo na
aba Rituais, e volta a valer sozinho quando puder. Tirar o ritual da ficha tira
junto os vínculos diretos a ele (a concessão e o registro); o de uma escolha de
poder fica, e a Progressão mostra o problema. Até 300 registros, com ids únicos.

**Exportar e importar preservam o vínculo.** A importação troca todos os ids, então
o pacote leva cada vínculo como POSIÇÃO na lista de rituais — nas escolhas, com a
marca `_pos`; nos registros, com `ritualId: "#pos:N"` — e a importação a converte
de volta no id novo, só quando o ritual daquela posição ainda é o mesmo (mesma
origem de catálogo, mesmo nome). Quando não é, nenhum vínculo é refeito no
palpite: a concessão volta a ficar pendente, o registro fica sem efeito e os
rituais continuam na ficha.

A trilha **não** é registro: continua em `trilha`. A afinidade também não: está
em `afinidade`.

Uma escolha cuja etapa deixou de existir (o NEX baixou, a classe mudou) **não é
apagada** na leitura: ela fica guardada, sem efeito, e volta a valer se a etapa
voltar a existir.

`afinidade.elemento` é `conhecimento`, `energia`, `morte`, `sangue`, `outro` ou
vazio. `nomeOutro` é obrigatório para `outro` e continua guardado se o elemento
for trocado depois. `adiada: true` quer dizer que alguém escolheu decidir depois:
a janela não reabre, e a pendência continua na Progressão.

`patente.aplicar` ausente vale `true` — o comportamento de toda ficha anterior a
esta chave. `patente.limites` guarda os limites manuais por categoria, com as
chaves `"0"` a `"4"`: `null` é **sem limite**, um número é o máximo, e `0` é
**nenhum item**. Os limites ficam guardados mesmo com a patente ligada.

`temporarios.capacidade` é o ajuste temporário de capacidade de carga, em
espaços, de −99 a +99. Ele não tem duração: fica até alguém mudar.

### Condições (v2.19)

`condicoes` guarda, separados, o que a regra separa: a **condição ativa**
(`ativa`, com `desde`) e a **contagem da cena** (`eventos`). O valor do recurso
fica em `recursos`, e nenhum dos três é deduzido do outro — uma ficha com PV 0 não
ganha morrendo ao ser lida.

- `cena.id` identifica a cena atual. Começa vazio (uma ficha antiga lida duas
  vezes não pode ganhar duas cenas) e muda em "Nova cena", que esvazia `eventos` e
  `descartados` de todas as listas e mantém as condições ativas.
- Cada **evento** é um início de turno: `origem` `"manual"` (id `m-…`) ou
  `"combate"` (id `cb:<combate>:<rodada>:<participante>`, com `rodada` e
  `combate`), e a `cena` em que contou. A contagem é o número de eventos da cena
  atual. No máximo 60 por lista.
- `descartados` guarda os ids de inícios do combate tirados à mão ("−1"): o
  mesmo turno não volta a contar.
- `integrarCombate` (padrão `true`) deixa o combate da campanha somar inícios de
  turno — o servidor escreve aqui, no mesmo formato.
- `inconsciente` e `perturbado` não contam turnos.
- `mesa` (os contadores de exaustão e desmaio da v2.19) saiu na v2.20 e é
  descartado ao ler, sem virar turnos de enlouquecendo.
- `efeitos` (v2.20, no máximo 80): cada condição ou efeito aplicado. `modelo` é
  `cond:<chave>` (a biblioteca do livro), `ritual:<id do catálogo>` ou vazio
  (efeito da mesa); aplicar pela biblioteca nunca muda o catálogo, e
  `personalizado` marca a aplicação ajustada. `modificadores` são dados
  estruturados (`alvo`, `tipo` = `bonus` | `dados` | `deslocamento` | `rolagem`, `valor`,
  `operacao` no deslocamento) — nunca texto executado. `duracao.tipo` é `cena`,
  `turnos`, `ateRemover` ou `especial`; em turnos, `contador` (`alvo` ou
  `participante`, com `participante.id`), `momento` (`inicio` ou `fim`) e os
  `eventos` contados (ids `cb:`/`cf:` do combate ou `m-` manuais), com
  `descartados` como nas condições. `encerrado` guarda quando, por quê
  (`manual`, `cena`, `duracao`, `repeticao`) e por quem. Condições derivadas
  (Agarrado → Desprevenido) nunca são guardadas: são calculadas.
- `imunidades`: chaves de condição ou `categoria:<medo|paralisia|mental|sentidos|fadiga>`.
- Morrendo, Enlouquecendo, Inconsciente e Perturbado nunca viram instância: a
  biblioteca liga o contador próprio delas.

**Mundano e Sobrevivente (v2.21).** `classe` aceita `mundano` e `sobrevivente`.
Campos novos do bloco `ordem`:

- `estagio` (1 a 5): o estágio do Sobrevivente. Não é nível nem NEX; nas outras
  classes fica guardado sem efeito.
- `trajetoria`: `[{ id, de: "mundano" | "sobrevivente", para: classe de agente,
  estagio, em, nota }]`, no máximo uma entrada. Os ganhos da transição são
  recalculados dela; ela só vale se `para` for a classe atual.
- `sessao`: `{ id, iniciadaEm }` — a sessão de jogo, para o que é "uma vez por
  sessão" (Cicatrizado). Separada da cena das condições.
- `sacrificios`: `[{ id, recurso: "pv" | "pe", motivo: "danoMental" | "gastoPe" |
  "danoFisico", sessao, em, nota }]` — cada um tira 1 do máximo, para sempre.
- Escolhas novas em `escolhas`: `s2.trilha` (tipo `trilhaSobrevivente`, valor
  `durao` | `esperto` | `esoterico`), `s3.atributo`, `b.esperto`, `b.entendido`,
  `b.cicatrizado`, `s4.iniciado` (rituais) e, depois da transição, `t.treinamento` e
  `t.atributo`.

**Origens (v2.23).** Campos novos do bloco `ordem`:

- `periciasDaOrigem`: as perícias que a origem treinou (fixas e escolhidas, já com
  as trocas por repetição). Fichas antigas: vazio — a troca de origem usa as do
  catálogo.
- `especialidades`: especialidades de Profissão anotadas à mão (a da origem vem do
  catálogo).
- `estadoDasOrigens`: `{ <origem>: { … } }` — companheiro perdido, usos na cena,
  refeições e partes comidas, melhor amigo perdido, ativações e enguiço do invento,
  números da sorte, PE temporários da cena. Só campos conhecidos, por origem.
- A escolha do poder de origem (`b.origem.<chave>`) guarda as opções por chave:
  `pericia`, `companheiro`, `aliado`, `amigo`, `numero`, `premonicao`, `ritual`
  (`{ catalogo, nome, circulo, elemento }` — um ritual preso ao invento, não
  aprendido).

**Item com contagem de munição (v2.20).** Arma: `ordem.contagem = { municao
(id do item de munição), carregada, capacidade? }`. Munição: `ordem.contagem =
{ porPacote?, retiradas }` — a reserva é `quantidade × porPacote − retiradas`, o
mesmo item do inventário, sem outro saldo.

Ficha sem `condicoes` lê tudo inativo e sem contagem. Tudo o que chega é
normalizado (`RAMAOrdemCondicoes.normalizar`): ids fora do padrão, eventos
repetidos e limites fora da faixa são descartados.

Com "Jogando sem Sanidade", `recursos.pd` guarda os PD gastos (nulo = cheio), e
`recursos.pe` e `recursos.san` continuam guardados, sem conversão — voltam a valer
quando a regra é desligada.

### O resumo de recursos

```jsonc
"resumoRecursos": { "versao": 1, "pv": 32, "pe": 9, "san": 14, "pd": null }   // ao lado de "ordem", não dentro
```

Desde a v2.12, a ficha gravada de uma ficha de Ordem leva os **máximos** de
PV, PE e Sanidade, para os outros jogadores da campanha verem os recursos sem
receber a ficha (ver "Painel da mesa" em [CAMPAIGNS.md](CAMPAIGNS.md)). Os atuais
continuam só em `ordem.recursos`. Com "Jogando sem Sanidade" (v2.19), `pe` e `san`
vêm `null` e `pd` traz o máximo de pontos de determinação; sem a regra, `pd` é
`null`. Um resumo de uma versão anterior do site, sem `pd`, continua válido.

Ele **não** faz parte da ficha que a tela edita nem do arquivo exportado: é
calculado a cada gravação a partir do bloco `ordem`
(`RAMAOrdemRegras.resumoDeRecursos`) e anexado só à cópia que sobe. O servidor
valida a forma (inteiros de −999 a 99.999) e, numa gravação sem resumo, mantém o
anterior. Ficha universal não tem resumo — os status dela já são os números.

### Bônus extras e ajustes de perícia

`bonusExtra` guarda um número por estatística — `defesa`, `bloqueio`, `esquiva` —,
de −99 a +99. Ficha antiga lê tudo 0.

`periciasAjustes` guarda, por chave de perícia do catálogo, o `atributo` escolhido
(uma das cinco chaves) e/ou o `extra` (−99 a +99). Perícia sem troca e com extra 0 não
é gravada; perícia ou atributo inexistente é descartado na leitura. Nenhum dos dois
toca `pericias` (os graus) nem `atributos`: são ajustes à parte, recalculados a cada
leitura, e por isso nunca acumulam.

### Organização das listas

`organizacao` guarda, por aba, como a lista é mostrada. É da ficha — vale em
qualquer aparelho — e é só apresentação: nenhuma conta, requisito ou permissão lê
isto, e escolher um modo **não reescreve** a lista guardada.

| `modo` (Habilidades, Rituais, Inventário) | a tela mostra |
|---|---|
| `personalizada` (padrão) | a ordem guardada; arrastar, ↑ ↓ na alça e Subir/Descer mexem nela |
| `adicao` | pela data de `adicionadoEm`, do mais antigo ao mais novo. O que não tem data (anterior à v2.7) vem primeiro, na ordem guardada. Uma habilidade escolhida na progressão usa o `registradoEm` da escolha; uma automática não tem data |
| `az` / `za` | pelo nome, sem diferença de acento nem de maiúscula, com números em ordem natural ("Nível 2" antes de "Nível 10"). Pastas vêm antes das habilidades |

Modo ausente ou desconhecido vale `personalizada`, que é o comportamento de toda
ficha anterior. Empates desempatam pela posição guardada.

`habilidades.regras` é a ordem personalizada das habilidades **das regras** (ids
de aquisição), que não moram na árvore. As que não estão na lista entram no fim,
na ordem da progressão. Ids repetidos ou fora do padrão são descartados.

Desde a v2.19:

- `habilidades.lugares` — em que pasta da árvore aparece cada habilidade das
  regras (id de aquisição → id da pasta). Pasta que não existe mais devolve a
  habilidade à raiz, sem apagar a preferência.
- `habilidades.ordem` — por contêiner (`"*"` é a raiz; o resto, ids de pasta), a
  sequência mostrada, com `r:` (habilidade das regras) e `n:` (nó da árvore). Entre
  os nós, manda a ordem da árvore; a lista só posiciona as das regras entre eles.
  Nada disso cria nó, e a aquisição não muda.
- `rituais.criterios` — `[]`, `["circulo"]`, `["elemento"]`, `["circulo","elemento"]`
  ou `["elemento","circulo"]`: os agrupamentos ligados, na ordem de prioridade. O
  modo continua sendo a ordem base dentro de cada grupo.
- `pericias.modo` — `az` (padrão, e o de toda ficha antiga), `maior`, `menor` ou
  `personalizada`; `pericias.ordem` é a ordem personalizada, pelas chaves do
  catálogo (perícia desconhecida é descartada; a que falta entra no fim, pelo
  nome).

Uma ficha antiga abre na ordem em que estava: sem critério de ritual, perícias em
ordem alfabética, habilidades das regras na raiz. Numa ficha Universal não há
`organizacao`: as abas mostram a ordem guardada, e o inventário continua com as
armas primeiro.

### Versões personalizadas e habilidades excluídas

Cada habilidade oficial que o personagem tem é uma **aquisição**, com um id
estável dado pelo motor de progressão: a etapa mais a chave do poder, nunca o
nome.

| id | aquisição |
|---|---|
| `auto\|<chave>` | habilidade automática de classe (Ataque Especial, Perito…) |
| `t.<chave>\|<chave>` | habilidade automática de trilha |
| `<etapa>\|<chave>` | poder vindo de uma escolha: `d3.poderClasse\|golpePesado`, `x60.transcender\|sangueDeFerro` |
| `…#2` | a mesma chave duas vezes na mesma etapa |

`personalizacoes` guarda, **uma por aquisição**, o que a mesa mudou na
apresentação. Ela não abre nem consome escolha e não é lida como regra. Duas para
a mesma aquisição (sincronização de dois aparelhos) valem pela mais recente.
`efeitos: "desativados"` é o único dado mecânico: o motor pula os efeitos daquela
aquisição e mais nada — o poder continua adquirido para requisitos e repetição, e
bônus de outras fontes e ajustes manuais ficam.

`excluidas` guarda habilidades que **chegam sozinhas** (classe, trilha) e foram
tiradas da ficha: somem da lista e os efeitos saem da conta, como
`"desativados"`. Um poder **escolhido** não entra aqui: excluí-lo desfaz a
escolha em `escolhas`, e a personalização dele é apagada junto.

Se a aquisição deixa de existir (a classe, a trilha ou a escolha mudou), a
personalização e a exclusão **não são apagadas**: ficam guardadas, sem efeito, e
voltam a valer se a mesma aquisição voltar.

### O bloco `ordem` de um item

Numa ficha de Ordem, cada item do inventário pode ter um bloco próprio. Um item
de ficha universal nunca o ganha, e o `peso` do item nunca é convertido.

```jsonc
"ordem": {
  "espacos": 2,        // por unidade; null = padrão do livro (1)
  "quantidade": 3,     // unidades, a partir de 1
  "categoria": 1,      // 0 a 4 (0, I, II, III, IV); null = não informada
  "grupo": "geral",    // arma, municao, protecao, geral, paranormal, amaldicoado
  "capacidade": 0,     // quanto o item AUMENTA a capacidade (Mochila Militar: 2)
  "emUso": true,       // só em proteção, e só quando verdade: é a que soma na Defesa
  "tatuagem": true     // v2.29: o símbolo de Compreensão de Maldições (AS1 p. 45)
}
```

Os campos abaixo nasceram com o catálogo de itens (v2.13) e **só existem quando
têm valor**. Um item antigo, ou criado à mão sem eles, continua exatamente como
era — e some deles é diferente de vazio: a tela não mostra campo que não existe.

```jsonc
"ordem": {
  /* … os de cima … */
  "pericia": "luta",            // perícia de Ordem do botão Ataque (chave do catálogo)
  "arma": {
    "proficiencia": "tatica",   // simples | tatica | pesada
    "tipo": "corpoACorpo",      // corpoACorpo | arremesso | disparo | fogo | distancia
    "empunhadura": "duasMaos",  // leve | umaMao | duasMaos
    "alcance": "medio",         // curto | medio | longo | extremo
    "tipoDano": "Corte",        // texto livre, até 20 caracteres
    "municao": "Balas longas",  // o NOME da munição, não um vínculo
    "atributoDano": "melhor",   // for | agi | melhor (o maior entre Força e Agilidade)
    "agil": true,               // só quando verdade: ágil, arremessavel,
    "automatica": true,         //   automatica, desarmado, semMunicao
    "dadosAtaque": -1,          // dados a mais ou a menos no teste (motosserra: −1)
    "bonusAtaque": 2,           // bônus fixo da própria arma
    "danoAlternativo": { "dano": "1d10", "rotulo": "duas mãos" },
    "danoPorD6": ["2d4", "2d6", "2d8", "2d10", "2d12", "2d20"],
    "capacidade": 30,           // tiros antes de recarregar (regra opcional)
    "semEspacoSeTreinado": "crime"
  },
  "protecao": { "tipo": "leve" },   // leve | pesada | escudo
  "elemento": "sangue",             // sangue, morte, conhecimento, energia, medo, varia
  "amaldicoado": true,              // item amaldiçoado (categoria e patente)
  "marcadores": ["acessorio"],      // o que o item ACEITA de modificação
  "referencia": { "fonte": "OPRPG", "pagina": 58 },
  "modificacoes": [
    {
      "id": "uuid",                   // identidade dentro do item
      "catalogoId": "op.mod.arma.certeira",
      "nome": "Certeira",
      "natureza": "modificacao",      // modificacao | maldicao
      "resumo": "+2 nos testes de ataque.",
      "elemento": "sangue",           // só em maldição
      "escolha": "Medicina",          // quando a modificação pede uma escolha
      "referencia": { "fonte": "OPRPG", "pagina": 60 },
      "calculo": { "ataque": 2 }      // os números que as regras somam
    }
  ]
}
```

**`modificacoes` é um retrato, não um vínculo.** Os números que as regras usam
(`calculo`: `ataque`, `dano`, `dadosDano`, `margem`, `margemDobra`, `alcance`,
`alcanceSeDistancia`, `espacos`, `defesa`, `automatica`) são copiados do catálogo
no momento em que a modificação é aplicada. Assim o item continua certo com o
catálogo fora do ar, e uma correção futura no catálogo não muda em silêncio o que
já está na ficha. No máximo 12 por item.

Categoria e espaços **efetivos** — com as modificações somadas e as reduções de
habilidade aplicadas — nunca são gravados. Quem os calcula é
`RAMAOrdemRegras.itensEfetivos()`, a cada leitura.

`emUso` só existe em item do tipo `armadura` (proteção) e só é gravado quando é
verdade. Uma ficha de Ordem tem no máximo uma proteção em uso — a tela garante; se
vierem duas, o cálculo usa a de maior Defesa. Categoria e espaços **efetivos**
(depois de Mochila de Utilidades, A Favorita, Inventário Organizado…) nunca são
gravados: `categoria` e `espacos` são sempre os valores-base.

Espaços aceitam qualquer número a partir de 0 (0,1, 0,5, 2,75…), guardado com
duas casas decimais. Quantidade e categoria são coisas
diferentes: a quantidade diz quantas unidades existem; a categoria é o que conta
contra o limite da patente — e cada unidade conta como um item.

### O bloco `ordem` de um ritual

Numa ficha de Ordem, cada ritual pode ter um bloco próprio, com **só o que as
regras leem como número**. O resto do ritual é texto, igual numa ficha universal —
e uma ficha universal nunca ganha este bloco.

```jsonc
"ordem": {
  "elemento": "morte",                       // chave: conhecimento, energia, morte, sangue, medo
  "circulo": 2,                              // 1 a 4
  "custo": 3,                                // PE da forma básica; em branco vale o do círculo
  "referencia": { "fonte": "OPRPG", "pagina": 126 },
  "elementos": ["sangue", "conhecimento"],   // v2.29: só num ritual de VÁRIOS elementos
  "todosOsElementos": true                   // (AS1 p. 49) — pertence a todos de uma vez
}
```

É esse bloco que faz os avisos da ficha funcionarem: círculo acima do que a classe
conjura, custo além do limite de PE por turno, afinidade que uma forma avançada
pede, e o preço em Sanidade dos rituais de Medo. **Nenhum deles bloqueia nada** —
a mesa decide, e registrar um ritual não resolve pendência de progressão alguma.

`origemCatalogoId` (`"op.ritual.cicatrizacao"`) e `origemHomebrewId` são **rastro,
não vínculo**, como nos itens: o ritual na ficha é uma cópia com id próprio e ids
de versão próprios. Corrigir o catálogo depois não muda o que já está na ficha.

**Valor calculado não é gravado.** PV máximo, Defesa, carga e bônus de perícia
nascem da soma completa toda vez que alguém pergunta. É isso que torna
impossível — e não só improvável — aplicar um bônus duas vezes.

**`null` em `recursos` é "nunca foi tocado" e vale o máximo.** Zero é "gastou
tudo". Confundir os dois é como um recálculo acaba curando um personagem.

Ver [ORDEM-REGRAS.md](ORDEM-REGRAS.md) para a matriz de regras, com fonte,
página e o que está automatizado.

Além disso:

- ficha sem atributo nenhum recebe os cinco padrões (senão as perícias não teriam
  onde se apoiar);
- perícia apontando para um atributo que não existe mais é **religada** ao
  primeiro — o vínculo se conserta em um clique, a perícia não;
- expressão de dado inválida vira `""` e a pessoa conserta na tela, em vez de
  derrubar a ficha inteira;
- `atual` acima do `maximo` é aparado;
- item sem id ganha um.

Uma versão futura acrescenta o passo dela nessa mesma função.
