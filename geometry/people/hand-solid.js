/**
 * The form of a person's hand as one field of distances, by measure: the wrist, the palm with the balls of the thumb and of the little
 * finger, the pads under the fingers and the hollow between them, the skin between thumb and first finger, and five fingers, each with
 * its own breadth, back and belly from the knuckle to the tip. hand-form.js draws a skin over it.
 *
 * It lies in its arm's frame, in figure units, as motion/people/figure-fingers.js has it: u toward the palm's side, v up the arm, z across the
 * palm from the little finger to the first.
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { cross, dot, unit } from '../../math/numbers/vectors.js';
import { FINGER_FLESH, THUMB_FLESH, alongFingers } from './hand-bones.js';

// Metres. The palm, from the wrist down: how high, half its breadth and where its middle is across, its back and its belly (u), how round
// its edges are (2: an ellipse), and how much its sides lie forward of its middle (the arc of the knuckles).
const PALM = [
    [-0.57, 0.027, 0, -0.0198, 0.0192, 2.1, 0],
    [-0.6, 0.0268, 0, -0.0188, 0.018, 2.1, 0],
    [-0.625, 0.0256, 0, -0.0172, 0.0164, 2.1, 0],
    [-0.642, 0.0262, 0.0005, -0.0156, 0.0152, 2.15, 0.0005],
    [-0.66, 0.0302, 0.001, -0.0126, 0.0138, 2.3, 0.0018],
    [-0.68, 0.0358, 0.0012, -0.01, 0.0132, 2.4, 0.0032],
    [-0.7, 0.0388, 0.0012, -0.0078, 0.0132, 2.4, 0.004],
    [-0.716, 0.0397, 0.0014, -0.006, 0.013, 2.4, 0.0042],
    [-0.7285, 0.0388, 0.0016, -0.0036, 0.0124, 2.3, 0.0038],
    [-0.7375, 0.0368, 0.0016, -0.0016, 0.0104, 2.1, 0.0034],
  ],
  WEB = 0.007, // how far its end is rounded over, between the fingers' roots,
  WEB_HIGHER = 0.011, //   and how much sooner it ends beside the little finger
  TIP = 2.5, // from where on its end is rounded
  THUMB_TIP = 2.48,
  THUMB_BACK = [-0.62, 0, 0.78], // the way the thumb's back faces
  // spindles under the palm's skin, by the points they run through with their thickness, and how far each melts into the rest
  PADS = [
    {
      points: [
        [0.0078, -0.652, 0.0125, 0.0108],
        [0.0118, -0.667, 0.0235, 0.0152],
        [0.0185, -0.687, 0.0365, 0.0118],
      ],
      melts: 0.022,
    }, // the ball of the thumb
    {
      points: [
        [0.0074, -0.655, -0.0165, 0.0106],
        [0.0092, -0.672, -0.0262, 0.0136],
        [0.0068, -0.7, -0.031, 0.0105],
      ],
      melts: 0.012,
    }, // the pad under the little finger
    {
      points: [
        [0.0078, -0.731, 0.0325, 0.0072],
        [0.0085, -0.7345, 0.0105, 0.0074],
        [0.0085, -0.731, -0.0105, 0.0072],
        [0.0092, -0.722, -0.0295, 0.0066],
      ],
      melts: 0.009,
    }, // the pads under the fingers' roots
    {
      points: [
        [0.0045, -0.668, 0.026, 0.0105],
        [0.0068, -0.686, 0.0385, 0.0082],
        [0.0105, -0.697, 0.0445, 0.0048],
      ],
      melts: 0.012,
    }, // the skin between the thumb and the first finger
    { points: [[-0.0085, -0.613, -0.0165, 0.0098]], melts: 0.012 }, // the end of the forearm's bone on the little finger's side
  ],
  HOLLOW = { at: [-0.69, 0.0005], wide: [0.024, 0.016], deep: 0.003 }, // the hollow of the palm: down and across
  // on the back: the cords that run to the knuckles, by their two ends, how high and how broad; and the hollow between thumb and first finger
  CORDS = [
    [-0.648, 0.006, -0.712, 0.0318],
    [-0.646, 0.003, -0.716, 0.011],
    [-0.646, 0, -0.711, -0.0102],
    [-0.65, -0.004, -0.704, -0.0296],
  ],
  CORD = { high: 0.0007, half: 0.0032 },
  DIP = { at: [-0.688, 0.032], wide: [0.017, 0.0075], deep: 0.0018 },
  MELTS = 0.0075, // how far a finger's root melts into the palm
  THUMB_MELTS = 0.011,
  STEP = 0.0005, // between two rows of a finger's table
  ROUNDED = 0.006, // how far to either side of a joint a finger's line bends,
  BENDS_BY = 4, //    and in how many pieces
  FAR = 0.03, // from where on a finger is only known to be far,
  THICKEST = 0.012, // and how thick it is at most
  IN_PALM = 0.022; // how far back into the palm a finger's form goes

const melted = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

// A value of a table's column at a place of its first one, along a curve through its rows.
function along(rows, at, column) {
  let row = 0;
  while (row < rows.length - 2 && at > rows[row + 1][0]) row++;
  const [before, after] = [rows[row], rows[row + 1]],
    wide = after[0] - before[0],
    t = clamp((at - before[0]) / wide, 0, 1),
    slope = k => {
      const [low, high] = [rows[Math.max(0, k - 1)], rows[Math.min(rows.length - 1, k + 1)]];
      return ((high[column] - low[column]) / (high[0] - low[0])) * wide;
    },
    [square, cube] = [t * t, t * t * t];
  return (
    before[column] * (2 * cube - 3 * square + 1) +
    slope(row) * (cube - 2 * square + t) +
    after[column] * (3 * square - 2 * cube) +
    slope(row + 1) * (cube - square)
  );
}

/**
 * The frame of each bone of a finger as it lies: along it, the way its back faces, and across.
 * @param {number[]} way - The way the bone runs, of unit length.
 * @param {boolean} thumb
 * @returns {{ way: number[], back: number[], across: number[] }}
 */
