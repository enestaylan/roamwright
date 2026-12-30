// What looks geometric in a heap of triangles, by measure: the pure part of `natural-forms.cjs`, which gives it what a page draws near its visitor.
// No function here needs a page or Three.js. They stand in the page by their own text (`FORM_FAULTS`), so each uses only its arguments
// and the other functions of this list.
//
// A soup is `{ name, position, normal, worn, weight }`: triangles in metres, nine numbers each, with the normals they are lit by. `worn` says of each
// which of its three sides its material wears round (1, 2 and 4, added together): such a side has no edge. Four faults are told:
//
// - `edge`: an outward edge as sharp as a knife, where stone, wood, plaster and metal are worn round;
// - `round`: a corner in the outline of a thing that is lit as if it were round;
// - `facet`: flat faces that meet at a blunt angle and are lit apart, as on a rock or a leaf made of few triangles;
// - `kink`: a line on the ground (a kerb, the rim of a path, a shore) that turns at one point.
//
// Each has its length in metres and what the eye has of it, `seen`: the pixels of the picture that a natural form would draw otherwise.
'use strict';

const FORM_LIMITS = Object.freeze({
  reach: 60, // metres from the eye
  focal: 2316, // pixels to one radian: a picture 2160 high, drawn at 50 degrees
  least: 0.6, // pixels a fault must measure across its line, or no eye finds it
  wear: 0.012, // metres that a worn edge is round by
  weld: 0.002, // metres within which two corners are one
  sharp: 40, // degrees between two faces that make an edge
  blunt: 9, // degrees from which a flat facet is told from its neighbour
  smooth: 14, // degrees between the lights of two faces that are lit as one
  turn: 6, // degrees a line on the ground may turn at a point
  corner: 50, // from here on a turn is a corner, meant as one
});

/** The corners of a soup with one number for each place: `ids`, one to a vertex, for places within 65 m of the eye on every axis. */
function weldCorners(position, [ex, ey, ez], weld) {
  const ids = new Uint32Array(position.length / 3),
    known = new Map(),
    half = 32768,
    at = (value, middle) => Math.max(0, Math.min(65535, Math.round((value - middle) / weld) + half));
  for (let i = 0; i < ids.length; i++) {
    const key = at(position[i * 3], ex) + 65536 * (at(position[i * 3 + 1], ey) + 65536 * at(position[i * 3 + 2], ez));
    let id = known.get(key);
    if (id === undefined) known.set(key, (id = known.size));
    ids[i] = id;
  }
  return { ids, count: known.size };
}

/** The way each triangle faces, three numbers each, and its least height in metres (`narrow`), which tells how fine a round thing is cut. */
function facesOf(position) {
  const count = position.length / 9,
    facing = new Float32Array(count * 3),
    narrow = new Float32Array(count);
  for (let t = 0; t < count; t++) {
    const o = t * 9,
      ax = position[o + 3] - position[o], ay = position[o + 4] - position[o + 1], az = position[o + 5] - position[o + 2],
      bx = position[o + 6] - position[o], by = position[o + 7] - position[o + 1], bz = position[o + 8] - position[o + 2],
      x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx,
      twice = Math.hypot(x, y, z),
      longest = Math.max(Math.hypot(ax, ay, az), Math.hypot(bx, by, bz), Math.hypot(bx - ax, by - ay, bz - az)); // prettier-ignore
    if (twice < 1e-10) continue; // a sliver without a face
    facing.set([x / twice, y / twice, z / twice], t * 3);
    narrow[t] = twice / longest;
  }
  return { facing, narrow };
}

/** Every edge two or fewer triangles share: which corners it joins and which triangles lie at it, -1 for none. More than two are no edge of a form. */
function edgesOf(ids) {
  const edges = new Map();
  for (let i = 0; i < ids.length; i++) {
    const to = i % 3 === 2 ? i - 2 : i + 1,
      a = ids[i],
      b = ids[to];
    if (a === b) continue;
    const key = a < b ? a * 67108864 + b : b * 67108864 + a,
      known = edges.get(key);
    if (!known) edges.set(key, [i, to, -1, -1, 1]);
    else {
      if (known[4] === 1) [known[2], known[3]] = [a === ids[known[0]] ? i : to, a === ids[known[0]] ? to : i];
      known[4]++;
    }
  }
  return edges;
}

/**
 * The faults of one soup.
 *
 * @param {{ position: Float32Array, normal: Float32Array, weight?: number }} soup Its triangles; `weight`, how many like each one stand for.
 * @param {number[]} eye Where the visitor's eye is, `[x, y, z]`.
 * @param {(x: number, y: number, z: number) => boolean} isSeen Whether nothing stands between the eye and a point.
 * @param {typeof FORM_LIMITS} limits
 * @returns {Record<'edge' | 'round' | 'facet' | 'kink', { metres: number, seen: number, count: number, worst: object | null }>}
 */
