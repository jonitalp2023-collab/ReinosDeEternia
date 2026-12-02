import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const home = document.querySelector('#home-screen');
const gameScreen = document.querySelector('#game-screen');
const wrap = document.querySelector('#game-canvas-wrap');
const toast = document.querySelector('#toast');
let renderer, scene, camera, hero, clock, animationId, started = false;
let moveX = 0, moveZ = 0, attackPulse = 0, shieldUntil = 0, dashUntil = 0;
const keys = new Set();
const obstacles = [];
const enemies = [];
let heroHealth = 100, lastDamageToast = 0;
const mats = {
  grass: new THREE.MeshStandardMaterial({color:0x344e3b,roughness:1}),
  grass2: new THREE.MeshStandardMaterial({color:0x526348,roughness:1}),
  path: new THREE.MeshStandardMaterial({color:0x9a8968,roughness:1}),
  stone: new THREE.MeshStandardMaterial({color:0x596777,roughness:.88}),
  gold: new THREE.MeshStandardMaterial({color:0xd6b56d,metalness:.55,roughness:.35}),
  blue: new THREE.MeshStandardMaterial({color:0x42b9f4,emissive:0x145b8a,emissiveIntensity:.7}),
  red: new THREE.MeshStandardMaterial({color:0xe36b55,emissive:0x7b241d,emissiveIntensity:.55}),
  dark: new THREE.MeshStandardMaterial({color:0x1b2933,roughness:.7}),
  leaf: new THREE.MeshStandardMaterial({color:0x244b3c,roughness:1}),
  crystal: new THREE.MeshStandardMaterial({color:0x69d9f3,emissive:0x1685b5,emissiveIntensity:1.2,metalness:.25,roughness:.2})
};
function box(parent,x,y,z,sx,sy,sz,mat,rx=0,ry=0,rz=0){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function cylinder(parent,x,y,z,rt,rb,h,mat,segments=8){const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,segments),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function sphere(parent,x,y,z,r,mat,segments=10){const m=new THREE.Mesh(new THREE.SphereGeometry(r,segments,segments),mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m}
function makeTree(x,z,scale=1){const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);cylinder(g,0,.65,0,.17,.23,1.3,mats.dark,7);for(let i=0;i<3;i++){const c=new THREE.Mesh(new THREE.ConeGeometry(.9-i*.15,1.5,7),i===1?mats.leaf:mats.grass);c.position.y=1.35+i*.52;c.castShadow=true;g.add(c)}scene.add(g);obstacles.push({x,z,r:.65*scale})}
function makeTower(x,z,team){const g=new THREE.Group();g.position.set(x,0,z);cylinder(g,0,.42,0,.68,.82,.84,mats.stone,8);cylinder(g,0,1.1,0,.48,.62,.55,mats.gold,8);cylinder(g,0,1.8,0,.32,.48,.9,mats.dark,8);const crystal=sphere(g,0,2.45,0,.35,team==='blue'?mats.blue:mats.red,8);scene.add(g);return g}
function makeBase(x,z,team){const g=new THREE.Group();g.position.set(x,0,z);cylinder(g,0,.22,0,2.8,3.3,.45,mats.stone,8);cylinder(g,0,.52,0,2.1,2.5,.35,mats.gold,8);cylinder(g,0,1.25,0,.72,1.05,1.25,mats.dark,8);const core=sphere(g,0,2.25,0,.65,team==='blue'?mats.blue:mats.red,12);scene.add(g);return g}
function makeEnemy(x,z){
 const g=new THREE.Group();
 const hide=new THREE.MeshStandardMaterial({color:0x633e48,metalness:.45,roughness:.48});
 const armor=new THREE.MeshStandardMaterial({color:0x9b514b,metalness:.62,roughness:.3});
 const eye=new THREE.MeshStandardMaterial({color:0xff8b68,emissive:0xb83220,emissiveIntensity:1.2});
 box(g,0,.92,0,.62,.78,.38,hide);
 box(g,0,.92,.22,.42,.5,.08,armor);
 sphere(g,0,1.55,0,.28,hide,8);
 box(g,0,1.55,.24,.3,.08,.045,eye);
 for(const s of [-1,1]){
   box(g,s*.42,1.18,0,.2,.58,.22,armor,0,0,s*.12);
   box(g,s*.18,.34,0,.22,.55,.25,hide);
 }
 const horn1=new THREE.Mesh(new THREE.ConeGeometry(.1,.36,5),armor);
 horn1.position.set(-.17,1.85,0);horn1.rotation.z=-.25;g.add(horn1);
 const horn2=horn1.clone();horn2.position.x=.17;horn2.rotation.z=.25;g.add(horn2);
 g.position.set(x,0,z);scene.add(g);
 const barBg=box(g,0,2.05,0,.9,.09,.07,mats.dark);
 const bar=box(g,0,2.06,.045,.86,.055,.025,mats.red);
 enemies.push({mesh:g,hp:65,maxHp:65,bar,barBg,cooldown:0,phase:Math.random()*6});
 return g;
}
function makeHero(){
 const g=new THREE.Group();
 const armor=new THREE.MeshStandardMaterial({color:0x9aafc1,metalness:.72,roughness:.28});
 const darkArmor=new THREE.MeshStandardMaterial({color:0x344b60,metalness:.62,roughness:.34});
 const trim=new THREE.MeshStandardMaterial({color:0xe3bd70,metalness:.78,roughness:.23});
 const capeMat=new THREE.MeshStandardMaterial({color:0x173b60,roughness:.82,side:THREE.DoubleSide});
 const glow=new THREE.MeshStandardMaterial({color:0x75dcff,emissive:0x1685b5,emissiveIntensity:1.35,metalness:.25,roughness:.2});
 // Capa y torso.
 const cape=new THREE.Mesh(new THREE.ConeGeometry(.72,1.9,5,1,true),capeMat);
 cape.position.set(0,.9,-.42);cape.rotation.x=-.12;g.add(cape);
 box(g,0,1.12,0,.72,.82,.42,armor);
 box(g,0,.73,.015,.62,.22,.46,darkArmor);
 box(g,0,1.2,.224,.16,.48,.035,trim);
 sphere(g,0,1.25,.255,.12,glow,8);
 // Hombreras.
 for(const s of [-1,1]){
   const shoulder=sphere(g,s*.48,1.48,0,.29,armor,8);shoulder.scale.set(1,.72,1);
   sphere(g,s*.48,1.48,.19,.12,trim,7);
 }
 // Piernas articuladas.
 const legs=[];
 for(const s of [-1,1]){
   const leg=new THREE.Group();leg.position.set(s*.2,.66,0);
   box(leg,0,-.22,0,.25,.52,.3,darkArmor);
   box(leg,0,-.46,.08,.31,.16,.43,armor);
   box(leg,0,-.49,.3,.29,.07,.08,trim);
   g.add(leg);legs.push(leg);
 }
 // Brazos y guanteletes.
 const arms=[];
 for(const s of [-1,1]){
   const arm=new THREE.Group();arm.position.set(s*.49,1.34,0);
   box(arm,0,-.22,0,.23,.48,.27,armor,0,0,s*.12);
   sphere(arm,0,-.48,.04,.16,darkArmor,8);
   g.add(arm);arms.push(arm);
 }
 // Cabeza, casco con visor y cresta.
 sphere(g,0,1.78,0,.29,armor,10);
 const helm=new THREE.Mesh(new THREE.ConeGeometry(.34,.48,6),trim);
 helm.position.set(0,2.02,0);g.add(helm);
 box(g,0,1.82,.265,.34,.09,.055,darkArmor);
 box(g,0,1.83,.3,.22,.035,.025,glow);
 const plume=new THREE.Mesh(new THREE.ConeGeometry(.12,.55,6),new THREE.MeshStandardMaterial({color:0x4ca9d8,emissive:0x145078,emissiveIntensity:.6}));
 plume.position.set(0,2.35,-.04);plume.rotation.x=-.2;g.add(plume);
 // Espada luminosa en la mano derecha.
 const sword=new THREE.Group();sword.position.set(.62,1.02,.04);sword.rotation.z=-.18;
 box(sword,0,.48,0,.11,.95,.075,glow);
 const blade=new THREE.Mesh(new THREE.ConeGeometry(.09,.28,4),glow);blade.position.y=1.08; sword.add(blade);
 box(sword,0,.02,0,.48,.09,.13,trim);
 box(sword,0,-.17,0,.13,.28,.13,darkArmor);
 arms[1].add(sword);
 // Escudo con emblema en el brazo izquierdo.
 const shield=new THREE.Group();shield.position.set(-.62,.94,.12);shield.rotation.z=.08;
 const plate=new THREE.Mesh(new THREE.CylinderGeometry(.34,.4,.13,6),darkArmor);plate.rotation.x=Math.PI/2;shield.add(plate);
 const rim=new THREE.Mesh(new THREE.CylinderGeometry(.38,.44,.08,6),trim);rim.rotation.x=Math.PI/2;rim.position.z=.075;shield.add(rim);
 box(shield,0,0,.13,.09,.48,.035,glow);
 arms[0].add(shield);
 g.position.set(-10,0,10);
 g.userData={speed:5.5,legs,arms,cape};
 scene.add(g);return g;
}
function buildWorld(){
 scene=new THREE.Scene();scene.background=new THREE.Color(0x9ab7bd);scene.fog=new THREE.Fog(0x9ab7bd,38,95);
 const hemi=new THREE.HemisphereLight(0xd9edff,0x354334,2.0);scene.add(hemi);
 const sun=new THREE.DirectionalLight(0xffe4b4,2.4);sun.position.set(-18,32,14);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-38;sun.shadow.camera.right=38;sun.shadow.camera.top=38;sun.shadow.camera.bottom=-38;scene.add(sun);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(76,76),mats.grass);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
 // Tres carriles de piedra y el río central.
 [-17,0,17].forEach((z)=>{box(scene,0,.025,z,65,.06,4.2,mats.path);for(let x=-29;x<30;x+=7)box(scene,x,.07,z,1.5,.035,3.7,mats.stone)});
 const river=new THREE.Mesh(new THREE.PlaneGeometry(76,5),new THREE.MeshStandardMaterial({color:0x347d91,transparent:true,opacity:.82,roughness:.22,metalness:.1}));river.rotation.x=-Math.PI/2;river.position.set(0,.04,0);scene.add(river);
 // Puentes que conectan los carriles.
 [-17,0,17].forEach(z=>{box(scene,0,.15,z,5,.22,5.2,mats.gold);box(scene,0,.28,z,4.4,.08,4.5,mats.path)});
 // Bordes rocosos, ruinas y bosques.
 for(let i=0;i<38;i++){const side=i%2?1:-1;const x=side*(20+Math.random()*14),z=-30+Math.random()*60;makeTree(x,z,.75+Math.random()*.55)}
 for(let i=0;i<18;i++){const x=-17+Math.random()*34,z=(Math.random()>.5?1:-1)*(7+Math.random()*5);const rock=box(scene,x,.45,z,.8+Math.random(),.9+Math.random(),.8+Math.random(),mats.stone,Math.random()*.3,Math.random()*2,Math.random()*.3);obstacles.push({x,z,r:.7})}
 // Torres y bases de ambos equipos.
 makeBase(-29,0,'blue');makeBase(29,0,'red');
 [-19,-7,7,19].forEach(x=>[-17,17].forEach(z=>makeTower(x,z,x<0?'blue':'red')));
 makeTower(-20,0,'blue');makeTower(20,0,'red');
 // Cristales mágicos en la jungla.
 for(let i=0;i<12;i++){const x=(Math.random()-.5)*38,z=(Math.random()-.5)*48;if(Math.abs(z)<5)continue;const c=new THREE.Mesh(new THREE.OctahedronGeometry(.55+Math.random()*.35),mats.crystal);c.position.set(x,.8,z);c.rotation.set(.2,Math.random()*3,.2);c.castShadow=true;scene.add(c)}
 // Vegetación baja, piedras y ruinas para dar profundidad al valle.
 const mossMat=new THREE.MeshStandardMaterial({color:0x6c7950,roughness:1});
 const rockMat=new THREE.MeshStandardMaterial({color:0x68716b,roughness:1});
 const ruinMat=new THREE.MeshStandardMaterial({color:0x8d8878,roughness:.95});
 const flowerMats=[0xe7d18b,0xb9d9e5,0xc98c83].map(color=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.08}));
 // Orillas naturales del río.
 [-1,1].forEach(side=>{
   const bank=new THREE.Mesh(new THREE.PlaneGeometry(76,1.15),mossMat);
   bank.rotation.x=-Math.PI/2;bank.position.set(0,.075,side*3.05);scene.add(bank);
   for(let i=0;i<18;i++){
     const x=-35+i*4+(Math.random()-.5)*1.2;
     const pebble=new THREE.Mesh(new THREE.DodecahedronGeometry(.22+Math.random()*.22,0),rockMat);
     pebble.position.set(x,.16,side*(2.75+Math.random()*.7));pebble.scale.y=.45;pebble.rotation.set(Math.random(),Math.random(),Math.random());pebble.castShadow=true;scene.add(pebble);
   }
 });
 // Manchas de hierba y flores en los espacios entre carriles.
 for(let i=0;i<85;i++){
   const x=(Math.random()-.5)*62,z=(Math.random()-.5)*58;
   if(Math.abs(z)<3.5||Math.abs(z-17)<2.5||Math.abs(z+17)<2.5)continue;
   const patch=new THREE.Mesh(new THREE.CircleGeometry(.35+Math.random()*.8,7),mossMat);
   patch.rotation.x=-Math.PI/2;patch.position.set(x,.045,z);patch.scale.set(1,.65,1);scene.add(patch);
   if(i%3===0){const bloom=sphere(scene,x,.16,z,.07,flowerMats[i%flowerMats.length],6);bloom.scale.y=1.5}
 }
 // Rocas grandes en los límites del escenario.
 for(let i=0;i<26;i++){
   const side=i%2?1:-1,x=side*(27+Math.random()*8),z=-31+Math.random()*62;
   const b=new THREE.Mesh(new THREE.DodecahedronGeometry(.8+Math.random()*1.3,1),rockMat);
   b.position.set(x,.45,z);b.scale.y=.65+Math.random()*.7;b.rotation.set(Math.random(),Math.random()*3,Math.random());b.castShadow=true;b.receiveShadow=true;scene.add(b);
 }
 // Ruinas antiguas: columnas partidas y arcos de piedra.
 function ruin(x,z,scale=1){
   const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);
   box(g,0,.16,0,3.1,.32,2.2,ruinMat);
   [-1,1].forEach(s=>{cylinder(g,s*1.05,1.15,0,.27,.34,2.0,ruinMat,7);cylinder(g,s*1.05,2.18,0,.42,.42,.22,mats.gold,7)});
   box(g,0,2.35,0,2.8,.32,.55,ruinMat,0,0,.05);
   scene.add(g);
 }
 ruin(-12,-9,.85);ruin(12,9,.85);ruin(-24,24,1.05);ruin(24,-24,1.05);
 // Faroles mágicos a los lados de los caminos.
 function lantern(x,z){
   const g=new THREE.Group();g.position.set(x,0,z);
   cylinder(g,0,.65,0,.13,.2,1.3,mats.dark,7);
   cylinder(g,0,1.34,0,.28,.22,.18,mats.gold,7);
   const light=sphere(g,0,1.68,0,.2,mats.crystal,8);
   const glow=new THREE.PointLight(0x6bdcff,1.1,5);glow.position.set(0,1.7,0);g.add(glow);
   scene.add(g);
 }
 [-17,0,17].forEach(z=>[-12,12].forEach(x=>lantern(x,z+(z===0?3:0))));
 // Pequeños puentes laterales de madera y piedra sobre los arroyos.
 [-17,17].forEach(z=>{
   [-1,1].forEach(side=>{
     const x=side*8;
     box(scene,x,.18,z,3.2,.18,1.3,mats.gold);
     for(let k=-1;k<=1;k++)box(scene,x+k*1.05,.31,z,.12,.18,1.45,mats.dark);
   });
 });
 // Monstruo jefe de la zona central.
 const boss=new THREE.Group();boss.position.set(0,0,10);sphere(boss,0,1.25,0,1.05,new THREE.MeshStandardMaterial({color:0x4c385f,metalness:.35,roughness:.6}),10);for(let s of [-1,1]){const horn=new THREE.Mesh(new THREE.ConeGeometry(.22,1,6),mats.gold);horn.position.set(s*.65,2.05,0);horn.rotation.z=s*-.45;boss.add(horn)}sphere(boss,0,1.5,.9,.13,mats.red,8);scene.add(boss);
 hero=makeHero();
 // Primera patrulla de sombras: enemigos que persiguen y atacan a Aldric.
 [[-2,5],[4,7],[8,1],[13,12]].forEach(([x,z])=>makeEnemy(x,z));
 // Marcas de inicio para ambos bandos.
 for(let i=0;i<5;i++){const marker=sphere(scene,-26+(i%3)*1.2,.13, -3+Math.floor(i/3)*5,.22,mats.blue,8);marker.scale.y=.3}
}
function init3D(){if(renderer)return;renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;wrap.appendChild(renderer.domElement);clock=new THREE.Clock();buildWorld();camera=new THREE.PerspectiveCamera(43,1,.1,150);resize();window.addEventListener('resize',resize);animate()}
function resize(){if(!renderer)return;const w=wrap.clientWidth,h=wrap.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
function animate(){animationId=requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);if(hero){let x=moveX+(keys.has('ArrowRight')||keys.has('d')?1:0)-(keys.has('ArrowLeft')||keys.has('a')?1:0);let z=moveZ+(keys.has('ArrowDown')||keys.has('s')?1:0)-(keys.has('ArrowUp')||keys.has('w')?1:0);const len=Math.hypot(x,z);if(len>1){x/=len;z/=len}const speed=hero.userData.speed*(performance.now()<dashUntil?2.3:1);hero.position.x+=x*speed*dt;hero.position.z+=z*speed*dt;hero.position.x=THREE.MathUtils.clamp(hero.position.x,-32,32);hero.position.z=THREE.MathUtils.clamp(hero.position.z,-31,31);if(len>.05)hero.rotation.y=Math.atan2(x,z);const walk= len>.05?Math.sin(clock.elapsedTime*10)*.48:0;hero.userData.legs.forEach((leg,i)=>leg.rotation.x=walk*(i===0?1:-1));hero.userData.arms.forEach((arm,i)=>arm.rotation.x=walk*(i===0?-0.45:0.45));hero.userData.cape.rotation.x=-.12+Math.sin(clock.elapsedTime*3)*.035+(len>.05?.08:0);if(performance.now()<shieldUntil){hero.traverse(o=>{if(o.material&&o.material.emissive)o.material.emissive.setHex(0x174f86)})}else{hero.traverse(o=>{if(o.material&&o.material.emissive)o.material.emissive.setHex(o.material===mats.crystal?0x1685b5:0x000000)})}const target=new THREE.Vector3(hero.position.x+8,22,hero.position.z+17);camera.position.lerp(target,.08);camera.lookAt(hero.position.x,0,hero.position.z);if(attackPulse>0){attackPulse-=dt;}
  // IA sencilla: las sombras persiguen a Aldric y atacan cuando están cerca.
  for(let i=enemies.length-1;i>=0;i--){
   const e=enemies[i],m=e.mesh,dx=hero.position.x-m.position.x,dz=hero.position.z-m.position.z,dist=Math.hypot(dx,dz);
   e.cooldown=Math.max(0,e.cooldown-dt);
   if(dist>1.65&&dist<22){m.position.x+=(dx/dist)*2.05*dt;m.position.z+=(dz/dist)*2.05*dt;m.rotation.y=Math.atan2(dx,dz);}
   m.position.y=Math.sin(clock.elapsedTime*3+e.phase)*.035;
   if(dist<=1.9&&e.cooldown===0&&performance.now()>shieldUntil){
    heroHealth=Math.max(0,heroHealth-7);e.cooldown=1.15;
    const healthBar=document.querySelector('.health-track i');if(healthBar)healthBar.style.width=heroHealth+'%';
    if(performance.now()-lastDamageToast>1800){showToast('¡Una Sombra te está atacando!');lastDamageToast=performance.now();}
    if(heroHealth<=0){hero.position.set(-10,0,10);heroHealth=100;if(healthBar)healthBar.style.width='100%';showToast('Aldric ha renacido en la base');}
   }
  }
 }
 renderer.render(scene,camera)}
