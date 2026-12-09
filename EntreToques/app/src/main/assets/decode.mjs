// En videos MP4 cortos, WebCodecs conserva la marca de presentación de cada cuadro.
import {loadScript} from './models.mjs';
const cancelled=()=>new DOMException('Análisis cancelado','AbortError');
async function readTrack(file,video) {
  if(!globalThis.VideoDecoder||!globalThis.EncodedVideoChunk||file.size>64*1024*1024)return null;
  const head=new Uint8Array(await file.slice(0,16).arrayBuffer());
  if(String.fromCharCode(...head.slice(4,8))!=='ftyp')return null;
  await loadScript(new URL('./vendor/mp4box.all.min.js',import.meta.url).href);
  const parser=window.MP4Box.createFile(),samples=[];
  let meta,config,mediaStart=null,initialDelay=0,failed=false;
  parser.onError=()=>{failed=true;};
  parser.onSamples=(_id,_tag,chunk)=>{for(const sample of chunk)samples.push(sample);};
  parser.onReady=info=>{
    meta=info.videoTracks?.[0];
    if(!meta||!['avc1','avc3','hvc1','hev1','av01','vp09'].includes(meta.codec.slice(0,4)))return;
    const track=parser.getTrackById(meta.id),matrix=track.tkhd.matrix;
    if(matrix&&(matrix[0]<=0||matrix[4]<=0||matrix[1]!==0||matrix[3]!==0))return;
    const edits=track.edts?.elst?.entries??[];
    if(edits.length){
      const playable=edits.filter(e=>e.media_time>=0);
      if(playable.length!==1||edits.at(-1)!==playable[0]||edits.some(e=>e.media_rate_integer!==1||e.media_rate_fraction!==0))return;
      for(const e of edits.slice(0,-1))initialDelay+=e.segment_duration/info.timescale;
      mediaStart=playable[0].media_time;
    }
    const entry=track.mdia.minf.stbl.stsd.entries[0];
    const box=entry.avcC??entry.hvcC??entry.av1C??entry.vpcC;
    if(!box)return;
    const data=new window.DataStream(undefined,0,window.DataStream.BIG_ENDIAN);
    box.write(data);
    config={codec:meta.codec,codedWidth:meta.video.width,codedHeight:meta.video.height,description:new Uint8Array(data.buffer,8),optimizeForLatency:true};
    parser.setExtractionOptions(meta.id,null,{nbSamples:200});parser.start();
  };
  const bytes=await file.arrayBuffer();bytes.fileStart=0;parser.appendBuffer(bytes);parser.flush();
  if(failed||!config||!samples.length||samples.length!==meta.nb_samples)return null;
  const support=await VideoDecoder.isConfigSupported(config);if(!support.supported)return null;
  let first=Infinity,end=0;
  for(const s of samples){first=Math.min(first,s.cts);end=Math.max(end,s.cts+s.duration);}
  const origin=(mediaStart??first)-initialDelay*meta.timescale;
  if(Math.abs((end-origin)/meta.timescale-video.duration)>.15)return null;
  return {config,samples,first:origin};
}
export async function decodeMP4(file,video,signal,step,process){
  let track;
  try{track=await readTrack(file,video);}catch{return false;}
  if(!track)return false;
  if(signal?.aborted)throw cancelled();
  const {config,samples,first}=track;
  let decoder,queued=0,released=0,last=-Infinity,failure,notify,tail=Promise.resolve();
  const wake=()=>{if(notify){notify();notify=null;}};
  function pause(){
    return new Promise(resolve=>{
      const timer=setTimeout(()=>{failure??=new Error('El decodificador no entregó el siguiente cuadro.');wake();},12000);
      notify=()=>{clearTimeout(timer);resolve();};
    });
  }
  function health(){if(signal?.aborted)throw cancelled();if(failure)throw failure;}
  const abort=()=>{failure=cancelled();wake();};signal?.addEventListener('abort',abort,{once:true});
  try{
    decoder=new VideoDecoder({
      output(frame){
        tail=tail.then(async()=>{
          health();const t=frame.timestamp/1e6;
          if(t<-.002||t-last<step*.76||t>=video.duration+.005)return;
          await process(Math.max(0,t),true,frame);last=t;
        }).catch(e=>{failure??=e;}).finally(()=>{frame.close();released++;wake();});
      },
      error:e=>{failure=e;wake();}
    });
    decoder.configure(config);
    for(const s of samples){
      health();
      while(queued-released>=24){await pause();health();}
      decoder.decode(new EncodedVideoChunk({type:s.is_sync?'key':'delta',timestamp:Math.round((s.cts-first)*1e6/s.timescale),duration:Math.round(s.duration*1e6/s.timescale),data:s.data}));
      queued++;
    }
    await decoder.flush();await tail;health();
    if(last<0)throw new Error('No se decodificaron imágenes.');
    return true;
  }catch(e){
    if(signal?.aborted||e.name==='AbortError')throw cancelled();
    const error=new Error('Reintentando con el reproductor de video.');error.name='SequentialDecodeError';throw error;
  }finally{
    signal?.removeEventListener('abort',abort);if(decoder&&decoder.state!=='closed')decoder.close();await tail;
  }
}
