/**
 * Communication and Design's basement rooms. The lab gives its number and opening hours at mediaarch.bilkent.edu.tr.
 * The wall of playback equipment faces the door here. Its position and the rest of the workstations are inferred.
 * @module
 */

import { DRESSED } from '../dress.js';

const GRAPHITE = 0x262629,
  SILVER = 0xbbbcb7,
  MAPLE = 0xcbaf83,
  TAPE = { kind: 'deck', color: 0x242423 },
  PLAYER = { kind: 'deck', color: 0xb39972 },
  TUBE = { kind: 'monitor', glass: 0x333635, color: 0x393838 },
  PANEL = {
    kind: 'patch',
    color: 0xb6a37e,
    cords: [
      [2, 12, 0.23],
      [5, 16, 0.33],
      [28, 35, 0.12, 0xdbc598],
      [30, 38, 0.18, 0xe3c7a2],
    ],
  };

/** The two dark tubes and their tape decks, with a pair of flat screens to the left. */
export const MEDIA_LAB = {
  serves: 'laboratory',
  wall: { surface: 'paint', colour: 0xe3dfd2, dado: null },
  floor: { surface: 'tile', colour: 0xd2cbbd, wear: 0.18 },
  dressing: DRESSED.dressing,
  things: [
    {
      thing: 'equipmentRack',
      wide: 0.61,
      deep: 0.72,
      high: 1.98,
      bays: [2, 1, 2, 2, 1, 1, 2, 4],
      units: [PLAYER, TAPE, PLAYER, PLAYER, TAPE, TAPE, PANEL, TUBE],
      color: 0x1d1f21,
      places: [[16.89, -1.94, 0]],
    },
    { thing: 'tubeTable', wide: 2.33, deep: 0.82, top: { color: GRAPHITE }, places: [[15.35, -1.86, 0]] },
    {
      thing: 'monitor',
      wide: 0.48,
      high: 0.29,
      color: SILVER,
      shows: 'dark',
      y: 0.74,
      places: [
        [14.53, -2.04, 0],
        [15.04, -2.04, 0],
      ],
    },
    { thing: 'computerCase', color: SILVER, high: 0.51, bays: 2, y: 0.74, places: [[15.51, -1.93, 0]] },
    { thing: 'keyboard', color: SILVER, key: 0xe8e6da, y: 0.74, places: [[14.77, -1.66, 0]] },
    { thing: 'mouse', y: 0.74, places: [[15.18, -1.66, 0]] },
    {
      thing: 'equipmentRack',
      y: 0.74,
      wide: 0.55,
      high: 0.7,
      deep: 0.53,
      post: 0.035,
      color: MAPLE,
      bays: [1, 1, 5],
      units: [TAPE, PLAYER, TUBE],
      places: [[16.11, -1.93, 0]],
    },
    {
      thing: 'shopSign',
      wide: 0.93,
      high: 0.34,
      deep: 0.006,
      y: 1.57,
      color: 0xf5f2e9,
      ink: GRAPHITE,
      lines: [
        { text: 'MEDIA ARCHEOLOGY LAB', high: 0.042, out: 0.002 },
        { text: 'İŞ AKIŞI', high: 0.032, out: 0.002 },
      ],
      places: [[15.34, -2.45, 0]],
    },
    { thing: 'computerPlace', wide: 1.45, top: { color: 0xe3e0d7 }, screen: { shows: 'chart' }, places: [[14.49, 0.8, Math.PI / 2]] },
    { thing: 'computerPlace', wide: 1.35, top: { color: GRAPHITE }, screen: { shows: 'picture' }, places: [[14.49, 2.85, Math.PI / 2]] },
    {
      thing: 'swivelChair',
      places: [
        [14.84, -1.08, Math.PI],
        [15.2, 0.8, -Math.PI / 2],
        [15.19, 2.85, -Math.PI / 2],
      ],
    },
    { thing: 'steelShelves', wide: 1.15, deep: 0.42, places: [[17.02, 0.08, -Math.PI / 2]], holds: ['book', 'papers'] },
    { thing: 'filingCabinet', color: 0x898984, places: [[16.95, 2.88, -Math.PI / 2]] },
    { thing: 'extinguisher', cabinet: true, places: [[17.325, 4.66, -Math.PI / 2]] },
  ],
};
