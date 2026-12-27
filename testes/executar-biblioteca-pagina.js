/* =====================================================================
   R.A.M.A. — testes: a página da biblioteca de Homebrew
   ---------------------------------------------------------------------
     deno run --allow-read testes/executar-biblioteca-pagina.js

   As funções de js/paginas/homebrew.js que dizem onde uma criação nova
   entrou, com o envio e o acervo de verdade (js/api.js,
   js/homebrew-acervo.js) contra o backend simulado, que outras abas
   também usam: respostas que se perdem, pastas que somem no meio, duas
   abas criando ao mesmo tempo. Depois, o que cada item oferece, os
   filtros ligados e as regras que se conferem no código. Sem navegador.
   Dados sintéticos.
   ===================================================================== */

import { t, A, B, id, nomes, ch, op, criar, criarPasta, organizar, mover, fotografar, restaurar, linhasDe, FAROL, biblioteca, comoOSite } from "./biblioteca-cenario.js";

globalThis.window = globalThis;
globalThis.document = { currentScript: null };
const ler = async (c) => (await Deno.readTextFile(new URL("../" + c, import.meta.url))).replaceAll("\r\n", "\n");
for (const c of ["js/util.js", "js/ordem-manual.js", "js/homebrew-arvore.js", "js/homebrew-organizador.js", "js/homebrew-acervo.js", "js/homebrew-itens.js", "js/homebrew-dialogos.js", "js/api.js"]) (0, eval)(await ler(c));
const API = globalThis.RAMAApi, I = globalThis.RAMAItensHomebrew;
const pagina = await ler("js/paginas/homebrew.js"), tela = await ler("js/homebrew-biblioteca.js"), apiFonte = await ler("js/api.js");
/* Uma função pelo nome, com o corpo inteiro (o recuo dela diz onde acaba). */
const funcao = (texto, nome) => { const m = new RegExp("\\n( +)(?:async )?function " + nome + "\\(").exec(texto); if (!m) throw new Error("sem a função " + nome); return texto.slice(m.index, texto.indexOf("\n" + m[1] + "}\n", m.index) + m[1].length + 3); };
/* O envio de uma criação, como está em js/api.js, com a rede e a conta do teste. */
const envio = apiFonte.slice(apiFonte.indexOf("  function contaDaPagina("), apiFonte.indexOf("\n  }\n", apiFonte.indexOf("  async function perguntarVersao(")) + 5);
const gravador = (g, post, novaOperacao) => new Function("global", "post", "novaOperacao", envio + "\nreturn salvarHomebrew;")(g, post, novaOperacao);

const PRONTO = fotografar();
const respira = () => new Promise((r) => setTimeout(r, 5));

/* Uma aba aberta. `rede.perde[acao]`: chega ao servidor e a resposta some;
   `rede.corta[acao]`: nem chega; `rede.noMeio[acao]`: roda entre as duas. */
