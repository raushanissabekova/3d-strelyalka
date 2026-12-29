import * as T from 'three';
import {box,light} from './geometry.js';
import {clear,slide,free,rayBox} from './player.js';
import {makeFighter,pose} from './character.js';
import {X,Z} from './layout.js';

const R=.42,cell=.8,cols=Math.round(2*X/cell),rows=Math.round(2*Z/cell);
const nodes=[],adjacent=[],spawn=[],dest=new T.Vector3(),muzzle=new T.Vector3();
const distance=new Int32Array(rows*cols),queue=new Int32Array(rows*cols);
// Общая сетка проходимости. При расширении карты число маршрутов
// не растёт квадратично с количеством препятствий.
for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){
  const pt=new T.Vector3((x+.5)*cell-X,0,(z+.5)*cell-Z);
  nodes.push(free(pt.x,pt.z,R+.05)?pt:null);
  if(x%3===0&&z%3===0&&free(pt.x,pt.z,.93))spawn.push(pt);
}
nodes.forEach((p,i)=>{
  adjacent[i]=p?[i-1,i+1,i-cols,i+cols].filter(j=>nodes[j]&&Math.abs(nodes[j].x-p.x)<1):[];
});
function nearest(p){
  const i=Math.floor((p.x+X)/cell)+Math.floor((p.z+Z)/cell)*cols;
  if(nodes[i])return i;
  let k=-1,best=Infinity;
  for(let j=0;j<nodes.length;j++)if(nodes[j]){
    const d=p.distanceToSquared(nodes[j]);
    if(d<best){best=d;k=j}
  }
  return k;
}
function routes(target){
  const origin=nearest(target);distance.fill(-1);distance[origin]=0;
  queue[0]=origin;let head=0,end=1;
  while(head<end){
    const n=queue[head++];
    for(const j of adjacent[n])if(distance[j]<0){distance[j]=distance[n]+1;queue[end++]=j}
  }
}
function waypoint(p,target){
  if(clear(p,target,R))return target;
  let n=nearest(p),best=nodes[n];
  for(let k=0;k<24&&distance[n]>0;k++){
    let next=n,d=Infinity;
    for(const j of adjacent[n]){
      if(distance[j]!==distance[n]-1)continue;
      const r=nodes[j].distanceToSquared(target);
      if(r<d){next=j;d=r}
    }
    if(next===n||!clear(p,nodes[next],R-.005))break;
    n=next;best=nodes[n];
  }
  return best;
}
const starts=[[-.32,15.25],[-7.95,12.45],[9.45,10.25]].map(([x,z])=>new T.Vector3(x,0,z));
export class Waves{
  constructor(scene){
    this.pool=Array.from({length:12},()=>{
      const fighter=makeFighter(scene);fighter.root.visible=false;
      fighter.p=fighter.root.position;
      fighter.beam=box(scene,light(0xffcc7a),0,0,0,.012,.012,1);
      fighter.beam.visible=false;
      return fighter;
    });
    this.live=[];this.wave=this.left=this.wait=this.score=0;
  }
  clear(){
    for(const b of this.pool)b.root.visible=b.beam.visible=false;
    this.live.length=0;this.score=this.wait=this.nav=this.wave=this.left=0;
  }
  reset(player){this.clear();this.start(player)}
  start(player){
    this.wave++;this.left=1+2*this.wave;this.wait=0;this.nav=0;this.fill(player);
  }
  fill(player){
    const valid=p=>p.distanceToSquared(player.pos)>100&&this.live.every(b=>p.distanceToSquared(b.p)>7.84);
    while(this.left&&this.live.length<12){
      let p=starts[this.live.length];
      if(this.wave!==1||!p||!valid(p)||!free(p.x,p.z,.8)){
        // Появление в разных направлениях, без долгой пробежки через всю карту.
        const options=spawn.filter(q=>valid(q)&&q.distanceToSquared(player.pos)<30*30);
        if(!options.length)break;
        p=options[Math.floor(Math.random()*options.length)];
      }
      const b=this.pool.find(q=>!q.root.visible);
      b.root.visible=true;b.p.copy(p);b.root.rotation.y=Math.atan2(player.pos.x-p.x,player.pos.z-p.z);
      Object.assign(b,{hp:3,cooldown:2.2+this.live.length*.47,charge:0,blink:0,shot:0,phase:0,goal:null});
      b.beam.visible=false;pose(b,false);
      this.live.push(b);this.left--;this.nav=0;
    }
  }
  fireRay(origin,dir,limit){
    let hit=null;
    for(const b of this.live){
      const {x,z}=b.p;
      const t=Math.min(rayBox(origin,dir,x-.345,x+.345,.89,1.565,z-.296,z+.296),
        rayBox(origin,dir,x-.193,x+.193,1.54,1.9,z-.2,z+.275),
        rayBox(origin,dir,x-.265,x+.265,.02,.93,z-.25,z+.25));
      if(t<limit){limit=t;hit=b}
    }
    if(!hit)return false;
    hit.blink=.09;
    if(--hit.hp===0){
      this.live.splice(this.live.indexOf(hit),1);hit.root.visible=hit.beam.visible=false;
      this.score+=100;
      if(!this.live.length&&!this.left)this.wait=5;
    }
    return true;
  }
  update(dt,player,onDamage){
    if(this.wait>0){
      this.wait=Math.max(0,this.wait-dt);if(this.wait<1e-8)this.start(player);return;
    }
    if(this.left)this.fill(player);
    dest.copy(player.pos);dest.y=0;this.nav-=dt;
    if(this.nav<=0){
      routes(dest);
      for(const b of this.live)b.goal=waypoint(b.p,dest);
      this.nav=.22;
    }
    for(const b of this.live){
      const p=b.p,dx=dest.x-p.x,dz=dest.z-p.z,dist=Math.hypot(dx,dz);
      muzzle.set(p.x,1.47,p.z);
      const sees=clear(muzzle,player.eye);
      b.shot=Math.max(0,b.shot-dt);b.blink=Math.max(0,b.blink-dt);b.cooldown=Math.max(0,b.cooldown-dt);
      if(!sees||dist>23)b.charge=0;
      else if(b.charge>0){
        b.charge-=dt;
        if(b.charge<1e-7){
          b.charge=0;b.shot=.072;b.cooldown=2.3+Math.random()*1.1;
          const target=player.eye;
          b.beam.position.copy(muzzle).lerp(target,.46);
          b.beam.lookAt(target);b.beam.scale.z=muzzle.distanceTo(target)*.88;
          onDamage(10,p);if(player.hp<=0)return;
        }
      }else if(!b.cooldown)b.charge=.5;
      b.beam.visible=b.shot>0;
      const walk=!b.charge&&(dist>4.25||!sees);
      let vx=0,vz=0;
      if(walk){
        const goal=b.goal||dest;
        vx=goal.x-p.x;vz=goal.z-p.z;
        const speed=Math.min(2.18+this.wave*.065,3.12);
        const scale=speed/Math.max(.11,Math.hypot(vx,vz));
        vx*=scale;vz*=scale;b.phase+=dt*speed*4.25;
      }
      b.root.rotation.y=sees?Math.atan2(dx,dz):Math.atan2(vx,vz);
      for(const other of this.live){
        if(b===other)continue;
        const sx=p.x-other.p.x,sz=p.z-other.p.z,d=Math.hypot(sx,sz);
        if(d<1.3&&d>.001){vx+=sx*(1.3-d)*3/d;vz+=sz*(1.3-d)*3/d}
      }
      if(dist<1.34&&dist>.001){vx-=dx*(1.34-dist)*8/dist;vz-=dz*(1.34-dist)*8/dist}
      slide(p,vx*dt,vz*dt,R);
      pose(b,walk,sees?Math.atan2(player.eye.y-1.47,Math.max(2.3,dist)):0);
    }
  }
}
