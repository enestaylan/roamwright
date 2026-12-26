/**
 * The tops of a scene's own furniture: a table, a crate, a boat or a cart shown as a prop tells its place of its boards and of its
 * sides while it stands there or carries people, wherever it goes, so that they keep clear of it as they do of what is built
 * there (geometry/props/furniture-tops.js). A part of it that turns or slides takes its own tops along: the lid of a chest that is
 * thrown open, or a slab of stone heaved up on its edge, is no table any more.
 *
 * @level world
 * @module
 */
import { Box3, Matrix4, Vector3 } from 'three';
import { boardsInTriangles, newBoards, trianglesOf } from '../../geometry/rooms/board-tops.js';
import { solidsInTriangles } from '../../geometry/rooms/solid-tops.js';
import { takeTops } from '../../geometry/props/furniture-tops.js';
import { atOnce } from '../../runtime/frames/in-steps.js';

const PROP = Object.freeze({
  solid: 40000 * 9, // numbers of the triangles a prop is looked through for its sides with at the most: beyond is no thing of a person's size
  beside: 0.3, // metres beside a board within which it is the floor of what stands over it: a deck under its rail
  upright: 0.97, // how straight up it stands at the least: a chair that is thrown over has no seat
  level: 0.99, // and how level a part of it stays that has turned since: tipped by eight degrees or more, nothing lies on it
  on: 0.02, // metres a top may lie outside the part it is on
});
const _box = new Box3(),
  _at = new Vector3(),
  _now = new Matrix4();

// Where a part is in the prop's own frame.
function within(object, part, out) {
  part.updateMatrix();
  out.copy(part.matrix);
  for (let up = part.parent; up && up !== object; up = up.parent) {
    up.updateMatrix();
    out.premultiply(up.matrix);
  }
  return out;
}

/** The part of a prop each of its tops is on, the smallest that holds it, and where that was then. */
function partsUnder(object, tops) {
  const found = tops.map(() => ({ size: Infinity, part: null, was: null }));
  object.traverse(part => {
    if (!part.isMesh || part.isInstancedMesh || part.isSkinnedMesh) return;
    part.geometry.boundingBox ?? part.geometry.computeBoundingBox();
    const was = within(object, part, new Matrix4()),
      size = _box.copy(part.geometry.boundingBox).applyMatrix4(was).getSize(_at).length();
    _box.expandByScalar(PROP.on);
    tops.forEach((it, i) => {
      if (size < found[i].size && _box.containsPoint(_at.set(it.x, it.top, it.z))) found[i] = { size, part, was: was.clone().invert() };
    });
  });
  return found;
}

// A top of the prop's own frame, taken along by its part from where that was: nowhere once the part is tipped up.
function takeAlong(object, own, { part, was }, out) {
  Object.assign(out, own);
  if (!part) return out;
  const e = within(object, part, _now).multiply(was).elements;
  if (e[5] < PROP.level) out.top = out.under = -Infinity;
  else {
    const turn = Math.atan2(e[8], e[10]),
      c = Math.cos(turn),
      s = Math.sin(turn);
    _at.set(own.x, own.top, own.z).applyMatrix4(_now);
    out.x = _at.x;
    out.z = _at.z;
    out.top = _at.y;
    out.under = _at.y - (own.top - own.under);
    out.c = own.c * c - own.s * s;
    out.s = own.s * c + own.c * s;
  }
  return out;
}

/** The floor a piece of a prop stands on: the highest of its boards that lies well under it, or the ground it is set on. */
const floorAmong = boards => (x, z, y) => {
  let floor = 0;
  for (const it of boards)
    if (it.top > floor && it.top < y - PROP.beside && Math.abs(it.x - x) < it.hx + PROP.beside && Math.abs(it.z - z) < it.hz + PROP.beside)
      floor = it.top;
  return floor;
};

// Whether a part of the prop that has tops is elsewhere in it than when they were told.
function partsMoved(told, object) {
  let moved = false;
  for (const kept of told.parts) {
    const e = within(object, kept.part, _now).elements;
    for (let i = 0; i < 15; i++)
      if (Math.abs(e[i] - kept.at[i]) > 1e-5) {
        moved = true;
        kept.at.set(e);
        break;
      }
  }
  return moved;
}

