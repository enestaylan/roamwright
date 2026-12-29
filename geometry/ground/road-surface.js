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
import { polygonArea } from '../../math/plane/polygon.js';
import { chainRoads, roundCorners } from './smooth-roads.js';

const CELL = 4, // metres, of the squares in which stretches are filed
  REACH = 9.5, // metres from a road at which nothing of it is felt any more
  LEAST = 1.2, // the radius by which two edges that face one another close: what is narrower than 0.6 of it goes
  APART = 8, // metres along a road between two parts of it that count as two roads
  TAPER = 9, // metres either side of where a road grows broader
  LONGEST = 2.2, // metres of a kerb's piece on a straight
  TURN = 0.07, // radians from one to the next
  KINK = 0.45, // radians from which a bend in it is a corner to be rounded
  CLOSE = 1.5e-3, // metres an edge is found to
  MOST = 200000, // pieces of one edge
  ROUNDS = [0.3, 0.6, 0.15, 1], // metres round a place in which its edge is felt for
  FILL = 1, // metres between two rays by which a corner is filled
  SQUARE = 0.5, // metres, of what fills the middle of one
  ISLAND = 2.5, // square metres: a smaller one is no island
  TIP = 2.6, // metres of a tip of land that give way to its round nose
  LAP = 0.12; // metres a filling goes in under what it fills beside

/** The radius of the corner a road makes with another unless its row says so (`corner`), metres, by how wide it is and whether one only drives on in
 * it; between two the lesser holds. */
export const cornerOf = ({ width = 6, corner, isOneWay = false }) =>
  corner ?? (width >= 7 ? 9 : width >= 5.5 ? 7 : width >= 4.5 ? 5.5 : 4) * (isOneWay ? 0.5 : 1);

const keyOf = (i, j) => i * 65536 + j;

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
      let [isIn, most] = [lots.some(outline => insideOutline(outline, end.x, end.z)), 0];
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
        if (insideOutline(points, (i + 0.5) * CELL, (j + 0.5) * CELL)) within.set(keyOf(i, j), [...(within.get(keyOf(i, j)) ?? []), lot]);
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
      let d = off - (stretch.h0 + ((stretch.h1 - stretch.h0) * t) / long),
        gx = off > 1e-9 ? ox / off : -dz,
        gz = off > 1e-9 ? oz / off : dx,
        side = 1; // how much of what is met is the road's side, not its end
      const butt = butts.size ? butts.get(stretch) : undefined;
      if (butt) {
        // cut off square: it ends in another road, and its end makes no corner with that
        const past = butt < 0 ? -along : along - long,
          aside = Math.abs(px * dz - pz * dx) - (butt < 0 ? stretch.h0 : stretch.h1);
        if (past > Math.min(0, aside)) {
          side = aside > 0 && past > 0 ? aside / Math.hypot(aside, past) : 0;
          d = side ? Math.hypot(aside, past) : Math.max(aside, past);
          if (!side) {
            gx = dx * butt;
            gz = dz * butt;
          }
        }
      }
      if (d > REACH) continue;
      if (!last || last.chain !== stretch.chain || stretch.u0 - last.until > APART)
        found.push((last = { d: Infinity, gx, gz, corner: 0, side, chain: stretch.chain, since: stretch.u0, until: 0 }));
      last.until = stretch.u1;
      if (d < last.d) {
        last.d = d;
        last.gx = gx;
        last.gz = gz;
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
  // whether only one road and no yard is about, and no other part of itself: its edge then runs along its side
  const alone = new Map();
  function isAlone(x, z) {
    const key = keyOf(Math.floor(x / CELL), Math.floor(z / CELL));
    let is = alone.get(key);
    if (is === undefined) {
      const list = cells.get(key) ?? [];
      is = list.every(
        ({ chain, lot, u0 }, i) =>
          lot === undefined && !butts.has(list[i]) && (!i || (chain === list[i - 1].chain && u0 - list[i - 1].u1 < 0.01)),
      );
      alone.set(key, is);
    }
    return is;
  }
  function at(x, z) {
    const found = about(x, z);
    if (found.length > 1) found.sort((a, b) => a.d - b.d);
    if (!found.length) return { d: REACH, gx: 1, gz: 0, least: REACH };
    let { d, gx, gz } = found[0];
    // each two by themselves, so that none of a third makes the edge jump
    for (let i = 0; i + 1 < found.length && found[i].d < REACH; i++)
      for (let k = i + 1; k < found.length && found[k].d < REACH; k++) {
        const [a, b] = [found[i], found[k]],
          cos = a.gx * b.gx + a.gz * b.gz,
          sin = Math.abs(a.gx * b.gz - a.gz * b.gx),
          most = Math.min(a.corner, b.corner),
          round = a.side * b.side * Math.max(LEAST * Math.max(0, -cos), most * sin),
          [u, v] = [round - a.d, round - b.d];
        if (u <= 0 || v <= 0) continue;
        const long = Math.hypot(u, v);
        if (round - long >= d) continue;
        d = round - long;
        [gx, gz] = [u * a.gx + v * b.gx, u * a.gz + v * b.gz];
        const own = Math.hypot(gx, gz) || 1;
        [gx, gz] = [gx / own, gz / own];
      }
    return { d, gx, gz, least: found[0].d };
  }
  return { at, isAlone };
}

