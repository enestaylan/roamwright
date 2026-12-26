/**
 * The tops of a scene's own furniture: a table, a crate, a boat or a cart shown as a prop tells its place of its boards and of its
 * sides while it stands there or carries people, wherever it goes, so that they keep clear of it as they do of what is built
 * there (geometry/props/furniture-tops.js).
 *
 * @level world
 * @module
 */
import { boardsInTriangles, newBoards, trianglesOf } from '../../geometry/rooms/board-tops.js';
import { solidsInTriangles } from '../../geometry/rooms/solid-tops.js';
import { takeTops } from '../../geometry/props/furniture-tops.js';
import { atOnce } from '../../runtime/frames/in-steps.js';

const PROP = Object.freeze({
  solid: 40000 * 9, // numbers of the triangles a prop is looked through for its sides with at the most: beyond is no thing of a person's size
  beside: 0.3, // metres beside a board within which it is the floor of what stands over it: a deck under its rail
  upright: 0.97, // how straight up it stands at the least: a chair that is thrown over has no seat
});

/** The floor a piece of a prop stands on: the highest of its boards that lies well under it, or the ground it is set on. */
const floorAmong = boards => (x, z, y) => {
  let floor = 0;
  for (const it of boards)
    if (it.top > floor && it.top < y - PROP.beside && Math.abs(it.x - x) < it.hx + PROP.beside && Math.abs(it.z - z) < it.hz + PROP.beside)
      floor = it.top;
  return floor;
};

/** Sets the tops told of a prop where it is now, if it is elsewhere than they were told. */
function place(told, { position, quaternion, scale }) {
  const { at } = told,
    { x: qx, y: qy, z: qz, w } = quaternion,
    turn = Math.atan2(2 * (w * qy + qx * qz), 1 - 2 * (qx * qx + qy * qy));
  if (at.x === position.x && at.y === position.y && at.z === position.z && at.turn === turn && at.s === scale.x) return;
  at.x = position.x;
  at.y = position.y;
  at.z = position.z;
  at.turn = turn;
  at.s = scale.x;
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
  const toldOf = new Map(); // prop -> the place told of it, its tops there and in its own frame, and where it was then

  function* readWork(object) {
    const triangles = trianglesOf(object);
    if (!triangles.length) return;
    const byHand = object.userData.tops ?? [],
      boards = yield* boardsInTriangles(triangles, () => 0),
      sides = triangles.length > PROP.solid ? [] : yield* solidsInTriangles(triangles, floorAmong(boards), boards),
      tops = [...byHand, ...(yield* newBoards(boards, byHand)), ...(yield* newBoards(sides, byHand))];
    if (tops.length) object.userData.tops = tops;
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
    const told = { into, own, tops: own.map(it => ({ ...it, host: object, roams: true })), at: { x: NaN, y: 0, z: 0, turn: 0, s: 1 } };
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
