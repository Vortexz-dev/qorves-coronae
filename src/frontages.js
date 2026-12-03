import {addOpticsDisplay,opticsDisplayDepth,opticsGlassDepth,opticsSignDepth} from './optics-frontage.js';

const shops=[
  {name:'NÖRAL OPTİK',sub:'EMTEKK   /   MERCEK',ink:'#87ffe6',body:'#15272e',frame:[.17,.30,.32],type:0},
  {name:'GÖRÜŞ BAKIMI',sub:'LENS SERVİSİ   /   CORONAE',ink:'#88c8ff',body:'#202c40',frame:[.19,.28,.38],type:0},
  {name:'ODAK ODASI',sub:'HOLOGRAFİ   /   GÖRÜŞ TESTİ',ink:'#b2e9fb',body:'#28303d',frame:[.25,.35,.44],type:0},
  {name:'GECE MERCEĞİ',sub:'OPTİK YÜZEYLER   /   SERVİS',ink:'#82e8bc',body:'#192f30',frame:[.22,.37,.33],type:0},
  {name:'GECE TEZGÂHI',sub:'GIDA   /   ALT PAZAR',ink:'#ffc272',body:'#402c34',frame:[.51,.29,.26],type:1},
  {name:'SOKAK ONARIM',sub:'PARÇA   /   TEKNİK SERVİS',ink:'#ff89be',body:'#352238',frame:[.43,.24,.39],type:1},
  {name:'AÇIK KİLER',sub:'ARASAKA   /   GIDA DAĞITIMI',ink:'#f8cc95',body:'#39352b',frame:[.44,.35,.25],type:1},
  {name:'TENCERE 214',sub:'SENTEZ MUTFAĞI   /   SICAK',ink:'#ffa97b',body:'#402b28',frame:[.47,.29,.24],type:1},
  {name:'HÜR LİMAN',sub:'SÖZLEŞMELER   /   KREDİ',ink:'#efcc9a',body:'#272d32',frame:[.44,.40,.29],type:2},
  {name:'İDARİ GİRİŞ',sub:'CORONAE   /   KURUMSAL BLOK',ink:'#c4e0ee',body:'#26323a',frame:[.34,.42,.46],type:2},
  {name:'SÖZLEŞME BÜROSU',sub:'HÜR LİMAN   /   BELGE KAYDI',ink:'#f4ddc0',body:'#292e38',frame:[.43,.38,.34],type:2},
  {name:'TAHSİLAT BANKOSU',sub:'KREDİ HİZMETLERİ   /   NO. 6',ink:'#bcdedc',body:'#203034',frame:[.30,.40,.42],type:2},
  {name:'YÜK HATTI',sub:'ARASAKA   /   KENT TEDARİĞİ',ink:'#ebad5a',body:'#3d322c',frame:[.47,.33,.22],type:3},
  {name:'BAKIM BİRİMİ',sub:'MILISAN   /   TEKNİK LOJİSTİK',ink:'#ff9f7a',body:'#392b2c',frame:[.43,.26,.22],type:3},
  {name:'DEPO GİRİŞİ',sub:'ARASAKA   /   MAL KABUL',ink:'#edc178',body:'#352c26',frame:[.47,.36,.24],type:3},
  {name:'PARÇA SEVKİYATI',sub:'MILISAN   /   KENT İKMALİ',ink:'#ffb289',body:'#382d30',frame:[.42,.29,.26],type:3},
];

const directions=[[0,-1],[1,0],[0,1],[-1,0]];
export const frontageProjection=.19;
export function frontageFaces(building,i,j,main){
  const {x,z,w,d}=building;
  const gaps=[z-d/2-j*100,(i+1)*100-(x+w/2),(j+1)*100-(z+d/2),x-w/2-i*100];
  const order=[0,1,2,3].sort((a,b)=>gaps[a]-gaps[b]);
  if(building.laneFace!==undefined){
    const roadFace=order.find(face=>face!==building.laneFace&&gaps[face]<22);
    return roadFace===undefined?[building.laneFace]:[building.laneFace,roadFace];
  }
  return order.slice(0,!main&&gaps[order[1]]<22?2:1);
}

