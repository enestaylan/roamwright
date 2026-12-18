import * as THREE from 'three';
import {
  createFireLightWatch,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createOrbitCamera,
  createParticleNoiseTexture,
  createParticleSystem,
  createSiteSchedule,
  createPortalVeil,
  createSkyPanorama,
  createStarSphere,
  scatterInstances,
  scatterTrees,
} from 'roamwright';
import { sstep } from 'roamwright/math/scalar.js';
import { C } from 'roamwright/geometry/primitives.js';
import { createProps } from 'roamwright/geometry/props.js';
import { createParticleEmitters, shakeCamera } from 'roamwright/rendering/particle-emitters.js';
import { createParticleBursts } from 'roamwright/rendering/particle-bursts.js';
import { createGroundMarks } from 'roamwright/rendering/ground-marks.js';
import { createSmokeShadows } from 'roamwright/rendering/smoke-shadows.js';
import { FLAME_KINDS, createFlameSources } from 'roamwright/rendering/flame-sources.js';
import { perspectivePointScale } from 'roamwright/rendering/viewport.js';
import { createSkyBodies } from 'roamwright/rendering/sky-bodies.js';
import { createLashingChains } from 'roamwright/rendering/lashing-chains.js';
import { createCrumble } from 'roamwright/rendering/crumble.js';
import { initExample } from './stage.js';

const { canvas, renderer, camera, scene, worldGroup, fxScene, seed, random, noise, hash, shapes } = initExample({
  fallbackSeed: 3,
  fov: 41,
});
const houseKit = createHouseKit({ shapes });
const props = createProps({ houseKit, shapes, vnoise: noise.vnoise, hash, horse: () => {} });

const DAY = 60;
let clock = 0,
  frameNumber = 0,
  cycling = false,
  hourPhase = 0.48; // start at rich twilight dusk so fire pools, flames, smoke and landscape all read vividly

// Rolling highland terrain with a camp basin at (14, -6), a misty depression at (-26, 16) and rising ridges behind.
function groundAt(x, z) {
  const hollow = (1 - sstep(6, 20, Math.hypot(x + 26, z - 16))) * -2.2;
  const dist = Math.hypot(x - 10, z + 4);
  const rim = sstep(42, 130, dist) * (15 * noise.fbm(x * 0.011, z * 0.011, 4, 23) + 5 * noise.ridged(x * 0.007, z * 0.007, 3, 11));
  return 0.5 * Math.sin(x * 0.045) * Math.cos(z * 0.04) + hollow + rim;
}
function soil(x, z, out) {
  const k = 0.8 + 0.35 * noise.fbm(x * 0.05, z * 0.05, 3, 1);
  const camp = 1 - sstep(14, 26, Math.hypot(x - 14, z + 6));
  out[0] = (0.14 + 0.09 * camp) * k;
  out[1] = (0.17 + 0.02 * camp) * k;
  out[2] = (0.09 + 0.02 * camp) * k;
}

const land = new THREE.PlaneGeometry(460, 460, 160, 160).rotateX(-Math.PI / 2),
  points = land.attributes.position,
  colours = new Float32Array(points.count * 3),
  rgb = [0, 0, 0];
for (let i = 0; i < points.count; i++) {
  const x = points.getX(i),
    z = points.getZ(i);
  points.setY(i, groundAt(x, z));
  soil(x, z, rgb);
  colours.set(rgb, i * 3);
}
land.setAttribute('color', new THREE.BufferAttribute(colours, 3));
land.computeVertexNormals();
const groundMesh = new THREE.Mesh(land, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }));
groundMesh.receiveShadow = true;
worldGroup.add(groundMesh);

