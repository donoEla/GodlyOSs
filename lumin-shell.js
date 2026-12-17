/* ==================================================================
   GodlyOS — lumin-shell.js
   More terminal: python3 / pip (real CPython through Pyodide, in a
   worker), node, bash scripts and ./scripts, text tools (grep, head,
   tail, wc, sort, uniq, cut, tr, find, tree…) with pipes and
   > >> < redirects, $VARIABLES, ps/kill, man/which, curl, bc and more.
   ================================================================== */
(()=>{
const H=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const tick=()=>new Promise(r=>setTimeout(r,0));
const enc=new TextEncoder(), decFatal=new TextDecoder("utf-8",{fatal:true});
const INTR=Symbol("interrupt");
const ENV={HOME,USER:"god",LOGNAME:"god",SHELL:"/bin/lsh",PATH:"/usr/local/bin:/usr/bin:/bin",TERM:"xterm-256color",LANG:"en_US.UTF-8",EDITOR:"kate",HOSTNAME:"godlyos"};
let LAST=0, JOBS=0, POS=[];
const ach=id=>{ try{ Ach.unlock(id); }catch(e){} };
if(typeof ACH_LIST!=="undefined"){ const add=a=>{ if(!ACH_LIST.some(x=>x.id===a.id))ACH_LIST.push(a); };
  add({id:"python",icon:"🐍",name:"Pythonista",desc:"Run a Python program in the terminal."});
  add({id:"scripter",icon:"📜",name:"Shell Scripter",desc:"Run a shell script with bash or ./script.sh."});
  add({id:"plumber",icon:"🔗",name:"Plumber",desc:"Chain three commands together with pipes."}); }

/* ---------- reading a command line: quotes, $VARS, | > >> < ---------- */
const VAR=/^\$(\?|\d|[A-Za-z_]\w*|\{[A-Za-z_]\w*\})/;
function lex(raw,api){
  const out=[]; let cur=null, q=null, i=0;
  const val=m=>{ const k=m[1].replace(/[{}]/g,""); if(k==="?")return String(LAST); if(/^\d$/.test(k))return k==="0"?"lsh":(POS[+k-1]??""); if(k==="PWD")return api.getCwd(); return ENV[k]??""; };
  const word=s=>{ cur=(cur??"")+s; }, push=()=>{ if(cur!==null){ out.push(cur); cur=null; } };
  while(i<raw.length){ const c=raw[i];
    if(q){ if(c===q){ q=null; i++; continue; }
      if(q==='"'&&c==="\\"&&'"\\$`'.includes(raw[i+1]??"x")){ word(raw[i+1]); i+=2; continue; }
      if(q==='"'&&c==="$"){ const m=raw.slice(i).match(VAR); if(m){ word(val(m)); i+=m[0].length; continue; } }
      word(c); i++; continue; }
    if(c==="'"||c==='"'){ q=c; if(cur===null)cur=""; i++; continue; }
    if(c==="\\"&&i+1<raw.length){ word(raw[i+1]); i+=2; continue; }
    if(/\s/.test(c)){ push(); i++; continue; }
    if(c==="|"){ push(); out.push({op:"|"}); i++; continue; }
    if(c===">"){ push(); if(raw[i+1]===">"){ out.push({op:">>"}); i+=2; } else { out.push({op:">"}); i++; } continue; }
    if(c==="<"){ push(); out.push({op:"<"}); i++; continue; }
    if(c==="$"){ const m=raw.slice(i).match(VAR); if(m){ word(val(m)); i+=m[0].length; continue; } }
    if(c==="#"&&cur===null)break;
    word(c); i++; }
  if(q)return null; push(); return out; }
function parse(toks){ const st=[[]]; let out=null, append=false, inp=null;
  for(let i=0;i<toks.length;i++){ const t=toks[i];
    if(typeof t==="string"){ st[st.length-1].push(t); continue; }
    if(t.op==="|"){ if(!st[st.length-1].length)return {error:"syntax error near unexpected token `|'"}; st.push([]); continue; }
    const f=toks[i+1]; if(typeof f!=="string")return {error:"syntax error near unexpected token `"+(f&&f.op||"newline")+"'"}; i++;
    if(t.op==="<")inp=f; else { out=f; append=t.op===">>"; } }
  if(!st[st.length-1].length)return st.length>1?{error:"syntax error: nothing after `|'"}:{stages:[]};
  return {stages:st,out,append,inp}; }

/* ---------- small text helpers ---------- */
const lines=t=>{ if(t==null||t==="")return []; const L=String(t).split("\n"); if(L[L.length-1]==="")L.pop(); return L; };
const joinL=L=>L.length?L.join("\n")+"\n":"";
const usage=(c,u)=>new Error(`${c}: usage: ${u}`);
async function readText(api,name,cmd){ const p=api.resolve(name), n=FS[p];
  if(!n)throw new Error(`${cmd}: ${name}: No such file or directory`); if(n.type==="dir")throw new Error(`${cmd}: ${name}: Is a directory`);
  if(n.content!=null)return n.content; const b=await FSX.blobOf(p); if(!b)throw new Error(`${cmd}: ${name}: this sample file has no data`); return b.text(); }
async function readBytes(api,name,cmd){ const p=api.resolve(name), n=FS[p];
  if(!n)throw new Error(`${cmd}: ${name}: No such file or directory`); if(n.type==="dir")throw new Error(`${cmd}: ${name}: Is a directory`);
  if(n.content!=null)return enc.encode(n.content); const b=await FSX.blobOf(p); if(!b)throw new Error(`${cmd}: ${name}: this sample file has no data`); return new Uint8Array(await b.arrayBuffer()); }
/* read named files (or stdin when none), each as {name,text}; missing files warn and continue */
async function sources(ctx,files){ const out=[];
  if(!files.length){ out.push({name:"(standard input)",text:ctx.stdin??""}); return out; }
  for(const f of files){ if(f==="-"){ out.push({name:"(standard input)",text:ctx.stdin??""}); continue; }
    try{ out.push({name:f,text:await readText(ctx.api,f,ctx.name)}); }catch(e){ ctx.warn(e.message); } }
  return out; }
function flagsOf(a,withValue=""){ const fl=new Set(), vals={}, rest=[]; let i=0;
  for(;i<a.length;i++){ const x=a[i]; if(x==="--"){ rest.push(...a.slice(i+1)); break; }
    if(/^-\d+$/.test(x)){ vals.n=x.slice(1); continue; }
    if(/^--[a-z]/.test(x)){ const [k,v]=x.slice(2).split("="); fl.add(k); if(v!=null)vals[k]=v; continue; }
    if(/^-[A-Za-z]/.test(x)){ for(let j=1;j<x.length;j++){ const ch=x[j]; if(withValue.includes(ch)){ vals[ch]=x.slice(j+1)||a[++i]; break; } fl.add(ch); } continue; }
    rest.push(x); }
  return {fl,vals,rest}; }
const human=n=>{ if(n<1024)return n+""; const u=["K","M","G","T"]; let i=-1; do{ n/=1024; i++; }while(n>=1024&&i<3); return (n<10?n.toFixed(1):Math.round(n))+u[i]; };
const sizeOf=p=>{ const n=FS[p]; if(!n)return 0; if(n.type==="dir")return n.children.reduce((s,c)=>s+sizeOf(FSX.join(p,c)),0); return n.content!=null?enc.encode(n.content).length:(n.size||0); };
const globRe=(g,i)=>new RegExp("^"+g.replace(/[.+^${}()|\\]/g,"\\$&").replace(/\*/g,".*").replace(/\?/g,".").replace(/\[!/g,"[^")+"$",i?"i":"");
function walkFS(p,fn,depth=0,max=Infinity){ fn(p,FS[p],depth); const n=FS[p]; if(n&&n.type==="dir"&&depth<max)n.children.slice().sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).forEach(c=>walkFS(FSX.join(p,c),fn,depth+1,max)); }
function expandSet(s){ s=s.replace(/\\n/g,"\n").replace(/\\t/g,"\t").replace(/\\\\/g,"\\")
  .replace(/\[:(upper|lower|digit|space|alpha|alnum):\]/g,(_,k)=>({upper:"A-Z",lower:"a-z",digit:"0-9",space:" \t\n",alpha:"a-zA-Z",alnum:"a-zA-Z0-9"})[k]);
  const out=[]; const ch=[...s]; for(let i=0;i<ch.length;i++){ if(ch[i+1]==="-"&&ch[i+2]!=null){ const a=ch[i].codePointAt(0), b=ch[i+2].codePointAt(0); for(let k=a;k<=b;k++)out.push(String.fromCodePoint(k)); i+=2; } else out.push(ch[i]); } return out; }
const listSpec=s=>{ const set=[]; String(s||"").split(",").forEach(r=>{ const m=r.match(/^(\d*)-(\d*)$/); if(m)set.push([+m[1]||1,m[2]?+m[2]:Infinity]); else if(+r)set.push([+r,+r]); }); return i=>set.some(([a,b])=>i>=a&&i<=b); };
async function hashHex(algo,bytes){ return [...new Uint8Array(await crypto.subtle.digest(algo,bytes))].map(b=>b.toString(16).padStart(2,"0")).join(""); }
function b64enc(u8){ let s=""; for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000)); return btoa(s); }

