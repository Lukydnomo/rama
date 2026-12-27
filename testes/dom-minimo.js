/* =====================================================================
   R.A.M.A. — um DOM mínimo para testes de tela sem navegador
   ---------------------------------------------------------------------
   Só o que U.el, RAMAUI.modal, RAMAUI.campo e as telas usam: árvore de
   nós, atributos, classes, dataset, eventos (com borbulha), foco e uma
   busca por seletor simples (etiqueta, .classe, #id, [atributo],
   [atributo="valor"], descendência e vírgula). Não calcula layout: tudo
   mede zero. Serve para clicar nos controles REAIS de uma tela; o que
   depende de pintura se confere no navegador.

     instalar(globalThis)  põe document, Node, Event… no lugar
     clicar(no), escrever(no, texto), escolher(select, valor)
   ===================================================================== */

export class No {
  constructor(tag) {
    this.tagName = tag ? tag.toUpperCase() : undefined; this.nodeType = tag ? 1 : 3; this.childNodes = []; this.parentNode = null;
    this.atributos = {}; this.ouvintes = {}; this.style = { setProperty() {}, removeProperty() {} }; this._texto = ""; this._valor = undefined;
    const no = this;
    this.dataset = new Proxy({}, {
      get: (_, k) => typeof k === "string" ? no.atributos["data-" + k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())] : undefined,
      set: (_, k, v) => { no.atributos["data-" + k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())] = String(v); return true; },
      deleteProperty: (_, k) => { delete no.atributos["data-" + k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())]; return true; },
    });
    this.classList = {
      lista: () => (no.atributos.class || "").split(/\s+/).filter(Boolean),
      contains: (c) => no.classList.lista().includes(c),
      add: (...cs) => { no.className = [...new Set(no.classList.lista().concat(cs))].join(" "); },
      remove: (...cs) => { no.className = no.classList.lista().filter((c) => !cs.includes(c)).join(" "); },
      toggle: (c, v) => { const por = v === undefined ? !no.classList.contains(c) : !!v; por ? no.classList.add(c) : no.classList.remove(c); return por; },
    };
  }
  get className() { return this.atributos.class || ""; }
  set className(v) { this.atributos.class = String(v); }
  get id() { return this.atributos.id || ""; }
  set id(v) { this.atributos.id = String(v); }
  get type() { return this.atributos.type || (this.tagName === "INPUT" ? "text" : ""); }
  set type(v) { this.atributos.type = String(v); }
  get name() { return this.atributos.name || ""; }
  get hidden() { return "hidden" in this.atributos; }
  set hidden(v) { if (v) this.atributos.hidden = ""; else delete this.atributos.hidden; }
  get disabled() { return "disabled" in this.atributos; }
  set disabled(v) { if (v) this.atributos.disabled = ""; else delete this.atributos.disabled; }
  get open() { return "open" in this.atributos; }
  set open(v) { if (v) this.atributos.open = ""; else delete this.atributos.open; }
  get checked() { return this._marcado === undefined ? "checked" in this.atributos : this._marcado; }
  set checked(v) { this._marcado = !!v; }
  get value() {
    if (this.tagName === "SELECT") { const o = this.querySelectorAll("option"); const s = o.find((x) => x._sel) || o.find((x) => "selected" in x.atributos && x._sel === undefined) || o[0]; return s ? s.value : ""; }
    if (this._valor !== undefined) return this._valor;
    return this.tagName === "TEXTAREA" ? this.textContent : (this.atributos.value || "");
  }
  set value(v) { if (this.tagName === "SELECT") this.querySelectorAll("option").forEach((o) => { o._sel = o.value === String(v); }); else this._valor = String(v); }
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
  get firstChild() { return this.childNodes[0] || null; }
  get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
  get firstElementChild() { return this.children[0] || null; }
  get parentElement() { return this.parentNode; }
  get nextSibling() { const p = this.parentNode; return p ? p.childNodes[p.childNodes.indexOf(this) + 1] || null : null; }
  get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return !!n._raiz; }
  get offsetParent() { return this.isConnected ? this.parentNode : null; }
  get textContent() { return this.nodeType === 3 ? this._texto : this.childNodes.map((n) => n.textContent).join(""); }
  set textContent(v) { if (this.nodeType === 3) { this._texto = String(v); return; } this.childNodes.slice().forEach((n) => this.removeChild(n)); if (v !== "" && v != null) { const t = new No(); t._texto = String(v); this.appendChild(t); } }
  set innerHTML(v) { this.textContent = ""; void v; }
  appendChild(n) { return this.insertBefore(n, null); }
  append(...l) { l.forEach((n) => this.appendChild(n)); }
  insertBefore(n, ref) { if (n.parentNode) n.parentNode.removeChild(n); const i = ref ? this.childNodes.indexOf(ref) : -1; if (i < 0) this.childNodes.push(n); else this.childNodes.splice(i, 0, n); n.parentNode = this; return n; }
  removeChild(n) { this.childNodes = this.childNodes.filter((x) => x !== n); n.parentNode = null; if (No.documento && n.contains(No.documento.activeElement)) No.documento.activeElement = No.documento.body; return n; }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  replaceWith(n) { const p = this.parentNode; if (!p) return; p.insertBefore(n, this); p.removeChild(this); }
  contains(n) { while (n) { if (n === this) return true; n = n.parentNode; } return false; }
  setAttribute(k, v) { this.atributos[k] = String(v); }
  getAttribute(k) { return k in this.atributos ? this.atributos[k] : null; }
  hasAttribute(k) { return k in this.atributos; }
  removeAttribute(k) { delete this.atributos[k]; }
  addEventListener(t, f) { (this.ouvintes[t] = this.ouvintes[t] || []).push(f); }
  removeEventListener(t, f) { this.ouvintes[t] = (this.ouvintes[t] || []).filter((x) => x !== f); }
  dispatchEvent(ev) {
    ev.target = ev.target || this; let n = this;
    while (n) { ev.currentTarget = n; (n.ouvintes[ev.type] || []).slice().forEach((f) => f.call(n, ev)); if (ev._parado || ev.bubbles === false) break; n = n.parentNode; }
    return !ev.defaultPrevented;
  }
  get labels() {
    let topo = this; while (topo.parentNode) topo = topo.parentNode;
    return topo.querySelectorAll ? topo.querySelectorAll("label").filter((l) => (this.id && l.getAttribute("for") === this.id) || (!l.getAttribute("for") && l.contains(this))) : [];
  }
  get options() { return this.tagName === "SELECT" ? this.querySelectorAll("option") : undefined; }
  click() { if (!this.disabled) this.dispatchEvent(new Evento("click")); }
  focus() { if (No.documento) No.documento.activeElement = this; }
  blur() { if (No.documento) No.documento.activeElement = No.documento.body; }
  select() {} setSelectionRange() {} scrollIntoView() {} animate() { return { finished: Promise.resolve(), cancel() {} }; }
  getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  matches(sel) { return sel.split(",").some((s) => casa(this, s.trim())); }
  closest(sel) { let n = this; while (n && n.nodeType === 1) { if (n.matches(sel)) return n; n = n.parentNode; } return null; }
  querySelectorAll(sel) { const out = []; const anda = (n) => n.children.forEach((c) => { if (c.matches(sel)) out.push(c); anda(c); }); anda(this); return out; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
function partesDe(simples) { return simples.match(/^[a-zA-Z][\w-]*|\*|\.[\w-]+|#[\w-]+|\[[^\]]+\]|:not\([^)]*\)|:[\w-]+/g) || []; }
function casaSimples(n, simples) {
  return partesDe(simples).every((p) => {
    if (p === "*") return true;
    if (p[0] === ".") return n.classList.contains(p.slice(1));
    if (p[0] === "#") return n.id === p.slice(1);
    if (p[0] === "[") { const m = /^\[([\w-]+)(?:=["']?(.*?)["']?)?\]$/.exec(p); return !!m && (m[2] === undefined ? n.hasAttribute(m[1]) : (m[1] === "type" ? n.type : n.getAttribute(m[1])) === m[2]); }
    if (p.startsWith(":not(")) return !casaSimples(n, p.slice(5, -1));
    if (p[0] === ":") return p === ":checked" ? n.checked : false;
    return n.tagName === p.toUpperCase();
  });
}
function casa(n, sel) {
  const passos = sel.replace(/\s*>\s*/g, " ").split(/\s+/);
  if (!casaSimples(n, passos.pop())) return false;
  let p = n.parentNode;
  while (passos.length) { const alvo = passos.pop(); while (p && !(p.nodeType === 1 && casaSimples(p, alvo))) p = p.parentNode; if (!p) return false; p = p.parentNode; }
  return true;
}
export class Evento { constructor(t, o) { this.type = t; Object.assign(this, { bubbles: true }, o); } preventDefault() { this.defaultPrevented = true; } stopPropagation() { this._parado = true; } }

export function instalar(g) {
  const doc = new No("#document"); doc._raiz = true; No.documento = doc;
  doc.documentElement = doc.appendChild(new No("html"));
  doc.head = doc.documentElement.appendChild(new No("head")); doc.body = doc.documentElement.appendChild(new No("body"));
  doc.activeElement = doc.body; doc.currentScript = null; doc.visibilityState = "visible"; doc.readyState = "complete";
  doc.createElement = (t) => new No(t); doc.createElementNS = (_, t) => new No(t);
  doc.createTextNode = (t) => { const n = new No(); n._texto = String(t); return n; };
  doc.createDocumentFragment = () => new No("fragment");
  doc.createTreeWalker = (raiz) => {
    const textos = []; const anda = (n) => n.childNodes.forEach((c) => { if (c.nodeType === 3) textos.push(c); else anda(c); }); anda(raiz);
    let i = -1; return { currentNode: raiz, nextNode() { i++; this.currentNode = textos[i] || null; return this.currentNode; } };
  };
  doc.getElementById = (id) => doc.querySelector("#" + id);
  const guarda = () => { const m = {}; return { getItem: (k) => k in m ? m[k] : null, setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; };
  const por = (k, v) => Object.defineProperty(g, k, { value: v, configurable: true, writable: true });
  por("window", g); por("document", doc); por("Node", No); por("HTMLElement", No); por("Event", Evento); por("CustomEvent", Evento);
  por("NodeFilter", { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2, FILTER_SKIP: 3 });
  por("navigator", { onLine: true, userAgent: "teste" });
  por("location", { href: "http://localhost/ficha/", search: "", origin: "http://localhost", pathname: "/ficha/", hash: "" });
  por("localStorage", guarda()); por("sessionStorage", guarda());
  por("matchMedia", () => ({ matches: true, addEventListener() {}, addListener() {} }));
  por("getComputedStyle", () => ({ getPropertyValue: () => "" }));
  por("requestAnimationFrame", (f) => setTimeout(f, 0)); por("cancelAnimationFrame", clearTimeout);
  por("addEventListener", () => {}); por("removeEventListener", () => {}); por("scrollTo", () => {}); por("scrollY", 0); por("innerHeight", 800); por("innerWidth", 1200);
  return doc;
}
export function clicar(n) { if (!n) throw new Error("clicar: não achei o controle"); n.focus(); n.click(); }
export function escrever(n, texto) { if (!n) throw new Error("escrever: não achei o campo"); n.focus(); n.value = texto; n.dispatchEvent(new Evento("input")); n.dispatchEvent(new Evento("change")); }
export function escolher(n, valor) { if (!n) throw new Error("escolher: não achei o seletor"); n.value = valor; if (n.value !== valor) throw new Error("escolher: opção ausente " + valor); n.dispatchEvent(new Evento("change")); }
