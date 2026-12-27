/* =====================================================================
   R.A.M.A. — validação
   ---------------------------------------------------------------------
   Um lugar só para dizer se um valor serve. As telas chamam daqui e
   mostram a mensagem que vem junto; nenhum campo depende apenas de
   min/max no HTML, que o navegador aplica de forma desigual e que
   qualquer pessoa contorna abrindo o console.

   Isto NÃO substitui a validação do servidor. O Apps Script confere de
   novo tudo o que importa, porque o frontend inteiro é território de
   quem usa. O que existe aqui é para avisar cedo e com clareza — não
   para proteger o banco.

   Todo validador devolve a mesma forma:
       { ok: true,  valor: <valor já convertido> }
       { ok: false, erro: "codigo", mensagem: "frase para a tela" }
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var D = global.RAMADados;
  var F = global.RAMAFicha;

  function bom(valor) { return { ok: true, valor: valor }; }
  function ruim(erro, mensagem) { return { ok: false, erro: erro, mensagem: mensagem }; }

  /* =================================================================
     PRIMITIVOS
     ================================================================= */

  function id(valor) {
    var v = U.aparar(valor, 80);
    if (!v) return ruim("vazio", "Identificador em branco.");
    if (!/^[A-Za-z0-9_-]{4,80}$/.test(v)) return ruim("formato", "Identificador com caracteres inesperados.");
    return bom(v);
  }

  function nome(valor, limite) {
    var v = U.aparar(valor, limite || 80);
    if (!v) return ruim("vazio", "Informe um nome.");
    return bom(v);
  }

  function inteiroEntre(valor, minimo, maximo, rotulo) {
    var texto = U.texto(valor).trim();
    if (texto === "") return bom(0);
    if (!/^[+-]?\d+$/.test(texto)) {
      return ruim("nao_inteiro", (rotulo || "O valor") + " precisa ser um número inteiro.");
    }
    var n = parseInt(texto, 10);
    if (n < minimo) return ruim("baixo", (rotulo || "O valor") + " não pode ser menor que " + minimo + ".");
    if (n > maximo) return ruim("alto", (rotulo || "O valor") + " não pode ser maior que " + maximo + ".");
    return bom(n);
  }

  /* =================================================================
     DADOS E COMBATE
     ================================================================= */

  var MOTIVOS_DADO = {
    vazio: "Informe uma expressão de dado, como 2d20.",
    formato: "Formato inválido. Use NdX, por exemplo 1d20, 3d6 ou -2d20.",
    quantidade: "A quantidade de dados precisa ser um inteiro positivo.",
    faces: "O número de faces precisa ser um inteiro positivo.",
    quantidade_alta: "São dados demais numa rolagem só (máximo " + (D ? D.MAX_QUANTIDADE : 100) + ").",
    faces_altas: "São faces demais para um dado (máximo " + (D ? D.MAX_FACES : 1000) + ").",
  };

  function dado(valor) {
    var a = D.analisar(valor);
    if (!a.ok) return ruim(a.erro, MOTIVOS_DADO[a.erro] || MOTIVOS_DADO.formato);
    return bom(a.expressao);
  }

  /* Dado que pode ficar em branco — o dano de um item que ainda não foi
     configurado, por exemplo. Vazio passa; errado, não. */
  function dadoOpcional(valor) {
    if (U.aparar(valor) === "") return bom("");
    return dado(valor);
  }

  /* A margem de crítico é a face a partir da qual o golpe é crítico.
     Zero significa "esta arma não critica" e é um valor legítimo. */
  function critico(valor) {
    return inteiroEntre(valor, 0, 1000, "A margem de crítico");
  }

  function multiplicador(valor) {
    var r = inteiroEntre(valor, 1, 10, "O multiplicador");
    if (!r.ok) return r;
    if (r.valor < 1) return ruim("baixo", "O multiplicador precisa ser pelo menos 1.");
    return r;
  }

  function peso(valor) {
    var texto = U.texto(valor).trim().replace(",", ".");
    if (texto === "") return bom(0);
    if (!/^\d+(\.\d{1,2})?$/.test(texto)) {
      return ruim("formato", "O peso aceita números positivos, com até duas casas.");
    }
    var n = parseFloat(texto);
    if (n < 0) return ruim("negativo", "O peso não pode ser negativo.");
    if (n > 100000) return ruim("alto", "Peso alto demais.");
    return bom(Math.round(n * 100) / 100);
  }

  function bonus(valor) { return inteiroEntre(valor, -999, 999, "O bônus"); }

  function valorDeAtributo(valor) { return inteiroEntre(valor, -99, 999, "O valor"); }

  function valorDeStatus(valor) { return inteiroEntre(valor, -9999, 999999, "O valor"); }

  /* =================================================================
     REGISTROS INTEIROS
     -----------------------------------------------------------------
     Devolvem a lista de problemas em vez de parar no primeiro: quem
     preencheu um formulário quer ver tudo o que falta de uma vez.
     ================================================================= */

  function pericia(p) {
    var problemas = [];
    if (!U.aparar(p && p.nome)) problemas.push("A perícia precisa de um nome.");
    var formula = p && typeof p.formula === "string" ? p.formula.trim() : "";
    /* Uma subperícia pode herdar o atributo da principal, e um padrão pode
       trazer a fórmula. */
    if (!p || (!p.atributoId && !formula && !p.paiId && !(Array.isArray(p.padroes) && p.padroes.length))) problemas.push("Escolha o atributo vinculado ou escreva uma fórmula.");
    if (formula && global.RAMADados && global.RAMADados.lerFormula) {
      var lida = global.RAMADados.lerFormula(formula);
      if (!lida.ok) problemas.push("Fórmula: " + lida.mensagem);
      else if (!lida.dados) problemas.push("Fórmula: precisa ter pelo menos um dado (por exemplo, 1d20).");
    }

    var b = bonus(p && p.bonus);
    if (!b.ok) problemas.push(b.mensagem);

    (((p && p.dadosExtras) || [])).forEach(function (m, i) {
      var d = dado(m && m.dado);
      if (!d.ok) problemas.push("Dado extra " + (i + 1) + ": " + d.mensagem);
    });

    return problemas.length ? { ok: false, erro: "invalido", problemas: problemas } : bom(p);
  }

  function arma(a) {
    var problemas = [];
    if (!U.aparar(a && a.nome)) problemas.push("A arma precisa de um nome.");

    var d = dadoOpcional(a && a.dano);
    if (!d.ok) problemas.push("Dano: " + d.mensagem);

    var pe = peso(a && a.peso);
    if (!pe.ok) problemas.push("Peso: " + pe.mensagem);

    var c = critico(a && a.critico);
    if (!c.ok) problemas.push(c.mensagem);

    var m = multiplicador(a && a.multiplicador);
    if (!m.ok) problemas.push(m.mensagem);

    /* Dano extra aceita número ou expressão de dado. Só recusa o que
       não é nenhum dos dois. */
    var extra = U.aparar(a && a.danoExtra);
    if (extra && !/^[+-]?\d+$/.test(extra) && !D.valida(extra)) {
      problemas.push("Dano extra: use um número (como 4) ou uma expressão de dado (como 1d6).");
    }

    return problemas.length ? { ok: false, erro: "invalido", problemas: problemas } : bom(a);
  }

  function item(i) {
    if (!i || typeof i !== "object") return ruim("vazio", "Item sem conteúdo.");
    if (i.tipo === "arma") return arma(i);

    var problemas = [];
    if (!U.aparar(i.nome)) problemas.push("O item precisa de um nome.");

    if (i.tipo === "mochila") {
      var r = peso(i.reducaoPeso);
      if (!r.ok) problemas.push("Redução de peso: " + r.mensagem);
    } else {
      var pe = peso(i.peso);
      if (!pe.ok) problemas.push("Peso: " + pe.mensagem);
    }

    if (i.tipo === "armadura") {
      var d = inteiroEntre(i.defesa, -999, 999, "A defesa");
      if (!d.ok) problemas.push(d.mensagem);
    }

    return problemas.length ? { ok: false, erro: "invalido", problemas: problemas } : bom(i);
  }

  function personagem(f) {
    var problemas = [];
    if (!f || typeof f !== "object") return ruim("vazio", "Ficha sem conteúdo.");
    if (!U.aparar(f.nome)) problemas.push("O personagem precisa de um nome.");
    if (!Array.isArray(f.atributos) || !f.atributos.length) problemas.push("A ficha precisa de pelo menos um atributo.");

    (f.atributos || []).forEach(function (a) {
      var nomeA = a && a.nome ? a.nome : "?";
      var d = dado(a && a.dado);
      if (!d.ok) problemas.push("Atributo " + nomeA + ": " + d.mensagem);
      var formulaA = a && typeof a.formula === "string" ? a.formula.trim() : "";
      if (formulaA && global.RAMADados && global.RAMADados.lerFormula) {
        var lidaA = global.RAMADados.lerFormula(formulaA);
        if (!lidaA.ok) problemas.push("Atributo " + nomeA + ", fórmula: " + lidaA.mensagem);
        else if (!lidaA.dados) problemas.push("Atributo " + nomeA + ", fórmula: precisa ter pelo menos um dado (por exemplo, 1d20).");
      }
    });

    (f.pericias || []).forEach(function (p) {
      var r = pericia(p);
      if (!r.ok) problemas.push.apply(problemas, r.problemas);
    });

    ((f.inventario && f.inventario.itens) || []).forEach(function (i) {
      var r = item(i);
      if (!r.ok) problemas.push.apply(problemas, r.problemas || [r.mensagem]);
    });

    return problemas.length ? { ok: false, erro: "invalido", problemas: problemas } : bom(f);
  }

  function homebrew(h) {
    var problemas = [];
    if (!h || typeof h !== "object") return ruim("vazio", "Registro sem conteúdo.");
    if (!U.aparar(h.nome)) problemas.push("O registro precisa de um nome.");
    if (F.TIPOS_ITEM.indexOf(h.tipo) < 0) problemas.push("Tipo desconhecido.");
    var r = item(h);
    if (!r.ok) problemas.push.apply(problemas, r.problemas || []);
    return problemas.length ? { ok: false, erro: "invalido", problemas: problemas } : bom(h);
  }

  /* =================================================================
     IMPORTAÇÃO
     -----------------------------------------------------------------
     O arquivo importado vem de fora e não merece confiança nenhuma.
     Três coisas acontecem aqui, nesta ordem:

       1. conferir que é mesmo um arquivo do R.A.M.A., do tipo certo e
          de uma versão que este sistema entende;
       2. ARRANCAR o que não pode vir de fora — dono, identificadores e
          qualquer coisa parecida com credencial. Um arquivo que
          declara ownerId estaria tentando escrever no arquivo de
          outra pessoa;
       3. deixar a estrutura passar pela normalização, que já sabe
          consertar o que dá e descartar o que não dá.

     O servidor faz a mesma coisa de novo. Isto aqui é para a prévia
     mostrar a verdade, não para ser a barreira.
     ================================================================= */

  /* Um tipo por FORMA de dado. Criatura e habilidade não cabem em
     "homebrew-item": passá-las pela normalização de item transformaria
     uma criatura num item com nome e peso, perdendo status, atributos,
     perícias e ataques em silêncio. */
  var TIPOS_IMPORTACAO = ["personagem", "homebrew-item", "homebrew-criatura", "homebrew-habilidade", "homebrew-estrutural"];

  /* Descobre o tipo de exportação a partir do registro. */
  function tipoDeExportacao(registro) {
    if (!registro || !registro.tipo) return "homebrew-item";
    if (registro.tipo === "criatura") return "homebrew-criatura";
    /* v9.7: uma habilidade de sistema (com modelo) também é habilidade. */
    if (registro.tipo === "habilidade" || (registro.modelo && registro.modelo.grupo === "habilidade")) return "homebrew-habilidade";
    /* v9.8: classe e elemento (tipos estruturais). */
    if (registro.modelo && registro.modelo.grupo === "estrutural") return "homebrew-estrutural";
    return "homebrew-item";
  }

  /* Nada com estes nomes atravessa a importação, em nenhum nível. */
  var CAMPOS_PROIBIDOS = [
    "ownerId", "userId", "usuarioId", "dono",
    "token", "tokenHash", "sessao", "session",
    "senha", "hashSenha", "salt", "segredo",
    "rev", "id",
  ];

  function limparProibidos(valor, profundidade) {
    if (profundidade > 20) return null;
    if (Array.isArray(valor)) {
      return valor.map(function (v) { return limparProibidos(v, profundidade + 1); });
    }
    if (valor && typeof valor === "object") {
      var saida = {};
      Object.keys(valor).forEach(function (k) {
        if (CAMPOS_PROIBIDOS.indexOf(k) >= 0) return;
        saida[k] = limparProibidos(valor[k], profundidade + 1);
      });
      return saida;
    }
    return valor;
  }

  /* Uma ficha de arquivo é independente: não diz de que campanha a outra
     era. Vale ao exportar e ao importar, porque os arquivos de antes dizem,
     e o servidor aceitaria o vínculo de quem participa da campanha. Criar
     uma ficha escolhendo a campanha não passa por aqui. */
  function semCampanha(dados) {
    delete dados.campanhaId;
    var h = dados.ordem && dados.ordem.hexatombe;
    if (h && typeof h === "object") delete h.campanhaId;
    return dados;
  }

  /* =================================================================
     O VÍNCULO DE RITUAL ATRAVESSANDO A IMPORTAÇÃO
     -----------------------------------------------------------------
     Uma concessão de progressão aponta para um ritual da ficha pelo ID
     dele, e exportar apaga todos os ids — ninguém leva a identidade de
     uma ficha para outra. Sem a travessia abaixo, um ocultista
     importado abriria com os rituais na ficha e todas as concessões
     pendentes, como se nunca tivesse aprendido nada.

     A travessia é por POSIÇÃO: ao exportar, cada vínculo anota em que
     lugar da lista o ritual está; ao importar, a posição vira o id novo
     daquele ritual.

     E ela só é aceita quando o ritual daquela posição AINDA é o mesmo:
     mesma origem de catálogo e mesmo nome. Um arquivo editado à mão que
     embaralhe a lista não ganha um vínculo errado — ganha nenhum, e a
     concessão volta a ficar pendente, com os rituais do lado. Vínculo
     faltando quem joga resolve; vínculo errado mentiria sobre de onde o
     ritual veio.
     ================================================================= */

  var MARCA_POSICAO = "_pos";

  /* Uma cópia da ficha com cada vínculo de ritual marcado com a posição
     dele na lista. Só é chamada ao exportar. */
  function comPosicoesDeRitual(ficha) {
    return comConsumoPortavel(comApresentacaoPortavel(comPosicoesDosRituais(ficha)));
  }

  /* =================================================================
     O QUE MAIS PRECISA ATRAVESSAR (v2.19)
     -----------------------------------------------------------------
     · As habilidades das regras que a pessoa pôs numa pasta guardam o
       id da pasta (`organizacao.habilidades.lugares` e `ordem`). A
       importação troca o id de toda pasta — então a pasta vai como
       CAMINHO na árvore ("#arv:0.2": a terceira coisa da primeira), que
       a importação refaz com o id novo. A árvore atravessa com a mesma
       forma, e o caminho continua certo.
     · Os inícios de turno das condições têm `id`, e `id` não atravessa.
       Eles vão como `evento` e voltam a ser `id` antes da normalização —
       sem isso, um personagem importado morrendo "2 de 3" voltaria "0
       de 3".
     ================================================================= */

  var PREFIXO_ARVORE = "#arv:";

  function caminhosDaArvore(arvore) {
    var porId = {};
    var porCaminho = {};
    (function andar(filhos, prefixo, prof) {
      if (prof > 12) return;
      (Array.isArray(filhos) ? filhos : []).forEach(function (no, i) {
        if (!no || typeof no !== "object") return;
        var caminho = prefixo ? prefixo + "." + i : String(i);
        if (typeof no.id === "string" && no.id) {
          porId[no.id] = caminho;
          porCaminho[caminho] = no.id;
        }
        if (Array.isArray(no.filhos)) andar(no.filhos, caminho, prof + 1);
      });
    })(arvore && arvore.filhos, "", 0);
    return { porId: porId, porCaminho: porCaminho };
  }

  function trocarIdsDaApresentacao(org, trocar) {
    if (!org || typeof org !== "object") return;
    if (org.lugares && typeof org.lugares === "object") {
      Object.keys(org.lugares).forEach(function (aq) {
        var novo = trocar(org.lugares[aq]);
        if (novo) org.lugares[aq] = novo; else delete org.lugares[aq];
      });
    }
    if (org.ordem && typeof org.ordem === "object") {
      var nova = {};
      Object.keys(org.ordem).forEach(function (conteiner) {
        var chave = conteiner === "*" ? "*" : trocar(conteiner);
        if (!chave || !Array.isArray(org.ordem[conteiner])) return;
        nova[chave] = org.ordem[conteiner].map(function (k) {
          if (typeof k !== "string" || k.indexOf("n:") !== 0) return k;
          var id = trocar(k.slice(2));
          return id ? "n:" + id : null;
        }).filter(Boolean);
      });
      org.ordem = nova;
    }
  }

  function comApresentacaoPortavel(ficha) {
    var org = ficha && ficha.ordem && ficha.ordem.organizacao ? ficha.ordem.organizacao.habilidades : null;
    var cond = ficha && ficha.ordem ? ficha.ordem.condicoes : null;
    var temLugares = org && ((org.lugares && Object.keys(org.lugares).length) || (org.ordem && Object.keys(org.ordem).length));
    if (!temLugares && !(cond && typeof cond === "object")) return ficha;

    var copia = JSON.parse(JSON.stringify(ficha));
    if (temLugares) {
      var mapa = caminhosDaArvore(copia.habilidades).porId;
      trocarIdsDaApresentacao(copia.ordem.organizacao.habilidades, function (id) {
        return mapa[id] !== undefined ? PREFIXO_ARVORE + mapa[id] : "";
      });
    }
    percorrerEventos(copia.ordem.condicoes, function (e) {
      if (typeof e.id === "string") { e.evento = e.id; delete e.id; }
    });
    return copia;
  }

  /* Os turnos contados de Morrendo, Enlouquecendo e de cada condição ou
     efeito aplicado (v2.20). O id do evento É o turno ("cb:combate:
     rodada:participante") — sem ele, o mesmo turno contaria de novo. */
  function percorrerEventos(cond, fn) {
    if (!cond || typeof cond !== "object") return;
    var listas = [cond.morrendo, cond.enlouquecendo];
    if (Array.isArray(cond.efeitos)) listas = listas.concat(cond.efeitos);
    listas.forEach(function (r) {
      if (r && Array.isArray(r.eventos)) r.eventos.forEach(function (e) { if (e && typeof e === "object") fn(e); });
    });
  }

  /* =================================================================
     O QUE ATRAVESSA DO CONSUMO E DOS EFEITOS (v2.20)
     -----------------------------------------------------------------
     · Cada condição ou efeito aplicado é uma instância com id, e o
       registro de consumo também: o id vai como `efeito`/`registro` e
       volta a ser id ao importar. Sem ele a normalização descartaria a
       instância inteira.
     · Os componentes da mesa (extras) idem, como `extra`.
     · A munição associada a uma arma aponta para o item de munição pelo
       id — que a importação troca. Ela atravessa por POSIÇÃO no
       inventário ("#pos:N"), e só é aceita se aquele item ainda for
       munição.
     ================================================================= */

  function comConsumoPortavel(ficha) {
    var o = ficha && ficha.ordem;
    var itens = ficha && ficha.inventario && Array.isArray(ficha.inventario.itens) ? ficha.inventario.itens : [];
    var temEfeitos = o && o.condicoes && Array.isArray(o.condicoes.efeitos) && o.condicoes.efeitos.length;
    var temConsumos = o && Array.isArray(o.consumos) && o.consumos.length;
    var temExtras = o && o.componentes && Array.isArray(o.componentes.extras) && o.componentes.extras.length;
    var temSacrificios = o && Array.isArray(o.sacrificios) && o.sacrificios.length;
    var temTrajetoria = o && Array.isArray(o.trajetoria) && o.trajetoria.length;
    var temVinculo = itens.some(function (i) { return i && i.ordem && i.ordem.contagem && i.ordem.contagem.municao; });
    if (!temEfeitos && !temConsumos && !temExtras && !temVinculo && !temSacrificios && !temTrajetoria) return ficha;

    var copia = JSON.parse(JSON.stringify(ficha));
    function guardar(lista, campo) {
      (Array.isArray(lista) ? lista : []).forEach(function (x) {
        if (x && typeof x === "object" && typeof x.id === "string") { x[campo] = x.id; delete x.id; }
      });
    }
    if (temEfeitos) guardar(copia.ordem.condicoes.efeitos, "efeito");
    if (temConsumos) guardar(copia.ordem.consumos, "registro");
    if (temExtras) guardar(copia.ordem.componentes.extras, "extra");
    if (temSacrificios) guardar(copia.ordem.sacrificios, "sacrificio");
    if (temTrajetoria) guardar(copia.ordem.trajetoria, "transicao");
    if (temVinculo) {
      var posicao = {};
      copia.inventario.itens.forEach(function (i, n) { if (i && typeof i.id === "string") posicao[i.id] = n; });
      copia.inventario.itens.forEach(function (i) {
        var c = i && i.ordem && i.ordem.contagem;
        if (!c || !c.municao) return;
        if (posicao[c.municao] !== undefined) c.municao = PREFIXO_POSICAO + posicao[c.municao];
        else delete c.municao;
      });
    }
    return copia;
  }

  /* =================================================================
     ARQUIVOS SECRETOS 6 (v5.3) ATRAVESSANDO A EXPORTAÇÃO
     -----------------------------------------------------------------
     Os registros do bloco `arquivo6` (afecções, marca do Salto de Dados,
     usos, ocorrências…) casam pelo id — e a exportação apaga todo `id`.
     Eles atravessam como `ref6` e voltam a ser id na importação. A
     associação da Evolução Modular (`associadoDe`, o id de outra
     escolha) atravessa pela POSIÇÃO da escolha de origem, porque as
     escolhas ganham ids novos ao importar.
     ================================================================= */

  function trocarChave(valor, de, para, profundidade) {
    if ((profundidade || 0) > 8 || !valor || typeof valor !== "object") return;
    if (Array.isArray(valor)) { valor.forEach(function (v) { trocarChave(v, de, para, (profundidade || 0) + 1); }); return; }
    if (typeof valor[de] === "string") { valor[para] = valor[de]; delete valor[de]; }
    Object.keys(valor).forEach(function (k) { trocarChave(valor[k], de, para, (profundidade || 0) + 1); });
  }

  function comArquivo6Portavel(ficha) {
    var o = ficha && ficha.ordem;
    var temA6 = o && o.arquivo6 && typeof o.arquivo6 === "object";
    var temAssoc = o && Array.isArray(o.escolhas) && o.escolhas.some(function (r) { return r && r.associadoDe; });
    if (!temA6 && !temAssoc) return ficha;
    var copia = JSON.parse(JSON.stringify(ficha));
    if (temA6) trocarChave(copia.ordem.arquivo6, "id", "ref6", 0);
    if (temAssoc) {
      var pos = {};
      copia.ordem.escolhas.forEach(function (r, i) { if (r && r.id) pos[r.id] = i; });
      copia.ordem.escolhas.forEach(function (r) {
        if (!r || !r.associadoDe) return;
        if (pos[r.associadoDe] !== undefined) r.associadoDe = PREFIXO_POSICAO + pos[r.associadoDe];
        else delete r.associadoDe;
      });
    }
    return copia;
  }

  /* Arquivos Secretos 7 (v6.5): o mesmo caminho, com `ref7`. As
     referências internas (corpoId, efeitoId) são VALORES e atravessam
     sem mudança. */
  function comArquivo7Portavel(ficha) {
    var o = ficha && ficha.ordem;
    if (!o || !o.arquivo7 || typeof o.arquivo7 !== "object") return ficha;
    var copia = JSON.parse(JSON.stringify(ficha));
    trocarChave(copia.ordem.arquivo7, "id", "ref7", 0);
    return copia;
  }
  function devolverArquivo7(dados) {
    var o = dados && dados.ordem;
    if (o && o.arquivo7 && typeof o.arquivo7 === "object") trocarChave(o.arquivo7, "ref7", "id", 0);
  }

  /* Arquivos Secretos 9 (v6.9): os planos da Tática de Abordagem, com
     `ref9`. Os ids de operação (opId) atravessam sem mudança. */
  function comArquivo9Portavel(ficha) {
    var o = ficha && ficha.ordem;
    if (!o || !o.arquivo9 || typeof o.arquivo9 !== "object") return ficha;
    var copia = JSON.parse(JSON.stringify(ficha));
    trocarChave(copia.ordem.arquivo9, "id", "ref9", 0);
    return copia;
  }
  function devolverArquivo9(dados) {
    var o = dados && dados.ordem;
    if (o && o.arquivo9 && typeof o.arquivo9 === "object") trocarChave(o.arquivo9, "ref9", "id", 0);
  }

  function devolverArquivo6(dados) {
    var o = dados && dados.ordem;
    if (!o) return;
    if (o.arquivo6 && typeof o.arquivo6 === "object") trocarChave(o.arquivo6, "ref6", "id", 0);
    if (Array.isArray(o.escolhas) && o.escolhas.some(function (r) { return r && typeof r.associadoDe === "string"; })) {
      o.escolhas.forEach(function (r) { if (r && typeof r === "object" && !r.id) r.id = U.uuid(); });
      o.escolhas.forEach(function (r) {
        if (!r || typeof r.associadoDe !== "string") return;
        var m = r.associadoDe.indexOf(PREFIXO_POSICAO) === 0 ? o.escolhas[parseInt(r.associadoDe.slice(PREFIXO_POSICAO.length), 10)] : null;
        if (m && m.id && m !== r) r.associadoDe = m.id;
        else delete r.associadoDe;
      });
    }
  }

  /* Antes de normalizar o que veio do arquivo: `evento`, `efeito`,
     `registro` e `extra` voltam a ser `id`. */
  function devolverIdsDosEventos(dados) {
    var o = dados && dados.ordem;
    function devolver(lista, campo) {
      (Array.isArray(lista) ? lista : []).forEach(function (x) {
        if (x && typeof x === "object" && typeof x[campo] === "string") { x.id = x[campo]; delete x[campo]; }
      });
    }
    if (o && o.condicoes && typeof o.condicoes === "object") devolver(o.condicoes.efeitos, "efeito");
    if (o) devolver(o.consumos, "registro");
    if (o && o.componentes && typeof o.componentes === "object") devolver(o.componentes.extras, "extra");
    if (o) devolver(o.sacrificios, "sacrificio");
    if (o) devolver(o.trajetoria, "transicao");
    percorrerEventos(o ? o.condicoes : null, function (e) {
      if (typeof e.evento === "string") { e.id = e.evento; delete e.evento; }
    });
  }

  /* Depois de normalizar: "#pos:N" vira o id novo do item de munição. */
  function refazerMunicao(ficha) {
    var itens = ficha && ficha.inventario && Array.isArray(ficha.inventario.itens) ? ficha.inventario.itens : [];
    var CS = global.RAMAOrdemConsumo;
    itens.forEach(function (i) {
      var c = i && i.ordem && i.ordem.contagem;
      if (!c || typeof c.municao !== "string" || c.municao.indexOf(PREFIXO_POSICAO) !== 0) return;
      var alvo = itens[parseInt(c.municao.slice(PREFIXO_POSICAO.length), 10)];
      if (alvo && alvo.id && (!CS || CS.ehMunicao(alvo))) c.municao = alvo.id;
      else delete c.municao;
    });
  }

  /* Depois de normalizar: o caminho na árvore vira o id novo da pasta. */
  function refazerApresentacao(ficha) {
    var org = ficha && ficha.ordem && ficha.ordem.organizacao ? ficha.ordem.organizacao.habilidades : null;
    if (!org) return;
    var mapa = caminhosDaArvore(ficha.habilidades).porCaminho;
    trocarIdsDaApresentacao(org, function (valor) {
      if (typeof valor !== "string" || valor.indexOf(PREFIXO_ARVORE) !== 0) return valor;
      return mapa[valor.slice(PREFIXO_ARVORE.length)] || "";
    });
  }

  function comPosicoesDosRituais(ficha) {
    var itens = (ficha && ficha.rituais && Array.isArray(ficha.rituais.itens)) ? ficha.rituais.itens : [];
    var escolhas = (ficha && ficha.ordem && Array.isArray(ficha.ordem.escolhas)) ? ficha.ordem.escolhas : [];
    var registros = (ficha && ficha.ordem && Array.isArray(ficha.ordem.registrosDeRitual)) ? ficha.ordem.registrosDeRitual : [];
    if (!itens.length || (!escolhas.length && !registros.length)) return ficha;

    var mapa = {};
    itens.forEach(function (r, i) {
      if (r && typeof r === "object" && typeof r.id === "string" && r.id) mapa[r.id] = i;
    });

    var copia = JSON.parse(JSON.stringify(ficha));
    if (Array.isArray(copia.ordem.escolhas)) marcarPosicoes(copia.ordem.escolhas, mapa, 0);
    /* Os registros de estudo e da mesa apontam para o ritual por
       `ritualId`, e a normalização deles não guarda campo de fora — a
       posição vai no próprio `ritualId`, como "#pos:N". */
    (Array.isArray(copia.ordem.registrosDeRitual) ? copia.ordem.registrosDeRitual : []).forEach(function (r) {
      if (r && typeof r.ritualId === "string" && mapa[r.ritualId] !== undefined) r.ritualId = PREFIXO_POSICAO + mapa[r.ritualId];
    });
    return copia;
  }

  var PREFIXO_POSICAO = "#pos:";

  function marcarPosicoes(valor, mapa, profundidade) {
    if (profundidade > 12 || !valor || typeof valor !== "object") return;
    if (Array.isArray(valor)) {
      valor.forEach(function (v) { marcarPosicoes(v, mapa, profundidade + 1); });
      return;
    }
    if (typeof valor.id === "string" && mapa[valor.id] !== undefined) valor[MARCA_POSICAO] = mapa[valor.id];
    Object.keys(valor).forEach(function (k) {
      if (k === "id") return;
      marcarPosicoes(valor[k], mapa, profundidade + 1);
    });
  }

  function refazerVinculos(ficha) {
    var itens = (ficha.rituais && Array.isArray(ficha.rituais.itens)) ? ficha.rituais.itens : [];
    var escolhas = (ficha.ordem && Array.isArray(ficha.ordem.escolhas)) ? ficha.ordem.escolhas : [];
    aplicarPosicoes(escolhas, itens, 0);
    /* Registro que não acha o ritual continua guardado, apontando para
       lugar nenhum: a ficha mostra o registro sem efeito, com o motivo,
       e quem joga decide. */
    ((ficha.ordem && Array.isArray(ficha.ordem.registrosDeRitual)) ? ficha.ordem.registrosDeRitual : []).forEach(function (r) {
      if (!r || typeof r.ritualId !== "string" || r.ritualId.indexOf(PREFIXO_POSICAO) !== 0) return;
      var pos = parseInt(r.ritualId.slice(PREFIXO_POSICAO.length), 10);
      if (mesmoRitual(itens[pos], { nome: r.nome })) r.ritualId = itens[pos].id;
    });
  }

  /* O ritual daquela posição ainda é o que o vínculo descrevia? */
  function mesmoRitual(ritual, vinculo) {
    if (!ritual || !ritual.id) return false;
    var catalogo = typeof vinculo.catalogo === "string" ? vinculo.catalogo : "";
    if (catalogo && String(ritual.origemCatalogoId || "") !== catalogo) return false;
    var nome = typeof vinculo.nome === "string" ? vinculo.nome : "";
    if (nome && String(ritual.nome || "") !== nome) return false;
    return !!(catalogo || nome);
  }

  function aplicarPosicoes(valor, itens, profundidade) {
    if (profundidade > 12 || !valor || typeof valor !== "object") return;
    if (Array.isArray(valor)) {
      valor.forEach(function (v) { aplicarPosicoes(v, itens, profundidade + 1); });
      return;
    }
    var pos = valor[MARCA_POSICAO];
    if (typeof pos === "number" && pos >= 0) {
      if (mesmoRitual(itens[pos], valor)) valor.id = itens[pos].id;
      delete valor[MARCA_POSICAO];
    }
    Object.keys(valor).forEach(function (k) {
      aplicarPosicoes(valor[k], itens, profundidade + 1);
    });
  }

  function importado(pacote) {
    if (!pacote || typeof pacote !== "object") {
      return ruim("formato", "O arquivo não contém um objeto JSON.");
    }
    if (pacote.rama !== true) {
      return ruim("nao_rama", "Este arquivo não foi gerado pelo R.A.M.A.");
    }
    if (TIPOS_IMPORTACAO.indexOf(pacote.tipo) < 0) {
      return ruim("tipo", "Tipo de arquivo desconhecido: " + U.texto(pacote.tipo || "(vazio)") + ".");
    }

    var versao = U.inteiro(pacote.versaoFormato, 0);
    var atual = (global.RAMA_CONFIG && global.RAMA_CONFIG.VERSAO_FORMATO) || 1;
    if (versao < 1) return ruim("versao", "O arquivo não informa a versão do formato.");
    if (versao > atual) {
      return ruim("versao_nova",
        "O arquivo foi gerado por uma versão mais nova do R.A.M.A. (formato " + versao + ").");
    }

    if (!pacote.dados || typeof pacote.dados !== "object" || Array.isArray(pacote.dados)) {
      return ruim("sem_dados", "O arquivo não traz dados para importar.");
    }

    var limpo = limparProibidos(pacote.dados, 0);

    if (pacote.tipo === "personagem") {
      semCampanha(limpo);
      /* O vínculo entre uma concessão de progressão e um ritual da ficha
         é por id, e a importação apaga TODOS os ids — ninguém importa a
         identidade de outra ficha. Sem a travessia abaixo, um ocultista
         importado abriria com os rituais na ficha e todas as concessões
         pendentes, como se nunca tivesse aprendido nada. */
      devolverIdsDosEventos(limpo);
      devolverArquivo6(limpo);
      devolverArquivo7(limpo);
      devolverArquivo9(limpo);
      devolverTemaDeDados(limpo);
      devolverBarganha(limpo);
      devolverTormenta20(limpo);
      devolverOrdem2(limpo);
      refazerVinculosAliados(limpo);
      var avisos = devolverReferencias(limpo);
      devolverProgressao(limpo);
      devolverMesa(limpo);
      var ficha = F.normalizarFicha(limpo);
      var v = personagem(ficha);
      if (!v.ok) return { ok: false, erro: "invalido", mensagem: "A ficha tem problemas.", problemas: v.problemas };

      refazerVinculos(ficha);
      refazerApresentacao(ficha);
      refazerMunicao(ficha);
      /* O histórico do arquivo é informação dele: o carimbo novo (quem
         importou, quando) é do servidor. */
      if (ficha.registrosDoSistema && global.RAMARegistros) ficha.registrosDoSistema = global.RAMARegistros.paraImportacao(ficha.registrosDoSistema);
      return { ok: true, tipo: "personagem", dados: ficha, avisos: avisos };
    }

    if (pacote.tipo === "homebrew-criatura") {
      /* A tela do Perfil não carrega o modelo de criatura — ela importa
         fichas e itens. Sem esta guarda, um arquivo de criatura colado
         ali estouraria com um erro que não explica nada. */
      if (!global.RAMACriaturas) {
        return ruim("tipo", "Este arquivo é uma criatura. Importe-o pela tela Homebrew.");
      }
      var criatura = global.RAMACriaturas.normalizar(limpo);
      delete criatura.id;
      /* Nasce privada, sempre. Um arquivo não publica nada na conta de
         quem importou. */
      criatura.visibilidade = "privado";
      if (!U.aparar(criatura.nome)) return ruim("invalido", "A criatura precisa de um nome.");
      return { ok: true, tipo: "homebrew-criatura", dados: criatura };
    }

    /* v9.7: Homebrew por sistema (com `modelo`): volta pelo adaptador, com
       a mesma validação do editor — sem o normalizador genérico, que
       apagaria o modelo e o bloco nativo. */
    if (limpo && limpo.modelo && typeof limpo.modelo === "object" && (pacote.tipo === "homebrew-item" || pacote.tipo === "homebrew-habilidade" || pacote.tipo === "homebrew-estrutural")) {
      if (!global.RAMAHomebrewAdaptadores) return ruim("tipo", "Este arquivo é uma criação de sistema. Importe-o pela tela Homebrew.");
      var nativo = global.RAMAHomebrewAdaptadores.deArquivo(limpo);
      if (!nativo.ok) return ruim("invalido", nativo.erro);
      return { ok: true, tipo: pacote.tipo, dados: nativo.registro };
    }

    if (pacote.tipo === "homebrew-habilidade") {
      var hab = global.RAMAHabilidades.normalizarHabilidade(limpo);
      if (!hab) return ruim("invalido", "A habilidade importada não pôde ser lida.");
      delete hab.id;
      hab.tipo = "habilidade";
      hab.visibilidade = "privado";
      hab.origemHabilidadeId = null;
      return { ok: true, tipo: "homebrew-habilidade", dados: hab };
    }

    /* homebrew-item */
    var reg = F.normalizarItem(limpo);
    if (!reg) return ruim("invalido", "O item importado não pôde ser lido.");
    delete reg.id;                       // o id nasce aqui, não vem de fora
    reg.origemHomebrewId = null;
    var vh = item(reg);
    if (!vh.ok) return { ok: false, erro: "invalido", mensagem: "O item tem problemas.", problemas: vh.problemas };
    return { ok: true, tipo: "homebrew-item", dados: reg };
  }

  /* O tema de dados da ficha (v2.40) é `aparencia.dados.id`, e a limpeza
     apaga todo `id`. Ele atravessa como `aparencia.dados.tema` e volta a
     ser id na importação. Atravessar não concede nada: o servidor só
     mantém a escolha se a conta que importa tiver o tema desbloqueado. */
  function comTemaDeDadosPortavel(ficha) {
    var d = ficha && ficha.aparencia && ficha.aparencia.dados;
    if (!d || typeof d !== "object" || !d.id) return ficha;
    var copia = JSON.parse(JSON.stringify(ficha));
    copia.aparencia.dados = { tema: String(d.id) };
    return copia;
  }
  function devolverTemaDeDados(dados) {
    var d = dados && dados.aparencia && dados.aparencia.dados;
    if (!d || typeof d !== "object") return;
    if (d.tema && /^[a-z0-9][a-z0-9-]{0,39}$/.test(String(d.tema))) dados.aparencia.dados = { id: String(d.tema) };
    else delete dados.aparencia.dados;
  }

  /* Barganha Insana (v2.41): cada conjuração é identificada pelo id —
     é ele que impede a mesma perda de contar duas vezes. Atravessa como
     `chave` e volta a ser id: uma perda pendente (com o 1d4 já rolado)
     ou resolvida continua sendo a mesma. */
  function comBarganhaPortavel(ficha) {
    var b = ficha && ficha.ordem && ficha.ordem.barganhaInsana;
    if (!b || typeof b !== "object") return ficha;
    var copia = JSON.parse(JSON.stringify(ficha));
    ["pendentes", "resolvidas"].forEach(function (k) {
      (copia.ordem.barganhaInsana[k] || []).forEach(function (r) { if (r && r.id) r.chave = String(r.id); });
    });
    return copia;
  }
  function devolverBarganha(dados) {
    var b = dados && dados.ordem && dados.ordem.barganhaInsana;
    if (!b || typeof b !== "object") return;
    ["pendentes", "resolvidas"].forEach(function (k) {
      (Array.isArray(b[k]) ? b[k] : []).forEach(function (r) { if (r && r.chave && !r.id) { r.id = String(r.chave); delete r.chave; } });
    });
  }

  /* Tormenta20 (v8.0): no bloco `tormenta20`, `id` é quase sempre
     REFERÊNCIA ao catálogo (raça, origem, divindade, magias, poderes,
     condições, escolhas de nível). Ele atravessa como `idT20`; na volta,
     as referências voltam a ser `id` e as IDENTIDADES (itens, efeitos
     ativos, engenhocas, parceiros) nascem de novo, com os vínculos entre
     elas refeitos. O registro de operações da mesa não atravessa. */
  function renomearChaveT20(v, de, para, prof) {
    if (prof > 14 || !v || typeof v !== "object") return v;
    if (Array.isArray(v)) return v.map(function (x) { return renomearChaveT20(x, de, para, prof + 1); });
    var saida = {};
    Object.keys(v).forEach(function (k) { saida[k === de ? para : k] = renomearChaveT20(v[k], de, para, prof + 1); });
    return saida;
  }
  function comTormenta20Portavel(ficha) {
    if (!ficha || !ficha.tormenta20 || typeof ficha.tormenta20 !== "object") return ficha;
    var copia = JSON.parse(JSON.stringify(ficha));
    copia.tormenta20 = renomearChaveT20(copia.tormenta20, "id", "idT20", 0);
    return copia;
  }
  function devolverTormenta20(dados) {
    if (!dados || !dados.tormenta20 || typeof dados.tormenta20 !== "object") return;
    var b = renomearChaveT20(dados.tormenta20, "idT20", "id", 0);
    var novo = function () { return U.uuid(); };
    var itens = {}, engenhocas = {};
    (b.inventario && Array.isArray(b.inventario.itens) ? b.inventario.itens : []).forEach(function (it) { if (it && typeof it === "object") { var n = novo(); if (it.id) itens[it.id] = n; it.id = n; } });
    (Array.isArray(b.engenhocas) ? b.engenhocas : []).forEach(function (g) { if (g && typeof g === "object") { var n = novo(); if (g.id) engenhocas[g.id] = n; g.id = n; } });
    (Array.isArray(b.parceiros) ? b.parceiros : []).forEach(function (p) { if (p && typeof p === "object") p.id = novo(); });
    (Array.isArray(b.ativos) ? b.ativos : []).forEach(function (a) {
      if (!a || typeof a !== "object") return;
      a.id = novo();
      if (a.alvo && itens[a.alvo]) a.alvo = itens[a.alvo];
      if (a.engenhoca && engenhocas[a.engenhoca]) { a.engenhoca = engenhocas[a.engenhoca]; a.fonte = "engenhoca:" + a.engenhoca; }
    });
    b.operacoes = [];
    dados.tormenta20 = b;
  }

  /* Ordem II (v9.0): o bloco `ordem2` atravessa quase inteiro. Não vão o
     registro de operações (é da mesa de origem), o estado local da mesa
     (testes e registro de quem jogou sem campanha) nem o vínculo de
     relação com uma ficha (o id é de outra campanha/conta); na volta,
     habilidades, itens, relações, perícias, efeitos, lesões e traumas
     nascem com ids novos. A vocação, a ocupação e as condições dizem no
     `id` a entrada do catálogo, e o arquivo não leva `id`: vão em `ref`.
     Nada é convertido de/para Ordem I. */
  function entradasDoCatalogoO2(b, de, para) {
    [b.vocacao, b.ocupacao].concat(b.estado && Array.isArray(b.estado.condicoes) ? b.estado.condicoes : []).forEach(function (x) {
      if (x && typeof x === "object" && typeof x[de] === "string") { x[para] = x[de]; delete x[de]; }
    });
  }
  function comOrdem2Portavel(ficha) {
    if (!ficha || !ficha.ordem2 || typeof ficha.ordem2 !== "object") return ficha;
    var copia = JSON.parse(JSON.stringify(ficha));
    copia.ordem2.operacoes = [];
    copia.ordem2.local = null;
    (Array.isArray(copia.ordem2.relacoes) ? copia.ordem2.relacoes : []).forEach(function (r) { if (r && typeof r === "object") r.alvoPersonagemId = ""; });
    entradasDoCatalogoO2(copia.ordem2, "id", "ref");
    return copia;
  }
  function devolverOrdem2(dados) {
    if (!dados || !dados.ordem2 || typeof dados.ordem2 !== "object") return;
    var b = dados.ordem2;
    entradasDoCatalogoO2(b, "ref", "id");
    var novo = function (x) { if (x && typeof x === "object") x.id = U.uuid(); };
    ["habilidades", "itens", "relacoes", "efeitos"].forEach(function (k) { (Array.isArray(b[k]) ? b[k] : []).forEach(novo); });
    if (b.base && Array.isArray(b.base.pericias)) b.base.pericias.forEach(novo);
    if (b.estado && typeof b.estado === "object") {
      ["lesoes", "traumas", "reservas"].forEach(function (k) { (Array.isArray(b.estado[k]) ? b.estado[k] : []).forEach(novo); });
      b.estado.pendentes = [];
    }
    (Array.isArray(b.relacoes) ? b.relacoes : []).forEach(function (r) { if (r && typeof r === "object") r.alvoPersonagemId = ""; });
    b.operacoes = [];
    b.local = null;
  }

  /* Monta o pacote de saída. A contraparte de importado(). */
  /* =================================================================
     AS REGRAS DA MESA ATRAVESSANDO O ARQUIVO (Ordem I)
     -----------------------------------------------------------------
     O arquivo reproduz os números sem a campanha: as regras dela (as
     que esta página carregou para a campanha da ficha) vão como
     operações da própria ficha, e os valores que elas tocavam passam a
     "substituir" (RAMAOrdemMesa.levarCampanha) — importado numa campanha
     com regras, nada é aplicado duas vezes. Nenhum vínculo nem permissão
     vai junto: a campanha continua decidindo quem entra nela.
     O alvo de um item ou ritual da ficha ("item:<id>:ataque", inclusive
     dentro de fórmulas e da modalidade) vai por POSIÇÃO ("item:#3:"),
     porque os ids não atravessam; a importação devolve o id novo.
     ================================================================= */

  var DA_FICHA = /(item|ritual):([A-Za-z0-9_.-]{1,80}):/g;
  var POR_POSICAO = /(item|ritual):#(\d{1,4}):/g;

  function trocarAlvosDaMesa(o, trocar) {
    o.ajustes = (Array.isArray(o.ajustes) ? o.ajustes : []).map(function (op) {
      if (!op || typeof op !== "object") return op;
      if (typeof op.alvo === "string") op.alvo = trocar(op.alvo);
      if (typeof op.formula === "string") op.formula = trocar(op.formula);
      return op;
    });
    if (o.heranca && typeof o.heranca === "object") {
      var h = {};
      Object.keys(o.heranca).forEach(function (k) { h[trocar(k)] = o.heranca[k]; });
      o.heranca = h;
    }
  }

  function comMesaPortavel(ficha) {
    var o = ficha && ficha.ordem;
    if (!o || typeof o !== "object") return ficha;
    var R = global.RAMAOrdemRegras, MS = global.RAMAOrdemMesa;
    var contexto = R && R.contextoDaMesa ? R.contextoDaMesa() : null;
    var daCampanha = contexto && contexto.regras && ficha.campanhaId && contexto.campanhaId === String(ficha.campanhaId) ? contexto.regras.operacoes : [];
    var texto = JSON.stringify([o.ajustes || [], o.heranca || {}]);
    var temDaFicha = /"(item|ritual):|\{(item|ritual):/.test(texto);
    if (!daCampanha.length && !temDaFicha) return ficha;
    var copia = JSON.parse(JSON.stringify(ficha));
    if (daCampanha.length && MS && MS.levarCampanha) MS.levarCampanha(copia.ordem, daCampanha, contexto.nome);
    var pos = { item: {}, ritual: {} };
    ((copia.inventario && Array.isArray(copia.inventario.itens)) ? copia.inventario.itens : []).forEach(function (x, i) { if (x && x.id) pos.item[x.id] = i; });
    ((copia.rituais && Array.isArray(copia.rituais.itens)) ? copia.rituais.itens : []).forEach(function (x, i) { if (x && x.id) pos.ritual[x.id] = i; });
    trocarAlvosDaMesa(copia.ordem, function (s) {
      return s.replace(DA_FICHA, function (t, tipo, idParte) { return pos[tipo][idParte] === undefined ? t : tipo + ":#" + pos[tipo][idParte] + ":"; });
    });
    return copia;
  }

  /* Depois de devolverReferencias: itens e rituais já têm id novo. */
  function devolverMesa(dados) {
    var o = dados && dados.ordem;
    if (!o || typeof o !== "object") return;
    var listas = {
      item: (dados.inventario && Array.isArray(dados.inventario.itens)) ? dados.inventario.itens : [],
      ritual: (dados.rituais && Array.isArray(dados.rituais.itens)) ? dados.rituais.itens : [],
    };
    trocarAlvosDaMesa(o, function (s) {
      return s.replace(POR_POSICAO, function (t, tipo, n) { var x = listas[tipo][Number(n)]; return x && x.id ? tipo + ":" + x.id + ":" : t; });
    });
  }

  function exportar(tipo, dados) {
    /* Numa ficha, o vínculo entre concessão e ritual vira posição antes
       de os ids irem embora. Ver "O VÍNCULO DE RITUAL ATRAVESSANDO A
       IMPORTAÇÃO", acima. */
    var preparado = tipo === "personagem" ? comOrdem2Portavel(comTormenta20Portavel(comArquivo9Portavel(comArquivo7Portavel(comArquivo6Portavel(comBarganhaPortavel(comTemaDeDadosPortavel(comReferenciasPortaveis(comProgressaoPortavel(comAliadosPortaveis(comPosicoesDeRitual(comMesaPortavel(dados))))))))))))
      : (tipo === "homebrew-criatura" ? criaturaPortavel(U.copiar(dados)) : modeloDeProgressaoPortavel(dados));
    var limpo = limparProibidos(preparado, 0);
    return {
      rama: true,
      tipo: tipo,
      versaoFormato: (global.RAMA_CONFIG && global.RAMA_CONFIG.VERSAO_FORMATO) || 1,
      geradoEm: U.agoraISO(),
      dados: tipo === "personagem" ? semCampanha(limpo) : limpo,
    };
  }

  /* O modelo de progressão do Homebrew (schema 41): os ids internos são
     referências (o contador de um eixo, a etapa de um requisito). Eles
     atravessam como `pid`; o adaptador devolve na importação. */
  function modeloDeProgressaoPortavel(dados) {
    if (!dados || !dados.modelo || dados.modelo.subtipo !== "progressao" || !dados.modelo.def) return dados;
    var copia = JSON.parse(JSON.stringify(dados));
    (function trocar(v, prof) {
      if (prof > 30 || !v || typeof v !== "object") return;
      if (Array.isArray(v)) { v.forEach(function (x) { trocar(x, prof + 1); }); return; }
      if (typeof v.id === "string") { v.pid = v.id; delete v.id; }
      Object.keys(v).forEach(function (k) { trocar(v[k], prof + 1); });
    })(copia.modelo.def, 0);
    return copia;
  }

  /* A limpeza da exportação retira IDs. Levar posições evita religar
     todas as perícias ao primeiro atributo e perder ataques vinculados. */
  /* Numa ficha de Ordem (v2.28) o id de uma parte é REFERÊNCIA: a fase
     que uma habilidade exige, o uso e o marcador da ocorrência. A
     exportação apaga todo `id`, então ele atravessa como `chave`, e a
     normalização da criatura o devolve como id. */
  function criaturaPortavel(c) {
    if (!c || c.sistema !== "ordem") return c;
    function marcar(lista) {
      (Array.isArray(lista) ? lista : []).forEach(function (x) { if (x && typeof x === "object" && x.id) x.chave = String(x.id); });
    }
    marcar(c.status);
    marcar(c.pericias);
    marcar(c.habilidades);
    marcar(c.acoes);
    (c.habilidades || []).concat(c.acoes || []).forEach(function (ef) {
      if (!ef || typeof ef !== "object") return;
      marcar(ef.ataques);
      marcar(ef.rolagens);
    });
    if (c.ordem && typeof c.ordem === "object") {
      marcar(c.ordem.estados);
      if (c.ordem.enigma) marcar(c.ordem.enigma.rolagens);
    }
    return c;
  }

  function comAliadosPortaveis(ficha) {
    var copia = U.copiar(ficha);
    (copia.aliados || []).forEach(function (a) {
      var c = a.criatura;
      if (!c) return;
      if (c.sistema === "ordem") { criaturaPortavel(c); return; }
      (c.pericias || []).forEach(function (p) {
        p.atributoId = "#aliado:" + (c.atributos || []).findIndex(function (at) { return at.id === p.atributoId; });
      });
      (c.ataques || []).forEach(function (at) {
        at.periciaId = "#aliado:" + (c.pericias || []).findIndex(function (p) { return p.id === at.periciaId; });
      });
    });
    return copia;
  }

  function refazerVinculosAliados(ficha) {
    (Array.isArray(ficha.aliados) ? ficha.aliados : []).forEach(function (a) {
      var c = a && a.criatura;
      if (!c || typeof c !== "object") return;
      var atributos = Array.isArray(c.atributos) ? c.atributos : [];
      var pericias = Array.isArray(c.pericias) ? c.pericias : [];
      atributos.forEach(function (x) { if (x && typeof x === "object") x.id = U.uuid(); });
      pericias.forEach(function (p) {
        if (!p || typeof p !== "object") return;
        p.id = U.uuid();
        var m = /^#aliado:(\d+)$/.exec(p.atributoId || "");
        if (m && atributos[Number(m[1])]) p.atributoId = atributos[Number(m[1])].id;
      });
      (Array.isArray(c.ataques) ? c.ataques : []).forEach(function (at) {
        if (!at || typeof at !== "object") return;
        var m = /^#aliado:(\d+)$/.exec(at.periciaId || "");
        at.periciaId = m && pericias[Number(m[1])] ? pericias[Number(m[1])].id : null;
      });
    });
  }

  /* =================================================================
     REFERÊNCIAS ENTRE AS PARTES DA FICHA (v2.34)
     -----------------------------------------------------------------
     A exportação apaga todo `id`. Até a 2.33 isso soltava os vínculos
     da ficha: a perícia da ficha principal voltava ligada ao primeiro
     atributo (o atributoId apontava para um id que não existia mais), e
     ataque, arma favorita ou registro que guardava o id de um item
     perdia o alvo.

     Agora, antes da limpeza, todo VALOR (ou chave de objeto) que é o id
     de uma parte — atributo, perícia, status, item do inventário,
     ritual — vira "#ref:<lista>:<posição>". Na importação, cada parte
     ganha um id novo e a referência volta a ser id. Os mecanismos mais
     antigos (_pos, #pos:, #arv:, #aliado:) continuam valendo e correm
     antes; esta é a rede para todo o resto.

     Arquivo de versão anterior (sem as referências): a perícia com o
     nome de uma perícia padrão volta para o atributo padrão dela; o que
     não dá para reconstruir vira AVISO na prévia — nunca o primeiro
     atributo em silêncio.
     ================================================================= */
  var PREFIXO_REF = "#ref:";
  var LISTAS_REF = [
    ["atributo", function (f) { return f.atributos; }],
    ["pericia", function (f) { return f.pericias; }],
    ["status", function (f) { return f.status; }],
    ["item", function (f) { return f.inventario && f.inventario.itens; }],
    ["ritual", function (f) { return f.rituais && f.rituais.itens; }],
    /* Os blocos nativos: o anel que dá um efeito (Goblins), a Convicção de um
       Pilar (Vampiro), a compra de uma proeza e a proeza de uma compra (Hora
       de Aventura). */
    ["gobItem", function (f) { return f.goblins && f.goblins.itens; }],
    ["gobCaracteristica", function (f) { return f.goblins && f.goblins.caracteristicas; }],
    ["vamConviccao", function (f) { return f.vampiro && f.vampiro.convicoes; }],
    ["hdaProeza", function (f) { return f.hda && f.hda.proezas; }],
    ["hdaCompra", function (f) { return f.hda && f.hda.xp && f.hda.xp.compras; }],
    /* Os testes da universal (schema 39): o que uma regra, um padrão ou uma
       perícia cita. As listas que moram dentro de outras vêm achatadas. */
    ["custom", function (f) { return f.camposCustomizados; }],
    ["campo", function (f) { return f.testes && f.testes.campos; }],
    ["opcao", function (f) { return achatar(f.testes && f.testes.campos, "opcoes"); }],
    ["padrao", function (f) { return f.testes && f.testes.padroes; }],
    ["regra", function (f) { return achatar(f.atributos, "regras").concat(achatar(f.pericias, "regras"), achatar(f.testes && f.testes.padroes, "regras")); }],
    /* A progressão personalizada (schema 41): os ids que ela cita — as
       partes do modelo, as aquisições e o que elas concederam (campo de
       Defesa, dado extra, habilidade). Só numa ficha com o bloco: as
       outras exportam como sempre. */
    ["defesaCampo", function (f) { return f.progressao ? f.defesa && f.defesa.campos : []; }],
    ["dadoExtra", function (f) { return f.progressao ? achatar(f.pericias, "dadosExtras") : []; }],
    ["habilidade", function (f) { return f.progressao ? nosDaArvore(f.habilidades) : []; }],
    ["progModelo", function (f) { return progressao(f).modelo ? [progressao(f).modelo] : []; }],
    ["progEixo", function (f) { return lista2(progressao(f).modelo, "eixos"); }],
    ["progRotulo", function (f) { return achatar(lista2(progressao(f).modelo, "eixos"), "rotulos"); }],
    ["progEtapa", function (f) { return achatar(lista2(progressao(f).modelo, "eixos"), "etapas"); }],
    ["progRepeticao", function (f) { return achatar(lista2(progressao(f).modelo, "eixos"), "repeticoes"); }],
    ["progContador", function (f) { return lista2(progressao(f).modelo, "contadores"); }],
    ["progMelhoria", function (f) { return lista2(progressao(f).modelo, "melhorias"); }],
    ["progGanho", function (f) { return ganhosDoModelo(progressao(f).modelo); }],
    ["progAlternativa", function (f) { return achatar(ganhosDoModelo(progressao(f).modelo), "alternativas"); }],
    ["progOpcao", function (f) { return achatar(ganhosDoModelo(progressao(f).modelo), "opcoes"); }],
    ["progAquisicao", function (f) { return lista2(progressao(f).estado, "aquisicoes"); }],
    ["progLancamento", function (f) { return lista2(progressao(f).estado, "lancamentos"); }],
    ["progArquivado", function (f) { return lista2(progressao(f).estado, "arquivados"); }],
    ["progArqAquisicao", function (f) { return achatar(lista2(progressao(f).estado, "arquivados"), "aquisicoes"); }],
    ["progArqLancamento", function (f) { return achatar(lista2(progressao(f).estado, "arquivados"), "lancamentos"); }],
  ];
  function progressao(f) { return f && f.progressao && typeof f.progressao === "object" ? f.progressao : {}; }
  function lista2(o, chave) { return o && Array.isArray(o[chave]) ? o[chave] : []; }
  function nosDaArvore(arvore) {
    var saida = [];
    (function andar(filhos, prof) {
      if (prof > 12) return;
      (Array.isArray(filhos) ? filhos : []).forEach(function (no) { if (no && typeof no === "object") { saida.push(no); andar(no.filhos, prof + 1); } });
    })(arvore && arvore.filhos, 0);
    return saida;
  }
  /* Todo ganho do modelo, na mesma ordem dos dois lados (exportar e
     importar), inclusive os de dentro das alternativas. */
  function ganhosDoModelo(m) {
    var saida = [];
    function ganhos(l) { (Array.isArray(l) ? l : []).forEach(function (g) { if (!g || typeof g !== "object") return; saida.push(g); (Array.isArray(g.alternativas) ? g.alternativas : []).forEach(function (a) { if (a) ganhos(a.ganhos); }); }); }
    lista2(m, "eixos").forEach(function (e) { if (!e) return; lista2(e, "etapas").forEach(function (x) { if (x) ganhos(x.ganhos); }); lista2(e, "repeticoes").forEach(function (x) { if (x) ganhos(x.ganhos); }); });
    lista2(m, "melhorias").forEach(function (x) { if (x) ganhos(x.ganhos); });
    return saida;
  }

  /* A referência de um ganho na aquisição ("e:<etapa>:<ganho>") junta
     dois ids num texto só, e a troca de ids só reconhece o id inteiro.
     Na exportação ela atravessa como lista ([prefixo, dono, ganho]) e
     volta a ser texto na importação, já com os ids novos. */
  function comProgressaoPortavel(ficha) {
    var est = ficha && ficha.progressao && ficha.progressao.estado;
    if (!est) return ficha;
    var copia = JSON.parse(JSON.stringify(ficha));
    /* O alvo de um ganho e o que uma aquisição concedeu guardam o id da
       parte em `id` — e a exportação apaga todo `id`. Atravessam como
       `alvoId` e `item`, já trocados pela referência portável. */
    trocarChavesDaProgressao(copia.progressao, { alvo: ["id", "alvoId"], criado: ["id", "item"] }, 0);
    function partir(aqs) {
      (Array.isArray(aqs) ? aqs : []).forEach(function (a) {
        (a && Array.isArray(a.ganhos) ? a.ganhos : []).forEach(function (g) {
          if (g && typeof g.ref === "string") { var p = g.ref.split(":"); g.ref = [p[0], p[1] || "", p.slice(2).join(":")]; }
        });
        (a && Array.isArray(a.revisoes) ? a.revisoes : []).forEach(function (r) {
          if (r && typeof r.ref === "string") { var p = r.ref.split(":"); r.ref = [p[0], p[1] || "", p.slice(2).join(":")]; }
          if (r && r.antes && typeof r.antes.ref === "string") { var q = r.antes.ref.split(":"); r.antes.ref = [q[0], q[1] || "", q.slice(2).join(":")]; }
        });
      });
    }
    partir(copia.progressao.estado.aquisicoes);
    (Array.isArray(copia.progressao.estado.arquivados) ? copia.progressao.estado.arquivados : []).forEach(function (x) { if (x) partir(x.aquisicoes); });
    return copia;
  }
  function trocarChavesDaProgressao(valor, regras, prof) {
    if (prof > 20 || !valor || typeof valor !== "object") return;
    if (Array.isArray(valor)) { valor.forEach(function (v) { trocarChavesDaProgressao(v, regras, prof + 1); }); return; }
    Object.keys(valor).forEach(function (k) {
      var v = valor[k];
      if (regras[k] && v && typeof v === "object" && !Array.isArray(v) && typeof v[regras[k][0]] === "string") {
        v[regras[k][1]] = v[regras[k][0]];
        delete v[regras[k][0]];
      }
      trocarChavesDaProgressao(v, regras, prof + 1);
    });
  }
  function devolverProgressao(dados) {
    if (dados && dados.progressao && typeof dados.progressao === "object") trocarChavesDaProgressao(dados.progressao, { alvo: ["alvoId", "id"], criado: ["item", "id"] }, 0);
    var est = dados && dados.progressao && dados.progressao.estado;
    if (!est) return;
    function juntar(aqs) {
      (Array.isArray(aqs) ? aqs : []).forEach(function (a) {
        (a && Array.isArray(a.ganhos) ? a.ganhos : []).forEach(function (g) { if (g && Array.isArray(g.ref)) g.ref = g.ref.join(":"); });
        (a && Array.isArray(a.revisoes) ? a.revisoes : []).forEach(function (r) {
          if (r && Array.isArray(r.ref)) r.ref = r.ref.join(":");
          if (r && r.antes && Array.isArray(r.antes.ref)) r.antes.ref = r.antes.ref.join(":");
        });
      });
    }
    juntar(est.aquisicoes);
    (Array.isArray(est.arquivados) ? est.arquivados : []).forEach(function (x) { if (x) juntar(x.aquisicoes); });
    if (dados.progressao.modelo && typeof dados.progressao.modelo === "object" && typeof dados.progressao.modelo.id === "string") est.modeloId = dados.progressao.modelo.id;
  }
  function achatar(donos, chave) {
    return (Array.isArray(donos) ? donos : []).reduce(function (l, d) { return l.concat(d && Array.isArray(d[chave]) ? d[chave] : []); }, []);
  }

  function listaRef(ficha, par) {
    var l = ficha && typeof ficha === "object" ? par[1](ficha) : null;
    return Array.isArray(l) ? l : [];
  }

  /* Troca valores e chaves pelo que `trocar` devolver (undefined: fica
     como está; "": a referência some). O campo `id` em si não é tocado. */
  function trocarReferencias(valor, trocar, profundidade) {
    if (profundidade > 20 || !valor || typeof valor !== "object") return;
    if (Array.isArray(valor)) {
      for (var i = 0; i < valor.length; i++) {
        if (typeof valor[i] === "string") {
          var t = trocar(valor[i]);
          if (t !== undefined) valor[i] = t;
        } else trocarReferencias(valor[i], trocar, profundidade + 1);
      }
      return;
    }
    Object.keys(valor).forEach(function (k) {
      if (k === "id") return;
      var v = valor[k];
      if (typeof v === "string") {
        var t = trocar(v);
        if (t !== undefined) valor[k] = t;
      } else trocarReferencias(v, trocar, profundidade + 1);
      var nk = trocar(k);
      if (nk === undefined || nk === k) return;
      if (nk) valor[nk] = valor[k];
      delete valor[k];
    });
  }

  function comReferenciasPortaveis(ficha) {
    var mapa = Object.create(null);
    var algum = false;
    LISTAS_REF.forEach(function (par) {
      listaRef(ficha, par).forEach(function (x, n) {
        if (x && typeof x === "object" && typeof x.id === "string" && x.id) { mapa[x.id] = PREFIXO_REF + par[0] + ":" + n; algum = true; }
      });
    });
    if (!algum) return ficha;
    var copia = JSON.parse(JSON.stringify(ficha));
    trocarReferencias(copia, function (s) { return mapa[s]; }, 0);
    return copia;
  }

  function devolverReferencias(dados) {
    var avisos = [];
    var novo = Object.create(null);
    var porId = Object.create(null);
    LISTAS_REF.forEach(function (par) {
      listaRef(dados, par).forEach(function (x, n) {
        if (!x || typeof x !== "object") return;
        x.id = U.uuid();
        novo[PREFIXO_REF + par[0] + ":" + n] = x.id;
        porId[x.id] = true;
      });
    });
    var perdidas = 0;
    trocarReferencias(dados, function (s) {
      if (s.indexOf(PREFIXO_REF) !== 0) return undefined;
      if (novo[s]) return novo[s];
      perdidas++;
      return "";
    }, 0);
    if (perdidas) avisos.push(perdidas + " vínculo(s) interno(s) do arquivo apontavam para partes que não vieram nele e foram desfeitos.");

    /* Arquivo antigo: o atributoId é um id que não existe mais. */
    var atributos = Array.isArray(dados.atributos) ? dados.atributos : [];
    var porSigla = {};
    atributos.forEach(function (a) { if (a && a.sigla) porSigla[String(a.sigla).toUpperCase()] = a.id; });
    var padrao = {};
    (F.PERICIAS_PADRAO || []).forEach(function (p) { padrao[U.chaveDeBusca ? U.chaveDeBusca(p.nome.replace(/\*$/, "")) : p.nome.toLowerCase()] = p.sigla; });
    var semAtributo = [];
    var religadas = 0;
    (Array.isArray(dados.pericias) ? dados.pericias : []).forEach(function (p) {
      if (!p || typeof p !== "object" || (typeof p.atributoId === "string" && porId[p.atributoId])) return;
      /* v2.43: sem atributo de propósito (a perícia rola pela fórmula, ou
         é uma subperícia que herda o da principal). */
      if (p.atributoId === null || p.paiId) return;
      var chave = U.chaveDeBusca ? U.chaveDeBusca(String(p.nome || "").replace(/\*$/, "")) : String(p.nome || "").toLowerCase();
      var sigla = padrao[chave];
      if (sigla && porSigla[sigla]) { p.atributoId = porSigla[sigla]; religadas++; return; }
      semAtributo.push(String(p.nome || "?"));
    });
    if (religadas) avisos.push("Arquivo de versão anterior: " + religadas + " perícia(s) voltaram para o atributo padrão delas (o arquivo não guardava o vínculo). Se alguma usava outro atributo, ajuste na ficha.");
    if (semAtributo.length) {
      var primeiro = atributos[0] && atributos[0].nome ? atributos[0].nome : "o primeiro atributo";
      avisos.push("Arquivo de versão anterior: " + semAtributo.length + " perícia(s) sem o atributo de origem (" + semAtributo.slice(0, 6).join(", ") + (semAtributo.length > 6 ? "…" : "") + ") ficaram com " + primeiro + ". Confira na ficha.");
    }
    var semPericia = [];
    ((dados.inventario && Array.isArray(dados.inventario.itens)) ? dados.inventario.itens : []).forEach(function (i) {
      if (!i || typeof i.periciaId !== "string" || !i.periciaId) return;
      var existe = (Array.isArray(dados.pericias) ? dados.pericias : []).some(function (p) { return p && p.id === i.periciaId; });
      if (existe) return;
      semPericia.push(String(i.nome || "?"));
      i.periciaId = null;
    });
    if (semPericia.length) avisos.push("Arquivo de versão anterior: o ataque de " + semPericia.slice(0, 6).join(", ") + (semPericia.length > 6 ? "…" : "") + " perdeu a perícia vinculada. Escolha de novo no modo edição.");
    return avisos;
  }

  global.RAMAValidacao = {
    id: id,
    nome: nome,
    inteiroEntre: inteiroEntre,
    dado: dado,
    dadoOpcional: dadoOpcional,
    critico: critico,
    multiplicador: multiplicador,
    peso: peso,
    bonus: bonus,
    valorDeAtributo: valorDeAtributo,
    valorDeStatus: valorDeStatus,
    pericia: pericia,
    arma: arma,
    item: item,
    personagem: personagem,
    homebrew: homebrew,
    importado: importado,
    exportar: exportar,
    /* v9.7: faltava — o Exportar da página Homebrew chama esta função. */
    tipoDeExportacao: tipoDeExportacao,
    TIPOS_IMPORTACAO: TIPOS_IMPORTACAO,
    CAMPOS_PROIBIDOS: CAMPOS_PROIBIDOS,
  };
})(typeof window !== "undefined" ? window : globalThis);
