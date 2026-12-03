// Coronae's modular architecture. Geometry is batched by block and generated in metres.
import {addFrontages,blocksOpticsDisplay,createFrontageMaterial,frontageProjection,opticsReflectionPlane} from './frontages.js'
import {createOpticsGlazing,createOpticsLiner} from './optics-frontage.js'
import {createShowcaseReflections} from './showcase-reflections.js'
import {addStreetwallInfill,passageLots,wardPassages} from './ward-passages.js'
import {createFacade} from './facade-textures.js'

function seedStream(seed) {
  let state = seed >>> 0
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)
}

function surface(T, width, height, paint, repeat = false) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d'))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}

const posters = [
  ['EMTEKK','MERCEK','NÖRAL OPTİK','CORONAE  /  ALGILAMA SİSTEMLERİ','#96eddf','#104844'],
  ['ARASAKA','HASAT','BESİN AĞI','PROSPERION  /  KENT TEDARİĞİ','#d5e888','#344830'],
  ['HÜR LİMAN','KREDİ','SÖZLEŞME BÜROSU','FİNANS  /  BİREYSEL İŞLEMLER','#ebc58d','#503b34'],
  ['MILISAN','VULCAN','ENDÜSTRİ TEMSİLCİLİĞİ','AĞIR SANAYİ  /  SEVKİYAT','#f48466','#522c33'],
  ['EMTEKK','İZ','ALGı DENETİMDİR','PERCEPTION IS CONTROL','#e49de9','#493249'],
  ['CORONAE','HAT 06','GECE SEFERLERİ','YOLCU BİLGİ  /  ORTA KATLAR','#a4c9fe','#253e65']
]

function posterAtlas(T) {
  return surface(T,1024,1536,ctx=>{
    posters.forEach(([brand,headline,tag,foot,ink,paper],i)=>{
      ctx.save()
      ctx.translate(i%2*512, Math.floor(i/2)*512)
      ctx.fillStyle=paper
      ctx.fillRect(0,0,512,512)
      ctx.fillStyle=ink
      ctx.fillRect(24,22,462,4)
      ctx.font='bold 23px monospace'
      ctx.fillText(brand,24,59)
      ctx.textAlign='right'
      ctx.fillText('SS / 214',486,59)
      ctx.textAlign='left'
      ctx.save()
      ctx.translate(256,200)
      ctx.strokeStyle=ink
      ctx.lineWidth=5
      if(i===0 || i===4) {
        ctx.beginPath()
        ctx.moveTo(-149,0)
        ctx.bezierCurveTo(-37,-120,48,-90,149,0)
        ctx.bezierCurveTo(57,90,-45,116,-149,0)
        ctx.stroke()
        for(const r of [52,40,23]) {
          ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke()
        }
        ctx.fillRect(-7,-25,14,50)
      } else {
        for(let j=0;j<7;j++) {
          ctx.beginPath()
          ctx.moveTo(-150+j*25,64)
          ctx.lineTo(-70+j*25,-69)
          ctx.lineTo(12+j*25,64)
          ctx.stroke()
        }
      }
      ctx.restore()
      ctx.font='900 81px Arial'
      ctx.fillText(headline,21,365,470)
      ctx.font='bold 26px monospace'
      ctx.fillText(tag,25,406,465)
      ctx.fillRect(25,436,462,2)
      ctx.font='17px monospace'
      ctx.fillText(foot,25,475,465)
      ctx.restore()
    })
  })
}

