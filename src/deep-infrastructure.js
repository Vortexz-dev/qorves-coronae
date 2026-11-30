export const deepFloor = -24;
export const deepCeiling = {y:-16,h:.65};
export const airStation = {x:17,z:30,y:deepFloor,w:32,d:38,title:'Hava Devir İstasyonu'};
export const airStationAisle = {x:airStation.x,z:airStation.z,y:deepFloor+.082,w:6.5,d:41};
export function onAirStationAisle(x,z){
  const aisle=airStationAisle;
  return Math.abs(x-aisle.x)<=aisle.w/2&&Math.abs(z-aisle.z)<=aisle.d/2;
}
export const airIntakes = [
  {x:airStation.x-7.3,y:deepFloor+1.93,z:23.7,rotationSpeed:2.4,frequency:47},
  {x:airStation.x-7.3,y:deepFloor+1.93,z:37.7,rotationSpeed:3.1,frequency:53},
];

export function buildDeepInfrastructure({box,cyl,panel,lampPool,practical,contact,safetyRail,rotor,gripPlate}) {
  const {x,y,z}=airStation;
  const {w:aisleWidth,d:aisleDepth,y:aisleTop}=airStationAisle;
  box(x,y+.04,z,aisleWidth,.08,aisleDepth,'dark');
  gripPlate(x,aisleTop,z,aisleWidth,aisleDepth,true);
  for(const side of [-1,1]){
    const edge=x+side*aisleWidth/2;
    box(edge,y+.08,z,.105,.05,41,'brass');
    safetyRail(edge,29,aisleTop,24,false);
    for(let dz=-17;dz<=19;dz+=3.6)
      box(edge-side*.31,y+.088,z+dz,.32,.03,.095,'ivory');
    for(let dz=-18;dz<=18;dz+=2.4){
      const jointZ=z+dz;
      box(edge-side*.44,y+.089,jointZ,.71,.012,.039,'dark');
      for(const across of [.14,.39,.67])cyl(edge-side*across,y+.091,jointZ+.075,.068,.015,.068,'steel');
    }

    const column=x+side*13.5;
    for(const frameZ of [12,23,34,46]){
      box(column,y+3.45,frameZ,.55,6.9,1.02,'steel',true,true);
      box(column,y+.235,frameZ,1.12,.47,1.47,'dark',true,true);
      contact(column,y+.008,frameZ,1.12,1.47);
      box(column-side*.3,y+2.11,frameZ,.065,3.23,.16,'brass');
    }

    const ductX=x+side*7.3;
    cyl(ductX,y+5.69,29,1.28,34,1.28,'steel',Math.PI/2);
    for(const clampZ of [14,20,27,34,41,45])
      cyl(ductX,y+5.69,clampZ,1.43,.19,1.43,'brass',Math.PI/2);
    for(const joinZ of [24,38]){
      cyl(ductX,y+4.54,joinZ,1.05,2.5,1.05,'brass');
      cyl(ductX,y+3.39,joinZ,1.23,.23,1.23,'steel');
      for(let bolt=0;bolt<8;bolt++){
        const angle=bolt*Math.PI*.25;
        cyl(ductX+Math.cos(angle)*.55,y+3.27,joinZ+Math.sin(angle)*.55,.092,.11,.092,'dark');
      }
    }
  }

  for(const frameZ of [12,23,34,46]){
    box(x,y+5.02,frameZ,27.4,.34,.85,'dark');
    box(x,y+4.89,frameZ-.43,26.5,.085,.045,'steel');
    box(x,y+4.73,frameZ,7.6,.18,.45,'panel');
    const amber=frameZ===12||frameZ===46;
    box(x,y+4.61,frameZ,6.8,.08,.23,amber?'amber':'white');
    for(const side of [-1,1])box(x+side*3.49,y+4.61,frameZ,.16,.11,.34,'steel');
    for(const side of [-1,1])box(x,y+4.60,frameZ+side*.16,6.86,.09,.065,'steel');
    practical(x,y+4.54,frameZ,y,amber?0xffd0a0:0xcce9f0,amber?97:118,{shadow:true});
  }
  box(x,y+3.83,11.95,9.6,1.25,.48,'steel');
  panel(x,y+3.82,11.694,9.39,1.04,'HAVA DEVİR İSTASYONU','PUBLIC WALKWAY  /  AIR RECYCLING','amber',Math.PI);

  // Two banks flank the public walk. The west bank shows the moving intakes,
  // and the east bank collects condensate in numbered separation vessels.
  for(const [index,{x:px,y:axleY,z:machineZ,rotationSpeed}] of airIntakes.entries()){
    box(px,y+.36,machineZ,5.5,.72,5.1,'dark',true,true);
    box(px,y+2.01,machineZ,5.02,2.78,4.54,'panel',true,true);
    contact(px,y+.008,machineZ,5.5,5.1);
    box(px+2.552,y+1.87,machineZ,.11,2.28,4.23,'steel');
    cyl(px+2.65,axleY,machineZ,2.13,.23,2.13,'brass',0,Math.PI/2);
    cyl(px+2.79,axleY,machineZ,1.9,.07,1.9,'dark',0,Math.PI/2);
    rotor(px+2.84,axleY,machineZ,.87,Math.PI/2,rotationSpeed,'zinc');
    for(const guardZ of [-.62,-.32,0,.32,.62])
      box(px+2.97,axleY,machineZ+guardZ,.067,1.78,.044,'dark');
    for(const railY of [-.78,.79]){
      box(px+2.99,axleY+railY,machineZ,.083,.076,1.63,'zinc');
      for(const end of [-1,1])
        box(px+3.04,axleY+railY,machineZ+end*.81,.06,.10,.10,'brass');
    }
    for(const side of [-1,1]){
      box(px+2.621,y+1.77,machineZ+side*1.54,.07,.91,.63,'panel');
      for(let slat=0;slat<7;slat++)
        box(px+2.669,y+1.49+slat*.086,machineZ+side*1.54,.044,.037,.49,'dark');
    }
    for(const end of [-1,1])
      box(px+2.71,y+3.19,machineZ+end*1.18,.56,.18,.11,'steel');
    box(px+2.995,y+3.19,machineZ,.105,.72,3.17,'dark');
    panel(px+3.055,y+3.19,machineZ,3.04,.64,`EMİŞ ${index+1}`,'INTAKE   /   IN SERVICE','cyan',Math.PI/2);
    for(const dz of [-1.8,1.8])box(px,y+3.46,machineZ+dz,4.99,.15,.27,'brass');
  }

  for(const [index,tankZ] of [[1,23.6],[2,30.3],[3,37.9]]){
    const tx=x+7.3;
    box(tx,y+.245,tankZ,4.8,.49,4.7,'steel',true,true);
    contact(tx,y+.008,tankZ,4.8,4.7);
    cyl(tx,y+2.02,tankZ,3.94,3.62,3.94,'panel');
    for(const h of [.89,2.42,3.66])cyl(tx,y+h,tankZ,4.14,.17,4.14,h===2.42?'steel':'brass');
    cyl(tx,y+4.21,tankZ,1.11,1.19,1.11,'brass');
    box(tx-2.07,y+1.53,tankZ,.19,1.71,1.44,'dark');
    box(tx-2.18,y+1.54,tankZ-.43,.04,1.22,.12,'blue');
    for(let gauge=0;gauge<6;gauge++)box(tx-2.185,y+1.02+gauge*.205,tankZ-.14,.04,.042,.23,'ivory');
    panel(tx-2.167,y+2.89,tankZ,2.1,.52,`AYIRICI ${index}`,'CONDENSATE','blue',-Math.PI/2);
  }
  for(const side of [-1,1]){
    const px=x+side*6;
    box(px,y+.79,43,1.4,1.58,1.83,'dark',true,true);
    contact(px,y+.008,43,1.4,1.83);
    box(px-side*.65,y+1.76,43,.22,.49,1.68,'steel');
    panel(px-side*.771,y+1.77,43,1.54,.38,'BASINÇ','SYSTEM PRESSURE','cyan',side*-Math.PI/2);
    for(const dz of [-.45,0,.45])box(px-side*.773,y+1.27,43+dz,.045,.092,.18,dz===0?'amber':'cyan');
  }

  // The public side ends at the existing bulkhead. Utility fittings and
  // warning lights mark the threshold without explaining what lies beyond it.
  const gateX=-8;
  box(gateX,y+2.9,-88.5,11.2,5.8,1.2,'steel',true);
  for(const side of [-1,1]){
    box(gateX+side*2.78,y+2.88,-87.86,5.29,5.44,.091,'panel');
    box(gateX+side*2.78,y+2.88,-87.806,4.68,5.01,.028,'dark',true);
    for(const h of [.74,1.14,4.29,4.69])
      box(gateX+side*2.78,y+h,-87.776,4.41,.14,.063,'steel');
    for(let vent=0;vent<9;vent++)
      box(gateX+side*(2.89+vent*.18),y+3.86,-87.762,.069,.37,.05,'steel');
    box(gateX+side*.51,y+1.48,-87.76,.41,1.08,.072,'steel',true);
    box(gateX+side*.51,y+1.61,-87.717,.12,.31,.045,'red');
    box(gateX+side*5.48,y+2.91,-87.82,.31,5.65,.21,'brass');
  }
  box(gateX,y+2.86,-87.725,2.8,1.1,.058,'steel');
  panel(gateX,y+2.86,-87.69,2.69,.94,'−11','RESTRICTED ACCESS','red');
  for(const side of [-1,1]){
    const edge=gateX+side*5.35;
    safetyRail(edge,-81,y,10,false);
    box(gateX+side*6.2,y+2.37,-85.9,1.5,4.74,.9,'panel',true);
    box(gateX+side*6.2,y+2.8,-85.37,.43,2.78,.17,'red');
    cyl(gateX+side*7.12,y+3.8,-81,.59,13,.59,'brass',Math.PI/2);
  }
  box(gateX,y+4.73,-85.9,13.9,.46,1.02,'steel');
  box(gateX,y+.027,-84,9.8,.045,.27,'dark');
  for(let i=0;i<13;i++)box(gateX-4.48+i*.747,y+.062,-84,.365,.028,.279,'brass');
  lampPool(gateX,-84,12,9,'red',y+.08);
}
