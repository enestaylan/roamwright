/**
 * How one of the many fights and stands ready, near enough to be read and cheap enough for an army: the feet through the same
 * stride as a walker's (biped-cycle.js), so that they hold the ground, the trunk and arms over them.
 *
 * @level part
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';

const defaultHash = createHash(42);

const BLOWS = 0.54;
const PARRY_END = 0.74;
const STRUCK = 0.1;
// The stance of each way to fight, its hips turned so that the shield's side leads (radians), and how it leans.
const FIGHT_STYLES = [
  { name: 'shieldWall', until: 0.35, turn: 0.42, pitch: 0.16, crouch: 0.09, lunge: 0.55 },
  { name: 'heavyCut', until: 0.65, turn: 0.22, pitch: 0.08, crouch: 0.055, lunge: 0.45 },
  { name: 'point', until: 0.85, turn: 0.35, pitch: 0.14, crouch: 0.055, lunge: 1 },
  { name: 'skirmish', until: 1, turn: 0.28, pitch: 0.08, crouch: 0.055, lunge: 0.45 },
];
const FIGHT_FEET = { apart: 0.14, wide: 0.07 }; // metres each foot is set ahead or behind, and out
const beatNow = { style: FIGHT_STYLES[0], wind: 0, cut: 0, parry: 0, struck: 0, weave: 0 };

// Where a fighter is in their blow, parry or recoil: told of the clock alone, the same for the feet and the arms of a frame.
function fightBeat(person, t, hash) {
  const cadence = 0.42 + 0.46 * ((person.ph * 7.31) % 1),
    at = t * cadence + person.ph,
    n = Math.floor(at),
    beat = at - n,
    pick = hash(n, (person.ph * 13) | 0, 91),
    blow = pick < BLOWS ? 1 : 0,
    kind = (person.ph * 5.71) % 1;
  let s = 0;
  while (s < 3 && kind >= FIGHT_STYLES[s].until) s++;
  beatNow.style = FIGHT_STYLES[s];
  beatNow.wind = blow * sstep(0.05, 0.42, beat) * (1 - sstep(0.48, 0.57, beat));
  beatNow.cut = blow * sstep(0.48, 0.57, beat) * (1 - sstep(0.72, 1, beat));
  beatNow.parry = !blow && pick < PARRY_END ? Math.sin(Math.PI * sstep(0.08, 0.78, beat)) : 0;
  beatNow.struck = pick > 1 - STRUCK ? Math.sin(Math.PI * sstep(0.1, 0.75, beat)) : 0;
  // (it comes and goes within the beat, so that the arm does not leap as a blow follows a guard)
  beatNow.weave = blow ? 0 : Math.sin(Math.PI * beat) * Math.sin(t * (1.4 + 0.8 * person.vary) + person.ph * 5);
  return beatNow;
}

/**
 * The feet of one who fights: the shield's foot ahead, knees bent, and the hips borne forward over the planted feet with each
 * blow and back from each one taken. The feet themselves go only as the body goes.
 * @param {ReturnType<typeof import('../walking/biped-cycle.js').bipedCycleStride>} stride The stride, changed in place.
 * @param {object} person Crowd figure (`ph`, `vary`).
 * @param {number} t Clock time in seconds.
 * @param {number} speed Metres a second.
 * @param {(x: number, y: number, salt?: number) => number} [hash] Seeded 2D hash returning `[0, 1)`.
 * @returns {number} How far the hips are turned, radians.
 */
export function fightStance(stride, person, t, speed, hash = defaultHash) {
  const { style, cut, parry, struck } = fightBeat(person, t, hash),
    still = 1 - sstep(1.2, 2.4, speed), // whoever runs to the fight runs
    lunge = style.lunge * cut,
    turn = style.turn * still;
  stride.hipHeight -= (style.crouch + 0.055 * lunge + 0.045 * parry) * still;
  stride.stagger = -FIGHT_FEET.apart * still;
  stride.wide = FIGHT_FEET.wide * still;
  stride.shift = (0.03 + 0.09 * lunge - 0.065 * struck - 0.03 * parry) * still;
  stride.stance = turn;
  return turn;
}

/**
 * Melee combat pose with four stances (shield-wall, heavy cut, point thrust, skirmisher) and
 * asynchronous strikes, parries, and struck recoils. The trunk bends and turns over the hips (`fightStance`).
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Of it `chest`, `head`, `left` and `right` are turned.
 * @param {object} person Crowd figure (`ph`, `vary`).
 * @param {number} t Clock time in seconds.
 * @param {(x: number, y: number, salt?: number) => number} [hash] Seeded 2D hash returning `[0, 1)`.
 */
