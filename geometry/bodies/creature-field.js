/**
 * A creature's body as one field of distances: its trunk, its muscles, its bones where they lie under the skin and the hollows
 * between them are each a simple solid, and the field melts them together, so that the skin drawn over it (creature-net.js) is
 * one piece from the nose to the hooves, with no part meeting another at an edge.
 *
 * A body is a list of parts in the creature's own lengths, standing with its feet at y = 0 and its nose to +z. A part off the
 * middle plane is given once, for the side x > 0, and stands on both. A part is one of:
 * - `loft`: stations [y, z, up, down, half-width, squareness above, squareness below, x] along a path in the upright plane. The
 *   section stands across the path: `up` is towards the back of a path running forward and towards the front of one running down;
 * - `muscle`: a spindle through points [x, y, z, radius]; `flat` thins it across x (0.5: half as thick as it is broad);
 * - `ball`: an ellipsoid at [x, y, z] of half-sizes `r`, tilted about x by `tilt` and about y by `yaw` radians;
 * - `cut: true` on any of these takes it away instead (a socket, a groove);
 * - `swell`: [x, y, z] with half-sizes `r`, `tilt` and `yaw` raises the skin by `by` there (less than 0 sinks it), fading out smoothly;
 * - `crease`: the same along a line through points [x, y, z, share of `by`], as far as `r` to either side of it. A furrow of the skin is told so and not cut: a
 *   cut beside a muscle that stands higher than the line lies would run under the skin as a tunnel.
 * `k` is how far the part melts into what came before it, and `bone` is what it moves with: one bone, or one for each point (for a
 * ball, one for its top and one for its foot).
 *
 * ```js
 * const field = createCreatureField([
 *   { ball: [0, 0.6, 0], r: [0.2, 0.25, 0.4], bone: 0 },
 *   { ball: [0, 0.8, 0.45], r: [0.12, 0.12, 0.15], bone: 1, k: 0.05 }, // melted into the first over 5 cm
 * ]);
 * const inside = field.at(0, 0.6, 0.1) < 0; // metres to the skin, below 0 under it
 * ```
 *
 * @level matter
 * @need a body of balls and rods melted into one smooth shape
 * @module
 */

import { createCentripetalProfile } from '../../math/plane/curve.js';

const FAR = 1e3,
  SPLINE_STEPS = 4, // straight pieces to a span of a loft's or a muscle's curve
  SQUARE = 2, // a section of squareness 2 is an ellipse
  SURE = 0.5, // the share of the distance to a piece's box that the piece itself is surely away
  CELLS = [44, 9], // cells of the two maps of parts along the longest side of a body: beside the skin, and further off
  LISTED = 3; // numbers to a part in a list of parts: which it is, and the first and the last of its pieces that matter

let along = 0, // how far along its own points the part last measured is nearest
  held = false; // whether a piece of the loft last searched holds the point in its own section

// The points of a part's curve, their places in the first two numbers or as many as `axes`, resampled along a spline, each with every number of its stations eased from one to the next.
function resample(points, width, steps, axes) {
  const at = createCentripetalProfile(points, axes),
    rows = [];
  for (let i = 0; i < points.length - 1; i++)
    for (let s = 0; s < (i === points.length - 2 ? steps + 1 : steps); s++) {
      const row = [];
      for (let c = 0; c < width; c++) row.push(at(i, c, s / steps));
      row.push(i + s / steps); // how far along its own points
      rows.push(row);
    }
  return rows;
}

