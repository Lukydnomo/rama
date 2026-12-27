/* =====================================================================
   R.A.M.A. — testes: modificadores do tipo Rolagem, Amaldiçoar Arma,
   Ninja Urbano e o filtro de classificação das armas (Ordem I)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-rolagens-efeitos.js

   Pelo motor, sem DOM. Dados sintéticos e sorteio controlado.
   ===================================================================== */

globalThis.window = globalThis;
globalThis.document = { currentScript: null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) };
globalThis.navigator = globalThis.navigator || { onLine: true };
globalThis.location = globalThis.location || { search: "" };
const ler = (c) => Deno.readTextFile(new URL("../" + c, import.meta.url));
const ARQ = ["js/config.js", "js/util.js", "js/sistemas.js", "js/dados.js", "js/habilidades.js",
  "js/ordem/catalogo.js", "js/ordem/elementos.js", "js/ordem/pericias-usos.js", "js/ordem/poderes.js", "js/ordem/opcionais.js", "js/ordem/efeitos.js", "js/ordem/condicoes.js",
  "js/ordem/consumo.js", "js/ordem/inventario.js", "js/testes-universais.js", "js/ficha.js", "js/ordem/personalizacao.js", "js/ordem/aprendizado.js", "js/ordem/progressao.js", "js/ordem/ramificacao.js",
  "js/ordem/habilidades-classe.js", "js/ordem/homebrew-ordem.js", "js/ordem/biblioteca.js", "js/ordem/mesa-regras.js", "js/ordem/arquivo5.js", "js/ordem/regras.js", "js/ordem/rituais-dados.js", "js/ordem/rituais.js", "js/organizar.js", "js/ordem/itens.js", "js/ordem/itens-dados.js", "js/criaturas.js", "js/validacao.js"];
for (const c of ARQ) {
  try { (0, eval)(await ler(c)); } catch (e) { console.error("Falhou ao carregar " + c + ": " + e.message); Deno.exit(1); }
}
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  iguais(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, `obtido ${x}, esperado ${y}`); },
};
const G = globalThis, D = G.RAMADados, EF = G.RAMAOrdemEfeitos, R = G.RAMAOrdemRegras, E = G.RAMAOrdemProgressao, IT = G.RAMAOrdemItens, CS = G.RAMAOrdemConsumo;
const F = G.RAMAFicha, V = G.RAMAValidacao;
const copia = (x) => JSON.parse(JSON.stringify(x));

/* Conta cada sorteio do motor: prévias e contas não podem gastar nenhum. */
let sorteios = 0;
function contar(fn) {
  sorteios = 0;
  let r;
  D.usarSorteio((faces) => { sorteios++; return Math.max(1, Math.min(faces, 1 + (sorteios % faces))); });
  try { r = fn(); } finally { D.restaurarSorteio(); }
  return r;
}

const ordem = (extra) => R.normalizar(Object.assign({ classe: "especialista", origem: "academico", nex: 15, atributos: { agi: 2, for: 2, int: 2, pre: 2, vig: 2 }, pericias: { luta: "treinado" } }, extra || {}));
const arma = (id, p, tipo, mais) => ({ id, nome: "Arma " + id, tipo: "arma", dano: "1d8", critico: 20, multiplicador: 2, ordem: { arma: Object.assign({ proficiencia: p, tipo, atributoDano: tipo === "corpoACorpo" ? "for" : "" }, mais || {}) } });
const efeito = (mods, mais) => EF.criarInstancia(Object.assign({ nome: "Bênção", modificadores: mods }, mais || {}));

t.grupo("A modalidade Rolagem");
const tiposDe = (k) => EF.ALVOS.find((a) => a.chave === k).tipos;
t.ok("todo alvo com bônus aceita rolagem; deslocamento não", EF.ALVOS.every((a) => (a.tipos.indexOf("bonus") >= 0) === (a.tipos.indexOf("rolagem") >= 0)) && tiposDe("deslocamento").join() === "deslocamento");
t.iguais("frequência padrão: dano e testes a cada uso; Defesa ao aplicar", ["dano", "dano:corpo", "testes", "pericia:luta", "defesa", "defesa:corpo", "custoPe"].map(EF.frequenciaPadrao), ["uso", "uso", "uso", "uso", "aplicar", "aplicar", "aplicar"]);
const bons = contar(() => ["1d6", "2d6+3", "1d8 - 1"].every((x) => EF.validarExpressao(x).ok));
t.ok("expressões válidas passam sem sortear", bons && sorteios === 0);
t.ok("inválidas são recusadas com mensagem", ["", "1d", "abc", "5", "@FOR", "2#1d6", "1d6>3", "constructor"].every((x) => { const v = EF.validarExpressao(x); return !v.ok && !!v.mensagem; }));
const ruim = EF.normalizarModificador({ alvo: "dano", tipo: "rolagem", expressao: "1d" });
t.ok("gravada inválida, fica como foi escrita e não soma nada", ruim.expressao === "1d" && EF.bonusEm({ efeitos: [efeito([ruim])] }, {}, ["dano"]).rolagens.length === 0);
t.iguais("um bônus antigo continua igual", EF.normalizarModificador({ alvo: "dano", tipo: "bonus", valor: 2 }), { alvo: "dano", tipo: "bonus", valor: 2 });

