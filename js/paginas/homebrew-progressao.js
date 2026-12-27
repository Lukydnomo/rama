/* =====================================================================
   R.A.M.A. — Homebrew · Modelo de progressão (Universal)
   ---------------------------------------------------------------------
   O modelo reutilizável da progressão personalizada (js/progressao.js),
   como tipo estrutural da Universal. O editor é o mesmo da ficha
   (js/paginas/progressao-editor.js); os alvos vêm de uma ficha Universal
   padrão e vão com o nome — ao aplicar numa ficha, a prévia mostra a
   qual campo cada um foi ligado. Salvar aqui não muda personagem
   nenhum: cada ficha procura a atualização e decide aplicar.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;

  function fichaDeReferencia() {
    var F = global.RAMAFicha;
    return F.normalizarFicha(F.criarFicha({ nome: "Referência", tipoFicha: "universal" }));
  }

  function editor(opcoes) {
    var o = opcoes || {};
    var reg = o.registro || null;
    /* Esta gravação: a mesma a cada tentativa (js/api.js). */
    var gravacao = global.RAMAApi.gravacaoDe(o.aoSalvar, reg);
    var P = global.RAMAProgressao;
    var modelo = reg && reg.modelo && reg.modelo.def ? P.normalizarModelo(reg.modelo.def) : P.modeloVazio("Modelo de progressão");
    if (!reg && !modelo.eixos.length) modelo.eixos.push({ id: U.uuid(), nome: "Patamar", sigla: "PAT", inicial: 1, passo: 1, maximo: null, avanco: { manual: true, contadorId: "", limiarInicial: 0, limiarPasso: 0 }, etapas: [], repeticoes: [] });
    var ficha = fichaDeReferencia();
    /* A ficha de referência nasce a cada abertura (ids novos): os alvos
       voltam a ela pelo nome guardado (Energia, FOR…), como numa ficha. */
    if (reg) modelo = P.religarModelo(modelo, ficha).modelo;
    /* A imagem opcional da criação (v9.14), como nas classes e origens. */
    var imagem = global.RAMAHomebrewImagem ? global.RAMAHomebrewImagem.campo({ registro: reg && reg.id ? reg : null, sistema: "universal", grupo: "estrutural", subtipo: "progressao" }) : null;
    return global.RAMAProgressaoEditor.abrir({
      modelo: modelo, ficha: ficha, novo: !reg, topo: imagem ? imagem.el : null,
      titulo: (reg ? "Editar " : "Novo · ") + "Modelo de progressão · Universal",
      rotuloSalvar: reg ? "Salvar" : "Criar modelo",
      ajuda: "Os alvos listados são os de uma ficha Universal padrão. Noutra ficha, eles são ligados pelo nome (Energia, FOR…) e a prévia mostra a ligação antes de aplicar. As fichas que já usam este modelo continuam com a versão delas até aplicarem a atualização.",
      aoSalvar: function (pronto) {
        var def = JSON.parse(JSON.stringify(pronto));
        delete def.fonte;
        var r = { tipo: "progressao", nome: pronto.nome, descricao: pronto.descricao || "", sistema: "universal",
          modelo: { sistema: "universal", grupo: "estrutural", subtipo: "progressao", def: def } };
        if (reg && reg.id) r.id = reg.id; else r.visibilidade = "privado";
        return global.RAMAApi.salvarHomebrew(r, gravacao).then(async function (resp) {
          if (!resp.ok) { UI.avisoDeFalha(resp, "salvar o modelo de progressão"); return false; }
          if (imagem && imagem.salvarEm) await imagem.salvarEm((resp.dados && resp.dados.id) || (reg && reg.id));
          UI.avisoOk(reg && !resp.outra ? "Modelo atualizado. Cada ficha que o usa vê a versão nova em Procurar atualização." : "Modelo criado. Na ficha Universal, ligue Progressão em Configurar módulos e use Usar modelo da biblioteca.");
          if (o.aoSalvar) o.aoSalvar(resp.dados && resp.dados.id);
          return true;
        });
      },
    });
  }

  global.RAMAHomebrewProgressao = { editor: editor };
})(window);
