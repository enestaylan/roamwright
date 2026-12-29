/**
 * The patterns clothes are cut by (garment-sew.js): for each kind, what of the body's forms it covers, how much more cloth there is
 * than body and where it is bound, from a few numbers a look gives. Heights and lengths are on the sculpted body (body-form.js), in
 * metres; `ease`s are how many times the body's girth.
 * What stands beside them, and how a world tells of its own, is in garment-kinds.js.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { armShare, downArm } from './body-build.js';
import { HIP_AT, SHOULDER_AT } from './body-form.js';

/**
 * Where clothes are cut on a body, metres in the figure's own size: `BELT_AT` is the height of the waist, the others the breadth of a
 * belt and a cuff and the line of a plain neck.
 */
const BELT_AT = 1.045, // the waist, where a belt lies
  BELT_WIDE = 0.02, // half a belt's breadth
  CUFF = 0.022, // how far up a sleeve its cuff reaches
  NECK = { y: 1.488, back: 0.5, side: 0.28, z: -0.03 }, // the line of a plain neck: its height at the sides of the neck, how it rises behind and outward
  ROUND_NECK = { over: 0.07, ease: 0.98, held: 0.4 }, // over how far below its line a neck is drawn in, to what ease, and how firmly it lies at the nape,
  //   which a garment hangs from: as wide there as round the ribs its collar would stand off behind
  PARTED = 1.2, // the heights a cloak is parted furthest at, and clasped at
  CLASPED = 1.45,
  GATHERED = 0.048, // how deep the folds a cloak is gathered into at the neck are at its hem
  VEE = 0.085, // half the breadth of a neck cut deep before
  EVER = 9;

const onArm = (x, y, fem) => armShare(x, y, fem) > 0.5;
const band = (off, half) => sstep(half * 1.5, half * 0.75, Math.abs(off));

// How far up from its hem a cloth is torn away at a place round it: rags end in points and gaps.
const torn = (x, z, ragged) => {
  const round = Math.atan2(x, z),
    teeth = Math.sin(round * 9 + 1) * 0.5 + Math.sin(round * 17 + 2.3) * 0.32 + Math.sin(round * 29) * 0.18;
  return ragged * 0.075 * Math.max(0, teeth + 0.25);
};

/**
 * How far under the line of its neck a point is. drop: how much deeper it is cut before; high: how much higher it stands all round.
 *
 * @param {number} x Across, metres; `y` up and `z` forward likewise.
 * @param {number} y
 * @param {number} z
 * @returns {number} Metres.
 */
function underNeck(x, y, z, drop = 0, high = 0) {
  const before = sstep(-0.03, 0.02, z) * Math.max(0, 1 - Math.abs(x) / VEE);
  return NECK.y + high - NECK.back * (z - NECK.z) + NECK.side * Math.abs(x) - drop * before - y;
}

/**
 * What covers the trunk, and the arms as far as its sleeves go: a shirt, a tunic, a robe, a coat, a hauberk.
 * @param {object} o
 * @param {0|1} o.fem
 * @param {number} [o.hem=0.74] - The height it ends at.
 * @param {number} [o.sleeve=0.62] - How far down the arm its sleeves reach (0.6 without cuffs); 0 for none.
 * @param {number} [o.drop=0] - How deep its neck is cut before.
 * @param {number} [o.collar=0] - How much higher than a plain neck it stands.
 * @param {number} [o.wide=1.16] - Its ease round the trunk,
 * @param {number} [o.flare=1.4] -   at its hem,
 * @param {number} [o.arms=1.3] -    round the arms,
 * @param {number} [o.mouth] -       and at the ends of its sleeves, as wide as the arms unless given.
 * @param {number} [o.blouse=1.05] - How much longer than the trunk it is above the belt.
 * @param {number} [o.long=1.08] - How much longer than the arms its sleeves are; hardly any without cuffs to hold their folds up.
 * @param {boolean | number} [o.belted=true] - Whether it is drawn in at the waist; a number says how broadly, metres: as broad as the sash over it, or that rides on the loose cloth.
 * @param {boolean} [o.cuffs=true] - Whether its sleeves are bound at the wrist.
 * @param {number[]} [o.open] - Open before: half as wide as this at the neck, at the belt and at the hem.
 * @param {number} [o.ragged=0] - How torn its edges are, 0 to 1.
 */
