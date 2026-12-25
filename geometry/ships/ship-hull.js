/**
 * A vessel's hull and her rudder. The hull is her planking (ship-planking.js), her transom (ship-stern.js), keel, stem and sternpost, the posts she
 * carries over her rail (ship-head.js), her wales and skids. Her joints carry her lines (ship-lines.js) to all that stands on her: deck, castles,
 * masts, oars and gear ask her how high and how broad she is where they stand.
 *
 * ```js
 * const yard = new GeometryBuilder();
 * hull(yard, { long: 9, wide: 2.8, planks: 'clinker', prow: { rise: 1 } }); // floats round the origin, her bow to +z
 * ```
 *
 * @level part
 * @need a hull of planks, large or small, that decks, masts and oars can stand on
 * @module
 */
import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';
import { createShipHead } from './ship-head.js';
import { buildOutrigger } from './ship-outrigger.js';
import { createShipPlanking } from './ship-planking.js';
import { sweepTimber } from './ship-timber.js';
import { aboard, aboardWork, jointAboard, shipUnder, vesselOf } from './ship-vessel.js';

/** The linear colour of a ship's fastenings and other ironwork. */
export const IRON = [0.07, 0.065, 0.06];
const RUDDER_POINTS = 6; // points up the sternpost that a rudder blade's leading edge follows

const aftward = place => place && [-place[0], ...place.slice(1)],
  said = numbers => Object.fromEntries(Object.entries(numbers).filter(([, value]) => value !== null && value !== undefined));

/**
 * The numbers a hull is worked out by, as {@link geometry/ships/ship-lines!shipLines shipLines} and the shipwright's modules read them: half
 * measures, and stations along her with the bow to -z. What she was not told is worked out from her length and breadth.
 *
 * @param {object} own What the `hull` was told.
 * @returns {object} The numbers.
 */
export function hullNumbers(own) {
  const { long, wide, open } = own,
    draught = own.draught ?? wide * (open ? 0.19 : 0.25),
    waist = own.waist ?? (open ? 0.02 : wide * 0.15),
    rail = own.rail ?? (open ? 0.5 : clamp(wide * 0.14, 0.45, 1.05));
  return said({
    L: long / 2,
    beam: wide / 2,
    draught,
    waist,
    rail,
    open,
    sheer: own.sheer ?? [long * 0.05, long * 0.035],
    rake: own.rake ?? [0.12, 0.05],
    overhang: own.overhang,
    tumble: own.tumble,
    tuck: own.tuck,
    stern: own.stern,
    fore: aftward(own.fore),
    aft: aftward(own.aft),
    drift: aftward(own.drift),
    build: own.planks,
    strakes: own.strakes ?? Math.round(4.2 + 2 * (draught + waist + rail)),
    wales: own.wales,
    skids: own.skids?.map(ahead => -ahead),
    paint: own.paint,
    weather: own.weather,
    windows: own.windows,
    gallery: own.gallery,
    prow: own.prow,
    head: own.head,
    beak: own.beak,
    outrigger: own.outrigger && [own.outrigger.reach, own.outrigger.high],
    oars: own.outrigger && { n: own.outrigger.count, z: -own.outrigger.ahead, gap: own.outrigger.gap },
    sternpost: own.sternpost,
    weight: own.weight,
    hull: own.wood,
    deckTone: own.boards,
    spar: own.spars,
    sail: own.canvas,
    trim: own.trim,
  });
}

const TAKES = {
  long: [12, 1.5, 200, 'm'],
  wide: [4, 0.4, 60, 'm'],
  draught: [null, 0.05, 15, 'm'],
  waist: [null, -1, 20, 'm'],
  rail: [null, 0.05, 5, 'm'],
  open: [false],
  sheer: [null],
  rake: [null],
  overhang: [null],
  tumble: [null, 0, 0.5],
  tuck: [null, 0, 1],
  stern: ['transom'],
  fore: [null],
  aft: [null],
  drift: [null],
  planks: ['carvel'],
  strakes: [null, 3, 60],
  wales: [null],
  skids: [null],
  paint: [null],
  weather: [null, 0, 2],
  windows: [false],
  gallery: [false],
  prow: [null],
  sternpost: [null],
  head: [null],
  beak: [null, 0, 20, 'm'],
  outrigger: [null],
  weight: [null, 0.01, 1e6, 't'],
  wood: [0x7e6c56],
  boards: [0x9e8c70],
  spars: [null],
  canvas: [0xd0c4a2],
  trim: [null],
  hash: [null],
};

