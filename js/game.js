import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

const $ = (id) => document.getElementById(id);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07030d);
scene.fog = new THREE.FogExp2(0x10071c, 0.035);

const camera = new THREE.PerspectiveCamera(76, innerWidth / innerHeight, 0.1, 180);
camera.position.set(0, 1.7, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
$('game').prepend(renderer.domElement);

const controls = new PointerLockControls(camera, renderer.domElement);
const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const keys = {};
let started = false, paused = false, gameOver = false;
let health = 100, ammo = 12, reserve = 60, wave = 1, score = 0;
let shootCooldown = 0, reloadTimer = 0, spawnTimer = 0, messageTimer = 0;
const enemies = [], effects = [], obstacles = [];
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
const arenaRadius = 34;

scene.add(new THREE.HemisphereLight(0x9c70c7, 0x100714, 1.15));
const ambient = new THREE.AmbientLight(0x5b2c82, 0.32); scene.add(ambient);
const moon = new THREE.DirectionalLight(0xc9a5ff, 1.4);
moon.position.set(-12, 24, 8); moon.castShadow = true; moon.shadow.mapSize.set(1024,1024); scene.add(moon);
const purpleLight = new THREE.PointLight(0x8c22ff, 95, 48); purpleLight.position.set(0,8,0); scene.add(purpleLight);
const sideLight1 = new THREE.PointLight(0x4e0a9a, 65, 28); sideLight1.position.set(-20,4,-15); scene.add(sideLight1);
const sideLight2 = new THREE.PointLight(0x7c1bcb, 65, 28); sideLight2.position.set(20,4,15); scene.add(sideLight2);

// THE VOID: fractured obsidian floor, ritual rings and floating monoliths.
const floor = new THREE.Mesh(new THREE.CircleGeometry(39, 128), new THREE.MeshStandardMaterial({color:0x090611, roughness:.82, metalness:.38, emissive:0x090311}));
floor.rotation.x = -Math.PI/2; floor.receiveShadow = true; scene.add(floor);
const outerRim = new THREE.Mesh(new THREE.TorusGeometry(35,.22,10,180), new THREE.MeshStandardMaterial({color:0x241033,metalness:.8,roughness:.3,emissive:0x260b40}));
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

// Tall, irregular obsidian monoliths around the playable perimeter.
const pillarMat = new THREE.MeshStandardMaterial({color:0x100b18,roughness:.48,metalness:.62,emissive:0x160922});
const edgeMat = new THREE.MeshBasicMaterial({color:0x8e39c9});
for(let i=0;i<18;i++){
  const a=i/18*Math.PI*2, r=27+Math.sin(i*4.2)*1.2;
  const h=6+Math.random()*7;
  const p=new THREE.Mesh(new THREE.CylinderGeometry(.45+Math.random()*.35,1.05, h,5,1),pillarMat);
  p.position.set(Math.cos(a)*r,h/2-.2,Math.sin(a)*r);
  p.rotation.z=(Math.random()-.5)*.12;p.rotation.x=(Math.random()-.5)*.12;
  p.castShadow=true;p.receiveShadow=true;scene.add(p);
  const seam=new THREE.Mesh(new THREE.BoxGeometry(.055,h*.78,.06),edgeMat);
  seam.position.set(.45,0,0);p.add(seam);
  obstacles.push({x:p.position.x,z:p.position.z,r:1.35});
}

// Floating broken arches in the distance frame the arena like a ruined cathedral in space.
for(let i=0;i<7;i++){
  const a=i/7*Math.PI*2;
  const arch=new THREE.Mesh(new THREE.TorusGeometry(3.1,.11,8,64),new THREE.MeshStandardMaterial({color:0x24112f,metalness:.75,roughness:.32,emissive:0x391052}));
  arch.position.set(Math.cos(a)*19,4.3+Math.sin(i*2)*.7,Math.sin(a)*19);
  arch.rotation.y=-a;arch.rotation.x=.18*Math.sin(i);scene.add(arch);
  const rune=new THREE.PointLight(0x922de0,5,9);rune.position.copy(arch.position);scene.add(rune);
}

// Floating dust / violet motes.
const moteCount=850, motePositions=new Float32Array(moteCount*3), moteSizes=new Float32Array(moteCount);
for(let i=0;i<moteCount;i++){motePositions[i*3]=(Math.random()-.5)*75;motePositions[i*3+1]=Math.random()*13;motePositions[i*3+2]=(Math.random()-.5)*75;moteSizes[i]=Math.random();}
const moteGeo=new THREE.BufferGeometry();moteGeo.setAttribute('position',new THREE.BufferAttribute(motePositions,3));
const moteMat=new THREE.PointsMaterial({color:0xc184ff,size:.09,transparent:true,opacity:.68,depthWrite:false,blending:THREE.AdditiveBlending});
const motes=new THREE.Points(moteGeo,moteMat);scene.add(motes);

// Weapon model attached to the camera.
const weapon = new THREE.Group(); camera.add(weapon); weapon.position.set(.34,-.29,-.58);
const gunMat=new THREE.MeshStandardMaterial({color:0x17121e,metalness:.8,roughness:.28});
const gunGlow=new THREE.MeshBasicMaterial({color:0xb65aff});
const body=new THREE.Mesh(new THREE.BoxGeometry(.19,.16,.58),gunMat);body.position.z=-.08;weapon.add(body);
const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,.42,12),gunMat);barrel.rotation.x=Math.PI/2;barrel.position.set(0,.025,-.49);weapon.add(barrel);
const grip=new THREE.Mesh(new THREE.BoxGeometry(.12,.25,.16),gunMat);grip.position.set(0,-.17,.06);grip.rotation.x=-.18;weapon.add(grip);
const rail=new THREE.Mesh(new THREE.BoxGeometry(.045,.025,.42),gunGlow);rail.position.set(0,.095,-.1);weapon.add(rail);
const muzzle=new THREE.PointLight(0xc36aff,0,5);muzzle.position.set(0,.02,-.72);weapon.add(muzzle);
const muzzleFlash=new THREE.Mesh(new THREE.SphereGeometry(.09,8,8),new THREE.MeshBasicMaterial({color:0xf1d6ff}));muzzleFlash.position.copy(muzzle.position);muzzleFlash.visible=false;weapon.add(muzzleFlash);
const coil=new THREE.Mesh(new THREE.TorusGeometry(.095,.018,6,24),new THREE.MeshBasicMaterial({color:0xd6a0ff}));
coil.position.set(0,.02,-.27);coil.rotation.x=Math.PI/2;weapon.add(coil);
let recoilKick=0;

