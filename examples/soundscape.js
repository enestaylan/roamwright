import * as THREE from 'three';
import {
  createDaylightSky,
  createFigureAssembler,
  createFigureBuilder,
  createFigurePose,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createOrbitCamera,
  createScriptFoley,
  createShipKit,
  createShipMeshes,
  createSimpleWater,
  createSoundscape,
  createStrideFoley,
  figureActor,
  GeometryBuilder,
  geometryOf,
  mulberry32,
  rigHorse,
  scatterTrees,
  SHIP_PRESETS,
} from 'roamwright';
import { sstep } from 'roamwright/math/scalar.js';
import { C, TRS } from 'roamwright/geometry/primitives.js';
import { oneOf } from 'roamwright/geometry/ship-kit.js';
import { createProps } from 'roamwright/geometry/props.js';
import { createReeds } from 'roamwright/rendering/plant-reeds.js';
import { createWind } from 'roamwright/motion/wind.js';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { initExample } from './stage.js';

const { canvas, renderer, camera, scene, worldGroup, seed, random, noise, hash, shapes } = initExample({
  fallbackSeed: 42,
  fov: 40,
});

// Lakeside shoreline transitioning west-to-east across the 5 stride surfaces:
// water (x < -12), wet mud (-12..-8), beach sand (-8..-4), dressed flagstones (-4..0), and meadow earth (x > 0).
const WATER_Y = 0.0;
function coveOffset(x, z) {
  return x + 12 + 2.5 * Math.sin(z * 0.09);
}
function groundAt(x, z) {
  const cove = coveOffset(x, z);
  if (cove < 0) return Math.max(-2.6, cove * 0.14);
  const shore = 0.42 * sstep(0, 7.5, cove);
  const backHills =
    sstep(14, 72, Math.hypot(x - 6, z + 18)) *
    sstep(-8, 8, x) *
    (14 * noise.fbm(x * 0.015, z * 0.015, 4, 21) + 5 * noise.ridged(x * 0.01, z * 0.01, 3, 7));
  return shore + backHills;
}

const mudCol = new THREE.Color(0x645a49),
  dampSandCol = new THREE.Color(0x9a8c6e),
  sandCol = new THREE.Color(0xb6a47f),
  stoneCol = new THREE.Color(0x9b9588),
  grassCol = new THREE.Color(0x6d7e4c),
  meadowCol = new THREE.Color(0x849059),
  turfCol = new THREE.Color();
const terrain = createHeightfieldMesh({
  size: 280,
  segs: 160,
  heightAt: groundAt,
  colorAt: (x, y, z, up, out) => {
    const g = noise.fbm(x * 0.06, z * 0.06, 3, 11);
    const edgeNoise = 1.6 * (noise.fbm(x * 0.09, z * 0.09, 3, 5) - 0.5);
    const shore = coveOffset(x, z) + edgeNoise;
    const onPad = (1 - sstep(2.4, 5.0, Math.abs(z - 1.5))) * (1 - sstep(1.6, 4.2, Math.abs(x + 2.0)));
    turfCol.copy(grassCol).lerp(meadowCol, g);
    if (shore < 2.2) {
      out.copy(mudCol).lerp(dampSandCol, sstep(0.4, 2.2, shore));
    } else if (shore < 6.5) {
      out.copy(dampSandCol).lerp(sandCol, sstep(2.2, 5.2, shore));
    } else {
      const grassMix = sstep(6.5, 13.5, shore);
      out.copy(sandCol).lerp(turfCol, grassMix);
    }
    out.lerp(stoneCol, onPad * 0.55);
    out.multiplyScalar(0.88 + 0.2 * noise.vnoise(x * 0.35, z * 0.35, 19));
  },
});
worldGroup.add(terrain);

