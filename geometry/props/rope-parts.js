/**
 * Rope: a line from one place to another that sags by its own weight, one that hangs with its end tied, a coil of it, guy ropes let go, and
 * netting, hung or heaped. Hemp by default, in any colour and thickness: a thread, a cable, a creeper. The wind takes what is slack of it, as it
 * does cloth.
 *
 * ```js
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { hanging, pole } from 'roamwright/geometry/props/hanging-parts.js';
 * import { rope } from 'roamwright/geometry/props/rope-parts.js';
 *
 * const left = pole(into, { at: standing(-3, 0, 0), high: 2.4 }), right = pole(into, { at: standing(3, 0, 0), high: 2.4 });
 * const { hangs } = rope(into, { at: left.top.at, joins: right.top, sag: 0.3, hangs: 6 });
 * for (const fits of hangs) hanging(into, { at: fits.at, fits, wide: 0.5, long: 0.8 });
 * ```
 *
 * @level part
 * @need a rope, a line for washing or pennants, a coil, a net
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { sagPoints } from '../cloth/banner-line.js';
import { definePart } from '../builder/assemble.js';
import { CLOTH_HOLD, clothTag } from '../cloth/cloth-tags.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { bentLine, limb, ringed, unround } from './limb.js';
import { writeShared } from './shared-corners.js';

const HEMP = 0x8a7550,
  CORK = 0x9a6a42,
  LEAD = 0x5c5850,
  SIDES = [6, 4, 3], // near, across a clearing, far
  STRANDS = 0.24, // how much darker one of a rope's strands is than the next
  SWAYS = 0.6; // how freely a rope a metre long swings at its end, beside a slack line's middle

/**
 * Lays rope along a line of points, twisted, its ends closed.
 *
 * @param {import('../builder/builder.js').GB} builder The builder it goes into.
 * @param {number[][]} points `[x, y, z]` metres, from one end to the other.
 * @param {object} shape
 * @param {number} shape.thick Metres across.
 * @param {number} [shape.detail=0] 0 near, 1 in the middle, 2 far.
 * @param {(share: number) => number} [shape.slack] How freely it swings by the share of its way, 0 to 1; not at all, if not said.
 * @param {number[]} color Linear colour.
 */
export function ropeAlong(builder, points, { thick, detail = 0, slack = () => 0 }, color) {
  const sides = SIDES[detail],
    corners = [],
    triangles = [],
    last = points.length - 1;
  let up = [0, 1, 0];
  points.forEach((point, i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(last, i + 1)]],
      way = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    let side = cross(way, up);
    if (Math.hypot(...side) < 1e-4) side = cross(way, [0, 0, 1]);
    if (Math.hypot(...side) < 1e-4) side = cross(way, [1, 0, 0]);
    side = unit(side);
    up = cross(side, way);
    const tag = clothTag(CLOTH_HOLD.hung, 0, clamp(slack(i / last), 0, 1));
    for (let k = 0; k < sides; k++) {
      const turned = (k / sides) * TAU,
        [c, s] = [Math.cos(turned), Math.sin(turned)],
        n = [0, 1, 2].map(axis => side[axis] * c + up[axis] * s);
      corners.push([...point.map((value, axis) => value + (n[axis] * thick) / 2), ...n, (k + i) % 2 ? 1 - STRANDS : 1, tag]);
      if (!i) continue;
      const [p, q] = [(i - 1) * sides + k, (i - 1) * sides + ((k + 1) % sides)];
      triangles.push(p, q + sides, q, p, p + sides, q + sides);
    }
  });
  for (let k = 1; k < sides - 1; k++) triangles.push(0, k, k + 1, last * sides, last * sides + k + 1, last * sides + k);
  writeShared(builder, corners, triangles, color);
}

/**
 * A rope from its joint to another: `joins`, a joint of another part, or `to`, a place in its own frame; or one that lies `through` places. Joint: `hangs`, places along it, level,
 * x along the rope, each with how freely it swings there (`slack`).
 */
