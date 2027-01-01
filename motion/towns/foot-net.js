/**
 * The ways on foot of a map as a net: where they meet, the shortest way from one place on them to another, and a line of one's own laid along
 * them, round what stands there and in from the walls. For whoever moves people on foot without pavements (open-walkers.js, place-people.js).
 *
 * ```js
 * const net = footNet([{ line: [[0, 0], [40, 0]], width: 4 }, { line: [[40, 0], [40, 30]] }]),
 *   { nearest, route } = createFootRoutes(net),
 *   { lay } = createFootLayer({ heightAt: () => 0 }),
 *   way = footWay(); // pavement-ways.js
 * for (const { link, from, to } of route(nearest(2, 1), nearest(40, 28))) lay(way, net.links[link], from, to, 0.4);
 * ```
 *
 * @level part
 * @need the shortest way on foot through the lanes of a map, a line of their own for each who walks
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { nearestOnLine } from '../../math/plane/along-line.js';
import { cellKey } from '../../math/plane/cell-key.js';
import { wayRound } from '../../math/plane/way-round.js';

const MEET = 0.8, // metres at which two points of the map's lines are one
  SAME = 0.1, // and at which they are drawn as one
  NARROWED = 7, // times a way that runs into a wall is drawn in
  FELT = 0.1, // metres between two places at which a way's height is asked for,
  OFF_BRINK = 0.4, // and how far from a brink it ends
  ASIDE = [0.3, 0.25], // how much higher or lower one may walk than the middle of the way: metres, and more for each metre one is from it
  LAID = 1.25, // metres between two points of a way on foot
  BESIDE = 3, // metres to either side of a straight line in which a way round is looked for
  FELT_ALONG = 0.5, // and between two places along it at which the ground is felt
  STEPS_UP = 0.4, // metres from one of them to the next over which nobody steps
  CELL = 4; // metres to a side of the cells in which what stands in the way is filed

/** Metres people keep from the houses beside a way, unless told. */
export const FROM_WALLS = 0.7;

// The least and the greatest of a line's `x` and `z`, and whether two such boxes have not even an end in common.
function boxOf(line) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of line) {
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], z);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], z);
  }
  return box;
}
const areApart = (a, b) => a[0] > b[2] + MEET || b[0] > a[2] + MEET || a[1] > b[3] + MEET || b[1] > a[3] + MEET;

/**
 * Ways of a map with a point wherever two of them cross, or one ends on another, for `footNet` to join them there: a drawn line tells only of its own bends.
 *
 * @template {{ line: number[][] }} T
 * @param {readonly T[]} told
 * @param {{ isOpen?: (from: number[], to: number[]) => boolean }} [options] Whether one can go straight from one place to another: nothing is drawn to a point behind a wall.
 * @returns {T[]} The same ways, each with a line of its own.
 */
