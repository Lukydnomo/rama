/* =====================================================================
   R.A.M.A. — testes: regras da mesa sobre valores calculados (Ordem I)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-mesa-regras.js

   Multiplicar sobre o total efetivo (20 + 5 = 25, × 2 = 50), herdar,
   complementar e substituir a regra da campanha, fórmulas com @{…} e
   dependências (Defesa própria repercutindo na Esquiva), ciclos e
   referências inválidas como erro sem aplicar, os ajustes antigos e os
   do CRIS iguais, o saldo de PE intocado, recalcular sem reaplicar, os
   parâmetros do crítico, a exportação levando a conta, e a cópia do
   módulo no backend idêntica.
   ===================================================================== */

globalThis.window = globalThis;
globalThis.document = { currentScript: null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) };
globalThis.navigator = globalThis.navigator || { onLine: true };
globalThis.location = globalThis.location || { search: "" };
const ARQ = ["js/config.js", "js/util.js", "js/sistemas.js", "js/dados.js", "js/habilidades.js",
  "js/ordem/catalogo.js", "js/ordem/elementos.js", "js/ordem/pericias-usos.js", "js/ordem/poderes.js", "js/ordem/opcionais.js", "js/ordem/idade.js", "js/ordem/efeitos.js", "js/ordem/condicoes.js",
  "js/ordem/consumo.js", "js/ordem/inventario.js", "js/testes-universais.js", "js/ficha.js", "js/ordem/personalizacao.js", "js/ordem/aprendizado.js", "js/ordem/progressao.js", "js/ordem/ramificacao.js",
  "js/ordem/habilidades-classe.js", "js/ordem/homebrew-ordem.js", "js/ordem/biblioteca.js", "js/ordem/mesa-regras.js", "js/ordem/regras.js", "js/ordem/revisao.js", "js/ordem/rituais-dados.js", "js/ordem/rituais.js",
  "js/criaturas.js", "js/validacao.js", "js/exportar/motor.js", "js/exportar/modelo-ordem.js"];
for (const c of ARQ) {
  try { (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url))); } catch (e) { console.error("Falhou ao carregar " + c + ": " + e.message); Deno.exit(1); }
}
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  iguais(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, `obtido ${x}, esperado ${y}`); },
};
const G = globalThis, M = G.RAMAOrdemMesa, R = G.RAMAOrdemRegras, C = G.RAMAOrdemCatalogo, F = G.RAMAFicha, RV = G.RAMAOrdemRevisao;
const copia = (x) => JSON.parse(JSON.stringify(x));
const ATR = { agi: 3, for: 1, int: 1, pre: 2, vig: 2 };
function ordem(extra) { return R.normalizar(Object.assign({ classe: "combatente", origem: "academico", nex: 5, atributos: copia(ATR) }, extra || {})); }
const campanha = (ops) => R.definirRegrasDaCampanha({ operacoes: ops }, { id: "camp-1", nome: "Mesa adaptada" });
const semCampanha = () => R.definirRegrasDaCampanha(null, null);
const op = (alvo, operacao, v, mais) => Object.assign({ id: "op-" + alvo + "-" + operacao + "-" + String(v).replace(/[^a-z0-9]/gi, ""), alvo, operacao },
  operacao === "somar" ? { valor: v } : operacao === "multiplicar" ? { fator: v } : { formula: v }, mais || {});

t.grupo("Multiplicar o PE máximo (exemplo 1)");
semCampanha();
/* A base da classe + um bônus do próprio cálculo (pontos temporários da
   cena) = 25: o total efetivo que chega à multiplicação, sem depender de
   qual classe dá 20. Um ajuste local entraria DEPOIS da regra da
   campanha (complementar), e não seria dobrado. */
