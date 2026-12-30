/**
 * A guard rail beside a road: a galvanised beam rolled in two waves, on posts of folded steel, over any slope and round any bend, with small red reflectors that a car's lamps find.
 * Fifty metres are about thirteen hundred faces. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces(),
 *   { solids } = guardRail(faces, { line: [[0, 0], [30, 0], [50, 8]], bolts: true, lip: 0xe7ebec }); // the road to its right as the line runs
 * scene.add(cityMesh(faces, kit.outside));
 * ```
 *
 * @level part
 * @need a crash barrier along the outside of a bend, a bank or a bridge
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { placesAlong } from '../../math/plane/along-line.js';
import { roundCorners } from '../ground/smooth-roads.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const USUAL = Object.freeze({
    side: 1,
    bend: 14,
    high: 0.75,
    post: 4,
    colour: 0x9aa0a3,
    wear: 0.42,
    reflector: 0xa8322a,
    bolts: false,
    dives: false,
  }),
  // the beam as it is cut across: how far it stands towards the road, and up from its middle
  WAVES = Object.freeze([[0, -0.155], [0.075, -0.115], [0.075, -0.065], [0.005, -0.02], [0.005, 0.02], [0.075, 0.065], [0.075, 0.104], [0.069, 0.111], [0, 0.155]]), // prettier-ignore
  THICK = 0.006, // metres: seen from behind it is another face
  BEAM = 1, // metres of it that are straight, about
  SUNK = 0.4, // metres a post goes into the ground
  BLOCK = 0.09, // metres between post and beam
  WORLD = Object.freeze({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });

/**
 * Builds it.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {object} form
 * @param {number[][]} form.line Where the beam runs, `[x, z]`, metres.
 * @param {(x: number, z: number) => number} [form.heightAt] What it stands on; 0 if not given.
 * @param {1 | -1} [form.side=1] The road is to its right as the line runs, or to its left.
 * @param {number} [form.bend=14] The radius, metres, with which the beam goes round the corners of its line, where they leave room for it.
 * @param {number} [form.high=0.75] Its upper edge over the ground.
 * @param {number} [form.post=4] Metres from post to post.
 * @param {number} [form.colour=0x9aa0a3] sRGB. @param {number} [form.wear=0.42] 0 to 1.
 * @param {number} [form.lip] sRGB of the exposed upper fold where rain keeps the zinc clean. Defaults to the colour of the beam.
 * @param {number | null} [form.reflector=0xa8322a] The colour of the reflectors, tapered flags midway along alternate spans. Pass null for none.
 * @param {boolean} [form.bolts=false] Show the two bolt heads on each crest at a join.
 * @param {boolean} [form.dives=false] Whether its ends come down into the ground.
 * @returns {{ solids: { points: number[][], y0: number, y1: number }[] }} What nobody walks through, for `addHouses`.
 */
