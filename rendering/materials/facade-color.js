/**
 * The colour of a house's front as GLSL: its plaster, timber or brick, its rows of windows with their frames and shutters, its ground storey
 * and its loft door. It expects what surface-snippets.js's others do.
 *
 * @level part
 * @module
 */
import { HOUSE_PALETTE } from '../../geometry/builder/house-kit-palette.js';
import { DRESS_SHAPE, shareStep } from '../../geometry/towns/window-dress.js';
import { boardedFrontGLSL, groundStoreyGLSL, plankWallGLSL, WOOD_TONE } from './facade-body-dress.js';
import { courtyardWindowsGLSL } from './facade-courtyard.js';
import { PANE } from './facade-glass-material.js';
import { drumWindowsGLSL } from './facade-drum.js';
import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';

// A body house's window where neither its dressing nor its wall's material knows one: the house kit's plain style's, metres.
const BODY_WINDOW = [0.9, 1.35];
// A near window's frame (house-kit-openings.js's kitWindow): its mullion's and transom's width, the transom's height up the light
// as a share of it, and the lightest window that has one; the near window's frame colour, as the plain style's (0x45311f), and
// the board of an inner shutter, that frame dimmed (0.7).
const GLAZING = { bar: 0.045, transom: 0.62, transomOver: 1.2 };
const INNER_BOARD = [0.041, 0.022, 0.009];
// A loading bay's loft door (house-kit-body.js's kitLoft): the opening's dark and its open leaves' weathered oak, linear.
const LOFT = { hole: [0.035, 0.026, 0.018], leaf: [0.1, 0.058, 0.037] };
const shareGLSL = p => `${shareStep(p)}.0`;
/**
 * Procedural facade shader for distant and medium-detail walls: street grime, string courses,
 * corner quoins, antialiased timber-framed upper storeys, doors, recessed windows with glazing bars,
 * shutters, curtains, lit interiors at night, and optional city lamp wash. A wall dressed as its near house (its instance's
 * `vDress`, a flat varying of window-dress.js's `packFarDress`, whose GLSL `WINDOW_DRESS_GLSL` must be declared) lays and
 * dresses its windows as that house builds them: a courtyard house's bays, or a body house's columns with its own skipped
 * windows, door (in the middle, or a loading bay's cart door with a loft door over it), shop, carriage arch, window size,
 * glazing bars, shutters in its colour, curtains (each its cloth's own colour, not the wall's), lamps, round-headed windows, a
 * ground storey of stone or rubble under walls of another material, a wooden house's walls of planks, and a boarded front; a round tower's drum (the dressing's
 * `shape`) lays them round itself where its near build turns them to (facade-drum.js); an undressed wall (all zeros) keeps a
 * grid of its own.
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
  // a body house's glazing as kitWindow lays it: a mullion, and a transom across a tall light (not on a plain, lite, window)
  // (an arched window's under its head's springing, wsq)
  const bodyMunt = `${ruinOff}open * max(beam(mx, ${(GLAZING.bar / 2).toFixed(4)}, fwidth(mx) + 1e-4) * step(wm, wsq),
                       float(wsq > ${GLAZING.transomOver.toFixed(2)} && !plainFace) * beam(abs(wm - wsq * ${GLAZING.transom.toFixed(2)}), ${(GLAZING.bar / 2).toFixed(4)}, fwidth(wm) + 1e-4))`;
  // shutters: an undressed wall's on a share of its houses by where they stand; a body house's beside every window of its
  // front and back where it has them, leaves half a window wide (house-kit-openings.js)
  const shutExpr = `${ruinOff}(body ? float(dShut.r >= 0.0 && dFace < 2) * has * step(winW * 0.5 + 0.09, mx) * step(mx, winW + 0.11) * step(abs(wc.y), 1.0)
                                 : step(0.55, fract(vSeed * 3.7)) * has * step(1.24, abs(wc.x)) * step(abs(wc.x), 1.96) * step(abs(wc.y), 1.02))`;
  const winWeight = uniformRuin ? `mix(${windows}, 1.0, isRuin)` : ruin ? '1.0' : windows;
  const litExpr = `${ruinOff}open * (1.0 - munt) * (body ? max(drumLit, float(dressUnder(dressRoll(dKey, dFace, ir, ik, DRESS_LIT), dLitStep))) : step(0.7, fract(r * 7.13 + 0.2)))`;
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
              float hung = plainFace || winW <= 0.5 ? 0.0 : 1.0; // a plain (lite) window and a narrow one hang nothing
              curt = hung * step(c1, 0.6) * open * step(wm, wsq) * max(step(1.0 - 2.0 * (0.16 + 0.22 * c2), abs(wc.x)), step(wsq * 0.86, wm));
              ishut = hung * (1.0 - step(c1, 0.6)) * step(c4, 0.3) * open * step(wm, wsq) * step(0.0, wc.x * (c5 < 0.5 ? -1.0 : 1.0));
              cloth = drapes[int(c3 * ${drapes.length}.0)] * ${(indoors / 0.8).toFixed(4)};
            }
            // a drawn curtain's folds: a body house's average the near cloth's (the mean light of the house palette's folds)
            float fold = body ? 0.81 + 0.19 * sin(wc.x * 21.0 + r * 9.0) : 0.72 + 0.28 * sin(wc.x * 21.0 + r * 9.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, cloth * fold * 0.8 * (body ? own : vec3(1.0)), curt);
            vec3 board = body ? ${glslVec3(INNER_BOARD)} * own : vec3(0.21, 0.14, 0.085);
            diffuseColor.rgb = mix(diffuseColor.rgb, board * (0.8 + 0.2 * step(0.5, fract(wc.x * 2.6))), ishut);      // plain boards inside the glass
            if (uNight > 0.0 && gLit > 0.0) {
              gWarm = body ? max(drumWarm, floor(dressFraction(dressRoll(dKey, dFace, ir, ik, DRESS_WARM)) * 3.0) * 0.5) : floor(fract(r * 13.71) * 3.0) * 0.5;
              gPower = 0.7 + 0.58 * fract(r * 17.71);
              float lx = (fract(r * 71.3) - 0.5) * 1.2, hot = exp(-((wc.x - lx) * (wc.x - lx) * 2.2 + (wc.y - 0.15) * (wc.y - 0.15) * 3.0));
              float furn = step(wc.y, -0.42 + 0.22 * step(0.5, fract((wc.x + r) * 1.7))) * step(0.3, fract(r * 13.1 + floor((wc.x + 1.0) * 1.6) * 0.29));
              // a curtain glows with the room behind it; a body house's does not (its near cloth takes no light from the room: dark
              // against the lit gap between, as kitWindow's curtains stand at night)
              gTint = mix(vec3(0.55 + 0.75 * hot) * (1.0 - 0.75 * furn) * (0.75 + 0.25 * smoothstep(-1.0, 1.0, wc.y)), cloth * fold * (body ? 0.02 : 1.1), curt);
            }
            gLit *= 1.0 - ishut; gH += (curt * 0.25 + ishut * 0.4) * gWin; gGlass *= (1.0 - curt) * (1.0 - ishut);
          }`;
  return `/* glsl */
      vec3 bw = abs(vLN);
      vec2 wuv = bw.y > 0.5 ? vL.xz : (bw.x > 0.5 ? vL.zy : vL.xy);
      // the wall's dressing (window-dress.js): its layout (0 its own grid, 1 a courtyard house's, 2 a body house's), the house's
      // key, floor over the wall's foot, storeys, shutters' colour (r < 0: none), the faces covered whole, and its shares
      uint dY = uint(vDress.y), dZ = uint(vDress.z), dW = uint(vDress.w), dLay = dZ & 3u, dKey = uint(vDress.x);
      bool body = dLay == 2u, drum = body && ((dY >> 21u) & 7u) == ${DRESS_SHAPE.drum}u; // a round tower's drum (facade-drum.js)
      float dSide = float((dW >> 21u) & 1u); // a face beside the front, read as the front (facade-courtyard.js)
      float dN = float(((dY >> 18u) & 7u) + 1u), dLitStep = float(dW & 127u), dStepA = float((dW >> 7u) & 127u), dStepB = float((dW >> 14u) & 127u);
      vec3 dShut = (dY & 0x3ffffu) == 0u ? vec3(-1.0) : pow(vec3(float(dY & 63u), float((dY >> 6u) & 63u), float((dY >> 12u) & 63u)) / 63.0, vec3(2.0));
      float halfW = bw.x > 0.5 ? vHalf.z : vHalf.x, foot = dLay > 0u ? float((dZ >> 11u) & 255u) * 0.1 : ${base};
      float wy = vL.y - foot, hgt = vHalf.y * 2.0 - foot;
      // a dressed wall's face as its near house numbers it (+z 0, -z 1, +x 2, -x 3), and metres along it as that house counts them
      int dFace = bw.x > 0.5 ? (vLN.x > 0.0 ? 2 : 3) : (vLN.z > 0.0 ? 0 : 1);
      float along = dLay > 0u ? (dFace == 0 ? vL.x : dFace == 1 ? -vL.x : dFace == 2 ? -vL.z : vL.z) : wuv.x;
      float dBlank = float(((dZ >> 7u) >> uint(dFace)) & 1u);
      // a body house's windows' size (cm) and its front's openings: a door in the middle, a loading bay, a carriage arch, plain
      // (lite) windows on its back and sides
      uint dF = uint(vDressFront);
      bool dCenter = ((dF >> 16u) & 1u) == 1u, dBay = ((dF >> 17u) & 1u) == 1u, dArch = ((dF >> 18u) & 1u) == 1u, dLite = ((dF >> 19u) & 1u) == 1u;
      // and its windows' round heads, its ground storey's material and its boarded front
      bool dArched = ((dF >> 20u) & 1u) == 1u, dBoarded = ((dF >> 23u) & 1u) == 1u;
      uint dFoot = (dF >> 21u) & 3u;
      vec2 dWin = vec2(float(dF & 255u), float((dF >> 8u) & 255u)) * 0.01;
      vec2 win = dWin.x > 0.0 ? dWin : ${windowW} > 0.0 ? vec2(${windowW}, ${windowH}) : vec2(${glslFloat(BODY_WINDOW[0])}, ${glslFloat(BODY_WINDOW[1])});
      float storeyH = body ? hgt / dN : ${storey}, winW = body ? win.x : ${windowW}, winH = body ? win.y : ${windowH};
      bool plainFace = body && dLite && dFace > 0;
      // a colour of the house's own (its cloth, shutters, boards): the instance's colour, the wall's, tints all the facade after
      // this, so such a colour is given over it to come out as itself
      vec3 own = vec3(1.0);
