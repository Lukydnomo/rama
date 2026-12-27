/* =====================================================================
   R.A.M.A. — testes das fichas importadas do CRIS
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-fichas-importadas.js

   O importador saiu do projeto; as fichas que ele criou, não. Aqui
   ficam as garantias de que elas continuam inteiras: os mesmos valores
   de quando foram importadas, os ajustes e a procedência guardados, a
   progressão sem pedir de novo o que já estava satisfeito, salvar e
   reabrir, e a ida e volta pelo arquivo do R.A.M.A. As fichas de prova
   são fictícias (testes/fixtures/importadas, testes/fichas-importadas.js).
   ===================================================================== */

import { carregarMotor } from "./medicao-fichas.js";
import { FICHAS_IMPORTADAS, lerFichaImportada, valoresDa } from "./fichas-importadas.js";

const g = await carregarMotor();
await g.RAMAOrdemItens.carregar();
await g.RAMAOrdemRituais.carregar();

/* ---------- coletor ---------- */
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const falhas = [];
const t = {
  grupo(titulo) { console.log(`\n${FORTE}${titulo}${FIM}`); },
  ok(nome, condicao, detalhe) {
    if (condicao) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${nome}`); }
    else { falharam++; falhas.push(nome); console.log(`  ${VERMELHO}FALHOU${FIM} ${nome}${detalhe ? `  ${CINZA}${detalhe}${FIM}` : ""}`); }
  },
  igual(nome, obtido, esperado) { t.ok(nome, Object.is(obtido, esperado), `obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`); },
  iguais(nome, obtido, esperado) { const a = JSON.stringify(obtido), b = JSON.stringify(esperado); t.ok(nome, a === b, `obtido ${a}, esperado ${b}`); },
};

const F = g.RAMAFicha, R = g.RAMAOrdemRegras, E = g.RAMAOrdemProgressao, V = g.RAMAValidacao, P = g.RAMAOrdemPoderes;
const copia = (x) => JSON.parse(JSON.stringify(x));
const ctxDe = (f) => ({ inventario: f.inventario, rituais: f.rituais.itens });
const estado = (f) => E.estado(f.ordem, ctxDe(f));
const calcular = (f) => R.calcular(f.ordem, f.inventario);
const item = (f, nome) => f.inventario.itens.find((i) => i.nome === nome);
const efetiva = (f, i) => R.armaEfetiva(f.ordem, f.inventario, i, f.pericias);
const aquisicao = (f, chave) => f.ordem.importacao.aquisicoes.find((a) => a.chave === chave);
const vezes = (f, chave) => estado(f).adquiridos.filter((a) => a.chave === chave && a.valido).length;
const reabrir = (f) => F.normalizarFicha(copia(f));

/* Onde dois conjuntos de valores diferem (para a mensagem de falha). */
function diferencas(a, b) {
  return Object.keys(b).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
    .map((k) => `${k}: ${JSON.stringify(a[k])} ≠ ${JSON.stringify(b[k])}`).join(" · ").slice(0, 600);
}
const mesmos = (nome, obtidos, esperados) => { const d = diferencas(copia(obtidos), esperados); t.ok(nome, !d, d); };

const casos = {};
for (const nome of FICHAS_IMPORTADAS) casos[nome] = await lerFichaImportada(nome);
const ficha = (nome) => reabrir(casos[nome].ficha);

console.log(`${FORTE}R.A.M.A. — fichas importadas do CRIS${FIM}`);

/* =====================================================================
   TODAS: OS VALORES DE ANTES, EM TODO CAMINHO
   ===================================================================== */
for (const nome of FICHAS_IMPORTADAS) {
  t.grupo("Equivalência · " + nome);
  const { ficha: guardada, valores } = casos[nome];
  const f = ficha(nome);
  mesmos("abrir: atributos, máximos, perícias, itens, rituais, poderes e etapas de antes", valoresDa(g, f), valores);
  t.iguais("  os dados da importação saem como entraram", f.ordem.importacao, guardada.ordem.importacao);
  t.iguais("  ajustes, extras e escolhas também", [f.ordem.ajustes, f.ordem.extras, f.ordem.escolhas], [guardada.ordem.ajustes, guardada.ordem.extras, guardada.ordem.escolhas]);

  const editada = copia(f);
  editada.ordem.recursos.pv = 7;
  editada.anotacoes.soltas = [Object.assign(F.criarNota("Depois da importação"), { conteudo: "Escrita na ficha." })];
  const salva = reabrir(reabrir(editada));
  const v2 = copia(valoresDa(g, salva));
  t.igual("editar, salvar e reabrir: o PV novo fica", v2.atuais[0], 7);
  v2.atuais[0] = valores.atuais[0];
  mesmos("  e nada do histórico se perde", v2, valores);
  t.iguais("  retratos e anotações da importação seguem lá", [salva.retratos, salva.anotacoes.pastas], [guardada.retratos, guardada.anotacoes.pastas]);

  const texto = JSON.stringify(V.exportar("personagem", f));
  t.ok("exportar: o arquivo não leva ids nem dados de conta", !/"id":/.test(texto) && !/ownerId|hashSenha|token"/.test(texto));
  const imp = V.importado(JSON.parse(texto));
  t.ok("reimportar pelo caminho nativo: funciona", imp.ok && imp.tipo === "personagem" && !(imp.avisos || []).length, JSON.stringify(imp.avisos || imp).slice(0, 300));
  if (imp.ok) mesmos("  com os mesmos valores, ajustes, procedência e progressão", valoresDa(g, imp.dados), valores);
}

/* =====================================================================
   O RETRATO SEM HISTÓRIA
   ===================================================================== */
t.grupo("Só o retrato: progressão sem história inventada");
{
  const f = ficha("combatente-marco");
  t.igual("nenhuma etapa até o marco pede escolha de novo", estado(f).pendencias.length, 0);
  t.ok("o marco segura o NEX em 40%", R.minimoDoMarco(f.ordem).nex === 40);
  f.ordem.nex = 45;
  f.ordem = R.normalizar(f.ordem);
  const est = estado(f);
  t.ok("NEX 45%: só as etapas novas pedem escolha", est.pendencias.length > 0 && est.pendencias.every((p) => (p.vaga ? p.vaga.degrau : p.degrau || 9) >= 9));
  t.ok("  e o PV sobe com o NEX", calcular(f).pv.total > 64);
  const oc = ficha("ocultista-marco");
  t.igual("os 19 rituais são conhecidos, sem concessão regranjeada", Object.values(estado(oc).rituais.porRitual).filter((x) => x.importado).length, 19);
  oc.ordem.nex = 70;
  oc.ordem = R.normalizar(oc.ordem);
  t.iguais("NEX 70%: só o que a etapa nova dá", estado(oc).pendencias.map((p) => p.id).sort(), ["afinidade", "d14.grauTreinamento", "d14.ritualClasse"]);
}

t.grupo("Contas vivas: nada virou valor final");
{
  const f = ficha("combatente-marco");
  const faca = item(f, "Faca");
  const antes = efetiva(f, faca);
  faca.ordem.modificacoes = faca.ordem.modificacoes.filter((m) => m.nome !== "Cruel");
  t.igual("tirar Cruel tira 2 do dano", efetiva(f, faca).extra.total, antes.extra.total - 2);
  faca.ordem.modificacoes = faca.ordem.modificacoes.filter((m) => m.nome !== "Predadora");
  t.igual("tirar Predadora devolve a margem da faca (19)", efetiva(f, faca).margem, 19);
  f.ordem.atributos.for = 4;
  t.igual("FOR 4: o dano acompanha", efetiva(f, faca).extra.total, antes.extra.total - 1);
}

t.grupo("Ajustes trazidos: visíveis, com motivo, e editáveis");
{
  const f = ficha("combatente-marco");
  const faca = item(f, "Faca");
  t.ok("a arma guarda o ajuste com o motivo", faca.ordem.ajustesImportados.dadosDano === 1 && /Golpe Pesado no CRIS/.test(faca.ordem.ajustesImportados.motivo));
  t.ok("a situação de equipado na origem continua registrada", f.inventario.itens.some((i) => i.ordem && i.ordem.equipadoNaOrigem !== undefined));
  const comAjuste = f.ordem.ajustes[0] || ficha("ocultista-marco").ordem.ajustes[0];
  t.ok("o ajuste de regra diz que veio da importação", /^Importação CRIS:/.test(comAjuste.motivo));
  const oc = ficha("ocultista-marco");
  t.igual("Ocultismo no valor importado (+15)", R.bonusDePericia(oc.ordem, "ocultismo", oc.inventario).total, 15);
  const somado = oc.ordem.ajustes.find((a) => a.alvo === "pericia:ocultismo");
  oc.ordem.ajustes = oc.ordem.ajustes.filter((a) => a !== somado);
  t.igual("  tirar o ajuste tira só o que ele somava", R.bonusDePericia(oc.ordem, "ocultismo", oc.inventario).total, 15 - somado.valor);
}

t.grupo("Procedência: dá para saber de onde veio");
{
  const f = ficha("combatente-marco").ordem.importacao;
  t.iguais("sistema, link e documento", [f.sistema, f.fonte.url, f.fonte.documentId], ["cris", "https://crisordemparanormal.com/agente/FichaDeProvaCombatente", "FichaDeProvaCombatente"]);
  const outro = copia(casos["combatente-marco"].ficha);
  outro.ordem.importacao.fonte.url = "https://exemplo.test/agente/FichaDeProvaCombatente";
  t.igual("um link que não é o da origem não é guardado", F.normalizarFicha(outro).ordem.importacao.fonte.url, "");
}

t.grupo("Vínculos na ida e volta pelo arquivo");
{
  const f = ficha("combatente-favorita");
  const agi = f.atributos.find((a) => a.sigla === "AGI");
  const luta = f.pericias.find((p) => /^Luta/.test(p.nome));
  luta.atributoId = agi.id;
  item(f, "Faca").periciaId = luta.id;
  const texto = JSON.stringify(V.exportar("personagem", f));
  const n = V.importado(JSON.parse(texto)).dados;
  const luta2 = n.pericias.find((p) => /^Luta/.test(p.nome));
  t.igual("a perícia continua no atributo trocado (AGI)", n.atributos.find((a) => a.id === luta2.atributoId).sigla, "AGI");
  t.igual("o item continua ligado à perícia", item(n, "Faca").periciaId, luta2.id);
  t.ok("A Favorita aponta para a Faca nova", n.ordem.escolhas.some((x) => x.etapa === "b.aFavorita" && x.opcoes.itens[0] === item(n, "Faca").id));
  const velho = V.importado(JSON.parse(texto.replace(/"#ref:[a-z]+:\d+"/g, '"00000000-0000-0000-0000-00000000dead"')));
  t.ok("arquivo antigo, sem vínculos: importa e avisa", velho.ok && velho.avisos.some((a) => /versão anterior/.test(a)));
  t.ok("  sem ligar a arma à primeira perícia da lista", !item(velho.dados, "Faca").periciaId);
}

/* =====================================================================
   O HISTÓRICO REFEITO
   ===================================================================== */
t.grupo("Histórico refeito por inteiro: evolui como a ficha nativa");
{
  const f = ficha("combatente-reconstruida");
  const o = f.ordem;
  t.ok("o marco não segura mais o NEX", E.reconstrucaoCompleta(o, ctxDe(f)) && R.minimoDoMarco(o) === null);
  t.iguais("FOR 2 na base e 3 no final", [o.atributos.for, R.atributo(o, "for")], [2, 3]);
  t.iguais("o treino de NEX 35% conta uma vez só", ["fortitude", "luta", "reflexos"].map((k) => [o.pericias[k], R.grauDaPericia(o, k)].join(">")), Array(3).fill("treinado>veterano"));
  t.igual("Golpe Pesado: uma aquisição, pela etapa", vezes(f, "golpePesado"), 1);
  t.ok("Sangue Fervente: extra preso ao item da ficha", o.extras.length === 1 && o.extras[0].depende.item === item(f, "Dedo Decepado (Sangue Fervente)").id);
  const alto = copia(f);
  alto.ordem.nex = 45;
  alto.ordem = R.normalizar(alto.ordem);
  t.ok("NEX 45%: só as etapas novas pedem escolha", estado(alto).pendencias.length > 0 && estado(alto).pendencias.every((p) => (p.vaga ? p.vaga.degrau : 9) >= 9));
  const baixo = copia(f);
  baixo.ordem.nex = 15;
  baixo.ordem = R.normalizar(baixo.ordem);
  t.ok("NEX 15%: as escolhas acima ficam guardadas, sem efeito", estado(baixo).fora.length >= 3 && R.atributo(baixo.ordem, "for") === 2 && baixo.ordem.escolhas.length === o.escolhas.length);
  const troca = copia(f);
  E.registrar(troca.ordem, E.vagas(troca.ordem).find((x) => x.id === "d4.atributo"), { valor: "agi", opcoes: {} });
  t.iguais("trocar o aumento de NEX 20% muda só os dois atributos", ["for", "agi", "vig"].map((k) => R.atributo(troca.ordem, k)), [2, 3, 2]);
  const volta = V.importado(copia(V.exportar("personagem", f))).dados;
  t.ok("no arquivo: ainda refeito por inteiro, com o extra preso ao item novo", E.reconstrucaoCompleta(volta.ordem, ctxDe(volta)) && volta.ordem.extras[0].depende.item === item(volta, "Dedo Decepado (Sangue Fervente)").id);
  const modular = copia(f);
  modular.ordem.opcionais = Object.assign({}, modular.ordem.opcionais, { evolucaoModular: true });
  modular.ordem = R.normalizar(modular.ordem);
  t.ok("Evolução Modular ligada depois: a escolha fica guardada", modular.ordem.escolhas.some((x) => x.etapa === "d3.poderClasse") && estado(modular).fora.some((x) => x.registro.etapa === "d3.poderClasse"));
}

t.grupo("Desfazer e trocar tiram só o que a escolha dava");
{
  const f = ficha("combatente-reconstruida");
  const o = f.ordem;
  E.desfazerReconstrucao(o, "d4.atributo", ctxDe(f));
  t.iguais("desfazer NEX 20%: a base volta a 3 e o final continua 3", [o.atributos.for, R.atributo(o, "for")], [3, 3]);
  t.igual("  a etapa volta a ser desconhecida", E.etapasDoHistorico(o, ctxDe(f)).find((x) => x.id === "d4.atributo").situacao, "desconhecida");
  E.desfazerReconstrucao(o, "d3.poderClasse", ctxDe(f));
  t.ok("desfazer NEX 15%: Golpe Pesado volta a ser importado, uma vez só", aquisicao(f, "golpePesado").representacao === "importada" && !aquisicao(f, "golpePesado").vaga && vezes(f, "golpePesado") === 1);
  t.igual("  o marco volta a segurar o NEX", R.minimoDoMarco(o).nex, 40);
  E.removerExtra(o, o.extras[0].ref);
  t.ok("remover o extra: Sangue Fervente volta a ser importado", aquisicao(f, "sangueFervente").representacao === "importada" && !(o.extras || []).length);
  t.iguais("  PV, Defesa e FOR não mudam no caminho", [calcular(f).pv.total, calcular(f).defesa.total, R.atributo(o, "for")], [64, 17, 3]);
}

t.grupo("Refazer depois, na ficha");
{
  const f = ficha("combatente-marco");
  delete f.ordem.importacao.reconstrucao;
  const velha = reabrir(f);
  t.ok("importação anterior ao histórico refeito: continua com o marco", !velha.ordem.importacao.reconstrucao && R.minimoDoMarco(velha.ordem).nex === 40 && estado(velha).historicoImportado.length === casos["combatente-marco"].valores.historico);
  t.ok("  e a etapa pode ser refeita, sem mudar o final", E.reconstruirVaga(velha.ordem, "d4.atributo", { valor: "for", opcoes: {} }, {}, ctxDe(velha)).ok && velha.ordem.atributos.for === 2 && R.atributo(velha.ordem, "for") === 3);
}

t.grupo("Histórico refeito em parte, dividido e por outros trilhos");
{
  const p = ficha("combatente-parcial");
  t.ok("a etapa vazia vira pendência; a desconhecida, não", estado(p).pendencias.some((x) => x.id === "d6.poderClasse") && !estado(p).pendencias.some((x) => x.id === "d4.atributo"));
  t.ok("Ataque de Oportunidade vale sem etapa inventada", aquisicao(p, "ataqueDeOportunidade").representacao === "importada" && vezes(p, "ataqueDeOportunidade") === 1 && !p.ordem.escolhas.some((x) => x.valor === "ataqueDeOportunidade"));
  const d = ficha("combatente-dividida");
  t.ok("a parte “efeito” não conta de novo", d.ordem.importacao.aquisicoes.some((a) => a.representacao === "parte") && vezes(d, "golpePesado") === 1);
  const n = ficha("combatente-nivel");
  t.ok("Nível & Experiência: marco por nível e etapas com o nome do nível", R.minimoDoMarco(n.ordem).modo === "nivel" && /^Nível 3/.test(E.etapasDoHistorico(n.ordem, ctxDe(n)).find((e) => e.id === "d3.poderClasse").rotuloEtapa));
  t.iguais("  e a base desconta o aumento refeito", [n.ordem.atributos.for, R.atributo(n.ordem, "for")], [2, 3]);
  t.ok("Sobrevivente: etapas por estágio", E.etapasDoHistorico(ficha("sobrevivente").ordem, ctxDe(ficha("sobrevivente"))).every((x) => !/NEX/.test(x.rotulo)));
}

t.grupo("Escolhas dentro de escolhas (Ocultista)");
{
  const f = ficha("ocultista-composta");
  const d9 = f.ordem.escolhas.find((x) => x.etapa === "d9.poderClasse");
  t.ok("Transcender → Expansão de Conhecimento → Golpe Pesado", d9.valor === "transcender" && d9.opcoes.poder.valor === "expansaoDeConhecimento" && d9.opcoes.poder.opcoes.poder.valor === "golpePesado");
  t.igual("  Golpe Pesado uma vez só", vezes(f, "golpePesado"), 1);
  t.igual("três rituais numa concessão só", estado(f).rituais.concessoes.find((c) => c.id === "d1.rituaisIniciais").escolhidos.length, 3);
  const mochila = f.ordem.extras.find((x) => x.chave === "mochilaDeUtilidades");
  t.ok("o extra incompleto fica registrado, sem efeito", mochila.quando.degrau === 6 && estado(f).extras.find((x) => x.ref === mochila.ref).vale === false);
}

t.grupo("Aquisições extras: requisito, exceção e dependência");
{
  const f = ficha("combatente-reconstruida");
  const o = f.ordem;
  const x = E.gravarExtra(o, { tipo: "poder", chave: "golpePesado", procedencia: "treinamento especial" });
  const de = (ref) => estado(f).extras.find((y) => y.ref === ref);
  t.ok("um extra repetido não vale só por ser extra", de(x.ref).vale === false && /já tem/.test(de(x.ref).motivos.join(" ")));
  E.gravarExtra(o, Object.assign({}, x, { excecao: { motivo: "A mesa liberou uma segunda vez" } }));
  t.ok("com a exceção e o motivo, vale", de(x.ref).vale === true && de(x.ref).mantidaPorExcecao);
  t.igual("exceção sem motivo não é exceção", E.normalizarExtras([{ ref: "xa", tipo: "poder", chave: "golpePesado", excecao: { motivo: "  " } }])[0].excecao, null);
  const dedo = item(f, "Dedo Decepado (Sangue Fervente)");
  const xsf = o.extras.find((y) => y.chave === "sangueFervente");
  t.ok("poder de item: o requisito continua conferido (Sangue 2)", de(xsf.ref).vale === false && /Sangue 2/.test(de(xsf.ref).motivos.join(" ")));
  E.gravarExtra(o, Object.assign({}, xsf, { excecao: { motivo: "o item concede sem o requisito (decisão da mesa)" }, depende: { tipo: "item", item: dedo.id, emUso: true } }));
  dedo.ordem.emUso = false;
  t.ok("  guardado o item, fica suspenso", de(xsf.ref).suspenso === true && de(xsf.ref).vale === false);
  dedo.ordem.emUso = true;
  t.igual("  com o item em uso, vale", de(xsf.ref).vale, true);
  f.inventario.itens = f.inventario.itens.filter((i) => i !== dedo);
  t.ok("  sem o item no inventário, suspenso com o motivo", de(xsf.ref).suspenso === true && /não está mais no inventário/.test(de(xsf.ref).dependencia));
  const vig = R.atributo(o, "vig");
  const xv = E.gravarExtra(o, { tipo: "atributo", atributo: "vig", valor: 1, procedencia: "ritual permanente", quando: { degrau: 5 } });
  t.iguais("extra de atributo: +1 em VIG, na etapa informada", [R.atributo(o, "vig") - vig, de(xv.ref).rotuloEtapa], [1, "NEX 25%"]);
  E.removerExtra(o, xv.ref);
  t.igual("  remover tira só o +1", R.atributo(o, "vig"), vig);
  E.gravarExtra(o, { tipo: "treino", pericia: "medicina", grau: "treinado", procedencia: "curso de primeiros socorros" });
  t.igual("extra de treino: Medicina treinada", R.grauDaPericia(o, "medicina"), "treinado");
}

t.grupo("Ciclo de cálculo · mesmo resultado, com e sem o ciclo");
{
  const tudo = (f) => {
    const o = f.ordem, inv = f.inventario;
    const C = g.RAMAOrdemCatalogo;
    return JSON.stringify({
      c: R.calcular(o, inv),
      at: ["agi", "for", "int", "pre", "vig"].map((k) => [R.atributo(o, k), R.dadoDeAtributo(o, k), R.composicaoDoAtributo(o, k)]),
      pe: C.PERICIAS.map((p) => [R.bonusDePericia(o, p.chave, inv), R.dadoDePericia(o, p.chave), R.grauDaPericia(o, p.chave), R.atributoDaPericia(o, p.chave)]),
      ar: inv.itens.filter((i) => i.tipo === "arma").map((i) => R.armaEfetiva(o, inv, i, f.pericias)),
      es: E.estado(o, { inventario: inv, rituais: f.rituais.itens }),
      re: R.resumoDeRecursos(o), ocup: R.ocupacaoDoInventario(o, inv), uso: R.usoPorCategoria(o, inv),
    });
  };
  [["Combatente", ficha("combatente-marco")], ["Ocultista", ficha("ocultista-marco")]].forEach(([nome, f]) => {
    const fora = tudo(f);
    const dentro = R.ciclo(() => tudo(f));
    const dentroDuasVezes = R.ciclo(() => { tudo(f); return tudo(f); });
    t.ok(nome + ": dentro do ciclo, os mesmos valores e composições", fora === dentro && dentro === dentroDuasVezes);
  });

  const f = ficha("combatente-marco");
  const o = f.ordem, inv = f.inventario;
  const mudancas = R.ciclo(() => {
    const antes = R.calcular(o, inv);
    o.recursos = Object.assign({}, o.recursos, { pv: 3 });
    const depoisPv = R.calcular(o, inv);
    o.escolhas = o.escolhas.slice();
    const est2 = E.estado(o, { inventario: inv });
    inv.itens = inv.itens.slice(0, 1);
    const depoisItem = R.calcular(o, inv);
    return { depois: depoisPv.atual.pv, mesmoObjeto: antes === depoisPv, itens: depoisItem !== depoisPv, est2: !!est2 };
  });
  t.ok("recurso trocado no meio do ciclo: refeito, não reaproveitado", mudancas.depois === 3 && !mudancas.mesmoObjeto);
  t.ok("lista trocada no meio do ciclo: o estado e o cálculo são refeitos", mudancas.est2 && mudancas.itens);
  t.ok("fora do ciclo, nada fica guardado", !R.emCiclo() && !E.emCiclo());
  let lancou = false;
  try { R.ciclo(() => { throw new Error("x"); }); } catch (e) { lancou = true; }
  t.ok("um erro dentro do ciclo fecha o ciclo", lancou && !R.emCiclo() && !E.emCiclo());
  const aninhado = R.ciclo(() => R.ciclo(() => R.emCiclo()) && R.emCiclo());
  t.ok("ciclos aninhados se juntam ao de fora", aninhado === true && !R.emCiclo());
}

t.grupo("Poder importado que depende do elemento escolhido: a afinidade o reconhece");
{
  const aq = (chave, opcoes, mais) => Object.assign({ ref: "aq-" + chave + (opcoes.elemento || ""), chave, nome: chave, nomeOriginal: "Nome de origem", tipo: "paranormal", elemento: "", afinidade: false, opcoes, procedencia: "desconhecida", representacao: "importada", nota: "" }, mais || {});
  const agente = (aquisicoes, nex, af) => R.normalizar({ classe: "combatente", origem: "academico", nex: nex || 60, atributos: { agi: 2, for: 2, int: 2, pre: 2, vig: 2 },
    afinidade: { elemento: af || "morte", nomeOutro: "", adiada: false },
    importacao: { sistema: "cris", quando: "2026-01-01T12:00:00.000Z", marco: { nex: 20, degrau: 4 }, aquisicoes } });
  const poe = (o, etapa, chave, op) => E.registrar(o, E.vagas(o).find((v) => v.id === etapa), { valor: "transcender", opcoes: { poder: { valor: chave, opcoes: op || {} } } });
  const rd = (o, el) => (R.resistencias(o, { itens: [] }).dano.find((x) => x.tipo === el) || { conta: { total: 0 } }).conta.total;
  const conta = (o) => [rd(o, "morte"), rd(o, "sangue")];
  const o = agente([aq("resistirAElemento", { elemento: "morte" }), aq("resistirAElemento", { elemento: "sangue" })]);
  const guardada = copia(o.importacao);
  t.iguais("antes da afinidade: 10 e 10", conta(o), [10, 10]);
  poe(o, "d12.poderClasse", "encararAMorte");
  t.iguais("afinidade com Morte desenvolvida: Morte 20, Sangue continua 10", conta(o), [20, 10]);
  const adq = E.estado(o, null).adquiridos.filter((a) => a.chave === "resistirAElemento");
  t.iguais("  o elemento, o nome e a marca de cada um", adq.map((a) => [a.elemento, a.nome, !!a.comAfinidade]), [["morte", "Resistir a Morte", true], ["sangue", "Resistir a Sangue", false]]);
  t.ok("  a origem importada continua dita", adq.every((a) => a.importada && a.via === "importacao" && a.procedencia === "desconhecida"));
  t.iguais("  e os dados da importação ficam como entraram", copia(o.importacao), guardada);
  t.iguais("  reabrir mantém", conta(R.normalizar(copia(o))), [20, 10]);
  const n = R.normalizar({ classe: "combatente", origem: "academico", nex: 60, atributos: { agi: 2, for: 2, int: 2, pre: 2, vig: 2 }, afinidade: { elemento: "morte", nomeOutro: "", adiada: false } });
  poe(n, "d3.poderClasse", "resistirAElemento", { elemento: "morte" }); poe(n, "d6.poderClasse", "resistirAElemento", { elemento: "sangue" }); poe(n, "d12.poderClasse", "encararAMorte");
  t.iguais("escolhido na Progressão, o mesmo resultado", conta(n), conta(o));

  const ref = "aq-resistirAElementomorte";
  const rec = R.normalizar(copia(o));
  const esc = { valor: "transcender", opcoes: { poder: { valor: "resistirAElemento", opcoes: { elemento: "morte" } } } };
  const res = E.reconstruirVaga(rec, "d3.poderClasse", esc, { aquisicoes: [ref] }, null);
  t.iguais("reconstruído na Progressão: 20, nunca 30 ou 40", [res.ok, ...conta(rec), rec.importacao.aquisicoes[0].representacao], [true, 20, 10, "progressao"]);
  E.desfazerReconstrucao(rec, "d3.poderClasse", null);
  t.iguais("  desfazer a reconstrução volta à importada, com 20", [...conta(rec), rec.importacao.aquisicoes[0].representacao], [20, 10, "importada"]);
  const ex = R.normalizar(copia(o));
  E.gravarExtra(ex, { tipo: "poder", chave: "resistirAElemento", opcoes: { elemento: "morte" }, importacao: ref });
  t.iguais("  convertido em aquisição extra, idem", [...conta(ex), ex.importacao.aquisicoes[0].representacao], [20, 10, "extra"]);
  const OP = g.RAMAOrdemOpcionais, seg = R.normalizar(copia(o));
  OP.definir(seg, "afinidadeSegundaEscolha", true); const uma = conta(seg);
  const mais = agente([aq("resistirAElemento", { elemento: "morte" })], 99); OP.definir(mais, "afinidadeSegundaEscolha", true);
  poe(mais, "d12.poderClasse", "encararAMorte"); poe(mais, "d15.poderClasse", "resistirAElemento", { elemento: "morte" }); const duas = conta(mais);
  OP.definir(mais, "afinidadeSegundaEscolha", false);
  t.iguais("regra opcional: a importada vale uma escolha; a segunda sobe para 20, e desligar não passa disso", [uma, duas, conta(mais)], [[10, 10], [20, 0], [20, 0]]);

  const apr = agente([aq("aprenderRitual", { elemento: "morte" }), aq("resistirAElemento", {})]);
  poe(apr, "d12.poderClasse", "encararAMorte");
  t.iguais("Aprender Ritual importado toma o elemento da escolha; sem escolha, nenhum é inventado", E.estado(apr, null).adquiridos.filter((a) => a.importada).map((a) => [a.chave, a.elemento, !!a.comAfinidade]), [["aprenderRitual", "morte", !!P.temAfinidade(P.poder("aprenderRitual"))], ["resistirAElemento", "", false]]);
}

console.log(`\n${FORTE}${passaram + falharam} verificações${FIM} · ${VERDE}${passaram} ok${FIM} · ${falharam ? VERMELHO : CINZA}${falharam} falhas${FIM}`);
if (falhas.length) { console.log(`\n${VERMELHO}Falhou:${FIM}`); falhas.forEach((f) => console.log(`  · ${f}`)); }
Deno.exit(falharam ? 1 : 0);
