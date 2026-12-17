/* ==================================================================
   GodlyOS — lumin-extras.js
   Persistent files + uploads · Files 2 · Viewer · Achievements ·
   Guided tour · Terminal extras · Desktop · Wallpaper picker
   Loads after luminos.js + lumin-design.js (before DOMContentLoaded).
   ================================================================== */
const HOME="/home/god";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const escA=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
function cfgObj(k){ if(!CFG[k]||typeof CFG[k]!=="object"||Array.isArray(CFG[k]))CFG[k]={}; return CFG[k]; }
function humanSize(n){ if(n==null||isNaN(n))return "—"; if(n<1024)return n+" B"; if(n<1048576)return (n/1024).toFixed(1)+" KB"; if(n<1073741824)return (n/1048576).toFixed(1)+" MB"; return (n/1073741824).toFixed(2)+" GB"; }

/* ==================================================================
   FSX — the virtual filesystem, now persistent, with real uploads
   device  → tree in localStorage, file bytes in IndexedDB
   account → tree AES-GCM encrypted in the account vault, bytes encrypted in IndexedDB
   guest   → memory only (gone when the tab closes)
   ================================================================== */
const EXT_KIND={png:"image",jpg:"image",jpeg:"image",gif:"image",webp:"image",avif:"image",bmp:"image",svg:"image",ico:"image",
  mp3:"audio",wav:"audio",ogg:"audio",oga:"audio",flac:"audio",m4a:"audio",aac:"audio",opus:"audio",weba:"audio",
  mp4:"video",webm:"video",mov:"video",m4v:"video",ogv:"video",mkv:"video",
  pdf:"pdf",
  txt:"text",md:"text",json:"text",js:"text",mjs:"text",ts:"text",css:"text",html:"text",htm:"text",xml:"text",csv:"text",py:"text",sh:"text",log:"text",ini:"text",cfg:"text",conf:"text",yml:"text",yaml:"text",c:"text",cpp:"text",h:"text",java:"text",rs:"text",go:"text",rb:"text",php:"text",lua:"text",toml:"text",rc:"text",
  iso:"disc",img:"disc",dmg:"disc",zip:"archive",gz:"archive",tar:"archive","7z":"archive",rar:"archive",xz:"archive"};
const MIME={png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",gif:"image/gif",webp:"image/webp",svg:"image/svg+xml",avif:"image/avif",bmp:"image/bmp",ico:"image/x-icon",
  mp3:"audio/mpeg",wav:"audio/wav",ogg:"audio/ogg",oga:"audio/ogg",flac:"audio/flac",m4a:"audio/mp4",aac:"audio/aac",opus:"audio/opus",weba:"audio/webm",
  mp4:"video/mp4",webm:"video/webm",mov:"video/quicktime",m4v:"video/mp4",ogv:"video/ogg",mkv:"video/x-matroska",pdf:"application/pdf",
  txt:"text/plain",md:"text/markdown",json:"application/json",js:"text/javascript",css:"text/css",html:"text/html",csv:"text/csv",xml:"text/xml"};

const FSX=(()=>{
  // the sample pictures become real, generated 4K-designer images
  const PICS=[["Noble Silk.jpg","ubuntu|0"],["Dragonflow.jpg","kali|0"],["Topographic.jpg","arch|0"],["Prism Folds.jpg","nobara|1"],["Silent Night.jpg","christmas|0"]];
  FS[HOME+"/Pictures"].children=PICS.map(p=>p[0]);
  PICS.forEach(([n,g])=>FS[HOME+"/Pictures/"+n]={type:"file",gen:g,mime:"image/jpeg",size:null});
  FS[HOME+"/Music"].children=[];
  FS[HOME+"/Downloads/godlyos.iso"]={type:"file",mime:"application/x-iso9660-image",size:734003200,sample:true};
  FS[HOME].children=FS[HOME].children.filter(c=>c!=="Videos").concat("Videos"); FS[HOME+"/Videos"]={type:"dir",children:[]};
  for(const k in FS){ const n=FS[k]; if(n.type==="file"&&n.content!=null){ n.size=n.content.length; n.mime=n.mime||MIME[extOf(k)]||"text/plain"; } }
  const SEED=JSON.stringify(FS);

  const mem=new Map(), urls=new Map();
  let dbp=null, nsKey="dev", saveT=0, structT=0, mounted=false, warned=false;
  function idb(){ return dbp||(dbp=new Promise((res,rej)=>{ const r=indexedDB.open("lumin-files",1);
    r.onupgradeneeded=()=>r.result.createObjectStore("blobs"); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); })); }
  async function tx(mode,fn){ const db=await idb(); return new Promise((res,rej)=>{ const t=db.transaction("blobs",mode), st=t.objectStore("blobs"); let out; const q=fn(st); if(q)q.onsuccess=()=>{out=q.result;}; t.oncomplete=()=>res(out); t.onerror=t.onabort=()=>rej(t.error); }); }
  const put=(k,v)=>tx("readwrite",s=>s.put(v,k)), get=k=>tx("readonly",s=>s.get(k)), del=k=>tx("readwrite",s=>s.delete(k));
  const newId=()=>hexOf(randBytes(12));

  function extOf(n){ n=String(n); const b=n.slice(n.lastIndexOf("/")+1), i=b.lastIndexOf("."); return i>0?b.slice(i+1).toLowerCase():(b.startsWith(".")?"rc":""); }
  function mimeOf(n){ return MIME[extOf(n)]||""; }
  function kindOf(name,node){ if(node&&node.type==="dir")return "dir"; const m=(node&&node.mime)||"";
    if(m.startsWith("image/"))return "image"; if(m.startsWith("audio/"))return "audio"; if(m.startsWith("video/"))return "video"; if(m==="application/pdf")return "pdf";
    const e=extOf(name); if(EXT_KIND[e])return EXT_KIND[e]; if(m==="application/octet-stream")return "other";
    if(m.startsWith("text/")||m==="application/json"||e==="")return "text"; return "other"; }

  const parent=p=>p.slice(0,p.lastIndexOf("/"))||"/";
  const base=p=>p.slice(p.lastIndexOf("/")+1);
  const join=(d,n)=>(d==="/"?"":d)+"/"+n;
  const validName=n=>!!n&&!/[\/\\]/.test(n)&&n!=="."&&n!==".."&&n.length<=120;
  function link(dir,name){ const d=FS[dir]; if(d&&d.type==="dir"&&!d.children.includes(name))d.children.push(name); }
  function unlink(path){ const d=FS[parent(path)]; if(d&&d.children)d.children=d.children.filter(c=>c!==base(path)); }
  function ensureDir(p){ if(FS[p]&&FS[p].type==="dir")return; if(p!=="/")ensureDir(parent(p)); FS[p]={type:"dir",children:[]}; if(p!=="/")link(parent(p),base(p)); }
  function unique(dir,name){ if(!FS[join(dir,name)])return name; const dot=name.lastIndexOf("."), stem=dot>0?name.slice(0,dot):name, ext=dot>0?name.slice(dot):""; let i=2; while(FS[join(dir,`${stem} (${i})${ext}`)])i++; return `${stem} (${i})${ext}`; }

  async function storeBlob(blob){ const id=newId();
    if(SESSION.kind==="guest"){ mem.set(id,blob); return id; }
    try{
      if(SESSION.kind==="account"&&SESSION.cryptoKey){ const iv=randBytes(12); const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},SESSION.cryptoKey,await blob.arrayBuffer()); await put(nsKey+":"+id,{iv,ct,type:blob.type}); }
      else await put(nsKey+":"+id,blob);
    }catch(e){ mem.set(id,blob); if(!warned){warned=true;toast("⚠ Browser storage unavailable — uploads last for this session only");} }
    return id; }
  async function loadBlob(id){ if(mem.has(id))return mem.get(id); let v=null; try{ v=await get(nsKey+":"+id); }catch(e){} if(!v)return null;
    if(v instanceof Blob)return v;
    if(v.ct&&SESSION.cryptoKey){ try{ return new Blob([await crypto.subtle.decrypt({name:"AES-GCM",iv:v.iv},SESSION.cryptoKey,v.ct)],{type:v.type}); }catch(e){ return null; } }
    return null; }

  async function save(){ if(!mounted)return;
    try{ if(SESSION.kind==="device")localStorage.setItem("lumin-fs",JSON.stringify(FS));
      else if(SESSION.kind==="account"&&SESSION.cryptoKey){ const enc=await encBlob(FS,SESSION.cryptoKey); const accs=loadAccounts(); if(accs[SESSION.user]){ accs[SESSION.user].fs=enc; saveAccounts(accs); } } }
    catch(e){ toast("⚠ Storage is full — some file changes weren't saved"); } }
  function dirty(struct=true){ clearTimeout(saveT); saveT=setTimeout(save,450);
    if(struct){ clearTimeout(structT); structT=setTimeout(()=>document.dispatchEvent(new CustomEvent("lumin-fs")),20); } }

  function migrateHome(data){ const OLD="/home/lumin", out={};
    for(const k of Object.keys(data)){ const nk=k===OLD||k.startsWith(OLD+"/")?HOME+k.slice(OLD.length):k; out[nk]=data[k]; }
    if(out["/home"]&&Array.isArray(out["/home"].children))out["/home"].children=out["/home"].children.map(c=>c==="lumin"?"god":c);
    const w=cfgObj("wall"); for(const t in w){ if(typeof w[t]==="string"&&w[t].startsWith("file:"+OLD))w[t]="file:"+HOME+w[t].slice(5+OLD.length); }
    dirtyLater=true; return out; }
  let dirtyLater=false;
  async function mount(){ mounted=false; let data=null;
    if(SESSION.kind==="device"){ nsKey="dev"; try{ data=JSON.parse(localStorage.getItem("lumin-fs")||"null"); }catch(e){} }
    else if(SESSION.kind==="account"){ const h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("lumin-ns:"+SESSION.user)); nsKey="a"+hexOf(h).slice(0,20);
      const a=loadAccounts()[SESSION.user]; if(a&&a.fs){ try{ data=await decBlob(a.fs,SESSION.cryptoKey); }catch(e){} } }
    else nsKey="guest";
    urls.forEach(u=>{ if(u.startsWith("blob:"))URL.revokeObjectURL(u); }); urls.clear();
    if(data&&data["/home/lumin"]&&!data[HOME])data=migrateHome(data); // renamed LuminOS → GodlyOS: /home/lumin → /home/god
    const src=(data&&data["/"]&&data[HOME])?data:JSON.parse(SEED);
    for(const k of Object.keys(FS))delete FS[k]; Object.assign(FS,src);
    ["Desktop","Documents","Downloads","Pictures","Music","Videos"].forEach(d=>ensureDir(HOME+"/"+d));
    mounted=true; document.dispatchEvent(new CustomEvent("lumin-fs")); if(dirtyLater){ dirtyLater=false; dirty(true); persistPrefs(); }
    const s=WP.sel(CFG.theme); if(typeof s==="string")WP.render(CFG.theme,true); }

  async function upload(files,dir){ dir=dir||HOME+"/Downloads"; ensureDir(dir); const out=[];
    for(const f of files){ const name=unique(dir,(f.name||"file").replace(/[\/\\]/g,"_")), path=join(dir,name), mime=f.type||mimeOf(name)||"application/octet-stream";
      const isText=f.type.startsWith("text/")||f.type==="application/json"||EXT_KIND[extOf(name)]==="text";
      const node={type:"file",mime,size:f.size,mtime:Date.now()};
      if(isText&&f.size<=256*1024)node.content=await f.text(); else node.blob=await storeBlob(f);
      FS[path]=node; link(dir,name); out.push(path); }
    dirty(); if(out.length&&window.Ach)Ach.unlock("upload"); return out; }
  function mkdir(dir,name){ name=unique(dir,name); ensureDir(join(dir,name)); dirty(); return join(dir,name); }
  function writeText(path,text,append){ const ex=FS[path]; if(ex&&ex.type==="dir")throw new Error(base(path)+": Is a directory");
    if(!FS[parent(path)]||FS[parent(path)].type!=="dir")throw new Error(parent(path)+": No such directory");
    const content=append&&ex&&ex.content!=null?ex.content+text:text;
    FS[path]={type:"file",content,mime:mimeOf(path)||"text/plain",size:content.length,mtime:Date.now()}; link(parent(path),base(path)); dirty(); return path; }
  function collect(path,acc=[]){ acc.push(path); const n=FS[path]; if(n&&n.type==="dir")n.children.forEach(c=>collect(join(path,c),acc)); return acc; }
  function wallRefs(fn){ const w=CFG.wall; if(!w)return; let hit=false; for(const k in w){ const v=w[k]; if(typeof v==="string"&&v.startsWith("file:")){ const nv=fn(v.slice(5)); if(nv!==undefined){ hit=true; if(nv===null)delete w[k]; else w[k]="file:"+nv; } } }
    if(hit){ persistPrefs(); WP.render(CFG.theme,true); } }
  async function remove(path){ if(path==="/"||path==="/home"||path===HOME)throw new Error("refusing to remove "+path);
    for(const p of collect(path)){ const n=FS[p]; if(n&&n.blob){ mem.delete(n.blob); const u=urls.get(n.blob); if(u){URL.revokeObjectURL(u);urls.delete(n.blob);} del(nsKey+":"+n.blob).catch(()=>{}); } delete FS[p]; }
    unlink(path); wallRefs(p=>(p===path||p.startsWith(path+"/"))?null:undefined); dirty(); }
  function move(from,toDir,newName){ const name=newName||base(from); if(!validName(name))throw new Error("That name isn't allowed");
    if(!FS[toDir]||FS[toDir].type!=="dir")throw new Error("No such folder");
    const to=join(toDir,name); if(to===from)return to; if(FS[to])throw new Error(`“${name}” already exists there`); if((to+"/").startsWith(from+"/"))throw new Error("Can't move a folder into itself");
    for(const p of collect(from)){ FS[to+p.slice(from.length)]=FS[p]; delete FS[p]; }
    unlink(from); link(toDir,name); wallRefs(p=>(p===from||p.startsWith(from+"/"))?to+p.slice(from.length):undefined); dirty(); return to; }
  async function copy(from,toPath){ const n=FS[from]; if(!n||n.type!=="file")throw new Error("can only copy files"); const c=JSON.parse(JSON.stringify(n));
    if(n.blob){ const b=await loadBlob(n.blob); if(!b)throw new Error("couldn't read the file"); c.blob=await storeBlob(b); }
    c.mtime=Date.now(); FS[toPath]=c; link(parent(toPath),base(toPath)); dirty(); return toPath; }
  // write a Blob as a file (text stays editable, everything else goes to encrypted/IDB storage)
  async function putFile(dir,name,blob,mtime,overwrite){ ensureDir(dir); name=String(name).replace(/[\/\\]/g,"_"); if(!overwrite)name=unique(dir,name);
    const path=join(dir,name), mime=blob.type||mimeOf(name)||"application/octet-stream", old=FS[path];
    if(old&&old.type==="dir")throw new Error(name+": a folder with that name exists");
    const isText=(mime.startsWith("text/")||mime==="application/json"||EXT_KIND[extOf(name)]==="text")&&blob.size<=256*1024;
    const node={type:"file",mime,size:blob.size,mtime:mtime||Date.now()};
    if(isText){ const buf=new Uint8Array(await blob.arrayBuffer()); let txt=null; try{ txt=new TextDecoder("utf-8",{fatal:true}).decode(buf); }catch(e){} if(txt!=null)node.content=txt; else node.blob=await storeBlob(blob); }
    else node.blob=await storeBlob(blob);
    if(old&&old.blob){ mem.delete(old.blob); del(nsKey+":"+old.blob).catch(()=>{}); }
    FS[path]=node; link(dir,name); dirty(); return path; }
  // copy a file or a whole folder
  async function copyTree(from,to){ const n=FS[from]; if(!n)throw new Error("not found: "+from); if((to+"/").startsWith(from+"/"))throw new Error("Can't copy a folder into itself");
    if(n.type==="dir"){ ensureDir(to); FS[to].mtime=Date.now(); for(const c of n.children.slice())await copyTree(join(from,c),join(to,c)); dirty(); return to; }
    return copy(from,to); }
  async function url(path){ const n=FS[path]; if(!n||n.type!=="file")return null;
    if(n.gen){ const [k,i]=n.gen.split("|"); return WP.big(k,+i); }
    if(n.blob){ if(urls.has(n.blob))return urls.get(n.blob); const b=await loadBlob(n.blob); if(!b)return null; const u=URL.createObjectURL(b.type?b:new Blob([b],{type:n.mime})); urls.set(n.blob,u); return u; }
    if(n.content!=null)return URL.createObjectURL(new Blob([n.content],{type:n.mime||"text/plain"}));
    return null; }
  async function thumbUrl(path){ const n=FS[path]; if(n&&n.gen){ const [k,i]=n.gen.split("|"); return WP.thumb(k,+i); } return url(path); }
  async function blobOf(path){ const n=FS[path]; if(!n)return null; if(n.blob)return loadBlob(n.blob); if(n.content!=null)return new Blob([n.content],{type:n.mime||"text/plain"});
    if(n.gen){ const r=await fetch(await url(path)); return r.blob(); } return null; }
  async function text(path){ const n=FS[path]; if(n&&n.content!=null)return n.content; const b=await blobOf(path); return b?b.text():""; }
  async function download(path){ const b=await blobOf(path); if(!b){ toast("This sample file has no data to download"); return; }
    const u=URL.createObjectURL(b), a=el("a"); a.href=u; a.download=base(path); document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),5000); }
  function images(){ return Object.keys(FS).filter(p=>p.startsWith(HOME+"/")&&FS[p].type==="file"&&kindOf(p,FS[p])==="image"&&(FS[p].blob||FS[p].gen)).sort(); }
  async function purge(){ try{ const db=await idb(); await new Promise(res=>{ const t=db.transaction("blobs","readwrite"), rq=t.objectStore("blobs").openCursor();
      rq.onsuccess=()=>{ const c=rq.result; if(!c)return; if(String(c.key).startsWith(nsKey+":"))c.delete(); c.continue(); }; t.oncomplete=res; t.onerror=res; }); }catch(e){} }
  const where=()=>SESSION.kind==="account"?["🔒 Encrypted","Saved to @"+SESSION.user+" with AES-GCM"]:SESSION.kind==="guest"?["👤 Guest","Files vanish when you close the tab"]:["💾 This device","Saved in this browser"];
  return {mount,save,dirty,upload,putFile,copyTree,mkdir,writeText,remove,move,copy,url,thumbUrl,blobOf,text,download,images,purge,where,
          ensureDir,unique,join,parent,base,extOf,mimeOf,kindOf,validName,isMounted:()=>mounted};
})();
function extOf(n){ return FSX.extOf(n); }

