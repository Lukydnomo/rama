/* =====================================================================
   R.A.M.A. — testes: a organização da biblioteca, do lado da tela
   ---------------------------------------------------------------------
     deno run --allow-read testes/executar-biblioteca-organizador.js

   js/homebrew-organizador.js contra o backend de verdade (simulado): duas
   telas da mesma conta, respostas que se perdem, gestos que dependem uns
   dos outros, conflitos, consultas, filtros e seleção. Sem navegador.
   Dados sintéticos.
   ===================================================================== */

import { ambiente, t, A, B, id, nomes, ch, op, criar, criarPasta, organizar, mover, fotografar, restaurar, linhasDe } from "./biblioteca-cenario.js";

globalThis.window = globalThis;
globalThis.document = { currentScript: null };
for (const c of ["js/util.js", "js/ordem-manual.js", "js/homebrew-arvore.js", "js/homebrew-organizador.js"]) (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url)));
const O = globalThis.RAMAOrganizadorHomebrew, AR = globalThis.RAMAArvoreHomebrew, U = globalThis.RAMAUtil;

/* Uma tela aberta: a fila, com a rede que o teste quiser. `rede`: o que
   acontece com cada próximo pedido de gravar.
     "perdida"   chega ao servidor, e a resposta não volta
     "caiu"      nem chega
     { erro }    o servidor recusa antes de começar */
const PRONTO = fotografar();
let mudancas = 0;
function abrir(F = A, o = {}) {
  const d = { registros: [], favoritos: [], recusas: [], incertos: [], avisos: [], sobras: [], rede: [], pedidos: [], leituras: 0 };
  const nomeDe = (l) => Object.fromEntries(l.map((r) => [r.id, r]));
  const api = {
    novaOperacao: op,
    async organizar(pedido, operacaoId, viu) {
      await null;
      d.pedidos.push({ pedido: structuredClone(pedido), operacaoId, viu: structuredClone(viu) });
      const x = d.rede.shift();
      if (x === "caiu") return { ok: false, erro: "sem_conexao" };
      if (x && x.erro) return Object.assign({ ok: false }, x);
      if (typeof x === "function") x();
      const r = F({ acao: "organizar_homebrew", pedido, operacaoId, viu });
      return x === "perdida" ? { ok: false, erro: "sem_conexao" } : r;
    },
    previa: async (itens) => F({ acao: "previa_excluir_homebrew", itens }),
    criarPasta: async (nome) => F({ acao: "criar_pasta_homebrew", nome, operacaoId: op() }),
    renomearPasta: async (pastaId, nome, visto) => F({ acao: "renomear_pasta_homebrew", pastaId, nome, visto }),
    excluirPasta: async (pastaId, visto) => F({ acao: "excluir_pasta_homebrew", pastaId, visto }),
    mover: async (homebrewId, pastaId) => F({ acao: "mover_homebrew", homebrewId, pastaId }),
  };
  d.G = O.criar({
    criacoes: () => d.registros, nomeDoFavorito: (k) => (nomeDe(d.favoritos)[k] || {}).nome || "", api, esperar: () => Promise.resolve(),
    reler: () => d.ler(), mudou: () => { mudancas++; },
    recusado: (r, x, junto) => d.recusas.push({ erro: r.erro, itens: x && (x.pedido.itens || [x.pedido.pastaId || x.pedido.pasta.id]), pedido: x && x.pedido, junto: (junto || []).map((y) => y.pedido), dados: r.dados }),
    incerto: (r, x, n, retomar) => d.incertos.push({ n, retomar, pedido: x.pedido }),
    avisar: (a) => { if (a) d.avisos.push(a); }, pendente: () => {}, sobraram: (k) => d.sobras.push(...k),
    excluidas: (ids) => { d.registros = d.registros.filter((r) => !ids.includes(r.id)); },
  });
  d.pedirLista = () => { const m = d.G.marca(), r = F({ acao: "biblioteca_homebrew" }); return () => { d.leituras++; if (!r.ok) return false; d.registros = r.dados.registros; d.favoritos = r.dados.favoritos; d.G.receber(r.dados.organizacao, m); return true; }; };
  d.ler = async () => { if (d.semLeitura) return false; return d.pedirLista()(); };
  d.ver = () => escrever(d.G.montagem());
  if (!o.fechada) d.pedirLista()();
  return d;
}
/* A árvore, escrita: "Pasta(filha() item *favorito)". */
function escrever(m, dir = "") {
  return m.ordem[dir].map((k) => AR.ehPasta(k) ? (m.info[AR.idDa(k)].nome) + "(" + escrever(m, AR.idDa(k)) + ")" : (AR.ehFavorito(k) ? "*" : "") + (nomes[AR.idDa(k)] || "?")).join(" ");
}
const servidor = (F) => { const d = abrir(F); return d.ver(); };
const FAROL = servidor();

/* ===================================================================== */

t.grupo("Um gesto aparece na hora e o servidor confirma");
{
  const d = abrir();
  t.igual("a tela mostra a árvore que o servidor guarda", FAROL, "Campanha do Eclipse(Armas(Lâmina do Eclipse)) Campanha do Farol(Armas(Espingarda Antiga Revólver da Vigília) Rituais(*Ecos do Abismo Luz do Farol)) Relíquias(Medalhão de Vidro) Pública da Ana Solta");
  const r = d.G.mover([ch("Campanha do Farol/"), ch("Solta")], id["Relíquias/"]);
  t.ok("antes de qualquer resposta, já está lá", r.ok && r.mudou && d.ver().includes("Relíquias(Campanha do Farol(") && d.G.pendentes() === 1);
  t.ok("e o servidor tem o mesmo", await r.confirmado && servidor() === d.ver() && d.G.pendentes() === 0);
  const n = d.pedidos.length, s = d.G.mover([ch("Solta")], id["Relíquias/"]);
  t.ok("ir para onde já está não manda nada", s.ok && !s.mudou && d.pedidos.length === n);
  const c = d.G.criarPasta("Nova", id["Relíquias/"]);
  nomes[c.id] = "Nova";
  t.ok("criar uma pasta: ela já recebe itens antes de confirmada", c.ok && d.G.mover([ch("Medalhão de Vidro")], c.id).ok && d.G.esperando("p:" + c.id));
  await d.G.quieto();
  t.ok("  e tudo chega, na ordem", servidor() === d.ver() && d.ver().includes("Nova(Medalhão de Vidro)") && !d.recusas.length && !d.G.esperando("p:" + c.id));
}

