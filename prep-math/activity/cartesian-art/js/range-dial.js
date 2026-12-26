/* A range input, turned like a dial. The input stays in the page, out of sight, as the thing that
   holds the value: code goes on setting `.value` and hearing "input" and "change" from it, and the
   learner turns the house dial (utils/components/dial.js) instead. */
import { createDial } from "/utils/components/dial.js";

const TONES = ["--accent-secondary", "--accent-primary", "--accent-success", "--accent-pink", "--accent-purple", "--accent-warning"];
/** The same name always gets the same colour, however often its row is drawn again. */
const toneOf = (name) => TONES[[...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % TONES.length];
const plain = (v) => String(Number(Number(v).toPrecision(6))).replace("-", "\u2212");

const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");

export function dialFor(input, { label = input.getAttribute("aria-label") || "Value", caption = "", tone, format = plain } = {}) {
  if (input.dial) return input.dial;
  const say = (type) => input.dispatchEvent(new Event(type, { bubbles: true }));
  const read = () => [Number(input.min || 0), Number(input.max || 100), Number(input.step) || 1];
  let [lo, hi, step] = read();
  const dial = createDial({
    label, min: lo, max: hi, step, value: Number(native.get.call(input)), format,
    tone: tone || toneOf(caption || label),
    wheel: "focus", // the wheel scrolls the panel, unless this dial is the one in use
    onInput: (v) => { native.set.call(input, v); say("input"); },
    onChange: () => say("change"),
  });
  dial.el.classList.add("ca-dial");
  // heard before the value moves, for code that keeps the old value to undo to
  dial.el.addEventListener("pointerdown", () => input.dispatchEvent(new Event("pointerdown")), true);
  dial.el.querySelector(".pp-dial__label").textContent = caption;
  // ends, step and value are read again each time the value is set
  Object.defineProperty(input, "value", {
    configurable: true,
    get: () => native.get.call(input),
    set(v) {
      native.set.call(input, v);
      const next = read();
      if (next[0] !== lo || next[1] !== hi || next[2] !== step) {
        [lo, hi, step] = next;
        dial.setRange(lo, hi, Number(v), step);
      }
      dial.show(Number(v));
    },
  });
  input.hidden = true;
  input.tabIndex = -1;
  input.after(dial.el);
  return (input.dial = dial);
}
