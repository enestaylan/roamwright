/**
 * Who walks near the lens in a frame, and where they were drawn: temporal anti-aliasing carries their points back by their own steps (`carryWalkers`, rendering/picture/taa.js), or what is a dozen
 * pixels further on in each frame would show the hard stairs of one frame alone at its hems and arms.
 *
 * ```js
 * import { createNearWalkers } from 'roamwright/rendering/people/near-walkers.js';
 *
 * const near = createNearWalkers();
 * near.begin(); // each frame, before the crowd is laid
 * near.note({ name: 'whoever comes by' }, { x: 2, y: 0, z: 3, scale: 1, distanceSquared: 13 }); // whoever walks and is drawn
 * console.log(near.list.length); // 1
 * ```
 *
 * @level part
 * @need edges without stairs on whoever walks close by
 * @module
 */
const WITHIN = 28, // metres: past it a step is about a pixel, which the picture's own clip follows
  HIGH = 2.05; // metres, with an arm lifted, times their size

/**
 * @param {{ most?: number }} [o] How many at most, the nearest: 20, as many as the last pass asks each pixel about.
 * @returns {{ list: { key: object, x: number, y: number, z: number, high: number, off: number }[], begin: () => void, note: (key: object, at: { x: number, y: number, z: number, scale: number, distanceSquared: number }) => void }}
 */
export function createNearWalkers({ most = 20 } = {}) {
  const list = [],
    spare = Array.from({ length: most }, () => ({ key: null, x: 0, y: 0, z: 0, high: 0, off: 0 }));
  return {
    list,
    begin() {
      spare.push(...list);
      list.length = 0;
    },
    note(key, { x, y, z, scale, distanceSquared }) {
      if (distanceSquared > WITHIN * WITHIN) return;
      let row = spare.pop();
      if (!row) {
        const farthest = list.reduce((far, one) => (one.off > far.off ? one : far));
        if (farthest.off <= distanceSquared) return;
        row = farthest;
      } else list.push(row);
      Object.assign(row, { key, x, y, z, high: HIGH * scale, off: distanceSquared });
    },
  };
}
