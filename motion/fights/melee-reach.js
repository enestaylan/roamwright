/**
 * Melee reach: how far apart two fighters stand for a blow to land, on foot or mounted, and the lengths of the generic weapons.
 * A leaf every melee module reads, so an exchange and the coordinator that runs it do not import each other.
 *
 * ```js
 * const reach = weaponReach({ hold: { reach: 1.2 } }); // metres, of a long blade
 * ```
 *
 * @level matter
 * @need to stand two fighters just far enough apart for a blow to land
 * @module
 */
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';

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
 * Speed in metres per second above which a mounted fighter rides on past rather than turning the mount.
 */
export const RIDE_ON = 1.5;

const LONG = 1.15; // metres past the hand from which a weapon's blows are heavy

/**
 * How far a fighter's weapon strikes past the hand: what its row says (`hold.reach`, geometry/props/tool-kinds.js).
 * @param {{ hold?: object | null }} a The fighter.
 * @param {number} [bare=0.6] For who holds nothing that says it.
 * @returns {number} Metres at size 1.
 */
export const weaponReach = (a, bare = 0.6) => a.hold?.reach ?? bare;

/**
 * Whether a fighter's blows drive a guard back: those of a long weapon, or of one whose row says so (`hold.heavy`).
 * @param {{ hold?: object | null }} a The fighter.
 * @returns {boolean} Whether they do.
 */
export const strikesHeavily = a => a.hold?.heavy ?? weaponReach(a) >= LONG;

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
 * How near the middles of two great bodies may come: breast to breast, where each one's figure tells its `front`. Nought where either is of a person's size.
 * @param {{ front?: number, group: object }} a First fighter: `front`, metres at size 1 from its middle to where another's body meets it.
 * @param {{ front?: number, group: object }} d Second fighter.
 * @returns {number} Metres.
 */
export function bodiesGap(a, d) {
  return a.front && d.front ? a.front * a.group.scale.y + d.front * d.group.scale.y : 0;
}

/**
 * Metres between two riders whose horses already stand closer than mounted fighters keep: those need not part for a blow.
 * @param {{ x: number, z: number, speed?: number, mount?: object | null }} a - One rider.
 * @param {{ x: number, z: number, speed?: number, mount?: object | null }} d - The other.
 * @returns {number} Their distance, or `Infinity` when either is on foot or rides, or they stand well apart.
 */
export function standingApart(a, d) {
  if (!a.mount || !d.mount || a.speed > RIDE_ON || d.speed > RIDE_ON) return Infinity;
  const far = Math.hypot(d.x - a.x, d.z - a.z);
  return far < horseGap(a, d) ? Math.max(BODY_GAP, far) : Infinity;
}

const FIGHTER_TURNS = 6.5; // radians a second: half round in half a second, on the feet

/**
 * Turns a fighter towards `bearing` by as much as the feet can bring round in a frame.
 * @param {{ yaw: number, turn: number }} a - The fighter.
 * @param {number} bearing - Radians, 0 faces +Z.
 * @param {number} dt - Seconds.
 */
export function turnFighter(a, bearing, dt) {
  a.yaw += clamp(cycleDelta(a.yaw, bearing, TAU), -FIGHTER_TURNS * dt, FIGHTER_TURNS * dt);
  a.turn = NaN;
}

/**
 * Computes physical centre-to-centre strike reach in metres for actor `a` attacking actor `d`.
 * @param {object} a Attacking actor.
 * @param {object} d Defending actor.
 * @param {string} [kind] Exchange kind (`'parry' | 'dodge' | 'hit' | 'kill'`).
 * @returns {number} Centre-to-centre contact distance in metres.
 */
export function strikeReach(a, d, kind = 'parry') {
  const ha = a.group.scale.y,
    hd = d.group.scale.y,
    blade = weaponReach(a, 0.65),
    guardDepth = kind === 'parry' ? (d.shield ? 0.28 : 0.24) : 0.14,
    weaponContact = (0.5 + 0.58 * blade) * ha + guardDepth * hd;
  return Math.max(weaponContact, BODY_GAP * Math.max(ha, hd), horseGap(a, d), bodiesGap(a, d));
}

/**
 * Returns the balanced circling sword-measure distance in metres between two duelists.
 * @param {object} a First duelist.
 * @param {object} b Second duelist.
 * @returns {number} Mean parry reach in metres.
 */
export function duelMeasure(a, b) {
  return 0.5 * (strikeReach(a, b, 'parry') + strikeReach(b, a, 'parry'));
}

const FOE_NEAR = 5; // metres within which another armed fighter keeps the victor on guard

/**
 * Whether another fighter in reach keeps this actor on guard after a kill.
 *
 * @param {Record<string, object>} actors Everybody in the scene.
 */
export function foeNear(a, actors) {
  for (const id in actors) {
    const o = actors[id];
    if (o === a || !o.active || !o.inScene || o.space !== a.space || o.pose === 'dead') continue;
    if ((o.pose === 'guard' || o.pose === 'strike' || o.kind !== 'human') && Math.hypot(o.x - a.x, o.z - a.z) < FOE_NEAR) return true;
  }
  return false;
}