/* ---------- file-type artwork (glossy page / folder icons) ---------- */
const KIND_COL={image:["#ff9ec7","#d63f86"],audio:["#ffd36e","#f0821c"],video:["#b79bff","#6a45df"],pdf:["#ff8f86","#d6372c"],text:["#a8bfd8","#5b7394"],disc:["#cfd8e4","#7d8ca3"],archive:["#e0c08f","#9a7140"],other:["#c5cfdc","#7a889c"]};
(function injectFileDefs(){ const d=document.createElement("div");
  d.innerHTML=`<svg aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>
    ${Object.entries(KIND_COL).map(([k,[a,b]])=>`<linearGradient id="fk-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join("")}
    <linearGradient id="fk-dir" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93d3ff"/><stop offset="1" stop-color="#3a84e6"/></linearGradient></defs></svg>`;
  document.body.appendChild(d.firstElementChild); })();
const KIND_GLYPH={
  image:`<circle cx="24" cy="21" r="3.6" fill="#fff"/><path d="M16 36l8.5-8.5 5 5 5.5-6.5L46 36z" fill="#fff" opacity=".92"/>`,
  audio:`<path d="M27 14.5l13-3v16.2a4.3 4.3 0 1 1-3-4.1v-7.7l-7 1.6v12.7a4.3 4.3 0 1 1-3-4.1z" fill="#fff"/>`,
  video:`<path d="M26 15.5l13 8.5-13 8.5z" fill="#fff"/>`,
  pdf:`<path d="M18 16h22M18 22h22M18 28h14" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".9"/>`,
  text:`<path d="M18 16h22M18 22h24M18 28h16" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".9"/>`,
  disc:`<circle cx="31" cy="24" r="10" fill="none" stroke="#fff" stroke-width="3"/><circle cx="31" cy="24" r="2.5" fill="#fff"/>`,
  archive:`<path d="M31 9v4m0 3v4m0 3v4" stroke="#fff" stroke-width="3"/><rect x="27.5" y="27" width="7" height="7" rx="1.5" fill="#fff"/>`,
  other:`<circle cx="31" cy="23" r="7" fill="none" stroke="#fff" stroke-width="3"/>`};
function fileSVG(kind,ext){
  if(kind==="dir")return `<svg class="ico" viewBox="0 0 64 64" aria-hidden="true"><path d="M6 17a5 5 0 0 1 5-5h12.5l5 5H53a5 5 0 0 1 5 5v26a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5z" fill="#2a68c2"/><path d="M6 24a4.5 4.5 0 0 1 4.5-4.5h43A4.5 4.5 0 0 1 58 24v24a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5z" fill="url(#fk-dir)"/><path d="M6.4 22.5a4.5 4.5 0 0 1 4.1-3h43a4.5 4.5 0 0 1 4.1 3z" fill="#fff" opacity=".35"/></svg>`;
  const k=KIND_COL[kind]?kind:"other", label=String(ext||kind).slice(0,4).toUpperCase();
  return `<svg class="ico" viewBox="0 0 64 64" aria-hidden="true"><path d="M15 5h24l13 13v37a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z" fill="url(#fk-${k})"/><path d="M39 5l13 13h-9a4 4 0 0 1-4-4z" fill="#fff" opacity=".5"/>${KIND_GLYPH[k]}<rect x="11" y="41" width="41" height="12" fill="rgba(0,0,0,.2)"/><text x="31.5" y="50.5" text-anchor="middle" font-size="9" font-weight="800" fill="#fff" font-family="system-ui,sans-serif" letter-spacing=".5">${escapeHtml(label)}</text><path d="M15 5h24l13 13v37a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z" fill="none" stroke="rgba(255,255,255,.35)"/></svg>`;
}
function iconForPath(p){ const n=FS[p]; return fileSVG(FSX.kindOf(p,n),FSX.extOf(p)); }

/* open anything: folders → Files, text → editor, media → Viewer */
function openPath(path){ const n=FS[path]; if(!n){ toast("Not found: "+path); return; }
  const k=FSX.kindOf(path,n);
  if(k==="dir"){ spawn("files",{multi:true,path}); return; }
  if(k==="text"&&n.content!=null){ openFileInEditor(path); return; }
  spawn("viewer",{multi:true,path}); }

/* small in-window dialogs (no browser prompt()) */
function luminAsk(host,{title,value="",ok="OK",danger=false,text=null}){
  return new Promise(res=>{ const m=el("div","fx-modal",`<div class="fx-box"><b>${title}</b>${text?`<p>${text}</p>`:`<input class="field" value="${escA(value)}" spellcheck="false">`}<div class="fx-row"><button class="btn" data-x="0">Cancel</button><button class="btn primary ${danger?'danger':''}" data-x="1">${ok}</button></div></div>`);
    host.appendChild(m); const inp=$("input",m); requestAnimationFrame(()=>m.classList.add("in"));
    if(inp){ inp.focus(); const dot=value.lastIndexOf("."); inp.setSelectionRange(0,dot>0?dot:value.length); } else $("[data-x='1']",m).focus();
    const done=v=>{ m.classList.remove("in"); setTimeout(()=>m.remove(),180); res(v); };
    m.onclick=e=>{ const x=e.target.closest("[data-x]"); if(x)done(x.dataset.x==="1"?(inp?inp.value.trim():true):null); else if(e.target===m)done(null); };
    m.onkeydown=e=>{ e.stopPropagation(); if(e.key==="Enter")done(inp?inp.value.trim():true); if(e.key==="Escape")done(null); }; });
}
function pickFiles(accept,multi=true){ return new Promise(res=>{ const i=el("input"); i.type="file"; if(accept)i.accept=accept; i.multiple=multi; i.style.display="none";
  i.onchange=()=>{ res([...i.files]); i.remove(); }; document.body.appendChild(i); i.click(); }); }

/* ==================================================================
   FILES 2 — toolbar, uploads, drag & drop, rename/delete/download
   ================================================================== */
