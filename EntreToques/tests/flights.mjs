import assert from 'node:assert/strict';
import {flights,verifyFlights,separateContacts} from '../app/src/main/assets/flights.mjs';

const frames=[];
for(let n=0;n<=96;n++){
  const t=n/30;
  let x,y;
  if(t<.60){x=.29;y=.55+.72*(t-.60);}
  else if(t<2.08){const dt=t-.60;x=.29+.20*dt;y=.55-1.95*dt+1.18*dt*dt;}
  else {const dt=t-2.08;x=.586+.85*dt;y=.55-1.95*1.48+1.18*1.48**2+.28*dt;}
  frames.push({t,ball:x>=0&&x<1&&y>=0&&y<1?{x,y,r:.012,q:.76,ai:true}:null,cut:false});
}
const proposals=flights(frames,16/9);
const hit=proposals.find(f=>Math.abs(f.s.t-.60)<.075&&Math.abs(f.h.t-2.08)<.075);
assert.ok(hit&&hit.missingTop,'Se reconoce una salida y una entrada por el borde superior');
assert.ok(hit.points.some((p,i)=>i&&p.t-hit.points[i-1].t>.22),'El tramo invisible queda sin puntos');
assert.equal((await verifyFlights(proposals,16/9,frames,async()=>[])).length,0,'Un arco sin jugadores no produce un armado');
const pose=p=>{
 const body=Array.from({length:17},()=>({x:0,y:0,visibility:0}));
 for(const [i,dx,dy] of [[0,0,.07],[5,-.025,.11],[6,.025,.11],[11,-.023,.23],[12,.023,.23],[9,-.008,.005],[10,.008,.008]])body[i]={x:p.x+dx,y:p.y+dy,visibility:.95};
 return [body];
};
const plays=await verifyFlights([hit],16/9,frames,async p=>pose(p));
assert.equal(plays.length,1);assert.equal(plays[0].estimated,true);assert.equal(plays[0].missingTop,true);
const lost=frames.findIndex((f,i)=>i>0&&!frames[i-1].ball&&!f.ball&&frames.slice(i+1,i+4).some(next=>next.ball));
const distractor=frames.map((f,i)=>i===lost?{...f,ball:{x:.40,y:.94,r:.009,q:.52,ai:true}}:f);
assert.ok(flights(distractor,16/9).some(f=>f.missingTop),'Una sola detección aislada abajo no une dos trayectorias');
const cut=frames.map((f,i)=>({...f,cut:i===37}));
assert.ok(!flights(cut,16/9).some(f=>f.s.t<1.1&&f.h.t>1.4),'No se enlazan jugadas a través de un corte de cámara');
console.log('Pérdida por el borde superior, cronometraje, manos ausentes y corte de cámara correctos.');

const second=frames.map(f=>({...f,t:f.t+2.65})).filter(f=>f.t>=2.65);
const successive=flights([...frames.filter(f=>f.t<2.65),...second],16/9);
assert.ok(successive.every(play=>!(play.s.t<2.6&&play.h.t>3.3)),'Un segundo toque interrumpe el primer vuelo');

const interval=(start,end,firstHands=[],lastHands=[])=>({start,end,firstHands,lastHands,points:[{x:.4,y:.4},{x:.4,y:.4}]});
assert.equal(separateContacts([interval(1,2),interval(2.02,3)],1.78).length,0);
assert.equal(separateContacts([interval(.4,1.5),interval(2.4,3.5)],1.78).length,2);
