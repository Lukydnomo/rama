/* =====================================================================
   R.A.M.A. — personagens-organizacao.js
   A conta da página Personagens (v2.26): o que aparece, dada a pasta
   aberta, a busca, o filtro de sistema e o agrupamento. Sem DOM e sem
   rede — a página desenha, este arquivo decide. Testado em
   testes/executar-pastas.js.

   As duas organizações são independentes:
   - a PASTA escolhe a seleção: "todos" (todas as pastas), "sem-pasta"
     (só as fichas fora de pasta) ou o id de uma pasta;
   - busca e sistema filtram DENTRO da seleção;
   - agrupar por sistema só arruma o resultado em grupos. Nada aqui muda
     a pasta de ninguém.

   (A biblioteca de Homebrew, com subpastas e favoritos, tem a conta dela:
   js/homebrew-organizador.js.)
   ===================================================================== */

(function (global) {
  "use strict";

  var TODOS = "todos";
  var SEM_PASTA = "sem-pasta";

  function U() { return global.RAMAUtil; }
  function S() { return global.RAMASistemas; }

  /* O sistema de um registro da listagem. `sistema` nulo quer dizer que
     o servidor ainda não sabe (ficha que não passou pelo índice, ou um
     servidor anterior à v2.26) — o que é diferente de ficha antiga
     (texto vazio, o modelo universal). */
  function sistemaDe(p) {
    if (!p || p.sistema === null || p.sistema === undefined) {
      return { id: "?", nome: "Sistema a identificar", curto: "?", conhecido: false, antigo: false, pendente: true, ordem: 1000 };
    }
    return S().de(p.sistema);
  }

  /* A pasta vem no registro; a busca olha nome, campanha, classe e origem. */
  function pastaDe(p) { return p.pastaId; }
  function casaBusca(p, chave) {
    return !chave || U().chaveDeBusca([p.nome, p.campanha, p.classe, p.origem].join(" ")).indexOf(chave) >= 0;
  }

  /* A pasta aberta, conferida: um id que não existe mais vira "todos". */
  function selecaoValida(pasta, pastas) {
    if (pasta === TODOS || pasta === SEM_PASTA) return pasta;
    return (pastas || []).some(function (x) { return x.id === pasta; }) ? pasta : TODOS;
  }

  function daSelecao(registros, pasta) {
    if (pasta === TODOS) return registros.slice();
    if (pasta === SEM_PASTA) return registros.filter(function (p) { return !pastaDe(p); });
    return registros.filter(function (p) { return pastaDe(p) === pasta; });
  }

  function filtrar(registros, filtros) {
    var f = filtros || {};
    var chave = U().chaveDeBusca(f.busca || "");
    return registros.filter(function (p) {
      if (f.sistema && sistemaDe(p).id !== f.sistema) return false;
      return casaBusca(p, chave);
    });
  }

  /* Os sistemas presentes numa lista, com quantos de cada, na ordem do
     registro. Os conhecidos aparecem sempre (com zero), para o filtro
     não mudar de forma conforme a pasta. */
  function sistemasPresentes(registros) {
    var mapa = {};
    S().lista().forEach(function (s) { mapa[s.id] = { sistema: s, n: 0 }; });
    registros.forEach(function (p) {
      var s = sistemaDe(p);
      if (!mapa[s.id]) mapa[s.id] = { sistema: s, n: 0 };
      mapa[s.id].n++;
    });
    return Object.keys(mapa).map(function (k) { return mapa[k]; })
      .sort(function (a, b) { return S().comparar(a.sistema, b.sistema); });
  }

  /* Grupos por sistema, só os que têm alguém, na ordem do registro. A
     ordem dentro de cada grupo é a da lista recebida. */
  function agrupar(registros) {
    var grupos = {};
    registros.forEach(function (p) {
      var s = sistemaDe(p);
      if (!grupos[s.id]) grupos[s.id] = { sistema: s, itens: [] };
      grupos[s.id].itens.push(p);
    });
    return Object.keys(grupos).map(function (k) { return grupos[k]; })
      .sort(function (a, b) { return S().comparar(a.sistema, b.sistema); });
  }

  /* Os atalhos por sistema: um para cada sistema que tem personagem, com
     o total da conta (de qualquer pasta) e quantos passam pela busca. O
     filtro de sistema não entra: o atalho É o sistema. */
  function atalhos(registros, busca) {
    var texto = String(busca || "").trim();
    var achados = texto ? filtrar(registros, { busca: texto }) : null;
    return agrupar(registros).map(function (g) {
      return {
        sistema: g.sistema,
        total: g.itens.length,
        n: achados ? filtrar(achados, { sistema: g.sistema.id }).length : g.itens.length,
      };
    });
  }

  /* O atalho aberto (`porSistema`) manda na seleção: Todos, filtrado por
     ele. Devolve o que a página deve ter no estado:
     - sistema que não tem mais ninguém (a última ficha foi excluída): o
       atalho some, e o filtro dele sai junto;
     - tela sem atalhos (Abas no computador, ou o celular deitado): o
       atalho fica GUARDADO e o filtro de sistema continua, para a pessoa
       ver os mesmos personagens; de volta a uma tela com atalhos, ele
       reabre — a não ser que a pasta ou o filtro tenham mudado. */
  function conferirAtalho(estado, registros, ligados) {
    var e = estado || {};
    var r = { pasta: e.pasta, sistema: e.sistema, porSistema: e.porSistema || "", guardado: e.guardado || "" };
    if (!r.porSistema && r.guardado && ligados) {
      if (r.pasta === TODOS && r.sistema === r.guardado) r.porSistema = r.guardado;
      r.guardado = "";
    }
    if (!r.porSistema) return r;
    if (!registros.some(function (p) { return sistemaDe(p).id === r.porSistema; })) {
      r.porSistema = ""; r.sistema = ""; r.guardado = "";
      return r;
    }
    r.pasta = TODOS;
    r.sistema = r.porSistema;
    if (!ligados) { r.guardado = r.porSistema; r.porSistema = ""; }
    return r;
  }

  /* Muitas pastas no celular: quais ficam à vista. Só dobra quando
     esconde gente bastante para valer a pena (`folga`), e a pasta aberta
     nunca fica entre as escondidas. */
  function dobrar(pastas, aberta, limite, folga) {
    var lista = pastas || [];
    if (lista.length <= limite + (folga || 0)) return { visiveis: lista.slice(), escondidas: [] };
    var visiveis = lista.slice(0, limite), escondidas = lista.slice(limite);
    var fora = escondidas.filter(function (p) { return p.id === aberta; })[0];
    if (fora) {
      escondidas = [visiveis.pop()].concat(escondidas.filter(function (p) { return p !== fora; }));
      visiveis.push(fora);
    }
    return { visiveis: visiveis, escondidas: escondidas };
  }

  function contagens(registros, pastas) {
    var porPasta = {};
    (pastas || []).forEach(function (x) { porPasta[x.id] = 0; });
    var sem = 0;
    registros.forEach(function (p) {
      var id = pastaDe(p);
      if (id && porPasta[id] !== undefined) porPasta[id]++;
      else sem++;
    });
    return { todos: registros.length, semPasta: sem, porPasta: porPasta };
  }

  /* Quantos de cada pasta passam pela busca e pelo sistema (v2.35): a
     mesma seleção e o mesmo filtro da lista, para os ícones contarem o
     que a pasta aberta vai mostrar. */
  function contagensFiltradas(registros, pastas, filtros) {
    var passam = filtrar(registros, filtros);
    var porPasta = {};
    (pastas || []).forEach(function (x) { porPasta[x.id] = 0; });
    passam.forEach(function (p) { var id = pastaDe(p); if (id && porPasta[id] !== undefined) porPasta[id]++; });
    return { todos: passam.length, semPasta: daSelecao(passam, SEM_PASTA).length, porPasta: porPasta };
  }

  /* A prévia de um ícone: os primeiros `n` da lista e quantos sobram. É
     só amostra — a pasta aberta mostra todos. */
  function previa(lista, n) {
    var max = Math.max(0, n || 0);
    var itens = (lista || []).slice(0, max);
    return { itens: itens, resto: Math.max(0, (lista || []).length - itens.length) };
  }

  /* O lugar guardado ao sair da página serve para esta abertura? Só para
     a mesma conta, recente, e quando a pessoa está VOLTANDO: pelo
     histórico, recarregando ou pelo “voltar” da ficha. Um endereço que
     já diz a pasta ou o sistema manda nele mesmo; o da ficha vem limpo. */
  var VALIDADE_DO_LUGAR = 6 * 60 * 60 * 1000;
  function lugarParaVoltar(guardado, agora) {
    var g = guardado;
    if (!g || typeof g !== "object" || !g.estado || typeof g.estado !== "object") return null;
    if (!agora.conta || g.conta !== agora.conta) return null;
    if (!(agora.em - g.em >= 0 && agora.em - g.em < VALIDADE_DO_LUGAR)) return null;
    var historico = agora.navegacao === "back_forward" || agora.navegacao === "reload";
    if (historico ? agora.endereco !== g.endereco : !(agora.daFicha && (!agora.endereco || agora.endereco === g.endereco))) return null;
    return g;
  }

  /* Tudo o que a tela precisa de uma vez. `vazio` diz qual estado vazio
     mostrar: "nenhum" (a conta não tem personagem), "pasta" (a pasta
     aberta está vazia), "sem-pasta" (todos estão em pastas), "filtros"
     (a seleção tem gente, mas a busca/sistema não deixou ninguém) ou
     null. */
  function montar(registros, pastas, estado) {
    var e = estado || {};
    var pasta = selecaoValida(e.pasta || TODOS, pastas);
    var base = daSelecao(registros, pasta);
    var filtros = { busca: e.busca, sistema: e.sistema };
    /* Quem passa pelos filtros em qualquer pasta; a lista é a parte da
       seleção aberta. */
    var passam = filtrar(registros, filtros);
    var visiveis = daSelecao(passam, pasta);
    var filtrando = !!(String(e.busca || "").trim() || e.sistema);
    var vazio = null;
    if (!registros.length) vazio = "nenhum";
    else if (!base.length) vazio = pasta === SEM_PASTA ? "sem-pasta" : (pasta === TODOS ? "nenhum" : "pasta");
    else if (!visiveis.length) vazio = "filtros";
    return {
      pasta: pasta,
      base: base,
      visiveis: visiveis,
      passam: passam,
      grupos: e.agrupar ? agrupar(visiveis) : null,
      sistemas: sistemasPresentes(base),
      contagens: contagens(registros, pastas),
      /* Com busca ou sistema: quantos de cada pasta passam; sem, null. */
      filtradas: filtrando ? contagensFiltradas(registros, pastas, filtros) : null,
      filtrando: filtrando,
      vazio: vazio,
    };
  }

  global.RAMAOrganizacaoPersonagens = {
    TODOS: TODOS,
    SEM_PASTA: SEM_PASTA,
    sistemaDe: sistemaDe,
    selecaoValida: selecaoValida,
    daSelecao: daSelecao,
    filtrar: filtrar,
    sistemasPresentes: sistemasPresentes,
    agrupar: agrupar,
    atalhos: atalhos,
    conferirAtalho: conferirAtalho,
    dobrar: dobrar,
    lugarParaVoltar: lugarParaVoltar,
    contagens: contagens,
    contagensFiltradas: contagensFiltradas,
    previa: previa,
    montar: montar,
  };
})(typeof window !== "undefined" ? window : globalThis);
