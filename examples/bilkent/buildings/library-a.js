/**
 * Library A. The drum faces the lower road. In the cutaways the entrance, study halls and bridge share a centre line.
 * The lowest service floor and the partitioning of rooms outside the tour are inferred.
 * @module
 */
import { roundPoint } from 'roamwright/geometry/premises/round-loggia.js';
import { crossing, libraryA, DRUM_CENTRE, DRUM_FLOORS } from '../data/library.js';
import { gallery, inalcik, inalcikStudy, lobby, plasticArts, special, yucel } from '../data/library-cellar.js';
import { DRUM, GALLERY, spoke } from '../data/library-curves.js';
import { administration, landingOf, silent, stackHall, studyHall, wingStacks } from '../data/library-floors.js';
import { accessible, catalogue, entrance } from '../data/library-landing.js';
import { reference, referenceEnd } from '../data/reference-hall.js';
import { lattice, shaft } from '../data/library-fronts.js';
import { forUse } from '../house-uses.js';
import { libraryPlan, passage, reading } from '../library.js';
import { PANELS } from '../square.js';

const { name, y, cellars, colour, storeys } = libraryA,
  OAK = 0x3f2a1c,
  // the bars of the glass under the bridge, honey brown in that shade beside the cream pillar (north/49, south-middle/111, 128)
  HONEY = 0x74523a,
  STONE = 0xb2afa6,
  TOWER = 0xbdbbad,
  WHITE = 0xcfcbb6,
  WHITEWASH = { surface: 'paint', colour: 0xe9e1d2, wear: 0.1, dado: null },
  EAST = Math.PI / 2;
// Dark setts in arcs between bands of pale stone, along the walls (north/49, south-middle/111, 128). The planks laid since stop at the steps below (north/15).
const COURT = { ...PANELS, turn: -libraryPlan.turn };
const ANGLE = Math.acos(13.5 / 32.6),
  ROUND = { at: DRUM_CENTRE, from: Math.PI + ANGLE, sweep: -2 * ANGLE };
const curve = Array.from({ length: 49 }, (_, i) => roundPoint(ROUND, 32.6, i / 48));
const drumWall = {
  margin: 0.025,
  windows: { band: true, every: 1.5, sill: 0.96, head: 2.65, sunk: 0.31, panes: [2, 1], frame: 0xecebe6, bar: 0.046 },
  // Leave 20 mm between the fin and the chord end, clear of the exposed end of each ledge.
  fins: { at: [0.04], width: 0.04, out: 0.23, surface: 'metal', colour: 0xd7d6d1 },
  bands: { low: -0.78, high: 0.89, out: 0.55, fall: 0.16, under: 1, surface: 'render', colour },
};
// The glass bows out from the tower wall to meet the straight frame of the double door.
const centre = [-7, crossing.from[1]];
function returnArc(radius, half, side, bays) {
  const from = Math.asin(half / radius),
    arc = { at: centre, from: side * from, sweep: side * (Math.acos(3 / radius) - from) };
  return Array.from({ length: bays + 1 }, (_, i) => roundPoint(arc, radius, i / bays));
}
const [left, right] = [-1, 1].map(side => returnArc(Math.hypot(5.2, 1.65), 1.65, side, 5));
const outline = [
  ...left,
  [-4, -28],
  ...Array.from({ length: 16 }, (_, i) => roundPoint({ at: [-7, -28], sweep: -Math.PI }, 3, (i + 1) / 16)),
  [-10, -32.6],
  [-20.5, -32.6],
  ...curve,
  [-20.5, 36.6],
  [-10, 36.6],
  [-10, 32],
  ...Array.from({ length: 16 }, (_, i) => roundPoint({ at: [-7, 32], from: Math.PI, sweep: -Math.PI }, 3, (i + 1) / 16)),
  [-4, 10.5],
  ...right.slice().reverse(),
];
const ENTRY = {
  at: crossing.from,
  wide: 1.8,
  high: 2.4,
  leaves: 2,
  name: 'main',
  look: { color: HONEY, of: 'wood', panes: [2, 4], handle: 'pull' },
  glazed: { wide: 3, high: 3, across: 5, up: 5, frame: HONEY, bar: 0.065 },
};
const STAIRS = [
  { area: [-18.5, -6.25, -15, -0.4], up: '-z', turns: 1, surface: 'granite', colour: 0x948a80 },
  { area: [-8.8, -28, -5.2, -22.4], up: '-z', turns: 1, surface: 'concrete', colour: WHITE },
  { area: [-8.8, 26, -5.2, 31.8], up: '+z', turns: 1, surface: 'concrete', colour: WHITE },
];
/** The rooms between the drum and the passage of a wing, where the tour shows them. */
const WINGS = {
  1: { north: { ...special, name: 'special' }, south: { ...plasticArts, name: 'plasticArts' } },
  3: {
    north: {
      cut: 'z',
      at: [-19],
      parts: [
        { name: 'catalogueOffice', ...forUse('office') },
        { name: 'periodicals', ...forUse('readingRoom') },
      ],
    },
    south: {
      cut: 'z',
      at: [23],
      parts: [
        { ...administration, name: 'administration', sides: { southPassage: 'open' }, doors: [] },
        { name: 'librarian', ...forUse('office'), doors: [{ to: 'administration', wide: 0.95, look: { of: 'wood', color: 0x96592f } }] },
      ],
    },
  },
  4: Object.fromEntries(
    [
      ['north', 'tz', -1, 'T  Z'],
      ['south', 'pqpr', 1, 'PQ  PR'],
    ].map(([end, name, side, marks]) => [
      end,
      {
        ...wingStacks(side, marks),
        name,
        doors: ['landing', 'stacks'].map(to => ({ to, wide: 1.65, leaves: 2, look: passage.look })),
      },
    ]),
  ),
};
// Every room without a way out of its own opens on the passage.
const onto = (way, told) => (told.parts ? { ...told, parts: told.parts.map(part => onto(way, part)) } : { doors: [way], ...told });

