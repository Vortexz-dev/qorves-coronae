import {createRailService} from './rail.js';
import {beyondEastQuay,cargoCranes,makeHarbour,pier,shoreX} from './harbour.js';
import {createWetRoad} from './wet-road.js';
import {createStreetLights} from './street-lights.js';
import {airStation,buildDeepInfrastructure,deepCeiling,deepFloor} from './deep-infrastructure.js';
import {archiveEntrance,archiveRoom,atArchiveConsole,buildBakisSalonu} from './bakis-salonu.js';
import {createSurveillanceArchive} from './surveillance-archive.js';
import {passageStop,wardPassages} from './ward-passages.js';
import {buildWardStreetKits,opticalCanopyColor} from './ward-street-kit.js';
import {mappedSurface} from './scanned-surfaces.js';
import {elevatedDecks} from './elevated-decks.js';
import {createContactMaterial} from './contact-shadows.js';
/** Public realm, concourses, premises and local vertical transit. All coordinates are metres. */
const baseStops = [
  {name:'Mercek Mahallesi', x:-9, y:0, z:-8},
  {name:'Crown District', x:-17, y:48, z:-19},
  {name:'Corporate District', x:309, y:0, z:105},
  {name:'Middle Levels', x:-17, y:18, z:-19},
  {name:'Ground Levels', x:-308, y:0, z:202},
  {name:'Deepcities', x:17, y:deepFloor, z:-19, lookX:airStation.x, lookZ:airStation.z},
  archiveEntrance,
  {name:'Eastern Quay', x:1126, y:0, z:-34, lookX:1195, lookZ:-34}
];

function roadTexture(T) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  const unit = 10.24;
  c.scale(unit,unit);
  c.translate(50,50);
  c.fillStyle='#45515a'; c.fillRect(-50,-50,100,100);
  for(let i=-50;i<50;i+=2) {
    c.fillStyle='#334149'; c.fillRect(i,-50,.05,100); c.fillRect(-50,i,100,.05);
  }
  let seed=865;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let k=0;k<2;k++) {
    c.rotate(Math.PI/2);
    c.fillStyle='#202b38';c.fillRect(-50,-8.4,100,16.8);
    for(const side of [-1,1]) {
      c.fillStyle='#83969a'; c.fillRect(-50,side*8.35,100,.16);
      for(let i=-50;i<50;i+=3){
        c.fillStyle=rand()>.14?'#879392':'#677475'; c.fillRect(i,side*8.55,2.75,.22);
      }
    }
  }
  for(let k=0;k<4;k++) {
    c.rotate(Math.PI/2);
    c.fillStyle='#ad946b'; c.fillRect(12,-.21,38,.11);c.fillRect(12,.10,38,.11);
    c.fillStyle='#98a5a5'; c.fillRect(13,0.4,.28,7.55);
    for(let i=13;i<50;i+=8) c.fillRect(i,4,3,.14);
    for(let i=-7.7;i<8;i+=1.3) c.fillRect(9,i,2.65,.52);
    for(let i=16;i<51;i+=16){
      c.fillStyle='#172530'; c.fillRect(i,7.45,1.25,.55);
      c.fillStyle='#68797c'; for(let j=0;j<8;j++)c.fillRect(i+.11+j*.14,7.48,.045,.47);
    }
    c.fillStyle='#929e9c';
    c.beginPath();c.moveTo(20,1.8);c.lineTo(22.2,1.15);c.lineTo(22.2,1.57);c.lineTo(25,1.57);c.lineTo(25,2);c.lineTo(22.2,2);c.lineTo(22.2,2.45);c.fill();
    for(let i=0;i<2700;i++) {
      c.fillStyle=rand()>.5?'rgba(139,155,166,.15)':'rgba(0,5,8,.25)';
      c.fillRect(rand()*50,rand()*8,.03+rand()*.5,.04+rand()*.09);
    }
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(23,23);tex.anisotropy=4;
  return tex;
}

function servicePaving(T){
  const cv=document.createElement('canvas');cv.width=cv.height=256;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='#323d44';ctx.fillRect(0,0,256,256);
  for(let row=0;row<4;row++)for(let col=0;col<4;col++){
    const value=45+(row*17+col*11)%19;
    ctx.fillStyle=`rgb(${value},${value+7},${value+11})`;
    ctx.fillRect(col*64+1,row*64+1,63,63);
  }
  let seed=203;
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let i=0;i<6400;i++){
    ctx.fillStyle=next()<.58?'#10192033':'#91a0a119';
    ctx.fillRect(next()*256,next()*256,1+next()*3,1+next()*2);
  }
  ctx.strokeStyle='#252e32';
  ctx.lineWidth=1;
  ctx.strokeRect(0,0,256,256);
  const map=new T.CanvasTexture(cv);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.wrapS=map.wrapT=T.RepeatWrapping;
  return map;
}

