/**
 * What a net of roads covers, as it is built: strips along their lines, and wherever two of them, or a road and a yard, come together the corner between them rounded as a car
 * turns, the nose of an island round, a strip too narrow to stand between two roads gone. Its edge comes as closed lines for one kerb that runs on without a gap. Worker-safe.
 *
 * ```js
 * const roads = smoothRoads([
 *     { line: [[-60, 0], [60, 0]], width: 7 },
 *     { line: [[0, 0], [0, 50]], width: 6 },
 *   ]),
 *   { areas, kerbs } = roadSurface({ roads });
 * layGround({
 *   heightAt: () => 0,
 *   rect: { x0: -40, z0: -20, x1: 40, z1: 40 },
 *   areas: areas.map(({ road, ...area }) => ({ ...area, surface: 'asphalt', colour: 0x515255, rise: -0.13, group: 'road', edge: false })),
 *   kerbs: kerbs.map(line => ({ line, group: 'road', width: 0.18 })),
 * });
 * ```
 *
 * @level matter
 * @need roads that meet with round corners, and one unbroken kerb along them all
 * @module
 */
import { insidePolygon, polygonArea } from '../../math/plane/polygon.js';
import { squaresWithin } from '../../math/plane/polygon-cut.js';
import { chainRoads, roundCorners } from './smooth-roads.js';

const CELL = 4, // metres, of the squares in which stretches are filed
  REACH = 9.5, // metres from a road at which nothing of it is felt any more
  LEAST = 1.2, // the radius by which two edges that face one another close: what is narrower than 0.6 of it goes
  APART = 8, // metres along a road between two parts of it that count as two roads
  TAPER = 9, // metres either side of where a road grows broader
  STEP = 0.6, // metres between two places at which it is asked how far the roads are
  LOOKED = 2.5, // metres along a road between two looks for its edge
  EASE = 0.4, // metres between the points an edge is eased by
  EASED = 5, // times, before they are laid evenly again
  SHARP = 0.5, // radians from one of them to the next at which a tip is not yet round
  NOSE = 0.7, // and at the end of an island so narrow that it would be drawn in for ever: one of 2 m keeps its nose
  KEPT = 0.96, // the least share of an island that is left, or it is such a one
  CORNER = 0.3, // radians from one piece of a kerb to the next that are cut off in the end
  CUTS = 3, // times at the most
  ABOUT = 12, // points either side of one that go in with it
  DRAWN = 200, // rounds of that at the most, for the longest thin tip
  TIPS = 12, // times at the most that it is eased again
  LONGEST = 16, // metres of a kerb's piece on a straight
  TURN = 0.075, // radians from one to the next
  ISLAND = 2.5, // square metres: a smaller one is no island
  UNDER = 0.4, // metres a road reaches on under its kerb
  NEAR = { sag: 0.004, turn: TURN }, // how far a kerb's pieces lie off its bend, metres, and how much one turns from the last, radians
  AFAR = { sag: 0.012, turn: 0.14 }; // and where one only comes by

/**
 * The radius of the corner a road makes with another; between two the lesser holds.
 *
 * @param {object} road
 * @param {number} [road.width=6] How wide it is, metres: the wider, the rounder.
 * @param {number} [road.corner] The radius itself, metres, in place of what its width says.
 * @param {boolean} [road.isOneWay=false] Whether one only drives on in it, and turns off by a tighter corner.
 * @returns {number} Metres.
 */
export const cornerOf = ({ width = 6, corner, isOneWay = false }) =>
  corner ?? (width >= 7 ? 9 : width >= 5.5 ? 7 : width >= 4.5 ? 5.5 : 4) * (isOneWay ? 0.5 : 1);

const keyOf = (i, j) => i * 65536 + j,
  nodeKey = (i, j) => (i + 262144) * 524288 + j + 262144;

// The roads as they go on in one another, each place with half its breadth there.
const chainsOf = roads =>
  chainRoads(roads).map(({ rows, closed }) => {
    const points = [];
    for (const { road, isBack } of rows) {
      const own = roads[road].line.map(point => [point[0], point.at(-1)]);
      if (isBack) own.reverse();
      own.slice(points.length ? 1 : 0).forEach(([x, z]) => points.push({ x, z, road, half: (roads[road].width ?? 6) / 2 }));
    }
    let u = 0;
    points.forEach((point, i) => (point.u = i ? (u += Math.hypot(point.x - points[i - 1].x, point.z - points[i - 1].z)) : 0));
    return { points: widened(points), closed };
  });

