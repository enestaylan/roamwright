/**
 * The children's park of the staff's quarter, on the bank under the second street: a floor of slabs and one of sand within low painted walls, a frame to climb on, a toy house, benches of
 * three colours, a mesh fence with its gate at the street, a notice board and a bin. Its plan is after the satellite, what stands in it after photographs.
 * @module
 */
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';
import { BIN_SCALE } from '../bins.js';

const SLABS = read('48.4,-711.6 51.2,-714.4 57.6,-706.8 60.9,-702.4 54.8,-697.7'),
  [PINK, PALE_BLUE, GREEN, BLUE] = [0xc98f9a, 0xb4cdd6, 0x3f6a4a, 0x2f6f9c];

/** It, as `playYardLand` and `buildPlayYard` take it, but for the height of its slabs. */
export const PLAYGROUND = {
  floors: [
    {
      points: read('51.6,-714.2 57.6,-716.8 68.2,-717.4 69.4,-711 66,-708.2 58,-706.9'),
      ...{ fall: 0.55, blend: 1.6, surface: 'unpaved', colour: 0xc3b394, wear: 0.3, seed: 5 },
    },
    { points: SLABS, blend: 0.8, surface: 'flags', colour: 0xb9b2a5, wear: 0.7, seed: 4 },
  ],
  paths: [{ line: read('73.4,-706.4 69.4,-707.6 64,-709.6'), width: 1.7, surface: 'flags', colour: 0xb3ab9d, wear: 0.7, seed: 6 }],
  fence: {
    line: read('47.8,-711.8 51,-715.4 57.4,-718 69.2,-718.6 71,-709.4 69,-705.6 61.6,-701.8 54.7,-696.8'),
    ...{ colour: GREEN, gates: [{ at: 33.8, width: 1.5, high: 0.95, open: 1.4 }] },
  },
  walls: [
    { line: read('70.6,-708.6 66.2,-709.4'), colour: PINK, high: [1.25, 0.8] },
    { line: read('69,-705.9 64.6,-707.4'), colour: PALE_BLUE, high: [1.3, 0.6] },
    { line: read('57.6,-716.9 68.2,-717.5'), colour: PALE_BLUE, high: [0.5, 0.5] },
    { line: read('51.6,-714.3 57.6,-716.9'), colour: PINK, high: [0.5, 0.5] },
  ],
  frames: [{ at: [58.6, -712.8], turn: 0.12 }],
  houses: [{ at: [66.4, -714.6], turn: 0.5 }],
  things: [
    { kind: 'bench', at: [60.4, -716], turn: Math.PI, colour: BLUE },
    { kind: 'bench', at: [63.4, -716.4], turn: Math.PI, colour: BLUE },
    { kind: 'bench', at: [59, -702.4], turn: -0.63, colour: 0xd9b21f },
    { kind: 'bench', at: [55.4, -699.2], turn: -0.63, colour: 0x3d6b45 },
    { kind: 'postBin', scale: BIN_SCALE, at: [71.6, -704.6], turn: -0.7, colour: GREEN },
    { kind: 'noticeBoard', at: [73.2, -710.4], turn: -0.9, papers: 16, wide: 1.9, feltColour: 0xe9e9e4 },
  ],
};

/** Where no tree of the wood is wanted: the slabs, and the open middle of the sand with the frame. */
export const PLAY_CLEAR = [read('56.4,-714.8 65.6,-714.8 65.6,-709.8 56.4,-709.8'), SLABS];