function faultsOf({ position, normal, worn, weight = 1 }, eye, isSeen, limits) {
  const found = Object.fromEntries(['edge', 'round', 'facet', 'kink'].map(kind => [kind, { metres: 0, seen: 0, count: 0, worst: null }])),
    { ids } = weldCorners(position, eye, limits.weld),
    { facing, narrow } = facesOf(position),
    cos = degrees => Math.cos((degrees * Math.PI) / 180),
    // the angle between two rows of three numbers
    between = (p, i, q, j) => {
      const dot = p[i] * q[j] + p[i + 1] * q[j + 1] + p[i + 2] * q[j + 2];
      return (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
    },
    isWorn = (p, q) => (worn[Math.floor(p / 3)] >> (Math.abs(p - q) === 1 ? Math.min(p, q) % 3 : 2)) & 1,
    lines = new Map(), // by corner, the edges of the ground's outlines that end there
    tell = (kind, [x, y, z], length, across, angle) => {
      const far = Math.max(0.5, Math.hypot(x - eye[0], y - eye[1], z - eye[2])),
        wide = (across / far) * limits.focal;
      if (far > limits.reach || wide < limits.least || !isSeen(x, y, z)) return;
      const seen = wide * (length / far) * limits.focal * weight,
        one = found[kind];
      one.metres += length * weight;
      one.seen += seen;
      one.count += weight;
      if (!one.worst || seen > one.worst.seen) one.worst = { seen, at: [x, y, z], far, length, across, angle };
    };
  // an edge: its two corners in one triangle, and the same two in the other
  for (const [from, to, alike, other, faces] of edgesOf(ids).values()) {
    if (faces > 2) continue;
    const start = from * 3, end = to * 3,
      dx = position[end] - position[start], dy = position[end + 1] - position[start + 1], dz = position[end + 2] - position[start + 2],
      length = Math.hypot(dx, dy, dz),
      middle = [position[start] + dx / 2, position[start + 1] + dy / 2, position[start + 2] + dz / 2],
      first = Math.floor(from / 3),
      second = faces === 2 ? Math.floor(alike / 3) : -1,
      isGround = facing[first * 3 + 1] > 0.9 || (second >= 0 && facing[second * 3 + 1] > 0.9),
      angle = second < 0 ? 180 : between(facing, first * 3, facing, second * 3); // prettier-ignore
    if (length < 0.004) continue;
    if (isGround && (second < 0 || angle > limits.sharp) && Math.abs(dy) < length * 0.35)
      for (const [corner, turned] of [
        [from, 1],
        [to, -1],
      ]) {
        const ends = lines.get(ids[corner]) ?? [];
        ends.push({ x: dx * turned, z: dz * turned, length, at: corner * 3 });
        lines.set(ids[corner], ends);
      }
    if (second < 0) continue;
    // outward, where the other triangle's far corner lies behind this one's face
    const third = (second * 3 + [0, 1, 2].find(k => second * 3 + k !== alike && second * 3 + k !== other)) * 3,
      behind = facing[first * 3] * (position[third] - middle[0]) + facing[first * 3 + 1] * (position[third + 1] - middle[1]) + facing[first * 3 + 2] * (position[third + 2] - middle[2]); // prettier-ignore
    if (behind > -1e-4) continue;
    const toEye = f => facing[f * 3] * (eye[0] - middle[0]) + facing[f * 3 + 1] * (eye[1] - middle[1]) + facing[f * 3 + 2] * (eye[2] - middle[2]), // prettier-ignore
      lit = Math.max(between(normal, from * 3, normal, alike * 3), between(normal, to * 3, normal, other * 3)),
      slim = Math.min(narrow[first], narrow[second]),
      bulge = (slim / 2) * Math.tan((angle * Math.PI) / 720); // how far from round outline stands off its two chords
    if (toEye(first) < 0 && toEye(second) < 0) continue;
    if (angle > limits.sharp && lit > limits.sharp && worn && isWorn(from, to) && isWorn(alike, other)) continue;
    if (angle > limits.sharp && lit > limits.sharp) tell('edge', middle, length, Math.min(limits.wear, slim * 0.2), angle);
    else if (lit < limits.smooth && angle > limits.blunt) {
      // only where the outline runs: one of the two faces turned away
      if (toEye(first) < 0 !== toEye(second) < 0) tell('round', middle, length, bulge, angle);
    } else if (angle > limits.blunt && lit > limits.blunt) tell('facet', middle, length, Math.min(0.05, slim * 0.25), angle);
  }
  const straight = cos(limits.turn),
    corner = cos(limits.corner);
  for (const ends of lines.values()) {
    if (ends.length !== 2) continue;
    const [p, q] = ends,
      along = -(p.x * q.x + p.z * q.z) / (Math.hypot(p.x, p.z) * Math.hypot(q.x, q.z) || 1);
    if (along > straight || along < corner) continue;
    const short = Math.min(p.length, q.length),
      turn = Math.acos(along);
    tell('kink', [position[p.at], position[p.at + 1] + 0.02, position[p.at + 2]], short, (short / 2) * Math.tan(turn / 4), (turn * 180) / Math.PI); // prettier-ignore
  }
  return found;
}

/**
 * What stands nearest the eye all round, as six pictures of distances: `draw(position)` lays a soup in it, `isSeen(x, y, z)` asks.
 *
 * @param {number[]} eye
 * @param {number} [size=900] Points along each side of a picture.
 */
function createSightSphere([ex, ey, ez], size = 900) {
  const far = Array.from({ length: 6 }, () => new Float32Array(size * size)), // one over the distance along the picture's axis
    AXES = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 0, 2, 1], [1, 0, 2, -1], [2, 0, 1, 1], [2, 0, 1, -1]]; // prettier-ignore
  const NEAR = 0.05;
  function lay(sheet, corners) {
    // a fan of a polygon cut at the near plane; corners: [across, up, 1 / depth]
    for (let k = 1; k + 1 < corners.length; k++) {
      const [first, second, third] = [corners[0], corners[k], corners[k + 1]],
        area = (second[0] - first[0]) * (third[1] - first[1]) - (third[0] - first[0]) * (second[1] - first[1]);
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(first[0], second[0], third[0]))),
        x1 = Math.min(size - 1, Math.floor(Math.max(first[0], second[0], third[0]))),
        y0 = Math.max(0, Math.ceil(Math.min(first[1], second[1], third[1]))),
        y1 = Math.min(size - 1, Math.floor(Math.max(first[1], second[1], third[1])));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const u = ((second[0] - x) * (third[1] - y) - (third[0] - x) * (second[1] - y)) / area,
            v = ((third[0] - x) * (first[1] - y) - (first[0] - x) * (third[1] - y)) / area,
            w = 1 - u - v;
          if (u < 0 || v < 0 || w < 0) continue;
          const near = u * first[2] + v * second[2] + w * third[2];
          if (near > sheet[y * size + x]) sheet[y * size + x] = near;
        }
    }
  }
  const spot = (value, depth) => (value / depth / 2 + 0.5) * (size - 1);
  return {
    draw(position) {
      const corner = [[], [], []];
      for (let o = 0; o < position.length; o += 9) {
        for (let k = 0; k < 3; k++) corner[k] = [position[o + k * 3] - ex, position[o + k * 3 + 1] - ey, position[o + k * 3 + 2] - ez];
        AXES.forEach(([axis, side, up, sign], face) => {
          const depths = corner.map(c => c[axis] * sign);
          if (depths[0] < NEAR && depths[1] < NEAR && depths[2] < NEAR) return;
          for (const other of [side, up]) {
            if (
              corner.every((c, k) => c[other] > Math.max(depths[k], NEAR)) ||
              corner.every((c, k) => -c[other] > Math.max(depths[k], NEAR))
            )
              return;
          }
          const cut = [];
          for (let k = 0; k < 3; k++) {
            const [c, n] = [corner[k], corner[(k + 1) % 3]],
              [dc, dn] = [depths[k], depths[(k + 1) % 3]];
            if (dc >= NEAR) cut.push([spot(c[side], dc), spot(c[up], dc), 1 / dc]);
            if (dc >= NEAR !== dn >= NEAR) {
              const s = (NEAR - dc) / (dn - dc);
              cut.push([spot(c[side] + (n[side] - c[side]) * s, NEAR), spot(c[up] + (n[up] - c[up]) * s, NEAR), 1 / NEAR]);
            }
          }
          lay(far[face], cut);
        });
      }
    },
    isSeen(x, y, z) {
      const way = [x - ex, y - ey, z - ez],
        size3 = way.map(Math.abs),
        axis = size3.indexOf(Math.max(...size3)),
        depth = size3[axis],
        face = axis * 2 + (way[axis] < 0 ? 1 : 0),
        [, side, up] = AXES[face],
        px = Math.max(1, Math.min(size - 2, Math.round(spot(way[side], depth)))),
        py = Math.max(1, Math.min(size - 2, Math.round(spot(way[up], depth))));
      // the point itself lies on a form: it is seen where any point beside it is as far or farther
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) if (far[face][(py + j) * size + px + i] <= 1 / (depth * 0.985 - 0.03)) return true;
      return false;
    },
  };
}

/** Sums the faults of soups by name, the worst first: `[{ name, edge, round, facet, kink, seen }]`. */
function faultTable(rows) {
  const byName = new Map();
  for (const { name, faults } of rows) {
    const known = byName.get(name);
    if (!known) byName.set(name, { name, ...faults });
    else
      for (const [kind, { metres, seen, count, worst }] of Object.entries(faults)) {
        const sum = known[kind];
        sum.metres += metres;
        sum.seen += seen;
        sum.count += count;
        if (worst && (!sum.worst || worst.seen > sum.worst.seen)) sum.worst = worst;
      }
  }
  return [...byName.values()]
    .map(row => ({ ...row, seen: row.edge.seen + row.round.seen + row.facet.seen + row.kink.seen }))
    .sort((a, b) => b.seen - a.seen);
}

/** The functions of this file that a page needs, by name, in any order. */
const FORM_FAULTS = [weldCorners, facesOf, edgesOf, faultsOf, createSightSphere, faultTable];

module.exports = { FORM_FAULTS, FORM_LIMITS, createSightSphere, faultTable, faultsOf };
