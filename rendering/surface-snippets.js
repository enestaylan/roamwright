/**
 * Procedural GLSL fragment snippets for architectural walls, timber framing, window grids,
 * sloped and tiled roofs, foliage crowns, bedded rock, moss/lichen, and weathered walls.
 * All snippets expect the projected surface varyings (`vL`, `vLN`, `vHalf`, `vSeed`, `vCW`)
 * and `uTex` / `gH` provided by `createSurfaceMaterialFactory`.
 * @module
 */

import { HOUSE_PALETTE } from '../geometry/house-kit-palette.js';
import { TOWN_HOUSE_METRICS } from '../geometry/house-kit-frame.js';
import { ROOF_ROOM, shareStep } from '../geometry/window-dress.js';
import { glslVec3 } from './glsl-literal.js';
import { groundDustGradient } from './surface-projection.js';

// A body house's window where its wall's material knows none (no `windowW`): the house kit's plain style's, metres.
const BODY_WINDOW = [0.9, 1.35];
// The far wall of a courtyard house stands its parapet over its walls' top (town-houses.js's far house).
const COURT_PARAPET = TOWN_HOUSE_METRICS.parapet;
// A room on a courtyard house's roof: its far box stands its own low parapet over its walls (town-houses.js).
const ROOM_PARAPET = TOWN_HOUSE_METRICS.roomParapet;
const shareGLSL = p => `${shareStep(p)}.0`;

// A courtyard house's windows on its far wall, as its near build lays them (house-kit-courtyard.js's faceOpenings): bays of
// 2.6 m, small windows low down and larger ones above, its door and shop front in their bays on the front, each window's size,
// screen, bars, shutters and lamp from its rolls (window-dress.js); and a room on its roof as roofRoom builds it, a door and a
// window on its front and perhaps one on either side. Reads `along`, `wy`, `hgt`, `halfW`, `dFace` and the dress.
const courtyardWindowsGLSL = `/* glsl */
        bool room = dLay == 3u;
        float wallTop = hgt - (room ? ${ROOM_PARAPET.toFixed(2)} : ${COURT_PARAPET.toFixed(2)}), sh = wallTop / dN, len = halfW * 2.0;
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
        else if (!dressUnder(dressRoll(dKey, dFace, ir, ik, DRESS_SKIP), ground || dFace > 1 ? ${shareGLSL(0.45)} : ${shareGLSL(0.15)})) {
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
            vec3 glass = vec3(0.028, 0.04, 0.06) * (1.0 - 0.6 * smoothstep(0.3, 1.0, yy / wh));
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
          }
        }`;

/**
 * Procedural facade shader for distant and medium-detail walls: street grime, string courses,
 * corner quoins, antialiased timber-framed upper storeys, doors, recessed windows with glazing bars,
 * shutters, curtains, lit interiors at night, and optional city lamp wash. A wall dressed as its near house (its instance's
 * `vDress`, a flat varying of window-dress.js's `packFarDress`, whose GLSL `WINDOW_DRESS_GLSL` must be declared) lays and
 * dresses its windows as that house builds them: a courtyard house's bays, or a body house's columns with its own skipped
 * windows, door, shop, shutters in its colour, curtains and lamps; an undressed wall (all zeros) keeps a grid of its own.
 *
 * @param {object} options
 * @param {string} options.scale GLSL expression for texture scale.
 * @param {string} options.gain GLSL expression for albedo gain.
 * @param {string} options.base GLSL expression for wall plinth height in metres (an undressed wall's).
 * @param {string} options.windows GLSL expression for window glass weight.
 * @param {string} options.gas GLSL expression for lamp wash strength.
 * @param {string} options.storey GLSL expression for storey height in metres (an undressed wall's).
 * @param {string} options.timber GLSL expression enabling timber-framed upper storeys.
 * @param {string} options.windowW GLSL expression for district window width in metres (0 for fixed grid).
 * @param {string} options.windowH GLSL expression for district window height in metres.
 * @param {boolean | 'uniform'} [options.ruin=false] Omit doors, glazing bars, shutters, and lit interiors (`'uniform'` switches via `${windows} <= 0.0`).
 * @param {boolean | string} [options.lampWall=false] Use local lamp map sampling instead of ambient city wash (boolean or uniform GLSL expression `> 0.5`).
 * @param {boolean} [options.lampWash=true] Emit night lamp wash on the facade.
 * @param {number[][]} [options.drapes] The curtains' cloth, linear (the house palette's `drapes`).
 * @param {number} [options.indoors] The light a curtain takes in a room's shade (the house palette's `indoors`).
 * @returns {string} GLSL snippet for `#include <map_fragment>`.
 */
