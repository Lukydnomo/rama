/* =====================================================================
   R.A.M.A. — ficha de Ordem · Arquivos Secretos 11
   ---------------------------------------------------------------------
   O que o AS11 põe na ficha, sem tela própria:

     acoesNoTeste   no resultado de um teste de Luta ou Pontaria: o +1d6
                    de Troca Tiro e Dá Porrada (Bruna e Rômulo, p. 92 e
                    97) por 1 PE
     ajudaComoDa    o Ajuda Como Dá da Nicole (p. 96), no cartão do aliado
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;

  function A3() { return global.RAMAOrdemArquivo3 || null; }
  function D() { return global.RAMADados; }

  function R() { return global.RAMAOrdemRegras; }
  function CD() { return global.RAMAOrdemCondicoes || null; }
  function permitido(ctx) { return !ctx.podeEditar || ctx.podeEditar(); }
  /* Gasta PE (ou PD) pelo caminho das ações de recurso (os temporários
     são gastos antes). */
  function gastar(ctx, quanto) {
    var o = ctx.ficha.ordem;
    var c = R().calcular(o, ctx.ficha.inventario);
    var qual = c.determinacao ? "pd" : "pe";
    var maximo = qual === "pe" ? c.pe.total : (c.pd ? c.pd.total : 0);
    var r = CD() ? CD().aplicarAcao(qual, "gastar", { cond: o.condicoes, temporarios: o.temporarios, atual: c.atual[qual], maximo: maximo, valor: quanto, pd: c.determinacao }) : null;
    if (!r || !r.ok) { UI.avisoAtencao((r && r.motivo) || "Sem " + qual.toUpperCase() + " suficientes."); return null; }
    if (!o.recursos) o.recursos = { pv: null, pe: null, san: null, pd: null };
    var antes = c.atual[qual];
    o.recursos[qual] = r.valor;
    return { texto: "Gastou " + quanto + " " + qual.toUpperCase() + " (" + antes + " → " + r.valor + ")." + (r.absorvido ? " " + r.absorvido + " temporário(s) primeiro." : "") };
  }
  /* ---------------------------------------------------------------
     NO RESULTADO DO TESTE
     --------------------------------------------------------------- */

  function aliadosAcompanhando(o, flag) {
    var a = o && o.arquivo3;
    if (!a || !Array.isArray(a.aliados) || !A3()) return [];
    return a.aliados.filter(function (r) { var d = A3().EFEITOS_DE_ALIADO[r.catalogoId]; return r.ativo && d && d[flag]; });
  }

  function acoesNoTeste(ctx, o, p, r) {
    var saida = [];
    if (!permitido(ctx)) return saida;
    var ultimo = r;
    function somar(valor, rot, notas) {
      ultimo = Object.assign({}, ultimo, { total: ultimo.total + valor, parcelas: (ultimo.parcelas || []).concat([{ rotulo: rot, valor: valor }]) });
      global.RAMARolagens.mostrar(ultimo, { nome: (p && p.nome ? p.nome : "Teste") + " · " + rot, notas: notas || [] });
    }

    /* Troca Tiro e Dá Porrada (Bruna e Rômulo): 1 PE por +1d6 em Luta ou
       Pontaria. */
    if (p && (p.chave === "luta" || p.chave === "pontaria") && aliadosAcompanhando(o, "trocaTiro").length) {
      var feito = false;
      saida.push({ rotulo: "Troca Tiro e Dá Porrada: +1d6 (1 PE)", aoClicar: function (cartao, botao) {
        if (feito) return;
        var g = gastar(ctx, 1);
        if (!g) return;
        feito = true;
        if (botao) botao.disabled = true;
        ctx.alterou();
        var d = D().dano({ nome: "", dano: "1d6", danoExtra: "", critico: false });
        var v = d && d.ok ? d.total : 0;
        somar(v, "Troca Tiro e Dá Porrada (1d6 = " + v + ")", [g.texto]);
      } });
    }
    return saida;
  }

  /* Ajuda Como Dá (Nicole, p. 96): 1 PE para ela fazer algo simples; o
     mestre decide se ela consegue. */
  function ajudaComoDa(ctx, nome) {
    if (!permitido(ctx)) return;
    UI.pedirTexto({ titulo: "Ajuda Como Dá", rotulo: "O que " + (nome || "Nicole") + " faz por você (algo simples)?", valor: "", limite: 160 }).then(function (t) {
      if (!t) return;
      var g = gastar(ctx, 1);
      if (!g) return;
      ctx.alterou(); ctx.redesenhar();
      UI.aviso("Ajuda Como Dá: “" + t + "”. " + g.texto + " Ela é civil: o mestre decide se consegue fazer isso correndo risco de vida (Arquivos Secretos 11, p. 96).", { duracao: 9000 });
    });
  }

  global.RAMAFichaArquivo11 = { ajudaComoDa: ajudaComoDa, acoesNoTeste: acoesNoTeste };
})(window);
