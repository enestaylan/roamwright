/**
 * Buildings that stand closed: only their outsides, out of the same plans as those one walks into (`createWalkInBuilding`), with a painted room behind
 * every window. Many of them are a few draws, for what lies near one another is one mesh.
 *
 * ```js
 * import { standClosedHouses } from 'roamwright/rendering/premises/closed-houses.js';
 * import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';
 *
 * const kit = createWalkInKit({ mirrored: skyTexture }),
 *   shed = {
 *     name: 'Shed',
 *     at: [30, -12],
 *     outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *     storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8, barred: true }] } }],
 *   };
 * standClosedHouses({ plans: [shed], kit, parent: scene });
 * ```
 *
 * @level world
 * @need buildings of a plan's kind that nobody goes into: neighbours, a skyline of a campus, what is not told from within yet
 * @module
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildOutside } from '../../geometry/premises/building-outside.js';
import { readBuilding } from '../../geometry/premises/building-plan.js';
import { SURFACE, wallFrame } from '../../geometry/builder/city-surface.js';
import { C } from '../../geometry/builder/primitives.js';
import { addHouses } from '../../motion/solids/house-solids.js';
import { insetPolygon, polygonArea } from '../../math/plane/polygon.js';
import { cityMesh } from '../towns/city-mesh.js';

const LINED = { off: 0.35, colour: 0x17181a }; // metres behind the face of the walls

// Dark walls that look inward, behind the panes: a picture taken from inside such a house, or as one passes its corner, never shows its window frames
// hanging in the air before the world outside.
function line(faces, { outline, base, top }) {
  const isOutward = polygonArea(outline) > 0,
    moved = insetPolygon(outline, isOutward ? LINED.off : -LINED.off),
    behind = moved ?? outline; // a house too narrow for it has them right at its walls
  faces.use(SURFACE.paint, C(LINED.colour), 0);
  behind.forEach((from, i) => {
    const { frame, length } = wallFrame(behind[(i + 1) % behind.length], from, 0);
    faces.place(frame);
    faces.panel(0, base, length, top);
  });
}

/**
 * Stands them.
 *
 * @param {object} o
 * @param {object[]} o.plans Each as `readBuilding` takes it, with a door to the open, which stays shut.
 * @param {ReturnType<import('./walk-in-kit.js').createWalkInKit>} o.kit Of it are `outside` and `painted` taken.
 * @param {THREE.Object3D} o.parent
 * @param {ReturnType<import('../../motion/solids/spaces.js').createSpaces>} [o.spaces] The walker's, to be told their walls and roofs.
 * @param {number} [o.cell=160] The side of the squares whose houses are one mesh, metres.
 * @returns {{ group: THREE.Group, houses: { name: string, points: number[][], y0: number, y1: number }[], dispose: () => void }} `houses` as `addHouses` takes them, their outlines in the world.
 */
export function standClosedHouses({ plans, kit, parent, spaces = null, cell = 160 }) {
  const group = new THREE.Group(),
    squares = new Map(), // the walls and the panes of each square
    matrix = new THREE.Matrix4(),
    upright = new THREE.Vector3(0, 1, 0);
  const houses = plans.map(plan => {
    const building = readBuilding(plan),
      { name, at, y, turn, outline, base, top } = building,
      { faces, painted } = buildOutside(building),
      key = at.map(value => Math.floor(value / cell)).join(),
      square = squares.get(key) ?? { walls: [], panes: [] },
      [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    squares.set(key, square);
    line(faces, building);
    matrix.makeRotationAxis(upright, turn).setPosition(at[0], y, at[1]);
    square.walls.push(cityMesh(faces, kit.outside).geometry.applyMatrix4(matrix));
    if (painted.faces) square.panes.push(cityMesh(painted, kit.painted).geometry.applyMatrix4(matrix));
    return { name, points: outline.map(([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos]), y0: y + base, y1: y + top };
  });
  for (const { walls, panes } of squares.values())
    for (const [parts, material] of [
      [walls, kit.outside],
      [panes, kit.painted],
    ]) {
      if (!parts.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      for (const part of parts) part.dispose();
      mesh.geometry.computeBoundingSphere();
      mesh.castShadow = parts === walls;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
  parent.add(group);
  const takeAway = spaces && addHouses(spaces, houses);
  return {
    ...{ group, houses },
    dispose() {
      takeAway?.();
      for (const mesh of group.children) mesh.geometry.dispose();
      group.removeFromParent();
    },
  };
}