t.grupo("O que não cabe na árvore é dito sem ir ao servidor");
{
  restaurar(PRONTO);
  const d = abrir(), n = d.pedidos.length;
  t.igual("para dentro dela mesma, ou de uma filha", [d.G.mover([ch("Campanha do Farol/")], id["Campanha do Farol/"]).erro, d.G.mover([ch("Campanha do Farol/")], id["Campanha do Farol/Armas/"]).erro], ["destino_dentro", "destino_dentro"]);
  const r = d.G.mover([ch("Campanha do Eclipse/Armas/")], id["Campanha do Farol/"]);
  t.igual("nome repetido: volta o conflito com uma sugestão", [r.erro, r.conflitos[0].sugestao], ["nomes_em_conflito", "Armas (2)"]);
  t.igual("pasta repetida entre irmãs", d.G.criarPasta("relíquias", "").erro, "pasta_repetida");
  t.ok("nada foi mandado, nada mudou", d.pedidos.length === n && d.ver() === FAROL);
  t.ok("com o nome resolvido, vai", await d.G.mover([ch("Campanha do Eclipse/Armas/")], id["Campanha do Farol/"], null, { nomes: { [id["Campanha do Eclipse/Armas/"]]: "Armas do Eclipse" } }).confirmado && servidor().includes("Armas do Eclipse(Lâmina do Eclipse)"));
}

t.grupo("Duas telas da mesma conta");
{
  restaurar(PRONTO);
  let a = abrir(), b = abrir();
  await a.G.mover([ch("Solta")], id["Relíquias/"]).confirmado;
  await b.G.mover([ch("Lâmina do Eclipse")], id["Relíquias/"]).confirmado;
  t.ok("movimentos independentes: os dois ficam, sem pergunta", servidor().includes("Relíquias(Lâmina do Eclipse Medalhão de Vidro Solta)") && !b.recusas.length && b.ver() === servidor());

  restaurar(PRONTO); a = abrir(); b = abrir();
  await a.G.mover([ch("Solta")], id["Relíquias/"]).confirmado;
  const r = b.G.mover([ch("Solta"), ch("Lâmina do Eclipse"), ch("Medalhão de Vidro")], id["Campanha do Farol/"]);
  t.igual("um do conjunto foi movido por outra tela: o conjunto não vale inteiro", await r.confirmado, true);
  t.igual("  os outros dois foram; só o disputado vira pergunta", [b.recusas.length, b.recusas[0].erro, b.recusas[0].itens.map((k) => nomes[k.slice(2)])], [1, "organizacao_mudou", ["Solta"]]);
  t.ok("  e continua onde a outra tela o pôs", servidor().includes("Campanha do Farol(Armas(Espingarda Antiga Revólver da Vigília) Rituais(*Ecos do Abismo Luz do Farol) Lâmina do Eclipse Medalhão de Vidro) Relíquias(Solta)") && b.ver() === servidor(), servidor());
  await b.G.mover(b.recusas[0].itens, b.recusas[0].pedido.para, null, { marca: b.G.vista() }).confirmado;
  t.ok("  escolher “usar a minha” move, agora sabendo do outro", servidor().includes("Medalhão de Vidro Solta) Relíquias()"), servidor());

  /* Exemplo H. */
  restaurar(PRONTO); a = abrir(); b = abrir();
  await a.G.mover([ch("Campanha do Farol/")], id["Relíquias/"]).confirmado;
  const h = b.G.mover([ch("Relíquias/")], id["Campanha do Farol/"]);
  t.ok("duas pastas, uma para dentro da outra: na tela antiga parece possível", h.ok && h.mudou);
  t.igual("  o servidor recusa o círculo, e a tela volta ao que é certo", [await h.confirmado, b.recusas[0].erro, b.ver() === servidor()], [false, "destino_dentro", true]);

  /* Voltou ao mesmo lugar: não é “nada mudou”. */
  restaurar(PRONTO); a = abrir(); b = abrir();
  await a.G.mover([ch("Solta")], id["Relíquias/"]).confirmado; await a.G.mover([ch("Solta")], "").confirmado;
  await b.G.mover([ch("Solta")], id["Campanha do Eclipse/"]).confirmado;
  t.igual("a outra tela moveu e devolveu: ainda assim pergunta", b.recusas.map((x) => x.erro), ["organizacao_mudou"]);

  restaurar(PRONTO); a = abrir(); b = abrir();
  await a.G.excluirPasta(id["Relíquias/"]).confirmado;
  await b.G.mover([ch("Solta")], id["Relíquias/"]).confirmado;
  t.igual("a pasta de destino saiu em outra tela: ninguém se perde", [b.recusas[0].erro, b.ver() === servidor(), servidor().endsWith("Medalhão de Vidro Pública da Ana Solta")], ["pasta_nao_encontrada", true, true]);

  restaurar(PRONTO); a = abrir(); b = abrir();
  await a.G.renomearPasta(id["Relíquias/"], "Tesouros").confirmado;
  await b.G.renomearPasta(id["Relíquias/"], "Achados").confirmado;
  t.igual("dois nomes para a mesma pasta: o segundo pergunta, sabendo do primeiro", [b.recusas[0].erro, b.recusas[0].dados.nome, b.G.pasta(id["Relíquias/"]).nome], ["nome_mudou", "Tesouros", "Tesouros"]);
}

