/**
 * The mosque of Doğramacızade Ali Paşa by Erkut Şahinbaş, 2008 (OpenStreetMap relation 6288828; map data © OpenStreetMap contributors, ODbL), in
 * metres from the middle of its hall, z towards Mecca. Drawn after `known` below; what nobody could look up is in `guessed`.
 *
 * @module
 */
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { mirrorPlaces } from 'roamwright/math/plane/turned.js';
import { SITE } from '../mosque/site.js';
import * as inside from '../mosque-inside.js';

const STONE = { surface: 'mottledTravertine', colour: 0xe7ecf6, wear: 0.15 },
  CONCRETE = { surface: 'concrete', colour: 0xc3d6e9, wear: 0.2 },
  BRONZE = 0xd6c79e,
  TIMBER = 0xa87442,
  PALE = 0xc6c7bf, // weathered metal of the roofs round the court
  BLACK = 0x34363a,
  REVEAL = { of: 'stone', color: STONE.colour, trim: 0, jamb: 0.035 },
  GRANITE = { surface: 'granite', colour: BLACK, wear: 0.15 },
  PAVING = {
    surface: 'flags',
    colour: 0xa3a29c,
    wear: 0.08,
    stripes: { surface: 'flags', colour: 0x3c3e40, wide: [4.6, 0.5], along: 'x' },
  },
  { RISE } = inside,
  STEPS = {
    count: 3,
    tread: 0.32,
    landing: 1.1,
    width: 2.1,
    surface: 'granite',
    colour: 0xc5c8d0,
    wear: 0.24,
    rail: { colour: 0x716b5f, thick: 0.038 },
  },
  PORTAL_STEPS = { ...STEPS, width: 13.4, tread: 0.35, landing: 2.3, returns: true },
  // The pebble courses run towards the door. Narrow transverse drains interrupt them between the tree beds.
  COURT_FLOOR = {
    ...PAVING,
    stripes: null,
    colour: 0xc6c9cc,
    wear: 0.16,
    seed: 2,
    inlays: [
      ...[-7.5, -6.3, -4.5, -2.7, -0.9, 0.9, 2.7, 4.5, 6.3, 7.5].map(x => ({ line: [[x, -48.25], [x, -28.95]], wide: 0.155, surface: 'gravel', colour: 0xfffdf8, wear: 0.07 })), // prettier-ignore
      ...[-1, 1].flatMap(side =>
        [-1, 1].map(end => ({
          line: [[side * 6.55, -38.6 + end * 5.45], [side * 10.5, -38.6 + end * 1.5]], // prettier-ignore
          wide: 0.18,
          ...GRANITE,
        })),
      ),
      ...[-44.05, -38.6, -33.15].map(z => ({ line: [[-6.55, z], [6.55, z]], wide: 0.15, ...GRANITE })), // prettier-ignore
      ...[-43.2, -34].map(z => ({ line: [[-8.25, z], [8.25, z]], wide: 0.105, surface: 'grate', colour: 0x41444a })), // prettier-ignore
    ],
  };

// the washing wing: metres along it from its foot, and across it towards the bier court
const { wing } = inside,
  WING = 7.9,
  OUTER = wing(19.384, WING); // where the wing's wall towards the court comes to the building's edge

// The ground walks are part of the open square. Only the doors behind them lead indoors.
const WALK_FLOOR = { ...PAVING, stripes: null, colour: 0xbfc4c9, wear: 0.18 },
  GALLERY = { openFront: true, sides: { court: 'open' }, ceiling: CONCRETE, lamps: null };

const HALL = { x: 14.05, south: 14.05, north: -10.25 },
  REAR = -18.95, // the wall between the back of the hall and the entrance
  COURT = { x: 10.4, south: -28.95, north: -48.25 },
  mirrored = outline => outline.map(([x, z]) => [-x, z]).toReversed();

