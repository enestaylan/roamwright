/**
 * The two research centres from the road, the garden and above. Only the outsides are seen.
 * Coordinates run along the walls, from the southwest corner of NANOTAM and the northwest corner of UNAM.
 * @module
 */
import { approach } from '../approach.js';

const CREAM = { surface: 'render', colour: 0xd4cdb6, wear: 0.23 },
  BROWN = { surface: 'panel', colour: 0x5e4b49, wear: 0.24 },
  GREY = { surface: 'panel', colour: 0x737575, wear: 0.19 },
  FIN = { surface: 'metal', colour: 0xc4342e, out: 0.72, tip: 0.48 },
  WHITE = 0xe9e9e3,
  FRAME = 0x6f736a,
  RED = 0xb2282c,
  WEST = -Math.PI / 2,
  NORTH = Math.PI,
  LANDING = { surface: 'stone', colour: 0xd5cbb8, rail: { high: 0.96, bars: 2, colour: 0x909393 } },
  ROOM = { name: 'rooms' },
  RIBBON = { band: true, every: 1.42, sill: 1.13, head: 2.59, panes: [1, 1], bar: 0.055, frame: FRAME, room: 'school', stain: 0.25 },
  STRIP = {
    every: 30,
    width: 4.4,
    sill: 1.24,
    head: 2.34,
    panes: [4, 1],
    bar: 0.08,
    frame: WHITE,
    room: 'office',
    surround: { wide: 0.2, out: 0.13 },
  },
  GLASS = { every: 20, width: 2.7, sill: 0.08, head: 2.4, bar: 0.05, frame: 0x939b9d, room: 'hall' },
  DOOR = {
    ...{ name: 'main', barred: true, leaves: 2, wide: 1.8, high: 2.4 },
    glazed: { wide: 3.3, high: 3.45, across: 4, up: [2.4, 1.05], frame: 0xc3c6bd },
  };

// The storey at the head of the garden has two more floors under it than the entrance on the road.
const WEST_WING = [[0.72, -9.6], [0, -9.6], [0, -3.6], [-0.95, -3.6], [-0.95, 0], [15.2, 0], [15.2, -5.3], [15.95, -5.3], [15.95, -10]], // prettier-ignore
  LOWER = [...WEST_WING, [15, -10], [15, -42], [11.4, -42], [11.4, -49.7], [3.2, -49.7], [3.2, -42], [0.58, -42], [0.58, -24.6], [0.72, -24.6]], // prettier-ignore
  UPPER = [...WEST_WING, [14.5, -10], [14.5, -24.6], [0.72, -24.6]], // prettier-ignore
  // The projecting lips frame the grey spandrel above the glass. Only the sill itself is red below it.
  BOX = [
    { ...FIN, low: 2.6, high: 2.72 },
    { ...GREY, low: 2.72, high: 3.48, out: 0.085 },
    { ...FIN, low: 3.48, high: 3.6 },
  ],
  SHADES = [{ ...FIN, low: 1.04, high: 1.12, out: 0.09, tip: 0 }, ...BOX];
