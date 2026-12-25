/* =========================================================================
   3D GRAPHER — the equation language
   -------------------------------------------------------------------------
   Text  ->  tokens  ->  syntax tree  ->  GLSL (drawn by scene.js)
                                      ->  number (evaluate(), for swatches,
                                          list lengths and tests)

   Only this restricted maths language is ever turned into shader code, so a
   student's text can never run as script.

   What students can write
     s(u,v) = (cos(2piu) sin(piv), sin(2piu) sin(piv), cos(piv))
     a = 1.5                 a slider
     k = [-1...1]            a list: anything using k is drawn once per value
     w = [-1.35,-1.2...1.35] a list with a step
     hsv(26, 0.35, 0.95)     a colour (hue in degrees)
     {v < 0.5: 1, 0}         piecewise
     p.x, |p|, p*b           parts, length, dot product
     (p.x, p.y, 0) with p = s(u,v)
   u and v always run from 0 to 1.
========================================================================= */

export class MathError extends Error {}
const fail = (m) => { throw new MathError(m); };

/* ── Tokens ─────────────────────────────────────────────────────────── */
const FN1 = ["sin", "cos", "tan", "arctan", "sqrt", "abs", "exp", "ln", "floor", "sign"];
const FN2 = ["max", "min", "mod"];
const FN3 = ["hsv", "rgb"];
export const BUILTINS = new Set([...FN1, ...FN2, ...FN3]);
const WORDS = [...BUILTINS, "with", "pi"].sort((a, b) => b.length - a.length);

export function tokenize(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i], rest = src.slice(i);
    let m;
    if (/\s/.test(c)) { i++; continue; }
    if ((m = /^(\.\.\.|…)/.exec(rest))) { out.push({ t: "...", s: m[0], i }); i += m[0].length; continue; }
    if ((m = /^(\d+(\.(?!\.)\d*)?|\.\d+)/.exec(rest))) { out.push({ t: "num", v: parseFloat(m[0]), s: m[0], i }); i += m[0].length; continue; }
    if (c === "π") { out.push({ t: "id", v: "pi", s: c, i }); i++; continue; }
    if (/[A-Za-z]/.test(c)) {
      if ((m = /^[A-Za-z]_[A-Za-z0-9]+/.exec(rest))) { out.push({ t: "id", v: m[0], s: m[0], i }); i += m[0].length; continue; }
      const w = WORDS.find((x) => rest.startsWith(x));
      if (w === "with") out.push({ t: "with", s: w, i });
      else out.push({ t: "id", v: w || c, s: w || c, i });
      i += (w || c).length; continue;
    }
    if ((m = /^(<=|>=|[-+*/^(),\[\]{}|=<>:.·−≤≥])/.exec(rest))) {
      const t = { "·": "*", "−": "-", "≤": "<=", "≥": ">=" }[m[0]] || m[0];
      out.push({ t, s: m[0], i }); i += m[0].length; continue;
    }
    fail(`I don't know the symbol "${c}"`);
  }
  return out;
}

/* ── Parser ─────────────────────────────────────────────────────────── */
/* `fns` holds the names defined as functions, so f(x) is a call but
   a(x) with a = 2 is a multiplication. */
