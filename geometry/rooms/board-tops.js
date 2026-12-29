/**
 * Finds the boards in what was built: the flat faces that look up at the height of a table, a bench, a counter or a crate, so that
 * people keep out of every piece of furniture and no builder has to say where it set one (geometry/props/furniture-tops.js).
 *
 * A face counts where its triangles lie level and side by side in the mesh and fill a rectangle or a round; planks laid beside
 * each other are one board. It reads the corners while the mesh still holds them, once.
 *
 * ```js
 * const tops = [];
 * readTops(tops, worldGroup, { groundAt }); // each flat face at a table's height
 * ```
 *
 * @level part
 * @need people who keep out of the tables and counters of a room without being told of each
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { furnitureTop, setTops, topsWithin } from '../props/furniture-tops.js';
import { atOnce, inBreaths } from '../../runtime/frames/in-steps.js';

const BOARD = Object.freeze({
  low: 0.3, // metres over the ground from which a face is furniture's and not a step's,
  high: 24, // and to which: a keep's upper floors lie that much over the ground, and who stands there sees to what is near their hands,
  patch: 4, // metres of ground looked at once for a first sorting,
  steep: 1.5, // and by how much it may rise or fall within them
  narrow: 0.05, // half its width at the least,
  wide: 8, // and half its length at the most: beyond it is a floor
  panel: Object.freeze({ thick: 0.012, long: 0.15, high: 0.12 }), // half as thick, half as long and as high as a panel on its edge is at the least
  plank: 0.012, // half the width of the narrowest face that is looked at: a plank that is laid to a board with others, or a panel's edge
  gap: 0.04, // metres between two planks of one board at the most
  level: 0.003, // metres by which the corners of one face may differ in height, and planks beside each other by five times that
  up: 0.98, // how straight up a face looks
  filled: 0.9, // the share of its rectangle a square face fills,
  round: 0.7, // and a round one, which is as wide as a square of its area
  thin: 0.06, // metres a board is through where nothing shows its underside
  covers: 0.6, // the share of a board's size what stands on it must have for the board to be no top of its own
  about: 72, // corners before and after a face among which its underside is looked for
});
const FACES_A_STEP = 2000, // triangles looked at between two breaths of a page that is drawing
  BOARDS_A_STEP = 200; // and boards
const read = new WeakSet(),
  _corner = new Vector3(),
  _facing = new Vector3(),
  _from = new Vector3(),
  _along = new Vector3(),
  _across = new Vector3();

/**
 * A mesh's triangles, as the boards are looked for in them.
 * @param {object} mesh A three.js mesh whose corners are still held; its world matrix must be current.
 * @returns {{ count: number, at: (i: number, out: Vector3) => Vector3, facing: (i: number, out: Vector3) => Vector3 }} How many corners
 *   there are, where one is in the world, and which way the triangle that begins with it looks.
 */
function facesOf(mesh) {
  const { index, attributes } = mesh.geometry,
    { position, normal } = attributes,
    corners = index?.array ?? null,
    world = mesh.matrixWorld,
    of = i => (corners ? corners[i] : i);
  return {
    count: corners ? index.count : position.count,
    at: (i, out) => out.fromBufferAttribute(position, of(i)).applyMatrix4(world),
    facing: (i, out) => out.fromBufferAttribute(normal, of(i)).transformDirection(world),
  };
}

/** The same of bare triangles: nine numbers each, in the world, their corners turned the way they look. */
function facesOfTriangles(triangles) {
  const at = (i, out) => out.fromArray(triangles, i * 3);
  return {
    count: triangles.length / 3,
    at,
    facing: (i, out) =>
      out
        .subVectors(at(i + 1, _along), at(i, _from))
        .cross(at(i + 2, _across).sub(_from))
        .normalize(),
  };
}

/**
 * The boards among triangles.
 * @param {object} faces What `facesOf` or `facesOfTriangles` gives.
 * @param {(x: number, z: number) => number} groundAt The height of the ground they stand on.
 * @yields {void} Every few thousand triangles.
 * @returns {Generator<void, import('../props/furniture-tops.js').FurnitureTop[]>} In the world.
 */
