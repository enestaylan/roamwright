/**
 * Plaits: three strands of cloth, straw or hair laid over one another, hung from one place to another or laid along a line, and what is wound
 * round a post, a trunk or a column, plaited or plain. The wind takes what is slack of a plait, as it does rope.
 *
 * ```js
 * import { bole } from 'roamwright/geometry/props/growth-parts.js';
 * import { plait, wrap } from 'roamwright/geometry/props/plait-parts.js';
 *
 * const { foot } = bole(into, { high: 1.4, thick: 0.4, flare: 0, narrows: 1 });
 * const { round } = wrap(into, { at: foot.at, up: 0.9, wide: 0.42, turns: 3 });
 * plait(into, { at: round.at, to: [3, 0.2, 0], sag: 0.4, cloth: 0x3f5a6a });
 * ```
 *
 * @level part
 * @need a plait, a garland or a braided chain, and a band wound round a post or a tree
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { definePart } from '../builder/assemble.js';
import { sagPoints } from '../cloth/banner-line.js';
import { CLOTH_HOLD, clothTag } from '../cloth/cloth-tags.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { ropeAlong } from './rope-parts.js';
import { writeShared } from './shared-corners.js';

const DYED = 0x7a3f30,
  CROSSING = [0.62, 1.1, 2.8], // how many of its own breadths lie between one crossing of its strands and the next: near, middle, far
  SHADE = 0.3, // how much darker the strand below is than the one over it
  WANDERS = 0.17; // how far the ridge runs from side to side, as a share of its breadth

/**
 * Writes a plait along a line of points, its strands crossing at each of them, both ends closed.
 *
 * @param {import('../builder/builder.js').GB} builder The builder it goes into.
 * @param {number[][]} points `[x, y, z]` metres, a crossing apart ({@link crossings}).
 * @param {object} shape
 * @param {number} shape.wide Metres across its flat.
 * @param {number} shape.thick Metres through it.
 * @param {(share: number) => number} [shape.slack] How freely it swings by the share of its way, 0 to 1; not at all, if not said.
 * @param {(i: number) => number[]} [shape.face] Which way its flat looks at a point; up, and square to its way, if not said.
 * @param {number[] | number[][]} color Linear colour, or a list of them for strands of several.
 */
export function plaitAlong(builder, points, { wide, thick, slack = () => 0, face = () => [0, 1, 0] }, color) {
  const corners = [],
    triangles = [],
    last = points.length - 1,
    strands = typeof color[0] === 'number' ? null : color,
    // each strand comes over from one edge to the other as the next goes under it
    dyed = (strand, tone) => (strands ? dim(strands[strand % strands.length], tone) : tone);
  points.forEach((point, i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(last, i + 1)]],
      way = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    let side = cross(way, face(i));
    if (Math.hypot(...side) < 1e-3) side = cross(way, [0, 0, 1]);
    side = unit(side);
    const out = cross(side, way),
      over = i % 2 ? 1 : -1,
      tag = clothTag(CLOTH_HOLD.hung, 0, clamp(slack(i / last), 0, 1)),
      // its two edges, and the ridge of the strand that lies on top, to one side and then to the other
      put = (across, up, tone) => {
        const n = unit([0, 1, 2].map(k => side[k] * across * 1.4 + out[k] * up));
        corners.push([...point.map((value, k) => value + side[k] * across * wide + (out[k] * up * thick) / 2), ...n, tone, tag]);
      };
    put(0.5, 0, dyed(i, over > 0 ? 1 : 1 - SHADE));
    put(over * WANDERS, 1, dyed(i + 1, 1));
    put(-0.5, 0, dyed(i + 2, over > 0 ? 1 - SHADE : 1));
    put(over * WANDERS, -1, dyed(i + 1, 1 - SHADE));
    if (!i) return;
    for (let k = 0; k < 4; k++) {
      const [p, q] = [(i - 1) * 4 + k, (i - 1) * 4 + ((k + 1) % 4)];
      triangles.push(p, q + 4, q, p, p + 4, q + 4);
    }
  });
  const end = last * 4;
  triangles.push(0, 1, 2, 0, 2, 3, end, end + 2, end + 1, end, end + 3, end + 2);
  writeShared(builder, corners, triangles, strands ? strands[0] : color);
}

