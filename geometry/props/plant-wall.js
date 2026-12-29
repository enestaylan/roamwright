/**
 * A wall grown over with plants in pockets: broad leaves, ferns, grasses and what trails down, each kind in drifts that run into the next, dark in its depth and
 * light at its tips. It stands with its back at the joint, its front to +z, and goes up from there.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { plantWall } from 'roamwright/geometry/props/plant-wall.js';
 *
 * plantWall(new GeometryBuilder(), { wide: 6, high: 3, kinds: ['fern', 'broad'], full: 0.8 });
 * ```
 *
 * @level part
 * @need a green wall of living plants, in a hall or on a house
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';

// How each kind grows out of its pocket: how many leaves, how long (metres), half a leaf's breadth against that, how far they spread to the sides (radians), how far they
// rise at first and how far they hang at their ends, both against their length.
const HABITS = Object.freeze({
    broad: { leaves: 9, long: 0.22, half: 0.4, spread: 1.25, rise: 0.35, hang: 0.55, tones: [0x3f6d33, 0x4f7f3c, 0x33592c] },
    fern: { leaves: 12, long: 0.28, half: 0.15, spread: 1.4, rise: 0.4, hang: 0.75, tones: [0x5d8a3f, 0x6c9948, 0x4b7836] },
    grass: { leaves: 16, long: 0.3, half: 0.065, spread: 1, rise: 0.6, hang: 0.8, tones: [0x6d8a44, 0x5f7d3c, 0x7c9452] },
    trailing: { leaves: 10, long: 0.18, half: 0.3, spread: 0.9, rise: 0, hang: 1.35, tones: [0x2f5230, 0x3b6338, 0x45703f] },
  }),
  // a leaf's outline: how far along it, and its breadth there, near and from across a room
  ALONG = [
    [[0, 0.3], [0.32, 1], [0.7, 0.72], [1, 0]],
    [[0, 0.25], [0.45, 1], [1, 0]],
  ], // prettier-ignore
  VAULT = 0.55, // how far a leaf looks aside at its two edges, against ahead: it is vaulted across
  GOLDEN = 0.618034, // from one pocket's first leaf to the next's, of the whole order
  APART = [0.16, 0.24, 0.4]; // metres from pocket to pocket: near, across a room, far

/** The plants before a dark board. Joint: `middle`, of its front. */
export const plantWall = definePart(
  'plantWall',
  {
    wide: [3, 0.3, 60, 'm'],
    high: [2.4, 0.3, 30, 'm'],
    kinds: [Object.keys(HABITS)],
    drift: [1.3, 0.2, 20, 'm'], // how broad a patch of one kind is, about
    full: [1, 0.05, 1], // in what share of the pockets something grows
    grown: [1, 0.3, 3, 'times'], // how long its leaves are beside what they are usually
    tones: [null], // colours for all kinds; null for each kind's own
    board: [0x1c2318],
  },
  (into, own) => {
    const { wide, high, kinds, drift, full, grown, tones, board, detail, seed } = own,
      chance = mulberry32(seed),
      apart = APART[detail] ?? APART[2],
      [across, up] = [Math.max(1, Math.round(wide / apart)), Math.max(1, Math.round(high / apart))],
      phases = Array.from({ length: 4 }, () => chance() * Math.PI * 2),
      wave = Math.PI / drift;
    for (const kind of kinds)
      if (!HABITS[kind]) throw new RangeError(`plantWall: there is no plant "${kind}". It is one of ${Object.keys(HABITS).join(', ')}.`);
    // drifts: the plane is cut by two slow waves, so that patches of one kind lean and end nowhere in a line
    const kindAt = (x, y) => {
      const height = Math.sin(x * wave + phases[0] + 1.3 * Math.sin(y * wave * 0.8 + phases[1])) + Math.sin(y * wave * 1.2 + phases[2] + Math.sin(x * wave * 0.6 + phases[3])); // prettier-ignore
      return kinds[Math.min(kinds.length - 1, Math.floor(((height + 2) / 4) * kinds.length))];
    };
    within(into, 'cloth', own, builder => metalBench(builder, own, board).casing([-wide / 2, 0, 0], [wide / 2, high, 0.03]));
    within(into, 'leaf', own, builder => {
      const leaves = [];
      for (let row = 0; row < up; row++)
        for (let column = 0; column < across; column++) {
          const x = ((column + 0.5 + (row % 2 ? 0.25 : -0.25)) / across - 0.5) * wide + (chance() - 0.5) * apart * 1.2,
            y = ((row + 0.5) / up) * high + (chance() - 0.5) * apart * 1.5; // pockets in even rows would show between broad leaves
          if (chance() > full) continue;
          const habit = HABITS[kindAt(x + (chance() - 0.5) * drift * 0.25, y)],
            vigour = grown * (0.75 + 0.5 * chance()) * (detail ? apart / APART[0] : 1) ** 0.7,
            count = detail ? Math.ceil(habit.leaves / 2) : habit.leaves,
            tone = pickR(chance, tones ? [tones].flat() : habit.tones);
          for (let i = 0; i < count; i++) {
            const long = habit.long * vigour * (0.75 + 0.5 * chance()),
              aside = ((i + 0.5) / count - 0.5) * 2 * habit.spread + (chance() - 0.5) * 0.4,
              lift = habit.rise * (0.3 + 1.3 * chance()),
              [sin, cos] = [Math.sin(aside), Math.cos(aside)],
              edge = Math.max(0, wide / 2 - long * habit.half),
              lowest = 0.01 + 0.05 * (((row * across + column) * GOLDEN + i * 0.37) % 1), // each at another height, or they would lie in one plane
              // out of the board and to its side, up at first and down at its end; within the wall's sides
              outline = ALONG[detail ? 1 : 0],
              spine = outline.map(([share]) => [
                Math.min(edge, Math.max(-edge, x + sin * long * share)),
                Math.max(lowest, y + long * (lift * Math.sin(share * 2.4) - habit.hang * share * share * 0.7)),
                0.03 + (0.25 + 0.75 * cos) * long * share * 0.8,
              ]);
            leaves.push({
              turn: ((row * across + column) * GOLDEN + i / count) % 1,
              told: [spine, outline, [cos, 0, -sin * 0.4], long * habit.half, C(tone, 0.14, chance)],
            });
          }
        }
      // so that every first part of them lies over the whole wall: `thinWithDistance` draws no more of them from afar
      leaves.sort((a, b) => a.turn - b.turn);
      for (const { told } of leaves) leaf(builder, ...told);
    });
    return { middle: standAt(own, [0, high / 2, 0.15], wide, 0.3) };
  },
);

