/**
 * How cloth, leather, mail, plate and iron look on a figure: the folds they hang in, their weave and shine, and what dust, blood, soot and
 * wounds leave on them, as parts of a standard material's shader.
 *
 * @level part
 * @module
 */

import { CREASED, KIND, PLAIN } from '../../geometry/bodies/garment-tags.js';
import { FOLD_SLOPES } from '../../math/textures/cloth-textures.js';
import { vec3Expr } from '../gpu/glsl-literal.js';
import { WOUNDS } from './figure-wounds.js';
import { livingSurface } from './living-surface.js';

/**
 * How cloth folds, for {@link garmentShader}'s `folds`: how often the long folds and the fine creases come, how far they stand out and
 * how much they shade. A world passes only the figures it changes.
 */
const DEFAULT_GARMENT_FOLDS = {
  hang: [1, 0.3], //      the long folds' texture tiles round the body (once: no fold comes twice) and for each metre up it
  crumple: [5, 4.2], //   the crumple's, and how far it leans round the body for each metre up it
  lean: 1.3,
  deep: [0.014, 0.009], // how far each stands out at its fullest (metres)
  smooth: 0.28, //        how much of the long folds cloth that lies smooth has, of what cloth hanging in folds has
  shade: [0.55, 0.45], // how much darker the foot of a long fold is, and a crease of the crumple
  fade: [0.008, 0.022], // the size of a pixel (metres) from which the folds fade and are gone: a fold a pixel or two wide would crawl
  slope: FOLD_SLOPES, //    the steepest slope each field's byte holds (of its height, for each tile)
};
const shaderFloat = value => value.toFixed(4);
/**
 * What each kind of garment is to the eye (KIND order): how much of the
 * cloth texture's weave is smoothed away and the tone it is left at (of a plain weave's), how much of the long folds and of
 * the crumple it takes, how rough it is (a plain weave keeps the material's own: 0) and how much a metal.
 */
const DEFAULT_GARMENT_KINDS = [
  [0, 1, 1, 1, 0, 0], //            wool: the weave as it is, soft and matte
  [0.55, 1.14, 1, 1.35, 0.84, 0], // linen: a finer, paler weave, which crumples more
  [0.82, 1.04, 1.05, 0.6, 0.6, 0], // silk: its fine weave barely seen, and a soft sheen that moves with the light over its folds
  [0.86, 0.96, 0.22, 1, 0.76, 0], // leather: smooth, creased where it bends, dry and dull but where it is worn
  [1, 0.8, 0, 0, 0.64, 0.5], //      mail: small links over a dark backing, whose many ways of facing scatter the light
  [1, 1.12, 0, 0, 0.34, 0.6], //     plate: smooth and bright, no folds
  [0.55, 1, 1, 1.2, 0.9, 0], //      denim: dry, and creased where it bends
  [0, 1, 1, 0.7, 0, 0], //           knit: as wool
  [1, 1, 0, 0.7, 0.74, 0.35], //     iron: black from the forge, rough and uneven, bright only where it is worn
  [1, 1, 0.35, 0, 0.94, 0], //       fur: a pelt's hairs (living-surface.js) in place of any weave, and the skin's own slow folds
  [1, 0.94, 0.05, 0.3, 0.66, 0], //  boiled: hide hardened in water and wax, as stiff as plate: smooth, with a low sheen and hardly a crease
  [1, 1, 0, 0, 0.18, 0.95], //       polished: a jeweller's metal, which mirrors
];
/**
 * The colours of what wears on a figure (dust, spatter, wounds, soot) and of the light in its eyes, as shader colours, for {@link
 * garmentShader}'s `wear`.
 */
const DEFAULT_GARMENT_WEAR = {
  dustTint: 'vec3(0.50, 0.48, 0.45)',
  spatterTint: 'vec3(0.18, 0.03, 0.03)',
  woundTint: 'vec3(0.30, 0.07, 0.07)', // what a wound's blood leaves on cloth and skin: the surface's own shade, darkened and red
  scorchDarken: 0.72,
  catchlightTint: 'vec3(0.96, 0.97, 1.0)',
};
const DEFAULT_WEAVE_TONE = 0.76, // the tone of the plain weave (the cloth texture's, with its gain), which a smoothed kind keeps
  DEFAULT_LEATHER = { grain: 0.2, worn: 0.18 },
  DEFAULT_PLATE_WEAR = { face: 0.22, edge: 0.38 },
  // links and rows to a metre, the size of a pixel (of a row) from which they fade, how far it is stained; and from where single links are
  // too small to be seen, how much broader the rings are its weave shows in, and how strongly
  DEFAULT_MAIL = { across: 112, up: 210, fade: [0.16, 0.36], rust: 0.55, broad: 3, weave: 1.1 };