export function facadeColorGLSL({
  scale,
  gain,
  base,
  windows,
  gas,
  storey,
  timber,
  windowW,
  windowH,
  ruin = false,
  lampWall = false,
  lampWash = true,
  drapes = HOUSE_PALETTE.drapes,
  indoors = HOUSE_PALETTE.indoors,
}) {
  const uniformRuin = ruin === 'uniform';
  const lampExpr =
    typeof lampWall === 'string'
      ? `(${lampWall} > 0.5 ? localLampGlow(cityLight(vCW).r, wy) * (0.5 + gH) : exp(-max(wy, 0.0) * 0.28) * gasHere())`
      : lampWall
        ? 'localLampGlow(cityLight(vCW).r, wy) * (0.5 + gH)'
        : 'exp(-max(wy, 0.0) * 0.28) * gasHere()';
  const lampLine = lampWash ? `\n        if (uNight > 0.0) gGlow = ${lampExpr} * ${gas};` : '';
  const doorFaceExpr = uniformRuin ? '(1.0 - isRuin)' : ruin ? '0.0' : '1.0';
  const hasThresh = uniformRuin ? 'mix(0.3, 0.45, isRuin)' : ruin ? '0.45' : '0.3';
  const muntExpr = uniformRuin
    ? '(1.0 - isRuin) * open * max(step(abs(wc.x), 0.07), step(abs(wc.y + 0.12), 0.06))'
    : ruin
      ? '0.0'
      : 'open * max(step(abs(wc.x), 0.07), step(abs(wc.y + 0.12), 0.06))';
  const ruinOff = uniformRuin ? '(1.0 - isRuin) * ' : ruin ? '0.0 * ' : '';
  // shutters: an undressed wall's on a share of its houses by where they stand; a body house's beside every window of its
  // front and back where it has them, leaves half a window wide (house-kit-openings.js)
  const shutExpr = `${ruinOff}(body ? float(dShut.r >= 0.0 && dFace < 2) * has * step(winW * 0.5 + 0.09, mx) * step(mx, winW + 0.11) * step(abs(wc.y), 1.0)
                                 : step(0.55, fract(vSeed * 3.7)) * has * step(1.24, abs(wc.x)) * step(abs(wc.x), 1.96) * step(abs(wc.y), 1.02))`;
  const winWeight = uniformRuin ? `mix(${windows}, 1.0, isRuin)` : ruin ? '1.0' : windows;
  const litExpr = `${ruinOff}open * (1.0 - munt) * (body ? float(dressUnder(dressRoll(dKey, dFace, ir, ik, DRESS_LIT), dLitStep)) : step(0.7, fract(r * 7.13 + 0.2)))`;
  const cloths = drapes.map(c => glslVec3(c)).join(', ');
  const interiorBlock =
    ruin === true
      ? ''
      : `if (open > 0.0${uniformRuin ? ' && isRuin < 0.5' : ''}) { // each window its own: curtains of dyed cloth drawn to the sides or nearly shut, an inner shutter half closed, and behind a lit one a room
            float r2 = fract(r * 31.7 + 0.13), r3 = fract(r * 5.13 + 0.41), r4 = fract(r * 3.31 + 0.77);
            float cw = mix(0.22, 0.9, r3 * r3), curt = step(0.35, r2) * open * max(step(1.0 - cw, abs(wc.x)), step(0.78, wc.y));
            float ishut = step(0.8, r4) * open * step(wc.x, -0.04) * (1.0 - curt);
            vec3 cloth = r2 < 0.55 ? vec3(0.42, 0.12, 0.09) : r2 < 0.7 ? vec3(0.5, 0.38, 0.17) : r2 < 0.85 ? vec3(0.62, 0.58, 0.5) : vec3(0.16, 0.27, 0.19);
            if (body) { // as the near house hangs them (kitWindow): drawn curtains its width's share in from each side and a valance, or an inner shutter
              float c1 = dressFraction(dressRoll(dKey, dFace, ir, ik, DRESS_CURTAIN)), c2 = dressFraction(dressRoll(dKey, dFace, ir, ik, DRESS_CURTAIN_WIDTH));
              float c3 = dressFraction(dressRoll(dKey, dFace, ir, ik, DRESS_CLOTH)), c4 = dressFraction(dressRoll(dKey, dFace, ir, ik, DRESS_INNER));
              float c5 = dressFraction(dressRoll(dKey, dFace, ir, ik, DRESS_INNER_SIDE));
              vec3 drapes[${drapes.length}] = vec3[](${cloths});
              curt = step(c1, 0.6) * open * max(step(1.0 - 2.0 * (0.16 + 0.22 * c2), abs(wc.x)), step(0.72, wc.y));
              ishut = (1.0 - step(c1, 0.6)) * step(c4, 0.3) * open * step(0.0, wc.x * (c5 < 0.5 ? -1.0 : 1.0));
              cloth = drapes[int(c3 * ${drapes.length}.0)] * ${(indoors / 0.8).toFixed(4)};
            }
            float fold = 0.72 + 0.28 * sin(wc.x * 21.0 + r * 9.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, cloth * fold * 0.8, curt);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.21, 0.14, 0.085) * (0.8 + 0.2 * step(0.5, fract(wc.x * 2.6))), ishut);      // plain boards inside the glass
            if (uNight > 0.0 && gLit > 0.0) {
              gWarm = body ? floor(dressFraction(dressRoll(dKey, dFace, ir, ik, DRESS_WARM)) * 3.0) * 0.5 : floor(fract(r * 13.71) * 3.0) * 0.5;
              gPower = 0.7 + 0.58 * fract(r * 17.71);
              float lx = (fract(r * 71.3) - 0.5) * 1.2, hot = exp(-((wc.x - lx) * (wc.x - lx) * 2.2 + (wc.y - 0.15) * (wc.y - 0.15) * 3.0));
              float furn = step(wc.y, -0.42 + 0.22 * step(0.5, fract((wc.x + r) * 1.7))) * step(0.3, fract(r * 13.1 + floor((wc.x + 1.0) * 1.6) * 0.29));
              gTint = mix(vec3(0.55 + 0.75 * hot) * (1.0 - 0.75 * furn) * (0.75 + 0.25 * smoothstep(-1.0, 1.0, wc.y)), cloth * 1.1 * fold, curt);
            }
            gLit *= 1.0 - ishut; gH += (curt * 0.25 + ishut * 0.4) * gWin;
          }`;
  return `/* glsl */
      vec3 bw = abs(vLN);
      vec2 wuv = bw.y > 0.5 ? vL.xz : (bw.x > 0.5 ? vL.zy : vL.xy);
      // the wall's dressing (window-dress.js): its layout (0 its own grid, 1 a courtyard house's, 2 a body house's), the house's
      // key, floor over the wall's foot, storeys, shutters' colour (r < 0: none), the faces covered whole, and its shares
      uint dY = uint(vDress.y), dZ = uint(vDress.z), dW = uint(vDress.w), dLay = dZ & 3u, dKey = uint(vDress.x);
      bool body = dLay == 2u;
      float dN = float(((dY >> 18u) & 7u) + 1u), dLitStep = float(dW & 127u), dStepA = float((dW >> 7u) & 127u), dStepB = float((dW >> 14u) & 127u);
      vec3 dShut = (dY & 0x3ffffu) == 0u ? vec3(-1.0) : pow(vec3(float(dY & 63u), float((dY >> 6u) & 63u), float((dY >> 12u) & 63u)) / 63.0, vec3(2.0));
      float halfW = bw.x > 0.5 ? vHalf.z : vHalf.x, foot = dLay > 0u ? float((dZ >> 11u) & 255u) * 0.1 : ${base};
      float wy = vL.y - foot, hgt = vHalf.y * 2.0 - foot;
      // a dressed wall's face as its near house numbers it (+z 0, -z 1, +x 2, -x 3), and metres along it as that house counts them
      int dFace = bw.x > 0.5 ? (vLN.x > 0.0 ? 2 : 3) : (vLN.z > 0.0 ? 0 : 1);
      float along = dLay > 0u ? (dFace == 0 ? vL.x : dFace == 1 ? -vL.x : dFace == 2 ? -vL.z : vL.z) : wuv.x;
      float dBlank = float(((dZ >> 7u) >> uint(dFace)) & 1u);
      float storeyH = body ? hgt / dN : ${storey}, winW = body && ${windowW} <= 0.0 ? ${BODY_WINDOW[0]} : ${windowW};
      float winH = body && ${windowW} <= 0.0 ? ${BODY_WINDOW[1]} : ${windowH};
      vec3 tx = texture2D(uTex, (bw.y > 0.5 ? vL.xz : vec2(wuv.x + vSeed, vL.y)) * ${scale}).rgb;
      gH = dot(tx, vec3(0.333));
      diffuseColor.rgb *= tx * ${gain};
      if (bw.y < 0.5) {
        diffuseColor.rgb *= 1.0 - 0.36 * smoothstep(2.4, 0.0, wy);                               // grime rising from the street
        // the window columns: as a near house lays them where the district's windows are known (as many as fit, a window and 1.2 m
        // of wall each, spread evenly over the face), else every 2.5 m from the middle; gx counts them, the frame's posts at its whole numbers
        float cols = max(1.0, floor((halfW * 2.0 - 0.7) / (winW + 1.2))), pitch = winW > 0.0 ? halfW * 2.0 / cols : 2.5;
        float gx = winW > 0.0 ? along / pitch + cols * 0.5 : along / 2.5 + 0.5;
        float framed = ${timber} * step(storeyH, wy) * step(wy, hgt);                           // a timber-framed upper storey
        float court = float(dLay == 1u);                                                           // a courtyard house has neither string courses nor quoins
        float band = step(fract(wy / storeyH), 0.05) * step(1.5, wy) * (1.0 - framed) * (1.0 - court); // string course at each floor
        float edge = halfW - abs(wuv.x);
        float quoin = step(edge, 0.3 + 0.16 * step(0.5, fract(wy / 0.9))) * (1.0 - framed) * (1.0 - court); // corner stones
        diffuseColor.rgb *= 1.0 + band * 0.2 + quoin * 0.14; gH += band * 0.3 + quoin * 0.22;
        if (framed > 0.0) { // posts between the windows and at the corners, a sill, a mid and a head rail to each storey, braces in the end bays
          float fy = mod(wy, storeyH), ax = fwidth(wuv.x) + 1e-4, ay = fwidth(wy) + 1e-4;
          float post = max(beam((0.5 - abs(fract(gx) - 0.5)) * pitch, 0.095, ax), beam(edge, 0.12, ax));
          float rail = max(max(beam(abs(fy - 0.1), 0.085, ay), beam(abs(fy - 0.62), 0.065, ay)), beam(abs(fy - storeyH + 0.1), 0.09, ay));
          vec2 bq = vec2(edge - 0.15, fy - 0.18); float bt = clamp(dot(bq, vec2(0.85, 0.44)) / 0.9161, 0.0, 1.0);
          float brace = beam(length(bq - bt * vec2(0.85, 0.44)), 0.06, max(ax, ay));
          float timber = mix(0.22, max(max(post, rail), brace), smoothstep(0.2, 0.09, max(ax, ay))) * framed;   // finer than a pixel: the frame's share of the wall
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.042, 0.026) * (0.75 + 0.5 * gH), timber); gH += timber * 0.3;
        }
${uniformRuin ? `        float isRuin = step(${windows}, 0.0);\n` : ''}        if (dLay == 1u || dLay == 3u) {${courtyardWindowsGLSL.replace('${winWeight}', winWeight)}
        } else if (halfW > 1.3) {
          vec2 gq = vec2(gx, wy / storeyH); vec2 cell = floor(gq), fq = fract(gq);
          float r = fract(sin(dot(cell + floor(vSeed * 13.0), vec2(12.9898, 78.233))) * 43758.5453);
          int ik = int(cell.x), ir = int(cell.y);
          // a body house's door in its column of the front's ground floor; an undressed wall's in the middle of its long faces
          float kd = mod(float((dZ >> 19u) & 31u), cols), ud = (kd + 0.5 - cols * 0.5) * pitch;
          float isDoorFace = (body ? float(dFace == 0) : step(0.5, bw.z)) * ${doorFaceExpr};
          float dx = body ? abs(along - ud) : abs(wuv.x);
          float door = step(dx, body ? 0.52 : 0.62) * step(wy, 2.3) * step(0.0, wy) * isDoorFace;
          float dframe = step(dx, body ? 0.66 : 0.84) * step(wy, 2.54) * step(0.0, wy) * isDoorFace - door;
          float has;
          if (body) { // a body house's window: none in the door's column or its shop's, on a face covered whole, or where its rolls leave it out
            bool ground = cell.y < 0.5, side = dFace > 1;
            float shopK = kd == cols - 1.0 ? kd - 1.0 : kd + 1.0;
            bool taken = ground && dFace == 0 && (cell.x == kd || (((dZ >> 5u) & 1u) == 1u && cols > 1.0 && cell.x == shopK));
            bool skipped = taken || dBlank > 0.5 || cell.y >= dN || wy < 0.0
              || (side && dressUnder(dressRoll(dKey, dFace, ir, ik, DRESS_SIDE_SKIP), dStepA))
              || (dStepB > 0.0 && dressUnder(dressRoll(dKey, dFace, ir, ik, DRESS_SKIP), dStepB))
              || (ground && ((dZ >> 6u) & 1u) == 1u && dressUnder(dressRoll(dKey, dFace, ir, ik, DRESS_WOOD_SKIP), ${shareGLSL(0.4)}));
            has = skipped ? 0.0 : 1.0;
          } else has = step(${hasThresh}, r) * step(0.2, wy) * step(wy, hgt - 0.5) * step(abs(wuv.x), halfW - 0.6) * (1.0 - step(abs(wuv.x), 1.25) * step(wy, storeyH) * isDoorFace);
          vec2 wc = (fq - vec2(0.5, 0.58)) / vec2(0.2, 0.22);
          if (winW > 0.0) { // a near house's window: its sill 1.05 m over the floor below and 0.88 m over the upper ones
            float ground = step(cell.y, 0.5), wh = min(winH, storeyH - mix(1.45, 1.7, ground)), wb = mix(0.88, 1.05, ground);
            wc = vec2((fq.x - 0.5) * pitch / (winW * 0.5), (fq.y * storeyH - wb - wh * 0.5) / (wh * 0.5));
          }
          float mx = abs(wc.x) * winW * 0.5; // metres from the window's middle
          float open = step(abs(wc.x), 1.0) * step(abs(wc.y), 1.0) * has;
          float frame = step(abs(wc.x), 1.24) * step(abs(wc.y), 1.2) * has - open;                 // stone surround
          float sill = step(abs(wc.x), 1.42) * step(-1.44, wc.y) * step(wc.y, -1.2) * has;
          float munt = ${muntExpr};   // glazing bars
          float shut = ${shutExpr};
          gWin = open * (1.0 - munt) * ${winWeight};
          gLit = ${litExpr}; // a lit window shines across the pane
          vec3 glass = vec3(0.028, 0.04, 0.06) * (1.0 - 0.6 * smoothstep(0.2, 1.0, wc.y));        // darker under the lintel
          diffuseColor.rgb = mix(diffuseColor.rgb, glass, gWin);
          ${interiorBlock}
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.11, 0.08), munt);
          diffuseColor.rgb *= 1.0 + frame * 0.26 + sill * 0.34 + dframe * 0.24;
          vec3 shc = body ? dShut : mix(vec3(0.09, 0.2, 0.18), vec3(0.28, 0.1, 0.08), step(0.5, fract(vSeed * 5.3)));
          diffuseColor.rgb = mix(diffuseColor.rgb, shc * (0.78 + 0.22 * step(0.5, fract(wc.y * 3.0))), shut);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.075, 0.045) * (0.75 + 0.25 * step(0.5, fract(wuv.x * 3.2))), door);
          gH += frame * 0.3 + sill * 0.45 + shut * 0.2 + dframe * 0.3 - (open + door) * 0.5;
        }${lampLine}
      }`;
}

