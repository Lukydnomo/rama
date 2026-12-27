/* =====================================================================
   R.A.M.A. — testes: criar uma ficha quando a resposta se perde
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-criacao.js
       deno run --allow-read testes/executar-criacao.js --servico-avancado

   As janelas de criação dos nove sistemas, abertas e clicadas de verdade,
   contra o backend no Apps Script simulado. Repetir o botão depois de uma
   resposta perdida retoma a MESMA criação, com o mesmo conteúdo (sorteios,
   equipamento, ids); mudar o formulário no meio pergunta antes de mandar; e
   criar outra, igual ou não, continua possível. Também a foto (e o que outra
   tela decidiu sobre ela depois), duplicar uma ficha e o próximo goblin. Vale o que ficou gravado na planilha. Com
   --site=<pasta> e --backend=<pasta>, vê-se como era antes; com --custo,
   quantas viagens à planilha cada caminho faz. Dados sintéticos.
   ===================================================================== */

import { t, A, B, ambiente, escrever as dizer, linhasDe, fotografar, restaurar, PRONTO, PNG } from "./biblioteca-cenario.js";
import { bom, novaMesa } from "./campanha-cenario.js";
import { pagina, daTela } from "./biblioteca-cliente.js";
import { clicar, escolher, escrever } from "./dom-minimo.js";

const copia = (x) => JSON.parse(JSON.stringify(x)), respira = (ms) => new Promise((r) => setTimeout(r, ms || 15));
const caso = async (nome, f) => { try { await f(); } catch (e) { t.ok(nome, false, e.message); } };
const ler = (F, id) => bom(F({ acao: "ler_personagem", personagemId: id }));
const CUSTO = Deno.args.includes("--custo"), medir = async (nome, f) => { ambiente.contador.zerar(); await f(); const c = ambiente.contador.instantaneo(); dizer("  " + nome + ": " + (c.getValues + c.batchGet) + " leituras, " + (c.setValues + c.appendRow) + " gravações, " + c.chamadasSheets + " viagens"); };

/* ---------- as nove janelas ---------- */

const texto = (n) => n.textContent.trim();
const janelaDe = (p) => p.G.document.body.querySelectorAll(".r-modal").pop();
const botaoDe = (p, que) => { const j = janelaDe(p); return j && j.querySelectorAll("button").filter((b) => que.test(texto(b)) || que.test(b.getAttribute("aria-label") || "")).pop(); };
const campoDe = (p, rotulo) => { const c = janelaDe(p).querySelectorAll(".r-campo").find((x) => x.querySelector("label") && rotulo.test(texto(x.querySelector("label")))); if (!c) throw new Error("sem o campo " + rotulo); return c.querySelector("input, select, textarea"); };
const toca = async (p, que) => { const b = botaoDe(p, que); if (!b) throw new Error("sem o botão " + que); clicar(b); await respira(); };
/* Segue até o botão que cria aparecer. */
const ate = async (p, segue, fim) => { for (let i = 0; i < 20 && !botaoDe(p, fim); i++) await toca(p, segue); if (!botaoDe(p, fim)) throw new Error("não chegou a " + fim + ": " + texto(janelaDe(p)).slice(-160)); };

const COMUNS = ["registros", "progressao", "capa-sistema", "suplementos"];
const do_ = (pasta, ...nomes) => nomes.map((n) => pasta + "/" + n);
const T20 = do_("tormenta20", "dados", "expressao", "racas", "classes-a", "classes-b", "classes-c", "origens", "deuses", "poderes", "equipamento", "magias", "magias-1", "magias-2", "magias-3", "magias-4", "magias-5", "ameacas", "parceiros", "itens-magicos", "itens-magicos-2", "mesa-dados", "regras", "homebrew-t20", "mesa", "telas/t20-comum", "telas/t20-criar");
const GOB = do_("goblins", "catalogo", "dados", "regras", "mesa", "homebrew-goblins", "telas/goblins-comum", "telas/goblins-criar");

/* abrir(p, campanhas): a janela pronta para criar “Noa”. nomear(p, v): muda o
   nome e volta ao ponto de criar. nome(p): o que está no formulário. */
