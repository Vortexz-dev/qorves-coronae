import {test,expect} from '@playwright/test';
import * as T from 'three';
import {makeHarbour,beyondEastQuay,pier,shoreX} from '../src/harbour.js';

test('quay and pier bounds keep the player above walkable ground',()=>{
  const z=(pier.north+pier.south)/2;
  expect(beyondEastQuay(shoreX-3,0,.4)).toBe(false);
  expect(beyondEastQuay(shoreX,0,.4)).toBe(true);
  expect(beyondEastQuay(shoreX,z,.4)).toBe(false);
  expect(beyondEastQuay(pier.east-3,pier.north+1.1,.4)).toBe(true);
  expect(beyondEastQuay(pier.east,z,.4)).toBe(true);
});

test('cargo cranes move, water responds to weather and harbour hides underground',()=>{
  const scene=new T.Scene();
  const update=makeHarbour(scene,T);
  const [harbour]=scene.children;
  const [water,,pierCrane]=harbour.children;
  const ships=harbour.getObjectByName('Moored freight ships');
  expect(ships.children).toHaveLength(2);
  for(const ship of ships.children)
    expect(ship.children.filter(mesh=>mesh.name==='Forward bridge glazing')).toHaveLength(1);
  update(1130,-34,0,0,'clear');
  const initialX=pierCrane.position.x;
  const initialWind=water.material.uniforms.wind.value;
  update(1130,-34,0,6,'heavy');
  expect(pierCrane.position.x).not.toBeCloseTo(initialX);
  expect(water.material.uniforms.clock.value).toBe(6);
  expect(water.material.uniforms.wind.value).toBeGreaterThan(initialWind);
  update(0,0,0,7,'heavy');
  expect(pierCrane.visible).toBe(false);
  update(17,-19,-24,8,'heavy');
  expect(harbour.visible).toBe(false);
});

test('reach the Eastern Quay by transit and cross onto the pier on foot',async({page},info)=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});
  await page.goto(process.env.CORONAE_URL||'/');
  await page.locator('#enter').click();
  const state=()=>page.evaluate(()=>window.coronaeStatus);
  await expect.poll(async()=>(await state())?.frames,{timeout:45000}).toBeGreaterThan(4);
  await page.keyboard.press('m');
  await expect.poll(()=>page.evaluate(()=>!document.pointerLockElement)).toBe(true);
  // Keyboard transit keeps the cursor from turning the camera as it locks again.
  await page.getByRole('button',{name:/Eastern Quay/}).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#where')).toHaveText('Eastern Quay');
  await page.screenshot({path:info.outputPath('quay.png')});
  await page.keyboard.down('w');
  try {
    await expect.poll(async()=>{
      const {x,y,z}=await state();
      return {x,y,z,onPier:x>1155&&Math.abs(z+34)<2};
    },{timeout:40000}).toMatchObject({y:0,onPier:true});
  } finally {
    await page.keyboard.up('w');
  }
  expect(errors).toEqual([]);
});
