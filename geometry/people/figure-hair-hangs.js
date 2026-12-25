/**
 * Hair that hangs below the nape on a near body: long falls of locks that swing on the hair's bone.
 * @module
 */
import * as THREE from 'three';
import { hang, knot, nearFallRings, plait } from './hair-gathers.js';
import { LAID, laidAt } from './figure-hair-far.js';
import { POINT } from './hair-patch.js';
import { sstep, TAU } from '../../math/numbers/scalar.js';

const FALL_LONG = 0.35,
  // A long fall parts into locks: LOCKS of them across its half turn, each standing out of the sheet by up to LOCK_RELIEF of its
  // round more as it hangs further down, its crown lit and the parting between it and the next in shade (LOCK_SHADE darker),
  // and its tip hanging up to LOCK_TIP metres below the partings at the hem, each lock to a length of its own, so the fall reads
  // as hair and not as one sheet, the palest hair most of all. Laid out (a look's `laid`) the same hair lies together in LAID_LOCKS
  // broad locks, LAID_RELIEF proud of the sheet, their ends rounded (LAID_HEM metres at a lock's crown, LAID_HEM_PARTED at a
  // parting) and never pointed, so it reads as a soft mass on the ground and not as a crown of spikes.
  LOCKS = 7,
  LOCK_RELIEF = 0.09,
  LOCK_SHADE = 0.4,
  LOCK_TIP = 0.11,
  LAID_LOCKS = 4,
  LAID_RELIEF = 0.05,
  LAID_HEM = 0.05,
  LAID_HEM_PARTED = 0.015;
/**
 * The fall under the long locks: a sheet round the back of the head and neck from where the locks leave the head (the mass of the hair
 * is drawn in under it: figure-hair.js), parting into locks down its length and ragged at its hem, each strip's shade by `hash`.
 * `laid`: it will be laid out (layFall), so it parts into fewer, broader locks with rounded ends.
 *
 * @param {object} patch The hair so far; added to.
 * @param {number[][]} rings The fall's outline.
 * @param {object} options
 * @param {number[]} options.colour Linear colour.
 * @param {number} options.salt Tells this person's strips from another's.
 * @param {(a: number, b: number) => number} options.hash The world's hash.
 * @param {boolean} [options.laid=false] It will be laid out.
 */
function nearFall(patch, rings, { colour, salt, hash, laid = false }) {
  const fromAngle = Math.PI + 0.1,
    toAngle = TAU - 0.1,
    long = Math.min(1, (rings[0][0] - rings[rings.length - 1][0]) / FALL_LONG),
    turn = ((laid ? LAID_LOCKS : LOCKS) * TAU) / (toAngle - fromAngle),
    phase = a => (a - fromAngle) * turn + salt * 0.21,
    lock = a => 0.5 + 0.5 * Math.cos(phase(a)), // 1 on a lock's crown, 0 at the parting between two
    reach = a => 0.45 + 0.75 * hash(Math.round(phase(a) / TAU), 7, salt); // how far this lock's tip hangs, of LOCK_TIP
  hang(
    patch,
    rings.map(r => [r[0], r[1], r[2], 0, r[3]]),
    {
      rows: 9,
      sides: 42,
      a0: fromAngle,
      a1: toAngle,
      colour,
      root: 1,
      swell: (v, a) =>
        1 +
        long *
          (0.015 * Math.cos(a * 9 + salt) * (0.4 + v) +
            0.012 * v * Math.cos(a * 5 - salt) +
            (laid ? LAID_RELIEF : LOCK_RELIEF) * (lock(a) - 0.5) * sstep(0.1, 0.6, v)),
      hem: laid
        ? a => long * (LAID_HEM_PARTED + (LAID_HEM - LAID_HEM_PARTED) * Math.sqrt(lock(a)))
        : a => long * (0.02 + 0.03 * (0.5 + 0.5 * Math.sin(a * 6 + salt * 0.37)) + LOCK_TIP * reach(a) * lock(a) ** 2),
      tone: (v, a) => (0.9 + 0.12 * hash(Math.round(a * 5), 3, salt)) * (1 - LOCK_SHADE * (1 - lock(a)) ** 1.5 * sstep(0.05, 0.45, v)),
    },
  );
}

