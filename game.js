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
  const slab = new T.InstancedMesh(new T.BoxGeometry(56,.15,56),new T.MeshLambertMaterial({color:0x3b2a5c}),N*N), PAL = [0x4a2a7a,0x2e1a5a,0x5a2a6a,0x3a2058,0x6a3a7a];
  for(let i=0;i<N;i++) for(let j=0;j<N;j++){
    const cx = -HALF+PITCH*(i+.5), cz = -HALF+PITCH*(j+.5), up = 1-Math.hypot(cx,cz)/(HALF*1.4);
    slab.setMatrixAt(i*N+j,m4.makeTranslation(cx,.075,cz));
    if(i===3&&j===3) continue; // central plaza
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
  const pl = new T.Group(), torso = bx(.7,.8,.4,0xff4f9a), head = new T.Mesh(new T.SphereGeometry(.24,10,8),new T.MeshLambertMaterial({color:0xe3a888}));
  torso.position.y = 1.3; head.position.y = 1.92; pl.add(torso,head,blob(.6,.6));
  const legs = [-.18,.18].map(x=>{const p=new T.Group();p.position.set(x,.9,0);const l=bx(.28,.9,.3,0x241046);l.position.y=-.45;p.add(l);pl.add(p);return p});
  scene.add(pl);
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
  function enter(){const c=nearest();if(Math.hypot(c.x-st.x,c.z-st.z)<5){st.veh=c;pl.visible=false;c.v=0}}
  function exit(){const c=st.veh;st.x=c.x+Math.cos(c.h)*2.4;st.z=c.z+Math.sin(c.h)*2.4;st.veh=null;c.v=0;pl.visible=true;collide(st,.5)}
  function walk(mx,my,dt){
    const sp = keys.has("ShiftLeft")||keys.has("ShiftRight") ? 9 : 5.5;
    const vx = Math.cos(camYaw)*mx+Math.sin(camYaw)*my, vz = Math.sin(camYaw)*mx-Math.cos(camYaw)*my, m = Math.hypot(vx,vz);
    st.x += vx*sp*dt; st.z += vz*sp*dt; collide(st,.5);
    if(m>.05) st.face = lerpA(st.face,Math.atan2(vx,-vz),1-Math.exp(-dt*12));
    walkT += m*sp*dt*1.6; legs[0].rotation.x = Math.sin(walkT)*.7*Math.min(m,1); legs[1].rotation.x = -legs[0].rotation.x;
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

  /* touch button for enter / exit (the E key does the same) */
  const btn = document.createElement("button"); btn.textContent = "Enter / exit";
  btn.style.cssText = "position:fixed;z-index:6;right:max(16px,env(safe-area-inset-right));top:42%;min-width:6em;min-height:3em;border-radius:999px;border:1px solid #ffffff88;background:#ff4f9a99;color:#fff;font:inherit;display:none;touch-action:none";
  btn.onpointerdown = e => {e.stopPropagation();actFlag = true};
  document.body.appendChild(btn);

  function frame(dt){
    const sens = S().sens, looked = In.lx||In.ly;
    camYaw += In.lx*.004*sens; pitch = clamp(pitch+In.ly*.003*sens,.05,1.15); In.lx = In.ly = 0;
    const K = (a,b) => keys.has(a)||keys.has(b);
    let mx = (K("KeyD","ArrowRight")?1:0)-(K("KeyA","ArrowLeft")?1:0)+joy.x, my = (K("KeyW","ArrowUp")?1:0)-(K("KeyS","ArrowDown")?1:0)+joy.y;
    const l = Math.hypot(mx,my); if(l>1){mx/=l;my/=l}
    let press = keys.has("KeyE")&&!prevE; prevE = keys.has("KeyE"); if(actFlag){press=true;actFlag=false}
    if(press) st.veh ? exit() : enter();
    if(st.veh){ if(!looked) camYaw = lerpA(camYaw,st.veh.h,1-Math.exp(-dt*2)); drive(st.veh,mx,my,dt) } else walk(mx,my,dt);
    const c = st.veh, tx = c?c.x:st.x, tz = c?c.z:st.z, dist = c?10:6.5, th = c?1.4:1.7, cp = Math.cos(pitch);
    cam.position.set(tx-Math.sin(camYaw)*dist*cp,Math.max(.6,th+dist*Math.sin(pitch)),tz+Math.cos(camYaw)*dist*cp);
    cam.lookAt(tx,th,tz); cam.fov = 62+(c?Math.abs(c.v)*.5:0); cam.updateProjectionMatrix();
    btn.style.display = on&&scheme()!=="kbm" ? "block" : "none";
    const near = !c && Math.hypot(nearest().x-st.x,nearest().z-st.z)<5;
    info.textContent = c ? `Driving at ${Math.round(Math.abs(c.v)*3.6)} km/h. Press E to get out.` : near ? "Press E to get in." : "Walk up to a car, then press E.";
    R.render(scene,cam);
  }
  reset();
  return {
    frame,
    show(v){on = v; cvs.style.visibility = v?"visible":"hidden"; if(!v) btn.style.display = "none"},
    getSave:()=>({x:st.x,z:st.z,face:st.face,yaw:camYaw,car:cars.indexOf(st.veh),cars:cars.map(c=>[c.x,c.z,c.h])}),
    setSave(sv){
      reset(); if(!sv||sv.x===undefined) return;
      st.x = sv.x; st.z = sv.z; st.face = sv.face||0; camYaw = sv.yaw||0;
      (sv.cars||[]).forEach((c,i)=>{if(cars[i]){cars[i].x=c[0];cars[i].z=c[1];cars[i].h=c[2];place(cars[i])}});
      if(sv.car>=0&&cars[sv.car]){st.veh=cars[sv.car];pl.visible=false}
    }
  };
}
