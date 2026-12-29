/**
 * Procedural GLSL fragment snippets for sloped and tiled roofs, foliage crowns, bedded rock, moss/lichen, and weathered walls.
 * All snippets expect the projected surface varyings (`vL`, `vLN`, `vHalf`, `vSeed`, `vCW`)
 * and `uTex` / `gH` provided by `createSurfaceMaterialFactory`.
 *
 * @level part
 * @module
 */

import { barkColorGLSL } from './bark-color.js';
import { oldPlasterGLSL } from './old-plaster.js';
import { groundDustGradient, softer, turned } from './surface-projection.js';

/**
 * Simple sloped roof projection snippet for distant pitched roofs.
 *
 * @param {{ scale: string, gain: string }} options
 * @returns {string} GLSL snippet for `#include <map_fragment>`.
 */
export function roofColorGLSL({ scale, gain }) {
  return `/* glsl */
      vec2 ruv = abs(vLN.y) > 0.15 ? vec2(vL.z + vSeed, abs(vL.x) * 1.3 + vL.y) : vL.xy;
      vec3 tx = texture2D(uTex, ruv * ${scale}).rgb; gH = dot(tx, vec3(0.333));
      diffuseColor.rgb *= tx * ${gain};`;
}

/**
 * Detailed roof-tile snippet: courses aligned down each roof slope regardless of orientation,
 * each tile its own tone, weathering blotches, relaid tile patches, rainwater dirt streaks, and north-slope lichen.
 *
 * @param {{ scale: string, gain: string }} options
 * @returns {string} GLSL snippet for `#include <map_fragment>`.
 */
export function tileRoofColorGLSL({ scale, gain }) {
  return `/* glsl */
      vec3 tn = normalize(vLN); float ts = length(tn.xz); vec2 td = ts > 0.05 ? tn.xz / ts : vec2(1.0, 0.0);
      vec2 ruv = vec2(dot(vL.xz, vec2(-td.y, td.x)), vL.y / max(ts, 0.25));                      // tile courses follow the slope, whatever way the roof faces
      vec3 tx = texture2D(uTex, ruv * ${scale}).rgb; gH = dot(tx, vec3(0.333));
      float blot = texture2D(uTex, vL.xz * 0.0137).g;
      diffuseColor.rgb *= tx * ${gain} * (0.74 + 0.5 * blot);
      { vec2 tp = ruv * ${scale} * vec2(10.0, 12.0), tw = fwidth(tp); float row = floor(tp.y); tp.x += 0.5 * mod(row + 1.0, 2.0);                 // each tile of the texture's rows (surface-textures.js's roofTiles), by its own place on the roof:
        float tk = fract(sin(dot(vec2(floor(tp.x), row), vec2(41.3, 289.1))) * 43758.5453), tk2 = fract(tk * 23.7);                               // no two from the same firing, some sunk into their neighbours' shade, a few pale with age
        vec3 own = mix(vec3(0.84, 0.86, 0.9), vec3(1.16, 1.1, 1.04), tk) * mix(1.0, 0.5, step(0.965, tk2)) * mix(1.0, 1.28, step(tk2, 0.05));
        diffuseColor.rgb *= mix(own, vec3(1.0), smoothstep(0.35, 0.9, max(tw.x, tw.y)));
        gH = mix(gH, 0.5, smoothstep(0.2, 0.5, max(tw.x, tw.y))); }                                                                              // courses of two to five pixels: what they rise from one pixel to the next is then chance, and the light on them would flicker
      { vec2 pq = vec2(ruv.x * 0.37, ruv.y * 0.55) + vec2(blot * 1.7, floor(ruv.x * 0.37) * 0.37), pc = floor(pq), pf = fract(pq);                 // runs of tiles relaid after a leak: newer and redder, or odd dark ones
        float pr = fract(sin(dot(pc, vec2(41.3, 289.1))) * 43758.5453), pr2 = fract(pr * 17.3);
        float relaid = step(0.8, pr) * step(pf.x, 0.3 + 0.6 * pr2) * step(pf.y, 0.25 + 0.65 * fract(pr * 5.7));
        diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.3, 1.05, 0.88), vec3(0.64, 0.66, 0.7), step(0.5, pr2)), relaid);
        diffuseColor.rgb *= 0.8 + 0.36 * texture2D(uTex, vec2(ruv.x * 0.83, ruv.y * 0.027)).r;                                                    // dirt washed down the slope
        float lich = smoothstep(0.56, 0.8, texture2D(uTex, vL.xz * 0.043 + 0.31).r * (0.84 + 0.3 * max(-tn.z, 0.0)) + 0.12 * (1.0 - blot));       // lichen, thickest on slopes that face north
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.21, 0.22, 0.1) * (0.5 + tx.g), lich * 0.42 * step(0.05, ts)); }`;
}