t.grupo("Uma vez, ao aplicar");
const oDef = ordem();
const base = R.defesa(oDef, null).total;
const inst = contar(() => efeito([{ alvo: "defesa", tipo: "rolagem", expressao: "1d4", frequencia: "aplicar" }]));
t.ok("montar a aplicação não sorteia", sorteios === 0 && !inst.modificadores[0].resultado);
contar(() => EF.aplicar(oDef.condicoes, inst));
const fixo = oDef.condicoes.efeitos[0].modificadores[0].resultado;
t.ok("confirmar sorteia uma vez e guarda expressão, total e id", sorteios === 1 && fixo.total >= 1 && fixo.expressao === "1d4" && !!fixo.rolagem);
contar(() => { for (let i = 0; i < 5; i++) R.calcular(oDef, null); });
t.ok("entra na Defesa, e recalcular não sorteia", R.defesa(oDef, null).total === base + fixo.total && sorteios === 0);
const reaberta = R.normalizar(copia(oDef));
t.iguais("reabrir a ficha mantém o resultado", reaberta.condicoes.efeitos[0].modificadores[0].resultado, fixo);
contar(() => EF.editar(oDef.condicoes, inst.id, { nome: "Outro nome", duracao: { tipo: "ateRemover" }, modificadores: copia(oDef.condicoes.efeitos[0].modificadores) }));
t.ok("editar nome e duração não refaz o sorteio", sorteios === 0 && oDef.condicoes.efeitos[0].modificadores[0].resultado.rolagem === fixo.rolagem);
contar(() => EF.aplicar(oDef.condicoes, inst));
t.ok("a mesma aplicação de novo não duplica nem sorteia", oDef.condicoes.efeitos.length === 1 && sorteios === 0);
contar(() => EF.editar(oDef.condicoes, inst.id, { modificadores: [Object.assign(copia(oDef.condicoes.efeitos[0].modificadores[0]), { expressao: "1d6" })] }));
t.ok("mudar a expressão sorteia de novo, uma vez", sorteios === 1 && oDef.condicoes.efeitos[0].modificadores[0].resultado.expressao === "1d6");
EF.encerrar(oDef.condicoes, inst.id);
t.ok("encerrar devolve a Defesa", R.defesa(oDef, null).total === base);

t.grupo("A cada uso");
const oUso = ordem();
EF.aplicar(oUso.condicoes, efeito([{ alvo: "pericias", tipo: "rolagem", operacao: "subtrai", expressao: "1d6" }, { alvo: "testes", tipo: "dados", valor: -1 }]));
const conta = contar(() => R.bonusDePericia(oUso, "luta", null));
t.ok("a conta da perícia não sorteia e anuncia a rolagem", sorteios === 0 && R.textoDasRolagens(conta) === "−1d6");
const r1 = contar(() => R.rolarConta(conta));
t.ok("rolar sorteia uma vez e subtrai", sorteios === 1 && r1.total < conta.total && r1.total === r1.parcelas.reduce((s, p) => s + p.valor, 0));
t.ok("  a conta devolvida não sorteia de novo; a original não muda", contar(() => R.rolarConta(r1)) === r1 && sorteios === 0 && R.rolagensDaConta(conta).length === 1);
t.ok("“−1 dado” continua mexendo nos dados, não no total", R.dadosDoTeste(oUso, "luta").expressao === "1d20");
t.ok("no valor da perícia (Bloqueio) não entra", R.textoDasRolagens(R.bonusDePericia(oUso, "luta", null, false)) === "");
const oAtr = ordem();
EF.aplicar(oAtr.condicoes, efeito([{ alvo: "testes", tipo: "rolagem", expressao: "1d4" }, { alvo: "pericias", tipo: "bonus", valor: 9 }]));
t.ok("teste de atributo puro recebe o que vale em todos os testes", R.textoDasRolagens(R.bonusDeAtributo(oAtr, "for")) === "+1d4" && R.bonusDeAtributo(oAtr, "for").total === 0);

t.grupo("Acúmulo: escolhe antes de sortear");
const doRitual = (nome, e) => efeito([{ alvo: "dano", tipo: "rolagem", expressao: e }], { nome, origem: { tipo: "ritual", nome } });
const oAc = ordem();
EF.aplicar(oAc.condicoes, doRitual("Fraco", "1d4"));
EF.aplicar(oAc.condicoes, doRitual("Forte", "2d6"));
EF.aplicar(oAc.condicoes, efeito([{ alvo: "dano", tipo: "bonus", valor: 3 }], { nome: "Habilidade X", origem: { tipo: "habilidade", nome: "X" } }));
const eAc = R.armaEfetiva(oAc, { itens: [] }, arma("k", "simples", "corpoACorpo"));
contar(() => R.rolarConta(eAc.extra));
t.ok("dois rituais: só o maior é rolado; outra fonte soma", sorteios === 2 && R.textoDasRolagens(eAc.extra) === "+2d6" && eAc.extra.total === 5 && eAc.extra.parcelas.some((p) => /1d4, não acumula/.test(p.rotulo)), JSON.stringify(eAc.extra.parcelas));

