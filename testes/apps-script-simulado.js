/* =====================================================================
   R.A.M.A. — Apps Script simulado
   ---------------------------------------------------------------------
   O suficiente da plataforma do Google para o backend rodar fora dela:
   planilha em memória, propriedades, cache, trava e as funções de
   criptografia.

   Existe por um motivo específico. As regras de permissão do R.A.M.A.
   são a parte do sistema em que um erro não aparece — nada quebra na
   tela quando um jogador consegue ler o que não devia. Testar isso
   dependendo de uma planilha real seria lento, destrutivo e impossível
   de repetir; aqui cada teste começa com um banco limpo.

   A criptografia é a de verdade (node:crypto, síncrona como a do Apps
   Script). O que muda nos testes é só o número de iterações da senha,
   que fica baixo para o conjunto rodar em segundos.

   ---------------------------------------------------------------------
   O QUE O CONTADOR MEDE, E O QUE ELE NÃO MEDE
   ---------------------------------------------------------------------

   Cada chamada aos objetos do Sheets é contada, junto com quantas
   células atravessaram. Isso serve para comparar duas versões do MESMO
   código: menos chamadas e menos células é sempre melhor.

   O que estes números NÃO são: tempo. Aqui a planilha é um array em
   memória e responde em microssegundos; no Google cada getValues é uma
   viagem de rede. A relação entre as duas coisas é monótona, não
   proporcional — por isso o relatório fala em chamadas e células, e
   nunca converte isso em segundos ou porcentagem de ganho.

   ---------------------------------------------------------------------
   O QUE A PLANILHA DE VERDADE FAZ, E ESTA TAMBÉM (v2.15)
   ---------------------------------------------------------------------

   Até a v2.14 esta planilha aceitava qualquer coisa em qualquer célula.
   Era por isso que nenhum teste pegava o defeito que motivou a v2.15: a
   ficha que passa de 50 mil caracteres não cabe numa célula do Google e
   deixa de salvar. Quatro comportamentos do Sheets agora valem aqui:

     limite de célula   texto com mais de 50.000 caracteres é recusado,
                        com a mesma mensagem do Google, e NADA da
                        gravação entra (a chamada é tudo ou nada)
     conversão de tipo  setValues e appendRow tratam o texto como se
                        alguém o tivesse digitado (ver "A INTERPRETAÇÃO
                        DO QUE SE ESCREVE", abaixo)
     grade de linhas    a aba nasce com 1.000 linhas; escrever numa
                        faixa além da grade estoura, como no Google, e
                        insertRowsAfter a aumenta
     apagar tudo        não dá para apagar todas as linhas não
                        congeladas de uma aba

   ---------------------------------------------------------------------
   A INTERPRETAÇÃO DO QUE SE ESCREVE (Rodada 9A)
   ---------------------------------------------------------------------

   A célula recebe um texto e guarda o que a planilha ENTENDE dele. O
   simulador é pessimista de propósito: onde o Google não documenta, ou
   onde o resultado muda com o idioma da planilha, vale a pior leitura. Um
   texto que sobrevive aqui não depende de sorte lá.

     documentado        "=..." é fórmula; texto com cara de número, data
                        ou booleano pode ser convertido; o apóstrofo do
                        começo diz "isto é texto" e não faz parte do valor
     relatado           "+..." e "-..." também abrem fórmula, inclusive em
                        coluna formatada como texto simples ("@"), e o
                        apóstrofo pode ficar à vista numa coluna dessas
     suposto pelo pior  "@..." também; datas, horas, meses por extenso,
                        decimais com vírgula, porcentagem e moeda, em
                        português e em inglês, qualquer que seja o idioma

   A célula com fórmula guarda os dois lados: o que se vê (getValues) e o
   que está escrito nela (getFormulas). Uma soma, uma citação de célula e um
   texto entre aspas dão o resultado; as outras, erro. A data volta como Date em
   getValues e já formatada no batchGet, como no Google.

   O formato é de cada CÉLULA, como lá: uma coluna inteira em texto simples
   vale para as linhas que vierem depois, e uma célula pode ter outro.

   E o batchGet é uma API à parte, que lê a planilha pela rede: ele não
   enxerga o que a mesma execução gravou e ainda não mandou (flush).
   `loteSemFlush` conta quantas vezes o código leu assim — tem de ser zero.

   `conversoes` anota todo texto que a planilha guardou como outra coisa (e
   o apóstrofo que ficou à vista): aba, coluna, o que foi mandado e o que
   ficou. É o que deixa um teste dizer "nenhum texto mudou" sobre uma
   operação inteira, e não só sobre as células que ele lembrou de olhar.

   O QUE SÓ O AMBIENTE REAL CONFIRMA: que getValues devolve sem o
   apóstrofo o texto que setValues gravou com ele (é o contrato de que a
   proteção depende: `testarPlanilha`, em Codigo.gs, confere numa
   aba temporária), e o resultado exato de cada conversão — aqui importa
   que ela aconteça, não o número que sai.

   E dois recursos que só existem para os testes: `falharUmaVez`, que
   faz a próxima chamada de um tipo estourar, e `antesDe`, que roda um
   código no meio de uma execução — é assim que uma gravação
   "concorrente" entra entre a varredura e a leitura de outra.

   E um terceiro, `matarEm`: a execução ACABA ali, como quando o Google a
   encerra por tempo. Diferente de uma falha, nada mais que ela tente
   funciona — nem o catch, nem o finally, nem a segunda tentativa: toda
   chamada à planilha, às propriedades e ao cache estoura até
   `novaExecucao()`. Com `perderBuffer`, o que ela gravou desde o último
   flush some também (o Apps Script guarda as escritas num buffer, e não
   promete o que acontece com ele numa execução encerrada).
   ===================================================================== */

