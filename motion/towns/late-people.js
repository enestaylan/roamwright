/**
 * People of a place that is told of later than its crowd is made: what a worker reads out of a building's rooms comes when the page is open already. Their figures are there from the first, and
 * nobody sees them until their places have come.
 *
 * ```js
 * const people = createLatePeople({
 *   most: 12, middle: { x: 40, z: 12 }, reach: 12, seen: 50,
 *   told: async () => [{ // a passage, read on approach
 *     ways: [{ line: [[30, 12], [50, 12]] }],
 *     doors: [{ x: 30, z: 12, yaw: Math.PI / 2 }, { x: 50, z: 12, yaw: -Math.PI / 2 }],
 *     heightAt: () => 0, count: 12,
 *   }],
 * });
 * await people.ready; // ask for the passage now
 * ```
 *
 * @level place
 * @need the people of a house made by a worker while the page is open
 * @module
 */
import { pageShare } from '../../runtime/frames/frame-share.js';
import { createPosts } from './at-posts.js';
import { createPlacePeople } from './place-people.js';
import { createGaze } from './street-gaze.js';

const SET_DOWN = 4, // milliseconds of a frame for setting them down
  TOGETHER = 3; // so many next to one another are never clothed alike

// Does a piece of work in a frame that has room for it.
async function inShare(work) {
  await pageShare.turn();
  const began = performance.now(),
    done = work();
  pageShare.took(performance.now() - began);
  return done;
}

// A busy ground floor must not take every figure before the upper rooms open.
// Round cumulative demand so that even a small supply is shared without losing anyone.
function portions(wanted, available) {
  const total = wanted.reduce((sum, n) => sum + n, 0),
    share = Math.min(1, available / Math.max(1, total));
  let sum = 0,
    given = 0;
  return wanted.map(n => {
    sum += n;
    const amount = Math.round(sum * share) - given;
    given += amount;
    return amount;
  });
}

/**
 * @param {object} o
 * @param {object[]} [o.figures=[]] Append the room crowd to these people who move independently. Register this one list before the rooms open.
 * @param {number} o.most How many people there are at most, shared among the floors by how many each needs.
 * @param {{ x: number, z: number }} o.middle The middle of the ground they are on. @param {number} o.reach And how far it goes from there, metres.
 * @param {Record<string, number>} [o.dressed={}] How many of them are dressed for what: `{ sport: 20 }`. A crowd is dressed before it is told what each does, and nobody else runs or plays.
 * @param {number} [o.seen] Metres past that to which they are drawn.
 * @param {string[]} [o.looks=[]] What they wear, by the names of the crowd's looks: told here, for a crowd is dressed when it is made.
 * @param {Record<string, number>} [o.keepers={}] How many beside them keep a post, by the names of their looks: `{ professor: 6 }`; those are the `posts` of what is told.
 * @param {Promise<object[]> | (() => Promise<object[]>)} o.told The options of `createPlacePeople`, one or a few: a building's storeys (`peopleIndoors`). As a function it is asked once somebody comes near.
 * @param {number} [o.hour=12] The hour it begins at.
 * @returns {{ figures: object[], bodies: object[], middle: object, reach: number, seen?: number, ready: Promise<void>, told: () => object[], update: (dt: number, hour?: number) => void }} `ready` once they are there; whoever asks for it has them told.
 */
export function createLatePeople({
  most,
  figures = [],
  looks = [],
  dressed = {},
  keepers = {},
  middle,
  reach,
  seen,
  told,
  hour: begins = 12,
}) {
  const kits = Object.entries(dressed).flatMap(([kit, many]) => Array.from({ length: many }, () => kit)),
    postLooks = Object.entries(keepers).flatMap(([look, many]) => Array.from({ length: many }, () => look)),
    first = figures.length,
    bodies = [];
  for (let i = 0; i < most + postLooks.length; i++) {
    figures.push({
      ...{ ax: middle.x, az: middle.z, ground: 0, onGround: false, yaw: 0, speed: 0, travel: 0, gaze: createGaze(), role: 'wait' },
      ...{ ph: i * 0.77, s: 1, kin: 1 + Math.floor(i / TOGETHER), home: -1, out: 0, steady: false },
      ...(i < kits.length && { dressedFor: kits[i] }),
      ...(i < most && looks.length && { look: looks[i % looks.length] }),
      ...(i >= most && { look: postLooks[i - most], kin: undefined }),
    });
  }
  let places = [],
    hour = begins;
  // a few of them to a frame: those of a refectory at once would hold one for many
  const settle = async all => {
    const free = figures.slice(first, first + most),
      idle = postLooks.map((look, i) => ({ look, figure: figures[first + most + i] })),
      kitted = free.splice(0, kits.length),
      mine = all.map(() => []),
      settled = [];
    for (const kit of Object.keys(dressed)) {
      const pool = kitted.filter(({ dressedFor }) => dressedFor === kit),
        demand = all.map(({ manners, count }) => {
          const here = manners?.dressed;
          return here?.for === kit ? Math.min(count, here.count ?? Math.round(count * here.share)) : 0;
        });
      portions(demand, pool.length).forEach((n, i) => mine[i].push(...pool.splice(0, n)));
    }
    const ordinary = portions(
      all.map(({ count }, i) => count - mine[i].length),
      free.length,
    );
    for (const [i, options] of all.entries()) {
      const own = [...mine[i], ...free.splice(0, ordinary[i])],
        count = own.length;
      if (count <= 0) continue;
      const people = await inShare(() => createPlacePeople({ seed: i, ...options, count, hour, figures: own, isAtOnce: false }));
      while (await inShare(() => people.putSome(pageShare.left(SET_DOWN))));
      settled.push(people);
    }
    // whoever is dressed as a post wants it keeps it, or else anyone of them
    const posts = all.flatMap(({ posts: theirs = [] }) => theirs).slice(0, idle.length);
    if (posts.length) {
      const own = posts.map(({ look }) => {
        const n = idle.findIndex(one => one.look === look);
        return idle.splice(Math.max(0, n), 1)[0].figure;
      });
      settled.push({ ...createPosts({ posts, heightAt: () => 0, hour, figures: own }), told: () => ({ posts }) });
    }
    places = settled;
  };
  let coming = null;
  const comes = () => (coming ??= Promise.resolve(typeof told === 'function' ? told() : told).then(settle));
  if (typeof told !== 'function') comes();
  return {
    ...{ figures, bodies, middle, reach },
    get ready() {
      return comes();
    },
    ...(seen !== undefined && { seen }),
    told: () => places.map(place => place.told()),
    update(dt, at = hour, eye = null) {
      hour = at;
      comes();
      bodies.length = 0;
      for (const place of places) {
        place.update(dt, hour, eye);
        for (const body of place.bodies) bodies.push(body);
      }
    },
  };
}