t.grupo("Ninja Urbano");
const ninja = ordem();
E.registrar(ninja, E.vagas(ninja).filter((v) => v.tipo === "poderClasse")[0], { valor: "ninjaUrbano" });
const ver = (o, p, tp) => { const a = arma("a", p, tp); const ef = R.armaEfetiva(o, { itens: [a] }, a); return [ef.proficiencia.proficiente, ef.extra.parcelas.filter((x) => x.rotulo === "Ninja Urbano").map((x) => x.valor).join()]; };
t.iguais("tática corpo a corpo e de disparo: proficiência e +2", [ver(ninja, "tatica", "corpoACorpo"), ver(ninja, "tatica", "disparo")], [[true, "2"], [true, "2"]]);
t.iguais("tática de fogo, de arremesso e pesada: nada", [ver(ninja, "tatica", "fogo"), ver(ninja, "tatica", "arremesso"), ver(ninja, "pesada", "corpoACorpo")], [[false, ""], [false, ""], [false, ""]]);
t.iguais("simples: proficiente pela classe, sem +2", ver(ninja, "simples", "corpoACorpo"), [true, ""]);
E.gravarExtra ? E.gravarExtra(ninja, { tipo: "poder", chave: "ninjaUrbano" }) : (ninja.extras = [{ ref: "xteste", tipo: "poder", chave: "ninjaUrbano", opcoes: {} }]);
t.iguais("adquirido duas vezes, +2 uma vez só", ver(R.normalizar(copia(ninja)), "tatica", "corpoACorpo"), [true, "2"]);
const extra = ordem({ extras: [{ ref: "xteste", tipo: "poder", chave: "ninjaUrbano", opcoes: {} }] });
t.iguais("por aquisição extra, os dois benefícios", ver(extra, "tatica", "disparo"), [true, "2"]);
t.iguais("sem o poder, nada", ver(ordem(), "tatica", "corpoACorpo"), [false, ""]);

t.grupo("Golpe de Sorte: o crítico de todos os ataques");
{
  const agente = (extra) => ordem(Object.assign({ classe: "combatente", nex: 99, afinidade: { elemento: "energia", nomeOutro: "", adiada: false } }, extra || {}));
  const transcender = (o, etapa, chave) => E.registrar(o, E.vagas(o).find((v) => v.id === etapa || v.etapa === etapa || (v.etapaId || "") === etapa), { valor: "transcender", opcoes: { poder: { valor: chave, opcoes: {} } } });
  const crit = (o, mais) => { const a = Object.assign(arma("g", "simples", "corpoACorpo"), mais || {}); const e = R.armaEfetiva(o, { itens: [a] }, a); return [e.margem, e.multiplicador]; };
  const o = agente();
  transcender(o, "d3.poderClasse", "afortunado");
  t.iguais("sem o poder, o da arma", [crit(o), crit(o, { critico: 19, multiplicador: 3 })], [[20, 2], [19, 3]]);
  transcender(o, "d6.poderClasse", "golpeDeSorte");
  t.iguais("com o poder, +1 na margem e o multiplicador igual", [crit(o), crit(o, { critico: 19, multiplicador: 3 })], [[19, 2], [18, 3]]);
  const tiro = arma("t", "simples", "fogo");
  t.iguais("vale também à distância", R.armaEfetiva(o, { itens: [tiro] }, tiro).margem, 19);
  t.iguais("arma sem crítico continua sem", crit(o, { critico: 0 }), [0, 2]);
  const pred = arma("p", "simples", "corpoACorpo"); pred.critico = 19; pred.ordem.modificacoes = [{ id: "x", nome: "Predadora", natureza: "maldicao", calculo: { margemDobra: true } }];
  t.iguais("soma depois de dobrar: 19 vira 17, e 16 com o poder", R.armaEfetiva(o, { itens: [pred] }, pred).margem, 16);
  const antes = copia(R.armaEfetiva(o, { itens: [tiro] }, tiro));
  o.opcionais.afinidadeSegundaEscolha = true;
  transcender(o, "d12.poderClasse", "golpeDeSorte");
  t.iguais("com a afinidade, +1 na margem e +1 no multiplicador", [crit(o), crit(o, { critico: 19, multiplicador: 3 })], [[19, 3], [18, 4]]);
  const dep = R.armaEfetiva(o, { itens: [tiro] }, tiro);
  t.iguais("ataque e dano não mudam", [dep.ataque.total, dep.extra.total, dep.dano, dep.dado], [antes.ataque.total, antes.extra.total, antes.dano, antes.dado]);
  t.iguais("a origem de cada parcela é dita", [dep.criticoDosPoderes.margem.length, dep.criticoDosPoderes.multiplicador.length, /Golpe de Sorte/.test(dep.criticoDosPoderes.margem[0].fonte)], [1, 1, true]);
  t.iguais("reabrir a ficha mantém a conta", crit(R.normalizar(copia(o))), [19, 3]);
  const sem = agente({ extras: [{ ref: "xa", tipo: "poder", chave: "golpeDeSorte", opcoes: {} }] });
  delete o.opcionais.afinidadeSegundaEscolha;
  t.iguais("  com a afinidade automática, a segunda escolha não soma de novo", crit(o), [19, 3]);
  t.iguais("sem cumprir Energia 1, o poder não entra na conta", crit(sem), [20, 2]);
  const avulso = agente({ extras: [{ ref: "xe", tipo: "poder", chave: "afortunado", opcoes: {} }, { ref: "xa", tipo: "poder", chave: "golpeDeSorte", opcoes: {} }, { ref: "xb", tipo: "poder", chave: "golpeDeSorte", opcoes: {} }] });
  t.iguais("recebido da biblioteca vale; o segundo é o da afinidade", crit(avulso), [19, 3]);
  t.iguais("a etiqueta é “entra na conta”", G.RAMAOrdemPoderes.poder("golpeDeSorte").automacao, "calculo");
}