// Indexed flats carry facade UVs in physical units so floor sizes survive tower setbacks.
class Batch {
  pos=[]; uv=[]; color=[]; index=[]; smooth=[]
  quad(a,b,c,d,u,v,color,uvRect,vertexNormals) {
    const n=this.pos.length/3
    this.pos.push(...a,...b,...c,...d)
    this.uv.push(...(uvRect || [0,0,0,v,u,v,u,0]))
    for(let i=0;i<4;i++)this.color.push(...color)
    this.index.push(n,n+1,n+2,n,n+2,n+3)
    if(vertexNormals)this.smooth.push({start:n,normals:vertexNormals})
  }
  tower(x,z,width,depth,base,height,cut,color=[1,1,1],topScale=1,dx=0,dz=0) {
    const a=width/2,b=depth/2,k=Math.min(cut,a*.83,b*.83)
    const ring=[[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]]
    const top=ring.map(([u,v])=>[x+dx+u*topScale,base+height,z+dz+v*topScale])
    ring.forEach(([u,v],i)=>{
      const j=(i+1)%8,[p,q]=ring[j]
      this.quad([x+u,base,z+v],top[i],top[j],[x+p,base,z+q],Math.hypot(u-p,v-q)/23,height/28,color)
    })
    const start=this.pos.length/3
    top.forEach(vertex=>{this.pos.push(...vertex);this.uv.push(vertex[0]/23,vertex[2]/28);this.color.push(...color)})
    for(let i=1;i<7;i++)this.index.push(start,start+i+1,start+i)
  }
  mesh(T,mat) {
    if(!this.index.length) return null
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
    g.setIndex(this.index);g.computeVertexNormals();g.computeBoundingSphere()
    const normal=g.getAttribute('normal')
    for(const {start,normals} of this.smooth){
      for(const [i,[x,y,z]] of normals.entries())normal.setXYZ(start+i,x,y,z)
    }
    return new T.Mesh(g,mat)
  }
}

function sign(batch,id,x,y,z,w,h,side=0) {
  const u=(id%2)/2+.002, v=1-(Math.floor(id/2)+1)/3+.002
  const U=u+.496,V=v+1/3-.004
  const across=side===0?[1,0]:[0,1]
  const p=(l,t)=>[x+across[0]*l,y+t,z+across[1]*l]
  batch.quad(p(-w/2,0),p(-w/2,h),p(w/2,h),p(w/2,0),1,1,[1,1,1],side===0?[U,v,U,V,u,V,u,v]:[u,v,u,V,U,V,U,v])
}

function optics(T) {
  const map=surface(T,1024,512,ctx=>{
    ctx.translate(512,244)
    for(let glow=1;glow>=0;glow--) {
      ctx.shadowBlur=glow?29:0;ctx.shadowColor='#abfbe4'
      ctx.strokeStyle=glow?'#a8e9d2':'#dcfff2'
      ctx.lineWidth=glow?15:6
      ctx.beginPath();ctx.moveTo(-433,0)
      ctx.bezierCurveTo(-182,-176,119,-196,433,0)
      ctx.bezierCurveTo(193,174,-153,184,-433,0);ctx.stroke()
      for(const radius of [113,93,61]){ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke()}
    }
    for(let i=0;i<72;i++) {
      const a=i*Math.PI/36
      ctx.strokeStyle='#abdfd0';ctx.lineWidth=i%3===0?4:2;ctx.beginPath()
      ctx.moveTo(Math.cos(a)*72,Math.sin(a)*72);ctx.lineTo(Math.cos(a)*89,Math.sin(a)*89);ctx.stroke()
    }
    ctx.fillStyle='#f3fffa';ctx.beginPath();ctx.ellipse(0,0,17,52,0,0,Math.PI*2);ctx.fill()
    ctx.textAlign='center';ctx.font='bold 36px monospace';ctx.fillText('E M T E K K',0,212)
  })
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-3})
}

// The principal face opens toward Mercek's western concourse.
const landmarkYaw=.91, landmarkScale=.77
function landmarkGlass(T, environment) {
  const width=1024, height=1024, rows=40, columns=48
  const tileW=width/columns, tileH=height/rows
  const tint=seedStream(214)
  const map=surface(T,width,height,ctx=>{
    ctx.fillStyle='#101b22'
    ctx.fillRect(0,0,width,height)
    for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
      const shade=14+Math.floor(tint()*16)+(row%10===9?12:0)
      const x=col*tileW,y=row*tileH
      ctx.fillStyle=`rgb(${shade},${shade+12},${shade+18})`
      ctx.fillRect(x+1,y+1,tileW-2,tileH-2)
      ctx.fillStyle='#30434b'
      ctx.fillRect(x+1,y+1,tileW-2,1)
    }
  })
  const lit=seedStream(407)
  const glow=surface(T,width,height,ctx=>{
    ctx.fillStyle='#000'
    ctx.fillRect(0,0,width,height)
    for(let row=1;row<rows;row++)for(let col=0;col<columns;col++){
      if(lit()>(row%10===9?.42:.075))continue
      const x=col*tileW,y=row*tileH
      ctx.fillStyle=lit()<.30?'#c0693f':'#4a9b9c'
      ctx.fillRect(x+tileW*.18,y+tileH*.60,tileW*.64,tileH*.12)
    }
  })
  return new T.MeshPhysicalMaterial({
    map,emissiveMap:glow,emissive:0xffffff,emissiveIntensity:1.2,
    metalness:.63,roughness:.34,clearcoat:.18,clearcoatRoughness:.34,
    envMap:environment,envMapIntensity:.087,
  })
}

