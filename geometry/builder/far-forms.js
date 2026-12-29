/**
 * Far forms: the stand-in of a model a few triangles strong, drawn where the model is too far for its detail to read (a tent,
 * a shelter, a yurt or a horse a few pixels across), so that a camp of a thousand of them costs a few thousand triangles
 * beyond its near ground and not millions. A form is unit-sized (x and z from -0.5 to 0.5, y from 0 to 1) and fitted to its
 * model's bounds and colour (`fitFarForm`, `farFormMatrix`). Pure arrays, no renderer.
 *
 * ```js
 * const fit = fitFarForm([{ position: [0, 0, 0, 3, 0, 0, 3, 2, 2, 0, 2, 2], vertices: 4 }]);
 * const at = farFormMatrix(fit); // lays the form `farFormArrays('ridge')` over it
 * ```
 *
 * @level part
 * @need tents, huts or beasts of a few triangles where they are far away
 * @module
 */

import { EXTRA_KEYS, KIT_KEYS } from './house-kit-palette.js';

const UNSEEN_FROM_AFAR = new Set(['glass', 'trim', 'stain']);

/**
 * The forms, each as the models it stands for are built, their fronts to +z:
 * - `box`: a block, its five faces above ground (a wagon, crates, a cookfire's stones);
 * - `ridge`: a ridge tent, its ridge along z and low walls below its eaves;
 * - `lean`: a lean-to's sheet, high at its open front (+z), low at its back;
 * - `round`: a yurt, a six-sided wall under a cone of roof;
 * - `dome`: a hump of hides, a six-sided wall drawn in toward a low peak;
 * - `beast`: a horse or an ox, its body on two pairs of legs and its neck and head up at its front.
 */
export const FAR_FORMS = Object.freeze(['box', 'ridge', 'lean', 'round', 'dome', 'beast']);

const SIDES = 6;

