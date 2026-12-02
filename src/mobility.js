// Ground routes follow lane centres; each turn uses a quadratic curve contained within its junction.
import {blockSpan,createCrosswalks,crossingAtCorner,junctionKey,placeOnCrosswalk,sidewalkPose,vehicleHold} from './crosswalks.js';
import {createDeepResidents,stepResident} from './deep-residents.js';
import {createPedestrianModels} from './pedestrian-models.js';
import {advanceGait,ankleHeight,pedestrianBlink,pedestrianBob,pedestrianGlance,sampleGait} from './pedestrian-motion.js';
import {makePassageCrowds} from './ward-passages.js';
import {airStationAisle,onAirStationAisle} from './deep-infrastructure.js';
import {createActorShadowMaterial,createContactMaterial} from './contact-shadows.js';
import {mapGarmentUVs} from './pedestrian-fabric.js';

const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const LIMIT = 11;
const LANE = 3.65;
const STOP = 12;
const qualityIndex = value => {
  const names = ['low', 'medium', 'high', 'ultra'];
  const index = typeof value === 'string' ? names.indexOf(value.toLowerCase()) : Number(value);
  return Number.isFinite(index) && index >= 0 ? Math.min(3, Math.round(index)) : 2;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angle = (x, z) => Math.atan2(x, z);
function generator(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function green(direction, time) {
  const clock = (time + (direction % 2) * 9) % 18;
  return clock < 7;
}
function canLeave(gx, gz, direction) {
  const [x,z] = DIR[direction];
  return Math.abs(gx+x)<=LIMIT && Math.abs(gz+z)<=LIMIT;
}
function chooseExit(gx, gz, dir, random) {
  const roll = random();
  const next = roll < .28 ? (dir+1)%4 : roll < .53 ? (dir+3)%4 : dir;
  for (const d of [next,dir,(dir+1)%4,(dir+3)%4,(dir+2)%4]) {
    if (canLeave(gx,gz,d)) return d;
  }
}
function lanePose(actor) {
  const [dx,dz] = DIR[actor.dir];
  const ex=actor.gx*100, ez=actor.gz*100;
  if (actor.turn === null) {
    actor.x = ex + dz*LANE - dx*(100-actor.s);
    actor.z = ez - dx*LANE - dz*(100-actor.s);
    actor.yaw = angle(dx,dz);
    return;
  }
  const [nx,nz]=DIR[actor.turn];
  const u=actor.s/actor.arc, v=1-u;
  const ax=ex+dz*LANE-dx*STOP, az=ez-dx*LANE-dz*STOP;
  const bx=ex+nz*LANE+nx*STOP, bz=ez-nx*LANE+nz*STOP;
  // Tangent lines meet at the lane offsets. Straight approaches use the midpoint.
  const cross=dx*nz-dz*nx;
  const length=cross ? ((bx-ax)*nz-(bz-az)*nx)/cross : STOP;
  const cx=ax+dx*length, cz=az+dz*length;
  actor.x=v*v*ax+2*v*u*cx+u*u*bx;
  actor.z=v*v*az+2*v*u*cz+u*u*bz;
  actor.yaw=angle(v*(cx-ax)+u*(bx-cx),v*(cz-az)+u*(bz-cz));
}

// Original hard-surface kits share one vertex-coloured surface and one light-emitting mesh per asset.
function kitBuilder(T) {
  const box=new T.BoxGeometry(1,1,1);
  const drum=new T.CylinderGeometry(.5,.5,1,12,1);
  const head=new T.SphereGeometry(.5,9,7);
  const matrix=new T.Matrix4(), rotation=new T.Quaternion(), euler=new T.Euler();
  const pos=new T.Vector3(), scale=new T.Vector3(), vertex=new T.Vector3(), normal=new T.Vector3();
  const normMatrix=new T.Matrix3(), colour=new T.Color();
  function loft(rings) {
    const vertices=[];
    const add=(a,b,c) => vertices.push(...a,...b,...c);
    const bands=rings.map(([z,w,bottom,top,slope=.16])=>[
      [-w*.84,bottom,z],[-w,bottom+(top-bottom)*.37,z],[-w*(1-slope),top,z],
      [w*(1-slope),top,z],[w,bottom+(top-bottom)*.37,z],[w*.84,bottom,z]
    ]);
    for(let i=1;i<bands.length;i++) for(let j=0;j<6;j++){
      const k=(j+1)%6, a=bands[i-1], b=bands[i];
      add(a[j],b[j],a[k]); add(a[k],b[j],b[k]);
    }
    const a=bands[0], b=bands[bands.length-1];
    for(let j=1;j<5;j++) { add(a[0],a[j],a[j+1]); add(b[0],b[j+1],b[j]); }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.computeVertexNormals();
    return geometry;
  }
  function make() {
    const chunks=[0,1].map(()=>({position:[],normal:[],color:[]}));
    function part(g,c,x=0,y=0,z=0,w=1,h=1,d=1,rx=0,ry=0,rz=0,light=false){
      const t=chunks[Number(light)];
      matrix.compose(pos.set(x,y,z),rotation.setFromEuler(euler.set(rx,ry,rz)),scale.set(w,h,d));
      normMatrix.getNormalMatrix(matrix); colour.set(c);
      const p=g.attributes.position, n=g.attributes.normal, idx=g.index;
      for(let i=0;i<(idx?idx.count:p.count);i++){
        const j=idx?idx.getX(i):i;
        vertex.fromBufferAttribute(p,j).applyMatrix4(matrix);
        normal.fromBufferAttribute(n,j).applyMatrix3(normMatrix).normalize();
        t.position.push(vertex.x,vertex.y,vertex.z);
        t.normal.push(normal.x,normal.y,normal.z);
        t.color.push(colour.r,colour.g,colour.b);
      }
    }
    const rect=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>part(box,c,x,y,z,w,h,d,rx,ry,rz);
    const lamp=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>part(box,c,x,y,z,w,h,d,rx,ry,rz,true);
    function finish(){
      return chunks.map(chunk=>{
        if(!chunk.position.length) return null;
        const g=new T.BufferGeometry();
        for (const attr of ['position','normal','color']) g.setAttribute(attr,new T.Float32BufferAttribute(chunk[attr],3));
        g.computeBoundingSphere();
        return g;
      });
    }
    return {part,rect,lamp,finish};
  }
  return {make,loft,box,drum,head};
}
function vehicleKit(k,kind,paint) {
  const b=k.make(), rubber=0x151724, glass=0x314f67, steel=0x586475;
  let w=1,z=2.25, axle=1.39, r=.36;
  if(kind===3 || kind===4 || kind===5){
    // Transit saloon, chilled delivery van, and articulated industrial tractor.
    w=1.12; z=kind===3?4.1:kind===5?3.7:2.82; axle=z*.67; r=.43;
    b.part(k.loft([[-z,w*.95,.45,1.1],[-z+.2,w,.34,1.22],[z-.4,w,.34,1.12],[z,w*.92,.54,1.1]]),paint);
    if(kind===3){
      b.part(k.loft([[-z+.12,w,.99,2.85],[-z+.45,w,1,3.1],[z-.75,w,1,3.05],[z-.11,w*.98,1,2.48]]),paint);
      for(let i=-3;i<=3;i++) for(const side of [-1,1]){
        b.rect(glass,side*w*.98,2.15,i*.93,.09,1.02,.76);
        b.lamp(0x98f9ed,side*w*1.02,1.52,i*.93,.06,.045,.74);
      }
      b.rect(glass,0,1.98,z-.19,1.82,.87,.13,-.13);
      b.lamp(0xffba60,0,2.64,z-.36,1.6,.12,.08);
      b.rect(steel,0,3.15,-.4,1.22,.19,3.7);
    } else {
      const cargo=kind===5?0x4b5053:0xa3a79d;
      b.rect(cargo,0,1.68,-.67,w*1.96,1.9,2*z-2.1);
      for(let i=0;i<Math.floor(z*2);i++) for(const side of [-1,1])
        b.rect(steel,side*w,1.7,-z+.29+i*.65,.085,1.85,.078);
      b.part(k.loft([[z-1.85,w,.8,2.57],[z-.65,w,.85,2.59],[z-.16,w*.92,.92,1.65]]),paint);
      b.rect(glass,0,2.04,z-.4,1.7,.75,.12,-.45);
      b.lamp(0xffac51,0,2.65,z-1.05,1.5,.08,.19);
    }
  } else if (kind===6) {
    w=.41; z=1.25; axle=.86; r=.33;
    b.part(k.loft([[-1,.26,.53,.79],[-.45,.4,.49,.84],[.32,.44,.49,1.04],[.91,.28,.82,.97]]),paint);
    b.rect(rubber,0,.91,-.31,.52,.16,.63);
    b.rect(steel,0,.69,.64,.09,.96,.1,.35);
    b.rect(steel,0,1.12,.49,.77,.08,.07);
    b.part(k.head,0x272735,0,1.25,-.02,.5,.75,.51,.3);
    b.part(k.head,paint,0,1.67,.13,.4,.43,.42);
    b.lamp(0xa8ffff,0,1.67,.31,.28,.055,.08);
  } else {
    z=kind===2?2.69:2.26;
    b.part(k.loft([[-z,.81,.52,.79],[-z+.38,.99,.29,.91],[-.8,1.01,.31,1.0],[1.17,1,.33,.85],[z,.83,.43,.68]]),paint);
    b.part(k.loft([[-1.42,.84,.82,.92],[-.77,.85,.86,1.48],[.39,.82,.85,1.52],[1.18,.77,.82,.9]]),glass);
    b.part(k.loft([[-.8,.67,1.42,1.49],[-.55,.7,1.46,1.55],[.34,.66,1.44,1.53]]),paint);
    for(const side of [-1,1]){
      b.rect(paint,side*.795,1.18,-.17,.09,.61,.11,0,0,side*-.15);
      b.rect(steel,side*1.03,.44,0,.07,.13,2.5);
      b.rect(paint,side*1.04,1.06,.67,.25,.13,.24);
    }
    b.rect(rubber,0,.56,z-.02,1.08,.12,.07);
    if(kind===1){ b.rect(0x1a2531,0,1.62,-.19,.69,.18,.42); b.lamp(0xffc459,0,1.65,.025,.58,.09,.03); }
    if(kind===7){ b.lamp(0x68d9ff,-.25,1.56,-.12,.41,.09,.31); b.lamp(0xff5878,.25,1.56,-.12,.41,.09,.31); }
  }
  for(const s of [-1,1]){
    const pos=s*w*.67;
    b.lamp(0xceffff,pos,kind===6?.89:.74,z-.015,w*.42,.095,.15);
    b.lamp(0xff3346,pos,.76,-z+.016,w*.47,.088,.1);
  }
  const wheel=k.make();
  wheel.part(k.drum,rubber,0,0,0,r*2,.23,r*2,0,0,Math.PI/2);
  for(const s of [-1,1]) {
    wheel.part(k.drum,steel,s*.124,0,0,r*1.42,.035,r*1.42,0,0,Math.PI/2);
    for(let i=0;i<3;i++) wheel.rect(0x202d3b,s*.148,0,0,.022,.067,r*1.02,i*Math.PI/3);
  }
  const positions=[];
  for(const zOff of [-axle,axle]) for(const side of kind===6?[0]:[-1,1]) positions.push([side*w*.91,r,zOff]);
  return {body:b.finish(),wheel:wheel.finish(),positions,r,halfLength:z,halfWidth:w};
}
function aircraftKit(k,i){
  const b=k.make(), engine=k.make(), metal=[0x666780,0x4b7181,0x525861,0x82766c,0x373d53][i];
  const w=i===2?2.1:1.35, l=i===2?5.5:i===1?3.2:4.1;
  b.part(k.loft([[-l,w*.64,-.24,.36],[-l*.55,w,-.48,.86],[l*.38,w,-.47,1.05],[l,.35,-.2,.31]]),metal);
  b.part(k.loft([[-l*.37,w*.79,.56,.91],[l*.13,w*.78,.65,1.23],[l*.66,w*.46,.4,.7]]),0x395c71);
  for(const side of [-1,1]){
    b.rect(metal,side*w*1.24,.07,-.46,w*1.55,.17,1.08,0,side*.25);
    const sx=side*w*1.7;
    b.part(k.loft([[-1.43,.32,-.36,.43],[.57,.41,-.33,.54],[1.46,.19,-.15,.2]]),metal,sx,0,-.39);
    b.lamp(side<0?0xff514d:0x71ffd1,sx,.24,.85,.22,.09,.24);
    for(let j=-1;j<2;j++) b.lamp(0xf7cf8b,side*w*.93,.49,j*.53,.045,.12,.3);
    engine.part(k.drum,0x65cfea,sx,-.40,-.65,.56,.16,.61,0,0,0,true);
  }
  if(i===2){ b.rect(0x6b6a60,0,-.69,-.96,2.75,.86,4); }
  if(i===3){ b.lamp(0x75bfff,0,1.22,-.28,.87,.12,.28); }
  return {body:b.finish(),engine:engine.finish()};
}

export function makeMobility(scene,T,undergroundVenues=[],projectActorShadows,{heads:headAssets=[],fabric:fabricMaps=null}={}) {
  const kit=kitBuilder(T), random=generator(2142026);
  const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:.44,metalness:.29});
  const emission=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.025});
  const woven=fabricMaps?new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:.025,
    normalScale:new T.Vector2(.32,.32),...fabricMaps}):fabric;
  const outfitMaterials=[fabric,emission];
  const wovenMaterials=[woven,emission];
  const materials=[surface,emission], batches=[], root=new T.Group();
  root.name='Coronae street population'; scene.add(root);
  const dummy=new T.Object3D(), local=new T.Object3D(), transform=new T.Matrix4();
  const torsoPose=new T.Matrix4(),headPose=new T.Matrix4(),pivotOffset=new T.Matrix4();
  function makeBatch(pair,capacity,batchMaterials=materials) {
    const meshes=pair.map((geo,i)=>{
      if(!geo) return null;
      if(woven!==fabric&&batchMaterials[i]===woven)mapGarmentUVs(T,geo);
      const mesh=new T.InstancedMesh(geo,batchMaterials[i],capacity);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.count=0;mesh.frustumCulled=false;root.add(mesh);return mesh;
    });
    const batch={meshes,count:0};
    batches.push(batch);
    return batch;
  }
  function instance(batch,matrix) {
    const index=batch.count++;
    for(const mesh of batch.meshes) if(mesh) mesh.setMatrixAt(index,matrix);
  }
  function pose(x,y,z,yaw,sx=1,sy=sx,sz=sy) {
    dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(sx,sy,sz);
    dummy.updateMatrix();return dummy.matrix;
  }
  function joint(parent,x,y,z,rx=0,rz=0,stretch=1,width=1) {
    local.position.set(x,y,z);local.rotation.set(rx,0,rz);local.scale.set(width,stretch,width);
    local.updateMatrix();return transform.multiplyMatrices(parent,local.matrix);
  }
  function aroundPivot(parent,out,height,bob,rx,ry,rz){
    local.position.set(0,height+bob,0);local.rotation.set(rx,ry,rz);local.scale.setScalar(1);
    local.updateMatrix();
    return out.multiplyMatrices(parent,local.matrix).multiply(pivotOffset.makeTranslation(0,-height,0));
  }
  function kitObject(pair) {
    const group=new T.Group();
    pair.forEach((geo,i)=>{ if(geo)group.add(new T.Mesh(geo,materials[i])); });
    return group;
  }
  const paints=[0x30505b,0xb18240,0x625b76,0x607b84,0x9a9c91,0x7e6455,0x8c3b49,0x303c52,0x683b4f,0x486e63,0x5c6683,0xc3b196];
  const types=[0,1,2,3,4,5,6,7,0,1,2,0];
  const fleet=types.map((type,i)=>{
    const asset=vehicleKit(kit,type,paints[i]);
    const low=kit.make(), w=asset.halfWidth, z=asset.halfLength;
    const tall=type>=3&&type<=5, height=type===3?2.8:tall?2.4:1.38;
    low.part(kit.loft([[-z,w*.88,.33,.82],[-z*.72,w,.25,.94],[z*.66,w,.25,.90],[z,w*.76,.38,.70]]),paints[i]);
    low.part(kit.loft([[-z*.78,w*.76,.75,height*.88],[-z*.4,w*.81,.78,height],[z*.25,w*.78,.78,height],[z*(tall?.86:.55),w*.68,.73,.93]]),tall?paints[i]:0x3c5264);
    for(const side of [-1,1]){
      low.lamp(0xc4ffff,side*w*.65,.71,z,.4*w,.1,.1);
      low.lamp(0xfc3957,side*w*.65,.72,-z,.39*w,.1,.1);
      for(const axle of [-1,1])low.rect(0x141b23,side*w*.92,.34,axle*z*.64,.23,.55,.62);
    }
    return {...asset,batch:makeBatch(asset.body,32),wheels:makeBatch(asset.wheel,128),low:makeBatch(low.finish(),32)};
  });
  const parked=vehicleKit(kit,2,0x315b66),car=kitObject(parked.body);
  car.name='Mercek pool car';car.position.set(6.7,0,24);scene.add(car);
  const playerWheels=parked.positions.map(([x,y,z])=>{
    const obj=kitObject(parked.wheel);obj.position.set(x,y,z);car.add(obj);return obj;
  });
  let prevX=car.position.x,prevZ=car.position.z,playerRoll=0;
  const designs=createPedestrianModels(T,kit,headAssets.length>0);
  const headCapacity=18,midCapacity=36,matchedHeadCapacity=headCapacity+midCapacity;
  const pedLimits=[56,112,182,264],passageCrowds=makePassageCrowds(),residentBudgets=[16,23,30,36];
  const headPopulation=Math.max(residentBudgets.at(-1),pedLimits.at(-1)+
    passageCrowds.reduce((count,group)=>count+group.people.length,0));
  const people=designs.people.map(profile=>({...profile,
    batch:profile.jacket?makeBatch(profile.jacket,headPopulation,wovenMaterials):makeBatch(profile.body,36,outfitMaterials)}));
  const headMaterials=[];
  const eyelids={morphTargetInfluences:[0]};
  function headMaterial(options){
    const material=new T.MeshStandardMaterial(options);
    headMaterials.push(material);
    return material;
  }
  function headBatch(geometry,material,capacity){
    const batch=makeBatch([geometry],capacity,[material]);
    if(geometry.morphAttributes.position){
      const mesh=batch.meshes[0];
      mesh.count=capacity;
      mesh.setMorphAt(0,eyelids);
      mesh.count=0;
    }
    return batch;
  }
  const headLooks=headAssets.map(({head,hair,midHead,midHair,farHead,farHair,skinMap,hairMap,eyes})=>{
    const skin=headMaterial({map:skinMap,roughness:.61,metalness:0});
    const hairstyle=headMaterial({map:hairMap,roughness:.82,side:T.DoubleSide,alphaTest:.44,alphaToCoverage:true});
    return {eyes,
      near:{skin:headBatch(head,skin,headCapacity),hair:headBatch(hair,hairstyle,headCapacity)},
      mid:{skin:headBatch(midHead,skin,midCapacity),hair:headBatch(midHair,hairstyle,midCapacity)},
      far:{skin:headBatch(farHead,skin,headPopulation),hair:headBatch(farHair,hairstyle,headPopulation)},
    };
  });
  const eyeKits=headLooks.length?{
    white:headBatch(new T.SphereGeometry(.013,16,12).scale(1,.89,1),headMaterial({color:0xb4a79b,roughness:.43}),matchedHeadCapacity*2),
    iris:headBatch(new T.SphereGeometry(.0065,14,10).scale(1,1,.29),headMaterial({color:0x473124,roughness:.38}),matchedHeadCapacity*2),
    pupil:headBatch(new T.SphereGeometry(.0025,12,8).scale(1,1,.35),headMaterial({color:0x1c1011,roughness:.26}),matchedHeadCapacity*2),
    implant:headBatch(new T.TorusGeometry(.0054,.0012,8,20),headMaterial({color:0x456e73,metalness:.72,roughness:.27,
      emissive:0x54a2a8,emissiveIntensity:.65}),matchedHeadCapacity),
  }:null;
  let visibleHeads=0,visibleMidHeads=0,visibleFarHeads=0;
  function renderFarHead(look,pose){
    instance(look.far.skin,pose);
    instance(look.far.hair,pose);
    visibleFarHeads++;
  }
  const wardrobe=designs.limbs.map(parts=>Object.fromEntries(
    Object.entries(parts).map(([name,geometry])=>[name,makeBatch(geometry,192,wovenMaterials)])));
  const distantPeople=designs.limbs.map((_,id)=>{
    const kitLow=kit.make();
    const {coat,trousers}=people.find(profile=>profile.id===id);
    kitLow.part(kit.loft([[-.12,.20,.79,1.42],[.13,.21,.8,1.41]]),coat);
    for(const side of [-1,1]){
      kitLow.rect(trousers,side*.11,.44,0,.165,.82,.17);
      kitLow.rect(coat,side*.24,1.19,0,.125,.47,.14);
    }
    const human=headLooks.length?makeBatch(kitLow.finish(),headPopulation,outfitMaterials):null;
    kitLow.part(kit.loft([[-.097,.12,1.47,1.74],[.11,.121,1.49,1.72]]),0xb39079);
    return {human,coarse:makeBatch(kitLow.finish(),128,outfitMaterials)};
  });
  // Feathered headlamp spill lies directly on the road and uses one blended draw for the fleet.
  const image=new Uint8Array(32*48*4);
  for(let v=0;v<48;v++)for(let u=0;u<32;u++){
    const distance=1-v/47,lateral=Math.abs(u/31*2-1),width=.18+.80*distance;
    const alpha=Math.max(0,1-(lateral/width)**2)**2*(1-distance)**1.6;
    const o=(u+32*v)*4;image[o]=166;image[o+1]=224;image[o+2]=237;image[o+3]=Math.round(88*alpha);
  }
  const lightMap=new T.DataTexture(image,32,48,T.RGBAFormat);
  lightMap.magFilter=T.LinearFilter;lightMap.minFilter=T.LinearFilter;lightMap.needsUpdate=true;
  const spillMaterial=new T.MeshBasicMaterial({map:lightMap,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const spillGeometry=new T.PlaneGeometry(3.4,8).rotateX(-Math.PI/2);
  const spill=new T.InstancedMesh(spillGeometry,spillMaterial,520);
  spill.frustumCulled=false;spill.count=0;root.add(spill);
  const spillBatch={meshes:[spill],count:0};batches.push(spillBatch);
  const shoeShadowMaterial=createContactMaterial(T,{oval:true});
  const shoeShadowGeometry=new T.PlaneGeometry(.247,.419).rotateX(-Math.PI/2);
  const shoeShadows=new T.InstancedMesh(shoeShadowGeometry,shoeShadowMaterial,640);
  shoeShadows.name='Pedestrian contact shadows';
  shoeShadows.instanceMatrix.setUsage(T.DynamicDrawUsage);
  shoeShadows.frustumCulled=false;shoeShadows.count=0;shoeShadows.renderOrder=2;root.add(shoeShadows);
  const footContacts={meshes:[shoeShadows],count:0};batches.push(footContacts);
  const bodyShadowMaterial=createActorShadowMaterial(T);
  const bodyShadowGeometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const bodyShadowStrength=new T.InstancedBufferAttribute(new Float32Array(640),1).setUsage(T.DynamicDrawUsage);
  const bodyShadowFeet=new T.InstancedBufferAttribute(new Float32Array(bodyShadowStrength.count*4),4).setUsage(T.DynamicDrawUsage);
  bodyShadowGeometry.setAttribute('shadowStrength',bodyShadowStrength);
  bodyShadowGeometry.setAttribute('shadowFeet',bodyShadowFeet);
  const bodyShadows=new T.InstancedMesh(bodyShadowGeometry,bodyShadowMaterial,bodyShadowStrength.count);
  bodyShadows.name='Pedestrian practical shadows';
  bodyShadows.instanceMatrix.setUsage(T.DynamicDrawUsage);
  bodyShadows.frustumCulled=false;bodyShadows.count=0;bodyShadows.renderOrder=1;root.add(bodyShadows);
  const bodyContacts={meshes:[bodyShadows],count:0};batches.push(bodyContacts);
  const projections=[new T.Vector3(),new T.Vector3()];
  const leftFoot=new T.Vector2(),rightFoot=new T.Vector2();
  function lightPool(m,w,z){
    for(const side of [-1,1])instance(spillBatch,joint(m,side*w*.61,.032,z+4));
  }
  const sky=Array.from({length:5},(_,i)=>{
    const a=aircraftKit(kit,i);return {body:makeBatch(a.body,24),engine:makeBatch(a.engine,24)};
  });
  const traffic=[],crowd=[],air=[],locks=new Map();
  const crosswalks=createCrosswalks(),walkRandom=generator(214017);
  const carLimits=[48,86,132,192],airLimits=[14,23,36,50];
  let activeCars=0,activePeds=0;
  function placeCar(i,x,z,initial=false) {
    if(traffic[i]?.lock!==undefined && locks.get(traffic[i].lock)===i) locks.delete(traffic[i].lock);
    const range=initial&&i<20?1:i<60?2:4;
    const sel=()=>Math.floor(random()*(range*2+1))-range;
    let a;
    for(let retry=0;retry<22;retry++){
      const gX=clamp(Math.round(x/100)+sel(),-LIMIT,LIMIT);
      const gZ=clamp(Math.round(z/100)+sel(),-LIMIT,LIMIT);
      const dir=chooseExit(gX,gZ,Math.floor(random()*4),random);
      const [dx,dz]=DIR[dir];
      a={gx:gX+dx,gz:gZ+dz,dir,s:18+random()*63,turn:null,
        speed:3+random()*8,cruise:8.5+random()*8,id:i,variant:i%fleet.length,roll:random()*6};
      lanePose(a);
      if(Math.hypot(a.x-x,a.z-z)<12||Math.hypot(a.x-car.position.x,a.z-car.position.z)<9) continue;
      if(!traffic.some((other,j)=>j!==i&&Math.abs(other.x-a.x)<9&&Math.abs(other.z-a.z)<9)) break;
    }
    traffic[i]=a;
  }
  function placePed(i,x,z,time,initial=false) {
    cancelCrossing(crowd[i],time);
    const range=initial&&i<32?1:i<130?2:3;
    const span=()=>Math.floor(walkRandom()*(range*2+1))-range;
    const gx=clamp(Math.floor(x/100)+span(),-LIMIT,LIMIT-1);
    const gz=clamp(Math.floor(z/100)+span(),-LIMIT,LIMIT-1);
    const inset=9.65+walkRandom()*1.95;
    const a={gx,gz,s:walkRandom()*4*blockSpan(inset),inset,speed:.98+walkRandom()*.72,sign:walkRandom()<.5?1:-1,
      id:i,variant:i%people.length,animationSeed:i,wait:0,nextPause:10+walkRandom()*26,walk:walkRandom()*8,x:0,z:0,yaw:0};
    if(initial&&i>=2&&i<14&&Math.hypot(x,z)<140){
      // Commuters around the subway approach and food stalls.
      a.gx=i%2?-1:0;a.gz=i%3?-1:0;a.s=i%2?65+i:3+i*1.3;
      if(i===2){
        a.gx=-1;a.gz=0;a.sign=1;a.s=blockSpan(inset)-.48;a.firstCrossing=true;
      }
    }
    if(i<2){a.visit=i;a.t=i===0?.05:.72;}
    else sidewalkPose(a);
    crowd[i]=a;
  }
  function airRoute(i,x,z) {
    const lane=Math.floor(random()*6)-3;
    const gx=clamp(Math.round(x/100)+lane,-LIMIT,LIMIT-3);
    const gz=clamp(Math.round(z/100)+Math.floor(random()*6)-3,-LIMIT,LIMIT-3);
    const width=(1+Math.floor(random()*3))*100,depth=(1+Math.floor(random()*3))*100;
    air[i]={x:gx*100,z:gz*100,w:width,d:depth,s:random()*2*(width+depth),
      speed:12+random()*16,h:34+(i%7)*25+random()*9,type:i%5,wait:0};
    if(i===0){Object.assign(air[i],{x:-100,z:0,w:200,d:100,s:76,h:32});}
  }
  const signalBody=kit.make();
  signalBody.rect(0x46505c,0,2.1,0,.14,4.2,.14);
  signalBody.rect(0x18222f,0,3.92,.04,.55,1.36,.28);
  for(let y=0;y<3;y++) signalBody.rect(0x303f46,0,4.32-y*.38,.21,.48,.13,.33);
  const signalBatch=makeBatch(signalBody.finish(),484);
  const signalGlow=[0xff385a,0xffba43,0x6dffb5].map((color,i)=>{
    const b=kit.make();b.part(kit.drum,color,0,4.25-i*.38,.2,.27,.055,.27,Math.PI/2,0,0,true);return makeBatch(b.finish(),484);
  });
  const walkGlyph=kit.make();
  walkGlyph.rect(0x131b26,0,2.53,.13,.52,.72,.27);
  walkGlyph.lamp(0x70f9bf,0,2.72,.278,.105,.105,.034);
  walkGlyph.lamp(0x70f9bf,0,2.55,.279,.083,.187,.034);
  for(const side of [-1,1]){
    walkGlyph.lamp(0x70f9bf,side*.086,2.55,.28,.055,.12,.034,side*.55);
    walkGlyph.lamp(0x70f9bf,side*.069,2.39,.28,.052,.138,.034,side*.55);
  }
  const walkSignal=makeBatch(walkGlyph.finish(),484);
  function drawSignals(x,z,time,q){
    const cx=Math.round(x/100),cz=Math.round(z/100),radius=q<2?1:q===2?2:3;
    for(let ix=Math.max(-LIMIT,cx-radius);ix<=Math.min(LIMIT,cx+radius);ix++)for(let iz=Math.max(-LIMIT,cz-radius);iz<=Math.min(LIMIT,cz+radius);iz++){
      const phase=crosswalks.phase(junctionKey(ix,iz),time);
      for(let d=0;d<4;d++){
        if(!canLeave(ix,iz,(d+2)%4))continue;
        const [dx,dz]=DIR[d];
        const m=pose(ix*100+dz*9.2-dx*8.3,0,iz*100-dx*9.2-dz*8.3,angle(-dx,-dz));
        const t=(time+(d%2)*9)%18;
        instance(signalBatch,m);instance(signalGlow[phase!=='vehicles'?0:t<7?2:t<8.5?1:0],m);
        if(phase==='walk')instance(walkSignal,m);
      }
    }
  }
  function tickTraffic(x,z,time,dt,q,playerY,driving){
    const count=carLimits[q];
    for(let i=count;i<activeCars;i++) if(locks.get(traffic[i]?.lock)===i)locks.delete(traffic[i].lock);
    const grid=new Map(), gridKey=(x,z)=>Math.floor(x/18)+256*Math.floor(z/18);
    for(let i=0;i<count;i++){
      let a=traffic[i];
      if(!a||i>=activeCars||Math.max(Math.abs(a.x-x),Math.abs(a.z-z))>590){
        placeCar(i,x,z,!a);a=traffic[i];
      }
      const key=gridKey(a.x,a.z);
      if(!grid.has(key))grid.set(key,[]);grid.get(key).push(a);
    }
    activeCars=count;
    const occupied=new Set(locks.keys());
    for(let i=0;i<count;i++){
      const {gx,gz,s,dir,turn}=traffic[i];
      if(turn!==null)continue;
      if(s>vehicleHold+.015)occupied.add(junctionKey(gx,gz));
      if(s<19){const [dx,dz]=DIR[dir];occupied.add(junctionKey(gx-dx,gz-dz));}
    }
    function occupyPlayerJunction(x,z,y){
      if(y< -1||y>3)return;
      const gx=Math.round(x/100),gz=Math.round(z/100);
      if(Math.abs(x-gx*100)<18&&Math.abs(z-gz*100)<18)occupied.add(junctionKey(gx,gz));
    }
    occupyPlayerJunction(car.position.x,car.position.z,car.position.y);
    crosswalks.advance(time,occupied);
    function leadGap(a) {
      const dx=Math.sin(a.yaw),dz=Math.cos(a.yaw),cx=Math.floor(a.x/18),cz=Math.floor(a.z/18);
      let gap=Infinity;
      function obstacle(ox,oz,r,w){
        const vx=ox-a.x,vz=oz-a.z, forward=dx*vx+dz*vz;
        if(forward<=0||forward>32||Math.abs(vx*dz-vz*dx)>w) return;
        gap=Math.min(gap,forward-fleet[a.variant].halfLength-r);
      }
      for(let ix=cx-2;ix<=cx+2;ix++) for(let iz=cz-2;iz<=cz+2;iz++){
        const neighbours=grid.get(ix+256*iz);if(!neighbours)continue;
        for(const b of neighbours) if(b!==a) obstacle(b.x,b.z,fleet[b.variant].halfLength,2.05);
      }
      if(Math.abs(car.position.y)<3)obstacle(car.position.x,car.position.z,parked.halfLength,2.2);
      if(playerY>-1&&playerY<3) obstacle(x,z,.45,1.6);
      return gap;
    }
    const drawRadius=[210,280,365,490][q],wheelRadius=[48,68,91,112][q];
    for(let i=0;i<count;i++){
      const a=traffic[i],asset=fleet[a.variant],dist=Math.hypot(a.x-x,a.z-z);
      // Far agents use a staggered 5–10 Hz tick. Aggregate dt keeps their route clocks coherent.
      a.budget=(a.budget||0)+dt;
      const step=dist<105?0:dist<225?.095:.185;
      if(a.budget>=step){
        const elapsed=Math.min(.28,a.budget);a.budget=0;
        const node=junctionKey(a.gx,a.gz),owner=locks.get(node),stopLine=100-STOP;
        const phase=crosswalks.phase(node,time);
        const drivingPhase=phase==='vehicles'?green(a.dir,time):phase==='drain'&&a.s>vehicleHold+.015;
        const permitted=drivingPhase&&(owner===undefined||owner===i);
        const gap=leadGap(a);
        let desired=Math.min(a.cruise,Math.sqrt(Math.max(0,2*4.7*(gap-1.12))));
        if(a.turn===null&&!permitted)desired=Math.min(desired,Math.sqrt(9*Math.max(0,vehicleHold-a.s-.1)));
        if(a.turn!==null) desired=Math.min(desired,8.3);
        a.speed+=clamp(desired-a.speed,-7*elapsed,2.7*elapsed);
        let distance=Math.min(Math.max(0,a.speed*elapsed),Math.max(0,gap-.83));
        if(a.turn===null&&!permitted) distance=Math.min(distance,Math.max(0,vehicleHold-a.s-.09));
        a.s+=distance;a.roll+=distance/asset.r;
        if(a.turn===null&&a.s>=stopLine&&permitted) {
          a.turn=chooseExit(a.gx,a.gz,a.dir,random);a.arc=a.turn===a.dir?2*STOP:Math.PI*.5*(STOP+(a.turn===(a.dir+1)%4?-LANE:LANE));
          a.s-=stopLine;a.lock=node;locks.set(node,i);
        } else if(a.turn!==null&&a.s>=a.arc){
          if(locks.get(a.lock)===i)locks.delete(a.lock);
          const out=a.turn,[dx,dz]=DIR[out];a.s=STOP+a.s-a.arc;a.gx+=dx;a.gz+=dz;a.dir=out;a.turn=null;a.lock=undefined;
        }
        lanePose(a);
        if(!driving&&Math.abs(car.position.y)<2){
          const dx=Math.sin(a.yaw),dz=Math.cos(a.yaw);
          const vx=car.position.x-a.x,vz=car.position.z-a.z;
          const ahead=vx*dx+vz*dz,side=vx*dz-vz*dx,dist=Math.abs(ahead);
          // Pass kerbside vehicles on their inner side while remaining on the carriageway.
          if(dist<23&&Math.abs(side)>.55&&Math.abs(side)<2.6&&Math.abs(Math.cos(a.yaw-car.rotation.y))>.85){
            const t=clamp((23-dist)/10,0,1),shift=-Math.sign(side)*(2.75-Math.abs(side))*t*t*(3-2*t);
            a.x+=dz*shift;a.z-=dx*shift;
          }
        }
      }
      if(dist>drawRadius)continue;
      const m=pose(a.x,.04,a.z,a.yaw);
      instance(dist<wheelRadius?asset.batch:asset.low,m);
      if(dist<wheelRadius){
        for(const [wx,wy,wz] of asset.positions)instance(asset.wheels,joint(m,wx,wy,wz,a.roll));
        lightPool(m,asset.halfWidth,asset.halfLength);
      }
    }
  }


  // Rectangular sidewalk circuits stay between the kerb and the building line.
  const visitors=[{x:0,y:0,z:0},{x:0,y:0,z:0}];
  scene.userData.coronaeDoorVisitors=visitors;
  const residents=createDeepResidents(undergroundVenues);
  const residentPatrons=[];
  let residentCount=0,residentIndoors=0,passagePedestrians=0;
  const visitorRoute=[[-7,-10.6],[0,-10.6],[0,-20.5],[0,-27],[0,-20.5],[0,-10.6],[-7,-10.6]];
  function cancelCrossing(actor,time){
    if(!actor?.cross)return;
    crosswalks.finish(actor.cross.ticket,time);
    actor.s=actor.cross.route.source;
    actor.cross=null;
    sidewalkPose(actor);
  }
  function tickFootRoute(actor,time,step){
    const cross=actor.cross;
    if(cross){
      if(!cross.ticket.allowed)return 0;
      const length=2*actor.inset;
      const distance=Math.min(length-cross.distance,step*Math.max(1.35,actor.speed));
      cross.distance+=distance;
      placeOnCrosswalk(actor,cross.route,cross.distance);
      if(cross.distance>=length){
        crosswalks.finish(cross.ticket,time,true);
        actor.gx=cross.route.gx;
        actor.gz=cross.route.gz;
        actor.s=cross.route.target;
        actor.cross=null;
      }
      return distance;
    }
    if(actor.wait>0){actor.wait=Math.max(0,actor.wait-step);return 0;}
    const span=blockSpan(actor.inset),perimeter=4*span;
    const side=Math.floor(actor.s/span);
    const next=(actor.s+step*actor.speed*actor.sign+perimeter)%perimeter;
    const reachedCorner=side!==Math.floor(next/span);
    if(reachedCorner&&(actor.firstCrossing||walkRandom()<.43)){
      actor.firstCrossing=false;
      const route=crossingAtCorner(actor,side,LIMIT);
      if(route){
        const remaining=actor.sign>0?(side+1)*span-actor.s:actor.s-side*span;
        actor.s=route.source;
        actor.cross={route,ticket:crosswalks.request(route.node,time),distance:0};
        placeOnCrosswalk(actor,route,0);
        return remaining;
      }
    }
    actor.s=next;
    actor.nextPause-=step;
    if(reachedCorner||actor.nextPause<=0){
      actor.wait=reachedCorner?.65+walkRandom()*2.6:1.4+walkRandom()*4;
      actor.nextPause=12+walkRandom()*32;
    }
    sidewalkPose(actor);
    return step*actor.speed;
  }
  function tickCrowd(x,z,time,dt,q) {
    const count=pedLimits[q],drawRadius=[140,180,260,320][q];
    for(let i=count;i<activePeds;i++)cancelCrossing(crowd[i],time);
    for(let i=0;i<count;i++){
      let a=crowd[i];
      if(!a || (i>=2&&Math.max(Math.abs(a.x-x),Math.abs(a.z-z))>450)) {placePed(i,x,z,time,!a);a=crowd[i];}
      const oldDistance=Math.hypot(a.x-x,a.z-z);
      a.budget=(a.budget||0)+dt;
      if(a.budget>=(oldDistance<60?0:.125)){
        const step=Math.min(a.budget,.25);a.budget=0;
        let travelled=0;
        if(i<2){
          const base=i===0?-35:34;
          const segment=Math.min(5,Math.floor(a.t)),frac=a.t-segment;
          const [sx,sz]=visitorRoute[segment], [ex,ez]=visitorRoute[segment+1];
          a.x=base+sx+(ex-sx)*frac;a.z=sz+(ez-sz)*frac;a.yaw=angle(ex-sx,ez-sz);
          if(a.wait>0) a.wait-=step;
          else{
            const length=Math.hypot(ex-sx,ez-sz);
            const remaining=(1-frac)*length;
            travelled=Math.min(step*a.speed,remaining);
            a.t=travelled===remaining?segment+1:a.t+travelled/length;
            if(a.t===3)a.wait=6+i*2;
            if(a.t>=6){a.t=0;a.wait=4;}
          }
          visitors[i].x=a.x;visitors[i].z=a.z;
        }else travelled=tickFootRoute(a,time,step);
        a.walk=advanceGait(a.walk,travelled,people[a.variant].height);
      }
      const distance=Math.hypot(a.x-x,a.z-z);
      if(distance>drawRadius)continue;
      renderPerson(a,a.variant,i<2&&a.z< -15?.074:.011,distance,q,a.wait<=0&&(!a.cross||a.cross.ticket.allowed),time,dt);
    }
    activePeds=count;
  }
  function renderActorShadows(actor,ground,profile,leftGait,rightGait,distance,jointRadius){
    const scale=profile.height;
    const count=projectActorShadows(actor.x,ground,actor.z,scale*1.67,projections);
    const cosActor=Math.cos(actor.yaw),sinActor=Math.sin(actor.yaw);
    for(let i=0;i<count;i++){
      const projection=projections[i];
      const strength=projection.y*(1-T.MathUtils.smoothstep(distance,jointRadius-5,jointRadius));
      if(strength<=.012)continue;
      const projectedLength=Math.hypot(projection.x,projection.z);
      const heading=projectedLength>.06?Math.atan2(-projection.x,-projection.z):actor.yaw;
      const cosShadow=Math.cos(heading),sinShadow=Math.sin(heading);
      const width=.92*scale*profile.wide,length=projectedLength+.81*scale;
      function footUV(gait,side,out){
        const hipX=side*.093*scale*profile.wide,toeZ=(gait.ankleZ+.047)*scale;
        const fractionLift=(gait.ankleY-ankleHeight)/1.67;
        const x=hipX*cosActor+toeZ*sinActor+projection.x*(fractionLift-.49);
        const z=-hipX*sinActor+toeZ*cosActor+projection.z*(fractionLift-.49);
        out.set(.5+(cosShadow*x-sinShadow*z)/width,.5-(sinShadow*x+cosShadow*z)/length);
      }
      footUV(leftGait,-1,leftFoot);footUV(rightGait,1,rightFoot);
      bodyShadowStrength.setX(bodyContacts.count,strength);
      bodyShadowFeet.setXYZW(bodyContacts.count,leftFoot.x,leftFoot.y,rightFoot.x,rightFoot.y);
      instance(bodyContacts,pose(actor.x+projection.x*.49,ground+.001,actor.z+projection.z*.49,
        heading,width,1,length));
    }
  }
  function renderPerson(actor,variant,ground,distance,q,moving,time,dt){
    const limbRadius=[35,52,75,105][q];
    const jointRadius=[13,20,27,35][q];
    const profile=people[variant],parts=wardrobe[profile.id];
    const look=headLooks[profile.headIndex];
    const scale=profile.height;
    const matrix=pose(actor.x,ground,actor.z,actor.yaw,scale*profile.wide,scale,scale);
    if(distance>limbRadius){
      actor.detailedHead=actor.texturedHead=false;
      const body=distantPeople[profile.id];
      instance(look?body.human:body.coarse,matrix);
      if(look)renderFarHead(look,matrix);
      return;
    }
    const weight=T.MathUtils.damp(actor.gaitWeight??0,Number(moving),12,dt);
    actor.gaitWeight=weight;
    const seed=actor.animationSeed;
    const bob=pedestrianBob(actor.walk,time+seed*.51,weight);
    const hipY=.869+bob,shoulderY=1.409;
    const leftGait=sampleGait(actor.walk,-1,hipY,weight),rightGait=sampleGait(actor.walk,1,hipY,weight);
    const swing=Math.sin(actor.walk)*weight;
    const roll=.021*Math.cos(actor.walk)*weight;
    const upper=aroundPivot(matrix,torsoPose,.88,bob,.023*weight+.009*Math.sin(time*1.4+seed),.042*swing,roll);
    const faceRange=[6,9,13,17][q]+(actor.detailedHead?1.4:0);
    const detailed=Boolean(look)&&visibleHeads<[7,10,14,headCapacity][q]&&distance<faceRange;
    const midRange=[15,22,32,43][q]+(actor.texturedHead?2:0);
    const mid=Boolean(look)&&!detailed&&visibleMidHeads<[12,18,26,midCapacity][q]&&distance<midRange;
    actor.detailedHead=detailed;
    actor.texturedHead=detailed||mid;
    instance(profile.batch,upper);
    if(look){
      const face=aroundPivot(upper,headPose,1.478,0,.012*Math.sin(time*1.7+seed),-.037*swing+.027*Math.sin(time*.89+seed),-roll*.67);
      if(actor.texturedHead){
        const model=detailed?look.near:look.mid;
        const blink=pedestrianBlink(time,seed);
        eyelids.morphTargetInfluences[0]=blink;
        model.skin.meshes[0].setMorphAt(model.skin.count,eyelids);
        instance(model.skin,face);instance(model.hair,face);
        const glance=pedestrianGlance(time,seed);
        for(const [eye,[x,y,z]] of look.eyes.entries()){
          if(blink>.89)continue;
          instance(eyeKits.white,joint(face,x,y,z+.001));
          instance(eyeKits.iris,joint(face,x+glance,y,z+.0133));
          instance(eyeKits.pupil,joint(face,x+glance,y,z+.0155));
          if(eye===0&&variant%3===0)
            instance(eyeKits.implant,joint(face,x+glance,y,z+.0148));
        }
        if(detailed)visibleHeads++;
        else visibleMidHeads++;
      }else renderFarHead(look,face);
    }
    for(const side of [-1,1]){
      const hipX=side*.093,shoulderX=side*(profile.species==='human'?.204:.225);
      const gait=side===-1?leftGait:rightGait;
      if(distance>jointRadius){
        const down=hipY-gait.ankleY;
        const lean=Math.atan2(-gait.ankleZ,down);
        instance(parts.leg,joint(matrix,hipX,hipY,0,lean,0,Math.hypot(down,gait.ankleZ)/.779));
        instance(parts.arm,joint(upper,shoulderX,shoulderY,0,gait.shoulderPitch+gait.elbowPitch*.35,side*.06));
        continue;
      }
      instance(parts.upper,joint(matrix,hipX,hipY,0,gait.hipPitch));
      instance(parts.lower,joint(matrix,hipX,gait.kneeY,gait.kneeZ,gait.shinPitch));
      instance(parts.boot,joint(matrix,hipX,gait.ankleY,gait.ankleZ));
      const contact=(1-T.MathUtils.smoothstep(gait.ankleY-ankleHeight,.022,.075))*
        (1-T.MathUtils.smoothstep(distance,jointRadius-4,jointRadius));
      if(contact>0)instance(footContacts,joint(matrix,hipX,.002,gait.ankleZ+.047,0,0,1,Math.sqrt(contact)));
      instance(parts.sleeve,joint(upper,shoulderX,shoulderY,0,gait.shoulderPitch));
      const elbowY=shoulderY-.30*Math.cos(gait.shoulderPitch),elbowZ=-.30*Math.sin(gait.shoulderPitch);
      instance(parts.forearm,joint(upper,shoulderX,elbowY,elbowZ,gait.shoulderPitch+gait.elbowPitch));
    }
    if(projectActorShadows&&distance<jointRadius)
      renderActorShadows(actor,ground,profile,leftGait,rightGait,distance,jointRadius);
  }
  function tickDeepResidents(x,z,time,dt,q){
    const floor=undergroundVenues[0]?.y??-24;
    const count=Math.min(residents.length,residentBudgets[q]);
    residentCount=residentIndoors=0;
    residentPatrons.length=0;
    for(let i=0;i<count;i++){
      const person=residents[i],room=person.room;
      const variant=(i*9+5)%people.length;
      person.walk=advanceGait(person.walk,stepResident(person,dt),people[variant].height);
      if(room){
        person.y=floor;
        residentPatrons.push(person);
        if(Math.abs(person.x-room.x)<room.w*.5&&Math.abs(person.z-room.z)<room.d*.5)residentIndoors++;
      }
      const distance=Math.hypot(person.x-x,person.z-z);
      if(distance>119)continue;
      const ground=onAirStationAisle(person.x,person.z)?airStationAisle.y+.004:floor+.015;
      renderPerson(person,variant,ground,distance,q,person.moving,time,dt);
      residentCount++;
    }
    scene.userData.coronaeDoorVisitors=residentPatrons;
  }
  function tickPassageCrowds(x,z,time,dt,q){
    for(const {centre,people:visitors} of passageCrowds){
      if(Math.hypot(x-centre.x,z-centre.z)>110)continue;
      const count=[6,8,10,10][q];
      for(let index=0;index<count;index++){
        const person=visitors[index],variant=person.variant%people.length;
        const travelled=stepResident(person,dt);
        person.walk=advanceGait(person.walk,travelled,people[variant].height);
        renderPerson(person,variant,.022,Math.hypot(x-person.x,z-person.z),q,person.moving,time,dt);
        passagePedestrians++;
      }
    }
  }
  function skyRoutePose(a,s){
    // Rounded corners keep all low-altitude traffic in the clear space above roads.
    const r=6.5,quarter=Math.PI*r*.5, w=a.w-2*r,d=a.d-2*r,total=2*(w+d)+4*quarter;
    let t=((s%total)+total)%total;
    for(let i=0;i<4;i++){
      const straight=i%2?d:w;
      if(t<straight){
        return i===0?[a.x+r+t,a.z,Math.PI/2]:i===1?[a.x+a.w,a.z+r+t,0]:
          i===2?[a.x+a.w-r-t,a.z+a.d,-Math.PI/2]:[a.x,a.z+a.d-r-t,Math.PI];
      }
      t-=straight;
      if(t<quarter) {
        const theta=(i-1)*Math.PI/2+t/r;
        const cx=a.x+(i<2?a.w-r:r),cz=a.z+(i===1||i===2?a.d-r:r);
        return [cx+r*Math.cos(theta),cz+r*Math.sin(theta),angle(-Math.sin(theta),Math.cos(theta))];
      }
      t-=quarter;
    }
    return [a.x+r,a.z,Math.PI/2];
  }
  function tickAir(x,z,y,time,dt,q) {
    const count=airLimits[q];
    for(let i=0;i<count;i++){
      let a=air[i];
      if(!a||Math.max(Math.abs(a.x+a.w/2-x),Math.abs(a.z+a.d/2-z))>640){airRoute(i,x,z);a=air[i];}
      // Regular cargo dwell intervals let individual craft slow to a hover.
      const cycle=(time+i*9)%59;
      const throttle=i%5===2?clamp(Math.abs(cycle-29)*.37-.42,0,1):1;
      a.s+=dt*a.speed*throttle;
      const [ax,az,yaw]=skyRoutePose(a,a.s);
      const altitude=a.h+Math.sin(a.s*.008+i)*2.1+Math.sin(time*1.1+i)*.18;
      a.audioX=ax;a.audioY=altitude;a.audioZ=az;a.throttle=throttle;
      if(Math.hypot(x-ax,z-az)>630)continue;
      const m=pose(ax,altitude,az,yaw);
      instance(sky[a.type].body,m);
      const pulse=.96+.12*Math.sin(time*7+i);
      local.position.set(0,0,0);local.rotation.set(0,0,0);local.scale.set(1,pulse,1);local.updateMatrix();
      instance(sky[a.type].engine,transform.multiplyMatrices(m,local.matrix));
    }
  }
  function blocked(x,z,r=.4,y=0){
    if(y< -1||y>3.15)return false;
    for(let i=0;i<activeCars;i++){
      const a=traffic[i],dx=x-a.x,dz=z-a.z;
      if(Math.abs(dx)>6+r||Math.abs(dz)>6+r)continue;
      const s=Math.sin(a.yaw),c=Math.cos(a.yaw),asset=fleet[a.variant];
      if(Math.abs(dx*c-dz*s)<asset.halfWidth+r&&Math.abs(dx*s+dz*c)<asset.halfLength+r)return true;
    }
    return false;
  }
  function crossingBlocked(x,z,r,time){
    const gx=Math.round(x/100),gz=Math.round(z/100);
    return Math.abs(x-gx*100)<16+r&&Math.abs(z-gz*100)<16+r&&crosswalks.phase(junctionKey(gx,gz),time)==='walk';
  }
  function resetSurface(time){
    for(let i=0;i<activePeds;i++)cancelCrossing(crowd[i],time);
    crosswalks.clear();
    activeCars=0;activePeds=0;locks.clear();
  }
  function update(x,z,quality,time,dt,playerVehicle=false,y=0){
    const q=qualityIndex(quality),step=clamp(dt,0,.12);
    for(const b of batches)b.count=0;
    visibleHeads=visibleMidHeads=visibleFarHeads=0;
    const above=y>-5;
    residentCount=residentIndoors=passagePedestrians=0;
    scene.userData.coronaeDoorVisitors=above?visitors:residentPatrons;
    if(above) {
      if(Math.hypot(x-car.position.x,z-car.position.z)<110)lightPool(pose(car.position.x,car.position.y,car.position.z,car.rotation.y),parked.halfWidth,parked.halfLength);
      if(y<165){tickTraffic(x,z,time,step,q,y,playerVehicle);tickCrowd(x,z,time,step,q);drawSignals(x,z,time,q);}
      else if(activeCars||activePeds)resetSurface(time);
      if(y<14)tickPassageCrowds(x,z,time,step,q);
      tickAir(x,z,y,time,step,q);
    }else{
      if(activeCars||activePeds)resetSurface(time);
      if(y< -12)tickDeepResidents(x,z,time,step,q);
      else residentPatrons.length=0;
    }
    const dist=Math.hypot(car.position.x-prevX,car.position.z-prevZ);
    if(playerVehicle&&dist<25)playerRoll+=dist/parked.r;
    for(const w of playerWheels)w.rotation.x=playerRoll;
    prevX=car.position.x;prevZ=car.position.z;
    for(const b of batches)for(const mesh of b.meshes) if(mesh){
      mesh.count=b.count;mesh.visible=b.count>0;mesh.instanceMatrix.needsUpdate=true;
    }
    if(bodyContacts.count){bodyShadowStrength.needsUpdate=true;bodyShadowFeet.needsUpdate=true;}
    for(const look of headLooks)for(const {skin} of [look.near,look.mid])
      if(skin.count)skin.meshes[0].morphTexture.needsUpdate=true;
  }
  function dispose(){
    scene.remove(root,car);delete scene.userData.coronaeDoorVisitors;
    const geometries=new Set();const collect=o=>o.traverse(n=>{if(n.geometry)geometries.add(n.geometry);if(n.isInstancedMesh)n.dispose();});
    collect(root);collect(car);for(const g of geometries)g.dispose();surface.dispose();emission.dispose();spillMaterial.dispose();lightMap.dispose();
    shoeShadowMaterial.alphaMap.dispose();shoeShadowMaterial.dispose();
    bodyShadowMaterial.alphaMap.dispose();bodyShadowMaterial.dispose();
    fabric.dispose();
    for(const material of headMaterials)material.dispose();
    for(const {skinMap,hairMap} of headAssets){skinMap.dispose();hairMap.dispose();}
    if(woven!==fabric){
      woven.dispose();
      for(const texture of Object.values(fabricMaps))texture.dispose();
    }
  }
  function audibleVehicles(p,quality){
    if(p.y< -3)return null;
    let road=null, aircraft=null, roadDistance=64**2, airDistance=165**2;
    for(let i=0;i<activeCars;i++){
      const a=traffic[i];
      const d=(a.x-p.x)**2+p.y**2+(a.z-p.z)**2;
      if(d<roadDistance){roadDistance=d;road=a;}
    }
    for(let i=0;i<airLimits[qualityIndex(quality)];i++){
      const a=air[i];
      if(!a)continue;
      const d=(a.audioX-p.x)**2+(a.audioY-p.y)**2+(a.audioZ-p.z)**2;
      if(d<airDistance){airDistance=d;aircraft=a;}
    }
    return {
      road:road&&{x:road.x,y:0,z:road.z,speed:road.speed},
      air:aircraft&&{x:aircraft.audioX,y:aircraft.audioY,z:aircraft.audioZ,speed:aircraft.speed*aircraft.throttle},
    };
  }
  return {update,blocked,crossingBlocked,crosswalkState:crosswalks.state,
    deepState:()=>({visible:residentCount,indoors:residentIndoors}),passageCount:()=>passagePedestrians,
    pedestrianDetail:()=>({looks:headLooks.length,visible:visibleHeads,middle:visibleMidHeads,far:visibleFarHeads,
      woven:Boolean(fabricMaps)}),car,dispose,audibleVehicles};
}
