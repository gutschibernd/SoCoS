"use strict";
/* =====================================================================
   Sopharmis – Blick ins Innere (Einschulungsfilm, Szene funktion3d, 42 s)
   Arbeitskopie von anim_v3.js aus dem Pitchdeck V2 (Stand 2026-11-16).
   Geometrie, Mechanik und Kurven wie dort. Neu:
   - Zeit direkt in Szenensekunden (keine Zeitverzerrung mehr): Jede Phase
     liegt auf ihrer Sprechtext-Zeile. Lieber eine Phase länger und ein
     Griff mehr, als Bilder zu dehnen — gedehnte Bilder ruckeln.
   - Kein Text im Bild. Die Packung trägt nur Farbband und Data-Matrix-Code;
     alle Beschriftungen setzt die Szene als HTML darüber (gestochen scharf,
     in der Filmschrift, deutsch). Darum keine Präparatenamen, kein Zähler.
   - Das Magazin ist von Anfang an bestückt: „in jedem Fach ein Präparat“
     muss man sehen, bevor befüllt wird.
   - Fallschacht mit Puffer: Die Tabletten bleiben vor einer Klappe liegen,
     bis die Dosis vollständig ist, und fallen erst dann gemeinsam in den
     Becher (im Original fiel jede sofort durch).
   - Koralle kommt im Bild nicht vor: im Film heißt Koralle Problem.
   - anker(t): Bildschirmlage der beschrifteten Bauteile, damit die
     HTML-Hinweislinien der Szene auf dem richtigen Teil sitzen.
   API: SophAnim.init({canvas,width,height,pixelRatio}) -> {renderAt(t), anker(t), DURATION}
   Alles ist reine Funktion von t: dieselbe Stelle ergibt dasselbe Bild.
   ===================================================================== */
