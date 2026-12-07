// Neon Tide: NO-FIREBASE version (folder neon-tide-no-firebase)

/* ---------- config, helpers, state ---------- */
// stop iOS from zooming when buttons are tapped quickly (double-tap zoom) or pinched
{const zs = document.createElement("style");zs.textContent = "*{touch-action:manipulation}";document.head.appendChild(zs);
 for(const ev of ["gesturestart","gesturechange","dblclick"]) document.addEventListener(ev,e=>e.preventDefault())}
const DUR = 40; // intro length in seconds
const CAPS = [[3,8,"Golden hour on the coast."],[10,15,"Everyone is chasing something."],[17,22,"Tonight, so are you."],[23,28,"One night. One city."]];
// Everything the project uses goes here. Add a line for every new asset, library, or track.
const CREDITS = [
  {n:"Three.js r128",b:"mrdoob and contributors",l:"MIT",u:"3D engine, loaded from cdnjs"},
  {n:"City, vehicles and character",b:"Original low-poly models generated in code",l:"Your licence",u:"3D world"},
  {n:"Intro score",b:"Built-in synthesized pad and pulse (Web Audio API), or your own track at assets/intro.mp3",l:"Add licence here if you use a track",u:"Intro"},
  {n:"Intro visuals, interface, input system",b:"Original code for this project",l:"Your licence",u:"Whole game"},
  {n:"Fonts",b:"System fonts only",l:"None loaded",u:"Interface"},
  {n:"Disclaimer",b:"Unofficial fan project, not affiliated with Rockstar Games or Take-Two Interactive.",l:"",u:"No third-party game footage, music, or logos are used"}
];
const $ = s => document.querySelector(s);
const show = (s,on=true) => $(s).classList.toggle("hidden",!on);
const store = {get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
let tt; const toast = m => {const e=$("#toast");e.textContent=m;e.style.opacity=1;clearTimeout(tt);tt=setTimeout(()=>e.style.opacity=0,3500)};
const DEF = {scheme:"auto",sens:1,vol:.7,ui:1,q:"high",voice:"",vp:1};
const voices = () => (window.speechSynthesis?speechSynthesis.getVoices():[]).filter(v=>/^en/i.test(v.lang));
function speakNow(text,name,pitch){
  if(!window.speechSynthesis) return toast("This browser has no speech voices.");
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text), v = voices().find(v=>v.name===name); if(v) u.voice = v; u.pitch = pitch||1; u.volume = S.vol; speechSynthesis.speak(u);
}
let S = {...DEF,...store.get("nt.s")}, state = "gate", ac, master, mus, aud, synthed = false, T0 = 0, titleAt = 29; // title reveal time: 29 s for the built-in score, 32 s when intro.mp3 plays (matches its vocal entry)
const scheme = () => S.scheme!=="auto" ? S.scheme : matchMedia("(pointer:coarse)").matches ? "touch" : "kbm";