export function guardRail(faces, { line, heightAt = () => 0, ...told }) {
  const { side, bend, high, post, colour, lip = colour, wear, reflector, bolts, dives } = { ...USUAL, ...told },
    places = placesAlong(roundCorners(line, { radius: () => bend }).points, BEAM),
    last = places.length - 1,
    every = Math.max(1, Math.round(post / BEAM)),
    // where one piece of the beam meets the next: its middle, and the way to the road there
    stops = places.map(({ x, z }, i) => {
      const [a, b] = [places[Math.max(0, i - 1)], places[Math.min(last, i + 1)]],
        long = Math.hypot(b.x - a.x, b.z - a.z) || 1,
        [ax, az] = [((b.x - a.x) / long) * side, ((b.z - a.z) / long) * side],
        stands = dives ? Math.min(1, i / 4, (last - i) / 4) : 1; // the rest of it is in the ground
      return { x, z, ax, az, ground: heightAt(x, z), up: lerp(-0.2, high - 0.155, stands), stands };
    }),
    on = ({ x, z, ax, az, ground, up }, [out, over], back) => [
      x - az * (BLOCK + out - back),
      ground + up + over,
      z + ax * (BLOCK + out - back),
    ];
  faces.place(WORLD);
  const sheet = C(colour),
    bright = C(lip);
  stops.slice(1).forEach((next, i) => {
    const [left, right] = side > 0 ? [stops[i], next] : [next, stops[i]];
    WAVES.slice(1).forEach((upper, k) => {
      const lower = WAVES[k],
        along = [[0, lower[1]], [BEAM, lower[1]], [0, upper[1]], [BEAM, upper[1]]]; // prettier-ignore
      faces.use(SURFACE.metal, k >= WAVES.length - 3 ? bright : sheet, wear);
      faces.face([on(left, lower, 0), on(right, lower, 0), on(left, upper, 0), on(right, upper, 0)], along);
      faces.face([on(right, lower, THICK), on(left, lower, THICK), on(right, upper, THICK), on(left, upper, THICK)], along);
    });
  });
  stops.forEach(({ x, z, ax, az, ground, up, stands }, i) => {
    if ((i % every && i !== last) || stands < 1) return;
    faces.place({ x, y: ground, z, ax, az, nx: -az, nz: ax });
    faces.use(SURFACE.metal, C(colour), Math.min(1, wear + 0.12));
    // folded into a channel, open to one side
    faces.slab([-0.03, -0.024], [-SUNK, up + 0.12], [-0.05, 0.05], SIDE.all);
    // The zinc coat on the post flanges weathers to a diffuse grey.
    faces.use(SURFACE.paint, bright, wear);
    for (const out of [-0.05, 0.044]) faces.slab([-0.024, 0.03], [-SUNK, up + 0.12], [out, out + 0.006], SIDE.all);
    faces.use(SURFACE.metal, bright, wear);
    faces.slab([-0.05, 0.05], [up - 0.1, up + 0.1], [0.052, BLOCK - THICK], SIDE.all);
    if (bolts && i && i < last) {
      // The two rows of domed heads sit astride the joint.
      for (const v of [-0.09, 0.09])
        for (const u of [-0.065, 0.065]) {
          const rim = BLOCK + 0.075,
            r = 0.014;
          for (const way of [-1, 1]) {
            const edge = u + way * r,
              h = up + v;
            faces.face(
              [
                [edge, h - way * r, rim],
                [edge, h + way * r, rim],
                [u, h - way * r, rim + 0.008],
                [u, h + way * r, rim + 0.008],
              ],
              null,
              [
                [way, -way, 1],
                [way, way, 1],
                [0, -way, 1],
                [0, way, 1],
              ],
            );
          }
        }
    }
  });
  if (reflector !== null) {
    for (let i = 0; i < last; i += every * 2) {
      const middle = (i + Math.min(i + every, last)) / 2,
        a = stops[Math.floor(middle)],
        b = stops[Math.ceil(middle)];
      if (a.stands < 1 || b.stands < 1) continue;
      const angle = Math.atan2(a.az + b.az, a.ax + b.ax),
        ax = Math.cos(angle),
        az = Math.sin(angle);
      faces.place({ x: (a.x + b.x) / 2, y: (a.ground + b.ground + a.up + b.up) / 2, z: (a.z + b.z) / 2, ax, az, nx: -az, nz: ax });
      const tip = BLOCK + 0.087;
      faces.use(SURFACE.metal, C(colour), wear);
      faces.slab([-0.036, 0.036], [0.07, 0.096], [BLOCK + 0.071, tip], SIDE.noBack);
      faces.use(SURFACE.paint, C(reflector), 0.2);
      faces.face([
        [-0.007, -0.068, tip],
        [0.007, -0.068, tip],
        [-0.04, 0.096, tip + 0.004],
        [0.04, 0.096, tip + 0.004],
      ]);
    }
  }
  // A chord between posts can cut well inside the beam on a tight bend.
  return {
    solids: stops.slice(1).map((b, i) => {
      const a = stops[i],
        side = (at, out) => [at.x - at.az * out, at.z + at.ax * out],
        heights = [a.ground, b.ground];
      return {
        points: [side(a, -0.08), side(b, -0.08), side(b, 0.18), side(a, 0.18)],
        y0: Math.min(...heights) - SUNK,
        y1: Math.max(...heights) + high,
      };
    }),
  };
}
