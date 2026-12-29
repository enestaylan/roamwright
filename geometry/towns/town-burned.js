/**
 * A burned district: a town quarter that fire has gone through. A share of its houses are left roofless shells (the house
 * kit's ruin), and the rest still stand with soot climbing their walls above their windows and doors, and no light in any of
 * them. A district asks for it by its style's `burned` (`createTownHouses`); each house is decided from its own seed, so the
 * town's random stream, and every other house and district, stay as they were. Worker-safe.
 *
 * ```js
 * const houseKit = createHouseKit({ shapes: createUnitShapes() }),
 *   kit = houseKit.kitNew();
 * const spec = { x: 0, y: 0, z: 0, w: 6, d: 7, h: 6, rot: 0, form: 'gable', rise: 2, seed: 12, col: [0.5, 0.4, 0.3], rc: [0.1, 0.1, 0.1] };
 * const [parcel] = planDistrictFire([{ ...spec, ignite: 1, fuel: 2, ruin: 1 }]); // when it catches, and what stands of it after
 * const left = buildFireAftermath({ houseKit, kit, spec, parcel, glass: new GB() });
 * ```
 *
 * @level whole
 * @need a quarter of a town after a fire, its houses roofless or black with soot
 * @module
 */

import { Vector3 } from 'three';
import { C } from '../builder/primitives.js';
import { buildRubbleHeap } from './ruins-rubble.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { kitSmudge, kitSoot, kitWear } from './house-kit-marks.js';

const BURN_SALT = 0x5eed; // keeps the burn's draws apart from the other streams a house's seed starts
const RUIN_HEIGHT = 0.75; // a shell's walls stand to this share of the house's height: the gables and upper courses fell in
const CHARRED = 0.4; // a shell's walls blackened by the fire to this share of their (linear) colour, still the stone's own hue
const SMOKED = 0.7; // a standing house's walls, stained by the smoke, to this share of theirs
const CHARRED_FORMS = ['gable', 'hip', 'tower']; // the forms whose roof burns to its rafters (house-kit-charred.js)
const SOOTED_ROOF = 0.3; // any other roof (a dome, a round house's cone) blackened to this share of its colour
const FAR_PARTS = ['court', 'up', 'shade', 'gallery', 'wind', 'dome']; // a courtyard house's far parts that did not survive

/** Share of a house's height that a burned roofless shell's walls keep ({@link burnHouse}). */
export const BURNED_RUIN_HEIGHT = RUIN_HEIGHT;
/** Linear colour factor applied to a burned roofless shell's blackened walls ({@link burnHouse}). */
export const BURNED_WALL_SHADE = CHARRED;

/**
 * A burned district's defaults (`burned` fills what it leaves out): the share of its houses left as roofless shells, and the
 * share of the rest the fire never reached.
 */
export const BURNED_DEFAULTS = Object.freeze({ share: 0.3, spared: 0 });

/**
 * Burns one house of a burned district, in place: from its own seed, it is left a roofless shell (the house kit's ruin form,
 * its walls charred and lower, its far block a gutted stump with no roof, chimney or roof room) or stands scorched (the
 * kit's `scorched` extra: soot above its openings), its pitched roof burned to its rafters (`charred`, house-kit-charred.js);
 * a share may be spared. Either way no window of it is lit.
 * @param {object} spec - A house spec from `createTownHouses` (its `seed`, `h` and `col` already chosen).
 * @param {{share?: number, spared?: number}|true} [burned] - The district's `burned`: `share` of its houses left as shells,
 * `spared` of the others left whole ({@link BURNED_DEFAULTS}).
 * @returns {object} The same spec.
 */
export function burnHouse(spec, burned = {}) {
  const { share, spared } = { ...BURNED_DEFAULTS, ...(burned === true ? {} : burned) };
  const rng = mulberry32(spec.seed ^ BURN_SALT);
  spec.litP = 0;
  if (rng() < share) {
    spec.ruin = 0;
    spec.h *= RUIN_HEIGHT;
    spec.col = spec.col.map(channel => channel * CHARRED);
    spec.chim = false;
    if (spec.pitched) spec.form = 'flat';
    for (const part of FAR_PARTS) spec[part] = null;
  } else if (spec.pitched && rng() >= spared) {
    spec.extra = 'scorched';
    spec.col = spec.col.map(channel => channel * SMOKED);
    if (CHARRED_FORMS.includes(spec.form)) {
      spec.charred = true;
      spec.chim = false;
    } else if (spec.rc) spec.rc = spec.rc.map(channel => channel * SOOTED_ROOF);
  }
  return spec;
}

const SOOT_SHARE = 0.9; // the share of a scorched house's openings the smoke poured out of
const SMUDGE_BELOW = 0.1; // metres a smudge's foot starts under its opening's head, so no clean line is left along the lintel
/**
 * The house kit's `scorched` extra: soot climbing the walls of a house the fire went through, from the head of each window,
 * door and shop front its body laid (`house.openings`, kitBody), up its storey: over the next storey's opening it would fight
 * that one's, and a jetty steps the wall out there. Its own stream, from the house's seed, picks which openings smoked and how
 * far, so the house's own draws are left alone.
 * @param {object} kit - A house kit's kit (`kitNew`).
 * @param {object} house - The house's values from the kit (`openings`, five numbers to an opening).
 * @param {object} spec - The house's spec (`seed`).
 */
