// Extract some nodes of a downloaded GLB into their own file: node tools/split-glb.mjs in.glb out.glb "<node name regex>"
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {prune} from '@gltf-transform/functions';
const [,,src,out,re]=process.argv,io=new NodeIO().registerExtensions(ALL_EXTENSIONS),d=await io.read(src),R=new RegExp(re);
for(const n of d.getRoot().listNodes())if(n.getMesh()&&!R.test(n.getName()))n.setMesh(null);
await d.transform(prune());await io.write(out,d);console.log(out);