t.grupo("Gestos que dependem de um que não valeu");
{
  restaurar(PRONTO);
  const a = abrir(), b = abrir();
  await a.G.criarPasta("Cofre", "").confirmado;
  const c = b.G.criarPasta("Cofre", ""), m = b.G.mover([ch("Solta"), ch("Medalhão de Vidro")], c.id), s = b.G.mover([ch("Lâmina do Eclipse")], id["Campanha do Farol/"]);
  t.igual("a pasta não entrou (já havia outra com o nome)", await c.confirmado, false);
  t.igual("  quem ia para dentro dela não vai a lugar nenhum, e é dito junto", [await m.confirmado, b.recusas[0].erro, b.recusas[0].junto.map((p) => p.itens.map((k) => nomes[k.slice(2)]))], [false, "pasta_repetida", [["Solta", "Medalhão de Vidro"]]]);
  t.ok("  o gesto independente segue", await s.confirmado && b.ver() === servidor() && servidor().includes("Rituais(*Ecos do Abismo Luz do Farol) Lâmina do Eclipse)"));

  /* Duas mudanças do mesmo item, e a primeira em disputa: a última é a que
     vale para a pergunta. */
  restaurar(PRONTO);
  const x = abrir(), y = abrir();
  await x.G.mover([ch("Solta")], id["Campanha do Eclipse/"]).confirmado;
  y.G.mover([ch("Solta"), ch("Lâmina do Eclipse")], id["Relíquias/"]); y.G.mover([ch("Solta")], id["Campanha do Farol/"]);
  await y.G.quieto();
  t.igual("a pergunta é sobre a última vontade", [y.recusas.length, y.recusas[0].itens, y.recusas[0].pedido.para], [1, [ch("Solta")], id["Campanha do Farol/"]]);
  t.ok("  e o que ninguém disputa foi", servidor().includes("Relíquias(Lâmina do Eclipse Medalhão de Vidro)"), servidor());
}

t.grupo("Respostas que se perdem");
{
  restaurar(PRONTO);
  let d = abrir();
  d.rede = ["perdida"];
  const c = d.G.criarPasta("Única", "");
  t.ok("criar: a resposta se perdeu, o mesmo pedido vai de novo", await c.confirmado && d.pedidos.length === 2 && d.pedidos[0].operacaoId === d.pedidos[1].operacaoId);
  t.igual("  e há uma pasta só", linhasDe("PASTAS").filter((p) => p.nome === "Única").length, 1);
  d.rede = ["perdida"];
  t.ok("mover: idem, sem perguntar nada", await d.G.mover([ch("Solta"), ch("Campanha do Farol/")], c.id).confirmado && !d.recusas.length && servidor().includes("(Campanha do Farol("));
  d.rede = ["perdida"];
  B({ acao: "salvar_homebrew", operacaoId: op(), dados: {} });
  const outra = criar(B, "Farpa de Sal", { visibilidade: "publico" });
  await d.ler();
  t.ok("favoritar: uma referência só", await d.G.favoritar([outra], id["Relíquias/"]).confirmado && linhasDe("HOMEBREW_FAVORITOS").filter((f) => f.homebrewId === outra).length === 1);

  restaurar(PRONTO); d = abrir();
  d.rede = ["perdida", "caiu"];
  t.ok("ninguém respondeu, mas a biblioteca relida mostra que chegou: vale", await d.G.mover([ch("Solta")], id["Relíquias/"]).confirmado && d.leituras === 2 && !d.incertos.length && d.ver() === servidor());

  restaurar(PRONTO); d = abrir();
  d.rede = ["caiu", "caiu"]; d.semLeitura = true;
  const m1 = d.G.mover([ch("Solta")], id["Relíquias/"]), m2 = d.G.mover([ch("Lâmina do Eclipse")], id["Relíquias/"]);
  t.igual("sem rede nenhuma: a tela volta ao que é certo e os gestos esperam", [await m1.confirmado, await m2.confirmado, d.ver() === FAROL, d.incertos[0].n], [false, false, true, 2]);
  d.semLeitura = false;
  t.igual("  a rede voltou: retomar responde que os dois valeram", await d.G.redeVoltou(), true);
  t.ok("  com os mesmos dois pedidos, uma vez cada", servidor().includes("Relíquias(Lâmina do Eclipse Medalhão de Vidro Solta)") && d.ver() === servidor());
  t.igual("  e não sobra nada: a rede voltar outra vez, ou o botão do aviso antigo, não manda nada", [d.G.redeVoltou(), d.incertos[0].retomar(), d.pedidos.filter((p) => p.pedido.itens[0] === ch("Solta")).length], [null, null, 3]);

  restaurar(PRONTO); d = abrir(); d.rede = ["caiu", "caiu"]; d.semLeitura = true;
  await d.G.mover([ch("Solta")], id["Relíquias/"]).confirmado;
  organizar({ tipo: "excluir_pasta", pastaId: id["Relíquias/"] }); d.semLeitura = false;
  t.igual("a rede voltou, mas a pasta de destino não existe mais: não valeu, e é dito", [await d.G.redeVoltou(), d.recusas[0].erro, d.ver() === servidor()], [false, "pasta_nao_encontrada", true]);

  restaurar(PRONTO); d = abrir(); d.rede = ["perdida", "caiu"]; d.semLeitura = true;
  await d.G.mover([ch("Solta")], id["Relíquias/"]).confirmado;
  const outraTela = abrir(); await outraTela.G.mover([ch("Solta")], id["Campanha do Eclipse/"]).confirmado;
  d.semLeitura = false; d.incertos[0].retomar(); await d.G.quieto();
  t.ok("o pedido que tinha chegado, repetido depois de a outra tela mover de novo: não desfaz a dela", servidor().includes("Campanha do Eclipse(Armas(Lâmina do Eclipse) Solta)") && d.ver() === servidor(), servidor());

  restaurar(PRONTO); d = abrir(); d.rede = [{ erro: "ocupado" }];
  t.igual("recusado antes de começar: nada mudou, e é dito", [await d.G.mover([ch("Solta")], id["Relíquias/"]).confirmado, d.recusas[0].erro, d.ver() === FAROL], [false, "ocupado", true]);
}

