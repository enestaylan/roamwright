/**
 * A lateen rig as parts: a short mast raked forward, and the long yard slung from its head with the sail under it, hoisted as she sails, lowered along her
 * as she lies at rest, or built apart from her for a boat that does both. Its shrouds are the `shrouds` of ship-rig.js.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { hull } from 'roamwright/geometry/ships/ship-hull.js';
 * import { lateenMast, lateenYard } from 'roamwright/geometry/ships/ship-lateen.js';
 *
 * const boat = new GeometryBuilder();
 * const { deck } = hull(boat, { long: 5.6, wide: 1.8, open: true, stern: 'pointed' });
 * const { yard } = lateenMast(boat, { at: deck.at, fits: deck, ahead: 1.1, high: 3.8 });
 * lateenYard(boat, { at: yard.at, fits: yard, sail: 0x9c3b2a });
 * ```
 *
 * @level part
 * @need a boat with a lateen sail
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { lerp } from '../../math/numbers/scalar.js';
import { definePart, needed } from '../builder/assemble.js';
import { clothBuilder } from '../cloth/hung-cloth.js';
import { C, defaultUnitShapes, stick, without } from '../builder/primitives.js';
import { createFurledSails } from './ship-furled.js';
import { hangRope, sweepRound } from './ship-ropes.js';
import { CLOTH, HEMP, PUFF, SEAM, createShipSails, sparOf } from './ship-sails.js';
import { yardSpar } from './ship-spars.js';
import { BRACED, railPoint, stemHead } from './ship-standing.js';
import { TimberBuilder } from './ship-timber.js';
import { aboard, canvasOf, canvasTag, jointAboard, shipOrGround } from './ship-vessel.js';

// The poses a lateen yard is built in: hoisted at its mast as she sails; stowed, lowered along the boat, for a boat that never sets sail, drawn up on
// a shore or laid up; apart, left out of her builders for a boat that both sails and lies, to be built of her own in both poses.
const HOISTED = 'hoisted',
  STOWED = 'stowed',
  APART = 'apart';
const CLEW_GIVE = 0.1; // metres its clew works in the wind

/**
 * A lateen mast, `ahead` of the ship's middle and `high` over her deck there: a short pole raked forward. `slung` is the yard it is to carry: `[long, share of
 * the mast's height it is slung at, radians it rises aft]`; the joint `yard` is where it hangs. Joints: `head`, `foot` and `yard`.
 */
export const lateenMast = definePart(
  'lateenMast',
  { ahead: [0, -200, 200, 'm'], high: [4, 1, 40, 'm'], slung: [null], wood: [null] },
  (into, own) => {
    const vessel = shipOrGround(own, own.high * 0.6),
      { lines, far } = vessel,
      stepped = { z: -own.ahead, height: own.high, rig: 'lateen', yard: own.slung ?? [own.high * 1.47, 0.95, 0.8] },
      { y0, head, sling } = lateenLines(lines, stepped),
      { cyl6, taper } = defaultUnitShapes();
    aboard(into, vessel, ({ spar }) =>
      stick(
        spar,
        [0, y0 - 0.3, stepped.z],
        head,
        0.1 + stepped.height * 0.012,
        own.wood === null ? sparOf(vessel) : C(own.wood),
        far ? cyl6 : taper,
      ),
    );
    const joint = place => jointAboard(vessel, place, { mast: stepped });
    return { foot: joint([0, y0, stepped.z]), head: joint(head), yard: joint(sling) };
  },
);

/**
 * A lateen's long yard with the sail under it, on the `yard` of its mast. `sail` is the colour of its canvas (the ship's where it says none). How it is worked is said
 * of the whole ship at once: `lateenYard` 'hoisted' near the mast's head, its tack low by the stem and its peak high aft, with her sail set, or gathered along it
 * (`furled`), or hanging `rags`; 'stowed', lowered along the boat with the sail furled under it; or 'apart', only her set sails, for a boat whose yard is built by
 * itself in both poses (`lateenYardParts` of a ship kit). A builder `setOther` takes the sail set for a wind on her starboard side.
 */