const groundWing = (end, i) => {
  const [room, use, other] = DRUM_FLOORS[i][end],
    first = { name: room, ...forUse(use) },
    office = { name: end + 'Room', ...forUse(other) },
    second = i === cellars && end === 'north' ? { cut: 'z', at: [-25.8], parts: [office, accessible] } : office;
  return { cut: 'z', at: [end === 'north' ? -19 : 23], parts: end === 'north' ? [second, first] : [first, second] };
};

// Both end stairs come up beside a passage running back to the landing.
const wing = (end, i) => {
  const isCoffee = DRUM_FLOORS[i][end][0] === 'coffee',
    isOpen = i === 4, // the stacks take the whole breadth of the wing, passage and all
    way = isOpen ? WINGS[i][end].name : end + 'Passage',
    tower = { name: end + 'Stair', sides: { [way]: 'open' } },
    isTold = Boolean(WINGS[i]);
  return {
    cut: 'x',
    at: isOpen ? [-10] : [-13.3, -10],
    parts: [
      onto(way, WINGS[i]?.[end] ?? groundWing(end, i)),
      !isOpen && {
        name: way,
        sides: { landing: 'open' },
        ...(isTold ? { floor: (i === 1 ? lobby : FIRST).floor, wall: WHITEWASH } : {}),
        things: [
          ...(i === cellars && end === 'north' ? catalogue : []),
          // beside the window at the passage's end
          { thing: 'wallClock', y: 2.2, places: [[-10.8, end === 'north' ? -32.22 : 36.22, end === 'north' ? 0 : Math.PI]] },
        ],
      },
      {
        cut: 'z',
        at: [end === 'north' ? -20 : 23],
        parts:
          end === 'north'
            ? [
                tower,
                {
                  cut: 'z',
                  at: [-13],
                  parts: [
                    { name: 'wc', ...forUse('washroom'), doors: [way] },
                    { name: 'northOffice', use: i === cellars ? 'computerRoom' : 'office', doors: [way] },
                  ],
                },
              ]
            : [
                {
                  name: 'southDesk',
                  use: isCoffee ? 'cafe' : 'studyCorridor',
                  doors: [way, ...(isCoffee ? [{ at: [-4, 13], name: 'cafe', wide: 1.55, leaves: 2, look: passage.look }] : [])],
                },
                tower,
              ],
      },
    ].filter(Boolean),
  };
};

