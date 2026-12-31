/**
 * Where people go into the houses of the campus: at the ends of the map's paths, as far as the floor behind lies there.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { doorsOut } from 'roamwright/geometry/premises/doors-out.js';
import { doorInWall } from 'roamwright/motion/towns/place-spots.js';
import { LAB_COATS } from 'roamwright/geometry/people/looks-staff.js';
import law from '../buildings/b.js';
import { libraryA, libraryB } from '../data/library.js';
import { plans } from '../buildings.js';
import { AT_DOORS } from './hours.js';
import { HOUSES } from '../data/houses.js';
import { doorsHere } from '../dorms/life.js';

const NEAR = 1, // metres a door may be from the wall it is told for
  PORCH = 6; // metres between doors of one porch

// by the hour: the library fills as the lecture blocks empty, and the canteens at noon and at six
const READING = [[7.5, 0.2], [9, 0.4], [16.5, 0.5], [18.5, 1], [22.5, 1], [23.5, 0.4]],
  TEACHING = [[7.5, 1], [17.4, 1], [18.6, 0.25], [21.5, 0.12]],
  EATING = [[8, 0.2], [11.5, 0.4], [12.2, 1], [13.6, 1], [14.2, 0.4], [17.4, 0.6], [18, 1], [19.4, 0.8], [20.6, 0.05]]; // prettier-ignore

/** By how much each is used, `x,z`, and when: the ones of the library, the refectory and the lecture blocks the most. */
const ENTRANCES = [
  { busy: 8, hours: READING, at: '46.9,-103.3' },
  // Both the square and the green reach this narrow passage. Only one stream can pass the benches.
  { busy: 3, hours: READING, at: '45.4,-128', area: 'library green' },
  { busy: 6, hours: EATING, at: '-48.3,314.6 -70.48,22.8' },
  { busy: 4, hours: TEACHING, at: '-60,155.3 22.3,115.2' },
  { busy: 3, hours: TEACHING, at: '-78.2,53.1 -84.7,122.1 9.4,111.2 34.4,32.7 52.2,130.2 33.1,278.3 -48.5,336.6' },
  { busy: 2, hours: TEACHING, at: '-88.6,150.9 59.3,-19.1 103.4,98 89,222.3 18.7,266 54.3,307.9 12.6,307.4 -44.3,282.8 -43.3,264.8 -46.8,200.6 29.3,51.2' },
  { busy: 1, hours: TEACHING, at: '91.6,111.1 81.4,70.1 -174.3,186.5 -105.2,130.8 83.1,292.6 82.5,313.4 33.7,324.1 24.9,324.8 10.5,315.8 21.3,307.5 11.6,287.7 62.8,266.2 -74,251.6 52.6,103' },
]; // prettier-ignore

const houses = HOUSES.map(house => ({ ...house, outline: readMapLine(house.line) }));

/**
 * Each with the wall it stands in.
 * @type {{ x: number, z: number, yaw: number, busy: number, area?: string, hours: [number, number][], house: object }[]} `yaw` is the way one looks who comes out, radians, 0 to the south.
 */
export const entrances = [
  ...ENTRANCES.flatMap(({ busy, hours, at, area }) =>
    readMapLine(at).map(([x, z]) => {
      const [{ house, off, ...door }] = houses
        .map(each => ({ house: each, ...doorInWall(each.outline, [x, z]) }))
        .sort((a, b) => a.off - b.off);
      if (off > NEAR) throw new Error(`An entrance at ${x},${z} is in no wall`);
      return { ...door, busy, hours, house, area };
    }),
  ),
  ...doorsHere,
];

// The canteens have most before them at meals, and the library keeps its readers late.
const MEALS = [[0, 0.25], [7, 0.25], [8, 0.5], [11, 0.6], [12, 1], [13.5, 1], [15, 0.5], [18, 0.9], [20, 0.5], [21, 0.25]],
  LATE = [[0, 0.5], [2, 0.25], [6, 0.25], [8, 0.6], [10, 0.8], [12, 1], [21, 1], [23, 0.75]]; // prettier-ignore

// Whoever has come out of a laboratory for a moment, still in its coat: two together at the door to the fountain, one among others elsewhere. By the house, and the number of its door.
const IN_COATS = {
  'Fen Fakültesi (SA)': [[LAB_COATS]],
  'Fen Fakültesi (SB)': [[LAB_COATS[0]]],
  'UNAM (SU)': [[LAB_COATS[1], LAB_COATS[0]]],
};

/**
 * @returns {object[]} The doors before which people gather, as `doorGroups` takes them. To find them all houses are read, which takes half a second: only the page asks.
 */
export function gatheringDoors() {
  // Both library blocks have plans. Count only their street doors, once, even where a bridge crosses one.
  const readingAndCafe = [],
    dayDoors = [];
  for (const plan of plans) {
    if (plan.name === 'Odeon' || /Yurt, /.test(plan.name)) continue; // Its visitors gather in odeon/life.js, and nobody's at the side doors of a dormitory's second half.
    const meals = ['Yemek alanı', 'Marmara Yemekhanesi'].includes(plan.name),
      library = plan.name === libraryA.name || plan.name === libraryB.name,
      doors = doorsOut(plan, { houses: plans });
    for (const [i, door] of doors.entries()) {
      const terrace = plan.name === law.name && door.y < law.y;
      const entries = library || terrace ? readingAndCafe : dayDoors;
      entries.push({
        ...door,
        // The front veranda has a passage between tables. The back garden has room for both doors' visitors.
        groups: plan.name === 'Starbucks' && door.nz > 0 ? 4 : meals || (i === 0 && door.width > 2.5) ? 3 : 2,
        hours: library ? LATE : meals || terrace ? MEALS : AT_DOORS,
        wears: IN_COATS[plan.name]?.[i],
      });
    }
  }
  // Set out faculty groups before the café and library crowds so that they keep their places when a wing opens.
  const gathering = [],
    isBeside = (one, other, near) => Math.hypot(one.x - other.x, one.z - other.z) < near && one.nx * other.nx + one.nz * other.nz > 0.97;
  for (const door of [...dayDoors, ...readingAndCafe]) {
    // Several doors on one porch are one way in: beside the first of them each has one party, or a knot stands there.
    const isNext = gathering.some(other => isBeside(door, other, PORCH));
    gathering.push(isNext && door.groups === 2 ? { ...door, groups: 1 } : door);
  }
  // (a dormitory with rooms is among the houses as well, its door half a wall further in)
  const ofRooms = doorsHere
    .map(({ x, z, yaw }) => ({ x, z, nx: Math.sin(yaw), nz: Math.cos(yaw), groups: 2, hours: AT_DOORS }))
    .filter(door => !gathering.some(other => isBeside(door, other, 1)));
  return [...gathering, ...ofRooms];
}
