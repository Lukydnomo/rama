/* =====================================================================
   R.A.M.A. — testes: a tela inicial de Personagens (modo Ícones)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-ordem-manual.js

   A conta da ordem manual (js/ordem-manual.js), o que é toque, toque
   longo, arraste e rolagem (js/gesto-icones.js) e a fila de gravação da
   tela (js/personagens-icones.js) contra um servidor de mentira que usa a
   mesma conta: resposta perdida, resposta velha, conflito. O servidor de
   verdade é testado em testes/ordem-manual-backend.js, e o arraste sobre
   a grade desenhada, no navegador. Dados sintéticos.
   ===================================================================== */

import { instalar } from "./dom-minimo.js";

const doc = instalar(globalThis);
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
for (const c of ["js/config.js", "js/util.js", "js/ui.js", "js/sistemas.js", "js/personagens-organizacao.js", "js/ordem-manual.js", "js/gesto-icones.js", "js/personagens-icones.js"]) {
  try { (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url))); } catch (e) { console.error(`Falhou ao carregar ${c}: ${e.message}`); Deno.exit(1); }
}
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  igual(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, `obtido ${x}, esperado ${y}`); },
};
const M = globalThis.RAMAOrdemManual, copia = (x) => JSON.parse(JSON.stringify(x));
const espera = (ms) => new Promise((r) => setTimeout(r, ms || 5));

/* [iris] [A] [otto] [luna] [B] [caio]; A = bento, aurora; B = dante, sofia */
function base() {
  const p = (id, pastaId, posicao) => ({ id, nome: id, pastaId, posicao, criadoEm: "2026-01-01", atualizadoEm: "2026-01-01", sistema: "ordem" });
  return {
    pastas: [{ id: "A", nome: "Campanha A", posicao: 200, criadoEm: "1" }, { id: "B", nome: "Campanha B", posicao: 500, criadoEm: "1" }],
    personagens: [p("iris", "", 100), p("otto", "", 300), p("luna", "", 400), p("caio", "", 600), p("bento", "A", 100), p("aurora", "A", 200), p("dante", "B", 100), p("sofia", "B", 200)],
  };
}
const ver = (e) => { const s = M.sequencia(e); return s.raiz.map(M.idDa).join(" ") + " · " + Object.keys(s.dentro).map((k) => k + "=" + s.dentro[k].map(M.idDa).join(",")).join(" "); };
const faz = (e, pedido) => { const r = M.aplicar(e, pedido); return r.ok ? r.estado : r; };
const mover = (item, de, para, antes, depois) => ({ tipo: "mover", item, de, para, antes, depois });

t.grupo("A conta · os exemplos do pedido");
t.igual("a base", ver(base()), "iris A otto luna B caio · A=bento,aurora B=dante,sofia");
t.igual("A: a pasta B antes de Íris", ver(faz(base(), mover("p:B", null, null, "c:iris"))), "B iris A otto luna caio · A=bento,aurora B=dante,sofia");
const junta = M.aplicar(base(), { tipo: "juntar", alvo: "c:otto", item: "c:luna", de: null, pasta: { id: "N", nome: "Investigadores", criadoEm: "9" } });
t.igual("B: Luna sobre Otto", ver(junta.estado), "iris A N B caio · A=bento,aurora B=dante,sofia N=otto,luna");
t.igual("C: Aurora para entre Íris e A", ver(faz(base(), mover("c:aurora", "A", null, "p:A", "c:iris"))), "iris aurora A otto luna B caio · A=bento B=dante,sofia");
t.igual("D: excluir A", ver(faz(base(), { tipo: "excluir_pasta", pastaId: "A" })), "iris bento aurora otto luna B caio · B=dante,sofia");

