/* =====================================================================
   R.A.M.A. — testes: a organização da biblioteca, inteira ou por terminar
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-biblioteca-integridade.js
       deno run --allow-read testes/executar-biblioteca-integridade.js --servico-avancado

   O backend de verdade no Apps Script simulado, com a execução encerrada em
   CADA gravação de cada operação (planilha e flush), com e sem o buffer
   perdido; a recuperação por outra sessão, também ela encerrada; o pedido
   repetido depois; o pedido que CRIOU o que se excluiu, mandado de novo a
   qualquer altura; e a planilha recusando gravar. Confere o que o site
   recebe e as linhas cruas das abas. Dados sintéticos.

   O que isto NÃO prova: o simulador imita as garantias documentadas do
   Google, não as mede.
   ===================================================================== */

import { ambiente, t, A, B, C, entrar, id, op, pedidoDe, criarPasta, ch, criar, organizar, mover, excluir, ver, cru, alheias, conteudos, conta, pendente, olhar, folha, linhasDe, restaurar, fotografar, novaPasta, PRONTO, FAROL } from "./biblioteca-cenario.js";

t.grupo("O cenário");
t.igual("a biblioteca do pedido, no site e na planilha", [ver(), cru()], [FAROL, { arvore: FAROL, sobras: 0 }]);
t.ok("com Personagens, pastas de mesmo nome e outras contas nas mesmas abas", linhasDe("PASTAS").some((p) => p.ownerId === A.id && p.nome === "Relíquias" && !String(p.id).startsWith("hb-"))
  && linhasDe("HOMEBREW_FAVORITOS").some((f) => f.ownerId === B.id) && linhasDe("PERSONAGENS_ORGANIZACAO").some((l) => l.ownerId === A.id && l.sistema !== "homebrew" && l.pastaId));

/* ---------- partidas ---------- */

/* Com a ordem manual sem folga: pôr algo no meio renumera pasta, criação e
   favorito. */
["Campanha do Eclipse/", "Solta", "Relíquias/", "Pública da Ana", "Campanha do Farol/"].forEach((n) => organizar(mover(n, null, { lugar: "fim" })));
{ let k = 0; const p = folha("PASTAS"), v = folha("PERSONAGENS_ORGANIZACAO");
  ["Campanha do Eclipse/", "Solta", "Relíquias/", "Pública da Ana", "Campanha do Farol/"].forEach((n) => { const l = p.linhas.find((x) => x[0] === id[n]) || v.linhas.find((x) => x[0] === id[n]); l[(p.linhas.includes(l) ? p : v).linhas[0].indexOf("posicao")] = ++k; }); }
const APERTADA = fotografar();
/* Com criações públicas de outras contas para favoritar. */
restaurar(PRONTO);
["Pública 1", "Pública 2", "Pública 3"].forEach((n) => criar(B, n, { visibilidade: "publico" }));
const COM_PUBLICAS = fotografar();
/* Uma biblioteca que ninguém arrumou à mão: nenhuma linha tem posição. */
restaurar(PRONTO);
["PASTAS", "PERSONAGENS_ORGANIZACAO", "HOMEBREW_FAVORITOS"].forEach((aba) => { const f = folha(aba), c = f.linhas[0]; f.linhas.slice(1).forEach((l) => { if (l[c.indexOf("ownerId")] === A.id && (c.indexOf("sistema") < 0 || l[c.indexOf("sistema")] === "homebrew")) l[c.indexOf("posicao")] = ""; }); });
const NUNCA_ARRUMADA = fotografar();
restaurar(PRONTO);

