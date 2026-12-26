/**
 * The far facade's windows of a round tower, as its near build lays them (house-kit-forms.js's kitRound): four to a storey, at
 * the middles of the drum's facets, a quarter turn apart, each odd storey's ring staggered on from the one below; the first
 * ring's facet, whether the ground storey's windows stand and each window's light are the tower's own (window-dress.js's
 * packDrumDress). The drum's facets are the near tower's (a cylinder of sixteen, its first edge at +z, its middle turned the
 * way the house is), so each window stands where its near build turns it to.
 *
 * @level part
 * @module
 */

import { ROUND_TOWER } from '../../geometry/towns/house-kit-frame.js';
import { DRUM_DRESS_BITS } from '../../geometry/towns/window-dress.js';
import { glslFloat } from '../gpu/glsl-literal.js';

const TAU = Math.PI * 2;
// kitRound's door: its leaf so wide and so high, its posts 0.2 m wide beyond the leaf's edge and its lintel rising 0.24 m over it
const DOOR = { width: 0.85, height: 2.1, post: 0.2, lintel: 0.34 };
// kitRound's windows: no wider than this or than a share of the drum's radius, no taller than this or than a storey leaves over
// their head, their sill so high above the storey's floor
const WINDOW = { widest: 0.62, share: 0.3, tallest: 1.3, headroom: 1.6, sill: 1.0 };

/**
 * A GLSL statement block for facadeColorGLSL's window branch (surface-snippets.js), run where the wall is a drum
 * (`drum`): it takes the place of the columns across a flat face, laying the tower's windows round the drum. Reads `vL`, `vHalf`,
 * `wy`, `storeyH`, `dN`, `dZ`, `vSeed` and `vDressDrum`; writes, for the branch that follows, `dFace` (a drum's windows are all
 * of its face 0), `cell`, `fq`, `r`, `ik` and `ir` (the window's storey and its place in the storey's ring), the door (`isDoorFace`,
 * `dx`, `doorW`, `doorH`, `door`, `dframe`), `loft`, `has`, the window's size (`winW`, `wh`), its place `wc`, and its light
 * (`drumLit`, `drumWarm`).
 */
export const drumWindowsGLSL = `/* glsl */
          if (drum) { // a round tower: its windows stand round its drum, four to a storey, where its near build turns them to (kitRound)
            float facet = floor(mod(atan(vL.x, vL.z) + ${glslFloat(TAU)}, ${glslFloat(TAU)}) * ${glslFloat(ROUND_TOWER.facets / TAU)}); // of 16, from +z toward +x
            float turn = (facet + 0.5) * ${glslFloat(TAU / ROUND_TOWER.facets)};                                                  // the facet's middle
            float across = vL.x * cos(turn) - vL.z * sin(turn);                                                              // metres from it, toward +x
            float row = floor(wy / storeyH), third = ${DRUM_DRESS_BITS.first}.0;
            float first = floor(mod(vDressDrum.z / exp2(third), ${glslFloat(ROUND_TOWER.facets)}));                               // where the lowest ring starts
            float ring = mod(facet - first - mod(row, 2.0) * ${glslFloat(ROUND_TOWER.stagger)}, ${glslFloat(ROUND_TOWER.facets)});      // this facet's place in the storey's ring
            float word = row < 3.0 ? vDressDrum.x : row < 6.0 ? vDressDrum.y : vDressDrum.z;
            float light = mod(floor(mod(floor(word / exp2(8.0 * mod(row, 3.0))), 256.0) / exp2(0.5 * ring)), 4.0);          // 0 dark, 1..3 its lamplight
            bool placed = mod(ring, 4.0) < 0.5 && row >= 0.0 && row < dN;                                                   // a window's or the door's facet
            bool ground = placed && row < 0.5 && ring > 0.5;                                                                // the ground storey's windows stand by half
            float stands = ground ? max(step(0.5, light), mod(floor(vDressDrum.z / exp2(${DRUM_DRESS_BITS.stands}.0 + ring * 0.25 - 1.0)), 2.0)) : 1.0;
            bool atDoor = placed && row < 0.5 && ring < 0.5;
            dFace = 0;
            ik = int(ring * 0.25); ir = int(row);
            cell = vec2(ring * 0.25, row); fq = vec2(0.5, 0.5);
            r = fract(sin(dot(cell + floor(vSeed * 13.0), vec2(12.9898, 78.233))) * 43758.5453);
            isDoorFace = atDoor && ((dZ >> 2u) & 7u) == 0u ? 1.0 : 0.0;
            dx = abs(across); doorW = ${glslFloat(DOOR.width / 2)}; doorH = ${glslFloat(DOOR.height)};
            door = step(dx, doorW) * step(wy, doorH) * step(0.0, wy) * isDoorFace;
            dframe = step(dx, doorW + ${glslFloat(DOOR.post)}) * step(wy, doorH + ${glslFloat(DOOR.lintel)}) * step(0.0, wy) * isDoorFace - door;
            loft = false;
            has = placed && !atDoor && stands > 0.5 ? 1.0 : 0.0;
            winW = min(${glslFloat(WINDOW.widest)}, vHalf.x * ${glslFloat(WINDOW.share)}); wh = max(0.0, min(${glslFloat(WINDOW.tallest)}, storeyH - ${glslFloat(WINDOW.headroom)}));
            wc = vec2(across / max(winW * 0.5, 0.01), (wy - row * storeyH - ${glslFloat(WINDOW.sill)} - wh * 0.5) / max(wh * 0.5, 0.01));
            drumLit = step(0.5, light) * has; drumWarm = clamp(light - 1.0, 0.0, 2.0) * 0.5;
          }`;