const base = ordem();
const peSem = R.pontosDeEsforco(base).total;
const cinco = ordem({ temporariosDeCena: [{ chave: "bonus", recurso: "pe", valor: 25 - peSem, cena: "inicial", fonte: "Bônus de cena" }] });
t.iguais("PE calculados = 25 (base + bônus)", R.pontosDeEsforco(cinco).total, 25);
campanha([op("pe", "multiplicar", 2, { motivo: "PE em dobro" })]);
t.iguais("campanha × 2: 50", R.pontosDeEsforco(cinco).total, 50);
const outra = ordem({ atributos: Object.assign(copia(ATR), { pre: 3 }) });
t.iguais("outra ficha, outra base: o dobro da dela", R.pontosDeEsforco(outra).total, 2 * (function () { semCampanha(); const v = R.pontosDeEsforco(outra).total; campanha([op("pe", "multiplicar", 2)]); return v; })());
const evoluida = copia(cinco); evoluida.nex = 10;
semCampanha();
const peEvoluido = R.pontosDeEsforco(R.normalizar(copia(evoluida))).total;
campanha([op("pe", "multiplicar", 2)]);
t.iguais("depois de evoluir: o dobro do original novo, sem editar a regra", R.pontosDeEsforco(R.normalizar(copia(evoluida))).total, 2 * peEvoluido);
const c1 = R.pontosDeEsforco(cinco);
t.ok("a conta diz de onde veio: o original, a operação da campanha e o resultado",
  c1.mesa && c1.mesa.original === 25 && c1.mesa.resultado === 50 && c1.mesa.passos.some((p) => p.origem === "campanha" && p.antes === 25 && p.depois === 50)
  && c1.parcelas.some((p) => p.origem === "regra da campanha" && p.valor === 25), JSON.stringify(c1.parcelas));
t.iguais("recalcular dez vezes não reaplica", Array.from({ length: 10 }, () => R.calcular(cinco, { itens: [] }).pe.total), Array(10).fill(50));

t.grupo("Saldo de PE e máximo");
const gasta = copia(cinco); gasta.recursos = { pe: 8 };
const og = R.normalizar(gasta);
t.iguais("PE atuais 8, máximo 25 → 50: o saldo continua 8", [R.calcular(og, { itens: [] }).atual.pe, R.calcular(og, { itens: [] }).pe.total], [8, 50]);
semCampanha();
t.iguais("sem a campanha o máximo volta a 25 e o saldo segue 8", [R.calcular(og, { itens: [] }).atual.pe, R.calcular(og, { itens: [] }).pe.total], [8, 25]);

t.grupo("Herdar, complementar e substituir (exemplo 2)");
campanha([op("pe", "multiplicar", 2)]);
const comLocal = (modo) => {
  const o = copia(cinco);
  o.ajustes = o.ajustes.concat([op("pe", "multiplicar", 3, { motivo: "PE da ficha" })]);
  if (modo) o.heranca = { pe: { modo } };
  return R.normalizar(o);
};
t.iguais("complementar: 25 × 2 × 3 = 150", R.pontosDeEsforco(comLocal("complementar")).total, 150);
t.iguais("substituir: 25 × 3 = 75", R.pontosDeEsforco(comLocal("substituir")).total, 75);
t.iguais("herdar: 25 × 2 = 50 (a da ficha fica guardada)", R.pontosDeEsforco(comLocal("herdar")).total, 50);
t.ok("sem escolha e com operação local: complementar, e a tela sabe que não foi escolhido",
  R.pontosDeEsforco(comLocal("")).total === 150 && R.pontosDeEsforco(comLocal("")).mesa.escolhido === false);
