function contactMask(T,spread,opacity) {
  const size=64, pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const alpha=spread((x+.5)/size-.5,(y+.5)/size);
    pixels.fill(Math.round(alpha*255),(y*size+x)*4,(y*size+x+1)*4);
  }
  const mask=new T.DataTexture(pixels,size,size);
  mask.minFilter=T.LinearMipmapLinearFilter;
  mask.magFilter=T.LinearFilter;
  mask.generateMipmaps=true;
  mask.needsUpdate=true;
  return new T.MeshBasicMaterial({
    color:0x020508,alphaMap:mask,opacity,transparent:true,depthWrite:false,toneMapped:false,
  });
}

export function createContactMaterial(T,{oval=false}={}) {
  return contactMask(T,(u,v)=>{
    const x=Math.abs(u),y=Math.abs(v-.5);
    const r=oval?Math.hypot(x,y):Math.hypot(Math.max(0,x-.37),Math.max(0,y-.37));
    return 1-T.MathUtils.smoothstep(r,oval?.17:0,oval?.49:.13);
  },oval?.64:.58);
}

export function createActorShadowMaterial(T) {
  const material=contactMask(T,(u,v)=>{
    const head=Math.hypot(u/.155,(v-.79)/.14);
    const trunk=Math.hypot(u/.325,(v-.56)/.26);
    return 1-T.MathUtils.smoothstep(Math.min(head,trunk),.40,1);
  },.57);
  material.onBeforeCompile=shader=>{
    shader.vertexShader=`
      attribute float shadowStrength;
      attribute vec4 shadowFeet;
      varying float vShadowStrength;
      varying vec4 vShadowFeet;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vShadowStrength=shadowStrength;
      vShadowFeet=shadowFeet;
    `);
    shader.fragmentShader=`
      varying float vShadowStrength;
      varying vec4 vShadowFeet;
      float projectedLeg(vec2 point,vec2 sole){
        vec2 hip=vec2(mix(.5,sole.x,.32),.47);
        vec2 segment=hip-sole;
        float t=clamp(dot(point-sole,segment)/max(dot(segment,segment),.0001),0.,1.);
        vec2 gap=point-mix(sole,hip,t);
        return 1.-smoothstep(.045,.13,length(gap*vec2(1.,1.4)));
      }
    `+shader.fragmentShader.replace('#include <alphamap_fragment>',`
      float trunk=texture2D(alphaMap,vAlphaMapUv).g;
      float legs=max(projectedLeg(vAlphaMapUv,vShadowFeet.xy),projectedLeg(vAlphaMapUv,vShadowFeet.zw));
      diffuseColor.a*=max(trunk,.88*legs)*vShadowStrength;
    `);
  };
  return material;
}
