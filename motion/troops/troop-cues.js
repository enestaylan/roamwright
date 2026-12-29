/**
 * A host's troops told what to do by a scene's timeline: march, fight, fall, rise, cheer, take a role, show, hide, or come out of a
 * gate one by one. The troops' records and their stepping are troop-director.js's; this only sets them going.
 *
 * ```js
 * const spec = { n: 12, wide: 4, gap: [1.1, 1.3], kind: 'spear', body: 'north', at: [0, 0], face: [0, 20] };
 * const line = { name: 'line', spec, ...musterTroop(spec, mulberry32(4)), at: { x: 0, z: 0 }, yaw: 0, visible: true };
 * applyTroopCue({ troops: { line } }, [2, 'cue', 'siege', 'go', 'line', 0, 30, 20], { x: 0, z: 0 }, 2); // to (0, 30) in 20 s
 * ```
 *
 * @level place
 * @need a troop told by a film to march, fight, fall or cheer
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { marchTiming, stepTiming } from './formation.js';
import { TROOP_UNSEEN, sendTroopMember, standsReady, troopSlot } from './troop-director.js';

const _slot = { x: 0, z: 0 };
const _march = { delay: 0, duration: 0, ease: undefined };

/**
 * Applies one timeline cue step (`[seconds, 'cue', setId, verb, targetOrTargets, ...]`) to a host's
 * troops relative to scene `anchor` at simulation clock `t`.
 * Supported verbs include `'back'` (same marks as `'go'`, moving backwards),
 * (a troop whose spec has `inStep` keeps its ranks all the way, at one speed, as a column on a long march does),
 * `'cheer'` (a staggered reaction over a duration in seconds) and `'issue'`
 * (`[s, 'cue', set, 'issue', troop, fromX, fromZ, x, z, every, speed, faceX?, faceZ?]`: the troop comes out of one point, a
 * gate or a breach, one member every `every` seconds, front rank first, each unseen until it leaves and then walking at
 * `speed` m/s to its place in the formation about `(x, z)`). A volley loosed on command (`'loose'`) needs the host's shafts and
 * is loosed by the rendering director (rendering/people/troop-director.js) instead.
 *
 * @param {{ troops: Record<string, object>, opponentsDirty: boolean }} host Host record.
 * @param {any[]} step Scene cue tuple.
 * @param {{ x: number, z: number }} anchor Scene anchor offset in world space (metres).
 * @param {number} t Current simulation time in seconds.
 * @param {object} [options]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world;
 *   troops of an `armed` people told to `'wait'` stand `'ready'`.
 * @param {number} [options.unseen=-1] Hidden `home` sentinel.
 */
