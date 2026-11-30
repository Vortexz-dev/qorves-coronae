import {vehicleVoices} from './vehicle-audio.js';
import {platformSpeaker} from './platform-speaker.js';
import {createStreetVapour} from './vapour.js';
import {createSmogCanopy} from './smog-canopy.js';
import {createAirStationAudio} from './air-station-audio.js';
import {airStation} from './deep-infrastructure.js';
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

export function environment(scene,renderer,hdr){
  const vapour=createStreetVapour(scene);
  const smogCanopy=createSmogCanopy(scene);
  if(hdr){
    const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.05);
    scene.environment=env.texture;scene.environmentIntensity=.32;room.dispose();pmrem.dispose();
  }
  const hemi=new T.HemisphereLight(0xc1cffa,0x806b60,1.18);
  const moon=new T.DirectionalLight(0xcbd9ff,1.12);
  moon.position.set(-65,135,-55);moon.shadow.mapSize.set(1024,1024);
  Object.assign(moon.shadow.camera,{left:-55,right:55,top:55,bottom:-55,far:300});
  moon.shadow.normalBias=.16;moon.shadow.bias=-.0002;moon.shadow.radius=2.2;scene.add(hemi,moon,moon.target);
  const sky=new T.Mesh(new T.SphereGeometry(9000,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{haze:{value:new T.Color(0x526574)}},vertexShader:'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 p;uniform vec3 haze;void main(){vec3 dir=normalize(p);float h=smoothstep(-.07,.59,dir.y);gl_FragColor=vec4(mix(haze,vec3(.008,.015,.04),h),1.);
#include <colorspace_fragment>
}`}));
  scene.add(sky);scene.fog=new T.FogExp2(0x526574,.0014);
  const max=2600,coords=new Float32Array(max*6);
  for(let i=0;i<max;i++){const j=i*6;coords[j]=Math.random()*56-28;coords[j+1]=Math.random()*34;coords[j+2]=Math.random()*56-28;coords[j+3]=coords[j]-.07;coords[j+4]=coords[j+1]+.7;coords[j+5]=coords[j+2]}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(coords,3));
  const rain=new T.LineSegments(g,new T.LineBasicMaterial({color:0x9ebfcb,transparent:true,opacity:.34,depthWrite:false}));rain.frustumCulled=false;scene.add(rain);
  const fogColors={clear:0x4c626e,light:0x526574,heavy:0x3e5363,smog:0x716057};
  const underground=new T.Color(0x1a262b),target=new T.Color();
  return function update(p,weather,quality,dt,inside=false){const deep=p.y< -3;vapour(p,weather,quality,dt,renderer.domElement.height);
    smogCanopy(p.y,weather,dt);
    target.setHex(fogColors[weather]??fogColors.light);if(deep)target.copy(underground);
    const nearFog=({clear:.00073,light:.00115,heavy:.0021,smog:.0041}[weather])??.00115;
    const aboveSmog=T.MathUtils.smoothstep(p.y,450,2900);
    scene.fog.color.copy(target);
    scene.fog.density=deep?.022:nearFog*T.MathUtils.lerp(1,.23,aboveSmog);
    sky.position.copy(p);sky.material.uniforms.haze.value.copy(target);sky.visible=!deep;scene.background=target;
    const station=deep?
      (1-T.MathUtils.smoothstep(Math.abs(p.x-airStation.x),airStation.w/2-3,airStation.w/2+3))*
      (1-T.MathUtils.smoothstep(Math.abs(p.z-airStation.z),airStation.d/2-3,airStation.d/2+5)):0;
    hemi.intensity=deep?T.MathUtils.lerp(1.19,.77,station):weather==='heavy'?1.08:1.18;
    moon.intensity=deep?T.MathUtils.lerp(.92,.13,station):weather==='heavy'?.61:weather==='smog'?.74:1.12;
    scene.environmentIntensity=T.MathUtils.lerp(.32,.19,station);
    moon.color.setHex(deep?0xffc4ae:0xcbd9ff);
    moon.position.set(p.x-65,p.y+135,p.z-55);moon.target.position.copy(p);
    const qualityShadow=quality>=2;moon.castShadow=qualityShadow;renderer.shadowMap.enabled=qualityShadow;
    rain.visible=!deep&&p.y<900&&!inside&&(weather==='light'||weather==='heavy');
    if(rain.visible){const n=Math.floor((weather==='heavy'?600:140)*(1+quality*.65));g.setDrawRange(0,n*2);
      rain.position.set(p.x,p.y-2,p.z);for(let i=0;i<n*6;i+=6){coords[i+1]=(coords[i+1]-dt*19+34)%34;coords[i+4]=coords[i+1]+.7}g.attributes.position.needsUpdate=true}
  }
}
export function ambience(){
  let ctx,master,wind,engine,harmonic,panner,osc,speaker,vehicles,airStationAudio;
  function start(){
    if(ctx){ctx.resume().catch(()=>{});return}ctx=new AudioContext();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);speaker=platformSpeaker(ctx,master);vehicles=vehicleVoices(ctx,master);
    airStationAudio=createAirStationAudio(ctx,master);
    const noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),data=noise.getChannelData(0);let last=0;
    for(let i=0;i<data.length;i++){last=last*.94+Math.random()*.12-.06;data[i]=last}
    const source=ctx.createBufferSource();source.buffer=noise;source.loop=true;wind=ctx.createBiquadFilter();wind.type='lowpass';source.connect(wind).connect(master);source.start();
    engine=ctx.createGain();engine.gain.value=.025;panner=ctx.createStereoPanner();osc=ctx.createOscillator();osc.type='triangle';osc.connect(engine).connect(panner).connect(master);osc.start();
    harmonic=ctx.createOscillator();const hg=ctx.createGain();hg.gain.value=.009;harmonic.frequency.value=71;harmonic.connect(hg).connect(master);harmonic.start()
  }
  return {start,update(vol,p,weather,speed,t,active,inside,yaw=0,sources=null){if(!ctx)return;vehicles(active&&!inside&&vol>0?sources:null,p,yaw);speaker(p,yaw,t,active&&vol>0);master.gain.setTargetAtTime(active?vol:0,ctx.currentTime,.12);
    airStationAudio(p,yaw,active&&vol>0,t);
    wind.frequency.value=p.y<0||inside?450:weather==='heavy'?4900:weather==='light'?2850:1200;
    osc.frequency.value=38+Math.abs(speed)*1.6+5*Math.sin(t*.33);panner.pan.value=speed?0:Math.sin(t*.17)*.85;
    engine.gain.value=speed?.05:.012+.008*Math.cos(t*.33);harmonic.frequency.value=p.y<0?49:71}}
}
