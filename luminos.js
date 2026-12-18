/* ==================================================================
   GodlyOS — luminos.js  (kernel + apps + games + customization)
   ================================================================== */
const $  = (s,r=document)=>r.querySelector(s);
const $$ = (s,r=document)=>[...r.querySelectorAll(s)];
const el = (t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e;};

/* ---------------- Customization engine ---------------- */
const CFG_DEFAULT={ v:3, blur:14, acrylic:44, saturate:180, radius:18, speed:100, bounce:60, refract:44, bezel:26, disperse:55, glow:100,
  minAnim:"genie", openAnim:"pop", aurora:false, shimmer:true, sheenFx:true, refractFx:true, theme:"ubuntu",
  rainbow:true, jiggle:true, crosshair:"none",
  reduceMotion:false, highContrast:false, largeUI:false, reduceTransparency:false, dyslexiaFont:false, perf:"balanced" };
const PERF_PRESETS={ battery:{blur:8,aurora:false,sheenFx:false,refractFx:false,rainbow:false,grain:false},
  balanced:{grain:true}, ultra:{aurora:true,grain:true} };
let CFG=Object.assign({},CFG_DEFAULT,JSON.parse(localStorage.getItem("lumin-cfg")||"{}"));
function bounceEase(b){ // b 0..100 → smooth..very bouncy cubic-bezier
  const over=1+(b/100)*0.9;           // overshoot 1.0 … 1.9
  return `cubic-bezier(.34,${over.toFixed(2)},.5,1)`;
}
function applyCfg(){
  if(CFG.v!==3){ Object.assign(CFG,{v:3,refractFx:true,rainbow:true,sheenFx:true,aurora:false,refract:44,bezel:26,disperse:55,blur:14,acrylic:44,saturate:180}); }
  const r=document.documentElement.style;
  const th=THEMES[CFG.theme]||{}; r.setProperty("--mat",Math.min(97,CFG.acrylic*(th.k||1)).toFixed(1)+"%");
  r.setProperty("--u-blur",CFG.blur+"px");
  r.setProperty("--u-acrylic",(CFG.acrylic/100).toFixed(2));
  r.setProperty("--u-saturate",(CFG.saturate/100).toFixed(2));
  r.setProperty("--u-radius",CFG.radius+"px");
  r.setProperty("--u-speed",(CFG.speed/100).toFixed(2));   // >1 = faster (divides durations)
  r.setProperty("--u-ease",bounceEase(CFG.bounce));
  r.setProperty("--u-refract",CFG.refract+"px");
  r.setProperty("--u-glow",(CFG.glow/100).toFixed(2));
  const b=document.body.classList;
  b.toggle("no-shimmer",!CFG.shimmer);
  b.toggle("fx-sheen",!!CFG.sheenFx);
  b.toggle("fx-refract",!!CFG.refractFx);
  b.toggle("fx-rainbow",!!CFG.rainbow);
  b.toggle("fx-jiggle",!!CFG.jiggle);
  b.toggle("a11y-reduce-motion",!!CFG.reduceMotion);
  b.toggle("a11y-contrast",!!CFG.highContrast);
  b.toggle("a11y-large",!!CFG.largeUI);
  b.toggle("a11y-reduce-trans",!!CFG.reduceTransparency);
  b.toggle("a11y-dyslexia",!!CFG.dyslexiaFont);
  const au=$("#aurora"); if(au) au.style.display=CFG.aurora?"":"none";
  const gr=$("#grain"); if(gr) gr.style.display=(PERF_PRESETS[CFG.perf]&&PERF_PRESETS[CFG.perf].grain===false)?"none":"";
  ["battery","balanced","ultra"].forEach(p=>b.toggle("perf-"+p,CFG.perf===p));
  if(typeof Glass!=="undefined")Glass.apply();
  if(CFG.refract>=80&&window.Ach)Ach.unlock("lens");
  applyCrosshair();
  persistPrefs();
}
/* apply a performance preset (adjusts several effect toggles at once) */
function applyPerf(name){ const p=PERF_PRESETS[name]; if(!p)return; CFG.perf=name;
  if("blur" in p)CFG.blur=p.blur; if("aurora" in p)CFG.aurora=p.aurora; if("sheenFx" in p)CFG.sheenFx=p.sheenFx;
  if("refractFx" in p)CFG.refractFx=p.refractFx; if("rainbow" in p)CFG.rainbow=p.rainbow; applyCfg(); }

/* ==================================================================
   ACCOUNT SYSTEM  (guest · or email/username + password, PBKDF2-hashed,
   prefs encrypted at rest with AES-GCM. Honest note: this is LOCAL-only —
   data lives in this browser, so it's not a substitute for real server auth.)
   ================================================================== */
let SESSION={user:null,kind:"device",cryptoKey:null}; // kind: device | guest | account
let NAV_HISTORY=[];
const AC_ITER=120000;
function hexOf(buf){return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");}
function unhex(h){const a=new Uint8Array(h.length/2);for(let i=0;i<a.length;i++)a[i]=parseInt(h.substr(i*2,2),16);return a;}
function randBytes(n){const a=new Uint8Array(n);crypto.getRandomValues(a);return a;}
function keyMaterial(pass){return crypto.subtle.importKey("raw",new TextEncoder().encode(pass),"PBKDF2",false,["deriveBits","deriveKey"]);}
async function hashPassword(pass,salt){const km=await keyMaterial(pass);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:AC_ITER,hash:"SHA-256"},km,256);return hexOf(bits);}
async function deriveAesKey(pass,salt){const km=await keyMaterial(pass);return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:AC_ITER,hash:"SHA-256"},km,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);}
async function encBlob(obj,key){const iv=randBytes(12);const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(JSON.stringify(obj)));return {iv:hexOf(iv),ct:hexOf(ct)};}
async function decBlob(blob,key){const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:unhex(blob.iv)},key,unhex(blob.ct));return JSON.parse(new TextDecoder().decode(pt));}
function loadAccounts(){try{return JSON.parse(localStorage.getItem("lumin-accounts")||"{}");}catch(e){return {};}}
function saveAccounts(a){localStorage.setItem("lumin-accounts",JSON.stringify(a));}
function validId(id){return /\S/.test(id);}
async function createAccount(idRaw,pass){
  const id=(idRaw||"").trim().toLowerCase();
  if(!validId(id))throw new Error("Enter a username or email");
  if((pass||"").length<4)throw new Error("Password needs 4+ characters");
  const accs=loadAccounts(); if(accs[id])throw new Error("That account already exists — try logging in");
  const salt=randBytes(16);
  accs[id]={salt:hexOf(salt),hash:await hashPassword(pass,salt),created:Date.now(),vault:null};
  saveAccounts(accs);
  return loginAccount(idRaw,pass);
}
async function loginAccount(idRaw,pass){
  const id=(idRaw||"").trim().toLowerCase(); const accs=loadAccounts(); const a=accs[id];
  if(!a)throw new Error("No account with that name");
  const hash=await hashPassword(pass,unhex(a.salt));
  if(hash!==a.hash)throw new Error("Wrong password");
  SESSION={user:id,kind:"account",cryptoKey:await deriveAesKey(pass,unhex(a.salt))};
  if(a.vault){ try{ const v=await decBlob(a.vault,SESSION.cryptoKey); if(v.cfg)CFG=Object.assign({},CFG_DEFAULT,v.cfg); NAV_HISTORY=v.history||[]; }catch(e){} }
  applyCfg(); applyTheme(CFG.theme);
  return id;
}
function continueGuest(){ SESSION={user:null,kind:"guest",cryptoKey:null}; NAV_HISTORY=[]; }
function logout(){ SESSION={user:null,kind:"device",cryptoKey:null}; location.reload(); }
let _vaultT=null;
function saveVault(){ if(SESSION.kind!=="account"||!SESSION.cryptoKey)return; clearTimeout(_vaultT);
  _vaultT=setTimeout(async()=>{ try{ const v=await encBlob({cfg:CFG,history:NAV_HISTORY},SESSION.cryptoKey); const accs=loadAccounts(),a=accs[SESSION.user]; if(!a)return; a.vault=v; saveAccounts(accs); }catch(e){} },450); }
function persistPrefs(){ try{
  if(SESSION.kind==="account") saveVault();
  else if(SESSION.kind==="guest"){ /* guest: nothing is saved */ }
  else localStorage.setItem("lumin-cfg",JSON.stringify(CFG));
}catch(e){} }
function pushHistory(url,title){ if(!url||url==="home"||url.startsWith("godly://")) return;
  NAV_HISTORY.unshift({url,title:title||url,t:Date.now()}); NAV_HISTORY=NAV_HISTORY.slice(0,120);
  if(SESSION.kind==="account")saveVault(); else if(SESSION.kind==="device")localStorage.setItem("lumin-history",JSON.stringify(NAV_HISTORY)); }
function sessionLabel(){ return SESSION.kind==="account"?("@"+SESSION.user):(SESSION.kind==="guest"?"Guest":"This device"); }

/* ---- Login gate ---- */
function showGate(){
  const g=$("#gate"); if(!g)return;
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  g.innerHTML=`<div class="gate-card liquid acrylic">
    <div class="gate-logo">◢◣ GodlyOS</div>
    <div class="gate-sub">Sign in to sync your preferences & history — or keep it private as a guest.</div>
    <div class="gate-body" id="gate-body"></div>
  </div>`;
  g.classList.add("show"); g.setAttribute("aria-hidden","false");
  const body=$("#gate-body",g);
  let mode="choose";
  function draw(){
    if(mode==="choose"){
      body.innerHTML=`<button class="btn primary gate-btn" id="g-guest">👤 Continue as Guest</button>
        <div class="gate-or">no account · nothing saved</div>
        <button class="btn gate-btn" id="g-login">🔑 Log in</button>
        <button class="btn gate-btn" id="g-signup">✨ Create account</button>`;
      $("#g-guest",body).onclick=()=>{continueGuest();closeGate();};
      $("#g-login",body).onclick=()=>{mode="login";draw();};
      $("#g-signup",body).onclick=()=>{mode="signup";draw();};
    } else {
      const signup=mode==="signup";
      body.innerHTML=`<input class="field gate-in" id="g-id" placeholder="Email or username" autocomplete="off"/>
        <input class="field gate-in" id="g-pw" type="password" placeholder="Password" autocomplete="off"/>
        ${signup?'<input class="field gate-in" id="g-pw2" type="password" placeholder="Confirm password" autocomplete="off"/>':''}
        <div class="gate-err" id="g-err"></div>
        <button class="btn primary gate-btn" id="g-go">${signup?"Create account":"Log in"}</button>
        <button class="btn gate-btn" id="g-back">‹ Back</button>
        <div class="faint" style="font-size:11px;margin-top:8px">🔒 Passwords are PBKDF2-hashed and your settings are AES-encrypted — but this is a <b>local</b> account stored only in this browser. Use a throwaway password, not a real one.</div>`;
      $("#g-back",body).onclick=()=>{mode="choose";draw();};
      $("#g-go",body).onclick=async()=>{
        const id=$("#g-id",body).value,pw=$("#g-pw",body).value,err=$("#g-err",body);
        err.textContent="";
        if(signup&&pw!==$("#g-pw2",body).value){err.textContent="Passwords don't match";return;}
        try{ $("#g-go",body).textContent="…"; await (signup?createAccount(id,pw):loginAccount(id,pw)); closeGate(); toast("Welcome, "+sessionLabel()); }
        catch(e){ err.textContent=e.message; $("#g-go",body).textContent=signup?"Create account":"Log in"; }
      };
      $("#g-id",body).focus();
      body.querySelectorAll(".gate-in").forEach(i=>i.onkeydown=e=>{if(e.key==="Enter")$("#g-go",body).click();});
    }
  }
  draw();
}
function closeGate(){ const g=$("#gate"); if(!g)return; g.classList.remove("show"); g.setAttribute("aria-hidden","true"); setTimeout(()=>g.innerHTML="",400);
  if(SESSION.kind==="device"){ try{NAV_HISTORY=JSON.parse(localStorage.getItem("lumin-history")||"[]");}catch(e){} }
  if(typeof onSessionReady==="function")onSessionReady(); }

/* ==================================================================
   CROSSHAIR CURSOR
   ================================================================== */
function applyCrosshair(){ const x=$("#xhair"); if(!x)return; const m=CFG.crosshair||"none";
  document.body.classList.toggle("has-xhair",m!=="none");
  x.className=m==="none"?"":"xh xh-"+m; x.style.display=m==="none"?"none":"block"; }
function initCrosshair(){ const x=$("#xhair"); if(!x)return;
  addEventListener("mousemove",e=>{ x.style.left=e.clientX+"px"; x.style.top=e.clientY+"px"; },{passive:true}); applyCrosshair(); }

/* ==================================================================
   SNOW ENGINE (Christmas) — flakes drift over the desktop and settle on the
   title bars of windows that aren't maximised. Every window's snow cap is its
   own small canvas that rides with the window (same stacking order, same tilt
   while dragging), so a higher window hides it naturally, and it is repainted
   only when it changes. Push snow with the cursor (flick upward to toss it);
   snow pushed off an edge, shaken loose by dragging, or left behind when a
   window closes falls as clumps and melts on the dock. ❄ in the top bar
   sweeps everything off.
   ================================================================== */
const SNOW_BW=4, SNOW_MAX=30, SNOW_PH=SNOW_MAX+10;
let snow={on:false,raf:0,flakes:[],piles:new Map(),mx:-999,my:-999,dpr:1,melt:[],meltT:0,plowed:0,melted:0,wind:0,t:0,gx:0,gy:0};
function snowTarget(){ return CFG.perf==="battery"?70:CFG.perf==="ultra"?210:140; }
function snowNewFlake(spread){ const r=1+Math.random()*2.7, tb=Math.max(0,cssPx("--tbar-h",34));
  return {x:Math.random()*innerWidth,y:spread?tb+Math.random()*(innerHeight-tb):-6-Math.random()*30,r,vy:.35+r*.36+Math.random()*.35,vx:0,sw:Math.random()*6.283,amp:.25+Math.random()*.7,g:0,melt:0,fade:1,clump:false,m:0,front:Math.random()<.5}; }
function snowClump(o){ if(snow.flakes.length>650)return; snow.flakes.push(Object.assign({r:1.8+Math.random()*1.8,vy:0,vx:0,sw:0,amp:0,g:.16,melt:0,fade:1,clump:true,m:1.6},o)); }
function snowOk(rec){ const w=rec.el; return !rec.min&&!rec.max&&w.style.pointerEvents!=="none"&&w.classList.contains("open")&&w.style.visibility!=="hidden"&&w.offsetWidth>=120; }
/* corner rounding: the window's top edge dips at its rounded corners */
function snowCap(p,i){ const x=i*SNOW_BW, d=Math.min(x,p.W-x); return d<2?0:Math.min(SNOW_MAX,2+d*.9); }
function snowDrop(p,i){ const R=p.R, x=i*SNOW_BW, d=Math.min(x,p.W-x); if(d>=R)return 0; const q=R-d; return R-Math.sqrt(Math.max(0,R*R-q*q)); }
function snowPile(id,rec){ let p=snow.piles.get(id); const W=rec.el.offsetWidth, len=Math.floor(W/SNOW_BW)+1;
  if(!p){ const cv=document.createElement("canvas"); cv.className="snow-pile"; cv.setAttribute("aria-hidden","true"); $("#windows").appendChild(cv);
    p={id,rec,cv,g:cv.getContext("2d"),h:new Float32Array(len),W:0,x:NaN,y:NaN,z:"",tf:"",dirty:true,empty:true,R:parseFloat(getComputedStyle(rec.el).borderTopLeftRadius)||12}; snow.piles.set(id,p); }
  if(p.h.length!==len){ const nh=new Float32Array(len); nh.set(p.h.subarray(0,Math.min(len,p.h.length))); p.h=nh; p.dirty=true; }
  return p; }
/* keep a cap glued to its window: position, stacking order and drag tilt */
function snowSync(p){ const w=p.rec.el, cv=p.cv, x=w.offsetLeft, y=w.offsetTop, W=w.offsetWidth;
  if(W!==p.W){ p.W=W; cv.width=Math.ceil(W*snow.dpr); cv.height=Math.ceil(SNOW_PH*snow.dpr); cv.style.width=W+"px"; cv.style.height=SNOW_PH+"px"; p.dirty=true; }
  if(x!==p.x||y!==p.y){ cv.style.left=x+"px"; cv.style.top=(y-SNOW_PH+2)+"px"; }
  const z=w.style.zIndex; if(z!==p.z){ p.z=z; cv.style.zIndex=z; }
  const tf=w.style.transform||""; if(tf!==p.tf){ p.tf=tf;
    if(tf){ const o=(w.style.transformOrigin||"").match(/(-?[\d.]+)px\s+(-?[\d.]+)px/), ox=o?+o[1]:W/2, oy=o?+o[2]:w.offsetHeight/2;
      cv.style.transformOrigin=`${ox}px ${oy+SNOW_PH-2}px`; cv.style.transform=tf; } else cv.style.transform=""; }
  const now=performance.now(), moved=isNaN(p.x)?0:Math.hypot(x-p.x,y-p.y);
  if(moved>0){ const v=moved/Math.max(8,now-(p.t||now-16)); // px per ms — a gentle drag keeps its snow, a fling throws it
    if(v>1.5&&!p.empty) snowShed(p,(x-p.x)/Math.max(1,moved/12),(y-p.y)/Math.max(1,moved/12),Math.min(.8,(v-1.5)/2.5)); }
  if(moved>0||!p.t)p.t=now; p.x=x; p.y=y; }
function snowFollow(id){ if(!snow.on)return; const p=snow.piles.get(id); if(p)snowSync(p); }
function snowShed(p,dx,dy,frac){ const h=p.h;
  for(let i=0;i<h.length;i++){ const take=h[i]*frac; if(take<.05)continue; h[i]-=take;
    if(i%2===0&&take>.4) snowClump({x:p.x+i*SNOW_BW,y:p.y-h[i]-take*.5,vx:-dx*.12+(Math.random()-.5)*1.6,vy:-Math.max(0,dy)*.05-Math.random()*1.4,m:take*2.2,r:1.6+Math.min(2.6,take*.5)}); }
  p.dirty=true; }
function snowDrop1(p){ snowShed(p,0,0,1); p.cv.remove(); snow.piles.delete(p.id); }
function snowMeltRects(){ const out=[], d=$("#dock"); if(d){const r=d.getBoundingClientRect(); if(r.width)out.push(r);}
  const tb=$("#topbar"); if(tb){const r=tb.getBoundingClientRect(); if(r.top>innerHeight/2)out.push(r);} return out; }
function snowPaint(p){ const g=p.g, D=snow.dpr, W=p.W, h=p.h, base=SNOW_PH-2; p.dirty=false;
  let any=false; for(let i=0;i<h.length;i++) if(h[i]>.35){any=true;break;}
  if(any!==p.shown){ p.shown=any; p.cv.style.display=any?"block":"none"; } p.empty=!any; if(!any)return;
  g.setTransform(D,0,0,D,0,0); g.clearRect(0,0,W,SNOW_PH);
  const pts=[]; for(let i=0;i<h.length;i++){ const x=Math.min(W,i*SNOW_BW), dr=snowDrop(p,i); pts.push([x,base+dr-(h[i]>.35?h[i]+.6:0)]); }
  const shape=dy=>{ g.beginPath(); g.moveTo(0,base+snowDrop(p,0)+1); g.lineTo(pts[0][0],pts[0][1]+dy);
    for(let i=1;i<pts.length-1;i++){ const mx=(pts[i][0]+pts[i+1][0])/2, my=(pts[i][1]+pts[i+1][1])/2+dy; g.quadraticCurveTo(pts[i][0],pts[i][1]+dy,mx,my); }
    const L=pts[pts.length-1]; g.lineTo(L[0],L[1]+dy); g.lineTo(W,base+1); g.lineTo(W,base+3); g.lineTo(0,base+3); g.closePath(); };
  g.shadowColor="rgba(10,20,40,.35)"; g.shadowBlur=4; g.shadowOffsetY=1.5; g.fillStyle="#dfe9fb"; shape(0); g.fill();
  g.shadowColor="transparent"; const gr=g.createLinearGradient(0,base-SNOW_MAX,0,base+2); gr.addColorStop(0,"#ffffff"); gr.addColorStop(.75,"#f4f8ff"); gr.addColorStop(1,"#c9d9f5");
  g.fillStyle=gr; shape(-1.2); g.fill(); }
/* ❄ button / `snow clear`: every cap bursts into a puff that drifts down and melts on the dock */
function snowClear(){ if(!snow.on)return 0; let total=0;
  snow.piles.forEach(p=>{ const h=p.h; for(let i=0;i<h.length;i++){ const v=h[i]; total+=v; if(v>.6&&i%2===0){ const n=Math.min(3,Math.ceil(v/5)); for(let k=0;k<n;k++)snowClump({x:p.x+i*SNOW_BW+Math.random()*SNOW_BW,y:p.y-Math.random()*v,vx:(Math.random()-.5)*3.2,vy:-1.6-Math.random()*2.8,g:.08,m:0,r:1.4+Math.random()*2}); } h[i]=0; } p.dirty=true; });
  if(total>40&&window.Ach)Ach.unlock("snowday"); return total; }