/**
 * Simple sloped roof projection snippet for distant pitched roofs.
 *
 * @param {{ scale: string, gain: string }} options
 * @returns {string} GLSL snippet for `#include <map_fragment>`.
 */
export function roofColorGLSL({ scale, gain }) {
  return `/* glsl */
      vec2 ruv = abs(vLN.y) > 0.15 ? vec2(vL.z + vSeed, abs(vL.x) * 1.3 + vL.y) : vL.xy;
      vec3 tx = texture2D(uTex, ruv * ${scale}).rgb; gH = dot(tx, vec3(0.333));
      diffuseColor.rgb *= tx * ${gain};`;
}

/**
 * Detailed roof-tile snippet: courses aligned down each roof slope regardless of orientation,
 * weathering blotches, relaid tile patches, rainwater dirt streaks, and north-slope lichen.
 *
 * @param {{ scale: string, gain: string }} options
 * @returns {string} GLSL snippet for `#include <map_fragment>`.
 */
export function tileRoofColorGLSL({ scale, gain }) {
  return `/* glsl */
      vec3 tn = normalize(vLN); float ts = length(tn.xz); vec2 td = ts > 0.05 ? tn.xz / ts : vec2(1.0, 0.0);
      vec2 ruv = vec2(dot(vL.xz, vec2(-td.y, td.x)), vL.y / max(ts, 0.25));                      // tile courses follow the slope, whatever way the roof faces
      vec3 tx = texture2D(uTex, ruv * ${scale}).rgb; gH = dot(tx, vec3(0.333));
      float blot = texture2D(uTex, vL.xz * 0.0137).g;
      diffuseColor.rgb *= tx * ${gain} * (0.74 + 0.5 * blot);
      { vec2 pq = vec2(ruv.x * 0.37, ruv.y * 0.55) + vec2(blot * 1.7, floor(ruv.x * 0.37) * 0.37), pc = floor(pq), pf = fract(pq);                 // runs of tiles relaid after a leak: newer and redder, or odd dark ones
        float pr = fract(sin(dot(pc, vec2(41.3, 289.1))) * 43758.5453), pr2 = fract(pr * 17.3);
        float relaid = step(0.8, pr) * step(pf.x, 0.3 + 0.6 * pr2) * step(pf.y, 0.25 + 0.65 * fract(pr * 5.7));
        diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.3, 1.05, 0.88), vec3(0.64, 0.66, 0.7), step(0.5, pr2)), relaid);
        diffuseColor.rgb *= 0.8 + 0.36 * texture2D(uTex, vec2(ruv.x * 0.83, ruv.y * 0.027)).r;                                                    // dirt washed down the slope
        float lich = smoothstep(0.56, 0.8, texture2D(uTex, vL.xz * 0.043 + 0.31).r * (0.84 + 0.3 * max(-tn.z, 0.0)) + 0.12 * (1.0 - blot));       // lichen, thickest on slopes that face north
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.21, 0.22, 0.1) * (0.5 + tx.g), lich * 0.42 * step(0.05, ts)); }`;
}