#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
      own = 1.0 / max(vColor.rgb, vec3(0.02));
#endif
      vec3 tx = texture2D(uTex, (bw.y > 0.5 ? vL.xz : vec2(wuv.x + vSeed, vL.y)) * ${scale}).rgb;
      gH = dot(tx, vec3(0.333));
      diffuseColor.rgb *= tx * ${gain};
      if (bw.y < 0.5) {
        diffuseColor.rgb *= 1.0 - 0.36 * smoothstep(2.4, 0.0, wy);                               // grime rising from the street
${plankWallGLSL(gain)}
${groundStoreyGLSL}
        // the window columns: as a near house lays them where the district's windows are known (as many as fit, a window and 1.2 m
        // of wall each, spread evenly over the face), else every 2.5 m from the middle; gx counts them, the frame's posts at its whole numbers
        float cols = max(1.0, floor((halfW * 2.0 - 0.7) / (winW + 1.2)));
        if (body && dCenter && dFace == 0 && mod(cols, 2.0) < 0.5) cols -= 1.0;                 // a door in the middle wants a middle column
        float pitch = winW > 0.0 ? halfW * 2.0 / cols : 2.5;
        float gx = winW > 0.0 ? along / pitch + cols * 0.5 : along / 2.5 + 0.5;
        float framed = ${timber} * step(storeyH, wy) * step(wy, hgt) * (1.0 - float(drum));                           // a timber-framed upper storey
        float court = float(dLay == 1u);                                                           // a courtyard house has neither string courses nor quoins
        float bandLine = drum ? step(abs(fract(wy / storeyH + 0.5) - 0.5) * storeyH, 0.1) : step(fract(wy / storeyH), 0.05); // a drum's band lies astride the floor line, as its near build's ring does
        float band = bandLine * step(1.5, wy) * (1.0 - framed) * (1.0 - court); // string course at each floor
        float edge = halfW - abs(wuv.x);
        float quoin = step(edge, 0.3 + 0.16 * step(0.5, fract(wy / 0.9))) * (1.0 - framed) * (1.0 - court) * (1.0 - float(drum)); // corner stones (a drum has none)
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
        } else if (halfW > 1.3 || drum) {
          float drumLit = 0.0, drumWarm = 0.0; // a drum's window and its lamplight (facade-drum.js)
          vec2 gq = vec2(gx, wy / storeyH); vec2 cell = floor(gq), fq = fract(gq);
          float r = fract(sin(dot(cell + floor(vSeed * 13.0), vec2(12.9898, 78.233))) * 43758.5453);
          int ik = int(cell.x), ir = int(cell.y);
          // a body house's door in its column of the front's ground floor (the middle one, or its own), a loading bay's cart door
          // two columns wide; an undressed wall's in the middle of its long faces
          float kd = body && dCenter ? floor((cols - 1.0) * 0.5) : mod(float((dZ >> 19u) & 31u), cols), ud = (kd + 0.5 - cols * 0.5) * pitch;
          float isDoorFace = (body ? float(dFace == 0 && ((dZ >> 2u) & 7u) == 0u) : step(0.5, bw.z)) * ${doorFaceExpr};
          float dx = body ? abs(along - ud) : abs(wuv.x);
          float doorW = body ? (dBay ? min(3.2, pitch * 2.0 - 1.3) * 0.5 : 0.52) : 0.62, doorH = body && dBay ? min(3.0, storeyH - 0.4) : 2.3;
          float door = step(dx, doorW) * step(wy, doorH) * step(0.0, wy) * isDoorFace;
          float dframe = step(dx, doorW + (body ? 0.14 : 0.22)) * step(wy, doorH + 0.24) * step(0.0, wy) * isDoorFace - door;
          bool loft = false;
          float has;
          if (body) { // a body house's window: none in the door's column or its shop's, on a face covered whole, or where its rolls leave it out
            bool ground = cell.y < 0.5, side = dFace > 1;
            float shopK = kd == cols - 1.0 ? kd - 1.0 : kd + 1.0;
            bool taken = ground && dFace == 0 && (cell.x == kd || (dBay && abs(cell.x - kd) == 1.0) || (((dZ >> 5u) & 1u) == 1u && cols > 1.0 && cell.x == shopK));
            loft = dBay && dFace == 0 && cell.x == kd && cell.y == dN - 1.0 && !ground;           // the loading bay's loft door under the eaves
            bool skipped = taken || loft || (dArch && ground && dFace < 2) || dBlank > 0.5 || cell.y >= dN || wy < 0.0
              || (side && dressUnder(dressRoll(dKey, dFace, ir, ik, DRESS_SIDE_SKIP), dStepA))
              || (dStepB > 0.0 && dressUnder(dressRoll(dKey, dFace, ir, ik, DRESS_SKIP), dStepB))
              || (ground && ((dZ >> 6u) & 1u) == 1u && dressUnder(dressRoll(dKey, dFace, ir, ik, DRESS_WOOD_SKIP), ${shareGLSL(0.4)}));
            has = skipped ? 0.0 : 1.0;
          } else has = step(${hasThresh}, r) * step(0.2, wy) * step(wy, hgt - 0.5) * step(abs(wuv.x), halfW - 0.6) * (1.0 - step(abs(wuv.x), 1.25) * step(wy, storeyH) * isDoorFace);
          vec2 wc = (fq - vec2(0.5, 0.58)) / vec2(0.2, 0.22);
          float wh = 0.0;
          if (winW > 0.0) { // a near house's window: its sill 1.05 m over the floor below and 0.88 m over the upper ones
            float ground = step(cell.y, 0.5), wb = mix(0.88, 1.05, ground);
            wh = min(winH, storeyH - mix(1.45, 1.7, ground));
            wc = vec2((fq.x - 0.5) * pitch / (winW * 0.5), (fq.y * storeyH - wb - wh * 0.5) / (wh * 0.5));
          }
${drumWindowsGLSL}
          float mx = abs(wc.x) * winW * 0.5, wm = (wc.y + 1.0) * 0.5 * wh; // metres from the window's middle, and up from its sill
          // an arched window (kitWindow): a half-round head as wide as the window over its square lights, where they keep half a
          // metre under it; wsq, the square lights' height, under its springing
          float headR = body && dArched && wh - winW * 0.5 >= 0.5 ? winW * 0.5 : 0.0, wsq = wh - headR;
          bool inHead = headR > 0.0 && wm > wsq;
          float fromSpring = length(vec2(mx, wm - wsq));
          float open = step(abs(wc.x), 1.0) * step(abs(wc.y), 1.0) * has * (inHead ? step(fromSpring, headR) : 1.0);
          float frame = (inHead ? step(fromSpring, headR * 1.24) : step(abs(wc.x), 1.24) * step(abs(wc.y), 1.2)) * has - open; // stone surround
          float sill = step(abs(wc.x), 1.42) * step(-1.44, wc.y) * step(wc.y, -1.2) * has;
          float munt = body ? ${bodyMunt} : ${muntExpr};   // glazing bars
          float shut = ${shutExpr};
          gWin = open * (1.0 - munt) * ${winWeight}; gGlass = gWin;                              // and how much of it is bare pane
          gLit = ${litExpr}; // a lit window shines across the pane
          vec3 glass = ${glslVec3(PANE.colour)}; // the kit glass's colour by diffuse light; its mirror of the sky is added to it
          diffuseColor.rgb = mix(diffuseColor.rgb, glass, gWin);
          ${interiorBlock}
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.11, 0.08), munt);
          diffuseColor.rgb *= 1.0 + frame * 0.26 + sill * 0.34 + dframe * 0.24;
          vec3 shc = body ? dShut * own * ${glslVec3(WOOD_TONE)} : mix(vec3(0.09, 0.2, 0.18), vec3(0.28, 0.1, 0.08), step(0.5, fract(vSeed * 5.3)));
          diffuseColor.rgb = mix(diffuseColor.rgb, shc * (0.78 + 0.22 * step(0.5, fract(wc.y * 3.0))), shut); gGlass *= 1.0 - shut;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.075, 0.045) * (0.75 + 0.25 * step(0.5, fract(wuv.x * 3.2))), door);
          gH += frame * 0.3 + sill * 0.45 + shut * 0.2 + dframe * 0.3 - (open + door) * 0.5;