// The distance from a point (u across, v up) of a section to its outline, by the slope of its implicit form: exact at the skin.
function sectionDistance(u, v, halfWidth, halfHeight, n) {
  const acrossShare = Math.abs(u) / halfWidth,
    upShare = Math.abs(v) / halfHeight;
  if (n === 2) {
    const e = acrossShare * acrossShare + upShare * upShare;
    if (e < 1e-8) return -Math.min(halfWidth, halfHeight);
    const f = Math.sqrt(e),
      gx = acrossShare / halfWidth,
      gy = upShare / halfHeight;
    return ((f - 1) * f) / Math.sqrt(gx * gx + gy * gy);
  }
  const an = acrossShare ** n,
    bn = upShare ** n,
    e = an + bn;
  if (e < 1e-8) return -Math.min(halfWidth, halfHeight);
  const f = e ** (1 / n),
    gx = acrossShare > 0 ? an / acrossShare / halfWidth : 0,
    gy = upShare > 0 ? bn / upShare / halfHeight : 0;
  return ((f - 1) * (e / f)) / Math.sqrt(gx * gx + gy * gy);
}

// The box round each straight piece of a curve, six numbers to a piece, from the half-extents of its rows across x and about it.
function pieceBoxes(rows, middle, across, round) {
  const boxes = new Float64Array((rows.length - 1) * 6);
  for (let i = 0; i < rows.length - 1; i++) {
    const box = [FAR, -FAR, FAR, -FAR, FAR, -FAR];
    for (const row of [rows[i], rows[i + 1]]) {
      const [x, y, z] = middle(row),
        a = across(row),
        r = round(row);
      grow(box, x - a, x + a, y - r, y + r, z - r, z + r);
    }
    boxes.set(box, i * 6);
  }
  return boxes;
}