// Build real camp tents, braziers, woodpiles and boulders around the fires so the warm point lights catch 3D geometry.
const propKit = houseKit.kitNew();
const sites = [];
const campCenter = { x: 14, z: -6 };
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2 + random() * 0.22;
  const r = 11 + random() * 4.5;
  const x = campCenter.x + Math.cos(a) * r,
    z = campCenter.z + Math.sin(a) * r;
  const isBrazier = i % 2 === 0;
  sites.push({
    type: 'fire',
    kind: isBrazier ? 'brazier' : 'fire',
    x,
    y: groundAt(x, z) + (isBrazier ? 0.95 : 0.35),
    z,
    size: 1.05 + random() * 0.65,
    rate: 16,
  });
  if (isBrazier) {
    houseKit.kitAt(propKit, x, groundAt(x, z), z, a, false, (B, R) => props.propBrazier(B, R), random);
  } else {
    const wx = x + Math.cos(a + 0.5) * 1.9,
      wz = z + Math.sin(a + 0.5) * 1.9;
    houseKit.kitAt(propKit, wx, groundAt(wx, wz), wz, a, false, (B, R) => props.propWoodpile(B, R), random);
  }
  const tr = r + 6.5;
  const tx = campCenter.x + Math.cos(a + 0.16) * tr,
    tz = campCenter.z + Math.sin(a + 0.16) * tr;
  const yaw = Math.atan2(campCenter.x - tx, campCenter.z - tz);
  houseKit.kitAt(
    propKit,
    tx,
    groundAt(tx, tz),
    tz,
    yaw,
    false,
    i === 0 ? (B, R) => props.propPavilion(B, R, 7) : (B, R) => props.propTent(B, R, C(0xb8a688, 0.1, R)),
    random,
  );
}
sites.push(
  { type: 'smoke', x: 38, y: groundAt(38, 16), z: 16, size: 5.5, rate: 6 },
  { type: 'smoke', x: 4, y: groundAt(4, -34), z: -34, size: 3.2, rate: 7 },
  { type: 'mist', x: -26, z: 16, r: 15, size: 7.5, rate: 5 },
  // dark wisps of its own colour and density creeping before the gateway (the `gateway` view): a mist site's tint and thick
  { type: 'mist', x: -40, z: 23, r: 4.5, size: 2.2, rate: 3, tint: [0.035, 0.035, 0.045], thick: 3.2 },
);

createHouseKitMeshes({ materials: createHouseKitMaterials({ doubleSide: true }) }).kitStatic(propKit, worldGroup);

// A dark iron pot simmering inside the ring of fires, on the side the camp view looks from, steam breathing off it in soft pale
// wisps (the `vapour` burst), which stay pale by night as by day.
const POT = { x: campCenter.x - 6, z: campCenter.z + 6.5, y: groundAt(campCenter.x - 6, campCenter.z + 6.5) },
  pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.32, 0.55, 16),
    new THREE.MeshStandardMaterial({ color: 0x1e1c1a, roughness: 0.6, metalness: 0.6 }),
  );
pot.position.set(POT.x, POT.y + 0.3, POT.z);
pot.castShadow = true;
worldGroup.add(pot);
let nextSteam = 0;

// A stone gateway on the far lip of the mist hollow, its opening filled by a slowly turning veil of grey mist: a gate into
// another realm. Its jambs and arch are coursed blocks; the veil is one draw (createPortalVeil).
const GATE = { x: -44, z: 22, width: 5.2, height: 7.4, yaw: 1.1 },
  gateway = new THREE.Group(),
  gateStone = new THREE.MeshStandardMaterial({ color: 0x6e6a62, roughness: 0.92 }),
  block = new THREE.BoxGeometry(1, 1, 1);
gateway.position.set(GATE.x, groundAt(GATE.x, GATE.z) - 0.2, GATE.z);
gateway.rotation.y = GATE.yaw;
for (const side of [-1, 1])
  for (let course = 0; course < 9; course++) {
    const stone = new THREE.Mesh(block, gateStone),
      spring = GATE.height - GATE.width / 2;
    stone.scale.set(1.3 - (course % 2) * 0.12, spring / 9 - 0.04, 1.5);
    stone.position.set(side * (GATE.width / 2 + 0.62), (course + 0.5) * (spring / 9), 0);
    gateway.add(stone);
  }