const RESTO = " Relíquias(Medalhão de Vidro) Pública da Ana Solta", ECLIPSE = "Campanha do Eclipse(Armas(Lâmina do Eclipse))", FAROL_INTEIRA = "Campanha do Farol(Armas(Espingarda Antiga Revólver da Vigília) Rituais(*Ecos do Abismo Luz do Farol))";
const subpasta = novaPasta();
const OPERACOES = [
  ["criar uma subpasta", PRONTO, () => ({ tipo: "criar_pasta", pasta: { id: subpasta, nome: "Munições" }, para: id["Campanha do Farol/Armas/"] }), FAROL.replace("Armas(Espingarda", "Armas(Munições() Espingarda")],
  ["renomear uma pasta", PRONTO, () => ({ tipo: "renomear_pasta", pastaId: id["Campanha do Eclipse/"], nome: "Campanha do Zênite" }), FAROL_INTEIRA + " " + ECLIPSE.replace("Eclipse(", "Zênite(").replace("Campanha do Eclipse", "Campanha do Zênite") + RESTO],
  ["mover uma árvore inteira (exemplo B)", PRONTO, () => mover("Campanha do Farol/", "Relíquias/"), ECLIPSE + " Relíquias(" + FAROL_INTEIRA + " Medalhão de Vidro) Pública da Ana Solta"],
  ["mover uma criação que nunca foi guardada", PRONTO, () => mover("Solta", "Campanha do Eclipse/Armas/"), ECLIPSE.replace("Lâmina do Eclipse", "Lâmina do Eclipse Solta") + " " + FAROL_INTEIRA + " Relíquias(Medalhão de Vidro) Pública da Ana"],
  ["mover pasta, criações e favorito de uma vez", PRONTO, () => mover(["Campanha do Eclipse/Armas/", "Medalhão de Vidro", "*Ecos do Abismo", "Solta"], "Campanha do Farol/Rituais/"),
    "Campanha do Eclipse() Campanha do Farol(Armas(Espingarda Antiga Revólver da Vigília) Rituais(Armas(Lâmina do Eclipse) *Ecos do Abismo Luz do Farol Medalhão de Vidro Solta)) Relíquias() Pública da Ana"],
  ["mover com um nome novo para o conflito", PRONTO, () => mover("Campanha do Eclipse/Armas/", "Campanha do Farol/", { nomes: { [id["Campanha do Eclipse/Armas/"]]: "Armas (2)" } }),
    "Campanha do Eclipse() Campanha do Farol(Armas(Espingarda Antiga Revólver da Vigília) Armas (2)(Lâmina do Eclipse) Rituais(*Ecos do Abismo Luz do Farol)) Relíquias(Medalhão de Vidro) Pública da Ana Solta"],
  ["pôr num lugar sem folga: renumera", APERTADA, () => mover("Campanha do Farol/", null, { antes: ch("Solta"), depois: ch("Campanha do Eclipse/"), lugar: "entre" }), ECLIPSE + " " + FAROL_INTEIRA + " Solta Relíquias(Medalhão de Vidro) Pública da Ana"],
  ["excluir a pasta e manter o conteúdo (exemplo C)", PRONTO, () => ({ tipo: "excluir_pasta", pastaId: id["Campanha do Farol/"] }), ECLIPSE + " Armas(Espingarda Antiga Revólver da Vigília) Rituais(*Ecos do Abismo Luz do Farol) Relíquias(Medalhão de Vidro) Pública da Ana Solta"],
  ["excluir só a pasta, numa biblioteca que nunca foi arrumada", NUNCA_ARRUMADA, () => ({ tipo: "excluir_pasta", pastaId: id["Campanha do Farol/"], visto: "Campanha do Farol" }), ECLIPSE + " Armas(Espingarda Antiga Revólver da Vigília) Rituais(*Ecos do Abismo Luz do Farol) Relíquias(Medalhão de Vidro) Pública da Ana Solta"],
  ["excluir a pasta e todo o conteúdo (exemplo D)", PRONTO, () => excluir("Campanha do Farol/"), ECLIPSE + RESTO],
  ["excluir criações, pasta e favorito marcados juntos", PRONTO, () => excluir(["Solta", "Pública da Ana", "Campanha do Eclipse/", "*Ecos do Abismo"]), FAROL_INTEIRA.replace("*Ecos do Abismo ", "") + " Relíquias(Medalhão de Vidro)"],
  ["favoritar uma", COM_PUBLICAS, () => ({ tipo: "favoritar", itens: [ch("*Pública 1")], para: "" }), FAROL.replace("Pública da Ana", "*Pública 1 Pública da Ana")],
  ["favoritar várias numa pasta", COM_PUBLICAS, () => ({ tipo: "favoritar", itens: ["*Pública 1", "*Pública 2", "*Pública 3"].map(ch), para: id["Relíquias/"] }), FAROL.replace("Medalhão de Vidro", "Medalhão de Vidro *Pública 1 *Pública 2 *Pública 3")],
  ["desfavoritar", PRONTO, () => ({ tipo: "desfavoritar", itens: [ch("*Ecos do Abismo")] }), FAROL.replace("*Ecos do Abismo ", "")],
  ["excluir uma criação pela ação de antes", PRONTO, null, FAROL.replace(" Revólver da Vigília", ""), () => ({ acao: "excluir_homebrew", homebrewId: id["Revólver da Vigília"] })],
];