/* cursor: sweep snow sideways along a title bar; flick upward to toss it */
function snowPointer(e){ const mx=e.clientX, my=e.clientY, dx=snow.mx<-900?0:mx-snow.mx, dy=snow.my<-900?0:my-snow.my; snow.mx=mx; snow.my=my; snow.gx=dx; snow.gy=dy;
  if(!snow.on||(!dx&&!dy))return;
  const list=[...snow.piles.values()].filter(p=>!p.empty).sort((a,b)=>(+b.z||0)-(+a.z||0));
  for(const p of list){ if(mx<p.x-12||mx>p.x+p.W+12)continue;
    const i=Math.max(0,Math.min(p.h.length-1,Math.round((mx-p.x)/SNOW_BW))), top=p.y-p.h[i];
    if(my<top-8||my>p.y+14)continue;
    if(snowCovered(mx,p.y+2,p))return;
    const h=p.h, R=3; let carry=0;
    if(dy<-5&&Math.abs(dy)>Math.abs(dx)){ // flick up → toss a spray
      for(let c=i-R-1;c<=i+R+1;c++){ if(c<0||c>=h.length)continue; const t=h[c]*.6; h[c]-=t; carry+=t;
        if(t>.5)snowClump({x:p.x+c*SNOW_BW,y:p.y-h[c]-2,vx:(Math.random()-.5)*2.4+dx*.1,vy:Math.max(-7,dy*.35)-Math.random()*1.5,g:.14,m:t*1.6,r:1.4+Math.min(2.4,t*.4)}); }
      snow.plowed+=carry; p.dirty=true; break; }
    const dir=Math.sign(dx); if(!dir)break;
    const from=Math.max(0,Math.min(h.length-1,Math.round((mx-dx-p.x)/SNOW_BW)));
    const a=Math.min(from,i)-R, b=Math.max(from,i)+R;
    for(let c=a;c<=b;c++){ if(c<0||c>=h.length)continue; const t=h[c]*.72; h[c]-=t; carry+=t; }
    snow.plowed+=carry; const ahead=(dir>0?b:a)+dir;
    for(let k=0;k<3&&carry>.01;k++){ const c=ahead+dir*k, part=k<2?carry*.45:carry;
      if(c>=0&&c<h.length){ h[c]+=part; carry-=part; } else break; }
    if(carry>.3){ const n=Math.min(8,Math.ceil(carry/2.2)); for(let k=0;k<n;k++)snowClump({x:dir>0?p.x+p.W+2:p.x-2,y:p.y-2-Math.random()*5,vx:dir*(1+Math.random()*1.8)+dx*.08,vy:-.6-Math.random(),m:carry/n,r:1.6+Math.random()*1.8}); }
    p.dirty=true; break; }
  if(snow.plowed>220&&window.Ach)Ach.unlock("plow"); }
/* is (x,y) behind a window stacked above pile p? */
function snowCovered(x,y,p){ const z=+p.z||0;
  for(const [,r] of windows){ if(r===p.rec||r.min||(+r.el.style.zIndex||0)<=z||r.el.style.pointerEvents==="none")continue; const w=r.el;
    if(x>=w.offsetLeft&&x<=w.offsetLeft+w.offsetWidth&&y>=w.offsetTop&&y<=w.offsetTop+w.offsetHeight)return true; }
  return false; }
function startSnow(){ if(snow.on)return; const c=$("#snow"); if(!c)return; snow.on=true; c.style.display="block";
  const resize=()=>{snow.dpr=CFG.perf==="ultra"?Math.min(2,devicePixelRatio||1):1;c.width=Math.round(innerWidth*snow.dpr);c.height=Math.round(innerHeight*snow.dpr);snow.piles.forEach(p=>{p.W=0;});}; resize(); snow._resize=resize; addEventListener("resize",resize);
  snow._mm=snowPointer; addEventListener("pointermove",snow._mm,{passive:true});
  const tbBtn=$("#tb-snow"); if(tbBtn)tbBtn.hidden=false;
  snow.flakes=[]; for(let i=0;i<snowTarget();i++)snow.flakes.push(snowNewFlake(true));
  const ctx=c.getContext("2d"); let prev=0;
  function frame(t){ if(!snow.on)return; snow.raf=requestAnimationFrame(frame); step(t); }
  snow._step=step; // one simulation step (used by tests)
  function step(t){
    const dt=Math.max(0,Math.min(2.5,prev?(t-prev)/16.67:1)); prev=Math.max(prev,t); const k=(CFG.reduceMotion?.35:1)*dt, D=snow.dpr;
    snow.t+=dt; snow.wind=Math.sin(snow.t*.004)*.35+Math.sin(snow.t*.0013)*.25;
    // caps: follow their windows; a window that closes / minimises / maximises drops its snow
    const live=new Set();
    windows.forEach((rec,id)=>{ if(snowOk(rec)){ live.add(id); snowSync(snowPile(id,rec)); } });
    snow.piles.forEach((p,id)=>{ if(!live.has(id))snowDrop1(p); });
    const piles=[...snow.piles.values()].sort((a,b)=>(+b.z||0)-(+a.z||0));
    if(--snow.meltT<=0){ snow.melt=snowMeltRects(); snow.meltT=30; }
    // ambient flakes top up to the target count
    let ambient=0; for(const f of snow.flakes) if(!f.clump)ambient++;
    for(let n=snowTarget()-ambient;n>0;n--)snow.flakes.push(snowNewFlake(false));
    let dead=false; const gx=snow.gx, gy=snow.gy; snow.gx*=.8; snow.gy*=.8;
    for(const f of snow.flakes){
      if(f.melt){ f.melt+=.04*k; if(f.melt>=2){ f.dead=dead=true; snow.melted++; if(window.Ach)Ach.bump("melt",1); } continue; }
      if(f.clump){ f.vy=Math.min(6,f.vy+f.g*k); f.vx*=Math.pow(.99,k); f.x+=f.vx*k; f.y+=f.vy*k; }
      else { f.sw+=.02*k; f.x+=(Math.sin(f.sw)*f.amp+snow.wind*(f.r/2.2)+f.vx)*k; f.y+=f.vy*k; f.vx*=Math.pow(.95,k);
        if(snow.mx>-900){ const ddx=f.x-snow.mx, ddy=f.y-snow.my; if(ddx*ddx+ddy*ddy<3600&&(gx||gy)){ f.vx+=gx*.05; f.y+=gy*.03; } } }
      // settle on the highest uncovered cap beneath
      if(f.vy>0){ let landed=false;
        for(const p of piles){ if(p.empty&&f.y<p.y-SNOW_MAX-4)continue; if(f.x<p.x||f.x>=p.x+p.W)continue;
          const i=Math.min(p.h.length-1,((f.x-p.x)/SNOW_BW)|0), top=p.y-p.h[i]+snowDrop(p,i);
          if(f.y>=top-1&&f.y<top+f.vy*k+5){ if(snowCovered(f.x,top+1,p))break;
            // half the flakes fall "in front" of this window, so a window stacked above it but lower on screen still gets snow
            if(f.front&&piles.some(q=>q!==p&&(+q.z||0)>(+p.z||0)&&q.y>p.y&&f.x>=q.x&&f.x<q.x+q.W))continue;
            const add=f.clump?f.m:f.r, h=p.h;
            for(let q=-2;q<=2;q++){ const c=i+q; if(c<0||c>=h.length)continue; h[c]=Math.min(snowCap(p,c),h[c]+add*[.12,.45,1,.45,.12][q+2]*.5); }
            p.dirty=true; f.dead=dead=true; landed=true; break; }
          if(f.y>p.y&&f.y<p.y+p.rec.el.offsetHeight&&!snowCovered(f.x,f.y,p))break; } // passing in front of a window
        if(landed)continue; }
      for(const R of snow.melt){ if(f.x>=R.left&&f.x<=R.right&&f.y>=R.top&&f.y<=R.bottom){ if(f.clump||Math.random()<.5){ f.melt=1; f.y=R.top; } else f.fade=.99; break; } }
      if(f.fade<1){ f.fade-=.06*k; if(f.fade<=0)f.dead=dead=true; }
      else if(!f.melt&&f.y>innerHeight-16)f.fade=.99;
      if(f.y>innerHeight+12||f.x<-60||f.x>innerWidth+60)f.dead=dead=true;
    }
    if(dead)snow.flakes=snow.flakes.filter(f=>!f.dead);
    // caps slump into soft drifts; overhanging snow at the ends tumbles off
    for(const p of piles){ const h=p.h; let ch=p.dirty;
      for(let i=1;i<h.length;i++){ const d=h[i]-h[i-1]; if(d>2.4||d<-2.4){ const m=d*.2; h[i]-=m; h[i-1]+=m; ch=true; } }
      if(h[0]>2.5){ snowClump({x:p.x-1,y:p.y-h[0],vx:-.8-Math.random(),vy:-.2,m:h[0]*.5}); h[0]*=.5; ch=true; }
      const L=h.length-1; if(h[L]>2.5){ snowClump({x:p.x+p.W+1,y:p.y-h[L],vx:.8+Math.random(),vy:-.2,m:h[L]*.5}); h[L]*=.5; ch=true; }
      if(ch)snowPaint(p); }
    // flakes (far ones dimmer = depth), then clumps, then melting droplets
    ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,c.width,c.height); ctx.setTransform(D,0,0,D,0,0);
    for(const [lo,hi,a] of [[0,1.9,.55],[1.9,9,.95]]){ ctx.globalAlpha=a; ctx.fillStyle="#fff"; ctx.beginPath();
      for(const f of snow.flakes){ if(f.clump||f.melt||f.fade<1||f.r<lo||f.r>=hi)continue; ctx.moveTo(f.x+f.r,f.y); ctx.arc(f.x,f.y,f.r,0,6.283); } ctx.fill(); }
    ctx.globalAlpha=1; ctx.fillStyle="#f6f9ff"; ctx.beginPath();
    for(const f of snow.flakes){ if(!f.clump||f.melt||f.fade<1)continue; ctx.moveTo(f.x+f.r,f.y); ctx.arc(f.x,f.y,f.r,0,6.283); } ctx.fill();
    for(const f of snow.flakes){
      if(f.melt){ const m=f.melt-1; ctx.globalAlpha=Math.max(0,1-m); ctx.fillStyle=`rgb(${255-m*110|0},${255-m*40|0},255)`;
        ctx.beginPath(); ctx.ellipse(f.x,f.y+m*4,Math.max(.3,f.r*(1+m*.7)),Math.max(.3,f.r*(1-m*.6)),0,0,6.283); ctx.fill(); }
      else if(f.fade<1&&f.fade>0){ ctx.globalAlpha=f.fade; ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(f.x,f.y,f.r,0,6.283); ctx.fill(); } }
    ctx.globalAlpha=1;
  }
  snow.raf=requestAnimationFrame(frame);
}
function stopSnow(){ if(!snow.on)return; snow.on=false; cancelAnimationFrame(snow.raf);
  removeEventListener("resize",snow._resize); removeEventListener("pointermove",snow._mm);
  const tbBtn=$("#tb-snow"); if(tbBtn)tbBtn.hidden=true;
  snow.piles.forEach(p=>p.cv.remove()); snow.piles.clear(); snow.flakes=[]; const c=$("#snow"); if(c){c.getContext("2d").clearRect(0,0,c.width,c.height);c.style.display="none";} }
