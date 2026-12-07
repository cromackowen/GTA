// Neon Tide, phase 2: a low-poly dusk city you can walk and drive around.
// Three.js r128 (MIT) is loaded from cdnjs the first time you press New game.
const THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
const loadThree = () => window.THREE ? Promise.resolve() : new Promise((ok,no)=>{
  const s = document.createElement("script"); s.src = THREE_URL; s.onload = ok;
  s.onerror = () => no(new Error("three.js failed to load")); document.head.appendChild(s);
});
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const lerpA = (a,b,k) => a + ((((b-a+Math.PI)%(2*Math.PI))+2*Math.PI)%(2*Math.PI)-Math.PI)*k;

const NAMES = ["Maya","Jo","Dre","Lena","Omar","Priya","Kai","Rosa","Theo","Nia","Sam","Ivy","Leo","Zara","Finn","Mina"];
const BARK = ["Nice night for a walk.","Smells like fries from the diner.","Did you see the lighthouse beam?","Mind the traffic out here.","The tide is coming in."];
const MAD = ["Hey! Watch where you're going!","Are you kidding me?!","You'll pay for that dent!","Unbelievable!"];
const STOLEN = ["HEY! That's my car! Get back here!","Thief! Somebody stop them!","Give it back!"];
const CALM = ["Forget it...","Whatever. Just be careful.","Ugh, what a night."];
// Dialogue trees: node = {say, o:[[player line, next node or null]]}
const TALK = {
  local:{a:{say:"Evening! First time in the city?",o:[["Yeah, any tips?","b"],["Just passing through.","c"]]},
    b:{say:"Fries at the diner, high scores at the arcade, and never scratch a stranger's car.",o:[["Ha, I'll be careful.",null],["Where's the lighthouse?","d"]]},
    c:{say:"Then enjoy the sunset while it lasts.",o:[["Will do.",null]]},
    d:{say:"Head to the south shore. You can't miss the beam.",o:[["Thanks!",null]]}},
  diner:{a:{say:"Welcome to the Tidewater Diner. Coffee, fries, or both?",o:[["Both, please.","b"],["Just looking around.",null]]},
    b:{say:"Coming right up. The arcade crowd always gets hungry about now.",o:[["Thanks!",null],["Anything good on the menu?","c"]]},
    c:{say:"Chili fries. Trust me.",o:[["Sold.",null]]}},
  arcade:{a:{say:"Tokens are free tonight. The top score on the cabinet by the door is 99,950.",o:[["I'll beat it.","b"],["Maybe later.",null]]},
    b:{say:"Big talk. Come back when you have a plan.",o:[["Challenge accepted.",null]]}},
  bank:{a:{say:"The bank is closed, friend. Come back in the morning.",o:[["Just admiring the tower.","b"],["Any jobs open?","c"]]},
    b:{say:"Tallest in the city. The beacon on top is visible from the sea.",o:[["Impressive.",null]]},
    c:{say:"Ask inside tomorrow. And wear a tie.",o:[["Noted.",null]]}},
  gas:{a:{say:"Fuel's on the house tonight. Need directions?",o:[["Where's the lighthouse?","b"],["No thanks.",null]]},
    b:{say:"South shore, past the plaza. The beam sweeps the whole coast.",o:[["Thanks!",null]]}},
  keeper:{a:{say:"I've kept this light burning for thirty years. Want to hear a story?",o:[["Sure.","b"],["Maybe another time.",null]]},
    b:{say:"One night a storm turned the whole sea purple. The beam brought every boat home.",o:[["Wow.",null],["Any storms coming?","c"]]},
    c:{say:"Only the kind you can drive away from.",o:[["Ha!",null]]}},
  clerk:{a:{say:"Welcome in! Looking for anything in particular?",o:[["Show me what you've got.",null,"shop"],["Just browsing.",null]]}},
  barkeep:{a:{say:"What'll it be? The jukebox is free tonight.",o:[["Pour me something.",null,"bar"],["Just the music, thanks.",null]]}},
  dealer:{a:{say:"Feeling lucky? Slots, or dice at my table.",o:[["Let's play.",null,"dealer"],["Maybe later.",null]]}},
  patron:{a:{say:"Haven't seen you around. Who are you?",o:[["Buy you a drink?","b"],["Mind your own business.","c"]]},
    b:{say:"Now we're talking. Cheers!",o:[["Cheers.",null]]},
    c:{say:"Excuse me?!",o:[["You heard me.",null,"fight"],["Sorry, rough night.",null]]}}
};

const SKINS = [0xf1c9a5,0xe3a888,0xc68863,0x9c6641,0x70462d,0x4a2c1c], HAIRC = [0x14101a,0x3a2312,0x6b4423,0xb08a4a,0xd8d0c0,0xa03020];
const TOPS = [0x3ac8ff,0xffb03a,0x9a6bff,0x6ad48a,0xf2f2ff,0xff6a5a,0x2b2b3a,0xd04a7a,0x4a8a5a], PANTS = [0x241046,0x2b3a5a,0x4a3a2a,0x1d1d26,0x5a5a6a,0x3a2a5a];
const rnd = a => a[Math.random()*a.length|0];
const mkStyle = () => ({skin:rnd(SKINS),shirt:rnd(TOPS),pants:rnd(PANTS),hair:rnd(HAIRC),hs:Math.random()*5|0,sl:Math.random()<.4?1:0,sh:Math.random()<.2?1:0,sk:Math.random()<.2?1:0,w:.88+Math.random()*.34,ht:.92+Math.random()*.18,bl:Math.random()<.3?.1+Math.random()*.12:0});

