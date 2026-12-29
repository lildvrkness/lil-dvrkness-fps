import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

const $ = (id) => document.getElementById(id);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07030d);
scene.fog = new THREE.FogExp2(0x10071c, 0.035);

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

// Lightweight HUD overlays are created here so the existing HTML does not need editing.
const crosshair=document.createElement('div');
crosshair.id='void-crosshair';
crosshair.innerHTML='<i></i><i></i><i></i><i></i><b></b>';
Object.assign(crosshair.style,{display:'none',position:'fixed',left:'50%',top:'50%',width:'22px',height:'22px',transform:'translate(-50%,-50%)',zIndex:'30',pointerEvents:'none',filter:'drop-shadow(0 0 4px #b85aff)'});
for(const child of crosshair.children)Object.assign(child.style,{position:'absolute',display:'block',background:'#ead7ff',boxShadow:'0 0 5px #a43dff'});
Object.assign(crosshair.children[0].style,{width:'2px',height:'6px',left:'10px',top:'0'});
Object.assign(crosshair.children[1].style,{width:'2px',height:'6px',left:'10px',bottom:'0'});
Object.assign(crosshair.children[2].style,{width:'6px',height:'2px',left:'0',top:'10px'});
Object.assign(crosshair.children[3].style,{width:'6px',height:'2px',right:'0',top:'10px'});
Object.assign(crosshair.children[4].style,{width:'3px',height:'3px',borderRadius:'50%',left:'9.5px',top:'9.5px'});
document.body.appendChild(crosshair);
const boostHud=document.createElement('div');boostHud.id='void-boost-hud';
Object.assign(boostHud.style,{display:'none',position:'fixed',left:'50%',top:'calc(50% + 24px)',transform:'translateX(-50%)',zIndex:'30',pointerEvents:'none',color:'#d9b5ff',font:'600 11px/1.5 Arial,sans-serif',letterSpacing:'1.5px',textAlign:'center',textShadow:'0 0 8px #8d28d5',whiteSpace:'pre-line'});
document.body.appendChild(boostHud);


const controls = new PointerLockControls(camera, renderer.domElement);
const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const keys = {};
let started = false, paused = false, gameOver = false;
let health = 100, ammo = 30, reserve = 120, wave = 1, score = 0;
const MAG_SIZE = 30, MAX_HEALTH = 100;
let fireBoostTimer = 0, damageBoostTimer = 0;
const pickups = [];
let shootCooldown = 0, reloadTimer = 0, spawnTimer = 0, messageTimer = 0;
let isFiring = false;
const enemies = [], effects = [], obstacles = [];
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
const arenaRadius = 46;

scene.add(new THREE.HemisphereLight(0xb99bd8, 0x100714, 1.45));
const ambient = new THREE.AmbientLight(0x70438f, 0.48); scene.add(ambient);
const moon = new THREE.DirectionalLight(0xd8c5ff, 1.05);
moon.position.set(-12, 24, 8); scene.add(moon);
// Keep only the two large atmospheric lights; small architectural accents are emissive materials.
const purpleLight = new THREE.PointLight(0x8c22ff, 72, 48); purpleLight.position.set(0,8,0); scene.add(purpleLight);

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
  for(let i=0;i<26;i++){let x=Math.random()*512,y=Math.random()*512;ctx.beginPath();ctx.moveTo(x,y);for(let j=0;j<4;j++){x+=(Math.random()-.5)*25;y+=8+Math.random()*17;ctx.lineTo(x,y);}ctx.strokeStyle='rgba(5,2,12,.55)';ctx.lineWidth=1.2;ctx.stroke();}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t;
}
function makeFloorTexture(){
  const c=document.createElement('canvas');c.width=512;c.height=512;const ctx=c.getContext('2d');ctx.fillStyle='#17121e';ctx.fillRect(0,0,512,512);
  const size=128;for(let y=0;y<4;y++)for(let x=0;x<4;x++){const n=20+Math.floor(Math.random()*10);ctx.fillStyle=`rgb(${n},${n-2},${n+9})`;ctx.fillRect(x*size+3,y*size+3,size-6,size-6);ctx.strokeStyle='rgba(2,1,6,.9)';ctx.lineWidth=5;ctx.strokeRect(x*size+3,y*size+3,size-6,size-6);}
  for(let i=0;i<7000;i++){ctx.fillStyle=Math.random()>.5?'rgba(180,145,205,.06)':'rgba(0,0,0,.13)';ctx.fillRect(Math.random()*512,Math.random()*512,1,1);}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.repeat.set(3,3);t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t;
}
const stoneTexture=makeStoneTexture(), floorTexture=makeFloorTexture();
// THE VOID: fractured obsidian floor, ritual rings and floating monoliths.
const floor = new THREE.Mesh(new THREE.CircleGeometry(48, 96), new THREE.MeshStandardMaterial({map:floorTexture,color:0xaaa0b5,roughness:.9,metalness:.18,emissive:0x08040e}));
floor.rotation.x = -Math.PI/2; scene.add(floor);
const outerRim = new THREE.Mesh(new THREE.TorusGeometry(43,.22,10,220), new THREE.MeshStandardMaterial({color:0x241033,metalness:.8,roughness:.3,emissive:0x260b40}));
outerRim.rotation.x=Math.PI/2; outerRim.position.y=.08; scene.add(outerRim);

