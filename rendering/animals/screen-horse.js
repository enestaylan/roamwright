/**
 * A horse that goes at any pace before a camera, to be filmed for screens (`rendering/light/screen-cast.js`).
 *
 * ```js
 * import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';
 * import { screenHorse } from 'roamwright/rendering/animals/screen-horse.js';
 *
 * const cast = createScreenCast({ things: [screenHorse({ hex: 0x5a3420 }), screenHorse({ hex: 0xd8d2c6, speed: 1.5 })] });
 * onFrame(seconds => cast.update(renderer, seconds));
 * ```
 *
 * @level whole
 * @need a horse for an advertisement on a screen
 * @module
 */
import * as THREE from 'three';
import { HORSE_DETAIL } from '../../geometry/animals/screen-horse-jobs.js';
import { horsePose } from '../../motion/animals/animal-bearing.js';
import { rigHorse, rigHorseAtOnce } from './animal-horse-figure.js';

const STEP = 0.05, // seconds at most that a horse is moved on by at once
  FALLS_IN = 1.5; // seconds until it goes at the pace it is told

/**
 * @param {object} [o]
 * @param {number} [o.hex=0x4a2a1a] Its coat.
 * @param {number} [o.speed=11] Metres a second: 1.5 is a walk, 4 a trot, 11 a gallop.
 * @param {number} [o.turned=1.25] How far it is turned from the camera, radians: 0 comes towards it, `Math.PI / 2` goes past it.
 * @param {object[]} [o.parts] Its two skins, where a worker has made them (`'screen horse'` of `screenHorseJobs`).
 * @returns {import('../light/screen-cast.js').ScreenTake}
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