async function abrirAba(F = A, area = "meus") {
  const avisos = [], pedidos = [], vistos = [], rede = { perde: {}, corta: {}, noMeio: {} };
  const manda = async (corpo) => {
    const acao = corpo.acao;
    pedidos.push(acao);
    await null;
    if (rede.corta[acao]) return { ok: false, erro: "sem_conexao" };
    const r = F(structuredClone(corpo)), meio = rede.noMeio[acao];
    delete rede.noMeio[acao];
    if (meio) await meio();
    if (rede.perde[acao]) { delete rede.perde[acao]; return { ok: false, erro: "prazo" }; }
    return r;
  };
  const api = {
    frase: API.frase, novaOperacao: op,
    bibliotecaHomebrew: (x) => manda({ acao: "biblioteca_homebrew", area: x }), lerHomebrew: (x) => manda({ acao: "ler_homebrew", homebrewId: x }),
    visibilidadeHomebrew: (x, visibilidade) => manda({ acao: "visibilidade_homebrew", homebrewId: x, visibilidade }), excluirHomebrew: (x) => manda({ acao: "excluir_homebrew", homebrewId: x }),
    organizarHomebrew: (pedido, operacaoId, viu) => manda({ acao: "organizar_homebrew", pedido, operacaoId, viu }), previaExcluirHomebrew: (itens) => manda({ acao: "previa_excluir_homebrew", itens }),
    salvarHomebrew: gravador({ RAMAAuth: { agente: () => ({ id: F.id }), contaMudou: () => false } }, manda, op),
  };
  const ac = globalThis.RAMAAcervoHomebrew.criar({ api, esperar: () => Promise.resolve(), mudou() {}, recusado: (r) => avisos.push({ t: "recusado: " + r.erro }), incerto() {}, avisar() {}, pendente() {}, sobraram() {} });
  const RAIZ = "Minha biblioteca";
  const B_ = {
    G: ac.G, acervo: ac, RAIZ, SOLTAS: "soltas", area: () => area, reler: () => ac.carregar("minha"), ocupar() {},
    nomeDoLugar: new Function("info", "RAIZ", funcao(tela, "nomeDoLugar").split("\n").slice(0, 2).join("\n") + "\nreturn nomeDoLugar;")((x) => ac.G.pasta(x), RAIZ),
    apontar: (ids, calado) => vistos.push("apontar " + nomes[ids[0]] + (calado ? " calado" : "")), mostrar: (ids) => vistos.push("mostrar " + nomes[ids[0]]), ir: (x) => vistos.push("ir " + x),
    mover: (itens, para) => ac.G.mover(itens, para), feito: (x, o) => avisos.push({ t: x, acao: o && o.acao }),
  };
  const UI = { avisoAtencao: (x, o) => avisos.push({ t: x, acao: o && o.acao }), avisoDeFalha: (r, x, o) => avisos.push({ t: "falha na " + x + ": " + r.erro, deNovo: o && o.tentarDeNovo }) };
  const global = { RAMAArvoreHomebrew: globalThis.RAMAArvoreHomebrew, RAMADialogosHomebrew: globalThis.RAMADialogosHomebrew, RAMAApi: api, RAMAHomebrewImagem: { copiar: async () => ({ ok: true }) } };
  const pg = new Function("global", "UI", "B", "aspas", ["comoDestino", "aoCriar", "relatar", "motivo", "conferir", "ondeFicou", "chaveDe", "comConteudo", "semAcesso", "duplicar", "copiar"].map((n) => n === "chaveDe" ? "" : funcao(pagina, n)).join("\n") +
    "\nvar semLer = {}; function chaveDe(r) { var A = global.RAMAArvoreHomebrew; return r.meu === false ? A.doFavorito(r.id) : A.daCriacao(r.id); }\nreturn { comoDestino: comoDestino, aoCriar: aoCriar, duplicar: duplicar };")(global, UI, B_, (x) => "“" + x + "”");
  await ac.carregar("minha"); pedidos.length = 0;
  const d = { ac, G: ac.G, api, avisos, pedidos, vistos, rede, destino: pg.comoDestino, aoCriar: pg.aoCriar, duplicar: pg.duplicar, textos: () => avisos.map((a) => a.t).join(" | ") };
  /* O que um editor faz: grava com a operação dele, repete a mesma se a
     resposta sumiu e entrega o id que o servidor deu. */
  d.criar = async (nome, destino, o = {}) => {
    const novo = function () {}; novo.pastaId = destino && destino.id;
    const g = API.gravacaoDe(novo), registro = { tipo: "item", nome, sistema: "ordem", descricao: "", modelo: { versao: 1, sistema: "ordem", grupo: "item", subtipo: "arma", def: { dano: "1d6" } } };
    let r = await api.salvarHomebrew(registro, g);
    if (r.gravacaoIncerta) { d.incerta = true; if (o.antesDeRepetir) await o.antesDeRepetir(); r = await api.salvarHomebrew(registro, g); }
    if (!r.ok) throw new Error(nome + ": " + r.erro);
    id[nome] = r.dados.id; nomes[r.dados.id] = nome;
    if (o.antesDeContar) await o.antesDeContar();
    await pg.aoCriar(o.semId ? undefined : r.dados.id, destino, g);
    return r;
  };
  return d;
}
/* Onde uma criação está, na planilha: a pasta mora no índice, fora da linha
   da criação. null: a criação não existe. */
const linha = (nome) => linhasDe("HOMEBREW").find((h) => h.nome === nome);
const casa = (nome) => linhasDe("HOMEBREW").some((h) => h.id === id[nome]) ? (linhasDe("PERSONAGENS_ORGANIZACAO").find((l) => l.sistema === "homebrew" && l.personagemId === id[nome]) || {}).pastaId || "" : null;
const FAROL_ID = id["Campanha do Farol/"], ECLIPSE_ID = id["Campanha do Eclipse/"], RELIQUIAS = id["Relíquias/"];

/* ===================================================================== */

