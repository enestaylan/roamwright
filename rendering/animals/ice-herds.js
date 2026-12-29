/**
 * Beasts caught in ice: the living ones' own bodies (geometry/animals/cattle-body.js, canine-body.js) stopped in their stride or fallen on
 * their side, laid into a builder as still geometry, their coats dimmed to the ice's colour as deep as they lie. Touches no page, so a
 * worker can do it.
 *
 * ```js
 * buildFrozenBeast(into, mulberry32(11), { x: 0, y: 2, z: 0, colour: [0.1, 0.14, 0.18], look: { kind: 'deer', detail: 0 } });
 * ```
 *
 * @level place
 * @need animals frozen into the ice of a glacier or a crevasse
 * @module
 */

import * as THREE from 'three';
import { NO_ANIMAL_OPTIONS, cachePerOptions } from '../../geometry/animals/animal-options.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { canineRig, canineWork } from '../../geometry/animals/canine-body.js';
import { C, TRS } from '../../geometry/builder/primitives.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { castBeast, strideFrames } from '../../motion/animals/animal-bearing.js';
import { caninePose } from '../../motion/animals/animal-canine-bearing.js';
import { castArrays } from './animal-cattle-cast.js';
import { BONE, bindRig } from '../../motion/animals/quadruped-rig.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { cattleWork } from './animal-cattle-figure.js';

const MOMENTS = 6, // of one stride
  STEP = 1 / 240,
  SETTLE = 720, // steps until a run is settled
  FROST = [0.05, 0.055, 0.06], // what lies along the back
  MIDDLE = 0.8, // how high the middle of a running deer's body is, metres
  castsOf = cachePerOptions();

/** The beasts the ice knows by name: a build of cattle (geometry/animals/cattle-breeds.js) or a canine's look, and its run in metres a second. */
export const FROZEN_BEASTS = Object.freeze({
  deer: Object.freeze({ build: 'reindeer', run: 11 }),
  cattle: Object.freeze({ build: 'ox', run: 7 }),
  bison: Object.freeze({ build: 'bison', run: 9 }),
  wolf: Object.freeze({ look: Object.freeze({ breed: 'wolf', h: 1, coat: 0x8f8d86 }), run: 10 }),
});

// A canine at a run, its jaws parted, at each moment of its stride.
function canineRun({ look, run = 8 }, detail, options) {
  const body = geometryOf(atOnce(canineWork(look, detail, options))[1]),
    { rig } = canineRig(look, options),
    mesh = new THREE.SkinnedMesh(body),
    group = new THREE.Group(),
    size = look.h ?? 1,
    beast = { rig, pose: 'idle', seed: 0.37, x: 0, y: 0, z: 0, yaw: 0, group, fixY: 0, cur: null, hs: null },
    frames = [];
  bindRig(mesh, rig);
  group.add(mesh);
  let t = 0;
  const advance = () => {
    beast.z += (run / size) * STEP; // it is posed at the skeleton's own size, and scaled when it is cast
    group.position.z = beast.z;
    caninePose(beast, STEP, (t += STEP), null);
  };
  for (let i = 0; i < SETTLE; i++) advance();
  for (let k = 0; k < MOMENTS; k++) {
    const ahead = () => (rig.ph - k / MOMENTS + 1.5) % 1 >= 0.5;
    for (let i = 0; i < 2400 && ahead(); i++) advance();
    for (let i = 0; i < 2400 && !ahead(); i++) advance();
    rig.bones[BONE.jaw].rotation.x += 0.5;
    group.updateMatrixWorld(true);
    frames.push(castBeast({ mesh }, body).scale(size, size, size));
  }
  return frames;
}

