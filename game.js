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
    c:{say:"Only the kind you can drive away from.",o:[["Ha!",null]]}}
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
  scene.background = new T.CanvasTexture(sk); scene.fog = new T.FogExp2(0xd05a7a,.0032);
  scene.add(new T.HemisphereLight(0xffa070,0x2a1050,.9));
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
  function tower(x,z,w,d,h,col){
    const g = new T.BoxGeometry(w,h,d), uv = g.attributes.uv, D = [[d,h],[d,h],[0,0],[0,0],[w,h],[w,h]];
    for(let f=0;f<6;f++) for(let v=0;v<4;v++){const i=f*4+v;uv.setXY(i,uv.getX(i)*D[f][0]/24,uv.getY(i)*D[f][1]/24)}
    const m = new T.Mesh(g,new T.MeshLambertMaterial({color:col,emissive:0xffffff,emissiveMap:wt}));
    m.position.set(x,h/2+.15,z); m.castShadow = m.receiveShadow = true; scene.add(m); solid.push([x-w/2,x+w/2,z-d/2,z+d/2]);
    const roof = (bw,bh,bd,c,px,py,pz) => {const q=new T.Mesh(new T.BoxGeometry(bw,bh,bd),new T.MeshLambertMaterial({color:c}));q.position.set(px,py,pz);q.castShadow = true;scene.add(q)};
    for(let i=0;i<2;i++) roof(2+r()*3,1.5,2+r()*3,0x2a2040,x+(r()-.5)*w*.6,h+.9,z+(r()-.5)*d*.6); // rooftop units
    if(h>45) roof(.3,10,.3,0x888899,x,h+5.1,z); // antenna
  }
  const LM = {"2,2":1,"4,2":1,"2,4":1,"4,4":1}; // landmark blocks (built below)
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
    you.hp = 100; START.forEach(([x,z,h],i)=>{const c=cars[i];Object.assign(c,{x,z,h,v:0,hp:100,wreck:false,burn:0,shake:0});c.body.material.color.copy(c.col);c.body.scale.y = 1;place(c)});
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
    o.x = clamp(o.x,-B,B); o.z = clamp(o.z,-B,B); return hit;
  }
  const nearest = () => cars.reduce((b,c)=>Math.hypot(c.x-st.x,c.z-st.z)<Math.hypot(b.x-st.x,b.z-st.z)?c:b);
  function enter(){
    const c = nearest(); if(Math.hypot(c.x-st.x,c.z-st.z)>=5||Math.abs(c.v)>=4||c.wreck) return;
    if(c.ai){const d=driverOf(c);outAt(c,d);d.car = null;c.ai = null;c.driver = null;startFight(d)} // stealing a moving car's seat starts a fight
    st.veh = c; pl.visible = false; c.v = 0;
  }
  function exit(){const c=st.veh;st.x=c.x+Math.cos(c.h)*2.4;st.z=c.z+Math.sin(c.h)*2.4;st.veh=null;c.v=0;pl.visible=true;collide(st,.5)}
  function walk(mx,my,dt){
    const run = keys.has("ShiftLeft")||keys.has("ShiftRight"), sp = run?9:5.5;
    const vx = Math.cos(camYaw)*mx+Math.sin(camYaw)*my, vz = Math.sin(camYaw)*mx-Math.cos(camYaw)*my, m = Math.hypot(vx,vz);
    st.x += vx*sp*dt; st.z += vz*sp*dt; collide(st,.5);
    if(m>.05) st.face = lerpA(st.face,Math.atan2(vx,-vz),1-Math.exp(-dt*12));
    anim(P,dt,punchT>0?"punch":hurtT>0?"hit":speak>0?"talk":waveT>0?"wave":m>.05?(run?"run":"walk"):"idle",m*sp);
    pl.position.set(st.x,.15,st.z); pl.rotation.y = -st.face;
  }
  function drive(c,mx,my,dt){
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
    const h = human(mkStyle()); scene.add(h.g);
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
    ch.style.display = "none"; say(you,o[0],3500); speak = 1.8; talk.wait = 1.8; talk.next = o[1];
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
    for(const o of [-1.5,0,1.5]){const [x,z]=hbx(c,o), q={x,z};if(collide(q,1.15)){c.x += q.x-x;c.z += q.z-z;hit = true}}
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
    if(c.wreck||a<1) return; c.hp = Math.max(0,c.hp-a); c.shake = .5;
    for(let i=0;i<6;i++) emit("spark",x,.8,z);
    const k = c.hp/100; c.body.material.color.copy(c.col).multiplyScalar(.35+.65*k); c.body.scale.y = .8+.2*k;
    if(c.hp<=0) boom(c);
  }
  function boom(c){
    const had = !!c.ai; c.wreck = true; c.burn = 40; c.ai = null; c.angryT = 0; c.v = 0; c.body.material.color.set(0x151515);
    for(let i=0;i<26;i++){emit("fire",c.x,1,c.z);emit("smoke",c.x,1,c.z)}
    if(had||c.driver){const d=driverOf(c);outAt(c,d);d.flee = 7;d.madT = 0;d.fightT = 0;say(d,"My car!!",3000,true)}
    if(st.veh===c){exit();hurtPlayer(30);camShake = 1}
    npcs.forEach(n=>{if(!n.gone&&!n.down&&!n.fightT&&Math.hypot(n.x-c.x,n.z-c.z)<9)n.flee = 5});
  }
  function hurtPlayer(a){you.hp = Math.max(0,you.hp-a);P.ex = "hurt";P.exT = .7;hurtT = .35;camShake = Math.max(camShake,.3);if(you.hp<=0)knockout()}
  function knockout(){
    you.hp = 100; npcs.forEach(n=>{n.fightT = 0;n.madT = 0;n.chase = false});
    if(st.veh) exit(); st.x = -26; st.z = 10; say(you,"I blacked out and woke up back at the plaza.",4500);
  }
  function startFight(n,join=true){
    n.fightT = 14; n.madT = 0; n.chase = false; n.flee = 0; n.bark = 0; n.atk = .6; n.gone = false;
    if(join) npcs.forEach(o=>{
      if(o===n||o.gone||o.fightT>0||o.down>0||Math.hypot(o.x-n.x,o.z-n.z)>16) return;
      if(!o.car&&Math.random()<.5&&npcs.filter(q=>q.fightT>0).length<4){o.fightT = 10;o.atk = 1;say(o,"Get them!",2000,true)} else o.flee = 5; // friends join, others run
    });
  }
  function hitNpc(n,a,dx,dz){
    n.hp -= a; n.x += dx*.8; n.z += dz*.8; n.h.ex = "hurt"; n.h.exT = .7; n.hitT = .35;
    if(n.hp<=0){n.down = 4;n.fightT = 0;n.hp = 50;say(n,"Ow...",2000,true)} else if(!n.fightT&&n.down<=0) startFight(n);
  }
  function runOver(n){n.down = 3.5;n.grudge = true;n.hp -= 15;n.fightT = 0;n.flee = 0;say(n,pick(["AAH!","My leg!","Ow!"]),1800,true)}
  function punch(){
    if(punchT>0||st.veh||talk) return; punchT = .45; let best = null, bd = 2.4;
    npcs.forEach(n=>{const d=Math.hypot(n.x-st.x,n.z-st.z);if(!n.gone&&n.down<=0&&d<bd){bd = d;best = n}});
    if(best){const dx=best.x-st.x,dz=best.z-st.z;st.face = Math.atan2(dx,-dz);hitNpc(best,22,dx/bd,dz/bd)}
  }
  function snapRing(n){let b = 1e9,bs = 0;for(let s2=0;s2<LEN;s2+=2){const q=ring(n.cx,n.cz,s2),d=Math.hypot(q[0]-n.x,q[1]-n.z);if(d<b){b = d;bs = s2}}n.s = bs}
  const calm = n => {if(n.base==="walk")snapRing(n);else{n.hx = n.x;n.hz = n.z}};

  function updNpc(n,dt){
    const px = st.veh?st.veh.x:st.x, pz = st.veh?st.veh.z:st.z, dx = px-n.x, dz = pz-n.z, d = Math.hypot(dx,dz), toP = Math.atan2(dx,-dz), kf = 1-Math.exp(-dt*8);
    n.h.g.visible = !n.gone && d<170; if(!n.h.g.visible) return;
    n.h.fg.visible = d<28; let mode = n.mode, spd = 0; n.bark -= dt;
    if(st.veh && Math.abs(st.veh.v)>5 && d<3.2 && n.madT<=0 && n.mode!=="talk" && n.down<=0 && !n.fightT){n.madT = 1.6;n.hit = true;n.bark = 0} // jumped out of the way
    if(n.down>0){
      n.down -= dt; mode = "fall";
      if(n.down<=0){if(n.grudge){n.grudge = false;startFight(n,false)}else n.flee = 5}
    } else if(n.hitT>0){n.hitT -= dt;mode = "hit"}
    else if(n.fightT>0){
      n.fightT -= dt; n.face = lerpA(n.face,toP,kf);
      if(d>1.5){n.x += Math.sin(toP)*6.2*dt;n.z -= Math.cos(toP)*6.2*dt;mode = "run";spd = 6.2}
      else {mode = "punch";n.atk -= dt;if(n.atk<=0&&!st.veh){n.atk = 1;hurtPlayer(6+Math.random()*4)}}
      if(n.bark<=0){say(n,pick(["You're dead!","Come here!","Big mistake!","Give it back!"]),2200,true);n.bark = 4}
      collide(n,.4); if(d>45) n.fightT = 0;
      if(n.fightT<=0){if(n.car&&!n.car.wreck)n.gone = true;else calm(n)}
    } else if(n.flee>0){
      n.flee -= dt; mode = "flee"; spd = 6; n.x -= Math.sin(toP)*5.5*dt; n.z += Math.cos(toP)*5.5*dt; n.face = lerpA(n.face,toP+Math.PI,kf); collide(n,.4);
      if(n.flee<=0) calm(n);
    } else if(n.madT>0){
      n.madT -= dt; mode = "angry"; n.face = lerpA(n.face,toP,kf);
      if(n.car&&!st.veh&&d<3&&n.madT<7) startFight(n); // stay close to an angry driver and it turns physical
      if(n.bark<=0){say(n,n.hit?"Watch it!":pick(MAD),2800,true);n.bark = 3.5}
      if(n.madT<=0){const was = n.hit;n.hit = false;if(!was){if(n.car)n.gone = true;else{say(n,pick(CALM),2500);calm(n)}}}
    } else if(n.mode==="talk"){mode = "talk";n.face = lerpA(n.face,toP,kf)}
    else {
      if(!n.greet&&d<7){n.greet = true;n.wave = 2.2;say(n,pick(["Hey there!","Evening!","Nice night, huh?"]),2200)}
      if(n.wave>0){n.wave -= dt;mode = "wave";n.face = lerpA(n.face,toP,kf)}
      else if(n.mode==="walk"){
        n.s += n.dir*n.spd*dt; const q = ring(n.cx,n.cz,n.s);
        n.face = lerpA(n.face,Math.atan2(q[0]-n.x,-(q[1]-n.z)),kf); n.x = q[0]; n.z = q[1]; mode = "walk"; spd = n.spd;
      } else { // standing locals wander near their spot and gesture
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

  /* touch button for enter / exit (the E key does the same) */
  const btn = document.createElement("button"); btn.textContent = "Enter / exit";
  btn.style.cssText = "position:fixed;z-index:6;right:max(16px,env(safe-area-inset-right));top:42%;min-width:6em;min-height:3em;border-radius:999px;border:1px solid #ffffff88;background:#ff4f9a99;color:#fff;font:inherit;display:none;touch-action:none";
  btn.onpointerdown = e => {e.stopPropagation();actFlag = true};
  document.body.appendChild(btn);
  const pbtn = document.createElement("button"); pbtn.textContent = "Punch";
  pbtn.style.cssText = btn.style.cssText; pbtn.style.top = "calc(42% + 3.8em)"; pbtn.onpointerdown = e => {e.stopPropagation();punchReq = true}; document.body.appendChild(pbtn);
  const hpb = document.createElement("div"), hpf = document.createElement("div");
  hpb.style.cssText = "position:fixed;z-index:6;left:max(14px,env(safe-area-inset-left));top:calc(max(14px,env(safe-area-inset-top)) + 1.8em);width:9em;height:.55em;border-radius:4px;background:#0008;display:none;overflow:hidden";
  hpf.style.cssText = "height:100%;width:100%"; hpb.appendChild(hpf); document.body.appendChild(hpb);

  function frame(dt){
    const sens = S().sens, looked = In.lx||In.ly, tm = performance.now()/1000;
    camYaw += In.lx*.004*sens; pitch = clamp(pitch+In.ly*.003*sens,.05,1.15); In.lx = In.ly = 0;
    const K = (a,b) => keys.has(a)||keys.has(b);
    let mx = (K("KeyD","ArrowRight")?1:0)-(K("KeyA","ArrowLeft")?1:0)+joy.x, my = (K("KeyW","ArrowUp")?1:0)-(K("KeyS","ArrowDown")?1:0)+joy.y;
    const l = Math.hypot(mx,my); if(l>1){mx/=l;my/=l}
    let press = edge("KeyE"); if(actFlag){press = true;actFlag = false}
    const pun = edge("KeyF")||punchReq; punchReq = false;
    for(let i=0;i<3;i++) if(edge("Digit"+(i+1))) choose(i);
    if(edge("KeyG")&&!st.veh&&!talk) waveT = 2.2;
    speak = Math.max(0,speak-dt); waveT = Math.max(0,waveT-dt); punchT = Math.max(0,punchT-dt); hurtT = Math.max(0,hurtT-dt); you.hp = Math.min(100,you.hp+dt*1.2);
    if(talk){
      mx = my = 0; st.face = lerpA(st.face,Math.atan2(talk.n.x-st.x,-(talk.n.z-st.z)),1-Math.exp(-dt*8));
      if(press&&talk.wait<=0) endTalk();
      else if(talk.wait>0){
        talk.wait -= dt;
        if(talk.wait<=0){
          if(talk.next===null) endTalk();
          else {talk.node = talk.next;const nd = TALK[talk.n.role][talk.node];say(talk.n,nd.say,60000);showChoices(nd.o)}
        }
      }
    }
    const tn = !st.veh&&!talk ? npcs.find(n=>!n.gone&&n.madT<=0&&!n.fightT&&!n.flee&&n.down<=0&&Math.hypot(n.x-st.x,n.z-st.z)<3) : null;
    if(press&&!talk){ if(st.veh) exit(); else if(tn) startTalk(tn); else enter() }
    if(pun) punch();
    if(st.veh){
      if(!looked) camYaw = lerpA(camYaw,st.veh.h,1-Math.exp(-dt*2));
      const v = st.veh; drive(v,mx,my,dt);
      for(const o of cars){ // car-to-car hitboxes: both cars take damage, the other driver gets out angry
        if(o===v) continue;
        if(carVsCar(v,o)>0){const rel = Math.abs(v.v-o.v);if(rel>2){dmg(v,rel*2,v.x,v.z);dmg(o,rel*2.4,o.x,o.z);camShake = Math.max(camShake,Math.min(.9,rel*.04));if(o.ai)crashMad(o)}v.v *= -.3}
      }
      if(Math.abs(v.v)>4) for(const n of npcs){ // running people over (they get knocked down and hold a grudge)
        if(n.gone||n.down>0) continue;
        for(const o of [-1.5,0,1.5]){const q = hbx(v,o);if(Math.hypot(q[0]-n.x,q[1]-n.z)<1.5){runOver(n);break}}
      }
    } else walk(mx,my,dt);
    cars.forEach(c=>c.ai&&aiCar(c,dt)); npcs.forEach(n=>updNpc(n,dt)); fxUpdate(dt); anims.forEach(f=>f(tm));
    const c = st.veh, tx = c?c.x:st.x, tz = c?c.z:st.z, dist = c?10:6.5, th = c?1.4:1.7, cp = Math.cos(pitch), sh = camShake;
    you.x = tx; you.z = tz; you.top = c?3:2.7; camShake = Math.max(0,camShake-dt*1.5);
    cam.position.set(tx-Math.sin(camYaw)*dist*cp+(Math.random()-.5)*sh*1.2,Math.max(.6,th+dist*Math.sin(pitch))+(Math.random()-.5)*sh,tz+Math.cos(camYaw)*dist*cp);
    cam.lookAt(tx,th,tz); cam.fov = 62+(c?Math.abs(c.v)*.5:0); cam.updateProjectionMatrix();
    sun.position.set(tx-72,58,tz-43); sun.target.position.set(tx,0,tz);
    const nc = nearest(), nearC = !c && Math.hypot(nc.x-st.x,nc.z-st.z)<5;
    btn.textContent = c?"Exit car":tn?"Talk":nearC?"Enter car":"Action";
    btn.style.display = on&&!talk&&scheme()!=="kbm" ? "block" : "none";
    pbtn.style.display = on&&!talk&&!c&&scheme()!=="kbm" ? "block" : "none";
    hpb.style.display = on ? "block" : "none"; hpf.style.width = you.hp+"%"; hpf.style.background = you.hp>40?"#6ad48a":"#ff4040";
    info.textContent = talk ? "Pick a reply (tap it, or press 1 to 3). E to leave."
      : c ? `Driving at ${Math.round(Math.abs(c.v)*3.6)} km/h, car ${Math.round(c.hp)}%. Press E to get out.`
      : tn ? `Press E to talk to ${tn.name}. F punches.` : nearC ? "Press E to get in." : "Walk up to someone or a car, then press E. G waves, F punches.";
    placeBubbles(); R.render(scene,cam);
  }
  reset();
  return {
    frame,
    show(v){on = v; cvs.style.visibility = v?"visible":"hidden"; if(!v){btn.style.display = pbtn.style.display = hpb.style.display = "none"; clearUI()}},
    getSave:()=>({x:st.x,z:st.z,face:st.face,yaw:camYaw,car:cars.indexOf(st.veh)<5?cars.indexOf(st.veh):-1,cars:cars.slice(0,5).map(c=>[c.x,c.z,c.h])}),
    setSave(sv){
      reset(); if(!sv||sv.x===undefined) return;
      st.x = sv.x; st.z = sv.z; st.face = sv.face||0; camYaw = sv.yaw||0;
      (sv.cars||[]).forEach((c,i)=>{if(cars[i]){cars[i].x=c[0];cars[i].z=c[1];cars[i].h=c[2];place(cars[i])}});
      if(sv.car>=0&&cars[sv.car]){st.veh=cars[sv.car];pl.visible=false}
    }
  };
}
