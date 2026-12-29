// Резервный растеризатор для браузеров без WebGL 2. Использует те же матрицы,
// меши и камеры Three.js. Глубина и текстурные координаты с поправкой на перспективу.
import * as T from 'three';
const near=.03, white=new T.Color(1,1,1),maps=new WeakMap();
const sat=x=>Math.max(0,Math.min(255,x));
function pixels(map){
  if(!map)return null;
  if(!maps.has(map)){
    const {width:w,height:h}=map.image;
    const data=map.image.getContext('2d').getImageData(0,0,w,h).data;
    maps.set(map,{w,h,data});
  }
  return maps.get(map);
}
function point(){return {x:0,y:0,z:0,u:0,v:0,sx:0,sy:0,d:0,du:0,dv:0}}
function clip(q,a,b,f,w,h){
  const t=(near-a.z)/(b.z-a.z);
  q.x=a.x+(b.x-a.x)*t;q.y=a.y+(b.y-a.y)*t;q.z=near;
  q.u=a.u+(b.u-a.u)*t;q.v=a.v+(b.v-a.v)*t;project(q,f,w,h);
}
function project(q,f,w,h){
  const d=q.d=1/q.z;
  q.sx=w*.5+q.x*f*d;q.sy=h*.5-q.y*f*d;q.du=q.u*d;q.dv=q.v*d;
}
function fill(a,b,c,w,h,zbuf,out,r,g,bl,tex){
  const ax=a.sx,ay=a.sy,bx=b.sx,by=b.sy,cx=c.sx,cy=c.sy;
  const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(w-1,Math.max(ax,bx,cx)|0);
  const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(h-1,Math.max(ay,by,cy)|0);
  if(x1<x0||y1<y0)return;
  const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
  if(area>=-1e-6)return;
  const dx=(cy-ay)/area,dy=(ax-cx)/area,ex=(ay-by)/area,ey=(bx-ax)/area;
  const dz=b.d-a.d,ez=c.d-a.d,du=b.du-a.du,eu=c.du-a.du,dv=b.dv-a.dv,ev=c.dv-a.dv;
  const packed=(255<<24)|(bl<<16)|(g<<8)|r;
  for(let y=y0;y<=y1;y++){
    let u=(x0-ax)*dx+(y-ay)*dy,v=(x0-ax)*ex+(y-ay)*ey;
    let lo=0,hi=x1-x0;
    if(dx>0)lo=Math.max(lo,(-u-.000001)/dx);else if(dx<0)hi=Math.min(hi,(-u-.000001)/dx);else if(u<-.000001)continue;
    if(ex>0)lo=Math.max(lo,(-v-.000001)/ex);else if(ex<0)hi=Math.min(hi,(-v-.000001)/ex);else if(v<-.000001)continue;
    const sum=dx+ex;
    if(sum>0)hi=Math.min(hi,(1.000001-u-v)/sum);else if(sum<0)lo=Math.max(lo,(1.000001-u-v)/sum);else if(u+v>1.000001)continue;
    lo=Math.ceil(lo);if(hi<lo)continue;
    u+=lo*dx;v+=lo*ex;
    for(let x=lo,i=y*w+x0+lo;x<=hi;x++,i++,u+=dx,v+=ex){
      const d=a.d+u*dz+v*ez;
      if(d<=zbuf[i])continue;
      if(tex){
        const tx=Math.min(tex.w-1,Math.max(0,((a.du+u*du+v*eu)/d*tex.w)|0));
        const ty=Math.min(tex.h-1,Math.max(0,((1-(a.dv+u*dv+v*ev)/d)*tex.h)|0));
        const k=(ty*tex.w+tx)*4,t=tex.data;
        if(t[k+3]<100)continue;
        const rr=Math.min(255,t[k]*r/212),gg=Math.min(255,t[k+1]*g/212),bb=Math.min(255,t[k+2]*bl/212);
        out[i]=(255<<24)|(bb<<16)|(gg<<8)|rr;
      }else out[i]=packed;
      zbuf[i]=d;
    }
  }
}
export class SoftwareRenderer{
  constructor(canvas,alpha=false){this.alpha=alpha;
    this.ctx=canvas.getContext('2d',{alpha});
    this.shadowMap={};this.factor=1;this.tmp=[];this.vec=new T.Vector3();
    this.mv=new T.Matrix4();this.light=new T.Matrix3();
    this.cut=[point(),point()];this.colors=new WeakMap();
    this.frustum=new T.Frustum();
  }
  setPixelRatio(f){this.factor=f}
  setSize(w,h){
    const el=this.ctx.canvas;
    el.width=this.w=Math.max(1,Math.round(w*this.factor));el.height=this.h=Math.max(1,Math.round(h*this.factor));
    this.cached=null;
    this.frame=this.ctx.createImageData(this.w,this.h);
    this.out=new Uint32Array(this.frame.data.buffer);this.z=new Float32Array(this.out.length);
  }
  draw(o){
    const {w,h,f,out,z,mv,tmp,cut}=this,geo=o.geometry,attrs=geo.attributes;
    const p=attrs.position.array,n=attrs.normal.array,index=geo.index?.array,uv=attrs.uv?.array;
    const col=attrs.color?.array,mat=o.material,map=pixels(mat.map);
    const unlit=mat.isMeshBasicMaterial,c=mat.color||white;
    if(mat.transparent&&mat.depthWrite===false)return;
    const m=mv.multiplyMatrices(this.camera.matrixWorldInverse,o.matrixWorld).elements;
    const normal=this.light.getNormalMatrix(o.matrixWorld).elements;
    const count=p.length/3;
    while(tmp.length<count)tmp.push(point());
    for(let i=0,k=0;i<count;i++,k+=3){
      const q=tmp[i],x=p[k],y=p[k+1],v=p[k+2];
      q.x=m[0]*x+m[4]*y+m[8]*v+m[12];
      q.y=m[1]*x+m[5]*y+m[9]*v+m[13];
      q.z=-(m[2]*x+m[6]*y+m[10]*v+m[14]);
      if(map){q.u=uv[i*2];q.v=uv[i*2+1]}
      if(q.z>=near)project(q,f,w,h);
    }
    for(let i=0,total=index?index.length:count;i<total;i+=3){
      const ix=index?index[i]:i;
      let a=tmp[ix],b=tmp[index?index[i+1]:i+1],d=tmp[index?index[i+2]:i+2];
      if(a.z<near&&b.z<near&&d.z<near)continue;
      const clipped=a.z<near||b.z<near||d.z<near;
      if(!clipped&&((a.sx<0&&b.sx<0&&d.sx<0)||(a.sx>w&&b.sx>w&&d.sx>w)||
        (a.sy<0&&b.sy<0&&d.sy<0)||(a.sy>h&&b.sy>h&&d.sy>h)||
        (b.sx-a.sx)*(d.sy-a.sy)>=(b.sy-a.sy)*(d.sx-a.sx)))continue;
      const k=ix*3;
      let r=col?col[k]:c.r,g=col?col[k+1]:c.g,bl=col?col[k+2]:c.b;
      const depth=Math.max(0,(a.z+b.z+d.z)/3);
      const fog=(!mat.fog||o.userData.static)?0:(unlit?.00008:.00024);
      const fade=1/(1+fog*depth*depth);
      let red=1,green=1,blue=1;
      if(!unlit){
        const x=n[k],y=n[k+1],v=n[k+2];
        const nx=normal[0]*x+normal[3]*y+normal[6]*v;
        const ny=normal[1]*x+normal[4]*y+normal[7]*v;
        const nz=normal[2]*x+normal[5]*y+normal[8]*v;
        const length=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
        const key=Math.max(0,(nx*.64+ny*.55+nz*.52)*length);
        const rim=Math.max(0,(-nx*.68+ny*.46-nz*.34)*length);
        const up=.5+ny*length*.5;
        red=.09+.19*up+.71*key+.13*rim;
        green=.125+.2*up+.61*key+.36*rim;
        blue=.19+.24*up+.53*key+.73*rim;
      }
      r=sat(255*Math.sqrt(r*red)*fade+36*(1-fade));
      g=sat(255*Math.sqrt(g*green)*fade+69*(1-fade));
      bl=sat(255*Math.sqrt(bl*blue)*fade+97*(1-fade));
      if(clipped){
        if(a.z<near){if(b.z>=near){const t=a;a=b;b=d;d=t}else{const t=a;a=d;d=b;b=t}}
        if(b.z<near&&d.z<near){clip(cut[0],a,b,f,w,h);clip(cut[1],a,d,f,w,h);b=cut[0];d=cut[1]}
        else{
          if(b.z<near){const t=a;a=d;d=b;b=t}
          clip(cut[0],a,d,f,w,h);clip(cut[1],b,d,f,w,h);
          fill(a,b,cut[1],w,h,z,out,r,g,bl,map);b=cut[1];d=cut[0];
        }
      }
      fill(a,b,d,w,h,z,out,r,g,bl,map);
    }
  }
  sprite(o,shade){
    const {w,h,f,z,ctx}=this;
    const p=this.vec.setFromMatrixPosition(o.matrixWorld).applyMatrix4(this.camera.matrixWorldInverse);
    if(p.z>=-near)return;
    const k=-f/p.z,x=w/2+p.x*k,y=h/2-p.y*k;
    if(x<0||y<0||x>=w||y>=h||z[(y|0)*w+(x|0)]>-1/p.z+.008) return;
    o.getWorldScale(this.vec);
    const sw=k*this.vec.x,sh=k*this.vec.y*(shade?.26:1);
    const mat=o.material;
    if(!this.colors.has(mat)){
      const el=document.createElement('canvas');el.width=el.height=128;
      const c=el.getContext('2d');c.drawImage(mat.map.image,0,0);c.globalCompositeOperation='source-in';
      c.fillStyle='#'+mat.color.getHexString();c.fillRect(0,0,128,128);this.colors.set(mat,el);
    }
    ctx.globalAlpha=mat.opacity;ctx.globalCompositeOperation=shade?'source-over':'lighter';
    ctx.drawImage(this.colors.get(mat),x-sw/2,y-sh/2,sw,sh);
  }
  render(scene,camera){
    this.camera=camera;scene.updateMatrixWorld();camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.mv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    this.f=this.h*.5*camera.projectionMatrix.elements[5];
    // При неподвижной камере повторно используем и цвет склада, и глубину укрытий.
    const view=camera.matrixWorldInverse;
    if(!this.cached||!this.cached.equals(view)||this.oldF!==this.f){
      this.z.fill(0);this.out.fill(this.alpha?0:0xff302015);
      for(const g of scene.children)if(g.userData.static){
        g.traverseVisible(o=>{if(o.isMesh&&this.frustum.intersectsObject(o))this.draw(o)});
      }
      if(!this.cached){this.cached=view.clone();this.bgZ=new Float32Array(this.z.length);this.bg=new Uint32Array(this.out.length)}
      this.cached.copy(view);this.oldF=this.f;
      this.bgZ.set(this.z);this.bg.set(this.out);
    }else{this.z.set(this.bgZ);this.out.set(this.bg)}
    const lights=[],shades=[];
    for(const g of scene.children)if(!g.userData.static)g.traverseVisible(o=>{
      if(o.isSprite)lights.push(o);
      else if(o.isMesh&&this.frustum.intersectsObject(o)){
        if(o.material.transparent&&!o.material.depthWrite)shades.push(o);
        else this.draw(o);
      }
    });
    this.ctx.putImageData(this.frame,0,0);
    for(const o of shades)this.sprite(o,true);
    for(const o of lights)this.sprite(o,false);
    this.ctx.globalCompositeOperation='source-over';this.ctx.globalAlpha=1;
  }
}
