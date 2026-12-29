import * as T from 'three';
import {sound} from './audio.js';
import {rifle} from './weapon.js';
import {SoftwareRenderer} from './software.js';
import {X,Z,crates,zones,startPoint} from './layout.js';
const el=id=>document.getElementById(id);
const stat=(element,text)=>{if(element.textContent!==text)element.textContent=text};
export const button=el('start');
const scores='night-warehouse.score.v1',prefs='night-warehouse.terminal.v2';
export const settings={skin:0,sensitivity:100,quality:'auto',minimap:true,showfps:false,played:0,kills:0,maxwave:0,volume:60,muted:false};
let best=0,tab='lobby',lastScore=0;
try{
  best=Math.max(0,Number(localStorage.getItem(scores))||0);
  const stored=JSON.parse(localStorage.getItem(prefs)||'{}');
  for(const k in settings)if(typeof settings[k]===typeof stored[k])settings[k]=stored[k];
}catch{}
function save(){try{localStorage.setItem(prefs,JSON.stringify(settings))}catch{}}
function updateStats(){
  el('best').textContent=el('record').textContent=String(best);
  for(const k of ['kills','maxwave','played'])el(k).textContent=String(settings[k]);
}
export function newRound(){
  lastScore=0;settings.played++;save();
}
export function record(waves){
  let changed=false;
  if(waves.score!==lastScore){
    settings.kills+=Math.max(0,(waves.score-lastScore)/100);lastScore=waves.score;changed=true;
    if(waves.score>best){best=waves.score;try{localStorage.setItem(scores,String(best))}catch{}}
  }
  if(waves.wave>settings.maxwave){settings.maxwave=waves.wave;changed=true}
  if(changed)save();
}
function mapBase(canvas,plan=false){
  const c=canvas.getContext('2d');
  c.save();c.scale(canvas.width/(X*2),canvas.height/(Z*2));c.translate(X,Z);
  c.fillStyle='#101f2e';c.fillRect(-X,-Z,2*X,2*Z);
  c.fillStyle='#253647';c.fillRect(-40,-32,27,39);
  c.fillStyle='#2e4354';
  for(let x=-X;x<X;x+=4)c.fillRect(x,-Z,.053,64);
  for(let z=-Z;z<Z;z+=4)c.fillRect(-X,z,80,.053);
  for(const b of crates){
    c.fillStyle=b.kind==='wall'?'#eff6ff':b.kind==='container'?'#6295b1':'#be915a';
    c.fillRect(b.x0,b.z0,b.w,b.d)
  }
  if(plan){
    c.font='bold 2.1px Arial';c.textAlign='center';c.textBaseline='middle';
    for(const [x,z,title] of zones){
      const w=c.measureText(title).width;
      c.fillStyle='#0b131ee8';c.fillRect(x-w/2-.95,z-1.74,w+1.9,3.5);
      c.fillStyle='#edf4fc';c.fillText(title,x,z+.1);
    }
    c.fillStyle='#ffae34';c.beginPath();c.arc(startPoint.x,startPoint.z,1.3,0,Math.PI*2);c.fill();
  }
  c.restore();
}
let baseMap,lastPose='';
export function drawRadar(canvas,p){
  if(!baseMap){
    baseMap=document.createElement('canvas');baseMap.width=384;baseMap.height=310;mapBase(baseMap);
  }
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  c.drawImage(baseMap,0,0,w,h);
  c.save();c.translate((p.pos.x+40)*w/80,(p.pos.z+32)*h/64);c.rotate(-p.yaw);
  c.fillStyle='#ffbd4739';c.beginPath();c.moveTo(0,0);c.arc(0,0,w*.13,-2.33,-.81);c.fill();
  c.fillStyle='#ffb63b';c.beginPath();c.moveTo(0,-14);c.lineTo(-10,10);c.lineTo(0,5);c.lineTo(10,10);c.fill();c.restore();
}
let preview;
function showRifle(){
  if(!preview){
    const renderer=new SoftwareRenderer(el('showcase'),true),scene=new T.Scene();
    const camera=new T.PerspectiveCamera(22,920/370,.015,8);
    camera.position.set(1.6,.21,.21);camera.lookAt(0,-.023,-.079);
    const models=[0,1,2].map(i=>rifle(scene,i));renderer.setSize(920,370);
    preview=()=>{models.forEach((m,i)=>m.visible=i===settings.skin);renderer.render(scene,camera)};
  }
  preview();
}
function switchTab(id){
  tab=id;
  document.querySelectorAll('.panel').forEach(n=>n.hidden=n.id!==id);
  document.querySelectorAll('[data-tab]').forEach(b=>{
    b.classList.toggle('current',b.dataset.tab===id);
    b.setAttribute('aria-pressed',b.dataset.tab===id?'true':'false');
  });
  if(id==='loadout')showRifle();
  if(id==='map')mapBase(el('plan'),true);
  if(id==='stats')updateStats();
  document.querySelector('.workspace').scrollTop=0;
}
function connectSound(){
  const mute=el('mute'),sliders=[el('volume'),el('quickVolume')];
  if(!(settings.volume>=1&&settings.volume<=100))settings.volume=60;
  function sync(){
    const value=settings.muted?0:settings.volume;
    sound.volume(value);
    for(const slider of sliders){
      slider.value=value;
      slider.setAttribute('aria-valuetext',value+'%');
    }
    el('quickValue').value=el('volumeValue').value=value+'%';
    el('soundOff').hidden=!settings.muted;
    mute.classList.toggle('muted',settings.muted);
    mute.title=(settings.muted?'Включить звук':'Выключить звук')+' (M)';
    mute.setAttribute('aria-label',mute.title);
  }
  function toggle(){
    settings.muted=!settings.muted;
    sync();save();
    if(!settings.muted)sound.unlock();
  }
  for(const slider of sliders){
    slider.addEventListener('input',()=>{
      const value=Number(slider.value);
      settings.muted=value===0;
      if(value)settings.volume=value;
      sync();save();
    });
    slider.addEventListener('change',()=>{
      if(!settings.muted&&!el('menu').hidden)sound.preview();
    });
  }
  mute.addEventListener('click',toggle);
  document.addEventListener('keydown',e=>{
    if(e.code==='KeyM'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey)toggle();
  });
  sync();
}
export function connect(weapon,gl,back){
  connectSound();
  const buttons=document.querySelectorAll('[data-skin]');
  function skin(n){
    settings.skin=n;weapon.skin(n);
    buttons.forEach(b=>{b.classList.toggle('current',+b.dataset.skin===n);b.setAttribute('aria-pressed',String(+b.dataset.skin===n))});
    if(tab==='loadout')showRifle();
  }
  skin(settings.skin);
  buttons.forEach(b=>b.addEventListener('click',()=>{skin(+b.dataset.skin);save()}));
  document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{
    switchTab(b.dataset.tab===tab?'lobby':b.dataset.tab);
  }));
  for(const key of ['sensitivity','quality','minimap','showfps']){
    const n=el(key),prop=n.type==='checkbox'?'checked':'value';
    n[prop]=settings[key];
    n.addEventListener('input',()=>{
      settings[key]=key==='sensitivity'?+n.value:n[prop];
      el('percent').value=settings.sensitivity+'%';save()
    });
  }
  el('engine').textContent=gl?'Отрисовка через WebGL 2.':'WebGL 2 недоступен. Включена программная отрисовка. Для плавной игры включите аппаратное ускорение в браузере.';
  el('percent').value=settings.sensitivity+'%';
  el('home').addEventListener('click',back);
  document.addEventListener('keydown',e=>{
    if(e.code==='Escape'&&!el('menu').hidden&&tab!=='lobby')switchTab('lobby');
  });
  const full=el('full');full.hidden=!document.fullscreenEnabled;
  full.addEventListener('click',async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{document.querySelector('#full span').textContent='Используйте F11'}
  });
  document.addEventListener('fullscreenchange',()=>{
    document.querySelector('#full span').textContent=document.fullscreenElement?'Выйти из полного экрана':'На весь экран';
  });
}
export function screen(state,waves){
  const play=state==='play';
  el('menu').hidden=play;el('hud').hidden=!play;el('hurt').hidden=true;
  el('menu').className=state;button.disabled=false;
  el('radar').hidden=!settings.minimap;el('fps').hidden=!settings.showfps;
  if(play){lastPose='';return}
  switchTab('lobby');updateStats();
  el('heading').textContent=state==='end'?'Игра окончена':'Пауза';
  el('results').textContent='Волна '+waves.wave+'   ·   Счёт '+waves.score;
  el('home').hidden=state==='start';
  document.querySelector('#start span').textContent=state==='start'?'Начать игру':state==='end'?'Ещё раз':'Продолжить';
}
export function updateFps(rate){
  if(settings.showfps)el('fps').textContent=rate.toFixed(1)+' FPS';
}
export function hud(p,wave,gun,hurt){
  if(settings.minimap){
    const pos=p.pos.x.toFixed(1)+' '+p.pos.z.toFixed(1)+' '+p.yaw.toFixed(2);
    if(lastPose!==pos){drawRadar(el('radar'),p);lastPose=pos}
  }
  stat(el('health'),String(p.hp));
  const bar=document.querySelector('.track i');
  bar.style.width=p.hp+'%';bar.style.background=p.hp>30?'':'#ff5234';
  el('hurt').hidden=hurt<=0;el('hurt').style.opacity=Math.min(1,hurt*3.4);
  stat(document.querySelector('#ammo b'),String(gun.ammo));
  stat(el('reload'),gun.reload?'Перезарядка '+gun.reload.toFixed(1).replace('.',',')+' с':gun.ammo?'':'R · Перезарядить');
  el('reticle').classList.toggle('hit',gun.hit>0);
  const banner=el('countdown');banner.hidden=wave.wait<=0;
  if(wave.wait>0)stat(banner,'Следующая волна через '+Math.ceil(wave.wait)+' с');
  if(el('wave').dataset?.n!==String(wave.wave)){
    el('wave').innerHTML='Волна <b>'+wave.wave+'</b>';el('wave').dataset.n=wave.wave;
  }
  if(el('score').dataset?.n!==String(wave.score)){
    el('score').innerHTML='Счёт <b>'+wave.score+'</b>';el('score').dataset.n=wave.score;
  }
}