function loftOf(part) {
  const rows = resample(
      part.loft.map(s => [s[0], s[1], s[2], s[3], s[4], s[5] ?? SQUARE, s[6] ?? s[5] ?? SQUARE, s[7] ?? 0]),
      8,
      part.steps ?? SPLINE_STEPS,
    ),
    count = rows.length - 1,
    last = count - 1,
    data = new Float64Array(rows.flat()),
    stride = 9,
    // the direction of the path at each row, so that neighbouring pieces share a section
    ty = new Float64Array(rows.length),
    tz = new Float64Array(rows.length);
  for (let i = 0; i <= count; i++) {
    const a = rows[Math.max(0, i - 1)],
      b = rows[Math.min(count, i + 1)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    ty[i] = (b[0] - a[0]) / l;
    tz[i] = (b[1] - a[1]) / l;
  }
  // `loose`: measured to the piece's ends too, for a point on the inside of a bend, past where the sections cross
  function search(x, y, z, from, to, most, loose) {
    let best = FAR;
    for (let i = from; i <= to; i++) {
      const here = i * stride,
        next = here + stride,
        // where the point's own section crosses the path: between the planes standing across it at either end
        s0 = (y - data[here]) * ty[i] + (z - data[here + 1]) * tz[i],
        s1 = (data[next] - y) * ty[i + 1] + (data[next + 1] - z) * tz[i + 1];
      if (!loose && ((s0 < 0 && i > 0) || (s1 < 0 && i < count - 1))) continue; // its neighbour holds this point
      held = true;
      const t = s0 < 0 ? 0 : s1 < 0 ? 1 : s0 / (s0 + s1 || 1),
        over = Math.max(0, s0 < 0 ? -s0 : -s1);
      let ay = ty[i] + (ty[i + 1] - ty[i]) * t,
        az = tz[i] + (tz[i + 1] - tz[i]) * t;
      const al = Math.sqrt(ay * ay + az * az) || 1;
      ay /= al;
      az /= al;
      const u = x - data[here + 7] - (data[next + 7] - data[here + 7]) * t,
        v = (y - data[here] - (data[next] - data[here]) * t) * az - (z - data[here + 1] - (data[next + 1] - data[here + 1]) * t) * ay,
        o = v > 0 ? 0 : 1,
        half = Math.max(1e-4, data[here + 4] + (data[next + 4] - data[here + 4]) * t),
        rise = Math.max(1e-4, data[here + 2 + o] + (data[next + 2 + o] - data[here + 2 + o]) * t),
        away = Math.max(Math.abs(u) - half, Math.abs(v) - rise, over) * SURE;
      if (away > most || away > best) continue;
      const side = sectionDistance(u, v, half, rise, data[here + 5 + o] + (data[next + 5 + o] - data[here + 5 + o]) * t),
        d = over > 0 ? (side > 0 ? Math.sqrt(side * side + over * over) : over) : side;
      if (d < best) {
        best = d;
        along = data[here + 8] + (data[next + 8] - data[here + 8]) * t;
      }
    }
    return best;
  }
  function distance(x, y, z, from, to, most) {
    held = false;
    let d = search(x, y, z, from, to, most, false);
    if (!held && last > to - from) d = search(x, y, z, 0, last, most, false); // held by a piece the list leaves out
    return held ? d : search(x, y, z, from, to, most, true);
  }
  return {
    distance,
    boxes: pieceBoxes(
      rows,
      r => [r[7], r[0], r[1]],
      r => r[4],
      r => Math.max(r[2], r[3]),
    ),
  };
}

function muscleOf(part, axes) {
  const flat = part.flat ?? 1,
    rows = resample(part.muscle, 4, part.steps ?? SPLINE_STEPS, axes),
    count = rows.length - 1,
    last = count - 1,
    data = new Float64Array(rows.flat()),
    stride = 5,
    directions = new Float64Array(rows.length * 3), // the muscle's direction at each row, so that neighbouring pieces share a section
    reach = new Float64Array(count * 4), // a ball that holds each piece: its middle and its radius
    whole = [0, 0, 0, 0]; // and one that holds them all
  for (let i = 0; i <= count; i++) {
    const a = rows[Math.max(0, i - 1)],
      b = rows[Math.min(count, i + 1)],
      d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...d) || 1;
    for (let c = 0; c < 3; c++) directions[i * 3 + c] = d[c] / l;
  }
  for (let i = 0; i < count; i++) {
    const [a, b] = [rows[i], rows[i + 1]];
    for (let c = 0; c < 3; c++) reach[i * 4 + c] = (a[c] + b[c]) / 2;
    reach[i * 4 + 3] = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2 + Math.max(1, flat) * Math.max(a[3], b[3]);
  }
  for (let c = 0; c < 3; c++) {
    const v = rows.map(row => row[c]);
    whole[c] = (Math.min(...v) + Math.max(...v)) / 2;
  }
  for (let p = 0; p < reach.length; p += 4)
    whole[3] = Math.max(whole[3], Math.hypot(reach[p] - whole[0], reach[p + 1] - whole[1], reach[p + 2] - whole[2]) + reach[p + 3]);
  // Whether no piece is as near as `most`, by the balls alone: most muscles are too far from a point to matter there, and are not measured. One thinned or
  // broadened across x may be told nearer than it is, by as much as its breadth is changed.
  const unlike = Math.max(flat, 1 / flat);
  function beyond(x, y, z, most) {
    if (most <= 0) return false;
    const far = most * unlike,
      ax = x - whole[0],
      ay = y - whole[1],
      az = z - whole[2];
    if (ax * ax + ay * ay + az * az >= (far + whole[3]) * (far + whole[3])) return true;
    for (let p = 0, end = last * 4; p <= end; p += 4) {
      const m = far + reach[p + 3],
        dx = x - reach[p],
        dy = y - reach[p + 1],
        dz = z - reach[p + 2];
      if (dx * dx + dy * dy + dz * dz < m * m) return false;
    }
    return true;
  }
  function search(x, y, z, from, to, loose) {
    let best = FAR;
    for (let i = from; i <= to; i++) {
      const here = i * stride,
        next = here + stride,
        a = i * 3,
        s0 = (x - data[here]) * directions[a] + (y - data[here + 1]) * directions[a + 1] + (z - data[here + 2]) * directions[a + 2],
        s1 = (data[next] - x) * directions[a + 3] + (data[next + 1] - y) * directions[a + 4] + (data[next + 2] - z) * directions[a + 5];
      if (!loose && ((s0 < 0 && i > 0) || (s1 < 0 && i < count - 1))) continue;
      const t = s0 < 0 ? 0 : s1 < 0 ? 1 : s0 / (s0 + s1 || 1),
        // thinned across x: measured in a space stretched about the muscle's own line
        ex = (x - data[here] - (data[next] - data[here]) * t) / flat,
        ey = y - data[here + 1] - (data[next + 1] - data[here + 1]) * t,
        ez = z - data[here + 2] - (data[next + 2] - data[here + 2]) * t,
        l = Math.sqrt(ex * ex + ey * ey + ez * ez);
      // back to true lengths, by how much of the way out runs across x
      let d = l - (data[here + 3] + (data[next + 3] - data[here + 3]) * t);
      if (flat !== 1 && l > 1e-9) d *= l / Math.sqrt((ex / flat) * (ex / flat) + ey * ey + ez * ez);
      if (d < best) {
        best = d;
        along = data[here + 4] + (data[next + 4] - data[here + 4]) * t;
      }
    }
    return best;
  }
  function distance(x, y, z, from, to, most) {
    if (beyond(x, y, z, most)) return FAR;
    const d = search(x, y, z, from, to, false),
      e = d === FAR && last > to - from ? search(x, y, z, 0, last, false) : d; // held by a piece the list leaves out
    return e === FAR ? search(x, y, z, from, to, true) : e;
  }
  return {
    distance,
    boxes: pieceBoxes(
      rows,
      r => r,
      r => r[3] * flat,
      r => r[3],
    ),
  };
}

