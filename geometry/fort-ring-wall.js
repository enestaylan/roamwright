/**
 * Circular curtain fortification (intact or siege-breached): segmented ring curtain wall with crenellated parapet or
 * stepped rubble breaks, battered footing, intact (crenellated and optionally roofed) or ruined round towers with
 * protruding timbers, and a portcullis gatehouse. Worker-safe.
 * @module
 */

import { dim } from '../math/color.js';
import { lerp, TAU } from '../math/scalar.js';
import { C as defaultColor, stick as defaultStick, TRS as defaultTransform } from './primitives.js';
import { addRadialMerlons } from './fort-parts.js';

const DEG = Math.PI / 180;
const DEFAULT_SEGMENTS = 96;
const DEFAULT_HEIGHT = 9.5;
const DEFAULT_THICK = 3.1;
const DEFAULT_TOWER_HEIGHT = 14.5;
const DEFAULT_TOWER_RADIUS = 3.8;

const angleDiff = (a, b) => ((((a - b) % TAU) + TAU + Math.PI) % TAU) - Math.PI;

/**
 * Builds a circular curtain wall in segmented runs around `(city.x, city.z)` at `wallRadius`, optionally damaged by
 * `wallDamage(angle, wide)` and slumped by `noise`, leaving a gate opening at `gateDeg`.
 * @param {object} site - Cell-routed build site (`{ city, rng, ground, space, wallRadius, use, between, wallDamage, stoneCol, cell }`).
 * @param {object} options - Dimensions, unit shapes and hooks.
 * @param {object} options.rubbleStone - Angular rubble stone geometry placed on broken wall crowns.
 * @param {(x: number, y: number, seed: number) => number} [options.noise] - Value noise for occasional natural slump.
 * @param {(space: object, x: number, z: number, hx: number, hz: number, rot: number) => void} [options.addBox] - Box collider hook.
 * @param {(site: object, x: number, z: number, radius: number, height: number) => void} [options.onHeap] - Rubble heap callback.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {number} [options.segments=96] - Number of major segments around the circle.
 * @param {number} [options.height=9.5] - Intact curtain height in metres.
 * @param {number} [options.thick=3.1] - Curtain thickness in metres.
 * @param {number} [options.gateDeg=270] - Bearing of the gate opening in degrees.
 * @param {number} [options.gateHalfDeg=3] - Half-angle of the gate gap in degrees.
 * @returns {void}
 */
