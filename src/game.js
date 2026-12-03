import {elapsedSeconds} from './timing.js';
import {touchesCar} from './collision.js';
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {makeArchitecture} from './architecture.js';
import {makeMobility} from './mobility.js';
import {makeStreets} from './streets.js';
import {deepCeiling} from './deep-infrastructure.js';
import {passageAt} from './ward-passages.js';
import {loadScannedSurfaces} from './scanned-surfaces.js';
import {loadScannedProps} from './scanned-props.js';
import {loadPedestrianHeads} from './pedestrian-heads.js';
import {loadPedestrianFabric} from './pedestrian-fabric.js';
import {loadOpticsAlloy} from './optics-frontage.js';
import {environment,ambience} from './environment.js';

const easeLift=u=>u*u*(3-2*u);
const standingEye=1.71;

export function postProcessSampleCount(supported){
  return supported?.includes(4)?4:supported?.includes(2)?2:0;
}

function createComposer(renderer,scene,camera){
  const gl=renderer.getContext();
  const supported=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,samples:postProcessSampleCount(supported),resolveDepthBuffer:false,
  });
  const composer=new EffectComposer(renderer,target);
  composer.addPass(new RenderPass(scene,camera));
  composer.addPass(new UnrealBloomPass(new T.Vector2(1,1),.19,.32,1.12));
  composer.addPass(new OutputPass());
  return composer;
}

