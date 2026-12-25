import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { createSurfaceMaterialFactory } from '../index.js';
import { fracturedRock } from '../math/textures/fractured-rock.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash } from '../math/numbers/random.js';
import { fillPixels } from '../math/textures/surface-textures.js';

const tile = (size, seed) => fillPixels({ size, make: fracturedRock({ noise: createNoise(seed), hash2: createHash(seed) }) });

test('the broken rock is level and of a middle tone on the average, and repeats without a seam', () => {
  const N = 96,
    px = tile(N, 7),
    at = (x, y, k) => px[(((y + N) % N) * N + ((x + N) % N)) * 4 + k];
  for (let k = 0; k < 3; k++) {
    let sum = 0,
      inside = 0,
      seam = 0;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        sum += at(x, y, k);
        const step = Math.abs(at(x, y, k) - at(x - 1, y, k));
        if (x) inside += step / (N * (N - 1));
        else seam += step / N;
      }
    assert.ok(Math.abs(sum / (N * N) - 127.5) < 4, `channel ${k} is ${sum / (N * N)} on the average`);
    assert.ok(seam < inside * 1.6, `channel ${k} jumps by ${seam} at the edge, ${inside} within`);
  }
});

test('one seed always breaks the rock the same way, another otherwise', () => {
  assert.deepEqual(tile(32, 3), tile(32, 3));
  assert.notDeepEqual(tile(32, 3), tile(32, 4));
});

const compiled = material => {
  const shader = {
    uniforms: {},
    vertexShader: ShaderLib.standard.vertexShader,
    fragmentShader: ShaderLib.standard.fragmentShader,
  };
  material.onBeforeCompile(shader, null);
  return shader.fragmentShader;
};

test('rock has a program of its own, lit by its slopes and by the ground', () => {
  const { surfaceMaterial } = createSurfaceMaterialFactory({ shadowedTranslucency: false }),
    rock = surfaceMaterial({ kind: 'tri', vc: true, rock: true }),
    plain = surfaceMaterial({ kind: 'tri', vc: true });
  assert.notEqual(rock.customProgramCacheKey(), plain.customProgramCacheKey());
  assert.equal(rock.customProgramCacheKey(), surfaceMaterial({ kind: 'tri', vc: true, rock: true, moss: 1 }).customProgramCacheKey());
  assert.match(compiled(rock), /gSlope/);
  assert.match(compiled(rock), /irradiance \+= directionalLights\[0\]\.color \* vec3/);
  assert.doesNotMatch(compiled(plain), /gSlope/);
});

// GLSL ES 3.00 keeps these words for itself: a program that names a variable so is refused by the card, and its rock is not drawn.
const KEPT_WORDS =
  /\b(?:active|asm|cast|class|common|enum|extern|external|filter|fixed|goto|half|inline|input|interface|long|namespace|output|partition|patch|public|resource|sample|short|sizeof|static|subroutine|superp|template|this|typedef|union|unsigned|using|volatile)\s*(?:=|;|,|\*=)/;

test('no variable of the rock is named by a word GLSL keeps', () => {
  const { surfaceMaterial } = createSurfaceMaterialFactory({ shadowedTranslucency: false }),
    code = compiled(surfaceMaterial({ kind: 'tri', vc: true, rock: true, beds: 1 })).replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(code, KEPT_WORDS);
});

test('a bedded rock and a plain one share one program', () => {
  const { surfaceMaterial } = createSurfaceMaterialFactory({ shadowedTranslucency: false });
  assert.equal(
    surfaceMaterial({ kind: 'tri', vc: true, rock: true, beds: 1.4 }).customProgramCacheKey(),
    surfaceMaterial({ kind: 'tri', vc: true, rock: true }).customProgramCacheKey(),
  );
});
