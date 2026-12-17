/* ==================================================================
   GodlyOS — lumin-files.js
   Files 3: a Dolphin-style file manager.
   · real ZIP / TAR / TAR.GZ / GZ compression and extraction (no libraries)
   · right-click menus, cut / copy / paste between windows, duplicate,
     inline rename, Trash with restore, undo, properties with checksums
   · icons / compact / details views, sorting, hidden files, zoom,
     recursive search, editable location bar, split view, info panel,
     rubber-band selection, drag & drop with Move/Copy menu, type-ahead
   · Archive viewer (like Ark) and zip / unzip / tar in the terminal
   Loads after lumin-extras.js.
   ================================================================== */
const TRASH=HOME+"/.local/share/Trash";
const FM={clip:null,undo:[],est:null,estT:0};
function fmPrefs(){ const s=cfgObj("files"), d={view:"icons",sort:"name",desc:false,hidden:false,zoom:64,info:false,foldersFirst:true,preview:true};
  for(const k in d) if(!(k in s)) s[k]=d[k]; return s; }
let _fmSaveT=0; const fmSave=()=>{ clearTimeout(_fmSaveT); _fmSaveT=setTimeout(persistPrefs,400); };
const fmNice=p=>p===HOME?"Home":p.startsWith(HOME+"/")?"~"+p.slice(HOME.length):p;
const fmDate=ms=>ms?new Date(ms).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"}):"—";
const fmIsTrash=p=>p===TRASH||p.startsWith(TRASH+"/");
const TYPE_NAME={zip:"ZIP archive",gz:"Gzip archive",tgz:"Tar archive (gzip)",tar:"Tar archive","7z":"7-Zip archive",rar:"RAR archive",xz:"XZ archive",
  png:"PNG image",jpg:"JPEG image",jpeg:"JPEG image",gif:"GIF image",webp:"WebP image",svg:"SVG image",avif:"AVIF image",bmp:"Bitmap image",ico:"Icon",
  mp3:"MP3 audio",wav:"WAV audio",ogg:"Ogg audio",flac:"FLAC audio",m4a:"MPEG-4 audio",aac:"AAC audio",opus:"Opus audio",
  mp4:"MPEG-4 video",webm:"WebM video",mov:"QuickTime video",mkv:"Matroska video",pdf:"PDF document",iso:"Disk image",
  txt:"Plain text",md:"Markdown",json:"JSON",js:"JavaScript",ts:"TypeScript",css:"CSS stylesheet",html:"HTML document",htm:"HTML document",csv:"CSV spreadsheet",
  py:"Python script",sh:"Shell script",rc:"Config file",xml:"XML document",yml:"YAML",yaml:"YAML",c:"C source",cpp:"C++ source",rs:"Rust source",go:"Go source"};
function fmType(p,n){ if(!n)return ""; if(n.type==="dir")return "Folder"; if(/\.(tar\.gz|tgz)$/i.test(p))return TYPE_NAME.tgz; const e=FSX.extOf(p); return TYPE_NAME[e]||(e?e.toUpperCase()+" file":"File"); }
function fmStem(p){ const n=FS[p], b=FSX.base(p); if(n&&n.type==="dir")return b; const m=b.match(/^(.+?)(\.tar\.gz|\.tgz|\.[^.]+)?$/); return (m&&m[1])||b; }
function fmUnique(dir,name){ if(!FS[FSX.join(dir,name)])return name; const m=name.match(/^(.+?)((?:\.tar)?\.[^.\/]+)?$/), stem=m[1], ext=m[2]||""; let i=2; while(FS[FSX.join(dir,`${stem} (${i})${ext}`)])i++; return `${stem} (${i})${ext}`; }
function fmSize(p){ const n=FS[p]; if(!n)return 0; if(n.type!=="dir")return n.size||0; let s=0; for(const c of n.children)s+=fmSize(FSX.join(p,c)); return s; }
function fmCount(p,acc={files:0,dirs:0}){ const n=FS[p]; if(!n)return acc; if(n.type==="dir"){ for(const c of n.children){ const q=FSX.join(p,c); if(FS[q]&&FS[q].type==="dir"){acc.dirs++;fmCount(q,acc);} else acc.files++; } } return acc; }
function fmUndo(label,fn){ FM.undo.push({label,fn}); if(FM.undo.length>40)FM.undo.shift(); }
async function fmDoUndo(){ const u=FM.undo.pop(); if(!u){ toast("Nothing to undo"); return; } try{ await u.fn(); FSX.dirty(); toast("↶ Undid: "+u.label); }catch(e){ toast("Couldn't undo: "+e.message); } }
const fmClipEmit=()=>document.dispatchEvent(new CustomEvent("lumin-clip"));

/* ==================================================================
   ARC — ZIP / TAR / GZIP in plain JS (CompressionStream does the deflate)
   ================================================================== */
