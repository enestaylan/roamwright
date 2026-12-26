/**
 * How a limbed beast carries its head: the neck, of two bones or of more, the head on it, the jaw, and the tail that answers them behind. No Three.js: only
 * the bones' own turns are written.
 *
 * @level part
 * @module
 */
import { NAPES } from '../../geometry/animals/limbed-landmarks.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * @typedef {object} NeckManner How a neck of more than two bones is held, as turns from how it was sculpted: one for each of its bones from the root up
 *   and a last one for the head, radians, more than 0 downward.
 * @property {number[]} stand Raised, as it stands: back at the root and forward again below the head. @property {number[]} fly Laid out before it in flight.
 * @property {number[]} [fight] Drawn back to strike.
 */

/** The bones of a build's neck by name, from the root up. */
const neckOf = build => ['neck', ...NAPES.filter(name => build.joints[name]), 'neck2'];

/** How far a head hangs from level as its beast grazes, radians, and how high over the ground its lips are, hip heights. */
const GRAZING = { slope: 1.25, lips: 0.04, most: 2.6, low: 0.62 }; // `low`: how much of the bend is the lower half's

/**
 * How far a beast bends its neck for its mouth to be at the ground: what `carryHead` turns the neck and the head by as it grazes.
 *
 * @param {import('../../geometry/animals/limbed-landmarks.js').LimbedBuild} build The beast as numbers, of which it reads the `joints` of the neck and the `head`.
 * @returns {{ neck: number, head: number }} Radians downward: over the whole neck, and of the head on it. A neck too short to reach goes as far as it does.
 */
function grazeOf({ joints, head }) {
  const line = [joints.neck, ...NAPES.filter(name => joints[name]).map(name => joints[name]), joints.neck2, joints.poll],
    count = line.length - 1,
    lipsAt = bend => {
      let y = line[0][0],
        turn = 0;
      for (let i = 0; i < count; i++) {
        const above = i / (count - 1);
        turn += ((bend * 2) / count) * (GRAZING.low * (1 - above) + (1 - GRAZING.low) * above);
        const [up, along] = [line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]];
        y += up * Math.cos(turn) - along * Math.sin(turn);
      }
      return y - head.long * Math.sin(GRAZING.slope);
    };
  let low = 0,
    high = GRAZING.most;
  for (let i = 0; i < 20; i++) {
    const middle = (low + high) / 2;
    if (lipsAt(middle) > GRAZING.lips) low = middle;
    else high = middle;
  }
  return { neck: low, head: GRAZING.slope - head.slope - low };
}

/**
 * Bends a neck. One of two bones takes the two turns as they are. A longer one spreads them over its length, the root's fading out as the top's comes in,
 * so that no one joint kinks; and it has a bearing of its own under them.
 *
 * @param {object} state The beast's state. @param {object} state.manner How it moves (`LimbedManner`).
 * @param {{ up: number, fight: number, fly: number, t: number, seed: number }} now The frame.
 * @param {number[]} root The turn of its lower half, [nod, turn, roll]. @param {number[]} top That of its upper half.
 * @param {number} cut How far a blow is driven home, 0 to 1: a neck drawn back to strike goes out with it.
 * @returns {number} What the head has to nod to stay level on it.
 */
function bendNeck({ neck, manner }, { up, fight, fly, t, seed }, root, top, cut) {
  const last = neck.length - 1;
  if (last < 2) {
    neck[0].rotation.set(...root);
    neck[last].rotation.set(...top);
    return 0;
  }
  const { stand, fly: flown, fight: drawn = stand } = manner.neck,
    held = i => lerp(lerp(stand[i], drawn[i], fight * (1 - cut)), flown[i], Math.max(fly, 0.6 * cut)) * up;
  for (let i = 0; i <= last; i++) {
    const above = i / last,
      a = (2 * (1 - above)) / neck.length,
      b = (2 * above) / neck.length,
      wave = (manner.weave ?? 0.05) * 0.5 * Math.sin(t * 0.5 + seed * 6 - i * 0.9) * up;
    neck[i].rotation.set(held(i) + a * root[0] + b * top[0], a * root[1] + b * top[1] + wave, a * root[2] + b * top[2]);
  }
  return held(last + 1);
}

/**
 * One frame of its neck, head, jaw and tail. The neck undoes what the trunk does, so that the head stays level and goes where the eyes are.
 *
 * @param {object} state The beast's state (`bindLimbed`).
 * @param {object} now The frame, as `limbedPose` has it.
 * @param {object} trunk What the trunk does in it, radians where not said otherwise.
 * @param {number} trunk.pitch How far it is turned nose down. @param {number} trunk.rear How far it is reared.
 * @param {number} trunk.flex How far the back is bent in a gallop.
 * @param {number} trunk.cling How far it is turned up against a wall.
 * @param {number} trunk.step The stride's swing, -1 to 1.
 * @param {number} trunk.cut How far a blow is driven home, 0 to 1.
 * @param {number} trunk.calm How much it is at rest, 0 to 1.
 * @param {number} trunk.totter How it is shaken by what holds it, -1 to 1.
 */
