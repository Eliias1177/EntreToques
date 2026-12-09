import { analyze } from './analyze.mjs';
import { login, list, save, getVideo } from './store.mjs';
import { VideoSurface } from './video-surface.mjs';

let notify, currentUser, currentJob, records = new Map(), navigation = 0;
const send = (event, data = {}) => notify?.(event, JSON.stringify(data));
const surface = new VideoSurface(send);
const scan = document.createElement('div');
scan.className = 'scan-surface';
Object.assign(scan.style, {width:'100%', height:'100%'});
const picker = document.createElement('input');
picker.type = 'file';
picker.accept = 'video/*';
picker.hidden = true;
document.body.append(picker);
picker.addEventListener('change', () => {
  const file = picker.files[0];
  picker.value = '';
  if (file) run(file);
});
for (const name of ['dragover', 'drop']) {
  document.addEventListener(name, event => {
    if (!currentUser || currentJob || surface.record) return;
    event.preventDefault();
    if (name === 'drop' && event.dataTransfer.files[0]) run(event.dataTransfer.files[0]);
  });
}
async function history(message = '') {
  const request = ++navigation;
  surface.release();
  send('home', { user: currentUser, loading: true, message });
  try {
    const saved = (await list(currentUser)).sort((a,b) => b.date - a.date);
    if (request !== navigation) return;
    records = new Map(saved.map(item => [item.id, item]));
    send('home', { user: currentUser, message, rows: saved.map(({id,name,date,sets}) => ({id,name,date,count:sets.length})) });
  } catch {
    if (request === navigation) send('home', { user: currentUser, message: 'No se pudo leer el historial en este dispositivo.' });
  }
}
function show(record, file, message = '') {
  ++navigation;
  surface.open(record, file);
  const sets = record.sets.map(({n,start,end,duration,type,estimated,bodyOnly,missingTop,images,points}) => ({
    n,start,end,duration,type,estimated,bodyOnly,missingTop,images,
    centers: [points?.[0], points?.at(-1)].map(point => point ? [point.x,point.y] : [.5,.5])
  }));
  send('result', { name:record.name, duration:record.duration, step:record.step, frames:record.frames,
    detected:record.detected, sets, reason:record.reason, message });
}
async function run(file) {
  if (!currentUser || currentJob) return;
  ++navigation;
  const job = new AbortController();
  currentJob = job;
  send('busy', { name:file.name, title:'Abriendo el video', progress:0 });
  try {
    const data = await analyze(file, (title,progress,time) => send('progress', {title,progress,time}), job.signal, scan);
    const record = { ...data,id:crypto.randomUUID(),user:currentUser,date:Date.now(),name:file.name };
    let message = '';
    try { await save(record,file); }
    catch { message = 'Puedes revisar este resultado aquí. No se pudo guardar el video en el historial.'; }
    show(record,file,message);
  } catch (error) {
    await history(error.name === 'AbortError' ? '' : error.message || 'No se pudo analizar el video.');
  } finally { currentJob = null; }
}
function command(action, argument) {
  const value = argument ? JSON.parse(argument) : {};
  switch (action) {
    case 'login':
      login(value.name,value.password,value.create).then(user => {
        currentUser=user;
        return history();
      }).catch(error => send('loginError', { message:error.message || 'No se pudo abrir la cuenta local.' }));
      break;
    case 'logout':
      if (currentJob) break;
      ++navigation; currentUser=null; records.clear(); surface.release(); send('auth');
      break;
    case 'home':
      if (!currentJob && currentUser) history();
      break;
    case 'pick':
      if (currentUser && !currentJob) picker.click();
      break;
    case 'open': {
      const record = records.get(value.id), request = ++navigation;
      if (!record || !currentUser || currentJob) break;
      getVideo(value.id).then(file => {
        if (request !== navigation) return;
        if (!file) throw Error();
        show(record,file);
      }).catch(() => { if (request === navigation) send('notice', {message:'No se pudo abrir el video guardado.'}); });
      break;
    }
    case 'cancel': currentJob?.abort(); break;
    case 'play': surface.toggle(); break;
    case 'seek': surface.seek(value.time, value.pause !== false); break;
    case 'step': surface.step(value.delta); break;
    case 'crop': surface.toggleCrop(); break;
  }
}
window.etApp = {
  listen(callback, back) { notify = callback; window.etHandleBack = back; },
  command,
  media() { return surface.element; },
  scan() { return scan; }
};
