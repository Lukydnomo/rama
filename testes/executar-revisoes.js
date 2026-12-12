/* =====================================================================
   R.A.M.A. — testes: exceções da mesa, revisões e o histórico (Ordem I)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-revisoes.js

   Graus revisados à mão (o novo ponto de partida, sem devolver ganho
   antigo), divergências da criação com e sem exceção, procedência das
   perícias, impacto nas escolhas, escolhas aceitas fora das regras que
   valem de verdade, limites que continuam (NEX, nível, referências) e o
   histórico protegido (js/registros.js): confirmar, repetir, omitir,
   reescrever, importar e copiar. A gravação no servidor está em
   testes/executar-backend.js.
   ===================================================================== */

globalThis.window = globalThis;
globalThis.document = { currentScript: null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) };
globalThis.navigator = globalThis.navigator || { onLine: true };
globalThis.location = globalThis.location || { search: "" };
const ARQ = ["js/config.js", "js/util.js", "js/sistemas.js", "js/dados.js", "js/habilidades.js",
  "js/ordem/catalogo.js", "js/ordem/elementos.js", "js/ordem/pericias-usos.js", "js/ordem/poderes.js", "js/ordem/opcionais.js", "js/ordem/idade.js", "js/ordem/efeitos.js", "js/ordem/condicoes.js",
  "js/ordem/consumo.js", "js/ordem/inventario.js", "js/testes-universais.js", "js/registros.js", "js/ficha.js", "js/ordem/personalizacao.js", "js/ordem/aprendizado.js", "js/ordem/progressao.js", "js/ordem/ramificacao.js",
  "js/ordem/habilidades-classe.js", "js/ordem/homebrew-ordem.js", "js/ordem/biblioteca.js", "js/ordem/mesa-regras.js", "js/ordem/regras.js", "js/ordem/revisao.js", "js/ordem/rituais.js", "js/ordem/companheiro.js", "js/criaturas.js", "js/validacao.js", "js/sync.js"];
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
const G = globalThis, C = G.RAMAOrdemCatalogo, R = G.RAMAOrdemRegras, E = G.RAMAOrdemProgressao, RV = G.RAMAOrdemRevisao, RG = G.RAMARegistros, F = G.RAMAFicha, V = G.RAMAValidacao, CP = G.RAMAOrdemCompanheiro;
const copia = (x) => JSON.parse(JSON.stringify(x));
const reabrir = (o) => R.normalizar(copia(o));
const vaga = (o, id) => E.vagas(o).filter((v) => v.id === id)[0];
const CTX = { inventario: { itens: [] }, rituais: [] };
const REGRA = { pontos: 4, reducoes: 1, pontoPorReducao: 1, fonte: "Ordem Paranormal RPG, p. 14", porAtributo: Object.fromEntries(C.ATRIBUTOS.map((a) => [a.chave, { base: 1, maximo: 3 }])) };

/* Combatente Militar como a criação grava. */
function nova(extra) {
  return R.normalizar(Object.assign({
    classe: "combatente", origem: "militar", nex: 5, atributos: { agi: 2, for: 3, int: 1, pre: 1, vig: 2 },
    pericias: { pontaria: "treinado", tatica: "treinado", luta: "treinado", fortitude: "treinado", atletismo: "treinado", percepcao: "treinado" },
    periciasDaOrigem: ["pontaria", "tatica"],
    criacao: { atributos: { agi: 2, for: 3, int: 1, pre: 1, vig: 2 }, regra: REGRA, classe: ["luta", "fortitude"], livres: ["atletismo", "percepcao"] },
  }, extra || {}));
}

t.grupo("Perícia repetida dá direito a outra, sem obrigar");
{
  const base = nova();
  const atleta = C.origem("atleta");
  const com = (escolhidas) => RV.divergenciasDePericias(base, { origem: atleta.pericias.concat(escolhidas), classe: ["luta", "fortitude"], livres: ["atletismo", "percepcao"] }, atleta).map((d) => d.codigo);
  t.iguais("a livre que a nova origem também dá: outra escolha cabe", com(["artes"]), []);
  t.iguais("  não usar o direito também cabe", com([]), []);
  t.iguais("  duas já são exceção", com(["artes", "crime"]), ["pericias:origem"]);
}

