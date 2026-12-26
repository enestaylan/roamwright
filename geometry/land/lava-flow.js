/**
 * What makes cooled lava of a dark ground: pahoehoe ropes that lie bent over it, broken plates tilted out of the crust, and the open cracks it cooled along,
 * all on the ground's own height, low enough to be walked over. The ground's shape and colour are the land's; this is what catches the light on it.
 *
 * ```js
 * import { createUnitShapes } from 'roamwright';
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { layLavaFlow } from 'roamwright/geometry/land/lava-flow.js';
 *
 * const flow = new GeometryBuilder();
 * layLavaFlow(flow, createUnitShapes(), { groundAt: (x, z) => 0.2 * Math.sin(x * 0.3), wide: 60, deep: 60, seed: 7 });
 * const geometry = flow.build();
 * ```
 *
 * @level part
 * @need the ropes, plates and cooling cracks of a lava field
 * @module
 */
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS, stick } from '../builder/primitives.js';

/** How many there are of each on a field, how they lie and what colour they have; lengths in metres. */
export const LAVA_FLOW = Object.freeze({
  ropes: 90,
  rope: Object.freeze([3, 8]), // the shortest and the longest
  ropeThick: 0.11,
  plates: 340,
  plate: Object.freeze([0.45, 1.9]), // the least and the greatest breadth
  bare: 7, // no plate lies nearer the middle than this
  cracks: 42,
  crackWide: 0.14,
  color: 0x24262a, // the ropes'
  plateColors: Object.freeze([0x292b30, 0x292b30, 0x292b30, 0x36383d]),
  gash: 0x0d0f12, // in the cracks
});

// A narrow ribbon along `points` (`[x, y, z]`, each with its half breadth to either side), facing up.
function ribbon(points, sides) {
  const positions = points.flatMap(([x, y, z], i) => [-1, 1].flatMap(side => [x + sides[i][0] * side, y, z + sides[i][1] * side])),
    geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(points.slice(1).flatMap((_, i) => [0, 2, 1, 1, 2, 3].map(corner => corner + i * 2)));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Lays it.
 *
 * @param {{ add: Function }} builder Takes the shapes, with their colours linear.
 * @param {{ cyl6: BufferGeometry, rock: BufferGeometry }} shapes Unit shapes (`createUnitShapes`).
 * @param {object} [options] Metres.
 * @param {number} [options.x=0] The field's middle; `z` likewise.
 * @param {number} [options.z=0]
 * @param {number} [options.wide=88] Its ropes and cracks lie within this.
 * @param {number} [options.deep=74]
 * @param {number} [options.out=90] How far from the middle its plates lie at most.
 * @param {(x: number, z: number) => number} [options.groundAt] The ground's height; level at 0 unless told.
 * @param {number} [options.seed=1]
 * @param {Partial<typeof LAVA_FLOW>} [options.shape]
 */
export function layLavaFlow(builder, shapes, { x = 0, z = 0, wide = 88, deep = 74, out = 90, groundAt = () => 0, seed = 1, shape } = {}) {
  const { ropes, rope, ropeThick, plates, plate, bare, cracks, crackWide, color, plateColors, gash } = { ...LAVA_FLOW, ...shape },
    chance = mulberry32(seed),
    within = ([least, most]) => least + chance() * (most - least),
    near = (middle, breadth) => middle + (chance() - 0.5) * breadth,
    dark = C(color);
  for (let i = 0; i < ropes; i++) {
    const [middleX, middleZ, long, bend] = [near(x, wide), near(z, deep), within(rope), (chance() - 0.5) * 1.4],
      at = part => {
        const atX = middleX + (part / 10 - 0.5) * long,
          atZ = middleZ + Math.sin(part * 0.72 + i) * (0.25 + (i % 3) * 0.12) + bend * (part / 10 - 0.5);
        return [atX, groundAt(atX, atZ) + 0.07, atZ];
      };
    for (let part = 0; part < 10; part++) stick(builder, at(part), at(part + 1), ropeThick * (0.73 + chance() * 0.54), dark);
  }
  for (let i = 0; i < plates; i++) {
    const angle = chance() * TAU,
      far = bare + Math.sqrt(chance()) * (out - bare),
      [atX, atZ] = [x + Math.cos(angle) * far, z + Math.sin(angle) * far],
      size = within(plate),
      place = TRS(
        ...[atX, groundAt(atX, atZ) + 0.04, atZ],
        ...[size, 0.12 + chance() * 0.3, size * (0.65 + chance() * 0.8)],
        ...[chance() * TAU, (chance() - 0.5) * 0.24],
      );
    builder.add(shapes.rock, C(plateColors[i % plateColors.length], 0.08, chance), place);
  }
  for (let i = 0; i < cracks; i++) {
    let [atX, atZ, angle] = [near(x, wide), near(z, deep), chance() * TAU];
    const points = [],
      sides = [];
    for (let part = 0; part < 7; part++) {
      const half = crackWide * (0.25 + chance() * 0.54),
        long = 0.8 + chance() * 1.8;
      points.push([atX, groundAt(atX, atZ) + 0.065, atZ]);
      sides.push([-Math.sin(angle) * half, Math.cos(angle) * half]);
      atX += Math.cos(angle) * long;
      atZ += Math.sin(angle) * long;
      angle += (chance() - 0.5) * 1.1;
    }
    const crack = ribbon(points, sides);
    builder.add(crack, C(gash), TRS(0, 0, 0));
    crack.dispose();
  }
}
