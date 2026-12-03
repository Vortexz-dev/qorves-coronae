import {test,expect} from '@playwright/test';
import {addFrontages,blocksOpticsDisplay,frontageFaces,frontageProjection,opticsReflectionPlane} from '../src/frontages.js';
import {stepResident} from '../src/deep-residents.js';
import {addStreetwallInfill,makePassageCrowds,passageAt,passageLots,passagePoint,passageStop,wardPassages} from '../src/ward-passages.js';
import {buildWardStreetKits} from '../src/ward-street-kit.js';

const overlaps=(a,b,padding=0)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+padding&&Math.abs(a.z-b.z)<(a.d+b.d)/2+padding;
const safeInset=11.60+.38+frontageProjection;

test('authored street walls keep pavement clear and face the passage',()=>{
  for(const ward of wardPassages){
    const buildings=passageLots(ward);
    const storefronts=new Set();
    const skip={quad(){}};
    expect(passageAt(passageStop(ward).x,passageStop(ward).z)).toBe(ward);
    expect(buildings.filter(building=>building.laneFace!==undefined).length).toBeGreaterThanOrEqual(5);
    for(const [i,building] of buildings.entries()){
      expect(building.x-building.w/2-ward.i*100).toBeGreaterThan(safeInset);
      expect(building.z-building.d/2-ward.j*100).toBeGreaterThan(safeInset);
      expect(building.x+building.w/2-ward.i*100).toBeLessThan(100-safeInset);
      expect(building.z+building.d/2-ward.j*100).toBeLessThan(100-safeInset);
      expect(buildings.slice(i+1).some(other=>overlaps(other,building,.29))).toBe(false);
      if(building.laneFace!==undefined){
        expect(frontageFaces(building,ward.i,ward.j,i===0)[0]).toBe(building.laneFace);
        const faces=[];
        addFrontages(building,ward.i,ward.j,i,{picture:{quad:(...args)=>faces.push(args[7])},
          metal:skip,emission:skip,glazing:skip,lens:skip,alloy:skip,satin:skip,liner:skip});
        storefronts.add(Math.floor(faces[0][6]*4));
      }
    }
    expect(storefronts.size).toBe(4);
  }
});

test('infill falls back to a clear frontage and skips fully occupied parcels',()=>{
  const occupied=[{x:50,z:18,w:17,d:10}];
  addStreetwallInfill(occupied,0,0,1,()=>.03);
  expect(occupied).toHaveLength(2);
  expect(occupied[1]).toMatchObject({x:82,z:50,infill:true,style:1});
  expect(occupied[1].x+occupied[1].w/2).toBeLessThan(100-safeInset);
  const full=[[50,18],[82,50],[50,82],[18,50]].map(([x,z])=>({x,z,w:18,d:18}));
  addStreetwallInfill(full,0,0,0,()=>.63);
  expect(full).toHaveLength(4);
});

test('Mercek showcase glass projects in front of real shelf geometry within the walking collision',()=>{
  const ward=wardPassages.find(ward=>ward.id==='optics');
  const sides=[[0,-1],[1,0],[0,1],[-1,0]];
  for(const [index,building] of passageLots(ward).entries()){
    if(building.laneFace===undefined)continue;
    const [nx,nz]=sides[building.laneFace],depth=(nx?building.w:building.d)/2;
    const point=projection=>[building.x+nx*(depth+projection),building.z+nz*(depth+projection)];
    const projection=([x,,z])=>(x-building.x)*nx+(z-building.z)*nz-depth;
    const glass=[],metal=[],pictures=[],lensNormals=[],alloy=[],satin=[];
    const collect=faces=>({quad:(...args)=>faces.push(args.slice(0,4))});
    const skip={quad(){}};
    addFrontages(building,ward.i,ward.j,index,{picture:collect(pictures),metal:collect(metal),emission:skip,
      glazing:collect(glass),lens:{quad:(...args)=>lensNormals.push(...args[8])},alloy:{quad:(...args)=>alloy.push(args)},
      satin:{quad:(...args)=>satin.push(args)},liner:skip});
    expect(glass.length).toBeGreaterThan(2);
    expect(metal.length+alloy.length).toBeGreaterThan(125);
    expect(Math.max(...glass.flat().map(projection))).toBeCloseTo(.609,3);
    const mirror=opticsReflectionPlane(building,index===0);
    expect([mirror.nx,mirror.nz]).toEqual([nx,nz]);
    expect(projection([mirror.x,0,mirror.z])).toBeCloseTo(.609,3);
    expect(glass.flat().every(vertex=>vertex[1]<=mirror.height)).toBe(true);
    expect(Math.min(...pictures[0].map(projection))).toBeCloseTo(.658,3);
    expect(lensNormals.length).toBeGreaterThan(24);
    expect(lensNormals.every(normal=>Math.abs(Math.hypot(...normal)-1)<.00001)).toBe(true);
    const machinedNormals=alloy.flatMap(face=>face[8]??[]);
    expect(machinedNormals.length).toBeGreaterThan(24);
    expect(machinedNormals.every(normal=>Math.abs(Math.hypot(...normal)-1)<.00001)).toBe(true);
    expect(satin.some(face=>face.slice(0,4).some(vertex=>Math.abs(projection(vertex)-.48)<.001))).toBe(true);
    expect([...alloy,...satin].every(face=>face[7].length===8&&face[7].every(Number.isFinite))).toBe(true);
    expect(blocksOpticsDisplay(building,index===0,...point(.64),.1,0)).toBe(true);
    expect(blocksOpticsDisplay(building,index===0,...point(.85),.1,0)).toBe(false);
    expect(blocksOpticsDisplay(building,index===0,...point(.64),.1,5.3)).toBe(false);
  }
});

