/**
 * The kerbs and edges of a laid land worked out before somebody treads there. A height on the ground is asked for wherever one stands, and the first who asks near a square has all
 * its stones laid: tens of milliseconds, which no frame has. Here they are laid one stretch after another in what a frame has to spare, the nearest first, round the visitor and where they go.
 *
 * ```js
 * const edges = createEdgesAhead({ edgesAhead: (x, z) => false }); // as `layCountry` and `layGround` have it: whether there was anything to lay
 * edges.follow(1 / 60, camera.position); // once a frame
 * ```
 *
 * @level place
 * @need a town of a thousand kerbs that one walks through without a hitch
 * @module
 */
import { pageShare } from '../../runtime/frames/frame-share.js';
import { createForesight } from '../../motion/visitor/foresight.js';

const EVERY = 16, // metres between the places that are looked at, which no square's side is shorter than
  STEP = 8, // metres one goes until it is looked at anew what is near
  SPARE = 1.5; // milliseconds of a frame after which no further stretch is begun

/**
 * @param {{ edgesAhead: (x: number, z: number) => boolean }} land What is laid.
 * @param {object} [o]
 * @param {number} [o.reach=96] How far round the visitor, and round where they will be in a moment, metres.
 * @param {() => number} [o.now] The clock, milliseconds.
 * @returns {{ follow: (seconds: number, eye: { x: number, y: number, z: number }) => void }}
 */
export function createEdgesAhead({ edgesAhead }, { reach = 96, now = () => performance.now() } = {}) {
  const foresight = createForesight(),
    last = { x: Infinity, z: Infinity };
  let due = [];
  function look({ x, z }, soon) {
    const from = [[x, z], ...soon.map(([a, , b]) => [a, b])],
      places = new Map();
    for (const [cx, cz] of from)
      for (let i = Math.ceil((cx - reach) / EVERY); i * EVERY <= cx + reach; i++)
        for (let j = Math.ceil((cz - reach) / EVERY); j * EVERY <= cz + reach; j++) {
          const away = Math.min(...from.map(([a, b]) => Math.hypot(i * EVERY - a, j * EVERY - b)));
          if (away <= reach) places.set(`${i},${j}`, { x: i * EVERY, z: j * EVERY, away });
        }
    return [...places.values()].sort((a, b) => b.away - a.away); // (the last is taken first)
  }
  return {
    follow(seconds, eye) {
      const soon = foresight.follow(seconds, eye);
      if (Math.hypot(eye.x - last.x, eye.z - last.z) > STEP) {
        Object.assign(last, { x: eye.x, z: eye.z });
        due = look(eye, soon);
      }
      const began = now(),
        until = began + pageShare.left(SPARE);
      while (due.length && now() < until) if (!edgesAhead(due.at(-1).x, due.at(-1).z)) due.pop();
      pageShare.took(now() - began);
    },
  };
}
