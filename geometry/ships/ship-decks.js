/**
 * What stands on a hull inside her rail: her decks of planks, the boarded fronts of her castles, her bulwarks with their timberheads and cap rail;
 * or, in an open boat, her ribs, bottom boards and thwarts. Each is a part and stands on a joint of `hull` (ship-hull.js).
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { bulwarks, castle, deck } from 'roamwright/geometry/ships/ship-decks.js';
 * import { hull } from 'roamwright/geometry/ships/ship-hull.js';
 *
 * const yard = new GeometryBuilder();
 * const ship = hull(yard, { long: 26, wide: 7, fore: [8, 1.4] });
 * deck(yard, { at: ship.deck.at, fits: ship.deck, hatch: [2, 2.6, 3.4] });
 * castle(yard, { at: ship.fore.at, fits: ship.fore });
 * bulwarks(yard, { at: ship.rail.at, fits: ship.rail });
 * ```
 *
 * @level part
 * @need a deck, a castle or bulwarks on a hull of my own
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { lerp } from '../../math/numbers/scalar.js';
import { mixed } from '../../math/numbers/vectors.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface as surf } from '../shapes/sampled-surface.js';
import { IRON } from './ship-hull.js';
import { shipStations as stations } from './ship-lines.js';
import { BLEACH, createShipPlanking } from './ship-planking.js';
import { TIMBER_MARKS, board, markTimber, sweepTimber } from './ship-timber.js';
import { aboard, jointAboard, shipUnder } from './ship-vessel.js';

const PLANK = 0.24, // a deck plank's width
  FAR_STATIONS = 12, // the frames a far hull's deck is drawn through
  STATIONS = 26, // and a near one's bulwarks and bilge
  RIB_GAP = 0.42, // metres between an open boat's ribs
  BULWARK_ROWS = 4, // the planks inside a bulwark
  HEAD_POINTS = [0.1, 0.55, 1], // the points a timberhead is bent through, as shares of the way from the deck to the rail
  BOARDS_OVER_BILGE = 0.03; // metres an open boat's bottom boards lie over her bottom

/**
 * A ship's decks, main and raised, plank by plank out to her sides. `hatch` ([metres ahead of her middle, wide, long, whether it stands open])
 * is the way down into her hold: its joint `hatch` is where a `hatchway` stands, and one that stands open is cut through the planks.
 */
export const deck = definePart('deck', { hatch: [null], wood: [null] }, (into, own) => {
  const vessel = shipUnder(own, 'a deck lies on the "deck" of a hull'),
    { lines } = vessel,
    [ahead, wide, long, open] = own.hatch ?? [],
    tone = C(own.wood ?? vessel.deckTone);
  aboard(into, vessel, parts => {
    if (vessel.far) farDeck(parts.deck, lines, 0, tone);
    else planked(parts.deck, vessel, own.hatch && [-ahead, wide / 2, long / 2, open], tone);
  });
  return own.hatch ? { hatch: jointAboard(vessel, [0, lines.deck(-ahead), -ahead], { z: -ahead, wide, long, open }) } : {};
});

/**
 * The boarded front where a deck steps up to a castle, with a breast rail along the upper deck's edge; it stands on the `fore` or `aft` of a
 * hull. `doors` are its openings, `[metres to starboard, wide, high, whether it stands open]`; one of no height is a gangway with steps up to the deck.
 */
export const castle = definePart('castle', { doors: [[[0, 0.9, 1.8]]], wood: [null] }, (into, own) => {
  const vessel = shipUnder(own, 'a castle stands on the "fore" or the "aft" of a hull'),
    { L } = vessel.lines,
    { edge } = own.fits,
    openings = own.doors.map(([aside, wide, ...rest]) => [aside, wide / 2, ...rest]);
  if (edge === undefined)
    throw new Error('a castle stands on the "fore" or the "aft" of a hull that has one: tell the hull `fore` or `aft`');
  if (!vessel.far && Math.abs(edge) < L - 0.5)
    aboard(into, vessel, parts => bulkhead(parts.deck, vessel, edge, openings, C(own.wood ?? vessel.hull)));
  return {};
});

