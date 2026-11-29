import {test,expect} from '@playwright/test';
import {shuttlePosition,createRailService} from '../src/rail.js';
import * as T from 'three';
test('rail shuttles dwell, reverse within the viaduct and cull underground',()=>{
 const scene=new T.Scene(),update=createRailService(T,scene);
 const [first,second]=scene.children[0].children;
 expect(shuttlePosition(0)).toBe(shuttlePosition(4));
 expect(shuttlePosition(120)).toBe(shuttlePosition(124));
 for(let time=0;time<=480;time++){
   update(-100,0,0,time);
   expect(Math.abs(first.position.z)).toBeLessThanOrEqual(980);
   expect(Math.abs(second.position.x-first.position.x)).toBeGreaterThan(2.9);
 }
 expect(shuttlePosition(60)).toBeCloseTo(0);
 expect(shuttlePosition(65)).toBeGreaterThan(shuttlePosition(60));
 expect(shuttlePosition(185)).toBeLessThan(shuttlePosition(180));
 update(-100,-24,0,60);expect(first.visible).toBe(false);
 update(-100,0,0,60);expect(first.visible).toBe(true);
});
