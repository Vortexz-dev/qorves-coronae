import {test,expect} from '@playwright/test';
import * as T from 'three';
import {createDeepResidents,stepResident,undergroundRoutes} from '../src/deep-residents.js';
import {makeMobility} from '../src/mobility.js';

const venues=[
  {x:-51,z:-28,y:-24,w:24,d:17,title:'Food'},
  {x:51,z:-28,y:-24,w:24,d:17,title:'Circulation'},
  {x:-50,z:30,y:-24,w:24,d:17,title:'Lounge'},
  {x:52,z:31,y:-24,w:24,d:17,title:'Repair'},
];

test('resident routes enter through door centres and reach all four furnished venues',()=>{
  const routes=undergroundRoutes(venues);
  routes.forEach(({room,points})=>{
    const door=room.z+Math.sign(-room.z)*room.d/2;
    for(const point of points.slice(1,6))expect(point[0]).toBe(room.x);
    expect((points[2][1]-door)*(points[3][1]-door)).toBeLessThan(0);
    expect(points[3][2]).toBeGreaterThan(4);
  });
  const people=createDeepResidents(venues).slice(0,16);
  const visited=new Set();
  let maxX=0,maxZ=0;
  for(let i=0;i<950;i++)for(const person of people){
    stepResident(person,.1);
    if(person.room&&Math.abs(person.z-person.room.z)<2)visited.add(person.room.title);
    maxX=Math.max(maxX,Math.abs(person.x));
    maxZ=Math.max(maxZ,Math.abs(person.z));
  }
  expect(maxX).toBeLessThan(80);
  expect(maxZ).toBeLessThan(70);
  expect([...visited].sort()).toEqual(venues.map(room=>room.title).sort());
});

test('Deepcities residents animate only below ground and signal occupied doors',()=>{
  const scene=new T.Scene(),mobility=makeMobility(scene,T,venues);
  try{
    mobility.update(17,-19,'medium',.1,.1,false,-24);
    const patrons=scene.userData.coronaeDoorVisitors;
    expect(mobility.deepState().visible).toBe(23);
    expect(mobility.deepState().indoors).toBeGreaterThan(0);
    expect(patrons.every(person=>person.y===-24)).toBe(true);
    const before=patrons.map(a=>[a.x,a.z]);
    for(let t=2;t<40;t++)mobility.update(17,-19,'medium',t*.1,.1,false,-24);
    expect(patrons.map(a=>[a.x,a.z])).not.toEqual(before);
    mobility.update(17,-19,'low',4,.1,false,-24);
    expect(mobility.deepState().visible).toBe(16);
    mobility.update(17,-19,'medium',4.1,.1,false,0);
    expect(mobility.deepState()).toEqual({visible:0,indoors:0});
    expect(scene.userData.coronaeDoorVisitors.every(person=>person.y===0)).toBe(true);
  }finally{mobility.dispose();}
});
