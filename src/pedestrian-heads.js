import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

export const pedestrianHeadLooks=[
  {id:'amber',skin:0x6b4533,hair:0x211b18},
  {id:'ash',skin:0xd09a75,hair:0x2b211d},
  {id:'copper',skin:0xcf9570,hair:0x4f3025},
];

export async function loadPedestrianHeads(T){
  const root=new URL('assets/pedestrians/',document.baseURI);
  const url=name=>new URL(name,root).href;
  const loader=new T.TextureLoader();
  const looks=pedestrianHeadLooks.map(look=>look.id);
  const textureFiles=looks.flatMap(id=>[`skin-${id}.webp`,`hair-${id}.webp`]);
  const [gltf,metadata,...textures]=await Promise.allSettled([
    new GLTFLoader().loadAsync(url('pedestrian-heads.glb?v=3')),
    fetch(url('subjects.json')).then(response=>{
      if(!response.ok)throw Error('Pedestrian appearance data unavailable');
      return response.json();
    }),
    ...textureFiles.map(file=>loader.loadAsync(url(file))),
  ]);
  const imported=gltf.status==='fulfilled'?gltf.value.scene:null;
  const registered=metadata.status==='fulfilled'&&Array.isArray(metadata.value)?metadata.value:[];
  const lookup=(type,suffix='')=>looks.map(id=>imported?.getObjectByName(`${type}-${id}${suffix}`));
  const skinMeshes=lookup('head'),midSkinMeshes=lookup('head','-mid');
  const hairMeshes=lookup('hair'),midHairMeshes=lookup('hair','-mid');
  const farSkinMeshes=lookup('head','-far'),farHairMeshes=lookup('hair','-far');
  const skins=[...skinMeshes,...midSkinMeshes];
  const meshes=[...skins,...hairMeshes,...midHairMeshes,...farSkinMeshes,...farHairMeshes];
  const descriptors=looks.map(id=>registered.find(item=>item?.id===id));
  const isEye=eye=>Array.isArray(eye)&&eye.length===3&&eye.every(Number.isFinite);
  const texturedMesh=mesh=>mesh?.isMesh&&['position','normal','uv'].every(name=>mesh.geometry.hasAttribute(name));
  const valid=descriptors.every(subject=>subject?.eyes?.length===2&&Array.isArray(subject.eyes)&&subject.eyes.every(isEye))&&
    meshes.every(texturedMesh)&&skins.every(mesh=>mesh.geometry.morphAttributes.position?.length===1)&&
    textures.every(result=>result.status==='fulfilled');

  const importedMaterials=new Set(),unneeded=new Set();
  imported?.traverse(mesh=>{
    if(!mesh.isMesh)return;
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])importedMaterials.add(material);
    if(!valid||!meshes.includes(mesh))unneeded.add(mesh.geometry);
  });
  for(const material of importedMaterials)material.dispose();
  for(const geometry of unneeded)geometry.dispose();
  if(!valid){
    for(const result of textures)if(result.status==='fulfilled')result.value.dispose();
    return [];
  }
  return looks.map((id,index)=>{
    const skin=textures[index*2].value,hair=textures[index*2+1].value;
    for(const map of [skin,hair]){
      map.colorSpace=T.SRGBColorSpace;
      map.flipY=false;
      map.anisotropy=4;
    }
    return {head:skinMeshes[index].geometry,hair:hairMeshes[index].geometry,
      midHead:midSkinMeshes[index].geometry,midHair:midHairMeshes[index].geometry,
      farHead:farSkinMeshes[index].geometry,farHair:farHairMeshes[index].geometry,
      skinMap:skin,hairMap:hair,eyes:descriptors[index].eyes};
  });
}
