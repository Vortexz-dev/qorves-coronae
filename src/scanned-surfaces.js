const surfaceWidths={asphalt:2.3,paving:2,concrete:2,steel:2.5};

export async function loadScannedSurfaces(T){
  const loader=new T.TextureLoader();
  const layers=['color','normal','arm'];
  const entries=await Promise.all(Object.entries(surfaceWidths).map(async([name,width])=>{
    const loaded=await Promise.allSettled(layers.map(async layer=>{
      const url=new URL(`./assets/surfaces/${name}-${layer}.webp`,document.baseURI);
      const texture=await loader.loadAsync(url.href);
      texture.name=`${name}-${layer}`;
      texture.colorSpace=layer==='color'?T.SRGBColorSpace:T.NoColorSpace;
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.anisotropy=4;
      return texture;
    }));
    if(loaded.some(result=>result.status==='rejected')){
      for(const result of loaded)if(result.status==='fulfilled')result.value.dispose();
      return [name,null];
    }
    const [color,normal,arm]=loaded.map(result=>result.value);
    return [name,{color,normal,arm,width}];
  }));
  return Object.fromEntries(entries);
}

export function mappedSurface(T,maps,width,height,{normalStrength=.46,metal=false}={}){
  if(!maps)return {};
  const scaled=source=>{
    const texture=source.clone();
    texture.repeat.set(width/maps.width,height/maps.width);
    return texture;
  };
  const arm=scaled(maps.arm);
  return {map:scaled(maps.color),normalMap:scaled(maps.normal),
    normalScale:new T.Vector2(normalStrength,normalStrength),roughnessMap:arm,aoMap:arm,
    ...(metal?{metalnessMap:arm}:{})};
}

export function applyScannedGround(shader,surfaces,fullDetail){
  const {asphalt,paving}=surfaces??{};
  if(!asphalt||!paving)return;
  Object.assign(shader.uniforms,{
    scannedAsphalt:{value:asphalt.color},scannedPaving:{value:paving.color},
    scannedAsphaltNormal:{value:asphalt.normal},scannedPavingNormal:{value:paving.normal},
    scannedAsphaltArm:{value:asphalt.arm},scannedPavingArm:{value:paving.arm},
    scannedTileWidth:{value:[asphalt.width,paving.width]},
  });
  shader.fragmentShader=`
    uniform sampler2D scannedAsphalt,scannedPaving;
    uniform sampler2D scannedAsphaltNormal,scannedPavingNormal;
    uniform sampler2D scannedAsphaltArm,scannedPavingArm;
    uniform vec2 scannedTileWidth;
  `+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec2 gradeOffset=abs(mod(wetWorld.xz+50.0,100.0)-50.0);
    bool roadGrade=min(gradeOffset.x,gradeOffset.y)<8.42;
    vec2 gradeUV=wetWorld.xz*vec2(1.,-1.)/(roadGrade?scannedTileWidth.x:scannedTileWidth.y);
    vec2 gradeDx=dFdx(gradeUV),gradeDy=dFdy(gradeUV);
    vec3 photoscan=roadGrade?textureGrad(scannedAsphalt,gradeUV,gradeDx,gradeDy).rgb
      :textureGrad(scannedPaving,gradeUV,gradeDx,gradeDy).rgb;
    float scannedValue=dot(photoscan,vec3(.2126,.7152,.0722));
    diffuseColor.rgb*=clamp(.57+scannedValue*(roadGrade?3.65:2.25),.6,1.63);
  `);
  if(!fullDetail)return;
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec3 scannedArm=roadGrade?textureGrad(scannedAsphaltArm,gradeUV,gradeDx,gradeDy).rgb
      :textureGrad(scannedPavingArm,gradeUV,gradeDx,gradeDy).rgb;
    roughnessFactor=mix(roughnessFactor,scannedArm.g,.69);
    diffuseColor.rgb*=.76+.24*scannedArm.r;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 photoscanNormal=(roadGrade?textureGrad(scannedAsphaltNormal,gradeUV,gradeDx,gradeDy).rgb
      :textureGrad(scannedPavingNormal,gradeUV,gradeDx,gradeDy).rgb)*2.-1.;
    vec3 detailWorld=normalize(vec3(photoscanNormal.x*.69,max(photoscanNormal.z,.16),-photoscanNormal.y*.69));
    normal=normalize(mix(normal,mat3(viewMatrix)*detailWorld,.84));
  `);
}