// Broken concentric runes, deliberately interrupted to feel ancient rather than like a grid.
const runeMat = new THREE.MeshBasicMaterial({color:0x8f36d2,transparent:true,opacity:.72});
for (const r of [7.5,13,20,28]) {
  for(let seg=0;seg<4;seg++){
    const arc=new THREE.Mesh(new THREE.TorusGeometry(r,.035,5,64,Math.PI*.38),runeMat);
    arc.rotation.x=-Math.PI/2;
    arc.rotation.z=seg*Math.PI/2 + .08;
    arc.position.y=.055+seg*.002;
    scene.add(arc);
  }
}

// Central rift: a dark opening with a violet energy well and suspended fragments.
const rift = new THREE.Mesh(new THREE.CircleGeometry(4.7,96),new THREE.MeshBasicMaterial({color:0x020106}));
rift.rotation.x=-Math.PI/2;rift.position.y=.075;scene.add(rift);
const riftGlow = new THREE.PointLight(0x8b20e8,34,18);riftGlow.position.set(0,1.1,0);scene.add(riftGlow);
for(let i=0;i<26;i++){
  const a=i/26*Math.PI*2, r=4.9+Math.random()*1.1;
  const shard=new THREE.Mesh(new THREE.OctahedronGeometry(.18+Math.random()*.35,0),new THREE.MeshStandardMaterial({color:0x21102f,metalness:.75,roughness:.25,emissive:0x351052}));
  shard.position.set(Math.cos(a)*r,.35+Math.random()*2.8,Math.sin(a)*r);
  shard.rotation.set(Math.random()*3,Math.random()*3,Math.random()*3);scene.add(shard);
}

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

