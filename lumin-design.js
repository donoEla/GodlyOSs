/* ==================================================================
   GodlyOS — lumin-design.js
   · Icon set        : hand-built SVG squircle app icons
   · Glass           : iOS-style liquid glass — per-element SVG lens filter
                       (edge refraction + RGB prismatic dispersion) used as
                       backdrop-filter, plus a cursor-tracked specular rim
   · WP              : procedural wallpapers rendered at device res (≤4K)
   · Xmas            : hanging C9 light string for the Christmas theme
   Loaded after luminos.js; everything here is called from luminos.js at
   DOMContentLoaded, so load order is safe.
   ================================================================== */
"use strict";

/* ------------------------------------------------------------------ */
/*  ICONS                                                              */
/* ------------------------------------------------------------------ */
const SQUIRCLE="M32 1C7 1 1 7 1 32s6 31 31 31 31-6 31-31S57 1 32 1z";
const ICON_GRAD={files:["#62bcff","#1b63ea"],terminal:["#545b6b","#121418"],editor:["#ffd970","#f08c00"],obsidian:["#be9bff","#5320b0"],
  kate:["#50d4ff","#1f4fe0"],browser:["#46ead6","#2a62ff"],games:["#ff8199","#cf1446"],weather:["#86cdff","#2a72f2"],
  store:["#7fb0ff","#8536ff"],settings:["#c3cad4","#4d5866"],calc:["#ffb86e","#ea520c"],about:["#ffa3e8","#6d56ff"],
  viewer:["#ffb86b","#ff3f86"],trophies:["#ffe27a","#ef8f00"]};
function gearPath(cx,cy,ro,ri,n){ let d=""; for(let i=0;i<n;i++){ const a=i*2*Math.PI/n;
    const pts=[[ri,a-.40],[ro,a-.20],[ro,a+.20],[ri,a+.40]];
    pts.forEach(([r,t],j)=>{ d+=(i===0&&j===0?"M":"L")+(cx+Math.sin(t)*r).toFixed(2)+" "+(cy-Math.cos(t)*r).toFixed(2); }); }
  return d+"Z M"+(cx+6.5)+" "+cy+"A6.5 6.5 0 1 0 "+(cx-6.5)+" "+cy+"A6.5 6.5 0 1 0 "+(cx+6.5)+" "+cy+"Z"; }
const ICON_GLYPH={
  files:`<path d="M13 22.5a4 4 0 0 1 4-4h9.2l3.6 3.6H47a4 4 0 0 1 4 4V29H13z" fill="#fff" opacity=".62"/><path d="M11 28.5a3 3 0 0 1 3-3h36a3 3 0 0 1 3 3l-1.7 15.6a4.5 4.5 0 0 1-4.5 4H17.2a4.5 4.5 0 0 1-4.5-4z" fill="#fff"/>`,
  terminal:`<rect x="11" y="13" width="42" height="38" rx="7" fill="#06080b" opacity=".55"/><path d="M19 25l8.5 7-8.5 7" fill="none" stroke="#7CFFB2" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M31 41h14" stroke="#fff" stroke-width="4.2" stroke-linecap="round"/>`,
  editor:`<path d="M20 12h16l10 10v27a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4V16a4 4 0 0 1 4-4z" fill="#fff"/><path d="M36 12v7a3 3 0 0 0 3 3h7z" fill="#ffe1a0"/><path d="M22 30h18M22 36h18M22 42h11" stroke="#f0a020" stroke-width="3" stroke-linecap="round"/>`,
  obsidian:`<path d="M32 9l14 13-4 24-10 9-10-9-4-24z" fill="#fff" opacity=".3"/><path d="M32 9l14 13-14 8z" fill="#fff" opacity=".96"/><path d="M32 9L18 22l14 8z" fill="#fff" opacity=".7"/><path d="M18 22l14 8-10 16z" fill="#fff" opacity=".48"/><path d="M46 22L32 30l10 16z" fill="#fff" opacity=".84"/><path d="M22 46l10-16 10 16-10 9z" fill="#fff" opacity=".6"/>`,
  kate:`<path d="M26 15c-5 0-6.5 2.8-6.5 7v4.2c0 3-1.4 5.3-4.5 5.8 3.1.5 4.5 2.8 4.5 5.8V42c0 4.2 1.5 7 6.5 7M38 15c5 0 6.5 2.8 6.5 7v4.2c0 3 1.4 5.3 4.5 5.8-3.1.5-4.5 2.8-4.5 5.8V42c0 4.2-1.5 7-6.5 7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="32" r="3.2" fill="#fff"/>`,
  browser:`<circle cx="32" cy="32" r="19.5" fill="#fff"/><circle cx="32" cy="32" r="16.3" fill="none" stroke="#3b82f6" stroke-width="1.5" stroke-dasharray="1 3.27" opacity=".55"/><path d="M43.5 20.5L35.5 35.5 28.5 28.5z" fill="#ff4d5e"/><path d="M20.5 43.5l8-15 7 7z" fill="#a3adbd"/><circle cx="32" cy="32" r="1.8" fill="#fff"/>`,
  games:`<path d="M21 23h22a10 10 0 0 1 9.7 7.6l2.4 9.8a6 6 0 0 1-10.2 5.5L40 41H24l-4.9 4.9a6 6 0 0 1-10.2-5.5l2.4-9.8A10 10 0 0 1 21 23z" fill="#fff"/><path d="M22 28.5v8M18 32.5h8" stroke="#d6194b" stroke-width="3.2" stroke-linecap="round"/><circle cx="40.5" cy="30" r="2.4" fill="#ffb020"/><circle cx="45.5" cy="34.5" r="2.4" fill="#2fb7ff"/>`,
  weather:`<circle cx="25" cy="25" r="9.5" fill="#ffd84d"/><path d="M25 9.5v3M25 37.5v3M9.5 25h3M37.5 25h3M14 14l2.1 2.1M36 14l-2.1 2.1M14 36l2.1-2.1" stroke="#ffd84d" stroke-width="2.6" stroke-linecap="round"/><path d="M23 50a9 9 0 0 1-1-17.9A12.5 12.5 0 0 1 45.6 29 9 9 0 1 1 46 50z" fill="#fff"/>`,
  store:`<path d="M16.5 24.5h31l-2.6 23.8a4.5 4.5 0 0 1-4.5 4H23.6a4.5 4.5 0 0 1-4.5-4z" fill="#fff"/><path d="M25 27v-5.5a7 7 0 0 1 14 0V27" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><path d="M26 33a6 6 0 0 0 12 0" fill="none" stroke="#7b4dff" stroke-width="3" stroke-linecap="round"/>`,
  settings:`<path d="${gearPath(32,32,20,15,9)}" fill="#fff" fill-rule="evenodd"/><circle cx="32" cy="32" r="10.5" fill="none" stroke="#fff" stroke-width="1.2" opacity=".5"/>`,
  calc:`<rect x="14" y="14" width="16" height="16" rx="4.5" fill="#fff"/><rect x="34" y="14" width="16" height="16" rx="4.5" fill="#fff" opacity=".86"/><rect x="14" y="34" width="16" height="16" rx="4.5" fill="#fff" opacity=".86"/><rect x="34" y="34" width="16" height="16" rx="4.5" fill="#fff"/><path d="M22 18.5v7M18.5 22h7M38.5 22h7M18.8 38.8l6.4 6.4M25.2 38.8l-6.4 6.4M38.5 40h7M38.5 44h7" stroke="#ea520c" stroke-width="2.4" stroke-linecap="round"/>`,
  viewer:`<rect x="11" y="15" width="42" height="34" rx="6" fill="#fff"/><circle cx="23" cy="26" r="4.2" fill="#ffb020"/><path d="M14 46l11.5-12 7.5 7.5 6-6L50 46z" fill="#ff4f8b"/><path d="M14 46l11.5-12 4 4" fill="none" stroke="#fff" stroke-width="1.2" opacity=".5"/>`,
  trophies:`<path d="M22 13h20v11a10 10 0 0 1-20 0z" fill="#fff"/><path d="M22 16.5h-5.5a6.5 6.5 0 0 0 6.2 9.5M42 16.5h5.5a6.5 6.5 0 0 1-6.2 9.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/><rect x="29" y="33" width="6" height="7" fill="#fff"/><rect x="22.5" y="40" width="19" height="7" rx="2.5" fill="#fff"/><path d="M32 16.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="#ef8f00"/>`,
  about:`<path d="M32 11c1.6 11 7.2 16.6 18.5 18.5C39.2 31.4 33.6 37 32 48c-1.6-11-7.2-16.6-18.5-18.5C24.8 27.6 30.4 22 32 11z" fill="#fff"/><path d="M46 39c.6 3.6 2.4 5.4 6 6-3.6.6-5.4 2.4-6 6-.6-3.6-2.4-5.4-6-6 3.6-.6 5.4-2.4 6-6z" fill="#fff" opacity=".8"/>`,
};
function Icon(k){
  if(!ICON_GLYPH[k])return "";
  return `<svg class="ico" viewBox="0 0 64 64" aria-hidden="true"><path d="${SQUIRCLE}" fill="url(#ig-${k})"/><g class="ico-g">${ICON_GLYPH[k]}</g><path d="M32 1C7 1 1 7 1 32h62C63 7 57 1 32 1z" fill="url(#ig-gloss)"/><path d="${SQUIRCLE}" fill="none" stroke="rgba(255,255,255,.32)" stroke-width="1"/></svg>`;
}
(function injectIconDefs(){
  const d=document.createElement("div");
  d.innerHTML=`<svg id="lumin-defs" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>
    ${Object.entries(ICON_GRAD).map(([k,[a,b]])=>`<linearGradient id="ig-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join("")}
    <linearGradient id="ig-gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".30"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  </defs></svg>`;
  document.body.appendChild(d.firstElementChild);
  for(const k in APPS) if(ICON_GLYPH[k]) APPS[k].icon=Icon(k);   // swap emoji for the icon set
})();