t.grupo("A conta · ordem, folga e recusas");
let r = M.aplicar(base(), mover("c:caio", null, null, "c:otto"));
t.igual("pôr no meio muda um número só", [Object.keys(r.personagens), Object.keys(r.pastas)], [["caio"], []]);
let e = base();
for (let i = 0; i < 60; i++) e = faz(e, i % 2 ? mover("c:luna", null, null, "c:otto") : mover("c:caio", null, null, "c:otto"));
t.igual("60 trocas no mesmo ponto: a folga acaba, renumera, e a ordem está certa", ver(e), "iris A caio luna otto B · A=bento,aurora B=dante,sofia");
t.ok("  sem posição repetida", new Set(e.pastas.concat(e.personagens.filter((x) => !x.pastaId)).map((x) => x.posicao)).size === 6);
t.igual("com filtro, o próximo visível manda e os escondidos ficam", ver(faz(base(), mover("c:caio", null, null, "c:luna", "c:iris"))), "iris A otto caio luna B · A=bento,aurora B=dante,sofia");
t.igual("  no fim do visível, logo depois do último", ver(faz(base(), mover("c:iris", null, null, null, "c:luna"))), "A otto luna iris B caio · A=bento,aurora B=dante,sofia");
t.igual("largar no mesmo lugar não grava nada", M.aplicar(base(), mover("c:otto", null, null, "c:luna", "p:A")).mudou, false);
t.igual("sem dizer vizinho, o fim da pasta", ver(faz(base(), mover("c:iris", null, "A"))), "A otto luna B caio · A=bento,aurora,iris B=dante,sofia");
const com = (m, lugar, mexidos) => Object.assign(m, { lugar, mexidos: Object.fromEntries((mexidos || []).map((k) => [k, true])) });
const raiz = (pedido) => { const x = M.aplicar(base(), pedido); return x.ok ? ver(x.estado).split(" ·")[0] : x.erro; };
t.igual("vizinho que outra tela moveu não é referência: vale o outro", raiz(com(mover("c:iris", null, null, "c:luna", "c:otto"), "entre", ["c:luna"])), "A otto iris luna B caio");
t.igual("  os dois moveram: o lugar não existe mais, e não vira o fim", raiz(com(mover("c:iris", null, null, "c:luna", "c:otto"), "entre", ["c:luna", "c:otto"])), "destino_mudou");
t.igual("  sumiram: idem", raiz(com(mover("c:iris", null, null, "c:x", "c:y"), "entre")), "destino_mudou");
t.igual("  a ordem deles se inverteu: idem", raiz(com(mover("c:iris", null, null, "c:otto", "c:luna"), "entre")), "destino_mudou");
t.igual("  quem escolheu o início ou o fim tem para onde ir", [raiz(com(mover("c:luna", null, null, "c:x", null), "inicio")), raiz(com(mover("c:otto", null, null, null, "c:x"), "fim"))], ["luna iris A otto B caio", "iris A luna B caio otto"]);
t.igual("o próprio item movido por outra tela: pergunta", raiz(com(mover("c:otto", null, null, null, "c:caio"), "fim", ["c:otto"])), "organizacao_mudou");
t.igual("  a não ser que já esteja onde o pedido o queria", M.aplicar(base(), com(mover("c:otto", null, null, "c:luna", "p:A"), "entre", ["c:otto"])).mudou, false);
t.igual("o resultado diz quem foi movido por vontade de alguém", [M.aplicar(base(), mover("c:otto", null, "A")).movidos, M.aplicar(base(), { tipo: "excluir_pasta", pastaId: "A" }).movidos], [["c:otto"], []]);
const erro = (pedido) => { const x = M.aplicar(base(), pedido); return [x.ok, x.erro]; };
t.igual("de um lugar onde não está mais", erro(mover("c:bento", null, "B")), [false, "organizacao_mudou"]);
t.igual("já está no destino: cumprido, sem mudar", M.aplicar(base(), mover("c:bento", null, "A")).mudou, false);
t.igual("pasta dentro de pasta", erro(mover("p:A", null, "B")), [false, "dados_invalidos"]);
t.igual("para uma pasta que não existe", erro(mover("c:otto", null, "Z")), [false, "pasta_nao_encontrada"]);
t.igual("juntar consigo mesmo", erro({ tipo: "juntar", alvo: "c:otto", item: "c:otto", de: null, pasta: { id: "N" } }), [false, "dados_invalidos"]);
t.igual("juntar quem já está em pasta", erro({ tipo: "juntar", alvo: "c:bento", item: "c:aurora", de: "A", pasta: { id: "N" } }), [false, "organizacao_mudou"]);
t.igual("vínculo com pasta que sumiu vale como fora de pasta", ver(Object.assign(base(), { pastas: [] })).split(" ").length, 10);