t.grupo("Grau revisado: o novo ponto de partida (exemplo 2)");
const g = nova({ nex: 35 });
const v7 = vaga(g, "d7.grauTreinamento");
t.ok("NEX 35% tem o aumento de grau", !!v7);
const quantos = E.quantasNoGrau(g, v7.id, CTX).total;
E.registrar(g, v7, { valor: "", opcoes: { pericias: ["luta", "atletismo", "percepcao", "fortitude"].slice(0, quantos) } });
t.iguais("a progressão levou Luta a Veterano", R.grauDaPericia(g, "luta"), "veterano");
const rv = E.revisarGrau(g, "luta", "treinado", CTX);
t.iguais("revisar devolve o antes, o depois e o oficial", [rv.antes, rv.depois, rv.oficial], ["veterano", "treinado", "veterano"]);
t.iguais("Luta passa a Treinado na hora", R.grauDaPericia(g, "luta"), "treinado");
t.iguais("  e continua depois de salvar e reabrir", R.grauDaPericia(reabrir(g), "luta"), "treinado");
t.iguais("  e o cálculo oficial continua disponível", E.grausOficiais(g, CTX).luta, "veterano");
t.ok("  a divergência aparece na situação atual", RV.ativas(g, CTX).some((d) => d.codigo === "grau:luta" && d.esperado === "Veterano"));
const g2 = reabrir(g);
g2.nex = 70;
t.iguais("subir o NEX sem aumento novo não devolve o ganho antigo", R.grauDaPericia(g2, "luta"), "treinado");
const v14 = vaga(g2, "d14.grauTreinamento");
E.registrar(g2, v14, { valor: "", opcoes: { pericias: ["luta", "atletismo", "percepcao", "fortitude"].slice(0, E.quantasNoGrau(g2, v14.id, CTX).total) } });
t.iguais("o aumento seguinte parte do grau revisado: Treinado → Veterano", R.grauDaPericia(reabrir(g2), "luta"), "veterano");
t.iguais("  sem a revisão, as duas etapas dariam Expert", E.grausOficiais(g2, CTX).luta, "expert");
const g3 = reabrir(g2);
E.restaurarGrau(g3, "luta");
t.iguais("restaurar volta ao cálculo das regras", R.grauDaPericia(g3, "luta"), "expert");
t.ok("  e a divergência deixa de ser ativa", !RV.ativas(g3, CTX).some((d) => d.codigo === "grau:luta"));
const g4 = reabrir(g);
E.revisarGrau(g4, "luta", "veterano", CTX);
t.ok("escolher o grau que as regras dariam remove a revisão", !g4.grausRevisados);
const g5 = nova();
E.revisarGrau(g5, "artes", "expert", CTX);
t.iguais("subir direto a Expert também vale", R.grauDaPericia(reabrir(g5), "artes"), "expert");
t.ok("grau ou perícia que não existe é recusado", E.revisarGrau(g5, "artes", "lendario", CTX) === null && E.revisarGrau(g5, "nada", "treinado", CTX) === null);
t.ok("  e um JSON com grau inventado é descartado ao normalizar", !R.normalizar(Object.assign(copia(nova()), { grausRevisados: { luta: { grau: "lendario" }, nada: { grau: "treinado" } } })).grausRevisados);
const g6 = reabrir(g);
E.registrar(g6, vaga(g6, "d7.grauTreinamento"), copia(g6.escolhas.filter((x) => x.etapa === "d7.grauTreinamento")[0]));
t.iguais("refazer a mesma escolha mantendo Luta não devolve o ganho absorvido", R.grauDaPericia(g6, "luta"), "treinado");