function pyramid(T, materials, environment) {
  const group=new T.Group()
  group.name='Uyumayan Göz'
  const height=121, half=33
  const glass=landmarkGlass(T,environment)
  const body=new T.Mesh(new T.ConeGeometry(half*Math.SQRT2,height,4,1,false,Math.PI/4),glass)
  body.position.set(50,height/2,50);group.add(body)
  const line=[],metalGrid=[]
  const contour=(y,d,arr)=>{
    const corners=[[-d,-d],[d,-d],[d,d],[-d,d]]
    corners.forEach(([x,z],i)=>{const q=corners[(i+1)%4];arr.push(50+x,y,50+z,50+q[0],y,50+q[1])})
  }
  for(let y=4;y<height;y+=3.1)contour(y,half*(1-y/height)+.06,metalGrid)
  for(let step=-8;step<=8;step++) {
    const offset=half*step/8
    for(const side of [-1,1]) {
      metalGrid.push(50+side*(half+.07),0,50+offset,50+side*.07,height,50,50+offset,0,50+side*(half+.07),50,height,50+side*.07)
    }
  }
  for(const s of [-1,1])for(const t of [-1,1]) line.push(50+half*s,0,50+half*t,50,height,50)
  for(const y of [4,112])contour(y,half*(1-y/height)+.09,line)
  for(const [vertices,color] of [[line,0x75baa9],[metalGrid,0x263c42]]) {
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    group.add(new T.LineSegments(g,new T.LineBasicMaterial({color})))
  }
  const eye=optics(T), y=39, distance=half*(1-y/height)+.17
  for(let i=0;i<4;i++){
    const face=new T.Group(), plane=new T.Mesh(new T.PlaneGeometry(39,19.5),eye)
    plane.rotation.x=-Math.atan(half/height)
    face.add(plane);face.rotation.y=i*Math.PI/2
    face.position.set(50+Math.sin(face.rotation.y)*distance,y,50+Math.cos(face.rotation.y)*distance)
    group.add(face)
  }
  const entry=new Batch(), trim=new Batch()
  entry.tower(50,50,67,67,0,2.6,2,[.16,.22,.24])
  entry.tower(50,16.9,22,4,0,5,.35,[.08,.13,.16])
  entry.tower(50,16.75,22.9,4.6,4.85,.65,.45,[.26,.31,.32])
  for(const dx of [-10,-7,7,10]){
    entry.tower(50+dx,14.93,.62,.7,0,4.85,.1,[.24,.28,.28])
    trim.tower(50+dx,14.55,.18,.1,.23,4.11,.02,[.38,.83,.72])
  }
  trim.tower(50,14.39,22,.08,4.95,.11,.02,[.38,.83,.72])
  group.add(entry.mesh(T,materials.metal),trim.mesh(T,materials.neon))
  const nameplate=surface(T,1024,256,ctx=>{
    ctx.fillStyle='#15292d';ctx.fillRect(0,0,1024,256)
    ctx.fillStyle='#c0f5de';ctx.textAlign='center'
    ctx.font='bold 101px Arial';ctx.fillText('E M T E K K',512,133)
    ctx.font='bold 27px monospace';ctx.fillText('UYUMAYAN GÖZ    /    MERCEK MAHALLESİ',512,200)
  })
  const logo=new T.Mesh(new T.PlaneGeometry(11.8,2.95),new T.MeshBasicMaterial({map:nameplate}))
  logo.position.set(50,2.74,14.85);logo.rotation.y=Math.PI;group.add(logo)
  group.position.set(-50,0,-50)
  const pivot=new T.Group(), orientation=new T.Group()
  pivot.add(group);orientation.add(pivot)
  orientation.position.set(50,0,50)
  orientation.rotation.y=landmarkYaw
  orientation.scale.set(landmarkScale,1,landmarkScale)
  return orientation
}