/**
 * Foliage colour: a leaf card (`vCard.z` 1, its place in the leaf atlas in `vCard.xy`, `leafCardGLSL`) is cut out of the atlas
 * `uLeafCards` (tone, coverage), toned leaf by leaf, and warmed where it faces the sun; solid foliage (`vLeaf` 1) is shaded by the triplanar texture and cut
 * ragged at its grazing rims and between its sprays; wood wears its bark (`vBark`: its place on the bark and `barkCode`, cut
 * from the texture array `uBark`), or, where it has none, is shaded by the same texture as the foliage.
 *
 * @param {{ scale: string, farLeaves?: boolean }} options `farLeaves`: a card drawn smaller than its picture is not thinned at all: there the
 *   picture's texels hold little more than what draws them, so that whatever asks for more takes the crown away.
 * @returns {string} GLSL snippet for `#include <map_fragment>`.
 */
export function foliageColorGLSL({ scale, farLeaves = false }) {
  const far = farLeaves
      ? `vec2 cardStep = fwidth(vCard.xy) * vec2(textureSize(uLeafCards, 0));
        float small = smoothstep(1.0, 3.0, max(cardStep.x, cardStep.y));
        `
      : '',
    least = farLeaves ? 'mix(0.5, 0.36, small)' : '0.5',
    thinned = farLeaves ? '(1.02 - 0.52 * smoothstep(0.03, 0.26, facing)) * (1.0 - small)' : '1.02 - 0.52 * smoothstep(0.03, 0.26, facing)';
  return `/* glsl */
#ifdef FLAT_SHADED
      vec3 foliageViewN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
#else
      vec3 foliageViewN = normalize(vNormal);
#endif
      if (vCard.z > 0.5) {
        vec2 leafTexel = texture2D(uLeafCards, vCard.xy).rg;
        // the leaves of the card, and the sky between them; a card is written on both faces, so under a material that draws both
        // sides only the face turned to the eye is drawn
        ${far}if (leafTexel.g < ${least} || !gl_FrontFacing) discard;
        // a spray is no board: one seen along its plane thins out to nothing before its edge would show as a line
        vec3 cardWay = cross(dFdx(vViewPosition), dFdy(vViewPosition));
        float facing = abs(dot(cardWay, vViewPosition)) * inversesqrt(max(dot(cardWay, cardWay) * dot(vViewPosition, vViewPosition), 1e-20));
        if (leafTexel.g < ${thinned}) discard;
        float tone = leafTexel.r * 1.275;      // a leaf's own tone, 1 for an average leaf
        gH = 0.5;                              // no relief: the tone jumps at every leaf's edge, and its slopes would scatter the
                                               // card's normals; the card's own bent and cupped normals carry the light
        diffuseColor.rgb *= 0.2 + 1.1 * tone;
        #if NUM_DIR_LIGHTS > 0
          // a leaf turned to the sun is lighter and yellower (its waxy face, and the light through the leaves over it), one
          // turned away cooler and darker, with a soft turn between
          float sunward = smoothstep(-0.35, 0.85, dot(foliageViewN, directionalLights[0].direction));
          diffuseColor.rgb *= mix(vec3(0.86, 0.92, 1.0), vec3(1.1, 1.08, 0.84), sunward);
        #endif
      } else if (vBark.z > 0.5) {
${barkColorGLSL}      } else {
      vec3 bw = abs(vLN); bw *= bw; bw /= (bw.x + bw.y + bw.z);
      vec3 tp = vL + vSeed;
      vec2 nf = texture2D(uTex, tp.zy * ${scale}).rg * bw.x + texture2D(uTex, tp.xz * ${scale}).rg * bw.y + texture2D(uTex, tp.xy * ${scale}).rg * bw.z;
      float n = nf.x;
      gH = n;
      if (vLeaf > 0.5) {
        float rim = 1.0 - abs(dot(normalize(vViewPosition), foliageViewN));
        float n2 = nf.y;
        if (n < rim * rim * 1.05 - 0.1 || n * 0.6 + n2 * 0.4 < 0.2 + rim * 0.12) discard;      // ragged silhouette, and gaps between the leaf sprays
        diffuseColor.rgb *= 0.42 + n * 0.9 + n2 * 0.35;
      } else diffuseColor.rgb *= 0.62 + n * 0.75;
      }`;
}

