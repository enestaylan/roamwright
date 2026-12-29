/**
 * Trace the lines a field crosses zero along, and measure how natural they are: the longest straight run, the sharpest corner,
 * and whether a line crosses itself. Checks of coasts, lakes and field edges use it; nothing drawn does.
 *
 * ```js
 * const [line] = traceZero((x, z) => Math.hypot(x, z) - 60, { x0: -100, z0: -100, size: 200 }, 4);
 * const { run, corner } = measureOutline(line.points, line); // its longest straight run, metres, and its sharpest turn, degrees
 * ```
 *
 * @level matter
 * @need to find where a coast or a field's edge runs dead straight and looks drawn by hand
 * @module
 */

/**
 * The lines along which a field changes sign over a square, each an ordered list of [x, z].
 * @param {(x: number, z: number) => number} fieldAt - The field, such as the signed distance to a shore.
 * @param {{ x0: number, z0: number, size: number }} area - The square.
 * @param {number} step - Metres between the field's samples; a detail smaller than this is not followed.
 * @returns {{ points: [number, number][], closed: boolean }[]} A line that leaves the square is not closed.
 */
export function traceZero(fieldAt, { x0, z0, size }, step) {
  const n = Math.round(size / step) + 1,
    cell = size / (n - 1),
    values = new Float32Array(n * n);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) values[k] = fieldAt(x0 + i * cell, z0 + j * cell) || 1e-6;
  // a crossing lies on an edge of the squares: named by the point it starts from, and whether it runs along x or z
  const links = new Map(),
    link = (a, b) => {
      for (const [p, q] of [
        [a, b],
        [b, a],
      ])
        links.has(p) ? links.get(p).push(q) : links.set(p, [q]);
    };
  for (let j = 0; j + 1 < n; j++)
    for (let i = 0; i + 1 < n; i++) {
      const k = j * n + i,
        a = values[k] > 0,
        b = values[k + 1] > 0,
        c = values[k + n + 1] > 0,
        d = values[k + n] > 0,
        cut = [a !== b && 2 * k, b !== c && 2 * (k + 1) + 1, c !== d && 2 * (k + n), d !== a && 2 * k + 1].filter(e => e !== false);
      if (cut.length === 2) link(cut[0], cut[1]);
      else if (cut.length === 4) {
        // two corners meet across the square: its middle says whether they join
        const joined = values[k] + values[k + 1] + values[k + n] + values[k + n + 1] > 0 === a;
        link(cut[0], cut[joined ? 1 : 3]);
        link(cut[2], cut[joined ? 3 : 1]);
      }
    }
  const pointOf = e => {
    const k = e >> 1,
      to = values[k + (e & 1 ? n : 1)],
      t = values[k] / (values[k] - to),
      i = k % n,
      j = Math.floor(k / n);
    return e & 1 ? [x0 + i * cell, z0 + (j + t) * cell] : [x0 + (i + t) * cell, z0 + j * cell];
  };
  const lines = [],
    seen = new Set(),
    follow = start => {
      const points = [];
      let at = start,
        closed = false;
      while (at !== undefined && !seen.has(at)) {
        seen.add(at);
        points.push(pointOf(at));
        const next = links.get(at);
        at = next.find(e => !seen.has(e));
        if (at === undefined) closed = points.length > 2 && next.includes(start);
      }
      lines.push({ points, closed });
    };
  for (const [e, to] of links) if (to.length === 1 && !seen.has(e)) follow(e);
  for (const e of links.keys()) if (!seen.has(e)) follow(e);
  return lines;
}

/**
 * How ruler-drawn a line looks.
 * @param {[number, number][]} points - The line, its points a few metres apart.
 * @param {object} [options]
 * @param {boolean} [options.closed=true] - Whether its last point joins its first.
 * @param {number} [options.give=6] - Metres a run may stray from its chord and still read as straight.
 * @param {number} [options.arm=60] - Metres of the line either side of a point its corner is measured over.
 * @returns {{ length: number, run: number, runAt: [number, number], corner: number, cornerAt: [number, number], crossings: number }}
 * Its length and its longest straight run in metres, its sharpest turn in degrees, where each lies, and how often it crosses itself.
 */
export function measureOutline(points, { closed = true, give = 6, arm = 60 } = {}) {
  const n = points.length,
    loop = closed ? [...points, ...points] : points,
    along = [0];
  for (let i = 1; i < loop.length; i++) along.push(along[i - 1] + Math.hypot(loop[i][0] - loop[i - 1][0], loop[i][1] - loop[i - 1][1]));
  const out = { length: closed ? along[n] : along[n - 1], run: 0, runAt: points[0], corner: 0, cornerAt: points[0], crossings: 0 };
  if (n < 3) return out;
  const chord = (a, b) => Math.hypot(loop[b][0] - loop[a][0], loop[b][1] - loop[a][1]);
  const straight = (a, b) => {
    const [ax, az] = loop[a],
      dx = loop[b][0] - ax,
      dz = loop[b][1] - az,
      l = Math.hypot(dx, dz) || 1;
    for (let i = a + 1; i < b; i++) if (Math.abs((loop[i][0] - ax) * dz - (loop[i][1] - az) * dx) > give * l) return false;
    return true;
  };
  for (let a = 0, b = 1; a < n; a++) {
    b = Math.max(b, a + 1);
    while (b + 1 < loop.length && b + 1 - a < n && straight(a, b + 1)) b++;
    if (b < loop.length && chord(a, b) > out.run) {
      out.run = chord(a, b);
      out.runAt = loop[a];
    }
  }
  for (let i = 0, a = 0, b = 0; i < loop.length; i++) {
    while (along[i] - along[a + 1] > arm) a++;
    while (b < loop.length && along[b] - along[i] < arm) b++;
    if (b >= loop.length) break;
    if (along[i] < arm) continue;
    const before = Math.atan2(loop[i][1] - loop[a][1], loop[i][0] - loop[a][0]),
      after = Math.atan2(loop[b][1] - loop[i][1], loop[b][0] - loop[i][0]),
      turn = Math.abs(((after - before + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * (180 / Math.PI);
    if (turn > out.corner) {
      out.corner = turn;
      out.cornerAt = loop[i];
    }
  }
  out.crossings = crossings(points, closed);
  return out;
}

// How many pairs of a line's segments cross, asked only of those that share a square.
function crossings(points, closed) {
  const n = points.length,
    last = closed ? n : n - 1,
    squares = new Map(),
    side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  let longest = 1;
  for (let i = 0; i < last; i++) {
    const a = points[i],
      b = points[(i + 1) % n];
    longest = Math.max(longest, Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
  }
  for (let i = 0; i < last; i++) {
    const key = `${Math.floor(points[i][0] / longest)} ${Math.floor(points[i][1] / longest)}`;
    squares.has(key) ? squares.get(key).push(i) : squares.set(key, [i]);
  }
  let count = 0;
  for (let i = 0; i < last; i++) {
    const a = points[i],
      b = points[(i + 1) % n],
      cx = Math.floor(a[0] / longest),
      cz = Math.floor(a[1] / longest);
    for (let x = cx - 2; x <= cx + 2; x++)
      for (let z = cz - 2; z <= cz + 2; z++)
        for (const j of squares.get(`${x} ${z}`) ?? []) {
          if (j <= i + 1 || (closed && i === 0 && j === n - 1)) continue;
          const c = points[j],
            d = points[(j + 1) % n];
          if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) count++;
        }
  }
  return count;
}