function blockSeed(i,j){return (i+17)*918739+(j+17)*7309}
const tones=[
  [.60,.73,.78],[.70,.69,.68],[.62,.66,.74],[.69,.61,.69]
]
const trimColor=[[.21,.62,.59],[.77,.52,.29],[.32,.53,.75],[.71,.30,.59]]
const passageByBlock=new Map(wardPassages.map(ward=>[`${ward.i},${ward.j}`,ward]))

function styleOf(i,j) {
  if(i>=7||i>3&&j>2)return 3
  if(i<=-3&&j>=-1&&j<=6)return 1
  if(j< -2||i>=2&&i<=5&&j>=-2&&j<=1)return 2
  return 0
}

function describe(i,j) {
  const passage=passageByBlock.get(i+','+j)
  if(passage)return passageLots(passage)
  const random=seedStream(blockSeed(i,j)), style=styleOf(i,j)
  const palace=i===1 && j===-1
  const crown=(i===-8 && j===-6)||(i===-6 && j===-9)
  const observatory=i===-8&&j===-6
  const mainWidth=palace?44:30+random()*18, mainDepth=palace?44:29+random()*18
  const structures=[]
  const x=i*100+50+(random()-.5)*9, z=j*100+50+(random()-.5)*9
  let h=(style===1?145:style===2?88:style===3?52:72)*(0.63+2.1*random()**2)
  if(crown)h=3020+random()*100
  if(palace)h=3350
  const type=palace?3:Math.floor(random()*6)
  structures.push({x,z,w:mainWidth,d:mainDepth,h,type,style,observatory,cut:(type===2?0.30:0.07+random()*.12)*Math.min(mainWidth,mainDepth)})
  const positions=[[23,23],[77,23],[23,77],[77,77]]
  for(let k=0;k<positions.length;k++){
    const [cx,cz]=positions[k], px=i*100+cx,pz=j*100+cz
    const w=13+random()*5,d=13+random()*5
    if(Math.abs(px-x)<(w+mainWidth)/2+.7 && Math.abs(pz-z)<(d+mainDepth)/2+.7)continue
    structures.push({x:px,z:pz,w,d,h:10+random()*(type===5?64:32),type:k%3,style,cut:1+random()*2})
  }
  if(!palace&&!crown&&(Math.abs(i)>1||Math.abs(j)>1)&&random()<[.34,.54,.39,.27][style])
    addStreetwallInfill(structures,i,j,style,random)
  return structures
}

