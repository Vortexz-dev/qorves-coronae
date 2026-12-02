import {test,expect} from '@playwright/test';
import {elevatedDecks} from '../src/elevated-decks.js';
import {postProcessSampleCount} from '../src/game.js';

const base=process.env.CORONAE_URL||'/';
const viewport={width:960,height:600};

test('post-processing chooses only advertised sample counts',()=>{
  expect(postProcessSampleCount(new Int32Array([4,2]))).toBe(4);
  expect(postProcessSampleCount(new Int32Array([2]))).toBe(2);
  expect(postProcessSampleCount(new Int32Array())).toBe(0);
  expect(postProcessSampleCount(null)).toBe(0);
});

for(const missing of ['sample counts','float-color targets']){
  test(`Low reaches the city without ${missing}`,async({page})=>{
    const faults=[];
    page.on('pageerror',error=>faults.push(error.message));
    page.on('console',message=>{
      if(message.type()==='error'||/GL_INVALID_FRAMEBUFFER|framebuffer incomplete/i.test(message.text()))faults.push(message.text());
    });
    await page.addInitScript(unavailable=>{
      localStorage.setItem('coronae-settings',JSON.stringify({quality:0,weather:'clear',volume:0}));
      const api=WebGL2RenderingContext.prototype;
      if(unavailable==='sample counts'){
        const get=api.getInternalformatParameter;
        api.getInternalformatParameter=function(target,format,name){
          return format===this.RGBA16F&&name===this.SAMPLES?null:get.call(this,target,format,name);
        };
      }else{
        const get=api.getExtension;
        api.getExtension=function(name){
          return /EXT_color_buffer_(half_)?float/.test(name)?null:get.call(this,name);
        };
      }
    },missing);
    await page.goto(base);
    await page.locator('#enter').click();
    await page.waitForFunction(()=>window.coronaeStatus?.frames>=10);
    await expect(page.locator('#where')).toHaveText('Mercek Mahallesi');
    if(missing==='float-color targets'){
      await page.keyboard.press('p');
      await page.getByRole('button',{name:'Settings',exact:true}).click();
      await page.locator('#quality').selectOption('2');
      await page.locator('#close').click();
      const before=await page.evaluate(()=>window.coronaeStatus.frames);
      await page.getByRole('button',{name:'RESUME EXPLORATION'}).focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(frames=>window.coronaeStatus.frames>frames+10,before);
    }
    expect(faults).toEqual([]);
  });
}

test('Middle and Crown deck surfaces meet without duplicate floor planes or traversal gaps',()=>{
  const contains=(rect,x,z)=>Math.abs(x-rect[0])<=rect[2]/2&&Math.abs(z-rect[1])<=rect[3]/2;
  for(const height of [18,48]){
    const decks=elevatedDecks(height);
    for(const [index,a] of decks.entries())for(const b of decks.slice(index+1)){
      const overlap=Math.abs(a[0]-b[0])<(a[2]+b[2])/2&&Math.abs(a[1]-b[1])<(a[3]+b[3])/2;
      expect(overlap).toBe(false);
    }
    const previous=[[-16,0,6,168],[0,-16,168,6],[-16,-16,12,12],[-16,81,8,7],
      [-51,81,70,5],[-84,81,7,8],[28,-16,17,10],[-16,25,11,17],[-56,-16,26,24]];
    if(height===18)previous.push([-87,81,8,4]);
    for(let x=-91;x<=84;x+=.5)for(let z=-84;z<=85;z+=.5){
      if(previous.some(rect=>contains(rect,x,z))!==decks.some(rect=>contains(rect,x,z)))
        throw Error(`Platform footprint changed at ${x},${height},${z}`);
    }
  }
});

test('High quality wet reflections preserve opaque black glass at the Sleepless Eye',async({page})=>{
  await page.setViewportSize(viewport);
  const faults=[];
  page.on('pageerror',error=>faults.push(error.message));
  page.on('console',message=>{
    if(message.type()==='error'||/Mismatch between texture format and sampler type/.test(message.text()))faults.push(message.text());
  });
  await page.addInitScript(()=>localStorage.setItem('coronae-settings',JSON.stringify({quality:2,weather:'heavy',volume:0})));
  await page.goto(base);
  await page.locator('#enter').click();
  await page.waitForFunction(()=>window.coronaeStatus?.frames>=9&&window.coronaeStatus.roadReflections.captures>=2,
    null,{timeout:65000});
  const state=await page.evaluate(()=>window.coronaeStatus);
  expect(state).toMatchObject({scannedSurfaces:4,scannedProps:2,roadReflections:{active:true}});

  const screenshot=await page.locator('#world canvas').screenshot();
  const coverage=await page.evaluate(async png=>{
    const image=new Image(); image.src=`data:image/png;base64,${png}`; await image.decode();
    const canvas=document.createElement('canvas');
    canvas.width=image.width; canvas.height=image.height;
    const ctx=canvas.getContext('2d'); ctx.drawImage(image,0,0);
    // Sample the wide lower part of the black-glass front below the emissive eye.
    const {data}=ctx.getImageData(Math.round(.42*image.width),Math.round(.32*image.height),
      Math.round(.16*image.width),Math.round(.25*image.height));
    let dark=0,sky=0;
    for(let i=0;i<data.length;i+=4){
      if(Math.max(data[i],data[i+1],data[i+2])<45)dark++;
      if(data[i+2]>data[i]+25)sky++;
    }
    return {glass:dark/(data.length/4),blueSky:sky/(data.length/4)};
  },screenshot.toString('base64'));
  expect(coverage.glass).toBeGreaterThan(.32);
  expect(coverage.blueSky).toBeLessThan(.65);
  expect(faults).toEqual([]);
});