t.grupo("Cada criação entra na pasta de quando o editor abriu");
{
  const a = await abrirAba(), b = await abrirAba();
  const da = a.destino(FAROL_ID), db = b.destino(RELIQUIAS);
  await Promise.all([a.criar("Da aba A", da), b.criar("Da aba B", db)]);
  t.igual("duas abas ao mesmo tempo, destinos diferentes", [casa("Da aba A"), casa("Da aba B")], [FAROL_ID, RELIQUIAS]);
  t.igual("  com a pasta no próprio pedido: um pedido de criar e uma leitura, sem mover depois", a.pedidos, ["salvar_homebrew", "biblioteca_homebrew"]);
  t.ok("  sem aviso nenhum: a criação só é apontada na lista", !a.avisos.length && a.vistos.join() === "apontar Da aba A", a.textos() + a.vistos);

  restaurar(PRONTO);
  const p = await abrirAba();
  const primeira = p.destino(FAROL_ID), segunda = p.destino(id["Campanha do Farol/Armas/"]), terceira = p.destino("");
  await p.criar("Terceira", terceira); await p.criar("Primeira", primeira); await p.criar("Segunda", segunda);
  t.igual("editores abertos em pastas diferentes: cada um leva o seu destino, também para uma subpasta", [casa("Primeira"), casa("Segunda"), casa("Terceira")], [FAROL_ID, id["Campanha do Farol/Armas/"], ""]);

  const q = await abrirAba(); criar(A, "Importada na outra aba");
  await q.criar("Sem id", q.destino(FAROL_ID), { semId: true });
  t.ok("sem o id do servidor, ninguém é movido e o aviso diz onde procurar", casa("Importada na outra aba") === "" && !q.pedidos.includes("organizar_homebrew") && /não disse qual/.test(q.textos()) && q.avisos[0].acao.rotulo === "Ver “Sem pasta”", q.textos());
  q.avisos[0].acao.aoClicar();
  t.igual("  e a ação do aviso leva até lá", q.vistos, ["ir soltas"]);

  const z = await abrirAba();
  z.rede.noMeio.biblioteca_homebrew = () => z.ac.carregar("minha");
  await z.criar("No meio", z.destino(FAROL_ID));
  t.igual("outra leitura no meio não atrapalha", [casa("No meio"), z.G.lugarDe(ch("No meio")), z.avisos.length], [FAROL_ID, FAROL_ID, 0]);

  const s = await abrirAba();
  t.igual("a pasta aberta que já não existe não vira destino", s.destino("hb-que-nao-existe"), null);
}

t.grupo("O lugar da criação nova só se afirma depois de confirmado");
{
  restaurar(PRONTO); let a = await abrirAba();
  a.rede.perde.salvar_homebrew = 1;
  await a.criar("Nova", a.destino(FAROL_ID));
  t.igual("a resposta se perdeu: a mesma operação, repetida, encontra a que já existia", [a.incerta, linhasDe("HOMEBREW").filter((h) => h.nome === "Nova").length, casa("Nova"), a.avisos.length], [true, 1, FAROL_ID, 0]);

  restaurar(PRONTO); a = await abrirAba();
  a.rede.corta.biblioteca_homebrew = 1;
  await a.criar("Nova", a.destino(FAROL_ID));
  t.ok("salva, e a lista não atualizou: diz a pasta que o servidor confirmou", a.textos() === "A criação foi salva em “Campanha do Farol”, mas a lista não atualizou." && a.avisos[0].acao.rotulo === "Conferir de novo", a.textos());
  a.rede.corta = {}; a.pedidos.length = 0; const conferir = a.avisos.splice(0)[0].acao;
  await conferir.aoClicar(); await respira();
  t.igual("  Conferir de novo só lê, e diz o lugar", [a.textos(), a.pedidos, linhasDe("HOMEBREW").filter((h) => h.nome === "Nova").length], ["“Nova” está em “Campanha do Farol”.", ["biblioteca_homebrew"], 1]);

  restaurar(PRONTO); a = await abrirAba();
  const sumiu = a.destino(RELIQUIAS); organizar({ tipo: "excluir_pasta", pastaId: RELIQUIAS });
  await a.criar("Nova", sumiu);
  t.ok("pasta excluída noutra sessão: o conteúdo fica salvo e o lugar é dito", casa("Nova") === "" && /“Nova” foi salva\. A pasta “Relíquias” não existe mais, e a criação está em “Minha biblioteca”\./.test(a.textos()) && a.avisos[0].acao.rotulo === "Mostrar", a.textos());

  restaurar(PRONTO); a = await abrirAba();
  organizar({ tipo: "excluir_pasta", pastaId: RELIQUIAS }); a.rede.corta.biblioteca_homebrew = 1;
  await a.criar("Nova", { id: RELIQUIAS, nome: "Relíquias" });
  t.ok("recusada e sem lista: diz que não foi, sem inventar o lugar", /não foi para “Relíquias”/.test(a.textos()) && !/Minha biblioteca|está em/.test(a.textos()), a.textos());

  restaurar(PRONTO); a = await abrirAba();
  await a.criar("Nova", a.destino(FAROL_ID), { antesDeContar: () => organizar(mover("Nova", "Relíquias/")) });
  t.igual("movida noutra sessão logo depois: fica onde a outra pôs", [casa("Nova"), a.G.lugarDe(ch("Nova")), a.pedidos.includes("organizar_homebrew")], [RELIQUIAS, RELIQUIAS, false]);

  restaurar(PRONTO); a = await abrirAba();
  await a.criar("Nova", a.destino(FAROL_ID), { antesDeContar: () => A({ acao: "excluir_homebrew", homebrewId: id.Nova }) });
  t.ok("excluída noutra sessão logo depois: não finge que está na lista", /não está mais na biblioteca/.test(a.textos()), a.textos());

  restaurar(PRONTO); a = await abrirAba(A, "favoritos");
  await a.criar("Nova", null);
  t.igual("criada fora de Minha biblioteca: leva até ela", [a.vistos, a.avisos.length], [["mostrar Nova"], 0]);
}