/**
 * Foliage colour: a leaf card (`vCard.z` 1, its place in the leaf atlas in `vCard.xy`, `leafCardGLSL`) is cut out of the atlas
 * `uLeafCards` (tone, coverage), toned leaf by leaf, and warmed where it faces the sun; solid foliage (`vLeaf` 1) is shaded by the triplanar texture and cut
 * ragged at its grazing rims and between its sprays; bark is shaded by the same texture.
 *
 * @param {{ scale: string }} options
 * @returns {string} GLSL snippet for `#include <map_fragment>`.
 */
export function foliageColorGLSL({ scale }) {
  return `/* glsl */
      if (vCard.z > 0.5) {
        vec2 leafTexel = texture2D(uLeafCards, vCard.xy).rg;
        // the leaves of the card, and the sky between them; a card is written on both faces, so under a material that draws both
        // sides only the face turned to the eye is drawn
        if (leafTexel.g < 0.5 || !gl_FrontFacing) discard;
        float tone = leafTexel.r * 1.275;      // a leaf's own tone, 1 for an average leaf
        gH = 0.5;                              // no relief: the tone jumps at every leaf's edge, and its slopes would scatter the
                                               // card's normals; the card's own bent and cupped normals carry the light
        diffuseColor.rgb *= 0.2 + 1.1 * tone;
        #if NUM_DIR_LIGHTS > 0
          // a leaf turned to the sun is lighter and yellower (its waxy face, and the light through the leaves over it), one
          // turned away cooler and darker, with a soft turn between
          float sunward = smoothstep(-0.35, 0.85, dot(normalize(vNormal), directionalLights[0].direction));
          diffuseColor.rgb *= mix(vec3(0.86, 0.92, 1.0), vec3(1.1, 1.08, 0.84), sunward);
        #endif
      } else {
      vec3 bw = abs(vLN); bw *= bw; bw /= (bw.x + bw.y + bw.z);
      vec3 tp = vL + vSeed;
      vec2 nf = texture2D(uTex, tp.zy * ${scale}).rg * bw.x + texture2D(uTex, tp.xz * ${scale}).rg * bw.y + texture2D(uTex, tp.xy * ${scale}).rg * bw.z;
      float n = nf.x;
      gH = n;
      if (vLeaf > 0.5) {
        float rim = 1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal)));
        float n2 = nf.y;
        if (n < rim * rim * 1.05 - 0.1 || n * 0.6 + n2 * 0.4 < 0.2 + rim * 0.12) discard;      // ragged silhouette, and gaps between the leaf sprays
        diffuseColor.rgb *= 0.42 + n * 0.9 + n2 * 0.35;
      } else diffuseColor.rgb *= 0.62 + n * 0.75;
      }`;
}

