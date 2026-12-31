/**
 * EE's forecourt: the paint and the iron on its asphalt, the ivied fence at the foot of the bank and the stand for bicycles before it. Where all of it is, and what is planted there, stands
 * in `data/ee-forecourt.js`.
 * @module
 */
import { ironCover } from 'roamwright/geometry/ground/drains.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { chargingBays } from 'roamwright/geometry/ground/road-symbols.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { coverFence } from 'roamwright/geometry/plants/covered-fence.js';
import { CORNER_LINES, IRON, IVIED_FENCE, LOOP_RACK, PLUG_BAYS, TAR_SEAM, YELLOW_DASHES } from './data/ee-forecourt.js';

const fence = readMapLine(IVIED_FENCE.line);

/** The fence, as `buildMeshFence` takes it. */
export const FORECOURT_WIRE = { ...IVIED_FENCE.wire, line: fence };

/**
 * @param {(x: number, z: number) => number} heightAt The laid ground.
 * @returns {{ names: string[], rows: Float32Array }[]} What has grown over it, as `creepersOnWalls` gives the green of the walls.
 */
export const forecourtCreeper = heightAt =>
  coverFence({ ...IVIED_FENCE.creeper, line: fence, heightAt }).map(({ names, rows }) => ({ names, rows: Float32Array.from(rows.flat()) }));

/** The stand for bicycles, a row for `buildFitting`: its rail runs along the fence. */
export const FORECOURT_RACK = readMapLine(LOOP_RACK.at).map(([x, z]) => ({ ...LOOP_RACK, kind: 'loopRack', x, z, ax: 0, az: -1 }))[0];

/**
 * @param {object} look How paint lies on the campus's roads (`PAINT` of `road-looks.js`). @param {number} yellow The yellow of its lines, sRGB.
 * @returns {object[]} Areas over the asphalt: white, yellow and green paint, a seam of tar, a grating and a cover.
 */
export function forecourtMarks(look, yellow) {
  const { rise } = look,
    [[gx, gz]] = readMapLine(IRON.grate),
    [[cx, cz]] = readMapLine(IRON.cover);
  return [
    { line: readMapLine(TAR_SEAM), width: 0.07, surface: 'asphalt', colour: 0x5d5a55, wear: 0.4, rise, group: 'marks', edge: false },
    ...roadMarks([
      ...CORNER_LINES.map(line => ({ ...look, line: readMapLine(line), width: 0.12 })),
      ...YELLOW_DASHES.map(line => ({ ...look, line: readMapLine(line), width: 0.16, colour: yellow, wear: 0.3 })),
    ]),
    ...chargingBays({ ...look, ...PLUG_BAYS }),
    ...ironCover(gx, gz, { rise, square: true, round: 0.27, colour: 0x3f3d3a }),
    ...ironCover(cx, cz, { rise, round: 0.33, colour: 0x5b5751 }),
  ];
}
