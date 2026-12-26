/**
 * A mass of black glass as large as a hall or a hill: obsidian as it breaks, in curving planes that meet in sharp edges, rippled where they
 * were struck, some corners crushed white, and one broad face left dull by the weather. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { glassMount } from 'roamwright/geometry/land/glass-mount.js';
 *
 * const glass = new GeometryBuilder();
 * glassMount(glass, { wide: 40, high: 18, deep: 42, seed: 3 }); // its weathered face to +z
 * ```
 *
 * Drawn best in a shiny material (`createShinyMaterial('obsidian')`, rendering/materials/bright-materials.js).
 *
 * @level part
 * @need a hill, a keep or a great block of obsidian, jet or ice, broken in curving planes
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';

const FAR = 4; // half a plane before it is cut, times the mass's greatest measure
const RINGS = 7; // of corners between a plane's edge and its middle

// The part of `polygon` on the near side of a plane.
function cut(polygon, { normal, off }) {
  const kept = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i],
      b = polygon[(i + 1) % polygon.length],
      da = a.dot(normal) - off,
      db = b.dot(normal) - off;
    if (da <= 0) kept.push(a);
    if (da < 0 !== db < 0 && da !== db) kept.push(a.clone().lerp(b, da / (da - db)));
  }
  return kept;
}

// The planes it broke along, about a ball one metre in radius: a low ring that stands steep, one over it that leans in, and the crown's few.
function breaksOf(random, count, crown) {
  const planes = [],
    ring = (many, rise, spread, near, far, turn) => {
      for (let i = 0; i < many; i++) {
        const a = turn + ((i + 0.55 * (random() - 0.5)) / many) * TAU,
          up = rise + spread * (random() - 0.5);
        planes.push({ normal: new THREE.Vector3(Math.sin(a), up, Math.cos(a)).normalize(), off: lerp(near, far, random()) });
      }
    };
  ring(count, 0.12, 0.3, 0.86, 1, 0.2);
  ring(Math.round(count * 0.8), 0.85, 0.5, 0.86, 0.98, 0.6);
  ring(crown, 2.6, 1.6, 0.88, 0.97, 1.1);
  return planes;
}

/**
 * Builds it, its foot on y 0 and its middle on the origin.
 *
 * @param {import('../builder/builder.js').GeometryBuilder} into
 * @param {object} [options]
 * @param {number} [options.wide=40] Metres across, at most.
 * @param {number} [options.high=18] And from its foot to its crown.
 * @param {number} [options.deep=42] And from its face to its back.
 * @param {number} [options.sunk=1] How far it goes down into the ground.
 * @param {number} [options.count=9] Broken planes round its foot; those over them come with these.
 * @param {number} [options.crown=4] Planes that close it above.
 * @param {number} [options.hollowed=0.055] How deep each plane is scooped, times its breadth.
 * @param {number} [options.rippled=0.4] The share of the planes with rings round where they were struck.
 * @param {number} [options.wander=0.9] How far its edges stray from the straight, metres.
 * @param {number | null} [options.face=0.8] Where its weathered face stands, times half its depth; null for none. It is flat: a door may go through it.
 * @param {number} [options.crushed=0.35] The share of the corners that are crushed white.
 * @param {number} [options.step=1.1] Metres from corner to corner of its net along the edges.
 * @param {number[]} [options.glass=[0x2c2634, 0x453b50, 0x1e1b26]] Its tones, a plane having one, sRGB hex.
 * @param {number} [options.dull=0x756b7d] Of the weathered face.
 * @param {number} [options.white=0xc9c3d6] Of a crushed corner.
 * @param {number} [options.seed=1]
 * @returns {{ front: { at: number[] } }} The middle of the face's foot, or of its front where it has none.
 */