// Shimmering lake water covering the western shore.
const { mesh: lakeMesh, timeUniform: waterTime } = createSimpleWater({
  width: 240,
  depth: 280,
  segs: 80,
  level: WATER_Y,
  depthAt: (x, z) => Math.max(0, WATER_Y - groundAt(x - 110, z)),
  shallowColor: 0x6ba29b,
  deepColor: 0x245a6b,
  opacity: 0.9,
});
lakeMesh.position.x = -110;
worldGroup.add(lakeMesh);

// Timber jetty, flagstone stepping stones and shoreline boulders.
const shoreBuild = new GeometryBuilder();
shoreBuild.box(-14.5, 0.55, -5.5, 9.5, 0.16, 2.4, C(0x745c44, 0.08, random));
for (const px of [-18.5, -15.5, -12.5, -10]) {
  for (const pz of [-6.5, -4.5]) {
    shoreBuild.box(px, -1.0, pz, 0.22, 1.85, 0.22, C(0x4b3b2c, 0.08, random));
  }
}
// Flagstone paving slab crossing x in [-4, 0] so the stone strip reads unmistakably.
for (let fx = -3.7; fx <= -0.3; fx += 0.85) {
  for (let fz = -0.2; fz <= 3.2; fz += 0.85) {
    shoreBuild.box(fx, groundAt(fx, fz) + 0.03, fz, 0.78, 0.07, 0.78, C(0xa69f90, 0.07, random));
  }
}
for (let i = 0; i < 20; i++) {
  const rx = -13 + random() * 26,
    rz = -14 + random() * 24;
  if (Math.abs(rz - 1.5) < 4.5) continue;
  const s = 0.35 + random() * 0.85;
  shoreBuild.add(shapes.rock, C(0x848076, 0.16, random), TRS(rx, groundAt(rx, rz) - 0.08, rz, s * 1.4, s * 0.75, s, random() * Math.PI));
}
const shoreMesh = shoreBuild.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), worldGroup);
shoreMesh.castShadow = shoreMesh.receiveShadow = true;

// Moored rowing boat at the timber jetty, plus camp props on the meadow bank.
const shipKit = createShipKit({ hash });
const { buildShip } = createShipMeshes({ kit: shipKit });
const boat = buildShip(oneOf(SHIP_PRESETS.rowingBoat, random), { riding: true });
boat.group.position.set(-16.5, 0, -2.5);
boat.group.rotation.y = 0.35;
boat.group.traverse(o => {
  if (o.isMesh) o.castShadow = true;
});
worldGroup.add(boat.group);

const houseKit = createHouseKit({ shapes });
const props = createProps({ houseKit, shapes, vnoise: noise.vnoise, hash, horse: () => {} });
const propKit = houseKit.kitNew();
houseKit.kitAt(propKit, 7.5, groundAt(7.5, -5.5), -5.5, -0.45, false, (B, R) => props.propTent(B, R, C(0xbfa987, 0.09, R)), random);
houseKit.kitAt(propKit, 3.2, groundAt(3.2, -3.5), -3.5, 0.2, false, (B, R) => props.propBrazier(B, R), random);
houseKit.kitAt(propKit, 5.2, groundAt(5.2, -2.2), -2.2, 0.5, false, (B, R) => props.propWoodpile(B, R), random);
houseKit.kitAt(propKit, -6.5, groundAt(-6.5, -5.5), -5.5, 0.2, false, props.propCrates, random);
createHouseKitMeshes({ materials: createHouseKitMaterials({ doubleSide: true }) }).kitStatic(propKit, worldGroup);

// Trees framing the lakeside meadow and swaying reeds along the water's edge.
scatterTrees({
  parent: worldGroup,
  noise,
  hash,
  seed,
  random,
  groundAt,
  attempts: 85,
  maxPerSpecies: 30,
  sample: () => {
    const tx = -4 + random() * 68;
    const tz = -48 + random() * 76;
    return tx < 12 && Math.abs(tz) < 10 ? null : [tx, tz];
  },
});

