/**
 * The ground at the edge of the water: loose stones, and the shore of a lake or any still water. The sea's beach, with its swell and
 * swash, is in sea-shaders.js.
 *
 * ```js
 * const glsl = lakeShore({ level: '4.0' }); // a step of the ground's fragment shader
 * ```
 *
 * @level matter
 * @need stones and wet earth at the edge of a lake
 * @module
 */

import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';

/**
 * Loose rounded stones on a jittered lattice. Needs `seaHash` (`FOAM_GLSL`). `shoreStones(p, cell, share)`: at the place `p` in
 * metres, stones about a `cell` apart lying on `share` of the places, 0 to 1. Gives how domed the stone is there (0 beside one),
 * its own number from 0 to 1 for its tone, and how far it covers the ground; `stoneSide` is left holding which way the stone's
 * side faces there, longer toward its edge, to turn the ground's normal by.
 */
export const STONES_GLSL = `/* glsl */
      vec2 stoneSide = vec2(0.0);
      vec3 shoreStones(vec2 p, float cell, float share) {
        vec2 q = p / cell, base = floor(q); vec3 stone = vec3(0.0); stoneSide = vec2(0.0);
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 place = base + vec2(float(i), float(j));
          if (seaHash(place + 37.0) > share) continue;
          float own = seaHash(place), other = seaHash(place + 11.0), turn = own * 6.2831853;
          vec2 off = place + 0.5 + 0.62 * (vec2(other, fract(own * 91.7)) - 0.5) - q, side = -off;
          off = vec2(off.x * cos(turn) + off.y * sin(turn), off.y * cos(turn) - off.x * sin(turn));
          off.y *= 1.05 + 0.75 * fract(own * 7.3);                                     // longer one way than the other
          float size = mix(0.24, 0.6, fract(own * 13.1)), dome = 1.0 - dot(off, off) / (size * size);
          if (dome > stone.x) { stone = vec3(dome, own, smoothstep(0.0, 0.3, dome)); stoneSide = side / size; }
        }
        return stone;
      }`;

/**
 * The sea beach's stones and weed, inside `SHORE_GLSL` (sea-shaders.js) once its sand's `dry` colour, `sq`, `px`, `rise` and
 * `exposed` are known and before the swash wets them: shingle in stretches of the beach, washed clean and thickest low down, and
 * heaps of weed thrown up in the bays between.
 */
export const SEA_SHINGLE = `/* glsl */
        float bay = seaNoise(sq * 0.019 + 21.0), shingle = smoothstep(0.46, 0.7, 0.72 * bay + 0.28 * seaNoise(sq * 0.16)) * smoothstep(0.95, 0.5, rise);
        if (shingle > 0.0) {
          float grey = dot(dry, vec3(0.3, 0.55, 0.15)), pebbly = 1.0 - smoothstep(0.014, 0.05, px);
          vec3 lay = pebbly > 0.0 ? shoreStones(sq, 0.1, 0.92 * shingle) : vec3(0.0);
          vec3 washed = mix(vec3(grey), dry, 0.45);
          vec3 stoneTone = washed * (0.3 + 0.62 * lay.y) * (0.6 + 0.4 * smoothstep(0.0, 0.5, lay.x)) * mix(vec3(1.05, 1.0, 0.93), vec3(0.93, 1.0, 1.07), fract(lay.y * 5.7));
          // the stones' mean, once they are finer than a pixel
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(washed * 0.58, dry * 0.5, pebbly), shingle * 0.85);
          diffuseColor.rgb = mix(diffuseColor.rgb, stoneTone, lay.z * pebbly);
          shoreLean = vec3(stoneSide.x, 0.0, stoneSide.y) * (0.75 * lay.z * pebbly);
        }
        float thrown = (rise - 0.5 * exposed) / 0.09, heaped = (1.0 - bay) * exposed * exp(-thrown * thrown);
        float weedHere = smoothstep(0.2, 0.32, heaped * (0.55 + 0.9 * seaNoise(sq * 0.8 + 5.0) * seaNoise(sq * 3.1)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.07, 0.03) * (0.6 + 0.9 * seaNoise(sq * 9.0)), weedHere * 0.85 * (1.0 - smoothstep(0.04, 0.2, px)));`;

/**
 * The foot of a cliff in the sea, after `SHORE_GLSL`'s beach: rock black and wet as high as the waves throw their spray, weed on
 * what the swell covers and uncovers, and a pale crust of barnacles in patches over it. It raises `shoreDamp`.
 */
