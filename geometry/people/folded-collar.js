/**
 * Collars that stand up round the neck, fold and fall: a shirt's with its two points, a zipped jacket's, and a coat's, which runs on
 * past its notch into the lapels. One piece from the nape down both sides: it is sewn to the garment's own edge, stands as close to the
 * wearer's neck as it is told to, and lies on the garment as that hangs on them.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { cross, dot, minus, moved, unit } from '../../math/numbers/vectors.js';
import { armShare } from './body-build.js';
import { clothUnder } from './cloth-under.js';
import { neckLine } from './neck-line.js';
import { garmentTag, KIND } from '../bodies/garment-tags.js';
import { addSheet } from './laid-sheet.js';
import { layDown, liesOver, roundLaid } from './lies-over.js';
import { PART } from './sewn-lines.js';

const FREE = 32000,
  HELD = 4, // the rows of its points that stand round the neck and rest on nothing
  HOLLOW = 0.82, // how light the inside of a collar is
  ABOUT = 0.017, // metres round a place within which the garment's points say how it lies there
  BELLY = 0.005, // how much further between its fold and that edge,
  THICK = 0.0045, // how far off the garment a collar lies at its edge
  CLOSEST = 0.045, // the most a collar leans in to be near the neck
  NOTCH = { half: 0.007, deep: 0.45 }, // half the opening between collar and lapel at the edge, and how much of the breadth is left at its foot
  PLAIN_END = 0.016, // so far from its end a collar is no longer only round,
  EVENED = 6, //   and so many times the round of it is evened
  SHARP_FROM = 0.3, // where along its half a collar with sharp points begins to run out into them
  ROUND = 0.012; // how long the round of a corner is

/**
 * How a garment lies near a place.
 * @param {{ at: Float64Array, base: Float64Array, normal: Float64Array }} made The garment on its wearer (garment-fit.js).
 * @param {number} fem 0 for a man's body, 1 for a woman's.
 * @param {number} [from=1] The height over which it is asked for, metres.
 * @returns {(place: number[]) => { middle: number[], faces: number[], base: number[] }} For a place, metres: the middle of the garment's points
 *   there, which way it faces, and where on the sculpted body that is.
 */
export function clothAbout({ at, base, normal }, fem, from = 1) {
  const near = [];
  for (let i = 0; i < base.length; i += 3) if (base[i + 1] > from && armShare(base[i], base[i + 1], fem) < 0.6) near.push(i);
  return p => {
    const sum = new Float64Array(9);
    let all = 0;
    for (let about = ABOUT; all < 1e-3 && about < 0.2; about *= 1.8) {
      all = 0;
      sum.fill(0);
      for (const i of near) {
        const d = ((at[i] - p[0]) ** 2 + (at[i + 1] - p[1]) ** 2 + (at[i + 2] - p[2]) ** 2) / about ** 2;
        if (d > 7) continue;
        const w = Math.exp(-d);
        all += w;
        for (let k = 0; k < 3; k++) {
          sum[k] += at[i + k] * w;
          sum[3 + k] += normal[i + k] * w;
          sum[6 + k] += base[i + k] * w;
        }
      }
    }
    const [middle, faces, base_] = [0, 3, 6].map(o => [0, 1, 2].map(k => sum[o + k] / (all || 1)));
    return { middle, faces: unit(faces), base: base_ };
  };
}

// How far round the neck the skin is from its middle, by the way from there and the height.
function skinAbout({ at, net }, fem) {
  const neck = [];
  for (let i = 0; i < at.length; i += 3)
    if (at[i + 1] > 1.4 && at[i + 1] < 1.62 && armShare(net.at[i], net.at[i + 1], fem) < 0.2) neck.push([at[i], at[i + 1], at[i + 2]]);
  return ([x, y, z]) => {
    let [back, front] = [1, -1];
    for (const p of neck) {
      if (Math.abs(p[1] - y) > 0.014 || Math.abs(p[0]) > 0.02) continue;
      back = Math.min(back, p[2]);
      front = Math.max(front, p[2]);
    }
    if (front < back) return null;
    const middle = [0, y, (front + back) / 2],
      way = unit([x, 0, z - middle[2]]);
    let far = 0;
    for (const p of neck) {
      const [dx, dz] = [p[0], p[2] - middle[2]];
      if (Math.abs(p[1] - y) < 0.014 && Math.abs(dx * way[2] - dz * way[0]) < 0.014) far = Math.max(far, dx * way[0] + dz * way[2]);
    }
    return { way, room: Math.hypot(x, z - middle[2]) - far };
  };
}

