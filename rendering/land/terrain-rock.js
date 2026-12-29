/**
 * Bare rock on a land's ground, on slopes and on sheer faces.
 *
 * ```js
 * const ground = new THREE.MeshStandardMaterial();
 * ground.onBeforeCompile = shader => (shader.fragmentShader = terrainRockGLSL + shader.fragmentShader); // its functions, for the ground's own colour to call
 * ```
 *
 * @level matter
 * @need slopes too steep for grass to show rock in its beds
 * @module
 */

/**
 * World-space rock for a heightfield, in the beds it was laid in. The horizontal components of the surface normal weight two
 * fixed upright projections; the normal changes a coordinate only by which way the slope looks, and that where it has no weight.
 *
 * No two beds are of one thickness, and each swells and thins along the wall. Neighbours are much alike, so that the pile falls into
 * hard groups, whose beds have mostly grown together, stand sheer, are cut by joints into blocks and stained from above, and soft
 * ones that have crumbled back into a slope and show their laminae. Faults have slipped the pile up and down, and clefts run down
 * through many beds. Whatever nears a pixel is let go in its order (laminae, joints, partings, beds), so that a far wall keeps its
 * broad build and nothing crawls.
 *
 * What the rock is made of is read from `grain` where it can be: a reading costs a fraction of the arithmetic of a lot or a wave.
 *
 * `grain` is a ground's grain, lying close about ROCK_GRAIN_MEAN. Both kinds of rock return the colour and, last, a relief height
 * for terrainReliefNormal, which lies about ROCK_RELIEF (ground beside it whose relief lies about another height would stand at its
 * edge as a step), and set gRockLean: what to add to the world's normal so that the sun lights the ledges' tops, the
 * joints' lips and the soft beds' slopes at any distance.
 *
 * ROCK_ACROSS(place) and ROCK_DOWN(place) are how far the place moves to the pixel beside it and to the one under it. Far from the
 * world's origin a place is known to millimetres only and its own steps jitter: a land that lies there defines both before this,
 * taken from the view position, which is exact near the eye.
 */
