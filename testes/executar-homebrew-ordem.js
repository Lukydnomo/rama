/* =====================================================================
   R.A.M.A. — testes: classe, elemento, origem e trilha Homebrew de Ordem (v9.8–9.9)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-homebrew-ordem.js

   A classe Homebrew pelo MOTOR de Ordem: PV do 1º marco e dos seguintes
   em NEX, no nível (NEX & Experiência) e em Patentes quando a tabela
   existe — e, quando falta, nenhuma vaga e nenhuma tabela emprestada de
   Combatente/Especialista/Ocultista. Poderes e trilhas só da classe
   oficial que a mesa escolheu. A cópia na ficha é versionada; recarregar
   e exportar mantêm. A Ramificação planeja com ela. O elemento "Vidro":
   ritual de dois elementos, criatura, item e afinidade; referência
   pendente preservada; as regras oficiais não mudam.
   ===================================================================== */

globalThis.window = globalThis;
globalThis.document = { currentScript: null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) };
globalThis.navigator = globalThis.navigator || { onLine: true };
globalThis.location = globalThis.location || { search: "" };
const ARQ = ["js/config.js", "js/util.js", "js/sistemas.js", "js/dados.js", "js/habilidades.js",
  "js/ordem/catalogo.js", "js/ordem/elementos.js", "js/ordem/pericias-usos.js", "js/ordem/poderes.js", "js/ordem/opcionais.js", "js/ordem/efeitos.js", "js/ordem/condicoes.js",
  "js/ordem/consumo.js", "js/ordem/inventario.js", "js/testes-universais.js", "js/ficha.js", "js/ordem/personalizacao.js", "js/ordem/aprendizado.js", "js/ordem/progressao.js", "js/ordem/ramificacao.js",
  "js/ordem/habilidades-classe.js", "js/ordem/homebrew-ordem.js", "js/ordem/biblioteca.js", "js/ordem/mesa-regras.js", "js/ordem/regras.js", "js/ordem/rituais.js", "js/criaturas.js", "js/validacao.js", "js/homebrew-adaptadores.js"];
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
const G = globalThis, C = G.RAMAOrdemCatalogo, R = G.RAMAOrdemRegras, E = G.RAMAOrdemProgressao, H = G.RAMAOrdemHomebrew, EL = G.RAMAOrdemElementos, M = G.RAMAOrdemRamificacao;
const copia = (x) => JSON.parse(JSON.stringify(x));

t.grupo("Classe Homebrew · a definição");
const base = H.modeloDeOficial("combatente");
t.ok("o editor pode partir da tabela de uma classe oficial (cópia)", base.progressao.length === 20 && base.patentes && base.poderesDe === "combatente");
const bruto = Object.assign(copia(base), { nome: "Vigilante", homebrewId: "a1b2c3d4-sintetico", pvInicial: { base: 18, atributo: "vig" }, pvPorNex: { base: 5, atributo: "vig" }, peInicial: { base: 3, atributo: "pre" }, pePorNex: { base: 2, atributo: "pre" }, sanInicial: { base: 10, atributo: null }, sanPorNex: { base: 2, atributo: null }, poderesDe: "combatente", trilhasDe: "", patentes: null });
const vig = H.normalizarClasse(bruto);
t.ok("a chave é versionada (hbc-<id>-<hash>)", /^hbc-a1b2c3d4-[a-z0-9]+$/.test(vig.chave));
t.ok("mudar a definição muda a chave (a ficha em jogo fica com a dela)", H.normalizarClasse(Object.assign(copia(bruto), { pvInicial: { base: 19, atributo: "vig" } })).chave !== vig.chave);
t.ok("sem tabela de Patentes, a classe NÃO é oferecida em Patentes (com o motivo)", !H.disponivelNoTrilho(vig, { porPatente: true }).ok && /Patentes/.test(H.disponivelNoTrilho(vig, { porPatente: true }).motivo) && H.disponivelNoTrilho(vig, {}).ok);
t.iguais("o que falta é listado", H.faltas(vig), ["tabela de Evolução por Patentes"]);
t.ok("a prévia mostra o 1º marco e os ganhos", /NEX 5%: 20 PV/.test(H.previa(vig, { vig: 2 })[0]) && /\+7 PV/.test(H.previa(vig, { vig: 2 })[1]));

t.grupo("Classe Homebrew · no motor (NEX)");
const ficha = (extra) => R.normalizar(Object.assign({ classe: vig.chave, origem: "academico", nex: 5, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 }, homebrew: { classes: { [vig.chave]: vig } } }, extra || {}));
const o5 = ficha();
t.ok("a classe Homebrew sobrevive à normalização (não é apagada)", o5.classe === vig.chave && o5.homebrew.classes[vig.chave].nome === "Vigilante");
t.iguais("NEX 5%: PV = 18 + Vigor 2 = 20, PE = 3 + 2, SAN = 10", [R.calcular(o5).pv.total, R.calcular(o5).pe.total, R.calcular(o5).san.total], [20, 5, 10]);
const o10 = ficha({ nex: 10 });
t.iguais("NEX 10%: +5 + Vigor 2 → 27 PV; +2 + Pre 2 → 9 PE; +2 SAN", [R.calcular(o10).pv.total, R.calcular(o10).pe.total, R.calcular(o10).san.total], [27, 9, 12]);
const comb = R.normalizar({ classe: "combatente", origem: "academico", nex: 10, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 } });
t.ok("e não é a tabela do Combatente", R.calcular(comb).pv.total !== R.calcular(o10).pv.total);
const v10 = E.vagas(o10).map((v) => v.id);
t.ok("as vagas vêm da tabela da classe Homebrew (trilha em NEX 10%)", v10.indexOf("d2.trilha") >= 0);
const o15 = ficha({ nex: 15 });
const cands = E.candidatosPoderClasse(o15, "d3.poderClasse", {}).map((c) => c.entrada.chave);
t.ok("poderes: os do Combatente (\"usa os poderes de…\") e os gerais", cands.indexOf("armamentoPesado") >= 0 && cands.indexOf("hacker") < 0);
const semPoderes = H.normalizarClasse(Object.assign(copia(bruto), { poderesDe: "" }));
const oSem = R.normalizar({ classe: semPoderes.chave, origem: "academico", nex: 15, atributos: { agi: 1, for: 1, int: 1, pre: 1, vig: 1 }, homebrew: { classes: { [semPoderes.chave]: semPoderes } } });
t.ok("sem \"poderes de…\": só os gerais (nada de Combatente emprestado)", E.candidatosPoderClasse(oSem, "d3.poderClasse", {}).every((c) => c.entrada.tipo === "geral" || c.entrada.geral));
const trilhaComb = C.TRILHAS.filter((x) => x.classe === "combatente")[0];
t.ok("trilhas: com trilhasDe vazio, nenhuma trilha de classe serve", !C.trilhaServe(trilhaComb, vig.chave, o10));
const comTrilha = H.normalizarClasse(Object.assign(copia(bruto), { trilhasDe: "combatente" }));
C.registrarClasseHomebrew(comTrilha);
t.ok("  com \"trilhas de Combatente\", as do Combatente servem", C.trilhaServe(trilhaComb, comTrilha.chave, o10));

t.grupo("Classe Homebrew · nível e Patentes");
const oNivel = ficha({ opcionais: { nexExperiencia: true }, nivel: 2, nex: 5 });
t.ok("NEX & Experiência: o nível 2 usa a tabela da classe (ganha o 2º marco)", R.calcular(oNivel).pv.total === 27, String(R.calcular(oNivel).pv.total));
const oPat = ficha({ opcionais: { evolucaoPatentes: true }, prestigio: 60, patenteConquistada: 2 });
t.ok("Patentes sem tabela: nenhuma vaga (não usa a do Combatente) e não quebra", E.vagas(oPat).filter((v) => /^p\d/.test(v.id)).length === 0);
const comPat = H.normalizarClasse(Object.assign(copia(bruto), { patentes: { pv: { base: 15, porPatente: 6, atributo: "vig" }, pd: { base: 8, porPatente: 4, atributo: "pre" }, patentes: [{ escolhas: [], rotulos: ["Vigília"] }, { escolhas: ["atributo"], rotulos: [] }, { escolhas: ["poderClasse", "trilha"], rotulos: [] }, { escolhas: ["atributo"], rotulos: [] }, { escolhas: ["poderClasse"], rotulos: [] }] } }));
t.ok("com a tabela, a classe é oferecida em Patentes", H.disponivelNoTrilho(comPat, { porPatente: true }).ok);
const oPat2 = R.normalizar({ classe: comPat.chave, origem: "academico", opcionais: { evolucaoPatentes: true }, prestigio: 60, patenteConquistada: 2, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 }, homebrew: { classes: { [comPat.chave]: comPat } } });
t.ok("Patentes: PV da tabela da classe — 15 + Vigor 2, e (6 + Vigor 2) a cada patente nova (SAH p. 110): 33", R.calcular(oPat2).pv.total === 33, String(R.calcular(oPat2).pv.total));
const combPat = R.normalizar({ classe: "combatente", origem: "academico", opcionais: { evolucaoPatentes: true }, prestigio: 60, patenteConquistada: 2, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 } });
t.ok("  e não a do Combatente (46)", R.calcular(combPat).pv.total === 46 && R.calcular(oPat2).pv.total !== 46);
t.ok("  e as vagas da patente vêm dela (atributo na 2ª, poder e trilha na 3ª)", E.vagas(oPat2).some((v) => v.tipo === "atributo") && E.vagas(oPat2).some((v) => v.tipo === "trilha"));

t.grupo("Classe Homebrew · cópia, recarga, exportação e Ramificação");
const recarregada = R.normalizar(copia(o10));
t.ok("recarregar mantém a classe e a cópia", recarregada.classe === vig.chave && recarregada.homebrew.classes[vig.chave].pvPorNex.base === 5);
const V = G.RAMAValidacao, F = G.RAMAFicha;
const fichaCompleta = F.normalizarFicha({ nome: "Agente sintética", tipoFicha: "ordem", ordem: copia(o10) });
const volta = V.importado(JSON.parse(JSON.stringify(V.exportar("personagem", fichaCompleta))));
t.ok("exportar e importar a ficha: a classe Homebrew e a cópia voltam", volta.ok && volta.dados.ordem.classe === vig.chave && !!volta.dados.ordem.homebrew.classes[vig.chave], JSON.stringify(volta.ok ? volta.dados.ordem.classe : volta));
const fx = { ordem: copia(o10), rituais: [], inventario: { itens: [] } };
const plano = M.novoPlano(fx.ordem, fx.inventario, "Vigilante 10 → 20"); plano.alvo = { nex: 20 };
const mp = M.montar(fx, plano);
t.ok("a Ramificação projeta com a classe Homebrew (marcos e PV da tabela dela)", mp.marcos.length > 0 && R.calcular(mp.proj).pv.total === 27 + 2 * 7, String(R.calcular(mp.proj).pv.total));