t.grupo("Retomar uma criação não desfaz o que se organizou depois");
{
  const cena = async (antesDeRepetir, o = {}) => {
    restaurar(PRONTO); const a = await abrirAba(); a.rede.perde.salvar_homebrew = 1;
    const achar = () => { id.Nova = linhasDe("HOMEBREW").find((h) => h.nome === "Nova").id; nomes[id.Nova] = "Nova"; };
    await a.criar("Nova", a.destino(FAROL_ID), Object.assign({ antesDeRepetir: () => { achar(); return antesDeRepetir(a); } }, o));
    return a;
  };
  let a = await cena(() => organizar(mover("Nova", "Relíquias/")));
  t.igual("movida em outra sessão: fica onde está, e nada é pedido", [casa("Nova"), a.pedidos.includes("organizar_homebrew")], [RELIQUIAS, false]);
  t.ok("  o aviso diz onde está, oferecendo mover", /“Nova” já tinha sido salva e está em “Relíquias”\. O lugar dela não foi mudado\./.test(a.textos()) && a.avisos[0].acao.rotulo === "Mover para “Campanha do Farol”", a.textos());
  a.avisos[0].acao.aoClicar(); await a.G.quieto();
  t.igual("  e mover, só se a pessoa pedir", casa("Nova"), FAROL_ID);
  a = await cena(() => organizar(mover("Nova", "")));
  t.igual("retirada da pasta em outra sessão: continua na raiz", [casa("Nova"), /está em “Minha biblioteca”/.test(a.textos())], ["", true]);
  a = await cena(() => {});
  t.igual("a primeira tentativa já tinha guardado: sem aviso", [casa("Nova"), a.avisos.length], [FAROL_ID, 0]);
  a = await cena(() => A({ acao: "salvar_homebrew", operacaoId: op(), dados: Object.assign(A({ acao: "ler_homebrew", homebrewId: id.Nova }).dados, { descricao: "Editada na outra aba" }) }));
  t.ok("editada em outra sessão: avisa que a edição de lá ficou", /editada em outra sessão/.test(a.textos()) && A({ acao: "ler_homebrew", homebrewId: id.Nova }).dados.descricao === "Editada na outra aba", a.textos());
  a = await cena((x) => { x.rede.corta.biblioteca_homebrew = 1; });
  t.ok("retomada e lista fora do ar: não afirma lugar", a.textos() === "A criação foi salva, mas a lista não atualizou.", a.textos());
}

