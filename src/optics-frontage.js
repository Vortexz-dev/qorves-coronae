import {passagePoint,wardPassages} from './ward-passages.js';
import {opticalCanopyColor,wardCanopyLamp} from './ward-street-kit.js';

const graphite=[.022,.030,.040];
const backing=[.027,.042,.047];
const brushedSteel=[.16,.19,.20];
const trim=[.055,.072,.089];
const gasket=[.008,.012,.015];
const warmWhite=[.76,.63,.43];
const coolWhite=[.42,.70,.71];
const lensColors=[[.013,.061,.071],[.022,.033,.073],[.068,.036,.022],[.021,.051,.033]];
const ceramic=[.075,.143,.155];
const instrumentEdge=[.21,.31,.32];
const apertureEdge=[.36,.45,.48];
const apertureTint=[.044,.103,.118];
const alloyTileMetres=.34;
export const opticsDisplayDepth=.682;
export const opticsSignDepth=.656;
export const opticsGlassDepth=opticsDisplayDepth-.073;

export async function loadOpticsAlloy(T){
  const loader=new T.TextureLoader();
  const base=new URL('assets/optics/',document.baseURI);
  const results=await Promise.allSettled(['color','normal','roughness'].map(channel=>
    loader.loadAsync(new URL(`alloy-${channel}.webp`,base).href)));
  if(results.some(result=>result.status==='rejected')){
    for(const result of results)if(result.status==='fulfilled')result.value.dispose();
    return null;
  }
  const [map,normalMap,roughnessMap]=results.map(result=>result.value);
  map.colorSpace=T.SRGBColorSpace;
  for(const texture of [map,normalMap,roughnessMap]){
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.anisotropy=4;
  }
  return {map,normalMap,roughnessMap};
}

export function createOpticsLiner(T,surface){
  const bakedStrip=surface(T,192,256,ctx=>{
    const falloff=ctx.createLinearGradient(0,0,0,256);
    for(const [height,color] of [[0,'#6d888d'],[.24,'#415960'],[.62,'#314850'],[1,'#222c34']])
      falloff.addColorStop(height,color);
    ctx.fillStyle=falloff;
    ctx.fillRect(0,0,192,256);
    const edges=ctx.createLinearGradient(0,0,192,0);
    for(const [width,alpha] of [[0,.61],[.14,.12],[.5,0],[.86,.12],[1,.61]])
      edges.addColorStop(width,`rgba(3,10,13,${alpha})`);
    ctx.fillStyle=edges;
    ctx.fillRect(0,0,192,256);
    ctx.fillStyle='rgba(14,27,32,.57)';
    for(let row=1;row<=6;row++)ctx.fillRect(0,row*256/7,192,1.2);
  });
  return new T.MeshStandardMaterial({color:0x65777d,map:bakedStrip,roughness:.79,metalness:.1,
    emissive:0xcde5e3,emissiveMap:bakedStrip,emissiveIntensity:.57});
}