/* ---------- Intro scene (original art, drawn live) ---------- */
const cv = $("#bg"), g = cv.getContext("2d"); let W, H;
function size(){const d=Math.min(devicePixelRatio||1,S.q==="high"?2:1);W=cv.width=innerWidth*d;H=cv.height=innerHeight*d}
addEventListener("resize",size);
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const lc = (a,b,k) => `rgb(${a.map((v,i)=>v+(b[i]-v)*k|0)})`;
const HEIGHT = [.8,.7], WIDTH = [1,1.35], COLS = ["#5a2a7a","#22104a"];
const layers = [0,1].map(i=>{
  const r = rng(11+i*7), bs = []; let x = -100;
  while(x<2600){
    const w = (40+r()*70)*WIDTH[i], h = (80+r()*220)*HEIGHT[i], win = [];
    for(let cx=6;cx<w-8;cx+=11) for(let cy=10;cy<h-8;cy+=15) if(r()<.3+i*.08) win.push([cx,cy]);
    bs.push({x,w,h,win}); x += w+r()*14;
  }
  return bs;
});
function palm(x,y,h,dir,t){
  const tx = x+dir*h*.25+Math.sin(t*.8+dir)*h*.03, ty = y-h;
  g.strokeStyle = "#07031a"; g.lineCap = "round"; g.lineWidth = h*.035;
  g.beginPath(); g.moveTo(x,y); g.quadraticCurveTo(x+dir*h*.02,y-h*.6,tx,ty); g.stroke();
  g.lineWidth = h*.02;
  for(let a=0;a<8;a++){
    const an = a/8*Math.PI*2+Math.sin(t*.9+a)*.07, L = h*.4;
    g.beginPath(); g.moveTo(tx,ty);
    g.quadraticCurveTo(tx+Math.cos(an)*L*.6,ty+Math.sin(an)*L*.5-L*.25,tx+Math.cos(an)*L,ty+Math.sin(an)*L*.7+L*.2); g.stroke();
  }
}
function scene(t,fade=0){
  const k = Math.min(t/38,1), hz = H*.6, d = W/1000;
  g.save(); g.translate(W/2,H/2); g.scale(1+.1*k,1+.1*k); g.translate(-W/2,-H/2);
  let s = g.createLinearGradient(0,0,0,hz);
  s.addColorStop(0,lc([34,14,90],[14,6,46],k)); s.addColorStop(.6,lc([255,110,90],[190,50,150],k)); s.addColorStop(1,lc([255,190,90],[255,120,90],k));
  g.fillStyle = s; g.fillRect(0,0,W,H);
  const sx = W*.62, sy = hz-H*(.2-.17*k), r = H*.08;
  const gl = g.createRadialGradient(sx,sy,r*.3,sx,sy,r*5); gl.addColorStop(0,"rgba(255,230,160,.9)"); gl.addColorStop(1,"rgba(255,120,120,0)");
  g.fillStyle = gl; g.fillRect(0,0,W,hz+4);
  g.fillStyle = "#ffe7a8"; g.beginPath(); g.arc(sx,sy,r,0,7); g.fill();
  // water first (with the sun's reflection), then a strip of city ground on top so the buildings stand on land
  const shore = hz+H*.12;
  s = g.createLinearGradient(0,hz,0,H); s.addColorStop(0,lc([255,120,100],[200,60,140],k)); s.addColorStop(1,"#12062a");
  g.fillStyle = s; g.fillRect(0,hz,W,H-hz);
  g.fillStyle = "rgba(255,225,160,.55)";
  for(let i=0;i<46;i++){const w=(40+i*5)*d*(1+.4*Math.sin(t*2+i));g.fillRect(sx-w/2+Math.sin(t+i)*8*d,shore+4+i*2+i*i*H*.00008,w,1.5*d)}
  s = g.createLinearGradient(0,hz,0,shore); s.addColorStop(0,lc([150,60,110],[90,30,100],k)); s.addColorStop(1,"#1d0d3a");
  g.fillStyle = s; g.fillRect(0,hz,W,shore-hz);
  g.save(); g.beginPath(); g.rect(0,hz,W,shore-hz); g.clip();
  const gh = H-hz; g.lineWidth = 1.5*d; g.strokeStyle = "rgba(255,170,130,.14)"; g.beginPath();
  for(let i=-10;i<=10;i++){g.moveTo(W/2,hz);g.lineTo(W/2+i*W*.3-t*18*d,H)}
  for(let j=1;j<9;j++){const y=hz+gh*Math.pow(j/9,2);g.moveTo(0,y);g.lineTo(W,y)}
  g.stroke(); g.restore();
  g.fillStyle = "rgba(255,170,130,.5)"; g.fillRect(0,shore,W,2.5*d);
  { // distant lighthouse sweeping the horizon
    const lx = W*.86, ly = hz-H*.07; g.fillStyle = "#f2f2ff"; g.fillRect(lx-3*d,ly,6*d,H*.07);
    const sw = Math.sin(t*.9)*H*.12; g.fillStyle = "rgba(255,233,160,.2)"; g.beginPath(); g.moveTo(lx,ly); g.lineTo(lx-W,ly+sw-18*d); g.lineTo(lx-W,ly+sw+18*d); g.fill();
  }
  const lit = Math.min(1,Math.max(0,(k-.2)*2));
  layers.forEach((bs,i)=>{
    const off = t*[6,14][i]*d, base = hz+i*H*.09;
    bs.forEach(b=>{
      const x = b.x*d-off; if(x>W||x+b.w*d<0) return;
      g.fillStyle = COLS[i]; g.fillRect(x,base-b.h*d,b.w*d,b.h*d);
      if(lit>0){g.globalAlpha=lit*.8;g.fillStyle="#ffc878";b.win.forEach(([cx,cy])=>g.fillRect(x+cx*d,base-b.h*d+cy*d,3*d,5*d));g.globalAlpha=1}
    });
  });
  g.strokeStyle = "#07031a"; g.lineWidth = 2.2*d; g.lineCap = "round"; // gulls
  for(let i=0;i<5;i++){const gx=((t*55+i*230)*d)%(W+160*d)-80*d, gy=H*(.2+.045*i)+Math.sin(t*1.7+i)*8*d, w=Math.sin(t*7+i*2)*7*d;g.beginPath();g.moveTo(gx-14*d,gy+w);g.quadraticCurveTo(gx-6*d,gy-6*d,gx,gy);g.quadraticCurveTo(gx+6*d,gy-6*d,gx+14*d,gy+w);g.stroke()}
  palm(W*.08,H,H*.5,1,t); palm(W*.93,H,H*.42,-1,t);
  g.restore();
  const v = g.createRadialGradient(W/2,H/2,H*.3,W/2,H/2,H*.95); v.addColorStop(0,"rgba(0,0,0,0)"); v.addColorStop(1,"rgba(0,0,0,.55)");
  g.fillStyle = v; g.fillRect(0,0,W,H);
  if(fade>0){g.fillStyle=`rgba(0,0,0,${fade})`;g.fillRect(0,0,W,H)}
}
function caption(t){
  const c = CAPS.find(c=>t>c[0]&&t<c[1]), e = $("#cap");
  if(c){e.textContent=c[2];e.style.opacity=Math.min(1,t-c[0],c[1]-t)} else e.style.opacity=0;
}