const SISTEMAS = {
  universal: {
    cria: /^Criar registro$/, modulos: [],
    async abrir(p) { const G = p.G; (await daTela("paginas/personagens", ["abrirCriacao"], { global: G, UI: G.RAMAUI, U: G.RAMAUtil, el: G.RAMAUtil.el, location: G.location })).abrirCriacao(); await respira(40); escrever(campoDe(p, /^Nome$/), "Noa"); escrever(campoDe(p, /^Classe$/), "Investigadora"); },
    async nomear(p, v) { escrever(campoDe(p, /^Nome$/), v); }, nome: (p) => campoDe(p, /^Nome$/).value,
  },
  ordem: {
    cria: /^Criar (personagem|mesmo assim)$/, modulos: do_("ordem", "idade", "habilidades-classe", "grade", "revisao", "telas/ordem-escolhas", "telas/ficha-idade", "telas/ordem-criar"),
    async abrir(p) {
      p.G.RAMAOrdemCriar.abrir({ campanhas: [] }); await respira(); escrever(campoDe(p, /^Nome/), "Noa");
      for (let i = 0; i < 20 && !botaoDe(p, this.cria); i++) { const c = janelaDe(p).querySelectorAll("button").find((b) => /^Combatente/.test(texto(b))); if (c && /Escolha uma classe/.test(texto(janelaDe(p)))) { clicar(c); await respira(); } await toca(p, /^Continuar/); }
    },
    async nomear(p, v) { await toca(p, /^Conceito$/); escrever(campoDe(p, /^Nome/), v); await ate(p, /^Continuar/, this.cria); },
    nome: (p) => texto(janelaDe(p)),
  },
  oblivio: {
    cria: /^Criar Persona$/, modulos: do_("oblivio", "catalogo", "ameacas-dados", "buraco-dados", "regras", "combate", "ameacas", "mesa", "buraco", "habilidades", "homebrew-oblivio", "telas/oblivio-corpo", "telas/oblivio-criar"),
    async abrir(p) {
      const R = p.G.RAMAOblivio, vazia = R.fichaVazia;
      R.fichaVazia = () => {
        R.fichaVazia = vazia; const o = vazia(), C = p.G.RAMAOblivioCatalogo; o.papel = "age"; Object.assign(o.atributos, { carne: 0, forca: 0, fuga: 6, determinacao: 2, mente: 2 });
        const tres = C.papel.age.lista.slice(0, 3), outra = C.CONHECIMENTOS.map((c) => c.chave).find((k) => !tres.includes(k));
        tres.concat(outra).forEach((k, i) => o.especializacoes.push({ id: R.novoId("es"), conhecimento: k, origem: i < 3 ? "papel" : "mente" }));
        const mapa = R.sugerirDistribuicao(o); o.corpo.regioes.forEach((x) => { if (mapa[x.chave] !== undefined) x.limite = mapa[x.chave]; }); return o;
      };
      p.G.RAMAOblivioCriar.abrir({ campanhas: [] }); await respira(); escrever(campoDe(p, /^Nome/), "Noa"); await ate(p, /^Seguir$/, this.cria);
    },
    async nomear(p, v) { await toca(p, /^1Persona/); escrever(campoDe(p, /^Nome/), v); await ate(p, /^Seguir$/, this.cria); }, nome: (p) => texto(janelaDe(p)),
  },
  vampiro: {
    cria: /^Criar personagem$/, modulos: do_("vampiro", "catalogo", "disciplinas-dados", "antagonistas-dados", "dados", "regras", "poderes", "cronica", "homebrew-vampiro", "telas/vampiro-comum", "telas/vampiro-criar"),
    async abrir(p) { p.G.RAMAVampiroCriar.abrir({ campanhas: [] }); await respira(); escrever(campoDe(p, /^Nome/), "Noa"); await ate(p, /^Seguir$/, this.cria); },
    async nomear(p, v) { await toca(p, /^1Conceito/); escrever(campoDe(p, /^Nome/), v); await ate(p, /^Seguir$/, this.cria); }, nome: (p) => texto(janelaDe(p)),
  },
  goblins: {
    cria: /^Concluir a criação$/, modulos: GOB,
    /* Com PokéPragas, concluir também sorteia a Praga inicial. */
    async abrir(p) {
      p.G.RAMAGoblinsCriar.abrir({ campanhas: [] }); await respira();
      const marca = async (que) => { const x = janelaDe(p).querySelectorAll(".r-marca").find((l) => que.test(texto(l))).querySelector("input"); x.checked = true; x.dispatchEvent(new p.G.Event("change")); await respira(); };
      await marca(/PokéPragas/); await marca(/^Aleatória/);
      /* Os dados do formulário, fixos (alguns resultados pedem escolha à mão); os de concluir, de verdade. */
      const T = p.G.RAMAGoblinsTela, rolador = T.rolador; T.rolador = () => 2; await toca(p, /^Rolar tudo$/); T.rolador = rolador;
      for (const x of janelaDe(p).querySelectorAll("input").filter((n) => n.getAttribute("name") === "gob-eq").slice(0, 1)) x.dispatchEvent(new p.G.Event("change"));
      await respira(); await this.nomear(p, "Noa");
    },
    async nomear(p, v) { await toca(p, /Nome$/); escrever(campoDe(p, /^Nome/), v); }, nome: (p) => campoDe(p, /^Nome/).value,
  },
  brutal: {
    cria: /^Criar a ficha$/, modulos: do_("brutal", "catalogo", "regras", "mesa", "homebrew-brutal", "telas/brutal-comum", "telas/brutal-criar"),
    async abrir(p) { p.G.RAMABrutalCriar.abrir({ campanhas: [] }); await respira(); clicar(janelaDe(p).querySelectorAll("button").find((b) => /carta/.test(b.className))); await respira(); escrever(campoDe(p, /^Nome$/), "Noa"); },
    async nomear(p, v) { escrever(campoDe(p, /^Nome$/), v); }, nome: (p) => campoDe(p, /^Nome$/).value,
  },
  tormenta20: {
    cria: /^Criar ficha$/, modulos: T20,
    /* Do começo ao fim a janela tem muitas escolhas: começa com elas feitas. */
    async abrir(p) {
      const R = p.G.RAMATormenta20, vazia = R.fichaVazia;
      R.fichaVazia = () => { R.fichaVazia = vazia; const b = vazia(); b.raca.id = "anao"; b.origem = { id: "acolito", beneficios: [{ tipo: "pericia", id: "cura", escolhas: {} }, { tipo: "pericia", id: "vontade", escolhas: {} }], escolhas: {}, propria: null }; b.niveis = [{ classe: "guerreiro", escolhas: { pericias: ["atletismo", "intimidacao"] } }]; return b; };
      p.G.RAMATormenta20Criar.abrir({}); await respira(); escrever(campoDe(p, /^Nome/), "Noa"); await ate(p, /^Avançar$/, this.cria);
    },
    async nomear(p, v) { await toca(p, /^1\. Atributos/); escrever(campoDe(p, /^Nome/), v); await ate(p, /^Avançar$/, this.cria); }, nome: (p) => texto(janelaDe(p)),
  },
  ordem2: {
    cria: /^Copiar ficha$/, modulos: do_("ordem2", "catalogo", "gamma", "regras", "motor", "mesa", "ameacas", "procedimentos", "evolucao", "paranormal", "homebrew-ordem2", "telas/o2-comum", "telas/o2-criar"),
    async abrir(p) { p.G.RAMAOrdem2Criar.abrir({ campanhas: [] }); await respira(); await toca(p, /^Ficha pronta/); clicar(janelaDe(p).querySelector(".o2-preset")); await respira(); await this.nomear(p, "Noa"); },
    async nomear(p, v) { for (let i = 0; i < 6; i++) { try { escrever(campoDe(p, /^Nome do personagem$/), v); break; } catch { await toca(p, botaoDe(p, this.cria) ? /^Voltar$/ : /^Continuar$/); } } await ate(p, /^Continuar$/, this.cria); }, nome: (p) => texto(janelaDe(p)),
  },
  hda: {
    cria: /^Salvar sem concluir$/, modulos: do_("hda", "catalogo", "acoes", "proezas", "bestiario", "motor", "regras", "mesa", "homebrew-hda", "telas/hda-comum", "telas/hda-rolagem", "telas/hda-painel", "telas/hda-criar"),
    async abrir(p) { p.G.RAMAHdACriar.abrir({ campanhas: [], aoSalvar: (id) => { p.salva = id; } }); await respira(); escrever(campoDe(p, /^Nome/), "Noa"); await respira(); },
    async nomear(p, v) { escrever(campoDe(p, /^Nome/), v); await respira(); }, nome: (p) => campoDe(p, /^Nome/).value,
  },
};

/* ---------- clicar com a rede falhando ---------- */