/* ---- Christmas decorations (tree + light string) ---- */
function startXmas(){ Xmas.start(); }
function startXmasOld(){ const l=$("#xmas-layer"); if(!l)return; l.classList.add("show");
  l.innerHTML=`<div class="xmas-lights">${Array.from({length:26},(_,i)=>`<span style="--d:${(i%5)*0.25}s;--c:${["#ff5d5d","#ffd34d","#5dff8f","#5db6ff","#d98cff"][i%5]}"></span>`).join("")}</div>
    <div class="xmas-tree" title="Merry Christmas 🎄"><div class="tree-star">★</div><div class="tree-body"></div><div class="tree-trunk"></div>
      ${Array.from({length:7},(_,i)=>`<span class="tree-ball" style="--bx:${[20,70,38,60,25,80,50][i]}%;--by:${[38,46,58,62,72,74,84][i]}%;--bc:${["#ffd34d","#ff5d5d","#5db6ff","#fff","#d98cff","#ffd34d","#5dff8f"][i]}"></span>`).join("")}</div>`;
  startSnow();
}
function stopXmas(){ Xmas.stop(); }

/* ---------------- App registry ---------------- */
const APPS={
  files:   {name:"Files",         icon:"📁", w:720,h:460, build:buildFiles},
  terminal:{name:"Terminal",      icon:"🖥️", w:640,h:400, build:buildTerminal},
  editor:  {name:"Text Editor",   icon:"📝", w:620,h:440, build:buildEditor},
  obsidian:{name:"Obsidian",      icon:"🔮", w:820,h:560, build:buildObsidian},
  kate:    {name:"Kate",          icon:"📘", w:720,h:520, build:buildKate},
  browser: {name:"Nova Browser",  icon:"🌐", w:920,h:580, build:buildBrowser},
  games:   {name:"Game Library",  icon:"🎮", w:880,h:580, build:buildGames},
  weather: {name:"Weather",       icon:"🌤️", w:420,h:600, build:buildWeather},
  settings:{name:"Settings",      icon:"⚙️", w:760,h:520, build:buildSettings},
  calc:    {name:"Calculator",    icon:"🧮", w:300,h:430, build:buildCalc},
  store:   {name:"App Store",     icon:"🛍️", w:780,h:560, build:buildStore},
  about:   {name:"About GodlyOS", icon:"💠", w:560,h:360, build:buildAbout},
};
/* apps that only ever open one window (opening again focuses it) */
const SINGLE_APPS=new Set(["settings","about","trophies","store"]);
const DOCK=["files","terminal","editor","obsidian","kate","browser","games","weather","store","settings","calc","viewer","trophies"];
const DESKTOP_ICONS=null; // every app (see renderDesktop in lumin-extras.js)

/* ---------------- Window manager ---------------- */
let zTop=100, winCounter=0;
const windows=new Map();

function spawn(appId,opts={}){
  const app=APPS[appId]; if(!app)return;
  if(!opts.multi||SINGLE_APPS.has(appId)){ for(const [id,w] of windows){ if(w.app===appId){ if(w.min)restoreWin(id); else focusWin(id); return id; } } }
  const used=new Set([...windows.values()].filter(r=>r.app===appId).map(r=>r.n)); let n=1; while(used.has(n))n++;
  const id="w"+(++winCounter), w=el("div","win liquid acrylic"); w.id=id;
  const vw=innerWidth, vh=innerHeight, tb=Math.max(0,cssPx("--tbar-h",34)), dk=cssPx("--dock-h",72)+14, phone=vw<700;
  let W=Math.min(opts.w||app.w, vw-16), H=Math.min(opts.h||app.h, vh-tb-dk-12), x, y;
  if(phone){ W=vw-12; H=Math.max(220,vh-tb-dk-14); x=6; y=tb+6; }
  else { x=opts.x ?? (vw-W)/2+(winCounter%5)*26-60; y=opts.y ?? tb+Math.max(10,(vh-tb-dk-H)/2+(winCounter%5)*20-40);
    x=Math.max(8,Math.min(x,vw-W-8)); y=Math.max(tb+6,Math.min(y,vh-dk-H)); }
  Object.assign(w.style,{left:x+"px",top:y+"px",width:W+"px",height:H+"px",zIndex:++zTop});
  w.innerHTML=`<div class="win-bar"><div class="traffic"><i class="c" data-act="close"></i><i class="m" data-act="min"></i><i class="x" data-act="max"></i></div>
    <div class="win-title"><span class="gi">${app.icon}</span>${app.name}${n>1?` <span class="win-n">${n}</span>`:""}</div>${SINGLE_APPS.has(appId)?"":`<button class="win-new" title="New ${escapeHtml(app.name)} window" aria-label="New ${escapeHtml(app.name)} window">+</button>`}</div>
    <div class="win-body"></div>
    <div class="resize-h rh-e"></div><div class="resize-h rh-s"></div><div class="resize-h rh-se"></div><div class="resize-h rh-w"></div><div class="resize-h rh-n"></div>`;
  $("#windows").appendChild(w); Glass.attach(w,"window");
  const rec={el:w,app:appId,min:false,max:false,prev:null,opts,n}; windows.set(id,rec);
  const nb=$(".win-new",w); if(nb){ nb.onclick=e=>{ e.stopPropagation(); const r0=w.getBoundingClientRect(); spawn(appId,{multi:true,x:r0.left+28,y:r0.top+28}); }; nb.addEventListener("pointerdown",e=>e.stopPropagation()); }
  try{ app.build($(".win-body",w),{id,win:w,rec}); }catch(e){ $(".win-body",w).innerHTML="<div class='pad'>App error: "+e.message+"</div>"; console.error(e);}
  $$(".traffic i",w).forEach(d=>d.onclick=e=>{e.stopPropagation();const a=d.dataset.act;a==="close"?closeWin(id):a==="min"?minimizeWin(id):toggleMax(id);});
  $(".win-bar",w).addEventListener("dblclick",e=>{if(!e.target.closest(".traffic,.win-new"))toggleMax(id);});
  makeDraggable(id); makeResizable(id);
  w.addEventListener("mousedown",()=>focusWin(id));
  // OPEN animation
  const open=CFG.openAnim;
  if(open==="flip"){w.style.transform="perspective(900px) rotateX(-18deg) scale(.9)";}
  else if(open==="fade"){w.style.transform="scale(1)";}
  else if(open==="genie"){const d=dockRectFor(appId);w.style.transformOrigin="center bottom";w.style.transform="translateY(40vh) scale(.1,.4)";}
  else {w.style.transform="scale(.9)";} // pop
  requestAnimationFrame(()=>{w.classList.add("open");w.style.transform="";focusWin(id);});
  markDock(); if(typeof onSpawn==="function")try{onSpawn(appId,id);}catch(e){} return id;
}
function dockRectFor(appId){ const d=$(`.dapp[data-app="${appId}"]`); return d?d.getBoundingClientRect():{left:innerWidth/2,top:innerHeight-40,width:46,height:46}; }
function focusWin(id){ const r=windows.get(id); if(!r)return;
  const was=[...windows.values()].find(w=>w.el.classList.contains("focused"));
  windows.forEach(w=>w.el.classList.remove("focused")); r.el.classList.add("focused"); r.el.style.zIndex=++zTop;
  if(was!==r&&typeof Glass!=="undefined"&&Glass.refocus)Glass.refocus();
  $("#tb-appname").textContent=APPS[r.app].name; }
function closeWin(id){ const r=windows.get(id); if(!r)return; if(r.stopSpring)r.stopSpring();
  r.el.classList.remove("open"); r.el.style.pointerEvents="none"; markDock(); if(r.onclose)try{r.onclose();}catch(e){}
  setTimeout(()=>{Glass.detach(r.el);r.el.remove();windows.delete(id);markDock();
    const last=[...windows.values()].filter(w=>!w.min).sort((a,b)=>b.el.style.zIndex-a.el.style.zIndex)[0];
    $("#tb-appname").textContent=last?APPS[last.app].name:"GodlyOS";},260*(100/CFG.speed));
}
/* --- Genie / selectable minimize --- */
function minimizeWin(id){
  const r=windows.get(id); if(!r||r.min)return; if(r.stopSpring)r.stopSpring();
  const dr=dockRectFor(r.app), wr=r.el.getBoundingClientRect();
  const dx=(dr.left+dr.width/2)-(wr.left+wr.width/2), dy=(dr.top+dr.height/2)-(wr.top+wr.height/2);
  // genie is slower + uses a smooth (non-bouncy) ease so the suck reads cleanly
  const slow=CFG.minAnim==="genie"?1.15:(CFG.minAnim==="vacuum"?0.75:0.6);
  const dur=slow*(100/CFG.speed);
  const ease=CFG.minAnim==="genie"?"cubic-bezier(.45,.03,.25,1)":"var(--u-ease)";
  r.el.style.transition=`transform ${dur}s ${ease}, opacity ${dur*0.9}s cubic-bezier(.5,0,.75,.3)`;
  r.el.style.transformOrigin=`${(dr.left+dr.width/2)-wr.left}px ${wr.height}px`;
  let tf;
  switch(CFG.minAnim){
    case"genie":  tf=`translate(${dx}px,${dy}px) scale(.045,.44) skewX(5deg)`; break;
    case"vacuum": tf=`translate(${dx}px,${dy}px) scale(.02) rotate(300deg)`; break;
    case"pop":    tf=`scale(.1)`; break;
    case"slide":  tf=`translateY(120vh) scale(.6)`; break;
    default:      tf=`translate(${dx}px,${dy}px) scale(.08)`; // suck
  }
  requestAnimationFrame(()=>{r.el.style.transform=tf;r.el.style.opacity="0";});
  r.min=true;
  setTimeout(()=>{if(r.min)r.el.style.visibility="hidden";},dur*1000);
  markDock();
  const last=[...windows.values()].filter(w=>!w.min).sort((a,b)=>b.el.style.zIndex-a.el.style.zIndex)[0];
  $("#tb-appname").textContent=last?APPS[last.app].name:"GodlyOS";
}
function restoreWin(id){
  const r=windows.get(id); if(!r)return;
  r.el.style.visibility=""; r.min=false;
  requestAnimationFrame(()=>{r.el.style.transform="";r.el.style.opacity="1";});
  setTimeout(()=>focusWin(id),20);
  markDock();
}
function toggleMax(id){ const r=windows.get(id); if(!r)return; if(r.stopSpring)r.stopSpring(); r.el.style.transform="";
  if(r.max){Object.assign(r.el.style,r.prev);r.el.classList.remove("max");r.max=false;}
  else{r.prev={left:r.el.style.left,top:r.el.style.top,width:r.el.style.width,height:r.el.style.height};
    Object.assign(r.el.style,{left:"0px",top:"var(--tbar-h)",width:"100%",height:"calc(100% - var(--tbar-h) - var(--dock-h) - 8px)"});
    r.el.classList.add("max");r.max=true;}
}
/* Spring-physics drag: position follows the pointer exactly (rAF-batched), while a
   damped spring drives a gentle pendulum tilt + lift from low-pass-filtered velocity.
   No per-event transforms → no shake; spring settles smoothly after release. */
function cssPx(name,fb){ const v=parseFloat(getComputedStyle(document.body).getPropertyValue(name)); return isNaN(v)?fb:v; }
function makeDraggable(id){
  const r=windows.get(id), w=r.el, bar=$(".win-bar",w), ghost=$("#snap-ghost");
  let drag=false,snapZone=null,sx=0,sy=0,ox=0,oy=0,px=0,py=0,lastX=0,lastT=0,vx=0,raf=0,prevT=0;
  let rot=0,rotV=0,lift=0,liftV=0; // spring states
  const K=170, C=2*Math.sqrt(170)*0.62; // stiffness, damping (≈0.62 of critical → one soft overshoot)
  function frame(t){
    const dt=Math.min(0.033,(t-(prevT||t))/1000)||0.016; prevT=t;
    if(drag){ const tb=cssPx("--tbar-h",34);
      w.style.left=(ox+px-sx)+"px"; w.style.top=Math.max(tb,oy+py-sy)+"px";
      // low-pass velocity (px/s) so jitter in pointer events never reaches the transform
      const inst=(px-lastX)/Math.max(dt,0.001); lastX=px; vx+=(inst-vx)*(1-Math.exp(-dt*10)); if(Math.abs(vx)>2600&&window.Ach)Ach.unlock("wobble"); }
    else vx*=Math.exp(-dt*12);
    const jig=CFG.jiggle&&!CFG.reduceMotion;
    const tRot=jig&&drag?Math.max(-6,Math.min(6,vx*0.0045)):0, tLift=jig&&drag?1:0;
    rotV+=(K*(tRot-rot)-C*rotV)*dt; rot+=rotV*dt;
    liftV+=(K*(tLift-lift)-C*liftV)*dt; lift+=liftV*dt;
    if(jig) w.style.transform=`rotate(${rot.toFixed(3)}deg) scale(${(1+lift*0.012).toFixed(4)})`;
    if(typeof snowFollow==="function")snowFollow(id);
    const settled=!drag&&Math.abs(rot)<0.01&&Math.abs(rotV)<0.01&&Math.abs(lift)<0.002&&Math.abs(liftV)<0.01;
    if(settled){ w.style.transform=""; w.classList.remove("springing"); raf=0; prevT=0; return; }
    raf=requestAnimationFrame(frame);
  }
  r.stopSpring=()=>{ if(raf)cancelAnimationFrame(raf); raf=0; prevT=0; drag=false; rot=rotV=lift=liftV=vx=0; w.classList.remove("springing","dragging"); Glass.resume(w); };
  bar.addEventListener("pointerdown",e=>{ if(e.button!==0||e.target.closest(".traffic"))return; if(r.max)toggleMax(id);
    drag=true; sx=px=lastX=e.clientX; sy=py=e.clientY; ox=w.offsetLeft; oy=w.offsetTop; vx=0;
    const b=w.getBoundingClientRect(); w.style.transformOrigin=`${e.clientX-b.left}px ${e.clientY-b.top}px`; // pivot at the grab point
    focusWin(id); w.classList.add("dragging","springing"); document.body.style.cursor="grabbing"; Glass.pause(w);
    try{bar.setPointerCapture(e.pointerId);}catch(_){}
    if(!raf){prevT=0;raf=requestAnimationFrame(frame);} });
  bar.addEventListener("pointermove",e=>{ if(!drag)return; px=e.clientX; py=e.clientY;
    snapZone=null; const m=14, tb=cssPx("--tbar-h",34);
    if(e.clientX<m)snapZone="left";else if(e.clientX>innerWidth-m)snapZone="right";else if(e.clientY<tb+12)snapZone="max";
    if(snapZone)showGhost(snapZone);else ghost.classList.remove("show"); });
  const end=()=>{ if(!drag)return; drag=false; w.classList.remove("dragging"); Glass.resume(w); document.body.style.cursor=""; ghost.classList.remove("show");
    if(snapZone){ r.stopSpring(); w.style.transform=""; applySnap(id,snapZone); snapZone=null; if(window.Ach)Ach.unlock("snap"); } };
  bar.addEventListener("pointerup",end); bar.addEventListener("pointercancel",end);
}
function showGhost(zone){ const g=$("#snap-ghost"),tb=cssPx("--tbar-h",34),dk=cssPx("--dock-h",72)+8;
  let s={left:0,top:tb,width:innerWidth,height:innerHeight-tb-dk};
  if(zone==="left")s={left:0,top:tb,width:innerWidth/2,height:innerHeight-tb-dk};
  if(zone==="right")s={left:innerWidth/2,top:tb,width:innerWidth/2,height:innerHeight-tb-dk};
  Object.assign(g.style,{left:s.left+"px",top:s.top+"px",width:s.width+"px",height:s.height+"px"});g.classList.add("show"); }
function applySnap(id,zone){ const r=windows.get(id),tb=cssPx("--tbar-h",34),dk=cssPx("--dock-h",72)+8;
  if(zone==="max"){toggleMax(id);return;}
  r.prev={left:r.el.style.left,top:r.el.style.top,width:r.el.style.width,height:r.el.style.height};
  let s=zone==="left"?{left:0,top:tb,width:innerWidth/2,height:innerHeight-tb-dk}:{left:innerWidth/2,top:tb,width:innerWidth/2,height:innerHeight-tb-dk};
  Object.assign(r.el.style,{left:s.left+"px",top:s.top+"px",width:s.width+"px",height:s.height+"px"}); }
function makeResizable(id){ const r=windows.get(id), handles={".rh-e":"e",".rh-s":"s",".rh-se":"se",".rh-w":"w",".rh-n":"n"};
  for(const sel in handles){ const h=$(sel,r.el),dir=handles[sel]; let sx,sy,ow,oh,ol,ot,res=false;
    h.addEventListener("pointerdown",e=>{ if(e.button!==0)return; e.stopPropagation();e.preventDefault();res=true;sx=e.clientX;sy=e.clientY;ow=r.el.offsetWidth;oh=r.el.offsetHeight;ol=r.el.offsetLeft;ot=r.el.offsetTop;focusWin(id);r.el.classList.add("dragging");Glass.pause(r.el);try{h.setPointerCapture(e.pointerId);}catch(_){}});
    h.addEventListener("pointermove",e=>{ if(!res)return; const dx=e.clientX-sx,dy=e.clientY-sy;
      if(dir.includes("e"))r.el.style.width=Math.max(260,ow+dx)+"px";
      if(dir.includes("s"))r.el.style.height=Math.max(170,oh+dy)+"px";
      if(dir.includes("w")){const nw=Math.max(260,ow-dx);r.el.style.width=nw+"px";r.el.style.left=ol+(ow-nw)+"px";}
      if(dir.includes("n")){const tb=Math.max(0,cssPx("--tbar-h",34));const nh=Math.max(170,Math.min(oh-dy,ot+oh-tb));r.el.style.height=nh+"px";r.el.style.top=ot+(oh-nh)+"px";} });
    const stop=()=>{if(!res)return;res=false;r.el.classList.remove("dragging");Glass.resume(r.el);};
    h.addEventListener("pointerup",stop); h.addEventListener("pointercancel",stop);
  }
}

/* ---------------- Chrome (dock / icons / launcher) ---------------- */
function buildChrome(){
  const dock=$("#dock"); dock.className="acrylic liquid"; Glass.attach(dock,"dock"); Glass.attach($("#powermenu"),"menu");
  DOCK.forEach(id=>{const a=APPS[id]; if(!a)return; const d=el("button","dapp",`${a.icon}<span class="run"></span><span class="lbl">${a.name}</span>`);d.dataset.app=id;d.setAttribute("aria-label",a.name);d.onclick=e=>{ if(e.shiftKey&&!SINGLE_APPS.has(id))spawn(id,{multi:true}); else toggleApp(id); };
    d.addEventListener("auxclick",e=>{ if(e.button===1){ e.preventDefault(); spawn(id,{multi:true}); } });
    d.addEventListener("contextmenu",e=>{ e.preventDefault(); if(typeof dockMenu==="function")dockMenu(id,d); });
    dock.appendChild(d);});
  if(typeof renderDesktop==="function")renderDesktop();
  else { const di=$("#desktop-icons"); Object.keys(APPS).forEach(id=>{const a=APPS[id];const d=el("div","dicon",`<div class="gi">${a.icon}</div><span>${a.name}</span>`);d.ondblclick=()=>spawn(id);di.appendChild(d);}); }
  const lg=$("#lgrid"); Object.keys(APPS).forEach(id=>{const a=APPS[id];const l=el("button","lapp",`<div class="gi">${a.icon}</div><span>${a.name}</span>`);l.dataset.name=a.name.toLowerCase();l.onclick=()=>{spawn(id,{multi:true});toggleLauncher(false);};lg.appendChild(l);});
}
function toggleApp(id){ // dock click on an app with windows: bring them all forward; if it is already in front, minimise them all
  const mine=[...windows.entries()].filter(([,w])=>w.app===id); if(!mine.length){ spawn(id); return; }
  const top=[...windows.values()].filter(w=>!w.min).sort((a,b)=>b.el.style.zIndex-a.el.style.zIndex)[0];
  if(top&&top.app===id){ mine.forEach(([wid,w])=>{ if(!w.min)minimizeWin(wid); }); return; }
  mine.sort((a,b)=>(+a[1].el.style.zIndex||0)-(+b[1].el.style.zIndex||0)).forEach(([wid,w])=>{ if(w.min)restoreWin(wid); else focusWin(wid); });
}
function markDock(){ const cnt={}; windows.forEach(w=>{ if(w.el.style.pointerEvents!=="none")cnt[w.app]=(cnt[w.app]||0)+1; });
  $$(".dapp").forEach(d=>{ const n=cnt[d.dataset.app]||0; d.classList.toggle("running",n>0); d.classList.toggle("multi",n>1); }); }
function toggleLauncher(force){ const l=$("#launcher"),show=force??!l.classList.contains("show"); l.classList.toggle("show",show);
  if(show){$("#launch-search").value="";filterLauncher("");setTimeout(()=>$("#launch-search").focus(),120);} }
function filterLauncher(q){ $$(".lapp").forEach(a=>a.style.display=a.dataset.name.includes(q.toLowerCase())?"":"none"); }

/* ==================================================================
   VIRTUAL FILESYSTEM
   ================================================================== */
const FS={
  "/":{type:"dir",children:["home","etc","usr","var","boot"]},
  "/home":{type:"dir",children:["god"]},
  "/home/god":{type:"dir",children:["Desktop","Documents","Downloads","Pictures","Music","welcome.txt","notes.md",".bashrc"]},
  "/home/god/Desktop":{type:"dir",children:[]},
  "/home/god/Documents":{type:"dir",children:["resume.txt","ideas.md"]},
  "/home/god/Downloads":{type:"dir",children:["godlyos.iso"]},
  "/home/god/Pictures":{type:"dir",children:["wallpaper.png","selfie.jpg"]},
  "/home/god/Music":{type:"dir",children:["track01.flac"]},
  "/home/god/welcome.txt":{type:"file",content:"Welcome to GodlyOS!\n\nLiquid-glass, Linux-styled, 100% in your browser.\nOpen Terminal → type `help`. Open Settings → Personalize to tune\nblur, bounciness, speed, and pick your minimize animation.\n"},
  "/home/god/notes.md":{type:"file",content:"# Notes\n- [x] Boot GodlyOS\n- [ ] Crank the bounce slider\n- [ ] Beat my 2048 score\n- [ ] Host on jsDelivr\n"},
  "/home/god/.bashrc":{type:"file",content:"export PS1='god@godlyos:\\w$ '\nalias ll='ls -la'\nneofetch\n"},
  "/home/god/Documents/resume.txt":{type:"file",content:"Builder of radiant things.\n"},
  "/home/god/Documents/ideas.md":{type:"file",content:"# Ideas\n1. A web OS dripping in liquid glass.\n2. ...done.\n"},
};
function fileIcon(n){if(n.endsWith(".txt")||n.endsWith(".md"))return"📄";if(n.endsWith(".png")||n.endsWith(".jpg"))return"🖼️";if(n.endsWith(".flac")||n.endsWith(".mp3"))return"🎵";if(n.endsWith(".iso"))return"💿";if(n.startsWith("."))return"⚙️";return"📄";}
function escapeHtml(s){return String(s).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));}

/* ----- Files ----- */
function buildFiles(body){
  let cwd="/home/god";
  const places=[["🏠","Home","/home/god"],["🖥️","Desktop","/home/god/Desktop"],["📄","Documents","/home/god/Documents"],["⬇️","Downloads","/home/god/Downloads"],["🖼️","Pictures","/home/god/Pictures"],["🎵","Music","/home/god/Music"],["💻","Computer","/"]];
  body.innerHTML=`<div class="files-wrap"><div class="files-side">${places.map(p=>`<div class="pl" data-p="${p[2]}">${p[0]} ${p[1]}</div>`).join("")}</div><div class="files-main"><div class="files-path" id="fpath"></div><div class="fgrid" id="fgrid"></div></div></div>`;
  function render(){const node=FS[cwd];$("#fpath",body).innerHTML="📂 "+cwd.replace("/home/god","~");
    $$(".pl",body).forEach(p=>p.classList.toggle("active",p.dataset.p===cwd));
    const g=$("#fgrid",body);g.innerHTML="";
    if(cwd!=="/"){const up=el("div","fitem",`<div class="gi">↩️</div><span>..</span>`);up.ondblclick=()=>{cwd=cwd.split("/").slice(0,-1).join("/")||"/";render();};g.appendChild(up);}
    (node?.children||[]).forEach(name=>{const full=(cwd==="/"?"":cwd)+"/"+name,child=FS[full],isdir=child?.type==="dir";
      const it=el("div","fitem",`<div class="gi">${isdir?"📁":fileIcon(name)}</div><span>${name}</span>`);
      it.ondblclick=()=>{if(isdir){cwd=full;render();}else if(child?.type==="file"){openFileInEditor(full);}};g.appendChild(it);});}
  $$(".pl",body).forEach(p=>p.onclick=()=>{cwd=p.dataset.p;render();}); render();
}
/* ----- Editor ----- */
let activeEditor=null;
function buildEditor(body,ctx){body.innerHTML=`<textarea class="editor-ta" spellcheck="false" placeholder="Start typing…"></textarea>`;const ed={ta:$(".editor-ta",body),path:null};activeEditor=ed;if(ctx&&ctx.rec)ctx.rec.editor=ed;
  ed.ta.addEventListener("focus",()=>{activeEditor=ed;});}
function editorWindowFor(path){
  for(const [id,r] of windows) if(r.app==="editor"&&r.editor&&r.editor.path===path&&r.el.style.pointerEvents!=="none"){ if(r.min)restoreWin(id); else focusWin(id); return id; }
  for(const [id,r] of windows) if(r.app==="editor"&&r.editor&&!r.editor.path&&!r.editor.ta.value&&r.el.style.pointerEvents!=="none"){ if(r.min)restoreWin(id); else focusWin(id); return id; }
  return spawn("editor",{multi:true}); }
function openFileInEditor(path){ const id=editorWindowFor(path); openInEditor(path,id); return id; }
function openInEditor(path,id){const r=id&&windows.get(id), ed=(r&&r.editor)||activeEditor; if(!ed)return; activeEditor=ed; const f=FS[path];ed.ta.value=f?.content||"";ed.path=path;
  const w=ed.ta.closest(".win");if(w)$(".win-title",w).innerHTML=`<span class="gi">📝</span>${escapeHtml(path.split("/").pop())}`;
  ed.ta.oninput=()=>{if(FS[path]){FS[path].content=ed.ta.value;FS[path].size=ed.ta.value.length;FS[path].mtime=Date.now();if(window.FSX)FSX.dirty(false);}};}

/* ----- Obsidian (markdown vault) ----- */
const VAULT_SEED={
  "Welcome.md":"# Welcome to your vault 🔮\n\nThis is **Obsidian** for GodlyOS — a local markdown vault.\n\n- Notes save to your browser automatically\n- Click **Preview** to render\n- Use `[[Note name]]` to link notes\n\n> Everything here is yours and stays on this device.\n",
  "Tasks.md":"# Tasks\n\n- [x] Install GodlyOS\n- [ ] Tune the liquid glass\n- [ ] Beat my 2048 high score\n- [ ] Write something in [[Ideas]]\n",
  "Ideas.md":"# Ideas\n\n1. A web OS dripping in liquid glass\n2. A vault that syncs with the stars\n3. ...\n",
};
function loadVault(){ try{const v=JSON.parse(localStorage.getItem("lumin-vault")||"null"); if(v&&Object.keys(v).length)return v;}catch(e){} return {...VAULT_SEED}; }
function saveObsVault(v){ localStorage.setItem("lumin-vault",JSON.stringify(v)); }
function mdToHtml(md){
  const esc=s=>s.replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
  let h=esc(md);
  h=h.replace(/```([\s\S]*?)```/g,(m,c)=>`<pre>${c.replace(/^\n/,"")}</pre>`);
  h=h.replace(/^###### (.*)$/gm,"<h6>$1</h6>").replace(/^##### (.*)$/gm,"<h5>$1</h5>").replace(/^#### (.*)$/gm,"<h4>$1</h4>").replace(/^### (.*)$/gm,"<h3>$1</h3>").replace(/^## (.*)$/gm,"<h2>$1</h2>").replace(/^# (.*)$/gm,"<h1>$1</h1>");
  h=h.replace(/^&gt; (.*)$/gm,"<blockquote>$1</blockquote>");
  h=h.replace(/^\s*[-*] \[x\] (.*)$/gim,'<div class="mdtask done">☑ $1</div>').replace(/^\s*[-*] \[ \] (.*)$/gim,'<div class="mdtask">☐ $1</div>');
  h=h.replace(/^\s*[-*] (.*)$/gm,"<li>$1</li>").replace(/(<li>[\s\S]*?<\/li>)(?!\s*<li>)/g,"<ul>$1</ul>");
  h=h.replace(/^\s*\d+\. (.*)$/gm,"<oli>$1</oli>").replace(/(<oli>[\s\S]*?<\/oli>)(?!\s*<oli>)/g,m=>"<ol>"+m.replace(/<\/?oli>/g,x=>x==="<oli>"?"<li>":"</li>")+"</ol>");
  h=h.replace(/^---$/gm,"<hr>");
  h=h.replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/(^|[^*])\*([^*]+?)\*/g,"$1<i>$2</i>").replace(/`([^`]+?)`/g,"<code>$1</code>");
  h=h.replace(/\[\[([^\]]+?)\]\]/g,'<a class="wlink">$1</a>').replace(/\[([^\]]+?)\]\(([^)]+?)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>');
  h=h.split(/\n{2,}/).map(b=>/^\s*<(h\d|ul|ol|pre|blockquote|hr|div)/.test(b.trim())?b:(b.trim()?`<p>${b.replace(/\n/g,"<br>")}</p>`:"")).join("\n");
  return h;
}
function buildObsidian(body){
  let vault=loadVault(), cur=Object.keys(vault)[0]||"Welcome.md", mode="edit";
  body.innerHTML=`<div class="obs">
    <div class="obs-side"><div class="obs-side-top"><b>🔮 Vault</b><button class="obs-new" id="obs-new" title="New note">＋</button></div><div class="obs-list" id="obs-list"></div></div>
    <div class="obs-main"><div class="obs-bar"><span class="obs-name" id="obs-name"></span><div style="flex:1"></div><div class="seg" id="obs-mode"><button data-v="edit" class="on">✎ Edit</button><button data-v="prev">👁 Preview</button></div><button class="btn" id="obs-del" style="padding:5px 10px">🗑</button></div>
      <textarea class="obs-ta" id="obs-ta" spellcheck="false"></textarea><div class="obs-prev md" id="obs-prev" style="display:none"></div></div></div>`;
  const list=$("#obs-list",body),ta=$("#obs-ta",body),prev=$("#obs-prev",body),name=$("#obs-name",body);
  function renderList(){ list.innerHTML=""; Object.keys(vault).forEach(n=>{const it=el("div","obs-item"+(n===cur?" on":""),`📄 ${n.replace(/\.md$/,"")}`);it.onclick=()=>{cur=n;open();};list.appendChild(it);}); }
  function open(){ name.textContent=cur.replace(/\.md$/,""); ta.value=vault[cur]||""; if(mode==="prev"){prev.innerHTML=mdToHtml(ta.value);prev.style.display="";ta.style.display="none";}else{prev.style.display="none";ta.style.display="";} renderList(); bindWlinks(); }
  function bindWlinks(){ $$(".wlink",prev).forEach(a=>a.onclick=()=>{const t=a.textContent.trim();const key=Object.keys(vault).find(k=>k.replace(/\.md$/,"").toLowerCase()===t.toLowerCase());if(key){cur=key;open();}else{vault[t+".md"]="# "+t+"\n";saveObsVault(vault);cur=t+".md";open();}}); }
  ta.oninput=()=>{vault[cur]=ta.value;saveObsVault(vault);};
  $("#obs-mode",body).querySelectorAll("button").forEach(b=>b.onclick=()=>{mode=b.dataset.v;$("#obs-mode",body).querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));open();});
  $("#obs-new",body).onclick=()=>{let i=1,n;do{n="Untitled "+(i++)+".md";}while(vault[n]);vault[n]="# Untitled\n";saveObsVault(vault);cur=n;mode="edit";$("#obs-mode",body).querySelectorAll("button").forEach(x=>x.classList.toggle("on",x.dataset.v==="edit"));open();ta.focus();};
  $("#obs-del",body).onclick=()=>{if(Object.keys(vault).length<=1){toast("Keep at least one note");return;}delete vault[cur];saveObsVault(vault);cur=Object.keys(vault)[0];open();toast("Note deleted");};
  open();
}
/* ----- Kate (code editor) ----- */
const KATE_SEED={
  "hello.py":'# Kate — GodlyOS code editor\nfor i in range(3):\n    print(f"Hello from GodlyOS {i}")\n',
  "style.css":".liquid {\n  backdrop-filter: blur(22px) saturate(1.7);\n  border-radius: 18px;\n}\n",
  "app.js":'const greet = (name) => `Hi, ${name}`;\nconsole.log(greet("GodlyOS"));\n',
};
function loadKate(){ try{const v=JSON.parse(localStorage.getItem("lumin-kate")||"null"); if(v&&Object.keys(v).length)return v;}catch(e){} return {...KATE_SEED}; }
function lang(n){const e=n.split(".").pop();return {py:"Python",js:"JavaScript",css:"CSS",html:"HTML",md:"Markdown",json:"JSON",txt:"Text",sh:"Shell"}[e]||"Text";}
function buildKate(body){
  let files=loadKate(), cur=Object.keys(files)[0]||"hello.py";
  body.innerHTML=`<div class="kate">
    <div class="kate-side"><div class="obs-side-top"><b>📘 Files</b><button class="obs-new" id="kate-new" title="New file">＋</button></div><div class="kate-list" id="kate-list"></div></div>
    <div class="kate-main"><div class="kate-tabs" id="kate-tabs"></div>
      <div class="kate-edit"><div class="kate-gutter" id="kate-gutter"></div><textarea class="kate-ta" id="kate-ta" spellcheck="false" wrap="off"></textarea></div>
      <div class="kate-status"><span id="kate-lang"></span><div style="flex:1"></div><span id="kate-pos">Ln 1, Col 1</span><span id="kate-saved" style="color:var(--ok);margin-left:12px">● saved</span></div></div></div>`;
  const list=$("#kate-list",body),ta=$("#kate-ta",body),gutter=$("#kate-gutter",body),tabs=$("#kate-tabs",body);
  function gut(){const n=ta.value.split("\n").length;gutter.innerHTML=Array.from({length:n},(_,i)=>i+1).join("<br>");gutter.scrollTop=ta.scrollTop;}
  function renderList(){list.innerHTML="";Object.keys(files).forEach(f=>{const it=el("div","obs-item"+(f===cur?" on":""),`${f.endsWith(".py")?"🐍":f.endsWith(".js")?"📜":f.endsWith(".css")?"🎨":"📄"} ${f}`);it.onclick=()=>{cur=f;open();};list.appendChild(it);});}
  function renderTabs(){tabs.innerHTML="";const t=el("div","kate-tab on",`${cur} <span class="x">✕</span>`);t.querySelector(".x").onclick=e=>{e.stopPropagation();if(Object.keys(files).length>1){delete files[cur];localStorage.setItem("lumin-kate",JSON.stringify(files));cur=Object.keys(files)[0];open();}};tabs.appendChild(t);}
  function open(){ta.value=files[cur]||"";$("#kate-lang",body).textContent=lang(cur);gut();renderList();renderTabs();}
  ta.oninput=()=>{files[cur]=ta.value;localStorage.setItem("lumin-kate",JSON.stringify(files));gut();$("#kate-saved",body).textContent="● saved";};
  ta.onscroll=()=>gutter.scrollTop=ta.scrollTop;
  ta.onkeydown=e=>{if(e.key==="Tab"){e.preventDefault();const s=ta.selectionStart;ta.value=ta.value.slice(0,s)+"    "+ta.value.slice(ta.selectionEnd);ta.selectionStart=ta.selectionEnd=s+4;ta.oninput();}};
  const pos=()=>{const s=ta.value.slice(0,ta.selectionStart).split("\n");$("#kate-pos",body).textContent=`Ln ${s.length}, Col ${s[s.length-1].length+1}`;};
  ta.addEventListener("keyup",pos);ta.addEventListener("click",pos);
  $("#kate-new",body).onclick=()=>{let i=1,n;do{n="untitled"+(i++)+".txt";}while(files[n]);files[n]="";localStorage.setItem("lumin-kate",JSON.stringify(files));cur=n;open();ta.focus();};
  open();
}

