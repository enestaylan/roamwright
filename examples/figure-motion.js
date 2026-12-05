import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  buildFenceRing,
  createDaylightSky,
  createFigureAssembler,
  createFigureBuilder,
  createFigurePose,
  figureActor,
  geometryOf,
  rigHorse,
  scatterTrees,
  scatterTussocks,
} from 'roamwright';
import { sstep } from 'roamwright/math/scalar.js';
import { createWind } from 'roamwright/motion/wind.js';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { figureStudies } from './figure-motion-studies.js';
import { initExample } from './stage.js';

const doing = document.getElementById('doing');
const { canvas, renderer, camera, scene, worldGroup, seed, random, noise, hash } = initExample({
  fallbackSeed: 11,
  fov: 38,
});

// Gently rolling training meadow rising softly into wooded hills beyond the paddock fence.
function groundAt(x, z) {
  const r = Math.hypot(x, z);
  const hills = sstep(22, 72, r) * (9 * noise.fbm(x * 0.018, z * 0.018, 4, 17) + 3.5 * noise.ridged(x * 0.012, z * 0.012, 3, 7));
  return 0.3 * Math.sin(x * 0.21) * Math.cos(z * 0.18) + 0.1 * Math.sin(x * 0.57 + z * 0.35) + hills;
}

const grassCol = new THREE.Color(0x6d7f4b),
  meadowCol = new THREE.Color(0x88945c),
  trackCol = new THREE.Color(0xa69772);
const meadow = createHeightfieldMesh({
  size: 260,
  segs: 150,
  heightAt: groundAt,
  colorAt: (x, y, z, up, out) => {
    const g = noise.fbm(x * 0.055, z * 0.055, 3, 9);
    const ring = 1 - sstep(1.5, 4.8, Math.abs(Math.hypot(x, z) - 9));
    out.copy(grassCol).lerp(meadowCol, g);
    out.lerp(trackCol, ring * 0.42);
    out.multiplyScalar(0.86 + 0.24 * noise.vnoise(x * 0.18, z * 0.18, 21));
  },
});
worldGroup.add(meadow);

// Timber post-and-rail paddock fence ringing the 20 m training ground.
buildFenceRing({ parent: worldGroup, groundAt, radius: 20.5, posts: 32, random, postHeight: 1.32, railHeights: [0.52, 0.96] });

// Trees and meadow tussocks framing the paddock.
const { material: leafMat } = scatterTrees({
  parent: worldGroup,
  noise,
  hash,
  seed,
  random,
  groundAt,
  attempts: 70,
  maxPerSpecies: 26,
  sample: () => {
    const a = random() * Math.PI * 2;
    const r = 24 + random() * 50;
    return [Math.cos(a) * r, Math.sin(a) * r];
  },
});

scatterTussocks({
  parent: worldGroup,
  seed: seed * 17,
  random,
  groundAt,
  count: 60,
  attempts: 60,
  material: leafMat,
  sample: () => {
    const a = random() * Math.PI * 2;
    const r = 4 + random() * 24;
    return [Math.cos(a) * r, Math.sin(a) * r];
  },
});

