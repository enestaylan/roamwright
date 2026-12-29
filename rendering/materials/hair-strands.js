/**
 * Hair on a body, drawn as strands by the shader: their tone, their sheen and which way they lie, without a strand of geometry.
 *
 * @level matter
 * @module
 */

import { HAIR_NEAR, HAIR_FAR, HAIR_THIN, SHORT_FUR, STRANDS } from '../../geometry/people/hair-tags.js';

const shaderFloat = value => value.toFixed(4);
/**
 * How hair looks, for {@link hairShader}: from how far its strands are seen, how much they differ in tone, how far they stand out and
 * how rough they are. A world passes only the figures it changes.
 */
const DEFAULT_HAIR_LOOK = {
  fade: [0.22, 0.6], //   clumps to a pixel from which the strands fade, and are gone
  stand: [0.1, 0.3], //   and from which the clumps no longer stand out of the surface
  fine: 3, //             finer strands to a clump
  even: 0.945, //         the tone a far body's hair has, the cloth's weave being part of it there: a near body's has no weave
  tone: 0.34, //          how much lighter and darker the strands are than one another
  relief: 0.5, //         how far they stand out of the surface (of the weave's own relief)
  along: [95, 140, 88], // a strand's tone wanders along its length: its phase by where it is (a metre)
  sheen: [8, 20], //      metres from the eye over which the strands' own light fades
  rough: 0.5, //         how rough hair is to the light
  lie: 0.5, //           how far the light's band is drawn out across the strands (0: a round spot)
  shift: 0.55, //         how far the band shifts from one strand to the next
};
/** A point's own tag as every other part of the material reads it: near hair's is far hair's, and so is thin hair's. */
const HAIR_PARS = `
float gHair = 0.0, gSheen = 0.0, gClump = 0.5; vec2 gAcross = vec2(0.0);
float strandOf(float cell, float period) { return fract(sin(mod(cell, period) * 91.7 + 3.1) * 43758.5453); }`;
/**
 * A shader expression for a point's garment tag with near hair counted as far hair, for the parts of the material that need not tell
 * them apart.
 *
 * @param {string} tag The expression that holds the tag.
 * @returns {string} The expression.
 */
const smoothOf = tag =>
  `(${tag} > ${shaderFloat(HAIR_NEAR - 0.5)} || (${tag} > ${shaderFloat(HAIR_FAR)} && ${tag} < ${shaderFloat(HAIR_THIN + 0.01)}) ? ${shaderFloat(HAIR_FAR)} : ${tag})`;

