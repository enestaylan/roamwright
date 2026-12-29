/**
 * People out in a town seldom walk alone: about half of them go in twos, threes and families, side by side at one pace, stop
 * together to talk, and their children run ahead and wait. This pass takes a planner's plain crowd records (`crowd-stander.js`,
 * `crowd-routine.js`) and draws some of its walkers together onto one way, from a stream of its own seed, so that the planner's
 * own draws are unchanged and a place looks the same on every visit.
 *
 * Nobody follows anybody: each of a group has a line of its own beside the way they share, and its clock, so that a record is
 * whole by itself in a worker, at any share of the crowd and at any hour.
 *
 * ```js
 * const folk = Array.from({ length: 40 }, (_, i) => ({ ax: (i % 8) * 5, az: i, bx: (i % 8) * 5 + 20, bz: i, sp: 1.2, ph: i * 0.7, s: 1 })); // each to and fro
 * const groups = gatherCompanions(folk, 9); // so many of them go together now
 * ```
 *
 * @level part
 * @need people of a town who walk in twos and families and stop together to talk
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { wrapRadians } from '../../math/numbers/periodic.js';
import { pickSize } from './crowd-gather.js';
import { shareTalk } from '../people/crowd-talk.js';

/** How walkers go together: shares, metres, seconds. */
export const COMPANIONS = Object.freeze({
  sizes: [0.42, 0.38, 0.13, 0.07], // the shares of one, two, three and four together, of those who set out
  reach: 32, // the farthest someone is drawn from their own way to join another's
  least: 9, // the shortest way a group walks
  apart: 0.72, // from one's middle to the next one's, side by side
  most: 4, // the most together on a straight way, and on a round of legs
  mostOnRound: 2,
  behind: 1.02, // from the first row to the second
  body: 0.35, // half the room one takes up
  clear: 1, // the room they leave to those who stand about where they stop or turn back
  lag: 0.24, // seconds by which one may be behind the other in the same row
  slower: 0.9, // the pace of a group against that of one alone
  children: [0.14, 0.6], // the shares of twos, and of larger groups, that have a child with them
  child: [0.62, 0.16], // a child's size against a grown one's, at least, and how much more
  dash: [0.9, 1.5], // seconds a child runs ahead
  halts: 0.6, // the share of groups that stop at the ends of their way to talk
  halt: [5, 14],
});

// What a record says of its way: all of it goes when someone takes another's.
const WAY = [
  'ax',
  'az',
  'bx',
  'bz',
  'sp',
  'halt',
  'haltYaw',
  'legs',
  'T',
  'distance',
  'walkSpeed',
  'yaw',
  'home',
  'role',
  'ground',
  'onGround',
];

// Where each of a group goes by the way they share: metres to its right, and behind.
const PLACES = {
  2: [
    [-0.5, 0],
    [0.5, 0.08],
  ],
  3: [
    [-0.5, 0],
    [0.5, 0.1],
    [0.06, 1],
  ],
  4: [
    [-0.5, 0],
    [0.54, 0.08],
    [-0.44, 1],
    [0.6, 0.94],
  ],
};

// A child goes on the outside, where it can run ahead and be passed again.
const CHILD_PLACE = [1.28, 0.2];

/**
 * Whether a record walks a way of its own at ease, with no errand: those who may be drawn into company.
 * @param {object} g A crowd record (`crowd-stander.js`, `crowd-routine.js`).
 * @returns {boolean} True for a free walker.
 */
export function freeWalker(g) {
  return (g.sp > 0 || !!g.legs) && !g.r && !g.speed && !g.steady && !g.role && !g.group && !g.surge && g.bx !== undefined;
}

const wayLength = g => (g.legs ? g.distance : Math.hypot(g.bx - g.ax, g.bz - g.az));

// The legs of someone who goes `side` metres to the right of a round (negative: to its left). They keep to that side round its
// corners; where it turns back they turn on the spot, so they come home on the other.
function legsBeside(round, side) {
  const { legs } = round,
    n = legs.length,
    corners = [];
  let hand = side;
  for (let i = 0; i < n; i++) {
    const leg = legs[i],
      next = legs[(i + 1) % n],
      rx = -Math.cos(leg.dir),
      rz = Math.sin(leg.dir),
      along = Math.cos(wrapRadians(next.dir - leg.dir));
    if (leg.stop || along < 0) corners.push([hand * rx, hand * rz]);
    else {
      // the mitre of the two lines, `hand` metres from both
      const k = hand / (1 + along);
      corners.push([k * (rx - Math.cos(next.dir)), k * (rz + Math.sin(next.dir))]);
    }
    if (along < 0) hand = -hand;
  }
  let distance = 0;
  const beside = legs.map((own, i) => {
    const [ax, az] = corners[(i + n - 1) % n],
      [bx, bz] = corners[i],
      dx = own.dx + bx - ax,
      dz = own.dz + bz - az,
      len = Math.hypot(dx, dz),
      leg = { ...own, x0: own.x0 + ax, z0: own.z0 + az, dx, dz, len, travel: distance, dir: len > 0 ? Math.atan2(dx, dz) : own.dir };
    distance += len;
    return leg;
  });
  return { legs: beside, distance };
}

