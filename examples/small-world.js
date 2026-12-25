/**
 * The small world: a harbour valley put together by hand from the engine's parts, from its data to its frame loop, for a world that wants
 * its own frame. A world in one call is `examples/small-place/`: begin there.
 * @module
 */

import * as THREE from 'three';
import { createDaylightSky, createMarketHours, createOrbitCamera, createSkyPanorama, createSpaces } from 'roamwright';
import { litShare } from 'roamwright/math/light/lit-share.js';
import { createSunMoonCycle } from 'roamwright/rendering/sky/daylight.js';
import { createWiki } from 'roamwright/runtime/wiki/wiki.js';
import { initExample } from './stage.js';
import { buildSmallWorldLand } from './small-world-land.js';
import { buildSmallWorldTown } from './small-world-town.js';
import { buildSmallWorldLife } from './small-world-life.js';
import { articles } from './small-world-articles.js';
import { wikiOf } from './small-world-wiki.js';

// Plain world data: everything that makes this small coastal valley this one.
const WORLD = {
  sea: 0,
  coastZ: 22,
  riverX: z => -76 + 14 * Math.sin(z * 0.022),
  town: {
    id: 'harbour-town',
    x: 0,
    z: 18,
    plan: {
      yaw: 0,
      half: 52,
      depth: 82,
      wall: 0xc4b89f,
      wallWalk: true,
      inland: false,
      gates: [
        { side: 'back', u: 0, great: true },
        { side: 'left', v: 46 },
        { side: 'right', v: 46 },
      ],
    },
  },
  houses: [
    { x: -34, z: -2, w: 10, d: 8.5, h: 6.2, form: 'gable', rot: Math.PI / 2, style: 'town' },
    { x: -34, z: -15, w: 9.5, d: 8, h: 6.8, form: 'hip', rot: Math.PI / 2, style: 'stone' },
    { x: -34, z: -28, w: 9, d: 8, h: 9.2, form: 'tower', rot: Math.PI / 2, style: 'stone' },
    { x: -33, z: -42, w: 11, d: 10, h: 6.0, form: 'courtyard', rot: 0, style: 'town', court: [4.2, 3.6] },
    { x: -19, z: -42, w: 9.5, d: 8, h: 6.4, form: 'gable', rot: 0, style: 'town' },
    { x: -20, z: 2, w: 9, d: 7.5, h: 5.8, form: 'flat', rot: 0, style: 'town' },
    { x: -6, z: -45, w: 10, d: 9, h: 7.5, form: 'dome', rot: 0, style: 'stone' },
    { x: 9, z: -45, w: 10, d: 8.5, h: 6.6, form: 'hip', rot: 0, style: 'town' },
    { x: 24, z: -43, w: 9.5, d: 8, h: 6.2, form: 'gable', rot: 0, style: 'town' },
    { x: 35, z: -38, w: 11, d: 10, h: 6.2, form: 'courtyard', rot: -Math.PI / 2, style: 'stone', court: [4.2, 3.6] },
    { x: 35, z: -23, w: 9, d: 8, h: 6.8, form: 'gable', rot: -Math.PI / 2, style: 'town' },
    { x: 35, z: -10, w: 9.5, d: 8, h: 6.5, form: 'hip', rot: -Math.PI / 2, style: 'stone' },
    { x: 34, z: 3, w: 9, d: 8, h: 8.8, form: 'round', rot: -Math.PI / 2, style: 'stone' },
    { x: 20, z: 2, w: 9.5, d: 7.5, h: 6.0, form: 'gable', rot: 0, style: 'town' },
    { x: -34, z: 10, form: 'windmill', rot: Math.PI / 2, style: 'stone' },
  ],
  marketStalls: [
    [-11, -18, 0.25],
    [-3.5, -20.5, -0.05],
    [4.5, -20.5, 0.1],
    [11.5, -17.5, -0.25],
  ],
  lamps: [
    [-32, 16],
    [-16, 16],
    [16, 16],
    [32, 16],
    [-13, -7],
    [13, -7],
    [-13, -27],
    [13, -27],
    [0, -34],
  ],
  pasture: { x: 86, z: -16, r: 22 },
  views: {
    overview: { eye: [-98, 46, 102], target: [4, 5, -6] },
    market: { eye: [-14, 7.5, 1.5], target: [0, 2.2, -17] },
    mill: { eye: [-9, 5, 27], target: [-33, 7.5, 9] },
    harbour: { eye: [62, 14, 68], target: [-6, 4.5, 20] },
    trader: { eye: [15, 6, 44], target: [9, 3.4, 29] },
    pasture: { eye: [66, 8.5, 16], target: [86, 1.5, -16] },
  },
};