t.grupo("Criação: atributos fora do orçamento (exemplo 1)");
const cinco = nova({ atributos: { agi: 3, for: 3, int: 1, pre: 1, vig: 2 }, criacao: { atributos: { agi: 3, for: 3, int: 1, pre: 1, vig: 2 }, regra: REGRA, classe: ["luta", "fortitude"], livres: ["atletismo", "percepcao"] } });
const dCinco = RV.ativas(cinco, CTX);
t.iguais("5 pontos onde cabiam 4: uma divergência, com a conta", dCinco.map((d) => [d.codigo, d.esperado, d.escolhido]), [["atributos:pontos", "4", "5 (1 ponto a mais)"]]);
t.iguais("  e os valores ficam ao reabrir", reabrir(cinco).atributos, { agi: 3, for: 3, int: 1, pre: 1, vig: 2 });
t.iguais("a criação dentro das regras não tem divergência", RV.ativas(nova(), CTX), []);
t.iguais("zerar um atributo rende o ponto e não é exceção", RV.divergenciasDeAtributos({ agi: 3, for: 3, int: 0, pre: 1, vig: 2 }, REGRA), []);
t.ok("faltar ponto também é divergência", RV.divergenciasDeAtributos({ agi: 1, for: 1, int: 1, pre: 1, vig: 1 }, REGRA)[0].escolhido === "0 (4 pontos a menos)");
t.iguais("atributo 7 sobrevive à normalização", reabrir(nova({ atributos: { agi: 7, for: 1, int: 1, pre: 1, vig: 1 } })).atributos.agi, 7);
t.iguais("  e um valor sem representação é cortado", reabrir(nova({ atributos: { agi: 99, for: 1, int: 1, pre: 1, vig: 1 } })).atributos.agi, R.ATRIBUTO_MAXIMO);

t.grupo("Perícias da criação: procedência e revisão (exemplo 3)");
const p0 = RV.procedencia(nova());
t.iguais("origem, classe e livres vêm separadas", [p0.origem, p0.classe, p0.livres, p0.deduzida], [["pontaria", "tatica"], ["luta", "fortitude"], ["atletismo", "percepcao"], false]);
const troca = nova({ recursos: { pv: 3, pe: 1, san: 5, pd: null }, criadoEm: "x" });
const pT = RV.procedencia(troca);
pT.livres = ["atletismo", "furtividade"];
const res = RV.aplicarPericias(troca, pT);
t.iguais("trocar uma livre por outra: sai Percepção, entra Furtividade", [res.saem, res.entram], [["percepcao"], ["furtividade"]]);
t.iguais("  dentro das regras: nenhuma divergência", RV.ativas(troca, CTX), []);
t.iguais("  e os recursos gastos não voltam", reabrir(troca).recursos.pv, 3);
const dupla = nova({ criacao: { regra: REGRA, classe: ["pontaria", "fortitude"], livres: ["atletismo", "percepcao", "luta"] } });
t.iguais("a classe repetiu Pontaria, da origem: uma livre a mais é direito, não exceção", RV.ativas(dupla, CTX), []);
const pD = RV.procedencia(dupla);
pD.origem = ["tatica", "crime"];
RV.aplicarPericias(dupla, pD);
t.iguais("tirar Pontaria da origem não destreina: a classe também a dá", dupla.pericias.pontaria, "treinado");
const extra = nova();
const pE = RV.procedencia(extra);
pE.livres = pE.livres.concat(["crime"]);
RV.aplicarPericias(extra, pE);
t.ok("uma livre além do previsto é exceção, e a perícia fica treinada", RV.ativas(extra, CTX).some((d) => d.codigo === "pericias:livres") && reabrir(extra).pericias.crime === "treinado");
const legada = R.normalizar({ classe: "combatente", origem: "militar", nex: 20, atributos: { agi: 2, for: 3, int: 1, pre: 1, vig: 2 },
  pericias: { pontaria: "treinado", tatica: "treinado", luta: "treinado", fortitude: "treinado", atletismo: "treinado", percepcao: "treinado", crime: "treinado", artes: "treinado" } });
t.ok("ficha antiga: a procedência é deduzida e nada é acusado", RV.procedencia(legada).deduzida && RV.ativas(legada, CTX).length === 0);
const pL = RV.procedencia(legada);
pL.livres = pL.livres.map((k) => (k === "artes" ? "ciencias" : k));
RV.aplicarPericias(legada, pL);
t.iguais("  revisar sem mudar a quantidade não transforma a herança em exceção", RV.ativas(reabrir(legada), CTX), []);

