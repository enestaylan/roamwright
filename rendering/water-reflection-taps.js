/**
 * One planar-reflection tap for the water shader. The fitted mirror draws only `uReflPart`; outside it, clear-sentinel or
 * clamped edge texels must not become a hard reflection. Coverage falls back smoothly to the analytic sky.
 */
export const WATER_REFLECTION_TAP = /* glsl */ `
      void accumulateReflTap(vec2 baseUv, float offsetY, float weight, inout vec3 sumColor, inout float sumWeight) {
        vec2 edge = smoothstep(uReflPart.xy, uReflPart.xy + 0.02, baseUv) *
          (1.0 - smoothstep(uReflPart.zw - 0.02, uReflPart.zw, baseUv));
        float covered = edge.x * edge.y;
        vec3 tap = texture2D(uRefl, clamp(baseUv + vec2(0.0, offsetY), 0.003, 0.997)).rgb;
        if (covered > 0.0 && tap.r >= 0.0 && tap.g >= 0.0 && tap.b >= 0.0 && tap.r < 200.0 && tap.g < 200.0 && tap.b < 200.0) {
          sumColor += min(tap, vec3(24.0)) * weight * covered;
          sumWeight += weight * covered;
        }
      }
`;
