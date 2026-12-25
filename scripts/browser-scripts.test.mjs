/**
 * Tests of the page's own scripts as they are made small.
 * @module
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import * as esbuild from 'esbuild';
import { bundleInlineScripts, bundleScript } from './browser-scripts.mjs';

test('a classic script is bundled as one minified closure that keeps its answer', () => {
  const bundled = bundleScript(esbuild, 'const alpha = 1 + 2; console.log(alpha);');
  assert.equal(bundled, '(()=>{console.log(3);})();');
});

test('the inline scripts of a page are bundled in place: a classic one minified, a module one left to the browser', () => {
  const html = bundleInlineScripts(
    esbuild,
    '<html><head><script>const x = 10; window.y = x + 1;</script><script type="module">import "./a.js";</script></head></html>',
  );
  assert.equal(html, '<html><head><script>(()=>{window.y=11;})();</script><script type="module">import "./a.js";</script></head></html>');
  const cache = new Map();
  assert.equal(bundleInlineScripts(esbuild, '<p>no scripts here</p>', cache), '<p>no scripts here</p>');
});
