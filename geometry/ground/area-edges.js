/**
 * The stones along the edges of a ground's areas: a kerb, the rim of a bed or a pool, the wall that holds a terrace, or the bare step where two
 * levels meet. All are one thing: a beam that follows both sides, as high as the higher of them and what it is told to stand over it. `layGround`
 * (laid-ground.js) says what lies on either side; here is where each beam runs, and its faces. Worker-safe.
 *
 * @level matter
 * @module
 */
import { wallFrame } from '../builder/city-surface.js';

const OUTWARD = 0.05, // metres past an edge at which is asked what lies there
  ASKED = 0.5, // metres along an edge between two such questions
  HALVED = 5, // times the place where the answer changes is halved in on
  STRETCH = 2, // metres of an edge laid at once
  FOOT = 0.2; // metres a kerb or a wall goes down into the ground

/**
 * @typedef {object} Beam A straight piece of an edge, as {@link beamsAlong} gives it.
 * @property {number[]} from `[x, z]`, where it begins; the area lies to its left. @property {number[]} to Where it ends.
 * @property {number} length Metres. @property {number} width How broad it is, into the area; 0 for a bare step.
 * @property {number[]} low How low it goes at both ends, metres. @property {number[]} top How high it stands there.
 * @property {number[]} inset How far its inner side is drawn in at both ends, so that two meet at a corner on one line.
 * @property {number} starts How far along its edge it begins, metres. @property {*} there What lies beside it.
 */

/**
 * Where along a line what lies beside it changes.
 *
 * @param {number} long Metres.
 * @param {(along: number) => *} ask What lies beside it there.
 * @returns {{ from: number, to: number, there: * }[]}
 */
export function stretchesOf(long, ask) {
  const count = Math.max(1, Math.ceil(long / ASKED)),
    runs = [];
  let was = null,
    wasAt = 0;
  for (let i = 0; i < count; i++) {
    const along = (long * (i + 0.5)) / count,
      there = ask(along);
    if (!runs.length) runs.push({ from: 0, to: long, there });
    else if (there !== was) {
      let [low, high] = [wasAt, along];
      for (let k = 0; k < HALVED; k++) {
        const middle = (low + high) / 2;
        if (ask(middle) === was) low = middle;
        else high = middle;
      }
      runs.at(-1).to = high;
      runs.push({ from: high, to: long, there });
    }
    was = there;
    wasAt = along;
  }
  return runs;
}

/**
 * The beams along one line of an area, which lies to its left.
 *
 * @param {object} o
 * @param {number[][]} o.line `[x, z]` points. @param {boolean} o.closed Whether its last point goes on to the first.
 * @param {number} o.width How broad the beam is, into the area.
 * @param {(x: number, z: number) => *} o.beyond What lies at a place outside, or null where nothing is to be laid; asked just past the edge.
 * @param {(there: *, x: number, z: number) => number[]} o.levels `[low, top]` of the beam at a place of the edge, beside what lies there.
 * @returns {Beam[]}
 */
export function beamsAlong({ line, closed, width, beyond, levels }) {
  const beams = [],
    many = closed ? line.length : line.length - 1,
    wayOf = i => {
      const [a, b] = [line[(i + line.length) % line.length], line[(i + 1) % line.length]];
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    },
    // over 0 at a corner that bulges out of the area
    insetAt = i => {
      if (!closed && (i <= 0 || i >= line.length - 1)) return 0;
      const turn = wayOf(i - 1) - wayOf(i);
      return width * Math.max(-3, Math.min(3, Math.tan(Math.atan2(Math.sin(turn), Math.cos(turn)) / 2)));
    };
  for (let i = 0; i < many; i++) {
    const [a, b] = [line[i], line[(i + 1) % line.length]],
      { frame, length } = wallFrame(a, b, 0);
    if (length < 1e-3) continue;
    const at = (along, out) => [a[0] + frame.ax * along + frame.nx * out, a[1] + frame.az * along + frame.nz * out],
      ends = [insetAt(i), insetAt(i + 1)].map(inset => Math.min(inset, length * 0.49));
    for (const { from, to, there } of stretchesOf(length, along => beyond(...at(along, OUTWARD), ...at(along, -OUTWARD)))) {
      if (there === null || to - from < 0.01) continue;
      const count = Math.max(1, Math.round((to - from) / STRETCH));
      for (let k = 0; k < count; k++) {
        const [u0, u1] = [k, k + 1].map(n => from + ((to - from) * n) / count),
          [p0, p1] = [at(u0, 0), at(u1, 0)],
          [[low0, top0], [low1, top1]] = [levels(there, ...p0), levels(there, ...p1)];
        beams.push({
          ...{ from: p0, to: p1, length: u1 - u0, width, there },
          ...{ low: [low0 - FOOT, low1 - FOOT], top: [top0, top1] },
          inset: [u0 === 0 ? ends[0] : 0, u1 === length ? ends[1] : 0],
          starts: u0,
        });
      }
    }
  }
  return beams;
}

