/* ═══════════════════════════════════════════════════════════════════════════
   AN EQUATION → TeX, for MathJax to set

   The canvas draws its own maths, because every glyph there can be tapped. A
   note that only SHOWS an equation has no such need, and MathJax sets it. This
   is written from the equation itself rather than from its one-line text, so a
   fraction is a fraction and a root has its bar. The brackets are the canvas's
   own rule (layout.js), so the two never disagree about what a line says.
   Kinds a school equation rarely ends on go by way of the typed line.
   ═══════════════════════════════════════════════════════════════════════════ */

import { plain, needsBrackets, startsWithDigit } from "./layout.js";
import * as R from "./rational.js";
import { toTeX } from "/utils/components/math-linear.js";

const GREEK = {
  α: "alpha", β: "beta", γ: "gamma", δ: "delta", ε: "varepsilon", ζ: "zeta", η: "eta", θ: "theta", ι: "iota", κ: "kappa",
  λ: "lambda", μ: "mu", ν: "nu", ξ: "xi", π: "pi", ρ: "rho", σ: "sigma", τ: "tau", υ: "upsilon", φ: "varphi", χ: "chi", ψ: "psi", ω: "omega",
  Γ: "Gamma", Δ: "Delta", Θ: "Theta", Λ: "Lambda", Ξ: "Xi", Π: "Pi", Σ: "Sigma", Φ: "Phi", Ψ: "Psi", Ω: "Omega",
};
const FUNCS = new Set(["sin", "cos", "tan", "ln", "log", "det", "arcsin", "arccos", "arctan"]);
const REL = { "=": "=", "<": "<", ">": ">", "≤": "\\le ", "≥": "\\ge ", "≠": "\\ne " };

function letter(name) {
  const [base, sub] = name.split("_");
  const b = GREEK[base] ? `\\${GREEK[base]} ` : base.length > 1 ? `\\mathrm{${base}}` : base;
  return sub ? `${b}_{${sub}}` : b;
}

function bare(n) {
  switch (n.kind) {
    case "num": {
      if (n.text && /^[\d.]+$/.test(n.text)) return n.text;
      return R.isInt(n.v) ? String(n.v.n) : `${n.v.n < 0n ? "-" : ""}\\frac{${n.v.n < 0n ? -n.v.n : n.v.n}}{${n.v.d}}`;
    }
    case "var":
    case "const": return n.name === "ℯ" ? "e" : letter(n.name);
    case "neg":  return `-${tex(n.k, "neg")}`;
    case "pm":   return `\\pm ${tex(n.k, "pm")}`;
    case "sum":  return n.kids.map((k, i) => {
      if (!i) return tex(k, "sum", 0);
      if (k.kind === "neg" && !k.paren) return ` - ${tex(k.k, "neg")}`;
      if (k.kind === "pm" && !k.paren) return ` \\pm ${tex(k.k, "pm")}`;
      return ` + ${tex(k, "sum", i)}`;
    }).join("");
    case "prod": return n.kids.map((k, i) => (i && startsWithDigit(k) ? " \\cdot " : "") + tex(k, "prod", i)).join("");
    case "frac": return `\\frac{${tex(n.a, "frac", 0)}}{${tex(n.b, "frac", 1)}}`;
    case "div":  return `${tex(n.a, "div", 0)} \\div ${tex(n.b, "div", 1)}`;
    case "pow":  return `{${tex(n.b, "pow", 0)}}^{${tex(n.e, "pow", 1)}}`;
    case "root": return `\\sqrt{${tex(n.k, "root")}}`;
    case "nroot": return `\\sqrt[${tex(n.n, "nroot", 0)}]{${tex(n.k, "nroot", 1)}}`;
    case "abs":  return `\\left|${tex(n.k, "abs")}\\right|`;
    case "pct":  return `${tex(n.k, "pct")}\\%`;
    case "fact": return `${tex(n.k, "fact")}!`;
    case "deg":  return `${tex(n.k, "deg")}^{\\circ}`;
    case "mixed": return `${tex(n.w)}${tex(n.f)}`;
    case "fn":   if (FUNCS.has(n.name)) return `\\${n.name} ${tex(n.k, "fn")}`; break;
    case "logb": return `\\log_{${tex(n.b, "logbase")}}${tex(n.k, "logb", 1)}`;
    case "expr": return tex(n.e);
    case "eq":   return n.m
      ? `${tex(n.l)} ${REL[n.rel]} ${tex(n.m)} ${REL[n.rel2 || n.rel]} ${tex(n.r)}`
      : `${tex(n.l)} ${REL[n.rel || "="]} ${tex(n.r)}`;
  }
  return toTeX(plain({ ...n, paren: false }));
}

/** The TeX of an equation, an expression, or any piece of one. */
export function tex(n, parent = null, slot = 0) {
  return needsBrackets(n, parent, slot) ? `\\left(${bare(n)}\\right)` : bare(n);
}