export function buildRingCurtain(
  site,
  {
    rubbleStone,
    noise = () => 0,
    addBox = () => {},
    onHeap = () => {},
    transform = defaultTransform,
    segments = DEFAULT_SEGMENTS,
    height = DEFAULT_HEIGHT,
    thick = DEFAULT_THICK,
    gateDeg = 270,
    gateHalfDeg = 3,
  },
) {
  const { city, rng, ground, space, wallRadius, use, between, wallDamage, stoneCol } = site;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * TAU;
    const a1 = ((i + 1) / segments) * TAU;
    const am = (a0 + a1) / 2;
    if (Math.abs(angleDiff(am, gateDeg * DEG)) < gateHalfDeg * DEG) continue;
    use(city.x + Math.cos(am) * wallRadius, city.z + Math.sin(am) * wallRadius);
    let top = 0;
    const ox = Math.cos(am);
    const oz = Math.sin(am);
    const rot = Math.atan2(-Math.cos(am), -Math.sin(am));
    const soot = wallDamage(am, 2.6);
    for (let q = 0; q < 3; q++) {
      const b0 = lerp(a0, a1, q / 3);
      const b1 = lerp(a0, a1, (q + 1) / 3);
      const bm = (b0 + b1) / 2;
      const d = wallDamage(bm);
      const slump = d === 0 && noise(bm * 14, 2.2, 77) > 0.86 ? 0.3 : 0;
      const h = height * (1 - Math.max(d, slump)) * (d > 0 ? between(0.82, 1.12) : 1) - (d > 0 || slump ? between(0, 0.6) : 0);
      if (h < 1.1) continue;
      const mx = city.x + Math.cos(bm) * wallRadius;
      const mz = city.z + Math.sin(bm) * wallRadius;
      const y = ground(mx, mz) - 1.5;
      const l = wallRadius * (b1 - b0) + 0.06;
      const col = stoneCol(soot, 0.07);
      site.cell.stone.box(mx, y, mz, l, h + 1.5, thick, col, rot);
      top = Math.max(top, h);
      if (q === 1) site.cell.stone.box(mx, y, mz, l * 3, 3.2, thick + 0.7, dim(col, 0.86), rot);
      if (d === 0 && !slump) {
        const px = mx + ox * (thick / 2 - 0.25);
        const pz = mz + oz * (thick / 2 - 0.25);
        site.cell.stone.box(px, y + h + 1.5, pz, l, 0.95, 0.5, col, rot);
        site.cell.stone.box(px + oz * l * 0.2, y + h + 2.45, pz - ox * l * 0.2, l * 0.55, 0.85, 0.5, col, rot);
        site.cell.stone.box(mx + ox * (thick / 2 + 0.12), y + h + 0.9, mz + oz * (thick / 2 + 0.12), l, 0.3, 0.3, dim(col, 0.85), rot);
      } else if (rng() < 0.7)
        site.cell.stone.add(
          rubbleStone,
          dim(col, 0.9),
          transform(
            mx + between(-0.4, 0.4),
            y + h + 1.0,
            mz + between(-0.4, 0.4),
            l * 1.05,
            1.5,
            thick * 1.0,
            rot + between(-0.3, 0.3),
            between(-0.2, 0.2),
            between(-0.2, 0.2),
          ),
        );
    }
    const mx = city.x + ox * wallRadius;
    const mz = city.z + oz * wallRadius;
    if (top > 1.6) addBox(space, mx, mz, (wallRadius * (a1 - a0)) / 2 + 0.2, thick / 2 + 0.2, rot);
    const d = wallDamage(am);
    if (d > 0.05 && d < 0.98 && rng() < 0.8) {
      const sgn = rng() < 0.6 ? 1 : -1;
      onHeap(site, mx + ox * sgn * between(2.5, 4.5), mz + oz * sgn * between(2.5, 4.5), between(2.4, 4.2), between(0.7, 1.9) * d + 0.3);
    } else if (d === 0 && rng() < 0.1) onHeap(site, mx - ox * 3, mz - oz * 3, between(1.6, 2.6), between(0.4, 0.8));
  }
}

/**
 * Builds a round tower on a circular curtain wall at bearing `deg`: intact (crenellated and optionally capped with a
 * conical roof) when `frac === 1`, or broken open with jagged masonry, charred rafters, and fallen rubble when `frac < 1`.
 * @param {object} site - Cell-routed build site.
 * @param {number} deg - Bearing around the curtain ring in degrees.
 * @param {number} frac - Standing fraction of full tower height (`1` for intact).
 * @param {boolean} roof - Whether an intact tower carries a conical roof.
 * @param {object} options - Unit shapes, dimensions and hooks.
 * @param {object} options.shapes - Unit shapes (`{ cyl16, cone16, box }`).
 * @param {(space: object, x: number, z: number, radius: number) => void} [options.addCircle] - Circle collider hook.
 * @param {(site: object, x: number, z: number, radius: number, height: number) => void} [options.onHeap] - Rubble heap callback.
 * @param {(builder: object, x: number, y: number, z: number, yaw: number, scale: number) => void} [options.onPerched] - Optional perched bird callback on intact merlons.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Function} [options.stick] - Beam placement helper (`stick`).
 * @param {number} [options.towerHeight=14.5] - Full tower height in metres.
 * @param {number} [options.towerRadius=3.8] - Tower shaft radius in metres.
 * @returns {void}
 */
