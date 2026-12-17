/* ==================================================================
   GodlyOS — py-worker.js
   Real CPython (Pyodide) for the terminal, off the main thread so a
   long loop never freezes the desktop. The terminal sends the home
   folder in, runs code, and gets changed files back.
   input() / sys.stdin talk to the terminal through JSPI (run_sync);
   where the browser lacks JSPI, piped input still works.
   ================================================================== */
const PYV="0.29.3", BASE=`https://cdn.jsdelivr.net/pyodide/v${PYV}/full/`;
let py=null, HOME="/home/god", snap=new Map(), stdinQ=[], piped=false, waiter=null, warnedSync=false;
const post=(m,t)=>postMessage(m,t||[]);
const writer=kind=>{ const d=new TextDecoder(); return {isatty:true,write(buf){ const s=d.decode(buf,{stream:true}); if(s)post({t:kind,s}); return buf.length; }}; };

/* A line for input() / sys.stdin: piped lines first, then ask the terminal.
   End of input is `undefined` (Python sees None; a JS null would arrive as jsnull). */
self.requestLine=prompt=>{
  if(stdinQ.length)return Promise.resolve(stdinQ.shift());
  if(piped)return Promise.resolve(undefined);
  return new Promise(res=>{ waiter=res; post({t:"input",prompt:String(prompt||"")}); });
};
self.syncLine=prompt=>{
  if(stdinQ.length)return stdinQ.shift();
  if(!piped&&!warnedSync){ warnedSync=true;
    post({t:"err",s:"input() needs a browser with WebAssembly JSPI (Chrome or Edge 137+). Here, pipe the input in instead:  echo 42 | python3 file.py\n"}); }
  return undefined;
};

const BOOT=`
import sys, os, io, builtins, traceback, code as _code
sys.dont_write_bytecode = True
import js
try:
    from pyodide.ffi import run_sync as _run_sync
except Exception:
    _run_sync = None
try:
    from pyodide.ffi import can_run_sync as _can_run_sync
except Exception:
    _can_run_sync = None

def _getline(prompt=""):
    ok = _run_sync is not None and (_can_run_sync is None or _can_run_sync())
    if ok:
        try:
            line = _run_sync(js.requestLine(prompt))
        except Exception:
            line = js.syncLine(prompt)
    else:
        if prompt:
            sys.stdout.write(prompt); sys.stdout.flush()
        line = js.syncLine(prompt)
    return None if line is None else str(line)

def _input(prompt=""):
    sys.stdout.flush()
    line = _getline(str(prompt))
    if line is None:
        raise EOFError("EOF when reading a line")
    return line
builtins.input = _input

class _Stdin(io.TextIOBase):
    def readable(self): return True
    def readline(self, size=-1):
        line = _getline("")
        return "" if line is None else line + "\\n"
    def read(self, size=-1):
        out = []
        while True:
            l = self.readline()
            if not l: break
            out.append(l)
        return "".join(out)
    def readlines(self, hint=-1): return list(iter(self.readline, ""))
    @property
    def encoding(self): return "utf-8"
    def isatty(self): return not bool(js.stdinPiped())
sys.stdin = _Stdin()

def _purge_user_modules():
    home = os.environ.get("HOME", "/home/god")
    for name, mod in list(sys.modules.items()):
        f = getattr(mod, "__file__", None) or ""
        if f.startswith(home + "/"):
            del sys.modules[name]

def _go(cwd, filename=""):
    home = os.environ.get("HOME", "/home/god")
    try: os.chdir(cwd)
    except Exception: os.chdir(home)
    d = os.path.dirname(filename) if filename.startswith("/") else ""
    sys.path[:] = [p for p in sys.path if p and not p.startswith(home)]
    sys.path.insert(0, d or os.getcwd())

def __run(src, filename, argv, cwd):
    sys.argv = list(argv)
    _go(cwd, filename)
    g = {"__name__": "__main__", "__file__": filename, "__builtins__": builtins}
    status = 0
    try:
        exec(compile(src, filename, "exec"), g)
    except SystemExit as e:
        c = e.code
        if c is None: status = 0
        elif isinstance(c, int): status = c
        else:
            print(c, file=sys.stderr); status = 1
    except BaseException:
        et, ev, tb = sys.exc_info()
        traceback.print_exception(et, ev, tb.tb_next if tb else None)
        status = 1
    finally:
        try:
            sys.stdout.flush(); sys.stderr.flush()
        except Exception: pass
        _purge_user_modules()
    return status

__con = None
def __repl_start(cwd):
    global __con
    sys.argv = [""]
    _go(cwd, "")
    __con = _code.InteractiveConsole({"__name__": "__main__", "__builtins__": builtins})
    return f"Python {sys.version.split()[0]} (Pyodide ${PYV}) on GodlyOS\\nType \\"help\\", \\"copyright\\", \\"credits\\" or \\"license\\" for more information."

def __repl_push(line):
    try:
        more = __con.push(line)
    except SystemExit:
        return "exit"
    finally:
        try:
            sys.stdout.flush(); sys.stderr.flush()
        except Exception: pass
    return "more" if more else "ok"
`;

/* ---------- the shared home folder ---------- */
function walk(dir,files,dirs){ let names=[]; try{ names=py.FS.readdir(dir); }catch(e){ return; }
  for(const n of names){ if(n==="."||n==="..")continue; const p=dir+"/"+n; let st; try{ st=py.FS.stat(p); }catch(e){ continue; }
    if(py.FS.isDir(st.mode)){ dirs.push(p); walk(p,files,dirs); } else if(py.FS.isFile(st.mode))files.push(p); } }