const minhas = (F) => linhasDe("PERSONAGENS").filter((x) => x.ownerId === (F || A).id && !["Íris", "Otto", "Do Beto"].includes(x.nome));
const esquecer = () => ambiente.cache.clear();
async function nova(sistema, F, mais) {
  const s = SISTEMAS[sistema]; restaurar(PRONTO);
  const p = await pagina(F || A, COMUNS.concat(s.modulos, mais || []), { telas: true });
  p.s = s; p.janela = () => janelaDe(p); p.salva = ""; await s.abrir(p); return p;
}
const criados = (p) => p.rede.corpos.filter((c) => c.acao === "criar_personagem");
/* O botão que cria, tocado uma vez. `como`: "perder" (o servidor atendeu),
   "cortar" (o pedido nem chegou) ou nada. O site repete sozinho antes de
   desistir. Devolve o que saiu. */
async function tocarCriar(p, como, que) {
  const n = criados(p).length; if (como) p.rede[como].criar_personagem = 99;
  await toca(p, que || p.s.cria); for (let i = 0; i < 400 && p.janela() && p.janela().querySelectorAll("[aria-busy=true]").length + /Criando…/.test(p.janela().textContent); i++) await respira();
  await respira(30); if (como) p.rede[como].criar_personagem = 0;
  return criados(p).slice(n);
}
const recado = (p) => { const r = p.janela() && p.janela().querySelector(".r-modal__recado"); return r ? r.textContent : ""; };
const titulo = (p) => p.janela() ? texto(p.janela().querySelector("h2")) : "";
const aberta = (p) => (p.salva || (/ficha\/\?id=([^&]+)/.exec(p.G.location.href) || [])[1] || "");
const PERGUNTA = /primeira tentativa ficou sem resposta/;

for (const nome of Object.keys(SISTEMAS)) {
  t.grupo("Criar · " + nome);
  for (const [letra, como, cedo] of [["A · a resposta se perde", "perder", 1], ["B · o pedido não chega", "cortar", 0]]) await caso(letra, async () => {
    const p = await nova(nome), a = await tocarCriar(p, como), depois = minhas().length, diz = recado(p), b = await tocarCriar(p);
    t.igual(letra + ": repetir pelo mesmo botão deixa uma ficha, e abre essa", [depois, minhas().length, aberta(p) === minhas()[0].id, !!p.janela()], [cedo, 1, true, false]);
    t.igual("  tudo o que saiu é o mesmo pedido, com os mesmos sorteios, itens e ids", new Set(a.concat(b).map((x) => JSON.stringify([x.operacaoId, x.dados]))).size, 1);
    if (cedo) t.ok("  a janela diz como repetir, e até onde vale", /pode ter sido criada ou não/.test(diz) && /de novo: vai o mesmo pedido, sem criar outra ficha/.test(diz) && /confira em Personagens/.test(diz), diz);
  });
  await caso("D", async () => {
    const p = await nova(nome); await tocarCriar(p, "perder"); const f = minhas()[0], l = ler(A, f.id); l.dados.nome = "Noa, a Velha"; bom(A({ acao: "salvar_personagem", personagemId: f.id, rev: l.rev, dados: l.dados }));
    const antes = JSON.stringify(ler(A, f.id)); esquecer(); await tocarCriar(p); t.igual("D · alterada em outra tela, e o servidor já sem a lembrança do cache: a mesma, com a alteração", [minhas().length, aberta(p) === f.id, JSON.stringify(ler(A, f.id)) === antes], [1, true, true]);
  });
  await caso("F", async () => {
    const p = await nova(nome); await tocarCriar(p, "perder"); await p.s.nomear(p, "Aurora"); let saiu = await tocarCriar(p);
    t.igual("F · formulário mudado sem resposta: nada sai, e a janela pergunta", [saiu.length, minhas().length, PERGUNTA.test(titulo(p)), /“Noa” pode ter chegado/.test(p.janela().textContent)], [0, 1, true, true]);
    await toca(p, /^Continuar editando$/); t.igual("G · cancelar volta ao formulário, com o que mudou", [String(p.s.nome(p)).includes("Aurora"), minhas().length], [true, 1]);
    await tocarCriar(p); saiu = await tocarCriar(p, "", /^Retomar a primeira$/);
    t.igual("  retomar a primeira manda a de antes, e o que mudou não some nem entra nela", [minhas().map((x) => x.nome), saiu.map((x) => x.dados.nome), /^“Noa” está em Personagens/.test(titulo(p)), aberta(p)], [["Noa"], ["Noa"], true, ""]);
    await toca(p, /^Continuar no formulário$/); t.ok("  o formulário continua com o que mudou", String(p.s.nome(p)).includes("Aurora"));
    await tocarCriar(p); t.igual("  e criar agora é outra ficha", [minhas().map((x) => x.nome).sort(), aberta(p) === minhas().find((x) => x.nome === "Aurora").id], [["Aurora", "Noa"], true]);
  });
  await caso("H", async () => {
    const p = await nova(nome), a = await tocarCriar(p, "perder"); await p.s.nomear(p, "Aurora"); await tocarCriar(p); const b = await tocarCriar(p, "", /^Criar outra$/);
    t.igual("  escolher “Criar outra”: as duas, por operações diferentes", [minhas().map((x) => x.nome).sort(), a[0].operacaoId !== b[0].operacaoId], [["Aurora", "Noa"], true]);
    const n = minhas().length; p.salva = ""; p.G.location.href = ""; await p.s.abrir(p); await tocarCriar(p); t.igual("H · outra janela, com o mesmo nome e as mesmas escolhas: outra personagem", [minhas().length, new Set(minhas().map((x) => x.id)).size], [n + 1, n + 1]);
  });
}

