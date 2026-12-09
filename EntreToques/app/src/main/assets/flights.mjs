// Detecciones independientes a ambos lados de un contacto breve u oclusión.
function fit(samples, t, aspect) {
  if(samples.length<3)return null;
  let best=null;
  for(let i=0;i<samples.length;i++)for(let j=i+1;j<samples.length;j++){
    const a=samples[i],b=samples[j],dt=b.t-a.t;
    if(dt<.065)continue;
    const vx=(b.x-a.x)/dt,vy=(b.y-a.y)/dt;
    if(Math.hypot(vx*aspect,vy)>3.6)continue;
    const near=samples.filter(p=>Math.hypot((p.x-a.x-vx*(p.t-a.t))*aspect,p.y-a.y-vy*(p.t-a.t))<.032);
    if(near.length<3||near.at(-1).t-near[0].t<.065)continue;
    const quality=near.length+.8*(near.at(-1).t-near[0].t);
    if(best&&quality<=best.quality)continue;
    const avg=k=>near.reduce((s,p)=>s+p[k],0)/near.length;
    const time=avg('t'),mx=avg('x'),my=avg('y');
    const variance=near.reduce((v,p)=>v+(p.t-time)**2,0);
    const slope=(k,mean)=>near.reduce((s,p)=>s+(p.t-time)*(p[k]-mean),0)/variance;
    const dx=slope('x',mx),dy=slope('y',my);
    best={x:mx+dx*(t-time),y:my+dy*(t-time),vx:dx,vy:dy,quality,near};
  }
  return best;
}
const distance=(a,b,aspect)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y);
function group(points){
  const out=[];
  for(const p of points){
    const prev=out.at(-1);
    if(!prev||p.t-prev.t>.18)out.push(p);else if(p.score>prev.score)out[out.length-1]=p;
  }
  return out;
}
export function junctions(frames,aspect){
  const seen=frames.filter(f=>f.ball).map(f=>({...f.ball,t:f.t})),starts=[],ends=[];
  let lo=0,hi=0;
  for(const {t} of frames){
    while(lo<seen.length&&seen[lo].t<t-.33)lo++;
    while(hi<seen.length&&seen[hi].t<=t+.33)hi++;
    const near=seen.slice(lo,hi);
    const before=fit(near.filter(p=>p.t<t-.035),t,aspect);
    const after=fit(near.filter(p=>p.t>t+.035),t,aspect);
    const here=near.find(p=>Math.abs(p.t-t)<.002);
    // A spike can be followed by a block before a second outgoing velocity can be fitted.
    if(here && before && before.vy>.16 && distance(before,here,aspect)<.045){
      const next=near.filter(p=>p.t>t+.015&&p.t<t+.235);
      const continuation=next.some(p=>p.t-t<.071&&Math.hypot((p.x-here.x-before.vx*(p.t-t))*aspect,p.y-here.y-before.vy*(p.t-t))<.044);
      const redirected=next.some(p=>{
        const dt=p.t-t,dx=(p.x-here.x)*aspect,dy=p.y-here.y,speed=Math.hypot(dx,dy)/dt,old=Math.hypot(before.vx*aspect,before.vy);
        const cosine=(dx*before.vx*aspect+dy*before.vy)/Math.max(.0001,Math.hypot(dx,dy)*old);
        return dt>=.055&&p.q>=.48&&speed>.28&&speed<3.6&&cosine<.67&&Math.hypot(dx-before.vx*aspect*dt,dy-before.vy*dt)>.063;
      });
      if(!continuation&&redirected)ends.push({...here,before,score:-.055+here.q*.009,redirected:true});
    }
    if(!before||!after)continue;
    const db=t-before.near.at(-1).t,da=after.near[0].t-t;
    if(Math.max(db,da)>.18||db+da>.30)continue;
    const err=distance(before,after,aspect);
    if(err>.067)continue;
    const x=(before.x+after.x)/2,y=(before.y+after.y)/2;
    if(x<0||x>1||y<.035||y>.98)continue;
    const dv=Math.hypot((before.vx-after.vx)*aspect,before.vy-after.vy);
    const va=Math.hypot(before.vx*aspect,before.vy),vb=Math.hypot(after.vx*aspect,after.vy);
    const cosine=(before.vx*after.vx*aspect*aspect+before.vy*after.vy)/Math.max(.001,va*vb);
    const pos={t,x,y,r:Math.max(.006,Math.min(.029,(before.near.at(-1).r+after.near[0].r)/2)),score:-err-.03*(db+da)+.003*Math.min(8,before.near.length,after.near.length),before,after};
    if(before.vy>-.045&&after.vy<-.14&&before.vy-after.vy>.34)starts.push(pos);
    const smoothApex=before.vy<.16&&after.vy>before.vy&&Math.abs((before.vx-after.vx)*aspect)<.17;
    if(!smoothApex&&va>.13&&vb>.20&&dv>.34&&(cosine<.78||vb>va*1.6))ends.push(pos);
  }
  const fitted=group(ends.filter(p=>!p.redirected)),deflected=group(ends.filter(p=>p.redirected));
  return {seen,starts:group(starts),ends:[...fitted,...deflected].sort((a,b)=>a.t-b.t)};
}
function observedFlight(start,end,seen,aspect){
  const dt=end.t-start.t;if(dt<.20||dt>3.2)return null;
  if(distance(start,end,aspect)<.065)return null;
  const raw=seen.filter(p=>p.t>start.t&&p.t<end.t);
  const middle=raw.filter((p,i)=>{
    const a=raw[i-1]??start,b=raw[i+1]??end;
    const jump=distance(a,p,aspect)>.25 && distance(b,p,aspect)>.25;
    const returnsNearby=b.t-a.t<=.32 && distance(a,b,aspect)<.22;
    const topGap=b.t-a.t<1.25&&a.y<.14&&b.y<.14&&p.y>.34&&
      (distance(a,p,aspect)>3.3*(p.t-a.t)+.045||distance(p,b,aspect)>3.3*(b.t-p.t)+.045);
    return !(jump&&(returnsNearby||topGap));
  });
  if(middle.length<5||middle.length/dt<7)return null;
  const path=[start];
  for(const p of middle){
    const last=path.at(-1),elapsed=p.t-last.t;
    if(elapsed<.18 && distance(last,p,aspect)>2.9*elapsed+.034)continue;
    if(elapsed>=.18 && Math.abs(p.x-last.x)*aspect>1.6*elapsed+.055)continue;
    path.push(p);
  }
  if(distance(path.at(-1),end,aspect)>2.9*(end.t-path.at(-1).t)+.045)return null;
  path.push(end);
  if(start.y-Math.min(...path.map(p=>p.y))<.04)return null;
  // Sólo se admite una interrupción larga cuando el balón sale por arriba y regresa por arriba.
  let missingTop=false;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],gap=b.t-a.t;
    if(gap<=.22)continue;
    if(missingTop||gap>1.25||a.y>.12||b.y>.12||i<3||i+2>=path.length)return null;
    const before=path.slice(Math.max(0,i-6),i).filter(p=>a.t-p.t<=.28);
    const after=path.slice(i,i+8).filter(p=>p.t-b.t<=.34);
    if(!before.some(p=>p.y>a.y+.04)||!after.some(p=>p.y>b.y+.04))return null;
    missingTop=true;
  }
  return {points:path.map(({t,x,y})=>({t,x,y})),missingTop};
}
export function flights(frames,aspect){
  const out=[];let section=[];
  function close(){
    if(section.length<7){section=[];return;}
    const {seen,starts,ends}=junctions(section,aspect);
    for(const s of starts)for(const h of ends){
      if(h.t<=s.t)continue;if(h.t-s.t>3.2)break;
      // A second downward-to-upward contact interrupts the first flight.
      if(starts.some(next=>next.t>s.t+.18&&next.t<h.t-.095))continue;
      const flight=observedFlight(s,h,seen,aspect);if(flight)out.push({s,h,...flight});
    }
    section=[];
  }
  for(const frame of frames){if(frame.cut)close();section.push(frame);}
  close();return out;
}

