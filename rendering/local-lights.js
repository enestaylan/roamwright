import { ShaderChunk } from 'three';

// Skip dark point and spot lights whole, direct-light evaluation beyond a light's reach, and point shadow reads for
// back-facing surfaces. Call before warming or drawing materials. The optional chunks object can be used for independent
// shader builds. skipDarkPointShadows also passes over the point shadow read of a light whose shadow intensity is zero (a fire
// by day): it changes every lit program, so a build opts in (a phone does; a desk's programs keep their bytes).
export function installLocalLightCulling(chunks = ShaderChunk, { skipDarkPointShadows = false } = {}) {
  if (chunks.lights_fragment_begin.includes('if ( directLight.visible ) RE_Direct(')) return;
  const CALL =
      'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',
    SHADOW_READ = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow(',
    SHADOW_TURNED =
      'directLight.color *= ( directLight.visible && receiveShadow' +
      (skipDarkPointShadows ? ' && pointLightShadow.shadowIntensity > 0.0' : '') +
      ' && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getPointShadow(';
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
  chunks.lights_fragment_begin = text.replace(SHADOW_READ, SHADOW_TURNED);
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