// Where the parts of a ship stand on her hull.
function hullJoints(vessel) {
  const { lines } = vessel,
    { L: halfLength } = lines,
    end = z => lines.frame(z, 1),
    castle = (name, [edge, rise] = []) =>
      rise && { [name]: at([0, vessel.waist, edge], { wide: 2 * lines.inner(edge, vessel.waist), edge }) },
    at = (place, more) => jointAboard(vessel, place, more),
    [, stemHigh, stem] = end(-halfLength),
    [, sternHigh, stern] = end(halfLength);
  return {
    deck: at([0, lines.deck(0), 0], { wide: 2 * lines.inner(0, lines.deck(0)) }),
    sides: at([0, 0, 0], { wide: 2 * lines.half(0) }),
    rail: at([0, lines.top(0), 0], { wide: 2 * lines.half(0) }),
    // the rake increases up the stem: a bobstay is made fast at the first joint above the keel, well inboard of the projecting stem-head
    stem: at([0, stemHigh, stem], { fast: lines.frame(-halfLength, 1 / 6) }),
    stern: at([0, sternHigh, stern]),
    ...castle('fore', vessel.fore),
    ...castle('aft', vessel.aft),
  };
}

/**
 * A hull, floating round its joint on the water's surface, her bow to +z. `long` and `wide` are her measures; `draught` how deep her keel lies, `waist`
 * her main deck over the water (an `open` boat's floor), `rail` her side over that, `sheer` ([bow, stern]) how much it sweeps up toward her ends;
 * `rake` how far stem and sternpost lean out, as shares of half her length, `overhang` how far her upper works do, in metres; `tumble` the share
 * her sides draw in, `tuck` (0 to 1) how far her planks run in under a transom. `stern` is `'transom'` or `'pointed'`, `planks` `'carvel'` (flush) or
 * `'clinker'` (lapped), `strakes` how many a side. `fore` and `aft` ([metres ahead of her middle, rise]) are where her raised decks begin,
 * `drift` where the after one's rail steps up once more. `wales` are the heights of her thick strakes, `skids` where uprights cross them;
 * `paint` ([first strake from the rail, last, colour]); `weather` how far sun and salt have bleached her; `windows` and a `gallery` in her transom;
 * `prow` and `sternpost` ({ rise, curl, panel }) posts carried up over her rail;
 * `head` ([reach, lift]) the knee and rails before a ship's stem, `beak` the length of a galley's spur, `outrigger` ({ reach, high, count, ahead, gap }) the
 * frame over so many oars a side, the first so far ahead; `weight` in tonnes, for how she rides; `trim` the colour of carved
 * work. `wood`, `boards`, `spars` and `canvas` colour her timbers, decks, masts and sails, and whatever stands on her that says no other. `hash` is a chance of the caller's own in place of `seed`.
 * Joints: `deck`, `sides`, `rail`, `stem`, `stern`, and `fore` and `aft` where she has castles.
 */
export const hull = definePart('hull', TAKES, function* hullOf(into, own) {
  const vessel = vesselOf(hullNumbers(own), own);
  yield* aboardWork(into, vessel, function* timbers(parts) {
    const { planking, wales } = createShipPlanking(vessel);
    yield* planking(parts.hull, vessel, vessel.lines);
    yield;
    backbone(parts.hull, vessel);
    if (vessel.far) return;
    buildOutrigger(parts.hull, vessel, vessel.lines);
    wales(parts.hull, vessel, vessel.lines);
  });
  return hullJoints(vessel);
});