export const lateenYard = definePart(
  'lateenYard',
  { sail: [null], lateenYard: [HOISTED], furled: [null], rags: [false], wood: [null] },
  (into, own) => {
    const { fits } = own,
      carrier = needed(fits, 'mast', 'a lateen yard hangs on the "yard" of a lateen mast').mast,
      { ship } = fits,
      vessel = own.wood === null ? ship : { ...ship, spar: own.wood },
      { lines, far } = vessel,
      pose = own.lateenYard,
      cloth = C(own.sail ?? vessel.sail);
    aboard(into, vessel, parts => {
      const { spar, rig, setOther } = parts,
        canvas = canvasOf(parts, own.furled),
        tagged = canvasTag(parts, vessel),
        { len, tack, peak } = lateenLines(lines, carrier);
      if (pose === STOWED) return stowedYard({ spar, rig, furl: canvas.torn }, vessel, carrier, cloth);
      // her sail under the yard as she carries it at sea: set from either side, or left hanging in rags
      if (own.rags) {
        const hung = { head: s => between(tack, peak, s), lee: [1, 0], breadth: len, drop: len * 0.5, tone: cloth };
        createFurledSails(vessel).tornSail(canvas.torn, { ...hung, seed: Math.round(carrier.z), far, tagOf: tagged });
      } else {
        lateenSail(canvas.set, vessel, carrier, cloth, -1, tagged);
        if (setOther) lateenSail(setOther, vessel, carrier, cloth, 1, tagged);
      }
      // the yard of the hull itself, and what belongs to it alone: its sail furled along it, and its two ropes
      if (pose !== HOISTED) return undefined;
      const [from, to] = hoistedYard(spar, vessel, carrier);
      if (!own.rags) furledAlong(canvas.furl, vessel, from, to, dim(cloth, 0.72));
      if (!far) hoistedRopes(rig, lines, carrier);
      return undefined;
    });
    return {};
  },
);

/**
 * A lateen boat's yard apart from her hull, as arrays for the page to mesh (rendering/ships/ship-meshes.js): `hoisted` (the spar and its two ropes, shown while she
 * sails) and `stowed` (the spar, its rests, gaskets and ropes, and the sail furled under it, shown while she lies).
 *
 * @param {import('./ship-vessel.js').Vessel} vessel The boat: her `lines`, the `masts` of her numbers, and `far` for one seen from afar, whose yards have no
 *   ropes.
 * @returns {{ hoisted: object, stowed: object }} Each `{ spar, rig, sail }`, a null where a pose has none of a kind; every lateen mast of hers.
 */
export function lateenYardsApart(vessel) {
  const { lines, far } = vessel,
    apart = {
      hoisted: { spar: new TimberBuilder(), rig: clothBuilder(), sail: null },
      stowed: { spar: new TimberBuilder(), rig: clothBuilder(), sail: clothBuilder() },
    };
  for (const m of vessel.masts ?? []) {
    if (m.rig !== 'lateen') continue;
    hoistedYard(apart.hoisted.spar, vessel, m);
    if (!far) hoistedRopes(apart.hoisted.rig, lines, m);
    stowedYard({ spar: apart.stowed.spar, rig: apart.stowed.rig, furl: apart.stowed.sail }, vessel, m, C(m.sail ?? vessel.sail));
  }
  const arrays = gb => (gb?.count ? gb.parts(!gb.wide) : null);
  for (const pose of Object.values(apart)) for (const kind of ['spar', 'rig', 'sail']) pose[kind] = arrays(pose[kind]);
  return apart;
}

// Where a lateen mast's head, the sling of its yard, the yard's two ends and the sail's after corner lie.
function lateenLines(lines, m) {
  const y0 = lines.deck(m.z),
    [len, up, angle] = m.yard,
    head = [0, y0 + m.height, m.z - 0.12 * m.height],
    sling = [0, y0 + m.height * up, m.z - 0.12 * m.height * up],
    dir = [0, Math.sin(angle), Math.cos(angle)],
    tack = [0, sling[1] - dir[1] * len * 0.42, sling[2] - dir[2] * len * 0.42];
  return {
    y0,
    len,
    head,
    sling,
    tack,
    peak: [0, sling[1] + dir[1] * len * 0.58, sling[2] + dir[2] * len * 0.58],
    clew: [0, lines.top(lines.L * 0.6) + 0.35, Math.min(lines.L * 0.78, tack[2] + len * 0.82)],
  };
}

