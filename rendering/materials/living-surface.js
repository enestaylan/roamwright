/**
 * What makes skin, a beast's coat and worn cloth look like themselves close to: GLSL stages for a figure's material, added to
 * the garment stages (garment-material.js), which hand them the surface's tag and its point as built.
 *
 * Skin is not a painted shell. Blood lies unevenly under it, its surface is broken by pores and fine creases that also break
 * up its shine, and light enters it and comes out again a little way off, red before anything else: so the edge of a shadow
 * on a cheek is warm and soft. A coat lies in hairs that run back and down the body and catch the light at its outline. Cloth
 * is never one even colour: the sun has bleached its shoulders, its hem has the road on it, and its nap lights at the edges.
 *
 * All of it is drawn from the crumple field the garments already read (`uCrumple`, its blue channel a tile of soft ridges), and
 * every scale of it is gone before it would be finer than a pixel.
 *
 * ```js
 * const { declarations, skin, cloth } = livingSurface(); // stages for a figure's shader
 * ```
 *
 * @level matter
 * @need skin with pores, a beast's coat and worn cloth that look real close to
 * @module
 */
import { HAIR_FAR, HAIR_THIN } from '../../geometry/people/hair-tags.js';
import { glslVec3 } from '../gpu/glsl-literal.js';

const fixed = value => value.toFixed(4);
const MEAN = 0.42; // the crumple field's middle value

/**
 * How skin, hides and coats look, for `livingSurface`'s `look`: the tone and pores of skin and the light that comes through it, a
 * coat's hairs and tufts, the wet shine of an eye. A world passes only the figures it changes.
 */
const DEFAULT_LIVING_LOOK = {
  skinTone: 1.2, //           what a figure's skin colour is multiplied by, as the cloth's texture is by its own gain
  blood: { per: 5.3, tint: [0.07, -0.1, -0.13], fade: [0.004, 0.014] }, // tiles a metre, the change of colour at its fullest, and the pixel (metres) it fades at
  pores: { per: 61, dark: 0.16, relief: 0.12, rough: 0.2, fade: [0.0005, 0.0016] },
  skinRough: 0.53,
  through: [0.27, 0.1, 0.055], // how far past the edge of the light each colour carries in skin
  hairs: { across: 104, along: 7, tone: 0.4, relief: 0.16, fade: [0.0007, 0.0026] }, // a coat's single hairs
  tufts: { across: 17, along: 3.1, tone: 0.22, relief: 0.1, fade: [0.004, 0.014] }, // and how they part and gather
  lie: [0.86, 0.5], //         which way a coat lies on the side of a body: back along it, and down
  coatFuzz: 0.5,
  locks: null, //              hair that has no strands of its own (`HAIR_LOCKS`), in place of the tufts
  // a pelt that is worn: longer hairs than on the beast's flank, that fall down the wearer in locks, light at their tips and dark between them
  pelt: {
    lie: [0.16, 0.99],
    locks: { across: 11, along: 2.6, tone: 0.95, relief: 0.34, fade: [0.007, 0.024] },
    hairs: { across: 62, along: 5, tone: 0.75, relief: 0.24, fade: [0.0012, 0.0045] },
    fuzz: 0.9,
  },
  clothFuzz: [0.55, 0.3, 0.12], // how much of the light the nap of wool, linen and silk catches at the outline
  bleach: 0.16, //            how unevenly worn cloth keeps its colour
  grime: { tint: [0.36, 0.3, 0.23], up: 0.5, most: 0.34 }, // what the road leaves on a hem, how high (metres), how much
};