// Keel, stem and sternpost, each bent or scarfed in one run, and the posts she carries over her rail.
function backbone(timber, vessel) {
  const { lines, far } = vessel,
    { L: halfLength } = lines,
    heft = vessel.beam / 4, // a boat's timbers are as much lighter as she is narrower
    post = dim(C(vessel.hull), 0.78),
    thick = 0.2 * heft + 0.03,
    pieces = far ? 4 : 12,
    // from the middle of the keel along it to one end, and up the stem or the sternpost to `head` metres over the rail
    profile = (end, head) => {
      const points = [];
      for (let i = 0; i < pieces; i++) points.push(lines.frame(lerp(halfLength * 0.2, end, i / pieces), 0));
      for (let i = 0; i <= pieces; i++) points.push(lines.frame(end, i / pieces, lines.top(end) + head));
      return points.map(([, y, z]) => [0, y, z]);
    };
  // the forefoot sweeps up into the stem, which stands proud of the rail as a stem-head
  sweepTimber(timber, profile(-halfLength, vessel.prow ? -0.05 : 0.35 * heft), { breadth: thick, depth: thick * 1.5, colour: post });
  const under = lines.deck(halfLength) - (vessel.gallery ? 2.2 : 1.75), // a sternpost ends under the windows, or under the gallery's floor
    sill = vessel.windows ? under - lines.top(halfLength) : -0.05;
  sweepTimber(timber, profile(halfLength, lines.pointed && !vessel.sternpost ? 0.25 * heft : sill), {
    breadth: thick,
    depth: thick * 1.3,
    colour: post,
  });
  const { posts, head, beak } = createShipHead();
  posts(timber, vessel, lines);
  head(timber, vessel, lines);
  beak(timber, vessel, lines);
}

/**
 * A rudder, hung on the `stern` of a hull from her keel to over the water by three pintles: a blade that is `wide` at its foot and under half that
 * at its head. A ship steered by oars has none.
 */
export const rudder = definePart('rudder', { wide: [null, 0.1, 6, 'm'], thick: [null, 0.01, 1, 'm'], wood: [null] }, (into, own) => {
  const vessel = shipUnder(own, 'a rudder stands on the "stern" of a hull'),
    { lines, beam, rail } = vessel,
    { L } = lines;
  if (vessel.far) return {};
  aboard(into, vessel, ({ hull: timber, iron }) => {
    const heft = beam / 4,
      k0 = lines.uAt(L, lines.keel(L) + 0.05),
      k1 = lines.uAt(L, Math.min(lines.top(L) - 0.2, 0.55 + rail * 0.4)),
      blade = rudderBlade(lines, L, k0, k1, own.wide ?? Math.max(0.45, beam * 0.32), own.thick ?? 0.1 * heft + 0.05);
    timber.add(blade, dim(C(own.wood ?? vessel.hull), 0.85), TRS(0, 0, 0));
    for (const t of [0.15, 0.5, 0.85]) {
      const [, y, z] = lines.frame(L, lerp(k0, k1, t));
      iron.add(defaultUnitShapes().box, IRON, TRS(0, y, z + 0.12, 0.14 * heft + 0.06, 0.06, 0.5));
    }
  });
  return {};
});

// A rudder blade in one piece, as a shipwright cuts it from planks edge-joined and trimmed: its leading edge straight down the
// sternpost (between heights k0 and k1 on it, set a hand's breadth aft of it), its trailing edge narrowing from `span` metres at
// the foot to under half that at the head, its foot rounded off, and its edges eased. `thick` is its thickness in metres.
// Built on its side in the frame's (z, y) plane and stood up across x.
function rudderBlade(lines, L, k0, k1, span, thick) {
  const lead = [];
  for (let i = 0; i <= RUDDER_POINTS; i++) {
    const [, y, z] = lines.frame(L, lerp(k0, k1, i / RUDDER_POINTS));
    lead.push([z + 0.08, y]);
  }
  const width = t => span * (1 - 0.55 * t),
    foot = Math.min(0.35 * span, 0.3 * (lead[RUDDER_POINTS][1] - lead[0][1])), // how far up the trailing edge the foot's curve reaches
    shape = new THREE.Shape();
  shape.moveTo(lead[0][0], lead[0][1]);
  for (let i = 1; i <= RUDDER_POINTS; i++) shape.lineTo(lead[i][0], lead[i][1]);
  const [headZ, headY] = lead[RUDDER_POINTS],
    [footZ, footY] = lead[0];
  shape.lineTo(headZ + width(1), headY);
  shape.lineTo(footZ + width(0), footY + foot);
  shape.quadraticCurveTo(footZ + width(0), footY, footZ + width(0) - foot, footY);
  shape.closePath();
  const bevel = thick * 0.3;
  return new THREE.ExtrudeGeometry(shape, {
    depth: thick - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: Math.min(bevel, 0.03),
    bevelSegments: 1,
    curveSegments: 5,
  })
    .translate(0, 0, -(thick - 2 * bevel) / 2)
    .rotateY(-Math.PI / 2);
}