const CARD_GLOW = 0.35; // a leaf card's glow with the sun straight behind it, beside the sun's own light on its face
const CARD_SHEEN = 0.12; // and the sun's light on a card it reaches, besides the plain diffuse light
/**
 * The sun on a leaf card (leaf-cards.js). Cut-out shadows leave a backlit crown dark inside, with yellow-green light at its thin
 * edges and gaps; sunlit faces also catch a warm sheen. The shadow already looked up for those faces is used again (`sunSeen`,
 * far-shadow.js), so that only a backlit card needs a look of its own.
 *
 * @param {boolean} matte Whether the material's light is the matte one (`patchMatteSurfaceLight`), where `sunSeen` is always known.
 * @returns {string} GLSL added to `outgoingLight`.
 */
export const leafCardGlowGLSL = matte => /* glsl */ `
      #if NUM_DIR_LIGHTS > 0
      if (vCard.z > 0.5) {
        float sunOn = max(dot(normal, directionalLights[0].direction), 0.0);${
          matte
            ? ' sunOn *= sunSeen;'
            : `
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( HAS_SUN_SHADOW )
          if (receiveShadow && sunOn > 0.0) sunOn *= sunSeen;
        #endif`
        }
        outgoingLight += diffuseColor.rgb * vec3(1.0, 1.0, 0.85) * directionalLights[0].color * (sunOn * ${CARD_SHEEN.toFixed(2)});
        float against = max(-dot(normalize(vViewPosition), directionalLights[0].direction), 0.0);
        if (against > 0.05) {
          float reached = 1.0;
          #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( HAS_SUN_SHADOW )
            if (receiveShadow) reached = sunOn > 0.0 ? sunSeen : sunShadow();
          #endif
          outgoingLight += diffuseColor.rgb * vec3(1.0, 1.15, 0.45) * directionalLights[0].color * (against * against * ${CARD_GLOW.toFixed(2)}) * reached * uSunLight;
        }
      }
      #endif`;

/**
 * Horizontal bedding laminae for sedimentary rock faces, fading via `fwidth` before sub-pixel aliasing.
 * Accepts either a fixed number of laminae per metre or a uniform GLSL expression (skipped when `<= 0`).
 *
 * @param {number | string} beds Laminae per metre or GLSL uniform expression.
 * @returns {string} GLSL snippet appended after `triplanarColor`.
 */
export function beddedRockGLSL(beds) {
  const expr = typeof beds === 'string' ? beds : beds.toFixed(2);
  const open = typeof beds === 'string' ? `if (${expr} > 0.0) {` : '{';
  return `
      ${open} // laminae of a bedded rock, o.beds to the metre, wandering a little: on its faces, not on what faces the sky. Each fades
        // as it nears a pixel's height, so a far face is even, not striped; they part unevenly and die out along the rock, or a tall face reads as corduroy
        vec3 lay = texture2D(uTex, vec2(vL.x + vL.z, vL.y * 0.2) * 0.031).rgb; float ly = vL.y * ${expr} + 1.7 * lay.g + 0.8 * sin(vL.y * ${expr} * 1.9 + 5.0 * lay.b);
        float lam = sin(ly * 6.2832) * smoothstep(-0.12, 0.2, lay.r - lay.b + 0.35 * sin(vL.y * 0.83 + 9.0 * lay.g)) * (1.0 - smoothstep(0.05, 0.18, fwidth(ly))) * (1.0 - smoothstep(0.45, 0.8, abs(vLN.y)));
        diffuseColor.rgb *= 1.0 + 0.07 * lam;
        gH += 0.18 * lam; }`;
}

/**
 * Secondary close-range triplanar grain so large stone and rock faces keep fine detail at walking height.
 * Guarded by `${fineScale} > 0.0` so materials without fine grain share one program with zero extra texture reads.
 *
 * @param {string} fineScale GLSL expression for the fine grain scale.
 * @param {string} [level] GLSL float, 1 where the piece lies along the ground and its grain with it.
 * @param {string} [athwart] GLSL float, 1 where it lies along x, so that the grain of its level faces runs that way.
 * @param {boolean} [own] Whether the grain is a tile of its own (`uGrain`): a surface with joints, whose own tile read smaller would show little stones
 *   within its stones, keeps its relief then.
 * @returns {string} GLSL snippet appended after `triplanarColor`.
 */