// Cropped and short hair: under the long locks it would hang in wet strands over the brow and the nape.
const SHORT_LOCKS = { across: 80, along: 13, tone: 0.75, relief: 0.3, fade: [0.004, 0.012], thin: 0.9, gloss: 0.3 };
/** The vertex statement by which hair is long; who knows how short each point's is sets its own in place of it (crowd-skinning.js). */
export const LOCKS_UNTOLD = 'vShort = 0.0;';
/**
 * How the hair and the beards of a crowd look, whose heads carry no strand: `lie` as they are combed, `locks` a lock's breadth and length, how
 * light and dark they lie, how far they stand out, and the pixel (metres) they fade at; `thin` how much darker a hair is than the skin seen
 * between them where they thin out, and `gloss` how much smoother than a coat; `short` the same of short hair, as far as `vShort` says it is.
 */
export const HAIR_LOCKS = {
  lie: [0.3, 0.95],
  coatFuzz: 0.22,
  locks: { across: 27, along: 2.4, tone: 1.1, relief: 0.4, fade: [0.007, 0.02], thin: 2.4, gloss: 0.45 },
  short: SHORT_LOCKS,
};
/**
 * The same for one person seen from a few metres, who is looked at longer than any in a crowd: fine locks and short ones on every head.
 */
export const HAIR_LOCKS_FINE = {
  ...HAIR_LOCKS,
  locks: SHORT_LOCKS,
  short: null,
};

// The crumple field, read on the three sides of a point: `side` places it by (z, y), `top` by (x, z), `front` by (x, y).
const SAMPLER = `/* glsl */
float ridgeAt(vec2 at, float lod) { return textureLod(uCrumple, at, lod).b; }
float ridges(vec3 at, vec3 share, float lod) {
  return ridgeAt(at.zy, lod) * share.x + ridgeAt(at.xz, lod) * share.y + ridgeAt(at.xy, lod) * share.z;
}`;

// The light a figure's surface gives back beyond the plain surface's: through skin past the light's edge, and off the nap of a
// coat or a cloth at its outline. The light comes in already shadowed, as far past its edge as any of it is
// seen (LIT_FROM, lit-from.js), so none of it leaks into a cast shadow.
const LIGHT = `/* glsl */
#define LIT_FROM -0.55
#define LAMP_HUE 0.32
vec3 gThrough = vec3(0.0);
float gFuzz = 0.0;
void livingLight(const in vec3 lamp, const in vec3 toLamp, const in vec3 facing, const in vec3 eye, const in vec3 tone, inout vec3 sum) {
  float turned = dot(facing, toLamp);
  if (gThrough.x > 0.0) {
    vec3 carried = max((vec3(turned) + gThrough) / (1.0 + gThrough), 0.0) - max(turned, 0.0);
    // the eye takes a flame's colour for white and sees the skin under it: a coloured lamp keeps its brightness, and less of its hue
    vec3 seenAs = mix(lamp, vec3(dot(lamp, vec3(0.2126, 0.7152, 0.0722))), LAMP_HUE);
    sum += (seenAs * carried + (seenAs - lamp) * max(turned, 0.0)) * tone * 0.318310;
  }
  if (gFuzz > 0.0) {
    float edge = 1.0 - clamp(dot(facing, eye), 0.0, 1.0);
    sum += lamp * (gFuzz * edge * edge * edge * clamp(0.35 + 0.65 * turned, 0.0, 1.0)) * (tone * 0.8 + 0.03) * 0.318310;
  }
}`;

// Every light of the standard material passes through RE_Direct: it is wrapped once the program's own is known, within main.
const WRAP_LIGHT = `/* glsl */
#if defined( STANDARD ) && defined( RE_Direct )
#undef RE_Direct
#define RE_Direct( lampA, placeA, facingA, eyeA, coatA, stuffA, sumA ) { RE_Direct_Physical( lampA, placeA, facingA, eyeA, coatA, stuffA, sumA ); livingLight( lampA.color, lampA.direction, facingA, eyeA, stuffA.diffuseContribution, sumA.directDiffuse ); }
#endif`;