function parseTokens(toks, fns, params) {
  let p = 0, inAbs = 0;
  const peek = () => toks[p]?.t;
  const eat = (t) => {
    if (peek() !== t) fail(toks[p] ? `Expected "${t}" before "${toks[p].s}"` : `Missing "${t}" at the end`);
    return toks[p++];
  };
  const list = (end) => {
    const a = [expr()];
    while (peek() === ",") { p++; a.push(expr()); }
    if (end) eat(end);
    return a;
  };
  const fresh = (f) => { const s = inAbs; inAbs = 0; const r = f(); inAbs = s; return r; };

  function expr() {
    let e = sum();
    if (peek() === "with") {
      p++;
      const name = eat("id").v; eat("=");
      e = { k: "with", name, val: sum(), body: e };
    }
    return e;
  }
  function sum() {
    let e = product();
    while (peek() === "+" || peek() === "-") { const op = toks[p++].t; e = { k: "bin", op, a: e, b: product() }; }
    return e;
  }
  const starts = () => {
    const t = peek();
    return t === "id" || t === "num" || t === "(" || t === "[" || t === "{" || (t === "|" && !inAbs);
  };
  function product() {
    let e = unary();
    for (;;) {
      if (peek() === "*" || peek() === "/") { const op = toks[p++].t; e = { k: "bin", op, a: e, b: unary() }; }
      else if (starts()) e = { k: "bin", op: "*", a: e, b: power() };
      else return e;
    }
  }
  function unary() {
    if (peek() === "-") { p++; return { k: "neg", a: unary() }; }
    if (peek() === "+") { p++; return unary(); }
    return power();
  }
  function power() {
    let e = atom();
    while (peek() === ".") {
      p++;
      const c = eat("id").v;
      if (!"xyz".includes(c) || c.length > 1) fail("After a dot use x, y or z");
      e = { k: "part", c, a: e };
    }
    if (peek() === "^") { p++; const ex = peek() === "-" ? unary() : power(); e = { k: "pow", a: e, b: ex }; }
    return e;
  }
  function atom() {
    const t = toks[p];
    if (!t) fail("The equation stops too early");
    p++;
    if (t.t === "num") return { k: "num", v: t.v };
    if (t.t === "id") {
      if (t.v === "pi") return { k: "num", v: Math.PI };
      const isFn = BUILTINS.has(t.v) || (fns.has(t.v) && !params.includes(t.v));
      if (isFn) {
        if (peek() !== "(") fail(`${t.v} needs brackets, like ${t.v}(…)`);
        p++;
        return { k: "call", f: t.v, args: fresh(() => list(")")) };
      }
      return { k: "var", n: t.v };
    }
    if (t.t === "(") {
      const a = fresh(() => list(")"));
      if (a.length === 1) return a[0];
      if (a.length !== 3) fail("A 3D point needs three numbers: (x, y, z)");
      return { k: "vec", a };
    }
    if (t.t === "[") {
      return fresh(() => {
        const a = [expr()];
        while (peek() === ",") { p++; if (peek() === "...") break; a.push(expr()); }
        if (peek() === "...") {
          p++; if (peek() === ",") p++;
          const to = expr(); eat("]");
          if (a.length > 2) fail("Write a list as [first...last] or [first, second...last]");
          return { k: "range", from: a[0], next: a[1] || null, to };
        }
        eat("]");
        return { k: "list", a };
      });
    }
    if (t.t === "{") {
      return fresh(() => {
        const cases = []; let other = null;
        for (;;) {
          const l = sum(), op = peek();
          if (["<", ">", "<=", ">="].includes(op)) {
            p++; const r = sum(); eat(":");
            cases.push({ op, l, r, v: sum() });
          } else { other = l; break; }
          if (peek() === ",") p++; else break;
        }
        eat("}");
        if (!cases.length) fail("A piecewise needs a condition, like {v < 0.5: 1, 0}");
        return { k: "cases", cases, other };
      });
    }
    if (t.t === "|") { const s = inAbs; inAbs = 1; const e = sum(); inAbs = s; eat("|"); return { k: "abs", a: e }; }
    fail(`Didn't expect "${t.s}" here`);
  }
  const e = expr();
  if (p < toks.length) fail(`Didn't expect "${toks[p].s}" here`);
  return e;
}

/* Split "name(params) = body" / "name = body" / "body". */
export function readHead(src) {
  const toks = tokenize(src);
  const eq = toks.findIndex((t) => t.t === "=");
  const wi = toks.findIndex((t) => t.t === "with");
  if (eq < 0 || (wi >= 0 && wi < eq)) return { toks };
  const L = toks.slice(0, eq), body = toks.slice(eq + 1);
  if (L[0]?.t !== "id" || BUILTINS.has(L[0].v) || L[0].v === "pi") fail("Start with a name, like a = … or f(u,v) = …");
  if (L.length === 1) return { name: L[0].v, toks: body };
  const ps = L.slice(2, -1);
  if (L[1].t !== "(" || L.at(-1).t !== ")" || !ps.length || ps.some((t, i) => t.t !== (i % 2 ? "," : "id")) || ps.length % 2 === 0)
    fail("Write a function like f(u,v) = …");
  return { name: L[0].v, params: ps.filter((_, i) => i % 2 === 0).map((t) => t.v), toks: body };
}

/* ── Program: every row together ────────────────────────────────────── */
/* rows: [{ id, src, color }] -> { defs, items: Map(id -> item) }
   item: { kind: "empty|define|slider|colour|surface", ast, error } */
