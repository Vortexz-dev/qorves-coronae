import {airStation} from './deep-infrastructure.js';

export function undergroundRoutes(venues){
  return venues.map((room,i)=>{
    const face=room.z>0?-1:1;
    const entry=room.z+face*room.d*.5, aisle=entry+face*6, concourse=face*-4.5;
    const anchorX=i%2===0?24:39;
    const across=room.x<0?-anchorX:anchorX;
    return {
      room,
      points:[
        [across,concourse,2.7+i*.38],
        [room.x,concourse,0],
        [room.x,aisle,.45],
        [room.x,room.z+face*1.2,5.5+i*.8],
        [room.x,aisle,.2],
        [room.x,concourse,0],
      ],
    };
  });
}

export function createDeepResidents(venues){
  const routes=undergroundRoutes(venues);
  const concourse=[
    [26,-13,2],[35,-13,2],[38,-1,1],[35,8,3],[26,11,5],[22,5,0],[23,-5,2],
  ];
  const promenade=[
    [-35,-7,3],[-9,-7,0],[16,-7,1],[33,-7,2],[34,6,2],
    [airStation.x+1,6,0],[airStation.x+1,35,3.5],[airStation.x-1.3,35,1],
    [airStation.x-1.3,7,0],[-22,6,1],[-35,5,3],
  ];
  const people=[];
  function append(points,room,offset,index){
    const [x,z]=points[offset], [endX,endZ]=points[(offset+1)%points.length];
    const fraction=.11+(index%5)*.064;
    people.push({
      points,room,index,animationSeed:800+index,x:x+(endX-x)*fraction,z:z+(endZ-z)*fraction,
      segment:offset,dwell:points[offset][2],
      speed:.99+(index%6)*.107,yaw:(index%4)*Math.PI*.5,walk:.59*index,moving:false,
    });
  }
  // Interleave room visits and public corridor routes so the Low preset keeps both.
  for(let group=0;group<6;group++){
    routes.forEach(({room,points},index)=>{
      const offset=(group+index)%points.length;
      const lane=.62+(group%3)*.14;
      const spaced=points.map(([x,z,dwell],waypoint)=>{
        if(!waypoint)return [x,z,dwell];
        const shift=waypoint<3?lane:waypoint>3?-lane:(group%3-1)*.57;
        return [x+shift,z,dwell];
      });
      append(spaced,room,offset,people.length);
    });
    const route=group%2===0?concourse:promenade;
    for(let i=0;i<2;i++)append(route,null,(group+i*3)%route.length,people.length);
  }
  return people;
}

export function stepResident(person,dt){
  person.moving=false;
  if(person.dwell>0){
    person.dwell=Math.max(0,person.dwell-dt);
    return 0;
  }
  const index=(person.segment+1)%person.points.length;
  const [x,z,wait]=person.points[index];
  const dx=x-person.x,dz=z-person.z,distance=Math.hypot(dx,dz);
  const step=Math.min(distance,dt*person.speed);
  if(distance>0){
    person.yaw=Math.atan2(dx,dz);
    person.x+=dx*step/distance;
    person.z+=dz*step/distance;
    person.moving=step>0;
  }
  if(step>=distance){
    person.x=x;person.z=z;person.segment=index;person.dwell=wait;
  }
  return step;
}
