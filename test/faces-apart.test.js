// The panes of shops and of all other rooms taken apart, each to be drawn by a program that knows no more than it must.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces, facesApart, ROOM, SIDE, SURFACE, SURFACES } from '../geometry/builder/city-surface.js';
import { buildHouse } from '../geometry/towns/city-building.js';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { frontKind } from '../geometry/towns/city-far-front.js';
import { LEVEL } from '../geometry/towns/city-window.js';
import { cityGlassUniforms, createCityGlass } from '../rendering/towns/city-glass.js';
import { cityUniforms, createCityMaterial } from '../rendering/towns/city-material.js';
import * as THREE from 'three';

const { houses } = planQuarter({ seed: 7 }),
  glassOf = level => houses.map(spec => buildHouse(spec, { level }).glass);

test('every surface fits beside both worn sides in the same byte', () => {
  const faces = new CityFaces(),
    colour = [120, 100, 80];
  for (const kind of Object.values(SURFACE)) assert.ok(kind < SURFACES && kind + 3 * SURFACES <= 255);
  faces.use(SURFACE.travertine, colour).slab([0, 1], [0, 1], [0, 1], SIDE.all);
  faces.use(SURFACE.mottledTravertine, colour).slab([2, 3], [0, 1], [0, 1], SIDE.all);
  faces.use(SURFACE.paint, colour).panel(4, 0, 5, 1);
  const parts = faces.parts(),
    [stone, rest] = facesApart(parts, [SURFACE.travertine]),
    [mottled, paint] = facesApart(rest, [SURFACE.mottledTravertine]);
  assert.equal(stone.faces, 6);
  assert.equal(mottled.faces, 6);
  assert.equal(mottled.kind[0], SURFACE.mottledTravertine + 3 * SURFACES);
  assert.equal(paint.faces, 1);
  assert.equal(stone.box, parts.box);
  assert.equal(stone.kind[0], SURFACE.travertine + 3 * SURFACES);
});

test('wear leaves a brick a brick, and a distant front keeps its whole number after a split', () => {
  const walls = new CityFaces(),
    glass = new CityFaces({ panes: true }),
    colour = [120, 100, 80];
  walls.use(SURFACE.brick, colour).slab([0, 1], [0, 1], [0, 1], SIDE.all);
  walls.use(SURFACE.render, colour).panel(3, 0, 4, 1);
  const parts = walls.parts(),
    [brick, render] = facesApart(parts, [SURFACE.brick]);
  assert.ok(parts.kind[0] >= SURFACES);
  assert.equal(brick.faces, 6);
  assert.equal(render.faces, 1);
  assert.deepEqual(brick.kind, parts.kind.slice(0, 6 * 16));
  glass.use(ROOM.shop, colour).panel(0, 0, 1, 1);
  glass.use(SURFACES + ROOM.shop, colour).panel(1, 0, 2, 1);
  const [shops, fronts] = facesApart(glass.parts(), [ROOM.shop]);
  assert.equal(shops.faces, 1);
  assert.equal(facesApart(fronts, [ROOM.shop])[0].faces, 0);
});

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

test('the card reads the whole number of a pane, so that a distant front stays a wall with windows', () => {
  const read = material => {
    const { vertexShader, fragmentShader } = THREE.ShaderLib.standard,
      shader = { uniforms: {}, vertexShader, fragmentShader };
    material.onBeforeCompile(shader);
    return /vMade = vec2\((.*), aKind\.y\)/.exec(shader.vertexShader)[1];
  };
  assert.ok(frontKind(0.42, 0.48) >= SURFACES); // cut to a surface's number, it would be a room as large as its bay
  assert.equal(read(createCityGlass(cityGlassUniforms(cityUniforms(), null))), 'aKind.x');
  assert.equal(read(createCityMaterial(cityUniforms())), `mod(aKind.x, ${SURFACES}.0)`);
});