// The stretches of all of them, and of the outlines of the yards.
function stretchesOf(chains, roads, lots, lotCorner) {
  const stretches = [];
  chains.forEach(({ points, closed }, chain) => {
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]],
        long = Math.hypot(b.x - a.x, b.z - a.z);
      if (long < 1e-6) continue;
      stretches.push({
        ...{ ax: a.x, az: a.z, dx: (b.x - a.x) / long, dz: (b.z - a.z) / long, long, h0: a.half, h1: b.half, u0: a.u, u1: b.u },
        ...{ chain, road: b.road, corner: cornerOf(roads[b.road]), whole: closed ? points.at(-1).u : 0 },
      });
    }
  });
  lots.forEach((points, lot) =>
    points.forEach((from, i) => {
      const to = points[(i + 1) % points.length],
        long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      if (long < 1e-6) return;
      const [dx, dz] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
      stretches.push({ ax: from[0], az: from[1], dx, dz, long, lot, corner: lotCorner });
    }),
  );
  return stretches;
}

const offStretch = ({ ax, az, dx, dz, long }, x, z) => {
  const t = Math.max(0, Math.min(long, (x - ax) * dx + (z - az) * dz));
  return { off: Math.hypot(x - ax - dx * t, z - az - dz * t), t };
};

// The two ends of every road: whether each lies in another road or a yard, and is cut off square there. One that comes into another aslant grows narrow, or its corner would stand
// out at that road's far side.
function cutEnds(chains, stretches, lots) {
  const cuts = [],
    lastOf = ({ chain }) => chains[chain].points.at(-1).u;
  chains.forEach(({ points, closed }, chain) => {
    if (closed || points.length < 2) return;
    for (const [end, beside, side] of [
      [points[0], points[1], -1],
      [points.at(-1), points.at(-2), 1],
    ]) {
      const [dx, dz] = [(end.x - beside.x) / (Math.abs(end.u - beside.u) || 1), (end.z - beside.z) / (Math.abs(end.u - beside.u) || 1)];
      let [isIn, most] = [lots.some(outline => insidePolygon(outline, end.x, end.z)), 0];
      for (const other of stretches) {
        if (other.lot !== undefined || (other.chain === chain && Math.abs(other.u0 - end.u) < APART)) continue;
        const { off, t } = offStretch(other, end.x, end.z),
          half = Math.min(other.h0, other.h1);
        if (off > half + 0.4) continue;
        const cos = Math.abs(dx * other.dx + dz * other.dz);
        most = Math.max(most, cos > 0.3 ? (half - off - 0.3) / cos : Infinity);
        // where both only end there, both are round
        if (!chains[other.chain].closed && ((t < 0.5 && other.u0 === 0) || (t > other.long - 0.5 && other.u1 === lastOf(other)))) continue;
        isIn = true;
      }
      cuts.push({ chain, side, end, isIn, half: isIn && most ? Math.max(1, Math.min(end.half, most)) : end.half });
    }
  });
  return cuts;
}

// Where one broad so goes on in one broad otherwise, its breadth changes over some metres.
function widened(points) {
  const joints = points.flatMap((point, i) => (i && Math.abs(point.half - points[i - 1].half) > 0.01 ? [i - 1] : []));
  if (!joints.length) return points;
  const halves = joints.map(i => ({ u: points[i].u, from: points[i].half, to: points[i + 1].half })),
    halfAt = (u, half) => {
      for (const joint of halves) {
        const share = (u - joint.u) / (2 * TAPER) + 0.5;
        if (share > 0 && share < 1) return joint.from + (joint.to - joint.from) * share * share * (3 - 2 * share);
      }
      return half;
    },
    out = [];
  points.forEach((point, i) => {
    const before = points[i - 1];
    if (before) {
      const isNear = halves.some(({ u }) => before.u < u + TAPER && point.u > u - TAPER),
        count = isNear ? Math.ceil((point.u - before.u) / 1.5) : 1;
      for (let k = 1; k < count; k++) {
        const share = k / count,
          u = before.u + (point.u - before.u) * share;
        out.push({ ...point, x: before.x + (point.x - before.x) * share, z: before.z + (point.z - before.z) * share, u, half: point.half });
      }
    }
    out.push(point);
  });
  return out.map(point => ({ ...point, half: halfAt(point.u, point.half) }));
}

