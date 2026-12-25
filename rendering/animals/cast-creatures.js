/**
 * The creatures among a film's cast: what builds the figure of each kind and what moves it, fetched when one of the kind is first wanted, so that a page whose films have a dog in
 * them loads no dragon. A creature told once by its name is there with nothing more said: it has the engine's body and motions (creature-actor.js). A row's `cast` names others.
 *
 * ```js
 * import { createCastStage } from 'roamwright';
 * import { createCastCreatures } from 'roamwright/rendering/animals/cast-creatures.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * defineKind('creature', 'ice wyvern', { title: 'Ice wyvern', like: 'wyvern', told: { hide: { back: 0xa8b4bc } } });
 * defineKind('creature', 'kite', { title: 'Paper kite', high: 0.8, cast: () => import('./kites.js').then(module => module.kite) });
 *
 * const creatures = createCastCreatures({ ground: (x, z) => 0 });
 * const stage = createCastStage({ scene, creatures }); // and buildFigure for its people; createFigurePose({ creatures: creatures.motions, … })
 * ```
 *
 * @level whole
 * @need a creature of my own among the people of a film
 * @module
 */
import { createCastKinds } from '../../motion/bodies/cast-kinds.js';

/**
 * What builds and moves the creatures of a kind in a cast. What is left out is the engine's own of that kind.
 *
 * @typedef {object} CastCreature
 * @property {(look: object, seed: number, bodies: ?Array<object>) => object} [build] Its figure from its look: at least its `group`, its `height` in metres and its `kind`;
 *   `hi` and `lo`, where it has a near and a far mesh; `rig`, what its motions keep. `bodies` is what the workers made or what `prepare` gave.
 * @property {(look: object, seed: number) => Promise<?Array<object>>} [prepare] What the page has to fetch or make before `build` can be called. One that has it takes no body from
 *   the workers of the stage.
 * @property {boolean} [flier] @property {Function} [motion] @property {Function} [bearing] @property {Function} [place] @property {Function} [flees] How it moves, as
 *   `creatures` of motion/people/figure-pose.js `createFigurePose` tells.
 */

const ASKED_AGAIN = 4000; // milliseconds until what could not be fetched is asked for once more

/**
 * Creates the store of a cast's creatures.
 *
 * @param {object} [options] What is left of it goes to the engine's own creatures: `ground`, `material` and `skins`, as `creatureActor` (creature-actor.js) takes them.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {{ motions: Object<string, CastCreature>, fetch: (kind: string) => Promise<CastCreature>, canBuild: (kind: string, order: ?object) => boolean, build: Function, order: Function }}
 *   `motions`: how each kind moves, by its name, filled as they come: hand it to `createFigurePose` as `creatures`. `fetch(kind)`: gets a kind ahead of need. The rest is for the
 *   stage (`createCastStage`): `order(look, seed, fromWorkers)` asks for all that one of the cast is built from, as an order for a body is asked for (runtime/workers/figure-orders.js),
 *   null where nothing is wanted; `canBuild(kind, order)` tells whether it has come, and `build(look, seed, bodies)` gives the figure.
 */
export function createCastCreatures({ kinds, ...own } = {}) {
  const castKind = createCastKinds(kinds),
    motions = Object.create(null),
    asked = new Map();

  async function load(kind) {
    const told = await castKind(kind).cast?.();
    if (told?.build) return told;
    const { creatureActor } = await import('./creature-actor.js');
    return { ...(await creatureActor(kind, { kinds, ...own })), ...told };
  }

  function fetch(kind) {
    if (!asked.has(kind))
      asked.set(
        kind,
        load(kind).then(
          one => (motions[kind] = one),
          error => {
            asked.delete(kind);
            throw error;
          },
        ),
      );
    return asked.get(kind);
  }

  // A fault is said once, where it is found: whoever waits goes on without the figure.
  function failed(order, kind, error) {
    order.failed = true;
    order.again = motions[kind] ? Infinity : performance.now() + ASKED_AGAIN;
    console.error(`The creature "${kind}" has no figure in the cast`, error);
  }

  return {
    motions,
    fetch,
    canBuild: (kind, order) => !!motions[kind] && (!motions[kind].prepare || !!order?.bodies),
    build: (look, seed, bodies) => motions[look.kind].build(look, seed, bodies),
    order(look, seed, fromWorkers = null) {
      const { kind } = look;
      if (motions[kind] && !motions[kind].prepare) return fromWorkers?.() ?? null;
      const order = { bodies: null, failed: false, done: null },
        sent = castKind(kind).cast ? fromWorkers?.() : null; // the workers begin on its body while the page fetches what will wear it
      order.done = fetch(kind)
        .then(async one => {
          await sent?.done;
          order.bodies = (one.prepare ? await one.prepare(look, seed) : sent?.bodies) ?? [];
        })
        .catch(error => failed(order, kind, error));
      return order;
    },
  };
}