export function createOpticsGlazing(T,surface){
  const uniforms={showcaseMirrorMap:{value:null},showcaseMirrorDepth:{value:null},showcaseMirrorMatrix:{value:new T.Matrix4()},
    showcaseMirrorUnproject:{value:new T.Matrix4()},showcaseMirrorEye:{value:new T.Vector3()},
    showcaseMirrorInfo:{value:new T.Vector4()},showcaseMirrorTexel:{value:new T.Vector2()}};
  const roughnessMap=surface(T,192,192,ctx=>{
    ctx.fillStyle='#949494';
    ctx.fillRect(0,0,192,192);
    const dust=ctx.createLinearGradient(0,160,0,192);
    dust.addColorStop(0,'rgba(190,190,190,0)');
    dust.addColorStop(1,'rgba(217,217,217,.6)');
    ctx.fillStyle=dust;
    ctx.fillRect(0,160,192,32);
    ctx.fillStyle='rgba(219,219,219,.19)';
    for(let streak=0;streak<21;streak++){
      const x=(streak*47+13)%191,y=(streak*73+49)%186;
      ctx.fillRect(x,y,streak%5===0?2:1,3+streak%11);
    }
  });
  roughnessMap.colorSpace=T.NoColorSpace;
  const glazing=new T.MeshPhysicalMaterial({color:0x677e86,roughness:.28,roughnessMap,clearcoat:.72,
    clearcoatRoughness:.10,transparent:true,opacity:.102,depthWrite:false,envMapIntensity:.82});
  glazing.name='Mercek laminated showcase glass';
  const ward=wardPassages.find(passage=>passage.id==='optics');
  const strips=wardCanopyLamp.along.map(along=>passagePoint(ward,along));
  glazing.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.uniforms.showcaseCanopyZ={value:new T.Vector3(...strips.map(strip=>strip.z))};
    shader.uniforms.showcaseCanopy={value:new T.Vector4(strips[0].x,
      wardCanopyLamp.height-wardCanopyLamp.thickness/2,
      ward.halfWidth-wardCanopyLamp.endClearance/2,wardCanopyLamp.width/2)};
    shader.uniforms.showcaseCanopyColor={value:new T.Color(opticalCanopyColor)};
    shader.uniforms.showcasePassageWidth={value:ward.halfWidth*2};
    shader.vertexShader='varying vec3 vShowcaseWorld;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nvShowcaseWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
    shader.fragmentShader=`
      varying vec3 vShowcaseWorld;
      uniform vec4 showcaseCanopy;
      uniform vec3 showcaseCanopyZ,showcaseCanopyColor;
      uniform float showcasePassageWidth;
      uniform sampler2D showcaseMirrorMap,showcaseMirrorDepth;
      uniform mat4 showcaseMirrorMatrix,showcaseMirrorUnproject;
      uniform vec3 showcaseMirrorEye;
      uniform vec4 showcaseMirrorInfo;
      uniform vec2 showcaseMirrorTexel;
    `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float facing = saturate(dot(normalize(vViewPosition), normal));
      float grazing = pow(1.0 - facing, 4.5);
      vec3 ray = reflect(normalize(vShowcaseWorld-cameraPosition), transformNormalByInverseViewMatrix(normal,viewMatrix));
      float travel = (showcaseCanopy.y-vShowcaseWorld.y) / max(.0001,ray.y);
      vec3 hit = vShowcaseWorld + ray*travel;
      vec3 offsets = abs(vec3(hit.z)-showcaseCanopyZ);
      float stripe = min(offsets.x,min(offsets.y,offsets.z));
      float lineBlur = max(.055 + min(30.0,travel)*.022,.65*fwidth(stripe));
      float row = 1.0-smoothstep(showcaseCanopy.w-showcaseCanopy.w*.48,showcaseCanopy.w+lineBlur,stripe);
      float endBlur = max(.16,.65*fwidth(hit.x));
      float span = 1.0-smoothstep(showcaseCanopy.z-endBlur,showcaseCanopy.z+endBlur,abs(hit.x-showcaseCanopy.x));
      float bounce = row*span*(1.0-smoothstep(14.0,28.0,travel))*step(.0001,ray.y)*step(0.0,travel);
      diffuseColor.a = mix(diffuseColor.a, .40, grazing);
      float paneDistance = abs(dot(showcaseMirrorInfo.xy,vShowcaseWorld.xz)-showcaseMirrorInfo.z);
      float originalPoseShift=distance(showcaseMirrorEye,cameraPosition);
      float activeMirror=0.0;
      if(showcaseMirrorInfo.w>.5 && paneDistance<.025 && originalPoseShift<1.35){
        vec4 projected = showcaseMirrorMatrix*vec4(vShowcaseWorld,1.0);
        bool resolvedDepth=originalPoseShift<=.002;
        if(originalPoseShift>.002){
          float normalSpeed=max(.20,dot(ray.xz,showcaseMirrorInfo.xy));
          float travelDepth=min(55.0,showcasePassageWidth/normalSpeed);
          for(int refinement=0;refinement<2;refinement++){
            vec4 samplePoint=showcaseMirrorMatrix*vec4(vShowcaseWorld+ray*travelDepth,1.0);
            vec2 sampleUv=samplePoint.xy/max(.0001,samplePoint.w);
            if(samplePoint.w<.001 || any(lessThan(sampleUv,vec2(.001))) || any(greaterThan(sampleUv,vec2(.999))))break;
            float recordedDepth=texture2D(showcaseMirrorDepth,sampleUv).r;
            if(recordedDepth>=.99999)break;
            vec4 rendered=showcaseMirrorUnproject*vec4(sampleUv*2.0-1.0,recordedDepth*2.0-1.0,1.0);
            if(abs(rendered.w)<.00001)break;
            vec3 scenePoint=rendered.xyz/rendered.w;
            float corrected=dot(scenePoint-vShowcaseWorld,ray);
            if(corrected<.02 || corrected>90.0)break;
            travelDepth=corrected;
            resolvedDepth=true;
          }
          projected=showcaseMirrorMatrix*vec4(vShowcaseWorld+ray*travelDepth,1.0);
        }
        vec2 projectedUv = projected.xy/max(.0001,projected.w);
        float border = min(min(projectedUv.x,projectedUv.y),min(1.0-projectedUv.x,1.0-projectedUv.y));
        activeMirror = resolvedDepth?smoothstep(.004,.030,border)*step(.001,projected.w):0.0;
        if(activeMirror>.001){
          vec2 blur = showcaseMirrorTexel*(.28+1.35*roughnessFactor);
          vec3 reflected = texture2D(showcaseMirrorMap,projectedUv).rgb*.34;
          reflected += texture2D(showcaseMirrorMap,projectedUv+blur).rgb*.165;
          reflected += texture2D(showcaseMirrorMap,projectedUv-blur).rgb*.165;
          reflected += texture2D(showcaseMirrorMap,projectedUv+blur*vec2(1.0,-1.0)).rgb*.165;
          reflected += texture2D(showcaseMirrorMap,projectedUv+blur*vec2(-1.0,1.0)).rgb*.165;
          float coverage = activeMirror * mix(.58,.84,grazing);
          outgoingLight = mix(outgoingLight, reflected,coverage);
          diffuseColor.a = max(diffuseColor.a,activeMirror*mix(.145,.52,grazing));
        }
      }
      // The finite strip is filtered here and omitted from the low-resolution scene capture.
      outgoingLight += showcaseCanopyColor*bounce*(.91 + .36*grazing);
      diffuseColor.a += bounce*.12;
      #include <opaque_fragment>
    `);
  };
  return {material:glazing,uniforms};
}

export function addOpticsDisplay({point,width,height,signBottom,id,frame,metal,emission,glazing,lens,alloy,satin,liner}){
  const uv=(...coords)=>coords.map(value=>value/alloyTileMetres);
  const mapped=batch=>batch===alloy||batch===satin;
  function front(batch,a,b,low,high,z,color){
    batch.quad(point(a,low,z),point(a,high,z),point(b,high,z),point(b,low,z),1,1,color,
      mapped(batch)?uv(a,low,a,high,b,high,b,low):undefined);
  }
  function box(batch,a,b,low,high,rear,face,color){
    const p=point;
    front(batch,a,b,low,high,face,color);
    const hasMap=mapped(batch);
    batch.quad(p(a,low,rear),p(a,high,rear),p(a,high,face),p(a,low,face),1,1,color,
      hasMap?uv(rear,low,rear,high,face,high,face,low):undefined);
    batch.quad(p(b,low,face),p(b,high,face),p(b,high,rear),p(b,low,rear),1,1,color,
      hasMap?uv(face,low,face,high,rear,high,rear,low):undefined);
    batch.quad(p(a,high,rear),p(b,high,rear),p(b,high,face),p(a,high,face),1,1,color,
      hasMap?uv(a,rear,b,rear,b,face,a,face):undefined);
    batch.quad(p(a,low,face),p(b,low,face),p(b,low,rear),p(a,low,rear),1,1,color,
      hasMap?uv(a,face,b,face,b,rear,a,rear):undefined);
  }
  function optic(x,y,r,rear,finish,tint,bezel=brushedSteel){
    const zero=point(0,0,0);
    const lensRim=.19,lensAxial=Math.sqrt(1-lensRim*lensRim);
    const segments=r>=.19?64:36;
    const aperture=r*(r<.13?.655:.72);
    function polar(index,radius,z){
      const angle=index*2*Math.PI/segments;
      return point(x+Math.cos(angle)*radius,y+Math.sin(angle)*radius,z);
    }
    function opticNormal(index,radial,axial){
      const angle=index*2*Math.PI/segments;
      return point(Math.cos(angle)*radial,Math.sin(angle)*radial,axial).map((value,axis)=>value-zero[axis]);
    }
    function shell(index,baseRadius,endRadius,baseZ,endZ,color){
      const end=index+1;
      const a=index*2*Math.PI*r/segments,b=end*2*Math.PI*r/segments;
      const axial=endZ-baseZ,radial=endRadius-baseRadius;
      const span=Math.hypot(axial,radial),scale=span*1.72,w=baseZ*1.72;
      const first=opticNormal(index,axial/span,-radial/span),last=opticNormal(end,axial/span,-radial/span);
      alloy.quad(polar(index,baseRadius,baseZ),polar(index,endRadius,endZ),
        polar(end,endRadius,endZ),polar(end,baseRadius,baseZ),1,1,color,uv(a,w,a,w+scale,b,w+scale,b,w),
        [first,first,last,last]);
    }
    const recess=.024,inset=r*.89-aperture,bevelSlope=Math.hypot(recess,inset);
    for(let i=0;i<segments;i++){
      const end=i+1;
      const barrel=r*.939,rim=r*.976;
      const notch=r*1.012;
      shell(i,barrel,barrel,rear,finish-.067,trim);
      shell(i,barrel,notch,finish-.067,finish-.052,trim);
      shell(i,notch,notch,finish-.052,finish-.031,graphite);
      shell(i,notch,rim,finish-.031,finish-.019,trim);
      shell(i,rim,r*.89,finish-.019,finish,bezel);
      const innerFirst=opticNormal(i,-recess/bevelSlope,inset/bevelSlope);
      const innerLast=opticNormal(end,-recess/bevelSlope,inset/bevelSlope);
      metal.quad(polar(i,r*.89,finish),polar(i,aperture,finish-recess),polar(end,aperture,finish-recess),
        polar(end,r*.89,finish),1,1,r<.13?trim:gasket,undefined,[innerFirst,innerFirst,innerLast,innerLast]);
      if(i%2===0)lens.quad(polar(i,aperture,finish-.024),point(x,y,finish-.011),
        polar(i+2,aperture,finish-.024),polar(end,aperture,finish-.024),1,1,tint,undefined,
        [opticNormal(i,lensRim,lensAxial),opticNormal(0,0,1),opticNormal(i+2,lensRim,lensAxial),opticNormal(end,lensRim,lensAxial)]);
    }
  }
  function calibrationRig(x,y,bay,tint){
    const arm=Math.min(.39,bay*.22),height=.253;
    const feet=[x-arm*.72,x+arm*.72];
    for(const foot of feet)box(metal,foot-.053,foot+.053,y,y+.036,.124,.471,gasket);
    box(alloy,x-arm,x+arm,y+.035,y+.095,.095,.477,trim);
    front(satin,x-arm+.033,x+arm-.033,y+.052,y+.066,.478,instrumentEdge);
    const square=x+arm*.44;
    box(metal,square-.100,square+.111,y+.09,y+.266,.13,.392,ceramic);
    box(alloy,square-.066,square+.067,y+.266,y+.31,.15,.373,brushedSteel);
    optic(square,y+.196,.073,.22,.455,tint,apertureEdge);
    box(alloy,x-arm*.66,x-arm*.30,y+.09,y+height,.117,.271,trim);
    optic(x-arm*.48,y+height,.098,.21,.386,apertureTint,apertureEdge);
    front(emission,square-.048,square+.045,y+.105,y+.116,.394,[.23,.59,.51]);
  }
  function visionVisor(x,y,bay,tint){
    const eyeGap=Math.min(.118,bay*.077),r=eyeGap*.82,left=x-eyeGap,right=x+eyeGap;
    box(metal,x-.32,x+.32,y,y+.034,.127,.432,graphite);
    for(const side of [-1,1]){
      const eye=x+side*eyeGap;
      box(alloy,eye-r*.53,eye+r*.53,y+.031,y+.139,.19,.285,trim);
      optic(eye,y+.158,r,.21,.458,tint.map((value,channel)=>.55*value+.45*apertureTint[channel]),apertureEdge);
      const hinge=x+side*(eyeGap+r+.011);
      box(alloy,hinge-.016,hinge+.016,y+.115,y+.206,.183,.426,trim);
      front(satin,hinge-.013,hinge+.013,y+.127,y+.198,.427,instrumentEdge);
      box(metal,eye-.029,eye+.029,y+.034,y+.237,.143,.213,graphite);
    }
    box(metal,left,right,y+.167,y+.202,.185,.401,ceramic);
    box(alloy,left-.064,right+.064,y+.236,y+.254,.128,.302,brushedSteel);
    front(satin,left-.060,right+.060,y+.235,y+.252,.303,instrumentEdge);
    front(emission,x-.026,x+.026,y+.183,y+.191,.403,[.25,.63,.59]);
  }
  const half=width/2,sill=.71,top=signBottom-.075,doorWidth=Math.min(1.76,width*.17);
  const doorCenter=(id%2?1:-1)*Math.min(1.5,width*.12);
  const doorLeft=doorCenter-doorWidth/2,doorRight=doorCenter+doorWidth/2;
  const flush=.055,edge=opticsDisplayDepth-.002,glass=opticsGlassDepth;
  const frameTone=frame.map(channel=>channel*.29);
  box(metal,-half,half,signBottom,height,flush,opticsSignDepth,graphite);
  box(metal,-half,half,top,signBottom,flush,edge,frameTone);
  box(metal,-half,half,top-.036,top,edge-.036,edge+.001,trim);

  for(const [start,end] of [[-half,doorLeft],[doorRight,half]]){
    const span=end-start,divisions=span>7.2?3:span>3.65?2:1;
    box(metal,start,end,.20,sill-.028,flush,edge,graphite);
    box(metal,start+.02,end-.02,.27,.32,edge-.029,edge+.001,trim);
    box(satin,start,end,sill-.028,sill+.047,flush,edge+.001,brushedSteel);
    box(metal,start+.02,end-.02,sill-.07,sill-.045,edge-.024,edge+.001,gasket);
    for(let i=0;i<=divisions;i++){
      const x=start+span*i/divisions;
      const a=Math.max(start,x-.043),b=Math.min(end,x+.043);
      box(metal,a,b,sill+.047,top-.036,flush,edge,frameTone);
      front(metal,a,b,sill+.047,top-.036,edge+.002,trim);
    }
    for(let i=0;i<divisions;i++){
      const a=start+span*i/divisions+.043,b=start+span*(i+1)/divisions-.043;
      const bay=b-a,center=(a+b)/2;
      const mode=(id+(start<0?0:1)+i)%4;
      const instrument=sill+(top-sill)*.24;
      const upper=sill+(top-sill)*.67;
      const led=mode%2?coolWhite:warmWhite;
      front(liner,a,b,sill,top,flush,[1,1,1]);
      front(glazing,a,b,sill+.044,top-.008,glass,[1,1,1]);
      box(metal,a,b,top-.11,top-.034,.095,.53,graphite);
      box(emission,a+.075,b-.075,top-.116,top-.11,.39,.47,led);
      const plinthWidth=Math.min(.38,bay*.24);
      box(metal,center-plinthWidth,center+plinthWidth,.48,.57,edge-.017,edge+.001,trim);
      for(let vent=0;vent<3;vent++){
        const y=.495+vent*.021;
        front(metal,center-plinthWidth+.044,center+plinthWidth-.044,y,y+.010,edge+.002,gasket);
      }
      for(const y of [instrument,upper]){
        box(satin,a+.081,b-.081,y-.035,y+.019,.09,.48,trim);
        front(satin,a+.081,b-.081,y-.035,y+.019,.481,brushedSteel);
      }
      const radius=Math.min(.255,bay*.102)*(mode===2?.80:1);
      const tint=lensColors[(id+i)%lensColors.length];
      if(mode===2)calibrationRig(center,instrument+.019,bay,tint);
      else if(mode===3){
        visionVisor(center-bay*.22,instrument+.019,bay,tint);
        visionVisor(center+bay*.22,instrument+.019,bay,lensColors[(id+2)%lensColors.length]);
      }else{
        const shifts=mode===0?[-.25,.24]:[-.29,.03,.31];
        for(const shift of shifts){
          const x=center+bay*shift;
          const r=radius*(Math.abs(shift)<.05?1.2:shift>0?.89:.70);
          box(metal,x-r*.66,x+r*.66,instrument+.019,instrument+r*.24,.15,.40,graphite);
          optic(x,instrument+r*1.18,r,.17,.435,tint);
        }
      }
      if(mode%2===0){
        const x=center-bay*.16;
        box(metal,x-bay*.19,x+bay*.19,upper+.019,upper+.27,.14,.42,trim);
        front(emission,x-bay*.13,x+bay*.13,upper+.086,upper+.19,.423,[.22,.44,.46]);
        for(let line=0;line<3;line++){
          const y=upper+.104+line*.023;
          front(emission,x-bay*.10,x+bay*(.07-line*.017),y,y+.007,.425,coolWhite);
        }
        const size=Math.min(.21,radius), holder=center+bay*.28;
        optic(holder,upper+size*1.16,size,.16,.42,lensColors[(id+2)%lensColors.length]);
      }else{
        for(let item=0;item<4;item++){
          const x=a+bay*(.20+item*.20),r=Math.min(.16,bay*.064);
          const finish=.39+item%2*.025;
          box(metal,x-r,x+r,upper+.02,upper+.243,.13,finish,backing);
          box(metal,x-r*.86,x+r*.86,upper+.25,upper+.276,.13,finish,brushedSteel);
          front(emission,x-r*.47,x+r*.47,upper+.175,upper+.192,finish+.002,led);
        }
      }
    }
  }
  box(metal,doorLeft+.006,doorRight-.006,.16,top,flush,.39,frameTone);
  box(metal,doorLeft+.075,doorRight-.075,.19,top-.08,.39,.418,gasket);
  const doorWidthInside=doorRight-doorLeft-.24;
  const doorTop=Math.min(top-.16,2.72);
  for(const side of [-1,1]){
    const x=doorCenter+side*doorWidthInside/4;
    const w=doorWidthInside/4-.018;
    box(metal,x-w,x+w,.22,doorTop,.41,.445,graphite);
    front(metal,x-w+.075,x+w-.075,.93,doorTop-.17,.447,backing);
    front(glazing,x-w+.075,x+w-.075,.93,doorTop-.17,.456,[1,1,1]);
    front(alloy,x-w+.022,x+w-.022,.24,.37,.453,brushedSteel);
    const handle=doorCenter+side*.073;
    box(alloy,handle-.016,handle+.016,.99,1.22,.444,.502,brushedSteel);
  }
  box(metal,doorCenter-.24,doorCenter+.24,doorTop+.059,doorTop+.115,.42,.472,trim);
  front(emission,doorCenter-.21,doorCenter+.21,doorTop+.076,doorTop+.096,.474,coolWhite);
}