// The edge from a place on, once round, what is covered to its left; null where there is none.
function edgeFrom(field, x, z, passed) {
  function settle(px, pz) {
    let at = field(px, pz);
    for (let k = 0; k < 8 && Math.abs(at.d) > CLOSE; k++) {
      px -= at.gx * at.d;
      pz -= at.gz * at.d;
      at = field(px, pz);
    }
    return Math.abs(at.d) < 0.02 ? { x: px, z: pz, gx: at.gx, gz: at.gz } : null;
  }
  const first = settle(x, z);
  if (!first) return { line: [], round: null };
  // where the edge jumps, as at the end of a road that lies aslant in another: it is looked for all round, what is covered to the left
  function feel({ x: hx, z: hz, gx, gz }, round) {
    const at = angle => {
        const [along, out] = [Math.cos(angle) * round, Math.sin(angle) * round];
        return [hx + gz * along - gx * out, hz - gx * along - gz * out];
      },
      isOn = angle => field(...at(angle)).d < 0,
      count = 18,
      angles = Array.from({ length: count + 1 }, (_, k) => (k / count - 0.5) * 5.6),
      on = angles.map(isOn);
    let best = null;
    for (let k = 0; k < count; k++)
      if (!on[k] && on[k + 1] && (best === null || Math.abs(angles[k] + angles[k + 1]) < Math.abs(angles[best] + angles[best + 1])))
        best = k;
    if (best === null) return null;
    let [low, high] = [angles[best], angles[best + 1]];
    for (let k = 0; k < 9; k++) {
      const middle = (low + high) / 2;
      if (isOn(middle)) high = middle;
      else low = middle;
    }
    const [nx, nz] = at(high);
    return { x: nx, z: nz, gx: -(nz - hz) / round, gz: (nx - hx) / round, gone: round };
  }
  const line = [first],
    been = new Map();
  let [here, step] = [first, 0.6];
  for (let n = 0; n < MOST; n++) {
    let next = settle(here.x + here.gz * step, here.z - here.gx * step),
      gone = next ? Math.hypot(next.x - here.x, next.z - here.z) * Math.sign((next.x - here.x) * here.gz - (next.z - here.z) * here.gx) : 0; // less than 0 back
    const turn = next ? Math.abs(Math.atan2(here.gx * next.gz - here.gz * next.gx, here.gx * next.gx + here.gz * next.gz)) : 9;
    if (!next || turn > TURN || gone > step * 1.5 || gone < step * 0.5) {
      if (step > 0.1) {
        step = Math.max(0.1, step / 2);
        continue;
      }
      if (!next || turn > 0.5 || gone > step * 1.5 || gone < step * 0.5) {
        // not to where it has just been
        const lately = line.slice(-7, -1),
          isNew = place => place && lately.every(been => Math.hypot(been.x - place.x, been.z - place.z) > 0.08);
        next = ROUNDS.reduce((found, round) => {
          if (found) return found;
          const place = feel(here, round);
          return isNew(place) ? place : null;
        }, null);
        gone = next?.gone ?? 0;
      }
    }
    if (!next || gone < 1e-3) return { line, round: null };
    // round again: back where it began, or, where the beginning lay off the round, where it came into it
    const again = passedBy(been, here, next, line);
    if (again >= 0) {
      const round = line.slice(again);
      if (Math.hypot(round[0].x - here.x, round[0].z - here.z) < 0.08) round.pop();
      return { line, round: round.length > 5 ? round.map(({ x: px, z: pz }) => [px, pz]) : null };
    }
    const key = keyOf(Math.floor(here.x / 3), Math.floor(here.z / 3));
    been.set(key, [...(been.get(key) ?? []), line.length - 1]);
    // on an edge that was gone along before
    if (passed.has(next.x, next.z, 0.12) && passed.has(here.x, here.z, 0.12)) return { line, round: null };
    line.push(next);
    here = next;
    if (turn < TURN * 0.4) step = Math.min(LONGEST, step * 1.6);
  }
  return { line, round: null };
}

