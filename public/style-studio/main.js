import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

// SNOW360 STYLE STUDIO | THE ORIGINAL ANIMATED GLB IS THE SOURCE OF TRUTH.
// There is exactly ONE character and one skeleton. Its vest mesh is toggled,
// rather than being positioned or animated independently of the character.
const $ = (s) => document.querySelector(s);
const canvas = $('#threeCanvas');
const viewer = $('.viewer');
const loadingPanel = $('#loadingPanel');
const loadBar = $('#loadingBar');
const loadText = $('#loadingText');
const loadError = $('#loadingError');
const modelStatus = $('#modelStatus');
const categoryButtons = [...document.querySelectorAll('[data-category]')];
const viewButtons = [...document.querySelectorAll('[data-angle]')];
const speedButtons = [...document.querySelectorAll('[data-speed]')];

const state = {
  category: 'body', equipped: false, modelReady: false, playing: true,
  mirrorEnabled: true, clipName: 'Idle_Breathe', playbackSpeed: 1,
  mirror: null, mirrorContainer: null, jacketObjects: [],
};

const renderer = new THREE.WebGLRenderer({
  canvas, antialias: true, alpha: true, powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xe9e8fa, 0.039);
const camera = new THREE.PerspectiveCamera(36, 1, 0.07, 80);
camera.position.set(1.45, 1.53, 4.65);
const target = new THREE.Vector3(0.0, 0.94, 0);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.enablePan = false;
controls.minDistance = 2.45;
controls.maxDistance = 8.5;
controls.minPolarAngle = Math.PI * 0.20;
controls.maxPolarAngle = Math.PI * 0.78;
controls.target.copy(target);
controls.update();

const ambient = new THREE.HemisphereLight(0xffffff, 0xd2b0e4, 2.3);
scene.add(ambient);
function addLight(x, y, z, color, intensity, size) {
  const l = new THREE.DirectionalLight(color, intensity);
  l.position.set(x, y, z);
  l.castShadow = false;
  scene.add(l);
  return l;
}
addLight(-3.3, 5.7, 4.5, 0xffffff, 2.6);
addLight(2.6, 4.2, -2.3, 0xffbbef, 1.5);
addLight(4.5, 1.6, 2.3, 0xb4d3ff, 0.6);

// A matte, pearl-colored stage helps the silhouette read clearly without
// changing the model's original skin or clothing materials.
const floor = new THREE.Mesh(new THREE.CircleGeometry(2.65, 88),
  new THREE.MeshStandardMaterial({color: 0xf7efff, roughness: 0.58, metalness: 0.04}));
floor.rotation.x = -Math.PI/2;
floor.position.y = -0.029;
floor.receiveShadow = true;
scene.add(floor);
const floorRingMat = new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.66, side: THREE.DoubleSide});
for (const radius of [1.37, 1.73, 2.05]) {
  const circle = new THREE.Mesh(new THREE.RingGeometry(radius, radius + 0.007, 96), floorRingMat);
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = -0.023;
  scene.add(circle);
}

// Mirror: real planar reflection, not an image or a duplicate unanimated model.
// The reflection reflects the ONE animated skinned character and its vest.
const mirrorContainer = new THREE.Group();
mirrorContainer.position.set(0.91, 1.25, -1.67);
scene.add(mirrorContainer);
state.mirrorContainer = mirrorContainer;
const mirrorWidth = 2.02, mirrorHeight = 2.48;
const backing = new THREE.Mesh(new THREE.BoxGeometry(mirrorWidth + 0.13, mirrorHeight + 0.13, 0.10),
  new THREE.MeshPhysicalMaterial({color: 0xebcfe5, metalness: 0.26, roughness: 0.31}));