t.grupo("Uma listagem atrasada");
{
  restaurar(PRONTO);
  const d = abrir(), velha = d.pedirLista();
  await d.G.mover([ch("Campanha do Farol/")], id["Relíquias/"]).confirmado;
  const certa = d.ver();
  velha();
  t.ok("a que saiu antes do movimento não restaura a árvore antiga", d.ver() === certa && certa === servidor());
  const b = abrir(); await b.G.mover([ch("Solta")], id["Relíquias/"]).confirmado;
  d.pedirLista()();
  t.ok("a mais nova, sim, vale", d.ver() === servidor() && d.ver().includes("Medalhão de Vidro Solta)"));
  /* Um gesto na fila continua na tela enquanto a lista troca por baixo. */
  const p = d.G.mover([ch("Lâmina do Eclipse")], "");
  d.pedirLista()();
  t.ok("e um gesto ainda sem resposta continua na tela por cima dela", d.ver().includes(" Lâmina do Eclipse ") && await p.confirmado && d.ver() === servidor());
}

t.grupo("Excluir com o conteúdo");
{
  restaurar(PRONTO);
  let d = abrir();
  const itens = [ch("Campanha do Farol/")], p = (await d.G.previa(itens)).dados;
  t.igual("a prévia: três pastas, três criações, um favorito (exemplo D)", [p.pastas.length, p.criacoes.length, p.favoritos.length], [3, 3, 1]);
  const r = await d.G.excluir(itens, p);
  t.ok("excluído: some da tela e do servidor", r.ok && d.ver() === "Campanha do Eclipse(Armas(Lâmina do Eclipse)) Relíquias(Medalhão de Vidro) Pública da Ana Solta" && servidor() === d.ver());
  t.ok("  o original favoritado continua com quem o fez", B({ acao: "ler_homebrew", homebrewId: id["Ecos do Abismo"] }).ok);

  /* Exemplo I: a conferência ficou velha. */
  restaurar(PRONTO); d = abrir();
  const q = (await d.G.previa(itens)).dados, b = abrir();
  await b.G.mover([ch("Solta")], id["Campanha do Farol/Armas/"]).confirmado;
  const s = await d.G.excluir(itens, q);
  t.igual("outra tela pôs mais uma lá dentro: recusa, com a prévia nova", [s.ok, s.erro, s.dados.previa.criacoes.length], [false, "previa_mudou", 4]);
  t.ok("  nada saiu", servidor().includes("Solta") && d.ver() === servidor());
  t.ok("  confirmar a nova exclui as quatro", (await d.G.excluir(itens, s.dados.previa)).ok && !servidor().includes("Solta") && d.registros.length === 3);

  restaurar(PRONTO); d = abrir();
  const u = (await d.G.previa(itens)).dados;
  d.rede = ["perdida"];
  t.ok("a resposta da exclusão se perdeu: repete com o mesmo id, e não leva mais nada", (await d.G.excluir(itens, u)).ok && d.pedidos[0].operacaoId === d.pedidos[1].operacaoId && servidor() === d.ver());
  restaurar(PRONTO); d = abrir();
  const v = (await d.G.previa(itens)).dados; d.rede = ["caiu", "caiu"]; d.semLeitura = true;
  const w = await d.G.excluir(itens, v);
  t.ok("ninguém respondeu: não se diz que excluiu", !w.ok && w.incerta && d.ver() === FAROL);
  d.semLeitura = false;
  t.ok("  tentar de novo leva a MESMA operação", (await d.G.excluir(itens, v, w.operacao)).ok && d.pedidos.at(-1).operacaoId === w.operacao);
}