/* ----- Terminal ----- */
function buildTerminal(body,ctx){
  body.innerHTML=`<div class="term" id="term"></div>`; const term=$("#term",body); const oc=ctx&&ctx.rec&&ctx.rec.opts&&ctx.rec.opts.cwd; let cwd=(oc&&FS[oc]&&FS[oc].type==="dir")?oc:"/home/god";
  const PS=()=>`<span class="pr">god@godlyos</span><span class="dim">:</span><span class="pr2">${cwd.replace("/home/god","~")}</span><span class="dim">$</span> `;
  const history=[];let hi=0;
  // output always lands above the live prompt, so async output (matrix, ping, sl…) never appears under it
  const addLine=d=>{const last=term.lastElementChild; if(last&&last.classList.contains("term-in")&&last.querySelector("input"))term.insertBefore(d,last); else term.appendChild(d); term.scrollTop=term.scrollHeight; return d;};
  const print=h=>addLine(el("div","line",h));
  function prompt(){const l=el("div","term-in",`${PS()}<input autocomplete="off" spellcheck="false"/>`);term.appendChild(l);const inp=$("input",l);inp.focus();term.onclick=()=>inp.focus();
    inp.addEventListener("keydown",e=>{ if(e.key==="Enter"){const cmd=inp.value;l.innerHTML=PS()+escapeHtml(cmd);if(cmd.trim()){history.push(cmd);hi=history.length;}run(cmd);prompt();}
      else if(e.key==="ArrowUp"){if(hi>0){hi--;inp.value=history[hi]||"";}e.preventDefault();}
      else if(e.key==="ArrowDown"){if(hi<history.length-1){hi++;inp.value=history[hi]||"";}else{hi=history.length;inp.value="";}e.preventDefault();}
      else if(e.key==="Tab"){e.preventDefault();const node=FS[cwd],parts=inp.value.split(" "),frag=parts.pop();const m=(node?.children||[]).filter(c=>c.startsWith(frag));if(m.length===1){parts.push(m[0]);inp.value=parts.join(" ");}} });}
  function resolve(p){if(!p)return cwd;if(p==="~")return"/home/god";if(p.startsWith("~"))p="/home/god"+p.slice(1);
    let base=p.startsWith("/")?[]:cwd.split("/").filter(Boolean);p.split("/").forEach(seg=>{if(seg===""||seg===".")return;if(seg===".."){base.pop();}else base.push(seg);});return"/"+base.join("/");}
  const api={print,add:addLine,term,body,resolve:p=>resolve(p),history,getCwd:()=>cwd,setCwd:d=>{cwd=d;},close:()=>{const w=body.closest(".win");if(w)closeWin(w.id);}};
  function run(raw){const line=raw.trim();if(!line)return;const [cmd,...args]=line.split(/\s+/);
    if(typeof termHook==="function"){ try{ if(termHook(cmd,args,api,line))return; }catch(e){ print(`<span class="er">${escapeHtml(e.message)}</span>`); return; } }
    switch(cmd){
    case"help":print(`<span class="ok">GodlyOS shell — commands</span>
  <b>ls</b> <b>cd</b> <b>cat</b> <b>pwd</b> <b>echo</b> <b>whoami</b> <b>date</b> <b>uname</b> <b>clear</b>
  <b>mkdir</b> <b>touch</b> <b>neofetch</b>  <b>open</b> &lt;app&gt;  <b>theme</b> &lt;name&gt;
  <b>set</b> &lt;blur|bounce|speed|glass&gt; &lt;0-100&gt;   <b>battery</b>   <b>weather</b>
  apps: files terminal editor browser games weather settings calc store about`);break;
    case"ls":{const d=resolve(args.find(a=>!a.startsWith("-")));const node=FS[d];if(!node){print(`<span class="er">ls: ${d}: No such file</span>`);break;}if(node.type==="file"){print(d.split("/").pop());break;}
      const long=args.some(a=>/^-.*l/.test(a));if(long)print(node.children.map(c=>{const f=FS[(d==="/"?"":d)+"/"+c];return`${f?.type==="dir"?"drwxr-xr-x":"-rw-r--r--"}  lumin  ${f?.type==="dir"?"4096":(f?.content?.length||0)}  ${c}`;}).join("\n")||"(empty)");
      else print(node.children.map(c=>FS[(d==="/"?"":d)+"/"+c]?.type==="dir"?`<span class="pr2">${c}/</span>`:c).join("   ")||"<span class=dim>(empty)</span>");break;}
    case"cd":{const d=resolve(args[0]||"~");if(FS[d]?.type==="dir")cwd=d;else print(`<span class="er">cd: ${args[0]}: Not a directory</span>`);break;}
    case"pwd":print(cwd);break;
    case"cat":{const f=resolve(args[0]);const n=FS[f];n?.type==="file"?print(escapeHtml(n.content)):print(`<span class="er">cat: ${args[0]}: No such file</span>`);break;}
    case"echo":print(escapeHtml(args.join(" ")));break;
    case"whoami":print("god");break;
    case"date":print(new Date().toString());break;
    case"uname":print("Linux godlyos 6.9.0-web #1 SMP x86_64 GNU/Linux");break;
    case"clear":term.innerHTML="";break;
    case"mkdir":{if(!args[0]){print('<span class="er">mkdir: missing operand</span>');break;}const f=resolve(args[0]);FS[f]={type:"dir",children:[]};const par=f.split("/").slice(0,-1).join("/")||"/";if(FS[par])FS[par].children.push(f.split("/").pop());print(`<span class="ok">created ${args[0]}</span>`);break;}
    case"touch":{if(!args[0]){print('<span class="er">touch: missing operand</span>');break;}const f=resolve(args[0]);FS[f]={type:"file",content:""};const par=f.split("/").slice(0,-1).join("/")||"/";if(FS[par]&&!FS[par].children.includes(f.split("/").pop()))FS[par].children.push(f.split("/").pop());break;}
    case"neofetch":print(neofetchText());break;
    case"open":{if(APPS[args[0]]){spawn(args[0],{multi:true});print(`<span class="ok">launching ${args[0]}…</span>`);}else print(`<span class="er">open: unknown app '${args[0]}'</span>`);break;}
    case"files":case"editor":case"obsidian":case"kate":case"browser":case"games":case"weather":case"settings":case"calc":case"store":case"about":spawn(cmd,{multi:true});print(`<span class="ok">launching ${cmd}…</span>`);break;
    case"theme":{if(THEMES[args[0]]){applyTheme(args[0]);print(`<span class="ok">theme → ${args[0]}</span>`);}else print(`<span class="er">theme: try ${Object.keys(THEMES).join(", ")}</span>`);break;}
    case"set":{const k=args[0],v=parseInt(args[1]);const map={blur:"blur",bounce:"bounce",speed:"speed",glass:"acrylic"};if(map[k]&&!isNaN(v)){CFG[map[k]]=Math.max(0,Math.min(k==="blur"?60:100,v));applyCfg();print(`<span class="ok">${k} → ${CFG[map[k]]}</span>`);}else print('<span class="er">set &lt;blur|bounce|speed|glass&gt; &lt;0-100&gt;</span>');break;}
    case"battery":print(batInfo?`${batInfo.pct}% ${batInfo.charging?"(charging ⚡)":""} — ${batInfo.supported?"live device battery":"simulated"}`:"reading…");break;
    case"sudo":print(`<span class="dim">god is not in the sudoers file. This incident will be reported. 😏</span>`);break;
    default:print(`<span class="er">${cmd}: command not found</span> <span class=dim>— type 'help'</span>`);
  }}
  print(`<span class="ok">GodlyOS</span> · liquid-glass shell · type <b>help</b>\n`); print(neofetchText()); prompt();
}
function neofetchText(){ if(typeof neofetchHTML==="function")return neofetchHTML(); return `<span class="pr">        ▄▄▄▄▄▄▄
     ▄█████████▄     </span><span class="ok">god</span>@<span class="ok">godlyos</span>
<span class="pr">   ███████████████   </span>------------
<span class="pr">  █████ ▀███▀ █████  </span><b>OS</b>: GodlyOS web edition
<span class="pr">  █████       █████  </span><b>Kernel</b>: 6.9.0-web
<span class="pr">   ███████████████   </span><b>DE</b>: Radiance (liquid glass)
<span class="pr">     ▀█████████▀     </span><b>Theme</b>: ${CFG.theme}  <b>Battery</b>: ${batInfo?batInfo.pct+"%":"…"}
<span class="pr">        ▀▀▀▀▀        </span><b>Effects</b>: blur ${CFG.blur} · bounce ${CFG.bounce}`;}

/* ==================================================================
   BROWSER (Nova) — frame-free, SW + proxy hook
   ================================================================== */
const PAGES={
  "godly://about":`<div class="br-doc"><h1>💠 About Nova</h1><p>Nova renders pages directly into the window — no &lt;iframe&gt; — via a client router and a service-worker request pipeline.</p><h2>Frame-free</h2><p>Built-in <code>godly://</code> pages work offline. External sites route through a proxy service worker (see <code>godly://proxy</code>) so no embedded frame is used.</p></div>`,
  "godly://proxy":`<div class="br-doc"><h1>🔌 Proxy engine</h1>
    <p>Nova browses external sites through a proxy engine (Ultraviolet or Scramjet). Both rewrite a <b>same-origin</b> URL — no third-party origin is ever framed directly. Pick an engine, set a Wisp relay, then deploy the engine's files to your own host.</p>
    <div class="seg" id="proxy-engine" style="max-width:380px;margin:12px 0">
      <button data-v="none">Off</button><button data-v="uv">🟣 Ultraviolet</button><button data-v="scramjet">🔵 Scramjet</button></div>
    <h2>Wisp relay</h2>
    <p>The relay carries traffic for the engine. The relay URL alone can't render pages — the engine's files must also be deployed (below).</p>
    <p><input id="proxy-url" class="field" placeholder="wss://your-wisp-host/"/></p>
    <p><button class="btn primary" id="proxy-save">Save</button> <button class="btn" id="proxy-clear">Clear relay</button></p>
    <p id="proxy-status"></p>
    <div id="proxy-deploy"></div>
    <h2>Public relays to try</h2><p><code>wss://anura.pro/</code> (default)<br><code>wss://holywisp.fracit.al/</code></p><p class="faint" style="font-size:12px">Public relays come and go. If pages stop loading, Nova tells you when the relay isn't answering; paste another here, or run your own (Mercury Workshop's <code>wisp-server-node</code>). Pages are encrypted in your browser before they reach the relay.</p></div>`,
};
const PROXY_DEPLOY={
  uv:`<h2>🟣 Ultraviolet — vendored</h2>
    <p>The same-origin glue is already bundled here: <code>uv/uv.config.js</code>, <code>uv/sw.js</code>, <code>uv/baremux-worker.js</code>. The UV runtime, BareMux and epoxy load from jsDelivr. Deploy GodlyOS over <b>HTTPS</b> (GitHub Pages works); the Claude preview blocks service workers, so test there or on localhost. Set a Wisp relay above, then browse — URLs resolve to <code>uv/service/&lt;xor-encoded&gt;</code>.</p>
    <p class="faint" style="font-size:11px">Ultraviolet by Titanium Network (AGPL-3.0) · transport by Mercury Workshop. Works at a site root or in a subfolder such as a GitHub Pages project site.</p>`,
  scramjet:`<h2>🔵 Scramjet — vendored (from Destroyed12121/staticsjv2)</h2>
    <p>The same-origin glue is already bundled here: <code>scram/sw.js</code> and <code>scram/baremux-worker.js</code>. The Scramjet runtime (<code>scramjet.all/sync/wasm</code>), BareMux and epoxy load from jsDelivr. Deploy GodlyOS over <b>HTTPS</b> (GitHub Pages works); the Claude preview blocks service workers. Set a Wisp relay above, then browse — tabs mount via <code>createFrame()</code> at prefix <code>/scram/service/</code>.</p>
    <p class="faint" style="font-size:11px">Scramjet & BareMux by Mercury Workshop. The CDN bundle pins <code>@main</code> — pin a commit for production. Works at a site root or in a subfolder such as a GitHub Pages project site.</p>`,
  none:`<p class="faint" style="font-size:12px">Engine off — external sites open in a real browser tab. Pick Ultraviolet or Scramjet above to browse them inside Nova (after deploying that engine's files).</p>`,
};
let brTabs,brActive,brTabId=0;
/* ---- Ultraviolet engine (vendored glue in /uv/; activates same-origin on your deploy / localhost) ---- */
const UV_CDN="https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/";
function loadScriptP(src){return new Promise((res,rej)=>{const ex=[...document.scripts].find(s=>s.src===src);if(ex&&ex.dataset.ok)return res();const s=document.createElement("script");s.src=src;s.onload=()=>{s.dataset.ok="1";res();};s.onerror=()=>rej(new Error("couldn't load "+src));document.head.appendChild(s);});}
/* The folder GodlyOS is served from: "/" at a site root, "/godlyos/" on a GitHub Pages project site. */
const APP_DIR=new URL(".",location.href).pathname;
/* Register a proxy service worker and wait until *it* is active.
   (navigator.serviceWorker.ready tracks the worker controlling this page, i.e. GodlyOS's own sw.js.) */
