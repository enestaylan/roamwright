// The panes of shops and of all other rooms taken apart, each to be drawn by a program that knows no more than it must.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces, facesApart, ROOM } from '../geometry/builder/city-surface.js';
import { buildHouse } from '../geometry/towns/city-building.js';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { LEVEL } from '../geometry/towns/city-window.js';
import { cityGlassUniforms, createCityGlass } from '../rendering/towns/city-glass.js';
import { cityUniforms } from '../rendering/towns/city-material.js';
import * as THREE from 'three';

const { houses } = planQuarter({ seed: 7 }),
  glassOf = level => houses.map(spec => buildHouse(spec, { level }).glass);

test('no face is lost or changed when a house’s panes are taken apart, by any kinds', () => {
  const glass = glassOf(LEVEL.near).find(({ kind, faces }) => new Set(Array.from({ length: faces }, (_, i) => kind[i * 16])).size > 2);
  for (const kinds of [[ROOM.shop], [ROOM.home, ROOM.curtain], [], Object.values(ROOM)]) {
    const [those, others] = facesApart(glass, kinds),
      facesOf = ({ position, normal, paint, along, kind, faces }) =>
        Array.from({ length: faces }, (_, i) =>
          [
            [position, 12],
            [normal, 16],
            [paint, 16],
            [along, 8],
            [kind, 16],
          ]
            .map(([values, size]) => values.slice(i * size, (i + 1) * size).join())
            .join('|'),
        );
    assert.equal(those.faces + others.faces, glass.faces);
    assert.ok(facesOf(those).every(face => kinds.includes(Number(face.split('|')[4].split(',')[0]))));
    assert.deepEqual([...facesOf(those), ...facesOf(others)].sort(), facesOf(glass).sort());
  }
  const none = facesApart(new CityFaces().parts(), [ROOM.shop]);
  assert.deepEqual(none.map(({ faces }) => faces), [0, 0]); // prettier-ignore
});

test('a program for some rooms alone holds no word of the others, and houses near by have no whole fronts', () => {
  const uniforms = cityGlassUniforms(cityUniforms(), null),
    textOf = options => {
      const material = createCityGlass(uniforms, options),
        shader = { uniforms: {}, ...THREE.ShaderLib.standard };
      material.onBeforeCompile(shader);
      return { text: shader.fragmentShader, key: material.customProgramCacheKey() };
    },
    all = textOf({}),
    shops = textOf({ rooms: ['shop'] }),
    others = textOf({ rooms: ['home', 'office', 'curtain'] });
  assert.equal(new Set([all.key, shops.key, others.key]).size, 3);
  assert.match(all.text, new RegExp(`kind == ${ROOM.shop}\\b`));
  assert.doesNotMatch(shops.text, /kind (==|>=) \d/);
  assert.doesNotMatch(others.text, new RegExp(`kind (== (${ROOM.shop}|${ROOM.stair})\\b|>= )`));
  for (const level of [LEVEL.near, LEVEL.middle])
    for (const { kind, faces } of glassOf(level)) for (let i = 0; i < faces; i++) assert.ok(kind[i * 16] < ROOM.front);
});

test('a window keeps its reflection when a real room replaces the painted room', () => {
  const uniforms = cityGlassUniforms(cityUniforms(), null);
  const keys = new Set();
  for (const clear of [true, false]) {
    const glass = createCityGlass(uniforms, { clear }),
      shader = { uniforms: {}, ...THREE.ShaderLib.standard };
    glass.onBeforeCompile(shader);
    keys.add(glass.customProgramCacheKey());
    assert.equal(glass.transparent, clear);
    assert.equal(glass.depthWrite, !clear);
    assert.equal(shader.uniforms.uSkyMap, uniforms.uSkyMap);
    assert.match(shader.fragmentShader, /paneMirror = mirrored/);
    assert.equal(shader.fragmentShader.includes('roomBehind('), !clear);
    assert.equal(shader.fragmentShader.includes('vec4(paneMirror, paneShare)'), clear);
    glass.dispose();
  }
  assert.equal(keys.size, 2);
});
