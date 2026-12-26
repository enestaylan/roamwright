/**
 * A person's hand as one skin (creature-field.js, creature-net.js): the palm with the balls of the thumb and of the little finger, the
 * knuckles, the cords over its back, its fingers with their joints, and the thumb. It is sculpted with its fingers held out a little apart, and
 * brought from there into any pose of figure-fingers.js, each point moved by the bones of the fingers it lies on.
 *
 * It lies in its arm's frame, in figure units, as figure-fingers.js has it: u toward the palm's side, v up the arm, z across the
 * palm from the little finger to the first.
 *
 * @level part
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { cross, dot, unit } from '../../math/numbers/vectors.js';
import { THUMB_WAY, alongFingers, chainOf } from './hand-bones.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { neighboursOf } from './cloth-drape.js';
import { creatureNet, latticeLines, settle } from '../bodies/creature-net.js';
import { cutMesh } from './cloth-cut.js';
import { PLAIN, careFor, chartPlace, chartRow, flushOf, ofKind, sharesOf } from './hand-places.js';
import { boneFrame, cordsOf, handSolid } from './hand-solid.js';
import { plainHand } from './hand-plain.js';
import { relax, turnEdges } from '../meshes/mesh-even.js';
import { thinMesh } from '../meshes/mesh-thin.js';

const ASIDE = 0.2, // a field stands on both sides of its middle plane: the hand is this far to one, and drawn there alone
  SPACING = 0.0021,
  // The hand is sculpted as it is most often seen, a little bent, so that its skin is turned least from there:
  SPLAY = [-0.17, -0.035, 0.09, 0.22], // how far apart its fingers are held (radians)
  CURL = [0.2, 0.28, 0.16], //           and how far each of their bones is bent on from the one before it
  STUB = -0.592; // where the wrist is cut

/**
 * The forms of a hand, by how closely it is seen: one a scene looks at closely, one of the few nearest in a crowd of people of today and one of
 * somebody near by, each thinned from the sculpted skin to so many triangles; and one of a crowd near by, whose people are many, one farther off (from 15 m on, where a finger is two dots broad on a screen of
 * 2160 lines) and one farther yet, each laid out along the joints (hand-plain.js).
 */
const FINENESS = {
  close: 6000,
  few: 3000,
  near: 1900,
  crowd: {
    palm: 12,
    heights: [-0.618, -0.642, -0.662, -0.684, -0.708, -0.73],
    sides: 6,
    stops: Array(4).fill([0, 0.9, 1.8, 2.5, 3]),
    thumb: [0, 0.95, 1.9, 2.6, 3],
  },
  far: {
    palm: 6,
    heights: [-0.622, -0.668, -0.722],
    sides: 3,
    stops: [
      [0, 3],
      [0, 3],
      [0, 1.4, 3],
      [0, 1.4, 3],
    ],
    thumb: [0, 3],
  },
  light: {
    palm: 6,
    heights: [-0.622, -0.668, -0.722],
    sides: 3,
    stops: Array(4).fill([0, 3]),
    thumb: [0, 3],
  },
};

const NAIL = { rows: 5, cols: 7, off: 0.0007 }; // points along and across a nail's plate, and how far it lies off the skin

// The chains of a hand as sculpted: each bone's way, and the joints from the root out.
function sculpted(hand) {
  const ways = [];
  for (let f = 0; f < hand.fingers; f++) {
    const splay = alongFingers(SPLAY, hand.place[f]);
    let curl = 0;
    for (let i = 0; i < hand.each; i++) {
      curl += (CURL[Math.min(i, 2)] * 3) / hand.each;
      const down = -Math.cos(curl);
      ways.push(unit([Math.sin(curl), down * Math.cos(splay), down * Math.sin(splay)]));
    }
  }
  for (const way of [...THUMB_WAY, hand.foldWay]) ways.push(unit(way));
  return ways;
}
function jointsAlong(hand, ways) {
  return Array.from({ length: hand.fingers + 1 }, (_, c) => {
    const { first, bones } = chainOf(hand, c),
      joints = [[...hand.root[c]]];
    for (let i = 0; i < bones; i++) joints.push(joints[i].map((v, k) => v + ways[first + i][k] * hand.length[first + i]));
    return { first, joints };
  });
}

