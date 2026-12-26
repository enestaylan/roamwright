/**
 * Small beasts that go about one place each: crabs over a wreck, sandpipers on a beach, mice in a barn. Each stands a while, runs a hand's breadth or
 * two, stands again, and gives way before whoever comes near, and is back when they have gone. What it is and how it moves its legs are the crowd's
 * own (`createWalkerCrowd`): this says only where each is.
 *
 * ```js
 * import { mulberry32 } from 'roamwright';
 * import { createSkittering } from 'roamwright/rendering/animals/skittering.js';
 *
 * const random = mulberry32(5),
 *   places = Array.from({ length: 40 }, () => ({ x: 20 * random(), z: 6 * random(), size: 0.1 }));
 * const step = createSkittering({ crowd: beetles, places, ground: () => 0, eye: camera.position, random }); // `beetles`: a `createWalkerCrowd` of 40
 * onFrame(seconds => step(seconds));
 * ```
 *
 * @level part
 * @need crabs, shore birds, lizards or mice that stand, dart and keep out of one's way
 * @module
 */
import { TAU, clamp, sstep } from '../../math/numbers/scalar.js';

/** How they go about, metres and seconds: how far from its place one runs, how long it takes from run to run and which share of that it runs for; from how
 *  near one gives way and how far, and how quickly it is off and back again, metres a frame. */
export const SKITTER = Object.freeze({
  ...{ reach: 0.7, every: 3.33, runs: [0.72, 0.98], shyAt: 2.6, bold: 0.8, gives: 1.6, off: 0.05, back: 0.02 },
  sidelong: false, // true for a crab, which turns to where it goes whichever of its two sides is the nearer
});

const TURN = 0.3, // the share of a turn it makes in a frame
  STILL = 5e-4, // metres a frame: slower, and it keeps the way it faces
  [ACROSS, ALONG] = [2.4, 3.7]; // radians from one of its halts to the next, so that no round of them comes again soon

/**
 * Sets them going.
 *
 * @param {object} options
 * @param {{ begin: (t: number) => void, place: (i: number, x: number, y: number, z: number, yaw: number, size: number) => void, end: () => void }} options.crowd
 *   What draws them: `createWalkerCrowd`, with room for as many as there are places.
 * @param {{ x: number, z: number, size: number }[]} options.places Where each keeps, and its size as the crowd takes it.
 * @param {(x: number, z: number) => number} options.ground The height they run on, metres.
 * @param {{ x: number, z: number }} options.eye Who they give way to, read at every step.
 * @param {{ x: number, z: number }} [options.origin] What is added to each place and taken from none of the rest: the middle of theirs in the world.
 * @param {() => number} options.random Repeatable numbers.
 * @param {Partial<typeof SKITTER>} [options.ways]
 * @returns {(t: number) => void} Draws them as they are at the second `t`; called once a frame. It allocates nothing.
 */
export function createSkittering({ crowd, places, ground, eye, origin = { x: 0, z: 0 }, random, ways = {} }) {
  const { reach, every, runs, shyAt, bold, gives, off: goes, back, sidelong } = { ...SKITTER, ...ways },
    each = places.map(({ x, z, size }) => ({
      ...{ x, z, size, phase: random() * 60, way: random() * TAU, yaw: random() * TAU },
      ...{ fled: 0, wasX: NaN, wasZ: NaN },
    })),
    haltX = (beast, n) => beast.x + Math.sin(n * ACROSS + beast.way) * reach,
    haltZ = (beast, n) => beast.z + Math.cos(n * ALONG + beast.way) * reach;
  return t => {
    crowd.begin(t);
    for (let i = 0; i < each.length; i++) {
      const beast = each[i],
        beat = t / every + beast.phase,
        halt = Math.floor(beat),
        go = sstep(runs[0], runs[1], beat - halt),
        atX = haltX(beast, halt) * (1 - go) + haltX(beast, halt + 1) * go,
        atZ = haltZ(beast, halt) * (1 - go) + haltZ(beast, halt + 1) * go,
        fromX = origin.x + atX - eye.x,
        fromZ = origin.z + atZ - eye.z,
        far = Math.hypot(fromX, fromZ);
      beast.fled += clamp(gives * sstep(shyAt, bold, far) - beast.fled, -back, goes);
      const share = beast.fled / Math.max(far, 0.1),
        x = atX + fromX * share,
        z = atZ + fromZ * share,
        dx = x - beast.wasX,
        dz = z - beast.wasZ;
      if (Math.hypot(dx, dz) > STILL) {
        const turn = Math.atan2(dx, dz) - beast.yaw;
        beast.yaw += TURN * (sidelong ? Math.atan(Math.tan(turn)) : Math.atan2(Math.sin(turn), Math.cos(turn)));
      }
      beast.wasX = x;
      beast.wasZ = z;
      crowd.place(i, origin.x + x, ground(x, z), origin.z + z, beast.yaw, beast.size);
    }
    crowd.end();
  };
}