export function buildRingTower(
  site,
  deg,
  frac,
  roof,
  {
    shapes,
    addCircle = () => {},
    onHeap = () => {},
    onPerched = null,
    color = defaultColor,
    transform = defaultTransform,
    stick = defaultStick,
    towerHeight = DEFAULT_TOWER_HEIGHT,
    towerRadius = DEFAULT_TOWER_RADIUS,
  },
) {
  const { city, rng, ground, space, wallRadius, use, between, charcoal, wallDamage, stoneCol } = site;
  const a = deg * DEG;
  const rad = towerRadius;
  const x = city.x + Math.cos(a) * (wallRadius + 0.9);
  const z = city.z + Math.sin(a) * (wallRadius + 0.9);
  use(x, z);
  const y = ground(x, z);
  const h = towerHeight * frac;
  const col = stoneCol(wallDamage(a, 2.6), 0.06);
  const dk = dim(col, 0.85);
  site.cell.stone.add(shapes.cyl16, dk, transform(x, y - 1.5, z, rad * 2 + 1.4, 4.4, rad * 2 + 1.4));
  site.cell.stone.add(shapes.cyl16, col, transform(x, y, z, rad * 2, h, rad * 2));
  for (let q = 0; q < 6; q++) {
    const sa = a + ((q % 3) - 1) * 0.85;
    const hh = 3.4 + (q > 2 ? 4.6 : 0) + (q % 3 === 1 ? 1.2 : 0);
    if (hh < h - 1.6)
      site.cell.cloth.box(
        x + Math.cos(sa) * (rad - 0.07),
        y + hh,
        z + Math.sin(sa) * (rad - 0.07),
        0.2,
        1.35,
        0.2,
        [0.01, 0.01, 0.01],
        Math.PI / 2 - sa,
      );
  }
  if (frac === 1) {
    site.cell.stone.add(shapes.cyl16, dk, transform(x, y + h - 0.5, z, rad * 2 + 1.0, 1.35, rad * 2 + 1.0));
    site.cell.cloth.add(shapes.cyl16, [0.03, 0.028, 0.026], transform(x, y + h + 0.86, z, rad * 2 - 0.2, 0.05, rad * 2 - 0.2));
    addRadialMerlons(site.cell.stone, x, y + h + 0.85, z, rad + 0.22, 10, 1.3, 1.0, 0.55, col, { scaleFirst: true });
    if (roof) {
      site.cell.wood.add(shapes.cyl16, color(0x2a211b), transform(x, y + h + 1.85, z, rad * 2 + 1.5, 0.16, rad * 2 + 1.5));
      site.cell.roof.add(shapes.cone16, color(0x4a342c, 0.12, rng), transform(x, y + h + 2.0, z, rad * 2 + 1.5, 4.8, rad * 2 + 1.5));
    }
  } else {
    const hi = rng() * TAU;
    site.cell.cloth.add(shapes.cyl16, [0.012, 0.011, 0.01], transform(x, y + h - 0.05, z, rad * 2 - 1.5, 0.08, rad * 2 - 1.5));
    for (let q = 0; q < 9; q++) {
      const qa = (q * TAU) / 9;
      const hh = 0.3 + 3.6 * Math.max(0, Math.cos(qa - hi)) ** 2 * between(0.6, 1.2) + between(0, 0.6);
      site.cell.stone.box(
        x + Math.cos(qa) * (rad - 0.42),
        y + h - 0.2,
        z + Math.sin(qa) * (rad - 0.42),
        2.72,
        hh + 0.2,
        0.84,
        dim(col, between(0.85, 1.1)),
        Math.PI / 2 - qa,
      );
    }
    for (let q = 0; q < 3; q++)
      stick(
        site.cell.wood,
        [x + between(-1.5, 1.5), y + h - between(0.5, 2.5), z + between(-1.5, 1.5)],
        [x + between(-3.4, 3.4), y + h + between(0.2, 1.4), z + between(-3.4, 3.4)],
        0.2,
        charcoal(),
        shapes.box,
      );
    onHeap(site, x + Math.cos(hi + Math.PI) * (rad + 2.2), z + Math.sin(hi + Math.PI) * (rad + 2.2), between(3.2, 4.4), between(1.2, 2.2));
    use(x, z);
  }
  if (frac >= 1 && rng() < 0.7 && onPerched) {
    const qa = (((rng() * 10) | 0) * TAU) / 10;
    onPerched(site.cell.cloth, x + Math.cos(qa) * (rad + 0.22), y + h + 1.85, z + Math.sin(qa) * (rad + 0.22), rng() * 6, between(1.5, 2));
  }
  addCircle(space, x, z, rad + 0.25);
}

