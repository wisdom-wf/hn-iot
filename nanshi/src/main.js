import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PLAN, WING3_ROOMS, WING2_ROOMS, NORTH_ROOMS, EAST_ROOMS, WING1_FUNCTIONS, HALL_ZONES } from './site-plan.js';
import { wing3Beds, wing3Bathroom, caveBeds, caveBathroom } from './room-layout.js';
import { canWalk, navigationRegion, walkSpawn } from './navigation.js';
import scenarios from './scenarios.js';
import { routeProgress, stageAtElapsed } from './scenario-engine.js';
import { createDeviceTree } from './device-tree.js?v=20261129w';

const sceneBootStartedAt = performance.now();
const root = document.querySelector('#three-root');
const viewport = document.querySelector('#viewport');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#c9d2cf');
scene.fog = new THREE.FogExp2('#c9d2cf', 0.006);
const camera = new THREE.PerspectiveCamera(48, 1, 0.08, 260);
camera.position.set(48, 56, 59);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
// 性能：移动端降低像素比上限，减少填充率开销（P2）
const isCoarsePointer = matchMedia('(pointer: coarse)').matches;
const isSmallScreen = Math.min(innerWidth, innerHeight) <= 700;
renderer.setPixelRatio(Math.min(devicePixelRatio, isCoarsePointer || isSmallScreen ? 1.25 : 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
root.append(renderer.domElement);
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.target.set(0, 0, 0);
orbit.enableDamping = true;
orbit.dampingFactor = 0.07;
orbit.minDistance = 3;
orbit.maxDistance = 130;
orbit.maxPolarAngle = Math.PI * 0.49;

scene.add(new THREE.HemisphereLight('#f4f7ed', '#53635c', 1.55));
const sun = new THREE.DirectionalLight('#fff6dc', 2.2);
sun.position.set(-38, 55, 27);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -75; sun.shadow.camera.right = 75;
sun.shadow.camera.top = 75; sun.shadow.camera.bottom = -75;
sun.shadow.bias = -0.0002;
scene.add(sun);
const fill = new THREE.DirectionalLight('#b9d6e2', 0.65);
fill.position.set(45, 22, -28);
scene.add(fill);

const MAT = {
  earth: new THREE.MeshStandardMaterial({ color: '#8c9384', roughness: 1 }),
  concrete: new THREE.MeshStandardMaterial({ color: '#bdbbb2', roughness: 0.97 }),
  plaster: new THREE.MeshStandardMaterial({ color: '#ece8df', roughness: 0.92 }),
  stone: new THREE.MeshStandardMaterial({ color: '#d7d3c9', roughness: 0.94 }),
  roof: new THREE.MeshStandardMaterial({ color: '#454d50', roughness: 0.72, metalness: 0.18 }),
  steel: new THREE.MeshStandardMaterial({ color: '#3d4a4f', roughness: 0.45, metalness: 0.68 }),
  glass: new THREE.MeshStandardMaterial({ color: '#8daeb6', roughness: 0.12, metalness: 0.16, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
  caveGlass: new THREE.MeshPhysicalMaterial({ color: '#374b50', roughness: 0.13, metalness: 0.1, transmission: 0.13, transparent: true, opacity: 0.83, side: THREE.DoubleSide, depthWrite: false }),
  caveStone: new THREE.MeshStandardMaterial({ color: '#f0eee4', roughness: 0.87 }),
  grout: new THREE.MeshStandardMaterial({ color: '#6d716f', roughness: 0.96 }),
  paleGlass: new THREE.MeshStandardMaterial({ color: '#d5e6e6', roughness: 0.18, metalness: 0.08, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
  timber: new THREE.MeshStandardMaterial({ color: '#977253', roughness: 0.72 }),
  lightWood: new THREE.MeshStandardMaterial({ color: '#bd9368', roughness: 0.68 }),
  ivory: new THREE.MeshStandardMaterial({ color: '#f0e7d5', roughness: 0.82 }),
  sage: new THREE.MeshStandardMaterial({ color: '#8fa18c', roughness: 0.86 }),
  teal: new THREE.MeshStandardMaterial({ color: '#5b8d8a', roughness: 0.65 }),
  blue: new THREE.MeshStandardMaterial({ color: '#7099a6', roughness: 0.72 }),
  russet: new THREE.MeshStandardMaterial({ color: '#8a3c35', roughness: 0.53, metalness: 0.38 }),
  orange: new THREE.MeshStandardMaterial({ color: '#e28b40', roughness: 0.65 }),
  gold: new THREE.MeshStandardMaterial({ color: '#c4a16c', roughness: 0.48, metalness: 0.55 }),
  skin: new THREE.MeshStandardMaterial({ color: '#d8b094', roughness: 0.9 }),
  dark: new THREE.MeshStandardMaterial({ color: '#343a3b', roughness: 0.7 }),
};
function texture(kind) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d');
  c.fillStyle = kind === 'concrete' ? '#c4c2ba' : kind === 'plaster' ? '#e8e7e1' : '#50585a';
  c.fillRect(0, 0, 512, 512);
  let seed = 2166136261;
  const random = () => { seed = Math.imul(seed ^ 16777619, 2246822519) | 0; return (seed >>> 0) / 4294967295; };
  for (let i = 0; i < 10000; i++) {
    const light = kind === 'roof' ? 20 : 70;
    c.fillStyle = `rgba(${light},${light},${light},${random() * 0.055})`;
    c.fillRect(random() * 512, random() * 512, 1 + random() * 4, 1 + random() * 3);
  }
  if (kind === 'concrete') {
    c.strokeStyle = 'rgba(65,72,72,.18)'; c.lineWidth = 2;
    for (const k of [0, 256, 512]) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 512); c.moveTo(0, k); c.lineTo(512, k); c.stroke(); }
  }
  if (kind === 'roof') {
    c.strokeStyle = 'rgba(18,27,30,.38)'; c.lineWidth = 5;
    for (let x = 0; x < 512; x += 26) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 512); c.stroke(); }
  }
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
  return t;
}
MAT.concrete.map = texture('concrete');
MAT.plaster.map = texture('plaster');
MAT.plaster.bumpMap = MAT.plaster.map; MAT.plaster.bumpScale = 0.045;
function photographedStoneTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d'); c.fillStyle = '#dad9d0'; c.fillRect(0, 0, 1024, 1024);
  let seed = 73; const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967295);
  for (let i = 0; i < 39000; i++) {
    const shade = 120 + Math.floor(random() * 100);
    c.fillStyle = `rgba(${shade},${shade},${shade - 3},${random() * 0.13})`;
    c.fillRect(random() * 1024, random() * 1024, 1 + random() * 3, 1 + random() * 3);
  }
  // Thin, slightly irregular dark joints match the small stone facing in the courtyard photo.
  c.strokeStyle = '#666c6c'; c.lineWidth = 2.1;
  for (let row = 0; row < 13; row++) {
    const y = row * 80 + 1;
    c.beginPath(); c.moveTo(0, y); c.lineTo(1024, y + (random() - 0.5) * 2); c.stroke();
    const offset = row % 2 ? 30 : 0;
    for (let x = offset; x < 1024; x += 110 + random() * 19) {
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (random() - 0.5) * 5, y + 80); c.stroke();
    }
  }
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.5, 0.5);
  return t;
}
function photographedRoofTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d'); c.fillStyle = '#3f484d'; c.fillRect(0, 0, 1024, 1024);
  let seed = 824; const random = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967295);
  for (let row = 0; row < 32; row++) for (let col = -1; col < 33; col++) {
    const x = col * 34 + (row % 2 ? 17 : 0), y = row * 32;
    const v = 57 + Math.floor(random() * 24);
    c.fillStyle = `rgb(${v},${v + 4},${v + 7})`; c.fillRect(x + 1, y + 1, 32, 29);
    c.strokeStyle = 'rgba(13,18,21,.45)'; c.strokeRect(x + 1, y + 1, 32, 29);
    c.fillStyle = 'rgba(220,226,222,.09)'; c.fillRect(x + 2, y + 2, 2, 25);
  }
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1);
  return t;
}
MAT.caveStone.map = photographedStoneTexture();
MAT.caveStone.bumpMap = MAT.caveStone.map; MAT.caveStone.bumpScale = 0.024;
MAT.roof.map = photographedRoofTexture(); MAT.roof.bumpMap = MAT.roof.map; MAT.roof.bumpScale = 0.013;
MAT.concrete.color.set('#ffffff'); MAT.plaster.color.set('#ffffff'); MAT.caveStone.color.set('#ffffff'); MAT.roof.color.set('#ffffff');
function photographedGlassTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d');
  const gradient = c.createLinearGradient(0, 0, 0, 512);
  gradient.addColorStop(0, '#81959d'); gradient.addColorStop(0.48, '#394d53'); gradient.addColorStop(1, '#25343a');
  c.fillStyle = gradient; c.fillRect(0, 0, 512, 512);
  c.fillStyle = 'rgba(225,233,230,.12)'; c.beginPath(); c.ellipse(132, 125, 148, 38, -0.15, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(30,43,40,.14)';
  for (const x of [43, 120, 360, 440]) c.fillRect(x, 90, 9, 310);
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; return t;
}
MAT.caveGlass.map = photographedGlassTexture(); MAT.caveGlass.color.set('#ffffff');