// The front edge of a garment that is open before, on one side, from the neck down: its places at even heights.
function frontEdge({ at, base, edge }, gap, side, from, to, steps) {
  const on = [];
  for (let i = 0; i < edge.length; i++) {
    const q = i * 3;
    if (edge[i] && base[q] * side > 0 && base[q + 2] > 0 && Math.abs(Math.abs(base[q]) - gap(base[q + 1])) < 0.007) on.push(q);
  }
  return Array.from({ length: steps }, (_, n) => {
    const y = lerp(from, to, (n + 1) / steps),
      sum = [0, 0, 0, 0, 0, 0];
    let all = 1e-12;
    for (const q of on) {
      const w = Math.exp(-(((base[q + 1] - y) / 0.016) ** 2));
      all += w;
      for (let k = 0; k < 3; k++) {
        sum[k] += at[q + k] * w;
        sum[3 + k] += base[q + k] * w;
      }
    }
    return { at: sum.slice(0, 3).map(v => v / all), base: sum.slice(3).map(v => v / all) };
  });
}

// The places along a line at given lengths of it.
function along(line, lengths) {
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(...minus(line[i].at, line[i - 1].at)));
  return lengths.map(s => {
    let i = 1;
    while (i < line.length - 1 && far[i] < s) i++;
    const t = Math.min(1, Math.max(0, (s - far[i - 1]) / (far[i] - far[i - 1] || 1)));
    return {
      at: line[i - 1].at.map((v, k) => lerp(v, line[i].at[k], t)),
      base: line[i - 1].base.map((v, k) => lerp(v, line[i].base[k], t)),
    };
  });
}

const lengthOf = line => line.reduce((sum, p, i) => sum + (i ? Math.hypot(...minus(p.at, line[i - 1].at)) : 0), 0);

// Where along one side of a collar its lines are, by the length from the nape: close together where its outline turns.
function stations(neck, whole, lapel, far) {
  const step = far ? 0.035 : 0.011,
    out = [];
  const run = (a, b) => {
    const n = Math.max(1, Math.round((b - a) / step));
    for (let i = out.length ? 1 : 0; i <= n; i++) out.push(lerp(a, b, i / n));
  };
  if (!lapel) {
    run(0, neck - ROUND);
    run(neck - ROUND, neck - 0.0015);
    out.push(neck);
    return out;
  }
  run(0, neck - NOTCH.half - 0.002);
  out.push(neck - NOTCH.half, neck, neck + NOTCH.half, neck + NOTCH.half + 0.002);
  run(neck + NOTCH.half + 0.002, whole);
  return out;
}

// Evens a collar round the neck, line by line but for its shaped ends: neck and cloth under it are known only by their own points, and
// a stiffened collar follows none of their steps.
function evenRound(lines) {
  for (let time = 0; time < EVENED; time++) {
    const was = lines.map(({ row }) => row);
    lines.forEach((line, i) => {
      if (!line.round || !was[i - 1] || !was[i + 1]) return;
      line.row = was[i].map((p, j) => p.map((v, k) => v / 2 + (was[i - 1][j][k] + was[i + 1][j][k]) / 4));
    });
  }
}