t.grupo("Afinidade automática (padrão) e pela segunda escolha (regra opcional)");
{
  const OP = G.RAMAOrdemOpcionais;
  const novo = (el, extra) => ordem(Object.assign({ classe: "combatente", nex: 99, afinidade: { elemento: el, nomeOutro: "", adiada: false } }, extra || {}));
  const vaga = (o, id) => E.vagas(o).find((v) => v.id === id);
  const poe = (o, id, chave, op) => E.registrar(o, vaga(o, id), { valor: "transcender", opcoes: { poder: { valor: chave, opcoes: op || {} } } });
  const tem = (o, chave) => E.estado(o, null).adquiridos.filter((a) => a.chave === chave).map((a) => !!a.comAfinidade);
  const crit = (o) => { const a = arma("g", "simples", "corpoACorpo"); const e = R.armaEfetiva(o, { itens: [a] }, a); return [e.margem, e.multiplicador]; };
  t.ok("a regra existe, do livro básico (p. 114), e começa desligada", OP.regra("afinidadeSegundaEscolha").pagina === 114 && !OP.ligada(R.fichaVazia(), "afinidadeSegundaEscolha"));

  const o = novo("energia");
  poe(o, "d3.poderClasse", "afortunado"); poe(o, "d6.poderClasse", "golpeDeSorte"); poe(o, "d9.poderClasse", "encararAMorte");
  t.iguais("só a conexão (antes de transcender em NEX 50%+): sem a versão com afinidade", [tem(o, "golpeDeSorte"), crit(o)], [[false], [19, 2]]);
  poe(o, "d12.poderClasse", "campoProtetor");
  t.iguais("desenvolvida, os que já tinha e o novo vão para a afinidade", ["golpeDeSorte", "afortunado", "campoProtetor"].map((k) => tem(o, k)), [[true], [true], [true]]);
  t.iguais("  outro elemento não", tem(o, "encararAMorte"), [false]);
  t.iguais("  e a conta segue, uma vez, com uma escolha só", crit(o), [19, 3]);
  poe(o, "d15.poderClasse", "manipularEntropia");
  t.iguais("  um poder escolhido depois já vem com a afinidade", [tem(o, "manipularEntropia"), crit(o)], [[true], [19, 3]]);
  t.iguais("  reabrir mantém", crit(R.normalizar(copia(o))), [19, 3]);
  const antes = E.estadoAntes ? E.estadoAntes(o, "d12.poderClasse", null) : null;
  t.ok("  o retrato de antes da etapa não vaza", !antes || antes.adquiridos.every((a) => !a.comAfinidade));
  const cand = (x, id, k) => E.candidatosParanormais(x, id, null).find((c) => c.entrada.chave === k);
  t.ok("a lista não oferece o mesmo poder outra vez, e diz por quê", !cand(o, "d18.poderClasse", "golpeDeSorte").disponivel && /afinidade/.test(cand(o, "d18.poderClasse", "golpeDeSorte").motivos.join(" ")) && !cand(o, "d18.poderClasse", "golpeDeSorte").segundaComAfinidade);
  t.ok("  e marca os que virão com a afinidade", cand(o, "d18.poderClasse", "causalidadeFortuita").jaComAfinidade && !cand(o, "d18.poderClasse", "escaparDaMorte").jaComAfinidade);

  OP.definir(o, "afinidadeSegundaEscolha", true);
  t.iguais("ligar a regra tira a afinidade dos escolhidos uma vez", [tem(o, "golpeDeSorte"), crit(o)], [[false], [19, 2]]);
  t.ok("  e a lista volta a oferecer a segunda escolha", cand(o, "d18.poderClasse", "golpeDeSorte").disponivel && cand(o, "d18.poderClasse", "golpeDeSorte").segundaComAfinidade);
  poe(o, "d18.poderClasse", "golpeDeSorte");
  t.iguais("  que dá o benefício, só do poder repetido", [crit(o), tem(o, "afortunado")], [[19, 3], [false]]);
  OP.definir(o, "afinidadeSegundaEscolha", false);
  const reg = o.escolhas.find((r) => r.etapa === "d18.poderClasse"), av = E.estado(o, null).avaliacoes[reg.id];
  t.ok("desligar de novo: nada some, nada soma duas vezes, e a tela avisa", av.valido && av.avisos.length === 1 && crit(o).join() === "19,3" && E.estado(o, null).pendencias.every((p) => p.id !== "d18.poderClasse"));

  /* Ficha antiga em que a segunda escolha foi a que desenvolveu a afinidade. */
  const velha = novo("sangue");
  const furt = () => R.bonusDePericia(velha, "furtividade", null).total, zero = furt();
  poe(velha, "d3.poderClasse", "espreitarDaBesta"); poe(velha, "d12.poderClasse", "espreitarDaBesta");
  t.iguais("ficha antiga com a segunda escolha: o mesmo total", furt() - zero, 10);
  const pe = novo("morte"), pe0 = R.calcular(novo("morte"), null).pe.total;
  poe(pe, "d3.poderClasse", "potencialAprimorado"); const pe1 = R.calcular(pe, null).pe.total; poe(pe, "d12.poderClasse", "encararAMorte");
  t.iguais("Potencial Aprimorado passa a +2 por NEX", R.calcular(pe, null).pe.total - pe0, 2 * (pe1 - pe0));
  const res = novo("morte");
  poe(res, "d3.poderClasse", "resistirAElemento", { elemento: "morte" }); poe(res, "d6.poderClasse", "resistirAElemento", { elemento: "sangue" }); poe(res, "d12.poderClasse", "encararAMorte");
  t.iguais("Resistir a Elemento: só o do elemento da afinidade sobe", tem(res, "resistirAElemento"), [true, false]);
  const outro = novo("outro"); outro.afinidade.nomeOutro = "Vazio";
  poe(outro, "d3.poderClasse", "afortunado"); poe(outro, "d12.poderClasse", "encararAMorte");
  t.ok("elemento Homebrew: nenhum poder é levado", E.estado(outro, null).adquiridos.every((a) => !a.comAfinidade));
  const desl = novo("energia");
  poe(desl, "d3.poderClasse", "afortunado"); poe(desl, "d6.poderClasse", "golpeDeSorte"); poe(desl, "d12.poderClasse", "campoProtetor");
  const id = E.estado(desl, null).adquiridos.find((a) => a.chave === "golpeDeSorte").id;
  desl.personalizacoes = [{ aquisicao: id, efeitos: "desativados" }];
  t.iguais("com os efeitos do poder desativados, a afinidade dele também não conta", crit(desl), [20, 2]);

  /* Os efeitos desligados na SEGUNDA escolha não voltam pela primeira. */
  const seg = novo("energia"); OP.definir(seg, "afinidadeSegundaEscolha", true);
  poe(seg, "d3.poderClasse", "afortunado"); poe(seg, "d6.poderClasse", "golpeDeSorte"); poe(seg, "d12.poderClasse", "golpeDeSorte");
  const comAs2 = crit(seg), idSeg = E.estado(seg, null).adquiridos.find((a) => a.chave === "golpeDeSorte" && a.afinidade).id;
  seg.personalizacoes = [{ aquisicao: idSeg, efeitos: "desativados" }];
  const totaisSeg = [comAs2, crit(seg)]; [false, true, false].forEach((v) => { OP.definir(seg, "afinidadeSegundaEscolha", v); totaisSeg.push(crit(seg)); });
  t.iguais("segunda escolha com os efeitos desativados: alternar a regra não os religa", totaisSeg, [[19, 3], [19, 2], [19, 2], [19, 2], [19, 2]]);
  seg.personalizacoes = [];
  t.iguais("  ligados de novo, a afinidade volta", crit(seg), [19, 3]);

  /* Os poderes de uso leem a mesma marca. */
  const ac = novo("energia"); poe(ac, "d3.poderClasse", "acidoCorrosivo"); poe(ac, "d12.poderClasse", "afortunado");
  if (G.RAMAOrdemArquivo5) t.ok("os poderes de uso leem a mesma marca (Ácido Corrosivo)", G.RAMAOrdemArquivo5.comAfinidade(ac, "acidoCorrosivo"));

  /* Expansão de Conhecimento: a afinidade abre uma escolha. */
  const ex = novo("conhecimento", { atributos: { agi: 3, for: 3, int: 3, pre: 3, vig: 3 } });
  const pend = () => E.estado(ex, null).pendencias.map((p) => p.id).filter((x) => /^af\./.test(x));
  poe(ex, "d3.poderClasse", "sensitivo"); poe(ex, "d6.poderClasse", "expansaoDeConhecimento", { poder: { valor: "balisticaAvancada", opcoes: {} } });
  t.iguais("Expansão de Conhecimento: antes da afinidade, nada a escolher", pend(), []);
  poe(ex, "d12.poderClasse", "precognicao");
  t.iguais("  com ela, abre a escolha do segundo poder", pend(), ["af.expansaoDeConhecimento"]);
  const livre = E.candidatosOutraClasse(ex, "af.expansaoDeConhecimento", null).filter((c) => c.disponivel && !c.entrada.opcoes.length)[0];
  E.registrar(ex, vaga(ex, "af.expansaoDeConhecimento"), { valor: "", opcoes: { poder: { valor: livre.entrada.chave, opcoes: {} } } });
  t.ok("  escolhido, o poder entra na ficha e a pendência some", pend().length === 0 && E.estado(ex, null).adquiridos.some((a) => a.chave === livre.entrada.chave && a.valido), livre.entrada.nome);
  const exN = R.normalizar(copia(ex));
  t.ok("  e continua ao reabrir", E.estado(exN, null).adquiridos.some((a) => a.chave === livre.entrada.chave && a.valido));
  OP.definir(ex, "afinidadeSegundaEscolha", true);
  t.ok("  com a regra ligada fica guardada, sem valer", ex.escolhas.some((r) => r.etapa === "af.expansaoDeConhecimento") && !E.estado(ex, null).adquiridos.some((a) => a.chave === livre.entrada.chave) && E.estado(ex, null).fora.length === 1);
  OP.definir(ex, "afinidadeSegundaEscolha", false);
  t.ok("  desligada de novo, a mesma escolha volta a valer, uma vez", E.estado(ex, null).adquiridos.filter((a) => a.chave === livre.entrada.chave && a.valido).length === 1 && !E.estado(ex, null).fora.length && pend().length === 0);

  /* A Faca do catálogo, passo a passo. */
  const fc = novo("energia"), faca = () => { const a = Object.assign(arma("f", "simples", "corpoACorpo"), { critico: 19, multiplicador: 2 }); const e = R.armaEfetiva(fc, { itens: [a] }, a); return e.margem + "/x" + e.multiplicador; };
  const passos = [faca()]; poe(fc, "d3.poderClasse", "afortunado"); poe(fc, "d6.poderClasse", "golpeDeSorte"); passos.push(faca()); poe(fc, "d12.poderClasse", "campoProtetor"); passos.push(faca());
  t.iguais("Faca: 19/x2, 18/x2 com o poder, 18/x3 com a afinidade", passos, ["19/x2", "18/x2", "18/x3"]);
}