export function applyTroopCue(host, step, anchor, t, { kinds, unseen = TROOP_UNSEEN } = {}) {
  const verb = step[3],
    names = Array.isArray(step[4]) ? step[4] : [step[4]];
  for (let ni = 0; ni < names.length; ni++) {
    const troop = host.troops[names[ni]];
    if (!troop) continue;
    const { list, ranks, files, rankNorms, edgeNorms } = troop;
    if (verb === 'go' || verb === 'back') {
      const x = anchor.x + step[5],
        z = anchor.z + step[6],
        dur = step[7] || 0,
        yaw = step[8] === undefined ? Math.atan2(x - troop.cx, z - troop.cz) : Math.atan2(anchor.x + step[8] - x, anchor.z + step[9] - z),
        spread = step[10] || 1;
      troop.cx = x;
      troop.cz = z;
      troop.facing = yaw;
      for (let i = 0; i < list.length; i++) {
        const member = list[i];
        if (member.fall) continue;
        troopSlot(member, x, z, yaw, spread, _slot);
        if (troop.spec.inStep) stepTiming(ranks[i], member.vary, dur, _march);
        else marchTiming(ranks[i], files[i], troop.wide, member.vary, dur, troop.loose, _march);
        sendTroopMember(member, {
          x: _slot.x,
          z: _slot.z,
          start: t + _march.delay,
          duration: _march.duration,
          yawEnd: yaw,
          backward: verb === 'back',
          easing: troop.spec.inStep ? _march.ease : undefined,
        });
      }
      troop.busy = true;
    } else if (verb === 'issue') {
      const fromX = anchor.x + step[5],
        fromZ = anchor.z + step[6],
        x = anchor.x + step[7],
        z = anchor.z + step[8],
        every = step[9] || 0,
        speed = step[10] || 1.4,
        yaw = step[11] === undefined ? Math.atan2(x - fromX, z - fromZ) : Math.atan2(anchor.x + step[11] - x, anchor.z + step[12] - z);
      troop.cx = x;
      troop.cz = z;
      troop.facing = yaw;
      troop.visible = true;
      for (let i = 0; i < list.length; i++) {
        const member = list[i],
          leaves = t + i * every;
        troopSlot(member, x, z, yaw, 1, _slot);
        sendTroopMember(member, { x: fromX, z: fromZ, start: 0, duration: 0, yawEnd: yaw });
        member.home = unseen;
        member.out = -1;
        member.showAt = leaves;
        sendTroopMember(member, {
          x: _slot.x,
          z: _slot.z,
          start: leaves,
          duration: Math.hypot(_slot.x - fromX, _slot.z - fromZ) / speed,
          yawEnd: yaw,
        });
      }
      troop.busy = true;
    } else if (verb === 'fight') {
      troop.fighting = true;
      for (let i = 0; i < list.length; i++) {
        const member = list[i];
        if (member.fall) continue;
        if (!member.reach) member.fightFrom = t;
        member.reach = (step[5] ?? 1.2) * (0.55 + 0.85 * member.vary);
        member.troopPhase = troop.phase;
        if (!troop.spec.mounted) member.role = 'fight';
      }
      troop.busy = true;
    } else if (verb === 'fall') {
      const share = step[5] ?? 1,
        over = step[6] || 0;
      for (let i = 0; i < list.length; i++) {
        const member = list[i];
        if (member.fall || member.fallAt !== undefined) continue;
        // Weight casualties toward leading ranks, exposed flanks, and local scrimmage pockets while honouring full wipes.
        const pocket = 0.5 + 0.5 * Math.sin(member.slotX * 0.42 + troop.phase * 1.3);
        const exposure = 0.55 * (1 - rankNorms[i]) + 0.25 * edgeNorms[i] + 0.2 * pocket;
        const roll = (member.ph * 0.37) % 1;
        const threshold = share >= 0.99 ? 1 : clamp(share * (0.62 + 0.76 * exposure), 0, 1);
        if (roll > threshold) continue;
        const waveBias = clamp(0.15 + 0.55 * rankNorms[i] + 0.3 * ((member.ph * 0.61) % 1) - 0.12 * pocket, 0, 1);
        member.fallAt = t + over * waveBias;
      }
      troop.busy = true;
    } else if (verb === 'rise') {
      for (let i = 0; i < list.length; i++) {
        const g = list[i];
        if (g.fall) g.riseAt = t + (step[5] || 0) * ((g.ph * 0.61) % 1);
      }
      troop.busy = true;
    } else if (verb === 'cheer') {
      for (let i = 0; i < list.length; i++) {
        const member = list[i];
        if (member.fall || member.mounted) continue;
        member.cheerAt = t + member.vary * 0.42;
        member.cheerEnd = member.cheerAt + (step[5] ?? 2);
      }
    } else if (verb === 'role') {
      troop.fighting = step[5] === 'fight';
      const told = step[5] === 'wait' && standsReady(troop.spec, kinds) ? 'ready' : step[5];
      for (let i = 0; i < list.length; i++) {
        const member = list[i];
        if (!member.fall) {
          member.role = member.mounted ? 'ride' : told;
          member.reach = 0;
        }
      }
    } else if (verb === 'show' || verb === 'hide') {
      troop.visible = verb === 'show';
      // Mark `out = -1` so crowd visibility applies the cue immediately even while the troop is on screen.
      for (let i = 0; i < list.length; i++) {
        list[i].home = verb === 'hide' ? unseen : undefined;
        list[i].out = -1;
      }
    }
  }
  host.opponentsDirty = true;
}
