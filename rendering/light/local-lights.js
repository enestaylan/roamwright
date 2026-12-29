/**
 * Makes lamps and fires cheaper to draw by passing over those that are dark, too far or behind the surface.
 *
 * ```js
 * installLocalLightCulling(); // once, before the first material is compiled
 * ```
 *
 * @level matter
 * @need many lamps in a street, of which each wall is lit only by those that reach it
 * @module
 */

import { Material, ShaderChunk } from 'three';
import { litFrom } from '../materials/lit-from.js';

/**
 * Skip dark point and spot lights whole, direct-light evaluation beyond a light's reach, and point shadow reads for
 * back-facing surfaces. Call before warming or drawing materials. The optional chunks object can be used for independent
 * shader builds. skipDarkPointShadows also passes over the point shadow read of a light whose shadow intensity is zero (a fire
 * by day): it changes every lit program, so a build opts in (a phone does; a desk's programs keep their bytes).
 */
export function installLocalLightCulling(chunks = ShaderChunk, { skipDarkPointShadows = false } = {}) {
  if (chunks.lights_fragment_begin.includes('if ( directLight.visible ) RE_Direct(')) return;
  const CALL =
      'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',
    SHADOW_READ = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow(',
    SHADOW_TURNED =
      'directLight.color *= ( directLight.visible && receiveShadow' +
      (skipDarkPointShadows ? ' && pointLightShadow.shadowIntensity > 0.0' : '') +
      ' && dot( geometryNormal, directLight.direction ) > LIT_FROM ) ? getPointShadow(';
  function loopOf(text, from, to) {
    const start = text.indexOf(from),
      end = text.indexOf(to, start);
    if (start < 0 || end < 0 || !text.slice(start, end).includes(CALL))
      throw new Error('local-lights: Three.js lighting chunk not as expected');
    return [start, end];
  }
  let text = chunks.lights_fragment_begin;
  for (const [from, to, light, info] of [
    [
      '#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )',
      '#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )',
      'pointLight',
      'getPointLightInfo',
    ],
    [
      '#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )',
      '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )',
      'spotLight',
      'getSpotLightInfo',
    ],
  ]) {
    const [start, end] = loopOf(text, from, to);
    const lookup = `${info}( ${light}, geometryPosition, directLight );`;
    const loop = text.slice(start, end);
    if (!loop.includes(lookup)) throw new Error('local-lights: Three.js light lookup not as expected');
    // Attenuation is zero beyond a finite cutoff. Keep cookie sampling outside this
    // branch so texture derivatives at the edge of a spotlight have their usual values.
    const culled = `if ( ${light}.color == vec3( 0.0 ) || ( ${light}.distance > 0.0 &&
      distance( ${light}.position, geometryPosition ) > ${light}.distance ) ) {
        directLight.color = vec3( 0.0 );
        directLight.visible = false;
        directLight.direction = vec3( 0.0 );
      } else { ${lookup} }`;
    let shaded = loop.replace(lookup, culled).replace(CALL, 'if ( directLight.visible ) ' + CALL);
    // A light dimmed to nothing (lights are dimmed, never switched off, so that no shader is recompiled) is passed over whole:
    // its colour is a uniform, so the test is the same for every pixel, the shadow and cookie reads inside it keep their
    // derivatives, and a pixel pays one comparison for it. Left to the tests above, six dark shadow-casting lights still cost
    // every lit pixel their light-record copies and branches across all active lights.
    const assign = `${light} = ${light}s[ i ];`;
    if (!shaded.includes(assign)) throw new Error('local-lights: Three.js light assignment not as expected');
    shaded = shaded.replace(assign, `${assign}\nif ( ${light}.color != vec3( 0.0 ) ) {`).replace(CALL, `${CALL}\n}`);
    text = text.slice(0, start) + shaded + text.slice(end);
  }
  if (!text.includes(SHADOW_READ)) throw new Error('local-lights: Three.js point shadow not as expected');
  chunks.lights_fragment_begin = litFrom(text.replace(SHADOW_READ, SHADOW_TURNED));
}

// Samplers need constant indices. Three puts the shadow casters first, so only that prefix needs to be unrolled.
// In a screen full of standard-lit figures, repeating the entire BRDF for every lamp makes a costly fragment program.
function compactStandardLights(text) {
  const limit = 'i < NUM_POINT_LIGHTS;',
    start = text.indexOf(limit),
    end = text.indexOf('#pragma unroll_loop_end', start) + '#pragma unroll_loop_end'.length;
  if (start < 0 || end < start) throw new Error('local-lights: Three.js point loop not as expected');
  const prefix = text.slice(start, end).replace(limit, 'i < NUM_POINT_LIGHT_SHADOWS;');
  // A standard material's direct irradiance is zero behind the surface. Test before normalizing and reading a shadow.
  const facing = 'dot( geometryNormal, pointLight.position - geometryPosition ) > 0.0';
  const shadowed = prefix.replace('if ( pointLight.color != vec3( 0.0 ) )', `if ( pointLight.color != vec3( 0.0 ) && ${facing} )`);
  return (
    text.slice(0, start) +
    shadowed +
    `/* glsl */
    for ( int lamp = NUM_POINT_LIGHT_SHADOWS; lamp < NUM_POINT_LIGHTS; lamp ++ ) {
      pointLight = pointLights[ lamp ];
      vec3 offsetToLight = pointLight.position - geometryPosition;
      if ( pointLight.color != vec3( 0.0 ) && ${facing} &&
           ( pointLight.distance <= 0.0 || dot( offsetToLight, offsetToLight ) <= pointLight.distance * pointLight.distance ) ) {
        getPointLightInfo( pointLight, geometryPosition, directLight );
        if ( directLight.visible ) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
      }
    }
  ` +
    text.slice(end)
  );
}

/**
 * Share one unshadowed point-light loop on a fresh standard material. Only for one-sided light response,
 * without transmission, scattering or a custom BRDF that can contribute from behind the surface.
 * Call once, after setting the material's own shader callback. Shadow casters keep their sampler indices.
 * @example
 * import { MeshStandardMaterial } from 'three';
 *
 * const crowd = compactPointLights(new MeshStandardMaterial({ vertexColors: true }));
 * @param {import('three').MeshStandardMaterial} material Material to patch before warming.
 * @returns {import('three').MeshStandardMaterial} The same material.
 */
export function compactPointLights(material) {
  const compile = material.onBeforeCompile,
    key = material.customProgramCacheKey,
    // Three's default key reads the current callback's source. Capture it before all callbacks look alike.
    original = key === Material.prototype.customProgramCacheKey ? key.call(material) : null;
  material.customProgramCacheKey = () => (original ?? key.call(material)) + ':compact-points';
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_begin>',
      compactStandardLights(ShaderChunk.lights_fragment_begin),
    );
  };
  return material;
}

/**
 * Leaves point and spot light loops out of a lighting-chunk text, retaining sun, directional and later light types. This is a
 * diagnostic cut for measuring their cost where every such light is dark; it is not a production lighting substitution.
 *
 * @param {string} text `lights_fragment_begin` shader text.
 * @returns {string} The text without its point and spot sections, or unchanged when those markers are absent.
 */
export function withoutLocalLightLoops(text) {
  const start = text.indexOf('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )');
  const end = text.indexOf('#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )', start);
  if (start < 0 || end < 0) return text;
  return text.slice(0, start) + text.slice(end);
}