for (let i = 0; i < 11; i++) {
  const angle = ((i + 0.5) / 11) * Math.PI,
    stone = new THREE.Mesh(block, gateStone),
    r = GATE.width / 2 + 0.62;
  stone.scale.set(1.24, (Math.PI * r) / 11 - 0.05, 1.5);
  stone.position.set(Math.cos(angle) * r, GATE.height - GATE.width / 2 + Math.sin(angle) * r, 0);
  stone.rotation.z = angle;
  gateway.add(stone);
}
for (const stone of gateway.children) stone.castShadow = stone.receiveShadow = true;
const veil = createPortalVeil({ width: GATE.width, height: GATE.height, parent: gateway }),
  // or the gate held shut by a river stopped where it stands: a wall of standing water in the same opening
  waterVeil = createPortalVeil({ kind: 'water', width: GATE.width, height: GATE.height, parent: gateway });
waterVeil.mesh.visible = false;
worldGroup.add(gateway);

// An otherworld's night over the same hills: strange stars, swirls of glowing mist, a sun and a pale world (createStarSphere).
const strangeSky = createStarSphere({
  radius: 400,
  seed: seed + 5,
  bodies: [
    { direction: [-0.6, 0.35, -0.7], size: 0.035, color: [1.6, 0.9, 0.5], glow: 1 },
    { direction: [0.2, 0.42, -0.9], size: 0.07, color: [0.55, 0.62, 0.7] },
  ],
});
strangeSky.mesh.visible = false;
scene.add(strangeSky.mesh);

// A second sun and two worlds over the day's own sky (createSkyBodies): a small blue sun high, a great magenta-lit world low.
const twinSuns = createSkyBodies({
  bodies: [
    { direction: [0.15, 1, 0.2], size: 0.022, color: [1.1, 1.45, 2.4], glow: 1 },
    { direction: [-0.7, 0.4, -0.5], size: 0.07, color: [0.7, 0.34, 0.56] },
    { direction: [0.35, 0.3, -0.9], size: 0.03, color: [0.66, 0.66, 0.7] },
  ],
});
twinSuns.mesh.visible = false;
scene.add(twinSuns.mesh);

// Chains of black iron lashing down out of the sky onto the hills and drawing back up (createLashingChains), dust where they land.
const lashing = createLashingChains({ parent: scene, chains: 6, links: 40, linkLength: 1.4, onStrike: at => dustAt(at) });

// Boulders and pines ringing the hillside behind the camp and misty hollow.
scatterInstances({
  geometries: [shapes.rock.clone().scale(1.4, 0.9, 1)],
  parent: worldGroup,
  material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, flatShading: true }),
  attempts: 24,
  maxPerBucket: 24,
  random,
  sample: () => {
    const a = random() * Math.PI * 2,
      r = 25 + random() * 24;
    return [campCenter.x + Math.cos(a) * r, campCenter.z + Math.sin(a) * r];
  },
  groundAt,
  sink: 0.1,
  scaleRange: [0.6, 1.3],
  colorAt: color => color.fromArray(C(0x6e6a62, 0.15, random)),
});

scatterTrees({
  parent: worldGroup,
  noise,
  hash,
  seed,
  random,
  groundAt,
  attempts: 160,
  maxPerSpecies: 70,
  species: ['conifer'],
  scaleRange: [0.95, 0.8],
  sink: 0.15,
  roughness: 0.9,
  sample: () => {
    const a = random() * Math.PI * 2;
    const r = 32 + random() * 68;
    const tx = campCenter.x + Math.cos(a) * r;
    const tz = campCenter.z + Math.sin(a) * r;
    return Math.hypot(tx + 26, tz - 16) < 20 ? null : [tx, tz];
  },
});