// A road that grows narrower towards one of its ends.
function narrowed(points, side, half) {
  const end = side < 0 ? 0 : points.at(-1).u;
  return points.flatMap((point, i) => {
    const before = points[i - 1],
      out = [];
    if (before) {
      const isNear = Math.min(Math.abs(before.u - end), Math.abs(point.u - end)) < 2 * TAPER,
        count = isNear ? Math.ceil((point.u - before.u) / 1.5) : 1;
      for (let k = 1; k <= count; k++) {
        const [share, mix] = [k / count, name => before[name] + (point[name] - before[name]) * (k / count)];
        out.push(share === 1 ? { ...point } : { ...point, x: mix('x'), z: mix('z'), u: mix('u'), half: mix('half') });
      }
    } else out.push({ ...point });
    for (const each of out) {
      const share = Math.max(0, 1 - Math.abs(each.u - end) / (2 * TAPER));
      each.half -= Math.max(0, each.half - half) * share * share * (3 - 2 * share);
    }
    return out;
  });
}

// How far any place is from all of them, less than 0 on one, and the way out.
function fieldOf(stretches, butts, lots) {
  const cells = new Map(),
    within = new Map(); // the squares that lie in a yard: far from its sides nothing else tells
  lots.forEach((points, lot) => {
    const [xs, zs] = [0, 1].map(axis => points.map(point => point[axis]));
    for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.max(...xs) / CELL; i++)
      for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.max(...zs) / CELL; j++)
        if (insidePolygon(points, (i + 0.5) * CELL, (j + 0.5) * CELL)) within.set(keyOf(i, j), [...(within.get(keyOf(i, j)) ?? []), lot]);
  });
  stretches.forEach(stretch => {
    const { ax, az, dx, dz, long } = stretch,
      [bx, bz] = [ax + dx * long, az + dz * long],
      half = Math.max(stretch.h0 ?? 0, stretch.h1 ?? 0) + REACH;
    for (let i = Math.floor((Math.min(ax, bx) - half) / CELL); i <= Math.floor((Math.max(ax, bx) + half) / CELL); i++)
      for (let j = Math.floor((Math.min(az, bz) - half) / CELL); j <= Math.floor((Math.max(az, bz) + half) / CELL); j++) {
        // not where the square lies past its reach
        const [mx, mz] = [(i + 0.5) * CELL - ax, (j + 0.5) * CELL - az],
          t = Math.max(0, Math.min(long, mx * dx + mz * dz));
        if (Math.hypot(mx - dx * t, mz - dz * t) > half + CELL * 0.71) continue;
        const key = keyOf(i, j),
          list = cells.get(key);
        if (list) list.push(stretch);
        else cells.set(key, [stretch]);
      }
  });
  // each road or yard about, by its nearest place. Asked for some hundred thousand times: nothing is made here that need not be
  function about(x, z) {
    const found = [],
      key = keyOf(Math.floor(x / CELL), Math.floor(z / CELL)),
      list = cells.get(key) ?? [];
    let last = null;
    for (let i = 0; i < list.length; i++) {
      const stretch = list[i],
        { dx, dz, long } = stretch,
        px = x - stretch.ax,
        pz = z - stretch.az,
        along = px * dx + pz * dz,
        t = along < 0 ? 0 : along > long ? long : along,
        ox = px - dx * t,
        oz = pz - dz * t,
        off = Math.sqrt(ox * ox + oz * oz);
      if (stretch.lot !== undefined) {
        if (off > REACH) continue;
        if (!last || last.lot !== stretch.lot)
          found.push((last = { d: 0, gx: 0, gz: 0, corner: stretch.corner, side: 1, lot: stretch.lot, off: Infinity, facing: 0 }));
        // of two sides that meet in the nearest corner, the one that looks to the place
        const facing = off > 1e-6 ? Math.abs(ox * dz - oz * dx) / off : 1;
        if (off > last.off + 1e-7 || (off > last.off - 1e-7 && facing <= last.facing)) continue;
        const sign = ox * -dz + oz * dx < 0 ? -1 : 1;
        last.off = off;
        last.facing = facing;
        last.d = off * sign;
        if (off < 1e-6 || (along > 0 && along < long)) {
          last.gx = -dz;
          last.gz = dx;
        } else {
          last.gx = (ox * sign) / off;
          last.gz = (oz * sign) / off;
        }
        continue;
      }
      let away = off - (stretch.h0 + ((stretch.h1 - stretch.h0) * t) / long),
        outX = off > 1e-9 ? ox / off : -dz,
        outZ = off > 1e-9 ? oz / off : dx,
        side = 1; // how much of what is met is the road's side, not its end
      const butt = butts.size ? butts.get(stretch) : undefined;
      if (butt) {
        // cut off square: it ends in another road, and its end makes no corner with that
        const past = butt < 0 ? -along : along - long,
          aside = Math.abs(px * dz - pz * dx) - (butt < 0 ? stretch.h0 : stretch.h1);
        if (past > Math.min(0, aside)) {
          side = aside > 0 && past > 0 ? (aside / Math.hypot(aside, past)) * Math.max(0, 1 - past) : 0;
          away = aside > 0 && past > 0 ? Math.hypot(aside, past) : Math.max(aside, past);
          if (!side) {
            outX = dx * butt;
            outZ = dz * butt;
          }
        }
      }
      if (away > REACH) continue;
      if (!last || last.chain !== stretch.chain || stretch.u0 - last.until > APART)
        found.push((last = { d: Infinity, gx: outX, gz: outZ, corner: 0, side, chain: stretch.chain, since: stretch.u0, until: 0 }));
      last.until = stretch.u1;
      if (away < last.d) {
        last.d = away;
        last.gx = outX;
        last.gz = outZ;
        last.side = side;
        last.corner = stretch.corner;
      }
      // a ring: its end is its beginning
      if (stretch.whole && stretch.whole - stretch.u1 < APART) {
        const own = last,
          first = found.find(other => other.chain === own.chain && other !== own && other.since < APART);
        if (first) {
          if (own.d < first.d) Object.assign(first, own, { since: first.since });
          found.splice(found.indexOf(own), 1);
          last = null;
        }
      }
    }
    for (const lot of within.get(key) ?? [])
      if (!found.some(other => other.lot === lot)) found.push({ d: -REACH, gx: 1, gz: 0, corner: 0, side: 0, lot });
    return found;
  }
  function at(x, z) {
    const found = about(x, z);
    if (found.length > 1) found.sort((a, b) => a.d - b.d);
    if (!found.length) return { d: REACH, gx: 1, gz: 0, least: REACH };
    let { d: away, gx: outX, gz: outZ } = found[0];
    // each two by themselves, so that none of a third makes the edge jump
    for (let i = 0; i + 1 < found.length && found[i].d < REACH; i++)
      for (let k = i + 1; k < found.length && found[k].d < REACH; k++) {
        const [one, other] = [found[i], found[k]],
          cos = one.gx * other.gx + one.gz * other.gz,
          sin = Math.abs(one.gx * other.gz - one.gz * other.gx),
          most = Math.min(one.corner, other.corner),
          round = one.side * other.side * Math.max(LEAST * Math.max(0, -cos), most * sin),
          [u, v] = [round - one.d, round - other.d];
        if (u <= 0 || v <= 0) continue;
        const long = Math.hypot(u, v);
        if (round - long >= away) continue;
        away = round - long;
        [outX, outZ] = [u * one.gx + v * other.gx, u * one.gz + v * other.gz];
        const own = Math.hypot(outX, outZ) || 1;
        [outX, outZ] = [outX / own, outZ / own];
      }
    return { d: away, gx: outX, gz: outZ, least: found[0].d };
  }
  return at;
}

