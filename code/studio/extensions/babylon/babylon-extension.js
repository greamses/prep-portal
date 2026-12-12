// ══════════════════════════════════════════════
//  babylon-extension.js — Babylon.js, a 3D world in blocks
//  ---------------------------------------------
//  The twin of three-extension.js: the same blocks in the same order
//  (world · shapes · lights · motion), writing Babylon.js instead. A
//  child can build the same world in both and compare the code.
//
//  Babylon differences the generator takes care of:
//    - the world needs a <canvas> and an Engine; the camera can be
//      dragged round with the mouse (ArcRotateCamera)
//    - colours are Color3/Color4 objects made from hex
//    - "size" is mesh.scaling, not mesh.scale
// ══════════════════════════════════════════════

(function () {
  const HUE = 330;

  /* names a shape may not take: the browser's own (const top = ... is a
     SyntaxError, window.top already exists), JavaScript's words, and the
     world's own consts. "top" becomes "myTop", everywhere it is written. */
  const TAKEN = new Set(('top self parent window document location name status frames length opener '
    + 'closed history event screen origin print open close alert scroll '
    + 'var let const new class function return if else for while do this true false null '
    + 'scene camera renderer engine canvas time light sun lamp THREE BABYLON').split(' '));
  const name = (b, f) => {
    let s = String(b.getFieldValue(f) || 'thing').trim().replace(/[^\w$]/g, '_') || 'thing';
    if (/^\d/.test(s)) s = '_' + s;
    return TAKEN.has(s) ? 'my' + s.charAt(0).toUpperCase() + s.slice(1) : s;
  };
  const num = (b, f) => {
    const n = Number(b.getFieldValue(f));
    return Number.isFinite(n) ? n : 0;
  };
  const colour = (b, f) => {
    let c = String(b.getFieldValue(f) || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(c)) c = c.split('').map((x) => x + x).join('');
    return /^[0-9a-f]{6}$/i.test(c) ? '#' + c.toLowerCase() : '#ffffff';
  };
  const pad = (n) => '  '.repeat(n);
  const stmt = (b, input, ind) => {
    let child = b.getInputTargetBlock(input), out = '';
    while (child) { out += window.blockToJS(child, ind); child = child.getNextBlock(); }
    return out;
  };
  const expr = (b, input) => window.exprToJS(b.getInputTargetBlock(input));
  const round = (n) => Math.round(n * 1000) / 1000;
  const prop = (b) => (b.getFieldValue('PROP') === 'scale' ? 'scaling' : b.getFieldValue('PROP'));

  const SHAPES = [['box', 'box'], ['ball', 'sphere'], ['cylinder', 'cylinder'], ['cone', 'cone'], ['ring', 'torus']];
  const PROPS = [['position', 'position'], ['rotation', 'rotation'], ['size', 'scale']];
  const AXES = [['x (left / right)', 'x'], ['y (up / down)', 'y'], ['z (near / far)', 'z']];

  Blockly.defineBlocksWithJsonArray([
    {
      type: 'js_babylon_world',
      message0: '3D world (Babylon.js)  sky %1 camera back %2',
      args0: [
        { type: 'field_input', name: 'SKY', text: '#bfe3ff' },
        { type: 'field_number', name: 'DIST', value: 6, min: 1 }
      ],
      message1: 'build %1',
      args1: [{ type: 'input_statement', name: 'BODY' }],
      message2: 'every frame %1',
      args2: [{ type: 'input_statement', name: 'LOOP' }],
      previousStatement: null, nextStatement: null,
      colour: HUE,
      tooltip: 'Start a Babylon.js 3D world: a canvas, an engine, a scene and a camera you can drag round.\nPut shapes and lights in "build" (they are made once).\nPut movement in "every frame" (it runs about 60 times a second).'
    },
    {
      type: 'js_babylon_shape',
      message0: 'make a %1 called %2 size %3 colour %4',
      args0: [
        { type: 'field_dropdown', name: 'SHAPE', options: SHAPES },
        { type: 'field_input', name: 'NAME', text: 'cube' },
        { type: 'field_number', name: 'SIZE', value: 1, min: 0.1 },
        { type: 'field_input', name: 'COLOR', text: '#f4c95d' }
      ],
      inputsInline: true,
      previousStatement: null, nextStatement: null,
      colour: HUE,
      tooltip: 'Make a shape, give it a name and put it in the world.\nUse the name in the motion blocks to move it.\nColour is a hex code like #f4c95d.'
    },
    {
      type: 'js_babylon_ground',
      message0: 'make the ground  size %1 colour %2',
      args0: [
        { type: 'field_number', name: 'SIZE', value: 20, min: 1 },
        { type: 'field_input', name: 'COLOR', text: '#c8f0c0' }
      ],
      inputsInline: true,
      previousStatement: null, nextStatement: null,
      colour: HUE,
      tooltip: 'A flat floor under everything, called "ground".'
    },
    {
      type: 'js_babylon_light',
      message0: 'add a %1 light colour %2 brightness %3',
      args0: [
        { type: 'field_dropdown', name: 'TYPE', options: [['soft all-round', 'ambient'], ['sun', 'sun'], ['lamp', 'lamp']] },
        { type: 'field_input', name: 'COLOR', text: '#ffffff' },
        { type: 'field_number', name: 'POWER', value: 1, min: 0 }
      ],
      inputsInline: true,
      previousStatement: null, nextStatement: null,
      colour: HUE,
      tooltip: 'Shapes are dark without light.\nSoft all-round light comes from the sky; a sun casts light from one direction; a lamp shines from one point.'
    },
    {
      type: 'js_babylon_set',
      message0: 'set %1 %2 to x %3 y %4 z %5',
      args0: [
        { type: 'field_input', name: 'NAME', text: 'cube' },
        { type: 'field_dropdown', name: 'PROP', options: PROPS },
        { type: 'field_number', name: 'X', value: 0 },
        { type: 'field_number', name: 'Y', value: 0 },
        { type: 'field_number', name: 'Z', value: 0 }
      ],
      inputsInline: true,
      previousStatement: null, nextStatement: null,
      colour: HUE,
      tooltip: 'Put a shape somewhere, turn it, or resize it, all three ways at once.\nRotation is in radians: 3.14 is half a turn.'
    },
    {
      type: 'js_babylon_set_one',
      message0: 'set %1 %2 %3 to %4',
      args0: [
        { type: 'field_input', name: 'NAME', text: 'cube' },
        { type: 'field_dropdown', name: 'PROP', options: PROPS },
        { type: 'field_dropdown', name: 'AXIS', options: AXES },
        { type: 'input_value', name: 'VALUE' }
      ],
      inputsInline: true,
      previousStatement: null, nextStatement: null,
      colour: HUE,
      tooltip: 'Set just one direction to any value: a number, or "wave between" to make it bob.'
    },
    {
      type: 'js_babylon_change',
      message0: 'change %1 %2 %3 by %4',
      args0: [
        { type: 'field_input', name: 'NAME', text: 'cube' },
        { type: 'field_dropdown', name: 'PROP', options: [['rotation', 'rotation'], ['position', 'position'], ['size', 'scale']] },
        { type: 'field_dropdown', name: 'AXIS', options: AXES },
        { type: 'field_number', name: 'BY', value: 0.01 }
      ],
      inputsInline: true,
      previousStatement: null, nextStatement: null,
      colour: HUE,
      tooltip: 'Add a little every time. Inside "every frame" this makes a shape spin or slide.'
    },
    {
      type: 'js_babylon_time',
      message0: 'seconds so far',
      output: 'Number',
      colour: HUE,
      tooltip: 'How many seconds the world has been running. Only works inside "every frame".'
    },
    {
      type: 'js_babylon_wave',
      message0: 'wave between %1 and %2',
      args0: [
        { type: 'field_number', name: 'A', value: 0 },
        { type: 'field_number', name: 'B', value: 2 }
      ],
      inputsInline: true,
      output: 'Number',
      colour: HUE,
      tooltip: 'A number that swings smoothly from the first value to the second and back, again and again. Only works inside "every frame".'
    }
  ]);

  const MESH = {
    box: (s) => `CreateBox(NAME, { size: ${s} }, scene)`,
    sphere: (s) => `CreateSphere(NAME, { diameter: ${s} }, scene)`,
    cylinder: (s) => `CreateCylinder(NAME, { height: ${s}, diameter: ${s} }, scene)`,
    cone: (s) => `CreateCylinder(NAME, { height: ${s}, diameterTop: 0, diameterBottom: ${s} }, scene)`,
    torus: (s) => `CreateTorus(NAME, { diameter: ${s}, thickness: ${round(s / 3)} }, scene)`
  };

  /** a mesh's colour: Babylon wants a material holding a Color3 */
  const paint = (p, n, c) =>
    `${p}${n}.material = new BABYLON.StandardMaterial("${n}Colour", scene);\n`
    + `${p}${n}.material.diffuseColor = BABYLON.Color3.FromHexString("${c}");\n`
    + `${p}${n}.material.specularColor = new BABYLON.Color3(0.1, 0.1, 0.1);\n`;

  ExtensionRegistry.register('babylon', {
    name: 'Babylon.js',
    version: '7.54',
    description: 'Build a 3D world with the Babylon.js engine: shapes, lights and a camera you can drag round. Spin and move things every frame.',
    targetLanguages: ['js'],
    color: '#AD1457',
    shadow: '#6d0030',
    author: 'Babylon.js',
    bannerSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>',
    scripts: ['https://cdn.jsdelivr.net/npm/babylonjs@7.54.0/babylon.js'],

    categories: {
      /* whole worlds to drag out and change (extensions/starters-3d.js) */
      'babylon:starters': {
        label: '', rail: 'Babylon Starters', colour: HUE,
        icon: { color: '#AD1457', shadow: '#6d0030', svg: '<path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5L2.5 9.3l6.6-.8z" fill="white"/>' },
        blocks: window.Starters3D ? window.Starters3D('js_babylon') : []
      },
      'babylon:world': {
        label: '', rail: 'Babylon World', colour: HUE,
        icon: { color: '#AD1457', shadow: '#6d0030', svg: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 9h-3a15 15 0 0 0-1.3-5.6A8 8 0 0 1 18.9 11zM12 4.1c.9 1.2 1.9 3.6 2 6.9h-4c.1-3.3 1.1-5.7 2-6.9zM9.4 5.4A15 15 0 0 0 8.1 11h-3a8 8 0 0 1 4.3-5.6zM5.1 13h3a15 15 0 0 0 1.3 5.6A8 8 0 0 1 5.1 13zm6.9 6.9c-.9-1.2-1.9-3.6-2-6.9h4c-.1 3.3-1.1 5.7-2 6.9zm2.6-1.3a15 15 0 0 0 1.3-5.6h3a8 8 0 0 1-4.3 5.6z" fill="white"/>' },
        blocks: ['js_babylon_world', 'js_babylon_light']
      },
      'babylon:shapes': {
        label: '', rail: 'Babylon Shapes', colour: HUE,
        icon: { color: '#AD1457', shadow: '#6d0030', svg: '<path d="M3 13h8v8H3zM17 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM17 13l4.5 8h-9z" fill="white"/>' },
        blocks: ['js_babylon_shape', 'js_babylon_ground']
      },
      'babylon:motion': {
        label: '', rail: 'Babylon Motion', colour: HUE,
        icon: { color: '#AD1457', shadow: '#6d0030', svg: '<path d="M12 4a8 8 0 1 1-7.6 5.5l2.9.9A5 5 0 1 0 12 7v3L7 5.5 12 1z" fill="white"/>' },
        blocks: ['js_babylon_set', 'js_babylon_set_one', 'js_babylon_change', 'js_babylon_time', 'js_babylon_wave']
      }
    },

    init() {
      const EXPR = {
        js_babylon_time: () => 'time',
        js_babylon_wave: (b) => {
          const a = num(b, 'A'), c = num(b, 'B');
          return `(${a} + (${c} - ${a}) * (Math.sin(time * 2) + 1) / 2)`;
        }
      };

      const STMT = {
        js_babylon_world: (b, ind) => {
          const p = pad(ind);
          const lines = [
            '// a Babylon.js 3D world',
            'const canvas = document.createElement("canvas");',
            'canvas.style.cssText = "width: 100vw; height: 100vh; display: block; outline: none;";',
            'document.body.style.margin = "0";',
            'document.body.appendChild(canvas);',
            'const engine = new BABYLON.Engine(canvas, true);',
            'const scene = new BABYLON.Scene(engine);',
            `scene.clearColor = BABYLON.Color4.FromHexString("${colour(b, 'SKY')}ff");`,
            `const camera = new BABYLON.ArcRotateCamera("camera", -Math.PI / 2, Math.PI / 2.6, ${num(b, 'DIST')}, BABYLON.Vector3.Zero(), scene);`,
            'camera.fov = 1.05; // a 60-degree lens, the same as the three.js world',
            'camera.attachControl(canvas, true);'
          ];
          return lines.map((l) => p + l).join('\n') + '\n'
            + stmt(b, 'BODY', ind)
            + `${p}let time = 0;\n`
            + `${p}engine.runRenderLoop(() => {\n`
            + `${p}  time += engine.getDeltaTime() / 1000;\n`
            + stmt(b, 'LOOP', ind + 1)
            + `${p}  scene.render();\n`
            + `${p}});\n`
            + `${p}addEventListener("resize", () => engine.resize());\n`;
        },

        js_babylon_shape: (b, ind) => {
          const p = pad(ind), n = name(b, 'NAME');
          const make = (MESH[b.getFieldValue('SHAPE')] || MESH.box)(num(b, 'SIZE') || 1).replace('NAME', `"${n}"`);
          return `${p}const ${n} = BABYLON.MeshBuilder.${make};\n` + paint(p, n, colour(b, 'COLOR'));
        },

        js_babylon_ground: (b, ind) => {
          const p = pad(ind), s = num(b, 'SIZE') || 20;
          return `${p}const ground = BABYLON.MeshBuilder.CreateGround("ground", { width: ${s}, height: ${s} }, scene);\n`
            + `${p}ground.position.y = -0.5;\n`
            + paint(p, 'ground', colour(b, 'COLOR'));
        },

        js_babylon_light: (b, ind) => {
          const p = pad(ind), c = colour(b, 'COLOR'), w = num(b, 'POWER');
          const make = {
            ambient: 'new BABYLON.HemisphericLight("sky", new BABYLON.Vector3(0, 1, 0), scene)',
            sun: 'new BABYLON.DirectionalLight("sun", new BABYLON.Vector3(-1, -2, 1), scene)',
            lamp: 'new BABYLON.PointLight("lamp", new BABYLON.Vector3(0, 4, -2), scene)'
          }[b.getFieldValue('TYPE')] || '';
          /* Babylon adds its lights straight up, so a sky light and a sun at
             "1" each wash a pale floor to white. The same brightness number
             is scaled to look like the three.js world built from the same
             blocks; the sky light also lights undersides a little, so a box
             is never black underneath. */
          const type = b.getFieldValue('TYPE');
          const k = { ambient: 0.6, sun: 0.7, lamp: 0.8 }[type] || 1;
          return `${p}{\n${p}  const light = ${make};\n`
            + `${p}  light.intensity = ${round(w * k)};\n`
            + `${p}  light.diffuse = BABYLON.Color3.FromHexString("${c}");\n`
            + (type === 'ambient' ? `${p}  light.groundColor = new BABYLON.Color3(0.45, 0.45, 0.5);\n` : '')
            + `${p}}\n`;
        },

        js_babylon_set: (b, ind) =>
          `${pad(ind)}${name(b, 'NAME')}.${prop(b)}.set(${num(b, 'X')}, ${num(b, 'Y')}, ${num(b, 'Z')});\n`,

        js_babylon_set_one: (b, ind) =>
          `${pad(ind)}${name(b, 'NAME')}.${prop(b)}.${b.getFieldValue('AXIS')} = ${b.getInputTargetBlock('VALUE') ? expr(b, 'VALUE') : 0};\n`,

        js_babylon_change: (b, ind) =>
          `${pad(ind)}${name(b, 'NAME')}.${prop(b)}.${b.getFieldValue('AXIS')} += ${num(b, 'BY')};\n`
      };

      ExtensionRegistry.registerGenerators(EXPR, STMT);
    }
  });
})();
