/**
 * A square rig as parts: a mast with its top and topmast, its yards with their sails and running rigging (braces, lifts, sheets) brought down to the
 * rail, its shrouds set up with deadeyes, the fife rail at its foot, its stays, and a bowsprit. A lateen's are in ship-lateen.js. A mast may stand
 * on a hull or by itself ashore, as a flagstaff or a crane's: its ropes then come down to the ground about it.
 *
 * ```js
 * const pole = new GeometryBuilder();
 * const flagstaff = mast(pole, { high: 10, yards: [[0.86, 7, 6]] }); // ashore; aboard it stands on the `deck` of a hull
 * yard(pole, { at: flagstaff.yards[0].at, fits: flagstaff.yards[0], sail: 0x9c3b2a });
 * shrouds(pole, { at: flagstaff.head.at, fits: flagstaff.head });
 * ```
 *
 * @level part
 * @need a mast, a sail or a ship's rigging, aboard or ashore
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { clamp } from '../../math/numbers/scalar.js';
import { mixed } from '../../math/numbers/vectors.js';
import { definePart, needed } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes, stick } from '../builder/primitives.js';
import { headKnee } from './ship-head.js';
import { TAR } from './ship-planking.js';
import { createFurledSails } from './ship-furled.js';
import { block, hangRope } from './ship-ropes.js';
import { CLEW_GIVE, HANG, HEMP, createShipSails, sparOf } from './ship-sails.js';
import { mastPole, yardSpar } from './ship-spars.js';
import { BRACED, SLACK, TAUT, createStandingRig, railPoint, stemHead } from './ship-standing.js';
import { yardTrim } from './ship-trim.js';
import { aboard, canvasOf, canvasTag, jointAboard, shipOrGround, shipUnder } from './ship-vessel.js';

const BLOCK = 0.2, // metres: the length of the block a brace or a sheet runs through
  TALL = 13, // metres from which a mast is made of two, a topmast over a top
  LOWER = 0.62; // the share of a tall mast's height that its lower mast is

/**
 * A mast as its joints carry it: `z` where it is stepped along her (bow to -z), `height`, `rig` ('square' or 'lateen'), its `yards`
 * ([[share of its height, half its breadth, drop of its sail], ...] from the lowest) or its lateen `yard` ([length, share of the mast's height it is slung
 * at, radians it rises aft]), and `broken` where all over a break is built apart.
 * @typedef {{ z: number, height: number, rig: string, yards?: number[][], yard?: number[], broken?: boolean }} Stepped
 */

/**
 * The mast a part hangs on.
 *
 * @param {{ fits: object | null }} own What the part was told.
 * @param {string} words Which part stands where.
 * @returns {{ mast: Stepped, vessel: import('./ship-vessel.js').Vessel }} It, and the ship it stands in.
 */
export const mastUnder = ({ fits }, words) => ({ mast: needed(fits, 'mast', words).mast, vessel: fits.ship });

const woodOf = (own, vessel) => (own.wood === null ? sparOf(vessel) : C(own.wood)),
  isTall = mast => mast.height > TALL,
  topOf = ({ lines }, mast) => lines.deck(mast.z) + mast.height * (isTall(mast) ? LOWER : 0.92),
  // what stands over a break in a mast is built into builders of its own, and its stays and shrouds, which let go, into others
  upperOf = (parts, mast) => (mast.broken ? parts.split : parts),
  staysOf = (parts, mast) => (mast.broken ? parts.split.stays : parts.rig),
  thickOf = mast => clamp(mast.height / 40, 0.16, 0.62);

/**
 * A square-rigged mast, `ahead` of the ship's middle and `high` over her deck there; one of over 13 m is a lower mast with a topmast before its
 * head and a top between the two. `yards` are those it is to carry, from the lowest: `[share of its height, wide, drop of the sail under it]`; each is
 * a joint for a `yard`. `breaks` is the height over the deck at which it is broken: all over that goes into `into.split`.
 * Joints: `head`, `foot` and `yards`.
 */
