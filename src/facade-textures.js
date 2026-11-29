const finishes=[
  {
    cols:12,rows:8,window:[.84,.70,.09],contrast:.61,
    wall:['#263842','#35434a','#1f303a'],sill:'#56666b',dark:'#142a34',
    lit:['#5293ac','#91c2bb','#bcaa89','#326b7b'],
    roughness:.53,metalness:.48,
  },
  {
    cols:9,rows:8,window:[.55,.44,.18],contrast:.34,
    wall:['#6f5b50','#69594f','#554f4d'],sill:'#8b7665',dark:'#352e32',
    lit:['#c6a06a','#b8846c','#929a88','#d9ba7b'],
    roughness:.84,metalness:.07,
  },
  {
    cols:8,rows:6,window:[.45,.79,.07],contrast:.52,
    wall:['#575f69','#586373','#465661'],sill:'#778796',dark:'#182733',
    lit:['#728cb5','#aaa8c0','#d2bea5','#688d9f'],
    roughness:.57,metalness:.27,
  },
  {
    cols:7,rows:7,window:[.73,.33,.19],contrast:.29,
    wall:['#484d42','#57584b','#494742'],sill:'#767465',dark:'#272c29',
    lit:['#7c8463','#d6a15d','#b6a485','#7d927c'],
    roughness:.72,metalness:.36,
  },
];
const size=512;

export function windowModules(variant,random){
  const finish=finishes[variant],modules=[];
  const stepX=size/finish.cols,stepY=size/finish.rows;
  for(let row=0;row<finish.rows;row++)for(let col=0;col<finish.cols;col++){
    const [ratioX,ratioY,shiftY]=finish.window;
    const x=col*stepX,y=row*stepY,w=stepX*ratioX,h=stepY*ratioY;
    modules.push({col,row,x,y,stepX,stepY,w,h,left:x+(stepX-w)*.5,top:y+shiftY*stepY,
      panel:Math.floor(random()*3),tint:Math.floor(random()*finish.lit.length),
      activity:random(),drape:random(),partition:random()});
  }
  return modules;
}

export function createFacade(T,variant,surface,seedStream){
  const finish=finishes[variant];
  const windows=windowModules(variant,seedStream(517+variant));
  function render(ctx,mode){
    const relief=mode==='height',glow=mode==='glow';
    ctx.fillStyle=relief?'#a0a0a0':glow?'#000':finish.wall[0];
    ctx.fillRect(0,0,size,size);
    for(const a of windows){
      const {x,y,stepX,stepY,left,top,w,h,row,col}=a;
      if(!glow){
        ctx.fillStyle=relief?'#a4a4a4':finish.wall[a.panel];
        ctx.fillRect(x+1,y+1,stepX-2,stepY-2);
        ctx.fillStyle=relief?'#727272':variant===0?'#161f27':finish.wall[2];
        ctx.fillRect(x,y+stepY-5,stepX,variant===2?3:5);
        ctx.fillStyle=relief?'#b8b8b8':finish.sill;
        ctx.fillRect(x,y+stepY-5,stepX,1.5);
        if(variant===3){
          ctx.fillStyle=relief?'#797979':'#373a34';
          for(let rib=4;rib<stepX-1;rib+=7)ctx.fillRect(x+rib,y+2.5,2,stepY-8);
          if(row%3===2&&col%3!==1){
            ctx.fillStyle=relief?'#a0a0a0':'#7e5433';
            ctx.fillRect(x+2,y+stepY*.77,stepX-4,3.5);
          }
        }else if(variant===1){
          ctx.fillStyle=relief?'#8e8e8e':'#504743';
          ctx.fillRect(x+stepX*.11,y+stepY*.73,stepX*.77,stepY*.15);
          ctx.fillStyle=relief?'#c1c1c1':finish.sill;
          ctx.fillRect(left-3,top+h+3,w+6,3.2);
        }else if(variant===2){
          ctx.fillStyle=relief?'#b8b8b8':finish.sill;
          ctx.fillRect(x+stepX*.10,y+1,2,stepY-7);
          ctx.fillRect(x+stepX*.86,y+1,2,stepY-7);
        }
        ctx.fillStyle=relief?'#686868':'#121c23';
        ctx.fillRect(left-2,top-2,w+4,h+4);
      }
      const lit=a.activity<finish.contrast;
      ctx.fillStyle=relief?'#373737':glow&&!lit?'#000':lit?finish.lit[a.tint]:finish.dark;
      if(glow)ctx.globalAlpha=.69;
      ctx.fillRect(left,top,w,h);
      ctx.globalAlpha=1;
      if(!relief){
        ctx.fillStyle=glow?'#000':finish.dark;
        ctx.globalAlpha=glow?.71:.57;
        ctx.fillRect(left,top,w,h*(.09+.39*a.drape));
        if(a.partition>.28)
          ctx.fillRect(left+w*(.11+.62*a.partition),top+h*.61,w*.18,h*.39);
        ctx.globalAlpha=1;
      }
      ctx.fillStyle=relief?'#a4a4a4':glow?'#000':finish.wall[2];
      if(variant!==2)ctx.fillRect(left+w*.50-1.25,top,2.5,h);
      if(variant===0||variant===3)ctx.fillRect(left,top+h*.59,w,1.6);
    }
    if(!relief&&!glow){
      const grain=seedStream(832+variant);
      for(let i=0;i<2000;i++){
        ctx.fillStyle=grain()<.55?'#c4ac9623':'#141d2325';
        ctx.fillRect(grain()*size,grain()*size,1+grain()*2,.5+grain()*3);
      }
    }
  }
  const map=surface(T,size,size,ctx=>render(ctx,'color'),true);
  const emissiveMap=surface(T,size,size,ctx=>render(ctx,'glow'),true);
  const normalMap=surface(T,size,size,ctx=>{
    render(ctx,'height');
    const image=ctx.getImageData(0,0,size,size);
    const normal=ctx.createImageData(size,size);
    const sample=(x,y)=>image.data[4*(((y+size)%size)*size+((x+size)%size))]/255;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const offset=(y*size+x)*4;
      const dx=sample(x-1,y)-sample(x+1,y),dy=sample(x,y+1)-sample(x,y-1);
      const length=Math.hypot(dx,dy,1);
      normal.data[offset]=128+127*dx/length;
      normal.data[offset+1]=128+127*dy/length;
      normal.data[offset+2]=128+127/length;
      normal.data[offset+3]=255;
    }
    ctx.putImageData(normal,0,0);
  },true);
  normalMap.colorSpace=T.NoColorSpace;
  return new T.MeshStandardMaterial({map,normalMap,emissiveMap,emissive:0xffffff,
    normalScale:new T.Vector2(.62,.62),emissiveIntensity:.63,
    roughness:finish.roughness,metalness:finish.metalness,vertexColors:true});
}