function* drawn(field) {
  const { box } = field,
    even = () => SPACING,
    room = SPACING * 2.5,
    net = yield* creatureNet(field, {
      x: latticeLines(box[0] - room, box[1] + room, even),
      y: latticeLines(box[2] - room, box[3] + room, even),
      z: latticeLines(box[4] - room, box[5] + room, even),
    }),
    fine = () => SPACING * 0.3;
  net.normal = new Float64Array(net.position.length);
  yield* settle(field, net, SPACING, fine);
  for (let i = 0; i < 3; i++) {
    turnEdges(net.position, net.index);
    relax(net.position, net.normal, net.index, net.middle);
    yield* settle(field, net, SPACING, fine);
  }
  return net;
}

// The hand's points with their places in the chart, those along the line between palm and back given twice: once for each side.
function charted({ at, normal, index }, hand, chains) {
  const places = Array.from({ length: at.length / 3 }, (_, i) =>
      chartPlace([at[i * 3], at[i * 3 + 1], at[i * 3 + 2]], normal[i * 3], hand, chains),
    ),
    numbers = new Map(),
    out = { at: [], normal: [], index: new Uint32Array(index.length), chart: [] };
  for (let t = 0; t < index.length; t += 3) {
    const back = places[index[t]].back + places[index[t + 1]].back + places[index[t + 2]].back > 0 ? 1 : 0;
    for (let k = t; k < t + 3; k++) {
      const i = index[k],
        key = i * 2 + back;
      let number = numbers.get(key);
      if (number === undefined) {
        numbers.set(key, (number = out.chart.length / 3));
        for (let n = 0; n < 3; n++) {
          out.at.push(at[i * 3 + n]);
          out.normal.push(normal[i * 3 + n]);
        }
        out.chart.push(back ? places[i].backs : places[i].palm, places[i].low, back);
      }
      out.index[k] = number;
    }
  }
  return { at: Float64Array.from(out.at), normal: Float64Array.from(out.normal), index: out.index, chart: Float32Array.from(out.chart) };
}

// The way out of the hand at each of its points, from its form and not from its triangles: they are few, and its skin is smooth.
function waysOut(field, at, index) {
  const normal = new Float64Array(at.length),
    step = SPACING * 0.75; // a form finer than its triangles would only crumple it
  for (let i = 0; i < at.length; i += 3) {
    const [x, y, z] = [at[i], at[i + 1], at[i + 2]];
    normal.set(
      unit([
        field.at(x + step, y, z) - field.at(x - step, y, z),
        field.at(x, y + step, z) - field.at(x, y - step, z),
        field.at(x, y, z + step) - field.at(x, y, z - step),
      ]),
      i,
    );
  }
  // made even with those about it: where one of its solids gives way to another the form has a slope of its own at every point
  const { begin, next } = neighboursOf(index, at.length / 3),
    eased = new Float64Array(at.length);
  for (let i = 0; i < at.length / 3; i++) {
    const sum = [0, 1, 2].map(k => normal[i * 3 + k] * 2);
    for (let n = begin[i]; n < begin[i + 1]; n++) {
      const j = next[n] * 3,
        near = 1 / (1 + (Math.hypot(at[i * 3] - at[j], at[i * 3 + 1] - at[j + 1], at[i * 3 + 2] - at[j + 2]) / SPACING) ** 2);
      for (let k = 0; k < 3; k++) sum[k] += normal[j + k] * near;
    }
    eased.set(unit(sum), i * 3);
  }
  return eased;
}

// A nail for a hand whose lines are not drawn from the chart: a small plate laid on the back of a finger's end, `thick` times as broad as the
// chart's row says.
function nailOn(field, { first, joints, frames }, { joints: along, nail: [half, long] }, thick) {
  const { way, back, across } = frames[frames.length - 1],
    tip = joints[joints.length - 1],
    whole = along[along.length - 1],
    at = [],
    normal = [],
    index = [];
  for (let row = 0; row < NAIL.rows; row++)
    for (let col = 0; col < NAIL.cols; col++) {
      const side = (col / (NAIL.cols - 1)) * 2 - 1,
        down = row / (NAIL.rows - 1),
        from = lerp(whole - long - 0.6 + 1.6 * side * side, whole - 1.3 - 1.8 * side * side, down) - whole,
        foot = tip.map((v, k) => v + (way[k] * from - across[k] * side * half * thick * 0.92) * 0.001);
      let [within, out] = [0, 0.014];
      for (let n = 0; n < 12; n++) {
        const mid = (within + out) / 2;
        if (field.at(foot[0] + back[0] * mid + ASIDE, foot[1] + back[1] * mid, foot[2] + back[2] * mid) < 0) within = mid;
        else out = mid;
      }
      at.push(...foot.map((v, k) => v + back[k] * (within + NAIL.off)));
      normal.push(...unit(back.map((v, k) => v - across[k] * side * 0.55 + way[k] * 0.25 * down)));
      if (row && col) {
        const i = row * NAIL.cols + col;
        index.push(i - NAIL.cols - 1, i - 1, i - NAIL.cols, i - NAIL.cols, i - 1, i);
      }
    }
  // facing out, whichever way its rows run
  const [a, b, c] = [0, 1, 2].map(k => at.slice(index[k] * 3, index[k] * 3 + 3)),
    faces = cross(
      b.map((v, k) => v - a[k]),
      c.map((v, k) => v - a[k]),
    );
  if (dot(faces, back) < 0) for (let t = 0; t < index.length; t += 3) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]];
  return { at, normal, index, bone: first + joints.length - 2 };
}