const antiga = base();
antiga.pastas.reverse(); antiga.pastas.concat(antiga.personagens).forEach((x) => { x.posicao = null; });
antiga.personagens.forEach((x, i) => { x.atualizadoEm = "2026-02-0" + (i + 1); });
t.igual("conta que nunca organizou: pastas por nome, fichas da mais recente", ver(antiga), "A B caio luna otto iris · B=sofia,dante A=aurora,bento");
t.igual("  a ordem que a pessoa via manda, se veio", ver(Object.assign(copia(antiga), { vista: ["c:iris", "p:B", "c:otto", "p:A", "c:luna", "c:caio"] })).split(" ·")[0], "iris B otto A luna caio");
const fixa = faz(antiga, { tipo: "fixar" });
fixa.personagens.find((x) => x.id === "iris").atualizadoEm = "2027-01-01"; fixa.pastas.find((x) => x.id === "A").nome = "Zeta";
t.igual("  fixada, editar uma ficha e renomear uma pasta não mudam o lugar", ver(fixa), "A B caio luna otto iris · B=sofia,dante A=aurora,bento");
fixa.personagens.push({ id: "novo2", pastaId: "", posicao: null, criadoEm: "2027-02-02" }, { id: "novo1", pastaId: "", posicao: null, criadoEm: "2027-02-01" });
t.igual("  quem é novo entra no fim, sem mexer em ninguém", ver(fixa).split(" ·")[0], "A B caio luna otto iris novo1 novo2");