export const rope = definePart(
  'rope',
  {
    to: [null], // `[x, y, z]` metres, where it joins no other part
    through: [null], // or the places it lies along, `[x, y, z]` metres each, from its one end to its other
    sag: [null, 0, 40, 'm'], // how far its middle hangs under the straight line; a fifteenth of its length, if not said
    thick: [0.022, 0.001, 1, 'm'],
    cord: [HEMP],
    hangs: [0, 0, 400], // how many places to hang something from
    loose: [1, 0, 1.5], // how readily the wind takes it, 0 for a taut stay
  },
  (into, own) => {
    const { joins, through, thick, cord, hangs, loose, detail } = own;
    if (through) {
      within(into, 'cloth', own, builder => ropeAlong(builder, through, { thick, detail }, C(cord)));
      return { hangs: [] };
    }
    const frame = own.at ?? new Matrix4(),
      to = joins ? new Vector3().setFromMatrixPosition(joins.at).applyMatrix4(frame.clone().invert()).toArray() : own.to;
    if (!to) throw new Error("A rope runs to another part, `joins: 'mast.top'`, to a place, `to: [x, y, z]`, or `through` several");
    const long = Math.hypot(...to),
      sag = own.sag ?? long / 15,
      swings = share => 4 * share * (1 - share) * loose * Math.min(1, sag * 4),
      points = sagPoints([0, 0, 0], to, sag, clamp(Math.round((long * (sag ? 2.4 : 0.6)) / (1 + detail)), sag ? 4 : 1, 60));
    within(into, 'cloth', own, builder => ropeAlong(builder, points, { thick, detail, slack: swings }, C(cord)));
    const turn = Math.atan2(-to[2], to[0]);
    return {
      hangs: Array.from({ length: hangs }, (_, i) => {
        const share = (i + 0.5) / hangs,
          [x, y, z] = [lerp(0, to[0], share), lerp(0, to[1], share) - sag * 4 * share * (1 - share) - thick / 2, lerp(0, to[2], share)];
        return Object.assign(standAt(own, [x, y, z], (long / hangs) * 0.9, undefined, { turn }), { slack: swings(share) });
      }),
    };
  },
);

/** A rope hanging from its joint, its end cut, knotted or tied in a loop. Joint: `end`, upright, its foot. */
export const hangingRope = definePart(
  'hangingRope',
  {
    long: [2, 0.02, 200, 'm'],
    thick: [0.03, 0.001, 1, 'm'],
    end: ['cut'], // or 'knot', 'loop'
    loop: [0.3, 0.02, 10, 'm'], // across, where it ends in one
    stray: [0.04, 0, 2, 'm'], // how far out of the plumb line it hangs, as rope that was long coiled does
    lies: [0, 0, 30, 'm'], // how much of it lies on the ground under it
    cord: [HEMP],
    loose: [1, 0, 1.5],
  },
  (into, own) => {
    const { long, thick, end, loop, stray, lies, cord, loose, detail, seed } = own,
      chance = mulberry32(seed),
      turn = chance() * TAU,
      steps = clamp(Math.round((long * 3) / (1 + detail)), 2, 40),
      points = Array.from({ length: steps + 1 }, (_, i) => {
        const share = i / steps,
          out = stray * Math.sin(share * 5 + turn) * share;
        return [Math.sin(turn) * out, -long * share, Math.cos(turn) * out];
      }),
      foot = points[steps],
      color = C(cord);
    if (lies) for (let i = 1; i <= 12; i++) points.push([foot[0] + Math.sin(turn + i * 0.8) * lies * 0.05 * i * 0.6, foot[1] + thick / 2, foot[2] + Math.cos(turn + i * 0.8) * lies * 0.05 * i * 0.6]); // prettier-ignore
    within(into, 'cloth', own, builder => {
      const swings = drop => (lies ? 0 : loose * Math.min(1, drop * SWAYS * 0.5)),
        lay = (line, from, to) => ropeAlong(builder, line, { thick, detail, slack: share => swings(lerp(from, to, share)) }, color);
      lay(points, 0, long);
      if (end === 'loop') {
        const round = Array.from({ length: detail ? 9 : 17 }, (_, i) => {
          const a = (i / (detail ? 8 : 16)) * TAU;
          return [foot[0] + (Math.sin(a) * loop) / 2, foot[1] - loop * 0.62 * (1 - Math.cos(a)), foot[2]];
        });
        lay(round, long, long);
      }
      if (end !== 'cut' && detail < 2) {
        // the knot: turns of the rope round itself
        const turns = end === 'loop' ? 5 : 2;
        lay(
          Array.from({ length: turns * 6 + 1 }, (_, i) => [
            foot[0] + Math.sin((i / 6) * TAU) * thick * 0.85,
            foot[1] + (i / 6) * thick * 0.95,
            foot[2] + Math.cos((i / 6) * TAU) * thick * 0.85,
          ]),
          long,
          long,
        );
      }
    });
    return { end: standAt(own, end === 'loop' ? [foot[0], foot[1] - loop * 1.24, foot[2]] : foot) };
  },
);