function* boardsWork({ count, at, facing }, groundAt) {
  const boards = [];
  let face = null;
  // the ground of a few metres round, which tells a roof or a wall's head from what might be a table at the cost of one look
  const heights = new Map();
  function about(x, z) {
    const key = `${Math.floor(x / BOARD.patch)},${Math.floor(z / BOARD.patch)}`;
    if (!heights.has(key)) heights.set(key, groundAt(x, z));
    return heights.get(key);
  }
  function close() {
    const found = face && boardOf(face);
    if (found) {
      const over = found.top - about(found.x, found.z);
      if (over > BOARD.low - BOARD.steep && over < BOARD.high + BOARD.steep) {
        found.under = undersideOf(face, found.top);
        laid(boards, found);
      }
    }
    face = null;
  }
  // The lowest corner straight under one of the face's: the foot of the same box or round.
  function undersideOf({ first, last, points }, top) {
    let under = top - BOARD.thin;
    const [cx, , cz] = points;
    for (let i = Math.max(0, first - BOARD.about); i < Math.min(count, last + BOARD.about); i++) {
      at(i, _corner);
      if (_corner.y < under && Math.abs(_corner.x - cx) < 0.005 && Math.abs(_corner.z - cz) < 0.005) under = _corner.y;
    }
    return under;
  }
  const shape = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  function look(from, to) {
    for (let i = from; i < to; i += 3) {
      if (facing(i, _facing).y < BOARD.up) {
        if (face) close();
        continue;
      }
      for (let k = 0; k < 3; k++) at(i + k, _corner).toArray(shape, k * 3);
      if (Math.max(Math.abs(shape[1] - shape[4]), Math.abs(shape[1] - shape[7])) > BOARD.level) {
        if (face) close();
        continue;
      }
      if (face && !(Math.abs(face.points[1] - shape[1]) < BOARD.level && touches(face.points, shape))) close();
      face ??= { first: i, last: i, points: [] };
      face.points.push(...shape);
      face.last = i + 3;
    }
  }
  const end = count - (count % 3),
    step = FACES_A_STEP * 3;
  for (let i = 0; i < end; i += step) {
    look(i, Math.min(end, i + step));
    yield;
  }
  close();
  const bare = yield* sifted(boards, uncovered(boards));
  return yield* sifted(bare, it => {
    const { panel } = BOARD,
      thick = Math.min(it.hx, it.hz),
      long = Math.max(it.hx, it.hz),
      over = it.top - groundAt(it.x, it.z);
    it.thin = thick < BOARD.narrow;
    if (it.thin && (thick < panel.thick || long < panel.long || it.top - it.under < panel.high)) return false;
    return long <= BOARD.wide && over > BOARD.low && over < BOARD.high;
  });
}

/** The boards that a rule keeps, a few hundred looked at in a step. */
function* sifted(boards, keeps) {
  const kept = [];
  for (let i = 0; i < boards.length; i++) {
    if (i && i % BOARDS_A_STEP === 0) yield;
    if (keeps(boards[i])) kept.push(boards[i]);
  }
  return kept;
}

/** The rule that keeps a board nothing as wide stands on: a wall laid in courses is one thing with one top, whichever that is. */
function uncovered(boards) {
  const on = [],
    lies = { x: 0, z: 0, reach: 0.01, low: 0, high: 0 };
  return it => {
    lies.x = it.x;
    lies.z = it.z;
    lies.low = it.top + 0.01;
    lies.high = it.top + 0.02;
    topsWithin(boards, lies, on);
    const cover = on.find(by => by.hx * by.hz > BOARD.covers * it.hx * it.hz);
    // a leg is under its table, and the table is no deeper for it
    if (cover && it.hx * it.hz > BOARD.covers * cover.hx * cover.hz) cover.under = Math.min(cover.under, it.under);
    return !cover;
  };
}

/** Whether a triangle has a corner of a face's first or last one. */
function touches(points, shape) {
  for (const start of [0, points.length - 9])
    for (let a = start; a < start + 9; a += 3)
      for (let b = 0; b < 9; b += 3) if (Math.abs(points[a] - shape[b]) + Math.abs(points[a + 2] - shape[b + 2]) < 0.004) return true;
  return false;
}