const toBridge = {
  thing: 'roomSign',
  plate: { from: 0, wide: 1, high: 0.25, band: 0.5, color: OAK, second: OAK },
  name: { text: 'B Blok Geçişi', high: 0.065, color: WHITE },
  under: { text: 'To Block B', high: 0.06, color: WHITE },
  y: 2.55,
  places: [[-2.1, 2.1, -EAST]],
};
const FIRST = landingOf(
  ['A BLOK / 1. KAT', 'Yönetim, PN Kitaplar, Süreli Yayınlar'],
  ['BLOCK A / FLOOR 1', 'Office of University Librarian, PN Books, Periodicals'],
);
const SECOND = landingOf(['A BLOK / 2. KAT', 'PR - SK Kitaplar'], ['BLOCK A / FLOOR 2', 'PR - SK Books']);
const LANDINGS = {
  1: lobby,
  2: { ...entrance, doors: [ENTRY] },
  3: { ...FIRST, things: [...FIRST.things, toBridge], doors: [{ at: crossing.from, ...passage }] },
  4: SECOND,
};
const landing = i => ({
  name: 'landing',
  wall: i > cellars ? { surface: 'honedTravertine', slab: [0.9, 0.6], colour: 0xc8b698, wear: 0.15, dado: null } : entrance.wall,
  lamps: entrance.lamps,
  ...(i > cellars ? { columns: { ...entrance.columns, wide: 0.9, colour: 0xac956c } } : {}),
  ...LANDINGS[i],
});
// The gallery lies within the ring in the cellar. On the second floor a reading room runs along the front, past the lift's door.
const middle = i =>
  i === 1
    ? { inset: [[20, GALLERY[0][1]], ...GALLERY, [20, GALLERY.at(-1)[1]]], parts: [gallery, landing(i)] } // prettier-ignore
    : i === 4
      ? {
          cut: 'x',
          at: [-7.1],
          parts: [
            landing(i),
            {
              cut: 'z',
              at: [-2.6],
              parts: [
                { name: 'liftHall', sides: { landing: 'open' }, floor: SECOND.floor, wall: landing(i).wall, lamps: entrance.lamps },
                { ...silent, name: 'silent', doors: [{ to: 'landing', wide: 1.1, along: 0.94, look: passage.look }] },
              ],
            },
          ],
        }
      : landing(i);

const glazed = { wide: 1.65, leaves: 2, high: 2.3, look: { of: 'wood', color: 0x96592f, panes: [1, 1], handle: 'pull' } };
/** The rooms under the windows of the drum. The ground floor has its walls straight, the others follow the ring. */
const drum = i => {
  if (i === 1)
    return {
      ...{ line: spoke(-0.22) },
      parts: [
        yucel,
        {
          line: spoke(0.22),
          parts: [{ line: spoke(0), parts: [{ name: 'bindery', ...forUse('store'), doors: ['landing'] }, inalcikStudy] }, inalcik],
        },
      ],
    };
  if (i === 3) return { ...studyHall, name: 'studyHall', doors: [{ to: 'landing', along: 0.5, ...glazed }] };
  if (i === 4) return { ...stackHall, name: 'stacks', doors: [{ to: 'landing', along: 0.5, ...glazed }] };
  const { north, south, hall: middleHall } = DRUM_FLOORS[i];
  return {
    cut: 'z',
    at: [-7, 10.8],
    parts: [
      reading('northStacks', north[0], i === cellars ? referenceEnd(-1) : undefined),
      reading(middleHall, 'landing', i === cellars ? reference : undefined),
      reading('southStacks', south[0], i === cellars ? referenceEnd(1) : undefined),
    ],
  };
};
const floorOf = i =>
  WINGS[i]
    ? {
        inset: DRUM,
        parts: [drum(i), { cut: 'z', at: [DRUM[2][1], DRUM.at(-3)[1]], parts: [wing('north', i), middle(i), wing('south', i)] }],
      }
    : { cut: 'x', at: [-20.5], parts: [drum(i), { cut: 'z', at: [-7, 10.8], parts: [wing('north', i), middle(i), wing('south', i)] }] };

