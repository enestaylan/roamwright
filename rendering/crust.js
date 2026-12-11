/**
 * 2D cell hash (`cellPoint(cell)`, two numbers 0 to 1 for a whole-numbered cell), shared by the crust and by shaders that scatter
 * one thing to a cell. A cell's number is wrapped (`CELL_WRAP`) before it is hashed: far from the world's middle it ran to tens of
 * thousands, sin() was asked for the sine of millions, and a graphics card that takes sines quickly and roughly (iOS) laid the
 * cells out in fans and rows. (A trig-free hash in its place laid prints and plates out along faint straight lines.)
 */
export const cellPointGLSL = /* glsl */ `
      const float CELL_WRAP = 289.0;
      vec2 cellPoint(vec2 cell) { cell = mod(cell, CELL_WRAP); return fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453); }`;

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
        if (own.y >= 0.45 && seam < 1.0 && sBlur < 0.45) {
          float fineEdge = nearestEdge(platePosition * 2.3 + 3.7);
          fine = (1.0 - smoothstep(0.015, 0.045 + sBlur, fineEdge)) * (1.0 - smoothstep(0.15, 0.45, sBlur)) * (1.0 - seam);
        }
        return vec3(seam, rim, fine);
      }`;