/** The smallest rectangle about a level face, or null where it fills none. */
function boardOf({ points }) {
  let best = null,
    area = 0;
  for (let i = 0; i < points.length; i += 9)
    area +=
      Math.abs(
        (points[i + 3] - points[i]) * (points[i + 8] - points[i + 2]) - (points[i + 6] - points[i]) * (points[i + 5] - points[i + 2]),
      ) / 2;
  for (let k = 0; k < 3; k++) {
    const a = k * 3,
      b = ((k + 1) % 3) * 3,
      dx = points[b] - points[a],
      dz = points[b + 2] - points[a + 2],
      long = Math.hypot(dx, dz);
    if (long < 1e-4) continue;
    const cosine = dx / long,
      sine = -dz / long;
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (let i = 0; i < points.length; i += 3) {
      const lx = points[i] * cosine - points[i + 2] * sine,
        lz = points[i] * sine + points[i + 2] * cosine;
      x0 = Math.min(x0, lx);
      x1 = Math.max(x1, lx);
      z0 = Math.min(z0, lz);
      z1 = Math.max(z1, lz);
    }
    const size = (x1 - x0) * (z1 - z0);
    if (best && best.size <= size) continue;
    const mx = (x0 + x1) / 2,
      mz = (z0 + z1) / 2;
    best = {
      size,
      x: mx * cosine + mz * sine,
      z: mz * cosine - mx * sine,
      hx: (x1 - x0) / 2,
      hz: (z1 - z0) / 2,
      turn: Math.atan2(sine, cosine),
      top: points[1],
    };
  }
  if (!best || Math.min(best.hx, best.hz) < BOARD.plank) return null;
  const filled = area / best.size;
  if (filled < BOARD.round) return null;
  if (filled < BOARD.filled) {
    best.hx *= Math.sqrt(filled);
    best.hz *= Math.sqrt(filled);
  }
  return furnitureTop(best);
}

/** Lays a board beside the last few where it goes on from one of them, else by itself. */
function laid(boards, it) {
  for (let i = boards.length - 1; i >= Math.max(0, boards.length - 3); i--) {
    const by = boards[i],
      along = Math.abs(by.c * it.c + by.s * it.s),
      crossed = along < 0.02;
    if (Math.abs(by.top - it.top) > BOARD.level * 5 || (!crossed && along < 0.9998)) continue;
    const hx = crossed ? it.hz : it.hx,
      hz = crossed ? it.hx : it.hz,
      dx = it.x - by.x,
      dz = it.z - by.z,
      lx = dx * by.c - dz * by.s,
      lz = dx * by.s + dz * by.c;
    const besideX = Math.abs(lz) < 0.1 * by.hz && Math.abs(hz - by.hz) < 0.1 * by.hz && Math.abs(lx) - hx - by.hx < BOARD.gap,
      besideZ = Math.abs(lx) < 0.1 * by.hx && Math.abs(hx - by.hx) < 0.1 * by.hx && Math.abs(lz) - hz - by.hz < BOARD.gap;
    if (!besideX && !besideZ) continue;
    const from = besideX ? Math.min(-by.hx, lx - hx) : Math.min(-by.hz, lz - hz),
      to = besideX ? Math.max(by.hx, lx + hx) : Math.max(by.hz, lz + hz),
      middle = (from + to) / 2;
    if (besideX) ((by.hx = (to - from) / 2), (by.x += middle * by.c), (by.z -= middle * by.s));
    else ((by.hz = (to - from) / 2), (by.x += middle * by.s), (by.z += middle * by.c));
    by.top = Math.max(by.top, it.top);
    by.under = Math.min(by.under, it.under);
    return;
  }
  boards.push(it);
}

/** Works out where an object stands from its parent's place. Three's own walk leaves one that keeps its matrix where it was. */
function placeInWorld(object) {
  if (object.matrixAutoUpdate) object.updateMatrix();
  if (object.parent) object.matrixWorld.multiplyMatrices(object.parent.matrixWorld, object.matrix);
  else object.matrixWorld.copy(object.matrix);
}

/** The same for an object and all it hangs under, from the outermost in. */
function placeUnder(object) {
  if (object.parent) placeUnder(object.parent);
  placeInWorld(object);
}

/** The meshes under an object whose boards are still to be read, each where it stands in the world. */
function unreadMeshes(root) {
  const meshes = [];
  if (root.parent) placeUnder(root.parent);
  root.traverse(mesh => {
    placeInWorld(mesh);
    if (!mesh.isMesh || mesh.isSkinnedMesh || mesh.isInstancedMesh || mesh.isPieceBatch || read.has(mesh)) return;
    const { position, normal } = mesh.geometry.attributes;
    if (!position?.array || !normal?.array || mesh.material?.transparent) return;
    read.add(mesh);
    meshes.push(mesh);
  });
  return meshes;
}

/**
 * The triangles of a thing that has just been made, laid out in its own frame however it is turned: its boards and its solid
 * pieces are then found in one go. A mesh is read once, and one that no longer holds its corners not at all.
 * @param {import('three').Object3D} root The thing.
 * @returns {number[]} Nine numbers each, their corners turned the way they look.
 */
export function trianglesOf(root) {
  const triangles = [],
    corners = [new Vector3(), new Vector3(), new Vector3()],
    meshes = unreadMeshes(root),
    home = new Matrix4().copy(root.matrixWorld).invert();
  for (const mesh of meshes) {
    const { count, at, facing } = facesOf(mesh);
    for (let i = 0; i + 2 < count; i += 3) {
      for (let k = 0; k < 3; k++) at(i + k, corners[k]);
      _along.subVectors(corners[1], corners[0]).cross(_across.subVectors(corners[2], corners[0]));
      if (_along.dot(facing(i, _facing)) < 0) corners.reverse();
      for (const corner of corners) triangles.push(...corner.applyMatrix4(home));
    }
  }
  return triangles;
}