// The sculpted hand's points in a hand of a kind, kept for the next of that kind.
function restOf(hand, of, kind) {
  const key = `${Math.round(kind.broad * 50)} ${Math.round(kind.bony * 10)}`;
  let at = hand.kinds.get(key);
  if (at) return at;
  const form = { ...kind, cords: hand.chart && cordsOf(of) };
  at = hand.at.slice();
  for (let i = 0; i < at.length; i += 3) at.set(ofKind([at[i], at[i + 1], at[i + 2]], hand.normal[i], of, hand.chains, form), i);
  hand.kinds.set(key, at);
  return at;
}

// The plain hand, where the sculpted ones stand: to one side of the field's middle plane.
function laidOut(field, hand, chains, form) {
  const stops = [...hand.place.map(place => form.stops[Math.round(place)]), form.thumb],
    { position, index } = plainHand(([u, v, z]) => field.at(u + ASIDE, v, z), chains, { ...form, stops });
  return { position: position.map((v, i) => (i % 3 ? v : v + ASIDE)), index };
}

const SCULPTED = new WeakMap(); // by the hand: its form at each fineness, and its skin before it is thinned
/**
 * A hand sculpted: made once for each fineness.
 * @param {object} of - Its fingers and their bones (motion/people/figure-fingers.js, handOf).
 * @param {keyof typeof FINENESS} fineness
 * @returns {{ at: Float64Array, normal: Float64Array, index: Uint32Array, shares: number[][], chains: object[], ways: number[][] }} `at` in the arm's frame.
 */
function sculptedHand(of, fineness = 'close') {
  if (!SCULPTED.has(of)) SCULPTED.set(of, {});
  const made = SCULPTED.get(of);
  let hand = made[fineness];
  if (!hand) {
    const ways = sculpted(of),
      chains = jointsAlong(of, ways);
    for (const chain of chains)
      chain.frames = chain.joints.slice(1).map((_, i) => boneFrame(ways[chain.first + i], chain.first === of.thumb));
    const field = handSolid(of, chains, ASIDE);
    if (!made.net) {
      made.net = atOnce(drawn(field));
      made.net.care = Float32Array.from({ length: made.net.position.length / 3 }, (_, i) =>
        careFor([made.net.position[i * 3] - ASIDE, made.net.position[i * 3 + 1], made.net.position[i * 3 + 2]], of, chains),
      );
    }
    const { net } = made,
      { position, index } = FINENESS[fineness].palm
        ? laidOut(field, of, chains, FINENESS[fineness])
        : atOnce(thinMesh(net.position, net.index, FINENESS[fineness], { care: net.care })),
      // the wrist's end is left open, inside a sleeve or a cuff
      cut = cutMesh(
        { at: Float64Array.from(position, (v, i) => (i % 3 ? v : v - ASIDE)), normal: waysOut(field, position, index), index },
        (u, v) => STUB - v,
      ),
      mesh = fineness === 'close' || fineness === 'few' ? charted(cut, of, chains) : { ...cut, chart: null },
      nails = fineness === 'near' ? chains.map((chain, c) => nailOn(field, chain, chartRow(of, c), c < of.fingers ? of.thick : 1)) : [],
      flush = Float32Array.from({ length: mesh.at.length / 3 }, (_, i) =>
        flushOf([mesh.at[i * 3], mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]], mesh.normal[i * 3], of, chains),
      ),
      shares = Array.from({ length: mesh.at.length / 3 }, (_, i) =>
        sharesOf([mesh.at[i * 3], mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]], of, chains),
      );
    made[fineness] = hand = { ...mesh, shares, flush, nails, chains, ways, kinds: new Map() };
  }
  return hand;
}