function boneFrame(way, thumb) {
  const faces = thumb ? THUMB_BACK : [-1, 0, 0],
    d = dot(faces, way),
    back = unit(faces.map((v, k) => v - way[k] * d));
  return { way, back, across: cross(way, back) };
}

// A finger's bones as a line that bends round at each joint instead of breaking there: places with how far along each is and the way its
// back faces.
function bentLine(joints, begins, frames) {
  const nodes = [{ at: joints[0], on: 0, back: frames[0].back }];
  for (let i = 1; i + 1 < joints.length; i++) {
    const [before, after] = [frames[i - 1], frames[i]];
    for (let k = 0; k <= BENDS_BY; k++) {
      const t = k / BENDS_BY,
        off = (1 - t) ** 2, // from a little before the joint to a little beyond it, along a parabola
        beyond = t * t;
      nodes.push({
        at: joints[i].map((v, n) => v + ROUNDED * (beyond * after.way[n] - off * before.way[n])),
        on: begins[i] + ROUNDED * (2 * t - 1),
        back: unit(before.back.map((v, n) => v + (after.back[n] - v) * t)),
      });
    }
  }
  nodes.push({ at: joints[joints.length - 1], on: begins[joints.length - 1], back: frames[frames.length - 1].back });
  return nodes;
}

