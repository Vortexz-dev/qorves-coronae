import './style.css';
const $=id=>document.getElementById(id);
const defaults={quality:1,weather:'light',volume:.45,sensitivity:1,perf:false};
let settings={...defaults};
try{Object.assign(settings,JSON.parse(localStorage.getItem('coronae-settings')||'{}'))}catch{}
if(![0,1,2,3].includes(settings.quality))settings.quality=1;
const save=()=>{try{localStorage.setItem('coronae-settings',JSON.stringify(settings))}catch{}};
let game,playing=false,page='',loading=false,drag=false,releaseRequested=false;
function updateHud(h){$('where').textContent=h.name;$('mode').textContent=h.mode;$('prompt').textContent=h.hint;$('stats').textContent=settings.perf?h.fps+' FPS':''}
function activate(){if(!game)return;$('terminal').hidden=true;$('hud').hidden=false;playing=true;game.activate();
  try{const lock=$('world').firstChild.requestPointerLock?.();lock?.catch(()=>{})}catch{}}
function openPanel(name){
  page=name;playing=false;game?.pause();
  if(document.pointerLockElement){releaseRequested=true;document.exitPointerLock();}
  const c=$('content');c.replaceChildren();
  const h=document.createElement('h2');h.textContent=({pause:'City paused',settings:'Settings',controls:'Field controls',map:'Transit map',error:'Connection interrupted'})[name];c.append(h);
  const append=html=>c.insertAdjacentHTML('beforeend',html);
  if(name==='pause'){append('<div class="stack"><button data-action="resume" class="primary">RESUME EXPLORATION</button><button data-action="map">Transit map</button><button data-action="settings">Settings</button><button data-action="controls">Field controls</button><button data-action="terminal">Return to terminal</button></div>')}
  if(name==='controls'){for(const [a,b] of [['Move','W A S D'],['Look','Mouse or drag'],['Turn','← →'],['Sprint / crouch','Shift / Ctrl'],['Jump / handbrake','Space'],['Door / lift / vehicle','E'],['Drive / reverse','W / S'],['Steer','A / D'],['Transit / pause','M / P']])append('<div class="row">'+a+'<kbd>'+b+'</kbd></div>')}
  if(name==='settings'){
    append('<label>Graphics quality<select id="quality"><option value="0">Low</option><option value="1">Medium</option><option value="2">High</option><option value="3">Ultra</option></select></label><label>Atmosphere<select id="weather"><option value="clear">Clear night</option><option value="light">Light rain</option><option value="heavy">Heavy rain</option><option value="smog">Dense smog</option></select></label><label>Environmental audio<input id="volume" type="range" min="0" max="1" step=".01"></label><label>Mouse sensitivity<input id="sensitivity" type="range" min=".2" max="2.5" step=".05"></label><label>Show frame rate<input type="checkbox" id="perf"></label>');
    for(const k of Object.keys(defaults)){const e=$(k);if(k==='perf')e.checked=settings[k];else e.value=settings[k];e.oninput=()=>{settings[k]=k==='perf'?e.checked:k==='weather'?e.value:Number(e.value);save()}}
  }
  if(name==='map'){append('<div class="map"></div><div class="stack"></div>');game.stops.forEach((s,i)=>{const mark=document.createElement('i');mark.style.left=(50+s.x/23)+'%';mark.style.top=(50+s.z/23)+'%';c.querySelector('.map').append(mark);const b=document.createElement('button');b.textContent=s.name+'   /   '+s.y+' m';b.onclick=()=>{game.travel(s);resume()};c.querySelector('.stack').append(b)})}
  if(!$('panel').open)$('panel').showModal()
}
function resume(){$('panel').close();page='';activate()}
function close(){if(game&&$('terminal').hidden){if(page==='pause')resume();else openPanel('pause')}else{$('panel').close();page=''}}
$('enter').onclick=async()=>{
  if(loading)return;loading=true;const b=$('enter');b.textContent='CONNECTING…';b.disabled=true;
  try{if(!game){const {createGame}=await import('./game.js');game=await createGame($('world'),settings,updateHud);
    Object.defineProperty(window,'coronaeStatus',{get:()=>game.state()})}activate()}
  catch(err){console.error(err);openPanel('error');const msg=document.createElement('p');msg.id='error';msg.textContent='The city requires desktop WebGL 2 with hardware acceleration. '+err.message;$('content').append(msg)}
  finally{b.textContent=game?'ENTER CITY':'RETRY CONNECTION';b.disabled=false;loading=false}
};
$('controls').onclick=()=>openPanel('controls');$('settings').onclick=()=>openPanel('settings');$('menu').onclick=()=>openPanel('pause');$('close').onclick=close;
$('panel').addEventListener('cancel',e=>{e.preventDefault();close()});
$('content').onclick=e=>{const a=e.target.dataset.action;if(!a)return;if(a==='resume')resume();else if(a==='terminal'){$('panel').close();$('terminal').hidden=false;$('hud').hidden=true;page=''}else openPanel(a)};
addEventListener('keydown',e=>{if(playing){if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ControlLeft'].includes(e.code))e.preventDefault();
 if(!e.repeat&&['KeyM','KeyP','Escape'].includes(e.code)){openPanel(e.code==='KeyM'?'map':'pause');return}game.key(e.code,true)}});
addEventListener('keyup',e=>game?.key(e.code,false));
addEventListener('blur',()=>{if(playing)openPanel('pause')});
document.addEventListener('pointerlockchange',()=>{
  const requested=releaseRequested;
  releaseRequested=false;
  if(playing&&!document.pointerLockElement&&!requested)openPanel('pause');
});
$('world').onpointerdown=e=>{drag=true;$('world').setPointerCapture(e.pointerId)};addEventListener('pointerup',()=>drag=false);
addEventListener('mousemove',e=>{if(playing&&(document.pointerLockElement||drag))game.look(e.movementX,e.movementY)});
$('world').addEventListener('webglcontextlost',e=>{e.preventDefault();openPanel('error');$('content').insertAdjacentHTML('beforeend','<p>The graphics device lost its connection. Reload to reconnect.</p><button id="reload">Reload city</button>');$('reload').onclick=()=>location.reload()},true);