import { createHash, createHmac, randomUUID } from "node:crypto";

/* =====================================================================
   CONTADOR
   ===================================================================== */

export function novoContador() {
  return {
    getRange: 0,
    getValues: 0,
    /* As duas que só se usam em dado antigo ou em diagnóstico: o que está
       escrito na célula, e o formato dela. */
    getFormulas: 0,
    getNumberFormats: 0,
    setValues: 0,
    /* A instrução de formato segue no mesmo envio da gravação que vem com
       ela: não é outra viagem, então fica fora de `chamadasSheets`. */
    setNumberFormat: 0,
    celulasFormatadas: 0,
    celulasLidas: 0,
    celulasEscritas: 0,
    /* O número que realmente pesa. Uma célula com o fichaJson inteiro
       conta como UMA célula e como 45.000 bytes — e é o segundo número
       que atravessa a rede entre o Apps Script e o Sheets. */
    bytesLidos: 0,
    bytesEscritos: 0,
    appendRow: 0,
    deleteRow: 0,
    getLastRow: 0,
    getMaxRows: 0,
    insertRows: 0,
    getSheetByName: 0,
    abrirPlanilha: 0,
    /* Sheets.Spreadsheets.Values.batchGet (v2.46): uma viagem, várias
       faixas. Só existe com o serviço avançado ligado no ambiente. */
    batchGet: 0,
    loteSemFlush: 0,
    cacheGet: 0,
    cachePut: 0,
    propriedadesGet: 0,
    propriedadesSet: 0,
    travas: 0,

    /* Soma do que custa uma viagem ao serviço do Sheets. É o número que
       importa comparar: no Apps Script cada uma delas é uma chamada de
       rede com latência própria. */
    get chamadasSheets() {
      return this.getValues + this.getFormulas + this.getNumberFormats + this.setValues + this.appendRow +
             this.deleteRow + this.getLastRow + this.getMaxRows +
             this.insertRows + this.getSheetByName + this.abrirPlanilha + this.batchGet;
    },

    zerar() {
      Object.keys(this).forEach((k) => {
        if (typeof this[k] === "number" &&
            Object.getOwnPropertyDescriptor(this, k).writable) this[k] = 0;
      });
    },

    instantaneo() {
      const saida = {};
      Object.keys(this).forEach((k) => {
        if (typeof this[k] === "number") saida[k] = this[k];
      });
      saida.chamadasSheets = this.chamadasSheets;
      return saida;
    },
  };
}

/* =====================================================================
   PLANILHA
   ===================================================================== */

/* O limite do Google para uma célula, e a mensagem que ele dá. */
export const LIMITE_REAL_DA_CELULA = 50000;

function conferirCelulas(linhas) {
  linhas.forEach((l) => l.forEach((v) => {
    if (typeof v === "string" && v.length > LIMITE_REAL_DA_CELULA) {
      throw new Error("Your input contains more than the maximum of 50000 characters in a single cell.");
    }
  }));
}

/* A célula com fórmula: o que se vê e o que está escrito nela. */
export class CelulaFormula {
  constructor(texto, valor) { this.texto = texto; this.valor = valor; }
  toString() { return String(this.valor); }
}

/* O que se vê de uma célula: o mesmo que getValues devolve. */
export function valorDaCelula(c) {
  if (c instanceof CelulaFormula) return c.valor;
  if (c instanceof Date) return new Date(c.getTime());
  return c === undefined ? "" : c;
}

const MESES_ESCRITOS = "janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|" +
  "january|february|march|april|may|june|july|august|september|october|november|december|" +
  "jan|fev|feb|mar|abr|apr|mai|jun|jul|ago|aug|set|sep|out|oct|nov|dez|dec";
const SO_NUMERO = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
const NUMERO_LOCAL = /^[+-]?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$|^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/;
const MOEDA = /^[+-]?\s*(R\$|US\$|\$|€|£)\s*[+-]?[\d.,]*\d$/i;
const PORCENTO = /^[+-]?\d+([.,]\d+)?\s*%$/;
const HORA = /^\d{1,3}:\d{2}(:\d{2}([.,]\d+)?)?(\s*[ap]\.?m\.?)?$/i;
const DATA = /^\d{1,4}([\/.-])\d{1,4}(\1\d{1,4})?(\s+\d{1,2}:\d{2}(:\d{2})?)?$/;
const DATA_POR_EXTENSO = new RegExp("^(\\d{1,2}[\\s\\/.-]+(de\\s+)?)?(" + MESES_ESCRITOS + ")\\.?([\\s\\/.,-]+(de\\s+)?\\d{1,4}){0,2}$", "i");

/* O número, a data ou o booleano que a planilha veria nestes caracteres;
   undefined quando eles são só texto. */
function interpretado(v) {
  const x = v.trim();
  if (!x) return undefined;
  if (SO_NUMERO.test(x)) return Number(x);
  if (/^(true|verdadeiro)$/i.test(x)) return true;
  if (/^(false|falso)$/i.test(x)) return false;
  if (NUMERO_LOCAL.test(x)) return Number(/,\d{3}(,|\.|$)/.test(x) && !/\.\d{3}/.test(x) ? x.replace(/,/g, "") : x.replace(/\./g, "").replace(",", "."));
  if (PORCENTO.test(x)) return Number(x.replace(/\s*%$/, "").replace(",", ".")) / 100;
  if (MOEDA.test(x)) return Number(x.replace(/[^\d,.-]/g, "").replace(/[.,](?=\d{3})/g, "").replace(",", ".")) || 0;
  if (HORA.test(x)) { const p = x.split(":"); return new Date(Date.UTC(1899, 11, 30, Number(p[0]) || 0, parseInt(p[1], 10) || 0)); }
  if (DATA.test(x) || (DATA_POR_EXTENSO.test(x) && /\d/.test(x))) {
    const n = (x.match(/\d+/g) || ["1"]).map(Number);
    return new Date(Date.UTC(2026, ((n[1] || 1) - 1) % 12, ((n[0] || 1) - 1) % 28 + 1));
  }
  return undefined;
}

