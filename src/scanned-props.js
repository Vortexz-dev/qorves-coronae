import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const files={cabinet:'utility_box_02',camera:'security_camera_01'};

export async function loadScannedProps(){
  const loader=new GLTFLoader();
  const entries=await Promise.all(Object.entries(files).map(async([kind,file])=>{
    try{
      const url=new URL(`./assets/props/${file}.glb`,document.baseURI);
      const {scene}=await loader.loadAsync(url.href);
      return [kind,scene];
    }catch{
      return [kind,null];
    }
  }));
  return Object.fromEntries(entries);
}
