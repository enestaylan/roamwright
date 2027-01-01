/**
 * All the life of a place in one: who comes, stays and goes out of doors, who is in its houses, who works there, its cats and dogs, and the buses of a line that people get on and off. Each part is
 * told by itself and may be left out.
 *
 * ```js
 * const life = createPlaceLife({
 *   ...{ hour: 10, crowds: { looks: STUDENT_LOOKS } },
 *   outdoors: groundAt => [{ // options of `createPlacePeople`, a part of the place each
 *     ...{ count: 30, ways: [{ line: [[-20, 0], [20, 0]] }], heightAt: groundAt },
 *     doors: [{ x: -20, z: 0, yaw: 1.6 }, { x: 20, z: 0, yaw: -1.6 }],
 *   }],
 *   posts: [{ posts: [{ look: 'gardener', spots: [[3, 4, 0], [5, 6, 1]], at: { rake: 1 } }] }],
 * });
 * const { people } = life; // of `createWorld`; its `build` calls `life.show(world, glass)`, its `onFrame` `life.update(world.camera, seconds)`
 * ```
 *
 * @level place
 * @need a campus, a quarter or a harbour full of life: people out of doors and in the houses, those who work there, beasts and a bus
 * @module
 */
import { createPosts } from '../../motion/towns/at-posts.js';
import { houseGames } from '../../motion/towns/house-movers.js';
import { HOUSE_SEEN, createHousePeople, housePosts, houseVisibility } from '../../motion/towns/house-people.js';
import { createPlacePeople } from '../../motion/towns/place-people.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { createLifeSounds } from '../../runtime/sound/life-sounds.js';
import { dressedPeople } from './dressed-people.js';

const POSTS_SEEN = 160, // metres past those who work at which they are drawn
  LONGEST = 0.25; // seconds a step of the buses is at most: after a stall none is thrown forward

/**
 * @param {object} o
 * @param {number} [o.hour=12] The hour the page begins at.
 * @param {object} o.crowds How they are dressed: the options of `dressedPeople`, and `clothes`, the colours of their clothes.
 * @param {(groundAt: (x: number, z: number) => number, line: object | null) => object[]} [o.outdoors] Who is out of doors: options of `createPlacePeople`, a part of the place each. `line` is what `startLine` gave.
 * @param {(groundAt: (x: number, z: number) => number, hour: number, free: ?ReturnType<typeof import('../../motion/towns/kept-free.js').keepFree>, traffic: object[]) => object[]} [o.games] Who plays out of doors: movers of their own, as `createTagGame` and `createCourtGame` give them, each with
 *   `seen`, metres past them to which they are drawn. Pass `free` to a guided group so it leaves the opening view clear, and `traffic` so it and all others out of doors go round each other.
 * @param {import('../../motion/towns/house-people.js').HouseWithPeople[]} [o.houses=[]] The houses with people in them and behind their counters; the world's worker does `houseJobs` of them.
 * @param {{ posts: object[], seed?: number, seen?: number }[]} [o.posts=[]] Who works out of doors (`createPosts`), and metres past them to which they are drawn: 160, unless given.
 * @param {object[]} [o.beasts=[]] Cats, dogs and other beasts: `beasts` of a world's people.
 * @param {(groundAt: Function, onFoot: () => Iterable<object>, traffic: object[]) => object} [o.startLine] Sets what drives there going: the buses of a line (`createBusLine`), or cars with them (`createRoadLife`), for which people wait at the kerb, with `drivers`, a mover, for those who get out of their cars; `onFoot` is whoever is out of doors, for whom they brake. Drivers on foot share the walkers’ grids in `traffic`.
 * @param {(world: object, uniforms: object, line: object) => object} [o.showLine] Draws them (`createLineBuses`).
 * @param {string[]} [o.without=[]] Looks, by name, that nobody has by chance; who `wears` one (`createPlacePeople`) has it.
 * @returns {{ people: object, sounds: (options?: {strikes?:object[], levels?:Record<string, number>}) => ReturnType<typeof createLifeSounds>, show: (world: object, uniforms: object) => { line: object | null, ready: Promise<void> }, update: (camera: object, seconds: number, night?: boolean) => void }} `people` for that of
 *   `createWorld`; `sounds({ strikes, levels })` for `life` of `createWorldSound` after the movers have been made. Give it the land's fountain strikes and a multiplier for voices by house name.
 *   `show` once its world is there, with what its windows share: `line` is what `startLine` gave, whose `traffic` `createLineRoad` draws; `update` once a frame, with whether lamps are lit.
 */
