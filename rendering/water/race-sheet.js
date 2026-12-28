/**
 * A sheet of open water that runs together to a gap and over its lip: calm out to the horizon, then racing down a narrow way in standing waves that
 * break white towards the drop. A breach in a dyke or a sea wall, the head of a weir, a sluice. The sheet carries what a stream's
 * water reads (`rippledStream`, water-variants.js), so its foam and its ripples go with the current.
 *
 * ```js
 * import { createRaceSheet } from 'roamwright/rendering/water/race-sheet.js';
 *
 * const sheet = createRaceSheet({ x: 308, lip: 1496, from: 1314, to: 1336, open: 9000 });
 * console.log(sheet.attributes.aFlow.itemSize); // 3
 * ```
 *
 * @level part
 * @need the sea or a lake running out through a gap in a wall or a dyke, a weir's head, a sluice that has given way
 * @module
 */
import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { waterPlane } from './water-material.js';

/**
 * Shapes the sheet.
 *
 * @param {object} race
 * @param {number} [race.x=0] The middle of the current, metres from the sheet's origin.
 * @param {number} race.lip Where the water goes over, along z; it runs to +z.
 * @param {number} race.from Where along z it begins to run, and `to`, where it races.
 * @param {number} race.to
 * @param {number} [race.open=6000] How wide the open water is, which the first row and the outer columns reach.
 * @param {number} [race.columns=144] Pieces across the current, and `rows` along it, each `step` metres.
 * @param {number} [race.rows=320]
 * @param {number} [race.step=0.6]
 * @param {[number, number]} [race.sides=[22, 40]] Metres from its middle: the current runs whole so far, and is still past the other.
 * @param {[number, number]} [race.smooth=[1.2, 4]] The waves are low so near its middle, where a boat rides, and full beyond the other.
 * @param {number} [race.waves=1] How high they stand; 1, some 0.6 m from trough to crest.
 * @param {number} [race.white=110] How far before the lip the lower ridges begin to break.
 * @param {number} [race.dips=0.46] How far the last row goes down over the lip, metres.
 * @returns {THREE.PlaneGeometry} With `aCurrent`, `aFlow` and `aBank`.
 */
export function createRaceSheet({
  x: middle = 0,
  lip: edge,
  from,
  to,
  open = 6000,
  columns = 144,
  rows = 320,
  step = 0.6,
  sides = [22, 40],
  smooth = [1.2, 4],
  waves = 1,
  white = 110,
  dips = 0.46,
}) {
  const sheet = waterPlane(1, 1, columns, rows),
    { position } = sheet.attributes,
    current = new THREE.BufferAttribute(new Float32Array(position.count * 2), 2),
    flow = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3),
    bank = new THREE.BufferAttribute(new Float32Array(position.count * 4), 4);
  for (let i = 0; i < position.count; i++) {
    const column = i % (columns + 1),
      row = Math.floor(i / (columns + 1)),
      dx = column === 0 ? -open / 2 : column === columns ? open / 2 : (column - columns / 2) * step,
      lip = edge + Math.sin(dx * 0.56) * 0.84 + Math.sin(dx * 1.94) * 0.33,
      z = row === 0 ? -open / 2 : lip - (rows - row) * step,
      force = sstep(from, to, z) * sstep(sides[1], sides[0], Math.abs(dx)),
      cross = Math.sin(dx * 0.84 + Math.sin(z * 0.9)) * 1.35,
      crest = waves * (Math.sin(z * 1.63 + cross) * 0.16 + Math.cos(dx * 1.52 - z * 0.87) * 0.13),
      high = force * (0.16 + 0.84 * sstep(smooth[0], smooth[1], Math.abs(dx))),
      // only the tops break white; the lower ridges start spilling as they near the drop
      spill = sstep(edge + 4 - white, edge - 2, z),
      cap = sstep(0.1 - spill * 0.08, 0.23 - spill * 0.06, crest);
    position.setXYZ(i, middle + dx, high * crest - (row === rows ? dips * force : 0), z);
    current.setXY(i, -force * dx * 0.008, force);
    // Short, broken crests race down the gap. Their speed is uniform, so that adjacent ripples do not shear into finer and finer stripes as the
    // clock goes on.
    flow.setXYZ(i, dx / 20, (z - edge - 4) * 3.8 + cross + 2 * crest, force * (0.08 + cap * 0.56));
    bank.setXYZW(i, 4, 1, 100, dx * 10 + cross * 1.8 + crest * 4);
  }
  sheet.setAttribute('aCurrent', current);
  sheet.setAttribute('aFlow', flow);
  sheet.setAttribute('aBank', bank);
  return sheet;
}