t.grupo("O gesto · toque, toque longo, arraste ou rolagem");
{
  const ul = doc.createElement("ul"), no = doc.createElement("li"), dentro = doc.createElement("a");
  no.setAttribute("data-icone", "c:x"); no.appendChild(dentro); ul.appendChild(no); doc.body.appendChild(ul);
  let log = [];
  const ouvintes = {}, original = doc.addEventListener;
  doc.addEventListener = (tipo, fn) => { (ouvintes[tipo] = ouvintes[tipo] || []).push(fn); };
  const gW = {}, wl = globalThis.addEventListener; globalThis.addEventListener = (tipo, fn) => { (gW[tipo] = gW[tipo] || []).push(fn); };
  globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || ((f) => setTimeout(f, 16)); globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || clearTimeout;
  const G = globalThis.RAMAGestoIcones.ligar({ seletor: "[data-icone]", vale: () => true, podeArrastar: () => true, aoMenu: () => log.push("menu"), fecharMenu: () => log.push("fecha"),
    aoIniciar: () => { log.push("arraste"); return { mover() {}, rolagem: () => null, soltar: () => log.push("solta"), cancelar: () => log.push("cancela") }; } });
  doc.addEventListener = original; globalThis.addEventListener = wl;
  const ev = (tipo, x, y, extra) => { const v = Object.assign({ type: tipo, target: dentro, pointerId: 1, pointerType: "touch", button: 0, isPrimary: true, clientX: x, clientY: y, cancelable: true, evitado: false, preventDefault() { v.evitado = true; }, stopPropagation() {}, stopImmediatePropagation() {} }, extra || {}); (ouvintes[tipo] || []).forEach((f) => f(v)); return v; };
  const novo = async () => { await espera(460); log = []; };
  ev("pointerdown", 10, 10); ev("pointerup", 11, 10);
  t.igual("toque: nada, e o clique passa", [log, ev("click", 11, 10).evitado], [[], false]);
  await novo(); ev("pointerdown", 10, 10); ev("pointermove", 10, 40); const rola = ev("touchmove", 10, 40).evitado; await espera(450); ev("pointercancel", 10, 60);
  t.igual("dedo que anda logo é rolagem: não abre menu nem segura a página", [log, rola], [[], false]);
  await novo(); ev("pointerdown", 10, 10); await espera(450); ev("pointerup", 10, 10);
  t.igual("toque longo: o menu uma vez, e o clique do fim não abre a ficha", [log, ev("click", 10, 10).evitado], [["menu"], true]);
  {
    const camada = doc.createElement("div"), opcao = doc.createElement("button"); camada.className = "menu-icone__camada"; camada.appendChild(opcao); doc.body.appendChild(camada);
    await novo(); ev("pointerdown", 10, 10); await espera(450); ev("pointerup", 10, 10);
    t.igual("  nem a opção do menu que abriu debaixo do dedo", ev("click", 10, 10, { target: opcao }).evitado, true);
    await novo(); ev("pointerdown", 10, 10); await espera(450); ev("pointerup", 10, 10); ev("pointerdown", 12, 80, { target: opcao }); ev("pointerup", 12, 80, { target: opcao });
    t.igual("  mas o toque seguinte nela vale, por mais rápido que seja", ev("click", 12, 80, { target: opcao }).evitado, false);
    camada.remove();
  }
  await novo(); ev("pointerdown", 10, 10); await espera(450); ev("contextmenu", 10, 10); ev("pointermove", 40, 40); t.ok("  continuar o gesto vira arraste, e a página não rola", G.ativo() && ev("touchmove", 40, 40).evitado); ev("pointerup", 40, 40);
  t.igual("  o menu fecha, sem abrir de novo pelo navegador, e solta uma vez", log, ["menu", "fecha", "arraste", "solta"]);
  const interrompe = async (nome, fn) => { await novo(); ev("pointerdown", 10, 10); await espera(450); ev("pointermove", 40, 40); fn(); ev("pointerup", 40, 40); t.igual("  " + nome + " desiste, e soltar depois não faz nada", log.slice(2), ["arraste", "cancela"]); };
  await interrompe("pointercancel", () => ev("pointercancel", 40, 40));
  await interrompe("Esc", () => ev("keydown", 0, 0, { key: "Escape" }));
  await interrompe("perder o foco da janela", () => gW.blur.forEach((f) => f({})));
  await interrompe("girar o aparelho", () => gW.orientationchange.forEach((f) => f({})));
  await interrompe("um segundo dedo", () => ev("pointerdown", 80, 80, { pointerId: 2, isPrimary: false }));
  await novo(); ev("pointerdown", 10, 10, { pointerType: "mouse" }); ev("pointermove", 20, 10, { pointerType: "mouse" }); ev("pointerup", 20, 10, { pointerType: "mouse" });
  t.igual("mouse: arrasta ao mover, sem toque longo", log, ["fecha", "arraste", "solta"]);
  await novo(); ev("keydown", 0, 0, { key: "F10", shiftKey: true }); t.igual("Shift+F10 abre o menu", log, ["menu"]);
  ul.remove();
}

