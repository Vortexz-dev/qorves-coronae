import {test,expect} from '@playwright/test';
import * as T from 'three';
import {createSmogCanopy} from '../src/smog-canopy.js';

test('the smog canopy fades in above the city and responds to weather',()=>{
  const scene=new T.Scene(),update=createSmogCanopy(scene);
  const [canopy]=scene.children;
  update(48,'smog',.02);
  expect(canopy.visible).toBe(false);
  update(1300,'clear',.02);
  expect(canopy.visible).toBe(true);
  const clearStrength=canopy.material.uniforms.strength.value;
  const initialDrift=canopy.material.uniforms.drift.value;
  update(3000,'smog',.02);
  expect(canopy.material.uniforms.strength.value).toBeGreaterThan(clearStrength);
  expect(canopy.material.uniforms.dense.value).toBe(1);
  expect(canopy.material.uniforms.drift.value).toBeGreaterThan(initialDrift);
  update(-24,'light',.02);
  expect(canopy.visible).toBe(false);
});

test('take Crown Express above 3 km, walk on the deck and return by lift',async({page},info)=>{
  test.setTimeout(160000);
  const faults=[];
  page.on('pageerror',error=>faults.push(error.message));
  page.on('console',message=>{if(message.type()==='error')faults.push(message.text())});
  await page.goto(process.env.CORONAE_URL||'/');
  await page.getByRole('button',{name:'SETTINGS',exact:true}).click();
  await page.locator('#quality').selectOption('0');
  await page.locator('#close').click();
  await page.locator('#enter').click();
  const state=()=>page.evaluate(()=>window.coronaeStatus);
  await expect.poll(async()=>(await state())?.frames,{timeout:45000}).toBeGreaterThan(4);
  await page.keyboard.press('m');
  await expect.poll(()=>page.evaluate(()=>!document.pointerLockElement)).toBe(true);
  await page.getByRole('button',{name:/Crown Express/}).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#prompt')).toHaveText('E · Ride to Crown Observatory');
  await page.evaluate(()=>{
    window.jumpProbe=new Promise(resolve=>{
      const liftSamples=[];
      addEventListener('keydown',()=>{
        const deadline=performance.now()+2400;
        function sample(now){
          const state=window.coronaeStatus;
          if(state.y>.3)liftSamples.push(state.liftHeight);
          if(now>=deadline||liftSamples.length&&state.y===0)resolve(liftSamples);
          else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      },{once:true});
    });
  });
  await page.keyboard.press('Space');
  const airborneLiftHeights=await page.evaluate(()=>window.jumpProbe);
  expect(airborneLiftHeights.length).toBeGreaterThan(0);
  expect([...new Set(airborneLiftHeights)]).toEqual([0]);
  await expect.poll(async()=>(await state()).y).toBe(0);
  await page.keyboard.press('e');
  await expect(page.locator('#mode')).toHaveText('LIFT IN TRANSIT');
  await expect.poll(async()=>{
    const {y,liftHeight}=await state();
    return {y,liftHeight,movingTogether:y>120&&y<2900&&y===liftHeight};
  },{timeout:25000}).toMatchObject({movingTogether:true});
  await expect.poll(async()=>(await state()).y,{timeout:70000}).toBeGreaterThan(3000);
  await expect(page.locator('#prompt')).toHaveText('E · Ride to Crown Express',{timeout:15000});
  await expect(page.locator('#where')).toHaveText('Crown Observatory');
  const landing=await state();
  expect(landing.liftHeight).toBe(landing.y);
  await page.keyboard.down('w');
  try {
    await expect.poll(async()=>(await state()).z,{timeout:15000}).toBeGreaterThan(landing.z+4);
  } finally {
    await page.keyboard.up('w');
  }
  expect((await state()).y).toBe(landing.y);
  await page.screenshot({path:info.outputPath('crown.png')});
  await page.keyboard.down('s');
  try {
    await expect(page.locator('#prompt')).toHaveText('E · Ride to Crown Express');
  } finally {
    await page.keyboard.up('s');
  }
  await page.keyboard.press('e');
  await expect.poll(async()=>(await state()).y,{timeout:70000}).toBe(0);
  await expect(page.locator('#where')).toHaveText('Crown Express');
  expect(faults).toEqual([]);
});
