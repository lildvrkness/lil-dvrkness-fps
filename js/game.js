import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

const $ = (id) => document.getElementById(id);
const scene = new THREE.Scene();
// Procedural purple-black Void skybox: lightweight canvas texture, no extra geometry.
function makeVoidSky(){
  const c=document.createElement('canvas');c.width=1024;c.height=512;
  const ctx=c.getContext('2d');
  const g=ctx.createLinearGradient(0,0,0,512);
  g.addColorStop(0,'#030108');g.addColorStop(.48,'#10051d');g.addColorStop(1,'#020107');
  ctx.fillStyle=g;ctx.fillRect(0,0,1024,512);
  const clouds=[[160,180,260,'rgba(67,18,112,.25)'],[430,270,300,'rgba(35,12,76,.30)'],[720,150,250,'rgba(93,24,132,.22)'],[900,330,280,'rgba(43,15,91,.28)'],[560,80,180,'rgba(80,26,125,.15)']];
  for(const [x,y,r,color] of clouds){const cg=ctx.createRadialGradient(x,y,4,x,y,r);cg.addColorStop(0,color);cg.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=cg;ctx.fillRect(x-r,y-r,r*2,r*2);}
  for(let i=0;i<850;i++){const x=Math.random()*1024,y=Math.random()*512,a=.15+Math.random()*.65,sz=Math.random()<.94?1:2;ctx.fillStyle=`rgba(${150+Math.floor(Math.random()*90)},${115+Math.floor(Math.random()*90)},255,${a})`;ctx.fillRect(x,y,sz,sz);}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.mapping=THREE.EquirectangularReflectionMapping;return t;
}
const voidSky=makeVoidSky();scene.background=voidSky;
scene.fog = new THREE.FogExp2(0x10071c, 0.022);

const camera = new THREE.PerspectiveCamera(76, innerWidth / innerHeight, 0.1, 180);
camera.position.set(0, 1.7, 8);
scene.add(camera); // Required: the camera's child weapon must be in the scene graph to render.

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
// Cap internal resolution: high-DPI displays can otherwise render several million unnecessary pixels.
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.setSize(innerWidth, innerHeight);
// Static architecture uses baked-looking ambient/emissive detail instead of costly real-time shadows.
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.28;
$('game').prepend(renderer.domElement);

// Use the crosshair already present in index.html; the previous injected overlay
// duplicated it and left the original HUD reticle near the bottom of the screen.
const crosshair = document.querySelector('#hud .crosshair');
if (crosshair) {
  Object.assign(crosshair.style, {
    position: 'fixed', left: '50%', top: '50%', bottom: 'auto',
    transform: 'translate(-50%, -50%)', zIndex: '30', pointerEvents: 'none'
  });
}
const boostHud=document.createElement('div');boostHud.id='void-boost-hud';
Object.assign(boostHud.style,{display:'none',position:'fixed',left:'50%',top:'calc(50% + 24px)',transform:'translateX(-50%)',zIndex:'30',pointerEvents:'none',color:'#d9b5ff',font:'600 11px/1.5 Arial,sans-serif',letterSpacing:'1.5px',textAlign:'center',textShadow:'0 0 8px #8d28d5',whiteSpace:'pre-line'});
document.body.appendChild(boostHud);
const weaponHud=document.createElement('div');Object.assign(weaponHud.style,{display:'none',position:'fixed',right:'28px',bottom:'72px',zIndex:'30',pointerEvents:'none',color:'#d9b5ff',font:'700 12px/1.5 Arial,sans-serif',letterSpacing:'1.8px',textAlign:'right',textShadow:'0 0 9px #8d28d5'});document.body.appendChild(weaponHud);
// The old extra HUD card duplicated ammo/reserve and obscured the original health display.
// Armor is shown as a slim bar directly above the existing health bar instead.
const extraHud=document.createElement('div');

const armorHud=document.createElement('div');
armorHud.id='void-armor-hud';
Object.assign(armorHud.style,{display:'flex',alignItems:'center',gap:'6px',width:'100%',height:'7px',boxSizing:'border-box',marginBottom:'3px',font:'600 9px/1 Arial,sans-serif',letterSpacing:'.5px',color:'#d9b5ff',textShadow:'0 0 5px #8d28d5'});
const armorTrack=document.createElement('div');
Object.assign(armorTrack.style,{height:'4px',flex:'1',background:'rgba(12,7,20,.9)',border:'1px solid rgba(157,91,220,.55)',borderRadius:'3px',overflow:'hidden'});
const armorFill=document.createElement('div');
Object.assign(armorFill.style,{height:'100%',width:'0%',background:'linear-gradient(90deg,#6426a0,#c58aff)',boxShadow:'0 0 7px #a84cff'});
armorTrack.appendChild(armorFill);
const armorValue=document.createElement('span');armorValue.textContent='0';armorValue.style.minWidth='18px';armorValue.style.textAlign='right';
armorHud.append(armorTrack,armorValue);
const existingHealthBar=$('healthbar');
if(existingHealthBar&&existingHealthBar.parentElement){
  const healthContainer=existingHealthBar.parentElement;
  healthContainer.insertBefore(armorHud,existingHealthBar);
  if(getComputedStyle(healthContainer).position==='static')healthContainer.style.position='relative';
}
// Remove the obsolete HUD labels wherever they are authored (the legacy footer
// can live outside #hud in index.html). Watch for late UI updates as well.
const legacyHudText=/\b(?:VOID\s*ROUNDS|VIOLET[\s-]*3|HAND\s*CANNON)\b/i;
function stripLegacyHudText(root=document.body){
  if(!root)return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  const remove=[];
  while(walker.nextNode())if(legacyHudText.test(walker.currentNode.nodeValue||''))remove.push(walker.currentNode);
  for(const node of remove)node.remove();
}
stripLegacyHudText();
const legacyHudObserver=new MutationObserver(()=>stripLegacyHudText());
legacyHudObserver.observe(document.body,{childList:true,subtree:true,characterData:true});
const weaponSlotsHud=document.createElement('div');
Object.assign(weaponSlotsHud.style,{display:'none',position:'fixed',right:'24px',top:'82px',minWidth:'275px',zIndex:'30',pointerEvents:'none',padding:'9px 12px',border:'1px solid rgba(167,91,220,.42)',borderRadius:'7px',background:'rgba(8,4,15,.72)',color:'#d9c4ed',font:'600 10px/1.45 Arial,sans-serif',letterSpacing:'.7px',textShadow:'0 0 7px #542080'});
document.body.appendChild(weaponSlotsHud);
const bossHud=document.createElement('div');Object.assign(bossHud.style,{display:'none',position:'fixed',left:'50%',top:'34px',transform:'translateX(-50%)',width:'min(440px,55vw)',zIndex:'31',pointerEvents:'none',textAlign:'center',color:'#e9caff',font:'700 12px Arial,sans-serif',letterSpacing:'2px',textShadow:'0 0 9px #a22cff'});bossHud.innerHTML='<div id="void-boss-name" style="margin-bottom:7px">VOID TITAN</div><div style="height:8px;background:#160b20;border:1px solid #8e35c4"><div id="void-boss-health" style="height:100%;width:100%;background:linear-gradient(90deg,#542080,#df8aff);"></div></div>';document.body.appendChild(bossHud);

const controls = new PointerLockControls(camera, renderer.domElement);
// Slightly reduce mouse-look sensitivity to avoid abrupt camera swings from small mouse movements.
controls.pointerSpeed = 0.72;
const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const keys = {};
let started = false, paused = false, gameOver = false;
let health = 100, maxHealth = 100, armor = 0, ammo = 30, reserve = 120, wave = 1, score = 0;
const MAG_SIZE = 30, BASE_MAX_HEALTH = 100;
let fireBoostTimer = 0, damageBoostTimer = 0, reloadBoostTimer = 0;
let activeWeapon='rifle', jumpVelocity=0, jumpHeight=0, bossWaveActive=false;
const weaponStates={
  rifle:{unlocked:true,ammo:30,reserve:120},
  shotgun:{unlocked:false,ammo:5,reserve:25},
  smg:{unlocked:false,ammo:50,reserve:200},
  rocket:{unlocked:false,ammo:1,reserve:4}
};
const weaponDefs={
  rifle:{name:'DVRK ENERGY RIFLE',mag:30,interval:.105,reload:.95,damage:30,head:70,unlock:1,capacity:120},
  shotgun:{name:'VOIDBREAKER SHOTGUN',mag:5,interval:.82,reload:1.45,damage:16,head:24,unlock:5,capacity:25},
  smg:{name:'NIGHTFALL SMG',mag:50,interval:.075,reload:1.1,damage:20,head:40,unlock:10,capacity:200},
  rocket:{name:'RIFTMAKER ROCKET LAUNCHER',mag:1,interval:1.25,reload:1.8,damage:420,head:420,unlock:20,capacity:4}
};
const weaponOrder=['rifle','shotgun','smg','rocket'];
const pickups = [];
let shootCooldown = 0, reloadTimer = 0, spawnTimer = 0, messageTimer = 0;
let spawnQueue = [], spawnQueueTimer = 0, muzzleFlashTimer = 0, tracerCursor = 0;
let isFiring = false;
const enemies = [], effects = [], obstacles = [];
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
const lastSafePlayerPosition = new THREE.Vector3(0,1.7,8);
const arenaRadius = 46;

scene.add(new THREE.HemisphereLight(0xb99bd8, 0x100714, 1.45));
const ambient = new THREE.AmbientLight(0x70438f, 0.48); scene.add(ambient);
const moon = new THREE.DirectionalLight(0xd8c5ff, 1.05);
moon.position.set(-12, 24, 8); scene.add(moon);
// Keep only the two large atmospheric lights; small architectural accents are emissive materials.
const purpleLight = new THREE.PointLight(0x8c22ff, 58, 76, 1.7); purpleLight.position.set(0,8,0); scene.add(purpleLight);

// Procedural, shared surface maps keep the world textured without downloading image assets.
function makeStoneTexture(){
  const c=document.createElement('canvas');c.width=512;c.height=512;
  const ctx=c.getContext('2d');ctx.fillStyle='#211b29';ctx.fillRect(0,0,512,512);
  const rows=8,cols=6,bh=512/rows,bw=512/cols;
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const offset=(y%2)*-bw*.5, px=x*bw+offset;
    const shade=25+Math.floor(Math.random()*17);
    ctx.fillStyle=`rgb(${shade},${shade-3},${shade+8})`;
    ctx.fillRect(px+2,y*bh+2,bw-4,bh-4);
    ctx.strokeStyle='rgba(3,2,8,.72)';ctx.lineWidth=4;ctx.strokeRect(px+2,y*bh+2,bw-4,bh-4);
    ctx.strokeStyle='rgba(151,119,170,.10)';ctx.lineWidth=1;ctx.strokeRect(px+5,y*bh+5,bw-10,bh-10);
  }
  for(let i=0;i<9500;i++){const v=Math.random();ctx.fillStyle=v>.5?'rgba(190,165,205,.075)':'rgba(0,0,0,.12)';ctx.fillRect(Math.random()*512,Math.random()*512,1+Math.random()*2,1+Math.random()*2);}
  // Fine hairline fractures add age without creating extra scene objects.
  for(let i=0;i<26;i++){
    let x=Math.random()*512,y=Math.random()*512;
    ctx.beginPath();ctx.moveTo(x,y);
    for(let j=0;j<4;j++){x+=(Math.random()-.5)*25;y+=8+Math.random()*17;ctx.lineTo(x,y);}
    ctx.strokeStyle='rgba(5,2,12,.55)';ctx.lineWidth=1.2;ctx.stroke();
  }
  const texture=new THREE.CanvasTexture(c);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  return texture;
}