// Seed-varied coat and cloak colors so ?seed= visibly refreshes the rider and horse.
const HORSE_COATS = [0x6e4124, 0x3b2a1e, 0x8b5b34, 0xa8a196, 0x261d17];
const CLOAKS = [0x4c3a5e, 0x6b2c2a, 0x2e4a3d, 0x364a64];
const LOOK = {
  h: 1,
  w: 1,
  skin: 0xc7a383,
  hair: 0x3a2a1c,
  hairStyle: 'short',
  garb: 'leather',
  c1: 0x5c4732,
  c2: 0x2e241a,
  cloak: CLOAKS[Math.abs(seed) % CLOAKS.length],
  item: 'sword',
  beard: 1,
  horse: HORSE_COATS[Math.abs(seed) % HORSE_COATS.length],
  saddle: 0x6a2a26,
};
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 });
const { kit, buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({
  material,
  holds: kit.holds,
  mount: L => rigHorse(material, L.horse, L.saddle, true, 'riding', true, [2, 0]),
});
const body = (level, look = LOOK) => {
  const built = buildBody(look, seed, level);
  return { ...built, geo: geometryOf(built.parts) };
};
const figure = assembleFigure(LOOK, 'human', body(1), body(0));
figure.lo.visible = false;
figure.group.traverse(o => {
  if (o.isMesh) o.castShadow = true;
});
worldGroup.add(figure.group);
const a = figureActor(figure, { id: 'soldier', look: LOOK, seed: 0.37, phase: 1.1, breath: 0.4, weightRate: 0.45 });

const clock = { t: 0 },
  { wind, update: updateWind } = createWind({ speed: 2.5, direction: 0.6 }),
  motion = createFigurePose({ ground: groundAt, wind, clock: () => clock.t });
motion.setAfoot(a, 'beside');

// A three-legged wooden stool set down when the person sits.
const stool = new THREE.Mesh(
  new THREE.CylinderGeometry(0.22, 0.24, 0.45, 14).translate(0, 0.225, 0),
  new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.88 }),
);
stool.castShadow = true;
stool.visible = false;
worldGroup.add(stool);

let pending = null;
function goTo(pace) {
  standUp();
  const away = Math.atan2(a.x, a.z) + Math.PI + (random() - 0.5) * 1.2,
    reach = Math.max(4, Math.min(14, pace * 2)),
    x = Math.sin(away) * reach,
    z = Math.cos(away) * reach,
    metres = Math.hypot(x - a.x, z - a.z);
  a.move = motion.newMove(a, x, z, metres / pace);
}
function standUp() {
  a.seat = null;
  if (a.pose === 'sit') a.pose = 'idle';
  stool.visible = false;
}
const RIDING = { walk: 1.7, run: 8 },
  AFOOT = { walk: 1.4, run: 4.2 };
const turned = yaw => Math.abs(Math.atan2(Math.sin(yaw - a.yaw), Math.cos(yaw - a.yaw))) < 0.05;
function toViewer(then) {
  if (a.mount || a.mounting) return then();
  a.move = null;
  const yaw = Math.atan2(camera.position.x - a.x, camera.position.z - a.z);
  motion.faceTo(a, yaw);
  pending = () => turned(yaw) && (then(), true);
}
const actions = {
  walk: () => goTo((a.mount ? RIDING : AFOOT).walk),
  run: () => goTo((a.mount ? RIDING : AFOOT).run),
  sit: () =>
    !a.mount &&
    toViewer(() => {
      const back = 0.12;
      stool.position.set(a.x - Math.sin(a.yaw) * back, groundAt(a.x, a.z), a.z - Math.cos(a.yaw) * back);
      stool.visible = true;
      a.seat = { y: 0.45 };
      a.pose = 'sit';
    }),
  stand: standUp,
  bow: () => toViewer(() => motion.startAct(a, 'bow')),
  draw: () => toViewer(() => motion.startAct(a, 'draw')),
  sheathe: () => toViewer(() => motion.startAct(a, 'sheathe')),
  mount() {
    const horse = a.beside;
    if (!horse || a.mounting) return;
    standUp();
    const cy = Math.cos(horse.yaw),
      sy = Math.sin(horse.yaw),
      x = horse.x - (0.62 * cy - 0.12 * sy),
      z = horse.z - (-0.62 * sy - 0.12 * cy),
      metres = Math.hypot(x - a.x, z - a.z);
    if (metres > 0.15) a.move = motion.newMove(a, x, z, Math.max(0.6, metres / AFOOT.walk));
    pending = () => {
      if (a.move) return false;
      if (!turned(horse.yaw)) {
        if (Number.isNaN(a.turn)) motion.faceTo(a, horse.yaw);
        return false;
      }
      motion.getUp(a);
      return true;
    };
  },
  dismount() {
    a.move = null;
    motion.getDown(a);
  },
};
const studies = figureStudies({
  actor: a,
  motion,
  stage: worldGroup,
  ground: groundAt,
  material,
  buildArcher() {
    const look = { ...LOOK, horse: null, item: 'bow', cloak: null };
    const figure = assembleFigure(look, 'human', body(1, look), body(0, look));
    figure.lo.visible = false;
    worldGroup.add(figure.group);
    return figureActor(figure, { id: 'archer', look });
  },
});
const studySelect = document.getElementById('study');
document.getElementById('play-study').addEventListener('click', () => {
  pending = null;
  standUp();
  studies.start(studySelect.value);
});
for (const button of document.querySelectorAll('[data-do]')) {
  button.addEventListener('click', () => {
    pending = null;
    studies.clear();
    actions[button.dataset.do]();
  });
}
function describe() {
  if (a.mounting) return a.mounting.up ? 'Getting up' : 'Getting down';
  const act = a.act ? ' · ' + (Object.entries(motion.acts).find(([, A]) => A === a.act.A)?.[0] ?? 'acting') : '';
  const going = a.speed > 3.2 ? (a.mount ? 'Galloping' : 'Running') : a.speed > 0.3 ? (a.mount ? 'Riding' : 'Walking') : null;
  return (going ?? (a.mount ? 'In the saddle' : a.pose === 'sit' ? 'Sitting' : 'Standing')) + act;
}

