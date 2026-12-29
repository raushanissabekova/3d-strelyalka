import {sound} from './audio.js';
import * as T from 'three';
import {box,group,merge,glow,light,cylinder,armor,seeded,texture,label,plane} from './geometry.js';
import {oval,sleeve} from './character.js';
import {trace} from './player.js';
const black=0x141c25,metal=0x2b3540,edge=0x505b64,grip=0x232832;
const skins=[0x414e60,0xb6966b,0x707b52],pi=Math.PI;
// Краска с матовой зернистостью, штрихами и потёртым краем.
const finishes=new Map();
function finish(color){
  if(finishes.has(color))return finishes.get(color);
  const rnd=seeded(color);
  const map=texture(256,256,(c,w,h)=>{
    c.fillStyle='#e8e8e8';c.fillRect(0,0,w,h);
    const img=c.getImageData(0,0,w,h);
    for(let i=0;i<img.data.length;i+=4){
      const tone=199+53*rnd();
      img.data[i]=img.data[i+1]=img.data[i+2]=tone;
    }
    c.putImageData(img,0,0);
    for(let i=0;i<200;i++){
      c.fillStyle=rnd()<.5?'#fff7':'#10141944';
      c.fillRect(rnd()*255,rnd()*255,2+rnd()*14,.5);
    }
    c.strokeStyle='#ffffff95';c.lineWidth=4;c.strokeRect(0,0,w,h);
  });
  const m=new T.MeshPhongMaterial({map,bumpMap:map,bumpScale:.0016,shininess:17,color,specular:0x393b41});
  finishes.set(color,m);return m;
}
const serial=label('MK–7','#b3b9ac','#20262d',280,94);
export function rifle(parent,skin=0,held=false){
  const g=group(parent),coat=finish(skins[skin]);
  // Ствольная коробка, приклад, магазин и планка прицела.
  armor(g,coat,0,0,.024,.129,.146,.416,.024);
  armor(g,black,0,-.062,.04,.125,.101,.424,.015);
  armor(g,metal,0,.018,.222,.119,.099,.053,.016);
  cylinder(g,metal,0,.006,.324,.044,.194,pi/2);
  armor(g,black,0,-.022,.445,.112,.145,.246,.027);
  armor(g,grip,0,-.049,.559,.119,.214,.054,.025);
  box(g,grip,0,-.166,.155,.081,.204,.093,-.27);
  armor(g,black,0,-.178,-.064,.092,.267,.139,.016);
  for(let j=0;j<3;j++)box(g,metal,0,-.171,-.1+j*.038,.099,.196,.012);
  box(g,metal,0,-.12,.053,.034,.017,.146);
  armor(g,coat,0,.013,-.309,.115,.128,.33,.021);
  cylinder(g,black,0,.013,-.57,.028,.224,pi/2);
  cylinder(g,edge,0,.013,-.507,.039,.04,pi/2);
  cylinder(g,metal,0,.013,-.684,.039,.095,pi/2);
  for(let j=0;j<3;j++)cylinder(g,black,0,.013,-.723+j*.024,.041,.01,pi/2);
  box(g,metal,0,.076,-.142,.066,.023,.657);
  for(let j=0;j<27;j++)box(g,black,0,.091,-.453+j*.024,.077,.018,.014);
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      box(g,black,s*.058,.038,-.441+i*.05,.011,.021,.031);
      box(g,grip,s*.058,-.012,-.442+i*.05,.01,.015,.031);
    }
    box(g,metal,s*.066,.019,.034,.016,.057,.201);
    box(g,black,s*.075,.019,.032,.008,.035,.168);
    for(const z of [-.107,.167])cylinder(g,edge,s*.067,-.013,z,.015,.012,0,pi/2);
    box(g,0xe2903e,s*.068,-.058,.016,.012,.016,.081);
  }
  // Коллиматор с открытым окном.
  armor(g,black,0,.108,.054,.115,.047,.15,.01);
  for(const s of [-1,1]){
    box(g,finish(0x404957),s*.054,.177,.042,.016,.107,.084);
    box(g,edge,s*.053,.186,.086,.009,.086,.008);
    box(g,metal,s*.044,.235,.042,.016,.042,.084,0,0,s*.504);
  }
  box(g,metal,0,.252,.042,.087,.016,.085);
  cylinder(g,grip,.07,.123,.048,.029,.037,0,pi/2);
  for(const sign of [-1,1]){
    for(const y of [.137,.225]){
      cylinder(g,edge,sign*.053,y,.087,.006,.009,pi/2);
      cylinder(g,black,sign*.053,y,.092,.003,.002,pi/2);
    }
    cylinder(g,edge,sign*.064,.144,.038,.029,.022,0,pi/2);
    cylinder(g,black,sign*.077,.144,.038,.024,.01,0,pi/2);
    for(let j=0;j<7;j++){
      box(g,edge,sign*.081,.125+.006*j,.039,.005,.002,.021);
    }
    box(g,0x606775,sign*.061,.058,.031,.006,.006,.321);
    box(g,black,sign*.052,.106,.118,.018,.027,.049);
    cylinder(g,edge,sign*.051,.106,.145,.008,.008,pi/2);
    box(g,0x5f686d,sign*.023,.256,.045,.006,.007,.064);
  }
  box(g,black,0,.115,.123,.091,.041,.027);
  plane(g,serial,0,.113,.139,.056,.019);
  box(g,light(0xff5933),-.015,.183,.054,.005,.005,.006);
  box(g,light(0xe8a45e),0,.166,-.422,.016,.01,.011);
  box(g,black,0,.123,-.432,.025,.086,.036);
  box(g,edge,0,.164,-.432,.039,.013,.044);
  if(held){
    sleeve(g,finish(0x465669),[-.367,-.34,.19],[-.128,-.111,-.226],.099,.092);
    sleeve(g,finish(0x262c33),[-.195,-.176,-.115],[-.127,-.102,-.259],.092,.089);
    for(let i=0;i<4;i++)sleeve(g,0x39414b,[-.17+i*.007,-.154+i*.006,-.155-i*.014],[-.166+i*.007,-.151+i*.006,-.16-i*.014],.093-i*.002,.09-i*.002);
    oval(g,grip,-.075,-.079,-.277,.091,.083,.129,-.28,.07,.37);
    for(let i=0;i<4;i++)oval(g,0x242c33,-.075,-.017,-.346+i*.041,.041,.062,.025,0,.08,.18);
    oval(g,0x3d444a,-.086,.022,-.252,.035,.034,.084,-.21,.22,0);
  }
  merge(g);
  g.traverse(o=>{o.castShadow=o.receiveShadow=false});return g;
}
const vec=new T.Vector3(),dir=new T.Vector3(),normal=new T.Vector3();
const markGeo=new T.CircleGeometry(.063,9),markMat=light(0x161114);
export class Weapon{
  constructor(scene,camera){
    this.gun=group(camera);this.models=skins.map((_,i)=>rifle(this.gun,i,true));this.skin(0);
    this.flash=group(this.gun,0,.013,-.771);
    glow(this.flash,0xff940e,0,0,0,.76,.62,1);
    glow(this.flash,0xffe883,0,0,.014,.38,.33,1);
    for(let i=0;i<3;i++)box(this.flash,light(0xffeb9c),0,0,0,.047,.207,.063,0,0,1.047*i);
    this.marks=Array.from({length:50},()=>{
      const o=new T.Mesh(markGeo,markMat);scene.add(o);return o;
    });
    this.reset();
  }
  skin(index){this.models.forEach((o,i)=>o.visible=i===index)}
  reset(){
    this.ammo=30;this.reload=this.cool=this.kick=this.burst=this.hit=this.next=0;
    for(const o of this.marks)o.visible=false;
    this.flash.visible=false;
  }
  load(){
    if(!this.reload&&this.ammo<30){
      this.reload=1.5;
      sound.play('eject',.39,.14,.89);
    }
  }
  update(dt,trigger,player,waves){
    for(const key of ['burst','cool','hit'])this[key]=Math.max(0,this[key]-dt);
    this.kick*=Math.exp(-dt*21);
    if(this.reload){
      const before=this.reload;
      this.reload-=dt;
      // Звуки привязаны к игровому времени и не опережают анимацию после паузы.
      if(before>.69&&this.reload<=.69)sound.play('insert',.54,.13,.76);
      if(before>.29&&this.reload<=.29)sound.play('bolt',.47,.14);
      if(this.reload<=1e-8){this.reload=0;this.ammo=30}
      return;
    }
    if(!trigger||this.cool>1e-8||!this.ammo)return;
    this.cool=.125;this.ammo--;this.kick=1;this.burst=.061;
    sound.play('rifle',.81,0,.98+this.ammo%4*.013);
    const {pitch,yaw,eye}=player;
    dir.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
    const h=trace(eye,dir);
    if(waves.fireRay(eye,dir,h.t)){
      this.hit=.106;
      sound.play('impact',.39,0,1.26,.047);
      return;
    }
    if(!Number.isFinite(h.t))return;
    sound.play('impact',.22/(1+h.t/12),0,.83,.035+h.t/340);
    const o=this.marks[this.next];this.next=(this.next+1)%50;o.visible=true;
    normal.set(0,0,0).setComponent(h.axis,h.sign);
    o.position.copy(eye).addScaledVector(dir,h.t).addScaledVector(normal,.013);
    o.lookAt(vec.copy(o.position).add(normal));
  }
  pose(p,aspect){
    const t=Math.sin(this.reload*Math.PI/1.5),s=Math.min(1,aspect/.97);
    this.gun.scale.setScalar(.34*s*.68);
    this.gun.position.set((.113+Math.cos(p.phase*.5)*.004*p.bob)*s,-.111-.077*t+.004*this.kick+.003*p.bob*Math.sin(p.phase),-.209+.024*this.kick).multiplyScalar(.68);
    this.gun.rotation.set(.031+.094*this.kick+.34*t,.17+.4*t,.68*t);
    this.flash.visible=this.burst>0;
  }
}