t.grupo("Amaldiçoar Arma");
const ID = "op.ritual.amaldicoar-arma";
t.iguais("1d6, 2d6 e 4d6, do elemento escolhido", ["Normal", "Discente", "Verdadeiro"].map((v) => { const m = EF.modificadoresDoRitual(ID, v, "Morte")[0]; return m.expressao + " " + m.tipoDano; }), ["1d6 Morte", "2d6 Morte", "4d6 Morte"]);
const amaldicoar = (versao, vinculo) => EF.criarInstancia({ modelo: "ritual:" + ID, nome: "Amaldiçoar Arma", versao, origem: { tipo: "ritual", nome: "Amaldiçoar Arma" }, modificadores: EF.modificadoresDoRitual(ID, versao, "Sangue"), vinculo });
const esp = arma("esp", "tatica", "corpoACorpo"), faca = arma("faca", "simples", "corpoACorpo");
const inv = { itens: [esp, faca] };
const oEx = copia(ninja); const o2 = R.normalizar(oEx);
const aplicada = amaldicoar("Normal", { tipo: "arma", item: "esp", nome: "Arma esp" });
t.ok("escolher o elemento não conta como ajuste", aplicada.personalizado === false);
EF.aplicar(o2.condicoes, aplicada);
const efEsp = R.armaEfetiva(o2, inv, esp), efFaca = R.armaEfetiva(o2, inv, faca);
t.ok("exemplo do pedido: 1d8 + 2 de atributo + 2 de Ninja Urbano + 1d6", efEsp.dano === "1d8" && efEsp.extra.total === 4 && R.textoDasRolagens(efEsp.extra) === "+1d6");
t.ok("outra arma não recebe", R.textoDasRolagens(efFaca.extra) === "");
const rolado = contar(() => R.rolarConta(efEsp.extra));
t.ok("o dano do elemento vem como parcela própria", rolado.parcelas.some((p) => p.tipoDano === "Sangue" && p.valor >= 1 && /Sangue/.test(p.rotulo)));
t.ok("crítico ×2: só os dados da arma multiplicam", D.dano({ nome: "x", dano: efEsp.dano, critico: true, multiplicador: efEsp.multiplicador }).rolagens.length === 2 && contar(() => R.rolarConta(efEsp.extra)) && sorteios === 1);
const av = EF.avaliarAplicacao(o2.condicoes, amaldicoar("Discente", { tipo: "arma", item: "esp", nome: "" }));
t.ok("outra versão na mesma arma pede para substituir; em outra arma não conflita", av.conflito.substitui === true && !EF.avaliarAplicacao(o2.condicoes, amaldicoar("Discente", { tipo: "arma", item: "faca", nome: "" })).conflito);
EF.aplicar(o2.condicoes, amaldicoar("Discente", { tipo: "arma", item: "esp", nome: "Arma esp" }), "substituir");
t.ok("substituir deixa só a nova, sem somar", R.textoDasRolagens(R.armaEfetiva(o2, inv, esp).extra) === "+2d6");
const antesDaArma = JSON.stringify(esp);
EF.novaCena(o2.condicoes);
t.ok("no fim da cena o efeito sai e a arma não mudou", R.textoDasRolagens(R.armaEfetiva(o2, inv, esp).extra) === "" && JSON.stringify(esp) === antesDaArma);
const oSem = ordem();
EF.aplicar(oSem.condicoes, amaldicoar("Normal"));
t.ok("sem a arma escolhida, não vira bônus de todas", inv.itens.every((a) => R.textoDasRolagens(R.armaEfetiva(oSem, inv, a).extra) === ""));