// The lines round all that is covered, what is covered to their left. The field is asked at the corners of small squares, and an edge goes from square to square until it is back:
// it closes always, even where the field jumps.
function edgesOf(field, rays) {
  const depths = new Map(),
    nodeOf = value => Math.round(value / STEP),
    depth = (i, j) => {
      const key = nodeKey(i, j);
      let d = depths.get(key);
      if (d === undefined) depths.set(key, (d = field(i * STEP, j * STEP).d));
      return d;
    },
    gone = new Set(),
    edges = [];
  function goRound(inI, inJ, outI, outJ) {
    const line = [];
    for (;;) {
      const key = nodeKey(inI, inJ) * 4 + (outI === inI ? (outJ > inJ ? 0 : 1) : outI > inI ? 2 : 3);
      if (gone.has(key)) return line;
      gone.add(key);
      const [d, e] = [depth(inI, inJ), depth(outI, outJ)],
        share = Math.max(0.02, Math.min(0.98, d / (d - e)));
      line.push([(inI + (outI - inI) * share) * STEP, (inJ + (outJ - inJ) * share) * STEP]);
      const [aheadI, aheadJ] = [outJ - inJ, inI - outI]; // ahead
      if (depth(inI + aheadI, inJ + aheadJ) >= 0) [outI, outJ] = [inI + aheadI, inJ + aheadJ];
      else if (depth(outI + aheadI, outJ + aheadJ) < 0) [inI, inJ] = [outI + aheadI, outJ + aheadJ];
      else [inI, inJ, outI, outJ] = [inI + aheadI, inJ + aheadJ, outI + aheadI, outJ + aheadJ];
    }
  }
  for (const [x, z, nx, nz, most] of rays) {
    let [i, j] = [nodeOf(x), nodeOf(z)];
    if (depth(i, j) >= 0) continue;
    for (let out = STEP; out < most; out += STEP) {
      const [a, b] = [nodeOf(x + nx * out), nodeOf(z + nz * out)];
      // one square at a time, so that the two stand side by side
      for (const next of [
        [a, j],
        [a, b],
      ]) {
        if (next[0] === i && next[1] === j) continue;
        if (depth(...next) >= 0) {
          const line = goRound(i, j, ...next);
          if (line.length > 3) edges.push(line);
          out = Infinity;
          break;
        }
        [i, j] = next;
      }
    }
  }
  return edges;
}