t.grupo("Criar · o que é igual em todas (na janela da Universal e na dos Goblins)");
for (const nome of ["universal", "goblins"]) await caso("C " + nome, async () => {
  const p = await nova(nome), saiu = []; for (const c of ["perder", "cortar", "perder"]) saiu.push(...await tocarCriar(p, c));
  const b = botaoDe(p, p.s.cria); clicar(b); clicar(b); clicar(b); await respira(60);
  t.igual("C · três sem resposta e três toques seguidos (" + nome + "): uma ficha, uma operação", [minhas().length, new Set(criados(p).map((x) => x.operacaoId)).size, criados(p).length - saiu.length], [1, 1, 1]);
});
await caso("I", async () => {
  const p = await nova("universal"); await tocarCriar(p, "cortar"); p.rede.conta = B; const saiu = await tocarCriar(p);
  t.igual("I · outra conta entrou no meio: nada sai em nome dela, e o formulário fica", [saiu.length, minhas(A).length, minhas(B).length, p.s.nome(p), /OUTRA CONTA ENTROU/.test(p.naTela().map((x) => x.texto).join())], [0, 0, 0, "Noa", true]);
  p.rede.conta = A; await tocarCriar(p); t.igual("  de volta à conta de antes, a mesma continua", [minhas(A).length, minhas(B).length], [1, 0]);
});
await caso("recusa", async () => {
  const p = await nova("universal"), chamar = p.rede.conta; p.rede.conta = Object.assign((c) => c.acao === "criar_personagem" ? { ok: false, erro: "dados_invalidos" } : chamar(c), { id: A.id }); await tocarCriar(p); p.rede.conta = chamar;
  await p.s.nomear(p, "Aurora"); await tocarCriar(p); t.igual("uma recusa do servidor não pergunta nada: corrigir e mandar cria uma ficha", minhas().map((x) => x.nome), ["Aurora"]);
});
await caso("fechada", async () => {
  const p = await nova("universal"); let solta; p.rede.depois.criar_personagem = () => new Promise((r) => { solta = r; }); await toca(p, p.s.cria); await respira(30); await toca(p, /^Fechar$/);
  p.G.RAMAUI.modal({ titulo: "Outra janela", conteudo: [], botoes: [{ rotulo: "Certo" }] }); solta(); await respira(40);
  t.igual("fechar a janela no meio: a resposta só avisa, sem abrir ficha nem mexer em outra janela", [minhas().length, aberta(p), titulo(p), /“Noa” foi criada/.test(p.naTela().map((x) => x.texto).join())], [1, "", "Outra janela", true]);
  await p.tocar(/Abrir ficha/); t.igual("  e o aviso abre a que foi criada", aberta(p), minhas()[0].id);
});
await caso("mudou no ar", async () => {
  const p = await nova("universal"); let solta; p.rede.depois.criar_personagem = () => new Promise((r) => { solta = r; }); await toca(p, p.s.cria); await respira(30); await p.s.nomear(p, "Aurora"); solta(); await respira(40);
  t.igual("mudar o formulário com o pedido a caminho: a ficha entra como foi pedida, e a janela pergunta", [minhas().map((x) => x.nome), aberta(p), /^“Noa” está em Personagens/.test(titulo(p))], [["Noa"], "", true]);
  await toca(p, /^Abrir a ficha$/); t.igual("  abrir a ficha leva à criada", aberta(p), minhas()[0].id);
});

t.grupo("Criar · a foto e a campanha");
const comFoto = async () => { const p = await nova("universal"); p.G.RAMAEditorImagem = { escolher: async () => ({ ok: true, imagem: PNG }) }; await toca(p, /^Escolher foto$/); return p; };
const OUTRA = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/VscvDQAAAABJRU5ErkJggg==";
const fotos = (id) => A({ acao: "ler_foto", personagemId: id }).dados.imagem || "";
await caso("J", async () => {
  let p = await comFoto(); p.rede.cortar.salvar_foto = 99; await tocarCriar(p); for (let i = 0; i < 100 && !/a imagem não subiu/.test(titulo(p)); i++) await respira(); p.rede.cortar.salvar_foto = 0;
  t.igual("J · a ficha entra e a foto falha: a janela diz, e nada é criado de novo", [minhas().length, /a imagem não subiu/.test(titulo(p)), criados(p).length], [1, true, 1]);
  await toca(p, /^Tentar de novo$/); await respira(60); t.igual("  tentar de novo manda só a foto, e abre a ficha", [minhas().length, criados(p).length, !!fotos(minhas()[0].id), aberta(p) === minhas()[0].id], [1, 1, true, true]);
  p = await comFoto(); p.rede.cortar.salvar_foto = 99; await tocarCriar(p); for (let i = 0; i < 100 && !/a imagem não subiu/.test(titulo(p)); i++) await respira(); await toca(p, /^Seguir sem a imagem$/); t.igual("  seguir sem ela abre a mesma ficha", [minhas().length, fotos(minhas()[0].id), aberta(p) === minhas()[0].id], [1, "", true]);
  p = await comFoto(); await tocarCriar(p, "perder"); await tocarCriar(p); t.igual("  com a ficha recuperada, a foto ainda sobe", [minhas().length, !!fotos(minhas()[0].id)], [1, true]);
  p = await comFoto(); await tocarCriar(p, "perder"); bom(A({ acao: "salvar_foto", personagemId: minhas()[0].id, imagem: OUTRA })); await tocarCriar(p); t.igual("  mas não por cima da que outra tela já pôs", fotos(minhas()[0].id), OUTRA);
});

/* O que outra tela decidiu depois. A linha da foto diz tudo: se a imagem é
   outra, se alguém gravou de novo e quando. */
const fotoNaPlanilha = (id) => { const l = linhasDe("PERSONAGENS_FOTOS").filter((x) => x.personagemId === (id || minhas()[0].id)); return l.length ? [l.length, l[0].imagem, l[0].atualizadoEm] : null; };
const outraTela = async (imagem) => { bom(A({ acao: "salvar_foto", personagemId: minhas()[0].id, imagem })); await respira(3); };
const mandadas = (p) => p.rede.corpos.filter((c) => c.acao === "salvar_foto").length;
const ateTitulo = async (p, que) => { for (let i = 0; i < 150 && !que.test(titulo(p)); i++) await respira(); return que.test(titulo(p)); };
const NAO_SUBIU = /a imagem não subiu/, MUDOU = /a foto dela mudou em outra tela/;
const fichaDe = () => JSON.stringify([minhas().map((x) => [x.id, x.rev, x.nome, x.atualizadoEm]), ler(A, minhas()[0].id).dados]);
/* A ficha entra, e a foto fica sem resposta: "cortar" (não chegou) ou "perder" (foi gravada). */
const semFoto = async (como) => { const p = await comFoto(); p.rede[como].salvar_foto = 99; await tocarCriar(p); if (!await ateTitulo(p, NAO_SUBIU)) throw new Error("a janela da foto não veio: " + titulo(p)); p.rede[como].salvar_foto = 0; return p; };
const deNovo = async (p) => { await toca(p, /^Tentar de novo$/); await respira(80); };
/* O aviso, se veio, e o que fica gravado; abrir a ficha é o que ele oferece. */
const conferirAviso = async (p) => { const diz = MUDOU.test(titulo(p)), detalhe = p.janela() ? texto(p.janela()) : ""; if (diz) { await toca(p, /^Abrir a ficha$/); await respira(40); } return [diz && /trocada ou retirada/.test(detalhe) && /na própria ficha/.test(detalhe), aberta(p) === minhas()[0].id]; };

