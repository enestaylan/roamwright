/**
 * The scenes page: a short scene played from its written directions.
 * @module
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  createBladeTrailPool,
  createDaylightSky,
  createEnergyBeams,
  createFigureAssembler,
  createFigureBuilder,
  createFigurePose,
  createParticleNoiseTexture,
  createParticleSystem,
  createPavedGroundMaterial,
  createProjectilePool,
  createSceneCombat,
  createSceneCoverage,
  createSceneMarkers,
  createScenePlayerBar,
  createSceneProps,
  createSceneSeek,
  createSceneShots,
  figureActor,
  GeometryBuilder,
  geometryOf,
  scatterTrees,
  scatterTussocks,
  SEEK_STEP,
} from 'roamwright';
import { sstep } from 'roamwright/math/numbers/scalar.js';
import { createWind } from 'roamwright/motion/weather/wind.js';
import { createWeather } from 'roamwright/motion/weather/weather.js';
import { createRainStreaks } from 'roamwright/rendering/sky/rain-streaks.js';
import { definePart, jointAt } from 'roamwright/geometry/builder/assemble.js';
import { createHeightfieldMesh } from 'roamwright/geometry/land/heightfield.js';
import { TOOLS, bladeKind } from 'roamwright/geometry/props/tool-kinds.js';
import { BLADE_LINES } from 'roamwright/geometry/props/tool-parts.js';
import { rod } from 'roamwright/geometry/shapes/rod.js';
import { paint } from 'roamwright/geometry/builder/stuff.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
import { nearGeometry } from 'roamwright/rendering/people/figure-near-skins.js';
import { createLabelRange } from 'roamwright/rendering/marks/label-range.js';
import { createWaypointBeacons } from 'roamwright/rendering/marks/waypoint-beacons.js';
import { initExample } from './stage.js';
import { headMaterials } from 'roamwright/rendering/people/person.js';
import { addBench } from './scenes-bench.js';
import { addDolls } from './scenes-movement.js';
import { addTailor } from './scenes-tailor.js';
import { addFallen } from './scenes-fallen.js';
import { addCompanyFlightDemo } from './scenes-flight.js';
import { addHound } from './scenes-hound.js';
import { addTeaRoom } from './scenes-room.js';
import { addTiedDemo } from './scenes-tied.js';

const beatEl = document.getElementById('beat');
const { canvas, renderer, camera, scene, worldGroup, seed, random, noise, hash } = initExample({
  seed: 42,
  fov: 38,
});

// Flat cobbled stone terrace rising gently into wooded hills around the courtyard.
function groundAt(x, z) {
  const r = Math.hypot(x, z);
  return sstep(16, 62, r) * (9.5 * noise.fbm(x * 0.019, z * 0.019, 4, 13) + 3.4 * noise.ridged(x * 0.013, z * 0.013, 3, 5));
}

const stoneCol = new THREE.Color(0x9a9180);
const mossCol = new THREE.Color(0x637546);
const dirtCol = new THREE.Color(0x837660);
const ground = createHeightfieldMesh({
  size: 240,
  segs: 150,
  heightAt: groundAt,
  colorAt: (x, _y, z, _up, out) => {
    const r = Math.hypot(x, z);
    const yard = 1 - sstep(11.6, 13.8, r);
    out.copy(mossCol).lerp(dirtCol, noise.fbm(x * 0.055, z * 0.055, 3, 7) * 0.65);
    out.lerp(stoneCol, yard);
    out.multiplyScalar(0.88 + 0.16 * noise.vnoise(x * 0.24, z * 0.24, 19));
  },
});
ground.material = createPavedGroundMaterial({
  origin: { x: 0, z: 0 },
  rings: [{ x: 0, z: 0, r: 12.2, ring: 1.3 }],
  cobble: 0.22,
});
worldGroup.add(ground);

// Grounded circular stone courtyard parapet, stepped plinth, carved standing stone, and timber archery butt.
// Note: GeometryBuilder.box(x, y, z, sx, sy, sz, color, ry) places the box bottom at y.
const masonry = new GeometryBuilder();
const wallCol = [0.64, 0.6, 0.52];
const capCol = [0.74, 0.7, 0.61];
const plinthCol = [0.58, 0.55, 0.49];
const pillarCol = [0.54, 0.52, 0.48];
const RING_SEGS = 24;
const RING_R = 11.8;
for (let i = 0; i < RING_SEGS; i++) {
  const a0 = (i / RING_SEGS) * Math.PI * 2;
  // Keep the south (camera) entrance open.
  if (Math.sin(a0) > 0.52 && Math.abs(Math.cos(a0)) < 0.82) continue;
  const x = Math.cos(a0) * RING_R;
  const z = Math.sin(a0) * RING_R;
  const ry = -a0 + Math.PI * 0.5;
  const segW = ((2 * Math.PI * RING_R) / RING_SEGS) * 1.04;
  masonry.box(x, -0.05, z, segW, 1.02, 0.58, wallCol, ry);
  masonry.box(x, 0.97, z, segW + 0.08, 0.14, 0.72, capCol, ry);
  if (i % 3 === 0) {
    masonry.box(x, -0.05, z, 0.88, 1.72, 0.88, plinthCol, ry);
    masonry.box(x, 1.67, z, 1.02, 0.16, 1.02, capCol, ry);
  }
}

// Stepped stone plinth on the left foreground for the gilded casket prop (top surface at y = 0.92).
const PLINTH_X = -4.2;
const PLINTH_Z = 1.1;
masonry.box(PLINTH_X, 0, PLINTH_Z, 1.48, 0.18, 1.48, plinthCol);
masonry.box(PLINTH_X, 0.18, PLINTH_Z, 1.06, 0.62, 1.06, wallCol);
masonry.box(PLINTH_X, 0.8, PLINTH_Z, 1.24, 0.12, 1.24, capCol);

// Carved standing stone on the back-right receiving the energy beam.
const OBELISK_X = 4.4;
const OBELISK_Z = -4.6;
masonry.box(OBELISK_X, 0, OBELISK_Z, 1.6, 0.24, 1.6, plinthCol);
masonry.box(OBELISK_X, 0.24, OBELISK_Z, 1.16, 0.28, 1.16, wallCol);
masonry.box(OBELISK_X, 0.52, OBELISK_Z, 0.82, 2.35, 0.82, pillarCol);
masonry.box(OBELISK_X, 2.87, OBELISK_Z, 0.56, 0.45, 0.56, capCol);

// Timber-trestle archery butt placed on the front-right, well clear of the marker ring.
const BUTT_X = 2.6;
const BUTT_Z = 3.4;
const woodCol = [0.38, 0.27, 0.17];
const strawCol = [0.76, 0.66, 0.42];
const ringRed = [0.64, 0.2, 0.16];
const buttYaw = -0.35;
const bc = Math.cos(buttYaw);
const bs = Math.sin(buttYaw);
const buttPt = (lx, ly, lz, sx, sy, sz, col, rx = 0, rz = 0) =>
  masonry.box(BUTT_X + lx * bc + lz * bs, ly, BUTT_Z - lx * bs + lz * bc, sx, sy, sz, col, buttYaw, rx, rz);
buttPt(-0.46, 0, 0.08, 0.1, 1.75, 0.1, woodCol, 0.12, 0);
buttPt(0.46, 0, 0.08, 0.1, 1.75, 0.1, woodCol, 0.12, 0);
buttPt(0, 0, -0.58, 0.1, 1.62, 0.1, woodCol, -0.34, 0);
buttPt(0, 0.66, 0.06, 1.12, 0.1, 0.14, woodCol);
buttPt(0, 0.72, 0.02, 1.06, 1.06, 0.28, strawCol);
buttPt(0, 0.92, 0.15, 0.66, 0.66, 0.05, ringRed);
buttPt(0, 1.1, 0.18, 0.3, 0.3, 0.05, strawCol);

masonry.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), worldGroup, true);

const { material: leafMat } = scatterTrees({
  parent: worldGroup,
  noise,
  hash,
  seed,
  random,
  groundAt,
  attempts: 64,
  maxPerSpecies: 22,
  sample: () => {
    const a = random() * Math.PI * 2;
    const r = 17 + random() * 44;
    return [Math.cos(a) * r, Math.sin(a) * r];
  },
});
scatterTussocks({
  parent: worldGroup,
  seed: seed * 13,
  random,
  groundAt,
  count: 48,
  attempts: 48,
  material: leafMat,
  sample: () => {
    const a = random() * Math.PI * 2;
    const r = 12.8 + random() * 18;
    return [Math.cos(a) * r, Math.sin(a) * r];
  },
});

const { sun } = createDaylightSky({
  scene,
  renderer,
  noise,
  sky: { sunDir: [-0.62, 0.44, 0.64] },
  sunPosition: [-14, 22, 14],
  shadowRadius: 15,
  shadowFar: 60,
  normalBias: 0.025,
  fogColor: 0xd6dfe4,
  fogDensity: 0.0036,
});
scene.add(sun.target);

// Seed-varied palettes so ?seed= visibly refreshes the cast and beam tint.
const CLOAKS = [0x6e2b2b, 0x294c60, 0x35583a, 0x5c3a66];
const TUNICS = [0x3d4b5c, 0x614732, 0x465239, 0x593940];
const sIdx = Math.abs(seed);
const figMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
const { buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({ material: figMat, head: headMaterials });

// Weapons of this courtyard's own, beside the engine's sword: the engine's staff with a stone of ours on its end, and a sword of glass.
const wandStone = definePart(
  'wandStone',
  { facets: [6, 3, 12], size: [1, 0.3, 3, 'times'], glass: [0x6fc4d8] },
  (into, { facets, size, glass, ...own }) => {
    const color = paint(into, glass),
      row = (along, half, tint) => [along * size, half * size, half * size, color.map(c => c * tint)];
    rod(into, own, [row(0, 0.012, 0.6), row(0.05, 0.036, 1), row(0.075, 0.034, 1.3), row(0.15, 0.001, 1.6)], facets);
    return { tip: jointAt(own, 0.15 * size) };
  },
);
defineKind('tool', 'wand', { ...TOOLS.staff, recipe: { ...TOOLS.staff.recipe, stone: { part: wandStone, on: 'haft.top' } } });
const glass = { long: 0.86, wide: 0.075, guard: 0.13, steel: 0x86b9a4, line: BLADE_LINES.knapped };
defineKind('tool', 'glassSword', bladeKind('A sword of glass', glass, TOOLS.sword.hold));

function spawnActor(id, look, x, z, yaw) {
  const mk = level => {
    const built = buildBody(look, seed + id.length * 17, level);
    return { ...built, geo: nearGeometry(built, geometryOf) };
  };
  const figure = assembleFigure(look, 'human', mk(1), mk(0));
  figure.lo.visible = false;
  figure.group.traverse(o => {
    if (o.isMesh) o.castShadow = true;
  });
  worldGroup.add(figure.group);
  const a = figureActor(figure, { id, look, seed: (sIdx % 97) / 100 + id.length * 0.07, phase: id.length * 0.8 });
  a.x = x;
  a.y = groundAt(x, z);
  a.z = z;
  a.yaw = yaw;
  a.active = true;
  a.inScene = true;
  a.built = true;
  a.height = 1.82;
  a.def = { look };
  return a;
}

const duelistA = spawnActor(
  'warden',
  {
    h: 1.02,
    w: 1.02,
    skin: 0xc9a382,
    hair: 0x2f2318,
    hairStyle: 'short',
    garb: 'armour',
    c1: TUNICS[sIdx % TUNICS.length],
    c2: 0x2b2520,
    cloak: CLOAKS[sIdx % CLOAKS.length],
    item: 'sword',
    shield: true,
    beard: 1,
  },
  -1.15,
  0.5,
  Math.PI * 0.5,
);
const duelistB = spawnActor(
  'challenger',
  {
    h: 1.0,
    w: 0.98,
    skin: 0xb98d6c,
    hair: 0x3b2c1e,
    hairStyle: 'long',
    garb: 'leather',
    c1: TUNICS[(sIdx + 1) % TUNICS.length],
    c2: 0x22201e,
    cloak: CLOAKS[(sIdx + 2) % CLOAKS.length],
    item: 'glassSword',
    beard: 0,
  },
  1.15,
  0.5,
  -Math.PI * 0.5,
);
const caster = spawnActor(
  'channeler',
  {
    h: 0.98,
    w: 0.95,
    skin: 0xd0af90,
    hair: 0x5c5349,
    hairStyle: 'long',
    garb: 'robe',
    c1: TUNICS[(sIdx + 2) % TUNICS.length],
    c2: 0x2a2433,
    cloak: CLOAKS[(sIdx + 1) % CLOAKS.length],
    item: 'wand',
    beard: 1,
  },
  -5.4,
  -4.1,
  Math.PI * 0.52,
);
const actorMap = { warden: duelistA, challenger: duelistB, channeler: caster };

// The fallen of an earlier fight at the back of the courtyard, beside a stone monument (the Fallen view).
addFallen({ parent: worldGroup, groundAt, buildBody, assembleFigure, material: figMat, seed, tunics: TUNICS, cloaks: CLOAKS, pick: sIdx });
addTeaRoom(worldGroup, 8.6, -1.2);
const actorList = [duelistA, duelistB, caster];

const clock = { t: 0, sceneT: 0 };
const { wind, uniforms: windUniforms, update: updateWind } = createWind({ speed: 2.2, direction: 0.4 });

// The Rain view stages a hard rain on the courtyard: a story's rain, coming on in three seconds whatever the weather says.
const weather = createWeather({ random });
const weatherState = { wet: 0, rain: 0, damp: 0, gust: 0, dust: 0, dustStorm: 0, mist: 0, storm: -1 };
const rainStage = { region: 'yard', weather: null, x: 0, z: 0, rain: 0, rainComes: 3 };
const rain = createRainStreaks({ capacity: 6000, windUniforms, random });
rain.color.set(0xd4dce4);
scene.add(rain.mesh);
const sunlit = { intensity: 0, fog: new THREE.Color(), wetFog: new THREE.Color(0x7d868c) };
const motion = createFigurePose({ ground: groundAt, wind, clock: () => clock.t });

// Particles for clash sparks, bolt impacts, and beam splashes.
const pointScale = { value: 400 };
const noiseTex = createParticleNoiseTexture({ noise, size: 64 });
const particles = createParticleSystem({
  scene,
  pointScale,
  sceneDepth: { uDepth: { value: null }, uDepthPx: { value: new THREE.Vector2(1, 1) }, uSoft: { value: 0 } },
  elapsed: () => clock.t,
  noiseTexture: noiseTex,
});
const sparks = particles.makeParticles(220, true);
function emitSparks(x, y, z, col, count = 14) {
  for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2;
    const sp = 1.4 + random() * 3.0;
    Object.assign(particles.spawn, {
      x,
      y,
      z,
      vx: Math.cos(a) * sp,
      vy: 1.1 + random() * 2.4,
      vz: Math.sin(a) * sp,
      life: 0.25 + random() * 0.22,
      size: 0.22 + random() * 0.16,
      r: col.r,
      g: col.g,
      b: col.b,
      drag: 1.8,
      grav: 6,
    });
    particles.pSpawn(sparks);
  }
}
const SPARK_COL = new THREE.Color(1, 0.82, 0.35);
const BEAM_COLS = [new THREE.Color(0.28, 0.72, 1.0), new THREE.Color(1.0, 0.56, 0.2), new THREE.Color(0.72, 0.38, 1.0)];
const beamTint = BEAM_COLS[sIdx % BEAM_COLS.length];

// Scene combat (duels, cuts, recoil, blade trails).
const combat = createSceneCombat({
  trails: createBladeTrailPool({ scene, layer: 0 }),
  actors: actorMap,
  actorList,
  getSpaceId: () => 'yard',
  getElapsed: () => clock.t,
  groundAt,
  hash,
  onParry: (x, y, z) => emitSparks(x, y, z, SPARK_COL, 18),
  onHit: (x, y, z) => emitSparks(x, y, z, SPARK_COL, 12),
});

// Projectiles (crossbow bolts lodging in the timber archery butt).
function resolvePos(spec, out) {
  if (typeof spec === 'string' && actorMap[spec]) {
    const a = actorMap[spec];
    return out.set(a.x, a.y + 1.35, a.z);
  }
  return out.set(spec[0], spec[1], spec[2]);
}
const projectiles = createProjectilePool({
  scene,
  actors: actorMap,
  resolvePos,
  groundAt,
  layer: 0,
  onGroundHit: p => emitSparks(p.x, p.y, p.z, SPARK_COL, 8),
  onShieldHit: p => emitSparks(p.x, p.y, p.z, SPARK_COL, 10),
});

// Energy beams (ribbon pool + gather/stream/splash lifecycle).
const beams = createEnergyBeams({
  scene,
  actors: actorMap,
  resolvePos,
  groundAt,
  colors: { arcane: [beamTint.r, beamTint.g, beamTint.b] },
  styles: { arcane: { speed: 70, arc: 0.035, writhe: 0.42 } },
  onSplashParticle: (x, y, z, _vx, _vy, _vz, _life, _size, r, g, b) => {
    emitSparks(x, y, z, { r, g, b }, 2);
  },
});

// Sculpted gilded chest prop resting cleanly on the stone plinth (bottom at y = 0 in local space).
const propCasket = new GeometryBuilder();
propCasket.box(0, 0, 0, 0.62, 0.34, 0.4, [0.56, 0.39, 0.16]);
propCasket.box(0, 0.34, 0, 0.66, 0.09, 0.44, [0.85, 0.68, 0.24]);
propCasket.box(0, 0.12, 0.2, 0.14, 0.14, 0.04, [0.92, 0.78, 0.3]);
const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.55 });
const props = createSceneProps({
  scene,
  groundAt,
  makers: {
    casket: () => {
      const m = new THREE.Mesh(geometryOf(propCasket.parts()), propMat);
      m.castShadow = true;
      return m;
    },
  },
});

// Scene marker (light shaft, instanced ground ring, bobbing gem, pill label) placed cleanly on the right.
const beaconTime = { value: 0 };
const beacons = createWaypointBeacons({
  camera,
  ground: groundAt,
  heightProbe: (x, z) => Promise.resolve(groundAt(x, z)),
  time: beaconTime,
  night: { value: 0.15 },
});
const labelRange = createLabelRange(4, 34, 8, 5);
const vp = { width: 1280, height: 720 };
const markers = createSceneMarkers({
  camera,
  defaultParent: worldGroup,
  getViewport: () => vp,
  labelRange,
  createBeam: (color, roof) => beacons.beacon(color, roof),
  beamMaterial: color => beacons.beaconMaterial(color),
  labelText: ev => ev.title,
});
markers.addMarkers([
  {
    ev: { id: 'skirmish', title: 'Courtyard Skirmish' },
    spaceId: 'yard',
    parent: worldGroup,
    x: 5.0,
    y: groundAt(5.0, -0.3),
    z: -0.3,
    roof: null,
    inside: false,
  },
]);
markers.refresh({ shown: true, isDone: () => false, isEligible: () => true });

// Automated camera shots and coverage.
const yardSpace = { id: 'yard', indoors: false, lowLens: false, ground: groundAt };
const coverage = createSceneCoverage({
  actorList,
  getSpace: () => yardSpace,
  getFrame: () => frameNum,
});
const shots = createSceneShots({
  camera,
  actorList,
  actors: actorMap,
  getSpace: () => yardSpace,
  getElapsed: () => clock.t,
  getFrame: () => frameNum,
  coverShot: coverage.coverShot,
  setFov: fov => {
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  },
});

const SCENE_LEN = 12;
const sceneDef = {
  dur: SCENE_LEN,
  coverage: false,
  cam: [
    [0, -0.4, 3.8, 12.2, 0.5, 1.35, -0.8, 1, 38],
    [4.4, 0.8, 3.5, 11.6, 0.5, 1.35, -0.8, 0, 38],
    [4.6, 0.1, 1.9, 5.2, 0.0, 1.25, 0.4, 1, 34],
    [8.2, 1.8, 2.0, 4.9, 0.0, 1.25, 0.4, 0, 34],
    [8.4, 2.6, 3.1, 10.2, 2.1, 1.5, -1.6, 1, 38],
    [12.0, -0.4, 3.8, 12.2, 0.5, 1.35, -0.8, 0, 38],
  ],
};
const directorState = {
  t: 0,
  A: { x: 0, y: 0, z: 0 },
  p: new THREE.Vector3(),
  l: new THREE.Vector3(),
  rig: new THREE.PerspectiveCamera(),
  blend: 1, // Open on the scripted camera, just as on a rewind.
  drawn: -1,
};

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.485;
controls.minDistance = 0.8;
controls.maxDistance = 28;
controls.enabled = false;

let viewMode = 'auto';
const flightDemo = addCompanyFlightDemo({ parent: worldGroup, groundAt, spawnActor, motion });
const tiedDemo = addTiedDemo({ parent: worldGroup, spawnActor, actorList, groundAt });
const hound = addHound({ parent: worldGroup, groundAt });
const VIEWS = {
  wide: { eye: [-0.4, 3.8, 12.2], target: [0.5, 1.35, -0.8] },
  duel: { eye: [0.1, 1.9, 5.2], target: [0.0, 1.25, 0.45] },
  marker: { eye: [2.4, 3.0, 9.0], target: [3.2, 1.65, -2.0] },
  fallen: { eye: [-0.4, 3.0, -11.2], target: [-0.6, 0.6, -6.4] },
  tied: { eye: [-2.4, 2.3, -4.4], target: [-6.2, 0.95, 0.0] },
  room: { eye: [9.4, 2.7, 4.6], target: [8.5, 0.75, -1.8] },
  rain: { eye: [-0.4, 3.8, 12.2], target: [0.5, 1.35, -0.8] },
  heads: { eye: [7.9, 1.75, 9.5], target: [8.1, 1.15, 7.2] },
  hands: { eye: [5.3, 1.6, 9.35], target: [5.65, 1.18, 7.2] },
  hair: { eye: [5.55, 1.72, 7.65], target: [5.7, 1.6, 6.4] },
  movement: { eye: [-7.2, 2.9, 14.9], target: [0.4, 1.15, 10.2] },
  clothes: { eye: [-5.0, 1.7, 12.6], target: [-4.7, 1.05, 7.2] },
};
let benched = false; // the carver's benches are made when one is first looked at, and the page opens without waiting for it,
let dressed = false; // and so are the tailor's stands
let dolls = null; // and the dolls
function setView(mode) {
  viewMode = mode;
  if (mode === 'movement') dolls ??= addDolls({ parent: worldGroup, material: figMat, groundAt });
  if (!benched && ['hands', 'heads', 'hair'].includes(mode)) {
    benched = true;
    addBench({ parent: worldGroup, material: figMat, spawnActor, actorList, groundAt });
  }
  if (!dressed && mode === 'clothes') {
    dressed = true;
    addTailor({ parent: worldGroup, material: figMat, groundAt });
  }
  for (const btn of document.querySelectorAll('[data-view]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.view === mode));
  }
  flightDemo.setActive(mode === 'flight');
  if (mode === 'auto' || mode === 'flight') {
    controls.enabled = false;
  } else {
    const v = VIEWS[mode];
    camera.fov = 38;
    camera.updateProjectionMatrix();
    camera.position.set(v.eye[0], v.eye[1], v.eye[2]);
    controls.target.set(v.target[0], v.target[1], v.target[2]);
    controls.enabled = true;
    controls.update();
  }
}
for (const btn of document.querySelectorAll('[data-view]')) {
  btn.addEventListener('click', () => setView(btn.dataset.view));
}
const initialView = new URL(location.href).searchParams.get('view');
if (initialView === 'flight' || VIEWS[initialView]) setView(initialView);

let frameNum = 0;
let boltFired = false;
let propHidden = false;
let beamFired2 = false;

function startCycle() {
  clock.sceneT = 0;
  directorState.drawn = -1; // Fit the opening shot without easing from the previous narrow view.
  boltFired = false;
  propHidden = false;
  beamFired2 = false;
  combat.clearCombat();
  projectiles.clear();
  beams.clear();
  props.clear();

  duelistA.x = -1.15;
  duelistA.z = 0.5;
  duelistA.yaw = Math.PI * 0.5;
  duelistA.pose = 'guard';
  duelistB.x = 1.15;
  duelistB.z = 0.5;
  duelistB.yaw = -Math.PI * 0.5;
  duelistB.pose = 'guard';
  caster.pose = 'cast';

  combat.startDuel(duelistA, duelistB, SCENE_LEN - 0.5, 'parry', 'a', seed);
  beams.start('arcane', 'channeler', [OBELISK_X, 2.35, OBELISK_Z], 5.6);
  projectiles.launch('quarrel', [-4.6, 1.55, 2.4], [BUTT_X - 0.05, 1.28, BUTT_Z + 0.12], 0.52);
  props.show('casket', PLINTH_X - 0.14, 0.92, PLINTH_Z, 1);
  props.moveTo('casket', PLINTH_X + 0.14, 0.92, PLINTH_Z, 1, 2.8);
}

document.querySelector('[data-do="replay"]')?.addEventListener('click', () => {
  startCycle();
  setView('auto');
});

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  vp.width = Math.max(1, canvas.clientWidth);
  vp.height = Math.max(1, canvas.clientHeight);
  camera.aspect = vp.width / vp.height;
  pointScale.value = vp.height * 0.5 * Math.min(devicePixelRatio, 2);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

startCycle();

function stepScene(dt) {
  frameNum++;
  clock.t += dt;
  clock.sceneT += dt;
  if (clock.sceneT >= SCENE_LEN) startCycle();

  if (!boltFired && clock.sceneT > 4.2) {
    boltFired = true;
    projectiles.launch('quarrel', [-4.6, 1.55, 2.6], [BUTT_X + 0.08, 1.15, BUTT_Z + 0.12], 0.5);
  }
  if (!propHidden && clock.sceneT > 7.6) {
    propHidden = true;
    props.hide('casket');
  }
  if (!beamFired2 && clock.sceneT > 6.5) {
    beamFired2 = true;
    beams.start('arcane', 'channeler', [OBELISK_X, 2.35, OBELISK_Z], 5.2);
  }

  beaconTime.value = clock.t;
  updateWind(clock.t, 0);
  rainStage.rain = viewMode === 'rain' ? 1 : 0;
  weather(weatherState, dt, 0.5, rainStage);
  rain.update(camera.position, clock.t, weatherState.rain);
  // under the rain's cloud the sun dims and the air greys
  if (!sunlit.intensity) {
    sunlit.intensity = sun.intensity;
    sunlit.fog.copy(scene.fog.color);
  }
  sun.intensity = sunlit.intensity * (1 - 0.7 * weatherState.wet);
  scene.fog.color.copy(sunlit.fog).lerp(sunlit.wetFog, weatherState.wet);
  combat.updateCombat(dt);
  for (let i = 0; i < actorList.length; i++) {
    motion.travel(actorList[i], dt);
    motion.poseActor(actorList[i], 0, dt, clock.t);
  }
  dolls?.update(clock.t);
  tiedDemo.update(clock.t);
  hound.update(dt, clock.sceneT);
  combat.applyMeleeContactIK();
  projectiles.update(dt);
  beams.update(dt);
  props.update(dt);
  particles.fxU.uTime.value = clock.t;
  particles.pFlush(sparks);
  markers.update({ time: clock.t, spaceId: 'yard' });
  beacons.updateBeacons();

  if (viewMode === 'auto') {
    directorState.t = clock.sceneT;
    shots.shoot(directorState, sceneDef, dt);
    const label =
      clock.sceneT < 4.6
        ? 'Shot 1 · wide courtyard, duel & beam'
        : clock.sceneT < 8.4
          ? 'Shot 2 · duel close-up & crossbow bolt'
          : 'Shot 3 · marker, beam & prop reset';
    if (beatEl.textContent !== label) beatEl.textContent = label;
  } else if (viewMode === 'flight') {
    flightDemo.update(dt, camera);
    const label = 'Flight drop · company route, ride camera & scene-only markers';
    if (beatEl.textContent !== label) beatEl.textContent = label;
  } else {
    controls.update();
    const label =
      viewMode === 'wide'
        ? 'Orbit · wide courtyard'
        : viewMode === 'duel'
          ? 'Orbit · duel close-up'
          : viewMode === 'fallen'
            ? 'Orbit · the fallen & blood pools'
            : viewMode === 'tied'
              ? 'Orbit · tied rope between walking figures'
              : viewMode === 'rain'
                ? `Orbit · staged rain ${Math.round(weatherState.rain * 100)}%`
                : viewMode === 'hands'
                  ? 'Orbit · hands and an arm, made by themselves'
                  : viewMode === 'heads'
                    ? 'Orbit · heads, feet and a leg, made by themselves'
                    : viewMode === 'hair'
                      ? 'Orbit · hair, faces & turned necks'
                      : viewMode === 'clothes'
                        ? 'Orbit · clothes with nobody in them'
                        : viewMode === 'movement'
                          ? 'Orbit · movements on any skeleton'
                          : 'Orbit · marker & beam';
    if (beatEl.textContent !== label) beatEl.textContent = label;
  }
}

// Advance slightly so the opening frame already shows mid-swing duelists, streaming energy ribbon, and lodged bolt.
for (let i = 0; i < 18; i++) stepScene(0.035);

// The scene player: pause, ten seconds either way, and a scrubber to any moment of the cycle. A seek replays the cycle in fixed
// steps, on from where it stands or from its start (runtime/films/scene-seek.js), so it lands where playing would have.
let paused = false;
const seeker = createSceneSeek({
  now: () => clock.sceneT,
  duration: () => SCENE_LEN,
  restage: startCycle,
  advance: stepScene,
  endMargin: SEEK_STEP,
});
const player = createScenePlayerBar({
  root: document.getElementById('player'),
  duration: () => SCENE_LEN,
  time: () => clock.sceneT,
  paused: () => paused,
  seeking: () => seeker.busy,
  target: () => seeker.target,
  onToggle: () => (paused = !paused),
  onSeek: seconds => seeker.seek(seconds),
  idleSeconds: Infinity,
});
window.addEventListener('keydown', e => {
  if (e.target === document.body || e.target === canvas) player.handleKey(e);
});

let last = performance.now();
renderer.setAnimationLoop(now => {
  // (the first frame may have begun before the page was made, whose seconds are not wound back)
  const real = Math.min(0.05, Math.max(0, now - last) / 1000);
  last = now;
  stepScene(paused || seeker.busy ? 0 : real); // paused, the whole courtyard holds still
  player.update(real);
  renderer.render(scene, camera);
});