/* O pedido que criou cada uma, de novo: existe ainda, foi excluída, ou voltou? */
const recriar = (F, quais) => quais.map((n) => { const r = F(JSON.parse(JSON.stringify(pedidoDe[n]))); return !r.ok ? r.erro : r.repetida ? "existe" : "VOLTOU"; });
const contar = () => { const c = ambiente.contador; return c.setValues + c.appendRow + c.deleteRow + c.propriedadesSet + ambiente.flush.vezes; };
for (const [nome, partida, pedido, esperado, direto] of OPERACOES) {
  t.grupo("Encerrada no meio · " + nome);
  restaurar(partida);
  const corpo = direto ? direto() : { acao: "organizar_homebrew", pedido: pedido(), operacaoId: op() };
  restaurar(partida);
  const inicio = ver(), foraAntes = alheias(), tinha = linhasDe("HOMEBREW").map((h) => h.id);
  restaurar(partida);
  ambiente.contador.zerar();
  const antes = contar(), r0 = A(corpo), N = contar() - antes, fim = ver(), c0 = cru(), conteudoFim = conteudos(), ficaram = linhasDe("HOMEBREW").map((h) => h.id);
  const sairam = Object.keys(pedidoDe).filter((n) => tinha.includes(id[n]) && !ficaram.includes(id[n]));
  t.ok(`sem interrupção: ${N} gravações, e o resultado inteiro`, r0.ok && fim === esperado && fim !== inicio && c0.arvore === fim && !c0.sobras && alheias() === foraAntes, `${r0.erro || ""} ${fim} ${JSON.stringify(c0)}`);

  const ruins = [], recuperou = { antes: 0, depois: 0 };
  for (const perderBuffer of [false, true]) {
    for (let k = 1; k <= N; k++) {
      restaurar(partida);
      ambiente.matarEm({ escritas: true, vez: k, perderBuffer });
      A(corpo);
      const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); ambiente.cache.clear();
      const onde = `gravação ${k}${perderBuffer ? ", buffer perdido" : ""}`;
      if (!morreu) ruins.push(`${onde}: não morreu`);
      /* Outra sessão, noutro aparelho: a biblioteca já mostra um dos dois
         estados inteiros, e as linhas dizem o mesmo. */
      const F = entrar("ana"), visto = ver(F), c = cru();
      if (visto !== inicio && visto !== fim) ruins.push(`${onde}: ${visto}`);
      if (c.arvore !== visto || c.sobras || pendente()) ruins.push(`${onde}, cru: ${JSON.stringify(c)} ${pendente()}`);
      recuperou[visto === fim ? "depois" : "antes"]++;
      /* E o mesmo pedido de novo chega ao fim uma vez só. */
      const r = F(corpo), c2 = cru();
      if (!r.ok && !(direto && r.erro === "nao_encontrado")) ruins.push(`${onde}, repetição: ${r.erro}`);
      if (ver(F) !== fim || c2.arvore !== fim || c2.sobras || pendente()) ruins.push(`${onde}, repetição: ${ver(F)} ${JSON.stringify(c2)}`);
      if (conteudos() !== conteudoFim) ruins.push(`${onde}: o conteúdo de uma criação mudou`);
      if (alheias() !== foraAntes) ruins.push(`${onde}: mexeu em linha alheia`);
      if (sairam.length) {
        const de = recriar(F, sairam), c3 = cru();
        if (de.some((x) => x !== "homebrew_excluido") || c3.arvore !== fim || c3.sobras) ruins.push(`${onde}, criar de novo: ${de} ${JSON.stringify(c3)}`);
      }
    }
  }
  t.ok(`encerrada em cada uma, com e sem o buffer (${2 * N} casos): sempre inteira — ${recuperou.antes} voltaram ao antes, ${recuperou.depois} terminaram`, !ruins.length && recuperou.antes > 0 && recuperou.depois > 0, ruins.slice(0, 3).join(" ; "));

  /* Quem chega primeiro depois da queda é o pedido que CRIOU o que saía. */
  if (sairam.length) {
    const voltas = [];
    for (const perderBuffer of [false, true]) {
      for (let k = 1; k <= N; k++) {
        restaurar(partida);
        ambiente.matarEm({ escritas: true, vez: k, perderBuffer }); A(corpo); ambiente.novaExecucao(); ambiente.removerGanchos(); ambiente.cache.clear();
        const F = entrar("ana"), de = recriar(F, sairam), c = cru(), aindaAntes = c.arvore === inicio;
        if (de.some((x) => x !== (aindaAntes ? "existe" : "homebrew_excluido")) || (!aindaAntes && c.arvore !== fim) || c.sobras) voltas.push(`${k}${perderBuffer ? "p" : ""}: ${de} ${JSON.stringify(c)}`);
        F(corpo); const outra = recriar(F, sairam);
        if (outra.some((x) => x !== "homebrew_excluido") || cru().arvore !== fim) voltas.push(`${k}${perderBuffer ? "p" : ""}, depois: ${outra}`);
      }
    }
    t.ok(`o pedido que criou ${sairam.length === 1 ? "a que sai" : "as " + sairam.length + " que saem"} chega logo depois da queda (${2 * N} casos): nada volta`, !voltas.length, voltas.slice(0, 3).join(" ; "));
  }

  /* A recuperação também morre, em cada gravação dela. */
  let casos = 0, anotou = false; const duplas = [];
  for (let k = 2; k <= N; k++) {
    for (let j = 1; j < 14; j++) {
      const interromper = () => { restaurar(partida); ambiente.matarEm({ escritas: true, vez: k }); A(corpo); ambiente.novaExecucao(); ambiente.removerGanchos(); };
      interromper();
      if (!pendente()) break;
      anotou = true;
      ambiente.matarEm({ escritas: true, vez: j, perderBuffer: j % 2 === 0 });
      ver(); const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); ambiente.cache.clear();
      const F = entrar("ana"), depois = [ver(F), cru(), pendente()], de = recriar(F, sairam);
      if (de.some((x) => x !== "homebrew_excluido") || cru().arvore !== fim) duplas.push(`${k}/${j}, criar de novo: ${de}`);
      /* A que falha sem morrer é uma tela que alguém vê. */
      interromper();
      ambiente.falharUmaVez({ escritas: true, vez: j }); const meio = ver(); ambiente.removerGanchos();
      if (meio !== fim) duplas.push(`${k}/${j}: a biblioteca mostrou ${meio}`);
      if (depois[0] !== fim || depois[1].arvore !== fim || depois[1].sobras || depois[2]) duplas.push(`${k}/${j}: ${JSON.stringify(depois)}`);
      casos++;
      if (!morreu) break;
    }
  }
  if (anotou) t.ok(`a recuperação também encerrada (${casos} casos): mostra o fim, e a tentativa seguinte o grava`, !duplas.length && casos > 0, duplas.slice(0, 3).join(" ; "));
  else t.ok("uma linha só, numa gravação só: nunca fica nada por terminar", N === 2, "gravações: " + N);
}