function buildFilesX(body,ctx){
  const start=ctx&&ctx.rec&&ctx.rec.opts&&ctx.rec.opts.path;
  let cwd=(start&&FS[start]&&FS[start].type==="dir")?start:HOME, sel=new Set(), hist=[], fut=[];
  const places=[["🏠","Home",HOME],["🖥️","Desktop",HOME+"/Desktop"],["📄","Documents",HOME+"/Documents"],["⬇️","Downloads",HOME+"/Downloads"],["🖼️","Pictures",HOME+"/Pictures"],["🎵","Music",HOME+"/Music"],["🎬","Videos",HOME+"/Videos"],["💻","Computer","/"]];
  const [wt,wd]=FSX.where();
  body.innerHTML=`<div class="files-wrap fx" tabindex="-1">
    <div class="files-side">${places.map(p=>`<div class="pl" data-p="${p[2]}" tabindex="0">${p[0]} ${p[1]}</div>`).join("")}<div class="files-store"><b>${wt}</b><span>${wd}</span></div></div>
    <div class="files-main">
      <div class="files-tool">
        <button class="fbtn" data-a="back" title="Back" aria-label="Back">‹</button><button class="fbtn" data-a="fwd" title="Forward" aria-label="Forward">›</button><button class="fbtn" data-a="up" title="Up one folder" aria-label="Up">↑</button>
        <div class="files-crumbs"></div>
        <button class="fbtn" data-a="newdir" title="New folder">＋ Folder</button><button class="fbtn" data-a="newfile" title="New text file">＋ File</button>
        <button class="fbtn pri" data-a="upload" title="Upload files from your computer">⬆ Upload</button>
      </div>
      <div class="files-scroll"><div class="fgrid"></div><div class="files-empty" hidden><div>${fileSVG("dir")}</div><b>This folder is empty</b><span>Drop files here or use ⬆ Upload</span></div></div>
      <div class="files-status"><span class="fs-count"></span><div class="fs-acts">
        <button class="fbtn" data-a="open">Open</button><button class="fbtn" data-a="wall">🖼 Wallpaper</button><button class="fbtn" data-a="dl">⬇ Download</button><button class="fbtn" data-a="ren">✎ Rename</button><button class="fbtn bad" data-a="del">🗑 Delete</button></div></div>
      <div class="files-drop"><div>⬆ Drop to upload into <b class="fd-where"></b></div></div>
    </div></div>`;
  const wrap=$(".files-wrap",body), grid=$(".fgrid",body), main=$(".files-main",body), drop=$(".files-drop",body);
  const nice=p=>p===HOME?"Home":p.replace(HOME,"~");
  function go(p,push=true){ if(!FS[p]||FS[p].type!=="dir")return; if(push&&p!==cwd){hist.push(cwd);fut=[];} cwd=p; sel.clear(); render(); }
  function sorted(){ const n=FS[cwd]; return (n&&n.children||[]).filter(c=>!c.startsWith(".")).slice().sort((a,b)=>{ const da=FS[FSX.join(cwd,a)]?.type==="dir", db=FS[FSX.join(cwd,b)]?.type==="dir"; return da!==db?(da?-1:1):a.localeCompare(b,undefined,{numeric:true,sensitivity:"base"}); }); }
  function render(){ if(!FS[cwd])cwd=HOME;
    $$(".pl",body).forEach(p=>p.classList.toggle("active",p.dataset.p===cwd));
    const inHome=cwd===HOME||cwd.startsWith(HOME+"/"), rel=inHome?cwd.slice(HOME.length):cwd, parts=rel.split("/").filter(Boolean); let acc=inHome?HOME:"";
    $(".files-crumbs",body).innerHTML=(inHome?`<span data-c="${HOME}">🏠 Home</span>`:`<span data-c="/">💻 Computer</span>`)+parts.map(s=>{acc+="/"+s; return `<i>›</i><span data-c="${escA(acc)}">${escapeHtml(s)}</span>`;}).join("");
    $$(".files-crumbs span",body).forEach(s=>s.onclick=()=>go(s.dataset.c));
    $("[data-a=back]",body).disabled=!hist.length; $("[data-a=fwd]",body).disabled=!fut.length; $("[data-a=up]",body).disabled=cwd==="/";
    grid.innerHTML=""; const names=sorted();
    $(".files-empty",body).hidden=names.length>0;
    names.forEach(name=>{ const full=FSX.join(cwd,name), n=FS[full]; if(!n)return; const k=FSX.kindOf(full,n);
      const it=el("div","fitem"+(sel.has(full)?" sel":""),`<div class="gi">${fileSVG(k,FSX.extOf(name))}</div><span>${escapeHtml(name)}</span>`);
      it.tabIndex=0; it.dataset.p=full; it.title=name+(n.type==="file"&&n.size!=null?" · "+humanSize(n.size):""); it.draggable=true;
      it.onclick=e=>{ e.stopPropagation(); if(e.ctrlKey||e.metaKey){ sel.has(full)?sel.delete(full):sel.add(full); } else { sel.clear(); sel.add(full); } paintSel(); };
      it.ondblclick=()=>open(full);
      it.onkeydown=e=>{ if(e.key==="Enter")open(full); };
      it.ondragstart=e=>{ e.dataTransfer.setData("text/lumin-path",full); e.dataTransfer.effectAllowed="move"; };
      if(n.type==="dir"){ it.ondragover=e=>{ if([...e.dataTransfer.types].includes("text/lumin-path")){ e.preventDefault(); e.stopPropagation(); it.classList.add("dropto"); } };
        it.ondragleave=()=>it.classList.remove("dropto");
        it.ondrop=e=>{ it.classList.remove("dropto"); const src=e.dataTransfer.getData("text/lumin-path"); if(!src)return; e.preventDefault(); e.stopPropagation(); hideDrop(); try{ FSX.move(src,full); toast("Moved to "+name); }catch(err){ toast(err.message); } }; }
      if(k==="image")FSX.thumbUrl(full).then(u=>{ if(u&&it.isConnected)$(".gi",it).innerHTML=`<img class="fthumb" src="${u}" alt="" draggable="false">`; });
      grid.appendChild(it); });
    paintSel(); }
  function paintSel(){ $$(".fitem",grid).forEach(i=>i.classList.toggle("sel",sel.has(i.dataset.p)));
    const names=sorted(), one=sel.size===1?[...sel][0]:null, oneN=one&&FS[one];
    $(".fs-count",body).textContent=sel.size?`${sel.size} selected${oneN&&oneN.type==="file"&&oneN.size!=null?" · "+humanSize(oneN.size):""}`:`${names.length} item${names.length===1?"":"s"}`;
    main.classList.toggle("has-sel",sel.size>0);
    $("[data-a=wall]",body).hidden=!(oneN&&FSX.kindOf(one,oneN)==="image");
    $("[data-a=dl]",body).hidden=!(oneN&&oneN.type==="file");
    $("[data-a=ren]",body).hidden=!one; $("[data-a=open]",body).hidden=!one; }
  function open(p){ const n=FS[p]; if(n&&n.type==="dir")go(p); else openPath(p); }
  async function doUpload(files){ if(!files||!files.length)return; const ps=await FSX.upload(files,cwd); sel=new Set(ps); render(); toast(`⬆ Uploaded ${ps.length} file${ps.length>1?"s":""} to ${nice(cwd)}`); }
  async function act(a){
    const one=sel.size===1?[...sel][0]:null;
    if(a==="back"&&hist.length){ fut.push(cwd); go(hist.pop(),false); }
    else if(a==="fwd"&&fut.length){ hist.push(cwd); go(fut.pop(),false); }
    else if(a==="up"&&cwd!=="/")go(FSX.parent(cwd));
    else if(a==="upload")doUpload(await pickFiles(null,true));
    else if(a==="newdir"){ const n=await luminAsk(wrap,{title:"New folder",value:"New Folder",ok:"Create"}); if(n==null)return; if(!FSX.validName(n)){toast("That name isn't allowed");return;} const p=FSX.mkdir(cwd,n); sel=new Set([p]); render(); }
    else if(a==="newfile"){ const n=await luminAsk(wrap,{title:"New text file",value:"Untitled.txt",ok:"Create"}); if(n==null)return; if(!FSX.validName(n)){toast("That name isn't allowed");return;} const p=FSX.join(cwd,FSX.unique(cwd,n)); FSX.writeText(p,""); sel=new Set([p]); render(); openPath(p); }
    else if(a==="open"&&one)open(one);
    else if(a==="dl"&&one)FSX.download(one);
    else if(a==="wall"&&one)setWall("file:"+one);
    else if(a==="ren"&&one){ const n=await luminAsk(wrap,{title:"Rename",value:FSX.base(one),ok:"Rename"}); if(n==null||n===FSX.base(one))return; try{ const p=FSX.move(one,FSX.parent(one),n); sel=new Set([p]); render(); }catch(err){ toast(err.message); } }
    else if(a==="del"&&sel.size){ const list=[...sel]; const ok=await luminAsk(wrap,{title:`Delete ${list.length===1?"“"+escapeHtml(FSX.base(list[0]))+"”":list.length+" items"}?`,text:"This can't be undone.",ok:"Delete",danger:true}); if(!ok)return;
      for(const p of list){ try{ await FSX.remove(p); }catch(err){ toast(err.message); } } sel.clear(); render(); toast(`🗑 Deleted ${list.length} item${list.length>1?"s":""}`); }
  }
  $$(".fbtn[data-a]",body).forEach(b=>b.onclick=e=>{ e.stopPropagation(); act(b.dataset.a); });
  $$(".pl",body).forEach(p=>{ p.onclick=()=>go(p.dataset.p); p.onkeydown=e=>{if(e.key==="Enter")go(p.dataset.p);};
    p.ondragover=e=>{ if([...e.dataTransfer.types].includes("text/lumin-path")){e.preventDefault();e.stopPropagation();p.classList.add("dropto");} };
    p.ondragleave=()=>p.classList.remove("dropto");
    p.ondrop=e=>{ p.classList.remove("dropto"); const src=e.dataTransfer.getData("text/lumin-path"); if(!src)return; e.preventDefault(); e.stopPropagation(); hideDrop(); try{ FSX.move(src,p.dataset.p); toast("Moved to "+p.textContent.trim()); }catch(err){ toast(err.message); } }; });
  $(".files-scroll",body).onclick=()=>{ sel.clear(); paintSel(); };
  wrap.addEventListener("keydown",e=>{ if(e.target.closest(".fx-modal")||e.target.tagName==="INPUT")return;
    if(e.key==="Delete")act("del"); else if(e.key==="F2")act("ren"); else if(e.key==="Backspace"){e.preventDefault();act("back");}
    else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="a"){ e.preventDefault(); sel=new Set(sorted().map(n=>FSX.join(cwd,n))); paintSel(); } });
  // drag files in from the computer
  let dt=0; const hideDrop=()=>drop.classList.remove("show");
  main.addEventListener("dragover",e=>{ const ty=[...e.dataTransfer.types]; if(!ty.includes("Files")&&!ty.includes("text/lumin-path"))return; e.preventDefault(); e.stopPropagation();
    if(ty.includes("Files")){ $(".fd-where",body).textContent=nice(cwd); drop.classList.add("show"); clearTimeout(dt); dt=setTimeout(hideDrop,180); } });
  main.addEventListener("drop",e=>{ e.preventDefault(); e.stopPropagation(); hideDrop(); const src=e.dataTransfer.getData("text/lumin-path");
    if(src){ if(FSX.parent(src)!==cwd){ try{ FSX.move(src,cwd); toast("Moved here"); }catch(err){ toast(err.message); } } return; }
    if(e.dataTransfer.files&&e.dataTransfer.files.length)doUpload(e.dataTransfer.files); });
  const onFs=()=>{ if(!body.isConnected){ document.removeEventListener("lumin-fs",onFs); return; } [...sel].forEach(p=>{ if(!FS[p])sel.delete(p); }); render(); };
  document.addEventListener("lumin-fs",onFs);
  render();
}

/* ==================================================================
   VIEWER — photos, music (with visualiser), video, PDF, text
   ================================================================== */
function buildViewer(body,ctx){
  const rec=ctx&&ctx.rec; let path=rec&&rec.opts&&rec.opts.path||null;
  const setTitle=t=>{ const w=body.closest(".win"); if(w)$(".win-title",w).innerHTML=`<span class="gi">${APPS.viewer.icon}</span>${escapeHtml(t)}`; };
  const MEDIA=["image","audio","video","pdf"];
  function gallery(){ setTitle("Viewer");
    const imgs=FSX.images(), media=Object.keys(FS).filter(p=>p.startsWith(HOME+"/")&&FS[p].type==="file"&&["audio","video","pdf"].includes(FSX.kindOf(p,FS[p]))&&(FS[p].blob||FS[p].content!=null)).sort();
    body.innerHTML=`<div class="vw-gal"><div class="vw-gal-head"><div><h2>Viewer</h2><p class="muted">Your photos, music, videos and PDFs.</p></div><button class="btn primary" data-up>⬆ Upload</button></div>
      <div class="vw-grid">${imgs.map(p=>`<button class="vw-tile" data-p="${escA(p)}"><div class="vw-th" data-img="${escA(p)}"></div><span>${escapeHtml(FSX.base(p))}</span></button>`).join("")}
      ${media.map(p=>`<button class="vw-tile" data-p="${escA(p)}"><div class="vw-th ic">${iconForPath(p)}</div><span>${escapeHtml(FSX.base(p))}</span></button>`).join("")}</div>
      ${imgs.length+media.length?"":`<p class="muted" style="text-align:center;padding:30px">Nothing here yet — upload something!</p>`}</div>`;
    $$("[data-img]",body).forEach(n=>FSX.thumbUrl(n.dataset.img).then(u=>{ if(u)n.style.backgroundImage=`url("${u}")`; }));
    $$(".vw-tile",body).forEach(t=>t.onclick=()=>{ path=t.dataset.p; show(); });
    $("[data-up]",body).onclick=async()=>{ const f=await pickFiles("image/*,audio/*,video/*,application/pdf",true); if(!f.length)return; const ps=await FSX.upload(f,HOME+"/Pictures"); toast(`⬆ ${ps.length} added to ~/Pictures`); path=ps[0]; show(); };
  }
  async function show(){ const n=FS[path]; if(!n){ gallery(); return; }
    const name=FSX.base(path), k=FSX.kindOf(path,n), dir=FSX.parent(path);
    const sibs=(FS[dir]&&FS[dir].children||[]).map(c=>FSX.join(dir,c)).filter(p=>FS[p]&&FS[p].type==="file"&&MEDIA.includes(FSX.kindOf(p,FS[p]))).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
    setTitle(name);
    body.innerHTML=`<div class="vw"><div class="vw-bar">
      <button class="fbtn" data-a="gal" title="All media" aria-label="All media">▦</button>
      <button class="fbtn" data-a="prev" title="Previous (←)" aria-label="Previous" ${sibs.length>1?"":"disabled"}>‹</button><button class="fbtn" data-a="next" title="Next (→)" aria-label="Next" ${sibs.length>1?"":"disabled"}>›</button>
      <div class="vw-name">${escapeHtml(name)} <span class="faint">${n.size!=null&&n.size>0?humanSize(n.size):""}</span></div>
      ${k==="image"?`<button class="fbtn" data-a="zout" aria-label="Zoom out">−</button><button class="fbtn" data-a="fit">Fit</button><button class="fbtn" data-a="zin" aria-label="Zoom in">＋</button><button class="fbtn pri" data-a="wall">🖼 Set as wallpaper</button>`:""}
      <button class="fbtn" data-a="dl" title="Download" aria-label="Download">⬇</button><button class="fbtn" data-a="reveal" title="Show in Files" aria-label="Show in Files">📂</button>
    </div><div class="vw-stage" tabindex="0"><div class="vw-load"><span class="spin"></span></div></div></div>`;
    const stage=$(".vw-stage",body);
    const step=d=>{ if(sibs.length<2)return; const i=sibs.indexOf(path); path=sibs[(i+d+sibs.length)%sibs.length]; show(); };
    let zoom=null;
    $$(".vw-bar [data-a]",body).forEach(b=>b.onclick=()=>{ const a=b.dataset.a;
      if(a==="gal")gallery(); else if(a==="prev")step(-1); else if(a==="next")step(1); else if(a==="dl")FSX.download(path);
      else if(a==="reveal")spawn("files",{multi:true,path:dir}); else if(a==="wall")setWall("file:"+path);
      else if(zoom)zoom(a); });
    stage.onkeydown=e=>{ if(e.key==="ArrowLeft")step(-1); if(e.key==="ArrowRight")step(1); };
    const u=await FSX.url(path); if(FSX.base(path)!==name||!body.isConnected)return;
    if(!u){ stage.innerHTML=`<div class="vw-empty">${iconForPath(path)}<b>${escapeHtml(name)}</b><span>${n.sample?"This is a sample file with no data.":"This file couldn't be read."} Upload your own in Files.</span></div>`; return; }
    if(k==="image"){
      stage.innerHTML=`<img class="vw-img" src="${u}" alt="${escA(name)}" draggable="false">`; const img=$("img",stage);
      let s=1,tx=0,ty=0; const apply=()=>{ img.style.transform=`translate(${tx}px,${ty}px) scale(${s})`; stage.classList.toggle("zoomed",s>1.01); };
      zoom=a=>{ if(a==="zin")s=Math.min(8,s*1.4); else if(a==="zout")s=Math.max(1,s/1.4); else { s=1; } if(s===1){tx=ty=0;} apply(); };
      stage.onwheel=e=>{ e.preventDefault(); const r=stage.getBoundingClientRect(), cx=e.clientX-r.left-r.width/2, cy=e.clientY-r.top-r.height/2, f=e.deltaY<0?1.15:1/1.15, ns=Math.max(1,Math.min(8,s*f));
        tx=cx-(cx-tx)*(ns/s); ty=cy-(cy-ty)*(ns/s); s=ns; if(s===1){tx=ty=0;} apply(); };
      let pan=null; stage.onpointerdown=e=>{ if(s<=1)return; pan={x:e.clientX-tx,y:e.clientY-ty}; stage.setPointerCapture(e.pointerId); };
      stage.onpointermove=e=>{ if(!pan)return; tx=e.clientX-pan.x; ty=e.clientY-pan.y; apply(); };
      stage.onpointerup=stage.onpointercancel=()=>{ pan=null; };
      stage.ondblclick=e=>{ if(s>1){s=1;tx=ty=0;}else{ const r=stage.getBoundingClientRect(); s=2.5; tx=-(e.clientX-r.left-r.width/2)*1.5; ty=-(e.clientY-r.top-r.height/2)*1.5; } apply(); };
    } else if(k==="audio"){
      stage.innerHTML=`<div class="vw-audio"><div class="vw-disc">${iconForPath(path)}</div><b>${escapeHtml(name.replace(/\.[^.]+$/,""))}</b><canvas class="vw-viz" width="560" height="90"></canvas><audio controls autoplay src="${u}"></audio></div>`;
      const au=$("audio",stage), cv=$("canvas",stage);
      au.onplay=()=>{ $(".vw-disc",stage).classList.add("spin"); if(cv._on)return; cv._on=true;
        try{ const AC=window.AudioContext||window.webkitAudioContext, ac=new AC(), src=ac.createMediaElementSource(au), an=ac.createAnalyser(); an.fftSize=128; src.connect(an); an.connect(ac.destination);
          const data=new Uint8Array(an.frequencyBinCount), g=cv.getContext("2d");
          (function draw(){ if(!cv.isConnected){ ac.close(); return; } requestAnimationFrame(draw); an.getByteFrequencyData(data); g.clearRect(0,0,cv.width,cv.height);
            const bw=cv.width/data.length; for(let i=0;i<data.length;i++){ const h=data[i]/255*cv.height; g.fillStyle=`hsl(${200+i*2.4},90%,${55+data[i]/12}%)`; g.fillRect(i*bw+1,cv.height-h,bw-2,h); } })();
        }catch(e){} };
      au.onpause=()=>$(".vw-disc",stage)?.classList.remove("spin");
    } else if(k==="video"){ stage.innerHTML=`<video class="vw-video" controls autoplay playsinline src="${u}"></video>`; }
    else if(k==="pdf"){ stage.innerHTML=`<embed class="vw-pdf" type="application/pdf" src="${u}"><a class="btn vw-pdf-alt" href="${u}" target="_blank" rel="noopener">Open PDF in a new tab ↗</a>`; }
    else if(k==="text"){ const t=await FSX.text(path); stage.innerHTML=`<pre class="vw-text"></pre>`; $("pre",stage).textContent=t.slice(0,400000)+(t.length>400000?"\n… (truncated)":""); }
    else stage.innerHTML=`<div class="vw-empty">${iconForPath(path)}<b>${escapeHtml(name)}</b><span>${escapeHtml(n.mime||"Unknown type")} · ${humanSize(n.size)}<br>The Viewer can't show this type — open it in Kate to read or edit it.</span><div class="vw-acts"><button class="btn primary" data-kate>📘 Open in Kate</button><button class="btn" data-dl>⬇ Download</button></div></div>`;
    const dl=$("[data-dl]",stage); if(dl)dl.onclick=()=>FSX.download(path);
    const ka=$("[data-kate]",stage); if(ka)ka.onclick=()=>openInKate(path);
    stage.focus({preventScroll:true});
  }
  path?show():gallery();
}