// Lays out the long hair of a figure that lies on its back (a look's `laid`), as the far fall is laid (figure-hair-far.js laidAt):
// every point of the patch from point `first` on that lies below the fall's top (fallen: nearFallRings's) is turned up past
// the crown and pressed onto the ground under the back of the head, its outside up. Its normals turn with it.
function layFall(patch, first, fallen) {
  const { points } = patch,
    [top, , rz, cz] = fallen.rings[0],
    ground = cz - rz - LAID.under,
    at = [0, 0, 0];
  for (let start = first * POINT; start < points.length; start += POINT) {
    const y = points[start + 1];
    if (y >= top) continue;
    const [half, , middle] = fallen.at(y),
      out = Math.max(0, middle - points[start + 2]), // how far behind the fall's middle it lies
      { wide, reach } = laidAt(points[start], top - y, half, at),
      nx = points[start + 3] / wide,
      ny = -points[start + 4] / Math.max(1e-6, reach / (top - y)),
      nz = -points[start + 5] / LAID.flat,
      n = Math.hypot(nx, ny, nz) || 1;
    points[start] = at[0];
    points[start + 1] = top + reach;
    points[start + 2] = ground + LAID.flat * out;
    points[start + 3] = nx / n;
    points[start + 4] = ny / n;
    points[start + 5] = nz / n;
  }
}

/**
 * What a tied cut gathers behind the head. fig.HY is the height of the head's middle.
 *
 * @param {object} patch The hair so far; added to.
 * @param {string} style The cut's style.
 * @param {object} mass What its hair lies on.
 */
function nearTie(patch, fig, head, style, mass) {
  const { hair, HY: headHeight } = fig,
    ring = (y, rx, rz, cz, x = 0, z = -0.1) => [y, rx, rz, x, z + cz],
    lobes = (n, deep) => (v, a) => 1 + deep * Math.cos(a * n + v * 3) * sstep(0, 0.2, v);
  // Start the gathered hair inside this head's shaped nape; the tie then sits on a continuous lock.
  const nape = () => {
    const p = mass.at(new THREE.Vector3(0, -0.22, -0.976).normalize(), -0.007, new THREE.Vector3());
    const at = head.place([p.x, p.y, p.z, 0, 0, -1]);
    return [at[1], 0.024, 0.019, at[0], at[2]];
  };
  if (style === 'swept')
    hang(
      patch,
      [
        nape(),
        ring(headHeight - 0.045, 0.019, 0.019, -0.001),
        ring(headHeight - 0.085, 0.024, 0.021, -0.014),
        ring(headHeight - 0.135, 0.017, 0.015, -0.018),
        ring(headHeight - 0.17, 0.003, 0.003, -0.016),
      ],
      {
        rows: 7,
        sides: 8,
        colour: hair,
        swell: lobes(3, 0.07),
      },
    );
  if (style === 'tail')
    hang(
      patch,
      [
        nape(),
        ring(headHeight - 0.045, 0.019, 0.019, -0.001),
        ring(headHeight - 0.09, 0.028, 0.024, -0.018),
        ring(1.47, 0.026, 0.022, -0.03),
        ring(1.38, 0.019, 0.016, -0.036),
        ring(1.31, 0.009, 0.008, -0.035),
        ring(1.27, 0.002, 0.002, -0.033),
      ],
      { rows: 11, sides: 9, colour: hair, swell: lobes(3, 0.09) },
    );
  if (style === 'bun') knot(patch, head.place, [0, 0.07, -0.094], { size: [0.043, 0.038, 0.043], colour: hair, rows: 8, sides: 14 });
  if (style === 'topknot') knot(patch, head.place, [0, 0.135, -0.03], { size: [0.027, 0.032, 0.027], colour: hair, rows: 7, sides: 12 });
  if (style === 'plait')
    plait(
      patch,
      [
        ring(headHeight - 0.03, 0.027, 0.022, 0),
        ring(1.5, 0.027, 0.02, -0.02),
        ring(1.32, 0.023, 0.018, -0.036),
        ring(1.14, 0.017, 0.014, -0.036),
        ring(1.06, 0.004, 0.004, -0.034),
      ],
      {
        turn: 0.036,
        sides: 6,
        side: Math.PI / 2,
        colour: hair,
      },
    );
  if (style === 'braids')
    for (const s of [-1, 0, 1])
      plait(
        patch,
        [
          ring(headHeight + 0.0, 0.016, 0.013, 0, s * 0.05, -0.085 + Math.abs(s) * 0.02),
          ring(1.5, 0.016, 0.013, -0.02, s * 0.05, -0.085 + Math.abs(s) * 0.02),
          ring(1.3, 0.015, 0.012, -0.03, s * 0.05, -0.085 + Math.abs(s) * 0.02),
          ring(1.12, 0.007, 0.006, -0.03, s * 0.05, -0.085 + Math.abs(s) * 0.02),
        ],
        { turn: 0.04, sides: 4, side: Math.PI / 2, colour: hair, from: s * 3.3 },
      );
}

export { layFall, nearFall, nearFallRings, nearTie };