/** Builds the fragment GLSL snippets for hair strands, sheen, and anisotropic normal lie from a look table. */
function hairShader(look = {}) {
  const cfg = { ...DEFAULT_HAIR_LOOK, ...look };
  return {
    declarations: HAIR_PARS,
    smoothOf,
    // In the surface's colour, once the tag (vSk) and the point as built (vL) are known: the strands' tone and relief.
    strands: `/* glsl */
      { vec2 slope = vec2(dFdx(vSk), dFdy(vSk)) * ${shaderFloat(STRANDS.clumps)};
        if (vSk > ${shaderFloat(HAIR_NEAR - 0.5)}) {
          float thick = length(slope);
          float nap = vSk >= ${shaderFloat(SHORT_FUR)} ? 0.12 : 1.0;
          gAcross = slope;
          gSheen = nap * (1.0 - smoothstep(${shaderFloat(cfg.sheen[0])}, ${shaderFloat(cfg.sheen[1])}, length(vViewPosition)));
          gHair = nap * (1.0 - smoothstep(${shaderFloat(cfg.fade[0])}, ${shaderFloat(cfg.fade[1])}, thick));
          diffuseColor.rgb = vec3(${shaderFloat(cfg.even)});
          gH = 0.5;
          if (gHair > 0.0) {
            float across = fract(vSk) * ${shaderFloat(STRANDS.clumps)}, cell = floor(across), t = across - cell;
            float wander = dot(vL, vec3(${cfg.along.map(shaderFloat).join(', ')})), ease = t * t * (3.0 - 2.0 * t);
            // a clump's tone, and its slow change along its length, each eased into the next clump's
            float clump = mix(strandOf(cell, ${shaderFloat(STRANDS.clumps * STRANDS.period)}) + 0.22 * sin(wander + cell * 2.4),
              strandOf(cell + 1.0, ${shaderFloat(STRANDS.clumps * STRANDS.period)}) + 0.22 * sin(wander + cell * 2.4 + 2.4), ease);
            float thin = across * ${shaderFloat(cfg.fine)}, cell2 = floor(thin), t2 = thin - cell2;
            float fine = mix(strandOf(cell2 + 7.0, ${shaderFloat(STRANDS.clumps * STRANDS.period * cfg.fine)}), strandOf(cell2 + 8.0, ${shaderFloat(STRANDS.clumps * STRANDS.period * cfg.fine)}), t2 * t2 * (3.0 - 2.0 * t2));
            float few = 1.0 - smoothstep(${shaderFloat(cfg.fade[0] / cfg.fine)}, ${shaderFloat(cfg.fade[1] / cfg.fine)}, thick);
            // the fine strands are a tone only; the clumps also stand out of the surface and shift the light, while they are
            // wide enough on the screen for their slopes to be read from one pixel to the next
            gClump = clamp(clump, 0.0, 1.0);
            diffuseColor.rgb *= 1.0 + gHair * ${shaderFloat(cfg.tone)} * (mix(gClump, 0.55 * gClump + 0.45 * fine, few) - 0.5);
            gHair *= 1.0 - smoothstep(${shaderFloat(cfg.stand[0])}, ${shaderFloat(cfg.stand[1])}, thick);
            gH += gHair * ${shaderFloat(cfg.relief)} * (gClump - 0.5);
          }
        } }`,
    // After the material's own roughness is known.
    sheen: `/* glsl */
        if (vSk > ${shaderFloat(HAIR_NEAR - 0.5)}) roughnessFactor = mix(roughnessFactor, ${shaderFloat(cfg.rough)}, gSheen);`,
    // After the surface's normal is known: turned toward the normal a strand shows the eye, which is square to the strand, so that
    // the light on a head of hair lies in a band across the strands.
    lie: `/* glsl */
        if (gSheen > 0.0 && dot(gAcross, gAcross) > 1e-12) {
          vec3 hgx = dFdx(-vViewPosition), hgy = dFdy(-vViewPosition), h1 = cross(hgy, normal), h2 = cross(normal, hgx);
          vec3 climb = sign(dot(hgx, h1)) * (gAcross.x * h1 + gAcross.y * h2), strand = cross(normal, climb);
          float sl = dot(strand, strand);
          if (sl > 1e-20) {
            strand = normalize(strand * inversesqrt(sl) + normal * (${shaderFloat(cfg.shift)} * gHair * (gClump - 0.5)));
            vec3 toEye = normalize(vViewPosition), shown = toEye - strand * dot(toEye, strand);
            vec3 lie = mix(normal, shown * inversesqrt(max(dot(shown, shown), 1e-8)), ${shaderFloat(cfg.lie)} * gSheen);
            normal = lie * inversesqrt(max(dot(lie, lie), 1e-8));
          }
        }`,
  };
}

const DEFAULT_HAIR = hairShader();
/** The shader text that colours hair strand by strand, with {@link DEFAULT_HAIR_LOOK}. */
const HAIR_STRANDS = DEFAULT_HAIR.strands;
/** The shader text for the light that runs along hair, with {@link DEFAULT_HAIR_LOOK}. */
const HAIR_SHEEN = DEFAULT_HAIR.sheen;
/** The shader text that turns a point's normal the way its hair lies, with {@link DEFAULT_HAIR_LOOK}. */
const HAIR_LIE = DEFAULT_HAIR.lie;

export { DEFAULT_HAIR_LOOK, HAIR_LIE, HAIR_PARS, HAIR_SHEEN, HAIR_STRANDS, hairShader, smoothOf };