/* ---------- Intro audio ---------- */
function synth(){
  if(synthed||!ac) return; synthed = true;
  const n = ac.currentTime, L = DUR, f = ac.createBiquadFilter();
  f.type = "lowpass"; f.frequency.setValueAtTime(250,n); f.frequency.exponentialRampToValueAtTime(3500,n+L*.8); f.connect(mus);
  mus.gain.setValueAtTime(0,n); mus.gain.linearRampToValueAtTime(1,n+4); mus.gain.setValueAtTime(1,n+L-4); mus.gain.linearRampToValueAtTime(0,n+L+1);
  const A = [110,164.81,220,261.63], B = [87.31,130.81,174.61,220];
  // pad: the original detuned sawtooth chords
  A.forEach((hz,i)=>[-7,7].forEach(dt=>{
    const o = ac.createOscillator(), gg = ac.createGain();
    o.type = "sawtooth"; o.detune.value = dt; o.frequency.setValueAtTime(hz,n); o.frequency.setValueAtTime(B[i],n+L*.45);
    gg.gain.value = .06; o.connect(gg); gg.connect(f); o.start(n); o.stop(n+L+1);
  }));
  // heartbeat pulse: the original kick-like thumps
  for(let b=14;b<L-3;b+=.75){
    const o = ac.createOscillator(), gg = ac.createGain();
    o.frequency.setValueAtTime(130,n+b); o.frequency.exponentialRampToValueAtTime(42,n+b+.18);
    gg.gain.setValueAtTime(.0001,n+b); gg.gain.exponentialRampToValueAtTime(.9,n+b+.01); gg.gain.exponentialRampToValueAtTime(.0001,n+b+.28);
    o.connect(gg); gg.connect(mus); o.start(n+b); o.stop(n+b+.3);
  }
  // helper: one short tone with a fast attack and a gentle decay
  const tone = (type,hz,at,dur,peak,dest=mus) => {
    const o = ac.createOscillator(), gg = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(hz,at);
    gg.gain.setValueAtTime(.0001,at); gg.gain.exponentialRampToValueAtTime(peak,at+.02); gg.gain.exponentialRampToValueAtTime(.0001,at+dur);
    o.connect(gg); gg.connect(dest); o.start(at); o.stop(at+dur+.05);
  };
  // sub bass: slow root notes an octave below the chords, entering at 10s
  for(let t=10;t<L-4;t+=1.5){
    const root = t < L*.45 ? A[0] : B[0];
    tone("sine", root/2, n+t, 1.4, .35);
  }
  // arpeggio: plucked chord tones, entering at 8s and climbing in the second half
  const arp = [...A.map(h=>h*2)], arpB = [...B.map(h=>h*2)];
  for(let t=8, i=0; t<L-3; t+=.375, i++){
    const chord = t < L*.45 ? arp : arpB, hz = chord[i%4] * (t > L*.6 ? 2 : 1);
    tone("triangle", hz, n+t, .3, .09);
  }
  // shimmer: quiet high sine swells that sit above the pad, from 20s
  [880,1318.5,1760].forEach((hz,i)=>{
    const o = ac.createOscillator(), gg = ac.createGain();
    o.type = "sine"; o.frequency.value = hz; o.detune.value = i*3;
    gg.gain.setValueAtTime(0,n+20); gg.gain.linearRampToValueAtTime(.025,n+30); gg.gain.linearRampToValueAtTime(.0001,n+L-2);
    o.connect(gg); gg.connect(mus); o.start(n+20); o.stop(n+L);
  });
  // soft hi-hat: filtered noise on the offbeats, from 24s, to add a little drive
  const nb = ac.createBuffer(1, ac.sampleRate*.05|0, ac.sampleRate), nd = nb.getChannelData(0);
  for(let i=0;i<nd.length;i++) nd[i] = Math.random()*2-1;
  for(let t=24.375; t<L-4; t+=.75){
    const src = ac.createBufferSource(), hp = ac.createBiquadFilter(), gg = ac.createGain();
    src.buffer = nb; hp.type = "highpass"; hp.frequency.value = 7000;
    gg.gain.setValueAtTime(.0001,n+t); gg.gain.exponentialRampToValueAtTime(.12,n+t+.005); gg.gain.exponentialRampToValueAtTime(.0001,n+t+.05);
    src.connect(hp); hp.connect(gg); gg.connect(mus); src.start(n+t); src.stop(n+t+.06);
  }
  // lead melody (from 22s) and a rising sweep into the title card
  [[22,392],[23,440],[24,523.25],[25.5,440],[27,392],[28,329.63],[29,392]].forEach(([t,hz])=>tone("sawtooth",hz,n+t,1.1,.04,f));
  const sw = ac.createOscillator(), sg = ac.createGain(); sw.type = "sawtooth"; sw.frequency.setValueAtTime(110,n+26); sw.frequency.exponentialRampToValueAtTime(1800,n+29);
  sg.gain.setValueAtTime(.0001,n+26); sg.gain.exponentialRampToValueAtTime(.05,n+28.8); sg.gain.exponentialRampToValueAtTime(.0001,n+29.3); sw.connect(sg); sg.connect(mus); sw.start(n+26); sw.stop(n+29.4);
}
function fadeMusic(s){
  if(!mus) return; const n = ac.currentTime;
  mus.gain.cancelScheduledValues(n); mus.gain.setValueAtTime(mus.gain.value,n); mus.gain.linearRampToValueAtTime(0,n+s);
  setTimeout(()=>aud&&aud.pause(),s*1000);
}
// look for your licensed track under a few likely names (the page loads before you tap, so this is ready in time)
const TRACKS = ["assets/intro.mp3","assets/intro-trimmed.mp3","intro.mp3","intro-trimmed.mp3"]; let trackUrl = TRACKS[0];
(async()=>{let found = null;for(const u of TRACKS){try{const r=await fetch(u,{method:"HEAD",cache:"no-store"});if(r.ok){found = u;break}}catch{}}trackUrl = found})();
$("#begin").onclick = () => {
  try{speechSynthesis.speak(new SpeechSynthesisUtterance(""))}catch{} // unlocks speech on iPad
  try{
    ac = new (window.AudioContext||window.webkitAudioContext)(); ac.resume(); // must happen inside the tap (iOS)
    master = ac.createGain(); master.gain.value = S.vol; master.connect(ac.destination);
    mus = ac.createGain(); mus.connect(master);
    if(trackUrl){
      aud = new Audio(trackUrl); aud.preload = "auto"; ac.createMediaElementSource(aud).connect(mus);
      aud.play().then(()=>{titleAt = 32}).catch(e=>{toast("Couldn't play "+trackUrl+" ("+(e&&e.name||"error")+"), so the built-in score is playing.");synth()});
    } else {toast("Couldn't find intro.mp3 in the assets folder, so the built-in score is playing.");synth()}
  }catch(e){console.warn(e)}
  state = "intro"; T0 = performance.now(); show("#gate",false); show("#skip");
};
function endIntro(skipped){
  if(state!=="intro") return;
  if(skipped&&titleAt!==32) fadeMusic(.7); // with your track, skipping the intro lets the music carry on into the menu
  state = "menu"; $("#menu").classList.remove("solo"); show("#menu"); show("#skip",false); $("#cap").style.opacity=0; show("#burger"); refreshMenu();
}
addEventListener("pointerdown",()=>endIntro(true),true);
addEventListener("keydown",()=>endIntro(true),true);