export function compileProgram(rows) {
  const defs = new Map(), items = new Map(), heads = new Map(), fns = new Set();
  for (const r of rows) {
    if (!r.src.trim()) { items.set(r.id, { kind: "empty" }); continue; }
    try {
      const h = readHead(r.src);
      heads.set(r.id, h);
      if (h.params) fns.add(h.name);
    } catch (e) { items.set(r.id, { kind: "define", error: note(e) }); }
  }
  for (const r of rows) {
    const h = heads.get(r.id);
    if (!h) continue;
    const it = {};
    try {
      it.ast = parseTokens(h.toks, fns, h.params || []);
      if (h.name === "z" && !h.params) { it.kind = "surface"; it.ast = graphOfZ(it.ast); }
      else if (h.name) {
        if (!h.params && "uv".includes(h.name)) fail(`${h.name} is already taken: it runs from 0 to 1 across every surface`);
        if (defs.has(h.name)) fail(`${h.name} is already defined in another row`);
        const n = numberIn(it.ast);
        const d = { name: h.name, params: h.params || null, ast: it.ast, slider: !h.params && n !== null };
        if (d.slider) d.value = n;
        defs.set(h.name, d);
        it.name = h.name;
        it.kind = d.slider ? "slider" : /^C_/.test(h.name) && !h.params ? "colour" : "define";
      } else it.kind = "surface";
    } catch (e) { it.error = note(e); it.kind ||= h.name ? "define" : "surface"; }
    items.set(r.id, it);
  }
  const prog = { defs, items, fns };
  for (const r of rows) {
    const it = items.get(r.id);
    if (it.error || it.kind === "empty") continue;
    try {
      if (it.kind === "surface") {
        it.colorAst = parseTokens(tokenize(r.color || "hsv(250,0.05,0.68)"), fns, []);
        it.shader = emitSurface(prog, it.ast, it.colorAst);
      } else if (it.kind !== "slider" && !defs.get(it.name).params) {
        new Emitter(prog).variable(it.name);
      }
    } catch (e) { it.error = note(e); }
  }
  return prog;
}
const note = (e) => {
  if (e instanceof MathError) return e.message;
  if (e instanceof RangeError) return "This refers back to itself";
  throw e;
};
const numberIn = (a) => (a.k === "num" ? a.v : a.k === "neg" && a.a.k === "num" ? -a.a.v : null);
/* z = f(x, y) is drawn as (x, y, f) with x and y running from -5 to 5. */
function graphOfZ(f) {
  const ax = (n) => ({ k: "bin", op: "*", a: { k: "num", v: 10 }, b: { k: "bin", op: "-", a: { k: "var", n }, b: { k: "num", v: 0.5 } } });
  return { k: "with", name: "x", val: ax("u"), body: { k: "with", name: "y", val: ax("v"), body: { k: "vec", a: [{ k: "var", n: "x" }, { k: "var", n: "y" }, f] } } };
}

/* ── GLSL ───────────────────────────────────────────────────────────── */
/* Types: f number, v point, c colour. Lists are not a type: a list picks its
   element with the instance number, so one draw call repeats the surface and
   lists of different lengths stop at the shortest. */
const TY = { f: "float", v: "vec3", c: "vec3" };
const lit = (x) => { const s = String(+x.toPrecision(9)); return /[.e]/.test(s) ? (/\./.test(s) ? s : s.replace("e", ".0e")) : s + ".0"; };

class Emitter {
  constructor(prog) { this.prog = prog; this.done = new Map(); this.code = []; this.uniforms = new Set(); this.n = 0; }

  unit(key, scope, ast, sig) {
    if (this.done.has(key)) {
      const d = this.done.get(key);
      if (d === "busy") fail("This refers back to itself");
      return d;
    }
    this.done.set(key, "busy");
    const cx = { scope, pre: [], len: Infinity };
    const [e, t] = this.ex(ast, cx);
    const name = "m" + this.n++;
    this.code.push(`${TY[t]} ${name}(${sig}){${cx.pre.join("")}return ${e};}`);
    const d = { name, t, len: cx.len };
    this.done.set(key, d);
    return d;
  }
  variable(n) {
    const d = this.prog.defs.get(n);
    if (!d) fail(`${n} isn't defined yet`);
    if (d.params) fail(`${n} is a function: write ${n}(${d.params.join(",")})`);
    if (d.slider) { this.uniforms.add(n); return { e: "k_" + n, t: "f", len: Infinity }; }
    const u = this.unit(n, {}, d.ast, "");
    return { e: u.name + "()", t: u.t, len: u.len };
  }
  num(a, cx, what) { const [e, t] = this.ex(a, cx); if (t !== "f") fail(`${what} needs a number, not a ${t === "v" ? "point" : "colour"}`); return e; }

