/* The maker's hand: the same sculpted hand as the 3D chemistry lab's, read straight out of
   its .glb (one plain mesh: no pictures, bones or compression, so no loader is needed).

   Hand model: "Hand" (https://sketchfab.com/3d-models/hand-793cce8e3ffa4aa393f6ad0143ddffd9)
   by hotboom (https://sketchfab.com/hotboom), licensed CC BY 4.0. The credit on the page
   must stay wherever this is used. */
const FILE = "/virtual-lab/shared/models/hand.glb";

/** → { positions, normals, indices }: fingers along -x, the longest fingertip at the origin,
 *  one unit long. Null if it cannot be had (the plain hand is used instead). */
export async function loadHand() {
  try {
    const file = await (await fetch(FILE)).arrayBuffer(), view = new DataView(file), size = view.getUint32(12, true);
    const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, size))), bin = 28 + size;
    const part = gltf.meshes[0].primitives[0];
    const read = (i) => {
      const a = gltf.accessors[i], v = gltf.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type], wide = { 5126: 4, 5125: 4, 5123: 2 }[a.componentType];
      const get = { 5126: "getFloat32", 5125: "getUint32", 5123: "getUint16" }[a.componentType], from = bin + (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || n * wide, out = new Array(a.count * n);
      for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = view[get](from + k * stride + c * wide, true);
      return out;
    };
    const positions = read(part.attributes.POSITION), normals = read(part.attributes.NORMAL), indices = read(part.indices);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    positions.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
    let tip = 0;
    for (let i = 0; i < positions.length; i += 3) if (positions[i] < positions[tip]) tip = i;
    const at = [positions[tip], positions[tip + 1], positions[tip + 2]], long = hi[0] - lo[0];
    for (let i = 0; i < positions.length; i++) positions[i] = (positions[i] - at[i % 3]) / long;
    // the file is right-handed and this scene left-handed: without this it would be the other hand, inside out
    for (let i = 2; i < positions.length; i += 3) { positions[i] *= -1; normals[i] *= -1; }
    return { positions, normals, indices };
  } catch {
    return null;
  }
}