/** The arc has a band across each bay. The blind half-round ends carry the two back stairs. */
export default {
  ...libraryPlan,
  name,
  y,
  cellars,
  outline,
  front: {
    wall: { surface: 'render', colour, wear: 0.23 },
    windows: null,
    crown: { kind: 'parapet', high: 1.35, colour, surface: 'render' },
  },
  fronts: [
    ...[left, right].flatMap(arc =>
      arc.slice(1).map(([x, z], i) => ({
        near: [(x + arc[i][0]) / 2, (z + arc[i][1]) / 2],
        storeys: [cellars],
        wall: { surface: 'wood', colour: HONEY },
        margin: 0.01,
        windows: { band: true, every: 1, sill: 0.08, head: 3, sunk: 0.07, panes: [1, 5], frame: HONEY, bar: 0.05 },
      })),
    ),
    ...curve.slice(1).flatMap(([x, z], i) => {
      const near = [(x + curve[i][0]) / 2, (z + curve[i][1]) / 2];
      return [
        { near, ...drumWall },
        { near, storeys: [1], windows: drumWall.windows },
      ];
    }),
    // Locate each blind stair wall at the middle of its chord. At the ends a vertex also belongs to a window wall.
    ...outline.flatMap(([x, z], i) => {
      const [u, v] = outline[(i + 1) % outline.length];
      return Math.min(x, u) >= -10 && (Math.max(z, v) <= -28 || Math.min(z, v) >= 32)
        ? [
            {
              near: [(x + u) / 2, (z + v) / 2],
              wall: { colour: TOWER },
              crown: { kind: 'parapet', high: 1.35, surface: 'render', colour: TOWER },
            },
          ]
        : [];
    }),
    ...[
      [-4, -14],
      [-4, 18],
    ].map(near => ({ near, windows: { every: 2.6, width: 1.5, panes: [2, 2], frame: OAK } })),
    ...[
      [-15, -32.6],
      [-15, 36.6],
      [-20.5, -30.2],
      [-20.5, 34.2],
    ].map(near => ({
      near,
      wall: { surface: 'travertine' },
      margin: 0.55,
      windows: { ...lattice, every: 2.05, width: 1.72, panes: [4, 7] },
    })),
    { near: crossing.from, wall: { surface: 'stone', colour: STONE } },
    // the reading room over the entrance looks across to Block B
    ...[[-4, 8.6], [-4, 12], crossing.from, ...[left, right].flatMap(arc => arc.slice(1).map(([x, z], i) => [(x + arc[i][0]) / 2, (z + arc[i][1]) / 2]))].map(near => ({ near, storeys: [4], windows: { band: true, every: 1.5, sill: 0.95, head: 2.35, sunk: 0.2, panes: [1, 1], frame: OAK, bar: 0.05 } })), // prettier-ignore
  ],
  lifts: [{ area: [-7, -6.6, -4.6, -4.25], door: '+z', wide: 1.1, look: { case: { of: 'wood', color: OAK } } }],
  storeys: storeys.map((height, i) => ({
    height,
    stairs: i < storeys.length - 1 ? STAIRS : [],
    rooms: floorOf(i),
  })),
};

// Both courses turn with the glass and run straight across the walk below the bridge.
const threshold = [...left.slice().reverse(), ...right];
function canopy(under, thick, lip) {
  const half = crossing.wide / 2 + lip,
    radius = 6.6 + lip;
  return {
    outline: [
      ...threshold,
      ...returnArc(radius, half, 1, 16).reverse(),
      [crossing.to[0], centre[1] + half],
      [crossing.to[0], centre[1] - half],
      ...returnArc(radius, half, -1, 16),
    ],
    surface: 'render',
    colour,
    under,
    thick,
  };
}