t.grupo("Elemento Homebrew · Vidro");
EL._limpar();
const vidro = EL.normalizar({ nome: "Vidro", descricao: "Reflexos que cortam.", cor: "#9ad1d4", simbolo: "◇", homebrewId: "e1f2a3b4-sintetico", forteContra: ["morte"], permiteAfinidade: true });
t.ok("chave estável hbe-<nome>-<id>", /^hbe-vidro-e1f2a3b4$/.test(vidro.chave));
EL.registrar(vidro);
t.ok("o campo aceita; a regra oficial não o conhece", EL.aceito(vidro.chave) && !EL.oficial(vidro.chave) && EL.nome(vidro.chave) === "Vidro");
t.ok("o catálogo de Ordem responde pelo nome (sem herdar regra)", C.elemento(vidro.chave).nome === "Vidro" && C.elemento(vidro.chave).homebrew === true);
const RT = G.RAMAOrdemRituais;
const dRit = RT.normalizarDados({ elemento: vidro.chave, elementos: [vidro.chave, "energia"], todosOsElementos: true, circulo: 2 });
t.ok("ritual de dois elementos (Vidro e Energia): os dois ficam, com a cópia da definição", dRit.elementos.join() === vidro.chave + ",energia" && dRit.elementosHomebrew[vidro.chave].nome === "Vidro");
t.ok("  e o nome aparece pelo rituais.js", RT.nomeDoElemento(vidro.chave) === "Vidro");
const crit = G.RAMACriaturas.normalizar({ tipo: "criatura", sistema: "ordem", nome: "Espectro de Vidro", ordem: { vd: 60, elementos: [vidro.chave, "sangue"] } });
t.ok("criatura com Vidro: elemento e cópia guardados", crit.ordem.elementos.indexOf(vidro.chave) >= 0 && crit.ordem.elementosHomebrew[vidro.chave].cor === "#9ad1d4");
EL._limpar();
const reaberta = G.RAMACriaturas.normalizar(copia(crit));
t.ok("reabrir sem a biblioteca: a cópia registra o Vidro de novo", EL.nome(vidro.chave) === "Vidro" && reaberta.ordem.elementos.indexOf(vidro.chave) >= 0);
const pendente = G.RAMACriaturas.normalizar({ tipo: "criatura", sistema: "ordem", nome: "Sem definição", ordem: { elementos: ["hbe-cristal-00000000"] } });
t.ok("referência pendente (arquivo incompleto): preservada e identificada, nunca Medo nem \"sem elemento\"", pendente.ordem.elementos[0] === "hbe-cristal-00000000" && /não encontrado/.test(EL.nome("hbe-cristal-00000000")));
t.ok("lixo que não é elemento continua recusado", G.RAMACriaturas.normalizar({ tipo: "criatura", sistema: "ordem", nome: "X", ordem: { elementos: ["vidro", "<script>"] } }).ordem.elementos.length === 0);
const item = G.RAMAOrdemInventario.normalizarDados({ elemento: vidro.chave, grupo: "paranormal" }, "item");
t.ok("item paranormal de Vidro (com a cópia)", item.elemento === vidro.chave && item.elementosHomebrew[vidro.chave].nome === "Vidro");
const oAf = R.normalizar({ classe: "ocultista", origem: "academico", nex: 55, atributos: { agi: 1, for: 1, int: 2, pre: 2, vig: 1 }, afinidade: { elemento: vidro.chave }, homebrew: { elementos: { [vidro.chave]: vidro } } });
const af = E.estado(oAf, {}).afinidade;
t.ok("afinidade com Vidro: aceita, marcada Homebrew — sem efeito mecânico de elemento oficial", oAf.afinidade.elemento === vidro.chave && af.homebrew === true && af.escolhida === true);
t.iguais("as regras oficiais não mudam: afinidade oficial sem Medo", C.ELEMENTOS_AFINIDADE, ["conhecimento", "energia", "morte", "sangue"]);
t.ok("relação elemental só a que a mesa configurou (Vidro forte contra Morte)", EL.relacaoHomebrew(vidro.chave, "morte") === "forte" && EL.relacaoHomebrew(vidro.chave, "sangue") === "" && EL.relacaoHomebrew("sangue", vidro.chave) === "");

t.grupo("Na biblioteca (adaptador) e no arquivo");
const A = G.RAMAHomebrewAdaptadores;
EL.registrar(vidro);
const gEl = A.guardar("ordem", "estrutural", "elemento", { nome: "Vidro", descricao: "Reflexos.", valores: { cor: "#9ad1d4", forteContra: ["morte"], permiteAfinidade: true } });
t.ok("Elemento guardado: coluna \"elemento\", chave hbe-, cor e relação", gEl.ok && gEl.registro.tipo === "elemento" && /^hbe-vidro-/.test(gEl.registro.modelo.def.chave) && gEl.registro.modelo.def.forteContra[0] === "morte");
const renomeado = A.guardar("ordem", "estrutural", "elemento", { nome: "Vidro Negro", valores: gEl.registro.modelo.def, modeloAnterior: gEl.registro.modelo });
t.ok("renomear mantém a chave (referências não quebram)", renomeado.registro.modelo.def.chave === gEl.registro.modelo.def.chave);
const arqEl = G.RAMAValidacao.importado(JSON.parse(JSON.stringify(G.RAMAValidacao.exportar(G.RAMAValidacao.tipoDeExportacao(gEl.registro), gEl.registro))));
t.ok("exportar e importar o Elemento: mesma chave", arqEl.ok && arqEl.dados.modelo.def.chave === gEl.registro.modelo.def.chave, JSON.stringify(arqEl.ok ? arqEl.dados.modelo : arqEl));
const defSemChave = copia(vig); delete defSemChave.chave; delete defSemChave.homebrewId;
const gCl = A.guardar("ordem", "estrutural", "classe", { nome: "Vigilante", valores: {}, classe: defSemChave });
t.ok("Classe guardada: coluna \"classe\" e a definição inteira", gCl.ok && gCl.registro.tipo === "classe" && gCl.registro.modelo.def.progressao.length === 20);
const arqCl = G.RAMAValidacao.importado(JSON.parse(JSON.stringify(G.RAMAValidacao.exportar(G.RAMAValidacao.tipoDeExportacao(gCl.registro), gCl.registro))));
t.ok("exportar e importar a Classe: tabelas e recursos voltam", arqCl.ok && arqCl.dados.modelo.def.pvPorNex.base === 5 && arqCl.dados.modelo.def.progressao.length === 20);
const daBib = H.deRegistro(Object.assign({}, gCl.registro, { id: "a1b2c3d4-sintetico" }));
t.ok("da biblioteca para a ficha: a mesma versão gera a mesma chave", daBib.tipo === "classe" && daBib.def.chave === H.deRegistro(Object.assign({}, gCl.registro, { id: "a1b2c3d4-sintetico" })).def.chave);
t.ok("pacote: Classe de Ordem só em pacote de Ordem", A.compativelComPacote(gCl.registro, "ordem").ok && !A.compativelComPacote(gCl.registro, "tormenta20").ok);

/* ===================== v9.9: Origem e Trilha ===================== */
t.grupo("Origem Homebrew · definição e motor");
const P = G.RAMAOrdemPoderes;
const orgBruta = { nome: "Vidraceiro", homebrewId: "e5f6a7b8-sintetico", pericias: ["profissao", "percepcao"], poder: "Olho Treinado", resumo: "Percebe rachaduras e reflexos.", efeitos: [{ tipo: "defesa", valor: 1 }, { tipo: "pvPorNex", valor: 1 }, { tipo: "inventado", valor: 9 }, { tipo: "bonusPericia", valor: 2, pericias: ["percepcao"] }] };
const vidr = H.normalizarOrigem(orgBruta);
t.ok("chave versionada hbo-<id>-<hash>", /^hbo-e5f6a7b8-[a-z0-9]+$/.test(vidr.chave));
t.ok("só efeitos que o motor já calcula (o inventado sai)", vidr.efeitos.map((e) => e.tipo).join() === "defesa,pvPorNex,bonusPericia" && vidr.automacao === "calculo");
t.ok("fonte Homebrew: nunca bloqueada por suplemento, referência \"Homebrew\"", vidr.fonte === "HOMEBREW" && C.fonteLiberada(vidr) && C.referencia(vidr) === "Homebrew");
const fOrg = (extra) => R.normalizar(Object.assign({ classe: "combatente", origem: vidr.chave, nex: 10, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 }, homebrew: { origens: { [vidr.chave]: vidr } } }, extra || {}));
const oOrg = fOrg();
const oAcad = R.normalizar({ classe: "combatente", origem: "academico", nex: 10, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 } });
t.ok("a origem Homebrew sobrevive à normalização, com a cópia", oOrg.origem === vidr.chave && oOrg.homebrew.origens[vidr.chave].poder === "Olho Treinado");
t.iguais("efeitos na conta: +1 Defesa e +1 PV por marco (NEX 10% = 2 marcos)", [R.calcular(oOrg).defesa.total - R.calcular(oAcad).defesa.total, R.calcular(oOrg).pv.total - R.calcular(oAcad).pv.total], [1, 2]);
t.ok("a origem entra nas listas de escolha (origensDisponiveis)", C.origensDisponiveis().some((x) => x.chave === vidr.chave) && C.ORIGENS.every((x) => !x.homebrew));
const outra = H.normalizarOrigem(Object.assign(copia(orgBruta), { efeitos: [] }));
t.ok("sem efeito: informativa, outra versão, outra chave", outra.automacao === "informacao" && outra.chave !== vidr.chave);
const semCopia = R.normalizar({ classe: "combatente", origem: outra.chave, nex: 5, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 } });
t.ok("sem cópia na ficha mas desconhecida do catálogo: some (nada inventado)", semCopia.origem === "");
C.registrarOrigemHomebrew(outra);
const embutida = R.normalizar({ classe: "combatente", origem: outra.chave, nex: 5, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 } });
t.ok("escolhida de uma lista da biblioteca: a normalização embute a cópia", embutida.origem === outra.chave && embutida.homebrew.origens[outra.chave].nome === "Vidraceiro");
t.ok("as opções da origem: escolher N entre uma lista", H.normalizarOrigem({ nome: "X", periciasAEscolher: 2, periciasOpcoes: ["luta", "pontaria", "fortitude"] }).periciasOpcoes.length === 3 && !("periciasOpcoes" in H.normalizarOrigem({ nome: "X", periciasAEscolher: 2, periciasOpcoes: ["luta"] })));

t.grupo("Trilha Homebrew · definição e motor");
const trBruta = { nome: "Lapidador", homebrewId: "c9d0e1f2-sintetico", classe: "combatente", resumo: "Corta o Outro Lado.", requisitos: [{ tipo: "treinado", pericia: "profissao" }],
  poderes: [{ nex: 10, nome: "Primeiro Corte", resumo: "x", efeitos: [{ tipo: "pvFixo", valor: 3 }] }, { nex: 40, nome: "Faceta", efeitos: [{ tipo: "defesa", valor: 1 }] }, { nex: 65, nome: "Brilho" }, { nex: 99, nome: "Diamante" }] };