test('each market or courtyard circuit clears all ground-level structures and furnishings',()=>{
  const fixtures=[];
  buildWardStreetKits({box(x,y,z,w,h,d,material,solid){
    if(solid&&y-h/2<1.72)fixtures.push({x,z,w,d});
  },cyl(){},panel(){},practical(){},contact(){},paving(){}});
  const societies=makePassageCrowds();
  for(const [index,ward] of wardPassages.entries()){
    const solids=[...passageLots(ward),...fixtures];
    for(let along=9;along<=91;along+=.5){
      const p={...passagePoint(ward,along),w:.84,d:.84};
      if(solids.some(s=>overlaps(s,p)))throw Error(`Blocked corridor in ${ward.id} at ${along} m`);
    }
    let moved=0;
    for(let frame=0;frame<1100;frame++)for(const person of societies[index].people){
      moved+=stepResident(person,.12);
      const body={x:person.x,z:person.z,w:.68,d:.68};
      if(solids.some(s=>overlaps(s,body)))throw Error(`Blocked resident in ${ward.id}`);
    }
    expect(moved).toBeGreaterThan(900);
  }
});

test('a broken showcase alloy map preserves loaded shopfront geometry and city entry',async({page})=>{
  const faults=[];
  page.on('pageerror',error=>faults.push(error.message));
  page.on('console',message=>{if(message.type()==='error')faults.push(message.text());});
  await page.setViewportSize({width:640,height:432});
  await page.addInitScript(()=>localStorage.setItem('coronae-settings',JSON.stringify({quality:0,volume:0,weather:'clear'})));
  await page.route('**/assets/optics/alloy-normal.webp',route=>route.fulfill({contentType:'image/webp',body:'invalid image'}));
  await page.goto(process.env.CORONAE_URL||'/');
  await page.locator('#enter').click();
  await page.waitForFunction(()=>window.coronaeStatus?.frames>=5);
  await page.keyboard.press('m');
  await page.waitForFunction(()=>!document.pointerLockElement);
  await page.getByRole('button',{name:/Mercek Pasajı/}).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#where')).toHaveText('Mercek Pasajı');
  await page.waitForFunction(()=>window.coronaeStatus.passagePedestrians>0);
  expect(await page.evaluate(()=>window.coronaeStatus)).toMatchObject({architectureVisible:true,opticsAlloy:false});
  expect(faults).toEqual([]);
});

test.describe('walk Coronae through the new blocks',()=>{
  test.use({viewport:{width:800,height:520}});
  for(const ward of wardPassages){
    test(`cross ${ward.name} from one street to the other`,async({page},info)=>{
      const faults=[];
      page.on('pageerror',error=>faults.push(error.message));
      page.on('console',message=>{if(message.type()==='error')faults.push(message.text());});
      await page.goto(process.env.CORONAE_URL||'/');
      await page.getByRole('button',{name:'SETTINGS',exact:true}).click();
      await page.locator('#quality').selectOption('0');
      await page.locator('#close').click();
      await page.locator('#enter').click();
      const state=()=>page.evaluate(()=>window.coronaeStatus);
      await page.waitForFunction(()=>window.coronaeStatus?.frames>4,null,{timeout:45000});
      await page.keyboard.press('m');
      await page.waitForFunction(()=>!document.pointerLockElement);
      await page.getByRole('button',{name:new RegExp(ward.name)}).focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('#where')).toHaveText(ward.name);
      const entrance=await state();
      expect(entrance.buildings).toBeGreaterThan(1900);
      expect(entrance.passagePedestrians).toBe(6);
      const axis=ward.axis,far=ward.fromFar;
      const finish=passagePoint(ward,far?9:91)[axis];
      const mid=passagePoint(ward,57)[axis];
      async function walkTo(threshold,timeout){
        await page.keyboard.down('Shift');
        await page.keyboard.down('w');
        try{
          await page.waitForFunction(({axis,far,threshold})=>far
            ?window.coronaeStatus[axis]<threshold:window.coronaeStatus[axis]>threshold,
          {axis,far,threshold},{timeout});
        }finally{
          await page.keyboard.up('w');
          await page.keyboard.up('Shift');
        }
      }
      await walkTo(mid,65000);
      await expect(page.locator('#where')).toHaveText(ward.name);
      await page.screenshot({path:info.outputPath(`${ward.id}.png`)});
      await walkTo(finish,65000);
      const end=await state(),crossAxis=axis==='x'?'z':'x';
      expect(end.y).toBe(0);
      expect(end.driving).toBe(false);
      expect(Math.abs(end[crossAxis]-entrance[crossAxis])).toBeLessThan(1);
      expect(faults).toEqual([]);
    });
  }
});
