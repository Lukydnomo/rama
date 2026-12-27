/* =====================================================================
   R.A.M.A. — sincronização da campanha
   =====================================================================
   Quem está com a campanha aberta vê o que os outros mudaram sem
   recarregar a página. Não é tempo real: o Apps Script não mantém
   conexão aberta, então o navegador PERGUNTA de tempos em tempos.

   ---------------------------------------------------------------------
   A PERGUNTA É LEVE
   ---------------------------------------------------------------------

   Ela não traz dado nenhum: traz as MARCAS de cada parte da campanha
   (campanha, membros, personagens, combates, documentos, rolagens). O
   servidor as lê do cache, sem tocar na planilha — ver "Marcas da mesa"
   em backend/Campanhas.gs. Só quando uma marca muda a parte dela é
   buscada de novo, pelo caminho normal e com todas as conferências.

   ---------------------------------------------------------------------
   O RITMO
   ---------------------------------------------------------------------

     aba Personagens ou Combate aberta   a cada ~8 s
     outras abas                         a cada ~20 s
     página escondida (outra aba, tela   não pergunta; ao voltar,
     bloqueada)                          pergunta na hora
     falha                               espera dobra a cada falha, até
                                         1 minuto; volta ao normal na
                                         primeira resposta boa

   Cada espera tem uma variação aleatória de ±10%, para vinte navegadores
   abertos na mesma mesa não perguntarem todos no mesmo instante.

   Latência esperada de uma mudança feita por outra pessoa: o intervalo
   (até 8 s nas abas de mesa) + a resposta das marcas (normalmente menos
   de 2 s) + a busca da parte que mudou (1 a 3 s). Na prática, de 2 a
   15 segundos — e mais quando o Apps Script está acordando.

   Com vinte pessoas nas abas de mesa, são cerca de 2,5 perguntas por
   segundo — cada uma, uma leitura de cache. As buscas de verdade só
   acontecem quando algo mudou.
   ===================================================================== */

