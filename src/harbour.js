export const shoreX=1150;
export const pier={west:1148,east:1206,north:-46,south:-22};
export const cargoCranes=[
  {x:1139,z:-82,span:12},
  {x:1177,z:-34,span:18},
  {x:1139,z:54,span:12},
];

export function beyondEastQuay(x,z,r){
  if(x+r<=shoreX-2)return false;
  return x+r>pier.east-2||z-r<pier.north+1||z+r>pier.south-1;
}

function hullGeometry(T,length,beam){
  const outline=[[-.5,-.29],[-.39,-.5],[.28,-.5],[.42,-.37],[.5,0],
    [.42,.37],[.28,.5],[-.39,.5],[-.5,.29]];
  const points=[],indices=[];
  for(const [height,scale] of [[-3.9,.82],[-1.1,1],[.9,.96]]){
    for(const [x,z] of outline)points.push(x*length*scale,height,z*beam*scale);
  }
  const n=outline.length;
  for(let ring=0;ring<2;ring++){
    for(let i=0;i<n;i++){
      const a=ring*n+i,b=ring*n+(i+1)%n;
      indices.push(a,a+n,b+n,a,b+n,b);
    }
  }
  for(let i=1;i<n-1;i++)indices.push(n*2,n*2+i+1,n*2+i);
  const hull=new T.BufferGeometry();
  hull.setAttribute('position',new T.Float32BufferAttribute(points,3));
  hull.setIndex(indices);hull.computeVertexNormals();
  return hull;
}