const lap = H.normalizarTrilha(trBruta);
t.ok("chave versionada hbt-, classe, requisito e os 4 poderes em 10/40/65/99", /^hbt-c9d0e1f2-/.test(lap.chave) && lap.classe === "combatente" && lap.requisitos[0].pericia === "profissao" && lap.poderes.map((p) => p.nex).join() === "10,40,65,99");
const fTr = (nex, extra) => R.normalizar(Object.assign({ classe: "combatente", origem: "academico", trilha: lap.chave, nex: nex, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 }, pericias: { profissao: "treinado" }, homebrew: { trilhas: { [lap.chave]: lap } } }, extra || {}));
const t10 = fTr(10), t40 = fTr(40);
const semTr = (nex) => R.normalizar({ classe: "combatente", origem: "academico", nex: nex, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 }, pericias: { profissao: "treinado" } });
t.ok("a trilha sobrevive à normalização, com a cópia", t10.trilha === lap.chave && t10.homebrew.trilhas[lap.chave].poderes.length === 4);
t.ok("os poderes viram habilidades de trilha (referência Homebrew)", P.habilidadesDaTrilha(lap.chave).length === 4 && P.referencia(P.habilidadesDaTrilha(lap.chave)[0]) === "Homebrew");
t.iguais("NEX 10%: Primeiro Corte dá +3 PV; ainda sem a Faceta", [R.calcular(t10).pv.total - R.calcular(semTr(10)).pv.total, R.calcular(t10).defesa.total - R.calcular(semTr(10)).defesa.total], [3, 0]);
t.iguais("NEX 40%: e a Faceta dá +1 Defesa", R.calcular(t40).defesa.total - R.calcular(semTr(40)).defesa.total, 1);
t.ok("aparece entre as trilhas do Combatente (vaga de Trilha)", C.trilhasDaClasse("combatente", t10).some((x) => x.chave === lap.chave) && !C.trilhasDaClasse("ocultista").some((x) => x.chave === lap.chave));
const oc = R.normalizar({ classe: "ocultista", origem: "academico", trilha: lap.chave, nex: 10, atributos: { agi: 1, for: 1, int: 2, pre: 2, vig: 1 }, homebrew: { trilhas: { [lap.chave]: lap } } });
t.ok("numa ficha de outra classe, a trilha não serve (vínculo quebrado some)", oc.trilha === "");
const vigT = H.normalizarClasse(Object.assign(copia(bruto), { trilhasDe: "combatente" }));
const hbTr = R.normalizar({ classe: vigT.chave, origem: "academico", trilha: lap.chave, nex: 10, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 }, homebrew: { classes: { [vigT.chave]: vigT }, trilhas: { [lap.chave]: lap } } });
const hbOf = R.normalizar({ classe: vigT.chave, origem: "academico", trilha: "guerreiro", nex: 10, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 }, homebrew: { classes: { [vigT.chave]: vigT } } });
t.ok("classe Homebrew com \"trilhas do Combatente\": a trilha Homebrew e a oficial ficam (antes sumiam)", hbTr.trilha === lap.chave && hbOf.trilha === "guerreiro");
const proj = copia(R.normalizar({ classe: "combatente", origem: "academico", nex: 10, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 }, pericias: { profissao: "treinado" } }));
delete proj.homebrew;
t.ok("embutir: a escolha (vaga, Ramificação) leva a cópia", H.embutir(proj, lap.chave) && proj.homebrew.trilhas[lap.chave].nome === "Lapidador");

t.grupo("Origem e Trilha · biblioteca, arquivo e pacote");
const limpa = (d) => { const x = copia(d); ["chave", "homebrewId", "homebrew", "fonte", "pagina", "nome", "descricao"].forEach((k) => delete x[k]); return x; };
const gOr = A.guardar("ordem", "estrutural", "origem", { nome: "Vidraceiro", descricao: "Trabalhava com vidro.", valores: {}, def: limpa(vidr) });
t.ok("Origem guardada: coluna \"origem\", grupo estrutural", gOr.ok && gOr.registro.tipo === "origem" && gOr.registro.modelo.grupo === "estrutural" && gOr.registro.modelo.def.poder === "Olho Treinado");
const dbOr = H.deRegistro(Object.assign({}, gOr.registro, { id: "e5f6a7b8-sintetico" }));
t.ok("da biblioteca: o texto do poder não vira a descrição", dbOr.tipo === "origem" && dbOr.def.resumo === "Percebe rachaduras e reflexos." && dbOr.def.descricao === "Trabalhava com vidro.");
const arqOr = G.RAMAValidacao.importado(JSON.parse(JSON.stringify(G.RAMAValidacao.exportar(G.RAMAValidacao.tipoDeExportacao(gOr.registro), gOr.registro))));
t.ok("exportar e importar a Origem: perícias, poder e efeitos voltam", arqOr.ok && arqOr.dados.modelo.def.pericias.join() === "profissao,percepcao" && arqOr.dados.modelo.def.efeitos.length === 3, JSON.stringify(arqOr.ok ? arqOr.dados.modelo : arqOr));
const lapL = limpa(lap); delete lapL.resumo;
const gTr = A.guardar("ordem", "estrutural", "trilha", { nome: "Lapidador", descricao: "Corta o Outro Lado.", valores: {}, def: lapL });
t.ok("Trilha guardada: coluna \"trilha\"", gTr.ok && gTr.registro.tipo === "trilha" && gTr.registro.modelo.def.poderes.length === 4);
const arqTr = G.RAMAValidacao.importado(JSON.parse(JSON.stringify(G.RAMAValidacao.exportar(G.RAMAValidacao.tipoDeExportacao(gTr.registro), gTr.registro))));
t.ok("exportar e importar a Trilha: classe, requisito e poderes voltam", arqTr.ok && arqTr.dados.modelo.def.classe === "combatente" && arqTr.dados.modelo.def.poderes[1].efeitos[0].tipo === "defesa" && arqTr.dados.modelo.def.requisitos.length === 1);
t.ok("da biblioteca, a Trilha tem o resumo pela descrição", H.deRegistro(Object.assign({}, gTr.registro, { id: "x" })).def.resumo === "Corta o Outro Lado.");
t.ok("pacote: Origem e Trilha de Ordem só em pacote de Ordem", A.compativelComPacote(gOr.registro, "ordem").ok && !A.compativelComPacote(gTr.registro, "vampiro").ok);
t.ok("o resumo da lista diz o essencial", /2 perícias/.test(A.resumo(gOr.registro)) && /para Combatente/.test(A.resumo(gTr.registro)));

/* ===================== v9.15: atualizar a versão de uma cópia ===================== */
t.grupo("Ordem Homebrew · atualizar a cópia para a versão da biblioteca");
const fVer = R.normalizar({ classe: "combatente", origem: vidr.chave, trilha: lap.chave, nex: 40, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 }, pericias: { profissao: "treinado" }, homebrew: { origens: { [vidr.chave]: vidr }, trilhas: { [lap.chave]: lap } } });
t.iguais("as cópias da ficha", H.copiasDaFicha(fVer).map((c) => c.tipo + ":" + c.homebrewId.slice(0, 8)), ["origem:e5f6a7b8", "trilha:c9d0e1f2"]);
const vidrNova = H.normalizarOrigem(Object.assign(copia(orgBruta), { efeitos: [{ tipo: "defesa", valor: 3 }] }));
const lapNova = H.normalizarTrilha(Object.assign(copia(trBruta), { poderes: [{ nex: 10, nome: "Primeiro Corte", efeitos: [{ tipo: "pvFixo", valor: 6 }] }, { nex: 40, nome: "Faceta" }, { nex: 65, nome: "Brilho" }, { nex: 99, nome: "Diamante" }] }));
const novasO = H.versoesNovas(fVer, { origens: [vidrNova], trilhas: [lapNova], classes: [] });
t.ok("versões novas: origem e trilha do mesmo registro, com outra chave", novasO.length === 2 && novasO[0].def.chave === vidrNova.chave && novasO[1].def.chave === lapNova.chave);
const fAtu = copia(fVer);
novasO.forEach((n) => H.atualizarVersao(fAtu, n));
const fAtu2 = R.normalizar(fAtu);
t.ok("atualizada: chaves novas na ficha e nas cópias; as antigas saem", fAtu2.origem === vidrNova.chave && fAtu2.trilha === lapNova.chave && fAtu2.homebrew.origens[vidrNova.chave] && !fAtu2.homebrew.origens[vidr.chave] && !fAtu2.homebrew.trilhas[lap.chave]);
t.iguais("os números seguem a versão nova: Defesa +3 no lugar de +1 e da Faceta (+1); sem o +1 PV por marco (−8 em NEX 40%) e Primeiro Corte +6 em vez de +3", [R.calcular(fAtu2).defesa.total - R.calcular(fVer).defesa.total, R.calcular(fAtu2).pv.total - R.calcular(fVer).pv.total], [1, -5]);

/* ===================== v9.16: escolha de perícia nos poderes ===================== */
t.grupo("Ordem Homebrew · escolha de perícia no poder (trilha e origem)");
t.iguais("escolhaDoPoder: modo, lista e bônus (lista de uma perícia vira qualquer)", [H.escolhaDoPoder({ modo: "treinarOuBonus", entre: ["diplomacia", "enganacao", "inventada"], valor: 9 }), H.escolhaDoPoder({ modo: "treinar", entre: ["luta"] }), H.escolhaDoPoder({ modo: "x" })],
  [{ modo: "treinarOuBonus", entre: ["diplomacia", "enganacao"], valor: 5 }, { modo: "treinar", entre: [] }, null]);
const trEsc = H.normalizarTrilha(Object.assign(copia(trBruta), { homebrewId: "e1e1e1e1-sintetico", requisitos: [], poderes: [{ nex: 10, nome: "Lábia de Vidro", escolha: { modo: "treinarOuBonus", entre: ["diplomacia", "enganacao"], valor: 2 } }, { nex: 40, nome: "B" }, { nex: 65, nome: "C" }, { nex: 99, nome: "D" }] }));
const fEsc = R.normalizar({ classe: "combatente", origem: "academico", trilha: trEsc.chave, nex: 10, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 }, homebrew: { trilhas: { [trEsc.chave]: trEsc } } });
const habEsc = P.habilidadesDaTrilha(trEsc.chave)[0];
t.ok("o poder vira habilidade de trilha com a opção \"Perícia\" (entre Diplomacia e Enganação)", habEsc.opcoes.length === 1 && habEsc.opcoes[0].entre.join() === "diplomacia,enganacao" && habEsc.efeitos.some((e) => e.tipo === "treinarOuBonus" && e.opcao === "pericia"));
const vEsc = E.vagas(fEsc).filter((v) => (v.rotulo || "").indexOf("Lábia de Vidro") >= 0 || v.beneficio === trEsc.chave + "-p10")[0];
t.ok("a Progressão pede a escolha (vaga de opção do poder)", !!vEsc, JSON.stringify(E.vagas(fEsc).map((v) => v.id + ":" + v.rotulo)).slice(0, 400));
const okDip = vEsc ? E.simular(fEsc, vEsc, { valor: "", opcoes: { pericia: "diplomacia" } }, null).avaliacao.valido : false;
const okLuta = vEsc ? E.simular(fEsc, vEsc, { valor: "", opcoes: { pericia: "luta" } }, null).avaliacao.valido : true;
t.ok("só vale perícia da lista (Diplomacia sim; Luta não)", okDip && !okLuta);
if (vEsc) E.registrar(fEsc, vEsc, { valor: "", opcoes: { pericia: "diplomacia" } });
const grauDip = E.estado(fEsc).graus ? E.estado(fEsc).graus.diplomacia : (R.bonusDePericia(fEsc, "diplomacia", []).total > 0 ? 1 : 0);
t.ok("escolhida Diplomacia: fica treinado", grauDip >= 1 || /reinad/.test(JSON.stringify(R.bonusDePericia(fEsc, "diplomacia", []))), String(grauDip));

