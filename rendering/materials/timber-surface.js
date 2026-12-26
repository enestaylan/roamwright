/**
 * The look of a ship's timber: grain that runs along every plank and spar whatever way it lies, the caulked seams, butts and
 * fastenings of a hull's strakes and a deck's planks, boards let in new, and what the sea does to her side: weed under the water, a
 * ragged wet line, a bloom of salt over it, streaks where water has run down, paint worn off to the wood. It reads the marks the
 * ship kit's timber builder leaves on each vertex (geometry/ships/ship-timber.js), through the surface materials' `planked` option
 * (surface-material.js), and the grain sheet of math/textures/surface-textures.js (`timberGrain`).
 *
 * @level matter
 * @module
 */
import { TIMBER_MARKS } from '../../geometry/ships/ship-timber.js';

const PLANK = 0.24, // metres: how broad a strake is taken to be, for the size of its seams and nails
  BOARD = 5.6, // metres from one butt to the next along a strake
  FRAME = 0.56, // metres between the frames a plank is fastened to
  GRAIN = [2.1, 0.31], // repeats of the grain sheet in a metre, across a plank and along it
  SHEEN = [0.029, 0.031, 0.034]; // the share of the sky's light a tarred plank gives back, linear

/** What the vertex shader declares and sets to hand a piece's mark on; it reads the attribute `aTag`. */
export const TIMBER_VERTEX = Object.freeze({ declarations: '\nvarying float vTimber;', assign: ' vTimber = aTag;' });

/**
 * The fragment shader's declarations for {@link timberColor}: the varying that carries the mark, and a line drawn no finer than a pixel
 * can show.
 */