/* ------------------------------------------------------------------ */
/*  GLASS — liquid lens refraction with prismatic dispersion           */
/* ------------------------------------------------------------------ */
const Glass=(()=>{
  const NS="http://www.w3.org/2000/svg";
  const ua=navigator.userAgent;
  // SVG filters inside backdrop-filter only render in Chromium engines
  const supported=/Chrome\/\d+/.test(ua)&&!/Firefox/.test(ua);
  const items=new Map(); const maps=new Map(); let host=null, uid=0;
  const ro=("ResizeObserver" in window)?new ResizeObserver(es=>es.forEach(e=>{const it=items.get(e.target); if(it)schedule(it);})):null;

  function svgHost(){ if(host)return host; host=document.createElementNS(NS,"svg"); host.setAttribute("aria-hidden","true");
    host.style.cssText="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none"; document.body.appendChild(host); return host; }

  /* Displacement map: R,G = inward surface normal × lens profile inside the
     bezel band of a rounded rectangle (128 = no shift). Rendered at half res. */
  function mapURL(W,H,R,B){
    const key=W+"x"+H+"r"+R+"b"+B; if(maps.has(key))return maps.get(key);
    const s=.5, w=Math.max(2,Math.round(W*s)), h=Math.max(2,Math.round(H*s)), b=Math.max(1,B*s);
    const hw=w/2, hh=h/2, ir=Math.min(Math.max(R*s,b),hw,hh);
    const c=document.createElement("canvas"); c.width=w; c.height=h;
    const x=c.getContext("2d"), img=x.createImageData(w,h), d=img.data;
    for(let j=0;j<h;j++){ const py=j+.5-hh, ay=Math.abs(py), qy=ay-(hh-ir), sy=py<0?-1:1;
      for(let i=0;i<w;i++){ const o=(j*w+i)<<2, px=i+.5-hw, ax=Math.abs(px), qx=ax-(hw-ir), sx=px<0?-1:1;
        let dist, nx=0, ny=0;
        if(qx>0&&qy>0){ const l=Math.hypot(qx,qy)||1; dist=ir-l; nx=qx/l*sx; ny=qy/l*sy; }
        else if(qx>qy){ dist=hw-ax; nx=sx; } else { dist=hh-ay; ny=sy; }
        let r8=128,g8=128;
        if(dist<b){ const t=1-Math.max(0,dist)/b;               // 0 at inner edge of bezel → 1 at rim
          const m=.3*t+.7*(1-Math.sqrt(Math.max(0,1-t*t)));     // convex squircle lens profile
          r8=128-nx*m*127; g8=128-ny*m*127; }                   // sample inward → edge magnification
        d[o]=r8; d[o+1]=g8; d[o+2]=128; d[o+3]=255; } }
    x.putImageData(img,0,0); const url=c.toDataURL();
    if(maps.size>80)maps.clear(); maps.set(key,url); return url;
  }

  function make(tag,attrs,parent){ const n=document.createElementNS(NS,tag); for(const k in attrs)n.setAttribute(k,attrs[k]); if(parent)parent.appendChild(n); return n; }
  function buildFilter(it){
    const id="lg"+(++uid); const f=make("filter",{id,x:0,y:0,width:10,height:10,filterUnits:"userSpaceOnUse",primitiveUnits:"userSpaceOnUse","color-interpolation-filters":"sRGB"},svgHost());
    const img=make("feImage",{x:0,y:0,width:10,height:10,preserveAspectRatio:"none",result:"map"},f);
    const disp=[], ch=["1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0","0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0","0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"];
    ["R","G","B"].forEach((c,i)=>{ disp.push(make("feDisplacementMap",{in:"SourceGraphic",in2:"map",scale:20,xChannelSelector:"R",yChannelSelector:"G",result:"d"+c},f));
      make("feColorMatrix",{in:"d"+c,type:"matrix",values:ch[i],result:"c"+c},f); });
    make("feBlend",{in:"cR",in2:"cG",mode:"screen",result:"rg"},f);
    make("feBlend",{in:"rg",in2:"cB",mode:"screen"},f);
    Object.assign(it,{id,f,img,disp});
  }
  function enabled(){ const t=(typeof THEMES!=="undefined"&&THEMES[CFG.theme])||{};
    return supported&&CFG.refractFx&&!CFG.reduceTransparency&&!t.noRefract; }
  function scales(){ const s=+CFG.refract||0, sp=(+CFG.disperse||0)/100*.45; return [s,s*(1+sp),s*(1+2*sp)]; }
  function build(it){
    const el=it.el; if(!el.isConnected)return;
    const W=Math.round(el.offsetWidth), H=Math.round(el.offsetHeight); if(W<8||H<8)return;
    const R=parseFloat(getComputedStyle(el).borderTopLeftRadius)||0;
    const B=Math.max(4,Math.min(+CFG.bezel||22,W/2-2,H/2-2));
    const D=Math.ceil(Math.hypot(W,H))+4, G=Math.round(Math.min(1000,Math.max(W,H)*1.1));
    if(it.spin&&it.D!==D){ it.D=D; Object.assign(it.spin.style,{width:D+"px",height:D+"px"}); }
    if(it.glint&&it.G!==G){ it.G=G; Object.assign(it.glint.style,{width:G+"px",height:G+"px"}); }
    it.W=W; it.H=H;
    if(!it.f)buildFilter(it);
    for(const n of [it.f,it.img]){ n.setAttribute("width",W); n.setAttribute("height",H); }
    const k=W+"|"+H+"|"+R+"|"+B; if(it.k!==k){ it.img.setAttribute("href",mapURL(W,H,R,B)); it.k=k; }
    paint(it);
  }
  function paint(it){
    const st=it.el.style;
    if(!enabled()){ st.backdropFilter=""; st.webkitBackdropFilter=""; return; }
    // the full lens runs on the dock, bars, menus and the FOCUSED window; background windows get plain
    // frosted glass unless the Ultra preset is on (each lens is several full-size filter passes per frame)
    const lite=it.paused||(it.role==="window"&&CFG.perf!=="ultra"&&!it.el.classList.contains("focused"));
    if(lite){ const v=`blur(${CFG.blur}px) saturate(${(CFG.saturate/100).toFixed(2)})`; if(st.backdropFilter!==v){ st.backdropFilter=v; st.webkitBackdropFilter=v; } return; }
    const sc=scales(); it.disp.forEach((d,i)=>d.setAttribute("scale",sc[i].toFixed(1)));
    const v=`blur(${Math.round(CFG.blur*(it.role==="toast"?.7:1))}px) url(#${it.id}) saturate(${(CFG.saturate/100).toFixed(2)}) brightness(1.04)`;
    st.backdropFilter=v; st.webkitBackdropFilter=v;
  }
  function schedule(it){ clearTimeout(it.t); it.t=setTimeout(()=>build(it),it.k?90:0); }
  return {
    supported,
    attach(el,role="panel"){ if(!el||items.has(el))return; const it={el,role}; items.set(el,it); el.classList.add("lg");
      // GPU light layers: moved only with transform (no style recalc / repaint per pointer move)
      const rim=document.createElement("span"); rim.className="lg-rim"; rim.innerHTML="<i></i>";
      const sh=document.createElement("span"); sh.className="lg-sheen"; sh.innerHTML="<i></i>";
      el.prepend(sh); el.prepend(rim); it.spin=rim.firstChild; it.glint=sh.firstChild;
      if(ro)ro.observe(el); schedule(it); },
    detach(el){ const it=items.get(el); if(!it)return; clearTimeout(it.t); if(ro)ro.unobserve(el); if(it.f)it.f.remove(); items.delete(el); },
    items,
    // while a surface moves/resizes, Balanced mode swaps the lens for plain frosted blur (Ultra keeps it)
    pause(el){ const it=items.get(el); if(!it||CFG.perf==="ultra")return; it.paused=true; paint(it); },
    resume(el){ const it=items.get(el); if(!it||!it.paused)return; it.paused=false; paint(it); },
    apply(){ items.forEach(it=>{ it.k=null; build(it); }); },        // config / theme changed
    refocus(){ items.forEach(it=>{ if(it.role==="window"&&it.f)paint(it); }); }, // focus moved → lens follows it
    each(fn){ items.forEach(it=>fn(it.el)); },
  };
})();