// Build the shared texture before creating any materials that use it.
const stoneTexture=makeStoneTexture();

// Shared procedural floor atlas: large worn flagstones with chipped seams and hairline cracks.
function makeFloorTexture(){
  const c=document.createElement('canvas');c.width=512;c.height=512;
  const ctx=c.getContext('2d');ctx.fillStyle='#09070f';ctx.fillRect(0,0,512,512);
  const cols=5,rows=5,cw=512/cols,ch=512/rows;
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const ox=(y%2)*-cw*.5,px=x*cw+ox,py=y*ch;
    const n=34+Math.floor(Math.random()*17);
    ctx.fillStyle=`rgb(${n},${n-2},${n+7})`;ctx.fillRect(px+3,py+3,cw-6,ch-6);
    ctx.strokeStyle='rgba(2,1,7,.9)';ctx.lineWidth=5;ctx.strokeRect(px+3,py+3,cw-6,ch-6);
    ctx.strokeStyle='rgba(150,112,174,.13)';ctx.lineWidth=1;ctx.strokeRect(px+7,py+7,cw-14,ch-14);
    for(let k=0;k<95;k++){
      const gx=px+8+Math.random()*(cw-16),gy=py+8+Math.random()*(ch-16);
      ctx.fillStyle=Math.random()>.5?'rgba(190,165,205,.07)':'rgba(0,0,0,.16)';ctx.fillRect(gx,gy,1+Math.random()*2,1+Math.random()*2);
    }
    if(Math.random()<.8){
      let fx=px+cw*(.2+Math.random()*.6),fy=py+ch*(.2+Math.random()*.45);
      ctx.beginPath();ctx.moveTo(fx,fy);
      for(let k=0;k<4;k++){fx+=(Math.random()-.5)*19;fy+=5+Math.random()*13;ctx.lineTo(fx,fy);}
      ctx.strokeStyle='rgba(3,1,9,.72)';ctx.lineWidth=1.5;ctx.stroke();
    }
  }
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(11,11);t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t;
}
function makeShadowTexture(){
  const c=document.createElement('canvas');c.width=256;c.height=256;const ctx=c.getContext('2d');
  ctx.fillStyle='#100b18';ctx.fillRect(0,0,256,256);
  for(let i=0;i<5200;i++){const a=Math.random()*.12;ctx.fillStyle=Math.random()>.5?`rgba(125,76,151,${a})`:`rgba(0,0,0,${a*1.8})`;ctx.fillRect(Math.random()*256,Math.random()*256,1+Math.random()*3,1+Math.random()*3);}
  // Fine, subdued violet fissures are baked into the shared map rather than added as meshes.
  for(let i=0;i<18;i++){let x=Math.random()*256,y=Math.random()*256;ctx.beginPath();ctx.moveTo(x,y);for(let k=0;k<4;k++){x+=(Math.random()-.5)*18;y+=(Math.random()-.5)*20;ctx.lineTo(x,y);}ctx.strokeStyle='rgba(105,35,151,.24)';ctx.lineWidth=.8;ctx.stroke();}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
}
const floorTexture=makeFloorTexture();
const shadowTexture=makeShadowTexture();

// Restore the courtyard floor, ritual rings, and central Void opening.
const floor=new THREE.Mesh(
  new THREE.CircleGeometry(48,96),
  new THREE.MeshStandardMaterial({map:floorTexture,bumpMap:floorTexture,bumpScale:.075,color:0xaaa0b3,roughness:.96,metalness:.08,emissive:0x05030a})
);
floor.rotation.x=-Math.PI/2;scene.add(floor);
const outerRim=new THREE.Mesh(new THREE.TorusGeometry(43,.18,8,160),new THREE.MeshBasicMaterial({color:0x42105f,transparent:true,opacity:.72}));
outerRim.rotation.x=Math.PI/2;outerRim.position.y=.08;scene.add(outerRim);
const runeMat=new THREE.MeshBasicMaterial({color:0x8f36d2,transparent:true,opacity:.55});
for(const r of [7.5,13,20,28]){
  for(let seg=0;seg<4;seg++){
    const arc=new THREE.Mesh(new THREE.TorusGeometry(r,.025,4,48,Math.PI*.34),runeMat);
    arc.rotation.x=-Math.PI/2;arc.rotation.z=seg*Math.PI/2+.08;arc.position.y=.055+seg*.002;scene.add(arc);
  }
}
const rift=new THREE.Mesh(new THREE.CircleGeometry(4.7,64),new THREE.MeshBasicMaterial({color:0x020106}));
rift.rotation.x=-Math.PI/2;rift.position.y=.075;scene.add(rift);
// Twin luminous spirals make the opening read as a rotating Void rather than a flat black disc.
const riftSpiralMats=[new THREE.MeshBasicMaterial({color:0xb84cff,transparent:true,opacity:.88,blending:THREE.AdditiveBlending,depthWrite:false}),new THREE.MeshBasicMaterial({color:0x5420a0,transparent:true,opacity:.72,blending:THREE.AdditiveBlending,depthWrite:false})];
const riftSpirals=[];
for(let k=0;k<2;k++){
  const pts=[];
  for(let i=0;i<=220;i++){const t=i/220,angle=t*Math.PI*7+k*Math.PI,r=4.35*(1-t)+.12;pts.push(new THREE.Vector3(Math.cos(angle)*r,.105+k*.012,Math.sin(angle)*r));}
  const curve=new THREE.CatmullRomCurve3(pts);
  const spiral=new THREE.Mesh(new THREE.TubeGeometry(curve,220,.035,5,false),riftSpiralMats[k]);scene.add(spiral);riftSpirals.push(spiral);
}
const riftCore=new THREE.Mesh(new THREE.CircleGeometry(.38,32),new THREE.MeshBasicMaterial({color:0xd9a0ff,transparent:true,opacity:.7,blending:THREE.AdditiveBlending,depthWrite:false}));
riftCore.rotation.x=-Math.PI/2;riftCore.position.y=.13;scene.add(riftCore);
const riftGlow=new THREE.PointLight(0x8b20e8,42,62,1.65);
riftGlow.position.set(0,1.1,0);scene.add(riftGlow);

// THE CATHEDRAL OF THE LOST
// A walkable gothic perimeter surrounds the courtyard while keeping the central rift open.
const stoneMat = new THREE.MeshStandardMaterial({map:stoneTexture,bumpMap:stoneTexture,bumpScale:.055,color:0xb9aabe,roughness:.94,metalness:.08});
const stoneDarkMat = new THREE.MeshStandardMaterial({map:stoneTexture,bumpMap:stoneTexture,bumpScale:.035,color:0x756a80,roughness:.97,metalness:.06});
const stoneEdgeMat = new THREE.MeshStandardMaterial({map:stoneTexture,bumpMap:stoneTexture,bumpScale:.045,color:0xb3a2bc,roughness:.86,metalness:.12});
const violetSeamMat = new THREE.MeshBasicMaterial({color:0x7f2bc0,transparent:true,opacity:.72});
const glassMats = [
  new THREE.MeshStandardMaterial({color:0x34105a,emissive:0x6410a0,emissiveIntensity:1.25,transparent:true,opacity:.82,roughness:.2,metalness:.25}),
  new THREE.MeshStandardMaterial({color:0x17234a,emissive:0x242c86,emissiveIntensity:.95,transparent:true,opacity:.8,roughness:.2,metalness:.2}),
  new THREE.MeshStandardMaterial({color:0x4b174f,emissive:0x8d247c,emissiveIntensity:.85,transparent:true,opacity:.78,roughness:.2,metalness:.2})
];
const wallRadius = 34.2;
const wallHeight = 13.5;
const wallCount = 56;
const gateAngles = [0,Math.PI/2,Math.PI,Math.PI*1.5];
const angleDistance = (a,b) => Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const makeStoneBlock = (w,h,d,mat,x,y,z,rot=0) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  mesh.position.set(x,y,z);mesh.rotation.y=rot;
  mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  return mesh;
};

// Thick, individually-built wall sections leave four broad entrances into the outer halls.
for(let i=0;i<wallCount;i++){
  const a=i/wallCount*Math.PI*2;
  if(gateAngles.some(g=>angleDistance(a,g)<.205))continue;
  const x=Math.cos(a)*wallRadius,z=Math.sin(a)*wallRadius;
  const tangentRotation=a+Math.PI/2;
  const sectionLength=2*Math.PI*wallRadius/wallCount+0.16;
  makeStoneBlock(sectionLength,wallHeight,1.65,stoneMat,x,wallHeight/2,z,tangentRotation);
  // Raised buttresses break up the wall silhouette and give it real architectural depth.
  if(i%2===0){
    const buttress=makeStoneBlock(.95,wallHeight+1.2,2.45,stoneDarkMat,x,wallHeight/2+.45,z,tangentRotation);
    const cap=makeStoneBlock(1.45,.48,2.9,stoneEdgeMat,x,wallHeight+.95,z,tangentRotation);
    const base=makeStoneBlock(1.35,.65,2.8,stoneEdgeMat,x,.38,z,tangentRotation);
    const seam=makeStoneBlock(.09,wallHeight*.72,.08,violetSeamMat,x,wallHeight*.53,z- Math.sin(a)*1.27,tangentRotation);
    obstacles.push({x,z,r:2.15});
  }
  // Narrow lancet windows are set into selected wall bays.
  if(i%4===1){
    const glass=new THREE.Mesh(new THREE.BoxGeometry(1.25,4.8,.16),glassMats[(i/4|0)%glassMats.length]);
    glass.position.set(x,7.1,z);glass.rotation.y=tangentRotation;scene.add(glass);
    const mullion=makeStoneBlock(.13,5.2,.28,stoneEdgeMat,x,7.1,z,tangentRotation);
    const crossbar=makeStoneBlock(1.35,.13,.28,stoneEdgeMat,x,7.15,z,tangentRotation);
  }
}

