/**
 * A burned district: a town quarter that fire has gone through. A share of its houses are left roofless shells (the house
 * kit's ruin), and the rest still stand with soot climbing their walls above their windows and doors, and no light in any of
 * them. A district asks for it by its style's `burned` (`createTownHouses`); each house is decided from its own seed, so the
 * town's random stream, and every other house and district, stay as they were. Worker-safe.
 * @module
 */

import { mulberry32 } from '../math/random.js';
import { kitSmudge, kitSoot } from './house-kit-marks.js';

const BURN_SALT = 0x5eed; // keeps the burn's draws apart from the other streams a house's seed starts
const RUIN_HEIGHT = 0.75; // a shell's walls stand to this share of the house's height: the gables and upper courses fell in
const CHARRED = 0.4; // a shell's walls blackened by the fire to this share of their (linear) colour, still the stone's own hue
const FAR_PARTS = ['court', 'up', 'shade', 'gallery', 'wind', 'dome']; // a courtyard house's far parts that did not survive

/** Share of a house's height that a burned roofless shell's walls keep ({@link burnHouse}). */
export const BURNED_RUIN_HEIGHT = RUIN_HEIGHT;
/** Linear colour factor applied to a burned roofless shell's blackened walls ({@link burnHouse}). */
export const BURNED_WALL_SHADE = CHARRED;

/** A burned district's defaults (`burned` fills what it leaves out): the share of its houses left as roofless shells. */
export const BURNED_DEFAULTS = Object.freeze({ share: 0.3 });

/**
 * Burns one house of a burned district, in place: from its own seed, it is left a roofless shell (the house kit's ruin form,
 * its walls charred and lower, its far block a flat-topped stump with no roof, chimney or roof room) or stands scorched (the
 * kit's `scorched` extra: soot above its openings). Either way no window of it is lit.
 * @param {object} spec - A house spec from `createTownHouses` (its `seed`, `h` and `col` already chosen).
 * @param {{share?: number}|true} [burned] - The district's `burned`: `share` of its houses left as shells
 * ({@link BURNED_DEFAULTS}).
 * @returns {object} The same spec.
 */
export function burnHouse(spec, burned = {}) {
  const { share } = { ...BURNED_DEFAULTS, ...(burned === true ? {} : burned) };
  const rng = mulberry32(spec.seed ^ BURN_SALT);
  spec.litP = 0;
  if (rng() < share) {
    spec.ruin = 0;
    spec.h *= RUIN_HEIGHT;
    spec.col = spec.col.map(channel => channel * CHARRED);
    spec.chim = false;
    if (spec.pitched) spec.form = 'flat';
    for (const part of FAR_PARTS) spec[part] = null;
  } else if (spec.pitched) spec.extra = 'scorched';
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
    kitSoot(kit, put, u, head, spread, climb, rng());
    kitSoot(kit, put, u, head, spread * 0.65, climb * (0.7 + 0.3 * rng()), rng(), 0.004);
    // and the smoke-black under them, darkest a little over the head and spreading as it rose
    kitSmudge(kit, put, u, head - SMUDGE_BELOW, spread * 1.1, Math.min(climb * 1.2, top - head + SMUDGE_BELOW));
  }
}
