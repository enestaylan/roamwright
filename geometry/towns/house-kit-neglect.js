/**
 * What years without care, and people who mean a house ill, leave on it: a cross daubed on its front, a faded canopy sagging over an
 * upper window, a timber balcony that has dropped at one end, stains run down from its eaves and damp climbing from its foot; and a
 * row of iron spikes driven into a wall. Extras for a house kit (`createHouseKit`'s `extras`): each is added to its house once
 * built, in the house's own frame, and draws all its chances from the house's seed. Worker-safe.
 *
 * ```js
 * const shapes = createUnitShapes(),
 *   { neglect } = createHouseNeglect({ shapes });
 * const shunned = (kit, house, spec) => neglect(kit, house, spec, { mark: true, stains: true, damp: true });
 * const { genHouse, kitNew } = createHouseKit({ shapes, extras: { shunned } }); // a house's spec asks for it by `extra: 'shunned'`
 * ```
 *
 * @level part
 * @need a poor or a shunned house, stained and damp, with a mark on its door
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { facePut } from './house-kit-frame.js';
import { kitSmudge, kitStain } from './house-kit-marks.js';
import { C, stick } from '../builder/primitives.js';

/** The colours of neglect, sRGB hex: `cloth` of canopies, `timber` of balconies, `daub` of the cross, and a spike's `iron` and `drip`. */
export const NEGLECT_COLOURS = Object.freeze({
  cloth: Object.freeze([0xa89a86, 0x9a8a7a, 0x8f9a94, 0xb0a08a, 0x9c8a8a]),
  timber: Object.freeze([0x6a5a48, 0x5e5042, 0x75644f]),
  daub: 0xd8d2c2,
  iron: 0x2a2420,
  drip: 0x8c6a58,
});
const ARM_IRON = [0.03, 0.03, 0.032]; // linear: the arms a canopy hangs on
const BALCONY_OUT = 0.95; // metres from the wall to a balcony's edge
const SPIKE = { radius: 0.055, plate: 0.26, rise: 0.16 }; // metres; radians up from level

/**
 * Makes the extras.
 *
 * @param {object} options
 * @param {object} options.shapes The unit shapes (`createUnitShapes`), the house kit's own.
 * @param {object} [options.colours] Any of {@link NEGLECT_COLOURS} in others.
 * @returns {{ neglect: Function, ironSpikes: Function }}
 *
 * `neglect(kit, house, spec, { mark, board, canopy, balcony, stains, damp })`: the marks asked for, on the house's front.
 *
 * `ironSpikes(kit, house, spec, { face, n, down, out })`: a row of spikes in one of its walls.
 */