export function fineGrainGLSL(fineScale, level = '', athwart = '', own = false) {
  const tile = own ? 'uGrain' : 'uTex';
  return `
      if (${fineScale} > 0.0) {
        float fk = 1.0 - smoothstep(6.0, 45.0, length(vViewPosition));
        if (fk > 0.0) {
          vec3 fp = vL * ${fineScale} + 0.37;
          float f = dot(texture2D(${tile}, ${turned('fp.zy', level)}${softer(level)}).rgb * bw.x + texture2D(${tile}, ${turned('fp.xz', athwart)}).rgb * bw.y + texture2D(${tile}, ${turned('fp.xy', level)}${softer(level)}).rgb * bw.z, vec3(0.333));
          diffuseColor.rgb *= mix(1.0, 0.6 + 0.8 * f, fk * 0.75);
          ${own ? 'gH += (f - 0.5) * 0.5 * fk;' : 'gH = mix(gH, 0.35 * gH + 0.9 * f, fk);'} } }`;
}

/**
 * Procedural moss cushions (tops, ledges, damp north faces, wall feet, and mortar joints) and pale lichen rosettes.
 * Guarded by `${moss} > 0.0` so unmossed surfaces share one program with zero extra texture reads.
 *
 * @param {{ scale: string, moss: string, tagged?: boolean | string }} options
 * @returns {string} GLSL snippet appended after `triplanarColor`.
 */
export function mossAndLichenGLSL({ scale, moss, tagged = false }) {
  const footExpr =
    typeof tagged === 'string'
      ? `${tagged} > 0.5 ? (1.0 - smoothstep(0.1, 1.4, wallHeight)) * step(abs(vLN.y), 0.5) : 0.0`
      : tagged
        ? '(1.0 - smoothstep(0.1, 1.4, wallHeight)) * step(abs(vLN.y), 0.5)'
        : '0.0';
  return `
      if (${moss} > 0.0) { float upf = smoothstep(0.55, 0.95, vLN.y);                                              // what faces the sky;
        float north = smoothstep(0.1, 0.8, -vLN.z) * (1.0 - upf);                               // a face turned from the sun (north is -z);
        float foot = ${footExpr};   // the foot of a wall, wet from the ground or the water
        float damp = max(north * 0.75, foot);                                                    // the faces that stay wet; a top dries between rains and is walked on
        vec3 bj = abs(vLN); vec2 fuv = bj.y > 0.5 ? vL.xz : (bj.x > 0.5 ? vL.zy : vL.xy), juv = fuv * ${scale};
        // the joints and pits: where the stone is darker than round it. The texture's own blur (its coarser levels) takes them away
        // as they near a pixel, so they never turn to stipple
        float joint = clamp(dot(texture2D(uTex, juv, 4.0).rgb - texture2D(uTex, juv, 1.5).rgb, vec3(0.333)) * 7.0, 0.0, 1.0);
        // patches a metre or two across with ragged edges: differences of the texture with itself, so as patchy whatever its brightness
        float mn = 0.5 + 2.2 * (texture2D(uTex, fuv * 0.061 + 0.17).g - texture2D(uTex, fuv * 0.043 + 0.61).r)
                       + 0.5 * (texture2D(uTex, fuv * 0.23 + 0.53).r - texture2D(uTex, fuv * 0.19 + 0.2).g);
        vec3 tint = vec3(1.0);                                                                  // the vertex colour laid on after this: moss and lichen keep their own
        #ifdef USE_COLOR
          tint = max(vColor.rgb, vec3(0.08));
        #endif
        float body = smoothstep(0.04, 0.14, dot(tint, vec3(0.333)));                           // none on iron, soot or a dark opening
        float moss = smoothstep(0.62 - 0.3 * damp, 0.88 - 0.3 * damp, mn) * (0.3 + 0.7 * max(damp, upf * 0.6));   // cushions on tops and ledges, spreading over the damp faces,
        moss = max(moss, joint * smoothstep(0.3, 0.6, mn) * (0.55 + 0.45 * max(damp, upf)));    // lines of it along the joints,
        moss = max(moss, foot * smoothstep(0.2, 0.5, mn + 0.3 * foot)) * body;                  // and a mat of it at the foot
        float lich = smoothstep(0.08, 0.16, texture2D(uTex, fuv * 0.071 + 0.4).b - texture2D(uTex, fuv * 0.113 + 0.7).b) * (1.0 - upf) * (1.0 - foot) * body;   // pale rosettes on the drier faces
        vec3 mossC = mix(vec3(0.08, 0.13, 0.02), vec3(0.17, 0.18, 0.05), smoothstep(0.45, 0.9, mn) * (1.0 - damp));   // deep green where wet, drying olive where not
        diffuseColor.rgb = mix(diffuseColor.rgb, mossC * (0.7 + 0.6 * tx.g) / tint, moss * ${moss});
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.32, 0.22) * (0.85 + 0.3 * tx.r) / tint, lich * ${moss} * 0.5); gH -= moss * ${moss} * 0.2; }`;
}