const layers = Object.fromEntries(['landscape', 'buildings', 'roofs', 'furniture', 'people', 'devices', 'labels', 'cabling'].map(key => [key, new THREE.Group()]));
Object.values(layers).forEach(group => scene.add(group));
const pickables = [];
// 设备单独建拾取集合：红点有 depthTest:false，视觉上浮在屋顶/楼板之上，
// 如果仍按普通场景顺序取第一个命中，屋顶/楼板会抢在设备前面，导致“看得见点不中”。
const devicePickables = [];
function isObjectVisible(object) {
  let o = object;
  while (o) { if (!o.visible) return false; o = o.parent; }
  return true;
}
// 拾取时过滤隐藏图层的对象（否则隐藏的线缆/设备仍会被射线命中）
function firstVisibleHit(hits) {
  for (const hit of hits) if (isObjectVisible(hit.object)) return hit;
  return null;
}
function deviceDataFromHit(hit) {
  if (!hit) return null;
  if (hit.object === deviceMarkers && hit.instanceId != null) return deviceInstances[hit.instanceId]?.info || null;
  return hit.object.userData?.title ? hit.object.userData : null;
}
function firstDeviceHit(hits) {
  for (const hit of hits) {
    if (!isObjectVisible(hit.object)) continue;
    const data = deviceDataFromHit(hit);
    if (data) return { hit, data };
  }
  return null;
}
function pickDevice(raycaster, pointer) {
  // 红点是用户实际看到的目标，优先于透明热区；相邻红点重叠时按屏幕距离取最近中心，避免选错邻居。
  let best = null, bestDist = Infinity;
  const v = new THREE.Vector3();
  for (const hit of raycaster.intersectObject(deviceMarkers, false)) {
    if (!isObjectVisible(hit.object) || hit.instanceId == null) continue;
    const d = deviceInstances[hit.instanceId];
    if (!d) continue;
    v.set(d.x, d.y + 0.46, d.z).project(camera);
    const dist = (v.x - pointer.x) ** 2 + (v.y - pointer.y) ** 2;
    if (dist < bestDist) { bestDist = dist; best = hit; }
  }
  if (best) return { hit: best, data: deviceInstances[best.instanceId].info };
  return firstDeviceHit(raycaster.intersectObjects(devicePickables.filter(item => item !== deviceMarkers), false));
}
const roofObjects = [];
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const sphereGeo = new THREE.SphereGeometry(1, 12, 10);
const cylinderGeos = new Map();
function cylinderGeo(segments) {
  if (!cylinderGeos.has(segments)) cylinderGeos.set(segments, new THREE.CylinderGeometry(1, 1, 1, segments));
  return cylinderGeos.get(segments);
}
const meta = (title, description, kind, area, code, type) => ({ title, description, kind, area, code, type });
function box(parent, name, x, y, z, w, h, d, material, data, clickable = false) {
  const mesh = new THREE.Mesh(boxGeo, MAT[material] || material);
  mesh.name = name; mesh.position.set(x, y, z); mesh.scale.set(w, h, d);
  mesh.castShadow = h > 0.12; mesh.receiveShadow = true;
  if (data) mesh.userData = data;
  parent.add(mesh);
  if (clickable) pickables.push(mesh);
  return mesh;
}
function cylinder(parent, name, x, y, z, radius, height, material, segments = 16) {
  const mesh = new THREE.Mesh(cylinderGeo(segments), MAT[material] || material);
  mesh.name = name; mesh.position.set(x, y, z); mesh.scale.set(radius, height, radius);
  mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function rod(parent, name, a, b, radius, material) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const delta = end.clone().sub(start);
  const mesh = new THREE.Mesh(cylinderGeo(8), MAT[material] || material);
  mesh.name = name; mesh.position.copy(start.add(end).multiplyScalar(0.5));
  mesh.scale.set(radius, delta.length(), radius);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  mesh.castShadow = true; parent.add(mesh); return mesh;
}
function sphere(parent, name, x, y, z, sx, sy, sz, material) {
  const mesh = new THREE.Mesh(sphereGeo, MAT[material] || material);
  mesh.name = name; mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.castShadow = true; parent.add(mesh); return mesh;
}
function roofSlab(name, x, z, width, depth, y = 3.55, height = 0.25) {
  const group = new THREE.Group(); group.name = `${name}-roof`;
  group.position.set(x, y, z); layers.roofs.add(group); roofObjects.push(group);
  box(group, 'corrugated-roof', 0, 0, 0, width + 0.35, height, depth + 0.45, 'roof');
  for (let i = -Math.floor(width * 2); i <= Math.floor(width * 2); i++) {
    const px = i * 0.5;
    if (Math.abs(px) < width / 2) box(group, 'roof-rib', px, height / 2 + 0.035, 0, 0.028, 0.07, depth + 0.35, 'steel');
  }
  box(group, 'fascia-front', 0, -0.17, depth / 2 + 0.22, width + 0.5, 0.22, 0.11, 'steel');
  box(group, 'fascia-back', 0, -0.17, -depth / 2 - 0.22, width + 0.5, 0.22, 0.11, 'steel');
  return group;
}
function tag(title, x, y, z, subtitle = '', width = 6.5) {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 160;
  const c = canvas.getContext('2d');
  c.fillStyle = 'rgba(20,39,39,.90)'; c.beginPath(); c.roundRect(8, 8, 752, 144, 22); c.fill();
  c.strokeStyle = 'rgba(230,238,217,.6)'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#f2f4ec'; c.font = '600 58px "Hiragino Sans GB", "Microsoft YaHei", sans-serif'; c.fillText(title, 36, 75);
  c.fillStyle = '#c9dec7'; c.font = '35px "Hiragino Sans GB", "Microsoft YaHei", sans-serif'; c.fillText(subtitle, 37, 128);
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
  s.position.set(x, y, z); s.scale.set(width, width * 160 / 768, 1); s.renderOrder = 10;
  layers.labels.add(s); return s;
}
function makePinTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 160;
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, 128, 160);
  c.fillStyle = 'rgba(29,29,31,.16)';
  c.beginPath(); c.ellipse(64, 151, 20, 5, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#C4452F';
  c.beginPath();
  c.moveTo(64, 12);
  c.bezierCurveTo(35, 12, 16, 34, 16, 66);
  c.bezierCurveTo(16, 102, 64, 146, 64, 146);
  c.bezierCurveTo(64, 146, 112, 102, 112, 66);
  c.bezierCurveTo(112, 34, 93, 12, 64, 12);
  c.closePath(); c.fill();
  c.fillStyle = '#FFFFFF';
  c.beginPath(); c.arc(64, 62, 19, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#C4452F';
  c.beginPath(); c.arc(64, 62, 7, 0, Math.PI * 2); c.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const DEVICE_NAMES = {
  C01: '床头有线呼叫', C02: '卫浴拉绳呼叫', C03: '公共区有线呼叫', C04: '居室门口指示灯',
  C05: '分区呼叫控制器', C06: '护理站本地呼叫主机', C07: '走廊接警声光', C08: '卫浴门口指示灯',
  I01: '床下睡眠监测', I02: '卫浴非成像跌倒雷达', I03: '边界门状态采集',
  I04: '水浸监测', I05: '温湿度监测', I06: '4G SOS 手环', I07: '臂式血压计', I08: '智能体脂秤',
  I09: '无障碍热水壶样机', I13: '示范床睡眠监测', I14: '公共区跌倒雷达', I15: '无线门磁',
  I16: '门磁接入网关', I17: '四合一健康检测仪', I18: '失能老人定位卡', I19: 'BLE 定位接收器', I20: '检测启动耗材',
  N01: '24 口 PoE 接入交换机', N02: '院区核心交换机', N03: '双 WAN 安全网关', N04: '吸顶无线 AP', N05: '弱电机柜',
  N06: 'UPS 后备电源', N07: 'IoT 边缘接入', N11: '光模块', N13: '48 口 PoE 交换机',
  P02: '护理站工作终端', P03: '护理站状态屏', P04: '工作人员手持终端', P08: '手持终端集中充电座',
  V01: '公共区域摄像机', V02: '本地网络录像机', V03: '监控级存储硬盘',
};
// 方案点位 → 官网产品库 id（devices-data.js）。按功能语义匹配，网络/机柜类无对应商品则不映射。
const DEVICE_PRODUCT = {
  C01: 'd074', C02: 'd028', C03: 'd074', C04: 'd074', C05: 'd074', C06: 'd074',
  I01: 'd038', I02: 'd040', I04: 'd035', I05: 'd035', I06: 'd004', I07: 'd068',
  I08: 'd057', I09: 'd075', I13: 'd038', I14: 'd040', I15: 'd034', I17: 'd068',
  I18: 'd063', V01: 'd055',
};
const PRODUCT_PAGE = '../device.html?id=';
let captionDeviceIndex = -1; // 左下角卡片当前选中的设备序号，-1 表示非设备
function nursingStatusTexture(eventTitle = '暂无待处理事件', eventStatus = '本地待命') {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 512;
  const c = canvas.getContext('2d');
  c.fillStyle = '#10282a'; c.fillRect(0, 0, 1024, 512);
  c.fillStyle = '#1c3e3f'; c.fillRect(0, 0, 1024, 72);
  c.fillStyle = '#d8eee1'; c.font = 'bold 34px "Hiragino Sans GB", sans-serif'; c.fillText('护理站 · 院区照护态势', 32, 47);
  c.font = '20px "Hiragino Sans GB", sans-serif'; c.fillStyle = '#86b4a4'; c.fillText('模拟数据  /  实际接入待联调', 718, 45);
  const cards = [['居住床位', '57', '#dbeedb'], ['模拟告警', eventTitle === '暂无待处理事件' ? '00' : '01', '#e5ae72'], ['配发终端', '06', '#91d7d2']];
  cards.forEach(([label, number, color], i) => {
    const x = 28 + i * 324; c.fillStyle = '#21484a'; c.fillRect(x, 100, 306, 126);
    c.fillStyle = '#96b9b3'; c.font = '22px "Hiragino Sans GB", sans-serif'; c.fillText(label, x + 22, 140);
    c.fillStyle = color; c.font = 'bold 57px sans-serif'; c.fillText(number, x + 22, 205);
  });
  c.fillStyle = '#d2e8de'; c.font = '26px "Hiragino Sans GB", sans-serif'; c.fillText('最近事件', 32, 284);
  c.fillStyle = '#1c3839'; c.fillRect(28, 308, 966, 72);
  c.fillStyle = '#efb47b'; c.font = 'bold 22px sans-serif'; c.fillText('P1', 46, 352);
  c.fillStyle = '#e0ebe5'; c.font = '23px "Hiragino Sans GB", sans-serif'; c.fillText(eventTitle, 110, 352);
  c.fillStyle = '#96b9b3'; c.font = '20px "Hiragino Sans GB", sans-serif'; c.fillText(eventStatus, 788, 352);
  c.strokeStyle = '#527879'; c.lineWidth = 2;
  for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(36 + i * 112, 429); c.lineTo(90 + i * 112, 429); c.stroke(); }
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const statusScreenMaterial = new THREE.MeshBasicMaterial({ map: nursingStatusTexture(), toneMapped: false });
function updateStatusScreen(title, status) {
  const old = statusScreenMaterial.map;
  statusScreenMaterial.map = nursingStatusTexture(title, status);
  statusScreenMaterial.needsUpdate = true;
  old.dispose();
}
const deviceCounts = {};
const deviceInstances = [];
// 设备清单树的数据源：只在这里生成一次区域归属，场景几何与树共用同一份 deviceInstances。
const normText = value => String(value || '').replace(/[／\/]/g, '/').replace(/\s/g, '');
function namedRoom(location, rooms) {
  const text = normText(location);
  const hit = rooms.find(room => text.includes(normText(room.name)));
  return hit ? hit.name : '';
}
function hallZoneAt(x, z, l = '') {
  if (l.includes('康复')) return '康复训练';
  if (l.includes('餐厅') || l.includes('棋牌')) return '餐厅棋牌';
  if (l.includes('接待') || l.includes('辅具') || l.includes('入口')) return '接待展示';
  if (l.includes('休闲') || l.includes('阅读') || l.includes('茶歇')) return '休闲阅读';
  if (l.includes('手工')) return '手工活动';
  if (l.includes('书画')) return '书画创作';
  const hit = HALL_ZONES.find(zone => Math.abs(x - zone.x) <= zone.w / 2 && Math.abs(z - zone.z) <= zone.d / 2);
  if (hit) return hit.short;
  let nearest = HALL_ZONES[0], best = Infinity;
  HALL_ZONES.forEach(zone => {
    const dx = (x - zone.x) / Math.max(zone.w, 1), dz = (z - zone.z) / Math.max(zone.d, 1);
    const dist = dx * dx + dz * dz;
    if (dist < best) { best = dist; nearest = zone; }
  });
  return nearest?.short || '公共区域';
}
function inferAreaPath(pointId, location, x, z) {
  const p = String(pointId || '');
  const l = normText(location);
  if (/^C-N\d+/.test(p)) return ['窑洞北段', `C-N${p.slice(-2)}`, p];
  if (/^C-E\d+/.test(p)) return ['窑洞东段', `C-E${p.slice(-2)}`, p];
  if (/^3-R\d+/.test(p)) return ['3# 平房', `三人间 ${p.slice(-2)}`, p];
  if (p.startsWith('3-C01') || p.startsWith('A13') || /监控室|总机房|消防控制室/.test(l)) return ['3# 平房', '消防控制室／监控室', p];
  if (p.startsWith('A14') || l.includes('3#北段') || l.includes('3#北侧')) return ['3# 平房', '北段公共走廊', p];
  if (/^A08|^A11|^S01/.test(p) || l.includes('护理站')) return ['2# 平房', '护理站', p];
  if (l.includes('窑洞北段')) return ['窑洞北段', '北段公共区域', p];
  if (l.includes('窑洞东段')) return ['窑洞东段', '东段公共区域', p];
  const wing1Alias = { B06: '餐厅', B07: '浴室', B09: '厨房／备餐', B10: '认知症疗愈／音乐活动', B11: '包间', B12: '财务／档案' };
  const wing1Room = Object.entries(wing1Alias).find(([id]) => p.startsWith(id))?.[1] || namedRoom(location, WING1_FUNCTIONS);
  if (p.startsWith('B0') || p.startsWith('B1') || l.includes('1#')) return ['1# 平房', wing1Room || '公共区域', p];
  if (l.includes('2#')) return ['2# 平房', namedRoom(location, WING2_ROOMS) || '公共区域', p];
  if (l.includes('入口') || l.includes('门楼')) return ['入口与公共界面', '入口门楼', p];
  if (l.includes('大厅') || /^A0[1-7]|^A1[2]|^A1[6-9]|^A2[0-4]|^A-H/.test(p)) return ['中央综合大厅', hallZoneAt(x, z, l), p];
  if (z > 38) return ['入口与公共界面', '入口门楼', p];
  if (z > 25) return ['1# 平房', '公共区域', p];
  if (z < -25) return [x > 20 ? '窑洞东段' : '窑洞北段', '公共区域', p];
  if (x < -7) return ['3# 平房', '公共区域', p];
  if (x > 7) return ['2# 平房', '公共区域', p];
  return ['待复核点位', '未分区', p];
}
function addDevice(code, pointId, x, y, z, location, options = {}) {
  const g = new THREE.Group(); g.name = `${pointId}-${code}`; g.position.set(x, y, z);
  g.rotation.y = options.rotationY || 0; layers.devices.add(g);
  const areaPath = inferAreaPath(pointId, location, x, z);
  const deviceName = DEVICE_NAMES[code] || code;
  const info = meta(deviceName, `${location}。V1.3 方案点位，安装面、供电与视场待现场深化。`, '智能设备方案', '位置待复核', code, pointId);
  info.hero = deviceName;
  info.pointId = pointId;
  info.areaPath = areaPath;
  let body;
  if (code === 'N04' || code === 'I14' || code === 'I02' || code === 'I19') {
    const radius = code === 'N04' ? 0.20 : code === 'I19' ? 0.13 : 0.16;
    body = cylinder(g, 'ceiling-housing', 0, 0, 0, radius, 0.055, 'ivory', 24);
    cylinder(g, 'sensor-face', 0, -0.035, 0, radius * 0.58, 0.013, code === 'N04' ? 'stone' : 'steel', 24);
    sphere(g, 'status-led', radius * 0.48, -0.040, 0, 0.016, 0.010, 0.016, code === 'I14' || code === 'I02' ? 'orange' : 'teal');
  } else if (code === 'V01') {
    body = cylinder(g, 'camera-mount', 0, 0, 0, 0.17, 0.09, 'ivory', 24);
    sphere(g, 'camera-dome', 0, -0.095, 0, 0.145, 0.105, 0.145, 'dark');
    sphere(g, 'camera-lens', 0, -0.16, 0.08, 0.044, 0.038, 0.040, 'glass');
  } else if (code === 'C01' || code === 'C03') {
    body = box(g, 'wall-call-panel', 0, 0, 0, 0.20, 0.24, 0.065, 'ivory');
    cylinder(g, 'red-call-button', 0, 0, 0.045, 0.055, 0.014, 'russet', 16).rotation.x = Math.PI / 2;
    box(g, 'call-indicator', 0.065, 0.075, 0.041, 0.028, 0.020, 0.012, 'teal');
  } else if (code === 'C02') {
    body = box(g, 'pull-cord-panel', 0, 0, 0, 0.18, 0.21, 0.055, 'ivory');
    rod(g, 'red-pull-cord', [0, -0.10, 0.055], [0, -1.52, 0.055], 0.008, 'russet');
    cylinder(g, 'pull-handle', 0, -1.56, 0.055, 0.055, 0.095, 'russet', 16);
  } else if (code === 'C04' || code === 'C07' || code === 'C08') {
    body = box(g, 'door-indicator', 0, 0, 0, code === 'C07' ? 0.36 : 0.22, 0.14, 0.08, 'ivory');
    box(g, 'amber-lamp', 0, 0, 0.051, code === 'C07' ? 0.25 : 0.12, 0.075, 0.012, 'orange');
  } else if (code === 'I15' || code === 'I03') {
    body = box(g, 'magnetic-switch', -0.07, 0, 0, 0.11, 0.21, 0.07, 'ivory');
    box(g, 'magnetic-counterpart', 0.08, 0, 0, 0.075, 0.15, 0.06, 'stone');
  } else if (code === 'I01' || code === 'I13') {
    body = box(g, 'sleep-sensor-module', 0, 0, 0, 0.33, 0.065, 0.26, 'dark');
    box(g, 'sleep-sensor-led', 0.11, 0.04, 0.07, 0.028, 0.013, 0.028, 'teal');
  } else if (code === 'I04') {
    body = box(g, 'floor-leak-probe', 0, 0, 0, 0.17, 0.045, 0.17, 'ivory');
    cylinder(g, 'leak-probe-center', 0, 0.029, 0, 0.045, 0.018, 'teal');
  } else if (code === 'I05') {
    body = box(g, 'environment-sensor', 0, 0, 0, 0.21, 0.28, 0.06, 'ivory');
    box(g, 'environment-screen', 0, 0.025, 0.035, 0.14, 0.08, 0.012, 'teal');
  } else if (code === 'P03') {
    body = box(g, 'large-status-screen', 0, 0, 0, 2.06, 1.12, 0.10, 'dark');
    box(g, 'status-display', 0, 0, 0.060, 1.89, 0.97, 0.015, statusScreenMaterial);
  } else if (code === 'P02') {
    body = box(g, 'workstation-monitor', 0, 0, 0, 0.66, 0.44, 0.065, 'dark');
    box(g, 'workstation-ui', 0, 0, 0.04, 0.59, 0.35, 0.01, 'teal');
    rod(g, 'monitor-neck', [0, -0.22, 0], [0, -0.37, 0], 0.024, 'steel');
    box(g, 'monitor-base', 0, -0.40, 0, 0.28, 0.025, 0.19, 'steel');
  } else if (code === 'N05') {
    body = box(g, 'network-rack', 0, 0, 0, 0.82, 1.78, 0.64, 'steel');
    box(g, 'rack-front', 0, 0, 0.335, 0.70, 1.57, 0.025, 'dark');
    for (let i = 0; i < 9; i++) {
      box(g, 'rack-equipment-slot', 0, -0.67 + i * 0.165, 0.355, 0.62, 0.09, 0.012, i % 2 ? 'dark' : 'steel');
      sphere(g, 'rack-status-led', 0.23, -0.67 + i * 0.165, 0.365, 0.009, 0.009, 0.009, i % 3 ? 'teal' : 'orange');
    }
  } else if (code === 'I08') {
    body = box(g, 'body-scale', 0, 0, 0, 0.40, 0.07, 0.38, 'ivory');
    box(g, 'scale-display', 0, 0.04, -0.11, 0.12, 0.012, 0.055, 'teal');
  } else if (code === 'I17' || code === 'I07') {
    body = box(g, 'health-instrument', 0, 0, 0, 0.34, 0.22, 0.32, 'ivory');
    box(g, 'health-screen', 0, 0.12, -0.05, 0.20, 0.022, 0.12, 'teal');
    cylinder(g, 'health-control', 0.10, 0.13, 0.10, 0.027, 0.02, 'orange');
  } else if (code === 'I06') {
    body = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.023, 8, 24), MAT.teal);
    body.name = 'wristband-demo'; body.rotation.x = Math.PI / 2; g.add(body);
    cylinder(g, 'sos-button', 0, 0.024, 0, 0.038, 0.018, 'orange');
  } else if (code === 'I18') {
    body = box(g, 'location-card-demo', 0, 0, 0, 0.17, 0.038, 0.22, 'teal');
    cylinder(g, 'card-button', 0, 0.023, 0, 0.027, 0.014, 'orange');
  } else if (code === 'I09') {
    body = cylinder(g, 'accessible-kettle', 0, 0, 0, 0.16, 0.30, 'ivory');
    rod(g, 'easy-grip-handle', [0.14, 0.06, 0], [0.25, 0.13, 0], 0.026, 'steel');
    box(g, 'large-kettle-control', 0, 0.15, 0, 0.12, 0.018, 0.08, 'orange');
  } else if (code === 'P08') {
    body = box(g, 'handheld-charging-dock', 0, 0, 0, 0.55, 0.09, 0.28, 'dark');
    for (const dx of [-0.18, 0, 0.18]) box(g, 'charging-socket', dx, 0.057, 0, 0.07, 0.018, 0.18, 'teal');
  } else if (['C05', 'I16', 'N01', 'N02', 'N03', 'N06', 'N07', 'N11', 'N13', 'V02', 'V03', 'I20'].includes(code)) {
    const wide = ['N01', 'N02', 'N13', 'V02', 'N06'].includes(code);
    body = box(g, 'rack-or-service-module', 0, 0, 0, wide ? 0.59 : 0.29, 0.12, 0.31, wide ? 'steel' : 'ivory');
    for (let i = 0; i < 4; i++) sphere(g, 'module-status-port', -0.12 + i * 0.07, 0.03, 0.161, 0.012, 0.012, 0.008, i ? 'teal' : 'orange');
  } else if (code === 'P04') {
    body = box(g, 'staff-handheld', 0, 0, 0, 0.13, 0.28, 0.035, 'dark');
    box(g, 'handheld-screen', 0, 0.02, 0.023, 0.10, 0.19, 0.008, 'teal');
  } else {
    body = box(g, 'local-control-unit', 0, 0, 0, 0.35, 0.51, 0.11, 'ivory');
    for (const dx of [-0.08, 0, 0.08]) sphere(g, 'control-led', dx, 0.04, 0.067, 0.028, 0.028, 0.015, dx ? 'teal' : 'orange');
  }
  body.userData = info; pickables.push(body); devicePickables.push(body);
  // 可点击性增强：透明大热区既参与普通拾取，也参与设备优先拾取；
  // material.visible=false 只影响渲染，不影响射线命中。
  const hotspot = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ visible: false }));
  hotspot.name = 'device-hotspot'; hotspot.scale.setScalar(1.05);
  hotspot.userData = info; g.add(hotspot); pickables.push(hotspot); devicePickables.push(hotspot);
  deviceCounts[code] = (deviceCounts[code] || 0) + 1;
  deviceInstances.push({ code, pointId, x, y, z, rotationY: options.rotationY || 0, location, areaPath, object: g, info });
  return g;
}
function trimWindow(parent, x, y, z, width, height, facing = 'z') {
  const frame = facing === 'z' ? [width, height, 0.07] : [0.07, height, width];
  box(parent, 'window-frame', x, y, z, ...frame, 'steel');
  if (facing === 'z') {
    box(parent, 'window-glass', x, y, z + 0.045, width - 0.12, height - 0.12, 0.03, 'glass');
    box(parent, 'window-mullion', x, y, z + 0.07, 0.055, height - 0.1, 0.05, 'steel');
    box(parent, 'window-transom', x, y + 0.15, z + 0.07, width - 0.1, 0.045, 0.05, 'steel');
  } else {
    box(parent, 'window-glass', x + 0.045, y, z, 0.03, height - 0.12, width - 0.12, 'glass');
    box(parent, 'window-mullion', x + 0.07, y, z, 0.05, height - 0.1, 0.055, 'steel');
  }
}
function archFacade(parent, width, depth) {
  const g = new THREE.Group(); g.name = 'photo-matched-stone-arch-facade'; parent.add(g);
  const frontZ = depth / 2 - 0.16;
  const r = Math.min(1.19, width * 0.34);
  const floorY = 0.29;                 // 窑洞地板顶面：入户门从这里落地
  const spring = 2.02;                 // 横梁/门头高度，拱窗起拱线
  const height = 3.30;
  const lowerH = spring - floorY;      // 实际入户门高度约 1.73m
  const doorW = r * 0.72;
  const sideGlassW = 0.18;
  const doorLeft = -r + 0.05;
  const leafW = doorW - sideGlassW - 0.05;
  const leafX = doorLeft + sideGlassW + 0.04 + leafW / 2;
  const panelLeft = doorLeft + doorW + 0.05;
  const panelRight = r - 0.03;
  const panelW = Math.max(0.5, panelRight - panelLeft);
  const panelX = (panelLeft + panelRight) / 2;

  const wall = new THREE.Shape();
  wall.moveTo(-width / 2, 0); wall.lineTo(width / 2, 0); wall.lineTo(width / 2, height);
  wall.lineTo(-width / 2, height); wall.closePath();
  const opening = new THREE.Path();
  opening.moveTo(-r, floorY); opening.lineTo(-r, spring);
  opening.absarc(0, spring, r, Math.PI, 0, true);
  opening.lineTo(r, floorY); opening.closePath();
  wall.holes.push(opening);
  const stone = new THREE.Mesh(new THREE.ExtrudeGeometry(wall, { depth: 0.32, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.014, bevelSegments: 1 }), MAT.caveStone);
  stone.name = 'thick-cut-stone-facade'; stone.position.z = frontZ - 0.15;
  stone.castShadow = true; stone.receiveShadow = true; g.add(stone);

  // 拱券以上的深灰玻璃：从起拱线开始，不再延伸到门洞下半部。
  const glassShape = new THREE.Shape();
  glassShape.moveTo(-r + 0.045, spring);
  glassShape.absarc(0, spring, r - 0.045, Math.PI, 0, true);
  glassShape.lineTo(r - 0.045, spring); glassShape.closePath();
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(glassShape), MAT.caveGlass);
  glass.position.z = frontZ + 0.045; glass.receiveShadow = true; g.add(glass);

  const archPoints = [];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI - i * Math.PI / 24;
    archPoints.push(new THREE.Vector3(Math.cos(a) * r, spring + Math.sin(a) * r, frontZ + 0.19));
  }
  const frame = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPoints), 48, 0.052, 8, false), MAT.steel);
  frame.name = 'arched-aluminium-frame'; g.add(frame);
  for (const y of [spring, spring + 0.62]) box(g, 'window-transom', 0, y, frontZ + 0.20, r * 1.93, 0.05, 0.055, 'steel');
  for (const x of [0, -r * 0.46, r * 0.46]) {
    const yTop = spring + Math.sqrt(Math.max(0, r * r - x * x)) - 0.05;
    rod(g, 'glazing-mullion', [x, spring, frontZ + 0.20], [x, yTop, frontZ + 0.20], 0.038, 'steel');
  }

  // 入户门落地：左侧窄玻璃 + 深灰门扇，门头与横梁齐平。
  box(g, 'entrance-door-frame', doorLeft + doorW / 2, floorY + lowerH / 2, frontZ + 0.22, doorW + 0.07, lowerH + 0.06, 0.07, 'steel');
  box(g, 'entrance-side-glass', doorLeft + sideGlassW / 2, floorY + lowerH / 2, frontZ + 0.26, sideGlassW - 0.03, lowerH - 0.12, 0.022, 'caveGlass');
  box(g, 'dark-door-leaf', leafX, floorY + lowerH / 2, frontZ + 0.27, leafW, lowerH - 0.06, 0.05, 'steel');
  box(g, 'door-inset-glass', leafX, floorY + lowerH * 0.60, frontZ + 0.30, leafW * 0.68, lowerH * 0.52, 0.018, 'caveGlass');
  sphere(g, 'door-handle', leafX + leafW * 0.34, floorY + lowerH * 0.46, frontZ + 0.33, 0.032, 0.032, 0.032, 'gold');

  // 右侧实体装饰板：底部落地，顶部与横梁齐平，三枚交叠菱形。
  box(g, 'arch-lower-panel', panelX, floorY + lowerH / 2, frontZ + 0.24, panelW, lowerH, 0.09, 'ivory');
  for (const x of [panelLeft, panelRight]) rod(g, 'lower-panel-frame', [x, floorY, frontZ + 0.30], [x, spring, frontZ + 0.30], 0.024, 'steel');
  for (const y of [floorY, spring]) rod(g, 'lower-panel-frame', [panelLeft, y, frontZ + 0.30], [panelRight, y, frontZ + 0.30], 0.024, 'steel');
  const motifY = floorY + lowerH * 0.50;
  for (const ox of [-0.30, 0, 0.30]) {
    const cx = panelX + ox, hw = 0.36, hh = 0.23, z = frontZ + 0.30;
    rod(g, 'diamond-motif', [cx - hw, motifY, z], [cx, motifY + hh, z], 0.012, 'grout');
    rod(g, 'diamond-motif', [cx, motifY + hh, z], [cx + hw, motifY, z], 0.012, 'grout');
    rod(g, 'diamond-motif', [cx + hw, motifY, z], [cx, motifY - hh, z], 0.012, 'grout');
    rod(g, 'diamond-motif', [cx, motifY - hh, z], [cx - hw, motifY, z], 0.012, 'grout');
  }

  // 分块石拱券，外缘收窄避免顶到檐口。
  for (let i = 0; i < 11; i++) {
    const a0 = Math.PI - i * Math.PI / 11, a1 = Math.PI - (i + 1) * Math.PI / 11;
    const block = new THREE.Shape();
    for (const [index, radius] of [[0, r + 0.055], [1, r + 0.055], [1, r + 0.20], [0, r + 0.20]]) {
      const a = index ? a1 : a0;
      const x = Math.cos(a) * radius, y = spring + Math.sin(a) * radius;
      if (index === 0 && radius === r + 0.055) block.moveTo(x, y); else block.lineTo(x, y);
    }
    block.closePath();
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(block, { depth: 0.065, bevelEnabled: false }), i % 2 ? MAT.stone : MAT.caveStone);
    mesh.position.z = frontZ + 0.18; mesh.castShadow = true; g.add(mesh);
  }
  box(g, 'raised-stone-plinth', 0, 0.16, frontZ + 0.28, width, 0.29, 0.48, 'stone');
  return g;
}

