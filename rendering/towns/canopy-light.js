/**
 * The shade under trees: how much of the sky their crowns hide from the ground and from what stands on it. The sun casts its own
 * moving shadows; the sky's light needs this besides, or a paving, a stair or a wall under a closed avenue is as blue as one in the
 * open. The share goes once into the channel in which a town's faces keep how much sky they see, while they are still on the page:
 * their material then lays the light of what hides the sky in its place (`covered` of `cityUniforms`), at no cost to a frame.
 *
 * ```js
 * import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
 * import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
 * import { BoxGeometry, Mesh, MeshStandardMaterial } from 'three';
 * import { shadeStandardMesh, shadeUnderTrees } from 'roamwright/rendering/towns/canopy-light.js';
 *
 * const faces = new CityFaces();
 * faces.use(SURFACE.setts, [0.32, 0.33, 0.34]);
 * faces.ground([[2,0,8], [4,0,8], [2,0,6], [4,0,6]], [[0,0], [2,0], [0,2], [2,2]]);
 * const tile = cityMesh(faces);
 * const trees = new Float32Array([3, 0, 7, 1, 0.5]); // one tree at 3,7
 * const skyAt = shadeUnderTrees([tile], { trees, crowns: [{ foot: 3, top: 10, reach: 4 }] });
 * const stone = new Mesh(new BoxGeometry().translate(3, 0.5, 7), new MeshStandardMaterial());
 * shadeStandardMesh(stone, skyAt);
 * ```
 *
 * @level place
 * @need the shade under an avenue neutral, and under the open sky blue
 * @need the difference between a paved walk under avenues of trees and a square under a single tree
 * @module
 */
import { BufferAttribute, InstancedBufferAttribute } from 'three';
import { shadeCityCorners } from '../../geometry/builder/city-surface.js';
import { TREE_NUMBERS } from '../../geometry/maps/map-woods.js';

const CELL = 12, // metres of the squares the trees are filed in
  FAR = 5, // radii of a crown past which it hides nothing worth counting, and
  FADES = 3, // from how many on it fades out to that
  LONE = 0.7, // how much of what a single crown hides comes back from the open land round it
  CLOSES = 4, // how fast that is lost as other crowns stand about: gone when they hide a quarter of the sky
  STEP = 4, // metres between the places at which the shade by the ground is worked out; between them it runs evenly
  LOW = 6, // metres from the foot of a tree near by: what is nearer than that lies on the ground, the rest are roofs and high walls
  LEVEL = 0.95, // a face that looks up at least so squarely is level
  LEAST = 0.04, // of a way a face looks, too little to count
  TREELESS = -Infinity, // the height of the ground where no tree reaches
  WAYS = [
    [0, 1, 0],
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];

// A crown by its middle over its foot, half its width and half its height, with the lobes that stand out from their middles.
function sizeOf({ foot, top, reach, size = [0, 0] }, scale) {
  const lobe = (size[0] + size[1]) / 2;
  return { middle: (scale * (foot + top)) / 2, wide: scale * (reach + lobe), tall: scale * ((top - foot) / 2 + lobe) };
}

// The crowns with the edge of all they reach, and a flat list of squares with the trees that reach into each.
function fileTrees(trees, crowns, heightAt) {
  const standing = [],
    edge = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const rows of typeof trees[0] === 'number' ? [trees] : trees)
    for (let i = 0; i < rows.length; i += TREE_NUMBERS) {
      const crown = crowns[Math.min(crowns.length - 1, Math.floor(rows[i + 4] * crowns.length))];
      if (!crown) continue;
      const size = sizeOf(crown, rows[i + 3]),
        [x, y, z, far] = [rows[i], rows[i + 1], rows[i + 2], FAR * size.wide];
      if (!(size.wide > 0 && size.middle > 0)) continue;
      standing.push({ ...size, x, z, far, foot: heightAt ? null : y });
      edge.x0 = Math.min(edge.x0, x - far);
      edge.x1 = Math.max(edge.x1, x + far);
      edge.z0 = Math.min(edge.z0, z - far);
      edge.z1 = Math.max(edge.z1, z + far);
    }
  if (!standing.length) return null;
  const across = Math.floor((edge.x1 - edge.x0) / CELL) + 1,
    column = x => Math.floor((x - edge.x0) / CELL),
    row = z => Math.floor((z - edge.z0) / CELL),
    cells = new Array(across * (row(edge.z1) + 1)).fill(undefined), // all there from the start: a list with holes is a slow dictionary
    floors = new Float32Array(cells.length).fill(TREELESS); // how high the ground lies in each square, by one of its trees
  for (const tree of standing)
    for (let v = row(tree.z - tree.far); v <= row(tree.z + tree.far); v++)
      for (let u = column(tree.x - tree.far); u <= column(tree.x + tree.far); u++) {
        (cells[v * across + u] ??= []).push(tree);
        floors[v * across + u] = NaN; // to be asked
      }
  const footOf = tree => (tree.foot ??= heightAt(tree.x, tree.z)); // the ground is asked for those trees alone that need it
  const cellAt = (x, z) => (x < edge.x0 || x > edge.x1 || z < edge.z0 || z > edge.z1 ? -1 : row(z) * across + column(x));
  return {
    edge,
    footOf,
    near: (x, z) => cells[cellAt(x, z)],
    floorAt(x, z) {
      const cell = cellAt(x, z);
      if (cell < 0) return TREELESS;
      const floor = floors[cell];
      return !Number.isNaN(floor) ? floor : (floors[cell] = footOf(cells[cell][0]));
    },
  };
}