import {contact} from './events.mjs';
function nearbyHand(poses,p,aspect,setter){
  const strict=contact(poses,p,aspect,setter);
  if(strict)return {...strict,strict:true};
  const d=(a,b)=>distance(a,b,aspect);
  let best;
  for(const body of poses){
    const shoulders=[body[5],body[6]].filter(q=>q?.visibility>=.32);
    if(!shoulders.length)continue;
    const hips=[body[11],body[12]].filter(q=>q?.visibility>=.30);
    if(!hips.length)continue;
    const torso=Math.max(...shoulders.flatMap(a=>hips.map(b=>d(a,b))));
    if(torso<.035||torso>.55)continue;
    const shoulderY=shoulders.reduce((s,q)=>s+q.y,0)/shoulders.length;
    if(p.y>shoulderY+Math.min(.022,p.r))continue;
    const limit=Math.min(.105,.40*torso+1.5*p.r+.008);
    const hands=[body[9],body[10]].filter(q=>q?.visibility>=.24&&q.y<shoulderY+.10*torso).sort((a,b)=>d(a,p)-d(b,p));
    if(!hands.length||d(hands[0],p)>limit)continue;
    if(setter){
      const elbows=[body[7],body[8]].filter(e=>e?.visibility>=.25&&e.y<shoulderY+.12*torso);
      if(!(hands[1]&&d(hands[1],p)<1.6*limit)&&elbows.length<2)continue;
    }
    const strength=1-d(p,hands[0])/Math.max(.001,2*limit);
    if(!best||strength>best.strength)best={strength,hands:hands.slice(0,setter?2:1).map(({x,y})=>({x,y})),strict:false};
  }
  if(best)return best;
  // Strong trajectory changes can still be timed if only the player's face and torso are visible.
  // These intervals are explicitly reported as probable and do not claim a visible wrist contact.
  for(const body of poses){
    const middle=keys=>{
      const pts=keys.map(k=>body[k]).filter(k=>k?.visibility>=.36);
      if(!pts.length)return null;
      return {x:pts.reduce((s,k)=>s+k.x,0)/pts.length,y:pts.reduce((s,k)=>s+k.y,0)/pts.length};
    };
    const face=middle([0,1,2,3,4]),shoulder=middle([5,6]),hips=middle([11,12]);
    if(!face||!shoulder||!hips)continue;
    const torso=distance(shoulder,hips,aspect);
    if(torso<.043||torso>.40||face.y>shoulder.y+.012||p.y>face.y+.18*torso)continue;
    const above=face.y-p.y,across=Math.abs(face.x-p.x)*aspect;
    if(above>1.80*torso+.024||across>(setter?.85:1.18)*torso+.014)continue;
    const q=.28-.07*across/torso;
    if(!best||q>best.strength)best={strength:q,hands:[],strict:false};
  }
  return best;
}