// ===== 园区网络中枢：3# 消防控制室／监控室（总机房 + 运营商主干网总入口）=====
// 用场景装饰建模，不计入 V1.3 一期 295 件设备（addDevice 核数不受影响）。
function buildNetworkHub(rg) {
  const hub = new THREE.Group(); hub.name = '园区网络中枢-运营商主干入口'; rg.add(hub);
  const hubInfo = (title, desc) => meta(title, desc, '网络中枢设备', '示意模型', 'CORE', 'NETWORK HUB');
  const F = 0.24; // 地板顶面
  // 三台 42U 主设备机柜（核心交换 / 服务器 / 存储），靠房间内侧排列
  const racks = [
    { x: -3.6, label: '核心交换', color: 'steel' },
    { x: -2.1, label: '服务器', color: 'dark' },
    { x: -0.6, label: '存储备份', color: 'steel' },
  ];
  for (const r of racks) {
    const m = box(hub, 'hub-rack', r.x, F + 1.0, -1.02, 1.35, 2.0, 0.72, r.color,
      hubInfo(`${r.label}机柜`, `总机房 ${r.label}机柜示意。运营商主干入户后经此分发至全园区；具体型号、U 位与端口以深化设计为准。`), true);
    m.name = `hub-rack-${r.label}`;
    box(hub, 'hub-rack-front', r.x, F + 1.0, -0.64, 1.20, 1.82, 0.03, 'dark');
    // 机柜内设备横条 + 状态灯
    for (let i = 0; i < 8; i++) {
      const yy = F + 0.22 + i * 0.21;
      box(hub, 'hub-rack-unit', r.x, yy, -0.61, 1.06, 0.13, 0.02, i % 3 ? 'steel' : 'teal');
      sphere(hub, 'hub-rack-led', r.x + 0.48, yy, -0.59, 0.018, 0.018, 0.012, i % 4 ? 'teal' : 'orange');
    }
  }
  // ODF 光纤配线架（运营商主干光缆终接），装在第一台机柜上方
  box(hub, 'hub-odf', -3.6, F + 2.16, -1.02, 1.24, 0.30, 0.55, 'ivory',
    hubInfo('ODF 光纤配线架', '运营商主干光缆在此终接、熔接与配线，是全园区光纤链路的总入口。纤芯数量与跳纤方式待运营商深化。'), true);
  for (let i = 0; i < 8; i++) {
    sphere(hub, 'hub-odf-port', -4.08 + i * 0.135, F + 2.16, -0.73, 0.026, 0.026, 0.012, i % 2 ? 'teal' : 'orange');
  }
  // 运营商入户光缆：从外墙接入 ODF 的橙色主干管 + 标识
  const trunk = rod(hub, 'carrier-trunk-cable', [-5.0, F + 2.5, -1.35], [-3.6, F + 2.16, -0.78], 0.055, 'orange');
  trunk.userData = hubInfo('运营商主干光缆入户', '运营商主干网由园区外部管道引入本总机房，经 ODF 终接后分发。入户路由与管孔以运营商图纸为准。'); pickables.push(trunk);
  box(hub, 'carrier-entry-label', -4.75, F + 2.72, -1.30, 0.55, 0.26, 0.04, 'orange',
    hubInfo('主干入口标识', '运营商主干网总入口标识牌（示意）。'), true);
  // 防火墙 + 出口路由（柜间小设备）
  box(hub, 'hub-firewall', 0.55, F + 0.55, -1.02, 0.62, 0.42, 0.55, 'steel',
    hubInfo('边界防火墙／出口路由', '园区网络出口安全边界示意。实际设备型号、策略与带宽以深化设计为准。'), true);
  for (let i = 0; i < 4; i++) sphere(hub, 'hub-fw-port', 0.34 + i * 0.14, F + 0.55, -0.72, 0.022, 0.022, 0.012, 'teal');
  // UPS 后备电源柜
  box(hub, 'hub-ups', 2.05, F + 0.85, -1.05, 0.88, 1.70, 0.68, 'ivory',
    hubInfo('UPS 后备电源', '总机房 UPS 及电池柜示意，保障核心网络与监控不间断运行。容量与后备时长待专项设计。'), true);
  box(hub, 'hub-ups-panel', 2.05, F + 1.25, -0.69, 0.55, 0.36, 0.02, 'teal');
  // 理线架 / 配线区
  box(hub, 'hub-patch-panel', 1.25, F + 1.55, -1.10, 0.90, 0.26, 0.20, 'dark',
    hubInfo('弱电配线区', '总机房配线架与理线区示意，向各区弱电机柜辐射布线。'), true);
  // 机房标识地台（醒目但不喧宾夺主）
  box(hub, 'hub-floor-mark', -0.9, F + 0.012, -1.0, 8.9, 0.024, 1.85, 'teal',
    hubInfo('园区网络中枢', '3# 监控室即园区总机房：运营商主干网总入口、核心交换与全园区弱电汇聚点。'), true);
  tag('园区网络中枢', -3.6, 4.35, -1.0, '运营商主干入口 · 示意', 4.6);
  return hub;
}

// The courtyard is concrete in the site photos. The left side stays open as a passage.
box(layers.landscape, 'site-base', 0, -0.34, 2, 79, 0.6, 91, 'earth');
box(layers.landscape, 'courtyard-concrete', 0, -0.015, 1, 69.5, 0.10, 79, 'concrete');
for (let x = -33; x <= 33; x += 5.4) box(layers.landscape, 'paving-joint', x, 0.042, 1, 0.014, 0.005, 78, 'grout');
for (let z = -37; z <= 39; z += 5.1) box(layers.landscape, 'paving-joint', 0, 0.043, z, 69, 0.005, 0.014, 'grout');
const stainMaterial = new THREE.MeshBasicMaterial({ color: '#5b564b', transparent: true, opacity: 0.065, depthWrite: false, side: THREE.DoubleSide });
for (let i = 0; i < 19; i++) {
  const px = Math.sin(i * 13.79) * 27, pz = Math.cos(i * 7.43) * 29;
  const stain = new THREE.Mesh(new THREE.CircleGeometry(0.32 + (i % 4) * 0.19, 24), stainMaterial);
  stain.rotation.x = -Math.PI / 2; stain.scale.y = 1.25 + (i % 3) * 0.32;
  stain.position.set(px, 0.053 + i * 0.0001, pz); layers.landscape.add(stain);
}
box(layers.landscape, 'west-clear-passage', -22.2, 0.054, 1, 4.2, 0.018, 53, 'stone');
for (const [x, z] of [[-4, 19], [7, 16], [-15, 24], [24, 13]]) {
  cylinder(layers.landscape, 'manhole', x, 0.055, z, 0.46, 0.055, 'steel', 32);
  cylinder(layers.landscape, 'manhole-inner', x, 0.09, z, 0.36, 0.018, 'dark', 32);
}
for (const [x, z] of [[-6, 19], [11, 21]]) {
  box(layers.landscape, 'drain', x, 0.09, z, 1.4, 0.04, 0.44, 'steel');
  for (let i = -5; i <= 5; i++) box(layers.landscape, 'drain-slot', x + i * 0.11, 0.115, z, 0.045, 0.012, 0.39, 'dark');
}
function lamp(x, z) {
  cylinder(layers.landscape, 'solar-lamp-post', x, 2.9, z, 0.075, 5.8, 'stone', 10);
  rod(layers.landscape, 'lamp-arm', [x, 5.4, z], [x + 0.8, 5.72, z], 0.065, 'steel');
  box(layers.landscape, 'lamp-head', x + 0.85, 5.66, z, 0.75, 0.14, 0.31, 'ivory');
  box(layers.landscape, 'solar-panel', x - 0.18, 5.96, z, 0.85, 0.09, 0.63, 'dark');
}
for (const [x, z] of [[-26, -20], [-21, 21], [21, 20], [25, -20], [-26, 6]]) lamp(x, z);
function leaflessTree(x, z, scale = 1) {
  cylinder(layers.landscape, 'tree-trunk', x, 0.95 * scale, z, 0.11 * scale, 1.9 * scale, 'timber', 9);
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7;
    rod(layers.landscape, 'winter-branch', [x, 1.72 * scale, z], [x + Math.cos(a) * 0.72 * scale, 2.85 * scale, z + Math.sin(a) * 0.58 * scale], 0.03 * scale, 'timber');
  }
}
for (const [x, z] of [[-32, -17], [-31, 13], [34, 24], [-29, 28]]) leaflessTree(x, z, 0.95);
function hillY(x, z) {
  const t = Math.max(0, (-z - 42) / 53);
  return 0.2 + t * 11.2 + Math.sin(x * 0.085) * (1.5 + t * 1.7) + Math.cos(x * 0.21 + z * 0.08) * 0.72;
}
function winterHills() {
  const nx = 44, nz = 16, vertices = [], colors = [], indices = [];
  for (let iz = 0; iz <= nz; iz++) for (let ix = 0; ix <= nx; ix++) {
    const x = -90 + ix * 180 / nx, z = -42 - iz * 58 / nz;
    vertices.push(x, hillY(x, z), z);
    const variation = 0.93 + 0.065 * Math.sin(ix * 11.3 + iz * 9.8);
    colors.push(0.56 * variation, 0.50 * variation, 0.40 * variation);
  }
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const a = iz * (nx + 1) + ix, b = a + 1, c = a + nx + 1, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  mesh.receiveShadow = true; mesh.name = 'distant-winter-hill'; layers.landscape.add(mesh);
  for (let i = 0; i < 36; i++) {
    const x = -79 + i * 4.5, z = -66 - (i % 4) * 4.2, y = hillY(x, z);
    rod(layers.landscape, 'distant-winter-tree', [x, y, z], [x, y + 1.6 + (i % 3) * 0.47, z], 0.055, 'dark');
    for (let k = 0; k < 3; k++) {
      const branchY = y + 1.0 + k * 0.34;
      rod(layers.landscape, 'distant-winter-branch', [x, branchY, z], [x + (k % 2 ? -0.4 : 0.4), branchY + 0.55, z + 0.16 * k], 0.018, 'dark');
    }
  }
}
winterHills();
function bed(parent, x, z, width = 0.88, length = 1.96) {
  box(parent, 'bed-frame', x, 0.47, z, width + 0.10, 0.22, length + 0.10, 'steel');
  box(parent, 'mattress', x, 0.64, z, width, 0.18, length, 'ivory');
  box(parent, 'folded-warm-duvet', x, 0.748, z + length * 0.21, width * 0.90, 0.065, length * 0.47, 'sage');
  box(parent, 'pillow', x, 0.76, z - length * 0.33, width * 0.67, 0.10, 0.30, 'paleGlass');
  box(parent, 'headboard', x, 0.84, z - length * 0.52, width + 0.12, 0.82, 0.10, 'lightWood');
  box(parent, 'footboard', x, 0.64, z + length * 0.52, width + 0.1, 0.43, 0.06, 'lightWood');
  for (const side of [-1, 1]) {
    const railX = x + side * (width / 2 + 0.052);
    rod(parent, 'care-bed-side-rail', [railX, 0.88, z - length * 0.11], [railX, 0.88, z + length * 0.28], 0.018, 'steel');
    for (const dz of [-length * 0.11, length * 0.28]) rod(parent, 'care-bed-rail-post', [railX, 0.54, z + dz], [railX, 0.88, z + dz], 0.016, 'steel');
  }
  for (const dx of [-width * 0.38, width * 0.38]) for (const dz of [-length * 0.42, length * 0.42]) {
    box(parent, 'bed-foot', x + dx, 0.22, z + dz, 0.055, 0.44, 0.055, 'steel');
  }
}
function table(parent, x, z, w = 1.25, d = 0.78, height = 0.74) {
  box(parent, 'table-top', x, height, z, w, 0.10, d, 'lightWood');
  for (const dx of [-w * 0.39, w * 0.39]) for (const dz of [-d * 0.37, d * 0.37]) box(parent, 'table-leg', x + dx, height / 2, z + dz, 0.07, height, 0.07, 'timber');
}
function chair(parent, x, z, turn = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = turn; parent.add(g);
  box(g, 'chair-seat', 0, 0.48, 0, 0.55, 0.13, 0.53, 'sage');
  // Local +Z is the seated person's forward direction; the back must be at -Z.
  box(g, 'chair-back', 0, 0.83, -0.25, 0.54, 0.63, 0.10, 'sage');
  for (const dx of [-0.2, 0.2]) for (const dz of [-0.2, 0.2]) box(g, 'chair-leg', dx, 0.22, dz, 0.05, 0.44, 0.05, 'timber');
  for (const dx of [-0.29, 0.29]) box(g, 'chair-arm', dx, 0.68, 0, 0.065, 0.09, 0.46, 'lightWood');
  return g;
}
const tableFacingSeats = [];
function chairFacing(parent, x, z, tableX, tableZ) {
  const turn = Math.atan2(tableX - x, tableZ - z);
  const g = chair(parent, x, z, turn);
  g.name = 'chair-facing-table';
  tableFacingSeats.push({ object: g, parent, tableX, tableZ, seatName: 'chair-seat', backName: 'chair-back' });
  return g;
}
function sofa(parent, x, z, turn = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = turn; parent.add(g);
  box(g, 'sofa-base', 0, 0.43, 0, 1.9, 0.50, 0.87, 'sage');
  box(g, 'sofa-back', 0, 0.87, 0.36, 1.9, 0.65, 0.16, 'sage');
  for (const px of [-0.48, 0.48]) box(g, 'sofa-cushion', px, 0.71, -0.04, 0.82, 0.15, 0.67, 'ivory');
  for (const px of [-0.91, 0.91]) box(g, 'sofa-arm', px, 0.71, 0.01, 0.17, 0.58, 0.92, 'sage');
  return g;
}
function sofaFacing(parent, x, z, tableX, tableZ) {
  // The sofa's back remains at local +Z, so its forward vector is local -Z.
  const g = sofa(parent, x, z, Math.atan2(x - tableX, z - tableZ));
  g.name = 'sofa-facing-table';
  tableFacingSeats.push({ object: g, parent, tableX, tableZ, seatName: 'sofa-base', backName: 'sofa-back' });
  return g;
}
function cabinet(parent, x, z, w = 1.5, h = 1.7) {
  box(parent, 'cabinet-body', x, h / 2, z, w, h, 0.42, 'timber');
  for (let i = 1; i <= 3; i++) box(parent, 'cabinet-shelf', x, i * h / 4, z - 0.23, w - 0.10, 0.055, 0.07, 'lightWood');
}
const wheelchairHolders = [];
let wheelchairAssetState = 'loading';
function wheelchair(parent, x, z) {
  const holder = new THREE.Group();
  holder.name = 'wheelchair-licensed-model';
  holder.position.set(x, 0, z);
  parent.add(holder);
  wheelchairHolders.push(holder);
  const placeholder = new THREE.Group();
  placeholder.name = 'wheelchair-placeholder';
  holder.add(placeholder);
  for (const dx of [-0.38, 0.38]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.045, 8, 24), MAT.dark);
    wheel.position.set(dx, 0.45, 0); wheel.rotation.y = Math.PI / 2; placeholder.add(wheel);
    cylinder(placeholder, 'wheelchair-hub', dx, 0.45, 0, 0.085, 0.10, 'steel');
  }
  box(placeholder, 'wheelchair-seat', 0, 0.68, 0, 0.72, 0.10, 0.62, 'teal');
  box(placeholder, 'wheelchair-back', 0, 1.03, 0.29, 0.72, 0.68, 0.10, 'teal');
  rod(placeholder, 'wheelchair-handle', [-0.3, 1.32, 0.31], [-0.3, 1.52, 0.49], 0.035, 'steel');
  rod(placeholder, 'wheelchair-handle', [0.3, 1.32, 0.31], [0.3, 1.52, 0.49], 0.035, 'steel');
  return holder;
}
function person(x, z, role = 'elder') {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.userData.baseY = 0; layers.people.add(g);
  sphere(g, 'head', 0, 1.66, 0, 0.25, 0.28, 0.24, 'skin');
  sphere(g, 'hair', 0, 1.84, 0.04, 0.26, 0.10, 0.24, role === 'elder' ? 'stone' : 'dark');
  const clothing = role === 'nurse' ? 'teal' : role === 'staff' ? 'blue' : 'sage';
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.63, 5, 9), MAT[clothing]);
  torso.position.set(0, 1.03, 0); torso.castShadow = true; g.add(torso);
  for (const s of [-1, 1]) {
    rod(g, 'arm', [s * 0.27, 1.28, 0], [s * 0.41, 0.83, -0.04], 0.085, clothing);
    rod(g, 'hand', [s * 0.41, 0.84, -0.04], [s * 0.42, 0.72, -0.09], 0.068, 'skin');
    rod(g, 'leg', [s * 0.13, 0.72, 0], [s * 0.15, 0.13, 0.04], 0.10, 'dark');
    box(g, 'shoe', s * 0.15, 0.08, -0.08, 0.22, 0.13, 0.35, 'dark');
  }
  if (role === 'nurse') box(g, 'nurse-badge', 0.15, 1.18, -0.265, 0.15, 0.17, 0.025, 'ivory');
  if (role === 'elder') rod(g, 'cane', [0.45, 0.81, -0.08], [0.55, 0.04, -0.10], 0.023, 'timber');
  return g;
}
function roomFloor(group, room, x, z, width, depth, kind, parentData) {
  const tint = kind === 'care' ? '#b8d1dc' : kind === 'day' ? '#d0dbd0' : '#eedfc6';
  const material = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.89, transparent: true, opacity: 0.88 });
  const m = box(group, `${room.id}-floor`, x, 0.19, z, width - 0.17, 0.035, depth - 0.17, material, {
    ...meta(`${room.id} · ${room.name}`, `${room.name}，${room.beds ? `${room.beds} 床。` : ''}${room.status}。`, kind === 'care' ? '照护居室' : '公共服务房间', room.area ? `${room.area}㎡` : '尺寸待复核', room.id, parentData),
    roomId: room.id, beds: room.beds,
  }, true);
  return m;
}
function makeWing(key, spec, rooms) {
  const g = new THREE.Group(); g.name = key; g.position.set(spec.x, 0, spec.z); layers.buildings.add(g);
  const w = spec.width, d = spec.depth, pitch = d / rooms.length, h = 3.55;
  const doorSide = key === '3# 平房' ? 1 : -1; // 3# faces the hall after the user-confirmed bathroom reversal.
  const data = meta(key, `${rooms.length} 个沿纵向分隔的图示空间。建筑面积 ${spec.area}㎡，宽 10.10 米，纵向 25.60 米。`, '大厅两侧平房', `${spec.area}㎡`, key.slice(0, 2), 'PLAN WING');
  box(g, 'floor-slab', 0, 0.12, 0, w, 0.24, d, 'stone', data, true);
  // Entrance side is opposite the bathroom strip in 3#; 2# still opens west.
  for (let i = 0; i < rooms.length; i++) {
    const centerZ = -d / 2 + pitch * (i + 0.5), doorW = 0.96, halfSolid = (pitch - doorW) / 2;
    const faceX = doorSide * (w / 2 - 0.12);
    for (const s of [-1, 1]) box(g, 'entrance-wall', faceX, h / 2, centerZ + s * (doorW / 2 + halfSolid / 2), 0.24, h, halfSolid, 'plaster');
    box(g, 'door-lintel', faceX, 2.82, centerZ, 0.24, 1.45, doorW, 'plaster');
    // 门接地：地板顶面 y=0.24，门框/门扇底部对齐该高度（原来埋入地板导致视觉悬空）
    box(g, 'door-frame', doorSide * (w / 2 + 0.04), 0.24 + 2.14 / 2, centerZ, 0.08, 2.14, doorW, 'steel');
    box(g, 'door-leaf', doorSide * (w / 2 + 0.10), 0.24 + 2.00 / 2, centerZ + 0.12, 0.055, 2.00, doorW * 0.72, 'lightWood');
    const rg = new THREE.Group(); rg.name = rooms[i].id; rg.position.set(0, 0, centerZ); g.add(rg);
    roomFloor(rg, rooms[i], 0, 0, w, pitch, key === '3# 平房' ? 'care' : 'day', 'PLAN ROOM');
    if (key === '3# 平房') {
      if (i === 0) {
        // 监控室即园区总机房：强化运营商主干入口与网络中枢仿真
        buildNetworkHub(rg);
        table(rg, -0.2, 0, 2.1, 0.95); chair(rg, 0.8, 0.9, Math.PI);
        for (let k = -1; k <= 1; k++) box(rg, 'monitor-screen', 2.5, 1.7, k * 0.74, 0.08, 0.48, 0.58, 'dark');
        cabinet(rg, 3.8, 0, 1.1, 1.9);
        addDevice('P02', 'A13-P02', spec.x + 0.45, 1.52, centerZ - 0.58, '3# 消防控制室／监控室值班终端');
        addDevice('P04', 'A13-P04', spec.x - 0.62, 1.06, centerZ + 0.43, '3# 值班人员手持终端');
      } else {
        for (const placement of wing3Beds()) {
          bed(rg, placement.x, placement.z, placement.width, placement.length);
          addDevice('C01', `${rooms[i].id}-B0${placement.index + 1}-C01`, spec.x + placement.x, 1.19, centerZ - pitch / 2 + 0.14, `${rooms[i].id} 床位 ${placement.index + 1} 的床头呼叫`);
          addDevice('I18', `${rooms[i].id}-B0${placement.index + 1}-I18`, spec.x + placement.x + 0.34, 0.82, centerZ + 0.86, `${rooms[i].id} 失能老人定位卡配发示意；卡随人使用`);
        }
        const bath = wing3Bathroom(w, pitch);
        const partitionRun = (bath.depth - 0.88) / 2;
        for (const side of [-1, 1]) box(rg, 'outer-side-ensuite-partition', bath.x + bath.width / 2, 1.35, side * (0.44 + partitionRun / 2), 0.12, 2.7, partitionRun, 'plaster');
        box(rg, 'ensuite-door-header', bath.x + bath.width / 2, 2.45, 0, 0.12, 0.5, 0.88, 'plaster');
        cylinder(rg, 'ensuite-washbasin', bath.x, 0.79, -0.58, 0.22, 0.12, 'ivory');
        box(rg, 'ensuite-toilet', bath.x, 0.50, 0.74, 0.42, 0.50, 0.58, 'ivory');
        box(rg, 'ensuite-cabinet', bath.x, 0.55, 0.54, 0.61, 0.78, 0.59, 'ivory');
        for (const bx of [-0.55, 1.75, 3.90]) box(rg, 'bedside-cabinet', bx, 0.48, 1.20, 0.38, 0.62, 0.38, 'lightWood');
        // 拉绳贴卫浴西外墙内表面（x=spec.x-4.81），面板朝 +X，不再悬在卫浴中央。
        addDevice('C02', `${rooms[i].id}-W-C02`, spec.x - 4.76, 1.90, centerZ - 0.45, `${rooms[i].id} 卫浴西墙拉绳`, { rotationY: Math.PI / 2 });
        addDevice('C04', `${rooms[i].id}-D-C04`, spec.x + 5.12, 2.48, centerZ + 0.65, `${rooms[i].id} 大厅侧门口呼叫指示灯`);
      }
    } else if (i < 2) {
      for (const bx of [-3.4, -1.7, 0, 1.7, 3.4]) bed(rg, bx, 0.1, 0.74, 1.92);
      cabinet(rg, 4.2, -1.1, 0.9, 1.25);
    } else if (i === 2) {
      table(rg, -1.8, 0, 1.3, 1.0); chair(rg, -1.8, 1.0, Math.PI); chair(rg, -1.8, -1.0);
      table(rg, 2.2, 0, 1.8, 0.86); chair(rg, 2.2, 1.02, Math.PI); cabinet(rg, 4.1, -1, 1.0);
    } else if (i === 3) {
      sofaFacing(rg, -2.6, 0, -0.8, 0); sofaFacing(rg, 1.0, 0, -0.8, 0); table(rg, -0.8, 0, 1.1, 0.7);
      box(rg, 'washroom-partition', 3.5, 1.3, 0, 0.10, 2.6, pitch - 0.25, 'plaster');
      box(rg, 'washroom-cubicle-divider', 4.24, 1.30, 0, 1.38, 2.6, 0.10, 'plaster');
      for (const [k, dz] of [-0.85, 0.85].entries()) {
        cylinder(rg, 'accessible-wash-basin', 4.28, 0.78, dz, 0.23, 0.10, 'ivory');
        addDevice('C02', `A09-C02-${k + 1}`, spec.x + 4.75, 1.89, centerZ + dz, `2# 无障碍卫生间 ${k + 1} 拉绳；候选隔间`);
      }
    } else if (i === 4) {
      // V1.3 A08 nursing hub: a warm counter, large status screen and local equipment.
      box(rg, 'nursing-counter-front', -1.62, 0.76, 0.48, 4.7, 1.38, 0.74, 'lightWood');
      box(rg, 'nursing-counter-top', -1.62, 1.49, 0.48, 4.94, 0.10, 0.88, 'ivory');
      for (const bx of [-2.75, -0.55]) chair(rg, bx, 1.50, Math.PI);
      cabinet(rg, 3.92, -0.96, 1.45, 1.55);
      addDevice('P03', 'A08-P03', spec.x + 0.8, 2.30, centerZ - pitch * 0.46, '2# 护理站墙面状态屏');
      addDevice('P02', 'A08-P02', spec.x - 2.15, 1.87, centerZ + 0.48, '2# 护理站工作终端');
      addDevice('C06', 'A08-C06', spec.x - 0.62, 1.64, centerZ + 0.48, '2# 护理站本地呼叫主机');
      addDevice('N05', 'A08-N05', spec.x + 4.0, 0.90, centerZ - 0.98, '2# 护理站核心弱电机柜');
      // 门磁贴柜门：机柜正面朝 +Z（rack-front 在 z+0.335），顶 y=1.79。
      addDevice('I15', 'A08-I15', spec.x + 4.28, 1.46, centerZ - 0.98 + 0.37, '护理站核心机柜门磁');
      // 药柜 cabinet(3.92,-0.96,1.45,1.55)：门朝 -Z，右门边 x=spec.x+4.645。
      addDevice('I15', 'A19-I15', spec.x + 4.45, 1.30, centerZ - 0.96 - 0.23, '护理站药柜门磁', { rotationY: Math.PI });
      addDevice('I17', 'A08-I17', spec.x + 1.55, 0.96, centerZ + 0.47, '护理站四合一健康检测仪');
      addDevice('I07', 'A08-I07', spec.x + 2.10, 0.95, centerZ + 0.47, '护理站臂式血压计');
      addDevice('I08', 'A08-I08', spec.x + 2.65, 0.31, centerZ + 0.60, '护理站智能体脂秤');
      for (let k = 0; k < 2; k++) {
        addDevice('I18', `A08-I18-SPARE-${k + 1}`, spec.x + 2.9 + k * 0.25, 1.18, centerZ - 0.16, '护理站备用 BLE 定位卡');
        addDevice('P04', `A08-P04-${k + 1}`, spec.x - 1.18 + k * 0.31, 1.62, centerZ + 0.45, '护理站工作人员手持终端');
      }
    } else if (i === 5) {
      bed(rg, -2.9, 0, 1.15, 2.05); bed(rg, 0, 0, 1.15, 2.05);
      table(rg, 2.75, 0, 1.7, 0.78); cabinet(rg, 4.2, 0, 0.9);
    } else {
      table(rg, -2.3, 0, 2.0, 0.9); chair(rg, -2.3, 1.0, Math.PI);
      box(rg, 'rehab-bed-frame', 1.6, 0.65, 0, 2.2, 0.23, 0.92, 'steel');
      box(rg, 'rehab-mattress', 1.6, 0.84, 0, 2.1, 0.17, 0.84, 'ivory');
    }
    tag(rooms[i].id.replace('C-', ''), spec.x, 4.45, centerZ, '', 2.85);
  }
  box(g, key === '3# 平房' ? 'west-outer-wall' : 'east-outer-wall', -doorSide * (w / 2 - 0.12), h / 2, 0, 0.24, h, d, 'plaster');
  box(g, 'front-wall', 0, h / 2, -d / 2 + 0.12, w, h, 0.24, 'plaster');
  box(g, 'rear-wall', 0, h / 2, d / 2 - 0.12, w, h, 0.24, 'plaster');
  for (const y of [0.94, 1.10, 3.03]) {
    box(g, 'photographed-wall-line', w / 2 + 0.018, y, 0, 0.021, 0.022, d, 'grout');
    box(g, 'photographed-wall-line', 0, y, -d / 2 - 0.018, w, 0.022, 0.021, 'grout');
    box(g, 'photographed-wall-line', 0, y, d / 2 + 0.018, w, 0.022, 0.021, 'grout');
  }
  for (let i = 1; i < rooms.length; i++) box(g, 'room-partition', 0, 1.6, -d / 2 + i * pitch, w - 0.22, 3.2, 0.16, 'plaster');
  for (let i = 0; i < rooms.length; i++) {
    const z = -d / 2 + pitch * (i + 0.5);
    trimWindow(g, -doorSide * (w / 2 + 0.04), 1.85, z, 1.18, 1.25, 'x');
  }
  roofSlab(key, spec.x, spec.z, w, d, 3.80, 0.22);
  tag(key, spec.x, 5.8, 0, `10.10 × 25.60 m  ·  ${spec.area}㎡`, 7.1);
  return g;
}
makeWing('3# 平房', PLAN.wing3, WING3_ROOMS);
makeWing('2# 平房', PLAN.wing2, WING2_ROOMS);