const DUST_ON_BODY = [2.2, 0.012]; // the most dust on skin and hair: times their own color, and linear light over that
const WOUND_RUN = 5.0; // how far a wound's blood runs down it, in the wound's sizes

function buildKindExpr(kinds, column) {
  if (!kinds.length) throw new TypeError('garmentShader requires at least one garment kind');
  if (kinds.length === 1) return shaderFloat(kinds[0][column]);
  const parts = [];
  for (let i = 0; i < kinds.length - 1; i++) {
    parts.push(`kind < ${(i + 0.5).toFixed(1)} ? ${shaderFloat(kinds[i][column])}`);
  }
  return `(${parts.join(' : ')} : ${shaderFloat(kinds[kinds.length - 1][column])})`;
}

// What the fragment shader declares: the textures; the folds' slopes across the screen (metres of height a pixel), which
// GARMENT_FOLDS works out and FOLD_RELIEF turns the normal by; and how worn smooth a spot of leather is, for its sheen.
// `itemTint` (a figure drawn as itself, never a crowd's): what it holds in its hands takes a tint while it burns, from
// `uActorBurn` (the fire's colour, and how much of it the item takes), on the vertices skinned to the item bones (`vHeld`).
// `wounds`: blood where the figure was struck, at the points of `uActorWounds`.
function foldPars(itemTint, wounds) {
  return `/* glsl */
uniform sampler2D uFolds, uCrumple;
uniform vec4 uActorWear;
${itemTint ? 'uniform vec4 uActorBurn;\nvarying float vHeld;\n' : ''}${wounds ? `uniform vec4 uActorWounds[${WOUNDS}];\n` : ''}vec2 gFold = vec2(0.0);
float gWorn = 0.0;
float gWearRough = 0.0;
float mailLink(vec2 uv, float row, float aa) {
  float x = fract(uv.x + 0.5 * mod(row, 2.0)) - 0.5;
  float y = uv.y - row - 0.5;
  float radius = length(vec2(x + y * (0.24 - 0.48 * mod(row, 2.0)), y * 0.74));
  return 1.0 - smoothstep(0.052, 0.052 + aa, abs(radius - 0.42));
}`;
}