// The continuous middle ribbon jogs at the step in the plan. Keep its ends square at the joint.
const MIDDLE = SHADES.map(band => ({ ...band, tip: 0, storeys: [1] }));
const GRILLE = { thing: 'slatPanel', lying: true, broad: 0.033, gap: 0.025, deep: 0.045, metal: 0x777b7a, board: 0x353a3c },
  YARD = -1.14,
  STACK = [0.08, -42.78, 0],
  RAIL = { high: 0.96, colour: 0x919396, hand: 0x828689 },
  TOWER = { wall: BROWN, crown: { high: 1.55, ...BROWN } },
  STAIR_TOWER = { wall: BROWN, crown: { high: 2.2, ...BROWN } }, // the southern one, over the pylon and the lift head
  FORECOURT = { surface: 'flags', colour: 0xd9d3c6 },
  LETTERS = { color: RED, stroke: 0.2, out: 0.075 },
  NANOTAM = {
    name: 'NANOTAM',
    at: [-173.5, 193.1],
    turn: 0.12,
    y: 14.2,
    cellars: 2,
    outline: LOWER,
    storeys: [
      { height: 3.6, rooms: ROOM },
      { height: 3.6, rooms: ROOM },
      { height: 4, rooms: { ...ROOM, doors: [{ ...DOOR, at: [0, -6.6] }] } },
      { height: 3.7, rooms: ROOM },
      { height: 3.7, outline: UPPER, rooms: ROOM },
    ],
    roof: { kind: 'flat', surface: 'gravel', colour: 0x99958e },
    front: { wall: CREAM, windows: null, margin: 0.16, crown: { high: 0.55, ...CREAM } },
    fronts: [
      // West: two red-edged ribbons, a short blind spandrel, then the glazed stair over the porch.
      { near: [0.58, -33], bands: MIDDLE },
      { near: [0.58, -33], storeys: [3], windows: RIBBON },
      {
        near: [0.72, -17],
        bands: [...BOX.map(band => ({ ...band, storeys: [0] })), ...MIDDLE, ...SHADES.map(band => ({ ...band, storeys: [2] }))],
      },
      { near: [0.72, -17], storeys: [3, 4], windows: RIBBON },
      { near: [0, -6.6], ...STAIR_TOWER },
      { near: [0, -6.6], storeys: [3], windows: { ...GLASS, span: 2, panes: [1, 10] } },
      {
        near: [7, 0],
        wall: { surface: 'panel', colour: 0x85796c },
        crown: { surface: 'panel', colour: 0x85796c, high: 0.85 },
        windows: { ...STRIP, width: 11.4, panes: [8, 1] },
      },
      // The slit on the garden tower goes all the way down. The long windows below the road are exposed here.
      { near: [15.2, -2.6], storeys: [1, 2, 3, 4], windows: STRIP },
      { near: [15.95, -7], ...STAIR_TOWER },
      { near: [15.95, -7], storeys: [0], windows: { ...GLASS, at: [3.8], width: 1.1, span: 5, panes: [1, 26] } },
      { near: [15, -26], bands: SHADES.map(band => ({ ...band, under: 1 })) },
      { near: [15, -26], storeys: [0], windows: { ...GLASS, every: 7.4, width: 3.7, head: 3.1, panes: [4, 2] } },
      { near: [15, -26], storeys: [1, 2, 3], windows: RIBBON },
      { near: [14.5, -17], windows: RIBBON, bands: SHADES },
      { near: [3.2, -46], ...TOWER },
      { near: [7, -49.7], ...TOWER },
      { near: [11.4, -46], ...TOWER, windows: { ...GLASS, width: 0.95, panes: [1, 5] } },
    ],
    around: approach({
      things: [
        { thing: 'wallName', letters: { ...LETTERS, text: 'BİLKENT', high: 0.51, fit: 3.1 }, y: 10.48, places: [[-0.954, -1.8, WEST]] },
        {
          thing: 'wallName',
          letters: { ...LETTERS, text: 'N\nA\nN\nO\nT\nA\nM', high: 0.87, lead: 1.21 },
          y: 3.02,
          places: [[-0.954, -1.03, WEST]],
        },
        { thing: 'wallName', letters: { ...LETTERS, text: '®', stroke: 0.075, high: 0.24 }, y: 3.66, places: [[-0.954, -0.43, WEST]] },
        { thing: 'domeCamera', onWall: true, wide: 0.21, drop: 0.15, dome: 0.073, y: 2.48, places: [[-0.63, -3.6, NORTH]] },
        { thing: 'cardReader', y: 1.29, places: [[-0.012, -4.78, WEST]] },
        { ...GRILLE, wide: 1.12, high: 0.38, y: 2.94, places: [[0.58,-28.08,WEST],[0.58,-26.89,WEST],[0.58,-25.7,WEST]] }, // prettier-ignore
        { ...GRILLE, wide: 1.45, high: 0.44, y: -0.44, places: [[0.72,-21.7,WEST],[0.72,-20.18,WEST],[0.72,-18.66,WEST]] }, // prettier-ignore
        { ...GRILLE, wide: 1.32, high: 0.38, y: 2.8, places: [[-0.18,-35.8,WEST],[-0.18,-34.41,WEST]] }, // prettier-ignore
        { ...GRILLE, metal: 0xb7b4a3, broad: 0.12, gap: 0.07, deep: 0.14, wide: 2.2, high: 3.25, y: -0.07, places: [[1.87, -49.7, NORTH]] },
        { thing: 'ventHood', hood: false, wide: 1.02, neck: 0.78, high: 17.7, seam: 3, color: 0xc8492f, y: YARD, places: [STACK] },
        { thing: 'roofUnit', wide: 3.8, deep: 1.65, high: 2.1, fans: 2, color: 0xbdbab0, y: YARD, places: [[1.82, -53.15, WEST]] },
        { thing: 'roofUnit', wide: 2.9, deep: 2.2, high: 2.45, fans: 3, duct: 1.22, y: YARD, places: [[6.52, -52.12, NORTH]] },
        { thing: 'roofUnit', wide: 1.2, deep: 0.85, high: 0.7, fans: 1, y: 11.4, places: [[9.1, -22, 0]] },
      ],
      decks: [
        // Lift head behind the south parapet, and the tiled service bay against the west end of the lower roof.
        { ...CREAM, y: 12.92, thick: 1.52, outline: [[6,-6.7],[6,-3.8],[9.55,-3.8],[9.55,-6.7]] }, // prettier-ignore
        { ...BROWN, y: 4.41, thick: 7.3, outline: [[-0.18,-42],[-0.18,-32.8],[0.58,-32.8],[0.58,-42]], open: [[0.58,-36]] }, // prettier-ignore
        // The flue rises in the notch between the service bay and the low louvred plant house.
        { ...CREAM, y: 3.85, thick: 6.7, rail: RAIL,
          outline: [[0.67,-49.7],[0.67,-43.55],[1.16,-43.55],[1.16,-42],[3.2,-42],[3.2,-49.7]],
          open: [[2,-42],[3.2,-46]] }, // prettier-ignore
        { ...CREAM, y: YARD, thick: 3, parapet: { ...CREAM, high: 1.55, thick: 0.23 },
          outline: [[0.67,-49.7],[9.1,-49.7],[9.1,-55.65],[0.67,-55.65]],
          open: [[6,-49.7]] }, // prettier-ignore
      ],
      flights: [
        {
          ...LANDING,
          from: [-3.82, -6.6],
          to: [-1.84, -6.6],
          y0: -0.8,
          y1: 0,
          width: 5.2,
          steps: 5,
          cheeks: { width: 0.28, rise: 0.42, ...CREAM },
        },
      ],
      aprons: [
        { outline: [[-1.05,-44.3],[-1.05,-41.75],[1.16,-41.75],[1.16,-44.3]], y: YARD, surface: 'concrete', colour: 0xaba897 }, // prettier-ignore
        // Level at the foot of the steps, and from there with the land up to the pavement of the road.
        { ...FORECOURT, y: -0.8, blend: 9, outline: [[-3.82, -9.25], [-5.2, -9.47], [-5.2, -3.75], [-3.82, -3.95]] }, // prettier-ignore
        { ...FORECOURT, follows: true, outline: [[-5.2, -9.47], [-11.17, -10.4], [-11.89, -8.7], [-15.24, -2.3], [-5.2, -3.75]] }, // prettier-ignore
        {
          outline: [
            [14.95, -41],
            [17.2, -41],
            [17.2, -9.8],
            [14.95, -9.8],
          ],
          y: -7.2,
          colour: 0xc8c2b4,
        },
      ],
    }),
  };

