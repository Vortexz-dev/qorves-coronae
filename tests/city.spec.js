import {test,expect} from '@playwright/test';
test('enter, drive, walk, visit all districts, change atmosphere and ride a lift',async({page},info)=>{
  test.setTimeout(165000);
  await page.setViewportSize({width:640,height:432});
  const faults=[];
  page.on('pageerror',e=>faults.push(e.message));page.on('console',m=>{if(m.type()==='error')faults.push(m.text())});
  page.on('response',r=>{if(r.status()>=400)faults.push(r.status()+' '+r.url())});
  await page.goto(process.env.CORONAE_URL||'/');await page.getByRole('button',{name:'SETTINGS',exact:true}).click();
  await page.locator('#quality').selectOption('0');await page.locator('#perf').check();await page.locator('#close').click();
  await page.getByRole('button',{name:'ENTER CITY'}).click();
  const state=()=>page.evaluate(()=>window.coronaeStatus);
  await expect.poll(async()=>(await state())?.frames,{timeout:45000}).toBeGreaterThan(4);
  await page.screenshot({path:info.outputPath('mercek.png')});
  await page.keyboard.press('e');await expect.poll(async()=>(await state()).driving).toBe(true);
  const before=await state();
  await page.keyboard.down('w');
  try {
    // CI uses software rendering. Let the same route run through a full
    // traffic signal cycle even when the simulation clock advances slowly.
    await expect.poll(async()=>(await state()).z,{timeout:65000})
      .toBeGreaterThan(before.z+200);
  } finally {
    await page.keyboard.up('w');
  }
  await page.keyboard.press('e');
  await expect.poll(async()=>(await state()).driving).toBe(false);
  const foot=await state();await page.keyboard.down('KeyA');await expect.poll(async()=>{const s=await state();return Math.hypot(s.x-foot.x,s.z-foot.z)}).toBeGreaterThan(.4);await page.keyboard.up('KeyA');
  for(const name of ['Corporate District','Ground Levels','Middle Levels','Crown District','Deepcities','Mercek Mahallesi']){
    await page.keyboard.press('m');await page.getByRole('button',{name:new RegExp(name)}).click();await expect(page.locator('#where')).toHaveText(name,{timeout:15000});
    if(name==='Deepcities'){
      await expect.poll(async()=>(await state()).deepResidents.visible).toBeGreaterThan(0);
      await page.screenshot({path:info.outputPath('deep.png')});
    }
    if(name==='Middle Levels'){
      await page.keyboard.press('e');
      await expect(page.locator('#mode')).toHaveText('LIFT APPROACHING');
      expect((await state()).y).toBe(18);
      await expect.poll(async()=>(await state()).y,{timeout:35000}).toBe(48);
    }
  }
  await page.keyboard.press('p');await page.getByRole('button',{name:'Settings',exact:true}).click();await page.locator('#weather').selectOption('heavy');await page.locator('#quality').selectOption('2');await page.locator('#close').click();await page.getByRole('button',{name:'RESUME EXPLORATION'}).click();
  const f=(await state()).frames;await expect.poll(async()=>(await state()).frames,{timeout:20000}).toBeGreaterThan(f+2);
  console.log('Render sample',await state());expect(faults).toEqual([]);
});import {touchesCar} from '../src/collision.js';
test('rotated vehicle nose, tail and clearance',()=>{
 const car={position:{x:5,z:7},rotation:{y:Math.PI/2}};
 for(const x of [2.25,7.75])expect(touchesCar(x,7,.38,car)).toBe(true);
 expect(touchesCar(5,9,.38,car)).toBe(false);
});
test('sample warmed street frame times',async({page})=>{
 await page.goto(process.env.CORONAE_URL||'/');await page.locator('#enter').click();
 await expect.poll(()=>page.evaluate(()=>window.coronaeStatus?.frames),{timeout:65000}).toBeGreaterThan(15);
 const result=await page.evaluate(async()=>{
 const gl=document.querySelector('canvas').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
 const samples=[],start=performance.now();let prev=start;
 while(performance.now()-start<10000){await new Promise(requestAnimationFrame);const now=performance.now();samples.push(now-prev);prev=now}
 const fps=samples.length*1000/(prev-start);samples.sort((a,b)=>a-b);
 return {fps,p95ms:samples[Math.floor(samples.length*.95)],viewport:[innerWidth,innerHeight],preset:'medium',gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};
 });console.log('10 second street profile',result);expect(result.fps).toBeGreaterThan(0)
});