/* O que a planilha guarda quando recebe um texto por setValues ou
   appendRow: o mesmo que guardaria se alguém o digitasse. É o motivo
   de um bloco de ficha precisar de marcador — um pedaço de JSON que
   começasse com "=" viraria fórmula, e um que fosse só "1234" viraria
   número. `folha` só serve à fórmula que aponta para outra célula. */
function celulaPara(v, folha) {
  if (typeof v !== "string") return v;
  /* O texto viaja em UTF-8, e meio emoji (um par substituto sozinho)
     não existe em UTF-8: chega do outro lado como U+FFFD. */
  v = v.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "\uFFFD");
  if (v.charAt(0) === "'") return v.slice(1);
  const lido = interpretado(v);
  if (lido !== undefined) return lido;
  if (/^[=+@-]/.test(v) && v.length > 1) {
    const f = v.charAt(0) === "=" ? v : "=" + v;
    const ref = /^=\$?([A-Z]{1,2})\$?(\d+)$/i.exec(f);
    if (ref && folha) {
      const coluna = ref[1].toUpperCase().split("").reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0);
      return new CelulaFormula(f, valorDaCelula((folha.linhas[Number(ref[2]) - 1] || [])[coluna - 1]));
    }
    /* Texto entre aspas é uma fórmula que se entende: resulta nele. */
    const literal = /^=\s*"((?:[^"]|"")*)"$/.exec(f);
    if (literal) return new CelulaFormula(f, literal[1].replace(/""/g, '"'));
    const conta = /^=\s*(\d+)\s*([+*-])\s*(\d+)$/.exec(f);
    if (conta) return new CelulaFormula(f, conta[2] === "+" ? +conta[1] + +conta[3] : conta[2] === "-" ? conta[1] - conta[3] : conta[1] * conta[3]);
    return new CelulaFormula(f, /^=[\p{L}_][\p{L}\p{N}_.]*$/u.test(f) ? "#NAME?" : "#ERROR!");
  }
  return v;
}

/* O mesmo, pelo lado de quem lê: o valor que getValues devolveria. */
export function comoOSheetsGuarda(v) { return valorDaCelula(celulaPara(v)); }

/* Numa coluna formatada como texto simples ("@"), número e data ficam como
   vieram. Fórmula, não: ver o alto do arquivo. E o apóstrofo fica à vista. */
function celulaEmTextoSimples(v, folha) {
  return typeof v === "string" && /^[=+@-]./.test(v) ? celulaPara(v, folha) : v;
}

class Folha {
  constructor(nome, contador, ambiente) {
    this.nome = nome;
    this.linhas = [];
    this.congeladas = 0;
    this.maxLinhas = 1000;
    /* O formato de cada coluna, e o das células que têm outro. */
    this.formatos = {};
    this.formatosDasCelulas = [];
    this.c = contador;
    this.amb = ambiente;
  }

  formatoDe(linha, coluna) { return (this.formatosDasCelulas[linha - 1] || [])[coluna] || this.formatos[coluna] || "General"; }
  formatar(linha, coluna, nl, nc, formato) {
    this.c.setNumberFormat++;
    this.c.celulasFormatadas += nl * nc;
    this.amb.sujar();
    for (let j = coluna; j < coluna + nc; j++) {
      if (linha === 1 && nl >= this.tamanhoDaGrade()) {
        this.formatos[j] = formato;
        this.formatosDasCelulas.forEach((l) => { if (l) delete l[j]; });
        continue;
      }
      for (let i = linha; i < linha + nl; i++) {
        /* Só guarda o que muda alguma coisa: ser, ou não, texto simples. */
        if (formato !== "@" && this.formatoDe(i, j) !== "@") continue;
        (this.formatosDasCelulas[i - 1] || (this.formatosDasCelulas[i - 1] = []))[j] = formato;
      }
    }
  }

  getName() { return this.nome; }
  getLastRow() { this.c.getLastRow++; this.amb.anotar(this.nome, "getLastRow"); return this.linhas.length; }
  getLastColumn() {
    return this.linhas.reduce((max, l) => Math.max(max, l.length), 0);
  }
  getMaxRows() { this.c.getMaxRows++; this.amb.anotar(this.nome, "getMaxRows"); return this.tamanhoDaGrade(); }
  tamanhoDaGrade() { return Math.max(this.maxLinhas, this.linhas.length); }
  setFrozenRows(n) { this.congeladas = n; return this; }
  getFrozenRows() { return this.congeladas; }

  insertRowsAfter(depoisDe, quantas) {
    this.amb.interceptar(this.nome, "insertRowsAfter");
    this.c.insertRows++;
    this.amb.sujar();
    /* Linhas em branco no meio empurram o conteúdo para baixo; depois
       da última, só aumentam a grade. */
    if (depoisDe < this.linhas.length) {
      const vazias = Array.from({ length: quantas }, () => []);
      this.linhas.splice(depoisDe, 0, ...vazias);
      if (this.formatosDasCelulas.length > depoisDe) this.formatosDasCelulas.splice(depoisDe, 0, ...vazias.map(() => undefined));
    }
    this.maxLinhas = this.tamanhoDaGrade() + quantas;
    return this;
  }