/* cursor-tracked specular light — rotates each surface's rim gradient toward the
   pointer and slides its sheen under it. Transform-only on dedicated GPU layers:
   reads all rects first, then writes, so there's no layout thrash. */
(function lightTracker(){
  let ev=null, raf=0;
  addEventListener("pointermove",e=>{ ev=e; if(!raf)raf=requestAnimationFrame(tick); },{passive:true});
  function tick(){ raf=0; if(!ev||!CFG.sheenFx||CFG.reduceMotion)return; const X=ev.clientX, Y=ev.clientY;
    const list=[...Glass.items.values()].filter(it=>it.spin&&it.el.offsetParent!==null&&(it.role!=="window"||CFG.perf==="ultra"||it.el.classList.contains("focused")));
    const rs=list.map(it=>it.el.getBoundingClientRect());
    list.forEach((it,i)=>{ const r=rs[i]; if(!r.width)return;
      const a=Math.atan2(X-(r.left+r.width/2),-(Y-(r.top+r.height/2)))*57.2958;
      if(Math.abs((it.la??999)-a)>.4){ it.la=a; it.spin.style.transform=`translate(-50%,-50%) rotate(${a.toFixed(1)}deg)`; }
      const G=it.G||400, lx=(X-r.left)/(r.width/(it.W||r.width)), ly=(Y-r.top)/(r.height/(it.H||r.height));
      it.glint.style.transform=`translate(${(lx-G/2).toFixed(0)}px,${(ly-G/2).toFixed(0)}px)`; });
  }
})();
/* ------------------------------------------------------------------ */
/*  WALLPAPERS — procedural, rendered at device resolution (≤ 3840w)   */
/* ------------------------------------------------------------------ */
const WP=(()=>{
  const hex=h=>{h=h.replace("#","");if(h.length===3)h=h.replace(/./g,c=>c+c);const n=parseInt(h,16);return[n>>16&255,n>>8&255,n&255];};
  const rgba=(c,a)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  const WHITE=[255,255,255], BLACK=[0,0,0];
  function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
  function field(r,oct){ const w=[]; let n=0;
    for(let i=0;i<oct;i++){ const a=r()*6.283, f=(.9+r()*1.4)*Math.pow(1.9,i), amp=1/Math.pow(1.75,i); w.push([Math.cos(a)*f,Math.sin(a)*f,r()*6.283,amp]); n+=amp; }
    return (x,y)=>{ let s=0; for(const q of w)s+=Math.sin(x*q[0]+y*q[1]+q[2])*q[3]; return s/n; }; }
  function glow(x,cx,cy,rad,c,a,op="source-over"){ const g=x.createRadialGradient(cx,cy,0,cx,cy,rad);
    g.addColorStop(0,rgba(c,a)); g.addColorStop(.45,rgba(c,a*.45)); g.addColorStop(1,rgba(c,0));
    x.globalCompositeOperation=op; x.fillStyle=g; x.fillRect(cx-rad,cy-rad,rad*2,rad*2); x.globalCompositeOperation="source-over"; }
  function vignette(x,W,H,a){ const g=x.createRadialGradient(W/2,H*.48,Math.min(W,H)*.3,W/2,H/2,Math.hypot(W,H)*.62);
    g.addColorStop(0,"rgba(0,0,0,0)"); g.addColorStop(1,`rgba(0,0,0,${a})`); x.fillStyle=g; x.fillRect(0,0,W,H); }
  function grain(x,W,H,amt){ const im=x.getImageData(0,0,W,H), d=im.data; let s=1234567;
    for(let i=0;i<d.length;i+=4){ s=(s*1103515245+12345)&0x7fffffff; const n=((s>>16)&255)/255*amt*2-amt; d[i]+=n; d[i+1]+=n; d[i+2]+=n; }
    x.putImageData(im,0,0); }
  function lin(x,x0,y0,x1,y1,stops){ const g=x.createLinearGradient(x0,y0,x1,y1); stops.forEach(([o,c])=>g.addColorStop(o,c)); return g; }

  /* ---- silk: luminous folded ribbons (Ubuntu / Nobara / Mint) ---- */
  function silk(x,W,H,S,P,r){
    const c=P.map(hex);
    x.fillStyle=lin(x,0,0,W,H,[[0,rgba(mix(c[0],c[1],.6),1)],[.55,rgba(c[0],1)],[1,rgba(mix(c[0],BLACK,.5),1)]]); x.fillRect(0,0,W,H);
    glow(x,W*.74,H*.36,W*.7,c[2],.28); glow(x,W*.12,H*.95,W*.55,c[1],.5);
    x.globalCompositeOperation="lighter"; x.lineCap="round";
    const RB=[{y:.46,a:.17,f:1.05,tw:2.8,n:170,w:.24},{y:.66,a:.13,f:.75,tw:-2.2,n:120,w:.16},{y:.27,a:.09,f:1.5,tw:1.6,n:80,w:.1}];
    for(const rb of RB){ const p1=r()*6.283, p2=r()*6.283;
      for(let i=0;i<rb.n;i++){ const u=i/(rb.n-1), env=Math.sin(u*Math.PI);
        x.beginPath();
        for(let k=0;k<=170;k++){ const t=k/170, X=(-.05+t*1.1)*W;
          const Y=H*(rb.y+rb.a*.62*Math.sin(t*rb.f*6.283+p1+u*rb.tw)+rb.a*.34*Math.sin(t*rb.f*2.3*6.283+p2-u*rb.tw*.7)+(u-.5)*rb.w);
          k?x.lineTo(X,Y):x.moveTo(X,Y); }
        const al=.012+.05*env*env;
        x.strokeStyle=lin(x,0,0,W,0,[[0,rgba(c[1],al*.5)],[.4,rgba(c[2],al)],[.68,rgba(c[3],al*1.15)],[1,rgba(c[2],al*.4)]]);
        x.lineWidth=Math.max(.6,S*(.9+env*1.3)); x.stroke(); } }
    // specular crest
    glow(x,W*.6,H*.44,W*.22,c[3],.12,"lighter");
    x.globalCompositeOperation="source-over";
    for(let i=0;i<260*S*S+40;i++){ x.fillStyle=rgba(c[3],.15+r()*.35); x.beginPath(); x.arc(r()*W,r()*H,S*(.4+r()*1.2),0,6.283); x.fill(); }
    vignette(x,W,H,.55);
  }

  /* ---- flow: flow-field light streams (Kali) ---- */
  function flow(x,W,H,S,P,r){
    const c=P.map(hex);
    x.fillStyle=lin(x,0,0,W*.3,H,[[0,rgba(c[1],1)],[.6,rgba(c[0],1)],[1,rgba(mix(c[0],BLACK,.4),1)]]); x.fillRect(0,0,W,H);
    glow(x,W*.3,H*.55,W*.6,c[2],.22); glow(x,W*.85,H*.2,W*.4,c[3],.08);
    const f=field(r,5), base=1920*S, N=Math.round(Math.min(9000,2400*(W*H)/(base*base*.5625)));
    const river=u=>.55+.18*Math.sin(u*2.2+1.3)-.25*u;
    x.globalCompositeOperation="lighter"; x.lineCap="round";
    for(let n=0;n<N;n++){ let px=r()*W, py=r()*H; const u0=px/W, v0=py/H;
      const focus=.25+.75*Math.exp(-Math.pow(v0-river(u0),2)/.02);
      x.strokeStyle=rgba(mix(c[2],c[3],Math.pow(r(),1.6)),(.03+r()*.07)*focus*2.1); x.lineWidth=Math.max(.5,S*(.5+r()*1.2));
      x.beginPath(); x.moveTo(px,py);
      for(let k=0;k<70;k++){ const a=f(px/base*2.6,py/base*2.6)*5.2+.35; px+=Math.cos(a)*S*5; py+=Math.sin(a)*S*5; x.lineTo(px,py); }
      x.stroke(); }
    x.globalCompositeOperation="source-over"; vignette(x,W,H,.6);
  }

  /* ---- dunes: layered dusk ridges with rim light (Fedora) ---- */
  function dunes(x,W,H,S,P,r){
    const c=P.map(hex);
    x.fillStyle=lin(x,0,0,0,H,[[0,rgba(mix(c[0],c[1],.4),1)],[.45,rgba(c[1],1)],[.62,rgba(mix(c[2],c[3],.45),1)],[1,rgba(c[0],1)]]); x.fillRect(0,0,W,H);
    glow(x,W*.64,H*.42,W*.5,c[3],.42); glow(x,W*.64,H*.42,W*.12,WHITE,.35);
    const L=7;
    for(let i=0;i<L;i++){ const t=i/(L-1), base=H*(.42+.085*i), amp=H*(.035+.022*i), p=r()*6.283, f1=.8+r()*.9, f2=2.4+r()*1.6;
      const yAt=X=>base+amp*Math.sin(X/W*f1*6.283+p)+amp*.42*Math.sin(X/W*f2*6.283+p*1.7);
      const top=mix(mix(c[3],c[2],.35),c[1],Math.pow(t,.8)), bot=mix(top,c[0],.8);
      x.beginPath(); x.moveTo(0,H); for(let k=0;k<=220;k++){ const X=k/220*W; x.lineTo(X,yAt(X)); } x.lineTo(W,H); x.closePath();
      x.save(); x.shadowColor="rgba(0,0,0,.42)"; x.shadowBlur=46*S; x.shadowOffsetY=-8*S;
      x.fillStyle=lin(x,0,base-amp,0,H,[[0,rgba(top,1)],[.5,rgba(mix(top,bot,.6),1)],[1,rgba(bot,1)]]); x.fill(); x.restore();
      x.beginPath(); for(let k=0;k<=220;k++){ const X=k/220*W, Y=yAt(X); k?x.lineTo(X,Y):x.moveTo(X,Y); }
      x.strokeStyle=rgba(mix(c[3],WHITE,.5),.28*(1-t*.7)); x.lineWidth=Math.max(.6,1.6*S); x.stroke(); }
    vignette(x,W,H,.45);
  }

  /* ---- contour: topographic iso-lines (Arch) ---- */
  function contour(x,W,H,S,P,r){
    const c=P.map(hex);
    x.fillStyle=lin(x,0,0,W,H,[[0,rgba(c[1],1)],[1,rgba(c[0],1)]]); x.fillRect(0,0,W,H);
    glow(x,W*.32,H*.4,W*.5,c[2],.22);
    const f=field(r,5), base=1920*S, st=Math.max(4,Math.round(7*S)), cols=Math.ceil(W/st)+1, rows=Math.ceil(H/st)+1;
    const v=new Float32Array(cols*rows);
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++) v[j*cols+i]=f(i*st/base*2.2,j*st/base*2.2)+i*st/W*.25;
    const draw=(lv,style,lw)=>{ x.beginPath();
      for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
        const a=v[j*cols+i], b=v[j*cols+i+1], cc=v[(j+1)*cols+i+1], d=v[(j+1)*cols+i];
        const idx=(a>lv?8:0)|(b>lv?4:0)|(cc>lv?2:0)|(d>lv?1:0); if(idx===0||idx===15)continue;
        const X=i*st, Y=j*st, it=(p,q)=>(lv-p)/(q-p);
        const T=[X+st*it(a,b),Y], R=[X+st,Y+st*it(b,cc)], B=[X+st*it(d,cc),Y+st], Lp=[X,Y+st*it(a,d)];
        const seg=(p,q)=>{x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);};
        switch(idx){case 1:case 14:seg(Lp,B);break;case 2:case 13:seg(B,R);break;case 3:case 12:seg(Lp,R);break;case 4:case 11:seg(T,R);break;
          case 5:seg(Lp,T);seg(B,R);break;case 6:case 9:seg(T,B);break;case 7:case 8:seg(Lp,T);break;case 10:seg(T,R);seg(Lp,B);break;} }
      x.strokeStyle=style; x.lineWidth=lw; x.stroke(); };
    let n=0; for(let lv=-.9;lv<=1.15;lv+=.07,n++){ const major=n%4===0;
      draw(lv,major?rgba(c[3],.78):rgba(c[2],.32),Math.max(.6,(major?1.5:.9)*S));
      if(major){ x.globalCompositeOperation="lighter"; draw(lv,rgba(c[2],.09),5*S); x.globalCompositeOperation="source-over"; } }
    vignette(x,W,H,.6);
  }

  /* ---- lowpoly: faceted Breeze glass (KDE) ---- */
  function lowpoly(x,W,H,S,P,r){
    const c=P.map(hex), cols=24, cw=W/cols, rows=Math.ceil(H/cw)+1, ch=H/(rows-1), pt=[];
    for(let j=0;j<rows;j++)for(let i=0;i<=cols;i++){ const ex=i===0||i===cols, ey=j===0||j===rows-1;
      pt.push([i*cw+(ex?0:(r()-.5)*cw*.8), j*ch+(ey?0:(r()-.5)*ch*.8)]); }
    const P_=(i,j)=>pt[j*(cols+1)+i];
    const col=(cx,cy)=>{ const t=Math.min(1,Math.max(0,cx/W*.55+(1-cy/H)*.45)); const k=t*(c.length-1), i=Math.min(c.length-2,Math.floor(k)); return mix(c[i],c[i+1],k-i); };
    for(let j=0;j<rows-1;j++)for(let i=0;i<cols;i++){
      const a=P_(i,j), b=P_(i+1,j), d=P_(i,j+1), e=P_(i+1,j+1), tri=(r()<.5)?[[a,b,e],[a,e,d]]:[[a,b,d],[b,e,d]];
      for(const T of tri){ const cx=(T[0][0]+T[1][0]+T[2][0])/3, cy=(T[0][1]+T[1][1]+T[2][1])/3;
        const sh=(r()-.5)*.14+(1-cy/H)*.05; const cc=mix(col(cx,cy),sh>0?WHITE:BLACK,Math.abs(sh));
        x.beginPath(); x.moveTo(T[0][0],T[0][1]); x.lineTo(T[1][0],T[1][1]); x.lineTo(T[2][0],T[2][1]); x.closePath();
        x.fillStyle=rgba(cc,1); x.fill(); x.strokeStyle=rgba(cc,1); x.lineWidth=1; x.stroke(); } }
    x.globalCompositeOperation="lighter";
    x.fillStyle=lin(x,0,H,W,0,[[0,"rgba(255,255,255,0)"],[.48,"rgba(255,255,255,0)"],[.56,"rgba(140,210,255,.09)"],[.64,"rgba(255,255,255,0)"],[1,"rgba(255,255,255,0)"]]); x.fillRect(0,0,W,H);
    x.globalCompositeOperation="source-over"; vignette(x,W,H,.5);
  }

  /* ---- bands: vivid layered folds that make refraction pop (Liquid Glass) ---- */
  function bands(x,W,H,S,P,r){
    const c=P.map(hex);
    x.fillStyle=lin(x,0,0,W,H,[[0,rgba(c[0],1)],[1,rgba(c[1],1)]]); x.fillRect(0,0,W,H);
    glow(x,W*.2,H*.25,W*.5,c[2],.5);
    const N=7;
    for(let i=0;i<N;i++){ const t=i/N, x0=W*(-.12+t*.95), a=c[2+i%(c.length-2)], b=c[2+(i+2)%(c.length-2)];
      x.beginPath(); x.moveTo(x0,-20); x.bezierCurveTo(x0+W*.32,H*.28,x0-W*.18,H*.66,x0+W*.42,H+20); x.lineTo(W+20,H+20); x.lineTo(W+20,-20); x.closePath();
      x.save(); x.shadowColor="rgba(0,0,0,.32)"; x.shadowBlur=56*S; x.shadowOffsetX=-16*S;
      x.fillStyle=lin(x,x0,0,x0+W*.55,H,[[0,rgba(a,1)],[1,rgba(b,1)]]); x.fill(); x.restore();
      x.beginPath(); x.moveTo(x0,-20); x.bezierCurveTo(x0+W*.32,H*.28,x0-W*.18,H*.66,x0+W*.42,H+20);
      x.strokeStyle="rgba(255,255,255,.10)"; x.lineWidth=16*S; x.stroke();
      x.strokeStyle="rgba(255,255,255,.42)"; x.lineWidth=Math.max(.7,1.8*S); x.stroke(); }
    vignette(x,W,H,.28);
  }

  /* ---- xmas: silent-night scene with a decorated tree ---- */
  function pine(x,cx,base,h,col,snow){ const tiers=4;
    for(let i=0;i<tiers;i++){ const yb=base-h*.12-i*h*.2, yt=yb-h*.38, hw=h*(.32-i*.06);
      x.beginPath(); x.moveTo(cx,yt); x.lineTo(cx+hw,yb); x.lineTo(cx-hw,yb); x.closePath(); x.fillStyle=col; x.fill();
      if(snow){ x.beginPath(); x.moveTo(cx,yt); x.lineTo(cx+hw*.45,yt+(yb-yt)*.45); x.lineTo(cx,yt+(yb-yt)*.36); x.lineTo(cx-hw*.45,yt+(yb-yt)*.45); x.closePath(); x.fillStyle=snow; x.fill(); } }
    x.fillStyle=col; x.fillRect(cx-h*.03,base-h*.13,h*.06,h*.13); }
  function bigTree(x,cx,base,h,S,r){
    // trunk
    x.fillStyle=lin(x,cx-h*.04,0,cx+h*.04,0,[[0,"#5a3a22"],[1,"#2a180d"]]); x.fillRect(cx-h*.035,base-h*.11,h*.07,h*.11);
    const tiers=6, w0=h*.66, tierInfo=[];
    for(let i=0;i<tiers;i++){ const yb=base-h*.09-i*h*.128, yt=yb-h*.3, hw=w0*(1-i*.15)/2; tierInfo.push({yb,yt,hw});
      x.beginPath(); x.moveTo(cx,yt); x.quadraticCurveTo(cx+hw*.42,yb-h*.13,cx+hw,yb);
      const sc=7-Math.floor(i/2); for(let k=1;k<=sc;k++){ const xa=cx+hw-(2*hw)*k/sc, xm=xa+hw/sc; x.quadraticCurveTo(xm,yb+h*.028,xa,yb); }
      x.quadraticCurveTo(cx-hw*.42,yb-h*.13,cx,yt); x.closePath();
      x.fillStyle=lin(x,cx-hw,0,cx+hw,0,[[0,"#2f8f5b"],[.45,"#1d6a42"],[1,"#0a3321"]]); x.fill();
      x.save(); x.clip(); x.lineCap="round";
      for(let n=0;n<140;n++){ const u=r(), yy=yt+(yb-yt)*Math.sqrt(r()), sp=hw*((yy-yt)/(yb-yt)); const xx=cx+(u*2-1)*sp;
        x.strokeStyle=r()<.55?"rgba(120,220,160,.10)":"rgba(0,20,10,.22)"; x.lineWidth=Math.max(.6,1.3*S);
        x.beginPath(); x.moveTo(xx,yy); x.lineTo(xx+(xx-cx)*.12,yy+h*.02); x.stroke(); }
      x.restore();
      // snow along the drooping hem
      x.beginPath(); for(let k=0;k<=sc;k++){ const xa=cx+hw-(2*hw)*k/sc; if(k===0)x.moveTo(xa,yb-h*.006); else { const xm=xa+hw/sc; x.quadraticCurveTo(xm,yb+h*.022,xa,yb-h*.006); } }
      x.strokeStyle="rgba(240,246,255,.85)"; x.lineWidth=Math.max(1,3.2*S); x.stroke(); }
    // garland + fairy lights
    for(let i=0;i<tiers-1;i++){ const T=tierInfo[i], y0=T.yb-h*.16, hw=T.hw*.78, sag=h*.05;
      x.beginPath(); x.moveTo(cx-hw*.55,y0-h*.03); x.quadraticCurveTo(cx,y0+sag,cx+hw*.8,y0-h*.06);
      x.strokeStyle="rgba(245,211,107,.85)"; x.lineWidth=Math.max(1,2.4*S); x.stroke();
      for(let k=0;k<=12;k++){ const t=k/12, ax=cx-hw*.55, bx=cx+hw*.8, ay=y0-h*.03, by=y0-h*.06, mx=cx, my=y0+sag;
        const px=(1-t)*(1-t)*ax+2*(1-t)*t*mx+t*t*bx, py=(1-t)*(1-t)*ay+2*(1-t)*t*my+t*t*by;
        glow(x,px,py,10*S,[255,220,150],.55,"lighter"); x.fillStyle="#fff6d8"; x.beginPath(); x.arc(px,py,1.8*S,0,6.283); x.fill(); } }
    // ornaments
    const OC=[[232,52,58],[245,198,74],[58,128,240],[214,222,235],[200,60,190]];
    for(let n=0;n<30;n++){ const T=tierInfo[Math.floor(Math.pow(r(),1.7)*(tiers-1))], v=.45+r()*.5, yy=T.yt+(T.yb-T.yt)*v, sp=T.hw*v*.85, xx=cx+(r()*2-1)*sp;
      const rad=h*(.016+r()*.01), col=OC[n%OC.length];
      x.strokeStyle="rgba(240,230,200,.5)"; x.lineWidth=Math.max(.5,S*.8); x.beginPath(); x.moveTo(xx,yy-rad*2.2); x.lineTo(xx,yy-rad); x.stroke();
      const g=x.createRadialGradient(xx-rad*.35,yy-rad*.4,rad*.1,xx,yy,rad);
      g.addColorStop(0,rgba(mix(col,WHITE,.65),1)); g.addColorStop(.35,rgba(col,1)); g.addColorStop(1,rgba(mix(col,BLACK,.6),1));
      x.fillStyle=g; x.beginPath(); x.arc(xx,yy,rad,0,6.283); x.fill();
      x.fillStyle="#d8c27a"; x.fillRect(xx-rad*.28,yy-rad*1.18,rad*.56,rad*.3);
      glow(x,xx,yy,rad*3,col,.18,"lighter"); }
    // star
    const top=tierInfo[tiers-1].yt, sr=h*.05, sx=cx, sy=top-sr*.35;
    glow(x,sx,sy,sr*6,[255,214,120],.45,"lighter"); glow(x,sx,sy,sr*2,[255,250,220],.6,"lighter");
    x.beginPath(); for(let k=0;k<10;k++){ const a=-Math.PI/2+k*Math.PI/5, rr=k%2?sr*.42:sr; x.lineTo(sx+Math.cos(a)*rr,sy+Math.sin(a)*rr); } x.closePath();
    x.fillStyle=lin(x,sx,sy-sr,sx,sy+sr,[[0,"#fff7cf"],[.5,"#ffd25a"],[1,"#e0951b"]]); x.fill();
    // presents
    const PR=[[-.2,.12,.09,"#c8283b","#f3d27a"],[.05,.15,.075,"#2457c5","#f2f4ff"],[.24,.1,.065,"#1f8f4e","#ffd25a"]];
    for(const [ox,w,hh,cb,cr] of PR){ const bx=cx+ox*h-w*h/2, by=base-hh*h;
      x.fillStyle=lin(x,bx,by,bx+w*h,by+hh*h,[[0,rgba(mix(hex(cb),WHITE,.15),1)],[1,rgba(mix(hex(cb),BLACK,.35),1)]]); x.fillRect(bx,by,w*h,hh*h);
      x.fillStyle=cr; x.fillRect(bx+w*h*.44,by,w*h*.12,hh*h); x.fillRect(bx,by+hh*h*.38,w*h,hh*h*.14);
      x.beginPath(); x.ellipse(bx+w*h*.42,by-h*.008,w*h*.12,h*.012,-.5,0,6.283); x.ellipse(bx+w*h*.58,by-h*.008,w*h*.12,h*.012,.5,0,6.283); x.fill(); }
  }
  function cabin(x,cx,base,s,S){
    x.fillStyle="#2d1c13"; x.fillRect(cx-s*.7,base-s*.75,s*1.4,s*.75);
    x.strokeStyle="rgba(0,0,0,.28)"; x.lineWidth=Math.max(.5,S); for(let k=1;k<5;k++){ x.beginPath(); x.moveTo(cx-s*.7,base-s*.15*k); x.lineTo(cx+s*.7,base-s*.15*k); x.stroke(); }
    x.fillStyle="#2a2a33"; x.fillRect(cx+s*.3,base-s*1.25,s*.16,s*.4);
    x.beginPath(); x.moveTo(cx-s*.9,base-s*.72); x.lineTo(cx,base-s*1.32); x.lineTo(cx+s*.9,base-s*.72); x.closePath(); x.fillStyle="#1d1410"; x.fill();
    x.beginPath(); x.moveTo(cx-s*.95,base-s*.7); x.lineTo(cx,base-s*1.36); x.lineTo(cx+s*.95,base-s*.7); x.lineTo(cx+s*.8,base-s*.78); x.lineTo(cx,base-s*1.22); x.lineTo(cx-s*.8,base-s*.78); x.closePath(); x.fillStyle="#eef3ff"; x.fill();
    for(const wx of [-.38,.18]){ glow(x,cx+wx*s+s*.1,base-s*.42,s*.9,[255,170,70],.35,"lighter"); x.fillStyle="#ffcf7a"; x.fillRect(cx+wx*s,base-s*.55,s*.22,s*.24);
      x.strokeStyle="#3b2416"; x.lineWidth=Math.max(.5,S*1.2); x.strokeRect(cx+wx*s,base-s*.55,s*.22,s*.24); }
    for(let k=0;k<6;k++){ glow(x,cx+s*.38+k*s*.12,base-s*1.4-k*s*.28,s*(.14+k*.05),[200,210,235],.07); }
  }
  function xmas(x,W,H,S,P,r,V){
    const sky=P&&P.length>=4?P:["#020614","#0a1736","#1b2d5a","#2b3f70"], AUR=(V&&V.aur)||1;
    x.fillStyle=lin(x,0,0,0,H,[[0,sky[0]],[.4,sky[1]],[.7,sky[2]],[1,sky[3]]]); x.fillRect(0,0,W,H);
    // aurora veil
    x.globalCompositeOperation="lighter";
    for(let X=0;X<W;X+=Math.max(2,3*S)){ const t=X/W, y=H*(.16+.05*Math.sin(t*5.2+1)+.03*Math.sin(t*13)), hh=H*(.12+.06*Math.sin(t*7+2));
      const col=mix([60,255,170],[150,110,255],Math.pow(t,1.4)); x.fillStyle=lin(x,0,y-hh,0,y+hh*.3,[[0,rgba(col,0)],[.7,rgba(col,Math.min(.2,.035*AUR))],[1,rgba(col,0)]]); x.fillRect(X,y-hh,Math.max(2,3*S),hh*1.3); }
    // stars
    const NS_=Math.round(1100*(W*H)/(1920*1080*S*S)*S*S);
    for(let i=0;i<NS_;i++){ const px=r()*W, py=Math.pow(r(),1.4)*H*.72, big=r()<.03, rad=S*(.3+Math.pow(r(),3)*1.4);
      x.fillStyle=`rgba(${220+r()*35|0},${225+r()*30|0},255,${.25+r()*.7})`; x.beginPath(); x.arc(px,py,rad,0,6.283); x.fill();
      if(big){ glow(x,px,py,8*S,[200,220,255],.35); x.strokeStyle="rgba(220,235,255,.35)"; x.lineWidth=Math.max(.5,.7*S); x.beginPath(); x.moveTo(px-7*S,py); x.lineTo(px+7*S,py); x.moveTo(px,py-7*S); x.lineTo(px,py+7*S); x.stroke(); } }
    x.globalCompositeOperation="source-over";
    // moon
    const mx=W*.24, my=H*.16, mr=H*.042; glow(x,mx,my,mr*8,[190,210,255],.2); glow(x,mx,my,mr*2.2,[230,236,255],.35);
    const mg=x.createRadialGradient(mx-mr*.3,my-mr*.3,mr*.1,mx,my,mr); mg.addColorStop(0,"#fffdf3"); mg.addColorStop(1,"#ddd8c2");
    x.fillStyle=mg; x.beginPath(); x.arc(mx,my,mr,0,6.283); x.fill();
    x.fillStyle="rgba(120,110,90,.10)"; for(const [a,b,c] of [[.3,-.2,.22],[-.35,.25,.16],[.1,.4,.12]]){ x.beginPath(); x.arc(mx+a*mr,my+b*mr,c*mr,0,6.283); x.fill(); }
    // hills with pines
    const LY=[{y:.6,a:.04,c1:"#41558a",c2:"#22305a",tree:"#172647",n:46,ts:.032,snow:"rgba(170,190,230,.55)"},
              {y:.69,a:.045,c1:"#7489bb",c2:"#384b7e",tree:"#13223f",n:30,ts:.048,snow:"rgba(200,215,240,.7)"},
              {y:.79,a:.035,c1:"#b8c7e6",c2:"#7084b5",tree:"#0e1d36",n:12,ts:.075,snow:"rgba(235,242,255,.85)"}];
    LY.forEach((L,li)=>{ const p=r()*6.283, yAt=X=>H*(L.y+L.a*Math.sin(X/W*4.2+p)+L.a*.5*Math.sin(X/W*9.7+p*2));
      x.beginPath(); x.moveTo(0,H); for(let k=0;k<=160;k++){ const X=k/160*W; x.lineTo(X,yAt(X)); } x.lineTo(W,H); x.closePath();
      x.fillStyle=lin(x,0,H*(L.y-L.a),0,H,[[0,L.c1],[1,L.c2]]); x.fill();
      for(let n=0;n<L.n;n++){ const tx=r()*W; if(li===2&&tx>W*.62)continue; pine(x,tx,yAt(tx)+H*.006,H*L.ts*(.7+r()*.6),L.tree,L.snow); }
      if(li===1)cabin(x,W*.33,yAt(W*.33)+H*.004,H*.06,S); });
    // foreground snowfield
    const fy=X=>H*(.885+.02*Math.sin(X/W*3+1.2));
    x.beginPath(); x.moveTo(0,H); for(let k=0;k<=120;k++){ const X=k/120*W; x.lineTo(X,fy(X)); } x.lineTo(W,H); x.closePath();
    x.fillStyle=lin(x,0,H*.86,0,H,[[0,"#f3f7ff"],[1,"#b9c8e8"]]); x.fill();
    const tx=W*.8, tb=fy(tx)+H*.012;
    const sg=x.createRadialGradient(tx,tb,0,tx,tb,H*.22); sg.addColorStop(0,"rgba(50,70,130,.35)"); sg.addColorStop(1,"rgba(50,70,130,0)");
    x.save(); x.scale(1,.22); x.fillStyle=sg; x.beginPath(); x.arc(tx,tb/.22,H*.22,0,6.283); x.fill(); x.restore();
    bigTree(x,tx,tb,H*.6,S,r);
    for(let i=0;i<500*S*S+60;i++){ const px=r()*W, py=H*(.9+r()*.1); x.fillStyle=`rgba(255,255,255,${.3+r()*.6})`; x.fillRect(px,py,Math.max(1,S),Math.max(1,S)); }
    // bokeh
    const BK=[[255,200,120],[255,90,90],[120,200,255],[150,255,170]];
    for(let i=0;i<26;i++){ const px=i<16?tx+(r()-.5)*H*.7:r()*W, py=i<16?H*(.35+r()*.5):H*(.1+r()*.6); glow(x,px,py,S*(18+r()*48),BK[i%4],.08+r()*.12,"lighter"); }
    vignette(x,W,H,.45);
  }

  const STYLES={silk,flow,dunes,contour,lowpoly,bands,xmas};
  function draw(cv,key,W,H,idx){
    const t=THEMES[key]||THEMES.ubuntu, v=((WALLS[key]||[])[idx|0])||{}, x=cv.getContext("2d"); cv.width=W; cv.height=H;
    const S=W/1920, fn=STYLES[v.wp||t.wp]||silk;
    fn(x,W,H,S,v.pal||t.pal||null,rng(v.seed||t.seed||1337),v);
    if(W>800)grain(x,W,H,3.2);
  }
  const sel=key=>{ const s=CFG.wall&&CFG.wall[key]; return s==null?0:s; };
  let cur=null, curKey="", curW=0, timer=0;
  function swapIn(host,node){ host.appendChild(node); requestAnimationFrame(()=>requestAnimationFrame(()=>node.classList.add("in")));
    const old=cur; cur=node; if(old)setTimeout(()=>old.remove(),1000); }
  function render(key,force){
    const host=document.getElementById("wallpaper"); if(!host)return;
    const dpr=Math.min(2,devicePixelRatio||1), W=Math.min(3840,Math.round(innerWidth*dpr)), H=Math.round(W*innerHeight/innerWidth);
    const s=sel(key), id=key+"|"+s;
    if(!force&&id===curKey&&Math.abs(W-curW)<8)return; curKey=id; curW=W;
    clearTimeout(timer);
    timer=setTimeout(async()=>{
      document.body.classList.toggle("wall-custom",typeof s==="string");
      if(typeof s==="string"&&s.startsWith("file:")&&typeof FSX!=="undefined"){
        const u=await FSX.url(s.slice(5));
        if(u){ const img=new Image(); img.className="wp-canvas wp-img"; img.alt=""; img.onload=()=>swapIn(host,img); img.src=u; return; }
      }
      const cv=document.createElement("canvas"); cv.className="wp-canvas";
      try{ draw(cv,key,W,H,typeof s==="number"?s:0); }catch(e){ console.error("wallpaper",e); return; }
      swapIn(host,cv); },30);
  }
  let rt=0; addEventListener("resize",()=>{ clearTimeout(rt); rt=setTimeout(()=>render(CFG.theme),450); });
  const thumbs={};
  function thumb(key,idx){ idx=idx|0; const k=key+"|"+idx; if(thumbs[k])return thumbs[k]; const cv=document.createElement("canvas"); draw(cv,key,400,250,idx); return thumbs[k]=cv.toDataURL("image/jpeg",.88); }
  const bigs={};
  function big(key,idx){ idx=idx|0; const k=key+"|"+idx; if(bigs[k])return bigs[k]; const cv=document.createElement("canvas"); draw(cv,key,1920,1200,idx); return bigs[k]=cv.toDataURL("image/jpeg",.9); }
  return {render,thumb,sel,big};
})();