t.grupo("A foto da criação, e o que outra tela decidiu depois");
await caso("Foto A", async () => {
  const p = await semFoto("cortar"), ficha = fichaDe(); await outraTela(OUTRA); const era = fotoNaPlanilha(); await deNovo(p);
  t.igual("Foto A · o envio não chegou, outra tela pôs a dela: “Tentar de novo” não passa por cima", fotoNaPlanilha(), era);
  t.igual("  a janela diz que a foto mudou, e abre a ficha", await conferirAviso(p), [true, true]);
  t.igual("H · nem outra ficha, nem nada mudado nela", [minhas().length, criados(p).length, fichaDe()], [1, 1, ficha]);
  await outraTela(PNG); t.igual("F · trocar pela ficha continua valendo", fotos(minhas()[0].id), PNG); await outraTela(""); t.igual("  tirar também", fotos(minhas()[0].id), ""); await outraTela(OUTRA); t.igual("  e pôr de novo", fotos(minhas()[0].id), OUTRA);
});
await caso("Foto A, retirada", async () => {
  const p = await semFoto("cortar"); await outraTela(""); const era = fotoNaPlanilha(); await deNovo(p);
  t.igual("  tirar também é uma decisão, mesmo sem haver foto antes: nada entra, e a janela diz", [fotoNaPlanilha(), await conferirAviso(p)], [era, [true, true]]);
});
await caso("Foto B", async () => {
  const p = await semFoto("perder"); t.igual("Foto B · a foto entrou, e a resposta se perdeu", fotos(minhas()[0].id), PNG);
  await outraTela(OUTRA); const era = fotoNaPlanilha(); await deNovo(p); t.igual("  outra tela trocou: repetir não a desfaz", [fotoNaPlanilha(), await conferirAviso(p)], [era, [true, true]]);
});
await caso("Foto C", async () => {
  const p = await comFoto(); await tocarCriar(p, "perder"); let era; p.rede.antes.salvar_foto = async () => { await outraTela(OUTRA); era = fotoNaPlanilha(); }; await tocarCriar(p); await respira(60);
  t.igual("Foto C · a outra entra com a recuperação a caminho: fica a outra", [fotoNaPlanilha(), await conferirAviso(p), minhas().length], [era, [true, true], 1]);
});
await caso("Foto D", async () => {
  const p = await comFoto(); await tocarCriar(p, "perder"); await outraTela(OUTRA); await outraTela(""); const era = fotoNaPlanilha(); await tocarCriar(p); await respira(60);
  t.igual("Foto D · posta e tirada em outra tela: recuperar a criação não traz a antiga de volta", [fotoNaPlanilha(), await conferirAviso(p), minhas().length], [era, [true, true], 1]);
});
await caso("B e C", async () => {
  let p = await semFoto("cortar"); await deNovo(p); t.igual("B · não chegou, e ninguém mexeu: tentar de novo põe a foto e abre a ficha", [fotos(minhas()[0].id), aberta(p) === minhas()[0].id], [PNG, true]);
  p = await semFoto("perder"); const era = fotoNaPlanilha(); await respira(5); ambiente.contador.zerar(); await deNovo(p); const c = ambiente.contador.instantaneo();
  t.igual("C · gravada com a resposta perdida: é reconhecida sem outra gravação, e abre a ficha", [fotoNaPlanilha(), c.setValues + c.appendRow, aberta(p) === minhas()[0].id, titulo(p)], [era, 0, true, ""]);
});
await caso("D", async () => {
  const p = await semFoto("perder"); await outraTela(OUTRA); await outraTela(""); await outraTela(PNG); const era = fotoNaPlanilha(); await deNovo(p);
  t.igual("D · trocada, tirada e de volta à mesma imagem: o envio antigo não grava", [fotoNaPlanilha(), await conferirAviso(p)], [era, [true, true]]);
});
await caso("E", async () => {
  const p = await semFoto("cortar"), chamar = p.rede.conta; await outraTela(OUTRA); const era = fotoNaPlanilha();
  p.rede.conta = Object.assign((c) => c.acao === "salvar_foto" || c.acao === "ler_foto" ? { ok: false, erro: "servidor_falhou" } : chamar(c), { id: A.id }); const contas = p.G.RAMAAuth.contaMudou; p.G.RAMAAuth.contaMudou = () => false; await deNovo(p); await ateTitulo(p, NAO_SUBIU);
  t.igual("E · falhar ao conferir não vale como “sem foto”: nada muda, e dá para repetir", [fotoNaPlanilha(), NAO_SUBIU.test(titulo(p))], [era, true]); p.rede.conta = chamar; p.G.RAMAAuth.contaMudou = contas; await deNovo(p); t.igual("  e a repetição respeita a outra", fotoNaPlanilha(), era);
});
await caso("G", async () => {
  let p = await semFoto("cortar"); const n = mandadas(p); p.rede.conta = B; await deNovo(p); t.igual("G · outra conta entrou: nada sai em nome dela", [mandadas(p) - n, fotoNaPlanilha(), NAO_SUBIU.test(titulo(p)), /OUTRA CONTA|outra conta|conta de antes/i.test(texto(p.janela()))], [0, null, true, true]);
  p.rede.conta = A; await deNovo(p); t.igual("  de volta à conta de antes, sobe", fotos(minhas()[0].id), PNG);
  p = await semFoto("cortar"); bom(A({ acao: "excluir_personagem", personagemId: minhas()[0].id })); await deNovo(p); t.igual("  ficha excluída no meio: nada é gravado, nem criado de novo", [linhasDe("PERSONAGENS_FOTOS").filter((x) => !["", undefined].includes(x.personagemId) && x.imagem === PNG).length, minhas().length], [0, 0]);
  p = await comFoto(); await tocarCriar(p); const id = minhas()[0].id, pedido = { acao: "salvar_foto", personagemId: id, imagem: OUTRA, soSeNaoHouver: true }, era = fotoNaPlanilha();
  t.igual("  quem não alcança a ficha continua recusado, com o pedido novo também", [B(pedido).erro, fotoNaPlanilha()], ["nao_encontrado", era]);
});
await caso("página antiga", async () => {
  const p = await comFoto(); await tocarCriar(p); bom(A({ acao: "salvar_foto", personagemId: minhas()[0].id, imagem: OUTRA })); t.igual("uma página de antes troca e tira a foto como sempre", [fotos(minhas()[0].id), A({ acao: "salvar_foto", personagemId: minhas()[0].id, imagem: "" }).ok, fotos(minhas()[0].id)], [OUTRA, true, ""]);
});
await caso("campanha", async () => {
  restaurar(PRONTO); const farol = novaMesa(A, "Farol"), CENA = fotografar(), p = await pagina(A, COMUNS, { telas: true }); restaurar(CENA); p.s = SISTEMAS.universal; p.janela = () => janelaDe(p); await p.s.abrir(p); escolher(campoDe(p, /^Campanha$/), farol);
  await tocarCriar(p, "perder"); await tocarCriar(p); t.igual("a campanha escolhida vai no mesmo pedido: uma ficha, vinculada", minhas().map((x) => x.campanhaId), [farol]);
});