t.grupo("Munição");
const arco = arma("arco", "tatica", "disparo", { municao: "Flechas" });
const flechas = { id: "fl", nome: "Flechas", tipo: "item", ordem: { grupo: "municao", quantidade: 1 } };
const balas = { id: "ba", nome: "Balas curtas", tipo: "item", ordem: { grupo: "municao", quantidade: 1 } };
const invM = { itens: [arco, flechas, balas, faca] };
t.iguais("o alvo pode ser qualquer arma ou pacote de munição", R.alvosDeVinculo(invM).map((x) => x.id + ":" + x.tipo), ["arco:arma", "fl:municao", "ba:municao", "faca:arma"]);
const invSem = { itens: [arco] };
const oArco = ordem();
EF.aplicar(oArco.condicoes, amaldicoar("Normal", { tipo: "arma", item: "arco", nome: "Arco" }));
t.iguais("mesa que não conta munição: o efeito direto na arma à distância soma, sem perguntar", [R.textoDasRolagens(R.armaEfetiva(oArco, invSem, arco).extra), R.municoesVinculadas(oArco, invSem, arco).length], ["+1d6", 0]);
t.iguais("arma escrita à mão, sem tipo, também aparece", R.alvosDeVinculo({ itens: [{ id: "x", tipo: "arma", nome: "Cano", ordem: {} }] }).map((x) => x.id), ["x"]);
const oM = ordem();
EF.aplicar(oM.condicoes, amaldicoar("Normal", { tipo: "municao", item: "fl", nome: "Flechas" }));
t.iguais("munição abstrata: a ficha pergunta, não presume", R.municoesVinculadas(oM, invM, arco).map((x) => x.id + x.certa), ["flfalse"]);
t.ok("  sem confirmar não soma; confirmado soma", R.textoDasRolagens(R.armaEfetiva(oM, invM, arco).extra) === "" && R.textoDasRolagens(R.armaEfetiva(oM, invM, arco, null, { municoes: ["fl"] }).extra) === "+1d6");
t.iguais("arma de outra munição nem pergunta", R.municoesVinculadas(oM, invM, arma("pistola", "simples", "fogo", { municao: "Balas curtas" })), []);
const oC = R.normalizar(Object.assign(copia(oM), { opcionais: Object.assign({}, oM.opcionais, { contagemMunicao: true }) }));
const arcoLigado = copia(arco); arcoLigado.ordem.contagem = { municao: "fl" };
t.iguais("com contagem e um pacote associado, aplica sozinho", R.municoesVinculadas(oC, { itens: [arcoLigado, flechas] }, arcoLigado).map((x) => x.certa), [true]);

