import {deepFloor} from './deep-infrastructure.js';

export const archiveRoom = {x:50,y:deepFloor,z:54,w:30,d:28,title:'Bakış Salonu'};
export const archiveEntrance = {x:archiveRoom.x,y:deepFloor,z:70.45,lookX:archiveRoom.x,lookZ:archiveRoom.z,
  name:'EMTEKK Service Entrance'};
export const archiveConsole = {x:49,y:deepFloor,z:56.6};

export function atArchiveConsole(x,z,y) {
  return Math.abs(x-archiveConsole.x)<1.68&&z>archiveConsole.z+.8&&z<archiveConsole.z+3.45&&
    Math.abs(y-archiveConsole.y)<1.6;
}

export function buildBakisSalonu({box,cyl,panel,lampPool,addDoor,glaze,gripPlate,display}) {
  const {x,y,z,w,d,title}=archiveRoom;
  const front=z+d/2,back=z-d/2;
  const height=6.65;

  box(x,y+height, z,w+.5,.48,d+.76,'dark');
  box(x,y+height/2,back,w,height,.44,'panel',true);
  gripPlate(x,y+.015,z,w-.25,d-.24);
  for(const side of [-1,1]){
    const wallX=x+side*w/2;
    box(wallX,y+height/2,z,.46,height,d,'panel',true);
    box(x+side*8.5,y+height/2,front,13,height,.49,'panel',true);
    box(wallX-side*.31,y+.35,z,.22,.7,d-.6,'steel');
    box(wallX-side*.27,y+5.51,z,.11,.11,d-.6,'cyan');
    box(x+side*2.26,y+1.99,front+.13,.50,3.98,.69,'steel',true);
    box(x+side*2.24,y+1.83,front+.49,.082,2.85,.072,'cyan');
    box(x+side*10.65,y+1.58,front+.31,3.55,1.64,.16,'dark');
    for(let bar=0;bar<7;bar++)
      box(x+side*10.65,y+1.03+bar*.175,front+.405,3.18,.048,.056,'steel');
    for(const zz of [43.5,49.4,55.3,61.2,65]){
      box(wallX-side*.46,y+3.15,zz,.74,6.3,.77,'dark',true);
      box(wallX-side*.85,y+3.13,zz,.096,3.01,.066,'cyan');
    }
  }
  box(x,y+(height+3.25)/2,front,4,height-3.25,.49,'panel',true);
  box(x,y+4.11,front+.14,6.54,.42,.78,'steel');
  box(x,y+4.60,front+.28,13.25,.38,1.91,'dark');
  box(x,y+4.395,front+1.13,10.33,.074,.13,'cyan');
  box(x,y+5.36,front+.37,10.69,1.62,.56,'steel');
  panel(x,y+5.35,front+.655,10.42,1.42,'BAKIŞ SALONU','EMTEKK  /  SERVICE ACCESS','cyan');
  panel(x-15.31,y+4.2,60,9.3,1.21,'BAKIŞ SALONU','EMTEKK  /  SERVICE ACCESS →','cyan',-Math.PI/2);
  addDoor(x,y,front,title);
  lampPool(x,front+1.53,15,8,'cyan',y+.035);

  // Outer cable trunks and shutter vents leave the walk to the entrance clear.
  for(const side of [-1,1]){
    const xx=x+side*5.2;
    cyl(xx,y+4.04,front+.91,.38,3.1,.38,'steel');
    for(const h of [3.14,3.91,4.75])cyl(xx,y+h,front+.91,.48,.13,.48,'brass');
    box(xx,y+2.57,front+.91,.73,.61,.65,'dark');
    box(xx,y+2.57,front+1.26,.24,.065,.045,side<0?'blue':'amber');
  }

  for(const zz of [62.2,55.9,49.6]){
    box(x,y+5.69,zz,w-.49,.47,.51,'steel');
    for(const side of [-1,1]){
      box(x+side*8.4,y+5.42,zz,7.0,.13,.21,'white');
      box(x+side*3.9,y+5.34,zz,.57,.17,.39,'dark');
    }
  }
  panel(x,y+4.76,62.45,7.2,.87,'OPTİK ARŞİV','EMTEKK   /   ARCHIVE GALLERY','cyan');
  lampPool(x,62,13,9,'cyan',y+.029);
  lampPool(x,53,17,15,'blue',y+.029);
  for(const side of [-1,1]){
    const edge=x+side*3.65;
    box(edge,y+.035,58,.048,.026,17.4,'cyan');
    for(let seam=0;seam<6;seam++)
      box(edge+side*.51,y+.029,50.6+seam*2.25,.46,.019,.07,'ivory');
  }

  const glassZ=46.8;
  for(const side of [-1,1]){
    const xx=x+side*10.1;
    box(xx,y+.47,glassZ,10.25,.94,.4,'dark');
    box(xx,y+5.59,glassZ,10.25,.43,.37,'steel');
    glaze(xx,y+3.17,glassZ,10.25,5.58,.15);
    box(xx,y+1.14,glassZ+.11,10.25,.075,.13,'steel');
    for(const offset of [-4.43,-1.53,1.53,4.43])
      box(xx+offset,y+3.1,glassZ+.104,.112,5.25,.19,'steel');
    for(let i=0;i<4;i++){
      const rackX=xx-3.61+i*2.23;
      box(rackX,y+2.44,42.45,1.44,4.87,2.37,'dark');
      box(rackX,y+2.52,43.65,1.17,4.42,.12,'steel');
      for(let shelf=0;shelf<9;shelf++){
        const h=.74+shelf*.432;
        box(rackX,y+h,43.73,.91,.258,.075,'panel');
        box(rackX+.35,y+h+.017,43.78,.085,.056,.039,(i+shelf)%4===0?'amber':'cyan');
        for(let slot=0;slot<3;slot++)box(rackX-.32+slot*.127,y+h,43.781,.052,.093,.046,'steel');
      }
    }
    panel(xx,y+4.72,glassZ+.15,7.41,.77,'BAĞLI ZEKÂ',side<0?'OPTICAL SORTING':'ALTINCI MASA  /  UPLINK','cyan');
  }
  box(x,y+3.16,glassZ,11.25,6.32,.55,'dark',true);
  box(x,y+3.31,glassZ+.46,11.55,6.37,.51,'steel');
  box(x,y+3.31,glassZ+.755,11.16,6.22,.08,'dark');
  display(x,y+3.31,glassZ+.804,10.94,6.15);

  for(const side of [-1,1]){
    const xx=x+side*6.8;
    box(xx,y+.55,57.6,3.14,1.1,2.05,'panel',true);
    box(xx,y+1.11,57.6,3.32,.19,2.18,'steel');
    box(xx,y+1.46,57.02,2.8,.58,.23,'dark');
    panel(xx,y+1.47,57.146,2.61,.47,side<0?'OPTİK GİRİŞ':'BAĞLANTI','EMTEKK  /  ROUTING','blue');
    for(let key=0;key<5;key++)box(xx-.49+key*.245,y+1.223,57.91,.115,.036,.083,key===0?'amber':'cyan');
  }

  const {x:terminalX,z:terminalZ}=archiveConsole;
  box(terminalX,y+.58,terminalZ,2.65,1.16,1.42,'dark',true);
  box(terminalX,y+1.21,terminalZ,2.77,.16,1.52,'steel');
  box(terminalX,y+1.46,terminalZ-.28,2.59,.45,.37,'panel');
  panel(terminalX,y+1.47,terminalZ-.079,2.41,.37,'KANAL SEÇ','ARCHIVE CONTROL   /   E','cyan');
  for(let key=0;key<4;key++)box(terminalX+(key-1.5)*.235,y+1.307,terminalZ+.39,.108,.039,.122,key?'cyan':'amber');
}