/**
 * Lays a folded collar on a garment.
 *
 * @param {object} on What a pattern's trims are given (person-dress.js).
 * @param {object} o
 * @param {number} [o.stand=0.026] How high it stands at the nape before it folds, metres.
 * @param {number} [o.falls=0.036] How far it falls again behind,
 * @param {number} [o.point=0.062] and at its two ends before.
 * @param {number} [o.spread=0.5] How far its ends point outward, a share of how far they point down.
 * @param {number} [o.sharp=0] How sharply it runs out into its two points, 0 to 1: at 0 they are round and soft, at 1 straight edges meet in them.
 * @param {number} [o.close=0.006] How far off the neck it stands, metres.
 * @param {number} [o.open] Radians left open to either side of the front; without it hardly any, or for a garment with a `gap` as many as that has at the neck.
 * @param {number} [o.thick=0.0045] How far off the garment it lies: stiffened cloth more than a shirt's two layers.
 * @param {number} [o.belly=0.005] How much further it stands off between its fold and its edge.
 * @param {number} [o.clear] How far over the cloth right under it it lies at the least, metres, its edge half as far within: for a garment that rises and
 *   falls between its points (a loose shirt open at the neck), into which a collar would sink. Without it the cloth is taken as it lies on the whole.
 * @param {function(number): number} [o.gap] Half the garment's opening at a height, of one that is.
 * @param {{ to: number, broad: number }} [o.lapel] The lapels it runs on into: the height they are fastened at, and their greatest breadth.
 */