/**
 * The way of someone who goes along with another: a person beside a friend, a dog at its owner's heel.
 * @param {object} owner A walker's record, as planned or as registered.
 * @param {object} place
 * @param {number} place.side Metres to the right of the owner's way (negative: to its left).
 * @param {number} [place.back=0] Metres behind on the way out, and so ahead on the way back; a round (`legs`) has only `lag`.
 * @param {number} [place.lag=0] Seconds behind.
 * @returns {object} The record's fields for its way (`crowd-routine.js`), to be laid over one with a size and a phase of its own.
 */
export function goWith(owner, { side, back = 0, lag = 0 }) {
  const phase = owner.wayPh ?? owner.ph,
    kept = {
      ...(owner.role !== undefined && { role: owner.role }),
      ...(owner.home !== undefined && { home: owner.home }),
      ...(owner.ground !== undefined && !owner.onGround && { ground: owner.ground }),
    };
  if (owner.legs) {
    const { legs, distance } = legsBeside(owner, side),
      { x0: ax, z0: az } = legs[0];
    return { ...kept, ax, az, bx: ax, bz: az, sp: 0, legs, distance, T: owner.T, walkSpeed: owner.walkSpeed, wayPh: phase - lag };
  }
  const len = Math.hypot(owner.bx - owner.ax, owner.bz - owner.az) || 1,
    fx = (owner.bx - owner.ax) / len,
    fz = (owner.bz - owner.az) / len,
    x = -fz * side - fx * back,
    z = fx * side - fz * back;
  return {
    ...kept,
    ax: owner.ax + x,
    az: owner.az + z,
    bx: owner.bx + x,
    bz: owner.bz + z,
    sp: owner.sp,
    ...(owner.halt > 0 && { halt: owner.halt }),
    wayPh: phase - lag * owner.sp,
    groupX: (owner.groupX || 0) + x,
    groupZ: (owner.groupZ || 0) + z,
    groupWide: owner.groupWide || 0,
  };
}

// Those who stop together turn to one another and talk: at both ends of a way, or wherever a round of theirs has a halt without
// an errand of its own.
function talkAtHalts(group) {
  const facing = (places, i) => {
    const others = places.filter((_p, k) => k !== i),
      x = others.reduce((sum, p) => sum + p.x, 0) / others.length - places[i].x,
      z = others.reduce((sum, p) => sum + p.z, 0) / others.length - places[i].z,
      [to] = others;
    return Math.hypot(x, z) > 0.1 ? Math.atan2(x, z) : Math.atan2(to.x - places[i].x, to.z - places[i].z);
  };
  const settle = places => places.forEach((p, i) => (p.yaw = facing(places, i)));
  if (!group[0].legs) {
    if (!group[0].halt) return;
    const places = group.map(g => ({ x: g.bx, z: g.bz, yaw: 0 }));
    settle(places);
    group.forEach((g, i) => (g.haltYaw = places[i].yaw));
    shareTalk(group, places);
    return;
  }
  let first = null;
  group[0].legs.forEach((leg, k) => {
    if (!leg.stop || leg.hide || leg.role) return;
    const places = group.map(({ legs: { [k]: l } }) => ({ x: l.x0 + l.dx, z: l.z0 + l.dz, yaw: 0 }));
    settle(places);
    group.forEach((g, i) => Object.assign(g.legs[k], { yaw: places[i].yaw, role: 'talk' }));
    first ??= places;
  });
  if (first) shareTalk(group, first);
}

function roundClear(way, clearAt) {
  return way.legs.every(l => {
    const n = Math.max(1, Math.ceil(l.len / 0.5));
    for (let i = 0; i <= n; i++) if (!clearAt(l.x0 + (l.dx * i) / n, l.z0 + (l.dz * i) / n)) return false;
    return true;
  });
}

