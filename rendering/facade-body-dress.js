/**
 * The far facade's body house dressings beyond its windows, as its near build lays them: a ground storey of another material
 * than its walls, and a boarded front (surface-snippets.js's facadeColorGLSL reads these for a wall dressed with layout body:
 * window-dress.js's DRESS_FOOT and BOARDS).
 * @module
 */

import { C } from '../geometry/primitives.js';
import { BOARDS, shareStep } from '../geometry/window-dress.js';
import { glslFloat, glslVec3 } from './glsl-literal.js';

// A ground storey of another material than its walls (window-dress.js's DRESS_FOOT): the light dressed stone takes over the wall
// it stands under (the stone kit's texture and gain against the wall's plaster), its courses' height and its blocks' length; and
// rubble's, with its rows and stones, and the light each stone's own varies by. The rubble is drawn over the wall at this share
// of its own light: the near rubble wall's dark stones in shade read at about two thirds of the far wall's under the same light
// (measured by day, 30 m from a rubble house, near against far).
// A bare stone tower's whole wall (DRESS_FOOT.ashlar) is the near kit's stone: its courses and blocks (the stone texture's, tiled
// every 2.9 m: courses about 0.3 m, blocks 0.6 to 1 m, each block of its own tone, the rows' joints not in line), in the grey it
// reads in lit and in shade, weathered darker at the wall's foot and in streaks under its parapet, where the near keep is stained.
const ASHLAR = {
  tone: 0.53,
  tint: [1.04, 0.94, 0.7],
  course: 0.3,
  block: 0.74,
  shade: 0.26,
  joint: 0.6,
  foot: 0.2,
  footReach: 1.3,
  head: 0.4,
  headReach: 2.4,
  streak: 0.8,
};
const FOOT = { stone: 1.0, course: 0.36, block: 0.72, rubble: 0.6, row: 0.28, rubbleStone: 0.42, vary: 0.4 };
const shareGLSL = p => `${shareStep(p)}.0`;
// A boarded front's planks (window-dress.js's BOARDS): any of its heights over the floor, each a plank high.
const plankAt = heights => heights.map(y => `step(${glslFloat(y)}, wy) * step(wy, ${glslFloat(y + BOARDS.plank)})`).join(' + ');

/**
 * A ground storey of dressed stone or of rubble under walls of another material (kitBody's ground storey): coursed blocks or
 * rubble stones in kitBody's ground colour over the wall's. A GLSL statement block for facadeColorGLSL's wall branch: reads
 * `body`, `dLay`, `dFoot`, `wy`, `hgt`, `storeyH`, `along`, `own` and `beam`, writes `diffuseColor` and `gH`.
 */