t.grupo("Impacto nas escolhas posteriores");
const imp = nova({ nex: 15, atributos: { agi: 2, for: 2, int: 1, pre: 1, vig: 2 } });
const vp = E.vagas(imp).filter((v) => v.tipo === "poderClasse")[0];
const comReq = E.candidatosPoderClasse(imp, vp.id, CTX).filter((c) => c.disponivel && c.requisitos.some((r) => /Luta|Pontaria|Força|Agilidade/.test(r.texto)))[0];
t.ok("há um poder com requisito cumprido", !!comReq, vp && vp.id);
const barrado = E.candidatosPoderClasse(imp, vp.id, CTX).filter((c) => !c.disponivel && !c.entrada.opcoes.length && !c.bloqueado && c.requisitos.some((r) => !r.ok))[0];
t.ok("e um com requisito descumprido", !!barrado);
const semAceite = E.simular(imp, vp, { valor: barrado.entrada.chave, opcoes: {} }, CTX);
t.ok("sem aceitar, a escolha não vale", !semAceite.avaliacao.valido);
t.ok("  mas é aceitável como exceção", !!E.divergenciasAceitaveis(semAceite.avaliacao));
const conf = E.confirmarAquisicao(imp, [], { tipo: "escolha", vaga: vp.id, candidato: { valor: barrado.entrada.chave, opcoes: {}, ignorarRequisitos: true }, novos: [] }, CTX);
t.ok("aceita, ela é gravada", conf.ok, JSON.stringify(conf.motivos));
t.ok("  o poder vale de verdade depois de reabrir", E.estado(reabrir(imp), CTX).adquiridos.some((a) => a.chave === barrado.entrada.chave && a.valido));
t.ok("  e a divergência fica à vista", RV.ativas(imp, CTX).some((d) => /^escolha:/.test(d.codigo)));
if (comReq) {
  const dep = nova({ nex: 15, atributos: { agi: 3, for: 3, int: 1, pre: 1, vig: 2 } });
  const at = /Força|Agilidade|Vigor|Intelecto|Presença/.exec(comReq.requisitos.map((r) => r.texto).join(" "));
  E.registrar(dep, vaga(dep, vp.id), { valor: comReq.entrada.chave, opcoes: {} });
  const depois = copia(dep);
  ["luta", "pontaria"].forEach((k) => E.revisarGrau(depois, k, "destreinado", CTX));
  RV.revisarAtributos(depois, { agi: 0, for: 0, vig: 0, int: 0, pre: 0 });
  const im = RV.impacto(dep, depois, CTX);
  t.ok("a revisão diz que escolha deixa de cumprir o requisito", im.length === 1 && im[0].aceitavel, JSON.stringify(im) + (at ? "" : ""));
  RV.aceitarImpacto(depois, im);
  t.iguais("  e manter como exceção a faz valer", RV.impacto(dep, depois, CTX), []);
}

t.grupo("O que continua travado");
t.iguais("NEX acima de 99 volta a 99", R.normalizar(Object.assign(copia(nova()), { nex: 150 })).nex, 99);
t.iguais("nível acima de 20 volta a 20", R.normalizar(Object.assign(copia(nova()), { nivel: 40, nivelDefinido: true, opcionais: { nexExperiencia: true } })).nivel, 20);
t.ok("referência inexistente não é exceção aceitável", E.divergenciasAceitaveis({ faltam: [], motivos: ["Perícia desconhecida: x."] }) === null);
t.ok("falta de conteúdo obrigatório não é 'a menos'", E.divergenciasAceitaveis({ faltam: ["Elemento"], motivos: [] }) === null);
t.ok("faltar quantidade é", !!E.divergenciasAceitaveis({ faltam: ["Perícias: faltam 1"], motivos: [] }));
const expert = nova({ nex: 70 });
E.revisarGrau(expert, "luta", "expert", CTX);
t.ok("não há grau acima de Expert para escolher", E.candidatosPericia(expert, "d14.grauTreinamento", CTX, "grau").filter((c) => c.pericia.chave === "luta")[0].bloqueado === true);
t.ok("JSON com exceção de trilha inexistente é descartado", !R.normalizar(Object.assign(copia(nova()), { excecoes: { trilha: "nao-existe" } })).excecoes);