// Four monumental pointed entrances. Each arch frames a walkable route into a ruined side hall.
for(let g=0;g<gateAngles.length;g++){
  const a=gateAngles[g];
  const group=new THREE.Group();
  group.position.set(Math.cos(a)*wallRadius,0,Math.sin(a)*wallRadius);
  group.rotation.y=a+Math.PI/2;
  scene.add(group);
  const archCurve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(-5.1,0,0),new THREE.Vector3(-5.1,7.8,0),
    new THREE.Vector3(-3.8,10.6,0),new THREE.Vector3(-1.8,12.6,0),
    new THREE.Vector3(0,13.5,0),new THREE.Vector3(1.8,12.6,0),
    new THREE.Vector3(3.8,10.6,0),new THREE.Vector3(5.1,7.8,0),
    new THREE.Vector3(5.1,0,0)
  ]);
  const arch=new THREE.Mesh(new THREE.TubeGeometry(archCurve,48,.34,10,false),stoneEdgeMat);
  arch.castShadow=true;group.add(arch);
  const innerGlow=new THREE.Mesh(new THREE.TubeGeometry(archCurve,48,.055,7,false),violetSeamMat);
  innerGlow.position.z=.12;group.add(innerGlow);
  for(const side of [-1,1]){
    const column=new THREE.Mesh(new THREE.BoxGeometry(1.15,8.1,1.7),stoneDarkMat);
    column.position.set(side*5.15,4.05,0);column.castShadow=true;group.add(column);
    const capital=new THREE.Mesh(new THREE.BoxGeometry(1.8,.55,2.2),stoneEdgeMat);
    capital.position.set(side*5.15,8.15,0);group.add(capital);
    const plinth=new THREE.Mesh(new THREE.BoxGeometry(1.7,.7,2.3),stoneEdgeMat);
    plinth.position.set(side*5.15,.35,0);group.add(plinth);
  }
  const keystone=new THREE.Mesh(new THREE.OctahedronGeometry(.55,0),new THREE.MeshStandardMaterial({color:0x48205e,emissive:0x7626aa,emissiveIntensity:1.4,metalness:.5,roughness:.3}));
  keystone.position.set(0,13.05,0);group.add(keystone);

  // Side-hall walls run outward from each gate, leaving a broad central walking lane.
  const hallGroup=new THREE.Group();
  hallGroup.position.set(Math.cos(a)*34.7,0,Math.sin(a)*34.7);
  hallGroup.rotation.y=Math.PI/2-a;
  scene.add(hallGroup);
  for(const side of [-1,1]){
    const hallWall=new THREE.Mesh(new THREE.BoxGeometry(1.05,8.8,10.5),stoneMat);
    hallWall.position.set(side*4.55,4.4,4.8);hallWall.castShadow=true;hallWall.receiveShadow=true;hallGroup.add(hallWall);
    const hallButtress=new THREE.Mesh(new THREE.BoxGeometry(1.45,9.8,1.5),stoneDarkMat);
    hallButtress.position.set(side*4.55,4.9,8.7);hallButtress.castShadow=true;hallGroup.add(hallButtress);
    const wx=Math.cos(a)*39.2 + side*(-Math.sin(a))*4.55;
    const wz=Math.sin(a)*39.2 + side*Math.cos(a)*4.55;
    obstacles.push({x:wx,z:wz,r:1.35});
  }
  const hallFloor=new THREE.Mesh(new THREE.BoxGeometry(7.6,.28,10.8),new THREE.MeshStandardMaterial({color:0x100c17,roughness:.9,metalness:.2}));
  hallFloor.position.set(0,.03,4.5);hallGroup.add(hallFloor);
  const altar=new THREE.Mesh(new THREE.BoxGeometry(3.2,1.1,1.6),stoneEdgeMat);
  altar.position.set(0,.55,7.7);altar.castShadow=true;hallGroup.add(altar);
  const altarRune=new THREE.Mesh(new THREE.TorusGeometry(.75,.045,8,32),new THREE.MeshBasicMaterial({color:0xa64bea,transparent:true,opacity:.8}));
  altarRune.rotation.x=Math.PI/2;altarRune.position.set(0,1.14,7.7);hallGroup.add(altarRune);
}

// Broken columns and fallen masonry create cover without closing the courtyard around the rift.
for(let i=0;i<12;i++){
  const a=i/12*Math.PI*2+.18;
  const r=22.5+(i%3)*1.1;
  const h=4.2+(i%4)*1.15;
  const x=Math.cos(a)*r,z=Math.sin(a)*r;
  const column=new THREE.Mesh(new THREE.CylinderGeometry(.72,.95,h,8,1),stoneDarkMat);
  column.position.set(x,h/2,z);column.rotation.z=(i%2?-.08:.06);column.castShadow=true;column.receiveShadow=true;scene.add(column);
  const capital=new THREE.Mesh(new THREE.BoxGeometry(1.9,.55,1.9),stoneEdgeMat);
  capital.position.set(x,h+.12,z);capital.castShadow=true;scene.add(capital);
  const base=new THREE.Mesh(new THREE.BoxGeometry(1.65,.55,1.65),stoneEdgeMat);
  base.position.set(x,.28,z);base.castShadow=true;scene.add(base);
  obstacles.push({x,z,r:1.35});
  if(i%3===0){
    const rubble=new THREE.Mesh(new THREE.DodecahedronGeometry(1.1,0),stoneMat);
    rubble.position.set(x+Math.cos(a+1)*1.5,.55,z+Math.sin(a+1)*1.5);
    rubble.rotation.set(.3,i,.5);rubble.scale.set(1.5,.65,1);rubble.castShadow=true;scene.add(rubble);
    obstacles.push({x:rubble.position.x,z:rubble.position.z,r:1.05});
  }
}

// Suspended rib-like arches add cathedral scale above the open courtyard.
for(let i=0;i<4;i++){
  const a=i*Math.PI/2+Math.PI/4;
  const archGroup=new THREE.Group();
  archGroup.position.set(Math.cos(a)*18,0,Math.sin(a)*18);
  archGroup.rotation.y=a+Math.PI/2;
  scene.add(archGroup);
  const ribCurve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(-7,8,0),new THREE.Vector3(-6,11,0),
    new THREE.Vector3(-3.5,13.4,0),new THREE.Vector3(0,14.2,0),
    new THREE.Vector3(3.5,13.4,0),new THREE.Vector3(6,11,0),
    new THREE.Vector3(7,8,0)
  ]);
  const rib=new THREE.Mesh(new THREE.TubeGeometry(ribCurve,36,.19,8,false),stoneEdgeMat);
  rib.castShadow=true;archGroup.add(rib);
  const ribGlow=new THREE.Mesh(new THREE.TubeGeometry(ribCurve,36,.035,6,false),violetSeamMat);
  ribGlow.position.z=.16;archGroup.add(ribGlow);
}

// Removed suspended glass polygons: the intact stained-glass windows carry the atmosphere without floating clutter.
if(false) for(let i=0;i<34;i++){
  const a=(i/34)*Math.PI*2;
  const shard=new THREE.Mesh(new THREE.BufferGeometry(),glassMats[i%glassMats.length]);
  const shape=new THREE.Shape();
  shape.moveTo(0,0);shape.lineTo(.42,1.1);shape.lineTo(.08,2.2);shape.lineTo(-.34,1.15);shape.closePath();
  const geo=new THREE.ShapeGeometry(shape);
  shard.geometry.dispose();
  shard.geometry=geo;
  shard.position.set(Math.cos(a)*33.1,8.1+(i%4)*.7,Math.sin(a)*33.1);
  shard.rotation.y=a+Math.PI/2;shard.rotation.z=(i%2?.08:-.08);
  shard.scale.set(.85+Math.random()*.35,.8+Math.random()*.5,1);
  scene.add(shard);
}

// Small scattered masonry and candles make the floor feel inhabited and physically built.
for(let i=0;i<20;i++){
  const a=Math.random()*Math.PI*2,r=10+Math.random()*28;
  const x=Math.cos(a)*r,z=Math.sin(a)*r;
  const debris=new THREE.Mesh(new THREE.BoxGeometry(.35+Math.random()*.8,.18+Math.random()*.35,.3+Math.random()*.7),stoneEdgeMat);
  debris.position.set(x,.12,z);debris.rotation.y=Math.random()*Math.PI;debris.rotation.z=(Math.random()-.5)*.12;
  debris.castShadow=true;debris.receiveShadow=true;scene.add(debris);
}
for(let i=0;i<16;i++){
  const a=i/16*Math.PI*2,r=15.5;
  const candle=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,.52,8),stoneEdgeMat);
  candle.position.set(Math.cos(a)*r,.26,Math.sin(a)*r);scene.add(candle);
  const flame=new THREE.Mesh(new THREE.SphereGeometry(.075,8,8),new THREE.MeshBasicMaterial({color:0xc58aff}));
  flame.position.set(candle.position.x,.58,candle.position.z);scene.add(flame);
}

// Four Void altars sit at the edge of the courtyard. These are visual stations
// reserved for future weapon, armor, and ability purchases.
const altarTopMat=new THREE.MeshStandardMaterial({color:0x171020,roughness:.55,metalness:.55,emissive:0x160922,emissiveIntensity:.5});
const altarGlowMat=new THREE.MeshBasicMaterial({color:0x9d43e8,transparent:true,opacity:.78});
const altarCrystalMat=new THREE.MeshStandardMaterial({color:0x32104a,emissive:0x7a22ba,emissiveIntensity:1.15,metalness:.45,roughness:.28});
for(let i=0;i<4;i++){
  const a=i*Math.PI/2, x=Math.cos(a)*40.6, z=Math.sin(a)*40.6;
  const base=new THREE.Mesh(new THREE.CylinderGeometry(1.55,1.72,.48,12),stoneDarkMat);base.position.set(x,.24,z);scene.add(base);
  const top=new THREE.Mesh(new THREE.CylinderGeometry(1.35,1.5,.18,12),altarTopMat);top.position.set(x,.55,z);scene.add(top);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.18,.055,6,32),altarGlowMat);ring.rotation.x=Math.PI/2;ring.position.set(x,.67,z);scene.add(ring);
  const inset=new THREE.Mesh(new THREE.TorusGeometry(.58,.025,5,24),violetSeamMat);inset.rotation.x=Math.PI/2;inset.position.set(x,.69,z);scene.add(inset);
  // Altar platforms are intentionally non-blocking so players can approach them.
}
const altarStations=[
  {type:'rifle',x:0,z:40.6,unlock:1},
  {type:'shotgun',x:40.6,z:0,unlock:5},
  {type:'smg',x:0,z:-40.6,unlock:10},
  {type:'rocket',x:-40.6,z:0,unlock:20}
];
const altarDisplays=[];
for(const station of altarStations){
  const display=new THREE.Group();display.position.set(station.x,1.05,station.z);scene.add(display);
  const mat=new THREE.MeshStandardMaterial({color:0x17121e,metalness:.8,roughness:.25,emissive:0x250b36});
  const glow=new THREE.MeshBasicMaterial({color:0xb45aff});
  if(station.type==='shotgun'){for(const side of [-1,1]){const b=new THREE.Mesh(new THREE.CylinderGeometry(.075,.09,1.25,10),mat);b.rotation.x=Math.PI/2;b.position.set(side*.14,.05,-.12);display.add(b);}}
  else if(station.type==='smg'){const b=new THREE.Mesh(new THREE.BoxGeometry(.22,.28,.95),mat);display.add(b);const mag=new THREE.Mesh(new THREE.BoxGeometry(.13,.38,.18),glow);mag.position.set(0,-.28,.12);display.add(mag);}
  else if(station.type==='rocket'){const tube=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,1.25,12),mat);tube.rotation.x=Math.PI/2;tube.position.z=-.1;display.add(tube);const rim=new THREE.Mesh(new THREE.TorusGeometry(.2,.035,6,16),glow);rim.position.z=-.73;display.add(rim);}
  else {const body=new THREE.Mesh(new THREE.BoxGeometry(.22,.2,1.15),mat);display.add(body);const rail=new THREE.Mesh(new THREE.BoxGeometry(.07,.06,.8),glow);rail.position.y=.14;display.add(rail);}
  const lockRing=new THREE.Mesh(new THREE.TorusGeometry(.48,.035,6,24),glow);lockRing.position.y=.25;display.add(lockRing);
  altarDisplays.push({station,display,lockRing});
}