t.grupo("Ordem II · a ambientação vem da campanha");
{
  restaurar(PRONTO);
  const daCampanha = (nome, amb) => { const m = novaMesa(A, nome, { sistema: "ordem2" }); if (amb) bom(A({ acao: "ordem2_operar", campanhaId: m, opId: "amb-" + nome.toLowerCase() + "-0001", operacao: { tipo: "configurar", ambientacao: amb } })); return m; };
  const vig = daCampanha("Vigilia", "vigilia"), hoje = daCampanha("Hoje", "contemporaneo"), semMesa = daCampanha("Nova"), CENA = fotografar(), campanhas = [[vig, "Vigília"], [hoje, "Hoje"], [semMesa, "Nova"]].map(([id, nome]) => ({ id, nome, sistema: "ordem2" }));
  const abre = async (modo) => {
    restaurar(CENA); const p = await pagina(A, COMUNS.concat(SISTEMAS.ordem2.modulos), { telas: true }); p.s = { cria: /^(Criar|Copiar) ficha$/ }; p.janela = () => janelaDe(p); p.salva = "";
    p.G.RAMAOrdem2Criar.abrir({ campanhas }); await respira(); await toca(p, modo); return p;
  };
  const LIVRE = /^Ficha livre/, RAPIDA = /^Criação rápida/, PRONTA = /^Ficha pronta/;
  const campanha = (p) => campoDe(p, /^Campanha/), leu = (p) => p.rede.corpos.filter((c) => c.acao === "ler_ordem2").length;
  const radio = async (p, nome, valor) => { const r = janelaDe(p).querySelectorAll("input").filter((x) => String(x.getAttribute("name")).startsWith(nome)), x = valor ? r.find((y) => y.getAttribute("value") === valor) : r[0]; x.checked = true; x.dispatchEvent(new p.G.Event("change")); await respira(); };
  const preenche = async (p, modo) => {
    escrever(campoDe(p, /^Nome do personagem$/), "Noa");
    if (modo === LIVRE) { await radio(p, "o2-perfil-livre"); return ate(p, /^Continuar$/, p.s.cria); }
    await toca(p, /^Continuar$/); await radio(p, "o2-perfil-rapida"); await toca(p, /^Continuar$/); await radio(p, "o2-vocacao", "robusto"); await toca(p, /^Continuar$/); await radio(p, "o2-ocupacao", "g_medico"); await ate(p, /^Continuar$/, p.s.cria);
  };
  const criada = () => { const f = minhas(); return [f.length, f.length ? ler(A, f[0].id).dados.ordem2.ambientacao : "", f.length ? f[0].campanhaId : ""]; };
  const AVISO = /Não deu para ver a ambientação desta campanha/;
  const segurar = (p) => { const soltas = []; const arma = () => { p.rede.depois.ler_ordem2 = () => new Promise((r) => { soltas.push(r); }); }; arma(); return { soltas, arma }; };

  for (const [dito, modo] of [["rápida", RAPIDA], ["livre", LIVRE]]) {
    await caso("T " + dito, async () => { const p = await abre(modo); await preenche(p, modo); await tocarCriar(p); t.igual("T · " + dito + ", sem campanha: contemporânea, sem consultar mesa nenhuma", [criada(), leu(p)], [[1, "contemporaneo", ""], 0]); });
    await caso("U " + dito, async () => {
      let p = await abre(modo); escolher(campanha(p), vig); await respira(40); await preenche(p, modo); await tocarCriar(p); t.igual("U · " + dito + ", campanha da Vigília: nasce na Vigília, com uma consulta", [criada(), leu(p)], [[1, "vigilia", vig], 1]);
      p = await abre(modo); escolher(campanha(p), semMesa); await respira(40); await preenche(p, modo); await tocarCriar(p); t.igual("  campanha que ainda não tem mesa: a padrão, contemporânea", criada(), [1, "contemporaneo", semMesa]);
      p = await abre(modo); p.rede.cortar.ler_ordem2 = 99; escolher(campanha(p), vig); await respira(400); const diz = texto(janelaDe(p)), focou = AVISO.test(diz); await preenche(p, modo); p.rede.cortar.ler_ordem2 = 0; await tocarCriar(p);
      t.igual("U · " + dito + ", a primeira consulta falha e a conexão volta: Vigília, uma ficha", [focou, criada()], [true, [1, "vigilia", vig]]);
    });
  }
  await caso("falha", async () => {
    const p = await abre(LIVRE); escrever(campoDe(p, /^Nome do personagem$/), "Noa"); p.rede.cortar.ler_ordem2 = 99; escolher(campanha(p), vig); await respira(400); await preenche(p, LIVRE); await toca(p, p.s.cria); await respira(400);
    t.igual("a consulta continua falhando: nada é enviado, a janela fica e o nome também", [criados(p).length, minhas().length, !!p.janela(), /Noa/.test(texto(janelaDe(p))), !!botaoDe(p, /^Criar ficha$/)], [0, 0, true, true, true]);
    await ate(p, /^Voltar$/, /^Tentar de novo$/); p.rede.cortar.ler_ordem2 = 0; await toca(p, /^Tentar de novo$/); await respira(40);
    t.igual("  “Tentar de novo” na própria janela resolve, e o aviso some", [AVISO.test(texto(janelaDe(p))), campoDe(p, /^Nome do personagem$/).value], [false, "Noa"]);
    await ate(p, /^Continuar$/, p.s.cria); await tocarCriar(p); t.igual("  e a ficha sai na Vigília", criada(), [1, "vigilia", vig]);
  });
  await caso("V", async () => {
    const p = await abre(LIVRE), { soltas } = segurar(p); escolher(campanha(p), vig); await respira(30); await preenche(p, LIVRE); await toca(p, p.s.cria); await respira(60);
    const antes = [criados(p).length, !!p.janela()]; soltas.forEach((f) => f()); await respira(80); t.igual("V · concluir com a consulta em andamento: espera, e só então envia, na Vigília", [antes, criada(), leu(p)], [[0, true], [1, "vigilia", vig], 1]);
  });
  await caso("V mudou", async () => {
    const p = await abre(LIVRE), { soltas } = segurar(p); escolher(campanha(p), vig); await respira(30); await preenche(p, LIVRE); await toca(p, p.s.cria); await respira(30); await ate(p, /^Voltar$/, /^Ajuda-nenhuma$|^Continuar$/); await toca(p, /Trocar o modo/); await toca(p, RAPIDA);
    soltas.forEach((f) => f()); await respira(60); t.igual("  trocar de modo durante a espera: nada é enviado", [criados(p).length, !!p.janela()], [0, true]);
  });
  await caso("W", async () => {
    let p = await abre(LIVRE); const s = segurar(p); escolher(campanha(p), vig); await respira(30); escolher(campanha(p), hoje); await respira(40); await preenche(p, LIVRE); s.soltas.forEach((f) => f()); await respira(40); await tocarCriar(p);
    t.igual("W · Vigília e depois Hoje, com a da Vigília chegando por último: contemporânea, na campanha Hoje", [s.soltas.length, criada()], [1, [1, "contemporaneo", hoje]]);
    p = await abre(LIVRE); const s2 = segurar(p); escolher(campanha(p), hoje); await respira(30); escolher(campanha(p), vig); await respira(40); s2.soltas.forEach((f) => f()); await respira(40); const ajuda = texto(janelaDe(p)); await preenche(p, LIVRE); await tocarCriar(p);
    const daVigilia = p.G.RAMAOrdem2Catalogo.ocupacoes("vigilia").map((x) => x.nome).join(", ");
    t.igual("W · Hoje e depois Vigília, com a de Hoje chegando por último: Vigília, e as sugestões também", [criada(), ajuda.includes(daVigilia)], [[1, "vigilia", vig], true]);
    p = await abre(LIVRE); p.rede.cortar.ler_ordem2 = 99; escolher(campanha(p), vig); await respira(400); p.rede.cortar.ler_ordem2 = 0; escolher(campanha(p), hoje); await respira(40); escolher(campanha(p), vig); await respira(40);
    t.igual("  uma falha não impede as consultas seguintes, nem a da mesma campanha", AVISO.test(texto(janelaDe(p))), false); await preenche(p, LIVRE); await tocarCriar(p); t.igual("  e vale a Vigília", criada(), [1, "vigilia", vig]);
  });
  await caso("dois modos", async () => {
    const p = await abre(LIVRE), s = segurar(p); escolher(campanha(p), vig); await respira(30); escrever(campoDe(p, /^Nome do personagem$/), "Da livre"); await toca(p, /Trocar o modo/); await toca(p, RAPIDA); s.soltas.forEach((f) => f()); await respira(40); await preenche(p, RAPIDA); await tocarCriar(p);
    t.igual("a resposta da ficha livre não muda a criação rápida, que está sem campanha", criada(), [1, "contemporaneo", ""]);
  });
  await caso("X", async () => {
    const p = await abre(LIVRE), s = segurar(p); escolher(campanha(p), vig); await respira(30); escolher(campanha(p), ""); s.soltas.forEach((f) => f()); await respira(40); await preenche(p, LIVRE); await tocarCriar(p); t.igual("X · de volta a Sem campanha, com a resposta atrasada: contemporânea", criada(), [1, "contemporaneo", ""]);
  });
  await caso("Y", async () => {
    const p = await abre(PRONTA), K = p.G.RAMAOrdem2Catalogo, i = K.PRESETS.find((x) => x.perfilRegras === "beta-vigilia"); const carta = janelaDe(p).querySelectorAll(".o2-preset").find((x) => texto(x).includes(i.nome)); clicar(carta); await respira(); escolher(campanha(p), hoje); await respira(40);
    escrever(campoDe(p, /^Nome do personagem$/), "Noa"); await ate(p, /^Continuar$/, p.s.cria); await tocarCriar(p); t.igual("Y · ficha pronta da Vigília numa campanha contemporânea: continua da Vigília, sem consultar a mesa", [criada(), leu(p)], [[1, "vigilia", hoje], 0]);
  });
  await caso("Z", async () => {
    const p = await abre(LIVRE); escolher(campanha(p), vig); await respira(40); await preenche(p, LIVRE); const a = await tocarCriar(p, "perder"); bom(A({ acao: "ordem2_operar", campanhaId: vig, opId: "amb-mudou-0001", operacao: { tipo: "configurar", ambientacao: "contemporaneo" } })); esquecer();
    p.rede.cortar.ler_ordem2 = 99; const b = await tocarCriar(p); p.rede.cortar.ler_ordem2 = 0;
    t.igual("Z · resposta perdida e repetida, com a mesa já em outra ambientação: uma ficha, a do primeiro pedido", [criada(), new Set(a.concat(b).map((x) => JSON.stringify([x.operacaoId, x.dados]))).size], [[1, "vigilia", vig], 1]);
  });
}

