/**
 * People's bodies ordered from a worker pool ahead of need: building one is pure arithmetic (geometry/people/figure-body.js), the
 * largest a page would do in a frame when someone first comes into sight. An order is asked for as soon as a person (or a
 * crowd's look) is likely to be seen and is bound when it has come, a few a frame; the page never waits for one in a frame.
 * Where workers cannot be had, or an order fails, the page builds the bodies itself.
 *
 * ```js
 * const { orderBodies } = createBodyOrders({ pooled: () => false, ready() {}, run: async () => [] }); // a page's own pool is `createWorkerPool`'s
 * ```
 *
 * @level whole
 * @need people whose bodies are built off the page before anybody sees them
 * @module
 */
const COST = 0.25, // a body is a quarter of an ordinary job (runtime/workers/pool.js, run): it goes to a worker with little to do, past the long jobs
  LOOK_COST = 3; // a crowd's look, three bodies welded for the crowds, is three ordinary jobs: what comes meanwhile goes to a worker that makes none
/** The bodies an order may ask for: the far one (lod 1). */
const FAR_BODY = [1];
/** The bodies an order may ask for: the near one (lod 0). */
const NEAR_BODY = [0];

/**
 * Whether an order is still out: neither come nor failed.
 * @param {?object} order - An order (orderBodies, orderCrowdLook), or null.
 * @returns {boolean}
 */
const pending = order => !!order && !order.bodies && !order.failed;

// By its pool, what was ordered ahead of whoever is going to ask for it: each by its job and all it was sent.
const AHEAD = new WeakMap();
const sameOrder = (job, input) => JSON.stringify([job, input]);

/**
 * Orders of people's bodies from a worker pool. The workers answer `job` with `{ look, seed, lods }` as input by building
 * those bodies (createFigureBuilder's buildBody for each lod), and `lookJob` with `{ look, seed }` by building a crowd's
 * look.
 * @param {{pooled: function(): boolean, ready: function(string): void, run: Function}} pool - A worker pool (runtime/workers/pool.js).
 * @param {object} [names]
 * @param {string} [names.job='figure bodies'] - The workers' job that builds a person's bodies.
 * @param {string} [names.lookJob='crowd look'] - The workers' job that builds a crowd's look.
 * @param {?string} [names.needs=null] - The preparation these jobs need of a worker (`pool.prepare`); none.
 * @param {?Promise<void>} [names.after=null] - What is waited for before any of them is sent; nothing.
 * @param {() => boolean} [names.isInHurry] - Whether what is ordered now goes before all else that waits for a worker (`pool.hurry`), as the first picture's people do; never.
 * @returns {{readyBodies: Function, orderBodies: Function, orderCrowdLook: Function, orderAhead: Function, orderAllAhead: Function}} readyBodies(): has every worker fetch the
 *   job's script before the first order. orderBodies(look, seed, lods): the order of a person's bodies, those of `lods`
 *   (FAR_BODY or NEAR_BODY), whose `bodies` are null until they come (in the order of `lods`), whose `failed` is true if they
 *   never will, and whose `done` is kept either way; or null where workers cannot be had. orderCrowdLook(look, seed):
 *   the same, of a crowd's look. orderAhead(look, seed): sends for a crowd's look before there is a crowd; the first orderCrowdLook of
 *   that look and seed from any orders of this pool is given that order. orderAllAhead(asked, atOnce): the same for a list of `[look, seed]`, no
 *   more than `atOnce` of them with the workers at a time; one that a crowd asks for before its turn goes at once.
 */
function createBodyOrders(
  pool,
  { job = 'figure bodies', lookJob = 'crowd look', needs = null, after = null, isInHurry = () => false } = {},
) {
  const placeOrder = (name, input, cost) => {
    if (!pool.pooled()) return null;
    const order = { bodies: null, failed: false, done: null },
      ask = () => pool.run(name, input, [], needs, cost),
      send = () => (pool.hurry && isInHurry() ? pool.hurry(ask) : ask());
    order.done = (after ? after.then(send) : send()).then(
      bodies => {
        order.bodies = bodies;
      },
      () => {
        order.failed = true; // the page builds them (a look the workers could not be sent, or a worker that failed)
      },
    );
    return order;
  };
  return {
    readyBodies() {
      if (pool.pooled()) pool.ready(job);
    },
    orderBodies: (look, seed, lods) => placeOrder(job, { look, seed, lods }, COST),
    orderCrowdLook(look, seed) {
      const sent = AHEAD.get(pool),
        same = sent?.size ? sameOrder(lookJob, { look, seed }) : null,
        order = sent?.get(same);
      sent?.delete(same);
      return order ?? placeOrder(lookJob, { look, seed }, LOOK_COST);
    },
    orderAhead(look, seed) {
      const order = placeOrder(lookJob, { look, seed }, LOOK_COST);
      if (!order) return;
      if (!AHEAD.has(pool)) AHEAD.set(pool, new Map());
      AHEAD.get(pool).set(sameOrder(lookJob, { look, seed }), order);
    },
    orderAllAhead(asked, atOnce) {
      if (!pool.pooled()) return;
      if (!AHEAD.has(pool)) AHEAD.set(pool, new Map());
      const sent = AHEAD.get(pool),
        waiting = asked.map(([look, seed]) => [sameOrder(lookJob, { look, seed }), look, seed]);
      for (const [same] of waiting) if (!sent.has(same)) sent.set(same, null); // told, and not sent yet
      const next = () => {
        const one = waiting.shift();
        if (!one) return;
        const [same, look, seed] = one;
        if (sent.get(same) !== null) return next(); // a crowd asked for it meanwhile
        const order = placeOrder(lookJob, { look, seed }, LOOK_COST);
        if (!order) return;
        sent.set(same, order);
        order.done.then(next);
      };
      for (let i = 0; i < atOnce; i++) next();
    },
  };
}

export { FAR_BODY, NEAR_BODY, createBodyOrders, pending };
