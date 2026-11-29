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

export function createStreetLights(scene,T,fixtures){
  const pool=Array.from({length:2},()=>new T.PointLight(0xffffff,0,19,1.65));
  scene.add(...pool);
  const previous=new T.Vector3(Infinity,0,0);
  return position=>{
    if(previous.distanceToSquared(position)<2.25)return;
    previous.copy(position);
    const near=nearbyLights(fixtures,position);
    pool.forEach((light,i)=>{
      const fixture=near[i];
      if(!fixture){
        light.intensity=0;
        return;
      }
      light.position.set(fixture.x,fixture.y,fixture.z);
      light.color.set(fixture.color);
      const distance=light.position.distanceTo(position);
      light.intensity=fixture.intensity*(1-T.MathUtils.smoothstep(distance,19,29));
    });
  };
}
