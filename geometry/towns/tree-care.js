/**
 * Stakes tied round a young tree and drip lines across a planting bed. Each stands on the finished ground, even on a slope. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { stakeTree, dripLines } from 'roamwright/geometry/towns/tree-care.js';
 *
 * const faces = new CityFaces(), ground = (x, z) => x * 0.04;
 * const solid = stakeTree(faces, ground, { x: 1, z: 2 }); // three stays
 * stakeTree(faces, ground, { x: 3, z: 2, count: 2, spread: 0.26, high: 0.8 });
 * dripLines(faces, ground, { from: [[0, 1], [0, 3]], to: [[4, 1.5], [4, 2.5]] });
 * ```
 *
 * @level part
 * @need tree stakes and drip irrigation in a garden or along a street
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { SURFACE } from '../builder/city-surface.js';
import { layTube } from '../builder/city-tube.js';
import { C } from '../builder/primitives.js';
import { roundOutline } from '../ground/basin.js';

const CANE = 0xc5ab7a,
  WEBBING = 0x424532,
  RUBBER = 0x24221e;
const WORLD = { x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 };

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces The street.
 * @param {(x:number,z:number)=>number} heightAt The ground in metres.
 * @param {object} o
 * @param {number} o.x @param {number} o.z Foot of the trunk.
 * @param {number} [o.count=3] Stays around the trunk. @param {number} [o.turn=0] Direction of the first, radians from +x towards +z.
 * @param {number} [o.spread=0.36] Distance to each foot, metres. @param {number} [o.high=1] Height of the tie, metres.
 * @param {number} [o.trunk=0.05] Radius under the tie, metres. @param {number} [o.radius=0.021] Radius of a stay, metres.
 * @param {number} [o.wood=0xc5ab7a] Stays, sRGB. @param {number} [o.tie=0x424532] Binding, sRGB.
 * @returns {{points:number[][],y0:number,y1:number}} Solid for the stays, for `addHouses`.
 */
export function stakeTree(
  faces,
  heightAt,
  { x, z, count = 3, turn = 0, spread = 0.36, high = 1, trunk = 0.05, radius = 0.021, wood = CANE, tie = WEBBING },
) {
  const y = heightAt(x, z) + high,
    collar = trunk + radius;
  let low = y;
  faces.place(WORLD).use(SURFACE.wood, C(wood), 0.42);
  for (let i = 0; i < count; i++) {
    const angle = turn + (i * 2 * Math.PI) / count,
      dx = Math.cos(angle),
      dz = Math.sin(angle),
      u = x + spread * dx,
      v = z + spread * dz,
      foot = heightAt(u, v) - 0.06;
    low = Math.min(low, foot);
    layTube(
      faces,
      [
        [u, foot, v],
        [x + collar * dx, y, dz * collar + z],
      ],
      radius,
      { sides: 6, closed: false },
    );
  }
  faces.use(SURFACE.cloth, C(tie), 0.45);
  faces.drum([x, y - radius * 2, z], radius * 2.5, [collar + radius * 1.7, collar + radius], 12);
  return { points: roundOutline(x, z, spread + radius, spread + radius, 10), y0: low, y1: y + radius };
}

/**
 * Parallel laterals fed from below the bed. Give the two ends of the bed in the same direction. The hoses bow a little between buried ends.
 * @param {import('../builder/city-surface.js').CityFaces} faces The street.
 * @param {(x:number,z:number)=>number} heightAt The ground in metres.
 * @param {object} o
 * @param {number[][]} o.from First cross section, two `[x,z]` points. @param {number[][]} o.to Last cross section.
 * @param {number} [o.apart=0.55] Approximate spacing at the centre, metres.
 * @param {number} [o.radius=0.012] Hose radius, metres. @param {number} [o.colour=0x24221e] Hose, sRGB.
 * @param {number} [o.buried=0.38] Share of the radius pressed into the soil. Use 1 on coarse ground to seat the hose halfway.
 * @param {number} [o.seed=1] How the lines lie.
 */
export function dripLines(faces, heightAt, { from, to, apart = 0.55, radius = 0.012, colour = RUBBER, buried = 0.38, seed = 1 }) {
  if (!(apart > 0)) throw new RangeError('dripLines: spacing must be positive');
  const random = mulberry32(seed),
    length = ([x, z], [u, v]) => Math.hypot(x - u, z - v),
    mix = ([x, z], [u, v], t) => [x + (u - x) * t, z + (v - z) * t],
    middle = pair => mix(pair[0], pair[1], 0.5),
    rows = Math.round(length(middle(from), middle(to)) / apart);
  faces.place(WORLD).use(SURFACE.paint, C(colour), 0.52);
  for (let i = 0; i <= rows; i++) {
    const t = rows ? i / rows : 0,
      a = mix(from[0], to[0], t),
      b = mix(from[1], to[1], t),
      wide = length(a, b);
    if (wide < radius * 4) continue;
    const bow = (random() - 0.5) * Math.min(0.14, apart / 3, wide / 9),
      steps = Math.max(2, Math.ceil(wide / 0.85)),
      point = (s, depth) => {
        const [x, z] = mix(a, b, s),
          off = (Math.sin(Math.PI * s) * bow) / wide,
          u = x + (b[1] - a[1]) * off,
          v = z - (b[0] - a[0]) * off;
        return [u, heightAt(u, v) + depth, v];
      },
      end = Math.min(0.2, (radius * 5) / wide),
      line = [point(0, -2 * radius)];
    for (let j = 0; j <= steps; j++) line.push(point(end + ((1 - 2 * end) * j) / steps, radius * (1 - buried)));
    line.push(point(1, -2 * radius));
    layTube(faces, line, radius, { sides: 5, closed: false });
  }
}
