/**
 * Where a scripted scene's props will be: `tell` is told each `prop` step as it falls due and keeps what becomes of the prop as
 * legs in time order: it stands or is sent somewhere, somebody holds or wears it, it flies, it is gone. `at` answers where one
 * that stands or is on its way is; where a held, worn or thrown one is depends on a body, which rendering/camera/shot-sight-props.js
 * works out from the legs. What rolls or is tied goes its own way and is not foretold.
 * Pure: no Three.js, no DOM. Metres, radians and seconds.
 *
 * @level world
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { sceneActorId } from '../../runtime/films/scene-script.js';
import { TRANSFER_AT } from '../people/contact-transition.js';

const CHEST = 0.72, // of the height of whoever a prop is thrown at: where it goes
  LEAST_FLIGHT = 0.1; // seconds a throw takes at the least

/**
 * One leg of a prop's way, from second `t` on.
 * @typedef {object} PropLeg
 * @property {number} t
 * @property {'stand' | 'hold' | 'wear' | 'fly' | 'stay' | 'gone' | 'lost'} does - `stay`: left as it was; `lost`: there, nobody can say where.
 * @property {number} [takes] - Seconds on the way (`stand`, `fly`).
 * @property {number} [x] - Where to, with `y` and `z`.
 * @property {number} [y]
 * @property {number} [z]
 * @property {number | null} [s] - Its size; null: as it was.
 * @property {number | null} [yaw] - How it is turned (`stand`); null: as it was.
 * @property {string} [by] - Who holds, wears or catches it.
 * @property {boolean} [left] - In the left hand.
 * @property {string} [joint] - The wearer's joint.
 * @property {boolean} [falls] - Whether what is thrown drops to the ground where it comes down.
 */

/**
 * @param {(height: unknown, x: number, z: number, anchorY: number) => number} heightAt - Reads a script's height.
 * @returns {{ tell: (step: Array, anchor: { x: number, y: number, z: number }, people?: Record<string, object>) => void,
 *   at: (name: string, t: number, out: { x: number, y: number, z: number, s: number }) => boolean | undefined,
 *   legsOf: (name: string) => PropLeg[] | undefined }}
 *   `at` writes a standing prop's place and size into `out` and says whether it stands there then;
 *   undefined before any step has touched it. `legsOf` answers all that is known of a prop so far.
 */
export function createPropForecast(heightAt) {
  const legs = new Map(); // by name

  function aimOf(target, anchor, people) {
    if (Array.isArray(target)) {
      const x = anchor.x + target[0],
        z = anchor.z + target[2];
      return { x, y: heightAt(target[1], x, z, anchor.y), z };
    }
    const who = typeof target === 'string' ? people[sceneActorId(target)] : null;
    return who ? { x: who.x, y: who.y + who.height * CHEST, z: who.z } : null;
  }

  function placeIn(step, anchor) {
    const x = anchor.x + step[4],
      z = anchor.z + step[6];
    return { x, y: heightAt(step[5], x, z, anchor.y), z };
  }

  // What each step makes of a prop: a leg, or null where it changes nothing. `there`: whether it was to be seen before.
  const verbs = {
    show: (step, anchor) => ({ does: 'stand', takes: 0, ...placeIn(step, anchor), s: step[7] ?? 1, yaw: null }),
    to: (step, anchor) => ({ does: 'stand', takes: Number(step[8]) || 0, ...placeIn(step, anchor), s: step[7] ?? 1, yaw: null }),
    // whoever has it puts it down, or it is moved there, once the hand has reached the place
    lay: (step, anchor, _people, there) => ({
      does: 'stand',
      after: there ? (Number(step[8]) || 0) * TRANSFER_AT : 0,
      takes: 0,
      ...placeIn(step, anchor),
      s: null,
      yaw: step[7] || 0,
    }),
    hand([, , , , by, s, seconds, how], _anchor, _people, there, held) {
      if (!seconds || !there) return { does: 'hold', by, left: how === 'left', s: s ?? 1 };
      if (how === 'catch' && held) return { does: 'fly', takes: seconds, by, s: null };
      return { does: 'hold', after: seconds * TRANSFER_AT, by, left: how === 'left', s: null };
    },
    wear: ([, , , , by, joint = 'head']) => ({ does: 'wear', by, joint }),
    throw([, , , , target, seconds = 0.6, falls], anchor, people) {
      const aim = aimOf(target, anchor, people);
      return aim ? { does: 'fly', takes: Math.max(LEAST_FLIGHT, seconds), ...aim, s: null, falls: falls !== false } : { does: 'lost' };
    },
    leave: (_step, _anchor, _people, there) => (there ? { does: 'stay' } : null),
    hide: () => ({ does: 'gone' }),
    roll: () => ({ does: 'lost' }),
    tie: () => ({ does: 'lost' }),
  };

  function tell(step, anchor, people = {}) {
    const [t, , name, verb] = step;
    let list = legs.get(name);
    if (!list) legs.set(name, (list = []));
    while (list.length && list[list.length - 1].t > t) list.pop(); // a hand still on its way to it is called off
    const last = list[list.length - 1],
      tell = Object.hasOwn(verbs, verb) ? verbs[verb] : verbs.to,
      leg = tell(step, anchor, people, Boolean(last) && last.does !== 'gone', last?.does === 'hold');
    if (!leg) return;
    const { after = 0, ...rest } = leg;
    list.push({ t: t + after, ...rest });
  }

  function at(name, t, out) {
    const list = legs.get(name);
    if (!list?.length || list[0].t > t) return undefined;
    let there = false;
    for (let i = 0; i < list.length && list[i].t <= t; i++) {
      const leg = list[i],
        u = there && leg.takes > 0 ? clamp((Math.min(t, list[i + 1]?.t ?? t) - leg.t) / leg.takes, 0, 1) : 1,
        e = u * u * (3 - 2 * u);
      if (there && leg.does === 'stay') continue;
      const size = leg.s ?? (there ? out.s : 1);
      there = leg.does === 'stand';
      if (!there) continue;
      out.x = lerp(out.x, leg.x, e);
      out.y = lerp(out.y, leg.y, e);
      out.z = lerp(out.z, leg.z, e);
      out.s = lerp(out.s, size, e);
    }
    return there;
  }

  return { tell, at, legsOf: name => legs.get(name) };
}