export const TIMBER_DECLARATIONS = `/* glsl */
varying float vTimber;
// How much of a line of half width \`w\` at distance \`d\` a pixel \`px\` wide holds, 0 to 1: a far seam fades instead of glittering.
float timberLine(float d, float w, float px) { return clamp((w + 0.5 * px - d) / px, 0.0, 1.0) * min(1.0, 2.0 * w / px); }
float timberHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

/**
 * Shader statements that turn `diffuseColor`, the timber's own colour, into planks, and set `gH` for the relief. For a material whose
 * vertex shader hands on `vL` and `vLN` (surface-projection.js) in the ship's metres, the water at height 0.
 *
 * @param {object} options
 * @param {string} options.texture - The sampler of the grain sheet: fine grain, broad wear, checks and an even noise in its channels.
 * @param {string} options.gain - A shader `float`: what the colour is multiplied by.
 * @returns {string} The statements.
 */
export const timberColor = ({ texture, gain }) => `/* glsl */
      {
        float mark = vTimber;
        vec3 face = abs(vLN);
        float along, across, seam = 0.0, sunk = 0.0, piece = 0.0, side = 0.0, painted = 0.0;
        if (mark < ${(TIMBER_MARKS.slant / 2).toFixed(1)}) {
          // a level timber that lies at an angle of its own, in a frame that has turned it
          float turn = ${TIMBER_MARKS.slant.toFixed(1)} - mark;
          vec2 way = vec2(sin(turn), cos(turn)), aside = vec2(way.y, -way.x);
          along = dot(vL.xz, way);
          float end = abs(dot(vLN.xz, way));
          across = face.y > 0.7 ? dot(vL.xz, aside) : vL.y;
          if (end > 0.75) { along = vL.y * 0.15; across = dot(vL.xz, aside); }
          piece = vSeed;
        } else if (mark < ${(TIMBER_MARKS.strake / 2).toFixed(1)}) {
          // a loose timber: its grain by the axis it lies along, over whichever of its faces looks this way
          vec3 at = mark < 0.5 ? vL.zyx : mark < 1.5 ? vL.yxz : vL.xyz, way = mark < 0.5 ? face.zyx : mark < 1.5 ? face.yxz : face.xyz;
          along = at.x; across = way.y > way.z ? at.z : at.y;
          if (way.x > 0.75) { along = at.y * 0.15; across = at.z; } // sawn across: end grain
          piece = vSeed;
        } else {
          float dry = step(${TIMBER_MARKS.dry.toFixed(1)}, mark); mark -= dry * ${TIMBER_MARKS.dry.toFixed(1)};
          float stern = step(${TIMBER_MARKS.athwart.toFixed(1)}, mark); mark -= stern * ${TIMBER_MARKS.athwart.toFixed(1)};
          painted = step(${TIMBER_MARKS.painted.toFixed(1)}, mark); mark -= painted * ${TIMBER_MARKS.painted.toFixed(1)};
          mark -= ${TIMBER_MARKS.strake.toFixed(1)};
          float strake = floor(mark * 0.5 + 0.0005), v = clamp(mark - 2.0 * strake, 0.0, 1.0);
          along = mix(vL.z + 0.35 * abs(vL.x), vL.x, stern);
          across = v * ${PLANK.toFixed(2)};
          float px = max(fwidth(across), 1e-5), pz = max(fwidth(along), 1e-5);
          // boards butted end to end along the strake, no butt near its neighbour's
          float run = along / ${BOARD.toFixed(1)} + fract(strake * 0.382) , board = floor(run);
          float butt = min(fract(run), 1.0 - fract(run)) * ${BOARD.toFixed(1)};
          piece = strake * 7.0 + board;
          float edge = min(across, ${PLANK.toFixed(2)} - across);
          seam = max(timberLine(edge, 0.0055, px), timberLine(butt, 0.004, pz) * max(1.0 - stern, dry)); // a stern's boards run right across her
          // two fastenings to each frame, their heads sunk and stopped, a stain drawn down from each
          float rib = (fract(along / ${FRAME.toFixed(2)}) - 0.5) * ${FRAME.toFixed(2)}, row = abs(abs(v - 0.5) - 0.27) * ${PLANK.toFixed(2)};
          sunk = timberLine(length(vec2(rib, row)), 0.011, max(px, pz));
          float board2 = timberHash(vec2(strake, board));
          diffuseColor.rgb *= board2 > 0.94 ? 1.22 : 0.88 + 0.24 * board2; // here and there one let in new
          side = 1.0 - dry;
        }
        // the sheet is read by the plank's own even run, so that the jump from one board to the next blurs nothing
        vec2 run2 = vec2(across * ${GRAIN[0].toFixed(2)}, along * ${GRAIN[1].toFixed(2)});
        vec4 grain = textureGrad(${texture}, run2 + vec2(fract(piece * 0.377), fract(piece * 0.619)), dFdx(run2), dFdy(run2));
        // what is finer than a pixel is left out of the relief, or it would glitter
        float pixel = max(length(dFdx(vL)), length(dFdy(vL))), close = 1.0 - smoothstep(0.003, 0.012, pixel);
        float fine = grain.r, wear = grain.g, check = grain.b * 0.4;
        // what of the paint has gone, from the seams and the grain's ridges first
        float bare = painted * smoothstep(0.74, 0.88, wear * 0.75 + fine * 0.35 + 0.1 * seam);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.215, 0.165), bare * 0.7);
        float figure = mix(1.0, 0.8 + 0.4 * fine, 1.0 - 0.7 * painted * (1.0 - bare));
        diffuseColor.rgb *= ${gain} * figure * (0.78 + 0.44 * wear) * (1.0 - check) * (1.0 - 0.75 * seam) * (1.0 - 0.45 * sunk);
        if (side > 0.5) {
          // broad patches of wet and growth, and thin runs of dirt down her side; both lie in her own metres, not the planks'
          float ragged = texture2D(${texture}, vec2(vL.z * 0.05 + vL.x * 0.07, vL.y * 0.21)).a - 0.5;
          float runs = texture2D(${texture}, vec2(along * 0.21 + 0.03 * ragged, vL.y * 0.035 + 0.3)).r * (0.45 + 1.1 * texture2D(${texture}, vec2(along * 0.037, vL.y * 0.09)).a);
          float y = vL.y + 0.34 * ragged;
          float weed = 1.0 - smoothstep(0.0, 0.12, y), wet = 1.0 - smoothstep(0.1, 0.42, y);
          diffuseColor.rgb *= 1.0 - 0.42 * wet;
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.035, 0.045, 0.018), vec3(0.075, 0.085, 0.042), fine) * (0.7 + 0.6 * wear), weed * 0.8);
          // salt dried in a pale tide line over the wash, and the grey of water that has run down from rail and scuppers
          float salt = smoothstep(0.34, 0.5, y) * (1.0 - smoothstep(0.55, 1.1, y)) * smoothstep(0.4, 0.75, wear * 0.6 + runs * 0.6);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.325, 0.3), salt * 0.3);
          diffuseColor.rgb *= 1.0 - 0.17 * smoothstep(0.5, 0.85, runs) * smoothstep(0.3, 1.4, vL.y);
          // tarred planks give back a little of the sky from the ridges of their grain and none from their seams: lost on a pale
          // side, it is most of what is seen of a black one in the shade
          diffuseColor.rgb += vec3(${SHEEN.join(', ')}) * (0.35 + fine) * (1.0 - seam);
        }
        // the seams stay out of it: a step narrower than a pixel or two would break into dashes
        gH = 0.5 + close * (0.16 * (fine - 0.5) - 0.12 * grain.b);
      }`;
