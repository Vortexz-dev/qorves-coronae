/** Two shuttles share the viaduct on separate tracks. Each reversal includes a platform dwell. */
export function shuttlePosition(time) {
  const phase=((time%240)+240)%240;
  const leg=phase%120;
  const u=Math.min(1,Math.max(0,(leg-4)/112));
  const distance=980*Math.cos(Math.PI*u);
  return phase<120 ? -distance : distance;
}

export function createRailService(T,parent){
  const fleet=new T.Group();
  fleet.name='Elevated rail service';
  parent.add(fleet);
  const trains=[];
  const geometry=new T.BoxGeometry();
  const shell=new T.MeshStandardMaterial({color:0x55737c,metalness:.65,roughness:.38});
  const glazing=new T.MeshStandardMaterial({color:0x396278,emissive:0x355d61,roughness:.22});
  const lamps=new T.MeshBasicMaterial({color:0xffbd71});
  for(const track of [-1,1]){
    const train=new T.Group();train.position.set(-100+track*2,14.05,0);fleet.add(train);trains.push(train);
    const parts=new Map([[shell,[]],[glazing,[]],[lamps,[]]]);
    function part(material,x,y,z,w,h,d){
      parts.get(material).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
    }
    for(let coach=-1;coach<=1;coach++){
      const center=coach*10;
      part(shell,0,1.29,center,2.8,2.25,9.55);part(shell,0,2.51,center,2.55,.2,9.2);
      part(glazing,0,1.65,center,2.85,.97,9.2);
      for(let j=-4;j<=4;j++)part(shell,0,1.65,center+j,2.88,.97,.1);
      part(lamps,0,.92,center,2.84,.07,9.38);
      for(const sign of [-1,1])part(lamps,0,1.05,center+sign*4.79,2.23,.14,.06);
    }
    for(const [material,matrices] of parts){
      const mesh=new T.InstancedMesh(geometry,material,matrices.length);
      matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.computeBoundingSphere();train.add(mesh);
    }
  }
  return (x,y,z,time)=>{
    trains.forEach((train,i)=>{
      train.position.z=shuttlePosition(time+i*60);
      train.visible=y>=-3&&Math.abs(x+100)<600&&Math.abs(z-train.position.z)<900;
    });
  };
}