// The turn that takes a bone from the way it was sculpted to the way it lies in a pose, as nine numbers in rows.
function turn(from, to, thumb) {
  const across = way => {
    const z = thumb ? null : unit([0 - way[0] * way[2], 0 - way[1] * way[2], 1 - way[2] * way[2]]);
    return z;
  };
  if (!thumb) {
    const [z0, z1] = [across(from), across(to)],
      [n0, n1] = [cross(from, z0), cross(to, z1)];
    return [0, 1, 2].flatMap(r => [0, 1, 2].map(c => to[r] * from[c] + z1[r] * z0[c] + n1[r] * n0[c]));
  }
  // a thumb turns the shortest way
  const v = cross(from, to),
    c = dot(from, to),
    k = 1 / (1 + Math.max(-0.95, c));
  return [
    [v[0] * v[0] * k + c, v[0] * v[1] * k - v[2], v[0] * v[2] * k + v[1]],
    [v[1] * v[0] * k + v[2], v[1] * v[1] * k + c, v[1] * v[2] * k - v[0]],
    [v[2] * v[0] * k - v[1], v[2] * v[1] * k + v[0], v[2] * v[2] * k + c],
  ].flat();
}

/**
 * A sculpted hand brought into a pose.
 * @param {object} of - The hand: its fingers and their bones (motion/people/figure-fingers.js, handOf).
 * @param {{ way: Float32Array }} pose - One of figure-fingers.js's.
 * @param {keyof typeof FINENESS} [fineness]
 * @param {import('./hand-places.js').HandKind} [kind]
 * @returns {{ at: Float64Array, normal: Float64Array, index: Uint32Array, shares: number[][], rest: Float64Array, nails: object[] }} `rest`, where each
 *   point was as sculpted; `nails`, of a near hand, each `{ at, normal, index, bone }`.
 */
function posedHand(of, pose, fineness = 'close', kind = PLAIN) {
  const hand = sculptedHand(of, fineness),
    rest = restOf(hand, of, kind),
    ways = Array.from({ length: of.count }, (_, k) => unit([pose.way[k * 3], pose.way[k * 3 + 1], pose.way[k * 3 + 2]])),
    target = jointsAlong(of, ways),
    moves = [];
  hand.chains.forEach(({ first, joints: from }, c) => {
    for (let i = 0; i + 1 < from.length; i++)
      moves[first + i] = { turn: turn(hand.ways[first + i], ways[first + i], c === of.fingers), from: from[i], to: target[c].joints[i] };
  });
  moves[of.fold] = { turn: turn(hand.ways[of.fold], ways[of.fold], true), from: of.root[of.fingers + 1], to: of.root[of.fingers + 1] };
  const place = (p, shares, turnOnly = false) => {
      const out = [0, 0, 0];
      for (let n = 0; n < shares.length; n += 2) {
        const w = shares[n + 1];
        if (shares[n] < 0) {
          for (let k = 0; k < 3; k++) out[k] += p[k] * w;
          continue;
        }
        const { turn: m, from, to } = moves[shares[n]],
          [x, y, z] = turnOnly ? p : [p[0] - from[0], p[1] - from[1], p[2] - from[2]];
        for (let k = 0; k < 3; k++) out[k] += (m[k * 3] * x + m[k * 3 + 1] * y + m[k * 3 + 2] * z + (turnOnly ? 0 : to[k])) * w;
      }
      return out;
    },
    at = new Float64Array(hand.at.length),
    normal = new Float64Array(hand.at.length);
  for (let i = 0; i < hand.shares.length; i++) {
    at.set(place(rest.subarray(i * 3, i * 3 + 3), hand.shares[i]), i * 3);
    normal.set(unit(place(hand.normal.subarray(i * 3, i * 3 + 3), hand.shares[i], true)), i * 3);
  }
  const nails = hand.nails.map(({ at: flat, normal: out, index, bone }) => {
    const put = (list, turnOnly) => {
      const moved = new Float64Array(list.length);
      for (let i = 0; i < list.length; i += 3) moved.set(place(list.slice(i, i + 3), [bone, 1], turnOnly), i);
      return moved;
    };
    return { at: put(flat, false), normal: put(out, true), index, bone };
  });
  return {
    at,
    normal,
    index: hand.index,
    shares: hand.shares,
    rest: hand.at,
    facing: hand.normal,
    chart: hand.chart,
    flush: hand.flush,
    nails,
  };
}

export { FINENESS, posedHand, sculptedHand };