const orgEsc = H.normalizarOrigem(Object.assign(copia(orgBruta), { homebrewId: "f2f2f2f2-sintetico", efeitos: [], escolhaHb: { modo: "bonus", valor: 2 } }));
t.ok("origem: a escolha vira escolhas + efeitosEscolha (formato das do livro)", orgEsc.escolhas[0].chave === "pericia" && orgEsc.efeitosEscolha[0].tipo === "bonusPericia" && orgEsc.automacao === "calculo" && /Escolha \(na Progressão\): \+2 numa perícia à escolha/.test(H.previaOrigem(orgEsc).join(" ")));
const fOE = R.normalizar({ classe: "combatente", origem: orgEsc.chave, nex: 5, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 }, homebrew: { origens: { [orgEsc.chave]: orgEsc } } });
const vOE = E.vagas(fOE).filter((v) => v.id === "b.origem." + orgEsc.chave)[0];
t.ok("a Progressão pede a perícia da origem", !!vOE);
const antesOE = R.bonusDePericia(fOE, "investigacao", []).total;
if (vOE) E.registrar(fOE, vOE, { valor: "", opcoes: { pericia: "investigacao" } });
t.iguais("escolhida Investigação: +2 na conta", R.bonusDePericia(fOE, "investigacao", []).total - antesOE, 2);

t.grupo("Classe Homebrew · Mundano e Sobrevivente viram agente (v9.23)");
{
  const P = G.RAMAOrdemPoderes;
  const forma = (g) => ({ pv: g.pv, pe: g.pe, san: g.san, pares: g.pericias.pares.map((p) => p.slice().sort().join("|")).sort(), fixas: g.pericias.fixas.slice().sort(), livres: g.pericias.livres, prof: g.proficiencias.slice().sort() });
  ["mundano", "sobrevivente"].forEach((de) => {
    const dif = ["combatente", "especialista", "ocultista"].filter((k) => JSON.stringify(forma(C.ganhosDeTransicao(C.classe(k), de))) !== JSON.stringify(forma(C.TRANSICOES[de].classes[k])));
    t.ok("a conta reproduz a tabela do livro nas três classes (" + de + ")", !dif.length, dif.map((k) => k + ": " + JSON.stringify(forma(C.ganhosDeTransicao(C.classe(k), de)))).join("; "));
  });
  C.registrarClasseHomebrew(vig);
  const gm = C.TRANSICOES.mundano.classes[vig.chave], gs = C.TRANSICOES.sobrevivente.classes[vig.chave];
  t.iguais("Vigilante, de Mundano: +10 PV, +2 PE, +2 SAN (o que falta para o novato)", [gm.pv, gm.pe, gm.san], [10, 2, 2]);
  t.iguais("Vigilante, de Sobrevivente: 4 PV, 1 PE e 4 SAN a menos, nunca abaixo de 0", [gs.pv, gs.pe, gs.san], [6, 1, 0]);
  const tre = P.treinamento("mundano", vig.chave);
  t.ok("o treinamento existe, com as perícias da classe e a marca de Homebrew", tre && tre.homebrew && tre.opcoes.some((o) => o.chave === "par0") && /Vigilante/.test(tre.nome), JSON.stringify(tre && tre.opcoes));
  const atr = { agi: 1, for: 2, int: 1, pre: 2, vig: 2 };
  const om = R.normalizar({ classe: "mundano", origem: "academico", atributos: atr });
  const rt = E.transicionar(om, vig.chave, { id: "tr-hb-m" });
  H.embutir(om, vig.chave);
  const om2 = R.normalizar(JSON.parse(JSON.stringify(om)));
  t.ok("Mundano → Vigilante: classe, NEX 5%, trajetória e a cópia na ficha", rt.ok && om2.classe === vig.chave && om2.nex === 5 && om2.trajetoria[0].para === vig.chave && !!om2.homebrew.classes[vig.chave], JSON.stringify(rt.ok ? om2.trajetoria : rt));
  t.iguais("  recursos = os de um Vigilante novato (18 + Vig 2, 3 + Pre 2, 10)", [R.calcular(om2).pv.total, R.calcular(om2).pe.total, R.calcular(om2).san.total], [20, 5, 10]);
  const ids = E.vagas(om2).map((v) => v.id);
  t.ok("  o ponto de atributo e o treinamento ficam em Falta decidir", ids.indexOf("t.atributo") >= 0 && ids.indexOf("t.treinamento") >= 0, ids.join(","));
  const os = R.normalizar({ classe: "sobrevivente", estagio: 2, origem: "academico", atributos: atr });
  const pvS = R.calcular(os).pv.total, peS = R.calcular(os).pe.total;
  const rs = E.transicionar(os, vig.chave, { id: "tr-hb-s" });
  H.embutir(os, vig.chave);
  const os2 = R.normalizar(JSON.parse(JSON.stringify(os)));
  t.ok("Sobrevivente → Vigilante: +6 PV e +1 PE sobre o que tinha, sem ponto de atributo", rs.ok && R.calcular(os2).pv.total === pvS + 6 && R.calcular(os2).pe.total === peS + 1 && E.vagas(os2).every((v) => v.id !== "t.atributo"), [pvS, R.calcular(os2).pv.total, peS, R.calcular(os2).pe.total].join(","));
}

t.grupo("Classe Homebrew · conjura rituais como o Ocultista (v9.24)");
{
  t.ok("sem a marca, a definição não ganha a tabela (a chave das classes de antes não muda)", !("circuloPorNex" in vig) && H.normalizarClasse(copia(bruto)).chave === vig.chave);
  const doOc = H.modeloDeOficial("ocultista");
  t.iguais("partir do Ocultista traz os círculos dele", H.normalizarClasse(doOc).circuloPorNex.map((f) => f.nex), [5, 25, 55, 85]);
  t.iguais("círculos fora de ordem ou sem o anterior saem pela regra", H.circulosPorNex([{ nex: 10, circulo: 1 }, { nex: 5, circulo: 2 }]), [{ nex: 10, circulo: 1 }]);
  t.iguais("  e o 3º sem o 2º não entra", H.circulosPorNex([{ nex: 5, circulo: 1 }, { nex: 40, circulo: 3 }]), [{ nex: 5, circulo: 1 }]);
  t.ok("  NEX que não é marco é recusado", H.circulosPorNex([{ nex: 7, circulo: 1 }]) === null);
  const mago = H.normalizarClasse(Object.assign(copia(bruto), { nome: "Arcanista", homebrewId: "e5e5e5e5-sintetico", circuloPorNex: [{ nex: 5, circulo: 1 }, { nex: 30, circulo: 2 }] }));
  t.ok("a marca muda a chave (é outra versão)", mago.chave !== H.normalizarClasse(Object.assign(copia(bruto), { nome: "Arcanista", homebrewId: "e5e5e5e5-sintetico" })).chave);
  t.ok("a prévia diz em que NEX cada círculo abre", /2º círculo em NEX 30%/.test(H.previa(mago).join(" ")));
  const fm = (nex) => R.normalizar({ classe: mago.chave, origem: "academico", nex, atributos: { agi: 1, for: 1, int: 1, pre: 2, vig: 2 }, homebrew: { classes: { [mago.chave]: mago } } });
  t.iguais("círculo máximo pelo NEX da tabela da mesa (5% → 1º, 25% → 1º, 30% → 2º)", [R.rituais(fm(5)).circuloMaximo, R.rituais(fm(25)).circuloMaximo, R.rituais(fm(30)).circuloMaximo], [1, 1, 2]);
  const AP = G.RAMAOrdemAprendizado;
  t.iguais("NEX 15%: os três iniciais e um ritual por avanço, como o Ocultista", E.concessoesDeRitual(fm(15)).map((c) => c.id), ["d1.rituaisIniciais", "d2.ritualClasse", "d3.ritualClasse"]);
  const d2 = E.concessoesDeRitual(fm(15)).filter((c) => c.id === "d2.ritualClasse")[0];
  t.ok("  rotulada como ritual de classe", d2 && d2.classeHomebrew && AP.rotuloDaConcessao(d2) === "Ritual de classe", JSON.stringify(d2));
  t.ok("a classe sem a marca não conjura", R.rituais(ficha({ nex: 30 })).circuloMaximo === 0 && E.concessoesDeRitual(ficha({ nex: 30 })).length === 0);
}