// Which of the points passed long ago lies on the way from here to the next; -1 for none.
function passedBy(been, here, next, line) {
  const long = Math.hypot(next.x - here.x, next.z - here.z),
    [dx, dz] = [(next.x - here.x) / long, (next.z - here.z) / long],
    [i, j] = [Math.floor(here.x / 3), Math.floor(here.z / 3)];
  for (let a = i - 1; a <= i + 1; a++)
    for (let b = j - 1; b <= j + 1; b++)
      for (const at of been.get(keyOf(a, b)) ?? []) {
        if (at > line.length - 6) continue;
        const [px, pz] = [line[at].x - here.x, line[at].z - here.z],
          along = px * dx + pz * dz;
        if (along >= 0 && along <= long && Math.abs(px * dz - pz * dx) < 0.12 && line[at].gx * here.gx + line[at].gz * here.gz > 0.7)
          return at;
      }
  return -1;
}

// A place that is asked for near many places.
function marks(size) {
  const cells = new Map();
  return {
    add(x, z) {
      const key = keyOf(Math.floor(x / size), Math.floor(z / size));
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push([x, z]);
    },
    has(x, z, within) {
      const [i, j] = [Math.floor(x / size), Math.floor(z / size)];
      for (let a = i - 1; a <= i + 1; a++)
        for (let b = j - 1; b <= j + 1; b++)
          for (const [px, pz] of cells.get(keyOf(a, b)) ?? []) if (Math.hypot(px - x, pz - z) < within) return true;
      return false;
    },
  };
}

/**
 * @param {object} o
 * @param {{ line: number[][], width?: number, corner?: number }[]} o.roads As `smoothRoads` gives them; `corner` the radius of the corners it makes, metres ({@link cornerOf}).
 * @param {number[][][]} [o.lots=[]] Outlines of yards and car parks that lie as the roads do.
 * @param {number} [o.lotCorner=4] The radius where a road comes into one, metres. @param {number} [o.lotRound=1.5] And of its own corners.
 * @returns {{ areas: ({ line: number[][], width: number, road: number } | { points: number[][], road?: number, lot?: number })[], kerbs: number[][][] }} What is covered, for `layGround`, each with
 *   the row it is of; and its edge, closed lines of `[x, z]` with what is covered to the left as one goes along them.
 */