t.grupo("Amaldiçoar Arma: elemento Fixo ou Dinâmico");
const RT = G.RAMAOrdemRituais, OP = G.RAMAOrdemOpcionais;
const catR = await RT.carregar();
const entrada = catR.porId[ID];
const oF = ordem();
const dinamico = (o, sim) => OP.definir(o, "amaldicoarDinamico", sim);
t.ok("Fixo é o padrão, na categoria Rituais e paranormal", RT.modoDoElemento(entrada, oF) === "fixo" && OP.categoriaDe("amaldicoarDinamico").nome === "Rituais e paranormal" && OP.regra("amaldicoarDinamico").alternativas.map((a) => a.nome).join() === "Fixo,Dinâmico");
t.ok("Fixo: adicionar sem escolher é recusado", !RT.paraFicha(entrada, {}).ok);
const ritSangue = F.criarRitual(RT.paraFicha(entrada, { escolha: "sangue" }).dados);
const semEl = F.normalizarRitual(copia(F.criarRitual(RT.paraFicha(entrada, { semEscolha: true }).dados)));
t.ok("Dinâmico: entra sem elemento, nunca com o primeiro da lista", !RT.elementoFixo(semEl) && !semEl.elemento && !/Elemento do ritual/.test(semEl.descricao) && semEl.origemCatalogoId === ID);
t.ok("  e volta ao Fixo pedindo a escolha", RT.naVisao(semEl, oF).elemento === "Elemento a escolher");
const guardadoAntes = JSON.stringify(ritSangue);
dinamico(oF, true);
const vista = RT.naVisao(ritSangue, oF);
t.ok("a ficha mostra “Elemento escolhido ao usar”, com a adaptação e a regra publicada", vista.elemento === "Elemento escolhido ao usar" && !vista.ordem.elemento && /adaptação/.test(vista.descricao) && /p\. 124/.test(vista.descricao) && !/Elemento do ritual: Sangue/.test(vista.descricao));
const grupos = G.RAMAOrganizar ? G.RAMAOrganizar.agruparRituais([ritSangue, semEl], ["elemento"], (r) => RT.naVisao(r, oF)) : null;
t.ok("  agrupados juntos, uma vez só", !grupos || (grupos.length === 1 && grupos[0].rotulo === "Elemento escolhido ao usar" && grupos[0].itens[0] === ritSangue));
const uso = RT.comElemento(ritSangue, "morte");
t.ok("cada conjuração tem um elemento só, numa cópia", uso.id === ritSangue.id && RT.elementoFixo(uso) === "morte" && !uso.ordem.todosOsElementos && /Elemento do ritual: Morte\./.test(uso.descricao) && JSON.stringify(ritSangue) === guardadoAntes);
dinamico(oF, false);
t.ok("de volta ao Fixo, o elemento aprendido continua", RT.naVisao(ritSangue, oF) === ritSangue && RT.elementoFixo(ritSangue) === "sangue");
const pend = copia(semEl);
t.ok("a escolha no Fixo fica no ritual; elemento fora dos quatro, não", !RT.fixarElemento(pend, "medo") && RT.fixarElemento(pend, "energia") && RT.elementoFixo(F.normalizarRitual(pend)) === "energia" && RT.naVisao(pend, oF) === pend);
t.ok("nome igual não basta: só o vínculo com o catálogo", RT.modoDoElemento({ nome: "Amaldiçoar Arma" }, oF) === "" && RT.modoDoElemento({ nome: "x", simboloCatalogoId: ID }, oF) === "");
t.ok("o catálogo segue com a regra publicada", RT.requisitos(entrada).some((x) => /ao aprender o ritual e não muda/.test(x)) && entrada.pagina === 124);

const com = (versao, el, item) => EF.criarInstancia({ modelo: "ritual:" + ID, nome: "Amaldiçoar Arma", versao, origem: { tipo: "ritual", nome: "Amaldiçoar Arma" }, modificadores: EF.modificadoresDoRitual(ID, versao, el), vinculo: { tipo: "arma", item, nome: "" } });
const tipoNa = (o, a) => { const e = R.armaEfetiva(o, inv, a).extra; return R.textoDasRolagens(e) + " " + R.rolarConta(e).parcelas.filter((p) => p.tipoDano).map((p) => p.tipoDano).join(); };
const oD = ordem();
EF.aplicar(oD.condicoes, com("Normal", "Morte", "esp"));
EF.aplicar(oD.condicoes, com("Normal", "Energia", "faca"));
t.iguais("Morte numa arma e Energia noutra, cada uma com o seu", [tipoNa(oD, esp), tipoNa(oD, faca)], ["+1d6 Morte", "+1d6 Energia"]);
const outra = EF.avaliarAplicacao(oD.condicoes, com("Normal", "Sangue", "esp"));
t.ok("na mesma arma, outro elemento é outra conjuração", outra.conflito.outroElemento === true);
EF.aplicar(oD.condicoes, com("Normal", "Sangue", "esp"), "nova");
t.iguais("  a anterior continua, não soma, e vale a última", [oD.condicoes.efeitos.filter((x) => EF.ativa(x)).length, tipoNa(oD, esp)], [3, "+1d6 Sangue"]);
t.ok("  repetir o elemento conflita com a dele, não com a outra", EF.avaliarAplicacao(oD.condicoes, com("Normal", "Sangue", "esp")).conflito.existente.modificadores[0].tipoDano === "Sangue" && !EF.avaliarAplicacao(oD.condicoes, com("Normal", "Morte", "esp")).conflito.outroElemento);