/**
 * Rope wound in turns about the upright through its joint, each over the last: round a post, a tiller, an anchor's ring, or, as `knotted`, round
 * itself, a knot for hands and feet on a cable. Joint: `top`.
 */
export const ropeTurns = definePart(
  'ropeTurns',
  {
    wide: [0.2, 0.002, 6, 'm'], // across what it goes round
    deep: [null, 0.002, 6, 'm'], // the other way, where that is flat; as wide, if not said
    turns: [5, 0.5, 200],
    thick: [0.03, 0.001, 1, 'm'],
    rise: [null, 0, 2, 'm'], // from one turn to the next; as they lie side by side, if not said
    knotted: [0, 0, 1], // how far the turns cross over each other
    cord: [HEMP],
  },
  (into, own) => {
    const { wide, turns, thick, knotted, cord, detail } = own,
      rise = own.rise ?? thick * (0.96 - 0.4 * knotted),
      [x, z] = [(wide + thick) / 2, ((own.deep ?? wide) + thick) / 2],
      steps = Math.max(3, Math.round(turns * [14, 8, 5][detail])),
      points = Array.from({ length: steps + 1 }, (_, i) => {
        const a = (i / steps) * turns * TAU,
          over = knotted * thick * 0.6 * Math.cos(a / 2);
        return [Math.sin(a) * (x + over * 0.4), thick / 2 + (i / steps) * turns * rise + over, Math.cos(a) * (z + over * 0.4)];
      });
    within(into, 'cloth', own, builder => ropeAlong(builder, points, { thick, detail }, C(cord)));
    return { top: standAt(own, [0, turns * rise + thick, 0], wide, own.deep ?? wide) };
  },
);

