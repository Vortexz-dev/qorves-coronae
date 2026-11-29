import * as T from 'three';

// Curbside exhaust grilles sit between the traffic lanes and storefronts.
export function createStreetVapour(scene){
  const count=25, layers=8;
  const outlet=new T.InstancedMesh(new T.BoxGeometry(1.4,.07,.58),new T.MeshStandardMaterial({color:0x394348,metalness:.7,roughness:.54}),count);
  const slots=new T.InstancedMesh(new T.BoxGeometry(.08,.03,.47),new T.MeshBasicMaterial({color:0x13181c}),count*7);
  const centres=new Float32Array(count*layers*3), phases=new Float32Array(count*layers);

  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(centres,3));
  geometry.setAttribute('phase',new T.BufferAttribute(phases,1));
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:{value:0},px:{value:400},density:{value:.6}},
    vertexShader:`attribute float phase;uniform float clock,px;varying float age;
    void main(){age=fract(phase+clock*.21);vec3 p=position;
    p.y+=age*5.;p.x+=age*age*2.2+sin(phase*36.+clock)*age*.35;
    p.z+=cos(phase*27.+clock*.7)*age*.4;
    vec4 eye=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp((.55+age*2.8)*px/max(.3,-eye.z),1.,128.);}`,
    fragmentShader:`uniform float density;varying float age;void main(){
    vec2 d=gl_PointCoord*2.-1.;float r=length(d)+.09*sin(d.x*7.+age*8.)*cos(d.y*6.);
    float alpha=(1.-smoothstep(.12,1.,r))*sin(age*3.14159)*density*.21;
    gl_FragColor=vec4(.55,.66,.69,alpha);
    #include <colorspace_fragment>
    }`});
  const clouds=new T.Points(geometry,material),root=new T.Group();
  root.name='Street exhaust';root.add(outlet,slots,clouds);scene.add(root);
  clouds.frustumCulled=false;
  const m=new T.Matrix4();let lastX,lastZ,time=0;
  return (p,weather,quality,dt,height)=>{
    time+=dt;root.visible=p.y>-2&&p.y<65;if(!root.visible)return;
    const gx=Math.round(p.x/100),gz=Math.round(p.z/100);
    if(lastX!==gx||lastZ!==gz){
      lastX=gx;lastZ=gz;
      for(let i=0;i<count;i++){
        const cx=gx+i%5-2,cz=gz+Math.floor(i/5)-2;
        const x=cx*100+9.5,z=cz*100+16;if(Math.abs(cx)>11||Math.abs(cz)>11){m.makeScale(0,0,0)}else{m.identity()}
        outlet.setMatrixAt(i,m.setPosition(x,.04,z));
        for(let j=0;j<7;j++)slots.setMatrixAt(i*7+j,m.setPosition(x+(j-3)*.18,.085,z));
        const seed=((Math.imul(cx,73856093)^Math.imul(cz,19349663))>>>0)/4294967296;
        for(let j=0;j<layers;j++) phases[i*layers+j]=(j+seed)/layers;
        for(let j=0;j<layers;j++)centres.set([x,Math.abs(cx)<=11&&Math.abs(cz)<=11?.12:-1000,z],(i*layers+j)*3);
      }
      geometry.attributes.position.needsUpdate=true;geometry.attributes.phase.needsUpdate=true;
      for(const mesh of [outlet,slots]){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere()}
    }
    material.uniforms.clock.value=time;material.uniforms.px.value=height*.66;
    material.uniforms.density.value=(weather==='smog'?.95:.63)*(.8+.1*quality);
  };
}