/**
 * Horizontal bedding laminae for sedimentary rock faces, fading via `fwidth` before sub-pixel aliasing.
 * Accepts either a fixed number of laminae per metre or a uniform GLSL expression (skipped when `<= 0`).
 *
 * @param {number | string} beds Laminae per metre or GLSL uniform expression.
 * @returns {string} GLSL snippet appended after `triplanarColor`.
 */
export function beddedRockGLSL(beds) {
  const expr = typeof beds === 'string' ? beds : beds.toFixed(2);
  const open = typeof beds === 'string' ? `if (${expr} > 0.0) {` : '{';
  return `
      ${open} // laminae of a bedded rock, o.beds to the metre, wandering a little: on its faces, not on what faces the sky. Each fades
        // as it nears a pixel's height, so a far face is even, not striped
        float ly = vL.y * ${expr} + 1.7 * texture2D(uTex, vec2(vL.x + vL.z, vL.y * 0.2) * 0.031).g;
        float lam = sin(ly * 6.2832) * (1.0 - smoothstep(0.05, 0.18, fwidth(ly))) * (1.0 - smoothstep(0.45, 0.8, abs(vLN.y)));
        diffuseColor.rgb *= 1.0 + 0.07 * lam;
        gH += 0.18 * lam; }`;
}

