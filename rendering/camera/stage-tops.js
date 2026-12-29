/**
 * What stands about the people of a film: before it plays, the tables, walls, trunks and stones near the places its script takes
 * them to are found in the drawn set and told to them, so that nobody's hand, arm or trunk goes into one and no builder has to
 * say what they set where (motion/people/figure-at-furniture.js keeps people clear of it). When the film ends it is taken back.
 *
 * The set is read once, by the film's foresight (shot-sight.js, shot-sight-set.js), behind the curtain and a little a frame.
 *
 * ```js
 * const stage = createStageTops();
 * ```
 *
 * @level place
 * @need people of a film who do not reach through the table beside them
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { boardsInTriangles, newBoards } from '../../geometry/rooms/board-tops.js';
import { solidsInTriangles } from '../../geometry/rooms/solid-tops.js';
import { setTops } from '../../geometry/props/furniture-tops.js';

const STAGE = Object.freeze({
  every: 0.5, // seconds between two places of somebody that are looked at,
  cell: 3, // metres: those within one square of ground share a box,
  reach: 1.4, // which goes this far beyond them,
  along: 1.4, // metres from where somebody lying stood to their shoulders,
  below: 0.4, // this far under their feet
  above: 1.6, // and this far over them
  most: 80, // boxes of one film at the most
  parted: 1, // metres between two floors that are two
  rocks: 0.5, // metres a thing may be from where it was read and still be the same place's: beyond them it is carried off
  whole: 0.8, // metres round a box a triangle may lie and still be kept: the rest of a stone that reaches into it
});
const TESTS_A_STEP = 20000, // triangles held against a box between two rests,
  MOMENTS_A_STEP = 20; // and seconds of a film looked at

/**
 * The boxes about the places a film's people come to, on their feet, their knees, a seat or the ground, a step at a time.
 * @param {{ at: (t: number) => { cast: Record<string, object> } }} forecast The film's (motion/films/scene-forecast.js), walked through.
 * @param {{ dur: number, space: string }} event The film.
 * @yields {void}
 * @returns {Generator<void, Array<number[] & { floor: number, from: number, to: number }>>} `[x0, y0, z0, x1, y1, z1]` each, in the
 *   order they are come to, with the height of its floor and the first and last second somebody is there.
 */
export function* stageBoxes(forecast, event) {
  const byCell = new Map();
  let looked = 0;
  for (let t = 0; t <= event.dur; t += STAGE.every) {
    if (++looked % MOMENTS_A_STEP === 0) yield;
    const { cast } = forecast.at(t);
    for (const id in cast) {
      const a = cast[id];
      if (a.kind !== 'human' || !a.active || a.mounted || (a.space ?? event.space) !== event.space) continue;
      // one who lies has their arms a body's length from where they stood: behind it on their back, before it face down
      const along = a.laid ? (a.laid === 'prone' ? STAGE.along : -STAGE.along) : 0,
        x = a.x + along * Math.sin(a.yaw || 0),
        z = a.z + along * Math.cos(a.yaw || 0),
        key = [x / STAGE.cell, a.y / STAGE.parted, z / STAGE.cell].map(Math.round).join();
      let box = byCell.get(key);
      if (!box) {
        if (byCell.size >= STAGE.most) continue;
        byCell.set(key, (box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]));
        box.floor = Infinity;
        box.from = t;
      }
      box.to = t;
      box.floor = Math.min(box.floor, a.y);
      box[0] = Math.min(box[0], x - STAGE.reach);
      box[1] = Math.min(box[1], a.y - STAGE.below);
      box[2] = Math.min(box[2], z - STAGE.reach);
      box[3] = Math.max(box[3], x + STAGE.reach);
      box[4] = Math.max(box[4], a.y + STAGE.above);
      box[5] = Math.max(box[5], z + STAGE.reach);
    }
  }
  return [...byCell.values()];
}

