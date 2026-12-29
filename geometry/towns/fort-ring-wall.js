/**
 * Circular curtain fortification (intact or siege-breached): segmented ring curtain wall with crenellated parapet or
 * stepped rubble breaks, battered footing, intact (crenellated and optionally roofed) or ruined round towers with
 * protruding timbers, and a portcullis gatehouse. Worker-safe.
 *
 * ```js
 * const random = mulberry32(4),
 *   stuffs = Object.fromEntries(['stone', 'cloth', 'roof', 'wood', 'iron', 'rubble'].map(name => [name, new GB()]));
 * const site = {
 *   ...{ city: { x: 0, z: 0 }, wallRadius: 120, rng: random, ground: groundAt, space: { id: 'ring', grid: new Map() }, use: () => stuffs, cell: stuffs },
 *   ...{ between: (a, b) => a + random() * (b - a), charcoal: () => [0.01, 0.01, 0.01], wallDamage: () => 0, stoneCol: () => [0.15, 0.13, 0.1] },
 * };
 * const towers = [[0, 0.55, false], [90, 1, true], [180, 1, true]]; // degrees round it, how much of each still stands, and whether it has a roof
 * buildRingFortification(site, { towers, shapes: createUnitShapes(), rubbleStone: createRubbleStone() });
 * ```
 *
 * @level place
 * @need a round city wall with its towers, whole or breached by a siege
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { TAU, angleDiff, lerp } from '../../math/numbers/scalar.js';
import { C as defaultColor, stick as defaultStick, TRS as defaultTransform } from '../builder/primitives.js';
import { addRadialMerlons } from './fort-parts.js';

const DEG = Math.PI / 180;
const DEFAULT_SEGMENTS = 96;
const DEFAULT_HEIGHT = 9.5;
const DEFAULT_THICK = 3.1;
const DEFAULT_TOWER_HEIGHT = 14.5;
const DEFAULT_TOWER_RADIUS = 3.8;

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
    const fromAngle = (i / segments) * TAU;
    const toAngle = ((i + 1) / segments) * TAU;
    const middleAngle = (fromAngle + toAngle) / 2;
    if (Math.abs(angleDiff(middleAngle, gateDeg * DEG)) < gateHalfDeg * DEG) continue;
    use(city.x + Math.cos(middleAngle) * wallRadius, city.z + Math.sin(middleAngle) * wallRadius);
    let top = 0;
    const ox = Math.cos(middleAngle);
    const oz = Math.sin(middleAngle);
    const rot = Math.atan2(-Math.cos(middleAngle), -Math.sin(middleAngle));
    const soot = wallDamage(middleAngle, 2.6);
    for (let third = 0; third < 3; third++) {
      const blockStart = lerp(fromAngle, toAngle, third / 3);
      const blockEnd = lerp(fromAngle, toAngle, (third + 1) / 3);
      const blockMiddle = (blockStart + blockEnd) / 2;
      const damage = wallDamage(blockMiddle);
      const slump = damage === 0 && noise(blockMiddle * 14, 2.2, 77) > 0.86 ? 0.3 : 0;
      const blockHeight =
        height * (1 - Math.max(damage, slump)) * (damage > 0 ? between(0.82, 1.12) : 1) - (damage > 0 || slump ? between(0, 0.6) : 0);
      if (blockHeight < 1.1) continue;
      const mx = city.x + Math.cos(blockMiddle) * wallRadius;
      const mz = city.z + Math.sin(blockMiddle) * wallRadius;
      const y = ground(mx, mz) - 1.5;
      const blockLength = wallRadius * (blockEnd - blockStart) + 0.06;
      const col = stoneCol(soot, 0.07);
      site.cell.stone.box(mx, y, mz, blockLength, blockHeight + 1.5, thick, col, rot);
      top = Math.max(top, blockHeight);
      if (third === 1) site.cell.stone.box(mx, y, mz, blockLength * 3, 3.2, thick + 0.7, dim(col, 0.86), rot);
      if (damage === 0 && !slump) {
        const px = mx + ox * (thick / 2 - 0.25);
        const pz = mz + oz * (thick / 2 - 0.25);
        site.cell.stone.box(px, y + blockHeight + 1.5, pz, blockLength, 0.95, 0.5, col, rot);
        site.cell.stone.box(
          px + oz * blockLength * 0.2,
          y + blockHeight + 2.45,
          pz - ox * blockLength * 0.2,
          blockLength * 0.55,
          0.85,
          0.5,
          col,
          rot,
        );
        site.cell.stone.box(
          mx + ox * (thick / 2 + 0.12),
          y + blockHeight + 0.9,
          mz + oz * (thick / 2 + 0.12),
          blockLength,
          0.3,
          0.3,
          dim(col, 0.85),
          rot,
        );
      } else if (rng() < 0.7)
        site.cell.stone.add(
          rubbleStone,
          dim(col, 0.9),
          transform(
            mx + between(-0.4, 0.4),
            y + blockHeight + 1.0,
            mz + between(-0.4, 0.4),
            blockLength * 1.05,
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
    if (top > 1.6) addBox(space, mx, mz, (wallRadius * (toAngle - fromAngle)) / 2 + 0.2, thick / 2 + 0.2, rot);
    const d = wallDamage(middleAngle);
    if (d > 0.05 && d < 0.98 && rng() < 0.8) {
      const sgn = rng() < 0.6 ? 1 : -1;
      onHeap(site, mx + ox * sgn * between(2.5, 4.5), mz + oz * sgn * between(2.5, 4.5), between(2.4, 4.2), between(0.7, 1.9) * d + 0.3);
    } else if (d === 0 && rng() < 0.1) onHeap(site, mx - ox * 3, mz - oz * 3, between(1.6, 2.6), between(0.4, 0.8));
  }
}

// The top of a broken tower: the hollow inside, the ragged edge of its wall, beams that stick out, and the heap that fell from it.
function brokenTop({ rng, site, shapes, transform, x, y, stumpHeight, z, rad, between, col, stick, charcoal, onHeap, use }) {
  const highAngle = rng() * TAU;
  site.cell.cloth.add(shapes.cyl16, [0.012, 0.011, 0.01], transform(x, y + stumpHeight - 0.05, z, rad * 2 - 1.5, 0.08, rad * 2 - 1.5));
  for (let q = 0; q < 9; q++) {
    const blockAngle = (q * TAU) / 9;
    const hh = 0.3 + 3.6 * Math.max(0, Math.cos(blockAngle - highAngle)) ** 2 * between(0.6, 1.2) + between(0, 0.6);
    site.cell.stone.box(
      x + Math.cos(blockAngle) * (rad - 0.42),
      y + stumpHeight - 0.2,
      z + Math.sin(blockAngle) * (rad - 0.42),
      2.72,
      hh + 0.2,
      0.84,
      dim(col, between(0.85, 1.1)),
      Math.PI / 2 - blockAngle,
    );
  }
  for (let q = 0; q < 3; q++)
    stick(
      site.cell.wood,
      [x + between(-1.5, 1.5), y + stumpHeight - between(0.5, 2.5), z + between(-1.5, 1.5)],
      [x + between(-3.4, 3.4), y + stumpHeight + between(0.2, 1.4), z + between(-3.4, 3.4)],
      0.2,
      charcoal(),
      shapes.box,
    );
  onHeap(
    site,
    x + Math.cos(highAngle + Math.PI) * (rad + 2.2),
    z + Math.sin(highAngle + Math.PI) * (rad + 2.2),
    between(3.2, 4.4),
    between(1.2, 2.2),
  );
  use(x, z);
}

// The top of a tower that stands whole: its floor, its battlements, and where it has one its pointed roof.
function wholeTop({ site, shapes, color, transform, x, y, stumpHeight, z, rad, rng }) {
  site.cell.wood.add(shapes.cyl16, color(0x2a211b), transform(x, y + stumpHeight + 1.85, z, rad * 2 + 1.5, 0.16, rad * 2 + 1.5));
  site.cell.roof.add(shapes.cone16, color(0x4a342c, 0.12, rng), transform(x, y + stumpHeight + 2.0, z, rad * 2 + 1.5, 4.8, rad * 2 + 1.5));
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
 * @param {(site: object, x: number, y: number, z: number, yaw: number, scale: number) => void} [options.onPerched] - Told of a merlon of an intact tower where a bird would perch.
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
  const stumpHeight = towerHeight * frac;
  const col = stoneCol(wallDamage(a, 2.6), 0.06);
  const darkStone = dim(col, 0.85);
  site.cell.stone.add(shapes.cyl16, darkStone, transform(x, y - 1.5, z, rad * 2 + 1.4, 4.4, rad * 2 + 1.4));
  site.cell.stone.add(shapes.cyl16, col, transform(x, y, z, rad * 2, stumpHeight, rad * 2));
  for (let q = 0; q < 6; q++) {
    const slitAngle = a + ((q % 3) - 1) * 0.85;
    const hh = 3.4 + (q > 2 ? 4.6 : 0) + (q % 3 === 1 ? 1.2 : 0);
    if (hh < stumpHeight - 1.6)
      site.cell.cloth.box(
        x + Math.cos(slitAngle) * (rad - 0.07),
        y + hh,
        z + Math.sin(slitAngle) * (rad - 0.07),
        0.2,
        1.35,
        0.2,
        [0.01, 0.01, 0.01],
        Math.PI / 2 - slitAngle,
      );
  }
  if (frac === 1) {
    site.cell.stone.add(shapes.cyl16, darkStone, transform(x, y + stumpHeight - 0.5, z, rad * 2 + 1.0, 1.35, rad * 2 + 1.0));
    site.cell.cloth.add(shapes.cyl16, [0.03, 0.028, 0.026], transform(x, y + stumpHeight + 0.86, z, rad * 2 - 0.2, 0.05, rad * 2 - 0.2));
    addRadialMerlons(site.cell.stone, {
      x,
      y: y + stumpHeight + 0.85,
      z,
      radius: rad + 0.22,
      count: 10,
      width: 1.3,
      height: 1.0,
      depth: 0.55,
      color: col,
      scaleFirst: true,
    });
    if (roof) {
      wholeTop({ site, shapes, color, transform, x, y, stumpHeight, z, rad, rng });
    }
  } else {
    brokenTop({ rng, site, shapes, transform, x, y, stumpHeight, z, rad, between, col, stick, charcoal, onHeap, use });
  }
  if (frac >= 1 && rng() < 0.7 && onPerched) {
    const qa = (((rng() * 10) | 0) * TAU) / 10;
    onPerched(site, x + Math.cos(qa) * (rad + 0.22), y + stumpHeight + 1.85, z + Math.sin(qa) * (rad + 0.22), rng() * 6, between(1.5, 2));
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