/* ==================================================================
   WALLPAPER PICKER (Settings → Themes) + setWall
   ================================================================== */
function setWall(v,key){ key=key||CFG.theme; cfgObj("wall")[key]=v; persistPrefs(); WP.render(key,true);
  if(v!==0&&window.Ach)Ach.unlock("wallpaper");
  const tc=document.querySelector(`.theme-card[data-t="${key}"]`); if(tc)fillThumbs(tc);
  $$("#wall-pick").forEach(h=>renderWallPicker(h));
  toast(typeof v==="string"?"🖼 Wallpaper set to "+FSX.base(v.slice(5)):"🖼 Wallpaper → "+((WALLS[key]||[])[v]||{}).name); }
function renderWallPicker(host){ if(!host)return; const key=CFG.theme, t=THEMES[key], vs=WALLS[key]||[{name:t.name}], cur=WP.sel(key), imgs=FSX.images();
  host.innerHTML=`<h3 class="sec" style="margin-top:24px">Wallpaper · ${t.name}</h3><div class="muted" style="font-size:12.5px;margin:-4px 0 12px">Each theme remembers its own wallpaper. Pick a design, one of your pictures, or upload a new one.</div>
    <div class="wall-grid">${vs.map((v,i)=>`<button class="wall-card ${cur===i?"on":""}" data-i="${i}"><div class="wall-th" data-thumb="${key}" data-idx="${i}"></div><span>${v.name}</span></button>`).join("")}
    ${imgs.map(p=>`<button class="wall-card ${cur==="file:"+p?"on":""}" data-f="${escA(p)}"><div class="wall-th" data-img="${escA(p)}"></div><span>${escapeHtml(FSX.base(p))}</span></button>`).join("")}
    <button class="wall-card add" data-up="1"><div class="wall-th"><b>＋</b></div><span>Upload image…</span></button></div>`;
  fillThumbs(host);
  $$("[data-img]",host).forEach(n=>FSX.thumbUrl(n.dataset.img).then(u=>{ if(u)n.style.backgroundImage=`url("${u}")`; }));
  $$(".wall-card",host).forEach(c=>c.onclick=async()=>{
    if(c.dataset.i!=null)setWall(+c.dataset.i);
    else if(c.dataset.f)setWall("file:"+c.dataset.f);
    else { const f=await pickFiles("image/*",false); if(!f.length)return; const [p]=await FSX.upload(f,HOME+"/Pictures"); setWall("file:"+p); } }); }

/* ==================================================================
   ACHIEVEMENTS
   ================================================================== */
const ACH_LIST=[
  {id:"boot",icon:"🌅",name:"Hello, World",desc:"Boot GodlyOS for the first time."},
  {id:"tour",icon:"🧭",name:"Grand Tour",desc:"Finish the guided tour."},
  {id:"multitask",icon:"🪟",name:"Multitasker",desc:"Have 5 windows open at once."},
  {id:"clones",icon:"👯",name:"Seeing Double",desc:"Open 3 windows of the same app."},
  {id:"explorer",icon:"🗺️",name:"Explorer",desc:"Open every app.",key:"apps",goal:()=>Object.keys(APPS).length},
  {id:"themes",icon:"🎨",name:"Theme Hopper",desc:"Try every theme.",key:"themes",goal:()=>Object.keys(THEMES).length},
  {id:"wallpaper",icon:"🖼️",name:"Interior Designer",desc:"Choose a different wallpaper."},
  {id:"upload",icon:"📤",name:"Import Business",desc:"Upload a file to GodlyOS."},
  {id:"zipit",icon:"🗜️",name:"Zip It",desc:"Compress files into an archive."},
  {id:"unzip",icon:"📦",name:"Unboxing",desc:"Extract an archive."},
  {id:"trash",icon:"🗑️",name:"Clean Slate",desc:"Empty the Trash."},
  {id:"snap",icon:"🧲",name:"Snap Happy",desc:"Snap a window to a screen edge."},
  {id:"wobble",icon:"🌀",name:"Wobbly Windows",desc:"Fling a window really fast."},
  {id:"lens",icon:"🔍",name:"Max Refraction",desc:"Turn lens refraction all the way up."},
  {id:"neofetch",icon:"🖥️",name:"Show-off",desc:"Run neofetch in the terminal."},
  {id:"matrix",icon:"🐇",name:"Follow the White Rabbit",desc:"Enter the matrix."},
  {id:"banner",icon:"🔠",name:"Typographer",desc:"Print a banner."},
  {id:"cowsay",icon:"🐮",name:"Moo",desc:"Make the cow talk."},
  {id:"sl",icon:"🚂",name:"Choo Choo",desc:"Summon the steam locomotive."},
  {id:"hacker",icon:"💻",name:"I'm In",desc:"Run hack in the terminal."},
  {id:"party",icon:"🎉",name:"Party Mode",desc:"Throw a party."},
  {id:"coffee",icon:"☕",name:"Caffeinated",desc:"Brew a coffee."},
  {id:"sudo",icon:"🥪",name:"Magic Word",desc:"Get sudo to make you a sandwich."},
  {id:"badidea",icon:"💣",name:"Bad Idea",desc:"Run a terminal command you really, really shouldn't."},
  {id:"gamer",icon:"🎮",name:"Player One",desc:"Open the Game Library."},
  {id:"hopper",icon:"🌐",name:"Source Hopper",desc:"Open 10 different game sources.",key:"srcs",goal:()=>10},
  {id:"lucky",icon:"🎲",name:"Feeling Lucky",desc:"Let All Sources pick a random site."},
  {id:"plow",icon:"🧹",name:"Snow Plow",desc:"Push a snow pile with your cursor."},
  {id:"snowday",icon:"❄️",name:"Snow Day",desc:"Clear the snow with the ❄ button."},
  {id:"meltdown",icon:"💧",name:"Meltdown",desc:"Melt 100 snowflakes on the dock.",key:"melt",goal:()=>100},
  {id:"owl",icon:"🦉",name:"Night Owl",desc:"Use GodlyOS between midnight and 4 AM.",secret:true},
  {id:"konami",icon:"🕹️",name:"Old School",desc:"↑ ↑ ↓ ↓ ← → ← → B A",secret:true},
  {id:"hunter",icon:"🏆",name:"Trophy Hunter",desc:"Unlock 15 achievements."},
];
const Ach=(()=>{
  const map=Object.fromEntries(ACH_LIST.map(a=>[a.id,a]));
  const got=()=>cfgObj("ach"), prog=()=>cfgObj("achp");
  let q=[], showing=false, actx=null, later=0;
  const saveLater=()=>{ clearTimeout(later); later=setTimeout(persistPrefs,1500); };
  const has=id=>!!got()[id];
  const count=()=>Object.keys(got()).filter(k=>map[k]).length;
  function unlock(id){ const a=map[id]; if(!a||has(id))return false; got()[id]=Date.now(); persistPrefs(); q.push(a); pump();
    document.dispatchEvent(new CustomEvent("lumin-ach"));
    if(id!=="hunter"&&count()>=15)setTimeout(()=>unlock("hunter"),1500); return true; }
  function bump(key,n){ const p=prog(); p[key]=(p[key]||0)+n; const a=ACH_LIST.find(x=>x.key===key); if(a&&!has(a.id)&&p[key]>=a.goal())unlock(a.id); else saveLater(); }
  function addTo(key,val){ const p=prog(); if(!Array.isArray(p[key]))p[key]=[]; if(!p[key].includes(val)){ p[key].push(val); saveLater(); }
    const a=ACH_LIST.find(x=>x.key===key); if(a&&!has(a.id)&&p[key].length>=a.goal())unlock(a.id); }
  function progress(a){ if(!a.key)return null; const v=prog()[a.key]; return {cur:Array.isArray(v)?v.length:(v||0),goal:a.goal()}; }
  function chime(){ try{ actx=actx||new (window.AudioContext||window.webkitAudioContext)(); if(actx.state==="suspended")actx.resume(); const t=actx.currentTime+.02;
    [[784,0],[988,.08],[1319,.17]].forEach(([f,d])=>{ const o=actx.createOscillator(), g=actx.createGain(); o.type="sine"; o.frequency.value=f;
      g.gain.setValueAtTime(0,t+d); g.gain.linearRampToValueAtTime(.05,t+d+.015); g.gain.exponentialRampToValueAtTime(.0001,t+d+.6); o.connect(g).connect(actx.destination); o.start(t+d); o.stop(t+d+.65); }); }catch(e){} }
  function pump(){ if(showing||!q.length)return; showing=true; const a=q.shift();
    const p=el("div","ach-pop",`<div class="ach-ico">${a.icon}</div><div class="ach-txt"><small>Achievement unlocked</small><b>${a.name}</b><span>${a.desc}</span></div>`);
    p.onclick=()=>spawn("trophies"); document.body.appendChild(p); chime();
    requestAnimationFrame(()=>requestAnimationFrame(()=>p.classList.add("in")));
    setTimeout(()=>{ p.classList.remove("in"); p.classList.add("out"); setTimeout(()=>{ p.remove(); showing=false; pump(); },500); },3800); }
  return {unlock,bump,addTo,has,count,progress,chime,list:ACH_LIST,
    trackTheme:k=>addTo("themes",k), trackApp:id=>addTo("apps",id)};
})();
function renderTrophies(m){
  const got=cfgObj("ach"), n=Ach.count(), N=ACH_LIST.length;
  m.innerHTML=`<div class="tro"><div class="tro-head"><div class="tro-ring" style="--p:${(n/N*100).toFixed(1)}"><b>${n}</b><small>of ${N}</small></div>
    <div><h2>Achievements</h2><p class="muted">${n===N?"Every trophy collected. Legend.":n?"Keep exploring — some trophies are secret.":"Explore GodlyOS to start unlocking trophies."}</p>
    ${SESSION.kind==="guest"?`<p class="faint" style="font-size:11.5px">Guest mode — trophies reset when you leave.</p>`:""}</div></div>
    <div class="tro-grid">${ACH_LIST.map(a=>{ const on=got[a.id], hid=a.secret&&!on, pr=Ach.progress(a);
      return `<div class="tro-card ${on?"on":""}"><div class="tro-ico">${hid?"❔":a.icon}</div><div class="tro-txt"><b>${hid?"Secret achievement":a.name}</b><span>${hid?"Keep exploring…":a.desc}</span>
        ${pr&&!on?`<div class="tro-bar"><i style="width:${Math.min(100,pr.cur/pr.goal*100).toFixed(1)}%"></i></div><em>${Math.min(pr.cur,pr.goal)} / ${pr.goal}</em>`:""}
        ${on?`<em class="ok">✓ ${new Date(on).toLocaleDateString()}</em>`:""}</div></div>`; }).join("")}</div></div>`;
  if(!m._tro){ m._tro=true; const f=()=>{ if(!m.isConnected){ document.removeEventListener("lumin-ach",f); return; } if(m.querySelector(".tro"))renderTrophies(m); }; document.addEventListener("lumin-ach",f); }
}
function buildTrophies(body){ body.innerHTML=`<div class="tro-wrap"></div>`; renderTrophies($(".tro-wrap",body)); }

