/* =====================================================================
   R.A.M.A. — a página do console administrativo
   ---------------------------------------------------------------------
   Só pergunta ao servidor se esta conta administra. Quem não administra
   (ou um servidor sem o Admin.gs) vê a explicação; nada do console é
   montado.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el;

  global.RAMAApp.iniciar("admin", async function () {
    var alvo = U.$("#painel-console");
    U.trocar(alvo, global.RAMAUI.carregando("Abrindo o console", { forma: "lista" }));
    var r = await global.RAMAApi.post({ acao: "admin_estado" });
    if (r && r.ok) { global.RAMAConsoleAdmin.montar(alvo); return; }
    document.body.classList.remove("pagina-console");
    if (r && r.erro !== "sem_permissao") { U.trocar(alvo, global.RAMAUI.erroDeTela(r, function () { location.reload(); })); return; }
    U.trocar(alvo, el("div.r-vazio", {}, [
      el("p.r-vazio__titulo", { texto: "Esta página é da administração" }),
      el("p.r-vazio__texto", { texto: "A sua conta não administra este R.A.M.A." }),
      el("a.r-botao", { href: U.url(""), texto: "Voltar ao início" }),
    ]));
  });
})(window);
