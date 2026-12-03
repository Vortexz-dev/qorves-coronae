import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const stamp=new Date().toISOString().replace(/[:.]/g,'-');
const destination=resolve(process.argv[3]??`test-results/visual-audits/${stamp}`);
const viewport={width:1440,height:900};
const scenes=[
  {id:'mercek-street',zone:'Mercek Mahallesi',focus:['road','pedestrians','facades','sleepless-eye']},
  {id:'sleepless-eye',stop:'Mercek Mahallesi',zone:'Mercek Mahallesi',focus:['sleepless-eye','animated-billboards','glass'],motion:true},
  {id:'ground-traffic',zone:'Ground Levels',focus:['player-vehicle','traffic','road'],action:'drive',motion:true},
  {id:'alt-pazar',stop:'Alt Pazar Geçidi',zone:'Ground Levels',focus:['market','storefronts','pedestrians'],walk:20,motion:true},
  {id:'ward-cabinet',stop:'Alt Pazar Geçidi',zone:'Ground Levels',focus:['utility-cabinet','paving'],walk:23,turn:.95},
  {id:'ward-camera',stop:'Alt Pazar Geçidi',zone:'Ground Levels',focus:['security-camera','mounted-props'],turn:-.55},
  {id:'mercek-pasaji',stop:'Mercek Pasajı',zone:'Mercek Mahallesi',focus:['optics','facades','signage'],walk:18},
  {id:'mercek-showcase-east',stop:'Mercek Pasajı',zone:'Mercek Mahallesi',focus:['shopfront','display-glass','optical-instruments'],
    quality:2,weather:'clear',walk:13,look:[-785,55]},
  {id:'mercek-showcase-west',stop:'Mercek Pasajı',zone:'Mercek Mahallesi',focus:['shopfront','display-glass','door'],
    quality:1,weather:'light',walk:36,strafe:3.1,look:[630,50]},
  {id:'mercek-lens-detail',stop:'Mercek Pasajı',zone:'Mercek Mahallesi',focus:['optical-glass','shelf','joinery'],
    quality:2,weather:'clear',walk:16.6,strafe:-4.55,look:[-785,94]},
  {id:'contracts-court',stop:'Sözleşme Avlusu',zone:'Corporate District',focus:['contract-court','street-models','lighting'],walk:20},
  {id:'corporate-street',stop:'Corporate District',zone:'Corporate District',focus:['corporate-towers','public-architecture']},
  {id:'middle-levels',stop:'Middle Levels',zone:'Middle Levels',focus:['elevated-walkway','transit','city-composition']},
  {id:'middle-landing-oblique',stop:'Middle Levels',zone:'Middle Levels',focus:['deck-seams','lift'],turn:.49,motion:true},
  {id:'crown-terraces',stop:'Crown District',zone:'Crown District',focus:['skybridges','terraces','aircraft']},
  {id:'crown-landing-oblique',stop:'Crown District',zone:'Crown District',focus:['deck-seams','lift'],turn:.49,motion:true},
  {id:'deepcities-lift',stop:'Deepcities',zone:'Deepcities',focus:['underground-concourse','residents','ceiling-lighting']},
  {id:'air-station',stop:'Deepcities',zone:'Deepcities',focus:['air-recycling-machinery','floor-material','fans'],walk:46,sprint:true,motion:true},
  {id:'sealed-lower-approach',stop:'Deepcities',zone:'Deepcities',focus:['restricted-bulkhead','service-corridor'],action:'sealed'},
  {id:'bakis-salonu',stop:'EMTEKK Service Entrance',zone:'Deepcities',focus:['surveillance-archive','glass','server-banks'],action:'archive'},
  {id:'eastern-quay',stop:'Eastern Quay',zone:'Eastern Quay',focus:['ships','cranes','water'],walk:21,motion:true},
  {id:'crown-observatory',stop:'Crown Express',zone:'Crown District',focus:['observatory','smog-layer','skyline'],action:'crown'},
  {id:'heavy-rain',zone:'Mercek Mahallesi',focus:['rain','reflections','road-markings'],weather:'heavy',quality:2},
  {id:'light-rain-high',zone:'Mercek Mahallesi',focus:['rain','reflections','black-glass'],weather:'light',quality:2},
  {id:'heavy-rain-ultra',zone:'Mercek Mahallesi',focus:['rain','reflections','black-glass'],weather:'heavy',quality:3},
  {id:'light-rain-ultra',zone:'Mercek Mahallesi',focus:['rain','reflections','black-glass'],weather:'light',quality:3},
  {id:'weather-switch-high',zone:'Mercek Mahallesi',focus:['shader-transition','reflections','black-glass'],
    startWeather:'clear',weather:'heavy',quality:2},
  {id:'surface-shadows',zone:'Mercek Mahallesi',focus:['shadowing','night-key-light','sleepless-eye'],weather:'clear',quality:2},
  {id:'portrait-ash',stop:'Mercek Pasajı',zone:'Mercek Mahallesi',focus:['close-human-face','hair','outfit'],
    weather:'clear',quality:2,walk:21.3,look:[140,110],captureAt:7,motion:true,motionInterval:.35},
  {id:'portrait-blink',stop:'Mercek Pasajı',zone:'Mercek Mahallesi',focus:['eyelids','gaze','upper-body-motion'],
    weather:'clear',quality:2,walk:12,look:[85,100],captureAt:7.923,motion:true,motionInterval:.26},
  ...[1,2].flatMap(quality=>[
    {id:`head-lod-${quality}`,stop:'Mercek Pasajı',zone:'Mercek Mahallesi',focus:['head-silhouette','appearance-transition'],
      weather:'clear',quality,walk:quality===1?8:4,look:[0,75],captureAt:5.65,motion:true,retreat:5},
    {id:`head-lod-outer-${quality}`,stop:'Mercek Pasajı',zone:'Mercek Mahallesi',focus:['head-silhouette','far-appearance-transition'],
      weather:'clear',quality,walk:quality===1?-6:-16,sprint:true,look:[0,30],captureAt:7,motion:true,retreat:5,motionInterval:.25},
    {id:`eye-furniture-${quality}`,zone:'Mercek Mahallesi',focus:['bench','kiosk','surface-contact'],weather:'clear',quality,look:[-615,255]},
    {id:`pasaj-fixtures-${quality}`,stop:'Mercek Pasajı',zone:'Mercek Mahallesi',focus:['optics-kiosk','canopy','practical-lighting'],weather:'clear',quality,walk:9,look:[365,125]},
    {id:`station-practicals-${quality}`,stop:'Deepcities',zone:'Deepcities',focus:['air-recycling-machinery','steel-aisle','practical-lighting'],weather:'clear',quality,walk:46,sprint:true,look:[166,112],motion:true},
    {id:`station-intake-${quality}`,stop:'Deepcities',zone:'Deepcities',focus:['fan-guard','rail-footing','local-shadow'],weather:'clear',quality,walk:46,sprint:true,look:[946,90],motion:true},
    {id:`station-crossing-${quality}`,stop:'Deepcities',zone:'Deepcities',focus:['pedestrian-gait','fixture-shadow'],
      weather:'clear',quality,walk:53,sprint:true,strafe:1.6,look:[1850,180],
      captureAt:27.65,motion:true,motionInterval:.35},
    {id:`ward-crossing-${quality}`,stop:'Mercek Pasajı',zone:'Mercek Mahallesi',focus:['pedestrian-gait','fixture-shadow'],
      weather:'clear',quality,walk:14,look:[0,167],captureAt:5.75,motion:true,motionInterval:.35},
  ]),
];
const profile=process.env.CORONAE_GPU==='hardware'?['--use-angle=d3d11','--enable-gpu']:['--enable-unsafe-swiftshader'];
const selected=new Set((process.env.CORONAE_VISUAL_SCENES??'').split(',').filter(Boolean));
if([...selected].some(id=>!scenes.some(scene=>scene.id===id)))throw Error('Unknown CORONAE_VISUAL_SCENES entry');
const captures=scenes.filter(scene=>!selected.size||selected.has(scene.id));
await mkdir(destination,{recursive:true});
const manifestPath=resolve(destination,'manifest.json');
await writeFile(manifestPath,'', {flag:'wx'});

