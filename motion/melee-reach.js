/**
 * Melee reach: how far apart two fighters stand for a blow to land, on foot or mounted, and the lengths of the generic weapons.
 * A leaf every melee module reads, so an exchange and the coordinator that runs it do not import each other.
 * @module
 */

/**
 * Minimum centre-to-centre distance in metres between two full-size fighters on foot.
 */
export const BODY_GAP = 0.72;

/**
 * Minimum separation in metres between a mounted rider's horse centre and an opponent on foot.
 */
export const RIDER_GAP = 1.8;

/**
 * Minimum separation in metres kept by a foot fighter against a mounted opponent's horse.
 */
export const AT_HORSE_GAP = 1.5;

/**
 * Minimum separation in metres between two mounted fighters so their mounts clear each other.
 */
export const HORSES_GAP = 2.2;

/**
 * Default effective blade and polearm lengths in metres for generic weapon categories.
 * Worlds may spread this object and add their own named weapons.
 */
export const DEFAULT_WEAPON_LENGTHS = Object.freeze({
  sword: 0.95,
  rapier: 1.05,
  daggers: 0.38,
  knife: 0.32,
  scimitars: 0.8,
  broadswords: 0.95,
  axe: 0.85,
  spear: 1.48,
});

/**
 * Returns the minimum separation in metres required to keep any mount under `a` or `d` clear.
 * @param {{ mount?: object | null }} a First fighter.
 * @param {{ mount?: object | null }} d Second fighter.
 * @returns {number} Clearance in metres (`0` when neither fighter is mounted).
 */
export function horseGap(a, d) {
  return a.mount ? (d.mount ? HORSES_GAP : RIDER_GAP) : d.mount ? AT_HORSE_GAP : 0;
}

/**
 * Computes physical centre-to-centre strike reach in metres for actor `a` attacking actor `d`.
 * @param {object} a Attacking actor.
 * @param {object} d Defending actor.
 * @param {string} [kind] Exchange kind (`'parry' | 'dodge' | 'hit' | 'kill'`).
 * @param {Record<string, number>} [weaponLengths] Weapon length lookup table.
 * @returns {number} Centre-to-centre contact distance in metres.
 */
export function strikeReach(a, d, kind = 'parry', weaponLengths = DEFAULT_WEAPON_LENGTHS) {
  const ha = a.group.scale.y,
    hd = d.group.scale.y,
    blade = weaponLengths[a.def.look?.item] || 0.65,
    guardDepth = kind === 'parry' ? (d.shield ? 0.28 : 0.24) : 0.14,
    weaponContact = (0.5 + 0.58 * blade) * ha + guardDepth * hd;
  return Math.max(weaponContact, BODY_GAP * Math.max(ha, hd), horseGap(a, d));
}

/**
 * Returns the balanced circling sword-measure distance in metres between two duelists.
 * @param {object} a First duelist.
 * @param {object} b Second duelist.
 * @param {Record<string, number>} [weaponLengths] Weapon length lookup table.
 * @returns {number} Mean parry reach in metres.
 */
export function duelMeasure(a, b, weaponLengths = DEFAULT_WEAPON_LENGTHS) {
  return 0.5 * (strikeReach(a, b, 'parry', weaponLengths) + strikeReach(b, a, 'parry', weaponLengths));
}
