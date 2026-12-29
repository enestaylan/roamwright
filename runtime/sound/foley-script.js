/**
 * The sound of a scripted scene's steps as they fire: a blade drawn or sheathed, a bow loosed, the rustle of a sudden movement,
 * a guard taken or a knee bent, a splash or a heavy fall where a burst is thrown. Each is played where it happens, through a
 * soundscape (`createSoundscape`), and only while it can sound.
 *
 * A step is `[seconds, verb, who, …]` as a scene's script holds it:
 * - `['act', who, act]`: an act of a walker (`drawActs`, `sheatheActs`, `looseActs`, `rustleActs`);
 * - `['pose', who, pose]`: a walker taking a pose (`guardPose` draws a sheathed weapon, `lowPoses` rustle);
 * - `['beam', kind, from, to, seconds]`: told to `onBeam` at its middle;
 * - `['burst', kind, at, _, size]`: `spray` splashes, a large `dust` thuds, any other kind is told to `onBurst`.
 *
 * Points (`from`, `to`, `at`) are found by the world's `pointOf`: a walker's name, or a place in the scene.
 *
 * ```js
 * const play = createScriptFoley({ sound: { ready: false }, walkerOf: () => null, pointOf: () => null });
 * ```
 *
 * @level world
 * @need the sound of a sword drawn, a bow loosed or a dress rustling in a film
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';

/**
 * Acts after which a walker's clothes and gear rustle, by default.
 * @type {ReadonlySet<string>}
 */
export const RUSTLE_ACTS = new Set(['recoil', 'flinch', 'throw', 'punch', 'bow', 'cheer', 'lift', 'setDown']);

/**
 * Makes the sound of a scene's steps.
 *
 * @param {object} options
 * @param {object} options.sound A soundscape (`createSoundscape`).
 * @param {(who: string) => object | undefined} options.walkerOf The walker a step names, if there is one: `x`, `y`, `z` (metres).
 * @param {(spec: unknown, anchor: object, out: { x: number, y: number, z: number }) => boolean} options.pointOf Writes where a
 *   step's point is into `out`, from the scene's anchor; false if it is nowhere.
 * @param {(walker: object) => boolean} [options.active] Whether a walker is in the scene now.
 * @param {(walker: object) => boolean} [options.heavy] Whether a walker's weapon is heavy (a deeper draw and sheathe).
 * @param {(walker: object) => boolean} [options.armoured] Whether a walker wears armour or metal gear (a clink in its rustle).
 * @param {(walker: object) => boolean} [options.sheathed] Whether a walker carries a weapon sheathed, drawn on taking guard.
 * @param {(kind: string, seconds: number, x: number, y: number, z: number) => void} [options.onBeam] Plays a beam of a kind,
 *   lasting `seconds`, at its middle.
 * @param {(kind: string, size: number, x: number, y: number, z: number) => void} [options.onBurst] Plays a burst of a kind the
 *   engine does not sound itself.
 * @param {Iterable<string>} [options.drawActs=['draw', 'drawBack', 'drawHalf']]
 * @param {Iterable<string>} [options.sheatheActs=['sheathe', 'sheatheBack']]
 * @param {Iterable<string>} [options.looseActs=['loose', 'looseBow']]
 * @param {Iterable<string>} [options.rustleActs=RUSTLE_ACTS]
 * @param {string} [options.guardPose='guard']
 * @param {Iterable<string>} [options.lowPoses=['kneel', 'crouch', 'cower']]
 * @param {number} [options.heavyDust=2.4] The size from which a burst of dust is a heavy fall, heard as a thud.
 * @returns {(step: unknown[], anchor: object) => void} Plays a step's sound as it fires.
 */
export function createScriptFoley({
  sound,
  walkerOf,
  pointOf,
  active = () => true,
  heavy = () => false,
  armoured = () => false,
  sheathed = () => false,
  onBeam = () => {},
  onBurst = () => {},
  drawActs = ['draw', 'drawBack', 'drawHalf'],
  sheatheActs = ['sheathe', 'sheatheBack'],
  looseActs = ['loose', 'looseBow'],
  rustleActs = RUSTLE_ACTS,
  guardPose = 'guard',
  lowPoses = ['kneel', 'crouch', 'cower'],
  heavyDust = 2.4,
}) {
  const drawing = new Set(drawActs),
    sheathing = new Set(sheatheActs),
    loosing = new Set(looseActs),
    rustling = new Set(rustleActs),
    low = new Set(lowPoses),
    from = { x: 0, y: 0, z: 0 },
    to = { x: 0, y: 0, z: 0 };

  return function scriptFoley(step, anchor) {
    if (!sound.ready()) return;
    const verb = step[1],
      a = typeof step[2] === 'string' ? walkerOf(step[2]) : null;

    if (verb === 'act' && a && active(a)) {
      const act = step[3],
        y = a.y + 1.1;
      if (drawing.has(act)) {
        const weighty = heavy(a);
        sound.placed(a.x, y, a.z, () => sound.drawBlade(weighty), 65);
      } else if (sheathing.has(act)) {
        const weighty = heavy(a);
        sound.placed(a.x, y, a.z, () => sound.sheatheBlade(weighty), 65);
      } else if (loosing.has(act)) {
        sound.placed(a.x, y + 0.3, a.z, () => sound.bowLoose(false), 90);
      } else if (rustling.has(act)) {
        const metal = armoured(a);
        sound.placed(a.x, y, a.z, () => sound.rustle(metal), 42);
      }
    } else if (verb === 'pose' && a && active(a)) {
      const pose = step[3];
      if (pose === guardPose && sheathed(a)) {
        const weighty = heavy(a);
        sound.placed(a.x, a.y + 1.1, a.z, () => sound.drawBlade(weighty), 60);
      } else if (low.has(pose)) {
        const metal = armoured(a);
        sound.placed(a.x, a.y + 0.7, a.z, () => sound.rustle(metal), 35);
      }
    } else if (verb === 'beam') {
      const kind = step[2],
        seconds = step[5] || 1;
      const hasFrom = pointOf(step[3], anchor, from),
        hasTo = pointOf(step[4], anchor, to);
      if (!hasFrom && !hasTo) return;
      const mx = hasFrom && hasTo ? (from.x + to.x) * 0.5 : hasFrom ? from.x : to.x,
        my = hasFrom && hasTo ? (from.y + to.y) * 0.5 : hasFrom ? from.y : to.y,
        mz = hasFrom && hasTo ? (from.z + to.z) * 0.5 : hasFrom ? from.z : to.z;
      onBeam(kind, seconds, mx, my, mz);
    } else if (verb === 'burst') {
      const kind = step[2],
        size = step[5] || 1;
      if (!pointOf(step[3], anchor, from)) return;
      if (kind === 'spray') sound.placed(from.x, from.y, from.z, () => sound.splash(size), 120);
      else if (kind === 'dust' && size >= heavyDust) {
        sound.placed(from.x, from.y, from.z, () => sound.thud(clamp(size * 0.08, 0.14, 0.35)), 140);
      } else onBurst(kind, size, from.x, from.y, from.z);
    }
  };
}