// Floating dust / violet motes.
const moteCount=110, motePositions=new Float32Array(moteCount*3), moteSizes=new Float32Array(moteCount);
for(let i=0;i<moteCount;i++){motePositions[i*3]=(Math.random()-.5)*75;motePositions[i*3+1]=Math.random()*13;motePositions[i*3+2]=(Math.random()-.5)*75;moteSizes[i]=Math.random();}
const moteGeo=new THREE.BufferGeometry();moteGeo.setAttribute('position',new THREE.BufferAttribute(motePositions,3));
const moteMat=new THREE.PointsMaterial({color:0xc184ff,size:.09,transparent:true,opacity:.68,depthWrite:false,blending:THREE.AdditiveBlending});
const motes=new THREE.Points(moteGeo,moteMat);scene.add(motes);

// Weapon model attached to the camera.

// Local DnB playlist. Two preloaded audio decks crossfade briefly so tracks
// transition continuously without the network/load pause from a single Audio element.
let audioCtx=null, masterGain=null;
const voidMusicTracks=[
  './DarkDnB_1.wav','./DarkDnB_2.wav','./DarkDnB_3.wav',
  './DarkDnB_4.wav','./DarkDnB_5.wav'
];
const MUSIC_VOLUME=.015;
const musicDecks=[new Audio(),new Audio()];
for(const deck of musicDecks){deck.preload='auto';deck.volume=0;deck.playsInline=true;}
let musicStarted=false,musicTrackIndex=0,activeMusicDeck=0,musicTransitioning=false,musicFadeFrame=0;
function setMusicSource(deck,index){
  deck.pause();deck.onended=null;deck.onerror=null;
  deck.src=voidMusicTracks[index];deck.load();
}
function prepareNextMusicTrack(){
  const next=(musicTrackIndex+1)%voidMusicTracks.length;
  const standby=musicDecks[1-activeMusicDeck];
  setMusicSource(standby,next);
  standby.volume=0;
}
function advanceMusicTrack(){
  if(!musicStarted||musicTransitioning)return;
  const nextIndex=(musicTrackIndex+1)%voidMusicTracks.length;
  const oldDeck=musicDecks[activeMusicDeck],nextDeck=musicDecks[1-activeMusicDeck];
  musicTransitioning=true;
  const beginNext=()=>{
    nextDeck.volume=0;
    const playAttempt=nextDeck.play();
    if(playAttempt&&typeof playAttempt.then==='function')playAttempt.then(()=>{
      const fadeStart=performance.now(),fadeMs=650;
      const fade=now=>{
        const t=Math.min(1,(now-fadeStart)/fadeMs);
        oldDeck.volume=MUSIC_VOLUME*(1-t);nextDeck.volume=MUSIC_VOLUME*t;
        if(t<1){musicFadeFrame=requestAnimationFrame(fade);}
        else{oldDeck.pause();oldDeck.currentTime=0;activeMusicDeck=1-activeMusicDeck;musicTrackIndex=nextIndex;musicTransitioning=false;prepareNextMusicTrack();}
      };
      musicFadeFrame=requestAnimationFrame(fade);
    }).catch(()=>{musicTransitioning=false;skipUnavailableMusicTrack(nextIndex);});
    else if(!playAttempt){musicTransitioning=false;skipUnavailableMusicTrack(nextIndex);}
  };
  if(nextDeck.readyState>=2)beginNext();
  else{
    nextDeck.addEventListener('canplay',beginNext,{once:true});
    nextDeck.addEventListener('error',()=>{musicTransitioning=false;skipUnavailableMusicTrack((nextIndex+1)%voidMusicTracks.length);},{once:true});
  }
}
function skipUnavailableMusicTrack(index){
  if(!musicStarted)return;
  let tries=0;
  const tryTrack=()=>{
    if(tries++>=voidMusicTracks.length){musicStarted=false;return;}
    const deck=musicDecks[1-activeMusicDeck];
    setMusicSource(deck,index);
    const onReady=()=>{deck.removeEventListener('error',onError);deck.volume=MUSIC_VOLUME;deck.play().then(()=>{musicDecks[activeMusicDeck].pause();activeMusicDeck=1-activeMusicDeck;musicTrackIndex=index;musicTransitioning=false;prepareNextMusicTrack();}).catch(()=>{musicTransitioning=false;});};
    const onError=()=>{deck.removeEventListener('canplay',onReady);index=(index+1)%voidMusicTracks.length;tryTrack();};
    deck.addEventListener('canplay',onReady,{once:true});deck.addEventListener('error',onError,{once:true});
  };
  tryTrack();
}
function startVoidMusic(){
  if(musicStarted)return;
  musicStarted=true;musicTrackIndex=0;activeMusicDeck=0;musicTransitioning=false;
  const first=musicDecks[0];setMusicSource(first,0);
  let firstStarted=false;
  const begin=()=>{
    if(firstStarted)return;firstStarted=true;
    first.removeEventListener('error',fail);
    first.volume=MUSIC_VOLUME;
    first.play().then(()=>{prepareNextMusicTrack();}).catch(()=>{musicStarted=false;});
  };
  const fail=()=>{first.removeEventListener('canplay',begin);skipUnavailableMusicTrack(1);};
  first.addEventListener('canplay',begin,{once:true});first.addEventListener('error',fail,{once:true});
  if(first.readyState>=2)begin();
}
for(const deck of musicDecks){
  deck.addEventListener('timeupdate',()=>{
    if(!musicStarted||musicTransitioning||deck!==musicDecks[activeMusicDeck]||!Number.isFinite(deck.duration))return;
    if(deck.duration-deck.currentTime<=.7)advanceMusicTrack();
  });
  deck.addEventListener('ended',()=>{if(musicStarted&&!musicTransitioning)advanceMusicTrack();});
}
function initAudio(){if(audioCtx)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audioCtx=new AC();masterGain=audioCtx.createGain();masterGain.gain.value=.24;masterGain.connect(audioCtx.destination);}
function tone(freq,duration,type='sine',volume=.15,slide=0){
  if(!audioCtx)return;
  const now=audioCtx.currentTime,osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
  osc.type=type;osc.frequency.setValueAtTime(freq,now);
  if(slide)osc.frequency.exponentialRampToValueAtTime(Math.max(25,freq+slide),now+duration);
  gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration);
  osc.connect(gain);gain.connect(masterGain);osc.start(now);osc.stop(now+duration);
}
function noiseBurst(duration=.16,volume=.12,filterFreq=1200){
  if(!audioCtx)return;
  const length=Math.max(1,Math.floor(audioCtx.sampleRate*duration)),buffer=audioCtx.createBuffer(1,length,audioCtx.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*(1-i/length);
  const src=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter(),gain=audioCtx.createGain();
  src.buffer=buffer;filter.type='lowpass';filter.frequency.value=filterFreq;gain.gain.value=volume;
  src.connect(filter);filter.connect(gain);gain.connect(masterGain);src.start();
}
function sfx(name){
  if(!audioCtx)return;
  if(name==='shot'){tone(115,.12,'sawtooth',.22,-72);noiseBurst(.11,.16,2200);tone(620,.055,'triangle',.08,-360);}
  if(name==='reload'){tone(220,.12,'square',.07,-90);setTimeout(()=>tone(330,.16,'sine',.08,90),420);setTimeout(()=>tone(165,.18,'triangle',.09,-50),820);}
  if(name==='hit'){tone(520,.08,'sine',.09,-220);noiseBurst(.08,.05,2800);}
  if(name==='banish'){tone(180,.42,'sawtooth',.16,-125);tone(760,.32,'sine',.11,-520);noiseBurst(.32,.12,850);}
  if(name==='hurt'){tone(95,.24,'sawtooth',.18,-55);}
  if(name==='enemy'){tone(68,.3,'triangle',.09,-28);noiseBurst(.22,.045,420);}
}

const weapon = new THREE.Group(); camera.add(weapon); weapon.position.set(.34,-.29,-.58);
const gunMat=new THREE.MeshStandardMaterial({color:0x100d17,metalness:.88,roughness:.24});
const gunTrimMat=new THREE.MeshStandardMaterial({color:0x30213d,metalness:.8,roughness:.3});
const gunGlow=new THREE.MeshStandardMaterial({color:0x9f36e8,emissive:0x6810a8,emissiveIntensity:2.1,metalness:.35,roughness:.24});
const body=new THREE.Mesh(new THREE.BoxGeometry(.23,.18,.58),gunMat);body.position.z=-.08;weapon.add(body);
const upper=new THREE.Mesh(new THREE.BoxGeometry(.19,.07,.49),gunTrimMat);upper.position.set(0,.105,-.12);weapon.add(upper);
const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.052,.065,.48,16),gunMat);barrel.rotation.x=Math.PI/2;barrel.position.set(0,.025,-.52);weapon.add(barrel);
const muzzleRing=new THREE.Mesh(new THREE.TorusGeometry(.058,.012,7,20),gunGlow);muzzleRing.position.set(0,.025,-.765);muzzleRing.rotation.x=Math.PI/2;weapon.add(muzzleRing);
const grip=new THREE.Mesh(new THREE.BoxGeometry(.135,.28,.19),gunMat);grip.position.set(0,-.19,.07);grip.rotation.x=-.18;weapon.add(grip);
const gripPlate=new THREE.Mesh(new THREE.BoxGeometry(.142,.13,.025),gunTrimMat);gripPlate.position.set(0,-.2,.17);weapon.add(gripPlate);
const rail=new THREE.Mesh(new THREE.BoxGeometry(.055,.025,.4),gunGlow);rail.position.set(0,.15,-.1);weapon.add(rail);
const chamber=new THREE.Mesh(new THREE.SphereGeometry(.095,16,12),gunGlow);chamber.position.set(0,.035,-.19);weapon.add(chamber);
const chamberShell=new THREE.Mesh(new THREE.TorusGeometry(.12,.018,8,24),gunTrimMat);chamberShell.position.copy(chamber.position);chamberShell.rotation.x=Math.PI/2;weapon.add(chamberShell);
for(const side of [-1,1]){
  const fin=new THREE.Mesh(new THREE.BoxGeometry(.035,.13,.24),gunTrimMat);fin.position.set(side*.13,.015,-.16);fin.rotation.z=side*.16;weapon.add(fin);
  const slit=new THREE.Mesh(new THREE.BoxGeometry(.012,.025,.29),gunGlow);slit.position.set(side*.122,.035,-.2);weapon.add(slit);
}
// No muzzle point light: the flash mesh and tracer provide sufficient weapon feedback.
const muzzleFlash=new THREE.Mesh(new THREE.SphereGeometry(.105,10,8),new THREE.MeshBasicMaterial({color:0xc77aff,transparent:true,opacity:.96,blending:THREE.AdditiveBlending,depthWrite:false}));muzzleFlash.position.set(0,.02,-.86);muzzleFlash.scale.set(.82,.82,1.75);muzzleFlash.visible=false;weapon.add(muzzleFlash);
const muzzleCore=new THREE.Mesh(new THREE.SphereGeometry(.045,8,8),new THREE.MeshBasicMaterial({color:0xf2dcff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));muzzleCore.position.set(0,.02,-.91);muzzleCore.visible=false;weapon.add(muzzleCore);

// First-person arm: dark sleeve, cuff and gloved hand wrapped around the grip.
const sleeveMat=new THREE.MeshStandardMaterial({color:0x09080e,metalness:.28,roughness:.78});
const gloveMat=new THREE.MeshStandardMaterial({color:0x17121e,metalness:.42,roughness:.48});
const gloveTrimMat=new THREE.MeshStandardMaterial({color:0x39234b,metalness:.72,roughness:.34});
const forearm=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.43,5,10),sleeveMat);
forearm.rotation.x=-.12;forearm.position.set(-.015,-.355,.34);weapon.add(forearm);
const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.115,.12,.105,12),gloveTrimMat);
cuff.rotation.x=Math.PI/2;cuff.position.set(-.015,-.335,.125);weapon.add(cuff);
const palm=new THREE.Mesh(new THREE.BoxGeometry(.19,.205,.115),gloveMat);
palm.position.set(-.012,-.235,.075);palm.rotation.x=-.12;weapon.add(palm);
// Four curled fingers cross the front of the pistol grip.
for(let i=0;i<4;i++){
  const finger=new THREE.Mesh(new THREE.CapsuleGeometry(.026,.075,3,7),gloveMat);
  finger.rotation.z=Math.PI/2;finger.position.set(.012,-.145-i*.043,-.018);weapon.add(finger);
  const knuckle=new THREE.Mesh(new THREE.SphereGeometry(.031,8,7),gloveTrimMat);
  knuckle.position.set(-.035,-.145-i*.043,-.019);weapon.add(knuckle);
}
// Thumb closes around the opposite side of the grip.
const thumb=new THREE.Mesh(new THREE.CapsuleGeometry(.031,.105,4,8),gloveMat);
thumb.rotation.z=-.48;thumb.position.set(-.105,-.225,-.005);weapon.add(thumb);
const thumbPad=new THREE.Mesh(new THREE.SphereGeometry(.034,8,7),gloveTrimMat);
thumbPad.position.set(-.13,-.185,-.015);weapon.add(thumbPad);
let recoilKick=0, weaponBob=0, reloadAnim=0;
let weaponAttachment=null;
const rifleOnlyParts=[body,upper,barrel,muzzleRing,rail,chamber,chamberShell];
function configureWeaponVisual(type){
  if(weaponAttachment){weapon.remove(weaponAttachment);weaponAttachment=null;}
  weapon.visible=true;
  for(const part of rifleOnlyParts)part.visible=type==='rifle';
  if(type==='shotgun'){
    weaponAttachment=new THREE.Group();
    const receiver=new THREE.Mesh(new THREE.BoxGeometry(.27,.19,.48),gunMat);receiver.position.set(0,-.005,-.12);weaponAttachment.add(receiver);
    for(const side of [-1,1]){const b=new THREE.Mesh(new THREE.CylinderGeometry(.043,.052,.72,12),gunMat);b.rotation.x=Math.PI/2;b.position.set(side*.09,.035,-.61);weaponAttachment.add(b);}
    const pump=new THREE.Mesh(new THREE.BoxGeometry(.24,.12,.25),gunTrimMat);pump.position.set(0,-.055,-.37);weaponAttachment.add(pump);
    const shellTube=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.42,10),gunGlow);shellTube.rotation.x=Math.PI/2;shellTube.position.set(.19,-.055,-.47);weaponAttachment.add(shellTube);
  }else if(type==='smg'){
    weaponAttachment=new THREE.Group();
    const receiver=new THREE.Mesh(new THREE.BoxGeometry(.24,.19,.42),gunMat);receiver.position.set(0,.015,-.12);weaponAttachment.add(receiver);
    const mag=new THREE.Mesh(new THREE.BoxGeometry(.14,.34,.2),gunTrimMat);mag.position.set(0,-.22,-.08);weaponAttachment.add(mag);
    const shortBarrel=new THREE.Mesh(new THREE.CylinderGeometry(.05,.055,.34,12),gunMat);shortBarrel.rotation.x=Math.PI/2;shortBarrel.position.z=-.58;weaponAttachment.add(shortBarrel);
    const stock=new THREE.Mesh(new THREE.BoxGeometry(.25,.16,.28),gunTrimMat);stock.position.z=.22;weaponAttachment.add(stock);
    const sight=new THREE.Mesh(new THREE.BoxGeometry(.11,.11,.13),gunGlow);sight.position.set(0,.19,-.18);weaponAttachment.add(sight);
  }else if(type==='rocket'){
    weaponAttachment=new THREE.Group();
    const tube=new THREE.Mesh(new THREE.CylinderGeometry(.19,.22,1.02,14),gunMat);tube.rotation.x=Math.PI/2;tube.position.set(0,.12,-.39);weaponAttachment.add(tube);
    const muzzle=new THREE.Mesh(new THREE.TorusGeometry(.19,.035,8,18),gunGlow);muzzle.position.set(0,.12,-.92);muzzle.rotation.x=Math.PI/2;weaponAttachment.add(muzzle);
    const rear=new THREE.Mesh(new THREE.CylinderGeometry(.25,.2,.2,12),gunTrimMat);rear.rotation.x=Math.PI/2;rear.position.set(0,.12,.15);weaponAttachment.add(rear);
    const sight=new THREE.Mesh(new THREE.BoxGeometry(.12,.16,.22),gunGlow);sight.position.set(0,.34,-.2);weaponAttachment.add(sight);
  }
  if(weaponAttachment)weapon.add(weaponAttachment);
}
function switchWeapon(type){
  const state=weaponStates[type],def=weaponDefs[type];
  if(!state||!def||!state.unlocked){showMessage(`WEAPON LOCKED // WAVE ${def?.unlock||'?'}`);return;}
  if(activeWeapon===type)return;
  weaponStates[activeWeapon].ammo=ammo;weaponStates[activeWeapon].reserve=reserve;
  activeWeapon=type;
  ammo=Number.isFinite(state.ammo)?Math.max(0,state.ammo):def.mag;
  reserve=Number.isFinite(state.reserve)?Math.max(0,state.reserve):def.capacity;
  currentFireInterval=def.interval;
  configureWeaponVisual(type);
  updateHud();
  showMessage(`${def.name} EQUIPPED`);
}
function interactAltar(){
  const p=controls.getObject().position;
  let nearest=null,dist=Infinity;
  for(const a of altarStations){const d=Math.hypot(p.x-a.x,p.z-a.z);if(d<dist){dist=d;nearest=a;}}
  if(!nearest||dist>4.2){showMessage('NO ALTAR IN REACH');return;}
  if(wave<nearest.unlock){showMessage(`SEALED // UNLOCKS AT WAVE ${nearest.unlock}`);return;}
  const state=weaponStates[nearest.type];
  if(!state.unlocked){state.unlocked=true;state.ammo=weaponDefs[nearest.type].mag;state.reserve=weaponDefs[nearest.type].capacity;}
  switchWeapon(nearest.type);
}

