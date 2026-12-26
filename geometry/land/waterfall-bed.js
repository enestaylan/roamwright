/**
 * The rock a fall runs over, as `geometry/land/waterfall.js` follows the water down it: the ledges it is thrown off, how wide it lies
 * between them, and the knobs of rock that part it. Down a cliff the water hangs in the air and little of this touches it; down a
 * slope it is what breaks one sheet into a cascade. Worker-safe.
 *
 * @level part
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * @typedef {object} FallBed
 * @property {(run: number, side: number, steep: number) => number} floorAt - The height of the rock, or of the pool over it, under
 *   the water at `side` metres off the river's line, `run` metres along it; `steep` 0 to 1, how far its ledges stand out.
 * @property {(run: number) => number} steepAt - How far a place along it is on the wall, 0 to 1.
 * @property {number} slides - How far the water slides on rock and does not fall through air: 1 down a slope, 0 down a cliff.
 * @property {(run: number) => number} sway - How far its middle lies to one side, in its half widths.
 * @property {(run: number, edge: number) => number} reaches - How far out it reaches on the side of `edge` (-1 to 1), in its half widths.
 * @property {{ run: number, edge: number, size: number }[]} knobs - The rocks that part it: how far along it, across it in its half
 *   widths, and their size in metres.
 * @property {(run: number, half: number, across: number, out: { left: number, thrown: number }) => typeof out} parted - What they
 *   leave of the water `across` metres off its middle, which is `half` wide to a side: 0 behind one, and how white it is thrown beside it.
 */

/**
 * @param {object} fall
 * @param {typeof import('./waterfall.js').WATERFALL_SHAPE} fall.form - The shape of the fall.
 * @param {{ at: (run: number) => { x: number, z: number, dx: number, dz: number, level: number } }} fall.line - Reads the river's line.
 * @param {{ from: number, to: number }} fall.reach - Metres along it of the lip and the foot.
 * @param {number} fall.drop - How far it falls, metres.
 * @param {(x: number, z: number) => number} fall.ground - The rock's height at a place.
 * @param {(x: number, z: number, channel: number) => number} fall.noise - Seeded value noise, 0 to 1.
 * @param {number} fall.channel - The fall's own first channel of it.
 * @param {number} fall.pool - The height of the pool under it.
 * @returns {FallBed}
 */
export function fallBed({ form, line, reach, drop, ground, noise, channel, pool }) {
  // The rock (or the pool over it) under the water at a place `side` metres off the line, `run` along it: ledges the drawn ground
  // is too coarse for stand out of it where it is steep, each running a little way across and none level with the next.
  const ledges = lerp(form.ledgeLength[0], form.ledgeLength[1], sstep(4, 60, drop)),
    slant = Math.hypot(1, drop / Math.max(1, reach.to - reach.from)), // metres of its way down to a metre of level way
    ledgeAt = (run, side) => (run * slant) / ledges + 2.2 * noise(side * 0.21, run * 0.05, channel) + 7;
  function floorAt(run, side, steep) {
    const p = line.at(run),
      x = p.x - p.dz * side,
      z = p.z + p.dx * side,
      rock = ground(x, z),
      k = ledgeAt(run, side),
      part = k - Math.floor(k),
      stands = form.ledge * noise(Math.floor(k) * 3.7, side * 0.35, channel + 1);
    return Math.max(rock + form.lift + steep * stands * part * part * (1 - sstep(0.9, 1, part)), run > reach.to ? p.level + 0.04 : pool);
  }
  const steepAt = run => sstep(reach.from - 1, reach.from + 2, run) * (1 - sstep(reach.to - 2, reach.to + 1, run));
  // how far a metre of its way is rock it slides on, and not air: 1 down a slope, 0 down a cliff
  const slides = 1 - sstep(1.6, 3.2, slant),
    sway = run => 2 * (noise((run * slant) / 24, 6.5, channel + 14) - 0.5) * form.sways * steepAt(run) * lerp(0.3, 1, slides);
  // How far out the water reaches on the side of `edge` (-1 to 1), as a share of its half width: thrown wide under each ledge and
  // drawn in before the next, one more than another and the two sides apart
  const reaches = (run, edge) => {
    const k = ledgeAt(run, edge < 0 ? -9 : 9),
      part = k - Math.floor(k),
      own = noise(Math.floor(k) * 5.3, edge < 0 ? 2.5 : 7.5, channel + 13),
      ragged = 0.22 * (noise(run * slant * 0.9, edge < 0 ? 3.5 : 8.5, channel + 13) - 0.5);
    return lerp(
      1.1,
      lerp(lerp(0.62, 1.1, own), lerp(form.steps[0], form.steps[1], own), sstep(0.15, 0.95, part)) + ragged,
      steepAt(run) * lerp(0.4, 1, slides),
    );
  };
  // The knobs of rock in it, that part it where it slides: how far each is along it and across, in half widths, and its size
  // One to each stretch of its way, now on one side and now on the other: any number of them together would dam it.
  const many = Math.round((slides * (reach.to - reach.from) * slant) / form.knobs),
    first = noise(3.3, 1.5, channel + 16);
  const knobs = Array.from({ length: many }, (_, i) => ({
    run: lerp(reach.from + 1.5, reach.to - 1.5, (i + noise(i * 7.9, 1.5, channel + 15)) / many),
    edge: 1.5 * (((first + i * 0.618) % 1) - 0.5),
    size: lerp(form.knob[0], form.knob[1], noise(i * 4.3, 8.5, channel + 17) ** 1.5),
  }));
  // What the knobs leave of the water `across` metres off its middle at `run`: 0 behind one, and how white it is thrown beside it.
  const parted = (run, half, across, out) => {
    out.left = 1;
    out.thrown = 0;
    for (const { run: at, edge, size } of knobs) {
      const past = ((run - at) * slant) / size, // in its own sizes, down the slope
        off = Math.abs(across - edge * half) / size;
      if (past < -1.6 || past > form.gap || off > 2.4) continue;
      const wide = past < 0 ? Math.sqrt(Math.max(0, 1 - (past / 1.2) ** 2)) : 1 - 0.9 * sstep(0, form.gap, past);
      out.left = Math.min(out.left, lerp(sstep(wide * 0.75, wide * 1.25 + 0.05, off), 1, sstep(0.55 * form.gap, form.gap, past)));
      out.thrown = Math.max(out.thrown, (1 - sstep(0.3, 1, Math.abs(off - wide - 0.2))) * (1 - sstep(0.4 * form.gap, form.gap, past)));
    }
    return out;
  };

  return { floorAt, steepAt, slides, sway, reaches, knobs, parted };
}
