const textileRepeatMetres=.14;

export async function loadPedestrianFabric(T){
  const loader=new T.TextureLoader();
  const root=new URL('assets/pedestrians/',document.baseURI);
  const channels=['color','normal','roughness'];
  const loaded=await Promise.allSettled(channels.map(channel=>loader.loadAsync(new URL(`fabric-${channel}.webp`,root).href)));
  if(loaded.some(result=>result.status==='rejected')){
    for(const result of loaded)if(result.status==='fulfilled')result.value.dispose();
    return null;
  }
  const [map,normalMap,roughnessMap]=loaded.map(result=>result.value);
  map.colorSpace=T.SRGBColorSpace;
  for(const texture of [map,normalMap,roughnessMap]){
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.anisotropy=4;
  }
  return {map,normalMap,roughnessMap};
}

// Garment kits are merged non-indexed triangles. Project each face in model
// metres so the weave follows the local limb or torso when its joint moves.
export function mapGarmentUVs(T,geometry){
  const vertices=geometry.getAttribute('position');
  const uv=new Float32Array(vertices.count*2);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let start=0;start<vertices.count;start+=3){
    a.fromBufferAttribute(vertices,start);
    b.fromBufferAttribute(vertices,start+1).sub(a);
    c.fromBufferAttribute(vertices,start+2).sub(a);
    b.cross(c);
    const x=Math.abs(b.x),y=Math.abs(b.y),z=Math.abs(b.z);
    const side=x>=y&&x>=z,top=!side&&y>=z;
    for(let i=start;i<start+3;i++){
      const u=side?vertices.getZ(i):vertices.getX(i);
      const v=top?vertices.getZ(i):vertices.getY(i);
      uv[i*2]=u/textileRepeatMetres;
      uv[i*2+1]=v/textileRepeatMetres;
    }
  }
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
}
