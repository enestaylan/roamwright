import { TAU, clamp, sstep } from '../math/scalar.js';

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
 */
export function fieldTeamAt(route, t, out) {
  const { xW, xE, zA, spacing, pace, ease, turn } = route,
    zB = zA + spacing,
    leg = (xE - xW) / pace + ease,
    T = 2 * (leg + turn);
  out.T = T;
  let u = ((t % T) + T) % T;
  if (u < leg) {
    out.x = xE - (xE - xW) * along(u, leg, ease);
    out.z = zA;
    out.yaw = -Math.PI / 2;
  } else if ((u -= leg) < turn) turnAt(xW, zA, -1, spacing, u, turn, out);
  else if ((u -= turn) < leg) {
    out.x = xW + (xE - xW) * along(u, leg, ease);
    out.z = zB;
    out.yaw = Math.PI / 2;
  } else turnAt(xE, zB, 1, -spacing, u - leg, turn, out);
  return out;
}

/**
 * Place crew records from `first` at offsets [right, ahead] about (px, pz, yaw), updating their heading, speed and travel.
 * `turnRate` is the frame's heading interpolation share; `guide` is the offset index that keeps the implement's heading,
 * or -1 if none. A movement over three metres snaps a newly placed member. Updates records in place without allocation.
 */
export function placeFieldCrew(crew, first, offsets, px, pz, yaw, dt, turnRate, guide = -1) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  for (let k = 0; k < offsets.length; k++) {
    const m = crew[first + k],
      x = px + offsets[k][0] * c + offsets[k][1] * s,
      z = pz - offsets[k][0] * s + offsets[k][1] * c,
      dx = x - m.ax,
      dz = z - m.az,
      d = Math.sqrt(dx * dx + dz * dz);
    if (d > 3) {
      m.yaw = yaw;
      m.speed = 0;
    } else if (d > 1e-4 && dt > 0) {
      let turn = Math.atan2(dx, dz) - m.yaw;
      turn -= TAU * Math.round(turn / TAU);
      m.yaw += turn * turnRate;
      m.speed = clamp(d / dt, 0, 2);
      m.travel += d;
    } else m.speed = 0;
    if (k === guide) m.yaw = yaw;
    m.ax = m.bx = x;
    m.az = m.bz = z;
  }
}