const reedTime = new THREE.Uniform(0);
const reedWind = new THREE.Uniform(new THREE.Vector3(0.9, 0, 0.4));
const { reedModels, meshReedBeds } = createReeds({ uTime: reedTime, uWind: reedWind });
const reedBed = [];
for (let i = 0; i < 55; i++) {
  const rz = -18 + random() * 34;
  if (Math.abs(rz - 1.5) < 3.2) continue;
  const rx = -13.2 + random() * 3.0;
  reedBed.push([rx, Math.max(-0.25, groundAt(rx, rz)), rz, 0.85 + random() * 0.5, random() * 6.28, 0.8 + random() * 0.2]);
}
meshReedBeds(worldGroup, [reedBed], reedModels(mulberry32(seed)));

// Procedural walker + horse who physically cross the five surfaces when Walk or Ride is pressed.
const LOOK = {
  h: 1,
  w: 1,
  skin: 0xc7a383,
  hair: 0x3b2a1e,
  hairStyle: 'short',
  garb: 'leather',
  c1: 0x5c4732,
  c2: 0x2e241a,
  cloak: 0x36524a,
  item: 'sword',
  beard: 1,
  horse: 0x6c4226,
  saddle: 0x6b2c26,
};
const figMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 });
const { kit: figKit, buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({
  material: figMat,
  holds: figKit.holds,
  mount: L => rigHorse(figMat, L.horse, L.saddle, true, 'riding', true, [2, 0]),
});
const makeBody = lvl => {
  const b = buildBody(LOOK, seed, lvl);
  return { ...b, geo: geometryOf(b.parts) };
};
const figure = assembleFigure(LOOK, 'human', makeBody(1), makeBody(0));
figure.lo.visible = false;
figure.group.traverse(o => {
  if (o.isMesh) o.castShadow = true;
});
worldGroup.add(figure.group);
const walker = figureActor(figure, { id: 'traveller', look: LOOK, seed: 0.42, phase: 0.9, breath: 0.4, weightRate: 0.45 });
walker.x = -2.2;
walker.z = 1.5;
walker.yaw = Math.PI * 0.35;
const { wind, update: updateWind } = createWind({ speed: 2.0, direction: 0.5 });
let simTime = 0;
const motion = createFigurePose({ ground: groundAt, wind, clock: () => simTime });
motion.setAfoot(walker, 'beside');

// Visual acoustic rings expanding where voices or footsteps fire.
const ringGeo = new THREE.RingGeometry(0.32, 0.42, 32).rotateX(-Math.PI / 2);
const activeRings = [];
function pulseAt(x, z, hex = 0xffe4a8) {
  const mat = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(ringGeo, mat);
  mesh.position.set(x, Math.max(WATER_Y, groundAt(x, z)) + 0.08, z);
  worldGroup.add(mesh);
  activeRings.push({ mesh, age: 0 });
}

// Soundscape, stride foley and script foley wired to the live 3D camera listener.
const listenerPos = { x: 0, y: 1.7, z: 0 };
const sound = createSoundscape({
  listenerAt: () => {
    listenerPos.x = camera.position.x;
    listenerPos.y = camera.position.y;
    listenerPos.z = camera.position.z;
    return listenerPos;
  },
  listenerMatrix: () => camera.matrixWorld.elements,
  voices: {
    fanfare() {
      this.tone(196, 0, 3, 0.12);
      this.tone(293.7, 0.1, 3, 0.08);
      this.tone(784, 0.6, 1.8, 0.02);
    },
  },
});

const $ = id => document.getElementById(id);
const bearing = $('bearing'),
  distance = $('distance');
function where() {
  const a = (Number(bearing.value) * Math.PI) / 180,
    d = Number(distance.value);
  return [Math.sin(a) * d, 1.2, -Math.cos(a) * d];
}
for (const [input, out, unit] of [
  [bearing, $('bearing-out'), '°'],
  [distance, $('distance-out'), ' m'],
]) {
  input.addEventListener('input', () => (out.value = input.value + unit));
}

$('mute').addEventListener('click', event => {
  sound.mute(!sound.muted);
  event.target.setAttribute('aria-pressed', String(!sound.muted));
  event.target.textContent = sound.muted ? 'Sound on' : 'Sound off';
});
const tray = $('tray');
$('toggle-tray').addEventListener('click', event => {
  const open = tray.hidden;
  tray.hidden = !open;
  event.target.setAttribute('aria-pressed', String(open));
});

const VOICES = {
  'Footstep, earth': s => s.footstep('earth', 1),
  'Footstep, sand': s => s.footstep('sand', 1),
  'Footstep, stone': s => s.footstep('stone', 1),
  'Footstep, boards': s => s.footstep('wood', 1),
  'Hoofbeat (gallop)': s => s.hoofbeat(...where(), 9),
  Splash: s => s.splash(2),
  'Blade on blade': s => s.clash(false, false),
  'Heavy shield blow': s => s.clash(true, true),
  'Draw blade': s => s.drawBlade(false),
  'Sheathe blade': s => s.sheatheBlade(false),
  'Loose bow': s => s.bowLoose(false),
  'Arrow volley': s => s.bowLoose(true),
  Rustle: s => s.rustle(true),
  Thud: s => s.thud(0.4),
  Boom: s => s.boom(0.6),
  Crack: s => s.crack(0.1),
  Swish: s => s.swish(),
  Drone: s =>
    s.drone(
      2,
      { type: 'sawtooth', frequency: 120, glide: 0.86, cutoff: 620, gain: 0.05, attack: 0.25 },
      { frequency: 650, q: 0.8, gain: 0.06, attack: 0.2 },
    ),
  Gull: s => s.gull(1),
  Songbird: s => s.song(1),
  Crow: s => s.caw(1),
  Hammer: s => s.hammer(1),
  Creak: s => s.creak(1),
  Crickets: s => s.crickets(1),
  'Ship timbers': s => s.timberCreak(1),
  'Fanfare (custom)': s => s.fanfare(),
};
for (const [name, play] of Object.entries(VOICES)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name;
  button.addEventListener('click', () => {
    if (sound.muted) $('mute').click();
    const [x, y, z] = where();
    pulseAt(x, z, 0xffd577);
    if (name.startsWith('Hoofbeat')) play(sound);
    else sound.placed(x, y, z, () => play(sound), 1000);
  });
  $('voices').append(button);
}

const levels = { wind: 0.06, water: 0.2, crowd: 0.12, talk: 0.05, rain: 0.5, battle: 0.085 };
for (const [name, level] of Object.entries(levels)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name[0].toUpperCase() + name.slice(1);
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => {
    if (sound.muted) $('mute').click();
    const on = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(on));
    sound.bedTo(name, on ? level : 0, 0.5);
  });
  $('beds').append(button);
}