export const SEA_CLIFF_FOOT = `/* glsl */
      if (uShore > 0.5 && rise < 5.0 && rise > -3.0 && gWN.y < 0.9 && SHORE_AT_SEA) {
        vec2 sq = vWP.xz - uLandR.xy; float px = length(fwidth(vWP)), sheer = smoothstep(0.9, 0.74, gWN.y), open = SHORE_EXPOSED;
        vec2 face = vec2(abs(gWN.x) > abs(gWN.z) ? sq.y : sq.x, rise * 1.6);            // a place on the face, along it and up it
        float mark = rise + 0.9 * (seaNoise(sq * 0.17 + 3.0) - 0.5) + 0.7 * (seaNoise(face * 0.7) - 0.5), top = 1.3 + 2.1 * open;
        float damp = (1.0 - smoothstep(top * 0.45, top, mark)) * sheer, weedy = (1.0 - smoothstep(0.2, 0.75, mark)) * sheer;
        float crust = smoothstep(0.35, 0.6, mark) * (1.0 - smoothstep(0.9, 1.5, mark)) * sheer * smoothstep(0.5, 0.75, seaNoise(face * 1.7 + 8.0));
        float flecks = mix(0.6, smoothstep(0.3, 0.8, seaNoise(face * 14.0)) * 1.3, 1.0 - smoothstep(0.03, 0.1, px));
        diffuseColor.rgb *= 1.0 - 0.5 * damp;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.32, 0.28), crust * 0.45 * flecks);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.062, 0.066, 0.026) * (0.6 + 0.9 * seaNoise(face * vec2(5.0, 1.6))), weedy * 0.8);
        shoreDamp = max(shoreDamp, damp * 0.8);
      }`;

/**
 * The colours of a still water's shore. Linear RGB.
 * @typedef {object} LakeShorePalette
 * @property {number[]} mud - Bare earth in the sheltered stretches.
 * @property {number[]} sand - Bare sand and grit in the open ones.
 * @property {number[]} stone - The stones' middle tone.
 * @property {number[]} weed - The weed and slime on what lies under water, and on stones at its edge.
 * @property {number[]} wrack - Dead reed and leaves left at the water's highest reach.
 */
/** The default {@link LakeShorePalette}: a cool upland lake. */
export const LAKE_SHORE = Object.freeze({
  mud: [0.165, 0.13, 0.087],
  sand: [0.3, 0.25, 0.175],
  stone: [0.25, 0.238, 0.21],
  weed: [0.07, 0.078, 0.032],
  wrack: [0.1, 0.072, 0.043],
});

/**
 * The shore of a still water, in the ground's shader after its colour and relief are worked out. The turf stops short of the
 * water at a strand of bare ground that is wider and narrower along the shore, muddy in some stretches and stony in others. Little
 * waves lap up it with a thread of foam at their front; what they reach lies dark and wet, with dead reed in a broken line at the
 * highest of it. Under water the stones go on, browner and greener with weed the deeper they lie, under a moving net of light.
 *
 * It reads `vWP` (world position), `vd` (metres from the eye), `gTH` (the ground's relief height) and `diffuseColor`, the last two
 * of which it changes, `uTime` and `uNight`, and the functions of `FOAM_GLSL` and {@link STONES_GLSL}. It declares `shoreGloss` (a
 * film of water) and `shoreDamp` (wet), 0 to 1, for the roughness that follows, and `shoreLean`, to be added to the ground's
 * world normal: the stones' sides.
 * @param {object} options
 * @param {number} options.level - The still water's height in metres.
 * @param {Partial<LakeShorePalette>} [options.palette] - Changes to {@link LAKE_SHORE}.
 * @param {string} [options.open='1.0'] - GLSL for how far a place is a shore, 0 where a quay or a river's mouth stands instead.
 * @param {number} [options.reach=420] - Metres from the eye beyond which only the strand's own colour is worth drawing.
 * @returns {string}
 */