t.ok("herdar mostra a operação da ficha como guardada", R.pontosDeEsforco(comLocal("herdar")).mesa.guardadas.length === 1);
t.ok("a mesma operação não aparece duas vezes", R.pontosDeEsforco(comLocal("complementar")).mesa.passos.length === 2);
const antes = copia(comLocal("complementar")); antes.heranca = { pe: { modo: "complementar", antes: true } };
antes.ajustes = antes.ajustes.concat([op("pe", "somar", 10, { motivo: "+10 da ficha" })]);
t.iguais("complementar antes da campanha: (25 × 3 + 10) × 2 = 170", R.pontosDeEsforco(R.normalizar(antes)).total, 170);
const reaberta = R.normalizar(copia(comLocal("substituir")));
t.iguais("recarregar (normalizar de novo) mantém a modalidade", [reaberta.heranca, R.pontosDeEsforco(reaberta).total], [{ pe: { modo: "substituir" } }, 75]);
const desativada = copia(comLocal("complementar")); desativada.ajustes[0].ativo = false;
t.iguais("desativar a operação da ficha: volta a 50, a operação fica guardada", [R.pontosDeEsforco(R.normalizar(desativada)).total, R.normalizar(desativada).ajustes.length], [50, 1]);

t.grupo("Multiplicadores fracionários e arredondamento");
semCampanha();
const fr = (fator, arred) => R.pontosDeEsforco(ordem({ ajustes: [{ id: "a-b", alvo: "pe", valor: 25 - peSem, motivo: "b" }, op("pe", "multiplicar", fator, arred ? { arredondar: arred } : {})] })).total;
t.iguais("25 × 1,5 = 37 (para baixo, o padrão)", fr(1.5), 37);
t.iguais("25 × 1,5 = 38 (para cima, escolhido)", fr(1.5, "cima"), 38);
t.iguais("25 × 0,5 = 12", fr(0.5), 12);
t.iguais("o fator “1,5” escrito com vírgula vale 1,5", M.normalizarOperacao({ alvo: "pe", operacao: "multiplicar", fator: "1,5" }).fator, 1.5);
const desl = ordem({ ajustes: [op("deslocamento", "multiplicar", 1.5)] });
t.iguais("deslocamento 9 m × 1,5 = 13,5 m (meio metro vale)", R.calcular(desl, { itens: [] }).deslocamento.total, 13.5);

t.grupo("Fórmula própria e dependências (exemplo 3)");
semCampanha();
const def = ordem({ ajustes: [op("defesa", "formula", "10 + @{agi} * 2", { motivo: "Defesa da campanha adaptada" })] });
const cd = R.calcular(def, { itens: [] });
t.iguais("Defesa = 10 + AGI × 2, com AGI 3: 16", cd.defesa.total, 16);
t.ok("  as parcelas substituídas ficam marcadas, e a conta continua fechando", cd.defesa.parcelas.filter((p) => p.substituida).length >= 2 && cd.defesa.parcelas.reduce((s, p) => s + p.valor, 0) === 16, JSON.stringify(cd.defesa.parcelas));
const reflexos = R.bonusDePericia(def, "reflexos", { itens: [] }, false).total;
t.iguais("Esquiva parte da Defesa 16 e soma Reflexos", cd.esquiva.total, 16 + reflexos);
const pv = ordem({ ajustes: [op("pv", "formula", "@{original} + @{defesa}")] });
semCampanha();
const pvSem = R.pontosDeVida(ordem()).total;
t.iguais("PV = original + Defesa efetiva (cita outro alvo)", R.pontosDeVida(pv).total, pvSem + R.defesa(ordem(), { itens: [] }).total);
const anterior = ordem({ ajustes: [op("pe", "somar", 5), op("pe", "formula", "@{anterior} * 2"), op("pe", "formula", "@{original} + 1")] });
t.iguais("@{anterior} é a etapa anterior; @{original}, o cálculo das regras", R.pontosDeEsforco(anterior).mesa.passos.map((p) => p.depois), [peSem + 5, (peSem + 5) * 2, peSem + 1]);
const atrib = ordem({ ajustes: [op("limitePe", "formula", "@{nex} / 5 + @{pre}")] });
t.iguais("atributos e progressão: NEX 5 / 5 + PRE 2 = 3", R.limiteDeEsforco(atrib).total, 3);

