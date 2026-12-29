/**
 * Light roofs of today over large ground: the hall of white fabric stretched over arches in which one plays tennis in winter, and the roof of sun panels over a row of parked cars. Each is a
 * fitting, made by its name with `buildFitting` (street-fittings.js). Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { FABRIC_ROOFS } from 'roamwright/geometry/towns/fabric-roofs.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 *
 * const faces = new CityFaces(),
 *   here = { y: 0, ax: 1, az: 0, pick: 0.4 };
 * buildFitting(faces, { ...here, kind: 'fabricHall', x: 0, z: 0, long: 36, wide: 17.5 }); // over one court
 * buildFitting(faces, { ...here, kind: 'fabricHall', x: 60, z: 0, wide: 34, high: 11, arches: 7 }); // over two
 * buildFitting(faces, { ...here, kind: 'sunRoof', x: 0, z: 24, long: 40 }); // over a row of cars
 * faces.place({ x: 0, y: 0, z: 50, ax: 1, az: 0, nx: 0, nz: 1 });
 * FABRIC_ROOFS.sunRoof(faces, { deep: 9.6, upper: 3.9 }); // by itself, over two rows nose to nose
 * ```
 *
 * @level part
 * @need a hall of stretched fabric over a tennis court, a pool or a market, a roof of solar panels over a row of parked cars
 * @module
 */
