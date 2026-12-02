import {pedestrianHeadLooks} from './pedestrian-heads.js';

const outfits=[
  {coat:0x314d59,trim:0x4e767e,trousers:0x263640,lining:0x5ca99f,kind:'rain'},
  {coat:0x84523e,trim:0xa16f47,trousers:0x3d4141,lining:0xc49b60,kind:'dock'},
  {coat:0x45405c,trim:0x756286,trousers:0x2f2a3e,lining:0xae82b1,kind:'street'},
  {coat:0x243443,trim:0x566270,trousers:0x232b36,lining:0xb0c8cd,kind:'office'},
  {coat:0x3b574a,trim:0x6b8070,trousers:0x2e3e3d,lining:0x94ac77,kind:'service'},
  {coat:0x754b55,trim:0xa16b74,trousers:0x3b303b,lining:0xf1a491,kind:'casual'},
];
const skinTones=[0xb08263,0xe2ae86,0x6e473a,0xa66b50,0xc99275,0x806452];
const hairTones=[0x211d21,0x3f2621,0x534435,0x282638,0x625855,0x262d2e];

function tailored(T,sections,segments=10){
  const pos=[],indices=[];
  for(const [y,wx,dz,back=0] of sections){
    for(let j=0;j<segments;j++){
      const angle=j/segments*2*Math.PI;
      pos.push(Math.cos(angle)*wx,y,back+Math.sin(angle)*dz);
    }
  }
  for(let ring=0;ring<sections.length-1;ring++)for(let j=0;j<segments;j++){
    const a=ring*segments+j,b=ring*segments+(j+1)%segments;
    indices.push(a,a+segments,b,a+segments,b+segments,b);
  }
  const top=(sections.length-1)*segments;
  for(let j=1;j<segments-1;j++)indices.push(0,j,j+1,top,top+j+1,top+j);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

function limbModels(T,k){
  const leg=[
    tailored(T,[[-.435,.071,.062],[-.34,.081,.078],[-.16,.096,.091],[.04,.093,.082]]),
    tailored(T,[[-.439,.047,.050],[-.32,.055,.058],[-.16,.064,.067],[.024,.071,.062]]),
  ];
  const boot=k.loft([[-.075,.038,-.087,.010,.29],[-.050,.054,-.087,.044,.27],
    [.012,.058,-.087,.034,.28],[.078,.057,-.087,.002,.34],
    [.130,.050,-.087,-.025,.40],[.162,.029,-.084,-.043,.45]]);
  const sole=k.loft([[-.072,.038,-.089,-.076],[-.045,.054,-.089,-.073],
    [.086,.057,-.089,-.074],[.139,.043,-.089,-.075],[.163,.028,-.083,-.076]]);
  const sleeve=tailored(T,[[-.314,.050,.052],[-.23,.052,.056],[-.11,.061,.062],[-.035,.068,.070],[.032,.046,.057]],16);
  const forearm=tailored(T,[[-.247,.036,.039],[-.16,.043,.048],[-.08,.048,.052],[-.025,.048,.048],[.025,.035,.040]],16);
  const elbowFold=tailored(T,[[-.323,.042,.045],[-.307,.055,.058],[-.276,.056,.061],[-.249,.052,.057]],16);
  const wristCuff=tailored(T,[[-.251,.043,.047],[-.238,.050,.051],[-.209,.050,.053],[-.192,.044,.047]],16);
  const models=outfits.map(({coat,trim,trousers,lining,kind})=>{
    const upper=k.make(),lower=k.make(),foot=k.make(),nearLeg=k.make(),arm=k.make(),elbow=k.make(),nearArm=k.make();
    upper.part(leg[0],trousers);
    if(kind==='dock'||kind==='service'){
      upper.rect(trim,.064,-.18,.026,.063,.166,.084,0,0,.12);
      upper.rect(lining,.077,-.13,.071,.058,.023,.016);
    }
    lower.part(leg[1],trousers);
    if(kind==='dock')lower.part(k.drum,lining,0,-.245,0,.116,.036,.135);
    foot.part(boot,kind==='office'?0x151b23:0x24272a);
    foot.part(sole,0x11171a);
    if(kind!=='office')for(let i=0;i<3;i++)foot.rect(trim,0,-.018-i*.007,.04+i*.021,.077,.008,.008);
    nearLeg.part(leg[0],trousers);
    nearLeg.part(leg[1],trousers,0,-.43,0);
    nearLeg.part(boot,0x20272c,0,-.779,0);
    arm.part(sleeve,coat);
    arm.part(elbowFold,coat);
    arm.rect(trim,.019,-.095,.067,.056,.028,.010,0,0,.14);
    elbow.part(forearm,kind==='service'?0x637a7b:coat);
    elbow.part(wristCuff,trim);
    elbow.part(k.head,0x293139,0,-.277,.009,.068,.091,.058);
    if(kind==='service')elbow.lamp(0x70d7d2,0,-.137,.047,.033,.052,.012);
    nearArm.part(sleeve,coat);
    nearArm.part(forearm,coat,0,-.30,0);
    nearArm.part(k.head,0x293139,0,-.58,.009,.074,.092,.064);
    return {
      upper:upper.finish(),lower:lower.finish(),boot:foot.finish(),leg:nearLeg.finish(),
      sleeve:arm.finish(),forearm:elbow.finish(),arm:nearArm.finish(),
    };
  });
  for(const geometry of [...leg,boot,sole,sleeve,forearm,elbowFold,wristCuff])geometry.dispose();
  return models;
}

export function pedestrianSpecies(index){
  return ({11:'goblin',18:'cüce',23:'tabaxi',27:'ork'})[index]??'human';
}

export function createPedestrianModels(T,k,detailedHeads=false){
  const lengths={rain:.63,dock:.84,street:.76,office:.79,service:.87,casual:.80};
  const coatShells=outfits.map(({kind})=>tailored(T,[
    [lengths[kind],.178,.128,-.018],[.887,.163,.112,-.009],
    [1.065,.151,.109],[1.29,.181,.125],[1.382,.199,.119,-.012],
    [1.435,.190,.101,-.018],[1.485,.126,.093,-.014],
  ].sort((a,b)=>a[0]-b[0]),16));
  const face=new T.SphereGeometry(.5,14,10),headwear=new T.SphereGeometry(.5,12,8);
  const people=[];
  for(let index=0;index<28;index++){
    const species=pedestrianSpecies(index);
    const id=(index*5+Math.floor(index/6))%outfits.length;
    const {coat,trim,trousers,lining,kind}=outfits[id],body=k.make();
    const headIndex=species==='human'?(index+Math.floor(index/5))%pedestrianHeadLooks.length:null;
    const look=headIndex===null?null:pedestrianHeadLooks[headIndex];
    const skin=species==='goblin'?0x87956a:species==='tabaxi'?0xb58b68:
      species==='ork'?0x78906c:look?.skin??skinTones[id];
    const hair=look?.hair??hairTones[(index*5+2)%hairTones.length],chin=kind==='office'?0x5b4137:0x68483d;
    body.part(coatShells[id],coat);
    body.part(k.drum,0x202b30,0,1.449,-.006,.26,.07,.199);
    body.rect(lining,.009,1.17,.123,.009,.347,.009,-.08);
    body.rect(0x222c30,0,.927,.006,.322,.042,.223);
    body.rect(0x95a39e,.024,.927,.126,.063,.037,.031);
    for(const side of [-1,1]){
      body.rect(trim,side*.087,1.349,.110,.037,.223,.013,-.12,0,side*-.32);
      body.rect(trim,side*.101,1.057,.114,.095,.019,.013,-.075);
      body.rect(coat,side*.101,1.030,.121,.092,.030,.009,-.075);
      if(kind==='dock'||kind==='service'){
        body.rect(lining,side*.169,1.385,.086,.069,.030,.034);
        body.rect(0x1c272c,side*.128,.978,.096,.067,.108,.030);
      }
    }
    if(kind==='rain'||kind==='service'){
      body.part(headwear,trim,0,1.46,-.077,.302,.160,.215);
      body.rect(0x273739,0,1.236,-.137,.293,.358,.119,.08);
      body.rect(lining,0,1.185,-.205,.231,.019,.013);
    }else if(kind==='dock'){
      body.rect(trim,0,1.114,.15,.259,.198,.028);
      body.rect(lining,0,1.167,.168,.247,.025,.012);
      body.rect(trim,-.097,1.351,.092,.057,.221,.026,-.12);
    }else if(kind==='office'){
      body.rect(0xa2a5a4,0,1.373,.117,.081,.178,.017,-.14);
      body.rect(0x643e50,0,1.322,.128,.022,.169,.012,-.13);
    }
    const height=species==='goblin'?.78:species==='cüce'?.81:species==='ork'?1.10:.96+index%7*.018;
    const wide=species==='cüce'?1.24:species==='ork'?1.14:.94+index%3*.065;
    const profile={id,coat,trousers,height,wide,species,headIndex};
    if(species==='human'&&detailedHeads){
      people.push({...profile,jacket:body.finish()});
      continue;
    }
    body.part(k.drum,skin,0,1.48,0,.107,.153,.105);
    body.part(face,skin,0,1.637,.019,.22,.278,.219);
    body.part(headwear,hair,0,1.724,-.017,.228,.151,.215,-.05);
    if(headIndex===0){
      body.part(headwear,hair,0,1.746,-.024,.237,.161,.218);
    }else if(headIndex===1){
      body.part(headwear,hair,-.058,1.662,.008,.142,.24,.163,0,0,-.22);
    }else if(headIndex===2){
      body.part(headwear,hair,-.041,1.710,.071,.153,.110,.134,-.22,0,.32);
    }else if(index%5===1||species==='cüce'){
      body.part(headwear,hair,0,1.563,.039,.202,.167,.206,.16);
    }else if(kind==='rain'){
      body.part(headwear,trim,0,1.732,-.034,.248,.171,.232);
      body.rect(coat,0,1.681,.093,.182,.032,.088,-.18);
    }else if(index%5===2){
      body.part(headwear,hair,-.051,1.727,-.060,.154,.117,.155);
      body.part(headwear,hair,-.051,1.614,-.100,.099,.179,.082);
    }
    body.part(face,skin,0,1.620,.122,.049,.066,.047,.30);
    body.rect(chin,0,1.568,.115,.057,.009,.008,.16);
    for(const side of [-1,1]){
      body.part(k.head,skin,side*.109,1.63,.002,.032,.07,.042);
      body.rect(0x282735,side*.049,1.659,.111,.033,.010,.009,0,0,side*-.06);
      if(side===1&&index%3===0){
        body.part(k.drum,0x617f87,.075,1.65,.110,.067,.029,.057,Math.PI*.5);
        body.lamp(index%2?0x80f6db:0xffb275,.073,1.655,.126,.029,.016,.007);
        body.rect(0x475d68,.106,1.596,.070,.022,.101,.024,-.17);
      }else{
        body.rect(0xa9ad9c,side*.049,1.641,.118,.026,.011,.006);
        body.rect(0x292323,side*.049,1.641,.122,.011,.012,.006);
      }
    }
    if(species==='goblin'||species==='tabaxi')
      for(const side of [-1,1])
        body.part(headwear,skin,side*.115,species==='tabaxi'?1.772:1.646,.003,.078,.132,.081,0,0,side*-.66);
    if(species==='tabaxi'){
      body.part(face,skin,0,1.58,.120,.109,.087,.067);
      body.part(headwear,skin,0,.65,-.198,.068,.49,.07,-.71);
    }
    if(species==='ork'){
      body.part(headwear,skin,0,1.544,.047,.235,.118,.208);
      for(const side of [-1,1])body.part(headwear,0xe7dcb2,side*.060,1.599,.12,.019,.047,.028,0,0,side*.16);
    }
    people.push({...profile,body:body.finish()});
  }
  face.dispose();headwear.dispose();coatShells.forEach(shell=>shell.dispose());
  return {people,limbs:limbModels(T,k)};
}
