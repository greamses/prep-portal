/* ============================================================================
   Cartesian Art — small typeset fields, shared by the 2D panel and the 3D one
   ----------------------------------------------------------------------------
   Every place a learner types mathematics is a drawing they type into, from a
   whole equation down to the end of a slider. mountField makes a boxed one out
   of an empty element; constant reads a finished one that must be a number.
   ========================================================================== */

import { createBoxMath } from "/utils/components/box-math-input.js";
import { parse, compile } from "./expr.js";

/** onChange: every key. onCommit: when it is finished with (Enter, or leaving it). */
export function mountField(host, { value = "", label, placeholder = "", onChange, onCommit }) {
  host.classList.add("ca-mf");
  const f = createBoxMath({ host, relations: true, label, placeholder, onChange });
  f.set(String(value));
  let was = f.value;
  const commit = () => {
    if (f.value === was) return;
    was = f.value;
    onCommit?.(was);
  };
  f.input.addEventListener("blur", commit);
  f.input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); commit(); }
    if (e.key === "Escape") f.input.blur();
  });
  /** Show a value from outside, unless it is being typed into. */
  f.show = (v) => {
    if (document.activeElement === f.input) return;
    f.set(String(v));
    was = f.value;
  };
  return f;
}

/** 2π, 3/4 or −10 as a number; NaN when it is not one. */
export function constant(text) {
  try {
    const { items } = parse(String(text), new Set());
    if (items.length !== 1 || items[0].ops.length) return NaN;
    return compile(items[0].exprs[0])({});
  } catch { return NaN; }
}

/** Numbers print with a minus sign, not a hyphen; and are read back from one. */
export const pretty = (v) => String(v).replace(/-/g, "−");
export const plain = (v) => String(v).replace(/−/g, "-");

/** Plain number boxes (tables, the Move bar): a typed hyphen becomes a minus where it stands. */
export function keepMinus(root) {
  root.addEventListener("input", ({ target: t }) => {
    if (!t.matches?.(".ca-num") || !t.value.includes("-")) return;
    const at = t.selectionStart;
    t.value = pretty(t.value);
    t.setSelectionRange(at, at);
  }, true);
}