/* ---------- Input: every scheme feeds the same actions ---------- */
const In = {lx:0,ly:0}, keys = new Set(), joy = {x:0,y:0};
addEventListener("keydown",e=>{keys.add(e.code);if(e.code==="Escape"&&state==="game")toggleDrawer()});
addEventListener("keyup",e=>keys.delete(e.code));
addEventListener("blur",()=>keys.clear());
addEventListener("mousemove",e=>{if(document.pointerLockElement){In.lx+=e.movementX*.6;In.ly+=e.movementY*.6}});
addEventListener("click",e=>{if(state==="game"&&scheme()==="kbm"&&e.target.tagName==="CANVAS")document.body.requestPointerLock?.()});
(()=>{
  const z = $("#joyz"), knob = $("#knob"), base = $("#joy"), R = 55; let id = null, ox, oy;
  const upd = e=>{let dx=e.clientX-ox,dy=e.clientY-oy;const l=Math.hypot(dx,dy)||1,c=Math.min(l,R);dx=dx/l*c;dy=dy/l*c;knob.style.transform=`translate(${dx}px,${dy}px)`;joy.x=dx/R;joy.y=-dy/R};
  z.onpointerdown = e=>{id=e.pointerId;z.setPointerCapture(id);ox=e.clientX;oy=e.clientY;base.style.left=ox-R+"px";base.style.top=oy-R+"px";base.style.opacity=1;upd(e)};
  z.onpointermove = e=>{if(e.pointerId===id)upd(e)};
  z.onpointerup = z.onpointercancel = e=>{if(e.pointerId===id){id=null;joy.x=joy.y=0;knob.style.transform="";base.style.opacity=.35}};
})();
function relative(el,k){ // drag = relative motion, like a laptop trackpad
  let id = null, lx, ly;
  el.onpointerdown = e=>{id=e.pointerId;lx=e.clientX;ly=e.clientY;el.setPointerCapture(id)};
  el.onpointermove = e=>{if(e.pointerId!==id)return;In.lx+=(e.clientX-lx)*k;In.ly+=(e.clientY-ly)*k;lx=e.clientX;ly=e.clientY};
  el.onpointerup = el.onpointercancel = e=>{if(e.pointerId===id)id=null};
}
relative($("#lookz"),.9); relative($("#pad"),1.6);

