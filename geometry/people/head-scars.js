/**
 * The marks a blade leaves on a face: an old scar's pale seam, and a wound's torn flesh, fresh or closed.
 *
 * @level part
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';
import { bump, fromLine } from './head-bumps.js';

const SCAR_WIDE = 1.7, // millimetres across an old scar's seam, unless the look says
  WOUND_DEEP = 4.5, // millimetres a fresh wound's torn flesh lies below the skin round it,
  WOUND_SWELL = 2.2, // and how far the bruised skin at its edges swells;
  HEALED_DEEP = 2.4, // once healed (faceFeatures.healed), how far the scar lies sunk where the flesh was torn, and how high its edges and
  HEALED_RIDGE = 0.9; //   the cords of scar tissue across it stand

const _line = [0, 0];

/**
 * The scars of one face.
 *
 * @param {{ scar?: number[], wound?: number[], healed?: boolean }} faceFeatures The face's features.
 * @returns {{ scarAt: (x: number, y: number) => number[], woundAt: (x: number, y: number) => number[] }} At a point of the face, in
 *   millimetres: of its scar how far the skin is sunk and how pale it is, of its wound how deep it lies and how much of it there is, 0 to 1.
 *   Each gives the same list every time.
 */
export function createFaceScars(faceFeatures) {
  // An old scar at a point of the face (millimetres; x to the person's left), as how far the skin is sunk there and how pale it
  // is: faceFeatures.scar is the seam's two ends, its width (millimetres) and how far its middle bows down from the straight, like a smile.
  // A wider one is deeper and paler.
  const _scar = [0, 0],
    scarAt = (x, y) => {
      const [, , , , wide = SCAR_WIDE, bow = 0] = faceFeatures.scar,
        k = Math.sqrt(wide / SCAR_WIDE);
      fromLine(x, y, faceFeatures.scar, _line);
      const t = _line[1],
        d = _line[0] + bow * 4 * t * (1 - t), // the seam's own line, bowed
        ends = sstep(-0.04, 0.05, t) * sstep(1.04, 0.95, t);
      _scar[0] = k * ends * (0.75 * bump(d, 0, 0.45 * wide) - 0.22 * bump(Math.abs(d), 0.95 * wide, 0.4 * wide));
      _scar[1] = k * ends * bump(d, 0, wide);
      return _scar;
    };
  // A fresh wound (faceFeatures.wound: as a scar, its two ends, width and bow): a broad band of torn flesh, sunk and ragged, the skin
  // swollen along its edges; as how deep it lies at a point and how much of it there is (0 to 1). Healed, the band has closed
  // into a scar: shallower, the swelling gone, its edges and cords of scar tissue across it standing proud.
  const _wound = [0, 0],
    woundAt = (x, y) => {
      const [, , , , wide, bow = 0] = faceFeatures.wound;
      fromLine(x, y, faceFeatures.wound, _line);
      const t = _line[1],
        ragged = 0.22 * wide * (Math.sin(t * 23 + x * 0.31) * 0.6 + Math.sin(t * 41 - y * 0.27) * 0.4),
        d = Math.abs(_line[0] + bow * 4 * t * (1 - t)) - ragged,
        ends = sstep(-0.06, 0.08, t) * sstep(1.06, 0.92, t),
        torn = ends * sstep(wide, wide * 0.7, d);
      _wound[0] = faceFeatures.healed
        ? torn * HEALED_DEEP * (0.75 + 0.25 * Math.sin(x * 0.9) * Math.sin(y * 1.1)) -
          HEALED_RIDGE * (ends * bump(d, wide * 0.85, wide * 0.18) + torn * Math.max(0, Math.sin(t * 29 + x * 0.2)) ** 3)
        : torn * WOUND_DEEP * (0.8 + 0.2 * Math.sin(x * 0.9) * Math.sin(y * 1.1)) - ends * WOUND_SWELL * bump(d, wide * 1.15, wide * 0.4);
      _wound[1] = torn;
      return _wound;
    };
  return { scarAt, woundAt };
}