// A leaf, seen from before: bent along its length and vaulted across it, dark where it comes out of the others, light at its tip; light runs over it as over one
// skin. It faces out and a little up, as what the light falls on.
function leaf(builder, spine, outline, across, half, tone) {
  // A blade can turn back on itself at its crest. The two visible sides meet there, so do not smooth a normal through that fold.
  const strips = spine.slice(1).map((end, i) => {
    const [x, y, z] = end.map((value, k) => value - spine[i][k]),
      face = [-across[2] * y, across[2] * x - across[0] * z, across[0] * y],
      front = face[2] > 0 || (face[2] === 0 && face[1] >= 0),
      length = Math.hypot(...face) || 1;
    return { front, out: face.map(value => (front ? value : -value) / length) };
  });
  const row = (i, out) => {
    const [share, breadth] = outline[i],
      shade = dim(tone, 0.42 + 0.78 * Math.sqrt(share));
    return [-1, 1].map(side => {
      const lean = out.map((value, k) => value + [0, 0.35, 0.5][k] + side * across[k] * VAULT),
        size = Math.hypot(...lean);
      return { at: spine[i].map((value, k) => value + side * across[k] * half * breadth), normal: lean.map(value => value / size), shade };
    });
  };
  const corner = ({ at, normal, shade }) => builder.raw(...at, ...normal, ...shade);
  let shared;
  for (let i = 0; i < strips.length; i++) {
    const { front, out } = strips[i],
      next = strips[i + 1],
      smooth = next?.front === front && out[0] * next.out[0] + out[1] * next.out[1] + out[2] * next.out[2] > 0,
      [a, b] = shared ?? row(i, out),
      end = row(i + 1, smooth ? out.map((value, k) => (value + next.out[k]) / 2) : out),
      [d, c] = end;
    shared = smooth ? end : null;
    for (const point of front ? [a, b, c] : [a, c, b]) corner(point);
    if (outline[i + 1][1]) for (const point of front ? [a, c, d] : [a, d, c]) corner(point);
  }
}