/**
 * Tagged wall weathering: rain runs, rising damp tide line and salt fringe, ground dust gradient,
 * optional worn limewash patches, and optional city lamp/window bounce at night.
 *
 * @param {object} options
 * @param {boolean | string} [options.wash=false] Include worn limewash patches and sill rain runs (boolean or uniform expression `> 0.5`).
 * @param {string | [number, number, number]} options.dustTint Ground dust tint RGB expression or tuple.
 * @param {boolean} [options.lampWash=true] Sample city lamp map and ambient wash at night.
 * @param {string} [options.gas='uMore.y'] GLSL expression for lamp wash gain.
 * @param {string | null} [options.enabled=null] Optional uniform GLSL expression (`> 0.5`) gating the whole block.
 * @returns {string} GLSL snippet appended after `triplanarColor`.
 */
export function weatheredWallGLSL({ wash = false, dustTint, lampWash = true, gas = 'uMore.y', enabled = null }) {
  const washOpen = typeof wash === 'string' ? `if (${wash} > 0.5) {` : wash ? '{' : null;
  const washBlock = washOpen ? oldPlasterGLSL(washOpen) : '';
  const lampBlock = lampWash
    ? `      if (uNight > 0.0) { vec2 lm = cityLight(vL.xz + vLN.xz * 1.6);
        float lampWy = uGasWash > 0.5 ? vWy : wallHeight;                    // a kit the gas does not wash is tagged 1000 m down (kit-frame.js): where the map's lamps are lanterns, they light it all the same
        gGlow = (0.3 * exp(-max(vWy, 0.0) * 0.28) * gasHere() + localLampGlow(lm.r, lampWy)) * (0.5 + gH) * ${gas};      // a faint wash over the gaslit city, and real light where a lamp stands
        gWindow = lm.g * exp(-max(vWy - 0.6, 0.0) * 0.7) * step(abs(vLN.y), 0.5); }                                          // and the foot of a wall takes the warm light of a lit window across the lane`
    : '';
  const body = `
      { float upr = step(abs(vLN.y), 0.5);
        float run = texture2D(uTex, vec2((vL.x + vL.z) * 0.52, vL.y * 0.019)).g;                 // rain runs: narrow across a wall, long down it
        float lip = texture2D(uTex, vec2(vL.x - vL.z, 0.31) * 0.047).r;                          // damp rises from the ground to an uneven tide line, and grimes the foot of the wall
        float tl = 0.55 + 0.9 * lip + 0.22 * texture2D(uTex, vec2(vL.x - vL.z, 0.7) * 0.41).g;        // the tide line wanders along the wall
        float damp = (1.0 - smoothstep(tl - 0.16, tl + 0.03, wallHeight)) * upr, salt = (1.0 - smoothstep(0.0, 0.07, abs(wallHeight - tl - 0.02))) * upr;
        diffuseColor.rgb *= (0.84 + 0.32 * texture2D(uTex, vec2(vL.x + vL.z, vL.y) * 0.0193).r) * (1.0 - 0.3 * smoothstep(2.6, 0.0, wallHeight)) * mix(1.0, 0.8 + 0.42 * run, upr);   // weather stains, grime rising from the street
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.47, 0.43, 0.35) * (0.75 + 0.5 * tx.g), damp * 0.85);    // wet and grimed below it, mottled
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.6, 0.55), salt * 0.22); }                                           // a pale fringe of salts where it dries
${groundDustGradient({ height: 'wallHeight', dustTint })}${washBlock}${lampBlock}`;
  return enabled ? `\n      if (${enabled} > 0.5) {${body}\n      }` : body;
}

/**
 * Optional city lamp-map and ambient street-lamp wash declarations for architectural surfaces.
 *
 * @param {{ includeCityLight?: boolean }} [options]
 * @returns {string} GLSL uniform and helper declarations.
 */
export function lampWashGLSL({ includeCityLight = false } = {}) {
  return (
    '\nuniform vec4 uLampR; uniform float uGasWash; float gasHere() { vec2 g = (vCW - uLampR.xy) * uLampR.zw; return uGasWash * step(0.0, g.x) * step(g.x, 1.0) * step(0.0, g.y) * step(g.y, 1.0); }' +
    (includeCityLight
      ? `/* glsl */
          vec2 cityLight(vec2 xz) {
            vec2 uv = (xz - uLampR.xy) * uLampR.zw;
            return uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 ? texture2D(uLampMap, uv).rg : vec2(0.0);
          }
          float localLampGlow(float light, float height) {
            return 2.3 * light * exp(-max(height - 2.5, 0.0) * 0.21);
          }`
      : '')
  );
}
