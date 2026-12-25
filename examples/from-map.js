/**
 * The map page: a harbour town that stands where a page of numbers says, beside the map those numbers draw; and with
 * `?place=district` a whole district, five kilometres a side with some four thousand houses, by the same few calls.
 * @module
 */

import * as THREE from 'three';
import { createDaylightSky, createOrbitCamera, createPool, createSkyPanorama } from 'roamwright';
import { openMapPlace } from 'roamwright/geometry/maps/map-place.js';
import { drawPlaceGround } from 'roamwright/rendering/land/place-ground.js';
import { sstep } from 'roamwright/math/numbers/scalar.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { createShadowSnap } from 'roamwright/rendering/shadows/shadow-alignment.js';
import { createFrameBudget } from 'roamwright/runtime/frames/frame-budget.js';
import { nextFrame } from 'roamwright/runtime/frames/frame-yield.js';
import { createHandOver } from 'roamwright/runtime/workers/hand-over.js';
import { drawChart } from './from-map-chart.js';
import { mapData } from './from-map-data.js';
import { districtData } from './from-map-district.js';
import { growMeadow } from './from-map-meadow.js';
import { standTown } from './from-map-town.js';
import { initExample } from './stage.js';

const params = new URL(location.href).searchParams,
  isDistrict = params.get('place') === 'district',
  stage = initExample({ seed: 7, fov: 42 }),
  { canvas, renderer, camera, scene, worldGroup, seed, noise } = stage;

// What a place is made of: its data, the streets along which houses are to be made up, and how close the points of its ground lie.
const given = isDistrict
    ? { ...districtData(seed), spacing: 5 }
    : { data: mapData, quarters: [{ x: 225, z: 110, r: 120, houses: 26 }], spacing: 2.5 },
  views = isDistrict
    ? {
        harbour: { eye: [-560, 190, 2050], target: [-180, 10, 1180] },
        air: { eye: [900, 1150, 2900], target: [0, 0, 300] },
        street: { eye: [-176, 26, 1420], target: [-176, 6, 1180] },
        bridge: { eye: [322, 38, 1104], target: [401, 10, 1000] },
        plan: { eye: [0, 5200, 1], target: [0, 0, 0] },
      }
    : {
        harbour: { eye: [118, 46, 330], target: [-16, 6, 128] },
        air: { eye: [40, 560, 520], target: [-10, 0, 40] },
        street: { eye: [-60, 24, 14], target: [-14, 5, 90] },
        bridge: { eye: [176, 22, 112], target: [122, 5, 52] },
        plan: { eye: [0, 1190, 1], target: [0, 0, 0] },
      };

// The place: workers lay it out and bake its ground, and the page goes on drawing.
const began = performance.now(),
  pool = createPool({ createWorker: () => new Worker(new URL('./from-map-worker.js', import.meta.url), { type: 'module' }) }),
  place = await openMapPlace({ ...given, seed, pool, yieldFrame: nextFrame }),
  groundReady = performance.now() - began;

const rig = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: Object.hasOwn(views, params.get('view')) ? params.get('view') : 'harbour',
  groundAt: (x, z) => Math.max(0, place.heightAt(x, z) || 0),
  minClearance: 1.7,
  minDistance: 5,
  maxDistance: place.area.size * 1.5,
  far: place.area.size * 7,
  onDraw: () => {},
});
const numbers = name => params.get(name)?.split(',').map(Number);
if (numbers('eye')) camera.position.set(...numbers('eye'));
if (numbers('at')) rig.controls.target.set(...numbers('at'));
rig.controls.update();

// What each frame may spend on what comes to stand: a few milliseconds of building, and so many bytes sent to the card.
stage.PieceBatch = createPieceBatch({ renderer, camera });
stage.budget = createFrameBudget();
stage.handOver = createHandOver({ painted: nextFrame, frameShare: () => 1.5e6 });
const SHADED = 520; // metres about the view in which the sun casts shadows
stage.shaded = SHADED;
const ground = drawPlaceGround(place, { parent: worldGroup, camera, PieceBatch: stage.PieceBatch }),
  town = standTown(place, stage),
  meadow = growMeadow(place, stage);

// Daylight and dusk. The sun's shadows lie in a square about what is looked at.
const SUN = [-450, 390, 495],
  {
    sky: daySky,
    sun,
    hemi,
  } = createDaylightSky({
    scene,
    renderer,
    noise,
    sky: { sunDir: [-0.62, 0.42, 0.66] },
    sunPosition: SUN,
    shadowRadius: SHADED,
    shadowFar: 1500,
    shadowMapSize: 4096,
    normalBias: 0.3,
    fogColor: 0xd0dcd8,
    fogDensity: isDistrict ? 0.00012 : 0.0005,
  }),
  duskSky = createSkyPanorama(noise, {
    zenith: [0.12, 0.18, 0.34],
    horizon: [0.62, 0.46, 0.42],
    ground: [0.1, 0.1, 0.12],
    cloudColor: [0.5, 0.38, 0.4],
    sunGlow: [0.85, 0.46, 0.26],
    sunDir: [-0.86, 0.06, 0.5],
    cloudCover: 0.55,
    stars: 0.35,
  }),
  hour = document.querySelector('#hour');