const RELOAD_DURATION=.95;
let activeReloadDuration=RELOAD_DURATION;
const BASE_FIRE_INTERVAL=.105; // Automatic fire: approximately 9.5 shots per second.
let currentFireInterval=BASE_FIRE_INTERVAL;

// Shared enemy assets: every wraith reuses the same GPU geometries and materials.
const enemyBodyMat=new THREE.MeshStandardMaterial({map:shadowTexture,bumpMap:shadowTexture,bumpScale:.085,color:0x9b88a8,roughness:1,metalness:0,emissive:0x160821,emissiveIntensity:.75});
const enemyEdgeMat=new THREE.MeshStandardMaterial({color:0x1b1027,roughness:.9,metalness:.05,emissive:0x230b35,emissiveIntensity:.42});
const enemyEyeMat=new THREE.MeshBasicMaterial({color:0xe7b5ff,transparent:true,opacity:.98,toneMapped:false});
const enemyGeo={
  torso:new THREE.CapsuleGeometry(.34,1.18,4,8),
  head:new THREE.SphereGeometry(.29,10,8),
  shoulder:new THREE.SphereGeometry(.22,8,6),
  upperArm:new THREE.CapsuleGeometry(.105,.55,3,6),
  foreArm:new THREE.CapsuleGeometry(.075,.48,3,6),
  claw:new THREE.ConeGeometry(.075,.32,5),
  shroud:new THREE.ConeGeometry(.48,1.3,7,1),
  eyeSlash:new THREE.BoxGeometry(.045,.31,.04)
};
function makeEnemy(x,z,isBoss=false){
  const group=new THREE.Group();
  const torso=new THREE.Mesh(enemyGeo.torso,enemyBodyMat);torso.position.y=1.48;torso.scale.set(.88,1.18,.72);group.add(torso);
  const shoulderLine=new THREE.Mesh(enemyGeo.shoulder,enemyBodyMat);shoulderLine.position.set(0,2.05,0);shoulderLine.scale.set(2.35,.9,.82);group.add(shoulderLine);
  const headPivot=new THREE.Group();headPivot.position.y=2.62;group.add(headPivot);
  const skull=new THREE.Mesh(enemyGeo.head,enemyBodyMat);skull.scale.set(.88,1.22,.9);headPivot.add(skull);
  const jaw=new THREE.Mesh(enemyGeo.claw,enemyBodyMat);jaw.position.set(0,-.29,-.015);jaw.rotation.x=Math.PI;headPivot.add(jaw);
  const eyeMarks=[];
  for(const side of [-1,1]){
    const eye=new THREE.Group();
    const slashA=new THREE.Mesh(enemyGeo.eyeSlash,enemyEyeMat),slashB=new THREE.Mesh(enemyGeo.eyeSlash,enemyEyeMat);
    slashA.rotation.z=Math.PI/4;slashB.rotation.z=-Math.PI/4;eye.add(slashA,slashB);
    eye.position.set(side*.115,.025,.255);eye.rotation.z=side*-.08;headPivot.add(eye);eyeMarks.push(eye);
  }
  const shroud=new THREE.Mesh(enemyGeo.shroud,enemyBodyMat);shroud.position.y=.58;shroud.rotation.x=Math.PI;group.add(shroud);
  // Bright, branching violet fissures make each wraith read as living Void matter.
  const crackMat=new THREE.MeshBasicMaterial({color:0xb34cff,transparent:true,opacity:.92,blending:THREE.AdditiveBlending,depthWrite:false});
  const crackPaths=[[[0,2.28,.245],[.09,2.12,.265],[.02,1.98,.29],[-.12,1.82,.27]],[[.02,1.9,.31],[.18,1.76,.3],[.22,1.56,.28]], [[-.08,1.78,.3],[-.22,1.62,.29],[-.19,1.43,.28]],[[0,1.5,.29],[.12,1.33,.28],[.05,1.16,.25]],[[.3,2.0,.17],[.43,1.82,.16],[.52,1.7,.13]],[[-.3,2.0,.17],[-.43,1.82,.16],[-.52,1.7,.13]]];
  for(const path of crackPaths){const curve=new THREE.CatmullRomCurve3(path.map(v=>new THREE.Vector3(...v)));const crack=new THREE.Mesh(new THREE.TubeGeometry(curve,12,.014,4,false),crackMat);group.add(crack);}
  for(let side of [-1,1]){const shoulderCrack=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(side*.38,2.1,.14),new THREE.Vector3(side*.55,1.94,.18),new THREE.Vector3(side*.62,1.75,.15)]),10,.012,4,false),crackMat);group.add(shoulderCrack);}
  const arms=[];
  for(const side of [-1,1]){
    const pivot=new THREE.Group();pivot.position.set(side*.48,2.02,0);group.add(pivot);
    const shoulder=new THREE.Mesh(enemyGeo.shoulder,enemyBodyMat);shoulder.position.set(0,-.04,0);shoulder.scale.set(1.05,1.1,.9);pivot.add(shoulder);
    const upper=new THREE.Mesh(enemyGeo.upperArm,enemyBodyMat);upper.position.set(side*.08,-.39,0);upper.rotation.z=side*-.18;pivot.add(upper);
    const fore=new THREE.Mesh(enemyGeo.foreArm,enemyBodyMat);fore.position.set(side*.15,-.91,-.035);fore.rotation.z=side*-.24;pivot.add(fore);
    const claw=new THREE.Mesh(enemyGeo.claw,enemyEdgeMat);claw.position.set(side*.2,-1.28,-.05);claw.rotation.z=Math.PI;pivot.add(claw);
    arms.push(pivot);
  }
  group.position.set(x,0,z);scene.add(group);
  const bossIndex=Math.max(0,Math.floor(wave/10)-1);
  const bossMaxHp=Math.round(1800*Math.pow(1.35,bossIndex));
  const regularMaxHp=Math.round(100*(1+Math.max(0,wave-1)*.035));
  const enemy={group,hp:isBoss?bossMaxHp:regularMaxHp,maxHp:isBoss?bossMaxHp:regularMaxHp,speed:isBoss?3.75:2.8+Math.random()*.35+Math.min(wave*.05,.65),attack:.9+Math.random()*.8,phase:Math.random()*6,dead:false,state:'stalk',windup:0,lunge:0,torso,headPivot,arms,shroud,eyeMarks,isBoss,aoeCooldown:2.5};
  if(isBoss){group.scale.setScalar(2.05);group.position.y=0;enemyBodyMat.emissive.setHex(0x31094c);showMessage('VOID TITAN // THE RIFT HAS OPENED');bossWaveActive=true;bossHud.style.display='block';$('void-boss-name').textContent=`VOID TITAN // WAVE ${wave}`;}
  enemies.push(enemy);return enemy;
}
const pickupGeo={core:new THREE.OctahedronGeometry(.28,0),ring:new THREE.TorusGeometry(.42,.035,6,18)};
const pickupMats={
  ammo:new THREE.MeshBasicMaterial({color:0x9f62ff}),health:new THREE.MeshBasicMaterial({color:0x55e6a5}),
  fire:new THREE.MeshBasicMaterial({color:0xe2a4ff}),damage:new THREE.MeshBasicMaterial({color:0xff6bd6}),
  reload:new THREE.MeshBasicMaterial({color:0xffd18a}),armor:new THREE.MeshBasicMaterial({color:0x67dfff}),eclipse:new THREE.MeshBasicMaterial({color:0x160b24})
};
const pickupRingMats={
  ammo:new THREE.MeshBasicMaterial({color:0x9f62ff}),health:new THREE.MeshBasicMaterial({color:0x55e6a5}),
  fire:new THREE.MeshBasicMaterial({color:0xe2a4ff}),damage:new THREE.MeshBasicMaterial({color:0xff6bd6}),
  reload:new THREE.MeshBasicMaterial({color:0xffd18a}),armor:new THREE.MeshBasicMaterial({color:0x67dfff}),eclipse:new THREE.MeshBasicMaterial({color:0xe2b5ff})
};
function spawnPickup(type,x,z){
  const group=new THREE.Group();
  const core=new THREE.Mesh(pickupGeo.core,pickupMats[type]||pickupMats.ammo);group.add(core);
  const ring=new THREE.Mesh(pickupGeo.ring,pickupRingMats[type]||pickupRingMats.ammo);ring.rotation.x=Math.PI/2;group.add(ring);
  group.position.set(x,.72,z);scene.add(group);
  const timedBoost=['fire','damage','reload'].includes(type);
  pickups.push({type,group,core,ring,phase:Math.random()*Math.PI*2,life:timedBoost?15:Infinity});
}
function dropPickup(x,z,guaranteed=false){
  // Eclipse is deliberately extraordinary: roughly 1 drop per 400 enemy defeats.
  if(!guaranteed&&Math.random()<.0025){spawnPickup('eclipse',x,z);return;}
  if(!guaranteed&&Math.random()>.34)return;
  const roll=Math.random();
  let type;
  if(guaranteed){type=roll<.48?'ammo':roll<.65?'health':roll<.75?'armor':roll<.84?'fire':roll<.93?'damage':'reload';}
  else type=roll<.48?'ammo':roll<.65?'health':roll<.75?'armor':roll<.84?'fire':roll<.93?'damage':'reload';
  const a=Math.random()*Math.PI*2,r=.8+Math.random()*1.1;
  spawnPickup(type,x+Math.cos(a)*r,z+Math.sin(a)*r);
}
function collectPickup(pickup){
  const type=pickup.type;
  if(type==='ammo'){
    // A cache services every acquired weapon, so switching weapons never strands the player.
    weaponStates[activeWeapon].ammo=ammo;weaponStates[activeWeapon].reserve=reserve;
    const gains={rifle:60,shotgun:10,smg:100,rocket:2};
    let total=0;const details=[];
    for(const key of weaponOrder){
      const state=weaponStates[key];if(!state.unlocked)continue;
      const cap=weaponDefs[key].capacity;
      const gained=Math.min(gains[key],Math.max(0,cap-state.reserve));
      state.reserve+=gained;total+=gained;
      if(gained)details.push(`${key.toUpperCase()} +${gained}`);
    }
    reserve=weaponStates[activeWeapon].reserve;ammo=weaponStates[activeWeapon].ammo;
    if(total<=0){showMessage('ALL WEAPON AMMO FULL');return false;}
    showMessage(`AMMO CACHE // ${details.join(' · ')}`);
  }else if(type==='health'){
    const gained=Math.min(35,maxHealth-health);health+=gained;
    if(gained<=0){showMessage('HEALTH ALREADY FULL');return false;}
    showMessage(`VOID MEND // +${gained} HEALTH`);
  }else if(type==='armor'){
    armor+=100;showMessage('VOID ARMOR // +100 ARMOR');
  }else if(type==='fire'){
    fireBoostTimer=15;currentFireInterval=BASE_FIRE_INTERVAL*.62;
    showMessage('RAPID VOID // 15 SECONDS');
  }else if(type==='damage'){
    damageBoostTimer=15;showMessage('VOID OVERCHARGE // 15 SECONDS');
  }else if(type==='reload'){
    reloadBoostTimer=15;showMessage('QUICKLOAD // 15 SECONDS');
  }else if(type==='eclipse'){
    let banished=0;
    for(const enemy of enemies){if(!enemy.dead){enemy.dead=true;enemy.group.visible=false;banished++;score+=100;}}
    spawnQueue.length=0;spawnQueueTimer=0;
    showMessage(`ECLIPSE // ${banished} ENTITIES BANISHED`);sfx('banish');
  }
  tone(type==='health'?620:type==='eclipse'?90:440,.22,'sine',.12,260);
  updateHud();scene.remove(pickup.group);return true;
}

