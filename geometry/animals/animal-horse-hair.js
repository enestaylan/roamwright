/**
 * A horse's long hair (animal-horse-body.js builds the horse): the mane, a mule's standing brush, the forelock, the tail and the
 * feather of a heavy horse's heels, each strand let fall on the body it grows on (creature-hair.js). A strand's root follows the bone
 * it grows over and its tip one of the mane's or the tail's own, which hang to the ground whatever the neck does. Each level of detail
 * (0 far, 1 between, 2 near): strands, pieces to a strand, and how much wider than the near ones they are
 *
 * @level part
 * @module
 */

import { hashNumber } from '../../math/numbers/random.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { BONE, MANE_BONES } from '../../motion/animals/quadruped-rig.js';
import { maneSide } from './animal-horse-coat.js';
import { coatTag } from './coat-tags.js';
import { onSkin } from './creature-drape.js';
import { MANE_AT, dockLine } from './horse-landmarks.js';
import { drawStrand, fallStrand, wayOut } from './creature-hair.js';
import { skinSeeker } from './creature-patch.js';

const MANE = [
    [6, 3, 5],
    [100, 3, 1],
    [330, 5, 0.54],
  ],
  SHEET = [
    [9, 2],
    [22, 3],
    [54, 6],
  ], // the sheet of hair the strands lie over: how many times across the neck's length, and down the hair
  FORELOCK = [
    [3, 2, 5],
    [22, 3, 1.6],
    [80, 7, 0.6],
  ],
  TAIL = [
    [8, 3, 4.4],
    [36, 4, 2],
    [196, 6, 0.65],
  ],
  BUNDLE = [
    [5, 3],
    [8, 5],
    [16, 10],
  ], // the hair in the tail's middle: round it, and down it
  FEATHER = [
    [0, 0, 0],
    [10, 2, 2.2],
    [44, 3, 0.46],
  ],
  PARTED = 0.76, // how long the hair on the mane's lesser side is against the other's
  LOCKS = [2, 6, 12], // and how many hang together as a lock, by the mane's levels
  STRAND = 0.005, // half a near strand's width, in withers heights
  LOOSE = 0.42, // tag: hair
  LONG_HAIR = 0.09, // metres, as its locks are drawn: long hair's
  TURN = 8; // strands between two yields

// The tag of a sheet or a bundle of long hair hanging straight down, near enough for its hairs to be drawn on it.
const hanging = q => (q > 1 ? coatTag(1.45, LONG_HAIR) : LOOSE);

const rootTip = (hair, tone) => t => {
  const v = tone * (0.72 + 0.5 * t);
  return [hair[0] * v, hair[1] * v, hair[2] * v];
};

// The bones the neck's hide follows at u along its line, as [bone, bone, share of the first], matching horse-anatomy.js.
const NECK = [
  [0.05, BONE.chest],
  [0.28, BONE.neck],
  [0.52, BONE.neck2],
  [0.76, BONE.neck3],
  [0.95, BONE.head],
];
/**
 * Which two bones of the neck a point of the mane follows.
 *
 * @param {number} u How far along the crest it grows, 0 at the withers to 1 at the poll.
 * @returns {[number, number, number]} The two bones, and the first one's share.
 */
function neckBones(u) {
  let i = 0;
  while (i < NECK.length - 2 && NECK[i + 1][0] < u) i++;
  return [NECK[i][1], NECK[i + 1][1], 1 - clamp((u - NECK[i][0]) / (NECK[i + 1][0] - NECK[i][0]), 0, 1)];
}
// the two bones of the mane that u along the neck is between, as [bone, bone, share of the second]
function hangsFrom(u) {
  let i = 0;
  while (i < MANE_BONES - 2 && MANE_AT[i + 1] < u) i++;
  return [BONE.mane + i, BONE.mane + i + 1, clamp((u - MANE_AT[i]) / (MANE_AT[i + 1] - MANE_AT[i]), 0, 1)];
}

/**
 * The horse's long hair, drawn in steps (runtime/frames/in-steps.js).
 * @param {import('../builder/builder.js').GB} b The horse being built, its frame in withers heights.
 * @param {object} options
 * @param {object} options.field The horse's own field.
 * @param {object} options.landmarks Its landmarks.
 * @param {object} options.build Its build.
 * @param {object} options.coat
 * @param {number} options.detail The detail.
 * @param {Function} options.head The head's frame.
 * @param {boolean} options.barded Its neck is plated.
 * @param {(at: number[]) => number[]} options.grows The two bones the skin follows at a point, as [bone, bone, share of the first].
 */