function showToast(message){toast.textContent=message;toast.classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove('show'),2100)}
function enterGame(){home.classList.add('hidden');gameScreen.classList.remove('hidden');init3D();resize();showToast('Explorá el Valle de los Antiguos')}
function leaveGame(){gameScreen.classList.add('hidden');home.classList.remove('hidden')}
document.querySelector('#play-button').addEventListener('click',enterGame);
document.querySelector('#back-button').addEventListener('click',leaveGame);
document.querySelectorAll('[data-info]').forEach(b=>b.addEventListener('click',()=>{document.querySelector('#modal-title').textContent=b.dataset.info;document.querySelector('#modal-text').textContent='Esta sección está en desarrollo. Primero estamos construyendo el mapa y el combate 3D.';document.querySelector('#modal').classList.remove('hidden')}));
document.querySelector('#modal-close').addEventListener('click',()=>document.querySelector('#modal').classList.add('hidden'));
document.querySelector('#attack-button').addEventListener('click',()=>{
 attackPulse=.35;
 let target=null,best=3.8;
 enemies.forEach(e=>{const d=hero?hero.position.distanceTo(e.mesh.position):99;if(d<best){best=d;target=e}});
 if(target){
  target.hp=Math.max(0,target.hp-35);
  const ratio=target.hp/target.maxHp;target.bar.scale.x=Math.max(.01,.86*ratio);target.bar.position.x=-(.86*(1-ratio))/2;
  if(target.hp<=0){scene.remove(target.mesh);enemies.splice(enemies.indexOf(target),1);showToast('¡Sombra derrotada!');}
  else showToast('¡Golpe a la Sombra!');
 }else showToast('Acercate a un enemigo para atacar');
});
document.querySelectorAll('[data-skill]').forEach(b=>b.addEventListener('click',()=>{const s=b.dataset.skill;if(s==='1'){dashUntil=performance.now()+420;showToast('¡Embestida!')}if(s==='2'){shieldUntil=performance.now()+2200;showToast('Escudo mágico activado')}if(s==='3'){showToast('Juicio Celestial · habilidad en prototipo')}}));
window.addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault()});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
// Joystick táctil y ratón.
const area=document.querySelector('#joystick-area'),knob=document.querySelector('#joystick-knob');let joyId=null;
function joystick(e){const r=area.querySelector('.joystick-base').getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const max=34,d=Math.hypot(dx,dy);if(d>max){dx=dx/d*max;dy=dy/d*max}knob.style.transform=`translate(${dx}px,${dy}px)`;moveX=dx/max;moveZ=dy/max}
area.addEventListener('pointerdown',e=>{joyId=e.pointerId;area.setPointerCapture(joyId);joystick(e)});
area.addEventListener('pointermove',e=>{if(e.pointerId===joyId)joystick(e)});
function resetJoy(){joyId=null;moveX=0;moveZ=0;knob.style.transform='translate(0,0)'}
area.addEventListener('pointerup',resetJoy);area.addEventListener('pointercancel',resetJoy);
window.addEventListener('pagehide',()=>{if(animationId)cancelAnimationFrame(animationId)});