// The hairs of a coat at one scale: long ridges lying along the coat, and how far they still show at this pixel.
const strands = ({ across, along, tone, relief, fade, thin, gloss }, [back, down], show) => `/* glsl */
          { float seen = ${show} * (1.0 - smoothstep(${fixed(fade[0])}, ${fixed(fade[1])}, pixel));
            if (seen > 0.0) {
              float lod = max(0.0, log2(pixel * ${fixed(across * 128)}));
              vec2 side = vec2(dot(vL.zy, vec2(${fixed(down)}, ${fixed(-back)})) * ${fixed(across)}, dot(vL.zy, vec2(${fixed(back)}, ${fixed(down)})) * ${fixed(along)});
              float hair = ridgeAt(side, lod) * share.x
                + ridgeAt(vL.xz * vec2(${fixed(across)}, ${fixed(along)}), lod) * share.y
                + ridgeAt(vL.xy * vec2(${fixed(across)}, ${fixed(along)}), lod) * share.z - ${fixed(MEAN)};
              diffuseColor.rgb *= ${thin ? `clamp(1.0 + seen * hair * (${fixed(tone)} + ${fixed(thin)} * bare * (1.0 - bare) * 4.0), 0.12, 1.45 - 0.45 * bare)` : `1.0 + seen * ${fixed(tone)} * hair`};
              gH += seen * ${fixed(relief)} * hair;${gloss ? `\n              gSkinRough = -seen * ${fixed(gloss)} * (1.0 - bare) * (1.0 + hair);` : ''}
            } }`;

/**
 * GLSL stages for the living surfaces of a figure's material.
 *
 * @param {object} [options]
 * @param {string} [options.smoothness='vSk'] The figure's tag as the rest of the material reads it: 1 skin, between 0.2 and 0.8
 *   a coat, above 1.5 an eye, below 0 a garment.
 * @param {string|null} [options.facing=null] A GLSL expression for the surface's own normal, in the space of `vL`; without one it is
 *   taken from the slope of `vL` across the screen.
 * @param {number} [options.weaveTone=0.76] The tone a plain weave has, which a coat's is mixed from.
 * @param {number} [options.furKind=-1] The kind of garment that is a worn pelt (garment-tags.js); -1 for none.
 * @param {object} [options.look] Overrides of {@link DEFAULT_LIVING_LOOK}.
 * @returns {{ declarations: string, skin: string, cloth: string, light: string, roughness: string }} `skin` comes before the
 *   garment's folds and `cloth` after them; `light` belongs in the body of main before the lights; `roughness` follows the
 *   material's own.
 */
