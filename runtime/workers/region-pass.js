/**
 * A place's builders run whole as one pass, on a worker of a pool or on the page, and what they make is handed back as plain data
 * (structured-clone safe) for the page to lay (`createRegionPasses`). A pass changes nothing where it runs: what the builders leave in
 * shared lists is taken back out. Worker-safe: no Three.js and no page.
 *
 * ```js
 * const begin = createRegionPass({ town: () => ({ items: [] }) });
 * const { quarter, space, done } = begin('valley'); // what the builders of the place add to
 * quarter.add({ form: 'cottage', x: 4, z: 2 }, []);
 * const built = done(); // plain data, for the page to lay
 * ```
 *
 * @level place
 * @need a village or a fort built on a worker as one piece of work
 * @module
 */

/**
 * A space of the land `id` that notes the colliders laid in it, each once and in the order they were laid (a space's grid files
 * a collider in every cell it touches: `createSpaces`), and holds them as the land's own space would, so that a builder may ask
 * it what stands where while the pass has it in use.
 * @param {string} id - The land's id.
 * @returns {{ id: string, list: object[], grid: { get: (key: any) => object[], set: () => void } }} The space; `list`, its colliders.
 */
export function colliderNotes(id) {
  const list = [],
    noted = new Set(),
    cells = new Map(),
    cell = () => {
      const held = [];
      held.push = cell => {
        if (!noted.has(cell)) {
          noted.add(cell);
          list.push(cell);
        }
        return Array.prototype.push.call(held, cell);
      };
      return held;
    };
  return {
    id,
    list,
    grid: {
      get: key => cells.get(key) ?? cells.set(key, cell()).get(key),
      set() {},
    },
  };
}

/**
 * What a pass takes back out of a list its builders add to: its length when the pass begins, and what was added since.
 * @param {(land: string) => any[]} list - The list, for the land the pass is of.
 * @returns {{ count: (land: string) => number, take: (from: number, land: string) => any[] }} A note for `createRegionPass`.
 */
export function listNote(list) {
  return { count: land => list(land).length, take: (from, land) => list(land).splice(from) };
}

/**
 * The passes of a world's places, as its builders run them.
 * @param {object} options
 * @param {Object<string, { count: (land: string) => number, take: (from: number, land: string) => any }>} [options.notes] - What
 * the builders add to the world's shared lists, by the name it is handed back under: `count` when the pass begins, `take` what
 * was added since when it is done ({@link listNote}).
 * @param {() => object} options.town - A town that gathers a pass's far parts (`createTowns`' `Town`), not one of the world's own.
 * @returns {(land?: string) => { town: object, quarter: { add: Function }, space: object, done: (more?: object) => object }}
 * `beginPass(land)`: a pass of a place on the land `land` (`'world'`): a town that gathers the far version's parts, a quarter
 * that only notes the whole houses with the ids of their parts in the town, and a space that notes the colliders. `done(more)`
 * returns all of it as plain data (`town`: its items, `houses`, `colliders`), with what each note took, and `more`.
 */
export function createRegionPass({ notes = {}, town }) {
  return function beginPass(land = 'world') {
    const counts = {};
    for (const name in notes) counts[name] = notes[name].count(land);
    const gathered = town(),
      houses = [],
      space = colliderNotes(land);
    return {
      town: gathered,
      quarter: { add: (spec, ids) => houses.push([spec, ids]) },
      space,
      done: more => {
        const plan = { town: gathered.items, houses, colliders: space.list };
        for (const name in notes) plan[name] = notes[name].take(counts[name], land);
        return { ...plan, ...more };
      },
    };
  };
}
