/**
 * Bedded quarry benches fitted to the drawn ground, with openings into the wall. Worker-safe.
 *
 * ```js
 * const ground = (x, z) => (Math.hypot(x, z) < 29 ? 2 : Math.hypot(x, z) < 38 ? 8 : 14);
 * const pit = { cx: 0, cz: 0, rx: 46, rz: 44, floor: 2, bench: 6, benches: 2, points: 128, ground, dust: () => [0.4, 0.35, 0.27], bed: 2, tones: [0xa99c84, 0xc0b193], capTone: 0xc5b69e, seed: 45 };
 * await buildQuarryBenches(pit, into, null, { rng: mulberry32(15), breathe: async () => {} });
 * ```
 *
 * @level place
 * @need an open quarry, its walls cut down in steps
 * @module
 */
import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { C, TRS } from '../builder/primitives.js';
import { buildQuarryFace } from './quarry-face.js';

const FACE_FOOT = 0.6, // metres the drawn ground has risen over a bench's level where its face stands: its rise starts behind the face
  FACE_BACK = 14, // metres behind the last face at which the surrounding land is read: no face stands over the land round the pit
  TOP_EVEN = 4, // points either side over which that level is evened out along the face
  CAP_LAST = 2, // metres the rounded lip folds back before it meets the ground
  CAP_STEP = 2, // metres between samples up the slope behind the face
  CAP_HANG = 2.5, // metres below the lip at which the slope can take over
  FAR_EVERY = 4, // the far view takes every fourth column
  RUN_GAP = 6, // metres between neighbouring points of a face, at most: a foot found farther on is a break
  SHORTEST_RUN = 6, // points: a shorter stretch of a face between its breaks (by the ramp, a cut, the lake) is left out
  FAR_BEDS = [0, 0.55], // fewer rows per bed in the far view
  CUT_OUT = 1.5, // metres out from a cut's mouth where its brow stands
  CUT_BACK = 26, // metres behind a portal where the first bench meets solid ground
  CUT_BLEND = 9, // metres either side of a portal over which the face turns into its mouth
  RAMP_CLEAR = 11, // metre margin beyond the road where the ground supplies the sides of the ramp
  BROW_OVER = 0.45; // overlap the drift roof to hide its leading edge

// True where (x, z) lies in the ramp's cutting.
function onRamp(pit, x, z) {
  if (!pit.ramp) return false;
  const { dir, half } = pit.ramp,
    ex = x - pit.cx,
    ez = z - pit.cz;
  return ex * dir[0] + ez * dir[1] > 0 && Math.abs(ex * dir[1] - ez * dir[0]) < half + RAMP_CLEAR;
}

