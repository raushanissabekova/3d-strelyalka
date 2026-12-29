import * as T from 'three';
import {box,group,plane,glow,texture,light,label,merge,seeded,cylinder} from './geometry.js';
import {X,Z,crates} from './layout.js';

const pi=Math.PI, frame=0x273542, dark=0x142031, trim=0x637486, rust=0x8a472b;
const rnd=seeded(725);
const bulbs=[[0,28],[0,-29],[-12,8],[-13,-7],[18,30],[37,11],[37,-23],[9,5],[22,-16],[-31,8],[-32,-16],[-21,-27]];
function pool(c,x,z,w,h,color,alpha){
  c.save();c.translate(x,z);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,color+'00');
  c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function pavement(tile){
  // Слои влажного асфальта, разметки и контактных теней. Считаются один раз.
  const W=3072,H=Math.round(W*.8);
  const map=texture(W,H,(c,w,h)=>{
    c.save();c.scale(w/80,h/64);c.translate(40,32);
    for(let x=-40;x<40;x+=8)for(let z=-32;z<32;z+=8){
      c.drawImage(tile.image,x,z,8.015,8.015);
      c.fillStyle='#12202a5c';c.fillRect(x,z,.021,8);c.fillRect(x,z,8,.019);
    }
    c.globalCompositeOperation='multiply';c.fillStyle='#778fa9';c.fillRect(-40,-32,80,64);
    c.globalCompositeOperation='source-over';c.fillStyle='#0613213b';c.fillRect(-40,-32,27,39);
    for(let i=0;i<180;i++)pool(c,rnd()*80-40,rnd()*64-32,1+rnd()*5,.2+rnd()*2,'#06192c',.24);
    for(const x of [-3.92,3.92,-37,37,11.69,30.5]){
      c.fillStyle='#e9b256bd';c.fillRect(x,-32,.097,64);
      c.fillStyle='#c7944a9c';c.fillRect(x+.16,-32,.03,64);
    }
    for(let i=-30;i<33;i+=4){c.fillStyle='#dde0d792';c.fillRect(-.05,i,.1,1.37)}
    for(const x of [-30,-19,0,19,30]){
      c.save();c.translate(x,7.9);
      c.fillStyle='#222727';c.fillRect(-3.2,0,6.44,.62);
      c.transform(1,0,-.6,1,0,0);c.fillStyle='#e6aa41';
      for(let i=-2.9;i<3.3;i+=.46)c.fillRect(i,.01,.224,.6);c.restore();
    }
    for(let i=-24;i<=24;i+=12){
      c.fillStyle='#c5d3dc7c';c.font='bold 2px Arial';c.textAlign='center';c.fillText('07',2.17,i);
    }
    for(const [x,z] of bulbs){
      pool(c,x,z,7,7,'#f3a04b',.47);pool(c,x,z,1.35,6,'#ffb656',.47);
      pool(c,x,z,.29,4.5,'#ffecaf',.52);
    }
    for(const b of crates){
      const {x0,z0,x1,z1,h}=b;
      c.fillStyle='#020d1966';c.beginPath();c.moveTo(x0,z0);c.lineTo(x1,z0);
      c.lineTo(x1+h*.51,z0+h*.39);c.lineTo(x1+h*.51,z1+h*.39);c.lineTo(x0+h*.51,z1+h*.39);c.lineTo(x0,z1);c.fill();
      for(let i=1;i<=9;i++){const u=.045*i;c.fillStyle='#04091416';c.fillRect(x0-u,z0-u,b.w+2*u,b.d+2*u)}
    }
    for(const x of [-33,-22]){
      for(let z=-30;z<=7;z+=6)pool(c,x,z,4.75,4.4,'#93bfeb',.24)
    }
    for(const x of [-18.75,-30.2]){
      pool(c,x,8.51,3.65,4.2,'#f29c3e',.5);
      pool(c,x,8.31,.59,4.2,'#fbd18c',.55);
    }
    for(let i=0;i<28000;i++){
      c.fillStyle=rnd()>.58?'#e3edff12':'#010c2117';
      c.fillRect(rnd()*80-40,rnd()*64-32,rnd()*.74,.012+rnd()*.037);
    }
    c.restore();
  });
  return new T.MeshPhongMaterial({map,specular:0x53637a,shininess:43,bumpMap:map,bumpScale:.045});
}
export async function surfaces(){
  const image=new Image();image.src=new URL('../art/surfaces.png',import.meta.url).href;
  await image.decode();
  const q=image.width/2;
  function sample(i,j,n=1){
    return texture(512*n,512,(c)=>{
      for(let k=0;k<n;k++)c.drawImage(image,i*q+5,j*q+5,q-10,q-10,k*512,0,512,512);
    });
  }
  const wallMap=sample(1,0),container=sample(1,1,3);
  const wall=new T.MeshPhongMaterial({map:wallMap,color:0x788696,bumpMap:wallMap,bumpScale:.04,shininess:18});
  const materials=[0x59859f,0xaa5441,0x78918b].map(color=>new T.MeshPhongMaterial({
    map:container,color,bumpMap:container,bumpScale:.08,shininess:23
  }));
  const wood=new T.MeshLambertMaterial({map:sample(0,1),color:0xf1dfca});
  return {wall,materials,wood,floor:pavement(sample(0,0))};
}
function lamp(g,x,y,z,w=1.6,warm=true){
  box(g,frame,x,y+.076,z,w+.18,.17,.27);
  box(g,light(warm?0xffdc91:0xc9eeff),x,y-.02,z,w,.12,.245);
  glow(g,warm?0xff8c29:0x8edaff,x,y-.11,z,4*w,2.55,.75);
  glow(g,warm?0xffac31:0x97d9ff,x,y-.08,z,2*w,.38,.88);
}
function sky(g){
  const skyMap=texture(1024,512,(c,w,h)=>{
    const f=c.createLinearGradient(0,0,0,h);
    f.addColorStop(0,'#081320');f.addColorStop(.6,'#143052');f.addColorStop(.86,'#335678');f.addColorStop(1,'#8b9ea7');
    c.fillStyle=f;c.fillRect(0,0,w,h);
    for(let j=0;j<350;j++)pool(c,rnd()*w,270+rnd()*200,15+rnd()*150,1+rnd()*17,'#0b243e',.1);
    for(let i=0;i<340;i++){c.fillStyle='#a2c0d582';c.fillRect(rnd()*w,rnd()*360,1,1)}
  });
  const m=new T.MeshBasicMaterial({map:skyMap,fog:false});
  for(let j=0;j<4;j++){
    const side=group(g);side.rotation.y=j*pi/2;
    plane(side,m,0,66,-87,174.1,138);
    for(let i=-62;i<64;i+=6){
      const h=6+rnd()*10,depth=-56-rnd()*9;
      box(side,0x1a2b40,i,h*.5,depth,6.25,h,6);
      if(i%4===0)for(let n=-2;n<=2;n++)box(side,light(0xc9aa84),i+n*.72,h-.8,depth+3.05,.49,.29,.09);
    }
  }
  plane(g,light(0x081320),0,129,0,176,176,0,pi/2);
}
function crane(g,x,z,yaw){
  const t=group(g,x,0,z);t.rotation.y=yaw;
  for(const s of [-1,1]){
    box(t,frame,0,11,s*1.1,.72,22,.64);
    box(t,frame,1,17.3,s*.75,36,.5,.34);
    box(t,frame,1,15.15,s*.75,36,.42,.4);
    for(let j=-8;j<=8;j++)box(t,frame,1+j*2,16.18,s*.75,2.93,.16,.16,0,0,(j%2?1:-1)*.8);
    box(t,frame,7.8,19.54,s*.58,16.55,.075,.075,0,0,-.284);
  }
  box(t,trim,-9,16.1,.2,6.1,2.5,3.25);
  box(t,dark,2,14.6,0,2.68,2.56,2.92);
  box(t,light(0xffbc5a),2,15.15,1.54,2.24,.58,.06);
  box(t,frame,12,11.8,0,.062,7,.062);box(t,trim,12,8.18,0,1.6,.38,.45);
  box(t,light(0xff5638),0,22.25,0,.22,.26,.22);glow(t,0xff4519,0,22.5,.2,1.4,1.4,.75);
}
function warehouse(g,m){
  const north=label('07','#e4e1cb',null,430,300);
  const doors=label('ТЕРМИНАЛ    07','#efb456','#21313d',720,115);
  const gateMap=texture(512,384,(c,w,h)=>{
    c.drawImage(m.wall.map.image,0,0,w,h);
    c.fillStyle='#192633bb';c.fillRect(0,0,w,h);
    for(let i=0;i<h;i+=22){
      c.fillStyle='#0b141b';c.fillRect(0,i,w,2);c.fillStyle='#c4dae036';c.fillRect(0,i+2,w,2)
    }
    for(let i=0;i<24;i++){c.fillStyle=i%2?'#1a1914':'#f8b640';c.fillRect(i*22,h-17,22,17)}
  });
  const gate=new T.MeshLambertMaterial({map:gateMap});
  for(let j=0;j<4;j++){
    const wall=group(g);wall.rotation.y=j*pi/2;
    const d=j%2?X:Z,L=j%2?Z:X;
    for(let x=-L+4;x<L;x+=8){
      const h=(j===0||j===1||Math.abs(x)<13)?8:5.6;
      box(wall,m.wall,x,h/2,-d-.18,8,h,.36);
      box(wall,frame,x-4,h*.5,-d+.045,.23,h,.19);
      box(wall,dark,x,h,-d+.05,8,.25,.41);
      box(wall,frame,x,.42,-d+.03,8,.84,.09);
      box(wall,0xb67a35,x,.87,-d+.074,8,.1,.07);
      if(h===8){
        box(wall,dark,x,6.56,-d+.03,7.4,1.48,.18);
        for(let a=-3;a<=3;a++)box(wall,light(rnd()>.8?0xffce87:0x5e819b),x+a,6.56,-d+.136,.884,1.09,.08);
      }
      if(Math.abs(x)%24===4){
        plane(wall,gate,x,2.24,-d+.14,6.13,4.48);
        for(const s of [-1,1])box(wall,dark,x+3.12*s,2.33,-d+.13,.15,4.66,.23);
        lamp(wall,x,4.75,-d+.32,2.4,Math.abs(x)<8);
      }else{
        plane(wall,north,x,3.06,-d+.13,3.34,2.31);
        lamp(wall,x,4.48,-d+.29,1.34,true);
      }
    }
    plane(wall,doors,0,5.29,-d+.17,5.9,.82);
  }
  box(g,0x182539,-26.4,8.19,-12.33,27.7,.36,40.1).castShadow=false;
  for(let z=-30;z<=7;z+=6){
    box(g,frame,-26.3,7.72,z,27,.36,.23);box(g,dark,-26.3,6.94,z,27,.16,.19);
    for(let j=0;j<13;j++)box(g,trim,-39+j*2,7.34,z,2.2,.083,.08,0,0,j%2?.38:-.38);
    for(const x of [-33,-22])lamp(g,x,6.85,z,2.6,false);
  }
  for(const b of crates.filter(b=>b.kind==='wall')){
    box(g,m.wall,b.x,4,b.z,b.w,8,b.d);
    box(g,0xcb8737,b.x,1,b.z,b.w+.05,.16,b.d+.05);
    if(b.w>b.d)plane(g,north,b.x,4.3,b.z+.27,b.w*.79,2.37);
    else plane(g,north,b.x+.27,4.3,b.z,b.d*.55,2.37,pi/2);
  }
  box(g,frame,-26.39,7.4,7,27.4,1.22,.66);
  for(const x of [-30,-19])lamp(g,x,6.79,7.34,3.4);
  for(const z of [-21.5,-7])box(g,frame,-13,7.4,z,.55,1.2,7.2);
  for(const [x,z] of [[-37,7],[37,30],[37,-30],[-37,-30],[-10,-30],[13,-30]]){
    cylinder(g,frame,x,8.5,z>0?34:-34,.13,17);
    const zz=z>0?33.8:-33.8;
    box(g,frame,x,16.8,zz,3.5,1.7,.5);
    for(let i=-1;i<=1;i++)for(let j=0;j<2;j++)box(g,light(0xfff6dc),x+i,16.47+j*.69,zz,.87,.59,.7);
    glow(g,0xffe4a9,x,16.85,zz*.98,10,7,.8);
  }
}
function stores(g,m){
  const serial=label('S 7    /    2 0 4','#f4f1db','#1e2b37',512,96);
  const hazard=label('▲','#272317','#ffb839',148,130);
  for(const b of crates){
    const {x,z,w,d,h,kind}=b;
    if(kind==='wood'){
      const n=h>4?2:1;
      for(let j=0;j<n;j++)box(g,m.wood,x,(j+.5)*h/n,z,w,h/n,d);
    }
    if(kind!=='container')continue;
    const body=group(g,x,0,z);body.rotation.y=w>d?0:pi/2;
    for(let j=0;j<h-.1;j+=2.8){
      const part=group(body,0,j+1.4,0);
      box(part,m.materials[(b.variant+Math.round(j/2.8))%3],0,0,0,9.5,2.8,2.72);
      for(const s of [-1,1]){
        for(const k of [-1,1]){
          box(part,frame,0,1.343*k,s*1.35,9.52,.13,.1);
          box(part,frame,s*4.707,0,k*1.33,.11,2.78,.13);
          box(part,trim,s*4.774,0,k*.61,.052,2.54,.049);
        }
        plane(part,serial,s*3.41,.82,s*1.37,1.83,.29,s<0?pi:0);
        plane(part,hazard,s*4.77,.38,.25,.41,.4,s*pi/2);
      }
    }
  }
}
export function buildArena(scene,m){
  scene.background=new T.Color(0x162b47);
  scene.fog=new T.FogExp2(0x3a5772,.019);
  const g=group(scene);g.userData.static=true;
  const horizon=new T.Group();horizon.userData.static=true;sky(horizon);
  crane(g,19,-44,-.23);crane(g,49,9,-1.15);crane(g,-31,43,.2);
  warehouse(g,m);stores(g,m);
  merge(g,scene.userData.cpu?12:0);
  // Блики рисуются после непрозрачных объектов и проверяются по глубине.
  const sprites=[];g.traverse(o=>{if(o.isSprite)sprites.push(o)});
  for(const s of sprites)scene.attach(s);
  const floor=plane(scene,m.floor,0,0,0,80,64,0,-pi/2);
  floor.receiveShadow=true;floor.userData.static=true;
  scene.add(horizon);
  merge(horizon,scene.userData.cpu?20:0);
  for(const fixed of [g,horizon,floor]){
    fixed.updateWorldMatrix(true,true);
    fixed.traverse(o=>{o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false});
  }
  scene.add(new T.HemisphereLight(0xe0ecff,0x556888,1.56));
  const key=new T.DirectionalLight(0xffdebb,1.74);key.position.set(-29,53,-21);
  Object.assign(key.shadow.camera,{left:-53,right:53,bottom:-48,top:48,near:.5,far:145});
  key.shadow.camera.updateProjectionMatrix();key.shadow.mapSize.set(2048,2048);
  key.shadow.bias=-.00023;key.shadow.normalBias=.026;key.castShadow=true;scene.add(key);
  const rim=new T.DirectionalLight(0x89baff,1.22);rim.position.set(8,7,11);scene.add(rim);
  for(const [x,z] of [[4,18],[-14,7],[-5,-12],[22,12]]){
    const l=new T.PointLight(0xff9c40,48,13,1.82);l.position.set(x,4.75,z);scene.add(l);
  }
}