function storefrontType(x,z,style){
  if(x>680||x>325&&z>290)return 3;
  if(x>120&&x<680&&Math.abs(z)<265)return 2;
  if(x< -155&&z> -90||z>315&&x<250)return 1;
  return style===2?2:0;
}

function frontageSize(building,face,main,type){
  const span=face%2?building.d:building.w;
  return {
    width:Math.min(span*.79,span-building.cut-.35,main?26:14.8),
    height:building.infill?Math.min(4.2,building.h*.48):Math.min(5.15,building.h*.24-(type===1||type===3?.64:0)),
  };
}

export function blocksOpticsDisplay(building,main,x,z,r,y){
  const face=building.laneFace;
  if(face===undefined||storefrontType(building.x,building.z,building.style)!==0)return false;
  const {width,height}=frontageSize(building,face,main,0);
  if(y>=height)return false;
  const [nx,nz]=directions[face],dx=x-building.x,dz=z-building.z;
  const depth=nx?building.w:building.d;
  const outward=dx*nx+dz*nz-depth*.5;
  return outward>=-r&&outward<=opticsDisplayDepth+r&&Math.abs(dz*nx-dx*nz)<=width*.5+r;
}

export function opticsReflectionPlane(building,main){
  const face=building.laneFace;
  if(face===undefined||storefrontType(building.x,building.z,building.style)!==0)return null;
  const {width,height}=frontageSize(building,face,main,0);
  const [nx,nz]=directions[face],depth=(nx?building.w:building.d)/2+opticsGlassDepth;
  return {x:building.x+nx*depth,z:building.z+nz*depth,nx,nz,width,height:height-.765};
}

export function addFrontages(building,i,j,index,{picture,metal,emission,glazing,lens,alloy,satin,liner}){
  const {x,z,w,d,style}=building;
  const main=index===0;
  const type=storefrontType(x,z,style);
  for(const face of frontageFaces(building,i,j,main)){
    const [nx,nz]=directions[face];
    const depth=nx?w:d;
    const {width,height}=frontageSize(building,face,main,type);
    const half=width*.5, id=type*4+((i*3+j*5+index*7+face)&3);
    const {frame}=shops[id];
    const baseX=x+nx*depth*.5,baseZ=z+nz*depth*.5;
    const point=(u,v,offset)=>[baseX-nz*u+nx*offset,v,baseZ+nx*u+nz*offset];
    function band(batch,a,b,low,high,offset,color,uv){
      batch.quad(point(a,low,offset),point(a,high,offset),point(b,high,offset),
        point(b,low,offset),1,1,color,uv);
    }
    const col=id%4,row=Math.floor(id/4);
    const u=(col*512+4)/2048,U=((col+1)*512-4)/2048;
    const v=(3-row)*.25+4/1024,V=(4-row)*.25-4/1024;
    if(type===0&&face===building.laneFace){
      const signBottom=height-.69,signV=V-(V-v)*.224;
      band(picture,-half+.084,half-.084,signBottom+.04,height-.04,opticsSignDepth+.002,[1,1,1],
        [U,signV,U,V,u,V,u,signV]);
      addOpticsDisplay({point,width,height,signBottom,id,frame,metal,emission,glazing,lens,alloy,satin,liner});
      continue;
    }
    band(picture,-half,half,.21,height,.055,[1,1,1],[U,v,U,V,u,V,u,v]);
    for(const side of [-1,1]){
      band(metal,side*(half-.20)-.095,side*(half-.20)+.095,.21,height,.128,frame);
    }
    const lamp=type===0?[.29,.77,.73]:type===1?[.92,.32,.56]:type===2?[.79,.60,.34]:[.88,.39,.18];
    if(type!==3)band(emission,-half+.26,half-.26,height+.06,height+.12,.145,lamp);
    if(type===0||type===2)
      band(metal,-half,half,.22,.45,.101,frame);
    else if(height>3.22){
      const segments=type===1?7:3;
      const lip=Math.max(3.4,height+.17);
      for(let part=0;part<segments;part++){
        const a=-half+part*width/segments,b=-half+(part+1)*width/segments-.07;
        const color=part%2?frame:frame.map(value=>value*.58);
        metal.quad(point(a,lip,1.03),point(a,lip+.46,.05),point(b,lip+.46,.05),
          point(b,lip,1.03),1,1,color);
        metal.quad(point(b,lip,1.03),point(b,lip+.46,.05),point(a,lip+.46,.05),
          point(a,lip,1.03),1,1,color);
        band(metal,a,b,lip-.13,lip+.015,1.032,color);
      }
    }
    if(type===3)
      for(let it=1;it<5;it++)band(metal,-half+width*it/5-.067,-half+width*it/5+.067,
        .24,height*.60,.162,frame);
  }
}

