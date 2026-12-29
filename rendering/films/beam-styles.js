/**
 * How beams of power look: a few manners of writhing and burning, and the colours they come in. A world adds manners and colours of its own
 * beside them (`createEnergyBeams`).
 *
 * ```js
 * const { fire, ice } = DEFAULT_BEAM_COLORS;
 * ```
 *
 * @level matter
 * @need which colours and manners a beam of power can have
 * @module
 */

/**
 * Default beam kinematics by kind: head speed (m/s), arc height share, lateral writhe (m), and flame flag.
 */
export const DEFAULT_BEAM_STYLES = Object.freeze({
  fire: { speed: 75, arc: 0.03, writhe: 0.45, flame: true },
  ice: { speed: 130, arc: 0, writhe: 0.1 },
  dark: { speed: 65, arc: -0.02, writhe: 0.8 },
  violet: { speed: 80, arc: 0.02, writhe: 0.6 },
  gold: { speed: 110, arc: 0.015, writhe: 0.25 },
  shadow: { speed: 30, arc: 0.04, writhe: 0.5 },
  earth: { speed: 22, arc: 0, writhe: 0.3 },
});

/**
 * Fallback kinematics when a beam kind is not listed in `styles`.
 */
export const DEFAULT_BEAM_STYLE = Object.freeze({ speed: 95, arc: 0.02, writhe: 0.35 });

/**
 * Generic linear RGB beam colour palette used when a world supplies no custom colour table.
 */
export const DEFAULT_BEAM_COLORS = Object.freeze({
  white: [1.0, 0.96, 0.9],
  fire: [1.0, 0.55, 0.16],
  ice: [0.65, 0.88, 1.0],
  dark: [0.35, 0.16, 0.55],
  violet: [0.72, 0.34, 0.95],
  gold: [1.0, 0.82, 0.32],
  shadow: [0.055, 0.062, 0.09],
  earth: [0.65, 0.52, 0.36],
});