/* Wallpaper choices per theme. Entry 0 inherits the theme's own style/palette. */
const WALLS={
  ubuntu:[{name:"Noble Silk"},{name:"Ember Dunes",wp:"dunes",pal:["#1a0614","#5a1546","#e95420","#ffb27a"],seed:4},{name:"Aubergine Contour",wp:"contour",pal:["#16051a","#3a0d35","#e95420","#ffc59a"],seed:9}],
  kali:[{name:"Dragonflow"},{name:"Deep Contour",wp:"contour",pal:["#02050d","#0b1a3a","#2f6fe8","#8fd8ff"],seed:3},{name:"Shard Field",wp:"lowpoly",pal:["#02040b","#08142c","#123a7a","#2f6fe8"],seed:12}],
  fedora:[{name:"Bluefin Dunes"},{name:"Azure Silk",wp:"silk",pal:["#050b1c","#173263","#3c6eb4","#cfe3ff"],seed:31},{name:"Horizon Bands",wp:"bands",pal:["#07122a","#0e2350","#1d4f9c","#3c6eb4","#6fa3e0","#b4d6ff","#294172"],seed:8}],
  arch:[{name:"Topographic"},{name:"Cyan Streams",wp:"flow",pal:["#03080c","#0a1d28","#1793d1","#8be6ff"],seed:14},{name:"Slate Shards",wp:"lowpoly",pal:["#05090d","#0d1a24","#135a80","#1793d1"],seed:6}],
  nobara:[{name:"Ultraviolet Haze"},{name:"Prism Folds",wp:"bands",pal:["#12062a","#2a0f4a","#7b3fe4","#a56bff","#ff7ad9","#ff9bd2","#5b2bb5"],seed:21},{name:"Violet Streams",wp:"flow",pal:["#06030f","#1c0c3a","#a56bff","#ff9be6"],seed:5}],
  mint:[{name:"Meadow Silk"},{name:"Fern Dunes",wp:"dunes",pal:["#03100a","#0f3d26","#3fae6a","#c9f5d6"],seed:17},{name:"Leaf Shards",wp:"lowpoly",pal:["#03100a","#0b2e1c","#1f7a49","#5fbf7f"],seed:2}],
  glass:[{name:"Spectrum"},{name:"Ocean",wp:"bands",pal:["#031a2e","#062a4a","#00c6ff","#0072ff","#00e0c6","#4facfe","#3a47d5","#00f2fe"],seed:13},{name:"Sunset",wp:"bands",pal:["#2a0a1f","#4a0f2a","#ff512f","#f09819","#ff5e62","#ffd166","#dd2476","#ff9966"],seed:29}],
  kde:[{name:"Breeze Shards"},{name:"Breeze Contour",wp:"contour",pal:["#081019","#10273c","#1d99f3","#7fd0ff"],seed:10},{name:"Plasma Flow",wp:"flow",pal:["#050b12","#0e2235","#1d99f3","#9fdcff"],seed:15}],
  christmas:[{name:"Silent Night"},{name:"Aurora Night",seed:61,aur:4.5,pal:["#01040d","#06142c","#0f2a4a","#1d3d5e"]},{name:"Twilight Snow",seed:7,aur:.5,pal:["#140a2c","#2e1b58","#6b3f7c","#c98192"]}],
};