const {
  canvas,
  renderer,
  camera,
  scene,
  worldGroup,
  seed,
  random: rng,
  noise,
  hash,
  shapes,
} = initExample({
  seed: 42,
  fov: 40,
});

const { groundAt, waterTime, reedTime, rocks } = buildSmallWorldLand({ world: WORLD, worldGroup, seed, rng, noise, hash, shapes });
const spaceKit = createSpaces({ id: 'world', ground: groundAt });
const { glass, lampUniforms, machines, market, movers } = buildSmallWorldTown({
  world: WORLD,
  worldGroup,
  seed,
  rng,
  noise,
  hash,
  shapes,
  groundAt,
  spaceKit,
});
const life = buildSmallWorldLife({ world: WORLD, rocks, worldGroup, rng, noise, hash, groundAt, spaceKit, camera, renderer });

// Sky, daylight cycle, crowd updater and camera.
const {
  sky: daySky,
  sun,
  hemi,
  lightDir,
} = createDaylightSky({
  scene,
  renderer,
  noise,
  sky: {
    zenith: [0.22, 0.46, 0.72],
    horizon: [0.88, 0.84, 0.76],
    cloudColor: [1.0, 0.94, 0.84],
    sunGlow: [1.0, 0.8, 0.52],
    sunDir: [-0.74, 0.26, 0.61],
  },
  sunPosition: [-120, 56, 95],
  shadowRadius: 140,
  shadowFar: 420,
  // the stallholders keep the market's hours, and everybody else goes in as the night comes on
  getAwayShare: hours => (hours === 'market' ? Number(!marketOpen()) : lampUniforms.night.value * 0.8),
  isClockTurned: () => clockJumped,
  normalBias: 0.07,
  fogColor: 0xd8ddd6,
  fogDensity: 0.0011,
});
const nightSky = createSkyPanorama(noise, {
  zenith: [0.03, 0.06, 0.14],
  horizon: [0.09, 0.14, 0.24],
  ground: [0.05, 0.07, 0.11],
  cloudColor: [0.16, 0.21, 0.32],
  sunGlow: [0.46, 0.56, 0.82],
  sunDir: [-0.5, 0.45, -0.74],
  cloudCover: 0.58,
  stars: 0.9,
});
const sunMoon = createSunMoonCycle({ sunRise: 0.85, sunOffset: 0.48, sunTilt: 0.22 });
const sunVec = new THREE.Vector3(),
  moonVec = new THREE.Vector3();

let hour = new URL(location.href).searchParams.has('night') ? 0.92 : 0.69; // golden late afternoon, or night
let passing = false;
const hourBtn = document.querySelector('#hour');
const cycleBtn = document.querySelector('#cycle');

function applyDaylight() {
  sunMoon(hour, 10, 0.3, sunVec, moonVec);
  const daylight = THREE.MathUtils.smoothstep(sunVec.y, -0.05, 0.24);
  const nightShare = 1 - daylight;
  const dusk = Math.max(0, 1 - Math.abs(sunVec.y - 0.08) / 0.2);
  sun.position.copy(sunVec.y > 0 ? sunVec : moonVec).multiplyScalar(170);
  lightDir.copy(sun.position).normalize();
  sun.color.setRGB(
    THREE.MathUtils.lerp(0.56, 1.0, daylight),
    THREE.MathUtils.lerp(0.65, 0.86 - dusk * 0.16, daylight),
    THREE.MathUtils.lerp(0.86, 0.68 - dusk * 0.25, daylight),
  );
  sun.intensity = 0.48 + 2.35 * daylight;
  hemi.color.setRGB(
    THREE.MathUtils.lerp(0.22, 0.88, daylight),
    THREE.MathUtils.lerp(0.29, 0.93 - dusk * 0.1, daylight),
    THREE.MathUtils.lerp(0.46, 0.98 - dusk * 0.14, daylight),
  );
  hemi.groundColor.setRGB(
    THREE.MathUtils.lerp(0.09, 0.42, daylight),
    THREE.MathUtils.lerp(0.11, 0.4, daylight),
    THREE.MathUtils.lerp(0.14, 0.32, daylight),
  );
  hemi.intensity = 0.42 + 0.88 * daylight;
  scene.background = nightShare > 0.55 ? nightSky : daySky;
  scene.fog.color.setRGB(
    THREE.MathUtils.lerp(0.07, 0.84 + dusk * 0.06, daylight),
    THREE.MathUtils.lerp(0.1, 0.86 - dusk * 0.12, daylight),
    THREE.MathUtils.lerp(0.16, 0.83 - dusk * 0.2, daylight),
  );
  lampUniforms.night.value = nightShare;
  glass.emissiveIntensity = nightShare * 1.9 * litShare(1, 21 / 24);
  hourBtn.setAttribute('aria-pressed', String(nightShare > 0.5));
  hourBtn.textContent = nightShare > 0.5 ? 'Day' : 'Night';
}

