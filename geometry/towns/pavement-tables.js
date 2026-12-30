/**
 * Tables and chairs set out on a pavement, in a square or on a terrace: round or square tables on one leg or four, with chairs of bent wood or slats,
 * or with low stools, as many as are told, a few pushed back as people left them, glasses and plates on some. A set knows where one sits at it. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces();
 * buildTableSet(faces, { x: 0, y: 0, z: 0 }); // a round one with two bent-wood chairs, as before a café
 * buildTableSet(faces, { x: 3, y: 0, z: 0, form: 'square', size: 0.9, seats: 4, chair: 'slats', colour: 0x7c2f28 });
 * buildTableSet(faces, { x: 6, y: 0, z: 0, size: 0.55, height: 0.46, seats: 3, chair: 'stool', laid: 1 }); // low, with stools, for tea
 * const seats = tableSeats({ x: 0, y: 0, z: 0 }); // [{ x, y, z, yaw }, ...]
 * ```
 *
 * @level part
 * @need tables and chairs of a cafe on a pavement, a terrace or a square
 * @module
 */

import { createHash } from '../../math/numbers/random.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { paint } from '../builder/stuff.js';

const TOP = 0.03, // how thick a table's top is, metres
  SEAT = 0.45, // the height of a chair's seat
  LOW = 0.34, // and of a stool's
  LEANS = 0.27, // metres by which one who sits so low has the hips before the place they are set down at
  LEG = 0.014,
  IRON = 0x2c2e2f,
  CHINA = 0xe6e2d8,
  TEA = 0x8c2f12;

/**
 * @typedef {object} TableSet
 * @property {number} x Its middle, metres. @property {number} y @property {number} z
 * @property {number} [turn=0] How it is turned, radians. @property {number} [pick=0.5] 0 to 1: how its chairs were left and what stands on it.
 * @property {'round' | 'square'} [form='round'] @property {number} [size=0.66] Across the top, metres. @property {number} [height=0.74] Of the top.
 * @property {number} [seats=2] How many chairs, evenly round it. @property {'bent' | 'slats' | 'stool'} [chair='bent']
 * @property {number} [colour=0x5b3a24] The chairs', sRGB. @property {number} [top=0xb9b2a4] The table's top. @property {boolean} [isStone=true] Whether that is of
 *   marble or of wood.
 * @property {number} [laid=0.5] How likely each place is to have a glass or a plate before it.
 * @property {boolean} [isPlain=false] Without what is only seen near by.
 */

const DEFAULTS = {
  ...{ turn: 0, pick: 0.5, form: 'round', size: 0.66, height: 0.74, seats: 2, chair: 'bent' },
  ...{ colour: 0x5b3a24, top: 0xb9b2a4, isStone: true, laid: 0.5, isPlain: false },
};

// Where each chair stands and faces; none quite as it should.
function chairsOf({ x, z, turn, pick, size, seats, chair }) {
  const hash = createHash(Math.floor(pick * 65521)),
    reach = size / 2 + (chair === 'stool' ? 0.24 : 0.2);
  return Array.from({ length: seats }, (_, i) => {
    const angle = turn + (i / seats) * 2 * Math.PI + (hash(i, 3) - 0.5) * 0.24,
      far = reach + hash(i, 5) ** 3 * 0.4;
    return {
      ...{ x: x + Math.sin(angle) * far, z: z + Math.cos(angle) * far },
      yaw: angle + Math.PI + (hash(i, 9) - 0.5) * 0.3,
    };
  });
}

/**
 * Where people sit at a set, facing it, for a crowd's `sit` (`createOpenWalkers`' `seats`).
 *
 * @param {TableSet} set As it is built.
 * @returns {{ x: number, y: number, z: number, yaw: number, role?: string, perch?: number }[]} One a chair. At a low stool one sits as on a step (`role: 'ground'`), the feet `perch` metres
 *   lower than the stool.
 */
export function tableSeats(set) {
  const whole = { ...DEFAULTS, ...set },
    low = whole.chair === 'stool';
  return chairsOf(whole).map(({ x, z, yaw }) => ({
    x: x - (low ? Math.sin(yaw) * LEANS : 0),
    y: whole.y + (low ? LOW : 0.03),
    z: z - (low ? Math.cos(yaw) * LEANS : 0),
    yaw,
    ...(low && { role: 'ground', perch: LOW }),
  }));
}

// The frame of a thing that stands somewhere and faces `yaw`: `out` is the way it faces.
const standing = (x, y, z, yaw) => ({ x, y, z, ax: Math.cos(yaw), az: -Math.sin(yaw), nx: Math.sin(yaw), nz: Math.cos(yaw) });

