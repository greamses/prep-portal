/* ============================================================================
   3D Maze — rigged characters (Mixamo GLB)
   ----------------------------------------------------------------------------
   loadRig() loads a skinned base mesh, retargets the (anim-only) clip files onto
   its skeleton by bone name, strips root motion (animate in place), auto-fits
   the height and reports the foot offset. loadCharacter (Medea) and the zombie
   (Yaku) are thin wrappers. play(state) switches the active clip.
   ========================================================================== */

import { CAST } from "./cast.js";

const B = window.BABYLON;
/** Pin the Hips position to its first key → zero translation (animate in place). */
function stripRootMotion(group) {
  if (!group) return;
  for (const ta of group.targetedAnimations) {
    const name = (ta.target && ta.target.name) || "";
    if (/hips/i.test(name) && /position/i.test(ta.animation.targetProperty || "")) {
      const keys = ta.animation.getKeys();
      if (keys.length) {
        const v0 = keys[0].value.clone();
        for (const k of keys) k.value = v0.clone();
      }
    }
  }
}

// Keep each clip in its own container. Concurrent loads must never retarget
// another character's animation or restart the scene's existing groups.
async function rigFactory(scene, dir, meshFile, clips, height) {
  const load = file => file.startsWith("compact/")
    ? B.SceneLoader.LoadAssetContainerAsync("/home/games/maze/adventure/rigs/", file.slice(8), scene)
    : B.SceneLoader.LoadAssetContainerAsync(dir, file, scene);
  const [base, ...tracks] = await Promise.all([meshFile, ...Object.values(clips)].map(load));
  if (scene.isDisposed) throw new Error("Scene disposed");
  scene.onDisposeObservable.addOnce(() => {
    for (const asset of [base, ...tracks]) asset.dispose();
  });
  for (const group of base.animationGroups.splice(0)) group.dispose();
  tracks.forEach((track, i) => {
    if (!dir.endsWith("/adventure/rigs/") && Object.keys(clips)[i] !== "death") stripRootMotion(track.animationGroups[0]);
  });

  return () => {
    // Share geometry and materials, but give each actor its own bones and clock.
    const instance = base.instantiateModelsToScene(name => name, false, { doNotInstantiate: true });
    const root = instance.rootNodes[0];
    const nodes = new Map(root.getDescendants().map(node => [node.name, node]));
    const bounds = root.getHierarchyBoundingVectors(true);
    root.scaling.scaleInPlace(height / Math.max(0.001, bounds.max.y - bounds.min.y));
    root.computeWorldMatrix(true);
    const footOffset = root.getHierarchyBoundingVectors(true).min.y - root.position.y;
    const groups = {};
    Object.keys(clips).forEach((name, i) => {
      const group = new B.AnimationGroup(name, scene);
      for (const { target, animation } of tracks[i].animationGroups[0].targetedAnimations) {
        // The adventure archer borrows a fall from a differently scaled rig.
        // Keep her root at her own height while applying the joint rotations.
        if (clips[name].startsWith("../") && animation.targetProperty==="position") continue;
        const node = nodes.get(target.name);
        if (node) group.addTargetedAnimation(animation, node);
      }
      groups[name] = group;
    });
    return animateRig(root, groups, footOffset);
  };
}

async function loadRig(...args) {
  const make = await rigFactory(...args);
  const actor = make();
  actor.copy = make;
  return actor;
}

function animateRig(root, groups, footOffset) {
  let current = null;
  function play(name, rate = 1) {
    const g = groups[name];
    if (!g) return;
    if (g === current) {
      g.speedRatio = rate;
      return;
    }
    for (const k in groups) if (groups[k] && groups[k] !== g) groups[k].stop();
    const loop = name !== "death" && name !== "bite";
    g.loopAnimation = loop; // make sure a re-used clip doesn't keep an old loop flag
    g.start(loop, rate, g.from, g.to, false);
    // die once, then FREEZE on the final frame (don't let it loop or snap back)
    if (!loop) g.onAnimationGroupEndObservable.addOnce(() => { g.goToFrame(g.to); g.pause(); });
    current = g;
  }
  play("idle");

  return { root, groups, play, footOffset, ok: true };
}

export function loadCharacter(scene, lean = false) {
  return loadRig(scene, "/home/games/maze/assets/character/", lean ? "compact/runner.glb" : "base.glb", {
    idle: "idle.glb", walk: "walk.glb", run: "run.glb",
    ...(!lean && { strafeL: "strafe-left.glb", strafeR: "strafe-right.glb" }), death: "death.glb",
  }, 1.7);
}

/** One kind of hunter from the cast: → a function that makes another of them. */
export async function loadHunters(scene, id, lean = false) {
  const kind = CAST[id];
  const make = await rigFactory(scene, "/home/games/maze/assets/" + (kind.dir || `hunters/${id}/`), lean && id === "yaku" ? "compact/yaku.glb" : kind.body || "body.glb", kind.clips, kind.height);
  return () => {
    const rig = make();
    for (const mesh of rig.root.getChildMeshes()) {
      const mat = mesh.material;
      if (!mat) continue;
      mat.emissiveTexture = mat.albedoTexture;
      mat.emissiveColor = new B.Color3(...kind.glow);
      mat.metallic = 0.1;
    }
    rig.kind = kind;
    return rig;
  };
}

