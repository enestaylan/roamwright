/**
 * The trunk of a person's body, from the fork of the legs to the foot of the neck: its rings for a build, and the form laid
 * over them.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { ARM_L, ARM_R } from '../bodies/figure-bones.js';
import { pipes } from './cloth-folds.js';

// The trunk of a person's body, from the fork of the legs to the foot of the neck, as the rings its surface is lofted through
// (figure-sculpt.js) and the form laid over them: a ribcage deeper than the waist under it, the chest's two muscles (a
// woman's breasts), the shoulder blades either side of the spine's furrow, the hollow of the back, the seat, a paunch on a
// heavy build, and the shoulders, which are the trunk's own surface carried out over the arms' joints, so that neck, shoulder
// and arm are one line. Plain arithmetic from a look's build, for the body's builders (figure-body.js) and what is worn over it
// (figure-clothes.js), which lies at a girth of its own over the same form.

// The line from the neck down to the shoulders (the trapezius) keeps its slope whatever the build: a broad body (a giant's)
// has its trapezius climb higher up the neck and falls from there to wider shoulders, instead of spreading a level
// shelf between them (the arms' joints are at one height for everyone).
const NECK_Y = 1.524, // where the trunk closes on the neck for a build of 1,
  NECK_CLIMB = 0.06, //  and how much higher for each unit of breadth over 1
  NECK_R = 0.06, //      the neck's half-width there
  NECK_CLOSE = 0.05, //  the last ring's half-depth (and nearly its half-width), inside the neck (the head's, figure-head.js)
  TRAP_SLOPE = 0.4; //   metres down for each metre out (about 22 degrees)
const slopeX = (y, neckY) => NECK_R + (neckY - y) / TRAP_SLOPE; // how far out the slope reaches at a height

// The rings of a man of build 1, from the fork up to the pits of the arms: height, half-width, depth before the middle and
// behind it (metres), and whose girth the ring takes (0 the hips', 1 the waist's, 2 the chest's, or between two). A ring
// marked fine is left out of the far bodies.
const HIP = 0,
  WAIST = 1,
  CHEST = 2,
  FINE = true;
const ROWS = [
  [0.845, 0.035, 0.04, 0.045, HIP], // the fork, closed between the thighs
  [0.87, 0.14, 0.05, 0.085, HIP, FINE], // where the seat turns under: the thighs come out before and behind it
  [0.9, 0.166, 0.082, 0.118, HIP],
  [0.935, 0.174, 0.1, 0.126, HIP], // the hips at their widest, and the seat
  [0.975, 0.171, 0.105, 0.116, HIP, FINE],
  [1.01, 0.163, 0.105, 0.1, 0.5], // where the belt lies
  [1.05, 0.152, 0.101, 0.089, WAIST, FINE],
  [1.072, 0.147, 0.099, 0.086, WAIST, FINE],
  [1.095, 0.143, 0.098, 0.084, WAIST], // the waist, and the hollow of the back
  [1.145, 0.147, 0.1, 0.087, 1.3, FINE],
  [1.2, 0.158, 0.107, 0.097, 1.7], // the lowest ribs
  [1.255, 0.17, 0.118, 0.108, CHEST, FINE],
  [1.283, 0.175, 0.123, 0.112, CHEST, FINE], // the chest muscles' lower edge
  [1.31, 0.18, 0.128, 0.116, CHEST], // the chest at its deepest
];
/**
 * The shoulders: from the pits of the arms the surface goes out over the arms' joints, round the muscle that caps each (the
 * deltoid, a ball that the arm turns in, its top on the slope from the neck), and up that slope to the neck.
 */
