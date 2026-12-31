// Shops full of goods: `?form=market|greengrocer|arcade`, `&from=` a place of PLACES below or six numbers, the eye and what it looks at, `&hour=night`, `&phone` for fewer shapes near by, `&bare` for no painter of goods.
import * as THREE from 'three';
import { groundUnder } from 'roamwright/geometry/premises/building-plan.js';
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { createWalkInBuilding } from 'roamwright/rendering/premises/walk-in-building.js';
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';
import { createGoodsStock } from 'roamwright/rendering/props/goods-stock.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { FORMS, LABELS } from './market-hall-plan.js';

const PLACES = {
  aisle: [[6.4, 1.65, 5.7], [14, 1.2, 5.4]],
  shelf: [[11, 1.5, 5.8], [11.4, 1.1, 4]],
  cold: [[7, 1.6, 2.6], [15, 1, 0.8]],
  fruit: [[6.2, 1.65, 11.6], [2.6, 0.7, 8.6]],
  counters: [[21.4, 1.65, 11.6], [25, 0.9, 5]],
  fish: [[23, 1.6, 4.2], [25, 0.8, 2.6]],
  tills: [[6.4, 1.7, 18.8], [16, 0.9, 13.6]],
  chests: [[17.4, 1.65, 7.6], [21, 0.5, 4.4]],
  over: [[1, 4.4, 19], [18, 0, 5]],
  shop: [[7.6, 1.6, 7], [2, 0.8, 0.6]],
  walk: [[2, 1.65, 13.6], [18, 2.2, 10.6]],
  front: [[17, 1.65, 14.6], [21, 2.1, 7]],
  clothes: [[9.6, 1.65, 9.4], [4, 1.1, 2]],
  cafe: [[26, 1.65, 13], [30, 1.1, 21]],
}; // prettier-ignore

const asked = new URLSearchParams(location.search),
  canvas = document.querySelector('#view'),
  plan = FORMS[asked.get('form') ?? 'market'],
  isNight = asked.get('hour') === 'night',
  from = asked.get('from') ?? 'aisle',
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }),
  scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.08, 400),
  sun = new THREE.DirectionalLight(isNight ? 0x8fa8d8 : 0xfff0d8, isNight ? 0.25 : 3.4),
  horizon = new THREE.Color(isNight ? 0x0b1020 : 0xbcd2ea),
  zenith = new THREE.Color(isNight ? 0x03050c : 0x5e93d4);
renderer.setPixelRatio(asked.has('phone') ? 1 : devicePixelRatio);
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
scene.background = horizon;
scene.add(new THREE.HemisphereLight(horizon, 0x6a5c48, isNight ? 0.25 : 1.6), sun, sun.target);
sun.position.set(-8, 34, 48);
sun.target.position.set(12, 0, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 120 });
sun.shadow.normalBias = 0.03;

const mirrored = new THREE.DataTexture(new Uint8Array([...zenith.clone().multiplyScalar(255).toArray(), 255].map(Math.round)), 1, 1);
mirrored.needsUpdate = true;
const stock = asked.has('bare')
    ? null
    : createGoodsStock({ labels: LABELS, reach: asked.has('phone') ? { near: 3, most: 1400, sides: 8 } : {} }),
  kit = createWalkInKit({ mirrored, stock }),
  ground = layGround({
    rect: { x0: -32, z0: -32, x1: 64, z1: 64 },
    heightAt: () => -0.02,
    base: { surface: 'flags', colour: 0x9a958a, wear: 0.4 },
    areas: [],
    holes: [groundUnder(plan)],
  }),
  spaces = createSpaces({ id: 'land', bound: 200, ground: () => 0, ceiling: () => 60, waterLevel: -90 });
for (const { faces } of ground.tiles()) scene.add(cityMesh(faces, kit.outside));
if (isNight) kit.uniforms.uNight.value = kit.glass.uNight.value = 1;
const building = createWalkInBuilding({ plan, kit, parent: scene, spaces }),
  sky = {
    ...{ day: isNight ? 0 : 1, dusk: 0, wet: 0, dust: 0, nightSky: 1, window: horizon.clone().lerp(zenith, 0.38), sunColor: sun.color, time: 0 },
    sunDir: sun.position.clone().sub(sun.target.position).normalize(),
  },
  [eye, aim] = PLACES[from] ?? [from.split(',').slice(0, 3).map(Number), from.split(',').slice(3).map(Number)]; // prettier-ignore
Object.assign(window, { building, camera, stock });
camera.position.set(...eye);
camera.lookAt(...aim);

let frames = 0;
renderer.setAnimationLoop(() => {
  camera.updateMatrixWorld();
  sky.time += 1 / 60;
  kit.update(1 / 60, sky);
  building.update(1 / 60, { camera, bodies: [] });
  stock?.update(camera);
  renderer.render(scene, camera);
  if (++frames < 60 || !building.told.built) return;
  const { calls, triangles } = renderer.info.render;
  Object.assign(canvas.dataset, { drawn: '', calls, triangles, ...building.told, ...stock?.told });
  if (frames % 200 === 60) console.info('hall', JSON.stringify({ calls, triangles, ...building.told, ...stock?.told }));
});