/* ---------- calculator for bc / expr ---------- */
const CALC_VARS={};
function calc(src,intOnly){
  const s=String(src).replace(/\*\*/g,"^"); let i=0;
  const ws=()=>{ while(/\s/.test(s[i]||""))i++; }, eat=c=>{ ws(); if(s[i]===c){ i++; return true; } return false; };
  const F={sqrt:Math.sqrt,s:Math.sin,c:Math.cos,a:Math.atan,l:Math.log,e:Math.exp,sin:Math.sin,cos:Math.cos,tan:Math.tan,asin:Math.asin,acos:Math.acos,atan:Math.atan,ln:Math.log,log:Math.log10,log2:Math.log2,exp:Math.exp,abs:Math.abs,floor:Math.floor,ceil:Math.ceil,round:Math.round};
  function prim(){ ws(); if(eat("(")){ const v=add(); if(!eat(")"))throw new Error("expected )"); return v; }
    const m=s.slice(i).match(/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i); if(m){ i+=m[0].length; return parseFloat(m[0]); }
    const w=s.slice(i).match(/^[A-Za-z_]\w*/); if(w){ i+=w[0].length; const k=w[0];
      if(eat("(")){ const f=F[k]; if(!f)throw new Error(`unknown function ${k}`); const v=add(); if(!eat(")"))throw new Error("expected )"); return f(v); }
      if(k==="pi")return Math.PI; if(k==="e"&&!(k in CALC_VARS))return Math.E; return CALC_VARS[k]??0; }
    throw new Error(s[i]?`syntax error near '${s[i]}'`:"syntax error: unexpected end"); }
  function un(){ if(eat("-"))return -un(); if(eat("+"))return un(); return pow(); }
  function pow(){ const b=prim(); if(eat("^"))return b**un(); return b; }
  function mul(){ let v=un(); for(;;){ if(eat("*"))v*=un(); else if(eat("/")){ const d=un(); if(d===0)throw new Error("divide by zero"); v=intOnly?Math.trunc(v/d):v/d; } else if(eat("%"))v%=un(); else return v; } }
  function add(){ let v=mul(); for(;;){ if(eat("+"))v+=mul(); else if(eat("-"))v-=mul(); else return v; } }
  const asg=s.match(/^\s*([A-Za-z_]\w*)\s*=(?!=)/); if(asg){ i=asg[0].length; const v=add(); ws(); if(i<s.length)throw new Error("syntax error"); CALC_VARS[asg[1]]=v; return null; }
  const v=add(); ws(); if(i<s.length)throw new Error(`syntax error near '${s[i]}'`); return v; }
const fmtNum=v=>Number.isInteger(v)?String(v):String(+v.toPrecision(15));

/* ---------- processes: windows are processes ---------- */
const PIDS=new Map(); let nextPid=1200;
const pidOf=id=>{ if(!PIDS.has(id))PIDS.set(id,nextPid+=7); return PIDS.get(id); };
function procs(){ const L=[[1,"godly-init"],[211,"godly-wm"],[244,"glass-compositor"]];
  windows.forEach((w,id)=>L.push([pidOf(id),(APPS[w.app]&&APPS[w.app].name||w.app).toLowerCase().replace(/\s+/g,"-"),id,w.app]));
  if(PY.busy)L.push([4242,"python3"]); return L; }

/* ---------- manual pages ---------- */
const MAN={
  python3:["python3 [file.py | -c code | -m module] [args…]","Runs real Python 3.13 (CPython compiled for the browser with Pyodide). With no file it opens the interactive >>> prompt. Your home folder is shared with Python: open(), os.listdir() and friends read and write your GodlyOS files. input() asks in the terminal. Ctrl+C stops a program. Packages like numpy and pandas load automatically when imported; add others with pip install. The first run downloads Python (about 12 MB)."],
  pip:["pip install|uninstall|list|freeze <package>…","Installs Python packages with micropip: the scientific packages that come with Pyodide (numpy, pandas, matplotlib, scipy…) and pure-Python packages from PyPI where the page may reach it."],
  node:["node [file.js | -e code] [args…]","Runs JavaScript in a background worker with a node-style console, process.argv and process.exit. With no file it opens a > prompt that prints values. No Node modules (fs, http) — plain JavaScript only; stdin can be piped in and read with require('fs').readFileSync(0)."],
  bash:["bash script.sh [args…]   ./script.sh","Runs a shell script one line at a time, as if typed: one command per line, # comments, VAR=value, $1 $2 for arguments. (No if/for/while.)"],
  grep:["grep [-ivnclrwEFo] pattern [file…]","Prints lines matching a pattern (a regular expression). -i ignore case, -v invert, -n line numbers, -c count, -l file names, -r search folders, -w whole words, -F fixed text, -o only the match."],
  head:["head [-n N] [file…]","First N lines (default 10)."], tail:["tail [-n N] [file…]","Last N lines (default 10)."],
  wc:["wc [-lwc] [file…]","Counts lines, words and bytes."], sort:["sort [-rnuf] [-k N] [-t sep] [file…]","Sorts lines: -r reverse, -n numeric, -u unique, -f ignore case, -k by field."],
  uniq:["uniq [-cdu] [file]","Collapses repeated adjacent lines: -c count, -d only repeated, -u only unique."],
  cut:["cut -d SEP -f LIST | -c LIST [file…]","Picks fields or characters, e.g. cut -d , -f 1,3 data.csv"], tr:["tr [-ds] SET1 [SET2]","Translates or deletes characters, e.g. tr a-z A-Z"],
  find:["find [path] [-name pattern] [-iname pattern] [-type f|d] [-maxdepth N]","Lists files and folders below a path."], tree:["tree [-a] [-L depth] [path]","Draws a folder as a tree."],
  seq:["seq [first [step]] last","Prints a sequence of numbers."], base64:["base64 [-d] [file]","Encodes or decodes base64."], sha256sum:["sha256sum [file…]","SHA-256 checksums."],
  bc:["bc [expression]","Calculator: + - * / % ^, sqrt() sin() cos() ln() log() abs(), pi, variables (x=5). With no expression it opens a calculator prompt; type quit to leave."],
  expr:["expr expression","Integer arithmetic, e.g. expr 7 / 2"], curl:["curl [-o file | -O] [-I] url","Fetches a web address. Inside the claude.ai page, requests to other websites are blocked; on your own hosting they work where the site allows it."],
  wget:["wget url","Downloads a web address into the current folder."], ps:["ps","Lists processes — every open window is one."], kill:["kill PID…   killall NAME","Closes the window with that process id or app name."],
  du:["du [-s] [path…]","Disk usage of files and folders."], df:["df","Browser storage used and available."], free:["free","Memory in use."], stat:["stat file…","File details."], file:["file file…","Guesses what kind of file it is."],
  which:["which command…","Shows where a command lives."], env:["env   export NAME=value   unset NAME","Shows and sets environment variables, used as $NAME."], sleep:["sleep seconds","Waits. Ctrl+C stops it."],
  chmod:["chmod +x file","Marks a script as executable, so ./file runs it."], echo:["echo [-ne] text…","Prints text. -n no newline, -e understands \\n and \\t. Works with > and >> to write files."],
  man:["man command","Shows the manual for a command."] };