const Arc=(()=>{
  const T=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1; T[n]=c>>>0; }
  function crc32(u8){ let c=0xFFFFFFFF; for(let i=0;i<u8.length;i++)c=T[(c^u8[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
  const hasCS=typeof CompressionStream!=="undefined", hasDS=typeof DecompressionStream!=="undefined";
  const enc=new TextEncoder(), dec=new TextDecoder();
  async function pipe(u8,stream){ return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer()); }
  const STORE=new Set(["jpg","jpeg","png","gif","webp","avif","mp3","m4a","aac","ogg","opus","flac","mp4","webm","mov","mkv","zip","gz","tgz","7z","rar","xz","pdf","iso","woff2"]);
  function kind(name,head){
    if(head&&head[0]===0x50&&head[1]===0x4b&&(head[2]===3||head[2]===5))return "zip";
    const n=String(name).toLowerCase();
    if(n.endsWith(".zip"))return "zip"; if(/\.(tar\.gz|tgz)$/.test(n))return "tgz"; if(n.endsWith(".tar"))return "tar"; if(n.endsWith(".gz"))return "gz";
    if(/\.(7z|rar|xz|bz2|zst|lz|lzma)$/.test(n))return "other"; return null; }
  const supported=name=>{ const k=kind(name); return !!k&&k!=="other"; };
  function dos(ms){ const d=new Date(ms||Date.now()); return {time:(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),date:(Math.max(0,d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate()}; }
  const undos=(t,d)=>new Date(((d>>9)&127)+1980,((d>>5)&15)-1,d&31,(t>>11)&31,(t>>5)&63,(t&31)*2).getTime();

  /* entries: [{path:"folder/file.txt", dir:boolean, data:Uint8Array, mtime}] */
  async function zip(entries,prog){ const parts=[], cen=[]; let off=0, i=0;
    for(const e of entries){ const name=enc.encode(e.dir?e.path.replace(/\/?$/,"/"):e.path), data=e.dir?new Uint8Array(0):e.data, crc=e.dir?0:crc32(data);
      let comp=data, method=0;
      if(!e.dir&&hasCS&&data.length>80&&!STORE.has(FSX.extOf(e.path))){ const z=await pipe(data,new CompressionStream("deflate-raw")); if(z.length<data.length){ comp=z; method=8; } }
      const {time,date}=dos(e.mtime);
      const L=new DataView(new ArrayBuffer(30)); L.setUint32(0,0x04034b50,true); L.setUint16(4,20,true); L.setUint16(6,0x0800,true); L.setUint16(8,method,true);
      L.setUint16(10,time,true); L.setUint16(12,date,true); L.setUint32(14,crc,true); L.setUint32(18,comp.length,true); L.setUint32(22,data.length,true); L.setUint16(26,name.length,true);
      const C=new DataView(new ArrayBuffer(46)); C.setUint32(0,0x02014b50,true); C.setUint16(4,0x031E,true); C.setUint16(6,20,true); C.setUint16(8,0x0800,true); C.setUint16(10,method,true);
      C.setUint16(12,time,true); C.setUint16(14,date,true); C.setUint32(16,crc,true); C.setUint32(20,comp.length,true); C.setUint32(24,data.length,true); C.setUint16(28,name.length,true);
      C.setUint32(38,(e.dir?((0o40755<<16)|0x10):(0o100644<<16))>>>0,true); C.setUint32(42,off,true);
      parts.push(L.buffer,name,comp); cen.push(C.buffer,name); off+=30+name.length+comp.length;
      if(prog)prog(++i/entries.length); }
    let cs=0; cen.forEach(c=>cs+=c.byteLength);
    const E=new DataView(new ArrayBuffer(22)); E.setUint32(0,0x06054b50,true); E.setUint16(8,entries.length,true); E.setUint16(10,entries.length,true); E.setUint32(12,cs,true); E.setUint32(16,off,true);
    return new Blob([...parts,...cen,E.buffer],{type:"application/zip"}); }
  function unzip(buf){ const u8=new Uint8Array(buf), dv=new DataView(buf); let eo=-1;
    for(let i=u8.length-22;i>=Math.max(0,u8.length-65557);i--){ if(dv.getUint32(i,true)===0x06054b50){ eo=i; break; } }
    if(eo<0)throw new Error("this isn't a valid ZIP archive");
    const n=dv.getUint16(eo+10,true), cd=dv.getUint32(eo+16,true); if(cd===0xFFFFFFFF||n===0xFFFF)throw new Error("ZIP64 archives (over 4 GB) aren't supported");
    const utf=new TextDecoder("utf-8",{fatal:true}), lat=new TextDecoder("iso-8859-1"), out=[]; let p=cd;
    for(let k=0;k<n;k++){ if(dv.getUint32(p,true)!==0x02014b50)throw new Error("the archive is damaged");
      const flags=dv.getUint16(p+8,true), method=dv.getUint16(p+10,true), time=dv.getUint16(p+12,true), date=dv.getUint16(p+14,true), crc=dv.getUint32(p+16,true),
        cs=dv.getUint32(p+20,true), us=dv.getUint32(p+24,true), nl=dv.getUint16(p+28,true), xl=dv.getUint16(p+30,true), cl=dv.getUint16(p+32,true), lo=dv.getUint32(p+42,true);
      const nb=u8.subarray(p+46,p+46+nl); let path; try{ path=utf.decode(nb); }catch(e){ path=lat.decode(nb); }
      p+=46+nl+xl+cl; path=path.replace(/\\/g,"/"); const dir=path.endsWith("/");
      out.push({path:dir?path.slice(0,-1):path,dir,size:us,csize:cs,mtime:undos(time,date),locked:!!(flags&1),
        async get(){ if(flags&1)throw new Error(`“${path}” is password-protected`);
          const s=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true), raw=u8.subarray(s,s+cs); let data;
          if(method===0)data=raw; else if(method===8){ if(!hasDS)throw new Error("this browser can't decompress ZIP files"); data=await pipe(raw,new DecompressionStream("deflate-raw")); }
          else throw new Error(`“${path}” uses an unsupported compression method (${method})`);
          if(crc32(data)!==crc)throw new Error(`“${path}” is damaged (checksum mismatch)`); return data; } }); }
    return out.filter(e=>e.path&&!e.path.startsWith("__MACOSX/")&&!/(^|\/)\.DS_Store$/.test(e.path)); }

  function tar(entries,prog){ const parts=[]; let i=0;
    const pad=n=>new Uint8Array((512-n%512)%512);
    const header=(name,size,mtime,type,mode)=>{ const h=new Uint8Array(512), w=(s,o,l)=>{ const b=typeof s==="string"?enc.encode(s):s; h.set(b.subarray(0,l),o); };
      const oct=(v,l)=>Math.floor(v).toString(8).padStart(l-1,"0")+"\0";
      let nb=enc.encode(name), prefix="";
      if(nb.length>100){ const cut=name.lastIndexOf("/",name.length-2); if(cut>0&&enc.encode(name.slice(0,cut)).length<=155&&enc.encode(name.slice(cut+1)).length<=100){ prefix=name.slice(0,cut); name=name.slice(cut+1); } }
      w(name,0,100); w(oct(mode,8),100,8); w(oct(1000,8),108,8); w(oct(1000,8),116,8); w(oct(size,12),124,12); w(oct((mtime||Date.now())/1000,12),136,12);
      w("        ",148,8); w(type,156,1); w("ustar\0",257,6); w("00",263,2); w("god",265,32); w("god",297,32); if(prefix)w(prefix,345,155);
      let s=0; for(let j=0;j<512;j++)s+=h[j]; w(s.toString(8).padStart(6,"0")+"\0 ",148,8); return h; };
    for(const e of entries){ const name=e.dir?e.path.replace(/\/?$/,"/"):e.path, data=e.dir?new Uint8Array(0):e.data, nb=enc.encode(name);
      if(nb.length>255){ // PAX extended header carries the long path
        const rec=` path=${name}\n`; let len=enc.encode(rec).length, d=String(len).length; while(String(len+d).length!==d)d++;
        const px=enc.encode((len+d)+rec); parts.push(header("PaxHeader/"+name.slice(-80),px.length,e.mtime,"x",0o644),px,pad(px.length)); }
      parts.push(header(name.length>255?name.slice(-99):name,data.length,e.mtime,e.dir?"5":"0",e.dir?0o755:0o644),data,pad(data.length));
      if(prog)prog(++i/entries.length); }
    parts.push(new Uint8Array(1024)); return new Blob(parts,{type:"application/x-tar"}); }
  function untar(u8){ const out=[]; let p=0, longName=null, pax=null;
    const str=(o,l)=>{ let e=o; while(e<o+l&&u8[e])e++; return dec.decode(u8.subarray(o,e)); };
    const num=(o,l)=>parseInt(str(o,l).trim()||"0",8)||0;
    while(p+512<=u8.length){ let empty=true; for(let j=p;j<p+512;j++)if(u8[j]){ empty=false; break; } if(empty)break;
      const type=String.fromCharCode(u8[p+156]||48), size=num(p+124,12), mtime=num(p+136,12)*1000; let name=str(p,100);
      if(str(p+257,5)==="ustar"){ const pre=str(p+345,155); if(pre)name=pre+"/"+name; }
      const ds=p+512; p=ds+Math.ceil(size/512)*512;
      if(type==="L"){ longName=dec.decode(u8.subarray(ds,ds+size)).replace(/\0+$/,""); continue; }
      if(type==="x"){ const m=dec.decode(u8.subarray(ds,ds+size)).match(/\d+ path=([^\n]*)\n/); pax=m?m[1]:null; continue; }
      if(type==="g")continue;
      if(longName){ name=longName; longName=null; } if(pax){ name=pax; pax=null; }
      name=name.replace(/^\.\//,""); if(!name||name==="."||name==="./")continue;
      if(type==="5"){ out.push({path:name.replace(/\/$/,""),dir:true,size:0,mtime}); continue; }
      if(type!=="0"&&type!=="7")continue; // links & devices are skipped
      const data=u8.subarray(ds,ds+size); out.push({path:name,dir:false,size,mtime,get:async()=>data}); }
    return out; }

  async function list(blob,name){ const head=new Uint8Array(await blob.slice(0,4).arrayBuffer()); let k=kind(name,head);
    if(head[0]===0x1f&&head[1]===0x8b&&k!=="tgz")k="gz";
    if(k==="other"||!k)throw new Error("GodlyOS opens .zip, .tar, .tar.gz and .gz archives — not this format");
    if(k==="zip")return {kind:"zip",entries:unzip(await blob.arrayBuffer())};
    let u8=new Uint8Array(await blob.arrayBuffer());
    if(k==="tgz"||k==="gz"){ if(!hasDS)throw new Error("this browser can't decompress gzip"); u8=await pipe(u8,new DecompressionStream("gzip"));
      if(!(u8.length>262&&dec.decode(u8.subarray(257,262))==="ustar")){ const nm=FSX.base(name).replace(/\.gz$/i,"")||"file"; return {kind:"gz",entries:[{path:nm,dir:false,size:u8.length,mtime:Date.now(),get:async()=>u8}]}; }
      k="tgz"; }
    return {kind:k,entries:untar(u8)}; }
  async function pack(entries,fmt,prog){
    if(fmt==="zip")return zip(entries,prog);
    const t=tar(entries,prog); if(fmt==="tar")return t;
    if(!hasCS)throw new Error("this browser can't create gzip files — use ZIP");
    return new Blob([await pipe(new Uint8Array(await t.arrayBuffer()),new CompressionStream("gzip"))],{type:"application/gzip"}); }
  return {kind,supported,list,pack,zip,tar,crc32,hasCS,hasDS};
})();

/* gather files/folders into archive entries, paths relative to their parent folder */
async function fmGather(paths,skipped){ const out=[];
  for(const top of paths){ const baseDir=FSX.parent(top), cut=baseDir==="/"?1:baseDir.length+1;
    const walk=async p=>{ const n=FS[p]; if(!n)return; const rel=p.slice(cut);
      if(n.type==="dir"){ out.push({path:rel,dir:true,mtime:n.mtime}); for(const c of n.children.slice())await walk(FSX.join(p,c)); }
      else { const b=await FSX.blobOf(p); if(!b){ if(skipped)skipped.push(rel); return; } out.push({path:rel,dir:false,data:new Uint8Array(await b.arrayBuffer()),mtime:n.mtime}); } };
    await walk(top); }
  return out; }
const fmSafeRel=p=>String(p).split("/").filter(s=>s&&s!=="."&&s!=="..").map(s=>s.replace(/[\\:*?"<>|\x00-\x1f]/g,"_").slice(0,120)).join("/");
/* write entries under destDir. mode: here | auto (subfolder only if needed) | folder */
async function fmExtractEntries(arch,entries,destDir,mode,prog){
  const list=entries.map(e=>Object.assign({},e,{rel:fmSafeRel(e.path)})).filter(e=>e.rel);
  const tops=new Set(list.map(e=>e.rel.split("/")[0]));
  const oneFolder=tops.size===1&&list.some(e=>e.rel.includes("/")||e.dir);
  let root=destDir; const created=[];
  if(mode==="folder"||(mode==="auto"&&!oneFolder)){ root=FSX.join(destDir,fmUnique(destDir,fmStem(arch))); FSX.ensureDir(root); FS[root].mtime=Date.now(); created.push(root); }
  const map={}; if(root===destDir) for(const t of tops){ const u=fmUnique(destDir,t); map[t]=u; created.push(FSX.join(destDir,u)); }
  let i=0;
  for(const e of list){ const parts=e.rel.split("/"); if(map[parts[0]])parts[0]=map[parts[0]]; const full=FSX.join(root,parts.join("/"));
    if(e.dir){ FSX.ensureDir(full); if(e.mtime)FS[full].mtime=e.mtime; }
    else { const data=await e.get(); await FSX.putFile(FSX.parent(full),FSX.base(full),new Blob([data],{type:FSX.mimeOf(full)}),e.mtime,true); }
    if(prog)prog(++i/list.length); }
  FSX.dirty(); return {root,created:[...new Set(created)].filter(p=>FS[p]),files:list.filter(e=>!e.dir).length}; }

/* ==================================================================
   MENUS & DIALOGS
   ================================================================== */
let fmMenuState=null;
function fmCloseMenus(){ document.querySelectorAll(".fm-menu").forEach(m=>m.remove());
  if(fmMenuState){ removeEventListener("pointerdown",fmMenuState.off,true); removeEventListener("keydown",fmMenuState.key,true); removeEventListener("blur",fmCloseMenus); fmMenuState=null; } }
function fmMenu(items,x,y){ fmCloseMenus();
  const closeSubs=m=>{ if(m._child){ closeSubs(m._child); m._child.remove(); m._child=null; } m.querySelectorAll("button.open").forEach(b=>b.classList.remove("open")); };
  function mk(items,x,y,from){ const m=el("div","fm-menu"); m.setAttribute("role","menu"); m.tabIndex=-1;
    const list=[]; for(const it of items.filter(Boolean)){ if(it.sep&&(!list.length||list[list.length-1].sep))continue; list.push(it); } while(list.length&&list[list.length-1].sep)list.pop();
    for(const it of list){ if(it.sep){ m.appendChild(el("hr")); continue; }
      const b=el("button",it.danger?"danger":""); b.setAttribute("role","menuitem"); b.disabled=!!it.disabled;
      b.innerHTML=`<span class="mi">${it.check!=null?(it.check?"✓":""):(it.i||"")}</span><span class="ml">${escapeHtml(it.l)}</span>${it.sub?`<span class="arr">›</span>`:it.k?`<kbd>${it.k}</kbd>`:""}`;
      if(it.sub){ const open=()=>{ closeSubs(m); b.classList.add("open"); const r=b.getBoundingClientRect(); m._child=mk(it.sub,r.right-3,r.top-6,b); m._child._parent=m; m._child._btn=b; };
        b.onmouseenter=()=>{ clearTimeout(m._t); m._t=setTimeout(open,110); }; b.onclick=e=>{ e.stopPropagation(); open(); const f=$("button:not(:disabled)",m._child); if(f)f.focus(); }; b._open=open; }
      else { b.onmouseenter=()=>{ clearTimeout(m._t); m._t=setTimeout(()=>closeSubs(m),160); };
        b.onclick=e=>{ e.stopPropagation(); fmCloseMenus(); if(it.a)Promise.resolve().then(it.a).catch(err=>toast(err.message)); }; }
      m.appendChild(b); }
    document.body.appendChild(m); const r=m.getBoundingClientRect(); let L=x, Tp=y;
    if(L+r.width>innerWidth-6)L=from?from.getBoundingClientRect().left-r.width+3:innerWidth-r.width-6;
    if(Tp+r.height>innerHeight-6)Tp=Math.max(6,innerHeight-r.height-6);
    m.style.left=Math.max(6,L)+"px"; m.style.top=Tp+"px"; requestAnimationFrame(()=>m.classList.add("in")); return m; }
  const root=mk(items,x,y,null); root.focus({preventScroll:true});
  const off=e=>{ if(!e.target.closest(".fm-menu"))fmCloseMenus(); };
  const key=e=>{ const menus=[...document.querySelectorAll(".fm-menu")]; if(!menus.length)return; const a=document.activeElement;
    const cur=(a&&a.closest&&a.closest(".fm-menu"))||menus[menus.length-1], btns=[...cur.querySelectorAll(":scope>button:not(:disabled)")], i=btns.indexOf(a);
    if(e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); fmCloseMenus(); return; }
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){ e.preventDefault(); e.stopPropagation(); const n=btns.length; if(!n)return; btns[e.key==="ArrowDown"?(i+1)%n:(i-1+n)%n].focus(); }
    else if(e.key==="ArrowRight"&&a&&a._open){ e.preventDefault(); e.stopPropagation(); a._open(); const f=$("button:not(:disabled)",cur._child); if(f)f.focus(); }
    else if(e.key==="ArrowLeft"&&cur._parent){ e.preventDefault(); e.stopPropagation(); const p=cur._parent, b=cur._btn; closeSubs(p); if(b)b.focus(); }
    else if(e.key==="Tab"){ e.preventDefault(); } };
  fmMenuState={off,key}; setTimeout(()=>{ addEventListener("pointerdown",off,true); addEventListener("keydown",key,true); addEventListener("blur",fmCloseMenus); });
  return root; }
function fmDialog(host,{title,html="",buttons=[{l:"Cancel",v:null},{l:"OK",v:true,primary:true}],wide=false,onMount,collect}){
  return new Promise(res=>{ const m=el("div","fx-modal",`<div class="fx-box fm-dlg${wide?" wide":""}" role="dialog" aria-label="${escA(title)}"><b>${escapeHtml(title)}</b>${html}<div class="fx-row">${buttons.map((b,i)=>`<button class="btn${b.primary?" primary":""}${b.danger?" primary danger":""}" data-i="${i}">${escapeHtml(b.l)}</button>`).join("")}</div></div>`);
    host.appendChild(m); requestAnimationFrame(()=>m.classList.add("in"));
    let fin=false; const done=v=>{ if(fin)return; fin=true; m.classList.remove("in"); setTimeout(()=>m.remove(),180); res(v); };
    m.onclick=e=>{ const b=e.target.closest(".fx-row [data-i]"); if(b){ const B=buttons[+b.dataset.i]; done(B.v==null?null:(collect?collect(m,B.v):B.v)); } else if(e.target===m)done(null); };
    m.onkeydown=e=>{ e.stopPropagation(); if(e.key==="Escape")done(null);
      if(e.key==="Enter"&&!/TEXTAREA|BUTTON|SELECT/.test(e.target.tagName)){ e.preventDefault(); const pi=buttons.findIndex(b=>b.primary||b.danger); if(pi>=0)$(`.fx-row [data-i="${pi}"]`,m).click(); } };
    if(onMount)onMount(m,done);
    setTimeout(()=>{ const f=$("input.field,select",m)||$(`.fx-row [data-i="${buttons.length-1}"]`,m); if(f){ f.focus(); if(f.select&&f.dataset.sel!=="stem")f.select(); } },40); }); }
/* name clash while moving/copying → {choice: keep|replace|skip, all} */
function fmConflict(host,name,dir){ return fmDialog(host,{title:"File already exists",
  html:`<p>“${escapeHtml(name)}” already exists in ${escapeHtml(fmNice(dir))}.</p><label class="fm-chk"><input type="checkbox" class="fm-all"> Apply to all remaining conflicts</label>`,
  buttons:[{l:"Skip",v:"skip"},{l:"Replace",v:"replace",danger:true},{l:"Keep Both",v:"keep",primary:true}],
  collect:(m,v)=>({choice:v,all:$(".fm-all",m).checked})}).then(r=>r||{choice:"skip",all:true}); }

/* move / copy a batch into a folder, with conflict handling + undo */
async function fmTransfer(host,op,paths,dir){
  if(!FS[dir]||FS[dir].type!=="dir"){ toast("Can't paste here"); return []; }
  const done=[], undo=[]; let rule=null;
  for(const src of paths){ if(!FS[src])continue;
    if((dir+"/").startsWith(src+"/")){ toast(`Can't ${op==="move"?"move":"copy"} “${FSX.base(src)}” into itself`); continue; }
    if(op==="move"&&FSX.parent(src)===dir)continue;
    let name=FSX.base(src);
    if(FS[FSX.join(dir,name)]){
      let c=rule; if(op==="copy"&&FSX.parent(src)===dir)c="keep";
      if(!c){ const r=await fmConflict(host,name,dir); c=r.choice; if(r.all)rule=c; }
      if(c==="skip")continue;
      if(c==="replace"){ const tgt=FSX.join(dir,name); if(tgt===src)continue; await FSX.remove(tgt); }
      else name=fmUnique(dir,name); }
    try{
      if(op==="move"){ const from=src, to=FSX.move(src,dir,name); done.push(to); undo.push(()=>FSX.move(to,FSX.parent(from),FSX.base(from))); }
      else { const to=await FSX.copyTree(src,FSX.join(dir,name)); done.push(to); undo.push(()=>FSX.remove(to)); }
    }catch(e){ toast(e.message); } }
  if(done.length)fmUndo(op==="move"?`Move ${done.length} item${done.length>1?"s":""}`:`Copy ${done.length} item${done.length>1?"s":""}`,async()=>{ for(const u of undo.reverse())await u(); });
  return done; }
function fmTrash(paths){ FSX.ensureDir(TRASH); const moved=[];
  for(const p of paths){ if(!FS[p]||p==="/"||p===HOME||fmIsTrash(p)||(HOME+"/").startsWith(p+"/"))continue;
    try{ const to=FSX.move(p,TRASH,fmUnique(TRASH,FSX.base(p))); FS[to].trashFrom=p; FS[to].trashedAt=Date.now(); moved.push(to); }catch(e){ toast(e.message); } }
  if(moved.length){ FSX.dirty(); fmUndo(`Move ${moved.length} item${moved.length>1?"s":""} to Trash`,async()=>{ moved.forEach(fmRestore); }); }
  return moved; }
function fmRestore(t){ const n=FS[t]; if(!n)return null; const orig=n.trashFrom||FSX.join(HOME,FSX.base(t)), dir=FSX.parent(orig); FSX.ensureDir(dir);
  const to=FSX.move(t,dir,FS[orig]?fmUnique(dir,FSX.base(orig)):FSX.base(orig)); delete FS[to].trashFrom; delete FS[to].trashedAt; FSX.dirty(); return to; }
async function fmEmptyTrash(host){ const n=FS[TRASH]; const kids=n?n.children.slice():[]; if(!kids.length){ toast("Trash is already empty"); return; }
  const ok=await fmDialog(host,{title:"Empty Trash?",html:`<p>${kids.length} item${kids.length>1?"s":""} will be deleted forever. This can't be undone.</p>`,buttons:[{l:"Cancel",v:null},{l:"Empty Trash",v:true,danger:true}]}); if(!ok)return;
  for(const c of kids){ try{ await FSX.remove(FSX.join(TRASH,c)); }catch(e){} } toast(`🗑 Trash emptied · ${kids.length} item${kids.length>1?"s":""} deleted`); if(window.Ach)Ach.unlock("trash"); }
async function fmDeleteForever(host,paths){ paths=paths.filter(p=>FS[p]); if(!paths.length)return;
  const ok=await fmDialog(host,{title:`Permanently delete ${paths.length===1?"“"+FSX.base(paths[0])+"”":paths.length+" items"}?`,html:`<p>This skips the Trash and can't be undone.</p>`,buttons:[{l:"Cancel",v:null},{l:"Delete",v:true,danger:true}]}); if(!ok)return;
  for(const p of paths){ try{ await FSX.remove(p); }catch(e){ toast(e.message); } } toast(`Deleted ${paths.length} item${paths.length>1?"s":""}`); }
function fmDownloadBlob(blob,name){ const u=URL.createObjectURL(blob), a=el("a"); a.href=u; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),8000); }

/* ==================================================================
   ARCHIVE VIEWER (Ark-style) — browse an archive, extract all or some
   ================================================================== */
async function fmArk(W,arch){ const host=W.root, name=FSX.base(arch);
  let data; const job=W.job("Reading "+name);
  try{ const blob=await FSX.blobOf(arch); if(!blob)throw new Error("this sample file has no data"); data=await Arc.list(blob,name); }
  catch(e){ job.done(); toast("Can't open “"+name+"”: "+e.message); return; } job.done();
  const ents=data.entries.slice().sort((a,b)=>a.path.localeCompare(b.path,undefined,{numeric:true}));
  const files=ents.filter(e=>!e.dir), total=files.reduce((a,e)=>a+(e.size||0),0), packed=(FS[arch]&&FS[arch].size)||0;
  const ratio=total?Math.max(0,Math.round((1-packed/total)*100)):0; const sel=new Set();
  const rows=ents.map((e,i)=>{ const depth=e.path.split("/").length-1, nm=e.path.split("/").pop();
    return `<div class="ark-row" data-r="${i}" style="--d:${depth}"><span class="nm">${fileSVG(e.dir?"dir":FSX.kindOf(nm,null),FSX.extOf(nm))}${escapeHtml(nm)}${e.locked?" 🔒":""}</span><span>${e.dir?"":humanSize(e.size)}</span><span>${e.mtime?fmDate(e.mtime):""}</span></div>`; }).join("");
  const r=await fmDialog(host,{title:"📦 "+name,wide:true,
    html:`<p>${({zip:"ZIP",tar:"TAR",tgz:"TAR.GZ",gz:"Gzip"})[data.kind]||""} archive · ${files.length} file${files.length===1?"":"s"}, ${ents.length-files.length} folder${ents.length-files.length===1?"":"s"} · ${humanSize(total)} unpacked${packed&&total?` · ${ratio}% smaller packed`:""}</p>
      <div class="ark-head"><span>Name</span><span>Size</span><span>Modified</span></div><div class="ark-list">${rows||`<p style="padding:14px">This archive is empty.</p>`}</div><p class="faint ark-tip">Click rows to extract only some of them.</p>`,
    buttons:[{l:"Close",v:null},{l:"Extract to Folder",v:"folder"},{l:"Extract Here",v:"auto",primary:true}],
    onMount:m=>{ const b=$$(".fx-row [data-i]",m).find(x=>x.textContent==="Extract Here");
      m.querySelectorAll(".ark-row").forEach(row=>row.onclick=()=>{ const i=+row.dataset.r; sel.has(i)?sel.delete(i):sel.add(i); row.classList.toggle("sel",sel.has(i)); if(b)b.textContent=sel.size?`Extract ${sel.size} Selected`:"Extract Here"; }); }});
  if(!r)return;
  let pick=null; if(sel.size){ pick=new Set(); for(const i of sel){ const e=ents[i]; pick.add(e.path); if(e.dir)ents.forEach(x=>{ if(x.path.startsWith(e.path+"/"))pick.add(x.path); }); } }
  await fmExtract(W,arch,r,null,pick,data); }
async function fmExtract(W,arch,mode,dest,only,pre){ dest=dest||FSX.parent(arch); if(fmIsTrash(dest)){ toast("Restore the archive from the Trash first"); return; }
  const job=W.job("Extracting "+FSX.base(arch));
  try{ let data=pre; if(!data){ const blob=await FSX.blobOf(arch); if(!blob)throw new Error("this sample file has no data"); data=await Arc.list(blob,FSX.base(arch)); }
    let list=only?data.entries.filter(e=>only.has(e.path)):data.entries; if(!list.length)throw new Error("nothing to extract");
    const total=list.reduce((a,e)=>a+(e.size||0),0);
    if(total>300*1048576){ const ok=await fmDialog(W.root,{title:"Large archive",html:`<p>This unpacks to ${humanSize(total)}, which may fill your browser's storage. Continue?</p>`,buttons:[{l:"Cancel",v:null},{l:"Extract",v:true,primary:true}]}); if(!ok)return; }
    const r=await fmExtractEntries(arch,list,dest,mode,f=>job.set(f));
    fmUndo("Extract "+FSX.base(arch),async()=>{ for(const p of r.created)if(FS[p])await FSX.remove(p); });
    if(window.Ach)Ach.unlock("unzip");
    W.panes.forEach(P=>{ if(P.cwd===dest)P.sel=new Set(r.created.filter(p=>FSX.parent(p)===dest)); });
    toast(`📦 Extracted ${r.files} file${r.files===1?"":"s"} into ${fmNice(r.root)}`);
  }catch(e){ toast("Extract failed: "+e.message); } finally{ job.done(); } }
async function fmCompress(W,paths,fmt,name,dest){ paths=paths.filter(p=>FS[p]); if(!paths.length)return; dest=dest||FSX.parent(paths[0]);
  const ext={zip:".zip",tgz:".tar.gz",tar:".tar"}[fmt]||".zip"; let nm=(name||(paths.length===1?fmStem(paths[0]):"Archive")).replace(/[\/\\]/g,"_");
  if(!nm.toLowerCase().endsWith(ext))nm+=ext; nm=fmUnique(dest,nm);
  const job=W.job("Compressing "+nm);
  try{ const skipped=[]; const ents=await fmGather(paths,skipped); job.set(.25);
    if(!ents.some(e=>!e.dir)&&skipped.length)throw new Error("these are sample files with no data");
    const blob=await Arc.pack(ents,fmt,f=>job.set(.25+f*.7)); const out=await FSX.putFile(dest,nm,blob,Date.now());
    fmUndo("Compress "+nm,()=>FSX.remove(out)); if(window.Ach)Ach.unlock("zipit");
    W.panes.forEach(P=>{ if(P.cwd===dest)P.sel=new Set([out]); });
    const raw=ents.reduce((a,e)=>a+(e.data?e.data.length:0),0);
    toast(`🗜 Created ${nm} · ${humanSize(blob.size)}${raw?` (${Math.max(0,Math.round((1-blob.size/raw)*100))}% smaller)`:""}${skipped.length?` · skipped ${skipped.length} sample file${skipped.length>1?"s":""}`:""}`);
  }catch(e){ toast("Compress failed: "+e.message); } finally{ job.done(); } }
async function fmCompressTo(W,paths){ const def=paths.length===1?fmStem(paths[0]):"Archive";
  const r=await fmDialog(W.root,{title:"Compress",html:`<div class="fm-form"><label>Archive name<input class="field" data-sel="stem" value="${escA(def)}" spellcheck="false"></label>
    <label>Format<select class="field"><option value="zip">ZIP (.zip) — works everywhere</option><option value="tgz">TAR.GZ (.tar.gz) — Linux classic</option><option value="tar">TAR (.tar) — no compression</option></select></label></div>`,
    buttons:[{l:"Cancel",v:null},{l:"Create",v:true,primary:true}],collect:m=>({name:$("input",m).value.trim(),fmt:$("select",m).value})});
  if(!r||!r.name)return; await fmCompress(W,paths,r.fmt,r.name); }
async function fmDownload(W,paths){ paths=paths.filter(p=>FS[p]); if(!paths.length)return;
  if(paths.length===1&&FS[paths[0]].type!=="dir"){ FSX.download(paths[0]); return; }
  const job=W.job("Preparing download"); try{ const ents=await fmGather(paths,[]); const blob=await Arc.zip(ents,f=>job.set(f)); fmDownloadBlob(blob,(paths.length===1?fmStem(paths[0]):"GodlyOS files")+".zip"); }
  catch(e){ toast("Download failed: "+e.message); } finally{ job.done(); } }

/* properties dialog (General + checksums) */
async function fmProps(W,paths,P){ paths=paths.filter(p=>FS[p]); if(!paths.length)paths=[P.cwd]; if(!FS[paths[0]])return;
  const one=paths.length===1?paths[0]:null, n=one&&FS[one];
  let rows=[];
  if(one){ rows.push(["Type",fmType(one,n)],["Location",fmNice(FSX.parent(one))]);
    if(n.type==="dir"){ const c=fmCount(one); rows.push(["Size",`${humanSize(fmSize(one))} · ${c.files} file${c.files===1?"":"s"}, ${c.dirs} folder${c.dirs===1?"":"s"}`]); }
    else rows.push(["Size",n.size!=null?`${humanSize(n.size)} (${n.size.toLocaleString()} bytes)`:"—"]);
    rows.push(["Modified",fmDate(n.mtime)]); if(n.mime)rows.push(["MIME type",n.mime]);
    if(n.trashFrom)rows.push(["Original location",fmNice(FSX.parent(n.trashFrom))],["Deleted",fmDate(n.trashedAt)]);
    rows.push(["Stored",n.type==="dir"?"—":n.content!=null?"Editable text":n.blob?(SESSION.kind==="account"?"Encrypted (AES-GCM)":"Browser storage"):n.gen?"Generated image":"Sample (no data)"]); }
  else { let files=0,dirs=0; paths.forEach(p=>{ if(FS[p].type==="dir"){ dirs++; const c=fmCount(p); files+=c.files; dirs+=c.dirs; } else files++; });
    rows.push(["Items",`${paths.length} selected`],["Contains",`${files} file${files===1?"":"s"}, ${dirs} folder${dirs===1?"":"s"}`],["Total size",humanSize(paths.reduce((a,p)=>a+fmSize(p),0))],["Location",fmNice(FSX.parent(paths[0]))]); }
  const canSum=one&&n.type!=="dir"&&(n.blob||n.content!=null||n.gen);
  const r=await fmDialog(W.root,{title:"Properties",wide:true,
    html:`<div class="fm-props"><div class="pp-ico" data-pv>${one?(n.type==="dir"?fileSVG("dir"):iconForPath(one)):fileSVG("other")}</div><div class="pp-main">
      ${one&&one!==HOME&&one!=="/"&&!fmIsTrash(one)?`<input class="field pp-name" data-sel="stem" value="${escA(FSX.base(one))}" spellcheck="false" aria-label="Name">`:`<h3>${escapeHtml(one?(one==="/"?"GodlyOS":FSX.base(one)):paths.length+" items")}</h3>`}
      <dl>${rows.map(([k,v])=>`<dt>${k}</dt><dd>${escapeHtml(String(v))}</dd>`).join("")}<dt class="pp-dim" hidden>Dimensions</dt><dd class="pp-dim" hidden></dd></dl>
      ${canSum?`<div class="pp-sum"><button class="fbtn" data-sum>Calculate SHA-256</button><code hidden></code></div>`:""}</div></div>`,
    buttons:[{l:"Close",v:null},...(one&&$$?[{l:"OK",v:true,primary:true}]:[])],
    collect:m=>{ const i=$(".pp-name",m); return i?i.value.trim():true; },
    onMount:m=>{ if(one&&n.type!=="dir"&&FSX.kindOf(one,n)==="image")FSX.thumbUrl(one).then(u=>{ if(!u)return; const im=new Image(); im.onload=()=>{ const pv=$("[data-pv]",m); if(pv)pv.innerHTML=""; pv&&pv.appendChild(im); $$(".pp-dim",m).forEach(x=>x.hidden=false); const dd=$("dd.pp-dim",m); if(dd)dd.textContent=`${im.naturalWidth} × ${im.naturalHeight} px`; }; im.src=u; });
      const sb=$("[data-sum]",m); if(sb)sb.onclick=async()=>{ sb.disabled=true; sb.textContent="Calculating…"; try{ const b=await FSX.blobOf(one); const h=await crypto.subtle.digest("SHA-256",await b.arrayBuffer()); const c=$(".pp-sum code",m); c.textContent=hexOf(h); c.hidden=false; sb.textContent="SHA-256"; }catch(e){ sb.textContent="Couldn't read file"; } }; }});
  if(typeof r==="string"&&one&&r&&r!==FSX.base(one)){ try{ const old=FSX.base(one), to=FSX.move(one,FSX.parent(one),r); fmUndo("Rename",()=>FSX.move(to,FSX.parent(to),old)); }catch(e){ toast(e.message); } } }

/* ==================================================================
   THE FILE MANAGER WINDOW
   ================================================================== */
function buildFiles3(body,ctx){
  const rec=ctx&&ctx.rec, opts=(rec&&rec.opts)||{}, S=fmPrefs();
  const startDir=(opts.path&&FS[opts.path]&&FS[opts.path].type==="dir")?opts.path:HOME;
  body.innerHTML=`<div class="fm" tabindex="-1">
    <div class="fm-tool">
      <button class="fbtn" data-a="back" title="Back (Alt+←)" aria-label="Back">‹</button><button class="fbtn" data-a="fwd" title="Forward (Alt+→)" aria-label="Forward">›</button><button class="fbtn" data-a="up" title="Up (Alt+↑)" aria-label="Up one folder">↑</button>
      <div class="fm-seg" role="group" aria-label="View mode"><button class="fbtn" data-v="icons" title="Icons (Ctrl+1)" aria-label="Icons view">▦</button><button class="fbtn" data-v="compact" title="Compact (Ctrl+2)" aria-label="Compact view">▤</button><button class="fbtn" data-v="details" title="Details (Ctrl+3)" aria-label="Details view">≣</button></div>
      <button class="fbtn" data-a="split" title="Split view (F3)" aria-label="Split view">◫</button>
      <div class="fm-search"><input class="field" type="search" placeholder="Search…" spellcheck="false" aria-label="Search in this folder and below"></div>
      <button class="fbtn" data-a="info" title="Information panel" aria-label="Information panel">ⓘ</button>
      <button class="fbtn" data-a="menu" title="More (menu)" aria-label="Menu">⋮</button>
    </div>
    <div class="fm-body"><nav class="fm-side" aria-label="Places"></nav><div class="fm-panes"></div><aside class="fm-info" hidden></aside></div>
    <div class="fm-status"><span class="fm-sum"></span><span class="fm-job" hidden><b></b><i><s></s></i></span><span class="fm-free"></span><input class="fm-zoom" type="range" min="40" max="128" step="8" title="Icon size" aria-label="Icon size"></div>
    <div class="files-drop"><div>⬆ Drop to upload into <b class="fd-where"></b></div></div></div>`;
  const root=$(".fm",body), panesEl=$(".fm-panes",body), side=$(".fm-side",body), info=$(".fm-info",body), search=$(".fm-search input",body), zoom=$(".fm-zoom",body), drop=$(".files-drop",body);
  const W={root,body,rec,panes:[],active:0};
  W.P=()=>W.panes[W.active]||W.panes[0];
  W.setActive=P=>{ const i=W.panes.indexOf(P); if(i<0||i===W.active)return; W.active=i; W.panes.forEach((q,j)=>q.el.classList.toggle("active",j===i)); search.value=P.query; W.update(); };
  let jobs=0; W.job=label=>{ jobs++; const j=$(".fm-job",body); j.hidden=false; $("b",j).textContent=label+"…"; const bar=$("s",j); bar.style.width="4%";
    return {set:f=>{ bar.style.width=Math.round(Math.max(.04,Math.min(1,f))*100)+"%"; }, done:()=>{ if(--jobs<=0){ jobs=0; bar.style.width="100%"; setTimeout(()=>{ if(!jobs)j.hidden=true; },250); } }}; };

  /* ---------- a pane: location bar + view ---------- */
  function makePane(start){
    const P={cwd:start,hist:[],fut:[],sel:new Set(),anchor:null,focus:null,query:""};
    P.el=el("div","fm-pane"); P.el.innerHTML=`<div class="fm-loc" title="Click to type a path (Ctrl+L)"><div class="fm-crumbs"></div><input class="field fm-path" spellcheck="false" hidden aria-label="Location"></div>
      <div class="fm-scroll" tabindex="0"><div class="fm-list"></div><div class="fm-empty" hidden></div><div class="fm-band" hidden></div></div>`;
    panesEl.appendChild(P.el);
    const crumbs=$(".fm-crumbs",P.el), pathIn=$(".fm-path",P.el), scroll=$(".fm-scroll",P.el), list=$(".fm-list",P.el), empty=$(".fm-empty",P.el), band=$(".fm-band",P.el);
    P.scroll=scroll; P.list=list;
    P.virtual=()=>P.cwd==="recent:";
    P.title=()=>P.cwd==="recent:"?"Recent Files":P.cwd===TRASH?"Trash":P.cwd===HOME?"Home":P.cwd==="/"?"GodlyOS":FSX.base(P.cwd);
    P.go=(p,push=true)=>{ if(p!=="recent:"&&(!FS[p]||FS[p].type!=="dir"))return false; if(push&&p!==P.cwd){ P.hist.push(P.cwd); P.fut=[]; }
      P.cwd=p; P.sel.clear(); P.anchor=P.focus=null; P.query=""; if(W.P()===P)search.value=""; P.render(); scroll.scrollTop=0; return true; };
    P.selected=()=>[...P.sel].filter(p=>FS[p]);
    P.itemEl=p=>list.querySelector(`.fi[data-p="${CSS.escape(p)}"]`);
    P.paths=()=>[...list.querySelectorAll(".fi")].map(e=>e.dataset.p);
    function entries(){ const S=fmPrefs(); let ps;
      const hiddenUnder=(p,root)=>p.slice(root==="/"?1:root.length+1).split("/").some(s=>s.startsWith("."));
      if(P.query){ const q=P.query.toLowerCase(), r=P.virtual()?HOME:P.cwd;
        ps=Object.keys(FS).filter(p=>p!==r&&(r==="/"?p!=="/":p.startsWith(r+"/"))&&FSX.base(p).toLowerCase().includes(q)&&(S.hidden||!hiddenUnder(p,r))&&(fmIsTrash(r)||!fmIsTrash(p))).slice(0,600); }
      else if(P.virtual()){ return Object.keys(FS).filter(p=>p.startsWith(HOME+"/")&&FS[p].type==="file"&&FS[p].mtime&&!fmIsTrash(p)&&!hiddenUnder(p,HOME)).sort((a,b)=>FS[b].mtime-FS[a].mtime).slice(0,80); }
      else { const n=FS[P.cwd]; ps=(n&&n.children||[]).filter(c=>S.hidden||!c.startsWith(".")).map(c=>FSX.join(P.cwd,c)).filter(p=>FS[p]); }
      const dirOf=p=>FS[p].type==="dir", key={name:p=>0,size:p=>dirOf(p)?(FS[p].children||[]).length:(FS[p].size||0),mtime:p=>FS[p].mtime||0,type:p=>fmType(p,FS[p])}[S.sort]||(p=>0);
      const nm=(a,b)=>FSX.base(a).localeCompare(FSX.base(b),undefined,{numeric:true,sensitivity:"base"});
      ps.sort((a,b)=>{ if(S.foldersFirst){ const da=dirOf(a), db=dirOf(b); if(da!==db)return da?-1:1; }
        let r=0; if(S.sort==="name")r=nm(a,b); else { const ka=key(a), kb=key(b); r=typeof ka==="string"?ka.localeCompare(kb):ka-kb; if(!r)r=nm(a,b); }
        return S.desc?-r:r; });
      return ps; }
    function crumbsHTML(){
      if(P.virtual())return `<span data-c="recent:">🕘 Recent Files</span>`;
      if(fmIsTrash(P.cwd)){ const rel=P.cwd.slice(TRASH.length).split("/").filter(Boolean); let acc=TRASH; return `<span data-c="${escA(TRASH)}">🗑 Trash</span>`+rel.map(s=>{ acc+="/"+s; return `<i>›</i><span data-c="${escA(acc)}">${escapeHtml(s)}</span>`; }).join(""); }
      const inHome=P.cwd===HOME||P.cwd.startsWith(HOME+"/"), rel=inHome?P.cwd.slice(HOME.length):P.cwd, parts=rel.split("/").filter(Boolean); let acc=inHome?HOME:"";
      return (inHome?`<span data-c="${HOME}">🏠 Home</span>`:`<span data-c="/">💽 GodlyOS</span>`)+parts.map(s=>{ acc+="/"+s; return `<i>›</i><span data-c="${escA(acc)}">${escapeHtml(s)}</span>`; }).join(""); }
    P.render=()=>{ const S=fmPrefs();
      if(!P.virtual()&&!FS[P.cwd]){ let p=P.cwd; while(p!=="/"&&!FS[p])p=FSX.parent(p); P.cwd=FS[p]?p:HOME; }
      crumbs.innerHTML=crumbsHTML();
      const ps=entries(), det=S.view==="details", inTrash=P.cwd===TRASH&&!P.query, loc=!!P.query||P.virtual();
      list.className="fm-list v-"+S.view; P.el.style.setProperty("--fz",S.zoom+"px");
      const cols=[["name","Name"],["size","Size"],["mtime","Modified"],["type","Type"]].concat(inTrash?[["orig","Original Location"],["del","Deleted"]]:loc?[["loc","Location"]]:[]);
      list.style.setProperty("--cols","22px minmax(150px,3fr) 84px 148px minmax(90px,1.2fr)"+(cols.length>4?" minmax(110px,1.4fr)".repeat(cols.length-4):""));
      const clip=FM.clip&&FM.clip.op==="cut"?new Set(FM.clip.paths):null;
      let h=det?`<div class="fm-head"><span></span>${cols.map(([k,l])=>`<span data-sort="${k}" class="${S.sort===k?"on"+(S.desc?" desc":""):""}">${l}</span>`).join("")}</div>`:"";
      for(const p of ps){ const n=FS[p]; if(!n)continue; const name=FSX.base(p), k=FSX.kindOf(p,n);
        const size=n.type==="dir"?`${(n.children||[]).filter(c=>S.hidden||!c.startsWith(".")).length} item${(n.children||[]).length===1?"":"s"}`:humanSize(n.size);
        const extra=inTrash?[n.trashFrom?fmNice(FSX.parent(n.trashFrom)):"—",fmDate(n.trashedAt)]:loc?[fmNice(FSX.parent(p))]:[];
        h+=`<div class="fi${clip&&clip.has(p)?" cut":""}${name.startsWith(".")?" hid":""}" data-p="${escA(p)}" draggable="true" title="${escA(name+(loc?"\n"+fmNice(FSX.parent(p)):""))}" role="option"><div class="fic">${fileSVG(k,/\.tar\.gz$/i.test(name)?"tgz":FSX.extOf(name))}</div><div class="fn">${escapeHtml(name)}</div><div class="fc">${size}</div><div class="fc">${fmDate(n.mtime)}</div><div class="fc">${escapeHtml(fmType(p,n))}</div>${extra.map(x=>`<div class="fc">${escapeHtml(x)}</div>`).join("")}</div>`; }
      list.innerHTML=h;
      empty.hidden=ps.length>0;
      empty.innerHTML=P.query?`<b>No results for “${escapeHtml(P.query)}”</b><span>Searched ${escapeHtml(P.virtual()?"Home":fmNice(P.cwd))} and every folder inside it</span>`
        :P.cwd===TRASH?`<div>🗑</div><b>Trash is empty</b><span>Deleted files wait here until you empty it</span>`
        :P.virtual()?`<b>No recent files</b><span>Files you create or change show up here</span>`
        :`<div>${fileSVG("dir")}</div><b>This folder is empty</b><span>Drop files here, right-click to create something, or use ⬆ Upload</span>`;
      if(S.preview) list.querySelectorAll(".fi").forEach(it=>{ const p=it.dataset.p, n=FS[p]; if(n&&n.type==="file"&&FSX.kindOf(p,n)==="image"&&(n.blob||n.gen))
        FSX.thumbUrl(p).then(u=>{ if(u&&it.isConnected)$(".fic",it).innerHTML=`<img class="fthumb" src="${u}" alt="" draggable="false">`; }); });
      for(const p of [...P.sel])if(!FS[p])P.sel.delete(p);
      P.paintSel(); };
    P.paintSel=()=>{ list.querySelectorAll(".fi").forEach(i=>{ i.classList.toggle("sel",P.sel.has(i.dataset.p)); i.classList.toggle("cur",i.dataset.p===P.focus); i.setAttribute("aria-selected",P.sel.has(i.dataset.p)); }); W.update(); };
    function selectRange(to){ const ps=P.paths(), a=ps.indexOf(P.anchor), b=ps.indexOf(to); if(a<0||b<0){ P.sel=new Set([to]); return; } const [x,y]=a<b?[a,b]:[b,a]; P.sel=new Set(ps.slice(x,y+1)); }
    P.click=(p,e)=>{ if(e.shiftKey&&P.anchor)selectRange(p); else if(e.ctrlKey||e.metaKey){ P.sel.has(p)?P.sel.delete(p):P.sel.add(p); P.anchor=p; } else { P.sel=new Set([p]); P.anchor=p; } P.focus=p; P.paintSel(); };
    P.move=(key,shift)=>{ const els=[...list.querySelectorAll(".fi")]; if(!els.length)return; const det=fmPrefs().view==="details";
      const cur=P.focus&&P.itemEl(P.focus); let idx=cur?els.indexOf(cur):-1, t=null;
      if(idx<0)t=els[0]; else if(key==="Home")t=els[0]; else if(key==="End")t=els[els.length-1];
      else if(key==="ArrowRight"&&!det)t=els[idx+1]; else if(key==="ArrowLeft"&&!det)t=els[idx-1];
      else if((key==="ArrowDown"||key==="ArrowUp")&&det)t=els[idx+(key==="ArrowDown"?1:-1)];
      else if(key==="ArrowDown"||key==="ArrowUp"){ const r=cur.getBoundingClientRect(), dn=key==="ArrowDown"; let best=null, bs=1e9;
        for(const e of els){ const q=e.getBoundingClientRect(), dy=dn?q.top-r.top:r.top-q.top; if(dy<6)continue; const s=dy*4+Math.abs((q.left+q.right)/2-(r.left+r.right)/2); if(s<bs){ bs=s; best=e; } } t=best; }
      if(!t)return; const p=t.dataset.p; if(shift){ if(!P.anchor)P.anchor=P.focus||p; selectRange(p); } else { P.sel=new Set([p]); P.anchor=p; } P.focus=p; P.paintSel(); t.scrollIntoView({block:"nearest"}); };
    // location bar → editable path
    const editPath=()=>{ if(P.virtual())return; crumbs.hidden=true; pathIn.hidden=false; pathIn.value=fmNice(P.cwd)==="Home"?"~":fmNice(P.cwd); pathIn.focus(); pathIn.select(); };
    P.editPath=editPath;
    $(".fm-loc",P.el).addEventListener("click",e=>{ W.setActive(P); const c=e.target.closest(".fm-crumbs span"); if(c){ P.go(c.dataset.c); return; } if(e.target===pathIn)return; editPath(); });
    const endEdit=()=>{ pathIn.hidden=true; crumbs.hidden=false; };
    pathIn.onkeydown=e=>{ e.stopPropagation(); if(e.key==="Escape"){ endEdit(); scroll.focus(); }
      if(e.key==="Enter"){ let v=pathIn.value.trim().replace(/\/+$/,"")||"/"; if(v==="~"||v.startsWith("~/"))v=HOME+v.slice(1); if(!v.startsWith("/"))v=FSX.join(P.cwd,v);
        const parts=[]; for(const s of v.split("/")){ if(!s||s===".")continue; if(s==="..")parts.pop(); else parts.push(s); } v="/"+parts.join("/");
        if(FS[v]&&FS[v].type==="dir"){ endEdit(); P.go(v); scroll.focus(); } else if(FS[v]){ endEdit(); P.go(FSX.parent(v)); P.sel=new Set([v]); P.focus=v; P.paintSel(); openPath(v); }
        else { pathIn.classList.remove("bad"); void pathIn.offsetWidth; pathIn.classList.add("bad"); toast("No such folder: "+v); } } };
    pathIn.onblur=endEdit;
    $(".fm-loc",P.el).addEventListener("dragover",e=>{ const c=e.target.closest(".fm-crumbs span"); if(c&&FS[c.dataset.c]&&isInternal(e)){ e.preventDefault(); e.stopPropagation(); hl(c); } });
    $(".fm-loc",P.el).addEventListener("drop",e=>{ const c=e.target.closest(".fm-crumbs span"); if(c&&FS[c.dataset.c]){ e.preventDefault(); e.stopPropagation(); hl(null); onDrop(e,c.dataset.c); } });
    /* mouse */
    scroll.addEventListener("pointerdown",e=>{ W.setActive(P); if(e.button!==0||e.target.closest(".fi")||e.target.closest(".fm-head")||e.target.tagName==="TEXTAREA")return;
      if(e.offsetX>scroll.clientWidth)return; // scrollbar
      const sr=scroll.getBoundingClientRect(), x0=e.clientX-sr.left+scroll.scrollLeft, y0=e.clientY-sr.top+scroll.scrollTop, add=e.ctrlKey||e.metaKey, base=add?new Set(P.sel):new Set();
      let moved=false; try{ scroll.setPointerCapture(e.pointerId); }catch(_){}
      const items=[...list.querySelectorAll(".fi")].map(it=>{ const r=it.getBoundingClientRect(); return {p:it.dataset.p,l:r.left-sr.left+scroll.scrollLeft,t:r.top-sr.top+scroll.scrollTop,r:r.right-sr.left+scroll.scrollLeft,b:r.bottom-sr.top+scroll.scrollTop}; });
      const mv=ev=>{ const x=ev.clientX-sr.left+scroll.scrollLeft, y=ev.clientY-sr.top+scroll.scrollTop; if(!moved&&Math.hypot(x-x0,y-y0)<4)return; moved=true;
        const L=Math.min(x,x0), Tp=Math.min(y,y0), R=Math.max(x,x0), B=Math.max(y,y0); Object.assign(band.style,{left:L+"px",top:Tp+"px",width:(R-L)+"px",height:(B-Tp)+"px"}); band.hidden=false;
        P.sel=new Set(base); for(const it of items)if(it.l<R&&it.r>L&&it.t<B&&it.b>Tp){ add&&base.has(it.p)?P.sel.delete(it.p):P.sel.add(it.p); } P.paintSel();
        if(ev.clientY>sr.bottom-16)scroll.scrollTop+=12; else if(ev.clientY<sr.top+16)scroll.scrollTop-=12; };
      const up=()=>{ scroll.removeEventListener("pointermove",mv); scroll.removeEventListener("pointerup",up); scroll.removeEventListener("pointercancel",up); band.hidden=true;
        if(!moved&&!add){ P.sel.clear(); P.focus=null; P.paintSel(); } };
      scroll.addEventListener("pointermove",mv); scroll.addEventListener("pointerup",up); scroll.addEventListener("pointercancel",up); });
    scroll.addEventListener("click",e=>{ const it=e.target.closest(".fi"); if(it&&e.target.tagName!=="TEXTAREA"){ W.setActive(P); P.click(it.dataset.p,e); }
      const h=e.target.closest(".fm-head [data-sort]"); if(h){ const S=fmPrefs(); if(S.sort===h.dataset.sort)S.desc=!S.desc; else { S.sort=h.dataset.sort; S.desc=false; } if(!["name","size","mtime","type"].includes(S.sort)){ S.sort="name"; } fmSave(); W.renderAll(); } });
    scroll.addEventListener("dblclick",e=>{ const it=e.target.closest(".fi"); if(it&&e.target.tagName!=="TEXTAREA")W.open(P,it.dataset.p); });
    scroll.addEventListener("contextmenu",e=>{ e.preventDefault(); W.setActive(P); const it=e.target.closest(".fi");
      if(it){ const p=it.dataset.p; if(!P.sel.has(p)){ P.sel=new Set([p]); P.anchor=p; } P.focus=p; P.paintSel(); W.itemMenu(P,P.selected(),e.clientX,e.clientY); }
      else { P.sel.clear(); P.paintSel(); W.bgMenu(P,e.clientX,e.clientY); } });
    /* drag & drop */
    scroll.addEventListener("dragstart",e=>{ const it=e.target.closest(".fi"); if(!it)return; const p=it.dataset.p; if(!P.sel.has(p)){ P.sel=new Set([p]); P.anchor=p; P.paintSel(); }
      const ps=P.selected(); e.dataTransfer.setData("text/lumin-paths",JSON.stringify(ps)); e.dataTransfer.setData("text/lumin-path",ps[0]); e.dataTransfer.effectAllowed="copyMove"; FM.drag=ps;
      if(ps.length>1){ const g=el("div","fm-dragimg",`${ps.length} items`); document.body.appendChild(g); e.dataTransfer.setDragImage(g,20,14); setTimeout(()=>g.remove()); } });
    scroll.addEventListener("dragend",()=>{ FM.drag=null; hl(null); });
    const targetDir=e=>{ const it=e.target.closest(".fi"); if(it&&FS[it.dataset.p]&&FS[it.dataset.p].type==="dir"&&!(FM.drag||[]).includes(it.dataset.p))return {dir:it.dataset.p,node:it}; return P.virtual()||P.query?null:{dir:P.cwd,node:null}; };
    scroll.addEventListener("dragover",e=>{ const ty=[...e.dataTransfer.types]; const t=targetDir(e);
      if(ty.includes("Files")&&!isInternal(e)){ e.preventDefault(); e.stopPropagation(); if(!t)return; $(".fd-where",body).textContent=fmNice(t.dir); drop.classList.add("show"); clearTimeout(W._dt); W._dt=setTimeout(()=>drop.classList.remove("show"),180); return; }
      if(!isInternal(e)||!t)return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect=e.ctrlKey?"copy":"move"; hl(t.node); });
    scroll.addEventListener("drop",e=>{ const t=targetDir(e); hl(null); drop.classList.remove("show"); if(!t)return; e.preventDefault(); e.stopPropagation(); W.setActive(P); onDrop(e,t.dir); });
    return P; }

  /* ---------- drag helpers ---------- */
  let hlNode=null; function hl(n){ if(hlNode&&hlNode!==n)hlNode.classList.remove("dropto"); hlNode=n; if(n)n.classList.add("dropto"); }
  function isInternal(e){ const ty=[...e.dataTransfer.types]; return ty.includes("text/lumin-paths")||ty.includes("text/lumin-path"); }
  async function onDrop(e,dir){
    if(e.dataTransfer.files&&e.dataTransfer.files.length&&!isInternal(e)){ const ps=await FSX.upload(e.dataTransfer.files,dir); toast(`⬆ Uploaded ${ps.length} file${ps.length>1?"s":""} to ${fmNice(dir)}`); return; }
    let ps=[]; try{ ps=JSON.parse(e.dataTransfer.getData("text/lumin-paths")||"[]"); }catch(_){} if(!ps.length){ const one=e.dataTransfer.getData("text/lumin-path"); if(one)ps=[one]; }
    ps=ps.filter(p=>FS[p]&&p!==dir); if(!ps.length)return;
    if(fmIsTrash(dir)&&!ps.every(fmIsTrash)){ fmTrash(ps); return; }
    if(e.shiftKey){ await fmTransfer(root,"move",ps,dir); return; } if(e.ctrlKey||e.metaKey){ await fmTransfer(root,"copy",ps,dir); return; }
    if(ps.every(p=>FSX.parent(p)===dir))return;
    fmMenu([{l:"Move Here",i:"➜",k:"Shift",a:()=>fmTransfer(root,"move",ps,dir)},{l:"Copy Here",i:"⧉",k:"Ctrl",a:()=>fmTransfer(root,"copy",ps,dir)},
      ...(ps.length&&!fmIsTrash(dir)?[{l:"Compress Here",i:"🗜",a:()=>fmCompress(W,ps,"zip",null,dir)}]:[]),{sep:1},{l:"Cancel",i:"✕"}],e.clientX,e.clientY); }

  /* ---------- actions ---------- */
  W.open=(P,p)=>{ const n=FS[p]; if(!n)return; if(n.type==="dir"){ P.go(p); return; } if(Arc.supported(FSX.base(p))&&n.type==="file"){ fmArk(W,p); return; } openPath(p); };
  W.rename=P=>{ const p=P.selected()[0]; if(!p||fmIsTrash(p)||p===HOME)return; const it=P.itemEl(p); if(!it)return; const lab=$(".fn",it), old=FSX.base(p);
    const inp=el("textarea","fm-ren"); inp.value=old; inp.spellcheck=false; inp.rows=1; lab.replaceWith(inp); inp.focus(); const dot=FS[p].type!=="dir"?old.search(/(\.tar)?\.[^.]+$/):-1; inp.setSelectionRange(0,dot>0?dot:old.length);
    let fin=false; const end=commit=>{ if(fin)return; fin=true; const v=inp.value.replace(/\n/g,"").trim();
      if(commit&&v&&v!==old){ try{ const to=FSX.move(p,FSX.parent(p),v); fmUndo("Rename",()=>FSX.move(to,FSX.parent(to),old)); P.sel=new Set([to]); P.focus=P.anchor=to; }catch(e){ toast(e.message); } }
      inp.remove(); W.renderAll(); P.scroll.focus({preventScroll:true}); };
    inp.onkeydown=e=>{ e.stopPropagation(); if(e.key==="Enter"){ e.preventDefault(); end(true); } if(e.key==="Escape"){ e.preventDefault(); end(false); } };
    inp.onblur=()=>end(true); ["pointerdown","click","dblclick"].forEach(t=>inp.addEventListener(t,e=>e.stopPropagation())); };
  W.newItem=async(P,kind)=>{ if(P.virtual()||P.query||fmIsTrash(P.cwd)){ toast("Can't create items here"); return; }
    const T={dir:["New Folder","New Folder",null],txt:["New Text File","Untitled.txt",""],md:["New Markdown File","Untitled.md","# Untitled\n\n"],
      html:["New HTML File","index.html","<!DOCTYPE html>\n<html>\n<head>\n  <meta charset=\"utf-8\">\n  <title>New page</title>\n</head>\n<body>\n\n</body>\n</html>\n"],empty:["New Empty File","Untitled",""]}[kind];
    const name=await luminAsk(root,{title:T[0],value:fmUnique(P.cwd,T[1]),ok:"Create"}); if(name==null)return; if(!FSX.validName(name)){ toast("That name isn't allowed"); return; }
    if(FS[FSX.join(P.cwd,name)]){ toast(`“${name}” already exists`); return; }
    const p=FSX.join(P.cwd,name); if(kind==="dir"){ FSX.ensureDir(p); FS[p].mtime=Date.now(); FSX.dirty(); } else FSX.writeText(p,T[2]);
    fmUndo("Create "+name,()=>FSX.remove(p)); P.sel=new Set([p]); P.focus=P.anchor=p; P.render(); const it=P.itemEl(p); if(it)it.scrollIntoView({block:"nearest"}); };
  W.copy=(P,cut)=>{ const ps=P.selected().filter(p=>p!==HOME); if(!ps.length)return; FM.clip={op:cut?"cut":"copy",paths:ps}; fmClipEmit();
    toast(`${cut?"✂ Cut":"⧉ Copied"} ${ps.length} item${ps.length>1?"s":""}`); };
  W.paste=async(P,into)=>{ const c=FM.clip; if(!c||!c.paths.length){ toast("Clipboard is empty"); return; } const dir=into||P.cwd; if(P.virtual()&&!into){ toast("Can't paste here"); return; }
    const done=await fmTransfer(root,c.op==="cut"?"move":"copy",c.paths,dir); if(c.op==="cut"){ FM.clip=null; fmClipEmit(); }
    if(done.length){ P.sel=new Set(done.filter(p=>FSX.parent(p)===P.cwd)); P.render(); toast(`📋 ${c.op==="cut"?"Moved":"Pasted"} ${done.length} item${done.length>1?"s":""}`); } };
  W.duplicate=async P=>{ const ps=P.selected().filter(p=>!fmIsTrash(p)&&p!==HOME); if(!ps.length)return; const out=[];
    for(const p of ps){ try{ out.push(await FSX.copyTree(p,FSX.join(FSX.parent(p),fmUnique(FSX.parent(p),FSX.base(p))))); }catch(e){ toast(e.message); } }
    if(out.length){ fmUndo("Duplicate",async()=>{ for(const p of out)await FSX.remove(p); }); P.sel=new Set(out); P.render(); } };
  W.del=(P,forever)=>{ const ps=P.selected(); if(!ps.length)return; if(forever||ps.every(fmIsTrash)){ fmDeleteForever(root,ps); return; }
    const m=fmTrash(ps); if(m.length)toast(`🗑 Moved ${m.length} item${m.length>1?"s":""} to Trash · Ctrl+Z to undo`); };
  W.restore=P=>{ const ps=P.selected().filter(fmIsTrash); const out=ps.map(fmRestore).filter(Boolean); if(out.length)toast(`↩ Restored ${out.length} item${out.length>1?"s":""}`); };
  W.terminal=P=>spawn("terminal",{multi:true,cwd:P.virtual()?HOME:P.cwd});
  W.copyLoc=P=>{ const ps=P.selected(); const t=(ps.length?ps:[P.cwd]).join("\n"); (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast("📋 Location copied"),()=>toast(t)); };
  W.upload=async P=>{ if(P.virtual()||fmIsTrash(P.cwd)){ toast("Open a folder to upload into"); return; } const f=await pickFiles(null,true); if(!f.length)return; const ps=await FSX.upload(f,P.cwd); P.sel=new Set(ps); P.render(); toast(`⬆ Uploaded ${ps.length} file${ps.length>1?"s":""}`); };
  W.toggleSplit=()=>{ if(W.panes.length>1){ const keep=W.P(); W.panes.filter(q=>q!==keep).forEach(q=>q.el.remove()); W.panes=[keep]; W.active=0; }
    else { const q=makePane(W.P().virtual()?HOME:W.P().cwd); W.panes.push(q); q.render(); W.active=1; }
    panesEl.classList.toggle("split",W.panes.length>1); W.panes.forEach((q,j)=>q.el.classList.toggle("active",j===W.active)); W.update(); };
  W.setView=v=>{ fmPrefs().view=v; fmSave(); W.renderAll(); };
  W.setZoom=z=>{ const S=fmPrefs(); S.zoom=Math.max(40,Math.min(128,z)); zoom.value=S.zoom; fmSave(); W.panes.forEach(q=>q.el.style.setProperty("--fz",S.zoom+"px")); };
  W.renderAll=()=>{ W.panes.forEach(q=>q.render()); renderSide(); };

  function openWith(p){ const n=FS[p], k=FSX.kindOf(p,n), out=[];
    if(isHtmlPath(p)||FSX.extOf(p)==="svg")out.push({l:"Nova Browser",i:"🌐",a:()=>openInNova(p)});
    out.push({l:"Kate",i:"📘",a:()=>openInKate(p)});
    if(n.content!=null)out.push({l:"Text Editor",i:"📝",a:()=>openFileInEditor(p)});
    if(["image","audio","video","pdf"].includes(k)||n.blob||n.gen)out.push({l:"Viewer",i:"🖼",a:()=>spawn("viewer",{multi:true,path:p})});
    if(Arc.supported(FSX.base(p)))out.push({l:"Archive Viewer",i:"📦",a:()=>fmArk(W,p)});
    out.push({sep:1},{l:"Download to Computer",i:"⬇",a:()=>FSX.download(p)}); return out; }
  const viewSub=()=>{ const S=fmPrefs(); return [["icons","Icons","Ctrl+1"],["compact","Compact","Ctrl+2"],["details","Details","Ctrl+3"]].map(([v,l,k])=>({l,k,check:S.view===v,a:()=>W.setView(v)})); };
  const sortSub=()=>{ const S=fmPrefs(), set=(k,v)=>{ S[k]=v; fmSave(); W.renderAll(); };
    return [...[["name","Name"],["size","Size"],["mtime","Modified"],["type","Type"]].map(([v,l])=>({l,check:S.sort===v,a:()=>set("sort",v)})),{sep:1},
      {l:"Descending",check:S.desc,a:()=>set("desc",!S.desc)},{l:"Folders First",check:S.foldersFirst,a:()=>set("foldersFirst",!S.foldersFirst)}]; };
  W.itemMenu=(P,ps,x,y)=>{ if(!ps.length)return; const one=ps.length===1?ps[0]:null, n=one&&FS[one], isDir=n&&n.type==="dir", k=one&&FSX.kindOf(one,n);
    const allTrash=ps.every(fmIsTrash), arch=one&&n.type==="file"&&Arc.supported(FSX.base(one)), anyArch=ps.some(p=>FS[p].type==="file"&&Arc.supported(FSX.base(p)));
    if(allTrash){ fmMenu([{l:"Restore",i:"↩",a:()=>W.restore(P)},{l:"Delete Permanently",i:"✕",k:"Del",danger:true,a:()=>W.del(P,true)},{sep:1},{l:"Properties",i:"ⓘ",k:"Alt+Enter",a:()=>fmProps(W,ps,P)}],x,y); return; }
    fmMenu([
      one&&{l:"Open",i:"↗",k:"Enter",a:()=>W.open(P,one)},
      isDir&&{l:"Open in New Window",i:"🗗",a:()=>spawn("files",{multi:true,path:one})},
      isDir&&{l:"Open in Split View",i:"◫",a:()=>{ if(W.panes.length<2)W.toggleSplit(); W.panes[W.panes.length-1].go(one); }},
      isDir&&{l:"Open Terminal Here",i:"›_",a:()=>spawn("terminal",{multi:true,cwd:one})},
      one&&isHtmlPath(one)&&{l:"Edit in Kate",i:"📘",a:()=>openInKate(one)},
      one&&!isDir&&{l:"Open With",i:"…",sub:openWith(one)},
      {sep:1},
      {l:"Cut",i:"✂",k:"Ctrl+X",a:()=>W.copy(P,true),disabled:ps.includes(HOME)},
      {l:"Copy",i:"⧉",k:"Ctrl+C",a:()=>W.copy(P,false)},
      isDir&&{l:"Paste Into Folder",i:"📋",disabled:!FM.clip,a:()=>W.paste(P,one)},
      {l:"Duplicate Here",i:"❐",k:"Ctrl+D",a:()=>W.duplicate(P)},
      {l:"Copy Location",i:"🔗",k:"Ctrl+Alt+C",a:()=>W.copyLoc(P)},
      {sep:1},
      one&&{l:"Rename…",i:"✎",k:"F2",a:()=>W.rename(P),disabled:one===HOME},
      {l:"Move to Trash",i:"🗑",k:"Del",a:()=>W.del(P,false),disabled:ps.includes(HOME)},
      {l:"Delete Permanently",i:"✕",k:"Shift+Del",danger:true,a:()=>W.del(P,true),disabled:ps.includes(HOME)},
      {sep:1},
      {l:"Compress",i:"🗜",sub:[{l:"Here (as ZIP)",i:"🗜",a:()=>fmCompress(W,ps,"zip")},{l:"Here (as TAR.GZ)",i:"🗜",a:()=>fmCompress(W,ps,"tgz")},{l:"Compress to…",i:"…",a:()=>fmCompressTo(W,ps)}]},
      anyArch&&{l:"Extract",i:"📦",sub:arch?[{l:"Extract Archive Here, Autodetect Subfolder",i:"📦",a:()=>fmExtract(W,one,"auto")},{l:"Extract Archive Here",i:"📂",a:()=>fmExtract(W,one,"here")},{l:"Extract Archive to New Folder",i:"🗂",a:()=>fmExtract(W,one,"folder")},{sep:1},{l:"Open in Archive Viewer",i:"🔍",a:()=>fmArk(W,one)}]
        :[{l:`Extract ${ps.filter(p=>Arc.supported(FSX.base(p))).length} Archives Here`,i:"📦",a:async()=>{ for(const p of ps)if(FS[p]&&Arc.supported(FSX.base(p)))await fmExtract(W,p,"auto"); }}]},
      {sep:1},
      k==="image"&&(n.blob||n.gen)&&{l:"Set as Wallpaper",i:"🖼",a:()=>setWall("file:"+one)},
      {l:ps.length===1&&!isDir?"Download to Computer":"Download as ZIP",i:"⬇",a:()=>fmDownload(W,ps)},
      {sep:1},
      {l:"Properties",i:"ⓘ",k:"Alt+Enter",a:()=>fmProps(W,ps,P)}],x,y); };
  W.bgMenu=(P,x,y)=>{ const ro=P.virtual()||!!P.query, trash=P.cwd===TRASH;
    fmMenu([
      !ro&&!trash&&{l:"Create New",i:"＋",sub:[{l:"Folder…",i:"📁",k:"Ctrl+Shift+N",a:()=>W.newItem(P,"dir")},{sep:1},{l:"Text File…",i:"📝",a:()=>W.newItem(P,"txt")},{l:"Markdown File…",i:"Ⓜ",a:()=>W.newItem(P,"md")},{l:"HTML File…",i:"🌐",a:()=>W.newItem(P,"html")},{l:"Empty File…",i:"📄",a:()=>W.newItem(P,"empty")}]},
      !ro&&!trash&&{l:"Paste",i:"📋",k:"Ctrl+V",disabled:!FM.clip,a:()=>W.paste(P)},
      {l:"Select All",i:"☑",k:"Ctrl+A",a:()=>{ P.sel=new Set(P.paths()); P.paintSel(); }},
      !ro&&!trash&&{l:"Upload Files…",i:"⬆",a:()=>W.upload(P)},
      trash&&{l:"Empty Trash",i:"🗑",danger:true,a:()=>fmEmptyTrash(root)},
      {sep:1},
      !ro&&{l:"Open Terminal Here",i:"›_",k:"F4",a:()=>W.terminal(P)},
      {l:"View Mode",i:"▦",sub:viewSub()},{l:"Sort By",i:"⇅",sub:sortSub()},
      {l:"Show Hidden Files",check:fmPrefs().hidden,k:"Ctrl+H",a:()=>{ const S=fmPrefs(); S.hidden=!S.hidden; fmSave(); W.renderAll(); }},
      {sep:1},
      !P.virtual()&&{l:"Properties",i:"ⓘ",a:()=>fmProps(W,[P.cwd],P)}],x,y); };
  W.mainMenu=(x,y)=>{ const S=fmPrefs(), P=W.P();
    fmMenu([{l:"New Window",i:"🗗",a:()=>spawn("files",{multi:true,path:P.virtual()?HOME:P.cwd})},
      {l:W.panes.length>1?"Close Split View":"Split View",i:"◫",k:"F3",a:W.toggleSplit},
      {l:"Open Terminal Here",i:"›_",k:"F4",a:()=>W.terminal(P)},{sep:1},
      {l:"Undo"+(FM.undo.length?": "+FM.undo[FM.undo.length-1].label:""),i:"↶",k:"Ctrl+Z",disabled:!FM.undo.length,a:fmDoUndo},
      {l:"Paste",i:"📋",k:"Ctrl+V",disabled:!FM.clip||P.virtual(),a:()=>W.paste(P)},{sep:1},
      {l:"View Mode",i:"▦",sub:viewSub()},{l:"Sort By",i:"⇅",sub:sortSub()},
      {l:"Show Hidden Files",check:S.hidden,k:"Ctrl+H",a:()=>{ S.hidden=!S.hidden; fmSave(); W.renderAll(); }},
      {l:"Show Image Previews",check:S.preview,a:()=>{ S.preview=!S.preview; fmSave(); W.renderAll(); }},
      {l:"Information Panel",check:S.info,a:()=>{ S.info=!S.info; fmSave(); W.update(); }},{sep:1},
      {l:"Empty Trash",i:"🗑",danger:true,disabled:!(FS[TRASH]&&FS[TRASH].children.length),a:()=>fmEmptyTrash(root)},
      {l:"Keyboard Shortcuts",i:"⌨",a:shortcuts}],x,y); };
  function shortcuts(){ const K=[["Enter","Open"],["Backspace · Alt+←","Back"],["Alt+→ / Alt+↑","Forward / Up"],["Ctrl+L","Type a location"],["Ctrl+F","Search"],["F2","Rename"],["Del","Move to Trash"],["Shift+Del","Delete permanently"],
      ["Ctrl+C / X / V","Copy / Cut / Paste"],["Ctrl+D","Duplicate"],["Ctrl+Z","Undo"],["Ctrl+A","Select all"],["Shift+click / arrows","Extend selection"],["Ctrl+Shift+N","New folder"],
      ["Ctrl+H","Show hidden files"],["Ctrl+1 / 2 / 3","Icons / Compact / Details"],["Ctrl + = / −","Zoom icons"],["F3","Split view"],["F4","Terminal here"],["F5","Refresh"],["Alt+Enter","Properties"],["Type letters","Jump to a file"]];
    fmDialog(root,{title:"Keyboard shortcuts",wide:true,html:`<dl class="fm-keys">${K.map(([k,v])=>`<dt><kbd>${k}</kbd></dt><dd>${v}</dd>`).join("")}</dl>`,buttons:[{l:"Close",v:null,primary:true}]}); }

  /* ---------- sidebar ---------- */
  function renderSide(){ const P=W.P(), tn=(FS[TRASH]&&FS[TRASH].children.length)||0, [wt,wd]=FSX.where();
    const pl=[["🏠","Home",HOME],["🖥️","Desktop",HOME+"/Desktop"],["📄","Documents",HOME+"/Documents"],["⬇️","Downloads",HOME+"/Downloads"],["🖼️","Pictures",HOME+"/Pictures"],["🎵","Music",HOME+"/Music"],["🎬","Videos",HOME+"/Videos"]];
    const est=FM.est, used=est?est.usage:Object.values(FS).reduce((a,n)=>a+(n.size||0),0), quota=est?est.quota:0;
    side.innerHTML=`<h4>Places</h4>${pl.map(([i,l,p])=>`<div class="fm-pl${P.cwd===p?" active":""}" data-p="${escA(p)}" tabindex="0">${i} <span>${l}</span></div>`).join("")}
      <div class="fm-pl${P.cwd===TRASH?" active":""}" data-p="${escA(TRASH)}" tabindex="0">${tn?"🗑️":"🗑"} <span>Trash</span>${tn?`<em>${tn}</em>`:""}</div>
      <h4>Search</h4><div class="fm-pl${P.virtual()?" active":""}" data-p="recent:" tabindex="0">🕘 <span>Recent Files</span></div>
      <h4>Devices</h4><div class="fm-pl${P.cwd==="/"?" active":""}" data-p="/" tabindex="0">💽 <span>GodlyOS</span></div>
      <div class="fm-dev"><div class="bar"><i style="width:${quota?Math.max(2,Math.min(100,used/quota*100)).toFixed(1):3}%"></i></div><span>${humanSize(used)}${quota?" of "+humanSize(quota)+" used":" used"}</span></div>
      <div class="files-store"><b>${wt}</b><span>${wd}</span></div>`;
    side.querySelectorAll(".fm-pl").forEach(d=>{ const p=d.dataset.p;
      d.onclick=()=>{ if(p===TRASH)FSX.ensureDir(TRASH); W.P().go(p); }; d.onkeydown=e=>{ if(e.key==="Enter")d.click(); };
      d.oncontextmenu=e=>{ e.preventDefault(); fmMenu([{l:"Open",i:"↗",a:()=>d.click()},p!=="recent:"&&{l:"Open in New Window",i:"🗗",a:()=>spawn("files",{multi:true,path:p})},p===TRASH&&{sep:1},p===TRASH&&{l:"Empty Trash",i:"🗑",danger:true,a:()=>fmEmptyTrash(root)}],e.clientX,e.clientY); };
      if(p==="recent:")return;
      d.ondragover=e=>{ if(isInternal(e)||[...e.dataTransfer.types].includes("Files")){ e.preventDefault(); e.stopPropagation(); hl(d); } };
      d.ondragleave=()=>hl(null);
      d.ondrop=e=>{ e.preventDefault(); e.stopPropagation(); hl(null); if(p===TRASH)FSX.ensureDir(TRASH); onDrop(e,p); }; });
    if(!FM.estT||Date.now()-FM.estT>15000){ FM.estT=Date.now(); if(navigator.storage&&navigator.storage.estimate)navigator.storage.estimate().then(e=>{ FM.est=e; }).catch(()=>{}); } }

  /* ---------- status, title, toolbar, info ---------- */
  W.update=()=>{ const P=W.P(); if(!P)return; const S=fmPrefs(), ps=P.selected();
    $("[data-a=back]",body).disabled=!P.hist.length; $("[data-a=fwd]",body).disabled=!P.fut.length; $("[data-a=up]",body).disabled=P.cwd==="/"||P.virtual();
    $$(".fm-seg [data-v]",body).forEach(b=>b.classList.toggle("on",b.dataset.v===S.view)); $("[data-a=split]",body).classList.toggle("on",W.panes.length>1); $("[data-a=info]",body).classList.toggle("on",!!S.info);
    zoom.value=S.zoom;
    let sum; if(ps.length){ const sz=ps.reduce((a,p)=>a+fmSize(p),0); sum=ps.length===1?`“${FSX.base(ps[0])}” selected (${humanSize(sz)})`:`${ps.length} items selected (${humanSize(sz)})`; }
    else { const all=P.paths(), d=all.filter(p=>FS[p]&&FS[p].type==="dir").length, f=all.length-d, sz=all.reduce((a,p)=>a+(FS[p]&&FS[p].type==="file"?FS[p].size||0:0),0);
      sum=P.query?`${all.length} result${all.length===1?"":"s"}`:`${d} folder${d===1?"":"s"}, ${f} file${f===1?"":"s"}${f?` (${humanSize(sz)})`:""}`; }
    $(".fm-sum",body).textContent=sum;
    $$(".fm-pl",side).forEach(x=>x.classList.toggle("active",x.dataset.p===P.cwd));
    const w=body.closest(".win"); if(w&&rec){ const t=$(".win-title",w); if(t)t.innerHTML=`<span class="gi">${APPS.files.icon}</span>${escapeHtml(P.title())}${rec.n>1?` <span class="win-n">${rec.n}</span>`:""}`; }
    info.hidden=!S.info; if(S.info){ clearTimeout(W._it); W._it=setTimeout(renderInfo,60); } };
  function renderInfo(){ const P=W.P(), ps=P.selected(), p=ps.length===1?ps[0]:(!ps.length&&!P.virtual()?P.cwd:null);
    if(!p){ info.innerHTML=`<div class="pv">${fileSVG("other")}</div><h3>${ps.length} items</h3><dl><dt>Total size</dt><dd>${humanSize(ps.reduce((a,q)=>a+fmSize(q),0))}</dd></dl>`; return; }
    const n=FS[p]; if(!n){ info.innerHTML=""; return; }
    const rows=[["Type",fmType(p,n)]]; if(n.type==="dir"){ const c=fmCount(p); rows.push(["Contains",`${c.files} files, ${c.dirs} folders`],["Size",humanSize(fmSize(p))]); } else rows.push(["Size",humanSize(n.size)]);
    rows.push(["Modified",fmDate(n.mtime)],["Location",p==="/"?"—":fmNice(FSX.parent(p))]); if(n.trashFrom)rows.push(["From",fmNice(FSX.parent(n.trashFrom))]);
    info.innerHTML=`<div class="pv">${n.type==="dir"?fileSVG("dir"):iconForPath(p)}</div><h3>${escapeHtml(p===HOME?"Home":p==="/"?"GodlyOS":FSX.base(p))}</h3><dl>${rows.map(([k,v])=>`<dt>${k}</dt><dd>${escapeHtml(String(v))}</dd>`).join("")}</dl><div class="ix"></div>`;
    if(n.type==="file"&&FSX.kindOf(p,n)==="image"&&(n.blob||n.gen))FSX.thumbUrl(p).then(u=>{ const pv=$(".pv",info); if(u&&pv&&W.P().selected()[0]===p){ const im=new Image(); im.onload=()=>{ pv.innerHTML=""; pv.appendChild(im); const dl=$("dl",info); if(dl)dl.insertAdjacentHTML("beforeend",`<dt>Dimensions</dt><dd>${im.naturalWidth} × ${im.naturalHeight}</dd>`); }; im.src=u; } });
    if(n.type==="file"&&Arc.supported(FSX.base(p))&&(n.blob||n.content!=null))FSX.blobOf(p).then(b=>b&&Arc.list(b,FSX.base(p))).then(d=>{ if(!d)return; const x=$(".ix",info); if(x)x.innerHTML=`<p class="faint">📦 ${d.entries.filter(e=>!e.dir).length} files inside · ${humanSize(d.entries.reduce((a,e)=>a+(e.size||0),0))} unpacked</p><button class="fbtn pri" data-x>Extract Here</button>`; const b=$("[data-x]",info); if(b)b.onclick=()=>fmExtract(W,p,"auto",null,null,d); }).catch(()=>{});
    if(n.content!=null&&n.content.length){ const x=$(".ix",info); if(x)x.insertAdjacentHTML("beforeend",`<pre class="fm-peek">${escapeHtml(n.content.slice(0,600))}</pre>`); } }

  /* ---------- toolbar wiring ---------- */
  $$(".fm-tool [data-a]",body).forEach(b=>b.onclick=e=>{ e.stopPropagation(); const P=W.P(), a=b.dataset.a;
    if(a==="back"&&P.hist.length){ P.fut.push(P.cwd); P.go(P.hist.pop(),false); }
    else if(a==="fwd"&&P.fut.length){ P.hist.push(P.cwd); P.go(P.fut.pop(),false); }
    else if(a==="up"&&!P.virtual()&&P.cwd!=="/"){ const from=P.cwd; P.go(FSX.parent(P.cwd)); P.sel=new Set([from]); P.focus=P.anchor=from; P.paintSel(); }
    else if(a==="split")W.toggleSplit();
    else if(a==="info"){ const S=fmPrefs(); S.info=!S.info; fmSave(); W.update(); }
    else if(a==="menu"){ const r=b.getBoundingClientRect(); W.mainMenu(r.right-230,r.bottom+4); } });
  $$(".fm-seg [data-v]",body).forEach(b=>b.onclick=()=>W.setView(b.dataset.v));
  zoom.oninput=()=>W.setZoom(+zoom.value);
  let st=0; search.oninput=()=>{ clearTimeout(st); st=setTimeout(()=>{ const P=W.P(); P.query=search.value.trim(); P.sel.clear(); P.render(); },140); };
  search.onkeydown=e=>{ e.stopPropagation(); if(e.key==="Escape"){ search.value=""; const P=W.P(); P.query=""; P.render(); P.scroll.focus(); } if(e.key==="Enter"||e.key==="ArrowDown"){ e.preventDefault(); const P=W.P(); P.scroll.focus(); P.move("Home"); } };
  root.addEventListener("wheel",e=>{ if(!(e.ctrlKey||e.metaKey)||!e.target.closest(".fm-scroll"))return; e.preventDefault(); W.setZoom(fmPrefs().zoom+(e.deltaY<0?8:-8)); },{passive:false});

  /* ---------- keyboard ---------- */
  let ta="", taT=0;
  root.addEventListener("keydown",e=>{ if(e.target.closest(".fx-modal")||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
    const P=W.P(), k=e.key, K=k.length===1?k.toLowerCase():k, c=e.ctrlKey||e.metaKey, sel=P.selected(); let hit=true;
    if(c&&e.shiftKey&&K==="n")W.newItem(P,"dir");
    else if(c&&e.altKey&&K==="c")W.copyLoc(P);
    else if(c&&K==="c")W.copy(P,false); else if(c&&K==="x")W.copy(P,true); else if(c&&K==="v")W.paste(P);
    else if(c&&K==="a"){ P.sel=new Set(P.paths()); P.paintSel(); }
    else if(c&&K==="d")W.duplicate(P); else if(c&&K==="z")fmDoUndo();
    else if(c&&K==="h"){ const S=fmPrefs(); S.hidden=!S.hidden; fmSave(); W.renderAll(); toast(S.hidden?"Showing hidden files":"Hiding hidden files"); }
    else if(c&&K==="f"){ search.focus(); search.select(); } else if(c&&K==="l")P.editPath();
    else if(c&&(K==="1"||K==="2"||K==="3"))W.setView(["icons","compact","details"][+K-1]);
    else if(c&&(K==="="||K==="+"))W.setZoom(fmPrefs().zoom+8); else if(c&&K==="-")W.setZoom(fmPrefs().zoom-8);
    else if(k==="F2")W.rename(P); else if(k==="F3")W.toggleSplit(); else if(k==="F4")W.terminal(P); else if(k==="F5")W.renderAll();
    else if(k==="Delete")W.del(P,e.shiftKey);
    else if(k==="Enter"&&e.altKey)fmProps(W,sel,P);
    else if(k==="Enter"&&sel.length){ if(sel.length===1)W.open(P,sel[0]); else sel.forEach(p=>{ if(FS[p].type!=="dir")openPath(p); }); }
    else if(k==="Backspace"||(e.altKey&&k==="ArrowLeft"))$("[data-a=back]",body).click();
    else if(e.altKey&&k==="ArrowRight")$("[data-a=fwd]",body).click(); else if(e.altKey&&k==="ArrowUp")$("[data-a=up]",body).click();
    else if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Home","End"].includes(k))P.move(k,e.shiftKey);
    else if(k==="Escape"){ if(P.query){ search.value=""; P.query=""; P.render(); } else { P.sel.clear(); P.paintSel(); } }
    else if(k==="ContextMenu"||(e.shiftKey&&k==="F10")){ const it=P.focus&&P.itemEl(P.focus), r=(it||P.scroll).getBoundingClientRect(); if(sel.length)W.itemMenu(P,sel,r.left+20,r.top+20); else W.bgMenu(P,r.left+20,r.top+20); }
    else if(k==="Tab"&&W.panes.length>1){ W.setActive(W.panes[(W.active+1)%W.panes.length]); W.P().scroll.focus(); }
    else if(k.length===1&&!c&&!e.altKey&&/\S/.test(k)){ clearTimeout(taT); ta+=k.toLowerCase(); taT=setTimeout(()=>ta="",900);
      const ps=P.paths(), start=Math.max(0,ps.indexOf(P.focus)), order=ps.slice(start+(ta.length===1?1:0)).concat(ps.slice(0,start+(ta.length===1?1:0)));
      const m=order.find(p=>FSX.base(p).toLowerCase().startsWith(ta)); if(m){ P.sel=new Set([m]); P.focus=P.anchor=m; P.paintSel(); const it=P.itemEl(m); if(it)it.scrollIntoView({block:"nearest"}); } }
    else hit=false;
    if(hit){ e.preventDefault(); e.stopPropagation(); } });

  /* ---------- live updates ---------- */
  const onFs=()=>{ if(!body.isConnected){ document.removeEventListener("lumin-fs",onFs); document.removeEventListener("lumin-clip",onFs); return; } if(root.querySelector(".fm-ren"))return; W.renderAll(); };
  document.addEventListener("lumin-fs",onFs); document.addEventListener("lumin-clip",onFs);
  root.addEventListener("dragover",e=>{ if([...e.dataTransfer.types].includes("Files")&&!isInternal(e))e.preventDefault(); });

  W.panes.push(makePane(startDir)); W.panes[0].el.classList.add("active");
  W.renderAll(); setTimeout(()=>{ W.P().scroll.focus({preventScroll:true}); },60);
  if(opts.select&&FS[opts.select]){ const P=W.P(); P.sel=new Set([opts.select]); P.focus=P.anchor=opts.select; P.paintSel(); }
  if(opts.ark&&FS[opts.ark])setTimeout(()=>fmArk(W,opts.ark),200);
  if(rec)rec.fm=W;
}

/* ------------------------------------------------------------------
   Default apps: archives → Archive viewer, HTML → Nova Browser,
   media → Viewer, editable text → Text Editor, everything else → Kate
   ------------------------------------------------------------------ */
const isHtmlPath=p=>/\.(html?|xhtml)$/i.test(p);
function openInNova(path){ spawn("browser",{multi:true,url:"file://"+path}); }
function openInKate(path){ const ks=[...windows.entries()].filter(([,r])=>r.kate&&r.el.isConnected);
  const pick=ks.filter(([,r])=>!r.min).pop()||ks.pop();
  if(pick){ const [id,r]=pick; if(r.min)restoreWin(id); focusWin(id); r.kate.open(path); return id; }
  spawn("kate",{multi:true,path}); }
const _fmOpenPath=openPath;
openPath=function(path){ const n=FS[path]; if(!n){ toast("Not found: "+path); return; }
  if(n.type==="dir"){ spawn("files",{multi:true,path}); return; }
  if(Arc.supported(FSX.base(path))){ spawn("files",{multi:true,path:FSX.parent(path),select:path,ark:path}); return; }
  if(isHtmlPath(path)){ openInNova(path); return; }
  const k=FSX.kindOf(path,n);
  if(["image","audio","video","pdf"].includes(k)){ spawn("viewer",{multi:true,path}); return; }
  if(k==="text"&&n.content!=null){ openFileInEditor(path); return; }
  if(k==="disc"||k==="archive"||n.sample){ spawn("viewer",{multi:true,path}); return; } // nothing to read in these
  openInKate(path); };

/* ==================================================================
   TERMINAL — zip / unzip / tar / gzip / gunzip / trash
   ================================================================== */
const _fmTermHook=termHook;
termHook=function(cmd,args,api,raw){
  const P=api.print, er=s=>P(`<span class="er">${escapeHtml(s)}</span>`), dim=s=>`<span class="dim">${s}</span>`, R=p=>api.resolve(p);
  const run=fn=>{ fn().catch(e=>er(cmd+": "+e.message)); return true; };
  if(cmd==="zip"){ const a=args.filter(x=>!/^-/.test(x)); if(a.length<2){ er("usage: zip [-r] archive.zip files…"); return true; }
    return run(async()=>{ let out=R(a[0]); if(!/\.zip$/i.test(out))out+=".zip"; const src=a.slice(1).map(R).filter(p=>{ if(!FS[p]){ er(`zip: ${FSX.base(p)}: not found`); return false; } return true; }); if(!src.length)return;
      const ents=await fmGather(src,[]); ents.forEach(e=>P(dim(`  adding: ${escapeHtml(e.path)}${e.dir?"/":""}`))); const b=await Arc.zip(ents); await FSX.putFile(FSX.parent(out),FSX.base(out),b,Date.now(),true);
      P(`<span class="ok">created ${escapeHtml(FSX.base(out))}</span> ${dim("("+humanSize(b.size)+")")}`); if(window.Ach)Ach.unlock("zipit"); }); }
  if(cmd==="unzip"){ const listOnly=args.includes("-l"), di=args.indexOf("-d"), dest=di>=0&&args[di+1]?R(args[di+1]):api.getCwd(), f=args.filter((x,i)=>!/^-/.test(x)&&i!==di+1)[0];
    if(!f){ er("usage: unzip [-l] archive.zip [-d folder]"); return true; } const p=R(f); if(!FS[p]){ er(`unzip: cannot find ${f}`); return true; }
    return run(async()=>{ const b=await FSX.blobOf(p); if(!b)throw new Error("sample file has no data"); const d=await Arc.list(b,FSX.base(p));
      if(listOnly){ P(dim("  Length      Date    Name\n---------  ----------  ----")+"\n"+d.entries.map(e=>`${String(e.dir?0:e.size).padStart(9)}  ${new Date(e.mtime||0).toISOString().slice(0,10)}  ${escapeHtml(e.path)}${e.dir?"/":""}`).join("\n")); return; }
      FSX.ensureDir(dest); const r=await fmExtractEntries(p,d.entries,dest,"here"); d.entries.forEach(e=>P(dim(`  ${e.dir?"creating":"inflating"}: ${escapeHtml(e.path)}`)));
      P(`<span class="ok">extracted ${r.files} file${r.files===1?"":"s"}</span>`); if(window.Ach)Ach.unlock("unzip"); }); }
  if(cmd==="tar"){ const fl=(args[0]||"").replace(/^-/,""), rest=args.slice(1), fi=fl.indexOf("f");
    if(!/[ctx]/.test(fl)||fi<0||!rest.length){ er("usage: tar -czf out.tar.gz files…  |  tar -xzf archive.tar.gz [-C folder]  |  tar -tf archive.tar"); return true; }
    const file=R(rest[0]); const ci=rest.indexOf("-C"), dest=ci>=0&&rest[ci+1]?R(rest[ci+1]):api.getCwd();
    if(fl.includes("c"))return run(async()=>{ const src=rest.slice(1).filter((x,i)=>x!=="-C"&&rest[i]!=="-C").map(R).filter(p=>FS[p]); if(!src.length)throw new Error("nothing to archive");
      const ents=await fmGather(src,[]); if(fl.includes("v"))ents.forEach(e=>P(dim(escapeHtml(e.path)+(e.dir?"/":"")))); const b=await Arc.pack(ents,fl.includes("z")||/\.(tgz|gz)$/i.test(file)?"tgz":"tar");
      await FSX.putFile(FSX.parent(file),FSX.base(file),b,Date.now(),true); P(`<span class="ok">created ${escapeHtml(FSX.base(file))}</span> ${dim("("+humanSize(b.size)+")")}`); if(window.Ach)Ach.unlock("zipit"); });
    if(!FS[file]){ er(`tar: ${rest[0]}: Cannot open: No such file`); return true; }
    return run(async()=>{ const b=await FSX.blobOf(file); if(!b)throw new Error("sample file has no data"); const d=await Arc.list(b,FSX.base(file));
      if(fl.includes("t")){ P(d.entries.map(e=>escapeHtml(e.path)+(e.dir?"/":"")).join("\n")||dim("(empty)")); return; }
      FSX.ensureDir(dest); const r=await fmExtractEntries(file,d.entries,dest,"here"); if(fl.includes("v"))d.entries.forEach(e=>P(dim(escapeHtml(e.path))));
      P(`<span class="ok">extracted ${r.files} file${r.files===1?"":"s"}</span>`); if(window.Ach)Ach.unlock("unzip"); }); }
  if(cmd==="gzip"||cmd==="gunzip"){ const f=args.find(x=>!/^-/.test(x)); if(!f){ er(`usage: ${cmd} file`); return true; } const p=R(f); if(!FS[p]||FS[p].type==="dir"){ er(`${cmd}: ${f}: No such file`); return true; }
    return run(async()=>{ const b=await FSX.blobOf(p); if(!b)throw new Error("sample file has no data");
      if(cmd==="gzip"){ if(!Arc.hasCS)throw new Error("not supported in this browser"); const z=new Blob([await new Response(b.stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()],{type:"application/gzip"}); await FSX.putFile(FSX.parent(p),FSX.base(p)+".gz",z,Date.now(),true); await FSX.remove(p); P(dim(`${escapeHtml(FSX.base(p))}.gz (${humanSize(z.size)})`)); }
      else { const d=await Arc.list(b,FSX.base(p)); if(d.kind!=="gz")throw new Error("not a plain .gz file — use tar -xzf"); const e=d.entries[0]; await FSX.putFile(FSX.parent(p),e.path,new Blob([await e.get()],{type:FSX.mimeOf(e.path)}),Date.now(),true); await FSX.remove(p); P(dim(escapeHtml(e.path))); } }); }
  if((cmd==="kate"||cmd==="nova"||cmd==="xdg-open")&&args.length){ for(const a of args.filter(x=>!/^-/.test(x))){ const p=R(a);
      if(cmd==="nova"&&!FS[p]&&/^(https?:\/\/|[\w-]+\.[a-z]{2,})/i.test(a)){ spawn("browser",{multi:true,url:/^https?:/i.test(a)?a:"https://"+a}); continue; }
      if(!FS[p]){ if(cmd==="kate"&&FS[FSX.parent(p)]&&FS[FSX.parent(p)].type==="dir"){ FSX.writeText(p,""); openInKate(p); P(dim("new file "+escapeHtml(FSX.base(p)))); continue; } er(`${cmd}: ${a}: No such file or directory`); continue; }
      if(FS[p].type==="dir"&&cmd!=="xdg-open"){ er(`${cmd}: ${a}: Is a directory`); continue; }
      if(cmd==="kate")openInKate(p); else if(cmd==="nova")openInNova(p); else openPath(p); P(dim(`opening ${escapeHtml(FSX.base(p)||p)}…`)); }
    return true; }
  if(cmd==="trash"||cmd==="gio"&&args[0]==="trash"){ const fs=(cmd==="gio"?args.slice(1):args).filter(x=>!/^-/.test(x));
    if(args.includes("--empty")||(cmd==="trash"&&fs[0]==="empty")){ const n=FS[TRASH]; const k=n?n.children.slice():[]; Promise.all(k.map(c=>FSX.remove(FSX.join(TRASH,c)))).then(()=>{ P(dim(`emptied trash (${k.length} item${k.length===1?"":"s"})`)); if(k.length&&window.Ach)Ach.unlock("trash"); }); return true; }
    if(!fs.length){ er("usage: trash files…  |  trash empty"); return true; } const m=fmTrash(fs.map(R).filter(p=>FS[p])); P(dim(`moved ${m.length} item${m.length===1?"":"s"} to Trash`)); return true; }
  return _fmTermHook(cmd,args,api,raw); };

APPS.files.build=buildFiles3; APPS.files.w=Math.max(APPS.files.w||0,860); APPS.files.h=Math.max(APPS.files.h||0,520);
window.Arc=Arc; window.FM=FM;

/* ==================================================================
   KATE 2 — opens any file from Files: text is editable and auto-saves,
   binary files show as a read-only hex dump. Scratch pad kept.
   ================================================================== */
const KATE_LANG={py:"Python",js:"JavaScript",mjs:"JavaScript",ts:"TypeScript",tsx:"TSX",jsx:"JSX",css:"CSS",scss:"SCSS",html:"HTML",htm:"HTML",xhtml:"XHTML",md:"Markdown",json:"JSON",
  txt:"Text",sh:"Shell",bash:"Shell",zsh:"Shell",c:"C",h:"C header",cpp:"C++",hpp:"C++",cs:"C#",java:"Java",kt:"Kotlin",rs:"Rust",go:"Go",rb:"Ruby",php:"PHP",lua:"Lua",sql:"SQL",
  xml:"XML",svg:"SVG",yml:"YAML",yaml:"YAML",toml:"TOML",ini:"INI",conf:"Config",cfg:"Config",rc:"Config",log:"Log",csv:"CSV",bat:"Batch",ps1:"PowerShell",swift:"Swift",dart:"Dart",vue:"Vue"};
const kateLang=n=>KATE_LANG[FSX.extOf(n)]||"Plain text";
const kateIcon=n=>({py:"🐍",js:"📜",ts:"📜",css:"🎨",html:"🌐",htm:"🌐",md:"📝",json:"🧩",sh:"⚙️"})[FSX.extOf(n)]||"📄";
function kateHex(u8,total){ const L=[]; for(let o=0;o<u8.length;o+=16){ const row=u8.subarray(o,o+16); let hex="", asc="";
    for(let i=0;i<16;i++){ if(i<row.length){ hex+=row[i].toString(16).padStart(2,"0")+" "; asc+=row[i]>=32&&row[i]<127?String.fromCharCode(row[i]):"."; } else hex+="   "; if(i===7)hex+=" "; }
    L.push(o.toString(16).padStart(8,"0")+"  "+hex+" |"+asc+"|"); }
  if(total>u8.length)L.push(`… ${humanSize(total-u8.length)} more not shown`); return L.join("\n"); }
function buildKate3(body,ctx){
  const rec=ctx&&ctx.rec, opts=(rec&&rec.opts)||{};
  let scratch=loadKate(); const tabs=[]; let cur=null, saveT=0;
  body.innerHTML=`<div class="kate">
    <div class="kate-side"><div class="obs-side-top"><b>📘 Kate</b><span class="kate-tb"><button class="obs-new" data-k="open" title="Open a file (Ctrl+O)" aria-label="Open a file">📂</button><button class="obs-new" data-k="new" title="New scratch file" aria-label="New scratch file">＋</button></span></div>
      <div class="kate-h">Documents</div><div class="kate-list" data-l="docs"></div><div class="kate-h">Scratch pad</div><div class="kate-list" data-l="scratch"></div>
      <div class="kate-tip">Drop files here from Files, or right-click a file → Open With → Kate</div></div>
    <div class="kate-main"><div class="kate-tabs"></div><div class="kate-banner" hidden></div>
      <div class="kate-edit"><div class="kate-gutter"></div><textarea class="kate-ta" spellcheck="false" wrap="off" aria-label="Editor"></textarea></div>
      <div class="kate-status"><span class="k-lang"></span><span class="k-path"></span><div style="flex:1"></div><button class="kate-btn" data-k="nova" hidden>🌐 Preview in Nova</button><button class="kate-btn" data-k="files" hidden>📂 Show in Files</button><span class="k-pos">Ln 1, Col 1</span><span class="k-saved"></span></div></div></div>`;
  const root=$(".kate",body), ta=$(".kate-ta",body), gutter=$(".kate-gutter",body), tabBar=$(".kate-tabs",body), banner=$(".kate-banner",body), saved=$(".k-saved",body);
  const setSaved=(txt,col)=>{ saved.textContent=txt; saved.style.color=col||"var(--ok)"; };
  const persistScratch=()=>localStorage.setItem("lumin-kate",JSON.stringify(scratch));
  function gut(){ const n=ta.value.split("\n").length; gutter.innerHTML=Array.from({length:n},(_,i)=>i+1).join("<br>"); gutter.scrollTop=ta.scrollTop; }
  function pos(){ const s=ta.value.slice(0,ta.selectionStart).split("\n"); $(".k-pos",body).textContent=`Ln ${s.length}, Col ${s[s.length-1].length+1}`; }
  function title(){ const w=body.closest(".win"); if(!w||!cur)return; const t=$(".win-title",w); if(t)t.innerHTML=`<span class="gi">📘</span>${escapeHtml(cur.name)}${cur.dirty?" ●":""} — Kate${rec&&rec.n>1?` <span class="win-n">${rec.n}</span>`:""}`; }
  function render(){ if(!cur)return;
    tabBar.innerHTML=tabs.map((t,i)=>`<div class="kate-tab${t===cur?" on":""}${t.dirty?" dirty":""}" data-t="${i}" title="${escA(t.path||"Scratch: "+t.name)}">${kateIcon(t.name)} ${escapeHtml(t.name)}${t.dirty?" ●":""} <span class="x" data-x="${i}" title="Close (Ctrl+W)">✕</span></div>`).join("");
    if(ta.value!==cur.text)ta.value=cur.text; ta.readOnly=!!cur.ro; ta.classList.toggle("ro",!!cur.ro);
    banner.hidden=!cur.note; banner.innerHTML=cur.note||"";
    $(".k-lang",body).textContent=cur.hex?"Hex dump":kateLang(cur.name); $(".k-path",body).textContent=cur.path?fmNice(cur.path):"scratch pad";
    $("[data-k=nova]",body).hidden=!(cur.path&&isHtmlPath(cur.path)); $("[data-k=files]",body).hidden=!cur.path;
    if(cur.loading)setSaved("loading…","var(--txt-dim)"); else if(cur.ro)setSaved("read-only","var(--txt-dim)"); else if(!cur.dirty)setSaved("● saved");
    const docs=tabs.filter(t=>t.path);
    $("[data-l=docs]",body).innerHTML=docs.length?docs.map(t=>`<div class="obs-item${t===cur?" on":""}" data-t="${tabs.indexOf(t)}" title="${escA(t.path)}">${kateIcon(t.name)} ${escapeHtml(t.name)}</div>`).join(""):`<div class="kate-none">No files open</div>`;
    $("[data-l=scratch]",body).innerHTML=Object.keys(scratch).map(n=>`<div class="obs-item${cur.scratch&&cur.name===n?" on":""}" data-s="${escA(n)}">${kateIcon(n)} ${escapeHtml(n)}${Object.keys(scratch).length>1?`<span class="kate-del" data-del="${escA(n)}" title="Delete scratch file">✕</span>`:""}</div>`).join("");
    gut(); pos(); title(); }
  function activate(t){ cur=t; render(); if(!t.ro)ta.focus({preventScroll:true}); }
  function openScratch(name){ let t=tabs.find(x=>x.scratch&&x.name===name); if(!t){ t={key:"s:"+name,name,scratch:true,text:scratch[name]||""}; tabs.push(t); } activate(t); }
  async function load(t){ const n=FS[t.path]; t.note=""; t.ro=false; t.hex=false;
    if(!n){ t.text=""; t.ro=true; t.note="⚠️ This file was moved or deleted."; return; }
    if(n.type==="dir"){ t.text=""; t.ro=true; t.note="📁 That's a folder — open it in Files."; return; }
    if(n.content!=null){ t.text=n.content; t.mtime=n.mtime; return; }
    const b=await FSX.blobOf(t.path); t.mtime=n.mtime;
    if(!b){ t.text=""; t.ro=true; t.note="📦 This is a sample file — there's no data inside to show."; return; }
    const MAX=8*1048576, u8=new Uint8Array(await b.slice(0,Math.min(b.size,MAX)).arrayBuffer());
    let txt=null; if(b.size<=MAX&&!u8.subarray(0,8000).includes(0)){ try{ txt=new TextDecoder("utf-8",{fatal:true}).decode(u8); }catch(e){} }
    if(txt!=null){ t.text=txt; return; }
    t.hex=true; t.ro=true; t.text=kateHex(u8.subarray(0,65536),b.size);
    t.note=`🔢 <b>Binary file</b> (${escapeHtml(n.mime||"unknown type")}, ${humanSize(b.size)}) — shown as a read-only hex dump${b.size>65536?" of the first 64 KB":""}. <button class="kate-btn" data-k="dl">⬇ Download</button>`; }
  async function openFile(path){ let t=tabs.find(x=>x.path===path);
    if(!t){ t={key:"f:"+path,name:FSX.base(path),path,text:"",loading:true}; tabs.push(t); activate(t); await load(t); t.loading=false; }
    activate(t); }
  async function saveFile(t){ if(!t||!t.path||t.ro||!t.dirty)return; clearTimeout(saveT);
    try{ const n=FS[t.path]; if(n&&n.blob)await FSX.putFile(FSX.parent(t.path),FSX.base(t.path),new Blob([t.text],{type:n.mime&&n.mime!=="application/octet-stream"?n.mime:(FSX.mimeOf(t.path)||"text/plain")}),Date.now(),true);
      else FSX.writeText(t.path,t.text);
      t.mtime=FS[t.path]&&FS[t.path].mtime; t.dirty=false; if(t===cur){ setSaved("● saved"); render(); } }
    catch(e){ setSaved("● not saved","#ff6b6b"); toast("Kate couldn't save: "+e.message); } }
  function closeTab(i){ const t=tabs[i]; if(!t)return; if(t.dirty)saveFile(t); tabs.splice(i,1);
    if(!tabs.length){ openScratch(Object.keys(scratch)[0]); return; } if(t===cur)activate(tabs[Math.max(0,i-1)]); else render(); }
  async function askOpen(){ const v=await luminAsk(root,{title:"Open file",value:(cur&&cur.path?FSX.parent(cur.path):HOME)+"/",ok:"Open"}); if(v==null)return;
    let p=v.trim(); if(p==="~"||p.startsWith("~/"))p=HOME+p.slice(1); if(!p.startsWith("/"))p=FSX.join(HOME,p); p=p.replace(/\/+$/,"")||"/";
    if(!FS[p]){ const d=FSX.parent(p); if(FS[d]&&FS[d].type==="dir"&&FSX.validName(FSX.base(p))){ FSX.writeText(p,""); toast("Created "+FSX.base(p)); } else { toast("No such file: "+p); return; } }
    if(FS[p].type==="dir"){ toast("That's a folder"); return; } openFile(p); }
  ta.addEventListener("input",()=>{ if(!cur||cur.ro)return; cur.text=ta.value; gut();
    if(cur.scratch){ scratch[cur.name]=ta.value; persistScratch(); setSaved("● saved"); return; }
    if(!cur.dirty){ cur.dirty=true; render(); } setSaved("● editing…","var(--warn,#ffb44d)"); const t=cur; clearTimeout(saveT); saveT=setTimeout(()=>saveFile(t),600); });
  ta.onscroll=()=>gutter.scrollTop=ta.scrollTop;
  ta.addEventListener("keyup",pos); ta.addEventListener("click",pos);
  ta.addEventListener("keydown",e=>{ if(e.key==="Tab"&&!ta.readOnly){ e.preventDefault(); const s=ta.selectionStart; ta.setRangeText("    ",s,ta.selectionEnd,"end"); ta.dispatchEvent(new Event("input")); } });
  root.addEventListener("keydown",e=>{ const c=e.ctrlKey||e.metaKey, k=e.key.toLowerCase();
    if(c&&k==="s"){ e.preventDefault(); if(cur&&cur.path){ cur.dirty=true; saveFile(cur); } else setSaved("● saved"); }
    else if(c&&k==="o"){ e.preventDefault(); askOpen(); } else if(c&&k==="w"){ e.preventDefault(); closeTab(tabs.indexOf(cur)); } });
  root.addEventListener("click",e=>{ const x=e.target.closest("[data-x]"); if(x){ e.stopPropagation(); closeTab(+x.dataset.x); return; }
    const del=e.target.closest("[data-del]"); if(del){ e.stopPropagation(); const n=del.dataset.del; delete scratch[n]; persistScratch(); const i=tabs.findIndex(t=>t.scratch&&t.name===n); if(i>=0)closeTab(i); else render(); return; }
    const tb=e.target.closest("[data-t]"); if(tb){ activate(tabs[+tb.dataset.t]); return; }
    const s=e.target.closest("[data-s]"); if(s){ openScratch(s.dataset.s); return; }
    const k=e.target.closest("[data-k]"); if(!k)return; const a=k.dataset.k;
    if(a==="new"){ let i=1,n; do{ n="untitled"+(i++)+".txt"; }while(scratch[n]); scratch[n]=""; persistScratch(); openScratch(n); }
    else if(a==="open")askOpen();
    else if(a==="nova"&&cur&&cur.path){ if(cur.dirty)saveFile(cur); openInNova(cur.path); }
    else if(a==="files"&&cur&&cur.path)spawn("files",{multi:true,path:FSX.parent(cur.path),select:cur.path});
    else if(a==="dl"&&cur&&cur.path)FSX.download(cur.path); });
  root.addEventListener("dragover",e=>{ const ty=[...e.dataTransfer.types]; if(ty.includes("text/lumin-paths")||ty.includes("text/lumin-path")){ e.preventDefault(); e.dataTransfer.dropEffect="copy"; root.classList.add("drop"); } });
  root.addEventListener("dragleave",e=>{ if(!root.contains(e.relatedTarget))root.classList.remove("drop"); });
  root.addEventListener("drop",e=>{ root.classList.remove("drop"); let ps=[]; try{ ps=JSON.parse(e.dataTransfer.getData("text/lumin-paths")||"[]"); }catch(_){} if(!ps.length){ const one=e.dataTransfer.getData("text/lumin-path"); if(one)ps=[one]; }
    ps=ps.filter(p=>FS[p]&&FS[p].type==="file"); if(!ps.length)return; e.preventDefault(); e.stopPropagation(); ps.forEach(openFile); });
  /* keep open documents in sync with the file system */
  const onFs=async()=>{ if(!body.isConnected){ document.removeEventListener("lumin-fs",onFs); return; } let changed=false;
    for(const t of tabs){ if(!t.path||t.dirty||t.loading)continue; const n=FS[t.path];
      if(!n){ if(!t.note){ t.ro=true; t.note="⚠️ This file was moved or deleted."; changed=true; } continue; }
      if(n.mtime!==t.mtime&&n.type==="file"){ await load(t); changed=true; } }
    if(changed)render(); };
  document.addEventListener("lumin-fs",onFs);
  if(rec){ rec.kate={open:openFile}; rec.onclose=()=>{ tabs.filter(t=>t.dirty).forEach(saveFile); }; }
  if(opts.path&&FS[opts.path])openFile(opts.path); else openScratch(Object.keys(scratch)[0]||(scratch["untitled1.txt"]="","untitled1.txt"));
}

/* ==================================================================
   NOVA — local HTML pages (file://). Pages run in a sandboxed frame with
   their own opaque origin, so a page can never read GodlyOS storage,
   accounts or files. Relative CSS / JS / images come from the same folder.
   ================================================================== */
function fmResolveRel(dir,ref){ let r; try{ r=decodeURIComponent(ref); }catch(e){ r=ref; } r=r.split(/[?#]/)[0]; if(!r)return null;
  if(r.startsWith("/")&&FS[r])return r;
  const full=(dir==="/"?"":dir)+(r.startsWith("/")?"":"/")+r, out=[]; // "/x" that isn't a real path = the page's own folder as site root
  for(const s of full.split("/")){ if(!s||s===".")continue; if(s==="..")out.pop(); else out.push(s); }
  return "/"+out.join("/"); }
const fmExternal=u=>/^([a-z][\w+.-]*:|\/\/|#)/i.test(u);
async function fmDataUrl(path){ const b=await FSX.blobOf(path); if(!b||b.size>20*1048576)return null;
  return new Promise(res=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=()=>res(null); r.readAsDataURL(b.type?b:new Blob([b],{type:FS[path].mime||"application/octet-stream"})); }); }
async function fmInlineCss(css,dir,depth=0){ // url(...) and @import inside stylesheets
  const jobs=[]; css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g,(m,q,u)=>{ if(!fmExternal(u.trim()))jobs.push(u.trim()); return m; });
  const map={}; for(const u of new Set(jobs)){ const p=fmResolveRel(dir,u); if(p&&FS[p]&&FS[p].type==="file"){ const d=await fmDataUrl(p); if(d)map[u]=d; } }
  css=css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g,(m,q,u)=>map[u.trim()]?`url("${map[u.trim()]}")`:m);
  if(depth<3){ const imps=[...css.matchAll(/@import\s+(?:url\()?\s*['"]?([^'")\s;]+)['"]?\s*\)?\s*;/g)];
    for(const m of imps){ if(fmExternal(m[1]))continue; const p=fmResolveRel(dir,m[1]); if(p&&FS[p]&&FS[p].type==="file")css=css.replace(m[0],await fmInlineCss(await FSX.text(p),FSX.parent(p),depth+1)); } }
  return css; }
async function renderLocalFile(view,path,nav){
  if(view._fmOff){ view._fmOff(); view._fmOff=null; }
  const n=FS[path];
  if(!n||n.type!=="file"){ view.innerHTML=`<div class="br-doc"><h1>📄 File not found</h1><p class="muted"><code>${escapeHtml(path)}</code> doesn't exist in GodlyOS. It may have been moved, renamed or deleted.</p></div>`; return; }
  const name=FSX.base(path), dir=FSX.parent(path), isHtml=isHtmlPath(path)||FSX.extOf(path)==="svg";
  view.innerHTML=`<div class="br-local"><div class="br-filebar">📄 <b>${escapeHtml(name)}</b><span>${escapeHtml(fmNice(dir))}</span><i class="br-live" title="Reloads by itself when the file changes">● live</i><div style="flex:1"></div>
      <button class="kate-btn" data-a="kate">📘 Edit in Kate</button><button class="kate-btn" data-a="files">📂 Show in Files</button><button class="kate-btn" data-a="src">⟨/⟩ Source</button></div>
    <div class="br-local-body"><div class="ext-load"><div class="spin"></div>Opening ${escapeHtml(name)}…</div></div></div>`;
  const bodyEl=$(".br-local-body",view);
  $(".br-filebar",view).onclick=e=>{ const b=e.target.closest("[data-a]"); if(!b)return; const a=b.dataset.a;
    if(a==="kate")openInKate(path); else if(a==="files")spawn("files",{multi:true,path:dir,select:path});
    else if(a==="src"){ const on=bodyEl.classList.toggle("src"); b.classList.toggle("on",on); } };
  let src=await FSX.text(path);
  if(!isHtml){ bodyEl.innerHTML=`<pre class="br-src"></pre>`; $("pre",bodyEl).textContent=src; return; }
  const doc=new DOMParser().parseFromString(src,"text/html");
  for(const s of [...doc.querySelectorAll('link[rel~="stylesheet"][href]')]){ const h=s.getAttribute("href"); if(fmExternal(h))continue; const p=fmResolveRel(dir,h);
    if(p&&FS[p]&&FS[p].type==="file"){ const st=doc.createElement("style"); st.textContent=await fmInlineCss(await FSX.text(p),FSX.parent(p)); if(s.media)st.media=s.media; s.replaceWith(st); } }
  for(const s of [...doc.querySelectorAll("script[src]")]){ const h=s.getAttribute("src"); if(fmExternal(h))continue; const p=fmResolveRel(dir,h);
    if(p&&FS[p]&&FS[p].type==="file"){ s.removeAttribute("src"); s.textContent=(await FSX.text(p)).replace(/<\/script/gi,"<\\/script"); } }
  for(const s of [...doc.querySelectorAll("style")])s.textContent=await fmInlineCss(s.textContent,dir);
  for(const e of [...doc.querySelectorAll("[src],[poster],link[rel~=icon][href],image[href],use[href]")]){ for(const at of ["src","poster","href"]){ const h=e.getAttribute(at); if(!h||fmExternal(h))continue;
      if(at==="href"&&!/^(link|image|use)$/i.test(e.tagName))continue; const p=fmResolveRel(dir,h); if(p&&FS[p]&&FS[p].type==="file"){ const d=await fmDataUrl(p); if(d)e.setAttribute(at,d); } } }
  for(const e of [...doc.querySelectorAll("[style]")])e.setAttribute("style",await fmInlineCss(e.getAttribute("style"),dir));
  const hook=doc.createElement("script"); hook.textContent=`(function(){document.addEventListener("click",function(e){var a=e.target&&e.target.closest?e.target.closest("a[href]"):null;if(!a||e.defaultPrevented)return;var h=a.getAttribute("href");if(!h||h.charAt(0)==="#"||/^javascript:/i.test(h))return;e.preventDefault();parent.postMessage({godlyNav:h},"*");},false);})();`;
  (doc.head||doc.documentElement).prepend(hook);
  const html="<!DOCTYPE html>\n"+doc.documentElement.outerHTML;
  bodyEl.innerHTML=`<iframe class="br-page" sandbox="allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads" referrerpolicy="no-referrer" title="${escA(name)}"></iframe><pre class="br-src"></pre>`;
  const fr=$("iframe",bodyEl); fr.srcdoc=html; $("pre",bodyEl).textContent=src;
  const t=doc.querySelector("title"); if(t&&t.textContent.trim()&&nav.setTitle)nav.setTitle(t.textContent.trim());
  const onMsg=e=>{ if(!fr.isConnected){ off(); return; } if(e.source!==fr.contentWindow)return; const h=e.data&&e.data.godlyNav; if(typeof h!=="string")return;
    if(/^(https?:)?\/\//i.test(h)){ nav.go(h.startsWith("//")?"https:"+h:h); return; } if(/^mailto:/i.test(h)){ toast("Mail links don't open in GodlyOS"); return; }
    if(fmExternal(h)){ return; } const p=fmResolveRel(dir,h); if(!p||!FS[p]){ toast("Link target not found: "+h); return; }
    if(FS[p].type==="dir"){ const idx=["index.html","index.htm"].map(x=>FSX.join(p,x)).find(x=>FS[x]); if(idx)nav.go("file://"+idx); else spawn("files",{multi:true,path:p}); return; }
    if(isHtmlPath(p))nav.go("file://"+p); else openPath(p); };
  let mt=n.mtime, rt=0;
  const onFs=()=>{ if(!fr.isConnected){ off(); return; } const m=FS[path]&&FS[path].mtime; if(m!==mt&&nav.isCurrent()){ mt=m; clearTimeout(rt); rt=setTimeout(()=>nav.reload(),450); } };
  function off(){ removeEventListener("message",onMsg); document.removeEventListener("lumin-fs",onFs); }
  addEventListener("message",onMsg); document.addEventListener("lumin-fs",onFs); view._fmOff=off; }

APPS.kate.build=buildKate3;
window.openInKate=openInKate; window.openInNova=openInNova;