/**
 * Combat reactions for actors not directly in a melee exchange: bystander flinches away from nearby
 * blows, asymmetric knee-buckling death collapses, and sustained bracing under beam impacts.
 * @module
 */

import { solveCollapseReaction } from './action-dynamics.js';
import { clamp } from '../math/scalar.js';

const LEVEL = 2.5, // metres vertical separation within which a blow startles bystanders
  THROWN = 0.55, // seconds from lethal impact until knees give way
  SETTLE_DURATION = 0.48;

/**
 * Creates bystander flinch, collapse, and brace controllers for a scene's actor list.
 * @param {object} options
 * @param {object[]} options.actorList Live array of actors to scan each frame.
 * @param {() => string} options.getSpaceId Returns the active space identifier.
 * @param {(x: number, z: number, radius: number) => boolean} [options.collide] Obstacle check at `(x, z)`.
 * @param {() => number} options.getElapsed Returns elapsed simulation time in seconds.
 * @param {(actor: object) => object} options.fightFx Ensures and returns an actor's fight state object.
 * @returns {{ combatFlinch: (x: number, z: number, attacker: object, defender: object) => void, throwDown: (actor: object) => void, updateReactions: (dt: number) => void }}
 */
export function createMeleeReactions({ actorList, getSpaceId, collide = () => false, getElapsed, fightFx }) {
  const settleTimers = new WeakMap();

  function combatFlinch(x, z, attacker, defender) {
    const spaceId = getSpaceId();
    for (let i = 0; i < actorList.length; i++) {
      const o = actorList[i];
      if (
        o === attacker ||
        o === defender ||
        !o.active ||
        o.kind !== 'human' ||
        o.space !== spaceId ||
        (o.pose !== 'idle' && o.pose !== 'talk' && o.pose !== 'point')
      )
        continue;
      const dx = o.x - x,
        dz = o.z - z,
        l = Math.hypot(dx, dz);
      if (l > 7 || l < 0.01 || Math.abs(o.y - attacker.y) > LEVEL) continue;
      const X = fightFx(o);
      if (X.fl <= 0) {
        X.fl = 0.75;
        X.bx = dx / l;
        X.bz = dz / l;
      }
    }
  }

  function throwDown(actor) {
    const X = fightFx(actor);
    X.down = true;
    X.die = X.thrown = THROWN;
    actor.pose = 'kneel';
    settleTimers.set(actor, SETTLE_DURATION);
  }

  function updateReactions(dt) {
    const elapsed = getElapsed();
    for (let i = 0; i < actorList.length; i++) {
      const a = actorList[i],
        X = a.fx_;
      if (!X || X.busy) continue;
      if (X.cw > 0 && (X.cw -= dt) <= 0 && a.pose === 'cower') a.pose = 'idle';
      if (X.thrown > 0) {
        const since = THROWN - X.thrown;
        X.thrown -= dt;
        const r = solveCollapseReaction(since, THROWN, 0, a.seed);
        X.ra = r.armRight;
        X.la = r.armLeft;
        X.lw = 1;
        X.foreR = r.foreRight;
        X.foreL = r.foreLeft;
        X.outR = r.outRight;
        X.outL = r.outLeft;
        X.nod = r.headNod;
        X.turn = r.headTurn;
        X.lean = r.trunkLean;
        X.tw = r.trunkTwist;
        X.sink = r.hipSink;
        X.w = r.weight;
        X.shy = true;
        const stepBack = r.staggerSpeed * dt,
          nx = a.x - Math.sin(a.yaw) * stepBack,
          nz = a.z - Math.cos(a.yaw) * stepBack;
        if (!collide(nx, nz, 0.35)) {
          a.x = nx;
          a.z = nz;
        }
      } else if (a.pose === 'dead' && (settleTimers.get(a) || 0) > 0) {
        const rem = Math.max(0, settleTimers.get(a) - dt);
        settleTimers.set(a, rem);
        const r = solveCollapseReaction(THROWN + 0.01, THROWN, SETTLE_DURATION - rem, a.seed);
        X.ra = r.armRight;
        X.la = r.armLeft;
        X.lw = 1;
        X.foreR = r.foreRight;
        X.foreL = r.foreLeft;
        X.outR = r.outRight;
        X.outL = r.outLeft;
        X.nod = r.headNod;
        X.turn = r.headTurn;
        X.lean = r.trunkLean;
        X.tw = r.trunkTwist;
        X.w = r.weight;
      } else if (X.fl > 0) {
        X.fl -= dt;
        const p = Math.sin(Math.PI * clamp(1 - X.fl / 0.75, 0, 1));
        X.ra = -1.15;
        X.la = -1.35;
        X.lw = 1;
        X.foreR = X.foreL = -1.3;
        X.outR = -0.2;
        X.outL = 0.2;
        X.nod = 0.25 * p;
        X.lean = -0.2;
        X.tw = 0;
        X.w = p;
        X.shy = true;
        const nx = a.x + X.bx * dt * 1.1 * p,
          nz = a.z + X.bz * dt * 1.1 * p;
        if (!collide(nx, nz, 0.35)) {
          a.x = nx;
          a.z = nz;
        }
      } else if (X.br > 0) {
        X.br -= dt;
        X.ra = -1.0;
        X.la = -1.0;
        X.lw = 0.8;
        X.foreR = X.foreL = -1.15;
        X.lean = -0.17 + Math.sin(elapsed * 31 + i) * 0.035;
        X.tw = Math.sin(elapsed * 23 + i * 2) * 0.05;
        X.w += (0.85 - X.w) * Math.min(1, dt * 9);
        X.shy = true;
        const nx = a.x + X.bx * dt * 0.22,
          nz = a.z + X.bz * dt * 0.22;
        if (!collide(nx, nz, 0.35)) {
          a.x = nx;
          a.z = nz;
        }
      } else if (X.w > 0) X.w = Math.max(0, X.w - dt * 4);
    }
  }

  return { combatFlinch, throwDown, updateReactions };
}
