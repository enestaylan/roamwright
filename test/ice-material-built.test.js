import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compactShaders } from '../scripts/browser-scripts.mjs';

// The material as a build ships it: its marked shader text compacted, so that an option written in by looking for a line of the
// source would be lost without a word.
const FILE = new URL('../rendering/land/ice-material.js', import.meta.url);
const shaderOf = (createIceMaterial, options) => {
  const material = createIceMaterial({ sheet: {}, ...options }),
    shader = {
      uniforms: {},
      vertexShader: '',
      fragmentShader: '#include <common>\n#include <color_fragment>\n#include <lights_fragment_end>\n',
    };
  material.onBeforeCompile(shader);
  return shader.fragmentShader.replace(/\s+/g, '');
};

test("a built ice material keeps every material's own numbers", async t => {
  const source = readFileSync(FILE, 'utf8')
      .replace(/from '(\.[^']+)'/g, (_, path) => `from '${new URL(path, FILE)}'`)
      .replaceAll("from 'three'", `from '${import.meta.resolve('three')}'`),
    built = compactShaders({ 'ice.js': source })['ice.js'],
    dir = mkdtempSync(join(tmpdir(), 'ice-built-')),
    file = join(dir, 'ice.mjs');
  t.after(() => rmSync(dir, { recursive: true }));
  assert.ok(built.length < source.length && !built.includes('rime * ${'), 'the shader text is compacted');
  writeFileSync(file, built);
  const { createIceMaterial } = await import(pathToFileURL(file)),
    own = shaderOf(createIceMaterial, { rime: 0.25, shade: 0.5, sky: 0.1, gleam: 0.4, close: 6 });
  for (const number of ['rime*0.200', 'ice*0.500', 'indirectSpecular*=0.100', 'directSpecular*=0.400', '*6.000'])
    assert.ok(own.includes(number), number);
  const plain = shaderOf(createIceMaterial, {});
  assert.ok(plain.includes('rime*0.8') && plain.includes('diffuseColor.rgb=ice;') && !plain.includes('Specular*='));
});