export function addFoldedCollar(
  on,
  {
    stand = 0.026,
    falls = 0.036,
    point = 0.062,
    spread = 0.5,
    sharp = 0,
    close = 0.006,
    open,
    thick = THICK,
    belly = BELLY,
    clear,
    gap,
    lapel,
  },
) {
  const { made, piece, build, bones, body, wearer, colour, kind, far } = on,
    { fem } = build,
    corner = open ?? (gap ? Math.asin(Math.min(0.95, gap(1.455) / 0.069)) : 0.05),
    ring = neckLine(made, piece.cut, fem, far ? 20 : 48, corner);
  if (!ring.length) return;
  const cloth = clothAbout(made, fem),
    skin = skinAbout(wearer, fem),
    across = far ? 2 : 6,
    half = ring.length / 2;
  const side = hand => {
    // from the nape round to the front
    const neck = hand > 0 ? ring.slice(0, half).toReversed() : ring.slice(half),
      nape = { at: ring[half - 1].at.map((v, k) => (v + ring[half].at[k]) / 2), base: ring[half].base },
      line = [nape, ...neck],
      long = lengthOf(line),
      front = lapel ? frontEdge(made, gap, hand, neck.at(-1).base[1] - 0.012, lapel.to, far ? 4 : 14) : [],
      all = [...line, ...front],
      // rounded, so that it turns from the neck into the front without a corner
      eased = all.map((p, i) => {
        if (!i || i === all.length - 1) return p;
        return { base: p.base, at: p.at.map((v, k) => v / 2 + (all[i - 1].at[k] + all[i + 1].at[k]) / 4) };
      }),
      whole = lengthOf(eased),
      neckTo = lapel ? long + 0.004 : whole,
      lengths = stations(neckTo, whole, lapel, far),
      places = along(eased, lengths);
    const ways = places.map((p, i) => unit(minus(places[Math.min(i + 1, places.length - 1)].at, places[Math.max(0, i - 1)].at))),
      seats = places.map(p => cloth(p.at)),
      outs = seats.map(({ faces }, i) => unit(cross(faces, ways[i])).map(v => v * hand));
    // the way it falls turns evenly along it
    for (let round = 0; round < 3; round++)
      outs.splice(0, outs.length, ...outs.map((o, i) => unit(o.map((v, k) => v * 2 + (outs[i - 1] ?? o)[k] + (outs[i + 1] ?? o)[k]))));
    outs[0] = unit([0, outs[0][1], outs[0][2]]);
    return places.map((place, i) => {
      const length = lengths[i],
        t = lapel ? Math.max(0, (length - neckTo) / (whole - neckTo)) : 0,
        before = lerp(sstep(0.45, 1, length / neckTo), Math.max(0, length / neckTo - SHARP_FROM) ** 1.8 / (1 - SHARP_FROM) ** 1.8, sharp),
        up = stand * (lapel ? sstep(neckTo + 0.03, neckTo - 0.07, length) : lerp(1, 0.8, before));
      let wide = lerp(falls, point, before);
      if (length > neckTo + 1e-6) wide = lapel.broad * Math.min(1, (1 - t) ** 0.72 * 1.06) + 0.001;
      else if (lapel && length === neckTo) wide = NOTCH.deep * point;
      // the ends of a shirt's collar point down and a little out, a lapel's a little up
      const ends = lapel ? 0.12 * sstep(neckTo - 0.03, neckTo, length) * (1 - t) : spread * before ** 3,
        falling = unit(moved(outs[i], ways[i], -ends)),
        crest = moved(place.at, [0, 1, 0], up),
        neck_ = skin(crest),
        lean = neck_
          ? neck_.way.map(v => -v * Math.min(CLOSEST, Math.max(-0.004, neck_.room - close)) * Math.min(1, up / (stand * 0.6)))
          : [0, 0, 0],
        faces = seats[i].faces,
        row = [
          moved(moved(place.at, faces, -0.003), falling, 0.003),
          moved(moved(place.at, [0, 1, 0], up * 0.55), lean, 0.7),
          moved(crest, lean),
        ],
        base = [place.base, place.base, place.base];
      row.push(moved(moved(moved(place.at, [0, 1, 0], up * 1.09 + 0.0015), lean, 0.86), falling, 0.0015));
      base.push(place.base);
      for (let k = 1; k <= across + 1; k++) {
        const q = Math.min(1, k / across),
          there = moved(place.at, falling, q * wide),
          on_ = cloth(there),
          // it bellies a little on its way, and its edge goes down to the cloth: that it is another layer is seen there
          off = (k > across ? -0.001 : thick + belly * Math.sin(Math.PI * q) * (1 - 0.6 * t)) - dot(minus(there, on_.middle), on_.faces),
          falls_ = (1 - q) ** 1.5;
        row.push(moved(moved(moved(there, on_.faces, off), [0, 1, 0], up * 0.96 * falls_), lean, 0.6 * falls_));
        base.push(on_.base);
      }
      return { row, base, wide, end: Math.min(whole - length, Math.abs(length - neckTo)), round: length < neckTo - PLAIN_END };
    });
  };
  const [left, right] = [side(-1), side(1)],
    lines = [...left.toReversed(), ...right.slice(1)],
    deep = lines[0].row.length;
  evenRound(lines);
  roundLaid(
    wearer,
    lines.map(({ row }) => row),
  ).forEach((row, i) => (lines[i].row = row));
  // the points about a place say how the cloth lies there on the whole; where it rises between them a collar would sink into it
  if (clear && !far) {
    const under = clothUnder(made, fem);
    for (const { row } of lines)
      for (let j = HELD; j < row.length; j++) {
        const { faces } = cloth(row[j]),
          sunk = under(row[j], faces) + (j < row.length - 1 ? clear : -clear / 2);
        if (sunk > 0) row[j] = moved(row[j], faces, sunk);
      }
  }
  const [a, b] = [lines[2].row, lines[3].row];
  // lines follow one another to the right of the way their points run
  if (dot(cross(minus(b[5], a[5]), minus(a[6], a[5])), cloth(a[5]).faces) < 0) lines.reverse();
  liesOver(
    wearer,
    lines.flatMap(({ row }) => row.slice(HELD)),
    fem,
  );
  layDown(
    wearer,
    lines.map(({ row }) => row.slice(3, -1)),
  );
  addSheet(body, build, {
    rows: lines.map(({ row }) => row),
    follows: (i, j) => bones(lines[i].base[j], lines[i].row[j]),
    colour: (_i, j) => (j < 3 ? colour.map(c => c * HOLLOW) : colour),
    tag: garmentTag(0.16, KIND[kind]),
    lines: (i, j) => [
      Math.round(Math.min(j < 4 ? 1 : ((deep - 2 - Math.min(j, deep - 2)) / across) * lines[i].wide, lines[i].end + 0.001) * 1000),
      FREE,
      FREE,
      Math.round(lines[i].row[j][1] * 1000),
    ],
    cut: [0, PART.collar, 0, 0],
  });
}
