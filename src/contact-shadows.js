export function createContactMaterial(T,{oval=false}={}) {
  const size=64, pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=Math.abs((x+.5)/size-.5),dy=Math.abs((y+.5)/size-.5);
    const opacity=oval?1-T.MathUtils.smoothstep(Math.hypot(dx,dy),.17,.49):
      1-T.MathUtils.smoothstep(Math.hypot(Math.max(0,dx-.37),Math.max(0,dy-.37)),0,.13);
    pixels.fill(Math.round(opacity*255),(y*size+x)*4,(y*size+x+1)*4);
  }
  const mask=new T.DataTexture(pixels,size,size);
  mask.minFilter=T.LinearMipmapLinearFilter;
  mask.magFilter=T.LinearFilter;
  mask.generateMipmaps=true;
  mask.needsUpdate=true;
  return new T.MeshBasicMaterial({
    color:0x020508,alphaMap:mask,opacity:.58,transparent:true,depthWrite:false,toneMapped:false,
  });
}