/* theme preview cards (Settings → Themes) */
function themeCardHTML(k,t){
  return `<div class="theme-card${k===CFG.theme?' active':''}${t.cls?' '+t.cls.replace('theme-','tc-'):''}" data-t="${k}">
    <div class="tc-prev" data-thumb="${k}"><div class="tc-bar"></div><div class="tc-win"><i></i></div><div class="tc-dock"><span></span><span></span><span></span><span></span></div><span class="tc-acc" style="--c:${t.accent}"></span></div>
    <b>${t.name}</b><small>${t.sub}</small></div>`;
}
function fillThumbs(root){
  const list=[...root.querySelectorAll("[data-thumb]")]; let i=0;
  (function next(){ const n=list[i++]; if(!n||!n.isConnected)return;
    const key=n.dataset.thumb, s=n.dataset.idx!=null?+n.dataset.idx:WP.sel(key);
    if(typeof s==="string"&&s.startsWith("file:")&&typeof FSX!=="undefined") FSX.url(s.slice(5)).then(u=>{ n.style.backgroundImage=u?`url(${u})`:`url(${WP.thumb(key,0)})`; });
    else n.style.backgroundImage=`url(${WP.thumb(key,s)})`;
    setTimeout(next,16); })();
}

/* ------------------------------------------------------------------ */
/*  CHRISTMAS — hanging C9 light string                                */
/* ------------------------------------------------------------------ */
const Xmas=(()=>{
  const COLORS=["#ff4d4d","#ffd447","#3ddc84","#4da3ff","#ff9a3d","#c77dff"];
  let on=false;
  function draw(){
    const l=document.getElementById("xmas-layer"); if(!l||!on)return;
    const W=innerWidth, span=Math.max(160,Math.min(240,W/7)), hooks=Math.ceil(W/span), sag=24, top=6;
    let wire="", bulbs="", glows="", n=0;
    for(let h=0;h<hooks;h++){ const x0=h*span, x1=x0+span;
      wire+=`M${x0} ${top}Q${x0+span/2} ${top+sag*2} ${x1} ${top}`;
      for(let k=1;k<=4;k++){ const t=k/5, x=x0+span*t, y=top+sag*4*t*(1-t), slope=sag*4*(1-2*t)/span, ang=Math.atan(slope)*57.3, c=COLORS[n%COLORS.length], d=((n%3)*0.8).toFixed(1);
        const gx=x-Math.sin(ang/57.3)*13, gy=y+Math.cos(ang/57.3)*13;
        glows+=`<i class="xg" style="left:${gx.toFixed(1)}px;top:${gy.toFixed(1)}px;--c:${c};--d:${d}s"></i>`;
        bulbs+=`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})"><g>
          <path d="M0 4.5C4.6 6.8 5.6 12 4.6 15.2 3.6 18.6 1.6 21 0 22c-1.6-1-3.6-3.4-4.6-6.8C-5.6 12-4.6 6.8 0 4.5z" fill="${c}"/>
          <path d="M-1.6 8C-3.2 10-3.4 13-2.6 15" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".7" fill="none"/></g>
          <rect x="-2.6" y="0" width="5.2" height="6" rx="1.2" fill="#2c4a37"/></g>`; n++; } }
    l.innerHTML=`<div class="xmas-glows">${glows}</div><svg class="xmas-lights" width="${W}" height="${top+sag*2+40}" viewBox="0 0 ${W} ${top+sag*2+40}">
      <path d="${wire}" fill="none" stroke="#14261c" stroke-width="1.8"/>${bulbs}</svg>`;
  }
  let rt=0; addEventListener("resize",()=>{ clearTimeout(rt); rt=setTimeout(draw,200); });
  return {
    start(){ const l=document.getElementById("xmas-layer"); if(!l)return; on=true; l.classList.add("show"); draw(); if(typeof startSnow==="function")startSnow(); },
    stop(){ const l=document.getElementById("xmas-layer"); on=false; if(l){ l.classList.remove("show"); l.innerHTML=""; } if(typeof stopSnow==="function")stopSnow(); },
  };
})();