function makeHall() {
  const p = PLAN.hall, w = p.width, d = p.depth, h = 4.45;
  const g = new THREE.Group(); g.name = '中央大厅'; layers.buildings.add(g);
  const data = meta('中央大厅', `横向 15.05 米，面积 434.54㎡。模型纵向 ${d.toFixed(2)} 米由面积与宽度推算，实际墙线长度待现场测绘。`, '公共活动空间', '434.54㎡', 'HALL', 'CENTRAL HALL');
  box(g, 'hall-floor', 0, 0.14, 0, w, 0.28, d, 'stone', data, true);
  for (const side of [-1, 1]) {
    const z = side * d / 2;
    box(g, 'hall-entry-left', -4.55, 2.0, z, 5.9, 4.0, 0.15, 'paleGlass');
    box(g, 'hall-entry-right', 4.55, 2.0, z, 5.9, 4.0, 0.15, 'paleGlass');
    box(g, 'entry-header', 0, 3.65, z, 2.45, 0.7, 0.16, 'steel');
    box(g, 'entry-frame', -1.16, 1.75, z, 0.09, 3.5, 0.15, 'steel');
    box(g, 'entry-frame', 1.16, 1.75, z, 0.09, 3.5, 0.15, 'steel');
    for (const x of [-7.3, 7.3]) box(g, 'hall-entry-column', x, 2.25, z, 0.18, h, 0.18, 'steel');
  }
  for (let z = -d / 2 + 1.2; z <= d / 2 - 1; z += 3.65) {
    for (const x of [-w / 2 + 0.18, w / 2 - 0.18]) {
      box(g, 'hall-steel-column', x, h / 2, z, 0.19, h, 0.19, 'steel');
      box(g, 'hall-column-base', x, 0.18, z, 0.36, 0.36, 0.36, 'stone');
    }
  }
  const roof = new THREE.Group(); roof.name = 'central-hall-roof'; layers.roofs.add(roof); roofObjects.push(roof);
  for (const s of [-1, 1]) {
    const panel = box(roof, 'steel-canopy-panel', s * w / 4, 5.05, 0, w / 2 + 0.26, 0.18, d + 0.42, 'roof');
    panel.rotation.z = s === -1 ? 0.10 : -0.10;
    for (let z = -d / 2; z <= d / 2; z += 3.6) {
      rod(roof, 'canopy-rafter', [s * w / 2, 4.68, z], [0, 5.4, z], 0.075, 'steel');
    }
  }
  for (let z = -d / 2; z <= d / 2; z += 2.9) box(roof, 'canopy-transverse-purlin', 0, 5.43, z, w + 0.3, 0.10, 0.08, 'steel');
  tag('中央大厅', 0, 6.9, 0, '15.05 m 宽  ·  434.54㎡', 7.2);
  return g;
}
makeHall();
function makeCave(room, x, z, width, depth, east = false) {
  const g = new THREE.Group(); g.name = room.id; g.position.set(x, 0, z);
  if (east) g.rotation.y = -Math.PI / 2;
  layers.buildings.add(g);
  const h = 3.25;
  const data = meta(`${room.id} · ${room.name}`, `${room.beds} 床。${room.status}。`, '窑洞居室', '单间尺寸待测绘', room.id, east ? 'EAST CAVE ROOM' : 'NORTH CAVE ROOM');
  box(g, 'cave-floor', 0, 0.16, 0, width, 0.26, depth, 'stone', data, true);
  box(g, 'cave-rear-wall', 0, h / 2, -depth / 2 + 0.17, width, h, 0.34, 'plaster');
  for (const side of [-1, 1]) box(g, 'cave-side-wall', side * (width / 2 - 0.14), h / 2, 0, 0.28, h, depth, 'plaster');
  archFacade(g, width, depth);
  // Both north and east double rooms show beds across the cave width, one
  // behind the other. The bathroom occupies the far end away from the arch.
  const worldAt = (lx, lz) => east ? [x - lz, z + lx] : [x + lx, z + lz];
  for (const placement of caveBeds(room)) {
    const bedGroup = new THREE.Group(); bedGroup.position.set(placement.x, 0, placement.z); bedGroup.rotation.y = placement.rotationY; g.add(bedGroup);
    bed(bedGroup, 0, 0, placement.width, placement.length);
    const [callX, callZ] = worldAt(width / 2 - 0.32, placement.z);
    addDevice('C01', `${room.id}-B0${placement.index + 1}-C01`, callX, 1.18, callZ, `${room.id} 床位 ${placement.index + 1} 的床头呼叫`, { rotationY: east ? Math.PI : -Math.PI / 2 });
    if (room.id.startsWith('C-N') && Number(room.id.slice(-2)) >= 9) {
      const [sensorX, sensorZ] = worldAt(placement.x, placement.z);
      addDevice('I01', `${room.id}-B0${placement.index + 1}-I01`, sensorX, 0.24, sensorZ, `${room.id} 失智样板床床下睡眠监测`);
      const [wearX, wearZ] = worldAt(placement.x - 0.20, placement.z + 0.16);
      addDevice('I06', `${room.id}-B0${placement.index + 1}-I06`, wearX, 0.82, wearZ, `${room.id} 样板对象随身配发的 SOS 手环演示`);
    }
  }
  cabinet(g, -width * 0.30, -1.52, 0.84, 1.18);
  // Pale fine-stone wall, continuous handrail and a warm bedside sconce from
  // the photographed/effect-image material language; no flat photo projection.
  box(g, 'care-room-wall-handrail', -width / 2 + 0.15, 0.87, 0.74, 0.07, 0.085, depth - 2.45, 'lightWood');
  box(g, 'bedside-sconce-back', -width / 2 + 0.18, 1.82, -1.28, 0.08, 0.28, 0.32, 'gold');
  sphere(g, 'warm-bedside-sconce', -width / 2 + 0.29, 1.83, -1.28, 0.10, 0.12, 0.13, 'ivory');
  const bath = caveBathroom(width, depth), bathFront = bath.z + bath.depth / 2;
  const doorX = 0.45, doorW = 0.88;
  const leftEnd = -width / 2 + 0.15, rightEnd = width / 2 - 0.15;
  // 隔断接地：cave 地板顶面 y=0.29
  box(g, 'cave-bath-partition-left', (leftEnd + doorX - doorW / 2) / 2, 0.29 + 2.6 / 2, bathFront, doorX - doorW / 2 - leftEnd, 2.6, 0.11, 'plaster');
  box(g, 'cave-bath-partition-right', (rightEnd + doorX + doorW / 2) / 2, 0.29 + 2.6 / 2, bathFront, rightEnd - doorX - doorW / 2, 2.6, 0.11, 'plaster');
  box(g, 'cave-bath-door-lintel', doorX, 2.43, bathFront, doorW, 0.34, 0.11, 'plaster');
  cylinder(g, 'cave-sink', -0.62, 0.82, bath.z - 0.15, 0.21, 0.12, 'ivory');
  box(g, 'cave-toilet', width / 2 - 0.66, 0.47, bath.z - 0.12, 0.37, 0.40, 0.57, 'ivory');
  // 拉绳贴卫浴后墙内表面（局部 z=-depth/2+0.39），面板朝房内；不再悬在卫浴中央。
  const [pullX, pullZ] = worldAt(0.08, -depth / 2 + 0.39);
  addDevice('C02', `${room.id}-W-C02`, pullX, 1.91, pullZ, `${room.id} 卫浴后墙拉绳`, { rotationY: east ? -Math.PI / 2 : 0 });
  const [lightX, lightZ] = worldAt(0.72, depth / 2 + 0.14);
  addDevice('C04', `${room.id}-D-C04`, lightX, 2.45, lightZ, `${room.id} 门口呼叫指示灯`);
  if (room.id.startsWith('C-N') && Number(room.id.slice(-2)) >= 9) {
    // 吸顶雷达贴卫浴隔断顶沿（0.29+2.6=2.89），不再悬在 2.76 的半空。
    const [radarX, radarZ] = worldAt(-0.22, bath.z);
    addDevice('I02', `${room.id}-W-I02`, radarX, 2.86, radarZ, `${room.id} 失智样板卫浴的非成像跌倒雷达`);
    const [magnetX, magnetZ] = worldAt(-0.66, depth / 2 + 0.15);
    addDevice('I15', `${room.id}-D-I15`, magnetX, 2.08, magnetZ, `${room.id} 房门门磁`);
  }
  tag(room.id.replace('C-', ''), x, 4.54, z, room.beds === 1 ? '单人' : '双人', 2.9);
  return g;
}
const northWidth = PLAN.north.widths.reduce((sum, w) => sum + w, 0);
let northX = -northWidth / 2;
NORTH_ROOMS.forEach((room, i) => {
  const width = PLAN.north.widths[i];
  makeCave(room, northX + width / 2, PLAN.north.z, width, PLAN.north.depth);
  northX += width;
});
EAST_ROOMS.forEach((room, i) => makeCave(room, PLAN.east.x, PLAN.east.zStart + i * PLAN.east.bay, PLAN.east.bay, PLAN.east.depth, true));
function caveRowRoof(name, centerX, centerZ, length, depth, rotated = false) {
  const g = new THREE.Group(); g.name = name; g.position.set(centerX, 0, centerZ);
  if (rotated) g.rotation.y = -Math.PI / 2;
  layers.roofs.add(g); roofObjects.push(g);
  for (const side of [-1, 1]) {
    const panel = box(g, 'continuous-dark-tile-pitch', 0, 3.82, side * depth / 4, length + 0.55, 0.16, depth / 2 + 0.58, 'roof');
    panel.rotation.x = side * 0.12;
  }
  box(g, 'slate-ridge-cap', 0, 4.09, 0, length + 0.48, 0.13, 0.22, 'steel');
  for (const side of [-1, 1]) {
    box(g, 'deep-black-eave', 0, 3.52, side * (depth / 2 + 0.30), length + 0.78, 0.23, 0.16, 'steel');
    box(g, 'metal-gutter', 0, 3.48, side * (depth / 2 + 0.42), length + 0.65, 0.10, 0.16, 'dark');
  }
  for (let x = -length / 2 + 1; x <= length / 2 - 0.8; x += 2.1) {
    for (const side of [-1, 1]) rod(g, 'eave-steel-bracket', [x, 3.30, side * (depth / 2 - 0.12)], [x, 3.56, side * (depth / 2 + 0.34)], 0.037, 'steel');
  }
  return g;
}
caveRowRoof('窑洞北段连续灰瓦屋面', PLAN.north.x, PLAN.north.z, northWidth, PLAN.north.depth);
caveRowRoof('窑洞东段连续灰瓦屋面', PLAN.east.x, PLAN.east.zStart + PLAN.east.bay * 4, PLAN.east.bay * 9, PLAN.east.depth, true);
// Northeast auxiliary laundry / disinfection footprint shown separately from resident rooms.
const laundry = new THREE.Group(); laundry.position.set(29.5, 0, -30.5); laundry.name = '洗衣／消毒后勤'; layers.buildings.add(laundry);
const laundryData = meta('洗衣／消毒区', '窑洞东北端后勤功能示意；洗衣机、消毒与污物流线以专项设计复核。', '后勤服务', '尺寸待测绘', 'LAUNDRY', 'SERVICE');
box(laundry, 'laundry-floor', 0, 0.13, 0, 7.7, 0.24, 7.7, 'stone', laundryData, true);
for (const side of [-1, 1]) {
  box(laundry, 'laundry-wall-x', side * 3.76, 1.65, 0, 0.18, 3.3, 7.7, 'plaster');
  box(laundry, 'laundry-wall-z', 0, 1.65, side * 3.76, 7.7, 3.3, 0.18, 'plaster');
}
for (const lx of [-2.2, 0, 2.2]) {
  cylinder(laundry, 'washing-machine-drum', lx, 0.78, 0, 0.41, 0.85, 'steel', 20);
  box(laundry, 'washing-machine-case', lx, 0.8, 0, 0.96, 1.15, 0.88, 'ivory');
}
roofSlab('laundry', 29.5, -30.5, 7.7, 7.7, 3.52);
tag('洗衣／消毒', 29.5, 5.15, -30.5, '后勤服务 · 点位待核', 5.7);

