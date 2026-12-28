/**
 * How hair that is one closed body meets the light (geometry/people/whole-hair.js draws it): GLSL for the stages of person-strands.js, taken where a point's kind
 * says so. The surface tells the hair: tones and shallow grooves of four breadths run along its fibre lines, the hairs, the threads and strands they lie in and the broad
 * locks they were combed into, each only while a pixel is finer than it is. Where the hair thins out it is stubble, short strokes along the
 * same lines with the skin between them, which are lost to one tone from farther off.
 *
 * @level part
 * @module
 */
const literal = v => v.toFixed(5);
const BODY = {
  // breadth and length (millimetres), how deep in tone and how steep in the light: a hair, a thread of them, a strand, a lock
  hair: [0.24, 9, 0.9, 0.5],
  thread: [0.7, 15, 0.9, 0.42],
  strand: [1.6, 26, 0.55, 0.24],
  lock: [5.5, 60, 0.35, 0.14],
  strays: [9, 34, 2.4], // how broad and long the waves are that keep the lines from running side by side, and how far they turn them
  clipped: 5, // how many times shorter than long hair's the lines of clipped hair are
  gone: [0.5, 1.5], // between which shares of its breadth a pixel loses one of them
  stroke: [0.24, 3.2], // a hair of the stubble: how broad its place is, and how long
  glint: 0.022, // how much light the few outermost hairs have over the rest (linear)
  sky: { width: 1.6, share: 0.026, up: 0.75 }, // the soft band of the sky along the whole: hair that hangs has it down its length, where threads by themselves have none
};

const DECLARATIONS = `/* glsl */
vec3 gAcross = vec3(0.0);
float gWhole = 0.0;
float bodyHash(vec2 at) { return fract(sin(dot(at, vec2(41.317, 289.13))) * 23758.547); }
// Smooth noise over the hair, and how fast it changes across it.
vec2 bodyNoise(vec2 at) {
  vec2 cell = floor(at), f = at - cell, s = f * f * (3.0 - 2.0 * f);
  float a = bodyHash(cell), b = bodyHash(cell + vec2(1.0, 0.0)), c = bodyHash(cell + vec2(0.0, 1.0)), d = bodyHash(cell + vec2(1.0, 1.0));
  float low = mix(a, c, s.y), high = mix(b, d, s.y);
  return vec2(mix(low, high, s.x) - 0.5, (high - low) * 6.0 * f.x * (1.0 - f.x));
}
// Grooves of one breadth: their tone, and their slope.
vec2 grooves(vec2 at, vec2 size, float pixel) {
  return bodyNoise(at / size) * (1.0 - smoothstep(${literal(BODY.gone[0])}, ${literal(BODY.gone[1])}, pixel / size.x));
}`;

// (`by`: how much of a layer is seen where the hair is clipped)
const layer = ([wide, long, tone, steep], by = '1.0') => `
          { vec2 size = vec2(${literal(wide)}, ${literal(long)}), own = grooves(at, size, pixel);
            if (brief > 0.0) own = mix(own, grooves(at, size / vec2(1.0, ${literal(BODY.clipped)}), pixel), brief);
            tone += own.x * ${literal(tone)} * ${by}; steep += own.y * ${literal(steep)} * ${by}; }`;

const COLOUR = `/* glsl */
        {
          gWhole = 1.0;
          vec2 at = vec2(vFace.x * 0.01, vFace.y * 0.02);
          // clipped hair shows its ends: short dashes, and no strands or locks
          float brief = clamp((vFlesh - 2.0) * 0.01, 0.0, 1.0), drawn = 1.0 - 0.85 * brief;
          float pixel = fwidth(at.x), cover = clamp(vFace.w * 0.001, 0.0, 1.0), tone = 0.0, steep = 0.0;
          if (cover < 0.985) {
            // each stroke of the stubble has its own chance; where a pixel holds several, the place is hair or skin as a whole
            vec2 size = vec2(${literal(BODY.stroke[0])}, ${literal(BODY.stroke[1])}), cell = vec2(floor(at.x / size.x), 0.0);
            cell.y = floor(at.y / size.y + bodyHash(vec2(cell.x, 3.0)));
            float lost = 0.7 * smoothstep(0.7, 2.0, pixel / size.x), inside = abs(fract(at.x / size.x) - 0.5) * 2.0,
              own = mix(bodyHash(cell) * 0.96 + 0.03, 0.55, lost);
            if (own > cover || (lost < 0.5 && inside > 0.42 + cover)) discard;
          }
          at.x += ${literal(BODY.strays[2])} * bodyNoise(at / vec2(${literal(BODY.strays[0])}, ${literal(BODY.strays[1])})).x;${layer(BODY.hair)}${layer(BODY.thread)}${layer(BODY.strand, 'drawn')}${layer(BODY.lock, 'drawn')}
          gHair = tone;
          gAcross = vec3(steep);
          gBlend = 0.5 * smoothstep(${literal(BODY.gone[0])}, ${literal(BODY.gone[1])}, pixel / ${literal(BODY.hair[0])});
          gShade = clamp(vFace.z / 255.0, 0.0, 1.0) * (1.0 + 0.5 * tone) * (1.0 - 0.35 * brief);
          diffuseColor.rgb *= 1.0 + 0.9 * tone;
          // here and there one catches the light
          diffuseColor.rgb += ${literal(BODY.glint)} * smoothstep(0.42, 0.95, tone);
        }`;

// The grooves turn the way out to one side or the other; the way along is the fibres' own.
const NORMAL = `/* glsl */
        if (gWhole > 0.5) {
          vec3 beside = normalize(cross(gAlong, normal));
          normal = normalize(normal - beside * gAcross.x);
          gAlong = normalize(gAlong - normal * dot(gAlong, normal));
        }`;

// How much of the light about it the whole throws back along itself.
const SKY = `/* glsl */
        if (gWhole > 0.5) {
          float over = max(0.0, dot(normal, normalize(look + ${literal(BODY.sky.up)} * viewMatrix[1].xyz)));
          reflectedLight.indirectSpecular += about * (${literal(BODY.sky.share)} * pow(over, ${literal(BODY.sky.width)} * 3.0) * (1.0 + 1.1 * gHair) * gShade / 0.09);
        }`;

/** The shader text of a body's own: `declarations`, `color` (the statements that find its tone and leave out what is skin), `normal`, `sky`. */
const wholeHair = { declarations: DECLARATIONS, color: COLOUR, normal: NORMAL, sky: SKY };

export { wholeHair };
