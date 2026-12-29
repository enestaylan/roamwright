/**
 * A net of cables that carries small square panes, each hung a little askew over the next like a shingle: a glass curtain over a stage, a conservatory's roof, a screen against rain. One
 * sees through it, each pane mirrors the sky its own way, and far off its lines grow even. It reads the geometry's `uv` as metres.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createPaneNet } from 'roamwright/rendering/materials/pane-net.js';
 *
 * const curtain = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), createPaneNet({ pane: 0.75, scene })); // its uv scaled to metres by its maker
 * ```
 *
 * @level matter
 * @need a glass curtain on cables, a shingled glass roof, a net with panes in it
 * @module
 */
import * as THREE from 'three';
import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';

/**
 * @param {object} [o]
 * @param {number} [o.pane=0.75] The side of a pane, metres. @param {number} [o.cable=0.03] How thick the net's lines are. @param {number} [o.node=0.09] And its knots across.
 * @param {THREE.ColorRepresentation} [o.glass=0x9db4b4] What the glass tints with, sRGB.
 * @param {THREE.ColorRepresentation} [o.line=0x2c3133]
 * @param {number} [o.solid=0.3] How much of what lies behind the glass hides, looked at straight, 0 to 1; at a slant it is more.
 * @param {number} [o.askew=0.09] Radians by which a pane may hang out of the net's plane.
 * @returns {THREE.MeshStandardMaterial} Transparent, seen from both sides; it writes no depth.
 */
export function createPaneNet({
  pane = 0.75,
  cable = 0.03,
  node = 0.09,
  glass = 0x9db4b4,
  line = 0x2c3133,
  solid = 0.3,
  askew = 0.09,
} = {}) {
  const material = new THREE.MeshStandardMaterial({
    ...{ color: glass, roughness: 0.16, metalness: 0.25, transparent: true, side: THREE.DoubleSide, depthWrite: false },
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vNet;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNet = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vNet;')
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        vec2 inNet = vNet / ${glslFloat(pane)}, cellOf = floor(inNet), inPane = fract(inNet);
        vec2 own = fract(sin(vec2(dot(cellOf, vec2(12.9898, 78.233)), dot(cellOf, vec2(39.346, 11.135)))) * 43758.5453) - 0.5;
        float wide = max(fwidth(inNet.x), fwidth(inNet.y)), whole = 1.0 - smoothstep(0.35, 1.2, wide);
        normal = normalize(normal + (own.x * dFdx(-vViewPosition) / max(length(dFdx(vViewPosition)), 1e-6) + own.y * dFdy(-vViewPosition) / max(length(dFdy(vViewPosition)), 1e-6)) * ${glslFloat(askew * 2)} * whole);`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        vec2 toLine = min(inPane, 1.0 - inPane) * ${glslFloat(pane)};
        float soft = max(wide * ${glslFloat(pane)}, 1e-4), half_ = ${glslFloat(cable / 2)},
          strokes = clamp((half_ + soft * 0.5 - toLine.x) / soft, 0.0, 1.0) * min(1.0, 2.0 * half_ / soft + 0.15),
          rows = clamp((half_ + soft * 0.5 - toLine.y) / soft, 0.0, 1.0) * min(1.0, 2.0 * half_ / soft + 0.15),
          knot = 1.0 - smoothstep(${glslFloat(node * 0.4)}, ${glslFloat(node * 0.5)} + soft, length(toLine)),
          wire = max(max(strokes, rows), knot * min(1.0, ${glslFloat(node)} / soft));
        // the lower edge of each pane lies over the next and catches the light
        float lap = smoothstep(0.86, 0.98, inPane.y) * whole;
        float slant = 1.0 - abs(dot(normalize(vViewPosition), normal));
        diffuseColor.a = mix(${glslFloat(solid)} * (0.8 + 0.4 * (own.x + 0.5)) + 0.45 * slant * slant * slant + 0.12 * lap, 0.96, wire);
        outgoingLight = mix(outgoingLight * (1.0 + 0.25 * lap), ${glslVec3(new THREE.Color(line).toArray())} * (0.25 + 0.75 * min(vec3(1.0), outgoingLight * 3.0)), wire);
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => `pane net ${pane} ${cable} ${node} ${line} ${solid} ${askew}`;
  return material;
}