// Particles, noise sheet, and effect systems.
const noiseTexture = createParticleNoiseTexture({ noise, size: 128 });

const pointScale = { value: 600 },
  particles = createParticleSystem({
    scene: fxScene,
    pointScale,
    elapsed: () => clock,
    noiseTexture: () => noiseTexture,
    sceneDepth: { uDepth: { value: null }, uDepthPx: { value: new THREE.Vector2(1, 1) }, uSoft: { value: 0 } },
  }),
  pools = { alpha: particles.makeParticles(3200, false), additive: particles.makeParticles(5000, true) },
  emit = createParticleEmitters({ spawn: particles.spawn, put: particles.pSpawn });

let daylight = 0.2;
const schedule = createSiteSchedule(),
  send = s =>
    s.type === 'mist'
      ? emit.mist(s, groundAt, daylight, pools.alpha)
      : s.type === 'smoke'
        ? emit.smoke(s, pools.alpha)
        : emit.fire(s, pools.additive, pools.alpha);

const { sourceOf, flicker, hourShare } = createFlameSources({ kinds: FLAME_KINDS });
const lights = createFireLightWatch({
  parent: scene,
  camera,
  sites,
  flameOf: s => (s.glow ??= sourceOf(s, s.type === 'fire' ? 'fire' : 'lantern', 1.1)),
  flicker,
  hourShare,
  elapsed: () => clock,
  frame: () => frameNumber,
  spaceId: () => 'world',
  ground: groundAt,
  openLight: () => 0.25 + daylight,
  direct: () => daylight > 0.5,
});
lights.build('high');
const shadows = createSmokeShadows({ parent: scene, noise: noise.tfbm });
shadows.build();
const marks = createGroundMarks({ parent: scene, ground: groundAt, groundColor: soil, noise: noise.tfbm });
marks.build();
const bursts = createParticleBursts({ spawn: particles.spawn, put: particles.pSpawn, pools, groundColor: soil, flash: lights.flash });
const shake = { shake: 0, shakeT: 0, shakeDur: 1, off: new THREE.Vector3() };
const BURSTS = [
  ['fire', 'scorch', 50, 2.2, 7],
  ['dust', 'earth', 60, 2.4, 4.5],
  ['fire', 'scorch', 85, 2.8, 9.5],
];
let nextBurst = 4.5,
  burstIndex = 0;

// A stone column at the camp's edge that crumbles where it stands, its chunks falling to dust and rubble round its foot, and
// stands again a few seconds after.
const COLUMN = { x: 2, z: 3, radius: 0.36, height: 6.4 },
  columnStone = new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.82 }),
  column = new THREE.Mesh(new THREE.CylinderGeometry(COLUMN.radius, COLUMN.radius * 1.06, COLUMN.height, 20), columnStone),
  crumble = createCrumble({
    radius: COLUMN.radius,
    height: COLUMN.height,
    material: new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    colours: [0xd8cdb8, 0xc9bda6, 0xb8ab94],
    seed,
  });
const columnFoot = groundAt(COLUMN.x, COLUMN.z);
column.position.set(COLUMN.x, columnFoot + COLUMN.height / 2, COLUMN.z);
column.castShadow = column.receiveShadow = true;
crumble.mesh.position.set(COLUMN.x, columnFoot, COLUMN.z);
worldGroup.add(column, crumble.mesh);
let standAgain = -1;
function crumbleColumn() {
  crumble.start();
  bursts.burst('dust', COLUMN.x, columnFoot + COLUMN.height * 0.6, COLUMN.z, 60, 2.2, 2.5);
  standAgain = -1;
}
function tendColumn(dt) {
  if (crumble.update(dt)) {
    column.visible = crumble.holding();
    if (!column.visible && standAgain < 0) {
      standAgain = clock + crumble.duration + 4;
      bursts.burst('dust', COLUMN.x, columnFoot + 0.4, COLUMN.z, 50, 2.6, 1.6);
    }
  } else if (standAgain > 0 && clock > standAgain) {
    crumble.reset();
    column.visible = true;
    standAgain = -1;
  }
}