  ex(a, cx) {
    switch (a.k) {
      case "num": return [lit(a.v), "f"];
      case "var": {
        const s = cx.scope[a.n];
        if (s) return s;
        if (a.n === "u" || a.n === "v") return ["g" + a.n, "f"];
        if (a.n === "e" && !this.prog.defs.has("e")) return [lit(Math.E), "f"];
        const r = this.variable(a.n);
        cx.len = Math.min(cx.len, r.len);
        return [r.e, r.t];
      }
      case "neg": { const [e, t] = this.ex(a.a, cx); if (t === "c") fail("Colours can't be negative"); return [`(-${e})`, t]; }
      case "abs": { const [e, t] = this.ex(a.a, cx); return [t === "f" ? `abs(${e})` : `length(${e})`, "f"]; }
      case "part": { const [e, t] = this.ex(a.a, cx); if (t !== "v") fail(`.${a.c} only works on a point`); return [`(${e}).${a.c}`, "f"]; }
      case "vec": return [`vec3(${a.a.map((x) => this.num(x, cx, "Each part of a point")).join(",")})`, "v"];
      case "with": {
        const v = this.ex(a.val, cx), n = "w" + this.n++;
        cx.pre.push(`${TY[v[1]]} ${n}=${v[0]};`);
        const old = cx.scope;
        cx.scope = { ...old, [a.name]: [n, v[1]] };
        const r = this.ex(a.body, cx);
        cx.scope = old;
        return r;
      }
      case "bin": {
        const [x, s] = this.ex(a.a, cx), [y, t] = this.ex(a.b, cx);
        if (s === "c" || t === "c") fail("Change a colour inside hsv(…), not outside it");
        if (a.op === "+" || a.op === "-") {
          if (s !== t) fail(`You can't ${a.op === "+" ? "add" : "subtract"} a number and a point`);
          return [`(${x}${a.op}${y})`, s];
        }
        if (a.op === "/") { if (t === "v") fail("You can't divide by a point"); return [`(${x}/${y})`, s]; }
        if (s === "v" && t === "v") return [`dot(${x},${y})`, "f"];
        return [`(${x}*${y})`, s === "v" || t === "v" ? "v" : "f"];
      }
      case "pow": {
        const b = numberIn(a.b);
        if (a.a.k === "var" && a.a.n === "e" && !cx.scope.e && !this.prog.defs.has("e")) return [`exp(${this.num(a.b, cx, "A power")})`, "f"];
        const x = this.num(a.a, cx, "A power");
        if (b === 2) return [`sq(${x})`, "f"];
        return [`pw(${x},${this.num(a.b, cx, "A power")})`, "f"];
      }
      case "list": case "range": {
        let vals;
        if (a.k === "list") vals = a.a.map((x) => this.ex(x, cx));
        else {
          const at = (x) => { const v = evaluate(this.prog, x, {}); if (typeof v !== "number" || !isFinite(v)) fail("A list range needs plain numbers"); return v; };
          const from = at(a.from), step = a.next ? at(a.next) - from : 1, n = Math.floor((at(a.to) - from) / step + 1e-6) + 1;
          if (!(n >= 1)) fail("This list range has nothing in it");
          if (n > 200) fail("Keep lists to 200 values or fewer");
          cx.len = Math.min(cx.len, n);
          return [`(${lit(from)}+${lit(step)}*float(gi))`, "f"];
        }
        const t = vals[0][1];
        if (vals.some((x) => x[1] !== t)) fail("Everything in a list must be the same kind");
        cx.len = Math.min(cx.len, vals.length);
        return [`${TY[t]}[${vals.length}](${vals.map((x) => x[0]).join(",")})[min(gi,${vals.length - 1})]`, t];
      }
      case "cases": {
        const o = a.other ? this.ex(a.other, cx) : ["0.0", "f"];
        return [a.cases.reduceRight((rest, c) => {
          const [v, t] = this.ex(c.v, cx);
          if (t !== o[1]) fail("Every branch of { } must be the same kind");
          return `(${this.num(c.l, cx, "A comparison")}${c.op}${this.num(c.r, cx, "A comparison")}?${v}:${rest})`;
        }, o[0]), o[1]];
      }
      case "call": return this.call(a, cx);
    }
  }
  call(a, cx) {
    const need = (n) => { if (a.args.length !== n) fail(`${a.f} needs ${n} value${n > 1 ? "s" : ""}, but got ${a.args.length}`); };
    if (BUILTINS.has(a.f)) {
      need(FN1.includes(a.f) ? 1 : FN2.includes(a.f) ? 2 : 3);
      const x = a.args.map((y) => this.num(y, cx, a.f));
      const g = { ln: "log", arctan: "atan", sqrt: "rt", hsv: "hsv", rgb: "rgb" }[a.f] || a.f;
      return [`${g}(${x.join(",")})`, FN3.includes(a.f) ? "c" : "f"];
    }
    const d = this.prog.defs.get(a.f);
    if (!d) fail(`${a.f} has a mistake in its own row`);
    need(d.params.length);
    const args = a.args.map((x) => this.ex(x, cx));
    const scope = {};
    d.params.forEach((q, i) => { scope[q] = ["a" + i, args[i][1]]; });
    const u = this.unit(d.name + ":" + args.map((x) => x[1]).join(""), scope, d.ast, args.map((x, i) => `${TY[x[1]]} a${i}`).join(","));
    cx.len = Math.min(cx.len, u.len);
    return [`${u.name}(${args.map((x) => x[0]).join(",")})`, u.t];
  }
}

