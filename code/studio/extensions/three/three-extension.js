// ══════════════════════════════════════════════
//  three-extension.js — Three.js, a 3D world in blocks
//  ---------------------------------------------
//  One self-contained file: the blocks, their code, and the extension
//  record. Same shape as the Babylon.js extension beside it, so a child who
//  learns one can read the other:
//
//    3D world   the scene, camera, renderer and the frame loop, with two
//               slots: "build" (runs once) and "every frame"
//    shapes     make a box / ball / cylinder / cone / ring by NAME, and a
//               ground; each becomes a const of that name
//    lights     soft all-round, sun, lamp
//    motion     set / change position, rotation, scale; "seconds so far"
//               and "wave between" to make things move on their own
//
//  Things are named by a text field (not a value socket) so the code reads
//  the way a person would write it: cube.rotation.y += 0.01;
// ══════════════════════════════════════════════

(function () {
  const HUE = 200;

  /* the words a child types become safe code */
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

  const SHAPES = [['box', 'box'], ['ball', 'sphere'], ['cylinder', 'cylinder'], ['cone', 'cone'], ['ring', 'torus']];
  const PROPS = [['position', 'position'], ['rotation', 'rotation'], ['size', 'scale']];
  const AXES = [['x (left / right)', 'x'], ['y (up / down)', 'y'], ['z (near / far)', 'z']];

  Blockly.defineBlocksWithJsonArray([
    {
      type: 'js_three_world',
      message0: '3D world (three.js)  sky %1 camera back %2',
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
      tooltip: 'Start a three.js 3D world: a scene, a camera and a renderer that fills the page.\nPut shapes and lights in "build" (they are made once).\nPut movement in "every frame" (it runs about 60 times a second).'
    },
    {
      type: 'js_three_shape',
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
      type: 'js_three_ground',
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
      type: 'js_three_light',
      message0: 'add a %1 light colour %2 brightness %3',
      args0: [
        { type: 'field_dropdown', name: 'TYPE', options: [['soft all-round', 'ambient'], ['sun', 'sun'], ['lamp', 'lamp']] },
        { type: 'field_input', name: 'COLOR', text: '#ffffff' },
        { type: 'field_number', name: 'POWER', value: 1, min: 0 }
      ],
      inputsInline: true,
      previousStatement: null, nextStatement: null,
      colour: HUE,
      tooltip: 'Shapes are dark without light.\nSoft all-round light fills every side; a sun casts light from one direction; a lamp shines from one point.'
    },
    {
      type: 'js_three_set',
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
      type: 'js_three_set_one',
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
      type: 'js_three_change',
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
      type: 'js_three_time',
      message0: 'seconds so far',
      output: 'Number',
      colour: HUE,
      tooltip: 'How many seconds the world has been running. Only works inside "every frame".'
    },
    {
      type: 'js_three_wave',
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

  const GEOMETRY = {
    box: (s) => `new THREE.BoxGeometry(${s}, ${s}, ${s})`,
    sphere: (s) => `new THREE.SphereGeometry(${round(s / 2)}, 32, 16)`,
    cylinder: (s) => `new THREE.CylinderGeometry(${round(s / 2)}, ${round(s / 2)}, ${s}, 32)`,
    cone: (s) => `new THREE.ConeGeometry(${round(s / 2)}, ${s}, 32)`,
    torus: (s) => `new THREE.TorusGeometry(${round(s / 2)}, ${round(s / 6)}, 16, 48)`
  };

  ExtensionRegistry.register('three', {
    name: 'Three.js',
    version: '0.160',
    description: 'Build a 3D world: shapes, lights and a camera, made with the three.js library. Spin and move things every frame.',
    targetLanguages: ['js'],
    color: '#1565C0',
    shadow: '#003483',
    author: 'three.js',
    bannerSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/></svg>',
    scripts: ['https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js'],

    categories: {
      /* whole worlds to drag out and change (extensions/starters-3d.js) */
      'three:starters': {
        label: '', rail: 'Three.js Starters', colour: HUE,
        icon: { color: '#1565C0', shadow: '#003483', svg: '<path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5L2.5 9.3l6.6-.8z" fill="white"/>' },
        blocks: window.Starters3D ? window.Starters3D('js_three') : []
      },
      'three:world': {
        label: '', rail: 'Three.js World', colour: HUE,
        icon: { color: '#1565C0', shadow: '#003483', svg: '<path d="M12 2 3 7v10l9 5 9-5V7zm0 2.3L18.6 8 12 11.7 5.4 8zM5 9.7l6 3.4v6.6l-6-3.4zm8 10v-6.6l6-3.4v6.6z" fill="white"/>' },
        blocks: ['js_three_world', 'js_three_light']
      },
      'three:shapes': {
        label: '', rail: 'Three.js Shapes', colour: HUE,
        icon: { color: '#1565C0', shadow: '#003483', svg: '<path d="M3 13h8v8H3zM17 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM17 13l4.5 8h-9z" fill="white"/>' },
        blocks: ['js_three_shape', 'js_three_ground']
      },
      'three:motion': {
        label: '', rail: 'Three.js Motion', colour: HUE,
        icon: { color: '#1565C0', shadow: '#003483', svg: '<path d="M12 4a8 8 0 1 1-7.6 5.5l2.9.9A5 5 0 1 0 12 7v3L7 5.5 12 1z" fill="white"/>' },
        blocks: ['js_three_set', 'js_three_set_one', 'js_three_change', 'js_three_time', 'js_three_wave']
      }
    },

    init() {
      const EXPR = {
        js_three_time: () => 'time',
        js_three_wave: (b) => {
          const a = num(b, 'A'), c = num(b, 'B');
          return `(${a} + (${c} - ${a}) * (Math.sin(time * 2) + 1) / 2)`;
        }
      };

      const STMT = {
        js_three_world: (b, ind) => {
          const p = pad(ind);
          const lines = [
            '// a three.js 3D world',
            'const scene = new THREE.Scene();',
            `scene.background = new THREE.Color("${colour(b, 'SKY')}");`,
            'const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1000);',
            `camera.position.set(0, 2, ${num(b, 'DIST')});`,
            'camera.lookAt(0, 0, 0);',
            'const renderer = new THREE.WebGLRenderer({ antialias: true });',
            'renderer.setSize(innerWidth, innerHeight);',
            'document.body.style.margin = "0";',
            'document.body.appendChild(renderer.domElement);',
            'addEventListener("resize", () => {',
            '  camera.aspect = innerWidth / innerHeight;',
            '  camera.updateProjectionMatrix();',
            '  renderer.setSize(innerWidth, innerHeight);',
            '});'
          ];
          return lines.map((l) => p + l).join('\n') + '\n'
            + stmt(b, 'BODY', ind)
            + `${p}renderer.setAnimationLoop((ms) => {\n`
            + `${p}  const time = ms / 1000;\n`
            + stmt(b, 'LOOP', ind + 1)
            + `${p}  renderer.render(scene, camera);\n`
            + `${p}});\n`;
        },

        js_three_shape: (b, ind) => {
          const p = pad(ind), n = name(b, 'NAME');
          const geo = (GEOMETRY[b.getFieldValue('SHAPE')] || GEOMETRY.box)(num(b, 'SIZE') || 1);
          return `${p}const ${n} = new THREE.Mesh(\n`
            + `${p}  ${geo},\n`
            + `${p}  new THREE.MeshStandardMaterial({ color: "${colour(b, 'COLOR')}" })\n`
            + `${p});\n`
            + `${p}scene.add(${n});\n`;
        },

        js_three_ground: (b, ind) => {
          const p = pad(ind), s = num(b, 'SIZE') || 20;
          return `${p}const ground = new THREE.Mesh(\n`
            + `${p}  new THREE.PlaneGeometry(${s}, ${s}),\n`
            + `${p}  new THREE.MeshStandardMaterial({ color: "${colour(b, 'COLOR')}" })\n`
            + `${p});\n`
            + `${p}ground.rotation.x = -Math.PI / 2;\n`
            + `${p}ground.position.y = -0.5;\n`
            + `${p}scene.add(ground);\n`;
        },

        js_three_light: (b, ind) => {
          const p = pad(ind), c = colour(b, 'COLOR'), w = num(b, 'POWER');
          const type = b.getFieldValue('TYPE');
          if (type === 'ambient') return `${p}scene.add(new THREE.AmbientLight("${c}", ${w}));\n`;
          if (type === 'sun') {
            return `${p}{\n${p}  const sun = new THREE.DirectionalLight("${c}", ${w});\n`
              + `${p}  sun.position.set(5, 10, 7);\n${p}  scene.add(sun);\n${p}}\n`;
          }
          /* three's lamps are measured like real bulbs: 1 would be a candle */
          return `${p}{\n${p}  const lamp = new THREE.PointLight("${c}", ${round(w * 20)}, 0);\n`
            + `${p}  lamp.position.set(0, 4, 2);\n${p}  scene.add(lamp);\n${p}}\n`;
        },

        js_three_set: (b, ind) =>
          `${pad(ind)}${name(b, 'NAME')}.${b.getFieldValue('PROP')}.set(${num(b, 'X')}, ${num(b, 'Y')}, ${num(b, 'Z')});\n`,

        js_three_set_one: (b, ind) =>
          `${pad(ind)}${name(b, 'NAME')}.${b.getFieldValue('PROP')}.${b.getFieldValue('AXIS')} = ${b.getInputTargetBlock('VALUE') ? expr(b, 'VALUE') : 0};\n`,

        js_three_change: (b, ind) =>
          `${pad(ind)}${name(b, 'NAME')}.${b.getFieldValue('PROP')}.${b.getFieldValue('AXIS')} += ${num(b, 'BY')};\n`
      };

      ExtensionRegistry.registerGenerators(EXPR, STMT);
    }
  });
})();
