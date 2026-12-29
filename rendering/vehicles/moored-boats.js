/**
 * Boats that lie at a quay or at anchor and are rocked by the water, each in its own time: small ones quicker than large ones, all of them more in a wind. Any forms
 * of `work-boat.js`, or any other faces built round a hull.
 *
 * ```js
 * const boats = createMooredBoats({
 *   group: scene,
 *   uniforms: cityUniforms(),
 *   boats: [
 *     { form: 'fishing', x: 0, z: 4, yaw: 1.57 },
 *     { form: 'dinghy', x: 6, z: 3.4, yaw: 1.5, colours: { hull: 0x2f6a5a }, line: [6, 1.4, 1] }, // made fast to a post on the quay
 *     // one that sells from her deck, under strings of bulbs
 *     {
 *       ...{ form: { ...WORK_BOATS.launch, house: undefined, awning: undefined, deck: 0.7 }, x: 24, z: 6, yaw: 1.57 },
 *       aboard: [{ form: { base: 'grill', wheels: { count: 0 }, clear: 0, name: 'FISH' }, y: 0.7, turn: Math.PI / 2 }],
 *       strings: [{ from: [0, 3.4, -5], to: [0, 3.4, 5], posts: 2.7 }],
 *     },
 *     ...boatsAlong([[10, 4], [60, 9]], { out: 2.4, forms: ['fishing', 'fishing', 'launch'], every: 13, seed: 3 }),
 *   ],
 * });
 * boats.update(seconds); // each frame
 * boats.smoke; // [[x, y, z]]: over whose grills it rises, for `createSteam`
 * ```
 *
 * @level whole
 * @need boats moored along a quay, rocked by the water
 * @need a boat that sells fish, fruit or flowers from her deck, lit by night
 * @module
 */

import { CityFaces, SURFACE } from '../../geometry/builder/city-surface.js';
import { C } from '../../geometry/builder/primitives.js';
import { buildGarland } from '../../geometry/towns/street-garlands.js';
import { buildStreetCart } from '../../geometry/towns/street-cart.js';
import { WORK_BOATS, layWorkBoat } from '../../geometry/vehicles/work-boat.js';
import { createHash } from '../../math/numbers/random.js';
import { createCityMaterial } from '../towns/city-material.js';
import { cityMesh } from '../towns/city-mesh.js';

const ROCKS = { roll: 0.045, pitch: 0.014, lift: 0.055, sway: 0.12 }, // radians and metres, for a boat of six metres
  ROPE = C(0x8a7a5c),
  FAR = 700; // metres from the eye where one is no longer drawn

/**
 * One boat.
 * @typedef {object} MooredBoat
 * @property {string | import('../../geometry/vehicles/work-boat.js').WorkBoatForm} form A name of `WORK_BOATS`, or a form of one's own.
 * @property {number} x Metres, her middle. @property {number} z Metres.
 * @property {number} yaw Where her bow points, 0 to +z.
 * @property {object} [colours] Hers, over the form's. @property {number} [awning] And her awning's.
 * @property {number} [seed] What decides what lies about in her, and when she rocks.
 * @property {number[]} [line] `[x, y, z]` of the post she is made fast to.
 * @property {{ form: string | object, x?: number, y?: number, z?: number, turn?: number }[]} [aboard] What is sold from her deck: carts, stalls and counters as `buildStreetCart` takes them,
 *   about her middle, her bow to +z and the water at y = 0.
 * @property {import('../../geometry/towns/street-garlands.js').Garland[]} [strings] Strings of bulbs, pennants or ropes over her, told so too.
 */

/**
 * Lays boats along a line, side to it, as they lie along a quay.
 *
 * @param {number[][]} line `[x, z]`, metres: the quay's edge.
 * @param {object} o
 * @param {number} o.out How far to the right of it their middles lie, metres; less than 0 for the left.
 * @param {(string | object)[]} o.forms What lies there, each as often as it is named.
 * @param {number} [o.every=12] Metres from the middle of one to the next.
 * @param {number} [o.taken=0.8] The share of places where one lies.
 * @param {number[]} [o.paints] Colours of their hulls, sRGB, one to each.
 * @param {number} [o.post] How high the posts on the quay are over the water, metres, half a metre behind its edge; no ropes if not given.
 * @param {number} [o.seed=0]
 * @returns {MooredBoat[]}
 */
export function boatsAlong(line, { out, forms, every = 12, taken = 0.8, paints = [], post, seed = 0 }) {
  const chance = createHash(seed + 411),
    hash = (n, salt) => chance(n, salt, 0),
    boats = [];
  let left = every / 2;
  for (let i = 0; i + 1 < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i], line[i + 1]],
      long = Math.hypot(bx - ax, bz - az),
      [dx, dz] = [(bx - ax) / long, (bz - az) / long];
    let at = left;
    for (; at < long; at += every) {
      const n = boats.length + 31 * i + Math.round(at);
      if (hash(n, 1) > taken) continue;
      const form = forms[Math.floor(hash(n, 2) * forms.length)],
        { beam, length } = typeof form === 'string' ? WORK_BOATS[form] : form,
        away = out + Math.sign(out) * (beam / 2 + 0.1 + hash(n, 3) * 0.5),
        [x, z] = [ax + dx * at - dz * away, az + dz * at + dx * away],
        turned = hash(n, 4) < 0.5 ? Math.PI : 0;
      boats.push({
        ...{ form, x, z, yaw: Math.atan2(dx, dz) + turned + (hash(n, 5) - 0.5) * 0.07, seed: n },
        ...(paints.length && { colours: { hull: paints[Math.floor(hash(n, 6) * paints.length)] } }),
        ...(post !== undefined && {
          line: [
            ax + dx * (at + length * 0.62) + Math.sign(out) * dz * 0.5,
            post,
            az + dz * (at + length * 0.62) - Math.sign(out) * dx * 0.5,
          ],
        }),
      });
    }
    left = at - long;
  }
  return boats;
}

