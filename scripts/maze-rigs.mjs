// Run with @gltf-transform/core and sharp. Argument: the maze directory.
import {NodeIO} from "@gltf-transform/core";
import sharp from "sharp";
import {join} from "node:path";
import {mkdir} from "node:fs/promises";
const root=process.argv[2],io=new NodeIO();
await mkdir(join(root,"adventure","rigs"),{recursive:true});
for(const [name,file] of Object.entries({runner:"character/base",guide:"guide/guide",yaku:"zombie/zombie"})){
  const doc=await io.read(join(root,"assets",file+".glb"));
  for(const tex of doc.getRoot().listTextures()){
    const image=sharp(tex.getImage()).resize(512,512,{fit:"inside",withoutEnlargement:true});
    const alpha=(await image.stats()).isOpaque===false;
    const bytes=await (alpha?image.png({palette:true}):image.jpeg({quality:83})).toBuffer();
    tex.setImage(bytes).setMimeType(alpha?"image/png":"image/jpeg");
  }
  await io.write(join(root,"adventure","rigs",name+".glb"),doc);
}