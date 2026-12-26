/**
 * The far facade's windows of a courtyard house and of the room on its roof, as their near builds lay them (surface-snippets.js's
 * facadeColorGLSL reads this for a wall dressed with layout courtyard or room: window-dress.js).
 *
 * @level part
 * @module
 */

import { TOWN_HOUSE_METRICS } from '../../geometry/towns/house-kit-frame.js';
import { ROOF_ROOM, shareStep } from '../../geometry/towns/window-dress.js';
import { PANE } from './facade-glass-material.js';
import { glslVec3 } from '../gpu/glsl-literal.js';

// The far wall of a courtyard house stands its parapet over its walls' top (town-houses.js's far house).
const COURT_PARAPET = TOWN_HOUSE_METRICS.parapet;
const shareGLSL = p => `${shareStep(p)}.0`;

/**
 * A courtyard house's windows on its far wall, as its near build lays them (house-kit-courtyard.js's faceOpenings): bays of
 * 2.6 m, small windows low down and larger ones above, its door and shop front in their bays on the front, each window's size,
 * screen, bars, shutters and lamp from its rolls (window-dress.js); and a room on its roof as roofRoom builds it, a door and a
 * window on its front and perhaps one on either side. A GLSL statement block for facadeColorGLSL's wall branch: reads `along`,
 * `wy`, `hgt`, `halfW`, `dFace` and the decoded dress (`dZ`, `dKey`, `dN`, `dShut`, `dLitStep`, `dStepA`, `dBlank`, and `dSide`: a
 * face beside a tower of six faces' front leaves its upper windows out by a side's share, though it takes the front's rolls),
 * writes `diffuseColor`, `gH`, `gWin`, `gGlass`, `gLit`, `gWarm`, `gPower`, `gTint`; `${winWeight}` is left for the caller to fill.
 */