export const groundStoreyGLSL = `        if ((body || dLay == 1u) && dFoot > 0u && wy < (dFoot == 3u ? hgt : storeyH)) { // a ground storey of dressed stone or of rubble under walls of another material (kitBody), or a bare tower's whole wall of stone
          bool dressed = dFoot == 1u || dFoot == 3u;
          float cy = wy / (dressed ? ${glslFloat(FOOT.course)} : ${glslFloat(FOOT.row)}), row = floor(cy);
          float cx = along / (dressed ? ${glslFloat(FOOT.block)} : ${glslFloat(FOOT.rubbleStone)}) + (dressed ? 0.5 * mod(row, 2.0) : fract(sin(row * 12.9898) * 43758.5453));
          float ax = fwidth(cx) + 1e-4, ay = fwidth(cy) + 1e-4;
          float joint = max(beam(0.5 - abs(fract(cy) - 0.5), 0.05, ay), beam(0.5 - abs(fract(cx) - 0.5), dressed ? 0.03 : 0.07, ax))
            * smoothstep(0.35, 0.12, max(ax, ay));                                               // joints finer than a pixel fade into the stone
          float stoneLight = dressed ? 1.0 : ${glslFloat(1 - FOOT.vary / 2)} + ${glslFloat(FOOT.vary)} * fract(sin(dot(vec2(floor(cx), row), vec2(12.9898, 78.233))) * 43758.5453);
          vec3 tone = dressed ? (0.78 + 0.04 * own) * ${glslFloat(FOOT.stone)} : vec3(${glslFloat(FOOT.rubble)} * stoneLight);   // kitBody's ground colour over the walls'
          float jointShare = 0.45;
          if (dFoot == 3u) { // a bare tower's whole wall: the near stone's courses, blocks and weathering
            cy = wy / ${glslFloat(ASHLAR.course)};
            row = floor(cy);
            cx = along / ${glslFloat(ASHLAR.block)} + fract(sin(row * 12.9898) * 43758.5453);
            float blockShade = fract(sin(dot(vec2(floor(cx), row), vec2(12.9898, 78.233))) * 43758.5453);
            ax = fwidth(cx) + 1e-4; ay = fwidth(cy) + 1e-4;
            joint = max(beam(0.5 - abs(fract(cy) - 0.5), 0.04, ay), beam(0.5 - abs(fract(cx) - 0.5), 0.03, ax)) * smoothstep(0.35, 0.12, max(ax, ay));
            float streak = fract(sin(floor(along / 0.7) * 91.7) * 43758.5453);                  // a stain runs down from under the parapet in places
            tone = own * ${glslVec3(ASHLAR.tint)} * ${glslFloat(ASHLAR.tone)} * (1.0 - ${glslFloat(ASHLAR.shade / 2)} + ${glslFloat(ASHLAR.shade)} * blockShade)
              * (1.0 - ${glslFloat(ASHLAR.foot)} * smoothstep(${glslFloat(ASHLAR.footReach)}, 0.0, wy))
              * (1.0 - ${glslFloat(ASHLAR.head)} * mix(1.0, streak, ${glslFloat(ASHLAR.streak)}) * smoothstep(hgt - ${glslFloat(ASHLAR.headReach)}, hgt, wy));
            jointShare = ${glslFloat(ASHLAR.joint)};
          }
          diffuseColor.rgb *= tone * (1.0 - jointShare * joint); gH += 0.15 - joint * 0.4;
        }`;

/**
 * Planks across a boarded front's door and a share of its ground-floor windows (house-kit-boards.js), from the rolls the near
 * kit takes. A GLSL statement block for facadeColorGLSL's window loop: reads `body`, `dBoarded`, `dFace`, `cell`, `cols`, `kd`,
 * `isDoorFace`, `dKey`, `ik`, `fq`, `pitch`, `winW`, `wy`, `r` and `own`, writes `diffuseColor`, `gH`, `gWin`, `gGlass` and `gLit`.
 */
export const boardedFrontGLSL = `          if (body && dBoarded && dFace == 0 && cell.y < 0.5 && cell.x < cols) { // planks across a boarded front's door and some of its windows (house-kit-boards.js)
            bool atDoor = cell.x == kd && isDoorFace > 0.5;
            if (atDoor || dressUnder(dressRoll(dKey, 0, 0, ik, DRESS_BOARD), ${shareGLSL(BOARDS.share)})) {
              float plank = (atDoor ? ${plankAt(BOARDS.door)} : ${plankAt(BOARDS.window)})
                * step(abs(fq.x - 0.5) * pitch, atDoor ? ${glslFloat(BOARDS.doorWidth / 2)} : (winW + ${glslFloat(BOARDS.over)}) * 0.5);
              diffuseColor.rgb = mix(diffuseColor.rgb, ${glslVec3(C(BOARDS.colour))} * own * (0.85 + 0.3 * fract(wy * 1.9 + r)), plank);
              gH += plank * 0.3; gWin *= 1.0 - plank; gGlass *= 1.0 - plank; gLit *= 1.0 - plank;
            }
          }`;