/** The inside of a decked ship's rail: planks, timberheads, scuppers, and the cap rail over all. Low ones are asked of the `hull`, as its `rail`. */
export const bulwarks = definePart('bulwarks', { wood: [null] }, (into, own) => {
  const vessel = shipUnder(own, 'bulwarks stand on the "rail" of a hull');
  if (!vessel.far) aboard(into, vessel, parts => lined(parts, vessel, C(own.wood ?? vessel.hull)));
  return {};
});

/**
 * An open boat's inside: her planking seen from within, ribs bent across it, bottom boards, the gunwale, and a seat across her at each of `thwarts`,
 * metres ahead of her middle.
 */
export const boatInside = definePart('boatInside', { thwarts: [[]], wood: [null] }, (into, own) => {
  const vessel = shipUnder(own, 'the inside of a boat stands on the "deck" of a hull'),
    boards = C(own.wood ?? vessel.deckTone);
  aboard(into, vessel, parts => {
    if (vessel.far) farDeck(parts.deck, vessel.lines, 0.05, boards);
    else openInside(parts, vessel, own.thwarts, boards);
  });
  return {};
});

// A far hull's deck is one sheet at the deck's height, stepping with it.
function farDeck(builder, lines, over, tone) {
  const zs = stations(lines, FAR_STATIONS);
  markTimber(builder, TIMBER_MARKS.along.z);
  surf(
    builder,
    zs.length - 1,
    1,
    (cu, cv) => {
      // out to the shell itself, which is drawn from outside only: a margin left inside it shows the water
      const z = zs[Math.round(cu * (zs.length - 1))],
        y = lines.deck(z) + over,
        [x, , zz] = lines.frame(z, lines.uAt(z, y));
      return [lerp(x, -x, cv) * 0.97, y, zz];
    },
    tone,
  );
}

// A deck plank's run from z0 to z1 at x, in the pieces left where an open hatch is cut through it.
function cutByHatch(hatch, x, z0, z1) {
  const [hz, hw, hl, open] = hatch ?? [];
  if (!open || Math.abs(x) > hw + 0.1 || z1 < hz - hl || z0 > hz + hl) return [[z0, z1]];
  return [
    [z0, hz - hl],
    [hz + hl, z1],
  ].filter(([a, b]) => b - a > 0.05);
}

// One deck plank from z a to b: its worn top, marked for its seams and fastenings, and its underside, seen from the hold.
function deckPlank(builder, x, y, from, to, colour) {
  const [left, right] = [x - PLANK / 2, x + PLANK / 2],
    mark = TIMBER_MARKS.strake + TIMBER_MARKS.dry + 2 * ((Math.round(x / PLANK) + 200) % 100);
  board(
    builder,
    [
      [left, y, from],
      [left, y, to],
      [right, y, to],
      [right, y, from],
    ],
    colour,
    [mark, mark, mark + 1, mark + 1],
  );
  markTimber(builder, TIMBER_MARKS.along.z);
  const under = [
    [left, y - 0.09, from],
    [right, y - 0.09, from],
    [right, y - 0.09, to],
    [left, y - 0.09, to],
  ];
  board(builder, under, dim(colour, 0.7));
}

