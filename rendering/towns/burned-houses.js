/**
 * The soot a fire leaves on the walls of houses that were burned and still stand: the whole wall smoked darker towards its top, over each opening of each
 * storey a plume that narrows as it climbs, a band under the parapet where the fire came over it, and a splash of ash at the wall's foot. One mesh for a
 * street of them, its patches fading into the wall, laid on whatever the walls are drawn with; put up and taken away as a scene asks.
 *
 * ```js
 * import { Scene } from 'three';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 * import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { sootOnHouses } from 'roamwright/rendering/towns/burned-houses.js';
 *
 * const { fbm } = createNoise(createHash(3)),
 *   houses = [{ x: 0, y: 0, z: 0, w: 9, d: 7, h: 6.2, rot: 0.3 }]; // their middles on the ground, how large they are and how they are turned
 * new Scene().add(sootOnHouses(houses, { random: mulberry32(5), noise: fbm }));
 * ```
 *
 * @level part
 * @need houses with plain walls that a fire blackened, for the morning after a sack
 * @module
 */
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';
import { sstep } from '../../math/numbers/scalar.js';

/** How it lies, metres unless said otherwise. */
export const HOUSE_SOOT = Object.freeze({
  /** A storey's height, and how far apart along a wall the openings are that the fire came out of. */
  storey: 3,
  every: 2.7,
  /** The share of them it did not reach. */
  spared: 0.25,
  /** How far it lies off the wall. */
  off: 0.04,
  /** Its colour, linear. */
  soot: Object.freeze([0.075, 0.062, 0.052]),
});

/**
 * Lays it.
 *
 * @param {{ x: number, y: number, z: number, w: number, d: number, h: number, rot: number }[]} houses The middle of each on the ground, its breadth, depth and height to its
 *   parapet, metres, and its turn, radians.
 * @param {object} options
 * @param {() => number} options.random The stream it is drawn from.
 * @param {(x: number, y: number, octaves: number, salt: number) => number} options.noise What its drifts follow, 0 to 1.
 * @param {Partial<typeof HOUSE_SOOT>} [options.look]
 * @returns {Mesh} In the world's own metres, moved by nothing.
 */
export function sootOnHouses(houses, { random, noise, look = {} }) {
  const { storey, every, spared, off, soot } = { ...HOUSE_SOOT, ...look },
    pos = [],
    colours = [],
    index = [];
  // a patch of soot on a wall: cols x rows corners from at(a, b) (a across, -1 to 1; b up, 0 to 1), thick as dense(a, b)
  const patch = (cols, rows, at, dense) => {
    const first = pos.length / 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const a = (i / cols) * 2 - 1,
          b = j / rows,
          [x, y, z] = at(a, b),
          k = 0.85 + random() * 0.3;
        pos.push(x, y, z);
        colours.push(soot[0] * k, soot[1] * k, soot[2] * k, Math.max(0, Math.min(1, dense(a, b) * (0.8 + random() * 0.35))));
      }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const p = first + j * (cols + 1) + i,
          q = p + cols + 1;
        index.push(p, p + 1, q, p + 1, q + 1, q);
      }
  };
  for (const house of houses) {
    const cos = Math.cos(house.rot),
      sin = Math.sin(house.rot),
      top = house.y + house.h,
      storeys = Math.max(1, Math.round(house.h / storey));
    for (let face = 0; face < 4; face++) {
      const wide = face < 2 ? house.w : house.d,
        half = wide / 2,
        // a point on face f: u along it, y up, out from it; in the house's own frame and then the world's
        on = (u, y, out) => {
          const lx = face === 0 ? u : face === 1 ? -u : face === 2 ? house.w / 2 + out : -house.w / 2 - out,
            lz = face === 0 ? house.d / 2 + out : face === 1 ? -house.d / 2 - out : face === 2 ? -u : u;
          return [house.x + lx * cos + lz * sin, y, house.z - lx * sin + lz * cos];
        },
        openings = Math.max(1, Math.floor(wide / every));
      // the whole wall smoke-darkened, most towards its top, in drifts
      patch(
        Math.max(4, Math.ceil(wide / 1.1)),
        Math.max(3, Math.ceil(house.h / 1.3)),
        (a, b) => on(a * (half - 0.03), house.y + b * house.h, off * 0.5),
        (a, b) => {
          const [x, , z] = on(a * half, 0, 0);
          return (
            (0.12 + 0.5 * b * b) * (0.55 + 0.9 * noise((x + z) * 0.35, (house.y + b * house.h) * 0.3, 3, 11)) * sstep(1, 0.9, Math.abs(a))
          );
        },
      );
      for (let k = 0; k < storeys; k++)
        for (let o = 0; o < openings; o++) {
          if (random() < spared) continue; // a window the fire did not reach
          const u = -half + ((o + 0.5) / openings) * wide + (random() - 0.5) * 0.6,
            y0 = house.y + k * storey + 1.5 + random() * 0.3,
            tall = Math.min(top - y0 - 0.05, 2.4 + random() * 2.2),
            wideAt = 0.7 + random() * 0.5,
            sway = (random() - 0.5) * 0.7;
          if (tall < 0.5) continue;
          patch(
            4,
            7,
            (a, b) => on(u + a * wideAt * (1 - 0.45 * b) + sway * b * b, y0 + b * tall, off),
            (a, b) => (1 - Math.abs(a) ** 1.3) * (1 - b ** 1.5) * sstep(0, 0.08, b) * 1.5,
          );
        }
      // under the parapet, where the fire came over it, and at the wall's foot
      const cols = Math.max(4, Math.ceil(wide / 1.2)),
        under = 1.6 + random() * 1.2;
      patch(
        cols,
        4,
        (a, b) => on(a * (half - 0.05), top - under * (1 - b), off * 1.2),
        (a, b) => b ** 1.2 * (0.7 + 0.35 * Math.sin(a * 9 + face)) * sstep(1, 0.85, Math.abs(a)),
      );
      patch(
        cols,
        2,
        (a, b) => on(a * (half - 0.05), house.y - 0.05 + b * 0.8, off),
        (a, b) => (1 - b) * 0.65 * sstep(1, 0.8, Math.abs(a)),
      );
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new Mesh(
    geometry,
    new MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      roughness: 1,
      polygonOffset: true, // drawn over the wall it lies on, never through it
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}
