import * as T from 'three';
import {sound} from './audio.js';
import {X,Z,crates,startPoint} from './layout.js';
export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const radius=.35;
export function overlaps(x,z,r,b){
  return x>b.x0-r&&x<b.x1+r&&z>b.z0-r&&z<b.z1+r;
}
export function free(x,z,r){
  return Math.abs(x)<=X-r&&Math.abs(z)<=Z-r&&!crates.some(b=>overlaps(x,z,r,b));
}
// Ограничиваем каждую ось отдельно, оставляя скорость вдоль преграды.
export function slide(p,dx,dz,r){
  for(const key of ['x','z']){
    const bound=key==='x'?X:Z,delta=key==='x'?dx:dz;
    if(!delta)continue;
    p[key]=clamp(p[key]+delta,-bound+r,bound-r);
    for(const b of crates){
      if(p.y>=b.h-1e-6||!overlaps(p.x,p.z,r,b))continue;
      p[key]=delta>0?b[key+'0']-r:b[key+'1']+r;
    }
  }
}
export class Player{
  constructor(){this.pos=new T.Vector3();this.eye=new T.Vector3();this.reset()}
  reset(){
    this.pos.set(startPoint.x,0,startPoint.z);this.eye.set(startPoint.x,1.64,startPoint.z);this.hp=100;
    this.yaw=this.pitch=this.vy=this.phase=this.bob=0;this.grounded=true;
    this.stride=0;
  }
  look(dx,dy){
    // movementX/Y уже содержат пройденное с прошлого события расстояние.
    this.yaw-=dx*.00215;this.pitch=clamp(this.pitch-dy*.00215,-1.52,1.52);
  }
  update(dt,keys,jump){
    const p=this.pos,l=+keys.has('KeyD')-keys.has('KeyA'),f=+keys.has('KeyW')-keys.has('KeyS');
    const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight'))?8:4.6;
    const len=Math.hypot(l,f),step=speed*dt/(len||1);
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw);
    const x=p.x,z=p.z,grounded=this.grounded;
    if(jump&&this.grounded){this.vy=8.45;this.grounded=false}
    this.vy-=22*dt;
    slide(p,(l*c-f*s)*step,(-l*s-f*c)*step,radius);
    let floor=0;
    for(const b of crates)if(b.h<=p.y+.000001&&overlaps(p.x,p.z,radius,b))floor=Math.max(floor,b.h);
    p.y+=this.vy*dt;
    this.grounded=p.y<=floor;
    if(this.grounded){p.y=floor;this.vy=0}
    if(!grounded&&this.grounded){
      sound.play('land',.46);
      this.stride=0;
    }else if(this.grounded&&len){
      const running=speed>5;
      this.stride+=Math.hypot(p.x-x,p.z-z)/(running?2.05:1.59);
      if(this.stride>=1){this.stride--;sound.footstep(running)}
    }
    if(len&&this.grounded)this.phase+=speed*dt*1.94;
    this.bob+=((len&&this.grounded?1:0)-this.bob)*(1-Math.exp(-dt*15));
    this.eye.set(p.x,p.y+1.64+Math.sin(this.phase)*.025*this.bob,p.z);
  }
  view(camera){
    camera.position.copy(this.eye);
    camera.rotation.set(this.pitch,this.yaw,0,'YXZ');
  }
}
// Луч пересекает ограничивающие параллелепипеды. Все расстояния измеряются в метрах.
export function rayBox(p,v,x0,x1,y0,y1,z0,z1,out){
  let a=-Infinity,b=Infinity,axis=0,sign=0;
  for(let i=0;i<3;i++){
    const o=i===0?p.x:i===1?p.y:p.z,d=i===0?v.x:i===1?v.y:v.z;
    let lo=i===0?x0:i===1?y0:z0,hi=i===0?x1:i===1?y1:z1;
    if(Math.abs(d)<1e-10){if(o<lo||o>hi)return Infinity;continue}
    if(d<0){const swap=hi;hi=lo;lo=swap}
    const enter=(lo-o)/d,leave=(hi-o)/d;
    if(enter>a){a=enter;axis=i;sign=d>0?-1:1}
    b=Math.min(b,leave);
    if(b<a||b<0)return Infinity;
  }
  if(out&&a<out.t&&a>=0){out.t=a;out.axis=axis;out.sign=sign}
  return Math.max(0,a);
}
const barriers=[
  [-X-1,-X,0,8,-Z,Z],[X,X+1,0,8,-Z,Z],[-X,X,0,8,-Z-1,-Z],[-X,X,0,8,Z,Z+1],
  [-X,X,-1,0,-Z,Z],[-X,-12.6,8,8.5,-Z,7.5],
  ...crates.map(b=>[b.x0,b.x1,0,b.h,b.z0,b.z1])
];
export function trace(p,d){
  const out={t:Infinity,axis:0,sign:1};
  for(const b of barriers)rayBox(p,d,...b,out);
  return out;
}
const line=new T.Vector3();
export function clear(a,b,r=0){
  line.subVectors(b,a);
  for(const q of crates){
    if(Math.min(a.y,b.y)>q.h)continue;
    if(rayBox(a,line,q.x0-r,q.x1+r,0,q.h,q.z0-r,q.z1+r)<1)return false;
  }
  return true;
}