const _q = [0, 0, 0];
// The frame of a tilted ellipsoid: a point's place in it, each way over its half-size.
function frameOf(at, radii, tilt = 0, yaw = 0, roll = 0) {
  const cosTilt = Math.cos(tilt),
    sinTilt = Math.sin(tilt),
    cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cosRoll = Math.cos(roll),
    sinRoll = Math.sin(roll);
  return (x, y, z) => {
    const px = x - at[0],
      py = y - at[1],
      pz = z - at[2],
      ax = px * cy - pz * sy,
      az = px * sy + pz * cy,
      by = py * cosTilt + az * sinTilt,
      bz = az * cosTilt - py * sinTilt;
    _q[0] = (ax * cosRoll + by * sinRoll) / radii[0];
    _q[1] = (by * cosRoll - ax * sinRoll) / radii[1];
    _q[2] = bz / radii[2];
  };
}

const reachOf = (at, r) => {
  const m = Math.max(...r);
  return Float64Array.of(at[0] - m, at[0] + m, at[1] - m, at[1] + m, at[2] - m, at[2] + m);
};

function ballOf(part) {
  const { ball, r: radii } = part,
    into = frameOf(ball, radii, part.tilt, part.yaw, part.roll),
    least = Math.min(...radii);
  function distance(x, y, z) {
    into(x, y, z);
    const [a, b, c] = _q,
      f = Math.sqrt(a * a + b * b + c * c);
    along = Math.max(0, Math.min(1, 0.5 - b / 2));
    if (f < 1e-6) return -least;
    const gx = a / radii[0],
      gy = b / radii[1],
      gz = c / radii[2];
    return ((f - 1) * f) / Math.sqrt(gx * gx + gy * gy + gz * gz);
  }
  return { distance, boxes: reachOf(ball, radii) };
}

function swellOf(part) {
  const into = frameOf(part.swell, part.r, part.tilt, part.yaw, part.roll);
  function distance(x, y, z) {
    into(x, y, z);
    const e = _q[0] * _q[0] + _q[1] * _q[1] + _q[2] * _q[2];
    return e >= 1 ? 0 : part.by * (1 - e) * (1 - e);
  }
  return { distance, boxes: reachOf(part.swell, part.r) };
}

