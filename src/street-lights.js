export function nearbyLights(fixtures,position,budget=2,radius=29){
  const ranked=[];
  for(const fixture of fixtures){
    const distanceSquared=(fixture.x-position.x)**2+(fixture.y-position.y)**2+(fixture.z-position.z)**2;
    if(distanceSquared>radius*radius)continue;
    const rank=ranked.findIndex(entry=>distanceSquared<entry.distanceSquared);
    const entry={fixture,distanceSquared};
    if(rank<0){
      if(ranked.length<budget)ranked.push(entry);
    }else{
      ranked.splice(rank,0,entry);
      if(ranked.length>budget)ranked.pop();
    }
  }
  return ranked.map(entry=>entry.fixture);
}

export function createStreetLights(scene,T,fixtures,practicals=[]){
  const pool=Array.from({length:2},()=>new T.PointLight(0xffffff,0,19,1.65));
  scene.add(...pool);
  const spots=practicals.length?Array.from({length:3},()=>{
    const light=new T.SpotLight(0xffffff,0,17,Math.PI*.29,.72,2);
    scene.add(light,light.target);
    return light;
  }):[];
  if(spots.length){
    const shadow=spots[0].shadow;
    shadow.mapSize.set(512,512);
    shadow.camera.near=.3;
    shadow.bias=-.00045;
    shadow.normalBias=.03;
    shadow.autoUpdate=false;
  }
  const underground=practicals.filter(fixture=>fixture.y< -3);
  const surface=practicals.filter(fixture=>fixture.y>=-3);
  const previous=new T.Vector3(Infinity,0,0);
  let nearest=[], emitters=[], wasDeep=false, shadowEmitter=null;
  return (position,quality='medium')=>{
    const deep=position.y< -3;
    if(deep!==wasDeep||previous.distanceToSquared(position)>=2.25){
      previous.copy(position);
      wasDeep=deep;
      nearest=nearbyLights(fixtures,position);
      emitters=spots.length?nearbyLights(deep?underground:surface,position,spots.length,24):[];
      for(const [i,fixture] of nearest.entries()){
        pool[i].position.set(fixture.x,fixture.y,fixture.z);
        pool[i].color.set(fixture.color);
      }
      for(const [i,fixture] of emitters.entries()){
        const light=spots[i];
        if(i===0&&fixture!==shadowEmitter){
          shadowEmitter=fixture;
          light.shadow.needsUpdate=true;
        }
        light.position.set(fixture.x,fixture.y,fixture.z);
        light.target.position.set(fixture.targetX,fixture.floor,fixture.targetZ);
        light.color.set(fixture.color);
        light.angle=fixture.angle;
      }
    }
    for(const [i,light] of pool.entries()){
      const fixture=nearest[i];
      light.intensity=fixture?fixture.intensity*(1-T.MathUtils.smoothstep(light.position.distanceTo(position),19,29)):0;
    }
    for(const [i,light] of spots.entries()){
      const fixture=emitters[i];
      light.intensity=fixture?fixture.intensity*(1-T.MathUtils.smoothstep(light.position.distanceTo(position),14,23)):0;
      const casts=i===0&&(quality==='high'||quality==='ultra')&&Boolean(fixture?.shadow)&&light.intensity>0;
      if(casts&&!light.castShadow)light.shadow.needsUpdate=true;
      light.castShadow=casts;
    }
  };
}