backing.position.z = -0.055;
mirrorContainer.add(backing);
const screen = new Reflector(new THREE.PlaneGeometry(mirrorWidth, mirrorHeight), {
  clipBias: 0.003,
  textureWidth: window.matchMedia("(max-width: 720px), (pointer: coarse)").matches ? 384 : 768,
  textureHeight: window.matchMedia("(max-width: 720px), (pointer: coarse)").matches ? 512 : 1024,
  color: 0xf3eaff,
  multisample: 0,
});
screen.position.z = 0.003;
mirrorContainer.add(screen);
state.mirror = screen;
const frameMaterial = new THREE.MeshStandardMaterial({color: 0xffe5fa, metalness: 0.27, roughness: 0.23});
function framePiece(w,h,x,y) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,0.10), frameMaterial);
  m.position.set(x,y,0.064);
  mirrorContainer.add(m);
}
framePiece(0.095, mirrorHeight+0.13, -(mirrorWidth/2+0.043), 0);
framePiece(0.095, mirrorHeight+0.13, mirrorWidth/2+0.043, 0);
framePiece(mirrorWidth+0.17, 0.095, 0, mirrorHeight/2+0.043);
framePiece(mirrorWidth+0.17, 0.095, 0, -(mirrorHeight/2+0.043));
for (const x of [-mirrorWidth/2-0.043, mirrorWidth/2+0.043]) {
  for (const y of [-mirrorHeight/2-0.043, mirrorHeight/2+0.043]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.047, 10, 8),frameMaterial);
    cap.scale.z = 0.7;
    cap.position.set(x,y,0.064);
    mirrorContainer.add(cap);
  }
}
const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.63,0.78,0.12,56),
  new THREE.MeshStandardMaterial({color:0xfff5fc, metalness:0.12, roughness:0.4}));
pedestal.position.set(0, -0.09, 0);
scene.add(pedestal);

// Tiny stage stars. They live behind the character, outside the physical mirror.
const starGeo = new THREE.IcosahedronGeometry(0.017, 0);
const starMat = new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.8});
const stars = new THREE.Group();
for (let i=0;i<55;i++) {
  const angle = i * 2.39996323;
  const radius = 1.7 + (i%5)*0.18;
  const x = Math.sin(angle)*radius;
  const y = 0.3 + ((i*13)%47)/32;
  const z = -2.75 - (i%4)*0.15;
  const star = new THREE.Mesh(starGeo,starMat);
  star.position.set(x,y,z);
  star.scale.setScalar(0.65 + (i%7)*0.16);
  stars.add(star);
}
scene.add(stars);

let character = null;
let mixer = null;
let clips = [];
let currentAction = null;
let activeClip = null;
let playhead = 0;
let targetCamPosition = null;
let tweenAngle = null;
const clock = new THREE.Clock();

function setProgress(frac, label) {
  loadBar.style.width = `${Math.max(3, Math.min(100,frac*100))}%`;
  loadText.textContent = label;
}
function showError(message) {
  loadError.hidden = false;
  loadError.textContent = `${message}\n\nOpen the preview through the included START_PREVIEW.bat or python server. Opening index.html directly from your drive cannot load .glb files.`;
  modelStatus.textContent = 'MODEL LOAD FAILED';
  modelStatus.style.color = '#bf547e';
}

const asset = '/models/alien-cat-snow360-outfit-v3.glb';
const loader = new GLTFLoader();
loader.load(asset, (gltf) => {
  character = gltf.scene;
  scene.add(character);
  character.position.set(0, 0, 0);
  character.rotation.set(0,0,0);

  character.traverse((object) => {
    if (object.isMesh) {
      object.frustumCulled = false; // skinned mesh should not disappear in the mirror
      object.castShadow = false;
      object.receiveShadow = false;
      // glTF owns materials, skeletons and morph targets. Don't rebuild them.
      if (/SNOW360_Bubblegum|Vest_MAIN|BowsBack/i.test(object.name)) {
        state.jacketObjects.push(object);
      }
    }
  });
  // Catch the parent even if the GLTF loader renamed a skinned submesh.
  const jacketNode = character.getObjectByName('SNOW360_Bubblegum Vest_MAIN_BowsBack');
  if (jacketNode && !state.jacketObjects.includes(jacketNode)) state.jacketObjects.push(jacketNode);
  if (!state.jacketObjects.length) {
    // Newer exporters may rename the mesh but preserve 'Vest' in the object tree.
    character.traverse((object) => {
      if (object.isSkinnedMesh && /jacket|vest|bubblegum/i.test(object.name)) state.jacketObjects.push(object);
    });
  }
  state.jacketObjects.forEach((obj) => obj.visible = false);

  clips = gltf.animations;
  mixer = new THREE.AnimationMixer(character);
  state.modelReady = true;
  modelStatus.textContent = `${clips.length} ANIMATIONS READY`;
  $('#animationCount').textContent = `${clips.length} CLIPS`;
  setupAnimationList();
  setCategory('body');
  setOutfit(readSavedTop() === 'bubblegum-vest');
  playAnimation('Idle_Breathe');
  setProgress(1,'Ready!');
  loadingPanel.classList.add('complete');
  window.setTimeout(() => { loadingPanel.style.display = 'none'; }, 800);
}, (ev) => {
  if (ev.total) setProgress(ev.loaded / ev.total, `Loading 3D character... ${Math.floor(ev.loaded/ev.total*100)}%`);
  else setProgress(0.20, `Loading 3D character... ${(ev.loaded/(1024*1024)).toFixed(1)} MB`);
}, (err) => {
  console.error('Failed to load GLB:',err);
  showError('The 3D model could not be loaded. Check that your preview server is running and the assets directory was extracted.');
});