export function fightPose({ chest, head, left, right }, person, t, hash = defaultHash) {
  const { style, wind, cut, parry, struck, weave } = fightBeat(person, t, hash),
    shieldWall = style.name === 'shieldWall',
    heavyCut = style.name === 'heavyCut',
    point = style.name === 'point',
    trunk = chest.rotation;

  trunk.x += style.pitch + (point ? 0.3 : heavyCut ? 0.24 : 0.18) * cut - 0.1 * wind - 0.32 * struck + 0.08 * parry;
  trunk.y += -(point ? 0.35 : heavyCut ? 0.65 : 0.48) * wind + (heavyCut ? 0.32 : 0.2) * cut - 0.18 * parry;
  head.rotation.set(0.05 + 0.08 * parry - 0.36 * struck, -style.turn * 0.75 + 0.3 * wind, 0.15 * struck - 0.06 * parry);

  if (point) {
    right.upper.rotation.set(-0.88 + 0.38 * wind - 0.72 * cut + 0.08 * weave + 0.12 * parry, 0.1, -0.15);
    right.fore.rotation.x = -1.05 - 0.9 * wind + 1.0 * cut - 0.2 * parry;
    right.hand.rotation.set(0.32 * wind - 0.28 * cut, 0, 0);
  } else if (shieldWall) {
    right.upper.rotation.set(-0.62 - 0.85 * wind - 0.35 * cut + 0.06 * weave + 0.15 * parry, 0.22, -0.14 - 0.12 * wind);
    right.fore.rotation.x = -0.95 - 0.55 * wind + 0.75 * cut - 0.25 * parry;
    right.hand.rotation.set(-0.18 + 0.3 * wind - 0.18 * cut, 0, 0);
  } else if (heavyCut) {
    right.upper.rotation.set(-0.78 - 1.95 * wind + 0.35 * cut + 0.09 * weave, 0.12, -0.22 - 0.38 * wind);
    right.fore.rotation.x = -0.35 - 0.95 * wind + 0.15 * cut;
    right.hand.rotation.set(-0.38 + 0.55 * wind - 0.12 * cut, 0, 0);
  } else {
    right.upper.rotation.set(-0.92 - 1.25 * wind + 0.18 * cut + 0.16 * weave - 0.2 * parry, 0.18, -0.28 - 0.24 * wind);
    right.fore.rotation.x = -0.62 - 0.65 * wind + 0.45 * cut - 0.3 * parry;
    right.hand.rotation.set(-0.22 + 0.38 * wind, 0, 0);
  }

  const shieldLift = (shieldWall ? -0.78 : -0.52) - 0.38 * parry - 0.48 * struck + 0.12 * wind;
  const shieldAcross = (shieldWall ? 0.98 : 0.78) + 0.22 * parry - 0.2 * wind;
  left.upper.rotation.set(shieldLift, shieldAcross, (shieldWall ? 0.05 : 0.14) + 0.38 * struck - 0.12 * parry);
  left.fore.rotation.x = (shieldWall ? -1.48 : -1.24) + 0.2 * cut + 0.58 * struck - 0.16 * parry;
}

const readyKind = person => (person.ph * 4.13) % 1;
/**
 * The feet of one who stands ready: one a little ahead, the knees eased, by their stance.
 * @param {ReturnType<typeof import('../walking/biped-cycle.js').bipedCycleStride>} stride The stride, changed in place.
 * @param {object} person Crowd figure (`ph`).
 * @param {number} walking Walk blend `[0, 1]`.
 * @returns {number} How far the hips are turned, radians.
 */
export function readyStance(stride, person, walking) {
  const stance = readyKind(person),
    braced = stance < 0.38,
    relaxed = stance >= 0.72,
    still = 1 - walking,
    turn = (braced ? 0.24 : relaxed ? -0.08 : 0.12) * still;
  stride.hipHeight -= (braced ? 0.045 : relaxed ? 0.01 : 0.025) * still;
  stride.stagger = lerp(stride.stagger, braced ? -0.1 : -0.05, still);
  stride.wide = (braced ? 0.04 : 0.015) * still;
  stride.stance = turn;
  return turn;
}

// Brings a bone towards an attitude by a share.
function bend(bone, x, y, z, share) {
  const r = bone.rotation;
  r.set(lerp(r.x, x, share), lerp(r.y, y, share), lerp(r.z, z, share));
}

/**
 * Armed formation-ready stance with varied shield heights, weapon rests, and alert weight shifts: whoever walks carries their
 * arms, and comes to the stance as they halt.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Of it `chest`, `head`, `left` and `right` are turned.
 * @param {object} person Crowd figure (`ph`, `vary`).
 * @param {number} t Clock time in seconds.
 * @param {number} walking Walk blend `[0, 1]`.
 */
export function readyPose({ chest, head, left, right }, person, t, walking) {
  left.upper.rotation.x = lerp(left.upper.rotation.x, -0.42, walking);
  left.upper.rotation.y = lerp(left.upper.rotation.y, 0.45, walking);
  left.fore.rotation.x = lerp(left.fore.rotation.x, -0.85, walking);
  right.upper.rotation.x = lerp(right.upper.rotation.x, -0.25, walking);
  right.fore.rotation.x = lerp(right.fore.rotation.x, -0.55, walking);
  const still = 1 - walking;
  if (still < 0.001) return;
  const breath = Math.sin(t * (0.85 + 0.35 * person.vary) + person.ph),
    scan = Math.sin(t * (0.35 + 0.2 * person.vary) + person.ph * 2.3),
    stance = readyKind(person),
    braced = stance < 0.38,
    relaxed = stance >= 0.72;
  chest.rotation.x += ((braced ? 0.07 : 0.03) + 0.018 * breath) * still;
  chest.rotation.y += 0.04 * scan * still;
  bend(head, 0.02 + 0.04 * breath, 0.22 * scan - (braced ? 0.15 : 0), 0.02 * breath, still);

  bend(left.upper, braced ? -0.56 : relaxed ? -0.22 : -0.38, braced ? 0.76 : relaxed ? 0.28 : 0.52, braced ? 0.08 : -0.14, still);
  left.fore.rotation.x = lerp(left.fore.rotation.x, (braced ? -1.28 : relaxed ? -0.52 : -0.92) + 0.04 * breath, still);
  if (braced) bend(right.upper, -0.62 + 0.04 * breath, 0.12, -0.18, still);
  else if (relaxed) bend(right.upper, -0.18 + 0.03 * breath, 0.05, 0.22, still);
  else bend(right.upper, -0.92 + 0.05 * breath, 0.08, -0.12, still);
  right.fore.rotation.x = lerp(right.fore.rotation.x, braced ? -0.85 : relaxed ? -0.36 : -1.25, still);
  bend(right.hand, braced ? -0.12 : relaxed ? 0.08 : 0.18, 0, 0, still);
}