export function joinWays(told, { isOpen = () => true } = {}) {
  const ways = endsMet(told, isOpen),
    adds = ways.map(({ line }) => line.map(() => [])), // behind each point: `[share of the piece, x, z]`
    boxes = ways.map(({ line }) => boxOf(line));
  ways.forEach(({ line: own }, n) => {
    for (let i = 1; i < own.length; i++) {
      const [[ax, az], [bx, bz]] = [own[i - 1], own[i]],
        [dx, dz] = [bx - ax, bz - az],
        long = Math.hypot(dx, dz);
      if (long < MEET) continue;
      const add = (x, z) => {
        const share = ((x - ax) * dx + (z - az) * dz) / (long * long);
        if (share * long > MEET && (1 - share) * long > MEET) adds[n][i - 1].push([share, x, z]);
      };
      const here = boxOf([own[i - 1], own[i]]);
      ways.forEach(({ line }, other) => {
        if (other === n || areApart(here, boxes[other])) return;
        for (const [x, z] of [line[0], line.at(-1)]) {
          const off = Math.abs((x - ax) * dz - (z - az) * dx) / long;
          if (off < MEET && isOpen(own[i - 1], [x, z]) && isOpen([x, z], own[i])) add(x, z);
        }
        for (let k = 1; k < line.length; k++) {
          const [[px, pz], [qx, qz]] = [line[k - 1], line[k]],
            sides = [px, pz, qx, qz, ax, az, bx, bz],
            meets = crossingOf(sides);
          if (meets) add(...meets);
        }
      });
    }
  });
  // two that all but coincide are the same to the last digit, for `footNet` rounds them
  const known = [],
    same = point => {
      const met = known.find(([x, z]) => Math.hypot(x - point[0], z - point[1]) < SAME);
      if (!met) known.push(point);
      return met ?? point;
    };
  return ways.map((way, n) => ({
    ...way,
    line: way.line.flatMap((point, i) => [point, ...adds[n][i].sort((a, b) => a[0] - b[0]).map(([, x, z]) => [x, z])]).map(same),
  }));
}
// A way that ends beside a point of another one ends at that point: rounded each by itself the two may come to lie apart.
function endsMet(ways, isOpen) {
  const lines = ways.map(({ line }) => [...line]);
  lines.forEach(line => {
    for (const [i, far] of [[0, line.length - 1], [line.length - 1, 0]]) {
      const [x, z] = line[i],
        isBy = ([px, pz]) => Math.hypot(px - x, pz - z) < MEET;
      if (isBy(line[far])) continue; // (too short to be drawn to anything)
      for (const other of lines) {
        const met = other !== line && other.find(isBy);
        if (!met || !isOpen(line[i ? i - 1 : 1], met)) continue;
        line[i] = met;
        break;
      }
    }
  }); // prettier-ignore
  return ways.map((way, n) => ({ ...way, line: lines[n] }));
}
function crossingOf([px, pz, qx, qz, ax, az, bx, bz]) {
  const [ux, uz, vx, vz] = [qx - px, qz - pz, bx - ax, bz - az],
    turn = ux * vz - uz * vx;
  if (Math.abs(turn) < 1e-9) return null;
  const s = ((ax - px) * vz - (az - pz) * vx) / turn,
    t = ((ax - px) * uz - (az - pz) * ux) / turn;
  return s >= 0 && s <= 1 && t >= 0 && t <= 1 ? [px + ux * s, pz + uz * s] : null;
}

/**
 * Ways that end at the kerb of a street, led on to its middle, where `joinWays` joins them to it.
 *
 * @template {{ line: number[][] }} T
 * @param {readonly T[]} ways
 * @param {readonly { line: number[][], width: number }[]} streets
 * @param {number} [spare=1.5] How far beside a street a way may end that leads to it, metres.
 * @returns {T[]} The same, those that end on none as they are.
 */
export function ledToStreets(ways, streets, spare = 1.5) {
  const middleFrom = ([x, z]) => {
    let best = null;
    for (const { line, width } of streets) {
      const near = nearestOnLine(line, x, z);
      if (near.away >= (best?.away ?? width / 2 + spare)) continue;
      const bend = line.find(([bx, bz]) => Math.hypot(bx - near.x, bz - near.z) < MEET); // the street's own point, where it has one there
      best = { ...near, line, middle: bend ?? [near.x, near.z] };
    }
    return best;
  };
  return ways.map(way => {
    let [first, last] = [middleFrom(way.line[0]), middleFrom(way.line.at(-1))];
    // a short one from a door to the kerb: the door is near the street as well
    if (first && first.line === last?.line && Math.abs(first.away - last.away) > 1)
      [first, last] = first.away < last.away ? [first, null] : [null, last];
    const pointOf = end => (end && end.away > MEET ? [end.middle] : []);
    return first || last ? { ...way, line: [...pointOf(first), ...way.line, ...pointOf(last)] } : way;
  });
}

/**
 * Ways of a map as one can walk them: where one goes over a brink that has no step, or into what is no ground, it ends before it on both sides.
 *
 * @template {{ line: number[][] }} T
 * @param {readonly T[]} ways
 * @param {(x: number, z: number) => number} heightAt The ground's height, metres: on stairs, the step's.
 * @param {number} [most=0.5] The highest step anybody takes, metres.
 * @returns {T[]} Each whole, or in as many pieces as are left of it.
 */
