/**
 * The stage a cast manager plays on when none is given: actors are enlisted, placed and posed with no scene objects and no
 * bodies built (a Node test, a tool that walks a cast without drawing it).
 * @module
 */
import { FIGURE_HEIGHT, RIDER } from '../rendering/figure-skeleton.js';

/**
 * A stage that builds nothing: a stand-in reports an actor's kind and height as rendering/cast-stage.js's would, and every
 * order, raise and drop only marks the actor as built or not.
 * @returns {object} The stage `createCastManager` takes as `stage`.
 */
export function createHeadlessStage() {
  return {
    standIn(look) {
      const kind = look.kind || 'human',
        size = look.h || 1;
      // what the staged stand-in reports (rendering/cast-stage.js's createStandIn), without a scene object
      return {
        group: { visible: false, scale: { x: size, y: size, z: size } },
        kind,
        height: FIGURE_HEIGHT * size + (look.horse ? RIDER : 0),
      };
    },
    orderActor() {},
    orderCast: () => null,
    releaseCast() {},
    raiseActor(actor) {
      actor.built = true;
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
