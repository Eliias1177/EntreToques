// ffmpeg decodifica los píxeles de MP4. Los contactos se contrastan con poses anotadas.
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {Optics,antennas} from '../app/src/main/assets/optics.mjs';
import {Tracks,propose,confirm} from '../app/src/main/assets/events.mjs';
const dir=process.argv[2]??fileURLToPath(new URL('./fixtures/',import.meta.url));
const expected={uno:1,dos:2,arcos:0,cortado:0,perdida:0,vacio:0,antena:1,fps24:1,fps60:1};
for(const [name,n] of Object.entries(expected)){
 const {w,h,fps,frames}=JSON.parse(await readFile(dir+'/'+name+'.json'));
 const scanner=new Optics(w,h),tracks=new Tracks(w/h);
 const ff=spawn('ffmpeg',['-loglevel','error','-i',dir+'/'+name+'.mp4','-f','rawvideo','-pix_fmt','rgba','-']);
 const exited=new Promise((ok,fail)=>{ff.on('error',fail);ff.on('close',ok);});
 const size=w*h*4;let buffer=Buffer.alloc(0),i=0;
 for await(const data of ff.stdout){
  buffer=Buffer.concat([buffer,data]);while(buffer.length>=size){
   const p=buffer.subarray(0,size);buffer=buffer.subarray(size);
   if(fps<=30||i%2===0){const {balls,cut}=scanner.read(p);tracks.add(i/fps,balls,balls.length?antennas(p,w,h):[],cut);}
   i++;
  }
 }
 assert.equal(await exited,0);assert.equal(i,frames.length);
 const {candidates}=propose(tracks.finish(),w/h),plays=await confirm(candidates,w/h,async p=>frames[Math.round(p.t*fps)].poses);
 console.log(name,plays.map(s=>[s.start,s.end,s.type]));
 assert.equal(plays.length,n,name);
 for(const [j,s] of plays.entries()){
   assert.ok(Math.abs(s.start-(j*2+.5))<=.085);
   assert.ok(Math.abs(s.end-(name==='antena'?.5+(188/w-.31)/.35:j*2+1.30))<=.09);
   assert.equal(s.type,name==='antena'?'antena':'remate');
 }
}