/** Sets the tops told of a prop where it is now, if it or a part of it is elsewhere than they were told. */
function place(told, object) {
  const { position, quaternion, scale } = object;
  const { at } = told,
    { x: qx, y: qy, z: qz, w } = quaternion,
    turn = Math.atan2(2 * (w * qy + qx * qz), 1 - 2 * (qx * qx + qy * qy));
  const moved = partsMoved(told, object);
  if (!moved && at.x === position.x && at.y === position.y && at.z === position.z && at.turn === turn && at.s === scale.x) return;
  at.x = position.x;
  at.y = position.y;
  at.z = position.z;
  at.turn = turn;
  at.s = scale.x;
  if (moved) told.own.forEach((_, i) => takeAlong(object, object.userData.tops[i], told.on[i], told.own[i]));
  const c = Math.cos(turn),
    s = Math.sin(turn);
  for (let i = 0; i < told.tops.length; i++) {
    const it = told.tops[i],
      own = told.own[i];
    it.x = at.x + (own.x * c + own.z * s) * at.s;
    it.z = at.z + (own.z * c - own.x * s) * at.s;
    it.c = own.c * c - own.s * s;
    it.s = own.s * c + own.c * s;
    it.hx = own.hx * at.s;
    it.hz = own.hz * at.s;
    it.top = at.y + own.top * at.s;
    it.under = at.y + own.under * at.s;
  }
}

/**
 * Keeps the tops of the props that stand about in the list of the place shown.
 * @param {() => ?import('../../geometry/props/furniture-tops.js').FurnitureTop[]} getTops The list of the place shown now.
 * @returns {{ read: (object: object) => void, readWork: (object: object) => Generator<void, void>, stand: (object: object) => void,
 *   follow: (object: object, stands: boolean) => void, takeAway: (object: object) => void }} `read(object)` finds the boards and
 *   the sides of a prop just made, beside those it tells of itself (`userData.tops`, laid out in its own frame at a scale of 1),
 *   and `readWork(object)` does so in steps; `stand(object)` tells of them where it stands now; `follow(object, stands)`, once a
 *   frame, keeps them where it is, and tells of none while it does not stand: held in a hand, thrown or fallen over;
 *   `takeAway(object)` takes them back. A prop without any costs nothing.
 */
export function createPropTops(getTops) {
  const partsOf = new WeakMap(), // prop -> the part each of its tops is on, and where that was as they were read
    toldOf = new Map(); // prop -> the place told of it, its tops there and in its own frame, and where it was then

  function* readWork(object) {
    const triangles = trianglesOf(object);
    if (!triangles.length) return;
    const byHand = object.userData.tops ?? [],
      boards = yield* boardsInTriangles(triangles, () => 0),
      sides = triangles.length > PROP.solid ? [] : yield* solidsInTriangles(triangles, floorAmong(boards), boards),
      tops = [...byHand, ...(yield* newBoards(boards, byHand)), ...(yield* newBoards(sides, byHand))];
    if (!tops.length) return;
    object.userData.tops = tops;
    partsOf.set(object, partsUnder(object, tops));
  }

  function takeAway(object) {
    if (!toldOf.has(object)) return;
    takeTops(toldOf.get(object).into, object);
    toldOf.delete(object);
  }

  function stand(object) {
    const own = object.userData.tops;
    if (!own) return;
    takeAway(object);
    const into = getTops();
    if (!into) return;
    if (!partsOf.has(object)) partsOf.set(object, partsUnder(object, own));
    const on = partsOf.get(object),
      told = {
        into,
        own: own.map(it => ({ ...it })),
        on,
        parts: [...new Set(on.map(({ part }) => part))].filter(Boolean).map(part => ({ part, at: new Float64Array(16) })),
        tops: own.map(it => ({ ...it, host: object, roams: true })),
        at: { x: NaN, y: 0, z: 0, turn: 0, s: 1 },
      };
    place(told, object);
    into.push(...told.tops);
    toldOf.set(object, told);
  }

  function follow(object, stands) {
    if (!object.userData.tops) return;
    const { x, z } = object.quaternion;
    if (!stands || 1 - 2 * (x * x + z * z) < PROP.upright) return takeAway(object);
    const told = toldOf.get(object);
    if (told && told.into === getTops()) place(told, object);
    else stand(object);
  }

  return { read: object => atOnce(readWork(object)), readWork, stand, follow, takeAway };
}
