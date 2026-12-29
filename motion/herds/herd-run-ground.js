/**
 * The ground under a running herd, worked out ahead on a worker, so that no beast asks for a height while it runs.
 *
 * ```js
 * const run = planHerdRun({ seed: 7, centre: [0, 0], count: 30, ring: { inner: 40, depth: 20 }, from: [{ bearing: 0, pull: 1 }], start: 200, haltAt: 30, pace: [10, 13] });
 * const ground = bakeHerdRunGround(run, groundAt, [1, 1, 0.6].map(size => ({ size, spread: 0.1 }))); // mares, stallions and foals; on a worker
 * ```
 *
 * @level place
 * @need a stampede over hills, its ground worked out before it starts
 * @module
 */

import { herdRunLength, herdRunPathAt } from './herd-run-path.js';

const REACH = 1.6, // the fore and aft contacts used for the body's pitch, in body lengths
  BLOCK = 32, // metres of track per independently encoded span
  WORD = 65535,
  ANGLE = Math.PI / WORD,
  LEVEL = 32768, // the word that stands for no slope
  FIELDS = 4; // distance, height, pitch and transverse grade

/**
 * Assign the same sizes and tint rolls when preparing contacts on a worker and binding the herd's looks.
 *
 * @param {object} run The plan (`planHerdRun`).
 * @param {number} seed A whole number over 0.
 * @param {(beast: number, look: number, size: number, tint: number) => void} visit Called with each.
 */
export function visitHerdRunLooks(run, looks, seed, visit) {
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < run.count; i++) {
    const look = looks[run.kind[i]];
    visit(i, Math.fround(look.size * (1 + (random() - 0.5) * look.spread)), random());
  }
}

/**
 * Bake a height and two slopes along each beast's actual track, including the foal's flank and the exact standing position.
 * The returned typed arrays can be transferred from the planning worker. Heights are metres, pitches are radians.
 *
 * @param {object} run Result of planHerdRun.
 * @param {Function} ground Static terrain height at world x,z.
 * @param {object[]} looks Size and spread for each body kind, matching the renderer.
 * @param {number} [seed] Renderer appearance seed.
 * @returns {object} The heights and slopes, for {@link herdRunGroundReader}.
 */