  appendRow(valores) {
    this.amb.interceptar(this.nome, "appendRow");
    conferirCelulas([valores]);
    this.c.appendRow++;
    this.amb.sujar();
    this.c.celulasEscritas += valores.length;
    valores.forEach((v) => { this.c.bytesEscritos += String(v === undefined ? "" : v).length; });
    const nova = this.linhas.length + 1;
    this.linhas.push(valores.map((v, j) => this.guardar(nova, j + 1, v)));
    if (this.linhas.length > this.maxLinhas) this.maxLinhas = this.linhas.length;
    return this;
  }

  deleteRow(numero) {
    return this.deleteRows(numero, 1, true);
  }

  deleteRows(inicio, quantas, umaSo) {
    this.amb.interceptar(this.nome, umaSo ? "deleteRow" : "deleteRows");
    if (this.tamanhoDaGrade() - quantas < this.congeladas + 1) {
      throw new Error("Sorry, it is not possible to delete all non-frozen rows.");
    }
    this.c.deleteRow++;
    this.amb.sujar();
    this.linhas.splice(inicio - 1, quantas);
    this.formatosDasCelulas.splice(inicio - 1, quantas);
    this.maxLinhas = this.tamanhoDaGrade() - quantas;
    return this;
  }

  getRange(linha, coluna, quantasLinhas, quantasColunas) {
    const folha = this;
    const c = this.c;
    const nl = quantasLinhas === undefined ? 1 : quantasLinhas;
    const nc = quantasColunas === undefined ? 1 : quantasColunas;

    c.getRange++;

    if (linha < 1 || coluna < 1 || nl < 1 || nc < 1 || linha + nl - 1 > folha.tamanhoDaGrade()) {
      throw new Error("The coordinates of the range are outside the dimensions of the sheet.");
    }

    return {
      getValues() {
        folha.amb.interceptar(folha.nome, "getValues", { linha, coluna, nl, nc });
        c.getValues++;
        c.celulasLidas += nl * nc;
        const saida = [];
        for (let i = 0; i < nl; i++) {
          const origem = folha.linhas[linha - 1 + i] || [];
          const alvo = [];
          for (let j = 0; j < nc; j++) {
            const v = origem[coluna - 1 + j];
            c.bytesLidos += v === undefined ? 0 : String(v).length;
            alvo.push(valorDaCelula(v));
          }
          saida.push(alvo);
        }
        return saida;
      },
      /* O que está escrito em cada célula com fórmula; vazio nas outras. */
      getFormulas() {
        folha.amb.interceptar(folha.nome, "getFormulas", { linha, coluna, nl, nc });
        c.getFormulas++;
        c.celulasLidas += nl * nc;
        return Array.from({ length: nl }, (_, i) => Array.from({ length: nc }, (_, j) => {
          const v = (folha.linhas[linha - 1 + i] || [])[coluna - 1 + j];
          if (v instanceof CelulaFormula) { c.bytesLidos += v.texto.length; return v.texto; }
          return "";
        }));
      },
      getNumberFormats() {
        folha.amb.interceptar(folha.nome, "getNumberFormats", { linha, coluna, nl, nc });
        c.getNumberFormats++;
        c.celulasLidas += nl * nc;
        return Array.from({ length: nl }, (_, i) => Array.from({ length: nc }, (_, j) => folha.formatoDe(linha + i, coluna + j)));
      },
      getValue() {
        return this.getValues()[0][0];
      },
      setValues(valores) {
        folha.amb.interceptar(folha.nome, "setValues", { linha, coluna, nl, nc });
        if (valores.length !== nl || valores.some((l) => l.length !== nc)) {
          throw new Error("The number of rows or columns in the data does not match the range.");
        }
        conferirCelulas(valores);
        c.setValues++;
        folha.amb.sujar();
        c.celulasEscritas += nl * nc;
        valores.forEach((l) => l.forEach((v) => { c.bytesEscritos += String(v === undefined ? "" : v).length; }));
        for (let i = 0; i < valores.length; i++) {
          const alvo = folha.linhas[linha - 1 + i] || (folha.linhas[linha - 1 + i] = []);
          for (let j = 0; j < valores[i].length; j++) {
            const col = coluna - 1 + j;
            alvo[col] = folha.guardar(linha + i, col + 1, valores[i][j]);
          }
        }
        /* Linhas escritas por faixa no fim, sem nada antes delas, não
           podem deixar buracos no array: o Sheets as teria vazias. */
        for (let k = 0; k < folha.linhas.length; k++) if (!folha.linhas[k]) folha.linhas[k] = [];
        return this;
      },
      setNumberFormat(formato) {
        folha.amb.interceptar(folha.nome, "setNumberFormat", { linha, coluna, nl, nc });
        folha.formatar(linha, coluna, nl, nc, formato);
        return this;
      },
      setFontWeight() { return this; },
    };
  }

  guardar(linha, coluna, v) {
    const simples = this.formatoDe(linha, coluna) === "@";
    const outra = this.amb.outraInterpretacao && typeof v === "string" && v.charAt(0) !== "'" ? this.amb.outraInterpretacao(v, simples) : undefined;
    const ficou = outra !== undefined ? outra : simples ? celulaEmTextoSimples(v, this) : celulaPara(v, this);
    if (typeof v === "string" && (typeof ficou !== "string" || (simples && v.charAt(0) === "'"))) {
      this.amb.conversoes.push({ aba: this.nome, coluna: String((this.linhas[0] || [])[coluna - 1]), linha, de: v, para: valorDaCelula(ficou), formula: ficou instanceof CelulaFormula });
    }
    return ficou;
  }