/* app open hooks (called from spawn) */
function onSpawn(appId){ Ach.trackApp(appId); if(appId==="games")Ach.unlock("gamer");
  if([...windows.values()].filter(w=>!w.min).length>=5)Ach.unlock("multitask");
  if([...windows.values()].filter(w=>w.app===appId&&w.el.style.pointerEvents!=="none").length>=3)Ach.unlock("clones"); }
/* dock right-click: the app's windows, a new window, close all */
function dockMenu(appId,btn){ const old=$(".dock-menu"); if(old)old.remove();
  const app=APPS[appId]; if(!app)return; const mine=[...windows.entries()].filter(([,w])=>w.app===appId&&w.el.style.pointerEvents!=="none");
  const m=el("div","dock-menu"); m.setAttribute("role","menu");
  m.innerHTML=`<div class="dm-h">${escapeHtml(app.name)}</div>`
    +mine.map(([id,w])=>`<button role="menuitem" data-w="${id}"><i class="dm-dot ${w.min?"min":""}"></i>${escapeHtml($(".win-title",w.el).textContent.trim())}${w.min?` <small>minimised</small>`:""}</button>`).join("")
    +(mine.length?`<hr>`:"")
    +(SINGLE_APPS.has(appId)&&mine.length?"":`<button role="menuitem" data-a="new"><b>＋</b> New window</button>`)
    +(mine.length?`<button role="menuitem" data-a="close" class="dm-close"><b>✕</b> ${mine.length>1?`Close all ${mine.length} windows`:"Close window"}</button>`:"");
  document.body.appendChild(m);
  const r=btn.getBoundingClientRect(), mr=m.getBoundingClientRect(), below=r.top<innerHeight/2;
  m.style.left=Math.max(8,Math.min(innerWidth-mr.width-8,r.left+r.width/2-mr.width/2))+"px";
  m.style.top=(below?r.bottom+10:r.top-mr.height-10)+"px";
  const close=()=>{ m.classList.remove("in"); setTimeout(()=>m.remove(),160); removeEventListener("pointerdown",off,true); removeEventListener("keydown",esc,true); };
  const off=e=>{ if(!m.contains(e.target))close(); }, esc=e=>{ if(e.key==="Escape")close(); };
  m.onclick=e=>{ const b=e.target.closest("button"); if(!b)return;
    if(b.dataset.w){ const w=windows.get(b.dataset.w); if(w&&w.min)restoreWin(b.dataset.w); else focusWin(b.dataset.w); }
    else if(b.dataset.a==="new")spawn(appId,{multi:true});
    else if(b.dataset.a==="close")mine.forEach(([id])=>closeWin(id));
    close(); };
  setTimeout(()=>{ addEventListener("pointerdown",off,true); addEventListener("keydown",esc,true); });
  requestAnimationFrame(()=>m.classList.add("in")); const first=$("button",m); if(first)first.focus({preventScroll:true}); }
/* konami code */
(function(){ const K=["ArrowUp","ArrowUp","ArrowDown","ArrowDown","ArrowLeft","ArrowRight","ArrowLeft","ArrowRight","b","a"]; let i=0;
  addEventListener("keydown",e=>{ const k=e.key.length===1?e.key.toLowerCase():e.key; i=(k===K[i])?i+1:(k===K[0]?1:0); if(i===K.length){ i=0; Ach.unlock("konami"); confetti(); } }); })();

/* ==================================================================
   GUIDED TOUR
   ================================================================== */
const Tour=(()=>{
  let on=false, i=0, root=null, spot, card, opened=[], token=0;
  const done=()=>localStorage.getItem("lumin-tour-done")==="1";
  const winOf=app=>{ for(const [,w] of windows)if(w.app===app&&!w.min)return w.el; return null; };
  function open(app,opts){ const before=new Set(windows.keys()); const id=spawn(app,opts||{}); if(id&&!before.has(id))opened.push(id);
    const r=windows.get(id); if(r){ if(r.min)restoreWin(id); if(r.max)toggleMax(id); focusWin(id); } return id; }
  function closeOpened(){ opened.forEach(id=>{ if(windows.has(id))closeWin(id); }); opened=[]; }
  const STEPS=[
    {t:"Welcome to GodlyOS 👋",x:"A liquid‑glass Linux desktop that lives entirely in your browser. This quick tour shows you around — about a minute. Use the buttons or your ← → keys."},
    {el:()=>$("#dock"),t:"The dock",x:"Your apps live here. Click an icon to open it, click again to minimise. <b>Hover</b> any icon to see its name — a glowing dot means it's running. <b>Right-click</b> an icon (or press <b>+</b> on a title bar) to open another window of the same app."},
    {el:()=>$("#desktop-icons"),t:"Your desktop",x:"Every app is on the desktop too — double‑click to open. Drag files from your computer onto the wallpaper and they're saved to <code>~/Desktop</code>."},
    {el:()=>$("#activities"),t:"Activities",x:"Opens the launcher. Start typing to search any app — or press the Super / ⊞ key from anywhere."},
    {pre:()=>open("files"),el:()=>winOf("files")&&$(".win-bar",winOf("files")),t:"Windows",x:"Drag a title bar and the window sways on springs. Drop it on the left or right edge to snap, on the top to maximise. The coloured dots close, minimise and maximise."},
    {pre:()=>open("files"),el:()=>winOf("files")&&$(".files-tool",winOf("files")),t:"Files & uploads",x:"Upload photos, music, videos, PDFs or text with <b>⬆ Upload</b>, or drop them into the window. They stay in this browser and open in Viewer, the editor, or as your wallpaper."},
    {pre:()=>open("terminal"),el:()=>winOf("terminal"),t:"The terminal",x:"A real‑feeling shell with a few surprises. Try <code>neofetch</code>, <code>banner hi</code>, <code>cowsay moo</code> or <code>matrix</code>. <code>help</code> lists everything."},
    {pre:()=>{ const id=open("settings",{section:"appearance"}); const r=windows.get(id); if(r&&r.setSection)r.setSection("appearance"); },el:()=>winOf("settings")&&$(".set-main",winOf("settings")),t:"Themes & wallpapers",x:"Nine hand‑made themes, each with its own 4K wallpaper set. Scroll down to pick another wallpaper or use one of your own pictures."},
    {pre:()=>{ const id=open("settings"); const r=windows.get(id); if(r&&r.setSection)r.setSection("personalize"); },el:()=>winOf("settings")&&$(".set-main",winOf("settings")),t:"Make it yours",x:"Personalize tunes the liquid glass — blur, lens refraction, prismatic rainbow edges — plus bounciness and the open / minimise animations."},
    {pre:()=>closeOpened(),el:()=>$("#tb-power"),t:"Quick settings",x:"Brightness, lock, restart and power live here, next to the clock and battery."},
    {el:()=>$('.dapp[data-app="trophies"]'),t:"Achievements 🏆",x:"Trophies unlock as you explore — a few are secret. The terminal hides some of them."},
    {t:"You're all set ✨",x:"Replay this tour any time from <b>Settings → About</b>, or type <code>tour</code> in the terminal. Enjoy GodlyOS!"},
  ];
  function build(){ root=el("div","tour",`<div class="tour-block"></div><div class="tour-spot"></div>
    <div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-h"><div class="tour-dots">${STEPS.map(()=>"<i></i>").join("")}</div><h3 id="tour-h"></h3><p></p>
      <div class="tour-btns"><button class="btn tour-skip">Skip tour</button><span style="flex:1"></span><button class="btn tour-back">Back</button><button class="btn primary tour-next">Next</button></div></div>`);
    document.body.appendChild(root); spot=$(".tour-spot",root); card=$(".tour-card",root);
    $(".tour-next",root).onclick=()=>i<STEPS.length-1?go(i+1):end(true);
    $(".tour-back",root).onclick=()=>go(i-1);
    $(".tour-skip",root).onclick=()=>end(false);
    requestAnimationFrame(()=>root.classList.add("in")); }
  const onKey=e=>{ if(!on)return; if(e.key==="ArrowRight"||e.key==="Enter"){ e.preventDefault(); e.stopPropagation(); i<STEPS.length-1?go(i+1):end(true); }
    else if(e.key==="ArrowLeft"){ e.preventDefault(); go(i-1); } else if(e.key==="Escape"){ e.stopPropagation(); end(false); } };
  const onResize=()=>{ if(on)place(STEPS[i]); };
  function place(s){ const vw=innerWidth, vh=innerHeight, pad=10, m=12; let tgt=s.el?s.el():null, r=tgt&&tgt.getBoundingClientRect();
    if(r&&(r.width<2||r.height<2))r=null;
    const cw=card.offsetWidth, ch=card.offsetHeight; let cx, cy;
    if(r){ const x=Math.max(4,r.left-pad), y=Math.max(4,r.top-pad), w=Math.min(vw-x-4,r.width+pad*2), h=Math.min(vh-y-4,r.height+pad*2);
      Object.assign(spot.style,{left:x+"px",top:y+"px",width:w+"px",height:h+"px"}); spot.classList.add("on");
      const below=y+h+m, above=y-ch-m, right=x+w+m, left=x-cw-m;
      if(below+ch<=vh-8){ cy=below; cx=x+w/2-cw/2; } else if(above>=8){ cy=above; cx=x+w/2-cw/2; }
      else if(right+cw<=vw-8){ cx=right; cy=y+h/2-ch/2; } else if(left>=8){ cx=left; cy=y+h/2-ch/2; }
      else { cx=vw/2-cw/2; cy=vh-ch-24; } }
    else { Object.assign(spot.style,{left:vw/2+"px",top:vh/2+"px",width:"0px",height:"0px"}); spot.classList.remove("on"); cx=vw/2-cw/2; cy=vh/2-ch/2; }
    card.style.transform=`translate(${Math.round(Math.max(8,Math.min(cx,vw-cw-8)))}px,${Math.round(Math.max(8,Math.min(cy,vh-ch-8)))}px)`; }
  async function go(n){ if(n<0||n>=STEPS.length)return; const my=++token, s=STEPS[n]; i=n;
    card.classList.add("swap");
    if(s.pre){ try{ s.pre(); }catch(e){} await sleep(430); } else await sleep(140);
    if(my!==token||!on)return;
    $("h3",card).innerHTML=s.t; $("p",card).innerHTML=s.x;
    $$(".tour-dots i",card).forEach((d,k)=>{ d.classList.toggle("on",k===n); d.classList.toggle("past",k<n); });
    $(".tour-back",card).style.visibility=n?"visible":"hidden";
    $(".tour-next",card).textContent=n===STEPS.length-1?"Finish ✨":n===0?"Show me around":"Next";
    $(".tour-skip",card).style.visibility=n===STEPS.length-1?"hidden":"visible";
    place(s); card.classList.remove("swap"); $(".tour-next",card).focus({preventScroll:true}); }
  function start(){ if(on)return; on=true; opened=[]; toggleLauncher(false); $("#powermenu").classList.remove("show");
    build(); addEventListener("keydown",onKey,true); addEventListener("resize",onResize); go(0); }
  function end(completed){ if(!on)return; on=false; token++; localStorage.setItem("lumin-tour-done","1");
    removeEventListener("keydown",onKey,true); removeEventListener("resize",onResize);
    root.classList.remove("in"); const r=root; setTimeout(()=>r.remove(),420); closeOpened();
    if(completed){ Ach.unlock("tour"); } else toast("Tour skipped — replay it from Settings → About"); }
  return {start,end,done,active:()=>on};
})();

/* first sign-in / guest → mount files, first-boot trophy, tour */
async function onSessionReady(){ try{ await FSX.mount(); }catch(e){ console.error(e); }
  Ach.unlock("boot"); const h=new Date().getHours(); if(h<4)Ach.unlock("owl");
  if(CFG.refract>=80)Ach.unlock("lens");
  if(!Tour.done())setTimeout(()=>Tour.start(),700); }

/* ==================================================================
   DESKTOP — every app + your ~/Desktop files, drop-to-upload
   ================================================================== */