// Draws the ends of a straight way in until whoever stops or turns back there is `room` clear of everyone who stands about, so
// that they do not turn round in the middle of others' talk. A way with no such end in its outer thirds is left as it was.
function endsOffStanders(way, standers, room) {
  const { ax, az, bx, bz } = way,
    len = Math.hypot(bx - ax, bz - az),
    clear = u => {
      const x = ax + (bx - ax) * u,
        z = az + (bz - az) * u;
      return standers.every(g => (g.ax - x) ** 2 + (g.az - z) ** 2 >= room * room);
    },
    drawnIn = at => {
      for (let d = 0; d <= len / 3; d += 0.5) if (clear(at(d / len))) return at(d / len);
      return at(0);
    };
  if (!(len > 0)) return;
  const from = drawnIn(u => u),
    to = drawnIn(u => 1 - u);
  way.ax = ax + (bx - ax) * from;
  way.az = az + (bz - az) * from;
  way.bx = ax + (bx - ax) * to;
  way.bz = az + (bz - az) * to;
}

/**
 * Draws a crowd's free walkers together into twos, threes and families. The first of each keeps its way and the others, from
 * near by, take it with them. The ends of straight ways are drawn in clear of those who stand about, whom the planner has put in
 * their knots before (`gatherKnots`). Records are changed in place; none is added or taken away.
 *
 * @param {object[]} folk Plain crowd records.
 * @param {number} seed The groups' own stream.
 * @param {object} [options]
 * @param {(g: object) => boolean} [options.takes=freeWalker] Which records may go together.
 * @param {(x: number, z: number) => boolean} [options.clearAt] Whether someone may walk at (x, z): a round whose line beside it is
 *   not clear is walked alone. A straight way is fitted to its walls later, with room for the whole group (`createWalkFit`).
 * @param {Partial<typeof COMPANIONS>} [options.shape]
 * @returns {number} How many groups were made.
 */
export function gatherCompanions(folk, seed, { takes = freeWalker, clearAt = null, shape = {} } = {}) {
  const settings = { ...COMPANIONS, ...shape },
    random = mulberry32(seed),
    walkers = folk.filter(takes),
    standers = folk.filter(g => !(g.sp > 0) && !g.legs && !g.r && !g.speed),
    taken = new Set(),
    base = (seed >>> 0) % 100000;
  let groups = 0;
  for (const g of walkers) if (!g.legs) endsOffStanders(g, standers, settings.body + settings.clear);
  for (let i = 0; i < walkers.length; i++) {
    const first = walkers[i];
    if (taken.has(first)) continue;
    taken.add(first);
    const drawn = pickSize(settings.sizes, random()),
      size = Math.min(drawn, first.legs ? settings.mostOnRound : settings.most),
      withChild = random() < settings.children[size > 2 ? 1 : 0];
    if (size < 2 || wayLength(first) < settings.least) continue;
    const near = walkers
      .slice(i + 1)
      .filter(g => !taken.has(g))
      .map(g => ({ g, d: Math.hypot(g.ax - first.ax, g.az - first.az) }))
      .filter(({ d, g }) => d < settings.reach && (g.ground ?? 0) === (first.ground ?? 0))
      .sort((a, b) => a.d - b.d)
      .slice(0, size - 1)
      .map(({ g }) => g);
    if (!near.length) continue;
    const members = [first, ...near],
      owner = { ...first },
      places = PLACES[members.length].slice();
    if (withChild && members.length > 2) places[places.length - 1] = CHILD_PLACE;
    const wide = Math.max(...places.map(([side]) => Math.abs(side))) * settings.apart + settings.body;
    if (!owner.legs) {
      endsOffStanders(owner, standers, wide + settings.clear);
      owner.sp *= settings.slower;
      owner.ph *= settings.slower;
      if (!(owner.halt > 0) && random() < settings.halts) owner.halt = settings.halt[0] + random() * settings.halt[1];
    }
    const ways = places.map(([side, back]) =>
      goWith(owner, { side: side * settings.apart, back: back * settings.behind, lag: random() * settings.lag }),
    );
    if (clearAt && owner.legs && !ways.every(way => roundClear(way, clearAt))) continue;
    groups++;
    members.forEach((person, k) => {
      taken.add(person);
      for (const key of WAY) delete person[key];
      Object.assign(person, ways[k], { group: base + groups });
      if (!person.legs) person.groupWide = wide;
    });
    if (withChild) {
      const child = members[members.length - 1];
      child.s *= settings.child[0] + random() * settings.child[1];
      child.dash = settings.dash[0] + random() * settings.dash[1];
    }
    talkAtHalts(members);
  }
  return groups;
}