function addMassing(b,batch,detail,neon,ads,random,main,lowDetail) {
  const {x,z,w,d,h,style,type,cut}=b
  const tint=.80+.18*Math.sin(x*.319+z*.681)
  const color=tones[style].map(v=>v*tint), trim=trimColor[style]
  const podium=Math.min(10,h*.24), shaft=h-podium
  const shell=(width,depth,y,height,bevel,topScale=1,dx=0,dz=0)=>{
    batch.tower(x,z,width,depth,y,height,bevel,color,topScale,dx,dz)
  }
  if(b.infill){
    const setback=[.88,.96,.76][type],base=h*.74
    shell(w,d,0,base,cut)
    shell(w*setback,d*setback,base,h-base,cut*.68)
    if(!lowDetail){
      detail.tower(x,z,w*.42,d*.37,h-.04,1.14,.24,[.31,.36,.39])
      detail.tower(x,z,w*.98,d*.981,base-.25,.48,cut,[.24,.30,.33])
    }
    return
  }
  shell(w,d,0,podium,cut*.5)
  if(type===0||type===4) {
    shell(w*.9,d*.9,podium,shaft*.69,cut)
    shell(w*.73,d*.77,podium+shaft*.69,shaft*.24,cut)
    shell(w*.54,d*.54,podium+shaft*.93,shaft*.07,cut*.8,.86)
  } else if(type===1||type===5) {
    shell(w*.90,d*.95,podium,shaft*.74,cut,.92)
    const y=podium+shaft*.74
    batch.tower(x-w*.17,z,w*.47,d*.72,y,shaft*.26,cut*.51,color,.95)
    batch.tower(x+w*.20,z,w*.25,d*.70,y,shaft*.14,cut*.32,color)
  } else if(type===2) {
    shell(w*.94,d*.89,podium,shaft*.87,cut,.76)
    shell(w*.63,d*.62,podium+shaft*.87,shaft*.13,cut*.64,.91)
  } else {
    shell(w*.94,d*.94,podium,shaft*.37,cut,.87)
    shell(w*.74,d*.74,podium+shaft*.37,shaft*.52,cut*.7,.49)
    shell(w*.35,d*.35,podium+shaft*.89,shaft*.11,cut*.4,.10)
  }
  if(lowDetail)return
  const cap=type===1||type===5?.44:type===3?.10:.51
  detail.tower(x,z,w*cap,d*cap,h-.08,1.1,.8,[.34,.39,.43])
  detail.tower(x+1,z,w*.23,d*.19,h+.95,1.7,.32,[.45,.48,.50])
  if(main){
    // Projecting facade ribs shade the glass. Each kit has a different structural rhythm.
    const front=z-d*(type===2?.445:.455), band=type===3?.34:type===1?.62:.65
    if(type===0||type===4) {
      for(const side of [-1,1]) {
        const ax=x+side*w*.32
        detail.tower(ax,front,.78,1.05,podium,shaft*band,.14,[.23,.31,.35])
        if(type===4)neon.quad([ax-.12,podium+2,front-.54],[ax-.12,podium+shaft*band,front-.54],[ax+.12,podium+shaft*band,front-.54],[ax+.12,podium+2,front-.54],1,1,trim)
      }
    } else if(type===1 || type===5) {
      const upper=Math.min(shaft*.73,168)
      for(let y=podium+4;y<podium+upper;y+=12) {
        const w2=w*(.91-(y-podium)/shaft*.07)
        detail.tower(x,z,w2,d*.963,y,.68,cut,[.26,.35,.38])
      }
    } else if(type===3){
      const extent=Math.min(shaft*.36,240)
      for(let n=0;n<4;n++){
        const y0=podium+n*extent/4,y1=y0+extent/4
        const a=x-w*(.32-n*.013),b=x+w*(.32-n*.013)
        const z0=z-d*(.48-n*.009),z1=z0+d*.009
        for(const [u,v] of [[a,b],[b,a]]){
          detail.quad([u-.34,y0,z0],[v-.34,y1,z1],[v+.34,y1,z1],[u+.34,y0,z0],1,1,[.38,.44,.46])
        }
      }
    }
    const spire=type===3?Math.min(93,h*.19):5+random()*9
    if(!b.observatory){
      detail.tower(x-1,z+1,.65,.65,h+1,spire,.12,[.56,.62,.64],.35)
      neon.tower(x-1,z+1,.6,.6,h+spire,.66,.18,[1,.28,.16])
    }
    if(type===0 || type===4) {
      const yy=podium+shaft*.69
      detail.tower(x,z,w*.94,d*.94,yy-1.1,1.05,cut,[.29,.32,.37])
      neon.tower(x,z,w*.946,d*.946,yy-.33,.27,cut,trim)
    }
    if(type===2) {
      for(const f of [.20,.38,.56]){
        const yy=podium+shaft*f, scale=1-f*.24/.87
        detail.tower(x,z,w*.965*scale,d*.915*scale,yy,.64,cut*scale,[.34,.41,.45])
      }
    }
  }
  // Large displays are separate from the storefronts at pavement level.
  const north=z-d/2
  if(main){
    const id=Math.floor(random()*posters.length), sw=Math.min(w*.37,15)
    const sy=Math.min(shaft*.12,13)+podium
    detail.tower(x,north,sw+1,1.4,sy-.45,sw+1,.16,[.19,.24,.27])
    sign(ads,id,x,sy,north-.73,sw,sw)
  }
}

function meshGroup(T,batches,materials) {
  const group=new T.Group()
  batches.forEach((b,i)=>{const mesh=b.mesh(T,materials[i]);if(mesh)group.add(mesh)})
  return group
}

