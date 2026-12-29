/**
 * Wears the outward edges of a thing round by its light alone: no knife edge on a wall's corner, a step, a kerb or a beam, and not one vertex or byte more.
 * Each corner of a four-cornered face says which of its sides are edges (`wornSides`, `wornParts`: geometry/meshes); by the pixel the face then turns
 * towards its neighbour over the last millimetres, as stone does that hands, wheels and frost have worn, here more and there less.
 *
 * A material takes three texts from here: the vertex shader's, the declarations, and `wearEdges(...)` among the statements of its colour, with
 * `wornNormal` after its relief.
 *
 * ```js
 * const vertex = wornEdgeVertex;
 * const assign = wornEdgeAssign(marksInNormal);
 * const color = rubbedEdges(0.006);
 * ```
 *
 * @need shader code to soften the edges marked in a mesh’s normals
 * @level matter
 * @module
 */
import { SHORT } from '../../geometry/meshes/worn-parts.js';
import { LEVEL_SIDE, UPRIGHT_SIDE } from '../../geometry/meshes/worn-sides.js';

const FINEST = 0.7; // pixels of a worn edge below which nobody sees it, and it is left out

/** What the vertex shader declares. */
export const wornEdgeVertex = 'varying vec4 vRim;';

/**
 * What the vertex shader works out: for each side of the face, 0 where it is an edge and one at the corners away from it.
 *
 * @param {string} marks A shader `int`: what the corner says of its two sides.
 * @returns {string} The statements.
 */
export const wornEdgeAssign = marks => /* glsl */ `
  {
    int wornMarks = ${marks}, wornCorner = gl_VertexID & 3;
    float upright = (wornMarks & ${UPRIGHT_SIDE}) != 0 ? 0.0 : 1.0, levelled = (wornMarks & ${LEVEL_SIDE}) != 0 ? 0.0 : 1.0;
    vRim = vec4((wornCorner & 1) == 0 ? vec2(upright, 1.0) : vec2(1.0, upright), (wornCorner & 2) == 0 ? vec2(levelled, 1.0) : vec2(1.0, levelled));
  }`;

/** What a corner of a builder's shapes says (`wornParts`), for {@link wornEdgeAssign}. */
export const marksInNormal = `int(max(1.0 - length(normal), 0.0) / ${SHORT.toFixed(2)} + 0.5)`;

/** The normal such a corner had before it said anything, to the byte: what a pattern is laid along must not turn with what a corner says. */
export const exactNormal = '(dot(normal, normal) > 0.94 ? normal : floor(normalize(normal) * 127.0 + 0.5) / 127.0)';

/**
 * What the fragment shader declares. `wearEdges(radius)` finds how worn a spot is, 0 to 1 at the edge itself, over `radius` metres from it, and keeps how
 * the light turns there for {@link wornNormal}.
 */
export const wornEdgeDeclarations = /* glsl */ `
varying vec4 vRim;
vec3 wornTurn = vec3(0.0);
float wearEdges(float radius) {
  vec3 across = dFdx(-vViewPosition), up = dFdy(-vViewPosition);
  vec4 byAcross = dFdx(vRim), byUp = dFdy(vRim);
  float aa = dot(across, across), au = dot(across, up), uu = dot(up, up), whole = aa * uu - au * au;
  if (radius * radius < ${(FINEST * FINEST).toFixed(3)} * min(aa, uu) || whole < 1e-22 || vRim == vec4(1.0)) return 0.0;
  // The gradient is a * across + u * up. Its dots with across and up are the two derivatives we already
  // have, so its squared length costs two products. Only the lip needs a direction and a falloff.
  vec4 a = (uu * byAcross - au * byUp) / whole, u = (aa * byUp - au * byAcross) / whole;
  vec4 slope2 = a * byAcross + u * byUp;
  if (all(greaterThanEqual(vRim * vRim, slope2 * (radius * radius)))) return 0.0;
  vec4 span = inversesqrt(max(slope2, vec4(1e-12)));
  vec4 worn = clamp(1.0 - vRim * span / radius, 0.0, 1.0) * step(1e-8, slope2);
  float seen = smoothstep(${FINEST.toFixed(1)}, 2.0, radius * inversesqrt(min(aa, uu)));
  vec4 turns = worn * span * seen;
  wornTurn = -(across * dot(turns, a) + up * dot(turns, u));
  return max(max(worn.x, worn.y), max(worn.z, worn.w)) * seen;
}
`;

/**
 * Statements for the end of a colour whose own height is `gH`: the edge worn over `radius` metres, more where the stuff is soft or stands out, and
 * paler where it is rubbed.
 *
 * @param {number} radius Metres.
 * @returns {string}
 */
export const rubbedEdges = radius =>
  `\n{ float rubbed = wearEdges(${radius.toFixed(4)} * (0.6 + 0.9 * gH)); diffuseColor.rgb *= 1.0 + 0.14 * rubbed; }\n`;

/** Turns the normal where the edge is worn: a statement for after the relief, so that a joint that runs over the edge is worn with it. */
export const wornNormal = 'normal = normalize(normal + wornTurn);';