export const lakeShore = ({ level, palette = {}, open = '1.0', reach = 420 }) => {
  const { mud, sand, stone, weed, wrack } = { ...LAKE_SHORE, ...palette };
  return `/* glsl */
      float shoreGloss = 0.0, shoreDamp = 0.0; vec3 shoreLean = vec3(0.0);
      {
        float rise = vWP.y - ${glslFloat(level)};                  // metres above the still water
        if (rise < 1.0 && rise > -2.9) {
          vec2 sq = vWP.xz; float px = length(fwidth(sq)), rx = fwidth(rise) + 0.004;
          float broad = seaNoise(sq * 0.037 + 4.0), bend = seaNoise(sq * 0.19), fine = seaNoise(sq * 0.9 + 2.0);
          float top = 0.17 + 0.75 * broad * broad + 0.3 * (bend - 0.5) + 0.2 * (fine - 0.5) + 0.16 * (gTH - 0.5);   // where the turf begins
          float strand = (1.0 - smoothstep(top - 0.06 - rx, top + 0.05 + rx, rise)) * (${open});
          if (strand > 0.003) {
            float stony = smoothstep(0.38, 0.66, seaNoise(sq * 0.023 + 9.0) + 0.5 * (bend - 0.5));
            float grain = 0.62 + 0.8 * gTH;                                                            // the ground's own grain goes on
            vec3 bare = mix(mix(${glslVec3(mud)}, ${glslVec3(sand)}, smoothstep(0.3, 0.75, 0.6 * broad + 0.4 * fine)), ${glslVec3(stone)}, 0.55 * stony) * grain;
            float under = smoothstep(0.02, -0.25, rise), deep = smoothstep(-0.3, -2.4, rise);
            float weedy = under * smoothstep(0.35, 0.7, 0.6 * fine + 0.4 * bend + 0.35 * deep);
            // stones: cobbles strewn wide, and pebbles close to the eye, thickest in the stony stretches and near the waterline
            float strewn = mix(0.12, 0.85, stony) * smoothstep(top + 0.05, top * 0.4, rise);
            vec3 lay = vec3(0.0); float seen = 0.0; vec2 side = vec2(0.0);
            float cobbleSeen = 1.0 - smoothstep(0.05, 0.16, px), pebbleSeen = 1.0 - smoothstep(0.012, 0.04, px);
            if (cobbleSeen > 0.0) { lay = shoreStones(sq, 0.31, strewn * 0.4); seen = lay.z * cobbleSeen; side = stoneSide; }
            if (pebbleSeen > 0.0 && lay.z < 0.9) {
              vec3 pebble = shoreStones(sq + 3.7, 0.115, strewn);
              float small = pebble.z * pebbleSeen * (1.0 - lay.z);
              if (small > seen) { lay = pebble; seen = small; side = stoneSide; }
            }
            vec3 stoneTone = ${glslVec3(stone)} * (0.55 + 0.95 * lay.y) * mix(vec3(1.06, 1.0, 0.9), vec3(0.93, 0.99, 1.08), fract(lay.y * 5.7));
            bare = mix(bare * (1.0 - 0.45 * strewn * (1.0 - seen) * pebbleSeen), stoneTone * (0.66 + 0.44 * smoothstep(0.0, 0.55, lay.x)), seen);
            bare = mix(bare, ${glslVec3(weed)} * (0.6 + 0.9 * grain), weedy * (0.55 + 0.35 * deep));
            // little waves run up and slip back, out of step along the shore; the ground they reach stays wet
            float lift = 0.5 + 0.5 * sin(uTime * 1.25 + sq.x * 0.29 + sq.y * 0.21 + 2.0 * bend);
            float front = 0.012 + 0.05 * lift * lift + 0.02 * (fine - 0.5), high = 0.1 + 0.07 * bend + 0.05 * (fine - 0.5);
            float film = 1.0 - smoothstep(front - rx, front + rx, rise), wet = 1.0 - smoothstep(high - 0.05, high + 0.03 + rx, rise);
            bare *= 1.0 - (0.34 * wet + 0.08 * film) * (1.0 - 0.75 * under);
            float nearby = 1.0 - smoothstep(0.03, 0.1, px);
            if (nearby > 0.0) {
              float lace = seaLace(sq * 2.3, uTime, px * 2.3);
              float thread = smoothstep(front - 0.02 - rx, front - 0.004, rise) * film * smoothstep(0.25, 0.7, lace + 0.45 * bend);
              bare = mix(bare, vec3(0.62, 0.63, 0.6), 0.6 * thread * nearby);
              float line = exp(-abs(rise - high - 0.03) / (0.018 + rx)) * smoothstep(0.42, 0.7, bend) * smoothstep(0.5, 0.72, seaNoise(sq * vec2(7.0, 5.0)));
              bare = mix(bare, ${glslVec3(wrack)} * grain, 0.85 * line * nearby);
              vec2 cq = sq * 1.3;                                                                       // light gathered by the ripples
              float net = 1.0 - smoothstep(0.0, 0.34, abs(sin(cq.x + sin(cq.y * 1.3 + uTime * 0.9)) + sin(cq.y * 1.1 + sin(cq.x * 0.8 - uTime * 0.7))));
              bare *= 1.0 + 0.4 * net * nearby * smoothstep(-0.03, -0.25, rise) * smoothstep(-1.8, -0.6, rise) * (1.0 - uNight);
            }
            float shown = 1.0 - 0.45 * smoothstep(${glslFloat(reach * 0.5)}, ${glslFloat(reach)}, vd);
            diffuseColor.rgb = mix(diffuseColor.rgb, bare, strand * shown);
            gTH = mix(gTH * (1.0 - 0.6 * film * strand), 0.5, seen * strand);
            shoreLean = vec3(side.x, 0.0, side.y) * (0.5 * seen * strand);
            shoreGloss = film * strand * (1.0 - under);
            shoreDamp = wet * strand * (1.0 - under);
          }
        }
      }`;
};