function makeChunk(T,chunk,materials,detailed) {
  const batches=Array.from({length:detailed?13:4},()=>new Batch())
  const storefront={metal:batches[4],emission:batches[5],picture:batches[7],
    glazing:batches[8],lens:batches[9],alloy:batches[10],satin:batches[11],liner:batches[12]}
  for(const cell of chunk.cells){
    const random=seedStream(blockSeed(cell.i,cell.j)+527)
    cell.towers.forEach((building,index)=>{
      addMassing(building,batches[building.style],batches[4],batches[5],batches[6],random,index===0,!detailed)
      if(detailed)addFrontages(building,cell.i,cell.j,index,storefront)
    })
  }
  const group=meshGroup(T,batches,detailed?[...materials.walls,materials.metal,materials.neon,materials.ads,
    materials.frontage,materials.showcaseGlass,materials.opticsGlass,materials.opticsAlloy,
    materials.opticsSatin,materials.opticsLiner]:materials.far)
  if(detailed){
    group.userData.shadowWalls=group.children.filter(mesh=>materials.walls.includes(mesh.material))
    for(const mesh of group.children)mesh.receiveShadow=true
  }
  return group
}

function setChunkShadows(chunk,quality){
  if(!chunk.detail)return
  const cast=quality>=2&&chunk.distance<104
  for(const mesh of chunk.detail.userData.shadowWalls)mesh.castShadow=cast
}

function disposeGroup(group){
  group.traverse(object=>object.geometry?.dispose())
  group.removeFromParent()
}