// The decks, plank by plank fore and aft, each cut to her side; under an open hatch the beams that carry them.
function planked(builder, vessel, hatch, tone) {
  const { lines, hash } = vessel,
    { bentAlong } = createShipPlanking(vessel),
    { L: halfLength } = lines,
    fore = Math.max(-halfLength + 0.3, lines.fore[0]),
    aft = Math.min(halfLength - 0.05, lines.aft[0]);
  for (const [z0, z1] of [
    [-halfLength + 0.3, fore],
    [fore, aft],
    [aft, halfLength - 0.05],
  ]) {
    if (z1 - z0 < 0.3) continue;
    const y = lines.deck((z0 + z1) / 2),
      beam = lines.inner(0, y);
    for (let x = -beam + PLANK / 2; x < beam; x += PLANK) {
      let from = null,
        to = null;
      for (let z = z0; z <= z1 + 1e-6; z += 0.05)
        if (lines.inner(z, y) - 0.1 > Math.abs(x)) {
          from ??= z;
          to = z;
        }
      if (from === null || to - from < 0.3) continue;
      const colour = dim(tone, 0.84 + 0.26 * hash(Math.round(x * 31), Math.round(z0), 214));
      for (const [a, b] of cutByHatch(hatch, x, from, to)) deckPlank(builder, x, y, a, b, colour);
    }
    if (z0 < -halfLength + 0.5) foredeck(builder, lines, y, dim(tone, 0.8));
    // the margin plank along her side, which the deck planks' ends are let into
    bentAlong(builder, lines, {
      from: z0,
      to: z1,
      place: z => [lines.inner(z, y) - 0.12, y - 0.035, z],
      breadth: 0.24,
      depth: 0.09,
      colour: dim(tone, 0.8),
    });
  }
}

// Where a deck steps up to a forecastle or quarterdeck, the boarded front between the two, with its openings (a door into
// the space under the upper deck, or a gangway with steps up to it) and a breast rail along the upper deck's edge.
// Without it the open hold shows the water through her shell.
function bulkhead(builder, vessel, z, openings, wood) {
  const { lines, hash } = vessel;
  const low = Math.min(lines.deck(z - 0.01), lines.deck(z + 0.01)),
    high = Math.max(lines.deck(z - 0.01), lines.deck(z + 0.01));
  if (high - low < 0.2) return;
  const tone = mixed(wood, BLEACH, 0.2 * (vessel.weather ?? 1)),
    toWaist = z < 0 ? 1 : -1,
    face = z + toWaist * 0.04,
    reach = y => lines.inner(face, y) - 0.04,
    half = Math.max(reach(low), reach(high)),
    within = x => openings.find(([at, w]) => Math.abs(x - at) < w);
  for (let x = -half + PLANK / 2; x < half; x += PLANK) {
    let top = high;
    while (top > low && reach(top) < Math.abs(x) + PLANK / 2) top -= 0.05; // her sides draw in as they rise
    const gap = within(x),
      shade = 0.8 + 0.25 * hash(Math.round(x * 17), Math.round(z), 226);
    if (top - low < 0.1 || (gap && !gap[2])) continue; // a gangway stands open
    if (gap) {
      const head = low + Math.min(gap[2], high - low - 0.12);
      if (!gap[3]) builder.box(x, low - 0.12, face, PLANK - 0.012, head - low + 0.12, 0.07, dim(tone, 0.62)); // the door's boards, unless it stands open
      builder.box(x, head, face, PLANK - 0.012, top - head, 0.07, dim(tone, shade));
    } else builder.box(x, low - 0.12, face, PLANK - 0.012, top - low + 0.12, 0.07, dim(tone, shade));
  }
  const rail = high + 0.95;
  for (const [at, halfWide, door] of openings) {
    if (door) {
      const head = low + Math.min(door, high - low - 0.12);
      builder.box(at, head, face + toWaist * 0.03, halfWide * 2 + 0.16, 0.1, 0.08, dim(tone, 0.6)); // the door's head
      for (const s of [-1, 1]) builder.box(at + s * (halfWide + 0.04), low, face + toWaist * 0.03, 0.1, head - low, 0.1, dim(tone, 0.7)); // its posts
      continue;
    }
    // a flight of steps up from the waist, the highest against the bulkhead
    const n = Math.max(2, Math.round((high - low) / 0.28)),
      tread = 0.27;
    for (let k = 0; k < n; k++)
      builder.box(
        at,
        low,
        face + toWaist * (n - k - 0.5) * tread,
        halfWide * 2 - 0.1,
        ((k + 1) / n) * (high - low),
        tread,
        dim(tone, 0.85 + 0.15 * (k % 2)),
      );
  }
  const ends = [-half, ...openings.filter(o => !o[2]).flatMap(([at, w]) => [at - w, at + w]), half].sort((p, q) => p - q);
  for (let i = 0; i < ends.length - 1; i += 2) {
    const x0 = ends[i],
      x1 = ends[i + 1];
    if (x1 - x0 < 0.2) continue;
    builder.box((x0 + x1) / 2, rail, z, x1 - x0, 0.08, 0.12, mixed(tone, BLEACH, 0.3 * (vessel.weather ?? 1))); // the breast rail, broken where a gangway comes up
    const posts = Math.max(1, Math.round((x1 - x0) / 0.8));
    for (let k = 0; k <= posts; k++) builder.box(lerp(x0 + 0.05, x1 - 0.05, k / posts), high, z, 0.08, rail - high, 0.08, dim(tone, 0.85)); // its stanchions
  }
}

