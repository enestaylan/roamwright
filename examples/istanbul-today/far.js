/**
 * What is seen from the tower beyond the houses of its own hill: the old city over the Golden Horn with its mosques, the bridges, and the
 * far hills of Beyoğlu, each by its place on the map. Heights and forms are commonly known ones; those marked `estimate` were judged.
 * @module
 */
import { farLights } from 'roamwright/geometry/towns/far-lights.js';
import { domesOver } from 'roamwright/geometry/towns/far-shore.js';

// prettier-ignore
/** The things of the far shore, as `buildFarShore` takes them. */
export const FAR = Object.freeze([
  // the great mosques, front (the court) to the north-west or as the kıble lets it
  { kind: 'domes', x: -869, z: 1043, size: 58, height: 53, halves: 2, court: true, spires: [56, 56, 76, 76], turn: -0.72 },
  { kind: 'domes', x: -176, z: 964, size: 40, height: 36, halves: 4, court: true, spires: [52, 52], turn: -0.72 },
  { kind: 'domes', x: -458, z: 883, size: 24, height: 22, halves: 4, spires: [34], turn: -0.72 },
  { kind: 'domes', x: -316, z: 1698, size: 32, height: 43, halves: 0, court: true, spires: [55, 55], turn: -0.72 },
  { kind: 'domes', x: -747, z: 1704, size: 40, height: 37, halves: 2, court: true, spires: [48, 48], turn: -0.72 },
  { kind: 'domes', x: -1435, z: 1305, size: 42, height: 37, halves: 4, court: true, spires: [55, 55], turn: -0.72 },
  { kind: 'domes', x: 489, z: 1901, size: 72, height: 55, halves: 2, spires: [60, 60, 60, 60], stone: 0xc08d74, turn: -0.95 },
  { kind: 'domes', x: 208, z: 2246, size: 54, height: 43, halves: 4, court: true, spires: [64, 64, 64, 64, 50, 50], turn: -0.72 },
  { kind: 'domes', x: -2050, z: 653, size: 50, height: 44, halves: 4, court: true, spires: [62, 62], turn: -0.72 },
  // this side of the water
  { kind: 'domes', x: -534, z: 64, size: 24, height: 20, halves: 2, spires: [34], turn: -0.9 },
  { kind: 'domes', x: 569, z: -87, size: 34, height: 27, halves: 2, spires: [42], turn: -0.9 },
  { kind: 'domes', x: 750, z: -197, size: 22, height: 26, halves: 0, spires: [46, 46], turn: -0.9 },
  // the fire tower of Beyazıt, the palace's tower, the aqueduct
  { kind: 'tower', x: -779, z: 1426, width: 11, height: 85, tiers: 3, isRound: true, cap: 'cone', stone: 0xd2ccc0 },
  { kind: 'tower', x: 827, z: 1424, width: 12, height: 42, tiers: 2, cap: 'cone', stone: 0xcfc6b2 },
  { kind: 'roofs', outline: [[640, 1330], [900, 1290], [960, 1560], [760, 1640]], heights: [5, 9], every: 26, tiled: 0 },
  { kind: 'arches', x: -1596, z: 1052, length: 900, height: 26, turn: 0.45 },
  // the old city's roofs: the bazaar's low slope by the water, the hill behind it, its western part
  { kind: 'roofs', outline: [[-880, 560], [-560, 700], [-400, 760], [-150, 850], [120, 925], [330, 960], [380, 1350], [-300, 1500], [-1000, 1500], [-1050, 900]], heights: [8, 17], every: 18, tiled: 0.55, windows: 0.45 },
  { kind: 'roofs', outline: [[380, 1350], [600, 1500], [700, 2300], [-1400, 2300], [-1500, 1500], [-1000, 1500], [-300, 1500]], heights: [8, 17], every: 26, tiled: 0.6, windows: 0.12 },
  { kind: 'roofs', outline: [[-1050, 640], [-950, 330], [-1650, -120], [-2150, 100], [-2300, 1500], [-1500, 1500], [-1050, 900]], heights: [9, 18], every: 27, tiled: 0.5, windows: 0.12 },
  // Galata and Beyoğlu beyond the houses that stand in full
  { kind: 'roofs', outline: [[-290, 120], [-270, 330], [-540, 130], [-590, -100], [-560, -340], [-420, -700], [-300, -300], [-300, 0]], heights: [12, 20], every: 19, tiled: 0.45, windows: 0.5 },
  { kind: 'roofs', outline: [[-420, -700], [-300, -300], [0, -300], [300, -250], [560, -380], [700, -700], [300, -1500], [-300, -1500]], heights: [13, 24], every: 24, tiled: 0.35, windows: 0.2 },
  { kind: 'roofs', outline: [[300, -230], [290, 60], [270, 270], [520, 40], [900, -230], [700, -500], [560, -380]], heights: [11, 20], every: 21, tiled: 0.45, windows: 0.3 },
  // the towers on the northern skyline, by bearing and distance (estimate)
  { kind: 'tower', bearing: 352, distance: 5600, width: 46, height: 240, y: 90, isGlass: true, tiers: 2, cap: 'mast' },
  { kind: 'tower', bearing: 356, distance: 5900, width: 40, height: 180, y: 90, isGlass: true },
  { kind: 'tower', bearing: 3, distance: 6300, width: 44, height: 200, y: 95, isGlass: true, tiers: 2 },
  { kind: 'tower', bearing: 8, distance: 5200, width: 38, height: 150, y: 90, isGlass: true },
  { kind: 'tower', bearing: 14, distance: 6100, width: 50, height: 170, y: 95, isGlass: true, tiers: 2 },
]);

/** The great mosques, which are washed with light every night. */
export const FLOODLIT = FAR.filter(({ kind, size }) => kind === 'domes' && size >= 24);

const TOWN = FAR.filter(({ kind }) => kind === 'roofs');
/**
 * The lights of the old city and of Beyoğlu by night, and the lamps along the quay of Eminönü.
 * @param {(x: number, z: number) => number} heightAt - The ground's height, metres.
 * @returns {{ positions: Float32Array, seeds: Float32Array, colour?: number[], halo?: number }[]} Rows for `createShoreLights`.
 */
export const lightsOf = heightAt => [
  ...TOWN.map(({ outline }, i) => farLights({ outline, every: i < 1 ? 17 : 34, share: 0.75, up: [4, 15], heightAt, seed: i })),
  ...[
    [[-880, 545], [-560, 690], [-400, 750], [-150, 838], [120, 915], [330, 950]], // the quay of Eminönü
  ].map(line => ({ ...farLights({ line, every: 30, share: 1, up: [7, 7], heightAt }), colour: [1, 0.8, 0.52], halo: 13 })),
]; // prettier-ignore

/**
 * The mosques and churches on this hill, on their outlines, for `buildFarShore`.
 * @param {readonly { kind: string, outline: string }[]} shrines - `SHRINES` of `outlines.js`.
 * @param {(line: string) => number[][]} read - Reads an outline.
 */
export const shrinesOf = (shrines, read) =>
  shrines.map(({ kind, outline }) => {
    const { size, ...plan } = domesOver(read(outline), LOOKS[kind]);
    return { ...plan, size, spires: kind === 'mosque' ? [size * 0.9 + 14] : [] };
  });
const LOOKS = { mosque: { share: 0.95, stone: 0xb9ae9c }, church: { share: 0.8, stone: 0xc9b79a } };
