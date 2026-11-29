import {test,expect} from '@playwright/test';
import {platformMix} from '../src/platform-speaker.js';
test('platform horn attenuates by distance and follows listener heading',()=>{
 const here={x:-30,y:1,z:-19};
 expect(platformMix(here,0).pan).toBeGreaterThan(0);
 expect(platformMix(here,Math.PI).pan).toBeLessThan(0);
 expect(platformMix(here,0).gain).toBeGreaterThan(platformMix({...here,x:-65},0).gain);
 expect(platformMix({...here,x:300},0).gain).toBe(0);
 expect(platformMix({...here,y:-24},0).gain).toBe(0);
});
test('shipped station recording decodes in the browser',async({page})=>{
 await page.goto(process.env.CORONAE_URL||'/');
 const clip=await page.evaluate(async()=>{
  const response=await fetch(new URL('./assets/platform-call.wav',document.baseURI));
  const ctx=new OfflineAudioContext(1,48000,48000);
  const data=await ctx.decodeAudioData(await response.arrayBuffer());
  return {duration:data.duration,audible:data.getChannelData(0).some(v=>Math.abs(v)>.05)};
 });
 expect(clip.duration).toBeGreaterThan(2);expect(clip.audible).toBe(true);
});
test('platform call starts once per cycle and stops outside audible range or on mute',async({page})=>{
 const code=await import('node:fs/promises').then(fs=>fs.readFile(new URL('../src/platform-speaker.js',import.meta.url),'utf8'));
 await page.goto(process.env.CORONAE_URL||'/');
 const events=await page.evaluate(async code=>{
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
  const {platformSpeaker}=await import(url);URL.revokeObjectURL(url);
  const ctx=new OfflineAudioContext(1,48000,48000),master=ctx.createGain(),events=[];
  const create=ctx.createBufferSource.bind(ctx);
  ctx.createBufferSource=()=>{const node=create();node.start=()=>events.push('start');node.stop=()=>events.push('stop');return node};
  const tick=platformSpeaker(ctx,master),near={x:-16,y:0,z:-19},far={...near,x:400};
  const deadline=performance.now()+5000;
  while(!events.length&&performance.now()<deadline){tick(near,0,4,true);await new Promise(resolve=>setTimeout(resolve,20))}
  tick(near,0,5,true);tick(far,0,6,true);tick(near,0,51,true);
  tick(near,0,52,true);tick(near,0,53,false);tick(near,0,100,true);
  return events;
 },code);
 expect(events).toEqual(['start','stop','start','stop','start']);
});
