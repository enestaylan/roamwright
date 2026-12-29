/**
 * Rooms behind windows that are only drawn: a shader sees a lit box behind the glass, so a street has rooms with no geometry in them.
 *
 * ```js
 * const glsl = mappedRoom({ dimensions: '3.2, 2.8, 4.0', shade: 'return vec3(0.6, 0.5, 0.35);' });
 * ```
 *
 * @level matter
 * @need lit rooms behind a street's windows, with no furniture built
 * @module
 */

/**
 * Intersect the view ray with a repeated box behind a vertical facade, in local room coordinates.
 *
 * @param {object} options
 * @param {string} options.dimensions One room's width, height and depth in metres, as the three numbers of a shader's `vec3`.
 * @param {string} options.shade The shader statements that light the point of the room the eye meets.
 * @param {string} [options.place] Where on the wall the point is, metres, as a shader's `vec2` that grows to the left and up; from its place in
 *   the world if not given. With it the room's dimensions may be anything the shader knows, and so differ from pane to pane.
 * @returns {string} Shader text with `roomBehind(fine, viewNormal)`, which gives the light seen through the glass.
 */
export const mappedRoom = ({ dimensions, shade, place }) => /* glsl */ `
${place ? `#define ROOM vec3(${dimensions})` : `const vec3 ROOM = vec3(${dimensions});`}
vec3 roomBehind(float fine, vec3 viewNormal) {
  vec3 wp = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz,
    n = normalize((vec4(viewNormal, 0.0) * viewMatrix).xyz);
  if (abs(n.y) > 0.5) return vec3(1.0);
  n = normalize(vec3(n.x, 0.0, n.z));
  vec3 t = vec3(-n.z, 0.0, n.x), ray = normalize(wp - cameraPosition);
  vec2 p = ${place ?? 'vec2(dot(wp, t), wp.y)'} / ROOM.xy;
  vec3 d = vec3(dot(ray, t), ray.y, -dot(ray, n)) / ROOM;
  if (d.z <= 0.0) return vec3(1.0);
  vec2 cell = floor(p);
  vec3 o = vec3(fract(p), 0.0);
  vec3 tt = (step(0.0, d) - o) / d; // to the far plane on each axis
  float tm = min(min(tt.x, tt.y), tt.z);
  vec3 h = o + d * tm;
${shade}
}
vec3 roomBehind(float fine) {
#ifdef FLAT_SHADED
  vec3 viewNormal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
#else
  vec3 viewNormal = vNormal;
#endif
  return roomBehind(fine, viewNormal);
}`;
