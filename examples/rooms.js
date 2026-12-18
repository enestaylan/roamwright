import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  bindKeyboardOrbit,
  createForestMural,
  createParticleNoiseTexture,
  createParticleSystem,
  createRoomKit,
  createRoomMaterials,
  createMirrorGlass,
  createSiteSchedule,
  finishRoom,
} from 'roamwright';
import { pixelTexture } from 'roamwright/rendering/textures.js';
import { createParticleEmitters } from 'roamwright/rendering/particle-emitters.js';
import { updateRoomLight } from 'roamwright/rendering/room-light.js';
import { perspectivePointScale } from 'roamwright/rendering/viewport.js';
import { initExample } from './stage.js';

const { canvas, renderer, camera, scene, worldGroup, seed, noise, hash, shapes } = initExample({
  fallbackSeed: 42,
  fov: 50,
});
const fireSites = [];
const kit = createRoomKit({ shapes, hash, addSite: site => fireSites.push(site) });

// Soft daylight sky colour for the glazed window panes so crown glass reads as sky light rather than pure white.
const DAY_PANE_SKY = new THREE.Color(0.32, 0.48, 0.68);
const windowSky = { uSky: { value: DAY_PANE_SKY.clone() }, uNight: { value: 0 } };
const materials = createRoomMaterials({ sky: windowSky });

// The sky the rooms are lit by: warm afternoon sun, or a moonlit night.
const sky = {
  day: 1,
  dusk: 0.12,
  wet: 0,
  dust: 0,
  nightSky: 0.7,
  horizon: new THREE.Color(0.78, 0.84, 0.9),
  zenith: new THREE.Color(0.38, 0.56, 0.86),
  sunColor: new THREE.Color(1, 0.93, 0.82),
  sunDir: new THREE.Vector3(0.55, 0.56, 0.42).normalize(),
  time: 0,
};
const outdoors = new THREE.HemisphereLight(0xeef4fa, 0x7c6a52, 0.86);
scene.add(outdoors);
const roomFill = new THREE.PointLight(0xffe8cb, 2.2, 12, 1.4);
roomFill.position.set(1.2, 2.1, 0.2);
scene.add(roomFill);
const hearthLight = new THREE.PointLight(0xff9c44, 5.2, 11, 1.5);
scene.add(hearthLight);

const hourBtn = document.getElementById('hour');
function setHour(night) {
  sky.day = night ? 0 : 1;
  sky.sunDir.set(0.55, night ? -0.3 : 0.56, 0.42).normalize();
  outdoors.intensity = night ? 0.14 : 0.86;
  roomFill.intensity = night ? 0.35 : 2.2;
  windowSky.uNight.value = night ? 1 : 0;
  hourBtn.setAttribute('aria-pressed', String(night));
  hourBtn.textContent = night ? 'Day' : 'Night';
}