export const mast = definePart(
  'mast',
  { ahead: [0, -200, 200, 'm'], high: [10, 1, 80, 'm'], yards: [[]], breaks: [null, 0, 80, 'm'], wood: [null] },
  (into, own) => {
    const vessel = shipOrGround(own, own.high * 0.6),
      stepped = {
        z: -own.ahead,
        height: own.high,
        rig: 'square',
        yards: own.yards.map(([up, wide, drop]) => [up, wide / 2, drop]),
        ...(own.breaks !== null && { broken: true }),
      },
      { z, height } = stepped,
      y0 = vessel.lines.deck(z),
      { far } = vessel;
    aboard(into, vessel, parts => {
      const upper = upperOf(parts, stepped),
        tall = isTall(stepped),
        wood = woodOf(own, vessel),
        thick = thickOf(stepped),
        lowerHeight = tall ? height * LOWER : height,
        lowerTop = y0 + lowerHeight,
        thin = thick * (tall ? 0.8 : 0.5);
      if (stepped.broken) {
        const cut = y0 + clamp(own.breaks, 0.05, lowerHeight - 0.05);
        upper.pivot = [0, cut, z];
        mastPole({ spar: parts.spar }, { z, heights: [y0 - 1, cut], breadths: [thick, thick], wood, far });
        mastPole(upper, { z, heights: [cut, lowerTop], breadths: [thick, thin], wood, far });
      } else mastPole(upper, { z, heights: [y0 - 1, lowerTop], breadths: [thick, thin], wood, far });
      if (!tall) return;
      const topY = topOf(vessel, stepped),
        { spar } = upper;
      // the topmast, stepped before the head
      mastPole(
        { spar },
        {
          z: z - thick * 0.42,
          heights: [topY - 0.6, y0 + height],
          breadths: [thick * 0.58, thick * 0.3],
          wood: dim(wood, 0.9),
          far,
        },
      );
      spar.box(0, topY, z, 2.1, 0.09, 1.7, dim(wood, 0.8)); // the top
    });
    const joint = (y, more) => jointAboard(vessel, [0, y, z], { mast: stepped, ...more });
    return {
      foot: joint(y0),
      head: joint(y0 + height),
      yards: stepped.yards.map(([up, half], tier) => joint(y0 + height * up, { tier, wide: half * 2 })),
    };
  },
);

/**
 * A yard across a square-rigged mast, on one of its `yards` or on each, with the sail under it, its halyard, lifts, braces and sheets. The mast says how
 * wide it is and how deep its sail. `sail` is the colour of its canvas (the ship's where it says none), `bare` a yard without any. How it is
 * worked is said of the whole ship at once: `brace`, the radians her yards are braced round for the wind (`braceFor`, ship-trim.js); `furled`, whether her sails are gathered
 * up; `rags`, sails that have rotted where they hung.
 */
export const yard = definePart(
  'yard',
  { sail: [null], bare: [false], brace: [null, -1.6, 1.6], furled: [null], rags: [false], wood: [null] },
  (into, own) => {
    const { mast: carrier, vessel } = mastUnder(own, 'a yard hangs on the "yards" of a mast'),
      { tier } = own.fits,
      [up, halfWidth, drop] = carrier.yards[tier],
      under = carrier.yards[tier - 1],
      { lines, far } = vessel,
      trim = { brace: own.brace ?? undefined, rags: own.rags },
      wood = woodOf(own, vessel),
      thick = thickOf(carrier),
      y = lines.deck(carrier.z) + carrier.height * up,
      ahead = thick * 0.7,
      { way, place } = yardTrim(trim, carrier, tier);
    aboard(into, vessel, parts => {
      const upper = upperOf(parts, carrier),
        canvas = canvasOf(upper, own.furled),
        tagged = canvasTag(parts, vessel);
      yardSpar(upper.spar, place(-halfWidth - 0.35, y, ahead), place(halfWidth + 0.35, y, ahead), {
        thick: clamp(halfWidth / 30, 0.07, 0.22),
        wood,
        far,
      });
      // a sail over another is sheeted to that one's yardarms; the lowest, to the deck
      const fall = under ? Math.max(drop, carrier.height * (up - under[0]) - 0.45) : drop,
        foot = under ? under[1] * 0.92 : halfWidth * 0.97,
        tag = give => tagged(give, way),
        tone = C(own.sail ?? vessel.sail),
        seed = Math.round(carrier.z * 3) + tier;
      if (own.rags && !own.bare)
        createFurledSails(vessel).tornSail(canvas.torn, {
          head: u => place((u * 2 - 1) * (halfWidth - 0.2), y - 0.1, ahead + 0.1),
          lee: [Math.sin(way), -Math.cos(way)],
          breadth: halfWidth * 2 - 0.4,
          drop,
          tone,
          seed,
          far,
          tagOf: tagged,
        });
      else if (!own.bare) {
        createShipSails(vessel).squareSail(canvas.set, { place, tag, y: y - 0.12, ahead, halfWidth, foot, drop: fall, tone, seed, far });
        createFurledSails(vessel).furledSquare({ ...upper, furl: canvas.furl }, { place, y, ahead, halfWidth, tone: dim(tone, 0.92), far });
      }
      if (far) return;
      yardRopes(upper, vessel, carrier, { n: tier, y, ahead, halfWidth, thick, place, stays: staysOf(parts, carrier) });
      if (!own.rags && !own.bare)
        sheets({ set: canvas.set, spar: upper.spar }, vessel, carrier, {
          trim,
          place,
          tag,
          under,
          ahead,
          clew: [foot, y - 0.12 - fall, ahead + HANG],
        });
    });
    return {};
  },
);