${boardedFrontGLSL}
          if (loft) { // its opening and the two leaves standing open beside it (kitLoft)
            float lw = min(1.8, pitch - 0.5), lh = min(1.9, storeyH - 0.6), lx = abs(fq.x - 0.5) * pitch, ly = fq.y * storeyH - 0.2;
            float hole = step(lx, lw * 0.5) * step(0.0, ly) * step(ly, lh), leaf = step(lw * 0.5, lx) * step(lx, lw * 0.98) * step(0.04, ly) * step(ly, lh - 0.06);
            diffuseColor.rgb = mix(diffuseColor.rgb, ${glslVec3(LOFT.hole)} * own, hole);
            diffuseColor.rgb = mix(diffuseColor.rgb, ${glslVec3(LOFT.leaf)} * own, leaf);
            gH += leaf * 0.25 - hole * 0.5;
          }
          if (body && dArch && dFace < 2) { // a carriage arch through the ground floor, front to back (kitBody): the passage's shade, and dressed stones round it
            float ar = min(2.9, halfW * 2.0 - 2.3) * 0.5, asp = min(storeyH - 0.3, ar + 1.55) - ar;
            float arr = length(vec2(along, max(wy - asp, 0.0))), inside = step(0.0, wy) * step(arr, ar);
            float stones = (1.0 - inside) * step(0.0, wy) * step(arr, ar + mix(0.4, 0.36, step(asp, wy)));
            diffuseColor.rgb *= mix(1.0, 0.26, inside) * (1.0 + 0.12 * stones);
            gH += stones * 0.3 - inside * 0.5;
          }
        }${lampLine}
      }`;
}