test('damaged optional material or prop assets preserve existing world entry',async({page})=>{
  await page.route('**/assets/surfaces/steel-normal.webp',route=>route.fulfill({
    contentType:'image/webp',body:'damaged image',
  }));
  await page.route('**/assets/props/security_camera_01.glb',route=>route.fulfill({
    contentType:'model/gltf-binary',body:'damaged model',
  }));
  await page.goto(base);
  await page.locator('#enter').click();
  await page.waitForFunction(()=>window.coronaeStatus?.frames>5,null,{timeout:55000});
  expect(await page.evaluate(()=>window.coronaeStatus)).toMatchObject({scannedSurfaces:3,scannedProps:1});
  await expect(page.locator('#where')).toHaveText('Mercek Mahallesi');
});

async function enterMercekPassage(page){
  await page.setViewportSize({width:640,height:432});
  await page.goto(base);
  await page.locator('#enter').click();
  await page.waitForFunction(()=>window.coronaeStatus?.frames>=8);
  await page.keyboard.press('m');
  await page.waitForFunction(()=>!document.pointerLockElement);
  await page.getByRole('button',{name:/Mercek Pasajı/}).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#where')).toHaveText('Mercek Pasajı');
  await page.waitForFunction(()=>window.coronaeStatus.passagePedestrians>0);
}

async function approachTexturedPedestrians(page,{allTiers=false}={}){
  const initial=await page.evaluate(()=>window.coronaeStatus.pedestrianDetail);
  expect(initial.looks).toBe(3);
  await page.waitForFunction(()=>Boolean(document.pointerLockElement));
  await page.keyboard.down('w');
  try{
    const sample=await page.waitForFunction(requireFar=>{
      const {z,pedestrianDetail:detail}=window.coronaeStatus;
      const ready=detail.visible>0&&(!requireFar||detail.middle>0&&detail.far>0);
      return ready||z>148?detail:false;
    },allTiers,{timeout:55000});
    const detail=await sample.jsonValue();
    expect(detail.visible).toBeGreaterThan(0);
    if(allTiers){
      expect(detail.middle).toBeGreaterThan(0);
      expect(detail.far).toBeGreaterThan(0);
    }
    return detail;
  }finally{
    await page.keyboard.up('w');
  }
}

test('nearby human pedestrians use three loaded textured appearances',async({page})=>{
  const faults=[];
  page.on('pageerror',error=>faults.push(error.message));
  page.on('console',message=>{if(message.type()==='error')faults.push(message.text())});
  await page.addInitScript(()=>localStorage.setItem('coronae-settings',JSON.stringify({quality:1,weather:'clear',volume:0})));
  await enterMercekPassage(page);
  const detail=await approachTexturedPedestrians(page,{allTiers:true});
  expect(detail).toMatchObject({looks:3,woven:true});
  expect(detail.visible).toBeLessThanOrEqual(10);
  expect(detail.middle).toBeLessThanOrEqual(18);
  expect(detail.visible+detail.middle+detail.far).toBeLessThanOrEqual(120);
  expect(faults).toEqual([]);
});

test('a damaged head model preserves city entry and coarse crowd rendering',async({page})=>{
  await page.route(/\/assets\/pedestrians\/pedestrian-heads\.glb(?:\?|$)/,route=>route.fulfill({
    contentType:'model/gltf-binary',body:'damaged character geometry',
  }));
  await enterMercekPassage(page);
  expect(await page.evaluate(()=>window.coronaeStatus.pedestrianDetail)).toEqual({looks:0,visible:0,middle:0,far:0,woven:true});
});

test('a damaged clothing map preserves detailed faces and matte clothing',async({page})=>{
  await page.route('**/assets/pedestrians/fabric-normal.webp',route=>route.fulfill({
    contentType:'image/webp',body:'damaged textile map',
  }));
  await enterMercekPassage(page);
  expect(await approachTexturedPedestrians(page)).toMatchObject({looks:3,woven:false});
});