// The ropes of a yard, whatever its sail does: the tie that carries it, over the mast and down behind it to its pin; from each
// yardarm a lift to the mast over it and a brace through a block on its pendant to the rail; and the foot-rope her topmen stand on.
function yardRopes({ spar, rig }, vessel, mast, { n, y, ahead, halfWidth, thick, place, stays }) {
  const { lines } = vessel,
    y0 = lines.deck(mast.z),
    wood = dim(sparOf(vessel), 0.6),
    over = Math.min(y0 + mast.height - 0.15, y + mast.height * 0.12 + 0.3),
    halyard = [0.12, over, mast.z + thick * 0.45],
    fall = [0.2 + n * 0.12, y0 + 0.86, mast.z + 0.55]; // to the fife rail at her mast's foot (pinRail)
  hangRope(rig, [0, y + thick * 0.5, mast.z - thick * 0.5], halyard, { radius: 0.022, colour: HEMP, slack: 0 });
  hangRope(stays, halyard, fall, { radius: 0.014, colour: HEMP, slack: SLACK });
  block(spar, mixed(halyard, fall, 0.1), fall, BLOCK * 1.3, wood);
  for (const side of [-1, 1]) {
    const arm = place(side * (halfWidth + 0.25), y, ahead),
      rail = railPoint(lines, side, mast.z + Math.max(3, mast.height * 0.25)),
      lift = [0, Math.min(y0 + mast.height - 0.1, y + mast.height * 0.12), mast.z];
    hangRope(stays, arm, rail, { radius: 0.014, colour: HEMP, slack: BRACED });
    block(spar, mixed(arm, rail, 0.06), rail, BLOCK, wood);
    const end = place(side * halfWidth, y, ahead);
    hangRope(rig, end, lift, { radius: 0.012, colour: HEMP, slack: TAUT });
    block(spar, mixed(lift, end, 0.05), end, BLOCK, wood);
    if (halfWidth <= 3.5) continue;
    // in bights under the yard from stirrup to stirrup
    for (const [a, b] of [
      [0.04, 0.5],
      [0.5, 0.97],
    ])
      hangRope(
        rig,
        place(side * halfWidth * a, y - (a > 0.4 ? 0.62 : 0.3), ahead - 0.12),
        place(side * halfWidth * b, y - (b < 0.9 ? 0.62 : 0.06), ahead - 0.12),
        { radius: 0.011, colour: TAR, slack: 0.06 },
      );
  }
}

