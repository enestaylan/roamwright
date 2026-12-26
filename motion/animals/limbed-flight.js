/**
 * How a limbed beast with wings (geometry/animals/limbed-wing.js) flies: when it beats them and when it glides, how it leans into a turn, noses up and down, folds
 * for a stoop, flares to strike, and falls. What it makes of a frame is a few numbers on the beast's own state, which `limbedPose` puts into the trunk and
 * the limbs; the wings themselves are set here. No Three.js.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { bindWing, setWing } from './wing-beat.js';

/**
 * @typedef {object} LimbedWingManner How a build carries its wings.
 * @property {number} [beat] Beats a second; from its size if not given, a great one's slower.
 * @property {number} [stroke] How far the shoulder swings either way at full power, radians (0.6). @property {number} [glide] How far the wings are held
 *   above level as it glides (0.12). @property {number} [soars] How much of level flight is spent on still wings, 0 to 1 (0.45).
 * @property {number} [after] How long after the pair before it each further pair of wings beats, as a share of a beat (0.22): 0.5 for a dragonfly's.
 * @property {number} [mantle] How far it spreads them on the ground when it threatens, 0 to 1 (0.4).
 * @property {number} [gather] How much of the sheet to its flank is left to see when they are shut (0.16).
 */

/**
 * @typedef {object} LimbedFlight What it does on the wing, in a `LimbedAct`.
 * @property {number} [fly] 0 on the ground to 1 borne by its wings. @property {number} [rise] Metres a second it climbs; below 0 it comes down.
 * @property {number} [stoop] It drops on its mark with its wings shut, 0 to 1. @property {number} [talons] It strikes with its feet from the air, 0 to 1.
 * @property {number} [skim] It goes low over ground or water and beats shallow, 0 to 1. @property {boolean} [bears] It carries something under its forefeet.
 * @property {number} [pitch] How far its body is turned nose down, radians. @property {number} [bank] How far it is rolled, radians.
 */

const NUMBERS = ['fly', 'beat', 'power', 'stoop', 'talons', 'skim', 'bears', 'pitch', 'bank', 'streams'],
  // Where the limbs go in the air: [out, up, ahead] of the root in lengths of the limb. They lie back along the body, as a flying heron's or bat's do
  AIR = {
    trailFore: [0.12, -0.19, -0.5],
    trailHind: [0.1, -0.08, -0.93],
    strikeFore: [0.14, -0.72, 0.56],
    strikeHind: [0.16, -0.78, 0.42],
    bear: [0.04, -0.88, 0.08],
  };

/**
 * Gives a beast's state its wings and the numbers of its flight.
 *
 * @param {Object<string, object>} bones The figure's bones by name.
 * @param {Object<string, { open: number[], closed: number[] }> | null} folds Its wings' turns (rendering/animals/wing-fold.js), or null for one without wings.
 * @param {Object<string, string>[]} pairs What the bones of each pair of its wings are called, the foremost pair first.
 * @returns {object} What `limbedPose`'s state holds of it: `wings`, and every number at rest on the ground.
 */
function bindFlight(bones, folds, pairs) {
  const wings =
    folds &&
    pairs.flatMap((named, pair) =>
      ['L', 'R'].map(side => ({ sign: side === 'L' ? -1 : 1, pair, bones: bindWing(bones, folds, side, named) })),
    );
  return { wings, ...Object.fromEntries(NUMBERS.map(name => [name, 0])) };
}

/**
 * One frame of its flight, before its trunk is set.
 *
 * @param {object} state The beast's state, changed in place.
 * @param {LimbedFlight & { dead?: boolean }} act What it does now.
 * @param {object} frame
 * @param {number} frame.dt Seconds since the last frame. @param {number} frame.t Seconds on the world's clock.
 * @param {number} frame.seed 0 to 1, which sets it out of step with the others.
 * @param {boolean} [frame.anew=false] It is new here, or was put elsewhere: it takes up what it does at once.
 */