t.grupo("Ciclos, referências e erros");
const ciclo = ordem({ ajustes: [op("defesa", "formula", "@{esquiva} - 5")] });
const cc = R.calcular(ciclo, { itens: [] });
t.ok("Defesa citando a Esquiva (que usa a Defesa): erro de ciclo, sem aplicar", cc.defesa.mesa.erros.length === 1 && /Ciclo/.test(cc.defesa.mesa.erros[0].erro) && cc.defesa.total === R.calcular(ordem(), { itens: [] }).defesa.total, JSON.stringify(cc.defesa.mesa.erros));
t.ok("  a mensagem diz o caminho", /Defesa → Esquiva → Defesa/.test(cc.defesa.mesa.erros[0].erro), cc.defesa.mesa.erros[0].erro);
t.ok("  e a Esquiva continua calculando", typeof cc.esquiva.total === "number");
const proprio = M.problemasDaOperacao(op("pe", "formula", "@{pe} * 2"));
t.ok("citar o próprio alvo é recusado, com a saída (@{original} ou @{anterior})", proprio.length === 1 && /original/.test(proprio[0]));
t.ok("referência inexistente", /não é um valor conhecido/.test(M.problemasDaOperacao(op("pe", "formula", "@{xyz} + 1"))[0]));
t.ok("dados numa fórmula de valor: recusado", /não rola dados/.test(M.lerFormula("2d6 + 1").erro || ""));
t.ok("vírgula decimal fora de função: a mensagem ensina o ponto", /use ponto/.test(M.lerFormula("@{original} * 1,5").erro || ""));
t.ok("função desconhecida e JavaScript não passam", !M.lerFormula("alert(1)").ok && !M.lerFormula("Math.max(1,2)").ok && !M.lerFormula("@{a}; b").ok);
const zero = ordem({ ajustes: [op("pe", "formula", "@{original} / 0")] });
t.ok("divisão por zero: erro na conta, valor sem a operação", R.pontosDeEsforco(zero).total === peSem && /zero/.test(R.pontosDeEsforco(zero).mesa.erros[0].erro));
t.ok("valor agregado não se cita (todas as perícias)", /vários valores/.test(M.problemasDaOperacao(op("pe", "formula", "@{pericias}"))[0]));
t.iguais("ciclos só de fórmulas, vistos sem ficha", M.ciclosDasFormulas([op("pv", "formula", "@{pe}"), op("pe", "formula", "@{pv} + 1")]).length > 0, true);
t.ok("a campanha não alcança o item de uma ficha", M.normalizarOperacao({ alvo: "item:abc:ataque", valor: 2 }, "campanha") === null && M.alvoValido("item:abc:ataque", "ficha"));

t.grupo("Ajustes antigos e do CRIS");
semCampanha();
const crisBruto = { classe: "combatente", origem: "academico", nex: 5, atributos: copia(ATR), ajustes: [
  { id: "cris-1", alvo: "pericia:luta", valor: 3, motivo: "Importação CRIS: diferença de Luta", manual: true },
  { id: "cris-2", alvo: "pv", valor: -2, motivo: "Importação CRIS: diferença de PV", manual: true },
  { id: "x-velho", alvo: "alvoQueNaoExiste", valor: 4, motivo: "antigo" },
] };
const cris = R.normalizar(copia(crisBruto));
t.iguais("o ajuste antigo sai exatamente como entrou", cris.ajustes[0], { id: "cris-1", alvo: "pericia:luta", valor: 3, motivo: "Importação CRIS: diferença de Luta", manual: true });
t.ok("alvo desconhecido continua guardado", cris.ajustes.some((a) => a.id === "x-velho"));
const lutaSem = R.bonusDePericia(ordem(), "luta", { itens: [] }, false).total;
t.iguais("Luta: o valor de antes + 3", R.bonusDePericia(cris, "luta", { itens: [] }, false).total, lutaSem + 3);
t.iguais("PV: o de antes − 2", R.pontosDeVida(cris).total, pvSem - 2);
t.ok("  e a parcela continua com o motivo e “ajuste da mesa”", R.pontosDeVida(cris).parcelas.some((p) => p.rotulo === "Importação CRIS: diferença de PV" && p.origem === "ajuste da mesa" && p.valor === -2));
const salvaEReimporta = R.normalizar(JSON.parse(JSON.stringify(R.normalizar(JSON.parse(JSON.stringify(cris))))));
t.iguais("salvar e reimportar: o mesmo bloco de ajustes", salvaEReimporta.ajustes, cris.ajustes);
t.ok("  sem herança gravada (a ficha antiga continua sem o campo)", !("heranca" in salvaEReimporta));