export function makeArchitecture(scene,T,alloyMaps) {
  const walls=Array.from({length:4},(_,i)=>createFacade(T,i,surface,seedStream))
  const far=walls.map(wall=>{
    const material=wall.clone()
    material.normalMap=null
    return material
  })
  const metal=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:.47,roughness:.66})
  const neon=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  const atlas=posterAtlas(T)
  const ads=new T.MeshBasicMaterial({map:atlas,side:T.DoubleSide,toneMapped:false})
  const displayClock={value:0}
  ads.onBeforeCompile=shader=>{
    shader.uniforms.displayClock=displayClock
    shader.fragmentShader="uniform float displayClock;\n"+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>', `
      vec2 tiles = vec2(2.,3.);
      vec2 tile = floor(vMapUv * tiles);
      vec2 localUv = fract(vMapUv * tiles);
      float phase = mod(displayClock + tile.x*5. + tile.y*3., 23.);
      if(phase>16.) tile.y = mod(tile.y+1.,3.);
      vec4 display = texture2D(map,(tile+localUv)/tiles);
      float sweep = fract(localUv.y-displayClock*.135);
      display.rgb *= .95+.09*smoothstep(.88,1.,sweep);
      diffuseColor *= display;
    `)
  }
  const frontage=createFrontageMaterial(T,surface)
  const {material:showcaseGlass,uniforms:showcaseUniforms}=createOpticsGlazing(T,surface)
  const opticsGlass=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.18,metalness:.35,
    clearcoat:1,clearcoatRoughness:.11,envMapIntensity:.71})
  opticsGlass.name='Mercek coated optical assemblies'
  const opticsAlloy=new T.MeshPhysicalMaterial({vertexColors:true,metalness:.67,anisotropy:.52,
    roughness:alloyMaps?1:.48,normalScale:new T.Vector2(.41,.41),...alloyMaps})
  opticsAlloy.name='Mercek machined alloy'
  const opticsSatin=new T.MeshStandardMaterial({vertexColors:true,metalness:.34,roughness:.65,
    normalMap:alloyMaps?.normalMap??null,normalScale:new T.Vector2(.19,.19)})
  opticsSatin.name='Mercek satin enclosure trim'
  const opticsLiner=createOpticsLiner(T,surface)
  const materials={walls,metal,neon,ads,frontage,showcaseGlass,opticsGlass,opticsAlloy,opticsSatin,opticsLiner,far}
  const root=new T.Group()
  root.name='Coronae / architecture'
  scene.add(root)
  root.add(pyramid(T,materials,scene.environment))
  const chunks=[],cells=new Map(), active=new Set()
  let count=1
  for(let ci=-11;ci<11;ci+=4)for(let cj=-11;cj<11;cj+=4){
    const chunk={cx:(ci+2)*100,cz:(cj+2)*100,cells:[],base:null,detail:null}
    for(let i=ci;i<Math.min(11,ci+4);i++)for(let j=cj;j<Math.min(11,cj+4);j++){
      if(i>=-1&&i<=0&&j>=-1&&j<=0)continue
      const towers=describe(i,j)
      cells.set(i+','+j,towers)
      chunk.cells.push({i,j,towers})
      count+=towers.length
    }
    chunk.base=makeChunk(T,chunk,materials,false)
    root.add(chunk.base);chunks.push(chunk)
  }
  const opticWard=wardPassages.find(ward=>ward.id==='optics')
  const glassPlanes=cells.get(`${opticWard.i},${opticWard.j}`).map((b,index)=>opticsReflectionPlane(b,index===0)).filter(Boolean)
  const showcaseReflections=createShowcaseReflections(T,scene,showcaseGlass,showcaseUniforms,glassPlanes)
  let previousX=Infinity,previousZ=Infinity,previousQ='',lastTime=-1
  function update(x,z,quality='medium',time=0,occluded=false){
    root.visible=!occluded
    if(occluded)return
    displayClock.value=time
    if(Math.abs(x-previousX)<14&&Math.abs(z-previousZ)<14&&quality===previousQ&&active.size===0)return
    const q=typeof quality==='number'?quality:({low:0,medium:1,high:2,ultra:3})[String(quality).toLowerCase()]??1
    const radius=200+Math.min(3,Math.max(0,q))*92
    if(Math.abs(x-previousX)>=14||Math.abs(z-previousZ)>=14||previousQ!==quality){
      previousX=x;previousZ=z;previousQ=quality
      active.clear()
      for(const chunk of chunks){
        const dx=Math.max(0,Math.abs(x-chunk.cx)-200),dz=Math.max(0,Math.abs(z-chunk.cz)-200)
        chunk.distance=Math.hypot(dx,dz)
        chunk.base.visible=chunk.distance<1850&&!chunk.detail
        if(chunk.distance<radius&&!chunk.detail)active.add(chunk)
        if(chunk.detail&&chunk.distance>radius+140){
          disposeGroup(chunk.detail);chunk.detail=null;chunk.base.visible=chunk.distance<1850
        }
        setChunkShadows(chunk,q)
      }
    }
    if(active.size && (time!==lastTime || time===0)){
      const next=[...active].sort((a,b)=>a.distance-b.distance)[0]
      active.delete(next)
      next.detail=makeChunk(T,next,materials,true)
      setChunkShadows(next,q)
      root.add(next.detail);next.base.visible=false;lastTime=time
    }
  }
  function blocked(x,z,r=.42,y=0) {
    if(y<121&&Math.abs(x-50)<39+r&&Math.abs(z-50)<39+r){
      const dx=(x-50)/landmarkScale,dz=(z-50)/landmarkScale
      const ux=dx*Math.cos(landmarkYaw)-dz*Math.sin(landmarkYaw)
      const uz=dx*Math.sin(landmarkYaw)+dz*Math.cos(landmarkYaw)
      const padding=r/landmarkScale
      if(Math.abs(ux)<=33.55+padding&&Math.abs(uz)<=33.55+padding)return true
      if(Math.abs(ux)<=11.45+padding&&Math.abs(uz+33.25)<=2.3+padding)return true
    }
    const lot=cells.get(Math.floor(x/100)+','+Math.floor(z/100))
    if(!lot)return false
    return lot.some((b,index)=>(y<b.h+3&&Math.abs(x-b.x)<b.w/2+r+frontageProjection&&
      Math.abs(z-b.z)<b.d/2+r+frontageProjection)||blocksOpticsDisplay(b,index===0,x,z,r,y))
  }
  return {update,blocked,count,showcaseReflections,visible:()=>root.visible,crownTower:{...cells.get('-8,-6')[0]},dispose(){
    showcaseReflections.dispose()
    root.traverse(item=>item.geometry?.dispose())
    const owned=new Set()
    root.traverse(item=>{if(item.material)owned.add(item.material)})
    for(const mat of [...walls,...far,metal,ads,neon,frontage,showcaseGlass,opticsGlass,opticsAlloy,opticsSatin,opticsLiner])owned.add(mat)
    const textures=new Set()
    for(const mat of owned){
      for(const tex of [mat.map,mat.emissiveMap,mat.normalMap,mat.roughnessMap])if(tex)textures.add(tex)
      mat.dispose()
    }
    for(const tex of textures)tex.dispose()
    root.removeFromParent()
  }}
}