t.grupo("Elemento Homebrew · poderes, itens e maldições (v9.25)");
{
  for (const c of ["js/ordem/itens-dados.js", "js/ordem/itens.js"]) (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url)));
  const IT = G.RAMAOrdemItens;
  EL.registrar(vidro);
  const oc = (extra) => R.normalizar(Object.assign({ classe: "ocultista", origem: "academico", nex: 15, atributos: { agi: 1, for: 1, int: 2, pre: 2, vig: 1 } }, extra || {}));
  const o15 = oc();
  const vagaP = E.vagas(o15).filter((v) => v.id === "d3.poderClasse")[0];
  const sim = (valor, opcoes) => E.simular(copia(o15), vagaP, { valor, opcoes }, {}).avaliacao;
  t.ok("Especialista em Elemento aceita Vidro (a regra é genérica: +2 na DT dos rituais dele)", vagaP && sim("especialistaEmElemento", { elemento: vidro.chave }).valido, JSON.stringify(vagaP ? sim("especialistaEmElemento", { elemento: vidro.chave }) : E.vagas(o15).map((v) => v.id)));
  const gm = vagaP ? sim("dominadorDeElemento", { elemento: vidro.chave }) : null;
  t.ok("Dominador de Elemento (opressão do livro) recusa Vidro, com o motivo", gm && !gm.valido && /elementos do livro/.test(JSON.stringify(gm)), JSON.stringify(gm));
  t.ok("  e um texto qualquer continua inválido", vagaP && /elemento inválido/.test(JSON.stringify(sim("especialistaEmElemento", { elemento: "vidro" }))));
  const P = G.RAMAOrdemPoderes;
  const aceitam = ["especialistaEmElemento", "mestreEmElemento", "acostumadoAMaldicao", "aprenderRitual", "resistirAElemento", "cicatrizado"].filter((k) => (P.poder(k).opcoes || []).some((op) => op.tipo === "elemento" && op.aceitaHomebrew));
  const recusam = ["dominadorDeElemento", "graoMestreEmElemento", "serAmaldicoado", "serExperimentado", "serEscarificado"].filter((k) => P.poder(k) && (P.poder(k).opcoes || []).some((op) => op.tipo === "elemento" && op.aceitaHomebrew));
  t.ok("só os poderes de regra genérica aceitam Homebrew (seis); os de efeito por elemento do livro, não", aceitam.length === 6 && recusam.length === 0, aceitam.join(",") + " | " + recusam.join(","));
  const vagaE = { id: "d3.poderClasse", tipo: "poderClasse" };
  const semCopia = oc();
  E.registrar(semCopia, vagaP || vagaE, { valor: "especialistaEmElemento", opcoes: { elemento: vidro.chave } });
  t.ok("escolher Vidro num poder guarda a cópia do elemento na ficha", semCopia.homebrew && semCopia.homebrew.elementos && semCopia.homebrew.elementos[vidro.chave] && semCopia.homebrew.elementos[vidro.chave].nome === "Vidro");
  t.ok("  e o nome do poder diz o elemento", /Especialista em Vidro/.test(semCopia.escolhas[0].nome), semCopia.escolhas[0].nome);
  const pelaTela = oc();
  const rca = E.confirmarAquisicao(pelaTela, [], { tipo: "escolha", vaga: "d3.poderClasse", candidato: { valor: "especialistaEmElemento", opcoes: { elemento: vidro.chave } }, novos: [] }, {});
  t.ok("  pelo caminho da janela (confirmarAquisicao) a cópia também vem", rca.ok && pelaTela.homebrew && pelaTela.homebrew.elementos && !!pelaTela.homebrew.elementos[vidro.chave], JSON.stringify(rca));
  const rd = R.normalizar(Object.assign(copia(semCopia), {}));
  t.ok("  recarregada, a escolha e a cópia continuam", rd.escolhas[0].opcoes.elemento === vidro.chave && !!rd.homebrew.elementos[vidro.chave]);
  const comp = IT.opcoesDaEscolha({ tipo: "elemento", semMedo: true });
  t.ok("itens: Componentes, catalisador e afins oferecem Vidro (sem Medo quando o livro tira)", comp.some((o) => o.valor === vidro.chave && o.rotulo === "Vidro") && !comp.some((o) => o.valor === "medo"));
  t.ok("  uma escolha marcada só para os oficiais não oferece", !IT.opcoesDaEscolha({ tipo: "elemento", soOficiais: true }).some((o) => o.valor === vidro.chave));
  const CATI = IT.normalizarCatalogo(G.RAMAOrdemItensDados);
  const entComp = CATI.porId["op.paranormal.componentes"];
  const protecao = CATI.porId["op.maldicao.acessorio.protecao-elemental"];
  if (protecao) {
    const reg = IT.modificacaoParaItem(protecao, { escolha: vidro.chave });
    t.ok("maldição Proteção elemental contra Vidro: elemento e cópia no registro", reg.ok && reg.registro.elemento === vidro.chave && reg.registro.elementosHomebrew[vidro.chave].nome === "Vidro" && /Vidro/.test(reg.registro.nome), JSON.stringify(reg));
    const itemM = G.RAMAOrdemInventario.normalizarDados({ grupo: "paranormal", modificacoes: [reg.registro] }, "item");
    const m0 = (itemM.modificacoes || [])[0];
    t.ok("  a ficha guarda a maldição de Vidro (com a cópia)", m0 && m0.elemento === vidro.chave && m0.elementosHomebrew && m0.elementosHomebrew[vidro.chave], JSON.stringify(itemM.modificacoes));
    t.ok("  sem preço de maldição do livro para Vidro (tabela só dos oficiais)", !IT.PRECO_DA_MALDICAO[vidro.chave]);
  } else t.ok("catálogo de itens com porId", false, Object.keys(IT).join(","));
  if (entComp) {
    const inst = IT.paraInventario(entComp, { escolha: vidro.chave });
    t.ok("Componentes ritualísticos de Vidro: o item leva o elemento e a cópia", inst.ok !== false && JSON.stringify(inst).indexOf(vidro.chave) >= 0 && /Vidro/.test(JSON.stringify(inst)), JSON.stringify(inst).slice(0, 300));
  }
}

t.grupo("Elemento Homebrew · origens Exorcizado e Ferido por Ritual (v9.28)");
{
  EL.registrar(vidro);
  const base = (origem) => R.normalizar({ classe: "combatente", origem, nex: 5, atributos: { agi: 1, for: 1, int: 1, pre: 1, vig: 2 }, homebrew: { elementos: { [vidro.chave]: vidro } } });
  const ex = base("exorcizado");
  const vEx = E.vagas(ex).filter((v) => v.id === "b.origem.exorcizado")[0];
  const simEx = vEx ? E.simular(copia(ex), vEx, { valor: "", opcoes: { elemento: vidro.chave } }, {}).avaliacao : null;
  t.ok("Exorcizado aceita Vidro (RD 5 contra o elemento: regra genérica)", simEx && simEx.valido, JSON.stringify(simEx || E.vagas(ex).map((v) => v.id)));
  if (vEx) E.registrar(ex, vEx, { valor: "", opcoes: { elemento: vidro.chave } });
  const rdEx = R.resistencias ? R.resistencias(ex) : null;
  const linha = rdEx ? JSON.stringify(rdEx) : "";
  t.ok("  e a RD 5 contra Vidro entra na conta", rdEx && linha.indexOf(vidro.chave) >= 0 && /Vidro/.test(linha), linha.slice(0, 300));
  const fr = base("feridoPorRitual");
  const vFr = E.vagas(fr).filter((v) => v.id === "b.origem.feridoPorRitual")[0];
  const simFr = vFr ? E.simular(copia(fr), vFr, { valor: "", opcoes: { elemento: vidro.chave } }, {}).avaliacao : null;
  t.ok("Ferido por Ritual recusa Vidro (perícia por elemento é tabela do livro)", simFr && !simFr.valido && /elementos do livro/.test(JSON.stringify(simFr)), JSON.stringify(simFr));
}

t.grupo("Poder paranormal Homebrew · nas vagas de poder paranormal");
{
  const P = G.RAMAOrdemPoderes, A = G.RAMAHomebrewAdaptadores;
  const brutoPp = { nome: "Couraça de Ossos", homebrewId: "pp000001-sintetico", elemento: "morte", requisitoElemento: 0, resumo: "Ossos cobrem a pele.", afinidade: "A Defesa sobe mais.", efeitos: [{ tipo: "defesa", valor: 2 }], efeitosAfinidade: [{ tipo: "defesa", valor: 1 }] };
  const pp = H.normalizarPoder(brutoPp);
  t.ok("a chave é versionada (hbpp-<id>-<hash>)", /^hbpp-pp000001-[a-z0-9]+$/.test(pp.chave), pp.chave);
  t.ok("mudar a definição muda a chave", H.normalizarPoder(Object.assign(copia(brutoPp), { resumo: "Outro texto." })).chave !== pp.chave);
  t.ok("sem elemento, não há requisito nem afinidade", (() => { const x = H.normalizarPoder(Object.assign(copia(brutoPp), { elemento: "" , requisitoElemento: 2 })); return x.requisitoElemento === 0 && x.afinidade === "" && x.efeitosAfinidade.length === 0; })());
  const reg = { id: "pp000001-sintetico", nome: "Couraça de Ossos", tipo: "habilidade", modelo: { sistema: "ordem", grupo: "habilidade", subtipo: "poderParanormal", def: Object.assign({}, brutoPp) } };
  const x = H.deRegistro(reg);
  t.ok("da biblioteca: o registro vira a definição do poder", x && x.tipo === "poder" && x.def.chave === pp.chave, JSON.stringify(x && x.def && x.def.chave));
  const g = A.guardar("ordem", "habilidade", "poderParanormal", { nome: "Couraça de Ossos", descricao: pp.resumo, valores: {}, def: Object.assign({}, brutoPp) });
  t.ok("o adaptador grava o subtipo com a definição inteira", g.ok && g.registro.modelo.subtipo === "poderParanormal" && g.registro.modelo.def.efeitos.length === 1, JSON.stringify(g.erro || ""));
  t.ok("e o destino na ficha é Nativo (vagas de poder paranormal)", A.destinoNaFicha(Object.assign({}, g.registro), "ordem").modo === "nativo");
  P.registrarParanormalHomebrew(pp);
  t.ok("registrado, é um poder paranormal do motor", P.poder(pp.chave) && P.poder(pp.chave).tipo === "paranormal" && P.poder(pp.chave).elemento === "morte");
  const o = R.normalizar({ classe: "combatente", origem: "academico", nex: 15, atributos: { agi: 1, for: 2, int: 1, pre: 1, vig: 2 } });
  t.ok("aparece entre os candidatos de Transcender, com os do livro", E.candidatosParanormais(o, "d3.poderClasse", {}).some((c) => c.entrada.chave === pp.chave) && E.candidatosParanormais(o, "d3.poderClasse", {}).some((c) => c.entrada.chave === "encararAMorte"));
  const vaga = E.vagas(o).filter((v) => v.id === "d3.poderClasse")[0];
  const esc = { valor: "transcender", opcoes: { poder: { valor: pp.chave, opcoes: {} } } };
  const sim = E.simular(copia(o), vaga, esc, {}).avaliacao;
  t.ok("Transcender com o poder Homebrew é válido", sim && sim.valido, JSON.stringify(sim));
  const antes = R.calcular(o).defesa.total;
  E.registrar(o, vaga, esc);
  t.ok("ao escolher, a ficha guarda a cópia do poder", o.homebrew && o.homebrew.poderes && o.homebrew.poderes[pp.chave] && o.homebrew.poderes[pp.chave].nome === "Couraça de Ossos", JSON.stringify(o.homebrew));
  t.iguais("e o efeito entra na conta (+2 Defesa)", R.calcular(o).defesa.total - antes, 2);
  const re = R.normalizar(copia(o));
  t.ok("recarregar a ficha mantém a cópia e o efeito", re.homebrew.poderes[pp.chave] && R.calcular(re).defesa.total - antes === 2);
  const req = H.normalizarPoder({ nome: "Sangue Fervente", homebrewId: "pp000002-sintetico", elemento: "sangue", requisitoElemento: 1, resumo: "Pede Sangue 1." });
  P.registrarParanormalHomebrew(req);
  const o2 = R.normalizar({ classe: "combatente", origem: "academico", nex: 15, atributos: { agi: 1, for: 2, int: 1, pre: 1, vig: 2 } });
  const simReq = E.simular(copia(o2), E.vagas(o2).filter((v) => v.id === "d3.poderClasse")[0], { valor: "transcender", opcoes: { poder: { valor: req.chave, opcoes: {} } } }, {}).avaliacao;
  t.ok("o requisito \u201cSangue 1\u201d é conferido (sem poder de Sangue: recusado)", simReq && !simReq.valido, JSON.stringify(simReq));
  EL.registrar(vidro);
  const ppV = H.normalizarPoder({ nome: "Estilhaço", homebrewId: "pp000003-sintetico", elemento: vidro.chave, resumo: "Cacos." });
  t.ok("aceita elemento Homebrew", ppV.elemento === vidro.chave);
  P.registrarParanormalHomebrew(ppV);
  const o3 = R.normalizar({ classe: "combatente", origem: "academico", nex: 15, atributos: { agi: 1, for: 2, int: 1, pre: 1, vig: 2 } });
  E.registrar(o3, E.vagas(o3).filter((v) => v.id === "d3.poderClasse")[0], { valor: "transcender", opcoes: { poder: { valor: ppV.chave, opcoes: {} } } });
  t.ok("o poder de Vidro leva a cópia do elemento para a ficha", o3.homebrew.poderes[ppV.chave] && o3.homebrew.elementos[vidro.chave]);
  /* A versão com afinidade existe pelo texto OU pelos efeitos. */
  const OPC = G.RAMAOrdemOpcionais, F2 = G.RAMAFicha, V2 = G.RAMAValidacao;
  const variante = (id, mais) => { const x = H.normalizarPoder(Object.assign(copia(brutoPp), { homebrewId: id }, mais)); P.registrarParanormalHomebrew(x); return x; };
  const comTexto = variante("pp000011-sintetico", {}), semTexto = variante("pp000012-sintetico", { afinidade: "" });
  const soTexto = variante("pp000013-sintetico", { efeitosAfinidade: [] }), nada = variante("pp000014-sintetico", { afinidade: "", efeitosAfinidade: [] });
  const agente = () => R.normalizar({ classe: "combatente", origem: "academico", nex: 99, atributos: { agi: 1, for: 2, int: 1, pre: 1, vig: 2 }, afinidade: { elemento: "morte", nomeOutro: "", adiada: false } });
  const poe = (x, etapa, chave) => E.registrar(x, E.vagas(x).filter((v) => v.id === etapa)[0], { valor: "transcender", opcoes: { poder: { valor: chave, opcoes: {} } } });
  const zero = R.calcular(agente()).defesa.total, def = (x) => R.calcular(x).defesa.total - zero;
  for (const [nome, k, com] of [["com texto e efeitos", comTexto, 3], ["só com efeitos, sem texto", semTexto, 3], ["só com texto", soTexto, 2], ["sem afinidade cadastrada", nada, 2]]) {
    const x = agente(); poe(x, "d3.poderClasse", k.chave); const d1 = def(x); poe(x, "d12.poderClasse", "encararAMorte");
    t.iguais(`Couraça de Ossos ${nome}: antes e depois da afinidade`, [d1, def(x)], [2, com]);
    const a = E.estado(x, null).adquiridos.filter((y) => y.chave === k.chave)[0];
    t.iguais("  a marca acompanha o cadastro", !!a.comAfinidade, k !== nada);
    if (k !== nada) t.ok("  e a versão com afinidade se descreve", k === semTexto ? /\+1 em Defesa/.test(P.textoDaAfinidade(P.poder(k.chave))) : P.textoDaAfinidade(P.poder(k.chave)).indexOf("A Defesa sobe mais.") === 0, P.textoDaAfinidade(P.poder(k.chave)));
    else t.iguais("  e nada é inventado", P.textoDaAfinidade(P.poder(k.chave)), "");
  }
  for (const k of [comTexto, semTexto]) {
    const x = agente(); OPC.definir(x, "afinidadeSegundaEscolha", true);
    poe(x, "d3.poderClasse", k.chave); poe(x, "d12.poderClasse", "encararAMorte"); const uma = def(x);
    const cand = E.candidatosParanormais(x, "d15.poderClasse", null).find((c) => c.entrada.chave === k.chave);
    t.ok("com a regra ligada, a segunda escolha é oferecida", cand.disponivel && cand.segundaComAfinidade);
    poe(x, "d15.poderClasse", k.chave); const totais = [uma, def(x)];
    [false, true, false].forEach((v) => { OPC.definir(x, "afinidadeSegundaEscolha", v); totais.push(def(x)); });
    t.iguais("  uma aquisição +2, duas +3, e +3 ao desligar, ligar e desligar", totais, [2, 3, 3, 3, 3]);
    const ficha = F2.normalizarFicha({ tipoFicha: "ordem", nome: "Osso de Teste", ordem: x });
    const volta = V2.importado(JSON.parse(JSON.stringify(V2.exportar("personagem", ficha))));
    t.iguais("  reabrir, exportar e importar mantêm", [def(R.normalizar(copia(x))), volta.ok && def(volta.dados.ordem)], [3, 3]);
  }
  {
    const x = agente(); OPC.definir(x, "afinidadeSegundaEscolha", true); poe(x, "d3.poderClasse", nada.chave); poe(x, "d12.poderClasse", "encararAMorte");
    const cand = E.candidatosParanormais(x, "d15.poderClasse", null).find((c) => c.entrada.chave === nada.chave);
    t.ok("sem afinidade cadastrada, a segunda escolha não é oferecida, e diz por quê", !cand.disponivel && !cand.segundaComAfinidade && /não tem/.test(cand.motivos.join(" ")), cand.motivos.join(" "));
  }
  t.ok("a prévia do editor explica o padrão e a regra opcional", H.previaPoder(semTexto).some((l) => /\+1 em Defesa/.test(l)) && H.previaPoder(semTexto).some((l) => /sozinho/.test(l) && /Afinidade pela segunda escolha/.test(l)), H.previaPoder(semTexto).join(" | "));
  t.ok("as cópias do poder entram no painel de versões", H.copiasDaFicha(o).some((c) => c.tipo === "poder" && c.chave === pp.chave));
}

