export class Tracks {
  constructor(aspect,ballOnly=false){this.aspect=aspect;this.ballOnly=ballOnly;this.live=[];this.finished=[];}
  expire(t,cut=false){
    this.live=this.live.filter(tr=>{
      if(!cut&&t-tr.at(-1).t<=(this.ballOnly ? .25 : .15))return true;
      if(tr.length>=6)this.finished.push(tr);return false;
    });
  }
  add(t,balls,poles,cut=false){
    this.expire(t,cut);
    const matches=[];
    this.live.forEach((tr,i)=>{
      const p=tr.at(-1),a=tr[Math.max(0,tr.length-4)],dt=t-p.t;
      if(dt<=0)return;
      const k=dt/Math.max(.025,p.t-a.t),xp=p.x+(p.x-a.x)*k,yp=p.y+(p.y-a.y)*k;
      const radii=tr.slice(-3).map(z=>z.r).sort((a,b)=>a-b),r=radii[Math.floor(radii.length/2)];
      balls.forEach((q,j)=>{
        const d=Math.hypot((q.x-p.x)*this.aspect,q.y-p.y),ratio=q.r/r;
        if(d>2.65*dt+1.35*r||(!this.ballOnly&&(ratio<.31||ratio>3.3)))return;
        if(this.ballOnly&&dt>.15&&Math.hypot((q.x-xp)*this.aspect,q.y-yp)>.11+dt*.4)return;
        const predicted=Math.hypot((q.x-xp)*this.aspect,q.y-yp);
        const cost=Math.min(predicted,1.25*d)+.025*Math.abs(Math.log(ratio))-.015*Math.min(1,(tr.length-1)/4)-.009*Number(q.ai);
        matches.push({i,j,cost});
      });
    });
    const used=new Set(),taken=new Set();
    for(const {i,j} of matches.sort((a,b)=>a.cost-b.cost)){
      if(used.has(j)||taken.has(i))continue;
      this.live[i].push({...balls[j],t,poles});used.add(j);taken.add(i);
    }
    balls.forEach((q,j)=>{if(!used.has(j))this.live.push([{...q,t,poles}]);});
  }
  finish(){this.expire(Infinity,true);return this.finished;}
}