t.grupo("Trilha e carga aceitas");
const tr = nova({ nex: 10 });
tr.trilha = C.trilhasDaClasse("combatente", tr)[0].chave;
E.definirExcecao(tr, "carga", true);
t.iguais("a carga além do máximo fica guardada e aparece", [reabrir(tr).excecoes, RV.ativas(tr, CTX).map((d) => d.codigo)], [{ carga: true }, ["carga"]]);
E.definirExcecao(tr, "carga", false);
t.ok("  e some ao voltar ao limite", !tr.excecoes && RV.ativas(tr, CTX).length === 0);

t.grupo("Companheiro animal");
const comp = CP.normalizar({ nome: "Rex", porteInicial: "medio", distribuicao: { agi: 2, for: 1 }, origem: CP.ORIGENS[0].chave, especializacao: CP.ESPECIALIZACOES[0].chave });
t.ok("ponto a mais é problema até alguém aceitar", CP.calcular(comp).problemasDistribuicao.length > 0);
CP.aceitar(comp, "distribuicao");
const rc = CP.calcular(CP.normalizar(copia(comp)));
t.ok("aceito, vale depois de reabrir e aparece como exceção", rc.problemasDistribuicao.length === 0 && rc.excecoes.length === 1);
const ctxC = { inventario: { itens: [] }, rituais: [], aliados: [{ id: "a1", tipo: "companheiro", companheiro: comp }] };
t.ok("  também na situação atual da ficha", RV.ativas(nova(), ctxC).some((d) => d.codigo === "companheiro:a1:distribuicao"));
comp.distribuicao.for = 3;
t.ok("mudar os pontos exige aceitar de novo", CP.calcular(comp).problemasDistribuicao.length > 0);
t.iguais("um companheiro novo é uma linha no histórico", RV.diferencas(RV.foto(nova(), CTX), RV.foto(nova(), ctxC), nova()).map((m) => m.rotulo), ["Companheiro Rex"]);

t.grupo("Histórico: o que vira registro");
const ficha = F.criarFicha({ nome: "Ana", tipoFicha: "ordem" });
ficha.ordem = nova();
const antes = RV.foto(ficha.ordem, CTX);
ficha.ordem.recursos = { pv: 1, pe: 0, san: 2, pd: null };
t.iguais("gastar PV, PE e Sanidade não é revisão", RV.diferencas(antes, RV.foto(ficha.ordem, CTX), ficha.ordem), []);
ficha.ordem.nex = 20;
t.iguais("subir o NEX também não", RV.diferencas(antes, RV.foto(ficha.ordem, CTX), ficha.ordem), []);
const r1 = RG.acrescentar(ficha, { tipo: "revisao", titulo: "Luta", mudancas: [{ alvo: "grau:luta", rotulo: "Luta", de: "Veterano", para: "Treinado" }], em: "2020-01-01T00:00:00.000Z", autor: "Falsa" });
t.ok("um registro nasce pendente: autoria e data não vêm da tela", !r1.em && !r1.autor && ficha.registrosDoSistema.length === 1);
const r2 = RG.acrescentar(ficha, { tipo: "restauracao", titulo: "Luta restaurada", mudancas: [{ alvo: "grau:luta", rotulo: "Luta", de: "Treinado", para: "Veterano" }] });
t.iguais("restaurar acrescenta, ligado ao anterior (exemplo 4)", [ficha.registrosDoSistema.length, r2.relacionados], [2, [r1.ref]]);
const r3 = RG.acrescentar(ficha, { tipo: "criacao", titulo: "Criação", divergencias: [{ codigo: "pericias:livres", regra: "Livres", esperado: "2", escolhido: "3" }] });
const r4 = RG.acrescentar(ficha, { tipo: "revisao", titulo: "Corrigida", mudancas: [{ alvo: "resolvida:pericias:livres", rotulo: "Resolvida", de: "3", para: "dentro das regras" }] });
t.ok("corrigir uma exceção da criação aponta para ela", r4.relacionados.includes(r3.ref));
t.iguais("a ficha normalizada guarda o histórico", F.normalizarFicha(copia(ficha)).registrosDoSistema.length, 4);