function advanceFlight(state, act, { dt, t, seed, anew = false }) {
  if (!state.wings) return;
  const { beat = 0.82 / Math.sqrt(state.hip), soars = 0.45 } = state.manner.wing ?? {},
    ease = (name, to, rate) => (state[name] = lerp(state[name], to, anew ? 1 : Math.min(1, dt * rate))),
    alive = act.dead ? 0 : 1,
    rise = act.rise ?? 0,
    // some beats and then a glide, each a few breaths long
    bout = sstep(-0.35, 0.35, Math.sin(t * 0.42 * beat ** 0.5 * 1.6 + seed * 19) + 1 - 2 * soars),
    wanted = clamp(Math.max(bout + 0.12 * rise, sstep(0.4, 3, rise), 0.5 * (act.skim ?? 0)), 0.04, 1);
  ease('fly', act.fly ?? 0, 5);
  ease('stoop', (act.stoop ?? 0) * alive, 4);
  ease('talons', (act.talons ?? 0) * alive, 5);
  ease('skim', act.skim ?? 0, 3);
  ease('bears', act.bears ? 1 : 0, 4);
  ease('streams', act.dead ? state.fly : 0, 3);
  // as it leaves the ground, and as it checks itself above its mark, it beats with all it has
  ease('power', Math.max(wanted, act.fly > 0.02 && act.fly < 0.9 ? 1 : 0) * alive * (1 - state.stoop), 1.8);
  state.pitch = act.pitch ?? 0;
  state.bank = act.bank ?? 0;
  // the stroke down takes longer than the stroke up
  state.beat = (state.beat + dt * beat * (0.82 + 0.3 * state.power) * (Math.cos(state.beat * Math.PI * 2) > 0 ? 1.2 : 0.86)) % 1;
}

/**
 * How its body rides the beat: up as the wings go down.
 *
 * @param {object} state The beast's state.
 * @returns {number} Hip heights above where it would be on still wings.
 */
function ridden(state) {
  return -0.075 * state.fly * state.power * (1 - 0.6 * state.skim) * Math.sin(state.beat * Math.PI * 2 - 0.5);
}

/**
 * Where a limb goes in the air.
 *
 * @param {object} state The beast's state. @param {boolean} fore Whether it is a limb of the chest and not of the hips.
 * @param {(aim: number[], share: number, tilt: number, close: number) => void} go Moves the limb's aim a share of the way: its place, how its palm is
 *   turned and how far its digits are closed.
 * @param {number} drift -1 to 1, which moves the limbs a little out of step.
 */
function limbInAir(state, fore, go, drift) {
  const { fly, talons, bears, streams } = state;
  if (fly < 0.001) return;
  const trail = fore ? AIR.trailFore : AIR.trailHind;
  go([trail[0], trail[1] + 0.03 * drift, trail[2]], fly, fore ? 2.5 : 2.75, 0.55);
  if (fore) go(AIR.bear, fly * bears, 0.2, 0.75);
  go(fore ? AIR.strikeFore : AIR.strikeHind, fly * talons, -0.55, -0.3);
  go([0.2, -0.35 + 0.2 * drift, fore ? 0.45 : -0.3], streams, 0.5, 0.35);
}

/**
 * Sets its wings: shut along the flanks on the ground, half raised in a threat, spread and beating in the air, folded back for a stoop, thrown wide and
 * forward to strike, and streaming above it as it falls dead, whichever way up it is.
 *
 * @param {object} state The beast's state.
 * @param {{ t: number, down: number, up: number, fight: number, held: number, kick: number, breath: number }} now The frame, as `limbedPose` has it.
 */
function setWings(state, { t, down, up, fight, held, kick, breath }) {
  if (!state.wings) return;
  const { fly, power, talons, skim, streams, stoop, fell } = state,
    { stroke = 0.6, glide = 0.12, mantle: most = 0.4, gather, after = 0.22 } = state.manner.wing ?? {},
    land = 1 - fly,
    mantle = Math.max(most * fight, 0.5 * most * held, 0.8 * most * state.roar) * up * land,
    reach = stroke * power * (1 - 0.72 * skim) * (1 - talons * 0.4);
  for (const { sign, pair, bones } of state.wings) {
    const turn = (state.beat - pair * after) * Math.PI * 2,
      rising = Math.max(0, Math.cos(turn)),
      under = sign === -fell,
      sprawl = (under ? 0 : 0.14) * down * (1 - streams),
      shut = 1 - Math.max(fly, mantle, sprawl),
      // drawn in on the way up, a little on a glide as the air lifts it, and nearly shut in a stoop
      drawn = fly * (0.24 * power * rising ** 1.4 * (1 - talons) + 0.06 * (1 - power)) + 0.74 * fly * stoop * (1 - talons) + 0.2 * streams,
      lift =
        fly * (1 - streams) * (glide + reach * Math.sin(turn) + 0.42 * talons + 0.1 * stoop) +
        streams * Math.cos(state.bank) * (1.05 + 0.12 * Math.sin(t * 7 + sign)) +
        0.32 * mantle +
        (under ? 1.1 : -0.3) * down * (1 - streams) +
        0.22 * kick * Math.sin(t * 8 + sign) +
        0.01 * breath * land,
      late = fly * (0.62 * reach * Math.sin(turn - 1) + 0.05 * (1 - power)) + streams * 0.3 * Math.sin(t * 9 + 2 * sign);
    setWing(bones, sign, { shut: clamp(shut + drawn, 0, 1), lift, late, gather });
  }
}

export { advanceFlight, bindFlight, limbInAir, ridden, setWings };
