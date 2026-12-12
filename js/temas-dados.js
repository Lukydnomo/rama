/* =====================================================================
   R.A.M.A. — temas de dados (v2.40)
   =====================================================================
   O catálogo dos temas de dados e as regras puras que valem igual no
   navegador e no Apps Script (este arquivo é copiado dentro do
   backend/Codigo.gs, entre os marcadores >>> e <<<; um teste confere).

   Três responsabilidades, que não se misturam:

     a conta         POSSUI os temas desbloqueados (aba DESBLOQUEIOS,
                     escrita só pelo resgate de código no servidor) e pode
                     usar também os públicos, que não se desbloqueiam
     o personagem    ESCOLHE qual usar nas próprias rolagens
                     (ficha.aparencia.dados = { id })
     o desenvolvedor CRIA os temas — aqui, com os assets em
                     assets/dados/ — e os códigos, na configuração
                     privada do backend (cadastrarCodigo no Apps Script)

   Nenhum código de resgate mora aqui: este arquivo é público.

   ---------------------------------------------------------------------
   O CONTRATO DE UM TEMA
   ---------------------------------------------------------------------

     id        estável, minúsculas e hífen; nunca muda
     nome, descricao
     acesso    "publico": toda conta usa, sem código;
               "privado" (ou ausente): só quem desbloqueou com um código.
               Pode mudar a qualquer momento: ninguém perde o que já
               desbloqueou. Quem decide é o servidor: a configuração da
               administração (console) ganha deste valor, que é o padrão
     versoes   cada versão é imutável: uma rolagem antiga guarda id e
               versão e continua sendo desenhada como era. Arte nova =
               versão nova, numa pasta nova (…/v2/)

   Cada versão:

     previa       a imagem pronta para listas (já recortada)
     dado
       mascara    a silhueta: alfa vale, cor não (assets/dados/mascaras/)
       base       a arte de baixo, quadrada (1:1)
       camadas    em ordem; { imagem, opacidade (0–1), recortar }
                  recortar: true  → no grupo da base, sob a máscara
                  recortar: false → por cima, fora do recorte, mas presa
                                    à mesma tela quadrada (não vaza)
     notificacao
       fundo        uma imagem inteira, de proporção livre
       ajusteFundo  { modo: "zoom-pela-altura", alinhamentoHorizontal }
                    a imagem é escalada pela ALTURA do cartão
                    (background-size: auto 100%), sem cortar topo ou
                    base; mais estreita que o elemento, ela se repete
                    nas laterais (só na horizontal) até preencher;
                    0 = esquerda, 0.5 = centro
       cores        legibilidade do cartão (hexadecimais)
       veu          { cor, alfa } opcional: uma película sobre o fundo

   Todas as imagens do dado usam a MESMA tela quadrada e a mesma origem
   (o modelo usa 1024 × 1024). Caminhos só dentro de assets/dados/.
   ===================================================================== */

