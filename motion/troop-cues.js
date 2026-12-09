import { clamp } from '../math/scalar.js';
import { marchTiming } from './formation.js';
import { TROOP_ARMED_KINDS, TROOP_UNSEEN, sendTroopMember, troopSlot } from './troop-director.js';

// ════════════════════════════════════════════════════════════════════════
//  A host's troops told what to do by a scene's timeline: march, fight, fall, rise, cheer, take a role, show, hide, or come out
//  of a gate one by one. The troops' records and their stepping are troop-director.js's; this only sets them going.
// ════════════════════════════════════════════════════════════════════════
const _slot = { x: 0, z: 0 };
const _march = { delay: 0, duration: 0 };

/**
 * Applies one timeline cue step (`[seconds, 'cue', setId, verb, targetOrTargets, ...]`) to a host's
 * troops relative to scene `anchor` at simulation clock `t`.
 * Supported verbs include `'back'` (same marks as `'go'`, moving backwards),
 * `'cheer'` (a staggered reaction over a duration in seconds) and `'issue'`
 * (`[s, 'cue', set, 'issue', troop, fromX, fromZ, x, z, every, speed, faceX?, faceZ?]`: the troop comes out of one point, a
 * gate or a breach, one member every `every` seconds, front rank first, each unseen until it leaves and then walking at
 * `speed` m/s to its place in the formation about `(x, z)`). A volley loosed on command (`'loose'`) needs the host's shafts and
 * is loosed by the rendering director (rendering/troop-director.js) instead.
 *
 * @param {{ troops: Record<string, object>, opponentsDirty: boolean }} host Host record.
 * @param {any[]} step Scene cue tuple.
 * @param {{ x: number, z: number }} anchor Scene anchor offset in world space (metres).
 * @param {number} t Current simulation time in seconds.
 * @param {object} [options]
 * @param {Set<string>} [options.armedKinds] Armed kinds mapped from `'wait'` to `'ready'`.
 * @param {number} [options.unseen=-1] Hidden `home` sentinel.
 */
export function applyTroopCue(host, step, anchor, t, { armedKinds = TROOP_ARMED_KINDS, unseen = TROOP_UNSEEN } = {}) {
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
        const g = list[i];
        if (g.fall) continue;
        troopSlot(g, x, z, yaw, spread, _slot);
        marchTiming(ranks[i], files[i], troop.wide, g.vary, dur, troop.loose, _march);
        sendTroopMember(g, _slot.x, _slot.z, t + _march.delay, _march.duration, yaw, verb === 'back');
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
        const g = list[i],
          leaves = t + i * every;
        troopSlot(g, x, z, yaw, 1, _slot);
        sendTroopMember(g, fromX, fromZ, 0, 0, yaw);
        g.home = unseen;
        g.out = -1;
        g.showAt = leaves;
        sendTroopMember(g, _slot.x, _slot.z, leaves, Math.hypot(_slot.x - fromX, _slot.z - fromZ) / speed, yaw);
      }
      troop.busy = true;
    } else if (verb === 'fight') {
      troop.fighting = true;
      for (let i = 0; i < list.length; i++) {
        const g = list[i];
        if (g.fall) continue;
        if (!g.reach) g.fightFrom = t;
        g.reach = (step[5] ?? 1.2) * (0.55 + 0.85 * g.vary);
        g.troopPhase = troop.phase;
        if (!troop.spec.mounted) g.role = 'fight';
      }
      troop.busy = true;
    } else if (verb === 'fall') {
      const share = step[5] ?? 1,
        over = step[6] || 0;
      for (let i = 0; i < list.length; i++) {
        const g = list[i];
        if (g.fall || g.fallAt !== undefined) continue;
        // Weight casualties toward leading ranks, exposed flanks, and local scrimmage pockets while honouring full wipes.
        const pocket = 0.5 + 0.5 * Math.sin(g.slotX * 0.42 + troop.phase * 1.3);
        const exposure = 0.55 * (1 - rankNorms[i]) + 0.25 * edgeNorms[i] + 0.2 * pocket;
        const roll = (g.ph * 0.37) % 1;
        const threshold = share >= 0.99 ? 1 : clamp(share * (0.62 + 0.76 * exposure), 0, 1);
        if (roll > threshold) continue;
        const waveBias = clamp(0.15 + 0.55 * rankNorms[i] + 0.3 * ((g.ph * 0.61) % 1) - 0.12 * pocket, 0, 1);
        g.fallAt = t + over * waveBias;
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
        const g = list[i];
        if (g.fall || g.mounted) continue;
        g.cheerAt = t + g.vary * 0.42;
        g.cheerEnd = g.cheerAt + (step[5] ?? 2);
      }
    } else if (verb === 'role') {
      troop.fighting = step[5] === 'fight';
      for (let i = 0; i < list.length; i++) {
        const g = list[i];
        if (!g.fall) {
          g.role = g.mounted ? 'ride' : step[5] === 'wait' && armedKinds.has(troop.spec.kind) ? 'ready' : step[5];
          g.reach = 0;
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
