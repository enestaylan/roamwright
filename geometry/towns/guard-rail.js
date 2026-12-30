/**
 * A guard rail beside a road: a galvanised beam rolled in two waves, on posts of folded steel, over any slope and round any bend, with small red reflectors that a car's lamps find.
 * Fifty metres are some fourteen hundred faces. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces(),
 *   { solids } = guardRail(faces, { line: [[0, 0], [30, 0], [50, 8]] }); // the road to its right as the line runs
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

const USUAL = Object.freeze({ side: 1, bend: 14, high: 0.75, post: 4, colour: 0x9aa0a3, wear: 0.42, reflector: 0xa8322a, dives: false }),
  // the beam as it is cut across: how far it stands towards the road, and up from its middle
  WAVES = Object.freeze([[0, -0.155], [0.075, -0.115], [0.075, -0.065], [0.005, -0.02], [0.005, 0.02], [0.075, 0.065], [0.075, 0.115], [0, 0.155]]), // prettier-ignore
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
 * @param {number | null} [form.reflector=0xa8322a] The colour of the reflectors, on every other post; null for none.
 * @param {boolean} [form.dives=false] Whether its ends come down into the ground.
 * @returns {{ solids: { points: number[][], y0: number, y1: number }[] }} What nobody walks through, for `addHouses`.
 */
export function guardRail(faces, { line, heightAt = () => 0, ...told }) {
  const { side, bend, high, post, colour, wear, reflector, dives } = { ...USUAL, ...told },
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
  faces.use(SURFACE.metal, C(colour), wear);
  stops.slice(1).forEach((next, i) => {
    const [left, right] = side > 0 ? [stops[i], next] : [next, stops[i]];
    WAVES.slice(1).forEach((upper, k) => {
      const lower = WAVES[k],
        along = [[0, lower[1]], [BEAM, lower[1]], [0, upper[1]], [BEAM, upper[1]]]; // prettier-ignore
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
    for (const out of [-0.05, 0.044]) faces.slab([-0.024, 0.03], [-SUNK, up + 0.12], [out, out + 0.006], SIDE.all);
    faces.slab([-0.05, 0.05], [up - 0.1, up + 0.1], [0.052, BLOCK - THICK], SIDE.all);
    if (reflector === null || (i / every) % 2) return;
    faces.use(SURFACE.paint, C(reflector), 0.2);
    faces.slab([-0.045, 0.045], [up - 0.018, up + 0.018], [BLOCK + 0.008, BLOCK + 0.03], SIDE.noBack);
  });
  const spans = stops.filter((_, i) => !(i % every) || i === last);
  return {
    solids: spans.slice(1).map((b, i) => {
      const a = spans[i],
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