let dusk = params.has('dusk');
function applyHour() {
  town.setNight(dusk);
  scene.background = dusk ? duskSky : daySky;
  scene.fog.color.setHex(dusk ? 0x6d6a78 : 0xd0dcd8);
  hemi.color.setHex(dusk ? 0x93a5d2 : 0xe3eef8);
  hemi.groundColor.setHex(dusk ? 0x453f42 : 0x6c6750);
  hemi.intensity = dusk ? 1 : 1.25;
  sun.color.setHex(dusk ? 0xffb488 : 0xffe6c2);
  sun.intensity = dusk ? 0.75 : 2.7;
  hour.setAttribute('aria-pressed', String(dusk));
  hour.textContent = dusk ? 'Day' : 'Dusk';
}
hour.addEventListener('click', () => {
  dusk = !dusk;
  applyHour();
});
applyHour();

const snap = createShadowSnap(),
  toSun = new THREE.Vector3(...SUN).normalize(),
  { target } = rig.controls;
function aimSun() {
  const texel = (2 * SHADED) / sun.shadow.mapSize.x,
    away = camera.position.distanceTo(target),
    share = Math.min(1, (SHADED * 0.7) / away); // where the view reaches farther than the square, it lies before the eye
  sun.target.position.lerpVectors(camera.position, target, share);
  snap(
    sun.target.position,
    sun.target.position.x,
    Math.max(0, place.heightAt(sun.target.position.x, sun.target.position.z) || 0),
    sun.target.position.z,
    toSun,
    texel,
  );
  sun.position.copy(sun.target.position).addScaledVector(toSun, 750);
  sun.target.updateMatrixWorld();
  // from so high up that the square is a patch of the picture, no shadows rather than a patch of them
  sun.shadow.intensity = 1 - sstep(SHADED * 2.5, SHADED * 5, camera.position.y);
}
scene.add(sun.target);

// The map beside it, drawn from the data as it came, and what was found wrong with it.
const chart = document.querySelector('#chart');
drawChart(chart.querySelector('canvas'), given.data, place.faults);
chart.querySelector('ol').replaceChildren(
  ...place.faults.map(fault => {
    const item = document.createElement('li');
    item.textContent = fault.text;
    return item;
  }),
);
const chartButton = document.querySelector('#map');
const showChart = shown => {
  chart.hidden = !shown;
  chartButton.setAttribute('aria-pressed', String(shown));
};
chartButton.addEventListener('click', () => showChart(chart.hidden));
showChart(!params.has('nomap'));

const other = document.querySelector('#place');
other.textContent = isDistrict ? 'The harbour' : 'A district';
other.addEventListener('click', () => {
  const url = new URL(location.href);
  for (const name of ['view', 'eye', 'at']) url.searchParams.delete(name);
  url.searchParams.set('place', isDistrict ? 'harbour' : 'district');
  location.assign(url);
});

if (isDistrict)
  for (const [view, name] of [
    ['harbour', 'The town'],
    ['street', 'Street'],
  ])
    document.querySelector(`[data-view=${view}]`).textContent = name;

const clock = new THREE.Timer();
const draw = () => {
  clock.update();
  stage.budget.begin();
  const seconds = clock.getElapsed();
  rig.clampCamera();
  ground.update(seconds);
  town.update(seconds);
  meadow.update(seconds);
  aimSun();
  // seen from high up nothing is near: a nearer plane farther off tells the water's edge from the sand's
  camera.near = Math.max(0.2, (camera.position.y - Math.max(0, place.heightAt(camera.position.x, camera.position.z) || 0)) * 0.08);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  stage.handOver.frameDrawn();
};
aimSun();
// The first picture comes once nothing long is left to do, so that none after it is held: the trees are grown, and the browser
// has compiled what is there beside the page.
await Promise.all([town.grown, renderer.compileAsync(scene, camera)]);
draw();
renderer.setAnimationLoop(draw);

const [{ houses, trees }] = await Promise.all([town.ready, ground.ready]),
  { counts, sheet, bridges, faults } = place,
  bridged = `${bridges.length} ${bridges.length === 1 ? 'bridge' : 'bridges'}`;
canvas.dataset.ground = Math.round(groundReady);
canvas.dataset.standing = Math.round(performance.now() - began);
document.querySelector('#status').textContent =
  `${given.data.heights.values.length} heights, ${counts.streets} streets, ${counts.footprints} plans: ` +
  `${sheet.stride}² points of ground, ${houses} buildings (${counts.madeUp} made up along bare streets), ` +
  `${trees} trees, ${bridged}, and ${faults.length} faults in the data found.`;
