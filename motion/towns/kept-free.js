/**
 * A place kept free of people for a while: before the eyes of whoever opens a world, and between them and what they look at. Ways on foot are bent round it (`createFootLayer`), nobody stays, comes
 * out or keeps a post in it, and after its time it is ground like any other. A whole world makes one of its opening view and gives it to its people as `free`.
 *
 * ```js
 * const free = keptBefore({ eye: [0, 1.7, 0], look: [0, 2, 9] }, { wide: 5 }), // about the eye, and to 5 m broad where it looks
 *   people = createPlacePeople({ ways: [{ line: [[-20, 4], [20, 4]] }], doors: [{ x: -20, z: 4 }, { x: 20, z: 4 }], heightAt: () => 0, count: 12, free });
 * free.begin(); // the visitor sees it: its time runs
 * free.pass(1 / 60); // each frame
 * people.update(1 / 60);
 * console.log(free.isKept(), free.holds(0, 5)); // true true
 * ```
 *
 * @level part
 * @need nobody who walks or stands before the eye as a world opens
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';

/** What is kept free unless told otherwise. */
export const KEPT_FREE = Object.freeze({
  near: 6, // metres about the eye
  wide: 4, // metres across where it looks
  far: 14, // metres off, past which nobody hides what is looked at
  seconds: 30, // since the visitor sees it
  under: 5, // metres over the ground: from higher one looks over people's heads
});

const ROUND = 20, // corners of the round about the eye
  STEP = 0.7, // metres between two points of a way round it
  OUT = [0.15, 1.8], // metres outside it they go, each by their own
  RISE = 0.4; // metres from one point to the next over which nobody steps

/**
 * Keeps what is before a view free.
 *
 * @param {{ eye: number[], look: number[] }} view Where the eye is and what it looks at, `[x, metres over the ground, z]`.
 * @param {Partial<typeof KEPT_FREE>} [how={}] What is unlike `KEPT_FREE`.
 * @returns {?ReturnType<typeof keepFree>} Null for an eye that looks over people's heads.
 */
export function keptBefore({ eye, look }, how = {}) {
  const { near, wide, far, seconds, under } = { ...KEPT_FREE, ...how };
  if (eye[1] > under) return null;
  const [x, z] = [eye[0], eye[2]],
    [dx, dz] = [look[0] - x, look[2] - z],
    off = Math.hypot(dx, dz) || 1,
    to = Math.min(off, far),
    [ux, uz] = [dx / off, dz / off],
    half = ((wide / 2) * to) / off,
    outlineBy = spare => {
      const round = Array.from({ length: ROUND }, (_, i) => {
          const angle = (i / ROUND) * Math.PI * 2,
            r = (near + spare) / Math.cos(Math.PI / ROUND); // (its sides, not its corners, are as far off as is told)
          return [x + Math.sin(angle) * r, z + Math.cos(angle) * r];
        }),
        ends = [-1, 1].map(side => {
          const [along, across] = [to + spare, side * (half + spare)];
          return [x + ux * along - uz * across, z + uz * along + ux * across];
        });
      return hullOf([...round, ...ends]);
    };
  return keepFree(outlineBy, { seconds });
}

// The outline round points: the corners from which all others lie to one side.
function hullOf(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    turns = ([ax, az], [bx, bz], [cx, cz]) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax),
    half = list => {
      const kept = [];
      for (const point of list) {
        while (kept.length > 1 && turns(kept.at(-2), kept.at(-1), point) <= 1e-9) kept.pop();
        kept.push(point);
      }
      return kept.slice(0, -1);
    };
  return [...half(sorted), ...half(sorted.reverse())];
}

// Where a line from `a` to `b` goes over an outline: the shares of the line, in order, each with its place along the outline.
function crossings(outline, [ax, az], [bx, bz]) {
  const found = [],
    [dx, dz] = [bx - ax, bz - az];
  outline.forEach(([cx, cz], i) => {
    const [ex, ez] = outline[(i + 1) % outline.length],
      [sx, sz] = [ex - cx, ez - cz],
      over = dx * sz - dz * sx;
    if (Math.abs(over) < 1e-12) return;
    const share = ((cx - ax) * sz - (cz - az) * sx) / over,
      on = ((cx - ax) * dz - (cz - az) * dx) / over;
    if (share >= 0 && share <= 1 && on >= 0 && on < 1) found.push({ share, side: i, on });
  });
  return found.sort((a, b) => a.share - b.share);
}