// A lateen sail set, into the builder of canvas: cloths sewn side by side parallel to its after edge, from the yard down to an arched
// foot, with a short luff at its tack; deeply bellied to leeward (the wind's side is `windward`, +1 starboard), a bolt-rope along
// foot and after edge, lashed along the yard, its sheet to the lee rail.
function lateenSail(canvasBuilder, vessel, mast, tone, windward, tagged) {
  const { lines, far } = vessel,
    { len, tack, peak, clew } = lateenLines(lines, mast),
    lee = -windward,
    luff = Math.min(0.45, len * 0.06),
    cloths = Math.max(5, Math.round((clew[2] - tack[2]) / CLOTH)),
    belly = (s, t) =>
      Math.sin(Math.pow(s, 0.8) * Math.PI) * Math.sin(Math.pow(t, 0.8) * Math.PI * 0.82) * len * 0.13 * (1 - 0.3 * s) +
      len * 0.03 * Math.pow(s, 6) * Math.sin(Math.PI * t), // its after edge goes with it as far as its bolt-rope lets it
    tag = (s, t) => tagged(belly(s, t) + CLEW_GIVE * Math.pow(s * t, 3), (lee * Math.PI) / 2),
    at = (s, t) => {
      const head = between(tack, peak, s),
        foot = [0, lerp(tack[1] - luff, clew[1], s) + len * 0.035 * Math.sin(s * Math.PI), lerp(tack[2] + luff * 0.3, clew[2], s)],
        deep = belly(s, t) + (far ? 0 : PUFF * 0.7 * Math.pow(Math.sin(Math.PI * s * cloths), 2) * Math.sqrt(t)),
        [, y, z] = between(head, foot, t);
      return [lee * deep, y, z - 0.04 * deep];
    };
  createShipSails(vessel).sewnSail(canvasBuilder, at, {
    cloths,
    seam: (SEAM * cloths) / (clew[2] - tack[2]),
    rows: 8,
    tone,
    seed: Math.round(mast.z * 3),
    far,
    tag,
  });
  if (far) return;
  const edge = (count, point) => Array.from({ length: count + 1 }, (_, k) => point(k / count));
  sweepRound(
    canvasBuilder,
    edge(cloths, s => at(s, 1)),
    0.013,
    HEMP,
    { sides: 3, tag: s => tag(s, 1) },
  );
  sweepRound(
    canvasBuilder,
    edge(6, t => at(1, t)),
    0.013,
    HEMP,
    { sides: 3, tag: t => tag(1, t) },
  );
  for (let k = 0; k <= cloths; k++) {
    const [x, y, z] = at(k / cloths, 0);
    stick(canvasBuilder, [x, y - 0.03, z], [0, y + 0.08, z], 0.009, HEMP); // a roband round the yard
  }
  // the sheet, which goes with the clew
  hangRope(canvasBuilder, at(1, 1), railPoint(lines, lee, lines.L * 0.75), {
    radius: 0.012,
    colour: HEMP,
    tag: share => tagged(CLEW_GIVE * (1 - share), (lee * Math.PI) / 2),
  });
}

// The point the share t of the way from a to b.
const between = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// The sail gathered into a bundle along its yard, from a little within `from` to a little short of `to`, hanging just under the
// spar between those two points of it.
function furledAlong(furl, vessel, from, to, tone) {
  const a = between(from, to, 0.07),
    b = between(from, to, 0.9);
  createFurledSails(vessel).bundled(furl, [a[0], a[1] - 0.1, a[2]], [b[0], b[1] - 0.1, b[2]], {
    girth: [0.1, 0.045],
    bunt: 0.3,
    tone,
    far: vessel.far,
  });
}

// The hoisted yard's spar: from a little beyond its tack to a little beyond its peak. Its two ends.
function hoistedYard(spar, vessel, m) {
  const { tack, peak } = lateenLines(vessel.lines, m),
    from = [0, tack[1], tack[2] - 0.15],
    to = [0, peak[1], peak[2] + 0.2];
  yardSpar(spar, from, to, { thick: 0.062, wood: sparOf(vessel) });
  return [from, to];
}

// Its ropes while it is hoisted: the tack lashed at the stem-head, and the halyard's tie from the mast's head to its sling.
function hoistedRopes(rig, lines, m) {
  const { head, sling, tack } = lateenLines(lines, m);
  hangRope(rig, tack, stemHead(lines), { radius: 0.014, colour: HEMP, slack: 0 });
  hangRope(rig, head, sling, { radius: 0.018, colour: HEMP, slack: 0 });
}

