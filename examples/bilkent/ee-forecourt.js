/**
 * EE's forecourt: the paint and the iron on its asphalt, the ivied fence at the foot of the bank and the stand for bicycles before it. Where all of it is, and what is planted there, stands
 * in `data/ee-forecourt.js`.
 * @module
 */
import { ironCover } from 'roamwright/geometry/ground/drains.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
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

// a bay with its nose to the east: a green field between white lines, a plug drawn in it
function plugBays({ from: [x, z0], to: [, z1], count, long, colour }, look) {
  const wide = (z1 - z0) / count,
    at = i => z0 + wide * i,
    plug = z => [
      { line: [[x - 1.5, z], [x - 2.3, z]], width: 0.42 },
      { line: [[x - 2.3, z], [x - 3.1, z]], width: 0.09 },
      ...[-0.12, 0.12].map(off => ({ line: [[x - 1.5, z + off], [x - 1.2, z + off]], width: 0.07 })),
    ]; // prettier-ignore
  return [
    ...Array.from({ length: count }, (_, i) => ({
      ...{ ...look, surface: 'marking', group: 'marks', edge: false, colour, wear: 0.3 },
      points: [[x - long, at(i) + 0.05], [x, at(i) + 0.05], [x, at(i + 1) - 0.05], [x - long, at(i + 1) - 0.05]], // prettier-ignore
    })),
    ...roadMarks([
      ...Array.from({ length: count + 1 }, (_, i) => ({ ...look, line: [[x - long, at(i)], [x, at(i)]], width: 0.1 })), // prettier-ignore
      ...Array.from({ length: count }, (_, i) => plug(at(i + 0.5)).map(mark => ({ ...look, ...mark, wear: 0.4 }))).flat(),
    ]),
  ];
}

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
    ...plugBays(PLUG_BAYS, look),
    ...ironCover(gx, gz, { rise, square: true, round: 0.27, colour: 0x3f3d3a }),
    ...ironCover(cx, cz, { rise, round: 0.33, colour: 0x5b5751 }),
  ];
}