export const terrainRockGLSL = /* glsl */ `
#ifndef ROCK_ACROSS
#define ROCK_ACROSS(place) dFdx(place)
#define ROCK_DOWN(place) dFdy(place)
#endif
vec3 gRockLean = vec3(0.0);
const float ROCK_GRAIN_MEAN = 0.72;
const float ROCK_RELIEF = 0.6;
// A place on a face, to read the grain at: on one that looks along z (xy) and on one that looks along x (zw), each along the face
// and up it. The way up takes in the way back into the slope, so that the grain keeps its size on a slope of any steepness, where
// height alone would draw it out over a gentle shoulder.
vec4 rockFace(vec3 worldPosition, vec3 normal) {
  return vec4(worldPosition.x, worldPosition.y - (normal.z < 0.0 ? -worldPosition.z : worldPosition.z), worldPosition.z, worldPosition.y - (normal.x < 0.0 ? -worldPosition.x : worldPosition.x));
}
// The grain on a face, as one number, nought in the middle and mostly within one of it: from one smaller copy, by its number. The
// card's own filter takes many readings where the grain is broad, drawn out, or seen aslant, and no eye finds them again.
float rockFaceGrain(sampler2D grain, vec4 face, float xWeight, float copy) {
  float value = xWeight < 0.98 ? textureLod(grain, face.xy, copy).r : 0.0;
  if (xWeight > 0.02) value = mix(value, textureLod(grain, face.zw + vec2(0.37, 0.19), copy).r, xWeight);
  return (value - ROCK_GRAIN_MEAN) * 7.0;
}
// and for a place whose first coordinate steps from bed to bed: read from a copy of the grain a little smaller, whatever the step
float rockOwnGrain(sampler2D grain, vec2 place) { return (textureLod(grain, place, 2.0).r - ROCK_GRAIN_MEAN) * 7.0; }
float rockLot(float n) { // a lot from 0 to 1 for each number
  float p = fract(n * 0.1031);
  p *= p + 33.33;
  return fract(p * (p + p));
}
#define rockRamp(from, wide, at) clamp((at - (from)) * (1.0 / (wide)), 0.0, 1.0) /* from 0 to 1 over a stretch, both numbers written out */
// How hard a bed is, about nought and mostly within one of it: its own lot, and a little more or less with the bend of the pile, so
// that it changes along the wall.
float rockMake(float n, float bend) { return 1.7 * rockLot(n + 0.17) - 0.85 + 0.35 * bend * (rockLot(n + 0.83) - 0.5); }
// where a bed's foot lies, in beds: off its mean place by a lot of its own, and swaying along the wall as no other does
float rockFoot(float n, float sway) {
  float own = rockLot(n + 0.37);
  return n + own * 0.62 - 0.31 + sway * (fract(own * 7.3) - 0.5);
}
// a line's darkness at a distance from it, both in metres: never thinner than a pixel, only fainter
float rockLine(float off, float halfWidth, float pixel) {
  return clamp(1.0 - (off - halfWidth) / (halfWidth * 0.6 + pixel), 0.0, 1.0) * min(2.0 * halfWidth / pixel, 1.0);
}
// How far a slope is bare rock (x), and how far the earth washed off it lies bare at its foot (y). "up" is its normal's; all is rock
// where that is under "sheer", none where it is over "gentle". "ragged", about nought, moves the edge, so that turf and rock meet in
// tongues and islands and not in a blur.
vec2 rockShare(float up, float sheer, float gentle, float ragged) {
  float at = up + ragged, rock = 1.0 - smoothstep(mix(sheer, gentle, 0.22), mix(sheer, gentle, 0.78), at);
  return vec2(rock, (1.0 - smoothstep(gentle - 0.02, gentle + 0.05, at)) * (1.0 - rock));
}
vec4 rockLaid(sampler2D grain, vec3 worldPosition, vec3 normal, vec3 darkBed, vec3 lightBed, vec3 iron, vec3 lime, float bedMetres, float upheaval) {
  vec2 weights = normal.xz * normal.xz;
  weights *= weights;
  // the two projections meet in a narrow strip, where a face looks as much one way as the other: only there is all read twice
  float across = rockRamp(0.3, 0.4, weights.x / max(weights.x + weights.y, 0.00001));
  bool alongZ = across > 0.5;
  vec4 face = rockFace(worldPosition, normal);
  vec3 acrossPixel = ROCK_ACROSS(worldPosition), downPixel = ROCK_DOWN(worldPosition);
  vec4 faceSpread = abs(rockFace(acrossPixel, normal)) + abs(rockFace(downPixel, normal));
  // never finer than the numbers of so far a place can tell apart
  vec2 spread = (alongZ ? faceSpread.zw : faceSpread.xy) + 0.001 + 0.0000002 * max(abs(worldPosition.x), abs(worldPosition.z));
  float pixel = abs(acrossPixel.y) + abs(downPixel.y) + 0.001, pixelAlong = spread.x;           // metres of height in a pixel, and along the face
  // the numbers of the copies of the grain, for one repeat to a metre: by a pixel's size, and by its size along the face alone
  float whole = log2(float(textureSize(grain, 0).x)), alongCopy = log2(pixelAlong) + whole, copy = 0.5 * log2(spread.x * spread.y) + whole;
  float broad = rockFaceGrain(grain, face * 0.021, across, copy - 5.57);
  float broken = rockFaceGrain(grain, face * 0.13, across, copy - 3.0);
  // From afar the beds are too fine to be seen and the near grain has run into one tone: there a mountain is told by the great
  // patches of its rock, weathered dark here and broken open pale there, hundreds of metres over.
  float afar = rockRamp(0.3, 0.9, pixel), patches = afar > 0.0 ? rockFaceGrain(grain, face * vec4(0.0031, 0.0043, 0.0031, 0.0043) + 0.17, across, copy - 8.1) * afar : 0.0;
  float fineSeen = rockRamp(-0.17, 0.12, -spread.y), fine = fineSeen > 0.0 ? rockFaceGrain(grain, face * 0.68, across, copy - 0.9) * fineSeen : 0.0;

  // The pile's own height here: dipping, bent, slipped along faults, its partings ragged. A grain that shifts a parting on a
  // gentle slope would tear it into islands, so it does so on a steep one only.
  float bend = textureLod(grain, worldPosition.xz * 0.00131, 3.0).r * 9.0 - 9.0 * ROCK_GRAIN_MEAN;
  // What has run down the face, drawn out. The grain comes round again every twenty metres, which from afar would stand on a wall
  // as a comb: before that shows it gives way to broad runs that come round once in a hundred and twenty, and never straight.
  float farRuns = rockRamp(0.35, 0.5, pixelAlong), runs = 0.0;
  if (farRuns < 1.0) runs = rockFaceGrain(grain, face * vec4(0.051, 0.0041, 0.051, 0.0041) + 0.3, across, alongCopy - 4.29);
  if (farRuns > 0.0) runs = mix(runs, rockFaceGrain(grain, face * vec4(0.0083, 0.0011, 0.0083, 0.0011) + 0.7 + vec4(0.09, 0.0, 0.09, 0.0) * bend, across, alongCopy - 6.91), farRuns);
  float steep = min(2.0 - 2.0 * normal.y, 1.0), ragged = steep * (0.12 * broken + 0.03 * fine);
  float side = floor(dot(worldPosition.xz, vec2(0.83, 0.56)) / (bedMetres * 48.0) + 0.06 * bend);
  float height = worldPosition.y + ragged + 0.8 * bend + rockLot(side) * bedMetres * (1.6 + 2.4 * upheaval) + upheaval * (dot(worldPosition.xz, vec2(0.09, -0.05)) + 5.0 * bend);

  // the bed: its number, its foot and its top; thick beds in one part of the pile and thin ones in another
  float level = height / bedMetres, metres = bedMetres / (1.0 + 0.62 * cos(level * 0.29));
  level += 2.138 * sin(level * 0.29);
  float sway = clamp(broad * 0.18 + bend * 0.12, -0.3, 0.3);
  float edge = floor(level + 0.5), here = rockFoot(edge, sway), up = level < here ? -1.0 : 1.0, there = rockFoot(edge + up, sway);
  float bed = min(edge, edge + up), foot = min(here, there), top = max(here, there), thick = (top - foot) * metres;
  float above = (level - foot) * metres, below = (top - level) * metres, toEdge = min(above, below); // metres to its foot, to its top and to the nearer
  float nearTop = below < above ? 1.0 : 0.0;
  float bedsSeen = rockRamp(-0.4, 0.32, -pixel / thick);

  // its make, a little different along the wall: how hard it is, and what lies over or under it
  float own = rockLot(bed + 0.61), other = bed - 1.0 + 2.0 * nearTop, make = rockMake(bed, bend);
  float hard = rockRamp(-0.45, 0.7, make + 0.4 * own), round = 0.08 + min(thick, 5.0) * (0.3 - 0.16 * hard), next = hard;
  // the neighbour's is asked for only as near it as a ledge or its shade can reach
  if (toEdge < max(round, 1.3 * nearTop) + pixel) next = rockRamp(-0.45, 0.7, rockMake(other, bend) + 0.4 * rockLot(other + 0.61));

  // its colour: each bed a shade off its group, stained from above
  float stained = rockRamp(-0.1, 1.0, runs + 0.4 * bend + 0.6 * broad) * (0.3 + 0.7 * hard), washed = rockRamp(0.0, 0.9, -runs - 0.4 * broad) * (0.35 - 0.2 * hard);
  float tone = clamp(0.5 + (0.24 * fract(own * 9.7) - 0.12 + (0.34 * own - 0.17) * (1.0 - 0.75 * hard)) * bedsSeen + broad * 0.12, 0.0, 1.0);
  vec3 colour = mix(darkBed, lightBed, mix(tone, 0.72, washed));
  colour = mix(colour, own > 0.93 ? lime : iron, clamp((own > 0.93 ? 0.6 : 0.8 - 1.1 * hard) * bedsSeen + 0.14, 0.0, 1.0) * clamp(0.5 + 0.4 * broad, 0.0, 1.0));
  colour *= vec3(1.0) - stained * vec3(0.25, 0.29, 0.31);
  float lamina = pixel < 0.4 && hard < 0.9 ? (1.0 - hard) * rockFaceGrain(grain, vec4(worldPosition.x * 0.06, height * 0.95, worldPosition.z * 0.06, height * 0.95), across, log2(pixel) + whole) : 0.0;

  // Ledges: what stands out over a softer bed shades it, a top catches the light. Hard beds have mostly grown together and show no
  // parting; where hard meets soft it always shows.
  float plain = max(rockRamp(0.0, 0.5, rockLot(bed + nearTop + 0.2) - 0.12 - 0.33 * hard), abs(next - hard)) * bedsSeen;
  float opened = rockRamp(-0.5, 1.1, broken);
  float parting = rockLine(toEdge, 0.02 + 0.05 * opened * own, pixel) * (0.25 + 0.75 * opened);
  float lip = max(1.0 - toEdge / round, 0.0) * min(2.0 * round / pixel, 1.0);
  float juts = nearTop * max(next - hard, 0.3 * plain), shade = juts * max(1.0 - below / (0.3 + juts), 0.0);

  // Clefts down through many beds, gaping here and closed there. They stand too evenly to be shown as a row: from where a pixel
  // is as wide as most of them they are let go, sooner than their faintness alone would do it.
  float along = alongZ ? worldPosition.z : worldPosition.x, faced = rockRamp(0.1, 0.4, abs(across * 2.0 - 1.0));
  float clefts = bedMetres * 11.0, cleftRun = along / clefts + 0.12 * bend, cleft = floor(cleftRun), cleftOwn = rockLot(cleft + 0.5);
  float cleftOff = abs(abs(cleftRun - cleft - 0.25 - 0.5 * cleftOwn) * clefts + 2.0 * ragged);
  float cleftSeen = faced * rockRamp(-1.1, 0.8, -pixelAlong), open = 0.0;
  if (cleftSeen > 0.0 && cleftOff < 0.75 + pixelAlong) { // the widest there is, with its soft edge
    float gapes = rockRamp(-0.1, 1.2, rockOwnGrain(grain, vec2(cleftOwn * 3.7, worldPosition.y * 0.0024))) * steep * (0.45 + 0.55 * hard);
    open = rockLine(cleftOff, 0.03 + (0.12 + 0.3 * cleftOwn) * gapes, pixelAlong) * cleftSeen * (0.2 + 0.8 * gapes);
  }

  // joints: across a bed into its blocks, none under the joint of the bed over it. A block's width is its bed's, never the place's:
  // far from the origin the least change of it would move the joints by many blocks.
  float wide = bedMetres * (1.4 + 4.0 * own), blocksSeen = faced * bedsSeen * rockRamp(-0.12, 0.1, -pixelAlong / wide) * hard, joint = 0.0, lean = 0.0; // a soft bed crumbles, and has none
  if (blocksSeen > 0.02) {
    float run = (along + ragged + above * (own - 0.5) * 0.7) / wide + own * 31.0, cell = floor(run), jointOwn = rockLot(cell + bed * 7.0);
    float off = run - cell - 0.2 - 0.6 * jointOwn, beside = abs(off) * wide, past = off < 0.0 ? 0.0 : 1.0, blockOwn = rockLot(cell + past + bed * 17.0 + 0.4);
    float jointed = rockRamp(0.35, 0.45, fract(jointOwn * 9.1)) * blocksSeen * opened;
    joint = rockLine(beside, 0.01 + 0.025 * hard * opened, pixelAlong) * jointed;
    // a block gone from the face here and there: fresh stone
    colour *= 1.0 + (blockOwn - 0.5 + (blockOwn > 0.85 ? 0.6 * hard : 0.0)) * 0.07 * blocksSeen;
    lean = (past - 0.5) * -0.6 * max(1.0 - beside * 4.0, 0.0) * jointed * hard + (blockOwn - 0.5) * 0.12 * blocksSeen;
  }

  // where the weather has eaten in, and the grain of it all
  float pits = rockRamp(0.35, 0.95, -fine) + 0.7 * rockRamp(0.5, 1.1, -broken) * rockRamp(-0.4, 1.2, broad);
  colour *= (1.0 - 0.5 * shade) * (1.0 - 0.45 * parting * plain) * (1.0 - 0.7 * joint) * (1.0 - 0.65 * open)
    * (1.29 + 0.116 * fine + 0.077 * broad + 0.155 * broken + 0.168 * lamina + 0.2 * patches - 0.26 * pits);
  gRockLean = vec3(alongZ ? 0.0 : lean, lip * plain * (nearTop * 0.9 - 0.3) + 0.28 * (1.0 - hard) * bedsSeen, alongZ ? lean : 0.0);
  // The relief's slope is taken from pixel to pixel: what is as small as a pixel would stand there as a stipple of blocks, and is let go.
  return vec4(colour, ROCK_RELIEF + broken * 0.09 * rockRamp(-0.06, 0.05, -pixel) + (fine * 0.04 + lamina * 0.03) * rockRamp(-0.012, 0.009, -pixel));
}
// Rock heaved up in ranges: its beds dip and are bent.
vec4 terrainRock(sampler2D grain, vec3 worldPosition, vec3 normal, vec3 darkBed, vec3 lightBed, vec3 iron, vec3 lime) {
  return rockLaid(grain, worldPosition, normal, darkBed, lightBed, iron, lime, 3.0, 1.0);
}`;