t.grupo("Perícias, ataques e parâmetros do crítico");
semCampanha();
const arma = (id) => ({ id, nome: "Arma " + id, tipo: "arma", dano: "1d8", critico: 19, multiplicador: 2, ordem: { arma: { proficiencia: "simples", tipo: "corpoACorpo", atributoDano: "for" } } });
const faca = arma("faca"), espada = arma("espada");
const inv = { itens: [faca, espada] };
const oArma = ordem({ ajustes: [op("armas:ataque", "somar", 2), op("item:espada:ataque", "multiplicar", 2), op("armas:margem", "somar", -1), op("item:faca:multiplicador", "somar", 1)] });
const ef = (it) => R.armaEfetiva(oArma, inv, it);
const lutaBase = R.bonusDePericia(oArma, "luta", inv, { ataque: "corpo", item: "faca", municoes: [] }).total;
t.iguais("todas as armas +2 no ataque", ef(faca).ataque.total, lutaBase + 2);
t.iguais("e esta arma × 2, depois (as duas sequências, na ordem)", ef(espada).ataque.total, (lutaBase + 2) * 2);
t.iguais("margem 19 − 1 = 18 (o parâmetro muda; o d20 natural, não)", [ef(faca).margem, ef(faca).margemBase], [18, 19]);
t.iguais("multiplicador só da faca: 3", [ef(faca).multiplicador, ef(espada).multiplicador], [3, 2]);
const margemLimite = ordem({ ajustes: [op("armas:margem", "somar", -30)] });
t.iguais("margem nunca abaixo de 1 (o limite do alvo, explicado)", [R.armaEfetiva(margemLimite, inv, faca).margem, R.armaEfetiva(margemLimite, inv, faca).mesaMargem.mesa.limite], [1, "mínimo 1"]);
const todas = ordem({ ajustes: [op("pericias", "somar", 1), op("pericia:luta", "multiplicar", 2)] });
t.iguais("todas as perícias +1, depois Luta × 2", R.bonusDePericia(todas, "luta", { itens: [] }, false).total, (lutaSem + 1) * 2);
const danoDoAtaque = ordem({ ajustes: [op("item:faca:dano", "formula", "@{item:faca:ataque}")] });
const fd = R.armaEfetiva(danoDoAtaque, inv, faca);
t.ok("dano citando o ataque da mesma arma: calculados juntos, sem falso ciclo", fd.extra.mesa && !fd.extra.mesa.erros.length && fd.extra.total === fd.ataque.total, JSON.stringify(fd.extra.mesa && fd.extra.mesa.erros));