function fireBurst() {
  const [kind, mark, n, size, speed] = BURSTS[burstIndex++ % BURSTS.length],
    x = campCenter.x + (random() - 0.5) * 14,
    z = campCenter.z + (random() - 0.5) * 14,
    y = groundAt(x, z);
  bursts.burst(kind, x, y + 0.5, z, n, size, speed);
  marks.addMark(mark, x, y, z, size * 1.1);
  if (n >= 80) {
    shake.shake = 0.35;
    shake.shakeT = shake.shakeDur = 0.65;
  }
}

// Where a lashing chain lands: a burst of dust and a scar on the ground.
function dustAt(at) {
  bursts.burst('dust', at[0], at[1] + 0.5, at[2], 40, 2, 4);
  marks.addMark('earth', at[0], at[1], at[2], 2.4);
}

const duskSky = createSkyPanorama(noise, {
  zenith: [0.09, 0.14, 0.27],
  horizon: [0.58, 0.4, 0.31],
  ground: [0.16, 0.14, 0.13],
  cloudColor: [0.68, 0.45, 0.34],
  sunGlow: [1.0, 0.65, 0.32],
  sunDir: [-0.82, 0.08, -0.56],
  cloudCover: 0.52,
  stars: 0.45,
});

scene.fog = new THREE.FogExp2(0x463d44, 0.0038);
const skyColor = new THREE.Color(),
  sun = new THREE.DirectionalLight(0xffb478, 1.4),
  hemi = new THREE.HemisphereLight(0x7c8ea8, 0x2c2822, 0.55),
  sunDirection = new THREE.Vector3();
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 180 });
sun.shadow.normalBias = 0.06;
scene.add(sun, hemi);

const views = {
  camp: { eye: [-12, 11.5, 22], target: [14, 2.2, -5] },
  plumes: { eye: [-24, 24, 48], target: [18, 4, 2] },
  hollow: { eye: [-6, 8, 38], target: [-26, 0.5, 16] },
  gateway: { eye: [-24, 4.5, 33], target: [-44, 4, 21] },
};

const rig = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: 'camp',
  groundAt,
  minClearance: 1.4,
  minDistance: 6,
  maxDistance: 200,
  onDraw: () => {},
});

document.querySelector('#burst').addEventListener('click', fireBurst);
document.querySelector('#crumble').addEventListener('click', crumbleColumn);
const sunsBtn = document.querySelector('#twin-suns');
sunsBtn.addEventListener('click', () => {
  twinSuns.mesh.visible = !twinSuns.mesh.visible;
  sunsBtn.setAttribute('aria-pressed', String(twinSuns.mesh.visible));
});
document.querySelector('#lash').addEventListener('click', () => {
  for (let k = 0; k < 3; k++) {
    const x = -10 + Math.random() * 40,
      z = -20 + Math.random() * 30;
    lashing.strike([x + 8, 70, z - 30], [x, groundAt(x, z), z], [Math.random() - 0.5, 0, Math.random() - 0.5]);
  }
});
const waterBtn = document.querySelector('#water-gate');
waterBtn.addEventListener('click', () => {
  waterVeil.mesh.visible = !waterVeil.mesh.visible;
  veil.mesh.visible = !waterVeil.mesh.visible;
  waterBtn.setAttribute('aria-pressed', String(waterVeil.mesh.visible));
});
const skyBtn = document.querySelector('#strange-sky');
skyBtn.addEventListener('click', () => {
  strangeSky.mesh.visible = !strangeSky.mesh.visible;
  skyBtn.setAttribute('aria-pressed', String(strangeSky.mesh.visible));
});
const modeBtn = document.querySelector('#time-mode');
modeBtn.addEventListener('click', () => {
  cycling = !cycling;
  modeBtn.setAttribute('aria-pressed', String(cycling));
  modeBtn.textContent = cycling ? 'Hold dusk' : 'Cycle day';
});