// Laid on its left side, its lowest point on y = 0 and the middle of its flank over the origin.
function onItsSide(arrays) {
  const { position, normal } = arrays;
  let low = Infinity,
    across = 0;
  for (const of of [position, normal])
    for (let i = 0; i < of.length; i += 3) {
      const x = of[i];
      of[i] = -of[i + 1];
      of[i + 1] = x;
    }
  for (let i = 0; i < position.length; i += 3) {
    across += (position[i] * 3) / position.length;
    low = Math.min(low, position[i + 1]);
  }
  for (let i = 0; i < position.length; i += 3) {
    position[i] -= across;
    position[i + 1] -= low;
  }
  return arrays;
}

// A cast's arrays with the light and dark of its coat against the mean of it, which the colour asked for is then laid over: that alone gives the hue.
function marked({ position, normal, color, index = null }) {
  const attribute = (of, n) => (of.isBufferAttribute ? of : new THREE.BufferAttribute(of, n, !(of instanceof Float32Array))),
    [at, facing, coat] = [attribute(position, 3), attribute(normal, 3), attribute(color, 3)],
    tone = new Float32Array(at.count);
  let sum = 0;
  for (let i = 0; i < at.count; i++) {
    const light = coat.getX(i) + coat.getY(i) + coat.getZ(i);
    tone[i] = light;
    sum += light;
  }
  const mean = sum / at.count || 1;
  for (let i = 0; i < tone.length; i++) tone[i] = Math.min(2.2, tone[i] / mean);
  return { at, facing, tone, index };
}

const attributesOf = geometry => ({ ...geometry.attributes, index: geometry.index });

function castOf(kind, detail, fallen, options) {
  const beast = (typeof kind === 'string' ? FROZEN_BEASTS[kind] : kind) ?? FROZEN_BEASTS.deer,
    made = castsOf(options),
    key = `${JSON.stringify(beast)} ${detail} ${fallen}`;
  if (made[key]) return made[key];
  if (beast.look) return (made[key] = canineRun(beast, detail, options).map(frame => marked(attributesOf(frame))));
  if (fallen)
    return (made[key] = castArrays({ build: beast.build, casts: [[false, detail, true]], own: {} }, options).map(cast =>
      marked(onItsSide(cast)),
    ));
  const H = atOnce(cattleWork(beast.build, [detail, detail], options)),
    { frames } = atOnce(strideFrames(H, beast.run ?? 8, MOMENTS));
  return (made[key] = frames.map(frame => marked(attributesOf(frame))));
}

/**
 * One beast stopped in its stride, or fallen, standing at (x, y, z).
 * @param {import('../../geometry/builder/builder.js').GB} builder Where it is laid.
 * @param {() => number} random Draws what is not given of `pitch`, `roll`, `moment`, `girth` and `tone`, in that order.
 * @param {object} options
 * @param {number} options.x Metres; `y` is under its hooves, or under the flank it lies on.
 * @param {number} options.y
 * @param {number} options.z
 * @param {number[]} options.colour The middle of its coat, linear.
 * @param {object} [options.look]
 * @param {string | { build: string, run?: number } | { look: object, run?: number }} [options.look.kind] One of `FROZEN_BEASTS`, or a beast in the same words.
 * @param {number} [options.look.scale] Against the living one's size.
 * @param {number} [options.look.yaw] The way it faces, radians, and how it is tipped, `pitch` and `roll`.
 * @param {number} [options.look.pitch]
 * @param {number} [options.look.roll]
 * @param {number} [options.look.moment] Where it was in its stride, 0 to 1.
 * @param {number} [options.look.girth] How broad it is and `tone`, how pale, against its fellows.
 * @param {number} [options.look.tone]
 * @param {boolean} [options.look.fallen] On its left side, its legs loose.
 * @param {number} [options.look.detail] 0 for one deep in the ice, 1 behind the face of it, 2 to stand beside.
 * @param {number} [options.look.frost] How much rime lies along its back.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options.options]
 */