function smallRoom() {
  const R = kit.startRoom('small', { x: 0, z: 0 }),
    hx = 3.2,
    hz = 2.6,
    h = 2.9,
    walls = { tone: 0xd4c3a6, low: 0xa69378, dado: 0.9, rail: true };
  kit.boards(R, -hx, hx, -hz, hz);
  kit.beamedCeiling(R, -hx, hx, -hz, hz, h);
  const north = kit.wallRun(R, [-hx, -hz], [hx, -hz], h, [], walls);
  kit.wallRun(R, [hx, -hz], [hx, hz], h, [{ at: 1.8, w: 1.35, h: 1.35, sill: 0.88, fill: kit.glazed({ shutters: true }) }], walls);
  kit.wallRun(R, [hx, hz], [-hx, hz], h, [{ at: 4.6, w: 1.1, h: 2.1, sill: 0, fill: kit.doorLeaf({ open: 1.1 }) }], walls);
  const westHoles = [{ at: 2.6, w: 0.9, h: 1.1, sill: 1.0, fill: kit.glazed({ panes: [3, 4] }) }],
    west = kit.wallRun(R, [-hx, hz], [-hx, -hz], h, westHoles, walls);
  kit.wainscot(R, west, 0, 2 * hz, 0.9, westHoles);
  const mantel = kit.hearth(R, north, hx - 0.35, h, { wide: 1.85, open: 1.05, high: 0.98, fire: 0.46, light: 1.25 });
  for (const dx of [-0.95, 0.25]) kit.candle(R, dx, mantel.y, -hz + 0.36, { stick: true });
  // Place the laid table beside the sunlit east window so the hearth, bookshelves and window open cleanly toward the viewer.
  kit.table(R, 1.95, 0.8, 1.35, 0.78, 0.76, -0.18);
  kit.chair(R, 1.85, 0.15, -0.18);
  kit.chair(R, 2.08, 1.45, Math.PI - 0.18, { arms: true });
  kit.bench(R, -2.4, -0.5, 1.3, Math.PI / 2);
  kit.candle(R, 1.65, 0.76, 0.76);
  kit.jug(R, 2.05, 0.76, 0.7);
  kit.tankard(R, 2.3, 0.76, 0.92, 1);
  kit.shelves(R, 1.85, -hz + 0.22, 0, 1.55, 0.36, [0.5, 1.0, 1.5], (row, x, y, z) => kit.books(R, x, y, z, 0, 1.35, row + seed));
  kit.barrel(R, -2.55, 0, 1.85);
  kit.wallPegs(R, -hx + 0.06, 1.72, 0.9, { count: 3, step: -0.3 });
  kit.rug(R, -0.35, -0.65, 2.4, 1.7, 0x6a2a22, 0x2a2a3a);
  kit.hangingLamp(R, 0.35, 2.25, -0.55, h - 0.24);
  // A looking-glass on the south wall by the door, the room in it as the eye moves (createMirrorGlass): one draw, no second pass.
  const lit = hex => new THREE.Color(hex).multiplyScalar(0.55).toArray(),
    glass = createMirrorGlass({
      width: 0.62,
      height: 1.05,
      min: [R.O.x - hx, 0, R.O.z - hz],
      max: [R.O.x + hx, h, R.O.z + hz],
      wall: lit(walls.tone),
      low: lit(walls.low),
      floor: lit(0x7a5a3e),
      ceiling: lit(0x5a4634),
      dado: walls.dado,
      parent: (R.g ??= new THREE.Group()),
    });
  glass.mesh.position.set(R.O.x + 0.6, 1.62, R.O.z + hz - 0.04);
  glass.mesh.rotation.y = Math.PI; // facing north, into the room
  return finish(R, { name: 'A small room', spawn: { x: -2.45, z: 2.05, yaw: 0 }, bx: hx, bz: hz, ceiling: () => h });
}