const TOWER = [[14.05, -18.95], [14.05, -28.95], [10.5, -28.95], [6, -24], [6, -18.95]], // prettier-ignore
  ENTRY = [[-6, -24], [-6, REAR], [6, REAR], [6, -24], [10.5, COURT.south], [-10.5, COURT.south]], // prettier-ignore
  WALK = [[COURT.x, COURT.north], [COURT.x, COURT.south], [HALL.x, COURT.south], [HALL.x, COURT.north]], // prettier-ignore
  OPEN_COURT = [[-COURT.x, COURT.north], [-COURT.x, COURT.south], [COURT.x, COURT.south], [COURT.x, COURT.north]], // prettier-ignore
  BACK = [[-14.05, REAR], [-14.05, -13.35], [-7.7, -13.35], [-7.7, HALL.north], [14.05, HALL.north], [14.05, REAR]], // prettier-ignore
  NAVE = [[-14.05, HALL.north], [-14.05, HALL.south], [14.05, HALL.south], [14.05, HALL.north]], // prettier-ignore
  // the north block, its eastern half
  NORTH_STAIR = [[4, COURT.north], [14.05, COURT.north], [14.05, -49.45], [18.85, -53.95], [4, -53.95]], // prettier-ignore
  // Only the passage below the seminar rooms flares out from the court. Its two cheeks are also the stair walls.
  CHEEK = [[2.12, COURT.north], [2.28, -48.93], [2.62, -49.62], [3.13, -50.25], [3.76, -50.8], [4, -51.08]], // prettier-ignore
  LOWER_STAIR = [...CHEEK.toReversed(), ...NORTH_STAIR.slice(1)],
  NORTH_ROOM = [[4, -53.95], [18.85, -53.95], [18.85, -63.9], [4, -63.9]], // prettier-ignore
  NORTH_FRONT = [[4, -63.9], [14.05, -63.9], [14.05, -69.85], [4, -69.85]], // prettier-ignore
  PASSAGE = [[-4, -63.9], [-4, COURT.north], [4, COURT.north], [4, -63.9]], // prettier-ignore
  PORTAL = [[-4, -69.85], [-4, -63.9], [4, -63.9], [4, -69.85]]; // prettier-ignore

const SLOTS = {
  width: 0.42,
  group: 1,
  sill: 0.7,
  head: 2.9,
  span: 2,
  sunk: 0.22,
  panes: [1, 1],
  bar: 0.04,
  frame: 0x3a3632,
};

