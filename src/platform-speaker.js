// The platform horn is mounted above the Mercek lift entrance.
export function platformMix(p,yaw){
  const dx=-16-p.x,dz=-19-p.z,distance=Math.hypot(dx,3-p.y,dz);
  const gain=p.y< -3?0:.45*Math.max(0,1-distance/65)**2;
  return {gain,pan:(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,distance)};
}

export function platformSpeaker(ctx,master){
  const filter=ctx.createBiquadFilter(),level=ctx.createGain(),pan=ctx.createStereoPanner();
  filter.type='bandpass';filter.frequency.value=1600;filter.Q.value=.65;
  filter.connect(level).connect(pan).connect(master);
  let clip,source,nextCall=4;
  fetch(new URL('./assets/platform-call.wav',document.baseURI))
    .then(response=>{if(!response.ok)throw Error('Platform recording unavailable');return response.arrayBuffer()})
    .then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>clip=buffer)
    .catch(error=>console.warn('Platform announcement unavailable',error));
  return (p,yaw,t,enabled)=>{
    const {gain,pan:balance}=platformMix(p,yaw);
    level.gain.setTargetAtTime(gain,ctx.currentTime,.09);
    pan.pan.setTargetAtTime(balance,ctx.currentTime,.09);
    if(!enabled||!gain){
      if(source){source.stop();source.disconnect();source=null}
      return;
    }
    if(t<nextCall||!clip||source)return;
    const call=ctx.createBufferSource();call.buffer=clip;call.connect(filter);
    call.onended=()=>{call.disconnect();if(source===call)source=null};
    source=call;nextCall=t+48;call.start();
  };
}
