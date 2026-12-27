/* =====================================================================
   R.A.M.A. — testes: a página de uma campanha, sem navegador
   ---------------------------------------------------------------------
   js/paginas/campanha.js e as seções dela, de verdade, no DOM mínimo de
   dom-minimo.js e com o transporte de biblioteca-cliente.js: o que se clica
   é o botão da tela, e o que sai é o pedido que ela monta.

     const p = await abrirCampanha(A, campanhaId)
     p.aba("Configurações")             troca de aba
     p.botao(/Salvar campanha/)         o botão à vista na página
     await p.clicar(/Salvar campanha/)  clica nele
     p.campo("Nome")                    a entrada de um campo pelo rótulo
     p.marca("beto")                    a caixa de uma linha que diz isso
     await p.sincronizar()              a pergunta de sempre, na hora: o relógio
                                        da sincronização é o do teste
     p.enviados("salvar_campanha")      os pedidos que saíram, dessa ação (os de
                                        dentro de um lote também)
     p.foiPara                          para onde a página quis ir

   Tudo o que pagina() dá continua valendo: p.rede, p.naTela(), p.pedidos,
   p.naJanela(). Em abrirCampanha, { canal } liga a coordenação entre abas,
   { comSessao: true } abre como o site (a sessão, a campanha e a capa num
   lote só) e { relogio } põe a página, com a sincronização, no relógio de
   quem mede (testes/desempenho). Dados sintéticos.
   ===================================================================== */

import { pagina } from "./biblioteca-cliente.js";
import { clicar } from "./dom-minimo.js";

const DA_MESA = ["ordem/hexatombe", "ordem/hacking", "ordem/perigos", "ordem/viagens", "suplementos", "historico", "fila", "campanha-painel", "combate-turnos", "combate-fila", "sincronia"];
const TELAS = ["paginas/campanha-secoes", "paginas/campanha-personagens", "paginas/campanha-combate", "ordem/telas/campanha-hexatombe", "ordem/telas/campanha-hacking", "ordem/telas/campanha-perigos", "ordem/telas/campanha-viagens"];
const em = (pasta, nomes) => nomes.split(" ").map((n) => pasta + "/" + n);
/* As mesas dos sistemas: a aba, as ações e os arquivos de cada uma. As de Ordem
   são mecânicas opcionais da mesma campanha, e já vêm com a página. */
export const MESAS = {
  brutal: { aba: "Mesa da Diretora", operar: "brutal_operar", ler: "ler_brutal", modulos: em("brutal", "catalogo regras mesa homebrew-brutal"), telas: em("brutal/telas", "brutal-comum campanha-brutal"), daFicha: em("brutal/telas", "brutal-comum ficha-brutal"), jogo: "RAMABrutalThriller" },
  ordem2: { aba: "Mesa", operar: "ordem2_operar", ler: "ler_ordem2", modulos: em("ordem2", "catalogo gamma regras motor mesa ameacas procedimentos evolucao paranormal"), telas: em("ordem2/telas", "o2-comum o2-procedimentos o2-paranormal o2-evolucao campanha-o2"), daFicha: em("ordem2/telas", "o2-comum o2-paranormal"), jogo: "RAMAOrdem2Jogo",
    bloco: (G) => G.RAMAOrdem2.dePreset(G.RAMAOrdem2Catalogo.PRESETS[0].id) },
  vampiro: { aba: "Crônica", salvar: "salvar_vampiro", operar: "vampiro_operar", ler: "ler_vampiro", modulos: em("vampiro", "catalogo disciplinas-dados antagonistas-dados dados regras poderes cronica"), telas: em("vampiro/telas", "vampiro-comum campanha-vampiro") },
  goblins: { bloco: (G) => Object.assign(G.RAMAGoblins.fichaVazia(), { ocupacao: "gatuno" }), aba: "Covil", salvar: "salvar_goblins", operar: "goblins_operar", ler: "ler_goblins", modulos: em("goblins", "catalogo dados regras mesa"), telas: em("goblins/telas", "goblins-comum campanha-goblins") },
  tormenta20: { aba: "Mesa", salvar: "salvar_tormenta20", operar: "tormenta20_operar", ler: "ler_tormenta20", modulos: em("tormenta20", "dados expressao racas classes-a classes-b classes-c origens deuses poderes equipamento magias magias-1 magias-2 magias-3 magias-4 magias-5 ameacas ameacas-1 ameacas-2 ameacas-3 ameacas-4 ameacas-5 ameacas-6 ameacas-7 parceiros itens-magicos itens-magicos-2 mesa-dados regras mesa"), telas: em("tormenta20/telas", "t20-comum campanha-t20"),
    /* Os dados do livro usam o nome solto, sem window: aqui ele é a cópia do servidor, igual. */
    arruma: (p) => { Object.keys(globalThis).filter((k) => /^RAMATormenta20/.test(k)).forEach((k) => { p.G[k] = globalThis[k]; }); } },
  oblivio: { aba: "Mesa da Testemunha", salvar: "salvar_oblivio", operar: "oblivio_operar", ler: "ler_oblivio", modulos: em("oblivio", "catalogo ameacas-dados buraco-dados regras combate ameacas mesa buraco habilidades"), telas: em("oblivio/telas", "oblivio-corpo campanha-oblivio") },
  hda: { aba: "Mesa de Ooo", operar: "hda_operar", ler: "ler_hda", modulos: em("hda", "catalogo acoes proezas bestiario motor regras mesa homebrew-hda"), telas: em("hda/telas", "hda-comum hda-rolagem hda-painel campanha-hda"), daFicha: em("hda/telas", "hda-comum hda-rolagem hda-painel ficha-hda"), jogo: "RAMAHdAJogo" },
  hexatombe: { sistema: "ordem", aba: "Hexatombe", salvar: "salvar_hexatombe", ler: "ler_hexatombe" },
  hacking: { sistema: "ordem", aba: "Hacking", salvar: "salvar_hacking", ler: "ler_hacking" },
  perigos: { sistema: "ordem", aba: "Perigos", salvar: "salvar_perigos", ler: "ler_perigos" },
  viagens: { sistema: "ordem", aba: "Viagens", operar: "viagem_operar", ler: "ler_viagens" },
};
export const respira = (ms) => new Promise((r) => setTimeout(r, ms || 15));

