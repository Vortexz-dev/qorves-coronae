const profiles = {
  road: {range:64, gain:.105, idle:35, pitch:2.2},
  air: {range:165, gain:.080, idle:61, pitch:1.05},
};

export function vehicleMix(kind, source, listener, yaw) {
  const profile=profiles[kind];
  if(!source)return {gain:0, pan:0, frequency:profile.idle};
  const dx=source.x-listener.x, dy=source.y-listener.y, dz=source.z-listener.z;
  const distance=Math.hypot(dx,dy,dz);
  return {
    gain:profile.gain*Math.max(0,1-distance/profile.range)**2,
    pan:(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,distance),
    frequency:profile.idle+profile.pitch*Math.abs(source.speed),
  };
}

export function vehicleVoices(ctx, master) {
  const voices=Object.keys(profiles).map(kind=>{
    const oscillator=ctx.createOscillator();
    const filter=ctx.createBiquadFilter();
    const level=ctx.createGain();
    const pan=ctx.createStereoPanner();
    oscillator.type=kind==='road'?'sawtooth':'triangle';
    filter.type='lowpass';
    filter.frequency.value=kind==='road'?340:220;
    level.gain.value=0;
    oscillator.connect(filter).connect(level).connect(pan).connect(master);
    oscillator.start();
    return {kind,oscillator,level,pan};
  });
  return (sources,listener,yaw)=>{
    const now=ctx.currentTime;
    for(const {kind,oscillator,level,pan} of voices){
      const mix=vehicleMix(kind,sources?.[kind],listener,yaw);
      level.gain.setTargetAtTime(mix.gain,now,.13);
      if(mix.gain){
        oscillator.frequency.setTargetAtTime(mix.frequency,now,.19);
        pan.pan.setTargetAtTime(mix.pan,now,.15);
      }
    }
  };
}