t.grupo("Decidido numa janela que ficou aberta");
{
  /* A lista já se atualizou por trás da janela: vale o que a janela dizia. */
  restaurar(PRONTO); let d = abrir(), outra = abrir(); const rel = id["Relíquias/"], farol = id["Campanha do Farol/"];
  let marca = d.G.vista();
  for (const n of ["Achados", "Relíquias"]) await outra.G.renomearPasta(rel, n).confirmado;
  await d.ler();
  t.igual("a pasta foi e voltou ao mesmo nome: renomear pergunta", [await d.G.renomearPasta(rel, "Tesouros", { visto: "Relíquias", marca }).confirmado, d.recusas[0].erro, d.recusas[0].dados.nome, d.ver() === servidor()], [false, "nome_mudou", "Relíquias", true]);
  t.igual("  decidido sobre a de agora, vale", [await d.G.renomearPasta(rel, "Tesouros").confirmado, servidor().includes("Tesouros(")], [true, true]);
  restaurar(PRONTO); d = abrir(); outra = abrir(); marca = d.G.vista();
  await outra.G.mover([ch("Solta")], rel).confirmado; await d.ler();
  t.igual("a criação foi para outro lugar: mover pergunta", [await d.G.mover([ch("Solta")], farol, null, { marca }).confirmado, d.recusas[0].erro, d.recusas[0].itens], [false, "organizacao_mudou", [ch("Solta")]]);
  restaurar(PRONTO); d = abrir(); outra = abrir(); marca = d.G.vista();
  await outra.G.renomearPasta(farol, "Farol Velho").confirmado; await d.ler();
  t.igual("excluir só a pasta, com o nome de antes na pergunta: ela fica", [await d.G.excluirPasta(farol, null, { visto: "Campanha do Farol", marca }).confirmado, d.recusas[0].erro, servidor().includes("Farol Velho(")], [false, "nome_mudou", true]);
  restaurar(PRONTO); d = abrir(); outra = abrir(); const ecos = id["Ecos do Abismo"], desde = d.G.desdeDe([ecos]);
  await outra.G.desfavoritar([ecos]).confirmado; await new Promise((r) => setTimeout(r, 3)); await outra.G.favoritar([ecos], "").confirmado; await d.ler();
  t.igual("o favorito saiu e voltou: desfavoritar pergunta, e a referência nova fica", [await d.G.desfavoritar([ecos], { desde }).confirmado, d.recusas[0].erro, d.G.favorito(ecos) !== null], [false, "organizacao_mudou", true]);
}
{
  /* Cenário H, na tela e no servidor, sem nenhuma posição antes. */
  restaurar(PRONTO); const d = abrir();
  const p = d.G.excluirPasta(id["Campanha do Farol/"]), na_hora = d.ver();
  t.igual("excluir só a pasta: os filhos ficam no lugar dela na hora, e o servidor grava o mesmo", [await p.confirmado, na_hora, d.ver(), servidor()], [true, na_hora, na_hora, na_hora]);
  t.ok("  na ordem que tinham", na_hora === "Campanha do Eclipse(Armas(Lâmina do Eclipse)) Armas(Espingarda Antiga Revólver da Vigília) Rituais(*Ecos do Abismo Luz do Farol) Relíquias(Medalhão de Vidro) Pública da Ana Solta", na_hora);
}

t.grupo("O que mudou entre duas conferências, em frases");
{
  const RAIZ = "Minha biblioteca", rel = id["Relíquias/"], farol = id["Campanha do Farol/"], editar = (F, n, muda) => { const r = F({ acao: "ler_homebrew", homebrewId: id[n] }).dados; return F({ acao: "salvar_homebrew", operacaoId: op(), dados: Object.assign({}, r, muda) }); };
  const conferir = (itens) => A({ acao: "previa_excluir_homebrew", itens: itens.map(ch) }).dados;
  const frases = (itens, muda) => { restaurar(PRONTO); const antes = conferir(itens); muda(); return O.oQueMudou(antes, conferir(itens), RAIZ); };
  const vis = (n, v, F) => (F || A)({ acao: "visibilidade_homebrew", homebrewId: id[n], visibilidade: v });
  const FAROL_ = ["Campanha do Farol/"];
  for (const [nome, itens, muda, esperado] of [
    ["nada", FAROL_, () => vis("Solta", "publico"), []],
    ["mudou de pasta", ["Solta"], () => organizar(mover("Solta", "Relíquias/")), ["“Solta” agora está em “Minha biblioteca › Relíquias”."]],
    ["a pasta inteira mudou de lugar", FAROL_, () => organizar(mover("Campanha do Farol/", "Relíquias/")), ["“Campanha do Farol” agora está em “Minha biblioteca › Relíquias”."]],
    ["a pasta de cima mudou de nome", ["Medalhão de Vidro"], () => organizar({ tipo: "renomear_pasta", pastaId: rel, nome: "Achados" }), ["A pasta “Relíquias” agora se chama “Achados”."]],
    ["mudou de subpasta", FAROL_, () => organizar(mover("Luz do Farol", "Campanha do Farol/Armas/")), ["“Luz do Farol” agora está em “Armas”."]],
    ["entrou e saiu", FAROL_, () => { organizar(mover("Solta", "Campanha do Farol/Armas/")); organizar(mover("Luz do Farol", "")); }, ["“Solta” entrou em “Armas”.", "“Luz do Farol” não está mais no que sai."]],
    ["renomeada e editada", FAROL_, () => { editar(A, "Luz do Farol", { nome: "Farol Aceso" }); editar(A, "Espingarda Antiga", { descricao: "Outra." }); }, ["“Luz do Farol” agora se chama “Farol Aceso”.", "“Espingarda Antiga” foi editada."]],
    ["ficou pública e ficou privada", ["Solta", "Pública da Ana"], () => { vis("Solta", "publico"); vis("Pública da Ana", "privado"); }, ["“Solta” agora está pública.", "“Pública da Ana” agora está privada."]],
    ["o favorito saiu do ar", FAROL_, () => vis("Ecos do Abismo", "privado", B), []],
    ["o favorito saiu do que sai, já fora do ar", FAROL_, () => { vis("Ecos do Abismo", "privado", B); organizar({ tipo: "desfavoritar", itens: [ch("*Ecos do Abismo")] }); }, ["Um favorito não está mais no que sai."]],
    ["muitas de uma vez: uma frase só", FAROL_, () => { for (let i = 1; i <= 5; i++) { criar(A, "Nova " + i); organizar(mover("Nova " + i, "Campanha do Farol/")); } }, (l) => l.length === 1 && /^“Nova \d”, “Nova \d”, “Nova \d” e mais 2 entraram no que sai\.$/.test(l[0])],
  ]) { const l = frases(itens, muda); if (typeof esperado === "function") t.ok(nome, esperado(l), JSON.stringify(l)); else t.igual(nome, l, esperado); }
  t.igual("um nome com aspas ou marcação vai como texto", O.oQueMudou({ escolhidos: [], itens: {} }, { escolhidos: [], itens: { "c:x": { nome: "<b>“Oi”</b>", pasta: "" } } }, RAIZ), ["“<b>“Oi”</b>” entrou no que sai."]);
}

