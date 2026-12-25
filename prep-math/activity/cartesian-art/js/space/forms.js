/* A surface, a transform and a colour are each kept as ONE line, which is what the parser and
   the saved models use. Nobody should have to read that line: here it comes apart into the pieces
   a person thinks in (x = …, y = …, z = …; two colours and an amount) and goes back together. */

/** Split at the commas that are not inside brackets. */
export function splitTop(text) {
  const out = [""];
  let depth = 0;
  for (const c of text) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === "," && depth === 0) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim());
}

/** Exactly three pieces, whatever was there. */
const three = (list) => [0, 1, 2].map((i) => list[i] ?? "0");

export function readSurface(eq) {
  const src = eq.trim().replace(/^[A-Za-z]+\s*\(\s*u\s*,\s*v\s*\)\s*=\s*/, "");
  const height = /^z\s*=\s*(.*)$/s.exec(src);
  if (height) return { form: "height", parts: [height[1]] };
  const inner = src.startsWith("(") && src.endsWith(")") ? src.slice(1, -1) : src;
  return { form: "parametric", parts: three(splitTop(inner)) };
}
export const writeSurface = ({ form, parts }) => (form === "height" ? "z = " + parts[0] : "(" + parts.join(", ") + ")");

export const readVector = (text) => three(splitTop(text));
export const writeVector = (parts) => parts.join(", ");

const HEX = /^#[\da-f]{6}$/i;
export function readColour(text) {
  const src = text.trim();
  if (HEX.test(src)) return { mode: "solid", a: src };
  const call = /^(rgb|hsv|hsl|mix|gradient)\s*\((.*)\)$/s.exec(src);
  const args = call ? splitTop(call[2]) : [];
  if (args.length !== 3) return { mode: "own" };
  if (call[1] !== "mix" && call[1] !== "gradient") return { mode: call[1], parts: args };
  // either end of a blend may be a blend itself
  const [a, b] = args.slice(0, 2).map((s) => {
    const end = readColour(s);
    return end.mode === "solid" ? end.a : end.mode === "blend" ? end : null;
  });
  return a && b ? { mode: "blend", a, b, amount: args[2] } : { mode: "own" };
}
export function writeColour(c) {
  if (c.mode === "solid") return c.a;
  if (c.mode === "blend") return `mix(${[c.a, c.b].map((x) => (typeof x === "string" ? x : writeColour(x))).join(", ")}, ${c.amount})`;
  return `${c.mode}(${c.parts.join(", ")})`;
}

/** The same colour, asked for another way, so changing the mode never changes the picture much. */
export function convertColour(mode, hex) {
  if (mode === "solid") return { mode, a: hex };
  if (mode === "blend") return { mode, a: hex, b: "#ffc444", amount: "v" };
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  if (mode === "rgb") return { mode, parts: [r, g, b].map((x) => String(Math.round(x * 255))) };
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = d === 0 ? 0 : 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
  return { mode: "hsv", parts: [String(Math.round(h)), (max ? d / max : 0).toFixed(2), max.toFixed(2)].map((s) => String(Number(s))) };
}