/**
 * Secondary close-range triplanar grain so large stone and rock faces keep fine detail at walking height.
 * Guarded by `${fineScale} > 0.0` so materials without fine grain share one program with zero extra texture reads.
 *
 * @param {string} fineScale GLSL expression for the fine grain scale.
 * @returns {string} GLSL snippet appended after `triplanarColor`.
 */
export function fineGrainGLSL(fineScale) {
  return `
      if (${fineScale} > 0.0) {
        float fk = 1.0 - smoothstep(6.0, 45.0, length(vViewPosition));
        if (fk > 0.0) {
          vec3 fp = vL * ${fineScale} + 0.37;
          float f = dot(texture2D(uTex, fp.zy).rgb * bw.x + texture2D(uTex, fp.xz).rgb * bw.y + texture2D(uTex, fp.xy).rgb * bw.z, vec3(0.333));
          diffuseColor.rgb *= mix(1.0, 0.6 + 0.8 * f, fk * 0.75);
          gH = mix(gH, 0.35 * gH + 0.9 * f, fk); } }`;
}

/**
 * Procedural moss cushions (tops, ledges, damp north faces, wall feet, and mortar joints) and pale lichen rosettes.
 * Guarded by `${moss} > 0.0` so unmossed surfaces share one program with zero extra texture reads.
 *
 * @param {{ scale: string, moss: string, tagged?: boolean | string }} options
 * @returns {string} GLSL snippet appended after `triplanarColor`.
 */