/** Hall, court and north block on one floor, women's gallery and walks over them. */
export default {
  name: 'Doğramacızade Ali Paşa Camii',
  ...SITE,
  outline: [
    [-14.05, -69.85], [-14.05, -63.9], [-18.85, -63.9], [-18.85, -53.95], [-14.05, -49.45], [-14.05, -13.35], [-7.7, -13.35], [-7.7, -10.25],
    [-14.05, -10.25], [-14.05, 14.05], [14.05, 14.05], [14.05, -4.45], [26.9, -18.05], [23.7, -21.05], [37.1, -35.15], [18.85, -52.2],
    [18.85, -63.9], [14.05, -63.9], [14.05, -69.85],
  ], // prettier-ignore
  style: {
    floor: { surface: 'stone', colour: 0xb9ae9a, wear: 0.15 },
    wall: { surface: 'travertine', colour: 0xddd2bd, wear: 0.05 },
    ceiling: { surface: 'paint', colour: 0xe8e2d4 },
    lamps: { every: 4.2, colour: 0xffe0b0, power: 0.55 },
    door: { color: 0x6b4526 },
    rail: { high: 1, colour: 0xd1dce6, hand: 0xb4b7b6, filled: true },
    dressing: null,
  },
  storeys: [
    {
      name: 'ground',
      height: 4.2,
      rooms: [
        {
          name: 'hall',
          floorRise: RISE,
          outline: NAVE,
          things: inside.HALL,
          ceiling: 'open',
          floor: {
            surface: 'cloth',
            colour: 0xa98c63,
            wear: 0.1,
            stripes: { surface: 'cloth', colour: 0xcfc2a6, wide: [1.08, 0.12], along: 'x' },
          },
        },
        {
          name: 'back',
          floorRise: RISE,
          outline: BACK,
          things: inside.BACK,
          columns: { at: [-4.2, 4.2, 9.2].map(x => [x, -10.5]), wide: 0.4, round: true },
          sides: { hall: 'open' },
          floor: {
            surface: 'cloth',
            colour: 0xa98c63,
            wear: 0.1,
            stripes: { surface: 'cloth', colour: 0xcfc2a6, wide: [1.08, 0.12], along: 'x' },
          },
          ceiling: { surface: 'wood', colour: TIMBER, high: 3.5 },
          doors: [{ to: 'garden', at: [14.05, -17.15], steps: STEPS, wide: 1.5, high: 2.4, leaves: 2, name: 'side' }],
        },
        {
          name: 'entry',
          floorRise: RISE,
          outline: ENTRY,
          things: inside.ENTRY,
          ceiling: { surface: 'wood', colour: TIMBER, high: 3.6 },
          doors: [
            { to: 'back', wide: 3, high: 2.7, leaves: 2 },
            {
              to: 'court',
              at: [0, COURT.south],
              wide: 2.7,
              high: 2.85,
              leaves: 2,
              name: 'main',
              steps: PORTAL_STEPS,
              look: {
                of: 'wood',
                color: 0xeab376,
                metal: 0x46352a,
                panes: [1, 1],
                fill: 'panel',
                stile: 0.21,
                foot: 0.34,
                thick: 0.075,
                jamb: 0.1,
                trim: 0.07,
                handle: 'pull',
                grip: 1.19,
                straps: 0.85,
                fret: { each: 0.23, broad: 0.018, wood: 0xffd197 },
              },
            },
            { to: 'west stairs', at: [-6, -21.4], wide: 1.4, steps: STEPS, leaves: 2 },
            { to: 'east stairs', at: [6, -21.4], wide: 1.4, steps: STEPS, leaves: 2 },
          ],
        },
        {
          name: 'west stairs',
          outline: mirrored(TOWER),
          things: inside.mirroredThings(inside.TOWER),
          doors: [{ to: 'west walk', wide: 1.2 }],
        },
        { name: 'east stairs', outline: TOWER, things: inside.TOWER, doors: [{ to: 'east walk', wide: 1.2 }] },
        {
          name: 'court',
          outline: OPEN_COURT,
          sky: true,
          floor: COURT_FLOOR,
        },
        { name: 'west walk', outline: mirrored(WALK), sky: true, floor: WALK_FLOOR, things: inside.mirroredThings(inside.WALK) },
        { name: 'east walk', outline: WALK, sky: true, floor: WALK_FLOOR, things: inside.WALK },
        {
          name: 'garden',
          outline: [[14.05, -4.45], [26.9, -18.05], wing(0, 0), wing(0, WING), wing(5.15, WING), [14.05, -30.35]], // prettier-ignore
          sky: true,
          floor: { surface: 'flags', colour: 0xa19d92, wear: 0.12 },
        },
        {
          name: 'bier court',
          outline: [[14.05, -49.45], [14.05, -30.35], wing(5.15, WING), wing(14.96, WING), [14.7, -50.06]], // prettier-ignore
          sky: true,
          floor: { surface: 'flags', colour: 0x9b9a95, wear: 0.1 },
        },
        {
          name: 'ablutions',
          things: inside.ABLUTIONS,
          outline: [wing(0, WING), wing(0, 0), wing(13, 0), wing(13, WING)], // prettier-ignore
          floor: { surface: 'flags', colour: 0x8f8f8b, wear: 0.05 },
          rooflights: {
            at: Array.from({ length: 7 }, (_, i) => [...wing(1.4 + 1.7 * i, 3.95), 1.05]),
            round: true,
            high: 0.4,
            frame: 0.12,
          },
          doors: [
            { to: 'garden', wide: 2, high: 2.6, leaves: 2 },
            { to: 'bier court', at: [23.6, -32.5], wide: 1.6, high: 2.6, leaves: 2 },
            { to: 'closets', wide: 1.2 },
          ],
        },
        {
          name: 'closets',
          outline: [wing(13, WING), wing(13, 0), [37.1, -35.15], OUTER], // prettier-ignore
          use: 'washroom',
        },
        {
          name: 'outlook',
          outline: [[14.7, -50.06], wing(14.96, WING), OUTER, [18.85, -52.2], [18.85, -53.95]], // prettier-ignore
          sides: { 'bier court': 'open' },
          floor: { surface: 'flags', colour: 0x9b9a95, wear: 0.1 },
          ceiling: CONCRETE,
          lamps: { every: 3.2, power: 0.22 }, // half out of doors
          doors: [
            { at: [28.2, -43.4], wide: 3.2, high: 3.2, kind: 'open', name: 'outlook 1' },
            { at: [24.9, -46.5], wide: 3.2, high: 3.2, kind: 'open', name: 'outlook 2' },
            { at: [21.6, -49.6], wide: 3.2, high: 3.2, kind: 'open', name: 'outlook 3' },
          ],
        },
        {
          name: 'passage',
          outline: [PASSAGE[0], ...mirrored(CHEEK), ...CHEEK, PASSAGE[3]],
          things: inside.PASSAGE,
          floor: WALK_FLOOR,
          lamps: null,
          ceiling: { ...CONCRETE, high: 3.72 },
          doors: [
            { to: 'court', wide: 3.36, high: 3.5, kind: 'open', name: 'court', look: REVEAL },
            { to: 'portal', wide: 5, high: 3.7, kind: 'open', look: REVEAL },
            { to: 'west north stairs', wide: 1.4, leaves: 2 },
            { to: 'east north stairs', wide: 1.4, leaves: 2 },
            { to: 'west room', wide: 1.6, leaves: 2 },
            { to: 'east room', wide: 1.6, leaves: 2 },
          ],
        },
        { name: 'west north stairs', outline: mirrored(LOWER_STAIR) },
        { name: 'east north stairs', outline: LOWER_STAIR },
        {
          name: 'west room',
          outline: mirrored(NORTH_ROOM),
          things: inside.SYNAGOGUE,
        },
        {
          name: 'east room',
          outline: NORTH_ROOM,
          things: inside.CHURCH,
        },
        {
          name: 'portal',
          outline: PORTAL,
          floor: WALK_FLOOR,
          ceiling: { surface: 'wood', colour: TIMBER, high: 3.8 },
          doors: [{ at: [0, -69.85], wide: 5, high: 3.7, kind: 'open', look: REVEAL, name: 'north' }, 'west office', 'east office'],
        },
        { name: 'west office', outline: mirrored(NORTH_FRONT), use: 'office' },
        { name: 'east office', outline: NORTH_FRONT, use: 'office' },
      ],
      stairs: [
        { area: [-13.3, -27.5, -10.7, -19.7], up: '+z', turns: 1, wide: 1.25, rail: { filled: true } },
        { area: [10.7, -27.5, 13.3, -19.7], up: '+z', turns: 1, wide: 1.25, hand: -1, rail: { filled: true } },
        { area: [6.4, -53, 13.6, -50.4], up: '+x', turns: 1, wide: 1.25, rail: { filled: true } },
      ],
    },
    {
      name: 'upper',
      height: 3.8,
      outline: [
        [-14.05, -69.85], [-14.05, -63.9], [-18.85, -63.9], [-18.85, -53.95], [-14.05, -49.45], [-14.05, -13.35], [-7.7, -13.35], [-7.7, -10.25],
        [-14.05, -10.25], [-14.05, 14.05], [14.05, 14.05], [14.05, -49.45], [18.85, -53.95], [18.85, -63.9], [14.05, -63.9], [14.05, -69.85],
      ], // prettier-ignore
      rooms: [
        {
          name: 'high hall',
          over: 'hall',
          outline: NAVE,
          ceiling: { surface: 'wood', colour: TIMBER },
          lamps: null,
          lantern: {
            ...{ foot: 11.2, eye: 5.25, rise: 5.2, drum: 1.3, tiers: 2, star: 2 },
            lining: { colour: 0xb07d48 },
            beams: { colour: 0x7d5230, broad: 0.22 },
            roof: { colour: BRONZE, bands: 22, wear: 0.1 },
            steel: { colour: 0x4a4744 },
            dome: {
              high: 5.3,
              ribs: 16,
              rings: 7,
              braced: true,
              broad: 0.15,
              colour: 0xc4af85,
              glass: 0x243043,
              glow: 0.08,
              panes: [
                [0x4c81b1, 0x0f2377, 0x132a80, 0x4c81b1],
                [0x1f4892, 0x0d1f71, 0x183e8a, 0x1f4892],
                [0x12216d, 0x26569d, 0x3378aa, 0x12216d],
                [0x718bbc, 0x245397, 0x133286, 0x718bbc],
                [0x132978, 0x315ca6, 0x245397, 0x132978],
                [0x4383b5, 0x102877, 0x143888, 0x4383b5],
                [0x192e58, 0x152341, 0x152341, 0x192e58],
                [0x0a1635, 0x0a1635, 0x0a1635, 0x0a1635],
              ],
            },
          },
        },
        {
          name: 'gallery',
          outline: BACK,
          things: inside.GALLERY,
          sides: { 'high hall': 'open' },
          floor: { surface: 'cloth', colour: 0xa98c63, wear: 0.1 },
          ceiling: { surface: 'wood', colour: TIMBER },
        },
        {
          name: "women's room",
          outline: ENTRY,
          things: inside.WOMEN,
          floor: { surface: 'cloth', colour: 0xa98c63, wear: 0.1 },
          doors: [
            { to: 'gallery', wide: 2.4, leaves: 2 },
            { to: 'upper west stairs', at: [-6, -21.4], wide: 1.2 },
            { to: 'upper east stairs', at: [6, -21.4], wide: 1.2 },
          ],
        },
        {
          name: 'upper west stairs',
          outline: mirrored(TOWER),
          things: inside.mirroredThings(inside.TOWER),
          doors: [{ to: 'upper west walk', wide: 1.2 }],
        },
        { name: 'upper east stairs', outline: TOWER, things: inside.TOWER, doors: [{ to: 'upper east walk', wide: 1.2 }] },
        { name: 'court', outline: OPEN_COURT, sky: true, over: 'court' },
        { name: 'upper west walk', outline: mirrored(WALK), ...GALLERY },
        { name: 'upper east walk', outline: WALK, ...GALLERY },
        {
          name: 'landing',
          outline: PASSAGE,
          sides: { court: 'open' },
          things: inside.LANDING,
          doors: [
            'upper west north',
            'upper east north',
            { to: 'west seminar', wide: 1.4, leaves: 2 },
            { to: 'east seminar', wide: 1.4, leaves: 2 },
            { to: 'north seminar', wide: 1.4, leaves: 2 },
          ],
        },
        { name: 'upper west north', outline: mirrored(NORTH_STAIR), doors: ['upper west walk'] },
        { name: 'upper east north', outline: NORTH_STAIR, doors: ['upper east walk'] },
        { name: 'west seminar', outline: mirrored(NORTH_ROOM), use: 'seminarRoom' },
        { name: 'east seminar', outline: NORTH_ROOM, use: 'seminarRoom' },
        { name: 'north seminar', outline: [[-14.05, -69.85], [-14.05, -63.9], [14.05, -63.9], [14.05, -69.85]], use: 'seminarRoom' }, // prettier-ignore
      ],
    },
  ],
  front: {
    wall: STONE,
    thick: 0.5,
    windows: null,
    crown: { kind: 'parapet', high: 0.45, out: 0.05, ...STONE },
  },
  fronts: [
    { near: [0, 14.05], storeys: [0], windows: { ...SLOTS, at: [4.6, 8.4, 19.7, 23.5] } },
    { near: [-14.05, 2], storeys: [0], windows: { ...SLOTS, at: [4, 8.4, 12.8, 17.2, 21.4] } },
    { near: [14.05, 5], storeys: [0], windows: { ...SLOTS, at: [4, 8.4, 12.8, 16] } },
    { near: [-18.85, -59], storeys: [0], windows: { ...SLOTS, at: [5], width: 2.1, sill: 0.78, head: 2.12, sunk: 0.43 } },
    { near: [18.85, -58], storeys: [0], windows: { ...SLOTS, at: [5], width: 2.1, sill: 1, head: 1.95, sunk: 0.43 } },
    { near: [-9, -69.85], windows: { ...SLOTS, at: [2.4, 5, 7.6, 20.5, 23.1, 25.7], sill: 0.8, head: 3, span: 1 } },
    // the court's own walls
    { near: [0, COURT.south], windows: null, base: { high: 0.42, out: 0.04, ...STONE, colour: 0xb9b4a9 }, crown: { kind: 'none' } },
    { near: [0, COURT.north], storeys: [1], wall: CONCRETE, crown: { kind: 'none' } },
    { near: [0, COURT.north], storeys: [0], crown: { kind: 'none' } },
    { near: [COURT.x, -38], crown: { kind: 'none' } },
    { near: [-COURT.x, -38], crown: { kind: 'none' } },
  ],
  roof: { kind: 'flat', surface: 'gravel', colour: 0x8d7f6c, wear: 0.4 },
};

