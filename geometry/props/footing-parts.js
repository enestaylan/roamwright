/**
 * The feet of walls that are gone, and the floors that lay between them: courses that stand no higher than a shin or a knee, block beside block, along as many lines as one likes at
 * once, on whatever ground there is. One wall of them, a house's plan or a whole town's (`planBaredTown` of `bared-town.js`) is one part.
 *
 * ```js
 * import { wallFeet, wornPaving } from 'roamwright/geometry/props/footing-parts.js';
 *
 * wallFeet(into, { lines: [[[-4, 3], [-4, -3], [4, -3], [4, 3], [1, 3]]], groundAt }); // a house's plan, open where its door was
 * wallFeet(into, { lines: [[[-20, 8], [20, 9]]], wide: 0.9, high: [0.5, 0.7], gone: 0.2 }); // what is left of a bank or a yard's wall
 * wornPaving(into, { wide: 13, round: 1, gone: 0.12, groundAt }); // a temple's floor, its flags heaved and some of them lost
 * ```
 *
 * @level part
 * @need the foundations of a house or low walls laid bare on uneven ground, an old floor of heaved flagstones
 * @module
 */
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { dim } from '../../math/numbers/color.js';
import { lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, underOf, within } from './craft.js';
import { writeShared } from './shared-corners.js';

const COARSE = [1, 1.6, 4]; // how much longer a block is by detail: far off, a run of them is one

/** Low courses along lines, each block with its own height and a worn upper edge. It has no joints: one steps over it. */
export const wallFeet = definePart(
  'wallFeet',
  {
    lines: [null], // `[[x, z], ...]` metres, each a wall; a room's comes back to where it began
    wide: [0.6, 0.05, 20, 'm'],
    high: [[0.25, 0.5]], // `[least, most]` over the ground
    block: [1.5, 0.1, 20, 'm'], // how long one is, about
    gone: [0.06, 0, 1], // the share of them that is not there
    worn: [0.05, 0, 1, 'm'], // how far its sides lean in to the top
    sunk: [0.25, 0, 20, 'm'],
    stone: [[0xb09c7e, 0xa4906f, 0xbca88a]], // a colour, or a list of them
    mottled: [0.02, 0, 0.5],
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it; `true`, as its site knows it. Level if not said
    stuff: ['stone'],
  },
  (into, own) => {
    const { lines, wide, high, block, gone, worn, sunk, mottled, stuff, detail, seed } = own;
    if (!lines?.length) throw new Error('Footings run along lines of places: `lines: [[[0, 0], [6, 0], [6, 4]]]`');
    const chance = mulberry32(seed),
      ground = underOf(own, into),
      tones = [own.stone].flat(),
      corners = [],
      triangles = [],
      face = (points, normal, tone) => {
        const first = corners.length;
        for (const point of points) corners.push([...point, ...normal, tone]);
        triangles.push(first, first + 1, first + 2, first, first + 2, first + 3);
      },
      // one block from `a` to `b`, `along` the way it lies
      lay = ([ax, az], [bx, bz], [ux, uz]) => {
        const half = (wide / 2) * lerp(0.9, 1.08, chance()),
          tall = lerp(high[0], high[1], chance()),
          tone = dim(C(pickR(chance, tones), mottled, chance), lerp(0.88, 1.06, chance())),
          spot = (x, z, out, up) => [x + uz * out, ground(x, z) + up, z - ux * out],
          [low, top] = [half, half - worn].map(out => [-1, 1].map(side => side * out)),
          ends = [
            [ax, az],
            [bx, bz],
          ].map(([x, z]) => [spot(x, z, low[0], -sunk), spot(x, z, top[0], tall), spot(x, z, top[1], tall), spot(x, z, low[1], -sunk)]),
          [near, far] = ends;
        face([near[1], far[1], far[2], near[2]], [0, 1, 0], tone);
        face(
          [near[0], far[0], far[1], near[1]],
          [-uz, 0.1, ux],
          tone.map(value => value * 0.92),
        );
        face(
          [far[3], near[3], near[2], far[2]],
          [uz, 0.1, -ux],
          tone.map(value => value * 0.92),
        );
        if (detail > 1) return;
        face(
          [near[3], near[0], near[1], near[2]],
          [-ux, 0, -uz],
          tone.map(value => value * 0.85),
        );
        face(
          [far[0], far[3], far[2], far[1]],
          [ux, 0, uz],
          tone.map(value => value * 0.85),
        );
      };
    for (const line of lines)
      for (let i = 1; i < line.length; i++) {
        const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
          far = Math.hypot(bx - ax, bz - az);
        if (far < 1e-6) continue;
        const way = [(bx - ax) / far, (bz - az) / far],
          at = along => [ax + way[0] * along, az + way[1] * along],
          reach = far + wide / 2; // round a corner the one wall goes as far as the other's outer face
        for (let from = i === 1 ? 0 : -wide / 2; from < reach - 0.05; ) {
          let to = from + block * COARSE[detail] * lerp(0.7, 1.3, chance());
          if (reach - to < block * 0.4) to = i === line.length - 1 ? far : reach;
          if (chance() >= gone) lay(at(from), at(Math.max(to - 0.03, from + 0.02)), way);
          from = to >= far && i === line.length - 1 ? Infinity : to;
        }
      }
    within(into, stuff, own, builder => writeShared(builder, corners, triangles, [1, 1, 1]));
    return {};
  },
);