const PIT = [0, 0.126, 0.12, 0.05, 1.36], // under the arms, where the trunk is as wide as the joints (inside the arms, so chest and back run on into the caps): depths as a row's, how far under the caps' middles, and the highest it lies
  CAP_FOOT = 0.02, //               how far below a cap's middle the arm under it is at its fullest
  CAP_UNDER = [0.024, 0.012], //     the ring that ends a cap: how far below its middle, and how far inside the arm (the arm comes out of it). 8 mm under its middle, the cap was a ball on a tube, its underside a fold that a high sun drew as a line
  CAP_OVER = 0.005, //              how far the cap stands off the arm it covers
  TUCK_IN = 0.01, //                how far inside the arm's surface the ring that ends a cap lies, before and behind
  TUCK_FROM = 0.4, //               how far inside the joint the ring that ends a cap begins to go in under it, of the cap's radius
  CAP_RINGS = [0.42, 0.74, 0.93], // the rings over a cap's middle, as shares of its radius
  YOKE = [0.25, 0.5, 0.75], //      the rings from a cap's top up the slope, as shares of the climb to the neck
  NECK_ROUND = [0.2, 0.13], //      how far under the neck the trunk begins to close on it, before (the chest slopes back to the collar bones) and behind
  ARM_SHARE = 0.5, //               how much of a cap goes with its arm when the arm is raised
  ARMHOLE = 0.25, //                how far inside the arm's joint a hard shell (a cuirass) ends, of the arm's half-width
  SIDES = [32, 24], //              how many sides the trunk's rings have, near (enough for the caps and the chest's swells to be round) and before the far bodies' halving. What lies on the trunk has as many, so that it stands off it evenly
  BELT_Y = 1.0, //                  the height where what is worn above the belt gives way to what is worn below
  ROLL = [0.045, 0.06], //          the radius the shoulders' top rolls over with, before and behind (metres)
  ROLL_FROM = [0.02, 0.06]; //      how far out from the neck the roll comes in (the neck's foot closes by itself)

// A build's girth past a stout man's grows at `rate` of the breadth: a giant's shoulders stand out past ribs and hips that
// widen more slowly, or he is a wider box.
const STOUT = 1.3,
  girthOf = (w, rate) => (w <= STOUT ? w : STOUT + rate * (w - STOUT));
const RIB_RATE = 0.6,
  HIP_RATE = 0.8;
// The form laid over the rings. Each swell is a bell: where it lies across (a share of the chest's or the hips' half-width, or
// metres), how wide, and between which heights.
const bell = (x, at, wide) => Math.exp(-((x - at) * (x - at)) / (wide * wide));
const SQUARE = [2, 2.5], // the section's power at the waist and at the chest: 2 an ellipse, more a rounder box (the ribs' cage)
  PEC = { deep: 0.012, at: 0.47, wide: 0.3, low: 1.275, full: 1.325, top: 1.45 }, // a chest muscle, its lower edge the firmer
  BREAST = { deep: 0.04, at: 0.44, wide: 0.26, y: 1.325, below: 0.045, above: 0.085 },
  STERNUM = { deep: 0.004, wide: 0.022 },
  BLADE = { deep: 0.011, at: 0.5, wide: 0.3, y: 1.375, tall: 0.075 },
  SPINE = { deep: 0.007, wide: 0.026, low: 1.0, top: 1.46 },
  SEAT = { deep: 0.012, at: 0.46, wide: 0.3, y: 0.925, below: 0.05, above: 0.085 },
  PAUNCH = {
    rate: 0.07,
    most: 0.03,
    from: 1.1,
    y: 1.06,
    tall: 0.14,
    sag: 0.25,
    spread: 2,
    waist: 3.2,
    hip: 1.6,
    chest: 1.55,
    deep: 2.1,
    upper: 3.8,
  }, // a heavy build's belly: metres for each unit of
  // breadth past `from`; a large one hangs lower and spreads taller (`sag`, `spread`), and on a rotund build (not pregnancy)
  // fills the waist, flanks and lower ribs roundly (`waist`, `hip`, `chest`, `deep`, `upper`) so it keeps its girth from the front and when seated
  // Cloth on a near body's trunk (the far bodies' is the trunk's own surface). It is held in by the belt and pouches over it,
  // gathered there into folds that die away up the ribs: where the folds begin (the belt's upper edge) and end, how many there
  // are round the trunk, how far the cloth pouches over the belt (of the folds' depth), how much of what stands off the body
  // the belt holds in between two folds, how much less it does so before the belly than at the sides, and how much darker
  // the folds' hollows are. Above that it hangs from what stands out furthest and
  // spans the hollows under it instead of lying in them: from the chest's muscles, a woman's breasts and the shoulder blades
  // down to the belt, across the waist from the ribs to the belt (SPAN: between these heights), and over the furrows of the
  // breastbone and the spine.
  GATHER = { low: 1.036, top: 1.325, n: 7, blouse: 0.7, held: 0.8, front: 0.38, shade: 0.55 },
  SPAN = [1.036, 1.3],
  CLOTH_TOP = 1.47, //  above this the cloth lies on the shoulders
  NEAR_ROWS = [1.038, 1.12, 1.172], // the rings a near trunk has besides, for its cloth's folds over the belt
  STEEP_STEP = 0.006, // how far apart the trunk's form is read to find its slope (metres), and the most a slope counts for
  STEEP_MOST = 1.6,
  TRUNK_SEED = 0x7a11c07,
  // How much darker a bare body is in its hollows, which no light picks out when it is in shade (the sun behind it): under the
  // chest's muscles, along the breastbone, at the pits of the arms, along the spine and under the shoulder blades
  HOLLOW = {
    chest: 0.26, // under the chest's muscles: at the ring of their lower edge, metres tall
    chestY: 1.283,
    chestTall: 0.02,
    sternum: 0.12,
    spine: 0.16,
    blade: 0.14, // under the shoulder blades, metres tall
    bladeTall: 0.03,
    pit: 0.22, // in the crease inside each arm under its cap: metres across and tall
    pitWide: 0.025,
    pitTall: 0.04,
  },
  CLOTHED = 0.75, // how much of the muscles' relief shows through what is worn,
  BARE = 1.8; //    and how much a bare body shows: at 1 its chest, blades and spine were a centimetre deep and did not show

