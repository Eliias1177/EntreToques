// La diferencia temporal propone centros ópticos; el anillo comprueba el círculo en la imagen actual.
const ring=[[1,0],[.71,.71],[0,1],[-.71,.71],[-1,0],[-.71,-.71],[0,-1],[.71,-.71]];
function shift(now,prev,w,h) {
  const residual=(dx,dy)=>{
    let e=0,n=0;
    for(let y=8;y<h-8;y+=13)for(let x=8;x<w-8;x+=13) {
      e+=Math.min(65,Math.abs(now[(y*w+x)*4+1]-prev[((y-dy)*w+x-dx)*4+1]));n++;
    }
    return e/Math.max(1,n);
  };
  const base=residual(0,0);let best=base,dx=0,dy=0;
  if(base>3.5)for(const a of [-4,-2,0,2,4])for(const b of [-4,-2,0,2,4]){
    const e=residual(a,b);if(e<best){best=e;dx=a;dy=b;}
  }
  return {dx:best<.78*base?dx:0,dy:best<.78*base?dy:0,cut:best>34};
}
function shape(p,w,h,x,y,r) {
  if(x-1.6*r<0||y-1.6*r<0||x+1.6*r>=w||y+1.6*r>=h)return 0;
  let edges=0,total=0;
  for(const [u,v] of ring){
    const i=4*(Math.round(y+v*r*.52)*w+Math.round(x+u*r*.52));
    const j=4*(Math.round(y+v*r*1.48)*w+Math.round(x+u*r*1.48));
    const d=(Math.abs(p[i]-p[j])+Math.abs(p[i+1]-p[j+1])+Math.abs(p[i+2]-p[j+2]))/3;
    if(d>16)edges++;total+=Math.min(90,d);
  }
  return edges>=5?.47*edges/8+.53*total/720:0;
}
export function merge(observed,aspect) {
  const out=[];
  for(const p of [...observed].sort((a,b)=>Number(b.ai)-Number(a.ai)||b.q-a.q)){
    if(!out.some(o=>Math.hypot((o.x-p.x)*aspect,o.y-p.y)<Math.max(o.r,p.r)*1.5))out.push(p);
    if(out.length===20)break;
  }
  return out;
}
export class Optics {
  constructor(w,h){this.w=w;this.h=h;this.mask=new Uint8Array(w*h);this.queue=new Int32Array(w*h);}
  read(now){
    const {w,h,mask,queue}=this, prev=this.prev;this.prev=now;
    if(!prev)return {balls:[],cut:false};
    const {cut,dx,dy}=shift(now,prev,w,h);
    if(cut)return {balls:[],cut};
    mask.fill(0);
    for(let y=5;y<h-5;y++)for(let x=5;x<w-5;x++){
      const p=y*w+x,i=4*p,j=4*((y-dy)*w+x-dx);
      if(Math.abs(now[i]-prev[j])+Math.abs(now[i+1]-prev[j+1])+Math.abs(now[i+2]-prev[j+2])>75)mask[p]=1;
    }
    const balls=[],maxSide=Math.min(w,h)*.115;
    for(let k=0;k<mask.length;k++){
      if(!mask[k])continue;
      let a=w,b=0,c=h,d=0,head=0,tail=1;queue[0]=k;mask[k]=0;
      while(head<tail){
        const n=queue[head++],x=n%w,y=Math.floor(n/w);
        a=Math.min(x,a);b=Math.max(x,b);c=Math.min(y,c);d=Math.max(y,d);
        for(const delta of [-w,-1,1,w])if(mask[n+delta]){mask[n+delta]=0;queue[tail++]=n+delta;}
      }
      const bw=b+1-a,bh=d+1-c,short=Math.min(bw,bh),long=Math.max(bw,bh);
      if(tail<4||long>maxSide*2||short<2||long/short>5.5||tail/(bw*bh)<.14)continue;
      const mx=(a+b)/2,my=(c+d)/2;let best=null;
      for(const f of [.4,.66,1]){
        const r=Math.max(2,Math.min(short*f,maxSide/2));
        for(const [x,y] of [[mx,my],[a+.6*r,my],[b-.6*r,my],[mx,c+.6*r],[mx,d-.6*r]]){
          const q=shape(now,w,h,x,y,r);
          if(q>=.52&&(!best||q>best.q))best={x:x/w,y:y/h,r:r/h,q,ai:false};
        }
      }
      if(best)balls.push(best);
    }
    return {balls:merge(balls,w/h),cut:false};
  }
}

export function antennas(p,w,h) {
  const red=i=>p[i]>100&&p[i]>p[i+1]*1.36+14&&p[i]>p[i+2]*1.3+10;
  const white=i=>Math.min(p[i],p[i+1],p[i+2])>135&&Math.max(p[i],p[i+1],p[i+2])-Math.min(p[i],p[i+1],p[i+2])<72;
  const found=[];
  for(let x=2;x<w-2;x+=2){
    const bars=[];
    for(let y=0;y<h*.88;y++){
      if(!red(4*(y*w+x)))continue;
      const first=y;while(y+1<h&&red(4*((y+1)*w+x)))y++;
      if(y>first)bars.push([first,y]);
    }
    for(let i=2;i<bars.length;i++){
      const rows=bars.slice(i-2,i+1), lengths=rows.map(([a,b])=>b-a+1),med=lengths.reduce((a,b)=>a+b)/3;
      if(Math.max(...lengths)>Math.min(...lengths)*2||med>h*.063||rows[2][1]-rows[0][0]<.045*h)continue;
      const valid=rows.slice(0,2).every((row,k)=>{
        const a=row[1]+1,b=rows[k+1][0],n=b-a;if(n<.43*med||n>1.9*med)return false;
        let hits=0;for(let j=a;j<b;j++)if(white(4*(j*w+x)))hits++;return hits>=.67*n;
      });
      const m=Math.max(2,Math.round(med*.7));
      if(!valid||x-m<0||x+m>=w||[-m,m].some(o=>rows.filter(([a,b])=>red(4*(Math.round((a+b)/2)*w+x+o))).length>=2))continue;
      const top=rows[0][0]/h,bottom=rows[2][1]/h;
      const prior=found.find(f=>Math.abs(f.x-x/w)<.009&&top<=f.bottom&&bottom>=f.top);
      if(prior){prior.top=Math.min(prior.top,top);prior.bottom=Math.max(prior.bottom,bottom);}
      else found.push({x:x/w,top,bottom});
    }
  }
  return found;
}