let clockJumped = true; // until the frame that puts everybody where the hour wants them
const marketOpen = () => hour >= 0.24 && hour <= 0.8;
const markets = createMarketHours({
  camera,
  getFrame: () => frameCount,
  clockTurned: () => clockJumped,
  isOpen: marketOpen,
  kitNew: market.houseKit.kitNew,
  kitAt: market.houseKit.kitAt,
  kitStatic: market.kitStatic,
  instancedOf: market.instancedOf,
  stallCover: market.stallCover,
});
markets.addStalls(market.stalls, { id: 'world', group: worldGroup });

hourBtn.addEventListener('click', () => {
  hour = hour > 0.82 || hour < 0.22 ? 0.69 : 0.92;
  clockJumped = true;
  applyDaylight();
});
cycleBtn.addEventListener('click', () => {
  passing = !passing;
  cycleBtn.setAttribute('aria-pressed', String(passing));
  cycleBtn.textContent = passing ? 'Pause time' : 'Pass time';
});
applyDaylight();

let elapsed = 0,
  frameCount = 0;
const updater = life.createUpdater({
  getTime: () => elapsed,
  getFrame: () => frameCount,
  getLightDir: () => lightDir,
  shadowRange: 140,
  shadowFar: 420,
});

// The view of each place that the wiki tells of, beside the buttons' own.
const placeViews = articles
  .filter(({ place }) => place)
  .map(({ name, place: { x, z, away } }) => [name, { eye: [x - 0.6 * away, 0.5 * away, z + 0.7 * away], target: [x, 2, z] }]);
const initialView = new URL(location.href).searchParams.get('view');
const rig = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views: { ...WORLD.views, ...Object.fromEntries(placeViews) },
  initialView: WORLD.views[initialView] ? initialView : 'overview',
  groundAt: (px, pz) => Math.max(WORLD.sea, groundAt(px, pz)),
  minClearance: 2,
  minDistance: 8,
  maxDistance: 280,
  far: 2400,
  onDraw: () => {},
});

// The wiki lies over the world; an article of a place shows it on the land's map and takes the camera there.
const land = {
  ...{ ground: groundAt, waterLevel: WORLD.sea, x0: -160, z0: -170, size: 320, houses: WORLD.houses },
  rivers: [{ width: 12, line: Array.from({ length: 16 }, (_, i) => [WORLD.riverX(-20 - i * 10), -20 - i * 10]) }],
};
const wikiPage = createWiki({ ...wikiOf(land), travel: ({ name }) => rig.selectView(name) });
document.querySelector('#wiki').addEventListener('click', () => wikiPage.open());

// Settle ships, gulls and horses before the opening frame.
life.step(0.05, 0.5);

const clock = new THREE.Timer();
function animate() {
  clock.update();
  const dt = Math.min(clock.getDelta(), 0.1);
  elapsed += dt;
  frameCount++;
  if (passing) {
    hour = (hour + dt / 48) % 1;
    applyDaylight();
  }
  waterTime.value = elapsed;
  reedTime.value = elapsed;
  lampUniforms.time.value = elapsed;
  life.step(dt, elapsed);
  movers.update(elapsed, life.breeze);
  machines.update(elapsed, { hour: hour * 24, breeze: life.breeze });
  updater.updateCrowds();
  markets.updateMarkets();
  clockJumped = false;
  rig.clampCamera();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
