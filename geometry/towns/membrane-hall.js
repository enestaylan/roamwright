/**
 * A hall of white cloth stretched over arches of steel, as a town puts up over courts for the winter: its arch, its two ends, the seams at its arches, the skirt it is held
 * down by, and a door in an end. As a town's faces. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildMembraneHall } from 'roamwright/geometry/towns/membrane-hall.js';
 *
 * const faces = new CityFaces();
 * const { solids } = buildMembraneHall(faces, { x: 0, z: 0, wide: 36, long: 38, high: 9 });
 * buildMembraneHall(faces, { x: 60, z: 0, turn: Math.PI / 2, wide: 18, long: 36, high: 8, bays: 6, cloth: 0xc9d6dc });
 * ```
 *
 * @level whole
 * @need a white tent hall over courts, an ice rink or a store
 * @module
 */
import { SURFACE } from '../builder/city-surface.js';
import { paint } from '../builder/stuff.js';

const DOOR = { wide: 2.4, high: 2.5, colour: 0x5c6468 },
  ROUND = 14, // faces over the arch
  SEAM = 0.09, // metres, half of the band at an arch
  PROUD = 0.03; // and how far it lies over the cloth

/**
 * Builds it. Its length runs along z before it is turned, its door is in the end towards +z.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {object} o
 * @param {number} o.x Its middle on the ground, metres. @param {number} o.z @param {number} [o.y=0] The ground there.
 * @param {number} [o.turn=0] Radians about the upright, counter-clockwise from above.
 * @param {number} o.wide Across the arch. @param {number} o.long From end to end. @param {number} o.high At its crown.
 * @param {number} [o.bays=5] How many stretches of cloth lie between its arches.
 * @param {number} [o.wall=2] How high its sides rise before they bend in, metres.
 * @param {number | number[]} [o.cloth=0xe9eae6] Its colour, sRGB. @param {number} [o.wear=0.35] 0 to 1. @param {number | number[]} [o.seam=0xc9ccca] The bands at its arches.
 * @param {{ wide?: number, high?: number, colour?: number }} [o.door] The door.
 * @returns {{ solids: { points: number[][], y0: number, y1: number }[] }} What one cannot walk through.
 */
export function buildMembraneHall(
  faces,
  { x, z, y = 0, turn = 0, wide, long, high, bays = 5, wall = 2, cloth = 0xe9eae6, wear = 0.35, seam = 0xc9ccca, door },
) {
  const half = wide / 2,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    world = (a, b) => [x + a * cos + b * sin, z - a * sin + b * cos],
    // over the arch from one foot to the other, `[across, up]`, moved out by a little
    arch = [
      [-half, 0],
      ...Array.from({ length: ROUND + 1 }, (_, i) => {
        const angle = Math.PI * (1 - i / ROUND);
        return [Math.cos(angle) * half, wall + Math.sin(angle) ** 0.85 * (high - wall)];
      }),
      [half, 0],
    ],
    looks = arch.map((_, i) => {
      const [[ax, ay], [bx, by]] = [arch[Math.max(0, i - 1)], arch[Math.min(arch.length - 1, i + 1)]],
        far = Math.hypot(bx - ax, by - ay);
      return [-(by - ay) / far, (bx - ax) / far];
    }),
    [ox, oz] = world(0, 0);
  // u across, v up, out along its length
  faces.place({ x: ox, y, z: oz, ax: cos, az: -sin, nx: sin, nz: cos });
  const band = (from, to, over) => {
    for (let i = 0; i + 1 < arch.length; i++) {
      const at = (k, out) => [arch[k][0] + looks[k][0] * over, arch[k][1] + looks[k][1] * over, out],
        look = k => [looks[k][0], looks[k][1], 0];
      faces.face([at(i, to), at(i + 1, to), at(i, from), at(i + 1, from)], null, [look(i), look(i + 1), look(i), look(i + 1)]);
    }
  };
  const deep = long / bays;
  faces.use(SURFACE.cloth, paint(faces, cloth), wear, 3);
  for (let i = 0; i < bays; i++) band(-long / 2 + i * deep, -long / 2 + (i + 1) * deep, 0);
  for (const end of [-1, 1])
    for (let i = 0; i + 1 < arch.length; i++) {
      const [left, right] = [arch[i], arch[i + 1]].map(([u, v]) => [u, v, (end * long) / 2]),
        [a, b] = end > 0 ? [left, right] : [right, left];
      if (Math.abs(a[0] - b[0]) > 0.01) faces.face([[a[0], 0, a[2]], [b[0], 0, b[2]], a, b]); // prettier-ignore
    }
  faces.use(SURFACE.cloth, paint(faces, seam), wear, 5);
  for (let i = 0; i <= bays; i++) {
    const at = Math.max(-long / 2, Math.min(long / 2 - 2 * SEAM, -long / 2 + i * deep - SEAM));
    band(at, at + 2 * SEAM, PROUD);
  }
  const { wide: open, high: tall, colour } = { ...DOOR, ...door };
  faces.use(SURFACE.metal, paint(faces, colour), 0.35, 3);
  faces.slab([-open / 2, open / 2], [0, tall], [long / 2, long / 2 + 0.12]);
  return {
    solids: [
      { points: [world(-half, -long / 2), world(half, -long / 2), world(half, long / 2), world(-half, long / 2)], y0: y, y1: y + high },
    ],
  };
}