/* ---------- Sandbox (placeholder for the Phase 2 world: proves input works) ---------- */
let px = 0, py = 0, yaw = 0;
const dots = (r=>Array.from({length:80},()=>[(r()-.5)*2000,(r()-.5)*2000,20+r()*40]))(rng(5));
function sandbox(dt){
  const d = W/1000, R = Math.max(W,H)/d*.8, K = (a,b)=>keys.has(a)||keys.has(b);
  yaw += In.lx*.004*S.sens; In.lx = In.ly = 0;
  let mx = (K("KeyD","ArrowRight")?1:0)-(K("KeyA","ArrowLeft")?1:0)+joy.x, my = (K("KeyW","ArrowUp")?1:0)-(K("KeyS","ArrowDown")?1:0)+joy.y;
  const l = Math.hypot(mx,my); if(l>1){mx/=l;my/=l}
  const sp = 260*dt; px += (Math.cos(yaw)*mx+Math.sin(yaw)*my)*sp; py += (Math.sin(yaw)*mx-Math.cos(yaw)*my)*sp;
  g.fillStyle = "#0b0618"; g.fillRect(0,0,W,H);
  g.save(); g.translate(W/2,H/2); g.scale(d,d); g.rotate(-yaw); g.translate(-px,-py);
  g.strokeStyle = "rgba(255,255,255,.08)"; g.lineWidth = 1; g.beginPath();
  for(let x=Math.floor((px-R)/80)*80;x<px+R;x+=80){g.moveTo(x,py-R);g.lineTo(x,py+R)}
  for(let y=Math.floor((py-R)/80)*80;y<py+R;y+=80){g.moveTo(px-R,y);g.lineTo(px+R,y)}
  g.stroke(); g.fillStyle = "#ff4f9a"; dots.forEach(([x,y,s])=>g.fillRect(x,y,s,s)); g.restore();
  g.fillStyle = "#ffd36e"; g.beginPath(); g.moveTo(W/2,H/2-18*d); g.lineTo(W/2+12*d,H/2+14*d); g.lineTo(W/2-12*d,H/2+14*d); g.fill();
  $("#info").textContent = `Controls: ${scheme()}   move ${mx.toFixed(2)}, ${my.toFixed(2)}   heading ${((yaw*57.3%360)+360)%360|0}`;
}