// In the surface's colour (after vSk, the tag, and vL, the point as built, are known): the garment's own weave or smoothness,
// the folds' slopes, and their shade.
function garmentFoldsSnippet({ folds, kinds, weaveTone, leather, plateWear, mail, leatherKind, mailKind, plateKind, furKind, sampleArea }) {
  const kindOf = col => buildKindExpr(kinds, col);
  const leatherMatch = leatherKind >= 0 ? `1.0 - step(0.5, abs(kind - ${leatherKind.toFixed(1)}))` : '0.0';
  const plateMatch =
    plateKind >= 0
      ? `step(${(plateKind - 0.5).toFixed(1)}, kind)${furKind >= 0 ? ` * step(kind, ${(furKind - 0.5).toFixed(1)})` : ''}`
      : '0.0';
  const mailBlock =
    mailKind >= 0
      ? `
          if (kind == ${mailKind.toFixed(1)}) {
            // it is measured along whichever way its side of the body or the arm runs, so that a sleeve's links are as large as a breast's
            vec3 faces = abs(cross(bx, by));
            vec3 along = faces.x > faces.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
            float pixel = max(length(vec2(dot(bx, along), dot(by, along))) * ${shaderFloat(mail.across)}, length(up) * ${shaderFloat(mail.up)});
            // stained where sweat and rain have stood in it
            float stain = ${shaderFloat(mail.rust)} * smoothstep(0.42, 0.85, crumple.b);
            diffuseColor.rgb *= mix(vec3(1.0), vec3(1.12, 0.74, 0.5), stain);
            gWorn = -0.8 * stain;
            float before = 0.0;
            for (int i = 0; i < 2; i++) {
              float broad = i == 0 ? 1.0 : ${shaderFloat(mail.broad)}, seen = pixel / broad;
              float detail = 1.0 - smoothstep(${shaderFloat(mail.fade[0])}, ${shaderFloat(mail.fade[1])}, seen), deep = detail * (1.0 - before) * (i == 0 ? 1.0 : ${shaderFloat(mail.weave)});
              before = detail;
              if (deep <= 0.0) continue;
              vec2 uv = vec2(dot(vL, along) * ${shaderFloat(mail.across)}, vL.y * ${shaderFloat(mail.up)}) / broad;
              float row = floor(uv.y), aa = max(0.02, seen * 0.5);
              // Alternating rows lean and stagger so adjacent links meet on the half-row.
              float link = max(mailLink(uv, row, aa), mailLink(uv, row + (fract(uv.y) < 0.5 ? -1.0 : 1.0), aa));
              diffuseColor.rgb *= 1.0 + deep * (link - 0.4) * 0.75;
              gH += deep * (link - 0.4) * 0.10;
              gWorn += deep * link * 0.9;
            }
          }`
      : '';
  return `/* glsl */
      { float worn = -vSk, kind = floor(worn + 0.001), show = step(0.05, worn) * (1.0 - smoothstep(${shaderFloat(folds.fade[0])}, ${shaderFloat(folds.fade[1])}, length(fwidth(vViewPosition))));
        vec3 bx = dFdx(vL), by = dFdy(vL);
        if (worn > 0.05) { float even = ${kindOf(0)}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${shaderFloat(weaveTone)}), even) * ${kindOf(1)}; gH = mix(gH, 0.5, even); }
        if (show > 0.0) {
          float crease = clamp((worn - kind - ${shaderFloat(PLAIN)}) / ${shaderFloat(CREASED - PLAIN)}, 0.0, 1.0), turn = atan(vL.x, vL.z) * 0.15915494;
          // how far round the body, and up it, a pixel to the right and a pixel up are
          vec2 round = vec2(vL.z * bx.x - vL.x * bx.z, vL.z * by.x - vL.x * by.z) / (6.2832 * max(dot(vL.xz, vL.xz), 0.0036)), up = vec2(bx.y, by.y);
          vec2 hu = round * ${shaderFloat(folds.hang[0])}, cu = round * ${shaderFloat(folds.crumple[0])} + up * ${shaderFloat(folds.lean)}, cv = up * ${shaderFloat(folds.crumple[1])};
          vec2 hang = textureLod(uFolds, vec2(turn * ${shaderFloat(folds.hang[0])}, vL.y * ${shaderFloat(folds.hang[1])}), 0.5 * log2(max(dot(hu, hu), dot(up, up) * ${shaderFloat(folds.hang[1] ** 2)}) * ${sampleArea})).rg;
          vec3 crumple = textureLod(uCrumple, vec2(turn * ${shaderFloat(folds.crumple[0])} + vL.y * ${shaderFloat(folds.lean)}, vL.y * ${shaderFloat(folds.crumple[1])}), 0.5 * log2(max(dot(cu, cu), dot(cv, cv)) * ${sampleArea})).rgb;
          // half gathered, the cloth hangs in its long folds; past that it is crumpled as well. Leather is creased a little wherever it is
          float leather = ${leatherMatch}, fall = show * mix(${shaderFloat(folds.smooth)}, 1.0, min(1.0, crease * 2.0)) * ${kindOf(2)};
          float crush = max(crease * 2.0 - 1.0, 0.0); crush = show * max(crush * crush, 0.15 * leather) * ${kindOf(3)};
          gFold = fall * ${shaderFloat(folds.deep[0] * folds.slope[0])} * (hang.r * 2.0 - 1.0) * hu
            + crush * ${shaderFloat(folds.deep[1] * folds.slope[1])} * ((crumple.r * 2.0 - 1.0) * cu + (crumple.g * 2.0 - 1.0) * cv);
          diffuseColor.rgb *= (1.0 - ${shaderFloat(folds.shade[0])} * fall * (1.0 - hang.g)) * (1.0 - ${shaderFloat(folds.shade[1])} * crush * (1.0 - crumple.b));
          // Plate's tag can mark an exposed edge. The existing crease field breaks up its polish.
          float plate = ${plateMatch};
          float edge = plate * smoothstep(0.65, 0.96, crease) * mix(0.6, 1.0, crumple.b);
          gWorn = show * max(max(leather, plate) * crumple.b, edge);
          diffuseColor.rgb *= 1.0 + show * (${shaderFloat(plateWear.edge)} * edge - plate * ${shaderFloat(plateWear.face)} * (1.0 - crumple.b) * (1.0 - edge));
          diffuseColor.rgb *= 1.0 + leather * show * (${shaderFloat(leather.worn)} * crumple.b * crumple.b - ${shaderFloat(leather.grain)} * (1.0 - crumple.b));${mailBlock}
        } }`;
}

