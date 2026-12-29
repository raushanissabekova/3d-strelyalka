import * as T from 'three';
import {box,group,cylinder,merge,shadowMat,plane,glow,light} from './geometry.js';

const fabric=0x49596a,fold=0x354657,strap=0x252c30,vest=0x76684c,trim=0x988866;
const boot=0x262528,mask=0x1e262b,metal=0x3a4449,amber=0xfa8222;
const ball=new T.SphereGeometry(1,10,7);
const limb=new T.CylinderGeometry(.8,1,1,9);
const axis=new T.Vector3(0,1,0);
export function oval(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  return box(g,c,x,y,z,w,h,d,rx,ry,rz,ball);
}
export function sleeve(g,c,a,b,w,d=w){
  const base=new T.Vector3(...a),end=new T.Vector3(...b),v=end.clone().sub(base);
  const p=base.lerp(end,.5);
  const m=box(g,c,p.x,p.y,p.z,w,v.length(),d,0,0,0,limb);
  m.quaternion.setFromUnitVectors(axis,v.normalize());return m;
}
const PI=Math.PI;
function bodyModel(){
  const body=new T.Group();
  // Локальная ось вращения корпуса проходит через пояс.
  oval(body,fold,0,.214,0,.235,.348,.159);
  oval(body,fabric,0,.4,.012,.29,.22,.17);
  oval(body,strap,0,.548,.053,.158,.083,.16);
  box(body,vest,0,.304,.104,.424,.398,.174);
  box(body,strap,0,.312,-.137,.41,.407,.11);
  box(body,vest,0,.294,-.19,.37,.342,.081);
  for(let i=0;i<5;i++)box(body,trim,0,.233+i*.047,.197,.364,.022,.012);
  for(const s of [-1,1]){
    box(body,vest,s*.165,.498,.073,.086,.105,.258,-.21,0,s*.105);
    box(body,strap,s*.164,.449,.177,.063,.077,.04);
    box(body,trim,s*.164,.452,.202,.06,.032,.024);
    box(body,strap,s*.2,.122,.077,.1,.13,.175);
    box(body,vest,s*.235,.104,.088,.085,.105,.146);
  }
  for(let j=-1;j<2;j++){
    box(body,strap,j*.111,.213,.224,.087,.192,.074);
    box(body,vest,j*.111,.18,.231,.105,.17,.089);
    box(body,trim,j*.111,.225,.279,.098,.034,.014);
    box(body,strap,j*.111,.183,.278,.034,.123,.01);
  }
  // Балаклава, защитные очки, шлем и гарнитура.
  const head=group(body,.025,.695,.087);
  oval(head,mask,0,-.015,0,.125,.165,.123,.07);
  oval(head,0x956448,0,.004,.061,.11,.057,.076);
  oval(head,mask,0,-.064,.076,.108,.082,.083);
  oval(head,0x131d22,0,.028,.091,.132,.059,.074);
  for(const s of [-1,1]){
    oval(head,0xe28726,s*.058,.029,.131,.06,.038,.034,0,s*.35);
    box(head,0xfacf78,s*.049,.047,.158,.052,.007,.01,0,s*.32);
    oval(head,strap,s*.129,-.008,-.006,.036,.071,.056);
    oval(head,metal,s*.151,-.005,-.011,.021,.058,.044);
  }
  oval(head,0x414a4d,0,.089,-.014,.151,.121,.162);
  oval(head,0x232c2d,0,.081,.038,.152,.028,.163);
  box(head,strap,0,.133,.134,.086,.068,.028,.19);
  box(head,metal,0,.132,.151,.034,.035,.014);
  sleeve(head,strap,[-.147,-.024,.014],[-.068,-.083,.165],.007);
  oval(head,boot,-.067,-.082,.165,.022,.016,.019);
  // Правая рука удерживает рукоятку, левая поддерживает цевьё.
  for(const s of [-1,1]){
    const shoulder=[s*.246,.45,.036];
    const elbow=s<0?[-.31,.247,.239]:[.238,.279,.354];
    const hand=s<0?[-.055,.404,.362]:[-.04,.443,.632];
    oval(body,fabric,...shoulder,.116,.126,.129);
    sleeve(body,fabric,shoulder,elbow,.12,.11);
    const mid=shoulder.map((v,i)=>v*.5+elbow[i]*.5);
    sleeve(body,amber,mid,mid.map((v,i)=>v+.232*(elbow[i]-shoulder[i])),.115,.107);
    oval(body,fold,...elbow,.099,.097,.097);
    sleeve(body,fold,elbow,hand,.099,.098);
    oval(body,boot,...hand,.073,.067,.087);
  }
  const gun=group(body,-.067,.521,.4);
  gun.rotation.y=.06;
  box(gun,strap,0,0,0,.095,.11,.51);
  box(gun,metal,0,0,.224,.074,.08,.28);
  box(gun,boot,0,-.072,.077,.068,.174,.097,-.16);
  cylinder(gun,strap,0,0,.433,.033,.3,PI/2);
  cylinder(gun,metal,0,0,.56,.041,.09,PI/2);
  cylinder(gun,0x090b0e,0,0,.608,.027,.014,PI/2);
  box(gun,mask,0,.07,.011,.074,.068,.1);
  box(gun,light(0xf49537),0,.075,.064,.042,.023,.012);
  merge(body);
  return body;
}
function leg(side){
  const thigh=new T.Group();
  sleeve(thigh,fabric,[0,-.02,0],[side*.032,-.422,.025],.121,.129);
  oval(thigh,fold,0,0,0,.118,.11,.137);
  box(thigh,fold,side*.092,-.202,-.007,.078,.191,.15);
  box(thigh,0x566473,side*.103,-.16,-.001,.076,.049,.158);
  cylinder(thigh,strap,side*.025,-.281,.01,.115,.038);
  merge(thigh);
  const shin=new T.Group();
  sleeve(shin,fold,[0,0,0],[0,-.366,0],.105,.102);
  oval(shin,strap,0,-.018,.052,.108,.122,.079);
  oval(shin,0x48483f,0,-.015,.087,.083,.091,.058);
  cylinder(shin,boot,0,-.317,0,.092,.152);
  oval(shin,boot,0,-.391,.048,.103,.09,.17);
  box(shin,0x12181d,0,-.458,.045,.194,.038,.31);
  merge(shin);return {thigh,shin};
}
const prototype={};
export function makeFighter(scene){
  if(!prototype.body){
    prototype.body=bodyModel();
    prototype.legs=[leg(-1),leg(1)];
  }
  const root=group(scene),body=prototype.body.clone();
  root.add(body);body.position.y=.965;
  const belt=group(root,0,.957,0);
  oval(belt,fold,0,-.025,0,.225,.142,.159);
  box(belt,strap,0,.029,.006,.439,.077,.312);
  box(belt,trim,0,.029,.172,.09,.054,.024);
  merge(belt);
  const legs=prototype.legs.map(({thigh,shin},i)=>{
    const hip=thigh.clone(),knee=shin.clone();
    root.add(hip);hip.add(knee);
    hip.position.set((i?1:-1)*.129,.921,i?-.039:.039);
    knee.position.set((i?1:-1)*.032,-.423,.025);
    return {hip,knee};
  });
  root.traverse(o=>{if(o.isMesh)o.castShadow=false});
  const lamp=glow(body,0xff6b0f,-.034,.53,1.031,1.22,1.22,1);
  const point=glow(body,0xffdd78,-.034,.53,1.039,.4,.4,1);
  const flash=glow(body,0xff4817,0,.35,.307,.9,.95,.83);
  const shade=plane(root,shadowMat,0,.018,.01,1.82,1.52,0,-PI/2);
  return {root,body,legs,lamp,point,flash,shade};
}
export function pose(b,walk,pitch=0){
  const stride=walk?Math.sin(b.phase):0;
  b.body.position.y=.963+(walk?.024*Math.abs(stride):0);
  b.body.rotation.set((walk?.117:.027)-pitch-.083*(b.shot/.08),stride*.052,stride*.036);
  b.legs.forEach(({hip,knee},i)=>{
    const lift=walk?Math.max(0,Math.cos(b.phase)*(i?1:-1)):0;
    hip.rotation.x=(i?stride:-stride)*.46-.21*lift-.11;
    knee.rotation.x=.2+.51*lift;
  });
  b.lamp.visible=b.point.visible=b.shot>0||b.charge>0;
  const k=b.shot?1.85:1.28-b.charge;
  b.lamp.scale.set(k,k,1);
  b.flash.visible=b.blink>0;
}