async function hall() {
  const R = kit.startRoom('hall', { x: 60, z: 0 }),
    hx = 9,
    hz = 8,
    h = 7,
    nave = 5.5,
    gallery = 4.2,
    dome = { r: 3.4, drum: 1.4 },
    walls = { tone: 0xd8ccb4, low: 0x7e6a54, dado: 1.2, rail: true, cornice: true },
    tall = at => ({
      at,
      w: 1.2,
      h: 2.4,
      sill: 1.3,
      fill: kit.glazed({ panes: [4, 7], bars: true, patina: [0x91a99c, 0xb18d70, 0x87829a] }),
    });
  kit.tiles(R, R.B.polished, -hx, hx, -hz, hz, 0, 0.6, (i, j) =>
    i === 0 || j === 0 || i === 29 || j === 26 ? 0x8a7050 : (i + j) % 2 ? 0xd6cdb8 : 0x6e7a70,
  );
  kit.wallRun(
    R,
    [hx, hz],
    [-hx, hz],
    h,
    [tall(4), { at: hx, w: 2.2, h: 3.6, sill: 0, fill: kit.doorLeaf({ open: 2.4 }) }, tall(2 * hx - 4)],
    walls,
  );
  kit.wallRun(R, [-hx, hz], [-hx, -hz], h, [tall(4), tall(8), tall(12)], walls);
  const north = kit.wallRun(R, [-hx, -hz], [hx, -hz], h, [], walls);
  kit.slabFacing(R, north, hx - 4.2, hx + 4.2, 0.35, 5.0, [], { tone: 0xa69c8a, seed: seed + 11 });
  kit.wallLedge(R, north, hx - 4.0, hx + 4.0, 5.1, 0xa69c8a);
  kit.wallHanging(R, 0, -hz + 0.34, {
    side: -1,
    top: 4.5,
    height: 2.2,
    width: 2.6,
    field: 0x6a2824,
    border: 0x9c7f42,
    bracketWall: -hz + 0.16,
  });
  for (const side of [-1, 1]) kit.brazier(R, side * 3.1, -hz + 2.2);
  kit.wallRun(R, [hx, -hz], [hx, hz], h, [tall(4), tall(8), tall(12)], walls);
  kit.ceilingRound(R, -nave, nave, -hz, hz, h, 0, 0, dome.r + 0.15);
  const top = kit.dome(R, 0, 0, dome.r, h, dome.drum, { windows: 3, segs: 24 });
  for (const side of [-1, 1]) {
    const middle = side * (nave + (hx - nave) / 2);
    kit.plainCeiling(R, side > 0 ? nave : -hx, side > 0 ? hx : -nave, -hz, hz, h);
    kit.put(R.B.wood, R, middle, gallery, 0, hx - nave, 0.2, 2 * hz, [0.2, 0.13, 0.08]);
    kit.occludeRoom(R, middle, gallery, 0, hx - nave, 0.2, 2 * hz);
    kit.arcade(R, { x: side * nave, from: -hz + 1.5, bay: 2.6, bays: 5, ends: [-hz, hz], spring: 2.8, gallery, ceiling: h });
  }
  const flight = { foot: 3.6, top: -nave, rise: gallery + 0.2 };
  kit.stairFlight(R, { ...flight, from: -hz, to: -hz + 1.2, steps: 24 });
  kit.stairBalustrade(R, { ...flight, side: -hz + 1.2, inward: -1 });
  for (const z of [-4, 0, 4]) kit.hangingLantern(R, 0, 3.4, z, z === 0 ? top - 1 : h);
  for (const side of [-1, 1]) for (const z of [-4, 2]) kit.hangingLantern(R, side * (nave + 1.7), 2.6, z, gallery);
  kit.rug(R, 0, 4.5, 2.4, 5, 0x6a2a22, 0x22303a);
  kit.bench(R, -2.4, 0, 2.4, Math.PI / 2);
  kit.bench(R, 2.4, 0, 2.4, Math.PI / 2);
  const space = await finish(R, {
    name: 'A hall',
    spawn: { x: 0, z: hz - 1.5, yaw: 0 },
    bx: hx,
    bz: hz,
    ceiling: (x, z) => (Math.hypot(x, z) < dome.r ? top - 1.2 : Math.abs(x) > nave ? gallery : h),
  });
  // Flaked ancient forest fresco panels flanking the central hanging on the north wall, lit by the braziers.
  const muralTex = pixelTexture(256, createForestMural({ tfbm: noise.tfbm, size: 256 }));
  const muralMat = new THREE.MeshStandardMaterial({ map: muralTex, transparent: true, alphaTest: 0.4, roughness: 0.92, metalness: 0 });
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.7), muralMat);
    panel.position.set(space.cx + side * 2.75, 2.7, space.cz - hz + 0.37);
    space.group.add(panel);
  }
  return space;
}

function cellar() {
  const R = kit.startRoom('cellar', { x: 100, z: 0 });
  const stations = [
    { x: 0, z: 3, floor: 0, half: 1.85, height: 3.3, damp: 0.8 },
    { x: 0, z: -3, floor: 0, half: 1.85, height: 3.3, damp: 0.6 },
    { x: 0, z: -5, floor: 0, half: 1, height: 2.6 },
    { x: 0, z: -10, floor: 2.8, half: 1, height: 2.6, steps: 15 },
    { x: 0, z: -12, floor: 2.8, half: 1, height: 2.6 },
  ];
  const niches = [-1, 1].map(side => ({ along: 4, side, sill: 1, wide: 1.4, high: 1, deep: 0.6 }));
  kit.hewnPassage(R, { stations, niches, closed: { start: true, end: true }, seed });
  for (const side of [-1, 1]) {
    kit.jug(R, side * 2, 1, -0.7);
    kit.candle(R, side * 1.98, 1, -1.3);
    kit.barrel(R, side * 1.3, 0, -2.5);
  }
  kit.hangingLantern(R, 0, 2.4, -2, 3.3);
  kit.hangingLantern(R, 0, 4.8, -10.6, 5.4);
  R.maxTopY = 5.5;
  return finish(R, {
    name: 'Rock cellar',
    spawn: { x: 0.35, z: 2.5, yaw: 0 },
    bx: 2.5,
    bz: 8,
    cz: -4.5,
    ground: (x, z) => kit.passageAt(stations, x, z)?.floor ?? 0,
    ceiling: (x, z) => kit.passageAt(stations, x, z)?.height ?? 3.3,
  });
}

const spaces = [];
const finish = (R, def) =>
  finishRoom(R, def, {
    materials,
    register: space => (worldGroup.add(space.group), spaces.push(space), space),
    warm: async group => renderer.compile(group, camera),
    updateLight: (runtime, dt) => updateRoomLight(runtime, dt, sky),
  });