// The deck right forward, where her sides lean out to the stem: one sheet out to the planking, so no water shows at the bow.
function foredeck(gb, lines, y, tone) {
  const { L } = lines,
    n = 6;
  markTimber(gb, TIMBER_MARKS.along.z);
  surf(
    gb,
    n,
    1,
    (cu, cv) => {
      const z = lerp(-L * 0.99, -L * 0.55, cu), // short of the stem: a sheet of no width has no normal
        [x, , zz] = lines.frame(z, lines.uAt(z, y));
      return [lerp(x, -x, cv) * 0.97, y - 0.004, zz];
    },
    tone,
  );
}

// Bulwarks: their inner face planked from deck to rail, timberheads standing up inside them, the cap rail, scuppers at the deck,
// and the end of a castle's side closed where it steps down.
function lined(parts, vessel, tone) {
  const { hull } = parts,
    { lines, hash } = vessel,
    { L: halfLength } = lines,
    inner = mixed(tone, BLEACH, 0.15 * (vessel.weather ?? 1)),
    places = stations(lines, STATIONS),
    // her side's inner face at a station and a share of the way from just under the deck there to the rail
    within = (side, z, deck, share) => {
      const y = lerp(deck - 0.12, lines.top(z) - 0.02, share),
        [x, , along] = lines.frame(z, lines.uAt(z, y));
      return [side * Math.max(0, x - 0.07), y, along];
    };
  for (let i = 0; i < places.length - 1; i++) {
    const [z0, z1] = [places[i], places[i + 1]];
    if (z1 - z0 < 0.01) continue;
    const middle = (z0 + z1) / 2,
      deck = lines.deck(middle);
    for (const side of [-1, 1]) {
      for (let row = 0; row < BULWARK_ROWS; row++) {
        const mark = TIMBER_MARKS.strake + TIMBER_MARKS.dry + 2 * (row + (side > 0 ? 100 : 110)),
          [low, high] = [row / BULWARK_ROWS, (row + 1) / BULWARK_ROWS],
          corners = [within(side, z0, deck, low), within(side, z0, deck, high), within(side, z1, deck, high), within(side, z1, deck, low)],
          marks = [mark, mark + 1, mark + 1, mark],
          colour = dim(inner, 0.86 + 0.16 * hash(row, 3, 212));
        if (side > 0) board(hull, corners.reverse(), colour, marks.reverse());
        else board(hull, corners, colour, marks);
      }
      if (i % 2 === 0 && Math.abs(middle) < halfLength - 0.6) {
        // a timberhead, up the inside of her planking and a little over the rail; where her side is hollow between its points it stands
        // so much farther in, or it would come out through her planks
        const points = HEAD_POINTS.map(share => within(side, middle, deck, share)),
          [foot, waist, head] = points,
          [x0, x1, x2] = points.map(([x]) => x * side),
          [low, half, high] = HEAD_POINTS;
        let inset = 0.055;
        for (let share = low; share < high; share += 0.05) {
          const [x] = within(side, middle, deck, share),
            chord = share < half ? lerp(x0, x1, (share - low) / (half - low)) : lerp(x1, x2, (share - half) / (high - half));
          inset = Math.max(inset, 0.055 + chord - x * side);
        }
        const stand = [foot, waist, [head[0], head[1] + 0.09, head[2]]].map(([x, y, along]) => [x - side * inset, y, along]);
        sweepTimber(hull, stand, { breadth: 0.11, depth: 0.13, colour: dim(tone, 0.85) });
      }
      if (i % 3 === 1 && Math.abs(middle) < halfLength * 0.7) {
        const [x] = lines.frame(middle, lines.uAt(middle, deck + 0.04));
        parts.iron.box(side * x, deck - 0.01, middle, 0.035, 0.055, 0.16, dim(IRON, 0.3)); // a scupper
      }
    }
  }
  for (const [edge, rise] of [lines.fore, lines.aft, lines.drift]) {
    if (!(rise > 0.05) || !(Math.abs(edge) < halfLength * 0.95)) continue;
    const z = edge + (edge < 0 ? -0.003 : 0.003),
      low = Math.min(lines.top(edge - 0.003), lines.top(edge + 0.003)),
      high = lines.top(z);
    for (const side of [-1, 1]) hull.box(side * (lines.frame(z, 1)[0] - 0.05), low, edge, 0.13, high - low, 0.12, dim(tone, 0.8));
  }
  createShipPlanking(vessel).capRail(hull, vessel, lines);
}