t.grupo("Favoritos");
{
  restaurar(PRONTO);
  let a = abrir(), b = abrir();
  const novo = criar(B, "Âmbar Público", { visibilidade: "publico" });
  t.ok("nas duas telas ao mesmo tempo: uma referência", await a.G.favoritar([novo], "").confirmado && await b.G.favoritar([novo], id["Relíquias/"]).confirmado && linhasDe("HOMEBREW_FAVORITOS").filter((f) => f.homebrewId === novo).length === 1);
  t.igual("  e fica onde a primeira a pôs", b.G.lugarDe("f:" + novo), "");
  await a.G.mover(["f:" + novo], id["Campanha do Farol/Armas/"]).confirmado;
  t.ok("numa subpasta continua sendo um favorito", a.G.favorito(novo) && a.G.lugarDe("f:" + novo) === id["Campanha do Farol/Armas/"] && a.G.favoritos().length === 2);
  await a.G.mover(["f:" + novo], "").confirmado;
  t.ok("retirar da pasta não desfavorita", a.G.favorito(novo) && servidor().includes("*Âmbar Público"));
  b = abrir();
  await a.G.desfavoritar([novo]).confirmado; await a.G.favoritar([novo], "").confirmado;
  await b.G.desfavoritar([novo]).confirmado;
  t.igual("saiu e voltou em outra tela: o pedido antigo de tirar pergunta", [b.recusas[0].erro, linhasDe("HOMEBREW_FAVORITOS").filter((f) => f.homebrewId === novo).length], ["organizacao_mudou", 1]);
  await b.G.desfavoritar([novo]).confirmado;
  t.ok("  sabendo disso, tira", !servidor().includes("Âmbar"));
  B({ acao: "visibilidade_homebrew", homebrewId: id["Ecos do Abismo"], visibilidade: "privado" });
  a = abrir();
  t.ok("tornado privado: a referência fica no lugar, sem nome", a.G.montagem().ordem[id["Campanha do Farol/Rituais/"]].includes(ch("*Ecos do Abismo")) && !a.favoritos.length);
  a.G.favoritar([novo, id["Segredo do Beto"]], ""); await a.G.quieto();
  t.ok("favoritar o que não está público: não entra, e é dito", a.sobras.includes("f:" + id["Segredo do Beto"]) && !a.G.favorito(id["Segredo do Beto"]) && a.G.favorito(novo));
}

/* =====================================================================
   AS CONSULTAS
   ===================================================================== */

