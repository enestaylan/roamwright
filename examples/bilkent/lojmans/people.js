/**
 * Who lives in the staff's quarter, out of doors: families on their way along its streets, somebody with a pram, elders on the benches, somebody with a dog, an old couple who have a bench of their own, a car that comes home, its gardeners and cats, and children who play in their park, on the turning place and
 * before the houses when school is out.
 * @module
 */
import { TODAY_LOOKS } from 'roamwright/geometry/people/looks-today.js';
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';
import { onBench } from 'roamwright/motion/towns/place-spots.js';
import { createTagGame } from 'roamwright/motion/towns/tag-game.js';
import { CATS, COUPLE, GARDENERS, HOME_CAR, SWEEPER } from '../data/lojman-life.js';
import { ROUND_ROADS } from '../outskirts.js';
import { classOf } from '../road-looks.js';
import { HOUSE_PATHS } from './house-paths.js';
import { PLAYGROUND } from './playground.js';
import { SCHOOL_DOOR } from './school.js';
import { STREET_THINGS } from './street-things.js';

// The young among them are dressed as the campus is (looks-students.js); of their own are the elders, the children and whoever pushes a pram: each look more is one more body to hold.
const WHO = {
  walks: { parent: 2, uncle: 2, aunt: 2, 'plain tee': 1.4, 'summer dress': 1.4, 'beard and tee': 1.2, 'lob and tee': 1.4, cardigan: 1 },
  stays: { uncle: 3, 'summer dress': 1.4, cardigan: 1.6, 'beard and tee': 1 },
  children: { boy: 1, girl: 1 },
  withChild: 0.55,
};
const WITH_DOG = 'dog walker',
  NAMED = new Set([...[WHO.walks, WHO.stays, WHO.children].flatMap(Object.keys), WITH_DOG]);

/** The looks they have, for the `characters` of `dressedPeople`. */
export const HOME_LOOKS = TODAY_LOOKS.filter(({ name }) => NAMED.has(name));

// the doors of the houses, each at the beginning of its path, looking down it
const doors = [
  ...HOUSE_PATHS.map(({ line }) => {
    const [[x, z], [toX, toZ]] = read(line);
    return { x, z, yaw: Math.atan2(toX - x, toZ - z) };
  }),
  SCHOOL_DOOR,
];

/** Their part of the campus, as a row of `outdoors.js`. */
export const QUARTER = {
  ...{ name: 'quarter', within: [-60, -950, 330, -590], count: 90, who: WHO, dogs: [WITH_DOG], doors },
  rings: '62.4,-700.6 108.4,-694.6 154.6,-792.4 206.6,-889.4 243.6,-627.4 121.6,-655.2 27.4,-650.2 173.2,-733 206,-712.6',
  day: {
    // to work and to school at eight, home from five on, a stroll after supper
    out: [[6, 0.03], [7.6, 0.7], [8.6, 0.8], [9.6, 0.4], [15.5, 0.55], [17.5, 1], [20.5, 0.8], [22.5, 0.25], [24, 0.04]], // prettier-ignore
    stay: [[8, 0.15], [10, 0.45], [16, 0.5], [20, 0.55], [23, 0.2]], // prettier-ignore
  },
};

const isThere = ({ line, isLane }) =>
  isLane && line.every(([x, z]) => x > QUARTER.within[0] && z > QUARTER.within[1] && x < QUARTER.within[2] && z < QUARTER.within[3]);
/** The streets of the quarter and the lanes of its car parks, which one walks along as on a path. */
export const streetsOnFoot = ROUND_ROADS.filter(road => ['staff', 'staffLane'].includes(classOf(road)) || isThere(road)).map(
  ({ line, width }) => ({
    line,
    width: width * 0.8,
  }),
);

