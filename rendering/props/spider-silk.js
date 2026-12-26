/**
 * Spiders' silk: threads let down out of the dark by the hundred, each settling to its own length and swaying a little; and a web that draws
 * itself on over whatever lies there, from the middle outwards, under a skin of finer stuff.
 *
 * ```js
 * import * as THREE from 'three';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { LYING_PERSON, createSilkFall, createWebOver, overLying } from 'roamwright/rendering/props/spider-silk.js';
 *
 * const material = new THREE.MeshBasicMaterial({ color: 0xdde6f6, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
 * const silk = createSilkFall({ count: 170, material, random: mulberry32(250) });
 * const web = createWebOver({
 *   over: overLying(LYING_PERSON),
 *   material,
 *   random: mulberry32(256),
 * });
 * scene.add(silk.mesh, web.mesh);
 * silk.update(seconds);
 * web.update(0.5); // half spun
 * ```
 *
 * @level part
 * @need a spiders' lair, or someone wrapped in web
 * @module
 */
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshLambertMaterial, PlaneGeometry } from 'three';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';

// Threads as ribbons a few millimetres wide, two triangles to a stretch: `count` stretches, all to be laid with `layStretch`.
function ribbons(count) {
  const geometry = new BufferGeometry(),
    index = new Uint32Array(count * 6);
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 12), 3));
  for (let i = 0; i < count; i++) for (let k = 0; k < 6; k++) index[i * 6 + k] = i * 4 + [0, 1, 2, 2, 1, 3][k];
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

// Stretch `i` of `positions` from `start` to `end`, each `[x, y, z]`, with half its width along x and z in `half`.
function layStretch(positions, i, start, end, [halfX, halfZ]) {
  let n = i * 12;
  for (const [x, y, z] of [start, end])
    for (const side of [-1, 1]) {
      positions[n++] = x + side * halfX;
      positions[n++] = y;
      positions[n++] = z + side * halfZ;
    }
}

/**
 * Threads that come down out of the dark over a patch of ground.
 *
 * @param {object} silk
 * @param {number} [silk.count=170] - How many.
 * @param {number} [silk.tall=15] - The height they are let down from, metres; they stand half as far apart again up there.
 * @param {[number, number]} [silk.reach=[1.05, 0.62]] - Metres from the middle to the outermost, along x and along z.
 * @param {[number, number]} [silk.low=[0.1, 0.6]] - The least and the greatest height a thread's end hangs at.
 * @param {number} [silk.over=4.4] - Seconds in which one after another starts down.
 * @param {number} [silk.falling=5.2] - Seconds one takes.
 * @param {number} [silk.sway=0.09] - Metres each way.
 * @param {number} [silk.width=0.0044] - A thread's, metres.
 * @param {import('three').Material} silk.material - Drawn from both sides.
 * @param {() => number} silk.random - Numbers from 0 to 1.
 * @returns {{ mesh: Mesh, update: (seconds: number) => void }} The threads, and what moves them, to be called each frame.
 */
export function createSilkFall({
  count = 170,
  tall = 15,
  reach: [wide, deep] = [1.05, 0.62],
  low: [least, most] = [0.1, 0.6],
  over = 4.4,
  falling = 5.2,
  sway = 0.09,
  width = 0.0044,
  material,
  random,
}) {
  const parts = 5,
    geometry = ribbons(count * parts),
    { position } = geometry.attributes,
    threads = Array.from({ length: count }, () => {
      const bearing = random() * TAU,
        out = Math.sqrt(random()),
        turn = random() * TAU;
      return {
        x: Math.cos(bearing) * out * wide,
        z: Math.sin(bearing) * out * deep,
        from: random() * over,
        phase: random() * TAU,
        low: least + random() * (most - least),
        half: [(width / 2) * Math.cos(turn), (width / 2) * Math.sin(turn)],
      };
    }),
    mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(seconds) {
      threads.forEach((thread, i) => {
        const tip = tall + (thread.low - tall) * sstep(thread.from, thread.from + falling, seconds);
        let last = null;
        for (let k = 0; k <= parts; k++) {
          const down = k / parts,
            y = tall + (tip - tall) * down,
            blown = Math.sin(seconds * 0.7 + thread.phase + y * 0.3) * sway * (1 - Math.abs(2 * down - 1) * 0.4),
            spread = 1 + 0.5 * (y / tall),
            next = [thread.x * spread + blown, y, thread.z * spread + blown * 0.6];
          if (last) layStretch(position.array, i * parts + k - 1, last, next, thread.half);
          last = next;
        }
      });
      position.needsUpdate = true;
    },
  };
}