const server=process.argv[2]&&process.argv[2]!=='local'?null:await preview({
  configFile:false,base:'./',logLevel:'silent',preview:{host:'127.0.0.1',port:0,strictPort:true},
});
const url=process.argv[2]&&process.argv[2]!=='local'?process.argv[2]:`http://127.0.0.1:${server.httpServer.address().port}/`;
let browser;
const manifest={version:1,capturedAt:new Date().toISOString(),url,viewport,
  localRevision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  dirty:execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).length>0,views:[]};

function state(page){return page.evaluate(()=>window.coronaeStatus);}

async function transit(page,name){
  await page.keyboard.press('m');
  await page.waitForFunction(()=>!document.pointerLockElement);
  const button=page.getByRole('button',{name:`${name} /` ,exact:false});
  await button.focus();
  await page.keyboard.press('Enter');
  await page.locator('#panel').waitFor({state:'hidden'});
}

async function walk(page,metres,sprint=false,key='w'){
  const before=await state(page);
  if(sprint)await page.keyboard.down('Shift');
  await page.keyboard.down(key);
  try{
    await page.waitForFunction(({x,z,metres})=>Math.hypot(window.coronaeStatus.x-x,window.coronaeStatus.z-z)>=metres,
      {x:before.x,z:before.z,metres},{timeout:70000});
  }finally{
    await page.keyboard.up(key);
    if(sprint)await page.keyboard.up('Shift');
  }
}

async function turn(page,seconds){
  const before=await state(page);
  const key=seconds>0?'ArrowLeft':'ArrowRight';
  await page.keyboard.down(key);
  try{await page.waitForFunction(end=>window.coronaeStatus.time>end,before.time+Math.abs(seconds),{timeout:14000});}
  finally{await page.keyboard.up(key);}
}

