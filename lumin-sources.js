/* ==================================================================
   GodlyOS — lumin-sources.js
   Community game sources + "All Sources" hub that combines every
   source (built-in arcade, SDKs, networks, community sites).
   Loads after luminos.js / lumin-extras.js / lumin-files.js.
   ================================================================== */
(function(){
/* [name, category, site url, github repo ("" if none), short description, flags]
   flags: "?" = no official link found (opens a GitHub search), "x" = site refuses to be embedded */
const GS_DATA=[
["100 HTML Games","Open source","https://github.com/shendds/100htmlgameshub","shendds/100htmlgameshub","A zero-dependency hub of 100 HTML games."],
["3kh0","Unblocked hub","https://lite.3kh0.net","3kh0/3kh0-lite","The classic open-source games site, lite edition."],
["3kh0 Assets","Unblocked hub","https://github.com/3kh0/3kh0-Assets","3kh0/3kh0-Assets","The game files behind 3kh0, mirrored on many CDNs."],
["50 Games Web","Unblocked hub","https://n4studios.github.io/SEMAG/","N4Studios/SEMAG","50 HTML and JavaScript games."],
["55GMS","Proxy hub","https://55gms.com","55gms/55GMS","Games and sites through a built-in web proxy."],
["90s Games","Retro","https://github.com/ssitvit/Games-and-Go","ssitvit/Games-and-Go","90s games remade in React."],
["Alex Arcade","Unblocked hub","","","","?"],
["Alexr Arcade Portal","Unblocked hub","","","Part of the Alexr Network.","?"],
["Arcadia","Unblocked hub","","","","?"],
["Adruboy Collection","Retro","","","","?"],
["Ashton's Games","Open source","https://github.com/ash051005/games.html","ash051005/games.html","Ashton's HTML games."],
["Awesome Browser Game Ports","Directory","https://github.com/bitburner/Awesome-Browser-Game-Ports","bitburner/Awesome-Browser-Game-Ports","Curated list of real games that run in the browser."],
["Awesome Decomp Games","Directory","https://submitgame.github.io/awesome-decomp-games/","SubmitGame/awesome-decomp-games","Rated list of decompiled and reverse-engineered games."],
["BinBashBanana gfiles","Unblocked hub","https://binbashbanana.github.io/gfiles/","BinBashBanana/gfiles","HTML5 and Flash games, plus WebRetro emulation."],
["Bloxy","Unblocked hub","https://github.com/tharun9772/bloxy-ubg","tharun9772/bloxy-ubg","Open-source version of Bloxy's Playables."],
["Boredom Arcade","Unblocked hub","https://boredomarcade.xyz","Bruhdude28/Boredom-Arcade-Deployable","Deployable games arcade."],
["Browser Game Arcade","Open source","https://arcadegame-vault.vercel.app/","Aaqibhafeezkhan/GameVault","50+ arcade, strategy and puzzle games."],
["Browser Games Directory","Directory","https://harshitwaldia.github.io/Browser-Games-Directory/","HarshitWaldia/Browser-Games-Directory","Classic, retro and ported browser games."],
["CCPorted","Unblocked hub","https://ccported.github.io/","ccported/ccported.github.io","A long list of links to games."],
["Chandrakant Games","Open source","","","","?"],
["Cherri","Unblocked hub","https://cherri.rip/","x8rr/cherri","Clean, customizable games site."],
["Classic Games Collection","Open source","https://github.com/GOCHAMPS-1000/GAMES","GOCHAMPS-1000/GAMES","Classic games in HTML, CSS and JavaScript."],
["Clumsy Bird","Open source","https://ellisonleao.github.io/clumsy-bird/","ellisonleao/clumsy-bird","A MelonJS take on Flappy Bird."],
["Crazy Games","Portal","https://www.crazygames.com/","","Big free browser games portal."],
["Crisp Games","Open source","https://abagames.github.io/crisp-game-lib-games/","abagames/crisp-game-lib","Dozens of tiny one-button arcade games by ABA Games."],
["CVK","Unblocked hub","","","","?"],
["Daknux","Unblocked hub","https://daknux.github.io/","daknux/daknux.github.io","Daknux's games site."],
["DBS","Unblocked hub","","","","?"],
["Deniel Web Games","Open source","https://github.com/Deniel11/Web-Games-Collection","Deniel11/Web-Games-Collection","Classic browser games in vanilla JS."],
["Dev-Ananta Games","Open source","","","","?"],
["Diesmos","Unblocked hub","https://github.com/mll-enh/diesmosfilehost","mll-enh/diesmosfilehost","File host for the Diesmos site (the site itself is offline)."],
["Downtime Games","Open source","","","","?"],
["DuckMath","Unblocked hub","https://duckmath.org","Divij-Agarwal-42/duckmath.github.io","200+ games."],
["Elite","Unblocked hub","https://starg3n.github.io/","starg3n/starg3n.github.io","The \"elite\" game site."],
["Emjay Browser Games","Open source","","","","?"],
["Extra","Unblocked hub","","","","?"],
["Fable Arcade","Open source","https://sorrycc.github.io/fable-arcade/","sorrycc/fable-arcade","HTML games made in one shot by Claude Fable."],
["Frogie's Arcade","Unblocked hub","https://frogiesarcade.github.io/","FrogiesArcade/FrogiesArcade-v3-Portable","Frogie's Arcade and its deployable links."],
["Galaxy Games","Unblocked hub","https://galaxygames.site/","AirgPlays/Galaxy-Games","Games hub that runs from local game files."],
["GameBox","Open source","https://tunderbela.github.io/gamebox/","TunderBela/gamebox","Games written in HTML and JavaScript."],
["Gamedoh","Engine","https://freemany.github.io/gamedoh/","freemany/gamedoh","Vanilla JS canvas engine plus a game collection."],
["GameHub Arcade","Open source","https://gamehub-arcade-rho.vercel.app","Dark-Knight07/gamehub-arcade","14 original HTML5 games."],
["Games Hub","Unblocked hub","","","","?"],
["GameZone","Open source","https://kunjgit.github.io/GameZone/","kunjgit/GameZone","Hundreds of community-built JavaScript games."],
["GhostLink","Proxy hub","https://desmos.42web.io","virtuan4-max/ghostlinkhub","All-in-one cyberpunk portal."],
["Ghost Proxy","Proxy hub","https://github.com/ghostproxyofficial/GhostProxy","ghostproxyofficial/GhostProxy","Source code for Ghost Proxy."],
["GN-Math","Unblocked hub","https://gn-math.dev/","Lumi-f3m/Gn-Math","800+ games, including ports."],
["GN-Science","Unblocked hub","https://gn-sciencex.github.io/","gn-sciencex/gn-sciencex.github.io","A GN-Math spin-off."],
["Google Class","Unblocked hub","https://github.com/genizy/google-class","genizy/google-class","Games from the GN-Math developer."],
["GR Arcade","Unblocked hub","","","","?"],
["grrd's Games","Open source","https://grrd.ch","grrd01/Games","HTML5 games you can install as apps."],
["Harold Mini Games","Open source","","","","?"],
["HTML Minigames","Open source","https://github.com/Rysm/html-minigames","Rysm/html-minigames","HTML5 canvas mini-games."],
["Hydra","Unblocked hub","","","","?"],
["Ibra JS Games","Open source","https://github.com/ibragimjon/ibra-games","ibragimjon/ibra-games","Ibra's JavaScript games."],
["Idle HTML","Open source","https://github.com/wuhao199368/idle-html","wuhao199368/idle-html","Single-file idle and incremental games."],
["IKYK Games","Open source","https://github.com/vipinganireddy/ikyk-games","vipinganireddy/ikyk-games","50 browser games in one HTML file."],
["ISA Classic Arcade","Open source","https://cloudysky404.github.io/Snake_Game/","cloudysky404/Snake_Game","Classic arcade Snake."],
["James and Asad","Open source","","","","?"],
["JavaScript Games for Beginners","Open source","https://github.com/azrilpramudia/javascript-games","azrilpramudia/javascript-games","Beginner-friendly JavaScript games."],
["Jivan Games","Open source","","","","?"],
["JPatel Arcade","Open source","","","","?"],
["js13kGames","Game jam","https://js13kgames.com","","Games under 13 kB from the yearly js13k jam."],
["Juegos Sin WiFi","Open source","https://ericsnet.github.io/JuegosSinWifi/","ericsnet/JuegosSinWifi","Classic and original games that work offline."],
["Julian's Games","Open source","https://julianbrodsky.github.io/games/","julianbrodsky/games","Browser games by Julian."],
["Julien Simon Arcade","Open source","https://github.com/juliensimon/browser-games","juliensimon/browser-games","Classic arcade games in vanilla JS."],
["KaurGames","Unblocked hub","https://github.com/flvmrtcc/kaurgames","flvmrtcc/kaurgames","Italian JavaScript games site."],
["Komyo","Open source","https://komyo.online/","N0zz/komyo.online","Self-contained browser games, no ads."],
["Leo's Game Library","Open source","","","","?"],
["Libre Arcade","Retro","https://linkingtechnologies.github.io/libre-arcade/","linkingtechnologies/libre-arcade","Old open-source games, restored for the browser."],
["LittleJS","Engine","https://littlejsengine.com","KilledByAPixel/LittleJS","Tiny, fast HTML5 game engine with demos."],
["LittleJS Arcade","Open source","https://killedbyapixel.github.io/LittleJSArcade/","KilledByAPixel/LittleJSArcade","Classic arcade games built with LittleJS."],
["Lord1Egypt Offline Games","Offline pack","https://lord1egypt.github.io/offline-games/","Lord1Egypt/offline-games","Games that keep working offline."],
["Lost in the Bugs","Open source","","","","?"],
["Lumin","Portal","https://luminsdk.com","","LuminSDK's game library site."],
["MacVG","Unblocked hub","https://mac-web.github.io/macvg/","Mac-Web/macvg","Popular games site."],
["Makzan HTML5 Games","Open source","https://makzan.github.io/HTML5-Games-Examples/","makzan/HTML5-Games-Examples","Example games from Makzan's HTML5 game books."],
["Maria HTML Games","Open source","","","","?"],
["Mashukui Web Games","Open source","","","","?"],
["Math Assignments","Unblocked hub","","","","?"],
["MathGames66","Unblocked hub","https://alexaiden1974.github.io/mathgames66.github.io/","AlexAiden1974/mathgames66.github.io","Mirror of the MathGames66 site."],
["Mazipan Minigames","Open source","https://github.com/mazipan/mini-games","mazipan/mini-games","Mini-games by mazipan."],
["Micro Games","Open source","https://microgames.illingsworth.dev","ethanillingsworth/MicroGames","Lightweight quick-play mini-games."],
["Mini Browser Games","Open source","https://wangzifan396-wzf.github.io/mini-browser-games/","wangzifan396-wzf/mini-browser-games","106 single-file HTML5 games."],
["Mini Games Collection","Open source","https://guilyx.github.io/awesome-daily-minigames/","guilyx/awesome-daily-minigames","NYT-style daily mini-games."],
["Mini JS Games Hub","Open source","https://github.com/ritaban06/mini-js-games-hub","ritaban06/mini-js-games-hub","Mini-games built with HTML, CSS and JS."],
["Minteez Game Hub","Unblocked hub","","","","?"],
["Modified GN-Math","Unblocked hub","","","","?"],
["MonkeyGG2","Unblocked hub","https://github.com/MonkeyGG2/monkeygg2.github.io","MonkeyGG2/monkeygg2.github.io","150+ games. Its old web address now redirects to an unrelated site, so this opens the source."],
["Mountain Game Games","Unblocked hub","https://mountain658.github.io/","mountain658/mountain658.github.io","Mountain's games site."],
["Muthu JavaScript Games","Open source","","","","?"],
["Nanhopper Mini Games","Open source","https://nanhopper.github.io/","nanhopper/nanhopper.github.io","Nanhopper's mini-games page."],
["NativeLite","Unblocked hub","https://lite.nativegames.net","parcoillegacy/nativelite","Games site template."],
["Nverdi Browser Game Hub","Open source","","","","?"],
["Nebula","Proxy hub","https://github.com/NebulaServices/Nebula","NebulaServices/Nebula","Sleek web proxy with games."],
["NettleWeb","Unblocked hub","https://nettleweb.pages.dev/","nettleweb/nettleweb","Open-source games and community platform."],
["Noah","Unblocked hub","","","","?"],
["Offline HTML Games Pack","Offline pack","https://github.com/CoolDude2349/Offline-HTML-Games-Pack","CoolDude2349/Offline-HTML-Games-Pack","352 offline games, one file each."],
["Offline Single-File Games","Offline pack","https://github.com/LetitiaChan/offline-html-games","LetitiaChan/offline-html-games","Offline single-file HTML games."],
["One File Games","Offline pack","https://github.com/16Yongjin/html-games","16Yongjin/html-games","Games built in a single HTML file."],
["One Page Games","Open source","","","","?"],
["Oriz Games","Open source","https://github.com/chirag127/games","chirag127/games","2048, Sudoku, Tetris, Chess and more."],
["Ozgurtt Phaser Games","Open source","https://github.com/ozgurtt?tab=repositories&q=phaser","","Phaser games and examples by ozgurtt."],
["PeteZah","Proxy hub","https://petezahgames.com","PeteZah-Games/PeteZahGames","Games and proxy site.","x"],
["Phaser Ready Arcade","Open source","","","","?"],
["PICO-8 Gallery","Retro","https://pico8.retroactive.me","Eiyeron/pico8-gallery","Fantasy-console games made in PICO-8."],
["PlayChive","Retro","https://playchive.ir/","MahanKenway/PlayChive","Classic games in your browser.","x"],
["Pocket Arcade","Open source","https://github.com/YangYChao/pocket-arcade","YangYChao/pocket-arcade","20 responsive mini-games."],
["Polaris","Unblocked hub","https://github.com/Skoolgq/Polaris","Skoolgq/Polaris","Games and apps site (its web address is offline)."],
["Portable Retro Games","Retro","https://github.com/aciderix/portable-retro-games","aciderix/portable-retro-games","Retro games, each a standalone HTML file."],
["Ramesh Games","Open source","","","","?"],
["Random HTML Games","Open source","https://alekholt.github.io/random-html-games/","AlekHolt/random-html-games","Single-file browser games."],
["Ron Retro Games","Retro","https://arcaderonin.github.io/","ArcadeRonin/ArcadeRonin.github.io","Retro Ron's games and blog."],
["Rook","Unblocked hub","","","","?"],
["Saiz Games","Open source","https://github.com/saizonic/saizonic.github.io","saizonic/saizonic.github.io","Games made by Saizonic."],
["Selenite","Unblocked hub","https://selenite.cc","selenite-cc/selenite-old","Open-source games site."],
["Seraph","Unblocked hub","https://github.com/a456pur/seraph","a456pur/seraph","500+ games with custom settings (its site is offline)."],
["SFoolsOS","Web OS","https://github.com/SomeRandomFella/SFoolsOS","SomeRandomFella/SFoolsOS","Single-file web terminal for games and chat."],
["SGS OS","Web OS","https://junifer-sgs.github.io/SGS-OS/","Junifer-sgs/SGS-OS","In-browser OS that runs HTML games and tools."],
["SHS Games","Unblocked hub","https://shsgames.github.io/","SHSGames/shsgames.github.io","Games site."],
["Simple Games","Open source","","","","?"],
["Simple Gamez","Open source","https://github.com/Rahul22211/Simple-Gamez","Rahul22211/Simple-Gamez","Mini games in HTML, CSS and JS."],
["Sincera GameHub","Open source","","","","?"],
["Skymoon Games","Open source","","","","?"],
["Slop Games","Open source","https://niuslar.github.io/SlopGames/","Niuslar/SlopGames","Arcade of vibe-coded single-file games."],
["Space Proxy","Proxy hub","https://github.com/jkjkjiin/Space-proxy","jkjkjiin/Space-proxy","Clean web proxy with games and apps."],
["SPS Mini Games","Open source","","","","?"],
["Stalinsky Games","Open source","","","","?"],
["Storm0s","Web OS","","","","?"],
["Strata Mind Game Zone","Open source","","","","?"],
["StrongDog XP","Unblocked hub","","","1000+ games with saved progress.","?"],
["Terra Cotta Game Suite","Open source","https://theminescout.github.io/terra-cotta-game-suite/","TheMinescout/terra-cotta-game-suite","Single-file HTML5 arcade collection."],
["The Arcade Madness","Open source","https://bigmouse1976.github.io/The-Arcade-Madness/","Bigmouse1976/The-Arcade-Madness","Tetris, Snake, Sokoban and more."],
["Tiny Arcade","Open source","https://github.com/notchup-hq/arcade","notchup-hq/arcade","Neon arcade of tiny browser games."],
["Truffled","Unblocked hub","https://truffled.lol","","Games site known for big web ports."],
["Tundra","Unblocked hub","https://github.com/icee9kk/tundra","icee9kk/tundra","Games site."],
["Tvanas Games","Open source","https://tvanas.nl/","tvanas/tvanas.github.io","Tvanas's site."],
["UGS","Unblocked hub","https://github.com/bubbls/UGS-Assets","bubbls/UGS-Assets","Ultimate Game Stash game files."],
["Ultimate Unblocked","Unblocked hub","https://3kh0-x.vercel.app","angelicwine/website-x","3kh0-based games site."],
["Ultimate Web Game Ports","Directory","https://rgc.zone/decomplist/index.html","Carter54git/Ultimate-Catalog-Of-Web-Game-Ports","Catalog of games ported to the web."],
["Umbrion","Unblocked hub","https://eclipsargames.github.io/Umbrion/","EclipsarGames/Umbrion","Lightweight static games site."],
["Unb Games","Unblocked hub","https://github.com/Fluffygirlwoman/UnblockedGames","Fluffygirlwoman/UnblockedGames","Games site, originally on Google Sites."],
["Unblock Game Collections","Unblocked hub","https://justa5thgrader.github.io/unblock-game-collection/","justa5thgrader/unblock-game-collection","Easy-to-deploy game collection."],
["Unblocked Zone","Unblocked hub","https://bi66ie619.github.io/bi6zone.github.io/","BI66IE619/bi6zone.github.io","BI6ZONE games and apps."],
["Uranium","Unblocked hub","https://bigbuilderl.github.io/Uranium/","BIGbuilderL/Uranium","Games site."],
["Valera","Open source","https://github.com/Brukhno/Valera-games","Brukhno/Valera-games","Valera's games."],
["Vinot Browser Games","Open source","","","","?"],
["Void Network","Proxy hub","https://theundergroumdnetwork.github.io/Void-Networks-Web-Page-/","Theundergroumdnetwork/Void-Networks-Web-Page-","Void Network's portal."],
["WASM Games","Open source","","","","?"],
["Wavde Games","Open source","https://wavde.github.io/games/","wavde/games","Wavde's browser games."],
["Web Arcade","Open source","","","","?"],
["Web Games","Directory","https://github.com/genizy/web-port","genizy/web-port","Web ports of PC games."],
["Webcade","Open source","https://github.com/mahmon/webcade","mahmon/webcade","Simple JS and HTML5 games."],
["WYF Games","Open source","","","","?"],
["Yahayuta Mini Games","Open source","https://github.com/yahayuta/mini_games","yahayuta/mini_games","Mini-games by yahayuta."],
["YJ JavaScript Mini Games","Open source","https://github.com/yjyoon-dev/javascript-mini-game","yjyoon-dev/javascript-mini-game","Mini-games collection in JS."],
["YouTube Playables","Portal","https://www.youtube.com/playables","","Free games you play right on YouTube.","x"],
["ZLostTK Games","Open source","https://zlosttk.github.io/JavaScript-Games/","ZLostTK/JavaScript-Games","JavaScript games by ZLostTK."],
["Zones","Unblocked hub","","","","?"]
];

const CAT_ICON={"Unblocked hub":"🕹️","Proxy hub":"🛰️","Open source":"🧩","Game jam":"🏆","Engine":"⚙️","Offline pack":"💾","Directory":"📚","Portal":"🎯","Retro":"👾","Web OS":"💻"};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const slug=s=>"cs-"+s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const hostOf=u=>{try{return new URL(u).host.replace(/^www\./,"");}catch(e){return "";}};
const hue=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h%360;};

{const gm=GAME_SOURCES.find(s=>s.id==="gamemonetize"); if(gm)gm.note="Thousands of free HTML5 games, with new ones added every day.";}
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
const NOFRAME_HOSTS=/(^|\.)(github\.com|gitlab\.com|codeberg\.org)$/;
GS_DATA.forEach(([name,cat,url,repo,desc,flags=""])=>{
  const id=slug(name);
  if(GAME_SOURCES.some(s=>s.id===id||norm(s.name)===norm(name)))return;   // e.g. Crazy Games is already a built-in source
  const unconfirmed=flags.includes("?");
  const portal=unconfirmed?"https://github.com/search?type=repositories&q="+encodeURIComponent(name):(url||(repo?"https://github.com/"+repo:""));
  const note=unconfirmed?((desc?desc+" ":"")+"No official link found yet, so this opens a GitHub search for it."):(desc||cat);
  GAME_SOURCES.push({id,name,cat,icon:CAT_ICON[cat]||"🎮",note,kind:"site",portal,repo:repo||"",community:true,unconfirmed,
    noframe:unconfirmed||flags.includes("x")||NOFRAME_HOSTS.test(hostOf(portal))});
});

/* ---------- recent + helpers ---------- */
const RKEY="lumin-src-recent";
let recent=[];try{recent=JSON.parse(localStorage.getItem(RKEY)||"[]");}catch(e){}
function touchRecent(id){recent=[id,...recent.filter(x=>x!==id)].slice(0,24);localStorage.setItem(RKEY,JSON.stringify(recent));}
function avatar(name,size){const h=hue(name),ch=(name.match(/[a-z0-9]/i)||["?"])[0].toUpperCase();
  return `<span class="cs-av" style="--h:${h};width:${size}px;height:${size}px;font-size:${Math.round(size*.46)}px">${esc(ch)}</span>`;}
/* ---------- Where GodlyOS is running ----------
   Hosted as a claude.ai artifact, the page sits in a sandbox whose security policy
   blocks requests, images and embedded pages from other sites, and usually window.open.
   Links (<a href>) still open outside. Detect that up front where we can, and learn it
   from the browser's security-policy reports where we can't. */
const SANDBOXED=(()=>{try{if(window.claude)return true;}catch(e){}return /(^|\.)(claudeusercontent\.com|claude\.ai|claude\.site)$/.test(location.hostname);})();
let FRAMES_BLOCKED=SANDBOXED, NET_BLOCKED=SANDBOXED;
window.GODLY_ENV={get sandboxed(){return SANDBOXED;},get framesBlocked(){return FRAMES_BLOCKED;},get netBlocked(){return NET_BLOCKED;}};

/* Open an outside address as a real link: works where window.open is refused */
function openLink(u){ if(!u)return; const a=document.createElement("a"); a.href=u; a.target="_blank"; a.rel="noopener noreferrer"; a.style.display="none"; document.body.appendChild(a); a.click(); setTimeout(()=>a.remove(),0); }
const _open=window.open.bind(window);
window.open=function(u,t,f){ if(typeof u==="string"&&/^https?:\/\//i.test(u)&&(!t||t==="_blank")){ openLink(u); return null; } return _open(u,t,f); };
const openTab=openLink;
function openNova(u){if(u)spawn("browser",{multi:true,url:u});}

/* An embedded page was refused: swap the blank frame for a card with a real link */
function frameRefused(fr){
  const wrap=fr.closest(".cs-framewrap"); if(!wrap||wrap.dataset.refused)return; wrap.dataset.refused="1";
  const u=fr.dataset.src||fr.src, name=fr.dataset.name||hostOf(u);
  wrap.innerHTML=`<div class="cs-refused"><div class="cs-refused-ico">↗</div><h3>${esc(name)} opens in its own tab here</h3>
    <p>${SANDBOXED||FRAMES_BLOCKED?"This copy of GodlyOS runs inside a page that doesn't allow other websites to be shown in it.":"This site doesn't allow itself to be shown inside other pages."} It works normally in a new tab${SANDBOXED?", and inside GodlyOS once you host GodlyOS yourself (for example on GitHub Pages)":""}.</p>
    <a class="btn primary" href="${esc(u)}" target="_blank" rel="noopener noreferrer">Open ${esc(hostOf(u)||name)} ↗</a></div>`;
}
const originOf=u=>{try{return new URL(u,location.href).origin;}catch(e){return "";}};
document.addEventListener("securitypolicyviolation",e=>{
  const d=e.effectiveDirective||e.violatedDirective||"";
  if(/^(frame|child)-src/.test(d)){ FRAMES_BLOCKED=true; const o=originOf(e.blockedURI);
    document.querySelectorAll("iframe.game-frame").forEach(fr=>{ if(!o||originOf(fr.dataset.src||fr.src)===o)frameRefused(fr); }); }
  else if(/^connect-src/.test(d)) NET_BLOCKED=true;
});

/* A window showing one outside page (a source site or a single game) */
function openSiteWindow({title,url,icon="🎮",avatarName,repo,back="all"}){
  const id=spawn("games",{multi:true,w:980,h:660}),rec=windows.get(id),body=$(".win-body",rec.el);
  $(".win-title",rec.el).innerHTML=`<span class="gi">${icon}</span>${esc(title)}`;
  body.innerHTML=`<div class="game-stage"><div class="gbar">
      <button class="br-nav" data-a="lib" title="Back to the library">‹ Library</button>
      ${avatarName?avatar(avatarName,22):""}<b class="cs-wtitle">${esc(title)}</b><span class="faint cs-host">${esc(hostOf(url))}</span>
      <div style="flex:1"></div>
      <button class="br-nav" data-a="reload" title="Reload">⟳</button>
      <button class="br-nav" data-a="nova" title="Open in Nova Browser">🌐</button>
      ${repo?`<a class="br-nav" href="https://github.com/${esc(repo)}" target="_blank" rel="noopener noreferrer" title="Source code on GitHub">{ }</a>`:""}
      <a class="br-nav" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="Open in a new browser tab">↗</a></div>
    <div class="cs-framewrap"><iframe class="game-frame" data-src="${esc(url)}" data-name="${esc(title)}" src="${esc(url)}" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-pointer-lock allow-modals allow-downloads allow-orientation-lock allow-presentation" allow="autoplay; fullscreen; gamepad; clipboard-write" allowfullscreen referrerpolicy="no-referrer"></iframe>
      <div class="cs-hint">Blank or refused? Some sites block being shown inside other pages. <a class="btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open in a new tab ↗</a></div></div></div>`;
  const fr=$("iframe",body),hint=$(".cs-hint",body);
  setTimeout(()=>hint&&hint.classList.add("gone"),7000);
  body.onclick=e=>{const b=e.target.closest("[data-a]");if(!b)return;const a=b.dataset.a;
    if(a==="lib"){body.onclick=null;buildGames(body,back);$(".win-title",rec.el).innerHTML=`<span class="gi">🎮</span>Game Library`;}
    else if(a==="reload"){const f=$("iframe.game-frame",body);if(f)f.src=url;}
    else if(a==="nova")openNova(url);};
  return id;
}

/* A source opened in its own window, or in a new tab where it can't be embedded */
function launchSource(s){
  if(!s.portal){toast("No link for "+s.name);return;}
  touchRecent(s.id);
  try{Ach.addTo("srcs",s.id);}catch(e){}
  if(s.noframe||FRAMES_BLOCKED){openLink(s.portal);
    toast(s.unconfirmed?`Searching GitHub for ${s.name}…`:`${s.name} opened in a new tab`+(s.noframe?"":" (this page can't show other sites inside it)"));return;}
  openSiteWindow({title:s.name,url:s.portal,icon:s.icon,avatarName:s.name,repo:s.repo});
}
window.launchSource=launchSource;

/* One game from a catalog: in a window where embedding works, else a new tab */
function launchCatalogGame(g,srcId){
  if(FRAMES_BLOCKED){openLink(g.url);toast(`${g.title} opened in a new tab`);return;}
  openSiteWindow({title:g.title,url:g.url,icon:"🎮",back:"src:"+srcId});
}

/* ---------- Combined list: every source GodlyOS knows about ---------- */
function combined(){
  const out=[];
  GAMES.forEach(g=>out.push({key:"g:"+g.id,name:g.name,cat:"Built-in",icon:g.icon,note:"GodlyOS Arcade · "+g.cat,type:"builtin",g}));
  out.push({key:"t:lumin",name:"LuminSDK",cat:"SDK",icon:"🌟",note:"1,000+ games through one script tag",type:"tab",tab:"lumin"});
  out.push({key:"t:zen",name:"Zen GS",cat:"SDK",icon:"🕹️",note:"1,700+ games from a Zen GS tag",type:"tab",tab:"zen"});
  GAME_SOURCES.forEach(s=>out.push({key:"s:"+s.id,name:s.name,cat:s.community?s.cat:(s.kind==="feed"?"Live feed":"Network"),icon:s.icon,note:s.note,type:"source",s,host:hostOf(s.portal)}));
  return out;
}

function renderAll(c,api){
  const items=combined();
  const cats=[...new Set(items.map(i=>i.cat))];
  let q="",filt="all";
  c.innerHTML=`<div class="gl-hero liquid cs-hero"><h2>🌐 All Sources</h2>
      <p>Every game source in one place: the GodlyOS Arcade, the SDKs, game networks and ${GAME_SOURCES.filter(s=>s.community).length} community sites. Search them all at once and open any of them in its own window.</p>
      <div class="cs-stats"><span><b>${items.length}</b> sources</span><span><b class="cs-nlib">${installedSources.length}</b> in your library</span><span><b class="cs-nrec">${recent.length}</b> recently opened</span></div></div>
    <div class="cs-tools"><input class="field cs-q" type="search" placeholder="Search all sources…" aria-label="Search all sources">
      <button class="btn" data-x="surprise" title="Open a random source">🎲 Surprise me</button></div>
    <div class="cs-chips" role="tablist"></div><div class="cs-count faint"></div><div class="cs-grid"></div>`;
  const grid=$(".cs-grid",c),chips=$(".cs-chips",c),count=$(".cs-count",c),qi=$(".cs-q",c);
  const chipList=()=>[["all","All"],["lib","⭐ My library"],["recent","🕘 Recent"],...cats.map(k=>[k,k])];
  const paintChips=()=>{chips.innerHTML=chipList().map(([k,l])=>`<button class="cs-chip${k===filt?" on":""}" data-f="${esc(k)}">${esc(l)}</button>`).join("");};
  const inLib=i=>i.type==="source"&&installedSources.includes(i.s.id);
  const list=()=>{let L=items;
    if(filt==="lib")L=L.filter(inLib);
    else if(filt==="recent")L=recent.map(id=>L.find(i=>i.key==="s:"+id)).filter(Boolean);
    else if(filt!=="all")L=L.filter(i=>i.cat===filt);
    if(q){const w=q.toLowerCase().split(/\s+/).filter(Boolean);L=L.filter(i=>{const t=(i.name+" "+i.cat+" "+(i.note||"")+" "+(i.host||"")).toLowerCase();return w.every(x=>t.includes(x));});}
    return L;};
  const tile=i=>{const lib=inLib(i);
    return `<div class="cs-tile" data-k="${esc(i.key)}" tabindex="0" role="button" aria-label="Open ${esc(i.name)}">
      <div class="cs-top">${i.type==="source"&&i.s.community?avatar(i.name,38):`<span class="cs-emo">${i.icon}</span>`}
        <div class="cs-meta"><b>${esc(i.name)}</b><small>${esc(i.cat)}${i.host?" · "+esc(i.host):""}</small></div></div>
      <div class="cs-note">${esc(i.note||"")}</div>
      <div class="cs-acts">${i.type==="source"?`<button class="cs-ab${lib?" on":""}" data-b="star" title="${lib?"Remove from":"Add to"} my library">${lib?"★":"☆"}</button>
        <button class="cs-ab" data-b="nova" title="Open in Nova Browser">🌐</button><button class="cs-ab" data-b="tab" title="Open in a new tab">↗</button>`:""}
        ${i.type==="source"&&i.s.unconfirmed?`<span class="cs-unc" title="No official link found yet">unconfirmed</span>`:""}<span class="cs-play">${i.type==="source"&&i.s.noframe?(i.s.unconfirmed?"🔍 Find":"↗ Open"):"▶ Open"}</span></div></div>`;};
  const paint=()=>{const L=list();$(".cs-nlib",c).textContent=installedSources.length;$(".cs-nrec",c).textContent=recent.length;count.textContent=L.length===items.length?`Showing all ${L.length}`:`${L.length} of ${items.length}`;
    grid.innerHTML=L.length?L.map(tile).join(""):`<div class="muted cs-empty">${filt==="lib"?"Nothing in your library yet. Tap ☆ on any source to add it.":filt==="recent"?"Sources you open show up here.":"No sources match “"+esc(q)+"”."}</div>`;};
  const open=i=>{if(i.type==="builtin")launchGame(i.g);else if(i.type==="tab")api.go(i.tab);
    else if(i.s.kind==="site")launchSource(i.s);else api.go("src:"+i.s.id,true);};
  qi.oninput=()=>{q=qi.value.trim();paint();};
  chips.onclick=e=>{const b=e.target.closest("[data-f]");if(!b)return;filt=b.dataset.f;paintChips();paint();};
  $("[data-x=surprise]",c).onclick=()=>{const S=list().filter(i=>i.type==="source"&&i.s.kind==="site"&&!i.s.unconfirmed),E=S.filter(i=>!i.s.noframe),L=E.length?E:S;const p=L[Math.floor(Math.random()*L.length)];if(p){toast("🎲 "+p.name);try{Ach.unlock("lucky");}catch(e){}launchSource(p.s);}};
  grid.onclick=e=>{const t=e.target.closest(".cs-tile");if(!t)return;const i=items.find(x=>x.key===t.dataset.k);if(!i)return;
    const b=e.target.closest("[data-b]");
    if(b){e.stopPropagation();const s=i.s;
      if(b.dataset.b==="star"){if(installedSources.includes(s.id)){uninstallSource(s.id);toast(s.name+" removed from your library");}else{installSource(s.id);toast("★ "+s.name+" added to your library");}paint();}
      else if(b.dataset.b==="nova")openNova(s.portal);else if(b.dataset.b==="tab")openTab(s.portal);return;}
    open(i);};
  grid.onkeydown=e=>{if((e.key==="Enter"||e.key===" ")&&e.target.classList.contains("cs-tile")){e.preventDefault();e.target.click();}};
  paintChips();paint();
}

/* "My Sources" grid, used once the library holds more sources than fit as tabs */
function renderMine(c,api){
  const mine=installedSources.map(srcById).filter(Boolean);
  c.innerHTML=`<div class="gl-hero liquid"><h2>⭐ My Sources</h2><p>${mine.length} sources in your library. Add or remove them in All Sources or the App Store.</p></div><div class="cs-grid"></div>`;
  $(".cs-grid",c).innerHTML=mine.map(s=>`<div class="cs-tile" data-id="${esc(s.id)}" tabindex="0" role="button"><div class="cs-top">${s.community?avatar(s.name,38):`<span class="cs-emo">${s.icon}</span>`}<div class="cs-meta"><b>${esc(s.name)}</b><small>${esc(s.cat)}</small></div></div><div class="cs-note">${esc(s.note)}</div><div class="cs-acts"><span class="cs-play">▶ Open</span></div></div>`).join("");
  $(".cs-grid",c).onclick=e=>{const t=e.target.closest(".cs-tile");if(!t)return;const s=srcById(t.dataset.id);if(!s)return;s.kind==="site"?launchSource(s):api.go("src:"+s.id,true);};
}

/* ---------- Game Library: adds the All Sources tab ---------- */
const MAX_TABS=6;
buildGames=function(body,ctx){
  let tab=(typeof ctx==="string"?ctx:ctx&&ctx.rec&&ctx.rec.opts&&ctx.rec.opts.tab)||"built";
  const showTabs=()=>installedSources.length<=MAX_TABS;
  const tabs=()=>[["built","⚡ Built-in"],["all",`🌐 All Sources · ${combined().length}`],["lumin","🌟 LuminSDK"],["zen","🕹️ Zen GS"],
    ...(showTabs()?installedSources.map(id=>{const s=srcById(id);return s?["src:"+id,s.icon+" "+s.name]:null;}).filter(Boolean)
      :[["mine",`⭐ My Sources · ${installedSources.length}`]])];
  body.innerHTML=`<div class="gl"><div class="gl-tabs" id="gl-tabs"></div><div id="gl-body"></div></div>`;
  const api={go(t,force){ if(t.startsWith("src:")){const s=srcById(t.slice(4));if(s&&s.kind==="site"){launchSource(s);return;} if(!installedSources.includes(t.slice(4))&&!force)return;} tab=t;render(); }};
  function paintTabs(){ const T=tabs(); const extra=tab.startsWith("src:")&&!T.some(x=>x[0]===tab)?(s=>s?[[tab,s.icon+" "+s.name]]:[])(srcById(tab.slice(4))):[];
    $("#gl-tabs",body).innerHTML=[...T,...extra].map(([t,l])=>`<button class="gl-tab${t===tab?" on":""}" data-t="${esc(t)}">${esc(l)}</button>`).join("")
      +`<button class="gl-tab gl-add" data-t="__add" title="Add game sources">＋ Sources</button>`;
    $$(".gl-tab",body).forEach(b=>b.onclick=()=>{ if(b.dataset.t==="__add"){spawn("store",{tab:"sources"});return;} tab=b.dataset.t;render(); }); }
  function render(){ paintTabs(); const c=$("#gl-body",body); c.scrollTop=0;
    if(tab==="built")renderBuilt(c);
    else if(tab==="all")renderAll(c,api);
    else if(tab==="mine")renderMine(c,api);
    else if(tab==="lumin")renderLumin(c);
    else if(tab==="zen")renderZen(c);
    else if(tab.startsWith("src:")){const s=srcById(tab.slice(4)); if(s)renderSource(c,s); else {tab="built";render();}} }
  body._gl={get tab(){return tab;},paintTabs,render,go:t=>{tab=t;render();}};
  render();
};
/* Library changed (source added/removed): keep each window on its tab.
   All Sources only refreshes its tab bar so search text and scroll stay put. */
refreshGames=function(){
  windows.forEach(w=>{ if(w.app!=="games")return; const b=$(".win-body",w.el); if(!b||!b._gl||!$(".gl",b))return;
    const t=b._gl.tab;
    if(t==="all")b._gl.paintTabs();
    else if(t.startsWith("src:")&&!installedSources.includes(t.slice(4)))b._gl.go("all");
    else b._gl.render(); });
};

/* Community sources shown as a tab (≤6 installed): a launcher page */
const _renderSource=renderSource;
/* The whole GameMonetize catalog ships with GodlyOS (gm/catalog.json, rows of
   [id, title, hash, category index]); a game's address and cover come from its hash.
   Where the network is open, the newest games from the live feed are merged on top. */
const SNAP={gamemonetize:"gm/catalog.json"};
const feedCache={};
const GM_HASH=/\/([a-z0-9]{20,40})\/?$/i;
/* Feed titles can carry HTML entities (&amp;): decode them to plain text without running anything */
const plainText=t=>{ try{ return (new DOMParser().parseFromString(String(t||""),"text/html").documentElement.textContent||"").replace(/[​-‏⁠﻿]/g,"").trim(); }catch(e){ return String(t||""); } };
const sortKey=t=>t.replace(/^[^\p{L}\p{N}]+/u,"").toLowerCase();
const gmGame=(id,title,hash,cat)=>({id:String(id),title:String(title||"Game"),hash,cat:cat||"",
  url:`https://html5.gamemonetize.co/${hash}/`,thumb:`https://img.gamemonetize.com/${hash}/512x384.jpg`});
async function loadFeed(s){
  if(feedCache[s.id])return feedCache[s.id];
  let games=[],updated="",local=new Set(),live=false;
  if(SNAP[s.id]){ try{ const j=await (await fetch(SNAP[s.id])).json();
    updated=j.updated||""; local=new Set((j.local||[]).map(String));
    games=j.games.map(r=>gmGame(r[0],r[1],r[2],j.cats[r[3]])); }catch(e){} }
  if(!NET_BLOCKED&&s.feed){
    try{ const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),7000);
      const r=await fetch(s.feed(1).replace(/num=\d+/,"num=100"),{signal:ctl.signal,referrerPolicy:"no-referrer"}); clearTimeout(t);
      const j=await r.json(), have=new Set(games.map(g=>g.id)), fresh=[];
      (Array.isArray(j)?j:[]).forEach(g=>{ const m=String(g&&g.url||"").match(GM_HASH);
        if(m&&/^https:\/\//.test(g.url)&&!have.has(String(g.id)))fresh.push(gmGame(g.id,plainText(g.title),m[1],String(g.category||""))); });
      games=fresh.concat(games); live=true;
    }catch(e){}
  }
  if(!games.length)return null;
  return feedCache[s.id]={games,live,updated,local};
}
const GM_CAT_ICON={Action:"💥",Adventure:"🧭",Arcade:"👾",Puzzle:"🧩",Racing:"🏎️",Shooting:"🎯",Sports:"⚽",Soccer:"⚽",Girls:"💄",Boys:"🛹",
  Hypercasual:"👆",Clicker:"🖱️",Cooking:"🍳",Multiplayer:"👥",Stickman:"🕺",".IO":"🌐","3D":"🧊",Strategy:"♟️",Bejeweled:"💎",Driving:"🚗",
  Car:"🚗",Cars:"🚗",Animal:"🐾",Escape:"🚪",Fighting:"🥊",Horror:"👻",Kids:"🧸","Dress-up":"👗",Board:"🎲",Card:"🃏",Skill:"🎯",Simulation:"🏗️",Mahjong:"🀄",Match3:"💎",Physics:"⚙️",Platformer:"🍄",Educational:"📚"};
function gmTile(g){ let h=0; for(const ch of g.title)h=(h*31+ch.charCodeAt(0))%360;
  const words=g.title.replace(/[^\p{L}\p{N} ]/gu,"").split(/\s+/).filter(Boolean);
  const ini=(words[0]?.[0]||"G")+(words[1]?.[0]||"");
  return `<div class="zg-cover cs-gtile" style="--h:${h}"><span class="cs-gtile-ico">${GM_CAT_ICON[g.cat]||"🎮"}</span><span class="cs-gtile-ini">${esc(ini.toUpperCase())}</span></div>`; }
function renderFeed(c,s){
  const on=installedSources.includes(s.id);
  c.innerHTML=`<div class="gl-hero liquid"><h2>${s.icon} ${esc(s.name)}</h2><p>${esc(s.note)}</p>
    <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
      <a class="btn" href="${esc(s.portal)}" target="_blank" rel="noopener noreferrer">Open ${esc(s.name)} ↗</a>
      <button class="btn" data-a="lib">${on?"🗑 Remove from library":"☆ Add to library"}</button></div></div>
    <div class="cs-feed"><div class="muted" style="text-align:center;padding:40px">Loading ${esc(s.name)}'s catalog…</div></div>`;
  $("[data-a=lib]",c).onclick=()=>{ if(installedSources.includes(s.id)){uninstallSource(s.id);toast(s.name+" removed from your library");}else{installSource(s.id);toast("★ "+s.name+" added to your library");} };
  const box=$(".cs-feed",c);
  loadFeed(s).then(F=>{
    if(!box.isConnected)return;
    if(!F||!F.games.length){box.innerHTML=sdkNote(`Couldn't load ${esc(s.name)}'s catalog. Use <b>Open ${esc(s.name)} ↗</b> above to browse it on its own site.`);return;}
    const N=F.games.length, fmt=n=>n.toLocaleString();
    const counts={}; F.games.forEach(g=>{if(g.cat)counts[g.cat]=(counts[g.cat]||0)+1;});
    const cats=Object.keys(counts).sort((a,b)=>counts[b]-counts[a]);
    /* Remote covers only where outside images can load; elsewhere a drawn tile */
    const remoteImg=!SANDBOXED&&!NET_BLOCKED;
    const cover=g=>F.local.has(g.id)?`<img class="zg-cover" loading="lazy" src="gm/${esc(g.id)}.jpg" alt="">`
      :remoteImg?`<img class="zg-cover" loading="lazy" src="${esc(g.thumb)}" alt="" data-t="1">`:gmTile(g);
    let q="",cat="All",sort="new",L=[],shown=0;
    box.innerHTML=`<div class="cs-feedhead"><span class="cs-src ${F.live?"live":""}">${F.live?"● Live":"Full catalog"}</span>
        <span class="faint">${fmt(N)} games${F.live?` · newest straight from ${esc(s.name)}`:F.updated?` · saved ${esc(F.updated)}`:""}</span></div>
      ${FRAMES_BLOCKED?`<div class="faint cs-feednote">Games open in a new tab here: this claude.ai page doesn't allow other websites inside it. Hosted on your own site (for example GitHub Pages), GodlyOS plays them in a window.</div>`:""}
      <div class="cs-tools"><input class="field cs-q" type="search" placeholder="Search ${fmt(N)} games…" aria-label="Search games">
        <select class="field cs-sort" aria-label="Sort games"><option value="new">Newest first</option><option value="old">Oldest first</option><option value="az">A–Z</option></select></div>
      <div class="cs-chips"></div><div class="faint cs-count"></div><div class="zg-grid"></div><div class="cs-more"></div>`;
    const grid=$(".zg-grid",box),chips=$(".cs-chips",box),more=$(".cs-more",box),count=$(".cs-count",box);
    const PAGE=96;
    const card=g=>`<button class="zg-card" data-i="${esc(g.id)}" title="${esc(g.title)}">${cover(g)}<span class="zg-title">${esc(g.title)}</span>${g.cat?`<span class="cs-gcat">${esc(g.cat)}</span>`:""}</button>`;
    const fixImgs=()=>grid.querySelectorAll("img[data-t]:not([data-f])").forEach(im=>{im.dataset.f=1;
      im.onerror=()=>{const g=F.games.find(x=>x.id===im.closest("[data-i]")?.dataset.i);im.outerHTML=g?gmTile(g):"";};});
    const page=()=>{ if(shown>=L.length)return; grid.insertAdjacentHTML("beforeend",L.slice(shown,shown+PAGE).map(card).join("")); shown=Math.min(L.length,shown+PAGE); fixImgs();
      more.innerHTML=shown<L.length?`<button class="btn" data-a="more">Show more (${fmt(L.length-shown)} left)</button>`:""; };
    const drawChips=()=>{chips.innerHTML=[`<button class="cs-chip${cat==="All"?" on":""}" data-f="All">All · ${fmt(N)}</button>`]
      .concat(cats.map(k=>`<button class="cs-chip${k===cat?" on":""}" data-f="${esc(k)}">${GM_CAT_ICON[k]||""} ${esc(k)} · ${fmt(counts[k])}</button>`)).join("");};
    const draw=()=>{ const terms=q.split(/\s+/).filter(Boolean);
      L=F.games.filter(g=>(cat==="All"||g.cat===cat)&&(!terms.length||terms.every(t=>g.title.toLowerCase().includes(t))));
      if(sort==="az"){ const col=new Intl.Collator(undefined,{sensitivity:"base",numeric:true}); L.forEach(g=>{if(g.sk==null)g.sk=sortKey(g.title);}); L=L.slice().sort((a,b)=>col.compare(a.sk,b.sk)); } else if(sort==="old")L=L.slice().reverse();
      count.textContent=(q||cat!=="All")?`${fmt(L.length)} match${L.length===1?"":"es"}`:"";
      grid.innerHTML=L.length?"":`<div class="muted cs-empty">No games match.</div>`; shown=0; page(); };
    let tq; $(".cs-q",box).oninput=e=>{clearTimeout(tq);tq=setTimeout(()=>{q=e.target.value.trim().toLowerCase();draw();},140);};
    $(".cs-sort",box).onchange=e=>{sort=e.target.value;draw();};
    chips.onclick=e=>{const b=e.target.closest("[data-f]");if(b){cat=b.dataset.f;drawChips();draw();}};
    more.onclick=e=>{if(e.target.closest("[data-a=more]"))page();};
    /* Load the next page as the bottom comes into view */
    if("IntersectionObserver" in window){ const io=new IntersectionObserver(es=>{ if(!box.isConnected){io.disconnect();return;} if(es.some(x=>x.isIntersecting))page(); },{rootMargin:"600px"}); io.observe(more); }
    grid.onclick=e=>{const b=e.target.closest("[data-i]");if(!b)return;const g=F.games.find(x=>x.id===b.dataset.i);if(g){touchRecent(s.id);launchCatalogGame(g,s.id);}};
    drawChips(); draw();
  });
}
renderSource=function(c,s){
  if(s.kind==="feed")return renderFeed(c,s);
  if(s.kind!=="site")return _renderSource(c,s);
  c.innerHTML=`<div class="gl-hero liquid cs-hero"><div style="display:flex;gap:14px;align-items:center">${avatar(s.name,54)}<div><h2 style="margin:0">${esc(s.name)}</h2><div class="faint" style="font-size:12px;margin-top:3px">${esc(s.cat)} · ${esc(hostOf(s.portal))}</div></div></div>
    <p>${esc(s.note)}</p>
    <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn primary" data-a="play">▶ Open here</button><button class="btn" data-a="nova">🌐 Nova Browser</button>
      <button class="btn" data-a="tab">↗ New tab</button>${s.repo?`<button class="btn" data-a="repo">{ } Source code</button>`:""}
      <button class="btn" data-a="rm">🗑 Remove from library</button></div></div>`;
  c.querySelector(".cs-hero").onclick=e=>{const b=e.target.closest("[data-a]");if(!b)return;const a=b.dataset.a;
    if(a==="play")launchSource(s);else if(a==="nova")openNova(s.portal);else if(a==="tab")openTab(s.portal);
    else if(a==="repo")openTab("https://github.com/"+s.repo);else if(a==="rm"){uninstallSource(s.id);toast(s.name+" removed from your library");}};
};

/* ---------- App Store › Game Sources: search, filter, add all ---------- */
renderStoreSources=function(c){
  const cats=["All",...new Set(GAME_SOURCES.map(s=>s.community?s.cat:"Networks & SDKs"))];
  let q="",cat="All";
  c.innerHTML=`<div class="gl-hero liquid" style="margin:0 0 14px"><h2>🎮 Game Sources</h2><p>${GAME_SOURCES.length} sources. Add any to your Game Library, or browse them all at once in Game Library › 🌐 All Sources.</p>
      <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" data-x="all">⬇ Add all</button><button class="btn" data-x="none">Remove all</button><button class="btn" data-x="hub">🌐 Open All Sources</button></div></div>
    <div class="cs-tools"><input class="field cs-q" type="search" placeholder="Search sources…" aria-label="Search sources"></div>
    <div class="cs-chips"></div><div class="cs-count faint"></div><div class="store-grid cs-store" id="src-cards"></div>`;
  const grid=$("#src-cards",c),chips=$(".cs-chips",c),count=$(".cs-count",c);
  const group=s=>s.community?s.cat:"Networks & SDKs";
  const list=()=>GAME_SOURCES.filter(s=>(cat==="All"||group(s)===cat)&&(!q||(s.name+" "+s.cat+" "+s.note+" "+hostOf(s.portal)).toLowerCase().includes(q)));
  const draw=()=>{chips.innerHTML=cats.map(k=>`<button class="cs-chip${k===cat?" on":""}" data-f="${esc(k)}">${esc(k)}</button>`).join("");
    const L=list();count.textContent=`${L.length} sources · ${installedSources.length} in your library`;
    grid.innerHTML=L.map(s=>{const on=installedSources.includes(s.id);
      return `<div class="card liquid cs-scard"><div style="display:flex;gap:12px;align-items:flex-start">${s.community?avatar(s.name,40):`<div style="font-size:32px">${s.icon}</div>`}<div style="flex:1;min-width:0"><b>${esc(s.name)}</b> ${s.kind==="feed"?'<span class="src-badge live">live catalog</span>':s.community?`<span class="src-badge">${esc(s.cat)}</span>${s.unconfirmed?` <span class="src-badge cs-unc">unconfirmed</span>`:""}`:'<span class="src-badge">portal</span>'}
        <div class="faint cs-hostline">${esc(hostOf(s.portal))}</div><div class="muted" style="font-size:12px;margin:6px 0 10px">${esc(s.note)}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn ${on?"":"primary"} shimmer" data-i="${esc(s.id)}" style="font-size:12px;padding:6px 14px">${on?"✓ Added · Remove":"⬇ Add to Library"}</button>${s.kind==="site"?`<button class="btn" data-o="${esc(s.id)}" style="font-size:12px;padding:6px 12px">${s.noframe?(s.unconfirmed?"🔍 Find":"↗ Open"):"▶ Open"}</button>`:""}</div></div></div></div>`;}).join("")||`<div class="muted cs-empty">No sources match.</div>`;};
  $(".cs-q",c).oninput=e=>{q=e.target.value.trim().toLowerCase();draw();};
  chips.onclick=e=>{const b=e.target.closest("[data-f]");if(b){cat=b.dataset.f;draw();}};
  grid.onclick=e=>{const b=e.target.closest("[data-i],[data-o]");if(!b)return;
    if(b.dataset.o){launchSource(srcById(b.dataset.o));return;}
    const s=srcById(b.dataset.i);if(installedSources.includes(s.id)){uninstallSource(s.id);toast(s.name+" removed");}else{installSource(s.id);toast(s.name+" added to Game Library");}draw();};
  c.querySelector(".gl-hero").onclick=e=>{const b=e.target.closest("[data-x]");if(!b)return;
    if(b.dataset.x==="all"){const L=list();L.forEach(s=>{if(!installedSources.includes(s.id))installedSources.push(s.id);});localStorage.setItem("lumin-sources",JSON.stringify(installedSources));refreshGames();toast(`Added ${L.length} sources`);draw();}
    else if(b.dataset.x==="none"){installedSources.length=0;localStorage.setItem("lumin-sources","[]");refreshGames();toast("Removed all sources");draw();}
    else spawn("games",{multi:true,tab:"all"});};
  draw();
};
/* Store opened from "＋ Sources" lands on the Game Sources tab */
const _buildStore=buildStore;
buildStore=function(body,ctx){_buildStore(body,ctx);const t=ctx&&ctx.rec&&ctx.rec.opts&&ctx.rec.opts.tab;if(t){const b=body.querySelector(`.gl-tab[data-t="${t}"]`);if(b)b.click();}};
APPS.store.build=buildStore;APPS.games.build=buildGames;
window.GS_COUNT=GAME_SOURCES.length;
})();