/** Rope laid down in turns, one within another and over each other. Joint: `top`. */
export const ropeCoil = definePart(
  'ropeCoil',
  {
    wide: [0.6, 0.05, 8, 'm'],
    thick: [0.035, 0.002, 1, 'm'],
    layers: [3, 1, 40],
    turns: [4, 1, 40], // side by side in each layer
    tail: [0.5, 0, 10, 'm'], // how far its end trails off
    cord: [HEMP],
  },
  (into, own) => {
    const { wide, thick, layers, turns, tail, cord, detail, seed } = own,
      chance = mulberry32(seed),
      steps = [14, 9, 6][detail],
      points = [],
      out = wide / 2 - thick / 2,
      shown = detail > 1 ? 1 : turns;
    for (let layer = 0; layer < layers; layer++) {
      const [offX, offZ] = [(chance() - 0.5) * thick * 1.4, (chance() - 0.5) * thick * 1.4];
      for (let i = 0; i < shown * steps; i++) {
        const share = i / (shown * steps),
          inward = layer % 2 ? 1 - share : share,
          r = Math.max(thick, out - inward * (turns - 1) * thick * 1.02 - layer * thick * 0.12),
          a = (i / steps) * TAU;
        points.push([Math.sin(a) * r + offX, thick * (0.5 + layer * 0.9 + 0.08 * Math.sin(a * 2 + layer)), Math.cos(a) * r + offZ]);
      }
    }
    const end = points.at(-1),
      way = chance() * TAU;
    // it leaves the coil along the outermost turn, over the edge and down
    const from = Math.atan2(end[0], end[2]);
    for (let i = 1; i <= (tail && detail < 2 ? 10 : 0); i++) {
      const share = i / 10,
        far = Math.hypot(end[0], end[2]) + (share ** 1.4 * (out - Math.hypot(end[0], end[2]))) / 0.3,
        r = share < 0.3 ? Math.min(far, out + thick) : out + thick + ((share - 0.3) / 0.7) * tail,
        a = from + share * 1.5 + 0.12 * Math.sin(i * 1.7 + way);
      points.push([Math.sin(a) * r, Math.max(thick / 2, end[1] * (1 - Math.max(0, share - 0.15) * 4)), Math.cos(a) * r]);
    }
    within(into, 'cloth', own, builder => ropeAlong(builder, points, { thick, detail: Math.min(2, detail + 1) }, C(cord)));
    return { top: standAt(own, [0, thick * layers * 0.9, 0], wide, wide) };
  },
);

/**
 * A net hung by its upper edge along x, knotted in diamonds, sagging under its own weight, with floats along its head. Joints: `ends`, its two
 * upper corners.
 */
export const net = definePart(
  'net',
  {
    wide: [null, 0.1, 100, 'm'], // as wide as what it hangs on, if not said
    long: [1.6, 0.1, 100, 'm'],
    mesh: [0.13, 0.01, 4, 'm'], // one of its holes
    thick: [0.007, 0.0005, 0.4, 'm'],
    sag: [0.16, 0, 20, 'm'], // how far its foot hangs lower in the middle than at its ends
    held: [2, 1, 60], // between how many places its head is held at
    belly: [0.12, -20, 20, 'm'], // how far it bellies out
    floats: [0, 0, 200],
    weights: [0, 0, 200], // stones or leads along its foot
    cord: [0x8c7f66],
    float: [CORK],
    weight: [0.5, 0, 2], // how readily the wind takes it
  },
  (into, own) => {
    const { fits, long, thick, sag, held, belly, floats, weights, weight, detail, seed } = own,
      wide = own.wide ?? fits?.wide ?? 2.4,
      mesh = own.mesh * [1, 1.7, 3][detail],
      chance = mulberry32(seed),
      strays = unround(chance, 0.3, 2),
      columns = clamp(Math.round(wide / mesh), 3, 90),
      rows = clamp(Math.round((long / mesh) * 1.2), 2, 90),
      at = (u, v) => [
        (u - 0.5) * wide * (1 - 0.05 * Math.sin(v * Math.PI)),
        -long * v - sag * (0.35 * Math.abs(Math.sin(u * held * Math.PI)) * (1 - v) + v * Math.sin(u * Math.PI)),
        belly * Math.sin(v * 2.4) * (0.6 + 0.4 * Math.sin(u * held * Math.PI * 2 + 1)) * strays(u * 5 + v) +
          0.02 * Math.sin(u * 40 + v * 9),
      ],
      color = C(own.cord);
    within(into, 'cloth', own, builder => {
      const corners = [],
        triangles = [],
        cord = (a, b, across, tone) => {
          const [p, q] = [at(...a), at(...b)],
            side = unit([q[1] - p[1], p[0] - q[0], 0]).map(value => (value * across) / 2),
            first = corners.length;
          // flat, its two faces square to the net: by that the wind knows that all of it is one cloth
          for (const face of [1, -1])
            for (const [spot, [, v]] of [
              [p, a],
              [q, b],
            ])
              for (const edge of [1, -1])
                corners.push([
                  ...spot.map((value, axis) => value + side[axis] * edge),
                  ...[0, 0, face],
                  tone,
                  clothTag(CLOTH_HOLD.hung, v * long * weight, fits?.slack ?? 0),
                ]);
          triangles.push(...[0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6].map(corner => first + corner));
        };
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < columns; c++) {
          const from = [(c + (r % 2 ? 0.5 : 0)) / columns, r / rows];
          for (const step of [-0.5, 0.5]) {
            const to = [from[0] + step / columns, (r + 1) / rows];
            if (to[0] >= 0 && to[0] <= 1 && from[0] <= 1) cord(from, to, thick, 0.82 + 0.3 * chance());
          }
        }
      // its ropes: a stout one along its head and one along its foot
      for (const v of [0, 1]) for (let c = 0; c < columns; c++) cord([c / columns, v], [(c + 1) / columns, v], thick * 2.4, 0.9);
      writeShared(builder, corners, triangles, color);
      const bobs = (count, v, size, tone) => {
        for (let i = 0; i < count; i++) {
          const spot = at((i + 0.5) / count, v),
            tag = clothTag(CLOTH_HOLD.hung, 0, fits?.slack ?? 0);
          bob(builder, spot, size * (0.85 + 0.3 * chance()), dim(tone, 0.85 + 0.3 * chance()), tag);
        }
      };
      if (detail < 2) {
        bobs(floats, 0, Math.max(0.05, thick * 9), C(own.float));
        bobs(weights, 1, Math.max(0.04, thick * 7), C(LEAD));
      }
    });
    return { ends: [0, 1].map(u => standAt(own, at(u, 0))) };
  },
);