export function roadSurface({ roads, lots: told = [], lotCorner = 4, lotRound = 1.5 }) {
  const lots = told.map(points => {
      const outline = polygonArea(points) > 0 ? points : [...points].reverse();
      return lotRound ? roundCorners(outline, { radius: () => lotRound, closed: true }).points : outline;
    }),
    chains = chainsOf(roads),
    cuts = cutEnds(chains, stretchesOf(chains, roads, [], lotCorner), lots),
    areas = [], // what fills the corners; the yards and the roads lie over it
    ends = [],
    butts = new Map();
  for (const { chain, side, end, isIn, half } of cuts) {
    if (!isIn)
      ends.push({
        points: Array.from({ length: 16 }, (_, k) => [
          end.x + Math.cos((k / 8) * Math.PI) * end.half,
          end.z + Math.sin((k / 8) * Math.PI) * end.half,
        ]),
        road: end.road,
      });
    if (half < end.half - 0.05) chains[chain].points = narrowed(chains[chain].points, side, half);
  }
  const stretches = stretchesOf(chains, roads, lots, lotCorner);
  for (const { chain, side, isIn } of cuts)
    if (isIn) butts.set(side < 0 ? stretches.find(each => each.chain === chain) : stretches.findLast(each => each.chain === chain), side);
  const { at: field, isAlone } = fieldOf(stretches, butts, lots),
    passed = marks(1),
    kerbs = [];
  function follow(x, z) {
    const at = field(x, z);
    if (Math.abs(at.d) > 6) return;
    let [px, pz] = [x, z];
    let here = at;
    for (let k = 0; k < 8 && Math.abs(here.d) > 0.01; k++) {
      px -= here.gx * here.d;
      pz -= here.gz * here.d;
      here = field(px, pz);
    }
    if (Math.abs(here.d) > 0.02 || passed.has(px, pz, 0.45)) return;
    const { line, round } = edgeFrom(field, px, pz, passed);
    (round ? line : line.slice(0, 1)).forEach(({ x: ax, z: az }, i) => {
      const { x: bx, z: bz } = line[Math.min(i + 1, line.length - 1)],
        count = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2) || 1;
      for (let k = 0; k < count; k++) passed.add(ax + ((bx - ax) * k) / count, az + ((bz - az) * k) / count);
    });
    if (!round) return;
    const fill = points => {
      const area = polygonArea(points);
      if (Math.abs(area) > 0.01) areas.push({ points: area > 0 ? points : points.reverse(), road: 0 });
    };
    if (Math.abs(polygonArea(round)) < ISLAND) fill(round);
    else kerbs.push(softened(round, fill));
  }

  // along both sides of every stretch: the edge is looked for there, and the corners are filled from there
  const reachAt = (x, z, nx, nz) => {
    if (isAlone(x, z)) return 0;
    const beside = field(x + nx * 0.02, z + nz * 0.02);
    if (beside.d >= 0 || beside.least < -0.01) return 0; // the edge itself, or another covers it
    let last = 0;
    for (let out = 0.25; out < REACH; out += 0.25) {
      const { d, least } = field(x + nx * out, z + nz * out);
      if (d >= 0) {
        let [low, high] = [last, out];
        for (let k = 0; k < 7; k++) {
          const middle = (low + high) / 2;
          if (field(x + nx * middle, z + nz * middle).d < 0) low = middle;
          else high = middle;
        }
        return low;
      }
      if (least < -LAP) return out;
      last = out;
    }
    return last;
  };
  // the middle of a wide corner, which the rays from its sides may miss
  const asked = new Map();
  function askAbout({ x, z, nx, nz, out }, row) {
    for (let u = 0; u <= out; u += SQUARE) {
      const [i, j] = [x + nx * u, z + nz * u].map(value => Math.floor(value / SQUARE));
      for (let a = i - 1; a <= i + 1; a++)
        for (let b = j - 1; b <= j + 1; b++) {
          const key = keyOf(b, a);
          if (!asked.has(key)) asked.set(key, { a, b, row });
        }
    }
  }
  function fillMiddle() {
    const depths = new Map(),
      depth = (i, j) => {
        const key = keyOf(i, j);
        if (!depths.has(key)) depths.set(key, field(i * SQUARE, j * SQUARE).d);
        return depths.get(key);
      },
      isInside = ({ a, b }) => {
        const { least } = field((a + 0.5) * SQUARE, (b + 0.5) * SQUARE);
        return least > -0.72 * SQUARE && [0, 1].every(u => [0, 1].every(v => depth(a + u, b + v) < 0));
      },
      full = [...asked.values()].filter(isInside).sort((p, q) => p.b - q.b || p.a - q.a);
    for (let i = 0; i < full.length; ) {
      let k = i + 1;
      while (k < full.length && full[k].b === full[i].b && full[k].a === full[k - 1].a + 1) k++;
      const [x0, x1, z0, z1] = [full[i].a, full[k - 1].a + 1, full[i].b, full[i].b + 1].map(value => value * SQUARE);
      areas.push({ points: [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], ...full[i].row }); // prettier-ignore
      i = k;
    }
  }
  function side(rays, row) {
    let run = [];
    const lay = () => {
      const points = [
        ...run.map(({ x, z, nx, nz }) => [x - nx * LAP, z - nz * LAP]),
        ...[...run].reverse().map(({ x, z, nx, nz, out }) => [x + nx * out, z + nz * out]),
      ];
      if (run.length > 1 && run.some(({ out }) => out)) {
        const area = polygonArea(points);
        if (Math.abs(area) > 1e-4) areas.push({ points: area > 0 ? points : points.reverse(), ...row });
      }
      run = [];
    };
    rays.forEach((ray, i) => {
      if (ray.out > 0.5) askAbout(ray, row);
      const isWanted = ray.out || rays[i - 1]?.out || rays[i + 1]?.out;
      if (isWanted) run.push(ray);
      if (!isWanted) lay();
      else if (run.length > 5) {
        lay();
        run = [ray];
      }
    });
    lay();
  }
  for (const { points } of chains)
    for (const hand of [1, -1]) {
      const rays = [];
      points.forEach((point, i) => {
        const [a, b] = [points[i - 1] ?? point, points[i + 1] ?? point],
          long = Math.hypot(b.x - a.x, b.z - a.z) || 1,
          own = { point, nx: (-(b.z - a.z) / long) * hand, nz: ((b.x - a.x) / long) * hand },
          before = rays.at(-1)?.own;
        const count = before ? Math.max(1, Math.ceil((point.u - before.point.u) / FILL)) : 1;
        for (let k = before ? 1 : count; k <= count; k++) {
          const share = k / count,
            mix = (p, q) => (before ? p + (q - p) * share : q),
            [cx, cz, half] = ['x', 'z', 'half'].map(name => mix(before?.point[name], point[name])),
            [mx, mz] = [mix(before?.nx, own.nx), mix(before?.nz, own.nz)],
            size = Math.hypot(mx, mz) || 1,
            [nx, nz] = [mx / size, mz / size],
            [x, z] = [cx + nx * half, cz + nz * half];
          rays.push({ x, z, nx, nz, out: reachAt(x, z, nx, nz), road: point.road, own: k === count ? own : rays.at(-1)?.own });
        }
      });
      side(rays, { road: points[0].road });
      rays.forEach(({ x, z }, i) => i % 4 === 0 && follow(x, z));
    }
  lots.forEach((points, lot) => {
    const rays = points.flatMap((from, i) => {
      const to = points[(i + 1) % points.length],
        long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1,
        [nx, nz] = [-(to[1] - from[1]) / long, (to[0] - from[0]) / long],
        count = Math.max(1, Math.ceil(long / FILL));
      return Array.from({ length: count + 1 }, (_, k) => {
        const [x, z] = [from[0] + ((to[0] - from[0]) * k) / count, from[1] + ((to[1] - from[1]) * k) / count];
        return { x, z, nx, nz, out: reachAt(x, z, nx, nz) };
      });
    });
    side(rays, { lot });
    rays.forEach(({ x, z }, i) => i % 4 === 0 && follow(x, z));
  });

  fillMiddle();
  areas.push(...lots.map((points, lot) => ({ points, lot })), ...ends);
  // the strips themselves, broken where one row ends or the breadth changes; each goes in under the next, so that no wedge stays open between them
  for (const { points } of chains) {
    const isEven = i => i > 0 && i < points.length && Math.abs(points[i].half - points[i - 1].half) < 1e-6;
    for (let i = 1; i < points.length; ) {
      if (!isEven(i)) {
        const quad = [out(points, i - 1, -1), out(points, i, -1), out(points, i, 1), out(points, i - 1, 1)];
        areas.push({ points: polygonArea(quad) > 0 ? quad : quad.reverse(), road: points[i].road });
        i++;
        continue;
      }
      let to = i + 1;
      while (isEven(to) && points[to].road === points[i].road) to++;
      areas.push({
        line: points.slice(isEven(i - 1) ? i - 2 : i - 1, isEven(to) ? to + 1 : to).map(({ x, z }) => [x, z]),
        width: points[i].half * 2,
        road: points[i].road,
      });
      i = to;
    }
  }
  return { areas, kerbs };
}

