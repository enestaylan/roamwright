// World-space rock for a heightfield. The horizontal components of the surface normal
// weight fixed vertical projections; changing the normal never changes the coordinates.
export const terrainRockGLSL = /* glsl */ `
vec3 rockFaceSample(sampler2D grain, vec3 texturePosition, float xWeight) {
  return mix(texture2D(grain, texturePosition.xy).rgb, texture2D(grain, texturePosition.zy + vec2(0.37, 0.19)).rgb, xWeight);
}
float rockBed(float height, float frequency, float phase, float footprint) {
  return 0.5 + 0.5 * sin(height * frequency + phase) *
    (1.0 - smoothstep(0.2, 0.5, footprint * frequency));
}
vec4 terrainRock(sampler2D grain, vec3 worldPosition, vec3 normal, vec3 darkBed, vec3 lightBed, vec3 iron, vec3 lime) {
  vec2 weights = normal.xz * normal.xz;
  weights *= weights;
  float across = weights.x / max(weights.x + weights.y, 0.00001);
  vec3 broad = rockFaceSample(grain, worldPosition * 0.021, across);
  vec3 broken = rockFaceSample(grain, worldPosition * 0.13, across);
  vec3 fine = rockFaceSample(grain, worldPosition * 0.68, across);
  // Warped beds follow the height through corners. Individual grains keep roughly the same size in both axes.
  float height = worldPosition.y + (texture2D(grain, worldPosition.xz * 0.0031).r - 0.5) * 22.0
    + (broad.g - 0.5) * 3.5 + (broken.b - 0.5) * 1.5;
  float footprint = fwidth(height) * 0.15915;
  float major = rockBed(height, 0.83, 0.0, footprint), minor = rockBed(height, 2.57, 1.3, footprint);
  float stained = rockBed(height, 0.29, 0.7, footprint), lamina = rockBed(height, 7.3, 0.0, footprint);
  vec3 colour = mix(darkBed, lightBed, major * 0.6 + minor * 0.4);
  colour = mix(colour, iron, smoothstep(0.62, 0.95, stained) * 0.55);
  colour = mix(colour, lime, smoothstep(0.75, 1.0, minor * major) * 0.5);
  colour *= (0.92 + 0.12 * lamina) * (0.85 + 0.3 * fine.r) * (0.78 + 0.44 * broad.b) * (0.72 + 0.56 * broken.g);
  return vec4(colour, minor * 0.4 + lamina * 0.12 + broken.g * 0.75 + fine.r * 0.3);
}`;

// Level-bedded rock for the sheer faces of mesas and buttes: horizontal beds of their own thickness, each its own tone, with
// a shadowed parting at the foot of each, the beds sagging only a little over hundreds of metres; the grain is
// terrainRockGLSL's, which must come first. `bedMetres` is a bed's mean thickness. The beds fade to their mean tone before two
// share a pixel. Returns colour and a relief height, as terrainRock does.
export const terrainBedsGLSL = /* glsl */ `
float bedNumber(float bed, float salt) {
  return fract(sin(bed * 91.37 + salt) * 43758.5453);
}
vec4 beddedRock(sampler2D grain, vec3 worldPosition, vec3 normal, vec3 darkBed, vec3 lightBed, vec3 iron, vec3 lime, float bedMetres) {
  vec2 weights = normal.xz * normal.xz;
  weights *= weights;
  float across = weights.x / max(weights.x + weights.y, 0.00001);
  vec3 broad = rockFaceSample(grain, worldPosition * 0.021, across);
  vec3 broken = rockFaceSample(grain, worldPosition * 0.13, across);
  vec3 fine = rockFaceSample(grain, worldPosition * 0.68, across);
  // a bed's foot lies between a third under and a third over its mean place, so beds run from a third to five thirds as thick
  float level = (worldPosition.y + (texture2D(grain, worldPosition.xz * 0.0009).r - 0.5) * bedMetres * 0.7) / bedMetres;
  float bed = floor(level), foot = bed + (bedNumber(bed, 7.1) - 0.5) * 0.66;
  float next = bed + 1.0 + (bedNumber(bed + 1.0, 7.1) - 0.5) * 0.66;
  if (level < foot) { bed -= 1.0; foot = bed + (bedNumber(bed, 7.1) - 0.5) * 0.66; }
  else if (level >= next) { bed += 1.0; foot = next; }
  float above = (level - foot) * bedMetres;                                   // metres up from the bed's foot
  float tone = bedNumber(bed, 3.3), stain = bedNumber(bed, 5.9), hard = bedNumber(bed, 1.7);
  float sharp = 1.0 - smoothstep(0.15, 0.45, fwidth(level));
  vec3 colour = mix(darkBed, lightBed, mix(0.5, tone, sharp));
  colour = mix(colour, iron, smoothstep(0.72, 0.95, stain) * 0.5 * sharp);
  colour = mix(colour, lime, smoothstep(0.86, 1.0, tone) * 0.4 * sharp);
  float wide = max(fwidth(above), 0.001);
  float parting = (1.0 - smoothstep(0.12, 0.12 + wide * 1.5 + 0.25, above)) * (1.0 - smoothstep(0.3, 0.9, wide));
  colour *= (1.0 - 0.32 * parting) * (0.86 + 0.24 * fine.r) * (0.8 + 0.4 * broad.b) * (0.74 + 0.52 * broken.g);
  return vec4(colour, hard * 0.35 * sharp - parting * 0.5 + broken.g * 0.75 + fine.r * 0.3);
}`;

// Fragment normal for a scalar height. Beyond fadeMetres.y + 4 m the blend weight is zero across every quad,
// so derivatives and perturbation are skipped cleanly; inside that range derivatives run across the whole quad
// before the grazing-angle test.
export const terrainReliefGLSL = /* glsl */ `
vec3 terrainReliefNormal(vec3 viewToEye, vec3 normal, float height, float strength, vec2 fadeMetres) {
  float distSq = dot(viewToEye, viewToEye), limit = fadeMetres.y + 4.0;
  if (distSq >= limit * limit) return normal;
  vec3 sx = dFdx(-viewToEye), sy = dFdy(-viewToEye);
  float gx = dFdx(height), gy = dFdy(height);
  float dist = sqrt(distSq);
  float bump = strength * (1.0 - smoothstep(fadeMetres.x, fadeMetres.y, dist)) *
    smoothstep(0.06, 0.4, abs(dot(normal, viewToEye / max(dist, 1e-6))));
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