function spawnWave(){
  const count=Math.min(3+wave*2,20);
  spawnQueue.length=0;
  if(wave%10===0)spawnQueue.push({x:0,z:0,boss:true});
  for(let i=0;i<count;i++){
    const a=Math.random()*Math.PI*2,r=23+Math.random()*7;
    spawnQueue.push({x:Math.cos(a)*r,z:Math.sin(a)*r});
  }
  spawnQueueTimer=.18;
  const damageTier=Math.floor(wave/10);
  showMessage(damageTier>0&&wave%10===0?`WAVE ${wave} // WEAPON DAMAGE +${damageTier*15}%`:`WAVE ${wave} // THEY FOUND YOU`);
  $('wave').textContent=wave;
}
function showMessage(text){
  $('message').textContent=text;$('message').style.opacity=1;messageTimer=2;
}
function updateHud(){
  health=Math.max(0,Math.min(maxHealth,Number.isFinite(health)?health:0));
  armor=Math.max(0,Number.isFinite(armor)?armor:0);
  ammo=Math.max(0,Math.floor(Number.isFinite(ammo)?ammo:0));
  reserve=Math.max(0,Math.floor(Number.isFinite(reserve)?reserve:0));
  $('health').textContent=Math.ceil(health);
  $('healthbar').style.width=(health/maxHealth*100)+'%';
  armorFill.style.width=Math.min(100,armor/100*100)+'%';
  armorValue.textContent=Math.floor(armor);
  armorHud.style.opacity=armor>0?'1':'.68';
  $('ammo').textContent=ammo;$('reserve').textContent=reserve;
  if(weaponStates[activeWeapon]){weaponStates[activeWeapon].ammo=ammo;weaponStates[activeWeapon].reserve=reserve;}
  weaponHud.textContent=`${weaponDefs[activeWeapon].name}  //  [${weaponOrder.indexOf(activeWeapon)+1}]`;
  const boss=enemies.find(e=>e.isBoss&&!e.dead);
  if(boss){bossHud.style.display='block';$('void-boss-health').style.width=Math.max(0,boss.hp/boss.maxHp*100)+'%';}
  else if(!bossWaveActive)bossHud.style.display='none';
  if(boostHud)boostHud.textContent=[fireBoostTimer>0?`FIRE RATE ${fireBoostTimer.toFixed(1)}s`:'',damageBoostTimer>0?`VOID DAMAGE ${damageBoostTimer.toFixed(1)}s`:'',reloadBoostTimer>0?`QUICKLOAD ${reloadBoostTimer.toFixed(1)}s`:'' ].filter(Boolean).join('  //  ');
  if(weaponSlotsHud)weaponSlotsHud.innerHTML=weaponOrder.map((key,i)=>{const d=weaponDefs[key],st=weaponStates[key];return `<div style="opacity:${st.unlocked?1:.48};color:${activeWeapon===key?'#f0d7ff':'#b99acb'};margin:3px 0">${i+1} · ${d.name} <span style="float:right">${st.unlocked?`${key===activeWeapon?ammo:st.ammo}/${key===activeWeapon?reserve:st.reserve}`:`WAVE ${d.unlock}`}</span></div>`;}).join('');
}
function damagePlayer(amount){
  sfx('hurt');
  const absorbed=Math.min(armor,amount);armor-=absorbed;health-=Math.max(0,amount-absorbed);
  $('hurt-flash').style.opacity=.8;setTimeout(()=>$('hurt-flash').style.opacity=0,110);
  updateHud();if(health<=0)endGame();
}
function endGame(){
  gameOver=true;controls.unlock();$('hud').classList.add('hidden');
  $('final-wave').textContent=wave;$('gameover-screen').classList.remove('hidden');
}
function reload(){
  if(reloadTimer>0||ammo===weaponDefs[activeWeapon].mag||reserve<=0||!started||paused||gameOver)return;
  isFiring=false;
  activeReloadDuration=reloadBoostTimer>0?.34:weaponDefs[activeWeapon].reload;
  reloadTimer=activeReloadDuration;reloadAnim=activeReloadDuration;sfx('reload');showMessage(reloadBoostTimer>0?'QUICK RELOAD':'RELOADING');
}
// Reusable tracer pool prevents geometry/material allocation on every automatic shot.
const tracerGeo=new THREE.CylinderGeometry(.018,.026,1,6,1,true);
const tracerMat=new THREE.MeshBasicMaterial({color:0xd9a0ff,transparent:true,opacity:.94,blending:THREE.AdditiveBlending,depthWrite:false});
const tracerPool=Array.from({length:7},()=>{const m=new THREE.Mesh(tracerGeo,tracerMat);m.visible=false;scene.add(m);return m;});
function showTracer(origin,end){
  const v=end.clone().sub(origin),len=v.length();if(len<.05)return;
  const mesh=tracerPool[tracerCursor++%tracerPool.length];
  mesh.position.copy(origin).add(end).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
  mesh.scale.set(1,len,1);mesh.visible=true;mesh.userData.life=.105;
}