export function bakeHerdRunGround(run, ground, looks, seed = 1) {
  const firstBlock = new Uint32Array(run.count + 1),
    path = { x: new Float64Array(run.count), z: new Float64Array(run.count), yaw: new Float64Array(run.count) };
  for (let i = 0; i < run.count; i++) firstBlock[i + 1] = firstBlock[i] + Math.max(1, Math.ceil(herdRunLength(run, i) / BLOCK));
  const blocks = firstBlock[run.count],
    offsets = new Uint32Array(blocks + 1),
    heightRange = new Float32Array(blocks * 2);
  let data = new Uint16Array(4096),
    used = 0;

  // Keep only enough contacts to follow the crest and pitch within millimetres. Quantize within each short span:
  // a single world-space half float would lose centimetres on high ground.
  const probes = [],
    knots = [];
  function storeBlock(block, start) {
    let low = Infinity,
      high = -Infinity;
    for (const p of knots) {
      low = Math.min(low, p[1]);
      high = Math.max(high, p[1]);
    }
    const scale = (high - low) / WORD;
    heightRange[2 * block] = low;
    heightRange[2 * block + 1] = scale;
    offsets[block] = used;
    const required = used + knots.length * FIELDS;
    if (required > data.length) {
      const next = new Uint16Array(Math.max(required, data.length * 2));
      next.set(data);
      data = next;
    }
    for (const knot of knots) {
      data[used++] = Math.round((knot[0] - start) * (WORD / BLOCK));
      data[used++] = scale ? Math.round((knot[1] - low) / scale) : 0;
      data[used++] = Math.round(knot[2] / ANGLE) + LEVEL;
      data[used++] = Math.min(WORD, Math.round(Math.atan(knot[3]) / ANGLE) + LEVEL);
    }
  }

  visitHerdRunLooks(run, looks, seed, (i, size) => {
    const reach = REACH * size,
      width = 0.45 * size,
      total = herdRunLength(run, i);
    function sample(distance) {
      herdRunPathAt(run, i, distance, path);
      const x = path.x[i],
        z = path.z[i],
        sin = Math.sin(path.yaw[i]),
        cos = Math.cos(path.yaw[i]),
        front = ground(x + sin * reach, z + cos * reach),
        back = ground(x - sin * reach, z - cos * reach),
        right = ground(x + cos * width, z - sin * width),
        left = ground(x - cos * width, z + sin * width);
      return [distance, ground(x, z), Math.atan2(back - front, 2 * reach) * 0.8, width ? (right - left) / (2 * width) : 0];
    }
    function contactError(a, b, p) {
      const f = (p[0] - a[0]) / (b[0] - a[0]);
      return Math.max(
        Math.abs(p[1] - (a[1] + f * (b[1] - a[1]))),
        reach * Math.abs(p[2] - (a[2] + f * (b[2] - a[2]))),
        width * 0.2 * Math.abs(p[3] - (a[3] + f * (b[3] - a[3]))),
      );
    }
    // Refine where the ground turns between metres, especially on the two sides of a sharp crest.
    function probe(a, m, b) {
      const l = sample((a[0] + m[0]) / 2),
        r = sample((m[0] + b[0]) / 2);
      if (b[0] - a[0] > 0.004 && Math.max(contactError(a, b, l), contactError(a, b, m), contactError(a, b, r)) > 0.002) {
        probe(a, l, m);
        probe(m, r, b);
      } else probes.push(l, m, r, b);
    }
    // Retain the worst contact until one linear segment represents every probe in this span.
    function keep(from, to) {
      let worst = 0.0025,
        split = 0;
      for (let k = from + 1; k < to; k++) {
        const e = contactError(probes[from], probes[to], probes[k]);
        if (e > worst) {
          worst = e;
          split = k;
        }
      }
      if (split) {
        keep(from, split);
        keep(split, to);
      } else knots.push(probes[to]);
    }
    let a = sample(0);
    for (let block = firstBlock[i]; block < firstBlock[i + 1]; block++) {
      const start = (block - firstBlock[i]) * BLOCK,
        end = Math.min(total, start + BLOCK);
      probes.length = 0;
      probes.push(a);
      knots.length = 0;
      knots.push(a);
      for (let distance = start; distance < end; ) {
        distance = Math.min(end, distance + 1);
        const b = sample(distance);
        probe(a, sample((a[0] + distance) / 2), b);
        a = b;
      }
      if (probes.length > 1) keep(0, probes.length - 1);
      storeBlock(block, start);
    }
  });
  offsets[blocks] = used;
  return { firstBlock, offsets, heightRange, samples: data.slice(0, used) };
}

/**
 * A playback cursor per beast. Reuses its interval when advancing, with a binary search for cuts and backward seeks.
 *
 * @param {object} table What {@link bakeHerdRunGround} gave.
 * @param {number} count How many beasts.
 * @returns {{ y: Float32Array, pitch: Float32Array, bank: Float32Array, read: Function }} Call `read` for a beast, then find its
 *   height and slopes at its number.
 */
export function herdRunGroundReader(table, count) {
  const { firstBlock, offsets, samples, heightRange } = table,
    cursor = new Uint32Array(count);
  const y = new Float32Array(count),
    pitch = new Float32Array(count),
    bank = new Float32Array(count);
  function read(i, distance) {
    const start = firstBlock[i],
      block = Math.min(firstBlock[i + 1] - 1, start + Math.floor(Math.max(0, distance) / BLOCK)),
      first = offsets[block],
      last = offsets[block + 1] - FIELDS,
      wanted = (distance - (block - start) * BLOCK) * (WORD / BLOCK);
    let a = cursor[i];
    if (wanted >= samples[last] || first === last) a = last;
    else if (a < first || a >= last || wanted < samples[a] || wanted > samples[a + FIELDS]) {
      let lo = first / FIELDS,
        hi = last / FIELDS;
      while (hi - lo > 1) {
        const mid = (lo + hi) >>> 1;
        if (samples[mid * FIELDS] <= wanted) lo = mid;
        else hi = mid;
      }
      a = lo * FIELDS;
    }
    cursor[i] = a;
    const next = Math.min(last, a + FIELDS),
      share = samples[next] === samples[a] ? 0 : Math.max(0, (wanted - samples[a]) / (samples[next] - samples[a]));
    y[i] = heightRange[2 * block] + heightRange[2 * block + 1] * (samples[a + 1] + share * (samples[next + 1] - samples[a + 1]));
    pitch[i] = ANGLE * (samples[a + 2] - LEVEL + share * (samples[next + 2] - samples[a + 2]));
    bank[i] = ANGLE * (samples[a + 3] - LEVEL + share * (samples[next + 3] - samples[a + 3]));
  }
  return { y, pitch, bank, read };
}