/* ---------- a running program: takes over the prompt line ---------- */
async function session(api,opts={}){
  await tick();
  const term=api.term;
  const shellP=[...term.querySelectorAll(":scope > .term-in")].filter(x=>!x.classList.contains("prog-in")&&x.querySelector("input")).pop()||null;
  const line=el("div","term-in prog-in",`<span class="prog-p"></span><input autocomplete="off" spellcheck="false" aria-label="Program input">`);
  if(shellP){ term.insertBefore(line,shellP); shellP.hidden=true; } else term.appendChild(line);
  const inp=$("input",line), lab=$(".prog-p",line), prevClick=term.onclick;
  term.onclick=()=>{ if(!String(getSelection())&&inp.isConnected)inp.focus({preventScroll:true}); };
  inp.focus({preventScroll:true});
  let outEl=null, outCls=null, waiting=null, waitOpts={}, statusEl=null, ended=false; const typed=[], hist=[]; let hi=0;
  const cap=opts.cap?[]:null;
  const place=n=>{ if(line.isConnected)term.insertBefore(n,line); else api.add(n); term.scrollTop=term.scrollHeight; };
  const echo=(p,v)=>{ place(el("div","line prog-echo",`<span class="prog-p">${H(p||"")}</span>${H(v)}`)); outEl=null; };
  const S={ onInterrupt:null,
    write(t,kind){ if(!t)return; if(cap&&kind==="out"){ cap.push(t); return; }
      const cls=kind==="err"?"er":kind==="dim"?"dim":"";
      if(!outEl||outCls!==cls||!outEl.isConnected){ outEl=el("div","line prog-out"+(cls?" "+cls:""),""); outCls=cls; place(outEl); }
      outEl.appendChild(document.createTextNode(t)); term.scrollTop=term.scrollHeight; },
    status(t){ if(t==null){ if(statusEl)statusEl.remove(); statusEl=null; return; } if(!statusEl){ statusEl=el("div","line dim prog-status",""); place(statusEl); } statusEl.textContent=t; term.scrollTop=term.scrollHeight; },
    readLine(prompt,o={}){ if(ended)return Promise.resolve(null); outEl=null; lab.textContent=prompt||""; waitOpts=o;
      const ae=document.activeElement; if(!ae||ae===document.body||api.body.contains(ae))inp.focus({preventScroll:true});
      term.scrollTop=term.scrollHeight;
      if(typed.length){ const v=typed.shift(); lab.textContent=""; return Promise.resolve(v); }
      return new Promise(r=>{ waiting=r; }); },
    captured:()=>cap?cap.join(""):"",
    end(){ if(ended)return; ended=true; if(waiting){ const w=waiting; waiting=null; w(null); }
      line.remove(); if(statusEl)statusEl.remove();
      if(shellP&&shellP.isConnected){ shellP.hidden=false; const i=$("input",shellP); term.onclick=()=>{ if(!String(getSelection()))i&&i.focus(); }; if(i)i.focus({preventScroll:true}); }
      else term.onclick=prevClick;
      term.scrollTop=term.scrollHeight; } };
  inp.addEventListener("keydown",e=>{
    if(e.key==="Enter"){ e.preventDefault(); const v=inp.value; inp.value=""; echo(lab.textContent,v); lab.textContent="";
      if(v.trim()&&hist[hist.length-1]!==v)hist.push(v); hi=hist.length;
      if(waiting){ const w=waiting; waiting=null; w(v); } else typed.push(v); return; }
    if(e.ctrlKey&&!e.shiftKey&&!e.altKey&&(e.key==="c"||e.key==="C")){ if(inp.selectionStart!==inp.selectionEnd)return; e.preventDefault();
      echo(lab.textContent,inp.value+"^C"); inp.value=""; lab.textContent="";
      if(waiting&&waitOpts.repl){ const w=waiting; waiting=null; w(INTR); return; }
      if(S.onInterrupt)S.onInterrupt(); return; }
    if(e.ctrlKey&&(e.key==="d"||e.key==="D")){ e.preventDefault(); if(!inp.value&&waiting){ echo(lab.textContent,""); lab.textContent=""; const w=waiting; waiting=null; w(null); } return; }
    if(e.ctrlKey&&(e.key==="l"||e.key==="L")){ e.preventDefault(); [...term.children].forEach(c=>{ if(c!==line&&c!==shellP)c.remove(); }); outEl=null; return; }
    if(e.key==="Tab"){ e.preventDefault(); if(waitOpts.repl){ const s=inp.selectionStart; inp.value=inp.value.slice(0,s)+"    "+inp.value.slice(inp.selectionEnd); inp.selectionStart=inp.selectionEnd=s+4; } return; }
    if(e.key==="ArrowUp"){ if(hi>0){ hi--; inp.value=hist[hi]||""; } e.preventDefault(); return; }
    if(e.key==="ArrowDown"){ if(hi<hist.length-1){ hi++; inp.value=hist[hi]||""; } else { hi=hist.length; inp.value=""; } e.preventDefault(); } });
  return S; }

/* ---------- the shared home folder, in and out of workers ---------- */
async function homeFiles(){ const files=[], dirs=[], xfer=[]; let total=0;
  for(const p of Object.keys(FS)){ if(!p.startsWith(HOME+"/"))continue; const n=FS[p];
    if(n.type==="dir"){ dirs.push(p); continue; } if(n.sample||n.gen)continue;
    let u=null;
    if(n.content!=null)u=enc.encode(n.content);
    else if(n.blob&&(n.size||0)<=8e6&&total<64e6){ try{ const b=await FSX.blobOf(p); if(b)u=new Uint8Array(await b.arrayBuffer()); }catch(e){} }
    if(!u)continue; total+=u.length; const buf=u.buffer.byteLength===u.length?u.buffer:u.slice().buffer; files.push({p,d:buf}); xfer.push(buf); }
  return {files,dirs,xfer}; }
async function applyChanges(ch){ if(!ch)return 0; let n=0;
  for(const d of ch.dirs||[])if(!FS[d]){ FSX.ensureDir(d); n++; }
  for(const f of ch.files||[]){ const p=f.p, u=new Uint8Array(f.d), ex=FS[p]; if(ex&&ex.type==="dir")continue;
    FSX.ensureDir(FSX.parent(p));
    let text=null; const wantText=ex?ex.content!=null:(u.length<=262144&&!u.includes(0));
    if(wantText&&u.length<=1048576){ try{ text=decFatal.decode(u); }catch(e){} }
    try{ if(text!=null)FSX.writeText(p,text); else await FSX.putFile(FSX.parent(p),FSX.base(p),new Blob([u],{type:FSX.mimeOf(p)||"application/octet-stream"}),Date.now(),true); n++; }catch(e){} }
  for(const p of ch.deleted||[])if(FS[p]&&FS[p].type!=="dir"){ try{ await FSX.remove(p); n++; }catch(e){} }
  if(n)FSX.dirty(); return n; }

/* ---------- Python: one worker, kept warm between runs ---------- */
const PY={w:null,boot:null,res:null,rej:null,busy:false,sess:null,calls:new Map(),seq:0,info:null};
function pyReset(){ try{ if(PY.w)PY.w.terminate(); }catch(e){} PY.w=null; PY.boot=null; if(PY.rej)PY.rej(new Error("stopped")); PY.res=PY.rej=null;
  PY.calls.forEach(c=>c.rej(new Error("stopped"))); PY.calls.clear(); }
function pyStart(){ if(PY.boot)return PY.boot;
  PY.boot=new Promise((res,rej)=>{ PY.res=res; PY.rej=rej; });
  try{ PY.w=new Worker("py-worker.js"); }catch(e){ const b=PY.boot; PY.rej(new Error("this browser won't start a background worker here")); pyReset(); return b; }
  PY.w.onmessage=e=>pyMsg(e.data);
  PY.w.onerror=e=>{ if(e.preventDefault)e.preventDefault(); const m=e.message||"the Python engine stopped"; if(PY.rej)PY.rej(new Error(m)); else if(PY.sess)PY.sess.write(m+"\n","err"); pyReset(); };
  const b=PY.boot; b.catch(()=>{ if(PY.boot===b)pyReset(); }); return b; }
function pyMsg(m){ const s=PY.sess;
  if(m.t==="status"){ if(!s)return; if(PY.res)s.status(m.s); else s.write(m.s+"\n","dim"); return; }
  if(m.t==="ready"){ PY.info=m; if(PY.res)PY.res(m); PY.res=PY.rej=null; return; }
  if(m.t==="fatal"){ if(PY.rej)PY.rej(new Error(m.s)); return; }
  if(m.t==="out"||m.t==="err"){ if(s)s.write(m.s,m.t); return; }
  if(m.t==="input"){ const w=PY.w; (s?s.readLine(m.prompt):Promise.resolve(null)).then(v=>{ if(w&&PY.w===w)w.postMessage({t:"line",v:v===INTR?null:v}); }); return; }
  if(m.t==="done"){ const c=PY.calls.get(m.id); if(c){ PY.calls.delete(m.id); c.res(m); } } }
function pyCall(msg,xfer){ const id=++PY.seq; return new Promise((res,rej)=>{ PY.calls.set(id,{res,rej}); PY.w.postMessage(Object.assign({id},msg),xfer||[]); }); }
const pyFriendly=m=>/importScripts|NetworkError|Failed to fetch|load/i.test(m)
  ?`couldn't load Python from cdn.jsdelivr.net (${m}). Check your connection; if you're online, the page GodlyOS runs in may be blocking it.`:m;

async function pyJob(api,kind,data,io={}){
  if(PY.busy){ api.print(`<span class="er">python3: another Python program is still running — press Ctrl+C in its terminal first</span>`); return 1; }
  PY.busy=true; JOBS++;
  const s=await session(api,{cap:!!io.out}); PY.sess=s; let killed=false, code=1;
  s.onInterrupt=()=>{ killed=true; s.status(null); s.write(kind==="repl"?"KeyboardInterrupt\n":"Traceback (most recent call last):\nKeyboardInterrupt\n","err"); pyReset(); };
  try{
    if(!PY.w)s.status("Starting Python…");
    await pyStart(); s.status(null);
    const H0=await homeFiles(); await pyCall({t:"sync",home:HOME,files:H0.files,dirs:H0.dirs},H0.xfer);
    const cwd=api.getCwd();
    if(kind==="run"){ ach("python");
      const r=await pyCall({t:"run",code:data.code,filename:data.filename,argv:data.argv,cwd,stdin:io.stdin!=null?lines(io.stdin):null});
      await applyChanges(r.changes); code=r.status|0; }
    else if(kind==="repl"){ ach("python");
      const r=await pyCall({t:"repl-start",cwd}); s.write(r.banner+"\n","out"); let more=false;
      for(;;){ const line=await s.readLine(more?"... ":">>> ",{repl:true});
        if(line===null){ break; } if(line===INTR){ s.write("KeyboardInterrupt\n","err"); more=false; await pyCall({t:"repl-start",cwd:api.getCwd()}).catch(()=>{}); continue; }
        const r2=await pyCall({t:"repl",line}); await applyChanges(r2.changes);
        if(r2.r==="exit")break; more=r2.r==="more"; }
      code=0; }
    else if(kind==="pip"){ const r=await pyCall({t:"pip",op:data.op,pkgs:data.pkgs}); code=r.status|0; }
  }catch(e){ if(!killed)s.write(`python3: ${pyFriendly(String(e.message||e))}\n`,"err"); code=killed?130:1; }
  finally{ PY.busy=false; PY.sess=null; JOBS--; if(io.out)await writeOut(api,io.out,s.captured()); s.end(); }
  return code; }