/**
 * Lays them on the water.
 *
 * @param {object} o
 * @param {THREE.Object3D} o.group Where they are added.
 * @param {object} o.uniforms What the town's surfaces share.
 * @param {MooredBoat[]} o.boats The boats.
 * @param {number} [o.level=0] The water's height, metres.
 * @param {THREE.Material} [o.material] What they are drawn with, the town's own if not given.
 * @param {(faces: CityFaces, boat: MooredBoat) => void} [o.lay] Builds one about the origin, her bow to +z and the water at y = 0, where it is no work boat.
 * @returns {{ meshes: THREE.Mesh[], smoke: number[][], update: (seconds: number, eye?: THREE.Vector3, wind?: number) => void }} `update`, once a frame: the clock, the place one looks from,
 *   beyond 700 metres of which none is drawn, and how much it blows, 1 for a usual day. `smoke`: where it rises from what is fried aboard, `[x, y, z]`.
 */
export function createMooredBoats({ group, uniforms, boats, level = 0, material = createCityMaterial(uniforms), lay = layBoat }) {
  const ropes = new CityFaces(),
    smoke = [],
    rows = boats.map((boat, i) => {
      const faces = new CityFaces(),
        form = typeof boat.form === 'string' ? WORK_BOATS[boat.form] : boat.form,
        { length = 8 } = form ?? {};
      faces.place({ x: 0, y: 0, z: 0, ax: 0, az: 1, nx: -1, nz: 0 });
      lay(faces, boat);
      const [cos, sin] = [Math.cos(boat.yaw), Math.sin(boat.yaw)];
      for (const [x, y, z] of fitOut(faces, boat, i)) smoke.push([boat.x + x * cos + z * sin, level + y, boat.z + z * cos - x * sin]);
      const mesh = cityMesh(faces, material);
      mesh.position.set(boat.x, level, boat.z);
      mesh.rotation.order = 'YXZ';
      mesh.name = 'moored-boat';
      group.add(mesh);
      if (boat.line) rope(ropes, boat, length, level);
      return { mesh, boat, small: Math.min(1.6, Math.sqrt(6 / length)), own: (boat.seed ?? i) * 2.399 + i };
    });
  if (ropes.faces) group.add(cityMesh(ropes, material));
  return {
    meshes: rows.map(({ mesh }) => mesh),
    smoke,
    update(seconds, eye, wind = 1) {
      for (const { mesh, boat, small, own } of rows) {
        mesh.visible = !eye || Math.hypot(eye.x - boat.x, eye.z - boat.z) < FAR;
        if (!mesh.visible) continue;
        const t = seconds * small + own,
          much = small * wind;
        // two waves of no common measure: it never comes round to the same
        mesh.position.y = level + ROCKS.lift * much * (0.6 * Math.sin(t * 0.9) + 0.4 * Math.sin(t * 1.47 + 1));
        mesh.position.x = boat.x + ROCKS.sway * wind * 0.5 * Math.sin(t * 0.23);
        mesh.position.z = boat.z + ROCKS.sway * wind * 0.5 * Math.sin(t * 0.19 + 2);
        mesh.rotation.set(
          ROCKS.pitch * much * Math.sin(t * 0.77 + 0.6),
          boat.yaw + 0.02 * wind * Math.sin(t * 0.17),
          ROCKS.roll * much * (0.65 * Math.sin(t * 1.13) + 0.35 * Math.sin(t * 1.9 + 0.4)),
        );
      }
    },
  };
}

function layBoat(faces, { form, colours, awning, seed = 0 }) {
  const own = typeof form === 'string' ? WORK_BOATS[form] : form;
  if (!own) throw new RangeError(`There is no work boat "${form}". Expected one of: ${Object.keys(WORK_BOATS).join(', ')}`);
  layWorkBoat(faces, { ...own, colours: { ...own.colours, ...colours }, ...(awning !== undefined && { awning }) }, { seed });
}

// What she carries to sell and what hangs over her; gives where smoke rises, about her middle.
function fitOut(faces, { aboard = [], strings = [], seed }, i) {
  const smoke = aboard.flatMap(({ form, ...at }, k) => buildStreetCart(faces, form, { ...at, seed: (seed ?? i) + k + 1 }).smoke);
  for (const each of strings) buildGarland(faces, each);
  return smoke;
}

// The rope from her nearer end to the post: it hangs slack, a little under a straight line.
function rope(faces, { x, z, yaw, form, line: [px, py, pz] }, length, level) {
  const { side = 0.7 } = (typeof form === 'string' ? WORK_BOATS[form] : form) ?? {},
    ends = [1, -1].map(way => [x + Math.sin(yaw) * way * length * 0.45, level + side + 0.1, z + Math.cos(yaw) * way * length * 0.45]),
    [ax, ay, az] = ends.sort((a, b) => Math.hypot(a[0] - px, a[2] - pz) - Math.hypot(b[0] - px, b[2] - pz))[0];
  faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
  faces.use(SURFACE.paint, ROPE, 0.6);
  const at = t => [ax + (px - ax) * t, ay + (py - ay) * t - 0.35 * 4 * t * (1 - t) * 0.6, az + (pz - az) * t];
  for (let i = 0; i < 5; i++) faces.bar(at(i / 5), at((i + 1) / 5), 0.016);
}
