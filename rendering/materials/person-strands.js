/**
 * How a near person's hair meets the light (geometry/people/person-hair.js grows it): GLSL stages for the surface material
 * (surface-material.js, `person: 'strands'`), the same stages their flesh gives (person-skin.js).
 *
 * A lock is a narrow ribbon. Across it strands are drawn, as many as the pixels can show: every hair up close, and from farther off
 * a few that each stand for several. Each has a tone and a length of its own and comes to a point, so that the lock opens toward its
 * end and runs out strand by strand, with the ground between them left out. A strand's edge is always sharp: thinned by a grain, hair
 * would end in a cloud of dots. A ribbon finer than a pixel is drawn a pixel broad, and so many fewer of them. A hair is a thread, so
 * it is lit along its length: a pale band of light off its surface, and beside it a wider one that has gone through the hair and
 * taken its colour.
 *
 * ```js
 * const [share, breadth] = hairShown(300, [1, 1]); // where a metre of it covers 300 pixels
 * ```
 *
 * @level part
 * @need hair near by that shines strand by strand, and thins out far away
 * @module
 */
import { COLOUR_KEPT } from '../../geometry/people/flesh-mesh.js';
import { keptClean } from './person-skin.js';

const literal = v => v.toFixed(5);
const LOOK = {
  strands: [13, 7, 4, 2, 1], // drawn across a lock, the nearer the more
  broad: 1.6, // the pixels a strand is broad at least, or fewer are drawn
  begin: 0.05, // where along a lock its last strand has begun,
  staggered: 2.4, //   how much later for each lock more a ribbon stands for: roots all in one row would show its end,
  shortest: 0.34, //   and where its first one ends
  heavy: { open: [0.12, 0.8], shortest: 0.76 }, // the same of a lock that hangs together by its weight (hair-ribbon.js, STRAND.heavy)
  trimmed: 0.93, // where the first one ends of a lock that was trimmed (STRAND.trimmed): together they make the line a groomed beard closes in
  open: [0.03, 0.45], // between which parts of its length a lock opens into its strands,
  half: [0.3, 0.5], //   and half of a strand's breadth there, of its share of the lock
  ends: [0.45, 1.25], // and between what shares of a pixel's breadth it has come to its end, each at its own: ending all alike they would end the lock bluntly
  tones: 0.6, // how unlike each other the hairs of a lock are
  wrap: 0.42, // how far round the head the light reaches into the hair
  surface: { width: 44, share: 0.03, shift: -0.09 }, // the band off a hair's surface: how narrow, how bright, and how far toward the root
  through: { width: 11, share: 0.22, shift: 0.13 }, //   and the band through it, toward the tip
  blended: { tones: 0.85, shine: 0.6, width: 0.7 }, // how much less of its tones and shine a lock has whose hairs are lost in a pixel, and how much broader the shine
  // Under the sky with no sun or lamp on it a head of hair still has its band of light: the threads mirror what is over them, all round.
  // How narrow it is, how much of the light about it is thrown back as it came and how much in the hair's colour, how far toward the root it lies.
  sky: { width: 14, share: 0.13, through: 0.45, shift: -0.12, night: 2, lamp: 16, room: 0.15 }, // (`night`: by how much more dark hair
  //   is seen by it then; `lamp`: how soon a lamp's light ends that; `room`: what is left of the band there, for walls are no open sky)
  bounce: 0.09, // of what a plain surface mirrors of its surroundings: threads mirror little of the sky, and black hair would turn pale blue at its edge
  bounded: [0.55, 0.3],
};