function renderDesktop(){ const di=$("#desktop-icons"); if(!di)return; di.innerHTML=""; di.setAttribute("role","list");
  const items=Object.keys(APPS).map(id=>({id,name:APPS[id].name,html:APPS[id].icon,open:()=>spawn(id,{multi:true})}));
  const dk=FS[HOME+"/Desktop"]; if(dk&&FSX.isMounted())dk.children.filter(c=>!c.startsWith(".")).forEach(c=>{ const p=HOME+"/Desktop/"+c; if(FS[p])items.push({path:p,name:c,html:iconForPath(p),open:()=>openPath(p)}); });
  items.forEach(it=>{ const d=el("div","dicon"+(it.path?" file":""),`<div class="gi">${it.html}</div><span>${escapeHtml(it.name)}</span>`);
    d.tabIndex=0; d.setAttribute("role","listitem"); d.title=it.name+(it.path?"":" — double-click to open");
    d.onclick=e=>{ e.stopPropagation(); $$(".dicon.sel").forEach(x=>x.classList.remove("sel")); d.classList.add("sel"); };
    d.ondblclick=()=>it.open();
    d.onpointerup=e=>{ if(e.pointerType==="touch")it.open(); };
    d.onkeydown=e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); it.open(); } };
    if(it.path){ d.draggable=true; d.ondragstart=e=>{ e.dataTransfer.setData("text/lumin-path",it.path); e.dataTransfer.effectAllowed="move"; };
      if(FSX.kindOf(it.path,FS[it.path])==="image")FSX.thumbUrl(it.path).then(u=>{ if(u&&d.isConnected)$(".gi",d).innerHTML=`<img class="fthumb" src="${u}" alt="" draggable="false">`; }); }
    di.appendChild(d); });
}
document.addEventListener("lumin-fs",()=>renderDesktop());
window.addEventListener("DOMContentLoaded",()=>{
  const scr=$("#screen"); if(!scr)return;
  const ov=el("div","desk-drop",`<div>⬆ Drop to add to your Desktop</div>`); scr.appendChild(ov);
  const types=e=>e.dataTransfer?[...e.dataTransfer.types]:[];
  let t=0; const hide=()=>ov.classList.remove("show");
  scr.addEventListener("pointerdown",e=>{ if(!e.target.closest(".dicon"))$$(".dicon.sel").forEach(x=>x.classList.remove("sel")); });
  scr.addEventListener("dragover",e=>{ if(e.target.closest(".win"))return; const ty=types(e); if(!ty.includes("Files")&&!ty.includes("text/lumin-path"))return;
    e.preventDefault(); if(ty.includes("Files")){ ov.classList.add("show"); clearTimeout(t); t=setTimeout(hide,180); } });
  scr.addEventListener("drop",async e=>{ hide(); if(e.target.closest(".win"))return; e.preventDefault();
    let lps=[]; try{ lps=JSON.parse(e.dataTransfer.getData("text/lumin-paths")||"[]"); }catch(_){} const lp=e.dataTransfer.getData("text/lumin-path"); if(!lps.length&&lp)lps=[lp];
    if(lps.length){ let n=0; for(const p of lps){ if(FS[p]&&FSX.parent(p)!==HOME+"/Desktop"){ try{ FSX.move(p,HOME+"/Desktop",FS[HOME+"/Desktop/"+FSX.base(p)]?FSX.unique(HOME+"/Desktop",FSX.base(p)):undefined); n++; }catch(err){ toast(err.message); } } } if(n)toast(`Moved ${n} item${n>1?"s":""} to Desktop`); return; }
    if(e.dataTransfer.files.length){ const ps=await FSX.upload(e.dataTransfer.files,HOME+"/Desktop"); toast(`⬆ Added ${ps.length} file${ps.length>1?"s":""} to your Desktop`); } });
  // never let a stray drop navigate away from GodlyOS
  addEventListener("dragover",e=>{ if(types(e).includes("Files"))e.preventDefault(); });
  addEventListener("drop",e=>{ if(types(e).includes("Files"))e.preventDefault(); });
});

/* ==================================================================
   TERMINAL EXTRAS
   ================================================================== */
const PRISM=[
"              ▄▄",
"            ▄████▄",
"          ▄███▀▀███▄",
"        ▄███▀ ▄▄ ▀███▄",
"      ▄███▀ ▄████▄ ▀███▄",
"    ▄███▀ ▄███▀▀███▄ ▀███▄",
"    ▀███▄ ▀███▄▄███▀ ▄███▀",
"      ▀███▄ ▀████▀ ▄███▀",
"        ▀███▄ ▀▀ ▄███▀",
"          ▀███▄▄███▀",
"            ▀████▀",
"              ▀▀"];
function prismLine(line,row,width){ let out="", run="", hue=null; const pad=line.padEnd(width||0);
  for(let c=0;c<pad.length;c++){ const ch=pad[c], h=Math.round((300-(c*5.2+row*11))%360+360)%360, hq=ch===" "?hue:Math.round(h/12)*12;
    if(hq!==hue&&run){ out+=hue==null?escapeHtml(run):`<span style="color:hsl(${hue},95%,68%)">${escapeHtml(run)}</span>`; run=""; }
    hue=hq; run+=ch; }
  if(run)out+=hue==null?escapeHtml(run):`<span style="color:hsl(${hue},95%,68%)">${escapeHtml(run)}</span>`; return out; }
function prismLogoHTML(){ return `<div class="logo prism">${PRISM.map((l,r)=>prismLine(l,r)).join("\n")}</div>`; }
function browserName(){ const d=navigator.userAgentData; if(d&&d.brands){ const b=d.brands.find(x=>!/not.?a.?brand|chromium/i.test(x.brand))||d.brands.find(x=>/chromium/i.test(x.brand)); if(b)return `${b.brand} ${b.version} on ${d.platform||"web"}`; }
  const u=navigator.userAgent, m=u.match(/(Firefox|Edg|OPR|Chrome|Version)\/(\d+)/); const n=m?({Edg:"Edge",OPR:"Opera",Version:"Safari"}[m[1]]||m[1])+" "+m[2]:"Browser"; return n+" on "+(/Windows/.test(u)?"Windows":/Mac/.test(u)?"macOS":/Android/.test(u)?"Android":/iPhone|iPad/.test(u)?"iOS":/Linux/.test(u)?"Linux":"web"); }
function uptimeStr(){ const s=Math.floor(performance.now()/1000), h=Math.floor(s/3600), m=Math.floor(s%3600/60); return h?`${h}h ${m}m`:m?`${m} min${m>1?"s":""}`:`${s} secs`; }
function neofetchHTML(cols){
  const t=THEMES[CFG.theme]||{}, wsel=WP.sel(CFG.theme), wname=typeof wsel==="string"?FSX.base(wsel.slice(5)):((WALLS[CFG.theme]||[])[wsel]||{}).name||"";
  const files=Object.values(FS).filter(n=>n.type==="file").length, ups=Object.values(FS).filter(n=>n.blob).length;
  const K=(k,v)=>`<span class="nf-k">${k}</span>: ${v}`;
  const info=[`<span class="nf-k">god</span>@<span class="nf-k">godlyos</span>`,"<span class=dim>───────────────</span>",
    K("OS","GodlyOS 2.1 (web edition)"),K("Host",escapeHtml(browserName())),K("Kernel","6.9.0-web"),K("Uptime",uptimeStr()),
    K("Packages",`${Object.keys(APPS).length} apps · ${Object.keys(THEMES).length} themes`),K("Shell","lsh 2.1"),
    K("Resolution",`${screen.width}x${screen.height}${devicePixelRatio>1?" @"+(+devicePixelRatio.toFixed(2))+"x":""}`),K("DE","Radiance (liquid glass)"),
    K("Theme",`${t.name||CFG.theme}${wname?" ["+escapeHtml(wname)+"]":""}`),K("Icons","Godly Squircle"),
    K("CPU",`${navigator.hardwareConcurrency||"?"} threads`),K("Memory",navigator.deviceMemory?`≈${navigator.deviceMemory} GB`:(performance.memory?humanSize(performance.memory.usedJSHeapSize)+" heap":"n/a")),
    K("Battery",batInfo?batInfo.pct+"%"+(batInfo.charging?" ⚡":""):"…"),K("Files",`${files} · ${ups} uploaded`),"",
    ["#ff5f6d","#ffc371","#ffe66d","#7ee081","#4fd1c5","#5aa9ff","#9b7bff","#ff7ad9"].map(c=>`<span style="color:${c}">███</span>`).join("")];
  const W=30; let out="";
  if((cols||99)<62||innerWidth<640){ PRISM.forEach((l,i)=>out+=prismLine(l,i)+"\n"); return `<div class="art">${out}\n${info.join("\n")}</div>`; } // narrow: logo above the info
  const rows=Math.max(PRISM.length+2,info.length), off=1; for(let r=0;r<rows;r++){ const li=r-off; const L=li>=0&&li<PRISM.length?prismLine(PRISM[li],li,W):" ".repeat(W); out+=L+"  "+(info[r]||"")+"\n"; }
  return `<div class="art">${out.trimEnd()}</div>`; }
function rainbowHTML(text,off){ off=off||Math.random()*360; return [...String(text)].map((ch,i)=>ch==="\n"||ch===" "?ch:`<span style="color:hsl(${(off+i*9)%360},95%,68%)">${escapeHtml(ch)}</span>`).join(""); }
/* banner: rasterise text with a heavy font, sample it into ▀ ▄ █ half-blocks */
function bannerHTML(text,maxCols){ maxCols=Math.max(20,maxCols||80); const words=String(text).trim().split(/\s+/).filter(Boolean); if(!words.length)return "";
  const FP=17, SX=1.18, cv=document.createElement("canvas"), g=cv.getContext("2d",{willReadFrequently:true}), font=`900 ${FP}px "Arial Black","Segoe UI Black",Impact,system-ui,sans-serif`;
  g.font=font; const width=s=>Math.ceil(g.measureText(s).width*SX)+2;
  const lines=[]; let cur=""; for(const w of words){ const t=cur?cur+" "+w:w; if(cur&&width(t)>maxCols){ lines.push(cur); cur=w; } else cur=t; } if(cur)lines.push(cur);
  const hueBase=Math.random()*360; let html="";
  for(const ln of lines){ const W=Math.min(width(ln),maxCols*3), H=FP+6; cv.width=W; cv.height=H; g.font=font; g.fillStyle="#fff"; g.setTransform(SX,0,0,1,1,0); g.fillText(ln,0,FP); g.setTransform(1,0,0,1,0,0);
    const d=g.getImageData(0,0,W,H).data, on=(x,y)=>y<H&&d[(y*W+x)*4+3]>105, rows=[];
    for(let y=0;y<H;y+=2){ let s=""; for(let x=0;x<W;x++){ const a=on(x,y), b=on(x,y+1); s+=a&&b?"█":a?"▀":b?"▄":" "; } rows.push(s.replace(/\s+$/,"")); }
    while(rows.length&&!rows[0])rows.shift(); while(rows.length&&!rows[rows.length-1])rows.pop();
    html+=rows.map(r=>{ let o=""; for(let x=0;x<r.length;x+=3){ const seg=r.slice(x,x+3); o+=seg.trim()?`<span style="color:hsl(${(hueBase+x*2.2)%360},95%,66%)">${seg}</span>`:seg; } return o; }).join("\n")+"\n\n"; }
  Ach.unlock("banner"); return `<div class="art banner">${html.trimEnd()}</div>`; }
function wrapWords(t,w){ const out=[]; String(t).split("\n").forEach(par=>{ let line=""; par.split(/\s+/).forEach(word=>{ while(word.length>w){ if(line){out.push(line);line="";} out.push(word.slice(0,w)); word=word.slice(w); } if((line+" "+word).trim().length>w){ out.push(line); line=word; } else line=(line+" "+word).trim(); }); out.push(line); }); return out.filter((l,i,a)=>l||i<a.length-1); }
function cowsayHTML(text,think){ const lines=wrapWords(text||"Moo.",36), w=Math.max(...lines.map(l=>l.length));
  const b=lines.length===1?[`${think?"(":"<"} ${lines[0]} ${think?")":">"}`]:lines.map((l,i)=>{ const p=l.padEnd(w); if(think)return `( ${p} )`; return i===0?`/ ${p} \\`:i===lines.length-1?`\\ ${p} /`:`| ${p} |`; });
  const k=think?"o":"\\";
  const art=[" "+"_".repeat(w+2),...b," "+"-".repeat(w+2),`        ${k}   ^__^`,`         ${k}  (oo)\\_______`,`            (__)\\       )\\/\\`,`                ||----w |`,`                ||     ||`].join("\n");
  Ach.unlock("cowsay"); return `<div class="art">${escapeHtml(art)}</div>`; }
const FORTUNES=["The cloud is just someone else's computer. GodlyOS is just your own browser.","Glass is simply sand that got its act together.","There are 10 kinds of people: those who read binary and those who don't.","It works on my machine. Good news — your machine is my machine.","Every expert was once a beginner who refused to close the terminal.","Refraction is just light changing its mind.","Commit early, commit often, commit to the bit.","A clean desktop is the sign of a very full Files app.","Today's forecast: 100% chance of liquid glass.","Hydrate. Then git push.","The best time to back up was yesterday. The second best is now.","You miss 100% of the windows you don't snap.","Keep calm and sudo on. (You still can't.)","Snow piles where windows rest. Be the window.","Bugs are just features you haven't explained yet.","Somewhere, a semicolon is missing you.","Weekend plans: rice the desktop, then rice the rice."];
const fortune=()=>FORTUNES[Math.random()*FORTUNES.length|0];
function termCols(api){ return Math.max(30,Math.floor((api.term.clientWidth-32)/7.85)); }
function refocus(api){ const inp=[...api.term.querySelectorAll(".term-in input")].pop(); if(inp)inp.focus({preventScroll:true}); }
function matrixRain(){ return new Promise(res=>{
  const cv=el("canvas","matrix-cv"), hint=el("div","matrix-hint","press any key or click to exit"); document.body.append(cv,hint);
  const D=Math.min(2,devicePixelRatio||1); cv.width=innerWidth*D; cv.height=innerHeight*D; const g=cv.getContext("2d");
  const fs=Math.round(16*D), cols=Math.ceil(cv.width/fs), CH="ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789ﾘｸﾞZ:=*+-<>¦";
  const drops=Array.from({length:cols},()=>-Math.random()*cv.height/fs*1.2), last=new Array(cols).fill(""), spd=Array.from({length:cols},()=>.55+Math.random()*.6);
  g.fillStyle="#000"; g.fillRect(0,0,cv.width,cv.height); requestAnimationFrame(()=>cv.classList.add("in"));
  let raf=0, t0=0;
  function frame(t){ raf=requestAnimationFrame(frame); if(t-t0<42)return; t0=t;
    g.fillStyle="rgba(0,0,0,.08)"; g.fillRect(0,0,cv.width,cv.height); g.font=`${fs}px "MS Gothic","Noto Sans Mono CJK JP",monospace`; g.textBaseline="top";
    for(let i=0;i<cols;i++){ const prevY=Math.floor(drops[i]); drops[i]+=spd[i]; const y=Math.floor(drops[i]); if(y===prevY)continue;
      const x=i*fs; if(last[i]){ g.fillStyle="#1fff6a"; g.fillText(last[i],x,(y-1)*fs); }
      const ch=CH[Math.random()*CH.length|0]; last[i]=ch; g.fillStyle="#e6ffe9"; g.shadowColor="#5dff9a"; g.shadowBlur=8*D; g.fillText(ch,x,y*fs); g.shadowBlur=0;
      if(y*fs>cv.height&&Math.random()>.97){ drops[i]=-Math.random()*8; last[i]=""; } } }
  raf=requestAnimationFrame(frame);
  const quit=e=>{ if(e)e.preventDefault(); removeEventListener("keydown",quit,true); removeEventListener("pointerdown",quit,true); cv.classList.remove("in"); hint.remove(); setTimeout(()=>{ cancelAnimationFrame(raf); cv.remove(); res(); },420); };
  setTimeout(()=>{ addEventListener("keydown",quit,true); addEventListener("pointerdown",quit,true); },400);
  Ach.unlock("matrix"); }); }