// Lightweight glowing particle bursts for hits and banishments.
function spawnBurst(position, count=18, color=0xb45cff, size=.075, speed=3.2){
  const material=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.95});
  for(let i=0;i<count;i++){
    const particle=new THREE.Mesh(new THREE.SphereGeometry(size*(.45+Math.random()*.8),6,6),material);
    particle.position.copy(position);scene.add(particle);
    const v=new THREE.Vector3(Math.random()-.5,Math.random()-.1,Math.random()-.5).normalize().multiplyScalar(speed*(.35+Math.random()));
    effects.push({obj:particle,life:.45+Math.random()*.5,velocity:v,fade:true});
  }
}

function makeEnemy(x,z){
  const group=new THREE.Group();
  const shadowMat=new THREE.MeshStandardMaterial({color:0x050309,roughness:.92,metalness:.12,emissive:0x180624});
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.39,.95,5,10),shadowMat);
  torso.position.y=1.23;torso.scale.set(.82,1,.7);group.add(torso);
  const chest=new THREE.Mesh(new THREE.SphereGeometry(.43,12,10),shadowMat);
  chest.position.set(0,1.58,-.02);chest.scale.set(1.05,.75,.7);group.add(chest);
  const headPivot=new THREE.Group();headPivot.position.y=2.05;group.add(headPivot);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.34,16,12),shadowMat);
  head.position.y=.13;head.scale.set(.88,1.12,.82);headPivot.add(head);

  const arms=[];
  for(const side of [-1,1]){
    const pivot=new THREE.Group();pivot.position.set(side*.49,1.72,0);group.add(pivot);
    const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.82,4,8),shadowMat);
    arm.position.set(side*.05,-.48,0);arm.rotation.z=side*-.12;pivot.add(arm);
    const claw=new THREE.Mesh(new THREE.ConeGeometry(.13,.52,7),shadowMat);
    claw.position.set(side*.09,-1.04,-.02);claw.rotation.z=Math.PI;pivot.add(claw);
    const shoulder=new THREE.Mesh(new THREE.SphereGeometry(.23,10,8),shadowMat);
    shoulder.position.set(0,-.02,0);pivot.add(shoulder);arms.push(pivot);
  }

  // Four-point star eyes echo the Lil Dvrkness reference artwork.
  const eyeMat=new THREE.MeshBasicMaterial({color:0xf0d6ff});
  const eyeGlow=new THREE.MeshBasicMaterial({color:0xb64aff});
  const eyeLights=[];
  for(const side of [-1,1]){
    const eyeGroup=new THREE.Group();
    const vertical=new THREE.Mesh(new THREE.ConeGeometry(.085,.48,4),eyeMat);
    const horizontal=new THREE.Mesh(new THREE.ConeGeometry(.06,.34,4),eyeGlow);
    horizontal.rotation.z=Math.PI/2;eyeGroup.add(vertical,horizontal);
    eyeGroup.position.set(side*.135,.15,-.292);eyeGroup.rotation.z=side*-.13;headPivot.add(eyeGroup);
    const light=new THREE.PointLight(0x9d28ff,2.2,4);light.position.copy(eyeGroup.position);headPivot.add(light);eyeLights.push(light);
  }
  const aura=new THREE.Mesh(new THREE.SphereGeometry(.78,14,12),new THREE.MeshBasicMaterial({color:0x7620a9,transparent:true,opacity:.095,side:THREE.BackSide}));
  aura.position.y=1.3;group.add(aura);

  const wisps=[];
  for(let i=0;i<5;i++){
    const w=new THREE.Mesh(new THREE.SphereGeometry(.11+Math.random()*.09,7,6),new THREE.MeshBasicMaterial({color:0x922bd0,transparent:true,opacity:.2}));
    w.position.set((Math.random()-.5)*1.1,.45+Math.random()*1.6,(Math.random()-.5)*.7);
    group.add(w);wisps.push(w);
  }
  group.position.set(x,0,z);scene.add(group);
  const enemy={group,hp:4,speed:1.0+Math.random()*.28,attack:0,phase:Math.random()*6,dead:false,torso,chest,headPivot,arms,eyeLights,wisps};
  enemies.push(enemy);return enemy;
}
function spawnWave(){
  const count=Math.min(3+wave*2,20);
  for(let i=0;i<count;i++){
    const a=Math.random()*Math.PI*2,r=20+Math.random()*8;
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
}
function damagePlayer(amount){
  health-=amount;$('hurt-flash').style.opacity=.8;setTimeout(()=>$('hurt-flash').style.opacity=0,110);
  updateHud();if(health<=0)endGame();
}
function endGame(){
  gameOver=true;controls.unlock();$('hud').classList.add('hidden');
  $('final-wave').textContent=wave;$('gameover-screen').classList.remove('hidden');
}
function reload(){
  if(reloadTimer>0||ammo===12||reserve<=0||!started||paused||gameOver)return;
  reloadTimer=1.15;showMessage('RELOADING');
}
function banishEnemy(enemy){
  if(enemy.dead)return;
  enemy.dead=true;score+=100;
  const worldPos=enemy.group.position.clone();worldPos.y+=1.25;
  spawnBurst(worldPos,34,0xb45cff,.085,4.4);
  const core=new THREE.PointLight(0xc47aff,8,8);core.position.copy(worldPos);scene.add(core);
  effects.push({obj:core,life:.32});
  showMessage(`VOID ENTITY BANISHED // ${score} PTS`);
  scene.remove(enemy.group);
}
function shoot(){
  if(!controls.isLocked||shootCooldown>0||reloadTimer>0||gameOver)return;
  if(ammo<=0){showMessage('EMPTY // PRESS R');return;}
  ammo--;shootCooldown=.22;updateHud();
  muzzleFlash.visible=true;muzzle.intensity=10;recoilKick=.12;
  spawnBurst(camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(1.1)).add(new THREE.Vector3(0,-.18,0)),7,0xd9b0ff,.035,1.6);
  setTimeout(()=>{muzzleFlash.visible=false;muzzle.intensity=0;},70);
  raycaster.setFromCamera(new THREE.Vector2(0,0),camera);
  const targets=[];
  for(const e of enemies)if(!e.dead)e.group.traverse(o=>{if(o.isMesh)targets.push(o);});
  const hits=raycaster.intersectObjects(targets,false);
  if(hits.length){
    const obj=hits[0].object;
    const enemy=enemies.find(e=>{let found=false;e.group.traverse(o=>{if(o===obj)found=true;});return found;});
    if(enemy){enemy.hp--;spawnBurst(hits[0].point,10,0xa94cff,.045,2.4);$('hitmarker').style.opacity=1;setTimeout(()=>$('hitmarker').style.opacity=0,100);
      if(enemy.hp<=0)banishEnemy(enemy);
    }
  }
  // A small violet impact pulse at the aim point.
  const flash=new THREE.PointLight(0xb55aff,2,4);flash.position.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(5));scene.add(flash);
  effects.push({obj:flash,life:.12});
}
function restart(){
  for(const e of enemies)scene.remove(e.group);enemies.length=0;
  health=100;ammo=12;reserve=60;wave=1;score=0;spawnTimer=0;gameOver=false;paused=false;
  camera.position.set(0,1.7,8);camera.rotation.set(0,0,0);
  $('gameover-screen').classList.add('hidden');$('pause-screen').classList.add('hidden');$('hud').classList.remove('hidden');
  updateHud();spawnWave();controls.lock();
}
$('start-button').addEventListener('click',()=>{started=true;$('start-screen').classList.add('hidden');$('hud').classList.remove('hidden');spawnWave();controls.lock();});
$('resume-button').addEventListener('click',()=>controls.lock());
$('restart-button').addEventListener('click',restart);
$('again-button').addEventListener('click',restart);
document.addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(e.code==='KeyR')reload();
  if(e.code==='Escape'&&started&&!gameOver&&controls.isLocked){controls.unlock();}
});
document.addEventListener('keyup',e=>keys[e.code]=false);
document.addEventListener('mousedown',e=>{if(e.button===0)shoot();});
controls.addEventListener('lock',()=>{paused=false;$('pause-screen').classList.add('hidden');});
controls.addEventListener('unlock',()=>{
  if(started&&!gameOver){paused=true;$('pause-screen').classList.remove('hidden');}
});
window.addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
});