t.grupo("Trilha × Classe Homebrew · vínculo exclusivo nos dois sentidos");
{
  const IDC = "cl000001-sintetico";
  const base2 = Object.assign(copia(H.modeloDeOficial("combatente")), { nome: "Guardião", homebrewId: IDC, poderesDe: "combatente", trilhasDe: "", patentes: null });
  const gua = H.normalizarClasse(base2);
  C.registrarClasseHomebrew(gua);
  const poderesTr = [10, 40, 65, 99].map((n) => ({ nex: n, nome: "Passo " + n, resumo: "Texto.", efeitos: n === 10 ? [{ tipo: "defesa", valor: 1 }] : [] }));
  const exc = H.normalizarTrilha({ nome: "Vigília Eterna", homebrewId: "tr000001-sintetico", classe: "combatente", classeHomebrew: IDC, classeHomebrewNome: "Guardião", poderes: poderesTr });
  t.ok("a trilha exclusiva guarda o id do registro da classe, sem classe oficial", exc.classeHomebrew === IDC && exc.classe === "" && exc.classeHomebrewNome === "Guardião");
  t.ok("a prévia diz para quem ela é", /Só para a classe Homebrew Guardião/.test(H.previaTrilha(exc)[0]));
  C.registrarTrilhaHomebrew(exc);
  const fGua = (classe) => R.normalizar({ classe: classe.chave, origem: "academico", nex: 10, atributos: { agi: 1, for: 2, int: 1, pre: 1, vig: 2 }, homebrew: { classes: { [classe.chave]: classe }, trilhas: { [exc.chave]: exc } } });
  const o1 = fGua(gua);
  t.ok("aparece na vaga de Trilha da classe Homebrew dela", E.candidatosTrilha(o1, "d2.trilha", {}).some((c) => c.trilha.chave === exc.chave));
  const oComb = R.normalizar({ classe: "combatente", origem: "academico", nex: 10, atributos: { agi: 1, for: 2, int: 1, pre: 1, vig: 2 } });
  t.ok("e não aparece para o Combatente do livro", !E.candidatosTrilha(oComb, "d2.trilha", {}).some((c) => c.trilha.chave === exc.chave));
  const outra = H.normalizarClasse(Object.assign(copia(base2), { nome: "Outra", homebrewId: "cl000002-sintetico", trilhasDe: "combatente" }));
  C.registrarClasseHomebrew(outra);
  t.ok("nem para outra classe Homebrew (mesmo usando as trilhas do Combatente)", !C.trilhaServe(exc, outra.chave, null));
  const gua2 = H.normalizarClasse(Object.assign(copia(base2), { pvInicial: { base: 21, atributo: "vig" } }));
  C.registrarClasseHomebrew(gua2);
  t.ok("vale em qualquer versão da classe (chave nova, mesmo registro)", gua2.chave !== gua.chave && C.trilhaServe(exc, gua2.chave, null));
  const vaga = E.vagas(o1).filter((v) => v.id === "d2.trilha")[0];
  E.registrar(o1, vaga, { valor: exc.chave, opcoes: {} });
  const re = R.normalizar(copia(Object.assign({}, o1, { trilha: exc.chave })));
  t.ok("escolhida, a trilha fica na ficha ao recarregar", re.trilha === exc.chave, re.trilha);
  const livre = H.normalizarTrilha({ nome: "Rastro Livre", homebrewId: "tr000002-sintetico", classe: "especialista", poderes: poderesTr });
  C.registrarTrilhaHomebrew(livre);
  t.ok("uma classe sem a trilha na lista não a recebe", !C.trilhaServe(livre, gua.chave, null));
  const gua3 = H.normalizarClasse(Object.assign(copia(base2), { trilhasHomebrew: [livre.homebrewId, "id inválido!"] }));
  C.registrarClasseHomebrew(gua3);
  t.iguais("a classe guarda as trilhas Homebrew escolhidas (ids válidos)", gua3.trilhasHomebrew, [livre.homebrewId]);
  t.ok("e passa a oferecer a trilha escolhida, junto da exclusiva", C.trilhasDaClasse(gua3.chave).some((x) => x.chave === livre.chave) && C.trilhasDaClasse(gua3.chave).some((x) => x.chave === exc.chave));
  t.ok("a trilha livre continua valendo para a classe oficial dela", C.trilhasDaClasse("especialista").some((x) => x.chave === livre.chave));
}