const ALMOST = 1e-9; // nothing, but more than none
function creaseOf(part) {
  const { crease, by, r } = part,
    line = muscleOf({ muscle: crease.map(p => [p[0], p[1], p[2], r]) }, 3);
  function distance(x, y, z, from, to) {
    const e = 1 + line.distance(x, y, z, from, to, ALMOST) / r; // how far off the line it is, of its breadth
    if (e >= 1) return 0;
    const i = Math.min(crease.length - 2, along | 0),
      share = crease[i][3] + (crease[i + 1][3] - crease[i][3]) * (along - i);
    return by * share * (1 - e * e) * (1 - e * e);
  }
  return { distance, boxes: line.boxes };
}

// A part as the solid it is: how far off it is from a place, and the boxes round its pieces.
function solidOf(part, axes) {
  if (part.loft) return loftOf(part);
  if (part.muscle) return muscleOf(part, axes);
  if (part.ball) return ballOf(part);
  return part.crease ? creaseOf(part) : swellOf(part);
}

function grow(box, x0, x1, y0, y1, z0, z1) {
  box[0] = Math.min(box[0], x0);
  box[1] = Math.max(box[1], x1);
  box[2] = Math.min(box[2], y0);
  box[3] = Math.max(box[3], y1);
  box[4] = Math.min(box[4], z0);
  box[5] = Math.max(box[5], z1);
}

// Whether a point is within m of a box, and how much further than that it is along the worst axis: less than 0 within.
const boxGap = (b, o, x, y, z, m) => Math.max(b[o] - x, x - b[o + 1], b[o + 2] - y, y - b[o + 3], b[o + 4] - z, z - b[o + 5]) - m;

const ADD = 0,
  CUT = 1,
  SWELL = 2;

/**
 * The field of a creature's parts. A field is asked for its distance hundreds of thousands of times while a body is drawn, and nearly every
 * part is out of reach of any one place: so the field keeps a map of space, made as it is asked, of which pieces of which parts matter where.
 * @param {object[]} parts The parts, in the order they are melted together.
 * @param {object} [o]
 * @param {number} [o.axes] How many of its coordinates space the points of a muscle's curve. Give 3: with 2 (x and y alone, which the shapes
 *   first modelled here were fitted to) a muscle that runs level along the body bulges past its points.
 * @returns {{ at: (x: number, y: number, z: number, near?: Int32Array) => number,
 *   near: (x: number, y: number, z: number, reach: number) => Int32Array,
 *   eachNear: (x: number, y: number, z: number, visit: (part: object, distance: number, along: number) => void) => void, box: number[] }}
 *   `at` is the distance to the skin at a point (less than 0 inside), exact at the skin; `near` lists the parts that can matter within
 *   `reach` of a point, for `at` to measure to those only (it needs none: it keeps lists of its own); `eachNear` visits the solid parts of
 *   the side x > 0 or of the middle about a point near the skin, with how far off each is and how far along its own points; `box` is
 *   [x0, x1, y0, y1, z0, z1], what the solid parts fill.
 */