function makeWing1() {
  const p = PLAN.wing1, g = new THREE.Group(); g.name = '1# 平房'; g.position.set(p.x, 0, p.z); layers.buildings.add(g);
  const data = meta('1# 平房', '建筑面积 273㎡。餐厅、厨房备餐、浴室、音乐活动、包间与档案等为 V1.3 方案功能，房间顺序待签认。', '生活服务', '273㎡', '01', 'SERVICE WING');
  box(g, 'wing1-floor', 0, 0.12, 0, p.width, 0.24, p.depth, 'stone', data, true);
  box(g, 'wing1-back-wall', 0, 1.75, p.depth / 2 - 0.12, p.width, 3.5, 0.24, 'plaster');
  box(g, 'wing1-left-wall', -p.width / 2 + 0.12, 1.75, 0, 0.24, 3.5, p.depth, 'plaster');
  box(g, 'wing1-right-wall', p.width / 2 - 0.12, 1.75, 0, 0.24, 3.5, p.depth, 'plaster');
  for (const y of [0.92, 1.10, 3.00]) {
    box(g, 'facade-black-pinstripe', 0, y, p.depth / 2 + 0.019, p.width, 0.021, 0.021, 'grout');
    box(g, 'facade-black-pinstripe', -p.width / 2 - 0.019, y, 0, 0.021, 0.021, p.depth, 'grout');
    box(g, 'facade-black-pinstripe', p.width / 2 + 0.019, y, 0, 0.021, 0.021, p.depth, 'grout');
  }
  let cursor = -p.width / 2;
  for (const [i, room] of WING1_FUNCTIONS.entries()) {
    const w = room.widthShare * p.width, centerX = cursor + w / 2;
    if (i) box(g, 'wing1-partition', cursor, 1.65, 0, 0.15, 3.30, p.depth - 0.2, 'plaster');
    // A glazed front with an opening, reflecting the photographed row of dark framed doors.
    box(g, 'wing1-front-left', cursor + (w - 1.20) / 4, 1.75, -p.depth / 2 + 0.09, (w - 1.20) / 2, 3.5, 0.18, 'plaster');
    box(g, 'wing1-front-right', cursor + w - (w - 1.20) / 4, 1.75, -p.depth / 2 + 0.09, (w - 1.20) / 2, 3.5, 0.18, 'plaster');
    // 门接地：地板顶面 y=0.24
    box(g, 'wing1-door-frame', centerX, 0.24 + 2.2 / 2, -p.depth / 2 - 0.04, 1.2, 2.2, 0.08, 'steel');
    box(g, 'wing1-door-glass', centerX, 0.24 + 2.02 / 2, -p.depth / 2 - 0.09, 1.04, 2.02, 0.025, 'paleGlass');
    trimWindow(g, centerX - Math.min(w * 0.27, 1.5), 1.86, -p.depth / 2 - 0.03, 0.8, 1.1, 'z');
    const roomData = meta(`${room.id} · ${room.name}`, `${room.name}为 V1.3 点位方案标注，物理房间边界与顺序待原图和现场确认。`, '1# 服务功能', '分项面积待核', room.id, 'WING 01');
    box(g, `${room.id}-floor`, centerX, 0.20, 0, w - 0.12, 0.03, p.depth - 0.20, 'ivory', roomData, true);
    if (room.id === 'B06') {
      for (const dx of [-w * 0.25, w * 0.25]) {
        const tableX = centerX + dx;
        table(g, tableX, 0, 1.5, 0.95);
        chairFacing(g, tableX - 1.08, 0, tableX, 0);
        chairFacing(g, tableX + 1.08, 0, tableX, 0);
      }
    } else if (room.id === 'B09') {
      box(g, 'kitchen-worktop', centerX, 0.9, 1.4, w - 0.8, 0.16, 0.7, 'steel');
      for (let k = -1; k <= 1; k++) cylinder(g, 'cooking-hob', centerX + k * 0.65, 0.99, 1.4, 0.17, 0.02, 'dark');
    } else if (room.id === 'B07') {
      box(g, 'bath-cot', centerX, 0.65, 0, 0.95, 0.23, 2.0, 'ivory');
      cylinder(g, 'wash-basin', centerX + 0.7, 0.77, 1.2, 0.23, 0.13, 'ivory');
    } else if (room.id === 'B10') {
      table(g, centerX, 0, 1.8, 0.95); for (const dx of [-1.2, 1.2]) chairFacing(g, centerX + dx, 0, centerX, 0);
      cabinet(g, centerX, 2.0, 1.5);
    } else if (room.id === 'B11') {
      table(g, centerX, 0, 1.2, 1.2); for (const dz of [-0.93, 0.93]) chairFacing(g, centerX, dz, centerX, 0);
    } else {
      table(g, centerX, 0, 1.5, 0.8); chair(g, centerX, 1.0, Math.PI); cabinet(g, centerX + 1.1, 1.7, 0.8);
    }
    tag(room.id, p.x + centerX, 4.50, p.z, room.name, Math.min(5.2, Math.max(3.3, w - 0.4)));
    cursor += w;
  }
  roofSlab('wing1', p.x, p.z, p.width, p.depth, 3.78);
  tag('1# 平房', p.x, 5.8, p.z, '273㎡ · 后排服务区', 6.8);
}
makeWing1();

// Public hall zones follow the approved plan; zone plates are faint and selectable.
const zoneMeshes = [];
const zoneColors = ['#c49d69', '#9db3a2', '#d5b384', '#c6aa7c', '#d0b38b', '#91b5b4'];
HALL_ZONES.forEach((zone, i) => {
  const material = new THREE.MeshStandardMaterial({ color: zoneColors[i], transparent: true, opacity: 0.18, roughness: 0.95, depthWrite: false });
  const m = box(layers.furniture, `zone-${zone.id}`, zone.x, 0.32, zone.z, zone.w, 0.025, zone.d, material,
    { ...meta(zone.name, `${zone.name}。${zone.status}。`, '功能区', '面积待分区测绘', zone.id.toUpperCase(), 'FUNCTION ZONE'), zoneId: zone.id }, true);
  zoneMeshes.push(m);
});
// Reception and assistive display
box(layers.furniture, 'reception-counter', -2.7, 0.89, -10.25, 2.8, 1.35, 0.73, 'timber');
box(layers.furniture, 'reception-top', -2.7, 1.59, -10.25, 2.95, 0.12, 0.81, 'ivory');
box(layers.furniture, 'terminal-screen', -2.7, 1.89, -10.31, 0.52, 0.52, 0.08, 'dark');
for (const x of [-5.6, -4.6]) { box(layers.furniture, 'assistive-display', x, 1.24, -12.0, 0.7, 1.8, 0.48, 'lightWood'); box(layers.furniture, 'assistive-product', x, 2.2, -12.0, 0.35, 0.27, 0.31, 'teal'); }
wheelchair(layers.furniture, -5.7, -8.5);
person(-1.1, -10.15, 'staff');
// Reading and tea zone: both sofa backs sit away from the shared table.
sofaFacing(layers.furniture, 2.2, -4.4, 3.55, -4.4); sofaFacing(layers.furniture, 4.9, -4.4, 3.55, -4.4);
table(layers.furniture, 3.55, -4.4, 1.15, 0.62, 0.56);
cabinet(layers.furniture, 6.5, -5.65, 0.75, 1.6);
person(5.5, -3.25, 'elder');
// Handicraft and calligraphy, with bookcase dividers from the plan.
for (const z of [-0.4, 2.2]) {
  table(layers.furniture, -4.0, z, 2.2, 0.9);
  chairFacing(layers.furniture, -5.47, z, -4.0, z); chairFacing(layers.furniture, -2.53, z, -4.0, z);
  for (let k = -1; k <= 1; k++) box(layers.furniture, 'craft-kit', -4.0 + k * 0.45, 0.82, z, 0.25, 0.07, 0.21, k === 0 ? 'teal' : 'orange');
  table(layers.furniture, 4.0, z, 2.15, 0.85); chairFacing(layers.furniture, 4.0, z + 0.93, 4.0, z);
  box(layers.furniture, 'paper-scroll', 4.0, 0.81, z, 0.85, 0.02, 0.46, 'ivory');
  cylinder(layers.furniture, 'brush-cup', 4.68, 0.86, z - 0.2, 0.11, 0.21, 'dark');
}
for (const x of [-6.5, 6.5]) cabinet(layers.furniture, x, 2.0, 0.72, 1.35);
// Flexible teaching / dining / chess area
for (const x of [-4.25, 0, 4.25]) for (const z of [7.0, 10.35]) {
  table(layers.furniture, x, z, 1.5, 1.16);
  chairFacing(layers.furniture, x - 1.10, z, x, z); chairFacing(layers.furniture, x + 1.10, z, x, z);
  chairFacing(layers.furniture, x, z - 1.05, x, z); chairFacing(layers.furniture, x, z + 1.05, x, z);
}
person(-3.6, 11.5, 'elder'); person(5.6, 7.3, 'nurse');
// Rehab silhouettes in the right-side service row.
for (const x of [10.4, 11.6]) rod(layers.furniture, 'parallel-walking-rail', [x, 1.12, 8.1], [x, 1.12, 10.6], 0.052, 'steel');
box(layers.furniture, 'rehab-desk', 14.2, 0.83, 7.2, 1.8, 0.13, 0.65, 'lightWood');
wheelchair(layers.furniture, 15.8, 8.3);
new GLTFLoader().load('./assets/polyhaven/wheelchair_01/wheelchair_01_1k.gltf', gltf => {
  const model = gltf.scene;
  const bounds = new THREE.Box3().setFromObject(model);
  const height = bounds.max.y - bounds.min.y;
  if (!Number.isFinite(height) || height <= 0) throw new Error('Wheelchair model has invalid bounds');
  model.scale.setScalar(1.35 / height);
  model.position.y = -bounds.min.y * model.scale.y;
  model.traverse(node => { if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; } });
  for (const holder of wheelchairHolders) {
    holder.clear();
    holder.add(model.clone(true));
  }
  wheelchairAssetState = 'loaded';
}, undefined, error => {
  wheelchairAssetState = 'fallback';
  console.warn('CC0 wheelchair model unavailable; showing geometric fallback', error);
});

function entrancePortal() {
  const p = PLAN.entrance, g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.name = '入口门楼'; layers.landscape.add(g);
  for (const x of [-5.1, 5.1]) {
    box(g, 'gate-pier', x, 3.0, 0, 1.15, 6.0, 1.3, 'stone');
    box(g, 'gate-pier-cap', x, 6.16, 0, 1.45, 0.22, 1.52, 'plaster');
  }
  box(g, 'gate-fascia', 0, 7.0, 0, 11.45, 1.56, 1.30, 'plaster', meta('主入口门楼', '浅色门楼、橙色标识和深红色金属栅门参考现场照片；位置仅作示意。', '入口外观', '尺寸待测绘', 'GATE', 'ENTRANCE'), true);
  box(g, 'orange-band', 0, 6.17, 0.7, 11.45, 0.16, 0.10, 'orange');
  const c = document.createElement('canvas'); c.width = 1536; c.height = 240;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#eaece9'; ctx.fillRect(0, 0, 1536, 240);
  ctx.fillStyle = '#e18b43'; ctx.fillRect(0, 0, 235, 240);
  ctx.fillStyle = '#273d35'; ctx.font = 'bold 44px "Hiragino Sans GB", sans-serif'; ctx.fillText('丁峰窑洞', 12, 135);
  ctx.fillStyle = '#303837'; ctx.font = 'bold 87px "Hiragino Sans GB", sans-serif'; ctx.fillText('南市街道区域养老服务中心', 262, 152);
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(11.08, 1.45), new THREE.MeshBasicMaterial({ map: texture }));
  sign.position.set(0, 7.0, 0.675); g.add(sign);
  // 栅门接地：门柱底部 y=0，栅条底部也对齐地面（原来 y=1.63 让栅门悬空 0.29m）
  for (let x = -4.6; x <= 4.6; x += 0.42) {
    box(g, 'red-gate-bar', x, 2.68 / 2, 0.10, 0.055, 2.68, 0.055, 'russet');
    sphere(g, 'gate-finial', x, 2.68 + 0.32, 0.1, 0.09, 0.12, 0.09, 'gold');
  }
  for (const y of [0.45, 1.6, 2.75]) box(g, 'red-gate-rail', 0, y, 0.10, 9.45, 0.09, 0.09, 'russet');
  tag('入口门楼', p.x, 9.0, p.z, '照片外观参考 · 位置示意', 6.9);
}
entrancePortal();
// Point IDs and quantities follow the V1.3 workbook. Coordinates are presentation
// candidates; never substitute them for construction or commissioned locations.
const wing2Z = i => -PLAN.wing2.depth / 2 + PLAN.wing2.depth / 7 * (i + 0.5);
const wing1X = id => {
  let cursor = -PLAN.wing1.width / 2;
  for (const room of WING1_FUNCTIONS) {
    const width = room.widthShare * PLAN.wing1.width;
    if (room.id === id) return cursor + width / 2;
    cursor += width;
  }
  throw new Error(`Unknown 1# function ${id}`);
};
const northCenters = [];
let caveCursor = -northWidth / 2;
PLAN.north.widths.forEach((width, i) => { northCenters[i] = caveCursor + width / 2; caveCursor += width; });
const eastCenter = i => PLAN.east.zStart + i * PLAN.east.bay;