function updatePointScale() {
  pointScale.value = perspectivePointScale(renderer.domElement.height, camera.fov);
}
window.addEventListener('resize', updatePointScale);
updatePointScale();

function stepSim(dt) {
  clock += dt;
  frameNumber++;
  if (cycling) hourPhase = (hourPhase + dt / DAY) % 1;
  const angle = hourPhase * Math.PI * 2;
  sunDirection.set(Math.cos(angle) * 0.72, Math.sin(angle), -0.52).normalize();
  daylight = THREE.MathUtils.smoothstep(sunDirection.y, -0.06, 0.28);
  sun.position.copy(sunDirection).multiplyScalar(80);
  sun.intensity = 2.4 * daylight;
  sun.color.setRGB(1, 0.65 + 0.3 * daylight, 0.4 + 0.45 * daylight);
  hemi.intensity = 0.22 + 1.05 * daylight;
  veil.update(clock, 0.35 + 0.65 * daylight);
  waterVeil.update(clock, 0.35 + 0.65 * daylight);
  strangeSky.update(clock);
  lashing.update(clock);
  if (strangeSky.mesh.visible) {
    // under the strange sky the hills lie in its starlight, and nothing of the day's sky shows behind it
    sun.intensity = 0.15;
    hemi.intensity = 0.3;
    skyColor.setRGB(0.02, 0.02, 0.035);
    scene.background = skyColor;
  } else if (!cycling) {
    scene.background = duskSky;
    skyColor.setRGB(0.32, 0.26, 0.28);
  } else {
    skyColor.setRGB(0.04 + 0.58 * daylight, 0.05 + 0.66 * daylight, 0.09 + 0.72 * daylight);
    scene.background = skyColor;
  }
  scene.fog.color.copy(skyColor);
  const U = particles.fxU;
  U.uTime.value = clock;
  U.uFog.value.copy(skyColor);
  U.uFogD.value = scene.fog.density;
  U.uLight.value = 0.28 + 0.72 * daylight;
  U.uSunW.value.copy(sunDirection);
  U.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity);
  U.uSkyC.value.copy(hemi.color).multiplyScalar(hemi.intensity);
  U.uGndC.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity);
  U.uWind.value.set(1.4, 0.5);
  schedule.run(sites, 'world', camera.position.x, camera.position.z, dt, 1, 1, send);
  if (clock > nextSteam) {
    bursts.burst('vapour', POT.x, POT.y + 0.62, POT.z, 2, 0.5);
    nextSteam = clock + 0.35;
  }
  if (clock > nextBurst) {
    fireBurst();
    nextBurst = clock + 4.5 + random() * 3.5;
  }
  tendColumn(dt);
  shakeCamera(shake, camera.position, dt);
  lights.update(dt, 1 - daylight);
  marks.update(dt);
  shadows.update(
    sites,
    camera.position.x,
    camera.position.z,
    sunDirection,
    daylight,
    1.4,
    0.5,
    groundAt,
    -Infinity,
    s => s.type === 'smoke',
  );
  particles.pFlush(pools.additive);
  particles.pFlush(pools.alpha);
}

// Pre-warm two seconds of flames, smoke columns, mist and firelight so the opening still is alive.
for (let i = 0; i < 40; i++) stepSim(0.05);

const timer = new THREE.Timer();
function draw() {
  timer.update();
  stepSim(Math.min(timer.getDelta(), 0.1));
  rig.clampCamera();
  renderer.render(scene, camera);
  renderer.autoClear = false;
  renderer.render(fxScene, camera);
  renderer.autoClear = true;
  requestAnimationFrame(draw);
}
draw();
