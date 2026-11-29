import * as T from 'three';

export function createSmogCanopy(scene){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{drift:{value:0},dense:{value:0},strength:{value:0}},
    vertexShader:`
      varying vec2 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float drift,dense,strength;
      varying vec2 world;
      float hash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 cell=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(cell),hash(cell+vec2(1,0)),f.x),
          mix(hash(cell+vec2(0,1)),hash(cell+1.),f.x),f.y);
      }
      void main(){
        vec2 p=world*.00072+vec2(drift,-.34*drift);
        float cloud=.60*noise(p)+.27*noise(p*2.36)+.13*noise(p*5.1);
        float edge=1.-smoothstep(3200.,5700.,length(world));
        float alpha=smoothstep(.34-dense*.16,.78,cloud)*strength*edge;
        vec3 colour=mix(vec3(.097,.14,.182),vec3(.20,.21,.24),cloud);
        gl_FragColor=vec4(colour,alpha);
        #include <colorspace_fragment>
      }`,
  });
  const ceiling=new T.Mesh(new T.PlaneGeometry(12000,12000),material);
  ceiling.name='Smog inversion';
  ceiling.rotation.x=-Math.PI/2;
  ceiling.position.y=940;
  ceiling.renderOrder=-1;
  scene.add(ceiling);
  let time=0;
  return (elevation,weather,dt)=>{
    const above=T.MathUtils.smoothstep(elevation,1050,1900);
    ceiling.visible=above>0;
    time+=dt;
    if(!ceiling.visible)return;
    material.uniforms.drift.value=time*.006;
    material.uniforms.dense.value=weather==='smog'?1:weather==='heavy'?.5:0;
    material.uniforms.strength.value=above*(weather==='clear'?.47:.74);
  };
}
