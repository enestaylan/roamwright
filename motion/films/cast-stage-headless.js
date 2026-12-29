/**
 * The stage a cast manager plays on when none is given: actors are enlisted, placed and posed with no scene objects and no
 * bodies built (a Node test, a tool that walks a cast without drawing it).
 *
 * ```js
 * const stage = createHeadlessStage();
 * ```
 *
 * @level world
 * @need to walk a film's cast through a scene without drawing it, in a test
 * @module
 */
import { createCastKinds, statureOf } from '../bodies/cast-kinds.js';

/**
 * A stage that builds nothing: a stand-in reports an actor's kind and height as rendering/films/cast-stage.js's would, and every
 * order, raise and drop only marks the actor as built or not.
 * @param {object} [options]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {object} The stage `createCastManager` takes as `stage`.
 */
export function createHeadlessStage({ kinds } = {}) {
  const castKind = createCastKinds(kinds);
  return {
    standIn(look) {
      // what the staged stand-in reports (rendering/films/cast-stage.js's createStandIn), without a scene object
      const { kind, height, scale } = statureOf(look, castKind);
      return { group: { visible: false, scale: { x: scale, y: scale, z: scale } }, kind, height };
    },
    orderActor() {},
    orderCast: () => null,
    releaseCast() {},
    raiseActor(actor) {
      actor.built = true;
    },
    raiseAhead(actor) {
      actor.built = actor.nearBuilt = true;
      return Promise.resolve();
    },
    raiseNear(actor) {
      actor.nearBuilt = true;
    },
    dropNear(actor) {
      actor.nearBuilt = false;
    },
    dropActors(actors) {
      for (const actor of actors) actor.built = false;
      return actors.length;
    },
    prepareCast: () => Promise.resolve(),
    warmDefaultPrograms() {},
    readyWorkerBodies() {},
    buildVisibleActor(actor) {
      actor.built = true;
    },
    buildNearBody(actor) {
      actor.nearBuilt = true;
    },
  };
}