// What holds a set sail's two clews, seen while she sails and moving with them: over another sail, a sheet to that one's yardarm; the
// lowest, a sheet through a block to the rail abaft and a tack forward.
function sheets({ set, spar }, vessel, mast, { trim, place, tag, under, ahead, clew: [foot, y, out] }) {
  const { lines } = vessel,
    wood = dim(sparOf(vessel), 0.6),
    y0 = lines.deck(mast.z);
  for (const side of [-1, 1]) {
    const clew = place(side * foot, y, out),
      held = { radius: 0.018, colour: HEMP, tag: share => tag(CLEW_GIVE * (1 - share)) }; // it goes with the clew, and is fast at its other end
    if (under) {
      const below = yardTrim(trim, mast, mast.yards.indexOf(under)).place(side * under[1], y0 + mast.height * under[0] + 0.1, ahead);
      hangRope(set, clew, below, { ...held, slack: 0 });
      continue;
    }
    const sheet = railPoint(lines, side, mast.z + Math.max(1.4, mast.height * 0.13)),
      tack = railPoint(lines, side, mast.z - Math.max(1.6, mast.height * 0.16));
    hangRope(set, clew, sheet, { ...held, slack: BRACED });
    hangRope(set, clew, tack, { ...held, slack: BRACED });
    block(spar, sheet, clew, BLOCK, wood);
    block(spar, tack, clew, BLOCK, wood);
  }
}

/** What a topman stands on: the trestle-trees under the top of a tall mast, with a crow's nest on it (`nest`), and the topmast's own shrouds over it. */
export const mastTop = definePart('mastTop', { nest: [false], wood: [null] }, (into, own) => {
  const { mast: carrier, vessel } = mastUnder(own, 'a top stands on the "head" of a mast');
  if (vessel.far || !isTall(carrier)) return {};
  aboard(into, vessel, parts => {
    const { spar, rig } = upperOf(parts, carrier),
      { z, height } = carrier,
      wood = woodOf(own, vessel),
      topY = topOf(vessel, carrier);
    for (const s of [-1, 1]) spar.box(s * 0.5, topY - 0.3, z, 0.12, 0.3, 1.5, dim(wood, 0.7)); // the trestle-trees under the top
    if (own.nest) {
      const post = k => [Math.cos((k / 10) * Math.PI * 2) * 0.95, topY + 0.09, z + Math.sin((k / 10) * Math.PI * 2) * 0.78];
      for (let k = 0; k < 10; k++) {
        const [px, py, pz] = post(k),
          [qx, , qz] = post(k + 1);
        spar.add(defaultUnitShapes().cyl6, dim(wood, 0.85), TRS(px, py, pz, 0.05, 0.95, 0.05));
        stick(spar, [px, py + 0.95, pz], [qx, py + 0.95, qz], 0.06, dim(wood, 0.75)); // the hoop round the nest
      }
    }
    createStandingRig(vessel).topmastShrouds(rig, [0, topY, z], vessel.lines.deck(z) + height * 0.93);
  });
  return {};
});

/**
 * The shrouds that hold a mast from either side, on its `head`: on a square-rigged one `count` a side, set up with deadeyes on a channel at the rail, and
 * ratlines between them for a sailor to `climb`; a lateen's one rope a side. A taller mast has more, where nothing is said.
 */
export const shrouds = definePart('shrouds', { count: [null, 1, 12], climb: [null], wood: [null] }, (into, own) => {
  const { mast: carrier, vessel } = mastUnder(own, 'shrouds come down from the "head" of a mast'),
    { z, height } = carrier,
    { lines } = vessel;
  if (vessel.far) return {};
  aboard(into, vessel, parts => {
    if (carrier.rig === 'lateen') {
      const head = [0, lines.deck(z) + height, z - 0.12 * height];
      for (const side of [1, -1]) hangRope(parts.rig, head, railPoint(lines, side, z + 0.9), { radius: 0.012, colour: TAR, slack: TAUT });
      return;
    }
    createStandingRig(vessel).shrouds(
      { ...parts, rig: staysOf(parts, carrier) },
      { spar: own.wood ?? vessel.spar },
      lines,
      z,
      topOf(vessel, carrier) - 0.1,
      own.count ?? (isTall(carrier) ? 6 : height > 7 ? 3 : 2),
      own.climb ?? height > 8,
    );
  });
  return {};
});

