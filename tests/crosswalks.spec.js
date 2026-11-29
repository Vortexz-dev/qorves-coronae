import {test,expect} from '@playwright/test';
import * as T from 'three';
import {createCrosswalks,crossingAtCorner,junctionKey,placeOnCrosswalk,sidewalkPose} from '../src/crosswalks.js';
import {makeMobility} from '../src/mobility.js';

test('pedestrians cross curb to curb and resume on the neighbouring sidewalk',()=>{
  const east={gx:-1,gz:0,inset:10.5,sign:1,s:78};
  const plan=crossingAtCorner(east,0,11);
  expect(plan).toMatchObject({node:junctionKey(0,0),dx:1,dz:0,gx:0,gz:0,x:-10.5,z:10.5});
  placeOnCrosswalk(east,plan,21);
  expect([east.x,east.z]).toEqual([10.5,10.5]);
  Object.assign(east,{gx:plan.gx,gz:plan.gz,s:plan.target});
  sidewalkPose(east);
  expect(east.x).toBeCloseTo(10.5,2);
  expect(east.z).toBe(10.5);
  expect(crossingAtCorner({...east,sign:-1},0,11)).toMatchObject({gx:-1,dx:-1});
  expect(crossingAtCorner({...east,gx:-11,sign:-1},0,11)).toBeNull();
});

test('a walk signal waits for vehicles, groups waiting pedestrians and yields back to traffic',()=>{
  const phases=createCrosswalks(),node=junctionKey(1,1);
  const a=phases.request(node,0);
  phases.advance(1,new Set([node]));
  expect(a.allowed).toBe(false);
  expect(phases.phase(node,1)).toBe('drain');
  phases.advance(10,new Set([node]));
  expect(phases.phase(node,10)).toBe('vehicles');
  const b=phases.request(node,11);
  phases.advance(13,new Set());
  expect(phases.phase(node,13)).toBe('walk');
  expect([a.allowed,b.allowed]).toEqual([true,true]);
  const later=phases.request(node,14);
  phases.finish(a,15,true);
  expect(phases.phase(node,15)).toBe('walk');
  phases.finish(b,16,true);
  expect(phases.phase(node,17)).toBe('vehicles');
  expect(later.allowed).toBe(false);
  phases.advance(22,new Set());
  expect(later.allowed).toBe(true);
  phases.finish(later,24);
  expect(phases.state()).toEqual({waiting:0,walking:0,completed:2});
});

test('the city simulation starts, protects and completes a real crossing',()=>{
  const scene=new T.Scene(),mobility=makeMobility(scene,T);
  let held=false,completed=false;
  try{
    for(let i=1;i<560;i++){
      const time=i*.07;
      mobility.update(9.7,24,'medium',time,.07);
      const crossing=mobility.crosswalkState();
      if(crossing.walking&&mobility.crossingBlocked(0,0,1,time)){
        held=true;
        for(const lane of [-3.65,3.65])for(const edge of [-10.6,10.6]){
          expect(mobility.blocked(lane,edge,.15,0)).toBe(false);
          expect(mobility.blocked(edge,lane,.15,0)).toBe(false);
        }
      }
      if(held&&crossing.completed>0&&!mobility.crossingBlocked(0,0,1,time)){
        completed=true;break;
      }
    }
    expect(held).toBe(true);
    expect(completed).toBe(true);
    mobility.update(17,-19,'medium',40,.07,false,-24);
    expect(mobility.crosswalkState()).toMatchObject({waiting:0,walking:0});
  }finally{mobility.dispose();}
});