export function mossAndLichenGLSL({ scale, moss, tagged = false }) {
  const footExpr =
    typeof tagged === 'string'
      ? `${tagged} > 0.5 ? (1.0 - smoothstep(0.1, 1.4, wallHeight)) * step(abs(vLN.y), 0.5) : 0.0`
      : tagged
        ? '(1.0 - smoothstep(0.1, 1.4, wallHeight)) * step(abs(vLN.y), 0.5)'
        : '0.0';
  return `
      if (${moss} > 0.0) { float upf = smoothstep(0.55, 0.95, vLN.y);                                              // what faces the sky;
        float north = smoothstep(0.1, 0.8, -vLN.z) * (1.0 - upf);                               // a face turned from the sun (north is -z);
        float foot = ${footExpr};   // the foot of a wall, wet from the ground or the water
        float damp = max(north * 0.75, foot);                                                    // the faces that stay wet; a top dries between rains and is walked on
        vec3 bj = abs(vLN); vec2 fuv = bj.y > 0.5 ? vL.xz : (bj.x > 0.5 ? vL.zy : vL.xy), juv = fuv * ${scale};
        // the joints and pits: where the stone is darker than round it. The texture's own blur (its coarser levels) takes them away
        // as they near a pixel, so they never turn to stipple
        float joint = clamp(dot(texture2D(uTex, juv, 4.0).rgb - texture2D(uTex, juv, 1.5).rgb, vec3(0.333)) * 7.0, 0.0, 1.0);
        // patches a metre or two across with ragged edges: differences of the texture with itself, so as patchy whatever its brightness
        float mn = 0.5 + 2.2 * (texture2D(uTex, fuv * 0.061 + 0.17).g - texture2D(uTex, fuv * 0.043 + 0.61).r)
                       + 0.5 * (texture2D(uTex, fuv * 0.23 + 0.53).r - texture2D(uTex, fuv * 0.19 + 0.2).g);
        vec3 tint = vec3(1.0);                                                                  // the vertex colour laid on after this: moss and lichen keep their own
        #ifdef USE_COLOR
          tint = max(vColor.rgb, vec3(0.08));
        #endif
        float body = smoothstep(0.04, 0.14, dot(tint, vec3(0.333)));                           // none on iron, soot or a dark opening
        float moss = smoothstep(0.62 - 0.3 * damp, 0.88 - 0.3 * damp, mn) * (0.3 + 0.7 * max(damp, upf * 0.6));   // cushions on tops and ledges, spreading over the damp faces,
        moss = max(moss, joint * smoothstep(0.3, 0.6, mn) * (0.55 + 0.45 * max(damp, upf)));    // lines of it along the joints,
        moss = max(moss, foot * smoothstep(0.2, 0.5, mn + 0.3 * foot)) * body;                  // and a mat of it at the foot
        float lich = smoothstep(0.08, 0.16, texture2D(uTex, fuv * 0.071 + 0.4).b - texture2D(uTex, fuv * 0.113 + 0.7).b) * (1.0 - upf) * (1.0 - foot) * body;   // pale rosettes on the drier faces
        vec3 mossC = mix(vec3(0.08, 0.13, 0.02), vec3(0.17, 0.18, 0.05), smoothstep(0.45, 0.9, mn) * (1.0 - damp));   // deep green where wet, drying olive where not
        diffuseColor.rgb = mix(diffuseColor.rgb, mossC * (0.7 + 0.6 * tx.g) / tint, moss * ${moss});
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.32, 0.22) * (0.85 + 0.3 * tx.r) / tint, lich * ${moss} * 0.5); gH -= moss * ${moss} * 0.2; }`;
}

/**
 * Tagged wall weathering: rain runs, rising damp tide line and salt fringe, ground dust gradient,
 * optional worn limewash patches, and optional city lamp/window bounce at night.
 *
 * @param {object} options
 * @param {boolean | string} [options.wash=false] Include worn limewash patches and sill rain runs (boolean or uniform expression `> 0.5`).
 * @param {string | [number, number, number]} options.dustTint Ground dust tint RGB expression or tuple.
 * @param {boolean} [options.lampWash=true] Sample city lamp map and ambient wash at night.
 * @param {string} [options.gas='uMore.y'] GLSL expression for lamp wash gain.
 * @param {string | null} [options.enabled=null] Optional uniform GLSL expression (`> 0.5`) gating the whole block.
 * @returns {string} GLSL snippet appended after `triplanarColor`.
 */