t.grupo("Copiar um favorito não toca no original, e a cópia não leva a organização");
{
  restaurar(PRONTO);
  criar(B, "Sino de Bronze", { visibilidade: "publico" });
  organizar({ tipo: "favoritar", itens: [ch("*Sino de Bronze")], para: id["Campanha do Farol/Rituais/"] });
  const COM_SINO = fotografar();
  let a = await abrirAba(A, "favoritos");
  const original = JSON.stringify(B({ acao: "ler_homebrew", homebrewId: id["Sino de Bronze"] }).dados), antes = linhasDe("HOMEBREW").length;
  await a.duplicar(a.ac.registro(ch("*Sino de Bronze")));
  const copia = linha("Sino de Bronze (cópia)"); id[copia.nome] = copia.id;
  t.igual("a cópia é da conta, privada, na raiz; o favorito continua onde estava", [linhasDe("HOMEBREW").length - antes, copia.ownerId === A.id, copia.visibilidade, casa(copia.nome), a.G.lugarDe(ch("*Sino de Bronze"))], [1, true, "privado", "", id["Campanha do Farol/Rituais/"]]);
  t.ok("  o original não mudou", JSON.stringify(B({ acao: "ler_homebrew", homebrewId: id["Sino de Bronze"] }).dados) === original);
  t.ok("  o conteúdo guardado não fala de pasta, favorito nem posição", !/pastaId|favorit|posicao|vinculo|"leve"/.test(copia.dadosJson + copia.resumo), copia.dadosJson);
  t.ok("  a pessoa continua em Favoritos, com um atalho para a cópia", a.textos() === "Cópia criada em “Minha biblioteca”." && a.avisos[0].acao.rotulo === "Mostrar" && !a.vistos.length, a.textos());

  a = await abrirAba();
  await a.duplicar(a.ac.registro(ch("Medalhão de Vidro")));
  id["Medalhão de Vidro (cópia)"] = linha("Medalhão de Vidro (cópia)").id;
  t.igual("duplicar uma própria: fica na mesma pasta", casa("Medalhão de Vidro (cópia)"), RELIQUIAS);

  restaurar(COM_SINO); a = await abrirAba(A, "favoritos"); a.rede.perde.salvar_homebrew = 1;
  await a.duplicar(a.ac.registro(ch("*Sino de Bronze")));
  await a.avisos.splice(0)[0].deNovo();
  t.igual("a resposta se perdeu e a pessoa tentou de novo: uma cópia só", linhasDe("HOMEBREW").filter((h) => h.nome === "Sino de Bronze (cópia)").length, 1);

  B({ acao: "visibilidade_homebrew", homebrewId: id["Sino de Bronze"], visibilidade: "privado" });
  a = await abrirAba(A, "favoritos"); const n = linhasDe("HOMEBREW").length;
  t.igual("o autor a tornou privada: não há registro para copiar", a.ac.registro(ch("*Sino de Bronze")), null);
  restaurar(COM_SINO); a = await abrirAba(A, "favoritos"); const visto = a.ac.registro(ch("*Sino de Bronze"));
  B({ acao: "visibilidade_homebrew", homebrewId: id["Sino de Bronze"], visibilidade: "privado" });
  await a.duplicar(visto);
  t.ok("  nem pela lista que ainda estava na tela", /não está mais disponível/.test(a.textos()) && linhasDe("HOMEBREW").length === n - 1, a.textos());
}

/* O que os menus e a barra da seleção perguntam. */
t.grupo("O que cada item oferece");
{
  const em = (o) => Object.assign({ area: "meus", completa: true, disponivel: true, pasta: "p1", aqui: "p1", haPastas: true, reordena: true, sozinho: false }, o);
  const tem = (estado, o) => I.acoes({ estado }, em(o));
  t.igual("pasta", tem("pasta"), ["abrir", "subpasta", "renomear", "mover", "posicao", "selecionar", "excluir"]);
  t.igual("criação própria privada", tem("privada"), ["abrir", "editar", "duplicar", "mover", "retirar", "posicao", "selecionar", "publicar", "exportar", "excluir"]);
  t.ok("  e a pública troca Publicar por Tornar privada", tem("publica").includes("privar") && !tem("publica").includes("publicar"));
  t.igual("favorito de outra conta", tem("favorito"), ["abrir", "copiar", "mover", "retirar", "posicao", "selecionar", "exportar", "desfavoritar"]);
  t.igual("favorito indisponível: conferir, organizar e remover", tem("indisponivel"), ["conferir", "mover", "retirar", "posicao", "selecionar", "desfavoritar"]);
  t.igual("em Públicas, de outra conta", tem("alheia", { area: "publicos", pasta: "", aqui: null, reordena: false }), ["abrir", "copiar", "favoritar", "favoritarEm", "selecionar", "exportar"]);
  const proibidas = ["editar", "duplicar", "publicar", "privar", "excluir", "renomear"], areas = ["meus", "favoritos", "publicos"];
  t.igual("nada altera nem exclui o que é de outra conta, em área nenhuma", areas.flatMap((area) => ["favorito", "alheia", "indisponivel"].flatMap((e) => tem(e, { area }).filter((x) => proibidas.includes(x)))), []);
  t.ok("solta na raiz: não há de onde retirar", !tem("privada", { pasta: "", aqui: "" }).includes("retirar"));
  t.ok("fora da pasta dela (busca, Favoritos): oferece ir até lá, e não oferece posição", tem("privada", { aqui: null, reordena: false }).includes("localizar") && !tem("privada", { aqui: null, reordena: false }).includes("posicao") && !tem("privada").includes("localizar"));
  t.igual("com o servidor de antes: o que ele sabe fazer", [tem("pasta", { completa: false }), tem("privada", { completa: false })], [["abrir", "renomear", "excluir"], ["abrir", "editar", "duplicar", "mover", "exportar", "excluir"]]);

  const lote = (pastas, criacoes, favoritos, o) => I.acoesDoConjunto({ pastas, criacoes, favoritos }, Object.assign({ area: "meus", completa: true, emPasta: true }, o));
  t.igual("seleção só de favoritos: desfavoritar, nunca excluir", lote(0, 0, 3), ["mover", "retirar", "desfavoritar"]);
  t.igual("seleção com criações: excluir (e o que é de outros só sai da biblioteca)", lote(0, 2, 1), ["mover", "retirar", "excluir"]);
  t.igual("com uma pasta no meio: mover e excluir", lote(1, 2, 1), ["mover", "excluir"]);
  t.igual("em Públicas: só favoritar", [lote(0, 0, 4, { area: "publicos" }), lote(0, 1, 4, { area: "publicos" })], [["favoritar"], []]);
  t.igual("sem o servidor novo, nada coletivo", lote(0, 2, 0, { completa: false }), []);
  t.ok("publicar ou esconder não é uma ação de conjunto", !lote(1, 2, 3).concat(lote(0, 5, 0)).some((x) => x === "publicar" || x === "privar"));
}