// which way whoever sits on a bench looks: its back is where the front of other things is, `[-az, ax]`
const seatOf = ({ x, z, ax, az }) => ({ x, z, looks: Math.atan2(az, -ax) });
/** The benches of its streets and of the children's park: `looks`, radians, 0 to the south. */
export const quarterBenches = [
  ...STREET_THINGS,
  ...PLAYGROUND.things.map(({ at: [x, z], turn = 0, kind }) => ({ kind, x, z, ax: Math.cos(turn), az: Math.sin(turn) })),
]
  .filter(({ kind }) => kind === 'bench')
  .map(seatOf);

const isCouples = ({ x, z }) => Math.hypot(x - COUPLE.bench[0], z - COUPLE.bench[1]) < 0.1;
/** Those of them that are free to whoever comes by: one is the old couple's. */
export const freeBenches = quarterBenches.filter(bench => !isCouples(bench));

/**
 * The old couple, who go from their door to their bench and home again.
 *
 * @param {object} o What `createPlacePeople` is told of the ground there: `ways`, `heightAt`, `blocks`.
 * @returns {object} Its options.
 */
export function oldCouple({ heightAt, ...ground }) {
  const { x, z, looks: yaw } = quarterBenches.find(isCouples);
  return {
    ...{ ...ground, heightAt, roundTrips: true, doors: [doors.find(door => door.x === COUPLE.door.x && door.z === COUPLE.door.z)] },
    stays: [onBench({ x, z, yaw, y: heightAt(x, z), at: { chat: 5, listen: 1 }, minutes: [14, 30], looks: ['uncle', 'aunt'] })],
    day: { out: [[9.2, 0], [9.4, 1], [12.4, 1], [12.6, 0], [15.4, 0], [15.6, 1], [19.4, 1], [19.6, 0]] }, // prettier-ignore
    seed: 63, // they have just sat down when the world opens
  };
}

/** The car that comes home, as `homes` of `createRoadLife`, but for its `kind`. */
export const homeCar = {
  way: read(HOME_CAR.way),
  bays: HOME_CAR.bays.map(({ walk, ...bay }) => ({ ...bay, walk: read(walk) })),
  look: 'uncle',
};

const AT_WORK = [[7.4, 0], [7.5, 1], [16.9, 1], [17, 0]]; // prettier-ignore
/** Who rakes and sweeps there, for `createPosts`. */
export const quarterPosts = [
  ...GARDENERS.map(spots => ({ at: { rake: 1 }, minutes: [0.5, 1.4], hours: AT_WORK, look: 'gardener', spots })),
  { at: { sweep: 1 }, minutes: [0.3, 0.9], hours: AT_WORK, look: 'sweeper', spots: SWEEPER },
];
/** Its cats, for `beasts` of a world's people. */
export const quarterCats = CATS.map(({ coat, places }) => ({
  ...{ kind: 'cat', coat },
  places: places.map(([x, z, yaw, rest, seconds]) => ({ x, z, yaw, rest, seconds })),
}));

const OUT_OF_SCHOOL = [[15.4, 0], [15.6, 1], [20.4, 1], [20.6, 0]], // prettier-ignore
  ALL_DAY = [[9.4, 0], [9.6, 1], [20.4, 1], [20.6, 0]], // prettier-ignore
  SEEN = 130; // metres past them
const { frames, houses, floors } = PLAYGROUND,
  GAMES = [
    {
      ...{ area: floors[0].points, count: 5, hours: ALL_DAY },
      blocks: [...frames.map(({ at: [x, z] }) => ({ x: x + 1.6, z, r: 2.4 })), ...houses.map(({ at: [x, z] }) => ({ x, z, r: 1.3 }))],
    },
    { area: read('240,-637 255,-637 256,-624 241,-623'), count: 6, hours: OUT_OF_SCHOOL },
  ];

/**
 * The children who play.
 *
 * @param {(x: number, z: number) => number} heightAt The ground's height, metres.
 * @param {number} hour The hour the page begins at.
 * @returns {object[]} Movers, for the `games` of `createPlaceLife`.
 */
export const childrenAtPlay = (heightAt, hour) =>
  GAMES.map((game, seed) => ({ ...createTagGame({ ...game, heightAt, hour, seed, looks: ['girl', 'boy'] }), seen: SEEN }));