function buildChair(faces, { chair, colour, isPlain }) {
  if (chair === 'stool') {
    faces.use(SURFACE.wood, paint(faces, colour), 0.5);
    faces.slab([-0.16, 0.16], [LOW - 0.03, LOW], [-0.13, 0.13], SIDE.all);
    for (const u of [-0.13, 0.13]) for (const out of [-0.1, 0.1]) faces.bar([u, 0, out], [u * 0.9, LOW - 0.03, out * 0.9], LEG);
    return;
  }
  const isSlats = chair === 'slats',
    back = SEAT + 0.4,
    half = 0.2;
  faces.use(isSlats ? SURFACE.metal : SURFACE.wood, paint(faces, isSlats ? IRON : colour), 0.4);
  for (const u of [-half + 0.02, half - 0.02]) {
    faces.bar([u, 0, 0.19], [u * 0.95, SEAT, 0.17], LEG);
    faces.bar([u, 0, -0.22], [u * 0.95, SEAT, -0.18], LEG);
    faces.bar([u * 0.95, SEAT, -0.18], [u * 0.9, back, -0.27], LEG);
  }
  faces.use(SURFACE.wood, paint(faces, colour), 0.5);
  if (!isSlats) {
    faces.drum([0, SEAT - 0.02, 0], 0.035, [0.2, 0.2], { sides: isPlain ? 6 : 10 });
    faces.bar([-half * 0.9, back, -0.27], [half * 0.9, back, -0.27], LEG);
    if (!isPlain) faces.bar([-half * 0.55, SEAT + 0.02, -0.18], [half * 0.55, back - 0.02, -0.265], 0.009);
    if (!isPlain) faces.bar([half * 0.55, SEAT + 0.02, -0.18], [-half * 0.55, back - 0.02, -0.265], 0.009);
    return;
  }
  for (const out of [-0.15, -0.05, 0.05, 0.15]) faces.slab([-half, half], [SEAT, SEAT + 0.018], [out - 0.04, out + 0.04], SIDE.all);
  for (const v of [0.18, 0.3]) faces.slab([-half, half], [SEAT + v, SEAT + v + 0.07], [-0.25 - v * 0.1, -0.235 - v * 0.1], SIDE.all);
}

/**
 * Builds one.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What its faces are added to; its frame is changed.
 * @param {TableSet} set What and where.
 */
export function buildTableSet(faces, set) {
  const whole = { ...DEFAULTS, ...set },
    { x, y, z, turn, pick, form, size, height, top, isStone, laid, isPlain, seats } = whole,
    half = size / 2,
    hash = createHash(Math.floor(pick * 65521) + 1);
  for (const chair of chairsOf(whole)) {
    faces.place(standing(chair.x, y, chair.z, chair.yaw), { gap: 16, rise: 12 });
    buildChair(faces, whole);
  }
  faces.place(standing(x, y, z, turn), { gap: 16, rise: 12 });
  faces.use(SURFACE.metal, paint(faces, IRON), 0.4);
  if (form === 'square' && !isPlain)
    for (const u of [-half + 0.05, half - 0.05])
      for (const out of [-half + 0.05, half - 0.05]) faces.bar([u, 0, out], [u, height, out], LEG);
  else {
    faces.bar([0, 0.03, 0], [0, height, 0], 0.024);
    faces.drum([0, 0, 0], 0.035, [half * 0.62, half * 0.5], { sides: 8 });
  }
  faces.use(isStone ? SURFACE.granite : SURFACE.wood, paint(faces, top), 0.3);
  if (form === 'square') faces.slab([-half, half], [height, height + TOP], [-half, half], SIDE.all);
  else faces.drum([0, height, 0], TOP, [half, half], { sides: isPlain ? 8 : 18 });
  if (isPlain) return;
  for (let i = 0; i < seats; i++) {
    if (hash(i, 21) >= laid) continue;
    const angle = (i / seats) * 2 * Math.PI + (hash(i, 23) - 0.5) * 0.6,
      [u, out] = [Math.sin(angle) * half * 0.55, Math.cos(angle) * half * 0.55],
      foot = height + TOP;
    faces.use(SURFACE.paint, paint(faces, CHINA), 0.05);
    faces.drum([u, foot, out], 0.012, [0.055, 0.065], { sides: 9 });
    if (hash(i, 27) < 0.6) {
      // a small glass of tea, waisted
      faces.use(SURFACE.paint, paint(faces, TEA), 0.05);
      faces.drum([u, foot + 0.012, out], 0.045, [0.024, 0.02], { sides: 7, capped: false });
      faces.drum([u, foot + 0.057, out], 0.035, [0.02, 0.029], { sides: 7 });
    }
  }
}