/** The floor at a spot: the highest under `y` of the boxes about it, or the nearest box's; not a number where none is near. */
function floorIn(boxes) {
  return (x, z, y = Infinity) => {
    let floor = NaN,
      least = STAGE.whole;
    for (const b of boxes) {
      const off = Math.max(b[0] - x, x - b[3], b[2] - z, z - b[5], 0);
      if (off > least || (off === least && !(b.floor > floor && b.floor < y))) continue;
      least = off;
      floor = b.floor;
    }
    return floor;
  };
}

const _middle = new Vector3(),
  _along = new Vector3(),
  _matrix = new Matrix4(),
  _place = new Matrix4();

/** The triangles of one obstacle that lie about the boxes, in the world, turned the way they look. */
function* trianglesAbout({ bvh: { verts }, invMatrix, side }, boxes) {
  // a set has far more triangles than lie about anybody: each is held against the box round all boxes first
  const triangles = [],
    own = new Float64Array(9),
    placed = invMatrix && _matrix.fromArray(invMatrix).invert().elements.slice(),
    order = side === 1 ? [0, 6, 3] : [0, 3, 6],
    near = new Float64Array(boxes.length * 6),
    all = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  boxes.forEach((b, i) => {
    for (let k = 0; k < 6; k++) {
      const wide = k % 3 === 1 ? 0 : STAGE.whole,
        edge = k < 3 ? b[k] - wide : b[k] + wide;
      near[i * 6 + k] = edge;
      all[k] = k < 3 ? Math.min(all[k], edge) : Math.max(all[k], edge);
    }
  });
  const most = Math.max(1, Math.floor(TESTS_A_STEP / boxes.length)) * 9;
  for (let o = 0; o + 8 < verts.length; o += 9) {
    if (o && o % most === 0) yield;
    for (let k = 0; k < 3; k++) {
      const from = o + order[k],
        x = verts[from],
        y = verts[from + 1],
        z = verts[from + 2],
        to = k * 3;
      own[to] = placed ? placed[0] * x + placed[4] * y + placed[8] * z + placed[12] : x;
      own[to + 1] = placed ? placed[1] * x + placed[5] * y + placed[9] * z + placed[13] : y;
      own[to + 2] = placed ? placed[2] * x + placed[6] * y + placed[10] * z + placed[14] : z;
    }
    const x0 = Math.min(own[0], own[3], own[6]),
      x1 = Math.max(own[0], own[3], own[6]);
    if (x1 < all[0] || x0 > all[3]) continue;
    const z0 = Math.min(own[2], own[5], own[8]),
      z1 = Math.max(own[2], own[5], own[8]);
    if (z1 < all[2] || z0 > all[5]) continue;
    const y0 = Math.min(own[1], own[4], own[7]),
      y1 = Math.max(own[1], own[4], own[7]);
    for (let i = 0; i < near.length; i += 6) {
      if (x1 < near[i] || x0 > near[i + 3] || y1 < near[i + 1] || y0 > near[i + 4] || z1 < near[i + 2] || z0 > near[i + 5]) continue;
      for (let k = 0; k < 9; k++) triangles.push(own[k]);
      break;
    }
  }
  return triangles;
}

/**
 * What tops are shown with, and what keeps them on it while it rocks: a deck's rails go up and down with the ship.
 * @param {object} mesh The mesh they were found in.
 * @returns {{ visible: boolean, keep: (tops: object[]) => void, follow: () => void }} `visible` is false once it has gone from where it
 *   was read; `keep` takes the tops, as they lie now; `follow` sets them where it is now, for the cost of a glance while it stands.
 */