async function montar(conta, mais, busca, opcoes) {
  const p = await pagina(conta, DA_MESA.concat(mais || []), { telas: true, relogio: opcoes && opcoes.relogio }), G = p.G, U = G.RAMAUtil, canal = opcoes && opcoes.canal;
  if (canal) { G.BroadcastChannel = canal; await p.carregar("coordenacao"); }
  G.location.search = busca;
  p.foiPara = "";
  Object.defineProperty(G.location, "href", { configurable: true, get: () => "http://localhost/campanha/" + busca, set: (v) => { p.foiPara = String(v); } });
  p.casca = G.document.body.appendChild(U.el("div", { id: busca ? "painel-campanha" : "painel-campanhas" }));
  G.RAMAApp = {
    iniciar: (_qual, fn, o) => {
      p.comecar = async () => {
        const r = opcoes && opcoes.comSessao ? await G.RAMAApi.lote([{ acao: "sessao" }].concat(o.pedidos())) : null;
        return fn(G.RAMAAuth.agente(), null, r ? r.slice(1) : null);
      };
    },
    titulo: (o) => U.el("div", {}, [U.el("h1", { texto: o.titulo || "" }), U.el("div", {}, o.acoes || [])]),
  };
  /* A sincronização de verdade, com o relógio parado (ou o de quem mede). */
  const S = G.RAMASincronia, criar = S.criar;
  S.criar = (o) => { p.sinc = criar(Object.assign({}, o, { chave: canal ? o.chave : "" }, opcoes && opcoes.relogio ? {} : { relogio: { definir: () => 0, limpar() {} } })); return p.sinc; };
  p.sincronizar = async () => { await p.sinc.perguntar(); await respira(); };

  const botoes = (que) => p.casca.querySelectorAll("button").filter((b) => que.test(b.textContent) || que.test(b.getAttribute("aria-label") || ""));
  p.botao = (que) => botoes(que).filter((b) => b.isConnected)[0] || null;
  p.clicar = async (que) => { const b = typeof que.test === "function" ? p.botao(que) : que; if (!b) throw new Error("sem o botão " + que); clicar(b); await respira(); return b; };
  p.aba = async (nome) => { const b = p.casca.querySelectorAll(".r-aba").find((x) => x.textContent === nome); if (!b) throw new Error("sem a aba " + nome); clicar(b); await respira(); };
  p.campo = (rotulo) => { const c = p.casca.querySelectorAll(".r-campo").find((x) => { const r = x.querySelector("label"); return r && r.textContent.trim() === rotulo; }); return c && c.querySelector("input, textarea, select"); };
  p.marca = (que) => { const l = p.casca.querySelectorAll("label").find((x) => x.textContent.indexOf(que) >= 0); return l && l.querySelector("input"); };
  p.marcar = async (que, por) => { const m = p.marca(que); if (!m) throw new Error("sem a caixa " + que); m.checked = por; m.dispatchEvent(new G.Event("change")); await respira(); };
  p.escolher = async (que) => { await p.clicar(que); };
  p.enviados = (acao) => p.rede.corpos.flatMap((c) => c.acao === "lote" && acao !== "lote" ? c.pedidos : c).filter((c) => c.acao === acao);
  p.texto = () => p.casca.textContent;
  p.botoes = () => p.naTela().flatMap((a) => a.botoes);
  return p;
}

export async function abrirCampanha(conta, campanhaId, opcoes) {
  const p = await montar(conta, (opcoes && opcoes.modulos) || [], "?id=" + campanhaId, opcoes);
  for (const c of TELAS.concat((opcoes && opcoes.telas) || [])) await p.carregar(c);
  await p.carregar("paginas/campanha");
  await p.comecar(); await respira();
  if (opcoes && opcoes.aba) await p.aba(opcoes.aba);
  return p;
}

/* A lista de campanhas. */
export async function abrirLista(conta) {
  const p = await montar(conta, [], "");
  await p.carregar("paginas/campanhas");
  await p.comecar(); await respira();
  return p;
}

/* Aciona um pedido antigo de um aviso, de todo jeito: o botão que já saiu da
   tela, a função que o aviso recebeu e as duas ao mesmo tempo. → as gravações
   que saíram. Se ele abrir uma pergunta, a pessoa confirma. */
export async function acionar(p, velho, acoes) {
  const n = () => p.rede.corpos.filter((c) => acoes.indexOf(c.acao) >= 0).length, antes = n();
  const sim = async () => { const j = p.G.document.body.querySelectorAll(".r-modal__rodape button"); if (j.length) { clicar(j[j.length - 1]); await respira(); } };
  velho.tocar(); await respira(); await sim();
  const um = velho.fazer(); await respira(); await sim(); await um; await respira();
  const dois = [velho.fazer(), velho.fazer()]; await respira(); await sim(); await sim(); await Promise.all(dois); await respira();
  return n() - antes;
}