const surface = { kind: 'earth', audioKind: 'earth', waterY: -Infinity };
function surfaceAt(x) {
  surface.kind = x < -12 ? 'water' : x < -8 ? 'mud' : x < -4 ? 'sand' : x < 0 ? 'stone' : 'earth';
  surface.audioKind = surface.kind === 'sand' || surface.kind === 'stone' ? surface.kind : 'earth';
  surface.waterY = surface.kind === 'water' ? 0.3 : -Infinity;
  return surface;
}
const lines = [];
const note = text => {
  lines.push(text);
  if (lines.length > 30) lines.shift();
  $('foley').textContent = lines.join('\n');
};
const foley = createStrideFoley({
  sound,
  surfaceAt,
  groundAt,
  listenerAt: () => listenerPos,
  burst: (kind, x, y, z, count) => {
    note(`${kind} ×${count} at x ${x.toFixed(1)} (${surfaceAt(x).kind})`);
    pulseAt(x, z, kind === 'spray' ? 0x8be2e6 : 0xebd7a8);
  },
  print: (kind, x, y, z, yaw, scale, wet) => note(`${wet ? 'wet ' : ''}${kind} print at x ${x.toFixed(1)}`),
  gait: w => (w.mount ? 'hooves' : 'feet'),
});

const scriptFoley = createScriptFoley({
  sound,
  walkerOf: () => walker,
  pointOf: (spec, anchor, out) => {
    out.x = anchor.x + spec[0];
    out.y = anchor.y + spec[1];
    out.z = anchor.z + spec[2];
    return true;
  },
  sheathed: () => true,
});
const SCRIPT = [
  [0, 'act', 'someone', 'draw'],
  [0.8, 'act', 'someone', 'flinch'],
  [1.6, 'pose', 'someone', 'guard'],
  [2.4, 'pose', 'someone', 'kneel'],
  [3.2, 'burst', 'spray', [-13, 0, 0], null, 2],
  [4.0, 'burst', 'dust', [2, 0, 0], null, 4],
];
$('script').addEventListener('click', () => {
  if (sound.muted) $('mute').click();
  for (const step of SCRIPT) {
    setTimeout(() => {
      scriptFoley(step, walker);
      pulseAt(walker.x, walker.z, 0xffd577);
    }, step[0] * 1000);
  }
});

