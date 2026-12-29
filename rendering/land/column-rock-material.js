/**
 * The look of columnar basalt and its broken stone near by: grain and grit, the joints across its columns and between them, wet
 * runs down its walls, rain standing on its floors, lichen, and frost at night. For the faces of `geometry/land/column-rock.js`.
 *
 * ```js
 * const basalt = columnRockMaterial({ texture });
 * scene.add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 8, 6), basalt));
 * ```
 *
 * @level matter
 * @need basalt columns with joints, lichen and wet runs
 * @module
 */

import * as THREE from 'three';

/**
 * Makes the material. Its geometry has, besides `position` and `normal`, `color` (linear, with the light that reaches into its
 * hollows already in it) and `aRock` (the four numbers of `columnRock`, normalized).
 *
 * @param {object} options
 * @param {THREE.Texture} options.texture - A repeating picture of stone made in code: grain in red, height in green, broad
 *   blotches in blue.
 * @param {{ value: number }} [options.night] - 0 by day to 1 by night: frost, and the open sky's faint light.
 * @param {{ value: number }} [options.wet] - 0 dry to 1 streaming: how much water runs down the walls.
 * @param {[number, number]} [options.lichen=[20, 90]] - Between these heights, in the geometry's own frame, lichen comes in.
 * @param {number} [options.joints=4] - Metres between the joints across a column.
 */
