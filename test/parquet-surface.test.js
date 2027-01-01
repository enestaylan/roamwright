import assert from 'node:assert/strict';
import test from 'node:test';
import { GRASS_LITTER, OWN_EARTH, SURFACE } from '../geometry/builder/city-surface.js';
import { stuffSeed } from '../geometry/builder/stuff-seeds.js';
import { cityColour, cityDeclarations } from '../rendering/towns/city-surface-shader.js';
import { cityWalls } from '../rendering/towns/city-wall-shader.js';

// Words GLSL ES 3.0 keeps for itself: one of them as a name, and nothing that wears the shader is drawn.
const KEPT =
  'attribute varying coherent restrict readonly writeonly resource atomic_uint noperspective patch sample subroutine common partition active asm class union enum typedef template this goto inline noinline public static extern external interface long short double half fixed unsigned superp input output filter sizeof cast namespace using';

test('no name in the shader of a town is a word the language keeps for itself', () => {
  const code = `${cityDeclarations}\n${cityWalls}\n${cityColour}`.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''),
    named = [...code.matchAll(/(?:\b(?:float|int|bool|[iu]?vec[234]|mat[234])\s|,)\s*([a-z_]\w*)\s*(?==[^=]|[,;)])/g)].map(
      ([, name]) => name,
    );
  assert.ok(named.includes('joint'), 'the names are found');
  assert.deepEqual(
    named.filter(name => KEPT.split(' ').includes(name)),
    [],
  );
});

test('parquet is told the breadth of its boards, and every surface has a number of its own', () => {
  assert.equal(stuffSeed({ surface: 'parquet' }), 7);
  assert.equal(stuffSeed({ surface: 'parquet', tile: 0.19 }), 19);
  assert.match(cityWalls, new RegExp(`kind == ${SURFACE.parquet}\\b`));
  assert.equal(new Set(Object.values(SURFACE)).size, Object.keys(SURFACE).length);
});

test('turf with the seed of its own earth is told from every other in the shader, and shares it with no litter', () => {
  assert.ok(!Object.values(GRASS_LITTER).includes(OWN_EARTH));
  assert.match(cityColour, new RegExp(`seed == ${OWN_EARTH}\\.0 \\? smoothstep`));
});

test('asphalt breaks up the repeating blotches before the broad clouds fade with distance', () => {
  const offset = cityColour.indexOf(`if (kind == ${SURFACE.asphalt}) mottling += broad.rb`);
  assert.ok(offset >= 0 && offset < cityColour.indexOf('broad.rgb = mix'), 'camera movement must not slide the marks');
  assert.match(cityColour, /mid = mix\(texture2D\(uDetail, mottling\), mid, afar\)/);
});