function carryHead(state, now, { pitch, rear, flex, cling, step, cut, calm, totter }) {
  const { bones, manner, gait } = state,
    { t, seed, up, down, walk, bound, breath, fight, held, kick, phase, air, crouch, fly } = now,
    weave = manner.weave ?? 0.05,
    trunk = pitch - 0.37 * rear + 0.26 * flex,
    undo = -clamp(trunk, -1.3, 0.8) * up,
    turn = state.lookYaw * up * (1 - 0.35 * fight) + 0.22 * clamp(gait.turn, -1.5, 1.5) * walk,
    nod = state.lookPitch * up,
    fall = (manner.lie.neck ?? 0) * state.fell * down,
    { lie } = manner,
    drop = (lie.drop ?? 0) * state.fell * down * (1 - state.thrash);
  const root = [
      0.36 * undo +
        0.45 * state.limp * up +
        0.3 * nod +
        0.22 * cut -
        0.2 * state.roar +
        0.18 * crouch -
        0.06 * bound +
        weave * 0.5 * Math.sin(t * 0.83 + seed * 5) * calm,
      0.34 * turn - 0.4 * (manner.sway ?? 0.06) * step + weave * Math.sin(t * 0.55 + seed * 3) * (1 - 0.5 * fight) * up + drop,
      fall + 0.08 * kick * Math.sin(t * 7),
    ],
    top = [
      0.3 * undo + 0.3 * nod + 0.12 * cut - 0.1 * state.roar + weave * 0.6 * Math.sin(t * 0.83 + seed * 5 - 1.1) * calm,
      0.33 * turn + 1.1 * weave * Math.sin(t * 0.55 + seed * 3 - 1.2) * (1 - 0.5 * fight) * up + 0.12 * totter + 0.8 * drop,
      0.6 * fall + 0.08 * kick * Math.sin(t * 7 - 0.8),
    ],
    grazes = state.graze * up;
  if (grazes > 0) {
    root[0] += GRAZING.low * state.grazing.neck * grazes;
    top[0] += (1 - GRAZING.low) * state.grazing.neck * grazes;
  }
  const poise = bendNeck(state, now, root, top, cut) + state.grazing.head * grazes + 0.05 * grazes * Math.sin(t * 1.7 + seed * 9);
  bones.head.rotation.set(
    0.34 * undo * (cling > 0.1 ? 0.8 : 1) +
      0.4 * nod -
      0.26 * cut -
      0.24 * state.roar +
      0.03 * Math.sin(t * 0.8 + seed) * calm -
      0.1 * air +
      poise,
    0.33 * turn + 0.05 * Math.sin(t * 0.37 + 1.4 + seed * 4) * calm,
    0.2 * sstep(0.55, 0.9, Math.sin(t * 0.23 + seed * 9)) * calm +
      0.05 * state.roar * Math.sin(t * 29) +
      0.25 * kick * Math.sin(t * 7.3 - 1.4) -
      0.7 * clamp(state.bank, -1, 1) * fly * up,
  );
  const open =
    0.03 +
    0.02 * breath +
    0.05 * bound +
    0.14 * fight +
    0.45 * cut +
    0.6 * state.roar +
    0.4 * state.talons +
    0.25 * held +
    0.3 * kick * (0.6 + 0.4 * Math.sin(t * 9)) +
    0.18 * down * (1 - state.thrash) +
    // it crops the grass in bites
    0.1 * grazes * Math.max(0, Math.sin(t * 9 + seed * 5));
  bones.jaw.rotation.x = Math.min(0.68, open) - state.gape;
  for (let i = 0; i < state.tail.length; i++) {
    const late = i * 0.6,
      share = 0.5 + 0.18 * i;
    state.tail[i].rotation.set(
      // it does not go into the ground as the beast rears before it
      Math.max(0, rear) * (i ? 0.22 : 1.15) -
        0.05 * bound +
        0.05 * crouch * i +
        0.22 * kick * Math.sin(t * 4.4 - late) +
        0.03 * Math.sin(phase * 2 - late) * walk +
        // in the air it is held out straight behind, and gives a little to every beat
        fly * (0.06 + 0.05 * state.power * Math.sin(state.beat * TAU - 1.2 - late)),
      share *
        ((manner.sway ?? 0.06) * 2.2 * walk * Math.sin(phase - late) + 0.09 * Math.sin(t * (0.8 + 1.8 * fight) + seed * 7 - late) * up) +
        0.24 * state.drag * share * up -
        // it steers
        0.12 * state.bank * fly * share,
      (lie.tail ?? 0) * state.fell * down,
    );
  }
}

export { bendNeck, carryHead, grazeOf, neckOf };