// A small round thing on a cord: eight faces, lit as a ball.
function bob(builder, [x, y, z], size, color, tag) {
  const ways = [
      [1, 0, 0],
      [0, 0, 1],
      [-1, 0, 0],
      [0, 0, -1],
      [0, 1, 0],
      [0, -1, 0],
    ],
    r = size / 2;
  writeShared(
    builder,
    ways.map(([a, b, c]) => [x + a * r, y + b * r, z + c * r, a, b, c, 1, tag]),
    [0, 1, 2, 3].flatMap(k => [k, 4, (k + 1) % 4, k, (k + 1) % 4, 5]),
    color,
  );
}

/** A net let fall in a heap, its cords over one another, floats among them. Joint: `top`. */
export const netHeap = definePart(
  'netHeap',
  {
    wide: [1.2, 0.1, 20, 'm'],
    deep: [null, 0.1, 20, 'm'], // three quarters of that, if not said
    high: [0.28, 0.02, 6, 'm'],
    thick: [0.012, 0.001, 0.4, 'm'],
    cords: [90, 4, 600], // how many lengths of it are seen
    floats: [7, 0, 100],
    cord: [0x8c7f66],
    float: [CORK],
  },
  (into, own) => {
    const { wide, high, thick, floats, detail, seed } = own,
      deep = own.deep ?? wide * 0.75,
      chance = mulberry32(seed),
      outline = unround(chance, 0.16, 2),
      color = C(own.cord),
      lumps = [chance() * 6, chance() * 6],
      up = (x, z) => {
        const out = Math.hypot((x * 2) / wide, (z * 2) / deep) / outline(Math.atan2(x, z));
        return (
          high * Math.max(0, 1 - out ** 2.2) * (0.74 + 0.26 * Math.sin((x * 9) / wide + lumps[0]) * Math.sin((z * 8) / deep + lumps[1]))
        );
      },
      sides = [18, 11, 8][detail],
      rings = [5, 3, 2][detail];
    within(into, 'cloth', own, builder => {
      ringed(
        builder,
        Array.from({ length: rings + 1 }, (_, r) =>
          Array.from({ length: sides }, (__, k) => {
            const a = (k / sides) * TAU,
              out = 1 - r / rings,
              reach = outline(a) * out,
              [x, z] = [(Math.sin(a) * reach * wide) / 2, (Math.cos(a) * reach * deep) / 2];
            return [x, Math.max(0, up(x, z) - thick * 0.5), z, lerp(0.5, 0.3, out)];
          }),
        ),
        color,
      );
      for (let i = 0; i < (detail > 1 ? own.cords / 4 : own.cords); i++) {
        const a = chance() * TAU,
          from = [(Math.sin(a) * wide * chance() ** 0.5) / 2, (Math.cos(a) * deep * chance() ** 0.5) / 2];
        let way = chance() * TAU;
        const line = Array.from({ length: detail ? 4 : 7 }, () => {
          way += (chance() - 0.5) * 1.6;
          from[0] += (Math.sin(way) * wide) / 13;
          from[1] += (Math.cos(way) * deep) / 13;
          // what would run off the heap turns back along its edge
          const round = Math.atan2(from[0] / wide, from[1] / deep),
            most = 0.49 * outline(round),
            out = Math.hypot(from[0] / wide, from[1] / deep);
          if (out > most) {
            from[0] *= most / out;
            from[1] *= most / out;
            way = round + Math.PI / 2;
          }
          return [from[0], up(...from) + thick * (0.3 + 0.5 * chance()), from[1]];
        });
        ropeAlong(builder, line, { thick, detail: 2 }, dim(color, 0.75 + 0.5 * chance()));
      }
      for (let i = 0; i < (detail > 1 ? 0 : floats); i++) {
        const a = chance() * TAU,
          out = 0.2 + 0.75 * chance(),
          [x, z] = [(Math.sin(a) * out * wide) / 2, (Math.cos(a) * out * deep) / 2];
        bob(builder, [x, up(x, z) + 0.03, z], 0.09, dim(C(own.float), 0.8 + 0.4 * chance()), 0);
      }
    });
    return { top: standAt(own, [0, high * 0.9, 0], wide * 0.5, deep * 0.5) };
  },
);