/**
 * Builds the gatehouse bridge spanning the north opening of a circular curtain wall, with battlements, a jammed
 * portcullis, an ajar timber leaf, and a fallen door beam.
 * @param {object} site - Cell-routed build site.
 * @param {object} options - Unit shapes, thickness and helpers.
 * @param {object} options.shapes - Unit shapes (`{ box }`).
 * @param {number} [options.thick=3.1] - Curtain thickness in metres.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.stick] - Beam placement helper (`stick`).
 * @returns {void}
 */
export function buildRingGate(site, { shapes, thick = DEFAULT_THICK, color = defaultColor, stick = defaultStick }) {
  const { city, ground, wallRadius, use, stoneCol } = site;
  const x = city.x;
  const z = city.z - wallRadius;
  const y = ground(x, z);
  const col = stoneCol(0, 0.05);
  const dk = [0.012, 0.011, 0.01];
  use(x, z);
  site.cell.stone.box(x, y + 4.7, z, 6.2, 6.0, thick + 0.6, col);
  site.cell.stone.box(x, y + 10.7, z - thick / 2 - 0.05, 6.2, 0.95, 0.5, col);
  for (const sg of [-1, 0, 1]) site.cell.stone.box(x + sg * 2.1, y + 11.65, z - thick / 2 - 0.05, 1.15, 0.85, 0.5, col);
  site.cell.stone.box(x, y + 4.2, z, 6.0, 0.5, thick + 0.9, dim(col, 0.8));
  site.cell.cloth.box(x, y + 4.15, z, 5.6, 0.06, thick + 0.4, dk);
  for (let q = -4; q <= 4; q++) site.cell.cloth.box(x + q * 0.56, y + 2.3, z - 0.9, 0.09, 1.9, 0.09, [0.03, 0.03, 0.032]);
  for (const hh of [2.5, 3.4]) site.cell.cloth.box(x, y + hh, z - 0.9, 5.2, 0.09, 0.07, [0.03, 0.03, 0.032]);
  site.cell.wood.box(x + 2.3, y - 0.1, z + 2.6, 0.16, 3.9, 2.3, color(0x35271c), 0.5, 0, 0.04);
  stick(site.cell.wood, [x - 2.6, y, z + 2.2], [x - 0.4, y + 0.25, z + 4.2], 0.2, color(0x35271c), shapes.box);
}

/**
 * Builds a complete circular fortification: curtain wall, tower ring, gatehouse, and optional breach rubble fans.
 * @param {object} site - Cell-routed build site.
 * @param {object} options - Tower list, breach list, unit shapes, and hooks.
 * @param {Array<[number, number, boolean]>} options.towers - `[deg, standingFraction, roofed]` tuples.
 * @param {Array<Array<any>>} [options.breaches=[]] - `[deg, half, depth, rubble, way]` breach tuples.
 * @param {(site: object, deg: number, half: number, rubble: number, way: number) => void} [options.onBreachFan] - Breach rubble fan builder.
 * @returns {void}
 */
export function buildRingFortification(site, { towers, breaches = [], onBreachFan = () => {}, ...rest }) {
  buildRingCurtain(site, rest);
  for (const [deg, frac, roofed] of towers) buildRingTower(site, deg, frac, roofed, rest);
  buildRingGate(site, rest);
  for (const [deg, half, , rubble, way] of breaches) if (rubble) onBreachFan(site, deg, half, rubble, way);
}