function shoot(){
  if(!controls.isLocked||shootCooldown>0||reloadTimer>0||gameOver)return;
  if(ammo<=0){isFiring=false;showMessage('EMPTY // PRESS R');return;}
  if(!audioCtx)initAudio();
  sfx('shot');
  ammo--;shootCooldown=activeWeapon==='rifle'&&fireBoostTimer>0?BASE_FIRE_INTERVAL*.62:weaponDefs[activeWeapon].interval*(fireBoostTimer>0?.62:1);weaponStates[activeWeapon].ammo=ammo;updateHud();
  muzzleFlash.visible=true;muzzleCore.visible=true;muzzleFlashTimer=.055;weapon.position.z=-.68;
  const pelletCount=activeWeapon==='shotgun'?8:1;
  const spread=activeWeapon==='shotgun'?.17:0;
  const hitDamage=new Map();
  let firstImpact=null;
  const targets=[];
  for(const e of enemies)if(!e.dead&&e.group.visible)e.group.traverse(o=>{if(o.isMesh)targets.push(o);});
  for(let pellet=0;pellet<pelletCount;pellet++){
    const aim=new THREE.Vector2(
      pelletCount>1?(Math.random()-.5)*spread:0,
      pelletCount>1?(Math.random()-.5)*spread:0
    );
    raycaster.setFromCamera(aim,camera);
    const hits=raycaster.intersectObjects(targets,false);
    if(!hits.length)continue;
    if(!firstImpact)firstImpact=hits[0].point.clone();
    // Shotgun rays penetrate: each ray can damage one surface hit per enemy along its path.
    const hitThisRay=new Set();
    for(const hit of hits){
      const obj=hit.object;
      const enemy=enemies.find(e=>{let node=obj;while(node&&node!==e.group)node=node.parent;return node===e.group;});
      if(!enemy||hitThisRay.has(enemy))continue;
      hitThisRay.add(enemy);
      let isHeadshot=false,node=obj;
      while(node&&node!==enemy.group){if(node===enemy.headPivot){isHeadshot=true;break;}node=node.parent;}
      const def=weaponDefs[activeWeapon];
      const baseDamage=isHeadshot?def.head:def.damage;
      const waveDamageMultiplier=1+Math.floor(wave/10)*.15;
      const damage=Math.round(baseDamage*waveDamageMultiplier*(damageBoostTimer>0?1.6:1));
      const current=hitDamage.get(enemy)||{damage:0,headshot:false};
      current.damage+=damage;current.headshot=current.headshot||isHeadshot;hitDamage.set(enemy,current);
    }
  }
  const muzzleWorld=new THREE.Vector3();weapon.localToWorld(muzzleWorld.set(0,.02,-.91));
  const aimEnd=firstImpact||camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(28));
  if(aimEnd.distanceTo(muzzleWorld)>.05)showTracer(muzzleWorld,aimEnd);
  if(activeWeapon==='rocket'){
    const impact=firstImpact||camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(32));
    const blast=new THREE.Mesh(new THREE.SphereGeometry(1,12,10),new THREE.MeshBasicMaterial({color:0xb64aff,transparent:true,opacity:.58,blending:THREE.AdditiveBlending,depthWrite:false}));
    blast.position.copy(impact);blast.scale.setScalar(1.5);scene.add(blast);effects.push({obj:blast,life:.32,fade:true});
    for(const other of enemies){
      if(other.dead)continue;
      const d=other.group.position.distanceTo(impact);
      if(d<11){
        const splash=Math.round(weaponDefs.rocket.damage*(1-d/11)*(damageBoostTimer>0?1.6:1));
        other.hp-=splash;
        if(other.hp<=0){other.dead=true;other.group.visible=false;score+=100;dropPickup(other.group.position.x,other.group.position.z);}
      }
    }
  }else{
    for(const [enemy,result] of hitDamage){
      enemy.hp-=result.damage;sfx('hit');
      if(!enemy.isBoss)enemy.group.scale.multiplyScalar(result.headshot?.975:.99);
      $('hitmarker').style.opacity=1;
      if(result.headshot)showMessage('HEADSHOT // VOID IMPACT');
      if(enemy.hp<=0&&!enemy.dead){
        enemy.dead=true;score+=100;sfx('banish');showMessage(`VOID ENTITY BANISHED // ${score} PTS`);
        dropPickup(enemy.group.position.x,enemy.group.position.z);enemy.group.visible=false;
      }
    }
    if(hitDamage.size){
      crosshair.style.transform='translate(-50%,-50%) scale(1.22)';
      setTimeout(()=>{$('hitmarker').style.opacity=0;crosshair.style.transform='translate(-50%,-50%) scale(1)';},100);
    }
  }
  // Impact feedback stays in the HUD; no temporary point light is created.
}
function restart(){
  startVoidMusic();
  for(const e of enemies)scene.remove(e.group);enemies.length=0;
  for(const item of pickups)scene.remove(item.group);pickups.length=0;
  spawnQueue.length=0;spawnQueueTimer=0;for(const t of tracerPool)t.visible=false;maxHealth=BASE_MAX_HEALTH;health=maxHealth;armor=0;activeWeapon='rifle';for(const [k,v] of Object.entries(weaponStates)){v.unlocked=k==='rifle';v.ammo=weaponDefs[k].mag;v.reserve=weaponDefs[k].capacity;}ammo=weaponDefs.rifle.mag;reserve=weaponDefs.rifle.capacity;fireBoostTimer=0;damageBoostTimer=0;reloadBoostTimer=0;activeReloadDuration=RELOAD_DURATION;currentFireInterval=BASE_FIRE_INTERVAL;wave=1;score=0;spawnTimer=0;gameOver=false;paused=false;bossWaveActive=false;bossHud.style.display='none';configureWeaponVisual('rifle');jumpVelocity=0;jumpHeight=0;
  camera.position.set(0,1.7,8);camera.rotation.set(0,0,0);lastSafePlayerPosition.set(0,1.7,8);
  $('gameover-screen').classList.add('hidden');$('pause-screen').classList.add('hidden');$('hud').classList.remove('hidden');
  updateHud();spawnWave();controls.lock();
}
// Compact reference panels are injected into both existing screens so the controls and progression
// stay visible without requiring edits to index.html or the stylesheet.
function addGameGuide(screenId,titleText){
  const screen=$(screenId);
  if(!screen||screen.querySelector('.void-game-guide'))return;
  const panel=document.createElement('div');
  panel.className='void-game-guide';
  Object.assign(panel.style,{width:'min(760px,92vw)',maxHeight:'34vh',overflowY:'auto',boxSizing:'border-box',margin:'16px auto 0',padding:'12px 16px',border:'1px solid rgba(164,91,220,.55)',borderRadius:'8px',background:'rgba(5,2,12,.88)',color:'#e2d0f3',font:'12px/1.5 Arial,sans-serif',textAlign:'left',boxShadow:'0 0 24px rgba(119,38,174,.2)'});
  panel.innerHTML=`<div style="font-weight:800;letter-spacing:2px;color:#d7a7ff;margin-bottom:8px">${titleText}</div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px">
    <div><b style="color:#c58aff">CONTROLS</b><br>WASD move · Mouse aim · Left click fire<br>Shift sprint · Space jump · R reload<br>E interact with altar · Esc pause<br>1–4 switch to an acquired weapon</div>
    <div><b style="color:#c58aff">WEAPONS / UNLOCKS</b><br>1 Dvrk Energy Rifle — starting weapon; 30 mag; 30 body / 70 head damage<br>2 Voidbreaker Shotgun — wave 5; 5 shells; wide 8-ray spread with penetration; 16 body / 24 head per hit<br>3 Nightfall SMG — wave 10; 50 mag; 20 body / 40 head damage<br>4 Riftmaker Rocket Launcher — wave 20; 1 rocket / 4 reserve; 420 max blast damage, 11m radius<br><span style="opacity:.8">Reach the matching altar and press E to acquire each weapon.</span></div>
    <div><b style="color:#c58aff">DROPS / SURVIVAL</b><br>Health: restore up to 35 HP. Max HP +5 after every cleared wave; no automatic healing.<br>Armor: +100 armor; absorbs incoming damage before health.<br>Ammo: replenishes reserve ammo for every unlocked weapon. Weapon damage rises 15% every 10 waves from wave 10 onward (rockets excluded).<br>Rapid Fire, Damage Boost, Quickload: 15-second effects; dropped boosts expire after 15 seconds.<br>Eclipse: exceptionally rare; banishes active enemies.</div>
  </div>`;
  screen.appendChild(panel);
}
addGameGuide('start-screen','FIELD GUIDE // THE VOID');
addGameGuide('pause-screen','FIELD GUIDE // PAUSED');
$('start-button').addEventListener('click',()=>{initAudio();if(audioCtx&&audioCtx.state==='suspended')audioCtx.resume();startVoidMusic();started=true;$('start-screen').classList.add('hidden');$('hud').classList.remove('hidden');spawnWave();controls.lock();});
$('resume-button').addEventListener('click',()=>controls.lock());
$('restart-button').addEventListener('click',restart);
$('again-button').addEventListener('click',restart);
document.addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(e.code==='KeyR')reload();
  if(e.code==='Digit1')switchWeapon('rifle');if(e.code==='Digit2')switchWeapon('shotgun');if(e.code==='Digit3')switchWeapon('smg');if(e.code==='Digit4')switchWeapon('rocket');
  if(e.code==='KeyE'&&controls.isLocked)interactAltar();
  if(e.code==='Space'&&!e.repeat&&controls.isLocked&&jumpHeight<=0){jumpVelocity=6.2;e.preventDefault();}
  if(e.code==='Escape'&&started&&!gameOver&&controls.isLocked){controls.unlock();}
});
document.addEventListener('keyup',e=>keys[e.code]=false);
document.addEventListener('mousedown',e=>{if(e.button===0&&controls.isLocked){isFiring=true;shoot();}});
document.addEventListener('mouseup',e=>{if(e.button===0)isFiring=false;});
window.addEventListener('blur',()=>{isFiring=false;for(const key in keys)keys[key]=false;});
controls.addEventListener('lock',()=>{paused=false;lastSafePlayerPosition.copy(controls.getObject().position);$('pause-screen').classList.add('hidden');crosshair.style.display='block';boostHud.style.display='block';weaponHud.style.display='block';weaponSlotsHud.style.display='block';updateHud();});
controls.addEventListener('unlock',()=>{
  isFiring=false;for(const key in keys)keys[key]=false;crosshair.style.display='none';boostHud.style.display='none';weaponHud.style.display='none';extraHud.style.display='none';weaponSlotsHud.style.display='none';
  if(started&&!gameOver){paused=true;$('pause-screen').classList.remove('hidden');}
});
window.addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));
});

