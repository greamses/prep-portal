/* The blocks (Blockly, fetched the first time Code is opened) and turning a
   workspace into the steps program.js runs. Which blocks are offered depends on the board's kit
   (languages.js KITS): uno, the Circuit Bench's Arduino; motors, the robot board told which pins to
   power; moves, the robot board told where to go. */
const BASE = "https://cdn.jsdelivr.net/npm/blockly@11.2.1/";
const PINS = [["2", "u2"], ["3", "u3"], ["4", "u4"], ["5", "u5"]];

/* blink: the first program every maker writes */
const chain = (list) => list.reduceRight((next, block) => (next ? { ...block, next: { block: next } } : block), null);
const blink = chain([["1"], null, ["0"], null].map((on) => (on
  ? { type: "cb_set", fields: { PIN: "u2", ON: on[0] } }
  : { type: "cb_wait", fields: { S: 1 } })));
const START = {
  uno: { blocks: { blocks: [{ type: "cb_forever", x: 16, y: 16, inputs: { BODY: { block: blink } } }] } },
  // both motors forward for a moment: about one square
  motors: { blocks: { blocks: [{ ...chain([{ type: "cb_set", fields: { PIN: "u2", ON: "1" } }, { type: "cb_set", fields: { PIN: "u4", ON: "1" } }, { type: "cb_wait", fields: { S: 0.6 } }, { type: "cb_set", fields: { PIN: "u2", ON: "0" } }, { type: "cb_set", fields: { PIN: "u4", ON: "0" } }]), x: 16, y: 16 }] } },
  moves: { blocks: { blocks: [{ type: "rb_forward", x: 16, y: 16, fields: { N: 3 } }] } },
};

const pin = { type: "field_dropdown", name: "PIN", options: PINS };
const flow = { previousStatement: null, nextStatement: null };
/* Colours are Code Studio's: blockstudio-theme.js turns each into the same pastel there,
   blue pins and moves, orange servo, yellow wait, green loops, purple ifs, teal turns. */
const BLOCKS = [
  { type: "cb_set", message0: "turn pin %1 %2", args0: [pin, { type: "field_dropdown", name: "ON", options: [["on", "1"], ["off", "0"]] }], ...flow, colour: "#1565C0" },
  { type: "cb_servo", message0: "turn the servo on pin %1 to %2 degrees", args0: [pin, { type: "field_number", name: "ANGLE", value: 90, min: 0, max: 180, precision: 1 }], ...flow, colour: "#FB8C00" },
  { type: "cb_wait", message0: "wait %1 seconds", args0: [{ type: "field_number", name: "S", value: 1, min: 0.05, max: 60 }], ...flow, colour: "#F9A825" },
  { type: "cb_repeat", message0: "repeat %1 times %2 %3", args0: [{ type: "field_number", name: "N", value: 5, min: 1, max: 1000, precision: 1 }, { type: "input_dummy" }, { type: "input_statement", name: "BODY" }], ...flow, colour: "#2E7D32" },
  { type: "cb_forever", message0: "forever %1 %2", args0: [{ type: "input_dummy" }, { type: "input_statement", name: "BODY" }], previousStatement: null, colour: "#2E7D32" },
  { type: "cb_if", message0: "if pin %1 gets power %2 %3 else %4", args0: [pin, { type: "input_dummy" }, { type: "input_statement", name: "THEN" }, { type: "input_statement", name: "ELSE" }], ...flow, colour: "#7B1FA2" },
  // the robot board
  { type: "rb_forward", message0: "forward %1 squares", args0: [{ type: "field_number", name: "N", value: 1, min: 1, max: 20, precision: 1 }], ...flow, colour: "#1565C0" },
  { type: "rb_back", message0: "back %1 squares", args0: [{ type: "field_number", name: "N", value: 1, min: 1, max: 20, precision: 1 }], ...flow, colour: "#1565C0" },
  { type: "rb_left", message0: "turn left", ...flow, colour: "#00897B" },
  { type: "rb_right", message0: "turn right", ...flow, colour: "#00897B" },
  { type: "rb_if", message0: "if %1 %2 %3 else %4", args0: [{ type: "field_dropdown", name: "TEST", options: [["there is a wall ahead", "wall"], ["the way ahead is clear", "clear"]] }, { type: "input_dummy" }, { type: "input_statement", name: "THEN" }, { type: "input_statement", name: "ELSE" }], ...flow, colour: "#7B1FA2" },
  { type: "rb_while", message0: "while %1 %2 %3", args0: [{ type: "field_dropdown", name: "TEST", options: [["the way ahead is clear", "clear"], ["there is a wall ahead", "wall"]] }, { type: "input_dummy" }, { type: "input_statement", name: "BODY" }], ...flow, colour: "#2E7D32" },
  { type: "rb_sensor", message0: "if the front sensor (pin 6) sees a wall %1 %2 else %3", args0: [{ type: "input_dummy" }, { type: "input_statement", name: "THEN" }, { type: "input_statement", name: "ELSE" }], ...flow, colour: "#7B1FA2" },
];
const TOOLBOX = {
  uno: ["cb_set", "cb_servo", "cb_wait", "cb_repeat", "cb_forever", "cb_if"],
  motors: ["cb_set", "cb_wait", "cb_repeat", "cb_forever", "rb_sensor"],
  moves: ["rb_forward", "rb_back", "rb_left", "rb_right", "cb_repeat", "rb_while", "rb_if", "cb_forever"],
};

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
    else if (b.type === "rb_forward" || b.type === "rb_back") list.push({ type: "move", k: b.type === "rb_forward" ? "F" : "B", n: Number(b.getFieldValue("N")) || 1 });
    else if (b.type === "rb_left" || b.type === "rb_right") list.push({ type: "move", k: b.type === "rb_left" ? "L" : "R", n: 1 });
    else if (b.type === "rb_if") list.push({ type: "if", sense: "wall", not: b.getFieldValue("TEST") === "clear", then: body("THEN"), else: body("ELSE") });
    else if (b.type === "rb_while") list.push({ type: "while", sense: "wall", not: b.getFieldValue("TEST") === "clear", body: body("BODY") });
    else if (b.type === "rb_sensor") list.push({ type: "if", pin: "u6", then: body("THEN"), else: body("ELSE") });
  }
  return list;
}