// One finger's distance function, from its joints: a table of its breadth, back and belly by how far along it is.
function fingerSolid(joints, rows, tipAt, stout, thumb) {
  const bones = joints.length - 1,
    // a finger's line goes on into the palm, up the arm
    line = thumb ? joints : [[joints[0][0], joints[0][1] + IN_PALM, joints[0][2]], ...joints],
    long = Array.from({ length: line.length - 1 }, (_, i) => Math.hypot(...line[i + 1].map((v, k) => v - line[i][k]))),
    reach = [thumb ? 0 : -IN_PALM];
  for (const l of long) reach.push(reach[reach.length - 1] + l);
  const begins = thumb ? reach : reach.slice(1),
    nodes = bentLine(
      line,
      reach,
      long.map((l, i) =>
        boneFrame(
          line[i + 1].map((v, k) => (v - line[i][k]) / l),
          thumb,
        ),
      ),
    ),
    pieces = nodes.slice(1).map((node, i) => {
      const { at, on, back } = nodes[i],
        d = node.at.map((v, k) => v - at[k]),
        l = Math.hypot(...d),
        way = d.map(v => v / l);
      return { at, on, back, turns: node.back.map((v, k) => v - back[k]), way, long: l, run: (node.on - on) / l };
    }),
    // a table made for three bones, stretched over as many as there are: the tip's rows on the last, the others over the rest
    placeOf = n => {
      const on = n <= 0 ? n : n >= 2 ? bones - 3 + n : (n * (bones - 1)) / 2,
        i = clamp(Math.floor(on), 0, bones - 1);
      return begins[i] + (on - i) * (begins[i + 1] - begins[i]);
    },
    table = rows.map(([n, ...sizes]) => [placeOf(n), ...sizes.map(v => v * 0.001 * stout)]),
    from = table[0][0],
    ends = placeOf(tipAt),
    round = begins[bones] - ends,
    count = Math.ceil((ends - from) / STEP) + 1,
    sizes = new Float64Array(count * 3),
    last = pieces.length - 1,
    box = [0, 1, 2].map(k => [Math.min(...line.map(p => p[k])), Math.max(...line.map(p => p[k]))]);
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) sizes[i * 3 + k] = along(table, from + i * STEP, k + 1);

  return function distance(x, y, z) {
    // far off, only that it is
    const far = Math.hypot(
      Math.max(0, box[0][0] - x, x - box[0][1]),
      Math.max(0, box[1][0] - y, y - box[1][1]),
      Math.max(0, box[2][0] - z, z - box[2][1]),
    );
    if (far > FAR) return far - THICKEST;
    let best = Infinity,
      piece = pieces[0],
      on = 0;
    for (let i = 0; i <= last; i++) {
      const it = pieces[i],
        t = (x - it.at[0]) * it.way[0] + (y - it.at[1]) * it.way[1] + (z - it.at[2]) * it.way[2],
        held = Math.max(i ? 0 : from - it.on, Math.min(i === last ? ends - it.on : it.long, t)),
        dx = x - it.at[0] - it.way[0] * held,
        dy = y - it.at[1] - it.way[1] * held,
        dz = z - it.at[2] - it.way[2] * held,
        d = dx * dx + dy * dy + dz * dz;
      if (d < best) {
        best = d;
        piece = it;
        on = held;
      }
    }
    const { at, way, back, turns, long: length } = piece,
      turned = clamp(on / length, 0, 1),
      dx = x - at[0] - way[0] * on,
      dy = y - at[1] - way[1] * on,
      dz = z - at[2] - way[2] * on,
      past = dx * way[0] + dy * way[1] + dz * way[2], // beyond an end, or in the wedge of a bent joint
      behind = dx * (back[0] + turns[0] * turned) + dy * (back[1] + turns[1] * turned) + dz * (back[2] + turns[2] * turned),
      a = Math.sqrt(Math.max(0, best - behind * behind - past * past)),
      place = clamp((piece.on + on * piece.run - from) / STEP, 0, count - 1.001),
      row = Math.floor(place),
      share = place - row,
      size = k => sizes[row * 3 + k] + (sizes[row * 3 + 3 + k] - sizes[row * 3 + k]) * share,
      w = size(0),
      high = size(behind > 0 ? 1 : 2),
      end = piece === pieces[last] && past > 0 ? round : high,
      e = Math.sqrt((a / w) ** 2 + (behind / high) ** 2 + (past / end) ** 2);
    if (e < 1e-4) return -Math.min(w, high);
    return ((e - 1) * e) / Math.hypot(a / (w * w), behind / (high * high), past / (end * end));
  };
}

function palmSolid() {
  const rows = PALM.map(row => [-row[0], ...row.slice(1)]), // (a table runs upward)
    first = rows[0][0],
    ends = rows[rows.length - 1][0],
    count = Math.ceil((ends - first) / STEP) + 1,
    sizes = new Float64Array(count * 6);
  for (let i = 0; i < count; i++) for (let k = 0; k < 6; k++) sizes[i * 6 + k] = along(rows, first + i * STEP, k + 1);
  return function distance(u, v, z) {
    const down = -v + WEB_HIGHER * sstep(-0.008, -0.03, z) * sstep(0.7, 0.73, -v),
      on = clamp(down, first, ends),
      past = Math.max(0, down - ends),
      i = Math.min(count - 1, Math.round((on - first) / STEP)) * 6,
      wide = sizes[i],
      across = z - sizes[i + 1],
      side = across / wide,
      lie = sizes[i + 5] * Math.min(1.2, side * side), // the sides lie forward of the middle
      back = sizes[i + 2] + lie,
      belly = sizes[i + 3] + lie * 0.35,
      middle = (back + belly) / 2,
      thick = (belly - back) / 2,
      n = sizes[i + 4],
      a = Math.abs(side) ** n,
      b = Math.abs((u - middle) / thick) ** n,
      c = Math.abs(past / WEB) ** n,
      sum = a + b + c;
    if (sum < 1e-6) return -thick;
    const e = sum ** (1 / n),
      slope = Math.hypot(across ? a / across : 0, u - middle ? b / (u - middle) : 0, past ? c / past : 0) * (e / sum);
    return (e - 1) / Math.max(slope, 1e-3);
  };
}