function* hair(b, { field, landmarks, build, coat, detail, head, barded, grows }) {
  b.tv = LOOSE;
  if (build.upright) yield* brush(b, field, landmarks, build, coat, detail, grows);
  else if (!barded) yield* mane(b, field, landmarks, build, coat, detail, grows); // a crinet's plates lie over the crest, the mane gathered under them
  yield* forelock(b, field, build, coat, detail, head);
  yield* tail(b, field, landmarks, build, coat, detail);
  if (build.feather > 0 || detail > 1) yield* feather(b, field, landmarks, build, coat, detail);
}

// The top of the neck at u along it from the withers to the poll, `turn` radians to a side: [the point, the way out there]; `seek`
// (`skinSeeker`) finds it from the one before.
function crestAt(field, seek, A, u, turn) {
  const [y0, z0] = A.neck,
    [y1, z1] = A.poll,
    l = Math.hypot(y1 - y0, z1 - z0),
    up = [(z1 - z0) / l, -(y1 - y0) / l], // square to the neck's line, towards its crest
    from = [0, lerp(y0, y1, u), lerp(z0, z1, u)],
    way = [Math.sin(turn), Math.cos(turn) * up[0], Math.cos(turn) * up[1]],
    out = seek(from, way),
    at = from.map((c, i) => c + way[i] * out),
    n = [0, 0, 0];
  wayOut(field, at[0], at[1], at[2], n);
  return [at, n];
}

// How long the mane is at u along the neck, before a strand's own share: short over the withers and at the poll.
const maneLong = (p, u) => p.mane * lerp(0.45, 1, sstep(-0.12, 0.18, u)) * lerp(1, 0.42, sstep(0.7, 1, u));

// The mane's body: a sheet of hair rooted along the crest and lying down a side of the neck, its lower edge ragged where the locks end. Most of it falls to
// one side; what falls to the other is a `share` as long.
function* maneSheet(builder, field, landmarks, build, coat, detail, grows, fallsTo, share) {
  const [full, down] = SHEET[detail],
    across = share < 1 ? full >> 1 : full, // the lesser side coarser
    colour = rootTip(coat.hair, 0.88),
    seek = skinSeeker(field),
    columns = [];
  for (let i = 0; i <= across; i++) {
    if (i % TURN === 0) yield;
    const u = lerp(-0.1, 1.02, i / across),
      flat = lerp(1, 0.35, sstep(0.6, 0.95, u)),
      [root, n] = crestAt(field, seek, landmarks, u, fallsTo * 0.06),
      ragged = 0.62 + 0.2 * hashNumber(Math.floor((i / across) * 21) * 5.3) + 0.36 * hashNumber(i * 3.7 + 1.3),
      strand = fallStrand(field, root, [n[0] * 0.4 + fallsTo * 0.9, n[1] * 0.16 * flat, n[2] * 0.16 * flat - 0.1], {
        length: (detail ? 0.215 : 0.28) * ragged * maneLong(build, u) * share * lerp(0.2, 1, sstep(1.03, 0.88, u) * sstep(-0.12, 0.02, u)), // the strands, where there are enough of them, run on past its edge
        steps: down,
        weight: lerp(1.9, 1.1, flat),
        off: (share < 1 ? 0.007 : 0.011) + (detail < 2 ? 0.005 : 0),
        comb: [0, 0, -0.2],
      }),
      bones = grows(root),
      hang = hangsFrom(u);
    columns.push({
      ...strand,
      root: [bones[0], bones[1], bones[2]],
      rest: [hang[0], hang[1], 1 - hang[2]],
    });
  }
  builder.tv = hanging(detail);
  const put = (column, k, at = column.points[k]) => {
      const n = column.outs[k],
        [b1, b2, w] = k ? column.rest : column.root;
      builder.raw(...at, ...n, ...colour(k / down), b1, b2, w);
    },
    whole = detail ? down - 1 : down; // near enough to see its edge, the last piece between two columns is drawn out to a point of its own, a lock's end
  for (let i = 0; i < across; i++) {
    const [first, second] = fallsTo > 0 ? [columns[i + 1], columns[i]] : [columns[i], columns[i + 1]]; // wound to face away from the neck
    for (let k = 0; k < whole; k++)
      for (const [column, at] of [
        [first, k],
        [first, k + 1],
        [second, k + 1],
        [first, k],
        [second, k + 1],
        [second, k],
      ])
        put(column, at);
    if (whole < down) {
      const share = 0.3 + 0.4 * hashNumber(i * 2.9 + 4),
        far = 1.1 + 1.1 * hashNumber(i * 6.1 + 2),
        tip = first.points[down].map((v, m) => {
          const above = lerp(first.points[whole][m], second.points[whole][m], share);
          return above + (lerp(v, second.points[down][m], share) - above) * far;
        });
      put(first, whole);
      put(first, down, tip);
      put(second, whole);
    }
  }
  builder.tv = LOOSE;
}