  /* Várias faixas numa viagem: limpar o conteúdo e pôr um valor só nelas.
     Conta como uma gravação. */
  getRangeList(notacoes) {
    const folha = this;
    const c = this.c;
    c.getRange++;
    const coluna = (letras) => letras.split("").reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0);
    const faixas = notacoes.map((a1) => {
      const m = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(a1);
      if (!m) throw new Error("Range not found");
      const f = { linha: Number(m[2]), ate: Number(m[4]), coluna: coluna(m[1]), ateColuna: coluna(m[3]) };
      if (f.linha < 1 || f.ate < f.linha || f.ate > folha.tamanhoDaGrade()) throw new Error("The coordinates of the range are outside the dimensions of the sheet.");
      return f;
    });
    const escrever = (metodo, valor) => {
      folha.amb.interceptar(folha.nome, metodo, { linha: faixas[0].linha, coluna: faixas[0].coluna, nl: 1, nc: 1 });
      c.setValues++;
      folha.amb.sujar();
      faixas.forEach((f) => {
        for (let l = f.linha; l <= f.ate; l++) {
          const alvo = folha.linhas[l - 1];
          if (!alvo && valor === "") continue;
          for (let k = f.coluna; k <= f.ateColuna; k++) {
            c.celulasEscritas++;
            (alvo || (folha.linhas[l - 1] = []))[k - 1] = folha.guardar(l, k, valor);
          }
        }
      });
    };
    return {
      clearContent() { escrever("clearContent", ""); return this; },
      setValue(valor) { escrever("setValue", valor); return this; },
      setNumberFormat(formato) {
        folha.amb.interceptar(folha.nome, "setNumberFormat", { linha: faixas[0].linha, coluna: faixas[0].coluna, nl: 1, nc: 1 });
        const antes = c.setNumberFormat;
        faixas.forEach((f) => folha.formatar(f.linha, f.coluna, f.ate - f.linha + 1, f.ateColuna - f.coluna + 1, formato));
        c.setNumberFormat = antes + 1;
        return this;
      },
    };
  }
}

class Planilha {
  constructor(nome, contador, ambiente) {
    this.nome = nome;
    this.folhas = [];
    this.c = contador;
    this.amb = ambiente;
  }
  getName() { return this.nome; }
  getId() { return "planilha-simulada"; }
  getSheets() { return this.folhas.slice(); }
  getSheetByName(nome) {
    this.c.getSheetByName++;
    this.amb.anotar(nome, "getSheetByName");
    return this.folhas.find((f) => f.nome === nome) || null;
  }
  insertSheet(nome) {
    const f = new Folha(nome, this.c, this.amb);
    this.folhas.push(f);
    return f;
  }
  deleteSheet(folha) {
    this.folhas = this.folhas.filter((f) => f !== folha);
  }
}

/* =====================================================================
   A PLATAFORMA
   ===================================================================== */

const fimDaExecucao = new WeakMap();