const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
function velocity(tr,i,sign){
  const p=tr[i],x=[],y=[];
  for(let j=i+sign;j>=0&&j<tr.length;j+=sign){
    const q=tr[j],dt=q.t-p.t;
    if(Math.abs(dt)>.155)break;
    if(Math.abs(dt)>=.035){x.push((q.x-p.x)/dt);y.push((q.y-p.y)/dt);}
  }
  return x.length?[median(x),median(y)]:null;
}
function crossing(tr,i) {
  if(i<2)return null;
  const a=tr[i-2],b=tr[i-1],c=tr[i];
  if(c.t-b.t>.10||b.t-a.t>.10)return null;
  for(const pole of c.poles){
    const near=q=>Math.abs(q.x-pole.x)<.014&&Math.abs(q.top-pole.top)<.055&&Math.abs(q.bottom-pole.bottom)<.055;
    const before=b.poles.find(near);
    if(!before||!a.poles.some(near))continue;
    const d1=b.x-before.x,d2=c.x-pole.x;
    if(d1===0||d1*d2>0||Math.abs(d2-d1)<.002)continue;
    const f=-d1/(d2-d1),y=b.y+(c.y-b.y)*f;
    if(y>=Math.max(before.top,pole.top)&&y<=Math.min(before.bottom,pole.bottom))return {i,t:b.t+(c.t-b.t)*f,x:b.x+(c.x-b.x)*f,y,type:'antena'};
  }
  return null;
}
function peaks(events,window){
  const out=[];let first=-Infinity;
  for(const e of events){
    if(e.t-first>window){out.push(e);first=e.t;}
    else if(e.strength>out.at(-1).strength)out[out.length-1]=e;
  }
  return out;
}
export function propose(tracks,aspect) {
  const candidates=[];
  let startsSeen=0;
  const trained=tracks.some(tr=>tr.filter(p=>p.ai).length>=3);
  for(const track of tracks){
    const starts=[],hits=[],nets=[];
    for(let i=1;i<track.length;i++){
      const n=crossing(track,i);if(n)nets.push(n);
      const p=track[i],a=velocity(track,i,-1),b=velocity(track,i,1);
      if(!a||!b)continue;
      const vx=a[0]*aspect,vy=a[1],wx=b[0]*aspect,wy=b[1];
      const v=Math.hypot(vx,vy),w=Math.hypot(wx,wy),dv=Math.hypot(wx-vx,wy-vy);
      const cosine=(vx*wx+vy*wy)/Math.max(.0001,v*w);
      if(wy<-.13&&vy-wy>.27&&(vy>-.095||cosine<.62))starts.push({...p,i,strength:vy-wy});
      if(v>.12&&w>.20&&dv>.29&&(cosine<.78||w>v*1.55))hits.push({...p,i,strength:dv,type:'remate'});
    }
    const ends=[...peaks(hits,.12),...nets].sort((a,b)=>a.t-b.t);
    for(const start of peaks(starts,.16)){
      startsSeen++;
      for(const end of ends){
        const dt=end.t-start.t;if(dt>3.2)break;if(dt<.18)continue;
        const points=track.slice(start.i,end.i+1);
        if(points.length<5||points.length/dt<8)continue;
        const rise=start.y-Math.min(...points.map(q=>q.y));
        if(rise<Math.max(.023,1.8*start.r)||Math.hypot((end.x-start.x)*aspect,end.y-start.y)<Math.max(.065,4*start.r))continue;
        const seen=points.filter(q=>q.ai),anchors=seen.length,quality=points.reduce((n,q)=>n+q.q,0)/points.length;
        // In a busy gym, follow learned ball observations on both sides of the flight.
        if(trained && (anchors<Math.max(2,points.length*.18)||seen[0].t-start.t>.25||end.t-seen.at(-1).t>.25))continue;
        if(!trained&&quality<.62)continue;
        candidates.push({track,start,end,quality:quality+Math.min(.45,anchors/points.length)+Math.min(rise,.4)});
      }
    }
  }
  return {candidates,startsSeen};
}
export function contact(poses,p,aspect,setter){
  const good=k=>k&&(k.visibility??1)>=.40;
  const dist=(a,b)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y);
  let best=null;
  for(const body of poses){
    const shoulders=[body[5],body[6]].filter(good),hips=[body[11],body[12]].filter(good);
    if(!shoulders.length||!hips.length)continue;
    const sy=shoulders.reduce((s,h)=>s+h.y,0)/shoulders.length;
    const torso=Math.max(...shoulders.flatMap(s=>hips.map(h=>dist(s,h))));
    if(torso<.032||p.y>sy+p.r)continue;
    const tol=Math.max(.012,Math.min(.063,.20*torso))+1.4*p.r;
    const hands=[body[9],body[10]].filter(good).filter(k=>k.y<=sy+p.r).sort((a,b)=>dist(a,p)-dist(b,p));
    if(!hands.length||dist(hands[0],p)>tol||(setter&&(hands.length<2||dist(hands[1],p)>1.42*tol)))continue;
    const strength=1-dist(hands[0],p)/(tol*2);
    if(!best||strength>best.strength)best={strength,hands:hands.slice(0,setter?2:1).map(({x,y})=>({x,y}))};
  }
  return best;
}
export async function confirm(candidates,aspect,posesAt,progress=()=>{}) {
  const earliest=new Map(),startCache=new Map(),hitCache=new Map();
  async function touched(c,event,setter){
    const cache=setter?startCache:hitCache;
    if(cache.has(event))return cache.get(event);
    let result=null;
    for(const i of [event.i,event.i-1,event.i+1]){
      const p=c.track[i];if(!p||Math.abs(p.t-event.t)>.05)continue;
      const mark=contact(await posesAt(p,setter),p,aspect,setter);
      if(mark){result={p:{...event,...p,i},...mark};break;}
    }
    cache.set(event,result);return result;
  }
  for(const [i,c] of candidates.entries()){
    progress(i,candidates.length);
    const s=await touched(c,c.start,true);
    if(!s)continue;
    const h=c.end.type==='remate'?await touched(c,c.end,false):{p:c.end,hands:[],strength:.7};
    if(!h||h.p.t-s.p.t<.15)continue;
    const prev=earliest.get(c.start);
    if(!prev||h.p.t<prev.h.p.t)earliest.set(c.start,{c,s,h,score:c.quality+s.strength+h.strength});
  }
  const chosen=[];
  for(const ev of [...earliest.values()].sort((a,b)=>b.score-a.score)){
    if(!chosen.some(e=>Math.min(e.h.p.t,ev.h.p.t)-Math.max(e.s.p.t,ev.s.p.t)>.035))chosen.push(ev);
  }
  return chosen.sort((a,b)=>a.s.p.t-b.s.p.t).map(({c,s,h},i)=>{
    const points=c.track.slice(s.p.i,h.p.i+1).map(({t,x,y})=>({t,x,y}));
    if(h.p.type==='antena')points[points.length-1]={t:h.p.t,x:h.p.x,y:h.p.y};
    return {n:i+1,start:s.p.t,end:h.p.t,duration:h.p.t-s.p.t,type:h.p.type,points,firstHands:s.hands,lastHands:h.hands};
  });
}