/** The bridge stands on the level of the first landing. The ground passage continues under it. */
export const around = {
  bridges: [crossing],
  porches: [canopy(3.12, 0.63, 0), canopy(3.75, 0.4, 0.12)],
  colonnades: [
    {
      line: [
        [-4.02, 11.56],
        [-4.02, 10.56],
      ],
      column: { ...shaft, broad: 1, flutes: 28 },
      beam: null,
      foot: -0.5,
      high: 12.2,
      surface: 'render',
      colour: 0xe2ddd3,
    },
    {
      line: [
        [-1.18, -0.5],
        [-1.18, 4.7],
      ],
      high: 3,
      every: 6,
      column: { kind: 'fluted', broad: 0.46 },
      beam: { high: 0.12, deep: 0.54 },
      surface: 'stone',
      colour: 0xd7d3ca,
    },
  ],
  aprons: [
    // the court between the two blocks, open to the walls on both sides of the bridge
    {
      outline: [
        [-4, -34],
        [4.6, -34],
        [4.6, -6],
        [-4, -6],
      ],
      follows: true,
      ...COURT,
    },
    {
      outline: [
        [-4, 15.5],
        [1.1, 15.5],
        [1.1, 27.4],
        [-4, 27.4],
      ],
      follows: true,
      ...COURT,
    },
    {
      outline: [...threshold, [-4, 15.5], [1.1, 15.5], [1.1, 10.8], [3.65, 10.8], [3.65, -6], [-4, -6]],
      y: 0,
      ...COURT,
    },
  ],
  things: [
    { thing: 'wallName', letters: { text: 'KÜTÜPHANE', high: 0.35, fit: 3.6, color: OAK }, y: 3.225, places: [[1.5, 3.651]] },
    { thing: 'roundBin', places: [[3.16, 5.4]] },
  ],
};

/** Views from the passage, the entry and an upper hall. */
export const views = [
  { name: 'front', eye: [1.3, 1.7, 14], look: [-1.8, 2.7, 2.1] },
  { name: 'hall', eye: [-7, 1.65, 2.1], look: [-1, 1.45, 2.1] },
  { name: 'reference', eye: [-28.5, 1.65, 1.9], look: [-19, 1.1, 1.9] },
  { name: 'bridge', eye: [-3.7, 6.15, 2.1], look: [4, 6, 2.1] },
  { name: 'stacks', eye: [-21.7, 9.75, 1.9], look: [-37, 9.4, 1.9] },
  { name: 'gallery', eye: [-12.9, -1.9, 4.1], look: [-2.5, -2.35, 4.1] },
  { name: 'cellar lobby', eye: [-15.8, -1.95, 11.2], look: [-20, -2.1, 0] },
  { name: 'collection', eye: [-21.9, -1.95, -13.4], look: [-28.4, -2.2, -3] },
  { name: 'white shelves', eye: [-27.6, -1.95, 7.4], look: [-31.5, -2.5, 20] },
  { name: 'files', eye: [-14.2, -1.95, -10.6], look: [-17, -2.4, -28] },
  { name: 'drawers', eye: [-14.1, -1.95, 21.4], look: [-17, -2.6, 32] },
  { name: 'first landing', eye: [-13.4, 6.15, 3.4], look: [-20.5, 5.95, 1.9] },
  { name: 'study hall', eye: [-31, 6.15, 1.9], look: [-20.5, 5.8, 1.9] },
  { name: 'carrels', eye: [-33, 6.15, 6], look: [-33, 5.6, -12] },
  { name: 'administration', eye: [-13.9, 6.15, 14], look: [-15.6, 5.8, 23] },
  { name: 'silent reading', eye: [-5.1, 9.75, 12.6], look: [-5.2, 9.2, 0] },
  { name: 'second stacks', eye: [-10.85, 9.75, 31.6], look: [-11.3, 9.4, 15] },
];