async function proxySW(dir){
  const reg=await navigator.serviceWorker.register(APP_DIR+dir+"/sw.js",{scope:APP_DIR+dir+"/",updateViaCache:"none"});
  if(reg.active)return reg;
  const w=reg.installing||reg.waiting;
  if(!w)throw new Error("the "+dir+"/sw.js service worker didn't install");
  await new Promise((res,rej)=>{ const t=setTimeout(()=>rej(new Error("the "+dir+"/sw.js service worker took too long to start")),20000);
    w.addEventListener("statechange",()=>{ if(w.state==="activated"){clearTimeout(t);res();} else if(w.state==="redundant"){clearTimeout(t);rej(new Error("the "+dir+"/sw.js service worker failed to install (open the browser console for the reason)"));} }); });
  return reg;
}
/* Quick check that the Wisp relay accepts connections, so a dead relay gives a clear message. */
function checkRelay(url){
  return new Promise((res,rej)=>{ let ws; const fail=why=>{try{ws&&ws.close();}catch(e){} rej(new Error(`the Wisp relay ${url} ${why}. Pick another relay in godly://proxy`));};
    try{ ws=new WebSocket(url); }catch(e){ return fail("isn't a valid wss:// address"); }
    const t=setTimeout(()=>fail("didn't answer"),8000);
    ws.onopen=()=>{clearTimeout(t);try{ws.close();}catch(e){} res();};
    ws.onerror=()=>{clearTimeout(t);fail("refused the connection");}; });
}
let _uvReady=null;
function uvInit(){
  if(_uvReady)return _uvReady;
  _uvReady=(async()=>{
    if(!("serviceWorker" in navigator))throw new Error("service workers unavailable (needs HTTPS or localhost)");
    if(!window.LUMIN_PROXY)throw new Error("no Wisp relay set in godly://proxy");
    await loadScriptP(UV_CDN+"uv.bundle.js");
    await loadScriptP(APP_DIR+"uv/uv.config.js");
    await proxySW("uv");
    const Bare=await import("https://cdn.jsdelivr.net/npm/@mercuryworkshop/bare-mux@2.1.9/dist/index.mjs");
    await checkRelay(window.LUMIN_PROXY);
    const conn=new Bare.BareMuxConnection(APP_DIR+"uv/baremux-worker.js");
    await conn.setTransport("https://cdn.jsdelivr.net/npm/@mercuryworkshop/epoxy-transport@2.1.28/dist/index.mjs",[{wisp:window.LUMIN_PROXY}]);
    return true;
  })().catch(e=>{_uvReady=null;throw e;});
  return _uvReady;
}
async function uvEncode(url){await uvInit();return location.origin+__uv$config.prefix+__uv$config.encodeUrl(url);}
/* ---- Scramjet engine (vendored glue in /scram/; runtime from jsDelivr) ---- */
const SCRAM_CDN="https://cdn.jsdelivr.net/gh/Destroyed12121/Staticsj@main/JS/";
let _scramReady=null;
function scramInit(){
  if(_scramReady)return _scramReady;
  _scramReady=(async()=>{
    if(!("serviceWorker" in navigator))throw new Error("service workers unavailable (needs HTTPS or localhost)");
    if(!window.LUMIN_PROXY)throw new Error("no Wisp relay set in godly://proxy");
    await loadScriptP(SCRAM_CDN+"scramjet.all.js");
    const { ScramjetController }=$scramjetLoadController();
    const ctl=new ScramjetController({prefix:APP_DIR+"scram/service/",files:{
      wasm:SCRAM_CDN+"scramjet.wasm.wasm", all:SCRAM_CDN+"scramjet.all.js", sync:SCRAM_CDN+"scramjet.sync.js"}});
    await ctl.init();
    await proxySW("scram");
    const Bare=await import("https://cdn.jsdelivr.net/npm/@mercuryworkshop/bare-mux@2.1.9/dist/index.mjs");
    await checkRelay(window.LUMIN_PROXY);
    const conn=new Bare.BareMuxConnection(APP_DIR+"scram/baremux-worker.js");
    await conn.setTransport("https://cdn.jsdelivr.net/npm/@mercuryworkshop/epoxy-transport@2.1.28/dist/index.mjs",[{wisp:window.LUMIN_PROXY}]);
    return ctl;
  })().catch(e=>{_scramReady=null;throw e;});
  return _scramReady;
}
const ENGINE_NAME={none:"Off",uv:"Ultraviolet",scramjet:"Scramjet"};
function wireProxyPage(view){
  const inp=$("#proxy-url",view), st=$("#proxy-status",view), dep=$("#proxy-deploy",view), seg=$("#proxy-engine",view);
  if(inp)inp.value=window.LUMIN_PROXY||"";
  const eng=()=>window.LUMIN_ENGINE||"none";
  const show=()=>{ if(st)st.innerHTML=(eng()!=="none")
      ?`<span style="color:var(--ok)">● engine: ${ENGINE_NAME[eng()]}</span> · ${window.LUMIN_PROXY?`<span style="color:var(--ok)">relay ${escapeHtml(window.LUMIN_PROXY)}</span>`:`<span style="color:var(--warn)">no relay set</span>`}<br><span class="faint" style="font-size:12px">Deploy this engine's files (below) to browse live sites inside Nova.</span>`
      :`<span class="faint">Engine off. ${window.LUMIN_PROXY?`Relay ${escapeHtml(window.LUMIN_PROXY)} saved.`:""}</span>`;
    if(dep)dep.innerHTML=PROXY_DEPLOY[eng()]||"";
    if(seg)seg.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===eng())); };
  show();
  if(seg)seg.querySelectorAll("button").forEach(b=>b.onclick=()=>{window.LUMIN_ENGINE=b.dataset.v;localStorage.setItem("lumin-engine",b.dataset.v);show();toast("Engine → "+ENGINE_NAME[b.dataset.v]);});
  const save=$("#proxy-save",view); if(save)save.onclick=()=>{const v=(inp.value||"").trim();window.LUMIN_PROXY=v;v?localStorage.setItem("lumin-proxy",v):localStorage.removeItem("lumin-proxy");show();toast(v?"Relay saved":"Relay cleared");};
  const clr=$("#proxy-clear",view); if(clr)clr.onclick=()=>{window.LUMIN_PROXY="";localStorage.removeItem("lumin-proxy");if(inp)inp.value="";show();toast("Relay cleared");};
}
function buildBrowser(body,ctx){
  let brTabs=[],brActive=null; const startUrl=(ctx&&ctx.rec&&ctx.rec.opts&&ctx.rec.opts.url)||"home";
  body.innerHTML=`<div class="br-tabs" id="br-tabs"></div><div class="br-top"><button class="br-nav" data-n="back">‹</button><button class="br-nav" data-n="fwd">›</button><button class="br-nav" data-n="reload">⟳</button><button class="br-nav" data-n="home">⌂</button><div class="br-url"><span class="lock">🔒</span><input id="br-input" placeholder="Search Lumin or type a URL" spellcheck="false"/></div><button class="br-nav" data-n="newtab">＋</button></div><div class="br-view" id="br-view"></div>`;
  const view=$("#br-view",body),input=$("#br-input",body);
  function newTab(url="home"){const t={id:++brTabId,url,hist:[],idx:-1,title:"New Tab"};brTabs.push(t);go(t,url);return t;}
  function renderTabs(){const bar=$("#br-tabs",body);bar.innerHTML="";brTabs.forEach(t=>{const tab=el("div","br-tab"+(t===brActive?" active":""),`<span>${t.title.slice(0,20)}</span><span class="x">✕</span>`);tab.onclick=e=>{if(e.target.classList.contains("x"))closeTab(t);else{brActive=t;paint();}};bar.appendChild(tab);});}
  function closeTab(t){const i=brTabs.indexOf(t);brTabs.splice(i,1);if(t===brActive)brActive=brTabs[Math.max(0,i-1)]||null;brTabs.length?paint():newTab();}
  function go(tab,url){url=norm(url);tab.hist=tab.hist.slice(0,tab.idx+1);tab.hist.push(url);tab.idx=tab.hist.length-1;tab.url=url;brActive=tab;paint();
    if(/^https?:/.test(url))pushHistory(url); else if(url.startsWith("search:"))pushHistory(url,"Search: "+decodeURIComponent(url.slice(7)));}
  function historyHTML(){ if(!NAV_HISTORY.length)return `<div class="br-doc"><h1>🕘 History</h1><p class="muted">No history yet. ${SESSION.kind==="guest"?"You're a guest, so nothing is saved between sessions.":"Visited sites will appear here."}</p></div>`;
    return `<div class="br-doc"><h1 style="display:flex;align-items:center;gap:12px">🕘 History <button class="btn" id="hist-clear" style="font-size:12px;padding:5px 12px">Clear</button></h1>${NAV_HISTORY.map(h=>`<div class="sres" data-u="${escapeHtml(h.url.startsWith("search:")?h.url:h.url)}"><div style="color:#7aa8ff;font-size:15px">${escapeHtml(h.title).slice(0,70)}</div><div style="color:var(--ok);font-size:12px">${escapeHtml(h.url).slice(0,80)}</div><div class="faint" style="font-size:11px">${new Date(h.t).toLocaleString()}</div></div>`).join("")}</div>`; }
  function bindHistory(){ const c=$("#hist-clear",view); if(c)c.onclick=()=>{NAV_HISTORY=[];if(SESSION.kind==="account")saveVault();else if(SESSION.kind==="device")localStorage.removeItem("lumin-history");paint();toast("History cleared");}; }
  function norm(u){u=u.trim();if(!u)return"home";if(u==="home"||u.startsWith("godly://"))return u;if(/^file:\/\//i.test(u))return "file://"+u.replace(/^file:\/\//i,"");if(u.startsWith("~/"))u=HOME+u.slice(1);if(u.startsWith("/")&&FS[u.split(/[?#]/)[0]])return "file://"+u;if(/^https?:\/\//.test(u))return u;if(/\.[a-z]{2,}($|\/)/i.test(u)&&!u.includes(" "))return"https://"+u;return"search:"+encodeURIComponent(u);}
  function paint(){const t=brActive;if(!t)return;input.value=t.url==="home"?"":t.url;
    if(t.url==="home"){t.title="New Tab";view.innerHTML=homeHTML();bindHome();}
    else if(t.url==="godly://history"){t.title="history";view.innerHTML=historyHTML();bindHistory();}
    else if(PAGES[t.url]!==undefined){t.title=t.url.replace("godly://","");view.innerHTML=PAGES[t.url];if(t.url==="godly://proxy")wireProxyPage(view);}
    else if(t.url.startsWith("search:")){const q=decodeURIComponent(t.url.slice(7));t.title="Search: "+q;view.innerHTML=searchHTML(q);}
    else if(/^https?:/.test(t.url)){t.title=t.url.replace(/^https?:\/\//,"").split("/")[0];renderExternal(t.url);}
    else if(t.url.startsWith("file://")){const p=decodeURIComponent(t.url.slice(7));t.title=p.split("/").pop()||p;renderLocalFile(view,p,{go:u=>go(t,u),reload:()=>{if(brActive===t)paint();},isCurrent:()=>brActive===t&&t.url==="file://"+p,setTitle:s=>{t.title=s;renderTabs();}});}
    renderTabs();}
  function renderExternal(url){
    const host=escapeHtml(url.replace(/^https?:\/\//,'').split('/')[0]);
    const eng=window.LUMIN_ENGINE||"none";
    if(eng==="scramjet"){
      view.innerHTML=`<div class="ext-wrap"><div class="ext-load" id="ext-load"><div class="spin"></div>🔵 Routing <b>${host}</b> through Scramjet…</div><div id="scram-host" style="position:absolute;inset:0"></div></div>`;
      const l=$("#ext-load",view), sh=$("#scram-host",view);
      scramInit().then(ctl=>{ if(!sh)return;
        const frame=ctl.createFrame();
        frame.frame.className="ext-frame"; frame.frame.style.opacity="0";
        frame.frame.setAttribute("allow","autoplay; fullscreen; clipboard-read; clipboard-write; encrypted-media");
        sh.appendChild(frame.frame);
        const done=()=>{ if(l)l.style.display="none"; frame.frame.style.opacity="1"; };
        frame.frame.addEventListener("load",done);
        try{ frame.addEventListener("urlchange",done); }catch(e){}
        frame.go(url);
        setTimeout(done,6000);
      }).catch(err=>{ view.innerHTML=extHTML(url)+`<div class="pad">${sdkNote("Scramjet couldn't start here — "+escapeHtml(err.message)+". It needs HTTPS/localhost, the <code>scram/</code> folder uploaded next to index.html, and a reachable Wisp relay. The Claude preview blocks service workers, so test on your own deploy or localhost.")}</div>`; });
      return;
    }
    if(eng==="uv"){
      view.innerHTML=`<div class="ext-wrap"><div class="ext-load" id="ext-load"><div class="spin"></div>🟣 Routing <b>${host}</b> through Ultraviolet…</div><iframe class="ext-frame" id="ext-frame" style="opacity:0" allow="autoplay; fullscreen; clipboard-read; clipboard-write; encrypted-media"></iframe></div>`;
      const f=$("#ext-frame",view),l=$("#ext-load",view);
      uvEncode(url).then(src=>{ if(!f)return; f.onload=()=>{if(l)l.style.display="none";f.style.opacity="1";}; f.src=src; setTimeout(()=>{if(f&&f.style.opacity==="0"){f.style.opacity="1";if(l)l.style.display="none";}},5000); })
      .catch(err=>{ view.innerHTML=extHTML(url)+`<div class="pad">${sdkNote("Ultraviolet couldn't start here — "+escapeHtml(err.message)+". It needs HTTPS/localhost, the <code>uv/</code> folder uploaded next to index.html, and a reachable Wisp relay. The Claude preview blocks service workers, so test on your own deploy or localhost.")}</div>`; });
      return;
    }
    view.innerHTML=extHTML(url);
  }
  function homeHTML(){const tiles=[["godly://about","💠","About"],["godly://proxy","🔌","Proxy"],["godly://history","🕘","History"],["https://developer.mozilla.org","📙","MDN"],["https://github.com","🐙","GitHub"],["https://wikipedia.org","📚","Wikipedia"]];
    return `<div class="br-home"><div class="br-logo">Nova</div><div class="muted">The frame-free browser for GodlyOS</div>
      <div class="br-search"><input class="field" id="home-q" placeholder="Search the web or enter an address"/><button class="btn primary" id="home-go">Search</button></div>
      <div class="br-quick">${tiles.map(t=>`<button class="br-tile shimmer" data-u="${t[0]}"><div class="gi">${t[1]}</div><span>${t[2]}</span></button>`).join("")}</div>
      <div class="br-note">⚠️ External sites need a <b>Wisp / bare-server</b> backend to render frame-free — a static build can't bypass CORS. See <code>godly://proxy</code>. Built-in <code>godly://</code> pages work fully offline.</div></div>`;}
  function bindHome(){$$(".br-tile",view).forEach(b=>b.onclick=()=>go(brActive,b.dataset.u));const q=$("#home-q",view),g=$("#home-go",view);const fire=()=>go(brActive,q.value);if(g)g.onclick=fire;if(q)q.onkeydown=e=>{if(e.key==="Enter")fire();};}
  function searchHTML(q){const res=[["GodlyOS — liquid-glass Linux in the browser","godly://about","A glassmorphic web desktop with a real WM."],[`${q} — Wikipedia`,"https://wikipedia.org","Needs proxy backend to open here."],[`${q} · GitHub`,"https://github.com","Repositories matching your query."],[`${q} - MDN`,"https://developer.mozilla.org","Developer docs & references."]];
    return `<div class="br-doc"><h1 style="font-size:20px">Results for “${escapeHtml(q)}”</h1>${res.map(r=>`<div style="margin:18px 0" class="sres" data-u="${r[1]}"><div style="color:#7aa8ff;font-size:16px;font-weight:600">${r[0]}</div><div style="color:var(--ok);font-size:12px">${r[1]}</div><div class="muted" style="font-size:13px">${r[2]}</div></div>`).join("")}<p class="faint" style="margin-top:20px">Built-in results. Hook a search API or proxy for live results.</p></div>`;}
  function extHTML(u){const host=escapeHtml(u.replace(/^https?:\/\//,'').split('/')[0]);const eng=window.LUMIN_ENGINE||"none";
    if(eng!=="none")return `<div class="br-doc"><h1>🔗 ${escapeHtml(u)}</h1><p><b>${ENGINE_NAME[eng]}</b> engine selected${window.LUMIN_PROXY?` · relay <code>${escapeHtml(window.LUMIN_PROXY)}</code>`:""}. It couldn't show ${host} inside Nova this time; the reason is below, and <code>godly://proxy</code> has the settings. Meanwhile, open it directly:</p><p><button class="btn primary" onclick="window.open('${u}','_blank','noopener')">Open ${host} ↗</button></p></div>`;
    return `<div class="br-doc"><h1>🚧 ${escapeHtml(u)}</h1><p>No proxy engine selected. Pick Ultraviolet or Scramjet in <code>godly://proxy</code> and deploy its files, or open it directly:</p><p><button class="btn primary" onclick="window.open('${u}','_blank','noopener')">Open ${host} ↗</button></p></div>`;}
  $$(".br-nav",body).forEach(b=>b.onclick=()=>{const n=b.dataset.n,t=brActive;if(n==="newtab"){newTab();return;}if(!t)return;if(n==="back"&&t.idx>0){t.idx--;t.url=t.hist[t.idx];paint();}if(n==="fwd"&&t.idx<t.hist.length-1){t.idx++;t.url=t.hist[t.idx];paint();}if(n==="reload")paint();if(n==="home")go(t,"home");});
  view.addEventListener("click",e=>{const r=e.target.closest(".sres");if(r)go(brActive,r.dataset.u);});
  input.addEventListener("keydown",e=>{if(e.key==="Enter")go(brActive,input.value);});
  newTab(startUrl);
}

/* ==================================================================
   GAME LIBRARY — built-ins + LuminSDK + Zen GS
   ================================================================== */
const GAMES=[
  {id:"snake",name:"Neon Snake",cat:"Arcade",icon:"🐍",color:"#3ad17f",play:gameSnake},
  {id:"g2048",name:"2048 Lumina",cat:"Puzzle",icon:"🔢",color:"#edc22e",play:game2048},
  {id:"breakout",name:"Prism Breaker",cat:"Arcade",icon:"🧱",color:"#ff7a7a",play:gameBreakout},
  {id:"pong",name:"Echo Pong",cat:"Classic",icon:"🏓",color:"#7aa8ff",play:gamePong},
  {id:"memory",name:"Shimmer Match",cat:"Casual",icon:"🧠",color:"#c77dff",play:gameMemory},
];
/* ---- Game sources (installable via App Store) ---- */
const GAME_SOURCES=[
  {id:"gamemonetize",name:"GameMonetize",cat:"Network",icon:"💰",note:"~45% rev share · simple HTML5 SDK · live catalog feed",kind:"feed",portal:"https://gamemonetize.com/",
    feed:p=>`https://gamemonetize.com/feed.php?format=0&num=48&page=${p||1}`,
    parse:j=>(Array.isArray(j)?j:[]).map(g=>({title:g.title,thumb:g.thumb,url:g.url}))},
  {id:"gamepix",name:"GamePix",cat:"Portal",icon:"🎯",note:"Portal / feed · needs your publisher sid for inline embeds",kind:"portal",portal:"https://www.gamepix.com/"},
  {id:"gamedistribution",name:"GameDistribution",cat:"Network",icon:"🌐",note:"33% of net · mandatory SDK · large publisher network",kind:"portal",portal:"https://gamedistribution.com/"},
  {id:"playgama",name:"Playgama Bridge",cat:"Aggregator",icon:"🌉",note:"One SDK → 20–25 platforms (Poki, CrazyGames, Yandex…)",kind:"portal",portal:"https://playgama.com/"},
  {id:"poki",name:"Poki",cat:"Portal",icon:"🟪",note:"Curated portal · high quality bar · often web-exclusive",kind:"portal",portal:"https://poki.com/"},
  {id:"crazygames",name:"CrazyGames",cat:"Portal",icon:"🕹️",note:"Staged launch (Basic → Full) · own SDK",kind:"portal",portal:"https://www.crazygames.com/"},
  {id:"y8",name:"Y8",cat:"Portal",icon:"🎲",note:"50% of eligible ad revenue · own SDK",kind:"portal",portal:"https://www.y8.com/"},
  {id:"gamearter",name:"GameArter",cat:"SDK",icon:"🎨",note:"Free catalog API + simple iframe embeds",kind:"portal",portal:"https://www.gamearter.com/"},
  {id:"gamesnacks",name:"GameSnacks",cat:"Portal",icon:"🍿",note:"Google · lightweight HTML5 games",kind:"portal",portal:"https://gamesnacks.com/"},
  {id:"itchio",name:"itch.io",cat:"Open",icon:"🎒",note:"Very open · no mandatory ad SDK",kind:"portal",portal:"https://itch.io/games/html5"},
  {id:"lagged",name:"Lagged",cat:"Portal",icon:"⏱️",note:"Appears in multi-platform catalog lists",kind:"portal",portal:"https://lagged.com/"},
  {id:"famobi",name:"Famobi",cat:"Licensing",icon:"📦",note:"White-label / paid licensing focus",kind:"portal",portal:"https://famobi.com/"},
  {id:"marketjs",name:"MarketJS",cat:"Licensing",icon:"🏷️",note:"License and customize HTML5 games",kind:"portal",portal:"https://www.marketjs.com/"},
];
let installedSources=[]; try{installedSources=JSON.parse(localStorage.getItem("lumin-sources")||"[]");}catch(e){}
function srcById(id){return GAME_SOURCES.find(s=>s.id===id);}
function installSource(id){ if(!installedSources.includes(id)){installedSources.push(id);localStorage.setItem("lumin-sources",JSON.stringify(installedSources));refreshGames();} }
function uninstallSource(id){ installedSources=installedSources.filter(x=>x!==id);localStorage.setItem("lumin-sources",JSON.stringify(installedSources));refreshGames(); }
function refreshGames(){ windows.forEach(w=>{ if(w.app==="games"){ const b=$(".win-body",w.el); if(b&&$(".gl",b)) buildGames(b); } }); }

function buildGames(body){
  let tab="built";
  const tabs=()=>[["built","⚡ Built-in"],["lumin","🌟 LuminSDK · 1k+"],["zen","🕹️ Zen GS · 1.7k+"],
    ...installedSources.map(id=>{const s=srcById(id);return s?["src:"+id,s.icon+" "+s.name]:null;}).filter(Boolean)];
  function paintTabs(){ $("#gl-tabs",body).innerHTML=tabs().map(([t,l])=>`<button class="gl-tab${t===tab?" on":""}" data-t="${t}">${l}</button>`).join("")
    +`<button class="gl-tab gl-add" data-t="__add" title="Add game sources">＋ Sources</button>`;
    $$(".gl-tab",body).forEach(b=>b.onclick=()=>{ if(b.dataset.t==="__add"){spawn("store");return;} tab=b.dataset.t;render(); }); }
  body.innerHTML=`<div class="gl"><div class="gl-tabs" id="gl-tabs"></div><div id="gl-body"></div></div>`;
  const render=()=>{ paintTabs(); const c=$("#gl-body",body);
    if(tab==="built")renderBuilt(c);
    else if(tab==="lumin")renderLumin(c);
    else if(tab==="zen")renderZen(c);
    else if(tab.startsWith("src:")){const s=srcById(tab.slice(4)); if(s)renderSource(c,s); else {tab="built";render();}} };
  render();
}
function renderSource(c,s){
  c.innerHTML=`<div class="gl-hero liquid"><h2>${s.icon} ${s.name}</h2><p>${s.note}</p>
    <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn" id="src-portal">Open ${s.name} ↗</button>
      <button class="btn" id="src-remove">🗑 Uninstall source</button></div></div>
    <div id="src-body"><div class="muted" style="text-align:center;padding:40px">Loading ${s.name}…</div></div>`;
  $("#src-portal",c).onclick=()=>window.open(s.portal,"_blank","noopener");
  $("#src-remove",c).onclick=()=>{uninstallSource(s.id);toast(s.name+" removed from Game Library");};
  const bodyEl=$("#src-body",c);
  if(s.kind!=="feed"){ bodyEl.innerHTML=sdkNote(`<b>${s.name}</b> is a ${s.cat.toLowerCase()} platform. Its games are published through its own SDK/partner program, so they open on <code>${s.portal.replace(/^https?:\/\//,"").replace(/\/$/,"")}</code> rather than listing a public catalog here. Tap <b>Open ${s.name} ↗</b> above to browse it. Once you have a publisher key, drop its feed URL into this source to list games inline.`); return; }
  // feed source — fetch a live catalog (feed can be flaky / rate-limited, so retry)
  (async()=>{
    let games=[];
    for(let i=0;i<4 && !games.length;i++){
      try{ const j=await (await fetch(s.feed(1))).json(); games=(s.parse(j)||[]).filter(g=>g.url&&g.thumb).slice(0,48); }catch(e){}
      if(!games.length) await new Promise(r=>setTimeout(r,650));
    }
    if(!games.length){ bodyEl.innerHTML=sdkNote(`The <b>${s.name}</b> feed returned no games just now — it rate-limits rapid requests and can be momentarily empty. Switch tabs and back to retry, or tap <b>Open ${s.name} ↗</b> above. On your own deployment it's steadier.`); return; }
    bodyEl.innerHTML=`<h3 class="sec">${games.length} games · live from ${s.name}</h3><div class="zg-grid" id="src-grid"></div>`;
    const grid=$("#src-grid",bodyEl);
    games.forEach(g=>{const card=el("button","zg-card",`<img class="zg-cover" loading="lazy" src="${g.thumb}" alt=""><span class="zg-title">${escapeHtml(g.title||"Game")}</span>`);card.onclick=()=>launchFrameGame(g);grid.appendChild(card);});
  })();
}
function launchFrameGame(g){
  const id=spawn("games",{multi:true,w:900,h:640}),rec=windows.get(id),body=$(".win-body",rec.el);
  $(".win-title",rec.el).innerHTML=`<span class="gi">🎮</span>${escapeHtml(g.title||"Game")}`;
  body.innerHTML=`<div class="game-stage"><div class="gbar"><button class="br-nav" id="g-back">‹ Library</button><b style="margin-left:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(g.title||"")}</b><div style="flex:1"></div><button class="br-nav" id="g-pop" title="Open in new tab">↗</button></div><iframe class="game-frame" src="${g.url}" allow="autoplay; fullscreen; gamepad; cross-origin-isolated" allowfullscreen referrerpolicy="no-referrer"></iframe></div>`;
  $("#g-back",body).onclick=()=>{buildGames(body);$(".win-title",rec.el).innerHTML=`<span class="gi">🎮</span>Game Library`;};
  $("#g-pop",body).onclick=()=>window.open(g.url,"_blank","noopener");
}
function renderBuilt(c){
  c.innerHTML=`<div class="gl-hero liquid"><h2>🎮 GodlyOS Arcade</h2><p>Hand-built titles running on pure canvas — instant, offline, 60–240fps on your display's native refresh.</p></div>
    <h3 class="sec">Installed · ${GAMES.length}</h3><div class="gl-grid" id="gg"></div>`;
  const grid=$("#gg",c);
  GAMES.forEach(g=>{const card=el("div","gcard shimmer",`<div class="art" style="background:linear-gradient(160deg,${g.color}44,rgba(10,10,20,.7))">${g.icon}<span class="play">▶ Play</span></div><div class="meta"><b>${g.name}</b><small>${g.cat}</small></div>`);card.onclick=()=>launchGame(g);grid.appendChild(card);});
}
function renderLumin(c){
  c.innerHTML=`<div class="gl-hero liquid"><h2>🌟 LuminSDK Library</h2><p>1,000+ browser games via <code>luminsdk.com</code> — one script tag, zero config. Loads live on your deployed site.</p></div>
    <div class="sdk-host acrylic" id="lumin-host" style="padding:16px;min-height:280px"><div class="muted" style="text-align:center;padding:40px">Loading LuminSDK…</div></div>`;
  const host=$("#lumin-host",c);
  loadScript("https://cdn.jsdelivr.net/gh/luminsdk/script@latest/lumin.min.js",ok=>{
    if(ok&&window.Lumin&&typeof Lumin.init==="function"){ host.innerHTML='<div id="lumin-games"></div>'; try{Lumin.init({container:"#lumin-games",theme:"dark"});}catch(e){host.innerHTML=sdkNote("LuminSDK loaded but init failed: "+e.message);} }
    else host.innerHTML=sdkNote("LuminSDK script couldn't load here. In the Claude preview sandbox external game scripts are often blocked by CSP — it will load on your own jsDelivr / GitHub Pages deployment.");
  });
}
function renderZen(c){
  c.innerHTML=`<div class="gl-hero liquid"><h2>🕹️ Zen GS Arcade</h2><p>1,700+ unblocked games via <code>zengs.lol</code> — a self-building tag that stays current and routes around blocks.</p></div><div id="zen-wrap"></div>`;
  const wrap=$("#zen-wrap",c);
  const mount=tag=>{ wrap.innerHTML=`<div class="sdk-host acrylic" id="zen-host" style="padding:16px;min-height:280px"></div>`; const host=$("#zen-host",wrap);
    try{ const clean=tag.replace(/^\s*<script[^>]*>/i,"").replace(/<\/script>\s*$/i,""); const s=document.createElement("script"); s.textContent=clean; host.appendChild(s);
      setTimeout(()=>{ if(!host.querySelector("[class*=zg],iframe,img,canvas")) host.insertAdjacentHTML("beforeend",sdkNote("Tag executed. If no games appear, this environment (e.g. the Claude preview) blocked Zen GS's endpoints via CSP — it builds on your own deployed site.")); },1800);
    }catch(e){ host.innerHTML=sdkNote("Zen GS error: "+e.message); } };
  if(window.ZEN_GS_TAG){ mount(window.ZEN_GS_TAG); return; }
  wrap.innerHTML=`${sdkNote(`<b>Paste your Zen GS tag to load 1,700+ games right here.</b><br>Open <code>zengs.lol</code> → “Copy tag”, paste it below, and hit Load. Nothing is hard-coded, so no opaque third-party code ships in the build — your tag runs only when you add it.`)}
    <textarea id="zen-tag" class="field" style="margin-top:12px;height:92px;font-family:monospace;font-size:11px" placeholder="<script>…paste the copied Zen GS tag here…</scr​ipt>"></textarea>
    <button class="btn primary" id="zen-load" style="margin-top:10px">▶ Load Zen GS Arcade</button>
    <div class="faint" style="font-size:11px;margin-top:8px">Runs third-party code from zengs.lol. To make it permanent, set <code>window.ZEN_GS_TAG</code> in index.html.</div>`;
  $("#zen-load",wrap).onclick=()=>{ const t=$("#zen-tag",wrap).value.trim(); t?mount(t):toast("Paste a Zen GS tag first"); };
}
function sdkNote(h){return `<div class="br-note" style="margin:0">${h}</div>`;}
function loadScript(src,cb){ const existing=[...document.scripts].find(s=>s.src===src); if(existing&&existing.dataset.loaded){cb(true);return;}
  const s=document.createElement("script");s.src=src;s.async=true;s.onload=()=>{s.dataset.loaded="1";cb(true);};s.onerror=()=>cb(false);document.head.appendChild(s);
  setTimeout(()=>{ if(!s.dataset.loaded&&!window.Lumin)cb(false); },6000);
}
function launchGame(g){
  const id=spawn("games",{multi:true,w:560,h:520}),rec=windows.get(id),body=$(".win-body",rec.el);
  $(".win-title",rec.el).innerHTML=`<span class="gi">${g.icon}</span>${g.name}`;
  body.innerHTML=`<div class="game-stage"><div class="gbar"><button class="br-nav" id="g-back">‹</button><b>${g.name}</b><div style="flex:1"></div><span class="game-score" id="g-score">0</span></div><canvas id="g-canvas"></canvas></div>`;
  const canvas=$("#g-canvas",body);
  const stop=g.play(canvas,{score:v=>$("#g-score",body).textContent=v});
  rec.onclose=stop;
  $("#g-back",body).onclick=()=>{if(stop)stop();buildGames(body);$(".win-title",rec.el).innerHTML=`<span class="gi">🎮</span>Game Library`;rec.onclose=null;};
}
function roundRect(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
/* --- games (canvas, uncapped rAF) --- */
function gameSnake(canvas,api){const ctx=canvas.getContext("2d");let raf,run=true,grid=20;const fit=()=>{canvas.width=canvas.clientWidth;canvas.height=canvas.clientHeight;};fit();
  let cols,rows,snake,dir,food,score,tick=0,speed=8;
  function reset(){cols=Math.floor(canvas.width/grid);rows=Math.floor(canvas.height/grid);snake=[{x:5,y:5}];dir={x:1,y:0};score=0;api.score(0);food={x:(Math.random()*cols)|0,y:(Math.random()*rows)|0};}reset();
  const key=e=>{const k=e.key;if(k==="ArrowUp"&&dir.y===0)dir={x:0,y:-1};if(k==="ArrowDown"&&dir.y===0)dir={x:0,y:1};if(k==="ArrowLeft"&&dir.x===0)dir={x:-1,y:0};if(k==="ArrowRight"&&dir.x===0)dir={x:1,y:0};};addEventListener("keydown",key);
  function loop(){if(!run)return;raf=requestAnimationFrame(loop);if(tick++%Math.round(60/speed))return;const h={x:snake[0].x+dir.x,y:snake[0].y+dir.y};
    if(h.x<0||h.y<0||h.x>=cols||h.y>=rows||snake.some(s=>s.x===h.x&&s.y===h.y)){reset();return;}snake.unshift(h);
    if(h.x===food.x&&h.y===food.y){score+=10;api.score(score);speed=Math.min(16,8+score/50);food={x:(Math.random()*cols)|0,y:(Math.random()*rows)|0};}else snake.pop();
    ctx.fillStyle="#0a0c12";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#3ad17f";ctx.shadowColor="#3ad17f";ctx.shadowBlur=14;ctx.fillRect(food.x*grid+2,food.y*grid+2,grid-4,grid-4);
    snake.forEach((s,i)=>{ctx.fillStyle=i?"#2fae6a":"#5affa0";ctx.fillRect(s.x*grid+1,s.y*grid+1,grid-2,grid-2);});ctx.shadowBlur=0;}loop();
  return ()=>{run=false;cancelAnimationFrame(raf);removeEventListener("keydown",key);};}
function game2048(canvas,api){const ctx=canvas.getContext("2d");const N=4;let grid,score;const fit=()=>{canvas.width=canvas.clientWidth;canvas.height=canvas.clientHeight;};fit();
  const COL={2:"#eee4da",4:"#ede0c8",8:"#f2b179",16:"#f59563",32:"#f67c5f",64:"#f65e3b",128:"#edcf72",256:"#edcc61",512:"#edc850",1024:"#edc53f",2048:"#edc22e"};
  function add(){const e=[];grid.forEach((r,y)=>r.forEach((v,x)=>{if(!v)e.push([x,y]);}));if(!e.length)return;const[x,y]=e[(Math.random()*e.length)|0];grid[y][x]=Math.random()<.9?2:4;}
  function reset(){grid=Array.from({length:N},()=>Array(N).fill(0));score=0;api.score(0);add();add();draw();}
  function slide(row){let a=row.filter(v=>v);for(let i=0;i<a.length-1;i++)if(a[i]===a[i+1]){a[i]*=2;score+=a[i];a.splice(i+1,1);}while(a.length<N)a.push(0);return a;}
  function move(d){const b=JSON.stringify(grid);const rot=g=>g[0].map((_,i)=>g.map(r=>r[i]));
    if(d==="L")grid=grid.map(slide);if(d==="R")grid=grid.map(r=>slide(r.reverse()).reverse());if(d==="U")grid=rot(rot(grid).map(slide));if(d==="D")grid=rot(rot(grid).map(r=>slide(r.reverse()).reverse()));
    if(JSON.stringify(grid)!==b){add();api.score(score);}draw();}
  const key=e=>{const m={ArrowLeft:"L",ArrowRight:"R",ArrowUp:"U",ArrowDown:"D"}[e.key];if(m){e.preventDefault();move(m);}};addEventListener("keydown",key);
  function draw(){const s=Math.min(canvas.width,canvas.height),pad=8,cell=(s-pad*(N+1))/N,ox=(canvas.width-s)/2,oy=(canvas.height-s)/2;ctx.fillStyle="#0a0c12";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#1a1d28";roundRect(ctx,ox,oy,s,s,12);ctx.fill();
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const v=grid[y][x],px=ox+pad+x*(cell+pad),py=oy+pad+y*(cell+pad);ctx.fillStyle=v?COL[v]||"#edc22e":"rgba(255,255,255,.05)";roundRect(ctx,px,py,cell,cell,8);ctx.fill();if(v){ctx.fillStyle=v<=4?"#776e65":"#fff";ctx.font=`700 ${cell*.36}px Inter,sans-serif`;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(v,px+cell/2,py+cell/2);}}}
  reset();return ()=>removeEventListener("keydown",key);}
function gameBreakout(canvas,api){const ctx=canvas.getContext("2d");let run=true,raf;const fit=()=>{canvas.width=canvas.clientWidth;canvas.height=canvas.clientHeight;};fit();let paddle,ball,bricks,score;
  function reset(){paddle={x:canvas.width/2-45,w:90,h:12};ball={x:canvas.width/2,y:canvas.height-60,dx:3.2,dy:-3.2,r:7};bricks=[];const cols=8,bw=(canvas.width-40)/cols;for(let r=0;r<4;r++)for(let c=0;c<cols;c++)bricks.push({x:20+c*bw,y:40+r*26,w:bw-6,h:18,hue:200+r*30,alive:true});score=0;api.score(0);}reset();
  let mx=null;const mv=e=>{const r=canvas.getBoundingClientRect();mx=e.clientX-r.left;};canvas.addEventListener("mousemove",mv);
  function loop(){if(!run)return;raf=requestAnimationFrame(loop);if(mx!=null)paddle.x=Math.max(0,Math.min(canvas.width-paddle.w,mx-paddle.w/2));ball.x+=ball.dx;ball.y+=ball.dy;if(ball.x<ball.r||ball.x>canvas.width-ball.r)ball.dx*=-1;if(ball.y<ball.r)ball.dy*=-1;
    if(ball.y>canvas.height-30&&ball.x>paddle.x&&ball.x<paddle.x+paddle.w&&ball.dy>0){ball.dy*=-1;ball.dx+=(ball.x-(paddle.x+paddle.w/2))/18;}if(ball.y>canvas.height+20)reset();
    bricks.forEach(b=>{if(b.alive&&ball.x>b.x&&ball.x<b.x+b.w&&ball.y>b.y&&ball.y<b.y+b.h){b.alive=false;ball.dy*=-1;score+=10;api.score(score);}});if(bricks.every(b=>!b.alive))reset();
    ctx.fillStyle="#0a0c12";ctx.fillRect(0,0,canvas.width,canvas.height);bricks.forEach(b=>{if(b.alive){ctx.fillStyle=`hsl(${b.hue} 70% 60%)`;ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=8;roundRect(ctx,b.x,b.y,b.w,b.h,4);ctx.fill();}});ctx.shadowBlur=0;ctx.fillStyle="#7aa8ff";roundRect(ctx,paddle.x,canvas.height-24,paddle.w,paddle.h,6);ctx.fill();ctx.beginPath();ctx.fillStyle="#fff";ctx.shadowColor="#fff";ctx.shadowBlur=12;ctx.arc(ball.x,ball.y,ball.r,0,7);ctx.fill();ctx.shadowBlur=0;}loop();
  return ()=>{run=false;cancelAnimationFrame(raf);canvas.removeEventListener("mousemove",mv);};}
function gamePong(canvas,api){const ctx=canvas.getContext("2d");let run=true,raf;const fit=()=>{canvas.width=canvas.clientWidth;canvas.height=canvas.clientHeight;};fit();let p,cpu,ball,sc;const PH=80,PW=11;
  function reset(){p={y:canvas.height/2-40};cpu={y:canvas.height/2-40};ball={x:canvas.width/2,y:canvas.height/2,dx:4,dy:2.4};sc=[0,0];api.score("0 : 0");}reset();
  let my=null;const mv=e=>{const r=canvas.getBoundingClientRect();my=e.clientY-r.top;};canvas.addEventListener("mousemove",mv);
  function loop(){if(!run)return;raf=requestAnimationFrame(loop);if(my!=null)p.y=Math.max(0,Math.min(canvas.height-PH,my-PH/2));cpu.y+=Math.sign(ball.y-(cpu.y+PH/2))*3.3;cpu.y=Math.max(0,Math.min(canvas.height-PH,cpu.y));ball.x+=ball.dx;ball.y+=ball.dy;if(ball.y<0||ball.y>canvas.height)ball.dy*=-1;
    if(ball.x<20+PW&&ball.y>p.y&&ball.y<p.y+PH&&ball.dx<0){ball.dx*=-1.06;ball.dy+=(ball.y-(p.y+PH/2))/22;}if(ball.x>canvas.width-20-PW&&ball.y>cpu.y&&ball.y<cpu.y+PH&&ball.dx>0)ball.dx*=-1.06;
    if(ball.x<0){sc[1]++;ball={x:canvas.width/2,y:canvas.height/2,dx:4,dy:(Math.random()-.5)*4};api.score(sc[0]+" : "+sc[1]);}if(ball.x>canvas.width){sc[0]++;ball={x:canvas.width/2,y:canvas.height/2,dx:-4,dy:(Math.random()-.5)*4};api.score(sc[0]+" : "+sc[1]);}
    ctx.fillStyle="#0a0c12";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle="rgba(255,255,255,.12)";ctx.setLineDash([8,10]);ctx.beginPath();ctx.moveTo(canvas.width/2,0);ctx.lineTo(canvas.width/2,canvas.height);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle="#7aa8ff";ctx.fillRect(20,p.y,PW,PH);ctx.fillStyle="#ff7a7a";ctx.fillRect(canvas.width-20-PW,cpu.y,PW,PH);ctx.fillStyle="#fff";ctx.shadowColor="#fff";ctx.shadowBlur=12;ctx.beginPath();ctx.arc(ball.x,ball.y,7,0,7);ctx.fill();ctx.shadowBlur=0;}loop();
  return ()=>{run=false;cancelAnimationFrame(raf);canvas.removeEventListener("mousemove",mv);};}
function gameMemory(canvas,api){const ctx=canvas.getContext("2d");const emo=["🌟","🔮","⚡","🌙","🔥","🌊","🍀","💎"];let cards,first,lock,matched,moves;const fit=()=>{canvas.width=canvas.clientWidth;canvas.height=canvas.clientHeight;};fit();const COLS=4,ROWS=4;
  function reset(){const d=[...emo,...emo].sort(()=>Math.random()-.5);cards=d.map(e=>({e,up:false,done:false}));first=null;lock=false;matched=0;moves=0;api.score("0 moves");draw();}reset();
  function cellAt(mx,my){const s=Math.min(canvas.width,canvas.height),cw=s/COLS,ch=s/ROWS,ox=(canvas.width-s)/2,oy=(canvas.height-s)/2;const cx=Math.floor((mx-ox)/cw),cy=Math.floor((my-oy)/ch);if(cx<0||cy<0||cx>=COLS||cy>=ROWS)return-1;return cy*COLS+cx;}
  const click=e=>{if(lock)return;const r=canvas.getBoundingClientRect();const i=cellAt(e.clientX-r.left,e.clientY-r.top);if(i<0||cards[i].up||cards[i].done)return;cards[i].up=true;draw();
    if(first===null)first=i;else{moves++;api.score(moves+" moves");if(cards[first].e===cards[i].e){cards[first].done=cards[i].done=true;matched++;first=null;if(matched===emo.length)setTimeout(()=>{toast("🎉 Cleared in "+moves+" moves!");reset();},500);}else{lock=true;const a=first;first=null;setTimeout(()=>{cards[a].up=cards[i].up=false;lock=false;draw();},700);}}};canvas.addEventListener("click",click);
  function draw(){const s=Math.min(canvas.width,canvas.height),cw=s/COLS,ch=s/ROWS,ox=(canvas.width-s)/2,oy=(canvas.height-s)/2;ctx.fillStyle="#0a0c12";ctx.fillRect(0,0,canvas.width,canvas.height);
    cards.forEach((c,i)=>{const x=ox+(i%COLS)*cw+5,y=oy+Math.floor(i/COLS)*ch+5,w=cw-10,h=ch-10;ctx.fillStyle=c.done?"rgba(58,209,127,.25)":c.up?"rgba(255,255,255,.14)":"rgba(255,255,255,.06)";roundRect(ctx,x,y,w,h,12);ctx.fill();
      if(c.up||c.done){ctx.font=`${Math.min(w,h)*.5}px serif`;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(c.e,x+w/2,y+h/2);}else{ctx.fillStyle="rgba(255,255,255,.3)";ctx.font=`${Math.min(w,h)*.4}px serif`;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("?",x+w/2,y+h/2);}});}
  return ()=>canvas.removeEventListener("click",click);}

/* ==================================================================
   WEATHER (acrylic, open-meteo live + graceful demo fallback)
   ================================================================== */
const WX_CODE={0:["Clear","☀️"],1:["Mostly clear","🌤️"],2:["Partly cloudy","⛅"],3:["Overcast","☁️"],45:["Fog","🌫️"],48:["Rime fog","🌫️"],51:["Light drizzle","🌦️"],53:["Drizzle","🌦️"],55:["Heavy drizzle","🌧️"],61:["Light rain","🌦️"],63:["Rain","🌧️"],65:["Heavy rain","🌧️"],71:["Light snow","🌨️"],73:["Snow","❄️"],75:["Heavy snow","❄️"],80:["Showers","🌦️"],81:["Showers","🌧️"],82:["Violent showers","⛈️"],95:["Thunderstorm","⛈️"],96:["Thunderstorm","⛈️"],99:["Hailstorm","⛈️"]};
function wxSky(code,temp){ if([0,1].includes(code))return temp>24?"linear-gradient(160deg,#ff9d4d,#e0603a 60%,#7a2e5e)":"linear-gradient(160deg,#48a9f8,#2563b6 70%,#163a78)";
  if([2,3,45,48].includes(code))return"linear-gradient(160deg,#5a6b85,#39415a 70%,#20273b)";
  if(code>=51&&code<=82)return"linear-gradient(160deg,#4a6078,#2d3a4e 70%,#1a2232)";
  if(code>=71&&code<=75)return"linear-gradient(160deg,#9db6d4,#5e7596 70%,#39465e)";
  if(code>=95)return"linear-gradient(160deg,#3a3550,#241f38 70%,#14101f)"; return"linear-gradient(160deg,#48a9f8,#2563b6 70%,#163a78)"; }
let wxUnit="celsius", wxLast=null;
function unitSym(){return wxUnit==="fahrenheit"?"°F":"°C";}
function buildWeather(body){
  body.innerHTML=`<div class="wx"><div class="wx-bg" id="wx-bg"></div><div class="wx-sun" id="wx-fx"></div><div class="wx-inner" id="wx-inner"><div class="wx-top"><input class="wx-search" id="wx-q" placeholder="Search city…"/><button class="wx-unit" id="wx-unit" title="Toggle °C / °F">${unitSym()}</button><button class="wx-unit" id="wx-loc" title="Use my precise location">📍</button></div><div id="wx-main"><div class="muted" style="padding:40px;text-align:center;color:#fff">Getting your weather…</div></div></div></div>`;
  const q=$("#wx-q",body);
  q.addEventListener("keydown",e=>{if(e.key==="Enter"&&q.value.trim())geocode(q.value.trim(),body);});
  $("#wx-unit",body).onclick=()=>{wxUnit=wxUnit==="celsius"?"fahrenheit":"celsius";$("#wx-unit",body).textContent=unitSym();if(wxLast)fetchWx(wxLast.lat,wxLast.lon,wxLast.place,body,wxLast.approx);};
  $("#wx-loc",body).onclick=()=>wxLocate(body,true);
  wxLocate(body);
}
function wxLocate(body,force){
  // precise geolocation first (if allowed), else approximate IP location — never a hardcoded city
  if(navigator.geolocation){
    navigator.geolocation.getCurrentPosition(
      async p=>{const n=await wxReverse(p.coords.latitude,p.coords.longitude);fetchWx(p.coords.latitude,p.coords.longitude,n||"Your location",body,false);},
      ()=>{ if(force)toast("Location blocked — using approximate IP location"); ipLocate(body); },
      {enableHighAccuracy:true,timeout:8000,maximumAge:force?0:300000});
  } else ipLocate(body);
}
async function wxReverse(lat,lon){ try{const r=await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);const j=await r.json();return [j.city||j.locality,j.countryCode].filter(Boolean).join(", ")||null;}catch(e){return null;} }
async function ipLocate(body){
  const tries=[
    async()=>{const j=await (await fetch("https://ipwho.is/")).json();if(j&&j.success!==false&&j.latitude)return{lat:j.latitude,lon:j.longitude,name:[j.city,j.region_code||j.country_code].filter(Boolean).join(", ")};throw 0;},
    async()=>{const j=await (await fetch("https://ipapi.co/json/")).json();if(j&&j.latitude)return{lat:j.latitude,lon:j.longitude,name:[j.city,j.region_code||j.country_code].filter(Boolean).join(", ")};throw 0;},
  ];
  for(const t of tries){ try{const r=await t();fetchWx(r.lat,r.lon,r.name,body,true);return;}catch(e){} }
  demoWx(body,"Demo City");
}
async function geocode(name,body){
  try{ const r=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1`);
    const j=await r.json(); if(j.results&&j.results[0]){const g=j.results[0];fetchWx(g.latitude,g.longitude,`${g.name}${g.admin1?", "+g.admin1:(g.country_code?", "+g.country_code:"")}`,body,false);} else toast("City not found"); }
  catch(e){ toast("Weather search failed"); }
}
async function fetchWx(lat,lon,place,body,approx){
  wxLast={lat,lon,place,approx};
  try{ const u=`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=6&temperature_unit=${wxUnit}&wind_speed_unit=${wxUnit==="fahrenheit"?"mph":"kmh"}`;
    const r=await fetch(u); const j=await r.json(); if(!j.current)throw 0; renderWx(j,place,body,false,approx); }
  catch(e){ demoWx(body,place); }
}
function demoWx(body,place){
  const h=new Date().getHours();
  const j={current:{temperature_2m:21,apparent_temperature:20,relative_humidity_2m:58,weather_code:1,wind_speed_10m:12},
    hourly:{time:Array.from({length:8},(_,i)=>`${String((h+i)%24).padStart(2,"0")}:00`),temperature_2m:[21,22,23,22,20,19,18,18],weather_code:[1,2,2,1,3,61,61,3]},
    daily:{time:["Mon","Tue","Wed","Thu","Fri"],weather_code:[1,2,61,3,0],temperature_2m_max:[23,21,18,20,25],temperature_2m_min:[14,13,12,13,15]}};
  renderWx(j,(place||"Demo City")+" · offline demo",body,true,false);
}
function renderWx(j,place,body,demo,approx){
  const cur=j.current, code=cur.weather_code, [desc,ico]=WX_CODE[code]||["—","🌡️"];
  $("#wx-bg",body).style.background=wxSky(code,cur.temperature_2m);
  const fx=$("#wx-fx",body); fx.innerHTML=""; fx.className="wx-sun";
  if([0,1].includes(code))fx.innerHTML='<div class="orb"></div>';
  else if((code>=51&&code<=82)||code>=95){fx.className="wx-rain";for(let i=0;i<40;i++){const d=el("div","drop");d.style.left=Math.random()*100+"%";d.style.animationDuration=(0.5+Math.random()*0.6)+"s";d.style.animationDelay=Math.random()*2+"s";fx.appendChild(d);}}
  // hourly starts at the CURRENT hour, not midnight
  let s=0; const t0=j.hourly.time;
  if(t0&&t0[0]&&String(t0[0]).includes("T")){ const now=Date.now(); s=t0.findIndex(t=>new Date(t).getTime()>=now-1800000); if(s<0)s=0; }
  const hrs=(t0||[]).slice(s,s+9).map((t,i)=>{const idx=s+i,hc=j.hourly.weather_code[idx],hi=(WX_CODE[hc]||["","🌡️"])[1],iso=String(t).includes("T"),label=i===0&&iso?"Now":(iso?t.slice(11,16):t);return `<div class="wx-hour"><small>${label}</small><div class="i">${hi}</div><b>${Math.round(j.hourly.temperature_2m[idx])}°</b></div>`;}).join("");
  const days=(j.daily.time||[]).slice(0,5).map((t,i)=>{const dc=j.daily.weather_code[i],di=(WX_CODE[dc]||["","🌡️"])[1],d=typeof t==="string"&&t.length>3?new Date(t).toLocaleDateString([], {weekday:"short"}):t;return `<div class="wx-day"><span class="d">${i===0?"Today":d}</span><span class="i">${di}</span><span class="r">${Math.round(j.daily.temperature_2m_min[i])}° — ${Math.round(j.daily.temperature_2m_max[i])}°</span></div>`;}).join("");
  const wu=wxUnit==="fahrenheit"?"mph":"km/h";
  $("#wx-main",body).innerHTML=`
    <div class="wx-now"><div class="wx-ico">${ico}</div><div><div class="wx-temp">${Math.round(cur.temperature_2m)}°</div></div></div>
    <div class="wx-place">${place}${approx?' <span style="opacity:.65;font-size:12px">· approx</span>':""}</div><div class="wx-desc">${desc} · feels ${Math.round(cur.apparent_temperature)}°</div>
    <div class="wx-stats">
      <div class="wx-stat"><small>Humidity</small><b>${cur.relative_humidity_2m}%</b></div>
      <div class="wx-stat"><small>Wind</small><b>${Math.round(cur.wind_speed_10m)} ${wu}</b></div>
      <div class="wx-stat"><small>Feels</small><b>${Math.round(cur.apparent_temperature)}°</b></div></div>
    <h3 class="sec" style="color:rgba(255,255,255,.7)">Hourly</h3><div class="wx-hours">${hrs}</div>
    <h3 class="sec" style="color:rgba(255,255,255,.7)">5-day</h3><div class="wx-days">${days}</div>
    ${demo?`<div class="br-note" style="color:rgba(255,255,255,.8);border-color:rgba(255,255,255,.3);margin-top:14px">Live data couldn't be reached here. On your own host it pulls real open-meteo forecasts — tap 📍 and allow location, or search a city.</div>`:approx?`<div class="faint" style="font-size:11px;margin-top:12px;color:rgba(255,255,255,.6)">Approximate IP location — tap 📍 and allow access for a precise forecast.</div>`:""}`;
}

/* ==================================================================
   SETTINGS + PERSONALIZE
   ================================================================== */
/* Each theme: accent pair, glass tint (+ opacity multiplier k), corner radius,
   procedural wallpaper style + palette (see lumin-design.js → WP), optional layout skin. */
const THEMES={
  ubuntu:{name:"Ubuntu",sub:"Noble silk · aubergine & ember",accent:"#e95420",accent2:"#a7310f",tint:"#1c0d19",k:1,radius:18,wp:"silk",seed:11,pal:["#24081c","#6a1c57","#ef6a2c","#ffc08a"]},
  kali:{name:"Kali",sub:"Dragonflow · midnight streams",accent:"#3f86ff",accent2:"#1b3a7a",tint:"#0a1020",k:1,radius:14,wp:"flow",seed:7,pal:["#02050d","#0a1834","#2f6fe8","#93dcff"]},
  fedora:{name:"Fedora",sub:"Bluefin · dusk dunes",accent:"#51a2da",accent2:"#294172",tint:"#0c1526",k:1,radius:16,wp:"dunes",seed:23,pal:["#050b1c","#173263","#3c6eb4","#b4d6ff"]},
  arch:{name:"Arch",sub:"Topographic contour",accent:"#1793d1",accent2:"#0c5f8a",tint:"#0a131a",k:1,radius:12,wp:"contour",seed:5,pal:["#060d12","#0e2533","#1793d1","#8be6ff"]},
  nobara:{name:"Nobara",sub:"Ultraviolet haze",accent:"#a56bff",accent2:"#6a35c9",tint:"#140b24",k:1,radius:18,wp:"silk",seed:42,pal:["#0d061c","#3e1a7e","#a56bff","#ff86dd"]},
  mint:{name:"Mint",sub:"Meadow silk",accent:"#5fbf7f",accent2:"#227a45",tint:"#0b1510",k:1,radius:16,wp:"silk",seed:88,pal:["#03100a","#11432a","#46b874","#d3f8de"]},
  glass:{name:"Liquid Glass",sub:"iOS · clear refractive glass",accent:"#0a84ff",accent2:"#5e5ce6",tint:"#0a0c16",k:.95,radius:26,wp:"bands",seed:3,cls:"theme-glass",pal:["#160f3d","#2a0f4a","#ff5e7e","#ff9f43","#ffd166","#3ec9ff","#6c5cff","#ff6bd6"]},
  kde:{name:"KDE Plasma",sub:"Breeze · Mint / Nobara layout",accent:"#3daee9",accent2:"#1d99f3",tint:"#25292e",k:1.9,radius:8,wp:"lowpoly",seed:19,cls:"theme-kde",noRefract:true,pal:["#081019","#10273c","#1b6fa8","#3daee9"]},
  christmas:{name:"Christmas",sub:"Silent night · snow, tree & lights",accent:"#e23b3b",accent2:"#1f8f4e",tint:"#0b1527",k:1.05,radius:18,wp:"xmas",seed:25,cls:"theme-xmas",special:"xmas"},
};
function hexA(hex,a){const n=parseInt(hex.slice(1),16);return`rgba(${n>>16&255},${n>>8&255},${n&255},${a})`;}
function applyTheme(key){ if(!THEMES[key])key="ubuntu"; const t=THEMES[key], changed=CFG.theme!==key; CFG.theme=key; const r=document.documentElement.style;
  r.setProperty("--accent",t.accent);r.setProperty("--accent-2",t.accent2);r.setProperty("--accent-soft",hexA(t.accent,.16));r.setProperty("--accent-glow",hexA(t.accent,.55));
  r.setProperty("--tint",t.tint); const p=t.pal||["#101826","#070b12"]; r.setProperty("--distro-bg-1",p[1]); r.setProperty("--distro-bg-2",p[0]);
  Object.values(THEMES).forEach(x=>{if(x.cls)document.body.classList.remove(x.cls);});
  if(t.cls)document.body.classList.add(t.cls);
  if(changed)CFG.radius=t.radius;          // a theme brings its own corner radius; the slider can still override it
  applyCfg();                              // re-tints glass, rebuilds lens maps, persists
  WP.render(key);
  if(t.special==="xmas")startXmas(); else stopXmas();
  if(window.Ach)Ach.trackTheme(key);
  $$(".theme-card").forEach(c=>c.classList.toggle("active",c.dataset.t===key));}
function buildSettings(body,ctx){
  const sections={personalize:"✨ Personalize",appearance:"🎨 Themes",accessibility:"♿ Accessibility",performance:"⚡ Performance",trophies:"🏆 Achievements",account:"👤 Account",display:"🖥️ Display",sound:"🔊 Sound",network:"🛜 Network",about:"ℹ️ About"};
  let sec=(ctx&&ctx.rec&&ctx.rec.opts&&sections[ctx.rec.opts.section])?ctx.rec.opts.section:"personalize";
  if(ctx&&ctx.rec)ctx.rec.setSection=s=>{ if(sections[s]){sec=s;render();} };
  body.innerHTML=`<div class="set-wrap"><div class="set-side">${Object.entries(sections).map(([k,v])=>`<div class="sl${k===sec?' active':''}" data-s="${k}">${v}</div>`).join("")}</div><div class="set-main" id="set-main"></div></div>`;
  function slider(key,label,min,max,unit){return `<div class="ctrl"><div class="lab"><b>${label}</b><span id="v-${key}">${CFG[key]}${unit||""}</span></div><input type="range" class="slider" id="s-${key}" min="${min}" max="${max}" value="${CFG[key]}"></div>`;}
  function render(){ $$(".sl",body).forEach(s=>s.classList.toggle("active",s.dataset.s===sec)); const m=$("#set-main",body);
    if(sec==="personalize"){
      m.innerHTML=`<h3 class="sec">Liquid glass</h3>
        ${slider("blur","Blur level",0,60,"px")}
        ${slider("acrylic","Glass opacity",10,95,"%")}
        ${slider("saturate","Saturation",80,250,"%")}
        ${slider("refract","Lens refraction",0,80,"px")}
        ${slider("bezel","Lens bezel width",6,48,"px")}
        ${slider("disperse","Prismatic dispersion",0,100,"%")}
        ${slider("glow","Specular rim",0,160,"%")}
        ${Glass.supported?"":`<div class="muted" style="font-size:12px;margin:-6px 0 14px">Lens refraction renders in Chromium browsers (Chrome, Edge, Brave, Opera). This browser shows frosted glass instead.</div>`}
        <h3 class="sec" style="margin-top:18px">Motion</h3>
        ${slider("speed","Animation speed",40,220,"%")}
        ${slider("bounce","Bounciness",0,100,"")}
        ${slider("radius","Corner radius",0,32,"px")}
        <div class="ctrl"><div class="lab"><b>Minimize animation</b></div>
          <div class="seg" id="seg-min">${["genie","suck","vacuum","pop","slide"].map(a=>`<button data-v="${a}" class="${CFG.minAnim===a?'on':''}">${a[0].toUpperCase()+a.slice(1)}</button>`).join("")}</div></div>
        <div class="ctrl"><div class="lab"><b>Open animation</b></div>
          <div class="seg" id="seg-open">${["pop","fade","flip","genie"].map(a=>`<button data-v="${a}" class="${CFG.openAnim===a?'on':''}">${a[0].toUpperCase()+a.slice(1)}</button>`).join("")}</div></div>
        <h3 class="sec" style="margin-top:18px">Cursor & effects</h3>
        <div class="ctrl"><div class="lab"><b>Crosshair cursor</b></div>
          <div class="seg" id="seg-xhair">${["none","dot","cross","ring","spin"].map(a=>`<button data-v="${a}" class="${CFG.crosshair===a?'on':''}">${a==="spin"?"Animated":a[0].toUpperCase()+a.slice(1)}</button>`).join("")}</div></div>
        <div class="set-row"><div><b>Prismatic rim</b><div class="muted" style="font-size:12px">Rainbow light split along glass edges</div></div><div class="toggle ${CFG.rainbow?'on':''}" id="t-rainbow"><b></b></div></div>
        <div class="set-row"><div><b>Window jiggle</b><div class="muted" style="font-size:12px">Windows lean into motion & spring back</div></div><div class="toggle ${CFG.jiggle?'on':''}" id="t-jiggle"><b></b></div></div>
        <div class="set-row"><div><b>Aurora wallpaper</b><div class="muted" style="font-size:12px">Animated radiance</div></div><div class="toggle ${CFG.aurora?'on':''}" id="t-aurora"><b></b></div></div>
        <div class="set-row"><div><b>Shimmer sweeps</b><div class="muted" style="font-size:12px">Light sweep on surfaces</div></div><div class="toggle ${CFG.shimmer?'on':''}" id="t-shimmer"><b></b></div></div>
        <div class="set-row"><div><b>Dynamic light</b><div class="muted" style="font-size:12px">Glass highlights follow your cursor</div></div><div class="toggle ${CFG.sheenFx?'on':''}" id="t-sheen"><b></b></div></div>
        <div class="set-row"><div><b>Liquid lens</b><div class="muted" style="font-size:12px">Real edge refraction + dispersion of what's behind the glass (GPU)</div></div><div class="toggle ${CFG.refractFx?'on':''}" id="t-refract"><b></b></div></div>
        <button class="btn" id="reset-cfg" style="margin-top:6px">↺ Reset to defaults</button>`;
      ["blur","acrylic","saturate","refract","bezel","disperse","glow","speed","bounce","radius"].forEach(k=>{const s=$("#s-"+k,m);s.oninput=()=>{CFG[k]=+s.value;const unit={blur:"px",acrylic:"%",saturate:"%",refract:"px",bezel:"px",disperse:"%",glow:"%",speed:"%",bounce:"",radius:"px"}[k];$("#v-"+k,m).textContent=CFG[k]+unit;applyCfg();};});
      $("#seg-min",m).querySelectorAll("button").forEach(b=>b.onclick=()=>{CFG.minAnim=b.dataset.v;applyCfg();$("#seg-min",m).querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));});
      $("#seg-open",m).querySelectorAll("button").forEach(b=>b.onclick=()=>{CFG.openAnim=b.dataset.v;applyCfg();$("#seg-open",m).querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));});
      $("#seg-xhair",m).querySelectorAll("button").forEach(b=>b.onclick=()=>{CFG.crosshair=b.dataset.v;applyCfg();$("#seg-xhair",m).querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));});
      $("#t-rainbow",m).onclick=e=>{CFG.rainbow=!CFG.rainbow;e.currentTarget.classList.toggle("on",CFG.rainbow);applyCfg();};
      $("#t-jiggle",m).onclick=e=>{CFG.jiggle=!CFG.jiggle;e.currentTarget.classList.toggle("on",CFG.jiggle);applyCfg();};
      $("#t-aurora",m).onclick=e=>{CFG.aurora=!CFG.aurora;e.currentTarget.classList.toggle("on",CFG.aurora);applyCfg();};
      $("#t-shimmer",m).onclick=e=>{CFG.shimmer=!CFG.shimmer;e.currentTarget.classList.toggle("on",CFG.shimmer);applyCfg();};
      $("#t-sheen",m).onclick=e=>{CFG.sheenFx=!CFG.sheenFx;e.currentTarget.classList.toggle("on",CFG.sheenFx);applyCfg();};
      $("#t-refract",m).onclick=e=>{CFG.refractFx=!CFG.refractFx;e.currentTarget.classList.toggle("on",CFG.refractFx);applyCfg();if(CFG.refractFx)toast("Refraction on — toggle off if it feels heavy");};
      $("#reset-cfg",m).onclick=()=>{const th=CFG.theme;CFG=Object.assign({},CFG_DEFAULT,{theme:th,wall:CFG.wall,ach:CFG.ach,achp:CFG.achp});applyCfg();applyTheme(th);render();toast("Reset to defaults");};
    }
    else if(sec==="appearance"){
      m.innerHTML=`<h3 class="sec">Themes</h3><div class="muted" style="font-size:12.5px;margin:-4px 0 14px">Each theme renders its own wallpaper at your screen's full resolution (up to 4K).</div><div class="theme-grid">${Object.entries(THEMES).map(([k,t])=>themeCardHTML(k,t)).join("")}</div><div id="wall-pick"></div>`;
      fillThumbs(m);
      $$(".theme-card",m).forEach(c=>c.onclick=()=>{ if(c.dataset.t===CFG.theme)return; applyTheme(c.dataset.t);toast("Theme → "+THEMES[c.dataset.t].name); if(typeof renderWallPicker==="function")renderWallPicker($("#wall-pick",m)); });
      if(typeof renderWallPicker==="function")renderWallPicker($("#wall-pick",m));
    }
    else if(sec==="accessibility"){
      const rows=[["reduceMotion","Reduce motion","Minimise animations & slow the snow"],["highContrast","High contrast","Stronger text & borders"],["largeUI","Larger text & controls","Scale the whole interface up"],["reduceTransparency","Reduce transparency","More solid panels, lighter blur"],["dyslexiaFont","Readable font","Dyslexia-friendly spacing & weight"]];
      m.innerHTML=`<h3 class="sec">Accessibility</h3>`+rows.map(r=>`<div class="set-row"><div><b>${r[1]}</b><div class="muted" style="font-size:12px">${r[2]}</div></div><div class="toggle ${CFG[r[0]]?'on':''}" data-a11y="${r[0]}"><b></b></div></div>`).join("")+`<p class="faint" style="font-size:11px;margin-top:10px">Reduce motion also honours your system's prefers-reduced-motion.</p>`;
      $$("[data-a11y]",m).forEach(t=>t.onclick=()=>{const k=t.dataset.a11y;CFG[k]=!CFG[k];t.classList.toggle("on",CFG[k]);applyCfg();});
    }
    else if(sec==="performance"){
      m.innerHTML=`<h3 class="sec">Performance mode</h3>
        <div class="ctrl"><div class="lab"><b>Preset</b><span id="v-perf">${CFG.perf}</span></div>
          <div class="seg" id="seg-perf">${["battery","balanced","ultra"].map(p=>`<button data-v="${p}" class="${CFG.perf===p?'on':''}">${p[0].toUpperCase()+p.slice(1)}</button>`).join("")}</div></div>
        <div class="muted" style="font-size:12.5px;margin:12px 2px;line-height:1.7">
          <b>Battery</b> — low blur, aurora/sheen/refraction off, snow slowed. Longest battery life.<br>
          <b>Balanced</b> — the default mix.<br>
          <b>Ultra</b> — everything available; flip on Ambient sheen & Liquid refraction in Personalize for the richest glass.</div>
        <div class="set-row"><div><b>GPU-composited animations</b><div class="muted" style="font-size:12px">Uncapped rAF — runs at your display's native 120/144/240Hz</div></div><span style="color:var(--ok)">native</span></div>
        <div class="set-row"><div><b>Live FPS meter</b><div class="muted" style="font-size:12px">Shows a frame-rate readout in the top bar</div></div><div class="toggle ${window.LUMIN_FPS?'on':''}" id="t-fps"><b></b></div></div>`;
      $("#seg-perf",m).querySelectorAll("button").forEach(b=>b.onclick=()=>{applyPerf(b.dataset.v);render();});
      $("#t-fps",m).onclick=e=>{window.LUMIN_FPS=!window.LUMIN_FPS;e.currentTarget.classList.toggle("on",window.LUMIN_FPS);toggleFps();};
    }
    else if(sec==="account"){
      if(SESSION.kind==="account"){
        m.innerHTML=`<h3 class="sec">Account</h3>
          <div class="set-row"><div><b>Signed in</b><div class="muted" style="font-size:12px">@${escapeHtml(SESSION.user)}</div></div><span style="color:var(--ok)">● active</span></div>
          <div class="set-row"><div><b>Preferences & history</b><div class="muted" style="font-size:12px">Saved & AES-encrypted in this browser</div></div><span style="color:var(--ok)">synced</span></div>
          <button class="btn" id="acc-logout" style="margin-top:10px">↩ Log out</button>
          <button class="btn" id="acc-del" style="margin-top:8px">🗑 Delete this account</button>
          <p class="faint" style="font-size:11px;margin-top:12px">🔒 Local-only account. Password is PBKDF2-SHA256 hashed with a random salt (120k iterations); settings & history are AES-GCM encrypted with a key derived from your password. Nothing leaves this browser — this is privacy on your device, not server-grade security.</p>`;
        $("#acc-logout",m).onclick=()=>logout();
        let armed=false; $("#acc-del",m).onclick=async e=>{ if(!armed){armed=true;e.currentTarget.textContent="⚠ Click again to delete permanently";return;} if(window.FSX)await FSX.purge(); const a=loadAccounts();delete a[SESSION.user];saveAccounts(a);toast("Account deleted");logout(); };
      } else {
        m.innerHTML=`<h3 class="sec">Account</h3>
          <div class="set-row"><div><b>Current session</b><div class="muted" style="font-size:12px">${SESSION.kind==="guest"?"Guest — nothing is saved":"This device — settings saved locally, no account"}</div></div><span class="muted">${sessionLabel()}</span></div>
          <button class="btn primary" id="acc-open" style="margin-top:12px">🔑 Log in or create account</button>
          <p class="faint" style="font-size:11px;margin-top:12px">A local account saves your preferences & browsing history (AES-encrypted). Guest mode saves nothing. Use a throwaway password — never a real one.</p>`;
        $("#acc-open",m).onclick=()=>showGate();
      }
    }
    else if(sec==="display"){m.innerHTML=`<h3 class="sec">Display</h3>
      <div class="set-row"><div><b>Resolution</b><div class="muted" style="font-size:12px">Responsive</div></div><span class="muted">${innerWidth}×${innerHeight}</span></div>
      <div class="set-row"><div><b>Brightness</b></div><input type="range" class="slider" style="width:160px" min="40" max="100" value="100" oninput="document.getElementById('screen').style.filter='brightness('+this.value/100+')'"></div>
      <div class="set-row"><div><b>Night light</b></div><div class="toggle" id="t-night"><b></b></div></div>
      <div class="set-row"><div><b>Refresh</b><div class="muted" style="font-size:12px">Animations are GPU-composited & uncapped — they run at your display's native rate (120/144/240Hz).</div></div><span style="color:var(--ok)">native</span></div>`;
      $("#t-night",m).onclick=e=>{e.currentTarget.classList.toggle("on");$("#screen").style.filter=e.currentTarget.classList.contains("on")?"sepia(.28) saturate(1.1)":"";};}
    else if(sec==="sound"){m.innerHTML=`<h3 class="sec">Sound</h3><div class="set-row"><div><b>Output volume</b></div><input type="range" class="slider" style="width:180px" min="0" max="100" value="70"></div><div class="set-row"><div><b>System sounds</b></div><div class="toggle on"><b></b></div></div>`;}
    else if(sec==="network"){m.innerHTML=`<h3 class="sec">Network</h3><div class="set-row"><div><b>GodlyNet 5G</b><div class="muted" style="font-size:12px">Virtual adapter</div></div><span style="color:var(--ok)">● Online</span></div><div class="set-row"><div><b>VPN</b></div><div class="toggle"><b></b></div></div><div class="set-row"><div><b>Proxy engine</b><div class="muted" style="font-size:12px">Set in Nova → godly://proxy</div></div><span class="muted">${ENGINE_NAME[window.LUMIN_ENGINE||"none"]}</span></div><div class="set-row"><div><b>Wisp relay</b></div><span class="muted">${window.LUMIN_PROXY||"not set"}</span></div>`;}
    else if(sec==="trophies"&&typeof renderTrophies==="function"){ renderTrophies(m); }
    else { m.innerHTML=`<div style="padding:4px 0">${aboutHTML()}</div><div style="display:flex;gap:8px;flex-wrap:wrap;padding:0 24px 16px"><button class="btn primary" id="ab-tour">🧭 Replay the tour</button><button class="btn" id="ab-ach">🏆 Achievements</button></div>`;
      $("#ab-tour",m).onclick=()=>{ if(window.Tour)Tour.start(); }; $("#ab-ach",m).onclick=()=>{sec="trophies";render();}; }
  }
  $$(".sl",body).forEach(s=>s.onclick=()=>{sec=s.dataset.s;render();}); render();
}

/* ----- Calculator ----- */
function buildCalc(body){
  body.innerHTML=`<div class="calc"><div class="calc-disp"><div class="prev" id="c-prev"></div><div id="c-cur">0</div></div><div class="calc-pad">
    <button class="ckey op" data-k="AC">AC</button><button class="ckey op" data-k="±">±</button><button class="ckey op" data-k="%">%</button><button class="ckey op" data-k="÷">÷</button>
    <button class="ckey" data-k="7">7</button><button class="ckey" data-k="8">8</button><button class="ckey" data-k="9">9</button><button class="ckey op" data-k="×">×</button>
    <button class="ckey" data-k="4">4</button><button class="ckey" data-k="5">5</button><button class="ckey" data-k="6">6</button><button class="ckey op" data-k="−">−</button>
    <button class="ckey" data-k="1">1</button><button class="ckey" data-k="2">2</button><button class="ckey" data-k="3">3</button><button class="ckey op" data-k="+">+</button>
    <button class="ckey wide" data-k="0">0</button><button class="ckey" data-k=".">.</button><button class="ckey eq" data-k="=">=</button></div></div>`;
  let cur="0",prev=null,op=null,fresh=false;const curD=$("#c-cur",body),prevD=$("#c-prev",body);
  const upd=()=>{curD.textContent=cur;prevD.textContent=prev!=null?`${prev} ${op||""}`:"";};
  const OPS={"+":(a,b)=>a+b,"−":(a,b)=>a-b,"×":(a,b)=>a*b,"÷":(a,b)=>b?a/b:"∞"};
  function press(k){if(k==="AC"){cur="0";prev=null;op=null;}else if("0123456789".includes(k)){cur=(cur==="0"||fresh)?k:cur+k;fresh=false;}else if(k==="."){if(!cur.includes("."))cur+=".";}else if(k==="±")cur=String(parseFloat(cur)*-1);else if(k==="%")cur=String(parseFloat(cur)/100);else if(k in OPS){if(op&&!fresh){const r=OPS[op](parseFloat(prev),parseFloat(cur));prev=String(+(+r).toFixed(10));cur=prev;}else prev=cur;op=k;fresh=true;}else if(k==="="){if(op){const r=OPS[op](parseFloat(prev),parseFloat(cur));cur=String(+(+r).toFixed(10));prev=null;op=null;fresh=true;}}upd();}
  $$(".ckey",body).forEach(b=>b.onclick=()=>press(b.dataset.k));upd();
}
/* ----- About + Store ----- */
function aboutHTML(){return `<div class="neofetch">${typeof prismLogoHTML==="function"?prismLogoHTML():`<div class="logo">   ◢◣
  ◢████◣
 ◢██████◣
◢████████◣
 ▀██████▀
   ▀██▀</div>`}<div class="info"><div><b>GodlyOS</b> · web edition 2.1</div><div>────────────────────</div><div><b>Kernel</b> · WebKernel 6.9.0</div><div><b>DE</b> · Radiance (liquid glass)</div><div><b>Theme</b> · ${THEMES[CFG.theme].name}</div><div><b>Battery</b> · ${batInfo?batInfo.pct+"%"+(batInfo.charging?" ⚡":""):"…"}</div><div><b>Apps</b> · ${Object.keys(APPS).length} installed</div><div style="margin-top:10px" class="muted">Liquid-glass Linux that lives<br>entirely in your browser.</div></div></div>`;}
function buildAbout(body){body.innerHTML=aboutHTML();}
function buildStore(body){
  let tab="apps";
  body.innerHTML=`<div class="gl"><div class="gl-tabs">
    <button class="gl-tab on" data-t="apps">🧩 Apps</button>
    <button class="gl-tab" data-t="sources">🎮 Game Sources</button>
  </div><div id="store-body"></div></div>`;
  const render=()=>{$$(".gl-tab",body).forEach(t=>t.classList.toggle("on",t.dataset.t===tab));const c=$("#store-body",body);tab==="apps"?renderStoreApps(c):renderStoreSources(c);};
  $$(".gl-tab",body).forEach(t=>t.onclick=()=>{tab=t.dataset.t;render();}); render();
}
function renderStoreApps(c){
  const items=[["🔮","Obsidian","Productivity","Local markdown vault with linked notes & live preview.","obsidian"],["📘","Kate","Developer","Code editor with line numbers, tabs & syntax.","kate"],["🎮","Game Library","Entertainment","Arcade + LuminSDK + Zen GS + installable sources.","games"],["🌐","Nova Browser","Network","Frame-free browser with proxy engines.","browser"],["🌤️","Weather","Utilities","Acrylic live forecasts.","weather"],["🖥️","Terminal","System","A real-feeling Linux shell.","terminal"],["🧮","Calculator","Utilities","Fast arithmetic.","calc"],["📝","Text Editor","Productivity","Edit the virtual filesystem.","editor"],["📁","Files","System","Browse GodlyOS.","files"],["⚙️","Settings","System","Personalize everything.","settings"]];
  c.innerHTML=`<div class="gl-hero liquid" style="margin:0 0 18px"><h2>🧩 Linux Apps</h2><p>Pre-installed and ready. Click Open to launch any app.</p></div><div class="store-grid">${items.map(i=>`<div class="card liquid" style="padding:16px"><div style="display:flex;gap:12px;align-items:flex-start"><div style="width:48px;height:48px;flex:0 0 48px">${APPS[i[4]].icon}</div><div style="flex:1;min-width:0"><b>${i[1]}</b><div class="faint" style="font-size:11px;text-transform:uppercase;letter-spacing:.05em">${i[2]}</div><div class="muted" style="font-size:12.5px;margin:6px 0 10px">${i[3]}</div><button class="btn primary shimmer" data-a="${i[4]}" style="font-size:12px;padding:6px 14px">Open</button></div></div></div>`).join("")}</div>`;
  $$("[data-a]",c).forEach(b=>b.onclick=()=>spawn(b.dataset.a));
}
function renderStoreSources(c){
  c.innerHTML=`<div class="gl-hero liquid" style="margin:0 0 18px"><h2>🎮 Game Sources</h2><p>Add game networks & portals to your Game Library. Feed-based sources (💰 GameMonetize) list a live catalog you can play in-OS; the rest open on their own portal.</p></div><div class="store-grid" id="src-cards"></div>`;
  const grid=$("#src-cards",c);
  const draw=()=>{grid.innerHTML="";GAME_SOURCES.forEach(s=>{const on=installedSources.includes(s.id);
    const card=el("div","card liquid","");card.style.padding="16px";
    card.innerHTML=`<div style="display:flex;gap:12px;align-items:flex-start"><div style="font-size:32px">${s.icon}</div><div style="flex:1;min-width:0"><b>${s.name}</b> ${s.kind==="feed"?'<span class="src-badge live">live catalog</span>':'<span class="src-badge">portal</span>'}<div class="faint" style="font-size:11px;text-transform:uppercase;letter-spacing:.05em">${s.cat}</div><div class="muted" style="font-size:12px;margin:6px 0 10px">${s.note}</div><button class="btn ${on?'':'primary'} shimmer" data-i="${s.id}" style="font-size:12px;padding:6px 14px">${on?'✓ Installed · Remove':'⬇ Add to Library'}</button></div></div>`;
    card.querySelector("button").onclick=()=>{on?uninstallSource(s.id):installSource(s.id);on?toast(s.name+" removed"):toast(s.name+" added to Game Library");draw();};
    grid.appendChild(card);});};
  draw();
}

/* ==================================================================
   SHELL WIRING: battery, clock, power menu, boot
   ================================================================== */
let batInfo=null;
function initBattery(){
  const ico=$("#bat-ico"),pct=$("#bat-pct");
  function paint(){ if(!batInfo)return; pct.textContent=batInfo.pct+"%"; ico.textContent=batInfo.charging?"⚡":(batInfo.pct>80?"🔋":batInfo.pct>40?"🔋":batInfo.pct>15?"🪫":"🪫"); }
  if(navigator.getBattery){ navigator.getBattery().then(b=>{
    const up=()=>{batInfo={pct:Math.round(b.level*100),charging:b.charging,supported:true};paint();};
    up(); b.addEventListener("levelchange",up); b.addEventListener("chargingchange",up);
  }).catch(()=>{batInfo={pct:86,charging:false,supported:false};paint();}); }
  else { batInfo={pct:86,charging:false,supported:false}; paint(); }
}
function toast(msg){const t=el("div","toast acrylic liquid",msg);$("#toasts").appendChild(t);Glass.attach(t,"toast");setTimeout(()=>{t.style.transition="opacity .4s,transform .4s";t.style.opacity="0";t.style.transform="translateY(10px) scale(.9)";setTimeout(()=>{Glass.detach(t);t.remove();},400);},2600);}
let _fpsRaf=null;
function toggleFps(){ let m=$("#fps-meter");
  if(window.LUMIN_FPS){ if(!m){m=el("span","ti",'<b id="fps-val">–</b> fps');m.id="fps-meter";const tray=$(".tray");if(tray)tray.insertBefore(m,tray.firstChild);} let last=performance.now(),frames=0;
    const loop=t=>{ if(!window.LUMIN_FPS)return; frames++; if(t-last>=500){const v=$("#fps-val");if(v)v.textContent=Math.round(frames*1000/(t-last));frames=0;last=t;} _fpsRaf=requestAnimationFrame(loop); }; _fpsRaf=requestAnimationFrame(loop); }
  else { if(m)m.remove(); cancelAnimationFrame(_fpsRaf); } }
function clockTick(){const d=new Date();$("#tb-clock").textContent=d.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});}
function wireShell(){
  $("#activities").onclick=()=>toggleLauncher();
  $("#tb-power").onclick=e=>{e.stopPropagation();$("#powermenu").classList.toggle("show");};
  document.addEventListener("click",e=>{if(!e.target.closest("#powermenu")&&!e.target.closest("#tb-power"))$("#powermenu").classList.remove("show");});
  $$("#powermenu [data-pm]").forEach(r=>r.onclick=()=>{const a=r.dataset.pm;$("#powermenu").classList.remove("show");if(a==="settings")spawn("settings");else if(a==="lock")lock();else if(a==="reboot"||a==="off")reboot(a);});
  const sb=$("#tb-snow"); if(sb)sb.onclick=()=>{ const n=snowClear(); toast(n>2?"❄ Snow cleared — watch it melt on the dock":"❄ Nothing to clear yet"); };
  $("#pm-bright").oninput=e=>$("#screen").style.filter="brightness("+e.target.value/100+")";
  $("#launch-search").oninput=e=>filterLauncher(e.target.value);
  $("#launch-search").onkeydown=e=>{if(e.key==="Enter"){const v=$(".lapp:not([style*='none'])");if(v)v.click();}if(e.key==="Escape")toggleLauncher(false);};
  document.addEventListener("keydown",e=>{if(e.key==="Escape")toggleLauncher(false);if((e.key==="Meta"||e.key==="OS")&&!e.repeat)toggleLauncher();});
  $("#launcher").onclick=e=>{if(e.target.id==="launcher")toggleLauncher(false);};
}
function lock(){const o=$("#boot");o.querySelector(".boot-logo").innerHTML=`🔒<small style="margin-top:14px">click to unlock</small>`;o.querySelector(".boot-ring").style.display="none";o.classList.remove("done");o.onclick=()=>{o.classList.add("done");o.onclick=null;};}
function reboot(mode){const o=$("#boot");o.querySelector(".boot-ring").style.display="";o.querySelector(".boot-logo").innerHTML=`GodlyOS<small>${mode==="off"?"powering off…":"restarting…"}</small>`;o.classList.remove("done");
  setTimeout(()=>{if(mode==="off"){o.querySelector(".boot-ring").style.display="none";o.querySelector(".boot-logo").innerHTML=`⏻<small style="margin-top:14px">click to power on</small>`;o.onclick=()=>location.reload();}else location.reload();},1400);}
const BOOT_LINES=["[ ok ] mounting virtual filesystem","[ ok ] starting Godly window manager","[ ok ] compositing liquid-glass surfaces","[ ok ] registering service worker","[ ok ] probing battery & sensors","[ ok ] loading LuminSDK + Zen GS adapters","[ ok ] welcome to GodlyOS"];
function boot(){const log=$("#boot-log");let i=0;const iv=setInterval(()=>{if(i<BOOT_LINES.length){log.innerHTML=`<span>${BOOT_LINES[i]}</span>`;i++;}else{clearInterval(iv);setTimeout(()=>{$("#boot").classList.add("done");setTimeout(()=>toast("💠 Welcome to GodlyOS"),700);},420);}},220);}
function registerSW(){ if(!("serviceWorker" in navigator))return; navigator.serviceWorker.register("sw.js").catch(()=>{ /* works once hosted; file:// / sandbox may block */ }); }

/* ---------------- init ---------------- */
window.addEventListener("DOMContentLoaded",()=>{
  applyCfg(); applyTheme(CFG.theme);
  buildChrome(); wireShell(); initBattery(); initCrosshair();
  clockTick(); setInterval(clockTick,20000);
  registerSW(); boot();
  setTimeout(()=>showGate(),1850);
  setTimeout(()=>{ if(!$("#gate.show")&&!(window.Tour&&Tour.active()))spawn("about"); },2600);
});