// After the material's own roughness and metalness are known: the garment's, plus progressive sweat/blood/dust/scorch wear.
function garmentSheenSnippet(kinds, itemTint) {
  const kindOf = col => buildKindExpr(kinds, col);
  return `/* glsl */
        { float worn = -vSk, kind = floor(worn + 0.001), rough = ${kindOf(4)};
          if (worn > 0.05) { if (rough > 0.0) roughnessFactor = rough - 0.16 * gWorn; metalnessFactor = ${kindOf(5)}; }
          roughnessFactor = clamp(roughnessFactor + gWearRough, 0.08, 0.99);${itemTint ? ITEM_TINT_SHEEN : ''} }`;
}

// The blood of a wound: at the point it struck, and running down from it in a streak that narrows and breaks off, both
// darkening the surface like soaked cloth; gone before it is a pixel or two wide, when it would crawl.
function woundSnippet(smoothness, wear) {
  return `/* glsl */
      if (uActorWounds[0].w > 0.0 && (${smoothness}) < 1.4) {
        float stain = 0.0, pixel = length(fwidth(vL));
        for (int i = 0; i < ${WOUNDS}; i++) {
          vec4 wound = uActorWounds[i];
          if (wound.w <= 0.0) break;
          vec3 dv = vL - wound.xyz;
          float blob = 1.0 - smoothstep(wound.w * 0.5, wound.w, length(dv));
          float down = wound.xyz.y - vL.y, along = clamp(down / (wound.w * ${WOUND_RUN.toFixed(1)}), 0.0, 1.0);
          float ragged = texture2D(uCrumple, vec2(0.37 * wound.x + 0.61 * wound.z + 0.5, vL.y * 6.0 + wound.y)).g;
          float width = wound.w * (0.5 - 0.3 * along) * (0.6 + 0.8 * ragged);
          float streak = step(0.0, down) * (1.0 - smoothstep(width * 0.4, width, length(dv.xz))) * (1.0 - smoothstep(0.4, 1.0, along));
          stain = max(stain, max(blob, streak) * (1.0 - smoothstep(wound.w * 0.12, wound.w * 0.4, pixel)));
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * ${vec3Expr(wear.woundTint)}, stain);
        gWearRough -= 0.3 * stain;
      }`;
}

// What the figure holds, alight: its surface takes the fire's colour in proportion to how much it burns.
const ITEM_TINT_COLOUR = `/* glsl */
      { float lit = vHeld * uActorBurn.w;
        if (lit > 0.001) diffuseColor.rgb *= mix(vec3(1.0), uActorBurn.rgb, lit); }`;

// An item that burns with a dark fire is soot and not polished metal: it keeps little of either.
const ITEM_TINT_SHEEN = `/* glsl */
          { float lit = vHeld * uActorBurn.w;
            if (lit > 0.001) { metalnessFactor *= 1.0 - 0.75 * lit; roughnessFactor = mix(roughnessFactor, 0.58, lit); } }`;

// Progressive per-actor dust (x), sweat sheen (y), blood spatter (z), and scorch soot (w) accumulated across a scene.
// On patterned bare skin (patternMask > 0), heavy cloth-crumple spatter blobs and wet-gloss drops are attenuated so body markings stay legible.
// `held`: dust lies over no more than so many times the surface's own brightness ([times, and the least]), as on skin and hair: pale dust in
// linear light is a dozen times as bright as dark skin, and a tenth of it would turn a dark face to chalk.
const actorWearSnippet = (smoothness, wear, patternMask = '0.0', held = null) => `/* glsl */
      if (dot(uActorWear, vec4(1.0)) > 0.001 && (${smoothness}) < 1.4) {
        vec3 wearSample = texture2D(uCrumple, vec2(atan(vL.x, vL.z) * 0.6366 + vL.y * 0.85, vL.y * 2.35)).rgb;
        float patFade = 1.0 - 0.88 * clamp(${patternMask}, 0.0, 1.0);
        float hemWeight = 1.0 - smoothstep(0.18, 1.08, vL.y);
        float shoulderWeight = smoothstep(1.15, 1.52, vL.y) * (1.0 - smoothstep(1.54, 1.72, vL.y));
        float dustMask = clamp(uActorWear.x * (0.34 + 0.66 * hemWeight + 0.24 * shoulderWeight) * (0.55 + 0.7 * wearSample.g), 0.0, 0.78);
        vec3 dustLaid = ${vec3Expr(wear.dustTint)} * (0.76 + 0.36 * wearSample.r);${
          held ? `\n        dustLaid = min(dustLaid, diffuseColor.rgb * ${shaderFloat(held[0])} + ${shaderFloat(held[1])});` : ''
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, dustLaid, dustMask);
        float torsoMask = smoothstep(0.45, 1.48, vL.y) * (1.0 - smoothstep(1.52, 1.78, vL.y));
        float spatter = smoothstep(0.66 - 0.26 * uActorWear.z, 0.86 - 0.22 * uActorWear.z, wearSample.r * 0.65 + wearSample.b * 0.45) * torsoMask * step(0.01, uActorWear.z) * patFade;
        diffuseColor.rgb = mix(diffuseColor.rgb, ${vec3Expr(wear.spatterTint)}, clamp(spatter * uActorWear.z * 1.15, 0.0, 0.88));
        float scorchMask = clamp(uActorWear.w * (0.35 + 0.65 * wearSample.b) * smoothstep(0.15, 1.55, vL.y), 0.0, 0.82);
        diffuseColor.rgb *= 1.0 - ${wear.scorchDarken} * scorchMask;
        float skinMask = clamp(${smoothness}, 0.0, 1.0);
        gWearRough = 0.14 * dustMask + 0.12 * scorchMask - 0.26 * uActorWear.y * skinMask * patFade - 0.32 * spatter * uActorWear.z;
      }`;