export function createPlaceLife({
  hour = 12,
  crowds,
  outdoors,
  games,
  houses = [],
  posts = [],
  beasts = [],
  without = [],
  startLine,
  showLine,
}) {
  const { clothes, ...dressed } = crowds;
  let [line, buses, everybody] = [null, null, []],
    giveWorkers,
    premises,
    elapsed,
    outsideGames = [],
    inside = [],
    matches = [];
  const workers = new Promise(resolve => (giveWorkers = resolve)); // the houses are read once the world has its workers
  function* onFoot() {
    for (const { figures } of everybody) yield* figures;
  }
  // a part of the place at a time: all of them together hold the page for seconds
  function* moversInSteps({ groundAt, free = null, isRaining }) {
    const traffic = []; // all out of doors see each other, whichever part they belong to
    line = startLine?.(groundAt, onFoot, traffic) ?? null;
    yield;
    everybody = [];
    for (const options of outdoors?.(groundAt, line) ?? []) {
      yield;
      everybody.push(createPlacePeople({ free, traffic, waitsFor: line?.isDriven, isRaining, ...options, hour }));
    }
    yield;
    outsideGames = games?.(groundAt, hour, free, traffic) ?? [];
    yield;
    inside = createHousePeople(houses, { workers, hour });
    yield;
    matches = houses.map(({ plan, games = [] }) => houseGames(plan, games, hour));
    yield;
    // Keep the shared staff batch except where a door has to hide one house independently.
    const behind = housePosts(houses.filter(({ plan }) => plan.peopleAtDoors == null)),
      crews = houses
        .filter(({ plan, staff }) => plan.peopleAtDoors != null && staff?.length)
        .map(house => ({ posts: housePosts([house]), plan: house.plan }));
    if (behind.length) crews.push({ posts: behind });
    const working = [...posts, ...crews.map(crew => ({ ...crew, seed: 5, seen: HOUSE_SEEN, inRooms: true }))].map(
      ({ seen = POSTS_SEEN, inRooms = false, plan, ...told }) => ({
        ...createPosts({ heightAt: groundAt, free, hour, ...(!inRooms && { traffic }), ...told }),
        ...(plan && houseVisibility(plan)),
        seen,
        inRooms,
      }), // (the rooms' lamps light who is behind a counter)
    );
    return [...everybody, ...outsideGames, ...(line?.drivers ? [line.drivers] : []), ...inside, ...matches.flat(), ...working].map(mover =>
      Object.assign(mover, { without }),
    );
  }
  return {
    people: {
      ...(clothes && { clothes }),
      createCrowds: dressedPeople(dressed),
      movers: given => atOnce(moversInSteps(given)),
      moversInSteps,
      beasts: () => beasts,
    },
    sounds({ strikes, levels } = {}) {
      // (the page may be there before the people are)
      let life = null;
      const all = () => ({
        outdoors: everybody,
        elapsed,
        games: outsideGames,
        buses: line?.buses,
        strikes,
        levels,
        home: () => premises?.home() ?? null,
        houses: houses.map(({ name, plan }, i) => ({ name, plan, figures: inside[i].figures, games: matches[i] })),
      });
      return { hasBuses: line ? !!line.buses?.length : !!startLine, mix: sound => (life ??= createLifeSounds(all())).mix(sound) };
    },
    show(world, uniforms) {
      premises = world.premises;
      elapsed = () => world.people?.elapsed ?? 0;
      giveWorkers(world.workers ?? null);
      buses = line && showLine ? showLine(world, uniforms, line) : null;
      return { line, ready: Promise.resolve(buses?.ready).then(() => {}) };
    },
    update(camera, seconds, night = false) {
      line?.update(Math.min(seconds, LONGEST));
      buses?.update(camera, seconds, { night });
    },
  };
}