function createCreatureField(parts, { axes = 2 } = {}) {
  const made = parts.map(part => {
      const solid = solidOf(part, axes),
        // a part that lies wholly off the middle plane has its twin on the other side
        paired =
          part.paired ??
          (part.loft ? part.loft.some(s => s[7]) : (part.muscle ?? part.crease ?? [part.ball ?? part.swell]).some(p => p[0] !== 0));
      return {
        ...solid,
        last: solid.boxes.length / 6 - 1,
        part,
        paired,
        k: part.k ?? 0.02,
        op: part.swell || part.crease ? SWELL : part.cut ? CUT : ADD,
      };
    }),
    box = [FAR, -FAR, FAR, -FAR, FAR, -FAR];
  for (const { op, paired, boxes: b } of made)
    if (op === ADD)
      for (let o = 0; o < b.length; o += 6) grow(box, paired ? Math.min(-b[o + 1], b[o]) : b[o], b[o + 1], ...b.slice(o + 2, o + 6));
  for (const m of made) {
    m.box = [FAR, -FAR, FAR, -FAR, FAR, -FAR];
    for (let o = 0; o < m.boxes.length; o += 6) grow(m.box, ...m.boxes.slice(o, o + 6));
  }
  const all = Int32Array.from(made.flatMap((m, i) => (m.paired ? [i, 0, m.last, ~i, 0, m.last] : [i, 0, m.last]))),
    long = Math.max(box[1] - box[0], box[3] - box[2], box[5] - box[4]),
    maps = CELLS.map(count => ({ cell: long / count, lists: new Map() }));

  // Each part on this side, and its twin's index after all of them: whole, or only its pieces within reach. `among` is a list to choose from, one that reaches further.
  function listed(x, y, z, reach, whole, among) {
    const list = [];
    for (let n = 0; n < among.length; n += LISTED) {
      const twin = among[n] < 0,
        i = twin ? ~among[n] : among[n],
        { boxes, last, k, op, box: all } = made[i],
        m = reach + (op === SWELL ? 0 : k);
      if (boxGap(all, 0, twin ? -x : x, y, z, m) > 0) continue;
      if (whole) {
        list.push(among[n], 0, last);
        continue;
      }
      let from = -1,
        to = -1;
      for (let piece = 0; piece <= last; piece++)
        if (boxGap(boxes, piece * 6, twin ? -x : x, y, z, m) <= 0) {
          if (from < 0) from = piece;
          to = piece;
        }
      if (from >= 0) list.push(among[n], from, to);
    }
    return Int32Array.from(list);
  }
  // (whole parts: a list may be asked at places further off than it reaches, where a groove without the piece it is cut in tells nothing)
  const near = (x, y, z, reach) => listed(x, y, z, reach, true, all);

  // the parts that matter in the cell of a map a point is in, and within three quarters of a cell of it
  function listAt(map, x, y, z) {
    const { cell, lists } = map,
      i = Math.floor(x / cell),
      j = Math.floor(y / cell),
      k = Math.floor(z / cell),
      key = ((i + 512) * 1024 + j + 512) * 1024 + k + 512;
    let list = lists.get(key);
    if (!list) {
      // the coarser map's list there holds all that the finer one's can
      const at = [(i + 0.5) * cell, (j + 0.5) * cell, (k + 0.5) * cell];
      list = listed(...at, cell * 1.25, false, map === maps[1] ? all : listAt(maps[1], ...at));
      lists.set(key, list);
    }
    return list;
  }

  function melted(x, y, z, list) {
    let distance = FAR;
    for (let n = 0; n < list.length; n += LISTED) {
      const twin = list[n] < 0,
        m = made[twin ? ~list[n] : list[n]],
        k = m.k,
        op = m.op,
        v = m.distance(twin ? -x : x, y, z, list[n + 1], list[n + 2], op === CUT ? k - distance : distance + k);
      if (op === SWELL) distance -= v;
      else if (op === CUT) {
        const h = Math.max(0, k - Math.abs(distance + v)) / k;
        distance = Math.max(distance, -v) + h * h * k * 0.25;
      } else {
        const h = Math.max(0, k - Math.abs(distance - v)) / k;
        distance = Math.min(distance, v) - h * h * k * 0.25;
      }
    }
    return distance;
  }
  function at(x, y, z, list = null) {
    if (list) return melted(x, y, z, list);
    for (let m = 0; m < maps.length; m++) {
      const d = melted(x, y, z, listAt(maps[m], x, y, z));
      if (d <= maps[m].cell * 0.75) return d; // no further off than the map's lists reach
    }
    return melted(x, y, z, all);
  }
  function eachNear(x, y, z, visit) {
    const list = listAt(maps[0], x, y, z);
    for (let n = 0; n < list.length; n += LISTED) {
      if (list[n] < 0) continue;
      const m = made[list[n]];
      if (m.op === ADD) visit(m.part, m.distance(x, y, z, list[n + 1], list[n + 2], FAR), along);
    }
  }
  return { at, near, eachNear, parts: made, box };
}

export { createCreatureField };