(function (global) {
  "use strict";

  var VERSAO_CONTRATO = 1;
  var ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
  var CAMINHO = /^assets\/dados\/[a-z0-9][a-z0-9/_.-]{0,200}\.(png|webp|svg|jpg|jpeg|avif)$/;
  var MAX_CAMADAS = 8;
  var MODOS_DE_FUNDO = ["zoom-pela-altura"];
  var ACESSOS = ["publico", "privado"];

  /* As cores que o cartão usa, na ordem em que a tela as lê. São estas, e
     só estas, que uma rolagem com o dado padrão leva para os outros. */
  var CORES = ["superficie", "texto", "texto2", "texto3", "tracoForte", "tracoMedia", "tracoFraca",
    "selecao", "selecaoTexto", "paranormal", "erro", "aviso"];

  /* =================================================================
     O CATÁLOGO
     ================================================================= */

  var BRUTO = [
    {
      id: "modelo-tecnico",
      nome: "Modelo técnico",
      acesso: "privado",
      descricao: "O exemplo do kit: base cinza, facetas claras e o fundo com as linhas de topo e base.",
      versoes: [{
        versao: 1,
        previa: "assets/dados/temas/modelo-tecnico/v1/previa.webp",
        dado: {
          mascara: "assets/dados/mascaras/d20-v1.svg",
          base: "assets/dados/temas/modelo-tecnico/v1/base.webp",
          camadas: [
            { imagem: "assets/dados/temas/modelo-tecnico/v1/facetas.webp", opacidade: 1, recortar: true },
          ],
        },
        notificacao: {
          fundo: "assets/dados/temas/modelo-tecnico/v1/fundo.webp",
          ajusteFundo: { modo: "zoom-pela-altura", alinhamentoHorizontal: 0.5 },
          cores: {
            superficie: "#121216", texto: "#ffffff", texto2: "#d4d4dd", texto3: "#b4b4c0",
            tracoForte: "#e8e0f5", tracoMedia: "#8240c6", tracoFraca: "#4c3a66",
            selecao: "#d4d4dd", selecaoTexto: "#121216",
            paranormal: "#b98cf0", erro: "#e0675c", aviso: "#e2c15a",
          },
          veu: { cor: "#121216", alfa: 0.25 },
        },
      }],
    },
    {
      id: "mandinha-linda",
      nome: "Meu Amorzinho",
      acesso: "privado",
      descricao: "Amor da minha vida.",
      versoes: [{
        versao: 1,
        previa: "assets/dados/temas/mandinha-linda/v1/previa.webp",
        dado: {
          mascara: "assets/dados/mascaras/d20-v1.svg",
          base: "assets/dados/temas/mandinha-linda/v1/base.webp",
          camadas: [],
        },
        notificacao: {
          fundo: "assets/dados/temas/mandinha-linda/v1/fundo.webp",
          ajusteFundo: {
            modo: "zoom-pela-altura",
            alinhamentoHorizontal: 0.5
          },
          cores: {
            superficie: "#17151A",

            texto: "#FFF8F2",
            texto2: "#E7D8CF",
            texto3: "#C7B4AA",

            tracoForte: "#F3D3C1",
            tracoMedia: "#C98F77",
            tracoFraca: "#6D504A",

            selecao: "#F0C5AF",
            selecaoTexto: "#241A18",

            paranormal: "#D7A6E8",
            erro: "#E46F72",
            aviso: "#E7C16F"
          },

          veu: {
            cor: "#100E12",
            alfa: 0.38
          },
        },
      }],
    },
    {
      id: "gender-fluid",
      nome: "Gênero Fluido",
      acesso: "privado",
      descricao: "Eu sou o que eu quiser.",
      versoes: [{
        versao: 1,
        previa: "assets/dados/temas/gender-fluid/v1/previa.webp",
        dado: {
          mascara: "assets/dados/mascaras/d20-v1.svg",
          base: "assets/dados/temas/gender-fluid/v1/base.webp",
          camadas: [],
        },
        notificacao: {
          fundo: "assets/dados/temas/gender-fluid/v1/fundo.webp",
          ajusteFundo: {
            modo: "zoom-pela-altura",
            alinhamentoHorizontal: 0.5
          },

          cores: {
            superficie: "#111116",

            texto: "#FFFFFF",
            texto2: "#E6E6F2",
            texto3: "#BCBCD0",

            tracoForte: "#FF70A6",
            tracoMedia: "#C719D4",
            tracoFraca: "#434CC2",

            selecao: "#FF70A6",
            selecaoTexto: "#111116",

            paranormal: "#D94AE8",
            erro: "#FF667E",
            aviso: "#F2C96D"
          },

          veu: {
            cor: "#09090D",
            alfa: 0.46
          },
        },
      }],
    },
    {
      id: "non-binary",
      nome: "Não-Binário",
      acesso: "privado",
      descricao: "Eu sou algo.",
      versoes: [{
        versao: 1,
        previa: "assets/dados/temas/non-binary/v1/previa.webp",
        dado: {
          mascara: "assets/dados/mascaras/d20-v1.svg",
          base: "assets/dados/temas/non-binary/v1/base.webp",
          camadas: [],
        },
        notificacao: {
          fundo: "assets/dados/temas/non-binary/v1/fundo.webp",
          ajusteFundo: {
            modo: "zoom-pela-altura",
            alinhamentoHorizontal: 0.5
          },

          cores: {
            superficie: "#121214",

            texto: "#FFFFFF",
            texto2: "#E7E7EC",
            texto3: "#B9B9C2",

            tracoForte: "#FFF430",
            tracoMedia: "#9C59D1",
            tracoFraca: "#57505D",

            selecao: "#FFF430",
            selecaoTexto: "#171719",

            paranormal: "#C982F0",
            erro: "#EF676D",
            aviso: "#F2B84B"
          },

          veu: {
            cor: "#0B0B0D",
            alfa: 0.48
          },
        },
      }],
    },
    {
      id: "trans",
      nome: "Transgênero",
      acesso: "privado",
      descricao: "Just me.",
      versoes: [{
        versao: 1,
        previa: "assets/dados/temas/trans/v1/previa.webp",
        dado: {
          mascara: "assets/dados/mascaras/d20-v1.svg",
          base: "assets/dados/temas/trans/v1/base.webp",
          camadas: [],
        },
        notificacao: {
          fundo: "assets/dados/temas/trans/v1/fundo.webp",
          ajusteFundo: {
            modo: "zoom-pela-altura",
            alinhamentoHorizontal: 0.5
          },

          cores: {
            superficie: "#151820",

            texto: "#FFFFFF",
            texto2: "#E8EDF2",
            texto3: "#BCC6CF",

            tracoForte: "#5BC7F1",
            tracoMedia: "#F3A6B8",
            tracoFraca: "#5F6A78",

            selecao: "#AEE3F7",
            selecaoTexto: "#172027",

            paranormal: "#C7A7F2",
            erro: "#EE6B78",
            aviso: "#E6C468"
          },

          veu: {
            cor: "#10151B",
            alfa: 0.50
          },
        },
      }],
    },
    {
      "id": "slowpoke",
      "nome": "Slowpoke",
      "acesso": "privado",
      "descricao": "~~Sloooooowpooooke...",
      "versoes": [
        {
          "versao": 1,
          "previa": "assets/dados/temas/slowpoke/v1/previa.webp",
          "dado": {
            "mascara": "assets/dados/mascaras/d20-v1.svg",
            "base": "assets/dados/temas/slowpoke/v1/base.webp",
            "camadas": [
              {
                "imagem": "assets/dados/temas/slowpoke/v1/facetas.webp",
                "opacidade": 1,
                "recortar": true
              },
              {
                "imagem": "assets/dados/temas/slowpoke/v1/detalhes.webp",
                "opacidade": 1,
                "recortar": true
              }
            ]
          },
          "notificacao": {
            "fundo": "assets/dados/temas/slowpoke/v1/fundo.webp",
            "ajusteFundo": {
              "modo": "zoom-pela-altura",
              "alinhamentoHorizontal": 0.5
            },
            "cores": {
              "superficie": "#302532",
              "texto": "#fff5ed",
              "texto2": "#f3dce7",
              "texto3": "#cbb5c7",
              "tracoForte": "#f6cddd",
              "tracoMedia": "#d990b1",
              "tracoFraca": "#76556e",
              "selecao": "#f1b1cb",
              "selecaoTexto": "#302532",
              "paranormal": "#e9a8d5",
              "erro": "#f18c92",
              "aviso": "#f1d495"
            },
            "veu": {
              "cor": "#261d2a",
              "alfa": 0.18
            }
          }
        }
      ]
    },
    {
      "id": "elemento-sangue",
      "nome": "Sangue",
      "acesso": "privado",
      "descricao": "Tudo começa pelo Sangue. O Sangue é o fluxo que banha a eternidade do Outro Lado.",
      "versoes": [
        {
          "versao": 1,
          "previa": "assets/dados/temas/elemento-sangue/v1/previa.webp",
          "dado": {
            "mascara": "assets/dados/mascaras/d20-v1.svg",
            "base": "assets/dados/temas/elemento-sangue/v1/base.webp",
            "camadas": []
          },
          "notificacao": {
            "fundo": "assets/dados/temas/elemento-sangue/v1/fundo.webp",
            "ajusteFundo": {
              "modo": "zoom-pela-altura",
              "alinhamentoHorizontal": 0.5
            },
            "cores": {
              "superficie": "#170A0A",

              "texto": "#FFF6F2",
              "texto2": "#E8D0CB",
              "texto3": "#BE9A96",

              "tracoForte": "#FF3737",
              "tracoMedia": "#C81212",
              "tracoFraca": "#662222",

              "selecao": "#E91B1B",
              "selecaoTexto": "#FFF8F5",

              "paranormal": "#FF4B35",
              "erro": "#FF6464",
              "aviso": "#DCA253"
            },
            "veu": {
              "cor": "#080202",
              "alfa": 0.30
            }
          }
        }
      ]
    },
    {
      "id": "elemento-energia",
      "nome": "Energia",
      "acesso": "privado",
      "descricao": "O Caos é inevitável.",
      "versoes": [
        {
          "versao": 1,
          "previa": "assets/dados/temas/elemento-energia/v1/previa.webp",
          "dado": {
            "mascara": "assets/dados/mascaras/d20-v1.svg",
            "base": "assets/dados/temas/elemento-energia/v1/base.webp",
            "camadas": []
          },
          "notificacao": {
            "fundo": "assets/dados/temas/elemento-energia/v1/fundo.webp",
            "ajusteFundo": {
              "modo": "zoom-pela-altura",
              "alinhamentoHorizontal": 0.5
            },
            "cores": {
              "superficie": "#090812",

              "texto": "#FFF9FF",
              "texto2": "#DDD9F2",
              "texto3": "#AAA4C4",

              "tracoForte": "#FF00E6",
              "tracoMedia": "#3D5BFF",
              "tracoFraca": "#353052",

              "selecao": "#FFD900",
              "selecaoTexto": "#111008",

              "paranormal": "#00E7FF",
              "erro": "#FF4778",
              "aviso": "#FFD900"
            },

            "veu": {
              "cor": "#05040A",
              "alfa": 0.34
            }
          }
        }
      ]
    },
    {
      "id": "elemento-morte",
      "nome": "Morte",
      "acesso": "privado",
      "descricao": "Tudo tem um começo e um fim, e o Tempo leva todas as coisas. Nada que é levado pela Morte pode voltar ao que era antes.",
      "versoes": [
        {
          "versao": 1,
          "previa": "assets/dados/temas/elemento-morte/v1/previa.webp",
          "dado": {
            "mascara": "assets/dados/mascaras/d20-v1.svg",
            "base": "assets/dados/temas/elemento-morte/v1/base.webp",
            "camadas": []
          },
          "notificacao": {
            "fundo": "assets/dados/temas/elemento-morte/v1/fundo.webp",
            "ajusteFundo": {
              "modo": "zoom-pela-altura",
              "alinhamentoHorizontal": 0.5
            },

            "cores": {
              "superficie": "#0C0D0F",

              "texto": "#F4F4F2",
              "texto2": "#D2D3D0",
              "texto3": "#9C9E9B",

              "tracoForte": "#D8DAD7",
              "tracoMedia": "#858986",
              "tracoFraca": "#444745",

              "selecao": "#C9CCC8",
              "selecaoTexto": "#111311",

              "paranormal": "#B8C0BA",
              "erro": "#C96A6A",
              "aviso": "#C2A66B"
            },

            "veu": {
              "cor": "#050606",
              "alfa": 0.20
            }
          }
        }
      ]
    },
    {
      "id": "elemento-conhecimento",
      "nome": "Conhecimento",
      "acesso": "privado",
      "descricao": "Saber tudo é perder tudo.",
      "versoes": [
        {
          "versao": 1,
          "previa": "assets/dados/temas/elemento-conhecimento/v1/previa.webp",
          "dado": {
            "mascara": "assets/dados/mascaras/d20-v1.svg",
            "base": "assets/dados/temas/elemento-conhecimento/v1/base.webp",
            "camadas": []
          },
          "notificacao": {
            "fundo": "assets/dados/temas/elemento-conhecimento/v1/fundo.webp",
            "ajusteFundo": {
              "modo": "zoom-pela-altura",
              "alinhamentoHorizontal": 0.5
            },

            "cores": {
              "superficie": "#120F08",

              "texto": "#FFF8DF",
              "texto2": "#E9D9A8",
              "texto3": "#B9A56F",

              "tracoForte": "#FFD84A",
              "tracoMedia": "#D79A1E",
              "tracoFraca": "#6E5424",

              "selecao": "#F5C842",
              "selecaoTexto": "#181207",

              "paranormal": "#FFE779",
              "erro": "#DF6B58",
              "aviso": "#F1B938"
            },

            "veu": {
              "cor": "#090702",
              "alfa": 0.18
            }
          }
        }
      ]
    },
    {
      id: "sigilo-violeta",
      nome: "Sigilo Violeta",
      acesso: "privado",
      descricao: "Violeta com um sigilo gravado no dado, faíscas em volta e linhas de néon no fundo.",
      versoes: [{
        versao: 1,
        previa: "assets/dados/temas/sigilo-violeta/v1/previa.webp",
        dado: {
          mascara: "assets/dados/mascaras/d20-v1.svg",
          base: "assets/dados/temas/sigilo-violeta/v1/base.webp",
          camadas: [
            { imagem: "assets/dados/temas/sigilo-violeta/v1/facetas.webp", opacidade: 0.8, recortar: true },
            { imagem: "assets/dados/temas/sigilo-violeta/v1/sigilo.webp", opacidade: 1, recortar: true },
            { imagem: "assets/dados/temas/sigilo-violeta/v1/faiscas.webp", opacidade: 1, recortar: false },
          ],
        },
        notificacao: {
          fundo: "assets/dados/temas/sigilo-violeta/v1/fundo.webp",
          ajusteFundo: { modo: "zoom-pela-altura", alinhamentoHorizontal: 0.5 },
          cores: {
            superficie: "#1a0f2a", texto: "#ffffff", texto2: "#e6dcf5", texto3: "#c3b4dc",
            tracoForte: "#f0e6ff", tracoMedia: "#a066f0", tracoFraca: "#5a3c82",
            selecao: "#e6dcf5", selecaoTexto: "#1a0f2a",
            paranormal: "#c89bff", erro: "#ff7a6e", aviso: "#f0cf6a",
          },
          veu: { cor: "#140a20", alfa: 0.3 },
        },
      }],
    },
  ];

  /* =================================================================
     CONFERÊNCIA
     ================================================================= */

  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : null; }
  function texto(v, n) { return String(v === undefined || v === null ? "" : v).replace(/[\u0000-\u001F<>]/g, "").trim().slice(0, n || 80); }

  /* "#abc" ou "#aabbcc", em minúsculas e com seis dígitos. */
  function cor(v) {
    var s = String(v || "").trim().toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(s)) return "#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    return /^#[0-9a-f]{6}$/.test(s) ? s : "";
  }
  function fracao(v, padrao) {
    var n = Number(v);
    return isFinite(n) ? Math.max(0, Math.min(1, Math.round(n * 1000) / 1000)) : padrao;
  }
  function caminho(v) {
    var s = String(v || "");
    return CAMINHO.test(s) && s.indexOf("..") < 0 && s.indexOf("//") < 0 ? s : "";
  }

  function normalizarCores(bruto) {
    var b = obj(bruto) || {};
    var saida = {};
    CORES.forEach(function (k) { var c = cor(b[k]); if (c) saida[k] = c; });
    return saida;
  }

  /* Uma versão como o desenvolvedor a escreveu → a versão conferida, ou
     null com o motivo em `problemas`. */
  function normalizarVersao(v, problemas, rotulo) {
    var b = obj(v);
    if (!b) { problemas.push(rotulo + ": versão inválida"); return null; }
    var n = Math.round(Number(b.versao));
    if (!(n >= 1 && n <= 999)) { problemas.push(rotulo + ": número de versão inválido"); return null; }
    var dado = obj(b.dado) || {};
    var base = caminho(dado.base);
    var mascara = caminho(dado.mascara);
    if (!base || !mascara) { problemas.push(rotulo + " v" + n + ": base e máscara precisam de caminho em assets/dados/"); return null; }
    var camadas = (Array.isArray(dado.camadas) ? dado.camadas : []).map(function (c, i) {
      var cc = obj(c) || {};
      var img = caminho(cc.imagem);
      if (!img) { problemas.push(rotulo + " v" + n + ": camada " + (i + 1) + " sem caminho válido"); return null; }
      return { imagem: img, opacidade: fracao(cc.opacidade, 1), recortar: cc.recortar !== false };
    }).filter(Boolean);
    if (camadas.length > MAX_CAMADAS) { problemas.push(rotulo + " v" + n + ": mais de " + MAX_CAMADAS + " camadas"); return null; }
    var notif = obj(b.notificacao) || {};
    var ajuste = obj(notif.ajusteFundo) || {};
    var modo = MODOS_DE_FUNDO.indexOf(ajuste.modo) >= 0 ? ajuste.modo : "zoom-pela-altura";
    var cores = normalizarCores(notif.cores);
    if (!cores.superficie || !cores.texto) { problemas.push(rotulo + " v" + n + ": as cores precisam ao menos de superficie e texto"); return null; }
    var veu = obj(notif.veu);
    return {
      versao: n,
      previa: caminho(b.previa),
      dado: { base: base, mascara: mascara, camadas: camadas },
      notificacao: {
        fundo: caminho(notif.fundo),
        ajusteFundo: { modo: modo, alinhamentoHorizontal: fracao(ajuste.alinhamentoHorizontal, 0.5) },
        cores: cores,
        veu: veu && cor(veu.cor) ? { cor: cor(veu.cor), alfa: fracao(veu.alfa, 0) } : null,
      },
    };
  }

  function normalizarTema(t, problemas) {
    var b = obj(t);
    var lista = problemas || [];
    if (!b || !ID.test(String(b.id || ""))) { lista.push("tema sem id válido"); return null; }
    var versoes = (Array.isArray(b.versoes) ? b.versoes : []).map(function (v) { return normalizarVersao(v, lista, b.id); }).filter(Boolean);
    var vistas = {};
    versoes = versoes.filter(function (v) { if (vistas[v.versao]) { lista.push(b.id + ": versão " + v.versao + " repetida"); return false; } vistas[v.versao] = true; return true; });
    if (!versoes.length) { lista.push(b.id + ": nenhuma versão válida"); return null; }
    versoes.sort(function (x, y) { return x.versao - y.versao; });
    if (b.acesso !== undefined && ACESSOS.indexOf(b.acesso) < 0) lista.push(b.id + ": acesso deve ser \"publico\" ou \"privado\" (ficou privado)");
    return { id: b.id, nome: texto(b.nome, 60) || b.id, descricao: texto(b.descricao, 240), acesso: b.acesso === "publico" ? "publico" : "privado", versoes: versoes };
  }

  var PROBLEMAS = [];
  var CATALOGO = [];
  var POR_ID = {};
  BRUTO.forEach(function (t) {
    var n = normalizarTema(t, PROBLEMAS);
    if (!n || POR_ID[n.id]) return;
    POR_ID[n.id] = n;
    CATALOGO.push(n);
  });

  /* =================================================================
     CONSULTAS
     ================================================================= */

  function tema(id) { return POR_ID[String(id || "")] || null; }
  function versaoDe(id, n) {
    var t = tema(id);
    if (!t) return null;
    var alvo = Math.round(Number(n));
    for (var i = 0; i < t.versoes.length; i++) if (t.versoes[i].versao === alvo) return t.versoes[i];
    return null;
  }
  function atual(id) {
    var t = tema(id);
    return t ? { id: t.id, versao: t.versoes[t.versoes.length - 1].versao } : null;
  }
  function conhecido(id, n) { return !!versaoDe(id, n); }
  function lista() { return CATALOGO.slice(); }

  /* O acesso que VALE: o que a administração configurou no servidor
     (`acessos`: { id: "publico" | "privado" }) ganha do catálogo; sem
     configuração, vale o catálogo. Só o servidor tem esse mapa — o
     navegador recebe dele a lista pronta dos públicos. */
  function acessoDe(id, acessos) {
    var t = tema(id);
    if (!t) return "";
    var c = acessos && Object.prototype.hasOwnProperty.call(acessos, t.id) ? acessos[t.id] : "";
    return ACESSOS.indexOf(c) >= 0 ? c : t.acesso;
  }
  function publico(id, acessos) { return acessoDe(id, acessos) === "publico"; }
  function publicos(acessos) { return CATALOGO.filter(function (t) { return publico(t.id, acessos); }).map(function (t) { return t.id; }); }

  /* A última lista de públicos que o servidor deu a este navegador: é a
     que vale quando ele não responde. Só ids do catálogo, nada da conta. */
  var CHAVE_PUBLICOS = "rama.temasDados.publicos";
  function lembrarPublicos(ids) {
    if (!Array.isArray(ids)) return;
    try { global.localStorage.setItem(CHAVE_PUBLICOS, JSON.stringify(ids.filter(tema))); } catch (e) { /* segue sem lembrar */ }
  }
  function publicosLembrados() {
    try {
      var l = JSON.parse(global.localStorage.getItem(CHAVE_PUBLICOS) || "null");
      return Array.isArray(l) ? l.filter(tema) : null;
    } catch (e) { return null; }
  }

  /* O que uma conta pode usar: [{ id, porCodigo }], sem repetir. Os
     desbloqueados vêm primeiro. `doServidor`: os públicos que o servidor
     informou; sem essa lista (ele não respondeu), valem os últimos que
     ele informou e, sem nenhum, os deste arquivo. */
  function disponiveis(desbloqueios, doServidor) {
    var vistos = {}, saida = [];
    function por(id, porCodigo) {
      if (!id || vistos[id]) return;
      vistos[id] = true;
      saida.push({ id: id, porCodigo: porCodigo });
    }
    (desbloqueios || []).forEach(function (d) { por(d && d.id, true); });
    (Array.isArray(doServidor) ? doServidor.filter(tema) : publicosLembrados() || publicos()).forEach(function (id) { por(id, false); });
    return saida;
  }

  /* =================================================================
     A ESCOLHA DO PERSONAGEM — ficha.aparencia.dados
     -----------------------------------------------------------------
     Só a forma do id: um tema que saiu do catálogo (ou que ainda não
     chegou a este navegador) NÃO apaga a escolha gravada — a tela usa a
     reserva e diz isso.
     ================================================================= */

  function normalizarSelecao(bruto) {
    var b = obj(bruto);
    var id = b ? String(b.id || "") : "";
    return ID.test(id) ? { id: id } : null;
  }

  /* =================================================================
     O CÓDIGO DE RESGATE
     -----------------------------------------------------------------
     Antes de comparar: forma de compatibilidade Unicode (NFKC), sem
     espaços, hífens, pontos ou sublinhados, e em maiúsculas. Assim
     "neon-2026", " NEON 2026 " e "Neon_2026" são o mesmo código.
     Sobra só A–Z e 0–9, de 4 a 40 caracteres; fora disso, inválido.
     ================================================================= */

  function normalizarCodigo(bruto) {
    var s = String(bruto === undefined || bruto === null ? "" : bruto);
    if (s.length > 200) return "";
    if (typeof s.normalize === "function") s = s.normalize("NFKC");
    s = s.replace(/[\s\-_.]+/g, "").toUpperCase();
    return /^[A-Z0-9]{4,40}$/.test(s) ? s : "";
  }

  /* =================================================================
     A APARÊNCIA DE UMA ROLAGEM — guardada com o resultado
     -----------------------------------------------------------------
       { v: 1, tema: { id, versao }, padrao: { cores… } }

     `tema` só com id e versão do catálogo (nunca caminho, CSS ou URL);
     `padrao` só com as cores conhecidas, em hexadecimal. O servidor
     confere ainda se a conta dona da escolha pode usar o tema.
     ================================================================= */

  function normalizarAparenciaDaRolagem(bruto) {
    var b = obj(bruto);
    if (!b) return null;
    var saida = { v: VERSAO_CONTRATO };
    var t = obj(b.tema);
    if (t && conhecido(t.id, t.versao)) saida.tema = { id: String(t.id), versao: Math.round(Number(t.versao)) };
    var p = normalizarCores(b.padrao);
    if (Object.keys(p).length) saida.padrao = p;
    return saida.tema || saida.padrao ? saida : null;
  }

  global.RAMATemasDados = {
    VERSAO_CONTRATO: VERSAO_CONTRATO,
    CORES: CORES,
    MAX_CAMADAS: MAX_CAMADAS,
    PROBLEMAS: PROBLEMAS,
    lista: lista,
    acessoDe: acessoDe,
    publico: publico,
    publicos: publicos,
    lembrarPublicos: lembrarPublicos,
    disponiveis: disponiveis,
    tema: tema,
    versao: versaoDe,
    atual: atual,
    conhecido: conhecido,
    normalizarTema: normalizarTema,
    normalizarSelecao: normalizarSelecao,
    normalizarCodigo: normalizarCodigo,
    normalizarAparenciaDaRolagem: normalizarAparenciaDaRolagem,
    cor: cor,
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
