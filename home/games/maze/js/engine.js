/* ============================================================================
   3D Maze — engine + scene
   ----------------------------------------------------------------------------
   Creates the Babylon engine and a fresh scene (lights, ground, sky colour,
   collisions + gravity enabled). Babylon is loaded as the global `BABYLON` from
   the CDN <script> in index.html, so we read it off `window` here.
   ========================================================================== */

import { CFG } from "./config.js";

const B = window.BABYLON;

export function createEngine(canvas, lean = false) {
  return new B.Engine(canvas, !lean, {
    preserveDrawingBuffer: false,
    stencil: !lean,
    antialias: !lean,
    adaptToDeviceRatio: !lean,
  });
}

export function createScene(engine) {
  const TH = CFG.theme();
  const scene = new B.Scene(engine);
  scene.clearColor = B.Color4.FromHexString(TH.sky + "ff");
  scene.collisionsEnabled = true;
  scene.gravity = new B.Vector3(0, -0.45, 0);
  scene.fogMode = B.Scene.FOGMODE_EXP2;
  scene.fogColor = B.Color3.FromHexString(TH.fog);
  scene.fogDensity = TH.fogD;

  // ── lights ──────────────────────────────────────────────────────────────
  const hemi = new B.HemisphericLight("hemi", new B.Vector3(0, 1, 0), scene);
  hemi.intensity = CFG.scene === "dungeon" ? 0.43 : 0.76;
  hemi.groundColor = new B.Color3(0.32, 0.38, 0.52);

  const dir = new B.DirectionalLight("dir", new B.Vector3(-0.5, -1, -0.45), scene);
  dir.position = new B.Vector3(20, 40, 20);
  dir.intensity = CFG.scene === "dungeon" ? 0.23 : 0.46;
  dir.diffuse = new B.Color3(1, 0.91, 0.79);

  // ── ground (procedural flagstone texture) ────────────────────────────────
  const span = Math.max(CFG.cols, CFG.rows) * CFG.cell * 1.6;
  const ground = B.MeshBuilder.CreateGround("ground", { width: span, height: span }, scene);
  ground.position.set(((CFG.cols - 1) * CFG.cell) / 2, 0, ((CFG.rows - 1) * CFG.cell) / 2);
  const gmat = new B.StandardMaterial("groundMat", scene);
  const ftex = stoneTexture(scene, false, TH.ground);
  ftex.uScale = span / 4;
  ftex.vScale = span / 4;
  gmat.diffuseTexture = ftex;
  gmat.specularColor = new B.Color3(0, 0, 0);
  ground.material = gmat;
  ground.checkCollisions = true;

  return scene;
}

/** Bevels and weathering are baked once into each shared material. */
export function stoneTexture(scene, wall, color) {
  const size = 512;
  const tex = new B.DynamicTexture(wall ? "masonry" : "slate", size, scene, true);
  const ctx = tex.getContext();
  const base = B.Color3.FromHexString(color);
  const w = size / 4, h = wall ? 64 : 128;
  ctx.fillStyle = "#343943";
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += h) {
    const offset = wall && (y / h) % 2 ? w / 2 : 0;
    for (let col = 0; col < 4; col++) {
      const shade = 0.69 + Math.random() * 0.29;
      // Repeat the split block at the opposite edge with identical shading.
      for (let x = col * w - offset; x < size; x += size) {
        ctx.fillStyle = base.scale(shade).toHexString();
        ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
        const bevel = ctx.createLinearGradient(0, y, 0, y + h);
        bevel.addColorStop(0, "#ffffff70");
        bevel.addColorStop(0.06, "#ffffff09");
        bevel.addColorStop(0.91, "#10162712");
        bevel.addColorStop(1, "#10162799");
        ctx.fillStyle = bevel;
        ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
        ctx.fillStyle = "#11172640";
        ctx.fillRect(x + 1, y + 1, 3, h - 2);
      }
    }
  }
  const pixels = ctx.getImageData(0, 0, size, size);
  // Bake tileable mineral veins, eroded joints and grit into the atlas.
  // Only the finished diffuse texture is sampled while playing.
  const rock=new Float32Array(size*size);
  for(const step of [64,32,16,8,4,2]){
    const n=size/step, noise=Float32Array.from({length:n*n},()=>Math.random()-.5);
    for(let y=0;y<size;y++){
      const j=Math.floor(y/step)*n,k=(j+n)%noise.length,v=y%step/step;
      for(let x=0;x<size;x++){
        const a=Math.floor(x/step),b=(a+1)%n,u=x%step/step;
        const top=noise[j+a]*(1-u)+noise[j+b]*u;
        const bottom=noise[k+a]*(1-u)+noise[k+b]*u;
        rock[y*size+x]+=(top*(1-v)+bottom*v)*Math.pow(step,.22);
      }
    }
  }
  const source=pixels.data.slice();
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,grain=rock[i],slope=rock[y*size+(x+1)%size]-grain;
    const dx=Math.round(rock[(i+10113)%rock.length]*1.55);
    const dy=Math.round(grain*1.45);
    const from=4*(((y+dy+size)%size)*size+(x+dx+size)%size);
    const patina=grain*10+slope*30+(Math.random()-.5)*29;
    for(let c=0;c<3;c++)pixels.data[i*4+c]=source[from+c]+patina;
  }
  ctx.putImageData(pixels, 0, 0);
  if (wall) {
    const shade = ctx.createLinearGradient(0, 0, 0, size);
    shade.addColorStop(0, "#fff1cf33");
    shade.addColorStop(0.12, "#10182d00");
    shade.addColorStop(0.7, "#10182d15");
    shade.addColorStop(1, "#0a1123aa");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, size, size);
  }
  tex.wrapU = tex.wrapV = B.Texture.WRAP_ADDRESSMODE;
  tex.update();
  return tex;
}