// Crisp view-space corneal catchlight and subtle wet tearline sheen on eye vertices (tagged above skin smoothness > 1.5).
const cornealCatchlightSnippet = (smoothness, wear) => `/* glsl */
        if ((${smoothness}) > 1.5) {
          vec3 viewDir = normalize(vViewPosition);
          vec3 keyHalf = normalize(viewDir + normalize(vec3(-0.26, 0.38, 0.89)));
          float specSpot = pow(max(dot(normal, keyHalf), 0.0), 56.0);
          float tearRim = pow(1.0 - clamp(dot(normal, viewDir), 0.0, 1.0), 3.0) * max(-normal.y, 0.0);
          float paintedGlint = smoothstep(0.82, 0.98, dot(diffuseColor.rgb, vec3(0.3333)));
          totalEmissiveRadiance += ${vec3Expr(wear.catchlightTint)} * (0.30 * specSpot + 0.16 * paintedGlint + 0.05 * tearRim);
        }`;

// After the surface's normal is known: turned down the folds' slopes.
const FOLD_RELIEF = `/* glsl */
        { vec3 fgx = dFdx(-vViewPosition), fgy = dFdy(-vViewPosition), f1 = cross(fgy, normal), f2 = cross(normal, fgx);
          float fdet = dot(fgx, f1);
          vec3 fn = abs(fdet) * normal - sign(fdet) * (gFold.x * f1 + gFold.y * f2); float fl = dot(fn, fn);
          if (fl > 1e-16) normal = fn * inversesqrt(fl); }`;

/**
 * What a scene leaves on a figure, for a surface that is not a garment's (person-skin.js): dust, blood, soot and its wounds,
 * with the uniforms and values they need declared.
 * @param {object} [wear] - Tints (DEFAULT_GARMENT_WEAR).
 * @param {string} [smoothness='1.0'] - 1 for skin; past 1.4, an eye, which takes none.
 * @returns {{ declarations: string, color: string }}
 */
function figureWear(wear = {}, smoothness = '1.0') {
  const tints = { ...DEFAULT_GARMENT_WEAR, ...wear };
  return {
    declarations: `/* glsl */
uniform sampler2D uCrumple;
uniform vec4 uActorWear, uActorWounds[${WOUNDS}];
float gWearRough = 0.0;`,
    color: `${actorWearSnippet(smoothness, tints, '0.0', DUST_ON_BODY)}\n${woundSnippet(smoothness, tints)}`,
  };
}