let defined = false;
/** Put the block editor in `host`, with the blocks of a kit. onChange(steps, workspaceState). */
export async function createBlocks(host, saved, onChange, kit = "uno") {
  if (!window.Blockly) {
    await script(`${BASE}blockly_compressed.js`);
    await script(`${BASE}msg/en.js`);
  }
  /* the same blocks as Code Studio: the site's theme (pastel colours, round zelos shapes,
     the canvas in the page's colours) and its sheet (ink on the blocks, paper menus).
     The theme must be in before the blocks are defined: it recolours them as they are. */
  if (!window.BlockStudioTheme) await script("/utils/components/blockstudio-theme.js").catch(() => {});
  if (!document.querySelector('link[href="/utils/components/blocks-look.css"]')) {
    const look = document.createElement("link");
    look.rel = "stylesheet";
    look.href = "/utils/components/blocks-look.css";
    document.head.appendChild(look);
  }
  const B = window.Blockly;
  if (!defined) { B.defineBlocksWithJsonArray(BLOCKS); defined = true; }
  const ws = B.inject(host, {
    ...(window.BlockStudioTheme ? BlockStudioTheme.options() : {}),
    media: `${BASE}media/`,
    toolbox: { kind: "flyoutToolbox", contents: (TOOLBOX[kit] || TOOLBOX.uno).map((type) => ({ kind: "block", type })) },
    trashcan: true,
    zoom: { startScale: 0.75, controls: true, pinch: true },
    move: { scrollbars: true, drag: true, wheel: true },
  });
  B.serialization.workspaces.load(saved || START[kit] || START.uno, ws);
  // loose blocks do nothing: only the stack that starts highest up runs
  const read = () => onChange(steps(ws.getTopBlocks(true)[0]), B.serialization.workspaces.save(ws));
  let quiet = false; // while blocks are being put back from typed code, nobody is told
  ws.addChangeListener((e) => { if (!e.isUiEvent && !quiet) read(); });
  read();
  const sizing = new ResizeObserver(() => B.svgResize(ws));
  sizing.observe(host);
  return {
    kit,
    /** take it down, to put up another kit's blocks */
    dispose() { sizing.disconnect(); ws.dispose(); },
    /** show these blocks (typed code, read back) without calling onChange */
    load(state) {
      quiet = true;
      try { B.serialization.workspaces.load(state, ws); } finally { setTimeout(() => { quiet = false; }); }
    },
  };
}