export function instalarAmbiente(global) {
  const contador = novoContador();
  fimDaExecucao.set(global, () => { amb.porEnviar = false; });

  /* Ganchos dos testes. Cada um casa com uma aba e um método; `vez`
     diz em qual chamada casada ele age (1 = a próxima). Depois de agir,
     sai da lista. */
  const ganchos = [];
  /* O formato não muda conteúdo: morrer nele é morrer antes da gravação que
     vem logo depois, e por isso ele não é um passo à parte. */
  const ESCRITAS = ["setValues", "appendRow", "deleteRow", "deleteRows", "insertRowsAfter", "clearContent", "setValue", "setProperty", "deleteProperty", "flush"];
  const conversoes = [];
  const amb = {
    morta: false,
    conversoes,
    /* Uma planilha que entende os textos crus de outro jeito: (texto,
       emTextoSimples) → o que a célula guarda, ou undefined para valer o de
       sempre. Só um teste a põe, e o texto com apóstrofo não passa por ela. */
    outraInterpretacao: null,
    /* As linhas como estavam no último flush, só enquanto um teste quer
       saber o que acontece quando o buffer se perde. */
    espelho: null,
    conferirVida() { if (amb.morta) throw new Error("Exceeded maximum execution time"); },
    /* Há gravação desta execução que o flush ainda não mandou? */
    porEnviar: false,
    sujar() { amb.porEnviar = true; },
    espelhar() { amb.espelho = planilha.folhas.map((f) => [f, f.linhas.map((l) => l.slice()), f.maxLinhas]); },
    /* O rastro (v2.46): com `rastro` ligado, cada chamada ao Sheets fica
       anotada — aba, método e faixa —, para a medição mostrar DE ONDE vêm
       as viagens, e não só quantas são. Desligado, não guarda nada. */
    rastro: null,
    anotar(aba, metodo, detalhes) {
      if (amb.rastro) amb.rastro.push(Object.assign({ aba, metodo }, detalhes || {}));
    },
    interceptar(aba, metodo, detalhes) {
      amb.anotar(aba, metodo, detalhes);
      amb.ganchar(aba, metodo, detalhes);
    },
    /* Só os ganchos, sem anotar no rastro: o batchGet simulado dispara os
       ganchos de "getValues" de cada faixa que lê, para os testes de
       falha e de concorrência valerem nos dois caminhos de leitura. */
    ganchar(aba, metodo, detalhes) {
      amb.conferirVida();
      for (let i = 0; i < ganchos.length; i++) {
        const g = ganchos[i];
        if (g.escritas && !ESCRITAS.includes(metodo)) continue;
        if (g.aba && g.aba !== aba) continue;
        if (g.metodo && g.metodo !== metodo) continue;
        if (g.filtro && !g.filtro(detalhes || {})) continue;
        g.vez--;
        if (g.vez > 0) continue;
        ganchos.splice(i, 1);
        g.acao(detalhes || {});
        return;
      }
    },
  };

  const planilha = new Planilha("R.A.M.A. (teste)", contador, amb);
  const propriedades = new Map();
  const cache = new Map();

  /* A planilha simulada escreve na hora, então o flush não tem o que
     mandar — ele só fica contado, para os testes saberem que a gravação
     passou por ele antes de soltar a trava. Um teste pode fazê-lo falhar
     como o Google falharia ao enviar o buffer. */
  const controleDoFlush = { vezes: 0, falhar: 0 };
  global.SpreadsheetApp = {
    openById: () => { contador.abrirPlanilha++; return planilha; },
    getActiveSpreadsheet: () => { contador.abrirPlanilha++; return planilha; },
    flush: () => {
      amb.ganchar("PLANILHA", "flush");
      if (amb.espelho) amb.espelhar();
      amb.porEnviar = false;
      controleDoFlush.vezes++;
      if (controleDoFlush.falhar > 0) {
        controleDoFlush.falhar--;
        throw new Error("Service Spreadsheets failed while accessing document");
      }
    },
  };

  global.PropertiesService = {
    getScriptProperties: () => ({
      getProperty: (k) => {
        contador.propriedadesGet++;
        amb.ganchar("PROPRIEDADES", "getProperty", { chave: k });
        return propriedades.has(k) ? propriedades.get(k) : null;
      },
      getProperties: () => {
        contador.propriedadesGet++;
        amb.ganchar("PROPRIEDADES", "getProperties");
        const saida = {};
        propriedades.forEach((v, k) => { saida[k] = v; });
        return saida;
      },
      setProperty: (k, v) => {
        contador.propriedadesSet++;
        amb.ganchar("PROPRIEDADES", "setProperty", { chave: k });
        /* O limite do Google por valor: 9 KB. */
        if (Buffer.byteLength(String(v), "utf8") > 9 * 1024) throw new Error("Argument too large: value");
        /* E o do conjunto, dividido por tudo o que a instalação guarda:
           500 KB, contando chaves e valores. */
        let total = Buffer.byteLength(k + String(v), "utf8");
        propriedades.forEach((x, c) => { if (c !== k) total += Buffer.byteLength(c + x, "utf8"); });
        if (total > 500 * 1024) throw new Error("You have exceeded the property storage quota. Please remove some properties and try again.");
        propriedades.set(k, String(v));
      },
      deleteProperty: (k) => { contador.propriedadesSet++; amb.ganchar("PROPRIEDADES", "deleteProperty", { chave: k }); propriedades.delete(k); },
    }),
  };

  /* O CacheService de verdade guarda no máximo 100 KB por chave e
     descarta quando quer. O simulado respeita o limite de tamanho —
     ultrapassar tem de falhar aqui também, senão o teste passa e a
     produção perde o valor em silêncio. */
  const LIMITE_CACHE = 100 * 1024;
  const expiraEm = new Map();

  function vivo(k) {
    if (!cache.has(k)) return false;
    const prazo = expiraEm.get(k) || 0;
    if (prazo && Date.now() > prazo) { cache.delete(k); expiraEm.delete(k); return false; }
    return true;
  }

  const objetoDeCache = {
    get: (k) => { contador.cacheGet++; return vivo(k) ? cache.get(k) : null; },
    getAll: (chaves) => {
      contador.cacheGet++;
      const saida = {};
      (chaves || []).forEach((k) => { if (vivo(k)) saida[k] = cache.get(k); });
      return saida;
    },
    put: (k, v, segundos) => {
      contador.cachePut++;
      amb.conferirVida();
      const texto = String(v);
      if (texto.length > LIMITE_CACHE) throw new Error("Argument too large: value");
      cache.set(k, texto);
      expiraEm.set(k, segundos ? Date.now() + segundos * 1000 : 0);
    },
    putAll: (mapa, segundos) => {
      contador.cachePut++;
      Object.keys(mapa || {}).forEach((k) => {
        const texto = String(mapa[k]);
        if (texto.length > LIMITE_CACHE) throw new Error("Argument too large: value");
        cache.set(k, texto);
        expiraEm.set(k, segundos ? Date.now() + segundos * 1000 : 0);
      });
    },
    remove: (k) => { cache.delete(k); expiraEm.delete(k); },
    removeAll: (chaves) => { (chaves || []).forEach((k) => { cache.delete(k); expiraEm.delete(k); }); },
  };

  global.CacheService = {
    getScriptCache: () => objetoDeCache,
    getUserCache: () => objetoDeCache,
  };

  /* A trava sempre é obtida, a menos que o teste peça o contrário: o
     simulador roda uma execução por vez, e testar contenção real
     exigiria concorrência que não existe aqui. O que os testes conferem
     é que o código PASSA pela trava, e como ele reage quando ela nega. */
  /* `presa` diz se alguém obteve a trava e ainda não a soltou — é o que
     um teste confere para saber que um erro no meio não a deixou presa. */
  const controleDaTrava = { negar: false, obtidas: 0, negadas: 0, presa: false };

  global.LockService = {
    getScriptLock: () => ({
      tryLock: () => {
        contador.travas++;
        if (controleDaTrava.negar) { controleDaTrava.negadas++; return false; }
        controleDaTrava.obtidas++;
        controleDaTrava.presa = true;
        return true;
      },
      releaseLock: () => { controleDaTrava.presa = false; },
    }),
  };

  const controleDoServico = {
    ligado: false, chamadas: 0, faixas: 0, falhar: 0, mensagem: "",
    ligar() { this.ligado = true; global.Sheets = servicoSheets; },
    desligar() { this.ligado = false; delete global.Sheets; },
  };

  function colunaParaNumero(letras) {
    let n = 0;
    for (const ch of letras) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n;
  }

  /* "'NOME DA ABA'!B5:D9", "NOME!B5:D9" ou aberta, "'NOME'!B2:D" (até a
     última linha com conteúdo) → faixa numérica. */
  function lerA1(a1) {
    /* A linha inteira: "'ABA'!1:1". */
    const inteira = /^(?:'((?:[^']|'')+)'|([^!]+))!(\d+):(\d+)$/.exec(String(a1));
    if (inteira) {
      const nomeL = inteira[1] !== undefined ? inteira[1].replace(/''/g, "'") : inteira[2];
      const folhaL = planilha.folhas.find((x) => x.nome === nomeL);
      const largura = folhaL ? folhaL.getLastColumn() : 1;
      return { nome: nomeL, linha: Number(inteira[3]), coluna: 1, nl: Number(inteira[4]) - Number(inteira[3]) + 1, nc: Math.max(1, largura) };
    }
    const m = /^(?:'((?:[^']|'')+)'|([^!]+))!([A-Z]+)(\d+)(?::([A-Z]+)(\d*))?$/.exec(String(a1));
    if (!m) throw new Error("Unable to parse range: " + a1);
    const nome = (m[1] !== undefined ? m[1].replace(/''/g, "'") : m[2]);
    const c1 = colunaParaNumero(m[3]), l1 = Number(m[4]);
    const c2 = m[5] ? colunaParaNumero(m[5]) : c1;
    const aberta = !!m[5] && m[6] === "";
    const l2 = aberta ? null : (m[6] ? Number(m[6]) : l1);
    return { nome, linha: l1, coluna: c1, nl: aberta ? null : l2 - l1 + 1, nc: c2 - c1 + 1 };
  }

  const servicoSheets = {
    Spreadsheets: {
      Values: {
        batchGet(idDaPlanilha, opcoes) {
          const o = opcoes || {};
          contador.batchGet++;
          if (amb.porEnviar) contador.loteSemFlush++;
          controleDoServico.chamadas++;
          amb.anotar("*", "batchGet", { faixas: (o.ranges || []).length });
          if (controleDoServico.falhar > 0) {
            controleDoServico.falhar--;
            throw new Error(controleDoServico.mensagem || "API call to sheets.spreadsheets.values.batchGet failed with error: Internal error encountered.");
          }
          if (idDaPlanilha !== planilha.getId()) throw new Error("Requested entity was not found.");
          const formatado = o.valueRenderOption !== "UNFORMATTED_VALUE";
          const valueRanges = (o.ranges || []).map((a1) => {
            controleDoServico.faixas++;
            const f = lerA1(a1);
            const folha = planilha.folhas.find((x) => x.nome === f.nome);
            if (!folha) throw new Error("Unable to parse range: " + a1);
            if (f.nl === null) f.nl = Math.max(0, folha.linhas.length - f.linha + 1);
            amb.ganchar(f.nome, "getValues", { linha: f.linha, coluna: f.coluna, nl: f.nl, nc: f.nc, lote: true });
            contador.celulasLidas += f.nl * f.nc;
            const linhas = [];
            for (let i = 0; i < f.nl; i++) {
              const origem = folha.linhas[f.linha - 1 + i] || [];
              const alvo = [];
              for (let j = 0; j < f.nc; j++) {
                let v = valorDaCelula(origem[f.coluna - 1 + j]);
                /* A data chega já escrita, no formato da célula. */
                if (v instanceof Date) v = v.toISOString().slice(0, 10).split("-").reverse().join("/");
                contador.bytesLidos += v === undefined ? 0 : String(v).length;
                alvo.push(v === undefined || v === null ? "" : (formatado ? String(v) : v));
              }
              /* A API corta as células vazias do fim de cada linha… */
              while (alvo.length && alvo[alvo.length - 1] === "") alvo.pop();
              linhas.push(alvo);
            }
            /* …e as linhas vazias do fim da faixa. */
            while (linhas.length && !linhas[linhas.length - 1].length) linhas.pop();
            const saida = { range: a1, majorDimension: "ROWS" };
            if (linhas.length) saida.values = linhas;
            return saida;
          });
          return { spreadsheetId: idDaPlanilha, valueRanges };
        },
      },
    },
  };

  const bytesDe = (v) => (typeof v === "string" ? Buffer.from(v, "utf8") : Buffer.from(v));

  global.Utilities = {
    DigestAlgorithm: { SHA_256: "sha256" },
    Charset: { UTF_8: "utf8" },

    computeDigest(algoritmo, valor) {
      const h = createHash("sha256").update(bytesDe(valor)).digest();
      /* O Apps Script devolve bytes COM SINAL (-128..127). O backend
         conta com isso ao montar o hexadecimal, então o simulador
         precisa mentir do mesmo jeito. */
      return Array.from(h).map((b) => (b > 127 ? b - 256 : b));
    },

    computeHmacSha256Signature(valor, chave) {
      const h = createHmac("sha256", bytesDe(chave)).update(bytesDe(valor)).digest();
      return Array.from(h).map((b) => (b > 127 ? b - 256 : b));
    },

    newBlob(texto) {
      return { getBytes: () => Array.from(Buffer.from(String(texto), "utf8")).map((b) => (b > 127 ? b - 256 : b)) };
    },

    getUuid: () => randomUUID(),

    /* O bastante do formato do Java para o que o backend usa (dd, MM,
       yyyy, HH, mm e texto entre aspas simples), no fuso pedido. */
    formatDate(data, fuso, padrao) {
      const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
        timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      }).formatToParts(data).map((x) => [x.type, x.value]));
      const troca = { dd: p.day, MM: p.month, yyyy: p.year, HH: p.hour, mm: p.minute };
      return String(padrao).split(/('[^']*')/).map((parte) =>
        parte.startsWith("'") ? parte.slice(1, -1) : parte.replace(/yyyy|dd|MM|HH|mm/g, (k) => troca[k])).join("");
    },
  };

  global.ContentService = {
    MimeType: { JSON: "application/json" },
    createTextOutput(texto) {
      return { _texto: texto, setMimeType() { return this; }, getContent() { return this._texto; } };
    },
  };

  /* O backend registra em console.error/warn quando algo estoura. Nos
     testes isso é ruído, mas o silêncio total esconderia um erro real —
     então fica guardado para quem quiser conferir. */
  const registros = [];
  global.console = Object.assign(Object.create(console), {
    log: () => {},
    info: () => {},
    warn: (...a) => registros.push(["warn", a.join(" ")]),
    error: (...a) => registros.push(["error", a.join(" ")]),
  });

  return {
    planilha,
    propriedades,
    cache,
    interpretarComo(fn) { amb.outraInterpretacao = fn || null; },
    registros,
    contador,
    conversoes,
    trava: controleDaTrava,
    flush: controleDoFlush,
    travasPedidas: () => contador.travas,

    /* A próxima chamada casada estoura, como um serviço do Google que
       caiu no meio. { aba, metodo, vez, filtro, mensagem } */
    falharUmaVez(opcoes) {
      const o = opcoes || {};
      ganchos.push({
        aba: o.aba, metodo: o.metodo, vez: o.vez || 1, filtro: o.filtro, escritas: o.escritas,
        acao: () => { throw new Error(o.mensagem || "Service Spreadsheets failed while accessing document"); },
      });
    },

    /* Roda `fn` imediatamente antes da chamada casada — a chamada segue
       depois, normalmente. É o jeito de pôr "outra pessoa" no meio de
       uma execução. */
    antesDe(opcoes, fn) {
      const o = opcoes || {};
      ganchos.push({ aba: o.aba, metodo: o.metodo, vez: o.vez || 1, filtro: o.filtro, acao: fn });
    },

    /* Encerra a execução na chamada casada (ver o alto do arquivo). Com
       `escritas: true`, conta só o que grava: planilha, propriedades e
       flush. */
    matarEm(opcoes) {
      const o = opcoes || {};
      if (o.perderBuffer) amb.espelhar();
      ganchos.push({
        aba: o.aba, metodo: o.metodo, vez: o.vez || 1, filtro: o.filtro, escritas: o.escritas,
        acao: () => {
          amb.morta = true;
          if (amb.espelho) amb.espelho.forEach(([f, linhas, max]) => { f.linhas = linhas.map((l) => l.slice()); f.maxLinhas = max; });
          amb.espelho = null;
          throw new Error("Exceeded maximum execution time");
        },
      });
    },
    /* Outra execução, de quem quer que seja: a trava da que morreu já foi
       solta pelo Google. Diz se a anterior tinha mesmo morrido. */
    novaExecucao() { const m = amb.morta; amb.morta = false; amb.espelho = null; amb.porEnviar = false; controleDaTrava.presa = false; return m; },

    /* O serviço avançado do Sheets (v2.46). Desligado por padrão — é o
       que acontece numa implantação que não o habilitou, e o backend tem
       de funcionar igual. Ligado, `Sheets.Spreadsheets.Values.batchGet`
       responde como a API de verdade: linhas e células vazias no FIM de
       cada faixa são omitidas (e uma faixa toda vazia vem sem `values`),
       números e booleanos chegam como tais com UNFORMATTED_VALUE.
       `falhar` derruba as próximas N chamadas com a mensagem dada. */
    servicoAvancado: controleDoServico,

    /* O rastro: liga, roda o que quiser, e `tirarRastro()` devolve as
       chamadas anotadas (e desliga). */
    ligarRastro() { amb.rastro = []; },
    tirarRastro() { const r = amb.rastro || []; amb.rastro = null; return r; },

    ganchosPendentes: () => ganchos.length,
    removerGanchos: () => { ganchos.length = 0; },

    /* Quantos bytes de resposta o backend devolveu — o outro número que
       o relatório compara, porque uma resposta menor viaja mais rápido
       para quem está do outro lado. */
    tamanhoDaResposta(texto) { return Buffer.byteLength(String(texto), "utf8"); },

    limpar() {
      ganchos.length = 0;
      amb.morta = false;
      amb.espelho = null;
      amb.porEnviar = false;
      amb.outraInterpretacao = null;
      planilha.folhas = [];
      cache.clear();
      expiraEm.clear();
      registros.length = 0;
      conversoes.length = 0;
      contador.zerar();
      controleDaTrava.negar = false;
      controleDaTrava.obtidas = 0;
      controleDaTrava.negadas = 0;
      controleDaTrava.presa = false;
      controleDoFlush.vezes = 0;
      controleDoFlush.falhar = 0;
      controleDoServico.desligar();
      controleDoServico.chamadas = 0;
      controleDoServico.faixas = 0;
      controleDoServico.falhar = 0;
      controleDoServico.mensagem = "";
    },
  };
}

/* Chama o backend como se fosse uma requisição de verdade: JSON entra
   por doPost, JSON sai. Testar as funções por dentro pularia justamente
   o roteamento e a validação de sessão, que é onde a segurança mora. */
export function chamar(global, corpo) {
  const resposta = global.doPost({ postData: { contents: JSON.stringify(corpo) } });
  /* Execução que termina manda o que faltava. */
  if (fimDaExecucao.has(global)) fimDaExecucao.get(global)();
  return JSON.parse(resposta.getContent());
}

/* Igual à anterior, mas devolve também o tamanho do que trafegou. */
export function chamarMedindo(global, corpo) {
  const resposta = global.doPost({ postData: { contents: JSON.stringify(corpo) } });
  if (fimDaExecucao.has(global)) fimDaExecucao.get(global)();
  const texto = resposta.getContent();
  return { dados: JSON.parse(texto), bytes: Buffer.byteLength(texto, "utf8") };
}
