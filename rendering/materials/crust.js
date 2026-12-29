/**
 * Ground that has dried and cracked into plates, as a part of a shader.
 *
 * ```js
 * material.onBeforeCompile = shader => {
 *   shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + crustGLSL); // `crustCracks`
 * };
 * ```
 *
 * @level matter
 * @need a dried lake or mud that has cracked into plates
 * @module
 */

/** Derivative-filtered drying plates. Coordinates count plates and warp is a smooth signed vector. */
export const crustGLSL = /* glsl */ `
      // a cell's number is wrapped before it is hashed: far from the world's middle it ran to tens of thousands, sin() was asked
      // for the sine of millions, and a graphics card that takes sines quickly and roughly (iOS) laid the cells out in fans and rows
      const float CELL_WRAP = 289.0;
      vec2 cellPoint(vec2 cell) { cell = mod(cell, CELL_WRAP); return fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453); }
      // the cells nearest q: x and y the nearest two distances, zw the nearest cell
      vec4 nearestCells(vec2 gridPosition) {
        vec2 cellIndex = floor(gridPosition), cellFraction = fract(gridPosition), nearestCell = cellIndex; float nearestSquared = 9.0, secondSquared = 9.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 cellOffset = vec2(float(i), float(j)), pointOffset = cellOffset + cellPoint(cellIndex + cellOffset) - cellFraction; float distanceSquared = dot(pointOffset, pointOffset);
          if (distanceSquared < nearestSquared) {
            secondSquared = nearestSquared;
            nearestSquared = distanceSquared;
            nearestCell = cellIndex + cellOffset;
          } else if (distanceSquared < secondSquared) {
            secondSquared = distanceSquared;
          }
        }
        return vec4(sqrt(nearestSquared), sqrt(secondSquared), nearestCell);
      }
      // the crust at q (in plates: a plate is about one across), warped by w (-1 to 1, smooth): x its seams, y the plates' curled
      // rims, z the finer seams within a plate. relief is the same three for a height that is turned into a normal by its screen
      // derivatives: those are one to a square of four pixels, and a seam a pixel or two across came out as a row of dashes, so its
      // sides are here never steeper than several pixels wide, and it is the shallower for it
      vec3 crustCracks(vec2 platePosition, vec2 warp, out vec3 relief) {
        platePosition += warp * 0.45;
        vec4 nearestPair = nearestCells(platePosition); float blur = length(fwidth(platePosition)), edge = nearestPair.y - nearestPair.x;
        vec2 own = cellPoint(nearestPair.zw + 7.0);                        // the plate's own numbers: how wide its seams gape, whether it splits
        float gape = mix(0.022, 0.07, own.x);
        float seam = (1.0 - smoothstep(gape * 0.4, gape + blur, edge)) * (1.0 - smoothstep(0.2, 0.6, blur));
        float rim = (1.0 - smoothstep(gape, gape + 0.22, edge)) * (1.0 - seam) * (1.0 - smoothstep(0.3, 0.8, blur));
        vec2 finePosition = platePosition * 2.3 + 3.7; vec4 finePair = nearestCells(finePosition); float sBlur = length(fwidth(finePosition));
        float fine = (1.0 - smoothstep(0.015, 0.045 + sBlur, finePair.y - finePair.x)) * (1.0 - smoothstep(0.15, 0.45, sBlur)) * step(0.45, own.y) * (1.0 - seam);
        float across = gape + 3.0 * blur, acrossFine = 0.045 + 3.0 * sBlur;
        relief = vec3((1.0 - smoothstep(0.0, across, edge)) * gape / across * (1.0 - smoothstep(0.1, 0.3, blur)),
          (1.0 - smoothstep(across, across + 0.22, edge)) * smoothstep(0.0, across, edge) * (1.0 - smoothstep(0.1, 0.4, blur)),
          (1.0 - smoothstep(0.0, acrossFine, finePair.y - finePair.x)) * 0.045 / acrossFine * (1.0 - smoothstep(0.1, 0.3, sBlur)) * step(0.45, own.y) * (1.0 - seam));
        return vec3(seam, rim, fine);
      }`;