/* ---------- Menus, drawer, panels ---------- */
const refreshMenu = () => $("#cont").disabled = !store.get("nt.save");
let game = null, gameFailed = false;
async function startGame(cont){
  const sv = cont && store.get("nt.save");
  px = sv?.px||0; py = sv?.py||0; yaw = sv?.yaw||0;
  show("#menu",false); show("#burger"); if(aud) fadeMusic(1.5); // menu music fades out when the game starts
  if(!game && !gameFailed){
    state = "load"; toast("Loading the city...");
    try{game = await (await import("./game.js")).createGame({keys,joy,In,S:()=>S,scheme,info:$("#info"),audio:()=>({ac,master})})}
    catch(e){gameFailed = true; console.warn(e); toast("3D problem: "+(e&&e.message||e)+". Showing the test grid instead.")}
  }
  if(game){game.setSave(sv||null); game.show(true)}
  state = "game"; show("#hud");
}
function toMenu(){
  if(state==="game"){store.set("nt.save",{v:2,t:Date.now(),...(game?game.getSave():{px,py,yaw})});document.exitPointerLock?.()}
  state = "menu"; game&&game.show(false); show("#menu"); show("#hud",false); show("#drawer",false); refreshMenu();
}
const toggleDrawer = () => $("#drawer").classList.toggle("hidden");
$("#newg").onclick = () => startGame(false);
$("#cont").onclick = () => startGame(true);
$("#burger").onclick = toggleDrawer;
$("#dclose").onclick = () => show("#drawer",false);
$("#dmenu").onclick = toMenu;
$("#pclose").onclick = () => show("#panel",false);
document.addEventListener("click",e=>{
  const p = e.target.closest("[data-p]"); if(p) return showPanel(p.dataset.p);
});
const opt = (cur,a) => a.map(([v,t])=>`<option value="${v}"${cur==v?" selected":""}>${t}</option>`).join("");
const slider = (k,min,max,step) => `<input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${S[k]}">`;
function showPanel(kind){
  $("#ptitle").textContent = kind==="credits" ? "Credits" : "Settings";
  $("#pbody").innerHTML = kind==="credits"
    ? CREDITS.map(c=>`<div class="cr"><b>${c.n}</b><span>${c.b}</span><small>${[c.l,c.u].filter(Boolean).join(". ")}</small></div>`).join("")
    : `<label>Controls<select data-k="scheme">${opt(S.scheme,[["auto","Auto-detect"],["touch","Touch: joystick and look zone"],["kbm","Keyboard and mouse"],["hybrid","Keyboard plus touch look"],["trackpad","Virtual trackpad"]])}</select></label>
       <label>Look sensitivity${slider("sens",.4,2.5,.1)}</label>
       <label>Volume${slider("vol",0,1,.05)}</label>
       <label>Interface size${slider("ui",.8,1.4,.1)}</label>
       <label>Graphics<select data-k="q">${opt(S.q,[["high","High (sharper)"],["low","Low (faster)"]])}</select></label>
       <label>Your voice (used in conversations)<select data-k="voice">${opt(S.voice,[["","Default voice"],...voices().map(v=>[v.name,v.name])])}</select></label>
       <label>Voice pitch${slider("vp",.6,1.6,.1)}</label><button class="btn" id="vtest" style="min-width:0;width:100%">Test my voice</button>
       <p class="note">The keyboard works in every mode, so an iPad with a keyboard just works. Settings and saves are stored on this device only.</p>`;
  show("#drawer",false); show("#panel");
}
$("#pbody").addEventListener("click",e=>{if(e.target.id==="vtest")speakNow("Hi, this is how I sound.",S.voice,S.vp)});
$("#pbody").oninput = e => {
  const k = e.target.dataset.k; if(!k) return;
  S[k] = e.target.type==="range" ? +e.target.value : e.target.value;
  store.set("nt.s",S); applyS();
};
function applyS(){
  document.documentElement.style.setProperty("--ui",S.ui);
  $("#hud").dataset.s = scheme();
  if(master) master.gain.value = S.vol;
  size();
}

/* ---------- Main loop ---------- */
let last = performance.now();
function frame(now){
  const dt = Math.min((now-last)/1000,.05); last = now;
  if(state==="gate") scene(0,.6);
  else if(state==="intro"){
    const t = (now-T0)/1000; scene(t,Math.max(0,1-t/3)); caption(t);
    if(t>titleAt) show("#menu");
    if(t>=DUR) endIntro(false);
  }
  else if(state==="menu"||state==="load") scene(30+Math.sin(now/7000)*3);
  else if(game) game.frame(dt);
  else sandbox(dt);
  requestAnimationFrame(frame);
}
applyS(); refreshMenu(); requestAnimationFrame(frame);