function drawShop(ctx,spec,id,emission){
  const {name,sub,ink,body,type}=spec;
  const seed=id*13+9;
  ctx.fillStyle=emission?'#000':body;
  ctx.fillRect(0,0,512,256);
  if(!emission){
    ctx.fillStyle='#10171c';ctx.fillRect(10,62,492,182);
    ctx.fillStyle='#566470';ctx.fillRect(8,242,496,3);
    ctx.fillStyle='#080e14';ctx.fillRect(13,13,486,45);
  }
  ctx.fillStyle=ink;
  ctx.font='700 30px Arial';ctx.fillText(name,25,43,348);
  ctx.font='13px monospace';ctx.textAlign='right';ctx.fillText(sub,489,40,208);
  ctx.textAlign='left';
  ctx.globalAlpha=emission?.41:.83;
  ctx.fillRect(19,54,474,2);ctx.globalAlpha=1;
  const bays=type===3?3:type===2?5:4;
  for(let bay=0;bay<bays;bay++){
    const start=16+bay*480/bays,end=16+(bay+1)*480/bays-6;
    const dim=ctx.createLinearGradient(start,67,end,243);
    const light=type===0?'#407577':type===1?'#825446':type===2?'#696450':'#5b5550';
    dim.addColorStop(0,emission?'#030606':light);
    dim.addColorStop(1,emission?'#000':'#101620');
    ctx.fillStyle=dim;ctx.fillRect(start,67,end-start,173);
    if(type===3){
      ctx.fillStyle=emission?'#000':'#191c22';
      for(let y=72;y<=212;y+=9)ctx.fillRect(start+3,y,end-start-6,3);
      ctx.fillStyle=emission?'#834325':'#ac7448';ctx.fillRect(start+9,222,end-start-19,4);
    }else if(type===2){
      ctx.fillStyle=emission?'#000':'#282d33';ctx.fillRect(start+9,73,end-start-18,160);
      ctx.fillStyle=emission?'#634923':'#bb9561';ctx.fillRect(start+15,81,end-start-30,4);
      ctx.fillRect(start+15,86,2,105);
      ctx.fillStyle=emission?'#000':'#161d22';ctx.fillRect(start+5,215,end-start-10,12);
    }else{
      const shelfColours=type===0?['#6dd6d6','#7ca5ca','#e2d4ad']:['#d88e5f','#ffbe6f','#c88cbb'];
      for(let shelf=0;shelf<3;shelf++){
        const y=109+shelf*42;
        ctx.fillStyle=emission?'#211411':'#25272a';ctx.fillRect(start+6,y+5,end-start-10,4);
        for(let item=0;item<5;item++){
          const left=start+9+item*(end-start-14)/5;
          ctx.fillStyle=shelfColours[(seed+bay+item*3+shelf*2)%3];
          ctx.globalAlpha=emission?.26:.7;
          const height=8+(seed+bay*3+item*7+shelf*5)%22;
          ctx.fillRect(left,y-height,4+(item*17+bay)%10,height);
        }
        ctx.globalAlpha=1;
      }
    }
  }
}

export function createFrontageMaterial(T,surface){
  function atlas(emission){
    return surface(T,2048,1024,ctx=>{
      shops.forEach((spec,i)=>{
        ctx.save();
        ctx.translate((i%4)*512,Math.floor(i/4)*256);
        drawShop(ctx,spec,i,emission);
        ctx.restore();
      });
    });
  }
  return new T.MeshStandardMaterial({
    map:atlas(false),emissiveMap:atlas(true),emissive:0xffffff,emissiveIntensity:.74,
    vertexColors:true,roughness:.53,metalness:.29,
  });
}