function builder() {
  const position = [],
    normal = [];
  // a triangle facing away from `inside` (a point within the solid it bounds): wound so, and its flat normal with it
  function tri(first, second, third, inside) {
    const ux = second[0] - first[0],
      uy = second[1] - first[1],
      uz = second[2] - first[2],
      vx = third[0] - first[0],
      vy = third[1] - first[1],
      vz = third[2] - first[2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const outward = nx * (first[0] - inside[0]) + ny * (first[1] - inside[1]) + nz * (first[2] - inside[2]) >= 0,
      length = Math.hypot(nx, ny, nz) || 1,
      [p, q] = outward ? [second, third] : [third, second];
    if (!outward) [nx, ny, nz] = [-nx, -ny, -nz];
    for (const v of [first, p, q]) {
      position.push(v[0], v[1], v[2]);
      normal.push(nx / length, ny / length, nz / length);
    }
  }
  const quad = (a, b, c, d, inside) => {
    tri(a, b, c, inside);
    tri(a, c, d, inside);
  };
  // a box between its corners, its floor left out
  function box(x0, x1, y0, y1, z0, z1) {
    const inside = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      at = (x, y, z) => [x, y, z];
    quad(at(x0, y1, z0), at(x1, y1, z0), at(x1, y1, z1), at(x0, y1, z1), inside);
    quad(at(x0, y0, z0), at(x1, y0, z0), at(x1, y1, z0), at(x0, y1, z0), inside);
    quad(at(x0, y0, z1), at(x1, y0, z1), at(x1, y1, z1), at(x0, y1, z1), inside);
    quad(at(x0, y0, z0), at(x0, y0, z1), at(x0, y1, z1), at(x0, y1, z0), inside);
    quad(at(x1, y0, z0), at(x1, y0, z1), at(x1, y1, z1), at(x1, y1, z0), inside);
  }
  // a six-sided wall from y0 to y1 with its top drawn in to `inset` of its foot, and a cone from there to a peak at `peak`
  function round(y1, inset, peak) {
    const inside = [0, y1 / 2, 0],
      ring = (r, y) =>
        Array.from({ length: SIDES }, (_, k) => [Math.cos((k / SIDES) * 2 * Math.PI) * r, y, Math.sin((k / SIDES) * 2 * Math.PI) * r]),
      foot = ring(0.5, 0),
      top = ring(0.5 * inset, y1);
    for (let k = 0; k < SIDES; k++) {
      const n = (k + 1) % SIDES;
      quad(foot[k], foot[n], top[n], top[k], inside);
      tri(top[k], top[n], [0, peak, 0], inside);
    }
  }
  return { position, normal, tri, quad, box, round };
}

const BUILD = {
  box: b => b.box(-0.5, 0.5, 0, 1, -0.5, 0.5),
  ridge: form => {
    const eave = 0.34, // a soldier's ridge tent's eaves stand at a third of its ridge
      inside = [0, 0.4, 0],
      end = z => [
        [-0.5, 0, z],
        [-0.5, eave, z],
        [0, 1, z],
        [0.5, eave, z],
        [0.5, 0, z],
      ],
      back = end(-0.5),
      front = end(0.5);
    for (let k = 0; k < 4; k++) form.quad(back[k], back[k + 1], front[k + 1], front[k], inside);
    for (const face of [back, front]) for (let k = 1; k < 4; k++) form.tri(face[0], face[k], face[k + 1], inside);
  },
  lean: form => {
    // its sheet alone, a thin slab sloping up from its low back posts to its tall front ones: the posts and the shade under
    // it read as one from afar, the open sides and front left open
    const low = 0.4, // its back posts stand at two fifths of its front ones
      thick = 0.05,
      inside = [0, (low + 1) / 2 - thick / 2, 0], // amid the slab, under its middle
      corner = (x, y, z) => [x, y, z],
      top = [corner(-0.5, low, -0.5), corner(0.5, low, -0.5), corner(0.5, 1, 0.5), corner(-0.5, 1, 0.5)],
      under = top.map(([x, y, z]) => corner(x, y - thick, z));
    form.quad(top[0], top[1], top[2], top[3], inside);
    form.quad(under[0], under[1], under[2], under[3], inside);
    for (let k = 0; k < 4; k++) form.quad(top[k], top[(k + 1) % 4], under[(k + 1) % 4], under[k], inside);
  },
  round: b => b.round(0.55, 1, 1),
  dome: b => b.round(0.6, 0.75, 1),
  beast: b => {
    b.box(-0.3, 0.3, 0, 0.5, 0.16, 0.3); // the forelegs
    b.box(-0.3, 0.3, 0, 0.5, -0.4, -0.26); // the hind legs
    b.box(-0.45, 0.45, 0.45, 0.78, -0.45, 0.3); // the body
    b.box(-0.2, 0.2, 0.6, 1, 0.24, 0.5); // the neck and head
  },
};

/**
 * A far form's triangles, unit-sized, flat-shaded and wound outward.
 * @param {string} form - One of {@link FAR_FORMS}.
 * @returns {{ position: Float32Array, normal: Float32Array }} Three numbers a vertex, three vertices a triangle, no index.
 */
export function farFormArrays(form) {
  const make = BUILD[form];
  if (!make) throw new RangeError(`No far form "${form}": one of ${FAR_FORMS.join(', ')}`);
  const b = builder();
  make(b);
  return { position: new Float32Array(b.position), normal: new Float32Array(b.normal) };
}

// Iterative 3-way-partition quickselect on a Float32Array: O(n) average and O(n) on constant/flat axes (walls, floors),
// leaving arr[k] equal to the exact value that full ascending sort() would place at index k.
function selectKth(arr, k, left = 0, right = arr.length - 1) {
  let low = left,
    high = right;
  while (low < high) {
    const mid = (low + high) >>> 1,
      a = arr[low],
      b = arr[mid],
      c = arr[high];
    const pivot = a < b ? (b < c ? b : a < c ? c : a) : a < c ? a : b < c ? c : b;
    let below = low,
      i = low,
      above = high;
    while (i <= above) {
      const v = arr[i];
      if (v < pivot) {
        arr[i] = arr[below];
        arr[below] = v;
        below++;
        i++;
      } else if (v > pivot) {
        arr[i] = arr[above];
        arr[above] = v;
        above--;
      } else {
        i++;
      }
    }
    if (k < below) high = below - 1;
    else if (k > above) low = above + 1;
    else return arr[k];
  }
  return arr[k];
}

/**
 * A model's bounds and colour for its far form: its horizontal extent with the sparse outliers trimmed (guy ropes and pegs
 * round a tent, a pole above a yurt), from the ground (y 0) to its trimmed top, and the mean of its vertices' colours, or, with
 * `byArea`, of its surface's: a model whose small dark parts (a door, a crown ring, ropes) are many vertices and whose broad
 * walls are few then keeps the walls' colour from afar.
 * @param {Array<{ position: ArrayLike<number>, color?: ArrayLike<number>, vertices: number }>} models - The model's parts, three
 *   numbers a vertex in its own frame (its foot at y 0), a colour of three numbers a vertex where it has one.
 * @param {{ trim?: number, byArea?: boolean }} [options] - `trim`: the share of vertices left out at each end of each axis
 *   (0.03); `byArea`: each part's vertices are triangles, three after three, and the colour is their mean weighted by area.
 * @returns {{ min: number[], max: number[], color: number[] } | null} Null for a model without vertices.
 */
export function fitFarForm(models, { trim = 0.03, byArea = false } = {}) {
  const total = models.reduce((sum, model) => sum + model.vertices, 0);
  if (!total) return null;
  const pointXs = new Float32Array(total),
    pointYs = new Float32Array(total),
    pointZs = new Float32Array(total);
  let red = 0,
    green = 0,
    blue = 0,
    filled = 0,
    coloured = 0;
  for (let m = 0; m < models.length; m++) {
    const { position, color: colours, vertices } = models[m];
    if (colours) {
      for (let i = 0, j = 0; i < vertices; i++, j += 3, filled++) {
        pointXs[filled] = position[j];
        pointYs[filled] = position[j + 1];
        pointZs[filled] = position[j + 2];
        if (byArea) continue;
        red += colours[j];
        green += colours[j + 1];
        blue += colours[j + 2];
      }
      if (!byArea) coloured += vertices;
      else
        for (let t = 0; t + 2 < vertices; t += 3) {
          const a = t * 3,
            ux = position[a + 3] - position[a],
            uy = position[a + 4] - position[a + 1],
            uz = position[a + 5] - position[a + 2],
            vx = position[a + 6] - position[a],
            vy = position[a + 7] - position[a + 1],
            vz = position[a + 8] - position[a + 2],
            area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2 / 3;
          for (let q = a; q < a + 9; q += 3) {
            red += colours[q] * area;
            green += colours[q + 1] * area;
            blue += colours[q + 2] * area;
          }
          coloured += area * 3;
        }
    } else {
      for (let i = 0, j = 0; i < vertices; i++, j += 3, filled++) {
        pointXs[filled] = position[j];
        pointYs[filled] = position[j + 1];
        pointZs[filled] = position[j + 2];
      }
    }
  }
  const low = Math.floor(trim * (total - 1)),
    high = Math.ceil((1 - trim) * (total - 1));
  const minX = selectKth(pointXs, low);
  const maxX = high > low ? selectKth(pointXs, high, low + 1, total - 1) : minX;
  const maxY = selectKth(pointYs, high);
  const minZ = selectKth(pointZs, low);
  const maxZ = high > low ? selectKth(pointZs, high, low + 1, total - 1) : minZ;
  return {
    min: [minX, 0, minZ],
    max: [maxX, Math.max(maxY, 1e-3), maxZ],
    color: coloured ? [red / coloured, green / coloured, blue / coloured] : [1, 1, 1],
  };
}

/**
 * The matrix that stands a unit far form in a fitted model's bounds (column-major, as `THREE.Matrix4.elements`).
 * @param {{ min: number[], max: number[] }} fit - From {@link fitFarForm}.
 * @param {Float32Array | number[]} [out] - Sixteen numbers to fill.
 * @returns {Float32Array | number[]} `out`.
 */
export function farFormMatrix({ min, max }, out = new Float32Array(16)) {
  out.fill(0);
  out[0] = max[0] - min[0];
  out[5] = max[1] - min[1];
  out[10] = max[2] - min[2];
  out[12] = (min[0] + max[0]) / 2;
  out[13] = min[1];
  out[14] = (min[2] + max[2]) / 2;
  out[15] = 1;
  return out;
}

/**
 * A filled house kit's far-form fit (createHouseKit's `kitNew`, a prop built into it at its own origin): {@link fitFarForm}
 * over the kinds that show from afar, not its glass, trim or stains. Read before the kit is meshed and let go.
 * @param {Record<string, { positions: ArrayLike<number>, colours: ArrayLike<number>, count: number }>} kit - The kit's builders.
 * @param {{ trim?: number }} [options] - As {@link fitFarForm}.
 * @returns {{ min: number[], max: number[], color: number[] } | null}
 */
export function fitKitFarForm(kit, options) {
  return fitFarForm(
    [...KIT_KEYS, ...EXTRA_KEYS]
      .filter(kind => !UNSEEN_FROM_AFAR.has(kind) && kit[kind]?.count)
      .map(kind => ({
        position: kit[kind].positions,
        color: kit[kind].colours,
        vertices: kit[kind].count / 3,
      })),
    options,
  );
}

const formArrays = new Map();

/**
 * Appends a model's far form to merged arrays, for models stood once each (a pavilion, a wagon, a barge) whose far forms are
 * drawn together as one mesh: the form fitted to the model ({@link fitFarForm}) and stood where the model stands.
 * @param {{ position: number[], normal: number[], color: number[] }} into - The merged arrays, three numbers a vertex each.
 * @param {string} form - One of {@link FAR_FORMS}.
 * @param {{ min: number[], max: number[], color: number[] }} fit - The model's fit.
 * @param {ArrayLike<number>} matrix - Where the model stands: a turn and a move, column-major, without scale.
 * @returns {number} The triangles added.
 */
export function placeFarForm(into, form, fit, matrix) {
  if (!formArrays.has(form)) formArrays.set(form, farFormArrays(form));
  const { position, normal } = formArrays.get(form),
    elements = matrix,
    size = [fit.max[0] - fit.min[0], fit.max[1] - fit.min[1], fit.max[2] - fit.min[2]],
    middle = [(fit.min[0] + fit.max[0]) / 2, fit.min[1], (fit.min[2] + fit.max[2]) / 2];
  for (let i = 0; i < position.length; i += 3) {
    const x = position[i] * size[0] + middle[0],
      y = position[i + 1] * size[1] + middle[1],
      z = position[i + 2] * size[2] + middle[2];
    into.position.push(
      elements[0] * x + elements[4] * y + elements[8] * z + elements[12],
      elements[1] * x + elements[5] * y + elements[9] * z + elements[13],
      elements[2] * x + elements[6] * y + elements[10] * z + elements[14],
    );
    // a normal of a stretched form leans by the stretch's inverse, then turns with the model
    const nx = normal[i] / Math.max(size[0], 1e-6),
      ny = normal[i + 1] / Math.max(size[1], 1e-6),
      nz = normal[i + 2] / Math.max(size[2], 1e-6),
      wx = elements[0] * nx + elements[4] * ny + elements[8] * nz,
      wy = elements[1] * nx + elements[5] * ny + elements[9] * nz,
      wz = elements[2] * nx + elements[6] * ny + elements[10] * nz,
      length = Math.hypot(wx, wy, wz) || 1;
    into.normal.push(wx / length, wy / length, wz / length);
    into.color.push(fit.color[0], fit.color[1], fit.color[2]);
  }
  return position.length / 9;
}
