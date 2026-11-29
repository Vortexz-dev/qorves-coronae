export function touchesCar(x,z,r,car){
  const dx=x-car.position.x,dz=z-car.position.z,a=car.rotation.y;
  const lateral=Math.max(0,Math.abs(dx*Math.cos(a)-dz*Math.sin(a))-1.12);
  const longitudinal=Math.max(0,Math.abs(dx*Math.sin(a)+dz*Math.cos(a))-2.69);
  return lateral*lateral+longitudinal*longitudinal<=r*r;
}
