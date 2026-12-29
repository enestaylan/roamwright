/**
 * A route flown round where the page stands, timing the gaps between frames: the self-measuring probe's `route` mode
 * (`perf-probe.js`).
 *
 * ```js
 * const player = { y: 0, pitch: 0 };
 * const fly = () => flyProbeRoute({ camera, setFly() {}, placePlayer() {}, player, ground: groundAt }); // its lines, when it is over
 * ```
 *
 * @level page
 * @need the frame rate along a flight round the place, told in a few lines
 * @module
 */

import { DEFAULT_PROBE_LEGS, summarizeRouteLeg } from '../../runtime/frames/perf-probe.js';

const LEG_MS = 12000;

/**
 * Flies a four-leg route around the current camera position without holding quality or frame pacing,
 * recording inter-frame intervals and reporting hitch counts (>25 ms, >50 ms, >100 ms) per leg.
 *
 * @param {object} options
 * @param {THREE.Camera} options.camera Active view camera.
 * @param {(flying: boolean) => void} options.setFly Enables flight mode.
 * @param {(x: number, z: number, yaw: number) => void} options.placePlayer Places the player horizontally.
 * @param {{ y: number, pitch: number }} options.player Mutable player pose.
 * @param {(x: number, z: number) => number} options.ground Ground height sampler in metres.
 * @param {Array<[string, number, number, number, number]>} [options.legs=DEFAULT_PROBE_LEGS] Route leg definitions.
 * @param {number} [options.legMs=12000] Duration of each leg in milliseconds.
 * @param {(ms: number) => Promise<void>} [options.wait] Async sleep helper.
 * @param {() => Promise<number>} [options.nextFrame] Resolves on the next animation frame with timestamp in ms.
 * @returns {Promise<string[]>}
 */
export async function flyProbeRoute({
  camera,
  setFly,
  placePlayer,
  player,
  ground,
  legs = DEFAULT_PROBE_LEGS,
  legMs = LEG_MS,
  wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
  nextFrame = () => new Promise(requestAnimationFrame),
}) {
  const x = camera.position.x,
    z = camera.position.z,
    told = [];
  setFly(true);
  for (const [name, up, speed, direction, pitch] of legs) {
    const half = (speed * legMs) / 2,
      move = along => {
        const at = x + direction * along;
        placePlayer(at, z, (-direction * Math.PI) / 2);
        player.y = ground(at, z) + up;
        player.pitch = pitch;
      };
    move(-half);
    await wait(1500); // let the leg's starting view settle before counting gaps
    const gaps = [],
      start = await nextFrame();
    let time = start,
      last = start;
    while (time - start < legMs) {
      move(-half + (time - start) * speed);
      time = await nextFrame();
      gaps.push(time - last);
      last = time;
    }
    told.push(summarizeRouteLeg(name, gaps, time - start));
  }
  return told;
}