/** The tops told of by hand that lie where these boards do: a land has thousands, and a mesh only ever stands among a few. */
function amongBoards(tops, boards) {
  let x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity;
  for (const { x, z } of boards) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  return tops.filter(({ x, z, hx, hz }) => x + hx + 0.1 > x0 && x - hx - 0.1 < x1 && z + hz + 0.1 > z0 && z - hz - 0.1 < z1);
}

/**
 * The boards nobody told of yet, of those found, a step at a time.
 * @param {import('../props/furniture-tops.js').FurnitureTop[]} boards Those found.
 * @param {import('../props/furniture-tops.js').FurnitureTop[]} byHand Those told of.
 * @yields {void}
 * @returns {Generator<void, import('../props/furniture-tops.js').FurnitureTop[]>} What is left of `boards`.
 */
export function* newBoards(boards, byHand) {
  const near = amongBoards(byHand, boards);
  yield;
  return yield* sifted(
    boards,
    it => !near.some(by => Math.abs(by.top - it.top) < 0.05 && Math.abs(by.x - it.x) < by.hx + 0.1 && Math.abs(by.z - it.z) < by.hz + 0.1),
  );
}

/**
 * The boards in bare triangles, a step at a time: what a mesh that no longer holds its corners shows once they are read back.
 * @param {ArrayLike<number>} triangles Nine numbers each, metres in the world, in the order they were built.
 * @param {(x: number, z: number) => number} groundAt The height of the floor there.
 * @yields {void}
 * @returns {Generator<void, import('../props/furniture-tops.js').FurnitureTop[]>}
 */
export const boardsInTriangles = (triangles, groundAt) => boardsWork(facesOfTriangles(triangles), groundAt);

/** What `readTops` does, in steps. */
function* topsWork(into, root, { groundAt, host = null }) {
  if (!into) return 0;
  const byHand = into.slice();
  let told = 0;
  for (const mesh of unreadMeshes(root)) {
    const found = yield* newBoards(yield* boardsWork(facesOf(mesh), groundAt), byHand);
    setTops(into, found, { x: 0, y: 0, z: 0, host });
    told += found.length;
  }
  return told;
}

/**
 * Tells a place of the boards in what was built there. A mesh is read once, and one that no longer holds its corners not at all;
 * a board that was already told of by hand stays as it was told.
 * @param {import('../props/furniture-tops.js').FurnitureTop[] | undefined} into The place's tops; without them nothing is read.
 * @param {import('three').Object3D} root What was built.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.groundAt The height of the ground there.
 * @param {?{visible: boolean}} [options.host=null] What they are shown with, when it is not always there.
 * @returns {number} How many were found.
 */
export const readTops = (into, root, options) => atOnce(topsWork(into, root, options));

/**
 * `readTops` for what rises in a world that is being drawn: a set's one mesh may hold so many corners that reading them holds a frame.
 * @param {import('../props/furniture-tops.js').FurnitureTop[] | undefined} into As `readTops`'s, and so `root` and `options`.
 * @param {import('three').Object3D} root
 * @param {object} options
 * @param {() => Promise<unknown>} breathe Gives a frame back when one is due (`createBreather`).
 * @returns {Promise<number>} How many were found.
 */
export const readTopsPaced = (into, root, options, breathe) => inBreaths(topsWork(into, root, options), breathe);

/**
 * The same for all that a set added to a world, a mesh at a time with a breath after each.
 * @param {import('../props/furniture-tops.js').FurnitureTop[] | undefined} into As `readTops`'s.
 * @param {import('three').Object3D[]} made What it added.
 * @param {{ groundAt: (x: number, z: number) => number, hostOf?: (root: import('three').Object3D) => ?{visible: boolean} }} options `hostOf` gives what the
 *   boards of one of them are shown with; itself, if not said.
 * @param {() => Promise<unknown>} breathe As `readTopsPaced`'s.
 * @returns {Promise<void>}
 */
export async function readTopsOfSet(into, made, { groundAt, hostOf = root => root }, breathe) {
  for (const root of made) {
    const meshes = [];
    root.traverse(object => object.isMesh && meshes.push(object));
    for (const mesh of meshes) {
      await readTopsPaced(into, mesh, { groundAt, host: hostOf(root) }, breathe);
      await breathe();
    }
  }
}
