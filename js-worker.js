/* ==================================================================
   GodlyOS — js-worker.js
   Runs JavaScript for the terminal's `node` command in its own worker,
   so a runaway loop can be stopped with Ctrl+C. Node-style console,
   process.argv / process.exit and a REPL that prints values.
   ================================================================== */
const post=m=>postMessage(m);
let done=false;
class Exit{ constructor(c){ this.code=c|0; } }

function insp(v,depth=0,seen=new Set(),top=true){
  const t=typeof v;
  if(v===null)return "null"; if(t==="undefined")return "undefined";
  if(t==="string")return top?`'${v}'`:`'${v.replace(/'/g,"\\'")}'`;
  if(t==="number"||t==="boolean")return Object.is(v,-0)?"-0":String(v);
  if(t==="bigint")return v+"n"; if(t==="symbol")return v.toString();
  if(t==="function")return /^class\s/.test(Function.prototype.toString.call(v))?`[class ${v.name||"(anonymous)"}]`:`[Function: ${v.name||"(anonymous)"}]`;
  if(v instanceof Error)return v.stack&&depth===0?`${v.name}: ${v.message}`:`[${v.name}: ${v.message}]`;
  if(v instanceof Date)return isNaN(v)?"Invalid Date":v.toISOString();
  if(v instanceof RegExp)return String(v);
  if(seen.has(v))return "[Circular *1]";
  if(depth>2)return Array.isArray(v)?"[Array]":"[Object]";
  seen.add(v);
  try{
    if(Array.isArray(v)){ const items=v.slice(0,100).map(x=>insp(x,depth+1,seen,false)); if(v.length>100)items.push(`... ${v.length-100} more items`); return wrap("[","]",items); }
    if(v instanceof Map)return `Map(${v.size}) `+wrap("{","}",[...v].slice(0,50).map(([k,x])=>`${insp(k,depth+1,seen,false)} => ${insp(x,depth+1,seen,false)}`));
    if(v instanceof Set)return `Set(${v.size}) `+wrap("{","}",[...v].slice(0,50).map(x=>insp(x,depth+1,seen,false)));
    if(ArrayBuffer.isView(v))return `${v.constructor.name}(${v.length}) `+wrap("[","]",Array.from(v.slice(0,50),x=>String(x)));
    if(typeof v.then==="function")return "Promise { <pending> }";
    const name=v.constructor&&v.constructor!==Object&&v.constructor.name?v.constructor.name+" ":"";
    const keys=Object.keys(v); const items=keys.slice(0,60).map(k=>`${/^[A-Za-z_$][\w$]*$/.test(k)?k:`'${k}'`}: ${insp(v[k],depth+1,seen,false)}`);
    if(keys.length>60)items.push(`... ${keys.length-60} more`);
    return name+wrap("{","}",items);
  }finally{ seen.delete(v); }
}
function wrap(a,b,items){ if(!items.length)return a+b; const one=`${a} ${items.join(", ")} ${b}`; return one.length<=72?one:`${a}\n  ${items.join(",\n").replace(/\n/g,"\n  ")}\n${b}`; }
const say=(kind,args)=>post({t:kind,s:args.map(x=>typeof x==="string"?x:insp(x)).join(" ")+"\n"});
console.log=console.info=console.debug=console.trace=(...a)=>say("out",a);
console.error=console.warn=(...a)=>say("err",a);
console.dir=v=>say("out",[insp(v)]); console.table=v=>say("out",[insp(v)]);

/* timers are counted, so a program "ends" once nothing is left to run, like node */
const live=new Set(), _st=self.setTimeout.bind(self), _si=self.setInterval.bind(self), _ct=self.clearTimeout.bind(self), _ci=self.clearInterval.bind(self);
self.setTimeout=(f,ms,...a)=>{ const id=_st(()=>{ live.delete(id); try{ if(typeof f==="function")f(...a); }catch(e){ report(e); } },ms); live.add(id); return id; };
self.clearTimeout=id=>{ live.delete(id); _ct(id); };
self.setInterval=(f,ms,...a)=>{ const id=_si(()=>{ try{ f(...a); }catch(e){ report(e); } },ms); live.add(id); return id; };
self.clearInterval=id=>{ live.delete(id); _ci(id); };

let stdinText="";
self.process={argv:["node"],env:{HOME:"/home/god",USER:"god",PWD:"/home/god"},platform:"linux",version:"v22.0.0",versions:{node:"22.0.0",godlyos:"1"},
  exit(c){ throw new Exit(c??0); }, cwd:()=>self.process.env.PWD,
  stdout:{write(s){ post({t:"out",s:String(s)}); return true; },isTTY:true}, stderr:{write(s){ post({t:"err",s:String(s)}); return true; }},
  stdin:{read:()=>stdinText}, nextTick:(f,...a)=>queueMicrotask(()=>f(...a)), hrtime:{bigint:()=>BigInt(Math.round(performance.now()*1e6))}, memoryUsage:()=>({rss:0,heapUsed:0})};
self.require=n=>{ if(n==="fs"||n==="node:fs")return {readFileSync:(f)=>{ if(f===0||f==="/dev/stdin")return stdinText; throw new Error("fs: GodlyOS's node can only read standard input (pipe a file in: cat data.txt | node script.js)"); }};
  throw new Error(`Cannot find module '${n}' — GodlyOS's node runs plain browser JavaScript, without Node modules`); };
self.module={exports:{}}; self.exports=self.module.exports; self.global=self;

function errText(e){ if(e&&e.name==="EvalError")return "This page's security settings don't allow running JavaScript from text, so node can't run here.";
  return `Uncaught ${e&&e.name||"Error"}: ${e&&e.message!==undefined?e.message:String(e)}`; }
function report(e){ if(e instanceof Exit){ finish(e.code); return; } post({t:"err",s:errText(e)+"\n"}); }
self.onunhandledrejection=ev=>{ ev.preventDefault(); report(ev.reason); };
function finish(code){ if(done)return; done=true; post({t:"done",code}); }

onmessage=async e=>{ const m=e.data;
  if(m.argv)self.process.argv=["node",...m.argv]; if(m.cwd)self.process.env.PWD=m.cwd; if(m.stdin!=null)stdinText=m.stdin;
  if(m.t==="run"){ done=false;
    try{ const r=(0,eval)(m.code); if(r&&typeof r.then==="function")await r; }
    catch(err){ if(err instanceof Exit)return finish(err.code); post({t:"err",s:errText(err)+"\n"}); return finish(1); }
    const wait=()=>{ if(done)return; if(!live.size)finish(0); else _st(wait,25); }; _st(wait,0); return; }
  if(m.t==="eval"){ const src=m.line.replace(/^(\s*)(let|const)\s+/,"$1var ");
    try{ let r=(0,eval)(src); if(r&&typeof r.then==="function")r=await r; post({t:"out",s:insp(r)+"\n",dim:r===undefined}); post({t:"done",code:0}); }
    catch(err){ if(err instanceof Exit){ post({t:"done",code:err.code,exit:true}); return; }
      if(err instanceof SyntaxError&&/end of input|Unterminated (template|string)|missing \) after|expected expression, got end/i.test(err.message)){ post({t:"done",more:true}); return; }
      post({t:"err",s:errText(err)+"\n"}); post({t:"done",code:1}); } }
};