function statistics(page){return page.evaluate(()=>{
  const canvas=document.querySelector('#world canvas'),gl=canvas.getContext('webgl2');
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  const bundle=performance.getEntriesByType('resource').map(entry=>new URL(entry.name).pathname)
    .find(path=>/\/assets\/game-[^/]+\.js$/.test(path));
  return {pixelSize:[canvas.width,canvas.height],gpu:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),bundle};
});}

async function screenshot(page,file){
  const capturedState=await state(page);
  const bytes=await page.screenshot({type:'jpeg',quality:88});
  await writeFile(resolve(destination,file),bytes,{flag:'wx'});
  return {file,sha256:createHash('sha256').update(bytes).digest('hex'),state:capturedState};
}

try{
  browser=await chromium.launch({args:profile});
  for(const scene of captures){
    const quality=scene.quality??1,weather=scene.weather??'light';
    const evidence={...scene,quality,weather,errors:[],warnings:[]};
    const page=await browser.newPage({viewport});
    page.on('pageerror',error=>evidence.errors.push(error.message));
    page.on('console',message=>{
      const text=message.text();
      if(message.type()==='error'||/Mismatch between texture format and sampler type/.test(text))evidence.errors.push(text);
      else if(message.type()==='warning'&&!evidence.warnings.includes(text))evidence.warnings.push(text);
    });
    page.on('response',response=>{if(response.status()>=400)evidence.errors.push(`${response.status()} ${response.url()}`);});
    try{
      await page.addInitScript(profile=>localStorage.setItem('coronae-settings',JSON.stringify(profile)),
        {quality,weather:scene.startWeather??weather,volume:0,sensitivity:1});
      await page.goto(url);
      await page.locator('#enter').click();
      await page.waitForFunction(()=>window.coronaeStatus?.frames>12,null,{timeout:75000});
      if(scene.stop){
        const before=await state(page);
        await transit(page,scene.stop);
        await page.waitForFunction(frames=>window.coronaeStatus.frames>frames+5,before.frames,{timeout:45000});
      }
      if(scene.walk)await walk(page,Math.abs(scene.walk),scene.sprint,scene.walk<0?'s':'w');
      if(scene.strafe)await walk(page,Math.abs(scene.strafe),false,scene.strafe<0?'a':'d');
      if(scene.turn)await turn(page,scene.turn);
      if(scene.look){
        await page.waitForFunction(()=>Boolean(document.pointerLockElement));
        await page.evaluate(([movementX,movementY])=>{
          dispatchEvent(new MouseEvent('mousemove',{movementX,movementY}));
        },scene.look);
      }
      if(scene.startWeather){
        await page.keyboard.press('p');
        await page.waitForFunction(()=>!document.pointerLockElement);
        await page.getByRole('button',{name:'Settings',exact:true}).click();
        await page.locator('#weather').selectOption(weather);
        await page.locator('#close').click();
        await page.getByRole('button',{name:'RESUME EXPLORATION'}).focus();
        await page.keyboard.press('Enter');
        await page.waitForFunction(()=>window.coronaeStatus.roadReflections.captures>=2,null,{timeout:45000});
      }
      if(scene.id==='air-station')await page.getByText('Hava Devir İstasyonu',{exact:true}).waitFor();
      if(scene.action==='drive'){
        await page.keyboard.press('e');
        await page.waitForFunction(()=>window.coronaeStatus.driving);
        await walk(page,7);
      }
      if(scene.action==='archive'){
        await page.keyboard.press('e');
        await walk(page,11.5);
        await page.waitForFunction(()=>window.coronaeStatus.archive.playing);
      }
      if(scene.action==='sealed'){
        await walk(page,7);
        await walk(page,25,true,'d');
        await walk(page,69,true,'s');
        await turn(page,Math.PI/1.65);
      }
      if(scene.action==='crown'){
        await page.keyboard.press('e');
        await page.waitForFunction(()=>window.coronaeStatus.y>=3000,null,{timeout:175000});
        await page.waitForFunction(()=>document.querySelector('#mode').textContent.startsWith('ON FOOT'),null,{timeout:40000});
        await turn(page,.66);
      }
      const before=await state(page);
      await page.waitForFunction(frames=>window.coronaeStatus.frames>=frames+4,before.frames,{timeout:40000});
      if(scene.captureAt)await page.waitForFunction(time=>window.coronaeStatus.time>=time,scene.captureAt,{timeout:90000});
      Object.assign(evidence,await screenshot(page,`${scene.id}.jpg`),{renderer:await statistics(page)});
      if(scene.motion){
        if(scene.retreat)await walk(page,scene.retreat,true,'s');
        await page.waitForFunction(time=>window.coronaeStatus.time>=time,evidence.state.time+(scene.motionInterval??1.4),{timeout:45000});
        evidence.followup=await screenshot(page,`${scene.id}-followup.jpg`);
      }
    }catch(error){evidence.errors.push(error.message);}
    finally{await page.close();}
    manifest.views.push(evidence);
    await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
    console.log(`${scene.id}: ${evidence.file??'missing'}${evidence.errors.length?' (see manifest)':''}`);
  }
}finally{
  await browser?.close();
  await server?.close();
}
if(manifest.views.some(view=>!view.file||view.errors.length))process.exitCode=1;
console.log(manifestPath);
