/**
 * What kind of sky stands over a land: clear, veiled, a broken deck, fair heaps or tall ones. Each spell of some hours has one, picked by
 * the land, the day and the hour, and it goes over into the next slowly; the same land at the same hour of the same day has the same sky.
 * It holds no state and needs nothing of the page: what it gives is laid on the clouds' field, dome and sky by who asks.
 *
 * ```js
 * import { createHash } from 'roamwright/math/numbers/random.js';
 * import { createSkyKinds } from 'roamwright/rendering/sky/sky-kinds.js';
 *
 * const skies = createSkyKinds({ hash: createHash(7) }),
 *   likely = { fair: 0.4, clear: 0.2, veils: 0.2, deck: 0.1, heaps: { share: 0, more: 0.6, at: 0.64 } }; // tall heaps in the afternoon
 * const sky = skies.at(1, 12, 0.6, likely, {}); // land 1, day 12, a little after two: once a frame
 * // sky.cloud is added to the day cycle's `cloud`; sky.layer and sky.reach go to the clouds' dome, sky.veil and sky.flecks to `uVeil` of the sky
 * ```
 * @level world
 * @need another sky on another day: clear, veiled, a broken deck, tall heaps
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * One kind of sky.
 * @typedef {object} SkyKind
 * @property {number} cloud How far the land's own `cloud` is moved: below 0 fuller, above 0 emptier.
 * @property {number} [layer] How thick the layer of cloud is, against the field's own thickness.
 * @property {number} [reach] How much of the layer a cloud needs to be full to fill, against the field's own: less makes taller heaps.
 * @property {number} [veil] How much of the light the high veils take where they are thickest, 0 to 1.
 * @property {number} [flecks] How far the high cloud is broken into flecks and not drawn into streaks, 0 to 1.
 */

/** Skies for a land that names none. */
export const SKY_KINDS = Object.freeze({
  clear: Object.freeze({ cloud: 0.2, layer: 0.8, reach: 1.2, veil: 0.1, flecks: 0 }),
  veils: Object.freeze({ cloud: 0.13, layer: 0.8, reach: 1.2, veil: 0.72, flecks: 0.1 }),
  flecks: Object.freeze({ cloud: 0.1, layer: 0.8, reach: 1.2, veil: 0.6, flecks: 0.85 }),
  fair: Object.freeze({ cloud: 0, layer: 1, reach: 1, veil: 0.24, flecks: 0 }),
  deck: Object.freeze({ cloud: -0.1, layer: 0.7, reach: 1.9, veil: 0.15, flecks: 0.3 }),
  heaps: Object.freeze({ cloud: 0.01, layer: 1.7, reach: 0.5, veil: 0.3, flecks: 0 }),
});

const FIELDS = ['cloud', 'layer', 'reach', 'veil', 'flecks'],
  WHOLE = { cloud: 0, layer: 1, reach: 1, veil: 0.26, flecks: 0 };

/**
 * Makes the picker of a world's skies.
 * @param {object} options
 * @param {(x: number, y: number, seed: number) => number} options.hash The world's own chances, 0 to 1, from two whole numbers and a seed.
 * @param {Record<string, SkyKind>} [options.kinds] The kinds by name.
 * @param {number} [options.spells] Spells to a day.
 * @param {number} [options.turns] The share of a spell over which the last one's sky goes over into it.
 * @param {number} [options.seed] Sets these chances apart from others drawn from `hash`.
 * @returns {{ kindAt: Function, at: Function }} `kindAt(land, spell, likely)`, a spell's kind by name, and
 *   `at(land, day, hour, likely, out)`, which fills `out` with the sky's numbers.
 */
export function createSkyKinds({ hash, kinds = SKY_KINDS, spells = 5, turns = 0.45, seed = 907 }) {
  // what a land's likelihood of a kind is at an hour: a number, or a share by day and one more towards the hour it is likeliest at
  const weigh = (likely, hour) => {
    if (typeof likely === 'number') return likely;
    const { share = 0, more = 0, at = 0.5, within = 0.15 } = likely,
      apart = Math.abs(((hour - at + 1.5) % 1) - 0.5) / within;
    return share + more * Math.exp(-apart * apart);
  };
  /**
   * The kind of the sky in a spell, counted from the first day's midnight.
   * @param {number} land A whole number that is the land's own.
   * @param {number} spell The spell's count.
   * @param {Record<string, number | object>} likely How likely each kind is there: a share, or `{ share, more, at, within }`, which is
   *   `more` likely again towards the hour `at` (0 to 1), `within` which it falls away.
   * @returns {string} The kind's name.
   */
  function kindAt(land, spell, likely) {
    const hour = ((((spell + 0.5) / spells) % 1) + 1) % 1;
    let all = 0;
    for (const name in likely) all += weigh(likely[name], hour);
    let left = hash(land, spell, seed) * all;
    for (const name in likely) {
      left -= weigh(likely[name], hour);
      if (left < 0) return name;
    }
    return Object.keys(likely)[0];
  }
  /**
   * The sky's numbers over a land at an hour of a day.
   * @param {number} land A whole number that is the land's own.
   * @param {number} day The day's count.
   * @param {number} hour The hour of it, 0 to 1.
   * @param {Record<string, number | object>} likely As `kindAt` takes it.
   * @param {object} out Filled with `cloud`, `layer`, `reach`, `veil` and `flecks`.
   * @returns {object} `out`.
   */
  function at(land, day, hour, likely, out) {
    const count = (day + hour) * spells,
      spell = Math.floor(count),
      now = kinds[kindAt(land, spell, likely)],
      last = kinds[kindAt(land, spell - 1, likely)],
      k = sstep(0, turns, count - spell);
    for (const field of FIELDS) out[field] = lerp(last[field] ?? WHOLE[field], now[field] ?? WHOLE[field], k);
    return out;
  }
  return { kindAt, at };
}
