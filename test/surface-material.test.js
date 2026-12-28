import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createLeanLit } from '../rendering/light/lean-lit.js';
import { createSurfaceMaterialFactory } from '../rendering/materials/surface-material.js';
import { seepingWall } from '../rendering/materials/wall-seeps.js';

function compile(mat) {
  const shader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  };
  mat.onBeforeCompile(shader);
  return shader;
}

test('createSurfaceMaterialFactory works with defaults (lampWash off) across wall, roof, tile, leaf, and triplanar variants', () => {
  const { surfaceMaterial, lightThrough } = createSurfaceMaterialFactory({ shadowedTranslucency: false });
  const tex = new THREE.DataTexture(new Uint8Array([180, 180, 180, 255]), 1, 1);

  const wall = compile(surfaceMaterial({ kind: 'wall', tex, timber: 1, windowW: 1, windowH: 1.4 }));
  assert.match(wall.fragmentShader, /float framed =/);
  assert.match(wall.fragmentShader, /irradiance \+=/);
  assert.doesNotMatch(wall.fragmentShader, /gasHere\(/, 'lampWash off omits city lamp wash');

  const tile = compile(surfaceMaterial({ kind: 'tile', tex }));
  assert.match(tile.fragmentShader, /lowLightReflectance/);
  assert.match(tile.fragmentShader, /relaid/);

  const leaf = compile(surfaceMaterial({ kind: 'leaf', tex }));
  assert.match(leaf.vertexShader, /windSway\(/);
  assert.match(leaf.fragmentShader, /discard;/);

  const stone = compile(surfaceMaterial({ kind: 'tri', tex, beds: 4, fine: 1.2, moss: 0.6, tag: true, wash: true }));
  assert.match(stone.fragmentShader, /float lam =/);
  assert.match(stone.fragmentShader, /float moss =/);
  assert.match(stone.fragmentShader, /float worn =/);
  assert.doesNotMatch(stone.fragmentShader, /cityLight\(/);

  assert.match(lightThrough(0.4, 0.3, 0.45), /uSunLight/);
  assert.doesNotMatch(lightThrough(0.4, 0.3, 0.45), /sunShadow/);
});

test('the near grain of a jointed surface is of another tile, and its program is its own', () => {
  const { surfaceMaterial } = createSurfaceMaterialFactory(),
    tex = new THREE.Texture(),
    grain = new THREE.Texture(),
    own = surfaceMaterial({ kind: 'tri', tex, fine: 1.2 }),
    other = surfaceMaterial({ kind: 'tri', tex, fine: 1.2, grain }),
    shader = compile(other);
  assert.equal(shader.uniforms.uGrain.value, grain);
  assert.match(shader.fragmentShader, /uniform sampler2D uGrain;[^]*texture2D\(uGrain,/);
  assert.doesNotMatch(compile(own).fragmentShader, /uGrain/);
  assert.notEqual(own.customProgramCacheKey(), other.customProgramCacheKey());
});

test('lampWash option enables city lamp map sampling and distinct cache keys', () => {
  const tex = new THREE.DataTexture(new Uint8Array([180, 180, 180, 255]), 1, 1);
  const plain = createSurfaceMaterialFactory({ lampWash: false }).surfaceMaterial({ kind: 'tri', tex, tag: true });
  const lit = createSurfaceMaterialFactory({ lampWash: true }).surfaceMaterial({ kind: 'tri', tex, tag: true });
  assert.notEqual(plain.customProgramCacheKey(), lit.customProgramCacheKey());
  const sh = compile(lit);
  assert.match(sh.fragmentShader, /cityLight\(/);
  assert.match(sh.fragmentShader, /gasHere\(/);
  assert.ok('uLampMap' in sh.uniforms);
});

test('non-skin triplanar variants share one program cache key and switch features via uniforms', () => {
  const { surfaceMaterial } = createSurfaceMaterialFactory({ lampWash: true, shadowedTranslucency: false });
  const tex = new THREE.DataTexture(new Uint8Array([180, 180, 180, 255]), 1, 1);
  const plain = surfaceMaterial({ kind: 'tri', vc: true, tex });
  const fineNight = surfaceMaterial({ kind: 'tri', vc: true, tex, fine: 1.4, night: true });
  const mossTagWash = surfaceMaterial({ kind: 'tri', vc: true, tex, moss: 0.6, tag: true, wash: true, beds: 3 });

  assert.equal(plain.customProgramCacheKey(), fineNight.customProgramCacheKey());
  assert.equal(plain.customProgramCacheKey(), mossTagWash.customProgramCacheKey());

  const shPlain = compile(plain);
  const shFineNight = compile(fineNight);
  const shMossTagWash = compile(mossTagWash);
  assert.equal(shPlain.vertexShader, shMossTagWash.vertexShader);
  assert.equal(shPlain.fragmentShader, shMossTagWash.fragmentShader);

  assert.deepEqual(shPlain.uniforms.uFloors.value.toArray(), [0, 0, 0, 0]);
  assert.deepEqual(shFineNight.uniforms.uFloors.value.toArray(), [0, 0, 0, 1]);
  assert.equal(shFineNight.uniforms.uMore.value.w, 1.4);
  assert.deepEqual(shMossTagWash.uniforms.uFloors.value.toArray(), [1, 1, 3, 1]);
  assert.equal(shMossTagWash.uniforms.uMore.value.z, 0.6);
});

test('wall variants (plain, ruin, lampWall) and roof/tile variants share programs via uniforms', () => {
  const { surfaceMaterial } = createSurfaceMaterialFactory({ lampWash: true, shadowedTranslucency: false });
  const tex = new THREE.DataTexture(new Uint8Array([180, 180, 180, 255]), 1, 1);

  const city = surfaceMaterial({ kind: 'wall', tex, windows: 1, gas: 0.085 });
  const ruin = surfaceMaterial({ kind: 'wall', tex, windows: 0, gas: 0 });
  const lamp = surfaceMaterial({ kind: 'wall', tex, windows: 0.55, gas: 0.085, lampWall: true });
  assert.equal(city.customProgramCacheKey(), ruin.customProgramCacheKey());
  assert.equal(city.customProgramCacheKey(), lamp.customProgramCacheKey());
  const shCity = compile(city),
    shRuin = compile(ruin),
    shLamp = compile(lamp);
  assert.equal(shCity.fragmentShader, shRuin.fragmentShader);
  assert.equal(shCity.fragmentShader, shLamp.fragmentShader);
  assert.equal(shCity.uniforms.uMore.value.z, 0);
  assert.equal(shLamp.uniforms.uMore.value.z, 1);
  assert.equal(shRuin.uniforms.uMore.value.x, 0);

  const roof = surfaceMaterial({ kind: 'roof', tex });
  const tile = surfaceMaterial({ kind: 'tile', tex });
  assert.equal(roof.customProgramCacheKey(), tile.customProgramCacheKey());
  const shRoof = compile(roof),
    shTile = compile(tile);
  assert.equal(shRoof.fragmentShader, shTile.fragmentShader);
  assert.equal(shRoof.uniforms.uFloors.value.x, 0);
  assert.equal(shTile.uniforms.uFloors.value.x, 1);
});

test('relief strength reaches the surface uniforms and stepped crowd tags drive skin shading', () => {
  const { surfaceMaterial } = createSurfaceMaterialFactory({ shadowedTranslucency: false });
  const tex = new THREE.DataTexture(new Uint8Array([180, 180, 180, 255]), 1, 1);
  const relief = compile(surfaceMaterial({ kind: 'tri', tex, bump: 6.25 }));
  assert.equal(relief.uniforms.uLook.value.z, 6.25);

  const options = { kind: 'tri', skin: true, folds: [tex, tex] };
  const hair = compile(surfaceMaterial(options));
  const crowd = compile(surfaceMaterial({ ...options, tagSteps: 100 }));
  assert.match(hair.vertexShader, /vSk = mix\(aTag, 1\.0, isPat\);/);
  assert.match(hair.vertexShader, /vPat = isPat \* clamp\(aTag - 5\.0000/);
  assert.match(hair.fragmentShader, /if \(vPat > 0\.001\)/);
  assert.match(crowd.vertexShader, /vSk = aTag \/ 100\.0;/);
  assert.doesNotMatch(crowd.vertexShader, /vPat/, 'stepped crowd materials omit per-pixel skin patterns');
  assert.doesNotMatch(crowd.fragmentShader, /vPat/);
  assert.notEqual(
    surfaceMaterial(options).customProgramCacheKey(),
    surfaceMaterial({ ...options, tagSteps: 100 }).customProgramCacheKey(),
    'stepped and unstepped skin cannot share a program',
  );
  assert.match(hair.fragmentShader, /uniform vec4 uActorWounds\[6\]/, 'a figure drawn as itself can be wounded');
  assert.match(hair.fragmentShader, /vHeld \* uActorBurn\.w/, 'and what it holds can burn dark');
  assert.match(hair.vertexShader, /skinIndex\.x == 15\.0/, 'what it holds is told by the item bones');
  assert.ok(hair.uniforms.uActorWounds && hair.uniforms.uActorBurn);
  const own = surfaceMaterial(options);
  assert.ok(own.userData.uActorWounds && own.userData.uActorBurn, "the figure's draw finds them beside the wear (figure-skeleton.js)");
  assert.match(hair.fragmentShader, /wound\.w \* 5\.0\)/, 'the run is a float in GLSL');
  assert.doesNotMatch(crowd.fragmentShader, /uActorWounds|uActorBurn|vHeld/, 'a crowd takes neither');
  assert.equal(
    surfaceMaterial({ ...options, tagSteps: 100 }).customProgramCacheKey(),
    surfaceMaterial({ ...options, tagSteps: 100.04 }).customProgramCacheKey(),
    'steps with the same emitted GLSL share a program',
  );
});

test('every material option that changes the emitted shaders changes the program cache key', () => {
  const { surfaceMaterial } = createSurfaceMaterialFactory({ lampWash: true, shadowedTranslucency: false });
  const tex = new THREE.DataTexture(new Uint8Array([180, 180, 180, 255]), 1, 1);
  const variant = options => {
    const material = surfaceMaterial({ tex, folds: [tex, tex], ...options });
    const shader = compile(material);
    return { key: material.customProgramCacheKey(), text: shader.vertexShader + shader.fragmentShader };
  };
  const bases = [{ kind: 'wall' }, { kind: 'roof' }, { kind: 'tile' }, { kind: 'leaf' }, { kind: 'tri' }, { kind: 'tri', skin: true }];
  const options = {
    tag: true,
    night: true,
    lamp: true,
    lampWall: true,
    wash: true,
    moss: 0.6,
    fine: 1.2,
    beds: 3,
    flat: true,
    skin: true,
    tagSteps: 100,
  };
  const missing = [];
  for (const base of bases) {
    const plain = variant(base);
    for (const [name, value] of Object.entries(options)) {
      const changed = variant({ ...base, [name]: value });
      if (plain.text !== changed.text && plain.key === changed.key) missing.push(`${base.kind}${base.skin ? ' skin' : ''}: ${name}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('a lean lit switch adopts every surface including leaves, skins and garments, and draws them lean only when on', () => {
  const leanLit = createLeanLit({ environment: { sky: { value: new THREE.Color() }, ground: { value: new THREE.Color() } } });
  const { surfaceMaterial } = createSurfaceMaterialFactory({ shadowedTranslucency: false, leanLit });
  const tex = new THREE.DataTexture(new Uint8Array([180, 180, 180, 255]), 1, 1);
  const wall = surfaceMaterial({ kind: 'wall', tex, timber: 1, windowW: 1, windowH: 1.4 });
  const skin = surfaceMaterial({ kind: 'tri', tex, skin: true, folds: [tex, tex], tagSteps: 100 });
  const leaf = surfaceMaterial({ kind: 'leaf', tex });
  const fullKeys = [wall, skin, leaf].map(m => m.customProgramCacheKey());
  assert.doesNotMatch(compile(skin).fragmentShader, /leanSunShadow|vec3 irradiance = ambientLightColor/, 'off: drawn as before');
  leanLit.set(true);
  for (const m of [wall, skin, leaf]) {
    assert.match(m.customProgramCacheKey(), /:lean-/);
    assert.match(compile(m).fragmentShader, /vec3 irradiance = ambientLightColor/);
  }
  assert.match(compile(wall).fragmentShader, /irradiance \+= vec3\(/, "the wall's night sky light is in the lean block");
  assert.match(leaf.customProgramCacheKey(), /:back0\.30$/, 'leaves keep backlit translucency in lean mode');
  assert.match(compile(leaf).fragmentShader, /leanBack \* 0\.30/, 'leaf lean shader transmits backlit sunlight');
  leanLit.set(false);
  assert.deepEqual(
    [wall, skin, leaf].map(m => m.customProgramCacheKey()),
    fullKeys,
  );
});

test('wall, foliage and person shaders keep vNormal safe under FLAT_SHADED', () => {
  const { surfaceMaterial } = createSurfaceMaterialFactory({ shadowedTranslucency: false });
  const tex = new THREE.DataTexture(new Uint8Array([180, 180, 180, 255]), 1, 1);

  const wall = compile(surfaceMaterial({ kind: 'wall', tex, windows: 1 }));
  assert.match(wall.fragmentShader, /paneMirror\(nonPerturbedNormal\)/);
  assert.match(wall.fragmentShader, /paneShare\(nonPerturbedNormal\)/);
  assert.doesNotMatch(wall.fragmentShader, /\bvNormal\b/);

  const leaf = compile(surfaceMaterial({ kind: 'leaf', tex }));
  assert.match(leaf.fragmentShader, /#ifdef FLAT_SHADED[\s\S]*dFdx\(vViewPosition\)[\s\S]*#else[\s\S]*normalize\(vNormal\)[\s\S]*#endif/);

  const folds = [tex, tex];
  for (const person of ['flesh', 'strands']) {
    const { fragmentShader } = compile(surfaceMaterial({ kind: 'tri', tex, folds, skin: true, relief: false, person }));
    const flat = fragmentShader
      .replace(/#ifndef FLAT_SHADED[\s\S]*?#endif/g, '')
      .replace(/(#ifdef FLAT_SHADED[\s\S]*?)#else[\s\S]*?#endif/g, '$1');
    assert.match(fragmentShader, /normalize\(vNormal\)/, `${person} is shaded smooth where it has normals`);
    assert.doesNotMatch(flat, /\bvNormal\b/, person);
  }
});

test('water runs down a wall over a bank: it is laid over what the surface was told, once, and a wall told otherwise has a program of its own', () => {
  const made = look => {
      const { surfaceMaterial } = createSurfaceMaterialFactory({}),
        dry = surfaceMaterial({ kind: 'tri', vc: true }),
        key = dry.customProgramCacheKey(),
        wall = seepingWall(dry, { bank: { x: 40, z: -120, half: 60, level: 3 }, time: { value: 7 }, look }),
        { vertexShader, fragmentShader } = THREE.ShaderLib.standard,
        shader = { uniforms: {}, vertexShader, fragmentShader };
      wall.onBeforeCompile(shader, null);
      assert.ok(wall === dry && wall.customProgramCacheKey().startsWith(key) && wall.customProgramCacheKey() !== key);
      return { wall, shader };
    },
    { wall, shader } = made();
  assert.deepEqual(shader.uniforms.uSeepBank.value.toArray(), [40, -120, 60, 3]);
  assert.equal(shader.uniforms.uSeepTime.value, 7);
  assert.equal(shader.fragmentShader.split('float seepFace').length, 2);
  assert.ok(shader.fragmentShader.includes('gH'));
  assert.notEqual(made({ wet: 0.4 }).wall.customProgramCacheKey(), wall.customProgramCacheKey());
});