const turnAt = (a, b, c) =>
  Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]));

// The same line with its points `EASE` apart; a closed one goes on to its first.
function evenly(line, closed = true) {
  const last = line.length - (closed ? 0 : 1),
    longs = new Float64Array(last);
  let whole = 0;
  for (let i = 0; i < last; i++) {
    const [a, b] = [line[i], line[i + 1 === line.length ? 0 : i + 1]];
    whole += longs[i] = Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const each = whole / Math.max(1, Math.round(whole / EASE)),
    out = [];
  let left = 0;
  for (let i = 0; i < last; i++) {
    const [a, b] = [line[i], line[i + 1 === line.length ? 0 : i + 1]];
    for (; left < longs[i] - 1e-6; left += each) {
      const share = left / longs[i];
      out.push([a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share]);
    }
    left -= longs[i];
  }
  if (!closed) out.push(line.at(-1));
  return out;
}

// Every point drawn half way to the middle between its two; the ends of an open line stay.
function drawnIn(line, closed = true) {
  const count = line.length;
  return line.map((point, i) => {
    if (!closed && (!i || i === count - 1)) return point;
    const [a, b] = [line[i ? i - 1 : count - 1], line[i + 1 === count ? 0 : i + 1]];
    return [point[0] / 2 + (a[0] + b[0]) / 4, point[1] / 2 + (a[1] + b[1]) / 4];
  });
}

const isSharp = (line, i, sharp) => Math.abs(turnAt(line.at(i - 1), line[i], line[(i + 1) % line.length])) > sharp;

// The tips that are still sharp, until they are round.
function blunted(line, sharp) {
  const count = line.length,
    near = new Uint8Array(count);
  for (let i = 0; i < count; i++)
    if (isSharp(line, i, sharp)) for (let n = -ABOUT; n <= ABOUT; n++) near[(i + n + count * ABOUT) % count] = 1;
  const first = near.indexOf(0);
  if (first < 0) {
    // a small island is all tip
    let round = line;
    for (let pass = 0; pass < EASED; pass++) round = drawnIn(round);
    return round;
  }
  const out = [];
  for (let k = 0; k < count; ) {
    let run = [];
    for (; k < count && near[(first + k) % count]; k++) run.push(line[(first + k) % count]);
    for (let n = 0; n < TIPS && run.length > 3 && run.some((_, i) => i && i < run.length - 1 && isSharp(run, i, sharp)); n++) {
      for (let pass = 0; pass < EASED; pass++) run = drawnIn(run, false);
      run = evenly(run, false);
    }
    out.push(...run);
    if (k < count) out.push(line[(first + k++) % count]);
  }
  return out;
}

// An edge as a kerb is laid: every corner of it eased, then in pieces that are long on a straight and short in a bend.
function eased(edge) {
  let points = edge;
  for (let k = 0; k < 3; k++) {
    points = evenly(points);
    if (points.length < 6) return null;
    for (let n = 0; n < EASED; n++) points = drawnIn(points);
  }
  if (Math.abs(polygonArea(points)) < ISLAND) return null;
  points = evenly(points);
  // a long thin tip draws back further than what goes in at once
  const whole = points,
    least = Math.max(ISLAND, -KEPT * polygonArea(whole)), // of an island, which goes round the other way than what lies about the roads
    isLeft = () => polygonArea(points) > 0 || -polygonArea(points) >= least;
  for (const sharp of [SHARP, NOSE]) {
    points = whole;
    for (let k = 0; k < DRAWN && (sharp === NOSE || isLeft()) && points.some((_, i) => isSharp(points, i, sharp)); k++)
      points = evenly(blunted(points, sharp));
    if (isLeft()) break;
  }
  if (Math.abs(polygonArea(points)) < ISLAND) return null;
  const total = points.length,
    line = [];
  let [turned, since] = [0, 0];
  points.forEach((point, i) => {
    const before = points[(i + total - 1) % total],
      next = points[(i + 1) % total],
      turn = turnAt(before, point, next);
    since += EASE;
    if (line.length && turned + Math.abs(turn) < TURN && since < LONGEST) {
      turned += Math.abs(turn);
      return;
    }
    [turned, since] = [Math.abs(turn) / 2, 0];
    line.push(point);
    const parts = Math.min(6, Math.ceil(Math.abs(turn) / TURN));
    for (let k = 1; k < parts; k++) line.push(through(before, point, next, points[(i + 2) % total], k / parts));
  });
  return line;
}

// Between b and c, on the curve through all four.
const through = (a, b, c, d, t) =>
  [0, 1].map(
    axis =>
      b[axis] +
      (t *
        (c[axis] - a[axis] + t * (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis] + t * (3 * (b[axis] - c[axis]) + d[axis] - a[axis])))) /
        2,
  );