// The bottom of an open boat at height y, from stem to stern and out to her planking: her shell is drawn from outside only,
// so without it the water's surface shows inside her, in her ends and between her bottom boards.
function bilge(gb, lines, zs, y, tone) {
  markTimber(gb, TIMBER_MARKS.along.z);
  surf(
    gb,
    zs.length - 1,
    1,
    (cu, cv) => {
      const z = zs[Math.round(cu * (zs.length - 1))],
        [x, , zz] = lines.frame(z, lines.uAt(z, y));
      return [lerp(x, -x, cv) * 0.97, y, zz];
    },
    tone,
  );
}

// An open boat's inside: her planking seen from within, ribs bent across it, bottom boards, thwarts, and the gunwale over all.
function openInside(parts, vessel, thwarts, boards) {
  const { hull } = parts,
    { lines, hash } = vessel,
    { lining, capRail } = createShipPlanking(vessel),
    { L: halfLength } = lines,
    places = stations(lines, STATIONS),
    light = dim(C(vessel.hull), 1.12),
    rib = dim(light, 0.7);
  lining(hull, vessel, lines);
  for (let z = -halfLength * 0.82; z <= halfLength * 0.84; z += RIB_GAP)
    for (const side of [1, -1]) {
      const bent = [];
      for (let u = 0.03; u <= 1.0001; u += 0.097) {
        const [x, y, along] = lines.frame(z, u);
        bent.push([side * Math.max(0, x - 0.045), y + 0.01, along]);
      }
      sweepTimber(hull, bent, { breadth: 0.045, depth: 0.03, side: [0, 0, 1], colour: rib });
    }
  const floor = vessel.waist + 0.04;
  bilge(hull, lines, places, floor - BOARDS_OVER_BILGE, dim(boards, 0.5));
  for (let x = -0.5; x <= 0.5; x += 0.25) {
    const reach = lines.inner(0, floor);
    if (Math.abs(x) * vessel.beam > reach) continue;
    hull.box(x * vessel.beam * 0.9, floor, 0, 0.2, 0.03, halfLength * 1.15, dim(boards, 0.85 + 0.2 * hash(Math.round(x * 8), 2, 221)));
  }
  const seat = vessel.waist + vessel.rail * 0.55;
  for (const ahead of thwarts) {
    const z = -ahead,
      w = lines.inner(z, seat) * 2 + 0.06;
    hull.box(0, seat, z, w, 0.04, 0.24, dim(light, 0.9));
    for (const s of [-1, 1]) hull.box(s * (w / 2 - 0.05), seat - 0.18, z, 0.06, 0.18, 0.06, rib); // the thwart's knees
  }
  capRail(hull, vessel, lines);
}