// ===== 各区布线示意（弱电主干 / 支线），独立图层，默认关闭 =====
// 仅表达"总机房→各区"的逻辑走向，不是施工路由；线在梁下架空，避免遮挡场景。
function buildCabling() {
  const g = layers.cabling; g.name = '各区弱电布线示意';
  const cabInfo = (title, desc) => meta(title, desc, '布线示意', '方案示意', 'CABLING', 'CABLING DIAGRAM');
  const trunkMat = new THREE.MeshBasicMaterial({ color: '#e8843c', transparent: true, opacity: 0.9, depthTest: false });
  const branchMat = new THREE.MeshBasicMaterial({ color: '#4fae9c', transparent: true, opacity: 0.85, depthTest: false });
  const Y = 3.15;
  const cable = (a, b, mat, radius, name, desc) => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(a[0], Y, a[1]), new THREE.Vector3((a[0] + b[0]) / 2, Y + 0.6, (a[1] + b[1]) / 2), new THREE.Vector3(b[0], Y, b[1])]);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, radius, 6, false), mat);
    m.name = name; m.renderOrder = 8; m.userData = cabInfo(name, desc); g.add(m); pickables.push(m); return m;
  };
  const node = (x, z, name, desc, color = '#e8843c') => {
    const m = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color, depthTest: false }));
    m.position.set(x, Y + 0.05, z); m.scale.setScalar(0.34); m.renderOrder = 9;
    m.name = name; m.userData = cabInfo(name, desc); g.add(m); pickables.push(m); return m;
  };
  // 汇聚节点：总机房、大厅、2# 护理站、各区弱电间
  const HUB = [-9.0, PLAN.wing3.depth / 2 - 2.0]; // 3# 监控室（总机房）
  const HALL = [0, 0], NURSE = [PLAN.wing2.x + 3.8, wing2Z(4)];
  const NORTH = [northCenters[0], PLAN.north.z + 2.05], EAST = [PLAN.east.x - 2.1, eastCenter(4)];
  const W1 = [wing1X('B09') - 0.9, PLAN.wing1.z + 1.25], GATE = [PLAN.entrance.x, PLAN.entrance.z - 2];
  const backboneNote = '弱电主干路由示意：由总机房向各区弱电机柜辐射，实际走向、管孔与线缆规格以深化设计和现场勘测为准。';
  // 主干（橙色）：总机房 → 大厅 → 护理站，再向各区
  cable(HUB, HALL, trunkMat, 0.11, '主干：总机房→中央大厅', backboneNote);
  cable(HALL, NURSE, trunkMat, 0.11, '主干：大厅→2# 护理站', backboneNote);
  cable(HALL, GATE, trunkMat, 0.10, '主干：大厅→入口门楼', backboneNote);
  cable(HALL, W1, trunkMat, 0.10, '主干：大厅→1# 服务区', backboneNote);
  cable(NURSE, NORTH, trunkMat, 0.10, '主干：护理站→窑洞北段', backboneNote);
  cable(NURSE, EAST, trunkMat, 0.10, '主干：护理站→窑洞东段', backboneNote);
  // 支线（青色）：从各区机柜向末端示意
  const branchNote = '弱电支线示意：从区域弱电机柜到末端设备（AP、摄像机、呼叫、雷达等）的逻辑连接，非实际布线路由。';
  [[NORTH, [northCenters[3], PLAN.north.z + 2.05]], [NORTH, [northCenters[11], PLAN.north.z + 2.05]],
   [EAST, [PLAN.east.x - 2.1, eastCenter(0)]], [EAST, [PLAN.east.x - 2.1, eastCenter(8)]],
   [NURSE, [PLAN.wing2.x - 2.0, wing2Z(1)]], [NURSE, [PLAN.wing2.x - 2.0, wing2Z(6)]],
   [HUB, [PLAN.wing3.x - 2.0, -8.0]], [W1, [wing1X('B07'), PLAN.wing1.z + 1.0]],
  ].forEach(([a, b], i) => cable(a, b, branchMat, 0.06, `支线 ${i + 1}`, branchNote));
  // 节点标记
  node(HUB[0], HUB[1], '总机房汇聚点', '运营商主干总入口与全园区弱电汇聚点（3# 监控室）。', '#e8843c');
  [[HALL, '大厅汇聚点'], [NURSE, '2# 护理站机柜'], [NORTH, '北段弱电机柜'], [EAST, '东段弱电机柜'], [W1, '1# 弱电机柜'], [GATE, '入口设备点']].forEach(([p, n]) => node(p[0], p[1], n, backboneNote, '#4fae9c'));
  g.visible = false; // 默认关闭，避免干扰主场景
}
buildCabling();

// 17 APs: hall 3; 2# and 3# 2 each; north cave 4; east cave 4; 1# 2.
// 中央大厅雨棚板底 y≈4.96，吸顶设备抬到 4.90，外壳顶面贴合棚底，不再悬空。
[-9.5, 0, 9.5].forEach((z, i) => addDevice('N04', `A-H-N04-${i + 1}`, 0, 4.90, z, '中央大厅吸顶无线 AP'));
for (const [wing, x] of [['2', PLAN.wing2.x], ['3', PLAN.wing3.x]]) {
  [-7.5, 7.5].forEach((z, i) => addDevice('N04', `A-${wing}-N04-${i + 1}`, x, 3.43, z, `${wing}# 平房公共走廊 AP`));
}
[1, 5, 9, 12].forEach(i => addDevice('N04', `B01-N04-${i + 1}`, northCenters[i], 3.12, PLAN.north.z + 3.23, '窑洞北段走廊 AP'));
[1, 3, 5, 7].forEach(i => addDevice('N04', `B03-N04-${i + 1}`, PLAN.east.x - 3.23, 3.12, eastCenter(i), '窑洞东段走廊 AP'));
for (const [i, id] of [0, 1].entries()) addDevice('N04', `${id ? 'B10' : 'B06'}-N04`, wing1X(id ? 'B10' : 'B06'), 3.25, PLAN.wing1.z, '1# 服务区吸顶无线 AP');

// C03 is a public call button. 2# A05/A06/A07 point IDs are the scheme's
// functional labels, while the room coordinates remain pending onsite mapping.
const publicCalls = [
  // A03/A04 是墙面呼叫点，贴到大厅两侧与平房交接的实体边界面，不再悬在功能区中央。
  ['A03', -7.36, 1.20, 9.4, '大厅教室／餐厅／棋牌区左侧墙'],
  ['A04', 7.36, 1.20, 8.4, '康复区公共界面右侧墙'],
  ['A05', 8.0, 1.20, wing2Z(0), '2# 日间照料中心 1'],
  ['A06', 8.0, 1.20, wing2Z(1), '2# 日间照料中心 2'],
  ['A07', 8.0, 1.20, wing2Z(6), '2# 日间照料中心 3／留观候选'],
  ['A10', 8.0, 1.20, wing2Z(5), '2# 观察／治疗'],
  ['B06', wing1X('B06'), 1.20, PLAN.wing1.z - 2.6, '1# 餐厅'],
  ['B10', wing1X('B10'), 1.20, PLAN.wing1.z - 2.6, '1# 疗愈／音乐活动'],
];
publicCalls.forEach(([id, x, y, z, place]) => {
  const wallMounted = id === 'A03' || id === 'A04';
  addDevice('C03', `${id}-C03`, x, y, z, place, wallMounted ? { rotationY: x > 0 ? -Math.PI / 2 : Math.PI / 2 } : {});
});
for (const [id, x, z] of [['B01', northCenters[1], PLAN.north.z + 4.05], ['B03', PLAN.east.x - 4.05, eastCenter(4)]]) {
  addDevice('C07', `${id}-C07`, x, 2.63, z, `${id} 窑洞走廊接警声光屏`);
}
addDevice('C02', 'B07-C02', wing1X('B07') + 0.95, 1.91, PLAN.wing1.z + 0.65, '1# 浴室拉绳');
addDevice('I02', 'B07-I02', wing1X('B07') + 0.40, 2.83, PLAN.wing1.z + 0.10, '1# 浴室非成像跌倒雷达');

// Public-area fall detection: 7 hall, 5 in 2#, 3 in 1#.
const publicRadars = [
  ['A01', -3.3, -10.9], ['A02', 3.0, -5.2], ['A03', -3.8, 9.2],
  ['A04', 6.4, 8.3], ['A16', -4.0, 1.3], ['A17', 3.7, 1.0], ['A24', 0, -0.9],
];
publicRadars.forEach(([id, x, z]) => addDevice('I14', `${id}-I14`, x, 4.88, z, `${id} 大厅公共活动区跌倒雷达`));
for (const [id, i] of [['A05', 0], ['A06', 1], ['A07', 6], ['A18', 3], ['A23', 2]]) {
  addDevice('I14', `${id}-I14`, PLAN.wing2.x + 0.5, 3.25, wing2Z(i), `${id} 2# 公共活动区跌倒雷达`);
}
for (const id of ['B06', 'B10', 'B11']) addDevice('I14', `${id}-I14`, wing1X(id), 3.20, PLAN.wing1.z, `1# ${id} 公共活动区跌倒雷达`);

// Cameras remain on public interfaces only; there are no cameras in bedrooms.
const cameras = [
  // 大厅内摄像机抬高到雨棚板底或入口门楣，消除总览视角下“悬在半空”的观感。
  ['A12', 0, 3.94, -14.30, '中央大厅入口门楣'], ['A02', 3.7, 4.86, -5.7, '大厅休闲走廊吸顶'],
  ['A03', -4.5, 4.86, 8.8, '大厅餐厅公共走廊吸顶'], ['A04', 7.36, 4.86, 8.4, '康复区公共界面侧墙'],
  ['A18', 7.55, 3.38, wing2Z(3), '2# 起居室外公共入口'], ['A22', 7.55, 3.38, wing2Z(1), '2# 日照区外公共走廊'],
  ['A20', -17.80, 3.38, -7.35, '3# 北侧外公共走廊'], ['A21', -17.80, 3.38, 7.35, '3# 南侧外公共走廊'],
  ['B01', northCenters[0], 3.32, PLAN.north.z + 4.08, '窑洞北段走廊入口'],
  ['B02', northCenters[8], 3.32, PLAN.north.z + 4.08, '失智区公共边界'],
  ['B03', PLAN.east.x - 4.06, 3.32, eastCenter(0), '窑洞东段公共转角'],
  ['B06', wing1X('B06'), 3.35, PLAN.wing1.z - PLAN.wing1.depth / 2 - 0.20, '1# 餐厅公共入口'],
  ['B10', wing1X('B10'), 3.35, PLAN.wing1.z - PLAN.wing1.depth / 2 - 0.20, '1# 疗愈室外公共走廊'],
];
cameras.forEach(([id, x, y, z, place]) => addDevice('V01', `${id}-V01`, x, y, z, place));

// Four BLE receivers: the 3# north/south corridors, hall entrance and lounge.
for (const [id, x, z] of [['A20', -17.25, -7.6], ['A21', -17.25, 7.6], ['A12', 0, -13.9], ['A02', 3.2, -4.3]]) {
  const hallCeiling = id === 'A12' || id === 'A02';
  addDevice('I19', `${id}-I19`, x, hallCeiling ? 4.88 : id.startsWith('A2') ? 3.40 : 4.55, z, `${id} BLE 定位接收器`);
}
addDevice('I08', 'A01-I08', -5.0, 0.32, -9.0, '大厅健康体验区体脂秤');
bed(layers.furniture, -3.9, -7.9, 0.86, 1.92);
addDevice('I13', 'A01-I13', -3.9, 0.24, -7.9, '大厅健康体验区示范床睡眠监测');

// Remote racks and handhelds are housed in the public service points.
for (const [id, x, z] of [
  ['B01', northCenters[0], PLAN.north.z + 2.05],
  ['B03', PLAN.east.x - 2.1, eastCenter(4)],
  ['B05', wing1X('B09') - 0.9, PLAN.wing1.z + 1.25],
]) {
  addDevice('N05', `${id}-N05`, x, 0.90, z, `${id} 区域弱电机柜`);
  addDevice('P04', `${id}-P04`, x + 0.7, 1.18, z, `${id} 值班工作人员手持终端配发示意`);
}
// 后勤／门禁门磁贴到真实门框或墙面：1# 各房间门框世界 z=p.z-p.depth/2（门框厚 0.08），
// B04 位于洗衣/消毒区，贴该区西墙内表面 x=29.5-3.76+0.09。
const wing1DoorZ = PLAN.wing1.z - PLAN.wing1.depth / 2 + 0.06;
const laundryWestX = 29.5 - 3.76 + 0.09;
addDevice('I15', 'B04-I15', laundryWestX, 2.12, -30.5, 'B04 后勤区西墙门磁', { rotationY: Math.PI / 2 });
for (const [id, x] of [
  ['B05', wing1X('B09') - 0.8], ['B09', wing1X('B09')], ['B12', wing1X('B12')],
]) addDevice('I15', `${id}-I15`, x, 2.12, wing1DoorZ, `${id} 房间门框门磁`);
for (const [id, index, x, z] of [
  ['A09', 1, 16.0, wing2Z(3) - 0.48], ['A09', 2, 16.6, wing2Z(3) + 0.46],
  ['A11', 1, 15.7, wing2Z(4) - 0.50], ['A11', 2, 16.4, wing2Z(4) + 0.48],
  ['B04', 1, 27.9, -30.8], ['B04', 2, 29.2, -30.8], ['B04', 3, 30.5, -30.8],
  ['B07', 1, wing1X('B07'), PLAN.wing1.z + 1.1],
  ['B09', 1, wing1X('B09') - 0.5, PLAN.wing1.z + 0.3], ['B09', 2, wing1X('B09') + 0.5, PLAN.wing1.z + 0.3],
]) addDevice('I04', `${id}-I04-${index}`, x, 0.28, z, `${id} 涉水区域水浸监测候选`);
for (const [id, x, z] of [['B01', northCenters[6], PLAN.north.z + 2.0], ['B03', PLAN.east.x - 2.0, eastCenter(4)], ['B04', 30.3, -30.2]]) {
  addDevice('I05', `${id}-I05`, x, 1.65, z, `${id} 温湿度监测候选`);
}
// The remaining first-phase physical components from the workbook are placed
// at their named distribution points. Rack internals are shown on a review shelf.
const core = [PLAN.wing2.x + 3.8, wing2Z(4) - 0.95];
for (const [code, id, x, y, z, place] of [
  ['C05', 'A08-C05', core[0], 1.68, core[1] + 0.40, '护理站主分区呼叫控制器'],
  ['C05', 'A14-C05', PLAN.wing3.x + 3.5, 1.93, -9.1, '3# 北段呼叫接入控制器'],
  ['C05', 'B01-C05', northCenters[0] + 0.7, 1.70, PLAN.north.z + 2.3, '窑洞北段分区呼叫控制器'],
  ['C05', 'B03-C05', PLAN.east.x - 2.1, 1.70, eastCenter(4) + 0.5, '窑洞东段分区呼叫控制器'],
  ['C08', 'A09-C08-1', PLAN.wing2.x + 3.5, 2.46, wing2Z(3) - 0.85, '2# 无障碍卫生间一门灯'],
  ['C08', 'A09-C08-2', PLAN.wing2.x + 3.5, 2.46, wing2Z(3) + 0.85, '2# 无障碍卫生间二门灯'],
  ['C08', 'B07-C08', wing1X('B07'), 2.46, PLAN.wing1.z - PLAN.wing1.depth / 2 - 0.13, '1# 浴室门灯'],
  ['I03', 'A12-I03', 1.2, 2.12, -PLAN.hall.depth / 2, '中央大厅主入口边界门状态'],
  ['I03', 'B02-I03-1', northCenters[8] - 2.2, 2.12, PLAN.north.z + 4.1, '失智专区北段边界一候选'],
  ['I03', 'B02-I03-2', northCenters[12] + 2.2, 2.12, PLAN.north.z + 4.1, '失智专区北段边界二候选'],
  // 接待台台面 y=1.65（顶面 1.59+0.12/2）；样机中心抬到 1.80 并移到台面范围内。
  ['I09', 'A01-I09', -3.60, 1.80, -10.25, '大厅适老化体验区接待台台面无障碍热水壶样机'],
  ['I20', 'A08-I20', core[0] - 1.2, 1.65, core[1] + 0.5, '护理站四合一检测启动耗材展示盒'],
  ['P08', 'A08-P08', PLAN.wing2.x - 1.55, 1.59, wing2Z(4) + 0.43, '护理站移动终端集中充电座'],
  ['N02', 'A08-N02', core[0], 1.83, core[1] + 0.34, '护理站核心机柜内核心交换机'],
  ['N03', 'A08-N03', core[0], 1.61, core[1] + 0.34, '护理站核心机柜内双 WAN 网关'],
  ['N07', 'A08-N07', core[0], 1.39, core[1] + 0.34, '护理站核心机柜内 IoT 边缘接入'],
  ['N13', 'A08-N13', core[0], 1.18, core[1] + 0.34, '护理站核心机柜内 48 口 PoE 交换机'],
  ['V02', 'A08-V02', core[0], 0.97, core[1] + 0.34, '护理站核心机柜内本地 NVR'],
]) addDevice(code, id, x, y, z, place);
for (const [id, x, z] of [
  ['A08', core[0], core[1]], ['B01', northCenters[0], PLAN.north.z + 2.05],
  ['B03', PLAN.east.x - 2.1, eastCenter(4)], ['B05', wing1X('B09') - 0.9, PLAN.wing1.z + 1.25],
]) {
  addDevice('I16', `${id}-I16`, x + 0.35, 1.38, z + 0.34, `${id} 门磁接入网关`);
  addDevice('N06', `${id}-N06`, x, 0.34, z + 0.33, `${id} 弱电柜 UPS 后备电源`);
}
for (const [id, x, z] of [
  ['B01', northCenters[0], PLAN.north.z + 2.05], ['B03', PLAN.east.x - 2.1, eastCenter(4)],
  ['B05', wing1X('B09') - 0.9, PLAN.wing1.z + 1.25],
]) addDevice('N01', `${id}-N01`, x, 1.17, z + 0.33, `${id} 区域弱电柜 24 口 PoE 交换机`);
for (let i = 0; i < 4; i++) addDevice('V03', `A08-V03-${i + 1}`, core[0] - 0.35 + i * 0.22, 0.86, core[1] + 0.47, '护理站 NVR 监控级存储硬盘');
for (let i = 0; i < 3; i++) {
  addDevice('N11', `S01-N11-CORE-${i + 1}`, core[0] - 0.22 + i * 0.2, 1.04, core[1] + 0.5, '护理站三条光链路核心端光模块');
}
for (const [id, x, z] of [
  ['B01', northCenters[0], PLAN.north.z + 2.05], ['B03', PLAN.east.x - 2.1, eastCenter(4)],
  ['B05', wing1X('B09') - 0.9, PLAN.wing1.z + 1.25],
]) addDevice('N11', `S01-N11-${id}`, x + 0.22, 1.04, z + 0.45, `${id} 光链路远端光模块`);
// 设备标记：用 InstancedMesh 把 295 个红点合批成 2 个 draw call（性能），点击靠 instanceId 反查设备
const deviceMarkers = new THREE.InstancedMesh(sphereGeo, new THREE.MeshBasicMaterial({ color: '#C4452F', depthTest: false, transparent: true, opacity: 0.96 }), deviceInstances.length);
const deviceMarkerHalos = new THREE.InstancedMesh(sphereGeo, new THREE.MeshBasicMaterial({ color: '#C4452F', depthTest: false, transparent: true, opacity: 0.16 }), deviceInstances.length);
deviceMarkers.name = 'device-markers'; deviceMarkerHalos.name = 'device-marker-halos';
deviceMarkers.renderOrder = 15; deviceMarkerHalos.renderOrder = 14;
deviceMarkers.frustumCulled = false; deviceMarkerHalos.frustumCulled = false;
const _m4 = new THREE.Matrix4();
deviceInstances.forEach((d, i) => {
  _m4.makeScale(0.15, 0.15, 0.15).setPosition(d.x, d.y + 0.46, d.z); deviceMarkers.setMatrixAt(i, _m4);
  _m4.makeScale(0.30, 0.30, 0.30).setPosition(d.x, d.y + 0.46, d.z); deviceMarkerHalos.setMatrixAt(i, _m4);
});
deviceMarkers.instanceMatrix.needsUpdate = true; deviceMarkerHalos.instanceMatrix.needsUpdate = true;
layers.devices.add(deviceMarkerHalos); layers.devices.add(deviceMarkers);
let selectedMarkerIndex = -1;
function setDeviceMarkerVisible(index, visible) {
  if (index < 0 || index >= deviceInstances.length) return;
  const d = deviceInstances[index];
  const k = visible ? 1 : 0;
  _m4.makeScale(0.15 * k, 0.15 * k, 0.15 * k).setPosition(d.x, d.y + 0.46, d.z);
  deviceMarkers.setMatrixAt(index, _m4);
  _m4.makeScale(0.30 * k, 0.30 * k, 0.30 * k).setPosition(d.x, d.y + 0.46, d.z);
  deviceMarkerHalos.setMatrixAt(index, _m4);
  deviceMarkers.instanceMatrix.needsUpdate = true;
  deviceMarkerHalos.instanceMatrix.needsUpdate = true;
}
pickables.push(deviceMarkers); devicePickables.push(deviceMarkers); // 红点本身可点，hit.instanceId 对应 deviceInstances 下标
// 选中标记：单个地图图钉 sprite，始终朝向相机，避免红圈压过设备本体。
const selectionPin = new THREE.Sprite(new THREE.SpriteMaterial({
  map: makePinTexture(), transparent: true, depthTest: false, depthWrite: false
}));
selectionPin.name = 'device-selection-pin';
selectionPin.center.set(0.5, 0.06);
const PIN_SCALE = { x: 0.44, y: 0.55 };
selectionPin.scale.set(PIN_SCALE.x, PIN_SCALE.y, 1);
selectionPin.visible = false;
selectionPin.renderOrder = 22;
let selectionPinBaseY = 0;
function showSelectionPin(device, index = deviceInstances.indexOf(device)) {
  if (selectedMarkerIndex >= 0 && selectedMarkerIndex !== index) setDeviceMarkerVisible(selectedMarkerIndex, true);
  selectedMarkerIndex = index;
  if (index >= 0) setDeviceMarkerVisible(index, false);
  selectionPin.position.set(device.x, device.y + 0.12, device.z);
  selectionPinBaseY = selectionPin.position.y;
  selectionPin.visible = true;
}
function hideSelectionPin() {
  selectionPin.visible = false;
  if (selectedMarkerIndex >= 0) setDeviceMarkerVisible(selectedMarkerIndex, true);
  selectedMarkerIndex = -1;
}
layers.devices.add(selectionPin);
layers.devices.visible = true; // 设备点位默认可见、可点击
const devicesCheckbox = document.querySelector('[data-layer="devices"]');
if (devicesCheckbox) devicesCheckbox.checked = true;
const expectedDeviceCounts = Object.freeze({ C01: 57, C02: 31, C03: 8, C04: 28, C05: 4, C06: 1, C07: 2, C08: 3, I01: 6, I02: 6, I03: 3, I04: 10, I05: 3, I06: 6, I07: 1, I08: 2, I09: 1, I13: 1, I14: 15, I15: 11, I16: 4, I17: 1, I18: 20, I19: 4, I20: 1, N01: 3, N02: 1, N03: 1, N04: 17, N05: 4, N06: 4, N07: 1, N11: 6, N13: 1, P02: 2, P03: 1, P04: 6, P08: 1, V01: 13, V02: 1, V03: 4 });
const countMismatches = Object.entries(expectedDeviceCounts).filter(([code, expected]) => deviceCounts[code] !== expected);
if (countMismatches.length) console.warn('V1.3 设备数量与清单不一致', countMismatches.map(([code, count]) => `${code}: ${deviceCounts[code] || 0}/${count}`));