/* ---------- JavaScript (node): a fresh worker per run ---------- */
let JSB=0;
async function jsJob(api,{code,argv,repl},io={}){
  JSB++; JOBS++; const s=await session(api,{cap:!!io.out}); let w, waiter=null, killed=false, rc=0;
  const call=msg=>new Promise(r=>{ waiter=r; w.postMessage(Object.assign({cwd:api.getCwd(),argv,stdin:io.stdin??""},msg)); });
  try{
    w=new Worker("js-worker.js");
    w.onmessage=e=>{ const m=e.data; if(m.t==="out")s.write(m.s,m.dim?"dim":"out"); else if(m.t==="err")s.write(m.s,"err"); else if(m.t==="done"){ const f=waiter; waiter=null; if(f)f(m); } };
    w.onerror=e=>{ if(e.preventDefault)e.preventDefault(); s.write((e.message||"node: the JavaScript worker stopped")+"\n","err"); const f=waiter; waiter=null; if(f)f({code:1}); };
    s.onInterrupt=()=>{ killed=true; w.terminate(); const f=waiter; waiter=null; if(f)f({code:130}); };
    if(!repl){ const r=await call({t:"run",code}); rc=r.code|0; }
    else { s.write("Welcome to GodlyOS JavaScript (node-style).\nType \".exit\" or press Ctrl+D to leave.\n","dim"); let buf="";
      while(!killed){ const line=await s.readLine(buf?"... ":"> ",{repl:true}); if(line===null)break; if(line===INTR){ buf=""; continue; }
        if(!buf&&line.trim()===".exit")break; if(!buf&&!line.trim())continue;
        const src=buf?buf+"\n"+line:line; const r=await call({t:"eval",line:src}); if(r.more){ buf=src; continue; } buf=""; if(r.exit)break; } }
  }catch(e){ s.write("node: "+(e.message||e)+"\n","err"); rc=1; }
  finally{ try{ w&&w.terminate(); }catch(e){} JSB--; JOBS--; if(io.out)await writeOut(api,io.out,s.captured()); s.end(); }
  return killed?130:rc; }

/* ---------- shell scripts: each line is typed into the terminal ---------- */
const shellInput=api=>{ const p=[...api.term.querySelectorAll(":scope > .term-in")].filter(x=>!x.classList.contains("prog-in")&&!x.hidden&&x.querySelector("input")).pop(); return p?$("input",p):null; };
/* waits until jobs started by the script's own lines have finished (the script itself, and anything around it, is `base`) */
async function waitIdle(api,base){ for(let i=0;i<40000;i++){ if(!api.term.isConnected)return null; const inp=JOBS<=base?shellInput(api):null; if(inp)return inp; await new Promise(r=>setTimeout(r,25)); } return null; }
async function runScript(api,text,args){ ach("scripter"); const save=POS; POS=args.slice(); const base=JOBS;
  try{ for(const raw of String(text).split(/\r?\n/)){ const t=raw.trim(); if(!t||t.startsWith("#"))continue;
      await tick(); const inp=await waitIdle(api,base); if(!inp)break;
      const host=inp.parentElement; inp.value=t; inp.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true})); host.remove(); await tick(); }
  }finally{ POS=save; } return LAST; }

/* ---------- writing redirected output ---------- */
async function writeOut(api,out,text){ try{ const p=api.resolve(out.path||out); FSX.writeText(p,String(text).replace(/[\u0001\u0002]/g,""),!!out.append); }
  catch(e){ api.print(`<span class="er">lsh: ${H(out.path||out)}: ${H(e.message)}</span>`); } }

