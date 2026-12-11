/**
 * Trig-free 2D cell hash (`fract` on irrational scales keeps uniform precision at arbitrary world coordinates without sin() or mod()).
 * `CELL_WRAP` stays declared in GLSL for callers that wrap cell indices before their own hashes.
 */
export const cellPointGLSL = /* glsl */ `
      const float CELL_WRAP = 289.0;
      vec2 cellPoint(vec2 cell) {
        vec3 p3 = fract(vec3(cell.xyx) * vec3(0.1031, 0.1030, 0.0973));
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.xx + p3.yz) * p3.zy);
      }`;

/**
 * Derivative-filtered drying crust plates (`crustCracks(platePosition, warp)`). Coordinates count plates and `warp` is a smooth signed vector.
 */
export const crustGLSL = /* glsl */ `${cellPointGLSL}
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
      // branchless Voronoi border distance (second - nearest) when the cell id itself is not needed
      float nearestEdge(vec2 gridPosition) {
        vec2 cellIndex = floor(gridPosition), cellFraction = fract(gridPosition); float nearestSquared = 9.0, secondSquared = 9.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 cellOffset = vec2(float(i), float(j)), pointOffset = cellOffset + cellPoint(cellIndex + cellOffset) - cellFraction; float d2 = dot(pointOffset, pointOffset);
          float lo = min(nearestSquared, d2);
          secondSquared = min(secondSquared, max(nearestSquared, d2));
          nearestSquared = lo;
        }
        return sqrt(secondSquared) - sqrt(nearestSquared);
      }
      // the crust at q (in plates: a plate is about one across), warped by w (-1 to 1, smooth): x its seams, y the plates' curled
      // rims, z the finer seams within a plate
      vec3 crustCracks(vec2 platePosition, vec2 warp) {
        platePosition += warp * 0.45;
        float blur = length(fwidth(platePosition));
        if (blur >= 0.8) return vec3(0.0);
        vec4 nearestPair = nearestCells(platePosition); float edge = nearestPair.y - nearestPair.x;
        vec2 own = cellPoint(nearestPair.zw + 7.0);                        // the plate's own numbers: how wide its seams gape, whether it splits
        float gape = mix(0.022, 0.07, own.x);
        float seam = (1.0 - smoothstep(gape * 0.4, gape + blur, edge)) * (1.0 - smoothstep(0.2, 0.6, blur));
        float rim = (1.0 - smoothstep(gape, gape + 0.22, edge)) * (1.0 - seam) * (1.0 - smoothstep(0.3, 0.8, blur));
        float fine = 0.0, sBlur = blur * 2.3;
        if (own.y >= 0.45 && seam < 0.999 && sBlur < 0.45) {
          float fineEdge = nearestEdge(platePosition * 2.3 + 3.7);
          fine = (1.0 - smoothstep(0.015, 0.045 + sBlur, fineEdge)) * (1.0 - smoothstep(0.15, 0.45, sBlur)) * (1.0 - seam);
        }
        return vec3(seam, rim, fine);
      }`;