export function waysOnFoot(ways, heightAt, most = 0.5) {
  return ways.flatMap(way => {
    const pieces = [[way.line[0]]];
    for (let i = 1; i < way.line.length; i++) {
      const [[ax, az], [bx, bz]] = [way.line[i - 1], way.line[i]],
        long = Math.hypot(bx - ax, bz - az),
        many = Math.ceil(long / FELT),
        at = metres => [ax + ((bx - ax) * metres) / long, az + ((bz - az) * metres) / long];
      let was = heightAt(ax, az),
        from = 0; // where the piece at hand begins on this side
      for (let k = 1; k <= many; k++) {
        const here = (long * k) / many,
          height = heightAt(...at(here));
        if (Math.abs(height - was) > most) {
          // (a second brink close by lies in what is left out already)
          if (here - OFF_BRINK > from) pieces.at(-1).push(at(here - OFF_BRINK));
          from = Math.min(long, here + OFF_BRINK);
          pieces.push([at(from)]);
        }
        was = height;
      }
      if (from < long) pieces.at(-1).push([bx, bz]);
    }
    const left = pieces.filter(({ length }) => length > 1);
    return pieces.length === 1 ? [way] : left.map(line => ({ ...way, line }));
  });
}

/**
 * The places where ways meet, and the links between them.
 *
 * @param {{ line: number[][], width?: number, crowded?: number, crosses?: number }[]} ways As for `createOpenWalkers`; those that share a point meet there.
 * @returns {{ nodes: { x: number, z: number, links: number[] }[], links: { points: number[][], length: number, width: number, ends: number[], crosses?: number, busy: number }[] }}
 */
export function footNet(ways) {
  const nodes = [],
    links = [],
    used = new Map(),
    keyOf = ([x, z]) => `${Math.round(x / MEET)},${Math.round(z / MEET)}`;
  for (const { line } of ways) for (const point of line) used.set(keyOf(point), (used.get(keyOf(point)) ?? 0) + 1);
  const known = new Map();
  const nodeAt = point => {
    const key = keyOf(point);
    if (!known.has(key)) known.set(key, nodes.push({ x: point[0], z: point[1], links: [] }) - 1);
    return known.get(key);
  };
  for (const { line, width = 4, crowded = 1, crosses } of ways) {
    let from = 0;
    for (let i = 1; i < line.length; i++) {
      if (i < line.length - 1 && used.get(keyOf(line[i])) < 2) continue;
      const points = line.slice(from, i + 1),
        length = points.slice(1).reduce((sum, [x, z], k) => sum + Math.hypot(x - points[k][0], z - points[k][1]), 0),
        ends = [nodeAt(points[0]), nodeAt(points.at(-1))];
      from = i;
      if (length < MEET && ends[0] === ends[1]) continue;
      const link = links.push({ points, length, width, ends, crosses, busy: crowded * length * Math.sqrt(width) }) - 1;
      for (const end of new Set(ends)) nodes[end].links.push(link);
    }
  }
  return { nodes, links };
}

/**
 * Which of a net's links hang together.
 *
 * @param {ReturnType<typeof footNet>} net
 * @returns {{ of: number[], most: number, lengths: number[] }} The island of each link, the index of the longest island and the total metres of ways on each island.
 */
export function islandsOf({ nodes, links }) {
  const of = links.map(() => -1),
    lengths = [];
  links.forEach((_link, first) => {
    if (of[first] >= 0) return;
    const island = lengths.push(0) - 1,
      left = [first];
    of[first] = island;
    while (left.length) {
      const { length, ends } = links[left.pop()];
      lengths[island] += length;
      for (const end of ends)
        for (const next of nodes[end].links)
          if (of[next] < 0) {
            of[next] = island;
            left.push(next);
          }
    }
  });
  return { of, lengths, most: lengths.indexOf(Math.max(...lengths)) };
}

/**
 * Ways by what hangs together, for a place whose parts no way joins: each part has people of its own, for nobody gets from one to another.
 *
 * @template {{ line: number[][] }} T
 * @param {readonly T[]} ways Those that share a point meet there (`joinWays`).
 * @returns {{ ways: T[], long: number }[]} The parts, the longest first, and how many metres of ways each has.
 */