export async function verifyFlights(proposals,aspect,frames,poseAt,progress=()=>{}){
  const nearTimes=new Map();
  async function verify(p,setter){
    const id=[p.t,p.x.toFixed(3),p.y.toFixed(3),setter].join('/');if(nearTimes.has(id))return nearTimes.get(id);
    const stamps=frames.filter(f=>Math.abs(f.t-p.t)<=.048).sort((a,b)=>Math.abs(a.t-p.t)-Math.abs(b.t-p.t));
    let best=null;
    for(const {t} of stamps){
      const pos={...p,t};
      const hit=nearbyHand(await poseAt(pos,setter),pos,aspect,setter);
      if(hit&&(!best||hit.strength>best.strength))best=hit;
      if(hit?.strict)break;
    }
    nearTimes.set(id,best);return best;
  }
  const plays=[];
  for(const [i,f] of proposals.entries()){
    progress(i,proposals.length);
    const first=await verify(f.s,true);
    if(!first)continue;
    const last=await verify(f.h,false);
    if(!last)continue;
    // A gentle upward pass near a player is insufficient evidence for a spike.
    if(!last.hands.length&&!f.h.redirected){
      const a=f.h.after;
      if(!a||(Math.abs(a.vx*aspect)<.48&&!(a.vy>.36&&Math.abs(a.vx*aspect)>.16)))continue;
    }
    plays.push({start:f.s.t,end:f.h.t,duration:f.h.t-f.s.t,type:'remate',points:f.points,firstHands:first.hands,lastHands:last.hands,estimated:true,bodyOnly:!first.hands.length||!last.hands.length,missingTop:f.missingTop,score:first.strength+last.strength});
  }
  const kept=[];
  for(const s of plays.sort((a,b)=>b.score-a.score))if(!kept.some(x=>Math.min(x.end,s.end)-Math.max(x.start,s.start)>.035))kept.push(s);
  return separateContacts(kept,aspect).sort((a,b)=>a.start-b.start);
}

// Un contacto sin manos verificadas no puede contar a la vez como remate de una
// jugada y salida del siguiente armado. Se omiten esas dos etiquetas ambiguas.
export function separateContacts(plays,aspect){
  const ambiguous=new Set();
  const ordered=[...plays].sort((a,b)=>a.start-b.start);
  for(let i=0;i+1<ordered.length;i++){
    const a=ordered[i],b=ordered[i+1];
    if(a.lastHands.length||b.firstHands.length||Math.abs(a.end-b.start)>.105)continue;
    if(distance(a.points.at(-1),b.points[0],aspect)>.10)continue;
    ambiguous.add(a);ambiguous.add(b);
  }
  return ordered.filter(p=>!ambiguous.has(p));
}