const DECLARATIONS = `/* glsl */
#define LIT_FROM ${literal(-LOOK.wrap)}
varying vec4 vFace;
varying float vFlesh;
varying vec3 vRun;
float gMany = 1.0; // how many locks a ribbon stands for
float gTrimmed = 0.0; // whether its hairs end together
float gAcross = 0.0; // how much of the ribbon's breadth a pixel covers
float gHair = 0.0, gShade = 1.0, gBlend = 0.0; // gBlend: how far the hairs of a lock are lost in one pixel
vec3 gAlong = vec3(0.0, 1.0, 0.0);
float hairHash(vec2 at) { return fract(sin(dot(at, vec2(12.9898, 78.233))) * 43758.5453); }
// How far inside a strand a point of a lock lies, in shares of the lock's breadth, and how the strand is told from the others.
vec2 strandAt(float across, float along, float count, float seed) {
  float at = across * count + 0.4 * sin(along * 7.0 + seed) * along; // they do not run quite side by side
  float cell = clamp(floor(at), 0.0, count - 1.0), own = hairHash(vec2(cell, seed + count));
  if (along < hairHash(vec2(cell + 57.0, seed)) * ${literal(LOOK.begin)} * min(1.0 + ${literal(LOOK.staggered)} * (gMany - 1.0), 8.0)) return vec2(-1.0, own);
  float heavy = step(vFlesh, -0.5), gone = clamp(along / mix(mix(mix(${literal(LOOK.shortest)}, ${literal(LOOK.heavy.shortest)}, heavy), ${literal(LOOK.trimmed)}, gTrimmed), 1.0, hairHash(vec2(cell + 31.0, seed))), 0.0, 1.0);
  // the hairs of a lock lie close at its root, and part toward its end
  float broad = mix(0.62, mix(${LOOK.half.map(literal).join(', ')}, own), smoothstep(mix(${literal(LOOK.open[0])}, ${literal(LOOK.heavy.open[0])}, heavy), mix(${literal(LOOK.open[1])}, ${literal(LOOK.heavy.open[1])}, heavy), along)) * (1.0 - gone * gone * gone * mix(1.0, gone * gone * gone, heavy));
  // a strand is a pixel broad to its end, and has ended where it would be much finer: what lies between two pixels comes and goes as dots
  float least = gAcross * count * 0.5;
  if (broad < least * mix(${LOOK.ends.map(literal).join(', ')}, hairHash(vec2(cell + 7.0, seed)))) return vec2(-1.0, own);
  return vec2((max(broad, least) - abs(at - cell - 0.5)) / count, own);
}`;

const COUNTS = LOOK.strands.map(literal),
  COARSEST = COUNTS.length - 1;
// GLSL: how many strands a lock has at a level of coarseness.
const countAt = (level, i = 0) =>
  i === COARSEST ? COUNTS[i] : `(${level} < ${literal(i + 0.5)} ? ${COUNTS[i]} : ${countAt(level, i + 1)})`;
// The same of a broad ribbon that stands for `many` locks: as many times the strands, and past a lock's coarsest level fewer of them, down to one.
const manyAt = level =>
  `(${level} < ${literal(COARSEST + 0.5)} ? ${countAt(level)} * many : max(1.0, floor(many * exp2(${literal(COARSEST)} - ${level}) + 0.5)))`;

const COLOUR = `/* glsl */
      {
        float across = vFace.x * 0.001, along = clamp(vFace.y * 0.001, 0.0, 1.0), seed = floor(vFace.w + 0.5);
        gShade = clamp(vFace.z / 255.0, 0.0, 1.0);
        float pixel = fwidth(across);
        gAcross = pixel;
        // a hair by itself no broader than a pixel is seen as its mean as well: without this, grey hairs glint as white specks
        if (vFlesh >= 0.5) gBlend = smoothstep(0.3, 1.0, pixel);
        else {
          gTrimmed = step(vFlesh, -100.5); // (hair-ribbon.js, STRAND.trimmed, less the locks it stands for)
          float many = max(1.0, floor(0.5 - vFlesh - 100.0 * gTrimmed));
          gMany = many;
          float coarsest = ${literal(COARSEST)} + ceil(log2(many)); // (hair-ribbon.js, drawLock's \`many\`)
          float coarse = clamp(log2(max(pixel * ${literal(LOOK.strands[0] * LOOK.broad)} * many, 1e-4)), 0.0, coarsest),
            // each ribbon goes over to fewer strands at a distance of its own: one count laid over another leaves dots between the two
            level = min(floor(coarse + fract(seed * 0.7548777)), coarsest);
          vec2 strand = strandAt(across, along, ${manyAt('level')}, seed);
          if (strand.x < 0.0) discard;
          gBlend = coarse / coarsest;
          // what is too small to be told apart is seen as its mean: neither tones nor glints of its own
          gHair = (strand.y - 0.5) * (1.0 - ${literal(LOOK.blended.tones)} * gBlend);
          diffuseColor.rgb *= 1.0 + ${literal(LOOK.tones)} * gHair;
          diffuseColor.rgb *= mix(0.62, 1.06, smoothstep(0.0, 0.5, along)); // darker at the root, paler where sun and weather have been at it longest
        }
      }`;