t.grupo("Histórico: gravação protegida");
const AUT = { nome: "Dona", papel: "dono" }, T1 = "2026-12-04T10:00:00.000Z", T2 = "2026-12-04T11:00:00.000Z";
const c1 = RG.consolidar([], ficha.registrosDoSistema, AUT, T1);
t.ok("gravar carimba autoria e data do servidor", c1.lista.length === 4 && c1.lista.every((r) => r.em === T1 && r.autor === "Dona" && r.papel === "dono"));
t.iguais("repetir a mesma gravação não duplica nem muda a data", RG.consolidar(c1.lista, ficha.registrosDoSistema, AUT, T2).lista, c1.lista);
t.iguais("omitir os registros não os apaga", RG.consolidar(c1.lista, [], AUT, T2).lista, c1.lista);
const adulterada = copia(c1.lista);
adulterada[0].titulo = "Nada aconteceu"; adulterada[0].autor = "Outra"; adulterada[0].em = "2001-01-01T00:00:00.000Z"; delete adulterada[1];
t.iguais("reescrever um confirmado não tem efeito", RG.consolidar(c1.lista, adulterada.filter(Boolean), AUT, T2).lista, c1.lista);
const forjado = { ref: "reg-forjado", tipo: "revisao", titulo: "Forjado", em: "2001-01-01T00:00:00.000Z", autor: "O Mestre", papel: "mestre" };
const c2 = RG.consolidar(c1.lista, [forjado], AUT, T2).lista[4];
t.ok("um registro que se diz confirmado entra como importado, com o carimbo de quem gravou", c2.em === T2 && c2.autor === "Dona" && c2.importado.autor === "O Mestre");

t.grupo("Histórico: importar, copiar e conciliar");
const lidos = RG.paraImportacao(c1.lista);
t.ok("importado: a data e o autor do arquivo viram informação", lidos.every((r) => !r.em && r.importado.em === T1 && r.importado.autor === "Dona"));
t.ok("copiado: diz de que ficha veio", RG.paraCopia(c1.lista, "Ana").every((r) => r.copiadoDe === "Ana" && r.em === T1));
const S = G.RAMASync;
const base = copia(ficha); base.registrosDoSistema = copia(c1.lista);
const meu = copia(base), deles = copia(base);
meu.registrosDoSistema.push({ ref: "reg-00meu", tipo: "revisao", titulo: "Meu", quando: T2 });
deles.registrosDoSistema.push({ ref: "reg-deles", tipo: "revisao", titulo: "Deles", em: T2, autor: "Outra" });
const junto = S.mesclar(base, meu, deles, S.ESQUEMA_FICHA);
t.iguais("dois aparelhos: ficam os registros dos dois, sem repetir", junto.estado.registrosDoSistema.map((r) => r.ref).sort(), c1.lista.map((r) => r.ref).concat(["reg-00meu", "reg-deles"]).sort());
t.iguais("  sem conflito para a pessoa resolver", junto.conflitos.length, 0);

t.grupo("Cópia do módulo no backend");
const gs = (await Deno.readTextFile(new URL("../backend/Codigo.gs", import.meta.url))).replace(/\r\n/g, "\n");
const js = (await Deno.readTextFile(new URL("../js/registros.js", import.meta.url))).replace(/\r\n/g, "\n");
const trecho = gs.slice(gs.indexOf("/* >>> js/registros.js */") + "/* >>> js/registros.js */".length, gs.indexOf("/* <<< js/registros.js */"));
t.ok("Codigo.gs traz a mesma versão de js/registros.js", trecho.trim() === js.trim());

console.log(`\n${FORTE}${passaram} ok${FIM}, ${falharam} falha(s).`);
if (falharam) Deno.exit(1);