t.grupo("Duplicar uma ficha");
const lista = async () => {
  restaurar(PRONTO); const p = await pagina(A, COMUNS, { telas: true }), G = p.G;
  p.tela = await daTela("paginas/personagens", ["duplicar"], { global: G, UI: G.RAMAUI, P: { nomeDoLugar: () => "" }, ocupados: {}, duplicacoes: {}, carregar: async () => {} });
  p.iris = linhasDe("PERSONAGENS").find((x) => x.nome === "Íris"); p.copias = () => linhasDe("PERSONAGENS").filter((x) => /^Íris./.test(x.nome)); return p;
};
await caso("duplicar", async () => {
  let p = await lista(); p.rede.perder.duplicar_personagem = 99; await p.tela.duplicar(p.iris); p.rede.perder.duplicar_personagem = 0;
  t.ok("sem resposta, o aviso diz que o botão retoma a mesma", /“Duplicar” retomam este mesmo/.test(p.naTela().map((x) => x.texto).join()), p.naTela().map((x) => x.texto).join());
  await p.tela.duplicar(p.iris); t.igual("  e duplicar de novo deixa uma cópia", p.copias().length, 1); await p.tela.duplicar(p.iris); t.igual("  depois dela, duplicar faz outra", p.copias().length, 2);
  p = await lista(); p.rede.perder.duplicar_personagem = 99; await p.tela.duplicar(p.iris); p.rede.perder.duplicar_personagem = 0; esquecer(); await p.tocar(/Tentar/); await respira(40); t.igual("  pelo aviso, sem o cache, também", p.copias().length, 1);
});

