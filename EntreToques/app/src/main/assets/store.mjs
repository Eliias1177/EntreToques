let connection;
function db(){
  if(!connection)connection=new Promise((ok,fail)=>{
    const req=indexedDB.open('entretoques',1);
    req.onupgradeneeded=()=>{const d=req.result;d.createObjectStore('accounts',{keyPath:'id'});d.createObjectStore('sessions',{keyPath:'id'}).createIndex('user','user');d.createObjectStore('videos');};
    req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error);
  }).catch(e=>{connection=null;throw e;});
  return connection;
}
async function read(store,op){
  const d=await db();return new Promise((ok,fail)=>{const req=op(d.transaction(store).objectStore(store));req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error);});
}
async function write(stores,op){
  const d=await db();return new Promise((ok,fail)=>{const tx=d.transaction(stores,'readwrite');tx.oncomplete=()=>ok();tx.onabort=tx.onerror=()=>fail(tx.error??Error('Almacenamiento no disponible'));op(tx);});
}
async function digest(key,salt){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(key),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:180000,hash:'SHA-256'},k,256);
  return Array.from(new Uint8Array(bits),v=>v.toString(16).padStart(2,'0')).join('');
}
export async function login(name,pass,create){
  const id=name.trim().normalize('NFKC').toLowerCase();if(!id)throw Error('Escribe un usuario.');
  const old=await read('accounts',s=>s.get(id));
  if(create){
    if(old)throw Error('Ese usuario ya existe en este dispositivo.');
    if(pass.length<6)throw Error('Usa al menos seis caracteres para la contraseña.');
    const salt=crypto.getRandomValues(new Uint8Array(16)),hash=await digest(pass,salt);
    await write(['accounts'],tx=>tx.objectStore('accounts').add({id,salt,hash}));
  }else if(!old||await digest(pass,old.salt)!==old.hash)throw Error('Revisa el usuario y la contraseña.');
  return id;
}
export const list=id=>read('sessions',s=>s.index('user').getAll(id));
export const getVideo=id=>read('videos',s=>s.get(id));
export const save=(record,file)=>write(['sessions','videos'],tx=>{tx.objectStore('sessions').put(record);tx.objectStore('videos').put(file,record.id);});
