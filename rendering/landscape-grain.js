/**
 * Sample a repeating ground texture without a visible grid from above. The broadest two
 * bands displace both coordinates of the next two. Use a metre-space varying, not a UV
 * derived from a particular terrain mesh, to continue across LOD boundaries. The outputs
 * are the fine and middle grain for relief, and a multiplier for the surface albedo.
 */
export const landscapeGrainGLSL = /* glsl */ `
vec3 landscapeGrain(sampler2D grain, vec2 metres, out vec3 fine, out vec3 middle) {
  mat2 turn = mat2(0.79864, 0.60182, -0.60182, 0.79864);
  vec2 slope = turn * metres;
  vec2 patch = vec2(texture2D(grain, slope * 0.001163).r,
                    texture2D(grain, metres * 0.00271 + 0.41).g) - 0.69;
  vec2 bend = slope + patch * 49.0;
  middle = texture2D(grain, bend * 0.0151).rgb;
  fine = texture2D(grain, (turn * bend + (middle.r - 0.69) * vec2(3.6, -2.7)) / 9.0).rgb;
  return fine * middle * 2.3 * clamp(1.0 + dot(patch, vec2(1.14, 0.77)), 0.68, 1.32);
}
`;

/**
 * Reorder a square atlas of bordered panels, keeping the grout lines continuous. Use the
 * unbroken plane derivatives so adjacent panel selections cannot blur either side of a seam.
 * @param {number} columns Panels across the atlas.
 * @returns {string} Fragment replacement for Three's map chunk.
 */
export function panelAtlasGLSL(columns) {
  if (!Number.isInteger(columns) || columns < 1) throw new RangeError('Expected a positive panel count');
  return /* glsl */ `
    vec2 sheet = vMapUv * ${columns}.0;
    vec2 tile = floor(sheet);
    vec3 key = fract(tile.xyx * vec3(0.1031, 0.1030, 0.0973));
    key += dot(key, key.yzx + 33.33);
    vec2 pick = floor(fract((key.xx + key.yz) * key.zy) * ${columns}.0);
    vec2 panelUV = (pick + fract(sheet)) / ${columns}.0;
    diffuseColor *= textureGrad(map, panelUV, dFdx(vMapUv), dFdy(vMapUv));
  `;
}