// Where a lateen yard lies once it is lowered along the boat (a boat beached, moored or rowed leaves nothing standing that the
// wind can take): fore and aft to starboard of the mast, a bundle's breadth clear of it, from a rest on her forward quarters to
// one abreast her after quarters, rising and falling with her sheer between them; its after end overhangs her stern as far as
// the yard is longer than that.
function stowedLines({ lines, open }, m) {
  const [len] = m.yard,
    ahead = -lines.L * 0.73,
    abaft = lines.L * 0.73,
    aside = 0.1 + m.height * 0.012 + 0.1, // the mast's thickness at its foot (lateenMast) and a hand's room
    // its axis over a rest: the thickness of the rest and of the spar over an open boat's cap rail, a crutch's height over a deck
    over = z => (open ? lines.top(z) + 0.07 : lines.deck(z) + 0.8) + 0.035,
    heel = [aside, over(ahead), ahead];
  return { aside, heel, after: [aside, over(ahead) + ((over(abaft) - over(ahead)) * len) / (abaft - ahead), ahead + len] };
}

// What the lowered yard lies on at the station z: in an open boat a tab on the cap rail reaching in under it; on a deck, a
// crutch standing on the deck, its fork under the spar.
function yardRest(spar, { lines, open }, x, z, wood) {
  if (open) {
    const side = lines.frame(z, 1)[0] - 0.07, // her planking's inner face at the rail (the 0.07 her inside leaves)
      from = x - 0.1;
    spar.box((from + side + 0.03) / 2, lines.top(z), z, side + 0.03 - from, 0.07, 0.16, wood);
    return;
  }
  const foot = lines.deck(z);
  stick(spar, [x, foot, z], [x, foot + 0.8, z], 0.05, wood);
  for (const s of [-1, 1]) stick(spar, [x, foot + 0.68, z], [x + s * 0.12, foot + 0.94, z], 0.03, wood);
}

// The yard stowed: the spar lowered along the boat, the sail furled and tied under it; and, near, the two rests it lies on,
// its gaskets, and its ropes made fast: the halyard from the mast's head to its sling, its heel lashed to the stem-head and its
// after end guyed to the stern-head.
function stowedYard({ spar, rig, furl }, vessel, mast, cloth) {
  const { lines, far } = vessel,
    { aside, heel, after } = stowedLines(vessel, mast),
    wood = sparOf(vessel);
  yardSpar(spar, heel, after, { thick: 0.062, wood, far });
  furledAlong(furl, vessel, heel, after, dim(cloth, 0.72));
  if (far) return;
  for (const z of [heel[2], lines.L * 0.73]) yardRest(spar, vessel, aside, z, wood);
  // gaskets round spar and sail, a loop over the spar, down each side and under the bundle, of rod without its ends (hidden
  // where each run meets the next)
  const loop = [
      [0, 0.05],
      [-0.12, -0.06],
      [0, -0.2],
      [0.12, -0.06],
    ],
    len = mast.yard[0];
  const gasket = without(defaultUnitShapes().cyl6, '+y', '-y'); // a run of a gasket's loop: a rod without its ends, which lie within the next run
  for (let d = 0.8; d < len - 0.8; d += 0.85) {
    const p = between(heel, after, d / len);
    for (let k = 0; k < loop.length; k++)
      stick(
        rig,
        [p[0] + loop[k][0], p[1] + loop[k][1], p[2]],
        [p[0] + loop[(k + 1) % 4][0], p[1] + loop[(k + 1) % 4][1], p[2]],
        0.012,
        HEMP,
        gasket,
      );
  }
  hangRope(rig, lateenLines(lines, mast).head, between(heel, after, 0.42), { radius: 0.014, colour: HEMP, slack: BRACED }); // the halyard, to the yard's sling
  stick(rig, heel, stemHead(lines), 0.012, HEMP); // its heel lashed to the stem-head
  stick(rig, after, [0, lines.top(lines.L), lines.L * 0.98], 0.014, HEMP); // its after end guyed to the stern-head
}

export { APART as YARD_APART, STOWED as YARD_STOWED };