/**
 * Keeps an outline free.
 *
 * @param {(spare: number) => number[][]} outlineBy Its corners `[x, z]`, bulging outwards all round, or as many metres outside it as are asked for.
 * @param {{ seconds?: number }} [o] How long, since `begin`: 30 seconds unless told.
 * @returns {{ begin: () => void, pass: (seconds: number) => void, isKept: () => boolean, holds: (x: number, z: number) => boolean, meets: (points: number[][]) => boolean, clear: (at: { x: number, z: number }) => object,
 *   round: (points: number[][], o: { isOpen: (x: number, z: number) => boolean, heightAt: (x: number, z: number) => number, own?: number }) => ?number[][] }} `begin` sets its time going, `pass` lets it go
 *   by; `isKept` is true until it is over, and from then on it holds nothing and bends nothing. `holds` tells of a point, `meets` of a line `[x, z]`; `clear` moves a point `{ x, z }` out of it;
 *   `round` leads a line round it, on the side that is open and shorter, each by their `own` 0 to 1 a little further out: null where neither is.
 */
export function keepFree(outlineBy, { seconds = KEPT_FREE.seconds } = {}) {
  const edge = outlineBy(0),
    beyond = outlineBy(OUT[0]); // where whoever is moved out of it is set
  let left = seconds,
    isSeen = false;
  const isKept = () => left > 0,
    inside = (outline, [x, z]) => insidePolygon(outline, x, z),
    holds = (x, z) => isKept() && inside(edge, [x, z]);
  function meets(points) {
    if (!isKept()) return false;
    return points.some((point, i) => inside(edge, point) || (i > 0 && crossings(edge, points[i - 1], point).length > 0));
  }
  function clear(at) {
    if (!holds(at.x, at.z)) return at;
    let least = Infinity;
    const { x, z } = at;
    beyond.forEach(([ax, az], i) => {
      const [bx, bz] = beyond[(i + 1) % beyond.length],
        [dx, dz] = [bx - ax, bz - az],
        share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
        off = Math.hypot(ax + dx * share - x, az + dz * share - z);
      if (off < least) [least, at.x, at.z] = [off, ax + dx * share, az + dz * share];
    });
    return at;
  }

  // Along an outline from one place on it to another, forwards or back.
  function along(outline, from, to, forwards) {
    const { length } = outline,
      points = [placeOn(outline, from)],
      isAhead = forwards ? to.side === from.side && to.on >= from.on : to.side === from.side && to.on <= from.on;
    if (!isAhead)
      for (let k = 0, side = from.side; k < length; k++) {
        points.push(outline[forwards ? (side + 1) % length : side]);
        side = (side + (forwards ? 1 : length - 1)) % length;
        if (side === to.side) break;
      }
    points.push(placeOn(outline, to));
    return stepped(points);
  }
  function wayRound(outline, from, to, { isOpen, heightAt }) {
    let best = null;
    for (const forwards of [true, false]) {
      const points = along(outline, from, to, forwards),
        isFree = points.every(([x, z], i) => isOpen(x, z) && (!i || Math.abs(heightAt(x, z) - heightAt(...points[i - 1])) < RISE));
      if (isFree && (!best || points.length < best.length)) best = points;
    }
    return best;
  }
  function round(points, { isOpen, heightAt, own = 0 }) {
    if (!meets(points)) return points;
    // each as far out as is their own; where that is not open, along its very edge
    for (const spare of [OUT[0] + (OUT[1] - OUT[0]) * own, OUT[0]]) {
      const outline = outlineBy(spare),
        led = lead(outline, points, { isOpen, heightAt });
      if (led) return led;
    }
    return null;
  }
  // A line that begins or ends inside goes straight out, or in.
  function lead(outline, points, ground) {
    const led = [];
    let from = inside(outline, points[0]) ? 'within' : null;
    led.push(points[0]);
    for (let i = 1; i < points.length; i++) {
      for (const met of crossings(outline, points[i - 1], points[i])) {
        if (from === null) {
          from = met;
          continue;
        }
        if (from !== 'within') {
          const bent = wayRound(outline, from, met, ground);
          if (!bent) return null;
          led.push(...bent);
        }
        from = null;
      }
      if (from === null) led.push(points[i]);
    }
    if (from !== null && from !== 'within') led.push(placeOn(outline, from));
    if (from !== null) led.push(points.at(-1));
    return led;
  }
  return {
    ...{ isKept, holds, meets, clear, round },
    begin: () => void (isSeen = true),
    pass(gone) {
      if (isSeen) left -= gone;
    },
  };
}

const placeOn = (outline, { side, on }) => {
  const [[ax, az], [bx, bz]] = [outline[side], outline[(side + 1) % outline.length]];
  return [ax + (bx - ax) * on, az + (bz - az) * on];
};
const stepped = points =>
  points.flatMap((to, i) => {
    if (!i) return [to];
    const [ax, az] = points[i - 1],
      many = Math.max(1, Math.ceil(Math.hypot(to[0] - ax, to[1] - az) / STEP));
    return Array.from({ length: many }, (_, k) => [ax + ((to[0] - ax) * (k + 1)) / many, az + ((to[1] - az) * (k + 1)) / many]);
  });