// A look's trunk: its build, and what is worn on it (`gather` is how deep it folds over the belt, in metres, and `span` how
// much of the body's hollows it spans, 0 to 1; `seed` the person's own, for the folds). `sx` is where the arms' joints are, and
// `arm` the arm's half-width and half-depth at the shoulder (figure-arms.js), which the shoulders' caps cover; `lod` is the
// body's level of detail (0 the near one).
const _bones = [0, 0, 0];
// A starved body (`gaunt`, 0 to 1): the waist and belly drawn in under the ribs, the hips narrower, and the bones standing
// out under the skin: breastbone, spine and shoulder blades in deeper relief, a hollow under the ribs.
const STARVED = { waist: 0.26, hip: 0.1, chest: 0.06, relief: 1.6, wasted: 0.75, hollow: 0.03, hollowY: 1.08, hollowTall: 0.08 },
  // the ribs of a starved body standing out on its front and flanks: between `from` and `to`, one every `step` metres, their
  // grooves `deep` into the side and `shade` darker; a near body has rings at each rib and each groove to show them. The hollows
  // over the collar bones are `collar` darker at `collarY` under the neck's foot.
  RIBS = { from: 1.12, to: 1.35, step: 0.028, deep: 0.008, shade: 0.34, collar: 0.4, collarY: 0.03, collarTall: 0.018 },
  ribGroove = y =>
    y < RIBS.from || y > RIBS.to
      ? 0
      : ((1 - Math.cos((2 * Math.PI * (y - RIBS.from)) / RIBS.step)) / 2) *
        sstep(RIBS.from, RIBS.from + 0.03, y) *
        sstep(RIBS.to, RIBS.to - 0.04, y);
/**
 * The trunk of a body of one make: its rings from the hips to the neck, how broad and how deep it is at each height, and where the
 * arms and the legs join it. Everything worn asks it for its outline.
 *
 * @param {object} look
 * @param {number} look.w How broadly the person is built, 1 for most.
 * @param {0 | 1} look.fem 0 for a man's body, 1 for a woman's.
 * @param {boolean} [look.bare] Whether the trunk is bare.
 * @param {number} [look.belly] How far the belly stands out; from the build when left out.
 * @param {number} [look.gaunt=0] How starved they are, 0 to 1.
 * @param {number} [look.gather=0] How far the cloth over it is gathered.
 * @param {number} [look.span=0] How broad its folds are.
 * @param {number} [look.seed=0] Which folds.
 * @param {number} sx How far from the middle the shoulders' joints are.
 * @param {[number, number]} shoulder Half the width and half the depth of the arm there (`shoulderOf`).
 * @param {number} lod The level of detail, 0 the finest.
 * @returns {object} The trunk.
 */
