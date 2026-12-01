// Lot dimensions and distances are metres measured within the 100 m block.
// The first parcel in each plan is the principal tower.
export const wardPassages = [
  {id:'market',name:'Alt Pazar Geçidi',i:-4,j:2,axis:'x',lane:71,halfWidth:6,fromFar:true,theme:'amber',style:1,
    lots:[
      [43,47,24,34,102,1],[73,50,23,29,64,2],[21,54,16,21,35,0],
      [22,24,17,16,31,2],[74,24,19,16,49,4],
      [22,82.4,17,9,14,0],[46,82.4,21,9,28,5],[77,82.4,21,9,16,2],
    ]},
  {id:'optics',name:'Mercek Pasajı',i:0,j:1,axis:'z',lane:57,halfWidth:7,fromFar:false,theme:'cyan',style:0,
    lots:[
      [54,33,34,31,143,4],[24,34,22,30,77,2],[79.7,38,14.4,23,36,1],
      [25,76,22,22,43,5],[58,80,29,14,81,2],[80,76.7,14,21.8,26,4],
    ]},
  {id:'contracts',name:'Sözleşme Avlusu',i:3,j:1,axis:'x',lane:70,halfWidth:8,fromFar:false,theme:'blue',style:2,
    lots:[
      [60,39,33,42,169,3],[27,48,22,23,58,1],[82.2,51,9,18,31,5],
      [22,83,16,9,19,4],[51,83,28,9,26,2],[77,83,19,9,30,2],
      [25,23,18,18,41,2],
    ]},
];

export function passagePoint(ward,along,across=ward.lane){
  return ward.axis==='x'
    ? {x:ward.i*100+along,z:ward.j*100+across}
    : {x:ward.i*100+across,z:ward.j*100+along};
}

export function passageStop(ward){
  const look=passagePoint(ward,49);
  return {...passagePoint(ward,ward.fromFar?88:12),y:0,name:ward.name,lookX:look.x,lookZ:look.z,waypoint:true};
}

export function passageAt(x,z){
  return wardPassages.find(ward=>{
    const along=ward.axis==='x'?x-ward.i*100:z-ward.j*100;
    const across=ward.axis==='x'?z-ward.j*100:x-ward.i*100;
    return along>=10&&along<=90&&Math.abs(across-ward.lane)<=ward.halfWidth;
  });
}

export function passageLots(ward){
  return ward.lots.map(([along,across,length,depth,h,type])=>{
    const end=across+Math.sign(ward.lane-across)*depth/2;
    const close=Math.abs(ward.lane-end)<ward.halfWidth+4.1;
    const face=ward.axis==='x'?(across<ward.lane?2:0):(across<ward.lane?1:3);
    return {...passagePoint(ward,along,across),w:ward.axis==='x'?length:depth,
      d:ward.axis==='x'?depth:length,h,type,style:ward.style,cut:Math.min(length,depth)*.095,
      laneFace:close?face:undefined};
  });
}

export function addStreetwallInfill(structures,i,j,style,random){
  const baseX=i*100,baseZ=j*100;
  const start=Math.floor(random()*4);
  const sameSite=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+3.3&&Math.abs(a.z-b.z)<(a.d+b.d)/2+3.3;
  const streetEdges=[[50,18],[82,50],[50,82],[18,50]];
  for(let edge=0;edge<4;edge++){
    const side=(start+edge)%4,[x,z]=streetEdges[side];
    const long=15+random()*5,short=7.8+random()*.82;
    const candidate={x:x+baseX,z:z+baseZ,w:side%2?short:long,d:side%2?long:short,
      h:8+random()*13.8,type:Math.floor(random()*3),style,cut:.55+random()*.62,infill:true};
    if(structures.some(building=>sameSite(building,candidate)))continue;
    structures.push(candidate);
    return;
  }
}

export function makePassageCrowds(){
  return wardPassages.map((ward,group)=>({centre:passagePoint(ward,50),people:Array.from({length:10},(_,index)=>{
    const shift=(index%2?1:-1)*(1.06+(index%3)*.42);
    const near=16+(index%5)*1.25,far=84-(index%5)*1.42;
    const points=[[near,shift,1.3],[35,shift,1.5],[58,shift,0],[far,shift,2.4],
      [62,-shift,1.06],[35,-shift,0]].map(([along,offset,dwell])=>{
      const {x,z}=passagePoint(ward,along,ward.lane+offset);
      return [x,z,dwell];
    });
    const segment=(index+group)%points.length;
    const [a,b]=[points[segment],points[(segment+1)%points.length]];
    const fraction=.13+(index%4)*.16;
    return {points,segment,x:a[0]+(b[0]-a[0])*fraction,z:a[1]+(b[1]-a[1])*fraction,
      yaw:Math.atan2(b[0]-a[0],b[1]-a[1]),dwell:index%3*.52,speed:.98+index%4*.13,walk:index*.61,
      variant:group*5+index*3,animationSeed:400+group*10+index};
  })}));
}