import { GLOSS, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const ACROSS = 14, // faces from one eave over the ridge to the other
  BETWEEN = 4; // and from one arch to the next

/** What a hall and a roof have that do not say, metres. */
export const FABRIC_HALL = Object.freeze({
  long: 36,
  wide: 17.5,
  high: 9,
  eaves: 3,
  arches: 5,
  sag: 0.45,
  colour: 0xe9e7e0,
  frame: 0xb9bcbc,
});
/** As {@link FABRIC_HALL}, for the roof of panels: `lower` and `upper` its two edges over the ground, `deep` from the one to the other. */
export const SUN_ROOF = Object.freeze({ long: 25, deep: 5.4, lower: 2.7, upper: 3.4, apart: 5, colour: 0x20283a, frame: 0xa9adae });

/** Their makers by name, each told `faces`, its frame set, and the row it was asked for by. */
export const FABRIC_ROOFS = Object.freeze({
  /**
   * A hall `long` metres along and `wide` across, its middle where it is put: fabric of `colour` over so many `arches` that rise from the `eaves` to `high`; between two of them it hangs
   * `sag` metres lower and is drawn in at the eaves. Upright fabric under the eaves and at both ends, a door in one.
   */
  fabricHall(faces, item) {
    const { long, wide, high, eaves, arches, sag, colour, frame } = { ...FABRIC_HALL, ...item },
      steps = (arches - 1) * BETWEEN,
      half = wide / 2,
      // 0 at an arch, 1 midway to the next
      slack = i => 1 - ((2 * (i % BETWEEN)) / BETWEEN - 1) ** 2,
      at = (i, k) => {
        const angle = (k / ACROSS) * Math.PI,
          bow = Math.sin(angle) ** 0.82,
          loose = slack(i);
        return [
          -long / 2 + (long * i) / steps,
          eaves + (high - eaves - loose * sag) * bow - loose * sag * 0.4 * (1 - bow),
          Math.cos(angle) * half * (1 - loose * 0.02),
        ];
      },
      looksAt = (i, k) => {
        const [before, after] = [at(i, Math.max(0, k - 1)), at(i, Math.min(ACROSS, k + 1))],
          [near, far] = [at(Math.max(0, i - 1), k), at(Math.min(steps, i + 1), k)],
          [up, out] = [after[1] - before[1], after[2] - before[2]],
          rise = (far[1] - near[1]) / (far[0] - near[0]);
        return [-rise * Math.abs(out), -out, up];
      };
    faces.use(SURFACE.paint, C(colour), 0.4);
    for (let i = 0; i < steps; i++) {
      for (let k = 0; k < ACROSS; k++) {
        const spots = [[i, k], [i + 1, k], [i, k + 1], [i + 1, k + 1]]; // prettier-ignore
        faces.face(spots.map(spot => at(...spot)), null, spots.map(spot => looksAt(...spot))); // prettier-ignore
      }
      for (const end of [0, ACROSS]) {
        const [a, b] = end ? [at(i + 1, end), at(i, end)] : [at(i, end), at(i + 1, end)];
        faces.face([[a[0], -0.4, a[2]], [b[0], -0.4, b[2]], a, b]); // prettier-ignore
      }
    }
    for (const end of [0, steps])
      for (let k = 0; k < ACROSS; k++) {
        const [a, b] = [at(end, k), at(end, k + 1)],
          pair = end ? [a, b] : [b, a];
        faces.face([...pair.map(([u, , out]) => [u, -0.4, out]), ...pair]);
      }
    faces.use(SURFACE.metal, C(frame), 0.35, GLOSS);
    for (let arch = 0; arch < arches; arch++)
      for (const side of [-1, 1])
        faces.bar([-long / 2 + (long * arch) / (arches - 1), -0.3, side * (half + 0.12)], [-long / 2 + (long * arch) / (arches - 1), eaves, side * (half + 0.06)], 0.07); // prettier-ignore
    const out = long / 2;
    faces.slab([out, out + 0.05], [0, 2.3], [-1.05, 1.05], SIDE.all);
    faces.use(SURFACE.paint, C(0x3a464c), 0.2, GLOSS);
    for (const side of [-1, 1]) faces.slab([out + 0.04, out + 0.07], [0.12, 2.18], side < 0 ? [-0.97, -0.05] : [0.05, 0.97], SIDE.all);
  },
  /** A sloping roof of panels over cars that stand under it side by side: `long` metres along the row, `deep` across, a post every `apart` metres; its `upper` edge looks out of its frame. */
  sunRoof(faces, item) {
    const { long, deep, lower, upper, apart, colour, frame } = { ...SUN_ROOF, ...item },
      half = long / 2,
      heightAt = out => lower + ((upper - lower) * (out + deep / 2)) / deep,
      ends = [-deep / 2, deep / 2],
      count = Math.max(1, Math.round(long / apart)),
      panels = Math.max(1, Math.round(long / 1.05)),
      rows = Math.max(1, Math.round(deep / 1.8)),
      gap = 0.03;
    faces.use(SURFACE.metal, C(frame), 0.35, GLOSS);
    for (let i = 0; i <= count; i++) {
      const u = -half + 0.2 + ((long - 0.4) * i) / count,
        foot = -deep * 0.12;
      faces.bar([u, -0.2, foot], [u, heightAt(foot) - 0.15, foot], 0.075);
      faces.bar([u, heightAt(ends[0]) - 0.14, ends[0]], [u, heightAt(ends[1]) - 0.14, ends[1]], 0.06);
    }
    for (const share of [0.15, 0.5, 0.85]) {
      const out = -deep / 2 + deep * share;
      faces.bar([-half, heightAt(out) - 0.06, out], [half, heightAt(out) - 0.06, out], 0.035);
    }
    // from below they are pale, from above dark, with a line of light between two of them
    faces.use(SURFACE.metal, C(0x8d9294), 0.3);
    faces.face([[-half, heightAt(ends[0]) - 0.015, ends[0]], [half, heightAt(ends[0]) - 0.015, ends[0]], [-half, heightAt(ends[1]) - 0.015, ends[1]], [half, heightAt(ends[1]) - 0.015, ends[1]]]); // prettier-ignore
    faces.face([[-half, heightAt(ends[1]), ends[1]], [half, heightAt(ends[1]), ends[1]], [-half, heightAt(ends[0]), ends[0]], [half, heightAt(ends[0]), ends[0]]]); // prettier-ignore
    faces.use(SURFACE.paint, C(colour), 0.15, GLOSS);
    for (let i = 0; i < panels; i++)
      for (let row = 0; row < rows; row++) {
        const [u0, u1] = [-half + (long * i) / panels + gap, -half + (long * (i + 1)) / panels - gap],
          [o0, o1] = [ends[0] + (deep * row) / rows + gap, ends[0] + (deep * (row + 1)) / rows - gap];
        faces.face([[u0, heightAt(o1) + 0.02, o1], [u1, heightAt(o1) + 0.02, o1], [u0, heightAt(o0) + 0.02, o0], [u1, heightAt(o0) + 0.02, o0]]); // prettier-ignore
      }
  },
});