// A corner that is left between two pieces, cut off until none shows.
function cornered(line) {
  for (let pass = 0; pass < CUTS; pass++) {
    const count = line.length;
    if (!line.some((_, i) => isSharp(line, i, CORNER))) break;
    line = line.flatMap((point, i) => {
      if (!isSharp(line, i, CORNER)) return [point];
      const [a, b] = [line[(i + count - 1) % count], line[(i + 1) % count]],
        cut = 0.3 * Math.min(...[a, b].map(([x, z]) => Math.hypot(x - point[0], z - point[1])));
      return [a, b].map(([x, z]) => {
        const share = cut / Math.hypot(x - point[0], z - point[1]);
        return [point[0] + (x - point[0]) * share, point[1] + (z - point[1]) * share];
      });
    });
  }
  return line;
}

// The same closed line with no more points than its bends ask for: a straight whose points stagger by a hair is one piece.
function thinned(line, isFine) {
  const count = line.length,
    at = i => line[i % count],
    wayOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]),
    out = [];
  for (let i = 0, next; i < count; i = next) {
    const from = at(i),
      first = wayOf(from, at(i + 1)),
      { sag, turn } = isFine(...from) ? NEAR : AFAR;
    out.push(from);
    next = i + 1;
    for (let k = i + 2; k <= count; k++) {
      const to = at(k),
        [dx, dz] = [to[0] - from[0], to[1] - from[1]],
        long = Math.hypot(dx, dz),
        bent = wayOf(at(k - 1), to) - first;
      if (long > LONGEST || Math.abs(Math.atan2(Math.sin(bent), Math.cos(bent))) > turn) break;
      let isStraight = true;
      for (let n = i + 1; n < k && isStraight; n++)
        isStraight = Math.abs((at(n)[0] - from[0]) * dz - (at(n)[1] - from[1]) * dx) < sag * long;
      if (!isStraight) break;
      next = k;
    }
  }
  return out;
}

