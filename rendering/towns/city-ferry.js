/**
 * The ferries of a town of today, which cross its water and back, and the landings they lie at: over a straight river from bank to bank, or
 * between any two places of a harbour, in any of the forms of `ferry.js`.
 *
 * ```js
 * const ferry = createCityFerry({ group: scene, uniforms: cityUniforms(), x: 20, river }); // `river` as `createCityRiver` gives it
 * ferry.update(1 / 60, seconds); // each frame
 * // a harbour's steamer from one quay to another, already under way
 * createCityFerry({
 *   group: scene, uniforms, form: FERRY_FORMS.harbour, late: 90,
 *   route: { from: { x: -60, z: 440 }, to: { x: 900, z: 1100 }, stream: [0.8, 0.6], level: 0 },
 * });
 * ```
 *
 * @level place
 * @need a ferry that crosses the river of a town of today
 * @module
 */

import { CityFaces } from '../../geometry/builder/city-surface.js';
import { FERRY, LANDING, layFerry, layLanding } from '../../geometry/vehicles/ferry.js';
import { createFerryRun } from '../../motion/ships/ferry-run.js';
import { createCityMaterial, darkMap } from './city-material.js';
import { cityMesh } from './city-mesh.js';

const GAP = 2.2; // metres between a landing and the wall behind it

/**
 * Where a ferry goes that crosses no straight river.
 * @typedef {object} FerryRoute
 * @property {{ x: number, z: number }} from Where her middle lies at one end, metres.
 * @property {{ x: number, z: number }} to Where at the other.
 * @property {number[]} stream `[x, z]`, of length one: the way she lies at both.
 * @property {number} level The water's height.
 * @property {Partial<typeof import('../../motion/ships/ferry-run.js').FERRY_RUN>} [run] Her pace, how long she lies, how wide she sweeps.
 */

// From bank to bank of a river that runs along x, with a landing at each.
function crossing({ x, over, river: { level, wide, edge }, form, landings }) {
  const off = GAP + LANDING.width / 2,
    alongside = off + LANDING.width / 2 + 0.2 + form.beam / 2,
    from = { x, z: edge + alongside },
    to = { x: x + over, z: edge + wide - alongside };
  // the frame looks out over the water, its length to the right of who looks at it
  landings.place({ x: from.x, y: level, z: edge + off, ax: 1, az: 0, nx: 0, nz: 1 });
  layLanding(landings, { gap: GAP, up: -level });
  landings.place({ x: to.x, y: level, z: edge + wide - off, ax: -1, az: 0, nx: 0, nz: -1 });
  layLanding(landings, { gap: GAP, up: -level });
  return { from, to, stream: [1, 0], level };
}

/**
 * Sets a ferry going.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.group Where she and her landings are added.
 * @param {object} options.uniforms What the town's surfaces share.
 * @param {number} [options.x] Where along the river the landing of this bank lies, metres.
 * @param {number} [options.over=70] How much farther along the river the other bank's landing lies, metres.
 * @param {ReturnType<typeof import('./city-river.js').createCityRiver>} [options.river] The river she crosses.
 * @param {ReturnType<typeof import('./city-water.js').createCityWater>} [options.water] The water she leaves her wake on; the river, if she crosses one.
 * @param {FerryRoute} [options.route] Where she goes, in the place of `x`, `over` and `river`; her landings are the world's own then.
 * @param {import('../../geometry/vehicles/ferry.js').FerryForm} [options.form=FERRY] How she is made.
 * @param {number} [options.late=0] How many seconds she is ahead of another on the same way.
 * @returns {{ mesh: THREE.Mesh, at: { x: number, z: number, yaw: number, pace: number }, update: (dt: number, seconds: number) => void }}
 *   `at`: where she is now and how fast, metres and radians.
 */
export function createCityFerry({ group, uniforms, x, over = 70, river, water = river, route, form = FERRY, late = 0 }) {
  if (!river && !route) throw new TypeError('A ferry needs a `river` to cross or a `route` to follow');
  const // no street lamp shines on the water
    afloat = createCityMaterial({ ...uniforms, uLampMap: { value: darkMap() } }),
    landings = new CityFaces(),
    hull = new CityFaces(),
    { level, ...way } = route ?? crossing({ x, over, river, form, landings }),
    velocity = { vx: 0, vz: 0 },
    run = createFerryRun(way),
    // a long hull rocks less and slower
    small = Math.min(1, FERRY.length / form.length),
    at = {};
  layFerry(hull.place({ x: 0, y: 0, z: 0, ax: 0, az: 1, nx: -1, nz: 0 }), form);
  const mesh = cityMesh(hull, afloat);
  if (landings.faces) group.add(cityMesh(landings, afloat));
  mesh.name = 'Ferry';
  group.add(mesh);
  water?.wakes.followWake(mesh, form.length, form.beam, velocity, 1); // she goes by screws
  return {
    mesh,
    at,
    update(_dt, seconds) {
      run.at(seconds + late, at);
      velocity.vx = Math.sin(at.yaw) * at.pace;
      velocity.vz = Math.cos(at.yaw) * at.pace;
      // the water lifts and rocks her a little, and she leans out of her turn
      mesh.position.set(at.x, level + 0.05 * Math.sin(seconds * 0.8 * small), at.z);
      mesh.rotation.set(0.006 * small * Math.sin(seconds * 0.61 * small), at.yaw, 0.012 * small * Math.sin(seconds * 0.93 * small), 'YXZ');
    },
  };
}
