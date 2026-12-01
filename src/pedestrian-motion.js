const cycleLength=2*Math.PI;
const thigh=.43,shin=.43;
const support=.62,stride=.29;
export const ankleHeight=.089;
const gaitRadiansPerMetre=cycleLength*support/(stride*2);

export function advanceGait(phase,worldDistance,modelScale){
  return phase+worldDistance*gaitRadiansPerMetre/modelScale;
}

export function pedestrianBob(phase,time,weight){
  const idle=.066+.005*Math.sin(time*2.2);
  const walking=.011+.016*Math.cos(phase*2);
  return idle+(walking-idle)*weight;
}

export function pedestrianBlink(time,seed){
  const interval=3.45+(seed%7)*.37;
  const phase=(time+seed*.71)%interval;
  const smooth=value=>value*value*(3-2*value);
  if(phase<.072)return .10+.90*smooth(phase/.072);
  if(phase<.105)return 1;
  if(phase<.228)return .10+.90*smooth((.228-phase)/.123);
  return .10;
}

export function pedestrianGlance(time,seed){
  return .00095*Math.sin(time*1.13+seed*.88);
}

export function sampleGait(phase,side,hipY,weight){
  const normalized=phase/cycleLength+(side>0?.5:0);
  const cycle=normalized-Math.floor(normalized);
  let footZ=0,footY=ankleHeight;
  if(weight>0){
    if(cycle<support){
      footZ=weight*stride*(1-2*cycle/support);
    }else{
      const swing=(cycle-support)/(1-support),smooth=swing*swing*(3-2*swing);
      footZ=weight*stride*(2*smooth-1);
      footY+=weight*.155*Math.sin(Math.PI*swing)**1.1;
    }
  }
  const down=hipY-footY;
  const distance=Math.min(thigh+shin-.001,Math.hypot(down,footZ));
  const direction=Math.atan2(footZ,down);
  const ankleY=hipY-distance*Math.cos(direction),ankleZ=distance*Math.sin(direction);
  const hipPitch=-direction-Math.acos(distance/(2*thigh));
  const kneeY=hipY-thigh*Math.cos(hipPitch),kneeZ=-thigh*Math.sin(hipPitch);
  const shinPitch=Math.atan2(kneeZ-ankleZ,kneeY-ankleY);
  const arm=weight*.33*Math.cos(cycleLength*cycle);
  return {
    hipPitch,kneeY,kneeZ,shinPitch,ankleY,ankleZ,
    shoulderPitch:arm,
    elbowPitch:-.15+weight*(.05-.25*Math.max(0,Math.cos(cycleLength*cycle))),
  };
}