function bodice({
  fem,
  hem = 0.74,
  cuffs = true,
  sleeve = cuffs ? 0.62 : 0.6,
  drop = 0,
  collar = 0,
  wide = 1.16,
  flare = 1.4,
  arms = 1.3,
  mouth = arms,
  blouse = 1.05,
  long = cuffs ? 1.08 : 1.02, // (with nothing to hold its folds up at the wrist it would hang down over the hand)
  belted = true,
  open,
  ragged = 0,
  ...how
}) {
  const gap = y => (y > BELT_AT ? lerp(open[1], open[0], sstep(BELT_AT, 1.46, y)) : lerp(open[1], open[2], sstep(BELT_AT, hem, y)));
  return {
    form: 'gown',
    keep: (x, y, z) => {
      const arm = armShare(x, y, fem),
        away = ragged && torn(x, z, ragged),
        end = sleeve ? (arm > 0.5 ? sleeve - away - downArm(x, y, fem) : EVER) : (0.42 - arm) * 0.1,
        cut = open && z > -0.03 && arm < 0.5 ? Math.abs(x) - gap(y) : EVER;
      return Math.min(y - hem - away, end, cut, underNeck(x, y, z, drop, collar));
    },
    ease: (x, y, z) => {
      if (onArm(x, y, fem)) return [lerp(arms, mouth, sstep(0.3, sleeve || 0.6, downArm(x, y, fem))), long, 1];
      const round = lerp(wide, flare, sstep(BELT_AT - 0.04, Math.min(hem, BELT_AT - 0.1), y)),
        neck = sstep(ROUND_NECK.over, 0, underNeck(x, y, z, drop, collar));
      return [lerp(round, Math.min(round, ROUND_NECK.ease), neck), y > BELT_AT ? lerp(blouse, 1, neck) : 1, 0];
    },
    held: (x, y, z) => ROUND_NECK.held * sstep(0.02, 0, underNeck(x, y, z, drop, collar)) * sstep(NECK.z, NECK.z - 0.03, z),
    girt: (x, y) => {
      if (onArm(x, y, fem)) return cuffs && sleeve ? 0.8 * band(sleeve - CUFF - downArm(x, y, fem), CUFF) : 0;
      return belted ? 0.9 * band(y - BELT_AT, belted === true ? BELT_WIDE : belted) : 0;
    },
    ...how,
  };
}

/** What hangs from the belt alone: a kilt of cloth or hide, a skirt. */
function kilt({ fem, hem = 0.62, wide = 1.12, flare = 1.4, ragged = 0, ...how }) {
  return {
    form: 'gown',
    keep: (x, y, z) => Math.min(y - hem - (ragged && torn(x, z, ragged)), BELT_AT + 0.02 - y, armShare(x, y, fem) > 0.02 ? -1 : EVER),
    ease: (x, y) => [lerp(wide, flare, sstep(BELT_AT - 0.04, Math.min(hem, BELT_AT - 0.1), y)), 1, 0],
    girt: (x, y) => 0.9 * sstep(BELT_AT - 0.04, BELT_AT - 0.01, y),
    ...how,
  };
}

/** Trousers: from the waist into the boots, or to where they are cut. ankle: their ease there, where they fall straight over a shoe. belted: how broad the sash is
 * over them, metres, which draws them in as far below the waist. */
function hose({ fem, hem = 0.12, wide = 1.24, ankle = wide, long = 1.07, bound = hem, belted = 0, ragged = 0, ...how }) {
  const held = BELT_AT - 0.01 - belted / 2;
  return {
    form: 'body',
    keep: (x, y, z) =>
      Math.min(
        y - hem - (ragged && torn(Math.abs(x) - HIP_AT[fem], z, ragged)),
        BELT_AT + 0.02 - y,
        armShare(x, y, fem) > 0.02 ? -1 : EVER,
      ),
    ease: (x, y) => [
      lerp(lerp(1.06, wide, sstep(BELT_AT - belted / 2, 0.86 - belted / 2, y)), ankle, sstep(0.5, 0.16, y)),
      y < 0.84 ? long : 1.01,
      0,
    ],
    girt: (x, y) => 0.9 * Math.max(sstep(held - 0.03, held, y), band(y - bound, 0.03)),
    ...how,
  };
}

/** Boots: the feet and the legs up to `top`, slouched above the ankle by `slouch`. */
function boots({ fem, top = 0.4, wide = 1.08, slouch = 1.03, ...how }) {
  return {
    form: 'body',
    keep: (x, y) => top - y + 0.03 * sstep(0.02, 0.08, Math.abs(x) - 0.05), // a little higher outside
    ease: (x, y) => [lerp(1.03, wide, sstep(0.1, 0.3, y)), y > 0.1 && y < 0.34 ? slouch : 1, 0],
    held: (x, y) => sstep(0.13, 0.08, y),
    thick: 0.004,
    stiff: 0.3,
    folds: 0.7,
    ...how,
  };
}