function* mane(builder, field, landmarks, build, coat, detail, grows) {
  const [count, steps, broad] = MANE[detail],
    rise = detail > 1 ? 0.03 : 0.08, // a lock of few pieces goes straight over the crest: its first piece is too long to arch
    fallsTo = maneSide(coat.seed),
    seek = skinSeeker(field);
  yield* maneSheet(builder, field, landmarks, build, coat, detail, grows, fallsTo, 1);
  yield* maneSheet(builder, field, landmarks, build, coat, detail, grows, -fallsTo, PARTED);
  for (let i = 0; i < count; i++) {
    if (i % TURN === 0) yield;
    // the strands of a lock grow side by side and fall as one, drawn together towards its end; each still has a length and a tone of its own
    const lock = Math.floor(i / LOCKS[detail]),
      own = k => hashNumber(i * 7.3 + k * 1.91),
      chance = k => lerp(hashNumber(lock * 5.9 + k * 2.37), own(k), 0.3),
      u = lerp(-0.1, 1.03, (i + own(1)) / count) - 0.05 * own(13) ** 3,
      middle = lerp(-0.1, 1.0, ((lock + 0.5) * LOCKS[detail]) / count),
      over = lock % 4 === 1 ? -1 : 1, // one lock in four lies on the other side of the crest
      flat = lerp(1, 0.35, sstep(0.6, 0.95, u)), // towards the poll the crest is narrow, and the hair goes straight over to its side
      [root, n] = crestAt(field, seek, landmarks, u, fallsTo * lerp(-0.1, 0.3, own(3)) * over),
      length = lerp(0.24, 0.35, chance(4)) * lerp(0.72, 1.06, own(12)) * maneLong(build, u) * (over < 0 ? PARTED * 1.1 : 1),
      strand = fallStrand(
        field,
        root,
        [n[0] * 0.4 + fallsTo * over * (0.55 + 0.25 * chance(5)), n[1] * rise * flat, n[2] * rise * flat - 0.12 + 0.14 * (chance(6) - 0.5)],
        {
          length,
          steps,
          weight: lerp(1.9, 1.1, flat),
          off: 0.018 + 0.009 * own(7),
          comb: [0, 0, -0.22 + 0.24 * (chance(8) - 0.5) + 6 * (middle - u)],
        },
      ),
      bones = grows(root),
      hang = hangsFrom(u);
    drawStrand(builder, strand, {
      half: STRAND * broad * lerp(0.7, 1.5, own(9)),
      colour: rootTip(coat.hair, lerp(0.76, 1.16, chance(10)) * lerp(0.94, 1.06, own(10))),
      turn: (own(11) - 0.5) * 0.5,
      // its root is fast in the skin, all the rest of it hangs
      bind: t => (t === 0 ? [bones[0], bones[2], bones[1], 0, 0, 0] : [hang[0], 1 - hang[2], hang[1], 0, 0, 0]),
    });
  }
}

// A mule's mane, or a foal's: a brush of short hair standing off the crest.
function* brush(builder, field, landmarks, build, coat, detail, grows) {
  const [count, , broad] = MANE[detail],
    seek = skinSeeker(field);
  for (let i = 0; i < count; i++) {
    if (i % TURN === 0) yield;
    const chance = k => hashNumber(i * 5.7 + k * 2.13),
      u = lerp(-0.06, 0.98, (i + chance(1)) / count),
      [root, n] = crestAt(field, seek, landmarks, u, lerp(-0.16, 0.16, chance(2))),
      length = build.mane * lerp(0.04, 0.062, chance(3)) * sstep(-0.12, 0.15, u),
      lean = [(chance(4) - 0.5) * 0.35, 0, -0.35 - 0.2 * chance(5)],
      points = [0, 0.5, 1].map(t => root.map((v, c) => v + (n[c] + lean[c] * t) * length * t)),
      bones = grows(root);
    drawStrand(
      builder,
      { points, outs: points.map(() => [1, 0, 0]) },
      {
        half: STRAND * broad * lerp(0.7, 1.2, chance(6)),
        colour: rootTip(coat.hair, lerp(0.75, 1.2, chance(7))),
        turn: (chance(8) - 0.5) * 2,
        bind: () => [bones[0], bones[2], bones[1], 0, 0, 0],
      },
    );
  }
}

