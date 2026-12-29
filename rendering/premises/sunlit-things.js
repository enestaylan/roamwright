/**
 * Which things of a room throw a shadow now: those the sun, or the moon, can reach by a window, an open side, a door or a roof light. All others stand in the shade of the house itself, and drawing
 * them once more into the sun's shadow changes nothing one sees: in a hall of a hundred tables they were half of what a frame cost.
 *
 * @level place
 * @module
 */
import * as THREE from 'three';

const SPARE = 0.3, // metres past the edge of an opening within which a thing is still taken to be reached
  FLAT = 0.02, // the least the light must come in by an opening, along its normal
  TURNED = Math.cos(0.004); // how far the light may turn before it is asked again

/**
 * @param {{ x: number, y: number, z: number, w: number, h: number, nx: number, ny?: number, nz: number }} opening Its middle, breadth and height, metres, and the way into the room, a unit.
 * @param {THREE.Box3} box Round a thing, in the same frame. @param {{ x: number, y: number, z: number }} to Towards the light, a unit.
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
    last = new THREE.Vector3(),
    ask = ({ mesh, box }) => (mesh.castShadow = ways.some(way => isLitBy(way, box, last)));
  return {
    add(mesh) {
      const thing = { mesh, box: new THREE.Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position')) };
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