t.grupo("Poder de classe Homebrew · exclusivo de uma Classe Homebrew, e a classe escolhe os seus");
{
  const P = G.RAMAOrdemPoderes, A = G.RAMAHomebrewAdaptadores;
  const IDC = "cl000010-sintetico";
  const baseC = Object.assign(copia(H.modeloDeOficial("combatente")), { nome: "Sentinela", homebrewId: IDC, poderesDe: "", trilhasDe: "", patentes: null });
  const sen = H.normalizarClasse(baseC);
  C.registrarClasseHomebrew(sen);
  const exc = H.normalizarPoderClasse({ nome: "Postura de Muralha", homebrewId: "pc000001-sintetico", classe: "combatente", classeHomebrew: IDC, classeHomebrewNome: "Sentinela", resumo: "Firme.", efeitos: [{ tipo: "defesa", valor: 2 }], grupoModular: "combate" });
  t.ok("o poder exclusivo guarda o id do registro da classe, sem classe oficial", /^hbpc-pc000001-/.test(exc.chave) && exc.classeHomebrew === IDC && exc.classe === "");
  t.ok("a prévia diz para quem ele é", /só da classe Homebrew Sentinela/.test(H.previaPoderClasse(exc)[0]));
  const reg = { id: "pc000001-sintetico", nome: "Postura de Muralha", tipo: "habilidade", modelo: { sistema: "ordem", grupo: "habilidade", subtipo: "poderClasse", def: { classeHomebrew: IDC, classeHomebrewNome: "Sentinela", resumo: "Firme.", efeitos: [{ tipo: "defesa", valor: 2 }], grupoModular: "combate" } } };
  const x = H.deRegistro(reg);
  t.ok("da biblioteca: o registro vira a definição", x && x.tipo === "poderClasse" && x.def.chave === exc.chave, JSON.stringify(x && x.def && x.def.chave) + " " + exc.chave);
  const g = A.guardar("ordem", "habilidade", "poderClasse", { nome: "Postura de Muralha", descricao: "Firme.", valores: {}, def: reg.modelo.def });
  t.ok("o adaptador grava o subtipo, com destino Nativo", g.ok && g.registro.modelo.subtipo === "poderClasse" && A.destinoNaFicha(g.registro, "ordem").modo === "nativo");
  P.registrarPoderClasseHomebrew(exc);
  const ficha15 = (cl) => R.normalizar({ classe: cl.chave || cl, origem: "academico", nex: 15, atributos: { agi: 1, for: 2, int: 1, pre: 1, vig: 2 }, homebrew: cl.chave ? { classes: { [cl.chave]: cl } } : undefined });
  const o = ficha15(sen);
  const cands = E.candidatosPoderClasse(o, "d3.poderClasse", {}).map((c) => c.entrada.chave);
  t.ok("aparece na vaga de Poder de classe da classe Homebrew dele", cands.indexOf(exc.chave) >= 0, cands.slice(-5).join(","));
  t.ok("e não aparece para o Combatente do livro", E.candidatosPoderClasse(ficha15("combatente"), "d3.poderClasse", {}).every((c) => c.entrada.chave !== exc.chave));
  const outra = H.normalizarClasse(Object.assign(copia(baseC), { nome: "Outra", homebrewId: "cl000011-sintetico", poderesDe: "combatente" }));
  C.registrarClasseHomebrew(outra);
  t.ok("nem para outra classe Homebrew (mesmo com os poderes do Combatente)", !P.pertenceAClasse(exc, outra.chave));
  const sen2 = H.normalizarClasse(Object.assign(copia(baseC), { pvInicial: { base: 22, atributo: "vig" } }));
  C.registrarClasseHomebrew(sen2);
  t.ok("vale em qualquer versão da classe", sen2.chave !== sen.chave && P.pertenceAClasse(exc, sen2.chave));
  const vaga = E.vagas(o).filter((v) => v.id === "d3.poderClasse")[0];
  const sim = E.simular(copia(o), vaga, { valor: exc.chave, opcoes: {} }, {}).avaliacao;
  t.ok("escolhê-lo é válido", sim && sim.valido, JSON.stringify(sim));
  const antes = R.calcular(o).defesa.total;
  E.registrar(o, vaga, { valor: exc.chave, opcoes: {} });
  t.ok("a ficha guarda a cópia do poder", o.homebrew.poderesClasse && o.homebrew.poderesClasse[exc.chave] && o.homebrew.poderesClasse[exc.chave].nome === "Postura de Muralha", JSON.stringify(o.homebrew));
  t.iguais("e o efeito entra na conta (+2 Defesa)", R.calcular(o).defesa.total - antes, 2);
  t.ok("recarregar mantém a cópia", R.normalizar(copia(o)).homebrew.poderesClasse[exc.chave]);
  t.iguais("o grupo da Evolução Modular é o escolhido", P.grupoModular(P.poder(exc.chave)), "combate");
  const comReq = H.normalizarPoderClasse({ nome: "Golpe Pesado Sintético", homebrewId: "pc000002-sintetico", classeHomebrew: IDC, requisitoAtributo: { atributo: "for", valor: 3 } });
  P.registrarPoderClasseHomebrew(comReq);
  const simReq = E.simular(copia(o), E.vagas(o).filter((v) => v.id === "d3.poderClasse")[0], { valor: comReq.chave, opcoes: {} }, {}).avaliacao;
  t.ok("o requisito For 3 é conferido (For 2: recusado)", simReq && !simReq.valido, JSON.stringify(simReq));
  const livre = H.normalizarPoderClasse({ nome: "Truque Livre", homebrewId: "pc000003-sintetico", classe: "especialista", resumo: "Livre." });
  P.registrarPoderClasseHomebrew(livre);
  t.ok("um poder livre vale para a classe oficial dele", P.pertenceAClasse(P.poder(livre.chave), "especialista") && !P.pertenceAClasse(P.poder(livre.chave), "combatente"));
  t.ok("e não para a classe Homebrew que não o escolheu", !P.pertenceAClasse(P.poder(livre.chave), sen.chave));
  const sen3 = H.normalizarClasse(Object.assign(copia(baseC), { poderesHomebrew: [livre.homebrewId, "inválido!"] }));
  C.registrarClasseHomebrew(sen3);
  t.iguais("a classe guarda os poderes Homebrew escolhidos (ids válidos)", sen3.poderesHomebrew, [livre.homebrewId]);
  const cands3 = P.poderesDeClasse(sen3.chave).map((p) => p.chave);
  t.ok("e oferece o escolhido, junto do exclusivo", cands3.indexOf(livre.chave) >= 0 && cands3.indexOf(exc.chave) >= 0);
}

t.grupo("Efeitos na conta: Esquiva, Bloqueio, Deslocamento, Atributo, SAN, limite de PE e resistência");
{
  const orgX = H.normalizarOrigem({ nome: "Sonda", homebrewId: "sondaefeitos1", pericias: ["luta"], poder: "Sondagem",
    efeitos: [{ tipo: "esquiva", valor: 2 }, { tipo: "bloqueio", valor: 3 }, { tipo: "atributo", atributo: "vig", valor: 1 }, { tipo: "sanFixo", valor: 4 }] });
  const orgY = H.normalizarOrigem({ nome: "Sonda 2", homebrewId: "sondaefeitos2", pericias: ["luta"], poder: "Sondagem 2",
    efeitos: [{ tipo: "deslocamento", valor: 3 }, { tipo: "limitePe", valor: 1 }, { tipo: "resistenciaDano", dano: "impacto", valor: 5 }] });
  t.ok("normalizados com os campos próprios (atributo, tipo de dano)", orgX.efeitos[2].atributo === "vig" && orgY.efeitos[2].dano === "impacto");
  t.ok("atributo sem atributo e resistência sem tipo saem", H.normalizarOrigem({ nome: "X", poder: "P", efeitos: [{ tipo: "atributo", valor: 1 }, { tipo: "resistenciaDano", valor: 5 }] }).efeitos.length === 0);
  t.ok("os efeitos de antes não mudam (nem a chave da definição)", JSON.stringify(H.normalizarOrigem({ nome: "Y", poder: "P", efeitos: [{ tipo: "defesa", valor: 2 }] }).efeitos) === '[{"tipo":"defesa","valor":2}]');
  C.registrarOrigemHomebrew(orgX); C.registrarOrigemHomebrew(orgY);
  const fx = (org) => R.normalizar({ classe: "combatente", origem: org, nex: 10, atributos: { agi: 2, for: 2, int: 1, pre: 1, vig: 2 }, homebrew: { origens: { [orgX.chave]: copia(orgX), [orgY.chave]: copia(orgY) } } });
  const a0 = fx("academico"), aX = fx(orgX.chave), aY = fx(orgY.chave);
  const c0 = R.calcular(a0), cX = R.calcular(aX), cY = R.calcular(aY);
  t.iguais("Esquiva +2, Bloqueio +3, SAN +4", [cX.esquiva.total - c0.esquiva.total, cX.bloqueio.total - c0.bloqueio.total, cX.san.total - c0.san.total], [2, 3, 4]);
  t.ok("Vigor +1 no valor do atributo (e na composição, com a origem)", R.atributo(aX, "vig") === 3 && R.composicaoDoAtributo(aX, "vig").parcelas.some((p) => p.rotulo === "Sondagem" && p.valor === 1));
  t.ok("  e o PV acompanha o Vigor", cX.pv.total > c0.pv.total);
  t.iguais("Deslocamento +3 m, limite de PE +1", [cY.deslocamento.total - c0.deslocamento.total, cY.limitePe.total - c0.limitePe.total], [3, 1]);
  t.ok("resistência 5 a impacto, com a origem", cY.resistencias.dano.some((d) => d.tipo === "impacto" && d.conta.total === 5));
  t.ok("as parcelas citam a origem (Esquiva)", cX.esquiva.parcelas.some((p) => p.rotulo === "Sondagem" && p.valor === 2));
  const trX = H.normalizarTrilha({ nome: "Trilha sonda", homebrewId: "trilhasonda1", classe: "combatente", poderes: [{ nex: 10, nome: "Ágil", efeitos: [{ tipo: "atributo", atributo: "agi", valor: 1 }, { tipo: "esquiva", valor: 1 }] }] });
  t.ok("poder de trilha com Atributo e Esquiva: normalizado", trX.poderes[0].efeitos.length === 2 && trX.poderes[0].efeitos[0].atributo === "agi");
}

