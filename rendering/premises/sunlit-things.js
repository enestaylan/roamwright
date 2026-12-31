/**
 * Which things of a room throw a shadow now: those the sun, or the moon, can reach by a window, an open side, a door or a roof light. All others stand in the shade of the house itself, and drawing
 * them once more into the sun's shadow changes nothing one sees: in a hall of a hundred tables they were half of what a frame cost.
 *
 * A mesh holds all of one stuff in a room, one thing after another. So it is asked piece by piece, a few hundred triangles each in the order they were built, and only the runs of pieces that the
 * light reaches are drawn into the shadow.
 *
 * ```js
 * import * as THREE from 'three';
 * import { isLitBy } from 'roamwright/rendering/premises/sunlit-things.js';
 *
 * const table = new THREE.Box3(new THREE.Vector3(-0.5, 0, 1), new THREE.Vector3(0.5, 0.8, 2)),
 *   opening = { x: 0, y: 1.5, z: 0, w: 1.2, h: 1.4, nx: 0, nz: 1 };
 * isLitBy(opening, table, { x: 0, y: 0.6, z: -0.8 }); // true: its shadow is worth drawing
 * ```
 *
 * @level place
 * @need the sun's shadows in a hall of many things without drawing every one of them
 * @module
 */
import * as THREE from 'three';

const SPARE = 0.35, // metres past the edge of an opening within which a thing is still taken to be reached
  FLAT = 0.02, // the least the light must come in by an opening, along its normal
  TURNED = Math.cos(0.02), // how far the light may turn before it is asked again: ten metres in, that is less than what is spared
  PIECE = 240, // triangles
  BRIDGED = 20; // pieces between two runs that are drawn with them: a draw of its own costs the script more than five thousand triangles cost the card

/**
 * @param {{ x: number, y: number, z: number, w: number, h: number, nx: number, ny?: number, nz: number }} opening Its middle, breadth and height, metres, and the way into the room, a unit.
 * @param {THREE.Box3} box Round a thing, in the same frame, from `min` to `max`. @param {{ x: number, y: number, z: number }} to Towards the light, a unit.
 * @returns {boolean} Whether light that comes in by the opening may fall on something of the box: never false where it does.
 */
export function isLitBy({ x, y, z, w, h, nx, ny = 0, nz }, { min, max }, to) {
  const comes = to.x * nx + to.y * ny + to.z * nz;
  if (comes > -FLAT) return false;
  // its two sides: level along a wall, and up it; for a roof light both level, as wide as its longer one
  const isLevel = Math.abs(ny) > 0.5,
    [halfWide, halfHigh] = (isLevel ? [Math.max(w, h), Math.max(w, h)] : [w, h]).map(size => size / 2 + SPARE);
  let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let corner = 0; corner < 8; corner++) {
    const px = corner & 1 ? max.x : min.x,
      py = corner & 2 ? max.y : min.y,
      pz = corner & 4 ? max.z : min.z,
      far = Math.max(0, ((x - px) * nx + (y - py) * ny + (z - pz) * nz) / comes), // along the light from the corner to the opening's plane
      [dx, dy, dz] = [px + to.x * far - x, py + to.y * far - y, pz + to.z * far - z],
      u = isLevel ? dx : dz * nx - dx * nz,
      v = isLevel ? dz : dy;
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  return u0 < halfWide && u1 > -halfWide && v0 < halfHigh && v1 > -halfHigh;
}

// The box round each piece of a geometry.
function piecesOf({ index, attributes: { position: at } }) {
  // (straight from the arrays where they are plain: there are tens of thousands of corners in a room, and it is let in between two frames)
  const corners = index?.count ?? at.count,
    points = at.isInterleavedBufferAttribute || at.normalized ? null : at.array,
    order = index?.array,
    point = new THREE.Vector3(),
    boxes = [];
  for (let from = 0; from < corners; from += PIECE * 3) {
    const box = new THREE.Box3();
    for (let i = from, to = Math.min(corners, from + PIECE * 3); i < to; i++) {
      const corner = order ? order[i] : i;
      box.expandByPoint(points ? point.fromArray(points, corner * 3) : point.fromBufferAttribute(at, corner));
    }
    boxes.push(box);
  }
  return boxes;
}

// The runs of pieces that are lit, `[from, count]` in corners, as a draw range counts them.
function runsOf(lit) {
  const runs = [];
  lit.forEach((isLit, i) => {
    if (!isLit) return;
    const last = runs.at(-1);
    if (last && i - last[1] <= BRIDGED) last[1] = i + 1;
    else runs.push([i, i + 1]);
  });
  return runs.map(([from, to]) => [from * PIECE * 3, (to - from) * PIECE * 3]);
}

/**
 * Keeps the things of one room to it.
 *
 * @param {object[]} openings As {@link isLitBy} takes them, all the room has. @param {object[]} [doors=[]] Its doors, as `readBuilding` gives them: open or shut, light may come by them.
 * @returns {{ add: (mesh: THREE.Mesh) => void, follow: (to: { x: number, y: number, z: number }) => void }} `add` takes a mesh that is to throw a shadow, its geometry in the building's frame;
 *   `follow` is told where the light comes from, a unit in that frame, as often as one likes: it asks again only when that has turned.
 */
export function createSunlitThings(openings, doors = []) {
  const ways = [
      ...openings,
      ...doors.flatMap(({ x, y, z, nx, nz, opening: { wide: w, high: h } }) =>
        [1, -1].map(side => ({ x, y: y + h / 2, z, w, h, nx: nx * side, ny: 0, nz: nz * side })),
      ),
    ],
    things = [],
    last = new THREE.Vector3();
  function ask(thing) {
    thing.runs = runsOf(thing.boxes.map(box => ways.some(way => isLitBy(way, box, last))));
    thing.mesh.castShadow = thing.runs.length > 0;
  }
  return {
    add(mesh) {
      const { geometry } = mesh,
        thing = { mesh, boxes: piecesOf(geometry), runs: [[0, Infinity]] };
      // three draws the last of them, and the others are drawn before it
      mesh.onBeforeShadow = (renderer, object, _camera, shadowCamera, _geometry, material) => {
        thing.runs.forEach(([from, count], i) => {
          geometry.setDrawRange(from, count);
          if (i < thing.runs.length - 1) renderer.renderBufferDirect(shadowCamera, null, geometry, material, object, null);
        });
      };
      mesh.onAfterShadow = () => geometry.setDrawRange(0, Infinity);
      things.push(thing);
      if (last.lengthSq()) ask(thing);
    },
    follow(to) {
      if (last.dot(to) > TURNED) return;
      last.copy(to);
      for (const thing of things) ask(thing);
    },
  };
}