t.grupo("Resistências, carga, categorias e DTs");
semCampanha();
const rd = ordem({ ajustes: [op("rd:balistico", "somar", 2)] });
const rr = R.resistencias(rd, { itens: [] });
t.ok("RD balístico +2 cria a linha (sobre 0)", rr.dano.some((x) => x.tipo === "balistico" && x.conta.total === 2));
const carga = ordem({ ajustes: [op("cargaMaxima", "formula", "@{capacidade} * 3")] });
const cg = R.capacidade(carga, { itens: [] });
t.iguais("carga máxima = capacidade × 3", cg.maximo, cg.limite * 3);
const cargaCiclo = ordem({ ajustes: [op("cargaMaxima", "formula", "@{capacidade} * 3"), op("capacidade", "formula", "@{cargaMaxima} - 1")] });
const cgc = R.capacidade(cargaCiclo, { itens: [] });
t.ok("capacidade e carga máxima citando uma à outra: ciclo de verdade, com erro", [cgc.composicao.mesa, cgc.mesaMaximo && cgc.mesaMaximo.mesa].some((m) => m && m.erros.some((e) => /Ciclo/.test(e.erro))), JSON.stringify([cgc.composicao.mesa && cgc.composicao.mesa.erros, cgc.mesaMaximo && cgc.mesaMaximo.mesa && cgc.mesaMaximo.mesa.erros]));
const rdTestes = ordem({ ajustes: [op("rd:balistico", "formula", "@{resistencia:testes} + 1")] });
const rdt = R.resistencias(rdTestes, { itens: [] });
t.iguais("RD citando a resistência a testes (calculadas juntas): sem falso ciclo", rdt.dano.filter((x) => x.tipo === "balistico")[0].conta.total, rdt.testes.total + 1);
const cat = ordem({ ajustes: [op("categoria:I", "somar", 2)] });
t.iguais("itens de categoria I: o da patente + 2", R.patente(cat).limites[1].limite, R.patente(ordem()).limites[1].limite + 2);
t.ok("  e os limites manuais começam da tabela, sem a regra embutida", R.limitesDaTabela ? R.limitesDaTabela(cat)["1"] === R.patente(ordem()).limites[1].limite : true);
const oc = R.normalizar(Object.assign(copia(ordem()), { classe: "ocultista", nex: 10 }));
const dtBase = G.RAMAOrdemRituais.dtDeResistencia(oc).total;
oc.ajustes = [op("rituais:dt", "somar", 2)];
t.iguais("DT dos rituais + 2", G.RAMAOrdemRituais.dtDeResistencia(R.normalizar(copia(oc))).total, dtBase + 2);

t.grupo("Exportação e revisão");
campanha([op("pe", "multiplicar", 2)]);
const fichaToda = F.normalizarFicha({ tipoFicha: "ordem", nome: "Teste", campanhaId: "camp-1", ordem: copia(cinco) });
const achatadas = M.achatar(R.operacoesDaCampanha(), fichaToda.ordem.ajustes, fichaToda.ordem.heranca, "Mesa adaptada");
const levada = R.normalizar(Object.assign(copia(fichaToda.ordem), { ajustes: achatadas, heranca: undefined }));
semCampanha();
t.iguais("achatar a campanha na ficha reproduz a conta fora dela", R.pontosDeEsforco(levada).total, 50);
t.ok("  e a operação levada diz que veio da campanha", levada.ajustes.some((a) => a.operacao === "multiplicar" && /regra da campanha Mesa adaptada/.test(a.motivo)));
campanha([op("pe", "multiplicar", 2)]);
const fotoA = RV.foto(cinco), fotoB = RV.foto(comLocal("substituir"));
const dif = RV.diferencas(fotoA, fotoB, comLocal("substituir"));
t.ok("a revisão vê a operação nova e a modalidade escolhida", dif.some((d) => /Regra da mesa/.test(d.rotulo) || /ajuste/.test(d.alvo)) && dif.some((d) => /heranca/.test(d.alvo)), JSON.stringify(dif));
t.iguais("recalcular não muda a foto (nenhum registro novo)", RV.diferencas(RV.foto(cinco), RV.foto(R.normalizar(copia(cinco))), cinco).length, 0);

