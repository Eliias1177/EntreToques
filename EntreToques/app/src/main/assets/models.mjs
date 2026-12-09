const resource = name => new URL('./vendor/' + name, import.meta.url).href;
const scripts = new Map();
let setup;
export function loadScript(url) {
  if (!scripts.has(url)) scripts.set(url, new Promise((ok, fail) => {
    const tag = document.createElement('script');
    tag.src = url;
    tag.crossOrigin = 'anonymous';
    tag.onload = ok;
    tag.onerror = () => { scripts.delete(url); tag.remove(); fail(new Error('No se pudo cargar el motor visual.')); };
    document.head.append(tag);
  }));
  return scripts.get(url);
}
async function init() {
  const res = await fetch(new URL('./vision-assets.json', import.meta.url));
  if (!res.ok) throw new Error('No se encontró el catálogo de modelos.');
  const assets = await res.json();
  for (const name of Object.keys(assets.scripts)) await loadScript(resource(name));
  const { tf, ort, posenet } = window;
  tf.wasm.setWasmPaths(Object.fromEntries(Object.keys(assets.wasm).map(k => [k,resource(k)])));
  try { if (!(await tf.setBackend('wasm'))) throw Error(); } catch { await tf.setBackend('cpu'); }
  await tf.ready();
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = new URL('./vendor/', import.meta.url).href;
  const session = await ort.InferenceSession.create(resource('vball.onnx'),{executionProviders:['wasm']});
  let pose;
  try {
    pose = await posenet.load({architecture:'MobileNetV1',outputStride:16,inputResolution:385,multiplier:.75,quantBytes:2,
      modelUrl:resource('pose/model.json')});
  } catch(e) { await session.release(); throw e; }
  return {
    async ball(frames,geometry) {
      const pixels = 512*288, data = new Float32Array(9*pixels);
      for(let i=0;i<9;i++) data.set(frames[Math.min(i,frames.length-1)].gray,i*pixels);
      const input = new ort.Tensor('float32',data,[1,9,288,512]);
      let outputs;
      try {
        outputs = await session.run({[session.inputNames[0]]:input});
        const heat = outputs[session.outputNames[0]].data;
        return frames.map((_,n)=>{
          const offset=n*pixels;
          let peak=offset;
          for (let i=offset+1;i<offset+pixels;i++) if (heat[i]>heat[peak]) peak=i;
          const score=heat[peak];
          if (score<.33) return null;
          const x0=(peak-offset)%512, y0=Math.floor((peak-offset)/512);
          let sum=0,sx=0,sy=0,count=0;
          for(let y=Math.max(0,y0-6);y<=Math.min(287,y0+6);y++)
            for(let x=Math.max(0,x0-6);x<=Math.min(511,x0+6);x++) {
              const v=heat[offset+y*512+x];
              if(v<score*.52) continue;
              sum+=v;sx+=(x+.5)*v;sy+=(y+.5)*v;count++;
            }
          const x=(sx/sum-geometry.left)/geometry.width, y=(sy/sum-geometry.top)/geometry.height;
          if(x<0 || x>1 || y<0 || y>1)return null;
          return {x,y,r:Math.max(.004,Math.min(.04,Math.sqrt(count/Math.PI)/geometry.height)),q:score,ai:true};
        });
      } finally {input.dispose();if(outputs) Object.values(outputs).forEach(t=>t.dispose());}
    },
    async poses(canvas) {
      const people = await pose.estimateMultiplePoses(canvas,{flipHorizontal:false,maxDetections:8,scoreThreshold:.16,nmsRadius:18});
      return people.filter(p=>p.score>=.15).map(p=>p.keypoints.map(k=>({x:k.position.x/canvas.width,y:k.position.y/canvas.height,visibility:k.score})));
    }
  };
}
export function models() {
  if(!setup) setup=init().catch(e=>{setup=null;throw e;});
  return setup;
}