// The head's own round for its normal, whichever way a ribbon faces (three.js has no vNormal where it shades flat, as it does a
// geometry without normals).
const NORMAL = `/* glsl */
#ifndef FLAT_SHADED
        normal = normalize(vNormal);
#endif
        gAlong = normalize(vRun + vec3(1e-5));`;

const lightsOf = gloss => `/* glsl */
void strandLight(const in vec3 lamp, const in vec3 toLamp, const in vec3 facing, const in vec3 eye, const in PhysicalMaterial stuff, inout ReflectedLight sum) {
  vec3 hair = normalize(gAlong + facing * (gHair * 0.4));
  float tl = dot(hair, toLamp), th;
  float lit = clamp((dot(facing, toLamp) + ${literal(LOOK.wrap)}) / ${literal(1 + LOOK.wrap)}, 0.0, 1.0);
  vec3 come = lamp * lit;
  sum.directDiffuse += come * stuff.diffuseContribution * (0.318310 * (0.35 + 0.65 * sqrt(max(0.0, 1.0 - tl * tl))));
  vec3 between = normalize(toLamp + eye);
  float open = smoothstep(-0.05, 0.4, dot(facing, toLamp)) * gShade * (1.0 - ${literal(LOOK.blended.shine)} * gBlend), wide = 1.0 - ${literal(LOOK.blended.width)} * gBlend;
  th = dot(normalize(hair + facing * ${literal(LOOK.surface.shift)}), between);
  sum.directSpecular += lamp * (open * ${literal(LOOK.surface.share * gloss)} * pow(max(0.0, 1.0 - th * th), ${literal(LOOK.surface.width)} * wide));
  th = dot(normalize(hair + facing * ${literal(LOOK.through.shift)}), between);
  sum.directSpecular += lamp * sqrt(stuff.diffuseContribution) * stuff.diffuseContribution * (open * ${literal(LOOK.through.share)} * pow(max(0.0, 1.0 - th * th), ${literal(LOOK.through.width)} * wide));
}
#undef RE_Direct
#define RE_Direct( lampA, placeA, facingA, eyeA, coatA, stuffA, sumA ) strandLight( lampA.color, lampA.direction, facingA, eyeA, stuffA, sumA )`;

const closedOf = gloss => `/* glsl */
      { vec3 about = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.002)), look = normalize(vViewPosition),
          run = normalize(gAlong + normal * (${literal(LOOK.sky.shift)} + 0.3 * gHair));
        float th = dot(run, normalize(look + 1.3 * viewMatrix[1].xyz)),
          dim = uNight * exp(-${literal(LOOK.sky.lamp)} * dot(about + reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.002)), vec3(0.3333)));
        reflectedLight.indirectSpecular += about * (vec3(${literal(LOOK.sky.share * gloss)}) + ${literal(LOOK.sky.through)} * sqrt(diffuseColor.rgb) * diffuseColor.rgb) *
          (pow(max(0.0, 1.0 - th * th), ${literal(LOOK.sky.width)}) * mix(1.0, ${literal(LOOK.sky.room)}, uNight - dim) * (1.0 + ${literal(LOOK.sky.night)} * dim * (1.0 - smoothstep(0.02, 0.2, diffuseColor.g))) *
            (1.0 - ${literal(LOOK.blended.shine)} * gBlend) * gShade * gShade / ${literal(LOOK.bounce)}); }
      reflectedLight.indirectDiffuse *= gShade;
      reflectedLight.directDiffuse *= mix(1.0, gShade, 0.75);
      reflectedLight.indirectSpecular *= ${literal(LOOK.bounce)} * gShade;
      { vec3 lit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
        float top = max(lit.r, max(lit.g, lit.b)), over = top - ${literal(LOOK.bounded[0])};
        if (over > 0.0) {
          float held = (${literal(LOOK.bounded[0])} + ${literal(LOOK.bounded[1])} * (1.0 - exp(-over / ${literal(LOOK.bounded[1])}))) / top;
          reflectedLight.directDiffuse *= held;
          reflectedLight.indirectDiffuse *= held;
        } }`;

