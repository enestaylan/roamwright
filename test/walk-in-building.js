// A small house one walks into: `?from=street|garden|hall|glass|gallery|class|cellar|office|court|canteen|above`, `&hour=night`, `&form=small|wing|court|gate|store|lift`; the gate house is
// seen `from=gate|sky|round|arches|bay|bridge|over`, the store `from=store|lanes|edge|landed|machines`,
// that with three lifts `from=lifts|call|cabin|goods|rides`. Arrow keys walk. Without
// `from` a visitor goes in by the revolving door by themselves, which is the test.
import * as THREE from 'three';
import { workedHeights } from 'roamwright/geometry/ground/ground-heights.js';
import { groundAround } from 'roamwright/geometry/premises/around-house.js';
import { groundUnder } from 'roamwright/geometry/premises/building-plan.js';
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { createPlayer } from 'roamwright/motion/visitor/player.js';
import { createWalkInBuilding } from 'roamwright/rendering/premises/walk-in-building.js';
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { FORMS, TWIN_HOUSE } from './walk-in-plan.js';

const PLACES = {
  street: [[27, 1.7, 26], [10, 3.4, 8]],
  door: [[10.6, 1.7, 17.5], [10, 1.6, 8]],
  garden: [[11, 1.7, -6], [10.6, 1.8, 6]],
  hall: [[12.6, 1.7, 10.6], [8, 2.5, 1]],
  glass: [[7, 1.7, 7.6], [16, 1.4, 6]],
  gallery: [[12.6, 5.1, 5.2], [8, 2.4, 11]],
  class: [[1, 1.6, 6.8], [5, 1.1, 11]],
  office: [[5, 5, 1.2], [1.2, 4.2, 9]],
  cellar: [[12.5, -1.2, 9], [7.5, -1.6, 2]],
  court: [[7.5, 1.7, 18.6], [13, 2.2, 4]],
  above: [[44, 13, 34], [12, 3, 10]],
  canteen: [[16.2, 1.7, 14.8], [27, 1.2, 4]],
  gate: [[21, 1.6, 27], [11, 2.8, 12]],
  sky: [[8.4, 1.7, 13.2], [13, 4.4, 4]],
  round: [[14, 1.7, 5.2], [10, 1.7, 2.2]],
  arches: [[8, 1.7, 11.5], [17, 1.6, 6.5]],
  bay: [[6.4, 1.7, 12.6], [-1, 1, 6.5]],
  bridge: [[23, 2.2, -14], [12, 3.6, -2]],
  over: [[8, 5.3, 1.2], [15, 4.6, 8]],
  store: [[1.2, 1.7, 14.6], [12, 2.2, 4]],
  lanes: [[2.6, 1.7, 5.4], [9, 3, 4.2]],
  edge: [[27.6, 1.7, 11.6], [20, 3.2, 6.6]],
  landed: [[14.9, 6.2, 7.4], [8, 4, 5.4]],
  machines: [[3.4, 1.65, 9.4], [0.3, 1.7, 7.2]],
  lifts: [[8, 1.65, 9.4], [6.6, 1.5, 0]],
  call: [[4.1, 1.65, 3.5], [3.3, 1.2, 1.4]],
  cabin: [[3, 1.65, 1.4], [3.4, 1.25, 3]],
  goods: [[11.1, 1.65, 4.3], [11.2, 1, 1]],
  rides: [[7.2, 1.65, 1.1], [7.2, 1.5, 6]],
}; // prettier-ignore

const asked = new URLSearchParams(location.search),
  canvas = document.querySelector('#view'),
  result = document.querySelector('#result'),
  plan = FORMS[asked.get('form') ?? 'small'],
  isNight = asked.get('hour') === 'night',
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }),
  scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.08, 600),
  sun = new THREE.DirectionalLight(isNight ? 0x8fa8d8 : 0xfff0d8, isNight ? 0.25 : 3.4),
  horizon = new THREE.Color(isNight ? 0x0b1020 : 0xbcd2ea),
  zenith = new THREE.Color(isNight ? 0x03050c : 0x5e93d4);
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
scene.background = horizon;
scene.add(new THREE.HemisphereLight(horizon, 0x6a5c48, isNight ? 0.25 : 1.6), sun, sun.target);
sun.position.set(-18, 34, 38);
sun.target.position.set(10, 0, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 120 });
sun.shadow.normalBias = 0.03;

const mirrored = new THREE.DataTexture(new Uint8Array([...zenith.clone().multiplyScalar(255).toArray(), 255].map(Math.round)), 1, 1);
mirrored.needsUpdate = true;
const kit = createWalkInKit({ mirrored }),
  box = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], // prettier-ignore
  hasRound = Boolean(plan.around),
  { areas, flights, grades } = groundAround(plan, plan.around ?? {}),
  square = { points: box(-6, 12, 30, 24), y: 0, surface: 'flags', colour: 0xa39c8f, edge: { width: 0.2, rise: 0, colour: 0x8b857a } },
  ground = layGround({
    rect: { x0: -48, z0: -48, x1: 72, z1: 72 },
    heightAt: workedHeights({ heightAt: () => (hasRound ? -0.64 : -0.02), grades }),
    base: { surface: 'grass', colour: 0x66803a, wear: 0.4 },
    areas: hasRound ? areas : [square],
    flights,
    holes: [plan, ...(hasRound ? [TWIN_HOUSE] : [])].map(groundUnder),
  }),
  spaces = createSpaces({ id: 'land', bound: 200, ground: hasRound ? ground.heightAt : () => 0, ceiling: () => 60, waterLevel: -90 });