export function columnRockMaterial({ texture, night = { value: 0 }, wet = { value: 0.3 }, lichen = [20, 90], joints = 4 }) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  material.customProgramCacheKey = () => 'column-rock';
  material.onBeforeCompile = shader => {
    shader.uniforms.uStone = { value: texture };
    shader.uniforms.uNight = night;
    shader.uniforms.uWet = wet;
    const varying = 'varying vec3 vRockPoint; varying vec3 vRockNormal; varying vec4 vRock;';
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRock;\n' + varying).replace(
      '#include <begin_vertex>',
      `/* glsl */
#include <begin_vertex>
        vRock = aRock;
        #ifdef USE_INSTANCING
        vRockPoint = (instanceMatrix * vec4(position, 1.0)).xyz;
        vRockNormal = normalize(mat3(instanceMatrix) * normal);
        #else
        vRockPoint = position;
        vRockNormal = normal;
        #endif`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + varying + '\nuniform sampler2D uStone; uniform float uNight, uWet;')
      .replace(
        '#include <map_fragment>',
        `/* glsl */
        vec3 rockSide = abs(vRockNormal);
        vec3 weight = rockSide * rockSide;
        weight /= max(dot(weight, vec3(1.0)), 0.0001);
        vec3 at = vRockPoint * 0.31;
        vec3 stone = texture2D(uStone, at.zy).rgb * weight.x + texture2D(uStone, at.xz).rgb * weight.y + texture2D(uStone, at.xy).rgb * weight.z;
        float broad = texture2D(uStone, vRockPoint.xz * 0.043 + vRockPoint.y * 0.031).b;
        float crust = smoothstep(0.29, 0.70, broad);
        float upward = smoothstep(0.35, 0.8, vRockNormal.y);
        float steep = 1.0 - weight.y;

        // water finds the same ways down a wall: dark, narrow runs, long down the rock
        vec3 run = vRockPoint * vec3(0.21, 0.011, 0.21);
        float runs = texture2D(uStone, run.zy).b * weight.x + texture2D(uStone, run.xy).b * weight.z;
        float damp = smoothstep(0.66 - 0.34 * uWet, 0.8 - 0.22 * uWet, runs) * steep;

        diffuseColor.rgb *= (0.5 + 1.15 * stone.r + 0.22 * crust) * (1.0 - 0.42 * damp);
        float micro = (stone.g + 0.28 * stone.r) * 0.021;

        // a column's own marks: the joints across it, some twice as close as on others, and the dark cleft at each of its edges
        float onSide = 1.0 - smoothstep(0.1, 0.2, vRock.w);
        float alongMetres = vRock.y * 12.75 + vRock.z * 37.0;
        float spacing = ${joints.toFixed(2)} * (0.45 + 0.55 * fract(vRock.z * 7.3));
        // each a little askew, some open and some hardly to be seen, none the whole way round
        float across = alongMetres / spacing + (fract(vRock.z * 31.7) - 0.5) * 0.24 * (vRock.x - 0.5);
        float chance = fract(sin(floor(across) * 12.99 + vRock.z * 78.2) * 437.6);
        float fromJoint = abs(fract(across) - 0.5) * spacing + 0.09 * (stone.g - 0.5) + 0.05 * (stone.b - 0.5);
        float jointWidth = fwidth(alongMetres) * 1.2;
        float seam = onSide * smoothstep(0.3, 0.9, chance) * smoothstep(0.25, 0.5, stone.b + 0.5 * chance) * (1.0 - smoothstep(0.02, 0.07 + jointWidth, fromJoint)) * (1.0 - smoothstep(0.35, 1.4, jointWidth));
        float fromEdge = 0.5 - abs(vRock.x - 0.5);
        float edgeWidth = fwidth(vRock.x) * 1.4;
        float cleft = onSide * (1.0 - smoothstep(0.004, 0.03 + edgeWidth, fromEdge + 0.02 * (stone.r - 0.5)))
          * (1.0 - smoothstep(0.1, 0.4, edgeWidth));
        diffuseColor.rgb *= (1.0 - 0.4 * seam * (0.5 + 0.8 * stone.b)) * (1.0 - 0.3 * cleft);
        micro -= 0.03 * seam + 0.02 * cleft;

        // grit and dust gather on what lies level; lichen where it is old and has light
        float dust = upward * smoothstep(0.35, 0.95, broad + 0.3 * stone.b);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.42, 1.34, 1.2) + vec3(0.012, 0.011, 0.009), 0.7 * dust);
        float lichenHigh = smoothstep(${lichen[0].toFixed(1)}, ${lichen[1].toFixed(1)}, vRockPoint.y);
        // crusts a hand to a foot wide, some grown into one another
        float spots = smoothstep(0.56, 0.74, 0.62 * texture2D(uStone, vRockPoint.xz * 2.3 + vRockPoint.y * 1.7).b + 0.38 * texture2D(uStone, vRockPoint.zx * 0.9 + 0.2).b + 0.2 * (stone.r - 0.5));
        float grown = spots * smoothstep(0.38, 0.62, broad) * lichenHigh * (0.35 + 0.65 * upward) * (1.0 - damp);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.155, 0.105) * (0.6 + 0.8 * stone.r), 0.45 * grown);

        // rain stands in the hollows of level rock, still and glassy; at night it skins with ice and frost settles round it
        float level = smoothstep(0.93, 0.985, vRockNormal.y);
        float pool = smoothstep(0.7, 0.73, texture2D(uStone, vRockPoint.xz * 0.061 + 0.31).b + 0.3 * (0.5 - stone.g)) * level;
        float frost = uNight * smoothstep(0.5, 0.9, vRockNormal.y) * smoothstep(0.42, 0.72, stone.b + 0.25 * crust) * (1.0 - pool);
        diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.55 * pool), vec3(0.62, 0.66, 0.72), 0.26 * frost);

        // near by, the grain at the scale of a hand: chips, grit, sharp little steps
        float close = 1.0 - smoothstep(6.0, 38.0, length(vViewPosition));
        if (close > 0.0) {
          vec3 p = vRockPoint * 1.7 + 0.41;
          vec3 fine = texture2D(uStone, p.zy).rgb * weight.x + texture2D(uStone, p.xz).rgb * weight.y + texture2D(uStone, p.xy).rgb * weight.z;
          diffuseColor.rgb *= mix(1.0, 0.62 + 0.8 * fine.r, close * 0.75);
          micro += (fine.g + 0.35 * fine.r) * 0.012 * close;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `/* glsl */
#include <roughnessmap_fragment>
        roughnessFactor = mix(clamp(roughnessFactor - 0.46 * damp + 0.06 * grown, 0.4, 1.0), 0.06 + 0.25 * uNight, pool);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `/* glsl */
#include <normal_fragment_maps>
        vec3 dpX = dFdx(-vViewPosition), dpY = dFdy(-vViewPosition);
        vec3 rX = cross(dpY, normal), rY = cross(normal, dpX);
        float turned = dot(dpX, rX), relief = (1.0 - smoothstep(14.0, 95.0, length(vViewPosition))) * (1.0 - pool);
        vec3 bumped = abs(turned) * normal - sign(turned) * relief * (dFdx(micro) * rX + dFdy(micro) * rY);
        float long2 = dot(bumped, bumped);
        if (long2 > 1e-18) normal = bumped * inversesqrt(long2);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `/* glsl */
#include <emissivemap_fragment>
        // the open night sky on what is turned to it; how deep a face lies is in its colour already
        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.060, 0.105, 0.195) * (0.3 + 0.7 * clamp(vRockNormal.y * 0.6 + 0.4, 0.0, 1.0)) * uNight;
        // standing water gives back the sky, the more the flatter it is seen (Schlick's term for water)
        float facing = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        float mirror = 0.02 + 0.98 * facing * facing * facing * facing * facing;
        totalEmissiveRadiance += pool * mirror * mix(vec3(0.36, 0.46, 0.64), vec3(0.018, 0.026, 0.05), uNight);`,
      );
  };
  return material;
}
