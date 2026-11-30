import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {applyScannedGround} from './scanned-surfaces.js';

export function roadWaterFilm(weather){
  if(weather==='heavy')return 1;
  if(weather==='light')return .58;
  return 0;
}

const captureWidths=[0,384,560,768];
const captureIntervals=[Infinity,.072,.049,.030];
const reflectionDistances=[0,430,555,720];

export function reflectionCadence(quality,frameDuration){
  return Math.max(captureIntervals[quality],frameDuration>.045?frameDuration*3.1:0);
}

function makeAsphaltGrain(){
  const size=128,data=new Uint8Array(size*size);
  let seed=214;
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    data[i]=42+(seed>>>24)*.68;
  }
  const texture=new T.DataTexture(data,size,size,T.RedFormat);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;
  texture.anisotropy=4;
  texture.needsUpdate=true;
  return texture;
}

function groundPosition(shader){
  shader.vertexShader='varying vec3 wetWorld;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',
    '#include <worldpos_vertex>\nwetWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader='varying vec3 wetWorld;\n'+shader.fragmentShader;
}

export function createWetRoad(ground,surfaces){
  const reflection={
    wetMap:{value:null},
    wetMatrix:{value:new T.Matrix4()},
    wetFilm:{value:0},
    wetCapture:{value:0},
    wetClock:{value:0},
    wetTexel:{value:new T.Vector2(1,1)},
    asphaltGrain:{value:makeAsphaltGrain()},
  };
  const basic=ground.material;
  const material=basic.clone();
  basic.onBeforeCompile=shader=>{
    groundPosition(shader);
    applyScannedGround(shader,surfaces,false);
  };
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,reflection);
    groundPosition(shader);
    shader.fragmentShader=`
      uniform sampler2D wetMap,asphaltGrain;
      uniform mat4 wetMatrix;
      uniform vec2 wetTexel;
      uniform float wetFilm,wetCapture,wetClock;
      float wetHash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float wetNoise(vec2 p){
        vec2 cell=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(wetHash(cell),wetHash(cell+vec2(1,0)),f.x),
          mix(wetHash(cell+vec2(0,1)),wetHash(cell+1.),f.x),f.y);
      }
    `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float aggregate=texture2D(asphaltGrain,wetWorld.xz*.64).r;
      diffuseColor.rgb*=.84+.31*aggregate;
      float waterCover=0.;
      if(wetFilm>0.){
        vec2 street=abs(mod(wetWorld.xz+50.,100.)-50.);
        float asphalt=1.-smoothstep(6.4,8.6,min(street.x,street.y));
        float drainage=.76*wetNoise(wetWorld.xz*.29)+.24*wetNoise(wetWorld.xz*.82);
        waterCover=wetFilm*mix(.18,1.,smoothstep(.37,.68,drainage))*mix(.65,1.,asphalt);
        roughnessFactor=mix(roughnessFactor,.115,waterCover*.86);
        diffuseColor.rgb*=1.-.23*waterCover;
      }
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(wetCapture>0. && waterCover>.015){
        vec4 projected=wetMatrix*vec4(wetWorld,1.);
        vec2 uv=projected.xy/max(projected.w,.0001);
        vec2 margin=smoothstep(vec2(.005),vec2(.05),min(uv,1.-uv));
        float within=margin.x*margin.y;
        if(within>0. && projected.w>0.){
          vec2 xi=wetWorld.xz;
          uv+=vec2(sin(xi.x*2.6+wetClock*1.7),cos(xi.y*2.1+wetClock*1.4))*.0014*(1.-waterCover);
          vec2 spread=wetTexel*mix(2.7,.9,waterCover);
          vec3 bounce=texture2D(wetMap,uv).rgb*.40;
          bounce+=(texture2D(wetMap,uv+vec2(spread.x,0.)).rgb+
            texture2D(wetMap,uv-vec2(spread.x,0.)).rgb+
            texture2D(wetMap,uv+vec2(0.,spread.y)).rgb+
            texture2D(wetMap,uv-vec2(0.,spread.y)).rgb)*.15;
          float glancing=pow(1.-clamp(normalize(cameraPosition-wetWorld).y,0.,1.),2.);
          float reflectionAmount=within*waterCover*(.12+.52*glancing);
          outgoingLight=mix(outgoingLight, min(bounce,vec3(2.7))*vec3(.79,.88,.96),reflectionAmount);
        }
      }
      #include <opaque_fragment>
    `);
    applyScannedGround(shader,surfaces,true);
  };
  const camera=new T.PerspectiveCamera(),inversePlane=new T.Matrix4();
  const capturePosition=new T.Vector3();
  let reflector,lastCapture=-Infinity,active=false,count=0;
  function update(renderer,scene,viewer,{quality,weather,time,wallTime,frameDuration,inside}){
    const amount=roadWaterFilm(weather);
    ground.material=quality===0?basic:material;
    basic.roughness=T.MathUtils.lerp(.68,.32,amount);
    reflection.wetFilm.value=amount;
    reflection.wetClock.value=time;
    const supported=quality>0&&amount>0&&!inside&&viewer.position.y>.06&&viewer.position.y<9;
    if(!supported){
      active=false;
      reflection.wetCapture.value=0;
      lastCapture=-Infinity;
      return;
    }
    const width=captureWidths[quality],height=T.MathUtils.clamp(Math.round(width/viewer.aspect),96,width);
    if(!reflector){
      reflector=new Reflector(new T.PlaneGeometry(1,1),{textureWidth:width,textureHeight:height,multisample:0});
      reflector.rotation.x=-Math.PI/2;
      reflector.position.y=ground.position.y+.003;
      reflector.updateMatrixWorld(true);
      inversePlane.copy(reflector.matrixWorld).invert();
      const target=reflector.getRenderTarget();
      if(!renderer.extensions.has('EXT_color_buffer_float')&&!renderer.extensions.has('EXT_color_buffer_half_float'))
        target.texture.type=T.UnsignedByteType;
      reflection.wetMap.value=target.texture;
    }
    const target=reflector.getRenderTarget();
    if(target.width!==width||target.height!==height){
      target.setSize(width,height);
      lastCapture=-Infinity;
    }
    reflection.wetTexel.value.set(1/width,1/height);
    const shift=capturePosition.distanceToSquared(viewer.position);
    const rapidMotion=frameDuration<=.045&&shift>=9;
    if(wallTime-lastCapture<reflectionCadence(quality,frameDuration)&&!rapidMotion&&shift<4900)return;
    camera.copy(viewer,false);
    camera.far=reflectionDistances[quality];
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    // The source ground samples this target. Hide it during the mirrored draw.
    const visible=ground.visible;
    ground.visible=false;
    try{
      reflector.onBeforeRender(renderer,scene,camera);
    }finally{
      ground.visible=visible;
    }
    reflection.wetMatrix.value.copy(reflector.material.uniforms.textureMatrix.value).multiply(inversePlane);
    reflection.wetCapture.value=1;
    capturePosition.copy(viewer.position);
    lastCapture=wallTime;
    active=true;
    count++;
  }
  return {update,state:()=>({active,captures:count})};
}
