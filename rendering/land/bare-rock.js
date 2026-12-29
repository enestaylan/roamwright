/**
 * Bare rock coming through a land's ground where it is too steep for earth to lie, as a step of the ground's shader: the rock of
 * `terrain-rock.js` in the land's own colours, its edge with the turf wandering with the ground's grain, and thin earth and grit at its
 * foot. The step stands in a ground's `map_fragment` layer, where `d1`, `d2` and `d3` are the fine, middle and broad grain, `gTH` is the
 * height of the relief, `steep` how much of the place is rock, and `diffuseColor` the ground's colour.
 *
 * ```js
 * const step = bareRockGLSL('groundNormal', { bedded: true }); // for the ground's shader
 * ```
 *
 * @level matter
 * @need rock that shows on the steep sides of my hills
 * @module
 */

import { glslVec3 } from '../gpu/glsl-literal.js';

/** The colours of a land's rock, in linear light: its dark, light, iron-stained and limy beds. */
export const ROCK_TONES = Object.freeze({
  dark: [0.3, 0.26, 0.225],
  light: [0.5, 0.425, 0.335],
  iron: [0.42, 0.28, 0.21],
  lime: [0.58, 0.55, 0.48],
});

/** Metres from one level bed to the next, in rock that lies in level beds. */
export const BED_THICKNESS = 2.8;

/** The shader's expression that stirs the edge of bare rock, about nought: the ground's fine, middle and broad grain together. */
export const ROCK_RAGGED = '((d1.g + d2.g - 1.42) * 0.55 + (d3.g - 0.71) * 0.3)';

/**
 * Lays bare earth and grit at a rock's foot, where the turf is thin.
 * @param {string} share - The shader's expression of how much of the ground there is bare, 0 to 1.
 * @param {string} earth - And of its colour, in linear light.
 * @returns {string} The step's GLSL.
 */
export const rockFootEarthGLSL = (share, earth) =>
  `diffuseColor.rgb = mix(diffuseColor.rgb, ${earth} * (0.2 + 1.1 * d1.g * d2.r), ${share}); gTH += ${share} * (d1.r - 0.72) * 1.4;`;

/**
 * The step that shows bare rock on steep ground. The shader's head holds `farRockGLSL`, and `terrainBedsGLSL` too for bedded rock.
 * @param {string} normal - The shader's name of the normal it reads.
 * @param {object} [options]
 * @param {boolean} [options.bedded=false] - Whether the rock lies in level beds, as a mesa's sandstone does.
 * @param {number} [options.bedThickness=BED_THICKNESS] - Metres from one of those beds to the next.
 * @param {string} [options.toned='rock.rgb'] - The rock's colour as the land has it, an expression of `rock.rgb`. It is toned before it is
 *   laid on the ground: toned after it, ground half bare would come out paler than rock and turf both, and rim every patch.
 * @param {string} [options.ground='0.6'] - About what height the relief of the ground beside it lies (`gTH`), so that the rock's edge is no step.
 * @param {{ dark: number[], light: number[], iron: number[], lime: number[] }} [options.tones=ROCK_TONES] - The colours of its beds.
 * @returns {string} The step's GLSL.
 */
export function bareRockGLSL(
  normal,
  { bedded = false, bedThickness = BED_THICKNESS, toned = 'rock.rgb', ground = '0.6', tones = ROCK_TONES } = {},
) {
  const [dark, light, iron, lime] = [tones.dark, tones.light, tones.iron, tones.lime].map(glslVec3);
  return `if (steep > 0.003) {
    vec4 rock = ${
      bedded
        ? `beddedRock(map, vWP, ${normal}, ${dark}, ${light}, ${iron}, ${lime}, ${bedThickness.toFixed(1)})`
        : `terrainRock(map, vWP, ${normal},
      ${dark}, ${light}, ${iron}, ${lime})`
    };
    diffuseColor.rgb = mix(diffuseColor.rgb, ${toned}, steep);
    gTH = mix(gTH, rock.a - ROCK_RELIEF + ${ground}, steep);
    gRockLean *= steep;
  }`;
}