export function weatheredWallGLSL({ wash = false, dustTint, lampWash = true, gas = 'uMore.y', enabled = null }) {
  const washOpen = typeof wash === 'string' ? `if (${wash} > 0.5) {` : wash ? '{' : null;
  const washBlock = washOpen
    ? `
      ${washOpen} float upr = step(abs(vLN.y), 0.5); vec2 wv = vec2(vL.x + vL.z, vL.y);
        // limewash worn through in patches a metre or two across, ragged as the moss's (differences of the texture with itself),
        // the render under it greyer and darker, with a shadowed lip where the coat stands proud; more of them near the street
        float pw = 0.5 + 2.0 * (texture2D(uTex, wv * 0.083 + 0.21).g - texture2D(uTex, wv * 0.061 + 0.58).r)
                       + 0.45 * (texture2D(uTex, wv * 0.29 + 0.4).r - texture2D(uTex, wv * 0.23 + 0.1).g) + 0.1 * smoothstep(2.4, 0.4, wallHeight);
        float worn = smoothstep(0.6, 0.64, pw) * upr, lip = smoothstep(0.56, 0.6, pw) * (1.0 - smoothstep(0.6, 0.63, pw)) * upr;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.7, 0.66, 0.6) * (0.75 + 0.4 * tx.r), worn * 0.85);
        diffuseColor.rgb *= 1.0 - 0.2 * lip;
        // rain runs from sills and eaves: thin dark lines down the face, a few to a metre, fading out down their length
        // (they fade before a line nears a pixel, so a far wall does not stipple)
        float rn = smoothstep(0.74, 0.88, texture2D(uTex, vec2(wv.x * 1.7, wallHeight * 0.035)).g) * smoothstep(0.0, 0.6, fract(wallHeight / 3.1 + 0.15))
                 * (1.0 - smoothstep(0.02, 0.05, fwidth(wv.x)));
        diffuseColor.rgb *= 1.0 - 0.3 * rn * upr; gH -= 0.15 * worn; }`
    : '';
  const lampBlock = lampWash
    ? `      if (uNight > 0.0) { vec2 lm = cityLight(vL.xz + vLN.xz * 1.6);
        float lampWy = uGasWash > 0.5 ? vWy : wallHeight;                    // a kit the gas does not wash is tagged 1000 m down (kit-frame.js): where the map's lamps are lanterns, they light it all the same
        gGlow = (0.3 * exp(-max(vWy, 0.0) * 0.28) * gasHere() + localLampGlow(lm.r, lampWy)) * (0.5 + gH) * ${gas};      // a faint wash over the gaslit city, and real light where a lamp stands
        gWindow = lm.g * exp(-max(vWy - 0.6, 0.0) * 0.7) * step(abs(vLN.y), 0.5); }                                          // and the foot of a wall takes the warm light of a lit window across the lane`
    : '';
  const body = `
      { float upr = step(abs(vLN.y), 0.5);
        float run = texture2D(uTex, vec2((vL.x + vL.z) * 0.52, vL.y * 0.019)).g;                 // rain runs: narrow across a wall, long down it
        float lip = texture2D(uTex, vec2(vL.x - vL.z, 0.31) * 0.047).r;                          // damp rises from the ground to an uneven tide line, and greens the foot of the wall
        float tl = 0.55 + 0.9 * lip + 0.22 * texture2D(uTex, vec2(vL.x - vL.z, 0.7) * 0.41).g;        // the tide line wanders along the wall
        float damp = (1.0 - smoothstep(tl - 0.16, tl + 0.03, wallHeight)) * upr, salt = (1.0 - smoothstep(0.0, 0.07, abs(wallHeight - tl - 0.02))) * upr;
        diffuseColor.rgb *= (0.84 + 0.32 * texture2D(uTex, vec2(vL.x + vL.z, vL.y) * 0.0193).r) * (1.0 - 0.3 * smoothstep(2.6, 0.0, wallHeight)) * mix(1.0, 0.8 + 0.42 * run, upr);   // weather stains, grime rising from the street
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.4, 0.45, 0.35) * (0.75 + 0.5 * tx.g), damp * 0.85);    // wet and greened below it, mottled
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.6, 0.55), salt * 0.22); }                                           // a pale fringe of salts where it dries
${groundDustGradient({ height: 'wallHeight', dustTint })}${washBlock}${lampBlock}`;
  return enabled ? `\n      if (${enabled} > 0.5) {${body}\n      }` : body;
}

/**
 * Optional city lamp-map and ambient street-lamp wash declarations for architectural surfaces.
 *
 * @param {{ includeCityLight?: boolean }} [options]
 * @returns {string} GLSL uniform and helper declarations.
 */
export function lampWashGLSL({ includeCityLight = false } = {}) {
  return (
    '\nuniform vec4 uLampR; uniform float uGasWash; float gasHere() { vec2 g = (vCW - uLampR.xy) * uLampR.zw; return uGasWash * step(0.0, g.x) * step(g.x, 1.0) * step(0.0, g.y) * step(g.y, 1.0); }' +
    (includeCityLight
      ? `/* glsl */
          vec2 cityLight(vec2 xz) {
            vec2 uv = (xz - uLampR.xy) * uLampR.zw;
            return uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 ? texture2D(uLampMap, uv).rg : vec2(0.0);
          }
          float localLampGlow(float light, float height) {
            return 2.3 * light * exp(-max(height - 2.5, 0.0) * 0.21);
          }`
      : '')
  );
}
