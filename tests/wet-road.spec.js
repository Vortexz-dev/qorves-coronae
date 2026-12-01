import {test,expect} from '@playwright/test';
import * as T from 'three';
import {roadWaterFilm,reflectionCadence} from '../src/wet-road.js';
import {createStreetLights} from '../src/street-lights.js';

test('road water film responds to rain intensity',()=>{
  expect(roadWaterFilm('clear')).toBe(0);
  expect(roadWaterFilm('smog')).toBe(0);
  expect(roadWaterFilm('light')).toBeGreaterThan(0);
  expect(roadWaterFilm('heavy')).toBeGreaterThan(roadWaterFilm('light'));
});

test('mirror capture backs off if rendering slows down',()=>{
  const normal=reflectionCadence(1,.016);
  expect(normal).toBeLessThan(.1);
  expect(reflectionCadence(3,.016)).toBeLessThan(normal);
  expect(reflectionCadence(1,.4)).toBeGreaterThan(1.2);
  expect(reflectionCadence(0,.016)).toBe(Infinity);
});

test('local lights keep their fixture positions as the player moves',()=>{
  const fixtures=[
    {x:3,y:4,z:4,color:'#80fff0',intensity:39},
    {x:13,y:3,z:9,color:'#ffc878',intensity:37},
    {x:24,y:4,z:17,color:'#ff86b9',intensity:30},
  ];
  const scene=new T.Scene(),{update}=createStreetLights(scene,T,fixtures);
  update({x:0,y:1.7,z:0});
  const [first,second]=scene.children;
  expect(first.position.toArray()).toEqual([3,4,4]);
  expect(second.position.toArray()).toEqual([13,3,9]);
  update({x:2,y:1.7,z:1});
  expect(first.position.toArray()).toEqual([3,4,4]);
  expect(first.intensity).toBe(39);
  update({x:2,y:3028,z:1});
  expect(scene.children.map(light=>light.intensity)).toEqual([0,0]);
});

test('practical lights follow fixture aim and cast one station shadow at High and Ultra',()=>{
  const scene=new T.Scene();
  const practicals=[
    {x:2,y:3.3,z:1,targetX:3,targetZ:1,floor:0,color:0x81d0dd,intensity:46,angle:1},
    {x:2,y:-19.5,z:1,targetX:2,targetZ:1,floor:-24,color:0xcce9f0,intensity:118,angle:1,shadow:true},
    {x:2,y:-19.5,z:11,targetX:2,targetZ:11,floor:-24,color:0xcce9f0,intensity:118,angle:1,shadow:true},
  ];
  const {update}=createStreetLights(scene,T,[],practicals);
  const lights=scene.children.filter(light=>light.isSpotLight);
  const station={x:2,y:-22.4,z:1};
  update(station);
  expect(lights[0].intensity).toBe(118);
  expect(lights[0].position.toArray()).toEqual([2,-19.5,1]);
  expect(lights[0].target.position.toArray()).toEqual([2,-24,1]);
  const casters=()=>lights.filter(light=>light.castShadow);
  expect(casters()).toEqual([]);
  update(station,'low');
  expect(casters()).toEqual([]);
  update(station,'high');
  expect(casters()).toEqual([lights[0]]);
  expect(lights[0].shadow.needsUpdate).toBe(true);
  lights[0].shadow.needsUpdate=false;
  update(station,'ultra');
  expect(casters()).toEqual([lights[0]]);
  expect(lights[0].shadow.needsUpdate).toBe(false);
  update({x:2,y:-22.4,z:10},'ultra');
  expect(casters()).toEqual([lights[0]]);
  expect(lights[0].shadow.needsUpdate).toBe(true);
  update({x:2,y:1.6,z:1},'high');
  expect(lights[0].intensity).toBe(46);
  expect(lights[0].target.position.toArray()).toEqual([3,0,1]);
  expect(casters()).toEqual([]);
  update({x:2,y:3028,z:1},'ultra');
  expect(lights.every(light=>light.intensity===0)).toBe(true);
});