const curveFor = scenario => new THREE.CatmullRomCurve3(scenario.route.map(([x, z]) => new THREE.Vector3(x, 0.62, z)));
let routeCurve = curveFor(scenarios[0]);
// 告警路线增强：加粗发光主路线 + 贴地投影带，让动线在总览视角也清晰可见
const routeLine = new THREE.Mesh(new THREE.TubeGeometry(routeCurve, 120, 0.16, 10, false), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.95, depthTest: false }));
routeLine.visible = false; routeLine.renderOrder = 12; layers.devices.add(routeLine);
const routeGlow = new THREE.Mesh(new THREE.TubeGeometry(routeCurve, 120, 0.34, 10, false), new THREE.MeshBasicMaterial({ color: '#ffc04d', transparent: true, opacity: 0.28, depthTest: false }));
routeGlow.visible = false; routeGlow.renderOrder = 11; layers.devices.add(routeGlow);
// 地面投影虚线：把路线"钉"在地面上，俯视时更易读
const initialGroundCurve = new THREE.CatmullRomCurve3(scenarios[0].route.map(([x, z]) => new THREE.Vector3(x, 0.06, z)));
const routeGround = new THREE.Mesh(new THREE.TubeGeometry(initialGroundCurve, 120, 0.09, 6, false), new THREE.MeshBasicMaterial({ color: '#C4452F', transparent: true, opacity: 0.5, depthTest: false }));
routeGround.visible = false; routeGround.renderOrder = 10; layers.devices.add(routeGround);
// 护理员：发光球体 + 光晕，一眼看到"谁在去处理"
const routeRunner = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff3cf', depthTest: false }));
routeRunner.visible = false; routeRunner.renderOrder = 14; layers.devices.add(routeRunner);
const runnerHalo = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffc04d', transparent: true, opacity: 0.35, depthTest: false }));
runnerHalo.visible = false; runnerHalo.renderOrder = 13; layers.devices.add(runnerHalo);
// 告警点：三层扩散脉冲环 + 醒目光柱
const alarmHalo = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.07, 10, 40), new THREE.MeshBasicMaterial({ color: '#e8452f', transparent: true, opacity: 0.95, depthTest: false }));
alarmHalo.rotation.x = Math.PI / 2;
alarmHalo.position.set(PLAN.wing3.x + wing3Beds()[0].x, 1.47, -PLAN.wing3.depth / 2 + PLAN.wing3.depth / 7 * 2.5 - 1.23);
alarmHalo.visible = false; alarmHalo.renderOrder = 16; layers.devices.add(alarmHalo);
const alarmRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.045, 10, 40), new THREE.MeshBasicMaterial({ color: '#ff8a5c', transparent: true, opacity: 0.6, depthTest: false }));
alarmRing2.rotation.x = Math.PI / 2; alarmRing2.visible = false; alarmRing2.renderOrder = 16; layers.devices.add(alarmRing2);
const alarmBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 2.6, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#e8452f', transparent: true, opacity: 0.25, depthTest: false, side: THREE.DoubleSide }));
alarmBeacon.visible = false; alarmBeacon.renderOrder = 15; layers.devices.add(alarmBeacon);
// 告警文字浮层：在场景里直接显示"告警点 / 当前阶段"，不依赖右侧小字
function makeStageSprite() {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 160;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  s.scale.set(7.4, 7.4 * 160 / 768, 1); s.renderOrder = 20; s.visible = false;
  s.userData.canvas = canvas; s.userData.texture = tex;
  layers.devices.add(s); return s;
}
const stageSprite = makeStageSprite();
function drawStageSprite(title, stage) {
  const canvas = stageSprite.userData.canvas, c = canvas.getContext('2d');
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = 'rgba(200,60,40,.94)'; c.beginPath(); c.roundRect(6, 6, 756, 148, 20); c.fill();
  c.strokeStyle = 'rgba(255,230,210,.85)'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#fff6ee'; c.font = '700 46px "Hiragino Sans GB","Microsoft YaHei",sans-serif'; c.fillText(title, 28, 64);
  c.fillStyle = '#ffe0c8'; c.font = '500 36px "Hiragino Sans GB","Microsoft YaHei",sans-serif'; c.fillText(stage, 28, 122);
  stageSprite.userData.texture.needsUpdate = true;
}
function setScenarioRoute(scenario) {
  routeCurve = curveFor(scenario);
  const rebuild = (mesh, radius, segments) => { mesh.geometry.dispose(); mesh.geometry = new THREE.TubeGeometry(routeCurve, 120, radius, segments, false); };
  rebuild(routeLine, 0.16, 10);
  rebuild(routeGlow, 0.34, 10);
  const groundCurve = new THREE.CatmullRomCurve3(scenario.route.map(([x, z]) => new THREE.Vector3(x, 0.06, z)));
  routeGround.geometry.dispose(); routeGround.geometry = new THREE.TubeGeometry(groundCurve, 120, 0.09, 6, false);
  const target = deviceInstances.find(item => item.pointId === scenario.targetPointId);
  if (!target) throw new Error(`Scenario target missing: ${scenario.targetPointId}`);
  alarmHalo.position.set(target.x, target.y + 0.20, target.z);
  alarmRing2.position.copy(alarmHalo.position);
  alarmBeacon.position.set(target.x, target.y + 1.3, target.z);
  stageSprite.position.set(target.x, target.y + 3.4, target.z);
  return { x: target.x, y: target.y, z: target.z };
}

// Inspector and navigation use the same approved room/zone data as the geometry.
const zoneRows = document.querySelector('#zone-list');
HALL_ZONES.forEach((zone, index) => {
  const button = document.createElement('button'); button.className = 'zone-row';
  button.innerHTML = `<span class="zone-index">${String(index + 1).padStart(2, '0')}</span><span>${zone.short}</span><small>图纸分区</small><span class="zone-arrow">›</span>`;
  button.addEventListener('click', () => focusZone(zone.id)); zoneRows.append(button);
});
function setDetails(data) {
  const hero = document.querySelector('#detail-code');
  hero.textContent = data.hero || data.code || 'NS';
  hero.classList.toggle('is-name', Boolean(data.hero));
  document.querySelector('#detail-title').textContent = data.title || '空间信息';
  document.querySelector('#detail-name').textContent = data.title || '院区整体场景';
  document.querySelector('#detail-text').textContent = data.description || '点击房间、功能区或智能化候选点查看信息。';
  document.querySelector('#detail-kind').textContent = data.kind || '综合康养';
  document.querySelector('#detail-area').textContent = data.area || '分项面积见图纸';
  document.querySelector('#detail-type').textContent = data.type || 'CAMPUS OVERVIEW';
  document.querySelector('#selected-name').textContent = data.title || '南市街道 · 康养中心';
  document.querySelector('#selected-desc').textContent = data.description || '点击场景中的建筑或功能区查看信息';
  syncCaptionDetail(data);
}
// 左下角卡片「查看详情」：仅选中设备时显示，建筑/功能区隐藏。
function syncCaptionDetail(data) {
  captionDeviceIndex = -1;
  if (data?.pointId) {
    captionDeviceIndex = deviceInstances.findIndex(d => d.pointId === data.pointId || d.info === data);
  }
  const btn = document.querySelector('#caption-detail-btn');
  if (btn) btn.hidden = captionDeviceIndex < 0;
}
function roofState(visible) { roofObjects.forEach(object => { object.visible = visible; }); }
let roofVisible = true;
function focusZone(id) {
  const zone = HALL_ZONES.find(item => item.id === id); if (!zone) return;
  setDetails(meta(zone.name, `${zone.name}。${zone.status}。`, '功能区', '面积待分区测绘', id.toUpperCase(), 'FUNCTION ZONE'));
  orbit.autoRotate = false; roofState(false);
  orbit.target.set(zone.x, 0.35, zone.z);
  camera.position.set(zone.x + 8.6, 11.2, zone.z + 10.4); orbit.update();
  document.querySelectorAll('.zone-row').forEach((row, index) => row.classList.toggle('active', HALL_ZONES[index].id === id));
}

let deviceTree = null;
let selectedDeviceIndex = -1;
let focusTween = null;
function cancelFocusTween() {
  if (!focusTween) return;
  cancelAnimationFrame(focusTween.raf);
  clearTimeout(focusTween.timeout);
  focusTween = null;
  orbit.enabled = true;
}
function flyTo(position, target, duration = 650) {
  cancelFocusTween();
  const fromPos = camera.position.clone(), fromTarget = orbit.target.clone();
  const startedAt = performance.now();
  orbit.enabled = false;
  const tween = { raf: 0, timeout: 0 };
  focusTween = tween;
  function finish() {
    if (focusTween !== tween) return;
    camera.position.copy(position);
    orbit.target.copy(target);
    camera.lookAt(target);
    clearTimeout(tween.timeout);
    focusTween = null;
    orbit.enabled = true;
  }
  function step(now) {
    if (focusTween !== tween) return;
    const t = Math.min(1, (now - startedAt) / duration);
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    camera.position.lerpVectors(fromPos, position, eased);
    orbit.target.lerpVectors(fromTarget, target, eased);
    camera.lookAt(orbit.target);
    if (t < 1) tween.raf = requestAnimationFrame(step);
    else finish();
  }
  tween.raf = requestAnimationFrame(step);
  // 后台标签页可能暂停 rAF；兜底确保定位最终到位，不把用户卡在半途。
  tween.timeout = setTimeout(finish, duration + 120);
}
function deviceFocusPoints(device) {
  const target = new THREE.Vector3(device.x, device.y + 0.12, device.z);
  const ceiling = ['N04', 'I14', 'I02', 'I19'].includes(device.code);
  const wall = ['C01', 'C02', 'C03', 'C04', 'C05', 'C07', 'C08', 'I03', 'I05', 'I15', 'P02', 'P03'].includes(device.code);
  const distance = ceiling ? 3.3 : 2.7;
  const lift = ceiling ? 1.9 : 1.25;
  if (wall && Math.abs(device.rotationY || 0) > 0.01) {
    const front = new THREE.Vector3(Math.sin(device.rotationY), 0, Math.cos(device.rotationY));
    return { target, position: target.clone().addScaledVector(front, distance).add(new THREE.Vector3(0, lift, 0)) };
  }
  return { target, position: target.clone().add(new THREE.Vector3(distance, lift, distance * 0.95)) };
}
function focusDevice(device, index) {
  const i = typeof index === 'number' ? index : deviceInstances.indexOf(device);
  if (!device || i < 0) return;
  if (walkMode) setWalk(false);
  layers.devices.visible = true;
  document.querySelector('[data-layer="devices"]').checked = true;
  orbit.autoRotate = false;
  roofState(device.areaPath?.[0] === '入口与公共界面' ? roofVisible : false);
  const { target, position } = deviceFocusPoints(device);
  flyTo(position, target);
  showSelectionPin(device, i);
  selectedDeviceIndex = i;
  setDetails(device.info);
  deviceTree?.selectDevice(i, true);
}
function deviceIndexFromHit(hit) {
  if (!hit) return -1;
  if (hit.object === deviceMarkers && hit.instanceId != null) return hit.instanceId;
  const info = hit.object.userData;
  if (!info?.pointId) return -1;
  return deviceInstances.findIndex(item => item.info === info || item.pointId === info.pointId);
}

const deviceDialog = document.querySelector('#device-dialog');
let dialogDevice = null;
function openDeviceDetail(device) {
  if (!device || !deviceDialog) return;
  dialogDevice = device;
  const info = device.info;
  document.querySelector('#dialog-title').textContent = '设备详情';
  document.querySelector('#dialog-code').textContent = info.code || '—';
  document.querySelector('#dialog-type').textContent = info.areaPath?.join(' / ') || 'DEVICE';
  document.querySelector('#dialog-name').textContent = info.title || '智能设备';
  document.querySelector('#dialog-text').textContent = info.description || '点击查看设备说明。';
  document.querySelector('#dialog-kind').textContent = info.kind || '智能设备方案';
  document.querySelector('#dialog-area').textContent = info.area || '位置待复核';
  document.querySelector('#dialog-point').textContent = device.pointId || '—';
  setDetails(info);
  if (typeof deviceDialog.showModal === 'function') deviceDialog.showModal();
  else deviceDialog.setAttribute('open', '');
}
function closeDeviceDetail() {
  if (!deviceDialog) return;
  if (typeof deviceDialog.close === 'function' && deviceDialog.open) deviceDialog.close();
  else deviceDialog.removeAttribute('open');
}
// 左下角卡片「查看详情」：能映射到官网商品则新标签打开产品详情页，否则退回本页详情弹窗。
document.querySelector('#caption-detail-btn')?.addEventListener('click', () => {
  const device = deviceInstances[captionDeviceIndex];
  if (!device) return;
  const productId = DEVICE_PRODUCT[device.code];
  if (productId) window.open(PRODUCT_PAGE + productId, '_blank', 'noopener');
  else openDeviceDetail(device);
});
document.querySelector('#dialog-close')?.addEventListener('click', closeDeviceDetail);
document.querySelector('#dialog-ok')?.addEventListener('click', closeDeviceDetail);
deviceDialog?.addEventListener('click', event => { if (event.target === deviceDialog) closeDeviceDetail(); });
document.querySelector('#dialog-focus')?.addEventListener('click', () => {
  const device = dialogDevice;
  closeDeviceDetail();
  if (device) focusDevice(device);
});

function setInspectorTab(name) {
  document.querySelectorAll('.inspector-tab').forEach(button => {
    const active = button.dataset.inspectorTab === name;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  });
  document.querySelector('#space-panel').hidden = name !== 'space';
  document.querySelector('#device-panel').hidden = name !== 'devices';
}
function openDeviceList() {
  setInspectorTab('devices');
  if (window.matchMedia('(max-width:1180px)').matches) document.body.classList.add('device-list-open');
}
document.querySelectorAll('.inspector-tab').forEach(button => button.addEventListener('click', () => setInspectorTab(button.dataset.inspectorTab)));
document.querySelector('#device-list-toggle')?.addEventListener('click', openDeviceList);
document.querySelector('#device-list-close')?.addEventListener('click', () => document.body.classList.remove('device-list-open'));
document.querySelector('#drawer-backdrop')?.addEventListener('click', () => document.body.classList.remove('device-list-open'));

deviceTree = createDeviceTree({
  mount: document.querySelector('#device-tree'),
  searchInput: document.querySelector('#device-search'),
  devices: deviceInstances,
  onFocus: focusDevice,
  onDetail: openDeviceDetail,
});
document.querySelector('#tree-collapse-btn')?.addEventListener('click', () => {
  const search = document.querySelector('#device-search');
  if (search) search.value = '';
  deviceTree?.collapseAll();
  deviceTree?.applyFilter();
});
const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
renderer.domElement.addEventListener('click', event => {
  if (walkMode) return;
  const rect = renderer.domElement.getBoundingClientRect();
  ndc.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  let data = null, focusPoint = null;
  // 设备优先：红点被 depthTest:false 画在最前，拾取顺序也必须让设备优先于屋顶/楼板。
  const devicePick = pickDevice(raycaster, ndc);
  if (devicePick) { data = devicePick.data; focusPoint = devicePick.hit.point; }
  else {
    const hit = firstVisibleHit(raycaster.intersectObjects(pickables, true));
    if (hit) { data = deviceDataFromHit(hit) || hit.object.userData; focusPoint = hit.point; }
  }
  if (!data) return;
  if (data.zoneId) { focusZone(data.zoneId); return; }
  if (data.title && focusPoint) {
    setDetails(data); orbit.autoRotate = false;
    orbit.target.copy(focusPoint); orbit.update();
    document.querySelectorAll('.zone-row').forEach(row => row.classList.remove('active'));
    const pickedIndex = deviceIndexFromHit(devicePick?.hit);
    if (pickedIndex >= 0) {
      selectedDeviceIndex = pickedIndex;
      deviceTree?.selectDevice(pickedIndex, true);
      showSelectionPin(deviceInstances[pickedIndex], pickedIndex);
    } else {
      selectedDeviceIndex = -1;
      deviceTree?.selectDevice(-1, false);
      hideSelectionPin();
    }
  }
});
function resize() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  if (!w || !h) return;
  // 让 canvas 的 CSS 尺寸与绘制缓冲一起更新，避免移动端旋转/布局切换后残留桌面尺寸。
  renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(viewport);
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => requestAnimationFrame(resize));
resize();

