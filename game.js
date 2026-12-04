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
  const sun = new T.DirectionalLight(0xff9a6a,.8); sun.position.set(-1,.35,-.6); scene.add(sun);

  /* world: sea, ground, blocks, towers */
  const sea = new T.Mesh(new T.PlaneGeometry(6000,6000),new T.MeshLambertMaterial({color:0x3a1670}));
  sea.rotation.x = -Math.PI/2; sea.position.y = -1; scene.add(sea);
  const PITCH = 70, N = 7, HALF = PITCH*N/2, B = HALF+10, r = rng(42), solid = [], m4 = new T.Matrix4();
  const ground = new T.Mesh(new T.PlaneGeometry(HALF*2+40,HALF*2+40),new T.MeshLambertMaterial({color:0x1a1124}));
  ground.rotation.x = -Math.PI/2; scene.add(ground);
  const wc = document.createElement("canvas"); wc.width = wc.height = 128;
  const wg = wc.getContext("2d"); wg.fillStyle = "#000"; wg.fillRect(0,0,128,128);
  for(let y=0;y<8;y++) for(let x=0;x<8;x++) if(!(x===0&&y===7)&&r()<.35){wg.fillStyle=r()<.8?"#ffc878":"#ff7ab0";wg.fillRect(x*16+4,y*16+4,8,9)}
  const wt = new T.CanvasTexture(wc); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.magFilter = T.NearestFilter;
  function tower(x,z,w,d,h,col){
    const g = new T.BoxGeometry(w,h,d), uv = g.attributes.uv, D = [[d,h],[d,h],[0,0],[0,0],[w,h],[w,h]];
    for(let f=0;f<6;f++) for(let v=0;v<4;v++){const i=f*4+v;uv.setXY(i,uv.getX(i)*D[f][0]/24,uv.getY(i)*D[f][1]/24)}
    const m = new T.Mesh(g,new T.MeshLambertMaterial({color:col,emissive:0xffffff,emissiveMap:wt}));
    m.position.set(x,h/2+.15,z); scene.add(m); solid.push([x-w/2,x+w/2,z-d/2,z+d/2]);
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
  scene.add(slab);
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

  /* character and cars */
  const bx = (w,h,d,c) => new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color:c}));
  const blob = (sx,sz) => {const m=new T.Mesh(new T.CircleGeometry(1,16),new T.MeshBasicMaterial({color:0,transparent:true,opacity:.4}));m.rotation.x=-Math.PI/2;m.scale.set(sx,sz,1);m.position.y=.04;return m};
  function human(shirt,hair){
    const g = new T.Group(), body = new T.Group(), skin = 0xe3a888, hd = new T.Group();
    hd.position.y = 1.92; hd.add(new T.Mesh(new T.SphereGeometry(.24,10,8),new T.MeshLambertMaterial({color:skin})),Object.assign(bx(.5,.16,.5,hair),{position:new T.Vector3(0,.18,0)}));
    const torso = bx(.7,.8,.4,shirt); torso.position.y = 1.3;
    const arm = x => {const p=new T.Group();p.position.set(x,1.62,0);const m=bx(.2,.75,.2,shirt);m.position.y=-.38;const h=bx(.18,.18,.18,skin);h.position.y=-.8;p.add(m,h);return p};
    const leg = x => {const p=new T.Group();p.position.set(x,.9,0);const l=bx(.28,.9,.3,0x241046);l.position.y=-.45;p.add(l);return p};
    const armL = arm(-.46), armR = arm(.46), legL = leg(-.18), legR = leg(.18);
    body.add(torso,hd,armL,armR); g.add(body,legL,legR,blob(.6,.6));
    return {g,body,head:hd,armL,armR,legL,legR,t:Math.random()*6};
  }
  function anim(p,dt,mode,spd){ // procedural poses: idle, walk, run, wave, talk, angry
    p.t += dt*({run:13,walk:8,angry:12,talk:5,wave:7}[mode]||2.5)*(mode==="walk"?clamp(.5+spd/4,.6,1.3):1);
    const s = Math.sin(p.t), A = mode==="run"?1.1:.6; let aL = 0, aR = 0, zR = 0, lg = 0, hy = 0, hx = 0, by = 0;
    if(mode==="walk"||mode==="run"){lg = s*A; aL = -s*A*.9; aR = s*A*.9; by = Math.abs(s)*.05}
    else if(mode==="wave"){aR = 2.7; zR = -.3+Math.sin(p.t*1.2)*.45}
    else if(mode==="talk"){aR = .9+Math.sin(p.t)*.4; aL = .3+Math.sin(p.t*.7+1)*.25; hx = Math.sin(p.t*.8)*.08}
    else if(mode==="angry"){aR = 1.7+Math.sin(p.t*1.3)*.5; aL = 1.5+Math.cos(p.t*1.1)*.5; hy = Math.sin(p.t)*.35}
    else {aL = Math.sin(p.t)*.06; aR = -aL; by = Math.sin(p.t*.8)*.015}
    p.legL.rotation.x = lg; p.legR.rotation.x = -lg; p.armL.rotation.x = aL; p.armR.rotation.x = aR; p.armR.rotation.z = zR;
    p.head.rotation.y = hy; p.head.rotation.x = hx; p.body.position.y = by;
  }
  const P = human(0xff4f9a,0x241046), pl = P.g; scene.add(pl);
  const wheelGeo = new T.CylinderGeometry(.38,.38,.3,12).rotateZ(Math.PI/2), wheelMat = new T.MeshLambertMaterial({color:0x08040f});
  function makeCar(col){
    const g = new T.Group(), body = bx(2,.7,4.2,col), cab = bx(1.7,.6,2.1,0x1a0e33);
    body.position.y = .7; cab.position.set(0,1.3,.35); g.add(body,cab,blob(1.3,2.4));
    [[-1,-1.3],[1,-1.3],[-1,1.3],[1,1.3]].forEach(([x,z])=>{const w=new T.Mesh(wheelGeo,wheelMat);w.position.set(x,.38,z);g.add(w)});
    [-.7,.7].forEach(x=>{
      const f = new T.Mesh(new T.BoxGeometry(.5,.2,.1),new T.MeshBasicMaterial({color:0xfff0c0})), b = new T.Mesh(new T.BoxGeometry(.5,.2,.1),new T.MeshBasicMaterial({color:0xff3050}));
      f.position.set(x,.75,-2.1); b.position.set(x,.75,2.1); g.add(f,b);
    });
    scene.add(g); return g;
  }
  const START = [[-33,10,0,0xff4f9a],[33,-12,Math.PI,0x3ac8ff],[-100,-33,Math.PI/2,0xffb03a],[12,-37,-Math.PI/2,0x9a6bff],[60,33,Math.PI/2,0xf2f2ff]];
  const cars = START.map(([x,z,h,c])=>({g:makeCar(c),x,z,h,v:0}));
  const place = c => {c.g.position.set(c.x,.02,c.z);c.g.rotation.y=-c.h};

  /* state */
  const st = {x:0,z:0,face:0,veh:null}; let camYaw = 0, pitch = .3, walkT = 0, prevE = false, actFlag = false, on = false;
  function reset(){
    st.x = -26; st.z = 10; st.face = -Math.PI/2; st.veh = null; pl.visible = true; camYaw = -Math.PI/2; pitch = .3;
    START.forEach(([x,z,h],i)=>{Object.assign(cars[i],{x,z,h,v:0});place(cars[i])});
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
    const c = nearest(); if(Math.hypot(c.x-st.x,c.z-st.z)>=5||Math.abs(c.v)>=4) return;
    if(c.ai){const d=driverOf(c);outAt(c,d);d.madT=14;d.chase=true;d.bark=0;d.car=null;c.ai=null;c.driver=null} // carjacking
    st.veh = c; pl.visible = false; c.v = 0;
  }
  function exit(){const c=st.veh;st.x=c.x+Math.cos(c.h)*2.4;st.z=c.z+Math.sin(c.h)*2.4;st.veh=null;c.v=0;pl.visible=true;collide(st,.5)}
  function walk(mx,my,dt){
    const run = keys.has("ShiftLeft")||keys.has("ShiftRight"), sp = run?9:5.5;
    const vx = Math.cos(camYaw)*mx+Math.sin(camYaw)*my, vz = Math.sin(camYaw)*mx-Math.cos(camYaw)*my, m = Math.hypot(vx,vz);
    st.x += vx*sp*dt; st.z += vz*sp*dt; collide(st,.5);
    if(m>.05) st.face = lerpA(st.face,Math.atan2(vx,-vz),1-Math.exp(-dt*12));
    anim(P,dt,speak>0?"talk":waveT>0?"wave":m>.05?(run?"run":"walk"):"idle",m*sp);
    pl.position.set(st.x,.15,st.z); pl.rotation.y = -st.face;
  }
  function drive(c,mx,my,dt){
    c.v += my*(my>0?18:26)*dt; c.v *= Math.max(0,1-.6*dt);
    if(Math.abs(my)<.05) c.v *= Math.max(0,1-1.2*dt);
    c.v = clamp(c.v,-9,32); c.h += mx*dt*1.9*clamp(c.v/6,-1,1);
    c.x += Math.sin(c.h)*c.v*dt; c.z -= Math.cos(c.h)*c.v*dt;
    if(collide(c,1.7)) c.v *= -.25;
    place(c);
  }

  /* people, traffic, landmarks, speech and dialogue */
  const you = {name:"You",x:0,z:0,top:2.7}, npcs = [], bubbles = [], anims = [], v3 = new T.Vector3(), prevK = {};
  let talk = null, speak = 0, waveT = 0;
  const edge = c => {const d=keys.has(c),e=d&&!prevK[c];prevK[c]=d;return e};
  const pick = a => a[Math.random()*a.length|0];
  const shirts = [0x3ac8ff,0xffb03a,0x9a6bff,0x6ad48a,0xf2f2ff,0xff6a5a], hairs = [0x1a1020,0x4a2a18,0xc8a060,0x808080];
  function mkNpc(role,name,x,z,base,extra){
    const h = human(shirts[r()*6|0],hairs[r()*4|0]); scene.add(h.g);
    const n = Object.assign({h,x,z,face:0,role,name,mode:base,base,top:2.7,bark:3+Math.random()*8,greet:false,wave:0,madT:0,chase:false,hit:false,gone:false},extra);
    npcs.push(n); return n;
  }
  // pedestrians walk loops around the sidewalk of their block
  const PER = 27.2, LEN = 8*PER;
  const ring = (cx,cz,s) => {s=((s%LEN)+LEN)%LEN;const k=s/(2*PER)|0,t=s%(2*PER)-PER;return k===0?[cx+t,cz-PER]:k===1?[cx+PER,cz+t]:k===2?[cx-t,cz+PER]:[cx-PER,cz-t]};
  for(let i=0;i<14;i++) mkNpc("local",NAMES[i],0,0,"walk",{cx:-HALF+PITCH*((r()*N|0)+.5),cz:-HALF+PITCH*((r()*N|0)+.5),s:r()*LEN,dir:r()<.5?1:-1,spd:1.5+r()*.8});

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
    const c = {g:makeCar([0xe04a4a,0x4ae0a0,0xe0c04a,0x4a7ae0][i%4]),v:0,ai:a,angryT:0,driver:null}, t = aiT(a);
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
  const outAt = (c,d) => {d.x = c.x+Math.cos(c.h)*2.4; d.z = c.z+Math.sin(c.h)*2.4; d.gone = false};
  function crashMad(c){const d=driverOf(c);if(d.gone)outAt(c,d);d.madT = 9;d.chase = false;d.hit = false;d.bark = 0;c.angryT = 9}

  // speech bubbles (DOM elements pinned to characters) and reply choices
  function say(who,text,ms=4000,mad=false){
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

  function updNpc(n,dt){
    const px = st.veh?st.veh.x:st.x, pz = st.veh?st.veh.z:st.z, dx = px-n.x, dz = pz-n.z, d = Math.hypot(dx,dz), toP = Math.atan2(dx,-dz), kf = 1-Math.exp(-dt*8);
    n.h.g.visible = !n.gone && d<170; if(!n.h.g.visible) return;
    let mode = n.mode, spd = 0; n.bark -= dt;
    if(st.veh && Math.abs(st.veh.v)>5 && d<3.2 && n.madT<=0 && n.mode!=="talk"){n.madT = 1.6;n.chase = false;n.hit = true;n.bark = 0} // jumped out of the way
    if(n.madT>0){
      n.madT -= dt; mode = "angry"; n.face = lerpA(n.face,toP,kf);
      if(n.chase&&d>2.4){n.x += Math.sin(toP)*6.5*dt;n.z -= Math.cos(toP)*6.5*dt;mode = "run";spd = 6.5}
      if(n.bark<=0){say(n,n.hit?"Watch it!":pick(n.chase?STOLEN:MAD),2800,true);n.bark = 3.5}
      if(n.madT<=0){const was = n.hit;n.chase = false;n.hit = false;if(!was){if(n.car)n.gone = true;else{say(n,pick(CALM),2500);n.mode = "stand"}}}
    } else if(n.mode==="talk"){mode = "talk";n.face = lerpA(n.face,toP,kf)}
    else {
      if(!n.greet&&d<7){n.greet = true;n.wave = 2.2;say(n,pick(["Hey there!","Evening!","Nice night, huh?"]),2200)}
      if(n.wave>0){n.wave -= dt;mode = "wave";n.face = lerpA(n.face,toP,kf)}
      else if(n.mode==="walk"){
        n.s += n.dir*n.spd*dt; const q = ring(n.cx,n.cz,n.s);
        n.face = lerpA(n.face,Math.atan2(q[0]-n.x,-(q[1]-n.z)),kf); n.x = q[0]; n.z = q[1]; mode = "walk"; spd = n.spd;
      } else if(d<10) n.face = lerpA(n.face,toP,1-Math.exp(-dt*5));
      if(n.bark<=0){if(n.role==="local"&&d<14&&!n.car)say(n,pick(BARK),3200);n.bark = 8+Math.random()*8}
    }
    n.h.g.position.set(n.x,.15,n.z); n.h.g.rotation.y = -n.face; anim(n.h,dt,mode,spd);
  }

  /* touch button for enter / exit (the E key does the same) */
  const btn = document.createElement("button"); btn.textContent = "Enter / exit";
  btn.style.cssText = "position:fixed;z-index:6;right:max(16px,env(safe-area-inset-right));top:42%;min-width:6em;min-height:3em;border-radius:999px;border:1px solid #ffffff88;background:#ff4f9a99;color:#fff;font:inherit;display:none;touch-action:none";
  btn.onpointerdown = e => {e.stopPropagation();actFlag = true};
  document.body.appendChild(btn);

  function frame(dt){
    const sens = S().sens, looked = In.lx||In.ly, tm = performance.now()/1000;
    camYaw += In.lx*.004*sens; pitch = clamp(pitch+In.ly*.003*sens,.05,1.15); In.lx = In.ly = 0;
    const K = (a,b) => keys.has(a)||keys.has(b);
    let mx = (K("KeyD","ArrowRight")?1:0)-(K("KeyA","ArrowLeft")?1:0)+joy.x, my = (K("KeyW","ArrowUp")?1:0)-(K("KeyS","ArrowDown")?1:0)+joy.y;
    const l = Math.hypot(mx,my); if(l>1){mx/=l;my/=l}
    let press = edge("KeyE"); if(actFlag){press = true;actFlag = false}
    for(let i=0;i<3;i++) if(edge("Digit"+(i+1))) choose(i);
    if(edge("KeyG")&&!st.veh&&!talk) waveT = 2.2;
    speak = Math.max(0,speak-dt); waveT = Math.max(0,waveT-dt);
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
    const tn = !st.veh&&!talk ? npcs.find(n=>!n.gone&&n.madT<=0&&Math.hypot(n.x-st.x,n.z-st.z)<3) : null;
    if(press&&!talk){ if(st.veh) exit(); else if(tn) startTalk(tn); else enter() }
    if(st.veh){
      if(!looked) camYaw = lerpA(camYaw,st.veh.h,1-Math.exp(-dt*2));
      const v = st.veh; drive(v,mx,my,dt);
      for(const o of cars){ // crashing into other cars; traffic drivers get out angry
        if(o===v) continue; const dx = v.x-o.x, dz = v.z-o.z, d = Math.hypot(dx,dz);
        if(d<3.4){const k=(3.4-d)/Math.max(d,.01);v.x += dx*k;v.z += dz*k;if(Math.abs(v.v)>3&&o.ai)crashMad(o);v.v *= -.3}
      }
    } else walk(mx,my,dt);
    cars.forEach(c=>c.ai&&aiCar(c,dt)); npcs.forEach(n=>updNpc(n,dt)); anims.forEach(f=>f(tm));
    const c = st.veh, tx = c?c.x:st.x, tz = c?c.z:st.z, dist = c?10:6.5, th = c?1.4:1.7, cp = Math.cos(pitch);
    you.x = tx; you.z = tz; you.top = c?3:2.7;
    cam.position.set(tx-Math.sin(camYaw)*dist*cp,Math.max(.6,th+dist*Math.sin(pitch)),tz+Math.cos(camYaw)*dist*cp);
    cam.lookAt(tx,th,tz); cam.fov = 62+(c?Math.abs(c.v)*.5:0); cam.updateProjectionMatrix();
    const nc = nearest(), nearC = !c && Math.hypot(nc.x-st.x,nc.z-st.z)<5;
    btn.textContent = c?"Exit car":tn?"Talk":nearC?"Enter car":"Action";
    btn.style.display = on&&!talk&&scheme()!=="kbm" ? "block" : "none";
    info.textContent = talk ? "Pick a reply (tap it, or press 1 to 3). E to leave."
      : c ? `Driving at ${Math.round(Math.abs(c.v)*3.6)} km/h. Press E to get out.`
      : tn ? `Press E to talk to ${tn.name}.` : nearC ? "Press E to get in." : "Walk up to someone or a car, then press E. G waves.";
    placeBubbles(); R.render(scene,cam);
  }
  reset();
  return {
    frame,
    show(v){on = v; cvs.style.visibility = v?"visible":"hidden"; if(!v){btn.style.display = "none"; clearUI()}},
    getSave:()=>({x:st.x,z:st.z,face:st.face,yaw:camYaw,car:cars.indexOf(st.veh)<5?cars.indexOf(st.veh):-1,cars:cars.slice(0,5).map(c=>[c.x,c.z,c.h])}),
    setSave(sv){
      reset(); if(!sv||sv.x===undefined) return;
      st.x = sv.x; st.z = sv.z; st.face = sv.face||0; camYaw = sv.yaw||0;
      (sv.cars||[]).forEach((c,i)=>{if(cars[i]){cars[i].x=c[0];cars[i].z=c[1];cars[i].h=c[2];place(cars[i])}});
      if(sv.car>=0&&cars[sv.car]){st.veh=cars[sv.car];pl.visible=false}
    }
  };
}