function update(dt){
  if(!controls.isLocked||gameOver)return;
  shootCooldown=Math.max(0,shootCooldown-dt);
  if(fireBoostTimer>0){fireBoostTimer=Math.max(0,fireBoostTimer-dt);if(fireBoostTimer===0)currentFireInterval=BASE_FIRE_INTERVAL;}
  if(damageBoostTimer>0)damageBoostTimer=Math.max(0,damageBoostTimer-dt);
  if(reloadBoostTimer>0)reloadBoostTimer=Math.max(0,reloadBoostTimer-dt);
  if(fireBoostTimer>0||damageBoostTimer>0||reloadBoostTimer>0||boostHud.textContent)updateHud();
  if(isFiring&&activeWeapon!=='shotgun'&&shootCooldown<=0&&reloadTimer<=0)shoot();
  if(muzzleFlashTimer>0){muzzleFlashTimer-=dt;if(muzzleFlashTimer<=0){muzzleFlash.visible=false;muzzleCore.visible=false;}}
  if(spawnQueue.length){spawnQueueTimer-=dt;if(spawnQueueTimer<=0){const next=spawnQueue.shift();makeEnemy(next.x,next.z,!!next.boss);spawnQueueTimer=next.boss?1.2:.42;}}
  for(const tracer of tracerPool){if(tracer.visible){tracer.userData.life-=dt;if(tracer.userData.life<=0)tracer.visible=false;}}
  if(reloadTimer>0){reloadTimer-=dt;if(reloadTimer<=0){reloadTimer=0;const n=Math.min(weaponDefs[activeWeapon].mag-ammo,reserve);ammo+=n;reserve-=n;weaponStates[activeWeapon].ammo=ammo;weaponStates[activeWeapon].reserve=reserve;updateHud();showMessage('LOADED');}}
  reloadAnim=Math.max(0,reloadAnim-dt);
  const reloadPhase=1-reloadAnim/activeReloadDuration;
  const reloadPose=Math.sin(Math.PI*THREE.MathUtils.clamp(reloadPhase,0,1));
  if(messageTimer>0){messageTimer-=dt;if(messageTimer<=0)$('message').style.opacity=0;}
  recoilKick=Math.max(0,recoilKick-dt*1.15);
  const movingInput=!!(keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD);
  weaponBob+=dt*(movingInput?9:2);
  weapon.position.x=THREE.MathUtils.lerp(weapon.position.x,.34+(movingInput?Math.sin(weaponBob)*.012:0),dt*8);
  weapon.position.y=THREE.MathUtils.lerp(weapon.position.y,-.29+(movingInput?Math.abs(Math.cos(weaponBob))*.012:0)-reloadPose*.105,dt*10);
  weapon.position.z=THREE.MathUtils.lerp(weapon.position.z,-.58-recoilKick+reloadPose*.075,dt*16);
  weapon.rotation.x=THREE.MathUtils.lerp(weapon.rotation.x,recoilKick*.8+reloadPose*.28,dt*12);
  weapon.rotation.z=THREE.MathUtils.lerp(weapon.rotation.z,-reloadPose*.3,dt*12);
  weapon.rotation.y=THREE.MathUtils.lerp(weapon.rotation.y,reloadPose*.055,dt*12);
  chamber.rotation.y+=dt*1.6;
  chamberShell.rotation.z+=dt*(reloadPose>0?9:0);
  // First-person movement with gentle acceleration and gravity.
  const speed=(keys.ShiftLeft||keys.ShiftRight)?9.5:4.5; // Responsive movement with a true escape sprint.
  direction.set(0,0,0);
  if(keys.KeyW)direction.z-=1;if(keys.KeyS)direction.z+=1;if(keys.KeyA)direction.x-=1;if(keys.KeyD)direction.x+=1;
  direction.normalize();
  const forward=new THREE.Vector3();camera.getWorldDirection(forward);forward.y=0;forward.normalize();
  const right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize();
  velocity.set(0,0,0);
  velocity.addScaledVector(forward,-direction.z*speed*dt);
  velocity.addScaledVector(right,direction.x*speed*dt);
  const p=controls.getObject().position;
  // Resolve each axis independently. The old radial push-out could snap the player
  // between overlapping obstacle circles, which felt like a brief teleport.
  const blockedAt=(x,z)=>{
    const radius=Math.hypot(x,z);
    if(radius>arenaRadius-2)return true;
    // Continuous perimeter-wall collider, preserving the four broad gate openings.
    if(Math.abs(radius-34.2)<1.35){
      const angle=Math.atan2(z,x),gateAngles=[0,Math.PI/2,Math.PI,-Math.PI/2];
      const inGate=gateAngles.some(a=>Math.abs(Math.atan2(Math.sin(angle-a),Math.cos(angle-a)))<.205);
      if(!inGate)return true;
    }
    for(const o of obstacles){const minDist=Math.max(1.55,o.r||1.55);if(Math.hypot(x-o.x,z-o.z)<minDist)return true;}
    return false;
  };
  const nextX=p.x+velocity.x;
  if(!blockedAt(nextX,p.z))p.x=nextX;
  const nextZ=p.z+velocity.z;
  if(!blockedAt(p.x,nextZ))p.z=nextZ;
  // Recover from unexpected external position jumps instead of snapping across the arena.
  const movedSinceSafe=Math.hypot(p.x-lastSafePlayerPosition.x,p.z-lastSafePlayerPosition.z);
  const physicallyPossible=speed*dt*1.8+.12;
  if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||movedSinceSafe>physicallyPossible){p.x=lastSafePlayerPosition.x;p.z=lastSafePlayerPosition.z;}
  else lastSafePlayerPosition.set(p.x,p.y,p.z);
  // Floating supply drops bob in place and are collected by walking close to them.
  for(let i=pickups.length-1;i>=0;i--){
    const item=pickups[i];if(Number.isFinite(item.life))item.life-=dt;
    item.group.position.y=.72+Math.sin(clock.elapsedTime*2.2+item.phase)*.12;
    item.group.rotation.y+=dt*.9;item.ring.rotation.z+=dt*.7;
    const pd=Math.hypot(p.x-item.group.position.x,p.z-item.group.position.z);
    if(pd<1.65){
      if(collectPickup(item))pickups.splice(i,1);
    }else if(item.life<=0){scene.remove(item.group);pickups.splice(i,1);}
  }
  // Wraith AI: stalk at range, visibly telegraph, lunge, then recover.
  for(const e of enemies){
    if(e.dead)continue;
    const g=e.group,dx=p.x-g.position.x,dz=p.z-g.position.z,d=Math.max(.001,Math.hypot(dx,dz)),t=clock.elapsedTime+e.phase;
    const nx=dx/d,nz=dz/d;
    if(e.isBoss){e.aoeCooldown-=dt;$('void-boss-health').style.width=Math.max(0,e.hp/e.maxHp*100)+'%';if(d<8&&e.aoeCooldown<=0){damagePlayer(13);e.aoeCooldown=2.6;showMessage('VOID PULSE // MOVE AWAY');}}
    if(e.state==='stalk'){
      if(d>2.15){g.position.x+=nx*e.speed*dt;g.position.z+=nz*e.speed*dt;}
      e.attack-=dt;
      if(d<9&&e.attack<=0){e.state='windup';e.windup=.62;e.attack=1.9+Math.random()*.65;sfx('enemy');}
    } else if(e.state==='windup'){
      e.windup-=dt;
      g.position.x-=nx*.12*dt;g.position.z-=nz*.12*dt;
      if(e.windup<=0){e.state='lunge';e.lunge=.28;}
    } else if(e.state==='lunge'){
      const step=Math.min(dt,e.lunge);
      g.position.x+=nx*10.5*step;g.position.z+=nz*10.5*step;e.lunge-=dt;
      if(d<2.85){damagePlayer(16);e.state='recover';e.attack=1.15;}
      else if(e.lunge<=0){e.state='recover';e.attack=.8;}
    } else if(e.state==='recover'){
      e.attack-=dt;if(e.attack<=0)e.state='stalk';
    }
    g.lookAt(p.x,1.35,p.z);
    g.position.y=Math.sin(t*2.2)*.15;
    e.torso.rotation.z=Math.sin(t*1.5)*.045+(e.state==='windup'?.12:0);
    e.headPivot.rotation.x=Math.sin(t*1.15)*.1+(e.state==='windup'?-.24:0);
    e.headPivot.rotation.z=Math.sin(t*.8)*.07;
    const lungePose=e.state==='lunge'?.55:(e.state==='windup'?.28:0);
    e.arms[0].rotation.z=THREE.MathUtils.lerp(e.arms[0].rotation.z,.15+Math.sin(t*2.3)*.13+lungePose,dt*7);
    e.arms[1].rotation.z=THREE.MathUtils.lerp(e.arms[1].rotation.z,-.15-Math.sin(t*2.3)*.13-lungePose,dt*7);
    e.shroud.rotation.z=Math.sin(t*1.6)*.08;
  }
  if(enemies.length&&spawnQueue.length===0&&enemies.every(e=>e.dead)){
    enemies.length=0;
    const supplyAngle=Math.random()*Math.PI*2;
    spawnPickup('ammo',Math.cos(supplyAngle)*8,Math.sin(supplyAngle)*8);
    spawnPickup(Math.random()<.55?'health':(Math.random()<.5?'fire':'damage'),Math.cos(supplyAngle+Math.PI)*8,Math.sin(supplyAngle+Math.PI)*8);
    bossWaveActive=false;bossHud.style.display='none';
    maxHealth+=5;
    showMessage(`WAVE CLEARED // MAX HEALTH +5 // ${maxHealth} HP`);
    wave++;updateHud();spawnTimer=2.8;
  }
  if(spawnTimer>0){spawnTimer-=dt;if(spawnTimer<=0)spawnWave();}
  for(const item of altarDisplays){const unlocked=wave>=item.station.unlock;item.lockRing.material.opacity=unlocked?.95:.28;item.display.rotation.y+=dt*.18;item.display.position.y=1.05+Math.sin(clock.elapsedTime*1.8)*.08;}
  // The Void breathes gently: rift light and drifting motes pulse without flashing.
  riftGlow.intensity=42+Math.sin(clock.elapsedTime*1.15)*6;
  purpleLight.intensity=58+Math.sin(clock.elapsedTime*.62)*7;
  for(let i=0;i<riftSpirals.length;i++)riftSpirals[i].rotation.y+=(i===0?1:-.72)*dt;
  riftCore.material.opacity=.52+Math.sin(clock.elapsedTime*2.1)*.16;
  moteMat.opacity=.61+Math.sin(clock.elapsedTime*.7)*.07;
  // Ambient motes drift slowly.
  const pos=motes.geometry.attributes.position, arr=pos.array;
  for(let i=0;i<moteCount;i++){const j=i*3+1;arr[j]+=dt*(.08+moteSizes[i]*.12);if(arr[j]>14)arr[j]=-1;}
  pos.needsUpdate=true;
  for(let i=effects.length-1;i>=0;i--){
    const fx=effects[i];fx.life-=dt;
    if(fx.velocity){fx.obj.position.addScaledVector(fx.velocity,dt);fx.velocity.y-=2.0*dt;}
    if(fx.obj.isLight)fx.obj.intensity=Math.max(0,fx.life*15);
    if(fx.fade&&fx.obj.material)fx.obj.material.opacity=Math.max(0,fx.life);
    if(fx.life<=0){scene.remove(fx.obj);if(fx.obj.geometry)fx.obj.geometry.dispose();effects.splice(i,1);}
  }
  // Subtle camera bob.
  const moving=direction.lengthSq()>0;
  if(jumpHeight>0||jumpVelocity>0){jumpVelocity-=18*dt;jumpHeight+=jumpVelocity*dt;if(jumpHeight<=0){jumpHeight=0;jumpVelocity=0;}}
  camera.position.y=1.7+jumpHeight+(moving?Math.sin(clock.elapsedTime*12)*.025:0);
}
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.04);
  if(started)update(dt);
  renderer.render(scene,camera);
}
animate();
updateHud();
$('loading').classList.add('hidden');
