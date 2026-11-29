export const junctionKey=(x,z)=>x+32*z;
export const vehicleHold=81;
export const blockSpan=inset=>100-2*inset;

const corners=[[0,0],[1,0],[1,1],[0,1]];
const directions=[[1,0],[0,1],[-1,0],[0,-1]];
const mod=(value,period)=>((value%period)+period)%period;

export function sidewalkPose(actor){
  const span=blockSpan(actor.inset);
  const side=Math.floor(mod(actor.s,4*span)/span);
  const along=mod(actor.s,span);
  const [left,top]=corners[side],[dx,dz]=directions[side];
  actor.x=actor.gx*100+actor.inset+left*span+dx*along;
  actor.z=actor.gz*100+actor.inset+top*span+dz*along;
  actor.yaw=Math.atan2(dx*actor.sign,dz*actor.sign);
}

export function crossingAtCorner(actor,side,limit){
  const [forwardX,forwardZ]=directions[side];
  const dx=forwardX*actor.sign,dz=forwardZ*actor.sign;
  const gx=actor.gx+dx,gz=actor.gz+dz;
  if(gx< -limit||gx>=limit||gz< -limit||gz>=limit)return null;
  const source=actor.sign>0?(side+1)%4:side;
  const target=actor.sign>0?side:(side+1)%4;
  const [left,top]=corners[source];
  const span=blockSpan(actor.inset);
  const x=actor.gx*100+actor.inset+left*span,z=actor.gz*100+actor.inset+top*span;
  return {
    node:junctionKey(actor.gx+left,actor.gz+top),dx,dz,gx,gz,x,z,
    source:source*span,target:mod(target*span+actor.sign*.002,span*4),
  };
}

export function placeOnCrosswalk(actor,route,distance){
  actor.x=route.x+route.dx*distance;
  actor.z=route.z+route.dz*distance;
  actor.yaw=Math.atan2(route.dx,route.dz);
}

export function createCrosswalks(){
  const junctions=new Map();
  let completed=0;
  function request(node,time){
    if(!junctions.has(node))
      junctions.set(node,{waiting:new Set(),walking:new Set(),since:time,eligible:time});
    const ticket={node,allowed:false};
    junctions.get(node).waiting.add(ticket);
    return ticket;
  }
  function finish(ticket,time,arrived=false){
    const crossing=junctions.get(ticket.node);
    if(!crossing)return;
    crossing.waiting.delete(ticket);
    if(crossing.walking.delete(ticket)){
      if(arrived)completed++;
      if(!crossing.walking.size){
        crossing.eligible=time+6;
        crossing.since=null;
      }
    }
    if(!crossing.waiting.size&&!crossing.walking.size&&crossing.eligible<=time)junctions.delete(ticket.node);
  }
  function advance(time,occupied){
    for(const [node,crossing] of junctions){
      if(crossing.walking.size)continue;
      if(crossing.eligible>time)continue;
      if(!crossing.waiting.size){junctions.delete(node);continue;}
      crossing.since??=time;
      if(occupied.has(node)){
        if(time-crossing.since>9){
          crossing.eligible=time+3;
          crossing.since=null;
        }
        continue;
      }
      for(const ticket of crossing.waiting){
        ticket.allowed=true;
        crossing.walking.add(ticket);
      }
      crossing.waiting.clear();
    }
  }
  function phase(node,time){
    const crossing=junctions.get(node);
    if(!crossing)return 'vehicles';
    if(crossing.walking.size)return 'walk';
    return crossing.waiting.size&&crossing.eligible<=time?'drain':'vehicles';
  }
  function state(){
    let waiting=0,walking=0;
    for(const crossing of junctions.values()){
      waiting+=crossing.waiting.size;
      walking+=crossing.walking.size;
    }
    return {waiting,walking,completed};
  }
  return {request,advance,phase,finish,state,clear:()=>junctions.clear()};
}
