/**
 * Old limewashed plaster on a tagged wall (`weatheredWallGLSL`): a coat laid by hand, so its face swells and dips; worn thin in
 * patches; made good here and there with a newer mix; cracked in hairlines; and on the older houses fallen from the bricks
 * under it, mostly near the street. How old a house's coat is comes from its walls' own colour, so no two neighbours of
 * different colours have aged alike, and nothing is stored for it.
 *
 * @level matter
 * @module
 */

/** One hash of a cell of the wall, in 0..1. */
const CELL = v => `fract(sin(dot(${v}, vec2(41.3, 289.1))) * 43758.5453)`;

/**
 * The coat itself, laid after a wall's stains. Expects `uTex` (the plaster), `tx`, `gH`, `gTilt`, `wallHeight` and the projected
 * varyings; writes `diffuseColor`, `gH` and `gTilt` (how the face leans there, in the wall's own frame).
 * @param {string} open - The GLSL that opens the block (`if (...) {` or `{`).
 * @returns {string} GLSL snippet.
 */
export const oldPlasterGLSL = open => `
      ${open} float upr = step(abs(vLN.y), 0.5);
        vec2 wn = normalize(vLN.xz + vec2(1e-5, 0.0)); vec2 wv = vec2(dot(vL.xz, vec2(wn.y, -wn.x)), vL.y);      // metres along the wall and up it, whatever way it faces
        vec3 tint = vec3(1.0);                                                                  // the wall's colour, laid on after this
        #ifdef USE_COLOR
          tint = max(vColor.rgb, vec3(0.03));
        #endif
        float age = fract(sin(dot(floor(tint * 255.0 + 0.5), vec3(12.99, 78.23, 37.72))) * 43758.5453), spent = fract(age * 17.31);
        spent *= spent;                                                                         // few houses are let go; most are only a little worn
        float n1 = texture2D(uTex, wv * 0.083 + 0.21).g, n2 = texture2D(uTex, wv * 0.061 + 0.58).r,
              n3 = texture2D(uTex, wv * 0.29 + 0.4).r, n4 = texture2D(uTex, wv * 0.23 + 0.1).g;
        float far = length(vViewPosition), broad = 2.0 * (n1 - n2), fine = 0.45 * (n3 - n4);
        // limewash worn through in patches a metre or two across, ragged as the moss's (differences of the texture with itself),
        // the render under it greyer and darker, with a shadowed lip where the coat stands proud; more of them near the street
        float pw = 0.5 + broad + fine + 0.1 * smoothstep(2.4, 0.4, wallHeight) + 0.09 * (age - 0.5);
        float worn = smoothstep(0.6, 0.64, pw) * upr, lip = smoothstep(0.56, 0.6, pw) * (1.0 - smoothstep(0.6, 0.63, pw)) * upr;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.7, 0.66, 0.6) * (0.75 + 0.4 * tx.r), worn * 0.85);
        diffuseColor.rgb *= 1.0 - 0.2 * lip;
        gH -= 0.15 * worn;
        { // a stretch made good with a newer mix, its edges feathered by the float: a shade lighter or greyer than the coat round it
          vec2 q = vec2(wv.x / 2.9 + age * 7.0, wv.y / 1.9 + spent * 3.0), c = floor(q); float k = ${CELL('c')}, k2 = fract(k * 13.7);
          vec2 d = abs(fract(q) - 0.5) * vec2(2.9, 1.9) - vec2(0.5 + 0.7 * k2, 0.3 + 0.45 * fract(k * 5.3));
          float made = (1.0 - smoothstep(-0.05, 0.05, max(d.x, d.y) + 0.9 * fine + 0.5 * broad)) * step(k, 0.1 + 0.16 * spent) * upr;
          diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.8, 0.82, 0.84), vec3(1.13, 1.12, 1.08), step(0.45, k2)), made * 0.8); }
        if (far < 32.0) { // cracks: from where a wall has moved a line wanders up it, dividing now and then, thinning to nothing at its ends
          vec2 q = wv / vec2(2.7, 3.3) + vec2(age * 5.0, spent * 9.0), c = floor(q); float k = ${CELL('c')}, k2 = fract(k * 17.3), k3 = fract(k * 7.7), y = fract(q.y) * 3.3;
          float span = 0.9 + 1.7 * k2, along = (y - 0.25 - 0.5 * k3) / span, px = fwidth(wv.x) + fwidth(wv.y);
          if (k < 0.2 + 0.4 * spent && along > 0.0 && along < 1.0) {
            float way = (k2 - 0.5) * 0.9 * y + 1.5 * (texture2D(uTex, vec2(wv.y * 0.13, k), 1.0).g - 0.78) + 0.32 * (texture2D(uTex, vec2(wv.y * 0.9, k2), 0.5).r - 0.78), x = (fract(q.x) - 0.5) * 2.7;
            float split = max(along - 0.4 - 0.3 * k3, 0.0) * span, thin = 0.0045 * (1.0 - along * along);
            float off = min(abs(x - way), split > 0.0 ? abs(x - way - (k3 < 0.5 ? 0.75 : -0.65) * split) : 9.0);
            diffuseColor.rgb *= 1.0 - 0.6 * clamp((thin + px - off) / px, 0.0, 1.0) * min(thin / px * 1.6, 1.0) * upr * (1.0 - smoothstep(16.0, 32.0, far)); } }
        // rain runs from sills and eaves: thin dark lines down the face, a few to a metre, fading out down their length
        // (they fade before a line nears a pixel, so a far wall does not stipple)
        float rn = smoothstep(0.74, 0.88, texture2D(uTex, vec2(wv.x * 1.7, wallHeight * 0.035)).g) * smoothstep(0.0, 0.6, fract(wallHeight / 3.1 + 0.15))
                 * (1.0 - smoothstep(0.02, 0.05, fwidth(wv.x)));
        diffuseColor.rgb *= 1.0 - 0.3 * rn * upr;
        // the coat gone from the bricks: where it was thinnest, first at the foot of the wall that the wet climbs
        float gone = 0.5 - broad + 1.1 * fine + 0.23 * spent + 0.16 * exp(-max(wallHeight, 0.0) * 0.8), edge = 0.95 - 0.1 * age;
        float bare = smoothstep(edge, edge + 0.025, gone) * upr;
        if (bare > 0.0) {
          vec2 b = wv / vec2(0.26, 0.088); float row = floor(b.y); b.x += 0.5 * mod(row, 2.0) + 0.13 * ${CELL('vec2(row, 7.0)')};
          vec2 f = abs(fract(b) - 0.5), a = fwidth(b), c = floor(b); float k = ${CELL('c')};
          float joint = max(smoothstep(0.44 - a.x, 0.48, f.x), smoothstep(0.38 - a.y, 0.46, f.y)); joint = mix(joint, 0.35, smoothstep(0.3, 0.9, a.y));
          vec3 brick = mix(vec3(0.38, 0.21, 0.115), tint * vec3(0.72, 0.54, 0.36), 0.5) * (0.7 + 0.55 * k) * (0.7 + 0.5 * tx.r);
          brick = mix(brick, vec3(0.34, 0.29, 0.22) * (0.55 + 0.4 * tx.g), joint);
          diffuseColor.rgb = mix(diffuseColor.rgb, brick / tint, bare);
          gH = mix(gH, 0.3 + 0.12 * k - 0.16 * joint, bare); }
        diffuseColor.rgb *= 1.0 - 0.35 * smoothstep(edge - 0.045, edge, gone) * (1.0 - bare) * upr;        // the broken lip of the coat, in its own shade
        { // the face swells and dips a finger's breadth to the metre: light raking along it finds every hollow
          float hand = (1.0 - smoothstep(50.0, 110.0, far)) * upr;
          if (hand > 0.0) {
            vec2 g = vec2(texture2D(uTex, wv * 0.083 + vec2(0.226, 0.21)).g, texture2D(uTex, wv * 0.083 + vec2(0.21, 0.226)).g) - n1;
            gTilt = (vec3(wn.y, 0.0, -wn.x) * g.x + vec3(0.0, g.y, 0.0)) * (-2.2 * hand * (0.7 + 0.6 * spent)); } } }`;

/** The lean of the face (`gTilt`), put into the lit normal: for `#include <normal_fragment_maps>`. */
export const wallTiltGLSL = `/* glsl */
        if (dot(gTilt, gTilt) > 0.0) normal = normalize(normal + (viewMatrix * vec4(gTilt, 0.0)).xyz);`;