for (const { faces } of ground.tiles()) scene.add(cityMesh(faces, kit.outside));
if (isNight) kit.uniforms.uNight.value = kit.glass.uNight.value = 1;

const began = performance.now(),
  building = createWalkInBuilding({ plan, kit, parent: scene, spaces }),
  twin = hasRound ? createWalkInBuilding({ plan: TWIN_HOUSE, kit, parent: scene, spaces }) : null,
  stoodAfter = performance.now() - began,
  sky = {
    ...{
      day: isNight ? 0 : 1,
      dusk: 0,
      wet: 0,
      dust: 0,
      nightSky: 1,
      window: horizon.clone().lerp(zenith, 0.38),
      sunColor: sun.color,
      time: 0,
    },
    sunDir: sun.position.clone().sub(sun.target.position).normalize(),
  },
  visitor = createPlayer(spaces, { eye: 1.7, radius: 0.3 }),
  body = { x: 0, y: 0, z: 0, vx: 0, vz: 0, radius: 0.3, visitor: true },
  from = asked.get('from');
window.building = building;
visitor.place(10, 17, 0);
addEventListener('keydown', ({ key }) => steer(key, 1));
addEventListener('keyup', ({ key }) => steer(key, 0));
function steer(key, on) {
  if (key === 'ArrowUp') visitor.input.forward = on;
  if (key === 'ArrowDown') visitor.input.forward = -on;
  if (key === 'ArrowLeft') visitor.player.yaw += on * 0.12;
  if (key === 'ArrowRight') visitor.player.yaw -= on * 0.12;
}

const rider = { y: from ? PLACES[from][0][1] - 1.65 : 0 };
let frames = 0,
  slowest = 0,
  ended = false;
const told = { painted: 0, inside: 0 };
function step(dt) {
  const { player } = visitor;
  if (!from && !ended) {
    // on to the middle of the hall, by the door that revolves
    visitor.input.forward = player.z > 8.5 ? 1 : 0;
    player.yaw = Math.atan2(player.x - 10, player.z - 7);
  }
  visitor.update(dt);
  Object.assign(body, { x: player.x, y: player.y - 1.7, z: player.z, vx: player.vx, vz: player.vz });
  if (from) {
    const [eye, aim] = PLACES[from];
    // whoever looks stands in a house with lifts, and is borne up
    const up = plan.lifts ? rider.y - (eye[1] - 1.65) : 0;
    if (plan.lifts) Object.assign(body, { x: eye[0], y: rider.y, z: eye[2], vx: 0, vz: 0 });
    camera.position.set(eye[0], eye[1] + up, eye[2]);
    camera.lookAt(aim[0], aim[1] + up, aim[2]);
  } else {
    camera.position.set(player.x, player.y, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  }
  camera.updateMatrixWorld();
  sky.time += dt;
  kit.update(dt, sky);
  const before = performance.now();
  building.update(dt, { camera, bodies: [body], visitor: body });
  twin?.update(dt, { camera, bodies: [body] });
  slowest = Math.max(slowest, performance.now() - before);
  if (from) rider.y = body.y;
  else if (body.y !== player.y - 1.7) player.y = body.y + 1.7;
  if (body.vx !== player.vx || body.vz !== player.vz) Object.assign(player, { vx: body.vx, vz: body.vz });
}
function report() {
  const { calls, triangles } = renderer.info.render;
  Object.assign(canvas.dataset, {
    drawn: '',
    calls,
    triangles,
    slowest: slowest.toFixed(1),
    stood: stoodAfter.toFixed(1),
    ...building.told,
  });
}
if (from) {
  renderer.setAnimationLoop(() => {
    step(1 / 60);
    renderer.render(scene, camera);
    if (++frames > 60 && building.told.built > 0) report();
  });
} else {
  renderer.setAnimationLoop(() => {
    step(1 / 60);
    if (frames++ % 6 === 0) renderer.render(scene, camera);
    if (ended) return;
    if (visitor.player.z > 16) told.painted = Math.max(told.painted, building.told.seen);
    if (visitor.player.z > 8.6 && frames < 1500) return;
    ended = true;
    building.settle().then(() => {
      renderer.render(scene, camera);
      report();
      const { calls, triangles } = renderer.info.render,
        isIn = visitor.player.z <= 8.6 && Math.abs(visitor.player.y - 1.7) < 0.05,
        isRight = isIn && building.told.seen > 0 && building.told.shells === 0 && renderer.getContext().getError() === 0;
      result.textContent = `${isRight ? 'PASS' : 'FAIL'}: in by the door at ${visitor.player.z.toFixed(1)} m, ${building.told.seen} rooms seen of ${building.told.built} built, ${building.told.shells} built in haste, ${calls} draws, ${triangles} triangles`;
    });
  });
}