const ANIMATION_GROUPS = {
  'Everyday': ['Idle_Breathe','Wave_Hello','Blink_Natural','HeadTilt_Curious','Antenna_Wiggle','Tail_Swish','Hop_Soft','Dance_Happy','Run'],
  'Snowboarding': ['SnowboardIdle','SnowboardCruise','SnowboardTuck','SnowboardCarveLeft','SnowboardCarveRight','SnowboardOllie','SnowboardLanding','SnowboardIndy','SnowboardMethod','SnowboardTailgrab','SnowboardNosegrab','SnowboardFrontflip','SnowboardWipeout','SnowboardRemount'],
};
function prettyClip(name) {
  return name.replace(/^Snowboard/,'Snowboard · ').replaceAll('_',' ').replace(/([a-z])([A-Z])/g,'$1 $2');
}
function setupAnimationList() {
  const select = $('#animationSelect');
  select.replaceChildren();
  const seen = new Set();
  for (const [group, names] of Object.entries(ANIMATION_GROUPS)) {
    const optgroup = document.createElement('optgroup'); optgroup.label = group;
    for (const name of names) {
      if (!clips.some(clip=>clip.name===name)) continue;
      const option = document.createElement('option'); option.value=name;option.textContent=prettyClip(name);
      optgroup.appendChild(option);seen.add(name);
    }
    if (optgroup.children.length) select.appendChild(optgroup);
  }
  for (const clip of clips) {
    if (seen.has(clip.name)) continue;
    const option=document.createElement('option');option.value=clip.name;option.textContent=prettyClip(clip.name);select.appendChild(option);
  }
  select.disabled = false;
  $('#playPause').disabled = false;
  $('#timeline').disabled = false;
}
function playAnimation(name) {
  const clip = clips.find(c => c.name===name);
  if (!mixer || !clip) return;
  mixer.stopAllAction();
  currentAction = mixer.clipAction(clip);
  currentAction.reset();
  currentAction.setLoop(THREE.LoopRepeat,Infinity);
  currentAction.setEffectiveTimeScale(state.playbackSpeed);
  currentAction.play();
  state.playing = true;
  state.clipName = clip.name;
  activeClip = clip;
  playhead = 0;
  $('#animationSelect').value = clip.name;
  $('#timeline').max = String(Math.max(0.01,clip.duration));
  $('#timeline').step = String(Math.max(0.001,clip.duration/500));
  $('#timeline').value = '0';
  $('#playPause').textContent = 'Ⅱ';
  $('#playPause').setAttribute('aria-label', 'Pause animation');
  setReadout(0);
}
function setReadout(seconds) {
  const s=Math.max(0,seconds);
  $('#timeReadout').textContent=`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
}
function setPlaying(value) {
  if (!currentAction) return;
  state.playing = value;
  currentAction.paused = !value;
  $('#playPause').textContent = value?'Ⅱ':'▶';
  $('#playPause').setAttribute('aria-label', value?'Pause animation':'Play animation');
}
$('#animationSelect').addEventListener('change',ev => playAnimation(ev.target.value));
$('#playPause').addEventListener('click', () => setPlaying(!state.playing));
$('#timeline').addEventListener('input', ev => {
  if (!mixer || !activeClip || !currentAction) return;
  playhead = Number(ev.target.value);
  mixer.setTime(playhead / state.playbackSpeed);
  currentAction.time = playhead;
  mixer.update(0);
  setReadout(playhead);
});
for (const b of speedButtons) b.addEventListener('click', () => {
  state.playbackSpeed = Number(b.dataset.speed);
  speedButtons.forEach(bb=>bb.classList.toggle('selected', bb===b));
  if (currentAction) currentAction.setEffectiveTimeScale(state.playbackSpeed);
});


// Embedded mode sends an outfit update to its same-origin parent without reloading.
// Standalone mode still offers the original back-to-game navigation.
const studioEmbedded = new URLSearchParams(location.search).get('embedded') === '1';
function leaveStudio(action) {
  if (studioEmbedded && window.parent !== window) {
    window.parent.postMessage({source:'SNOW360_STYLE_STUDIO_V3',action}, window.location.origin);
    return;
  }
  window.location.assign('/');
}
if (studioEmbedded) {
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); leaveStudio('closed'); }
  });
}

// Persisted data is shared with SNOW360's gameplay model resolver.
// First visit defaults to no clothing; previously saved outfits are restored.
const SNOW360_OUTFIT_KEY = 'snow360-outfit-v1';
function readSavedTop() {
  try {
    const raw = window.localStorage.getItem(SNOW360_OUTFIT_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    return saved?.top === 'bubblegum-vest' ? 'bubblegum-vest' : null;
  } catch { return null; }
}
function commitOutfit() {
  const outfit = {
    version: 1,
    top: state.equipped ? 'bubblegum-vest' : null,
    boots: null,
    headwear: null,
    accessory: null,
    handheld: null,
  };
  try {
    window.localStorage.setItem(SNOW360_OUTFIT_KEY, JSON.stringify(outfit));
  } catch {
    window.alert('Outfit could not be saved. Allow local storage for this site.');
    return;
  }
  leaveStudio('saved');
}
$('#saveAndReturn').addEventListener('click', () => {
  if (!state.modelReady) return;
  commitOutfit();
});
$('#returnWithoutSaving').addEventListener('click', () => leaveStudio('closed'));

// Default is no clothes; a previously saved outfit is restored after loading.
function setOutfit(equipped) {
  state.equipped = Boolean(equipped);
  for (const node of state.jacketObjects) node.visible = state.equipped;
  $('#currentLook').textContent = equipped ? 'Bubblegum Vest ♡' : 'Original Alien Cat';
  $('#currentDetail').textContent = equipped ? 'Jacket fitted • Boots off' : 'No clothing or accessories';
  renderCategory();
}
function card({name,desc,active,icon,image,onClick}) {
  const b = document.createElement('button');
  b.className=`item ${active?'equipped':''} ${image?'':'artless'}`;
  b.setAttribute('aria-pressed',String(Boolean(active)));
  if (active) { const check=document.createElement('div');check.className='item-check';check.textContent='✓';b.appendChild(check); }
  if (image) {
    const img=document.createElement('img');img.className='item-picture';img.src=image;img.alt=name;
    b.appendChild(img);
  } else {const symbol=document.createElement('span');symbol.className='item-empty';symbol.textContent=icon||'✳';b.appendChild(symbol);}
  const n=document.createElement('strong');n.className='item-name';n.textContent=name;b.appendChild(n);
  const d=document.createElement('span');d.className='item-meta';d.textContent=desc;b.appendChild(d);
  b.addEventListener('click',onClick);
  return b;
}
function comingSoon(title,desc,icon='✦') {
  const d=document.createElement('div');d.className='coming-soon';
  const ic=document.createElement('span');ic.className='coming-icon';ic.textContent=icon;
  const heading=document.createElement('strong');heading.textContent=title;
  const p=document.createElement('p');p.textContent=desc;
  d.append(ic,heading,p);return d;
}
function setCategory(category) {
  state.category = category;
  categoryButtons.forEach(b => {
    const active = b.dataset.category===category;
    b.classList.toggle('active',active);
    b.setAttribute('aria-selected',String(active));
  });
  renderCategory();
}
function renderCategory() {
  const list=$('#itemList');list.replaceChildren();
  const labels = {
    body:['BODY & BASE','Your character','01 / 01'],
    tops:['CLOTHING • TOPS','Choose a jacket','02 / 02'],
    boots:['CLOTHING • FEET','Boot collection','00 / 00'],
    extras:['ACCESSORIES','Little extras','00 / 00'],
  };
  const [eyebrow,title,count]=labels[state.category];
  $('#collectionLabel').textContent=eyebrow;
  $('#collectionTitle').textContent=title;
  $('#itemCounter').textContent=count;
  if (state.category==='body') {
    list.appendChild(card({name:'Original Alien Cat',desc:'25 bones • 23 animations',icon:'✳',active:true,onClick:()=>setOutfit(false)}));
    list.appendChild(comingSoon('Style-ready base','Select TOPS to equip a jacket. The character starts without clothes.','♡'));
  } else if (state.category==='tops') {
    list.appendChild(card({name:'No jacket',desc:'Base character',icon:'✧',active:!state.equipped,onClick:()=>setOutfit(false)}));
    list.appendChild(card({name:'Bubblegum Vest',desc:'Pink · fitted V3',image:'./previews/bubblegum-vest.png',active:state.equipped,onClick:()=>setOutfit(true)}));
  } else if (state.category==='boots') {
    list.appendChild(comingSoon('Boots are on hold','The earlier boot fitting was set aside. This preview does not equip or include them.','♢'));
  } else {
    list.appendChild(comingSoon('Accessories next','Add hats, bows and other separate rigged assets to the wardrobe later.','✧'));
  }
}
categoryButtons.forEach(b=>b.addEventListener('click',()=>setCategory(b.dataset.category)));
setCategory('body');

const VIEW_POSITIONS = {
  front:[0.0,1.54,4.8],
  side:[4.8,1.5,0.0],
  back:[0.0,1.5,-4.8],
  mirror:[2.15,1.45,4.65],
};
function moveCamera(name) {
  const arr=VIEW_POSITIONS[name];if (!arr) return;
  targetCamPosition = new THREE.Vector3(...arr);
  viewButtons.forEach(b=>b.classList.toggle('active',b.dataset.angle===name));
}
viewButtons.forEach(b=>b.addEventListener('click',()=>moveCamera(b.dataset.angle)));
controls.addEventListener('start',()=> { targetCamPosition=null; viewButtons.forEach(b=>b.classList.remove('active')); });
$('#mirrorToggle').addEventListener('click',()=> {
  state.mirrorEnabled = !state.mirrorEnabled;
  mirrorContainer.visible=state.mirrorEnabled;
  $('#mirrorCaption').style.opacity=state.mirrorEnabled?'1':'0';
  const b=$('#mirrorToggle');
  b.setAttribute('aria-pressed',String(state.mirrorEnabled));
  b.lastChild.textContent=state.mirrorEnabled?' MIRROR ON':' MIRROR OFF';
});
$('#snapshot').addEventListener('click',()=> {
  if (!state.modelReady) return;
  renderer.render(scene,camera);
  const link=document.createElement('a');
  link.download=`snow360-style-${state.equipped?'bubblegum-vest':'original'}-${state.clipName}.png`;
  link.href=renderer.domElement.toDataURL('image/png');
  link.click();
});
$('#resetAll').addEventListener('click',()=> {
  setOutfit(false);
  setCategory('body');
  moveCamera('front');
  playAnimation('Idle_Breathe');
  if (!state.mirrorEnabled) $('#mirrorToggle').click();
});

function resize() {
  const width=Math.max(1,viewer.clientWidth);
  const height=Math.max(1,viewer.clientHeight);
  const pixelRatio=Math.min(window.devicePixelRatio||1,window.matchMedia("(max-width: 720px), (pointer: coarse)").matches ? 1.25 : 1.6);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width,height,false);
  camera.aspect=width/height;
  camera.fov=width<480?46:36;
  camera.updateProjectionMatrix();
}
resize();
new ResizeObserver(resize).observe(viewer);
window.addEventListener('resize',resize);

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const delta=Math.min((now-lastTime)/1000,0.07);
  lastTime=now;
  if (mixer && state.playing) mixer.update(delta);
  if (currentAction && activeClip) {
    const time=(currentAction.time % activeClip.duration + activeClip.duration)%activeClip.duration;
    playhead=time;
    $('#timeline').value=String(time);
    setReadout(time);
  }
  if (targetCamPosition) {
    camera.position.lerp(targetCamPosition,Math.min(1,delta*4.6));
    if (camera.position.distanceTo(targetCamPosition)<0.01) {
      camera.position.copy(targetCamPosition);targetCamPosition=null;
    }
  }
  controls.update();
  stars.rotation.y += delta*0.008;
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);