// Shattered stained-glass fragments hang high in the ruined walls.
for(let i=0;i<34;i++){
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
for(let i=0;i<42;i++){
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

// Floating dust / violet motes.
const moteCount=320, motePositions=new Float32Array(moteCount*3), moteSizes=new Float32Array(moteCount);
for(let i=0;i<moteCount;i++){motePositions[i*3]=(Math.random()-.5)*75;motePositions[i*3+1]=Math.random()*13;motePositions[i*3+2]=(Math.random()-.5)*75;moteSizes[i]=Math.random();}
const moteGeo=new THREE.BufferGeometry();moteGeo.setAttribute('position',new THREE.BufferAttribute(motePositions,3));
const moteMat=new THREE.PointsMaterial({color:0xc184ff,size:.09,transparent:true,opacity:.68,depthWrite:false,blending:THREE.AdditiveBlending});
const motes=new THREE.Points(moteGeo,moteMat);scene.add(motes);

// Weapon model attached to the camera.

// Browser-native sound design: generated locally with Web Audio, no asset downloads.
let audioCtx=null, masterGain=null, ambientNodes=[];
function initAudio(){
  if(audioCtx)return;
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return;
  audioCtx=new AC();masterGain=audioCtx.createGain();masterGain.gain.value=.24;masterGain.connect(audioCtx.destination);
  const drone1=audioCtx.createOscillator(),drone2=audioCtx.createOscillator(),filter=audioCtx.createBiquadFilter(),gain=audioCtx.createGain();
  drone1.type='sawtooth';drone1.frequency.value=46;drone2.type='sine';drone2.frequency.value=69;
  filter.type='lowpass';filter.frequency.value=155;gain.gain.value=.12;
  drone1.connect(filter);drone2.connect(filter);filter.connect(gain);gain.connect(masterGain);
  drone1.start();drone2.start();ambientNodes=[drone1,drone2,filter,gain];
}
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
const muzzle=new THREE.PointLight(0xc36aff,0,5);muzzle.position.set(0,.02,-.78);weapon.add(muzzle);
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
const RELOAD_DURATION=.95;
const BASE_FIRE_INTERVAL=.105; // Automatic fire: approximately 9.5 shots per second.
let currentFireInterval=BASE_FIRE_INTERVAL;

function makeEnemy(x,z){
  const group=new THREE.Group();
  const shadowMat=new THREE.MeshStandardMaterial({color:0x030207,roughness:.96,metalness:.08,emissive:0x12051d});
  const edgeGlow=new THREE.MeshBasicMaterial({color:0x6f20a8,transparent:true,opacity:.65});
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.34,1.05,6,12),shadowMat);
  torso.position.y=1.45;torso.scale.set(.76,1.12,.7);group.add(torso);
  const rib=new THREE.Mesh(new THREE.SphereGeometry(.4,14,12),shadowMat);rib.position.set(0,1.72,-.015);rib.scale.set(1,.72,.72);group.add(rib);
  const headPivot=new THREE.Group();headPivot.position.y=2.55;group.add(headPivot);
  const skull=new THREE.Mesh(new THREE.SphereGeometry(.31,16,12),shadowMat);skull.scale.set(.86,1.18,.82);headPivot.add(skull);
  const jaw=new THREE.Mesh(new THREE.ConeGeometry(.2,.43,7),shadowMat);jaw.position.set(0,-.31,-.01);jaw.rotation.x=Math.PI;headPivot.add(jaw);
  // Tapered, trailing shroud instead of legs.
  const shroud=new THREE.Mesh(new THREE.ConeGeometry(.52,1.35,9,3),shadowMat);shroud.position.y=.48;shroud.rotation.x=Math.PI;group.add(shroud);
  const tendrils=[];
  for(let i=0;i<5;i++){
    const curve=new THREE.CatmullRomCurve3([
      new THREE.Vector3((i-2)*.12,.95,.02),
      new THREE.Vector3((i-2)*.24,.48,-.02),
      new THREE.Vector3((i-2)*.38,.05-Math.random()*.2,.1)
    ]);
    const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,12,.045,5,false),edgeGlow);
    group.add(mesh);tendrils.push(mesh);
  }
  const arms=[];
  for(const side of [-1,1]){
    const pivot=new THREE.Group();pivot.position.set(side*.43,2.0,0);group.add(pivot);
    const upper=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.68,5,8),shadowMat);upper.position.set(side*.08,-.4,0);upper.rotation.z=side*-.2;pivot.add(upper);
    const fore=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.55,5,8),shadowMat);fore.position.set(side*.16,-.94,-.035);fore.rotation.z=side*-.3;pivot.add(fore);
    const claw=new THREE.Mesh(new THREE.ConeGeometry(.095,.38,7),shadowMat);claw.position.set(side*.2,-1.34,-.04);claw.rotation.z=Math.PI;pivot.add(claw);
    const shoulder=new THREE.Mesh(new THREE.SphereGeometry(.19,10,8),shadowMat);shoulder.position.set(0,-.04,0);pivot.add(shoulder);arms.push(pivot);
  }
  const eyeLights=[];
  for(const side of [-1,1]){
    const eye=new THREE.Group();
    const vertical=new THREE.Mesh(new THREE.ConeGeometry(.07,.42,4),new THREE.MeshBasicMaterial({color:0xf5e8ff}));
    const horizontal=new THREE.Mesh(new THREE.ConeGeometry(.05,.29,4),new THREE.MeshBasicMaterial({color:0xb84cff}));
    horizontal.rotation.z=Math.PI/2;eye.add(vertical,horizontal);
    eye.position.set(side*.125,.035,-.265);eye.rotation.z=side*-.12;headPivot.add(eye);
    const light=new THREE.PointLight(0xa52aff,2.4,4);light.position.copy(eye.position);headPivot.add(light);eyeLights.push(light);
  }
  const aura=new THREE.Mesh(new THREE.SphereGeometry(.82,14,12),new THREE.MeshBasicMaterial({color:0x7c20b5,transparent:true,opacity:.07,side:THREE.BackSide}));
  aura.position.y=1.45;group.add(aura);
  const wisps=[];
  for(let i=0;i<7;i++){
    const w=new THREE.Mesh(new THREE.SphereGeometry(.09+Math.random()*.13,7,6),new THREE.MeshBasicMaterial({color:0x9c36d6,transparent:true,opacity:.22}));
    group.add(w);wisps.push(w);
  }
  group.position.set(x,0,z);scene.add(group);
  const enemy={group,hp:100,speed:1.18+Math.random()*.24,attack:1.2+Math.random(),phase:Math.random()*6,dead:false,state:'stalk',windup:0,lunge:0,torso,rib,headPivot,arms,eyeLights,wisps,shroud,aura};
  enemies.push(enemy);return enemy;
}
function spawnPickup(type,x,z){
  const group=new THREE.Group();
  const palette={ammo:0x9f62ff,health:0x55e6a5,fire:0xe2a4ff,damage:0xff6bd6};
  const color=palette[type]||0x9f62ff;
  const core=new THREE.Mesh(new THREE.OctahedronGeometry(.28,1),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.5,metalness:.45,roughness:.22}));
  group.add(core);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.42,.035,8,24),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));
  ring.rotation.x=Math.PI/2;group.add(ring);
  const halo=new THREE.PointLight(color,2.2,5);halo.position.y=.25;group.add(halo);
  group.position.set(x,.72,z);scene.add(group);
  pickups.push({type,group,core,ring,phase:Math.random()*Math.PI*2,life:42});
}
function dropPickup(x,z,guaranteed=false){
  if(!guaranteed&&Math.random()>.24)return;
  const roll=Math.random();
  let type;
  if(guaranteed){type=roll<.48?'ammo':roll<.72?'health':roll<.86?'fire':'damage';}
  else type=roll<.43?'ammo':roll<.68?'health':roll<.84?'fire':'damage';
  const a=Math.random()*Math.PI*2,r=.8+Math.random()*1.1;
  spawnPickup(type,x+Math.cos(a)*r,z+Math.sin(a)*r);
}
function collectPickup(pickup){
  const type=pickup.type;
  if(type==='ammo'){
    const gained=Math.min(45,180-reserve);reserve+=gained;
    if(gained<=0){showMessage('AMMO STOCK FULL');return false;}
    showMessage(`AMMO CACHE // +${gained}`);
  }else if(type==='health'){
    const gained=Math.min(35,MAX_HEALTH-health);health+=gained;
    if(gained<=0){showMessage('HEALTH ALREADY FULL');return false;}
    showMessage(`VOID MEND // +${gained} HEALTH`);
  }else if(type==='fire'){
    fireBoostTimer=15;currentFireInterval=BASE_FIRE_INTERVAL*.62;
    showMessage('RAPID VOID // 15 SECONDS');
  }else if(type==='damage'){
    damageBoostTimer=15;showMessage('VOID OVERCHARGE // 15 SECONDS');
  }
  tone(type==='health'?620:440,.22,'sine',.12,260);
  updateHud();scene.remove(pickup.group);return true;
}