export async function createGame(host,settings,onHud){
  const [surfaces,props,heads,fabric,opticsAlloy]=await Promise.all([
    loadScannedSurfaces(T),loadScannedProps(),loadPedestrianHeads(T),loadPedestrianFabric(T),loadOpticsAlloy(T),
  ]);
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  host.replaceChildren(renderer.domElement);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(74,1,.12,12000);
  camera.rotation.order='YXZ';
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const env=environment(scene,renderer,hdr),arch=makeArchitecture(scene,T,opticsAlloy);
  const streets=makeStreets(scene,T,arch.crownTower,surfaces,props);
  const mob=makeMobility(scene,T,streets.undergroundVenues,streets.projectActorShadows,{heads,fabric});
  const roadReflections=streets.roadReflections;
  const composer=hdr?createComposer(renderer,scene,camera):null;
  const sound=ambience(),keys=new Set(),p=new T.Vector3(),end=new T.Vector3(),start=new T.Vector3();
  let yaw=-2.34,pitch=.15,vy=0,speed=0,driving=false,ride=null,active=false,t=0,last=0,dtAvg=.017,hudClock=0,quality=-1,scale=1,resizeDue=true,frames=0,interior='',grounded=true;
  const qualities=['low','medium','high','ultra'];
  function travel(stop){if(ride)ride.moveCabin(end.y);p.set(stop.x,stop.y,stop.z);vy=speed=0;ride=null;driving=false;yaw=Math.atan2(stop.x-(stop.lookX??50),stop.z-(stop.lookZ??50));pitch=stop.y<0?0:.13;grounded=true}
  travel({...streets.spawn,x:9.7,z:24});pitch=.38;
  function resize(){const q=settings.quality;scale=Math.min(devicePixelRatio,[.8,1,1.25,1.5][q]);renderer.setPixelRatio(scale);renderer.setSize(innerWidth,innerHeight,false);composer?.setPixelRatio(scale);composer?.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();quality=q;resizeDue=false}
  addEventListener('resize',()=>resizeDue=true);
  function blocked(x,z,r,y){return streets.blocked(x,z,r,y)||(y>=0&&arch.blocked(x,z,r,y))||mob.blocked(x,z,r,y)}
  function carNear(){return p.y<2&&p.y>=-.2&&p.distanceTo(mob.car.position)<4.8}
  function interact(){
    if(ride)return;
    if(driving){for(const off of [Math.PI/2,-Math.PI/2,Math.PI]){const a=mob.car.rotation.y+off,x=p.x+3.3*Math.sin(a),z=p.z+3.3*Math.cos(a);if(!blocked(x,z,.38,0)){p.set(x,0,z);driving=false;speed=0;pitch=0;yaw=mob.car.rotation.y+Math.PI;break}}return}
    const hint=streets.prompt(p.x,p.z,p.y);
    if(hint){
      const dest=streets.interact(p.x,p.z,p.y);
      if(dest){
        start.set(p.x,dest.from,p.z);end.set(dest.x,dest.y,dest.z);p.y=dest.from;
        const callDistance=Math.abs(dest.cabinY-dest.from);
        ride={elapsed:0,duration:Math.max(1.3,Math.abs(end.y-start.y)/dest.speed),
          callTime:callDistance?Math.max(1.3,callDistance/dest.speed):0,
          cabinY:dest.cabinY,moveCabin:dest.moveCabin};
        vy=0;
        if(dest.express){yaw=Math.PI;pitch=-.14}
      }
    }
    else if(carNear()){driving=true;speed=0;p.copy(mob.car.position);pitch=0}
  }
  function key(code,down){if(!down){keys.delete(code);return}if(!active||keys.has(code))return;keys.add(code);if(code==='KeyE')interact();if(code==='Space'&&grounded&&!ride&&!driving){vy=6.1;grounded=false}}
  function input(dt){
    const f=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
    const s=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
    const turn=Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight'));
    if(ride){
      ride.elapsed+=dt;
      if(ride.elapsed<ride.callTime){
        const u=easeLift(ride.elapsed/ride.callTime);
        ride.moveCabin(T.MathUtils.lerp(ride.cabinY,start.y,u));
      }else{
        const u=Math.min(1,(ride.elapsed-ride.callTime)/ride.duration);
        p.lerpVectors(start,end,easeLift(u));
        ride.moveCabin(p.y);
        if(u===1)ride=null;
      }
      return;
    }
    if(driving){const car=mob.car;speed=T.MathUtils.damp(speed,keys.has('Space')?0:f>0?38:f<0?-11:0,keys.has('Space')?5:f?.72:1.1,dt);
      const a=car.rotation.y+(s-turn)*Math.sign(speed)*Math.min(1,Math.abs(speed)/3)*-dt*1.4;
      const x=p.x+Math.sin(a)*speed*dt,z=p.z+Math.cos(a)*speed*dt;
      const bump=[-1.55,0,1.55].some(d=>{
        const testX=x+d*Math.sin(a),testZ=z+d*Math.cos(a);
        return blocked(testX,testZ,1.05,0)||mob.crossingBlocked(testX,testZ,1.05,t);
      });
      if(bump)speed=0;else{p.set(x,0,z);car.position.copy(p);car.rotation.y=a}return}
    yaw+=turn*dt*1.65;
    const pace=(keys.has('ShiftLeft')||keys.has('ShiftRight')?9:keys.has('ControlLeft')?2:4.8)*dt/Math.max(1,Math.hypot(f,s));
    const dx=(-Math.sin(yaw)*f+Math.cos(yaw)*s)*pace,dz=(-Math.cos(yaw)*f-Math.sin(yaw)*s)*pace;
    function clear(x,z){if(blocked(x,z,.38,p.y))return false;return p.y>2||p.y<0||!touchesCar(x,z,.38,mob.car)}
    if(clear(p.x+dx,p.z))p.x+=dx;if(clear(p.x,p.z+dz))p.z+=dz;
    vy-=15*dt;p.y+=vy*dt;const floor=streets.floor(p.x,p.z,p.y);if(p.y<=floor){p.y=floor;vy=0;grounded=true}else grounded=false;
  }
  function aim(){
    if(driving){const a=mob.car.rotation.y;camera.position.set(p.x-Math.sin(a)*6,p.y+3.1,p.z-Math.cos(a)*6);camera.lookAt(p.x+Math.sin(a)*6,p.y+1.0,p.z+Math.cos(a)*6)}
    else{camera.position.copy(p);camera.position.y+=(keys.has('ControlLeft')?1.04:standingEye)+(grounded&&(keys.has('KeyW')||keys.has('KeyS'))?.035*Math.sin(t*10):0);camera.rotation.set(pitch,yaw,0,'YXZ')}
  }
  function district(){if(p.y< -5)return 'Deepcities';if(p.y>=arch.crownTower.h+2)return 'Crown Observatory';if(p.y>=46)return 'Crown District';if(p.y>=13)return 'Middle Levels';
    const passage=p.y<3&&passageAt(p.x,p.z);
    if(passage)return passage.name;
    const nearest=streets.stops.filter(s=>!s.waypoint&&Math.abs(s.y-p.y)<6).sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z))[0];
    return nearest?.name||'Mercek Mahallesi'}
  function frame(now){
    const elapsed=elapsedSeconds(now,last||now-16),real=Math.min(.22,elapsed);last=Math.max(last,now);
    if(!active)return;
    if(resizeDue||settings.quality!==quality)resize();dtAvg=dtAvg*.95+elapsed*.05;t+=real;frames++;
    const q=qualities[quality];
    const ceilingOccludesSurface=p.y+standingEye+.04<deepCeiling.y-deepCeiling.h/2;
    arch.update(p.x,p.z,q,t,ceilingOccludesSurface);
    streets.update(p.x,p.z,q,t,p.y,settings.weather);
    mob.update(p.x,p.z,q,t,real,driving,p.y);
    const steps=Math.ceil(real/.018);for(let i=0;i<steps;i++)input(real/steps);aim();
    interior=streets.inside?.(p.x,p.z,p.y)||'';
    streets.wetness?.(settings.weather);env(camera.position,settings.weather,quality,real,Boolean(interior));sound.update(settings.volume,p,settings.weather,speed,t,true,interior,camera.rotation.y,settings.volume>0&&!interior?mob.audibleVehicles(p,q):null);
    roadReflections.update(renderer,scene,camera,{quality,weather:settings.weather,time:t,wallTime:now/1000,frameDuration:dtAvg,inside:interior});
    arch.showcaseReflections.update(renderer,camera,quality,now/1000,dtAvg,streets.opticsCanopyMaterial);
    if(quality>=2&&composer)composer.render();else renderer.render(scene,camera);
    if(now>hudClock){hudClock=now+150;
      onHud({name:interior||district(),mode:driving?'DRIVE  /  '+Math.round(Math.abs(speed)*3.6)+' KM/H':ride?(ride.elapsed<ride.callTime?'LIFT APPROACHING':'LIFT IN TRANSIT'):'ON FOOT   /   '+Math.round(p.y)+' M',hint:ride?'':driving?'E · Exit vehicle':streets.prompt(p.x,p.z,p.y)?'E · '+streets.prompt(p.x,p.z,p.y):carNear()?'E · Drive vehicle':'',fps:Math.round(1/dtAvg)})}
  }
  renderer.setAnimationLoop(frame);
  return {
    stops:streets.stops,travel,key,
    activate(){active=true;last=performance.now();sound.start();},
    pause(){
      active=false;
      keys.clear();
      streets.pause();
      sound.update(0,p,settings.weather,0,t,false);
    },
    look(dx,dy){
      if(!active||driving)return;
      yaw-=dx*.002*settings.sensitivity;
      pitch=T.MathUtils.clamp(pitch-dy*.002*settings.sensitivity,-1.46,1.46);
    },
    state(){
      return {x:p.x,y:p.y,z:p.z,driving,speed,interior,frames,time:t,buildings:arch.count,architectureVisible:arch.visible(),
        calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,fps:Math.round(1/dtAvg),
        camera:{x:camera.position.x,y:camera.position.y,z:camera.position.z,
          yaw:camera.rotation.y,pitch:camera.rotation.x,fov:camera.fov},
        scannedSurfaces:Object.values(surfaces).filter(Boolean).length,
        scannedProps:Object.values(props).filter(Boolean).length,opticsAlloy:Boolean(opticsAlloy),pedestrianDetail:mob.pedestrianDetail(),
        liftHeight:streets.liftHeight(p.x,p.z),roadReflections:roadReflections.state(),showcaseReflections:arch.showcaseReflections.state(),
        crosswalks:mob.crosswalkState(),deepResidents:mob.deepState(),passagePedestrians:mob.passageCount(),archive:streets.archiveState()};
    },
  };
}
