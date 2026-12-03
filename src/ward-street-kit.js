import {passagePoint,wardPassages} from './ward-passages.js';

export const wardCanopyLamp={along:[33,48,64],height:6.17,thickness:.068,width:.114,endClearance:1.85};
export const opticalCanopyColor=0x70f9f3;

const signs={
  market:{title:'ALT PAZAR GEÇİDİ',operator:'GROUND LEVELS  /  THROUGH PASSAGE'},
  optics:{title:'MERCEK PASAJI',operator:'EMTEKK  /  OPTICAL SERVICES'},
  contracts:{title:'SÖZLEŞME AVLUSU',operator:'HÜR LİMAN  /  CONTRACT EXCHANGE'},
};

export function buildWardStreetKits({box,cyl,panel,practical,contact,paving,fixture}){
  for(const ward of wardPassages){
    const {axis,lane,halfWidth:half,theme}=ward;
    const alongX=axis==='x';
    const {title,operator}=signs[ward.id];
    function piece(u,v,y,length,height,depth,material,solid=false,cast=false){
      const {x,z}=passagePoint(ward,u,lane+v);
      box(x,y,z,alongX?length:depth,height,alongX?depth:length,material,solid,cast);
    }
    function pipe(u,v,y,width,height,material){
      const {x,z}=passagePoint(ward,u,lane+v);
      cyl(x,y,z,width,height,width,material);
    }
    function label(u,v,y,width,height,name,small,rotation){
      const {x,z}=passagePoint(ward,u,lane+v);
      panel(x,y,z,width,height,name,small,theme,rotation);
    }
    function light(u,v,y,intensity,targetV=v,angle=Math.PI*.29){
      const {x,z}=passagePoint(ward,u,lane+v);
      const target=passagePoint(ward,u,lane+targetV);
      const color={market:0xffd5a1,optics:0x8cdddf,contracts:0xc3ddff}[ward.id];
      practical(x,y,z,.012,color,intensity,{targetX:target.x,targetZ:target.z,angle});
    }
    function ground(u,v,length,depth){
      const {x,z}=passagePoint(ward,u,lane+v);
      contact(x,.012,z,alongX?length:depth,alongX?depth:length);
    }

    const centre=passagePoint(ward,50);
    paving(ward,centre.x,centre.z,alongX?76:half*2,alongX?half*2:76);
    for(const side of [-1,1]){
      piece(50,side*(half-.42),.038,75,.045,.135,'steel');
      piece(50,side*(half-.79),.025,74,.025,.064,ward.id==='market'?'brass':'ivory');
      for(const u of [22,37,53,69,80]){
        const edge=side*(half-.92);
        piece(u,edge,.024,1.44,.025,.58,'dark');
        piece(u,edge,.044,1.25,.035,.48,'steel');
        for(let slot=0;slot<9;slot++)piece(u+(slot-4)*.123,edge,.065,.061,.014,.40,'dark');
      }
    }
    for(const u of [16,84]){
      for(const side of [-1,1]){
        const edge=side*(half-.48);
        piece(u,edge,.31,.77,.62,.73,'steel',true,true);
        piece(u,edge,2.82,.34,5.64,.34,'panel',true,true);
        piece(u,edge,2.84,.42,2.48,.105,theme);
        ground(u,edge,.77,.73);
      }
      piece(u,0,5.56,1.07,.49,half*2,'steel');
      piece(u,0,5.29,.32,.065,half*2-.92,theme);
      piece(u,0,4.76,.37,1.16,8.2,'dark');
      const near=u<50;
      label(u+(near?-.197:.197),0,4.76,7.97,.97,title,operator,
        alongX?(near?-Math.PI/2:Math.PI/2):(near?Math.PI:0));
      for(const side of [-1,1]){
        piece(u,side*2,5.21,.25,.10,1.30,'panel');
        piece(u,side*2,5.15,.12,.04,1.12,'white');
      }
      light(u,0,5.07,126);
      const camera=passagePoint(ward,u,lane-half+.84);
      const angle=alongX?Math.atan2(near?1:-1,.42):Math.atan2(.42,near?1:-1);
      fixture?.('camera',camera.x,3.53,camera.z,angle,1.22);
    }
    for(const u of [31,65]){
      const cabinet=passagePoint(ward,u,lane+half-1.05);
      fixture?.('cabinet',cabinet.x,.024,cabinet.z,alongX?Math.PI:-Math.PI/2,1.12);
    }

    for(const [index,u] of [26,40,55,70,77].entries()){
      const side=index%2===0?-1:1;
      const edge=side*(half-1.46);
      if(ward.id==='market'){
        piece(u,edge,.53,4.78,1.04,1.28,'wood',true,true);
        ground(u,edge,4.78,1.28);
        piece(u,edge,1.09,4.96,.12,1.51,'brass');
        for(const end of [-1,1]){
          piece(u+end*2.36,edge+side*.51,1.64,.12,3.28,.13,'steel');
          piece(u+end*2.36,edge+side*.51,.19,.22,.38,.21,'steel');
        }
        for(let bay=0;bay<6;bay++){
          const offset=-2.19+bay*.88;
          piece(u+offset,edge,3.28,.82,.10,2.24,bay%2?'rose':'brick');
          const item=bay%3;
          if(item===0)pipe(u+offset,edge+.08,1.37,.43,.45,'sage');
          else piece(u+offset,edge+(bay%2?.24:-.24),1.28,.60,.27,.52,item===1?'ivory':'sage');
          piece(u+offset,edge-side*1.105,3.16,.80,.21,.073,bay%2?'rose':'amber');
        }
        piece(u,edge-side*.90,3.14,4.9,.064,.081,'amber');
        light(u,edge-side*.90,3.09,57,edge-side*1.75);
      }else if(ward.id==='optics'){
        piece(u,edge,1.14,3.18,2.28,1.54,'panel',true,true);
        ground(u,edge,3.18,1.54);
        piece(u,edge,.127,3.28,.254,1.60,'dark',false,true);
        piece(u,edge-side*.784,.553,2.94,.72,.053,'steel');
        for(const end of [-1,1]){
          piece(u+end*1.29,edge-side*.821,.57,.27,.63,.043,'dark');
          for(let vent=0;vent<5;vent++)
            piece(u+end*1.29,edge-side*.847,.373+vent*.08,.205,.027,.025,'panel');
        }
        piece(u,edge-side*.820,.554,.052,.66,.031,'dark');
        piece(u-.34,edge-side*.854,.695,.11,.036,.066,'ivory');
        piece(u+.34,edge-side*.854,.695,.11,.036,.066,'ivory');
        piece(u,edge-side*.80,1.45,2.81,1.28,.095,'dark');
        for(let lens=0;lens<4;lens++){
          const offset=-1.04+lens*.68;
          pipe(u+offset,edge-side*.91,1.44,.29,.63,lens===index%4?'lensFrost':'lens');
          pipe(u+offset,edge-side*.91,1.84,.41,.095,'steel');
          pipe(u+offset,edge-side*.91,1.04,.43,.135,'steel');
          piece(u+offset-.209,edge-side*.929,1.45,.041,.69,.054,'steel');
        }
        piece(u,edge,2.38,3.4,.21,1.9,'steel',false,true);
        piece(u,edge-side*.93,2.246,3.01,.062,.079,'cyan');
        light(u,edge-side*.96,2.19,27,edge-side*1.7,Math.PI*.24);
      }else{
        piece(u,edge,.54,4.14,1.08,1.48,'steel',true,true);
        ground(u,edge,4.14,1.48);
        piece(u,edge,1.12,4.20,.099,1.55,'wood');
        for(let plant=0;plant<5;plant++){
          const offset=(plant-2)*.75;
          pipe(u+offset,edge,1.34,.10,.48,'wood');
          pipe(u+offset,edge+(plant%2?.19:-.18),1.60,.56,plant===2?.71:.48,'leaf');
          pipe(u+offset+.17,edge-(plant%2?.22:-.24),1.44,.37,.32,'sage');
        }
        piece(u,edge-side*.96,.48,3.78,.14,.55,'wood',true);
        piece(u,edge-side*.77,.90,3.64,.051,.057,'white');
        light(u,edge-side*.81,.86,9,edge-side*1.54);
      }
    }

    if(ward.id!=='contracts'){
      for(const u of wardCanopyLamp.along){
        for(const side of [-1,1]){
          piece(u,side*(half-.42),3.14,.24,6.28,.22,'steel',true,true);
          ground(u,side*(half-.42),.24,.22);
          piece(u,side*(half-1.1),6.21,1.73,.20,1.54,'dark');
        }
        piece(u,0,6.33,.62,.27,half*2-.6,'steel');
        piece(u,0,wardCanopyLamp.height,wardCanopyLamp.width,wardCanopyLamp.thickness,
          half*2-wardCanopyLamp.endClearance,ward.id==='optics'?'opticsCanopy':theme);
        light(u,0,6.11,129);
        for(const across of [-half*.54,half*.54])piece(u,across,6.54,13.1,.16,.2,'panel');
      }
    }
  }
}
