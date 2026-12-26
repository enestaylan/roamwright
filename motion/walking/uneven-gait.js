/**
 * A walk that is not the same on both legs: a limp, a stiff knee, a body that dips over a short or a weak leg; and the longer
 * time on both feet of someone unsure of their balance. The stride solver (`biped-stride.js`) asks for each leg's own share of the
 * stride and carries the feet by it, so that a planted foot stays where it is whatever the leg.
 *
 * What was measured, and what these are held to. In sound people the two legs' times on the ground are within a twentieth of each
 * other, their swings within 6 % and their steps within 8 % (Patterson and others 2010, Gait and Posture 31, 241): anything beyond
 * is seen as a limp. A leg that hurts is left as soon as may be: it is stood on for less of the stride, and the other foot comes
 * down early to take the weight off it, in a short step. A knee that does not bend cannot clear the ground by itself: the hip on that side is hiked,
 * the leg swung out round it and the heel of the other foot raised (Perry 1992, Gait Analysis, on limited knee flexion). The fit old
 * stand on a foot for 65.5 % of the stride where the young do for 62.3, in strides a tenth shorter (Winter and others 1990, Physical
 * Therapy 70, 340). How much of each goes with a share of lameness is an estimate.
 *
 * @level part
 * @module
 */
const SPARED = 0.07, // the share of a stride a wholly spared leg stands less,
  BORNE = 0.045, // the other stands more,
  HASTENS = 0.05, // and that one's foot comes down the sooner
  SOFTLY = 0.6, // how much of its heel strike and of its push a spared foot has lost
  STEADY = 0.032, // the share of a stride both feet stand longer in someone unsure of their balance
  UNBENT = 0.85, // how much of its bend in the air a stiff knee has lost,
  LEVEL = 0.8, // of the roll of its sole, held level for its toes to clear the ground,
  LOW = 0.7, // and how much of its height the foot,
  ROUND = 0.075, // figure units it is swung out to the side for it,
  HIKES = 0.16, // radians the hip on its side is raised, and
  VAULTS = 0.028; // figure units the body goes up on the other foot

/** What one leg has of the stride. */
const leg = () => ({ duty: 0.6, lift: 1, roll: 1, folds: 1, out: 0 });

/**
 * The two legs of a walk, to fill in place each frame.
 *
 * @returns {{ legs: object[], both: number, ahead: number, dips: number, hike: number, vault: number }} `legs` (left, right): the share of the
 *   stride each stands (`duty`), and the shares of a sound leg's foot lift, sole roll and bend in the air it has (`lift`, `roll`,
 *   `folds`), and how far to the side it goes in the air (`out`, figure units); `both`: what a sound leg would stand; `ahead`: the share of a stride by which the right
 *   foot's is ahead of the left's; `hike`: radians the hips are raised over the leg in the air (the left side down is more).
 *   `vault`, `dips`: how much higher and lower the hips ride for it, in figure units.
 */
export const unevenLegs = () => ({ legs: [leg(), leg()], both: 0.6, ahead: 0.5, dips: 0, hike: 0, vault: 0 });

/**
 * Which leg a lame person spares.
 *
 * @param {object} gait The walker's own (`gait-styles.js`): `lame`, 1 for the body's right leg, -1 for its left.
 * @param {number} mirror `acrossOf` the walker (`body-side.js`): the bones named right are its left side's if it is 1.
 * @returns {0 | 1} 0 for the leg named left, 1 for the right.
 */
const lameLeg = (gait, mirror) => (gait.lame * mirror < 0 ? 1 : 0);

/**
 * How the stride is shared between the legs.
 *
 * @param {object} out Filled in place ({@link unevenLegs}).
 * @param {object} gait The walker's own: `spared`, `stiff`, `steady`, each 0 to 1, and `lame`.
 * @param {number} mirror `acrossOf` the walker.
 * @param {number} duty The share of a stride a sound leg stands at this speed.
 * @param {number} walks How far they walk, 0 to 1: someone who runs has no foot to spare.
 * @returns {object} `out`.
 */
export function shareStride(out, gait, mirror, duty, walks) {
  const lame = lameLeg(gait, mirror),
    spared = gait.spared * walks,
    stiff = gait.stiff * walks,
    both = duty + STEADY * gait.steady * walks,
    [own, other] = [out.legs[lame], out.legs[1 - lame]];
  out.both = both;
  own.duty = both - SPARED * spared;
  other.duty = both + BORNE * spared;
  own.roll = Math.min(1 - SOFTLY * spared, 1 - LEVEL * stiff);
  own.lift = 1 - LOW * stiff;
  own.folds = 1 - UNBENT * stiff;
  other.roll = other.lift = other.folds = 1;
  // the sound foot lands sooner after the lame one than half a stride, and the lame one so much later after it
  out.ahead = 0.5 + (lame ? -1 : 1) * HASTENS * spared;
  return out;
}

/**
 * What the body does over the legs as they now are: called once each foot's share of its stride is known.
 *
 * @param {object} out As {@link shareStride} left it; `out` of the legs, `dips`, `hike` and `vault` are written.
 * @param {object} gait The walker's own: `stiff`, and `dips`, figure units the hips sink as the lame leg bears.
 * @param {number} mirror `acrossOf` the walker.
 * @param {number} left The left foot's share of its stride, and
 * @param {{ right: number, walks: number }} rest the right one's, and how far they walk.
 */
export function carryBody(out, gait, mirror, left, { right, walks }) {
  const lame = lameLeg(gait, mirror),
    share = lame ? right : left,
    own = out.legs[lame],
    aside = lame ? 1 : -1,
    stands = share < own.duty,
    arch = Math.sin(Math.PI * (stands ? share / own.duty : (share - own.duty) / (1 - own.duty))) ** 2,
    swings = stands ? 0 : arch * gait.stiff * walks;
  own.out = aside * ROUND * swings;
  out.legs[1 - lame].out = 0;
  out.hike = aside * HIKES * swings;
  out.vault = VAULTS * swings;
  out.dips = stands ? arch * gait.dips * walks : 0;
}
