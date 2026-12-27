/* =====================================================================
   R.A.M.A. — a edição da ficha Universal (sem navegador)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-edicao-universal.js

   Clica nos controles reais das abas Geral e Perícias sobre um DOM
   mínimo: o rascunho das janelas, cancelar, aplicar, validação, a ficha
   que muda com a janela aberta, o componente apagado e o acesso perdido.
   No fim, a mescla da sincronização e a junção dos editores
   compartilhados. Dados sintéticos; layout se confere no navegador.
   ===================================================================== */

import { clicar, escolher, escrever, instalar } from "./dom-minimo.js";

const doc = instalar(globalThis);
for (const c of ["js/config.js", "js/util.js", "js/sistemas.js", "js/sync.js", "js/ui.js", "js/dados.js", "js/habilidades.js", "js/criaturas.js", "js/testes-universais.js", "js/progressao.js", "js/ficha.js",
  "js/organizar.js", "js/validacao.js", "js/salvar.js", "js/paginas/ficha-regras-teste.js", "js/paginas/ficha-referencias.js", "js/paginas/ficha-edicao.js", "js/paginas/ficha-geral.js", "js/paginas/ficha-pericias.js", "js/paginas/progressao-editor.js", "js/paginas/ficha-progressao.js"]) {
  try { (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url))); } catch (e) { console.error(`Falhou ao carregar ${c}: ${e.message}\n${e.stack}`); Deno.exit(1); }
}
const F = RAMAFicha, U = RAMAUtil, S = RAMASync, T = RAMATestes;
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const grupo = (x) => console.log(`\n${FORTE}${x}${FIM}`);
const ok = (n, c, d) => { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}  ${CINZA}${d === undefined ? "" : typeof d === "string" ? d : JSON.stringify(d)}${FIM}`); } };
const igual = (n, a, b) => ok(n, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) + " ≠ " + JSON.stringify(b));
const espera = (ms = 5) => new Promise((r) => setTimeout(r, ms));

const at = (id, nome, sigla, valor, dado, x) => Object.assign({ id, nome, sigla, valor, dado, formula: "", contagem: "maior" }, x);
const pe = (id, nome, atributoId, bonus, x) => Object.assign({ id, nome, atributoId, bonus, bonusTemporario: 0, dadosExtras: [], formula: "", contagem: "soma" }, x);
function ficha() {
  return F.normalizarFicha({
    schemaVersion: F.VERSAO_SCHEMA, tipoFicha: "universal", nome: "Íris de Teste",
    atributos: [at("a-for", "Força", "FOR", 2, "2d20"), at("a-agi", "Agilidade", "AGI", 3, "3d20"), at("a-int", "Intelecto", "INT", 1, "1d20")],
    status: [{ id: "st", nome: "Vida", atual: 20, maximo: 30 }],
    defesa: { dt: 10, esquiva: 12, bloqueio: 3, resistencia: 5, campos: [{ id: "d1", nome: "Armadura", valor: 4 }] },
    pericias: [pe("p-luta", "Luta", "a-for", 5), Object.assign(T.novaSubpericia(pe("p-luta", "Luta", "a-for", 5)), { id: "s-faca", nome: "Facas" }), pe("p-corre", "Correr", "a-agi", 0)],
    camposCustomizados: [Object.assign(F.criarCampo("formula", { id: "c1", nome: "Golpe" }), { formula: "2d6 + @FOR" }), Object.assign(F.criarCampo("recurso", { id: "c2", nome: "Energia" }), { valor: 6, maximo: 10 })],
  });
}

/* Uma página: o contexto que js/paginas/ficha.js dá às abas. */
function pagina(o) {
  const p = Object.assign({ ficha: ficha(), pode: true, aba: "geral", gravacoes: 0, rascunhos: 0 }, o);
  const palco = doc.createElement("main");
  U.limpar(doc.body); doc.body.appendChild(palco);
  p.ctx = {
    get ficha() { return p.ficha; }, get foto() { return ""; }, get campanhas() { return []; }, get personagemId() { return "x"; },
    emEdicao: () => true, podeEditar: () => p.pode, ehDono: () => true, comoMestre: () => false, capacidades: () => ({}), revisao: () => 1, aba: () => p.aba,
    alterou() { p.gravacoes++; }, aoRascunho() { p.rascunhos++; }, atualizarTitulo() {}, definirFoto() {}, irParaAba() {}, nomeDaCampanha: () => "", definirCampanha() {},
    redesenhar() { p.desenhar(); }, atualizar() { p.desenhar(); },
  };
  p.desenhar = () => {
    U.limpar(palco);
    palco.appendChild(RAMASecaoGeral.blocoSuperior(p.ctx));
    palco.appendChild(p.aba === "pericias" ? RAMASecaoPericias.aba(p.ctx) : RAMASecaoGeral.aba(p.ctx));
  };
  p.desenhar();
  return p;
}
const janelas = () => doc.querySelectorAll(".r-fundo").filter((n) => !n.classList.contains("r-fundo--saindo")).map((n) => n.querySelector(".r-modal"));
const janela = () => janelas().pop() || null;
const foco = (k, raiz) => (raiz || doc).querySelectorAll("[data-foco]").filter((n) => n.dataset.foco === k).pop() || null;
const botao = (t) => janela() && janela().querySelectorAll("button").filter((b) => b.textContent.trim() === t).pop();
const abrir = (k) => { clicar(foco(k)); return janela(); };
const atr = (p, id = "a-for") => p.ficha.atributos.find((a) => a.id === id);
const per = (p, id) => p.ficha.pericias.find((a) => a.id === id);

grupo("Rascunho: nada sai da janela antes de Aplicar");
{
  const p = pagina(), antes = JSON.stringify(p.ficha);
  abrir("editar-atributo-a-for");
  escrever(foco("at-nome"), "Potência"); escrever(foco("at-sigla"), "POT"); escrever(foco("at-valor"), "9"); escrever(foco("at-formula"), "1d6 + @FOR");
  igual("editar não mexe na ficha", JSON.stringify(p.ficha), antes);
  ok("  mas avisa que há rascunho", p.rascunhos > 0 && RAMAEdicaoUniversal.temRascunho());
  clicar(botao("Cancelar")); await espera();
  igual("cancelar devolve nome, sigla, valor e fórmula", JSON.stringify(p.ficha), antes);
  ok("  sem gravação e sem rascunho", p.gravacoes === 0 && !RAMAEdicaoUniversal.temRascunho() && !janela());

  for (const k of ["editar-atributo-a-for", "editar-status-st", "editar-defesa-d1", "editar-campo-c1", "editar-campo-c2", "editar-identidade-ficha"]) { abrir(k); clicar(botao("Aplicar")); await espera(); }
  p.aba = "pericias"; p.desenhar();
  for (const k of ["editar-pericia-p-luta", "editar-pericia-s-faca"]) { abrir(k); clicar(botao("Aplicar")); await espera(); }
  ok("abrir e aplicar sem mudar: nenhuma gravação", p.gravacoes === 0 && !janela(), p.gravacoes);
}
grupo("Renomear um atributo citado");
{
  const p = pagina();
  abrir("editar-atributo-a-for"); escrever(foco("at-sigla"), "POT"); clicar(botao("Aplicar")); await espera();
  ok("as fórmulas acompanham, numa gravação só", atr(p).sigla === "POT" && p.ficha.camposCustomizados[0].formula === "2d6 + @POT" && p.gravacoes === 1, [p.ficha.camposCustomizados[0].formula, p.gravacoes]);
  igual("  e o vínculo da perícia é o mesmo", per(p, "p-luta").atributoId, "a-for");
}
grupo("Criar");
{
  const p = pagina(), antes = JSON.stringify(p.ficha);
  for (const k of ["atributo-adicionar", "status-adicionar", "defesa-adicionar"]) { abrir(k); clicar(botao("Cancelar")); await espera(); }
  abrir("campo-adicionar"); igual("campo novo: primeiro o tipo", janela().querySelectorAll("[data-foco]").map((n) => n.dataset.foco).filter((k) => k.startsWith("tipo-")).length, 6);
  clicar(foco("tipo-recurso")); await espera(); clicar(botao("Cancelar")); await espera();
  p.aba = "pericias"; p.desenhar(); abrir("pericia-adicionar"); clicar(botao("Cancelar")); await espera();
  ok("criar e cancelar não deixa componente vazio", JSON.stringify(p.ficha) === antes && p.gravacoes === 0);

  abrir("pericia-adicionar"); clicar(botao("Criar")); await espera();
  ok("sem nome, não cria e diz por quê", !!janela() && p.gravacoes === 0 && !janela().querySelector(".eu-recado").hidden);
  escrever(foco("pe-nome"), "Nadar"); clicar(botao("Criar")); await espera();
  ok("com nome, cria numa gravação", p.ficha.pericias.some((x) => x.nome === "Nadar") && p.gravacoes === 1);

  abrir("editar-pericia-p-luta"); clicar(foco("ed-subpericia")); escrever(foco("pe-nome"), "Socos"); clicar(botao("Criar")); await espera();
  ok("subperícia criada dentro da janela fica no rascunho da principal", !p.ficha.pericias.some((x) => x.nome === "Socos") && /Socos/.test(janela().textContent) && p.gravacoes === 1);
  clicar(botao("Cancelar")); await espera();
  ok("  cancelar a principal leva a subperícia junto", !p.ficha.pericias.some((x) => x.nome === "Socos") && p.gravacoes === 1);
}
grupo("Validação");
{
  const p = pagina();
  abrir("editar-atributo-a-for"); escrever(foco("at-dado"), "abacaxi"); clicar(botao("Aplicar")); await espera();
  ok("recusado: a janela fica, com o que foi escrito", !!janela() && foco("at-dado").value === "abacaxi" && p.gravacoes === 0);
  escrever(foco("at-dado"), "3d6"); clicar(botao("Aplicar")); await espera();
  ok("corrigido, aplica", atr(p).dado === "3d6" && p.gravacoes === 1);
}
grupo("Trocar o tipo de um campo");
{
  const p = pagina(), campo = () => p.ficha.camposCustomizados[1];
  abrir("editar-campo-c2"); clicar(foco("cp-tipo")); await espera(); clicar(foco("tipo-informacao")); await espera();
  ok("avisa antes o que se perde", /6/.test(janela().textContent) && /10/.test(janela().textContent), janela().textContent);
  clicar(botao("Manter Recurso")); await espera();
  ok("  manter não muda nada", foco("cp-maximo") && foco("cp-maximo").value === "10");
  clicar(foco("cp-tipo")); await espera(); clicar(foco("tipo-informacao")); await espera(); clicar(botao("Trocar o tipo")); await espera(); clicar(botao("Cancelar")); await espera();
  ok("  trocar e cancelar a janela devolve o recurso", campo().natureza === "recurso" && campo().valor === 6 && campo().maximo === 10 && p.gravacoes === 0, campo());
}
grupo("Subperícia: herdar e personalizar");
{
  const p = pagina({ aba: "pericias" });
  abrir("editar-pericia-s-faca");
  ok("a origem aparece", /herdado \+5, de Luta/i.test(janela().textContent), janela().textContent.slice(0, 260));
  escolher(foco("he-bonus"), "somar"); await espera(); escrever(foco("pe-bonus"), "2"); clicar(botao("Aplicar")); await espera();
  ok("só o bônus é dela", T.modo(per(p, "s-faca"), "bonus") === "somar" && T.modo(per(p, "s-faca"), "atributo") === "herdar" && T.bonusTotal(T.compor(p.ficha, per(p, "s-faca"))) === 7);
  abrir("editar-pericia-s-faca"); escolher(foco("he-bonus"), "herdar"); await espera(); clicar(botao("Aplicar")); await espera();
  igual("voltar a herdar mostra o da principal", foco("editar-pericia-s-faca").parentNode.querySelector(".eu-pericia__herdado").textContent, "+5");
}
grupo("A ficha muda com a janela aberta");
{
  /* Como faz a conciliação: a ficha inteira é trocada por outra. */
  const trocar = (p, fn) => { const f = U.copiar(p.ficha); fn(f); p.ficha = F.normalizarFicha(f); p.desenhar(); };
  let p = pagina({ aba: "pericias" });
  abrir("editar-pericia-p-luta"); escrever(foco("pe-bonus"), "8");
  trocar(p, (f) => { f.status[0].atual = 11; f.pericias[2].bonus = 4; });
  clicar(botao("Aplicar")); await espera();
  ok("o que veio de fora fica, e o da janela entra", per(p, "p-luta").bonus === 8 && p.ficha.status[0].atual === 11 && per(p, "p-corre").bonus === 4);

  p = pagina();
  abrir("editar-atributo-a-for"); escrever(foco("at-sigla"), "POT");
  trocar(p, (f) => { f.camposCustomizados.push(Object.assign(F.criarCampo("formula", { id: "c9", nome: "Novo" }), { formula: "1d4 + @FOR" })); });
  clicar(botao("Aplicar")); await espera();
  igual("uma fórmula que chegou no meio também acompanha a sigla", p.ficha.camposCustomizados.map((c) => c.formula).filter(Boolean), ["2d6 + @POT", "1d4 + @POT"]);

  p = pagina();
  abrir("editar-atributo-a-for"); escrever(foco("at-valor"), "7");
  trocar(p, (f) => { f.atributos[0].valor = 5; });
  clicar(botao("Aplicar")); await espera();
  ok("os dois mudaram o mesmo valor: pergunta, sem gravar", /conflitante/i.test(janela().textContent) && p.gravacoes === 0 && atr(p).valor === 5);
  clicar(botao("Usar tudo deste aparelho")); await espera();
  ok("  a escolha vale", atr(p).valor === 7 && p.gravacoes === 1, atr(p));

  p = pagina();
  abrir("editar-campo-c2"); escrever(foco("cp-nome"), "Fôlego");
  trocar(p, (f) => { f.camposCustomizados.splice(1, 1); });
  clicar(botao("Aplicar")); await espera();
  ok("o componente foi apagado em outro lugar: pergunta", /removido/.test(janela().textContent) && p.gravacoes === 0);
  clicar(botao("Voltar à janela")); await espera();
  ok("  voltar guarda o que foi escrito", foco("cp-nome").value === "Fôlego" && p.ficha.camposCustomizados.length === 1);

  p = pagina();
  abrir("editar-atributo-a-for"); escrever(foco("at-nome"), "Outra"); p.pode = false; clicar(botao("Aplicar")); await espera();
  ok("perdeu o acesso: nada é gravado e o texto continua ali", p.gravacoes === 0 && atr(p).nome === "Força" && foco("at-nome").value === "Outra" && !janela().querySelector(".eu-recado").hidden);
  p.pode = true; clicar(botao("Cancelar")); await espera();
}
grupo("Siglas repetidas: uma fórmula não troca de atributo");
{
  const f0 = (p) => p.ficha.camposCustomizados[0].formula;
  let p = pagina();
  abrir("editar-atributo-a-agi"); escrever(foco("at-sigla"), "FOR"); clicar(botao("Aplicar")); await espera();
  ok("AGI vira FOR, que já é de Força: não aplica, e diz de quem é", !!janela() && p.gravacoes === 0 && /Força/.test(janela().querySelector(".eu-recado").textContent) && foco("at-sigla").value === "FOR", janela() && janela().querySelector(".eu-recado").textContent);
  if (janela()) { escrever(foco("at-sigla"), "DES"); clicar(botao("Aplicar")); await espera(); }
  ok("  corrigida na mesma janela, aplica, e a fórmula continua de Força", atr(p, "a-agi").sigla === "DES" && f0(p) === "2d6 + @FOR" && p.gravacoes === 1, [atr(p, "a-agi").sigla, f0(p)]);

  /* A sequência que trocava o vínculo, com a ficha já repetida (de antes). */
  const repetida = () => { const f = ficha(); f.atributos[1].sigla = "FOR"; return f; };
  p = pagina({ ficha: repetida() });
  abrir("editar-atributo-a-agi"); escrever(foco("at-sigla"), "AGI"); clicar(botao("Aplicar")); await espera();
  igual("ficha antiga: Agilidade volta a AGI e @FOR segue com Força", [atr(p, "a-agi").sigla, f0(p), T.previaDaFormula(p.ficha, f0(p)).texto], ["AGI", "2d6 + @FOR", "2d6 + 2"]);
  p = pagina({ ficha: repetida() });
  abrir("editar-atributo-a-for"); escrever(foco("at-sigla"), "POT"); clicar(botao("Aplicar")); await espera();
  igual("  corrigindo pela Força, a fórmula vai com ela", [atr(p).sigla, f0(p), T.previaDaFormula(p.ficha, f0(p)).texto], ["POT", "2d6 + @POT", "2d6 + 2"]);
  p = pagina({ ficha: repetida() });
  abrir("editar-atributo-a-agi"); escrever(foco("at-valor"), "4"); clicar(botao("Aplicar")); await espera();
  ok("  e o resto do atributo se edita sem corrigir a sigla", atr(p, "a-agi").valor === 4 && atr(p, "a-agi").sigla === "FOR" && !janela());
  p = pagina({ ficha: repetida() });
  abrir("editar-atributo-a-agi");
  ok("  a janela mostra as fórmulas em dúvida, com quem vale hoje", !!foco("at-dono-0") && /Golpe/.test(janela().textContent) && foco("at-dono-0").value === "a-for", janela().textContent.slice(0, 500));
  if (foco("at-dono-0")) { escolher(foco("at-dono-0"), "a-agi"); await espera(); escrever(foco("at-sigla"), "AGI"); }
  clicar(botao("Aplicar")); await espera();
  igual("  a pessoa diz que era de Agilidade: só então o vínculo muda", [f0(p), T.previaDaFormula(p.ficha, f0(p)).texto, p.ficha.atributos.length], ["2d6 + @AGI", "2d6 + 3", 3]);
  p = pagina({ ficha: repetida() });
  abrir("menu-atributo-a-agi"); clicar(foco("menu-atributo-a-agi").parentNode.querySelectorAll("button").filter((b) => b.textContent.trim() === "Mover para antes")[0]); await espera();
  igual("  mudar a ordem da lista não troca o dono de @FOR", [p.ficha.atributos[0].id, T.previaDaFormula(p.ficha, f0(p)).texto], ["a-agi", "2d6 + 2"]);

  /* Nome × sigla, acento e maiúsculas: a comparação do interpretador. */
  for (const [campo, texto] of [["at-nome", "força"], ["at-nome", "FORCA"], ["at-nome", "for"], ["at-sigla", "forca"]]) {
    p = pagina(); abrir("editar-atributo-a-agi"); escrever(foco(campo), texto); clicar(botao("Aplicar")); await espera();
    ok(`Agilidade com ${campo.slice(3)} “${texto}”: não aplica`, !!janela() && p.gravacoes === 0); clicar(botao("Cancelar")); await espera();
  }
  p = pagina(); abrir("atributo-adicionar"); escrever(foco("at-nome"), "Fortuna"); escrever(foco("at-sigla"), "FOR"); clicar(botao("Criar")); await espera();
  ok("um atributo novo também não entra com a sigla de outro", !!janela() && p.ficha.atributos.length === 3);

  /* Pela sigla, pelo nome, com e sem acento, e em todo lugar. */
  const cheia = ficha();
  cheia.camposCustomizados[0].formula = "2d6 + @FOR + @Forca + @{Força} + rolar(@for) + @AGI";
  cheia.atributos[2].formula = "1d20 + @FORÇA";
  cheia.pericias[2].regras = T.normalizarRegras([{ id: "r1", nome: "Peso", ativa: true, sempre: true, ramos: [{ efeitos: [{ id: "e1", tipo: "rolagem", formula: "@FORd6 + @AGI" }] }] }]);
  cheia.testes = { campos: [], padroes: [T.normalizarPadrao({ id: "pd", nome: "Base", formula: "1d20 + @FOR" })] };
  p = pagina({ ficha: F.normalizarFicha(cheia) });
  const antes = JSON.stringify(p.ficha);
  abrir("editar-atributo-a-for"); escrever(foco("at-nome"), "Potência"); escrever(foco("at-sigla"), "POT"); clicar(botao("Cancelar")); await espera();
  igual("cancelar a renomeação devolve o mesmo, letra por letra", JSON.stringify(p.ficha), antes);
  abrir("editar-atributo-a-for"); escrever(foco("at-nome"), "Potência"); escrever(foco("at-sigla"), "POT"); clicar(botao("Aplicar")); await espera();
  igual("renomear nome e sigla atualiza só as referências dele", [f0(p), p.ficha.atributos[2].formula, per(p, "p-corre").regras[0].ramos[0].efeitos[0].formula, p.ficha.testes.padroes[0].formula],
    ["2d6 + @POT + @Potência + @{Potência} + rolar(@POT) + @AGI", "1d20 + @Potência", "@POTd6 + @AGI", "1d20 + @POT"]);
}
grupo("Fórmula e renomeação ao mesmo tempo");
{
  const trocar = (p, fn) => { const f = U.copiar(p.ficha); fn(f); p.ficha = F.normalizarFicha(f); p.desenhar(); };
  const renomear = (id, sigla, nome) => (f) => { const a = f.atributos.find((x) => x.id === id), era = a.sigla; a.sigla = sigla; if (nome) a.nome = nome; T.formulas(f).forEach((x) => { x.onde[x.chave] = x.onde[x.chave].replaceAll("@" + era, "@" + sigla); }); };
  const f0 = (p) => p.ficha.camposCustomizados[0].formula;
  const rola = (p, t) => { const v = T.previaDaFormula(F.normalizarFicha(U.copiar(p.ficha)), t || f0(p)); return v.ok ? v.texto : v.mensagem; };
  const recado = () => (janela() && janela().querySelector(".eu-recado") ? janela().querySelector(".eu-recado").textContent : "");

  let p = pagina();
  abrir("editar-campo-c1"); escrever(foco("cp-formula"), "3d6 + @AGI"); trocar(p, renomear("a-agi", "DES")); clicar(botao("Aplicar")); await espera();
  igual("caso A: escrevo @AGI, e AGI vira DES enquanto isso", [f0(p), rola(p)], ["3d6 + @DES", "3d6 + 3"]);

  p = pagina();
  abrir("editar-campo-c1"); escrever(foco("cp-formula"), "3d6 + @FOR"); trocar(p, renomear("a-for", "POT")); clicar(botao("Aplicar")); await espera();
  if (janela()) { clicar(botao("Usar tudo deste aparelho")); await espera(); }
  igual("caso B: a minha fórmula fica, com a sigla nova", [f0(p), rola(p)], ["3d6 + @POT", "3d6 + 2"]);

  p = pagina();
  abrir("editar-campo-c1"); escrever(foco("cp-formula"), "3d6 + @FOR"); trocar(p, (f) => { renomear("a-for", "POT")(f); f.camposCustomizados[0].formula = "4d6 + @POT"; }); clicar(botao("Aplicar")); await espera();
  ok("os dois mexeram na conta: pergunta, e os dois lados aparecem com a sigla de agora", /conflitante/i.test(janela().textContent) && /3d6 \+ @POT/.test(janela().textContent) && /4d6 \+ @POT/.test(janela().textContent), janela().textContent);
  trocar(p, (f) => { renomear("a-for", "VIG")(f); });
  clicar(botao("Usar tudo deste aparelho")); await espera();
  if (janela()) { clicar(botao("Usar tudo deste aparelho")); await espera(); }
  igual("  outra renomeação chega com a pergunta aberta: acompanha também", [f0(p), rola(p), p.gravacoes], ["3d6 + @VIG", "3d6 + 2", 1]);

  p = pagina();
  abrir("editar-campo-c1"); escrever(foco("cp-formula"), "3d6 + @FOR + @AGI + @INT"); trocar(p, renomear("a-agi", "DES")); trocar(p, renomear("a-agi", "RAP")); trocar(p, renomear("a-for", "POT")); clicar(botao("Aplicar")); await espera();
  if (janela()) { clicar(botao("Usar tudo deste aparelho")); await espera(); }
  igual("várias renomeações e vários atributos: cada um acompanha o seu", f0(p), "3d6 + @POT + @RAP + @INT");

  p = pagina();
  abrir("editar-campo-c1"); escrever(foco("cp-formula"), "3d6 + @AGI"); trocar(p, (f) => { renomear("a-agi", "DES")(f); f.atributos[2].sigla = "AGI"; }); clicar(botao("Aplicar")); await espera();
  igual("a sigla antiga passou a ser de outro: a fórmula segue o atributo", [f0(p), rola(p)], ["3d6 + @DES", "3d6 + 3"]);

  p = pagina();
  abrir("campo-adicionar"); clicar(foco("tipo-formula")); await espera(); escrever(foco("cp-nome"), "Salto"); escrever(foco("cp-formula"), "1d8 + @AGI"); trocar(p, renomear("a-agi", "DES")); clicar(botao("Criar")); await espera();
  igual("campo novo, escrito com a sigla de quando a janela abriu", p.ficha.camposCustomizados.map((c) => c.formula).filter(Boolean), ["2d6 + @FOR", "1d8 + @DES"]);

  p = pagina();
  abrir("editar-campo-c1"); escrever(foco("cp-formula"), "3d6 + @AGI +"); trocar(p, renomear("a-agi", "DES")); clicar(botao("Aplicar")); await espera();
  igual("uma fórmula deixada incompleta por quem escreveu passa assim mesmo", [f0(p), !janela()], ["3d6 + @DES +", true]);

  const excluir = (f) => { f.atributos = f.atributos.filter((a) => a.id !== "a-agi"); f.pericias.forEach((x) => { if (x.atributoId === "a-agi") x.atributoId = "a-for"; }); };
  p = pagina();
  abrir("editar-campo-c1"); escrever(foco("cp-formula"), "3d6 + @AGI"); trocar(p, excluir); clicar(botao("Aplicar")); await espera();
  ok("o atributo foi excluído: não aplica, explica e guarda o texto", p.gravacoes === 0 && !!janela() && /Agilidade/.test(recado()) && foco("cp-formula").value === "3d6 + @AGI", recado());
  if (janela()) { escrever(foco("cp-formula"), "3d6 + @FOR"); clicar(botao("Aplicar")); await espera(); }
  igual("  corrigida, aplica", [f0(p), p.gravacoes, !janela()], ["3d6 + @FOR", 1, true]);

  p = pagina();
  abrir("editar-campo-c1"); escrever(foco("cp-formula"), "3d6 + @AGI"); trocar(p, (f) => { excluir(f); f.atributos.push(at("a-new", "Agouro", "AGI", 9, "1d20")); }); clicar(botao("Aplicar")); await espera();
  ok("excluído, e a sigla dada a outro: distingue os dois", p.gravacoes === 0 && /Agilidade/.test(recado()) && /Agouro/.test(recado()) && !!foco("cp-formula") && foco("cp-formula").value === "3d6 + @AGI", recado());
  if (janela()) { clicar(botao("Aplicar")); await espera(); }
  igual("  aplicar de novo, já avisada, aceita o novo", [f0(p), p.gravacoes], ["3d6 + @AGI", 1]);

  p = pagina();
  abrir("editar-atributo-a-agi"); escrever(foco("at-sigla"), "DES"); trocar(p, renomear("a-int", "DES")); clicar(botao("Aplicar")); await espera();
  ok("a sigla que escolhi foi tomada enquanto isso: não aplica, e diz de quem é", p.gravacoes === 0 && /Intelecto/.test(recado()), recado());
  if (janela()) { escrever(foco("at-sigla"), "RAP"); clicar(botao("Aplicar")); await espera(); }
  ok("  com outra, aplica", atr(p, "a-agi").sigla === "RAP" && atr(p, "a-int").sigla === "DES" && !janela(), [atr(p, "a-agi").sigla, recado()]);

  /* A mesma mescla de quando duas gravações se cruzam, sem janela. */
  const mescla = (a, b, lado) => { const base = F.normalizarFicha(ficha()), l = U.copiar(base), s = U.copiar(base); a(l); b(s); const m = S.mesclar(base, l, s, S.ESQUEMA_FICHA); if (m.conflitos.length) S.aplicarEscolhas(m.conflitos, m.conflitos.map(() => lado || "local")); m.concluir(); return m; };
  const escreve = (t) => (f) => { f.camposCustomizados[0].formula = t; };
  igual("ao gravar: fórmula daqui, renomeação de lá", mescla(escreve("3d6 + @AGI"), renomear("a-agi", "DES")).estado.camposCustomizados[0].formula, "3d6 + @DES");
  igual("  renomeação daqui, fórmula de lá", mescla(renomear("a-agi", "DES"), escreve("3d6 + @AGI")).estado.camposCustomizados[0].formula, "3d6 + @DES");
  for (const lado of ["local", "servidor"]) {
    const m = mescla((f) => { renomear("a-for", "POT")(f); escreve("3d6 + @POT")(f); }, renomear("a-for", "VIG"), lado), sig = lado === "local" ? "POT" : "VIG";
    ok(`  os dois renomearam: com a sigla ${lado === "local" ? "daqui" : "do servidor"}, nenhuma fórmula fica órfã`, m.estado.atributos[0].sigla === sig && T.formulas(m.estado).every((x) => T.previaDaFormula(m.estado, x.onde[x.chave]).ok), [m.estado.atributos[0].sigla, T.formulas(m.estado).map((x) => x.onde[x.chave])]);
  }
  const so = mescla(() => {}, renomear("a-for", "POT"));
  ok("  só renomear de um lado não pergunta nada", !so.conflitos.length && so.estado.camposCustomizados[0].formula === "2d6 + @POT");
  const perdida = mescla(escreve("3d6 + @AGI"), excluir);
  ok("  excluído de um lado, citado do outro: fica o texto, com aviso", perdida.estado.camposCustomizados[0].formula === "3d6 + @AGI" && perdida.avisos.some((x) => /Agilidade/.test(x) && /Golpe/.test(x)), perdida.avisos);
}
grupo("Progressão, exclusão e ordem com a sigla repetida");
{
  const comProgressao = (f) => { f.progressao = { modelo: RAMAProgressao.normalizarModelo({ nome: "Caminho", eixos: [{ id: "ex", nome: "Nível", sigla: "NIV", etapas: [
    { id: "e1", valor: 1, nome: "Um", ganhos: [{ id: "g1", tipo: "fixo", alvo: { tipo: "status", parte: "maximo", id: "st" }, operacao: "somar", valor: "2 * @FOR + @NIV" },
      { id: "g2", tipo: "escolha", alternativas: [{ id: "al", nome: "Fôlego", ganhos: [{ id: "g3", tipo: "fixo", alvo: { tipo: "status", parte: "maximo", id: "st" }, operacao: "somar", valor: "@{Força}" }] }] }] }] }] }), estado: { eixos: [], aquisicoes: [], lancamentos: [] } }; return f; };
  const valores = (f) => { const g = f.progressao.modelo.eixos[0].etapas[0].ganhos; return [g[0].valor, g[1].alternativas[0].ganhos[0].valor]; };
  const p = pagina({ ficha: F.normalizarFicha(comProgressao(ficha())) });
  abrir("editar-atributo-a-for"); escrever(foco("at-nome"), "Potência"); escrever(foco("at-sigla"), "POT"); clicar(botao("Aplicar")); await espera();
  igual("os ganhos da progressão também seguem o atributo", valores(p.ficha), ["2 * @POT + @NIV", "@{Potência}"]);
  abrir("editar-atributo-a-agi"); escrever(foco("at-sigla"), "niv"); clicar(botao("Aplicar")); await espera();
  ok("a sigla de um eixo da progressão não é aceita num atributo", !!janela() && /Nível/.test(janela().querySelector(".eu-recado").textContent) && atr(p, "a-agi").sigla === "AGI");
  escrever(foco("at-sigla"), "AGI"); escrever(foco("at-nome"), "Atributo"); clicar(botao("Aplicar")); await espera();
  ok("  nem o nome “Atributo”, que nas fórmulas é o vinculado", !!janela() && atr(p, "a-agi").nome === "Agilidade");
  clicar(botao("Cancelar")); await espera(); if (botao("Descartar")) { clicar(botao("Descartar")); await espera(); }

  const velha = ficha(); velha.atributos[1].sigla = "FOR";
  const f = F.normalizarFicha(velha);
  igual("com a sigla repetida, só o primeiro aparece como citado", [F.formulasQueUsam(f, f.atributos[0]).length, F.formulasQueUsam(f, f.atributos[1]).length], [1, 0]);
  igual("inserir a referência do segundo usa o nome", [T.referenciaPara(f, f.atributos[0]), T.referenciaPara(f, f.atributos[1])], ["@FOR", "@Agilidade"]);
  const nomes = T.nomesDe(f); f.atributos.reverse(); T.reescrever(f, nomes, T.nomesDe(f));
  igual("trocar a ordem não troca o dono", [T.donoDe(T.nomesDe(f), f.camposCustomizados[0].formula.split("@")[1].replace(/[{}]/g, "")).id], ["a-for"]);
}

{
  const p = pagina(); atr(p, "a-agi").sigla = "FOR"; p.desenhar();
  abrir("editar-atributo-a-agi"); escrever(foco("at-sigla"), "AGI"); await espera();
  const dica = () => janela().textContent;
  ok("separar a sigla repetida não promete mudar as fórmulas do outro", !/@FOR vira @AGI/.test(dica()) && /Nenhuma fórmula é dele/.test(dica()), dica().slice(0, 300));
  escolher(foco("at-dono-0"), "a-agi"); await espera(20);
  ok("  e conta as que passam a ser dele", /1 fórmula passa a citar assim/.test(dica()), dica().slice(0, 300));
  clicar(botao("Aplicar")); await espera();
  igual("  o texto final usa a sigla nova", [p.ficha.camposCustomizados[0].formula, atr(p).sigla, atr(p, "a-agi").sigla], ["2d6 + @AGI", "FOR", "AGI"]);
}

grupo("Recolher o resumo");
{
  const p = pagina({ aba: "pericias" }), antes = JSON.stringify(p.ficha);
  const bloco = () => doc.querySelector(".ficha-geral"), b = () => foco("resumo-da-ficha");
  igual("começa aberto, com nome e estado", [b().textContent, b().getAttribute("aria-expanded"), b().getAttribute("aria-controls"), !!doc.querySelector("#ficha-resumo")], ["Recolher resumo", "true", "ficha-resumo", true]);
  clicar(b());
  igual("recolhe e muda o nome e o estado", [b().textContent, b().getAttribute("aria-expanded"), bloco().classList.contains("ficha-geral--recolhida")], ["Mostrar resumo", "false", true]);
  p.aba = "geral"; p.desenhar();
  ok("trocar de aba e redesenhar mantém", bloco().classList.contains("ficha-geral--recolhida") && b().getAttribute("aria-expanded") === "false");
  p.aba = "pericias"; p.desenhar();
  abrir("editar-pericia-p-luta"); escrever(foco("pe-bonus"), "7"); clicar(botao("Aplicar")); await espera();
  ok("  editar uma perícia também", per(p, "p-luta").bonus === 7 && bloco().classList.contains("ficha-geral--recolhida"));
  per(p, "p-luta").bonus = 5; p.gravacoes = 0; clicar(b());
  igual("mostrar de novo; nada disso grava nem muda a ficha", [bloco().classList.contains("ficha-geral--recolhida"), p.gravacoes, p.rascunhos > 0, JSON.stringify(p.ficha) === antes], [false, 0, true, true]);
}

grupo("Defesa: esconder não é excluir");
{
  const p = pagina();
  const item = (k, t) => clicar(foco(k).parentNode.querySelectorAll("button").filter((b) => b.textContent.trim() === t)[0]);
  item("menu-defesa-bloqueio", "Esconder desta ficha"); await espera();
  ok("campo padrão escondido guarda o valor", p.ficha.defesa.bloqueio === 3 && !foco("valor-defesa-bloqueio") && !!foco("mostrar-defesa-bloqueio"));
  clicar(foco("mostrar-defesa-bloqueio")); await espera();
  ok("  e volta com ele", foco("valor-defesa-bloqueio").value === "3");
  item("menu-defesa-d1", "Excluir campo…"); await espera();
  ok("campo próprio: pede confirmação", !!janela() && p.ficha.defesa.campos.length === 1);
  clicar(botao("Cancelar")); await espera();
  ok("  cancelar mantém", p.ficha.defesa.campos.length === 1);
}
grupo("Ficha antiga e perícias incompletas");
{
  const f = U.copiar(ficha()); delete f.tipoFicha; f.schemaVersion = 38; f.pericias[2].formula = "1d20 + @NADA";
  const p = pagina({ ficha: F.normalizarFicha(f), aba: "pericias" });
  ok("sem tipoFicha: a mesma edição, com os mesmos ids", !!foco("editar-atributo-a-for") && !!foco("editar-pericia-p-corre"));
  ok("o resumo diz o que não rola", /não rola/.test(foco("editar-pericia-p-corre").textContent), foco("editar-pericia-p-corre").textContent);
}
grupo("Editores compartilhados e mescla");
{
  const base = { nome: "Lampião", peso: 1, ordem: { quantidade: 2, nota: "a" } };
  igual("campo não tocado fica como está agora", U.juntarEdicao(base, { nome: "Lampião azul", peso: 1, ordem: { quantidade: 2, nota: "b" } }, { nome: "Lampião", peso: 9, ordem: { quantidade: 1, nota: "a" } }), { nome: "Lampião azul", peso: 9, ordem: { quantidade: 1, nota: "b" } });
  igual("os dois mudaram: vale o que a pessoa salvou", U.juntarEdicao(base, { nome: "Meu" }, { nome: "Dele" }), { nome: "Meu" });
  igual("nada mudou por fora: é o formulário inteiro", U.juntarEdicao(base, { nome: "X", peso: 3 }, base), { nome: "X", peso: 3 });

  const nomes = ["constructor", "toString", "__proto__"];
  const a = ficha(); a.inventario.itens = nomes.map((id) => F.criarItem("item", { nome: id })); a.inventario.itens.forEach((x, i) => { x.id = nomes[i]; });
  const b = U.copiar(a), c = U.copiar(a); b.inventario.itens[0].peso = 5; c.inventario.itens[1].peso = 7;
  const m = S.mesclar(a, b, c, S.ESQUEMA_FICHA);
  if (m.concluir) m.concluir();
  igual("ids com nome de método de objeto se juntam como os outros", [m.conflitos.length, m.estado.inventario.itens.map((x) => [x.id, x.peso])], [0, [["constructor", 5], ["toString", 7], ["__proto__", a.inventario.itens[2].peso]]]);
}

/* ---------- a gravação de verdade: salvador, servidor que responde conflito, janelas ---------- */
const V = globalThis.RAMAValidacao;
const formulaDe = (f, i = 0) => f.camposCustomizados[i].formula;
const rola = (f, i = 0) => { const r = T.previaDaFormula(F.normalizarFicha(U.copiar(f)), formulaDe(f, i)); return r.ok ? r.texto : "não rola"; };
const nomesDosAtributos = (f) => f.atributos.map((a) => `${a.nome}/${a.sigla}=${a.valor}`).join(" ");
const comGolpe = (formula, ats) => { const f = ficha(); if (ats) { f.atributos = ats; f.pericias = []; } f.camposCustomizados = [Object.assign(F.criarCampo("formula", { id: "c1", nome: "Golpe" }), { formula })]; return F.normalizarFicha(f); };
function servidorSimulado(f) {
  return { ficha: U.copiar(f), rev: 1, pedidos: 0, enviar(d, r) { this.pedidos++; if (r !== this.rev) return Promise.resolve({ ok: false, erro: "conflito", rev: this.rev, dados: U.copiar(this.ficha) }); this.ficha = U.copiar(d); return Promise.resolve({ ok: true, rev: ++this.rev }); } };
}
function abaDe(sv) {
  const a = { ficha: F.normalizarFicha(U.copiar(sv.ficha)), avisos: [] };
  a.s = RAMASalvador.criar({ indicador: { definir(x) { a.estado = x; }, salvoAgora() { a.estado = "salvo"; }, parar() {} }, esquema: S.ESQUEMA_FICHA, espera: 1, esperaMaxima: 5, discreto: true,
    instantaneo: () => a.ficha, enviar: (d, r) => sv.enviar(d, r), aplicar: (c) => { a.ficha = F.normalizarFicha(c); }, aoAvisosDaMescla: (m) => a.avisos.push(...m.avisos) });
  a.s.definirBase(a.ficha, sv.rev);
  a.muda = (fn) => { fn(a.ficha); a.ficha = F.normalizarFicha(a.ficha); a.s.alterou(); };
  a.grava = async (fn) => { if (fn) a.muda(fn); await a.s.agora(); await espera(25); };
  return a;
}
const assentar = () => espera(30);
const duas = (f) => { const sv = servidorSimulado(f); return { sv, A: abaDe(sv), B: abaDe(sv) }; };
const renomear = (id, nome, sigla) => (f) => { const de = T.nomesDe(f), x = f.atributos.find((y) => y.id === id); if (sigla) x.sigla = sigla; if (nome) x.nome = nome; return T.reescrever(f, de, T.nomesDe(f)); };
const trocarAgi = (valor = 9, idNovo = "a-novo") => (f) => { f.atributos = f.atributos.filter((x) => x.sigla !== "AGI").concat(at(idNovo, "Agouro", "AGI", valor, "1d20")); f.pericias.forEach((x) => { if (x.atributoId === "a-agi") x.atributoId = "a-for"; }); };
const marcar = (k) => { const x = foco(k); if (!x) throw new Error("sem " + k + ": " + (janela() ? janela().textContent.slice(0, 400) : "nenhuma janela")); x.checked = true; x.dispatchEvent({ type: "change", target: x }); };
const limpar = () => { doc.querySelectorAll(".r-fundo").forEach((n) => n.remove()); };

grupo("Gravação 1: o atributo da fórmula aplicada foi excluído, e a sigla reusada");
{
  const armar = async () => { const x = duas(comGolpe("1d6")); x.A.ficha.camposCustomizados[0].formula = "2d6 + @AGI"; await x.B.grava(trocarAgi()); await x.A.grava(() => {}); return x; };
  for (const [caso, controle, formula, vale] of [["passar a usar o atributo novo", "novo", "2d6 + @AGI", "2d6 + 9"], ["manter o número que valia", "numero", "2d6 + 3", "2d6 + 3"], ["deixar sem rolar", "depois", null, "não rola"]]) {
    const { sv, A } = await armar();
    if (controle === "novo") {
      ok("com o editor já fechado, a gravação para e pergunta", !!janela() && A.s.emConflito() && formulaDe(sv.ficha) === "1d6" && sv.pedidos === 2, [formulaDe(sv.ficha), sv.pedidos]);
      const t = janela().textContent;
      ok("  a janela diz o que era, o que mudou e quanto dá cada opção", /Agilidade, que valia 3/.test(t) && /excluído no outro aparelho/.test(t) && /agora é de Agouro/.test(t) && /2d6 \+ 9/.test(t) && /2d6 \+ 3/.test(t), t);
      clicar(botao("Confirmar")); await espera();
      ok("  sem responder, não confirma", !!janela() && formulaDe(sv.ficha) === "1d6");
    }
    marcar("rf-0-0-" + controle); clicar(botao("Confirmar")); await assentar();
    ok(`  ${caso}: ${vale}`, !janela() && !A.s.emConflito() && (!formula || formulaDe(sv.ficha) === formula) && rola(sv.ficha) === vale && rola(A.ficha) === vale, [formulaDe(sv.ficha), rola(sv.ficha)]);
    limpar();
  }
  const { sv, A } = await armar();
  escolher(foco("rf-0-0-qual"), "a-for"); clicar(botao("Confirmar")); await assentar();
  igual("  usar outro atributo (Força, 2)", [formulaDe(sv.ficha), rola(sv.ficha)], ["2d6 + @FOR", "2d6 + 2"]);
  limpar();
}
grupo("Gravação 2: deixar para depois, retomar, e uma terceira revisão no meio");
{
  const { sv, A, B } = duas(comGolpe("1d6"));
  A.ficha.camposCustomizados[0].formula = "2d6 + @AGI"; await B.grava(trocarAgi()); await A.grava(() => {});
  clicar(botao("Resolver depois")); await espera();
  ok("deixar para depois: nada sobe, a fórmula fica na tela e o trabalho segue pendente", formulaDe(sv.ficha) === "1d6" && formulaDe(A.ficha) === "2d6 + @AGI" && A.s.emConflito() && A.s.temPendencia() && sv.pedidos === 2);
  await A.grava((f) => { f.status[0].atual = 5; });
  ok("  continuar editando não grava o estado em dúvida", formulaDe(sv.ficha) === "1d6" && sv.ficha.status[0].atual === 20 && sv.pedidos === 2);
  await B.grava((f) => { f.atributos.find((x) => x.sigla === "AGI").valor = 1; });
  A.s.retomar(); await espera();
  ok("  retomar refaz a pergunta", !!foco("rf-0-0-novo"));
  marcar("rf-0-0-numero"); clicar(botao("Confirmar")); await assentar();
  igual("  a decisão entra com o que foi digitado no meio e com a revisão nova", [formulaDe(sv.ficha), sv.ficha.status[0].atual, sv.ficha.atributos.find((x) => x.sigla === "AGI").valor], ["2d6 + 3", 5, 1]);
  limpar();

  const y = duas(comGolpe("1d6"));
  y.A.ficha.camposCustomizados[0].formula = "2d6 + @AGI"; await y.B.grava(trocarAgi()); await y.A.grava(() => {});
  await y.B.grava(trocarAgi(50, "a-outro"));
  marcar("rf-0-0-novo"); clicar(botao("Confirmar")); await assentar();
  ok("com a janela aberta, a sigla muda de dono outra vez: a decisão antiga não vale para o novo dono", !!foco("rf-0-0-numero") && formulaDe(y.sv.ficha) === "1d6" && /50/.test(janela().textContent), [formulaDe(y.sv.ficha), janela() && janela().textContent]);
  marcar("rf-0-0-numero"); clicar(botao("Confirmar")); await assentar();
  ok("  a segunda pergunta resolve", rola(y.sv.ficha) === "2d6 + 9" && !y.A.s.emConflito(), [formulaDe(y.sv.ficha), rola(y.sv.ficha)]);
  limpar();
}
grupo("Gravação 3: duas renomeações que se encontram");
{
  const { sv, A, B } = duas(comGolpe("2d6 + @FOR + @AGI"));
  await B.grava(renomear("a-agi", "", "POT")); await A.grava(renomear("a-for", "", "POT"));
  ok("FOR→POT aqui e AGI→POT lá: para e pergunta, sem gravar dois POT", !!foco("rf-sigla-0") && sv.ficha.atributos.filter((x) => x.sigla === "POT").length === 1 && A.s.emConflito());
  clicar(botao("Confirmar")); await espera();
  ok("  ainda iguais, não confirma", !!janela() && !janela().querySelector(".eu-recado").hidden);
  escrever(foco("rf-sigla-1"), "AGI"); clicar(botao("Confirmar")); await assentar();
  igual("  separadas: Força é POT, Agilidade é AGI, 2 e 3 na conta", [nomesDosAtributos(sv.ficha), formulaDe(sv.ficha), rola(sv.ficha)], ["Força/POT=2 Agilidade/AGI=3 Intelecto/INT=1", "2d6 + @POT + @Agilidade", "2d6 + 2 + 3"]);
  limpar();

  const y = duas(comGolpe("2d6 + @FOR + 10*@AGI"));
  await y.B.grava((f) => { renomear("a-agi", "Poder", "POT")(f); f.status[0].maximo = 44; });
  await y.A.grava((f) => { renomear("a-for", "Poder", "POT")(f); f.status[0].atual = 11; });
  ok("os dois viram Poder/POT: pergunta com as duas identidades", !!foco("rf-nome-0") && !!foco("rf-nome-1") && /Força, vale 2/.test(janela().textContent) && /Agilidade, vale 3/.test(janela().textContent));
  escrever(foco("rf-nome-1"), "Poder ágil"); escrever(foco("rf-sigla-1"), "PAG"); clicar(botao("Confirmar")); await assentar();
  igual("  cada referência segue o seu (2 e 3), e as mudanças independentes entram", [nomesDosAtributos(y.sv.ficha), rola(y.sv.ficha), y.sv.ficha.status[0].atual, y.sv.ficha.status[0].maximo], ["Poder/POT=2 Poder ágil/PAG=3 Intelecto/INT=1", "2d6 + 2 + 30", 11, 44]);
  limpar();

  const z = duas(comGolpe("2d6 + @FOR"));
  await z.B.grava((f) => { f.camposCustomizados[0].formula = "3d6 + @FOR"; }); await z.A.grava(renomear("a-for", "", "POT")); await assentar();
  igual("FOR→POT aqui e 2d6→3d6 lá: junta sozinho", [!!janela(), formulaDe(z.sv.ficha), rola(z.sv.ficha)], [false, "3d6 + @POT", "3d6 + 2"]);
  const w = duas(comGolpe("2d6 + @FOR"));
  await w.B.grava((f) => { renomear("a-for", "", "POT")(f); f.camposCustomizados[0].formula = "3d6 + @POT"; }); await w.A.grava((f) => { f.camposCustomizados[0].formula = "4d6 + @FOR"; });
  const t = janela() ? janela().textContent : "";
  ok("a mesma fórmula mudada dos dois lados: as opções falam com os nomes do resultado", /4d6 \+ @POT/.test(t) && /3d6 \+ @POT/.test(t) && !/@FOR/.test(t), t);
  limpar();
}
grupo("Gravação 4: a perícia ligada a um atributo que saiu");
{
  const { sv, A, B } = duas(ficha());
  await B.grava(trocarAgi()); await A.grava((f) => { f.pericias.find((x) => x.id === "p-luta").atributoId = "a-agi"; });
  ok("pergunta o atributo da perícia em vez de apontar para ninguém", !!foco("rf-vinculo-0") && sv.ficha.pericias.find((x) => x.id === "p-luta").atributoId === "a-for");
  escolher(foco("rf-vinculo-0"), "a-novo"); clicar(botao("Confirmar")); await assentar();
  igual("  escolhido, grava", sv.ficha.pericias.find((x) => x.id === "p-luta").atributoId, "a-novo");
  limpar();
}
const SETE = "1d20 + " + Array(7).fill("2").join(" + ") + " + 10";
grupo("Limite das fórmulas: a renomeação cabe inteira ou não acontece");
{
  const longa = "1d20 + " + Array(7).fill("@Força").join(" + ") + " + 10", BRUTAL = "Força de ataque brutal";
  const p = pagina({ ficha: comGolpe(longa) }), era = rola(p.ficha);
  igual("o caso de 72 caracteres vale 1d20 + 24", [longa.length, era], [72, SETE]);
  abrir("editar-atributo-a-for"); escrever(foco("at-nome"), BRUTAL); clicar(botao("Aplicar")); await espera();
  const volta = V.importado(JSON.parse(JSON.stringify(V.exportar("personagem", p.ficha))));
  igual("  renomeado, salvo e reaberto, exportado e importado: a mesma conta", [atr(p).nome, rola(p.ficha), rola(F.normalizarFicha(U.copiar(p.ficha))), rola(volta.dados)], [BRUTAL, SETE, SETE, SETE]);
  ok("  pela sigla, que cabe", /@FOR/.test(formulaDe(p.ficha)) && formulaDe(p.ficha).length <= 200 && / \+ 10$/.test(formulaDe(p.ficha)), formulaDe(p.ficha));

  /* Sem sigla curta que sirva (a dos dois é igual): só o nome distingue, e ele não cabe. */
  const gemeos = () => [at("g1", "Força", "FOR", 2, "1d20"), at("g2", "Fôlego", "FOR", 3, "1d20")];
  const cheia = "1d20 + " + Array(12).fill("@Fôlego").join(" + ") + " + 10";
  const f = comGolpe("2d6 + @Fôlego", gemeos()); f.camposCustomizados.push(Object.assign(F.criarCampo("formula", { id: "c2", nome: "Investida" }), { formula: cheia }));
  const q = pagina({ ficha: F.normalizarFicha(f) }), antes = JSON.stringify(q.ficha);
  abrir("editar-atributo-g2"); escrever(foco("at-nome"), "Fôlego de corredor antigo"); clicar(botao("Aplicar")); await espera();
  ok("sem forma segura que caiba: recusa e diz qual fórmula ajustar", !!janela() && /Investida/.test(janela().textContent) && !/“Golpe”/.test(janela().querySelector(".eu-recado").textContent), janela() && janela().textContent.slice(0, 500));
  igual("  o rascunho fica, e nada foi reescrito pela metade", [foco("at-nome").value, JSON.stringify(q.ficha) === antes], ["Fôlego de corredor antigo", true]);
  limpar();
  for (const [n, cabe] of [[199, true], [200, true], [201, false]]) {
    const corpo = "1d20 + @Fôlego", resto = n - ("1d20 + @{Fôlego longo}").length, x = comGolpe(corpo + " + 1" + " ".repeat(0), gemeos());
    x.camposCustomizados[0].formula = corpo + " + " + "0".repeat(resto - 4) + "1";
    const de = T.nomesDe(x); x.atributos[1].nome = "Fôlego longo";
    const r = T.reescrever(x, de, T.nomesDe(x));
    ok(`resultado com ${n} caracteres: ${cabe ? "entra inteiro" : "não é escrito"}`, cabe ? !r.longas.length && formulaDe(x).length === n && /1$/.test(formulaDe(x)) : r.longas.length === 1 && formulaDe(x).indexOf("@Fôlego +") > 0, [formulaDe(x).length, r.longas]);
  }
}
grupo("Ficha antiga: dois atributos com o mesmo nome e a mesma sigla");
{
  const velha = () => pagina({ ficha: comGolpe("2d6 + @FOR", [at("v1", "Força", "FOR", 2, "1d20"), at("v2", "Força", "FOR", 3, "1d20")]) });
  const p = velha(), antes = JSON.stringify(p.ficha);
  igual("abre e rola como sempre", rola(p.ficha), "2d6 + 2");
  RAMAEdicaoUniversal.mover(p.ctx, p.ficha.atributos, "v2", -1, ""); await espera();
  ok("mover a segunda para antes pergunta, sem mudar nada", !!foco("rf-nome-1") && JSON.stringify(p.ficha) === antes && p.gravacoes === 0);
  clicar(botao("Cancelar")); await espera();
  igual("  cancelar: 2d6 + 2, na ordem de antes", [rola(p.ficha), p.ficha.atributos.map((x) => x.id)], ["2d6 + 2", ["v1", "v2"]]);
  RAMAEdicaoUniversal.mover(p.ctx, p.ficha.atributos, "v2", -1, ""); await espera();
  escrever(foco("rf-nome-1"), "Força velha"); escrever(foco("rf-sigla-1"), "FOV"); escolher(foco("rf-dono-0"), "v2");
  clicar(botao("Separar e mover")); await espera();
  igual("  separados, com a fórmula entregue à segunda: move e vale 3", [p.ficha.atributos.map((x) => x.id), rola(p.ficha)], [["v2", "v1"], "2d6 + 3"]);
  RAMAEdicaoUniversal.mover(p.ctx, p.ficha.atributos, "v1", -1, ""); await espera();
  igual("  mover de novo não pergunta mais, e a conta segue o dono escolhido", [!!janela(), p.ficha.atributos.map((x) => x.id), rola(p.ficha)], [false, ["v1", "v2"], "2d6 + 3"]);
  const q = velha();
  abrir("editar-atributo-v1"); escrever(foco("at-valor"), "7"); clicar(botao("Aplicar")); await espera();
  ok("o resto da ficha antiga continua livre", rola(q.ficha) === "2d6 + 7" && !janela(), rola(q.ficha));
  limpar();
}

/* ---------- o limite no fim da conciliação ---------- */
const GRANDE = "Força de ataque brutal", COM7 = "1d20 + " + Array(7).fill("@Força").join(" + ") + " + 10";
const espiar = (sv) => { const env = sv.enviar; sv.enviados = []; sv.enviar = function (d, r) { sv.enviados.push(formulaDe(d)); return env.call(this, d, r); }; };
const formula = (t) => (f) => { f.camposCustomizados[0].formula = t; };
const rolarCom10 = (f) => { RAMADados.usarSorteio(() => 10); try { return T.rolarFormula(F.normalizarFicha(U.copiar(f)), "Golpe", formulaDe(f)).total; } finally { RAMADados.restaurarSorteio(); } };
grupo("Conciliação: o tamanho é conferido no estado final, venha a expansão de onde vier");
{
  for (const [ordem, primeiro, segundo] of [["o nome chega antes", ["B", renomear("a-for", GRANDE)], ["A", formula(COM7)]], ["a fórmula chega antes", ["A", formula(COM7)], ["B", renomear("a-for", GRANDE)]]]) {
    const x = duas(comGolpe("1d20")); espiar(x.sv);
    await x[primeiro[0]].grava(primeiro[1]); await x[segundo[0]].grava(segundo[1]); await assentar();
    igual(`${ordem}: cabe com a sigla, sem perguntar`, [!!janela(), formulaDe(x.sv.ficha), x.sv.ficha.atributos[0].nome], [false, COM7.replaceAll("@Força", "@FOR"), GRANDE]);
    ok("  nada acima do limite foi enviado em nenhum pedido", x.sv.enviados.every((t) => t.length <= 200 && F.temFormula({ formula: t })), x.sv.enviados.map((t) => t.length));
    const volta = V.importado(JSON.parse(JSON.stringify(V.exportar("personagem", x.sv.ficha)))).dados;
    igual("  reaberta e importada: 1d20 + 24", [rola(x.sv.ficha), rola(volta)], [SETE, SETE]);
    igual("  com 10 no d20, 34", rolarCom10(x.sv.ficha), 34);
    limpar();
  }
  const m = duas(comGolpe("1d20", [at("a-for", "Força", "FOR", 2, "2d20"), at("a-agi", "Agilidade", "AGI", 3, "3d20")]));
  await m.B.grava((f) => { renomear("a-for", GRANDE)(f); renomear("a-agi", "Agilidade de quem corre sempre")(f); });
  await m.A.grava(formula("2d6 + " + ["@Força", "@FOR", "@{Força}", "@Agilidade", "@AGI", "@{Agilidade}", "@Força", "@Agilidade"].join(" + "))); await assentar();
  igual("dois nomes mudados, com nome, sigla e chaves misturados: cada um com o seu", [!!janela(), formulaDe(m.sv.ficha).length <= 200, rola(m.sv.ficha)], [false, true, "2d6 + 2 + 2 + 2 + 3 + 3 + 3 + 2 + 3"]);
  limpar();

  const v = duas(F.normalizarFicha(Object.assign(comGolpe("1d20"), { pericias: [pe("p-luta", "Luta", "a-for", 5, { formula: "1d20" })] })));
  await v.B.grava(renomear("a-for", GRANDE)); await v.A.grava((f) => { formula(COM7)(f); f.pericias[0].formula = COM7; f.atributos[1].formula = COM7; }); await assentar();
  igual("três lugares diferentes, cada um conferido: campo, perícia e atributo", [!!janela(), T.formulas(v.sv.ficha).every((x) => x.onde[x.chave].length <= 200 && T.previaDaFormula(v.sv.ficha, x.onde[x.chave]).texto === SETE)], [false, true]);
  limpar();
}
/* A sigla de um repete a do outro: só o nome distingue, e nada menor serve. */
const GEMEOS = () => [at("g1", "Força", "FOR", 2, "1d20"), at("g2", "Fôlego", "FOR", 3, "1d20")], DOZE = "1d20 + " + Array(12).fill("@Fôlego").join(" + "), MAIOR = "Fôlego de corredor antigo";
grupo("Conciliação: sem forma curta segura, a pessoa decide");
{
  const x = duas(comGolpe("1d20", GEMEOS())); espiar(x.sv);
  await x.B.grava(renomear("g2", MAIOR)); await x.A.grava((f) => { formula(DOZE)(f); f.status[0].atual = 7; });
  const t = janela() ? janela().textContent : "";
  ok("para e diz qual fórmula, o tamanho e o limite", /Golpe/.test(t) && /passaria a ter \d{3} caracteres, e o limite ali é 200/.test(t) && /não cabem mais/.test(t), t.slice(0, 400));
  ok("  nada subiu, e a fórmula daqui continua inteira na tela", formulaDe(x.sv.ficha) === "1d20" && formulaDe(x.A.ficha) === DOZE && x.sv.pedidos === 2 && x.A.s.emConflito());
  clicar(botao("Confirmar")); await espera();
  ok("  confirmar sem encurtar não passa", !!janela() && x.sv.pedidos === 2 && !janela().querySelector(".eu-recado").hidden);
  clicar(botao("Resolver depois")); await espera(); await x.A.grava((f) => { f.status[0].maximo = 33; });
  ok("  deixar para depois guarda o rascunho e segura a gravação", formulaDe(x.A.ficha) === DOZE && x.sv.pedidos === 2 && x.A.s.temPendencia());
  await x.B.grava((f) => { f.atributos[1].valor = 4; });
  x.A.s.retomar(); await espera();
  escrever(foco("rf-texto-0"), `1d20 + 12 * @{${MAIOR}}`); clicar(botao("Confirmar")); await assentar();
  igual("  escrita mais curta: grava, com a terceira revisão e as mudanças independentes", [rola(x.sv.ficha), x.sv.ficha.status[0].atual, x.sv.ficha.status[0].maximo, x.A.s.emConflito()], ["1d20 + 48", 7, 33, false]);
  ok("  em nenhum momento foi enviada uma fórmula acima do limite", x.sv.enviados.every((y) => y.length <= 200), x.sv.enviados.map((y) => y.length));
  limpar();

  const c = duas(comGolpe("1d20", [at("a-for", "Força", "FOR", 2, "1d20"), at("a-agi", "Agilidade", "AGI", 3, "1d20")])); espiar(c.sv);
  await c.B.grava(renomear("a-agi", "", "POT")); await c.A.grava((f) => { formula(COM7)(f); renomear("a-for", "", "POT")(f); });
  escrever(foco("rf-nome-0"), GRANDE); escrever(foco("rf-sigla-0"), "FAB"); clicar(botao("Confirmar")); await assentar();
  igual("colisão resolvida à mão com um nome longo: a fórmula final também foi conferida", [!!janela(), formulaDe(c.sv.ficha), rola(c.sv.ficha)], [false, COM7.replaceAll("@Força", "@FAB"), SETE]);
  ok("  e nada longo subiu", c.sv.enviados.every((y) => y.length <= 200));
  limpar();

  /* A tela muda com a janela aberta: o que chega por cima também é conferido. */
  const y = duas(comGolpe("1d20", GEMEOS())); espiar(y.sv);
  y.A.ficha.pericias = [pe("p-luta", "Luta", "g1", 5)]; y.A.ficha.camposCustomizados.push(Object.assign(F.criarCampo("formula", { id: "c2", nome: "Investida" }), { formula: "1d6" }));
  y.A.ficha = F.normalizarFicha(y.A.ficha); await y.A.grava(() => {}); await y.B.grava(() => {});
  await y.B.grava((f) => { renomear("g2", MAIOR)(f); f.status[0].atual = 3; }); await y.A.grava((f) => { f.status[0].atual = 9; });
  ok("um campo em disputa abre a janela", !!janela() && y.A.s.emConflito());
  const pedidos = y.sv.pedidos;
  y.A.muda((f) => { f.camposCustomizados[1].formula = DOZE; });
  const meu = janela().querySelectorAll("input").filter((n) => n.type === "radio")[0]; if (meu) { meu.checked = true; meu.dispatchEvent({ type: "change", target: meu }); }
  janela().querySelectorAll("button").filter((b) => /Aplicar|Confirmar|Salvar|Usar/.test(b.textContent)).slice(-1).forEach(clicar); await assentar();
  ok("  a fórmula escrita no meio, que não cabe com o nome novo, vira pergunta em vez de subir", y.sv.pedidos === pedidos && !!foco("rf-texto-0") && y.sv.enviados.every((z) => z.length <= 200), [y.sv.pedidos, pedidos, janela() && janela().textContent.slice(0, 300)]);
  escrever(foco("rf-texto-0"), `1d20 + @{${MAIOR}}`); clicar(botao("Confirmar")); await assentar();
  igual("  respondida, grava", [rola(y.sv.ficha, 1), y.A.s.emConflito()], ["1d20 + 3", false]);
  limpar();

  for (const [n, cabe] of [[199, true], [200, true], [201, false]]) {
    const z = duas(comGolpe("1d20", GEMEOS())); espiar(z.sv);
    const resto = n - ("1d20 + @{Fôlego longo} + ").length, texto = "1d20 + @Fôlego + " + "0".repeat(resto - 1) + "1";
    await z.B.grava(renomear("g2", "Fôlego longo")); await z.A.grava(formula(texto)); await assentar();
    ok(`resultado com ${n} caracteres: ${cabe ? "gravado inteiro" : "vira pergunta, sem gravar"}`, cabe ? !janela() && formulaDe(z.sv.ficha).length === n && rola(z.sv.ficha) === "1d20 + 3 + 1" : !!foco("rf-texto-0") && formulaDe(z.sv.ficha) === "1d20" && z.sv.enviados.every((y) => y.length <= 200), [formulaDe(z.sv.ficha).length, !!janela()]);
    limpar();
  }

  /* Uma fórmula que já não valia não prende o resto da ficha. */
  const velha = "1d20 + " + Array(40).fill("@Força").join(" + "), q = duas(comGolpe(velha));
  await q.B.grava(renomear("a-for", GRANDE)); await q.A.grava((f) => { f.status[0].atual = 1; }); await assentar();
  igual("fórmula antiga já acima do limite: nada a perguntar, e o resto se junta", [velha.length > 200, !!janela(), q.sv.ficha.status[0].atual, q.sv.ficha.atributos[0].nome], [true, false, 1, GRANDE]);
  ok("  as referências dela acompanharam, sem corte", (formulaDe(q.sv.ficha).match(/@FOR|@\{?Força de ataque brutal/g) || []).length === 40, formulaDe(q.sv.ficha));
  limpar();
}
grupo("Janela de edição aberta quando o nome comprido chega");
{
  const p = pagina({ ficha: comGolpe("1d20", GEMEOS()) });
  abrir("editar-campo-c1"); escrever(foco("cp-formula"), DOZE);
  const outra = U.copiar(p.ficha); renomear("g2", MAIOR)(outra); p.ficha = F.normalizarFicha(outra);
  clicar(botao("Aplicar")); await espera();
  ok("não aplica, e diz o tamanho", !!janela() && p.gravacoes === 0 && /limite ali é 200/.test(janela().textContent), janela() && janela().textContent.slice(0, 300));
  clicar(botao("Aplicar")); await espera();
  ok("  insistir também não grava a fórmula inválida", !!janela() && p.gravacoes === 0 && formulaDe(p.ficha) === "1d20");
  escrever(foco("cp-formula"), `1d20 + 12 * @{${MAIOR}}`); clicar(botao("Aplicar")); await espera();
  igual("  encurtada, aplica", [!!janela(), rola(p.ficha)], [false, "1d20 + 36"]);
  limpar();
}

/* ---------- eixos e contadores ---------- */
const P = globalThis.RAMAProgressao, SP = globalThis.RAMASecaoProgressao;
const eixo = (id, nome, sigla, inicial, x) => Object.assign({ id, nome, sigla, inicial, passo: 1, maximo: null, avanco: { manual: true, contadorId: "" }, etapas: [], repeticoes: [] }, x);
const conta = (id, nome, sigla, inicial) => ({ id, nome, sigla, inicial, modo: "acumulado" });
function comModelo(formulaDoGolpe, x) {
  const f = comGolpe(formulaDoGolpe);
  f.modulos = Object.assign({}, f.modulos, { progressao: true });
  P.iniciar(f, Object.assign({ nome: "Caminho", eixos: [eixo("e-exp", "Experiência", "EXP", 12, { etapas: [{ id: "et1", valor: 13, ganhos: [{ id: "gn", tipo: "fixo", alvo: { tipo: "status", id: "st", parte: "maximo" }, operacao: "somar", valor: "@EXP * 2" }] }] })], contadores: [conta("c-pts", "Pontos", "PTS", 5)], melhorias: [] }, x));
  return F.normalizarFicha(f);
}
const modelo = (f) => f.progressao.modelo;
const ganho = (f) => modelo(f).eixos[0].etapas[0].ganhos[0].valor;
/* A aba Progressão em edição, com a janela do modelo pelos botões dela. */
function paginaP(f) {
  const p = pagina({ ficha: f });
  p.desenhar = () => { const palco = doc.querySelector("main"); U.limpar(palco); palco.appendChild(SP.aba(p.ctx)); };
  p.desenhar();
  p.editar = async () => { clicar(doc.querySelectorAll("main button").filter((b) => /Editar modelo/.test(b.textContent))[0]); await espera(); return janela(); };
  p.salvar = async () => { clicar(botao("Salvar modelo")); await espera(); };
  return p;
}
const trocarTexto = (k, v) => { const x = foco(k); escrever(x, v); x.dispatchEvent({ type: "change", target: x }); };
const mudarModeloDe = (fn) => (f) => { const de = T.nomesDe(f); fn(modelo(f)); T.reescrever(f, de, T.nomesDe(f)); };

grupo("Progressão: renomear, trocar a sigla e reorganizar mantêm quem a fórmula cita");
{
  const inicial = comModelo("1d20 + @EXP + @FOR"); modelo(inicial).eixos[0].etapas[0].valor = 20;
  const p = paginaP(inicial), aq = JSON.stringify(p.ficha.progressao.estado);
  igual("antes: 1d20 + 12 + 2", rola(p.ficha), "1d20 + 12 + 2");
  await p.editar(); trocarTexto("e-n-e-exp", "Experiência de combate"); trocarTexto("e-s-e-exp", "EXC");
  igual("na janela, a fórmula do próprio modelo acompanha, e a conferência não acusa nada", [foco("g-v-gn").value, /não existe|desconhecid/i.test(janela().querySelector(".prog-validacao").textContent), rola(p.ficha)], ["@EXC * 2", false, "1d20 + 12 + 2"]);
  await p.salvar();
  igual("  salvo: as duas referências nos mesmos donos", [!!janela(), formulaDe(p.ficha), rola(p.ficha), ganho(p.ficha)], [false, "1d20 + @EXC + @FOR", "1d20 + 12 + 2", "@EXC * 2"]);
  igual("  histórico, compras e escolhas iguais", JSON.stringify(p.ficha.progressao.estado), aq);
  await p.editar(); trocarTexto("e-i-e-exp", "15"); await p.salvar();
  igual("  mudar só o valor: 1d20 + 17, ainda pela referência", [formulaDe(p.ficha), rola(p.ficha)], ["1d20 + @EXC + @FOR", "1d20 + 15 + 2"]);
  await p.editar(); clicar(foco("add-eixo")); await espera();
  const novo = janela().querySelectorAll("[data-foco]").map((n) => n.dataset.foco).filter((k) => /^e-s-/.test(k) && k !== "e-s-e-exp")[0];
  trocarTexto(novo, "EXP"); trocarTexto(novo.replace("e-s-", "e-i-"), "90"); await p.salvar();
  igual("  outro eixo passa a usar EXP: a fórmula continua no original", [modelo(p.ficha).eixos.map((e) => e.sigla), formulaDe(p.ficha), rola(p.ficha)], [["EXC", "EXP"], "1d20 + @EXC + @FOR", "1d20 + 15 + 2"]);
  await p.editar(); clicar(foco("dn-ee-exp")); await espera(); await p.salvar();
  igual("  reorganizar os eixos não muda a conta", [modelo(p.ficha).eixos.map((e) => e.sigla), rola(p.ficha)], [["EXP", "EXC"], "1d20 + 15 + 2"]);
  limpar();

  const q = paginaP(comModelo("1d20 + @PTS + @Pontos"));
  await q.editar(); trocarTexto("ct-s-c-pts", "XP"); trocarTexto("ct-n-c-pts", "Experiência ganha"); await q.salvar();
  igual("contador com sigla e nome novos", [formulaDe(q.ficha), rola(q.ficha)], ["1d20 + @XP + @{Experiência ganha}", "1d20 + 5 + 5"]);
  P.lancar(q.ficha, "c-pts", 4, "missão"); igual("  e continua dinâmico", rola(q.ficha), "1d20 + 9 + 9");
  limpar();

  const c = paginaP(comModelo("1d20 + @EXP")), antes = JSON.stringify(c.ficha);
  await c.editar(); trocarTexto("e-s-e-exp", "EXC"); clicar(foco("rm-ctc-pts")); await espera(); clicar(botao("Cancelar")); await espera();
  igual("cancelar o modelo devolve tudo", [JSON.stringify(c.ficha) === antes, c.gravacoes], [true, 0]);
  limpar();
}
grupo("Progressão: excluir, ou dar a sigla a outro, pergunta antes");
{
  const p = paginaP(comModelo("1d20 + @EXP + @FOR")), antes = JSON.stringify(p.ficha);
  await p.editar(); clicar(foco("rm-ee-exp")); await espera(); await p.salvar();
  const t = janela().textContent;
  ok("excluir um eixo citado mostra a fórmula, o que valia e por quê", /Golpe/.test(t) && /@EXP era Experiência, que valia 12/.test(t) && /sai do modelo/.test(t) && JSON.stringify(p.ficha) === antes, t.slice(0, 500));
  clicar(botao("Voltar ao modelo")); await espera();
  ok("  voltar não muda nada, e o editor continua aberto com o rascunho", !!botao("Salvar modelo") && JSON.stringify(p.ficha) === antes && !foco("e-s-e-exp"));
  await p.salvar(); marcar("rf-0-0-numero"); clicar(botao("Salvar assim")); await espera();
  igual("  manter o número: regularizada e salva", [!!janela(), formulaDe(p.ficha), rola(p.ficha), modelo(p.ficha).eixos.length], [false, "1d20 + 12 + @FOR", "1d20 + 12 + 2", 0]);
  limpar();

  const q = paginaP(comModelo("1d20 + @EXP"));
  await q.editar(); clicar(foco("rm-ee-exp")); await espera(); trocarTexto("ct-s-c-pts", "EXP"); await q.salvar();
  ok("excluir o eixo e dar a sigla dele a um contador: não troca de dono em silêncio", !!foco("rf-0-0-novo") && /agora é de Pontos/.test(janela().textContent) && rola(q.ficha) === "1d20 + 12", janela().textContent.slice(0, 400));
  marcar("rf-0-0-depois"); clicar(botao("Salvar assim")); await espera();
  ok("  «deixar sem rolar» não rola, em vez de valer o outro", rola(q.ficha) === "não rola", [formulaDe(q.ficha), rola(q.ficha)]);
  await q.editar(); clicar(foco("add-ct")); await espera();
  const nome = /@\{?([^}]+)\}?$/.exec(formulaDe(q.ficha))[1], id = janela().querySelectorAll("[data-foco]").map((n) => n.dataset.foco).filter((k) => /^ct-n-/.test(k)).pop();
  trocarTexto(id, nome); await q.salvar();
  ok("  um componente novo com o nome que ficou solto: avisa antes de a fórmula passar a valer ele", /não é de ninguém, e passaria a valer/.test(janela() ? janela().textContent : "") && rola(q.ficha) === "não rola", janela() && janela().textContent);
  limpar();

  const m = paginaP(comModelo("1d20 + @FOR"));
  await m.editar(); clicar(foco("rm-ctc-pts")); await espera(); clicar(foco("rm-ee-exp")); await espera(); await m.salvar();
  igual("excluir o que ninguém cita não pergunta", [!!janela(), modelo(m.ficha).eixos.length, rola(m.ficha)], [false, 0, "1d20 + 2"]);
  limpar();
}
grupo("Progressão × atributos: colisão e tamanho");
{
  const p = paginaP(comModelo("1d20 + @EXP + @FOR"));
  await p.editar(); trocarTexto("e-s-e-exp", "FOR"); await p.salvar();
  ok("dar ao eixo a sigla de um atributo mostra o impacto antes", /passa a ser de Força e de Experiência/.test(janela().textContent) && formulaDe(p.ficha) === "1d20 + @EXP + @FOR", janela().textContent.slice(-400));
  clicar(botao("Salvar assim")); await espera();
  igual("  confirmada: o eixo passa a ser citado pelo nome, e a Força continua FOR", [formulaDe(p.ficha), rola(p.ficha)], ["1d20 + @Experiência + @FOR", "1d20 + 12 + 2"]);
  limpar();

  const g = paginaP(comModelo("1d20 + " + Array(20).fill("@EXP").join(" + "), { eixos: [eixo("e-exp", "Experiência", "EXP", 12), eixo("e-2", "Outro", "OUT", 1)] }));
  await g.editar(); trocarTexto("e-n-e-exp", "Experiência de combate corpo a corpo"); trocarTexto("e-s-e-exp", "FOR"); await g.salvar();
  ok("sem forma que caiba, pergunta em vez de gravar", !!foco("rf-texto-0") && /limite ali é 200/.test(janela().textContent) && /@EXP/.test(formulaDe(g.ficha)), janela().textContent.slice(0, 400));
  clicar(botao("Voltar ao modelo")); await espera(); trocarTexto("e-s-e-exp", "EXC"); await g.salvar();
  igual("  voltar e usar uma sigla livre resolve", [!!janela(), formulaDe(g.ficha).length, /@EXC/.test(formulaDe(g.ficha))], [false, "1d20 + ".length + 20 * 4 + 19 * 3, true]);
  limpar();
}
grupo("Progressão: modelo num aparelho, fórmula ou atributo no outro");
{
  const x = duas(comModelo("1d20")); espiar(x.sv);
  await x.B.grava(mudarModeloDe((m) => { m.eixos[0].sigla = "EXC"; m.eixos[0].nome = "Experiência de combate"; m.eixos.push(eixo("e-novo", "Exposição", "EXP", 70)); }));
  await x.A.grava(formula("1d20 + @EXP + @FOR")); await assentar();
  igual("a fórmula escrita lá fala do eixo de antes, não do que ganhou a sigla", [!!janela(), formulaDe(x.sv.ficha), rola(x.sv.ficha)], [false, "1d20 + @EXC + @FOR", "1d20 + 12 + 2"]);
  limpar();
  const y = duas(comModelo("1d20 + @EXP + @FOR"));
  await y.B.grava(mudarModeloDe((m) => { m.eixos[0].sigla = "EXC"; })); await y.A.grava(renomear("a-for", "", "POT")); await assentar();
  igual("eixo renomeado num, atributo no outro", [!!janela(), formulaDe(y.sv.ficha), rola(y.sv.ficha), ganho(y.sv.ficha)], [false, "1d20 + @EXC + @POT", "1d20 + 12 + 2", "@EXC * 2"]);
  limpar();
  const z = duas(comModelo("1d20 + @EXP + @FOR"));
  await z.B.grava(mudarModeloDe((m) => { m.eixos[0].sigla = "POT"; })); await z.A.grava(renomear("a-for", "", "POT"));
  ok("os dois viram POT: pergunta, com o eixo e o atributo lado a lado", !!foco("rf-sigla-0") && !!foco("rf-sigla-1") && /Experiência \(eixo\), vale 12/.test(janela().textContent) && /Força, vale 2/.test(janela().textContent), janela() && janela().textContent.slice(0, 500));
  clicar(botao("Confirmar")); await espera(); ok("  ainda iguais, não confirma", !!janela() && z.sv.pedidos === 2);
  escrever(foco("rf-sigla-1"), "EXC"); clicar(botao("Confirmar")); await assentar();
  igual("  separados: cada referência no seu", [z.sv.ficha.atributos[0].sigla, modelo(z.sv.ficha).eixos[0].sigla, rola(z.sv.ficha)], ["POT", "EXC", "1d20 + 12 + 2"]);
  limpar();
  const w = duas(comModelo("1d20"));
  await w.B.grava((f) => { modelo(f).eixos = []; }); await w.A.grava(formula("1d20 + @EXP"));
  ok("eixo excluído lá, fórmula nova aqui: pergunta", !!foco("rf-0-0-numero") && /Ele foi excluído no outro aparelho/.test(janela().textContent) && formulaDe(w.sv.ficha) === "1d20", janela() && janela().textContent.slice(0, 400));
  marcar("rf-0-0-numero"); clicar(botao("Confirmar")); await assentar(); igual("  respondida", rola(w.sv.ficha), "1d20 + 12"); limpar();

  /* Uma compra por gravar não é recusada só porque o eixo mudou de sigla. */
  const k = duas(comModelo("1d20"));
  await k.B.grava(mudarModeloDe((m) => { m.eixos[0].sigla = "EXC"; })); await k.A.grava((f) => { P.confirmar(f, P.planejarEvolucao(f, "e-exp", { manual: true, ate: 13 }), {}); }); await assentar();
  igual("etapa confirmada aqui, sigla trocada lá: a etapa vale, com o mesmo ganho", [k.A.avisos, k.sv.ficha.progressao.estado.aquisicoes.length, k.sv.ficha.status[0].maximo, ganho(k.sv.ficha)], [[], 1, 56, "@EXC * 2"]);
  limpar();

  /* O modelo aberto na tela enquanto chega um atributo renomeado. */
  const p = paginaP(comModelo("1d20 + @EXP + @FOR"));
  await p.editar(); trocarTexto("g-v-gn", "@EXP + @FOR"); trocarTexto("e-s-e-exp", "EXC");
  const outra = U.copiar(p.ficha); renomear("a-for", "", "POT")(outra); outra.status[0].atual = 4; p.ficha = F.normalizarFicha(outra);
  await p.salvar();
  igual("  salvar o modelo junta as duas mudanças", [!!janela(), formulaDe(p.ficha), rola(p.ficha), ganho(p.ficha), p.ficha.status[0].atual], [false, "1d20 + @EXC + @POT", "1d20 + 12 + 2", "@EXC + @POT", 4]);
  limpar();
}

console.log(`\n${FORTE}${passaram} ok${FIM}${falharam ? `, ${VERMELHO}${falharam} falharam${FIM}` : ""}`);
Deno.exit(falharam ? 1 : 0);
