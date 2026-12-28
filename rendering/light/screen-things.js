/**
 * A horse at the gallop and a vehicle turning on its stand, to be filmed for screens (`screen-cast.js`).
 *
 * ```js
 * import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';
 * import { screenHorse } from 'roamwright/rendering/light/screen-things.js';
 *
 * const cast = createScreenCast({ things: [screenHorse({ hex: 0x5a3420 }), screenHorse({ hex: 0xd8d2c6, speed: 1.5 })] });
 * onFrame(seconds => cast.update(renderer, seconds));
 * ```
 *
 * @level whole
 * @need a horse or a car for an advertisement on a screen
 * @module
 */
import * as THREE from 'three';
import { horsePose } from '../../motion/animals/animal-bearing.js';
import { rigHorse, rigHorseAtOnce } from '../animals/animal-horse-figure.js';
import { HORSE_DETAIL } from '../../geometry/people/screen-cast-jobs.js';
import { createVehicleFleet } from '../vehicles/vehicle-fleet.js';

const STEP = 0.05, // seconds at most that a horse is moved on by at once
  FALLS_IN = 1.5; // seconds until it goes at the pace it is told

/**
 * @param {object} [o]
 * @param {number} [o.hex=0x4a2a1a] Its coat.
 * @param {number} [o.speed=11] Metres a second: 1.5 is a walk, 4 a trot, 11 a gallop.
 * @param {number} [o.turned=1.25] How far it is turned from the camera, radians; half a turn's half is from the side.
 * @param {object[]} [o.parts] Its two skins, where a worker has made them (`'screen horse'` of `screenCastJobs`).
 * @returns {import('./screen-cast.js').ScreenTake}
 */
export function screenHorse({ hex = 0x4a2a1a, speed = 11, turned = 1.25, parts } = {}) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }),
    own = { hex, tack: false, build: 'horse', marked: true, detail: HORSE_DETAIL },
    horse = parts ? rigHorse(material, { ...own, parts }) : rigHorseAtOnce(material, own),
    stand = new THREE.Group();
  stand.add(horse.mesh);
  stand.rotation.y = turned;
  let last = -FALLS_IN,
    gone = 0;
  return {
    ...{ object: stand, from: [0, 1.25, 11], at: [0, 1.45, 0], high: 3.5 },
    update(seconds) {
      const passed = Math.min(FALLS_IN, Math.max(0, seconds - last));
      last = seconds;
      for (let left = passed; left > 1e-4; left -= STEP) {
        const step = Math.min(STEP, left);
        // its legs follow the way it has come, which is told them here alone: it stays before the camera
        horse.mesh.matrixWorld.makeTranslation(0, 0, (gone += speed * step));
        horsePose(horse, step, seconds - left, speed);
      }
    },
  };
}

/**
 * @param {string} kind Its kind (`geometry/vehicles/vehicle-kinds.js`).
 * @param {object} o
 * @param {object} o.uniforms What the town's windows share, as `createVehicleFleet` takes it.
 * @param {Record<string, object[]>} o.forms What it is drawn with, made ahead on workers (`orderVehicles`).
 * @param {number} [o.paint=0xa01822] Its colour.
 * @param {number} [o.turns=0.35] Radians a second it turns.
 * @returns {import('./screen-cast.js').ScreenTake}
 */
export function screenVehicle(kind, { uniforms, forms, paint = 0xa01822, turns = 0.35 }) {
  const group = new THREE.Group(),
    camera = new THREE.PerspectiveCamera(),
    fleet = createVehicleFleet({ group, uniforms, kinds: { [kind]: true }, forms: { [kind]: forms[kind] }, capacity: 1 }),
    { length } = fleet.shapeOf(kind),
    away = length * 3.4;
  const { r, g, b } = new THREE.Color(paint),
    look = { r, g, b, metal: 1, roll: 0, steer: 0, lights: 1, signals: 0, led: false };
  camera.position.set(0, 1.4, away * 0.4);
  camera.updateMatrixWorld();
  return {
    ...{ object: group, from: [0, 1.7, away], at: [0, length * 0.42, 0], high: length * 1.02 },
    update(seconds) {
      fleet.begin(camera);
      fleet.put(kind, 0, 0, 0, seconds * turns, 0, look);
      fleet.end();
    },
  };
}
