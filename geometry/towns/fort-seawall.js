/**
 * Fortified harbour seawalls: concentric curving masonry moles stepping seaward from a port frame, or straight moles
 * running out along a line of points, with copings, battlements, walkable decks, sea-piled armour rubble, and round
 * fire-basket lighthouses flanking every harbour mouth or ending a straight mole.
 * Worker-safe.
 *
 * ```js
 * const { moleRun } = createSeawall();
 * moleRun(city, mulberry32(4), 0, { pts: [[0, 0], [0, -60]], top: 3 }, [0.45, 0.4, 0.3]); // from the shore out, its top 3 m over the sea
 * ```
 *
 * @level place
 * @need moles that close a harbour against the sea, with a light at the mouth
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C as defaultColor, createUnitShapes, TRS as defaultTransform } from '../builder/primitives.js';
import { addBattlement, LAP, SUNK } from './fort-parts.js';

const DEFAULT_PANEL = 9; // metres of arc per mole block
const DEFAULT_BED = -11; // footing depth below sea level, metres
const DEFAULT_MOLE_W = 7; // mole walkway width, metres
const DEFAULT_MOLE_MOUTH = 46; // clear opening width through a mole, metres
const DEFAULT_MOLE_REACH = 1.9; // maximum angular half-reach of a mole arc, radians

/**
 * Creates a fortified harbour seawall builder bound to unit shapes, battlement, and deck-floor hooks.
 * @param {object} [options] - Geometry helpers and mole proportions.
 * @param {object} [options.shapes] - Unit shapes (`{ cyl6, cyl16, cone, rock }`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Function} [options.battlement] - Battlement segment builder `(K, u0, v0, u1, v1, y, col)`.
 * @param {Function} [options.floor] - Walkable deck builder `(K, u, v, hx, hz, rot, y)`.
 * @param {number} [options.moleWidth=7] - Mole thickness in metres.
 * @param {number} [options.moleMouth=46] - Clear passage width at the harbour mouth in metres.
 * @param {number} [options.moleReach=1.9] - Maximum angular sweep each side of straight out to sea in radians.
 * @param {number} [options.panelLength=9] - Target chord length per masonry block in metres.
 * @param {number} [options.bedDepth=-11] - Footing elevation in metres.
 * @returns {{
 *   moleLight: (K: object, u: number, v: number, top: number, col: number[]) => void,
 *   mole: (K: object, rng: () => number, sea: number, centre: number, spec: [number, number, number], col: number[]) => void,
 *   moleRun: (K: object, rng: () => number, sea: number, run: { pts: [number, number][], top: number }, col: number[]) => void,
 *   seawall: (K: object, rng: () => number, sea: number) => void,
 * }}
 */
