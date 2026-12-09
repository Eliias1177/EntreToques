import {models} from './models.mjs';
import {decodeMP4} from './decode.mjs';
import {flights,verifyFlights} from './flights.mjs';
import {Optics,merge,antennas} from './optics.mjs';
import {Tracks,propose,contact,confirm} from './events.mjs';

const check=s=>{if(s?.aborted)throw new DOMException('Análisis cancelado','AbortError');};
function canvas(w,h,read=false){
  const el=document.createElement('canvas');el.width=w;el.height=h;
  return {el,ctx:el.getContext('2d',{willReadFrequently:read})};
}
export async function openVideo(file,signal,slot){
  check(signal);
  const v=document.createElement('video'),url=URL.createObjectURL(file);
  v.playsInline=true;v.muted=true;v.preload='auto';v.className=slot?'scan-preview':'reader';
  (slot??document.body).append(v);
  const close=()=>{v.pause();v.removeAttribute('src');v.load();v.remove();URL.revokeObjectURL(url);};
  try{
    await new Promise((ok,fail)=>{
      const abort=()=>finish(new DOMException('Cancelado','AbortError'));
      const finish=e=>{clearTimeout(timer);v.onloadeddata=v.onerror=null;signal?.removeEventListener('abort',abort);if(e)fail(e);else ok();};
      const timer=setTimeout(()=>finish(new Error('El dispositivo tardó demasiado en abrir el video.')),18000);
      v.onloadeddata=()=>finish();v.onerror=()=>finish(new Error('No se pudo leer el video. Prueba con un MP4 H.264.'));
      signal?.addEventListener('abort',abort,{once:true});v.src=url;
    });
    if(!v.videoWidth||!Number.isFinite(v.duration)||v.duration<=0)throw new Error('No se pudo leer la duración del video.');
    return {v,close};
  }catch(e){close();throw e;}
}
export function seek(v,at,signal){
  check(signal);
  const t=Math.max(0,Math.min(at,v.duration-.0005));
  if(Math.abs(t-v.currentTime)<.0002&&v.readyState>=2)return Promise.resolve({t,exact:false});
  return new Promise((ok,fail)=>{
    let cb,stamp,settled=false,ready=false,soft;
    const finish=e=>{
      if(settled)return;settled=true;clearTimeout(watch);clearTimeout(soft);
      if(cb!=null)v.cancelVideoFrameCallback?.(cb);
      v.removeEventListener('seeked',after);v.removeEventListener('error',error);signal?.removeEventListener('abort',abort);
      if(e)fail(e);else ok({t:stamp??t,exact:stamp!=null});
    };
    const error=()=>finish(new Error('Se interrumpió la lectura de un fotograma.')),abort=()=>finish(new DOMException('Cancelado','AbortError'));
    const after=()=>{ready=true;if(stamp!=null)finish();else soft=setTimeout(()=>finish(),v.requestVideoFrameCallback?35:0);};
    const stamped=(_,m)=>{if(m.mediaTime<=t+.003&&m.mediaTime>=t-.10){stamp=m.mediaTime;if(ready)finish();}
      else if(!settled)cb=v.requestVideoFrameCallback(stamped);};
    const watch=setTimeout(error,9000);v.addEventListener('seeked',after,{once:true});v.addEventListener('error',error,{once:true});
    signal?.addEventListener('abort',abort,{once:true});if(v.requestVideoFrameCallback)cb=v.requestVideoFrameCallback(stamped);
    try{v.currentTime=t;}catch(e){finish(e);}
  });
}
function presented(v,signal){
  check(signal);
  return new Promise((ok,fail)=>{
    let cb,done=false;
    const finish=(t,e)=>{if(done)return;done=true;clearTimeout(timer);if(cb!=null)v.cancelVideoFrameCallback(cb);
      signal?.removeEventListener('abort',abort);v.removeEventListener('ended',end);if(e)fail(e);else ok(t);};
    const abort=()=>finish(null,new DOMException('Cancelado','AbortError')),end=()=>finish(null);
    const timer=setTimeout(end,1300);signal?.addEventListener('abort',abort,{once:true});v.addEventListener('ended',end,{once:true});
    cb=v.requestVideoFrameCallback((_,m)=>finish(m.mediaTime));if(v.paused)v.play().catch(end);
  });
}
async function timeline(v,signal,step,process,full){
  let last=-1;
  if(v.requestVideoFrameCallback&&!document.hidden){
    v.playbackRate=.75;
    await process(0,true);last=0;
    while(!v.ended){
      const t=await presented(v,signal);if(t==null)break;
      if(t-last<step*.77)continue;
      if(t-last>.115)break;
      if(full())v.pause();
      await process(t,true);last=t;
    }
    v.pause();
  }
  for(let t=last<0?0:last+step;t<v.duration-.001;t+=step){
    const f=await seek(v,t+.002,signal);
    if(f.t>last+.002){await process(f.t,f.exact);last=f.t;}
  }
}
function thumb(src,point,hands){
  const scale=Math.min(1,400/Math.max(src.videoWidth,src.videoHeight));
  const {el,ctx}=canvas(Math.round(src.videoWidth*scale),Math.round(src.videoHeight*scale));
  ctx.drawImage(src,0,0,el.width,el.height);ctx.strokeStyle='#c3ff72';ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(point.x*el.width,point.y*el.height,7,0,2*Math.PI);ctx.stroke();
  ctx.fillStyle='#ff9868';
  for(const p of hands){ctx.beginPath();ctx.arc(p.x*el.width,p.y*el.height,2.4,0,2*Math.PI);ctx.fill();}
  return el.toDataURL('image/jpeg',.78);
}
async function attempt(file,report,signal,slot,useDecoder){
  report('Abriendo el video',.01);
  const {v,close}=await openVideo(file,signal,slot);
  try{
    report('Preparando los modelos de visión',.03);
    let vision,timer,stop;
    try{
      const deadline=new Promise((_,fail)=>{
        timer=setTimeout(()=>fail(new Error('Tiempo de carga agotado')),150000);
        stop=()=>fail(new DOMException('Cancelado','AbortError'));signal?.addEventListener('abort',stop,{once:true});
      });
      vision=await Promise.race([models(),deadline]);
    }catch(e){if(e.name==='AbortError')throw e;throw new Error(location.hostname==='appassets.androidplatform.net'?
      'No se pudo abrir el motor visual. Actualiza Android System WebView y vuelve a intentarlo.':
      'No se pudieron descargar los modelos. Abre EntreToques en Chrome con internet y vuelve a elegir tu video.');}
    finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);}
    check(signal);
    const duration=v.duration,aspect=v.videoWidth/v.videoHeight,step=1/30;
    const sc=Math.min(1,512/Math.max(v.videoWidth,v.videoHeight)),w=Math.max(2,Math.round(sc*v.videoWidth)),h=Math.max(2,Math.round(sc*v.videoHeight));
    const small=canvas(w,h,true),net=canvas(512,288,true),optics=new Optics(w,h),tracks=new Tracks(aspect),neuralTracks=new Tracks(aspect,true);
    const fit=Math.min(512/v.videoWidth,288/v.videoHeight),nw=Math.round(v.videoWidth*fit),nh=Math.round(v.videoHeight*fit);
    const geom={left:Math.floor((512-nw)/2),top:Math.floor((288-nh)/2),width:nw,height:nh};
    const ballPath=[],observations=[];
    let group=[],windowStart=0,frames=0,detected=0,exact=0;
    async function flush(final=true){
      if(!group.length)return;
      const detections=await vision.ball(group,geom);check(signal);
      group.forEach((frame,i)=>{
        if(detections[i])frame.votes.push(detections[i]);
        if(windowStart%9===0)frame.base=detections[i]?.q>=.43?detections[i]:null;
      });
      const ready=group.splice(0,final?group.length:3);windowStart+=ready.length;
      for(const frame of ready){
        let ball=null,top=-Infinity;
        for(const vote of frame.votes){
          const matches=frame.votes.filter(b=>Math.hypot((b.x-vote.x)*aspect,b.y-vote.y)<Math.max(.024,1.8*vote.r));
          const score=vote.q+.08*(matches.length-1);
          if((vote.q>=.43 || matches.length>=2) && score>top){ball={...vote};top=score;}
        }
        if(ball){detected++;ballPath.push({t:frame.time,x:ball.x,y:ball.y});const nearby=frame.balls.find(q=>Math.hypot((q.x-ball.x)*aspect,q.y-ball.y)<Math.max(.012,q.r*1.6));if(nearby)ball.r=nearby.r;}
        observations.push({t:frame.time,ball,base:frame.base??null,cut:frame.cut});
        neuralTracks.add(frame.time,ball?[ball]:[],frame.poles,frame.cut);
        tracks.add(frame.time,merge(ball?[ball,...frame.balls]:frame.balls,aspect),frame.poles,frame.cut);
      }
    }
    async function readFrame(time,pts,source=v){
      check(signal);
      small.ctx.drawImage(source,0,0,w,h);
      const raw=small.ctx.getImageData(0,0,w,h).data,{balls,cut}=optics.read(raw);
      net.ctx.drawImage(source,geom.left,geom.top,nw,nh);
      const rgb=net.ctx.getImageData(0,0,512,288).data,gray=new Float32Array(512*288);
      for(let i=0;i<gray.length;i++){const j=4*i;gray[i]=(.299*rgb[j]+.587*rgb[j+1]+.114*rgb[j+2])/255;}
      const frame={time,balls,cut,votes:[],poles:antennas(raw,w,h),gray};
      if(cut){await flush();windowStart=0;}
      group.push(frame);frames++;if(pts)exact++;
      if(group.length===9)await flush(false);
      if(frames%3===0)report('Siguiendo el balón',.05+.68*time/duration,time);
    }
    const decoded=useDecoder&&await decodeMP4(file,v,signal,step,readFrame);
    if(!decoded)await timeline(v,signal,step,readFrame,()=>group.length===8);
    await flush();report('Buscando los contactos',.74);
    const completed=[...neuralTracks.finish(),...tracks.finish()],{candidates,startsSeen}=propose(completed,aspect);
    const scale=Math.min(1,900/Math.max(v.videoWidth,v.videoHeight));
    const image=canvas(Math.round(scale*v.videoWidth),Math.round(scale*v.videoHeight)),crop=canvas(385,385);
    const seen=new Map();
    async function poseAt(p,setter){
      check(signal);
      const key=p.t.toFixed(5);
      if(!seen.has(key)){
        await seek(v,p.t+.003,signal);image.ctx.drawImage(v,0,0,image.el.width,image.el.height);seen.set(key,await vision.poses(image.el));
      }
      const full=seen.get(key);
      if(contact(full,p,aspect,setter))return full;
      const side=Math.min(v.videoWidth,v.videoHeight);
      const box=Math.min(side*.85,Math.max(side*.27,p.r*v.videoHeight*43));
      const x=Math.max(0,Math.min(v.videoWidth-box,p.x*v.videoWidth-box*.5)),y=Math.max(0,Math.min(v.videoHeight-box,p.y*v.videoHeight-box*.19));
      const ck=key+'@'+Math.round(x)+'/'+Math.round(y)+'/'+Math.round(box);
      if(!seen.has(ck)){
        await seek(v,p.t+.003,signal);crop.ctx.drawImage(v,x,y,box,box,0,0,385,385);
        const local=(await vision.poses(crop.el)).map(body=>body.map(k=>({...k,x:(x+k.x*box)/v.videoWidth,y:(y+k.y*box)/v.videoHeight})));
        seen.set(ck,local);
      }
      return [...full,...seen.get(ck)];
    }
    const sets=await confirm(candidates,aspect,poseAt,(i,n)=>report('Comprobando las manos y la antena',.74+.13*i/Math.max(n,1)));
    const independent=observations.map(f=>({t:f.t,ball:f.base,cut:f.cut}));
    const proposed=[...flights(independent,aspect),...flights(observations,aspect)].filter(p=>!sets.some(s=>Math.min(s.end,p.h.t)-Math.max(s.start,p.s.t)>.035));
    const probable=await verifyFlights(proposed,aspect,observations,poseAt,(i,n)=>report('Revisando posibles contactos',.87+.10*i/Math.max(n,1)));
    sets.push(...probable);sets.sort((a,b)=>a.start-b.start);sets.forEach((s,i)=>s.n=i+1);
    report('Preparando los fotogramas',.98);
    for(const s of sets){
      await seek(v,s.start+.003,signal);const startImage=thumb(v,s.points[0],s.firstHands);
      await seek(v,s.end+.003,signal);s.images=[startImage,thumb(v,s.points.at(-1),s.lastHands)];
    }
    const reason=sets.length?'':!completed.length?'No se mantuvo el seguimiento del balón.':!candidates.length?(
      startsSeen?'Se observó una posible salida, pero el final quedó fuera de la trayectoria.':'No se identificó la salida de un armado en la trayectoria.'):'Se siguió el movimiento, pero las imágenes no permitieron confirmar los contactos.';
    check(signal);return {sets,reason,duration,frames,detected,exact,step,ballPath};
  }finally{close();}
}

export async function analyze(file,report,signal,slot){
  try{return await attempt(file,report,signal,slot,true);}
  catch(e){if(e.name!=='SequentialDecodeError')throw e;return attempt(file,report,signal,slot,false);}
}
