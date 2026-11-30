import {test,expect} from '@playwright/test';
import {archiveChannels} from '../src/surveillance-archive.js';
import {archiveRoom} from '../src/bakis-salonu.js';

const base=process.env.CORONAE_URL||'/';
test.use({viewport:{width:800,height:520}});

async function goToEntrance(page){
  await page.goto(base);
  await page.getByRole('button',{name:'SETTINGS',exact:true}).click();
  await page.locator('#quality').selectOption('0');
  await page.locator('#close').click();
  await page.locator('#enter').click();
  await page.waitForFunction(()=>window.coronaeStatus?.frames>4,null,{timeout:45000});
  await page.keyboard.press('m');
  await page.waitForFunction(()=>!document.pointerLockElement);
  await page.getByRole('button',{name:/EMTEKK Service Entrance/}).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#prompt')).toContainText('Open · Bakış Salonu');
}

async function walk(page,key,condition,arg,{sprint=false}={}){
  if(sprint)await page.keyboard.down('Shift');
  await page.keyboard.down(key);
  try{
    await page.waitForFunction(condition,arg,{timeout:30000});
  }catch(error){
    const state=await page.evaluate(()=>window.coronaeStatus).catch(()=>null);
    throw new Error(`Movement ${key} stalled at ${JSON.stringify(state)}`,{cause:error});
  }finally{
    await page.keyboard.up(key);
    if(sprint)await page.keyboard.up('Shift');
  }
}

test('enter Bakış Salonu and replay its four archive channels',async({page},info)=>{
  test.setTimeout(150000);
  const faults=[],requests=[];
  page.on('pageerror',error=>faults.push(error.message));
  page.on('console',message=>{if(message.type()==='error')faults.push(message.text());});
  page.on('request',request=>{if(request.url().includes('/assets/surveillance/'))requests.push(request.url());});
  const state=()=>page.evaluate(()=>window.coronaeStatus);
  const threshold=archiveRoom.z+archiveRoom.d/2;
  await goToEntrance(page);
  expect(requests).toEqual([]);
  const before=await state();
  await walk(page,'w',time=>window.coronaeStatus.time>time,before.time+1);
  expect((await state()).z).toBeGreaterThanOrEqual(threshold+.49);

  await page.keyboard.press('e');
  // Release the movement keys in the same browser frame to stop in the sweep
  // even when software rendering delays Playwright's next keyboard command.
  const atDoor=await page.evaluate(async z=>{
    const key=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code}));
    const deadline=performance.now()+24000;
    key('keydown','ControlLeft');
    key('keydown','KeyW');
    try{
      while(window.coronaeStatus.z>=z){
        if(performance.now()>deadline)throw Error('Could not reach the archive door threshold');
        await new Promise(requestAnimationFrame);
      }
      return window.coronaeStatus;
    }finally{
      key('keyup','KeyW');
      key('keyup','ControlLeft');
    }
  },threshold+.17);
  expect(Math.abs(atDoor.z-threshold)).toBeLessThan(.49);
  await page.keyboard.press('e');
  await page.waitForFunction(time=>window.coronaeStatus.time>time,atDoor.time+.75);
  await walk(page,'w',()=>window.coronaeStatus.z<58.9);
  await expect(page.locator('#where')).toHaveText(archiveRoom.title);
  expect((await state()).y).toBe(archiveRoom.y);
  await expect(page.locator('#prompt')).toContainText('Change archive channel');

  await page.waitForFunction(()=>{
    const {playing,position,duration}=window.coronaeStatus.archive;
    return playing&&duration>5&&position>duration*.64;
  },null,{timeout:25000});
  await page.waitForFunction(()=>{
    const {playing,position,duration}=window.coronaeStatus.archive;
    return playing&&position<duration*.43;
  },null,{timeout:16000});
  await page.screenshot({path:info.outputPath('bakis-salonu.png')});

  for(const channel of [...archiveChannels.slice(1),archiveChannels[0]]){
    await page.keyboard.press('e');
    await page.waitForFunction(id=>{
      const {channel,playing,position}=window.coronaeStatus.archive;
      return channel===id&&playing&&position>.3;
    },channel.id,{timeout:22000});
  }
  for(const channel of archiveChannels)
    expect(requests.some(url=>url.endsWith(`/${channel.id}.webm`))).toBe(true);
  expect(faults).toEqual([]);
});

test('pause and resume the archive and stop playback on foot outside the gallery',async({page})=>{
  const state=()=>page.evaluate(()=>window.coronaeStatus);
  await goToEntrance(page);
  await page.keyboard.press('e');
  await walk(page,'w',()=>window.coronaeStatus.z<66.65);
  await page.waitForFunction(()=>window.coronaeStatus.archive.playing,null,{timeout:22000});

  await page.keyboard.press('p');
  const resume=page.getByRole('button',{name:'RESUME EXPLORATION'});
  await expect(resume).toBeVisible();
  await page.waitForFunction(()=>!document.pointerLockElement,null,{timeout:15000});
  const paused=(await state()).archive;
  expect(paused).toMatchObject({active:false,playing:false});
  await page.waitForTimeout(350);
  expect((await state()).archive.position).toBeCloseTo(paused.position,2);
  // Keep the arrival heading through the lock transition so the exit follows
  // the centre of the narrow door on the same keyboard axis as the entrance.
  await resume.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#panel')).toBeHidden();
  await page.waitForFunction(()=>window.coronaeStatus.archive.playing,null,{timeout:22000});
  await walk(page,'s',()=>window.coronaeStatus.z>68.75,undefined,{sprint:true});
  await page.waitForFunction(()=>!window.coronaeStatus.archive.active&&!window.coronaeStatus.archive.playing,null,{timeout:22000});
  await page.keyboard.press('m');
  await page.waitForFunction(()=>!document.pointerLockElement);
  await page.getByRole('button',{name:/Mercek Mahallesi/}).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#where')).toHaveText('Mercek Mahallesi');
  expect((await state()).archive).toMatchObject({active:false,playing:false});
  expect((await state()).architectureVisible).toBe(true);
});

test('show an original archive still when the video cannot decode',async({page})=>{
  await page.route('**/assets/surveillance/mercek.webm',route=>route.fulfill({
    status:200,contentType:'video/webm',body:'invalid clip',
  }));
  await goToEntrance(page);
  await page.keyboard.press('e');
  await walk(page,'w',()=>window.coronaeStatus.z<64);
  await page.waitForFunction(()=>{
    const {active,frame,playing}=window.coronaeStatus.archive;
    return active&&frame==='poster'&&!playing;
  },null,{timeout:15000});
});