const TERRACOTTA = { surface: 'tile', tile: 0.13, colour: 0xa95e41, wear: 0.25 },
  PANEL = { surface: 'panel', colour: 0xd5d8d8, wear: 0.21 },
  PIERS = { every: 10.1, width: 0.92, out: 0.24, ...TERRACOTTA },
  LABS = { band: true, every: 2.5, sill: 1.13, head: 3.17, panes: [3, 2], bar: 0.064, frame: WHITE, room: 'school', stain: 0.24 },
  ATTIC = { ...LABS, every: 8, panes: [6, 1], sill: 0.82, head: 2.13, band: false, width: 6.2 },
  BANNER = { thing: 'wallBanner', wide: 1.34, long: 12.4, y: 18.9 },
  CLOTH = { border: 0, figures: [], deep: 0.013 },
  PAVING = -1.12,
  POT = {
    thing: 'plantBowl',
    wide: 0.43,
    high: 0.39,
    box: { of: 'clay', foot: 0.67, wall: 0.028, rim: 0.025, color: 0x9e5736 },
    plant: { wide: 0.32, high: 0.19, long: 0.044, shaggy: 0.04 },
  },
  TRIM = { surface: 'metal', colour: WHITE, wear: 0.26 },
  SHADE = { ...TRIM, y: 20.83, thick: 0.16 },
  // The east wall steps in just before the enclosed bridge from the science faculty.
  NORTH_BLOCK = [[0, 0], [0, 15.2], [6, 15.2], [6, 27.6]], // prettier-ignore
  STAIR = [[48.6, 0], [47.7, 0], [47.7, -3.1], [40.8, -3.1], [40.8, 0]], // prettier-ignore
  EAST = [[46.38, 15.7], [48.6, 15.7], ...STAIR], // prettier-ignore
  LAB_BLOCK = [...NORTH_BLOCK, [46.38, 27.6], ...EAST], // prettier-ignore
  // Only the relative heights of the two low roofs can be read from above.
  LOWER_WING = [[25.2, 41.8], [46.38, 41.8], ...EAST], // prettier-ignore
  WEST_END = { band: false, every: 25, width: 1.55, panes: [2, 2], sill: 0.65, head: 3.2, under: PANEL, over: PANEL },
  UNAM = {
    name: 'UNAM (SU)',
    at: [-141.5, 129.4],
    turn: -0.039,
    y: 6.6,
    outline: [...NORTH_BLOCK, [13.1, 27.6], [13.1, 38.4], [25.2, 38.4], ...LOWER_WING], // prettier-ignore
    storeys: [
      { height: 4.5, rooms: { ...ROOM, doors: [{ ...DOOR, at: [36.3, 0] }] } },
      { height: 4.1, outline: [...NORTH_BLOCK, [25.2, 27.6], ...LOWER_WING], rooms: ROOM },
      { height: 4.1, outline: LAB_BLOCK, rooms: ROOM },
      { height: 4.1, outline: LAB_BLOCK, rooms: ROOM },
      { height: 4.2, outline: LAB_BLOCK, rooms: ROOM },
      {
        height: 3,
        outline: [[-0.55,-0.65],[-0.55,15.75],[5.45,15.75],[5.45,28.15],[46.93,28.15],[46.93,16.25],[49.15,16.25],[49.15,-0.65],[48.25,-0.65],[48.25,-3.65],[40.25,-3.65],[40.25,-0.65]], // prettier-ignore
        rooms: ROOM,
        front: { wall: { ...PANEL, colour: WHITE }, windows: ATTIC },
      },
    ],
    roof: { kind: 'flat', surface: 'gravel', colour: 0xad8a6d },
    front: { wall: PANEL, margin: 0.42, windows: LABS, crown: { high: 0.5, ...PANEL } },
    fronts: [
      { near: [20, 0], piers: { ...PIERS, finishes: { 0: { ...PANEL, colour: 0x929da1 } } } },
      { near: [0, 7], wall: TERRACOTTA, windows: WEST_END },
      { near: [-0.55, 7], windows: { ...ATTIC, width: 1.55, panes: [2, 1], every: 25 } },
      { near: [3, 15.2], wall: TERRACOTTA, windows: null },
      { near: [6, 20], wall: TERRACOTTA, windows: { ...LABS, sill: 2.17, head: 2.94 } },
      { near: [40.8, -1.5], wall: TERRACOTTA, windows: null },
      // The narrow pairs light the stairs over the covered walk. The broad strip faces the car park.
      {
        near: [47.7, -1.5],
        wall: TERRACOTTA,
        windows: { band: false, every: 12, group: 2, gap: 0.31, width: 0.79, sill: 1.35, head: 1.98, panes: [1, 1] },
      },
      { near: [44, -3.1], wall: TERRACOTTA, windows: { ...WEST_END, at: [4.7], width: 3.15, panes: [4, 2] } },
      { near: [48.15, 0], windows: null },
      // The south and east repeat the north cladding where the aerial view leaves the wall hidden.
      { near: [48.6, 9], piers: PIERS },
      { near: [48.6, 9], storeys: [0], windows: { sill: 2.52, head: 3.86 } },
      { near: [47.5, 15.7], windows: null },
      { near: [46.38, 18], storeys: [0, 1], wall: CREAM, windows: { band: false, at: [3, 8, 13, 18], width: 3.35, head: 2.7 } },
      { near: [35, 41.8], wall: CREAM, windows: { ...LABS, head: 2.7 } },
      { near: [25.2, 40], wall: CREAM, windows: { ...LABS, head: 2.7 } },
      { near: [13.1, 33], wall: CREAM, windows: { band: false, every: 4.2, width: 1.8, head: 2.7 } },
      { near: [17, 38.4], wall: CREAM, windows: { band: false, every: 4, width: 1.7, head: 2.7 } },
    ],
    around: approach({
      things: [
        {
          thing: 'doorCanopy',
          wide: 8.8,
          deep: 3.9,
          high: 3.55,
          thick: 0.62,
          of: 'iron',
          color: 0xaaa9a4,
          posts: 2,
          inset: 0.52,
          lamps: 3,
          places: [[36.3, 0, NORTH]],
        },
        {
          thing: 'wallName',
          letters: { text: 'unam', capitals: false, high: 0.72, stroke: 0.17, out: 0.074, color: RED },
          y: 3.59,
          places: [[36.3, -3.91, NORTH]],
        },
        { ...POT, y: PAVING, places: [[41.36,-3.48,0],[42.2,-3.46,0.3],[43.05,-3.47,0.7],[43.9,-3.47,0.1],[44.74,-3.48,0.4]] }, // prettier-ignore
        { ...POT, y: 0, plant: { high: 0.46, wide: 0.4 }, places: [[33.18,-3.16,0],[39.42,-3.15,0.3]] }, // prettier-ignore
        { thing: 'domeCamera', onWall: true, wide: 0.18, drop: 0.15, dome: 0.07, y: 1.85, places: [[47.7, -2.64, -WEST]] },
        { thing: 'drainpipe', high: 21.86, y: PAVING, wide: 0.11, spills: false, color: 0x935239, places: [[47.51,-3.1,NORTH],[0.19,15.2,0]] }, // prettier-ignore
        { ...BANNER, cloth: { ...CLOTH, cloth: 0xb7242a }, places: [[30.6, -0.25, NORTH]] },
        { ...BANNER, cloth: { ...CLOTH, cloth: 0x23497c }, places: [[20.4, -0.25, NORTH]] },
        {
          thing: 'wallName',
          letters: { text: 'U\nN\nA\nM', high: 0.86, lead: 1.45, color: WHITE, out: 0.009 },
          y: 10.1,
          places: [[30.6, -0.345, NORTH]],
        },
        { thing: 'ventHood', y: 24.01, wide: 1.38, high: 1.33, color: 0xeeeeea, places: [[8.6,2.7,0],[38.8,2.7,0]] }, // prettier-ignore
        { thing: 'ventHood', y: 24.17, wide: 1.52, high: 1.33, color: 0xeeeeea, places: [[7.15,14,0],[18.1,14,0],[29.1,14,0],[9.9,21.2,0],[20.9,21.2,0],[31.9,21.2,0]] }, // prettier-ignore
        { thing: 'roofUnit', y: 24.01, wide: 4.8, deep: 3.1, high: 1.5, fans: 2, places: [[44, 9.4, WEST]] },
        { thing: 'roofUnit', y: 4.68, wide: 1.3, deep: 1.1, high: 0.82, fans: 1, places: [[20.4, 34.7, 0]] },
      ],
      porches: [
        // The white sheet roof runs back into the gap beside the science faculty.
        { ...TRIM, y: PAVING, under: 3.38, thick: 0.14,
          outline: [[47.7,-3.02],[47.7,0],[48.6,0],[48.6,9.6],[53.72,9.6],[53.72,-3.02]],
          piers: { size: [0.135,0.135], places: [[53.46,-2.8],[53.46,1.1],[53.46,5.2],[53.46,9.35],[48.91,1.1],[48.91,5.2],[48.91,9.35]] } }, // prettier-ignore
        // The projecting white ribs carry the three long sunshades above the southern terraces.
        ...[[7.35,-3],[17.85,4.68],[28.35,8.82],[38.85,8.82]].map(([x,y]) => ({
          ...TRIM, y, under: 20.02 - y, thick: 0.65,
          outline: [[x-1.1,27.6],[x-1.1,31.82],[x+1.1,31.82],[x+1.1,27.6]],
          piers: { size: [1.46,0.8], places: [[x,31.16]] },
        })), // prettier-ignore
      ],
      decks: [
        { ...LANDING, y: 0, thick: 1.63, rail: RAIL,
          outline: [[31.9,0],[40.7,0],[40.7,-3.6],[31.9,-3.6]], open: [[36,0],[36,-3.6]] }, // prettier-ignore
        { surface: 'gravel', colour: 0xc5a283, y: 24.17, thick: 0.16,
          outline: [[5.8,13.1],[5.8,27.89],[46.67,27.89],[46.67,13.1]] }, // prettier-ignore
        { surface: 'felt', colour: 0xbfb4a9, y: 4.68, thick: 0.17,
          outline: [[13.38,27.6],[13.38,38.12],[25.2,38.12],[25.2,27.6]] }, // prettier-ignore
        { surface: 'metal', colour: 0xa8a6a5, y: 8.82, thick: 0.21,
          outline: [[25.48,27.6],[25.48,41.52],[46.1,41.52],[46.1,27.6]] }, // prettier-ignore
        ...[28.35,29.49,30.63].map(z => ({ ...SHADE, outline: [[6.26,z],[6.26,z+0.68],[39.94,z+0.68],[39.94,z]] })), // prettier-ignore
      ],
      flights: [
        {
          ...LANDING,
          from: [36.3, -6],
          to: [36.3, -3.6],
          y0: PAVING,
          y1: 0,
          width: 8.8,
          steps: 7,
          cheeks: { width: 0.25, rise: 0.09, ...PANEL },
        },
      ],
      aprons: [
        {
          outline: [
            [31.75, -6],
            [31.75, -10],
            [53.76, -10],
            [53.76, 9.65],
            [48.6, 9.65],
            [48.6, 0],
            [47.7, 0],
            [47.7, -3.1],
            [40.85, -3.1],
            [40.85, -6],
          ],
          y: PAVING,
          covers: [
            { at: [49.72, -2.45], round: 0.29 },
            { at: [47.28, -7.23], round: 0.35 },
          ],
          colour: 0xd1c7b7,
        },
      ],
    }),
  };

/** The closed houses with their own forecourts, keyed as on the map. */
export const RESEARCH = { nanotam: NANOTAM, su: UNAM };