const PRELUDE = `
precision highp float; precision highp int;
float gu, gv; int gi;
float sq(float x){return x*x;}
float rt(float x){return sqrt(max(x,0.));}
float pw(float a,float b){float r=pow(max(abs(a),1e-20),b);return a<0.&&mod(b,2.)==1.?-r:r;}
vec3 rgb(float r,float g,float b){return vec3(r,g,b)/255.;}
vec3 hsv(float h,float s,float v){
  vec3 k=clamp(abs(mod(h/60.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);
  return clamp(v,0.,1.)*mix(vec3(1.),k,clamp(s,0.,1.));
}`;

function emitSurface(prog, ast, colorAst) {
  const one = (node, want, msg) => {
    const em = new Emitter(prog);
    const cx = { scope: {}, pre: [], len: Infinity };
    const [e, t] = em.ex(node, cx);
    if (t !== want) fail(msg);
    const us = [...em.uniforms].map((n) => `uniform float k_${n};`).join("\n");
    return { glsl: `${PRELUDE}\n${us}\n${em.code.join("\n")}\nvec3 graph(){${cx.pre.join("")}return ${e};}`, len: cx.len, uniforms: em.uniforms };
  };
  const pos = one(ast, "v", "This gives a number. To draw it, give it a name or make a point (x, y, z)");
  const col = one(colorAst, "c", "The colour must be hsv(…), rgb(…) or a colour name like C_red");
  return {
    position: pos.glsl, color: col.glsl,
    count: pos.len === Infinity ? 1 : pos.len,
    uniforms: new Set([...pos.uniforms, ...col.uniforms]),
  };
}