// The hair between the ears, falling forward down the forehead.
function* forelock(builder, field, build, coat, detail, head) {
  const [count, steps, broad] = FORELOCK[detail],
    seek = skinSeeker(field),
    long = build.upright ? 0.3 : 1;
  for (let i = 0; i < count; i++) {
    if (i % TURN === 0) yield;
    const chance = k => hashNumber(i * 9.1 + k * 1.37 + 50),
      side = lerp(-1, 1, (i + chance(1)) / count),
      from = head(0, -0.02, 0.0),
      top = head(side * (detail > 1 ? 0.014 : 0.009), 0.06, 0.004 + 0.016 * chance(2)),
      l = Math.hypot(top[0] - from[0], top[1] - from[1], top[2] - from[2]),
      up = top.map((v, c) => (v - from[c]) / l),
      out = seek(from, up),
      root = from.map((c, i) => c + up[i] * out),
      ahead = head(side * lerp(0.02, detail > 1 ? 0.24 : 0.08, chance(8)), 0.3, 0.9).map((v, c) => v - head(0, 0, 0)[c]),
      strand = fallStrand(field, root, ahead, {
        length: Math.sqrt(build.mane) * build.head * lerp(0.13, 0.27, chance(3)) * long * (1 - 0.3 * Math.abs(side)),
        steps,
        weight: 0.7,
        off: 0.002 + 0.007 * chance(4),
      });
    drawStrand(builder, strand, {
      half: STRAND * 0.9 * broad * lerp(0.7, 1.3, chance(5)),
      colour: rootTip(coat.hair, lerp(0.75, 1.25, chance(6))),
      turn: (chance(7) - 0.5) * 0.8,
      bind: t => {
        const loose = 0.85 * sstep(0.1, 0.9, t);
        return [BONE.head, 1 - loose, BONE.head, 0, BONE.forelock, loose];
      },
    });
  }
}

// The hair in the middle of the tail, one thick bundle from the dock down, broadest a third of the way and drawn out to its end.
function* tailBundle(builder, landmarks, build, coat, detail, low, chain) {
  const [round, down] = BUNDLE[detail],
    [y] = landmarks.dock,
    path = dockLine(landmarks),
    last = path[path.length - 1],
    from = build.tuft ? path[Math.floor(path.length / 2)] : path[1],
    colour = rootTip(coat.hair, 0.82),
    end = lerp(low, from[0], 0.1),
    rows = [];
  yield;
  for (let k = 0; k <= down; k++) {
    const t = k / down,
      height = lerp(from[0], end, t),
      z = lerp(from[1], last[1] - 0.012, sstep(0, 0.35, t)),
      wide = lerp(from[2] * 0.9, 0.047 * (build.tuft ? 0.7 : 1), sstep(0, 0.35, t)) * (1 - 0.86 * sstep(0.45, 1, t)),
      link = clamp((y - height) / 0.17, 0, chain.length - 1.001),
      bone = Math.floor(link);
    rows.push(
      Array.from({ length: round }, (_, j) => {
        const a = (j / round) * Math.PI * 2,
          r = wide * (1 + 0.16 * (hashNumber(j * 2.3) - 0.5));
        return {
          p: [Math.cos(a) * r, height, z + Math.sin(a) * r * 0.8],
          n: [Math.cos(a), 0, Math.sin(a)],
          t,
          bones: [chain[bone], chain[bone + 1], 1 - (link - bone)],
        };
      }),
    );
  }
  builder.tv = hanging(detail);
  for (let k = 0; k < down; k++)
    for (let j = 0; j < round; j++) {
      const i = (j + 1) % round;
      for (const v of [rows[k][j], rows[k][i], rows[k + 1][i], rows[k][j], rows[k + 1][i], rows[k + 1][j]])
        builder.raw(...v.p, ...v.n, ...colour(v.t), ...v.bones);
    }
  builder.tv = LOOSE;
}