function carrierOf(mesh) {
  const now = mesh.matrixWorld.elements,
    last = Float64Array.from(now),
    read = _place.copy(mesh.matrixWorld).invert().clone();
  let held = [];
  return {
    visible: true,
    keep(tops) {
      held = tops.map(it => ({
        it,
        middle: new Vector3(it.x, it.top, it.z),
        along: new Vector3(it.x + it.c, it.top, it.z - it.s),
        thick: it.top - it.under,
      }));
    },
    follow() {
      let still = true;
      for (let i = 0; i < 16 && still; i++) still = now[i] === last[i];
      if (still) return;
      last.set(now);
      _place.multiplyMatrices(mesh.matrixWorld, read);
      this.visible = true;
      for (const { it, middle, along, thick } of held) {
        _middle.copy(middle).applyMatrix4(_place);
        _along.copy(along).applyMatrix4(_place).sub(_middle);
        if (Math.hypot(_middle.x - middle.x, _middle.z - middle.z) > STAGE.rocks) this.visible = false;
        const flat = Math.hypot(_along.x, _along.z) || 1;
        it.x = _middle.x;
        it.z = _middle.z;
        it.c = _along.x / flat;
        it.s = -_along.z / flat;
        it.top = _middle.y;
        it.under = _middle.y - thick;
      }
    },
  };
}

/**
 * Tells the people of a film what stands about them.
 * @returns {{ tell: (tops: object[] | undefined, set: object, boxes: object[], soon?: object[]) => Generator<void, number>,
 *   follow: () => void, letGo: () => void }}
 *   `tell(tops, set, boxes, soon)` finds what stands in the boxes (`stageBoxes`) of a set that has looked at them (`createSightSet`) and
 *   adds it to the place's `tops`, a step at a time and in the boxes' order; its value is how many there were. With `soon`, some of
 *   the boxes, only what reaches into those is told of yet. Told again of a set that has looked again, it
 *   sees to what has come and gone since. `follow()`, once a frame, keeps them on what rocks; `letGo()` takes it out of them again.
 */
export function createStageTops() {
  let told = null, // the place's list
    hosts = new Map(); // by what stands there, what its tops are shown with; null for what has none

  function takeOut(gone) {
    let kept = 0;
    for (const it of told) if (!gone.has(it.host)) told[kept++] = it;
    told.length = kept;
  }

  function letGo() {
    if (told && hosts.size) takeOut(new Set([...hosts.values()].filter(Boolean)));
    told = null;
    hosts = new Map();
  }

  function* tell(tops, set, boxes, soon = boxes) {
    if (told !== tops) letGo();
    if (!tops) return 0;
    told = tops;
    const mine = hosts, // another film may have begun between two steps
      floorAt = floorIn(boxes),
      things = new Set(),
      gone = new Set();
    let many = 0;
    for (const box of soon) {
      for (const thing of set.near(box)) things.add(thing);
      yield;
    }
    if (hosts !== mine) return many;
    for (const [thing, host] of hosts) {
      if (things.has(thing)) continue;
      if (host) gone.add(host);
      hosts.delete(thing);
    }
    if (gone.size) takeOut(gone);
    for (const thing of things) {
      if (hosts.has(thing) || thing.leaves || thing.moves || !thing.bvh) continue;
      const about = boxes.filter(b => b.every((v, k) => (k < 3 ? v <= thing.box[k + 3] : v >= thing.box[k - 3]))),
        triangles = yield* trianglesAbout(thing, about),
        boards = yield* boardsInTriangles(triangles, floorAt),
        found = yield* newBoards(boards, tops),
        solids = yield* newBoards(yield* solidsInTriangles(triangles, floorAt, boards), tops);
      if (hosts !== mine) return many;
      if (found.length + solids.length === 0) {
        hosts.set(thing, null);
        continue;
      }
      const host = carrierOf(thing.mesh),
        had = tops.length;
      hosts.set(thing, host);
      setTops(tops, [...found, ...solids], { x: 0, y: 0, z: 0, host });
      host.keep(tops.slice(had));
      many += found.length + solids.length;
      yield;
    }
    return many;
  }

  function follow() {
    for (const host of hosts.values()) host?.follow();
  }

  return { tell, follow, letGo };
}