export function kitScorched(kit, house, spec) {
  const openings = house.openings ?? [];
  const rng = mulberry32((spec.seed ^ BURN_SALT) + 1);
  for (let o = 0; o < openings.length; o += 5) {
    const [put, u, head, width, top] = openings.slice(o, o + 5);
    const smoked = rng() < SOOT_SHARE;
    const climb = (top - head) * (0.6 + 0.4 * rng());
    const spread = width + 0.9 + rng() * 0.6; // smoke spreads past the opening's jambs
    if (!smoked || climb < 0.3) continue;
    // two plumes, a narrower one inside the other: the smoke that poured out, densest over the opening's head
    kitSoot(kit, put, { u, bottom: head, width: spread, height: climb, seed: rng() });
    kitSoot(kit, put, { u, bottom: head, width: spread * 0.65, height: climb * (0.7 + 0.3 * rng()), seed: rng(), out: 0.004 });
    // and the smoke-black under them, darkest a little over the head and spreading as it rose
    kitSmudge(kit, put, { u, bottom: head - SMUDGE_BELOW, width: spread * 1.1, height: Math.min(climb * 1.2, top - head + SMUDGE_BELOW) });
  }
}

/**
 * Build the later state of a house from its original specification and one
 * planned fire parcel. Append debris to the house kit and vitrified runs to
 * a separate builder for a smooth, reflective material. Both use ground in
 * world metres. Only collapsed houses get a shell. Returns the new house spec without changing the earlier one.
 * @param {object} options
 * @param {object} options.houseKit
 * @param {object} options.kit Output of houseKit.kitNew().
 * @param {object} options.spec
 * @param {object} options.parcel
 * @param {object} [options.glass] Geometry builder for fused material.
 * @param {Function} [options.ground]
 * @param {number} [options.stone]
 * @param {number} [options.tint]
 */
export function buildFireAftermath({ houseKit, kit, spec, parcel, glass, ground = () => spec.y, stone = 0x635a50, tint = 0x423d38 }) {
  const broken = Number.isFinite(parcel.collapse);
  const later = { ...spec };
  if (broken && Number.isFinite(parcel.start)) burnHouse(later, { share: 1 });
  else if (broken) {
    later.ruin = 0;
    later.h *= RUIN_HEIGHT;
    later.chim = false;
  }
  // Resistant houses keep their standing mesh through burnout.
  if (broken) houseKit.genHouse(kit, later);
  const random = mulberry32(spec.seed ^ BURN_SALT);
  const radius = Math.min(spec.w, spec.d) * 0.45;
  const sin = Math.sin(spec.rot),
    cos = Math.cos(spec.rot);
  if (broken) {
    buildRubbleHeap(kit.rubble, random, { x: spec.x, z: spec.z, radius, ground, hue: stone, count: 24 });
    // A dark skirt of ash below the fallen stone, inside the same parcel frame.
    houseKit.kitPush(spec.x, spec.y, spec.z, spec.rot);
    kitWear(kit, spec.w * 2, spec.d * 2, 0.006);
    // Scattered charcoal carried out over the sill and through the glass.
    houseKit.kitPush(0, 0, spec.d * 0.5 + 0.5, 0);
    kitWear(kit, spec.w * 0.94, 3.2, 0.012);
    houseKit.kitPop();
    houseKit.kitPop();
    // Chips from the lintel spill past the jambs, clear of the main heap inside.
    for (const side of [-1, 1]) {
      const reach = spec.d * 0.5 + 0.42;
      buildRubbleHeap(kit.rubble, random, {
        x: spec.x + side * cos * radius * 0.7 + sin * reach,
        z: spec.z - side * sin * radius * 0.7 + cos * reach,
        radius: 0.9,
        ground,
        hue: stone,
        count: 9,
      });
    }
  }
  if (glass && parcel.fused) {
    // Glaze drains out through the front, breaking into shallow, wrinkled fans across the sill.
    for (let j = 0; j < 26; j++) {
      const offset = (random() - 0.5) * radius * 1.6,
        reach = spec.d * 0.5 + random() * radius * 0.65;
      const x = spec.x + cos * offset + sin * reach,
        z = spec.z - sin * offset + cos * reach;
      const width = radius * (0.03 + random() * 0.14);
      const y = ground(x, z) + 0.03 + random() * 0.069;
      let px = x + width,
        pz = z;
      for (let k = 1; k <= 9; k++) {
        const angle = (k * 2 * Math.PI) / 9,
          r = width * (0.35 + 0.85 * random());
        const nx = k === 9 ? x + width : x + Math.cos(angle) * r,
          nz = k === 9 ? z : z + Math.sin(angle) * r;
        // Fresh fractures catch the sky between dark, soot-encrusted faces.
        const col = C(tint, 0.86, random);
        const ny = ground(nx, nz) + 0.002,
          py = ground(px, pz) + 0.002;
        const normal = new Vector3(nx - x, ny - y, nz - z).cross(new Vector3(px - x, py - y, pz - z)).normalize();
        for (const v of [
          [x, y, z],
          [nx, ny, nz],
          [px, py, pz],
        ])
          glass.raw(v[0], v[1], v[2], normal.x, normal.y, normal.z, col[0], col[1], col[2]);
        px = nx;
        pz = nz;
      }
    }
  }
  return later;
}