/** Guy ropes let go: so many lie out over the ground round the joint, from `inner` to `outer`, each its own way, some with the peg still on it. */
export const strayRopes = definePart(
  'strayRopes',
  {
    count: [5, 0, 60],
    inner: [1.4, 0, 40, 'm'],
    outer: [2.7, 0.05, 60, 'm'],
    thick: [0.018, 0.001, 0.5, 'm'],
    pegs: [0.6, 0, 1], // the share that still has its peg
    cord: [HEMP],
    wood: [0x6b5137],
  },
  (into, own) => {
    const { count, inner, outer, thick, pegs, cord, wood, detail, seed } = own,
      chance = mulberry32(seed);
    within(into, 'cloth', own, builder => {
      for (let i = 0; i < count; i++) {
        const turn = ((i + 0.7 * chance()) / count) * TAU,
          long = (outer - inner) * (0.7 + 0.5 * chance()),
          line = bentLine(chance, {
            long,
            steps: detail ? 3 : 9,
            curl: 2.2,
            from: [Math.sin(turn) * inner, 0, Math.cos(turn) * inner],
            yaw: turn,
          }),
          laid = line.map(([x, , z]) => [x, thick / 2, z]);
        ropeAlong(builder, laid, { thick, detail }, C(cord));
        if (chance() < pegs) {
          const [x, , z] = laid.at(-1),
            way = chance() * TAU;
          limb(builder, [[x - 0.03 * Math.sin(way), 0.018, z - 0.03 * Math.cos(way)], [x + 0.2 * Math.sin(way), 0.022, z + 0.2 * Math.cos(way)]], { thick: 0.032, tip: 0.35, sides: 4, chance }, C(wood)); // prettier-ignore
        }
      }
    });
    return {};
  },
);
