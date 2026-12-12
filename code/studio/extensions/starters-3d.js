// ══════════════════════════════════════════════
//  starters-3d.js — ready-built 3D worlds to drag out
//  ---------------------------------------------
//  The Three.js and Babylon.js extensions have the same blocks under two
//  prefixes (js_three_*, js_babylon_*), so ONE description of each starter
//  serves both: Starters3D('js_three') gives the Three.js versions.
//
//  Each starter is a whole "3D world" stack in Blockly's toolbox JSON,
//  with a label above it. The extension puts the list in its "Starters"
//  category: the child drags a complete, working world onto the canvas,
//  sees it run, and changes it from there.
//
//  Loaded before both extensions.
// ══════════════════════════════════════════════

window.Starters3D = function (P) {
  /* one block: type suffix, fields, and (optionally) value inputs */
  const b = (type, fields, inputs) => {
    const o = { type: `${P}_${type}`, fields: fields || {} };
    if (inputs) o.inputs = inputs;
    return o;
  };
  /* a column of statement blocks, each one "next" of the one above */
  const chain = (list) => {
    if (!list.length) return undefined;
    const [first, ...rest] = list;
    const out = Object.assign({}, first);
    const next = chain(rest);
    if (next) out.next = { block: next };
    return out;
  };
  const world = (sky, dist, build, frame) => Object.assign(
    { kind: 'block' },
    b('world', { SKY: sky, DIST: dist }),
    { inputs: { BODY: { block: chain(build) }, LOOP: { block: chain(frame) } } }
  );

  const light = (type, power) => b('light', { TYPE: type, COLOR: '#ffffff', POWER: power });
  const shape = (kind, name, size, colour) => b('shape', { SHAPE: kind, NAME: name, SIZE: size, COLOR: colour });
  const ground = (colour) => b('ground', { SIZE: 20, COLOR: colour });
  const place = (name, x, y, z) => b('set', { NAME: name, PROP: 'position', X: x, Y: y, Z: z });
  const spin = (name, axis, by) => b('change', { NAME: name, PROP: 'rotation', AXIS: axis, BY: by });
  const bob = (name, axis, from, to) => b('set_one', { NAME: name, PROP: 'position', AXIS: axis },
    { VALUE: { block: b('wave', { A: from, B: to }) } });
  const label = (text) => ({ kind: 'label', text });
  const lights = [light('ambient', 0.6), light('sun', 1)];

  return [
    label('Spinning cube'),
    world('#bfe3ff', 6,
      [...lights, shape('box', 'cube', 1.5, '#f4c95d'), ground('#c8f0c0')],
      [spin('cube', 'y', 0.01), spin('cube', 'x', 0.005)]),

    label('Bouncing ball'),
    world('#bfe3ff', 7,
      [...lights, shape('sphere', 'ball', 1, '#f07a7a'), ground('#e8c8ff')],
      [bob('ball', 'y', 0, 2.5), spin('ball', 'z', -0.02)]),

    label('Spinning tower'),
    world('#fff3a8', 9,
      [...lights,
        shape('box', 'base', 2, '#6fb7e8'), place('base', 0, 0.5, 0),
        shape('box', 'middle', 1.4, '#7cc47c'), place('middle', 0, 2.2, 0),
        shape('box', 'peak', 0.9, '#f07a7a'), place('peak', 0, 3.35, 0),
        ground('#c8f0c0')],
      [spin('base', 'y', 0.005), spin('middle', 'y', -0.01), spin('peak', 'y', 0.02)]),

    label('Planet and moon'),
    world('#14213d', 8,
      [light('ambient', 0.4), light('lamp', 1.2),
        shape('sphere', 'planet', 2, '#6fb7e8'),
        shape('sphere', 'moon', 0.5, '#e8e4dc'), place('moon', 2.5, 0.5, 0)],
      [spin('planet', 'y', 0.004), bob('moon', 'x', -2.5, 2.5), spin('moon', 'y', 0.02)])
  ];
};