const rooms = { small: await smallRoom(), hall: await hall(), cellar: await cellar() };

// Real engine fire inside the small room's hearth, using the fire site emitted by kit.hearth().
const noiseTexture = createParticleNoiseTexture({ noise, size: 128 });
const pointScale = { value: 520 };
let fireClock = 0;
const particles = createParticleSystem({
  scene: worldGroup,
  pointScale,
  elapsed: () => fireClock,
  noiseTexture: () => noiseTexture,
  sceneDepth: { uDepth: { value: null }, uDepthPx: { value: new THREE.Vector2(1, 1) }, uSoft: { value: 0 } },
});
const pools = { alpha: particles.makeParticles(400, false), additive: particles.makeParticles(900, true) };
const emit = createParticleEmitters({ spawn: particles.spawn, put: particles.pSpawn });
const schedule = createSiteSchedule();
const hearthSite = fireSites[0];
if (hearthSite) {
  hearthSite.y = 0.18;
  hearthLight.position.set(hearthSite.x, hearthSite.y + 0.36, hearthSite.z + 0.32);
}

const emitHearth = s => emit.fire(s, pools.additive, pools.alpha);
function stepFire(dt) {
  fireClock += dt;
  const U = particles.fxU;
  U.uTime.value = fireClock;
  U.uFogD.value = 0;
  U.uLight.value = 0.6;
  U.uWind.value.set(0.04, 0.02);
  if (hearthSite) {
    schedule.run(fireSites, activeRoom, camera.position.x, camera.position.z, dt, 1, 1, emitHearth);
    hearthLight.intensity = 5.0 + 0.65 * Math.sin(fireClock * 8.3) + 0.35 * Math.sin(fireClock * 15.7);
  }
  particles.pFlush(pools.additive);
  particles.pFlush(pools.alpha);
}

scene.background = new THREE.Color(0x1c1a17);
const controls = new OrbitControls(camera, canvas);
controls.enablePan = false;
bindKeyboardOrbit({ canvas, camera, controls, minDistance: 0.6, maxDistance: 6.5 });

let activeRoom = 'small';
function enter(name) {
  activeRoom = name;
  const space = rooms[name],
    s = space.spawn,
    inside = name === 'hall' ? 6.5 : 3.2;
  if (name === 'small') {
    const narrow = canvas.clientWidth < canvas.clientHeight;
    camera.position.set(-2.35, 1.48, 2.02);
    controls.target.set(narrow ? 0.15 : 0.75, 1.08, -1.65);
    roomFill.position.set(1.2, 2.1, 0.2);
  } else if (name === 'cellar') {
    camera.position.set(s.x, 1.55, s.z);
    controls.target.set(space.cx, 1.42, 0);
    roomFill.position.set(space.cx, 2.3, -1.9);
  } else {
    camera.position.set(s.x, 2.2, s.z);
    controls.target.set(space.cx, 2.6, space.cz);
    roomFill.position.set(space.cx, 5.2, space.cz);
  }
  controls.maxDistance = inside;
  controls.minDistance = 0.6;
  controls.update();
  for (const button of document.querySelectorAll('[data-room]')) button.setAttribute('aria-pressed', String(button.dataset.room === name));
  space.arrive();
}
for (const button of document.querySelectorAll('[data-room]')) button.addEventListener('click', () => enter(button.dataset.room));
const urlParams = new URL(location.href).searchParams;
let night = urlParams.has('night');
hourBtn.addEventListener('click', () => setHour((night = !night)));
setHour(night);
const initialRoom = urlParams.get('room');
enter(Object.hasOwn(rooms, initialRoom) ? initialRoom : 'small');

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
  const baseFov = activeRoom === 'hall' ? 50 : 54;
  camera.fov = THREE.MathUtils.clamp(baseFov / Math.min(camera.aspect, 1), baseFov, 74);
  camera.updateProjectionMatrix();
  pointScale.value = perspectivePointScale(canvas.clientHeight * Math.min(devicePixelRatio, 2), camera.fov);
}
window.addEventListener('resize', resize);
resize();

// Pre-warm the hearth flames and embers so the fireplace is alive on frame 1.
for (let i = 0; i < 45; i++) stepFire(1 / 30);

const clock = new THREE.Timer();
function frame() {
  clock.update();
  const dt = Math.min(clock.getDelta(), 0.1);
  sky.time += dt;
  for (const space of spaces) space.tick(dt);
  stepFire(dt);
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();
