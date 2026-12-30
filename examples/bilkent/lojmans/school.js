/**
 * The school of music and ballet among the staff's houses, and the Ahmed Adnan Saygun hall against its north end: a long house under a roof of pale sheet with an annex on its yard, the entrance of
 * the hall under a lettered canopy, a white hut, and a small dark court behind a fence. Outlines are the map's (OpenStreetMap contributors, ODbL). Roofs, entrance and court are after photographs;
 * no photograph shows the walls to the south, the east and the north, so their windows are a guess.
 * @module
 */
import { OPEN_SKY, SURFACE, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { guardFlight } from 'roamwright/geometry/ground/outdoor-flight.js';
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';
import { groundAround } from 'roamwright/geometry/premises/around-house.js';
import { houseBody } from 'roamwright/geometry/premises/house-body.js';
import { layPorch } from 'roamwright/geometry/premises/level-decks.js';
import { layFascia } from 'roamwright/geometry/premises/porch-fittings.js';
import { buildMeshFence } from 'roamwright/geometry/towns/mesh-fence.js';
import { practiceSounds } from 'roamwright/runtime/sound/practice-sounds.js';

const FLOOR = -44.9, // of the school, metres; the ground stands up to it everywhere but at the entrance
  HALL_FLOOR = -46,
  RISE = 0.48, // of the three steps before the entrance
  WHITE = 0xe9e7e0,
  PLASTER = 0xd9cfbd,
  SHEET = { kind: 'gabled', eave: 0.35, verge: 0.2, surface: 'metal', wear: 0.35, gable: { surface: 'render', colour: 0xe2d9c8 } },
  BASE = { high: 0.4, out: 0.04, surface: 'concrete', colour: 0x9d988c },
  GLASS = { frame: WHITE, stile: 0.11, foot: 0.26, middle: 0.95 };

const LOOKS = {
  classes: {
    windows: { every: 3.1, width: 1.9, sill: 0.95, head: 2.45, panes: [2, 1], bar: 0.07, frame: WHITE, room: 'school', ledge: {}, stain: 0.45 }, // prettier-ignore
    base: BASE,
  },
  annex: {
    windows: { every: 3.4, width: 1.5, sill: 0.95, head: 2.4, panes: [2, 1], bar: 0.07, frame: WHITE, room: 'school', stain: 0.4 },
    base: BASE,
    crown: { kind: 'parapet', high: 0.3, out: 0.06, surface: 'metal', colour: 0xb9bcb8 },
  },
  // beside the entrance: four narrow windows close together
  entrance: {
    windows: { at: [7.6, 8.9, 10.2, 11.5], width: 0.72, sill: 0.95, head: 2.35, panes: [1, 1], bar: 0.08, frame: WHITE, room: 'hall', stain: 0.4 }, // prettier-ignore
  },
  // music is played behind these walls: only a row of low windows under the eaves
  concerts: {
    windows: { every: 3.4, width: 1.8, sill: 3.55, head: 4.35, panes: [3, 1], bar: 0.07, frame: WHITE, room: 'hall', stain: 0.35 },
    base: BASE,
  },
  strip: {
    windows: { every: 3.2, width: 1.2, sill: 1.1, head: 2.3, panes: [2, 1], bar: 0.07, frame: WHITE, room: 'office', stain: 0.4 },
    base: BASE,
    crown: { kind: 'parapet', high: 0.25, out: 0.06, surface: 'metal', colour: 0xb9bcb8 },
  },
};

const SCHOOL = 'Müzik ve Bale Okulu',
  SAYGUN = 'Ahmed Adnan Saygun Araştırma Merkezi',
  ANNEX = read('178,-735.4 186.2,-735.1 186.6,-747.7 178.4,-748'),
  [SOUTH_WEST, , , NORTH_WEST] = ANNEX,
  ENTRANCE = [178.24, -743.4],
  HUT_DOOR = [249, -809], // on a slope, which is level round the hut
  HOUSES = [
    {
      ...{ name: SCHOOL, points: read('185,-717.3 198,-716.9 199,-751.2 186.1,-751.6'), y: FLOOR, storeys: [3.3, 3.1] },
      ...{ colour: PLASTER, look: 'classes', doors: [[191.5, -717.1]], door: { wide: 1.8, high: 2.3, leaves: 2, look: GLASS } },
      roof: { ...SHEET, slope: 0.22, colour: [0xe7d9c9, 0xb9b4ac], seams: 0.6 }, // cream to the east, grey to the west
    },
    {
      ...{ name: SCHOOL, points: ANNEX, y: FLOOR, storeys: [3.7], colour: PLASTER, look: 'annex' },
      ...{ doors: [ENTRANCE], door: { wide: 1.9, high: 2.4, leaves: 2, look: GLASS } },
      fronts: [{ from: NORTH_WEST, to: SOUTH_WEST, look: 'entrance' }],
      roof: { kind: 'flat', surface: 'metal', colour: 0xcac0b5 },
    },
    {
      ...{ name: SAYGUN, points: read('191.6,-750.9 212.4,-750.2 212.7,-759.3 191.9,-760'), y: HALL_FLOOR, storeys: [5.2] },
      ...{ colour: PLASTER, look: 'concerts', doors: [[208, -750.35]], door: { wide: 1.6, high: 2.2, leaves: 2 } },
      roof: { ...SHEET, slope: 0.2, colour: 0xd5bda9, wear: 0.6, seams: 0.9 },
    },
    {
      ...{ name: SAYGUN, points: read('195.4,-759.2 212.3,-758.6 212.45,-762.2 195.5,-762.7'), y: HALL_FLOOR, storeys: [3.3] },
      ...{ colour: PLASTER, look: 'strip', doors: [[200, -762.57]], door: { wide: 1, high: 2.15, look: { frame: 0x6d6f6c } } },
      roof: { kind: 'flat', surface: 'metal', colour: 0x8d8a84 },
    },
    {
      ...{ name: 'Depo', points: read('249,-804 256,-804 256,-814 249,-814'), storeys: [2.9], colour: 0xe6e3da, look: 'strip' },
      ...{ doors: [HUT_DOOR], door: { wide: 1, high: 2.1, look: { frame: 0x6d6f6c } } },
      roof: { kind: 'flat', surface: 'metal', colour: 0xe4e2da },
    },
  ];

/**
 * The plans of its houses.
 * @param {(x: number, z: number) => number} groundAt The bare land.
 * @returns {object[]} For `readBuilding`.
 */
export const schoolPlans = groundAt =>
  HOUSES.map(house => houseBody({ y: groundAt(...HUT_DOOR) + 0.12, ...house }, { looks: LOOKS, groundAt }));

const PORCH = {
    ...{ outline: read('178.35,-744.6 175.9,-744.6 175.9,-740 178.2,-740'), y: FLOOR, under: 2.75, thick: 0.62 },
    ...{ surface: 'render', colour: 0xded5c4, wear: 0.4 },
    piers: { places: read('176.1,-744.35 176.1,-740.25'), size: [0.13, 0.13], round: true, surface: 'paint', colour: WHITE, wear: 0.35 },
    fascia: {
      ...{ near: [170, -742.3], colour: 0xa3abb3, wear: 0.35, ink: 0x33363a, letter: 0.2, middle: 0.6 },
      lines: ['AHMED ADNAN SAYGUN MERKEZİ', 'KONSER SALONU'],
    },
    lamps: { places: read('177.1,-743.6 177.1,-741.1') },
  },
  STEPS = [174.97, 175.9], // from their foot to the platform, west to east
  YARD = read('171.4,-748.6 175,-748.6 175,-735.6 171.4,-735.6'),
  COURT = read('218,-796 218,-785 231,-785 231,-796'),
  MATS = [
    [176.2, -744.2, 177.9, -741.4],
    [173, -744.1, 174.7, -740.7],
  ];

/** @returns {object} What it needs of the ground before its entrance, as `groundAround` gives it: three broad steps and the platform. */
export const schoolSteps = () =>
  groundAround(
    { name: SCHOOL, outline: ANNEX, at: [0, 0], y: FLOOR, turn: 0 },
    {
      flights: [
        guardFlight({
          ...{ from: [STEPS[0], -742.3], to: [STEPS[1], -742.3], y0: -RISE, y1: 0 },
          ...{ width: 4.6, steps: 3, surface: 'granite', colour: 0xb9afa0 },
        }),
      ],
    },
  );

/**
 * What else it asks of the land and lays on it: level ground along its walls, the paved yard, and the floor of its court.
 * @param {(x: number, z: number) => number} heightAt The bare land, metres.
 * @returns {{ grades: object[], areas: object[] }}
 */
export const schoolGround = heightAt => ({
  grades: [
    { points: read('183.8,-716 200.4,-715.6 200.4,-748.5 183.8,-748.5'), y: FLOOR - 0.15, blend: 4 },
    { points: read('201.5,-749.4 214,-749 214,-764.2 190.4,-764.6 190.4,-753 201.5,-753'), y: HALL_FLOOR - 0.15, blend: 4 },
    { points: YARD, y: FLOOR - RISE, blend: 3 },
    { points: read('247.4,-802.8 257.2,-802.8 257.2,-815.2 247.4,-815.2'), y: heightAt(...HUT_DOOR), blend: 3 },
    { points: COURT, y: heightAt(224.5, -790.5), blend: 3 },
  ],
  areas: [
    { points: YARD, surface: 'flags', colour: 0xbdb5a6, wear: 0.55, seed: 3 },
    { points: COURT, surface: 'asphalt', colour: 0x5d6064, wear: 0.4 },
  ],
});

// a panel of slats beside the windows, and the white pipe that comes down the corner
function dressEntrance(faces) {
  const { frame, length } = wallFrame(NORTH_WEST, SOUTH_WEST, 0),
    [u0, u1] = [length - 0.72, length - 0.18];
  faces.place(frame, OPEN_SKY);
  faces.use(SURFACE.metal, C(0xd8d2c4), 0.45);
  for (let v = 0.95; v < 2.3; v += 0.11) faces.slab([u0, u1], [FLOOR + v, FLOOR + v + 0.08], [0, 0.045]);
  faces.use(SURFACE.metal, C(WHITE), 0.35);
  faces.slab([length - 0.12, length - 0.03], [FLOOR - RISE, FLOOR + 3.7], [0.02, 0.11]);
}

/**
 * Builds what is no house: the canopy with the hall's name, the mats before the doors, the school's own board, and the fence of the court.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces What it is added to. @param {(x: number, z: number) => number} groundAt Metres.
 * @returns {{ panels: object[], solids: object[] }} The mesh of its fence, and what bars the way.
 */
export function buildSchool(faces, groundAt) {
  const porch = layPorch(PORCH),
    { panels, solids } = buildMeshFence(faces, { line: COURT, closed: true, high: 3, post: 2.75, colour: 0x4b5450, heightAt: groundAt, gates: [{ at: 4.6, width: 1.1, open: 1.1 }] }); // prettier-ignore
  porch.build(faces);
  dressEntrance(faces);
  // its own name over the door to the south
  layFascia(faces, { from: [189.4, -717.165], to: [193.6, -717.035], low: FLOOR + 2.5, high: FLOOR + 2.98, lines: ['MÜZİK VE BALE OKULU'], colour: 0xe9e4d8, ink: 0x35414f }); // prettier-ignore
  faces.use(SURFACE.cloth, C(0x35363a), 0.6);
  for (const [x0, z0, x1, z1] of MATS) {
    const y = groundAt((x0 + x1) / 2, (z0 + z1) / 2);
    faces.place({ x: 0, y, z: 0, ax: 1, az: 0, nx: 0, nz: 1 }, OPEN_SKY);
    faces.slab([x0, x1], [-0.02, 0.012], [z0, z1]);
  }
  return { panels, solids: [...porch.solids, ...solids] };
}

/** What is heard from its rooms by day, as rows for `createSoundPlaces`: the piano upstairs to the west, a violin over the south door, a clarinet towards the hall. */
export const schoolSounds = practiceSounds({
  rooms: [
    { at: [184.4, FLOOR + 4.6, -728], plays: 'piano' },
    { at: [196, FLOOR + 4.6, -717], plays: 'violin' },
    { at: [184.4, FLOOR + 1.6, -738], plays: 'clarinet' },
  ],
  ...{ hours: [9, 18.5], heard: 62 },
});

/** Where the pupils of the school come out: its entrance, seen from the foot of the steps. */
export const SCHOOL_DOOR = { x: 174.6, z: -742.3, yaw: -Math.PI / 2 };
