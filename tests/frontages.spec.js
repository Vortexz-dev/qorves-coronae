import {test,expect} from '@playwright/test';
import {addFrontages,frontageFaces,frontageProjection} from '../src/frontages.js';
import {showcaseReflectionSize} from '../src/showcase-reflections.js';

test('street interfaces face the nearest road, including both sides of corner buildings',()=>{
  const northwest={x:22,z:23,w:16,d:16,h:32,style:0,cut:1.4};
  const southeast={...northwest,x:78,z:77};
  expect(frontageFaces(northwest,0,0,false)).toEqual([3,0]);
  expect(frontageFaces(southeast,0,0,false)).toEqual([1,2]);
  expect(frontageFaces(southeast,0,0,true)).toEqual([1]);
  expect(frontageFaces({...northwest,x:-178,z:-77},-2,-1,false)).toEqual([3,0]);
});

test('showcase reflections retain landscape and portrait aspect within both allocation caps',()=>{
  expect(showcaseReflectionSize(416,16/9,4096)).toEqual({width:416,height:234});
  expect(showcaseReflectionSize(512,9/16,4096)).toEqual({width:288,height:512});
  expect(showcaseReflectionSize(512,1/6,256)).toEqual({width:43,height:256});
  expect(showcaseReflectionSize(512,1/10000,4096)).toEqual({width:1,height:512});
});

test('store windows have outward normals, readable UVs and guarded projections',()=>{
  const original={x:22,z:23,w:16,d:16,h:32,style:0,cut:1.4};
  const directions=[[0,-1],[1,0],[0,1],[-1,0]];
  const samples=[original,{...original,x:78,z:77},{...original,x:-278,z:223},
    {...original,x:322,z:177},{...original,x:822,z:177}];
  for(const building of samples){
    const i=Math.floor(building.x/100),j=Math.floor(building.z/100);
    const pictures=[],frames=[],lamps=[];
    const record=into=>({quad:(...data)=>into.push(data)});
    addFrontages(building,i,j,1,{picture:record(pictures),metal:record(frames),emission:record(lamps)});
    const faces=frontageFaces(building,i,j,false);
    expect(pictures).toHaveLength(faces.length);
    pictures.forEach(([a,b,c,,,,,uv],side)=>{
      const [nx,nz]=directions[faces[side]];
      const dx=c[0]-a[0],dz=c[2]-a[2],dy=b[1]-a[1];
      expect(nx*dy*dz-nz*dy*dx).toBeGreaterThan(0);
      expect(uv[0]).toBeGreaterThan(uv[6]);
      expect(uv.every(v=>v>0&&v<1)).toBe(true);
    });
    for(const [a,b,c,d] of [...pictures,...frames,...lamps]){
      for(const [x,y,z] of [a,b,c,d]){
        if(y>=3.25)continue;
        expect(Math.abs(x-building.x)).toBeLessThanOrEqual(building.w/2+frontageProjection);
        expect(Math.abs(z-building.z)).toBeLessThanOrEqual(building.d/2+frontageProjection);
      }
    }
  }
});