/* ---------- programs (python3, node, bash, ./file) ---------- */
const isExecPath=c=>/^(\.{1,2}\/|\/|~\/)/.test(c);
const PROGS=new Set(["python3","python","py","python3.13","pip","pip3","node","nodejs","js","bash","sh","zsh","source","."]);
async function runProgram(api,c,a,io){
  const er=m=>{ api.print(`<span class="er">${H(m)}</span>`); return 1; };
  if(c==="python3"||c==="python"||c==="py"||c==="python3.13"){
    let i=0, code=null, filename="<stdin>", argv=[""];
    for(;i<a.length&&a[i].startsWith("-")&&a[i]!=="-";i++){ const f=a[i];
      if(f==="-c"){ if(a[i+1]==null)return er("Argument expected for the -c option"); code=a[i+1]; filename="<string>"; argv=["-c",...a.slice(i+2)]; break; }
      if(f==="-m"){ const mod=a[i+1]; if(!mod)return er("Argument expected for the -m option"); if(mod==="pip")return runProgram(api,"pip",a.slice(i+2),io);
        code=`import runpy\nrunpy.run_module(${JSON.stringify(mod)}, run_name="__main__", alter_sys=True)`; filename=`<${mod}>`; argv=[mod,...a.slice(i+2)]; break; }
      if(f==="-V"||f==="--version"){ api.print(`Python ${PY.info?PY.info.version:"3.13"}${PY.info?"":" (Pyodide)"}`); return 0; }
      if(f==="-h"||f==="--help"){ api.print(H(`usage: python3 [-c cmd | -m mod | file | -] [arg] ...\n${MAN.python3[1]}`)); return 0; } }
    if(code==null&&i<a.length&&a[i]!=="-"){ const p=api.resolve(a[i]);
      if(!FS[p])return er(`python3: can't open file '${p}': [Errno 2] No such file or directory`); if(FS[p].type==="dir")return er(`python3: can't find '__main__' module in '${a[i]}'`);
      try{ code=await readText(api,a[i],"python3"); }catch(e){ return er(e.message); } filename=p; argv=[a[i],...a.slice(i+1)]; }
    if(code==null&&io.stdin!=null){ code=io.stdin; io={...io,stdin:null}; }
    if(code==null)return pyJob(api,"repl",null,io);
    return pyJob(api,"run",{code,filename,argv},io); }
  if(c==="pip"||c==="pip3"){ const op=a[0]; if(op==="--version"||op==="-V"){ api.print("pip (micropip) for Python 3.13 — GodlyOS"); return 0; }
    if(op==="install"||op==="uninstall"){ const pkgs=a.slice(1).filter(x=>!x.startsWith("-")); if(!pkgs.length)return er(`ERROR: You must give at least one requirement to ${op}`); return pyJob(api,"pip",{op,pkgs},io); }
    if(op==="list"||op==="freeze")return pyJob(api,"pip",{op:"list",pkgs:[]},io);
    return er("usage: pip install|uninstall|list <package>…"); }
  if(c==="node"||c==="nodejs"||c==="js"){ let i=0, code=null, argv=[];
    for(;i<a.length&&a[i].startsWith("-");i++){ const f=a[i];
      if(f==="-e"||f==="-p"||f==="--eval"||f==="--print"){ code=f==="-p"||f==="--print"?`console.log(${a[i+1]??""})`:(a[i+1]??""); argv=a.slice(i+2); break; }
      if(f==="-v"||f==="--version"){ api.print("v22.0.0 (GodlyOS JavaScript)"); return 0; } }
    if(code==null&&i<a.length){ try{ code=await readText(api,a[i],"node"); }catch(e){ return er(e.message.replace(/^node: /,"node: cannot open ")); } argv=a.slice(i); }
    if(code==null&&io.stdin!=null)code=io.stdin;
    return jsJob(api,{code,argv,repl:code==null},io); }
  if(c==="bash"||c==="sh"||c==="zsh"||c==="source"||c==="."){
    if(a[0]==="-c"){ return runScript(api,a[1]||"",a.slice(2)); }
    if(!a.length){ if(io.stdin!=null)return runScript(api,io.stdin,[]); api.print(`<span class="dim">you're already in lsh, GodlyOS's shell. To run a script: bash script.sh</span>`); return 0; }
    let text; try{ text=await readText(api,a[0],c); }catch(e){ return er(e.message); } return runScript(api,text,a.slice(1)); }
  if(isExecPath(c)){ const p=api.resolve(c), n=FS[p];
    if(!n)return er(`lsh: ${c}: No such file or directory`); if(n.type==="dir")return er(`lsh: ${c}: Is a directory`);
    let text=""; try{ text=n.content!=null?n.content:await readText(api,c,"lsh"); }catch(e){ return er(e.message); }
    const first=text.split("\n",1)[0], ext=FSX.extOf(p);
    if(ext==="py"||/^#!.*python/.test(first))return runProgram(api,"python3",[c,...a],io);
    if(ext==="js"||ext==="mjs"||/^#!.*node/.test(first))return runProgram(api,"node",[c,...a],io);
    if(ext==="sh"||ext==="bash"||/^#!.*\b(ba|z)?sh\b/.test(first))return runScript(api,text,a);
    if(ext==="html"||ext==="htm"){ if(typeof openInNova==="function"){ openInNova(p); return 0; } }
    return er(`lsh: ${c}: cannot execute — GodlyOS runs .py, .js and .sh files`); }
  return er(`${c}: command not found`); }

/* ---------- text commands: each returns its output as text ---------- */
const CMD={
  echo:async(a)=>{ let nl=true, esc=false, i=0; for(;i<a.length&&/^-[neE]+$/.test(a[i]);i++){ if(a[i].includes("n"))nl=false; if(a[i].includes("e"))esc=true; }
    let s=a.slice(i).join(" "); if(esc)s=s.replace(/\\n/g,"\n").replace(/\\t/g,"\t").replace(/\\e\[[\d;]*m/g,"").replace(/\\\\/g,"\\"); return s+(nl?"\n":""); },
  cat:async(a,ctx)=>{ const {fl,rest}=flagsOf(a); const src=await sources(ctx,rest); let t=src.map(s=>s.text).join("");
    if(fl.has("n")){ t=joinL(lines(t).map((l,i)=>`${String(i+1).padStart(6)}\t${l}`)); } return t; },
  grep:async(a,ctx)=>{ const {fl,vals,rest}=flagsOf(a,"ef"); let pat=vals.e??rest.shift(); if(pat==null)throw usage("grep","grep [-ivnclrwEFo] pattern [file…]");
    const fixed=fl.has("F")||ctx.name==="fgrep", ext=fl.has("E")||ctx.name==="egrep";
    let src=fixed?pat.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"):ext?pat:pat.replace(/\\([|(){}?+])/g,"$1");
    if(fl.has("w"))src=`\\b(?:${src})\\b`; if(fl.has("x"))src=`^(?:${src})$`;
    let re; try{ re=new RegExp(src,"g"+(fl.has("i")?"i":"")); }catch(e){ throw new Error(`grep: invalid pattern: ${pat}`); }
    let srcs=[]; const rec=fl.has("r")||fl.has("R");
    if(rec){ const roots=rest.length?rest:["."]; for(const r of roots){ const p=ctx.api.resolve(r); if(!FS[p]){ ctx.warn(`grep: ${r}: No such file or directory`); continue; }
        walkFS(p,(q,n)=>{ if(n&&n.type==="file"&&n.content!=null)srcs.push({name:(r==="."?".":r.replace(/\/$/,""))+q.slice(p.length)||r,text:n.content}); }); } }
    else srcs=await sources(ctx,rest);
    const many=srcs.length>1||rec, out=[]; let total=0;
    for(const s of srcs){ let c=0; const L=lines(s.text);
      L.forEach((l,i)=>{ re.lastIndex=0; const hit=re.test(l); if(hit===fl.has("v"))return; c++; total++;
        if(fl.has("c")||fl.has("l")||fl.has("q"))return;
        const pre=(many&&!fl.has("h")?s.name+":":"")+(fl.has("n")?(i+1)+":":"");
        if(fl.has("o")&&!fl.has("v")){ re.lastIndex=0; let m; while((m=re.exec(l))){ if(!m[0]){ re.lastIndex++; continue; } out.push(pre+(ctx.tty?`\u0001${m[0]}\u0002`:m[0])); } return; }
        out.push(pre+(ctx.tty&&!fl.has("v")?l.replace(re,m=>m?`\u0001${m}\u0002`:m):l)); });
      if(fl.has("c"))out.push((many?s.name+":":"")+c); else if(fl.has("l")&&c)out.push(s.name); }
    if(!total)ctx.code=1; return fl.has("q")?"":joinL(out); },
  head:async(a,ctx)=>{ const {vals,rest}=flagsOf(a,"nc"); const n=parseInt(vals.n??vals.lines??10,10); const src=await sources(ctx,rest);
    return src.map((s,i)=>(src.length>1?`${i?"\n":""}==> ${s.name} <==\n`:"")+(vals.c!=null?s.text.slice(0,+vals.c):joinL(lines(s.text).slice(0,Math.max(0,n))))).join(""); },
  tail:async(a,ctx)=>{ const {vals,rest}=flagsOf(a,"nc"); const raw=String(vals.n??vals.lines??10); const src=await sources(ctx,rest);
    return src.map((s,i)=>{ const L=lines(s.text); const body=vals.c!=null?s.text.slice(-(+vals.c)):raw.startsWith("+")?joinL(L.slice(Math.max(0,parseInt(raw,10)-1))):joinL(parseInt(raw,10)>0?L.slice(-parseInt(raw,10)):[]);
      return (src.length>1?`${i?"\n":""}==> ${s.name} <==\n`:"")+body; }).join(""); },
  wc:async(a,ctx)=>{ const {fl,rest}=flagsOf(a); const src=await sources(ctx,rest); const all=!fl.has("l")&&!fl.has("w")&&!fl.has("c")&&!fl.has("m");
    const pick=(l,w,c)=>[all||fl.has("l")?l:null,all||fl.has("w")?w:null,all||fl.has("c")||fl.has("m")?c:null].filter(x=>x!=null);
    const one=!all&&[...fl].filter(f=>"lwcm".includes(f)).length===1&&!rest.length;
    const row=(v,name)=>v.map(x=>one?String(x):String(x).padStart(7)).join(" ")+(name?" "+name:"");
    let T=[0,0,0]; const out=src.map(s=>{ const l=(s.text.match(/\n/g)||[]).length, w=s.text.split(/\s+/).filter(Boolean).length, c=enc.encode(s.text).length; T=[T[0]+l,T[1]+w,T[2]+c]; return row(pick(l,w,c),rest.length?s.name:""); });
    if(src.length>1)out.push(row(pick(...T),"total")); return joinL(out); },
  sort:async(a,ctx)=>{ const {fl,vals,rest}=flagsOf(a,"kt"); const L=lines((await sources(ctx,rest)).map(s=>s.text).join(""));
    const k=vals.k?parseInt(vals.k,10):0, t=vals.t; const key=l=>k?(t!=null?l.split(t):l.trim().split(/\s+/))[k-1]??"":l;
    const cmp=fl.has("n")?(x,y)=>(parseFloat(key(x))||0)-(parseFloat(key(y))||0):(x,y)=>{ const p=key(x), q=key(y); return fl.has("f")?p.toLowerCase().localeCompare(q.toLowerCase()):p<q?-1:p>q?1:0; };
    let out=L.slice().sort(cmp); if(fl.has("r"))out.reverse(); if(fl.has("u"))out=out.filter((x,i)=>i===0||cmp(x,out[i-1])!==0); return joinL(out); },
  uniq:async(a,ctx)=>{ const {fl,rest}=flagsOf(a); const L=lines((await sources(ctx,rest.slice(0,1))).map(s=>s.text).join("")); const g=[];
    for(const l of L){ const last=g[g.length-1]; if(last&&(fl.has("i")?last[0].toLowerCase()===l.toLowerCase():last[0]===l))last[1]++; else g.push([l,1]); }
    return joinL(g.filter(([,n])=>fl.has("d")?n>1:fl.has("u")?n===1:true).map(([l,n])=>fl.has("c")?`${String(n).padStart(7)} ${l}`:l)); },
  cut:async(a,ctx)=>{ const {vals,rest}=flagsOf(a,"dfc"); const L=lines((await sources(ctx,rest)).map(s=>s.text).join(""));
    if(vals.c){ const ok=listSpec(vals.c); return joinL(L.map(l=>[...l].filter((ch,i)=>ok(i+1)).join(""))); }
    if(!vals.f)throw usage("cut","cut -d SEP -f LIST | -c LIST [file…]"); const d=vals.d??"\t", ok=listSpec(vals.f);
    return joinL(L.map(l=>l.includes(d)?l.split(d).filter((x,i)=>ok(i+1)).join(d):l)); },
  tr:async(a,ctx)=>{ const {fl,rest}=flagsOf(a); if(!rest.length)throw usage("tr","tr [-ds] SET1 [SET2]"); const s1=expandSet(rest[0]), s2=rest[1]!=null?expandSet(rest[1]):[]; let t=ctx.stdin??"";
    if(fl.has("d")){ const del=new Set(s1); t=[...t].filter(c=>!del.has(c)).join(""); }
    else if(s2.length){ const m=new Map(); s1.forEach((c,i)=>m.set(c,s2[Math.min(i,s2.length-1)])); t=[...t].map(c=>m.has(c)?m.get(c):c).join(""); }
    if(fl.has("s")){ const sq=new Set(s2.length?s2:s1); t=[...t].filter((c,i,A)=>!(i&&c===A[i-1]&&sq.has(c))).join(""); } return t; },
  nl:async(a,ctx)=>{ let n=0; return joinL(lines((await sources(ctx,a)).map(s=>s.text).join("")).map(l=>l.trim()?`${String(++n).padStart(6)}\t${l}`:"")); },
  tac:async(a,ctx)=>joinL(lines((await sources(ctx,a)).map(s=>s.text).join("")).reverse()),
  rev:async(a,ctx)=>joinL(lines((await sources(ctx,a)).map(s=>s.text).join("")).map(l=>[...l].reverse().join(""))),
  seq:async(a)=>{ const {vals,rest}=flagsOf(a.map(x=>/^-\d/.test(x)?"\u0000"+x:x),"s"); const nums=rest.map(x=>parseFloat(x.replace("\u0000","")));
    if(!nums.length||nums.some(isNaN))throw usage("seq","seq [first [step]] last"); let [f,s,l]=nums.length===1?[1,1,nums[0]]:nums.length===2?[nums[0],1,nums[1]]:nums;
    if(!s)throw new Error("seq: step can't be zero"); const out=[]; for(let x=f;s>0?x<=l+1e-9:x>=l-1e-9;x+=s){ out.push(fmtNum(+x.toFixed(10))); if(out.length>=100000)break; } return out.length?out.join(vals.s??"\n")+"\n":""; },
  ls:async(a,ctx)=>{ const {fl,rest}=flagsOf(a); const p=ctx.api.resolve(rest[0]), n=FS[p]; if(!n)throw new Error(`ls: cannot access '${rest[0]}': No such file or directory`);
    if(n.type!=="dir")return FSX.base(p)+"\n"; let names=n.children.slice().sort((x,y)=>x.localeCompare(y,undefined,{numeric:true,sensitivity:"base"})); if(!fl.has("a"))names=names.filter(c=>!c.startsWith("."));
    if(fl.has("l"))return joinL(names.map(c=>{ const q=FSX.join(p,c), f=FS[q], d=f&&f.type==="dir"; return `${d?"drwxr-xr-x":f&&f.exec?"-rwxr-xr-x":"-rw-r--r--"} god god ${String(d?4096:sizeOf(q)).padStart(8)} ${c}`; })); return joinL(names); },
  find:async(a,ctx)=>{ let i=0; const roots=[]; while(i<a.length&&!a[i].startsWith("-"))roots.push(a[i++]); if(!roots.length)roots.push(".");
    let name=null, type=null, max=Infinity; for(;i<a.length;i++){ const f=a[i], v=a[i+1];
      if(f==="-name"||f==="-iname"){ name=globRe(v||"*",f==="-iname"); i++; } else if(f==="-type"){ type=v; i++; } else if(f==="-maxdepth"){ max=parseInt(v,10); i++; } else throw new Error(`find: unknown predicate '${f}'`); }
    const out=[]; for(const r of roots){ const p=ctx.api.resolve(r); if(!FS[p]){ ctx.warn(`find: '${r}': No such file or directory`); continue; }
      walkFS(p,(q,n)=>{ if(type==="f"&&n.type!=="file"||type==="d"&&n.type!=="dir")return; if(name&&!name.test(FSX.base(q)||q))return; out.push(r.replace(/\/$/,"")+q.slice(p.length)||r); },0,max); }
    return joinL(out); },
  tree:async(a,ctx)=>{ const {fl,vals,rest}=flagsOf(a,"L"); const r=rest[0]||".", p=ctx.api.resolve(r); if(!FS[p])throw new Error(`tree: ${r}: No such file or directory`);
    const max=vals.L?parseInt(vals.L,10):Infinity; let nd=0, nf=0; const out=[r];
    const rec=(q,pre,d)=>{ const n=FS[q]; if(!n||n.type!=="dir"||d>=max)return; const kids=n.children.filter(c=>fl.has("a")||!c.startsWith(".")).sort((x,y)=>x.localeCompare(y,undefined,{numeric:true}));
      kids.forEach((c,i)=>{ const last=i===kids.length-1, cq=FSX.join(q,c), isd=FS[cq]&&FS[cq].type==="dir"; isd?nd++:nf++; out.push(pre+(last?"└── ":"├── ")+c); if(isd)rec(cq,pre+(last?"    ":"│   "),d+1); }); };
    rec(p,"",0); out.push("",`${nd} director${nd===1?"y":"ies"}, ${nf} file${nf===1?"":"s"}`); return joinL(out); },
  base64:async(a,ctx)=>{ const {fl,rest}=flagsOf(a); const dec=fl.has("d")||fl.has("decode");
    const u=rest.length?await readBytes(ctx.api,rest[0],"base64"):enc.encode(ctx.stdin??"");
    if(dec){ try{ const bin=atob(new TextDecoder().decode(u).replace(/\s+/g,"")); return new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0))); }catch(e){ throw new Error("base64: invalid input"); } }
    return (b64enc(u).match(/.{1,76}/g)||[""]).join("\n")+"\n"; },
  sha256sum:async(a,ctx)=>{ const algo={sha1sum:"SHA-1",sha256sum:"SHA-256",sha384sum:"SHA-384",sha512sum:"SHA-512"}[ctx.name]||"SHA-256"; const out=[];
    if(!a.length)out.push(`${await hashHex(algo,enc.encode(ctx.stdin??""))}  -`);
    for(const f of a){ try{ out.push(`${await hashHex(algo,await readBytes(ctx.api,f,ctx.name))}  ${f}`); }catch(e){ ctx.warn(e.message); } } return joinL(out); },
  date:async(a)=>{ const f=a.find(x=>x.startsWith("+")); const d=new Date(); if(!f)return d.toString()+"\n";
    const p=n=>String(n).padStart(2,"0"); return f.slice(1).replace(/%([YmdHMSjAaBbpsFTDy%])/g,(_,k)=>({Y:d.getFullYear(),m:p(d.getMonth()+1),d:p(d.getDate()),H:p(d.getHours()),M:p(d.getMinutes()),S:p(d.getSeconds()),
      A:d.toLocaleDateString(undefined,{weekday:"long"}),a:d.toLocaleDateString(undefined,{weekday:"short"}),B:d.toLocaleDateString(undefined,{month:"long"}),b:d.toLocaleDateString(undefined,{month:"short"}),
      p:d.getHours()<12?"AM":"PM",s:Math.floor(d/1000),F:`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`,T:`${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`,D:`${p(d.getMonth()+1)}/${p(d.getDate())}/${String(d.getFullYear()).slice(2)}`,y:String(d.getFullYear()).slice(2),j:String(Math.ceil((d-new Date(d.getFullYear(),0,1)+1)/864e5)).padStart(3,"0"),"%":"%"})[k])+"\n"; },
  fortune:async()=>fortune()+"\n", whoami:async()=>"god\n", pwd:async(a,ctx)=>ctx.api.getCwd()+"\n", hostname:async()=>"godlyos\n", arch:async()=>"x86_64\n", nproc:async()=>(navigator.hardwareConcurrency||4)+"\n",
  uname:async(a)=>(a.includes("-a")?"Linux godlyos 6.9.0-web #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux":a.includes("-r")?"6.9.0-web":"Linux")+"\n",
  id:async()=>"uid=1000(god) gid=1000(god) groups=1000(god),27(sudo),100(users)\n", groups:async()=>"god sudo users\n",
  history:async(a,ctx)=>joinL(ctx.api.history.map((h,i)=>`${String(i+1).padStart(5)}  ${h}`)),
  env:async()=>joinL(Object.entries(ENV).map(([k,v])=>`${k}=${v}`)),
  printenv:async(a)=>a.length?joinL(a.map(k=>ENV[k]).filter(v=>v!=null)):joinL(Object.entries(ENV).map(([k,v])=>`${k}=${v}`)),
  export:async(a)=>{ if(!a.length)return joinL(Object.entries(ENV).map(([k,v])=>`declare -x ${k}="${v}"`)); for(const x of a){ const m=x.match(/^([A-Za-z_]\w*)(?:=(.*))?$/s); if(!m)throw new Error(`export: '${x}': not a valid identifier`); if(m[2]!=null)ENV[m[1]]=m[2]; } return ""; },
  unset:async(a)=>{ a.forEach(k=>delete ENV[k]); return ""; },
  true:async()=>"", false:async(a,ctx)=>{ ctx.code=1; return ""; },
  which:async(a,ctx)=>{ const out=[]; for(const c of a){ const w=whereIs(c); if(w)out.push(ctx.name==="type"?(w.startsWith("/")?`${c} is ${w}`:`${c} is a shell builtin`):w.startsWith("/")?w:`${c}: shell built-in command`); else { ctx.warn(`${ctx.name}: no ${c} in (${ENV.PATH})`); ctx.code=1; } } return joinL(out); },
  man:async(a,ctx)=>{ const c=a[0]; if(!c)throw new Error("What manual page do you want?\nFor example, try 'man python3'."); const k={python:"python3",py:"python3",pip3:"pip",nodejs:"node",js:"node",sh:"bash",egrep:"grep",fgrep:"grep",killall:"kill",pkill:"kill",export:"env",unset:"env",printenv:"env",sha1sum:"sha256sum",sha512sum:"sha256sum"}[c]||c;
    const m=MAN[k]; if(!m){ if(whereIs(c))return `${c}: no manual page yet — try 'help' for a summary.\n`; throw new Error(`No manual entry for ${c}`); }
    return `${k.toUpperCase()}(1)                 GodlyOS Manual                 ${k.toUpperCase()}(1)\n\nNAME\n       ${k}\n\nSYNOPSIS\n       ${m[0]}\n\nDESCRIPTION\n${m[1].replace(/(.{1,64})(\s|$)/g,"       $1\n")}`; },
  ps:async(a)=>{ const L=procs(); return joinL(["    PID TTY          TIME CMD",...L.map(([pid,name])=>`${String(pid).padStart(7)} pts/0    00:00:0${pid%7} ${name}`)]); },
  kill:async(a,ctx)=>{ const L=procs(); const ids=a.filter(x=>!x.startsWith("-")); if(!ids.length)throw usage(ctx.name,ctx.name==="kill"?"kill PID…":`${ctx.name} NAME`); const out=[];
    for(const x of ids){ const hits=ctx.name==="kill"?L.filter(p=>String(p[0])===x):L.filter(p=>p[1]===x.toLowerCase()||p[3]===x||(ctx.name==="pkill"&&p[1].includes(x.toLowerCase())));
      if(!hits.length){ ctx.warn(ctx.name==="kill"?`kill: (${x}) - No such process`:`${ctx.name}: ${x}: no process found`); ctx.code=1; continue; }
      for(const h of hits){ if(h[2]){ closeWin(h[2]); } else if(h[1]==="python3"){ pyReset(); } else ctx.warn(`${ctx.name}: (${h[0]}) - Operation not permitted`); } }
    return joinL(out); },
  free:async(a)=>{ const tot=(navigator.deviceMemory||8)*1073741824, used=performance.memory?performance.memory.usedJSHeapSize:tot*.18, cache=tot*.12;
    const f=n=>a.includes("-h")||a.includes("--human")?human(n)+"i":String(Math.round(n/1024));
    return [`${"".padEnd(14)}${"total".padStart(12)}${"used".padStart(12)}${"free".padStart(12)}${"shared".padStart(12)}${"buff/cache".padStart(12)}${"available".padStart(12)}`,
      `${"Mem:".padEnd(14)}${f(tot).padStart(12)}${f(used).padStart(12)}${f(tot-used-cache).padStart(12)}${f(0).padStart(12)}${f(cache).padStart(12)}${f(tot-used).padStart(12)}`,
      `${"Swap:".padEnd(14)}${f(0).padStart(12)}${f(0).padStart(12)}${f(0).padStart(12)}`].join("\n")+"\n"; },
  df:async()=>{ let q=0,u=0; try{ const e=await navigator.storage.estimate(); q=e.quota||0; u=e.usage||0; }catch(e){}
    return `Filesystem      Size  Used Avail Use% Mounted on\ngodlyfs         ${human(q).padStart(4)}  ${human(u).padStart(4)}  ${human(q-u).padStart(4)}  ${(q?Math.ceil(u/q*100):0)+"%"}  /\n`; },
  du:async(a,ctx)=>{ const {fl,rest}=flagsOf(a); const roots=rest.length?rest:["."]; const out=[];
    for(const r of roots){ const p=ctx.api.resolve(r); if(!FS[p]){ ctx.warn(`du: cannot access '${r}': No such file or directory`); continue; }
      if(!fl.has("s")&&FS[p].type==="dir")walkFS(p,(q,n)=>{ if(n.type==="dir"&&q!==p)out.push(`${human(sizeOf(q))}\t${r.replace(/\/$/,"")}${q.slice(p.length)}`); });
      out.push(`${human(sizeOf(p))}\t${r}`); } return joinL(out); },
  stat:async(a,ctx)=>{ if(!a.length)throw usage("stat","stat file…"); const out=[];
    for(const f of a){ const p=ctx.api.resolve(f), n=FS[p]; if(!n){ ctx.warn(`stat: cannot statx '${f}': No such file or directory`); continue; } const d=new Date(n.mtime||Date.now());
      out.push(`  File: ${f}`,`  Size: ${String(n.type==="dir"?4096:sizeOf(p)).padEnd(12)}Blocks: ${Math.ceil(sizeOf(p)/512)}   IO Block: 4096   ${n.type==="dir"?"directory":"regular file"}`,
        `Access: (${n.type==="dir"?"0755/drwxr-xr-x":n.exec?"0755/-rwxr-xr-x":"0644/-rw-r--r--"})  Uid: ( 1000/     god)   Gid: ( 1000/     god)`,`Modify: ${d.toLocaleString()}`,`  Type: ${n.mime||(n.type==="dir"?"inode/directory":"unknown")}`); }
    return joinL(out); },
  file:async(a,ctx)=>{ const out=[]; for(const f of a){ const p=ctx.api.resolve(f), n=FS[p]; if(!n){ out.push(`${f}: cannot open (No such file or directory)`); continue; }
      if(n.type==="dir"){ out.push(`${f}: directory`); continue; } const e=FSX.extOf(p), m=n.mime||"";
      const first=n.content!=null?n.content.split("\n",1)[0]:"";
      const kind=/^#!.*python/.test(first)||e==="py"?"Python script, UTF-8 text":/^#!.*sh/.test(first)||e==="sh"?"Bourne-Again shell script, UTF-8 text":e==="js"?"JavaScript source, UTF-8 text":e==="html"||e==="htm"?"HTML document, UTF-8 text":e==="json"?"JSON data":e==="md"?"Markdown text":
        m.startsWith("image/")?`${m.split("/")[1].toUpperCase()} image data`:m.startsWith("audio/")?"audio data":m.startsWith("video/")?"video data":m==="application/pdf"?"PDF document":/zip|tar|gzip|x-7z|rar/.test(m)||["zip","tar","gz","tgz","7z"].includes(e)?"archive data":
        n.content!=null?(n.content?(/^[\x00-\x7f]*$/.test(n.content)?"ASCII text":"UTF-8 Unicode text"):"empty"):"data";
      out.push(`${f}: ${kind}`); } return joinL(out); },
  chmod:async(a,ctx)=>{ const mode=a[0], fs=a.slice(1); if(!mode||!fs.length)throw usage("chmod","chmod +x file…");
    for(const f of fs){ const p=ctx.api.resolve(f), n=FS[p]; if(!n){ ctx.warn(`chmod: cannot access '${f}': No such file or directory`); continue; } if(/\+x|7\d\d|5\d\d/.test(mode))n.exec=true; else if(/-x|6\d\d|4\d\d/.test(mode))delete n.exec; } FSX.dirty(false); return ""; },
  bc:async(a,ctx)=>{ const src=a.length?a.join(" "):ctx.stdin; if(src==null||!String(src).trim()){ ctx.repl="bc"; return ""; }
    const out=[]; for(const l of lines(src)){ for(const part of l.split(";")){ if(!part.trim()||part.trim()==="quit")continue; try{ const v=calc(part); if(v!=null)out.push(fmtNum(v)); }catch(e){ ctx.warn("bc: "+e.message); } } } return joinL(out); },
  expr:async(a)=>{ const v=calc(a.join(" "),true); return fmtNum(v)+"\n"; },
  sleep:async(a,ctx)=>{ const s=parseFloat(a[0]); if(isNaN(s))throw usage("sleep","sleep seconds"); await waitFor(ctx.api,s*1000); return ""; },
  curl:async(a,ctx)=>{ const {fl,vals,rest}=flagsOf(a,"oXHd"); let url=rest[0]; if(!url)throw new Error("curl: try 'curl https://example.com'"); if(!/^https?:\/\//i.test(url))url="https://"+url;
    const r=await fetchUrl(url,ctx.name); if(fl.has("I"))return `HTTP/${r.status} ${r.statusText}\n`+[...r.headers].map(([k,v])=>`${k}: ${v}`).join("\n")+"\n";
    const buf=new Uint8Array(await r.arrayBuffer()); const save=vals.o||(fl.has("O")?(decodeURIComponent(new URL(url).pathname.split("/").pop())||"index.html"):null);
    if(save){ await saveBytes(ctx.api,save,buf,r.headers.get("content-type")); if(!fl.has("s"))ctx.warn(`  % Total: ${human(buf.length)}  →  ${save}`,"dim"); return ""; }
    try{ return decFatal.decode(buf); }catch(e){ throw new Error("Warning: Binary output can mess up your terminal. Use \"-o <file>\" to save it to a file."); } },
  wget:async(a,ctx)=>{ let url=a.find(x=>!x.startsWith("-")); if(!url)throw new Error("wget: missing URL"); if(!/^https?:\/\//i.test(url))url="https://"+url;
    const oi=a.indexOf("-O"), name=oi>=0&&a[oi+1]?a[oi+1]:(decodeURIComponent(new URL(url).pathname.split("/").pop())||"index.html");
    ctx.warn(`--${new Date().toISOString().replace("T"," ").slice(0,19)}--  ${url}`,"dim"); const r=await fetchUrl(url,"wget"); const buf=new Uint8Array(await r.arrayBuffer());
    await saveBytes(ctx.api,name,buf,r.headers.get("content-type")); return `‘${name}’ saved [${buf.length}]\n`; } };
CMD.egrep=CMD.fgrep=CMD.grep; CMD.sha1sum=CMD.sha384sum=CMD.sha512sum=CMD.sha256sum; CMD.killall=CMD.pkill=CMD.kill; CMD.type=CMD.whereis=CMD.which; CMD.whatis=async(a)=>joinL(a.map(c=>`${c} (1) - ${(MAN[c]||["",whereIs(c)?"a GodlyOS command":"nothing appropriate"])[1].split(". ")[0]}`));

async function fetchUrl(url,cmd){ const host=(()=>{ try{ return new URL(url).host; }catch(e){ return url; } })();
  const ctl=new AbortController(), t=setTimeout(()=>ctl.abort(),15000);
  try{ const r=await fetch(url,{signal:ctl.signal,referrerPolicy:"no-referrer"}); if(!r.ok&&cmd==="wget")throw new Error(`wget: server returned ${r.status} ${r.statusText}`); return r; }
  catch(e){ if(/^wget:/.test(e.message))throw e; const blocked=window.GODLY_ENV&&(GODLY_ENV.netBlocked||GODLY_ENV.sandboxed);
    throw new Error(`${cmd}: (7) Failed to connect to ${host}`+(blocked?" — this page blocks requests to other websites. It works once GodlyOS runs on your own hosting (where the site allows it).":e.name==="AbortError"?" — timed out":" — the site doesn't allow requests from web pages (CORS), or isn't reachable")); }
  finally{ clearTimeout(t); } }
async function saveBytes(api,name,u,type){ const p=api.resolve(name); FSX.ensureDir(FSX.parent(p)); let text=null;
  if(u.length<=1048576&&!u.includes(0)){ try{ text=decFatal.decode(u); }catch(e){} }
  if(text!=null)FSX.writeText(p,text); else await FSX.putFile(FSX.parent(p),FSX.base(p),new Blob([u],{type:type||FSX.mimeOf(p)||"application/octet-stream"}),Date.now(),true); }
async function waitFor(api,ms){ const s=await session(api); let done; const p=new Promise(r=>{ done=r; }); const t=setTimeout(done,ms); s.onInterrupt=()=>{ clearTimeout(t); done(); }; await p; s.end(); }
async function bcRepl(api){ JOBS++; const s=await session(api); s.write("bc 1.07 (GodlyOS) — type an expression, or quit\n","dim");
  try{ for(;;){ const l=await s.readLine("",{repl:true}); if(l===null||(typeof l==="string"&&/^\s*quit\s*$/.test(l)))break; if(l===INTR||!l.trim())continue;
      for(const part of l.split(";")){ if(!part.trim())continue; try{ const v=calc(part); if(v!=null)s.write(fmtNum(v)+"\n","out"); }catch(e){ s.write(`(standard_in) 1: ${e.message}\n`,"err"); } } } }
  finally{ JOBS--; s.end(); } }

/* commands that only print, or end a pipe */
const SINKS={cowsay:t=>cowsayHTML(t.trim()||fortune(),false),cowthink:t=>cowsayHTML(t.trim()||fortune(),true),lolcat:t=>rainbowHTML(t.replace(/\n$/,"")),rainbow:t=>rainbowHTML(t.replace(/\n$/,"")),
  banner:(t,api)=>bannerHTML(t.trim(),termCols(api)),figlet:(t,api)=>bannerHTML(t.trim(),termCols(api)),toilet:(t,api)=>bannerHTML(t.trim(),termCols(api))};
const OWN=new Set(["echo","grep","egrep","fgrep","head","tail","wc","sort","uniq","cut","tr","nl","tac","seq","find","tree","base64","sha1sum","sha256sum","sha384sum","sha512sum",
  "du","df","free","stat","file","which","type","whereis","man","whatis","env","printenv","export","unset","sleep","chmod","curl","wget","bc","expr","ps","kill","killall","pkill",
  "id","groups","hostname","arch","nproc","true","false","date","rev",...PROGS]);
const PIPE_ONLY=new Set(["cat","ls","fortune","whoami","pwd","history","uname",...Object.keys(SINKS)]);
const SHELL_BUILTINS=new Set(["cd","pwd","echo","export","unset","source",".","exit","help","history","type","true","false"]);
const OTHER_CMDS="help neofetch fastfetch screenfetch ls ll la dir cat open xdg-open nano vim vi emacs edit code mkdir touch rm rmdir mv cp upload wallpaper wall banner figlet toilet cowsay cowthink fortune lolcat rainbow matrix cmatrix sl hack hacker party confetti snow achievements trophies tour top htop btop uptime cal history ping exit logout reboot poweroff shutdown halt lock coffee brew flip tableflip beep make sudo apt apt-get pacman dnf yum zypper snap flatpak zip unzip tar gzip gunzip kate nova trash gio cd pwd whoami date uname clear theme set battery weather".split(" ");
function whereIs(c){ if(SHELL_BUILTINS.has(c))return "builtin"; if(OWN.has(c)||OTHER_CMDS.includes(c))return (/^(python3?|pip3?|node|nodejs|bash|sh)$/.test(c)?"/usr/bin/":"/usr/bin/")+c; if(APPS[c])return "/usr/bin/"+c; return null; }

/* ---------- running a whole line ---------- */
async function runLine(api,P){
  JOBS++; let interactive=null;
  try{
    const st=P.stages, last=st.length-1; let data=null, code=0;
    if(st.length>=3)ach("plumber");
    if(P.inp)data=await readText(api,P.inp,"lsh");
    for(let i=0;i<=last;i++){ const [c,...a]=st[i];
      if(PROGS.has(c)||isExecPath(c)){ if(i!==last)throw new Error(`lsh: ${c} can only come at the end of a pipe`);
        JOBS--; try{ LAST=await runProgram(api,c,a,{stdin:data,out:P.out?{path:P.out,append:P.append}:null}); } finally{ JOBS++; } return; }
      if(i===last&&SINKS[c]&&!P.out){ if(typeof cowsayHTML!=="function")throw new Error(`${c}: not available`); api.print(SINKS[c](data??a.join(" "),api)); LAST=0; return; }
      const f=CMD[c]; if(!f)throw new Error(`lsh: ${c}: can't be used in a pipe or redirect here`);
      const ctx={api,name:c,tty:i===last&&!P.out,stdin:data,code:0,warn:(m,k)=>api.print(`<span class="${k||"er"}">${H(m)}</span>`)};
      data=await f(a,ctx); code=ctx.code; if(ctx.repl)interactive=ctx.repl; }
    if(interactive==="bc"&&!P.out){ JOBS--; try{ await bcRepl(api); } finally{ JOBS++; } LAST=0; return; }
    data=data??"";
    if(P.out)await writeOut(api,{path:P.out,append:P.append},data);
    else if(data!==""){ api.print(H(data.replace(/\n$/,"")).replace(/\u0001/g,'<span class="gm">').replace(/\u0002/g,"</span>")); }
    LAST=code;
  }catch(e){ api.print(`<span class="er">${H(e.message)}</span>`); LAST=1; }
  finally{ JOBS--; } }

/* ---------- hook into the terminal ---------- */
const HELP_EXTRA=`<b class="h-dev">code   </b> python3 [file.py]  pip install &lt;pkg&gt;  node [file.js]  bash script.sh  ./script  bc  expr  curl  wget
<b class="h-text">text   </b> grep  head  tail  wc  sort  uniq  cut  tr  nl  tac  rev  seq  find  tree  base64  sha256sum
<b class="h-sys2">more   </b> ps  kill  killall  free  df  du  stat  file  which  man  env  export  sleep  chmod  id  hostname
<b class="h-pipe">shell  </b> cmd | cmd | cmd    cmd &gt; file    cmd &gt;&gt; file    cmd &lt; file    NAME=value  $NAME  $?
<span class="dim">try: python3 hello.py · python3 guess.py · man python3 · ls | grep py · seq 10 | sort -rn | head -3</span>`;
const _prevHook=termHook;
termHook=function(cmd,args,api,raw){
  if(cmd==="help"&&!args.length){ const r=_prevHook(cmd,args,api,raw); api.print(HELP_EXTRA); return r; }
  const asg=raw.trim().match(/^([A-Za-z_]\w*)=(\S*|"[^"]*"|'[^']*')$/); if(asg){ const t=lex(raw.trim().slice(asg[1].length+1),api); ENV[asg[1]]=t&&t.length?t.join(" "):""; LAST=0; return true; }
  const maybe=OWN.has(cmd)||isExecPath(cmd)||/[|<>$]/.test(raw)&&(PIPE_ONLY.has(cmd)||OWN.has(cmd));
  if(!maybe)return _prevHook(cmd,args,api,raw);
  const toks=lex(raw,api); if(!toks){ api.print(`<span class="er">lsh: unexpected end of line — a quote isn't closed</span>`); LAST=2; return true; }
  const P=parse(toks); if(P.error){ api.print(`<span class="er">lsh: ${H(P.error)}</span>`); LAST=2; return true; }
  if(!P.stages.length)return true;
  const c0=P.stages[0][0], plain=P.stages.length===1&&!P.out&&!P.inp;
  if(plain&&!OWN.has(c0)&&!isExecPath(c0))return _prevHook(cmd,args,api,raw);
  if(!P.stages.every(s=>OWN.has(s[0])||PIPE_ONLY.has(s[0])||isExecPath(s[0])))return _prevHook(cmd,args,api,raw);
  if(plain&&(PROGS.has(c0)||isExecPath(c0))){ JOBS++; runProgram(api,c0,P.stages[0].slice(1),{}).then(c=>{ LAST=c; },e=>{ api.print(`<span class="er">${H(e.message)}</span>`); LAST=1; }).finally(()=>{ JOBS--; }); return true; }
  runLine(api,P); return true; };

/* ---------- a couple of Python files to try ---------- */
const DEMO={"hello.py":`# hello.py — run it in the terminal with:  python3 hello.py
import platform

print(f"Hello from Python {platform.python_version()} on GodlyOS! 🐍")
name = input("What's your name? ")
print(f"Nice to meet you, {name}.")

# Python can read and write your GodlyOS files too:
with open("greeting.txt", "w") as f:
    f.write(f"Hello, {name}!\\n")
print("Saved greeting.txt in your home folder — try:  cat greeting.txt")
`,"guess.py":`#!/usr/bin/env python3
# guess.py — a tiny number-guessing game.  Run:  python3 guess.py   (or  ./guess.py)
import random

secret = random.randint(1, 100)
print("I'm thinking of a number from 1 to 100.")
for tries in range(1, 8):
    try:
        guess = int(input(f"Guess #{tries}: "))
    except ValueError:
        print("That's not a number.")
        continue
    if guess == secret:
        print(f"🎉 Got it in {tries} {'try' if tries == 1 else 'tries'}!")
        break
    print("Higher ↑" if guess < secret else "Lower ↓")
else:
    print(f"Out of guesses — it was {secret}.")
`};
document.addEventListener("lumin-fs",()=>{ const h=FS[HOME]; if(!h||h.pyDemo)return; h.pyDemo=1;
  for(const [n,t] of Object.entries(DEMO))if(!FS[HOME+"/"+n]){ try{ FSX.writeText(HOME+"/"+n,t); if(n==="guess.py")FS[HOME+"/"+n].exec=true; }catch(e){} }
  FSX.dirty(); });

window.GodlyShell={run:runProgram,python:PY,env:ENV};
})();
