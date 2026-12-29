/**
 * Single-file movement through a narrow passage, in metres along its floor.
 *
 * ```js
 * const queue = createPassageQueue({ count: 6, start: 0, end: 20, barrier: 8 });
 * ```
 *
 * @level place
 * @need people who wait in line before a narrow stair or a gate
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

const RAMP = 0.64, // seconds to brake or set off
  STAGGER = 0.11; // fore and aft foot offset at rest

// The area under a trapezoidal speed curve. Backward sampling of the final
// ramp gives the same stop distance, regardless of render cadence.
function run(distance, speed, stride) {
  const ramp = Math.min(RAMP, distance / speed);
  const steps = Math.max(2, Math.round(distance / stride));
  return { distance, speed, ramp, steps, step: distance / steps, duration: distance / speed + ramp };
}
function travel(run, t) {
  const { speed, ramp, duration, distance } = run;
  const left = duration - t;
  if (t < ramp) return (speed * t * t) / (2 * ramp);
  if (left < ramp) return distance - (speed * left * left) / (2 * ramp);
  return speed * (t - ramp / 2);
}

// Index 0 is the initial leading boot. Shorten the last pair of plants
// so the walker can stand still with both knees soft and the feet apart.
function mark(run, i) {
  if (i <= 0) return i < 0 ? -STAGGER : STAGGER;
  if (i >= run.steps - 1) return run.distance + (i === run.steps ? STAGGER : -STAGGER);
  return (i + 0.5) * run.step;
}

function plant(row, section, start, first, t) {
  const elapsed = clamp(t, 0, section.duration);
  const distance = travel(section, elapsed);
  const phase = distance / section.step;
  const i = Math.min(section.steps - 1, Math.floor(phase)),
    share = phase - i;
  const swing = (first + i) % 2 === 0 ? row.left : row.right;
  const stance = swing === row.left ? row.right : row.left;
  const u = sstep(0.07, 0.93, share);
  stance.station = start + row.direction * mark(section, i);
  swing.station = start + row.direction * lerp(mark(section, i - 1), mark(section, i + 1), u);
  stance.lift = 0;
  swing.lift = u === 1 ? 0 : 0.115 * Math.sin(Math.PI * u);
  row.station = start + row.direction * distance;
  row.speed = section.speed * Math.min(1, elapsed / section.ramp, (section.duration - elapsed) / section.ramp);
  const moving = sstep(0, 0.5, row.speed);
  const transfer = sstep(0, 0.07, share) * sstep(1, 0.93, share);
  swing.load = 0.5 - 0.5 * transfer;
  stance.load = 1 - swing.load;
  row.sway = (row.right.load - row.left.load) * Math.sin(Math.PI * share) * moving;
  row.swing = (swing === row.left ? 1 : -1) * Math.cos(Math.PI * share) * moving;
  row.lean =
    0.09 * row.speed +
    0.08 * (sstep(section.ramp, 0, elapsed) - sstep(section.duration - section.ramp, section.duration, elapsed)) * moving;
}

const boot = () => ({ station: 0, lift: 0, load: 0 });

/**
 * Queue at a barrier (a stair lip, pole or gate). Stations can increase or decrease.
 * The front brakes first. Each follower closes only the spare distance between ranks,
 * so the last person brakes last. The release signal can be recorded during playback
 * and replayed in either direction. Call sample(seconds) for the reused rows in rank
 * order. Each has station, speed, lean, swing and left/right {station, lift, load}.
 * @param {object} options
 * @param {number} options.count
 * @param {number} options.start Initial station of the first rank.
 * @param {number} options.end Final station of the first rank.
 * @param {number} options.barrier Obstacle station. Leave room past it for the full party.
 * @param {number} [options.clearance] Distance reserved ahead of the first person's centre.
 * @param {number} [options.spacing] Walking separation in metres.
 * @param {number} [options.gap] Minimum standing separation in metres.
 * @param {number} [options.speed] Comfortable passage speed in metres per second.
 * @param {number} [options.release] Seconds at which the gate opens. Defaults to a closed gate.
 */
export function createPassageQueue({
  count,
  start,
  end,
  barrier,
  clearance = 0.61,
  spacing = 1.22,
  gap = 0.96,
  speed = 1,
  release = Infinity,
}) {
  const direction = Math.sign(end - start);
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    ![start, end, barrier, clearance, spacing, gap, speed].every(Number.isFinite) ||
    clearance < 0.5 ||
    gap < 0.9 ||
    spacing < gap ||
    speed <= 0 ||
    speed > 1.4 ||
    direction * (barrier - start) < clearance + 0.7 ||
    direction * (end - barrier) < (count - 1) * spacing + 0.5
  )
    throw new RangeError('Allow walking speed, personal space and room to clear the barrier');
  const rows = Array.from({ length: count }, (_, i) => {
    const origin = start - direction * i * spacing;
    const stop = barrier - direction * (clearance + i * gap);
    const finish = end - direction * i * spacing;
    const stride = 0.43 + 0.024 * Math.sin(4 * i + 1);
    const approach = run(direction * (stop - origin), speed, stride);
    const depart = run(direction * (finish - stop), speed, stride);
    const delay = 0.12 * i;
    return {
      direction,
      origin,
      stop,
      finish,
      approach,
      depart,
      delay,
      arrival: delay + approach.duration,
      station: origin,
      speed: 0,
      lean: 0,
      sway: 0,
      swing: 0,
      left: boot(),
      right: boot(),
    };
  });
  function openAt(seconds) {
    if (!Number.isFinite(seconds) && seconds !== Infinity) throw new RangeError('Invalid release time');
    release = seconds;
  }
  openAt(release);
  function sample(seconds) {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const go = Math.max(row.arrival + 0.35, release + 0.31 * i);
      if (seconds <= go) {
        plant(row, row.approach, row.origin, i, seconds - row.delay);
        const since = seconds - row.arrival;
        // Absorb the halt through the trunk without sliding the planted boots.
        row.lean -= 0.09 * sstep(-0.22, 0.06, since) * sstep(0.35, 0.06, since);
      } else plant(row, row.depart, row.stop, i + row.approach.steps, seconds - go);
    }
    return rows;
  }
  return { sample, openAt };
}
