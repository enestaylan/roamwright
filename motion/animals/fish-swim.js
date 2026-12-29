/**
 * How a fish swims: a wave that runs back along its body faster than it goes forward, small at the head and widest at the tail. A tail
 * sweeps 15 to 20 parts in a hundred of the length from side to side whatever the speed, and speed comes by how often it beats: three
 * tenths of the way it goes in a beat (a Strouhal number of 0.3), and twice that for one that swims like an eel.
 *
 * ```js
 * const { tail } = SWIMS;
 * const beats = beatsAt(tail, 1.5); // a second, at one and a half lengths a second
 * ```
 *
 * @level part
 * @need a fish that swims with its whole body, faster beats for a faster fish
 * @module
 */

import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';

/** Two ways to swim. `sweep` at the nose, the least and the tail, as shares of the length to one side; `wave` in lengths; `strouhal`. */
export const SWIMS = {
  /** A trout, a shark: the fore half nearly still. */
  tail: { nose: 0.02, still: 0.012, tail: 0.095, wave: 1.0, strouhal: 0.3 },
  /** A catfish, an eel: the whole body bends. */
  body: { nose: 0.03, still: 0.03, tail: 0.1, wave: 0.72, strouhal: 0.5 },
};

/**
 * How far to a side the body swings at `u` of its length back from the nose.
 *
 * @param {object} options
 * @param {number} options.still The same just behind the head, where it swings least.
 * @param {number} options.tail And at the tail.
 * @param {number} u The place along the body, 0 the nose to 1 the tail.
 * @returns {number} The swing, in lengths.
 */
export function sweepAt({ nose, still, tail }, u) {
  return u < 0.3 ? lerp(nose, still, u / 0.3) : still + (tail - still) * ((u - 0.3) / 0.7) ** 1.7;
}

/**
 * Beats of the tail in a second at a speed in lengths a second; a hanging fish still sculls.
 *
 * @param {object} options
 * @param {number} options.strouhal How fast the tail beats for its speed, about 0.3 for every fish.
 * @param {number} speed Its speed, lengths a second.
 * @param {number} [length=1] The fish's length, metres: a great one beats more slowly.
 */
export const beatsAt = ({ tail, strouhal }, speed, length = 1) =>
  Math.max(0.42 / Math.sqrt(length), (strouhal * Math.abs(speed)) / (2 * tail));

/**
 * The parts of a jointed fish that swimming moves.
 *
 * @param {object} form A row of geometry/animals/fish-breeds.js.
 * @param {Object<string, import('three').Bone>} bones
 * @param {number} [length] Metres: a great one beats more slowly.
 * @returns {object} The rig, for `swimFish`.
 */
export function swimmerRig(form, bones, length = 1) {
  const spine = form.spine.map((_, i) => bones['spine' + i]);
  return {
    form,
    spine,
    at: form.spine.map(z => (1 - z) / 2), // how far back from the nose each joint is
    jaw: bones.jaw,
    fins: [bones.finL, bones.finR],
    feelers: ['feelerL', 'feelerR'].filter(name => bones[name + 0]).map(name => [bones[name + 0], bones[name + 1]]),
    swim: form.barbels ? SWIMS.body : SWIMS.tail,
    length,
    rest: spine[0].position.x,
    phase: 0,
    breath: 0,
    gape: 0,
    drive: 0,
    bend: 0,
  };
}

/**
 * Moves a jointed fish on by `dt` seconds. The phase is carried on, so a change of speed never throws the tail across.
 * @param {ReturnType<typeof swimmerRig>} rig
 * @param {number} dt
 * @param {number} speed Lengths a second.
 * @param {number} turn Radians a second, to the left above 0.
 * @param {number} feeding How wide it opens its jaws, 0 to 1.
 * @param {number} [life] What is left of its motion as it goes limp.
 */
export function swimFish(rig, dt, speed, turn, feeding, life = 1) {
  const { spine, at, swim, form } = rig,
    beats = beatsAt(swim, speed, rig.length),
    ease = 1 - Math.exp(-dt * 3);
  rig.phase = (rig.phase + dt * TAU * beats * life) % TAU;
  rig.breath = (rig.breath + dt * 0.7 * life) % TAU;
  rig.gape += (feeding - rig.gape) * (1 - Math.exp(-dt * 5));
  // a fish that hangs in the water sculls with half its sweep
  rig.drive += (Math.min(1, 0.45 + Math.abs(speed) * 1.4) - rig.drive) * ease;
  rig.bend += (clamp(turn, -1.2, 1.2) * 0.42 - rig.bend) * ease;
  const much = rig.drive * life,
    across = u => sweepAt(swim, u) * much * Math.sin(rig.phase - (TAU * u) / swim.wave);
  spine[0].position.x = rig.rest + across(at[0]);
  let before = 0;
  for (let i = 0; i < spine.length; i++) {
    const next = at[i + 1] ?? at[i] + 0.08,
      // the lie of the back from this joint to the next, and the curve of a turn, shared evenly down it
      lie = Math.atan2(across(at[i]) - across(next), next - at[i]);
    spine[i].rotation.y = lie - before - (i ? rig.bend / spine.length : -rig.bend * 0.3) * life;
    before = lie;
  }
  const breath = 0.5 + 0.5 * Math.sin(rig.breath * 2);
  rig.jaw.rotation.x =
    -form.jaw.open * (1 + (form.jaw.shut ?? 0.1)) * (1 - rig.gape) + 0.045 * breath * life * (1 - rig.gape) + 0.14 * rig.gape;
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1,
      fin = rig.fins[i];
    // the front fins lift and tip to steer: the inner one drops in a turn; a still fish paddles with them
    fin.rotation.z = side * (0.12 * Math.sin(rig.breath * 2 + i) * (1.4 - rig.drive) - side * rig.bend * 0.8);
    fin.rotation.x = -0.1 * rig.gape + 0.08 * Math.sin(rig.breath + i * 2);
  }
  for (const [i, [root, tip]] of rig.feelers.entries()) {
    const sway = Math.sin(rig.breath * 1.3 + i * 2.1),
      side = i ? 1 : -1;
    root.rotation.y = side * (0.12 * sway - 0.1 * rig.drive) - across(0) * 5;
    root.rotation.x = 0.1 * Math.sin(rig.breath + i);
    tip.rotation.y = side * 0.25 * Math.sin(rig.breath * 1.3 + i * 2.1 - 0.9);
    tip.rotation.x = 0.16 * Math.sin(rig.breath - 0.7 + i);
  }
}
