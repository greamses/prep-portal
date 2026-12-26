/* Both renderers read the Graph parser's trees. Only numbers, known operators and
   generated variable references cross into shader source. Never evaluate input as JS. */
import { parse, compile, FN, CONST } from "../expr.js";

const colourNames = ["rgb", "hsl", "hsv", "mix", "gradient"];
const scalarFns = new Set("sin cos tan asin acos atan sqrt abs exp ln floor ceil sign min max".split(" "));
const variable = /^[a-z]$/;
export const sliderNames = "abchdklmnprswqfg";
const fail = (msg) => {
  throw new Error(msg);
};

function expression(text, names) {
  if (text.length > 900) fail("Use a shorter expression.");
  const { items } = parse(text, names);
  if (items.length !== 1 || items[0].ops.length) fail("Enter one expression here.");
  return items[0].exprs[0];
}

/** The body of a shader function that answers these trees, with each repeated piece worked out once
    and named. Helper functions are written out wherever they are used, so a long formula says the
    same thing dozens of times, and the driver takes seconds to find that out for itself. */
export function shared(trees) {
  const lines = [], names = new Map();
  const name = (code) => {
    if (!names.has(code)) {
      names.set(code, "k" + names.size);
      lines.push(`float ${names.get(code)} = ${code};`);
    }
    return names.get(code);
  };
  function put(n) {
    switch (n.k) {
      case "num": return n.v.toExponential();
      case "var": return n.slot >= 0 ? "sliders[" + n.slot + "]" : n.name;
      case "neg": return "(-" + put(n.a) + ")";
      case "bin": return name(put(n.a) + n.op + put(n.b));
      case "deg": return name("radians(" + put(n.a) + ")");
      case "pow": {
        const a = put(n.a), b = n.b.k === "num" ? n.b.v : NaN;
        if (b === 2) return name(a + "*" + a);
        if (b === 3) return name(a + "*" + a + "*" + a);
        return name("powerOf(" + a + "," + put(n.b) + ")");
      }
      case "call": return name((n.name === "ln" ? "log" : n.name) + "(" + n.args.map(put).join(",") + ")");
    }
  }
  const out = trees.map(put);
  return lines.join("\n      ") + `\n      return vec3(${out.join(",")});`;
}

const clamp = (n) => Math.max(0, Math.min(1, n));
export function hue(h, s, b, hsl = false) {
  const a = hsl ? s * Math.min(b, 1 - b) : (b * s) / 2;
  const mid = hsl ? b : b - a;
  return [0, 4, 2].map((k) => {
    const f = (((h / 60 + k) % 6) + 6) % 6;
    return mid + a * Math.max(-1, Math.min(2 * Math.abs(f - 3) - 3, 1));
  });
}