t.grupo("O que aparece em cada consulta");
restaurar(PRONTO);
{
  criarPasta("Relíquias/Armas"); criar(A, "Zagaia", { sistema: "tormenta20", modelo: { versao: 1, sistema: "tormenta20", grupo: "item", subtipo: "arma", def: {} } });
  organizar(mover("Zagaia", "Relíquias/Armas/"));
  const d = abrir(), m = d.G.montagem(), todos = Object.fromEntries(d.registros.map((r) => ["c:" + r.id, r]).concat(d.favoritos.map((r) => ["f:" + r.id, r])));
  const f = {
    montagem: m, favoritos: d.G.favoritos, registro: (k) => todos[k] || null, nomeDaPasta: (k) => m.info[k].nome, casaBusca: (r, b) => U.chaveDeBusca(r.nome + " " + (r.descricao || "")).includes(b),
    casaTipo: (r, x) => r.tipo === x, sistemaDe: (r) => (r.modelo && r.modelo.sistema) || r.sistema || "universal", nomeDoSistema: (s) => s, rotulo: (r) => r.tipo, chaveDeBusca: U.chaveDeBusca, desde: (k) => d.G.favorito(k).desde,
  };
  const ver = (q) => { const r = O.consultar(Object.assign({ area: "meus", dir: "" }, q, q.busca ? { busca: U.chaveDeBusca(q.busca) } : {}), f); return Object.assign(r, { nomes: r.chaves.map((k) => AR.ehPasta(k) ? m.info[k.slice(2)].nome + "/" : (AR.ehFavorito(k) ? "*" : "") + (nomes[k.slice(2)] || "?")) }); };
  t.igual("a raiz: só os filhos diretos", ver({}).nomes, ["Campanha do Eclipse/", "Campanha do Farol/", "Relíquias/", "Pública da Ana", "Solta"]);
  t.igual("uma pasta: idem", ver({ dir: id["Campanha do Farol/"] }).nomes, ["Armas/", "Rituais/"]);
  t.igual("todas: as próprias, de qualquer pasta, sem pastas e sem favoritos", [ver({ dir: "todas" }).nomes.length, ver({ dir: "todas" }).pastas], [8, 0]);
  t.igual("sem pasta: o que está solto", ver({ dir: "soltas" }).nomes, ["Pública da Ana", "Solta"]);
  t.igual("Favoritos: as referências, estejam onde estiverem", ver({ area: "favoritos" }).nomes, ["*Ecos do Abismo"]);
  t.igual("buscar dentro de uma pasta alcança as subpastas", ver({ dir: id["Campanha do Farol/"], busca: "farol" }).nomes, ["Luz do Farol"]);
  t.igual("  uma pasta também se acha pelo nome", ver({ busca: "armas" }).nomes, ["Armas/", "Armas/", "Armas/"]);
  t.igual("  só nesta pasta", [ver({ dir: id["Campanha do Farol/"], busca: "farol", alcance: "aqui" }).vazio, ver({ dir: id["Campanha do Farol/"], busca: "farol", alcance: "aqui" }).fora], ["filtros", 1]);
  t.igual("  na biblioteca inteira", ver({ dir: id["Relíquias/"], busca: "luz", alcance: "tudo" }).nomes, ["Luz do Farol"]);
  t.igual("  e diz quantos há fora do alcance", [ver({ dir: id["Relíquias/"], busca: "luz" }).vazio, ver({ dir: id["Relíquias/"], busca: "luz" }).fora], ["filtros", 1]);
  t.igual("filtro de sistema, da pasta para dentro", ver({ dir: id["Relíquias/"], sistema: "tormenta20" }).nomes, ["Zagaia"]);
  t.igual("filtro de natureza", ver({ natureza: "favoritas" }).nomes, ["*Ecos do Abismo"]);
  t.ok("com filtro de criação, pastas não entram no resultado", !ver({ busca: "armas", sistema: "ordem" }).pastas);
  t.igual("só a ordem personalizada de um diretório deixa mudar a posição", [ver({}).reordena, ver({ ordem: "nome" }).reordena, ver({ busca: "a" }).reordena, ver({ dir: "todas" }).reordena, ver({ area: "favoritos" }).reordena], [true, false, false, false, false]);
  t.igual("por tipo e por sistema: pastas primeiro, depois os conteúdos", [ver({ ordem: "tipo" }).nomes[0], ver({ dir: "todas", ordem: "sistema" }).nomes.at(-1)], ["Campanha do Eclipse/", "Zagaia"]);
  const antes = JSON.stringify(m.ordem); ["nome", "tipo", "sistema", "atualizacao"].forEach((o) => ver({ ordem: o }));
  t.ok("ordenar a vista não muda a ordem guardada", JSON.stringify(d.G.montagem().ordem) === antes);
  const vazia = criarPasta("Vazia"); const e = abrir(); const g = Object.assign({}, f, { montagem: e.G.montagem() });
  t.igual("pasta vazia", O.consultar({ area: "meus", dir: vazia }, g).vazio, "pasta");
  const zero = O.criar({ criacoes: () => [], nomeDoFavorito: () => "", api: {}, esperar: () => Promise.resolve(), avisar() {}, mudou() {} });
  zero.receber({ completa: true, disponivel: true, marca: 0, pastas: [], vinculos: {}, favoritos: [] }, 0);
  const z = Object.assign({}, f, { montagem: zero.montagem(), favoritos: zero.favoritos });
  t.igual("biblioteca vazia, sem favoritos", [O.consultar({ area: "meus", dir: "" }, z).vazio, O.consultar({ area: "meus", dir: "todas" }, z).vazio, O.consultar({ area: "favoritos" }, z).vazio], ["biblioteca", "biblioteca", "favoritos"]);
  const pub = O.consultarPublicas({ busca: "", ordem: "nome" }, f, d.registros.filter((r) => r.visibilidade === "publico"), d.favoritos);
  t.igual("Públicas: as minhas e as de outros, separadas", [pub.minhas.length, pub.outras.map((k) => k.slice(0, 2))], [1, ["f:"]]);

  /* A repetição: o favorito cujo original não está acessível. */
  delete todos[ch("*Ecos do Abismo")];
  t.igual("favorito indisponível: aparece no lugar dele e some das buscas", [ver({ area: "favoritos" }).nomes.length, ver({ area: "favoritos", busca: "ecos" }).vazio, ver({ natureza: "favoritas" }).nomes.length], [1, "filtros", 1]);
}

t.grupo("As contagens não mudam com o filtro (30 criações)");
{
  restaurar(PRONTO);
  const E = [], PASTAS = [["hb-1", "Campanha principal"], ["hb-2", "Experimentos"], ["hb-3", "Vazia"], ["hb-4", "Fundo"]], vinculos = {};
  const por = (n, sistema, pasta) => { for (let i = 0; i < n; i++) { const c = "c" + E.length; E.push({ id: c, sistema, nome: (i % 2 ? "Espada " : "Origem ") + c, tipo: i % 2 ? "item" : "origem", visibilidade: "privado" }); if (pasta) vinculos[c] = [pasta]; } };
  por(4, "ordem", "hb-1"); por(3, "ordem", "hb-4"); por(3, "tormenta20", "hb-1"); por(2, "hda", "hb-1");
  por(5, "ordem", "hb-2"); por(2, "tormenta20", "hb-2"); por(1, "hda", "hb-2");
  por(6, "ordem"); por(2, "tormenta20"); por(2, "hda");
  const G = O.criar({ criacoes: () => E, nomeDoFavorito: () => "", api: {}, esperar: () => Promise.resolve(), avisar() {}, mudou() {} });
  G.receber({ completa: true, disponivel: true, marca: 1, pastas: PASTAS.map(([i, nome]) => ({ id: i, nome, paiId: i === "hb-4" ? "hb-1" : "", posicao: null, criadoEm: "" })), vinculos, favoritos: [] }, 0);
  const porId = Object.fromEntries(E.map((r) => [r.id, r]));
  const f = { montagem: G.montagem(), favoritos: G.favoritos, registro: (k) => porId[k.slice(2)] || null, nomeDaPasta: (k) => G.pasta(k).nome, casaBusca: (r, b) => U.chaveDeBusca(r.nome).includes(b), casaTipo: (r, x) => r.tipo === x, sistemaDe: (r) => r.sistema, nomeDoSistema: (x) => x, rotulo: (r) => r.tipo, chaveDeBusca: U.chaveDeBusca };
  const v = (q) => O.consultar(Object.assign({ area: "meus", dir: "" }, q), f), info = f.montagem.info;
  t.igual("30 ao todo: 12 na Campanha (3 numa subpasta), 8, 0 e 10 soltas", [v({ dir: "todas" }).total, info["hb-1"].todos, info["hb-4"].todos, info["hb-2"].todos, info["hb-3"].todos, v({ dir: "soltas" }).total], [30, 12, 3, 8, 0, 10]);
  t.igual("Ordem em todas: 18; na Campanha, 7, contando a subpasta", [v({ dir: "todas", sistema: "ordem" }).conteudos, v({ dir: "hb-1", sistema: "ordem" }).conteudos, v({ dir: "hb-1", sistema: "ordem", alcance: "aqui" }).conteudos], [18, 7, 4]);
  const q = v({ dir: "hb-1", sistema: "ordem", tipo: "origem", busca: "origem" });
  t.igual("pasta, sistema, tipo e busca se somam", [q.conteudos, q.chaves.every((k) => { const r = porId[k.slice(2)]; return r.tipo === "origem" && r.sistema === "ordem" && /hb-1|hb-4/.test(vinculos[r.id][0]); })], [4, true]);
  t.igual("vazios distintos: pasta, filtro sem resultado e pasta vazia com filtro", [v({ dir: "hb-3" }).vazio, v({ dir: "hb-1", busca: "zzz" }).vazio, v({ dir: "hb-3", tipo: "item" }).vazio, v({ dir: "hb-3", tipo: "item" }).fora], ["pasta", "filtros", "filtros", 13]);
}