// The share of the sky a face still sees among the trees near it, 0 to 1. A crown is the ellipsoid of its leaves: the part of the sky it fills falls with
// the square of its distance, and counts by how squarely the face looks at it; an upright face has but half a sky to lose. `footOf` tells the height a tree stands at.
function openAmong(near, opacity, at, way, footOf) {
  const whole = Math.max(0.5, (1 + way[1]) / 2);
  let open = 1,
    largest = 0,
    sum = 0;
  for (let i = 0; i < near.length; i++) {
    const tree = near[i],
      { wide, tall, far } = tree,
      dx = tree.x - at[0],
      dz = tree.z - at[2],
      flat = dx * dx + dz * dz;
    if (flat >= far * far) continue;
    const dy = footOf(tree) + tree.middle - at[1],
      away = flat + dy * dy,
      facing = dx * way[0] + dy * way[1] + dz * way[2];
    if (!(facing > 0) || away >= far * far) continue; // behind the face, off the map (no height) or too far off
    const apart = Math.sqrt(away),
      seen = (wide * (wide + ((tall - wide) * flat) / away)) / away, // round from below, as tall as it is from the side
      fades = Math.min(1, (FAR - apart / wide) / (FAR - FADES)),
      hidden = opacity * Math.min(1, (seen * facing) / apart / whole) * fades;
    open *= 1 - hidden;
    sum += hidden;
    if (hidden > largest) largest = hidden;
  }
  return open + (1 - open) * LONE * Math.max(0, 1 - CLOSES * (sum - largest));
}

// The shade by the ground, looking up and to the four sides, worked out every few metres where it is first asked for: a ground with its kerbs, steps and low walls has
// several corners to the square metre, and a crown's shade changes over many. The trees round a place stand as high as the ground there.
function shadeByGround({ edge, near }, opacity) {
  const across = Math.ceil((edge.x1 - edge.x0) / STEP) + 2,
    down = Math.ceil((edge.z1 - edge.z0) / STEP) + 2,
    known = [], // a sparse town with only upright posts needs just the upward reading
    at = [0, 0, 0],
    level = () => 0;
  function workOut(place, way) {
    at[0] = edge.x0 + (place % across) * STEP;
    at[2] = edge.z0 + Math.floor(place / across) * STEP;
    const trees = near(at[0], at[2]);
    known[way][place] = trees ? openAmong(trees, opacity, at, WAYS[way], level) : 1;
  }
  function between(x, z, way) {
    const u = (x - edge.x0) / STEP,
      v = (z - edge.z0) / STEP,
      column = Math.floor(u),
      row = Math.floor(v),
      place = row * across + column,
      kept = (known[way] ??= new Float32Array(across * down).fill(-1));
    if (kept[place] < 0) workOut(place, way);
    if (kept[place + 1] < 0) workOut(place + 1, way);
    if (kept[place + across] < 0) workOut(place + across, way);
    if (kept[place + across + 1] < 0) workOut(place + across + 1, way);
    const right = u - column,
      front = kept[place] + (kept[place + 1] - kept[place]) * right,
      back = kept[place + across] + (kept[place + across + 1] - kept[place + across]) * right;
    return front + (back - front) * (v - row);
  }
  // a slanting face takes of each way by the square of how far it looks there, which add up to one; what looks down has no sky to lose
  return (x, z, nx, ny, nz) => {
    if (ny > LEVEL) return between(x, z, 0);
    let open = ny > 0 ? 0 : ny * ny;
    if (ny > LEAST) open += ny * ny * between(x, z, 0);
    if (Math.abs(nx) > LEAST) open += nx * nx * between(x, z, nx > 0 ? 1 : 2);
    if (Math.abs(nz) > LEAST) open += nz * nz * between(x, z, nz > 0 ? 3 : 4);
    return Math.min(1, open);
  };
}

