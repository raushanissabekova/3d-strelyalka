// Общие примитивы. Статичные детали объединяются, чтобы не рисовать каждую отдельно.
import * as T from 'three';
const cube=new T.BoxGeometry(), pipe=new T.CylinderGeometry(1,1,1,12);
const materials=new Map();
export function paint(color,unlit=false){
  if(color?.isMaterial) return color;
  const key=String(color)+(unlit?'u':'l');
  if(!materials.has(key)) materials.set(key,new (unlit?T.MeshBasicMaterial:T.MeshLambertMaterial)({color}));
  return materials.get(key);
}
export const light=c=>paint(c,true);
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
}
export function box(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,geo=cube){
  const obj=new T.Mesh(geo,paint(c));
  obj.scale.set(w,h,d);obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);
  obj.castShadow=obj.receiveShadow=!obj.material.isMeshBasicMaterial;
  g.add(obj);return obj;
}
export function cylinder(g,c,x,y,z,r,h,rx=0,rz=0){
  return box(g,c,x,y,z,r,h,r,rx,0,rz,pipe);
}
export function texture(w,h,draw){
  const el=document.createElement('canvas');el.width=w;el.height=h;
  draw(el.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}
export function label(text,color='#e2e7db',bg=null,w=512,h=256){
  const map=texture(w,h,(c,w,h)=>{
    if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h)}
    c.fillStyle=color;c.font='900 '+Math.floor(h*.88)+'px Arial';c.textAlign='center';c.textBaseline='middle';
    c.fillText(text,w/2,h*.55,w*.96);
  });
  return new T.MeshBasicMaterial({map,transparent:!bg,alphaTest:.23});
}
const planeGeo=new T.PlaneGeometry();
export function plane(g,m,x,y,z,w,h,ry=0,rx=0){
  const p=box(g,m,x,y,z,w,h,1,rx,ry,0,planeGeo);p.castShadow=false;return p;
}
const glowMap=texture(128,128,c=>{
  const f=c.createRadialGradient(64,64,0,64,64,64);
  for(const [t,a] of [[0,1],[.1,.63],[.27,.26],[.55,.08],[1,0]])f.addColorStop(t,'rgba(255,255,255,'+a+')');
  c.fillStyle=f;c.fillRect(0,0,128,128);
});
const glows=new Map();
export function glow(g,color,x,y,z,w,h,opacity=.6){
  const key=color+':'+opacity;
  if(!glows.has(key))glows.set(key,new T.SpriteMaterial({map:glowMap,color,transparent:true,blending:T.AdditiveBlending,opacity,depthWrite:false,fog:false}));
  const s=new T.Sprite(glows.get(key));s.scale.set(w,h,1);s.position.set(x,y,z);g.add(s);return s;
}
export const shadowMat=new T.MeshBasicMaterial({map:glowMap,color:0x000007,transparent:true,opacity:1,depthWrite:false});
const combined={};
function batch(parent,lit,shadow,mat){
  const p=[],n=[],col=[],uv=[],ind=[],normal=new T.Vector3(),v=new T.Vector3();
  const m=new T.Matrix4(),norm=new T.Matrix3(),base=parent.matrixWorld.clone().invert();
  for(const obj of lit){
    const geo=obj.geometry,a=geo.attributes,idx=geo.index,start=p.length/3;
    m.multiplyMatrices(base,obj.matrixWorld);norm.getNormalMatrix(m);
    for(let k=0;k<a.position.count;k++){
      v.fromBufferAttribute(a.position,k).applyMatrix4(m).toArray(p,p.length);
      normal.fromBufferAttribute(a.normal,k).applyNormalMatrix(norm).toArray(n,n.length);
      if(!mat)obj.material.color.toArray(col,col.length);
      else uv.push(a.uv.getX(k),a.uv.getY(k));
    }
    for(let k=0;k<(idx?idx.count:a.position.count);k++)ind.push(start+(idx?idx.getX(k):k));
    obj.removeFromParent();
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  if(!mat)geo.setAttribute('color',new T.Float32BufferAttribute(col,3));else geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(ind);
  const type=lit[0].material.type;
  combined[type]??=new T[type]({vertexColors:true});
  const obj=new T.Mesh(geo,mat||combined[type]);obj.castShadow=obj.receiveShadow=shadow;
  parent.add(obj);
}
export function merge(g,cell=0){
  const list=new Map();
  g.updateWorldMatrix(true,true);
  g.traverse(o=>{
    if(!o.isMesh||o.material.transparent||o.userData.keep)return;
    // Для резервной отрисовки ограничиваем размер объединённых мешей.
    // Сцена с WebGL оставляет по одной партии на материал.
    let key=o.material.map?o.material.uuid:o.material.type+o.castShadow;
    if(cell){
      const e=o.matrixWorld.elements;
      key+=':'+Math.floor(e[12]/cell)+':'+Math.floor(e[14]/cell);
    }
    if(!list.has(key)) list.set(key,[]);list.get(key).push(o);
  });
  for(const set of list.values())if(set.length>1)batch(g,set,set[0].castShadow,set[0].material.map?set[0].material:null);
  const empty=[];g.traverse(o=>{if(o!==g&&o.isGroup)empty.push(o)});
  for(const o of empty.reverse())if(!o.children.length)o.removeFromParent();
}
export function seeded(seed){
  return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
}

const bevels=new Map();

export function armor(g,c,x,y,z,w,h,d,b=.04,rz=0){
  b=Math.min(b,Math.min(w,h)*.38);
  const id=[w,h,d,b].join();
  if(!bevels.has(id)){
    const u=w/2-.007,v=h/2-.007,shape=new T.Shape();
    shape.moveTo(-u+b,-v);shape.lineTo(u-b,-v);shape.lineTo(u,-v+b);shape.lineTo(u,v-b);
    shape.lineTo(u-b,v);shape.lineTo(-u+b,v);shape.lineTo(-u,v-b);shape.lineTo(-u,-v+b);shape.closePath();
    const geo=new T.ExtrudeGeometry(shape,{depth:d-.014,bevelSegments:1,bevelSize:.007,bevelThickness:.007});
    geo.translate(0,0,-d/2+.007);bevels.set(id,geo);
  }
  return box(g,c,x,y,z,1,1,1,0,0,rz,bevels.get(id));
}