export function makeHarbour(scene,T){
  const group=new T.Group();
  group.name='Eastern Quay';
  const water=new T.Mesh(new T.PlaneGeometry(9000,14000),new T.ShaderMaterial({
    fog:true,
    uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{clock:{value:0},wind:{value:1},quay:{value:shoreX}}]),
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec3 surface;
      void main(){
        surface=(modelMatrix*vec4(position,1.)).xyz;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec3 surface;
      uniform float clock,wind,quay;
      void main(){
        vec2 q=surface.xz;
        float swell=dot(q,vec2(.23,.48))+clock*.93;
        float chop=dot(q,vec2(-.92,.51))-clock*1.52;
        float ripple=dot(q,vec2(.83,1.77))+clock*2.6;
        float sw=.071*cos(swell)*(1.-smoothstep(.4,2.2,fwidth(swell)));
        float ch=.097*cos(chop)*(1.-smoothstep(.4,2.2,fwidth(chop)));
        float ri=.046*cos(ripple)*(1.-smoothstep(.4,2.2,fwidth(ripple)));
        vec3 normal=normalize(vec3(
          wind*(sw-ch+ri),1.,
          wind*(2.04*sw+.56*ch+1.97*ri)
        ));
        vec3 view=normalize(cameraPosition-surface);
        float fresnel=pow(1.-clamp(dot(normal,view),0.,1.),4.);
        vec3 colour=mix(vec3(.007,.024,.032),vec3(.095,.165,.195),fresnel*.76);
        vec3 halfVector=normalize(view+normalize(vec3(1.,.22,-.23)));
        colour+=vec3(.13,.24,.33)*pow(max(0.,dot(normal,halfVector)),97.)*.42;
        float shoreFalloff=exp(-max(0.,q.x-quay)*.045);
        float lamps=pow(max(0.,cos((q.y+sin(swell)*1.6)*.18)),14.);
        colour+=vec3(.53,.22,.065)*shoreFalloff*lamps*(.35+.40*sin(chop));
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  }));
  water.rotation.x=-Math.PI/2;
  water.position.set(shoreX+4500,-2.6,0);
  group.add(water);
  const unit=new T.BoxGeometry();
  const steel=new T.MeshStandardMaterial({color:0x495f66,metalness:.67,roughness:.54});
  const cargo=new T.MeshStandardMaterial({color:0xa15432,metalness:.33,roughness:.64});
  const amber=new T.MeshBasicMaterial({color:0xffa656});
  const glass=new T.MeshBasicMaterial({color:0x92d2cd});
  const hullPaint=new T.MeshStandardMaterial({color:0x25343d,metalness:.60,roughness:.46});
  function block(parent,material,w,h,d,x,y,z){
    const mesh=new T.Mesh(unit,material);
    mesh.scale.set(w,h,d);mesh.position.set(x,y,z);parent.add(mesh);
    return mesh;
  }
  const cranes=cargoCranes.map(({x,z,span})=>{
    const rig=new T.Group();
    group.add(rig);
    block(rig,steel,1.7,.54,2.55,0,13.6,0);
    block(rig,amber,1.48,.10,.14,0,13.45,1.28);
    const cable=block(rig,steel,.09,1,.09,0,0,0);
    const load=new T.Group();
    rig.add(load);
    block(load,cargo,2.8,2.2,5.2,0,0,0);
    for(const side of [-1,1]){
      for(let i=-2;i<=2;i++)block(load,steel,.06,2,.10,side*1.41,0,i*.88);
    }
    return {x,z,span,rig,cable,load};
  });
  const ships=new T.Group();
  ships.name='Moored freight ships';
  group.add(ships);
  const freighters=[
    {x:1190,z:-63,length:73,beam:18,direction:1},
    {x:1187,z:-6,length:61,beam:16,direction:-1},
  ].map(({x,z,length,beam,direction})=>{
    const ship=new T.Group();
    ships.add(ship);
    ship.position.set(x,0,z);ship.rotation.y=direction<0?Math.PI:0;
    ship.add(new T.Mesh(hullGeometry(T,length,beam),hullPaint));
    block(ship,steel,length*.58,.12,beam*.78,0,.97,0);
    const bridgeX=-.28*length;
    block(ship,steel,8.6,4.1,beam*.64,bridgeX,3.01,0);
    block(ship,steel,7.6,1.5,beam*.77,bridgeX+.50,5.77,0);
    block(ship,hullPaint,8.1,.25,beam*.80,bridgeX+.50,6.62,0);
    block(ship,glass,.06,.55,beam*.68,bridgeX+4.34,5.92,0).name='Forward bridge glazing';
    for(const s of [-1,1]){
      for(let w=-3;w<=3;w++)block(ship,glass,.72,.55,.09,bridgeX+.6+w*.96,5.92,s*beam*.387);
      block(ship,hullPaint,2.1,4.1,1.7,bridgeX-3,7.25,s*beam*.23);
      block(ship,cargo,2.15,.54,1.73,bridgeX-3,8.14,s*beam*.23);
      for(let px=-.42*length;px<.39*length;px+=6)
        block(ship,amber,.76,.22,.16,px,.98,s*beam*(Math.abs(px)>length*.31?.37:.47));
    }
    block(ship,steel,.15,2.7,.15,bridgeX+1.9,8.0,0);
    block(ship,steel,.98,.12,.15,bridgeX+1.9,8.89,0);
    block(ship,amber,.21,.14,.19,bridgeX+1.9,9.39,0);
    for(let i=0;i<5;i++)for(const s of [-1,1]){
      const px=-length*.11+i*length*.093;
      block(ship,(i+s)%3===0?steel:cargo,length*.087,2.4,beam*.24,px,2.13,s*beam*.195);
      if((i+s)%2!==0)block(ship,hullPaint,length*.087,2.35,beam*.24,px,4.51,s*beam*.195);
    }
    return ship;
  });
  scene.add(group);
  return (x,z,y,time,weather)=>{
    group.visible=y>=-3;
    if(!group.visible)return;
    water.material.uniforms.clock.value=time;
    water.material.uniforms.wind.value=weather==='heavy'?1.35:weather==='clear'?.58:1;
    ships.visible=x>720&&Math.abs(z)<520;
    if(ships.visible)freighters.forEach((ship,i)=>{
      ship.position.y=Math.sin(time*.57+i*1.7)*.13;
      ship.rotation.x=Math.sin(time*.44+i*1.9)*.012;
    });
    cranes.forEach(({x:cx,z:cz,span,rig,cable,load},i)=>{
      rig.visible=Math.hypot(x-cx,z-cz)<640;
      if(!rig.visible)return;
      const phase=time*.36+i*2.1,drop=2.95+Math.sin(phase)*1.3;
      rig.position.set(cx+Math.cos(phase*.72)*(span*.42),0,cz);
      cable.scale.y=drop;
      cable.position.y=13.37-drop*.5;
      load.position.y=13.37-drop-1.1;
    });
  };
}
