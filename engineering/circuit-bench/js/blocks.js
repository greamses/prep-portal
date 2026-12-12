/* The blocks (Blockly, fetched the first time Code is opened) and turning a
   workspace into the steps program.js runs. */
const BASE = "https://cdn.jsdelivr.net/npm/blockly@11.2.1/";
const PINS = [["2", "u2"], ["3", "u3"], ["4", "u4"], ["5", "u5"]];

/* blink: the first program every maker writes */
const chain = (list) => list.reduceRight((next, block) => (next ? { ...block, next: { block: next } } : block), null);
const blink = chain([["1"], null, ["0"], null].map((on) => (on
  ? { type: "cb_set", fields: { PIN: "u2", ON: on[0] } }
  : { type: "cb_wait", fields: { S: 1 } })));
const START = { blocks: { blocks: [{ type: "cb_forever", x: 16, y: 16, inputs: { BODY: { block: blink } } }] } };

const pin = { type: "field_dropdown", name: "PIN", options: PINS };
const flow = { previousStatement: null, nextStatement: null };
const BLOCKS = [
  { type: "cb_set", message0: "turn pin %1 %2", args0: [pin, { type: "field_dropdown", name: "ON", options: [["on", "1"], ["off", "0"]] }], ...flow, colour: 210 },
  { type: "cb_servo", message0: "turn the servo on pin %1 to %2 degrees", args0: [pin, { type: "field_number", name: "ANGLE", value: 90, min: 0, max: 180, precision: 1 }], ...flow, colour: 20 },
  { type: "cb_wait", message0: "wait %1 seconds", args0: [{ type: "field_number", name: "S", value: 1, min: 0.05, max: 60 }], ...flow, colour: 40 },
  { type: "cb_repeat", message0: "repeat %1 times %2 %3", args0: [{ type: "field_number", name: "N", value: 5, min: 1, max: 1000, precision: 1 }, { type: "input_dummy" }, { type: "input_statement", name: "BODY" }], ...flow, colour: 120 },
  { type: "cb_forever", message0: "forever %1 %2", args0: [{ type: "input_dummy" }, { type: "input_statement", name: "BODY" }], previousStatement: null, colour: 120 },
  { type: "cb_if", message0: "if pin %1 gets power %2 %3 else %4", args0: [pin, { type: "input_dummy" }, { type: "input_statement", name: "THEN" }, { type: "input_statement", name: "ELSE" }], ...flow, colour: 290 },
];

const script = (src) => new Promise((ok, fail) => {
  const s = document.createElement("script");
  s.src = src;
  s.onload = ok;
  s.onerror = () => { s.remove(); fail(new Error("not loaded")); };
  document.head.appendChild(s);
});

function steps(block) {
  const list = [];
  for (let b = block; b; b = b.getNextBlock()) {
    const body = (name) => steps(b.getInputTargetBlock(name));
    if (b.type === "cb_set") list.push({ type: "set", pin: b.getFieldValue("PIN"), on: b.getFieldValue("ON") === "1" });
    else if (b.type === "cb_servo") list.push({ type: "servo", pin: b.getFieldValue("PIN"), angle: Number(b.getFieldValue("ANGLE")) });
    else if (b.type === "cb_wait") list.push({ type: "wait", s: Number(b.getFieldValue("S")) });
    else if (b.type === "cb_repeat") list.push({ type: "repeat", n: Number(b.getFieldValue("N")), body: body("BODY") });
    else if (b.type === "cb_forever") list.push({ type: "forever", body: body("BODY") });
    else if (b.type === "cb_if") list.push({ type: "if", pin: b.getFieldValue("PIN"), then: body("THEN"), else: body("ELSE") });
  }
  return list;
}

/** Put the block editor in `host`. onChange(steps, workspaceState). */
export async function createBlocks(host, saved, onChange) {
  if (!window.Blockly) {
    await script(`${BASE}blockly_compressed.js`);
    await script(`${BASE}msg/en.js`);
  }
  const B = window.Blockly;
  B.defineBlocksWithJsonArray(BLOCKS);
  const ws = B.inject(host, {
    media: `${BASE}media/`,
    toolbox: { kind: "flyoutToolbox", contents: BLOCKS.map((b) => ({ kind: "block", type: b.type })) },
    trashcan: true,
    zoom: { startScale: 0.75, controls: true, pinch: true },
    move: { scrollbars: true, drag: true, wheel: true },
  });
  B.serialization.workspaces.load(saved || START, ws);
  // loose blocks do nothing: only the stack that starts highest up runs
  const read = () => onChange(steps(ws.getTopBlocks(true)[0]), B.serialization.workspaces.save(ws));
  let quiet = false; // while blocks are being put back from typed code, nobody is told
  ws.addChangeListener((e) => { if (!e.isUiEvent && !quiet) read(); });
  read();
  new ResizeObserver(() => B.svgResize(ws)).observe(host);
  return {
    /** show these blocks (typed code, read back) without calling onChange */
    load(state) {
      quiet = true;
      try { B.serialization.workspaces.load(state, ws); } finally { setTimeout(() => { quiet = false; }); }
    },
  };
}
