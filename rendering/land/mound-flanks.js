/**
 * The flanks of ground that people have heaped up, as a step of the ground's shader: rubble and packed earth on the steep ground within a
 * town's walls, the sides of a dug ditch and its bank, and the layers of a tel, a mound of towns built one on another: mud brick in
 * courses, the fill of fallen walls, pale ash and a dark burnt floor, each thinning out along the face, with dust washed down over them.
 *
 * It reads `street` (the plan of a town laid out, alpha within its walls), `telK` (how much of the place is a tel), `base` (the ground's
 * colour), `gWN` (its normal), `d2` (its middle grain), `land` (1 on dry ground) and `uLaid` (`LAID_MESH` in `sheet-ground.js`).
 *
 * ```js
 * material.onBeforeCompile = shader => {
 *   shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + MOUND_FLANKS);
 * };
 * ```
 *
 * @level matter
 * @need rubble on the steep sides of a town's mound
 * @module
 */

/** The step's GLSL. It leaves `rubble`, how much of the place is heaped earth, where the land's own rock does not show. */
export const MOUND_FLANKS = `/* glsl */
      float rubble = max(max(smoothstep(0.9, 0.72, gWN.y) * street.a, smoothstep(0.97, 0.84, gWN.y) * telK), uLaid.z > 0.5 ? smoothstep(0.97, 0.8, gWN.y) : 0.0) * land;
      if (rubble > 0.02) {
        vec2 sa = vec2(vWP.x + vWP.z, vWP.y * 1.4), sb = vec2(vWP.x - vWP.z, vWP.y * 1.4);
        float lumps = texture2D(map, sa * 0.29 + 0.13).r * texture2D(map, sb * 0.23 + 0.71).g * 2.0;
        float patches = texture2D(map, (sa + sb.yx * 0.4) * 0.043 + 0.41).b;                 // darker earth and paler spill, some paces across
        vec3 rub = base * vec3(0.96, 0.92, 0.87) * (0.84 + 0.3 * lumps) * (0.86 + 0.28 * patches) * (0.94 + 0.12 * d2.r);
        if (telK > 0.02) {
          const float OCCUPATIONS = 0.75;                                                    // layers to a metre up the face, on average
          const float COURSE = 0.11;                                                         // metres from one course of mud brick to the next
          const float GRAIN_MID = 0.73;                                                      // the grain map reads 0.62 to 0.84 between its tenth and ninetieth parts: grainN spreads that over 0 to 1
#define grainN(p) clamp((texture2D(map, p).r - GRAIN_MID) * 4.0 + 0.5, 0.0, 1.0)
          float along = vWP.x - vWP.z;
          // a reading keyed to a layer's number jumps where the number does: its slope is taken from the distance along the face alone, or at each
          // layer's foot the card read the grain's coarsest level along a line a pixel wide, which lay on a tel as dotted stitching
          vec2 alongD = vec2(dFdx(along), dFdy(along));
#define grainA(p, k) clamp((textureGrad(map, p, vec2(alongD.x * k, 0.0), vec2(alongD.y * k, 0.0)).r - GRAIN_MID) * 4.0 + 0.5, 0.0, 1.0)
          float lv = vWP.y * OCCUPATIONS + (grainN(vWP.xz * 0.0043 + 0.61) - 0.5) * 2.4 + (grainN(sb * 0.027 + 0.19) - 0.5) * 0.9;   // the layers dip and swell along the face
          float li = floor(lv), lf = fract(lv);
          // each layer's foot wanders along the face on its own, some way up into the layer under it: where it climbs to the next
          // layer's foot, the layer between pinches out, so the layers are of every thickness from a sliver to twice the mean
          float footHere = 0.97 * smoothstep(0.3, 0.75, grainA(vec2(along * 0.006 + li * 0.31, li * 0.37 + 0.5), 0.006));
          float footBelow = 0.97 * smoothstep(0.3, 0.75, grainA(vec2(along * 0.006 + (li - 1.0) * 0.31, (li - 1.0) * 0.37 + 0.5), 0.006));
          float footAbove = 0.97 * smoothstep(0.3, 0.75, grainA(vec2(along * 0.006 + (li + 1.0) * 0.31, (li + 1.0) * 0.37 + 0.5), 0.006));
          float under = step(lf, footHere);
          float layerI = li - under, lb = mix(lf - footHere, lf + 1.0 - footBelow, under);   // the layer the point lies in, and how far above its foot
          float top = mix(1.0 + footAbove - lf, footHere - lf, under);                     // and how far below the next layer's foot
          float pick = fract(sin(layerI * 91.37 + 7.1) * 43758.5453);
          float lens = smoothstep(0.05, 0.4, grainA(vec2(along * 0.031, layerI * 0.37 + 0.11), 0.031));            // where along the face a layer thins out into the fill
          float wash = smoothstep(0.45, 0.85, grainN(vec2(along * 0.06, vWP.y * 0.012) + 0.33));            // dust washed down the face in runnels
          if (uLaid.y > 0.5) { pick = 0.0; lens = 1.0; lb = 0.5; top = 0.5; }                    // a wall is mud brick in courses, with no layers
          float bare = (1.0 - 0.55 * wash) * smoothstep(0.97, 0.82, gWN.y), shown = lens * bare;   // a gentle flank is all wash; the layers show where the face is steep
          vec3 brick = base * vec3(1.03, 0.96, 0.85), fill = base * vec3(0.96, 0.92, 0.86), ash = mix(base, vec3(dot(base, vec3(0.3, 0.4, 0.3))), 0.3) * vec3(1.12, 1.06, 0.95), burnt = base * vec3(0.8, 0.74, 0.69);
          vec3 layer = mix(fill, pick < 0.38 ? brick : pick < 0.68 ? fill : pick < 0.86 ? ash : burnt, shown);
          float courses = 1.0 - smoothstep(0.03, 0.12, fwidth(vWP.y / COURSE));            // the courses of a brick layer, gone before two share a pixel
          layer *= 1.0 - 0.09 * courses * step(pick, 0.38) * shown * smoothstep(0.75, 0.95, fract(vWP.y / COURSE));
          // the seam between two layers, and a brick layer's standing out, are measured from the nearer of its foot and its top, so
          // they run smoothly across the line where one layer meets the next: a step there lay in the relief as a jagged dotted line
          float edge = min(lb, top);
          float seam = (1.0 - smoothstep(0.0, 0.05, edge)) * (1.0 - smoothstep(0.02, 0.07, fwidth(lv)));   // gone before it is thinner than a pixel
          layer *= 1.0 - 0.08 * bare * seam;                                                // the shadowed seam between layers
          float sharpL = 1.0 - smoothstep(0.25, 0.6, fwidth(lv));                           // far off, the layers fade to their mean before they are a pixel thin
          float clods = grainN(vec2(along * 0.1, vWP.y * 0.14) + 0.3);                        // clods and fallen courses some paces across, a half on the mean
          vec3 heap = mix(base * vec3(0.98, 0.91, 0.82), layer, sharpL) * (0.86 + 0.28 * lumps) * (0.85 + 0.3 * clods) * (0.96 + 0.08 * wash);   // the runnels' wash a little paler
          rub = mix(rub, heap, telK * (1.0 - street.a));
          gTH += telK * (sharpL * (shown * step(pick, 0.38) * 0.25 * smoothstep(0.0, 0.12, edge) - 0.4 * bare * seam) + (clods - 0.5) * 0.6);   // a brick layer stands out, a seam is cut back
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, rub, rubble);
        gTH += rubble * lumps * 0.6;
      }`;