(function(){
const THREE = window.THREE;
const DATA = window.SOPHARMIS_GEO;

/* ---- Farben: die Werte aus film/kern.css, dazu Bernstein als dritte
   Tablettenfarbe (Stilguide: „nur in der Animation“). ---- */
const CI = {tinte:0x1F3535, gedaempft:0x566B6B, petrol:0x36A59C, petrolText:0x1E7C74,
            petrolHell:0x9ED6D1, linie:0xD3E0DF, linieZart:0xE3ECEB, bernstein:0xE0A33A};
/* Präparate nur als Farbe, je Fach eine. Versatz 3, damit die drei Fächer
   der Dosis (17, 18, 19) drei gut unterscheidbare Farben tragen. */
const PRAEP = [CI.petrolText, CI.bernstein, CI.petrol, CI.gedaempft, CI.petrolHell];
const fachFarbe = j => PRAEP[(j+3)%PRAEP.length];

const DURATION = 42;

/* ---- Magazin ---- */
const N_FAECHER = 20;                 // aus der Geometrie gezählt (Körper1:3, 20-zählig)
const DLT = 2*Math.PI/N_FAECHER, PHI0 = -0.061;

/* ---- Zeitplan in Szenensekunden ----
   Sprechtext: 0,8 Magazin · 8,0 Befüllen · 13,0 Sauggreifer · 23,5 Puffer ·
   29,5 Becher · 35,0 Innovationskern. */
const DREH_A = [1.2, 7.2];            // Magazin dreht ruhig um drei Fächer
const LESEN = [8.1, 9.0];              // Packung kommt, Code wird gelesen
const DREH_B = [8.7, 10.3];           // richtiges Fach unter den Auffüllschacht
const DECKEL = [[9.8,10.5],[12.6,13.3]];
const FLUG0 = 10.3, FLUG = 1.25, FALL = 1.0, ABSTAND = 0.32, N_FUELL = 5;
const F_FACH = 7;                     // dieses Fach ist leer und wird befüllt
/* Greifzyklus relativ zum Start: runter, greifen, hoch, Rutsche ein, Magazin
   weiter, loslassen, rutschen bis zum Puffer, Rutsche aus. */
const G = {DOWN:[0,1.3], GRAB:[1.3,1.7], UP:[1.7,2.9], TRIN:[2.1,2.85], IDX:[2.4,3.3],
           REL:[2.95,3.3], SLIDE:[3.3,4.5], TROUT:[3.4,3.95]};
/* Drei Griffe für die Dosis, ein vierter ganz ruhig für die Schlusseinstellung.
   fach = welches Fach gerade unter dem Greifer steht. */
const GRIFFE = [{t:14.0, fach:17}, {t:18.9, fach:18}, {t:23.5, fach:19}, {t:36.0, fach:0, halten:true, langsam:1.35}];
const KLAPPE = [30.5, 31.0];          // Puffer gibt frei
const AUSGABE0 = 30.75, AUSGABE_ABST = 0.22;

/* ---- Geometrie-Konstanten (wie Original) ---- */
const CENTER=[-24,0,17], CAROUSEL_AXIS=[-31.3,0], DROP_XY=[-40.4,0];
const HINGE=[-40.7,0,34.6], LIFT_TRAVEL=-10.0, TR_START=2.0, TR_END=-3.8;
const R0=CAROUSEL_AXIS[0]-DROP_XY[0];
/* Baugruppen. Gehäuse: alles, was keiner Gruppe angehört. */
const GRUPPEN = {
  schacht:["Hauptkörper (1)","Deckel"],
  magazin:["Körper1","Körper1:1","Körper1:2","Körper1:3","Körper1:5"],
  greifer:["Liftfahrer","Liffharer_Aufnahme","SpinelachseGehause","SpindelachseMotor","Greifer","Greifer (1)","Greifer:1","Greifer:2","Körper1:7","Körper1:8","Körper1:6"],
  rutsche:["Tablettenrutsche","Rutsche"],
  becher:["Körper1:9"],
};
const FARBE_GRUPPE = {gehaeuse:0xA9B8B7, schacht:0x8FA3A2, magazin:CI.petrol, greifer:CI.petrolText, rutsche:CI.tinte, becher:CI.tinte};
const CAROUSEL_PARTS=["Körper1:3","Körper1","Körper1:5"];
const LIFT_PARTS=["Liftfahrer","Liffharer_Aufnahme","Greifer","Greifer (1)","Greifer:1","Greifer:2","Körper1:7","Körper1:8"];
const DECKEL_PARTS=["Deckel"], TR_PARTS=["Tablettenrutsche"];

/* Wann welche Baugruppe kräftig gezeichnet wird: dieselben Zeiten wie die
   HTML-Etiketten der Szene, damit Wort, Etikett und Bauteil zusammenfallen. */
const BETONT = {
  magazin:[[0.8,13.0]],
  schacht:[[8.0,13.0]],
  greifer:[[13.0,23.4],[35.0,42]],
  rutsche:[[23.5,29.4]],
  becher:[[29.5,35.0]],
};

const clamp01=x=>x<0?0:x>1?1:x;
const io=x=>{x=clamp01(x);return x*x*(3-2*x);};
const ioc=x=>{x=clamp01(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;};
const ei=x=>{x=clamp01(x);return x*x;};
const seg=(t,ph)=>clamp01((t-ph[0])/(ph[1]-ph[0]));
const lerp=(a,b,u)=>a+(b-a)*u;
const zyk=(g,ph)=>{const s=g.langsam||1;return [g.t+ph[0]*s,g.t+ph[1]*s];};

/* ---- feste Zufallswerte (gleich bei jedem Lauf) ---- */
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
const rng = mulberry32(20261121);
/* Bestückung: jedes Fach 3–5 Tabletten seiner Farbe. Leer: das Fach, das
   befüllt wird, und zwei weitere — ein leeres Fach zeigt, was ein Fach ist. */
const LEER = new Set([F_FACH, 3, 12]);
const BESTAND = Array.from({length:N_FAECHER},(_,j)=>{
  const n = LEER.has(j) ? 0 : 3+Math.floor(rng()*3);
  return Array.from({length:n},(_,i)=> i===0 ? [0,0] : [(rng()*2-1)*0.085, (rng()*2-1)*0.75-0.25]);
});
const FUELL_JIT = Array.from({length:N_FUELL},(_,i)=> i===0 ? [0,0] : [(rng()*2-1)*0.085,(rng()*2-1)*0.75-0.25]);

function init(opts){
  const canvas=opts.canvas, W_PX=opts.width||1920, H_PX=opts.height||1080;
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true});
  renderer.setPixelRatio(opts.pixelRatio||1);
  renderer.setSize(W_PX,H_PX,false);
  renderer.setClearColor(0xFFFFFF,1);   // = --weiss, der Grund der Bühne: kein Kasten
  const scene=new THREE.Scene();
  /* Nebel in Weiß: das Bodenraster läuft weich aus statt an der Bildkante
     abzubrechen. Abstand wird je Bild an die Kamera gekoppelt. */
  scene.fog=new THREE.Fog(0xFFFFFF,100,220);
  const camera=new THREE.PerspectiveCamera(32,W_PX/H_PX,0.1,600);
  scene.add(new THREE.HemisphereLight(0xffffff,0xdfe8e7,0.85));
  const sun=new THREE.DirectionalLight(0xffffff,0.55); sun.position.set(40,80,60); scene.add(sun);
  const root=new THREE.Group(); root.rotation.x=-Math.PI/2; scene.add(root);
  const model=new THREE.Group(); model.position.set(-CENTER[0],-CENTER[1],-CENTER[2]); root.add(model);
  const grid=new THREE.GridHelper(220,44,CI.linie,CI.linieZart);
  grid.position.y=-CENTER[2]-0.15; scene.add(grid);

  /* ---- Gerät: fast unsichtbare Flächen + Kanten je Baugruppe ---- */
  function b64ToArr(b64,Ctor){const bin=atob(b64),n=bin.length,u8=new Uint8Array(n);
    for(let i=0;i<n;i++)u8[i]=bin.charCodeAt(i);return new Ctor(u8.buffer);}
  const fillMat=new THREE.MeshBasicMaterial({color:0xCFE9E6,transparent:true,opacity:0.03,
    depthWrite:false,side:THREE.DoubleSide,fog:false});
  const gruppeVon={}; Object.entries(GRUPPEN).forEach(([g,arr])=>arr.forEach(n=>gruppeVon[n]=g));
  const kantenMat={};
  for(const g of ["gehaeuse",...Object.keys(GRUPPEN)])
    kantenMat[g]=new THREE.LineBasicMaterial({color:new THREE.Color(FARBE_GRUPPE[g]),transparent:true,opacity:0.6,fog:false});
  const partObjects={};
  for(const [name,g] of Object.entries(DATA.groups)){
    const q=b64ToArr(g.pos,Uint16Array);
    const n=g.n,pos=new Float32Array(n*3),mn=g.min,mx=g.max;
    for(let i=0;i<n;i++){
      pos[i*3]=mn[0]+q[i*3]/65535*(mx[0]-mn[0]);
      pos[i*3+1]=mn[1]+q[i*3+1]/65535*(mx[1]-mn[1]);
      pos[i*3+2]=mn[2]+q[i*3+2]/65535*(mx[2]-mn[2]);
    }
    const IdxT=g.tw===4?Uint32Array:Uint16Array;
    const posAttr=new THREE.BufferAttribute(pos,3);
    const meshGeo=new THREE.BufferGeometry(); meshGeo.setAttribute('position',posAttr);
    meshGeo.setIndex(new THREE.BufferAttribute(b64ToArr(g.tri,IdxT),1));
    const edgeGeo=new THREE.BufferGeometry(); edgeGeo.setAttribute('position',posAttr);
    edgeGeo.setIndex(new THREE.BufferAttribute(b64ToArr(g.edge,IdxT),1));
    const grp=new THREE.Group();
    grp.add(new THREE.Mesh(meshGeo,fillMat));
    grp.add(new THREE.LineSegments(edgeGeo,kantenMat[gruppeVon[name]||"gehaeuse"]));
    partObjects[name]=grp;
  }
  function pivotGroup(parts,px,py,pz){
    const pv=new THREE.Group(); pv.position.set(px,py,pz);
    const inner=new THREE.Group(); inner.position.set(-px,-py,-pz);
    pv.add(inner); parts.forEach(n=>inner.add(partObjects[n])); model.add(pv); return pv;
  }
  const deckelPivot=pivotGroup(DECKEL_PARTS,HINGE[0],HINGE[1],HINGE[2]);
  const carouselPivot=pivotGroup(CAROUSEL_PARTS,CAROUSEL_AXIS[0],CAROUSEL_AXIS[1],0);
  const liftGroup=new THREE.Group(); LIFT_PARTS.forEach(n=>liftGroup.add(partObjects[n])); model.add(liftGroup);
  const trGroup=new THREE.Group(); TR_PARTS.forEach(n=>trGroup.add(partObjects[n])); model.add(trGroup);
  for(const obj of Object.values(partObjects)) if(!obj.parent) model.add(obj);

  /* ---- Pfade ---- */
  const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
  const flightCurve=new THREE.CatmullRomCurve3([V3(6.5,0,29),V3(3,0,35),V3(-8,0,38),V3(-26,0,40),V3(-38.2,0,38.5)]);
  const chuteCurve=new THREE.CatmullRomCurve3([V3(-38.2,0,38.5),V3(-39.6,0,33),V3(-40.3,0,26),V3(-40.4,0,18),V3(-40.4,0,12),V3(-40.4,0,8.7)]);
  const slideCurve=new THREE.CatmullRomCurve3([V3(-22.3,0,18.3),V3(-19.2,0,16.4),V3(-16.1,0,14.5),V3(-12.9,0,12.6),V3(-9.8,0,10.7)]);
  const dropCurve=new THREE.CatmullRomCurve3([V3(-9.8,0,10.7),V3(-8.6,0,8.5),V3(-7.8,0,5.0),V3(-7.6,0,2.9)]);
  /* Wartepositionen im Puffer: hintereinander vor der Klappe */
  const PUFFER_U=[0.885,0.805,0.725];
  const AUF=V3(0,0,0.45);   // Tablette liegt auf der Rutsche, Mitte eine halbe Dicke darüber
  const rutschPunkt=u=>slideCurve.getPoint(u).add(AUF);
  const CUP_OFF=[[0,0],[0.55,0.95],[0.45,-0.95]];

  /* ---- Klappe des Puffers: im CAD nicht als eigenes Teil vorhanden, darum
     vereinfacht als Platte am Ende der Rutsche. Sie hält die Tabletten, bis
     die Dosis vollständig ist. ---- */
  const KL_POS=slideCurve.getPoint(0.95);
  const klappePivot=new THREE.Group(); klappePivot.position.set(KL_POS.x,0,KL_POS.z+0.9+0.35);
  {
    const plat=new THREE.BoxGeometry(0.16,2.9,1.8);
    const m=new THREE.Mesh(plat,new THREE.MeshBasicMaterial({color:CI.petrolHell,transparent:true,opacity:0.35,depthWrite:false,fog:false}));
    m.position.set(0,0,-0.9);
    const k=new THREE.LineSegments(new THREE.EdgesGeometry(plat),kantenMat.rutsche);
    k.position.copy(m.position);
    klappePivot.add(m); klappePivot.add(k);
  }
  model.add(klappePivot);

  /* ---- Becher: Körper1:9 hat als Drehteil kaum Kanten (nur Rand und
     Boden). Ein zarter Mantel macht ihn als Becher lesbar. ---- */
  const becherMat=new THREE.MeshBasicMaterial({color:CI.petrolHell,transparent:true,opacity:0.16,depthWrite:false,side:THREE.DoubleSide,fog:false});
  {
    const m=new THREE.Mesh(new THREE.CylinderGeometry(3.15,2.7,4.4,48,1,true),becherMat);
    m.rotation.x=Math.PI/2; m.position.set(-7.665,0,3.05);
    model.add(m);
  }

  /* ---- Packung: Faltschachtel mit Farbband und Data-Matrix-Code, ohne Schrift ---- */
  const PKG_POS=[6.5,0,28], BK_Y=1.14;   // höher als im Original: unten steht im Film der Untertitel
  const F_FARBE=fachFarbe(F_FACH);
  const hex=c=>'#'+c.toString(16).padStart(6,'0');
  function matrixPattern(ctx,x0,y0,size,seed){
    const N=14,px=size/N; let rs=seed;
    const rnd=()=>(rs=(rs*1103515245+12345)&0x7fffffff)/0x7fffffff;
    ctx.fillStyle=hex(CI.tinte);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const border=(x===0||y===N-1)?1:(y===0)?(x%2===0?1:0):(x===N-1)?(y%2===1?1:0):-1;
      const on=border===-1?rnd()>0.5:border===1;
      if(on)ctx.fillRect(x0+x*px,y0+y*px,px+0.5,px+0.5);
    }
  }
  function frontTexture(seed){
    const cv=document.createElement('canvas'); cv.width=448; cv.height=672;
    const c=cv.getContext('2d');
    c.fillStyle='#ffffff'; c.fillRect(0,0,448,672);
    c.fillStyle=hex(F_FARBE); c.fillRect(0,0,448,150);
    /* Druck nur angedeutet: graue Balken statt Wörtern */
    c.fillStyle=hex(CI.linie); c.fillRect(30,196,250,30); c.fillRect(30,246,170,22);
    c.fillStyle='#ffffff'; c.fillRect(214,400,206,206);
    matrixPattern(c,224,410,186,seed);
    c.strokeStyle=hex(CI.linie); c.lineWidth=4; c.strokeRect(2,2,444,668);
    const tex=new THREE.CanvasTexture(cv); tex.anisotropy=4; return tex;
  }
  function plainTexture(){
    const cv=document.createElement('canvas'); cv.width=64; cv.height=64;
    const c=cv.getContext('2d'); c.fillStyle='#F4F7F7'; c.fillRect(0,0,64,64);
    c.fillStyle=hex(F_FARBE); c.fillRect(0,0,64,14);
    return new THREE.CanvasTexture(cv);
  }
  const pkg=(function(){
    const g=new THREE.Group(); g.position.set(PKG_POS[0],PKG_POS[1],PKG_POS[2]);
    const w=2.2,d=5.6,hh=8.4;
    const box=new THREE.BoxGeometry(w,d,hh);
    const side=new THREE.MeshLambertMaterial({map:plainTexture(),transparent:true,opacity:0});
    const top=new THREE.MeshLambertMaterial({color:F_FARBE,transparent:true,opacity:0});
    g.add(new THREE.Mesh(box,[side,side,side,side,top,side]));
    const edgeMat=new THREE.LineBasicMaterial({color:0x9FB3B2,transparent:true,opacity:0});
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(box),edgeMat));
    const label=new THREE.Mesh(new THREE.PlaneGeometry(d*0.98,hh*0.98),
      new THREE.MeshLambertMaterial({map:frontTexture(12345),transparent:true,opacity:0}));
    label.rotation.y=Math.PI/2; label.rotation.z=Math.PI/2;
    label.position.set(w/2+0.02,0,0); g.add(label);
    const bk=new THREE.Group();
    const bMat=new THREE.LineBasicMaterial({color:CI.petrolText,transparent:true,opacity:0});
    const L=1.4,a=0.45;
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([sy,sz])=>{
      const p=new Float32Array([0,sy*L,sz*(L-a),0,sy*L,sz*L,0,sy*(L-a),sz*L]);
      const ge=new THREE.BufferGeometry(); ge.setAttribute('position',new THREE.BufferAttribute(p,3));
      bk.add(new THREE.Line(ge,bMat));
    });
    bk.position.set(w/2+0.08,BK_Y,-2.04); bk.renderOrder=10; bk.children.forEach(c=>c.renderOrder=10); g.add(bk);
    const laserMat=new THREE.MeshBasicMaterial({color:CI.petrol,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide});
    const laser=new THREE.Mesh(new THREE.BoxGeometry(0.04,2.6,0.14),laserMat);
    laser.position.set(w/2+0.1,BK_Y,-2.04); laser.renderOrder=10; g.add(laser);
    g.userData={side,top,edgeMat,label,bMat,bk,laser,laserMat};
    model.add(g); return g;
  })();

  /* ---- Tabletten ---- */
  const halTex={};
  function haloTex(c){
    if(halTex[c]) return halTex[c];
    const col=new THREE.Color(c), css=[col.r,col.g,col.b].map(v=>Math.round(v*255)).join(',');
    const cv=document.createElement('canvas');cv.width=cv.height=64;
    const cx=cv.getContext('2d'); const gr=cx.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba('+css+',.34)'); gr.addColorStop(0.45,'rgba('+css+',.13)'); gr.addColorStop(1,'rgba('+css+',0)');
    cx.fillStyle=gr; cx.fillRect(0,0,64,64);
    return halTex[c]=new THREE.CanvasTexture(cv);
  }
  const kernGeo=new THREE.SphereGeometry(0.46,24,16);
  function makeTablet(c){
    const g=new THREE.Group();
    /* Licht summiert sich oben auf rund 1,4: Farbe gedämpft, sonst läuft der
       Kanal über und Petrol kippt ins Türkis, Bernstein ins Zitronengelb. */
    const core=new THREE.Mesh(kernGeo,
      new THREE.MeshLambertMaterial({color:new THREE.Color(c).multiplyScalar(0.64),emissive:new THREE.Color(c).multiplyScalar(0.12)}));
    core.scale.set(1.25,1.25,0.7); g.add(core);
    const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:haloTex(c),transparent:true,opacity:0,depthWrite:false,fog:false}));
    halo.scale.set(3,3,1); g.add(halo);
    model.add(g); return g;
  }
  /* bestand[j][i]: Tablette i im Fach j. Die erste (i=0) liegt in der Mitte —
     sie holt der Greifer. */
  const bestand=BESTAND.map((jit,j)=>jit.map(()=>makeTablet(fachFarbe(j))));
  const fuell=FUELL_JIT.map(()=>makeTablet(F_FARBE));
  /* Die Tabletten der Griffe 1–3 bilden die Dosis; Griff 4 hält seine fest. */
  const griffTab=GRIFFE.map(g=>bestand[g.fach][0]);

  /* ---- Prüfring am Saugnapf: „jeder Griff wird von Sensoren geprüft“ ---- */
  const ringMat=new THREE.MeshBasicMaterial({color:CI.petrol,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,fog:false});
  const ring=new THREE.Mesh(new THREE.RingGeometry(0.9,0.98,64),ringMat);
  ring.renderOrder=12; scene.add(ring);


  /* ---- Magazin: Summe ruhiger Drehschritte ---- */
  const DREHUNGEN=[[DREH_A,3],[DREH_B,4]];
  GRIFFE.slice(0,3).forEach(g=>DREHUNGEN.push([zyk(g,G.IDX),1]));
  function carouselRot(t){
    let R=0; for(const [ph,n] of DREHUNGEN) R+=n*DLT*ioc(seg(t,ph)); return R;
  }
  const fachPunkt=(j,R,jit,z)=>{
    const phi=PHI0-j*DLT+R+jit[0], r=R0+jit[1];
    return V3(CAROUSEL_AXIS[0]-r*Math.cos(phi),-r*Math.sin(phi),z);
  };
  function liftZ(t){
    let lz=0;
    for(const g of GRIFFE){
      const dn=ioc(seg(t,zyk(g,G.DOWN))), up=ioc(seg(t,zyk(g,G.UP)));
      lz+=LIFT_TRAVEL*(dn-Math.min(dn,up));
    }
    return Math.max(lz,LIFT_TRAVEL);
  }

  function betont(name,t){
    let b=0;
    for(const [a,e] of BETONT[name]) b=Math.max(b,io(seg(t,[a-0.1,a+0.6]))*(1-io(seg(t,[e-0.2,e+0.5]))));
    return b;
  }

  function evalMachine(t){
    /* Deckel des Auffüllschachts */
    const a=ioc(seg(t,DECKEL[0]))*(1-ioc(seg(t,DECKEL[1])));
    deckelPivot.rotation.y=-a*THREE.MathUtils.degToRad(72);
    const R=carouselRot(t); carouselPivot.rotation.z=R;
    const lz=liftZ(t); liftGroup.position.z=lz;
    let trF=0;
    for(const g of GRIFFE){ if(g.halten) continue;
      const tin=ioc(seg(t,zyk(g,G.TRIN))), tout=ioc(seg(t,zyk(g,G.TROUT))); trF+=tin-Math.min(tin,tout); }
    trGroup.position.y=TR_START+(TR_END-TR_START)*clamp01(trF);
    /* Klappe steht senkrecht zur Rutsche (die fällt mit etwa 31° zur
       Ausgabe) und schwingt zum Öffnen talwärts nach oben. */
    const kl=ioc(seg(t,KLAPPE))*(1-ioc(seg(t,[33.2,33.9])));
    klappePivot.rotation.set(0,THREE.MathUtils.degToRad(31),0);
    klappePivot.rotateY(-kl*THREE.MathUtils.degToRad(68));

    /* Packung: erscheint, Code wird gelesen, verschwindet nach dem Einwerfen */
    {
      const appear=io(seg(t,[LESEN[0]-0.5,LESEN[0]+0.2]));
      const keep=(1-io(seg(t,[FLUG0+(N_FUELL-1)*ABSTAND+0.2,FLUG0+(N_FUELL-1)*ABSTAND+0.8])))*appear;
      pkg.visible=keep>0.01;
      if(pkg.visible){
        pkg.position.z=PKG_POS[2]+Math.sin(t*0.9)*0.2;
        const liest=t>LESEN[0]+0.1&&t<LESEN[1]+0.2;
        const pulse=liest?(0.5+0.5*Math.sin(t*7)):0;
        const u=pkg.userData;
        u.side.opacity=keep; u.top.opacity=keep; u.label.material.opacity=keep;
        u.edgeMat.opacity=0.9*keep;
        u.bMat.opacity=(liest?0.5+0.5*pulse:0)*keep;
        const sc=1+0.06*pulse; u.bk.scale.set(1,sc,sc);
        const sw=seg(t,[LESEN[0]+0.15,LESEN[1]]);
        u.laserMat.opacity=(liest?0.85*Math.sin(Math.PI*sw):0)*keep;
        u.laser.position.z=-2.04+1.25-2.5*io(sw);
      }
    }

    /* Bestand im Magazin (ohne die gegriffenen) */
    bestand.forEach((tabs,j)=>tabs.forEach((tb,i)=>{
      if(i===0&&griffTab.includes(tb)) return;
      tb.visible=true; tb.position.copy(fachPunkt(j,R,BESTAND[j][i],8.7)); tb.children[1].material.opacity=0;
    }));
    /* Befüllen: Flug aus der Packung, Fall durch den Auffüllschacht ins Fach */
    fuell.forEach((tb,i)=>{
      const dep=FLUG0+i*ABSTAND, land=dep+FLUG+FALL;
      let tp, h=0.9;
      if(t<dep-0.15){tb.visible=false;return;}
      if(t<dep+FLUG) tp=flightCurve.getPoint(io(seg(t,[dep,dep+FLUG])));
      else if(t<land){ const u=seg(t,[dep+FLUG,land]); tp=chuteCurve.getPoint(ei(u)*0.92+0.08*io(u)); }
      else { tp=fachPunkt(F_FACH,R,FUELL_JIT[i],8.7); h=0.9*(1-io(seg(t,[land,land+0.8]))); }
      tb.visible=true; tb.position.copy(tp); tb.children[1].material.opacity=h;
    });
    /* Gegriffene Tabletten */
    GRIFFE.forEach((g,k)=>{
      const tb=griffTab[k], z=zyk.bind(null,g);
      let tp, h=0.9, hs=1;
      if(t<z(G.GRAB)[1]){
        let phi=PHI0-g.fach*DLT+R;
        phi-=PHI0*io(seg(t,[z(G.DOWN)[1],z(G.GRAB)[1]]));   // genau unter den Saugnapf
        tp=V3(CAROUSEL_AXIS[0]-R0*Math.cos(phi),-R0*Math.sin(phi),8.7);
        h=0.9*io(seg(t,[z(G.DOWN)[0],z(G.GRAB)[0]]));
      } else if(g.halten||t<z(G.REL)[0]){ tp=V3(-22.3,0,8.9+(lz-LIFT_TRAVEL)); }
      else if(t<z(G.REL)[1]){ const f=ei(seg(t,z(G.REL))); tp=V3(-22.3,0,(8.9-LIFT_TRAVEL)+f*(18.3-(8.9-LIFT_TRAVEL))); }
      else if(t<z(G.SLIDE)[1]){ tp=rutschPunkt(PUFFER_U[k]*io(seg(t,z(G.SLIDE)))); }
      else if(t<AUSGABE0+k*AUSGABE_ABST){ tp=rutschPunkt(PUFFER_U[k]); h=0.9*(1-io(seg(t,[z(G.SLIDE)[1],z(G.SLIDE)[1]+1.0]))); }
      else {
        /* Klappe offen: erst bis ans Ende der Rutsche, dann in den Becher */
        const t0=AUSGABE0+k*AUSGABE_ABST, t1=t0+0.35*(1+k*0.6), t2=t1+0.5;
        if(t<t1) tp=rutschPunkt(lerp(PUFFER_U[k],1,ei(seg(t,[t0,t1]))));
        else if(t<t2){ const u=seg(t,[t1,t2]); tp=dropCurve.getPoint(ei(u)); tp.x+=CUP_OFF[k][0]*io(u); tp.y+=CUP_OFF[k][1]*io(u); }
        else { tp=V3(-7.6+CUP_OFF[k][0],CUP_OFF[k][1],2.9); const d=t-t2; hs=1+0.25*Math.max(0,Math.sin(d*3))*Math.max(0,1-d/1.6); }
      }
      tb.visible=true; tb.position.copy(tp);
      tb.children[1].material.opacity=h; tb.children[1].scale.set(3*hs,3*hs,1);
    });

    /* Prüfring: kurz nach dem Ansaugen, wächst und vergeht */
    {
      let o=0, s=1;
      for(const g of GRIFFE){
        const t0=zyk(g,G.GRAB)[1]-0.1, u=seg(t,[t0,t0+0.9]);
        if(u>0&&u<1){ o=Math.max(o,0.85*Math.sin(Math.PI*u)); s=1+0.9*io(u); }
      }
      ringMat.opacity=o;
      const p=V3(-22.3,0,8.9+(lz-LIFT_TRAVEL)+0.2); model.localToWorld(p);
      ring.position.copy(p); ring.scale.set(s,s,s); ring.quaternion.copy(camera.quaternion);
    }

    /* Hervorhebung: die besprochene Baugruppe kräftig, das Gehäuse tritt zurück */
    const einblick=io(seg(t,[1.0,4.0]));
    kantenMat.gehaeuse.opacity=lerp(0.55,0.2,einblick);
    kantenMat.schacht.opacity=lerp(0.55,0.3,einblick)+0.6*betont("schacht",t);
    kantenMat.magazin.opacity=0.5+0.45*betont("magazin",t);
    kantenMat.greifer.opacity=0.55+0.45*betont("greifer",t);
    kantenMat.rutsche.opacity=0.38+0.55*betont("rutsche",t);
    kantenMat.becher.opacity=0.3+0.65*betont("becher",t);
    becherMat.opacity=0.10+0.18*betont("becher",t);
  }

  /* ---- Kamera: Einstellungen je Satz, dazwischen ruhige Fahrten ----
     az/el in Bogenmaß um das Ziel (x,y,z, Weltkoordinaten), r = Abstand. */
  const CAMS=[
    {t:0.0,  az:0.80,el:0.34,r:128,x:2,  y:1,  z:0},   // ganzes Gerät
    {t:7.1,  az:1.00,el:0.64,r:70, x:-6, y:-3, z:0},   // hinein, von oben aufs Magazin
    {t:8.6,  az:0.62,el:0.28,r:84, x:7,  y:9.5,z:0},   // Auffüllschacht und Packung
    {t:12.6, az:0.56,el:0.27,r:82, x:6,  y:9.5,z:0},
    {t:14.2, az:0.95,el:0.14,r:40, x:0.5,y:-1.7,z:0},  // nah an den Sauggreifer
    {t:18.6, az:1.02,el:0.13,r:38, x:0.5,y:-1.7,z:0},
    {t:22.6, az:1.20,el:0.13,r:38, x:4,  y:-2, z:0},
    {t:24.4, az:1.36,el:0.13,r:34, x:9,  y:-3.5,z:0},  // Rutsche, Puffer vor der Klappe
    {t:28.5, az:1.42,el:0.13,r:33, x:10, y:-4, z:0},
    {t:29.8, az:1.40,el:0.10,r:40, x:12, y:-9.5,z:0},  // Puffer und Becher
    {t:34.6, az:1.44,el:0.10,r:39, x:12, y:-9.5,z:0},
    {t:36.6, az:0.98,el:0.13,r:38, x:0.5,y:-1.7,z:0},  // Schluss: Greifer
    {t:41.2, az:1.10,el:0.12,r:36, x:0.5,y:-1.5,z:0},
    {t:42.0, az:1.10,el:0.12,r:36, x:0.5,y:-1.5,z:0},
  ];
  function evalCamera(t,fest){
    let i=0;
    while(i<CAMS.length-2&&t>=CAMS[i+1].t)i++;
    let a=CAMS[i],b=CAMS[i+1];
    if(fest){a=b=fest;}   // nur zum Ausprobieren einer Einstellung (render.mjs)
    const u=fest?0:ioc((t-a.t)/(b.t-a.t));
    const az=lerp(a.az,b.az,u), el=lerp(a.el,b.el,u), r=lerp(a.r,b.r,u);
    const tx=lerp(a.x,b.x,u),ty=lerp(a.y,b.y,u),tz=lerp(a.z,b.z,u);
    camera.position.set(tx+r*Math.cos(el)*Math.cos(az),ty+r*Math.sin(el),tz+r*Math.cos(el)*Math.sin(az));
    camera.lookAt(tx,ty,tz);
    scene.fog.near=r+20; scene.fog.far=r+150;
    camera.updateMatrixWorld();
  }

  /* ---- Anker für die HTML-Etiketten (Modellkoordinaten) ---- */
  function ankerPunkte(t){
    const lz=liftZ(t);
    return {
      magazin:V3(-26.4,-7.6,8.9),        // Boden eines Fachs vorn, zwischen den Tabletten
      schacht:V3(-36.2,-4.4,33.0),
      greifer:V3(-22.3,-0.4,20.6+(lz-LIFT_TRAVEL)-10),
      puffer:slideCurve.getPoint(0.8).add(V3(0,-1.4,0.4)),
      becher:V3(-7.6,-3.2,4.4),
    };
  }
  function anker(t){
    evalMachine(t); evalCamera(t); scene.updateMatrixWorld(true);
    const aus={};
    for(const [n,p] of Object.entries(ankerPunkte(t))){
      model.localToWorld(p); p.project(camera);
      aus[n]=[Math.round((p.x+1)/2*W_PX), Math.round((1-p.y)/2*H_PX)];
    }
    return aus;
  }

  function renderAt(t,fest){
    evalCamera(t,fest); evalMachine(t);
    renderer.render(scene,camera);
  }
  renderAt(0);
  return {renderAt, anker, DURATION};
}
window.SophAnim={init, DURATION, GRIFFE, G};
})();
