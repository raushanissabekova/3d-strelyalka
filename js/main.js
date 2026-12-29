import * as T from 'three';
import {sound} from './audio.js';
import {buildArena,surfaces} from './arena.js';
import {SoftwareRenderer} from './software.js';
import {Player} from './player.js';
import {Waves} from './waves.js';
import {Weapon} from './weapon.js';
import {button,screen,hud,connect,settings,record,newRound,updateFps} from './ui.js';

const canvas=document.querySelector('#view');
const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
const renderer=gl?new T.WebGLRenderer({canvas,context:gl}):new SoftwareRenderer(canvas);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.needsUpdate=true;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(71,1,.038,190);
scene.userData.cpu=!gl;scene.add(camera);camera.rotation.order='YXZ';
const player=new Player(),waves=new Waves(scene),weapon=new Weapon(scene,camera);
const keys=new Set();
let state='start',jump=false,trigger=false,tap=false,hurt=0,previous=0,pending=false,unlocked=false;
const fpsFrame=1/120;
let sampleTime=0,frames=0,ready=false;
function release(){
  keys.clear();jump=trigger=tap=false;
}
function resize(){
  if(!ready||state==='start')return;
  const limit=(gl?{auto:1920,high:2560,medium:1440,low:960}:{auto:720,high:1152,medium:800,low:512})[settings.quality];
  const ratio=Math.min(gl?Math.max(1,Math.min(1.5,devicePixelRatio)):1,limit/innerWidth,limit*.68/innerHeight);
  renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);
  renderer.shadowMap.enabled=settings.quality!=='low';
  renderer.shadowMap.needsUpdate=true;
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();draw();
}
function home(){
  sound.stop();
  release();waves.clear();player.reset();weapon.reset();weapon.gun.visible=false;
  hurt=0;state='start';screen(state,waves);
}
function draw(){
  if(state!=='start'){
    player.view(camera);weapon.pose(player,camera.aspect);
    if(state==='play')hud(player,waves,weapon,hurt);
  }
  renderer.render(scene,camera);
}
function stop(next){
  sound.stop();
  pending=false;release();
  if(state!=='play')return;
  state=next;
  if(document.pointerLockElement===canvas)document.exitPointerLock();
  screen(state,waves);
}
function start(){
  if(state==='play'||!ready)return;
  sound.stop();
  release();
  const reset=state!=='pause';
  state='play';
  if(reset){
    weapon.gun.visible=true;newRound();
    player.reset();weapon.reset();waves.reset(player);hurt=0;
    renderer.shadowMap.needsUpdate=true;
  }
  screen(state,waves);
  resize();sampleTime=performance.now();frames=0;
  previous=performance.now();
}
function request(){
  if(pending||state==='play')return;
  sound.unlock();
  unlocked=false;pending=true;
  try{
    const p=canvas.requestPointerLock();
    if(p?.catch)p.catch(lockFailed);
  }catch{lockFailed()}
}
function lockFailed(){
  if(!pending)return;
  pending=false;
  // Встроенный браузер может запретить Pointer Lock. Оставляем обычный обзор мышью.
  unlocked=true;start();
}
button.addEventListener('click',request);
document.addEventListener('pointerlockerror',lockFailed);
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===canvas){
    if(pending&&!document.hidden){pending=false;start()}
    else if(state!=='play')document.exitPointerLock();
  }else if(!unlocked)stop('pause');
});
window.addEventListener('blur',()=>stop('pause'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop('pause')});
window.addEventListener('pagehide',()=>stop('pause'));
window.addEventListener('resize',resize);
window.addEventListener('keydown',e=>{
  if(state!=='play')return;
  if(e.code==='Escape'){stop('pause');return}
  if(e.code==='Space'||e.code==='KeyR')e.preventDefault();
  if(e.repeat)return;
  keys.add(e.code);
  if(e.code==='Space')jump=true;
  if(e.code==='KeyR'){weapon.load();tap=false}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
document.addEventListener('mousemove',e=>{
  if(state==='play'&&(unlocked||document.pointerLockElement===canvas))player.look(e.movementX*settings.sensitivity/100,e.movementY*settings.sensitivity/100);
});
canvas.addEventListener('mousedown',e=>{
  if(state==='play'&&e.button===0&&!weapon.reload)trigger=tap=true;
});
window.addEventListener('mouseup',e=>{if(e.button===0)trigger=false});
function damage(n,source){
  if(source)sound.incoming(player,source);
  player.hp=Math.max(0,player.hp-n);hurt=.42;
}
function simulate(elapsed){
  if(state!=='play')return;
  // Короткие подшаги ограничивают перемещение даже при беге на медленном устройстве.
  let left=Math.min(.1,Math.max(0,elapsed));
  while(left>1e-9){
    const dt=Math.min(fpsFrame,left);left-=dt;
    player.update(dt,keys,jump);jump=false;
    hurt=Math.max(0,hurt-dt);
    weapon.update(dt,trigger||tap,player,waves);tap=false;

    waves.update(dt,player,damage);
    record(waves);
    if(!player.hp){stop('end');return}
  }
}
function frame(now){
  if(state==='play'&&(document.hidden||!document.hasFocus()))stop('pause');
  if(state==='play'){
    simulate((now-previous)*.001);
    if(state==='play'){
      draw();frames++;
      if(now-sampleTime>=1000){
        updateFps(frames*1000/(now-sampleTime));sampleTime=now;frames=0;
      }
    }
  }
  previous=now;
  requestAnimationFrame(frame);
}

weapon.gun.visible=false;
connect(weapon,gl,home);
const materialSet=await surfaces();
buildArena(scene,materialSet);
ready=true;screen(state,waves);
requestAnimationFrame(frame);