function livingSurface({ smoothness = 'vSk', facing = null, weaveTone = 0.76, furKind = -1, look = {} } = {}) {
  const cfg = { ...DEFAULT_LIVING_LOOK, ...look },
    { blood, pores, hairs, tufts, locks, short, pelt, grime } = cfg,
    side = facing ?? 'cross(dFdx(vL), dFdy(vL))';
  return {
    declarations: `${SAMPLER}\n${LIGHT}\nfloat gSkinRough = 0.0;`,
    skin: `/* glsl */
      { float tag = ${smoothness}, sk = clamp(tag, 0.0, 1.0), pixel = length(fwidth(vL)) * 0.7;
        float flesh = smoothstep(0.88, 0.98, sk) * (1.0 - smoothstep(1.02, 1.2, tag));
        // a near body's hair has strands of its own (its raw tag is past the skin's), and an eye is neither
        float coat = smoothstep(0.2, 0.26, sk) * (1.0 - smoothstep(0.8, 0.9, sk)) * step(vSk, 1.0);
        float weave = clamp(sk * 3.0, 0.0, 1.0);${
          locks
            ? `
        // where a head's hair has thinned out to nothing it is the skin, in every way: or a line would be drawn round the face
        float bare = clamp((vSk - ${fixed(HAIR_FAR)}) * ${fixed(1 / (HAIR_THIN - HAIR_FAR))}, 0.0, 1.0) * step(vSk, ${fixed(HAIR_THIN + 0.01)});
        sk = mix(sk, 1.0, bare);`
            : ''
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(mix(${fixed(weaveTone)}, ${fixed(cfg.skinTone)}, sk)), weave);
        gH = mix(gH, 0.5, weave);
        if (flesh > 0.0 || coat > 0.0) {
          vec3 share = abs(${side}); share *= share; share /= max(share.x + share.y + share.z, 1e-12);
          if (flesh > 0.0) {
            gThrough = flesh * ${glslVec3(cfg.through)};
            float seen = flesh * (1.0 - smoothstep(${fixed(blood.fade[0])}, ${fixed(blood.fade[1])}, pixel));
            if (seen > 0.0) {
              float flush = ridges(vL * ${fixed(blood.per)}, share, max(0.0, log2(pixel * ${fixed(blood.per * 256)}))) - ${fixed(MEAN)};
              diffuseColor.rgb *= 1.0 + seen * flush * ${glslVec3(blood.tint)};
              gSkinRough = seen * flush * -0.1;
            }
            seen = flesh * (1.0 - smoothstep(${fixed(pores.fade[0])}, ${fixed(pores.fade[1])}, pixel));
            if (seen > 0.0) {
              float pore = ridges(vL * ${fixed(pores.per)}, share, max(0.0, log2(pixel * ${fixed(pores.per * 256)}))) - ${fixed(MEAN)};
              diffuseColor.rgb *= 1.0 + seen * ${fixed(pores.dark)} * min(pore, 0.12);
              gH += seen * ${fixed(pores.relief)} * pore;
              gSkinRough -= seen * ${fixed(pores.rough)} * pore;
            }
          } else {
            gFuzz = coat * ${fixed(cfg.coatFuzz)}${locks ? ' * (1.0 - bare)' : ''};${
              locks
                ? `
            gThrough = bare * ${glslVec3(cfg.through)};`
                : ''
            }${strands(locks ?? tufts, cfg.lie, short ? 'coat * (1.0 - vShort)' : 'coat')}${short ? strands(short, cfg.lie, 'coat * vShort') : ''}${strands(hairs, cfg.lie, locks ? 'coat * (1.0 - bare)' : 'coat')}
          }
        } }`,
    cloth: `/* glsl */
      { float worn = -vSk;
        if (worn > 0.05 && worn < 3.0) {
          gFuzz = worn < 1.0 ? ${fixed(cfg.clothFuzz[0])} : worn < 2.0 ? ${fixed(cfg.clothFuzz[1])} : ${fixed(cfg.clothFuzz[2])};
          vec2 at = vec2(vL.x + vL.z * 0.73, vL.y * 0.8);
          float patchy = ridgeAt(at * 2.3, 0.0) - ${fixed(MEAN)}, sunned = smoothstep(1.1, 1.5, vL.y);
          float grey = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(grey), ${fixed(cfg.bleach)} * (0.6 + 0.6 * sunned + patchy)) * (1.0 + ${fixed(cfg.bleach)} * (patchy + 0.5 * sunned));
          float road = (1.0 - smoothstep(0.02, ${fixed(grime.up)}, vL.y + 0.3 * patchy)) * ${fixed(grime.most)};
          diffuseColor.rgb = mix(diffuseColor.rgb, ${glslVec3(grime.tint)}, road);
        }${
          furKind < 0
            ? ''
            : `
        else if (worn > ${fixed(furKind)} && worn < ${fixed(furKind + 1)}) {
          float pixel = length(fwidth(vL)) * 0.7;
          vec3 share = abs(${side}); share *= share; share /= max(share.x + share.y + share.z, 1e-12);
          gFuzz = ${fixed(pelt.fuzz)};${strands(pelt.locks, pelt.lie, '1.0')}${strands(pelt.hairs, pelt.lie, '1.0')}
        }`
        }
      }`,
    light: WRAP_LIGHT,
    roughness: `roughnessFactor = mix(mix(roughnessFactor, ${fixed(cfg.skinRough)} + gSkinRough, clamp(${smoothness}, 0.0, 1.0)), 0.06, clamp(${smoothness} - 1.0, 0.0, 1.0));`,
  };
}

export { DEFAULT_LIVING_LOOK, livingSurface };