function confetti(){ const cv=el("canvas","fx-canvas"); document.body.appendChild(cv); const D=Math.min(2,devicePixelRatio||1); cv.width=innerWidth*D; cv.height=innerHeight*D; const g=cv.getContext("2d");
  const C=["#ff5f6d","#ffc371","#ffe66d","#7ee081","#4fd1c5","#5aa9ff","#9b7bff","#ff7ad9"], P=Array.from({length:220},()=>({x:cv.width/2+(Math.random()-.5)*cv.width*.3,y:cv.height*.55,vx:(Math.random()-.5)*26*D,vy:(-12-Math.random()*16)*D,r:Math.random()*6.283,vr:(Math.random()-.5)*.4,w:(6+Math.random()*7)*D,h:(3+Math.random()*4)*D,c:C[Math.random()*C.length|0]}));
  const t0=performance.now(); (function f(t){ const e=t-t0; g.clearRect(0,0,cv.width,cv.height); for(const p of P){ p.vy+=.5*D; p.vx*=.985; p.x+=p.vx; p.y+=p.vy; p.r+=p.vr; g.save(); g.translate(p.x,p.y); g.rotate(p.r); g.globalAlpha=Math.max(0,1-e/3600); g.fillStyle=p.c; g.fillRect(-p.w/2,-p.h/2,p.w,p.h); g.restore(); }
    if(e<3600)requestAnimationFrame(f); else cv.remove(); })(t0); }
function slTrain(api){ const T=["      ____                                   ","   __|[]_|___    _____________   ___________ ","  |  LUMIN   |==|  ░░  ░░  ░░ |=|  ░░  ░░  |","  |__________|  |_____________| |___________|"];
  const W=[" ~~(O)-(O)~~(O)    (O)    (O)    (O)    (O)  "," ~~(o)-(o)~~(o)    (o)    (o)    (o)    (o)  "]; const S=["    o O ○ °"," ° ○ O o   "];
  const host=api.add(el("div","line sl-wrap",`<pre class="sl"></pre>`)); const pre=$("pre",host); let k=0;
  const draw=()=>{ pre.textContent=[S[k%2],...T,W[k%2]].join("\n"); k++; }; draw(); const iv=setInterval(draw,140);
  const tw=api.term.clientWidth; const a=pre.animate([{transform:`translateX(${tw}px)`},{transform:"translateX(-110%)"}],{duration:3800,easing:"linear"});
  api.term.scrollTop=api.term.scrollHeight; a.onfinish=()=>{ clearInterval(iv); host.remove(); refocus(api); }; Ach.unlock("sl"); }
async function hackSeq(api){ const P=api.print, L=["Initializing quantum handshake","Bypassing mainframe firewall (it's made of glass)","Decrypting the 1337 layer","Reticulating splines","Downloading more RAM","Compiling liquid shaders","Injecting caffeine into the kernel","Rerouting through 7 proxies","Negotiating with the snowman"];
  P(`<span class="ok">[godly-sec] target acquired: localhost</span>`);
  for(const l of L){ const d=api.add(el("div","line","")); for(let p=0;p<=10;p++){ d.innerHTML=`<span class="ok">${l}…</span> <span class="dim">[${"█".repeat(p)}${"░".repeat(10-p)}] ${p*10}%</span>`; api.term.scrollTop=api.term.scrollHeight; await sleep(22+Math.random()*30); }
    P(`<span class="dim">${Array.from({length:3},()=>Math.random().toString(16).slice(2,10)).join(" ")}</span>`); }
  P(bannerHTML("ACCESS GRANTED",termCols(api))); P(`<span class="dim">(relax — it's all pretend. nothing was hacked except your sense of drama.)</span>`); Ach.unlock("hacker"); refocus(api); }
function calHTML(){ const d=new Date(), y=d.getFullYear(), m=d.getMonth(), first=new Date(y,m,1).getDay(), days=new Date(y,m+1,0).getDate();
  const title=d.toLocaleString(undefined,{month:"long",year:"numeric"}); let s=title.padStart(10+title.length/2|0)+"\nSu Mo Tu We Th Fr Sa\n"+"   ".repeat(first);
  for(let i=1;i<=days;i++){ const c=String(i).padStart(2); s+=(i===d.getDate()?`\u0000${c}\u0001`:c)+((first+i)%7===0?"\n":" "); }
  return `<div class="art">${escapeHtml(s).replace("\u0000",'<span class="cal-today">').replace("\u0001","</span>")}</div>`; }
function topHTML(){ const procs=[["godly-wm",.8+Math.random()*2,42],["glass-compositor",CFG.refractFx?3+Math.random()*6:.6,96],["lsh",.1+Math.random(),8]];
  if(snow.on)procs.push(["snowd",2+Math.random()*3,12]); windows.forEach((w,id)=>{ if(!w.min)procs.push([APPS[w.app].name.toLowerCase().replace(/\s+/g,"-"),Math.random()*9,20+Math.random()*180]); else procs.push([APPS[w.app].name.toLowerCase().replace(/\s+/g,"-")+" (zz)",0,18]); });
  const cores=Math.min(8,navigator.hardwareConcurrency||4), bar=p=>`<span class="ok">${"|".repeat(Math.round(p/5))}</span>${" ".repeat(20-Math.round(p/5))}`;
  let s=""; for(let c=0;c<cores;c++){ const p=Math.min(99,4+Math.random()*28); s+=`  ${String(c).padStart(2)}[${bar(p)}${p.toFixed(1).padStart(5)}%]`+(c%2?"\n":""); }
  const heap=performance.memory?`${humanSize(performance.memory.usedJSHeapSize)} / ${humanSize(performance.memory.jsHeapSizeLimit)}`:"n/a";
  s+=`\n  Mem[${heap}]   Tasks: ${procs.length}   Uptime: ${uptimeStr()}\n\n<span class="nf-k">    PID USER     CPU%   MEM  COMMAND</span>\n`;
  procs.sort((a,b)=>b[1]-a[1]).forEach((p,i)=>{ s+=`  ${String(1000+i*37+(p[0].length*13)%97).padStart(5)} god     ${p[1].toFixed(1).padStart(5)} ${(p[2]|0).toString().padStart(4)}M  ${escapeHtml(p[0])}\n`; });
  return `<div class="art">${s.trimEnd()}</div>`; }
function textOf(seg,api){ const [c,...a]=seg.trim().split(/\s+/);
  if(c==="echo")return a.join(" "); if(c==="fortune")return fortune(); if(c==="date")return new Date().toString(); if(c==="whoami")return "god";
  if(c==="uname")return "Linux godlyos 6.9.0-web x86_64"; if(c==="pwd")return api.getCwd();
  if(c==="cat"&&a[0]){ const n=FS[api.resolve(a[0])]; return n&&n.content!=null?n.content:null; } return null; }
function lsColor(p,name){ const n=FS[p], k=FSX.kindOf(p,n), e=escapeHtml(name);
  return k==="dir"?`<span class="pr2">${e}/</span>`:{image:`<span class="t-img">${e}</span>`,audio:`<span class="t-aud">${e}</span>`,video:`<span class="t-vid">${e}</span>`,pdf:`<span class="t-pdf">${e}</span>`,disc:`<span class="t-dsk">${e}</span>`,archive:`<span class="t-arc">${e}</span>`}[k]||(name.endsWith(".sh")?`<span class="ok">${e}</span>`:e); }

