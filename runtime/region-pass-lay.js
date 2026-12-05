// The page's side of the places whose builders run whole as one pass (`createRegionPass`): it asks a pool for a pass, on a
// worker where there are workers and on the page where none answers, and lays what comes back. A place's own module only names
// its pass and lays what is its own beyond the common parts. Free of Three.js: what is laid goes through the world's own hooks.

/**
 * The page's side of a world's place passes.
 * @param {object} o
 * @param {{ prepareOnce: Function, runOrHere: Function }} o.pool - The worker pool (`createPool`): `prepareOnce(name, input)`
 * copies a ground to each worker once, `runOrHere(job, input, here, cost, prepared)` runs a job there or `here()` on the page.
 * @param {(job: string) => Promise<Function>} o.passes - A pass's builder by its job's name, for the page (fetched when needed).
 * @param {{ name: string, input: () => object }} o.ground - What a worker must hold before a pass, unless the pass names
 * another: the name of its preparation and the input copied to each worker before its first pass.
 * @param {(space: object, collider: object) => void} o.addCollider - Lays a collider into a land's space.
 * @param {Object<string, (items: any, space: object) => void>} [o.lay] - How each list a pass hands back (`createRegionPass`'
 * notes) is laid, by its name, in this order.
 * @param {object} [o.space] - The space a pass is laid into when none is named.
 * @returns {{ regionPass: Function, layPass: Function }} `regionPass(job, input, cost, { load, ground, signal })`: the pass `job`
 * with `input`, worth `cost` of the pool's ordinary jobs (so that short jobs pass a long one by), `load()` giving its builder on
 * the page in place of `passes(job)`; `layPass(plan, town, quarter, space)`: the far parts into `town`, the whole houses into
 * `quarter`, the colliders into `space`, and the rest through `lay`.
 */
export function createRegionPasses({ pool, passes, ground: defaultGround, addCollider, lay = {}, space: defaultSpace }) {
  function regionPass(job, input, cost = 1, { load, ground = defaultGround, signal } = {}) {
    pool.prepareOnce(ground.name, ground.input);
    async function here() {
      signal?.throwIfAborted();
      const build = load ? await load() : await passes(job);
      signal?.throwIfAborted();
      return build(input);
    }
    return pool.runOrHere(job, () => input, here, cost, ground.name);
  }
  function layPass(plan, town, quarter, space = defaultSpace) {
    town.items = plan.town;
    for (const [spec, ids] of plan.houses) quarter.add(spec, ids);
    for (const collider of plan.colliders) addCollider(space, collider);
    for (const name in lay) lay[name](plan[name], space);
  }
  return { regionPass, layPass };
}