/**
 * The stages of a near person's hair; the interface is person-skin.js's.
 *
 * @param {object} o
 * @param {string} o.wear The shader statements that lay dust, blood and soot on the hair.
 * @param {number} [o.gloss=1] How many times as much of the light comes off the hair's surface: clean hair shines more than hair of the road.
 * @returns {object} The shader text of each stage.
 */
function personStrands({ wear, gloss = 1 }) {
  return {
    vertexDeclarations:
      '\nattribute vec4 aFace; attribute vec4 aRun; uniform float uBroader, uPixel; varying vec4 vFace; varying float vFlesh; varying vec3 vRun;',
    vertexAssign: `
        vFace = vec4(step(0.0, aFace.x) * 1000.0, aFace.yzw); vFlesh = aRun.w; ${COLOUR_KEPT}
        // where only some of the locks are drawn, each is the broader (hairShown); and what is still finer than a pixel is a pixel
        // broad or not drawn at all, as often as it would have covered that pixel
        { float own = (abs(aFace.x) - 1.0) * 1e-5, half_ = own * (vFlesh < 0.5 ? uBroader : 1.0), least = 0.5 * uPixel;
          if (half_ < least) half_ = fract(aFace.w * 0.6180340) * least < half_ ? least : 0.0;
          vec3 aside = cross(aRun.xyz, normal);
          transformed += aside * (sign(aFace.x) * (half_ - own) / max(length(aside), 1e-4));
        }
        { vec4 run = vec4(aRun.xyz, 0.0);
          #ifdef USE_SKINNING
            run = bindMatrixInverse * (skinWeight.x * getBoneMatrix(skinIndex.x) + skinWeight.y * getBoneMatrix(skinIndex.y) + skinWeight.z * getBoneMatrix(skinIndex.z) + skinWeight.w * getBoneMatrix(skinIndex.w)) * (bindMatrix * run);
          #endif
          vRun = normalMatrix * run.xyz; }`,
    declarations: `${wear.declarations}\n${DECLARATIONS}`,
    color: `${COLOUR}\n${keptClean(wear.color, 0.35)}`,
    normal: NORMAL,
    roughness: 'roughnessFactor = 0.62;',
    lights: lightsOf(gloss),
    closed: closedOf(gloss),
    uniforms: { uBroader: { value: 1 }, uPixel: { value: 0 } },
  };
}

const DENSE = 1300, // pixels to a metre of a head at which every lock of its hair is drawn
  FEWEST = 0.16; // the least share of them that is ever drawn
/**
 * How much of a head's hair is drawn where a metre of it covers so many pixels, and how much broader each lock is for it.
 *
 * @param {number} pixels
 * @param {number[]} out - The share of the locks, and the breadth of each.
 * @param {number} [kept=1] - The share of them that there is.
 * @returns {number[]} `out`.
 */
function hairShown(pixels, out, kept = 1) {
  const share = Math.min(kept, Math.max(FEWEST, pixels / DENSE));
  out[0] = share;
  out[1] = share ** -0.9;
  return out;
}

export { hairShown, personStrands };