/** What stands round it and in its open courts. */
export const around = {
  towers: [
    {
      at: [17.6, -14.95],
      wide: 3.3,
      cut: 0.16,
      wall: STONE,
      stages: [
        { to: 13.5, wide: 3.1, step: 0.25, slots: [{ from: 4.5, to: 11.5, wide: 0.24 }, { from: 11.5, to: 12.6, wide: 0.7 }] }, // prettier-ignore
        { to: 35, wide: 1.95, slots: [{ from: 23, to: 31.6, wide: 0.25, sunk: 0.18, glow: 0.92 }, { from: 31.6, to: 32.4, wide: 0.64, sunk: 0.18, glow: 0.92 }] }, // prettier-ignore
      ],
      balconies: [{ up: 15.4, wide: 1.3, out: 0.75 }],
      cap: { high: 4.5, tip: 0.53, out: 0, colour: 0x393b42, ends: 'crescent' },
    },
  ],
  eaves: [
    // A deep travertine fascia with exposed ribs spans the garden side.
    {
      line: [[-HALL.x, COURT.north], [-HALL.x, COURT.south]], // prettier-ignore
      y: 6.45,
      out: 1.65,
      fall: 0,
      thick: 1.92,
      ...STONE,
      ribs: { every: 0.98, broad: 0.12, deep: 0.27, ...CONCRETE },
      under: CONCRETE,
    },
    {
      line: [[-10.4, -28.95], [-10.4, -48.25], [10.4, -48.25], [10.4, -28.95]], // prettier-ignore
      closed: true,
      ...{ y: 7.85, out: 2.3, back: 1.2, fall: 0.2, thick: 0.18, colour: PALE, seams: 0.55 },
      ribs: { every: 1.2, broad: 0.14, deep: 0.34, surface: 'concrete', colour: 0x98aabb },
      under: { surface: 'concrete', colour: 0xa2c0e3 },
      glow: { colour: 0xffbd60, bright: 0.96, wide: 0.19, offset: 0.46 },
    },
  ],
  walls: [
    // The landing runs through the flared reveal. Keep the facing just below its paving.
    { line: [[9.85, -29.3], [-9.85, -29.3]], high: 6.65, thick: 0.7, ...STONE, sunk: 0, cap: null, openings: [{at: [0, -29.3], wide: 2.84, from: RISE - 0.02, to: RISE + 2.92, splay: 0.84}] }, // prettier-ignore
    // the screen before the north front, its gate as deep as a porch
    {
      line: [[-14.05, -72.5], [14.05, -72.5]], // prettier-ignore
      ...{ high: 8.65, thick: 1.94, ...STONE },
      openings: [{ at: [0, -72.5], wide: 5, to: 5.5 }],
    },
    // between the garden and the bier court
    { line: [wing(5.15, WING), [14.05, -30.35]], high: 2.7, ...STONE, openings: [{ at: [17.5, -31], wide: 1.6, to: 2.2 }] },
  ],
  colonnades: [0, 4.2].flatMap(foot =>
    // The centre is a passage from the garden. The upper piers stand behind the closed parapet.
    mirrorPlaces([
      [10.82, 0],
      [13.78, 0],
    ]).map(([x]) => ({
      line: [[x, COURT.south], [x, COURT.north]], // prettier-ignore
      ...{ foot, high: foot ? 3.1 : 3.55, every: 11.4, overhang: 3.95 },
      column: { kind: 'slant', broad: 2.8, deep: foot ? 0.54 : 1.32, slant: Math.sign(x) * Math.atan(0.5) },
      beam: { high: foot ? 0.58 : 0.36, deep: 1.36 },
      ...CONCRETE,
    })),
  ),
  aprons: [
    { outline: [[-24, -52], [-24, -26], [-14.05, -26], [-14.05, -52]], y: 0, surface: 'flags', colour: 0xa19d92, wear: 0.15 }, // prettier-ignore
    { outline: [[-14.05, -84], [-14.05, -69.85], [14.05, -69.85], [14.05, -84]], y: 0, surface: 'flags', colour: 0xa19d92, wear: 0.15 }, // prettier-ignore
  ],
  things: [
    { thing: 'doormat', wide: 2.22, deep: 1.56, cloth: BLACK, y: RISE, places: [[0, -30.23]] },
    { thing: 'starRoundel', wide: 1.82, points: 16, skip: 7, rings: 2, line: 0.035, of: 'stone', color: 0xf2ebdb, figure: 0xd6ac52, y: RISE + 1.92, places: mirrorPlaces([[4.4, COURT.south - 0.7, Math.PI]]) }, // prettier-ignore
    { thing: 'frettedScreen', wide: 4.5, high: 0.94, frame: 0.048, foot: 0, each: 0.22, broad: 0.018, wood: 0xf1d389, y: RISE + 3.95, places: [[0, COURT.south - 0.715, Math.PI]] }, // prettier-ignore
    { thing: 'starRoundel', wide: 1.58, points: 12, skip: 5, rings: 3, line: 0.045, of: 'stone', color: 0xe0d9c9, figure: 0xb6afa0, y: 3.15, places: mirrorPlaces([[4.55, -73.49, Math.PI]]) }, // prettier-ignore
    { thing: 'planter', wide: 9.6, deep: 0.96, high: 0.2, color: 0xcec7b5, plant: { shape: 'box', wide: 9.42, deep: 0.82, high: 0.43, stem: 0, long: 0.06, shaggy: 0.15, leaf: 0x456334 }, places: mirrorPlaces([[8.85, -74.02]]) }, // prettier-ignore
    { thing: 'planter', wide: 1.94, high: 0.29, wall: 0.24, rim: 0.025, of: 'polished', color: 0x50514a,
      plant: { shape: 'box', wide: 1.34, deep: 1.34, high: 0.16, stem: 0, long: 0.046, shaggy: 0.23, leaf: 0x889748 },
      places: mirrorPlaces([[5.65, -34], [5.65, -43.2]]) }, // prettier-ignore
    // low lamps along the ways and before the walls
    { thing: 'pathLamp', places: [...mirrorPlaces([[9.4, -80], [9.4, -75.4], [4.2, -80], [4.2, -75.4]]).map(([x, z]) => [x, z]), ...[-50, -44.6, -39.2, -33.8, -28.4].map(z => [-22.4, z])] }, // prettier-ignore
    {
      thing: 'pathLamp',
      high: 0.55,
      places: [
        [24.6, -17.6],
        [21.4, -14.3],
        [16, -34],
        [16, -44.6],
      ],
    },
    // The skew of each pier brings its courtyard face 33 cm towards the prayer hall.
    {
      thing: 'stoneBench',
      wide: 2.64,
      deep: 0.42,
      stone: 0xbec9d3,
      places: mirrorPlaces([9.91, 12.87].flatMap(x => [[x, -33.97, -Math.PI / 2], [x, -42.57, -Math.PI / 2]])), // prettier-ignore
    },
    { thing: 'brimBasin', wide: 1.7, deep: 7.25, high: 0.1, rim: 0.085, color: BLACK, places: mirrorPlaces([[5.65, -38.6]]) },
    { thing: 'drumSeat', wide: 0.34, high: 0.49, of: 'polished', color: 0x565c62, places: mirrorPlaces([-34.85, -36.1, -37.35, -38.6, -39.85, -41.1, -42.35].map(z => [7.06, z])) }, // prettier-ignore
    { thing: 'plinth', wide: 2.3, deep: 0.85, high: 0.95, of: 'polished', color: BLACK, places: [[17.4, -36.2, 0], [17.4, -39.2, 0], [17.4, -42.2, 0]] }, // prettier-ignore
    {
      thing: 'wallName',
      text: 'DOĞRAMACIZADE ALİ PAŞA CAMİİ',
      high: 0.235,
      of: 'glow',
      stroke: 0.2,
      color: 0xb7aa91,
      y: RISE + 5.35,
      places: [[0, COURT.south - 0.7, Math.PI]],
    },
  ],
};