export function glassMount(
  into,
  {
    wide = 40,
    high = 18,
    deep = 42,
    sunk = 1,
    count = 9,
    crown = 4,
    hollowed = 0.055,
    rippled = 0.4,
    wander = 0.9,
    face = 0.8,
    crushed = 0.35,
    step = 1.1,
    glass = [0x2c2634, 0x453b50, 0x1e1b26],
    dull = 0x756b7d,
    white = 0xc9c3d6,
    seed = 1,
  } = {},
) {
  const random = mulberry32(seed),
    half = new THREE.Vector3(wide / 2, high, deep / 2),
    front = face === null ? deep / 2 : (face * deep) / 2,
    planes = breaksOf(random, count, crown).map(({ normal, off }) => {
      // told about a ball, stretched to the mass's measures
      const stretched = new THREE.Vector3(normal.x / half.x, normal.y / half.y, normal.z / half.z),
        long = stretched.length();
      return { normal: stretched.divideScalar(long), off: off / long };
    });
  if (face !== null) planes.push({ normal: new THREE.Vector3(0, 0, 1), off: front, weathered: true });
  const foot = { normal: new THREE.Vector3(0, -1, 0), off: sunk },
    most = FAR * Math.max(wide, high, deep),
    phase = [0, 1, 2].map(() => TAU * random()),
    // One bend for the whole of it, so that two planes still meet along their edge; none at the face.
    bent = p => {
      const much = wander * (face === null ? 1 : sstep(0, 5, front - p.z)),
        { x, y, z } = p;
      p.x += much * Math.sin(y * 0.31 + z * 0.17 + phase[0]);
      p.y += 0.6 * much * Math.sin(x * 0.23 + z * 0.29 + phase[1]) * clamp((y + sunk) / 3, 0, 1);
      p.z += much * Math.sin(y * 0.27 + x * 0.21 + phase[2]);
      return p;
    },
    crushedAt = new Map(), // a corner is one to every plane that meets in it
    isCrushed = p => {
      const key = [p.x, p.y, p.z].map(v => Math.round(v * 20)).join();
      if (!crushedAt.has(key)) crushedAt.set(key, p.y > -sunk + 0.1 && random() < crushed ? lerp(0.8, 2.6, random()) : 0);
      return crushedAt.get(key);
    },
    pale = new THREE.Color(white);
  for (const [i, plane] of planes.entries()) {
    const across = new THREE.Vector3(0, 1, 0).cross(plane.normal);
    if (across.lengthSq() < 1e-6) across.set(1, 0, 0);
    across.normalize();
    const along = plane.normal.clone().cross(across),
      middle = plane.normal.clone().multiplyScalar(plane.off),
      spot = (u, v) =>
        middle
          .clone()
          .addScaledVector(across, u * most)
          .addScaledVector(along, v * most);
    let polygon = [spot(-1, -1), spot(1, -1), spot(1, 1), spot(-1, 1)];
    for (const [j, other] of [...planes, foot].entries()) if (j !== i && polygon.length) polygon = cut(polygon, other);
    if (polygon.length < 3) continue;
    const corners = polygon.map(p => ({ p, white: isCrushed(p) })).filter(({ white: many }) => many),
      heart = polygon.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(polygon.length),
      breadth = polygon.reduce((far, p) => Math.max(far, p.distanceTo(heart)), 0),
      strike = heart.clone().lerp(polygon[Math.floor(random() * polygon.length)], 0.8),
      rings = !plane.weathered && random() < rippled ? lerp(0.05, 0.12, random()) : 0,
      wave = lerp(2.2, 3.6, random()),
      scoop = plane.weathered ? 0 : hollowed * breadth * lerp(0.6, 1.3, random()),
      tone = new THREE.Color(plane.weathered ? dull : glass[Math.floor(random() * glass.length)]),
      rim = [];
    for (let k = 0; k < polygon.length; k++) {
      const a = polygon[k],
        b = polygon[(k + 1) % polygon.length],
        many = Math.max(1, Math.ceil(a.distanceTo(b) / step));
      for (let n = 0; n < many; n++) rim.push(a.clone().lerp(b, n / many));
    }
    const position = [],
      color = [],
      index = [];
    for (let r = 0; r <= RINGS; r++)
      for (const edge of r === RINGS ? [heart] : rim) {
        const u = 1 - r / RINGS,
          place = heart.clone().lerp(edge, u),
          within = 1 - u * u,
          far = place.distanceTo(strike),
          shade = plane.weathered
            ? 0.78 + 0.32 * Math.sin(place.x * 1.7 + 2 * Math.sin(place.y * 0.9)) * Math.sin(place.y * 1.3 + place.x * 0.4)
            : 0.9 + 0.2 * within,
          here = tone.clone().multiplyScalar(shade * lerp(0.94, 1.06, random()));
        for (const corner of corners)
          here.lerp(pale, 0.85 * sstep(corner.white, corner.white * 0.35, place.distanceTo(corner.p)) * lerp(0.6, 1, random()));
        place.addScaledVector(plane.normal, -within * (scoop + rings * (1 + Math.cos(far * wave))));
        bent(place);
        position.push(place.x, place.y, place.z);
        color.push(here.r, here.g, here.b);
      }
    for (let r = 0; r < RINGS; r++)
      for (let k = 0; k < rim.length; k++) {
        const next = (k + 1) % rim.length,
          [a, b] = [r * rim.length + k, r * rim.length + next];
        if (r === RINGS - 1) index.push(a, b, RINGS * rim.length);
        else index.push(a, b, b + rim.length, a, b + rim.length, a + rim.length);
      }
    const piece = new THREE.BufferGeometry();
    piece.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    piece.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    piece.setIndex(index);
    piece.computeVertexNormals(); // smooth within the plane, sharp where two meet
    const normal = piece.attributes.normal.array,
      first = into.count / 3;
    for (let n = 0; n < position.length; n += 3)
      into.raw(...position.slice(n, n + 3), ...normal.subarray(n, n + 3), ...color.slice(n, n + 3));
    into.triangles(first, index);
  }
  return { front: { at: [0, 0, front] } };
}
