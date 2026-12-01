import {test,expect} from '@playwright/test';
import * as T from 'three';
import {advanceGait,ankleHeight,pedestrianBlink,pedestrianBob,pedestrianGlance,sampleGait} from '../src/pedestrian-motion.js';
import {pedestrianSpecies} from '../src/pedestrian-models.js';
import {makeMobility} from '../src/mobility.js';
import {airStationAisle,onAirStationAisle} from '../src/deep-infrastructure.js';
import {mapGarmentUVs} from '../src/pedestrian-fabric.js';

test('the walk cycle supports the body, lifts the swing foot and respects segment lengths',()=>{
  let maxClearance=0,minAnkle=Infinity;
  const lengthErrors=[];
  for(let i=0;i<240;i++){
    const phase=i/240*2*Math.PI,hip=.869+pedestrianBob(phase,0,true);
    const pair=[-1,1].map(side=>sampleGait(phase,side,hip,true));
    expect(Math.min(...pair.map(gait=>gait.ankleY))).toBeCloseTo(ankleHeight,5);
    for(const gait of pair){
      minAnkle=Math.min(minAnkle,gait.ankleY);
      maxClearance=Math.max(maxClearance,gait.ankleY-ankleHeight);
      lengthErrors.push(Math.abs(Math.hypot(gait.kneeY-hip,gait.kneeZ)-.43));
      lengthErrors.push(Math.abs(Math.hypot(gait.ankleY-gait.kneeY,gait.ankleZ-gait.kneeZ)-.43));
    }
  }
  expect(Math.max(...lengthErrors)).toBeLessThan(.00001);
  expect(minAnkle).toBeCloseTo(ankleHeight,7);
  expect(maxClearance).toBeGreaterThan(.14);
  const idle=sampleGait(9,1,.871,false);
  expect(idle.ankleZ).toBe(0);
  expect(idle.ankleY).toBeCloseTo(ankleHeight,7);
  expect(idle.shoulderPitch).toBe(0);
  for(const scale of [.78,1,1.10]){
    const before=sampleGait(.70,-1,.869,1);
    const after=sampleGait(advanceGait(.70,.125,scale),-1,.869,1);
    expect(.125+(after.ankleZ-before.ankleZ)*scale).toBeCloseTo(0,7);
  }
});

test('pedestrian eyelids close quickly and reopen',()=>{
  expect(pedestrianBlink(0,0)).toBeCloseTo(.10);
  expect(pedestrianBlink(.04,0)).toBeGreaterThan(.5);
  expect(pedestrianBlink(.09,0)).toBe(1);
  expect(pedestrianBlink(.17,0)).toBeLessThan(.7);
  expect(pedestrianBlink(.30,0)).toBeCloseTo(.10);
  expect(pedestrianBlink(.09,1)).toBeCloseTo(.10);
});

test('pedestrians sharing one appearance retain distinct repeatable eye motion',()=>{
  const actors=[{appearance:2,seed:2},{appearance:2,seed:30}];
  const times=Array.from({length:240},(_,step)=>step/60);
  const blinks=actor=>times.map(time=>pedestrianBlink(time,actor.seed));
  const glances=actor=>times.map(time=>pedestrianGlance(time,actor.seed));
  expect(actors[0].appearance).toBe(actors[1].appearance);
  expect(blinks(actors[0])).toEqual(blinks(actors[0]));
  expect(glances(actors[0])).toEqual(glances(actors[0]));
  expect(blinks(actors[0])).not.toEqual(blinks(actors[1]));
  expect(glances(actors[0])).not.toEqual(glances(actors[1]));
});

test('jointed street and underground rigs fit their instance buffers at every quality',()=>{
  const scene=new T.Scene();
  const mobility=makeMobility(scene,T,[{x:-51,z:-28,y:-24,w:24,d:17,title:'Food'}]);
  const species=Array.from({length:28},(_,index)=>pedestrianSpecies(index));
  expect(species.filter(value=>value==='human')).toHaveLength(24);
  expect(new Set(species)).toEqual(new Set(['human','goblin','cüce','tabaxi','ork']));
  let materialsIntact=true,withinCapacity=true,visible=0,time=0;
  try{
    for(const [x,y,z,quality] of [[9.7,0,24,'ultra'],[309,0,105,'high'],[17,-24,-19,'medium'],[17,-24,-19,'low']]){
      for(let frame=1;frame<=90;frame++){
        time+=.08;
        mobility.update(x,z,quality,time,.08,false,y);
      }
      scene.traverse(object=>{
        if(!object.isInstancedMesh)return;
        if(object.count>object.instanceMatrix.count)withinCapacity=false;
        if(object.count&&object.material.vertexColors&&
          (!object.geometry.getAttribute('normal')||!object.geometry.getAttribute('color')))materialsIntact=false;
        visible+=object.count;
      });
    }
    expect(withinCapacity).toBe(true);
    expect(materialsIntact).toBe(true);
    expect(visible).toBeGreaterThan(150);
  }finally{mobility.dispose();}
});

test('moving residents keep foot contact above the raised air station plates',()=>{
  const scene=new T.Scene(),mobility=makeMobility(scene,T);
  const shadows=scene.getObjectByName('Pedestrian contact shadows');
  const matrix=new T.Matrix4(),position=new T.Vector3();
  let samples=0;
  try{
    for(let frame=0;frame<250;frame++){
      mobility.update(17,28,'high',frame*.1,.1,false,-24);
      for(let i=0;i<shadows.count;i++){
        shadows.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix);
        if(!onAirStationAisle(position.x,position.z))continue;
        expect(position.y).toBeGreaterThan(airStationAisle.y);
        expect(position.y).toBeLessThan(airStationAisle.y+.01);
        samples++;
      }
    }
    expect(samples).toBeGreaterThan(20);
  }finally{mobility.dispose();}
});

test('garment UVs keep their metre scale and area on diagonal seams',()=>{
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, .14,0,0, 0,.14,0,
    0,0,0, .14,-.14,0, 0,0,.14,
  ],3));
  try{
    mapGarmentUVs(T,geometry);
    const uv=geometry.getAttribute('uv');
    expect(uv.getX(1)).toBeCloseTo(1);
    expect(uv.getY(2)).toBeCloseTo(1);
    const duv=(a,b)=>new T.Vector2(uv.getX(a)-uv.getX(b),uv.getY(a)-uv.getY(b));
    expect(Math.abs(duv(4,3).cross(duv(5,3)))).toBeCloseTo(1);
  }finally{geometry.dispose();}
});