/**
 * Level-bedded rock for the sheer faces of mesas and buttes, whose beds lie as they were laid; terrainRockGLSL must come first.
 * `bedMetres` is a bed's mean thickness. Returns and sets what terrainRock does.
 */
export const terrainBedsGLSL = /* glsl */ `
vec4 beddedRock(sampler2D grain, vec3 worldPosition, vec3 normal, vec3 darkBed, vec3 lightBed, vec3 iron, vec3 lime, float bedMetres) {
  return rockLaid(grain, worldPosition, normal, darkBed, lightBed, iron, lime, bedMetres, 0.0);
}`;

/** Fragment normal for a scalar height. Derivatives are evaluated across the entire quad before the grazing-angle test. */
export const terrainReliefGLSL = /* glsl */ `
vec3 terrainReliefNormal(vec3 viewToEye, vec3 normal, float height, float strength, vec2 fadeMetres) {
  vec3 sx = dFdx(-viewToEye), sy = dFdy(-viewToEye);
  float gx = dFdx(height), gy = dFdy(height);
  float bump = strength * (1.0 - smoothstep(fadeMetres.x, fadeMetres.y, length(viewToEye))) *
    smoothstep(0.06, 0.4, abs(dot(normal, normalize(viewToEye))));
  float lx = length(sx), ly = length(sy);
  if (bump > 0.01 && lx > 1e-7 && ly > 1e-7) {
    sx /= lx; sy /= ly;
    vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
    float det = dot(sx, r1);
    vec3 tilted = abs(det) * normal - bump * sign(det) * (gx * r1 + gy * r2);
    float squared = dot(tilted, tilted);
    if (squared > 1e-8) return tilted * inversesqrt(squared);
  }
  return normal;
}`;

/** How far a place moves from pixel to pixel, taken from where the eye sees it, for a land that lies tens of kilometres from the origin. */
const pixelStepsGLSL = `/* glsl */
#define ROCK_ACROSS(place) (vec4(dFdx(-vViewPosition), 0.0) * viewMatrix).xyz
#define ROCK_DOWN(place) (vec4(dFdy(-vViewPosition), 0.0) * viewMatrix).xyz
`;

/** The declarations of bare rock on a ground far from the world's origin, with those of its relief. */
export const farRockGLSL = `${pixelStepsGLSL}${terrainRockGLSL}\n${terrainReliefGLSL}`;

/** The step that leans the normal as the ledges and joints of bare rock do, at any distance. */
export const rockLeanGLSL = 'normal = normalize(normal + (viewMatrix * vec4(gRockLean, 0.0)).xyz);';

/** The step that tilts the normal by the ground's relief, whose height the shader holds as `gTH`, fading from 8 to 46 metres from the eye. */
export const groundBumpGLSL = 'normal = terrainReliefNormal(vViewPosition, normal, gTH, 7.0, vec2(8.0, 46.0));';
