/**
 * A ramp in the open: up to a door for a wheelchair or a cart, with low walls or a rail at its sides. It answers as a flight of steps does (`outdoor-flight.js`), so
 * `layGround` takes it among its `flights`, where it says `isRamp`. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layRamp } from 'roamwright/geometry/ground/outdoor-ramp.js';
 *
 * const faces = new CityFaces();
 * layRamp({ from: [5, 1.3], to: [1.2, 1.3], y0: -0.22, y1: 0, width: 1.5, rail: { at: [1] } }).build(faces);
 * ```
 *
 * @level part
 * @need a ramp beside the steps to a door
 * @module
 */
import { OPEN_SKY, SIDE, SURFACE } from '../builder/city-surface.js';
import { paint } from '../builder/stuff.js';

const FOOT = 0.4, // metres it goes down under its foot
  WALL_WIDE = 0.12,
  STEEL = 0x8b8e90;

/**
 * Lays a ramp.
 *
 * @param {object} ramp
 * @param {number[]} ramp.from `[x, z]`, the middle of its edge at one end. @param {number[]} ramp.to And at the other.
 * @param {number} ramp.y0 The height at `from`, metres. @param {number} ramp.y1 And at `to`.
 * @param {number} ramp.width Metres.
 * @param {{ at?: number[], high?: number, every?: number, thick?: number, surface?: string, colour?: number }} [ramp.rail] Handrails, as a flight has them; `at` counts from the left of who goes from
 *   `from` to `to`.
 * @param {{ high?: number, surface?: string, colour?: number }} [ramp.wall] Low walls at both its sides, so many metres over it.
 * @param {string} [ramp.surface='concrete'] A name of `SURFACE`. @param {number} [ramp.colour] sRGB. @param {number} [ramp.wear=0.4]
 * @returns {ReturnType<import('./outdoor-flight.js').layFlight>}
 */
export function layRamp({ from, to, y0, y1, width, rail = null, wall = null, surface = 'concrete', colour = 0x9a968d, wear = 0.4 }) {
  const run = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (!(run > 0.2)) throw new RangeError(`A ramp needs some length; it has ${run.toFixed(2)} m`);
  const [ux, uz] = [(to[0] - from[0]) / run, (to[1] - from[1]) / run],
    [nx, nz] = [-uz, ux], // to the right of who goes along it
    half = width / 2,
    heightOf = along => y0 + ((y1 - y0) * Math.max(0, Math.min(run, along))) / run,
    alongOf = (x, z) => (x - from[0]) * ux + (z - from[1]) * uz,
    across = (u, along) => [from[0] + nx * u + ux * along, from[1] + nz * u + uz * along],
    strip = (u0, u1) => [across(u0, 0), across(u0, run), across(u1, run), across(u1, 0)].reverse(),
    low = Math.min(y0, y1) - FOOT,
    rails = rail ? (rail.at ?? [0, 1]).map(share => (share - 0.5) * (width - 0.12)) : [],
    { high: tall = 0.3 } = wall ?? {};
  return {
    ...{ outline: strip(-half, half), surface, colour, foot: Math.min(y0, y1), top: Math.max(y0, y1), run, width, steps: 0, from, to },
    middle: { x: (from[0] + to[0]) / 2, z: (from[1] + to[1]) / 2 },
    stepAt: (x, z) => heightOf(alongOf(x, z)),
    walls: wall ? [[-half - WALL_WIDE, -half], [half, half + WALL_WIDE]].map(([u0, u1]) => ({ outline: strip(u0, u1), topAt: (x, z) => heightOf(alongOf(x, z)) + tall })) : [], // prettier-ignore
    solids: [...rails, ...(wall && tall > 0.5 ? [-half - WALL_WIDE / 2, half + WALL_WIDE / 2] : [])].map(u => {
      const [x, z] = across(u, run / 2);
      return { x, z, hx: run / 2, hz: 0.05, rot: Math.atan2(-uz, ux) };
    }),
    build(faces) {
      // along it to the right of who goes up it, out of it towards who stands at `from`
      faces.place({ x: from[0], y: 0, z: from[1], ax: nx, az: nz, nx: -ux, nz: -uz }, OPEN_SKY);
      const block = (u0, u1, lift) => {
        const [a, b] = [y0 + lift, y1 + lift];
        faces.face([[u0, a, 0], [u1, a, 0], [u0, b, -run], [u1, b, -run]]); // prettier-ignore
        faces.face([[u0, low, -run], [u0, low, 0], [u0, b, -run], [u0, a, 0]]); // prettier-ignore
        faces.face([[u1, low, 0], [u1, low, -run], [u1, a, 0], [u1, b, -run]]); // prettier-ignore
        faces.panel(u0, low, u1, a, 0);
        faces.face([[u1, low, -run], [u0, low, -run], [u1, b, -run], [u0, b, -run]]); // prettier-ignore
      };
      faces.use(SURFACE[surface], paint(faces, colour), wear);
      block(-half, half, 0);
      if (wall) {
        faces.use(SURFACE[wall.surface ?? surface], paint(faces, wall.colour ?? colour), wear);
        block(-half - WALL_WIDE, -half, tall);
        block(half, half + WALL_WIDE, tall);
      }
      if (!rail) return;
      const { high = 0.95, every = 1.5, thick = 0.045, surface: metal = 'metal', colour: shade = STEEL } = rail,
        posts = Math.max(1, Math.round(run / every));
      faces.use(SURFACE[metal], paint(faces, shade), 0.25);
      for (const u of rails) {
        faces.bar([u, y0 + high, 0], [u, y1 + high, -run], thick / 2);
        for (let i = 0; i <= posts; i++) {
          const along = 0.05 + ((run - 0.1) * i) / posts;
          faces.slab(
            [u - thick / 2, u + thick / 2],
            [heightOf(along), heightOf(along) + high],
            [-along - thick / 2, -along + thick / 2],
            SIDE.noBack + SIDE.back,
          );
        }
      }
    },
  };
}