export function waysApart(ways) {
  const net = footNet(ways),
    { of } = islandsOf(net),
    { nearest } = createFootRoutes(net),
    parts = new Map();
  for (const way of ways) {
    const [[ax, az], [bx, bz]] = way.line,
      island = of[nearest((ax + bx) / 2, (az + bz) / 2).link],
      part = parts.get(island) ?? parts.set(island, { ways: [], long: 0 }).get(island);
    part.ways.push(way);
    part.long += way.line.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - way.line[i][0], z - way.line[i][1]), 0);
  }
  return [...parts.values()].sort((a, b) => b.long - a.long);
}

/**
 * Finds the way through a net.
 *
 * @param {ReturnType<typeof footNet>} net
 * @returns {{ nearest: (x: number, z: number) => ?{ link: number, share: number, x: number, z: number, off: number }, route: (from: { link: number, share: number }, to: { link: number, share: number }) =>
 *   ?{ link: number, from: number, to: number }[] }} `nearest` is the place of the net next to a point, by its link and the share of that; `route` the shares of the
 *   links gone along one after another, or null where no way leads there. What leads to a place is kept once it has been asked for.
 */
export function createFootRoutes({ nodes, links }) {
  const towards = new Map(); // by node: how far each other one is from it, and by which link one goes on to it

  function nearest(x, z) {
    let best = null;
    links.forEach(({ points, length }, link) => {
      let past = 0;
      for (let i = 1; i < points.length; i++) {
        const [[x0, z0], [x1, z1]] = [points[i - 1], points[i]],
          [ux, uz] = [x1 - x0, z1 - z0],
          long = Math.hypot(ux, uz),
          s = clamp(((x - x0) * ux + (z - z0) * uz) / (long * long || 1), 0, 1),
          off = Math.hypot(x0 + ux * s - x, z0 + uz * s - z);
        if (!best || off < best.off) best = { link, share: clamp((past + s * long) / length, 0, 1), x: x0 + ux * s, z: z0 + uz * s, off };
        past += long;
      }
    });
    return best;
  }

  function leadingTo(goal) {
    let known = towards.get(goal);
    if (known) return known;
    const far = new Float64Array(nodes.length).fill(Infinity),
      by = new Int32Array(nodes.length).fill(-1),
      open = new Set([goal]);
    far[goal] = 0;
    while (open.size) {
      let next = -1;
      for (const node of open) if (next < 0 || far[node] < far[next]) next = node;
      open.delete(next);
      for (const link of nodes[next].links) {
        const { ends, length } = links[link],
          other = ends[0] === next ? ends[1] : ends[0];
        if (far[next] + length >= far[other]) continue;
        far[other] = far[next] + length;
        by[other] = link;
        open.add(other);
      }
    }
    towards.set(goal, (known = { far, by }));
    return known;
  }

  function route(from, to) {
    const goal = links[to.link],
      start = links[from.link];
    let best = from.link === to.link ? Math.abs(to.share - from.share) * goal.length : Infinity,
      ends = null;
    for (const last of [0, 1]) {
      const { far } = leadingTo(goal.ends[last]),
        after = (last ? 1 - to.share : to.share) * goal.length;
      for (const first of [0, 1]) {
        const whole = (first ? 1 - from.share : from.share) * start.length + far[start.ends[first]] + after;
        if (whole < best - 1e-6) [best, ends] = [whole, [first, last]];
      }
    }
    if (best === Infinity) return null;
    if (!ends) return [{ link: from.link, from: from.share, to: to.share }];
    const legs = [{ link: from.link, from: from.share, to: ends[0] }],
      { by } = leadingTo(goal.ends[ends[1]]);
    for (let node = start.ends[ends[0]]; node !== goal.ends[ends[1]]; ) {
      const link = by[node],
        isOnward = links[link].ends[0] === node;
      legs.push({ link, from: isOnward ? 0 : 1, to: isOnward ? 1 : 0 });
      node = links[link].ends[isOnward ? 1 : 0];
    }
    legs.push({ link: to.link, from: ends[1], to: to.share });
    return legs.filter(leg => Math.abs(leg.to - leg.from) * links[leg.link].length > 0.05);
  }
  return { nearest, route };
}