(function (global) {
  "use strict";

  var INTERVALO_ATIVO = 8000;
  var INTERVALO_CALMO = 20000;
  var ESPERA_MAXIMA = 60000;
  var VARIACAO = 0.1;

  function relogioPadrao() {
    return {
      definir: function (fn, ms) { return setTimeout(fn, ms); },
      limpar: function (id) { clearTimeout(id); },
    };
  }

  /* As partes cujas marcas mudaram. */
  function diferencas(antes, depois) {
    var a = antes || {};
    var d = depois || {};
    return Object.keys(d).filter(function (k) { return a[k] !== d[k]; });
  }

  /* A espera até a próxima pergunta. `falhas` dobra a espera. */
  function proximaEspera(base, falhas, aleatorio) {
    var espera = base * Math.pow(2, Math.max(0, falhas || 0));
    espera = Math.min(ESPERA_MAXIMA, espera);
    var r = aleatorio === undefined ? Math.random() : aleatorio;
    return Math.round(espera * (1 - VARIACAO + 2 * VARIACAO * r));
  }

  /* criar({
       consultar() → Promise<resposta de sincronizar_campanha>
       marcas            as marcas de partida (de ler_campanha)
       papel             o papel de partida
       intervalo()       ms até a próxima pergunta, sem falha
       visivel()         a página está à vista?
       aoMudar(partes, dados) → Promise   partes que mudaram (inclui
                         "papel" se o papel de quem pergunta mudou, e o nome
                         das buscas que falharam antes e são tentadas de novo)
       aoPerderAcesso(resposta)           a campanha sumiu para esta conta
       chave            (v2.46) a chave da pergunta para dividir entre as
                        abas deste navegador (js/coordenacao.js). Sem ela,
                        ou sem o coordenador, cada aba pergunta sozinha
       relogio, aleatorio
     })

   ENTRE ABAS (v2.46). Com `chave`, a pergunta passa pelo coordenador: se
   outra aba trouxe a resposta há menos de 90% do intervalo, ela é usada;
   se outra está perguntando agora, espera-se a resposta dela. E a
   resposta que outra aba traz chega aqui na hora, e é tratada como se
   fosse desta — mesma comparação de marcas, mesmo aoMudar —, e o relógio
   desta aba recomeça a partir dela. Na prática, uma aba pergunta por vez;
   se ela some, as outras voltam a perguntar quando a espera vence. A
   pausa com a página escondida e a espera crescente depois de falhas
   continuam como eram (as falhas não são divididas). */
  function criar(opcoes) {
    var o = opcoes || {};
    var relogio = o.relogio || relogioPadrao();
    var marcas = o.marcas || null;
    var papel = o.papel || null;
    var falhas = 0;
    var timer = null;
    var perguntando = false;
    var parado = true;
    var ultimaResposta = 0;
    var ordem = 0, faltou = {}, resolvida = {}, noAr = {};   /* ver A BUSCA DE UMA MUDANÇA */
    var C = o.chave && global.RAMACoordenacao ? global.RAMACoordenacao : null;
    var consultarDividido = C ? C.compartilhada(o.chave, o.consultar, {
      aceitar: function (r) { return !!(r && (r.ok || r.erro === "nao_encontrado" || r.erro === "sem_permissao")); },
    }) : null;
    var deixarDeOuvir = null;

    function intervalo() {
      return o.intervalo ? o.intervalo() : INTERVALO_ATIVO;
    }

    function visivel() { return o.visivel ? o.visivel() : true; }

    function agendar(espera) {
      relogio.limpar(timer);
      timer = null;
      if (parado || !visivel()) return;
      timer = relogio.definir(perguntar, espera);
    }

    async function perguntar() {
      timer = null;
      if (parado || perguntando) return;
      if (!visivel()) return;

      perguntando = true;
      var r;
      try {
        r = consultarDividido ? await consultarDividido(Math.round(intervalo() * 0.9)) : await o.consultar();
      } catch (e) {
        r = { ok: false, erro: "sem_conexao" };
      }
      perguntando = false;
      if (parado) return;
      await processar(r);
    }

    /* A resposta — desta aba ou de outra (v2.46). */
    async function processar(r) {
      if (r && r.ok && r.dados) {
        falhas = 0;
        ultimaResposta = Date.now();
        var partes = marcas ? diferencas(marcas, r.dados.marcas) : [];
        if (marcas) partes = partes.concat(devidas().filter(function (nome) { return partes.indexOf(nome) < 0; }));
        if (papel && r.dados.papel && r.dados.papel !== papel) partes.push("papel");
        marcas = r.dados.marcas || marcas;
        papel = r.dados.papel || papel;

        if (partes.length && o.aoMudar) {
          try { await o.aoMudar(partes, r.dados); }
          catch (e) { console.error("[R.A.M.A. · sincronia] falha ao aplicar mudança", e); }
        }
        agendar(proximaEspera(intervalo(), 0, o.aleatorio));
        return;
      }

      var erro = r && r.erro;
      if (erro === "nao_encontrado" || erro === "sem_permissao") {
        parado = true;
        if (o.aoPerderAcesso) o.aoPerderAcesso(r);
        return;
      }
      if (erro === "conta_mudou" || (global.RAMAApi && global.RAMAApi.ehErroDeSessao && global.RAMAApi.ehErroDeSessao(erro))) {
        /* O RAMAAuth já levou ao portão, ou outra conta entrou neste
           navegador: esta página não pergunta em nome dela. */
        parado = true;
        return;
      }

      falhas++;
      agendar(proximaEspera(intervalo(), falhas, o.aleatorio));
    }

    function aoMudarVisibilidade() {
      if (parado) return;
      if (visivel()) {
        relogio.limpar(timer);
        timer = relogio.definir(perguntar, 300);
      } else {
        relogio.limpar(timer);
        timer = null;
      }
    }

    /* A resposta que outra aba trouxe: tratada como desta, se esta aba
       está à vista e não está no meio da própria pergunta. Escondida, ela
       fica guardada no coordenador e é usada ao voltar. */
    function aoReceberDeOutraAba(r) {
      if (parado || perguntando || !visivel()) return;
      relogio.limpar(timer);
      timer = null;
      processar(r);
    }

    function iniciar() {
      if (!parado) return;
      parado = false;
      if (C && !deixarDeOuvir) deixarDeOuvir = C.ouvir(o.chave, aoReceberDeOutraAba);
      if (typeof document !== "undefined" && document.addEventListener) {
        document.addEventListener("visibilitychange", aoMudarVisibilidade);
      }
      agendar(proximaEspera(intervalo(), 0, o.aleatorio));
    }

    function parar() {
      parado = true;
      relogio.limpar(timer);
      timer = null;
      if (deixarDeOuvir) { deixarDeOuvir(); deixarDeOuvir = null; }
      if (typeof document !== "undefined" && document.removeEventListener) {
        document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      }
    }

    /* Pergunta já — depois de trocar de aba, por exemplo. */
    function agora() {
      if (parado) return;
      relogio.limpar(timer);
      timer = relogio.definir(perguntar, 0);
    }

    /* Quem acabou de gravar já sabe o que mudou e buscou de novo: a marca
       nova não precisa voltar como "mudança". */
    function reconhecer(novas) {
      if (!novas) return;
      marcas = Object.assign({}, marcas || {}, novas);
    }

    /* ---------------------------------------------------------------
       A BUSCA DE UMA MUDANÇA
       ---------------------------------------------------------------
       A marca diz que mudou; quem precisa vai buscar. Se a busca falha, a
       marca nova já foi vista, e a mudança só apareceria com outra: por isso
       cada busca é acompanhada, e a que falhou entra em `partes` de novo
       numa pergunta seguinte. Não cria pergunta nenhuma, aproveita as de
       sempre.

       O `nome` é de quem busca, não só da parte ("rolagens:aba" e
       "rolagens:recebidas"): o sucesso de um não esconde a falha do outro, e
       só volta a buscar quem falhou.

       Vale a ordem em que as buscas COMEÇARAM, nunca a em que terminaram. A
       que começou depois de uma mudança a atende; a que já estava no ar, não:
       se ela chega depois de a mais nova falhar, a falha continua valendo. E
       uma falha velha não reabre o que uma busca mais nova já trouxe.

       fim(desfecho): "veio"; "falhou" (espera o dobro a cada vez, até 1
       minuto; uma mudança nova da parte não espera); "ocupada" (nem saiu,
       porque havia uma ação em andamento ali: tenta na pergunta seguinte);
       sem nada, a tentativa não conta. */
    function buscando(nome) {
      var n = ++ordem, aberta = noAr[nome] = noAr[nome] || {};
      aberta[n] = true;
      return function fim(desfecho) {
        delete aberta[n];
        var f = faltou[nome];
        if (desfecho === "veio") {
          resolvida[nome] = Math.max(resolvida[nome] || 0, n);
          if (f && f.n < n) delete faltou[nome];
        } else if (desfecho && !(resolvida[nome] > n) && !(f && f.n > n)) {
          var vezes = f ? f.vezes : 0;
          if (desfecho === "ocupada") faltou[nome] = { n: n, vezes: vezes, depois: 0 };
          else faltou[nome] = { n: n, vezes: vezes + 1, depois: Date.now() + Math.min(ESPERA_MAXIMA, intervalo() * (Math.pow(2, vezes) - 0.5)) };
        }
      };
    }

    /* As que estão para buscar de novo agora: não a que já tem outra busca,
       começada depois da falha, no ar. */
    function devidas() {
      return Object.keys(faltou).filter(function (nome) {
        var f = faltou[nome];
        return Date.now() >= f.depois && !Object.keys(noAr[nome]).some(function (n) { return Number(n) > f.n; });
      });
    }

    /* `respostas`: o que devolveram os que foram buscar (promessas, ou o nada
       de quem não busca). Ninguém para buscar: a parte não interessa mais, e
       o que faltava dela sai. */
    function acompanhar(nome, respostas) {
      var fim = buscando(nome);
      return Promise.all(respostas || []).then(function (rs) { fim(desfecho(rs)); }, function () { fim("veio"); });
    }

    return {
      buscando: buscando,
      acompanhar: acompanhar,
      iniciar: iniciar,
      parar: parar,
      agora: agora,
      perguntar: perguntar,
      reconhecer: reconhecer,
      aoMudarVisibilidade: aoMudarVisibilidade,
      estado: function () {
        return { parado: parado, falhas: falhas, marcas: marcas, papel: papel, ultimaResposta: ultimaResposta, agendado: !!timer };
      },
    };
  }

  /* A falha passa sozinha (rede, servidor ocupado)? Então a tela fica com
     o que já tinha. Perder o acesso não passa: a mesa sai da tela. */
  var PASSAGEIRAS = ["sem_conexao", "sem_resposta", "prazo", "servidor_falhou", "erro_interno", "ocupado", "parcial"];
  function passageira(erro) { return PASSAGEIRAS.indexOf(erro) >= 0; }

  /* O que dizer da busca, pelas respostas dela. A recusa definitiva conta como
     vinda: insistir não muda nada. */
  function desfecho(respostas) {
    var rs = [].concat.apply([], [].concat(respostas)).filter(Boolean);
    if (rs.some(function (r) { return !r.ok && passageira(r.erro); })) return "falhou";
    return rs.some(function (r) { return r.ocupada; }) ? "ocupada" : "veio";
  }
  /* A resposta de quem não foi buscar porque tem uma ação em andamento. */
  var OCUPADA = { ok: false, ocupada: true };

  global.RAMASincronia = {
    criar: criar,
    desfecho: desfecho,
    OCUPADA: OCUPADA,
    passageira: passageira,
    diferencas: diferencas,
    proximaEspera: proximaEspera,
    INTERVALO_ATIVO: INTERVALO_ATIVO,
    INTERVALO_CALMO: INTERVALO_CALMO,
    ESPERA_MAXIMA: ESPERA_MAXIMA,
  };
})(typeof window !== "undefined" ? window : globalThis);