/** Someone on their back, their head at -x: the outline {@link overLying} takes, for one 1.9 metres long. */
export const LYING_PERSON = Object.freeze([
  Object.freeze([-1.02, 0.16, 0.15]), // the crown of the head
  Object.freeze([-0.84, 0.3, 0.17]),
  Object.freeze([-0.66, 0.36, 0.42]), // the shoulders
  Object.freeze([-0.4, 0.4, 0.48]),
  Object.freeze([-0.1, 0.37, 0.44]),
  Object.freeze([0.2, 0.31, 0.36]),
  Object.freeze([0.52, 0.27, 0.31]),
  Object.freeze([0.84, 0.21, 0.26]),
  Object.freeze([1.02, 0.2, 0.2]), // the feet
]);

/**
 * The shape of what lies along x on the ground, rounded across, for {@link createWebOver}.
 *
 * @param {readonly (readonly number[])[]} outline Places along it, the lowest x first, each `[x, how high it is there, half how wide]`, metres.
 * @param {number} [hangs=0.12] How far out from its sides what lies over it comes to the ground, metres.
 * @returns {(u: number, v: number) => number[]} The point of it at `u` metres along and `v` across, -1 to 1.
 */
export function overLying(outline, hangs = 0.12) {
  return (u, v) => {
    const past = outline.findIndex(([x]) => x > u),
      next = past < 0 ? outline.length - 1 : Math.max(1, past),
      [before, after] = [outline[next - 1], outline[next]],
      share = clamp((u - before[0]) / (after[0] - before[0]), 0, 1),
      [high, wide] = [1, 2].map(word => lerp(before[word], after[word], share));
    return [u, Math.max(0.015, high * Math.sqrt(Math.max(0, 1 - v * v * 0.98)) + 0.03), v * (wide + hangs)];
  };
}

/**
 * A web over something that lies on the ground, told by the shape of what it covers.
 *
 * @param {object} web
 * @param {(u: number, v: number) => number[]} web.over - The point of the covered shape at `u` along it (metres from its middle) and `v`
 *   across it (-1 at one side of it on the ground, 1 at the other): `[x, y, z]`.
 * @param {number} [web.long=2.04] - Metres it covers, along.
 * @param {number} [web.count=620] - How many strands.
 * @param {import('three').Material} web.material - The strands', drawn from both sides.
 * @param {{ color: number, opacity: number } | null} [web.skin=null] - The finer stuff's under them, lit as cloth is: its colour, sRGB, and how much of it there is
 *   once it is all grown; without it there is none.
 * @param {() => number} web.random - Numbers from 0 to 1.
 * @returns {{ mesh: Mesh, update: (share: number, grown?: number) => void }} The web, and what shows so much of its strands, 0 to 1, and of its skin (`grown`, as
 *   much as of the strands if not said).
 */
export function createWebOver({ over, long = 2.04, count = 620, material, skin = null, random }) {
  const parts = 4,
    end = long / 2 + 0.03,
    geometry = ribbons(count * parts),
    mesh = new Mesh(geometry, material);
  for (let i = 0; i < count; i++) {
    // from the middle outwards, so that drawing more of them spreads the web
    const u = (random() - 0.5) * long * Math.sqrt((i + 4) / count),
      v = random() * 2 - 1,
      along = (random() - 0.5) * 0.62,
      across = (random() - 0.5) * 1.3,
      half = 0.0018 + random() * 0.0014;
    let last = over(u, v);
    for (let k = 1; k <= parts; k++) {
      const next = over(clamp(u + (along * k) / parts, -end, end), clamp(v + (across * k) / parts, -1, 1)),
        [x, z] = [next[0] - last[0], next[2] - last[2]],
        length = Math.hypot(x, z) || 1;
      layStretch(geometry.attributes.position.array, i * parts + k - 1, last, next, [(-half * z) / length, (half * x) / length]);
      last = next;
    }
  }
  mesh.frustumCulled = false;
  let film = null;
  if (skin) {
    film = new MeshLambertMaterial({ color: skin.color, transparent: true, depthWrite: false, side: DoubleSide });
    const sheet = new PlaneGeometry(long + 0.04, 2, 30, 14),
      { position } = sheet.attributes;
    for (let i = 0; i < position.count; i++) position.setXYZ(i, ...over(position.getX(i), position.getY(i)));
    sheet.computeVertexNormals();
    mesh.add(new Mesh(sheet, film));
  }
  function update(share, grown = share) {
    geometry.setDrawRange(0, Math.floor(count * share) * parts * 6);
    if (film) film.opacity = skin.opacity * grown;
  }
  update(1);
  return { mesh, update };
}