/** A rail of belaying pins round the `foot` of a mast, with the falls of its halyards coiled on it and on the deck. */
export const fifeRail = definePart('fifeRail', { wood: [null] }, (into, own) => {
  const { mast: carrier, vessel } = mastUnder(own, 'a fife rail stands about the "foot" of a mast'),
    { lines } = vessel;
  if (!vessel.far)
    aboard(into, vessel, parts =>
      createStandingRig(vessel).pinRail(parts, { spar: own.wood ?? vessel.spar }, lines, carrier.z, lines.deck(carrier.z)),
    );
  return {};
});

/**
 * The stays of a square-rigged mast, on its `head`: a backstay a side, and one ahead: to the foot of the mast before it (which it `joins`), or to the
 * stem. The foremast of a ship with a `bowsprit` has that one from the bowsprit: tell it `forestay: false`.
 */
export const stays = definePart('stays', { forestay: [true] }, (into, own) => {
  const { mast: carrier, vessel } = mastUnder(own, 'stays come down from the "head" of a mast'),
    { z, height } = carrier,
    { lines } = vessel,
    ahead = own.joins && mastUnder({ fits: own.joins }, 'a stay joins one mast to the "foot" of another').mast;
  if (vessel.far) return {};
  aboard(into, vessel, parts => {
    const head = topOf(vessel, carrier),
      rig = staysOf(parts, carrier),
      crown = lines.deck(z) + height * 0.95;
    if (ahead) {
      const between = ahead.broken ? parts.split.stays : rig;
      hangRope(between, [0, head, z], [0, lines.deck(ahead.z) + 1.2, ahead.z], { radius: 0.022, colour: TAR, slack: TAUT }); // a stay to the foot of the mast ahead
      if (isTall(carrier) && isTall(ahead))
        hangRope(between, [0, crown, z], [0, lines.deck(ahead.z) + ahead.height * LOWER, ahead.z], {
          radius: 0.015,
          colour: TAR,
          slack: TAUT,
        }); // its topmast's, to that one's top
    } else if (own.forestay) hangRope(rig, [0, head, z], stemHead(lines), { radius: 0.02, colour: TAR, slack: TAUT });
    for (const side of [-1, 1])
      hangRope(rig, [0, crown, z], railPoint(lines, side, clamp(z + Math.max(1.8, height * 0.28), -lines.L, lines.L - 0.5)), {
        radius: 0.016,
        colour: TAR,
        slack: TAUT,
      }); // a backstay a side
  });
  return {};
});

/** A bowsprit run out over the `stem` of a hull, its bobstay under it, and the forestays of the mast whose `head` it `joins`. */
export const bowsprit = definePart('bowsprit', { wood: [null] }, (into, own) => {
  const vessel = shipUnder(own, 'a bowsprit stands on the "stem" of a hull'),
    { lines } = vessel,
    fore = own.joins && mastUnder({ fits: own.joins }, 'a bowsprit joins the "head" of the foremast').mast;
  aboard(into, vessel, ({ spar, rig }) => {
    const end = bowspritSpar(spar, vessel, woodOf(own, vessel));
    if (vessel.far) return;
    // The rake increases up the stem. Fasten the bobstay at the first joint above the keel, well inboard of the projecting stem-head, or to
    // the knee of her head.
    hangRope(rig, end, vessel.head ? headKnee(vessel, lines).under : lines.frame(-lines.L, 1 / 6), {
      radius: 0.02,
      colour: TAR,
      slack: TAUT,
    });
    if (!fore) return;
    const stay = (share, radius) =>
      hangRope(rig, [0, lines.deck(fore.z) + fore.height * share, fore.z], end, { radius, colour: TAR, slack: TAUT });
    stay(LOWER, 0.022);
    if (isTall(fore)) stay(0.95, 0.016); // and the topmast's
  });
  return {};
});

// The bowsprit's own timber; its outer end.
function bowspritSpar(spar, vessel, wood) {
  const { lines, far } = vessel,
    { L: half } = lines,
    bow = lines.deck(1 - half) + 0.5,
    end = [0, bow + half * 0.2, -half * 1.42];
  stick(spar, [0, bow, 2.4 - half], end, clamp(half / 100, 0.08, 0.17), wood, ...(far ? [defaultUnitShapes().cyl6] : []));
  return end;
}