// Files round things by the cells they reach into, for a town has thousands and a way is laid past a few. They are met in the order of the list.
function filedBlocks(blocks) {
  const cells = new Map(),
    cellOf = metres => Math.floor(metres / CELL),
    none = [];
  function cellsIn(x0, z0, x1, z1, visit) {
    for (let column = cellOf(x0); column <= cellOf(x1); column++)
      for (let row = cellOf(z0); row <= cellOf(z1); row++) visit(cellKey(column, row));
  }
  blocks.forEach(({ x, z, r }, n) =>
    cellsIn(x - r, z - r, x + r, z + r, key => {
      const held = cells.get(key);
      if (held) held.push(n);
      else cells.set(key, [n]);
    }),
  );
  return {
    at: (x, z) => cells.get(cellKey(cellOf(x), cellOf(z))) ?? none,
    // those that reach into the box round a line, `far` metres wider on each side
    along(x0, z0, x1, z1, far) {
      const met = new Set();
      cellsIn(Math.min(x0, x1) - far, Math.min(z0, z1) - far, Math.max(x0, x1) + far, Math.max(z0, z1) + far, key => {
        for (const n of cells.get(key) ?? none) met.add(n);
      });
      return [...met].sort((a, b) => a - b).map(n => blocks[n]);
    },
  };
}

/**
 * Lays people's own lines along the links of a net.
 *
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether one can stand at a place: a line that runs into a wall is drawn in.
 * @param {{ x: number, z: number, r: number }[]} [o.blocks=[]] Round things nobody walks through; they stay where they are.
 * @param {number} [o.walls=FROM_WALLS] Metres kept from the edges of a way.
 * @param {?ReturnType<typeof import('./kept-free.js').keepFree>} [o.free=null] A place nobody goes over for a while: `bend` leads a way round it, and `clear` moves out of it too.
 * @returns {{ put: (way: import('./pavement-ways.js').FootWay, x: number, z: number) => void, cross: (way: import('./pavement-ways.js').FootWay, x: number, z: number) => void, lay: (way: import('./pavement-ways.js').FootWay, link: object, from: number, to: number, aside: number) => void,
 *   again: (way: import('./pavement-ways.js').FootWay) => void, bend: (way: import('./pavement-ways.js').FootWay, own?: number) => boolean, clear: (at: { x: number, z: number }, spare?: number) => object }} `put` leads a way on to a point, `cross` does so round whatever stands between; `lay` along a link from one share of it to another, `aside` of its half
 *   width to the right of its middle, -1 to 1; `again` begins it anew where it ended; `bend` leads one that is laid round what is kept free, false where nothing is open there; `clear` moves a point `{ x, z }` out of whatever stands there.
 */