t.grupo("Habilidade criada à mão com efeitos na conta (ficha de Ordem)");
{
  const HB = G.RAMAHabilidades, A = G.RAMAHomebrewAdaptadores;
  const nova = HB.criarHabilidade({ nome: "Pele de Ferro", texto: "Treino duro.", efeitosOrdem: [{ tipo: "esquiva", valor: 2 }, { tipo: "atributo", atributo: "vig", valor: 1 }, { tipo: "js", codigo: "x" }] });
  t.ok("a habilidade guarda os efeitos válidos (o tipo desconhecido sai)", nova.efeitosOrdem.length === 2);
  t.ok("habilidade sem efeito fica como antes (sem campo novo)", !("efeitosOrdem" in HB.criarHabilidade({ nome: "Só texto" })));
  const base = { nome: "Agente sintética", tipoFicha: "ordem", ordem: { classe: "combatente", origem: "academico", nex: 10, atributos: { agi: 2, for: 2, int: 1, pre: 1, vig: 2 } } };
  const sem = F.normalizarFicha(copia(base));
  const com = F.normalizarFicha(Object.assign(copia(base), { habilidades: { filhos: [nova] } }));
  t.ok("o índice entra no bloco ordem ao ler a ficha", com.ordem.efeitosDeHabilidades.length === 1 && com.ordem.efeitosDeHabilidades[0].nome === "Pele de Ferro" && !sem.ordem.efeitosDeHabilidades);
  const cs = R.calcular(R.normalizar(sem.ordem)), cc = R.calcular(R.normalizar(com.ordem));
  t.ok("Esquiva +2 e Vigor +1 na conta, com a habilidade como origem", cc.esquiva.total - cs.esquiva.total === 2 && R.atributo(R.normalizar(com.ordem), "vig") === 3 && cc.esquiva.parcelas.some((p) => p.rotulo === "Pele de Ferro"));
  com.habilidades.filhos = [];
  F.atualizarEfeitosDeHabilidades(com);
  t.ok("tirar a habilidade tira o efeito (o índice é refeito)", !com.ordem.efeitosDeHabilidades && R.calcular(R.normalizar(com.ordem)).esquiva.total === cs.esquiva.total);
  const comDeNovo = F.normalizarFicha(Object.assign(copia(base), { habilidades: { filhos: [nova] } }));
  const voltou = V.importado(JSON.parse(JSON.stringify(V.exportar("personagem", comDeNovo))));
  t.ok("exportar/importar: efeitos na habilidade e o índice refeito (ids novos)", voltou.ok && voltou.dados.habilidades.filhos[0].efeitosOrdem.length === 2 && voltou.dados.ordem.efeitosDeHabilidades[0].habilidade === voltou.dados.habilidades.filhos[0].id);
  {
    const mesmo = R.normalizar(copia(com.ordem.efeitosDeHabilidades ? com.ordem : F.normalizarFicha(Object.assign(copia(base), { habilidades: { filhos: [nova] } })).ordem));
    const e1 = R.calcular(mesmo).esquiva.total;
    delete mesmo.efeitosDeHabilidades;
    t.ok("o cache da conta percebe a mudança do índice no mesmo objeto", R.calcular(mesmo).esquiva.total === e1 - 2);
  }
  t.ok("reler não duplica", R.calcular(R.normalizar(F.normalizarFicha(copia(comDeNovo)).ordem)).esquiva.total === cc.esquiva.total);

  t.grupo("Poder de classe Homebrew geral");
  const geral = H.normalizarPoderClasse({ nome: "Faro Treinado", homebrewId: "farogeral1", classe: "geral", resumo: "+2 em Percepção.", efeitos: [{ tipo: "bonusPericia", pericias: ["percepcao"], valor: 2 }] });
  t.ok("a classe \"geral\" é aceita", geral.classe === "geral" && /geral/i.test(H.previaPoderClasse(geral)[0]));
  G.RAMAOrdemPoderes.registrarPoderClasseHomebrew(geral);
  const oOc = R.normalizar({ classe: "ocultista", origem: "academico", nex: 15, atributos: { agi: 1, for: 1, int: 3, pre: 2, vig: 2 } });
  const cands = E.candidatosPoderClasse(oOc, "d3.poderClasse", {});
  const doGeral = cands.filter((c) => c.entrada.chave === geral.chave)[0];
  t.ok("aparece na vaga de poder do Ocultista, como geral", !!doGeral && doGeral.viaGeral);
  const oComb = R.normalizar({ classe: "combatente", origem: "academico", nex: 15, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 } });
  t.ok("e na do Combatente também", E.candidatosPoderClasse(oComb, "d3.poderClasse", {}).some((c) => c.entrada.chave === geral.chave));
  t.ok("na Evolução Modular, cabe nas duas (grupo geral)", G.RAMAOrdemPoderes.grupoModular(G.RAMAOrdemPoderes.poder(geral.chave)) === "geral");

  t.grupo("Ritual com efeito na ficha ao usar");
  const rit = F.normalizarRitual(F.criarRitual({ nome: "Pele Rubra", versoes: [{ nome: "Normal", modificadores: [{ alvo: "defesa", tipo: "bonus", valor: 5 }, { alvo: "inventado", tipo: "bonus", valor: 1 }] }, { nome: "Discente", modificadores: [{ alvo: "pericia:luta", tipo: "dados", valor: 1 }] }] }));
  t.ok("as versões guardam os modificadores válidos (alvo desconhecido sai)", rit.versoes[0].modificadores.length === 1 && rit.versoes[1].modificadores[0].alvo === "pericia:luta");
  t.ok("versão sem modificador fica como antes", !("modificadores" in F.normalizarRitual(F.criarRitual({ nome: "Comum" })).versoes[0]));

  t.grupo("Item amaldiçoado Homebrew");
  const g = A.guardar("ordem", "item", "amaldicoado", { nome: "Faixa Sintética", descricao: "Distorce o tempo.", valores: { elemento: "morte", categoria: 3, espacos: 1, vestimenta: true } });
  t.ok("salvo como item amaldiçoado (grupo, marca, elemento, vestimenta)", g.ok && g.registro.ordem.grupo === "amaldicoado" && g.registro.ordem.amaldicoado === true && g.registro.ordem.elemento === "morte" && (g.registro.ordem.marcadores || []).indexOf("vestimenta") >= 0, JSON.stringify(g.ok ? g.registro.ordem : g));
  const naFicha = F.normalizarFicha({ tipoFicha: "ordem", nome: "X", inventario: { itens: [g.registro] } }).inventario.itens[0];
  t.ok("na ficha continua amaldiçoado, de categoria III", naFicha.ordem.amaldicoado === true && naFicha.ordem.categoria === 3);
  t.iguais("na gaveta dos amaldiçoados oficiais (um filtro só)", naFicha.categoria, "Itens amaldiçoados");

  t.grupo("Item Homebrew com efeito na conta");
  const gE = A.guardar("ordem", "item", "amaldicoado", { nome: "Faixa Rubra", valores: { elemento: "sangue", categoria: 2, espacos: 1,
    efeitos: [{ tipo: "defesa", valor: 2 }, { tipo: "bonusPericia", pericias: ["intimidacao"], valor: 3 }, { tipo: "pvFixo", valor: 10 }, { tipo: "atributo", atributo: "for", valor: 1 }] } });
  t.ok("guarda só os efeitos que valem para item (PV e atributo saem)", gE.ok && gE.registro.ordem.efeitos.length === 2 && !gE.registro.ordem.efeitosEm, JSON.stringify(gE.ok ? gE.registro.ordem : gE));
  t.ok("item sem efeito fica como antes (sem campo novo)", !("efeitos" in g.registro.ordem) && !("efeitosEm" in g.registro.ordem));
  const fichaE = F.normalizarFicha({ tipoFicha: "ordem", nome: "Agente", ordem: { classe: "combatente", origem: "academico", nex: 10, atributos: { agi: 2, for: 2, int: 1, pre: 1, vig: 2 } }, inventario: { itens: [copia(gE.registro)] } });
  const itE = fichaE.inventario.itens[0];
  t.ok("na ficha o item guarda os efeitos", itE.ordem.efeitos.length === 2);
  const oE = R.normalizar(fichaE.ordem);
  const semUso = R.calcular(oE, fichaE.inventario), semItem = R.calcular(oE, { itens: [] });
  t.iguais("guardado (fora de uso): não soma", semUso.defesa.total - semItem.defesa.total, 0);
  itE.ordem.emUso = true;
  const emUso = R.calcular(oE, fichaE.inventario);
  t.iguais("em uso: +2 Defesa", emUso.defesa.total - semItem.defesa.total, 2);
  t.ok("  com o nome do item como origem", emUso.defesa.parcelas.some((p) => p.rotulo === "Faixa Rubra" && p.valor === 2));
  t.ok("o em uso sobrevive a reler a ficha", F.normalizarFicha(copia(fichaE)).inventario.itens[0].ordem.emUso === true);
  const gI = A.guardar("ordem", "item", "geral", { nome: "Amuleto Sintético", valores: { categoria: 1, espacos: 1, efeitosEm: "inventario", efeitos: [{ tipo: "resistenciaDano", dano: "mental", valor: 5 }, { tipo: "deslocamento", valor: 3 }] } });
  t.ok("no inventário: guarda efeitosEm", gI.ok && gI.registro.ordem.efeitosEm === "inventario");
  const invI = F.normalizarFicha({ tipoFicha: "ordem", nome: "B", ordem: copia(fichaE.ordem), inventario: { itens: [copia(gI.registro)] } }).inventario;
  const cI = R.calcular(oE, invI);
  t.ok("vale só por estar no inventário (resistência mental 5, +3 m)", cI.resistencias.dano.some((d) => d.tipo === "mental" && d.conta.total === 5) && cI.deslocamento.total - semItem.deslocamento.total === 3);
  const gP = A.guardar("ordem", "item", "protecao", { nome: "Colete Sintético", valores: { tipoProtecao: "leve", defesa: 2, categoria: 1, espacos: 2, efeitos: [{ tipo: "esquiva", valor: 1 }] } });
  const invP = F.normalizarFicha({ tipoFicha: "ordem", nome: "C", ordem: copia(fichaE.ordem), inventario: { itens: [copia(gP.registro)] } }).inventario;
  const pFora = R.calcular(oE, invP).esquiva.total;
  invP.itens[0].ordem.emUso = true;
  t.iguais("proteção: o efeito vale quando ela está em uso (+1 Esquiva além da Defesa)", R.calcular(oE, invP).esquiva.total - pFora, 3);
  t.ok("munição e consumível não têm o campo", !A.especDoSubtipo || ["municao", "consumivel"].every((k) => !(A.especDoSubtipo("ordem", "item", k).campos || []).some((c) => c.chave === "efeitos")));
}

t.grupo("Filtro de livro: oficial e Homebrew separados");
{
  const todas = C.origensDisponiveis();
  const oficiais = todas.filter((x) => C.noLivro(x, ""));
  const hb = todas.filter((x) => C.noLivro(x, "HOMEBREW"));
  t.iguais("Todas reúne só as oficiais, e elas são todas", oficiais.map((x) => x.chave), C.ORIGENS.map((x) => x.chave));
  t.ok("Homebrew reúne só as personalizadas", hb.length > 0 && hb.length === C.origensHomebrew().length && oficiais.length + hb.length === todas.length);
  const copiaDaOficial = Object.assign(copia(C.ORIGENS[0]), { homebrew: true });
  t.ok("a cópia personalizada de uma oficial é Homebrew, mesmo com a fonte do livro", !C.noLivro(copiaDaOficial, "") && !C.noLivro(copiaDaOficial, copiaDaOficial.fonte || "OPRPG") && C.noLivro(copiaDaOficial, "HOMEBREW"));
  t.ok("Homebrew não aparece em nenhum livro", C.LIVROS.every((l) => !hb.some((x) => C.noLivro(x, l.sigla))));
  t.iguais("o filtro vazio volta para Todas; uma lista só de Homebrew fica em Homebrew", [C.livroDoFiltro(C.ORIGENS, "HOMEBREW"), C.livroDoFiltro(todas, "HOMEBREW"), C.livroDoFiltro(hb, "")], ["", "HOMEBREW", "HOMEBREW"]);
  C.registrarTrilhaHomebrew(lap);
  const B = G.RAMAOrdemBiblioteca;
  t.ok("a biblioteca oficial de Habilidades não traz trilhas Homebrew", ["combatente", "especialista", "ocultista"].every((k) => B.secoes(k).every((s) => s.chave.indexOf("trilha.hbt-") !== 0)) && C.trilhasHomebrew().length > 0);
}

t.grupo("Elementos: a página de Homebrew pede só eles");
{
  /* Um módulo novo (sem biblioteca carregada), com a rede deste teste. */
  const pedidos = []; let resposta = { ok: false, erro: "sem_conexao" };
  const anterior = [G.RAMAApi, G.RAMAOrdemHomebrew];
  G.RAMAApi = { listarHomebrew: async (o) => { pedidos.push(o); return resposta; } };
  (0, eval)(await Deno.readTextFile(new URL("../js/ordem/homebrew-ordem.js", import.meta.url)));
  const N = G.RAMAOrdemHomebrew;
  const salitre = { id: "f00dcafe-sintetico", nome: "Salitre", descricao: "Corrói devagar.", modelo: { versao: 1, sistema: "ordem", grupo: "estrutural", subtipo: "elemento", def: { nome: "Salitre", cor: "#c9b38c", simbolo: "S" } } };
  t.iguais("sem conexão: lista vazia, sem erro na tela", await N.carregarElementos(), []);
  resposta = { ok: true, dados: [salitre] };
  const [a, b] = await Promise.all([N.carregarElementos(), N.carregarElementos()]);
  t.iguais("a falha não fica guardada, e duas chamadas ao mesmo tempo fazem um pedido", [pedidos.length, a.length, a === b], [2, 1, true]);
  t.ok("só o tipo elemento, de todos os alcançáveis (e não a biblioteca inteira)", pedidos.every((o) => o.escopo === "todos" && o.tipos.join() === "elemento"));
  t.ok("o elemento entra nos seletores pelo nome", EL.nome(a[0].chave) === "Salitre" && EL.aceito(a[0].chave));
  await N.carregarBiblioteca();
  const n = pedidos.length;
  t.iguais("com a biblioteca já carregada, não pede de novo", [(await N.carregarElementos()).map((x) => x.nome), pedidos.length - n], [["Salitre"], 0]);
  G.RAMAApi = anterior[0]; G.RAMAOrdemHomebrew = anterior[1];
}

console.log(`\n${FORTE}${passaram} ok${FIM}, ${falharam ? VERMELHO : ""}${falharam} falha(s)${FIM}.`);
if (falharam) Deno.exit(1);