const dyes = cloth => (Array.isArray(cloth) ? cloth.map(each => C(each)) : C(cloth));

/**
 * How many crossings a plait of a length has.
 *
 * @param {number} long Metres.
 * @param {number} wide Metres across it.
 * @param {number} [detail=0] 0 near, 1 in the middle, 2 far.
 * @returns {number} At least two.
 */
export const crossings = (long, wide, detail = 0) => clamp(Math.round(long / (wide * CROSSING[detail])), 2, 900);

// The same line, its points as many and as far from one another as asked.
function evened(points, count) {
  const way = [0];
  for (let i = 1; i < points.length; i++) way.push(way[i - 1] + Math.hypot(...points[i].map((value, k) => value - points[i - 1][k])));
  let from = 0;
  return Array.from({ length: count + 1 }, (_, i) => {
    const along = (way.at(-1) * i) / count;
    while (from < way.length - 2 && way[from + 1] < along) from++;
    const share = clamp((along - way[from]) / (way[from + 1] - way[from] || 1), 0, 1);
    return points[from].map((value, k) => lerp(value, points[from + 1][k], share));
  });
}
const lengthOf = points => points.slice(1).reduce((sum, point, i) => sum + Math.hypot(...point.map((value, k) => value - points[i][k])), 0);

/**
 * A plait from its joint to another: `joins`, a joint of another part, or `to`, a place in its own frame; or laid `through` places, down a post
 * and over the ground. Joint: `hangs`, places along one that hangs, x along it, each with how freely it swings there (`slack`).
 */
export const plait = definePart(
  'plait',
  {
    to: [null], // `[x, y, z]` metres, where it joins no other part
    through: [null], // `[[x, y, z], ...]` metres: it lies along these in place of hanging
    sag: [null, 0, 40, 'm'], // how far its middle hangs under the straight line; a twelfth of its length, if not said
    broad: [0.1, 0.005, 4, 'm'],
    thick: [null, 0.002, 2, 'm'], // under half its breadth, if not said
    cloth: [DYED], // a colour, or a list of them for its strands
    hangs: [0, 0, 400],
    loose: [0.7, 0, 1.5], // how readily the wind takes it
  },
  (into, own) => {
    const { joins, through, broad, cloth, hangs, loose, detail } = own,
      frame = own.at ?? new Matrix4(),
      thick = own.thick ?? broad * 0.42,
      to = joins ? new Vector3().setFromMatrixPosition(joins.at).applyMatrix4(frame.clone().invert()).toArray() : own.to;
    if (!to && !through)
      throw new Error("A plait runs to another part, `joins: 'post.top'`, to a place, `to: [x, y, z]`, or `through` places");
    if (through) {
      const laid = evened(through, crossings(lengthOf(through), broad, detail));
      within(into, 'cloth', own, builder => plaitAlong(builder, laid, { wide: broad, thick }, dyes(cloth)));
      return { hangs: [] };
    }
    const long = Math.hypot(...to),
      sag = own.sag ?? long / 12,
      swings = share => 4 * share * (1 - share) * loose * Math.min(1, sag * 3),
      points = sagPoints([0, 0, 0], to, sag, crossings(long + (sag * sag * 2.7) / Math.max(long, 0.01), broad, detail)),
      turn = Math.atan2(-to[2], to[0]);
    within(into, 'cloth', own, builder => plaitAlong(builder, points, { wide: broad, thick, slack: swings }, dyes(cloth)));
    return {
      hangs: Array.from({ length: hangs }, (_, i) => {
        const share = (i + 0.5) / hangs,
          [x, y, z] = [to[0] * share, to[1] * share - sag * 4 * share * (1 - share) - thick / 2, to[2] * share];
        return Object.assign(standAt(own, [x, y, z], (long / hangs) * 0.9, undefined, { turn }), { slack: swings(share) });
      }),
    };
  },
);