/**
 * A cloak from the neck over the shoulders and arms. open: how far round from before it parts, in radians, at the neck, at the
 * elbows and at the hem: about 0.7 falls over the arms, about 1.8 is thrown back and leaves them free.
 */
function cloak({ hem = 0.24, wide = 1.03, flare = 1.2, open = [0.22, 0.75, 0.85], ragged = 0, ...how }) {
  const parts = y => (y > PARTED ? lerp(open[1], open[0], sstep(PARTED, CLASPED, y)) : lerp(open[1], open[2], sstep(PARTED, hem, y)));
  return {
    form: 'bell',
    keep: (x, y, z) =>
      Math.min(
        y - hem - (ragged && torn(x, z, ragged)),
        underNeck(x, y, z, 0, 0.004),
        (Math.atan2(Math.abs(x), z + 0.02) - parts(y)) * Math.hypot(x, z + 0.02),
      ),
    ease: (x, y) => [lerp(1.01, lerp(wide, flare, sstep(1.1, hem, y)), sstep(1.44, 1.3, y)), 1, 0],
    held: (x, y, z) => 0.3 * sstep(0.03, 0, underNeck(x, y, z, 0, 0.004)), // it is clasped at the neck
    gathered: y => GATHERED * sstep(1.38, 0.5, y),
    thick: 0.006,
    stiff: 0.2,
    ...how,
  };
}

/** A strap round each leg over a boot or a trouser: from and to so far up it. */
function garters({ from = 0.29, to = 0.335, wide = 1.1, ...how }) {
  return {
    form: 'body',
    keep: (x, y) => Math.min(y - from, to - y),
    ease: () => [wide, 1, 0],
    girt: () => 0.7,
    thick: 0.005,
    stiff: 0.6,
    folds: 0,
    ...how,
  };
}

/** A band of stiff hide round the forearms, laced close: from and to so far down the arm. */
function bracers({ fem, from = 0.42, to = 0.61, ...how }) {
  return {
    form: 'body',
    keep: (x, y) => (onArm(x, y, fem) ? Math.min(downArm(x, y, fem) - from, to - downArm(x, y, fem)) : -1),
    ease: () => [1.05, 1, 1],
    girt: () => 0.5,
    thick: 0.004,
    stiff: 0.6,
    folds: 0.3,
    ...how,
  };
}

/** A shell of hide or iron over each shoulder and the top of the arm, in as many plates as `plates`, each lapping the next, and reaching `inward` over the breast (metres). */
function pauldrons({ fem, plates = 3, from = -0.05, to = 0.2, inward = 0.012, ...how }) {
  const long = (to - from) / plates;
  return Array.from({ length: plates }, (_, i) => ({
    form: 'body',
    keep: (x, y, z) => {
      const s = downArm(x, y, fem),
        out = (Math.abs(x) - SHOULDER_AT[fem]) * 0.765 + (y - 1.43) * 0.644; // off the arm's line, away from the body
      return Math.min(
        s - (from + (plates - 1 - i) * long) + 0.012,
        from + (plates - i) * long - s,
        out + inward - 0.35 * Math.abs(z),
        y - 1.1,
      );
    },
    ease: () => [1.12, 1, 1],
    held: () => 0.6,
    thick: 0.007 + 0.004 * i,
    stiff: 0.8,
    folds: 0,
    ...how,
  }));
}

/** Plates over each hip, hung from the belt, each lapping the one under it. */
function tassets({ fem, plates = 3, from = 0.965, to = 0.75, round = 0.78, ...how }) {
  const long = (from - to) / plates;
  return Array.from({ length: plates }, (_, i) => ({
    form: 'gown',
    // the lowest first, so that each lies over the next below it
    keep: (x, y, z) => {
      const top = to + (i + 1) * long + 0.012;
      if (armShare(x, y, fem) > 0.02) return -1;
      return Math.min(top - y, y - (top - long - 0.012), (round - Math.abs(Math.atan2(z + 0.01, Math.abs(x)))) * 0.15);
    },
    ease: () => [1.18, 1, 0],
    held: () => 0.1,
    thick: 0.006 + 0.003 * i,
    stiff: 0.8,
    folds: 0,
    ...how,
  }));
}