/**
 * The ground a beam stands on.
 *
 * @param {Beam} beam
 * @returns {number[][]}
 */
export function beamOutline(beam) {
  const { from, to, width, inset, length } = beam,
    { frame } = wallFrame(from, to, 0),
    at = (u, out) => [from[0] + frame.ax * u + frame.nx * out, from[1] + frame.az * u + frame.nz * out];
  return [at(0, 0), at(length, 0), at(length - inset[1], -width), at(inset[0], -width)];
}

/**
 * Adds a beam's faces.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What they are added to, its stuff set.
 * @param {Beam} beam
 * @param {number} [nose=0] How far the exposed upper edge is rounded off, metres.
 * @param {boolean} [inside=false] Round the lip facing into the area, as on a road below its pavement.
 */
export function buildBeam(faces, beam, nose = 0, inside = false) {
  const { from, to, length, width, low, top, inset, starts } = beam,
    { frame } = wallFrame(from, to, 0),
    along = corners => corners.map(([u, v, out]) => [u + starts, Math.abs(corners[0][1] - corners[2][1]) < 0.02 ? out : v]);
  faces.place(frame, faces.view);
  const add = corners => faces.face(corners, along(corners));
  const round = Math.min(nose, width / 2),
    outer = inside ? 0 : round,
    inner = inside ? round : 0;
  add([[0, low[0], 0], [length, low[1], 0], [0, top[0] - outer, 0], [length, top[1] - outer, 0]]); // prettier-ignore
  if (!width) return;
  // Follow the mitre at each end all the way round the lip, including on a tight bend.
  const point = (end, depth, down) => {
    const drawn = (inset[end] * depth) / width;
    return [end ? length - drawn : drawn, top[end] - down, -depth];
  };
  if (round) {
    const bent = round * (1 - Math.SQRT1_2),
      rows = [
        [0, round, 0, 1],
        [bent, bent, 1, 1],
        [round, 0, 1, 0],
      ]; // `[in, down, how far it looks up, out]` // prettier-ignore
    const first = inside ? 1 : 0,
      sign = inside ? -1 : 1;
    for (let k = 0; k < 2; k++) {
      const [[in0, down0, up0, out0], [in1, down1, up1, out1]] = [rows[k], rows[k + 1]],
        a = inside ? width - in0 : in0,
        b = inside ? width - in1 : in1,
        corners = [point(first, a, down0), point(1 - first, a, down0), point(first, b, down1), point(1 - first, b, down1)],
        n0 = [0, up0, sign * out0],
        n1 = [0, up1, sign * out1];
      faces.face(
        corners,
        corners.map(([u, v, out]) => [u + starts, v - sign * out]),
        [n0, n0, n1, n1],
      );
    }
  }
  add([[length - inset[1], low[1], -width], [inset[0], low[0], -width], point(1,width,inner), point(0,width,inner)]); // prettier-ignore
  add([point(0, outer, 0), point(1, outer, 0), point(0, width - inner, 0), point(1, width - inner, 0)]);
}

/**
 * Adds the bare face of a step between two levels, seen from the lower.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to, its stuff set.
 * @param {Beam} beam One of no width.
 * @param {boolean} isInner Whether the area is the lower side.
 */
export function buildStep(faces, beam, isInner) {
  const { from, to, length, low, top, starts } = beam;
  faces.place(wallFrame(from, to, 0).frame, faces.view);
  const corners = [[0, low[0], 0], [length, low[1], 0], [0, top[0], 0], [length, top[1], 0]], // prettier-ignore
    seen = isInner ? [corners[1], corners[0], corners[3], corners[2]] : corners;
  faces.face(
    seen,
    seen.map(([u, v]) => [u + starts, v]),
  );
}