/** The Erika "Guide" — walks ahead and leads the player to the exit. Uses the
 *  render-correct loadRig path; softly self-illuminated so she reads in the dark. */
export async function loadGuide(scene, lean = false) {
  const rig = await loadRig(scene, "/home/games/maze/assets/guide/", lean ? "compact/guide.glb" : "guide.glb", {
    idle: "idle.glb", walk: "walk.glb", run: "run.glb",
    ...(lean && {death:"../character/death.glb"}),
  }, 1.7);
  rig.root.getChildMeshes(false).forEach((m) => {
    const mat = m.material;
    if (!mat || !("emissiveColor" in mat)) return;
    if (mat.albedoTexture && "emissiveTexture" in mat) mat.emissiveTexture = mat.albedoTexture;
    mat.emissiveColor = lean ? new B.Color3(.21,.2,.19) : new B.Color3(0.5, 0.55, 0.65);
    if (mat.metallic != null) mat.metallic = 0.1;
  });
  return rig;
}

/** Low-poly humanoid placeholder (feet at the root origin), facing +Z. */
export function placeholderCharacter(scene) {
  const root = new B.TransformNode("playerModel", scene);
  const body = new B.StandardMaterial("pcBody", scene);
  body.diffuseColor = B.Color3.FromHexString("#6fb7e8");
  body.specularColor = new B.Color3(0.12, 0.12, 0.14);
  const dark = new B.StandardMaterial("pcDark", scene);
  dark.diffuseColor = B.Color3.FromHexString("#33405e");
  const skin = new B.StandardMaterial("pcSkin", scene);
  skin.diffuseColor = B.Color3.FromHexString("#e7b48a");

  const part = (mesh, mat, x, y, z) => { mesh.material = mat; mesh.position.set(x, y, z); mesh.parent = root; return mesh; };
  part(B.MeshBuilder.CreateCapsule("t", { height: 0.7, radius: 0.22 }, scene), body, 0, 1.05, 0);
  part(B.MeshBuilder.CreateSphere("h", { diameter: 0.34 }, scene), skin, 0, 1.55, 0);
  part(B.MeshBuilder.CreateBox("v", { width: 0.2, height: 0.07, depth: 0.06 }, scene), dark, 0, 1.57, 0.16);
  part(B.MeshBuilder.CreateCapsule("aL", { height: 0.6, radius: 0.08 }, scene), body, -0.3, 1.05, 0);
  part(B.MeshBuilder.CreateCapsule("aR", { height: 0.6, radius: 0.08 }, scene), body, 0.3, 1.05, 0);
  part(B.MeshBuilder.CreateCapsule("lL", { height: 0.7, radius: 0.1 }, scene), dark, -0.12, 0.4, 0);
  part(B.MeshBuilder.CreateCapsule("lR", { height: 0.7, radius: 0.1 }, scene), dark, 0.12, 0.4, 0);
  return { root, groups: {}, play() {}, footOffset: 0, ok: false };
}

// Prisoners are separate Mixamo characters converted like Maria and the
// Ninja, so they share that set's generic clips by bone name.
export async function loadPrisoner(scene,file){
  const rig=await loadRig(scene,"/home/games/maze/adventure/rigs/","prisoners/"+file,{
    idle:"prisoner-idle.glb",run:"shadow-run.glb",death:"shadow-death.glb"
  },1.66);
  // The clips carry another skeleton's hip height. Scale the hip track to
  // this body's rest pose or taller and shorter skeletons float or sink.
  const hips=rig.root.getDescendants().find(n=>/Hips$/.test(n.name));
  for(const g of Object.values(rig.groups))for(const {target,animation} of g.targetedAnimations){
    if(target!==hips||animation.targetProperty!=="position")continue;
    const keys=animation.getKeys(),k=hips.position.y/(keys[0]?.value.y||hips.position.y);
    if(Number.isFinite(k)&&Math.abs(k-1)>.01)for(const key of keys)key.value=key.value.scale(k);
  }
  return rig;
}

// Each specialist uses the movement clips exported with that character.
export function loadSpecialist(scene,hero){
  const sword=hero==="Maria";
  return loadRig(scene,"/home/games/maze/adventure/rigs/",sword?"maria.glb":"ninja.glb",sword?{
    idle:"sword-idle.glb",walk:"sword-walk.glb",run:"sword-run.glb",death:"sword-death.glb",
    attack:"sword-attack.glb",slash:"sword-slash.glb"
  }:{
    idle:"shadow-idle.glb",walk:"sneak.glb",run:"shadow-run.glb",death:"shadow-death.glb"
  },1.73);
}