function spawnWave(){
  const count=Math.min(3+wave*2,20);
  for(let i=0;i<count;i++){
    const a=Math.random()*Math.PI*2,r=23+Math.random()*7;
    makeEnemy(Math.cos(a)*r,Math.sin(a)*r);
  }
  showMessage(`WAVE ${wave} // THEY FOUND YOU`);
  $('wave').textContent=wave;
}
function showMessage(text){
  $('message').textContent=text;$('message').style.opacity=1;messageTimer=2;
}
function updateHud(){
  $('health').textContent=Math.max(0,Math.ceil(health));
  $('healthbar').style.width=Math.max(0,health)+'%';
  $('ammo').textContent=ammo;$('reserve').textContent=reserve;
  if(boostHud)boostHud.textContent=[fireBoostTimer>0?`FIRE RATE ${fireBoostTimer.toFixed(1)}s`:'',damageBoostTimer>0?`VOID DAMAGE ${damageBoostTimer.toFixed(1)}s`:'' ].filter(Boolean).join('  //  ');
}
function damagePlayer(amount){
  sfx('hurt');health-=amount;$('hurt-flash').style.opacity=.8;setTimeout(()=>$('hurt-flash').style.opacity=0,110);
  updateHud();if(health<=0)endGame();
}
function endGame(){
  gameOver=true;controls.unlock();$('hud').classList.add('hidden');
  $('final-wave').textContent=wave;$('gameover-screen').classList.remove('hidden');
}
function reload(){
  if(reloadTimer>0||ammo===MAG_SIZE||reserve<=0||!started||paused||gameOver)return;
  isFiring=false;
  reloadTimer=RELOAD_DURATION;reloadAnim=RELOAD_DURATION;sfx('reload');showMessage('RELOADING');
}
function shoot(){
  if(!controls.isLocked||shootCooldown>0||reloadTimer>0||gameOver)return;
  if(ammo<=0){isFiring=false;showMessage('EMPTY // PRESS R');return;}
  if(!audioCtx)initAudio();
  sfx('shot');
  ammo--;shootCooldown=currentFireInterval;updateHud();
  muzzleFlash.visible=true;muzzleCore.visible=true;muzzle.intensity=8;weapon.position.z=-.68;
  setTimeout(()=>{muzzleFlash.visible=false;muzzleCore.visible=false;muzzle.intensity=0;},65);
  raycaster.setFromCamera(new THREE.Vector2(0,0),camera);
  const targets=[];
  for(const e of enemies)if(!e.dead)e.group.traverse(o=>{if(o.isMesh)targets.push(o);});
  const hits=raycaster.intersectObjects(targets,false);
  // Brief violet energy tracer from the barrel to the aim point (or into the Void).
  const muzzleWorld=new THREE.Vector3();weapon.localToWorld(muzzleWorld.set(0,.02,-.91));
  const aimEnd=hits.length?hits[0].point.clone():camera.position.clone().add(raycaster.ray.direction.clone().multiplyScalar(28));
  const boltVector=aimEnd.clone().sub(muzzleWorld);
  const boltLength=boltVector.length();
  if(boltLength>.05){
    const bolt=new THREE.Mesh(
      new THREE.CylinderGeometry(.026,.018,boltLength,8,1,true),
      new THREE.MeshBasicMaterial({color:0xd9a0ff,transparent:true,opacity:.98,blending:THREE.AdditiveBlending,depthWrite:false})
    );
    bolt.position.copy(muzzleWorld).add(aimEnd).multiplyScalar(.5);
    bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),boltVector.normalize());
    scene.add(bolt);effects.push({obj:bolt,life:.12,fade:true});
  }
  if(hits.length){
    const obj=hits[0].object;
    const enemy=enemies.find(e=>{let node=obj;while(node&&node!==e.group){if(node===e.group)return true;node=node.parent;}return node===e.group;});
    if(enemy){
      let isHeadshot=false;
      let node=obj;
      while(node&&node!==enemy.group){if(node===enemy.headPivot){isHeadshot=true;break;}node=node.parent;}
      const baseDamage=isHeadshot?70:30;
      const damage=Math.round(baseDamage*(damageBoostTimer>0?1.6:1));
      enemy.hp-=damage;sfx('hit');enemy.group.scale.multiplyScalar(isHeadshot?.975:.99);
      $('hitmarker').style.opacity=1;crosshair.style.transform='translate(-50%,-50%) scale(1.22)';setTimeout(()=>{$('hitmarker').style.opacity=0;crosshair.style.transform='translate(-50%,-50%) scale(1)';},100);
      if(isHeadshot)showMessage('HEADSHOT // VOID IMPACT');
      if(enemy.hp<=0){
        enemy.dead=true;score+=100;sfx('banish');showMessage(`VOID ENTITY BANISHED // ${score} PTS`);
        dropPickup(enemy.group.position.x,enemy.group.position.z);
        const center=enemy.group.position.clone();center.y+=1.3;
        for(let i=0;i<24;i++){
          const mote=new THREE.Mesh(new THREE.SphereGeometry(.045+Math.random()*.06,6,6),new THREE.MeshBasicMaterial({color:0xb85aff,transparent:true,opacity:.95}));
          mote.position.copy(center);scene.add(mote);
          const vel=new THREE.Vector3(Math.random()-.5,Math.random()*.9,Math.random()-.5).normalize().multiplyScalar(2+Math.random()*3);
          effects.push({obj:mote,life:.45+Math.random()*.4,velocity:vel,fade:true});
        }
        scene.remove(enemy.group);
      }
    }
  }
  // A small violet impact pulse at the aim point.
  const flash=new THREE.PointLight(0xb55aff,2,4);flash.position.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(5));scene.add(flash);
  effects.push({obj:flash,life:.12});
}
function restart(){
  for(const e of enemies)scene.remove(e.group);enemies.length=0;
  for(const item of pickups)scene.remove(item.group);pickups.length=0;
  health=MAX_HEALTH;ammo=MAG_SIZE;reserve=120;fireBoostTimer=0;damageBoostTimer=0;currentFireInterval=BASE_FIRE_INTERVAL;wave=1;score=0;spawnTimer=0;gameOver=false;paused=false;
  camera.position.set(0,1.7,8);camera.rotation.set(0,0,0);
  $('gameover-screen').classList.add('hidden');$('pause-screen').classList.add('hidden');$('hud').classList.remove('hidden');
  updateHud();spawnWave();controls.lock();
}
$('start-button').addEventListener('click',()=>{initAudio();if(audioCtx&&audioCtx.state==='suspended')audioCtx.resume();started=true;$('start-screen').classList.add('hidden');$('hud').classList.remove('hidden');spawnWave();controls.lock();});
$('resume-button').addEventListener('click',()=>controls.lock());
$('restart-button').addEventListener('click',restart);
$('again-button').addEventListener('click',restart);
document.addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(e.code==='KeyR')reload();
  if(e.code==='Escape'&&started&&!gameOver&&controls.isLocked){controls.unlock();}
});
document.addEventListener('keyup',e=>keys[e.code]=false);
document.addEventListener('mousedown',e=>{if(e.button===0&&controls.isLocked){isFiring=true;shoot();}});
document.addEventListener('mouseup',e=>{if(e.button===0)isFiring=false;});
window.addEventListener('blur',()=>{isFiring=false;});
controls.addEventListener('lock',()=>{paused=false;$('pause-screen').classList.add('hidden');crosshair.style.display='block';boostHud.style.display='block';});
controls.addEventListener('unlock',()=>{
  isFiring=false;crosshair.style.display='none';boostHud.style.display='none';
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
  if(fireBoostTimer>0||damageBoostTimer>0||boostHud.textContent)updateHud();
  if(isFiring&&shootCooldown<=0&&reloadTimer<=0)shoot();
  if(reloadTimer>0){reloadTimer-=dt;if(reloadTimer<=0){reloadTimer=0;const n=Math.min(MAG_SIZE-ammo,reserve);ammo+=n;reserve-=n;updateHud();showMessage('LOADED');}}
  reloadAnim=Math.max(0,reloadAnim-dt);
  const reloadPhase=1-reloadAnim/RELOAD_DURATION;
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
  const speed=(keys.ShiftLeft||keys.ShiftRight)?5.8:3.8; // More deliberate movement; sprint remains useful.
  direction.set(0,0,0);
  if(keys.KeyW)direction.z-=1;if(keys.KeyS)direction.z+=1;if(keys.KeyA)direction.x-=1;if(keys.KeyD)direction.x+=1;
  direction.normalize();
  const forward=new THREE.Vector3();camera.getWorldDirection(forward);forward.y=0;forward.normalize();
  const right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize();
  velocity.x=0;velocity.z=0;
  velocity.addScaledVector(forward,-direction.z*speed*dt*9);
  velocity.addScaledVector(right,direction.x*speed*dt*9);
  controls.getObject().position.add(velocity);
  const p=controls.getObject().position;
  // Floating supply drops bob in place and are collected by walking close to them.
  for(let i=pickups.length-1;i>=0;i--){
    const item=pickups[i];item.life-=dt;
    item.group.position.y=.72+Math.sin(clock.elapsedTime*2.2+item.phase)*.12;
    item.group.rotation.y+=dt*.9;item.ring.rotation.z+=dt*.7;
    const pd=Math.hypot(p.x-item.group.position.x,p.z-item.group.position.z);
    if(pd<1.65){
      if(collectPickup(item))pickups.splice(i,1);
    }else if(item.life<=0){scene.remove(item.group);pickups.splice(i,1);}
  }
  // Clamp to arena and keep the player outside pillars.
  const dist=Math.hypot(p.x,p.z);
  if(dist>arenaRadius-2){p.x*= (arenaRadius-2)/dist;p.z*=(arenaRadius-2)/dist;}
  for(const o of obstacles){const dx=p.x-o.x,dz=p.z-o.z,d=Math.max(.001,Math.hypot(dx,dz)),minDist=Math.max(1.8,o.r||1.8);if(d<minDist){p.x=o.x+dx/d*minDist;p.z=o.z+dz/d*minDist;}}
  // Wraith AI: stalk at range, visibly telegraph, lunge, then recover.
  for(const e of enemies){
    if(e.dead)continue;
    const g=e.group,dx=p.x-g.position.x,dz=p.z-g.position.z,d=Math.max(.001,Math.hypot(dx,dz)),t=clock.elapsedTime+e.phase;
    const nx=dx/d,nz=dz/d;
    if(e.state==='stalk'){
      if(d>2.35){g.position.x+=nx*e.speed*dt;g.position.z+=nz*e.speed*dt;}
      e.attack-=dt;
      if(d<8&&e.attack<=0){e.state='windup';e.windup=.72;e.attack=2.5+Math.random()*1.0;sfx('enemy');}
    } else if(e.state==='windup'){
      e.windup-=dt;
      g.position.x-=nx*.12*dt;g.position.z-=nz*.12*dt;
      if(e.windup<=0){e.state='lunge';e.lunge=.28;}
    } else if(e.state==='lunge'){
      const step=Math.min(dt,e.lunge);
      g.position.x+=nx*7.8*step;g.position.z+=nz*7.8*step;e.lunge-=dt;
      if(d<2.65){damagePlayer(13);e.state='recover';e.attack=1.15;}
      else if(e.lunge<=0){e.state='recover';e.attack=.8;}
    } else if(e.state==='recover'){
      e.attack-=dt;if(e.attack<=0)e.state='stalk';
    }
    g.lookAt(p.x,1.35,p.z);
    g.position.y=Math.sin(t*2.2)*.15;
    e.torso.rotation.z=Math.sin(t*1.5)*.045+(e.state==='windup'?.12:0);
    e.rib.scale.y=.72+Math.sin(t*2.1)*.045;
    e.headPivot.rotation.x=Math.sin(t*1.15)*.1+(e.state==='windup'?-.24:0);
    e.headPivot.rotation.z=Math.sin(t*.8)*.07;
    const lungePose=e.state==='lunge'?.55:(e.state==='windup'?.28:0);
    e.arms[0].rotation.z=THREE.MathUtils.lerp(e.arms[0].rotation.z,.15+Math.sin(t*2.3)*.13+lungePose,dt*7);
    e.arms[1].rotation.z=THREE.MathUtils.lerp(e.arms[1].rotation.z,-.15-Math.sin(t*2.3)*.13-lungePose,dt*7);
    e.eyeLights.forEach((light,i)=>light.intensity=(e.state==='windup'?4.5:2.2)+Math.sin(t*4+i)*.6);
    e.wisps.forEach((w,i)=>{w.position.set(Math.sin(t*1.4+i*1.7)*(.38+i*.035),.45+i*.25+Math.sin(t*2+i)*.12,Math.cos(t*1.3+i)*.3);});
    e.shroud.rotation.z=Math.sin(t*1.6)*.08;
    e.aura.material.opacity=.055+Math.sin(t*2.4)*.018;
    e.aura.scale.setScalar(1+Math.sin(t*1.8)*.035);
  }
  if(enemies.length&&enemies.every(e=>e.dead)){
    enemies.length=0;
    const supplyAngle=Math.random()*Math.PI*2;
    spawnPickup('ammo',Math.cos(supplyAngle)*8,Math.sin(supplyAngle)*8);
    spawnPickup(Math.random()<.55?'health':(Math.random()<.5?'fire':'damage'),Math.cos(supplyAngle+Math.PI)*8,Math.sin(supplyAngle+Math.PI)*8);
    showMessage('WAVE CLEARED // SUPPLIES DETECTED');
    wave++;spawnTimer=2.8;
  }
  if(spawnTimer>0){spawnTimer-=dt;if(spawnTimer<=0)spawnWave();}
  // The Void breathes gently: rift light and drifting motes pulse without flashing.
  riftGlow.intensity=34+Math.sin(clock.elapsedTime*1.15)*5;
  purpleLight.intensity=95+Math.sin(clock.elapsedTime*.62)*8;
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
  camera.position.y=1.7+(moving?Math.sin(clock.elapsedTime*12)*.025:0);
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