t.grupo("O próximo goblin");
const gob = async () => {
  restaurar(PRONTO); const p = await pagina(A, COMUNS.concat(GOB, ["goblins/telas/ficha-goblins"]), { telas: true }), R = p.G.RAMAGoblins, o = R.fichaVazia(); Object.assign(o, { ocupacao: "gatuno", descritor: "mediocre", equipamentoInicial: 0, caracteristicas: [{ id: "c", chave: "pintas" }] }); R.concluirCriacao(o, () => 1); o.estado.situacao = "morto";
  const zug = bom(A({ acao: "criar_personagem", dados: Object.assign(p.F.criarFicha({ nome: "Zug", tipoFicha: "goblins" }), { goblins: o }) })).dados.id; p.zug = zug; p.janela = () => janelaDe(p);
  p.montar = async () => {
    const r = await p.api.lerPersonagem(zug), l = { rev: r.rev, ficha: p.F.normalizarFicha(r.dados), sujo: false };
    p.G.RAMAFichaPainel = { esperarGravacao: async () => { if (!l.sujo) return { ok: true }; const s = await p.api.salvarPersonagem(zug, l.rev, l.ficha); if (s.ok) { l.rev = s.rev; l.sujo = false; } return s; } };
    p.ctx = { ficha: l.ficha, personagemId: zug, podeEditar: () => true, ehDono: () => true, atualizar() {}, alterou() { l.sujo = true; } };
  };
  const U = p.G.RAMAUtil, T = () => p.G.RAMAGoblinsTela; await p.montar();
  p.nasce = async () => (await daTela("goblins/telas/ficha-goblins", OUTRO ? ["novoParente"] : ["novoParente", "criarSucessor", "ligarSucessor"], { global: p.G, UI: () => p.G.RAMAUI, U, R: () => R, C: () => p.G.RAMAGoblinsCatalogo, T, location: p.G.location, sucessores: p.guardados = {}, ok: () => ({ ok: true, eventos: [] }), op: (c, f) => T().operar(c, f) })).novoParente;
  p.pedir = await p.nasce(); p.outros = () => minhas().filter((x) => x.id !== zug); p.seguinte = () => ler(A, zug).dados.goblins.linhagem.seguinte; return p;
};
const OUTRO = !/criarSucessor/.test(await Deno.readTextFile(new URL((Deno.args.find((a) => a.startsWith("--site=")) ? "file:///" + Deno.args.find((a) => a.startsWith("--site=")).slice(7).replace(/\/*$/, "/") : new URL("../", import.meta.url)) + "js/goblins/telas/ficha-goblins.js")));
const confirma = async (p, que, como) => { if (como) p.rede[como].criar_personagem = 99; await toca(p, que); await respira(como ? 400 : 80); if (como) p.rede[como].criar_personagem = 0; };
await caso("K", async () => {
  const p = await gob(); p.pedir(p.ctx); await respira(); const um = texto(p.janela()); await toca(p, /^Cancelar$/); let outro = um; for (let i = 0; i < 6 && outro === um; i++) { p.pedir(p.ctx); await respira(); outro = texto(p.janela()); if (outro === um) await toca(p, /^Cancelar$/); }
  t.ok("antes de confirmar, cancelar e pedir de novo sorteia outro", um !== outro); await confirma(p, /^Criar a ficha nova$/, "perder"); const nasceu = p.outros()[0], bloco = JSON.stringify(ler(A, nasceu.id).dados.goblins);
  p.pedir(p.ctx); await respira(); const diz = texto(p.janela()); await confirma(p, /^(Repetir o pedido|Criar a ficha nova)$/);
  t.igual("K · sem resposta, pedir de novo repete o mesmo goblin: um sucessor, sem outro sorteio", [p.outros().length, /mesmo de novo: sem outro sorteio/.test(diz), JSON.stringify(ler(A, nasceu.id).dados.goblins) === bloco], [1, true, true]);
  t.igual("  a linhagem fecha dos dois lados, e a ficha nova abre", [(p.seguinte() || {}).id, ler(A, nasceu.id).dados.goblins.linhagem.anterior.id, aberta(p)], [nasceu.id, p.zug, nasceu.id]);
});
await caso("K recarregou", async () => {
  const p = await gob(); p.pedir(p.ctx); await respira(); await confirma(p, /^Criar a ficha nova$/, "perder"); const f = p.outros()[0], l = ler(A, f.id); l.dados.nome = "Zug Filho"; bom(A({ acao: "salvar_personagem", personagemId: f.id, rev: l.rev, dados: l.dados })); esquecer();
  await p.montar(); p.pedir = await p.nasce(); p.pedir(p.ctx); await respira(); await confirma(p, /^Criar a ficha nova$/);
  t.igual("  depois de recarregar a página, sem o cache: ainda o mesmo, com o nome que ele tem agora", [p.outros().length, p.seguinte()], [1, { id: f.id, nome: "Zug Filho" }]);
});
await caso("K ligação", async () => {
  const p = await gob(); p.rede.cortar.salvar_personagem = 99; p.pedir(p.ctx); await respira(); await confirma(p, /^Criar a ficha nova$/); await respira(500); p.rede.cortar.salvar_personagem = 0;
  t.igual("  a ligação não salva: não sai da ficha, e avisa", [p.outros().length, aberta(p), /ligação com ele ainda não foi salva/.test(p.naTela().map((x) => x.texto).join())], [1, "", true]);
  p.pedir(p.ctx); await respira(80); t.igual("  tocar de novo só liga os dois", [p.outros().length, criados(p).length, (p.seguinte() || {}).id === p.outros()[0].id, aberta(p) === p.outros()[0].id], [1, 1, true, true]);
});

if (CUSTO) {
  dizer("\nCusto (viagens à planilha)");
  for (const nome of ["universal", "goblins"]) {
    let p = await nova(nome); p.rede.corpos.length = 0; await medir("criar, sem falha (" + nome + ")", () => tocarCriar(p)); dizer("    pedidos: " + p.rede.corpos.map((x) => x.acao).join(", "));
    p = await nova(nome); await tocarCriar(p, "perder"); await medir("  repetir pelo botão", () => tocarCriar(p));
    p = await nova(nome); await tocarCriar(p, "perder"); esquecer(); await medir("  repetir, sem o cache", () => tocarCriar(p));
  }
  let p = await comFoto(); await medir("criar com foto", () => tocarCriar(p)); const id = minhas()[0].id; await p.api.lerFoto(id);
  await medir("  trocar a foto pela ficha", () => p.api.salvarFoto(id, OUTRA)); await medir("  tirar a foto pela ficha", () => p.api.salvarFoto(id, ""));
  p = await semFoto("perder"); await medir("  repetir a foto que já tinha entrado", () => deNovo(p)); dizer("    pedidos: " + p.rede.corpos.slice(-2).map((x) => x.acao).join(", "));
  p = await comFoto(); await tocarCriar(p, "perder"); await medir("  recuperar a criação, e a foto sobe", () => tocarCriar(p)); dizer("    pedidos: " + p.rede.corpos.slice(-3).map((x) => x.acao).join(", "));
  p = await semFoto("cortar"); await outraTela(OUTRA); await medir("  repetir depois de outra tela trocar", () => deNovo(p));
}
t.fim();