function padSolid({ points }) {
  return (x, y, z) => {
    let best = Infinity;
    for (let i = 0; i < Math.max(1, points.length - 1); i++) {
      const a = points[i],
        b = points[i + 1] ?? a,
        d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (dot(d, d) || 1), 0, 1),
        smooth = t * t * (3 - 2 * t),
        away = Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - (a[3] + (b[3] - a[3]) * smooth);
      if (away < best) best = away;
    }
    return best;
  };
}

/**
 * The cords over a hand's back, one to each of its fingers.
 * @param {import('./hand-bones.js').HandChains} hand
 * @returns {number[][]} As `corded` takes them.
 */
const cordsOf = hand =>
  hand.place.map(place => {
    const [v0, z0, v1, z1] = alongFingers(CORDS, place);
    return [v0, z0 * hand.broad(v0), v1, z1 * hand.broad(v1)];
  });
/**
 * How much a place of the hand's back lies on one of the cords that run to its knuckles, 0 to 1.
 * @param {number[][]} cords - The hand's (cordsOf).
 * @param {number} v
 * @param {number} z
 * @returns {number}
 */
function corded(cords, v, z) {
  let most = 0;
  for (const [v0, z0, v1, z1] of cords) {
    const t = clamp((v - v0) / (v1 - v0), 0, 1),
      aside = (z - z0 - (z1 - z0) * t) / CORD.half;
    most = Math.max(most, sstep(-0.05, 0.35, t) * Math.exp(-aside * aside) * sstep(v1 - 0.02, v1, v));
  }
  return most;
}
// How deep the hollow between the thumb and the first finger is at a place of the back.
const dipped = (v, z) => DIP.deep * Math.exp(-(((v - DIP.at[0]) / DIP.wide[0]) ** 2) - ((z - DIP.at[1]) / DIP.wide[1]) ** 2);

/**
 * The field of a hand whose fingers lie along these joints.
 * @param {import('./hand-bones.js').HandChains} hand - Its `fingers`, and its `broad`: how much broader its palm is at a height than a common one.
 * @param {Array<{ joints: number[][] }>} chains - Its fingers from the first to the little one, then the thumb, each from its root out.
 * @param {number} aside - Added to u, so that the whole hand lies at u > 0 (creature-net.js draws that side alone).
 * @returns {{ at: (x: number, y: number, z: number) => number, box: number[] }} `at`: less than 0 within; `box`: round it, in pairs from u to z.
 */
function handSolid(hand, chains, aside) {
  const { fingers: count, broad } = hand,
    least = Math.min(1, broad(-1)), // (a palm drawn in across has its distances drawn in with it)
    cords = cordsOf(hand),
    palm = palmSolid(),
    pads = PADS.map(pad => ({ distance: padSolid(pad), melts: pad.melts })),
    fingers = chains.map(({ joints }, c) =>
      c < count
        ? fingerSolid(joints, FINGER_FLESH, TIP, hand.stout[c], false)
        : fingerSolid(joints, THUMB_FLESH, THUMB_TIP, hand.stout[c], true),
    ),
    box = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  for (const { joints } of chains)
    for (const joint of joints)
      for (let k = 0; k < 3; k++) {
        const at = joint[k] + (k ? 0 : aside);
        box[k * 2] = Math.min(box[k * 2], at - 0.016);
        box[k * 2 + 1] = Math.max(box[k * 2 + 1], at + 0.016);
      }
  box[0] = Math.min(box[0], aside - 0.022);
  box[1] = Math.max(box[1], aside + 0.036);
  box[3] = PALM[0][0];
  box[4] = Math.min(box[4], -0.046 * broad(-1));
  function at(x, y, z) {
    const u = x - aside,
      across = z / broad(y); // where it is in a palm of four fingers
    let form = palm(u, y, across);
    for (const { distance, melts } of pads) form = melted(form, distance(u, y, across), melts);
    if (u > 0) {
      const { at: place, wide, deep } = HOLLOW;
      form += deep * Math.exp(-(((y - place[0]) / wide[0]) ** 2) - ((across - place[1]) / wide[1]) ** 2) * sstep(0, 0.008, u);
    }
    if (y > -0.62) return form;
    form *= least;
    if (u < 0.004) form -= (CORD.high * corded(cords, y, z) - dipped(y, across)) * sstep(0.004, -0.004, u);
    let finger = Infinity;
    for (let f = 0; f < count; f++) finger = Math.min(finger, fingers[f](u, y, z));
    return melted(melted(form, fingers[count](u, y, z), THUMB_MELTS), finger, MELTS);
  }
  return { at, box };
}

export { boneFrame, corded, cordsOf, handSolid };