t.grupo("Nenhum filtro fica ligado sem controle à vista");
{
  const conferir = new Function("filtro", "c", "area", "minhasPublicas", "ac", "G", funcao(tela, "conferirFiltros") + "\nreturn conferirFiltros;");
  const textos = { sistemaDe: (r) => r.sistema, casaTipo: (r, v) => r.tipo === v };
  const f = (area, q, o = {}) => {
    const e = Object.assign({ sistema: "", tipo: "", natureza: "" }, q);
    conferir(() => e, { textos }, area, () => (o.minhas || []).filter((r) => r.publica), { minhas: () => o.minhas || [], favoritos: () => o.favoritos || [], publicasDeOutros: () => o.publicas || [] }, { favoritos: () => (o.referencias || o.favoritos || []) })();
    return [e.sistema, e.tipo, e.natureza];
  };
  const um = { sistema: "ordem", tipo: "g:item" }, dois = { sistema: "hda", tipo: "e:defeito" };
  t.igual("enquanto houver o que filtrar, fica", f("meus", { sistema: "ordem", tipo: "g:item" }, { minhas: [um, dois] }), ["ordem", "g:item", ""]);
  t.igual("sobrou um sistema só: continua, e o controle também", [f("meus", { sistema: "ordem" }, { minhas: [um] })[0], /y\.opcoes\.length >= y\.minimo \|\| f\[y\.chave\]/.test(funcao(tela, "pintarFiltros"))], ["ordem", true]);
  t.igual("sistema e tipo que não existem mais saem", f("meus", { sistema: "oblivio", tipo: "e:raca" }, { minhas: [um, dois] }), ["", "", ""]);
  t.igual("biblioteca vazia: nada ligado", f("meus", { sistema: "ordem", tipo: "g:item", natureza: "proprias" }), ["", "", ""]);
  t.igual("Minha biblioteca conta também os favoritos organizados nela", f("meus", { sistema: "hda" }, { minhas: [um], favoritos: [dois] })[0], "hda");
  t.igual("cada área olha o que é dela", [f("favoritos", { sistema: "ordem" }, { minhas: [um], favoritos: [dois] })[0], f("publicos", { sistema: "ordem" }, { minhas: [um], publicas: [dois] })[0], f("publicos", { sistema: "hda" }, { publicas: [dois] })[0]], ["", "", "hda"]);
  t.igual("o último favorito saiu: o filtro de origem sai junto", [f("meus", { natureza: "favoritas" }, { minhas: [um] })[2], f("meus", { natureza: "favoritas" }, { minhas: [um], referencias: ["x"] })[2]], ["", "favoritas"]);
  t.ok("trocar de área começa sem filtro na que se abre", /if \(chave !== "meus" && filtros\[chave\]\) filtros\[chave\] = semFiltro\(\);/.test(funcao(tela, "trocarArea")));
  t.ok("e a seleção não atravessa para outra área, pasta ou filtro", /largarSelecao\(\)/.test(funcao(tela, "trocarArea")) && /S\.restringir\(v\.chaves\)/.test(funcao(tela, "desenhar")));
}