const { sun } = createDaylightSky({
  scene,
  renderer,
  noise,
  sky: { sunDir: [-0.7, 0.36, 0.62] },
  sunPosition: [-8, 12, 8],
  shadowRadius: 8,
  shadowFar: 40,
  normalBias: 0.025,
  fogColor: 0xd4ded9,
  fogDensity: 0.0048,
});
scene.add(sun.target);

// Stand the camera on the soldier's side so both the soldier and the saddled horse beside him are clearly visible.
const horseX = a.beside ? a.beside.x : 1.1;
const horseZ = a.beside ? a.beside.z : 0;
const midX = (a.x + horseX) * 0.5,
  midZ = (a.z + horseZ) * 0.5;
camera.position.set(midX - 2.6, 2.0, midZ + 4.8);
const controls = new OrbitControls(camera, canvas);
controls.enablePan = false;
controls.target.set(midX, 1.15, midZ);
controls.maxPolarAngle = Math.PI * 0.485;
controls.minDistance = 1.8;
controls.maxDistance = 24;
const follow = new THREE.Vector3();

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
  camera.fov = THREE.MathUtils.clamp(38 / Math.min(camera.aspect, 1), 38, 64);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// Settle initial stance before first render.
motion.poseActor(a, 0, 0.016, 0);

let last = performance.now();
renderer.setAnimationLoop(now => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock.t += dt;
  updateWind(clock.t, 0);
  motion.travel(a, dt);
  motion.poseActor(a, 0, dt, clock.t);
  studies.update(dt, clock.t);
  if (pending && pending()) pending = null;
  follow
    .set(a.x, a.y + (a.mount ? 1.65 : 1.05), a.z)
    .sub(controls.target)
    .multiplyScalar(Math.min(1, dt * (3 + 2 * a.speed)));
  controls.target.add(follow);
  camera.position.add(follow);
  const floor = groundAt(camera.position.x, camera.position.z);
  if (camera.position.y < floor + 0.6) camera.position.y = floor + 0.6;
  sun.position.set(a.x - 8, a.y + 12, a.z + 8);
  sun.target.position.set(a.x, a.y, a.z);
  controls.update();
  const text = describe();
  if (doing.textContent !== text) doing.textContent = text;
  renderer.info.reset();
  renderer.render(scene, camera);
});