// Find the first rise on the drawn ground. Where the surrounding land is lower there is no visible bench.
function drawnRadius(pit, c, s, level) {
  const rises = r => pit.ground(pit.cx + c * pit.rx * r, pit.cz + s * pit.rz * r) > level;
  let hi = 0.53;
  while (hi < 1.3 && !rises(hi)) hi += 0.025;
  if (hi >= 1.3) return 0;
  let lo = hi - 0.025;
  for (let j = 0; j < 7; j++) {
    const mid = (lo + hi) / 2;
    if (rises(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}
// Where a ray from the middle meets a drift's entrance plane. The same radial columns join both jambs of the arch to
// the surrounding bench, even where the trench behind the portal has cut through the native slope.
function portalOnRay(pit, dx, dz) {
  for (const cut of pit.cuts) {
    const along = dx * cut.dx + dz * cut.dz;
    if (along <= 0) continue;
    const r = ((cut.x - pit.cx) * cut.dx + (cut.z - pit.cz) * cut.dz - CUT_OUT) / along,
      x = pit.cx + dx * r,
      z = pit.cz + dz * r,
      w = (x - cut.x) * cut.dz - (z - cut.z) * cut.dx,
      join = 1 - sstep(cut.half, cut.half + CUT_BLEND, Math.abs(w));
    if (join) return { cut, x, z, w, join };
  }
  return null;
}
async function benchLine(pit, bench, n, breathe) {
  const line = [],
    fine = bench === 0 ? 4 : 1,
    floor = pit.floor + bench * pit.bench;
  for (let i = 0; i <= n * fine; i++) {
    const a = Math.PI / 2 + (i / (n * fine)) * TAU,
      cos = Math.cos(a),
      sin = Math.sin(a),
      dx = cos * pit.rx,
      dz = sin * pit.rz,
      portal = bench === 0 && portalOnRay(pit, dx, dz);
    if (i % fine && !portal) continue;
    const r = drawnRadius(pit, cos, sin, floor + FACE_FOOT);
    if (!r) {
      line.push(null);
      continue;
    }
    let x = pit.cx + dx * r - cos * pit.faceOutset,
      z = pit.cz + dz * r - sin * pit.faceOutset,
      back = FACE_BACK,
      foot = floor - 1.5,
      soffit;
    if (portal) {
      const { cut, w, join } = portal,
        roof = cut.roof(w, CUT_OUT);
      x = lerp(x, portal.x, join);
      z = lerp(z, portal.z, join);
      if (Math.abs(w) < cut.half + 0.8) soffit = [x + cut.dx * 3, cut.floor + cut.roof(w, CUT_OUT - 3) + 0.15, z + cut.dz * 3];
      foot = roof > 0 ? cut.floor + roof - BROW_OVER : Math.min(foot, pit.ground(x, z) - 0.5);
      back = lerp(FACE_BACK, CUT_BACK, join);
    }
    const height = portal ? floor + pit.bench + 0.2 : pit.ground(x + cos * (back + 5), z + sin * (back + 5));
    line.push(
      height < floor + FACE_FOOT || onRamp(pit, x, z) ? null : { x, z, c: cos, s: sin, height, foot, back, opening: !!portal, soffit },
    );
    if (breathe && (line.length & 63) === 0) await breathe();
  }
  return line;
}
/**
 * Mesh a quarry's stepped faces, joining each drift's roof to the lowest bench.
 * Height and colour are sampled in the builders' local frame. At full detail, optional fallen blocks share the caller's
 * instanced rock geometry. Each bench yields between sampling and meshing so a streaming set can give frames back.
 *
 * @param {object} options
 * @param {number} options.cx Center X in metres.
 * @param {number} options.cz Center Z in metres.
 * @param {number} options.rx Radius along X in metres.
 * @param {number} options.rz Radius along Z in metres.
 * @param {number} options.floor Pit floor elevation in metres.
 * @param {number} options.bench Rise between benches in metres.
 * @param {number} [options.benches=8] Maximum number of benches to look for.
 * @param {number} [options.points=640] Angular samples for the near faces, before extra samples around openings.
 * @param {number} [options.rockCount=330] Candidate locations for fallen blocks per bench.
 * @param {number} [options.faceOutset=0.6] Metres the decorative faces stand into the pit from the sampled rise.

 * @param {{dir: number[], half: number}} [options.ramp] Ramp bearing and half width in metres.
 * @param {Array<{x: number, z: number, dx: number, dz: number, floor: number, half: number, roof: Function}>} [options.cuts]
 *   Drift mouths and inward unit directions, with floor elevation, half width and a roof sampler from createQuarryDriftRoof.
 * @param {(x: number, z: number) => number} options.ground Drawn ground height.
 * @param {(x: number, z: number) => number[]} options.dust Linear RGB of ground beyond a bench's cap.
 * @param {number} options.bed Height of a rock bed in metres.
 * @param {number[]} options.tones Rock bed colours in sRGB hex.
 * @param {number} options.capTone Cap dust colour in sRGB hex.
 * @param {number} options.seed First bench's seed.
 * @param {Function} [options.noise] Optional seeded fBm sampler for the faces.
 * @param {Function} [options.hash] Optional coordinate hash for the faces.
 * @param {Function} [options.color=C] sRGB hex to linear RGB, with optional jitter.
 * @param {object} [options.rock] Shared rock unit geometry, required when building fallen blocks.
 * @param {object} face Geometry builder for the faces.
 * @param {object|null} rocks Optional instance builder for fallen blocks.
 * @param {object} work
 * @param {() => number} work.rng Random source for fallen blocks.
 * @param {() => Promise<void>} work.breathe Callback yielding to the caller between build stages.
 * @param {boolean} [work.far=false] Use fewer angular samples and bed rows for the far view.
 * @returns {Promise<void>}
 */
export async function buildQuarryBenches(options, face, rocks, { rng, breathe, far = false }) {
  const pit = { benches: 8, points: 640, rockCount: 330, faceOutset: FACE_FOOT, cuts: [], color: C, ...options };
  const n = far ? Math.max(2, Math.floor(pit.points / FAR_EVERY)) : pit.points;
  for (let bench = 0; bench < pit.benches; bench++) {
    let run = [];
    const flush = async () => {
      if (run.length >= (far ? 2 : SHORTEST_RUN)) await benchFace(pit, face, run, bench, far, breathe); // a scrap of a face, between breaks, is a twisted ribbon
      run = [];
    };
    const line = await benchLine(pit, bench, n, breathe);
    if (!line.some(Boolean)) break;
    await breathe();
    for (const p of line) {
      const last = run.at(-1);
      if (p && last && Math.hypot(p.x - last.x, p.z - last.z) > RUN_GAP * (far ? FAR_EVERY : 1)) {
        // The trench can make the sampled foot jump one ground cell on its approach to a jamb. The intact wall spans it.
        const byPortal = !bench && pit.cuts.some(cut => Math.hypot(p.x - cut.x, p.z - cut.z) < CUT_BACK);
        if (!byPortal) await flush();
      }
      if (p) run.push(p);
      else await flush();
    }
    await flush();
    await breathe();
    if (far || !rocks) continue;
    for (let i = 0; i < pit.rockCount; i++) {
      const p = line[Math.round((i / pit.rockCount) * (line.length - 1))];
      if (!p || p.opening) continue;
      for (let k = 0; k < 2; k++) {
        const out = 1.2 + rng() * 3.4,
          size = 0.5 + rng() * rng() * 2.6,
          x = p.x - p.c * out,
          z = p.z - p.s * out;
        rocks.add(
          pit.rock,
          pit.color(pit.tones[(rng() * pit.tones.length) | 0], 0.08, rng),
          TRS(x, pit.ground(x, z) - size * 0.2, z, size * 1.3, size * 0.8, size, rng() * 6, rng() * 0.5),
        );
      }
      if ((i & 31) === 31) await breathe();
    }
  }
}
// Run the lip straight back toward the rock until the slope under it can take over. Each lip follows its own radial line,
// so the caps of neighbouring columns cannot cross at a corner.
function capOver(pit, p, top) {
  let d = CAP_LAST;
  while (d < p.back) {
    const x = p.x + p.c * d,
      z = p.z + p.s * d;
    if (onRamp(pit, x, z) || pit.ground(x, z) >= top - CAP_HANG) break;
    d += CAP_STEP;
  }
  return d;
}
// One unbroken stretch of a bench's face, its points along the wall's foot: each turned to face the pit, from under the ground in
// front of it up to the next bench's level, or the ground behind it where that is lower (the last bench), and running back over
// the bench's top to the next face.
function benchFace(pit, face, run, bench, far, breathe = null) {
  const n = run.length,
    pts = [],
    level = pit.floor + (bench + 1) * pit.bench + 0.2,
    groundTop = run.map(p => Math.min(level, p.height + 0.3));
  for (let i = 0; i < n; i++) {
    const point = run[i],
      a = run[Math.max(0, i - 1)],
      c = run[Math.min(n - 1, i + 1)],
      tx = c.x - a.x,
      tz = c.z - a.z,
      l = Math.hypot(tx, tz) || 1;
    let nx = -tz / l,
      nz = tx / l;
    if (nx * (pit.cx - point.x) + nz * (pit.cz - point.z) < 0) {
      nx = -nx;
      nz = -nz;
    }
    let even = 0;
    for (let k = -TOP_EVEN; k <= TOP_EVEN; k++) even += groundTop[Math.min(n - 1, Math.max(0, i + k))];
    const top = Math.min(point.height + 0.3, even / (2 * TOP_EVEN + 1)),
      cap = capOver(pit, point, top);
    pts.push({
      x: point.x,
      z: point.z,
      nx,
      nz,
      y0: point.foot,
      soffit: point.soffit,
      top,
      backX: point.c,
      backZ: point.s,
      cap,
      dust: pit.dust(point.x + point.c * cap, point.z + point.s * cap),
    });
  }
  return buildQuarryFace(face, pts, {
    floor: pit.floor,
    bed: pit.bed,
    tones: pit.tones,
    capTone: pit.capTone,
    seed: pit.seed + bench,
    cap: CAP_LAST,
    ground: pit.ground,
    rows: far ? FAR_BEDS : undefined,
    noise: pit.noise,
    hash: pit.hash,
    color: pit.color,
    breathe,
  });
}
