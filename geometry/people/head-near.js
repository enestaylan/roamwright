/**
 * The sculpted head (head-form.js) as what grows on it asks for it, tens of thousands of times a head: measured once on a lattice about it,
 * each point of which is kept the first time it is wanted, and read between them.
 *
 * @level part
 * @module
 */
import { keptOnce } from '../../runtime/workers/kept-once.js';
import { headForm } from './head-form.js';

const STEP = 4, // millimetres between the lattice's points: a skull is a few hundredths of one from flat between them
  FROM = [-132, -252, -192], // its corner,
  COUNT = [67, 115, 85]; //   and how many points it has each way
// what is measured of it so far: it fills as it is asked, and whoever takes it over from another worker goes on filling it
let kept = null;

const lattice = () => new Float32Array(COUNT[0] * COUNT[1] * COUNT[2]).fill(NaN);

function corner(i, j, k) {
  const o = (k * COUNT[1] + j) * COUNT[0] + i;
  // (read back as it is kept, to the lattice's own precision: the first head to ask is told what every later one is)
  if (Number.isNaN(kept[o])) kept[o] = headForm.distance(FROM[0] + i * STEP, FROM[1] + j * STEP, FROM[2] + k * STEP);
  return kept[o];
}

const cell = new Float64Array(8),
  part = [0, 0, 0];
// The eight points about a place, and how far between them it is; false outside the lattice.
function about(x, y, z) {
  const u = (x - FROM[0]) / STEP,
    v = (y - FROM[1]) / STEP,
    w = (z - FROM[2]) / STEP,
    i = Math.floor(u),
    j = Math.floor(v),
    k = Math.floor(w);
  kept ??= keptOnce('about the head', lattice);
  if (i < 0 || j < 0 || k < 0 || i > COUNT[0] - 2 || j > COUNT[1] - 2 || k > COUNT[2] - 2) return false;
  for (let c = 0; c < 8; c++) cell[c] = corner(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2));
  part[0] = u - i;
  part[1] = v - j;
  part[2] = w - k;
  return true;
}

/**
 * The sculpted head read from a grid instead of worked out anew: the same answers as `headForm`, a fraction of the time, near its
 * skin.
 */
const headNear = {
  /** How far a point of the head's millimetres is from the skin, less than 0 inside. */
  distance(x, y, z) {
    if (!about(x, y, z)) return headForm.distance(x, y, z);
    const [f, g, h] = part,
      a = cell[0] + (cell[1] - cell[0]) * f,
      b = cell[2] + (cell[3] - cell[2]) * f,
      c = cell[4] + (cell[5] - cell[4]) * f,
      d = cell[6] + (cell[7] - cell[6]) * f,
      low = a + (b - a) * g;
    return low + (c + (d - c) * g - low) * h;
  },
  /** The way out there, of unit length, written into `out`. */
  gradient(x, y, z, out) {
    if (!about(x, y, z)) return headForm.gradient(x, y, z, out);
    const [f, g, h] = part,
      [f1, g1, h1] = [1 - f, 1 - g, 1 - h],
      dx = ((cell[1] - cell[0]) * g1 + (cell[3] - cell[2]) * g) * h1 + ((cell[5] - cell[4]) * g1 + (cell[7] - cell[6]) * g) * h,
      dy = ((cell[2] - cell[0]) * f1 + (cell[3] - cell[1]) * f) * h1 + ((cell[6] - cell[4]) * f1 + (cell[7] - cell[5]) * f) * h,
      dz = ((cell[4] - cell[0]) * f1 + (cell[5] - cell[1]) * f) * g1 + ((cell[6] - cell[2]) * f1 + (cell[7] - cell[3]) * f) * g,
      l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    out[0] = dx / l;
    out[1] = dy / l;
    out[2] = dz / l;
    return out;
  },
};

export { headNear };
