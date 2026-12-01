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

const practicalRange=17, practicalPenumbra=.72;

export function createStreetLights(scene,T,fixtures,practicals=[]){
  const pool=Array.from({length:2},()=>new T.PointLight(0xffffff,0,19,1.65));
  scene.add(...pool);
  const spots=practicals.length?Array.from({length:3},()=>{
    const light=new T.SpotLight(0xffffff,0,practicalRange,Math.PI*.29,practicalPenumbra,2);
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
  function update(position,quality='medium'){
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
  }
  function projectActorShadows(x,y,z,height,projections){
    let first=null,second=null,firstWeight=0,secondWeight=0,total=0;
    for(const light of spots){
      if(light.intensity<=0||light.position.y<=y+height+.25)continue;
      const dx=x-light.position.x,dy=y+height*.5-light.position.y,dz=z-light.position.z;
      const distance=Math.hypot(dx,dy,dz);
      if(distance>=practicalRange)continue;
      const aim=light.target.position;
      const ax=aim.x-light.position.x,ay=aim.y-light.position.y,az=aim.z-light.position.z;
      const cosine=(dx*ax+dy*ay+dz*az)/(distance*Math.hypot(ax,ay,az));
      const angular=T.MathUtils.smoothstep(cosine,Math.cos(light.angle),Math.cos(light.angle*(1-practicalPenumbra)));
      const weight=angular*light.intensity/(distance*distance)*(1-T.MathUtils.smoothstep(distance,practicalRange*.72,practicalRange));
      total+=weight;
      if(weight>firstWeight){
        second=first;secondWeight=firstWeight;
        first=light;firstWeight=weight;
      }else if(weight>secondWeight){
        second=light;secondWeight=weight;
      }
    }
    if(firstWeight<=.05)return 0;
    const count=secondWeight>.05?2:1;
    const ambientFill=y<-3?.85:2.8;
    for(let i=0;i<count;i++){
      const light=i===0?first:second,weight=i===0?firstWeight:secondWeight;
      const factor=height/(light.position.y-y-height);
      const dx=(x-light.position.x)*factor,dz=(z-light.position.z)*factor;
      const limit=Math.max(1,Math.hypot(dx,dz)/2.1);
      const strength=weight/(total+ambientFill)*T.MathUtils.smoothstep(weight,.05,.6);
      projections[i].set(dx/limit,strength,dz/limit);
    }
    return count;
  }
  return {update,projectActorShadows};
}