/**
 * A band wound round something upright, a post, a trunk or a column, over its joint: plaited, or `plaited: false` for rope. Joints: `round`, the
 * front of its first turn; `ends`, where its loose ends hang from, their fronts straight out.
 */
export const wrap = definePart(
  'wrap',
  {
    wide: [null, 0.01, 60, 'm'], // across what it is wound round there; as its joint says, if not said
    up: [0, -40, 200, 'm'], // how far over its joint
    turns: [1, 1, 200],
    rise: [null, 0, 10, 'm'], // from one turn to the next; as broad as the band is, if not said
    narrows: [0, -1, 1], // how much thinner that is for each metre up from the joint, a share
    broad: [0.09, 0.002, 4, 'm'],
    thick: [null, 0.002, 2, 'm'],
    slips: [0.25, 0, 3], // how far out of the level it was drawn, in its own breadths
    tails: [0, 0, 12], // loose ends that hang from its knot
    tail: [0.3, 0, 20, 'm'], // the longest of them; 0, there is only the place for something else
    spreads: [null, 0, 6.3, 'radians'], // how far round the ends are from one another in all; side by side at the front, if not said
    plaited: [true],
    cloth: [DYED], // a colour, or a list of them for the strands of a plait
  },
  (into, own) => {
    const { fits, up, turns, narrows, broad, slips, tails, tail, spreads, plaited, cloth, detail, seed } = own,
      chance = mulberry32(seed),
      radius = ((own.wide ?? fits?.wide ?? 0.2) / 2) * (1 - narrows * up),
      thick = own.thick ?? broad * (plaited ? 0.42 : 1),
      rise = own.rise ?? broad * 1.02,
      steps = Math.max(plaited ? 8 : [16, 11, 8][detail], plaited ? crossings(TAU * radius, broad, detail) : 0),
      phase = chance() * TAU,
      color = plaited ? dyes(cloth) : C([cloth].flat()[0]),
      // round from the front, up a turn at a time
      turned = Array.from({ length: Math.round(steps * turns) + 1 }, (_, i) => (i / steps) * TAU),
      out = a => radius * (1 - (turns > 1 ? (narrows * rise * a) / TAU : 0)) + thick * 0.4,
      heightAt = a => up + ((turns > 1 ? a : 0) / TAU) * rise + Math.sin(a + phase) * slips * broad * 0.5,
      points = turned.map(a => [Math.sin(a) * out(a), heightAt(a), Math.cos(a) * out(a)]),
      apart = spreads === null ? Math.min(0.5, (broad * 0.8) / radius) : spreads / Math.max(1, spreads > 6 ? tails : tails - 1),
      ends = Array.from({ length: tails }, (_, i) => {
        const a = (i - (tails - 1) / 2) * apart;
        return { a, place: [Math.sin(a) * (radius + thick), up, Math.cos(a) * (radius + thick)] };
      });
    within(into, 'cloth', own, builder => {
      if (plaited) plaitAlong(builder, points, { wide: broad, thick, face: i => [Math.sin(turned[i]), 0, Math.cos(turned[i])] }, color);
      else ropeAlong(builder, points, { thick: broad, detail }, color);
      for (const { a, place } of tail ? ends : []) {
        const long = tail * (0.6 + 0.4 * chance()),
          strays = (chance() - 0.5) * long * 0.3,
          [sin, cos] = [Math.sin(a), Math.cos(a)],
          line = [0, 0.5, 1].map(share => [
            place[0] + cos * strays * share + sin * thick * share * 0.4,
            place[1] - long * share,
            place[2] - sin * strays * share + cos * thick * share * 0.4,
          ]),
          slack = share => share * long * 0.5;
        if (!plaited) ropeAlong(builder, line, { thick: broad, detail, slack }, color);
        else
          plaitAlong(
            builder,
            evened(line, crossings(long, broad, detail)),
            { wide: broad * 0.8, thick, face: () => [sin, 0, cos], slack },
            color,
          );
      }
    });
    return {
      round: standAt(own, [0, up, radius + thick]),
      ends: ends.map(({ a, place }) => standAt(own, place, undefined, undefined, { turn: a })),
    };
  },
);
