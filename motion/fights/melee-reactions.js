/**
 * Combat reactions for actors not directly in a melee exchange: bystander flinches away from nearby
 * blows, asymmetric knee-buckling death collapses, and sustained bracing under beam impacts.
 *
 * ```js
 * const reactions = createMeleeReactions({ actorList: [actor], getSpaceId: () => 'world', getElapsed: () => seconds, fightFx });
 * ```
 *
 * @level part
 * @need people near a fight who flinch, and one who is hit and goes to his knees
 * @module
 */

import { solveCollapseReaction } from '../bodies/action-dynamics.js';
import { clamp } from '../../math/numbers/scalar.js';

const LEVEL = 2.5, // metres vertical separation within which a blow startles bystanders
  AWAY = 1.4, // metres a second a bystander goes back at the height of a flinch: half a metre in all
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
      const other = actorList[i];
      if (
        other === attacker ||
        other === defender ||
        !other.active ||
        other.kind !== 'human' ||
        other.space !== spaceId ||
        (other.pose !== 'idle' && other.pose !== 'talk' && other.pose !== 'point')
      )
        continue;
      const dx = other.x - x,
        dz = other.z - z,
        distance = Math.hypot(dx, dz);
      if (distance > 7 || distance < 0.01 || Math.abs(other.y - attacker.y) > LEVEL) continue;
      const effects = fightFx(other);
      if (effects.fl <= 0) {
        effects.fl = 0.75;
        effects.bx = dx / distance;
        effects.bz = dz / distance;
      }
    }
  }

  function throwDown(actor) {
    const X = fightFx(actor);
    X.down = true;
    X.die = X.thrown = THROWN;
    actor.support = null;
    actor.pose = 'kneel';
    settleTimers.set(actor, SETTLE_DURATION);
  }

  function updateReactions(dt) {
    const elapsed = getElapsed();
    for (let i = 0; i < actorList.length; i++) {
      const a = actorList[i],
        reaction = a.fx_;
      if (!reaction || reaction.busy) continue;
      if (reaction.cw > 0 && (reaction.cw -= dt) <= 0 && a.pose === 'cower') a.pose = 'idle';
      if (reaction.thrown > 0) {
        const since = THROWN - reaction.thrown;
        reaction.thrown -= dt;
        const fall = solveCollapseReaction(since, THROWN, 0, a.seed);
        reaction.ra = fall.armRight;
        reaction.la = fall.armLeft;
        reaction.lw = 1;
        reaction.foreR = fall.foreRight;
        reaction.foreL = fall.foreLeft;
        reaction.outR = fall.outRight;
        reaction.outL = fall.outLeft;
        reaction.nod = fall.headNod;
        reaction.turn = fall.headTurn;
        reaction.lean = fall.trunkLean;
        reaction.tw = fall.trunkTwist;
        reaction.lead = reaction.weight = 0;
        reaction.sink = fall.hipSink;
        reaction.w = fall.weight;
        reaction.shy = true;
        const stepBack = fall.staggerSpeed * dt,
          nx = a.x - Math.sin(a.yaw) * stepBack,
          nz = a.z - Math.cos(a.yaw) * stepBack;
        if (!a.mount && !collide(nx, nz, 0.35)) {
          a.x = nx;
          a.z = nz;
        }
      } else if (a.pose === 'dead' && (settleTimers.get(a) || 0) > 0) {
        const rem = Math.max(0, settleTimers.get(a) - dt);
        settleTimers.set(a, rem);
        const fall = solveCollapseReaction(THROWN + 0.01, THROWN, SETTLE_DURATION - rem, a.seed);
        reaction.ra = fall.armRight;
        reaction.la = fall.armLeft;
        reaction.lw = 1;
        reaction.foreR = fall.foreRight;
        reaction.foreL = fall.foreLeft;
        reaction.outR = fall.outRight;
        reaction.outL = fall.outLeft;
        reaction.nod = fall.headNod;
        reaction.turn = fall.headTurn;
        reaction.lean = fall.trunkLean;
        reaction.tw = fall.trunkTwist;
        reaction.lead = reaction.weight = 0;
        reaction.w = fall.weight;
      } else if (reaction.fl > 0) {
        reaction.fl -= dt;
        const pulse = Math.sin(Math.PI * clamp(1 - reaction.fl / 0.75, 0, 1)) ** 2; // from rest and back to it: the hands gather speed
        reaction.ra = -1.15;
        reaction.la = -1.35;
        reaction.lw = 1;
        reaction.foreR = reaction.foreL = -1.3;
        reaction.outR = -0.2;
        reaction.outL = 0.2;
        reaction.nod = 0.25 * pulse;
        reaction.lean = -0.2;
        reaction.tw = 0;
        reaction.lead = reaction.weight = 0;
        reaction.w = pulse;
        reaction.shy = true;
        const nx = a.x + reaction.bx * dt * AWAY * pulse,
          nz = a.z + reaction.bz * dt * AWAY * pulse;
        if (!collide(nx, nz, 0.35)) {
          a.x = nx;
          a.z = nz;
        }
      } else if (reaction.br > 0) {
        reaction.br -= dt;
        reaction.ra = -1.0;
        reaction.la = -1.0;
        reaction.lw = 0.8;
        reaction.foreR = reaction.foreL = -1.15;
        reaction.lean = -0.17 + Math.sin(elapsed * 31 + i) * 0.035;
        reaction.tw = Math.sin(elapsed * 23 + i * 2) * 0.05;
        reaction.lead = reaction.weight = 0;
        reaction.w += (0.85 - reaction.w) * Math.min(1, dt * 9);
        reaction.shy = true;
        const nx = a.x + reaction.bx * dt * 0.22,
          nz = a.z + reaction.bz * dt * 0.22;
        if (!collide(nx, nz, 0.35)) {
          a.x = nx;
          a.z = nz;
        }
      } else if (reaction.w > 0) reaction.w = Math.max(0, reaction.w - dt * 4);
    }
  }

  return { combatFlinch, throwDown, updateReactions };
}
