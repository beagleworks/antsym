(() => {
  'use strict';
  // An opt-in soundscape. No samples, network requests or system volume changes.
  class Soundscape {
    constructor() {this.enabled=false;this.next=0;}
    async toggle() {
      if (!this.ctx) {
        const Context=window.AudioContext||window.webkitAudioContext;
        if(!Context) return false;
        const c=this.ctx=new Context();
        this.master=c.createGain();
        this.master.gain.value=0;
        this.master.connect(c.destination);
        const buffer=c.createBuffer(1,Math.floor(c.sampleRate*4),c.sampleRate);
        const noise=buffer.getChannelData(0);
        for(let i=0;i<noise.length;i++) noise[i]=Math.random()*2-1;
        const breeze=c.createBufferSource();
        breeze.buffer=buffer; breeze.loop=true;
        const filter=this.filter=c.createBiquadFilter();
        filter.type='lowpass';filter.frequency.value=480;
        const volume=c.createGain(); volume.gain.value=.15;
        breeze.connect(filter);filter.connect(volume);volume.connect(this.master);
        breeze.start();
      }
      await this.ctx.resume();
      this.enabled=!this.enabled;
      this.master.gain.setTargetAtTime(this.enabled?.45:0,this.ctx.currentTime,.1);
      this.next=this.ctx.currentTime+.2;
      return this.enabled;
    }
    chirp(when,start,end,len,loudness) {
      const c=this.ctx, key=c.createOscillator(), env=c.createGain();
      key.type='sine';
      key.frequency.setValueAtTime(start,when);
      key.frequency.exponentialRampToValueAtTime(end,when+len);
      env.gain.setValueAtTime(.0001,when);
      env.gain.exponentialRampToValueAtTime(loudness,when+.009);
      env.gain.exponentialRampToValueAtTime(.0001,when+len);
      key.connect(env);env.connect(this.master);
      key.start(when);key.stop(when+len+.02);
    }
    click() {
      if(this.enabled) this.chirp(this.ctx.currentTime,650,375,.068,.12);
    }
    visibility(hidden) {
      if(!this.ctx || !this.enabled) return;
      if (hidden) this.ctx.suspend().catch(()=>{});
      else this.ctx.resume().catch(()=>{});
    }
    update(model) {
      if(!this.enabled) return;
      const now=this.ctx.currentTime;
      if(now<this.next) return;
      if(model.env.weather==='rain') {
        this.filter.frequency.setTargetAtTime(4200,now,1.22);
        this.next=now+1;
      } else {
        this.filter.frequency.setTargetAtTime(290+Math.random()*400,now,1.35);
        const night=model.minute<360 || model.minute>1120;
        const base=night?2760:1550+Math.random()*550;
        const n=2+Math.floor(Math.random()*3);
        for(let i=0;i<n;i++){
          this.chirp(now+.17*i,base*(1+.14*Math.random()),base*(night?1.02:i%2===0?1.43:.8),night?.072:.18,.032);
        }
        this.next=now+2+Math.random()*6;
      }
    }
  }
  globalThis.Soundscape=Soundscape;
})();