function update(dt){
  if(!controls.isLocked||gameOver)return;
  shootCooldown=Math.max(0,shootCooldown-dt);
  if(reloadTimer>0){reloadTimer-=dt;if(reloadTimer<=0){const n=Math.min(12-ammo,reserve);ammo+=n;reserve-=n;updateHud();showMessage('LOADED');}}
  if(messageTimer>0){messageTimer-=dt;if(messageTimer<=0)$('message').style.opacity=0;}
  recoilKick=Math.max(0,recoilKick-dt*.75);
  const reloadActive=reloadTimer>0;
  const reloadPhase=reloadActive?1-reloadTimer/1.15:0;
  const reloadDip=reloadActive?Math.sin(reloadPhase*Math.PI)*.22:0;
  weapon.position.x=THREE.MathUtils.lerp(weapon.position.x,.34,Math.min(1,dt*10));
  weapon.position.y=THREE.MathUtils.lerp(weapon.position.y,-.29-reloadDip,Math.min(1,dt*12));
  weapon.position.z=THREE.MathUtils.lerp(weapon.position.z,-.58-recoilKick,Math.min(1,dt*18));
  weapon.rotation.x=THREE.MathUtils.lerp(weapon.rotation.x,reloadActive?-.48:0,Math.min(1,dt*10));
  weapon.rotation.z=THREE.MathUtils.lerp(weapon.rotation.z,reloadActive?.16:0,Math.min(1,dt*10));
  coil.rotation.z+=dt*2.8;
  // First-person movement with gentle acceleration and gravity.
  const speed=(keys.ShiftLeft||keys.ShiftRight)?10:6.5; // Movement tuning intentionally unchanged for this visual pass.
  direction.set(0,0,0);
  if(keys.KeyW)direction.z-=1;if(keys.KeyS)direction.z+=1;if(keys.KeyA)direction.x-=1;if(keys.KeyD)direction.x+=1;
  direction.normalize();
  const forward=new THREE.Vector3();camera.getWorldDirection(forward);forward.y=0;forward.normalize();
  const right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize();
  velocity.x=0;velocity.z=0;
  velocity.addScaledVector(forward,-direction.z*speed*dt*9);
  velocity.addScaledVector(right,direction.x*speed*dt*9);
  controls.getObject().position.add(velocity);
  // Clamp to arena and keep the player outside pillars.
  const p=controls.getObject().position;const dist=Math.hypot(p.x,p.z);
  if(dist>arenaRadius-2){p.x*= (arenaRadius-2)/dist;p.z*=(arenaRadius-2)/dist;}
  for(const o of obstacles){const dx=p.x-o.x,dz=p.z-o.z,d=Math.hypot(dx,dz);if(d<1.8){p.x=o.x+dx/d*1.8;p.z=o.z+dz/d*1.8;}}
  // Enemy pursuit and contact damage.
  for(const e of enemies){
    if(e.dead)continue;
    const g=e.group;const dx=p.x-g.position.x,dz=p.z-g.position.z,d=Math.max(.001,Math.hypot(dx,dz));
    const t=clock.elapsedTime+e.phase;
    if(d>1.55){g.position.x+=dx/d*e.speed*dt;g.position.z+=dz/d*e.speed*dt;}
    else {e.attack-=dt;if(e.attack<=0){damagePlayer(8);e.attack=.85;}}
    g.lookAt(p.x,1.2,p.z);g.position.y=Math.sin(t*2.1)*.16;
    e.torso.rotation.z=Math.sin(t*1.7)*.055;
    e.chest.scale.y=.75+Math.sin(t*2.4)*.035;
    e.headPivot.rotation.x=Math.sin(t*1.25)*.09;
    e.headPivot.rotation.z=Math.sin(t*.9)*.07;
    const attackLean=d<3.2?-.16:0;
    e.arms[0].rotation.z=THREE.MathUtils.lerp(e.arms[0].rotation.z,.18+Math.sin(t*2.6)*.14+attackLean,dt*4);
    e.arms[1].rotation.z=THREE.MathUtils.lerp(e.arms[1].rotation.z,-.18-Math.sin(t*2.6)*.14-attackLean,dt*4);
    e.eyeLights.forEach((light,i)=>light.intensity=2.0+Math.sin(t*4+i)*.65);
    e.wisps.forEach((w,i)=>{w.position.x=Math.sin(t*1.6+i*1.7)*(.42+i*.035);w.position.y=.55+i*.27+Math.sin(t*2+i)*.12;w.position.z=Math.cos(t*1.4+i)*.28;});
  }
  if(enemies.length&&enemies.every(e=>e.dead)){
    enemies.length=0;wave++;spawnTimer=1.8;
  }
  if(spawnTimer>0){spawnTimer-=dt;if(spawnTimer<=0)spawnWave();}
  // Ambient motes drift slowly.
  const pos=motes.geometry.attributes.position;
  for(let i=0;i<moteCount;i++){let y=pos.getY(i)+dt*(.08+moteSizes[i]*.12);if(y>14)y=-1;pos.setY(i,y);}
  pos.needsUpdate=true;
  for(let i=effects.length-1;i>=0;i--){
    const fx=effects[i];fx.life-=dt;
    if(fx.velocity){fx.obj.position.addScaledVector(fx.velocity,dt);fx.velocity.y-=2.2*dt;}
    if(fx.obj.isLight)fx.obj.intensity=Math.max(0,fx.life*18);
    if(fx.fade&&fx.obj.material){fx.obj.material.opacity=Math.max(0,fx.life);fx.obj.scale.multiplyScalar(1+dt*1.4);}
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
$('loading').classList.add('hidden');