const fichaD = F.normalizarFicha({ nome: "Teste", tipoFicha: "ordem", ordem: Object.assign(copia(oD), { opcionais: { amaldicoarDinamico: true } }), inventario: { itens: [copia(esp)] }, rituais: { itens: [copia(ritSangue), copia(semEl)] } });
const idaEVolta = V.importado(JSON.parse(JSON.stringify(V.exportar("personagem", fichaD)))).dados;
t.iguais("exportar e importar guarda o modo e o elemento aprendido", [idaEVolta.ordem.opcionais.amaldicoarDinamico, idaEVolta.rituais.itens.map((r) => RT.elementoFixo(r))], [true, ["sangue", ""]]);

t.grupo("Exportar e importar");
const ficha = F.normalizarFicha({ nome: "Teste", tipoFicha: "ordem", ordem: copia(oEx), inventario: { itens: [copia(esp), copia(faca)] } });
ficha.ordem.condicoes = copia(oDef.condicoes); ficha.ordem.condicoes.efeitos.forEach((x) => { x.encerrado = null; });
EF.aplicar(ficha.ordem.condicoes, amaldicoar("Verdadeiro", { tipo: "arma", item: ficha.inventario.itens[0].id, nome: "Arma esp" }));
const fixada = copia(ficha.ordem.condicoes.efeitos[0].modificadores[0]);
const pacote = JSON.parse(JSON.stringify(V.exportar("personagem", ficha)));
const volta = contar(() => V.importado(pacote));
const fv = volta.dados;
const efs = fv.ordem.condicoes.efeitos;
t.ok("sem sorteio, com expressão, frequência e resultado", sorteios === 0 && JSON.stringify(efs[0].modificadores[0]) === JSON.stringify(fixada), JSON.stringify(efs[0].modificadores[0]));
t.ok("o vínculo aponta para a arma importada", efs[1].vinculo.item === fv.inventario.itens[0].id && R.textoDasRolagens(R.armaEfetiva(fv.ordem, fv.inventario, fv.inventario.itens[0]).extra) === "+4d6", JSON.stringify(efs[1].vinculo) + " " + fv.inventario.itens[0].id);

t.grupo("Servidor (Ordem.gs)");
const gs = await ler("backend/Ordem.gs");
const trecho = gs.slice(gs.indexOf("var ALVOS_DE_EFEITO"), gs.indexOf("function efeitoRecebido"));
const srv = new Function(trecho + "\nreturn { modificadorRecebido: modificadorRecebido, vinculoRecebido: vinculoRecebido };")();
t.ok("recebe a rolagem igual à do site", [fixada, EF.modificadoresDoRitual(ID, "Normal", "Energia")[0], { alvo: "testes", tipo: "rolagem", operacao: "subtrai", expressao: "1d8", frequencia: "uso" }]
  .every((m) => JSON.stringify(srv.modificadorRecebido(m)) === JSON.stringify(EF.normalizarModificador(m))), JSON.stringify(srv.modificadorRecebido(fixada)));
t.ok("recusa caracteres estranhos e deslocamento", !srv.modificadorRecebido({ alvo: "dano", tipo: "rolagem", expressao: "<b>1d6" }) && !srv.modificadorRecebido({ alvo: "deslocamento", tipo: "rolagem", expressao: "1d6" }));

t.grupo("Biblioteca de armas");
const catalogo = await IT.carregar();
const por = (f) => IT.filtrar(catalogo, Object.assign({ aba: "armas" }, f));
t.ok("Leves pela empunhadura, em mais de um grupo", por({ classificacao: "leve" }).every((e) => e.arma.empunhadura === "leve") && new Set(por({ classificacao: "leve" }).map((e) => e.arma.proficiencia)).size > 1);
t.ok("Simples, Táticas e Pesadas pela proficiência", ["simples", "tatica", "pesada"].every((k) => por({ classificacao: k }).length && por({ classificacao: k }).every((e) => e.arma.proficiencia === k)));
t.ok("uma arma leve e simples está nos dois", por({ classificacao: "leve" }).some((e) => por({ classificacao: "simples" }).indexOf(e) >= 0));
t.ok("combina com Tipo, e a contagem da aba acompanha", por({ classificacao: "tatica", tipo: "fogo" }).every((e) => e.arma.tipo === "fogo") && IT.contagemPorAba(catalogo, { classificacao: "tatica" }).armas === por({ classificacao: "tatica" }).length);
t.ok("não esconde as outras abas", IT.contagemPorAba(catalogo, { classificacao: "tatica" }).geral === IT.contagemPorAba(catalogo, {}).geral);
const sec = IT.secoes("armas", por({}))[0];
t.ok("lista única em ordem alfabética, sem cabeçalho", sec.semTitulo && sec.entradas.every((e, i, l) => !i || l[i - 1].nome.localeCompare(e.nome, "pt-BR") <= 0) && new Set(sec.entradas.map((e) => e.arma && e.arma.proficiencia)).size >= 3);

console.log(`\n${passaram} passaram, ${falharam} falharam`);
Deno.exit(falharam ? 1 : 0);
