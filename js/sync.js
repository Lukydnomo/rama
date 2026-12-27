/* =====================================================================
   R.A.M.A. — conciliação
   ---------------------------------------------------------------------
   Duas pessoas — ou a mesma pessoa em dois aparelhos — abrem a mesma
   ficha. Uma salva primeiro e a revisão do servidor muda. Quando a
   segunda tenta salvar, o servidor recusa. É aqui que a conversa
   continua.

   Recarregar a página seria a saída fácil e a pior possível: jogaria
   fora exatamente a alteração que a pessoa acabou de fazer. Em vez
   disso comparamos três versões:

     BASE      o que o servidor confirmou da última vez, nesta aba
     LOCAL     o que está nesta tela agora
     SERVIDOR  o que está lá agora, depois da gravação do outro

   Com as três dá para separar quem mexeu no quê. Campo que só um lado
   tocou entra sozinho. Campo que os dois tocaram, para valores
   diferentes, é o único que precisa de gente para decidir.

   A comparação é canônica: "3" e 3 são o mesmo número. Sem isso o
   sistema acusaria conflito toda vez que um campo de texto devolvesse
   um número como string.

   NADA disto é guardado em disco. A BASE vive na memória da aba.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el;

  /* =================================================================
     MESCLA
     -----------------------------------------------------------------
     esquema = {
       listas:  { "pericias": "id", "inventario.itens": "id" },
       somaveis: ["inventario.itens.ordem.contagem.retiradas"],
       ignorar: ["atualizadoEm"],
       rotulos: { "pericias": "Perícia", "bonus": "Bônus" },
     }

     Cada conflito guarda uma referência viva para o objeto do
     resultado. Aplicar a escolha depois é uma atribuição direta, sem
     precisar percorrer caminho nenhum de volta — e caminho percorrido
     de volta é onde esse tipo de código costuma errar.
     ================================================================= */

  function mesclar(base, local, servidor, esquema) {
    var e = esquema || {};
    /* Antes de casar as folhas, o esquema pode acertar o que só ele sabe
       separar (a progressão personalizada: o número que cada aquisição
       escreveu × o ajuste à mão). Devolve cópias; nada aqui grava. Os
       avisos (uma compra desta aba recusada por falta de saldo, por
       exemplo) voltam para quem salva mostrar à pessoa. */
    var avisos = [];
    var original = local;
    var contexto = null;
    if (typeof e.preparar === "function") {
      var p = e.preparar(base, local, servidor);
      if (p) {
        local = p.local; servidor = p.servidor; avisos = p.avisos || [];
        /* O esquema também pode acertar a base (os nomes das fórmulas) e
           guardar para o fim o que precisar. */
        if (p.base) base = p.base;
        if (p.original) original = p.original;
        contexto = p.contexto || null;
      }
    }
    var estado = {
      listas: e.listas || {},
      somaveis: e.somaveis || [],
      ignorar: e.ignorar || [],
      rotulos: e.rotulos || {},
      conflitos: [],
      automaticos: [],
    };

    var saida = mesclarObjeto("", base, local, servidor, estado, "");
    (e.movimentos || []).forEach(function (m) {
      repararMovimentos(m, saida, base, local, servidor, estado);
    });
    /* A DECISÃO FINAL. Depois de casar tudo — e, havendo campos em
       disputa, DEPOIS das escolhas da pessoa —, o esquema confere o
       resultado (a progressão: a compra que esta aba confirmou ainda cabe
       no saldo, cumpre os requisitos e tem a oferta que a pessoa viu, com
       os valores que ficaram?). Mexe em `estado` no próprio lugar e
       devolve avisos e o que vale conferir de novo.

       Sem conflito, isso acontece aqui mesmo. Com conflito, quem resolve
       chama `concluir()` logo depois de aplicarEscolhas: decidir com o
       valor provisório recusaria (ou aceitaria) a compra pelo número
       errado. Recebe a versão desta aba como ela era antes de preparar. */
    var resultado = { estado: saida, conflitos: estado.conflitos, automaticos: estado.automaticos, avisos: avisos, reconferir: [], perdidas: [] };
    resultado.concluir = function () {
      if (resultado.concluida) return resultado;
      resultado.concluida = true;
      if (typeof e.finalizar === "function") {
        var f = e.finalizar(saida, base, original, servidor, contexto);
        if (f) { resultado.perdidas = f.perdidas || []; resultado.avisos = resultado.avisos.concat(f.avisos || []); resultado.reconferir = f.reconferir || []; }
      }
      return resultado;
    };
    /* O que não é um campo em disputa e mesmo assim só a pessoa decide
       (uma fórmula daqui cita o atributo que o outro lado excluiu; os dois
       lados deram a mesma sigla a atributos diferentes). Olha o estado com
       as escolhas já aplicadas; null quando não há nada. Com pendência, a
       mescla NÃO se conclui sozinha: `decidir` pergunta. */
    resultado.pendencias = function () { return !resultado.concluida && typeof e.pendencias === "function" ? e.pendencias(saida, contexto) : null; };
    resultado.resolver = function (p, o) { return typeof e.resolver === "function" ? e.resolver(saida, contexto, p, o) : Promise.resolve(null); };
    /* As fórmulas pendentes ficam como foram escritas (a janela de edição,
       que mostra o texto e o corrige ali mesmo). A que só não coube fica
       com os nomes de agora: ela sabe de quem fala, e a janela não a
       grava enquanto não couber (T.grandesDemais). */
    resultado.manterTextos = function (p) { if (contexto && contexto.prontas) p.formulas.forEach(function (f) { contexto.prontas[f.lugar] = f.longa && !f.perdidas.length ? f.texto : f.antes.texto; }); };
    if (!estado.conflitos.length && !resultado.pendencias()) resultado.concluir();
    return resultado;
  }

  /* Leva a mescla até o fim com a pessoa: primeiro os campos em disputa,
     depois cada pendência, uma janela por vez, até não sobrar nenhuma.
     Devolve true com a mescla concluída, ou false se ela preferiu deixar
     para depois (ou se não há tela para perguntar) — e aí nada do que ela
     respondeu vale: a próxima vez recomeça, sobre o estado que houver
     então. Com `conflitosResolvidos`, só faltam as pendências. */
  async function decidir(m, opcoes) {
    var o = opcoes || {};
    if (m.conflitos.length && !m.concluida && !o.conflitosResolvidos) {
      var escolhas = await new Promise(function (resolver) {
        global.RAMASync.abrirConflito({ conflitos: m.conflitos, automaticos: m.automaticos, aviso: o.aviso, rotuloCancelar: o.rotuloCancelar, aoResolver: resolver, aoCancelar: function () { resolver(null); } });
      });
      if (!escolhas) return false;
      aplicarEscolhas(m.conflitos, escolhas);
    }
    for (var p = m.pendencias(); p; p = m.pendencias()) {
      var r = await m.resolver(p, o);
      if (!r) return false;
    }
    m.concluir();
    return true;
  }

  function ehObjeto(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function caminhoDe(prefixo, chave) {
    return prefixo ? prefixo + "." + chave : chave;
  }

  function mesclarObjeto(caminho, base, local, servidor, ctx, contexto) {
    var saida = U.copiar(servidor);
    if (!ehObjeto(saida)) saida = {};

    var chaves = Object.create(null);
    [base, local, servidor].forEach(function (o) {
      if (ehObjeto(o)) Object.keys(o).forEach(function (k) { chaves[k] = true; });
    });

    Object.keys(chaves).forEach(function (chave) {
      var sub = caminhoDe(caminho, chave);
      if (ctx.ignorar.indexOf(sub) >= 0 || ctx.ignorar.indexOf(chave) >= 0) return;

      var b = ehObjeto(base) ? base[chave] : undefined;
      var l = ehObjeto(local) ? local[chave] : undefined;
      var s = ehObjeto(servidor) ? servidor[chave] : undefined;

      /* lista de registros com id: casa por id, nunca por posição */
      if (ctx.listas[sub]) {
        saida[chave] = mesclarLista(sub, b, l, s, ctx, ctx.listas[sub], contexto);
        return;
      }

      /* objeto simples (defesa, por exemplo): desce mais um nível */
      if (ehObjeto(b) || ehObjeto(l) || ehObjeto(s)) {
        if (ehObjeto(l) && ehObjeto(s)) {
          saida[chave] = mesclarObjeto(sub, b, l, s, ctx, contexto);
          return;
        }
      }

      saida[chave] = decidirFolha(sub, chave, b, l, s, ctx, contexto, saida);
    });

    return saida;
  }

  function decidirFolha(caminho, chave, b, l, s, ctx, contexto, destino) {
    var mudouAqui = !U.iguais(b, l);
    var mudouLa = !U.iguais(b, s);

    if (!mudouAqui) return U.copiar(s);            // só o servidor mexeu
    if (!mudouLa) {                                 // só nós mexemos
      ctx.automaticos.push({ caminho: caminho, rotulo: rotuloDe(ctx, chave), contexto: contexto, valor: l });
      return U.copiar(l);
    }
    /* Contador de gasto (v2.20): munição carregada, retirada da
       reserva, componentes da mesa. Dois aparelhos gastando ao mesmo
       tempo gastaram os DOIS — a diferença de cada lado se soma, sem
       pergunta e sem ninguém perder um disparo. Nunca abaixo de zero. */
    if ((ctx.somaveis || []).indexOf(caminho) >= 0 && numero(b) && numero(l) && numero(s)) {
      var soma = Math.max(0, s + (l - b));
      ctx.automaticos.push({ caminho: caminho, rotulo: rotuloDe(ctx, chave) + " (somado)", contexto: contexto, valor: soma });
      return soma;
    }
    if (U.iguais(l, s)) return U.copiar(s);        // os dois, para o mesmo valor

    /* Os dois mexeram, para valores diferentes. O padrão fica com o
       servidor — o valor já gravado — e a pessoa decide. */
    ctx.conflitos.push({
      caminho: caminho,
      campo: chave,
      rotulo: rotuloDe(ctx, chave),
      contexto: contexto,
      base: U.copiar(b),
      local: U.copiar(l),
      servidor: U.copiar(s),
      destino: destino,
    });

    return U.copiar(s);
  }

  function numero(v) { return typeof v === "number" && isFinite(v); }

  /* Casar por id, e nunca por posição: comparar posição faria o sistema
     achar que a Acrobacia virou Atletismo porque alguém acrescentou uma
     perícia antes dela. */
  function mesclarLista(caminho, base, local, servidor, ctx, chave, contexto) {
    var B = U.indexar(base, chave);
    var L = U.indexar(local, chave);
    var S = U.indexar(servidor, chave);

    var saida = [];
    var vistos = Object.create(null);

    /* A ordem do servidor manda, e o que só existe aqui vai no fim.
       Assim duas listas reordenadas nos dois lados não brigam por
       ordem — brigariam por algo que ninguém percebeu que mudou.

       A exceção (v2.19): só ESTE aparelho reordenou — arrastou um item —
       e o servidor não mexeu na ordem. Aí a ordem daqui vale, e o que
       só existe no servidor vai no fim. Sem isso, qualquer gravação de
       outra pessoa (um PV ajustado pelo mestre) desfaria em silêncio a
       reordenação de quem arrastou. */
    var idsB = idsDe(base, chave);
    var idsL = idsDe(local, chave);
    var idsS = idsDe(servidor, chave);
    var soAqui = !mesmaOrdem(idsB, idsL) && mesmaOrdem(idsB, idsS);
    if (soAqui) {
      ctx.automaticos.push({ caminho: caminho, rotulo: "Ordem deste aparelho", contexto: contexto, valor: null });
    }
    var ordem = soAqui ? idsL.concat(idsS) : idsS.concat(idsL);

    ordem.forEach(function (id) {
      if (vistos[id]) return;
      vistos[id] = true;

      var b = B[id], l = L[id], s = S[id];

      /* apagado no servidor, intocado aqui → fica apagado */
      if (!s && b && l && U.iguais(b, l)) {
        ctx.automaticos.push({ caminho: caminho, rotulo: "Removido", contexto: nomeDe(b), valor: null });
        return;
      }

      /* apagado no servidor mas alterado aqui: o trabalho de alguém
         desapareceria em silêncio. Volta, e a pessoa decide depois. */
      if (!s && l) {
        ctx.automaticos.push({ caminho: caminho, rotulo: "Mantido aqui", contexto: nomeDe(l), valor: l });
        saida.push(U.copiar(l));
        return;
      }

      /* apagado aqui, intocado no servidor → some */
      if (!l && b && s && U.iguais(b, s)) return;

      /* novo de um lado só */
      if (!b && !l && s) { saida.push(U.copiar(s)); return; }
      if (!b && !s && l) {
        ctx.automaticos.push({ caminho: caminho, rotulo: "Acrescentado aqui", contexto: nomeDe(l), valor: l });
        saida.push(U.copiar(l));
        return;
      }
      if (!s && !l) return;
      if (!s) { saida.push(U.copiar(l)); return; }
      if (!l) { saida.push(U.copiar(s)); return; }

      /* existe nos dois: compara campo a campo */
      saida.push(mesclarObjeto(caminho, b, l, s, ctx, nomeDe(s) || nomeDe(l)));
    });

    return saida;
  }

  function idsDe(lista, chave) {
    return (Array.isArray(lista) ? lista : [])
      .filter(function (r) { return r && r[chave] !== undefined && r[chave] !== null; })
      .map(function (r) { return String(r[chave]); });
  }

  /* As duas listas põem os ids que têm em comum na mesma ordem? Entrar
     ou sair um item não é reordenar. */
  function mesmaOrdem(a, b) {
    var emB = Object.create(null);
    b.forEach(function (id) { emB[id] = true; });
    var emA = Object.create(null);
    a.forEach(function (id) { emA[id] = true; });
    var x = a.filter(function (id) { return emB[id]; });
    var y = b.filter(function (id) { return emA[id]; });
    if (x.length !== y.length) return false;
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }

  /* =================================================================
     ITEM QUE MUDOU DE CONTÊINER
     -----------------------------------------------------------------
     Uma nota arrastada de "sem pasta" para uma pasta, aqui, enquanto
     outra pessoa editava o texto dela no servidor: casando lista a
     lista, ela ficaria nas DUAS — a versão do servidor onde estava e a
     daqui onde entrou. É o mesmo id em dois lugares, e a próxima
     edição iria para um deles só.

     movimento = { conteineres: [ "anotacoes.soltas", "anotacoes.pastas.notas" ] }
     Depois da mescla comum, cada id que aparecer em mais de um lugar
     fica num só: onde ESTE aparelho o pôs, se só ele mudou o lugar;
     onde o servidor o pôs, nos outros casos. O conteúdo é a mescla das
     três versões, campo a campo, como sempre.
     ================================================================= */

  function lugaresDe(raiz, movimento) {
    var mapa = Object.create(null);
    if (!ehObjeto(raiz)) return mapa;
    movimento.conteineres.forEach(function (caminho) {
      pegarListas(raiz, caminho).forEach(function (par) {
        par.lista.forEach(function (item, i) {
          if (!item || item.id === undefined) return;
          var id = String(item.id);
          if (!mapa[id]) mapa[id] = [];
          mapa[id].push({ conteiner: par.chave, lista: par.lista, indice: i, item: item });
        });
      });
    });
    return mapa;
  }

  /* As listas de um caminho, descendo por listas de objetos com id:
     "anotacoes.pastas.notas" são as notas de cada pasta, cada uma com a
     chave "anotacoes.pastas.notas#<idDaPasta>". */
  function pegarListas(raiz, caminho) {
    var partes = caminho.split(".");
    var atuais = [{ valor: raiz, chave: "" }];
    partes.forEach(function (parte) {
      var proximos = [];
      atuais.forEach(function (a) {
        if (Array.isArray(a.valor)) {
          a.valor.forEach(function (x) {
            if (ehObjeto(x) && x[parte] !== undefined) {
              proximos.push({ valor: x[parte], chave: a.chave + "#" + String(x.id) + "." + parte });
            }
          });
        } else if (ehObjeto(a.valor) && a.valor[parte] !== undefined) {
          proximos.push({ valor: a.valor[parte], chave: (a.chave ? a.chave + "." : "") + parte });
        }
      });
      atuais = proximos;
    });
    return atuais.filter(function (a) { return Array.isArray(a.valor); }).map(function (a) {
      return { chave: a.chave, lista: a.valor };
    });
  }

  function repararMovimentos(movimento, saida, base, local, servidor, ctx) {
    var S = lugaresDe(saida, movimento);
    var B = lugaresDe(base, movimento);
    var L = lugaresDe(local, movimento);
    var V = lugaresDe(servidor, movimento);

    Object.keys(S).forEach(function (id) {
      var ocorrencias = S[id];
      if (ocorrencias.length < 2) return;
      var lugarB = B[id] && B[id][0] ? B[id][0].conteiner : null;
      var lugarL = L[id] && L[id][0] ? L[id][0].conteiner : null;
      var lugarV = V[id] && V[id][0] ? V[id][0].conteiner : null;

      var destino = (lugarL && lugarL !== lugarB && lugarV === lugarB) ? lugarL : (lugarV || lugarL);
      var fica = ocorrencias.filter(function (o) { return o.conteiner === destino; })[0] || ocorrencias[0];

      var conteudo = mesclarObjeto("", B[id] ? B[id][0].item : undefined,
        L[id] ? L[id][0].item : undefined, V[id] ? V[id][0].item : undefined, ctx, nomeDe(fica.item));
      fica.lista[fica.lista.indexOf(fica.item)] = conteudo;

      ocorrencias.forEach(function (o) {
        if (o === fica) return;
        var i = o.lista.indexOf(o.item);
        if (i >= 0) o.lista.splice(i, 1);
      });
      ctx.automaticos.push({ caminho: fica.conteiner, rotulo: "Movido", contexto: nomeDe(conteudo), valor: null });
    });
  }

  function nomeDe(registro) {
    if (!registro) return "";
    return U.texto(registro.nome || registro.titulo || registro.sigla || "");
  }

  function rotuloDe(ctx, chave) {
    if (ctx.rotulos[chave]) return ctx.rotulos[chave];
    return chave.charAt(0).toUpperCase() + chave.slice(1);
  }

  /* =================================================================
     APLICAR AS ESCOLHAS
     ================================================================= */

  function aplicarEscolhas(conflitos, escolhas) {
    (conflitos || []).forEach(function (c, i) {
      var lado = escolhas[i] === "local" ? "local" : "servidor";
      if (c.destino) c.destino[c.campo] = U.copiar(c[lado]);
    });
  }

  /* =================================================================
     A TELA DO CONFLITO
     -----------------------------------------------------------------
     Não fecha sozinha e não tem "OK". Cada campo em disputa mostra os
     dois valores lado a lado, com o nome de quem é: este aparelho ou o
     servidor. Nada do que a pessoa digitou some sem ela ver.
     ================================================================= */

  function paraGente(valor) {
    if (valor === undefined || valor === null || valor === "") return "(vazio)";
    if (typeof valor === "boolean") return valor ? "sim" : "não";
    if (Array.isArray(valor)) return valor.length + " item(ns)";
    if (typeof valor === "object") return "(estrutura)";
    return String(valor);
  }

  function abrirConflito(opcoes) {
    var o = opcoes || {};
    var conflitos = o.conflitos || [];
    var escolhas = conflitos.map(function () { return "servidor"; });
    var resolvido = false;

    var linhas = conflitos.map(function (c, i) {
      var nomeGrupo = "conflito-" + i;

      function lado(qual, valor, rotuloLado) {
        var idOpcao = nomeGrupo + "-" + qual;
        var entrada = el("input", {
          type: "radio", name: nomeGrupo, id: idOpcao, value: qual,
          checked: escolhas[i] === qual,
          onchange: function () { escolhas[i] = qual; },
        });
        return el("label.r-marca", { for: idOpcao }, [
          entrada,
          el("span", {}, [
            el("span.t-rotulo", { texto: rotuloLado }),
            el("span.t-forte", { texto: " " + paraGente(valor) }),
          ]),
        ]);
      }

      return el("div.linha-editavel", { estilo: { gridTemplateColumns: "1fr" } }, [
        el("p.t-secao", { texto: (c.contexto ? c.contexto + " · " : "") + c.rotulo }),
        el("div.pilha--curta", { class: "pilha" }, [
          lado("local", c.local, "Deste aparelho"),
          lado("servidor", c.servidor, "Do servidor"),
        ]),
      ]);
    });

    var automaticos = (o.automaticos || []).length
      ? el("p.t-mini", {
          texto: o.automaticos.length + " alteração(ões) não se cruzaram e já foram juntadas.",
        })
      : null;

    var m = global.RAMAUI.modal({
      titulo: "Alteração conflitante",
      largo: true,
      exigeDecisao: true,
      semFechar: true,
      conteudo: [
        el("p", {
          texto: o.aviso || "Este registro mudou em outro aparelho enquanto você trabalhava. " +
            "O que não se cruzou já foi juntado; escolha o que fica no que sobrou.",
        }),
        automaticos,
        el("div.pilha", {}, linhas),
      ],
      botoes: [
        o.aoCancelar ? { rotulo: o.rotuloCancelar || "Resolver depois", classe: "r-botao--fantasma" } : null,
        {
          rotulo: "Usar tudo do servidor",
          classe: "r-botao--fantasma",
          aoClicar: function (fechar) {
            escolhas = conflitos.map(function () { return "servidor"; });
            resolvido = true; fechar();
            if (o.aoResolver) o.aoResolver(escolhas);
          },
        },
        {
          rotulo: "Usar tudo deste aparelho",
          classe: "r-botao--fantasma",
          aoClicar: function (fechar) {
            escolhas = conflitos.map(function () { return "local"; });
            resolvido = true; fechar();
            if (o.aoResolver) o.aoResolver(escolhas);
          },
        },
        {
          rotulo: "Confirmar escolhas",
          classe: "r-botao--principal",
          aoClicar: function (fechar) {
            resolvido = true; fechar();
            if (o.aoResolver) o.aoResolver(escolhas);
          },
        },
      ].filter(Boolean),
      aoFechar: function () { if (!resolvido && o.aoCancelar) o.aoCancelar(); },
    });

    return m;
  }

  /* =================================================================
     ESQUEMA DA FICHA
     -----------------------------------------------------------------
     Mora aqui porque é a descrição de como a ficha se concilia, não de
     como ela se desenha.
     ================================================================= */

  var ESQUEMA_FICHA = {
    listas: {
      "aliados": "id",
      "aliados.criatura.status": "id",
      "aliados.criatura.atributos": "id",
      "aliados.criatura.pericias": "id",
      "aliados.criatura.ataques": "id",
      "aliados.criatura.habilidades": "id",
      "aliados.criatura.acoes": "id",
      "aliados.perigo.registros": "id",
      "atributos": "id",
      "status": "id",
      "pericias": "id",
      "pericias.dadosExtras": "id",
      /* Os testes da universal (schema 39): regras, ramos, campos e padrões
         casam pelo id — mexer em duas regras em dois aparelhos não briga. */
      "atributos.regras": "id", "atributos.regras.ramos": "id", "atributos.regras.ramos.efeitos": "id",
      "pericias.regras": "id", "pericias.regras.ramos": "id", "pericias.regras.ramos.efeitos": "id",
      "testes.campos": "id", "testes.campos.opcoes": "id",
      "testes.padroes": "id", "testes.padroes.dadosExtras": "id",
      "testes.padroes.regras": "id", "testes.padroes.regras.ramos": "id", "testes.padroes.regras.ramos.efeitos": "id",
      "defesa.campos": "id",
      "inventario.itens": "id",
      "anotacoes.pastas": "id",
      "anotacoes.pastas.notas": "id",
      "anotacoes.soltas": "id",
      "camposCustomizados": "id",
      /* A progressão personalizada (schema 41): a definição casa parte a
         parte, e o registro do personagem casa aquisição a aquisição e
         lançamento a lançamento — a identidade de cada aquisição é
         calculada, então duas abas registrando a mesma etapa ficam com
         uma só. */
      "progressao.modelo.eixos": "id", "progressao.modelo.eixos.rotulos": "id",
      "progressao.modelo.eixos.etapas": "id", "progressao.modelo.eixos.etapas.ganhos": "id",
      "progressao.modelo.eixos.repeticoes": "id", "progressao.modelo.eixos.repeticoes.ganhos": "id",
      "progressao.modelo.contadores": "id",
      "progressao.modelo.melhorias": "id", "progressao.modelo.melhorias.ganhos": "id",
      "progressao.estado.aquisicoes": "id", "progressao.estado.aquisicoes.ganhos": "ref",
      "progressao.estado.lancamentos": "id", "progressao.estado.arquivados": "id",
      /* O histórico protegido: cada registro casa pelo `ref`. Dois
         aparelhos revisando a ficha ficam com os dois registros, e o que o
         servidor já carimbou entra como ele tem (o servidor confere de
         novo a cada gravação). */
      "registrosDoSistema": "ref",
      /* Sem estas duas linhas, dois aparelhos mexendo em rituais
         diferentes brigariam pela LISTA inteira em vez de casarem
         ritual a ritual — e o mesmo dentro de um ritual, versão a
         versão. É o id que casa, nunca a posição nem o nome. */
      "rituais.itens": "id",
      "rituais.itens.versoes": "id",
      /* As decisões de progressão de Ordem casam registro a registro:
         dois aparelhos resolvendo etapas diferentes não brigam pela
         lista inteira. */
      "ordem.escolhas": "id",
      /* Oblívio (v3.0): o que é lista de registros casa pelo id; os
         saldos (Estresse por região, Coragem) são valores — dois
         aparelhos mexendo no MESMO saldo é conflito de verdade, e a tela
         de conflito pergunta. As regiões casam pela chave. */
      "oblivio.especializacoes": "id",
      "oblivio.corpo.regioes": "chave",
      "oblivio.limiteAjustes": "id",
      "oblivio.habilidades": "id",
      "oblivio.mazelas": "id",
      "oblivio.fardos": "id",
      "oblivio.inventario.itens": "id",
      "oblivio.inventario.itens.modificacoes": "id",
      "oblivio.efeitos": "id",
      "oblivio.escolhasPendentes": "id",
      "oblivio.foraDeAcao.historico": "id",
      /* Estudo em campo e concessão da mesa (v2.18): cada registro casa
         pelo id, como as escolhas. */
      "ordem.registrosDeRitual": "id",
      "ordem.ajustes": "id",
      "ordem.proficienciasManuais": "id",
      "ordem.extras": "ref",
      "ordem.progressao": "id",
      "ordem.personalizacoes": "id",
      "ordem.excluidas": "id",
      /* Inícios de turno das condições (v2.19): cada evento casa pelo id.
         O mesmo turno contado pelo combate no servidor e aqui é UM
         evento — e dois eventos diferentes somam, sem briga. */
      "ordem.condicoes.morrendo.eventos": "id",
      "ordem.condicoes.enlouquecendo.eventos": "id",
      /* Condições e efeitos aplicados (v2.20): cada aplicação é uma
         instância com id, e os turnos que ela contou também. O mestre
         aplicando pelo combate e o jogador encerrando outra, ao mesmo
         tempo, não brigam. */
      "ordem.condicoes.efeitos": "id",
      "ordem.condicoes.efeitos.eventos": "id",
      /* O registro do que foi gasto: é por ele que o mesmo uso não gasta
         duas vezes, então as duas abas precisam ver os dois lados. */
      "ordem.consumos": "id",
      /* A trajetória (uma transição) e os sacrifícios de Cicatrizado
         (v2.21): cada registro pelo id — dois aparelhos sacrificando na
         mesma sessão ficam com os dois registros, e a ficha mostra. */
      "ordem.trajetoria": "id",
      "ordem.sacrificios": "id",
      "ordem.componentes.extras": "id",
      /* Arquivos Secretos 1 (v2.29) e 2 (v2.30): cada registro casa pelo
         id — reter um ritual num aparelho e soltar outro no outro não
         briga pela lista inteira. */
      "ordem.retencoes": "id",
      "ordem.maldicoesMemorizadas": "id",
      "ordem.temporariosDeCena": "chave",
      /* Arquivos Secretos 4 (v2.38): registros, explosões, granadas
         programadas e carregadas casam pelo id — dois aparelhos não
         brigam pela lista inteira, e a mesma granada não some nem dobra. */
      "ordem.arquivo4.influencer.registros": "id",
      "ordem.arquivo4.analises": "id",
      "ordem.arquivo4.sobrepor": "id",
      "ordem.arquivo4.explosoes": "id",
      "ordem.arquivo4.timers": "id",
      "inventario.itens.ordem.lancador.carregadas": "id",
      /* Arquivos Secretos 5 (v2.48): os registros casam pelo id (ou pelo
         id da operação) — a mesma teoria, o mesmo uso de selo ou a mesma
         operação de sincronia nunca entram duas vezes, nem somem. */
      "ordem.arquivo5.teorias": "id",
      "ordem.arquivo5.turnos": "id",
      "ordem.arquivo5.folego": "id",
      "ordem.arquivo5.meditacoes": "id",
      "ordem.arquivo5.ruidos": "id",
      "ordem.arquivo5.desafios": "id",
      "ordem.arquivo5.recebidos": "id",
      "ordem.arquivo5.destruir": "itemId",
      "ordem.arquivo5.nitro": "veiculoId",
      "ordem.arquivo5.selos.fabricacoes": "id",
      "ordem.arquivo5.selos.usos": "opId",
      "ordem.arquivo5.transmissao.sincronia.operacoes": "opId",
      /* Arquivos Secretos 6 (v5.3): o mesmo — e a marca consumida do
         Salto de Dados entra em `consumidas` dos dois lados, para nunca
         voltar de uma cópia antiga. */
      "ordem.arquivo6.forcas.ocorrencias": "id",
      "ordem.arquivo6.resgates": "id",
      "ordem.arquivo6.salvacao": "id",
      "ordem.arquivo6.escudo": "id",
      "ordem.arquivo6.grilhoes": "id",
      "ordem.arquivo6.salto.consumidas": "id",
      "ordem.arquivo6.salto.operacoes": "opId",
      "ordem.arquivo6.fabricacoes": "id",
      "ordem.arquivo6.usos": "opId",
      "ordem.arquivo6.afeccoes": "id",
      "ordem.arquivo6.afeccoes.historico": "id",
      "ordem.arquivo6.recebidos": "id",
      "ordem.arquivo6.hesitacao": "efeitoId",
      "ordem.arquivo6.rebotes": "id",
      /* Arquivos Secretos 7 (v6.5): cada registro casa pelo id; os vasos
         consumidos e o procedimento do dia nunca voltam de uma cópia
         antiga sem o registro novo. */
      "ordem.arquivo7.contatos": "id",
      "ordem.arquivo7.procedimento.registros": "id",
      "ordem.arquivo7.procedimento.usos": "id",
      "ordem.arquivo7.procedimento.tocados": "id",
      "ordem.arquivo7.vampirismo.corpos": "id",
      "ordem.arquivo7.vampirismo.consumos": "id",
      "ordem.arquivo7.infeccao.testes": "id",
      "ordem.arquivo7.exposicoes": "id",
      "ordem.arquivo7.usos": "opId",
      "ordem.arquivo9.tatica.planos": "id",
      "ordem.arquivo9.usos": "opId",
      /* Barganha Insana (v2.41): cada conjuração casa pelo id. */
      "ordem.barganhaInsana.pendentes": "id",
      "ordem.barganhaInsana.resolvidas": "id",
      /* Hora de Aventura (schema 42): proezas, objetos, encantamentos,
         lançamentos e compras de XP, estados ativos e o histórico casam
         pelo id; as operações já aplicadas (opId) se acumulam dos dois
         lados, para um efeito da mesa nunca valer duas vezes. */
      "hda.proezas": "id",
      "hda.equipamento": "id",
      "hda.magia.encantamentos": "id",
      "hda.xp.lancamentos": "id",
      "hda.xp.compras": "id",
      "hda.estado.estados": "id",
      /* O registro mecânico é lista (por id); o histórico, o diário,
         os conhecidos e as notas são texto da pessoa (3 vias comum). */
      "hda.registro": "id",
    },
    /* Contadores de gasto: a diferença de cada lado se soma. */
    somaveis: [
      "inventario.itens.ordem.contagem.carregada",
      "inventario.itens.ordem.contagem.retiradas",
      "ordem.componentes.elementos.sangue.quantidade",
      "ordem.componentes.elementos.morte.quantidade",
      "ordem.componentes.elementos.conhecimento.quantidade",
      "ordem.componentes.elementos.energia.quantidade",
      "ordem.componentes.extras.quantidade",
    ],
    /* Uma nota pode mudar de pasta: ver repararMovimentos. */
    movimentos: [
      { conteineres: ["anotacoes.soltas", "anotacoes.pastas.notas"] },
    ],
    /* A progressão personalizada separa, antes de casar as folhas, o que
       cada aquisição escreveu do ajuste à mão (js/progressao.js). */
    preparar: function (base, local, servidor) {
      /* Primeiro os nomes: as fórmulas das três versões passam a citar os
         atributos pelos nomes que vão ficar (js/testes-universais.js). */
      var T = global.RAMATestes, P = global.RAMAProgressao;
      var n = T && T.prepararMescla ? T.prepararMescla(base, local, servidor, function () {
        function so(f) { var x = {}; if (f && f.atributos) x.atributos = f.atributos; if (f && f.progressao) x.progressao = f.progressao; return x; }
        return mesclar(so(base), so(local), so(servidor), { listas: ESQUEMA_FICHA.listas, ignorar: ESQUEMA_FICHA.ignorar }).estado;
      }) : null;
      if (n) { base = n.base; local = n.local; servidor = n.servidor; }
      var p = P ? P.prepararMescla(base, local, servidor) : null;
      if (!n) return p;
      return { base: base, original: local, local: p ? p.local : local, servidor: p ? p.servidor : servidor, avisos: p ? p.avisos : [], contexto: n };
    },
    /* Os nomes que se repetiram e as fórmulas que ficaram sem o atributo
       delas: a pergunta é de js/paginas/ficha-referencias.js. */
    pendencias: function (mesclado, nomes) { return nomes ? global.RAMATestes.pendenciasDaMescla(mesclado, nomes) : null; },
    resolver: function (mesclado, nomes, p, o) { return global.RAMAReferencias ? global.RAMAReferencias.resolver(mesclado, nomes, p, o) : Promise.resolve(null); },
    /* E confere, já mesclada, cada aquisição que só esta aba tem. */
    finalizar: function (mesclado, base, local, servidor, nomes) {
      var avisos = [], reconferir = [];
      var perdidas = nomes ? global.RAMATestes.finalizarMescla(mesclado, nomes) : [];
      if (perdidas.length) avisos = perdidas.slice(0, 4).map(global.RAMATestes.explicarPerdida).concat(["Confira antes de rolar."]);
      [global.RAMAProgressao, global.RAMAHdA].forEach(function (m, i) {
        var f = m ? (i === 0 ? m.validarMescla(mesclado, base, local, servidor) : m.validarMesclaDaFicha(mesclado, base, local, servidor)) : null;
        if (f) { avisos = avisos.concat(f.avisos || []); reconferir = reconferir.concat(f.reconferir || []); }
      });
      return avisos.length || reconferir.length ? { avisos: avisos, reconferir: reconferir, perdidas: perdidas } : null;
    },
    /* Carimbos de tempo mudam em toda gravação e não são decisão de
       ninguém: perguntar sobre eles seria ruído puro. */
    /* hda.operacoes: os opId que já valeram na ficha. Fica o do servidor
       e a validação de Hora de Aventura junta os desta aba (união). */
    ignorar: ["atualizadoEm", "schemaVersion", "hda.operacoes"],
    rotulos: {
      aliados: "Aliados", criatura: "Criatura", imagem: "Imagem", modulos: "Módulos",
      progressao: "Progressão", eixos: "Eixos", etapas: "Etapas", melhorias: "Melhorias", contadores: "Contadores",
      aquisicoes: "Aquisições", lancamentos: "Lançamentos", escolhidas: "Alternativas escolhidas", distribuicao: "Pontos distribuídos",
      aparencia: "Tema da ficha", valores: "Cores do tema",
      nome: "Nome", classe: "Classe", origem: "Origem", campanhaId: "Campanha",
      valor: "Valor", dado: "Dado", sigla: "Sigla",
      atual: "Atual", maximo: "Máximo",
      bonus: "Bônus", bonusTemporario: "Bônus temporário", atributoId: "Atributo vinculado",
      formula: "Fórmula dos dados", contagem: "Como os dados contam",
      paiId: "Perícia principal", modos: "O que herda", ramos: "Blocos da regra", condicao: "Condição",
      testes: "Regras dos testes", padroes: "Padrões", campos: "Campos auxiliares", todas: "Vale para todas as perícias",
      semPadroes: "Padrões dispensados", semRegras: "Regras dispensadas", dadosExtras: "Dados extras",
      dt: "DT", esquiva: "Esquiva", bloqueio: "Bloqueio", resistencia: "Resistência",
      peso: "Peso", limite: "Limite de peso", dano: "Dano", danoExtra: "Dano extra",
      critico: "Crítico", multiplicador: "Multiplicador", defesa: "Defesa",
      reducaoPeso: "Redução de peso", periciaId: "Perícia de ataque",
      titulo: "Título", conteudo: "Conteúdo", descricao: "Descrição",
      circulo: "Círculo", alcance: "Alcance", duracao: "Duração",
      alvo: "Alvo", efeito: "Efeito", versoes: "Versões",
      quantidade: "Quantidade", espacos: "Espaços", capacidade: "Capacidade",
      escolhas: "Escolhas de progressão", afinidade: "Afinidade", elemento: "Elemento",
      registrosDeRitual: "Rituais aprendidos fora da progressão", ritualId: "Ritual", nota: "Nota",
      confirmado: "Estudo confirmado",
      nomeOutro: "Elemento Homebrew", adiada: "Afinidade adiada", aplicar: "Aplicar regras de patente",
      limites: "Limites por categoria", opcoes: "Opções da escolha", etapa: "Etapa",
      personalizacoes: "Habilidades personalizadas", excluidas: "Habilidades oficiais excluídas",
      organizacao: "Ordem das listas", modo: "Ordem de exibição", regras: "Ordem das habilidades das regras",
      bonusExtra: "Bônus extra", bloqueio: "Bloqueio", esquiva: "Esquiva",
      periciasAjustes: "Ajustes das perícias", extra: "Bônus extra", atributo: "Atributo",
      adicionadoEm: "Adicionado em", aquisicao: "Aquisição", efeitos: "Efeitos automáticos",
      etiqueta: "Etiqueta", texto: "Texto", cor: "Cor", negrito: "Negrito",
      condicoes: "Condições", morrendo: "Morrendo", enlouquecendo: "Enlouquecendo", inconsciente: "Inconsciente",
      perturbado: "Perturbado", ativa: "Condição ativa",
      eventos: "Turnos contados", descartados: "Turnos descartados", cena: "Cena",
      integrarCombate: "Contar pelos turnos do combate",
      encerrado: "Encerramento", imunidades: "Imunidades", modificadores: "Modificadores", restricoes: "Restrições",
      contagem: "Contagem de munição", carregada: "Munição carregada", retiradas: "Munição gasta da reserva",
      porPacote: "Ataques por pacote", municao: "Munição associada", consumos: "Registro de consumo",
      componentes: "Componentes ritualísticos", tem: "Tem componentes", porUso: "Gasto por uso", unidade: "Unidade",
      consequencia: "Consequência combinada", pd: "Pontos de determinação", criterios: "Critérios dos rituais",
      lugares: "Pastas das habilidades das regras", pericias: "Perícias",
    },
  };

  global.RAMASync = {
    mesclar: mesclar,
    aplicarEscolhas: aplicarEscolhas,
    abrirConflito: abrirConflito,
    decidir: decidir,
    paraGente: paraGente,
    ESQUEMA_FICHA: ESQUEMA_FICHA,
  };
})(window);