t.grupo("Cada intenção de criar tem a sua operação");
{
  const pedidos = []; let resposta = { ok: true, dados: { id: "x" } }, n = 0, conta = "ana", outra = false;
  const salvar = gravador(
    { RAMAAuth: { agente: () => ({ id: conta }), contaMudou: () => outra } }, async (c) => { pedidos.push(c); return resposta; }, () => "op-" + (++n));
  const feitos = () => pedidos.splice(0).map((c) => c.operacaoId + "#" + c.tentativa);
  const perdida = { ok: false, erro: "prazo" }, certa = { ok: true, dados: { id: "x" } };
  const g = { pastaId: "hb-c" };
  resposta = perdida; const r = await salvar({ id: "t1", nome: "A", criadoEm: "1", atualizadoEm: "1" }, g); await salvar({ id: "t2", nome: "A", criadoEm: "2", atualizadoEm: "2" }, g);
  t.igual("repetir o mesmo rascunho é a mesma tentativa, e o mesmo pedido", [JSON.stringify(pedidos[0]) === JSON.stringify(pedidos[1]), pedidos[0].pastaId, pedidos[0].dados.pastaId === undefined, feitos(), r.gravacaoIncerta], [true, "hb-c", true, ["op-1#1", "op-1#1"], true]);
  await salvar({ nome: "B" }, g); await salvar({ nome: "A" }, g); resposta = certa; await salvar({ nome: "A" }, g);
  t.igual("corrigir numera a versão, e voltar atrás também", feitos(), ["op-1#2", "op-1#3", "op-1#3"]);
  await salvar({ nome: "A" }, g); await salvar({ nome: "A" }, {});
  t.igual("depois de dar certo, é outra criação", feitos(), ["op-2#1", "op-3#1"]);
  resposta = perdida;
  const d1 = {}, d2 = {}; await salvar({ nome: "Igual" }, d1); await salvar({ nome: "Igual" }, d2); await salvar({ nome: "Igual" });
  t.igual("três ações com o mesmo conteúdo depois de uma falha: três operações", feitos(), ["op-4#1", "op-5#1", "op-6#1"]);
  resposta = certa; await salvar({ nome: "Igual" }, d1);
  t.igual("  e retomar a primeira retoma a primeira", feitos(), ["op-4#1"]);
  resposta = perdida; const a = {}; await salvar({ nome: "X", efeitos: [{ id: "e1" }] }, a); await salvar({ nome: "X", efeitos: [{ id: "e2" }] }, a);
  t.igual("ids de dentro do conteúdo contam: referência diferente é correção", feitos(), ["op-7#1", "op-7#2"]);
  resposta = { ok: false, erro: "homebrew_alterado" }; await salvar({ nome: "X" }, a); resposta = certa; await salvar({ nome: "X" }, a);
  t.igual("recusada porque já editaram: repetir passa a ser outra criação", feitos(), ["op-7#3", "op-8#1"]);
  resposta = { ok: false, erro: "dados_grandes" }; const gr = {}; await salvar({ nome: "Grande" }, gr); resposta = certa; await salvar({ nome: "Menor" }, gr);
  t.igual("recusa de conteúdo: segue a mesma criação, corrigida", feitos(), ["op-9#1", "op-9#2"]);
  resposta = perdida; const tr = {}; await salvar({ nome: "Da Ana" }, tr); feitos(); conta = "beto";
  t.igual("trocou de conta com o envio pendente: nada vai para a outra", [(await salvar({ nome: "Da Ana" }, tr)).erro, feitos()], ["conta_mudou", []]);
  conta = "ana"; outra = true;
  t.igual("  nem quando a troca foi em outra aba", [(await salvar({ nome: "Da Ana" }, tr)).erro, feitos()], ["conta_mudou", []]);
  outra = false; await salvar({ nome: "Da Ana" }, tr);
  t.igual("  de volta à conta, retoma a mesma", feitos(), ["op-10#1"]);

  /* No código: quem grava diz a que criação pertence, e devolve o id que o
     servidor deu. */
  const semOp = [];
  for (const [c, forma] of [["paginas/homebrew.js", 5], ["paginas/homebrew-editor.js", 1], ["paginas/homebrew-classe.js", 1], ["paginas/homebrew-origem-trilha.js", 1], ["paginas/homebrew-raca-t20.js", 1], ["paginas/homebrew-origem-divindade-t20.js", 1], ["paginas/homebrew-criatura.js", 2], ["paginas/homebrew-criatura-sistemas.js", 1], ["paginas/homebrew-progressao.js", 1],
    ["paginas/perfil.js", 1], ["paginas/catalogo.js", 1], ["paginas/criaturas-biblioteca.js", 1], ["paginas/ficha-habilidades.js", 2], ["paginas/ficha-inventario.js", 1], ["paginas/ficha-rituais.js", 1], ["paginas/ficha-progressao.js", 1]]) {
    const chamadas = [...(await ler("js/" + c)).matchAll(/salvarHomebrew\((?!\s*\))(.*)/g)];
    if (chamadas.length !== forma || chamadas.some((m) => !/, (g|gravacao|envio|gravacao \|\| \{\}|t\.gravacao|id \? \{ daFicha: true \} : gravacao)\)/.test(m[1]))) semOp.push(c + ": " + chamadas.map((m) => m[1]));
  }
  t.igual("toda chamada diz a que criação pertence", semOp, []);
  const semId = [];
  for (const e of ["criatura", "criatura-sistemas", "progressao", "editor", "classe", "origem-trilha", "raca-t20", "origem-divindade-t20"]) {
    const f = await ler("js/paginas/homebrew-" + e + ".js");
    const chamadas = [...f.matchAll(/\b(?:o\.|cfg\.)?aoSalvar\(([^)]*)\)/g)].filter((m) => !/await o\.salvar/.test(f.slice(Math.max(0, m.index - 160), m.index)));
    const boas = chamadas.filter((m) => /^(\w+)\.dados && \1\.dados\.id$/.test(m[1].trim()));
    if (!boas.length || boas.length !== chamadas.filter((m) => !/^id do servidor/.test(m[1])).length) semId.push(e);
  }
  t.igual("todo editor devolve o id que o servidor deu", semId, []);
  t.igual("as recusas têm frase própria", ["homebrew_alterado", "homebrew_excluido", "conta_mudou"].filter((e) => !apiFonte.includes("    " + e + ": {")), []);
  t.ok("um arquivo na janela de importar é uma intenção", /gravacoes\.has\(texto\)/.test(await ler("js/importar.js")));
}

