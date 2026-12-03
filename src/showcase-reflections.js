import {Reflector} from 'three/addons/objects/Reflector.js';

const widths=[0,272,416,512];
const intervals=[Infinity,.126,.096,.079];

export function showcaseReflectionSize(budget,aspect,textureLimit){
  const edge=Math.min(budget,textureLimit);
  return aspect>=1
    ? {width:edge,height:Math.max(1,Math.round(edge/aspect))}
    : {width:Math.max(1,Math.round(edge*aspect)),height:edge};
}

export function createShowcaseReflections(T,scene,material,uniforms,planes){
  const camera=new T.PerspectiveCamera(),frustum=new T.Frustum(),projection=new T.Matrix4();
  const inversePlane=new T.Matrix4(),captured=new T.Vector3(),direction=new T.Vector3(),lastDirection=new T.Vector3();
  const candidates=planes.map(plane=>{
    const {x,z,nx,nz,width,height}=plane,half=width/2;
    return {...plane,centre:new T.Vector3(x,(.71+height)/2,z),bounds:new T.Box3(
      new T.Vector3(x-Math.abs(nz)*half-.02,.71,z-Math.abs(nx)*half-.02),
      new T.Vector3(x+Math.abs(nz)*half+.02,height,z+Math.abs(nx)*half+.02))};
  });
  const region=new T.Box3();
  for(const candidate of candidates)region.union(candidate.bounds);
  region.expandByVector(new T.Vector3(21,0,21));
  let reflector=null,chosen=null,lastCapture=-Infinity,count=0;

  function clear(){
    uniforms.showcaseMirrorInfo.value.w=0;
    chosen=null;
  }

  function update(renderer,viewer,quality,wallTime,frameDuration){
    const {x,y,z}=viewer.position;
    if(!widths[quality]||frameDuration>.067||y<.9||y>4.6||
      x<region.min.x||x>region.max.x||z<region.min.z||z>region.max.z){clear();return;}
    viewer.updateMatrixWorld(true);
    viewer.getWorldDirection(direction);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(viewer.projectionMatrix,viewer.matrixWorldInverse));
    let next=null,score=Infinity;
    for(const plane of candidates){
      const front=(x-plane.x)*plane.nx+(z-plane.z)*plane.nz;
      if(front<.16||front>19||!frustum.intersectsBox(plane.bounds))continue;
      const distance=viewer.position.distanceToSquared(plane.centre);
      const rank=distance*(plane===chosen?.85:1);
      if(rank<score){next=plane;score=rank;}
    }
    if(!next){clear();return;}
    const {width,height}=showcaseReflectionSize(widths[quality],viewer.aspect,renderer.capabilities.maxTextureSize);
    if(!reflector){
      reflector=new Reflector(new T.PlaneGeometry(1,1),{textureWidth:width,textureHeight:height,multisample:0,clipBias:.002});
      const target=reflector.getRenderTarget();
      if(!renderer.extensions.has('EXT_color_buffer_float')&&!renderer.extensions.has('EXT_color_buffer_half_float'))
        target.texture.type=T.UnsignedByteType;
      target.depthTexture=new T.DepthTexture(width,height,T.UnsignedIntType);
      uniforms.showcaseMirrorMap.value=target.texture;
      uniforms.showcaseMirrorDepth.value=target.depthTexture;
    }
    const target=reflector.getRenderTarget();
    if(target.width!==width||target.height!==height){target.setSize(width,height);chosen=null;}
    const elapsed=wallTime-lastCapture;
    const motion=captured.distanceToSquared(viewer.position)>.009||direction.dot(lastDirection)<.9995;
    if(next===chosen&&(elapsed<Math.max(intervals[quality],frameDuration*3.8)||!motion&&elapsed<.49))return;

    reflector.position.copy(next.centre);
    reflector.rotation.y=Math.atan2(next.nx,next.nz);
    reflector.updateMatrixWorld(true);
    camera.copy(viewer,false);
    camera.far=quality===1?71:118;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    const visible=material.visible;
    material.visible=false;
    try{
      reflector.onBeforeRender(renderer,scene,camera);
    }finally{
      material.visible=visible;
    }
    inversePlane.copy(reflector.matrixWorld).invert();
    uniforms.showcaseMirrorMatrix.value.copy(reflector.material.uniforms.textureMatrix.value).multiply(inversePlane);
    const reflectionCamera=reflector.getReflectionCamera(camera);
    uniforms.showcaseMirrorUnproject.value.multiplyMatrices(reflectionCamera.projectionMatrix,reflectionCamera.matrixWorldInverse).invert();
    uniforms.showcaseMirrorEye.value.copy(viewer.position);
    uniforms.showcaseMirrorInfo.value.set(next.nx,next.nz,next.nx*next.x+next.nz*next.z,1);
    uniforms.showcaseMirrorTexel.value.set(1/width,1/height);
    captured.copy(viewer.position);
    lastDirection.copy(direction);
    chosen=next;
    lastCapture=wallTime;
    count++;
  }

  return {update,state:()=>({active:chosen!==null,captures:count}),dispose(){
    clear();
    reflector?.geometry.dispose();
    reflector?.dispose();
  }};
}