export function createSeawall({
  shapes = createUnitShapes(),
  color = defaultColor,
  transform = defaultTransform,
  battlement = (K, u0, v0, u1, v1, y, col) => addBattlement(K.stone, { u0, v0, u1, v1, y, color: col }),
  floor = (K, u, v, hx, hz, rot, y) => {
    const [x, z] = K.f.world(u, v);
    const a = K.f.yaw + rot;
    K.sp.decks.push({ x, z, hx, hz, c: Math.cos(a), s: Math.sin(a), y });
  },
  moleWidth = DEFAULT_MOLE_W,
  moleMouth = DEFAULT_MOLE_MOUTH,
  moleReach = DEFAULT_MOLE_REACH,
  panelLength = DEFAULT_PANEL,
  bedDepth = DEFAULT_BED,
} = {}) {
  // Round beacon tower at the end of a mole: battered base, shaft, gallery, six pillars, fire basket and conical cap.
  function moleLight(kit, u, v, top, col) {
    kit.stone.add(shapes.cyl16, dim(col, 0.9), transform(u, bedDepth, -v, 9, top - bedDepth, 9));
    kit.stone.add(shapes.cyl16, dim(col, 1.0), transform(u, top, -v, 6, 7.5, 6));
    kit.stone.add(shapes.cyl16, dim(col, 1.07), transform(u, top + 7.5, -v, 7.4, 0.5, 7.4));
    for (let i = 0; i < 6; i++)
      kit.stone.add(
        shapes.cyl6,
        dim(col, 0.95),
        transform(u + Math.cos(i * 1.047) * 2.6, top + 8, -(v + Math.sin(i * 1.047) * 2.6), 0.5, 2.3, 0.5),
      );
    kit.stone.add(shapes.cyl16, [0.42, 0.3, 0.12], transform(u, top + 8, -v, 2.2, 0.9, 2.2));
    kit.stone.add(shapes.cone, dim(col, 0.8), transform(u, top + 10.3, -v, 7, 2.6, 7));
    kit.solid(u, v, 4.5, 4.5);
  }

  function mole(kit, rng, sea, centre, [radius, top, mouth], col) {
    const step = panelLength / radius;
    const y = sea + top;
    const at = (a, r = radius) => [r * Math.sin(a), centre - r * Math.cos(a)];
    for (const way of [-1, 1]) {
      for (let a = way * step * 0.5; Math.abs(a) < moleReach; a += way * step) {
        const [u, v] = at(a);
        const ashore = kit.G(u, v) > sea + 0.5; // sampled before the mole's own deck is added
        if (Math.abs(a - mouth) < moleMouth / 2 / radius) continue;
        kit.stone.box(
          u,
          bedDepth,
          -v,
          panelLength + 0.4,
          y - bedDepth - SUNK,
          moleWidth,
          dim(col, 0.9 + 0.03 * (Math.round(a / step) % 4)),
          a,
        );
        kit.stone.box(u, y - 0.25, -v, panelLength + 0.45, 0.25, moleWidth + 0.5, dim(col, 1.05), a);
        battlement(kit, ...at(a - step / 2, radius + moleWidth / 2 - 0.3), ...at(a + step / 2, radius + moleWidth / 2 - 0.3), y, col);
        floor(kit, u, v, panelLength / 2 + 0.2, moleWidth / 2, a, y);
        for (let k = 0; k < 2; k++) {
          const [bu, bv] = at(a + (rng() - 0.5) * step, radius + moleWidth / 2 + 1 + rng() * 2.5);
          kit.rock.add(
            shapes.rock,
            dim(col, 0.6 + rng() * 0.2),
            transform(bu, sea - 1.2, -bv, 2.5 + rng() * 3, 1.6 + rng() * 1.6, 2.5 + rng() * 3, rng() * TAU),
          );
        }
        if (ashore) break;
      }
    }
    for (const sg of [-1, 1]) moleLight(kit, ...at(mouth + (sg * (moleMouth / 2 + 3)) / radius), y, col);
  }

  // A straight mole out along `pts` ([u, v] of the port's frame, from the shore out), `top` metres over the sea: masonry
  // panels along each leg, the battlement and the armour rubble on the right of the way out (to seaward, as the points are
  // given), a walkable deck, and a beacon at its head.
  function moleRun(kit, rng, sea, { pts, top }, col) {
    const y = sea + top;
    for (let i = 1; i < pts.length; i++) {
      const [au, av] = pts[i - 1];
      const [bu, bv] = pts[i];
      const len = Math.hypot(bu - au, bv - av);
      const [du, dv] = [(bu - au) / len, (bv - av) / len];
      const a = Math.atan2(dv, du);
      const n = Math.max(1, Math.round(len / panelLength));
      const step = len / n;
      const at = (s, o) => [au + du * s + dv * o, av + dv * s - du * o]; // `o` metres to the right of the way out
      for (let k = 0; k < n; k++) {
        const [u, v] = at((k + 0.5) * step, 0);
        kit.stone.box(u, bedDepth, -v, step + LAP, y - bedDepth - SUNK, moleWidth, dim(col, 0.9 + 0.03 * ((i + k) % 4)), a);
        kit.stone.box(u, y - 0.25, -v, step + 0.45, 0.25, moleWidth + 0.5, dim(col, 1.05), a);
        battlement(kit, ...at(k * step, moleWidth / 2 - 0.3), ...at((k + 1) * step, moleWidth / 2 - 0.3), y, col);
        floor(kit, u, v, step / 2 + 0.2, moleWidth / 2, a, y);
        const [ru, rv] = at((k + rng()) * step, moleWidth / 2 + 1 + rng() * 2.5);
        kit.rock.add(
          shapes.rock,
          dim(col, 0.6 + rng() * 0.2),
          transform(ru, sea - 1.2, -rv, 2.5 + rng() * 3, 1.6 + rng() * 1.6, 2.5 + rng() * 3, rng() * TAU),
        );
      }
    }
    moleLight(kit, ...pts[pts.length - 1], y, col);
  }

  // The plan's seawall (`K.p.seawall`): its curving moles about `centre`, and its straight moles (`runs`).
  function seawall(K, rng, sea) {
    const w = K.p.seawall;
    const col = color(K.p.wall);
    for (const m of w.moles ?? []) mole(K, rng, sea, w.centre, m, col);
    for (const run of w.runs ?? []) moleRun(K, rng, sea, run, col);
  }

  return { moleLight, mole, moleRun, seawall };
}