export const courtyardWindowsGLSL = `/* glsl */
        bool room = dLay == 3u;
        float wallTop = hgt - (room ? ${ROOF_ROOM.parapet.toFixed(2)} : ${COURT_PARAPET.toFixed(2)}), sh = wallTop / dN, len = halfW * 2.0;
        float nc = room ? 1.0 : max(1.0, floor((len - 0.6) / 2.6)), pitch = len / nc;
        float k = clamp(floor(along / pitch + nc * 0.5), 0.0, nc - 1.0), row = floor(wy / sh);
        float x = along - (k + 0.5 - nc * 0.5) * pitch, y = wy - row * sh;
        bool ground = row < 0.5;
        int ik = int(k), ir = int(row);
        float doorBay = mod(float((dZ >> 19u) & 31u), nc);
        bool front = dFace == int((dZ >> 2u) & 7u);
        // what this bay holds: a door (its arch's half-width and springing), a shop front, or a window (its sill, width and
        // height) and how it is dressed
        float doorR = 0.0, spring = 1.95, sill = 0.0, ww = 0.0, wh = 0.0;
        bool shop = false, bars = false, screen = false, shut = false, lit = false;
        if (room) {
          if (dFace == 0 && abs(along + halfW * 0.4) < 0.8) {
            doorR = 0.475; spring = 1.525; x = along + halfW * 0.4;
          } else if (dFace == 0) {
            x = along - halfW * 0.5; sill = 1.05; ww = 0.55; wh = 0.7;
            screen = dressUnder(dressRoll(dKey, 0, 0, 0, DRESS_SCREEN), ${shareGLSL(ROOF_ROOM.screens)});
            lit = dressUnder(dressRoll(dKey, 0, 0, 0, DRESS_LIT), dLitStep);
          } else if (dFace > 1 && !dressUnder(dressRoll(dKey, dFace, 0, 0, DRESS_SKIP), ${shareGLSL(ROOF_ROOM.sideSkip)})) {
            x = along; sill = 1.1; ww = 0.45; wh = 0.6;
          }
        } else if (ground && front && k == doorBay) doorR = 0.7;
        else if (ground && front && ((dZ >> 5u) & 1u) == 1u && k == mod(doorBay + 1.0, nc)) shop = true;
        else if (!dressUnder(dressRoll(dKey, dFace, ir, ik, DRESS_SKIP), ground || dFace > 1 || dSide > 0.5 ? ${shareGLSL(0.45)} : ${shareGLSL(0.15)})) {
          ww = ground ? 0.45 + dressFraction(dressRoll(dKey, dFace, ir, ik, DRESS_WIDTH)) * 0.2
                      : 0.6 + dressFraction(dressRoll(dKey, dFace, ir, ik, DRESS_WIDTH)) * 0.35;
          wh = ground ? 0.55 + dressFraction(dressRoll(dKey, dFace, ir, ik, DRESS_HEIGHT)) * 0.2
                      : min(sh - 1.2, 0.9 + dressFraction(dressRoll(dKey, dFace, ir, ik, DRESS_HEIGHT)) * 0.5);
          sill = ground ? sh - 1.05 - wh * 0.4 : 0.95;
          lit = dressUnder(dressRoll(dKey, dFace, ir, ik, DRESS_LIT), dLitStep);
          bars = ground && dressUnder(dressRoll(dKey, dFace, ir, ik, DRESS_BARS), ${shareGLSL(0.6)});
          screen = !ground && dressUnder(dressRoll(dKey, dFace, ir, ik, DRESS_SCREEN), dStepA);
          shut = !ground && !screen && dShut.r >= 0.0 && dressUnder(dressRoll(dKey, dFace, ir, ik, DRESS_SHUT), ${shareGLSL(0.5)});
        }
        if (wy >= 0.0 && row < dN && dBlank < 0.5) {
          if (doorR > 0.0) { // the door under its arch
            float rs = doorR + 0.28;
            float door = step(abs(x), doorR) * step(y, spring + sqrt(max(0.0, doorR * doorR - x * x)));
            float surround = step(abs(x), rs) * step(y, spring + 0.2 + sqrt(max(0.0, rs * rs - x * x))) - door;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.075, 0.045) * (0.75 + 0.25 * step(0.5, fract(x * 3.2))), door);
            diffuseColor.rgb *= 1.0 + surround * 0.22; gH += surround * 0.3 - door * 0.5;
          } else if (shop) { // a shop front
            float sw = min(pitch - 0.6, 2.8) * 0.5, open = step(abs(x), sw) * step(y, 2.3);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.04, 0.035), open); gH -= open * 0.5;
          } else if (ww > 0.0) {
            float yy = y - sill, ax = abs(x), hw = ww * 0.5;
            float open = step(ax, hw) * step(0.0, yy) * step(yy, wh);
            float jamb = step(hw, ax) * step(ax, hw + 0.16) * step(-0.06, yy) * step(yy, wh + 0.06);
            float lintel = step(ax, hw + 0.28) * step(wh, yy) * step(yy, wh + 0.15);
            float ledge = step(ax, hw + 0.15) * step(-0.14, yy) * step(yy, -0.04);
            gWin = open * ${'${winWeight}'};
            vec3 glass = ${glslVec3(PANE.colour)}; // the kit glass's colour by diffuse light; its mirror of the sky is added to it
            diffuseColor.rgb = mix(diffuseColor.rgb, glass, gWin);
            if (lit) {
              gLit = open; gWarm = floor(dressFraction(dressRoll(dKey, dFace, ir, ik, DRESS_WARM)) * 3.0) * 0.5; gPower = 1.0;
              gTint = vec3(0.6 + 0.5 * smoothstep(0.35, 0.6, yy / wh)); // the room darker below the sill line
            }
            if (bars) {
              float bar = open * step(abs(fract(x / ww * 4.0 + 0.5) - 0.5), 0.035 * 4.0 / ww) * step(ax, hw * 0.75);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.05, 0.05), bar); gLit *= 1.0 - bar;
            } else if (screen) {
              // a jutting lattice screen over the window: its posts, rails and dark lattice of turned wood
              float frame = step(ax, hw + 0.18) * step(-0.18, yy) * step(yy, wh + 0.12);
              float lattice = step(0.5, fract((x + 2.0) / 0.14)) * step(0.5, fract((yy + 2.0) / 0.14));
              vec3 wood = vec3(0.1, 0.062, 0.033) * (0.62 + 0.5 * lattice);
              diffuseColor.rgb = mix(diffuseColor.rgb, wood, frame); gWin *= 1.0 - frame; gLit *= 1.0 - 0.7 * frame;
              gH += frame * (0.3 + lattice * 0.2); jamb = 0.0;
            } else if (shut) {
              float leaf = step(hw + 0.16, ax) * step(ax, ww + 0.16) * step(0.0, yy) * step(yy, wh);
              diffuseColor.rgb = mix(diffuseColor.rgb, dShut * (0.78 + 0.22 * step(0.5, fract(yy / wh * 5.0))), leaf);
              gH += leaf * 0.2; jamb *= 1.0 - leaf;
            }
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.062, 0.033), lintel);
            diffuseColor.rgb *= 1.0 + jamb * 0.1 + ledge * 0.3;
            gH += jamb * 0.25 + ledge * 0.4 + lintel * 0.3 - open * 0.5;
            gGlass = gWin; // how much of the pane is bare, its screen taken off it
          }
        }`;
