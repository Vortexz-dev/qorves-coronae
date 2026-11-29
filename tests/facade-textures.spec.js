import {test,expect} from '@playwright/test';
import {windowModules} from '../src/facade-textures.js';

test('the four facade kits have different window proportions and stay inside their cladding panels',()=>{
  const modules=Array.from({length:4},(_,i)=>windowModules(i,()=>.42));
  expect(modules.map(list=>list.length)).toEqual([96,72,48,49]);
  const aspect=modules.map(([first])=>first.w/first.h);
  expect(aspect[2]).toBeLessThan(aspect[1]);
  expect(aspect[3]).toBeGreaterThan(aspect[0]);
  for(const list of modules)for(const a of list){
    expect(a.left-2).toBeGreaterThanOrEqual(a.x);
    expect(a.top-2).toBeGreaterThanOrEqual(a.y);
    expect(a.left+a.w+2).toBeLessThanOrEqual(a.x+a.stepX);
    expect(a.top+a.h+2).toBeLessThanOrEqual(a.y+a.stepY);
  }
});