t.grupo("A planilha recusando gravar");
restaurar(PRONTO);
const pedidoD = excluir("Campanha do Farol/"), corpoD = { acao: "organizar_homebrew", pedido: pedidoD, operacaoId: op() };
for (let i = 0; i < 60; i++) ambiente.falharUmaVez({ aba: "PASTAS", metodo: "clearContent" });
let r = A(corpoD);
t.igual("a exclusão não termina: o servidor não afirma nada", r.erro, "servidor_falhou");
let l = A({ acao: "biblioteca_homebrew" });
t.igual("  a biblioteca já mostra o fim dela, e diz que está pendente", [ver(), l.dados.organizacao.pendente], [ECLIPSE + RESTO, true]);
t.igual("  nenhum outro gesto parte do meio", organizar(mover("Solta", "Relíquias/")).erro, "servidor_falhou");
t.igual("  nem criar, nem publicar: tudo espera a exclusão", [A({ acao: "salvar_homebrew", operacaoId: op(), dados: { tipo: "item", nome: "Nova" } }).erro, A({ acao: "visibilidade_homebrew", homebrewId: id.Solta, visibilidade: "publico" }).erro], ["servidor_falhou", "servidor_falhou"]);
t.igual("  nem uma prévia de outra exclusão", A({ acao: "previa_excluir_homebrew", itens: [ch("Solta")] }).erro, "organizacao_indisponivel");
t.igual("  Personagens não é atingido: continua organizando", A({ acao: "criar_pasta", nome: "Durante" }).ok, true);
ambiente.removerGanchos();
t.igual("  quando ela volta, tudo termina", [organizar(mover("Solta", "Relíquias/")).ok, ver(), cru().sobras, pendente()], [true, ECLIPSE + " Relíquias(Medalhão de Vidro Solta) Pública da Ana", 0, false]);
t.igual("  e repetir a exclusão confirmada não faz mais nada", [A(corpoD).ok, ver()], [true, ECLIPSE + " Relíquias(Medalhão de Vidro Solta) Pública da Ana"]);

