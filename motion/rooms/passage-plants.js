/**
 * Fits each loaded patch once per plant. A step beneath the middle of a palm or shin can be higher than either end.
 *
 * @level part
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { ANKLE, BALL, BOOT_TOE, SHANK } from '../../geometry/bodies/figure-bones.js';
import { TUCK } from '../people/figure-crawl.js';

const heel = ANKLE * Math.sin(TUCK) - BALL * Math.cos(TUCK);
const up = ANKLE * Math.cos(TUCK) + BALL * Math.sin(TUCK);
const toe = BOOT_TOE - BALL;

/**
 * Finds where a crawler's hand or knee can be set down on the broken floor of a low passage: beside an edge it takes the higher side,
 * so that no hand lies half in the air.
 *
 * @param {(x: number, z: number) => number} ground The floor's height, metres.
 * @param {number} scale The figure's size.
 * @returns {(hand: boolean, p: object) => void} Moves one place, for `createCrawlContacts`'s `fit`.
 */
export function passagePlants(ground, scale) {
  let x, z, dx, dz;
  // The centre line is a good contact on ordinary ground. Near a
  // discontinuity find the high edge under either side of the joint.
  function patch(d, width) {
    const px = x + d * dx,
      pz = z + d * dz;
    const middle = ground(px, pz);
    const high = Math.max(ground(px + width * dz, pz - width * dx), ground(px - width * dz, pz + width * dx));
    return high > middle + 0.012 * scale ? high : middle;
  }
  function palm(plant) {
    const y = patch(0, 0.04);
    const slope = clamp((patch(0.15, 0.035) - y) / 0.15, -0.35 * scale, 0.35 * scale);
    let height = y;
    for (let i = -2; i <= 6; i++) {
      const d = i * 0.025;
      const edge = d < 0 ? -0.7 * d * scale : d * slope;
      height = Math.max(height, patch(d, 0.04) - edge);
    }
    // The forearm needs a steeper approach when the wrist is just
    // beyond a drop. Open the elbow sideways, keeping the palm down.
    plant.edge = 0;
    for (let i = 1; i <= 5; i++) {
      const offset = 0.031 * i;
      plant.edge = Math.max(plant.edge, (patch(-offset, 0.048) - height) / scale - 0.18 * offset);
    }
    plant.floor = height;
    plant.tip = height + slope * 0.15;
  }
  function leg(plant) {
    const knee = patch(0, 0.052);
    let back = heel + SHANK,
      height = knee,
      ball,
      slope;
    for (let i = 0; i < 3; i++) {
      ball = patch(-back, 0.046);
      slope = clamp((patch(toe - back, 0.046) - ball) / toe, -0.38 * scale, 0.38 * scale);
      for (let j = 1; j <= 4; j++) {
        const d = (j * toe) / 4;
        ball = Math.max(ball, patch(d - back, 0.046) - slope * d);
      }
      // The welt behind the ball still meets the riser when the toe
      // is already on the lower step.
      ball = Math.max(ball, patch(-back - 0.026, 0.039) - 0.041 * scale);
      height = Math.max(knee, patch(0.04, 0.04) - 0.012 * scale);
      // A high stone under the shin takes the load off the kneecap.
      for (let j = 1; j <= 10; j++) {
        const t = j / 13;
        const bed = patch(-t * (back - heel), 0.047);
        const gap = bed - ((1 - t) * height + t * (ball + 0.085 * scale));
        if (gap > 0) {
          height += gap;
          ball += gap;
        }
      }
      const rise = (ball - height) / scale + up - 0.061;
      back = heel + Math.sqrt(Math.max(0, SHANK * SHANK - rise * rise));
    }
    plant.floor = height;
    plant.ball = ball;
    plant.tip = ball + slope * toe;
  }
  return function fit(hand, plant) {
    x = plant.x;
    z = plant.z;
    dx = Math.sin(plant.yaw) * scale;
    dz = Math.cos(plant.yaw) * scale;
    if (hand) palm(plant);
    else leg(plant);
  };
}