// trees set by hand in a piece of ground, `apart` metres from one another, never in a line
function* scattered([x0, z0, x1, z1], apart, seed) {
  const random = mulberry32(seed);
  for (let x = x0; x < x1; x += apart)
    for (let z = z0; z < z1; z += apart) if (random() < 0.8) yield [x + random() * apart, z + random() * apart];
}

/** The light yellow-green leaves and pale trunks of the court, seen against the black granite. */
export const growth = { ash: { greens: [0x929c4a, 0x879543, 0x99a44e, 0x818c40, 0x949f46], wood: 0xb6aa8b } };

/** What grows there: four young ashes in the court's black beds, pines towards the boulevard, the young trees of the park in the west. `[x, z]` in the plan's frame. */
export const trees = [
  { kind: 'ash', size: 0.57, places: [[-5.65, -34], [5.65, -43.2]] }, // prettier-ignore
  { kind: 'ash', size: 0.52, places: [[5.65, -34], [-5.65, -43.2]] }, // prettier-ignore
  { kind: 'pine', size: 0.95, places: [...scattered([-24, 46, 72, 84], 8, 3), ...scattered([60, -58, 88, 46], 8.5, 5)] },
  { kind: 'conifer', size: 0.7, places: [...scattered([-88, -20, -58, 44], 15, 7), ...scattered([-70, -112, 60, -98], 14, 9)] },
  { kind: 'broadleaf', size: 0.45, places: scattered([-96, -96, -62, 40], 12, 11) },
];