t.grupo("Arquivo JSON e cópia sem campanha");
campanha([op("pe", "multiplicar", 2)]);
const V = G.RAMAValidacao;
const fichaJ = F.normalizarFicha({ tipoFicha: "ordem", nome: "Arquivo", campanhaId: "camp-1", inventario: { itens: [{ nome: "Faca", tipo: "arma", dano: "1d4" }] }, ordem: copia(comLocal("complementar")) });
const idFaca = fichaJ.inventario.itens[0].id;
fichaJ.ordem.ajustes.push(op("item:" + idFaca + ":dano", "somar", 2, { motivo: "faca afiada" }), op("pv", "formula", "@{original} + @{item:" + idFaca + ":dano}", { motivo: "pv da faca" }));
t.iguais("na campanha: complementar 150", R.pontosDeEsforco(fichaJ.ordem).total, 150);
const pacote = JSON.parse(JSON.stringify(V.exportar("personagem", fichaJ)));
const ajExp = pacote.dados.ordem.ajustes;
t.ok("o arquivo leva a regra da campanha como operação da ficha", ajExp.some((a) => a.operacao === "multiplicar" && a.fator === 2 && /regra da campanha Mesa adaptada/.test(a.motivo)) && pacote.dados.ordem.heranca.pe.modo === "substituir", JSON.stringify(pacote.dados.ordem.heranca));
t.ok("  e o alvo do item vai por posição (o id não atravessa)", ajExp.some((a) => a.alvo === "item:#0:dano") && ajExp.some((a) => a.formula === "@{original} + @{item:#0:dano}") && !JSON.stringify(ajExp).includes(idFaca));
semCampanha();
const imp = V.importado(JSON.parse(JSON.stringify(pacote)));
const idNovo = imp.ok && imp.dados.inventario.itens[0].id;
t.ok("importado fora da campanha: PE 150 (a mesma conta)", imp.ok && R.pontosDeEsforco(imp.dados.ordem).total === 150, JSON.stringify(imp.ok ? imp.dados.ordem.ajustes : imp));
t.ok("  e o item volta com o id novo, na operação e na fórmula", imp.ok && idNovo !== idFaca && imp.dados.ordem.ajustes.some((a) => a.alvo === "item:" + idNovo + ":dano") && imp.dados.ordem.ajustes.some((a) => a.formula === "@{original} + @{item:" + idNovo + ":dano}"));
campanha([op("pe", "multiplicar", 2)]);
t.iguais("importado numa campanha com a mesma regra: continua 150 (nada dobra)", R.pontosDeEsforco(imp.dados.ordem).total, 150);
const herda = copia(comLocal("herdar"));
M.levarCampanha(herda, R.operacoesDaCampanha(), "Mesa adaptada");
semCampanha();
t.iguais("a cópia que sai da campanha herdando: 50, e a operação da ficha fica guardada desativada", [R.pontosDeEsforco(R.normalizar(herda)).total, herda.ajustes.filter((a) => a.ativo === false).length], [50, 1]);

t.grupo("Backend");
const gs = await Deno.readTextFile(new URL("../backend/Ordem.gs", import.meta.url));
const js = (await Deno.readTextFile(new URL("../js/ordem/mesa-regras.js", import.meta.url))).replace(/\r\n/g, "\n");
const abre = "/* >>> js/ordem/mesa-regras.js */\n";
const ini = gs.replace(/\r\n/g, "\n").indexOf(abre);
const fim = gs.replace(/\r\n/g, "\n").indexOf("/* <<< js/ordem/mesa-regras.js */");
t.ok("Ordem.gs traz a mesma versão de js/ordem/mesa-regras.js", ini >= 0 && gs.replace(/\r\n/g, "\n").slice(ini + abre.length, fim) === js);

semCampanha();
console.log(`\n${FORTE}${passaram + falharam} verificações${FIM} · ${VERDE}${passaram} ok${FIM} · ${falharam ? VERMELHO : CINZA}${falharam} falhas${FIM}`);
if (falharam) Deno.exit(1);