export async function createGame(api){
  await loadThree();
  const T = window.THREE, {keys,joy,In,S,scheme,info} = api;

  /* renderer, camera, sky (same palette as the intro) */
  const cvs = document.createElement("canvas");
  cvs.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:1;touch-action:none;visibility:hidden";
  document.body.appendChild(cvs);
  const R = new T.WebGLRenderer({canvas:cvs,antialias:false}), scene = new T.Scene(), cam = new T.PerspectiveCamera(62,1,.5,1400);
  const fit = () => {R.setPixelRatio(Math.min(devicePixelRatio||1,S().q==="high"?1.75:1));R.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};
  addEventListener("resize",fit); fit();
  const sk = document.createElement("canvas"); sk.width = 2; sk.height = 256;
  const sg = sk.getContext("2d"), gr = sg.createLinearGradient(0,0,0,256);
  [[0,"#1b0b46"],[.55,"#c2328f"],[.85,"#ff7a5a"],[1,"#ffc060"]].forEach(([p,c])=>gr.addColorStop(p,c));
  sg.fillStyle = gr; sg.fillRect(0,0,2,256);
  const skTex = new T.CanvasTexture(sk); scene.background = skTex; scene.fog = new T.FogExp2(0xd05a7a,.0032);
  const hemi = new T.HemisphereLight(0xffa070,0x2a1050,.9); scene.add(hemi);
  const sun = new T.DirectionalLight(0xffb080,.85); scene.add(sun,sun.target);
  if(S().q==="high"){ // real sun shadows follow the player (High graphics only)
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(2048,2048);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -85; sc.right = sc.top = 85; sc.near = 1; sc.far = 260; sc.updateProjectionMatrix();
    sun.shadow.bias = -.0005; sun.shadow.normalBias = .4;
  }

  /* world: sea, ground, blocks, towers */
  const sea = new T.Mesh(new T.PlaneGeometry(6000,6000),new T.MeshLambertMaterial({color:0x3a1670}));
  sea.rotation.x = -Math.PI/2; sea.position.y = -1; scene.add(sea);
  const PITCH = 70, N = 7, HALF = PITCH*N/2, B = HALF+10, r = rng(42), solid = [], m4 = new T.Matrix4();
  const ground = new T.Mesh(new T.PlaneGeometry(HALF*2+40,HALF*2+40),new T.MeshLambertMaterial({color:0x1a1124}));
  ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; scene.add(ground);
  const wc = document.createElement("canvas"); wc.width = wc.height = 128;
  const wg = wc.getContext("2d"); wg.fillStyle = "#000"; wg.fillRect(0,0,128,128);
  for(let y=0;y<8;y++) for(let x=0;x<8;x++) if(!(x===0&&y===7)&&r()<.35){wg.fillStyle=r()<.8?"#ffc878":"#ff7ab0";wg.fillRect(x*16+4,y*16+4,8,9)}
  const wt = new T.CanvasTexture(wc); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.magFilter = T.NearestFilter;
  function tower(x,z,w,d,h,col,lite){
    const g = new T.BoxGeometry(w,h,d), uv = g.attributes.uv, D = [[d,h],[d,h],[0,0],[0,0],[w,h],[w,h]];
    for(let f=0;f<6;f++) for(let v=0;v<4;v++){const i=f*4+v;uv.setXY(i,uv.getX(i)*D[f][0]/24,uv.getY(i)*D[f][1]/24)}
    const m = new T.Mesh(g,new T.MeshLambertMaterial({color:col,emissive:0xffffff,emissiveMap:wt}));
    m.position.set(x,h/2+.15,z); m.castShadow = m.receiveShadow = true; scene.add(m); solid.push([x-w/2,x+w/2,z-d/2,z+d/2,h]);
    const roof = (bw,bh,bd,c,px,py,pz) => {const q=new T.Mesh(new T.BoxGeometry(bw,bh,bd),new T.MeshLambertMaterial({color:c}));q.position.set(px,py,pz);q.castShadow = true;scene.add(q)};
    if(!lite) for(let i=0;i<2;i++) roof(2+r()*3,1.5,2+r()*3,0x2a2040,x+(r()-.5)*w*.6,h+.9,z+(r()-.5)*d*.6); // rooftop units
    if(h>45) roof(.3,10,.3,0x888899,x,h+5.1,z); // antenna
  }
  const LM = {"2,2":1,"4,2":1,"2,4":1,"4,4":1,"1,3":1,"5,3":1,"3,5":1}; // landmark blocks (built below)
  const slab = new T.InstancedMesh(new T.BoxGeometry(56,.15,56),new T.MeshLambertMaterial({color:0x3b2a5c}),N*N), PAL = [0x4a2a7a,0x2e1a5a,0x5a2a6a,0x3a2058,0x6a3a7a];
  for(let i=0;i<N;i++) for(let j=0;j<N;j++){
    const cx = -HALF+PITCH*(i+.5), cz = -HALF+PITCH*(j+.5), up = 1-Math.hypot(cx,cz)/(HALF*1.4);
    slab.setMatrixAt(i*N+j,m4.makeTranslation(cx,.075,cz));
    if((i===3&&j===3)||LM[i+","+j]) continue; // plaza and landmark blocks
    if(r()<.25) tower(cx,cz,34,34,50+r()*(30+70*up),PAL[r()*5|0]);
    else [[-14,-14],[14,-14],[-14,14],[14,14]].forEach(([ox,oz])=>{if(r()>.15)tower(cx+ox,cz+oz,14+r()*10,14+r()*10,14+r()*(26+90*up),PAL[r()*5|0])});
  }
  slab.receiveShadow = true; scene.add(slab);
  for(let i=0;i<8;i++){ // plaza trees
    const t = new T.Group(), tr = new T.Mesh(new T.CylinderGeometry(.25,.3,3,6),new T.MeshLambertMaterial({color:0x2a1a20})), cr = new T.Mesh(new T.IcosahedronGeometry(1.8,0),new T.MeshLambertMaterial({color:0x1f6a6a}));
    tr.position.y = 1.5; cr.position.y = 4; t.add(tr,cr); t.position.set((r()-.5)*44,.15,(r()-.5)*44); scene.add(t);
  }
  const dashes = [], q1 = new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2);
  for(let k=0;k<=N;k++) for(let t=-HALF;t<HALF;t+=9){
    const o = (t+HALF)%PITCH; if(o<9||o>PITCH-9) continue;
    const c = -HALF+PITCH*k; dashes.push([c,t,0],[t,c,1]);
  }
  const dm = new T.InstancedMesh(new T.BoxGeometry(.4,.02,3.5),new T.MeshBasicMaterial({color:0xffc878}),dashes.length), q0 = new T.Quaternion(), one = new T.Vector3(1,1,1);
  dashes.forEach(([x,z,rot],i)=>dm.setMatrixAt(i,m4.compose(new T.Vector3(x,.03,z),rot?q1:q0,one))); scene.add(dm);
  const lp = []; for(let k=0;k<=N;k++) for(let t=-HALF+12;t<HALF;t+=24){const o=(t+HALF)%PITCH;if(o<10||o>PITCH-10)continue;const c=-HALF+PITCH*k;lp.push([c+7.4,t],[t,c+7.4])}
  const pole = new T.InstancedMesh(new T.CylinderGeometry(.1,.12,6,6),new T.MeshLambertMaterial({color:0x2a2438}),lp.length), lhead = new T.InstancedMesh(new T.SphereGeometry(.35,8,6),new T.MeshBasicMaterial({color:0xffd9a0}),lp.length);
  lp.forEach(([x,z],i)=>{pole.setMatrixAt(i,m4.makeTranslation(x,3.15,z));lhead.setMatrixAt(i,m4.makeTranslation(x,6.3,z))}); scene.add(pole,lhead);

  /* character and cars */
  const bx = (w,h,d,c) => new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color:c}));
  const blob = (sx,sz) => {const m=new T.Mesh(new T.CircleGeometry(1,16),new T.MeshBasicMaterial({color:0,transparent:true,opacity:.4}));m.rotation.x=-Math.PI/2;m.scale.set(sx,sz,1);m.position.y=.04;return m};
  const EX = {neutral:[0,.11,1,0,.12,0],happy:[-.12,.125,.8,Math.PI,1,0],angry:[.55,.095,.6,0,.7,.6],shout:[.6,.09,.5,0,.2,1.3],scared:[-.3,.135,1.3,0,.3,.9],hurt:[-.35,.115,.4,0,.9,0]}; // brow tilt, brow y, eye openness, mouth curve, mouth size, open mouth
  const MC = {}, M = c => MC[c]||(MC[c] = new T.MeshLambertMaterial({color:c}));
  const shade = g => {g.traverse(o=>{if(o.isMesh){o.castShadow = true;o.receiveShadow = true}});return g};
  function human(o){
    const g = new T.Group(), body = new T.Group(), hd = new T.Group(), fg = new T.Group(), ax = .46+o.bl/2, tw = .7+o.bl, td = .4+o.bl;
    const part = (geo,c,x,y,z,p) => {const m=new T.Mesh(geo,M(c));m.position.set(x,y,z);(p||hd).add(m);return m};
    g.rotation.order = "YXZ"; hd.position.y = 1.92; hd.add(fg);
    part(new T.SphereGeometry(.24,12,10),o.skin,0,0,0); part(new T.BoxGeometry(.04,.06,.05),o.skin,0,-.02,-.235,fg);
    if(o.hs!==2){const c=part(new T.SphereGeometry(.26,12,8,0,Math.PI*2,0,Math.PI*.42),o.hair,0,.01,0);c.rotation.x = .5}
    if(o.hs===1) part(new T.BoxGeometry(.5,.55,.12),o.hair,0,-.1,.19);
    if(o.hs===3) part(new T.BoxGeometry(.08,.2,.4),o.hair,0,.3,0);
    if(o.hs===4) part(new T.SphereGeometry(.11,8,6),o.hair,0,.3,.12);
    const eyes = [-1,1].map(s=>{const e=new T.Group();e.position.set(s*.085,.04,-.205);e.add(new T.Mesh(new T.SphereGeometry(.05,8,6),M(0xf2f2f2)));const p=new T.Mesh(new T.SphereGeometry(.026,8,6),M(0x14101a));p.position.z = -.035;e.add(p);fg.add(e);return e});
    const brows = [-1,1].map(s=>part(new T.BoxGeometry(.09,.02,.02),o.hair,s*.085,.11,-.225,fg));
    const arc = new T.Mesh(new T.TorusGeometry(.05,.008,4,8,Math.PI),new T.MeshBasicMaterial({color:0x5a1e1e})); arc.position.set(0,-.1,-.228); fg.add(arc);
    const open = new T.Mesh(new T.SphereGeometry(.035,8,6),new T.MeshBasicMaterial({color:0x2a0808})); open.position.set(0,-.105,-.226); fg.add(open);
    part(new T.BoxGeometry(tw,.8,td),o.shirt,0,1.3,0,body); part(new T.BoxGeometry(tw*.9,.12,td*.9),o.pants,0,.88,0,body);
    const arm = x => {const p=new T.Group();p.position.set(x,1.62,0);body.add(p);part(new T.BoxGeometry(.2,.38,.2),o.shirt,0,-.19,0,p);part(new T.BoxGeometry(.18,.37,.18),o.sl?o.shirt:o.skin,0,-.56,0,p);part(new T.BoxGeometry(.17,.17,.17),o.skin,0,-.84,0,p);return p};
    const leg = x => {const p=new T.Group();p.position.set(x,.9,0);g.add(p);part(new T.BoxGeometry(.28,.45,.3),o.sk?o.skin:o.pants,0,-.225,0,p);part(new T.BoxGeometry(.26,.42,.28),o.sh||o.sk?o.skin:o.pants,0,-.66,0,p);part(new T.BoxGeometry(.3,.12,.42),0x14101a,0,-.84,-.05,p);return p};
    if(o.sk){const k=new T.Mesh(new T.CylinderGeometry(.3+o.bl/2,.46+o.bl/2,.42,10),M(o.shirt));k.position.y = .8;g.add(k)}
    const armL = arm(-ax), armR = arm(ax), legL = leg(-.18), legR = leg(.18);
    body.add(hd); g.add(body,blob(.6,.6)); g.scale.set(o.w,o.ht,o.w); shade(g); fg.traverse(q=>{q.castShadow = false});
    return {g,body,head:hd,fg,armL,armR,legL,legR,eyes,brows,arc,open,fx:EX.neutral.slice(),t:Math.random()*6,bt:2,bl:0,lie:0,ex:null,exT:0};
  }
  function anim(p,dt,mode,spd){ // idle, walk, run, flee, wave, talk, angry, punch, hit, fall (+ face expressions)
    p.t += dt*({run:13,flee:14,walk:8,angry:12,talk:5,wave:7,punch:15,hit:6,fall:3}[mode]||2.5)*(mode==="walk"?clamp(.5+spd/4,.6,1.3):1);
    const s = Math.sin(p.t), A = mode==="run"||mode==="flee"?1.1:.6; let aL = 0, aR = 0, zR = 0, lg = 0, hy = 0, hx = 0, by = 0, lean = 0, twist = 0;
    if(mode==="walk"||mode==="run"){lg = s*A; aL = -s*A*.9; aR = s*A*.9; by = Math.abs(s)*.05}
    else if(mode==="flee"){lg = s*A; aL = 2.3+s*.4; aR = 2.3-s*.4; by = Math.abs(s)*.05; hx = -.2}
    else if(mode==="wave"){aR = 2.7; zR = -.3+Math.sin(p.t*1.2)*.45}
    else if(mode==="talk"){aR = .9+Math.sin(p.t)*.4; aL = .3+Math.sin(p.t*.7+1)*.25; hx = Math.sin(p.t*.8)*.08}
    else if(mode==="angry"){aR = 1.7+Math.sin(p.t*1.3)*.5; aL = 1.5+Math.cos(p.t*1.1)*.5; hy = Math.sin(p.t)*.35}
    else if(mode==="punch"){aR = 1.35+Math.max(0,s)*.35; aL = 1.1; lean = -.2; twist = s*.35; lg = s*.25}
    else if(mode==="hit"){lean = .35; aL = aR = -.6; hx = .3}
    else if(mode==="fall"){aL = aR = 1.2+Math.sin(p.t)*.1}
    else if(mode==="guard"){aL = aR = 2.1;lean = -.1}
    else {aL = Math.sin(p.t)*.06; aR = -aL; by = Math.sin(p.t*.8)*.015}
    p.lie += ((mode==="fall"?1:0)-p.lie)*Math.min(1,dt*7); p.g.rotation.x = 1.45*p.lie; p.g.position.y += .28*p.lie;
    p.legL.rotation.x = lg; p.legR.rotation.x = -lg; p.armL.rotation.x = aL; p.armR.rotation.x = aR; p.armR.rotation.z = zR;
    p.head.rotation.y = hy; p.head.rotation.x = hx; p.body.position.y = by; p.body.rotation.x = lean; p.body.rotation.y = twist;
    if(p.exT>0) p.exT -= dt; else p.ex = null;
    const tg = EX[p.ex||{angry:"angry",punch:"angry",fall:"hurt",hit:"hurt",wave:"happy",talk:"happy",flee:"scared"}[mode]||"neutral"];
    p.bt -= dt; if(p.bt<0){p.bt = 2.5+Math.random()*3;p.bl = .12} p.bl -= dt;
    const k = Math.min(1,dt*10), f = p.fx; for(let i=0;i<6;i++) f[i] += (tg[i]-f[i])*k;
    p.brows[0].rotation.z = -f[0]; p.brows[1].rotation.z = f[0]; p.brows.forEach(b=>{b.position.y = f[1]});
    p.eyes.forEach(e=>{e.scale.y = f[2]*(p.bl>0?.12:1)}); p.arc.rotation.z = f[3]; p.arc.scale.y = f[4]; p.open.visible = f[5]>.05; p.open.scale.set(1,f[5],1);
  }
  const P = human({skin:0xe3a888,shirt:0xff4f9a,pants:0x241046,hair:0x14101a,hs:0,sl:1,sh:0,sk:0,w:1,ht:1,bl:0}), pl = P.g; scene.add(pl);
  const wheelGeo = new T.CylinderGeometry(.38,.38,.3,12).rotateZ(Math.PI/2), wheelMat = new T.MeshLambertMaterial({color:0x08040f});
  function makeCar(col){
    const g = new T.Group(), body = new T.Mesh(new T.BoxGeometry(2,.7,4.2),new T.MeshStandardMaterial({color:col,roughness:.35,metalness:.25})), cab = new T.Mesh(new T.BoxGeometry(1.7,.55,2.1),new T.MeshStandardMaterial({color:0x14102a,roughness:.15,metalness:.7})), roof = bx(1.74,.08,2,col);
    body.position.y = .7; cab.position.set(0,1.28,.35); roof.position.set(0,1.58,.35); g.add(body,cab,roof,blob(1.3,2.4));
    [[-1,-1.3],[1,-1.3],[-1,1.3],[1,1.3]].forEach(([x,z])=>{const w=new T.Mesh(wheelGeo,wheelMat);w.position.set(x,.38,z);g.add(w)});
    [-.7,.7].forEach(x=>{
      const f = new T.Mesh(new T.BoxGeometry(.5,.2,.1),new T.MeshBasicMaterial({color:0xfff0c0})), b = new T.Mesh(new T.BoxGeometry(.5,.2,.1),new T.MeshBasicMaterial({color:0xff3050}));
      f.position.set(x,.75,-2.1); b.position.set(x,.75,2.1); g.add(f,b);
    });
    g.userData.body = body; scene.add(shade(g)); return g;
  }
  const START = [[-33,10,0,0xff4f9a],[33,-12,Math.PI,0x3ac8ff],[-100,-33,Math.PI/2,0xffb03a],[12,-37,-Math.PI/2,0x9a6bff],[60,33,Math.PI/2,0xf2f2ff]];
  const mkC = (g,col,x,z,h,ai) => ({g,body:g.userData.body,col:new T.Color(col),x,z,h,v:0,hp:100,wreck:false,shake:0,burn:0,fxT:0,ai:ai||null,angryT:0,driver:null});
  const cars = START.map(([x,z,h,c])=>mkC(makeCar(c),c,x,z,h));
  const place = c => {c.g.position.set(c.x,.02,c.z);c.g.rotation.y = -c.h;c.g.rotation.z = c.shake>0?Math.sin(performance.now()*.05)*c.shake*.1:0};

  /* state */
  const st = {x:0,z:0,face:0,veh:null}; let camYaw = 0, pitch = .3, walkT = 0, prevE = false, actFlag = false, on = false;
  function reset(){
    st.x = -26; st.z = 10; st.face = -Math.PI/2; st.veh = null; pl.visible = true; camYaw = -Math.PI/2; pitch = .3;
    you.hp = 100; money = 100; drunk = 0; room = null; Object.keys(inv).forEach(k=>{inv[k] = 0}); setWeapon(null); closeMenu(); resetWorld(); START.forEach(([x,z,h],i)=>{const c=cars[i];Object.assign(c,{x,z,h,v:0,hp:100,wreck:false,burn:0,shake:0});c.body.material.color.copy(c.col);c.body.scale.y = 1;place(c)});
  }
  function collide(o,rad){
    let hit = false;
    for(const [x0,x1,z0,z1] of solid){
      const cx = clamp(o.x,x0,x1), cz = clamp(o.z,z0,z1), dx = o.x-cx, dz = o.z-cz, d2 = dx*dx+dz*dz;
      if(d2<rad*rad){
        if(d2>1e-6){const d=Math.sqrt(d2),k=(rad-d)/d;o.x+=dx*k;o.z+=dz*k} else o.x += (o.x<(x0+x1)/2?-1:1)*rad;
        hit = true;
      }
    }
    if(Math.abs(o.x)<1200) limit(o); return hit;
  }
  const nearest = () => cars.reduce((b,c)=>Math.hypot(c.x-st.x,c.z-st.z)<Math.hypot(b.x-st.x,b.z-st.z)?c:b);
  function enter(){
    const c = nearest(); if(Math.hypot(c.x-st.x,c.z-st.z)>=5||Math.abs(c.v)>=4||c.wreck) return;
    if(c.ai){const d=driverOf(c);outAt(c,d);d.car = null;c.ai = null;c.driver = null;startFight(d);d.bark = 3;react(d,"stole");witness("scared",d)} // stealing a moving car's seat starts a fight
    st.veh = c; pl.visible = c.kind==="bike"||c.kind==="ski"; c.v = 0;
  }
  function exit(force){
    const c = st.veh, k = c.kind;
    if(k==="jet"&&!force&&(c.y>.6||Math.abs(c.v)>8)){say(you,"I need to land and stop first.",2500);return}
    let ok = false;
    for(const rd of [2.8,4.5,6]){
      for(const [dx,dz] of [[Math.cos(c.h),Math.sin(c.h)],[-Math.cos(c.h),-Math.sin(c.h)],[Math.sin(c.h),-Math.cos(c.h)],[-Math.sin(c.h),Math.cos(c.h)]]){
        const x = c.x+dx*rd, z = c.z+dz*rd; if((k==="boat"||k==="ski")&&!force&&!landAt(x,z)) continue; st.x = x; st.z = z; ok = true; break;
      }
      if(ok) break;
    }
    if(!ok){say(you,"I can't get out in open water.",2500);return}
    st.veh = null; c.v = 0; pl.visible = true; collide(st,.5);
  }
  function walk(mx,my,dt){
    const run = keys.has("ShiftLeft")||keys.has("ShiftRight"), sp = run?9:sneak?2.6:5.5;
    const vx = Math.cos(camYaw)*mx+Math.sin(camYaw)*my, vz = Math.sin(camYaw)*mx-Math.cos(camYaw)*my, m = Math.hypot(vx,vz);
    st.x += vx*sp*dt; st.z += vz*sp*dt; collide(st,.5);
    if(m>.05) st.face = lerpA(st.face,Math.atan2(vx,-vz),1-Math.exp(-dt*12));
    anim(P,dt,punchT>0?"punch":blocking?"guard":hurtT>0?"hit":speak>0?"talk":waveT>0?"wave":m>.05?(run?"run":"walk"):"idle",m*sp);
    pl.position.set(st.x,.15,st.z); pl.rotation.y = -st.face;
  }
  function drive(c,mx,my,dt){
    if(c.kind&&c.kind!=="car") return driveX(c,mx,my,dt);
    c.v += my*(my>0?18:26)*dt; c.v *= Math.max(0,1-.6*dt);
    if(Math.abs(my)<.05) c.v *= Math.max(0,1-1.2*dt);
    c.v = clamp(c.v,-9,32); c.h += mx*dt*1.9*clamp(c.v/6,-1,1);
    c.x += Math.sin(c.h)*c.v*dt; c.z -= Math.cos(c.h)*c.v*dt;
    if(carHit(c)){const a=Math.abs(c.v);if(a>3){dmg(c,a*2.2,c.x,c.z);camShake = Math.max(camShake,Math.min(.9,a*.03))}c.v *= -.25}
    place(c);
  }

  /* people, traffic, landmarks, speech and dialogue */
  const you = {name:"You",x:0,z:0,top:2.7}, npcs = [], bubbles = [], anims = [], v3 = new T.Vector3(), prevK = {};
  let talk = null, speak = 0, waveT = 0;
  const edge = c => {const d=keys.has(c),e=d&&!prevK[c];prevK[c]=d;return e};
  const pick = a => a[Math.random()*a.length|0];
  const shirts = [0x3ac8ff,0xffb03a,0x9a6bff,0x6ad48a,0xf2f2ff,0xff6a5a], hairs = [0x1a1020,0x4a2a18,0xc8a060,0x808080];
  function mkNpc(role,name,x,z,base,extra){
    const h = human((extra&&extra.sty)||mkStyle()); scene.add(h.g);
    const n = Object.assign({h,x,z,face:0,role,name,mode:base,base,top:2.7,bark:3+Math.random()*8,greet:false,wave:0,madT:0,chase:false,hit:false,gone:false,hp:60,hx:x,hz:z,wt:0,tx:x,tz:z,gest:0,fightT:0,flee:0,down:0,hitT:0,grudge:false,atk:0},extra);
    npcs.push(n); return n;
  }
  // pedestrians walk loops around the sidewalk of their block
  const PER = 27.2, LEN = 8*PER;
  const ring = (cx,cz,s) => {s=((s%LEN)+LEN)%LEN;const k=s/(2*PER)|0,t=s%(2*PER)-PER;return k===0?[cx+t,cz-PER]:k===1?[cx+PER,cz+t]:k===2?[cx-t,cz+PER]:[cx-PER,cz-t]};
  for(let i=0;i<18;i++) mkNpc("local",NAMES[i%16],0,0,"walk",{cx:-HALF+PITCH*((r()*N|0)+.5),cz:-HALF+PITCH*((r()*N|0)+.5),s:r()*LEN,dir:r()<.5?1:-1,spd:1.5+r()*.8});

  // landmarks, each with its own look, extras and a local to talk to
  const ctr = (i,j) => [-HALF+PITCH*(i+.5),-HALF+PITCH*(j+.5)];
  function sign(txt,col,w,h,x,y,z){
    const c = document.createElement("canvas"); c.width = 256; c.height = 64; const q = c.getContext("2d");
    q.fillStyle = "#0b0618"; q.fillRect(0,0,256,64); q.strokeStyle = col; q.lineWidth = 4; q.strokeRect(3,3,250,58);
    q.fillStyle = col; q.font = "bold 34px system-ui,sans-serif"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText(txt,128,34);
    const m = new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)})); m.position.set(x,y,z); scene.add(m);
  }
  { // diner (north-west): low and wide, pink awning, neon sign
    const [x,z] = ctr(2,2); tower(x,z,30,20,9,0x8a2a5a);
    const aw = bx(30,.4,4,0xff4f9a); aw.position.set(x,5,z+12); scene.add(aw);
    sign("DINER","#3ac8ff",12,3,x,7.5,z+10.15); mkNpc("diner","Lou",x-6,z+14.8,"stand");
  }
  { // arcade (north-east): colour-cycling rooftop lights
    const [x,z] = ctr(4,2); tower(x,z,26,18,16,0x2a1a6a); sign("ARCADE","#ff4f9a",14,3.5,x,12,z+9.15);
    const L = [0,1,2,3,4,5].map(i=>{const m=new T.Mesh(new T.BoxGeometry(2,1,1),new T.MeshBasicMaterial({color:0xffffff}));m.position.set(x-10+i*4,16.7,z+8.5);scene.add(m);return m});
    anims.push(t=>L.forEach((m,i)=>m.material.color.setHSL((t*.4+i/6)%1,1,.6))); mkNpc("arcade","Kit",x+8,z+13.5,"stand");
  }
  { // bank tower (south-west): very tall, blinking red beacon
    const [x,z] = ctr(2,4); tower(x,z,22,22,115,0x1f2a5a); sign("TIDE BANK","#ffd36e",16,4,x,96,z+11.15);
    const b = new T.Mesh(new T.SphereGeometry(1.4,10,8),new T.MeshBasicMaterial({color:0xff2030})); b.position.set(x,117.5,z); scene.add(b);
    anims.push(t=>{b.visible = t%1.4<.7}); mkNpc("bank","Guard Ray",x-8,z+13.5,"stand");
  }
  { // gas station (south-east): open canopy, pumps, kiosk
    const [x,z] = ctr(4,4), top = bx(32,.6,16,0xe8e8f0); top.position.set(x,5.5,z+2); scene.add(top);
    [[-14,-4],[14,-4],[-14,8],[14,8]].forEach(([a,b])=>{const p=bx(.5,5.5,.5,0xb0b0c0);p.position.set(x+a,2.75,z+b);scene.add(p)});
    [-8,0,8].forEach(a=>{const p=bx(1,2,.7,0xff4f9a);p.position.set(x+a,1.15,z+2);scene.add(p)});
    tower(x-4,z-17,14,8,4,0x2a3a5a); sign("GAS","#6ad48a",6,3,x,8.5,z+10.2); mkNpc("gas","Dee",x+13,z+11,"stand");
  }
  { // lighthouse on the south shore: sweeping beam
    const x = 70, z = 247, lg = new T.Mesh(new T.CylinderGeometry(3.4,4.4,36,14),new T.MeshLambertMaterial({color:0xf2f2ff})); lg.position.set(x,18.15,z); scene.add(lg);
    const band = new T.Mesh(new T.CylinderGeometry(3.8,4,6,14),new T.MeshLambertMaterial({color:0xe04a4a})); band.position.set(x,22,z); scene.add(band);
    const lamp = new T.Mesh(new T.SphereGeometry(2.4,12,8),new T.MeshBasicMaterial({color:0xffe08a})); lamp.position.set(x,38.5,z); scene.add(lamp);
    const beam = new T.Group(), bm = new T.Mesh(new T.BoxGeometry(80,2,2),new T.MeshBasicMaterial({color:0xffe9a0,transparent:true,opacity:.4,blending:T.AdditiveBlending,depthWrite:false}));
    bm.position.x = 40; beam.add(bm); beam.position.set(x,38.5,z); scene.add(beam);
    anims.push(t=>{beam.rotation.y = t*.9}); solid.push([x-4.4,x+4.4,z-4.4,z+4.4]); mkNpc("keeper","Old Sal",x-8,z-4,"stand");
  }

  // traffic: cars follow the street grid in the right-hand lane and turn at some junctions
  const aiT = a => a.ax==="z" ? [a.c-a.dir*3.5,a.p,a.dir>0?Math.PI:0] : [a.p,a.c+a.dir*3.5,a.dir>0?Math.PI/2:-Math.PI/2];
  for(let i=0;i<8;i++){
    const a = {ax:i%2?"x":"z",c:-HALF+PITCH*(1+(r()*(N-1)|0)),dir:r()<.5?1:-1,p:(r()-.5)*HALF*1.6,spd:9+r()*5};
    const col = [0xe04a4a,0x4ae0a0,0xe0c04a,0x4a7ae0][i%4], c = mkC(makeCar(col),col,0,0,0,a), t = aiT(a);
    c.x = t[0]; c.z = t[1]; c.h = t[2]; place(c); cars.push(c);
  }
  function aiCar(c,dt){
    const a = c.ai; c.angryT = Math.max(0,c.angryT-dt);
    const px = st.veh?st.veh.x:st.x, pz = st.veh?st.veh.z:st.z, dx = px-c.x, dz = pz-c.z;
    const ahead = dx*Math.sin(c.h)-dz*Math.cos(c.h), side = Math.abs(dx*Math.cos(c.h)+dz*Math.sin(c.h));
    let tgt = c.angryT>0 ? 0 : a.spd;
    if(c!==st.veh && ((ahead>0&&ahead<12&&side<3.5)||(!st.veh&&Math.hypot(dx,dz)<7))) tgt = 0; // yield to the player
    c.v += (tgt-c.v)*Math.min(1,dt*2.5);
    const pp = a.p; a.p += a.dir*c.v*dt;
    for(let k=0;k<=N;k++){const cc=-HALF+PITCH*k;if((pp-cc)*(a.p-cc)<0&&Math.random()<.35){const oc=a.c;a.ax=a.ax==="z"?"x":"z";a.c=cc;a.p=oc;a.dir=Math.random()<.5?1:-1;break}}
    if(Math.abs(a.p)>HALF){a.dir *= -1;a.p = clamp(a.p,-HALF,HALF)}
    const t = aiT(a), k2 = 1-Math.exp(-dt*5);
    c.x += (t[0]-c.x)*k2; c.z += (t[1]-c.z)*k2; c.h = lerpA(c.h,t[2],k2); place(c);
  }
  const driverOf = c => c.driver || (c.driver = mkNpc("local",pick(NAMES),c.x,c.z,"stand",{car:c,gone:true}));
  const outAt = (c,d) => {d.x = c.x+Math.cos(c.h)*2.4; d.z = c.z+Math.sin(c.h)*2.4; d.gone = false; d.hx = d.x; d.hz = d.z};
  function crashMad(c){const d=driverOf(c);if(!d.gone){startFight(d);c.angryT = 9;return}outAt(c,d);d.madT = 9;d.chase = false;d.hit = false;d.bark = 0;c.angryT = 9} // second crash: the driver swings

  // speech bubbles (DOM elements pinned to characters) and reply choices
  function say(who,text,ms=4000,mad=false){
    if(mad&&who.h){who.h.ex = "shout";who.h.exT = 1.4}
    if(who===you){if(talk)speakLine(you,text,true)} else if(who.h) speakLine(who,text,ms>=30000);
    let b = bubbles.find(b=>b.who===who);
    if(!b){const el=document.createElement("div");el.style.cssText="position:fixed;z-index:8;left:0;top:0;max-width:15em;padding:.4em .7em;border-radius:14px;background:#0b0618ee;color:#fff;font-size:.85rem;line-height:1.3;pointer-events:none;border:1px solid;transform:translate(-50%,-100%)";document.body.appendChild(el);b = {who,el};bubbles.push(b)}
    b.el.textContent = ""; const nm = document.createElement("b"); nm.textContent = who.name+": "; b.el.append(nm,document.createTextNode(text));
    b.el.style.borderColor = mad?"#ff4040":who===you?"#ff4f9a":"#ffffff66"; b.until = performance.now()+ms;
  }
  function placeBubbles(){
    const now = performance.now();
    for(let i=bubbles.length-1;i>=0;i--){
      const b = bubbles[i]; if(now>b.until||!on){b.el.remove();bubbles.splice(i,1);continue}
      v3.set(b.who.x,b.who.top,b.who.z).project(cam);
      b.el.style.display = v3.z<1?"block":"none"; b.el.style.left = (v3.x*.5+.5)*innerWidth+"px"; b.el.style.top = (-v3.y*.5+.5)*innerHeight+"px";
    }
  }
  const ch = document.createElement("div");
  ch.style.cssText = "position:fixed;z-index:9;left:50%;transform:translateX(-50%);bottom:calc(16px + env(safe-area-inset-bottom));display:none;flex-direction:column;gap:.5em;width:min(92vw,28em)";
  document.body.appendChild(ch);
  function showChoices(opts){
    ch.textContent = "";
    opts.forEach(([t],i)=>{const b=document.createElement("button");b.className = "btn";b.style.cssText = "min-width:0;text-align:left;border-radius:16px";b.textContent = `${i+1}. ${t}`;b.onclick = () => choose(i);ch.appendChild(b)});
    ch.style.display = "flex";
  }
  function startTalk(n){talk = {n,node:"a",wait:0,next:undefined};n.mode = "talk";const nd = TALK[n.role].a;say(n,nd.say,60000);showChoices(nd.o)}
  function choose(i){
    if(!talk||talk.wait>0) return; const o = TALK[talk.n.role][talk.node].o[i]; if(!o) return;
    ch.style.display = "none"; say(you,o[0],3500); speak = 1.8; talk.wait = 1.8; talk.next = o[1]; talk.act = o[2]; SFX.click();
  }
  function endTalk(){
    ch.style.display = "none"; if(!talk) return;
    const b = bubbles.find(b=>b.who===talk.n); if(b) b.until = performance.now()+2200;
    talk.n.mode = talk.n.base; talk = null;
  }
  function clearUI(){bubbles.forEach(b=>b.el.remove());bubbles.length = 0;endTalk()}

  let punchT = 0, hurtT = 0, camShake = 0, punchReq = false;
  addEventListener("mousedown",e=>{if(on&&document.pointerLockElement&&!st.veh&&!talk&&e.button===0)punchReq = true});
  const hbx = (c,o) => [c.x+Math.sin(c.h)*o, c.z-Math.cos(c.h)*o]; // car hitbox = three circles along the car
  function carHit(c){
    let hit = false;
    const hb = c.kind==="bike"?[0]:[-1.5,0,1.5], hr = c.kind==="bike"?.7:1.15;
    for(const o of hb){const [x,z]=hbx(c,o), q={x,z};if(collide(q,hr)){c.x += q.x-x;c.z += q.z-z;hit = true}}
    return hit;
  }
  function carVsCar(a,b){
    if(Math.hypot(a.x-b.x,a.z-b.z)>7) return 0; let best = 0, nx = 0, nz = 0;
    for(const i of [-1.5,0,1.5]) for(const j of [-1.5,0,1.5]){const p=hbx(a,i),q=hbx(b,j),dx=p[0]-q[0],dz=p[1]-q[1],d=Math.hypot(dx,dz),pen=2.3-d;if(pen>best){best = pen;nx = dx/(d||1);nz = dz/(d||1)}}
    if(best>0){a.x += nx*best;a.z += nz*best} return best;
  }
  // particles: soft sprites for fire, sparks (additive) and smoke
  const spTex = (()=>{const c2=document.createElement("canvas");c2.width = c2.height = 64;const q=c2.getContext("2d"),g2=q.createRadialGradient(32,32,0,32,32,32);g2.addColorStop(0,"rgba(255,255,255,1)");g2.addColorStop(1,"rgba(255,255,255,0)");q.fillStyle = g2;q.fillRect(0,0,64,64);return new T.CanvasTexture(c2)})();
  const pools = {add:[],smoke:[]}, pidx = {add:0,smoke:0};
  const mkP = (add,n) => {for(let i=0;i<n;i++){const s2=new T.Sprite(new T.SpriteMaterial({map:spTex,transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending}));s2.visible = false;scene.add(s2);pools[add?"add":"smoke"].push({s:s2,l:0,m:1,v:[0,0,0],g:0,gr:0,sz:1,k:""})}};
  mkP(true,70); mkP(false,40);
  function emit(k,x,y,z){
    const key = k==="smoke"?"smoke":"add", pool = pools[key], p = pool[pidx[key]++%pool.length], R2 = Math.random;
    p.k = k; p.l = p.m = k==="smoke"?1.8+R2():k==="fire"?.5+R2()*.4:.4+R2()*.3;
    p.sz = k==="smoke"?1.2:k==="fire"?1.4:.25; p.gr = k==="smoke"?2.2:k==="fire"?-.6:0; p.g = k==="spark"?-9:0;
    p.v = k==="spark" ? [(R2()-.5)*8,R2()*5,(R2()-.5)*8] : [(R2()-.5)*1.2,(k==="smoke"?2:2.5)+R2()*2,(R2()-.5)*1.2];
    p.s.position.set(x+(R2()-.5)*1.2,y,z+(R2()-.5)*1.2); p.s.visible = true;
  }
  function fxUpdate(dt){
    for(const p of [...pools.add,...pools.smoke]){
      if(p.l<=0){p.s.visible = false;continue}
      p.l -= dt; const a = Math.max(0,p.l/p.m); p.v[1] += p.g*dt;
      p.s.position.x += p.v[0]*dt; p.s.position.y += p.v[1]*dt; p.s.position.z += p.v[2]*dt;
      const sz = Math.max(.05,p.sz*(1+p.gr*(1-a))); p.s.scale.set(sz,sz,1);
      p.s.material.opacity = p.k==="smoke"?a*.55:a;
      if(p.k==="smoke") p.s.material.color.setRGB(.18+.2*a,.17+.18*a,.2+.18*a); else p.s.material.color.setHSL(.02+.1*a,1,.5);
    }
    cars.forEach(c=>{
      c.shake = Math.max(0,c.shake-dt); c.burn = Math.max(0,c.burn-dt);
      if(c.hp<45||c.wreck){
        c.fxT -= dt;
        if(c.fxT<=0){c.fxT = (c.hp<22||c.burn>0)?.06:.14;const [x,z]=hbx(c,1.4);emit("smoke",x,1.2,z);if((c.hp<22&&!c.wreck)||c.burn>0)emit("fire",x,1,z)}
      }
    });
  }
  function dmg(c,a,x,z){ // car damage: dents darken the paint, smoke under 45%, fire under 22%, explosion at 0
    if(c.wreck||a<1||c.kind==="bike") return; if(c.kind==="tank") a *= .35; SFX.crash(Math.min(1,a/30)); c.hp = Math.max(0,c.hp-a); c.shake = .5;
    for(let i=0;i<6;i++) emit("spark",x,.8,z);
    const k = c.hp/100; c.body.material.color.copy(c.col).multiplyScalar(.35+.65*k); c.body.scale.y = .8+.2*k;
    if(c.hp<=0) boom(c);
  }
  function boom(c){
    SFX.boom(); const had = !!c.ai; c.wreck = true; c.burn = 40; c.ai = null; c.angryT = 0; c.v = 0; c.body.material.color.set(0x151515);
    for(let i=0;i<26;i++){emit("fire",c.x,1,c.z);emit("smoke",c.x,1,c.z)}
    if(had||c.driver){const d=driverOf(c);outAt(c,d);d.flee = 7;d.madT = 0;d.fightT = 0;say(d,"My car!!",3000,true)}
    if(st.veh===c){exit(true);hurtPlayer(30);camShake = 1}
    npcs.forEach(n=>{if(!n.gone&&!n.down&&!n.fightT&&Math.hypot(n.x-c.x,n.z-c.z)<9)n.flee = 5});
  }
  function hurtPlayer(a){
    if(armor) a *= .5;
    if(blocking&&!st.veh){a *= .3;SFX.click()} else {P.ex = "hurt";P.exT = .7;hurtT = .35;SFX.hurt();flashT = .35}
    you.hp = Math.max(0,you.hp-a);camShake = Math.max(camShake,blocking?.1:.3);if(you.hp<=0)knockout();
  }
  function knockout(){
    you.hp = 100; npcs.forEach(n=>{n.fightT = 0;n.madT = 0;n.chase = false});
    if(st.veh) exit(true); st.x = -26; st.z = 10; say(you,"I blacked out and woke up back at the plaza.",4500);
  }
  function startFight(n,join=true){
    n.fightT = 14; n.madT = 0; n.chase = false; n.flee = 0; n.bark = 0; n.atk = .6; n.gone = false;
    if(!n.wk&&Math.random()<.3){n.wk = pick(["bat","pipe","bottle"]);setWeapon(n.wk,n.h)}
    if(join) npcs.forEach(o=>{
      if(o===n||o.sol||o.gone||o.fightT>0||o.down>0||Math.hypot(o.x-n.x,o.z-n.z)>16) return;
      if(!o.car&&Math.random()<.5&&npcs.filter(q=>q.fightT>0).length<4){o.fightT = 10;o.atk = 1;say(o,"Get them!",2000,true)} else o.flee = 5; // friends join, others run
    });
  }
  function hitNpc(n,a,dx,dz){
    n.hp -= a; n.x += dx*.8; n.z += dz*.8; n.h.ex = "hurt"; n.h.exT = .7; n.hitT = .35; SFX.punch();
    if(n.hp<=0){n.down = 12;n.ko = true;n.fightT = 0;n.hp = 50;n.cash = n.cash ?? (10+Math.random()*50|0);witness("ko",n)}
    else if(n.sol){alertAll(30)} else if(!n.fightT&&n.down<=0){react(n,wp?"weaponhit":"punched");startFight(n);n.bark = 2.5}
  }
  function runOver(n){n.down = 3.5;n.grudge = true;n.hp -= 15;n.fightT = 0;n.flee = 0;react(n,"ran",true,1800)}
  function punch(){
    if(menuOpen||talk) return; if(st.veh){if(st.veh.kind==="tank")fireTank();return} if(wp&&GUNS[wp]){fireGun();return} if(punchT>0) return; punchT = .45; let best = null, bd = 2.6; SFX.swing();
    npcs.forEach(n=>{const d=Math.hypot(n.x-st.x,n.z-st.z);if(!n.gone&&n.down<=0&&d<bd){bd = d;best = n}});
    if(best){const dx=best.x-st.x,dz=best.z-st.z;st.face = Math.atan2(dx,-dz);hitNpc(best,wp?WP[wp][3]:22,dx/bd,dz/bd);if(wp==="bottle"&&--wpUses<=0){SFX.glass();inv.bottle = Math.max(0,inv.bottle-1);setWeapon(null)}}
  }
  function loot(n){
    const c = n.cash||0; n.cash = 0; n.robbed = true; money += c; SFX.coin(); say(you,c?`Found $${c}.`:"Nothing on him.",2500);
    if(n.wk){inv[n.wk]++;n.wk = null;setWeapon(null,n.h)} witness("loot",n);
  }
  function snapRing(n){let b = 1e9,bs = 0;for(let s2=0;s2<LEN;s2+=2){const q=ring(n.cx,n.cz,s2),d=Math.hypot(q[0]-n.x,q[1]-n.z);if(d<b){b = d;bs = s2}}n.s = bs}
  const calm = n => {if(n.base==="walk")snapRing(n);else{n.hx = n.x;n.hz = n.z}};

  function updNpc(n,dt){
    lifeTick(n,dt);
    const px = st.veh?st.veh.x:st.x, pz = st.veh?st.veh.z:st.z, dx = px-n.x, dz = pz-n.z, d = Math.hypot(dx,dz), toP = Math.atan2(dx,-dz), kf = 1-Math.exp(-dt*8);
    n.h.g.visible = !n.gone && d<170; if(!n.h.g.visible) return;
    n.h.fg.visible = d<28; let mode = n.mode, spd = 0; n.bark -= dt;
    if(st.veh && Math.abs(st.veh.v)>5 && d<3.2 && n.madT<=0 && n.mode!=="talk" && n.down<=0 && !n.fightT){n.madT = 1.6;n.hit = true;n.bark = 0} // jumped out of the way
    if(n.sol&&n.down<=0&&n.hitT<=0&&n.flee<=0){const sr = solAI(n,dt,d,toP,kf);mode = sr[0];spd = sr[1]}
    else if(n.down>0){
      n.down -= dt; mode = "fall";
      if(n.down<=0){n.ko = false;if(n.robbed){n.robbed = false;react(n,"robbed",true,3200);startFight(n,false)}else if(n.grudge){n.grudge = false;startFight(n,false)}else n.flee = 5}
    } else if(n.hitT>0){n.hitT -= dt;mode = "hit"}
    else if(n.fightT>0){
      n.fightT -= dt; n.face = lerpA(n.face,toP,kf);
      if(d>1.5){n.x += Math.sin(toP)*6.2*dt;n.z -= Math.cos(toP)*6.2*dt;mode = "run";spd = 6.2}
      else {
        mode = "punch"; n.atk -= dt;
        if(n.atk<=0){n.atk = n.wk?1.3:1;n.wind = .35;SFX.swing()} // wind-up: step away before it lands
        if(n.wind>0){n.wind -= dt;if(n.wind<=0&&!st.veh&&d<2.1){hurtPlayer((n.wk?WP[n.wk][3]*.4:6)+Math.random()*4);SFX.punch()}}
      }
      if(n.bark<=0){react(n,"fight",true,2200);n.bark = 4}
      collide(n,.4); if(d>45) n.fightT = 0;
      if(n.fightT<=0){if(n.car&&!n.car.wreck)n.gone = true;else calm(n)}
    } else if(n.flee>0){
      n.flee -= dt; mode = "flee"; spd = 6; n.x -= Math.sin(toP)*5.5*dt; n.z += Math.cos(toP)*5.5*dt; n.face = lerpA(n.face,toP+Math.PI,kf); collide(n,.4);
      if(n.flee<=0) calm(n);
    } else if(n.madT>0){
      n.madT -= dt; mode = "angry"; n.face = lerpA(n.face,toP,kf);
      if(n.car&&!st.veh&&d<3&&n.madT<7) startFight(n); // stay close to an angry driver and it turns physical
      if(n.bark<=0){if(n.hit)say(n,"Watch it!",2800,true);else react(n,"crashed",true,2800);n.bark = 3.5}
      if(n.madT<=0){const was = n.hit;n.hit = false;if(!was){if(n.car)n.gone = true;else{say(n,pick(CALM),2500);calm(n)}}}
    } else if(n.go){
      const gx = n.go.x-n.x, gz = n.go.z-n.z, gd = Math.hypot(gx,gz); n.face = lerpA(n.face,Math.atan2(gx,-gz),kf);
      if(gd<1.2){const cb = n.go.cb;n.go = null;if(cb)cb()} else {n.x += gx/gd*1.8*dt;n.z += gz/gd*1.8*dt;collide(n,.4);mode = "walk";spd = 1.8}
    } else if(n.sleepP){mode = "fall"}
    else if(n.mode==="talk"){mode = "talk";n.face = lerpA(n.face,toP,kf)}
    else {
      if(!n.greet&&d<7){n.greet = true;n.wave = 2.2;say(n,pick(["Hey there!","Evening!","Nice night, huh?"]),2200)}
      if(n.wave>0){n.wave -= dt;mode = "wave";n.face = lerpA(n.face,toP,kf)}
      else if(n.mode==="walk"){
        n.s += n.dir*n.spd*dt; const q = ring(n.cx,n.cz,n.s);
        n.face = lerpA(n.face,Math.atan2(q[0]-n.x,-(q[1]-n.z)),kf); n.x = q[0]; n.z = q[1]; mode = "walk"; spd = n.spd;
      } else if(n.still){if(d<10)n.face = lerpA(n.face,toP,1-Math.exp(-dt*5))} else { // standing locals wander near their spot and gesture
        n.wt -= dt;
        if(n.wt<=0){n.wt = 3+Math.random()*5;n.tx = n.hx+(Math.random()-.5)*8;n.tz = n.hz+(Math.random()-.5)*8;n.gest = Math.random()<.4?2.5:0}
        const ex = n.tx-n.x, ez = n.tz-n.z, dd = Math.hypot(ex,ez);
        if(n.gest>0){n.gest -= dt;mode = "talk"}
        else if(dd>.4){n.x += ex/dd*1.3*dt;n.z += ez/dd*1.3*dt;collide(n,.4);n.face = lerpA(n.face,Math.atan2(ex,-ez),kf);mode = "walk";spd = 1.3}
        else if(d<10) n.face = lerpA(n.face,toP,1-Math.exp(-dt*5));
      }
      if(n.bark<=0){if(n.role==="local"&&d<14&&!n.car)say(n,pick(BARK),3200);n.bark = 8+Math.random()*8}
    }
    n.h.g.position.set(n.x,.15,n.z); n.h.g.rotation.y = -n.face; anim(n.h,dt,mode,spd);
  }

  /* ===== audio, cash, items, enterable venues, reactive dialogue ===== */
  const AU = api.audio ? api.audio() : null, AC = AU&&AU.ac;
  let money = 100, drunk = 0, wp = null, wpUses = 0, blocking = false, room = null, menuOpen = false, menuFn = null, gameId = 0, flashT = 0;
  let sfxG = null, musG = null, padF = null, theme = "", songD = null, step = 0, nextT = 0, tension = 0, engO = null, engF = null, engG = null, nbuf = null;
  const inv = {medkit:0,drink:0,bat:0,pipe:0,bottle:0,pass:0,basekey:0,fries:0,parcel:0,envelope:0,pistol:0,rifle:0,ammo:0,vest:0}, acts = [], rooms = {};
  if(AC){
    sfxG = AC.createGain(); sfxG.gain.value = .9; sfxG.connect(AU.master); musG = AC.createGain(); musG.gain.value = .55; musG.connect(AU.master);
    padF = AC.createBiquadFilter(); padF.type = "lowpass"; padF.frequency.value = 1100; padF.connect(musG);
  }
  const nowT = () => AC?AC.currentTime:0;
  const tone = (type,f,t,d,g,dest,f2) => {
    if(!AC) return; const o = AC.createOscillator(), e = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f,t); if(f2) o.frequency.exponentialRampToValueAtTime(f2,t+d);
    e.gain.setValueAtTime(.0001,t); e.gain.exponentialRampToValueAtTime(g,t+Math.min(.02,d/3)); e.gain.exponentialRampToValueAtTime(.0001,t+d); o.connect(e); e.connect(dest||sfxG); o.start(t); o.stop(t+d+.05);
  };
  const noise = (t,d,g,hp,dest) => {
    if(!AC) return;
    nbuf = nbuf || (()=>{const b=AC.createBuffer(1,AC.sampleRate*1|0,AC.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i] = Math.random()*2-1;return b})();
    const s2 = AC.createBufferSource(), f = AC.createBiquadFilter(), e = AC.createGain(); s2.buffer = nbuf; f.type = "highpass"; f.frequency.value = hp||500;
    e.gain.setValueAtTime(g,t); e.gain.exponentialRampToValueAtTime(.0001,t+d); s2.connect(f); f.connect(e); e.connect(dest||sfxG); s2.start(t); s2.stop(t+d+.02);
  };
  const SFX = {
    punch(){const t=nowT();noise(t,.12,.5,300);tone("sine",150,t,.12,.6,null,50)}, swing(){noise(nowT(),.18,.15,2000)},
    hurt(){tone("sawtooth",260,nowT(),.22,.2,null,110)}, crash(a=1){const t=nowT();noise(t,.35,.5*a,200);tone("sine",90,t,.3,.7*a,null,40)},
    boom(){const t=nowT();noise(t,.9,.9,60);tone("sine",70,t,.9,1,null,25)},
    horn(){const t=nowT();tone("square",392,t,.35,.12);tone("square",494,t,.35,.12)},
    door(){const t=nowT();tone("sine",880,t,.35,.2);tone("sine",1174,t+.12,.45,.2)},
    coin(){const t=nowT();tone("square",988,t,.08,.12);tone("square",1319,t+.07,.2,.12)},
    win(){const t=nowT();[523,659,784,1047].forEach((f,i)=>tone("square",f,t+i*.09,.18,.12))},
    lose(){tone("sawtooth",220,nowT(),.4,.15,null,110)}, click(){tone("triangle",660,nowT(),.05,.15)},
    glass(){const t=nowT();tone("sine",2200,t,.25,.12);tone("sine",3300,t+.02,.2,.08)}, bleep(){tone("square",300+Math.random()*900,nowT(),.07,.1)}
  };
  function engine(on2,spd){
    if(!AC) return;
    if(on2&&!engO){engO = AC.createOscillator();engF = AC.createBiquadFilter();engG = AC.createGain();engO.type = "sawtooth";engF.type = "lowpass";engF.frequency.value = 500;engG.gain.value = 0;engO.connect(engF);engF.connect(engG);engG.connect(sfxG);engO.start()}
    if(engO){const t=AC.currentTime;engO.frequency.setTargetAtTime(38+spd*4.2,t,.08);engG.gain.setTargetAtTime(on2?.05+Math.min(.12,spd*.004):0,t,.1)}
  }
  // music: original synthesized themes. City = warm dusk synth drive; each venue has its own groove; a tense layer joins when fights start.
  const SONGS = {
    city:{bpm:96,ch:[[110,[164.8,220,261.6,329.6]],[87.3,[130.8,174.6,220,261.6]],[130.8,[196,261.6,329.6,392]],[98,[146.8,196,246.9,293.7]]],bass:[0,6,10],arp:[0,2,4,6,8,10,12,14],kick:[0,8],clap:[4,12],hat:[2,6,10,14],pad:.05,bt:"sine",at:"triangle",ag:.05},
    arcade:{bpm:138,ch:[[110,[220,261.6,329.6,440]],[87.3,[174.6,220,261.6,349.2]],[98,[196,246.9,293.7,392]],[82.4,[164.8,207.7,246.9,329.6]]],bass:[0,2,4,6,8,10,12,14],arp:[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],kick:[0,8],clap:[],hat:[4,12],pad:0,bt:"square",at:"square",ag:.03,oct:1},
    casino:{bpm:84,ch:[[73.4,[220,261.6,329.6,392]],[98,[196,247,293.7,349.2]],[65.4,[196,247,329.6,392]],[110,[196,277.2,329.6,392]]],bass:[0,4,8,12],arp:[],kick:[],clap:[],hat:[2,6,10,14],pad:.03,bt:"sine",at:"sine",stab:[0,6,10],sw:.35},
    bar:{bpm:72,ch:[[82.4,[164.8,207.7,246.9,329.6]],[110,[220,277.2,329.6,440]],[82.4,[164.8,207.7,246.9,329.6]],[123.5,[246.9,311.1,370,493.9]]],bass:[0,3,6,8,11],arp:[],kick:[0],clap:[8],hat:[2,5,8,11,14],pad:0,bt:"sawtooth",at:"triangle",stab:[2,10],sw:.33},
    base:{bpm:80,ch:[[55,[110,130.8,164.8,196]],[58.3,[116.5,138.6,174.6,207.7]]],bass:[0,8],arp:[],kick:[0,8],clap:[],hat:[4,12],pad:.045,bt:"sawtooth",at:"sine"},
    shop:{bpm:100,ch:[[130.8,[261.6,329.6,392,523.3]],[110,[220,261.6,329.6,440]],[87.3,[174.6,220,261.6,349.2]],[98,[196,246.9,293.7,392]]],bass:[0,8],arp:[0,4,8,12],kick:[],clap:[],hat:[],pad:.03,bt:"sine",at:"sine",ag:.05,oct:2}
  };
  function setTheme(n){
    if(!AC||n===theme) return; theme = n; songD = SONGS[n]||null; step = 0; nextT = AC.currentTime+.15;
    const t = AC.currentTime; musG.gain.cancelScheduledValues(t); musG.gain.setValueAtTime(musG.gain.value,t); musG.gain.linearRampToValueAtTime(.0001,t+.25); musG.gain.linearRampToValueAtTime(.55,t+.9);
  }
  function playStep(D,i,t,spb){
    const bar = (i>>4)%D.ch.length, s2 = i&15, [root,notes] = D.ch[bar], tt = D.sw&&s2%2 ? t+spb*D.sw : t;
    if(D.pad&&s2===0) notes.forEach(f=>tone("sawtooth",f,t,spb*15,D.pad,padF));
    if(D.bass.includes(s2)) tone(D.bt,root,tt,spb*1.7,.16,musG);
    if(D.arp.includes(s2)) tone(D.at,notes[(s2>>1)%4]*(D.oct||2),tt,spb*1.4,D.ag,musG);
    if(D.stab&&D.stab.includes(s2)) notes.forEach(f=>tone(D.at,f,tt,spb*3,.04,musG));
    if(D.kick.includes(s2)) tone("sine",125,t,.2,.45,musG,42);
    if(D.clap.includes(s2)) noise(t,.14,.2,1500,musG);
    if(D.hat.includes(s2)) noise(tt,.04,.08,7000,musG);
    if(tension){if(s2%2===0)tone("sawtooth",root/2,t,spb*1.4,.12,padF);if(s2%4===2)noise(t,.05,.1,6000,musG)}
  }
  if(AC) setInterval(()=>{if(!songD)return;const spb = 60/songD.bpm/4;while(nextT<AC.currentTime+.4){playStep(songD,step,nextT,spb);nextT += spb;step++}},110);

  // action-specific reactions
  const REACT = {
    punched:["Hey! What was that for?!","Are you out of your mind?!","You just made a big mistake!","Ow! Why would you do that?!"],
    weaponhit:["Is that a weapon?! Not cool!","You hit me with that?!","That's it, you're done!"],
    stole:["That's my car! Give it back!","Hey! Get out of my car!","Thief! Give it back!"],
    crashed:["Watch where you're driving!","My car! Look what you did!","Are you blind?!"],
    ran:["AAH!","You hit me!","My leg!"], robbed:["Hey! Give it back!","Where's my money?! Give it back!","You went through my pockets?!"],
    weapon:["Whoa, put that down!","Easy, easy! No need for that!"], ko:["Did you just knock him out?!","Somebody call an ambulance!","He's down! Stop!"],
    loot:["Hey, leave him alone!","Did you just rob him?!","Robbing a guy on the ground. Wow."], honk:["Hey! Keep it down!","Nice horn, genius.","Some of us are walking here!"],
    wave:["Hey!","Back at you!","Evening!"], fight:["You're dead!","Come here!","Big mistake!","Is that all you've got?"], scared:["Run!","Call someone!","I'm out of here!"],
    thanks:["Thanks, come again!","Pleasure doing business.","Enjoy!"], win:["Winner winner! Lucky night!","Look at that, beginner's luck!"],
    lose:["Better luck next time.","The house always gets its share."], drunk:["Easy there, friend.","Maybe switch to water?"], greet:["Welcome in!","Evening! Make yourself at home.","Hey there, come on in."]
  };
  const react = (n,k,mad=true,ms=2600) => say(n,pick(REACT[k]),ms,mad);
  function witness(k,src){let c=0;npcs.forEach(o=>{if(c<2&&o!==src&&!o.gone&&!o.fightT&&o.down<=0&&Math.hypot(o.x-src.x,o.z-src.z)<14){react(o,k,false,2400);c++}})}

  // shared menu panel
  const mbox = document.createElement("div");
  mbox.style.cssText = "position:fixed;z-index:20;left:50%;top:50%;transform:translate(-50%,-50%);width:min(92vw,26em);max-height:80vh;overflow:auto;padding:1em;border-radius:18px;background:#0b0618f2;border:1px solid #ffffff55;color:#fff;display:none;touch-action:pan-y";
  document.body.appendChild(mbox);
  const mk2 = (txt,css) => {const e=document.createElement("div");e.textContent = txt;e.style.cssText = css;mbox.appendChild(e);return e};
  const mkBtn = (txt,fn) => {const b=document.createElement("button");b.className = "btn";b.style.cssText = "min-width:0;width:100%;margin:.25em 0;text-align:left;border-radius:14px";b.textContent = txt;b.onclick = fn;mbox.appendChild(b);return b};
  function openMenu(fn){menuFn = fn;menuOpen = true;renderMenu("")}
  function closeMenu(){clearInterval(gameId);menuOpen = false;menuFn = null;mbox.style.display = "none";mbox.textContent = ""}
  function renderMenu(msg){
    if(!menuFn) return; clearInterval(gameId); const M2 = menuFn(); mbox.textContent = "";
    mk2(`${M2.title}    $${money}`,"font-weight:700;margin-bottom:.5em"); if(M2.note) mk2(M2.note,"opacity:.8;margin-bottom:.5em"); if(msg) mk2(msg,"color:#ffd36e;margin-bottom:.5em");
    M2.rows.forEach(([t,fn])=>mkBtn(t,()=>{SFX.click();const m=fn();if(m!==false)renderMenu(m||"")})); mkBtn("Leave",closeMenu); mbox.style.display = "block";
  }
  const WP = {bat:[.07,.9,0x9a6a3a,32],pipe:[.05,.75,0x8a8a98,26],bottle:[.06,.35,0x3a9a5a,20]}; // radius, length, colour, damage
  function setWeapon(k,h=P){
    if(h.wm){h.armR.remove(h.wm);h.wm = null}
    if(k){const [r2,l,c]=WP[k],m=new T.Mesh(new T.CylinderGeometry(r2,r2*1.4,l,8),M(c));m.position.set(0,-.84-l*.3,0);h.armR.add(m);h.wm = m}
    if(h===P){wp = k;wpUses = k==="bottle"?3:99}
  }
  const buy = (k,label,price,msg) => [`${label}   $${price}`,()=>{if(money<price)return "Not enough cash.";money -= price;inv[k]++;SFX.coin();if(room&&room.npc)react(room.npc,"thanks",false,2200);return msg}];
  const shopMenu = () => ({title:"Shop",rows:[buy("medkit","Medkit (+60 health)",30,"Medkit added to your pack."),buy("drink","Energy drink (+25 health)",10,"Cold and sugary."),buy("bat","Baseball bat",60,"Bat added to your pack."),buy("pipe","Steel pipe",45,"Pipe added to your pack.")]});
  const packMenu = () => ({title:"Pack",note:wp?`Holding the ${wp}.`:"Hands free.",rows:[
    [`Use a medkit (${inv.medkit})`,()=>{if(!inv.medkit)return "None left.";inv.medkit--;you.hp = Math.min(100,you.hp+60);SFX.win();return "Patched up."}],
    [`Drink an energy drink (${inv.drink})`,()=>{if(!inv.drink)return "None left.";inv.drink--;you.hp = Math.min(100,you.hp+25);SFX.coin();return "That helped."}],
    ...["bat","pipe","bottle","pistol","rifle"].map(k=>[`Hold the ${k} (${inv[k]})`,()=>{if(!inv[k])return "You don't have one.";setWeapon(k);witness("weapon",you);return `Holding the ${k}.`}]),
    ["Put the weapon away",()=>{setWeapon(null);return "Hands free."}],
    ["Quest journal",()=>{openMenu(questMenu);return false}],[`Put on the vest (${inv.vest})`,()=>{if(!inv.vest)return "No vest.";armor = true;return "Vest on: you take half damage."}]]});
  function drink(price,amt,name){if(money<price)return "Not enough cash.";money -= price;drunk = Math.min(60,drunk+amt);SFX.glass();react(room.npc,drunk>35?"drunk":"thanks",false,2600);return `You down the ${name}.`+(drunk>35?" The room sways.":"")}
  const barMenu = () => ({title:"Bar",note:drunk>0?"You feel it.":"",rows:[["Beer   $8",()=>drink(8,18,"beer")],["Whiskey shot   $12",()=>drink(12,35,"shot")],["Water   $2",()=>{if(money<2)return "Not enough cash.";money -= 2;drunk = Math.max(0,drunk-20);return "Refreshing."}],["Take an empty bottle (free)",()=>{inv.bottle++;return "It might come in handy."}]]});
  const jukeMenu = () => ({title:"Jukebox",rows:[["Blues shuffle",()=>{room.theme = "bar";return "Now playing."}],["Synth drive",()=>{room.theme = "city";return "Now playing."}],["Chiptune",()=>{room.theme = "arcade";return "Now playing."}]]});
  const SYM = ["🍒","🍒","🍒","🔔","🔔","7","💎"];
  function spin(){
    if(money<10) return "Not enough cash."; money -= 10; const r3 = [0,0,0].map(()=>pick(SYM)); let win = 0;
    if(r3[0]===r3[1]&&r3[1]===r3[2]) win = {"🍒":30,"🔔":60,"7":150,"💎":300}[r3[0]]; else if(r3.filter(x=>x==="🍒").length===2) win = 15;
    money += win; if(win)SFX.win(); else SFX.lose(); react(room.npc,win?"win":"lose",false,2600); return `${r3.join(" ")}   ${win?"You won $"+win+"!":"No luck."}`;
  }
  function dice(side){
    if(money<20) return "Not enough cash."; money -= 20; const d1 = 1+Math.random()*6|0, d2 = 1+Math.random()*6|0, s2 = d1+d2, w = (side==="high"&&s2>=8)||(side==="low"&&s2<=6);
    if(w){money += 40;SFX.win()} else SFX.lose(); react(room.npc,w?"win":"lose",false,2600); return `Rolled ${d1}+${d2} = ${s2}. ${w?"You win $40!":"The house wins."}`;
  }
  const casinoMenu = () => ({title:"Casino",rows:[["Slots: spin   $10",spin],["Dice: $20 on HIGH (8 to 12)",()=>dice("high")],["Dice: $20 on LOW (2 to 6)",()=>dice("low")]]});
  function timingGame(name){ // arcade: stop the marker on the +, three rounds
    mbox.textContent = ""; let p = 0, d = 1, round = 0, score = 0; mk2(`${name}: stop the marker on the +`,"font-weight:700;margin-bottom:.6em");
    const bar = mk2("","font-family:monospace;font-size:1.1rem;margin:.5em 0"), inf = mk2("Round 1","opacity:.8;margin-bottom:.5em");
    gameId = setInterval(()=>{p += d*.045;if(p>1||p<0){d = -d;p = clamp(p,0,1)}const i=Math.round(p*20);bar.textContent = "["+Array.from({length:21},(_,k)=>k===i?"#":k===10?"+":"-").join("")+"]"},30);
    mkBtn("STOP",()=>{
      const e = Math.abs(p-.5); score += e<.06?3:e<.18?1:0; round++; SFX.bleep();
      if(round>=3){clearInterval(gameId);const win=score*4;money += win;if(win)SFX.win();else SFX.lose();renderMenu(`Score ${score}/9. ${win?"Prize: $"+win:"No prize this time."}`)} else inf.textContent = `Round ${round+1}. Score ${score}`;
    });
    mkBtn("Quit",closeMenu); mbox.style.display = "block";
  }
  const arcadeMenu = () => ({title:"Arcade",note:"Each game costs $10.",rows:["NEON RACER","TIDE INVADERS","PIXEL PUNCH","SUNSET RUN"].map(g=>[`Play ${g}`,()=>{if(money<10)return "Not enough cash.";money -= 10;SFX.coin();timingGame(g);return false}])});
  function runAct(a,n){
    if(a.startsWith("quest:")||a.startsWith("turn:")) return questAct(a,n); if(a==="hotel") return openMenu(hotelMenu); if(a==="heal") return openMenu(hospitalMenu);
    if(a==="shop") openMenu(shopMenu); else if(a==="bar") openMenu(barMenu); else if(a==="dealer") openMenu(casinoMenu); else if(a==="fight"){react(n,"fight");startFight(n)}
  }

  // venues: small interiors built far off the map; doors on the outside teleport you in
  const gbox = (w,h,d,c,x,y,z,glow) => {const m=new T.Mesh(new T.BoxGeometry(w,h,d),glow?new T.MeshBasicMaterial({color:c}):new T.MeshLambertMaterial({color:c}));m.position.set(x,y,z);scene.add(m);return m};
  function venue(key,ix,def){
    const ox = 1600+ix*60, Rm = {key,ox,x0:ox-9,x1:ox+9,z0:-8,z1:8,theme:def.theme,spawn:[ox,4.2],npc:null};
    gbox(18,.2,16,def.floor,ox,-.1,0); gbox(18,.2,16,0x15101f,ox,4.6,0).castShadow = true;
    [-8.2,8.2].forEach(z=>{gbox(18.8,4.6,.4,def.wall,ox,2.3,z);solid.push([ox-9.4,ox+9.4,z-.2,z+.2])});
    [-9.2,9.2].forEach(x=>{gbox(.4,4.6,16.8,def.wall,ox+x,2.3,0);solid.push([ox+x-.2,ox+x+.2,-8.4,8.4])});
    gbox(16,.12,.12,def.neon,ox,4.3,-7.9,1); gbox(.12,.12,14,def.neon,ox-8.9,4.3,0,1); gbox(.12,.12,14,def.neon,ox+8.9,4.3,0,1);
    rooms[key] = Rm; acts.push({room:Rm,x:ox,z:6.6,r:2,label:"Leave",run:()=>leave(Rm)}); return Rm;
  }
  const prop = (Rm,w,h,d,c,lx,lz,glow,sol) => {gbox(w,h,d,c,Rm.ox+lx,h/2,lz,glow);if(sol)solid.push([Rm.ox+lx-w/2,Rm.ox+lx+w/2,lz-d/2,lz+d/2])};
  const staff = (Rm,role,name,lx,lz) => (Rm.npc = mkNpc(role,name,Rm.ox+lx,lz,"stand",{still:true}));
  function enterRoom(Rm,out){st.out = out;room = Rm;st.x = Rm.spawn[0];st.z = Rm.spawn[1];st.face = 0;camYaw = 0;SFX.door();if(Rm.npc)react(Rm.npc,"greet",false,2400)}
  function leave(Rm){st.x = st.out[0];st.z = st.out[1];room = null;st.face = Math.PI;camYaw = Math.PI;SFX.door()}
  const door = (x,z,key,label,need) => {gbox(2.6,3.4,.25,0xffd36e,x,1.9,z+.15,1);acts.push({room:null,key,out:[x,z+2.4],x,z:z+1.9,r:2.2,label,run:()=>{if(need&&!inv[need]){say(you,"Members only. Maybe someone in town can get you a pass.",3200);return}enterRoom(rooms[key],[x,z+2.4])}})};
  const V = {
    arcade:venue("arcade",0,{theme:"arcade",floor:0x1a1030,wall:0x2a1a4a,neon:0xff4f9a}), shop:venue("shop",1,{theme:"shop",floor:0x3a3a4a,wall:0x4a4a5a,neon:0x3ac8ff}),
    casino:venue("casino",2,{theme:"casino",floor:0x4a1020,wall:0x2a0a18,neon:0xffd36e}), bar:venue("bar",3,{theme:"bar",floor:0x2a1a10,wall:0x3a2410,neon:0xff9a3c})
  };
  for(let i=0;i<4;i++){const lx = -6+i*4;prop(V.arcade,1.4,2.2,1,0x222244,lx,-7,0,true);gbox(1.1,.8,.06,[0xff4f9a,0x3ac8ff,0xffd36e,0x9a6bff][i],V.arcade.ox+lx,1.5,-6.45,1);acts.push({room:V.arcade,x:V.arcade.ox+lx,z:-5,r:1.8,label:"Play arcade games",run:()=>openMenu(arcadeMenu)})}
  mkNpc("local","Pip",V.arcade.ox,0,"stand");
  prop(V.shop,1.2,2.2,8,0x6a5a4a,-8,1,0,true); prop(V.shop,1.2,2.2,8,0x6a5a4a,8,1,0,true); prop(V.shop,6,1.1,1.2,0x8a6a4a,0,-4.6,0,true);
  for(let i=0;i<6;i++){gbox(.5,.5,.5,[0xff4f9a,0x3ac8ff,0xffd36e,0x6ad48a,0x9a6bff,0xff9a3c][i],V.shop.ox-7.6,1.5,-2+i*1.2,1);gbox(.5,.5,.5,[0xff9a3c,0x9a6bff,0x6ad48a,0xffd36e,0x3ac8ff,0xff4f9a][i],V.shop.ox+7.6,1.5,-2+i*1.2,1)}
  staff(V.shop,"clerk","Gus",0,-6); acts.push({room:V.shop,x:V.shop.ox,z:-3.2,r:2,label:"Browse the shop",run:()=>openMenu(shopMenu)});
  for(const z of [-4,0,4]){prop(V.casino,1.2,2,1,0x2a2a4a,7.8,z,0,true);gbox(.06,.8,.9,0xffd36e,V.casino.ox+7.2,1.5,z,1);acts.push({room:V.casino,x:V.casino.ox+6,z,r:1.8,label:"Play the slots",run:()=>openMenu(casinoMenu)})}
  prop(V.casino,4,.9,4,0x1a6a3a,0,-1,0,true); staff(V.casino,"dealer","Dealer Ivy",0,-4.2); acts.push({room:V.casino,x:V.casino.ox,z:2,r:2.2,label:"Play dice at the table",run:()=>openMenu(casinoMenu)}); mkNpc("local","Moe",V.casino.ox-5,3,"stand");
  prop(V.bar,12,1.1,1.2,0x5a3a1a,0,-6,0,true); for(let i=0;i<5;i++) gbox(.5,.7,.5,0x2a1a10,V.bar.ox-4+i*2,.35,-4.7);
  staff(V.bar,"barkeep","Mara",0,-7.3); prop(V.bar,1,2,1.2,0x3a1a4a,7.8,-2,0,true); gbox(.06,1.2,.8,0xff4f9a,V.bar.ox+7.25,1.3,-2,1);
  acts.push({room:V.bar,x:V.bar.ox,z:-4.2,r:2.5,label:"Order a drink",run:()=>openMenu(barMenu)},{room:V.bar,x:V.bar.ox+6,z:-2,r:1.8,label:"Use the jukebox",run:()=>openMenu(jukeMenu)});
  mkNpc("patron","Vic",V.bar.ox-4,2,"stand"); mkNpc("patron","Dot",V.bar.ox+3,3,"stand");
  { const [x,z] = ctr(4,2); door(x,z+9,"arcade","Enter the arcade") }
  { const [x,z] = ctr(1,3); tower(x,z,28,20,12,0x5a3a1a); sign("BAR","#ff9a3c",8,3,x,9,z+10.15); door(x,z+10,"bar","Enter the bar") }
  { const [x,z] = ctr(5,3); tower(x,z,30,22,22,0x4a1020); sign("CASINO","#ffd36e",14,3.5,x,17,z+11.15); door(x,z+11,"casino","Enter the casino","pass") }
  { const [x,z] = ctr(3,5); tower(x,z,26,18,9,0x2a4a5a); sign("SHOP","#3ac8ff",9,3,x,7,z+9.15); door(x,z+9,"shop","Enter the shop") }
  const mkHud = css => {const e=document.createElement("div");e.style.cssText = css+";position:fixed;pointer-events:none;display:none";document.body.appendChild(e);return e};
  const mon = mkHud("z-index:6;left:max(14px,env(safe-area-inset-left));top:calc(max(14px,env(safe-area-inset-top)) + 3em);font-size:.8rem;text-shadow:0 1px 6px #000");
  const ebar = mkHud("z-index:6;left:50%;transform:translateX(-50%);top:calc(max(14px,env(safe-area-inset-top)) + .4em);width:12em;font-size:.8rem;text-align:center"), ebn = document.createElement("div"), eb2 = document.createElement("div"), ef = document.createElement("div");
  eb2.style.cssText = "height:.5em;border-radius:4px;background:#0008;overflow:hidden"; ef.style.cssText = "height:100%;width:100%;background:#ff6a5a"; eb2.appendChild(ef); ebar.append(ebn,eb2);
  const fl = mkHud("z-index:7;inset:0;background:radial-gradient(circle,#ff000000 40%,#ff0000bb 100%);opacity:0"); fl.style.display = "block";

  /* ===== world 3: day and night, east district and river, marina, bikes, hotels, quests, airbase ===== */
  let gameH = 19, lastSky = -9, armor = false, sneak = false, gateOpen = false, alarm = 0, rented = false, tankCD = 0, gunCD = 0, qs = {}, aq = null, qp = {n:0,t:0};
  const hasTTS = typeof speechSynthesis!=="undefined"&&typeof SpeechSynthesisUtterance!=="undefined";
  const night = () => gameH>=22||gameH<6, cl = c => new T.Color(c), taken = {};
  const clockStr = () => {const h=gameH|0,m=(gameH-h)*60|0;return String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")};
  WP.pistol = [.05,.45,0x222230,0]; WP.rifle = [.05,.95,0x222230,0];
  SFX.shot = () => {const t=nowT();noise(t,.15,.6,800);tone("sawtooth",180,t,.1,.4,null,60)};

  // voices: every character gets its own stable voice; yours is chosen in Settings and only speaks in conversations
  const hashS = str => {let h2=0;for(const ch2 of str)h2 = (h2*31+ch2.charCodeAt(0))|0;return Math.abs(h2)};
  function speakLine(who,text,force){
    if(!hasTTS) return; if(who!==you&&Math.hypot(who.x-you.x,who.z-you.z)>20) return; if(!force&&speechSynthesis.speaking) return;
    const vs = speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang)), u = new SpeechSynthesisUtterance(text), hs2 = hashS(who.name||"x");
    if(who===you){const v=vs.find(v=>v.name===S().voice);if(v)u.voice = v;u.pitch = S().vp||1} else {if(vs.length)u.voice = vs[hs2%vs.length];u.pitch = .7+(hs2%9)/10;u.rate = .92+(hs2%5)/20}
    u.volume = S().vol; if(force) speechSynthesis.cancel(); speechSynthesis.speak(u);
  }

  // time of day: 30 real seconds per game hour, starting at dusk
  const KF = [[0,"#05030f","#140a30","#2a1850","#120a28",.3,.12],[6,"#1b2a5a","#d0709a","#ffb070","#9a5a7a",.7,.5],[12,"#2a6ad0","#7ab4ff","#d8ecff","#9ec6ee",1,1],[18,"#1b0b46","#c2328f","#ff7a5a","#d05a7a",.9,.85],[21,"#0a0620","#4a1a6a","#b04a6a","#40204a",.55,.3],[24,"#05030f","#140a30","#2a1850","#120a28",.3,.12]];
  function updSky(){
    const i = Math.max(0,KF.findIndex((k,j)=>j<KF.length-1&&gameH>=k[0]&&gameH<KF[j+1][0])), a = KF[i], b = KF[i+1], k = (gameH-a[0])/(b[0]-a[0]), mix = j => cl(a[j]).lerp(cl(b[j]),k);
    const g2 = sg.createLinearGradient(0,0,0,256); g2.addColorStop(0,mix(1).getStyle()); g2.addColorStop(.55,mix(2).getStyle()); g2.addColorStop(1,mix(3).getStyle());
    sg.fillStyle = g2; sg.fillRect(0,0,2,256); skTex.needsUpdate = true; scene.fog.color.copy(mix(4)); hemi.intensity = a[5]+(b[5]-a[5])*k; sun.intensity = a[6]+(b[6]-a[6])*k;
  }

  // where you can walk: the city, the east district, the airbase and the pier (everything else is sea)
  const AREAS = [[-255,255,-255,255],[255,612,-255,255],[-640,-255,-190,190],[-142,-128,250,345]];
  function limit(o){
    if(AREAS.some(a=>o.x>=a[0]&&o.x<=a[1]&&o.z>=a[2]&&o.z<=a[3])) return;
    let bb = null, bd = 1e9; for(const a of AREAS){const cx=clamp(o.x,a[0],a[1]),cz=clamp(o.z,a[2],a[3]),dd=Math.hypot(cx-o.x,cz-o.z);if(dd<bd){bd = dd;bb = [cx,cz]}} o.x = bb[0]; o.z = bb[1];
  }
  const landAt = (x,z) => (Math.abs(x)<262&&Math.abs(z)<262)||(x>=262&&x<=616&&Math.abs(z)<262&&!(x>398&&x<442))||(x>=-644&&x<=-262&&Math.abs(z)<194)||(x>=-142&&x<=-128&&z>=250&&z<=345);

  // east district with a river, two bridges, hotels and a hospital
  const EXs = [300,370,480,550], EZs = [-210,-140,-70,0,70,140,210], EL = {"300,-70":1,"300,70":1,"480,-70":1,"370,0":1,"480,70":1};
  const genBlock = (cx,cz) => {if(r()<.2)tower(cx,cz,34,34,40+r()*50,PAL[r()*5|0],1);else [[-14,-14],[14,-14],[-14,14],[14,14]].forEach(([ox,oz])=>{if(r()>.2)tower(cx+ox,cz+oz,14+r()*10,14+r()*10,12+r()*40,PAL[r()*5|0],1)})};
  { const gm = new T.MeshLambertMaterial({color:0x1a1124});
    [[326.5,143],[531,178]].forEach(([x,w])=>{const m=new T.Mesh(new T.PlaneGeometry(w,530),gm);m.rotation.x = -Math.PI/2;m.position.set(x,0,0);m.receiveShadow = true;scene.add(m)});
    const rv = new T.Mesh(new T.PlaneGeometry(44,540),new T.MeshLambertMaterial({color:0x1f6a8a})); rv.rotation.x = -Math.PI/2; rv.position.set(420,-.55,0); scene.add(rv);
    solid.push([398,442,-265,-41],[398,442,-29,99],[398,442,111,265]);
    const es = new T.InstancedMesh(new T.BoxGeometry(56,.15,56),new T.MeshLambertMaterial({color:0x3b2a5c}),28); es.receiveShadow = true;
    EXs.forEach((x,i)=>EZs.forEach((z,j)=>{es.setMatrixAt(i*7+j,m4.makeTranslation(x,.075,z));if(!EL[x+","+z]&&r()<.5)genBlock(x,z)})); scene.add(es);
  }
  [-35,105].forEach(z=>{gbox(46,.5,12,0x3a3446,420,-.1,z);[-5.8,5.8].forEach(o=>gbox(46,1,.3,0x6a6a7a,420,.6,z+o))});
  { const x = 300, z = -70; tower(x,z,30,22,34,0x6a3a5a,1); sign("TIDE HOTEL","#ff9a3c",16,3.5,x,28,z+11.15); door(x,z+11,"hotel1","Enter the hotel") }
  { const x = 480, z = -70; tower(x,z,26,20,26,0x3a5a6a,1); sign("RIVERSIDE INN","#6ad48a",16,3.5,x,22,z+10.15); door(x,z+10,"hotel2","Enter the inn") }
  { const x = 300, z = 70; tower(x,z,30,20,18,0xdde6f0,1); gbox(6,1.6,.3,0xe04040,x,14,z+10.2,1); gbox(1.6,6,.3,0xe04040,x,14,z+10.2,1); sign("HOSPITAL","#ff6a6a",14,3,x,8,z+10.15); door(x,z+10,"hospital","Enter the hospital") }
  tower(370,0,34,34,95,0x4a3a6a,1); { const x = 480, z = 70; tower(x,z,36,24,9,0x6a4a2a,1); sign("MARKET","#ffd36e",12,3,x,7,z+12.15) }

  // sleep, heal and quest menus
  function sleepNow(){gameH = 7;you.hp = 100;drunk = 0;rented = false;SFX.win();updSky();return "You sleep until 07:00 and feel great."}
  const hotelMenu = () => ({title:"Hotel",note:rented?"Your room is paid for. You can sleep.":"A room is $40 a night.",rows:[["Rent a room   $40",()=>{if(rented)return "You already have a room.";if(money<40)return "Not enough cash.";money -= 40;rented = true;SFX.coin();return "Room rented."}],["Go up and sleep until morning",()=>rented?sleepNow():"Rent a room first."]]});
  const hospitalMenu = () => ({title:"Hospital",rows:[["Full treatment   $20",()=>{if(money<20)return "Not enough cash.";money -= 20;you.hp = 100;SFX.win();return "You're good as new."}]]});
  const hotelV = (key,ix,name,neon) => {
    const Rm = venue(key,ix,{theme:"casino",floor:0x3a2a3a,wall:0x4a3a4a,neon}); prop(Rm,6,1.1,1.2,0x6a4a3a,0,-4.6,0,true); staff(Rm,"concierge",name,0,-6);
    Rm.beds = [[-7.4,-3],[-7.4,0],[-7.4,3],[7.4,-3],[7.4,0],[7.4,3]].map(([a,b])=>[Rm.ox+a,b]); Rm.nb = 0; Rm.beds.forEach(([bx3,bz3])=>gbox(3.4,.3,2,0xe8e0d8,bx3,.15,bz3));
    acts.push({room:Rm,x:Rm.ox,z:-3,r:2.2,label:"Talk to the front desk",run:()=>openMenu(hotelMenu)}); return Rm;
  };
  hotelV("hotel1",4,"Concierge Pat",0xff9a3c); hotelV("hotel2",5,"Concierge Lin",0x6ad48a);
  { const Rm = venue("hospital",6,{theme:"shop",floor:0xdde6f0,wall:0xc8d4e0,neon:0xe04040}); prop(Rm,6,1.1,1.2,0xe8eef4,0,-4.6,0,true); staff(Rm,"nurse","Nurse Kim",0,-6); acts.push({room:Rm,x:Rm.ox,z:-3,r:2.2,label:"Get treated",run:()=>openMenu(hospitalMenu)}) }
  mkNpc("hale","Mr. Hale",rooms.hotel1.ox+4,-1,"stand",{still:true});

  // vehicles: bikes, boats, water skis, tanks and a fighter jet
  const bxm = (w,h,d,c,x,y,z,p) => {const m=new T.Mesh(new T.BoxGeometry(w,h,d),M(c));m.position.set(x,y,z);p.add(m);return m};
  const done = (g,body) => {g.userData.body = body;scene.add(shade(g));return g};
  const modelBoat = col => {const g = new T.Group(), hull = bxm(2.2,.8,5,col,0,.4,0,g);bxm(1.6,.9,1.8,0xe8e8f0,0,1.1,.6,g);return done(g,hull)};
  const modelSki = col => {const g = new T.Group();return done(g,bxm(.5,.12,2.2,col,0,.1,0,g))};
  const modelBike = col => {const g = new T.Group(), f = bxm(.12,.12,1.3,col,0,.7,0,g);[-.8,.8].forEach(z=>{const w=new T.Mesh(wheelGeo,wheelMat);w.scale.set(.8,.8,.8);w.position.set(0,.38,z);g.add(w)});bxm(.8,.08,.08,0x888899,0,1.15,-.7,g);return done(g,f)};
  const modelTank = () => {const g = new T.Group(), hull = bxm(3,1,6,0x4a5a3a,0,.9,0,g);bxm(.8,.7,6.2,0x2a2a2a,-1.55,.5,0,g);bxm(.8,.7,6.2,0x2a2a2a,1.55,.5,0,g);bxm(2.1,.8,2.6,0x4a5a3a,0,1.7,.2,g);bxm(.3,.3,3.4,0x333333,0,1.75,-2.3,g);return done(g,hull)};
  const modelJet = () => {const g = new T.Group(), f = bxm(1.4,1.2,10,0x6a7a8a,0,1,0,g);bxm(9,.2,3,0x5a6a7a,0,1,.8,g);bxm(3.5,.2,1.6,0x5a6a7a,0,1.1,4.2,g);bxm(.2,1.6,1.4,0x5a6a7a,0,1.9,4.3,g);bxm(.9,.6,2.2,0x223344,0,1.8,-1.6,g);g.rotation.order = "YXZ";return done(g,f)};
  const mkV = (kind,g,x,z,h,col) => {const c = mkC(g,col,x,z,h);c.kind = kind;c.y = 0;c.pit = 0;c.bank = 0;c.air = false;cars.push(c);place(c);return c};
  anims.push(t=>cars.forEach(c=>{if(c.kind==="boat"||c.kind==="ski")c.g.position.y = -.25+Math.sin(t*1.7+c.x*.07)*.1}));
  mkV("boat",modelBoat(0xe04a4a),-150,275,Math.PI,0xe04a4a); mkV("boat",modelBoat(0x3a8ae0),-120,290,Math.PI,0x3a8ae0); mkV("ski",modelSki(0xffb03a),-150,312,Math.PI,0xffb03a); mkV("ski",modelSki(0x3ac8ff),-120,326,Math.PI,0x3ac8ff);
  mkV("boat",modelBoat(0x6ad48a),420,-120,0,0x6ad48a); mkV("ski",modelSki(0xff4f9a),420,40,Math.PI,0xff4f9a);
  [[-22,6],[24,14],[-36,-80],[36,62],[292,-40],[470,30],[-272,10]].forEach(([x,z],i)=>mkV("bike",modelBike([0xff4f9a,0x3ac8ff,0xffd36e,0x9a6bff][i%4]),x,z,r()*6.28,0x3ac8ff));
  { // pier and buoys
    gbox(14,.4,95,0x6a5a4a,-135,.1,297); for(let z=262;z<=340;z+=13)[-141,-129].forEach(x=>gbox(.6,2,.6,0x4a3a2a,x,.9,z));
    mkNpc("dock","Sam",-135,256,"stand",{still:true});
    const BU = []; for(let i=0;i<34;i++) BU.push([(r()-.5)*480,300+r()*260]); for(let i=0;i<8;i++) BU.push([420,-230+i*60]);
    const bI = new T.InstancedMesh(new T.SphereGeometry(.7,8,6),new T.MeshLambertMaterial({color:0xe04a4a}),BU.length), bL = new T.InstancedMesh(new T.SphereGeometry(.25,6,4),new T.MeshBasicMaterial({color:0xffe08a}),BU.length);
    BU.forEach(([x,z],i)=>{bI.setMatrixAt(i,m4.makeTranslation(x,-.2,z));bL.setMatrixAt(i,m4.makeTranslation(x,.65,z))}); scene.add(bI,bL);
  }
  const COURSE = [[-60,340],[50,390],[-30,440],[100,480],[-10,530]];
  COURSE.forEach(([x,z],i)=>{const m=new T.Mesh(new T.SphereGeometry(1.4,10,8),new T.MeshBasicMaterial({color:0xff9a3c}));m.position.set(x,.2,z);scene.add(m);anims.push(t=>m.material.color.setHSL(.08,1,.5+.2*Math.sin(t*3+i)))});
  function driveX(c,mx,my,dt){
    const k = c.kind; if(k==="jet") return driveJet(c,mx,my,dt);
    const [ac2,mv,tr] = {bike:[8,13,1.8],boat:[11,24,1.1],ski:[14,20,1.6],tank:[5,9,.9]}[k], wet = k==="boat"||k==="ski";
    c.v += my*ac2*dt; c.v *= Math.max(0,1-(wet?.35:.9)*dt); if(Math.abs(my)<.05) c.v *= Math.max(0,1-(wet?.5:1.5)*dt);
    c.v = clamp(c.v,-mv*.3,mv); c.h += mx*dt*tr*clamp(c.v/3,-1,1);
    const nx = c.x+Math.sin(c.h)*c.v*dt, nz = c.z-Math.cos(c.h)*c.v*dt;
    if(wet){if(landAt(nx,nz))c.v *= -.3; else {c.x = nx;c.z = nz}} else {c.x = nx;c.z = nz;if(carHit(c)){const a=Math.abs(c.v);if(a>3)camShake = Math.max(camShake,Math.min(.6,a*.03));c.v *= -.25}}
    place(c); if(k==="bike"||k==="ski"){pl.position.set(c.x,k==="ski"?.1:.5,c.z);pl.rotation.y = -c.h;anim(P,dt,"idle",0)}
  }
  const RW = [-632,-312,113,147], onRW = (x,z) => x>RW[0]&&x<RW[1]&&z>RW[2]&&z<RW[3];
  function crashJet(c){c.y = 0;c.g.position.y = 0;boom(c)}
  function driveJet(c,mx,my,dt){ // hold W to roll and climb, A/D to turn, Shift boosts, Q brakes; land on the runway
    const gr = c.y<.4, tv = keys.has("KeyQ") ? 0 : gr ? (my>.05?62:0) : (keys.has("ShiftLeft")||keys.has("ShiftRight")?105:62);
    c.v += (tv-c.v)*Math.min(1,dt*(gr?.6:.8)); c.h += mx*dt*(gr?.6*clamp(c.v/12,0,1):.9); c.bank += (-mx*.75-c.bank)*Math.min(1,dt*3);
    if((!gr&&c.v>34)||(gr&&c.v>40)){c.pit += (my*.9-(Math.abs(my)<.05?c.pit*.6:0))*dt;c.pit = clamp(c.pit,-.9,.9)} else if(gr) c.pit *= .85;
    c.x += Math.sin(c.h)*Math.cos(c.pit)*c.v*dt; c.z -= Math.cos(c.h)*Math.cos(c.pit)*c.v*dt; c.y += Math.sin(c.pit)*c.v*dt;
    if(!gr&&c.v<34) c.y -= (34-c.v)*.5*dt; c.y = Math.min(c.y,420);
    if(c.y<=0){
      if(c.air&&(!onRW(c.x,c.z)||Math.abs(c.pit)>.3||c.v>95)){crashJet(c);return}
      c.y = 0; c.air = false; if(c.pit<0) c.pit = 0; if(carHit(c)) c.v *= -.2;
    } else {
      if(c.y>3) c.air = true;
      if(c.y<130) for(const q of solid) if(c.x>q[0]&&c.x<q[1]&&c.z>q[2]&&c.z<q[3]&&c.y<(q[4]||6)+1){crashJet(c);return}
    }
    c.g.position.set(c.x,c.y+.02,c.z); c.g.rotation.set(c.pit,-c.h,c.bank);
  }

  // guns, tank cannon, explosions
  const GUNS = {pistol:{d:24,rate:.4,range:75,sp:.03},rifle:{d:30,rate:.13,range:110,sp:.05}};
  function rayT(x,z,dx,dz,max){ // distance to the first wall or building along a ray
    let best = max;
    for(const q of solid){
      if(q[4]!==undefined&&q[4]<2.5) continue; let t0 = 0, t1 = best, ok = true;
      for(const [o,d,lo,hi] of [[x,dx,q[0],q[1]],[z,dz,q[2],q[3]]]){
        if(Math.abs(d)<1e-6){if(o<lo||o>hi){ok = false;break}} else {let u=(lo-o)/d,v=(hi-o)/d;if(u>v){const w2=u;u = v;v = w2}t0 = Math.max(t0,u);t1 = Math.min(t1,v);if(t0>t1){ok = false;break}}
      }
      if(ok&&t0>.01&&t0<best) best = t0;
    }
    return best;
  }
  function shootRay(sx,sz,dx,dz,range,dm,src){
    const l = Math.hypot(dx,dz)||1; dx /= l; dz /= l; let hitD = rayT(sx,sz,dx,dz,range), hitN = null, hitYou = false;
    const along = (x,z) => (x-sx)*dx+(z-sz)*dz, perp = (x,z) => Math.abs((x-sx)*dz-(z-sz)*dx);
    if(!room) npcs.forEach(n=>{if(n===src||n.gone||n.down>0)return;const a=along(n.x,n.z);if(a>.5&&a<hitD&&perp(n.x,n.z)<.7){hitD = a;hitN = n}});
    const py = st.veh||st; if(src!==you){const a=along(py.x,py.z);if(a>.5&&a<hitD&&perp(py.x,py.z)<(st.veh?1.6:.8)){hitD = a;hitYou = true;hitN = null}}
    if(hitN) hitNpc(hitN,dm,dx,dz); else if(hitYou){if(st.veh)dmg(st.veh,dm*.6,st.veh.x,st.veh.z);else hurtPlayer(dm*.45)}
    for(let i=1;i<=5;i++) emit("spark",sx+dx*hitD*i/5,1.3,sz+dz*hitD*i/5); emit("spark",sx+dx*hitD,1.1,sz+dz*hitD); SFX.shot();
  }
  function fireGun(){
    if(gunCD>0) return; const G = GUNS[wp]; if(!inv.ammo){say(you,"Out of ammo.",1500);SFX.click();gunCD = .4;return}
    inv.ammo--; gunCD = G.rate; st.face = camYaw; punchT = .2;
    shootRay(st.x,st.z,Math.sin(camYaw)+(Math.random()-.5)*G.sp*2,-Math.cos(camYaw)+(Math.random()-.5)*G.sp*2,G.range,G.d,you);
    npcs.forEach(n=>{if(!n.sol&&!n.gone&&!n.fightT&&Math.hypot(n.x-st.x,n.z-st.z)<28)n.flee = Math.max(n.flee,5)}); // gunfire scares people
    if(npcs.some(n=>n.sol&&Math.hypot(n.x-st.x,n.z-st.z)<70)) alertAll(25);
  }
  function explode(x,z,rad,dm){
    SFX.boom(); camShake = Math.max(camShake,.6); for(let i=0;i<14;i++){emit("fire",x,1,z);emit("smoke",x,1.5,z)}
    cars.forEach(o=>{const d=Math.hypot(o.x-x,o.z-z);if(d<rad&&!o.wreck)dmg(o,dm*(1-d/rad)+10,o.x,o.z)});
    npcs.forEach(n=>{const d=Math.hypot(n.x-x,n.z-z);if(d<rad&&!n.gone&&n.down<=0)hitNpc(n,60*(1-d/rad)+10,(n.x-x)/(d||1),(n.z-z)/(d||1))});
    if(!st.veh&&Math.hypot(st.x-x,st.z-z)<rad) hurtPlayer(25);
  }
  function fireTank(){
    const c = st.veh; if(tankCD>0) return; tankCD = 1.5; const dx = Math.sin(c.h), dz = -Math.cos(c.h); let best = rayT(c.x,c.z,dx,dz,80);
    const hit = (x,z,rad) => {const px=x-c.x,pz=z-c.z,a=px*dx+pz*dz;if(a>4&&a<best&&Math.abs(px*dz-pz*dx)<rad)best = a};
    cars.forEach(o=>{if(o!==c&&!o.wreck)hit(o.x,o.z,3)}); npcs.forEach(n=>{if(!n.gone&&n.down<=0)hit(n.x,n.z,1.8)});
    explode(c.x+dx*best,c.z+dz*best,10,70); if(npcs.some(n=>n.sol&&Math.hypot(n.x-c.x,n.z-c.z)<120)) alertAll(30);
  }

  // the secret airbase: fenced compound, locked gate, guards, buildings with loot, hangar with a jet, runway, tanks
  const wall = (x0,x1,z0,z1,h) => {gbox(x1-x0,h,z1-z0,0x6a6a72,(x0+x1)/2,h/2,(z0+z1)/2);solid.push([x0,x1,z0,z1,h])};
  const gate = gbox(.6,3.2,12,0x3a4a3a,-300,1.6,0), gs = [-300.3,-299.7,-6,6,3.2]; solid.push(gs);
  function openGate(o){gateOpen = o;gate.visible = !o;if(o){gs[0] = gs[1] = gs[2] = gs[3] = 1e6}else{gs[0] = -300.3;gs[1] = -299.7;gs[2] = -6;gs[3] = 6}}
  { const gm = new T.Mesh(new T.PlaneGeometry(385,380),new T.MeshLambertMaterial({color:0x2a3326})); gm.rotation.x = -Math.PI/2; gm.position.set(-447.5,0,0); gm.receiveShadow = true; scene.add(gm);
    const rw = new T.Mesh(new T.PlaneGeometry(320,34),new T.MeshLambertMaterial({color:0x1a1a22})); rw.rotation.x = -Math.PI/2; rw.position.set(-472,.03,130); scene.add(rw);
    for(let x=-620;x<-320;x+=24) gbox(10,.02,.6,0xf2f2f2,x,.06,130);
    wall(-640,-300,-170.3,-169.7,3); wall(-640,-300,169.7,170.3,3); wall(-640.3,-639.7,-170,170,3); wall(-300.3,-299.7,-170,-6,3); wall(-300.3,-299.7,6,170,3);
    [[-636,-166],[-304,-166],[-636,166],[-304,166]].forEach(([x,z])=>{gbox(6,10,6,0x5a5a62,x,5,z);solid.push([x-3,x+3,z-3,z+3,10])});
    gbox(64,.1,44,0x3a3a42,-540,.04,70); gbox(64,16,.6,0x5a5a62,-540,8,48); gbox(.6,16,44,0x5a5a62,-572,8,70); gbox(.6,16,44,0x5a5a62,-508,8,70); gbox(64,.6,44,0x4a4a52,-540,16.3,70).castShadow = true;
    solid.push([-572,-508,47.7,48.3,16],[-572.3,-571.7,48,92,16],[-508.3,-507.7,48,92,16]);
    tower(-330,100,8,8,26,0x5a5a62,1);
  }
  acts.push({room:null,x:-291,z:0,r:3.5,label:"Use the gate keypad",run:()=>{if(gateOpen){say(you,"The gate is already open.",2000);return}if(!inv.basekey){say(you,"Locked. The keypad wants a key card.",3200);return}openGate(true);say(you,"The gate hums open. Stay quiet.",3200)}});
  const lootAct = (Rm,lx,lz,id,label,fn) => acts.push({room:Rm,x:Rm.ox+lx,z:lz,r:1.8,label,run:()=>{if(taken[id]){say(you,"Nothing left here.",2000);return}taken[id] = 1;fn();SFX.coin()}});
  const baseV = (key,ix,x,z,w,d,label,theme) => {tower(x,z,w,d,8,0x4a5a4a,1);door(x,z+d/2,key,label);return venue(key,ix,{theme,floor:0x2a2a2a,wall:0x3a4a3a,neon:0xe04040})};
  { const A = baseV("armory",7,-450,-120,22,18,"Enter the armory","base"); [-5,-1,3,7].forEach(lx=>prop(A,3,2,1,0x333344,lx,-7,0,true));
    lootAct(A,-5,-5,"pistol","Take a pistol",()=>{inv.pistol++;say(you,"Got a pistol.",2000)}); lootAct(A,-1,-5,"rifle","Take a rifle",()=>{inv.rifle++;say(you,"Got a rifle.",2000)});
    lootAct(A,3,-5,"ammo","Take ammo",()=>{inv.ammo += 40;say(you,"Got 40 rounds.",2000)}); lootAct(A,7,-5,"vest","Take body armor",()=>{inv.vest++;say(you,"Got a vest.",2000)}) }
  { const Bk = baseV("barracks",8,-590,-120,30,18,"Enter the barracks","base"); [-6,-2,2,6].forEach(lx=>gbox(3.4,.3,2,0x6a6a5a,Bk.ox+lx,.15,-6));
    acts.push({room:Bk,x:Bk.ox,z:-4,r:2.2,label:"Sleep in a bunk",run:()=>say(you,sleepNow(),3500)}); lootAct(Bk,6,-4,"locker","Search a locker",()=>{money += 150;inv.medkit++;say(you,"Found $150 and a medkit.",2500)}) }
  { const H = baseV("hq",9,-380,-120,26,20,"Enter HQ","base"); prop(H,8,1.1,2,0x4a4a4a,0,-5,0,true);
    lootAct(H,-3,-3,"files","Read the files",()=>say(you,"Patrol routes and flight logs. The jet in the hangar is fuelled.",4000)); lootAct(H,3,-3,"safe","Open the desk safe",()=>{money += 300;say(you,"Found $300.",2500)}) }
  { const Ms = baseV("mess",10,-520,-120,24,18,"Enter the mess hall","shop"); prop(Ms,10,1,3,0x6a5a4a,0,-4,0,true);
    lootAct(Ms,-3,-2,"meal","Eat a hot meal",()=>{you.hp = 100;say(you,"A hot meal. Health restored.",2500)}); lootAct(Ms,3,-2,"drinks","Grab some drinks",()=>{inv.drink += 2;say(you,"Got 2 energy drinks.",2500)}) }
  const jet = mkV("jet",modelJet(),-540,80,Math.PI,0x6a7a8a);
  [-400,-400,-400].forEach((x,i)=>mkV("tank",modelTank(),x,50+i*25,Math.PI/2,0x4a5a3a));
  const SSTY = () => ({skin:rnd(SKINS),shirt:0x4a5a3a,pants:0x3a4a2a,hair:0x2a3a1a,hs:0,sl:1,sh:0,sk:0,w:1,ht:1.04,bl:0});
  const mkSol = (x,z,pts,face) => {const n = mkNpc("soldier","Soldier",x,z,"stand",{sol:true,sty:SSTY(),pts,pi:0,pause:0,alert:0,cd:0,face:face||0,hp:70});setWeapon("rifle",n.h);return n};
  mkSol(-296,-10,null,Math.PI/2); mkSol(-296,10,null,Math.PI/2); mkSol(-312,-160,null,-Math.PI/2); mkSol(-628,160,null,Math.PI/2);
  mkSol(-350,-90,[[-350,-90],[-620,-90],[-620,-30],[-350,-30]]); mkSol(-360,150,[[-360,150],[-620,150],[-620,100],[-360,100]]); mkSol(-330,20,[[-330,20],[-330,160],[-420,160],[-420,20]]); mkSol(-480,0,[[-480,0],[-600,0],[-600,40],[-480,40]]);
  const alertAll = t => {alarm = Math.max(alarm,t);const px = st.veh?st.veh.x:st.x, pz = st.veh?st.veh.z:st.z;npcs.forEach(o=>{if(o.sol&&o.down<=0){o.alert = Math.max(o.alert,t);o.lx = px;o.lz = pz}})};
  function solAI(n,dt,d,toP,kf){ // patrol; spot you inside a vision cone (small when you sneak); alert everyone; shoot
    n.cd -= dt; n.alert = Math.max(0,n.alert-dt); let mode = "idle", spd = 0;
    const px = st.veh?st.veh.x:st.x, pz = st.veh?st.veh.z:st.z, dx = px-n.x, dz = pz-n.z; let sees = false;
    if(!room&&d<60){
      const R2 = st.veh?45:sneak?9:keys.has("ShiftLeft")?34:24, ang = Math.abs((((Math.atan2(dx,-dz)-n.face)%(2*Math.PI))+3*Math.PI)%(2*Math.PI)-Math.PI);
      if(d<R2&&(ang<1||n.alert>0)&&rayT(n.x,n.z,dx/d,dz/d,d)>=d-.6) sees = true;
    }
    if(sees){if(n.alert<=0)say(n,pick(["Intruder!","Stop right there!","Hey! Freeze!"]),2500,true);alertAll(25)}
    if(n.alert>0){
      if(sees){
        n.face = lerpA(n.face,toP,kf);
        if(d>15){n.x += Math.sin(toP)*3.4*dt;n.z -= Math.cos(toP)*3.4*dt;mode = "run";spd = 3.4} else mode = "angry";
        if(n.cd<=0){n.cd = .8+Math.random()*.5;const e = .1+d*.003;shootRay(n.x,n.z,dx/d+(Math.random()-.5)*e*2,dz/d+(Math.random()-.5)*e*2,65,14,n)}
      } else if(n.lx!==undefined){const lx=n.lx-n.x,lz=n.lz-n.z,ld=Math.hypot(lx,lz);if(ld>2){n.x += lx/ld*3*dt;n.z += lz/ld*3*dt;n.face = lerpA(n.face,Math.atan2(lx,-lz),kf);mode = "run";spd = 3}}
      collide(n,.4);
    } else if(n.pts){
      const w = n.pts[n.pi], wx = w[0]-n.x, wz = w[1]-n.z, wd = Math.hypot(wx,wz);
      if(n.pause>0) n.pause -= dt; else if(wd<1.5){n.pi = (n.pi+1)%n.pts.length;n.pause = 1+Math.random()*2}
      else {n.x += wx/wd*1.6*dt;n.z += wz/wd*1.6*dt;n.face = lerpA(n.face,Math.atan2(wx,-wz),kf);mode = "walk";spd = 1.6;collide(n,.4)}
    }
    return [mode,spd];
  }
  const themeAt = () => (st.x<-262&&st.x>-700) ? "base" : "city";

  // everyday life: people visit places by day, hotel guests sleep at night, everyone else goes home
  const doorOf = key => acts.find(a=>!a.room&&a.key===key);
  function enterV(n,a,sleep){
    const R2 = rooms[a.key]; n.inside = R2; n.sleeper = !!sleep; n.go = null; n.mode = "stand"; n.stay = 40+Math.random()*80; n.sleepP = false;
    if(sleep&&R2.beds){const b2=R2.beds[R2.nb++%R2.beds.length];n.x = b2[0];n.z = b2[1];n.sleepP = true} else {n.x = R2.ox+(Math.random()-.5)*8;n.z = (Math.random()-.5)*4}
    n.hx = n.tx = n.x; n.hz = n.tz = n.z;
  }
  function exitV(n){const a = doorOf(n.inside.key);n.inside = null;n.sleeper = false;n.sleepP = false;n.x = a.out[0];n.z = a.out[1];n.mode = n.base;n.go = {x:a.out[0],z:n.cz+PER,cb:()=>{n.go = null;snapRing(n)}}}
  function lifeTick(n,dt){
    if(n.sol||n.fightT>0||n.flee>0||n.madT>0||n.down>0||n.mode==="talk") return; const nt = night();
    if(n.inside){n.stay -= dt;if(n.stay<=0&&!(n.sleeper&&nt))exitV(n);return}
    if(n.goHome){if(!nt){n.goHome = false;n.gone = false}return}
    if(n.base!=="walk"||n.go||n.gone) return;
    const side = n.cz!==undefined&&Math.abs(n.z-(n.cz+PER))<1.2;
    if(nt){
      if(n.hotel&&side&&Math.abs(n.x-n.hotel.x)<14) n.go = {x:n.hotel.x,z:n.hotel.z,cb:()=>enterV(n,n.hotel,true)};
      else if(!n.hotel&&(gameH>=23||gameH<5)){n.gone = true;n.goHome = true}
      return;
    }
    n.vt = (n.vt ?? 20+Math.random()*60) - dt;
    if(n.vt<=0&&n.fav&&side&&Math.abs(n.x-n.fav.x)<14){n.vt = 90+Math.random()*120;n.go = {x:n.fav.x,z:n.fav.z,cb:()=>enterV(n,n.fav,false)}}
  }
  { const DB = [["arcade",4,2],["bar",1,3],["casino",5,3],["shop",3,5]];
    npcs.filter(n=>n.role==="local"&&n.base==="walk"&&n.cx!==undefined).slice(0,8).forEach((n,i)=>{const [k,bi,bj]=DB[i%4];[n.cx,n.cz] = ctr(bi,bj);n.fav = doorOf(k);snapRing(n)});
    const EB = [[300,-70,"hotel1"],[480,-70,"hotel2"],[300,70,"hospital"],[370,0,null],[480,70,null]];
    for(let i=0;i<10;i++){const [bx2,bz2,key] = EB[i%5], n = mkNpc("local",NAMES[(i+5)%16],0,0,"walk",{cx:bx2,cz:bz2,s:r()*LEN,dir:i%2?1:-1,spd:1.5+r()*.8});[n.x,n.z] = ring(bx2,bz2,n.s);if(key){n.fav = doorOf(key);if(key!=="hospital")n.hotel = n.fav}}
  }

  // quests
  const QD = {
    fries:{t:"Fry delivery",giver:"Lou",obj:()=>"Bring the fries to Gus in the shop.",reward:"$60"},
    crates:{t:"Crate hunt",giver:"Ray",obj:()=>`Find the missing crates (${qp.n}/3), then report back to Ray at the bank.`,reward:"$120 and a casino pass"},
    buoys:{t:"Buoy run",giver:"Sam",obj:()=>`Take a boat or skis through buoy ${Math.min(5,qp.n+1)} of 5. ${Math.ceil(qp.t)}s left.`,reward:"$150"},
    courier:{t:"Bike courier",giver:"Dee",obj:()=>`Get the parcel to the hospital in ${Math.ceil(qp.t)}s.`,reward:"$100"},
    contractor:{t:"The contractor's key",giver:"Vic",obj:()=>"Deliver the envelope to Mr. Hale at the Tide Hotel.",reward:"$50 and a key card for the airbase gate"}
  };
  const crates = [[-105,-20],[35,-105],[-35,105]].map(([x,z])=>{const m=new T.Mesh(new T.BoxGeometry(1.4,1.4,1.4),M(0xffb03a));m.position.set(x,.85,z);m.visible = false;scene.add(m);return {x,z,m,got:false}});
  const qBeam = new T.Mesh(new T.CylinderGeometry(1.4,1.4,90,10),new T.MeshBasicMaterial({color:0xffe08a,transparent:true,opacity:.3,blending:T.AdditiveBlending,depthWrite:false})); qBeam.visible = false; scene.add(qBeam);
  const dist2 = (x,z) => Math.hypot((st.veh?st.veh.x:st.x)-x,(st.veh?st.veh.z:st.z)-z);
  function qDone(id){
    ({fries:()=>{money += 60},crates:()=>{money += 120;inv.pass = 1},buoys:()=>{money += 150},courier:()=>{money += 100},contractor:()=>{money += 50;inv.basekey = 1}})[id]();
    qs[id] = "done"; if(aq===id) aq = null; crates.forEach(c=>{c.m.visible = false}); SFX.win(); say(you,`Quest complete: ${QD[id].t}. Reward: ${QD[id].reward}.`,5000);
  }
  function questTick(dt){
    if(!aq||room) return;
    if(aq==="crates") crates.forEach(c=>{if(!c.got&&dist2(c.x,c.z)<3){c.got = true;c.m.visible = false;qp.n++;SFX.coin()}});
    else if(aq==="buoys"){
      qp.t -= dt; const c = st.veh, tg = COURSE[qp.n];
      if(tg&&c&&(c.kind==="boat"||c.kind==="ski")&&dist2(tg[0],tg[1])<7){qp.n++;SFX.coin();if(qp.n>=5){qDone("buoys");return}}
      if(qp.t<=0){say(you,"Out of time on the buoy run.",3000);aq = null;qs.buoys = undefined}
    } else if(aq==="courier"){
      qp.t -= dt; const d = doorOf("hospital");
      if(inv.parcel&&dist2(d.x,d.z)<5){inv.parcel = 0;qDone("courier");return}
      if(qp.t<=0){inv.parcel = 0;say(you,"The parcel is late. Job's off.",3000);aq = null;qs.courier = undefined}
    }
  }
  function qTarget(){
    if(!aq) return null;
    if(aq==="fries"){const d = doorOf("shop");return [d.x,d.z]}
    if(aq==="crates"){const c = crates.find(c=>!c.got);if(c)return [c.x,c.z];const ry = npcs.find(n=>n.name==="Guard Ray");return [ry.x,ry.z]}
    if(aq==="buoys") return COURSE[Math.min(qp.n,4)];
    if(aq==="courier"){const d = doorOf("hospital");return [d.x,d.z]}
    const d = doorOf("hotel1"); return [d.x,d.z];
  }
  function questAct(a,n){
    const [kind,id] = a.split(":"), Q2 = QD[id];
    if(kind==="turn"){
      if(aq===id&&((id==="fries"&&inv.fries)||(id==="contractor"&&inv.envelope))){inv.fries = 0;inv.envelope = 0;say(n,id==="fries"?"Fresh fries, perfect. Here's your pay.":"This is what I needed. Here's the key card.",3500);qDone(id)}
      else say(n,"I'm not expecting anything from you.",2500);
      return;
    }
    if(!n.name.includes(Q2.giver)){say(n,"I don't have any work for you.",2500);return}
    if(qs[id]==="done"){say(n,"Thanks again, that was a big help.",3000);return}
    if(aq===id){if(id==="crates"&&qp.n>=3){say(n,"You found them all! Nice work.",3000);qDone(id)} else say(n,"Still on it? "+Q2.obj(),4000);return}
    if(aq){say(n,"Finish your current job first.",2500);return}
    if(id==="contractor"&&qs.crates!=="done"){say(n,"I only trust people Ray at the bank vouches for.",3500);return}
    aq = id; qs[id] = "active"; qp = {n:0,t:id==="buoys"?100:id==="courier"?120:0};
    if(id==="fries") inv.fries = 1; if(id==="courier") inv.parcel = 1; if(id==="contractor") inv.envelope = 1;
    if(id==="crates") crates.forEach(c=>{c.got = false;c.m.visible = true});
    say(n,`${Q2.t}: ${Q2.obj()}`,5000); SFX.coin();
  }
  const questMenu = () => ({title:"Quests",note:aq?`Active: ${QD[aq].t}. ${QD[aq].obj()}`:"No active job. Ask people around town if they have work.",rows:Object.entries(QD).map(([id,q])=>[`${q.t}: ${qs[id]==="done"?"done":aq===id?"in progress":"from "+q.giver}`,()=>`${q.t} (reward: ${q.reward}). ${qs[id]==="done"?"Completed.":q.obj()}`])});
  TALK.diner.a.o.push(["Got any work for me?",null,"quest:fries"]); TALK.bank.a.o.push(["Any work around here?",null,"quest:crates"]); TALK.gas.a.o.push(["Need a courier?",null,"quest:courier"]);
  TALK.patron.a.o.push(["Know of any work?",null,"quest:contractor"]); TALK.clerk.a.o.push(["I have a delivery for you.",null,"turn:fries"]);
  TALK.dock = {a:{say:"Skis and boats are free for locals. Want to try the buoy run for cash?",o:[["Sure, I'll do it.",null,"quest:buoys"],["Not now.",null]]}};
  TALK.hale = {a:{say:"I'm expecting an envelope. Is that for me?",o:[["Here you go.",null,"turn:contractor"],["Not yet.",null]]}};
  TALK.concierge = {a:{say:"Welcome. Rooms are $40 a night.",o:[["Show me the options.",null,"hotel"],["No thanks.",null]]}};
  TALK.nurse = {a:{say:"Hurt? We can patch you up.",o:[["Yes, please.",null,"heal"],["I'm fine.",null]]}};
  TALK.soldier = {a:{say:"Move along. This area is restricted.",o:[["Understood.",null]]}};
  mon.style.whiteSpace = "pre";
  function resetWorld(){gameH = 19;qs = {};aq = null;qp = {n:0,t:0};armor = false;sneak = false;rented = false;alarm = 0;Object.keys(taken).forEach(k=>{delete taken[k]});openGate(false);crates.forEach(c=>{c.m.visible = false;c.got = false});updSky()}
  function world3(dt,tm){
    gameH = (gameH+dt/30)%24; if(tm-lastSky>1.5){lastSky = tm;updSky()}
    alarm = Math.max(0,alarm-dt); tankCD = Math.max(0,tankCD-dt); gunCD = Math.max(0,gunCD-dt); questTick(dt);
    const tg = qTarget(); qBeam.visible = !!tg&&!room; if(tg) qBeam.position.set(tg[0],40,tg[1]);
  }

  /* touch button for enter / exit (the E key does the same) */
  const btn = document.createElement("button"); btn.textContent = "Enter / exit";
  btn.style.cssText = "position:fixed;z-index:6;right:max(16px,env(safe-area-inset-right));top:42%;min-width:6em;min-height:3em;border-radius:999px;border:1px solid #ffffff88;background:#ff4f9a99;color:#fff;font:inherit;display:none;touch-action:none";
  btn.onpointerdown = e => {e.stopPropagation();actFlag = true};
  document.body.appendChild(btn);
  const pbtn = document.createElement("button"); pbtn.textContent = "Punch";
  pbtn.style.cssText = btn.style.cssText; pbtn.style.top = "calc(42% + 3.8em)"; pbtn.onpointerdown = e => {e.stopPropagation();punchReq = true}; document.body.appendChild(pbtn);
  const kbtn = document.createElement("button"); kbtn.textContent = "Pack"; kbtn.style.cssText = btn.style.cssText; kbtn.style.top = "calc(42% + 7.6em)";
  kbtn.onpointerdown = e => {e.stopPropagation();if(!menuOpen)openMenu(packMenu)}; document.body.appendChild(kbtn);
  const sbtn = document.createElement("button"); sbtn.textContent = "Sneak"; sbtn.style.cssText = btn.style.cssText; sbtn.style.top = "calc(42% + 11.4em)";
  sbtn.onpointerdown = e => {e.stopPropagation();sneak = !sneak;sbtn.textContent = sneak?"Sneaking":"Sneak"}; document.body.appendChild(sbtn);
  const hpb = document.createElement("div"), hpf = document.createElement("div");
  hpb.style.cssText = "position:fixed;z-index:6;left:max(14px,env(safe-area-inset-left));top:calc(max(14px,env(safe-area-inset-top)) + 1.8em);width:9em;height:.55em;border-radius:4px;background:#0008;display:none;overflow:hidden";
  hpf.style.cssText = "height:100%;width:100%"; hpb.appendChild(hpf); document.body.appendChild(hpb);

  function frame(dt){
    const sens = S().sens, looked = In.lx||In.ly, tm = performance.now()/1000;
    camYaw += In.lx*.004*sens; pitch = clamp(pitch+In.ly*.003*sens,.05,1.15); In.lx = In.ly = 0;
    const K = (a,b) => keys.has(a)||keys.has(b);
    let mx = (K("KeyD","ArrowRight")?1:0)-(K("KeyA","ArrowLeft")?1:0)+joy.x, my = (K("KeyW","ArrowUp")?1:0)-(K("KeyS","ArrowDown")?1:0)+joy.y;
    if(drunk>0){drunk -= dt;mx += Math.sin(tm*2.3)*.35;camYaw += Math.sin(tm*1.1)*dt*.5} // tipsy wobble
    if(menuOpen){mx = my = 0}
    const l = Math.hypot(mx,my); if(l>1){mx/=l;my/=l}
    let press = edge("KeyE"); if(actFlag){press = true;actFlag = false}
    const pun = (edge("KeyF")||punchReq)&&!menuOpen; punchReq = false;
    if(edge("KeyC")) sneak = !sneak; blocking = keys.has("KeyQ")&&!st.veh&&!menuOpen; if(edge("KeyH")&&st.veh){SFX.horn();witness("honk",st.veh)}
    if(edge("KeyI")&&!st.veh&&!talk&&!menuOpen) openMenu(packMenu); if(menuOpen) press = false;
    for(let i=0;i<3;i++) if(edge("Digit"+(i+1))) choose(i);
    if(edge("KeyG")&&!st.veh&&!talk){waveT = 2.2;let w3 = 0;npcs.forEach(n=>{if(w3<2&&!n.gone&&!n.fightT&&n.down<=0&&n.wave<=0&&Math.hypot(n.x-st.x,n.z-st.z)<8){w3++;n.wave = 2.2;react(n,"wave",false,2000)}})}
    speak = Math.max(0,speak-dt); waveT = Math.max(0,waveT-dt); punchT = Math.max(0,punchT-dt); hurtT = Math.max(0,hurtT-dt); you.hp = Math.min(100,you.hp+dt*1.2);
    if(talk){
      mx = my = 0; st.face = lerpA(st.face,Math.atan2(talk.n.x-st.x,-(talk.n.z-st.z)),1-Math.exp(-dt*8));
      if(press&&talk.wait<=0) endTalk();
      else if(talk.wait>0){
        talk.wait -= dt;
        if(talk.wait<=0){
          if(talk.next===null){const a=talk.act,n2=talk.n;endTalk();if(a)runAct(a,n2)}
          else {talk.node = talk.next;const nd = TALK[talk.n.role][talk.node];say(talk.n,nd.say,60000);showChoices(nd.o)}
        }
      }
    }
    const tn = !st.veh&&!talk ? npcs.find(n=>!n.gone&&n.madT<=0&&!n.fightT&&!n.flee&&n.down<=0&&!n.alert&&!n.sleepP&&Math.hypot(n.x-st.x,n.z-st.z)<3) : null;
    const ka = !st.veh&&!talk&&!menuOpen ? acts.find(a=>a.room===room&&Math.hypot(a.x-st.x,a.z-st.z)<a.r) : null;
    const ko = !st.veh&&!talk&&!menuOpen ? npcs.find(n=>n.ko&&n.down>1&&!n.robbed&&Math.hypot(n.x-st.x,n.z-st.z)<2.2) : null;
    if(press&&!talk){ if(st.veh) exit(); else if(tn) startTalk(tn); else if(ka) ka.run(); else if(ko) loot(ko); else enter() }
    if(pun) punch();
    if(st.veh){
      if(!looked) camYaw = lerpA(camYaw,st.veh.h,1-Math.exp(-dt*2));
      const v = st.veh; drive(v,mx,my,dt);
      for(const o of cars){ // car-to-car hitboxes: both cars take damage, the other driver gets out angry
        if(o===v||v.kind==="jet") continue;
        if(carVsCar(v,o)>0){const rel = Math.abs(v.v-o.v);if(rel>2){dmg(v,rel*2,v.x,v.z);dmg(o,rel*2.4,o.x,o.z);camShake = Math.max(camShake,Math.min(.9,rel*.04));if(o.ai)crashMad(o)}v.v *= -.3}
      }
      if(Math.abs(v.v)>4&&v.kind!=="jet"&&v.kind!=="boat"&&v.kind!=="ski") for(const n of npcs){ // running people over (they get knocked down and hold a grudge)
        if(n.gone||n.down>0) continue;
        for(const o of [-1.5,0,1.5]){const q = hbx(v,o);if(Math.hypot(q[0]-n.x,q[1]-n.z)<1.5){runOver(n);break}}
      }
    } else walk(mx,my,dt);
    world3(dt,tm); cars.forEach(c=>c.ai&&aiCar(c,dt)); npcs.forEach(n=>updNpc(n,dt)); fxUpdate(dt); anims.forEach(f=>f(tm));
    const c = st.veh, tx = c?c.x:st.x, tz = c?c.z:st.z, dist = c?(c.kind==="jet"?24:10):room?4.2:6.5, th = c?(c.kind==="jet"?c.y+3:1.4):1.7, cp = Math.cos(pitch), sh = camShake;
    you.x = tx; you.z = tz; you.top = c?3:2.7; camShake = Math.max(0,camShake-dt*1.5);
    cam.position.set(tx-Math.sin(camYaw)*dist*cp+(Math.random()-.5)*sh*1.2,Math.max(.6,th+dist*Math.sin(pitch))+(Math.random()-.5)*sh,tz+Math.cos(camYaw)*dist*cp);
    if(room){cam.position.x = clamp(cam.position.x,room.x0+.5,room.x1-.5);cam.position.z = clamp(cam.position.z,room.z0+.5,room.z1-.5);cam.position.y = Math.min(cam.position.y,4.2)}
    cam.lookAt(tx,th,tz); cam.fov = 62+(c?Math.min(16,Math.abs(c.v)*.5):0); cam.updateProjectionMatrix();
    sun.position.set(tx-72,58,tz-43); sun.target.position.set(tx,0,tz);
    const nc = nearest(), nearC = !c && !room && Math.hypot(nc.x-st.x,nc.z-st.z)<5;
    btn.textContent = c?"Exit car":ka?"Use":ko?"Search":tn?"Talk":nearC?"Enter car":"Action";
    btn.style.display = on&&!talk&&!menuOpen&&scheme()!=="kbm" ? "block" : "none";
    pbtn.style.display = kbtn.style.display = sbtn.style.display = on&&!talk&&!menuOpen&&!c&&scheme()!=="kbm" ? "block" : "none";
    hpb.style.display = mon.style.display = on ? "block" : "none"; hpf.style.width = you.hp+"%"; hpf.style.background = you.hp>40?"#6ad48a":"#ff4040";
    mon.textContent = `${clockStr()}   $${money}${wp?"  holding the "+wp:""}${drunk>0?"  tipsy":""}${sneak?"  sneaking":""}${armor?"  vest":""}`+(aq?`\nQuest: ${QD[aq].t}. ${QD[aq].obj()}`:"")+(alarm>0?"\nALERT: soldiers are hunting you":"");
    const fo = npcs.find(n=>n.fightT>0&&!n.gone); ebar.style.display = on&&fo ? "block" : "none"; if(fo){ebn.textContent = fo.name;ef.style.width = Math.max(0,fo.hp/60*100)+"%"}
    flashT = Math.max(0,flashT-dt); fl.style.opacity = Math.min(.55,flashT*1.5);
    setTheme(room?room.theme:themeAt()); tension = (fo||alarm>0)?1:0; engine(!!c,c?Math.abs(c.v):0);
    const what = ka?ka.label:ko?"Search the knocked-out person":tn?`Talk to ${tn.name}`:nearC?"Get in the "+(nc.kind||"car"):"";
    info.textContent = menuOpen ? "" : talk ? "Pick a reply (tap it, or press 1 to 3). E to leave."
      : c ? `Driving at ${Math.round(Math.abs(c.v)*3.6)} km/h, car ${Math.round(c.hp)}%. E to get out, H honks.`
      : what ? `Press E: ${what}. F punches, Q blocks, I opens your pack.` : "Walk up to someone, a door or a car, then press E. G waves, F punches, Q blocks, I pack.";
    placeBubbles(); R.render(scene,cam);
  }
  reset();
  return {
    frame,
    show(v){on = v; cvs.style.visibility = v?"visible":"hidden"; if(!v){btn.style.display = pbtn.style.display = kbtn.style.display = hpb.style.display = mon.style.display = ebar.style.display = sbtn.style.display = "none"; fl.style.opacity = 0; closeMenu(); clearUI(); setTheme(""); engine(false,0)} else setTheme("city")},
    getSave:()=>({money,inv,wp,hp:you.hp,qs,aq,hour:gameH,armor,gateOpen,x:room?st.out[0]:st.x,z:room?st.out[1]:st.z,face:st.face,yaw:camYaw,car:cars.indexOf(st.veh)<5?cars.indexOf(st.veh):-1,cars:cars.slice(0,5).map(c=>[c.x,c.z,c.h])}),
    setSave(sv){
      reset(); if(!sv||sv.x===undefined) return;
      if(sv.money!==undefined){money = sv.money;Object.assign(inv,sv.inv||{});setWeapon(sv.wp||null);you.hp = sv.hp||100;qs = sv.qs||{};aq = sv.aq||null;gameH = sv.hour??19;armor = !!sv.armor;if(sv.gateOpen)openGate(true)}
      st.x = sv.x; st.z = sv.z; st.face = sv.face||0; camYaw = sv.yaw||0;
      (sv.cars||[]).forEach((c,i)=>{if(cars[i]){cars[i].x=c[0];cars[i].z=c[1];cars[i].h=c[2];place(cars[i])}});
      if(sv.car>=0&&cars[sv.car]){st.veh=cars[sv.car];pl.visible=false}
    }
  };
}
