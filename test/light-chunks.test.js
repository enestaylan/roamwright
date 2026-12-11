import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderChunk } from 'three';
import { installLocalLightCulling, withoutLocalLightLoops } from '../rendering/local-lights.js';

const CALL =
  'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
const copyOf = name => ({ [name]: ShaderChunk[name] });
const count = (text, part) => text.split(part).length - 1;

test('a dark point or spot light is passed over whole by a test on its uniform colour', () => {
  const chunks = copyOf('lights_fragment_begin');
  installLocalLightCulling(chunks);
  const text = chunks.lights_fragment_begin;
  for (const light of ['pointLight', 'spotLight']) {
    const opened = text.indexOf(`${light} = ${light}s[ i ];\nif ( ${light}.color != vec3( 0.0 ) ) {`);
    assert.ok(opened > 0, light + ' loop opens its test right after reading the light');
    const call = text.indexOf(CALL, opened);
    assert.equal(text.slice(call + CALL.length, call + CALL.length + 2), '\n}', light + ' loop closes its test after the light is shaded');
    // the shadow and cookie reads of the light lie inside the test
    const between = text.slice(opened, call);
    assert.ok(light === 'spotLight' ? between.includes('spotShadowMap[ i ]') : between.includes('getPointShadow('));
    if (light === 'pointLight') assert.ok(!between.includes('shadowIntensity > 0.0'), 'a dark shadow is read unless the build opts in');
  }
  assert.equal(count(text, '{'), count(text, '}'), 'braces stay balanced');
  installLocalLightCulling(chunks);
  assert.equal(chunks.lights_fragment_begin, text, 'installing twice changes nothing');
});

test('a build that opts in passes over the point shadow read of a light whose shadow is dark', () => {
  const chunks = copyOf('lights_fragment_begin');
  installLocalLightCulling(chunks, { skipDarkPointShadows: true });
  const text = chunks.lights_fragment_begin;
  const opened = text.indexOf('pointLight = pointLights[ i ];');
  const between = text.slice(opened, text.indexOf('getPointShadow(', opened));
  assert.ok(between.includes('pointLightShadow.shadowIntensity > 0.0'), 'skips point shadow PCF when shadowIntensity is zero');
});

test('local light culling refuses a lighting chunk it does not know', () => {
  assert.throws(
    () => installLocalLightCulling({ lights_fragment_begin: '#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )' }),
    /not as expected/,
  );
});

test('the diagnostic local-loop cut retains every other light type', () => {
  const chunks = { lights_fragment_begin: ShaderChunk.lights_fragment_begin };
  installLocalLightCulling(chunks);
  const cut = withoutLocalLightLoops(chunks.lights_fragment_begin);
  assert.ok(!cut.includes('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )'));
  assert.ok(!cut.includes('#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )'));
  assert.ok(cut.includes('#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )'));
  assert.ok(cut.includes('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'));
  assert.ok(cut.includes('#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )'));
  assert.equal(withoutLocalLightLoops('vec3 unchanged;'), 'vec3 unchanged;');
});