restaurar(PRONTO); ambiente.trava.negar = true;
r = organizar(mover("Solta", "Relíquias/")); ambiente.trava.negar = false;
t.igual("servidor ocupado é recusa certa: nada foi anotado nem gravado", [r.erro, ver(), pendente()], ["ocupado", FAROL, false]);

/* Falha de leitura no meio da conferência: nenhuma afirmação. */
restaurar(PRONTO); const v0 = olhar();
ambiente.falharUmaVez({ aba: "HOMEBREW_FAVORITOS", metodo: "getValues" });
if (!globalThis.servicoAvancado || !globalThis.servicoAvancado()) {
  r = organizar(mover("Campanha do Farol/", "Relíquias/"), { viu: v0 });
  t.igual("falha ao ler uma das abas: recusa inteira, nada muda", [r.ok, cru()], [false, { arvore: FAROL, sobras: 0 }]);
}

t.grupo("A linha da conta");
restaurar(PRONTO);
for (let i = 0; i < 130; i++) {
  const p = novaPasta(); organizar({ tipo: "criar_pasta", pasta: { id: p, nome: "Passageira" }, para: "" }); organizar({ tipo: "excluir_pasta", pastaId: p });
}
const linha = conta();
t.ok("260 operações depois, ela não cresce: até 120 retiradas, em " + String(linha.antigas).length + " caracteres", String(linha.antigas).split(" ").length <= 121 && !linha.operacao && !linha.resumo, String(linha.antigas).split(" ").length);
t.igual("  e a biblioteca está como antes", [ver(), cru().sobras], [FAROL, 0]);
t.igual("  sem nada nas propriedades do projeto", [...ambiente.propriedades.keys()].filter((k) => /ORG|HOMEBREW|BIBLIOTECA/i.test(k)), []);

t.fim();
