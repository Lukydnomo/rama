/* =====================================================================
   R.A.M.A. — testes: os lugares da ficha que guardam na biblioteca
   ---------------------------------------------------------------------
   Usado por executar-biblioteca-repeticoes.js e executar-biblioteca-avisos.js
   com as páginas de testes/biblioteca-cliente.js. Dados sintéticos.
   ===================================================================== */

import { daTela } from "./biblioteca-cliente.js";

const copia = (x) => JSON.parse(JSON.stringify(x));

/* Os quatro lugares da ficha que guardam na biblioteca, como estão nos
   arquivos. Cada um: monta a ficha com uma cópia que saiu de `x` (ou de
   nenhuma), e o que há para clicar. `muda(valor)` edita a cópia da ficha. */
export const escopoDe = (p) => ({ global: p.G, F: p.F, H: p.H, U: p.G.RAMAUtil, UI: p.G.RAMAUI });
export const FLUXOS = {
  "item do inventário": {
    campo: "dano", valores: ["1d6", "1d10", "2d8"], nova: (p, v) => { const i = p.F.criarItem("arma", { nome: "Lança do Farol", dano: v }); delete i.id; return i; },
    async abrir(p, x, v) {
      const i = p.F.criarItem("arma", { nome: "Lança do Farol", dano: v }), ctx = { personagemId: "p1", ficha: { inventario: { itens: [i] } }, alterou() {} }, f = await daTela("paginas/ficha-inventario", ["paraHomebrew"], escopoDe(p));
      if (x) i.origemHomebrewId = x;
      return { clicar: () => f.paraHomebrew(ctx, i), muda: (y) => { i.dano = y; }, naFicha: () => [i.dano, i.origemHomebrewId] };
    },
  },
  "habilidade": {
    campo: "texto", valores: ["Da ficha.", "Do editor.", "Da ficha, revista."], nova: (p, v) => ({ tipo: "habilidade", nome: "Olho do Farol", texto: v }),
    async abrir(p, x, v) {
      const no = p.H.criarHabilidade({ nome: "Olho do Farol", texto: v }), ctx = { personagemId: "p1", ficha: { habilidades: { filhos: [no] } }, alterou() {} }, f = await daTela("paginas/ficha-habilidades", ["paraBiblioteca"], escopoDe(p));
      if (x) no.origemHabilidadeId = x;
      return { clicar: () => f.paraBiblioteca(ctx, no), muda: (y) => { no.texto = y; }, naFicha: () => [no.texto, no.origemHabilidadeId] };
    },
  },
  "habilidade de Ordem personalizada": {
    campo: "texto", valores: ["Da ficha.", "Do editor.", "Da ficha, revista."], nova: (p, v) => ({ tipo: "habilidade", nome: "Olho do Farol", texto: v }),
    async abrir(p, x, v) {
      const pz = { nome: "Olho do Farol", origem: "Sintética", texto: v, homebrewId: x || "" }, o = {}, ctx = { personagemId: "p1", ficha: { ordem: o }, alterou() {} };
      p.G.RAMASecaoHabilidades = await daTela("paginas/ficha-habilidades", ["paraBibliotecaPrivada"], escopoDe(p));
      const f = await daTela("ordem/telas/ficha-ordem", ["salvarPersonalizadaNaBiblioteca"], Object.assign(escopoDe(p), { PZ: () => ({ daAquisicao: () => pz, marcarHomebrew: (_o, _a, y) => { pz.homebrewId = y; } }) }));
      return { clicar: () => f.salvarPersonalizadaNaBiblioteca(ctx, o, { id: "aq1" }, pz), muda: (y) => { pz.texto = y; }, naFicha: () => [pz.texto, pz.homebrewId || undefined] };
    },
  },
  "modelo de progressão": {
    campo: "descricao", valores: ["Da ficha.", "Do editor.", "Da ficha, revista."], nova: (p, v) => ({ tipo: "progressao", nome: "Trilha do Farol", descricao: v, sistema: "universal", modelo: { sistema: "universal", grupo: "estrutural", subtipo: "progressao", def: { nome: "Trilha do Farol" } } }),
    async abrir(p, x, v) {
      const m = { id: "m1", nome: "Trilha do Farol", descricao: v, eixos: [] }; if (x) m.fonte = { homebrewId: x, rev: 1, nome: "Trilha do Farol" };
      const f = await daTela("paginas/ficha-progressao", ["registroDoModelo", "salvarNaBiblioteca"], Object.assign(escopoDe(p), { el: p.telas ? p.G.RAMAUtil.el : () => ({}), P: () => ({ religarModelo: (y) => ({ modelo: copia(y) }), modeloDe: () => m }), feito() {} }));
      const ctx = { personagemId: "p1", ficha: {} };
      return { clicar: () => { f.salvarNaBiblioteca(ctx); if (p.telas) return p.naJanela(x ? /^Atualizar/ : /^Salvar$/); const b = p.G.ultimaJanela.botoes; return b[x ? 1 : b.length - 1].aoClicar(() => {}); }, muda: (y) => { m.descricao = y; }, naFicha: () => [m.descricao, m.fonte ? m.fonte.homebrewId : undefined], versao: () => m.fonte.rev };
    },
  },
};

/* O ritual não guarda de onde veio: cada ida, depois de concluída a outra,
   cria mais um. */
export const RITUAL = {
  campo: "efeito", valores: ["Da ficha.", "Do editor.", "Da ficha, revista."],
  async abrir(p, _x, v) {
    const r = p.F.criarRitual({ nome: "Eco Salgado", efeito: v }), ctx = { personagemId: "p1", ficha: { rituais: { itens: [r] } } }, f = await daTela("paginas/ficha-rituais", ["enviarParaHomebrew"], escopoDe(p));
    return { clicar: () => f.enviarParaHomebrew(ctx, r), muda: (y) => { r.efeito = y; }, naFicha: () => [r.efeito, undefined] };
  },
};