export function createHouseNeglect({ shapes, colours }) {
  const { cloth, timber, daub, iron, drip } = { ...NEGLECT_COLOURS, ...colours };

  // Three panels of faded cloth side by side, the middle one hanging lowest: `at` the middle's place on the wall and its height,
  // `far` how far out, `deep` how deep, `sags` how much lower the middle hangs and the sides do, `tilt` their slope and the middle's more.
  function canopy(kit, put, random, { at: [u, y], far, width, deep, sags, tilt, colour }) {
    for (let panel = 0; panel < 3; panel++) {
      const middle = panel === 1;
      put(
        kit.cloth,
        shapes.box,
        dim(colour, 0.94 + 0.12 * random()),
        u + ((panel - 1) * width) / 3,
        y - (middle ? sags[0] : sags[1]),
        far,
        width / 3 + 0.01,
        0.03,
        deep,
        0,
        tilt[0] + (middle ? tilt[1] : 0.04),
      );
    }
  }
  function canopyArms(kit, spec, { at: [u, y], width, foot, reach }) {
    for (const side of [-1, 1]) {
      const along = u + (side * width) / 2;
      stick(kit.cloth, [along, y - foot[0], spec.d / 2 + 0.02], [along, y - foot[1], reach], 0.025, ARM_IRON, shapes.box);
    }
  }

  // A balcony on the first upper floor over the door's column: its floor dropped toward one end and out from the wall, its railing
  // short of a baluster or two, under a canopy of its own; the rain has stained the wall under it.
  function sagBalcony(kit, spec, { put, random, storeys, pitch, columns }) {
    if (storeys < 2) return;
    const storey = spec.h / storeys,
      middle = (0.5 - columns / 2) * pitch,
      width = Math.min(Math.max(pitch * 1.4, 1.8), spec.w - 1.0, 2.8),
      sag = (random() < 0.5 ? -1 : 1) * (0.04 + random() * 0.05), // radians the floor has dropped toward one end
      droop = 0.05 + random() * 0.05, // and out from the wall
      out = BALCONY_OUT,
      wood = C(pickR(random, timber), 0.12, random),
      floorAt = u => storey - 0.06 + (u - middle) * Math.tan(sag);
    put(kit.wood, shapes.box, wood, middle, floorAt(middle) - out * Math.sin(droop) * 0.5, out / 2, width, 0.1, out, sag, droop);
    for (const side of [-1, 1]) {
      // a bracket under each end, from the wall up to the floor's outer edge
      const u = middle + side * (width / 2 - 0.15),
        foot = [u, floorAt(u) - 0.85, spec.d / 2 + 0.02],
        head = [u, floorAt(u) - 0.1 - out * Math.sin(droop), spec.d / 2 + out - 0.1];
      stick(kit.wood, foot, head, 0.06, dim(wood, 0.85), shapes.box);
    }
    const posts = Math.round(width / 0.3);
    for (let post = 0; post <= posts; post++) {
      if (post > 0 && post < posts && random() < 0.12) continue; // a baluster lost
      const u = middle + (post / posts - 0.5) * (width - 0.06);
      put(kit.wood, shapes.box, wood, u, floorAt(u) - out * Math.sin(droop), out - 0.04, 0.05, 0.9, 0.05, sag * 0.5);
    }
    const rail = floorAt(middle) + 0.88 - out * Math.sin(droop);
    put(kit.wood, shapes.box, dim(wood, 1.05), middle, rail, out - 0.04, width, 0.07, 0.08, sag);
    const at = [middle, storey + 2.75],
      colour = C(pickR(random, cloth), 0.08, random);
    canopy(kit, put, random, { at, far: 0.55, width, deep: 1.15, sags: [0.16, 0.04], tilt: [0.4, 0.14], colour });
    canopyArms(kit, spec, { at, width, foot: [0.85, 0.4], reach: spec.d / 2 + 1.05 });
    kitStain(kit, put, { u: middle, top: floorAt(middle) - 0.2, width: width * 0.8, height: 1.6 + random() * 1.4, seed: random() });
  }

  // A canopy gone pale with years of sun over the last window but one of the first upper floor, a torn flap hanging from its edge.
  function windowCanopy(kit, spec, { put, random, storeys, pitch, columns }) {
    const storey = spec.h / storeys,
      column = columns > 1 ? columns - 1 : 0,
      at = [(column + 0.5 - columns / 2) * pitch, storey + 0.88 + Math.min(1.3, storey - 1.45) + 0.25],
      width = Math.min(pitch - 0.2, 1.9),
      colour = C(pickR(random, cloth), 0.08, random);
    canopy(kit, put, random, { at, far: 0.5, width, deep: 1.0, sags: [0.1, 0.03], tilt: [0.42, 0.12], colour });
    put(kit.cloth, shapes.box, dim(colour, 0.85), at[0] + width * 0.3, at[1] - 0.82, 0.92, width * 0.3, 0.36, 0.02, 0.1, 0.05);
    canopyArms(kit, spec, { at, width, foot: [0.75, 0.35], reach: 0.92 + spec.d / 2 });
  }

  /**
   * Marks a house's front, the +z face.
   * @param {object} kit The kit it is built into.
   * @param {object} house The house's own values, as the house kit hands them to an extra; its style's storey height and window
   * width give the columns the marks keep to.
   * @param {object} spec Its spec.
   * @param {object} [marks] Which it has; none by default.
   * @param {boolean} [marks.mark] A cross and a stroke under it, daubed over the door.
   * @param {boolean} [marks.board] Its door is boarded up (the spec's `boarded`): the cross stands out on the boards.
   * @param {boolean} [marks.canopy] A canopy over an upper window.
   * @param {boolean} [marks.balcony] A sagging balcony, where it has an upper floor.
   * @param {boolean} [marks.stains] Runoff down from the eaves.
   * @param {boolean} [marks.damp] Mould at its foot.
   */
  function neglect(kit, house, spec, { mark, board, canopy: shaded, balcony, stains, damp } = {}) {
    const random = mulberry32(spec.seed + 77),
      put = facePut(0, spec.w / 2, spec.d / 2),
      columns = Math.max(1, Math.floor((spec.w - 0.7) / (house.st.windowW + 1.2))),
      pitch = spec.w / columns,
      wall = { put, random, storeys: Math.max(1, Math.round(spec.h / house.st.storey)), pitch, columns },
      paint = C(daub, 0.06, random);
    if (mark) {
      const door = (0.5 - columns / 2) * pitch,
        out = board ? 0.16 : 0.08,
        high = 1.25,
        long = 0.9;
      for (const lean of [0.72, -0.72]) {
        const u = door + (long / 2) * Math.sin(lean),
          y = high - (long / 2) * Math.cos(lean);
        put(kit.cloth, shapes.box, paint, u, y, out, 0.08, long, 0.012, lean);
      }
      put(kit.cloth, shapes.box, paint, door, high - 0.62, out, 0.7, 0.07, 0.012, 0.04);
    }
    if (shaded) windowCanopy(kit, spec, wall);
    if (balcony) sagBalcony(kit, spec, wall);
    if (damp)
      for (let i = 0, patches = 2 + ((random() * 2) | 0); i < patches; i++)
        kitSmudge(kit, put, { u: (random() - 0.5) * (spec.w - 1.0), bottom: 0, width: 1.0 + random() * 1.6, height: 0.7 + random() * 1.1 });
    if (stains)
      for (let i = 0, runs = 2 + ((random() * 3) | 0); i < runs; i++) {
        const u = (random() - 0.5) * (spec.w - 1.2);
        kitStain(kit, put, { u, top: spec.h - 0.1, width: 0.6 + random() * 1.0, height: 1.4 + random() * 2.6, seed: random() });
      }
  }

  /**
   * A row of iron spikes driven into one face, each through a plate and tilted up a little, with the drips that have run down the
   * wall under it.
   * @param {object} kit The kit it is built into.
   * @param {object} house The house's own values, as the house kit hands them to an extra; its random stream `R` sets each spike.
   * @param {object} spec Its spec.
   * @param {object} spikes
   * @param {number} spikes.face Which of the kit's faces: 0 the front, 1 the back, 2 and 3 the sides.
   * @param {number} spikes.n How many.
   * @param {number} spikes.down Metres under the roof.
   * @param {number} [spikes.out=0.9] Metres they stand out.
   */
  function ironSpikes(kit, house, spec, { face, n: count, down, out = 0.9 }) {
    const random = house.R,
      put = facePut(face, spec.w / 2, spec.d / 2),
      pitch = ((face < 2 ? spec.w : spec.d) - 1.4) / count,
      y = spec.h - down,
      { radius, plate, rise } = SPIKE;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5 - count / 2) * pitch + (random() - 0.5) * 0.2,
        metal = C(iron, 0.25, random);
      put(kit.cloth, shapes.boxF, dim(metal, 0.8), u, y - plate / 2, 0, plate, plate, 0.03, (random() - 0.5) * 0.2);
      const long = out * (0.85 + random() * 0.3),
        askew = (random() - 0.5) * 0.12;
      put(kit.cloth, shapes.cone6, metal, u, y, -0.05, radius * 2, long, radius * 2, askew, Math.PI / 2 - rise);
      for (let run = 0, runs = 2 + ((random() * 3) | 0); run < runs; run++) {
        const length = 0.4 + random() * random() * 3.2,
          colour = C(drip, 0.25, random),
          at = u + (random() - 0.5) * plate * 0.8,
          width = 0.06 + random() * 0.08;
        put(kit.stone, shapes.quad, colour, at, y - plate / 2 - length, 0.006, width, length, 1);
      }
    }
  }

  return { neglect, ironSpikes };
}
