/* Slotted masses as a school lab has them: turned metal, a slot from the back
   edge to the middle, the value engraved on the top and round the edge. Silver
   1 kg, gold 2 kg, black 5 kg. More than one bench hangs them. */
export const MASS = 1.2, DISC = 0.16; // a mass across; its thickness a kilogram

export function createMasses(stage, bits) {
  const SLOT = 0.3; // the slot's width; it runs from the back edge to the middle
  const N = 1024, BAND = 200; // the mass's picture: the top face in a 768 square, the edge along the bottom
  /* silver (nickel plate), gold (polished brass) and black (blackened steel, where
     the engraving cuts through to bright steel) */
  const FINISH = {
    1: { tone: [228, 231, 235], metal: 255, rough: 34, cut: "rgba(60,60,66,0.3)" },
    2: { tone: [236, 196, 112], metal: 255, rough: 34, cut: "rgba(60,45,25,0.28)" },
    5: { tone: [34, 34, 38], metal: 110, rough: 64, cut: "rgba(212,214,218,0.85)" },
  };
  const looks = new Map();

  /* the turned metal of a mass, with its value engraved on the top and on the edge:
     a colour picture, a roughness picture, and a normal map cut from a height picture */
  function massLook(kg) {
    if (looks.has(kg)) return looks.get(kg);
    const { B } = stage;
    const t = kg * DISC, r = MASS / 2;
    const arc = r * (Math.PI + 2 * Math.acos(SLOT / 2 / r));
    const sheet = () => Object.assign(document.createElement("canvas"), { width: N, height: N });
    const colour = sheet(), rough = sheet(), height = sheet();
    const gc = colour.getContext("2d"), gr = rough.getContext("2d"), gh = height.getContext("2d");
    const finish = FINISH[kg] || FINISH[1], [cr, cg, cb] = finish.tone;
    const shine = () => `rgb(255,${Math.round(finish.rough + rnd() * 30)},${finish.metal})`;
    gc.fillStyle = `rgb(${cr},${cg},${cb})`;
    gc.fillRect(0, 0, N, N);
    gr.fillStyle = `rgb(255,${finish.rough + 10},${finish.metal})`; // red: no shade, green: roughness, blue: how metal
    gr.fillRect(0, 0, N, N);
    gh.fillStyle = "#fff";
    gh.fillRect(0, 0, N, N);
    let seed = kg * 7919;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // the lathe leaves fine rings on the top face, and fine lines round the edge
    const C = 384;
    for (let k = 4; k < C; k += 3) {
      const lift = (rnd() - 0.5) * 18;
      gc.strokeStyle = `rgba(${lift > 0 ? 255 : 0},${lift > 0 ? 255 : 0},${lift > 0 ? 255 : 0},${Math.abs(lift) / 260})`;
      gc.lineWidth = 2;
      gc.beginPath(); gc.arc(C, C, k, 0, Math.PI * 2); gc.stroke();
      gr.strokeStyle = shine();
      gr.lineWidth = 2;
      gr.beginPath(); gr.arc(C, C, k, 0, Math.PI * 2); gr.stroke();
    }
    for (let y = N - BAND; y < N; y += 3) {
      const lift = (rnd() - 0.5) * 18;
      gc.fillStyle = `rgba(${lift > 0 ? 255 : 0},${lift > 0 ? 255 : 0},${lift > 0 ? 255 : 0},${Math.abs(lift) / 400})`;
      gc.fillRect(0, y, N, 2);
      gr.fillStyle = shine();
      gr.fillRect(0, y, N, 2);
    }
    // the value, stamped: cut into the height, darker and duller where it is cut
    const words = `${kg} kg`;
    const stamp = (x, y, size, squash) => {
      for (const [g, fill] of [[gh, "#000"], [gc, finish.cut], [gr, "rgb(120,90,255)"]]) {
        g.save();
        g.translate(x, y);
        g.scale(squash, 1);
        g.font = `800 ${size}px Arial, Helvetica, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = fill;
        g.fillText(words, 0, 0);
        g.restore();
      }
    };
    stamp(C, C + C * 0.5, 104, 1); // on the top, in front of the middle
    stamp(N / 2, N - BAND / 2, Math.min(0.6 * t, 0.2) * BAND / t, (N / arc) / (BAND / t)); // round the front of the edge, a stamp's height
    // soften the height so the cut has sloping walls, then turn it into a normal map
    const soft = sheet(), gs = soft.getContext("2d");
    gs.filter = "blur(2.5px)";
    gs.drawImage(height, 0, 0);
    const hd = gs.getImageData(0, 0, N, N).data;
    const normal = sheet(), gn = normal.getContext("2d"), out = gn.createImageData(N, N);
    const at = (x, y) => hd[(Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))) * 4] / 255;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const dx = (at(x + 1, y) - at(x - 1, y)) * 9, dy = (at(x, y + 1) - at(x, y - 1)) * 9;
        const len = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
        out.data[i] = (-dx / len * 0.5 + 0.5) * 255;
        out.data[i + 1] = (dy / len * 0.5 + 0.5) * 255;
        out.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
        out.data[i + 3] = 255;
      }
    }
    gn.putImageData(out, 0, 0);
    const tex = (c, name) => {
      const d = new B.DynamicTexture(name, c, stage.scene, true);
      d.update();
      d.anisotropicFilteringLevel = 8;
      return d;
    };
    const m = new B.PBRMaterial(`mass${kg}`, stage.scene);
    m.albedoTexture = tex(colour, "massColour");
    m.metallic = 1;
    m.roughness = 1;
    m.metallicTexture = tex(rough, "massRough");
    m.useRoughnessFromMetallicTextureAlpha = false; // Babylon reads alpha unless told not to
    m.useRoughnessFromMetallicTextureGreen = true;
    m.useMetallnessFromMetallicTextureBlue = true;
    m.useAmbientOcclusionFromMetallicTextureRed = true;
    m.bumpTexture = tex(normal, "massNormal");
    m.environmentIntensity = 1.35; // polished metal shows the room in it
    m.backFaceCulling = false;
    looks.set(kg, m);
    return m;
  }

  /* the shape of a slotted mass: a disc with a slot from its back edge to its middle */
  function massShape(t) {
    const { B } = stage;
    const R0 = MASS / 2, c = Math.min(0.035, t / 5), r = R0 - c; // r: the faces, inside the bevel
    const w = SLOT / 2, top = Math.acos(w / r), seg = 72;
    const pos = [], nor = [], uv = [], idx = [];
    const capUV = (x, z) => [(x / (2 * R0) + 0.5) * 0.75, 0.25 + (z / (2 * R0) + 0.5) * 0.75];
    const vert = (x, y, z, n, u) => { pos.push(x, y, z); nor.push(...n); uv.push(...u); return pos.length / 3 - 1; };
    const fan = (cx, cz, from, to) => {
      for (const y of [0, t]) {
        const n = [0, y ? 1 : -1, 0];
        const c = vert(cx, y, cz, n, capUV(cx, cz));
        let last = null;
        for (let k = 0; k <= seg / 4; k++) {
          const a = from + (to - from) * k / (seg / 4), x = r * Math.cos(a), z = r * Math.sin(a);
          const v = vert(x, y, z, n, capUV(x, z));
          if (last !== null) idx.push(c, last, v);
          last = v;
        }
      }
    };
    fan(0, 0, Math.PI, Math.PI * 2); // the front half
    fan(w, 0, 0, top); // beside the slot, on the right
    fan(-w, 0, Math.PI - top, Math.PI); // and on the left
    // round the edge, from one side of the slot to the other the long way: a small
    // bevel at the top and bottom, where turned metal catches the light
    const from = Math.PI - top, span = Math.PI + 2 * top, h = Math.SQRT1_2;
    const rows = [[r, 0, -1], [R0, c, -1], [R0, c, 0], [R0, t - c, 0], [R0, t - c, 1], [r, t, 1]];
    for (let k = 0; k <= seg; k++) {
      const a = from + span * k / seg, ca = Math.cos(a), sa = Math.sin(a), u = k / seg;
      const first = pos.length / 3;
      for (const [rad, y, tilt] of rows) {
        const n = tilt ? [ca * h, tilt * h, sa * h] : [ca, 0, sa];
        vert(rad * ca, y, rad * sa, n, [u, BAND / N * y / t]);
      }
      if (k) for (const j of [0, 2, 4]) {
        const p0 = first - 6 + j, p1 = first + j;
        idx.push(p0, p0 + 1, p1 + 1, p0, p1 + 1, p1);
      }
    }
    // the slot's three walls, in a plain patch of the picture
    const zt = Math.sqrt(r * r - w * w);
    const wall = (a, b, n) => {
      const p = [vert(a[0], 0, a[1], n, [0.8, 0.5]), vert(b[0], 0, b[1], n, [0.95, 0.5]), vert(b[0], t, b[1], n, [0.95, 0.6]), vert(a[0], t, a[1], n, [0.8, 0.6])];
      idx.push(p[0], p[1], p[2], p[0], p[2], p[3]);
    };
    wall([w, 0], [w, zt], [-1, 0, 0]);
    wall([-w, 0], [-w, zt], [1, 0, 0]);
    wall([-w, 0], [w, 0], [0, 0, 1]);
    const mesh = new B.Mesh("mass", stage.scene);
    Object.assign(new B.VertexData(), { positions: pos, normals: nor, uvs: uv, indices: idx }).applyToMesh(mesh);
    return mesh;
  }

  /* a slotted mass, its slot to the back and its value engraved where it can be read */
  function slotted(kg, y, parent, meta) {
    const t = kg * DISC;
    const node = new stage.B.TransformNode("mass", stage.scene);
    node.parent = parent;
    node.position.y = y;
    bits.put(massShape(t - 0.004), stage.V(0, 0, 0), massLook(kg), meta, node);
    return { node, t };
  }

  return { slotted, massLook, massShape };
}
