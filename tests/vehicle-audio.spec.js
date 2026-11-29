import {test,expect} from '@playwright/test';
import {vehicleMix} from '../src/vehicle-audio.js';

test('vehicle voices fall off by range, pan with heading and pitch with speed',()=>{
 const listener={x:0,y:0,z:0}, car={x:20,y:0,z:0,speed:10}, craft={...car,y:85};
 const road=vehicleMix('road',car,listener,0);
 expect(road.pan).toBe(1);
 expect(vehicleMix('road',car,listener,Math.PI).pan).toBe(-1);
 expect(vehicleMix('road',{...car,speed:20},listener,0).frequency).toBeGreaterThan(road.frequency);
 expect(vehicleMix('road',{...car,x:40},listener,0).gain).toBeLessThan(road.gain);
 expect(vehicleMix('road',craft,listener,0).gain).toBe(0);
 expect(vehicleMix('air',craft,listener,0).gain).toBeGreaterThan(0);
 expect(vehicleMix('air',null,listener,0).gain).toBe(0);
});

test('the actual audio graph mixes audible, separated voices and silences missing sources',async({page})=>{
 const {readFile}=await import('node:fs/promises');
 const code=await readFile(new URL('../src/vehicle-audio.js',import.meta.url),'utf8');
 await page.goto(process.env.CORONAE_URL||'/');
 const [road,air,silent]=await page.evaluate(async code=>{
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
  const {vehicleVoices}=await import(url);
  URL.revokeObjectURL(url);
  async function measure(sources){
   const context=new OfflineAudioContext(2,24000,48000);
   vehicleVoices(context,context.destination)(sources,{x:0,y:0,z:0},0);
   const rendered=await context.startRendering();
   return [0,1].map(channel=>rendered.getChannelData(channel).reduce((sum,v)=>sum+v*v,0));
  }
  return Promise.all([
   measure({road:{x:20,y:0,z:0,speed:10}}),
   measure({air:{x:-18,y:20,z:0,speed:25}}),
   measure(null),
  ]);
 },code);
 expect(road[1]).toBeGreaterThan(road[0]+.01);
 expect(air[0]).toBeGreaterThan(air[1]+.01);
 expect(silent).toEqual([0,0]);
});