/* ── Plain evaluator (one point, one list element) ──────────────────── */
export function evaluate(prog, ast, env, idx = 0) {
  const mod = (a, b) => a - b * Math.floor(a / b);
  const each = (a, f) => (Array.isArray(a) ? a.map(f) : f(a));
  const run = (a, sc) => {
    switch (a.k) {
      case "num": return a.v;
      case "var": {
        if (a.n in sc) return sc[a.n];
        if (a.n in env) return env[a.n];
        const d = prog.defs.get(a.n);
        if (d) return d.slider ? d.value : run(d.ast, {});
        if (a.n === "e") return Math.E;
        return fail(`${a.n} isn't defined yet`);
      }
      case "neg": return each(run(a.a, sc), (x) => -x);
      case "abs": { const x = run(a.a, sc); return Array.isArray(x) ? Math.hypot(...x) : Math.abs(x); }
      case "part": return run(a.a, sc)["xyz".indexOf(a.c)];
      case "vec": return a.a.map((x) => run(x, sc));
      case "with": return run(a.body, { ...sc, [a.name]: run(a.val, sc) });
      case "bin": {
        const x = run(a.a, sc), y = run(a.b, sc);
        const X = Array.isArray(x), Y = Array.isArray(y);
        if (a.op === "+") return X ? x.map((q, i) => q + y[i]) : x + y;
        if (a.op === "-") return X ? x.map((q, i) => q - y[i]) : x - y;
        if (a.op === "/") return each(x, (q) => q / y);
        if (X && Y) return x.reduce((s, q, i) => s + q * y[i], 0);
        return X ? x.map((q) => q * y) : each(y, (q) => x * q);
      }
      case "pow": return Math.pow(run(a.a, sc), run(a.b, sc));
      case "list": return run(a.a[Math.min(idx, a.a.length - 1)], sc);
      case "range": { const f = run(a.from, sc); return f + (a.next ? run(a.next, sc) - f : 1) * idx; }
      case "cases": {
        for (const c of a.cases) {
          const l = run(c.l, sc), r = run(c.r, sc);
          if (c.op === "<" ? l < r : c.op === ">" ? l > r : c.op === "<=" ? l <= r : l >= r) return run(c.v, sc);
        }
        return a.other ? run(a.other, sc) : 0;
      }
      case "call": {
        const x = a.args.map((y) => run(y, sc));
        switch (a.f) {
          case "ln": return Math.log(x[0]);
          case "arctan": return Math.atan(x[0]);
          case "sqrt": return Math.sqrt(Math.max(x[0], 0));
          case "mod": return mod(x[0], x[1]);
          case "rgb": return x.map((q) => q / 255);
          case "hsv": { const c = (q) => Math.min(1, Math.max(0, q)); return [0, 4, 2].map((o) => c(x[2]) * (1 + c(x[1]) * (c(Math.abs(mod(x[0] / 60 + o, 6) - 3) - 1) - 1))); }
        }
        if (BUILTINS.has(a.f)) return Math[a.f](...x);
        const d = prog.defs.get(a.f);
        if (!d) fail(`${a.f} isn't defined yet`);
        return run(d.ast, Object.fromEntries(d.params.map((q, i) => [q, x[i]])));
      }
    }
  };
  return run(ast, {});
}

/* ── Typeset a row, even a half-typed one ───────────────────────────── */
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
export function typeset(src) {
  let toks;
  try { toks = tokenize(src); } catch { return esc(src); }
  let i = 0;
  /* a minus between two things gets space around it; a negative sign doesn't */
  const minus = () => (i > 0 && ["num", "id", ")", "|", "]", "}"].includes(toks[i - 1].t) && !(toks[i - 1].t === "|" && toks[i - 2]?.t !== "id" && toks[i - 2]?.t !== ")" && toks[i - 2]?.t !== "num") ? "<s>−</s>" : "−");
  const one = (t) => {
    if (t.t === "-") return minus();
    if (t.t === "id") {
      if (t.v === "pi") return "<i>π</i>";
      if (BUILTINS.has(t.v)) return `<b>${t.v}</b>`;
      const [h, sub] = t.v.split("_");
      return `<i>${h}</i>` + (sub ? `<sub>${sub}</sub>` : "");
    }
    if (t.t === "num") return t.s;
    if (t.t === "with") return `<em>with</em>`;
    return { "*": "·", "...": "…", "=": "<s>=</s>", "+": "<s>+</s>", "<": "<s>&lt;</s>", ">": "<s>&gt;</s>", "<=": "<s>≤</s>", ">=": "<s>≥</s>", ",": "<u>,</u>" }[t.t] || esc(t.s);
  };
  /* a bracketed group, returned without its brackets */
  const inside = () => { i++; const h = run(")"); i++; return h; };
  function run(stop) {
    let h = "";
    while (i < toks.length && toks[i].t !== stop) {
      const t = toks[i];
      if (t.t === "^") {
        i++;
        let x = "";
        if (toks[i]?.t === "(") x = inside();
        else { if (toks[i]?.t === "-") { x = "−"; i++; } if (toks[i]) { x += one(toks[i]); i++; } }
        h += `<sup>${x}</sup>`;
      } else if (t.t === "id" && t.v === "sqrt" && toks[i + 1]?.t === "(") { i++; h += `<span class="rt">√<span>${inside()}</span></span>`; }
      else if (t.t === "(") h += `(${inside()}${i <= toks.length && toks[i - 1]?.t === ")" ? ")" : ""}`;
      else { h += one(t); i++; }
    }
    return h;
  }
  let h = "";
  while (i < toks.length) { h += run(")"); if (i < toks.length) { h += ")"; i++; } }
  return h;
}