export function createFootLayer({ heightAt, isFree = () => true, blocks = [], walls = FROM_WALLS, free = null }) {
  const filed = filedBlocks(blocks);
  // Off whatever stands at a place, `spare` metres nearer to it than ways are laid. Pushed off one thing it may stand in the next, of another cell.
  function clearOfBlocks(at, spare = 0) {
    let { x, z } = at;
    for (let here = filed.at(x, z), k = 0; k < here.length; k++) {
      const n = here[k],
        block = blocks[n],
        dx = x - block.x,
        dz = z - block.z,
        off = Math.hypot(dx, dz) || 1e-3;
      const r = block.r - spare;
      if (off >= r) continue;
      x = block.x + (dx / off) * r;
      z = block.z + (dz / off) * r;
      const next = filed.at(x, z);
      if (next === here) continue;
      here = next;
      k = here.findIndex(other => other > n) - 1;
      if (k < -1) break;
    }
    at.x = x;
    at.z = z;
    return at;
  }
  const _at = { x: 0, z: 0 };
  function put(way, x, z) {
    _at.x = x;
    _at.z = z;
    ({ x, z } = clearOfBlocks(_at)); // round what stands in the way
    const last = way.x.length - 1,
      gone = last < 0 ? 0 : Math.hypot(x - way.x[last], z - way.z[last]);
    if (last >= 0 && gone < 0.05) return;
    way.at.push(last < 0 ? 0 : way.at[last] + gone);
    way.x.push(x);
    way.y.push(heightAt(x, z));
    way.z.push(z);
  }
  // On over open ground to a place, round whatever stands between: from the last way to a seat behind a table, and back.
  function cross(way, x, z) {
    const last = way.x.length - 1;
    if (last < 0) return put(way, x, z);
    const from = [way.x[last], way.z[last]],
      near = filed.along(...from, x, z, BESIDE);
    for (const point of near.length ? wayRound(from, [x, z], near, isLevel) : [[x, z]]) put(way, ...point);
  }
  function isLevel([ax, az], [bx, bz]) {
    const many = Math.ceil(Math.hypot(bx - ax, bz - az) / FELT_ALONG);
    for (let k = 1, before = heightAt(ax, az); k <= many; k++) {
      const [x, z] = [ax + ((bx - ax) * k) / many, az + ((bz - az) * k) / many],
        y = heightAt(x, z);
      if (!isFree(x, z) || Math.abs(y - before) > STEPS_UP) return false;
      before = y;
    }
    return true;
  }
  // How far aside one goes at each place of a straight piece: their own line, and beside whatever stands on it, on the side that has room.
  function roundBlocks({ x0, z0, ux, uz, long, half, off }) {
    const met = filed.along(x0, z0, x0 + ux * long, z0 + uz * long, Math.abs(off)).flatMap(({ x, z, r }) => {
      const at = (x - x0) * ux + (z - z0) * uz,
        by = (z - z0) * ux - (x - x0) * uz;
      if (at < -r || at > long + r || Math.abs(by - off) > r) return [];
      const [left, right] = [by - r, by + r],
        isRight = left < -half ? true : right > half ? false : off >= by;
      return [{ at, r, by, side: isRight ? 1 : -1 }];
    });
    return s => {
      let aside = off;
      for (const { at, r, by, side } of met) {
        const wide = Math.sqrt(Math.max(0, r * r - (s - at) ** 2));
        if (wide && (aside - by) * side < wide) aside = by + wide * side;
      }
      return aside;
    };
  }
  function lay(way, { points, length, width }, from, to, aside) {
    const onwards = to >= from,
      line = onwards ? points : [...points].reverse(),
      [first, end] = onwards ? [from * length, to * length] : [(1 - from) * length, (1 - to) * length],
      off = clamp(aside, -1, 1) * Math.max(0.15, width / 2 - walls);
    let past = 0,
      isOnIt = false;
    for (let i = 1; i < line.length; i++) {
      const [[x0, z0], [x1, z1]] = [line[i - 1], line[i]],
        long = Math.hypot(x1 - x0, z1 - z0);
      if (long < 1e-6) continue;
      const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long],
        asideAt = roundBlocks({ x0, z0, ux, uz, long, half: width / 2, off }),
        many = Math.ceil(long / LAID);
      for (let k = 0; k <= many; k++) {
        const s = clamp((long * k) / many, first - past, end - past);
        if (s < 0 || s > long) continue;
        let by = asideAt(s);
        const middle = heightAt(x0 + ux * s, z0 + uz * s),
          isOpen = (x, z) => isFree(x, z) && Math.abs(heightAt(x, z) - middle) < ASIDE[0] + ASIDE[1] * Math.abs(by);
        // drawn in towards the middle from a wall, and from a brink
        for (let n = 0; n < NARROWED && !isOpen(x0 + ux * s - uz * by, z0 + uz * s + ux * by); n++) by *= 0.72;
        (isOnIt ? put : cross)(way, x0 + ux * s - uz * by, z0 + uz * s + ux * by);
        isOnIt = true;
      }
      past += long;
    }
  }
  function again(way) {
    const last = way.x.length - 1,
      begins = last < 0 ? null : [way.x[last], way.z[last]];
    way.x.length = way.y.length = way.z.length = way.at.length = 0;
    if (begins) put(way, ...begins);
  }
  const clear = (at, spare) => clearOfBlocks(free ? free.clear(at) : at, spare);
  function isOpen(x, z) {
    _at.x = x;
    _at.z = z;
    clearOfBlocks(_at);
    return _at.x === x && _at.z === z && isFree(x, z);
  }
  function bend(way, own = 0) {
    if (!free?.isKept()) return true;
    const points = way.x.map((x, i) => [x, way.z[i]]);
    if (!free.meets(points)) return true;
    const bent = free.round(points, { isOpen, heightAt, own });
    if (!bent) return false;
    way.x.length = way.y.length = way.z.length = way.at.length = 0;
    for (const point of bent) put(way, ...point);
    return true;
  }
  return { put, cross, lay, again, bend, clear };
}
