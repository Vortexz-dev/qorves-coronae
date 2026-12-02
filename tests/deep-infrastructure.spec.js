import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {airStationMix} from '../src/air-station-audio.js';
import {airIntakes,airStation,deepFloor} from '../src/deep-infrastructure.js';
import {createDeepResidents,stepResident} from '../src/deep-residents.js';

test('air intake sources follow the machinery and fall silent above and away from the gallery',()=>{
  const source=airIntakes[0];
  const aisle={x:airStation.x,y:deepFloor,z:source.z};
  const close=airStationMix(source,aisle,Math.PI);
  expect(close.gain).toBeGreaterThan(.07);
  expect(close.pan).toBeGreaterThan(.8);
  expect(airStationMix(source,aisle,0).pan).toBeLessThan(-.8);
  expect(airStationMix(source,{...aisle,y:0},Math.PI).gain).toBe(0);
  expect(airStationMix(source,{...aisle,z:-20},Math.PI).gain).toBe(0);
  expect(airStationMix(airIntakes[1],aisle,Math.PI).gain).toBeLessThan(close.gain);
});

test('public resident routes use the service aisle and leave both guarded banks clear',()=>{
  const walkers=createDeepResidents([]);
  const visitors=new Set();
  for(let tick=0;tick<1200;tick++)for(const walker of walkers){
    stepResident(walker,.1);
    if(walker.z<17||walker.z>41)continue;
    expect(Math.abs(walker.x-airStation.x)).toBeLessThan(2);
    visitors.add(walker);
  }
  expect(visitors.size).toBeGreaterThan(1);
});

test('the intake audio graph pans operating machinery and mutes when paused',async({page})=>{
  const [sound,layout]=await Promise.all(['air-station-audio','deep-infrastructure'].map(name=>
    readFile(new URL(`../src/${name}.js`,import.meta.url),'utf8')));
  await page.goto(process.env.CORONAE_URL||'/');
  const [operating,paused]=await page.evaluate(async({sound,layout,listener})=>{
    const layoutUrl=URL.createObjectURL(new Blob([layout],{type:'text/javascript'}));
    const soundUrl=URL.createObjectURL(new Blob([sound.replace('./deep-infrastructure.js',layoutUrl)],{type:'text/javascript'}));
    const {createAirStationAudio}=await import(soundUrl);
    URL.revokeObjectURL(soundUrl);
    URL.revokeObjectURL(layoutUrl);
    async function measure(enabled){
      const context=new OfflineAudioContext(2,24000,48000);
      createAirStationAudio(context,context.destination)(listener,Math.PI,enabled,0);
      const rendered=await context.startRendering();
      return [0,1].map(channel=>rendered.getChannelData(channel).reduce((sum,sample)=>sum+sample*sample,0));
    }
    return Promise.all([measure(true),measure(false)]);
  },{sound,layout,listener:{x:airStation.x,y:deepFloor,z:airIntakes[0].z}});
  expect(operating[1]).toBeGreaterThan(operating[0]+.1);
  expect(paused).toEqual([0,0]);
});

test('walk from the Deepcities lift through the air station and to the sealed lower level',async({page},info)=>{
  test.setTimeout(180000);
  await page.setViewportSize({width:640,height:432});
  await page.addInitScript(()=>localStorage.setItem('coronae-settings',JSON.stringify({quality:0,weather:'clear',volume:0})));
  const faults=[];
  page.on('pageerror',error=>faults.push(error.message));
  page.on('console',message=>{if(message.type()==='error')faults.push(message.text());});
  await page.goto(process.env.CORONAE_URL||'/');
  await page.locator('#enter').click();
  const state=()=>page.evaluate(()=>window.coronaeStatus);
  await expect.poll(async()=>(await state())?.frames,{timeout:45000}).toBeGreaterThan(4);
  await page.keyboard.press('m');
  await expect.poll(()=>page.evaluate(()=>!document.pointerLockElement)).toBe(true);
  await page.getByRole('button',{name:/Deepcities/}).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#where')).toHaveText('Deepcities');
  expect((await state()).architectureVisible).toBe(false);

  async function walk(key,condition,{sprint=false,timeout=35000}={}){
    if(sprint)await page.keyboard.down('Shift');
    await page.keyboard.down(key);
    try{
      await expect.poll(async()=>condition(await state()),{intervals:[90],timeout}).toBe(true);
    }finally{
      await page.keyboard.up(key);
      if(sprint)await page.keyboard.up('Shift');
    }
  }

  await walk('w',s=>s.z>24,{sprint:true});
  await expect(page.locator('#where')).toHaveText(airStation.title);
  await page.screenshot({path:info.outputPath('air-station.png')});
  const beforeRail=await state();
  await walk('a',s=>s.time>beforeRail.time+1.25);
  const atRail=await state();
  expect(atRail.x).toBeGreaterThan(19.5);
  expect(atRail.x).toBeLessThan(19.81);
  expect(atRail.y).toBe(deepFloor);

  await walk('d',s=>s.x<17.2);
  // Leave the protected aisle at its near end before crossing the concourse.
  await walk('s',s=>s.z<9,{sprint:true});
  await walk('d',s=>s.x<-7.6,{sprint:true});
  await walk('s',s=>s.z<-85,{sprint:true,timeout:65000});
  const beforeGate=await state();
  await walk('s',s=>s.time>beforeGate.time+1.4);
  const gate=await state();
  expect(gate.z).toBeLessThan(-87.19);
  expect(gate.z).toBeGreaterThanOrEqual(-87.53);
  expect(gate.y).toBe(deepFloor);
  expect(faults).toEqual([]);
});
