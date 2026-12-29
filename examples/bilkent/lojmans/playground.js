/**
 * The children's park of the staff's quarter, on the bank under the second street: a floor of slabs and one of sand within low painted walls, a frame to climb on, a toy house, benches of
 * three colours, a mesh fence with its gate at the street, a notice board and a bin. Its plan is after the satellite, what stands in it after photographs.
 * @module
 */
import { SIDE, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { buildMeshFence } from 'roamwright/geometry/towns/mesh-fence.js';
import { buildPlayFrame, buildToyHouse } from 'roamwright/geometry/towns/play-frame.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const SLABS = readMapLine('48.4,-711.6 51.2,-714.4 57.6,-706.8 60.9,-702.4 54.8,-697.7'),
  SAND = readMapLine('51.6,-714.2 57.6,-716.8 68.2,-717.4 69.4,-711 66,-708.2 58,-706.9'),
  FENCE = readMapLine('47.8,-711.8 51,-715.4 57.4,-718 69.2,-718.6 71,-709.4 69,-705.6 61.6,-701.8 54.7,-696.8'),
  // low walls of rough plaster, each its own colour: `from`, `to`, how high at both ends
  WALLS = [
    { line: '70.6,-708.6 66.2,-709.4', colour: 0xc98f9a, high: [1.25, 0.8] },
    { line: '69,-705.9 64.6,-707.4', colour: 0xb4cdd6, high: [1.3, 0.6] },
    { line: '57.6,-716.9 68.2,-717.5', colour: 0xb4cdd6, high: [0.5, 0.5] },
    { line: '51.6,-714.3 57.6,-716.9', colour: 0xc98f9a, high: [0.5, 0.5] },
  ],
  BENCHES = [
    { at: [60.4, -716], turn: Math.PI, colour: 0x2f6f9c },
    { at: [63.4, -716.4], turn: Math.PI, colour: 0x2f6f9c },
    { at: [59, -702.4], turn: -0.63, colour: 0xd9b21f },
    { at: [55.4, -699.2], turn: -0.63, colour: 0x3d6b45 },
  ],
  FALL = 0.55; // metres from the slabs down to the sand

/**
 * What it asks of the land and lays on it.
 * @param {(x: number, z: number) => number} heightAt The bare land, metres.
 * @returns {{ grades: object[], areas: object[] }}
 */
export const playgroundLand = heightAt => {
  const y = heightAt(56, -706);
  return {
    grades: [
      { points: SAND, y: y - FALL, blend: 1.6 },
      { points: SLABS, y, blend: 0.8 },
    ],
    areas: [
      { points: SAND, surface: 'unpaved', colour: 0xc3b394, wear: 0.3, seed: 5 },
      { points: SLABS, surface: 'flags', colour: 0xb9b2a5, wear: 0.7, seed: 4 },
      { line: readMapLine('73.4,-706.4 69.4,-707.6 64,-709.6'), width: 1.7, surface: 'flags', colour: 0xb3ab9d, wear: 0.7, seed: 6 },
    ],
  };
};

/** Where no tree of the wood is wanted: the frame's and the sand's open middle. */
export const PLAY_CLEAR = [readMapLine('56.4,-714.8 65.6,-714.8 65.6,-709.8 56.4,-709.8'), SLABS];

/**
 * Builds it.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces What it is added to. @param {(x: number, z: number) => number} groundAt Metres.
 * @returns {{ panels: object[], solids: object[] }} The mesh of its fence and its frame, and what bars the way.
 */
export function buildPlayground(faces, groundAt) {
  const long = (from, to) => Math.hypot(to[0] - from[0], to[1] - from[1]),
    toGate = FENCE.slice(1, 5).reduce((sum, point, i) => sum + long(FENCE[i], point), 0),
    fence = buildMeshFence(faces, { line: FENCE, closed: true, high: 1.05, post: 2.2, colour: 0x3f6a4a, heightAt: groundAt, gates: [{ at: toGate + 0.9, width: 1.5, high: 0.95, open: 1.4 }] }), // prettier-ignore
    frame = buildPlayFrame(faces, { at: [58.6, -712.8], turn: 0.12, y: groundAt(60, -712.8) }),
    house = buildToyHouse(faces, { at: [66.4, -714.6], turn: 0.5, y: groundAt(66.4, -714.6) });
  const solids = [...fence.solids, ...frame.solids, ...house.solids];
  for (const { line, colour, high } of WALLS) {
    const [from, to] = readMapLine(line),
      far = long(from, to),
      [ax, az] = [(to[0] - from[0]) / far, (to[1] - from[1]) / far],
      foot = Math.min(groundAt(...from), groundAt(...to)),
      ends = [groundAt(...from) + high[0] - foot, groundAt(...to) + high[1] - foot];
    faces.use(SURFACE.render, C(colour), 0.5);
    faces.place({ x: from[0], y: foot, z: from[1], ax, az, nx: -az, nz: ax });
    const count = Math.max(1, Math.round(far / 1.1));
    for (let i = 0; i < count; i++) {
      const [u0, u1] = [(far * i) / count, (far * (i + 1)) / count];
      faces.slab([u0, u1], [-0.4, ends[0] + ((ends[1] - ends[0]) * (i + 0.5)) / count], [-0.11, 0.11], SIDE.all - SIDE.bottom);
    }
    const [sx, sz] = [-az * 0.13, ax * 0.13];
    solids.push({ points: [[from[0] - sx, from[1] - sz], [to[0] - sx, to[1] - sz], [to[0] + sx, to[1] + sz], [from[0] + sx, from[1] + sz]], y0: foot - 0.4, y1: foot + Math.max(...ends) }); // prettier-ignore
  }
  const beside = (kind, [x, z], turn, words) => buildFitting(faces, { kind, x, y: groundAt(x, z), z, ax: Math.cos(turn), az: Math.sin(turn), pick: 0.4, ...words }); // prettier-ignore
  for (const { at, turn, colour } of BENCHES) beside('bench', at, turn, { colour });
  beside('postBin', [71.6, -704.6], -0.7, { colour: 0x3f6a4a });
  beside('noticeBoard', [73.2, -710.4], -0.9, { papers: 3, wide: 1.9, feltColour: 0xe9e9e4 });
  return { panels: [...fence.panels, ...frame.panels], solids };
}