const viewTitles = { campus: '院区总览', entrance: '入口门楼', cave: '窑洞立面', hall: '中央大厅', care: '照护与康复', network: '智能化点位', nursing: '护理站设备', sample: '窑洞样板照护房', triple: '三人照护房', hub: '园区网络中枢' };
let routeActive = false;
let currentView = 'campus';
let activeScenario = null;
const scenarioSelect = document.querySelector('#scenario-select');
const scenarioStatus = document.querySelector('#scenario-status');
const scenarioStages = document.querySelector('#scenario-stages');
scenarios.forEach(item => {
  const option = document.createElement('option'); option.value = item.id; option.textContent = `${item.severity} · ${item.title}`; scenarioSelect.append(option);
});
function setScenarioVisuals(visible) {
  routeLine.visible = routeGlow.visible = routeGround.visible = visible;
  routeRunner.visible = runnerHalo.visible = visible;
  alarmHalo.visible = alarmRing2.visible = alarmBeacon.visible = visible;
  stageSprite.visible = visible;
}
function resetScenario() {
  activeScenario = null; routeActive = false;
  setScenarioVisuals(false);
  updateStatusScreen('暂无待处理事件', '本地待命');
  scenarioStatus.textContent = '选择事件后开始演示';
  scenarioStages.replaceChildren();
}
function renderScenarioStage(scenario, index) {
  const stage = scenario.stages[index];
  scenarioStatus.textContent = `${scenario.severity} · ${scenario.targetPointId} · ${stage.label}（模拟）`;
  scenarioStages.replaceChildren(...scenario.stages.map((item, i) => {
    const span = document.createElement('span'); span.title = item.label;
    span.className = i < index ? 'done' : i === index ? 'active' : '';
    return span;
  }));
  updateStatusScreen(scenario.title, stage.label);
  drawStageSprite(scenario.title, `${index + 1}/5 · ${stage.label}`);
}
function showView(view) {
  if (walkMode) { walkMode = false; lastWalkMouse = null; orbit.enabled = true; document.querySelector('#walk-hint').classList.remove('show'); }
  currentView = view;
  deviceTree?.setActiveView(view);
  document.querySelectorAll('.nav-item,.mobile-tab').forEach(button => button.classList.toggle('active', button.dataset.view === view));
  document.querySelector('#view-title').textContent = viewTitles[view];
  document.querySelector('#scene-heading').textContent = ({
    campus: '已确认布局 · 院区总览', entrance: '现场门楼 · 入口外观参考', cave: '窑洞立面 · 现场照片对照', hall: '中央大厅 · 功能区漫游',
    care: '居室照护 · 护理响应路线', network: '智能化方案 · V1.3 点位', nursing: '护理站 · 工作终端与接警设备', sample: '窑洞样板房 · 床旁智能照护', triple: '3# 三人间 · 外侧卫浴与床位净距', hub: '总机房 · 运营商主干入口与网络中枢',
  })[view];
  orbit.autoRotate = false; routeActive = Boolean(activeScenario);
  layers.labels.visible = document.querySelector('[data-layer="labels"]').checked && !['cave', 'nursing', 'sample', 'triple'].includes(view);
  if (view === 'hub') layers.cabling.visible = true; // 中枢视角自动展示布线
  if (view === 'hub' && document.querySelector('[data-layer="cabling"]')) document.querySelector('[data-layer="cabling"]').checked = true;
  if (routeActive || ['care', 'network', 'nursing', 'sample', 'triple'].includes(view)) { layers.devices.visible = true; document.querySelector('[data-layer="devices"]').checked = true; }
  if (view === 'campus') { camera.position.set(48, 56, 59); orbit.target.set(0, 0, 0); roofState(roofVisible); }
  if (view === 'entrance') { camera.position.set(11, 10, 56); orbit.target.set(PLAN.entrance.x, 4.5, PLAN.entrance.z); roofState(roofVisible); }
  if (view === 'cave') { camera.position.set(0, 3.0, -17.2); orbit.target.set(0, 1.9, PLAN.north.z + PLAN.north.depth / 2); roofState(true); }
  if (view === 'hall') { camera.position.set(20, 29, 21); orbit.target.set(0, 0, 0); roofState(false); }
  if (view === 'care') { camera.position.set(-29, 34, 29); orbit.target.set(-10, 0, 0); roofState(false); }
  if (view === 'network') { camera.position.set(51, 53, 50); orbit.target.set(0, 0, 0); roofState(false); }
  if (view === 'nursing') { camera.position.set(6.3, 5.7, wing2Z(4) + 0.65); orbit.target.set(PLAN.wing2.x + 0.05, 1.20, wing2Z(4)); roofState(false); }
  if (view === 'sample') { camera.position.set(northCenters[8] - 0.76, 2.14, PLAN.north.z + 2.88); orbit.target.set(northCenters[8], 1.10, PLAN.north.z - 0.55); roofState(false); }
  if (view === 'triple') { camera.position.set(PLAN.wing3.x + 0.95, 7.2, -PLAN.wing3.depth / 2 + PLAN.wing3.depth / 7 * 2.5 + 1.35); orbit.target.set(PLAN.wing3.x, 0.45, -PLAN.wing3.depth / 2 + PLAN.wing3.depth / 7 * 2.5); roofState(false); }
  if (view === 'hub') {
    const roomZ = -PLAN.wing3.depth / 2 + PLAN.wing3.depth / 7 * 0.5;
    // 从房间对角线上方俯看，避开前墙遮挡，机房设备全景可见
    camera.position.set(PLAN.wing3.x + 6.0, 7.2, roomZ + 4.2);
    orbit.target.set(PLAN.wing3.x - 1.2, 1.20, roomZ - 1.0);
    roofState(false);
  }
  if (view === 'nursing') setDetails(meta('A08 · 护理站设备', '按 V1.3 方案展示状态屏、工作终端、本地呼叫主机、健康检测和邻近核心机柜。A08 与 A11 的隔断及设备安装位置待现场会审。', '护理站', '2# 平房内候选', 'A08', 'NURSING HUB'));
  if (view === 'sample') setDetails(meta('C-N09 · 失智样板照护房', '展示双护理床、床旁呼叫、卫浴拉绳、非成像跌倒雷达、床下睡眠监测和配发手环。图示为方案样板，不替代施工布点。', '窑洞照护房', '尺寸待测绘', 'C-N09', 'CARE SAMPLE'));
  if (view === 'triple') setDetails(meta('3-R02 · 三人照护房', '三张床沿房间横向排列，床长方向与平面图一致。卫浴已按最新反馈调整至远离中央大厅的外侧，主入口改到大厅侧；门位及净距仍需现场复尺。', '三人照护房', '3 床 · 分间尺寸待核', '3-R02', 'TRIPLE CARE ROOM'));
  if (view === 'hub') setDetails(meta('3-C01 · 园区网络中枢', '监控室即总机房：运营商主干光缆入户→ODF 配线架→核心交换/服务器/存储→UPS 后备，经主干与支线辐射全园区弱电机柜。设备外形、U 位与路由为方案示意，以深化设计为准。', '总机房 / 网络中枢', '服务商干入口', '3-C01', 'NETWORK HUB'));
  if (view === 'network') setDetails(meta('V1.3 智能化设备点位', `一期 ${Object.values(deviceCounts).reduce((sum, count) => sum + count, 0)} 件实物设备及组件已按功能区演示布置；软件、服务、实测布线与选配件另列。全部坐标为方案候选。`, '智能化方案', '点位待复核', 'V1.3', 'DEVICE PLAN'));
  orbit.update();
}
document.querySelector('#alarm-demo-btn').addEventListener('click', () => {
  const scenario = scenarios.find(item => item.id === scenarioSelect.value);
  if (!scenario) return;
  resetScenario();
  showView('care');
  const focus = setScenarioRoute(scenario);
  // 相机自动聚焦到告警点，确保出事位置和路线在画面内（可读性关键）
  if (focus) {
    orbit.target.set(focus.x, focus.y + 1.0, focus.z);
    camera.position.set(focus.x + 12, focus.y + 14, focus.z + 12);
    orbit.update();
  }
  activeScenario = { scenario, startedAt: performance.now(), stageIndex: 0 };
  routeActive = true; layers.devices.visible = true;
  document.querySelector('[data-layer="devices"]').checked = true;
  setScenarioVisuals(true);
  setDetails(meta(scenario.title, `${scenario.description} 本场景为 V1.3 方案模拟数据，不接入真实设备。`, '智能化告警演示', '点位待复核', scenario.sourceCode, scenario.targetPointId));
  renderScenarioStage(scenario, 0);
});
scenarioSelect.addEventListener('change', resetScenario);
document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
document.querySelectorAll('[data-layer]').forEach(input => input.addEventListener('change', () => {
  layers[input.dataset.layer].visible = input.checked;
  if (input.dataset.layer === 'buildings') layers.roofs.visible = input.checked;
  if (input.dataset.layer === 'devices' && !input.checked) resetScenario();
}));
document.querySelector('#roof-btn').addEventListener('click', () => {
  roofVisible = !roofVisible; roofState(roofVisible);
  document.querySelector('#roof-btn').innerHTML = roofVisible ? '<span>◫</span> 隐藏屋顶' : '<span>◫</span> 显示屋顶';
});
const keys = {};
let walkMode = false;
let lastWalkMouse = null;
const walkEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const walkForward = new THREE.Vector3();
const walkRight = new THREE.Vector3();
renderer.domElement.addEventListener('mousemove', event => {
  if (!walkMode) return;
  const current = { x: event.clientX, y: event.clientY };
  if (lastWalkMouse) {
    walkEuler.setFromQuaternion(camera.quaternion, 'YXZ');
    walkEuler.y -= (current.x - lastWalkMouse.x) * 0.0025;
    walkEuler.x = THREE.MathUtils.clamp(walkEuler.x - (current.y - lastWalkMouse.y) * 0.0025, -1.40, 1.40);
    camera.quaternion.setFromEuler(walkEuler);
  }
  lastWalkMouse = current;
});
renderer.domElement.addEventListener('mouseleave', () => { lastWalkMouse = null; renderer.domElement.style.cursor = ''; });
// 悬停反馈：命中可点击对象时显示手型光标（节流 + 仅非漫游态）
let hoverTick = 0;
renderer.domElement.addEventListener('mousemove', event => {
  if (walkMode || (++hoverTick % 3) !== 0) return;
  const rect = renderer.domElement.getBoundingClientRect();
  ndc.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const devicePick = pickDevice(raycaster, ndc);
  let clickable = Boolean(devicePick);
  if (!clickable) {
    const hit = firstVisibleHit(raycaster.intersectObjects(pickables, true));
    clickable = Boolean(hit && (hit.object.userData.title || hit.object.userData.zoneId));
  }
  renderer.domElement.style.cursor = clickable ? 'pointer' : '';
});
window.addEventListener('keydown', event => { keys[event.code] = true; if (event.code === 'Escape' && walkMode) setWalk(false); });
window.addEventListener('keyup', event => { keys[event.code] = false; });
function setWalk(on) {
  if (on) {
    const start = walkSpawn(currentView);
    roofState(false); layers.labels.visible = false;
    camera.position.set(start.x, 1.68, start.z);
    camera.lookAt(start.lookX, 1.68, start.lookZ);
    orbit.enabled = false; walkMode = true; lastWalkMouse = null;
    document.querySelector('#walk-hint').classList.add('show');
  } else {
    walkMode = false; lastWalkMouse = null; orbit.enabled = true;
    document.querySelector('#walk-hint').classList.remove('show');
    showView(currentView);
  }
}
document.querySelector('#walk-btn').addEventListener('click', () => setWalk(true));
document.querySelector('#exit-walk').addEventListener('click', () => setWalk(false));
document.querySelector('#reset-btn').addEventListener('click', () => {
  resetScenario(); setWalk(false); showView('campus');
  setDetails(meta('院区整体场景', '布局与房床映射已按确认图更新。外围 22 间居室、3# 六间三人房，共 28 间、57 床；施工尺寸仍需现场测绘。', '综合康养', '分项面积 2070.80㎡', 'NS', 'CAMPUS OVERVIEW'));
  document.querySelectorAll('.zone-row').forEach(row => row.classList.remove('active'));
});
document.querySelector('#fit-btn').addEventListener('click', () => document.querySelector('#reset-btn').click());
document.querySelector('#zoom-in').addEventListener('click', () => { camera.position.addScaledVector(camera.position.clone().sub(orbit.target).normalize(), -4); orbit.update(); });
document.querySelector('#zoom-out').addEventListener('click', () => { camera.position.addScaledVector(camera.position.clone().sub(orbit.target).normalize(), 4); orbit.update(); });

const clock = new THREE.Clock();
// 性能：场景离屏或页面隐藏时暂停渲染，回到视口再恢复（P2）
let sceneVisible = true;
try {
  const visObserver = new IntersectionObserver(entries => { sceneVisible = entries[0].isIntersecting; }, { threshold: 0.01 });
  visObserver.observe(viewport);
} catch (_) { sceneVisible = true; }

function animate() {
  requestAnimationFrame(animate);
  const rawDelta = clock.getDelta();
  if (!sceneVisible || document.hidden) return; // 消耗 delta，避免恢复时跳变
  const delta = Math.min(rawDelta, 0.08), time = clock.elapsedTime;
  if (!walkMode && !focusTween) orbit.update();
  if (selectionPin.visible) {
    const pulse = 1 + Math.sin(time * 2.8) * 0.03;
    selectionPin.scale.set(PIN_SCALE.x * pulse, PIN_SCALE.y * pulse, 1);
    selectionPin.position.y = selectionPinBaseY + Math.sin(time * 2.8) * 0.03;
  }
  layers.people.children.forEach((p, i) => { p.position.y = Math.sin(time * 1.1 + i * 1.7) * 0.018; });
  if (activeScenario) {
    const { scenario, startedAt } = activeScenario;
    const elapsed = performance.now() - startedAt;
    const index = stageAtElapsed(scenario, elapsed);
    if (index !== activeScenario.stageIndex) { activeScenario.stageIndex = index; renderScenarioStage(scenario, index); }
    const moving = index >= 2 && index < 4;
    routeLine.visible = routeGlow.visible = routeGround.visible = moving;
    // 护理员在"出发"和"到场途中"两个阶段都显示，让动线看得更完整
    routeRunner.visible = runnerHalo.visible = (index === 2 || index === 3);
    if (routeRunner.visible) {
      const t = index === 3 ? 1 : routeProgress(scenario, elapsed);
      const pos = routeCurve.getPoint(t);
      routeRunner.position.copy(pos); runnerHalo.position.copy(pos);
      runnerHalo.scale.setScalar(1 + 0.18 * Math.sin(time * 7));
    }
    alarmHalo.visible = alarmRing2.visible = alarmBeacon.visible = index < 4;
    stageSprite.visible = index < 5;
    if (index === 4 && elapsed > scenario.stages[4].atMs + 1500) { activeScenario = null; routeActive = false; setScenarioVisuals(false); }
  } else { setScenarioVisuals(false); }
  if (alarmHalo.visible) {
    const pulse = 1 + 0.22 * Math.sin(time * 5);
    alarmHalo.scale.setScalar(pulse);
    alarmRing2.scale.setScalar(1 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3)));
    alarmRing2.material.opacity = 0.65 * (0.5 - 0.5 * Math.sin(time * 3));
    alarmBeacon.material.opacity = 0.18 + 0.14 * (0.5 + 0.5 * Math.sin(time * 6));
  }
  if (walkMode) {
    const old = camera.position.clone(), speed = (keys.ShiftLeft ? 4.0 : 2.4) * delta;
    camera.getWorldDirection(walkForward); walkForward.y = 0; walkForward.normalize();
    walkRight.set(-walkForward.z, 0, walkForward.x);
    if (keys.KeyW || keys.ArrowUp) camera.position.addScaledVector(walkForward, speed);
    if (keys.KeyS || keys.ArrowDown) camera.position.addScaledVector(walkForward, -speed);
    if (keys.KeyA || keys.ArrowLeft) camera.position.addScaledVector(walkRight, -speed);
    if (keys.KeyD || keys.ArrowRight) camera.position.addScaledVector(walkRight, speed);
    if (!canWalk(old, camera.position)) camera.position.copy(old);
    camera.position.y = 1.68;
  }
  renderer.render(scene, camera);
}
animate();
function auditTableSeating() {
  const faults = [];
  for (const [index, entry] of tableFacingSeats.entries()) {
    entry.object.updateWorldMatrix(true, true);
    const seat = entry.object.getObjectByName(entry.seatName).getWorldPosition(new THREE.Vector3());
    const back = entry.object.getObjectByName(entry.backName).getWorldPosition(new THREE.Vector3());
    const target = entry.parent.localToWorld(new THREE.Vector3(entry.tableX, 0, entry.tableZ));
    const forward = seat.clone().sub(back).setY(0).normalize();
    const towardTable = target.sub(seat).setY(0).normalize();
    if (forward.dot(towardTable) < 0.98) faults.push(index);
  }
  return { checked: tableFacingSeats.length, faults };
}
const seatingAudit = auditTableSeating();
if (seatingAudit.faults.length) console.warn('桌椅朝向核验失败', seatingAudit);
// Expose a small read-only snapshot for visual review and later scene integration.
const sceneReadyMs = performance.now() - sceneBootStartedAt;
function getDeviceScreenPositions() {
  const rect = renderer.domElement.getBoundingClientRect();
  const v = new THREE.Vector3();
  return deviceInstances.map(d => {
    v.set(d.x, d.y + 0.46, d.z).project(camera);
    return {
      pointId: d.pointId, code: d.code,
      x: rect.left + (v.x + 1) * rect.width / 2,
      y: rect.top + (1 - v.y) * rect.height / 2,
      onScreen: v.z > -1 && v.z < 1 && v.x >= -1 && v.x <= 1 && v.y >= -1 && v.y <= 1,
      layerVisible: isObjectVisible(d.object),
    };
  });
}
window.__nanshiScene = Object.freeze({ plan: PLAN, roomCounts: { north: NORTH_ROOMS.length, east: EAST_ROOMS.length, wing3: WING3_ROOMS.length, wing2: WING2_ROOMS.length }, deviceCounts: Object.freeze({ ...deviceCounts }), expectedDeviceCounts, countMismatches, seatingAudit, sceneReadyMs, canWalk, navigationRegion, getDeviceTotal: () => deviceInstances.length, getDeviceScreenPositions, getDeviceAreaPaths: () => deviceInstances.map(d => ({ pointId: d.pointId, areaPath: d.areaPath })), getSelectedDeviceIndex: () => selectedDeviceIndex, getTreeState: () => ({ hasTree: Boolean(deviceTree), selected: deviceTree?.getSelected?.() ?? -1 }), focusDeviceByPointId: pointId => { const i = deviceInstances.findIndex(d => d.pointId === pointId); if (i >= 0) focusDevice(deviceInstances[i], i); return i >= 0; }, getSelectionMarker: () => ({ name: selectionPin.name, visible: selectionPin.visible, position: selectionPin.position.toArray(), scale: selectionPin.scale.toArray() }), getScenarioState: () => activeScenario ? { id: activeScenario.scenario.id, stageIndex: activeScenario.stageIndex } : null, getWheelchairAssetState: () => wheelchairAssetState, getWalkMode: () => walkMode, getCamera: () => camera.position.toArray(), getRenderStats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }), renderOnce: () => renderer.render(scene, camera) });
document.querySelector('#loading').classList.add('done');
setTimeout(() => document.querySelector('#loading')?.remove(), 600);