/**
 * GLSL stages for a standard material. The host supplies its object-space position vL, garment tag vSk and scalar relief gH, and may
 * say which way its surface faces in that space (`facing`, a GLSL expression) and how its skin, coats and cloth look (`living`, see
 * living-surface.js).
 *
 * @param {object} [options]
 * @param {number | string} [options.scale=1] How often the cloth's texture repeats in a metre: a number, or a shader expression.
 * @param {number} [options.threads=64] Threads of the weave across the texture, from which it is known how near they can still be
 *   seen.
 * @param {string} [options.smoothness='vSk'] The shader expression that holds the garment's tag.
 * @param {number} [options.textureSize=256] Texels along a side of the cloth's texture.
 * @param {Partial<typeof DEFAULT_GARMENT_FOLDS>} [options.folds] Changes to how cloth folds.
 * @param {object} [options.kinds] What each kind of garment is to the eye ({@link DEFAULT_GARMENT_KINDS}).
 * @param {number} [options.weaveTone] The brightness a smoothed weave is left at.
 * @param {object} [options.leather] How leather cracks and shines.
 * @param {object} [options.plateWear] How a plate's edges and faces wear.
 * @param {object} [options.mail] The rings of mail: how large, how deep, how bright.
 * @param {number} [options.leatherKind=3] Which of `kinds` is leather; -1 for none.
 * @param {number} [options.mailKind=4] Which is mail; -1 for none.
 * @param {number} [options.plateKind=5] Which is plate; -1 for none.
 * @param {number} [options.furKind=9] Which is the worn pelt of a beast; -1 for none.
 * @param {Partial<typeof DEFAULT_GARMENT_WEAR>} [options.wear] Changes to what dust, blood and soot look like.
 * @param {string} [options.patternMask='0.0'] A shader expression, 0 to 1: where the skin is painted or marked, so that spatter leaves
 *   it legible.
 * @param {boolean} [options.itemTint=false] Whether what the figure holds takes a tint of its own while it burns.
 * @param {boolean} [options.wounds=false] Whether the figure shows where it was struck.
 * @param {object} [options.living] Changes to skin, coats and hair (`rendering/materials/living-surface.js`).
 * @param {string | null} [options.facing=null] A shader expression for the way the surface faces.
 * @returns {{ declarations: string, color: string, normal: string, roughness: string, metalness: string, emissive: string }} The
 *   shader text for each stage.
 */
function garmentShader({
  scale = 1,
  threads = 64,
  smoothness = 'vSk',
  textureSize = 256,
  folds = DEFAULT_GARMENT_FOLDS,
  kinds = DEFAULT_GARMENT_KINDS,
  weaveTone = DEFAULT_WEAVE_TONE,
  leather = DEFAULT_LEATHER,
  plateWear = DEFAULT_PLATE_WEAR,
  mail = DEFAULT_MAIL,
  leatherKind = 3,
  mailKind = 4,
  plateKind = 5,
  furKind = KIND.fur,
  wear = {},
  patternMask = '0.0',
  itemTint = false,
  wounds = false,
  living = {},
  facing = null,
} = {}) {
  const sampleArea = (textureSize * textureSize).toFixed(1);
  const weaveScale = typeof scale === 'number' ? scale.toFixed(4) : scale;
  const resolvedFolds = { ...DEFAULT_GARMENT_FOLDS, ...folds };
  const resolvedWear = { ...DEFAULT_GARMENT_WEAR, ...wear };
  const resolvedLeather = { ...DEFAULT_LEATHER, ...leather };
  const resolvedPlate = { ...DEFAULT_PLATE_WEAR, ...plateWear };
  const resolvedMail = { ...DEFAULT_MAIL, ...mail };
  const alive = livingSurface({ smoothness, facing, weaveTone, furKind, look: living });
  return {
    declarations: `${foldPars(itemTint, wounds)}\n${alive.declarations}`,
    color: `/* glsl */
      gH = mix(gH, 0.5, smoothstep(0.15, 0.45, length(fwidth(vViewPosition)) * ${weaveScale} * ${threads.toFixed(1)}));
      ${alive.skin}
      ${garmentFoldsSnippet({
        folds: resolvedFolds,
        kinds,
        weaveTone,
        leather: resolvedLeather,
        plateWear: resolvedPlate,
        mail: resolvedMail,
        leatherKind,
        mailKind,
        plateKind,
        furKind,
        sampleArea,
      })}
      ${alive.cloth}
      ${actorWearSnippet(smoothness, resolvedWear, patternMask)}
      ${wounds ? woundSnippet(smoothness, resolvedWear) : ''}
      ${itemTint ? ITEM_TINT_COLOUR : ''}
${alive.light}
`,
    normal: FOLD_RELIEF,
    roughness: alive.roughness,
    metalness: garmentSheenSnippet(kinds, itemTint),
    emissive: cornealCatchlightSnippet(smoothness, resolvedWear),
  };
}
export { DEFAULT_GARMENT_FOLDS, DEFAULT_GARMENT_KINDS, DEFAULT_GARMENT_WEAR, figureWear, garmentShader };
