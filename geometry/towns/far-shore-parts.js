/**
 * Parts of a far shore (`buildFarShore`), seen from half a kilometre and more: a town's wall with its towers, and a court of small domed rooms. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces();
 * faces.place(frameOf({ x: 0, z: -900 }, 12));
 * farCells(faces, { width: 40, deep: 34 }); // a school or an inn
 * farWall(faces, { line: [[-80, -700], [90, -720]], height: 10 }, { heightAt: () => 2 });
 * ```
 *
 * @level part
 * @need a town's wall or a cloister of domed rooms, seen from far away
 * @module
 */
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const UPRIGHT = SIDE.all - SIDE.top - SIDE.bottom;
/** The stone of whatever is told no other, sRGB hex. */
export const STONE = 0xb9ae9a;
/** Sheets of lead on a dome or a roof that has weathered, sRGB hex. */
export const LEAD = 0x6f7a80;

/**
 * The frame of `CityFaces.place` for a thing that stands at a place and looks one way.
 *
 * @param {{ x: number, z: number, turn?: number }} thing Its middle, metres to the east (`x`) and to the south (`z`), and which way its front looks, radians (`turn`): 0, to +z.
 * @param {number} y The height of its foot, metres.
 * @returns {{ x: number, y: number, z: number, ax: number, az: number, nx: number, nz: number }} Its place, the way along its front and the way out of it.
 */
export const frameOf = ({ x, z, turn = 0 }, y) => {
  const [nx, nz] = [Math.sin(turn), Math.cos(turn)];
  return { x, y, z, ax: nz, az: -nx, nx, nz };
};

/**
 * A quarter circle from its rim to its top, as a profile for `CityFaces.turned`.
 *
 * @param {number} radius Of its rim, metres.
 * @param {number} foot The height of its rim, metres.
 * @param {number} [flat=0.92] Its rise as a share of the radius.
 * @param {number} [steps=6] Straight pieces from rim to top.
 * @returns {number[][]} `[radius, height]`, from the rim up.
 */
export const bowl = (radius, foot, flat = 0.92, steps = 6) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i / steps) * (Math.PI / 2);
    return [Math.max(0.02, radius * Math.cos(angle)), foot + radius * flat * Math.sin(angle)];
  });

/**
 * A wall along a line, a stretch to each fall of its ground, with merlons as a row of teeth on its right, and square towers that stand out of it.
 *
 * @param {CityFaces} faces What it is built into.
 * @param {import('./far-shore.js').FarThing} words `line`, `[x, z]` point by point; `height` to its walk, 9 m; `every`, metres from tower to tower, 45; `thick`, 2.4 m; `stone`, its colour.
 * @param {{ heightAt: (x: number, z: number) => number }} ground `heightAt`, the ground's height at a point, metres.
 */
export function farWall(faces, { line, height = 9, every = 45, thick = 2.4, stone = STONE }, { heightAt }) {
  const colour = C(stone),
    MERLON = 2.4;
  let since = every / 2;
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
      long = Math.hypot(bx - ax, bz - az),
      turn = Math.atan2(-(bz - az), bx - ax),
      count = Math.max(1, Math.round(long / 24)),
      at = share => ({ x: ax + (bx - ax) * share, z: az + (bz - az) * share, turn });
    for (let k = 0; k < count; k++) {
      const middle = at((k + 0.5) / count),
        half = long / count / 2;
      faces.place(frameOf(middle, heightAt(middle.x, middle.z)));
      faces.use(SURFACE.stone, colour, 0.7);
      faces.slab([-half, half], [-6, height], [-thick / 2, thick / 2], UPRIGHT + SIDE.top);
      for (let u = -half + MERLON / 2; u < half; u += MERLON) faces.slab([u - MERLON * 0.3, u + MERLON * 0.3], [height, height + 1.3], [thick / 2 - 0.6, thick / 2], UPRIGHT + SIDE.top); // prettier-ignore
    }
    for (; since < long; since += every) {
      const spot = at(since / long),
        half = height * 0.42;
      faces.place(frameOf(spot, heightAt(spot.x, spot.z)));
      faces.use(SURFACE.stone, colour, 0.7);
      faces.slab([-half, half], [-6, height * 1.4], [-half, half], UPRIGHT + SIDE.top);
      for (const u of [-0.8, 0, 0.8]) for (const out of [-0.8, 0.8]) faces.slab([u * half - 0.9, u * half + 0.9], [height * 1.4, height * 1.4 + 1.3], [out * half - 0.9, out * half + 0.9], UPRIGHT + SIDE.top); // prettier-ignore
    }
    since -= long;
  }
}

/**
 * Rooms round a court, each under a small dome, with a porch of smaller ones before them: a school, an inn, a cloister, a hospital.
 *
 * @param {CityFaces} faces What it is built into, its frame in the middle of the court on the ground.
 * @param {import('./far-shore.js').FarThing} words `width`, `deep`, `height`, `every` (metres from one room to the next), `stone` and `roof` (colours, sRGB hex).
 */
export function farCells(faces, { width, deep = width, height = 5, every = 5.4, stone = STONE, roof = LEAD }) {
  const [aside, ahead, room] = [width / 2, deep / 2, every],
    // each range by its middle, its length and whether it runs across
    ranges = [
      [0, ahead - room / 2, width, true],
      [0, room / 2 - ahead, width, true],
      [aside - room / 2, 0, deep - room * 2, false],
      [room / 2 - aside, 0, deep - room * 2, false],
    ];
  for (const [u, out, long, isAcross] of ranges) {
    if (long <= 0) continue;
    const [halfU, halfOut] = isAcross ? [long / 2, room / 2] : [room / 2, long / 2];
    faces.use(SURFACE.stone, C(stone), 0.5);
    faces.slab([u - halfU, u + halfU], [-6, height], [out - halfOut, out + halfOut], UPRIGHT + SIDE.top);
    faces.use(SURFACE.metal, C(roof), 0.4);
    const count = Math.max(1, Math.round(long / room));
    for (let i = 0; i < count; i++) {
      const along = ((i + 0.5) / count - 0.5) * long;
      faces.turned([u + (isAcross ? along : 0), 0, out + (isAcross ? 0 : along)], bowl(room * 0.44, height, 0.8, 3), { sides: 8 });
    }
  }
}