function mkdirs(p){ try{ py.FS.mkdirTree(p); }catch(e){} }
function sync(files,dirs){
  const F=[],D=[]; walk(HOME,F,D); F.forEach(p=>{ try{ py.FS.unlink(p); }catch(e){} });
  D.sort((a,b)=>b.length-a.length).forEach(p=>{ try{ py.FS.rmdir(p); }catch(e){} });
  mkdirs(HOME); dirs.forEach(mkdirs); snap=new Map();
  for(const f of files){ mkdirs(f.p.slice(0,f.p.lastIndexOf("/"))||"/"); const u=new Uint8Array(f.d); try{ py.FS.writeFile(f.p,u); snap.set(f.p,u); }catch(e){} }
}
function changes(){
  const F=[],D=[]; walk(HOME,F,D); const seen=new Set(F), out=[], xfer=[];
  for(const p of F){ let u; try{ u=py.FS.readFile(p); }catch(e){ continue; } const o=snap.get(p);
    let same=!!o&&o.length===u.length; if(same)for(let i=0;i<u.length;i++){ if(o[i]!==u[i]){ same=false; break; } }
    if(!same){ const c=u.slice(); snap.set(p,c); const b=c.slice().buffer; out.push({p,d:b}); xfer.push(b); } }
  const deleted=[...snap.keys()].filter(p=>!seen.has(p)); deleted.forEach(p=>snap.delete(p));
  return {msg:{files:out,deleted,dirs:D},xfer};
}

/* ---------- start ---------- */
async function boot(){
  post({t:"status",s:`Downloading Python ${PYV} (about 12 MB, saved by your browser after the first time)…`});
  importScripts(BASE+"pyodide.js");
  py=await loadPyodide({indexURL:BASE,env:{HOME,USER:"god",TERM:"xterm-256color",LANG:"C.UTF-8"}});
  py.setStdout(writer("out")); py.setStderr(writer("err"));
  py.setStdin({stdin:()=>stdinQ.length?stdinQ.shift():null});
  self.stdinPiped=()=>piped;
  mkdirs(HOME);
  await py.runPythonAsync(BOOT);
  let jspi=false; try{ jspi=!!py.runPython("_run_sync is not None and (_can_run_sync is None or _can_run_sync())"); }catch(e){}
  post({t:"ready",version:py.runPython("import sys; sys.version.split()[0]"),pyodide:PYV,jspi});
}
const ready=boot().catch(e=>{ post({t:"fatal",s:String(e&&e.message||e)}); throw e; });

async function loadImports(src){
  try{ await py.loadPackagesFromImports(src,{messageCallback:m=>{ if(/^Loading|^Loaded/.test(m))post({t:"status",s:m}); },errorCallback:m=>post({t:"err",s:m+"\n"})}); }catch(e){}
}
function finish(id,extra){ const {msg,xfer}=changes(); post(Object.assign({t:"done",id,changes:msg},extra),xfer); }

onmessage=async e=>{
  const m=e.data;
  if(m.t==="line"){ const w=waiter; waiter=null; if(w)w(m.v==null?undefined:m.v); return; }
  try{ await ready; }catch(err){ return; }
  try{
    if(m.t==="sync"){ HOME=m.home||HOME; sync(m.files||[],m.dirs||[]); post({t:"done",id:m.id}); return; }
    if(m.t==="run"){ stdinQ=(m.stdin||[]).slice(); piped=!!m.stdin; warnedSync=false;
      await loadImports(m.code);
      py.globals.set("__src",m.code); py.globals.set("__fn",m.filename); py.globals.set("__argv",py.toPy(m.argv)); py.globals.set("__cwd",m.cwd);
      const status=await py.runPythonAsync("__run(__src, __fn, __argv, __cwd)");
      piped=false; stdinQ=[]; finish(m.id,{status}); return; }
    if(m.t==="repl-start"){ piped=false; stdinQ=[]; py.globals.set("__cwd",m.cwd); const banner=await py.runPythonAsync("__repl_start(__cwd)"); post({t:"done",id:m.id,banner}); return; }
    if(m.t==="repl"){ await loadImports(m.line); py.globals.set("__line",m.line); const r=await py.runPythonAsync("__repl_push(__line)"); finish(m.id,{r}); return; }
    if(m.t==="pip"){ await py.loadPackage("micropip",{messageCallback:()=>{}}); const mp=py.pyimport("micropip");
      if(m.op==="install"){ for(const n of m.pkgs){ post({t:"status",s:`Collecting ${n}`}); try{ await mp.install(n); post({t:"out",s:`Successfully installed ${n}\n`}); }catch(err){ post({t:"err",s:`ERROR: couldn't install ${n}: ${String(err.message||err).split("\n").filter(Boolean).pop()}\n`}); } } }
      else if(m.op==="uninstall"){ for(const n of m.pkgs){ try{ mp.uninstall(n); post({t:"out",s:`Successfully uninstalled ${n}\n`}); }catch(err){ post({t:"err",s:`WARNING: Skipping ${n} as it is not installed.\n`}); } } }
      else { const L=mp.list(); const rows=[]; for(const [k,v] of L.toJs({dict_converter:Object.entries}))rows.push([k,v.version]); rows.sort((a,b)=>a[0].localeCompare(b[0]));
        const w=Math.max(7,...rows.map(r=>r[0].length)); post({t:"out",s:`${"Package".padEnd(w)}  Version\n${"-".repeat(w)}  -------\n`+rows.map(r=>`${r[0].padEnd(w)}  ${r[1]}`).join("\n")+"\n"}); }
      post({t:"done",id:m.id}); return; }
  }catch(err){ post({t:"err",s:String(err&&err.message||err)+"\n"}); post({t:"done",id:m.id,status:1,changes:{files:[],deleted:[],dirs:[]}}); }
};