export function language(vars, definitions = "") {
  const sliders = Object.keys(vars);
  if (sliders.some((k) => !variable.test(k) || !sliderNames.includes(k))) fail("Use one available slider letter.");
  const names = new Set(colourNames),
    defs = new Map();
  for (const line of definitions.split("\n").filter((s) => s.trim())) {
    const m = /^([a-zA-Z]+)\s*\(([a-z, ]+)\)\s*=\s*(.+)$/.exec(line.trim());
    if (
      !m ||
      m[1] in FN ||
      m[1] in CONST ||
      names.has(m[1]) ||
      sliders.includes(m[1]) ||
      ["x", "y", "z", "u", "v", "t", "i"].includes(m[1]) ||
      defs.size >= 24
    )
      fail("Give each function a different name, e.g. $f(v) = v^2$.");
    const args = m[2].split(",").map((s) => s.trim());
    if (!args.every((s) => variable.test(s) && s !== "e") || new Set(args).size !== args.length)
      fail("Use distinct single letters as inputs.");
    names.add(m[1]);
    defs.set(m[1], { args, src: m[3] });
  }
  for (const def of defs.values()) def.body = expression(def.src, names);

  // Bound expanded work as well as input length, including nested calls.
  function scalar(root, allow) {
    let budget = 700;
    const dependencies = new Set();
    // Expand once so a function's local inputs cannot shadow another
    // function's global sliders in the Canvas evaluator.
    function expand(n, scope, path) {
      if (--budget < 0) fail("Simplify this formula.");
      const sub = (child) => expand(child, scope, path);
      if (n.k === "var" && scope.has(n.name)) {
        const arg = scope.get(n.name);
        return expand(arg.node, arg.scope, arg.path);
      }
      const def = n.k === "call" && defs.get(n.name);
      if (def) {
        if (path.includes(n.name)) fail("A function cannot call itself.");
        if (def.args.length !== n.args.length) fail("$" + n.name + "$ needs " + def.args.length + " inputs.");
        const bindings = new Map(def.args.map((key, i) => [key, { node: n.args[i], scope, path }]));
        return expand(def.body, bindings, [...path, n.name]);
      }
      const out = { ...n };
      if (n.a) out.a = sub(n.a);
      if (n.b) out.b = sub(n.b);
      if (n.args) out.args = n.args.map(sub);
      return out;
    }
    function emit(n) {
      switch (n.k) {
        case "num":
          if (!Number.isFinite(n.v) || n.v > 1e12) fail("Number too large.");
          return n.v.toExponential();
        case "var": {
          const index = sliders.indexOf(n.name);
          if (index >= 0) {
            dependencies.add(n.name);
            return "sliders[" + index + "]";
          }
          if (!variable.test(n.name) || !allow.includes(n.name)) fail("Unknown variable $" + n.name + "$.");
          dependencies.add(n.name);
          return n.name;
        }
        case "neg":
          return "(-" + emit(n.a) + ")";
        case "bin":
          return "(" + emit(n.a) + n.op + emit(n.b) + ")";
        case "deg":
          return "radians(" + emit(n.a) + ")";
        case "pow":
          return "powerOf(" + emit(n.a) + "," + emit(n.b) + ")";
        case "call": {
          if (!scalarFns.has(n.name)) fail("$" + n.name + "$ does not work in 3D.");
          const count = ["min", "max"].includes(n.name) ? 2 : 1;
          if (n.args.length !== count) fail("$" + n.name + "$ needs " + count + (count > 1 ? " inputs." : " input."));
          return (n.name === "ln" ? "log" : n.name) + "(" + n.args.map(emit).join(",") + ")";
        }
        default:
          fail("Use arithmetic or a supported maths function.");
      }
    }
    // the shader name of every slider, for shared()
    function write(n) {
      if (n.k === "var" && sliders.includes(n.name)) n.slot = sliders.indexOf(n.name);
      for (const x of [n.a, n.b, ...(n.args || [])]) if (x) write(x);
    }
    const tree = expand(root, new Map(), []);
    const code = emit(tree);
    write(tree);
    return { code, tree, dependencies, run: compile(tree) };
  }
  for (const d of defs.values()) scalar(d.body, d.args.join(""));

  function tuple(text, count, allow) {
    const n = expression(text, names);
    if (n.k !== "tuple" || n.items.length !== count) fail("Enter " + count + " coordinates separated by commas.");
    return n.items.map((item) => scalar(item, allow));
  }
  // In a repeated part i is the number of the copy, and in one made of strands the number of the strand.
  function surface(text, many) {
    // The optional left side is a label. A height graph is the same UV patch.
    const src = text.trim().replace(/^[A-Za-z]+\s*\(\s*u\s*,\s*v\s*\)\s*=\s*/, "");
    if (/^z\s*=/.test(src)) {
      const rhs = src.replace(/^z\s*=\s*/, "");
      // Also handle implicit products (2x, xy) without rewriting function names.
      const n = expression(rhs, names);
      function swap(node) {
        if (node.k === "var") node.name = { x: "u", y: "v" }[node.name] || node.name;
        for (const x of [node.a, node.b, ...(node.args || [])]) if (x) swap(x);
      }
      swap(n);
      return [scalar({ k: "var", name: "u" }, "u"), scalar({ k: "var", name: "v" }, "v"), scalar(n, "uvt")];
    }
    return tuple(src, 3, many ? "uvti" : "uvt");
  }
  function colour(text) {
    const src = text.replace(
      /#([\da-f]{6})\b/gi,
      (_, hex) =>
        "rgb(" +
        hex
          .match(/../g)
          .map((s) => parseInt(s, 16))
          .join(",") +
        ")",
    );
    function build(n, depth) {
      if (depth > 5 || n.k !== "call" || !colourNames.includes(n.name) || n.args.length !== 3)
        fail("Use one colour, a blend of two, or three channels.");
      const mix = n.name === "mix" || n.name === "gradient";
      const args = n.args.map((a, i) => (mix && i < 2 ? build(a, depth + 1) : scalar(a, "xyzuvti")));
      const name = mix ? "blend" : n.name;
      return {
        code: name + "(" + args.map((x) => x.code).join(",") + ")",
        dependencies: new Set(args.flatMap((x) => [...x.dependencies])),
        run(env) {
          const [a, b, c] = args.map((x) => x.run(env));
          if (mix) return a.map((f, i) => f + (b[i] - f) * clamp(c));
          if (![a, b, c].every(Number.isFinite)) return [NaN, NaN, NaN];
          return (name === "rgb" ? [a / 255, b / 255, c / 255] : hue(a, clamp(b), clamp(c), name === "hsl")).map(clamp);
        },
      };
    }
    return build(expression(src, names), 0);
  }
  return {
    surface,
    colour,
    vector: (text) => tuple("(" + text + ")", 3, "i"),
    bound: (text) => scalar(expression(text, names), ""),
  };
}