t.grupo("A tela · um pedido por gesto, em fila, contra respostas perdidas e velhas");
{
  let avisos = [], confirmou = [], resposta = true;
  ["aviso", "avisoErro", "avisoAtencao", "avisoOk", "avisoDeFalha"].forEach((k) => { RAMAUI[k] = (x) => { avisos.push(k); }; });
  RAMAUI.confirmar = (o) => { confirmou.push(o.texto); return Promise.resolve(resposta); };
  globalThis.RAMAArrastar = { anunciar() {} };
  globalThis.RAMAUtil.esperar = () => espera(1);
  let n = 0, srv, rede, pedidos;
  const organizacao = () => ({ disponivel: true, ordem: { disponivel: true }, pastas: copia(srv.pastas), itens: Object.fromEntries(srv.personagens.map((p) => [p.id, { pastaId: p.pastaId || null, posicao: p.posicao }])) });
  globalThis.RAMAApi = { novaOperacao: () => "op" + (++n), frase: () => ({ titulo: "X" }),
    async organizarPersonagens(pedido, op) {
      pedidos.push(pedido.tipo + " " + op); await espera(3);
      if (rede === "sem") return { ok: false, erro: "sem_conexao" };
      const x = M.aplicar(srv, pedido); if (x.ok) srv = x.estado;
      if (rede === "perde") { rede = ""; return { ok: false, erro: "sem_conexao" }; }
      return x.ok ? { ok: true, dados: { organizacao: organizacao() } } : { ok: false, erro: x.erro, dados: { organizacao: organizacao(), pastaId: x.pastaId } };
    } };
  function monta() {
    srv = base(); rede = ""; pedidos = []; avisos = []; confirmou = []; resposta = true;
    const v = { registros: copia(srv.personagens), pastas: copia(srv.pastas), estado: { pasta: "todos", busca: "", porSistema: "" }, desenhos: 0 };
    const P = { modoIcones: () => true, celular: () => true, disponivel: () => true, pastaPorId: (id) => v.pastas.find((p) => p.id === id) || null, registroPorId: (id) => v.registros.find((p) => p.id === id) || null,
      ordenarPastas() {}, nomeDoLugar: (id) => id, semResposta: (x) => ["prazo", "sem_conexao"].includes(x.erro), ocupada: () => false };
    v.receber = () => { v.registros = copia(srv.personagens); v.pastas = copia(srv.pastas); };
    v.S = globalThis.RAMAPersonagensIcones.criar({ P, O: globalThis.RAMAOrganizacaoPersonagens, estado: v.estado, ocupados: {}, painel: () => doc.body, contexto: () => "meus", registros: () => v.registros, pastas: () => v.pastas, definirPastas: (l) => { v.pastas = l; },
      organizacao: () => ({ disponivel: true, ordem: { disponivel: true } }), desenhar: () => { v.desenhos++; }, carregar() {}, gravarEndereco() {},
      reler: async () => { const m = v.S.marca(); await espera(3); if (rede === "sem") return false; v.receber(); v.S.conciliar(m); return true; } });
    v.ver = () => ver({ pastas: v.pastas, personagens: v.registros });
    return v;
  }
  let v = monta();
  v.S.assumirMovimento("otto", "A"); v.S.assumirMovimento("luna", "B");
  t.igual("a tela muda na hora, com os dois gestos", v.ver(), "iris A B caio · A=bento,aurora,otto B=dante,sofia,luna");
  await espera(40);
  t.igual("e fica assim depois das respostas, uma por gesto", [v.ver() === ver(srv), pedidos], [true, ["mover op1", "mover op2"]]);
  v = monta(); srv = faz(srv, mover("c:otto", null, "A"));
  v.S.assumirMovimento("otto", "B"); await espera(40);
  t.ok("conflito: pergunta dizendo onde está e para onde ia", /agora está no fim de “A”, depois de aurora\. Você escolheu em “B”/.test(confirmou[0] || ""));
  t.igual("  confirmado, existe uma vez, no destino escolhido", v.ver(), "iris A luna B caio · A=bento,aurora B=dante,sofia,otto");
  v = monta(); resposta = false; srv = faz(srv, mover("c:otto", null, "A")); v.S.assumirMovimento("otto", "B"); await espera(40);
  t.igual("  recusado, fica onde a outra tela pôs", v.ver(), "iris A luna B caio · A=bento,aurora,otto B=dante,sofia");
  v = monta(); rede = "perde"; v.S.assumirMovimento("otto", "A"); await espera(150);
  t.igual("resposta perdida: o mesmo pedido, com o mesmo id, confirma; sem erro na tela", [v.ver() === ver(srv), pedidos.length, new Set(pedidos).size, avisos.includes("avisoErro")], [true, 2, 1, false]);
  v = monta(); rede = "sem"; v.S.assumirMovimento("otto", "A"); await espera(150);
  t.igual("sem rede: volta ao confirmado e avisa", [v.ver(), avisos], [ver(base()), ["avisoErro"]]);
  v = monta(); srv = faz(srv, { tipo: "excluir_pasta", pastaId: "A" }); v.S.assumirMovimento("otto", "A"); await espera(40);
  t.igual("a pasta sumiu: adota a organização e ninguém se perde", [v.ver(), v.registros.length], ["iris bento aurora otto luna B caio · B=dante,sofia", 8]);
  v = monta(); { const m = v.S.marca(), velha = [copia(srv.personagens), copia(srv.pastas)]; v.S.assumirMovimento("otto", "A"); await espera(40); v.registros = velha[0]; v.pastas = velha[1]; v.S.conciliar(m); }
  t.igual("uma listagem que saiu antes não desfaz o gesto confirmado", v.ver(), "iris A luna B caio · A=bento,aurora,otto B=dante,sofia");
  v = monta(); v.S.assumirMovimento("bento", null);
  t.igual("retirar sem escolher o lugar: ao lado da pasta", v.ver(), "iris A bento otto luna B caio · A=aurora B=dante,sofia");
}