// The tail: hair rooted all round the dock and down it, going out a little behind before it falls. A mule's grows long only low down.
function* tail(builder, field, landmarks, build, coat, detail) {
  const [count, steps, broad] = TAIL[detail],
    [y] = landmarks.dock,
    path = dockLine(landmarks),
    chain = [BONE.tail, BONE.tail + 1, BONE.tail + 2, BONE.tail4],
    low = y - 0.72 * build.tail, // where the longest of it ends
    tufted = build.tuft ? 0.5 : 0;
  yield* tailBundle(builder, landmarks, build, coat, detail, low, chain);
  for (let i = 0; i < count; i++) {
    if (i % TURN === 0) yield;
    const chance = k => hashNumber(i * 3.7 + k * 2.71 + 90),
      s = lerp(tufted, 1, chance(1) ** 1.5) * (path.length - 1.001),
      j = Math.floor(s),
      at = path[j].map((v, c) => v + (path[j + 1][c] - v) * (s - j)),
      a = lerp(-0.35, 1.35, (i + chance(2)) / count) * Math.PI, // round the dock, barest underneath, against the body
      out = [Math.cos(a), 0.25 * Math.sin(a), -Math.max(-0.25, Math.sin(a))],
      root = [out[0] * at[2], at[0] + out[1] * at[2], at[1] + out[2] * at[2]],
      length = Math.max(0.12, (root[1] - low) * lerp(0.72, 1.06, chance(3))),
      strand = fallStrand(field, root, [out[0] * 0.55, 0.12, out[2] * 0.7 - 0.25], {
        length,
        steps,
        weight: 1.6,
        off: 0.012 + 0.03 * chance(4),
        comb: [0.35 * (chance(5) - 0.5), 0, 0.12 * (chance(6) - 0.5)],
      }),
      top = root[1];
    drawStrand(builder, strand, {
      half: STRAND * 1.15 * broad * lerp(0.7, 1.5, chance(7)),
      colour: rootTip(coat.hair, lerp(0.7, 1.25, chance(8))),
      turn: (chance(9) - 0.5) * 1.4,
      bind: t => {
        // down the tail's own bones, by how far below the dock the point hangs
        const d = clamp((y - (top - length * t)) / 0.17, 0, chain.length - 1.001),
          k = Math.floor(d);
        return [chain[k], 1 - (d - k), chain[k + 1], 0, 0, 0];
      },
    });
  }
}

// The long hair at the heels of a heavy horse, falling from behind the fetlock over the hoof.
function* feather(builder, field, landmarks, build, coat, detail) {
  // a light horse has only the tuft over the ergot, at the back of the fetlock
  const tuft = !(build.feather > 0),
    grown = tuft ? 0.22 : build.feather,
    [full, steps, broad] = FEATHER[detail],
    count = tuft ? full >> 1 : full;
  for (let leg = 0; leg < 4 && count; leg++) {
    const hind = leg > 1,
      side = leg % 2 ? 1 : -1,
      bone = (hind ? 18 : 10) + (side > 0 ? 4 : 0),
      [fy, fz] = hind ? landmarks.hindFetlock : landmarks.fetlock,
      white = coat.socks[leg] ? coat.white : coat.points;
    for (let i = 0; i < count; i++) {
      if (i % TURN === 0) yield;
      const chance = k => hashNumber(i * 4.9 + k * 3.31 + leg * 71),
        a = lerp(tuft ? 0.28 : -0.15, tuft ? 0.72 : 1.15, (i + chance(1)) / count) * Math.PI, // round the back of the leg from one side to the other
        way = [Math.cos(a), 0, -Math.sin(a)],
        root = onSkin(
          field,
          [side * (hind ? landmarks.hx : landmarks.sx), fy + lerp(-0.02, 0.05, chance(2)) * Math.min(1.4, grown), fz],
          way,
        ),
        strand = fallStrand(field, root, [way[0] * 0.5, -0.9, way[2] * 0.6], {
          length: 0.1 * Math.min(1.3, grown + 0.3) * lerp(0.7, 1.1, chance(3)),
          steps,
          weight: 1.5,
          off: 0.003,
        });
      drawStrand(builder, strand, {
        half: STRAND * (tuft ? 0.8 : 1) * broad * lerp(0.7, 1.4, chance(4)),
        colour: rootTip(white, lerp(0.75, 1.2, chance(5))),
        turn: (chance(6) - 0.5) * 0.8,
        bind: () => [bone + 3, 1, bone + 3, 0, 0, 0],
      });
    }
  }
}

export { hair, neckBones };