export function makeStreets(scene,T,crownTower,surfaces={},scannedProps={}) {
  const group=new T.Group(); group.name='Coronae civic infrastructure'; scene.add(group);
  const stops=[...baseStops,...wardPassages.map(passageStop)];
  const solids=[],doors=[],lifts=[],floors=[],ramps=[],fans=[],rooms=[],undergroundVenues=[],streetProps=[];
  const cube=new T.BoxGeometry(1,1,1), drum=new T.CylinderGeometry(.5,.5,1,16);
  const dummy=new T.Object3D(), packets=new Map(), regions=new Map();
  const materials=new Map(), labels=new Map();
  const paving=roadTexture(T);
  const updateHarbour=makeHarbour(scene,T);
  const ground=new T.Mesh(new T.PlaneGeometry(2300,2300),new T.MeshStandardMaterial({
    map:paving,bumpMap:paving,bumpScale:.034,roughness:.68,metalness:.06,emissive:0x111b24,emissiveIntensity:.30,
    envMap:scene.environment,envMapIntensity:.15,
  }));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.02; ground.receiveShadow=true;group.add(ground);
  const roadReflections=createWetRoad(ground,surfaces);

  const palette={
    steel:['#465966',.54,.65], panel:['#233843',.55,.35], concrete:['#697178',.86,.08],
    dark:['#18232c',.72,.25], brass:['#b18b59',.4,.67], ivory:['#abb6ac',.45,.21],
    wood:['#845d40',.75,.1], brick:['#6c534a',.84,.1], rubber:['#273036',.87,.06], zinc:['#879491',.69,.42],
    sage:['#3c6a5f',.65,.1], rose:['#975759',.53,.29], leaf:['#34635a',.93,.04],
    cyan:[opticalCanopyColor,.31,.14,1.75], opticsCanopy:[opticalCanopyColor,.31,.14,1.75],
    amber:['#ffc878',.36,.1,1.5], red:['#ff6458',.35,.1,1.45],
    pink:['#ff86b9',.38,.1,1.5], white:['#def3ff',.36,.08,1.3], blue:['#79b1f1',.36,.12,1.5],
    lens:['#448f95',.46,.05,.71], lensFrost:['#81b2bc',.51,.03,.76],
  };
  function mat(id) {
    if(!materials.has(id)){
      const [color,roughness,metalness,glow=0]=palette[id];
      materials.set(id,new T.MeshStandardMaterial({color,roughness,metalness,
        emissive:color,emissiveIntensity:glow||.09}));
    }
    return materials.get(id);
  }
  function zone(x,z,y) {
    const layer=y<-4?'deep':y>12?'sky':'street';
    const gx=Math.floor(x/200),gz=Math.floor(z/200),key=layer+':'+gx+':'+gz;
    if(!regions.has(key)){
      const g=new T.Group(); group.add(g);
      regions.set(key,{g,layer,x:gx*200+100,z:gz*200+100});
    }
    return regions.get(key);
  }
  function part(x,y,z,w,h,d,m,geo=cube,ax=0,ay=0,az=0,cast=false) {
    const region=zone(x,z,y);
    const key=region.g.uuid+':'+geo.uuid+':'+m.uuid+':'+cast;
    if(!packets.has(key))packets.set(key,{geo,m,region,cast,matrices:[]});
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(ax,ay,az);dummy.updateMatrix();
    packets.get(key).matrices.push(dummy.matrix.clone());
  }
  function box(x,y,z,w,h,d,m,solid=false,cast=false) {
    part(x,y,z,w,h,d,mat(m),cube,0,0,0,cast);
    if(solid)solids.push({x,z,w,h,d,y});
  }
  function cyl(x,y,z,w,h,d,m,ax=0,az=0) {
    part(x,y,z,w,h,d,mat(m),drum,ax,0,az);
  }
  function panel(x,y,z,w,h,title,small,theme='cyan',rotation=0) {
    const key=[title,small,theme].join('|');
    if(!labels.has(key)) {
      const cv=document.createElement('canvas');cv.width=640;cv.height=160;
      const ctx=cv.getContext('2d');const accent=palette[theme][0];
      ctx.fillStyle='#102029';ctx.fillRect(0,0,640,160);
      ctx.fillStyle=accent;ctx.fillRect(0,0,10,160);ctx.fillRect(24,127,588,2);
      ctx.font='bold 60px Arial';ctx.fillText(title,27,79,587);
      ctx.font='bold 21px monospace';ctx.fillText(small,27,117,555);
      for(let i=0;i<40;i++)ctx.fillRect(435+i*4.3,139,1+(i%3)*.6,9);
      for(let i=0;i<8;i++)ctx.fillRect(24+i*7,142,4,3);
      const map=new T.CanvasTexture(cv); map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      labels.set(key,new T.MeshBasicMaterial({map,toneMapped:false}));
    }
    part(x,y,z,w,h,1,labels.get(key),signPlane,0,rotation,0);
  }
  const signPlane=new T.PlaneGeometry(1,1);
  const contactMaterial=createContactMaterial(T);
  function contact(x,y,z,w,d){
    const spread=Math.min(.9,Math.max(.15,Math.min(w,d)*.56));
    part(x,y+.006,z,w+spread,d+spread,1,contactMaterial,signPlane,-Math.PI/2);
  }
  const pools=new Map();
  const lightFixtures=[], practicals=[];
  function practical(x,y,z,floor,color,intensity,{targetX=x,targetZ=z,angle=Math.PI*.29,shadow=false}={}){
    practicals.push({x,y,z,floor,color,intensity,targetX,targetZ,angle,shadow});
  }
  function lampPool(x,z,w,d,color,y=0) {
    lightFixtures.push({x,y:y+3.2,z,color:palette[color][0],intensity:39});
    if(!pools.has(color)){
      const cv=document.createElement('canvas');cv.width=cv.height=128;
      const ctx=cv.getContext('2d');const g=ctx.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'#ffffff');g.addColorStop(.15,'#898989');g.addColorStop(.55,'#282828');g.addColorStop(1,'#000000');
      ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
      for(let i=0;i<64;i++){
        ctx.fillStyle='rgba(0,0,0,'+(.08+((i*37)%21)*.012)+')';
        ctx.fillRect((i*31)%67,i*2,19+(i*29)%60,.55);
      }
      const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
      pools.set(color,new T.MeshBasicMaterial({map:tex,color:palette[color][0],transparent:true,opacity:.31,
        depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
    }
    part(x,y+.012,z,w,d,1,pools.get(color),signPlane,-Math.PI/2);
  }
  function deck(x,y,z,w,d,finish='steel') {
    box(x,y-.23,z,w,.46,d,finish);floors.push({x,y,z,w,d});
  }
  function safetyRail(x,z,y,len,alongX) {
    const w=alongX?len:.16,d=alongX?.16:len;
    const enclosed=y<-4;
    box(x,y+1.07,z,w,.14,d,'steel',true,enclosed);box(x,y+.56,z,w,.09,d,'brass',false,enclosed);
    for(let s=-len/2+.25;s<len/2;s+=3.7){
      const px=x+(alongX?s:0),pz=z+(alongX?0:s);
      box(px,y+.54,pz,.14,1.08,.14,'steel',false,enclosed);
      if(enclosed){
        box(px,y+.051,pz,.24,.09,.24,'steel',false,true);
        contact(px,y+.008,pz,.24,.24);
      }
    }
  }

  // A repeating service network along the arterials. Decorative instances are
  // batched by spatial region so suburban furniture can leave the render set.
  for(let ix=-11;ix<=11;ix++)for(let iz=-11;iz<=11;iz++){
    for(const side of [-1,1]) {
      const x=100*ix+10*side,z=100*iz+29*side;
      cyl(x,2.8,z,.19,5.6,.19,'steel');box(x-side*.75,5.55,z,1.65,.15,.24,'steel');
      box(x-side*1.2,5.44,z,.8,.08,.26,(ix+iz)%3===0?'amber':'white');
      box(x,1.2,z,.38,1.38,.4,'panel');
      if((ix+iz)%3===0)lampPool(x-side*2,z,9,6,'amber');
      if((ix+iz)%3===0) {
        box(x,1.95,z,.43,.83,.24,'dark');
        box(x,1.98,z+.13,.35,.55,.025,'blue');
      }
    }
  }
  const updateRail=createRailService(T,group);
  // A suspended transit viaduct along one avenue, supported in the median.
  for(let z=-1050;z<=1050;z+=100){
    box(-100,13.5,z,8,.65,100,'steel');
    for(const s of [-1,1]){
      box(-100+s*3.9,14.1,z,.22,.8,100,'panel');
      box(-100+s*2.1,13.92,z,.1,.18,100,'brass');
    }
  }
  for(let z=-1075;z<1100;z+=50) {
    box(-100,6.1,z,1,12.2,1.2,'concrete',true);box(-100,12.7,z,6,.9,1.55,'steel');
  }

  function addDoor(x,y,z,title){
    const panels=[-1,1].map(side=>{
      const panel=new T.Mesh(cube,mat('steel'));
      panel.scale.set(1.98,3.25,.22);
      panel.position.set(x+side,y+1.65,z);
      zone(x,z,y).g.add(panel);
      return panel;
    });
    doors.push({x,y,z,open:false,t:0,panels,title});
  }

  function doorBlocks(door,x,z,y,r,t=door.t){
    return Math.abs(y-door.y)<=2.5&&Math.abs(z-door.z)<=.12+r&&
      Math.abs(Math.abs(x-door.x)-(1+1.94*t))<.99+r;
  }

  function premise(spec){
    const {x,z,y=0,w=19,d=15,title,small,theme,kind,face=1}=spec;
    rooms.push({x,z,y,w,d,title});
    const front=z+face*d/2, back=z-face*d/2, color=kind==='diner'?'brick':kind==='clinic'?'ivory':'panel';
    const signYaw=face===1?0:Math.PI;
    function item(dx,dy,dz,ww,hh,dd,m,solid=false){box(x+dx,y+dy,z+face*dz,ww,hh,dd,m,solid);}
    item(0,.03,0,w,.12,d,'steel');
    item(0,4.4,0,w+.4,.45,d+.6,'panel');item(0,2.2,-d/2,w,4.4,.32,color,true);
    for(const side of [-1,1]){
      item(side*w/2,2.1,0,.32,4.2,d,color,true);
      item(side*(w/4+1),1.1,d/2,w/2-2,2.2,.3,color,true);
      item(side*(w/4+1),3.45,d/2,w/2-2,.24,.3,'steel');
      item(side*(w/4+1),2.6,d/2,w/2-2,.8,.13,'dark',true);
      item(side*(w/4+1),2.62,d/2+.08,w/2-2,.055,.05,theme);
      item(side*(w*.32),3.95,0,.13,.12,d-2,'white');
      for(let i=0;i<3;i++)item(side*(w*.34)+i*.4,4.72,-d*.22,1,.3,2,'steel');
    }
    item(0,4.09,d/2+.65,w+1,.25,1.75,'dark');
    item(0,3.92,d/2+1.42,w+.8,.09,.12,theme);
    panel(x,y+4.82,front+face*.24,w*.69,1.3,title,small,theme,signYaw);
    lampPool(x,front+face*2.28,w*.95,8,theme,y+.025);
    panel(x,y+2.54,back+face*.19,w*.44,1.89,kind==='clinic'?'NEURAL OPTICS':kind==='diner'?'ARASAKA':'SERVICE',small,theme,signYaw);
    addDoor(x,y,front,title);
    if(kind==='clinic'){
      for(const side of [-1,1]){
        item(side*w*.32,.82,-.7,2.35,.38,4.05,'ivory',true);
        item(side*w*.32,.39,-.7,.85,.8,1.8,'steel');
        item(side*w*.32,1.15,-2.15,2.18,.29,.97,'sage');item(side*w*.32+1.5,1.6,-2.35,.55,3.2,.55,'panel',true);
        item(side*w*.32+.93,3.17,-2.35,1.65,.24,.53,theme);
      }
    } else if(kind==='diner'||kind==='lounge'){
      for(let i=0;i<3;i++){
        const dz=-d*.27+i*d*.24;
        item(-w*.31,.48,dz,2.7,.66,1.1,'rose',true);item(-w*.38,.88,dz,.35,.95,1.15,'wood');
        item(-w*.17,.85,dz,1.38,.16,1.18,'brass',true);item(-w*.17,.43,dz,.27,.8,.27,'steel');
      }
      item(w*.29,.61,-.65,2.42,1.22,d*.58,'wood',true);item(w*.29,1.29,-.65,2.63,.16,d*.6,'brass');
      for(let i=0;i<6;i++)item(w*.29+.33,1.56,-3+i*.83,.31,.44,.32,i%2?'ivory':'sage');
    } else {
      for(let i=0;i<3;i++) {
        item(-w*.32,1.08,-d*.28+i*2.8,2.7,2.15,1.42,'steel',true);
        item(-w*.32,1.45,-d*.28+i*2.8+.73,2.33,.66,.06,theme);
      }
      item(w*.28,.65,-2,2.32,1.3,4.9,'dark',true);item(w*.28,1.4,-2,2.56,.2,5.1,'ivory');
      for(let j=0;j<4;j++)item(w*.28,1.69,-3.7+j*.95,.67,.4,.77,'panel');
    }
    for(let i=0;i<4;i++){item(-w/2+.8+i*1.05,3.65,-d/2+.32,.76,.21,.25,'brass');}
  }
  premise({x:-35,z:-30,title:'MERCEK',small:'EMTEKK   /   OPTICAL CLINIC',theme:'cyan',kind:'clinic'});
  premise({x:34,z:-30,title:'GECE SERVİSİ',small:'ARASAKA   /   SYNTHETIC FOOD',theme:'amber',kind:'diner'});
  premise({x:-36,z:33,title:'KIRIK FREKANS',small:'AFTER HOURS   /   LISTENING ROOM',theme:'pink',kind:'lounge',face:-1});
  premise({x:-64,z:38,title:'YÜK İSKELESİ',small:'MUNICIPAL FREIGHT   /   SERVICE',theme:'amber',kind:'service',face:-1});
  premise({x:-64,z:-62,title:'HÜR LİMAN',small:'CREDIT DESK   /   CONTRACTS',theme:'blue',kind:'office'});
  premise({x:67,z:-59,title:'HAT BAKIM',small:'CORONAE   /   TRANSIT WORKSHOP',theme:'red',kind:'service'});
  premise({x:1129,z:32,w:21,d:15,title:'YÜK BEYANI',small:'CORONAE PORT   /   FREIGHT INSPECTION',theme:'amber',kind:'service',face:-1});
  // The seawall extends beyond the original street grid. Only the pier opens onto the water.
  for(let z=-1100;z<=1100;z+=100){
    box(shoreX-.7,-1.54,z,1.4,3.06,100,'concrete');
    box(shoreX-1.95,.035,z,.31,.07,100,'amber');
    for(const offset of [-30,30]){
      if(z+offset>pier.north&&z+offset<pier.south)continue;
      const quayZ=z+offset;
      cyl(shoreX-3,.45,quayZ,.57,.90,.53,'steel');
      box(shoreX-3,.72,quayZ,.78,.18,.21,'brass');
    }
    if(z!==0)safetyRail(shoreX-2,z,0,100,false);
  }
  for(const [a,b] of [[-50,pier.north],[pier.south,50]])
    safetyRail(shoreX-2,(a+b)/2,0,b-a,false);

  const pierLength=pier.east-pier.west,pierMidX=(pier.west+pier.east)/2;
  const pierWidth=pier.south-pier.north,pierMidZ=(pier.north+pier.south)/2;
  box(pierMidX,-.55,pierMidZ,pierLength,1.1,pierWidth,'concrete');
  box(pierMidX,-1.53,pierMidZ,pierLength-.6,.8,pierWidth-.8,'steel');
  const quayDecks=new T.Group(),pavingMap=servicePaving(T),quayMaterials=[];
  group.add(quayDecks);
  function quayDeck(x,z,width,depth,y){
    const map=pavingMap.clone();
    map.repeat.set(width/8,depth/8);
    const material=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.045,roughness:.43,metalness:.29});
    quayMaterials.push(material);
    const surface=new T.Mesh(new T.PlaneGeometry(width,depth),material);
    surface.position.set(x,y,z);surface.rotation.x=-Math.PI/2;surface.receiveShadow=true;quayDecks.add(surface);
  }
  const quayWest=1109;
  quayDeck((quayWest+shoreX)/2,0,shoreX-quayWest,2300,-.012);
  quayDeck(pierMidX,pierMidZ,pierLength,pierWidth,.006);
  pavingMap.dispose();
  for(let x=pier.west+3;x<pier.east-3;x+=3){
    box(x,.014,pierMidZ-2.3,1.8,.013,.08,'amber');
    box(x,.014,pierMidZ+2.3,1.8,.013,.08,'amber');
  }
  safetyRail(pierMidX,pier.north+1,0,pierLength,true);
  safetyRail(pierMidX,pier.south-1,0,pierLength,true);
  safetyRail(pier.east-2,pierMidZ,0,pierWidth-2,false);
  for(let x=pier.west+7;x<pier.east;x+=8){
    for(const z of [pier.north+1.15,pier.south-1.15]){
      cyl(x,-2.1,z,1.04,4.2,1.04,'steel');
      box(x,.05,z,.75,.1,.21,'amber');
    }
  }
  for(const {x,z,span} of cargoCranes){
    for(const side of [-1,1]){
      const foot=x+side*span*.5;
      for(const rail of [-1,1]){
        box(foot,.34,z+rail*1.56,1.62,.68,1.46,'dark',true);
        box(foot,6.85,z+rail*1.56,.58,13.32,.56,'panel',true);
        box(foot,3.22,z+rail*1.56,.62,.23,.58,'amber');
      }
      box(foot,11.15,z,.61,.35,3.6,'steel');
      box(foot,14.45,z,.52,1.12,.54,'panel');
      box(foot,15.09,z,.26,.16,.26,'red');
    }
    for(const side of [-1,1])
      box(x,13.27,z+side*1.03,span+1,.44,.32,'steel');
    box(x,14.04,z,span+1,.30,.37,'panel');
    for(let offset=-span*.5+.6;offset<span*.5;offset+=1.2)
      box(x+offset,13.68,z,.16,.72,.20,'steel');
  }
  for(const [x,z,label] of [[1124,-53,'DOĞU RIHTIMI'],[1144,-40,'İSKELE 01']]){
    box(x,1.16,z,.22,2.32,.24,'steel',true);
    box(x,2.98,z,.28,1.51,5.55,'panel');
    panel(x-.15,2.98,z,5.4,1.40,label,'CORONAE PORT   /   EASTERN QUAY','amber',-Math.PI/2);
    lampPool(x,z,9,6,'amber');
  }
  for(const z of [-93,-69,-16,17,57,78]){
    box(1144,.22,z,1.38,.44,1.35,'dark',true);
    cyl(1144,2.0,z,.15,3.62,.15,'steel');
    box(1143.54,3.8,z,1.18,.18,.25,'steel');
    box(1143.27,3.67,z,.64,.09,.2,'amber');
    lampPool(1143,z,10,8,'amber');
  }
  for(const [x,z,colour] of [[1128,-87,'brick'],[1132,-96,'panel'],[1134,15,'sage'],[1127,49,'panel']]){
    box(x,1.39,z,3.02,2.78,7.3,colour,true);
    for(const side of [-1,1]){
      box(x+side*1.53,2.62,z,.13,.19,7.38,'steel');
      for(let offset=-3.1;offset<3.5;offset+=.54)
        box(x+side*1.53,1.39,z+offset,.10,2.46,.13,'dark');
    }
  }
  // Mercek's public optical concourse occupies the west approach to the pyramid.
  // Keep furnishings east of the sidewalk and reserve the centre for pedestrians.
  for(const z of [20,37,71]){
    part(18.5,.006,z,11,17,1,mat('dark'),signPlane,-Math.PI/2);
    for(const x of [13.4,23.6]){
      part(x,.016,z,.14,15.5,1,mat('brass'),signPlane,-Math.PI/2);
      for(const offset of [-5,0,5])
        box(x,.018,z+offset,.13,.025,1.35,'cyan');
    }
  }
  const pavingMark=document.createElement('canvas');
  pavingMark.width=pavingMark.height=256;
  const mark=pavingMark.getContext('2d');
  mark.translate(128,128);
  mark.strokeStyle='#70b4b1';
  mark.lineWidth=2;
  for(const radius of [31,53,91]){
    mark.beginPath();mark.arc(0,0,radius,0,2*Math.PI);mark.stroke();
  }
  mark.beginPath();mark.moveTo(-111,0);
  mark.quadraticCurveTo(0,-93,111,0);
  mark.quadraticCurveTo(0,93,-111,0);
  mark.stroke();
  const pavingInk=new T.CanvasTexture(pavingMark);
  pavingInk.colorSpace=T.SRGBColorSpace;pavingInk.anisotropy=4;
  const wayfinding=new T.MeshBasicMaterial({map:pavingInk,transparent:true,opacity:.68,depthWrite:false});
  for(const z of [20,37,71])part(18.7,.019,z,6.8,6.8,1,wayfinding,signPlane,-Math.PI/2);
  for(const [z,theme] of [[20,'cyan'],[38,'amber'],[67,'cyan']]){
    const x=14.75;
    for(const end of [-1,1]){
      const foot=z+end*1.23;
      box(x,.032,foot,1.28,.064,.31,'dark',false,true);
      box(x,.246,foot,.81,.43,.19,'steel',false,true);
      part(x+.43,.66,foot,.12,.82,.14,mat('steel'),cube,0,0,-.14,true);
      contact(x,.004,foot,1.28,.31);
      for(const side of [-1,1])cyl(x+side*.49,.071,foot,.094,.022,.094,'brass');
    }
    box(x,.435,z,1.36,.14,3.6,'dark',true,true);
    for(let slat=0;slat<7;slat++){
      box(x-.56+slat*.18,.52,z,.164,.05,3.42,'panel',false,true);
    }
    for(const band of [0,1,2]){
      box(x+.461+band*.023,.68+band*.146,z,.065,.132,3.34,'panel',true,true);
    }
    box(x-.659,.451,z,.051,.048,3.12,'steel');
    box(x-.683,.443,z,.018,.020,2.91,theme);
  }
  for(const z of [25,70]){
    const x=23;
    box(x,.25,z,1.75,.5,2.2,'dark',true,true);
    box(x,1.11,z,.56,1.32,.72,'steel',true,true);
    box(x,2.55,z,.54,1.65,3.3,'panel',true,true);
    box(x-.29,3.42,z,.08,.10,3.33,'cyan');
    panel(x-.28,2.57,z,3.09,1.33,'EMTEKK','ALGI DENETİMDİR   /   PERCEPTION IS CONTROL','cyan',-Math.PI/2);
    panel(x+.28,2.57,z,3.09,1.33,'MERCEK','IMPLANTS   /   PERCEPTION SALONS','cyan',Math.PI/2);
    contact(x,.004,z,1.75,2.2);
    practical(x-.35,3.36,z,0,0x81d0dd,46,{targetX:x-1.75});
  }
  for(const z of [13,46,74]){
    const x=13.55;
    box(x,.16,z,.57,.32,.57,'dark',true,true);
    cyl(x,1.65,z,.19,3.02,.19,'steel');
    box(x+.32,3.09,z,.82,.18,.22,'panel');
    box(x+.68,3.05,z,.27,.21,.28,'steel');
    box(x+.83,3.05,z,.055,.14,.17,'cyan');
    contact(x,.004,z,.57,.57);
  }
  // Outer wards announce themselves along the actual pedestrian approach.
  for(const ward of [
    {x:311,z:122,dir:-1,name:'SÖZLEŞME',sub:'HÜR LİMAN   /   CONTRACT EXCHANGE',theme:'blue'},
    {x:-311,z:225,dir:1,name:'ALT PAZAR',sub:'GROUND LEVELS   /   MARKET STREET',theme:'amber'}
  ]){
    const {x,z,dir,name,sub,theme}=ward;
    for(let i=0;i<4;i++){
      const vz=z+12*i;
      box(x,.13,vz,3.8,.26,8.2,'concrete');
      box(x,3.04,vz,4.4,.25,8.7,'steel');
      box(x+dir*2,2.88,vz,.14,.12,8.5,theme);
      for(const edge of [-1,1])box(x-dir*1.8,1.54,vz+edge*3.8,.24,3.08,.24,'steel',true);
      box(x-dir*1.65,1.46,vz,.2,2.58,5.8,'panel',true);
      if(i%2===0) {
        panel(x-dir*1.52,1.78,vz,4.9,1.23,name,sub,theme,dir*Math.PI/2);
        box(x-dir*1.16,.56,vz,.73,.29,3.9,'wood',true);
      } else {
        for(let j=0;j<4;j++){
          box(x-dir*1.45,1.53,vz-2.1+j*1.38,.36,2.1,1.12,'steel');
          box(x-dir*1.23,1.67,vz-2.1+j*1.38,.09,.73,.8,theme);
        }
      }
    }
  }
  const laneTexture=servicePaving(T),laneMaterials=[];
  buildWardStreetKits({box,cyl,panel,practical,contact,fixture(kind,x,y,z,yaw,scale){
    const source=scannedProps[kind];
    if(!source)return;
    const prop=source.clone();
    prop.position.set(x,y,z);
    prop.rotation.y=yaw;
    prop.scale.setScalar(scale);
    prop.traverse(mesh=>{if(mesh.isMesh){mesh.castShadow=true;mesh.receiveShadow=true;}});
    zone(x,z,y).g.add(prop);
    streetProps.push(prop);
    if(kind==='cabinet'){
      const bounds=new T.Box3().setFromObject(prop),centre=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
      solids.push({x:centre.x,y:centre.y,z:centre.z,w:size.x,h:size.y,d:size.z});
      contact(centre.x,.012,centre.z,size.x,size.z);
    }
  },paving(ward,x,z,w,d){
    const map=laneTexture.clone();
    map.repeat.set(w/4,d/4);
    const color={market:0x998176,optics:0x749296,contracts:0x929da4}[ward.id];
    const scanned=mappedSurface(T,ward.id==='market'?surfaces.concrete:surfaces.paving,w,d);
    const material=new T.MeshStandardMaterial({map,bumpMap:scanned.map?null:map,bumpScale:.028,
      color:scanned.map?0x9ca8ab:color,...scanned,
      roughness:.64,metalness:.13,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    laneMaterials.push(material);
    part(x,.012,z,w,d,1,material,signPlane,-Math.PI/2);
  }});
  // Covered market awnings and reference-distance lighting around the Eye.
  for(let i=0;i<6;i++){
    const x=-75+i*10,z=14;
    box(x,2.95,z,6.8,.2,3,'steel');box(x,2.78,z-1.55,6.8,.22,.1,i%2?'amber':'pink');
    for(const s of [-1,1])box(x+s*3.2,1.4,z+.9,.15,2.8,.15,'brass',true);
    box(x,.56,z,4.9,1.12,1.28,'wood',true);
    for(let j=0;j<3;j++)box(x-1.51+j*1.4,1.26,z,.88,.34,.77,j%2?'sage':'rose');
  }
  const spineX=-16,spineZ=-16;
  for(const h of [18,48]) {
    for(const [x,z,w,d,finish] of elevatedDecks(h))deck(x,h,z,w,d,finish);
    for(const side of [-1,1]){
      for(const [a,b] of [[-84,-56],[-44,-22],[-10,17],[31,75]])
        safetyRail(spineX+side*3,(a+b)/2,h,b-a,false);
      for(const [a,b] of [[-84,-57],[-42,-22],[-10,17],[31,75]])
        safetyRail((a+b)/2,spineZ+side*3,h,b-a,true);
    }
    for(const s of [-1,1])safetyRail(-50,81+s*2.5,h,58,true);
    for(let i=0;i<8;i++){
      const v=-77+i*21;
      for(const s of [-1,1]){
        box(spineX+s*2.78,h+.025,v,.15,.07,9,h===18?'cyan':'amber');
        box(v,h+.025,spineZ+s*2.78,9,.07,.15,h===18?'cyan':'amber');
      }
    }
    for(const [x,z] of [[-16,24],[27,-16],[-16,-56],[-56,-16]]){
      box(x,h+3.6,z,7,.29,5,'steel');
      for(const s of [-1,1])box(x+s*3.4,h+1.72,z+2.3,.17,3.44,.17,'brass',true);
      box(x,h+3.4,z,5,.12,.26,'white');
    }
  }
  // Shallow access ramp to the mid concourse, plus a short stepped approach.
  const ramp={x:-84,z0:-7,z1:79,y0:0,y1:18,w:4.8};ramps.push(ramp);
  const steps={x:-89,z0:7,z1:79,y0:0,y1:18,w:3.1,n:108};ramps.push(steps);
  for(let i=0;i<steps.n;i++){
    const depth=(steps.z1-steps.z0)/steps.n,top=(i+1)*steps.y1/steps.n;
    box(steps.x,top-.12,steps.z0+(i+.5)*depth,steps.w,.24,depth,'concrete');
    if(i%6===0)box(steps.x,top+.009,steps.z0+(i+.12)*depth,steps.w-.16,.018,.08,'amber');
  }
  const incline=Math.atan2(ramp.y1,ramp.z1-ramp.z0);
  part(ramp.x,8.84,36,4.8,.32,Math.hypot(86,18),mat('steel'),cube,-incline);
  for(const side of [-1,1]) {
    part(-84+side*2.35,9.99,36,.13,.15,Math.hypot(86,18),mat('brass'),cube,-incline);
    for(let i=0;i<=14;i++){
      const fraction=i/14;box(-84+side*2.35,.5+18*fraction,-7+86*fraction,.12,1,.12,'steel');
    }
  }
  premise({x:-56,z:-19,y:18,w:19,d:12,title:'AKTARMA',small:'MIDDLE LEVELS   /   TRANSFER HALL',theme:'blue',kind:'office'});
  premise({x:-56,z:-19,y:48,w:19,d:12,title:'TAÇ TERASI',small:'CROWN DISTRICT   /   OBSERVATION LOUNGE',theme:'amber',kind:'lounge'});
  for(let i=0;i<8;i++){
    const x=34+i*5.3;
    box(x,48.28,-18.2,2.8,.56,.97,'ivory',true);cyl(x,49.04,-18.2,1.08,1.25,.75,'leaf');
  }
  for(const [x,z] of [[-16,-74],[-16,67],[-16,0],[-56,-16],[63,-16],[30,-16]]){
    for(const side of [-1,1])box(x+side*2.25,23.8,z,.55,47.6,.68,'steel',true);
    for(let h=7;h<48;h+=7)box(x,h,z,5,.32,.79,'brass');
  }
  // A compact but continuous underground district. The surface is one-sided,
  // and its structural ceiling covers all navigable underground space.
  const deep=deepFloor;
  deck(0,deep,0,180,180,'concrete');
  const deepPaving=servicePaving(T);
  deepPaving.repeat.set(22.5,22.5);
  const scannedConcrete=mappedSurface(T,surfaces.concrete,180,180,{normalStrength:.64});
  const deepFinish=new T.MeshStandardMaterial({
    map:deepPaving,bumpMap:scannedConcrete.map?null:deepPaving,bumpScale:.055,color:0xa5b5b4,...scannedConcrete,
    roughness:.76,metalness:.22,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  });
  part(0,deep+.008,0,180,180,1,deepFinish,signPlane,-Math.PI/2);
  const grip=deepPaving.clone();grip.repeat.set(1.6,11);
  const gripMaterials=new Map();
  function gripPlate(x,y,z,w,d,matte=false){
    const key=`${w}:${d}:${matte}`;
    if(!gripMaterials.has(key)){
      const plates=mappedSurface(T,surfaces.steel,w,d,{metal:true});
      const material=new T.MeshStandardMaterial({map:grip,bumpMap:plates.map?null:grip,bumpScale:.032,
        color:0x9ca8ad,roughness:.81,metalness:.68,...plates});
      if(matte)material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor = mix(0.57, 0.90, roughnessFactor);
        `);
      };
      gripMaterials.set(key,material);
    }
    part(x,y,z,w,d,1,gripMaterials.get(key),signPlane,-Math.PI/2);
  }
  box(0,deepCeiling.y,0,181,deepCeiling.h,181,'dark');
  for(const s of [-1,1]){
    box(s*90,-20,0,.8,8,180,'concrete',true);box(0,-20,s*90,180,8,.8,'concrete',true);
  }
  for(let i=-80;i<=80;i+=20){
    box(0,-16.72,i,180,.85,.75,'steel');
    for(const s of [-1,1]){
      box(s*82,-20,i,1.4,8,2,'steel',true);
      box(s*64,-17.35,i,19,.12,.19,'amber');
      box(s*23,-17.35,i,14,.12,.2,'cyan');
    }
  }
  for(const x of [-77,-70,-31,-27,30,32,73]) {
    cyl(x,-17.8,0,1.05,175,1.05,'brass',Math.PI/2);
    for(let z=-80;z<=80;z+=12)cyl(x,-17.8,z,1.2,.18,1.2,'steel',Math.PI/2);
  }
  for(const z of [-58,0,57]){
    box(0,deep+.035,z,171,.07,6.5,'dark');
    for(const side of [-1,1])box(0,deep+.085,z+side*3.25,171,.09,.11,'amber');
  }
  for(const [x,z,title,label,theme] of [
    [5,-11,'DERİNŞEHİR','LIFT CONCOURSE   /   COMMON LEVEL','cyan'],
    [-42,12,'KOĞUŞ 08','RESIDENTIAL   /   COMMON ROOM','blue'],
    [40,12,'MERCEK SERVİS','OPTICAL REPAIR   /   PUBLIC COUNTER','cyan'],
    [-42,-13,'SENTEZ MUTFAĞI','ARASAKA   /   FOOD DISPENSARY','amber'],
    [40,-13,'DEVİR DAİRESİ','MILISAN   /   AIR CIRCULATION','amber'],
  ]){
    const sy=deep+5.05;
    box(x,sy,z,7.82,1.35,.49,'steel');
    for(const side of [-1,1]){
      box(x+side*2.83,sy+1,z,.10,1.41,.11,'steel');
      box(x+side*3.83,sy,z,.17,1.33,.50,theme);
    }
    panel(x,sy,z+.254,7.49,1.17,title,label,theme);
    panel(x,sy,z-.254,7.49,1.17,title,label,theme,Math.PI);
    lampPool(x,z,18,13,theme,deep+.095);
  }
  for(const x of [-56,-36,-16,4,24,44,64]){
    for(const side of [-1,1]){
      box(x,-17.5,side*6.1,4.7,.29,1.14,'panel');
      box(x,-17.68,side*6.1,3.70,.085,.20,x%3===0?'amber':'cyan');
      box(x,-17.87,side*6.1,.18,.16,1.31,'steel');
      for(const end of [-1,1])box(x+end*1.72,-17.80,side*6.1,.17,.16,1.31,'brass');
    }
    for(const side of [-1,1])for(let dash=0;dash<4;dash++)
      box(x+dash*.53,deep+.031,side*4.9,.32,.034,.08,side<0?'brass':'sage');
  }
  for(const side of [-1,1])for(let i=0;i<8;i++){
    const z=-66+i*17, x=side*86;
    for(let level=0;level<2;level++){
      const h=deep+1.5+3.15*level;
      box(x,h,z,5.2,2.95,12.8,'panel',true);
      box(x-side*2.72,h-1.29,z,.55,.27,13.1,'steel');
      for(let b=0;b<4;b++){
        box(x-side*2.65,h+.14,z-4.45+b*2.9,.14,.91,1.91,'dark');
        box(x-side*2.73,h+.14,z-4.45+b*2.9,.06,.57,1.5,(i+b+level)%3?'amber':'blue');
      }
    }
  }
  for(const spec of [
    [-51,-28,'SENTEZ MUTFAĞI','ARASAKA   /   FOOD DISPENSARY','diner','amber'],
    [51,-28,'DEVİR DAİRESİ','MILISAN   /   AIR CIRCULATION','service','red'],
    [-50,30,'KOĞUŞ 08','RESIDENTIAL   /   COMMON ROOM','lounge','blue'],
    [52,31,'MERCEK SERVİS','EMTEKK   /   OPTICAL REPAIR','clinic','cyan']
  ]){
    const [x,z,title,small,kind,theme]=spec;
    const venue={x,z,y:deep,w:24,d:17,title};
    premise({...venue,small,kind,theme,face:z>0?-1:1});
    undergroundVenues.push(venue);
  }
  for(let i=0;i<5;i++){
    const x=-56+i*25;
    cyl(x,-21.1,73,6.2,5.6,6.2,'steel');
    for(const h of [-23.3,-21.5,-19.1])cyl(x,h,73,6.5,.18,6.5,h===-21.5?'cyan':'brass');
    solids.push({x,z:73,y:-21.1,w:6.2,h:5.6,d:6.2});
    box(x,-21,69.8,1.1,1.35,.2,'panel');box(x,-20.91,69.67,.76,.57,.08,'amber');
  }
  function rotor(x,y,z,r,yaw,speed,finish='steel'){
    const frame=new T.Group(),hub=new T.Group();
    frame.position.set(x,y,z);frame.rotation.y=yaw;frame.add(hub);zone(x,z,y).g.add(frame);
    for(let i=0;i<6;i++){
      const angle=i*Math.PI/3;
      const blade=new T.Mesh(cube,mat(finish));
      blade.scale.set(r*.28,r*.55,.09);blade.rotation.z=angle-.3;
      blade.position.set(-Math.sin(angle)*r*.56,Math.cos(angle)*r*.56,0);hub.add(blade);
    }
    const core=new T.Mesh(drum,mat('brass'));
    core.rotation.x=Math.PI/2;core.scale.set(r*.63,.14,r*.63);hub.add(core);
    fans.push({hub,speed});
  }
  for(let i=0;i<4;i++){
    const x=-22+i*14;
    cyl(x,-19.2,87.4,5.2,1.1,5.2,'dark',Math.PI/2);
    rotor(x,-19.2,86.75,2.21,Math.PI,-(.95+i*.12));
  }
  buildDeepInfrastructure({box,cyl,panel,lampPool,practical,contact,safetyRail,rotor,gripPlate});
  rooms.push(airStation);
  const archive=createSurveillanceArchive(T);
  const smokedGlass=new T.MeshStandardMaterial({color:0x459993,opacity:.22,transparent:true,
    depthWrite:false,roughness:.29,metalness:.08});
  buildBakisSalonu({box,cyl,panel,lampPool,addDoor,gripPlate,
    display(x,y,z,w,h){part(x,y,z,w,h,1,archive.material,signPlane);},
    glaze(x,y,z,w,h,d){
      part(x,y,z,w,h,d,smokedGlass);
      solids.push({x,y,z,w,h,d});
    },
  });
  rooms.push(archiveRoom);

  function lift(x,z,levels,names,theme,{speed=9,express=false,raisedLanding=false}={}){
    const car=new T.Group();car.position.set(x,levels[0],z);group.add(car);
    const frame=(dx,h,dz,w,hh,d,m)=>{
      const piece=new T.Mesh(cube,mat(m));piece.position.set(dx,h,dz);piece.scale.set(w,hh,d);car.add(piece);
    };
    frame(0,-.13,0,3.87,.22,3.9,'dark');
    for(const side of [-1,1]){
      frame(side*1.86,1,0,.07,.08,3.72,'brass');
      frame(side*1.86,1.04,-1.79,.09,2.08,.09,theme);
    }
    frame(0,1.02,-1.83,3.8,.09,.09,'brass');
    lifts.push({x,z,levels,names,car,speed,express});
    for(let i=0;i<levels.length;i++) {
      const h=levels[i];
      if(raisedLanding&&h>0)box(x,h+.009,z,4.4,.018,4.4,'dark');
      else deck(x,h,z,4.4,4.4,'dark');
      for(const side of [-1,1]){
        box(x+side*2.12,h+1.4,z,.2,2.8,4.25,'panel',true);
        box(x+side*1.98,h+1.31,z+1.78,.08,2.4,.1,theme);
      }
      box(x,h+1.4,z-2.1,4.35,2.8,.2,'panel',true);
      box(x,h+3.18,z+2.05,4.46,.25,.36,'steel');
      panel(x,h+3.24,z+2.26,4.24,1.03,express?'CROWN EXPRESS':'LIFT',names[(i+1)%levels.length],theme);
      box(x+1.54,h+1.13,z+2.18,.45,.94,.17,'dark');
      box(x+1.54,h+1.28,z+2.3,.26,.29,.045,theme);
    }
    const mid=(levels[0]+levels[levels.length-1])/2,height=levels[levels.length-1]-levels[0];
    for(const s of [-1,1])box(x+s*2.17,mid,z-2.28,.25,height,.24,'steel',true);
  }
  lift(-16,-19,[0,18,48],['Mercek Mahallesi','Middle Levels','Crown District'],'cyan',{raisedLanding:true});
  lift(17,-19,[deepFloor,0],['Deepcities','Mercek Mahallesi'],'amber');

  if(crownTower){
    const {x,z,h,d}=crownTower;
    const roof=Math.ceil(h)+4;
    const liftZ=z+d*.5+5.5;
    const rear=z-18, front=liftZ+12, deckCentre=(rear+front)*.5, depth=front-rear;
    const width=45;
    stops.push({name:'Crown Express',x,y:0,z:liftZ+1,lookX:x,lookZ:liftZ+15});
    lift(x,liftZ,[0,roof],['Crown Express','Crown Observatory'],'amber',{speed:160,express:true});
    box(x,roof-2.30,z,22,4.15,21,'steel');
    box(x,roof-.83,deckCentre,width-.4,1.27,depth-.55,'panel');
    deck(x,roof,deckCentre,width,depth,'steel');
    const roofPaving=servicePaving(T);
    roofPaving.repeat.set(width/7,depth/7);
    const canopyFloor=new T.MeshStandardMaterial({map:roofPaving,bumpMap:roofPaving,
      bumpScale:.028,roughness:.63,metalness:.22});
    part(x,roof+.005,deckCentre,width-.4,depth-.4,1,canopyFloor,signPlane,-Math.PI/2);
    const windscreen=new T.MeshPhysicalMaterial({color:0x7ea9ac,metalness:.23,roughness:.19,
      transparent:true,opacity:.12,depthWrite:false});
    for(const side of [-1,1]){
      const sx=x+side*(width*.5-.28);
      const sz=deckCentre+side*(depth*.5-.28);
      part(sx,roof+1.20,deckCentre,.13,2.40,depth-.48,windscreen);
      part(x,roof+1.20,sz,width-.48,2.40,.13,windscreen);
      solids.push({x:sx,y:roof+1.20,z:deckCentre,w:.13,h:2.40,d:depth-.48});
      solids.push({x,y:roof+1.20,z:sz,w:width-.48,h:2.40,d:.13});
      box(sx,roof+2.42,deckCentre,.22,.10,depth-.35,'brass');
      box(x,roof+2.42,sz,width-.35,.10,.22,'brass');
      for(let at=rear+1;at<front-1;at+=4)box(sx,roof+1.20,at,.22,2.4,.17,'steel');
      for(let at=x-width*.5+1;at<x+width*.5-1;at+=4)box(at,roof+1.20,sz,.17,2.4,.22,'steel');
    }
    premise({x:x-11.4,z:z+6,y:roof,w:15,d:11,title:'TAÇ GÖZLEMEVİ',
      small:'CROWN DISTRICT   /   OBSERVATION LOUNGE',theme:'amber',kind:'lounge'});
    const padX=x+11.5, padZ=z+8, padR=8.1;
    cyl(padX,roof+.01,padZ,padR*2,.025,padR*2,'dark');
    for(let i=0;i<16;i++){
      const angle=i*Math.PI/8;
      const px=padX+Math.cos(angle)*padR,pz=padZ+Math.sin(angle)*padR;
      part(px,roof+.035,pz,1.6,.045,.12,mat(i%4===0?'white':'amber'),cube,0,Math.PI*.5-angle,0);
    }
    for(const side of [-1,1])box(padX+side*1.2,roof+.034,padZ,.35,.032,3.05,'white');
    box(padX,roof+.034,padZ,2.4,.032,.35,'white');
    const plaqueX=x-11,plaqueZ=front-1.45;
    box(plaqueX,roof+2.71,plaqueZ,6.4,1.24,.20,'panel');
    panel(plaqueX,roof+2.71,plaqueZ-.12,6.2,1.05,'TAÇ GÖZLEMEVİ','CROWN OBSERVATORY   /   '+roof+' M','amber',Math.PI);
    for(const side of [-1,1]){
      box(plaqueX+side*2.1,roof+1.1,plaqueZ,.16,2.2,.17,'brass',true);
      box(x+side*2.25,roof+.02,front-4.15,.10,.025,7.1,'amber');
    }
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const px=x+side*(7+i*5);
        box(px,roof+.35,front-3.1,2.65,.70,1.45,'panel',true);
        box(px,roof+.64,front-3.1,2.45,.14,1.30,'sage');
        for(const [dx,dz] of [[-.42,-.17],[.39,.11],[0,.31]])
          cyl(px+dx,roof+1.05,front-3.1+dz,.68,.77,.58,'leaf');
      }
      const px=x+side*17.8;
      box(px,roof+.52,rear+6,3.6,1.04,1.05,'dark',true);
      box(px,roof+1.13,rear+6,3.45,.17,.92,'brass');
      box(px,roof+1.23,rear+6.37,3.08,.10,.11,'amber');
    }
    for(let start=3;start<roof;start+=160){
      const length=Math.min(160,roof-start), y=start+length*.5;
      for(const side of [-1,1])
        box(x+side*2.23,y,liftZ-1.98,.045,length,.09,'amber');
    }
  }

  for(const {geo,m,region,cast,matrices} of packets.values()){
    const mesh=new T.InstancedMesh(geo,m,matrices.length);
    matrices.forEach((mx,i)=>mesh.setMatrixAt(i,mx));mesh.computeBoundingSphere();
    const isContact=m===contactMaterial;
    mesh.receiveShadow=!isContact;mesh.castShadow=cast;
    if(isContact)mesh.renderOrder=2;
    region.g.add(mesh);
  }
  packets.clear();
  const wallGrid=new Map();
  function gridKey(x,z){return Math.floor(x/24)+','+Math.floor(z/24);}
  for(const s of solids) {
    for(let x=Math.floor((s.x-s.w/2)/24);x<=Math.floor((s.x+s.w/2)/24);x++)
      for(let z=Math.floor((s.z-s.d/2)/24);z<=Math.floor((s.z+s.d/2)/24);z++){
        const key=x+','+z;
        if(!wallGrid.has(key))wallGrid.set(key,[]);
        wallGrid.get(key).push(s);
      }
  }
  function rampAt(x,z,y) {
    for(const a of ramps){
      const t=(z-a.z0)/(a.z1-a.z0);
      const h=a.y0+t*(a.y1-a.y0);
      if(Math.abs(x-a.x)<a.w/2 && t>=0&&t<=1 && y>=h-1.3 && y<=h+4)
        return a.n?Math.min(a.y1,(Math.floor(t*a.n)+1)*a.y1/a.n):h;
    }
    return null;
  }
  function floor(x,z,y=0) {
    if(y<-7)return deep;
    const incline=rampAt(x,z,y);
    if(incline!==null)return incline;
    let top=0;
    for(const f of floors)if(f.y>top&&f.y<=y+1.1&&Math.abs(x-f.x)<=f.w/2&&Math.abs(z-f.z)<=f.d/2)top=f.y;
    return top;
  }
  function blocked(x,z,r=.4,y=0){
    if(x<-1117+r||Math.abs(z)>1117-r||beyondEastQuay(x,z,r))return true;
    if(y<-7&&(Math.abs(x)>89-r||Math.abs(z)>89-r))return true;
    const a=wallGrid.get(gridKey(x-r,z-r)), b=wallGrid.get(gridKey(x+r,z-r));
    const c=wallGrid.get(gridKey(x-r,z+r)), d=wallGrid.get(gridKey(x+r,z+r));
    for(const group of [a,b,c,d]) if(group) for(const s of group){
      if(s.y+s.h/2<=y+.15||s.y-s.h/2>=y+1.72)continue;
      if(Math.abs(x-s.x)<s.w/2+r&&Math.abs(z-s.z)<s.d/2+r)return true;
    }
    if(doors.some(door=>doorBlocks(door,x,z,y,r)))return true;
    return false;
  }
  function target(x,z,y){
    for(const lift of lifts){
      const level=lift.levels.findIndex(h=>Math.abs(y-h)<2.75);
      if(level<0)continue;
      if(Math.abs(x-lift.x)<2.3 && z>=lift.z-1.9 && z<lift.z+4.3)
        return {lift,next:(level+1)%lift.levels.length};
    }
    for(const door of doors)if(Math.abs(y-door.y)<2.7&&Math.abs(x-door.x)<3.25&&Math.abs(z-door.z)<3.3)return {door};
    if(atArchiveConsole(x,z,y))return {archive};
    return null;
  }
  function prompt(x,z,y=0) {
    const a=target(x,z,y);
    if(a?.lift)return 'Ride to '+a.lift.names[a.next];
    if(a?.door)return (a.door.open?'Close':'Open')+' · '+a.door.title;
    if(a?.archive)return 'Change archive channel';
    return '';
  }
  function interact(x,z,y=0) {
    const a=target(x,z,y);
    if(a?.lift){
      const {lift,next}=a, from=lift.levels[(next+lift.levels.length-1)%lift.levels.length];
      return {
        x:lift.x,z:lift.z+1,y:lift.levels[next],from,speed:lift.speed,express:lift.express,
        cabinY:lift.car.position.y,moveCabin:elevation=>{lift.car.position.y=elevation;},
      };
    }
    if(a?.door)a.door.open=!a.door.open;
    if(a?.archive)archive.next();
    return null;
  }
  const streetLights=createStreetLights(scene,T,lightFixtures,practicals);
  let previous=0;
  function update(x,z,quality,time,y=0,weather='light') {
    updateRail(x,y,z,time);
    updateHarbour(x,z,y,time,weather);
    streetLights.update({x,y:y+1.6,z},quality);
    archive.update(inRoom(archiveRoom,x,z,y),time);
    const dt=Math.min(.12,Math.max(0,time-previous)); previous=time;
    const range=({0:235,1:350,2:475,3:620,low:235,medium:350,high:475,ultra:620})[String(quality).toLowerCase()]||390;
    ground.visible=y>-8;
    quayDecks.visible=y>-8&&x>660;
    for(const region of regions.values()){
      const dist=Math.hypot(x-region.x,z-region.z);
      region.g.visible=(region.layer==='deep'?y<0:y>-10)&&(dist<range+145||region.layer==='sky'&&dist<700);
    }
    for(const prop of streetProps){
      const p=prop.position;
      prop.visible=y>=-2&&Math.hypot(p.x-x,p.y-y,p.z-z)<65;
    }
    for(const door of doors){
      const visitors=scene.userData.coronaeDoorVisitors;
      const nearby=visitors?.some(v=>Math.abs(v.y-door.y)<2.2&&Math.abs(v.x-door.x)<2.6&&Math.abs(v.z-door.z)<3);
      const next=Math.max(0,Math.min(1,door.t+(door.open||nearby?1:-1)*dt*2.2));
      const offset=1+1.94*next;
      const inSweep=next<door.t&&doorBlocks(door,x,z,y,.38,next);
      if(!inSweep&&next!==door.t){
        door.t=next;
        door.panels.forEach((panel,i)=>panel.position.x=door.x+(i?offset:-offset));
      }
    }
    for(const lift of lifts){
      lift.car.visible=Math.hypot(x-lift.x,z-lift.z)<110;
    }
    if(y<-3)for(const {hub,speed} of fans)hub.rotation.z=time*speed;
  }
  function inRoom(room,x,z,y){
    return Math.abs(y-room.y)<3.8&&Math.abs(x-room.x)<room.w/2&&Math.abs(z-room.z)<room.d/2;
  }
  return {update,blocked,floor,interact,prompt,roadReflections,opticsCanopyMaterial:mat('opticsCanopy'),
    undergroundVenues,projectActorShadows:streetLights.projectActorShadows,spawn:{...stops[0]},stops:stops.map(s=>({...s})),
    pause:archive.pause,archiveState:archive.state,
    liftHeight(x,z){return lifts.find(lift=>Math.abs(x-lift.x)<2.5&&Math.abs(z-lift.z)<4.5)?.car.position.y??null;},
    inside(x,z,y=0){return rooms.find(room=>inRoom(room,x,z,y))?.title||'';},
    wetness(weather){const roughness=({clear:.7,smog:.68,light:.44,heavy:.24})[weather]??.5;
      for(const material of quayMaterials)material.roughness=roughness;
      for(const material of laneMaterials)material.roughness=.22+roughness*.74;}};
}