t.grupo("Onde está ligado");
const ler = async (c) => (await Deno.readTextFile(new URL("../" + c, import.meta.url))).replaceAll("\r\n", "\n");
const gs = await ler("backend/Codigo.gs"), marca = (x) => "/* " + x + " js/ordem-manual.js */";
t.ok("a cópia da conta no servidor é idêntica", gs.slice(gs.indexOf(marca(">>>")) + marca(">>>").length, gs.indexOf(marca("<<<"))).trim() === (await ler("js/ordem-manual.js")).trim());
const telaI = await ler("js/personagens-icones.js"), pagina = await ler("js/paginas/personagens.js"), telaP = await ler("js/pastas-tela.js"), hb = await ler("js/paginas/homebrew.js"), html = await ler("personagens/index.html");
t.ok("só Personagens tem a tela inicial: o Homebrew não a pede", /superficie: \{/.test(pagina) && !/superficie|RAMAPersonagensIcones/.test(hb) && !/js\/personagens-icones/.test(await ler("homebrew/index.html")));
t.ok("ela só vale no modo Ícones, no celular e em Meus personagens", /function ativa\(\) \{ return P\.modoIcones\(\) && P\.celular\(\) && c\.contexto\(\) === "meus"; \}/.test(await ler("js/personagens-icones.js")));
t.ok("os módulos entram antes da página", html.indexOf("ordem-manual.js") > 0 && html.indexOf("gesto-icones.js") < html.indexOf("js/personagens-icones.js") && html.indexOf("js/personagens-icones.js") < html.indexOf("paginas/personagens.js"));
t.ok("trocar para Compartilhados comigo fecha a pasta aberta (pela função que existe)", /P\.fecharExpansao\(true\);\n\s*S\.sair\(\);/.test(pagina) && !/[^.]fecharExpansao\(true\)/.test(pagina));
t.ok("gravar o endereço não apaga o degrau do histórico", /replaceState\(global\.history\.state,/.test(pagina));
t.ok("toda gravação de organização passa pela mesma fila", ["criarPasta", "renomearPasta", "excluirPasta", "moverPersonagem"].every((f) => new RegExp("S\\.emSerie\\(function \\(\\) \\{ return global\\.RAMAApi\\." + f).test(pagina)));
t.ok("a API manda uma chave por gesto e tem frase para as recusas", /organizar_personagens: true/.test(await ler("js/api.js")) && /organizacao_mudou: \{/.test(await ler("js/api.js")) && /ordem_indisponivel: \{/.test(await ler("js/api.js")));
t.ok("o menu ouve o teclado mesmo sem o foco (o dedo que levanta tira o foco dele), e para ao fechar", ["add", "remove"].every((x) => new RegExp("function flutuar[\\s\\S]*document\\." + x + "EventListener\\(\"keydown\", teclado, true\\)").test(telaI)));
t.ok("mover pela lista usa a tela inicial quando é ela que está aberta", /c\.superficie && c\.superficie\.assumirMovimento\(/.test(telaP));

console.log(`\n${FORTE}${passaram + falharam} verificações${FIM} · ${VERDE}${passaram} ok${FIM} · ${falharam ? VERMELHO : CINZA}${falharam} falhas${FIM}`);
Deno.exit(falharam ? 1 : 0);