t.grupo("Listas de nomes em frase");
{
  const J = globalThis.RAMADialogosHomebrew.juntar;
  t.igual("inteira, ou até um limite", [J([]), J(["a"]), J(["a", "b"]), J(["a", "b", "c"]), J(["a", "b", "c"], 3), J(["a", "b", "c", "d", "e"], 3)], ["", "a", "a e b", "a, b e c", "a, b e c", "a, b, c e mais 2"]);
}

t.grupo("A organização fica fora do conteúdo e da rede");
{
  t.ok("a página não compara listas para achar o que criou", !/minhasIds|destinoDaNova/.test(pagina));
  t.ok("não grava pasta, posição nem favorito no registro", !/(registro|pronta|pronto|montado|copia|dados)\.(pastaId|posicao|favorito)\s*=/.test(pagina + tela));
  t.ok("as miniaturas das pastas não pedem registro nem imagem inteira", !/RAMAApi/.test(funcao(pagina, "previasDaPasta") + funcao(pagina, "miniaturaDaPasta")));
  t.ok("a biblioteca tem a tela dela: a de Personagens não entra aqui", !/RAMAPastasTela|RAMAOrganizacaoPersonagens/.test(pagina + tela) && !/js\/(pastas-tela|personagens-)/.test(await ler("homebrew/index.html")));
  t.ok("e Personagens não ganhou subpastas nem favoritos", !/homebrew-(arvore|organizador|acervo|biblioteca)/.test(await ler("personagens/index.html") + await ler("js/paginas/personagens.js")));

  /* O que sai da conta: exportação, pacote e o que outra pessoa lê. */
  restaurar(PRONTO);
  const segredo = [FAROL_ID, id["Campanha do Farol/Armas/"], "Campanha do Farol"];
  const visto = B({ acao: "listar_homebrew", escopo: "todos" }).dados.filter((r) => r.meu === false);
  t.ok("quem vê uma criação pública não vê pasta, posição nem quem a favoritou", visto.length > 0 && !/pastaId|posicao|favorit/.test(JSON.stringify(visto)) && !segredo.some((s) => JSON.stringify(visto).includes(s)));
  const publicas = B({ acao: "biblioteca_homebrew", area: "publicas" });
  t.ok("  nem pela biblioteca nova", publicas.ok && publicas.dados.registros.length > 0 && !/pastaId|posicao|favorit/.test(JSON.stringify(publicas.dados)));
  t.ok("ler a própria também não traz a organização", !/pastaId|posicao/.test(JSON.stringify(A({ acao: "ler_homebrew", homebrewId: id["Luz do Farol"] }).dados)));
  t.igual("no fim, a biblioteca do exemplo está como começou", comoOSite(biblioteca().dados), FAROL);
}

t.fim();