/**
 * @typedef {object} SurfaceRoad
 * @property {number[][]} line `[x, z]` or `[x, y, z]`, already bent as it is driven (`smoothRoads`). @property {number} [width=6] Metres.
 * @property {number} [corner] The radius where it meets another (`cornerOf`). @property {boolean} [isOneWay]
 */

const lotsRound = (told, lotRound) =>
    told.map(points => {
      const outline = polygonArea(points) > 0 ? points : [...points].reverse();
      return lotRound ? roundCorners(outline, { radius: () => lotRound, closed: true }).points : outline;
    }),
  areasOf = (roads, lots) => [
    ...lots.map((points, lot) => ({ points, lot })),
    ...roads.map(({ line, width = 6 }, road) => ({ line: line.map(point => [point[0], point.at(-1)]), width: width + 2 * UNDER, road })),
  ];

/**
 * The `areas` of {@link roadSurface} alone, for a place that has its kerbs written down: these cost next to nothing.
 *
 * @param {{ roads: SurfaceRoad[], lots?: number[][][], lotRound?: number }} o As `roadSurface` takes them.
 * @returns {object[]}
 */
export const roadAreas = ({ roads, lots = [], lotRound = 1.5 }) => areasOf(roads, lotsRound(lots, lotRound));

/**
 * @param {object} o
 * @param {SurfaceRoad[]} o.roads
 * @param {number[][][]} [o.lots=[]] Yards and car parks, as outlines.
 * @param {number} [o.lotCorner=4] The radius of the corner between a yard and a road, metres. @param {number} [o.lotRound=1.5] That of a yard's own corners.
 * @param {(x: number, z: number) => boolean} [o.isFine] Where its kerbs are looked at closely: elsewhere their bends are cut in fewer pieces. Everywhere unless given.
 * @returns {{ areas: object[], kerbs: number[][][] }} `areas`: `{ points, lot }` of a yard and `{ line, width, road }` of a road, the number of its row; they reach out under the kerb, to be
 *   held within `kerbs` (`layGround` does so), which are closed lines with what is covered to their left, and give what fills the corners.
 */
export function roadSurface({ roads, lots: told = [], lotCorner = 4, lotRound = 1.5, isFine = () => true }) {
  const lots = lotsRound(told, lotRound),
    chains = chainsOf(roads),
    cuts = cutEnds(chains, stretchesOf(chains, roads, [], lotCorner), lots),
    butts = new Map();
  for (const { chain, side, end, half } of cuts)
    if (half < end.half - 0.05) chains[chain].points = narrowed(chains[chain].points, side, half);
  const stretches = stretchesOf(chains, roads, lots, lotCorner);
  for (const { chain, side, isIn } of cuts)
    if (isIn) butts.set(side < 0 ? stretches.find(each => each.chain === chain) : stretches.findLast(each => each.chain === chain), side);
  const rays = stretches.flatMap(({ ax, az, dx, dz, long, h0, h1, lot }) => {
    const [half, count] = [lot === undefined ? Math.max(h0, h1) : 0, Math.ceil(long / LOOKED)];
    return Array.from({ length: count }, (_, k) => [ax + (dx * long * (k + 0.5)) / count, az + (dz * long * (k + 0.5)) / count]).flatMap(
      ([x, z]) =>
        lot === undefined
          ? [
              [x, z, dz, -dx, half + REACH],
              [x, z, -dz, dx, half + REACH],
            ]
          : [[x + dz * STEP, z - dx * STEP, -dz, dx, REACH]],
    );
  });
  return {
    areas: areasOf(roads, lots),
    kerbs: edgesOf(fieldOf(stretches, butts, lots), rays)
      .map(eased)
      .filter(Boolean)
      .map(line => cornered(thinned(line, isFine))),
  };
}

const SQUARE = 4; // metres, of the squares in which they are cut

/**
 * Whether a place lies on the roads and yards that closed kerbs go round, for whatever must keep off them.
 *
 * @param {number[][][]} kerbs As {@link roadSurface} gives them.
 * @returns {(x: number, z: number) => boolean}
 */
export function coveredBy(kerbs) {
  return squaresWithin(kerbs, SQUARE).isAt;
}
