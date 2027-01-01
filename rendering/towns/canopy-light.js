/**
 * The shade under trees: how much of the sky their crowns hide from the ground and from what stands on it. The sun casts its own
 * moving shadows; the sky's light needs this besides, or a paving, a stair or a wall under a closed avenue is as blue as one in the
 * open. The share goes once into the channel in which a town's faces keep how much sky they see, while they are still on the page:
 * their material then lays the light of what hides the sky in its place (`covered` of `cityUniforms`), at no cost to a frame.
 *
 * ```js
 * import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
 * import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
 * import { shadeUnderTrees } from 'roamwright/rendering/towns/canopy-light.js';
 *
 * const faces = new CityFaces();
 * faces.use(SURFACE.setts, [0.32, 0.33, 0.34]);
 * faces.ground([[2,0,8], [4,0,8], [2,0,6], [4,0,6]], [[0,0], [2,0], [0,2], [2,2]]);
 * const tile = cityMesh(faces);
 * const trees = new Float32Array([3, 0, 7, 1, 0.5]); // one tree at 3,7
 * shadeUnderTrees([tile], { trees, crowns: [{ foot: 3, top: 10, reach: 4 }] });
 * ```
 *
 * @level place
 * @need the shade under an avenue neutral, and under the open sky blue
 * @need the difference between a paved walk under avenues of trees and a square under a single tree
 * @module
 */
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
  SKY = 3, // which of a corner's numbers in `aKind` is its share of the sky
  LONGEST = 127, // a unit's length in the bytes of its normals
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
  for (let i = 0; i < trees.length; i += TREE_NUMBERS) {
    const crown = crowns[Math.min(crowns.length - 1, Math.floor(trees[i + 4] * crowns.length))];
    if (!crown) continue;
    const size = sizeOf(crown, trees[i + 3]),
      [x, y, z, far] = [trees[i], trees[i + 1], trees[i + 2], FAR * size.wide];
    if (!(size.wide > 0 && size.middle > 0)) continue;
    standing.push({ ...size, x, z, far, foot: heightAt ? null : y });
    edge.x0 = Math.min(edge.x0, x - far);
    edge.x1 = Math.max(edge.x1, x + far);
    edge.z0 = Math.min(edge.z0, z - far);
    edge.z1 = Math.max(edge.z1, z + far);
  }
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
    if (facing <= 0 || away >= far * far) continue; // behind the face, or too far off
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
    known = WAYS.map(() => new Float32Array(across * down).fill(-1)),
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
      kept = known[way];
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
 * @param {ArrayLike<number>} options.trees Rows as for `standPlaceTrees`, five numbers a tree.
 * @param {Array<{foot: number, top: number, reach: number, size?: number[]} | undefined>} options.crowns The crowns by the fifth number, as a tree's species tells them, metres at the size 1; none for a form without one.
 * @param {(x: number, z: number) => number} [options.heightAt] The ground the trees stand on, where their rows do not tell it.
 * @param {number} [options.opacity=0.85] How much of the sky behind them the leaves of a crown hide, 0 to 1.
 */
export function shadeUnderTrees(meshes, { trees, crowns, heightAt, opacity = 0.85 }) {
  if (!trees.length || !opacity) return;
  const filed = fileTrees(trees, crowns, heightAt),
    byGround = shadeByGround(filed, opacity);
  function shade({ geometry }) {
    const { aKind: kind, position, normal } = geometry?.attributes ?? {};
    if (!kind) return;
    // the arrays themselves: asked corner by corner through their attributes, a whole country's ground takes far longer
    const [seen, places, ways] = [kind.array, position.array, normal.array],
      [ofKind, ofPlace, ofWay] = [kind.itemSize, position.itemSize, normal.itemSize];
    for (let i = 0; i < kind.count; i++) {
      const from = i * ofPlace,
        x = places[from],
        z = places[from + 2],
        floor = filed.floorAt(x, z);
      if (floor === TREELESS) continue;
      const y = places[from + 1],
        look = i * ofWay,
        nx = ways[look] / LONGEST,
        ny = ways[look + 1] / LONGEST,
        nz = ways[look + 2] / LONGEST,
        isLow = Math.abs(y - floor) < LOW,
        open = isLow ? byGround(x, z, nx, ny, nz) : openAmong(filed.near(x, z), opacity, [x, y, z], [nx, ny, nz], filed.footOf);
      seen[i * ofKind + SKY] = Math.round(seen[i * ofKind + SKY] * open);
    }
  }
  if (meshes.eachTile) meshes.eachTile(shade);
  else for (const mesh of meshes) shade(mesh);
}