function trunkOf({ w, fem, bare, belly, gaunt = 0, gather = 0, span = 0, seed = 0 }, sx, [armR, armDeep], lod) {
  const shoulderBreadth = (fem ? 0.9 : 1) * w,
    paunch = belly ?? Math.min(PAUNCH.most, PAUNCH.rate * Math.max(0, w - PAUNCH.from)),
    corpulence = !fem ? Math.max(0, paunch - PAUNCH.most) : 0, // rotund non-pregnant girth fills out waist, flanks and lower ribs
    depth = 0.4 + 0.6 * w + corpulence * PAUNCH.deep, // how deep the trunk is, front to back, for its breadth: a broad or rotund build is deep too, not a board
    neckY = NECK_Y + NECK_CLIMB * Math.max(0, shoulderBreadth - 1),
    girth = [
      (girthOf(w, HIP_RATE) * (fem ? 1.07 : 1) + corpulence * PAUNCH.hip) * (1 - STARVED.hip * gaunt),
      (girthOf(w, RIB_RATE) * (fem ? 0.86 : 1) + corpulence * PAUNCH.waist) * (1 - STARVED.waist * gaunt),
      ((fem ? 0.9 : 1) * girthOf(w, RIB_RATE) + corpulence * PAUNCH.chest) * (1 - STARVED.chest * gaunt),
    ],
    muscle = (bare ? BARE : CLOTHED) * (1 - STARVED.wasted * gaunt), // the chest's muscle wasted,
    skeleton = (bare ? BARE : CLOTHED) * (1 + STARVED.relief * gaunt), // and the bones under it standing out
    paunchY = PAUNCH.y - PAUNCH.sag * paunch,
    paunchTall = PAUNCH.tall * (1 + PAUNCH.spread * paunch),
    paunchTallUp = paunchTall * (1 + PAUNCH.upper * corpulence),
    capR = armR + CAP_OVER,
    capTop = neckY - (sx - NECK_R) * TRAP_SLOPE, // the caps' tops are on the slope where it passes over the joints,
    capY = capTop - capR, //                        so a thick arm's cap hangs lower about its joint
    capDeep = armDeep + CAP_OVER, //                a cap's half-depth, before and behind its arm,
    tuckDeep = (armDeep - TUCK_IN) / capDeep, //     and the share of it the ring that ends the cap keeps, just inside the arm
    pitY = Math.min(PIT[4], capY - PIT[3]),
    chestZ = [PIT[1] * depth, PIT[2] * depth], // the trunk's depth under the arms, before and behind
    // how far out the shoulder reaches at a height: down the slope from the neck to the cap's top, then round the cap
    reachAt = y => (y > capTop ? slopeX(y, neckY) : sx + Math.sqrt(Math.max(0, capR * capR - (y - capY) * (y - capY))));
  const girthAt = g => (g <= WAIST ? lerp(girth[HIP], girth[WAIST], g) : lerp(girth[WAIST], girth[CHEST], g - WAIST));
  // every ring as [height, half-width, depth before, depth behind, fine]
  const rows = ROWS.map(([y, rx, zf, zb, g, fine]) => [y, rx * girthAt(g), zf * depth, zb * depth, !!fine]),
    // the trunk keeps its depth up to the collar bones, and closes on the neck only in the last hand's breadth
    deep = (y, side) => {
      const f = clamp((neckY - y) / NECK_ROUND[side], 0, 1);
      return lerp(NECK_CLOSE, chestZ[side], 1 - (1 - f) * (1 - f));
    },
    yoke = (y, fine) => rows.push([y, reachAt(y), deep(y, 0), deep(y, 1), fine]);
  if (!lod && !bare)
    for (const y of NEAR_ROWS) {
      const i = rows.findIndex(r => r[0] > y),
        a = rows[i - 1],
        b = rows[i],
        t = (y - a[0]) / (b[0] - a[0]);
      rows.splice(i, 0, [y, lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t), true]); // on the line between its neighbours: the form is the same
    }
  rows.push([pitY, sx, PIT[1] * depth, PIT[2] * depth, false]);
  rows.push([capY - CAP_UNDER[0], sx + capR, deep(capY, 0), deep(capY, 1), true, (armR - CAP_UNDER[1]) / capR]); // the cap's own ring, drawn in under it
  yoke(capY, false);
  CAP_RINGS.forEach((t, i) => yoke(capY + t * capR, i !== 1));
  yoke(capTop, false);
  YOKE.forEach((t, i) => yoke(lerp(capTop, neckY, t), i !== 1));
  rows.push([neckY, NECK_CLOSE + 0.002, NECK_CLOSE, NECK_CLOSE, false]);
  if (!lod && gaunt > 0)
    for (let y = RIBS.from; y <= RIBS.to + 1e-6; y += RIBS.step / 2) {
      const i = rows.findIndex(r => r[0] > y),
        a = rows[i - 1],
        b = rows[i];
      // between two of the trunk's plain rings only (not into a shoulder's cap)
      if (i < 1 || a[5] || b[5] || y - a[0] < 0.004 || b[0] - y < 0.004) continue;
      const t = (y - a[0]) / (b[0] - a[0]);
      rows.splice(i, 0, [y, lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t), true]); // a rib or the groove under it
    }
  // the trunk's half-width and depths at a height, between its rings
  const at = y => {
    let i = 1;
    while (i < rows.length - 1 && rows[i][0] < y) i++;
    const a = rows[i - 1],
      b = rows[i],
      t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
    return { rx: lerp(a[1], b[1], t), zf: lerp(a[2], b[2], t), zb: lerp(a[3], b[3], t) };
  };
  // A ring round the trunk at a height, at a girth k of the trunk's own (what is worn lies at a girth over 1).
  const ring = (y, k, colour, { rx, zf, zb } = at(y)) => [y, rx * k, ((zf + zb) / 2) * k, 0, ((zf - zb) / 2) * k, colour, 0];
  // The trunk's own rings between two heights at a girth k, coloured by `colour(y)`.
  const rings = (k, colour, from = 0, to = 9) =>
    rows
      .filter(r => r[0] >= from && r[0] <= to)
      .map(([y, rx, zf, zb, fine, tuck]) => {
        const one = ring(y, k, colour(y), { rx, zf, zb });
        if (fine) one.fine = true;
        if (tuck) one.tuck = tuck;
        return one;
      });
  // What a near body's cloth stands out of the trunk's own surface by at a height and an angle round it (metres: the relief its
  // loft is given, figure-sculpt.js), and how much of a fold's hollow is there (0 to 1, for its shade).
  const cloth = !lod && !bare && (gather > 0 || span > 0),
    rand = mulberry32(seed ^ TRUNK_SEED),
    pipe = pipes(GATHER.n + Math.round(rand() * 2 - 1), rand), // a fold's rise (1) and hollow (0) round the trunk
    // Cloth pulled up to either shoulder fans out from the belt. Shade and relief follow the same fold.
    foldAt = (y, a) => pipe(a + (y - GATHER.low) * Math.sin(2 * a)),
    gathered = y => {
      if (!cloth || y <= GATHER.low || y >= GATHER.top) return 0;
      const t = (y - GATHER.low) / (GATHER.top - GATHER.low);
      return 6.75 * t * (1 - t) * (1 - t); // fullest a third of the way up: the cloth hangs over the belt
    },
    // how much the belt's hold tells at a height and an angle: wholly at the belt, not at all where the folds end, and less
    // before the belly, whose cloth is drawn smoother than the sides' and the back's
    heldAt = (y, a) => {
      if (!cloth || y <= GATHER.low || y >= GATHER.top) return 0;
      const front = Math.max(0, Math.sin(a));
      return (1 - (y - GATHER.low) / (GATHER.top - GATHER.low)) * (1 - GATHER.front * front * front);
    },
    hung = (y, peak, own) => Math.max(0, (y - SPAN[0]) / (peak - SPAN[0]) - own); // cloth hanging straight from a swell's fullest down to the belt, past the swell's own fall
  let low = null,
    high = null;
  const relief = (y, a) => {
    if (y <= SPAN[0] || y >= CLOTH_TOP) return 0;
    const cos = Math.cos(a),
      sin = Math.sin(a),
      here = at(y),
      x = Math.abs(cos) * here.rx,
      u = x / chestX;
    let out = 0;
    if (y < SPAN[1]) {
      // across the waist: the line from the ribs to the belt, where the body falls inside it
      low ||= at(SPAN[0]);
      high ||= at(SPAN[1]);
      const t = (y - SPAN[0]) / (SPAN[1] - SPAN[0]),
        side = sin > 0 ? 'zf' : 'zb';
      out +=
        span *
        (Math.max(0, lerp(low.rx, high.rx, t) - here.rx) * cos * cos +
          Math.max(0, lerp(low[side], high[side], t) - here[side]) * sin * sin);
    }
    if (sin > 0) {
      if (fem) {
        const full = BREAST.deep * depth * bell(Math.max(u, BREAST.at), BREAST.at, BREAST.wide), // across from one breast to the other
          own = bell(y, BREAST.y, y < BREAST.y ? BREAST.below : BREAST.above);
        out +=
          span *
          sin *
          (full * (y < BREAST.y ? Math.max(own, (y - SPAN[0]) / (BREAST.y - SPAN[0])) : own) -
            BREAST.deep * depth * bell(u, BREAST.at, BREAST.wide) * own);
      } else {
        const band = sstep(PEC.low, PEC.full, y) * sstep(PEC.top, PEC.full, y);
        out +=
          span *
          sin *
          muscle *
          (PEC.deep * depth * bell(u, PEC.at, PEC.wide) * (y < PEC.full ? hung(y, PEC.full, sstep(PEC.low, PEC.full, y)) : 0) +
            STERNUM.deep * bell(x, 0, STERNUM.wide) * band);
      }
    } else {
      const furrow = sstep(SPINE.low, SPINE.low + 0.08, y) * sstep(SPINE.top, SPINE.top - 0.06, y);
      out -=
        span *
        sin *
        muscle *
        (BLADE.deep * depth * bell(u, BLADE.at, BLADE.wide) * (y < BLADE.y ? hung(y, BLADE.y, bell(y, BLADE.y, BLADE.tall)) : 0) +
          SPINE.deep * bell(x, 0, SPINE.wide) * furrow);
    }
    const held = heldAt(y, a);
    if (held) {
      // over the belt the cloth pouches, and the belt draws it into folds: between two it is held in to the body, and what it
      // takes up there stands out in the folds
      const fold = foldAt(y, a),
        share = gathered(y);
      out = (out + gather * share * GATHER.blouse) * (1 - GATHER.held * held * (1 - fold)) + gather * share * held * fold;
    }
    return out;
  };
  // Lays a ring's point at girth k over the form: the section squared towards the chest, then the swells before and behind.
  const chestX = 0.18 * girth[CHEST], // the chest's and the hips' half-widths, which the swells are placed by
    hipX = 0.174 * girth[HIP];
  // How much of its depth the shoulders keep at a point `x` out and at height y: the surface rolls over the slope from the neck
  // to the cap, round a quarter circle under it, where the rings kept their whole depth up to the slope and the shoulders' top
  // was a hard edge, square as a coat hanger. The neck's foot (deep) and the caps' round are their own.
  const rollAt = (x, y, behind) => {
    const under = neckY - (Math.min(x, sx) - NECK_R) * TRAP_SLOPE - y,
      f = clamp(under / ROLL[behind ? 1 : 0], 0, 1);
    return lerp(1, Math.sqrt(1 - (1 - f) * (1 - f)), sstep(NECK_R + ROLL_FROM[0], NECK_R + ROLL_FROM[1], x));
  };
  const lay = k => (point, a, ring) => {
    const y = point[1],
      cos = Math.cos(a),
      sin = Math.sin(a),
      power = lerp(SQUARE[0], SQUARE[1], sstep(1.1, 1.3, y) * sstep(pitY + 0.01, pitY - 0.05, y)),
      square = power > 2.001 ? Math.pow(Math.pow(Math.abs(cos), power) + Math.pow(Math.abs(sin), power), -1 / power) : 1;
    point[0] *= square;
    point[2] = ring[4] + (point[2] - ring[4]) * square;
    const x = Math.abs(point[0]) / k,
      u = x / chestX;
    if (y > pitY) point[2] = ring[4] + (point[2] - ring[4]) * rollAt(x, y, sin < 0);
    const capHalf = y > pitY ? ring[1] / k - sx : 0; // how far a ring of the shoulders reaches past the arm's joint
    if (capHalf > 0 && x > sx - capHalf) {
      // a cap is round about its arm: from the arm's inner side out, the trunk's own round gives way to the cap's
      const round = ((capDeep * capHalf) / capR) * Math.sqrt(Math.max(0, 1 - ((x - sx) / capHalf) ** 2)) * k,
        over = sstep(sx - capHalf, sx, x);
      point[2] = lerp(point[2], sin < 0 ? -round : round, over);
      if (ring.tuck) {
        // the ring that ends a cap goes in under it: its round is drawn in toward the arm's middle, inside the arm. Only
        // where the arm covers it: drawn in from the cap's whole inner side, it stepped in 2 cm across the upper chest, a
        // ledge that showed from the front as a line from shoulder to shoulder
        point[2] *= lerp(1, tuckDeep, sstep(sx - TUCK_FROM * capR, sx, x)); // in depth only onto the arm, or the cap's round stood over it as a ledge
        if (x > sx) point[0] = (point[0] < 0 ? -1 : 1) * (sx + (x - sx) * ring.tuck) * k;
      }
    }
    if (sin > 0) {
      const chest = fem
        ? BREAST.deep * depth * bell(u, BREAST.at, BREAST.wide) * bell(y, BREAST.y, y < BREAST.y ? BREAST.below : BREAST.above)
        : muscle * PEC.deep * depth * bell(u, PEC.at, PEC.wide) * sstep(PEC.low, PEC.full, y) * sstep(PEC.top, PEC.full + 0.03, y) -
          skeleton * STERNUM.deep * bell(x, 0, STERNUM.wide) * sstep(PEC.low, PEC.full, y) * sstep(PEC.top, PEC.full, y);
      const hollow = gaunt * STARVED.hollow * bell(u, 0, 0.8) * bell(y, STARVED.hollowY, STARVED.hollowTall);
      point[2] += (chest + paunch * bell(u, 0, 0.75) * bell(y, paunchY, y > paunchY ? paunchTallUp : paunchTall) - hollow) * sin * k;
    } else if (sin < 0) {
      const high = sstep(SPINE.low, SPINE.low + 0.08, y) * sstep(SPINE.top, SPINE.top - 0.06, y),
        out =
          skeleton *
            (BLADE.deep * depth * bell(u, BLADE.at, BLADE.wide) * bell(y, BLADE.y, BLADE.tall) -
              SPINE.deep * bell(x, 0, SPINE.wide) * high) +
          SEAT.deep * depth * (fem ? 1.3 : 1) * bell(x / hipX, SEAT.at, SEAT.wide) * bell(y, SEAT.y, y < SEAT.y ? SEAT.below : SEAT.above);
      point[2] += out * sin * k;
    }
    if (gaunt > 0) {
      // a starved body's ribs: the grooves between them drawn in on its front and flanks, not over the breastbone
      const groove = ribGroove(y) * sstep(-0.5, 0.3, sin) * (1 - bell(x, 0, 0.035));
      if (groove > 0) {
        const f = 1 - (gaunt * RIBS.deep * groove) / 0.14;
        point[0] *= f;
        point[2] = ring[4] + (point[2] - ring[4]) * f;
      }
    }
  };
  // How bright the surface is at a ring's point (figure-sculpt.js, o.tint): cloth darker in the hollows between its folds, a bare body
  // in its own.
  const shade = (p, a, r) => {
    const share = gathered(r[0]);
    return (
      (share ? 1 - GATHER.shade * Math.min(1, 1.5 * share) * heldAt(r[0], a) * (1 - foldAt(r[0], a)) : 1) *
      (bare && p[1] > BELT_Y ? 1 - hollow(p, a) : 1)
    );
  };
  const hollow = (p, a) => {
    const y = p[1],
      x = Math.abs(p[0]),
      u = x / chestX,
      pit = HOLLOW.pit * bell(x, sx - armR, HOLLOW.pitWide) * bell(y, pitY, HOLLOW.pitTall), // in the crease inside the arm, under the cap
      // a starved body's grooves between the ribs, and the hollows over its collar bones
      starved = gaunt
        ? gaunt *
          (RIBS.shade * ribGroove(y) * sstep(-0.5, 0.3, Math.sin(a)) * (1 - bell(x, 0, 0.035)) +
            RIBS.collar * Math.max(0, Math.sin(a)) * bell(u, 0.55, 0.35) * bell(y, neckY - RIBS.collarY, RIBS.collarTall))
        : 0;
    if (Math.sin(a) > 0) {
      const band = sstep(PEC.low, PEC.full, y) * sstep(PEC.top, PEC.full, y);
      return (
        starved +
        pit +
        (fem ? 0 : HOLLOW.chest * bell(u, PEC.at, PEC.wide) * bell(y, HOLLOW.chestY, HOLLOW.chestTall)) +
        HOLLOW.sternum * bell(x, 0, STERNUM.wide * 1.3) * band
      );
    }
    const high = sstep(SPINE.low, SPINE.low + 0.08, y) * sstep(SPINE.top, SPINE.top - 0.06, y);
    return (
      starved +
      pit +
      HOLLOW.spine * bell(x, 0, SPINE.wide) * high +
      HOLLOW.blade * bell(u, BLADE.at, BLADE.wide) * bell(y, BLADE.y - BLADE.tall, HOLLOW.bladeTall)
    );
  };
  // The bones of a point of a ring at angle a (figure-sculpt.js, o.sk): the shoulders' caps go part of the way with their arms, the
  // ring that ends one (inside the arm) as far as the cap: left with the trunk, the arm hanging out from its joint cut through
  // the cap's underside in a ragged line; carried wholly with a raised arm, it drew the trunk up into it like a funnel.
  const bones = (y, a, r) => {
    const x = Math.cos(a) * r[1],
      out = Math.abs(x);
    _bones[0] = x < 0 ? ARM_L : ARM_R;
    _bones[2] =
      ARM_SHARE *
      (r.tuck
        ? sstep(sx - TUCK_FROM * capR, sx, out)
        : sstep(sx - 0.5 * armR, sx + 0.4 * armR, out) * sstep(capY - CAP_UNDER[0] - 0.01, capY, y));
    return _bones;
  };
  // How far before the middle (side 1) or behind it (side -1) the surface at girth k lies at a height, on the body's middle line
  // or `x` to one side of it.
  const own = lay(1),
    reach = (y, side, k = 1, x = 0) => {
      const { rx, zf, zb } = at(y),
        a = Math.acos(clamp(x / rx, -1, 1)) * side,
        p = [x, y, (zf - zb) / 2 + (Math.sin(a) * (zf + zb)) / 2];
      own(p, a, [y, rx, (zf + zb) / 2, 0, (zf - zb) / 2]);
      return p[2] * side * k + (cloth ? relief(y, a) * steep(y, side, x) : 0);
    },
    // how much further out, straight before or behind, a surface lies that stands a metre off the trunk's along its normal:
    // more where the trunk slopes (under a breast, over a paunch)
    form = (y, side, x) => {
      const { rx, zf, zb } = at(y),
        a = Math.acos(clamp(x / rx, -1, 1)) * side,
        p = [x, y, (zf - zb) / 2 + (Math.sin(a) * (zf + zb)) / 2];
      own(p, a, [y, rx, (zf + zb) / 2, 0, (zf - zb) / 2]);
      return p[2];
    },
    steep = (y, side, x) =>
      Math.min(
        STEEP_MOST,
        Math.hypot(
          1,
          (form(y + STEEP_STEP, side, x) - form(y - STEEP_STEP, side, x)) / (2 * STEEP_STEP),
          (form(y, side, x + STEEP_STEP) - form(y, side, x - STEEP_STEP)) / (2 * STEEP_STEP),
        ),
      );
  return {
    sw: shoulderBreadth,
    depth,
    neckY,
    sides: SIDES[lod ? 1 : 0],
    hipGirth: girth[HIP],
    hipX,
    capY, //                     the caps' middles, where the shoulders are widest,
    capR, //                     their radius,
    capDeep, //                  their half-depth,
    capFoot: capY - CAP_FOOT, // where the arm under a cap is at its fullest,
    capTop, //                   and the cap's top
    armhole: sx - ARMHOLE * armR, // how far out a hard shell (a cuirass) reaches before the shoulder comes out of it
    ring,
    rings,
    lay,
    relief: cloth ? relief : undefined,
    crease: cloth ? (y, a) => Math.min(1, 1.5 * gathered(y)) * heldAt(y, a) : undefined, // how gathered the cloth is: by the belt, into its folds
    shade,
    bones,
    at,
    reach,
    belly: y => paunch * bell(y, paunchY, paunchTall), // how far a paunch, or a child carried, stands out before the middle at height y
  };
}

export { ARM_SHARE, BELT_Y, trunkOf };
