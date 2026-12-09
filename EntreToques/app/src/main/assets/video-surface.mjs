// Only video pixels and their time-aligned trace are painted here. Flutter owns the controls.
export class VideoSurface {
  constructor(send) {
    this.send = send;
    this.element = document.createElement('div');
    this.element.className = 'video-surface';
    Object.assign(this.element.style, { width: "100%", height: "100%" });
    this.video = document.createElement('video');
    this.video.playsInline = true;
    this.video.preload = 'auto';
    this.video.setAttribute('aria-hidden','true');
    this.overlay = document.createElement('canvas');
    this.overlay.setAttribute('aria-hidden','true');
    this.element.append(this.video,this.overlay);
    this.bounds = null;
    this.animation = 0;
    this.lastTick = 0;
    for (const name of ['loadedmetadata','loadeddata','seeked','play','pause','ended','timeupdate']) {
      this.video.addEventListener(name, () => {
        if (!this.record) return;
        if (name === 'loadeddata' || (name === 'seeked' && !this.bounds && !this.userFraming)) this.findCourt();
        this.draw();
        this.tick(true);
        this.schedule();
      });
    }
    this.video.addEventListener('error', () => {
      if (this.record && this.video.error) this.send('notice',{message:'No se pudo reproducir este video.'});
    });
    new ResizeObserver(() => this.draw()).observe(this.element);
  }
  release() {
    cancelAnimationFrame(this.animation);
    this.record = null;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    this.bounds = null;
    this.cropped = false;
    this.userFraming = false;
    this.framingTimes = [];
  }
  open(record,file) {
    this.release();
    this.record = record;
    this.lastTick = 0;
    this.url = URL.createObjectURL(file);
    this.video.src = this.url;
  }
  // Detect quiet padding baked into a portrait recording for display only.
  // Framing never changes pixels passed into the analyzer or the coordinates saved.
  findCourt() {
    const v = this.video;
    if (this.bounds || !v.videoWidth || v.videoWidth/v.videoHeight >= .95) return;
    if (this.framingTimes.length>=4 || this.framingTimes.some(t=>Math.abs(t-v.currentTime)<.20)) return;
    this.framingTimes.push(v.currentTime);
    const cols=48, rows=96, sample=document.createElement('canvas');
    sample.width=cols; sample.height=rows;
    const ctx=sample.getContext('2d',{willReadFrequently:true});
    try { ctx.drawImage(v,0,0,cols,rows); } catch { return; }
    const pixels=ctx.getImageData(0,0,cols,rows).data;
    const busy=[];
    for (let y=0;y<rows;y++) {
      let contrast=0;
      for (let x=2;x<cols-2;x++) {
        const i=(y*cols+x)*4;
        contrast+=Math.max(...[0,1,2].map(c=>Math.abs(pixels[i+c]-pixels[i+c-4])));
      }
      busy.push(contrast/(cols-4)>5.4);
    }
    let first=busy.findIndex((b,i)=>b && busy[i+1] && busy[i+2]);
    let last=busy.findLastIndex ? busy.findLastIndex((b,i)=>b && busy[i-1] && busy[i-2]) :
      busy.reduce((found,b,i)=>b && busy[i-1] && busy[i-2] ? i:found,-1);
    if (first<10 || last>rows-11 || last-first<16 || last<=first) return;
    if (busy.slice(0,first).filter(Boolean).length>2 || busy.slice(last+1).filter(Boolean).length>2) return;
    let top=Math.max(0,(first-3)/rows),bottom=Math.min(1,(last+4)/rows);
    for (const set of this.record.sets) {
      for (const p of set.points??[]) { top=Math.min(top,p.y-.025); bottom=Math.max(bottom,p.y+.025); }
    }
    top=Math.max(0,top); bottom=Math.min(1,bottom);
    if (bottom-top>.85) return;
    this.bounds=[top,bottom];
    this.cropped=!this.userFraming;
  }
  toggleCrop() {
    if (!this.bounds) return;
    this.userFraming=true; this.cropped=!this.cropped; this.draw(); this.tick(true);
  }
  async toggle() {
    if (!this.record) return;
    if (!this.video.paused) {this.video.pause();return;}
    try {await this.video.play();}
    catch {this.send('notice',{message:'No se pudo iniciar la reproducción.'});}
  }
  seek(time,pause=true) {
    if (!this.record || !Number.isFinite(time)) return;
    if (pause) this.video.pause();
    this.video.currentTime=Math.max(0,Math.min(this.record.duration,time));
    this.draw(); this.tick(true);
  }
  step(delta) { if (this.record) this.seek(this.video.currentTime+delta*(this.record.step||1/30)); }
  tick(force=false) {
    const now=performance.now();
    if (!force && now-this.lastTick<75) return;
    this.lastTick=now;
    this.send('clock',{time:this.video.currentTime||0,playing:!this.video.paused && !this.video.ended,
      canCrop:!!this.bounds,cropped:!!this.cropped,aspect:this.video.videoWidth/(this.video.videoHeight||1)});
  }
  schedule() {
    cancelAnimationFrame(this.animation);
    if (this.record && !this.video.paused && !this.video.ended) this.animation=requestAnimationFrame(()=>{
      this.draw(); this.tick(); this.schedule();
    });
  }
  draw() {
    const w=this.element.clientWidth,h=this.element.clientHeight,v=this.video;
    if (!this.record || !w || !h || !v.videoWidth) return;
    const [top,bottom]=this.cropped && this.bounds ? this.bounds : [0,1];
    const scale=Math.min(w/v.videoWidth,h/(v.videoHeight*(bottom-top)));
    const dw=v.videoWidth*scale,dh=v.videoHeight*scale,x=(w-dw)/2,y=(h-dh*(bottom-top))/2-top*dh;
    Object.assign(v.style,{width:dw+'px',height:dh+'px',left:x+'px',top:y+'px'});
    const ratio=Math.min(devicePixelRatio||1,2),el=this.overlay;
    if(el.width!==Math.round(w*ratio)||el.height!==Math.round(h*ratio)){
      el.width=Math.round(w*ratio);el.height=Math.round(h*ratio);
    }
    const ctx=el.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    const time=v.currentTime||0,set=this.record.sets.find(s=>time>=s.start-.001&&time<=s.end+.001);
    if(!set) {
      const pts=this.record.ballPath??[];let lo=0,hi=pts.length;
      while(lo<hi){const mid=(lo+hi)>>>1;if(pts[mid].t<=time+.002)lo=mid+1;else hi=mid;}
      const p=pts[lo-1];
      if(p && time-p.t<.052){ctx.strokeStyle='#ff995f';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x+p.x*dw,y+p.y*dh,7,0,2*Math.PI);ctx.stroke();}
      return;
    }
    ctx.strokeStyle='#c2ff71';ctx.lineWidth=3;ctx.lineJoin=ctx.lineCap='round';ctx.beginPath();let prev;
    for(const p of set.points??[]){if(p.t>time+.002)break;if(!prev||p.t-prev.t>.09)ctx.moveTo(x+p.x*dw,y+p.y*dh);else ctx.lineTo(x+p.x*dw,y+p.y*dh);prev=p;}
    ctx.stroke();
    if(prev&&time-prev.t<.09){ctx.fillStyle='#ff995f';ctx.beginPath();ctx.arc(x+prev.x*dw,y+prev.y*dh,4,0,2*Math.PI);ctx.fill();}
  }
}