/* "rm -rf /" and friends — with or without sudo, however it is spelled */
function isBadIdea(raw){ const s=raw.trim().replace(/\s+/g," ");
  if(/:\s*\(\s*\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/.test(s))return true;                       // fork bomb
  const tk=s.split(" ").filter(x=>!/^(sudo|doas|-[a-qs-zA-QS-Z]+)$/.test(x)||/^-+r?m$/.test(x)); // drop sudo/doas and its flags
  const isRm=/^-*rm$/.test(tk[0]||""), rec=tk.some(x=>/^-[a-zA-Z]*[rR][a-zA-Z]*$/.test(x)&&!/^-+r?m$/.test(x)||x==="--recursive"||x==="--no-preserve-root");
  const root=tk.some(x=>["/","/*","~","~/","~/*","/home","/home/","/home/god","/home/god/","/etc","/bin","/usr","/boot","/dev","/var","--no-preserve-root"].includes(x));
  if(isRm&&rec&&root)return true;
  return /\bmkfs(\.\w+)?\b/.test(s)||/\bdd\b.*\bof=\/dev\/(sd|hd|nvme|disk|mmcblk)/.test(s)||/\bchmod\b.*-R\w*\s+(0?777|0?000)\s+\/(\s|$)/.test(s)
    ||/>\s*\/dev\/(sd|hd|nvme|disk)/.test(s)||/\bmv\s+(\/|~)\s+\/dev\/null\b/.test(s)||/\bwipefs\b/.test(s)||/\bshred\b.*\/dev\//.test(s); }
function badIdea(api){ const P=api.print, dim=s=>`<span class="dim">${s}</span>`; Ach.unlock("badidea");
  const steps=["/bin","/boot","/etc","/usr/lib","/home/god/Pictures","/home/god/Documents","/home/god/.bashrc","the window manager","the liquid glass","the dock","the will to live"];
  P(`<span class="er">⚠ removing everything…</span>`); let i=0;
  const iv=setInterval(()=>{ if(i<steps.length){ P(`<span class="er">removed '${steps[i]}'</span>`); i++; return; } clearInterval(iv);
    const s=$("#screen"); if(s&&!CFG.reduceMotion){ s.classList.remove("bad-shake"); void s.offsetWidth; s.classList.add("bad-shake"); setTimeout(()=>s.classList.remove("bad-shake"),900); }
    setTimeout(()=>P(`<span class="ok">…just kidding.</span> ${dim("🛡 GodlyOS is made of tempered glass. Nothing was deleted.")}\n💣 <b>Bad Idea</b> ${dim("— maybe don't run that on a real computer.")}`),700); },110); }
function termHook(cmd,args,api,raw){
  const P=api.print, er=s=>P(`<span class="er">${s}</span>`), dim=s=>`<span class="dim">${s}</span>`;
  if(isBadIdea(raw)){ badIdea(api); return true; }
  // pipes:  fortune | cowsay   echo hi | banner   date | lolcat
  if(raw.includes("|")&&!/^(sudo\s+)?echo\s+["'].*\|.*["']/.test(raw)){ const parts=raw.split("|").map(s=>s.trim()); const left=parts[0], right=parts[1]||"";
    const txt=textOf(left,api); if(txt==null){ er(`pipe: “${escapeHtml(left.split(/\s+/)[0])}” can't be piped — try echo, fortune, date, whoami, cat`); return true; }
    const rc=right.split(/\s+/)[0];
    if(rc==="cowsay"||rc==="cowthink")P(cowsayHTML(txt,rc==="cowthink")); else if(rc==="lolcat")P(rainbowHTML(escapeHtml(txt).length?txt:"")); else if(rc==="banner"||rc==="figlet"||rc==="toilet")P(bannerHTML(txt,termCols(api)));
    else if(rc==="wc")P(`${txt.split("\n").length}  ${txt.split(/\s+/).filter(Boolean).length}  ${txt.length}`); else if(rc==="rev")P(escapeHtml([...txt].reverse().join(""))); else if(rc==="tr"||rc==="upper")P(escapeHtml(txt.toUpperCase()));
    else er("pipe: supported: | cowsay  | cowthink  | lolcat  | banner  | wc  | rev  | upper"); return true; }
  const a0=args[0];
  switch(cmd){
    case "help": P(`<span class="nf-k">GodlyOS shell · lsh 2.1</span>
<b class="h-files">files  </b> ls [-la]  cd  pwd  cat  open &lt;file|app&gt;  mkdir  touch  rm [-r]  mv  cp  nano &lt;file&gt;  upload
<b class="h-sys">system </b> neofetch  top  uptime  cal  date  whoami  uname  battery  history  ping &lt;host&gt;  clear  exit
<b class="h-desk">desktop</b> theme &lt;name&gt;  wallpaper [n|file]  set &lt;blur|bounce|speed|glass&gt; &lt;0-100&gt;  snow [on|off|clear]  tour  achievements
<b class="h-fun">fun    </b> matrix  banner &lt;text&gt;  cowsay &lt;text&gt;  fortune  lolcat &lt;text&gt;  sl  hack  party  coffee  flip  beep
<b class="h-pipe">pipes  </b> fortune | cowsay    echo hello | banner    date | lolcat    echo hi &gt; note.txt
<b class="h-apps">apps   </b> ${Object.keys(APPS).join("  ")}
${dim("tip: ↑/↓ for history · Tab completes names · some commands unlock 🏆")}`); return true;
    case "neofetch": case "fastfetch": case "screenfetch": P(neofetchHTML(termCols(api))); Ach.unlock("neofetch"); return true;
    case "ls": case "ll": case "la": case "dir": { const fl=args.filter(a=>a.startsWith("-")).join(""), all=/a/.test(fl)||cmd!=="ls"&&cmd!=="dir", long=/l/.test(fl)||cmd==="ll";
      const d=api.resolve(args.find(a=>!a.startsWith("-"))), n=FS[d]; if(!n){ er(`ls: cannot access '${escapeHtml(args.find(a=>!a.startsWith("-"))||"")}': No such file or directory`); return true; }
      if(n.type!=="dir"){ P(lsColor(d,FSX.base(d))); return true; }
      let names=n.children.slice().sort((x,y)=>x.localeCompare(y,undefined,{numeric:true,sensitivity:"base"})); if(!all)names=names.filter(c=>!c.startsWith("."));
      if(!names.length){ P(dim("(empty)")); return true; }
      if(long)P(names.map(c=>{ const p=FSX.join(d,c), f=FS[p], isd=f&&f.type==="dir", dt=new Date(f&&f.mtime||Date.now()-864e5*3);
        return `${isd?"drwxr-xr-x":"-rw-r--r--"}  god    ${(isd?"-":humanSize(f&&f.size)).padStart(9)}  ${dt.toLocaleDateString(undefined,{month:"short",day:"2-digit"})}  ${lsColor(p,c)}`; }).join("\n"));
      else P(names.map(c=>lsColor(FSX.join(d,c),c)).join("   ")); return true; }
    case "cat": { if(!args.length){ er("cat: missing file operand"); return true; }
      for(const a of args){ const p=api.resolve(a), n=FS[p]; if(!n)er(`cat: ${escapeHtml(a)}: No such file or directory`); else if(n.type==="dir")er(`cat: ${escapeHtml(a)}: Is a directory`);
        else if(n.content!=null)P(escapeHtml(n.content)||dim("(empty file)")); else P(dim(`binary file (${escapeHtml(n.mime||"unknown")}, ${humanSize(n.size)}) — try: open ${escapeHtml(a)}`)); } return true; }
    case "open": case "xdg-open": { if(!a0){ er("open: usage: open &lt;file|folder|app&gt;"); return true; } if(APPS[a0]){ spawn(a0,{multi:true}); P(`<span class="ok">launching ${a0}…</span>`); return true; }
      const p=api.resolve(args.join(" ")); if(!FS[p]){ er(`open: ${escapeHtml(args.join(" "))}: not a file or app`); return true; } openPath(p); P(`<span class="ok">opening ${escapeHtml(FSX.base(p)||"/")}…</span>`); return true; }
    case "nano": case "vim": case "vi": case "emacs": case "edit": case "code": { if(!a0){ spawn("editor",{multi:true}); return true; } const p=api.resolve(a0);
      try{ if(!FS[p])FSX.writeText(p,""); }catch(e){ er(cmd+": "+escapeHtml(e.message)); return true; }
      if(FS[p].type==="dir"){ er(`${cmd}: ${escapeHtml(a0)} is a directory`); return true; } openPath(p); if(cmd.startsWith("vi"))P(dim("(opened in Text Editor — and yes, you can exit this one)")); return true; }
    case "mkdir": { const fl=args.includes("-p"), list=args.filter(a=>a!=="-p"); if(!list.length){ er("mkdir: missing operand"); return true; }
      for(const a of list){ const p=api.resolve(a); if(FS[p]){ if(!fl)er(`mkdir: cannot create directory '${escapeHtml(a)}': File exists`); continue; }
        if(!FS[FSX.parent(p)]&&!fl){ er(`mkdir: cannot create directory '${escapeHtml(a)}': No such file or directory`); continue; }
        if(!FSX.validName(FSX.base(p))){ er("mkdir: invalid name"); continue; } FSX.ensureDir(p); } FSX.dirty(); return true; }
    case "touch": { if(!args.length){ er("touch: missing file operand"); return true; }
      for(const a of args){ const p=api.resolve(a); if(FS[p]){ FS[p].mtime=Date.now(); FSX.dirty(false); continue; } try{ FSX.writeText(p,""); }catch(e){ er("touch: "+escapeHtml(e.message)); } } return true; }
    case "rm": case "rmdir": { const fl=args.filter(a=>a.startsWith("-")).join(""), rec=/r/i.test(fl)||cmd==="rmdir", force=/f/.test(fl), list=args.filter(a=>!a.startsWith("-"));
      if(!list.length){ er(cmd+": missing operand"); return true; }
      (async()=>{ for(const a of list){ const p=api.resolve(a);
        if(p==="/"){ P(`<span class="er">rm: it is dangerous to operate recursively on '/'</span>\n${dim("🛡 GodlyOS is made of tempered glass. Nice try though.")}`); continue; }
        const n=FS[p]; if(!n){ if(!force)er(`rm: cannot remove '${escapeHtml(a)}': No such file or directory`); continue; }
        if(n.type==="dir"&&!rec){ er(`rm: cannot remove '${escapeHtml(a)}': Is a directory (use rm -r)`); continue; }
        try{ await FSX.remove(p); }catch(e){ er("rm: "+escapeHtml(e.message)); } } })(); return true; }
    case "mv": { if(args.length<2){ er("mv: usage: mv &lt;source&gt; &lt;dest&gt;"); return true; } const s=api.resolve(args[0]), t=api.resolve(args[1]);
      if(!FS[s]){ er(`mv: cannot stat '${escapeHtml(args[0])}': No such file or directory`); return true; }
      try{ if(FS[t]&&FS[t].type==="dir")FSX.move(s,t); else FSX.move(s,FSX.parent(t),FSX.base(t)); }catch(e){ er("mv: "+escapeHtml(e.message)); } return true; }
    case "cp": { if(args.length<2){ er("cp: usage: cp &lt;source&gt; &lt;dest&gt;"); return true; } const s=api.resolve(args[0]); let t=api.resolve(args[1]);
      if(!FS[s]){ er(`cp: cannot stat '${escapeHtml(args[0])}': No such file or directory`); return true; } if(FS[s].type==="dir"){ er("cp: copying folders isn't supported (yet)"); return true; }
      if(FS[t]&&FS[t].type==="dir")t=FSX.join(t,FSX.unique(t,FSX.base(s))); else if(FS[t]){ er(`cp: '${escapeHtml(args[1])}' already exists`); return true; }
      FSX.copy(s,t).catch(e=>er("cp: "+escapeHtml(e.message))); return true; }
    case "echo": { const m=raw.match(/^echo\s+(.*?)\s*(>>?)\s*(\S+)\s*$/); if(!m)return false;
      let txt=m[1].replace(/^["'](.*)["']$/,"$1"); try{ FSX.writeText(api.resolve(m[3]),txt+"\n",m[2]===">>"); }catch(e){ er("echo: "+escapeHtml(e.message)); } return true; }
    case "upload": { const dir=api.getCwd(); pickFiles(null,true).then(async f=>{ if(!f.length){ P(dim("upload: nothing selected")); return; } const ps=await FSX.upload(f,dir); P(ps.map(p=>`<span class="ok">⬆</span> ${lsColor(p,FSX.base(p))}`).join("\n")); refocus(api); }); P(dim("choose files to upload into "+escapeHtml(dir.replace(HOME,"~"))+" …")); return true; }
    case "wallpaper": case "wall": { const vs=WALLS[CFG.theme]||[], cur=WP.sel(CFG.theme);
      if(!a0){ P(`<span class="nf-k">${THEMES[CFG.theme].name} wallpapers</span>\n`+vs.map((v,i)=>`  ${i+1}. ${v.name}${cur===i?"  <span class=ok>● current</span>":""}`).join("\n")+(typeof cur==="string"?`\n  ★ ${escapeHtml(FSX.base(cur.slice(5)))} <span class=ok>● current</span>`:"")+`\n${dim("wallpaper &lt;number&gt; · wallpaper &lt;image file&gt;")}`); return true; }
      const n=parseInt(a0); if(String(n)===a0&&n>=1&&n<=vs.length){ setWall(n-1); P(`<span class="ok">wallpaper → ${vs[n-1].name}</span>`); return true; }
      const p=api.resolve(args.join(" ")); if(FS[p]&&FSX.kindOf(p,FS[p])==="image"){ setWall("file:"+p); P(`<span class="ok">wallpaper → ${escapeHtml(FSX.base(p))}</span>`); } else er("wallpaper: not a number or an image file"); return true; }
    case "banner": case "figlet": case "toilet": if(!args.length){ er(cmd+": usage: "+cmd+" &lt;text&gt;"); return true; } P(bannerHTML(args.join(" "),termCols(api))); return true;
    case "cowsay": case "cowthink": P(cowsayHTML(args.join(" ")||fortune(),cmd==="cowthink")); return true;
    case "fortune": P(`<span class="nf-k">❝</span> ${escapeHtml(fortune())}`); return true;
    case "lolcat": case "rainbow": P(rainbowHTML(args.join(" ")||"taste the rainbow")); return true;
    case "matrix": case "cmatrix": P(`<span class="ok">entering the matrix…</span>`); setTimeout(()=>matrixRain().then(()=>{ P(dim("welcome back.")); refocus(api); }),500); return true;
    case "sl": slTrain(api); return true;
    case "hack": case "hacker": case "hollywood": hackSeq(api); return true;
    case "party": case "confetti": confetti(); P(rainbowHTML("🎉 party time! 🎉")); Ach.unlock("party"); return true;
    case "snow": case "let": { if(cmd==="let"&&args.join(" ").toLowerCase()!=="it snow")return false;
      const sub=cmd==="let"?"on":(a0||"on");
      if(sub==="on"){ startSnow(); P(`<span class="ok">❄ let it snow</span> ${dim("· snow off · snow clear · push piles with your cursor")}`); }
      else if(sub==="off"){ stopSnow(); P(dim("snow stopped"+(CFG.theme==="christmas"?" (switch themes and back to bring it back)":""))); }
      else if(sub==="clear"){ const n=snowClear(); P(n>2?`<span class="ok">❄ swept!</span>`:dim("nothing to clear")); }
      else er("snow: on | off | clear"); return true; }
    case "achievements": case "trophies": spawn("trophies"); P(`🏆 ${Ach.count()} / ${ACH_LIST.length} unlocked`); return true;
    case "tour": Tour.start(); return true;
    case "top": case "htop": case "btop": P(topHTML()); return true;
    case "uptime": P(` ${new Date().toLocaleTimeString()} up ${uptimeStr()},  1 user,  load average: ${(Math.random()*.6+.1).toFixed(2)}, ${(Math.random()*.5+.1).toFixed(2)}, ${(Math.random()*.4+.1).toFixed(2)}`); return true;
    case "cal": P(calHTML()); return true;
    case "history": P(api.history.map((h,i)=>`${String(i+1).padStart(4)}  ${escapeHtml(h)}`).join("\n")||dim("(empty)")); return true;
    case "ping": { if(!a0){ er("ping: usage: ping &lt;host&gt;"); return true; } const host=escapeHtml(a0); P(`PING ${host}: 56 data bytes`); let n=0, sum=0;
      const iv=setInterval(()=>{ const ms=8+Math.random()*34; sum+=ms; P(`64 bytes from ${host}: icmp_seq=${n} ttl=57 time=${ms.toFixed(1)} ms`); if(++n>=4){ clearInterval(iv); P(dim(`--- ${host} ping statistics ---\n4 packets transmitted, 4 received, 0% packet loss · avg ${(sum/4).toFixed(1)} ms (simulated)`)); } },420); return true; }
    case "exit": case "logout": api.close(); return true;
    case "reboot": reboot("reboot"); return true;
    case "poweroff": case "shutdown": case "halt": reboot("off"); return true;
    case "lock": lock(); return true;
    case "coffee": case "brew": P(`<div class="art"><span class="dim">       ( (</span>\n<span class="dim">        ) )</span>\n     ........\n     |      |]\n     \\      /\n      \`----'</div><span class="ok">☕ coffee brewed.</span> ${dim("productivity +20%")}`); Ach.unlock("coffee"); return true;
    case "flip": case "tableflip": P("(╯°□°)╯︵ ┻━┻"); setTimeout(()=>{ P("┬─┬ノ( º _ ºノ)  "+dim("please respect the furniture")); refocus(api); },1100); return true;
    case "beep": Ach.chime(); P(dim("*beep*")); return true;
    case "make": if(args.join(" ")==="me a sandwich"){ P("What? Make it yourself."); return true; } return false;
    case "sudo": { const rest=args.join(" ");
      if(rest==="make me a sandwich"){ P("Okay. 🥪"); Ach.unlock("sudo"); }
      else if(/^rm\s+-\w*r\w*\s+\/\s*$/.test(rest)||rest==="rm -rf /*"){ P(`<span class="er">sudo: permission denied</span>\n${dim("🛡 GodlyOS is made of tempered glass. Nice try though.")}`); }
      else if(rest==="!!"){ P(dim("sudo !!: still no.")); }
      else P(dim("god is not in the sudoers file. This incident will be reported. 😏")+"\n"+dim("(…you could always ask nicely: sudo make me a sandwich)")); return true; }
    case "apt": case "apt-get": case "pacman": case "dnf": case "yum": case "zypper": case "brew": case "snap": case "flatpak":
      P(`📦 ${escapeHtml(cmd)}: everything you need is already installed. ${dim("GodlyOS ships complete.")}`); return true;
  }
  return false;
}

/* ---------- register the new apps + expose modules to luminos.js ---------- */
APPS.files.build=buildFilesX;
APPS.viewer={name:"Viewer",icon:Icon("viewer"),w:780,h:540,build:buildViewer};
APPS.trophies={name:"Achievements",icon:Icon("trophies"),w:680,h:560,build:buildTrophies};
window.FSX=FSX; window.Ach=Ach; window.Tour=Tour;