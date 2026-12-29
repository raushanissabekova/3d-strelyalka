import {clips} from './clips.js';

const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
const fetchBank=()=>fetch(new URL('../art/effects.wav',import.meta.url))
  .then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
let data=Context?fetchBank():null;

class GameSound{
  constructor(){
    this.level=0;
    this.active=new Set();
    this.epoch=0;
    this.foot=0;
  }
  // Создаём один контекст при первом действии пользователя.
  unlock(){
    if(!Context||!this.level)return;
    try{
      if(!this.ctx){
        const c=this.ctx=new Context({latencyHint:'interactive'});
        this.master=c.createGain();
        this.master.gain.value=this.level;
        this.master.connect(c.destination);
      }
      if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});
      if(!this.bank&&!this.loading){
        this.loading=(data||fetchBank()).then(bytes=>bytes&&this.ctx.decodeAudioData(bytes))
          .then(buffer=>{this.bank=buffer})
          .catch(()=>{}).finally(()=>{data=this.loading=null});
      }
    }catch{} // Без Web Audio игра остаётся доступной.
  }
  volume(percent){
    this.level=Math.pow(percent/100,1.6);
    if(!this.level)this.stop();
    // В тишине выставляем уровень сразу, чтобы начало следующего выстрела
    // не прозвучало с прежней громкостью.
    if(this.master){
      const gain=this.master.gain,now=this.ctx.currentTime;
      gain.cancelScheduledValues(now);
      if(this.active.size){
        gain.setValueAtTime(gain.value,now);
        gain.linearRampToValueAtTime(this.level,now+.009);
      }else gain.setValueAtTime(this.level,now);
    }
  }
  stop(){
    this.epoch++;
    for(const src of this.active)src.stop();
    this.active.clear();
  }
  async preview(){
    this.unlock();
    const epoch=this.epoch;
    if(this.loading)await this.loading;
    if(epoch===this.epoch)this.play('insert',.4,0,1.12);
  }
  play(name,level,pan=0,rate=1,delay=0){
    if(!this.level||!this.bank||this.ctx.state!=='running')return;
    const c=this.ctx,src=c.createBufferSource(),gain=c.createGain();
    src.buffer=this.bank;
    src.playbackRate.value=rate;
    gain.gain.value=level;
    src.connect(gain);
    const stereo=pan&&c.createStereoPanner?c.createStereoPanner():null;
    if(stereo){
      stereo.pan.value=pan;
      gain.connect(stereo).connect(this.master);
    }else gain.connect(this.master);
    if(this.active.size>=24){
      const oldest=this.active.values().next().value;
      oldest.stop();this.active.delete(oldest);
    }
    this.active.add(src);
    src.onended=()=>{
      this.active.delete(src);
      src.disconnect();gain.disconnect();stereo?.disconnect();
    };
    const [offset,length]=clips[name];
    src.start(c.currentTime+delay,offset,length);
  }
  footstep(running){
    const i=this.foot++%6;
    this.play('step'+(1+i%3),running?.37:.26,i%2?.09:-.09,(running?1.05:.98)+i*.009);
  }
  incoming(player,source){
    const dx=source.x-player.pos.x,dz=source.z-player.pos.z;
    const d=Math.hypot(dx,dz);
    const right=dx*Math.cos(player.yaw)-dz*Math.sin(player.yaw);
    this.play('enemy',.72/(1+d/20),.9*right/Math.max(.1,d),.91);
    this.play('land',.37,0,.79,.035);
  }
}
export const sound=new GameSound();
