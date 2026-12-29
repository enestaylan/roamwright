/**
 * Teams that work a field row by row: a plough, a harrow, a line of reapers.
 *
 * ```js
 * const team = fieldTeamAt({ xW: 0, xE: 60, zA: 2, spacing: 2, pace: 1, ease: 2, turn: 4 }, seconds, {});
 * ```
 *
 * @level place
 * @need a plough or a line of reapers that work a field row by row
 * @module
 */

import { TAU, clamp, sstep } from '../../math/numbers/scalar.js';

// The eased share of a row travelled over a leg, with a steady middle.
function along(v, leg, ease) {
  const top = 1 / (leg - ease);
  return v < ease ? (top * v * v) / (2 * ease) : v > leg - ease ? 1 - (top * (leg - v) * (leg - v)) / (2 * ease) : top * (v - ease / 2);
}

function turnAt(x, z, way, dz, v, turn, out) {
  const a = Math.PI * sstep(0, 1, v / turn);
  out.x = x + way * (Math.abs(dz) / 2) * Math.sin(a);
  out.z = z + dz / 2 - (dz / 2) * Math.cos(a);
  out.yaw = Math.atan2(way * Math.cos(a), Math.sign(dz) * Math.sin(a));
}

/**
 * Write a team's position and heading into `out` at time `t`, looping two rows and eased headland turns.
 * Route gives west and east ends `xW`, `xE`, first row `zA`, row `spacing` in metres, `pace` in metres per second,
 * and `ease` and `turn` in seconds. The result also contains the lap length `T` in seconds. No allocation per call.
 *
 * @param {object} route The rows, as above.
 */
export function fieldTeamAt(route, t, out) {
  const { xW: west, xE: east, zA: firstRow, spacing, pace, ease, turn } = route,
    nextRow = firstRow + spacing,
    leg = (east - west) / pace + ease,
    T = 2 * (leg + turn);
  out.T = T;
  let u = ((t % T) + T) % T;
  if (u < leg) {
    out.x = east - (east - west) * along(u, leg, ease);
    out.z = firstRow;
    out.yaw = -Math.PI / 2;
  } else if ((u -= leg) < turn) turnAt(west, firstRow, -1, spacing, u, turn, out);
  else if ((u -= turn) < leg) {
    out.x = west + (east - west) * along(u, leg, ease);
    out.z = nextRow;
    out.yaw = Math.PI / 2;
  } else turnAt(east, nextRow, 1, -spacing, u - leg, turn, out);
  return out;
}

/**
 * Place a team's members about its implement, updating their heading, speed and travel. `turnRate` is the frame's heading
 * interpolation share. A movement over three metres snaps a newly placed member. Updates records in place without allocation.
 *
 * @param {object[]} crew The members' records.
 * @param {{ first: number, offsets: number[][], guide?: number }} team The first of them in `crew`, where each goes beside the
 *   implement ([right, ahead], metres), and which of them keeps the implement's heading, if one does.
 * @param {{ x: number, z: number, yaw: number }} place Where the implement is.
 * @param {number} dt Seconds since the last frame.
 */
export function placeFieldCrew(crew, team, place, dt, turnRate) {
  const { first, offsets, guide = -1 } = team,
    { x: px, z: pz, yaw } = place,
    cosYaw = Math.cos(yaw),
    sinYaw = Math.sin(yaw);
  for (let k = 0; k < offsets.length; k++) {
    const member = crew[first + k],
      x = px + offsets[k][0] * cosYaw + offsets[k][1] * sinYaw,
      z = pz - offsets[k][0] * sinYaw + offsets[k][1] * cosYaw,
      dx = x - member.ax,
      dz = z - member.az,
      distance = Math.sqrt(dx * dx + dz * dz);
    if (distance > 3) {
      member.yaw = yaw;
      member.speed = 0;
    } else if (distance > 1e-4 && dt > 0) {
      let turn = Math.atan2(dx, dz) - member.yaw;
      turn -= TAU * Math.round(turn / TAU);
      member.yaw += turn * turnRate;
      member.speed = clamp(distance / dt, 0, 2);
      member.travel += distance;
    } else member.speed = 0;
    if (k === guide) member.yaw = yaw;
    member.ax = member.bx = x;
    member.az = member.bz = z;
  }
}