/**
 * Takes from the faces of a town the sky that crowns hide from them. Call it once on whatever lies or stands among the trees, before it is first drawn; the
 * trees and the faces share one frame.
 *
 * @param {Iterable<import('three').Object3D> | { eachTile: Function }} meshes A world's `land` (`createLaidLand`), whose tiles may still be coming, or any `cityMesh`: others are left as they are.
 * @param {object} options
 * @param {ArrayLike<number> | Float32Array[]} options.trees Rows as for `standPlaceTrees`, five numbers a tree, together or by tile as its `onTrees` gives them.
 * @param {Array<{foot: number, top: number, reach: number, size?: number[]} | undefined>} options.crowns The crowns by the fifth number, as a tree's species tells them, metres at the size 1; none for a form without one.
 * @param {(x: number, z: number) => number} [options.heightAt] The ground the trees stand on, where their rows do not tell it.
 * @param {number} [options.opacity=0.85] How much of the sky behind them the leaves of a crown hide, 0 to 1.
 * @param {import('../../geometry/builder/city-surface.js').CityFaces[]} [options.lots] Further faces in the same frame, before they are batched.
 * @returns {(x: number, y: number, z: number, nx?: number, ny?: number, nz?: number) => number} The open share at a point, looking up unless given a unit normal. Pass it to `buildNearAndFar` while furnishing the place, then let it go.
 */
export function shadeUnderTrees(meshes, { trees, crowns, heightAt, opacity = 0.85, lots = [] }) {
  const filed = opacity && trees.length && fileTrees(trees, crowns, heightAt);
  if (!filed) return () => 1;
  const byGround = shadeByGround(filed, opacity),
    at = [0, 0, 0],
    way = [0, 0, 0];
  function skyAt(x, y, z, nx = 0, ny = 1, nz = 0) {
    const floor = filed.floorAt(x, z);
    if (floor === TREELESS) return 1;
    if (Math.abs(y - floor) < LOW) return byGround(x, z, nx, ny, nz);
    at[0] = x;
    at[1] = y;
    at[2] = z;
    way[0] = nx;
    way[1] = ny;
    way[2] = nz;
    return openAmong(filed.near(x, z), opacity, at, way, filed.footOf);
  }
  function shade({ geometry }) {
    const { aKind: kind, position, normal } = geometry?.attributes ?? {};
    if (kind) shadeCityCorners({ position: position.array, normal: normal.array, kind: kind.array }, skyAt, 0, kind.count);
  }
  if (meshes.eachTile) meshes.eachTile(shade);
  else for (const mesh of meshes) shade(mesh);
  for (const lot of lots) shadeCityCorners(lot, skyAt);
  return skyAt;
}

// Use the same sky reading on standard materials. Direct light, glass and the lamps themselves keep their own light.
function underLeaves(shader) {
  shader.vertexShader =
    'attribute float aSkyOpen; varying float vSkyOpen;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSkyOpen = aSkyOpen;');
  shader.fragmentShader =
    'varying float vSkyOpen;\n' +
    shader.fragmentShader.replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n irradiance *= vSkyOpen;');
}

/**
 * Gives a standard material the canopy shade of a city's meshes. Use a mesh with its own geometry and unmodified material, in the frame of the trees.
 * @param {import('three').Mesh | import('three').InstancedMesh} mesh A fixed mesh or upright copies placed by translation. For `isInstancedMesh`, the translation in each `instanceMatrix` gives the foot where that copy reads the sky once.
 * @param {Function} skyAt The reading from `shadeUnderTrees`.
 * @param {number} [minimum=0.5] How much diffuse light returns from the ground under a closed canopy.
 */
export function shadeStandardMesh(mesh, skyAt, minimum = 0.5) {
  const { geometry, material, isInstancedMesh, instanceMatrix } = mesh,
    { position, normal } = geometry.attributes,
    sky = new Uint8Array(isInstancedMesh ? mesh.count : position.count);
  let covered = false;
  for (let i = 0; i < sky.length; i++) {
    const at = 16 * i + 12,
      open = isInstancedMesh
        ? skyAt(instanceMatrix.array[at], instanceMatrix.array[at + 1], instanceMatrix.array[at + 2])
        : skyAt(position.getX(i), position.getY(i), position.getZ(i), normal.getX(i), normal.getY(i), normal.getZ(i));
    sky[i] = Math.round(255 * (minimum + (1 - minimum) * open));
    if (sky[i] < 255) covered = true;
  }
  if (!covered) return;
  const Attribute = isInstancedMesh ? InstancedBufferAttribute : BufferAttribute;
  geometry.setAttribute('aSkyOpen', new Attribute(sky, 1, true));
  material.onBeforeCompile = underLeaves;
  material.needsUpdate = true;
}