/** A floor of flagstones left to the weather: courses out of line, flags heaved and lost, its edge crumbled away. Joint: `top`. */
export const wornPaving = definePart(
  'wornPaving',
  {
    wide: [6, 0.5, 400, 'm'],
    deep: [null, 0.5, 400, 'm'], // as wide, if not said
    round: [0, 0, 1], // 0 square, 1 a round floor
    flag: [[1.2, 1]], // how wide and how deep a flag is, metres
    joint: [0.08, 0, 1, 'm'],
    stands: [0.08, 0, 2, 'm'], // how far they stand out of the ground
    thick: [0.2, 0.01, 4, 'm'],
    gone: [0.12, 0, 1],
    crumbled: [0.12, 0, 0.8], // how far its edge has come in, here more and there less: a share of its reach
    heaved: [0.03, 0, 0.6, 'radians'],
    stone: [[0xb8a68a, 0xa99878]], // a colour, or a list of them
    mottled: [0.08, 0, 0.5],
    keeps: [null], // `(x, z) => true` where a flag may lie: not under what stands on the floor
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it; `true`, as its site knows it. Level if not said
    stuff: ['stone'],
  },
  (into, own) => {
    const { wide, joint, stands, thick, gone, crumbled, heaved, mottled, keeps } = own,
      [flagWide, flagDeep] = own.flag,
      deep = own.deep ?? wide,
      chance = mulberry32(own.seed),
      ground = underOf(own, into),
      tones = [own.stone].flat(),
      [across, along] = [Math.ceil(wide / flagWide), Math.ceil(deep / flagDeep)];
    within(into, own.stuff, own, builder => {
      for (let row = 0; row < along; row++)
        for (let i = 0; i <= across; i++) {
          const x = (i - across / 2 + (row % 2) / 2) * flagWide,
            z = (row + 0.5 - along / 2) * flagDeep,
            [u, v] = [Math.abs(x) / (wide / 2), Math.abs(z) / (deep / 2)],
            edge = lerp(Math.max(u, v), Math.hypot(u, v), own.round),
            // each draws as many numbers as the next, so that one that is kept out moves no other
            [lost, worn, shade, yaw, tip] = [chance(), chance(), chance(), chance(), chance()],
            tone = C(pickR(chance, tones), mottled, chance);
          if (lost < gone || edge > 1 - worn * crumbled || (keeps && !keeps(x, z))) continue;
          builder.box(
            x,
            ground(x, z) + stands - thick,
            z,
            flagWide - joint,
            thick,
            flagDeep - joint,
            dim(tone, lerp(0.82, 1.02, shade)),
            (yaw - 0.5) * 2 * heaved,
            (tip - 0.5) * 2 * heaved,
          );
        }
    });
    return { top: standAt(own, [0, ground(0, 0) + stands, 0], wide, deep) };
  },
);