// The side of a road at one of its places.
function out(points, i, hand) {
  const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]],
    long = Math.hypot(b.x - a.x, b.z - a.z) || 1,
    { x, z, half } = points[i];
  return [x - ((b.z - a.z) / long) * half * hand, z + ((b.x - a.x) / long) * half * hand];
}

const offStretch = ({ ax, az, dx, dz, long }, x, z) => {
  const t = Math.max(0, Math.min(long, (x - ax) * dx + (z - az) * dz));
  return { t, off: Math.hypot(x - ax - dx * t, z - az - dz * t) };
};

const insideOutline = (points, x, z) => {
  let isIn = false;
  points.forEach(([ax, az], i) => {
    const [bx, bz] = points[(i + 1) % points.length];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) isIn = !isIn;
  });
  return isIn;
};

// The corners the edge has left are bent stones: a tip of the land between two roads goes, and is filled; where the road itself has one it is only just rounded.
function softened(line, fill) {
  const count = line.length,
    turnAt = i => {
      const [a, b, c] = [line[(i + count - 1) % count], line[i], line[(i + 1) % count]];
      return Math.atan2(
        (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]),
        (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]),
      );
    },
    gone = new Set(),
    tips = new Map(),
    turns = line.map((_, i) => turnAt(i));
  for (let i = 0; i < count; i++) {
    if (gone.has(i) || Math.abs(turns[i]) < KINK || Math.abs(turns[i]) < Math.abs(turns[(i + 1) % count])) continue;
    const isTip = turns[i] > 0, // what is covered lies to the left, so there the land has its tip
      most = isTip ? TIP : 0.5;
    // so much on either side gives way to its arc
    for (const way of [-1, 1])
      for (let k = 1, far = 0; k < count / 6; k++) {
        const [p, q] = [line[(i + way * (k - 1) + count * 2) % count], line[(i + way * k + count * 2) % count]];
        far += Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (far > most) break;
        gone.add((i + way * k + count * 2) % count);
      }
    gone.delete(i);
    tips.set(i, isTip);
  }
  if (!tips.size) return line;
  const left = line.flatMap((_, i) => (gone.has(i) ? [] : [i])),
    { points, at, far } = roundCorners(left.map(i => line[i]), { radius: k => (tips.has(left[k]) ? 9 : 0), closed: true, aside: 1.2, share: left.some((i, k) => tips.has(i) && tips.has(left[(k + 1) % left.length])) ? 0.499 : 0.95 }); // prettier-ignore
  left.forEach((i, k) => {
    if (!tips.get(i)) return;
    // what lay before the arc is road now
    const [from, to] = [far[k] - TIP, far[k] + TIP],
      arc = points.filter((_, n) => at[n] >= from && at[n] <= to);
    if (arc.length > 2) fill([...arc, line[i]]);
  });
  return points.filter(([x, z], i) => !i || Math.hypot(x - points[i - 1][0], z - points[i - 1][1]) > 0.05);
}
