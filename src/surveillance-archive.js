export const archiveChannels = [
  {id:'mercek',code:'04',title:'MERCEK MAHALLESİ'},
  {id:'rail',code:'12',title:'TAÇ HATTI'},
  {id:'market',code:'19',title:'ALT PAZAR'},
  {id:'quay',code:'31',title:'DOĞU RIHTIMI'},
];

export function createSurveillanceArchive(T) {
  const canvas=document.createElement('canvas');
  canvas.width=768;
  canvas.height=432;
  const ctx=canvas.getContext('2d');
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=2;
  map.generateMipmaps=false;
  map.minFilter=T.LinearFilter;
  const material=new T.MeshBasicMaterial({map,toneMapped:false});
  const video=document.createElement('video');
  video.muted=true;
  video.loop=true;
  video.playsInline=true;
  video.preload='none';
  const posters=new Map();
  let selected=0,loaded=-1,active=false,nextDraw=0,playRequest=0,playbackFailed=false;

  function resource(id,extension) {
    return new URL(`./assets/surveillance/${id}.${extension}`,document.baseURI).href;
  }

  function frameKind() {
    if(active&&loaded===selected&&video.readyState>=2&&!video.error&&!playbackFailed)return 'video';
    const poster=posters.get(archiveChannels[selected].id);
    return poster?.complete&&poster.naturalWidth?'poster':'standby';
  }

  function paint(time) {
    const channel=archiveChannels[selected];
    const frame=frameKind();
    const hasVideo=frame==='video';
    const poster=posters.get(channel.id);
    ctx.fillStyle='#061820';
    ctx.fillRect(0,0,768,432);
    ctx.fillStyle='#12313b';
    ctx.fillRect(12,11,744,410);
    ctx.fillStyle='#06131b';
    ctx.fillRect(73,37,622,350);
    if(hasVideo)ctx.drawImage(video,73,37,622,350);
    else if(frame==='poster')ctx.drawImage(poster,73,37,622,350);
    ctx.fillStyle='rgba(2,15,24,.23)';
    ctx.fillRect(73,37,622,350);
    for(let row=39;row<387;row+=5)ctx.fillRect(73,row,622,1);
    if(hasVideo){
      ctx.fillStyle='rgba(146,237,218,.22)';
      ctx.fillRect(73,37+(time*64)%350,622,2);
    }
    ctx.strokeStyle='#86daba';
    ctx.lineWidth=2;
    for(const [x,y,sx,sy] of [[87,51,1,1],[681,51,-1,1],[87,371,1,-1],[681,371,-1,-1]]){
      ctx.beginPath();ctx.moveTo(x+sx*16,y);ctx.lineTo(x,y);ctx.lineTo(x,y+sy*16);ctx.stroke();
    }
    ctx.fillStyle='#9ef4d4';
    ctx.font='bold 15px monospace';
    ctx.fillText(`EMTEKK  /  BAKIŞ SALONU`,77,28);
    ctx.fillText('SS 214 · ARCHIVE',547,28);
    ctx.font='bold 17px monospace';
    ctx.fillText(`${channel.code} / ${channel.title}`,77,410);
    ctx.font='13px monospace';
    const position=hasVideo?`00:${Math.floor(video.currentTime).toString().padStart(2,'0')}`:'';
    const mode=hasVideo?`REPLAY  ${position}`:video.error||playbackFailed?'ARCHIVE STILL':active?'BUFFERING':'STANDBY';
    ctx.fillText(mode,573,410);
    for(let i=0;i<archiveChannels.length;i++){
      ctx.fillStyle=i===selected?'#8adcb4':'#3b6870';
      ctx.fillRect(23,103+i*57,38,31);
      ctx.fillStyle='#061b26';
      ctx.fillText(archiveChannels[i].code,34,124+i*57);
    }
    if(!hasVideo&&!poster?.naturalWidth){
      ctx.fillStyle='#5c9d9a';
      ctx.font='18px monospace';
      ctx.fillText('EMTEKK  /  OPTİK ARŞİV',248,212);
    }
    map.needsUpdate=true;
  }

  function playChannel() {
    const {id}=archiveChannels[selected];
    if(!posters.has(id)){
      const poster=new Image();
      poster.src=resource(id,'jpg');
      posters.set(id,poster);
    }
    if(loaded!==selected){
      video.src=resource(id,'webm');
      loaded=selected;
    }
    const request=++playRequest;
    playbackFailed=false;
    video.play().catch(error=>{
      if(active&&request===playRequest&&error.name!=='AbortError')playbackFailed=true;
    });
  }

  paint(0);
  return {
    material,
    update(near,time) {
      if(!near){
        if(active){active=false;video.pause();paint(time);}
        return;
      }
      if(!active){active=true;playChannel();nextDraw=0;}
      if(time>=nextDraw){paint(time);nextDraw=time+1/12;}
    },
    next() {
      selected=(selected+1)%archiveChannels.length;
      if(active)playChannel();
      nextDraw=0;
      paint(0);
    },
    pause() {
      if(!active)return;
      active=false;
      video.pause();
    },
    state() {
      const frame=frameKind();
      const duration=Number.isFinite(video.duration)?video.duration:0;
      return {channel:archiveChannels[selected].id,active,frame,playing:frame==='video'&&!video.paused,
        position:video.currentTime,duration};
    },
  };
}
