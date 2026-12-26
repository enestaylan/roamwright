/**
 * Water that spouts out of a wall: where a dam leaks, a dyke fails, a pipe or a gargoyle lets go. Each jet leaves its hole at a speed and falls
 * in an arc as a thrown thing does, spreading and tearing as it goes, round as seen from every side. Plain arrays, worker-safe; its marks are
 * those of a waterfall (`waterfall.js`), so one material draws both. `createWaterJets` (`rendering/water/water-jets.js`) makes the meshes.
 *
 * ```js
 * import { waterJetArrays } from 'roamwright/geometry/land/water-jet.js';
 *
 * const { position, fall, index } = waterJetArrays([{ x: 0, y: 6, z: 0, speed: 4, thick: 0.4, foot: 0 }]);
 * ```
 *
 * @level place
 * @need water spouting out of a cracked dam, a leaking wall, a spout or a burst pipe
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp, sstep } from '../../math/numbers/scalar.js';
import { GRAVITY } from '../../motion/physics/free-fall.js';

/** The shape of a jet, in metres unless said. */
export const WATER_JET = Object.freeze({
  speed: 4, // metres a second as it leaves
  thick: 0.3, // across at the hole
  foot: 0, // the height it strikes
  turn: 0, // the way it is thrown, radians: 0 to +z, a quarter turn on to +x
  rises: 0, // how far up it is thrown, radians
  spreads: 0.1, // wider by this, across, for each metre it has fallen
  breaks: 1.4, // the metres it falls until it is white all through
});

const SIDES = 8,
  ROWS = 14,
  FINER = 3; // its marks are smaller than a river's, as it is

/**
 * How long a jet is in the air.
 * @param {number} drop Metres from its hole to where it strikes, 0 or more.
 * @param {number} up Metres a second it is thrown upwards.
 * @returns {number} Seconds.
 */
export const jetFalls = (drop, up = 0) => (up + Math.sqrt(up * up + 2 * GRAVITY * drop)) / GRAVITY;

/**
 * The shapes of jets of water, as one.
 * @param {(Partial<typeof WATER_JET> & { x: number, y: number, z: number, seed?: number })[]} jets Where each leaves its hole, and how
 *   ({@link WATER_JET}).
 * @returns {{ position: Float32Array, fall: Float32Array, index: Uint32Array, strikes: { x: number, y: number, z: number, thick: number, speed: number }[] }}
 *   `fall` as `waterfallArrays` gives it: metres across, seconds since it left, how far it is broken, how whole; `strikes`, where each lands, how
 *   broad it is there and with what speed.
 */
export function waterJetArrays(jets) {
  const across = SIDES + 1,
    corners = across * (ROWS + 1),
    position = new Float32Array(jets.length * corners * 3),
    fall = new Float32Array(jets.length * corners * 4),
    index = new Uint32Array(jets.length * SIDES * ROWS * 6),
    strikes = [];
  jets.forEach((told, n) => {
    const { x, y, z, speed, thick, foot, turn, rises, spreads, breaks, seed = n } = { ...WATER_JET, ...told },
      chance = mulberry32(1 + Math.round(seed * 97)),
      waves = [1, 2, 3].map(times => ({ times, by: chance() * TAU, runs: 5 + 6 * chance() })),
      [out, up] = [speed * Math.cos(rises), speed * Math.sin(rises)],
      falls = jetFalls(Math.max(0, y - foot), up),
      [aheadX, aheadZ] = [Math.sin(turn), Math.cos(turn)];
    let half = 0;
    for (let i = 0; i <= ROWS; i++) {
      const since = (i / ROWS) * falls,
        fallen = Math.max(0, 0.5 * GRAVITY * since * since - up * since),
        down = GRAVITY * since - up,
        along = Math.hypot(out, down) || 1,
        // square to its way: up and ahead of it
        [overY, overOut] = [out / along, down / along];
      half = (thick / 2) * Math.sqrt(speed / Math.max(speed, along)) + (spreads * fallen) / 2;
      for (let j = 0; j <= SIDES; j++) {
        const angle = (j / SIDES) * TAU,
          ragged =
            1 +
            sstep(0, 1, since / falls) *
              waves.reduce((sum, { times, by, runs }) => sum + (0.16 / times) * Math.sin(times * angle + by + runs * since), 0),
          side = Math.sin(angle) * half * ragged,
          over = Math.cos(angle) * half * 0.6 * ragged, // it lies flatter than it is broad
          ahead = out * since + over * overOut,
          v = n * corners + i * across + j;
        position.set(
          [
            x + aheadX * ahead + aheadZ * side,
            y - 0.5 * GRAVITY * since * since + up * since + over * overY,
            z + aheadZ * ahead - aheadX * side,
          ],
          v * 3,
        );
        // the marks run round it and back, so that they meet
        fall.set(
          [
            (n * 7.3 + Math.abs(j - SIDES / 2) * (thick / SIDES) * TAU) * FINER,
            since * FINER,
            lerp(0.35, 1, 1 - Math.exp(-fallen / breaks)),
            lerp(0.95, 0.6, sstep(0, falls, since)),
          ],
          v * 4,
        );
        if (i === ROWS || j === SIDES) continue;
        const at = n * SIDES * ROWS * 6 + (i * SIDES + j) * 6;
        index.set([v, v + across, v + 1, v + 1, v + across, v + across + 1], at);
      }
    }
    strikes.push({
      x: x + aheadX * out * falls,
      y: foot,
      z: z + aheadZ * out * falls,
      thick: half * 2,
      speed: Math.hypot(out, GRAVITY * falls - up),
    });
  });
  return { position, fall, index, strikes };
}
