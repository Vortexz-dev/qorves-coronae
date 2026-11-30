import {airIntakes} from './deep-infrastructure.js';

export function airStationMix(source,listener,yaw){
  const dx=source.x-listener.x,dy=source.y-listener.y,dz=source.z-listener.z;
  const distance=Math.hypot(dx,dy,dz);
  return {
    gain:listener.y>=-7?0:.16*Math.max(0,1-distance/27)**2,
    pan:(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,distance),
  };
}

export function createAirStationAudio(ctx,master){
  const voices=airIntakes.map(source=>{
    const motor=ctx.createOscillator(),filter=ctx.createBiquadFilter();
    const gain=ctx.createGain(),pan=ctx.createStereoPanner();
    motor.type='sawtooth';motor.frequency.value=source.frequency;
    filter.type='lowpass';filter.frequency.value=238;filter.Q.value=.51;
    motor.connect(filter).connect(gain).connect(pan).connect(master);
    gain.gain.value=0;motor.start();
    return {source,gain,pan};
  });
  return (listener,yaw,enabled,time)=>{
    const now=ctx.currentTime;
    for(const {source,gain,pan} of voices){
      const mix=airStationMix(source,listener,yaw);
      const load=.86+.14*Math.sin(time*source.rotationSpeed);
      gain.gain.setTargetAtTime(enabled?mix.gain*load:0,now,.12);
      if(mix.gain>0)pan.pan.setTargetAtTime(mix.pan,now,.1);
    }
  };
}