const put = (x, z, y) => [x, y, z];
/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'way', eye: [-54, 1.7, -35], look: [0, 9, -25] },
  { name: 'air', eye: [-46, 34, -78], look: [4, 4, -22] },
  { name: 'south', eye: [-34, 1.7, 40], look: [2, 9, -6] },
  { name: 'east', eye: [52, 6, -6], look: [10, 8, -20] },
  { name: 'forecourt', eye: [-35, 1.7, -90], look: [-8, 5.9, -58] },
  { name: 'court', eye: [-3.6, 1.7, -35.35], look: [1.25, 2.45 + RISE, -30] },
  // Between the basin and the paths across the middle of the court.
  { name: 'courtyard axis', eye: [-2.75, 1.7, -42.9], look: [0, 3.1 + RISE, -29.3] },
  { name: 'court side', eye: [2.4, 1.7, -36.15], look: [10.4, 2.6, -39.5] },
  { name: 'walk', eye: [-12.2, 1.7, -46], look: [-9, 1.8, -30] },
  { name: 'bier court', eye: [16, 1.7, -32], look: [22, 1.6, -46] },
  { name: 'minaret', eye: [23.5, 1.7, -19.5], look: [17.6, 13, -14.95] },
  { name: 'hall', eye: [0, 1.7 + RISE, -7], look: [0, 4.6, 14] },
  { name: 'dome', eye: [0, 1.6 + RISE, -5], look: [0, 14, 2.2] },
  { name: 'gallery', eye: [0, 5.9, -16.4], look: [0, 6, 14] },
  { name: 'entrance', eye: [-5, 1.7 + RISE, -20], look: [4, 1.7 + RISE, -27] },
  { name: 'washing wing', eye: put(...wing(1.2, 1.6), 1.7), look: put(...wing(11, 5), 1.3) },
  { name: "women's room", eye: [-5, 5.9, -20.5], look: [4, 5.5, -26] },
  { name: 'from the steps', eye: [-1.6, 2.06, -30.2], look: [0, 2.4, -46] },
  { name: 'passage', eye: [-1.05, 1.36, -53.6], look: [-0.42, 1.68, -48.3] },
  { name: 'west room', eye: [-5.2, 1.7, -55], look: [-16, 1.6, -61.5] },
  { name: 'east room', eye: [5.2, 1.7, -55], look: [16, 1.6, -61.5] },
];

