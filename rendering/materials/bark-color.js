/**
 * The bark of a tree in the shader that draws plants: which kind it is, its colour and its relief.
 *
 * @level matter
 * @module
 */

/**
 * GLSL for a tree's bark, inside the foliage colour (`foliageColorGLSL`): the kind of bark `vBark` names, cut from the texture array
 * `uBark` (relief, tone), its inner bark warm where the outer has parted, moss on the sides that stay wet and lichen above it.
 * It sets `diffuseColor` and the relief `gH`.
 */
export const barkColorGLSL = /* glsl */ `        float barkKind = floor(vBark.z), mossy = (fract(vBark.z) - 0.05) / 0.9;
        vec2 bark = texture(uBark, vec3(vBark.xy, barkKind - 1.0)).rg;
        vec3 at = vL + vSeed;
        vec2 broad = texture2D(uTex, vec2(at.x + at.z, at.y * 0.4) * 0.19).rg, fine = texture2D(uTex, vec2(at.x - at.z, at.y) * 0.9).rg;
        gH = bark.r;
        float tone = bark.g * 1.594;                                            // 1 where the bark is the tree's own colour
        diffuseColor.rgb *= tone * (0.8 + 0.4 * broad.r);
        diffuseColor.rgb *= mix(vec3(1.12, 0.94, 0.8), vec3(0.98, 1.0, 1.02), smoothstep(0.1, 0.6, bark.r));   // the inner bark, where the outer has parted, is warm; what has long stood in the weather grey
        // moss where rain runs down and the sun seldom comes: the north side, the upper side of limbs, the foot; lichen in pale scabs above it
        float wet = 0.5 - 0.5 * normalize(vLN + vec3(0.0, 0.0, 1e-4)).z, over = max(vLN.y, 0.0);
        float grown = mossy * (0.42 * wet + 0.7 * over + 0.5 * exp(-max(vL.y, 0.0) * 1.1)) * smoothstep(0.25, 0.65, 0.5 * broad.g + 0.5 * fine.r + 0.25 * bark.r);
        float moss = smoothstep(0.16, 0.36, grown);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.115, 0.028) * (0.55 + 0.9 * fine.g), moss * 0.85);
        gH = mix(gH, 0.55 + 0.4 * fine.r, moss * 0.8);
        float scab = mossy * smoothstep(0.62, 0.7, fine.r * 0.6 + broad.r * 0.42) * (1.0 - moss) * smoothstep(0.3, 0.6, bark.r);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.36, 0.29), scab * 0.6);
`;
