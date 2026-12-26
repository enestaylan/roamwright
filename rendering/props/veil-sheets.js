/**
 * Several sheets of mist as one: a wave of raw power that fills a passage and curls over, sheets one behind the other to give it depth, or a gate adrift with a
 * dim way through its middle. Each sheet is a `createPortalVeil` with a place and a sway of its own.
 *
 * ```js
 * import { createVeilSheets } from 'roamwright/rendering/props/veil-sheets.js';
 *
 * const look = { width: 3, color: [0.78, 0.83, 0.92], deep: [0.16, 0.18, 0.24], glow: 0.5, turn: 0.9 },
 *   { group, update } = createVeilSheets([
 *     { look: { ...look, height: 2.7, curl: 1.15 } },
 *     { at: [0, 0, -0.5], look: { ...look, height: 2.4, curl: 0.9, opacity: 0.7 }, sways: { x: [0.05, 0.9] } },
 *   ]);
 * scene.add(group);
 * update(seconds);
 * ```
 *
 * @level whole
 * @need a wave of mist or magic that comes down a passage, or a gate of light adrift
 * @module
 */
import { createMovingProp } from '../props/moving-prop.js';
import { createPortalVeil } from '../effects/portal-veil.js';

const APART = 7; // seconds one sheet's mist is on from the last's, so that no two swirl alike

/**
 * Makes them.
 *
 * @param {{ look: object, at?: number[], sways?: object, track?: any[] }[]} sheets `look` as `createPortalVeil` takes it; the rest as a part of
 *   `createMovingProp`.
 * @param {{ pace?: number }} [options] How many times as fast their mist turns.
 * @returns {{ group: import('three').Group, update: (seconds: number, light?: number) => void }}
 */
export function createVeilSheets(sheets, { pace = 1 } = {}) {
  const veils = sheets.map(({ look }) => createPortalVeil(look)),
    { group, update } = createMovingProp(sheets.map(({ look: _look, ...stands }, i) => ({ ...stands, build: veils[i].mesh })));
  return {
    group,
    update(seconds, light = 1) {
      update(seconds);
      veils.forEach((veil, i) => veil.update(seconds * pace + i * APART, light));
    },
  };
}
