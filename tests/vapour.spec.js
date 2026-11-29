import {test,expect} from '@playwright/test';
import * as T from 'three';
import {createStreetVapour} from '../src/vapour.js';
test('exhaust stays anchored, streams at block crossings and hides underground',()=>{
 const scene=new T.Scene(),update=createStreetVapour(scene),root=scene.children[0];
 const move=(x,y)=>update({x,y,z:0},'smog',2,.1,640);
 move(0,2);const data=root.children[2].geometry.attributes.position;
 const first=data.getX(0);move(30,2);expect(data.getX(0)).toBe(first);
 const phase=root.children[2].geometry.attributes.phase;const sameVent=phase.getX(12*8+3);
 move(101,2);expect(phase.getX(11*8+3)).toBe(sameVent);expect(data.getX(0)).toBe(first+100);
 expect(root.children[2].material.uniforms.clock.value).toBeCloseTo(.3);
 move(0,-24);expect(root.visible).toBe(false);
 move(0,2);expect(root.visible).toBe(true);
});