/** Bands of hide or iron round the trunk, each lapping the one under it, the uppermost under whatever is worn on the breast. */
function lames({ fem, plates = 4, from = 1.24, to = 0.95, ...how }) {
  const long = (from - to) / plates;
  return Array.from({ length: plates }, (_, i) => ({
    form: 'gown',
    // the lowest first, so that each lies over the next below it
    keep: (x, y, z) => {
      const top = to + (i + 1) * long + 0.014 + 0.012 * sstep(0.02, 0.09, z) * sstep(0.1, 0, Math.abs(x)); // each dips a little before
      return armShare(x, y, fem) > 0.02 ? -1 : Math.min(top - y, y - (top - long - 0.014));
    },
    ease: () => [1.1, 1, 0],
    held: () => 0.4,
    thick: 0.006 + 0.002 * i,
    stiff: 0.9,
    folds: 0,
    ...how,
  }));
}

/**
 * What a look can say it wears (`wears`, the innermost first), by name: the pattern, its own numbers, the cloth it is usually of, and
 * how its points go with the body: `limbs`, `gown` (its skirts with the stride) or `cloak`.
 */
const PATTERNS = {
  shirt: { cut: bodice, usual: { hem: 0.8, belted: false, wide: 1.1, flare: 1.16, arms: 1.26 }, cloth: 'linen', goes: 'gown' },
  tunic: { cut: bodice, usual: {}, cloth: 'wool', goes: 'gown' },
  robe: { cut: bodice, usual: { hem: 0.05, flare: 1.7 }, cloth: 'wool', goes: 'gown' },
  coat: {
    cut: bodice,
    usual: {
      hem: 0.42,
      belted: false,
      cuffs: false,
      open: [0.05, 0.12, 0.15],
      drop: 0.08,
      arms: 1.4,
      flare: 1.45,
      stiff: 0.2,
      thick: 0.005,
    },
    cloth: 'wool',
    goes: 'gown',
  },
  waistcoat: {
    cut: bodice,
    usual: { hem: 0.94, sleeve: 0, belted: false, open: [0.03, 0.05, 0.07], drop: 0.1, wide: 1.06, flare: 1.08, stiff: 0.25, thick: 0.004 },
    cloth: 'wool',
    goes: 'gown',
  },
  hauberk: {
    cut: bodice,
    usual: {
      hem: 0.7,
      sleeve: 0.34,
      cuffs: false,
      wide: 1.08,
      flare: 1.18,
      arms: 1.3,
      blouse: 1.01,
      stiff: 0.05,
      thick: 0.006,
      folds: 0.7,
    },
    cloth: 'mail',
    goes: 'gown',
  },
  jack: {
    cut: bodice,
    usual: { hem: 0.84, sleeve: 0, wide: 1.05, flare: 1.1, blouse: 1, stiff: 0.6, thick: 0.007, folds: 0.25 },
    cloth: 'leather',
    goes: 'gown',
  },
  // plate or boiled hide over the breast and the back
  cuirass: {
    cut: bodice,
    usual: {
      hem: 0.985,
      sleeve: 0,
      belted: false,
      wide: 1.12,
      flare: 1.12,
      blouse: 1,
      stiff: 1,
      thick: 0.01,
      folds: 0,
      held: () => 0.5,
    },
    cloth: 'plate',
    goes: 'gown',
  },
  kilt: { cut: kilt, usual: {}, cloth: 'leather', goes: 'gown' },
  hose: { cut: hose, usual: {}, cloth: 'wool', goes: 'limbs', legged: true },
  boots: { cut: boots, usual: {}, cloth: 'leather', goes: 'limbs', booted: true },
  garters: { cut: garters, usual: {}, cloth: 'leather', goes: 'limbs' },
  bracers: { cut: bracers, usual: {}, cloth: 'leather', goes: 'limbs' },
  lames: { cut: lames, usual: {}, cloth: 'leather', goes: 'gown' },
  tassets: { cut: tassets, usual: {}, cloth: 'leather', goes: 'gown' },
  pauldrons: { cut: pauldrons, usual: {}, cloth: 'leather', goes: 'limbs' },
  cloak: { cut: cloak, usual: {}, cloth: 'wool', goes: 'cloak', clasped: true },
  // a short one, closed all round, over the shoulders alone
  cape: { cut: cloak, usual: { hem: 1.14, open: [-1, -1, -1], flare: 1.12 }, cloth: 'wool', goes: 'cloak' },
};

export { BELT_AT, PATTERNS };