let crossing = false;
function crossShore(mounted) {
  if (sound.muted) $('mute').click();
  lines.length = 0;
  walker.x = -15.5;
  walker.z = 1.5;
  walker.yaw = Math.PI / 2;
  if (mounted && !walker.mount) motion.setAfoot(walker, false);
  else if (!mounted && walker.mount) motion.setAfoot(walker, 'beside');
  const pace = mounted ? 6.5 : 1.9;
  walker.move = motion.newMove(walker, 7.5, 1.5, 23 / pace);
  foley.begin();
  foley.follow(walker);
  crossing = true;
}
$('walk').addEventListener('click', () => crossShore(false));
$('ride').addEventListener('click', () => crossShore(true));

createDaylightSky({
  scene,
  renderer,
  noise,
  sky: { sunDir: [-0.62, 0.42, -0.66] },
  sunPosition: [-38, 38, -28],
  shadowRadius: 48,
  shadowFar: 160,
  normalBias: 0.035,
  fogColor: 0xd2ddd8,
  fogDensity: 0.0028,
});

const rig = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views: { shore: { eye: [-9.5, 5.4, 15.5], target: [-3.5, 1.3, -0.5] } },
  initialView: 'shore',
  groundAt: (px, pz) => Math.max(WATER_Y, groundAt(px, pz)),
  minClearance: 1.0,
  minDistance: 4,
  maxDistance: 85,
  onDraw: () => {},
});

motion.poseActor(walker, 0, 0.016, 0);

const clock = new THREE.Timer();
function frame() {
  clock.update();
  const dt = Math.min(0.05, clock.getDelta());
  simTime += dt;
  waterTime.value = simTime;
  reedTime.value = simTime;
  updateWind(simTime, 0);
  motion.travel(walker, dt);
  motion.poseActor(walker, 0, dt, simTime);
  if (crossing) {
    foley.update(dt);
    if (!walker.move) crossing = false;
  }
  for (let i = activeRings.length - 1; i >= 0; i--) {
    const r = activeRings[i];
    r.age += dt;
    const s = 1 + r.age * 3.8;
    r.mesh.scale.set(s, 1, s);
    r.mesh.material.opacity = Math.max(0, 0.85 * (1 - r.age / 1.4));
    if (r.age >= 1.4) {
      worldGroup.remove(r.mesh);
      r.mesh.material.dispose();
      activeRings.splice(i, 1);
    }
  }
  sound.update(dt);
  rig.clampCamera();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();