t.grupo("A seleção");
{
  const s = O.selecao(), v = ["p:a", "c:b", "c:c", "f:d", "c:e"];
  s.alternar("c:b"); s.ate("f:d", v);
  t.igual("de um até outro", s.lista(v), ["c:b", "c:c", "f:d"]);
  s.alternar("c:c"); s.ate("c:e", v, true);
  t.igual("somar um intervalo", s.lista(v), ["c:b", "c:c", "f:d", "c:e"]);
  t.igual("quantos de cada", s.tipos(), { pastas: 0, criacoes: 3, favoritos: 1 });
  t.igual("mudou o que se vê: só continua marcado o que está à vista", [s.restringir(["c:e", "p:a"]), s.lista()], [3, ["c:e"]]);
  s.todos(["p:a", "c:b"]);
  t.igual("selecionar todos pega só o que foi passado, na ordem da tela", s.lista(v), ["p:a", "c:b", "c:e"]);
  s.limpar();
  t.igual("limpar", s.n(), 0);
}

t.grupo("Com o servidor de antes (ou sem as colunas novas)");
{
  restaurar(PRONTO);
  ["Campanha do Farol/Armas/", "Campanha do Farol/Rituais/", "Campanha do Eclipse/Armas/"].forEach((p) => organizar({ tipo: "excluir_pasta", pastaId: id[p] }));
  const l = A({ acao: "listar_homebrew", escopo: "meus", comOrganizacao: true }), d = abrir(A, { fechada: true });
  d.registros = l.dados; d.G.receber(Object.assign({ completa: false }, l.organizacao), 0);
  d.ler = async () => { const x = A({ acao: "listar_homebrew", escopo: "meus", comOrganizacao: true }); d.registros = x.dados; d.G.receber(Object.assign({ completa: false }, x.organizacao), 0); return true; };
  t.ok("abre com as pastas, na raiz", !d.G.completa() && d.G.disponivel() && d.ver().startsWith("Campanha do Eclipse(Lâmina do Eclipse)"));
  const p = d.G.mover([ch("Solta")], id["Relíquias/"]);
  t.ok("mover uma de cada vez: só aparece quando confirma", p.ok && !d.ver().includes("Vidro Solta)") && await p.confirmado && d.ver().includes("Relíquias(Medalhão de Vidro Solta)"));
  t.igual("um conjunto ou uma pasta: diz que falta atualizar", [d.G.mover([ch("Solta"), ch("Luz do Farol")], "").erro, d.G.mover([ch("Relíquias/")], id["Campanha do Farol/"]).erro], ["instalacao_incompleta", "instalacao_incompleta"]);
  await d.G.criarPasta("Pela tela nova", "").confirmado;
  const nova = d.G.estado().pastas.find((x) => x.nome === "Pela tela nova");
  t.ok("criar, renomear e excluir pasta", nova && await d.G.renomearPasta(nova.id, "Outro nome").confirmado && d.G.pasta(nova.id).nome === "Outro nome" && await d.G.excluirPasta(nova.id).confirmado && !d.G.pasta(nova.id));
  /* A instalação incompleta de verdade: aqui o servidor é o de agora, e só a tela está no modo simples. */
  const rel = id["Relíquias/"], desde = d.G.pasta(rel).atualizadoEm;
  for (const n of ["Achados", "Relíquias"]) { await new Promise((r) => setTimeout(r, 3)); organizar({ tipo: "renomear_pasta", pastaId: rel, nome: n }, { viu: { marca: A({ acao: "biblioteca_homebrew" }).dados.organizacao.marca, minhas: [] } }); }
  await d.ler(); d.recusas.length = 0;
  t.igual("  renomeada em outra tela com a janela aberta: pergunta, e nada muda", [await d.G.renomearPasta(rel, "Tesouros", { visto: "Relíquias", desde }).confirmado, d.recusas[0].erro, d.G.pasta(rel).nome], [false, "nome_mudou", "Relíquias"]);
  t.igual("  nem é excluída", [await d.G.excluirPasta(rel, null, { visto: "Relíquias", desde }).confirmado, d.recusas[1].erro, !!d.G.pasta(rel)], [false, "nome_mudou", true]);
  t.ok("  decidido sobre a de agora, vale", await d.G.renomearPasta(rel, "Tesouros").confirmado && d.G.pasta(rel).nome === "Tesouros");
}

t.ok("a tela foi avisada a cada mudança", mudancas > 60);
t.fim();
