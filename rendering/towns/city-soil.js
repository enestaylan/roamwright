/**
 * Grass, earth and gravel in the surface shader of a town. Loose leaves and needles lie in world metres, so a cut across a
 * bed never cuts their pattern. Their edges soften with the footprint of a pixel and the smaller needles go first.
 *
 * @level matter
 * @module
 */
import { GRASS_LITTER, OWN_EARTH, SURFACE } from '../../geometry/builder/city-surface.js';

/** The soil branch of `cityColour`, with opt-in `GRASS_LITTER` on turf. */
export const citySoil = /* glsl */ `
    // a second read of another scale and turn, so that no clump comes again where the first one's tile does; a lawn is drier here and lusher there
    float clump = mid.r; if (afar < 1.0) clump = mix(0.5 * (mid.r + texture2D(uDetail, turned * 0.233 + own.yx).g), 0.5, afar);
    tone *= (0.7 + 0.6 * clump) * (0.6 + 0.8 * fine.g) * (0.72 + 0.56 * broad.r); relief = fine.g; cityRough = 0.97; cityStands = 0.02;
    if (kind == ${SURFACE.grass}) tone *= mix(vec3(1.09, 1.02, 0.86), vec3(0.93, 1.0, 0.9), smoothstep(0.34, 0.66, vast.g * 0.55 + broad.b * 0.3 + clump * 0.15));
    if (kind == ${SURFACE.grass} && vSeen.x > 0.02) {
      // where feet go it is thin and strawy first, then in patches bare: pale trodden earth with grit in it, and tufts that have held on
      float trod = vSeen.x * 1.15 + (clump - 0.5) * 0.75 + (broad.g - 0.5) * 0.35, bare = smoothstep(0.52 - 0.14 * afar, 0.68 + 0.14 * afar, trod), thin = smoothstep(0.2, 0.55, trod);
      // the turf's colour is already its cover's, straw and earth together: the more so the wider it is worn
      vec3 dust = mix(vec3(0.235, 0.182, 0.122), body, seed == ${OWN_EARTH}.0 ? smoothstep(0.3, 0.62, vSeen.x) : 0.0);
      body = mix(body * mix(vec3(1.0), vec3(1.28, 1.08, 0.86), thin), dust, bare); tone = mix(tone, vec3((0.78 + 0.3 * broad.r) * (0.8 + 0.4 * fine.g) * (0.86 + 0.28 * mid.g)), bare);
    }
    if (kind == ${SURFACE.grass} && (seed == ${GRASS_LITTER.needles}.0 || seed == ${GRASS_LITTER.leaves}.0) && pixel < (seed == ${GRASS_LITTER.needles}.0 ? 0.013 : 0.035)) {
      bool pine = seed == ${GRASS_LITTER.needles}.0;
      float cell = pine ? 0.137 : 0.245;
      vec2 grid = askew / cell, id = floor(grid);
      // One hash per cell gives the offsets, angle and length together.
      vec3 rnd = fract(id.xyx * vec3(0.1031, 0.1030, 0.0973));
      rnd += dot(rnd, rnd.yzx + 33.33);
      rnd = fract((rnd.xxy + rnd.yzz) * rnd.zyx);
      float pick = rnd.z, spin = rnd.y;
      // Keep the whole blade inside its cell. Offset and turn it independently of the other leaves.
      vec2 p = (fract(grid) - 0.5 + (rnd.xy - 0.5) * (pine ? 0.25 : 0.52)) * cell;
      vec2 axis = normalize(vec2(rnd.x - 0.5, fract(pick * 13.13) - 0.5) + 0.00001);
      float u = dot(p, axis), v = dot(p, vec2(-axis.y, axis.x)), length_ = 0.032 + 0.015 * pick;
      float t = u / length_, bend = v + 0.003 * t * t, edge = max(0.0, 1.0 - t * t);
      // Two needles from a single sheath, or a folded leaf with a pointed tip and a pale midrib.
      float across = pine ? abs(abs(bend) - (u + length_) * 0.09) : abs(bend);
      float width = pine ? 0.0014 : edge * (0.014 + 0.009 * spin) * (1.0 - 0.25 * t);
      float shape = max(across - width, abs(u) - length_);
      float mask = clamp(0.5 - shape / pixel, 0.0, min(1.0, 2.0 * width / pixel));
      float drift = smoothstep(0.32, 0.68, mid.b * 0.45 + broad.g * 0.55 + (pine ? 0.16 : 0.0) - pick * 0.27 - 0.3 * vSeen.x);
      float fade = drift * (1.0 - smoothstep(0.004, pine ? 0.013 : 0.035, pixel));
      vec3 dry = mix(vec3(0.105, 0.049, 0.017), vec3(0.48, 0.295, 0.106), fract(spin * 17.1));
      if (!pine) dry *= 0.82 + 0.29 * step(0.0, bend) + 0.34 * cityJoint(across, 0.0008, pixel);
      tone *= 1.0 - 0.35 * fade * (1.0 - smoothstep(0.0, 0.004 + pixel, shape));
      body = mix(body, dry, mask * fade);
    }
`;