export function buildFrozenBeast(builder, random, { x, y, z, colour, look = {}, options = NO_ANIMAL_OPTIONS }) {
  const {
      kind = 'deer',
      scale = 1,
      yaw = 0,
      pitch = (random() - 0.45) * 0.28,
      roll = (random() - 0.5) * 0.24,
      moment = random(),
      girth = 0.94 + 0.12 * random(),
      tone = 0.82 + 0.36 * random(),
      fallen = false,
      detail = 1,
      frost = 1,
    } = look,
    casts = castOf(kind, detail, fallen, options),
    { at, facing, tone: coat, index } = casts[Math.floor(moment * casts.length) % casts.length],
    before = builder.M;
  builder.M = TRS(x, y, z, scale * (fallen ? 1 : girth), scale * (fallen ? girth : 1), scale, yaw, pitch, roll).clone();
  if (before) builder.M.premultiply(before);
  for (let k = 0, n = index ? index.count : at.count; k < n; k++) {
    const i = index ? index.getX(k) : k,
      up = Math.max(0, facing.getY(i)) * frost,
      c = j => Math.min(1, colour[j] * tone * coat[i] + FROST[j] * up);
    builder.raw(at.getX(i), at.getY(i), at.getZ(i), facing.getX(i), facing.getY(i), facing.getZ(i), c(0), c(1), c(2));
  }
  builder.M = before;
}

/**
 * A running herd in the wall of a crevasse (`buildIceCrevasse`'s `wallSampleAt`): some with their shoulders out of the ice, the rest behind it,
 * taking its colour the deeper they are.
 * @param {import('../../geometry/builder/builder.js').GB} builder
 * @param {object} options
 * @param {(s: number, side: -1 | 1, yFrac: number) => { x: number, y: number, z: number, nx: number, nz: number, ang: number }} options.wallSampleAt
 * @param {number} [options.s0] The stretch of the wall it runs through, metres along it.
 * @param {number} [options.s1]
 * @param {-1 | 1} [options.side] Which wall.
 * @param {number} [options.count]
 * @param {(string | object)[]} [options.kinds] Taken in turn, `buildFrozenBeast`'s.
 * @param {[number, number]} [options.yRange] How high up the wall, as shares of its height.
 * @param {number} [options.protrudeShare] What share of them come out of the ice.
 * @param {number} [options.coat] The middle of their coats, sRGB, and `depths`, the colour of the ice they fade into.
 * @param {number} [options.depths]
 * @param {() => number} [options.random]
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options]
 * @returns {{ x: number, y: number, z: number, kind: string | object, buried: number }[]} The middle of each one's body.
 */
export function buildFrozenHerd(
  builder,
  {
    wallSampleAt,
    s0: smallest = 10,
    s1: largest = 46,
    side = 1,
    count = 14,
    kinds = ['deer', 'deer', 'deer', 'wolf'],
    yRange = [0.18, 0.65],
    protrudeShare = 0.35,
    coat = 0x93745e,
    depths = 0x659db7,
    random = mulberry32(43),
  },
  options = NO_ANIMAL_OPTIONS,
) {
  const own = C(coat),
    deep = C(depths);
  return Array.from({ length: count }, (_, i) => {
    const s = lerp(smallest, largest, (i + 0.15 + random() * 0.7) / Math.max(1, count)),
      on = wallSampleAt(s, side, lerp(yRange[0], yRange[1], random())),
      out = random() < protrudeShare,
      // the hips stay in the ice even of those in front
      buried = out ? -0.065 + random() * 0.25 : 0.34 + random() * 0.46,
      x = on.x - on.nx * buried,
      z = on.z - on.nz * buried,
      yaw = on.ang + side * (0.36 + random() * 0.58),
      into = clamp((buried + 0.065) / 0.865, 0, 1) * 0.8,
      kind = kinds[i % kinds.length],
      scale = 0.9 + random() * 0.26,
      colour = own.map((v, k) => lerp(v, deep[k], into));
    buildFrozenBeast(builder, random, { x, y: on.y - MIDDLE * scale, z, colour, look: { kind, yaw, scale, detail: out ? 1 : 0 }, options });
    return { x, y: on.y, z, kind, buried };
  });
}