test('near actor occlusion projects away from an active practical light',()=>{
  const scene=new T.Scene(),projections=[new T.Vector3(),new T.Vector3()];
  const [projected]=projections;
  const lamp={x:0,y:-19.5,z:0,targetX:0,targetZ:0,floor:-24,color:0xffffff,intensity:118,angle:Math.PI*.29,shadow:true};
  const {update,projectActorShadows}=createStreetLights(scene,T,[],[lamp]);
  update({x:0,y:-22.3,z:0},'medium');
  expect(projectActorShadows(0,-24,0,1.7,projections)).toBe(1);
  expect(projected.x).toBe(0);
  expect(projected.z).toBe(0);
  expect(projected.y).toBeGreaterThan(.7);
  expect(projectActorShadows(1.5,-24,-1,1.7,projections)).toBe(1);
  expect(projected.x).toBeGreaterThan(.8);
  expect(projected.z).toBeLessThan(-.5);
  expect(projectActorShadows(-16,-24,0,1.7,projections)).toBe(0);
  update({x:0,y:1.7,z:0},'high');
  expect(projectActorShadows(0,-24,0,1.7,projections)).toBe(0);
});

test('overlapping lights retain independent projected silhouettes',()=>{
  const scene=new T.Scene(),projections=[new T.Vector3(),new T.Vector3()];
  const lamps=[-2,2].map(x=>({x,y:-19.5,z:0,targetX:0,targetZ:0,floor:-24,
    color:0xffffff,intensity:95,angle:Math.PI*.29,shadow:true}));
  const {update,projectActorShadows}=createStreetLights(scene,T,[],lamps);
  update({x:0,y:-22.3,z:0},'medium');
  expect(projectActorShadows(0,-24,0,1.7,projections)).toBe(2);
  expect(projections[0].x).toBeGreaterThan(1);
  expect(projections[1].x).toBeLessThan(-1);
  expect(projections[0].y).toBeCloseTo(projections[1].y);
  expect(projections[0].y+projections[1].y).toBeLessThan(1);
});

test('render wet road reflections and suspend captures in dry, low quality and underground views',async({page})=>{
  const faults=[];
  page.on('pageerror',error=>faults.push(error.message));
  page.on('console',message=>{if(message.type()==='error')faults.push(message.text())});
  await page.goto(process.env.CORONAE_URL||'/');
  await page.locator('#enter').click();
  const state=()=>page.evaluate(()=>window.coronaeStatus);
  await expect.poll(async()=>(await state())?.roadReflections.captures,{timeout:45000}).toBeGreaterThan(1);

  async function change(option,value){
    await page.keyboard.press('p');
    await page.getByRole('button',{name:'Settings',exact:true}).click();
    await page.locator(option).selectOption(value);
    await page.locator('#close').click();
    await page.getByRole('button',{name:'RESUME EXPLORATION'}).focus();
    await page.keyboard.press('Enter');
  }
  async function noCaptures(){
    await expect.poll(async()=>(await state()).roadReflections.active).toBe(false);
    const before=await state();
    await expect.poll(async()=>(await state()).frames,{timeout:12000}).toBeGreaterThan(before.frames+2);
    expect((await state()).roadReflections.captures).toBe(before.roadReflections.captures);
  }
  await change('#weather','clear');
  await noCaptures();
  await change('#quality','0');
  await change('#weather','heavy');
  await noCaptures();
  const before=(await state()).roadReflections.captures;
  await change('#quality','2');
  await expect.poll(async()=>(await state()).roadReflections.captures,{timeout:12000}).toBeGreaterThan(before);
  await page.keyboard.press('m');
  await expect.poll(()=>page.evaluate(()=>!document.pointerLockElement)).toBe(true);
  await page.getByRole('button',{name:/Deepcities/}).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#where')).toHaveText('Deepcities');
  await noCaptures();
  expect(faults).toEqual([]);
});
