/**
 * What a horse, an ox, a sheep or a camel does as it stands, over its bearing (motion/animals/animal-bearing.js poses it): both ears go round to a sound and
 * now and then the head after them; a fly settles on it, and the skin shivers there and the tail is slapped to that side; it crops the grass
 * with a tug of the head to each mouthful and chews; and it blows for a while after a run. All but the breath is told by its seed and the clock alone, so a
 * beast is the same at a moment however it came there.
 *
 * @level part
 * @module
 */
import { TAU, sstep } from '../../math/numbers/scalar.js';

// Each comes round by itself: seconds from one to the next, more by the beast's own share of `spread`, and how long it lasts. Estimates from watching horses.
const HARK = { every: 11, spread: 9, lasts: 3.4, salt: 1.7 },
  FLY = { every: 7, spread: 8, lasts: 1.5, salt: 5.3 },
  HEEDS = 0.45, // how many of the sounds it turns its head to
  SHIVER = 11, // times a second the skin twitches
  CROP = 1.35, // mouthfuls torn off in a second
  BLOWN_BY = 9, // seconds of galloping that wind it
  RESTS_IN = 24; // and seconds it stands until its breath is quiet again

const turnOf = (n, seed, salt) => Math.abs(Math.sin(n * 12.9898 + seed * 78.233 + salt) * 43758.5453) % 1;

const _spell = { time: 0, roll: 0 };
// Which spell of a round a beast is in: how many seconds into it, and its own number, 0 to 1, for what it is.
function spellOf({ every, spread, salt }, seed, t) {
  const lap = every + spread * turnOf(3, seed, salt),
    clock = t + seed * 7.31 + salt * 13,
    n = Math.floor(clock / lap);
  _spell.time = clock - n * lap;
  _spell.roll = turnOf(n, seed, salt);
  return _spell;
}

/**
 * @typedef {object} HoofedEase One record, written again at each call.
 * @property {number} ears Radians both ears are turned about themselves to a sound, to the side of +x when above 0.
 * @property {number} head And how far the head has followed, radians.
 * @property {number} shiver -1 to 1: the twitch of the skin now.
 * @property {number} fore How much of it is at the shoulder, 0 to 1; the rest is on the flank.
 * @property {number} side Which side the fly is on: 1 that of +x, -1 the other.
 * @property {number} slap 0 to 1: how far the tail is swept to that side.
 * @property {number} stamp 0 to 1: how much of the slap goes into the ear and the head instead, for a fly at its face.
 * @property {number} jaw 0 to 1: how far the jaw is open as it crops or chews,
 * @property {number} grind -1 to 1: and to which side.
 * @property {number} tug 0 to 1: the pull of the head that tears the grass off.
 */
const ease = { ears: 0, head: 0, shiver: 0, fore: 0, side: 1, slap: 0, stamp: 0, jaw: 0, grind: 0, tug: 0 };

/**
 * @param {number} seed The beast's own (0 to 100).
 * @param {number} t Seconds of the clock.
 * @param {number} still 0 to 1: how far it stands.
 * @param {number} grazing 0 to 1: how far its head is down at the grass.
 * @returns {HoofedEase}
 */
export function hoofedEase(seed, t, still, grazing) {
  const hark = spellOf(HARK, seed, t),
    heard = still * sstep(0, 0.16, hark.time) * sstep(HARK.lasts, HARK.lasts - 0.7, hark.time),
    way = hark.roll * 97 - Math.floor(hark.roll * 97) < 0.5 ? 1 : -1;
  ease.ears = way * heard * (0.55 + 0.35 * hark.roll);
  // the head goes after the ears, and one that grazes only pricks them
  ease.head =
    hark.roll < HEEDS ? way * 0.5 * still * (1 - grazing) * sstep(0.35, 1, hark.time) * sstep(HARK.lasts, HARK.lasts - 1.1, hark.time) : 0;
  const fly = spellOf(FLY, seed, t),
    face = fly.roll < 0.25 ? 1 : 0,
    itch = still * sstep(0, 0.08, fly.time) * sstep(0.7, 0.35, fly.time);
  ease.side = fly.roll * 53 - Math.floor(fly.roll * 53) < 0.5 ? 1 : -1;
  ease.shiver = (1 - face) * itch * Math.sin(fly.time * TAU * SHIVER);
  ease.fore = fly.roll < 0.62 ? 1 : 0;
  // the tail comes round as the skin has twitched, and falls back slower
  const slap = still * sstep(0.3, 0.55, fly.time) * sstep(FLY.lasts, 0.65, fly.time);
  ease.slap = (1 - face) * slap;
  ease.stamp = face * still * sstep(0.1, 0.3, fly.time) * sstep(0.95, 0.4, fly.time);
  // some mouthfuls torn off, then chewed with the lips at the grass
  const beat = t * CROP + seed * 3.1,
    crops = sstep(-0.35, 0.1, Math.sin(t * 0.5 + seed * 1.9)),
    round = beat - Math.floor(beat);
  ease.tug = grazing * crops * sstep(0.35, 0.55, round) * sstep(0.95, 0.6, round);
  ease.jaw = grazing * (crops * sstep(0, 0.2, round) * sstep(0.45, 0.3, round) + (1 - crops) * (0.35 + 0.35 * Math.cos(beat * TAU)));
  ease.grind = grazing * (1 - crops) * Math.sin(beat * TAU);
  return ease;
}

/**
 * How winded a beast is from what it was: it blows sooner the harder it goes, and quietens as it stands.
 * @param {number} blown 0 to 1, a frame ago.
 * @param {number} run 0 to 1: how near a gallop it goes.
 * @param {number} dt Seconds.
 * @returns {number} 0 to 1.
 */
export function windedBy(blown, run, dt) {
  return Math.min(1, Math.max(0, blown + dt * (run > 0.25 ? run / BLOWN_BY : -1 / RESTS_IN)));
}