/** The name stands above the dome. The garden view leads into the court from the west. */
export const place = {
  x: SITE.at[0],
  z: SITE.at[1],
  h: 21,
  reach: 68,
  aliases: ['Bilkent Camii', 'Bilkent Mosque'],
  desc: 'The mosque beyond Bilkent Center, with a glass dome over the prayer hall and a shaded walk on either side of the courtyard.',
};

/** Drawn after the map and pictures of the place. */
export const known = [
  'outline and the open court beside it (map)',
  'hall, back under the gallery, entrance between two stair towers, court between walks of slanting piers, north block with a passage through; minaret, washing wing, funeral court (plans as published)',
  'travertine, grey concrete, bronze roof in bands, dome of blue glass in a lattice, brass cap with a crescent, black granite in the court',
];
/** Nobody could look these up: mend them here when somebody has been there. */
export const guessed = [
  'heights to half a metre: walls 8 m, dome 19.5 m, minaret 39.5 m; its floor at -95.6 m',
  'the pier sections and spacing, bench lengths and depth of the garden fascia',
  'the tree species, planter depths and spacing of the pebble courses and drains',
  'the rise of the three entrance steps, rails, and the steps to the side garden and inside the stair towers',
  'the curve of the passage, the screen thickness and the lights away from the court',
  'where the slots are, the rooms of the north block, the rooms beside the portal',
  'how the north rooms are furnished, and where each thing stands in every room but the hall',
];
