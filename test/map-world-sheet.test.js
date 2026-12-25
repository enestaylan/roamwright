import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWorldSheet } from '../rendering/maps/map-world-sheet.js';
import { rectUnionGaps } from '../runtime/maps/map-view.js';

// A canvas that remembers its rectangles and texts.
function canvas() {
  const drawn = { rects: [], texts: [] };
  const ctx = new Proxy(drawn, {
    get(of, key) {
      if (key === 'measureText') return text => ({ width: text.length * 5 });
      if (key === 'rect') return (...box) => of.rects.push(box);
      if (key === 'fillText') return text => of.texts.push(text);
      if (key in of) return of[key];
      return () => ({ addColorStop() {} });
    },
    set: () => true,
  });
  return { ctx, drawn };
}

const view = k => ({ x0: 0, z0: 0, k, w: 1000, h: 600, u: 1 });
function sheet(options) {
  const glyphs = [],
    { ctx, drawn } = canvas(),
    made = createWorldSheet({
      drawGlyph: (_ctx, id, x, y) => glyphs.push([id, x, y]),
      drawCompass() {},
      ground: () => null,
      frames: [
        { x: 10, y: 10, side: 50 },
        { x: 61, y: 10, side: 50 },
      ],
      sheetWidth: 1000,
      cssWidth: 1000,
      ...options,
    }),
    hits = [];
  return { ...made, paint: (v, content) => made.paint(ctx, v, { hits, marks: [], names: [], ...content }), glyphs, hits, drawn };
}

test('two frames a hair apart are filled with the strip between them, and frames apart are not', () => {
  const s = sheet();
  s.paint(view(1), {});
  assert.deepEqual(s.drawn.rects.at(-1), [60, 10, 1, 50]);
  assert.deepEqual(
    rectUnionGaps([
      { x: 0, y: 0, side: 10 },
      { x: 20, y: 0, side: 10 },
    ]),
    [],
  );
});

test('a mark is drawn, picked and kept clear of each from its own zoom', () => {
  const s = sheet(),
    marks = [
      { x: 100, y: 100, glyph: 'town', size: 1, selectFrom: 2, reach: 8, at: 'town' },
      { x: 200, y: 100, glyph: 'fight', size: 1, from: 2, reach: 8, at: 'fight' },
      { x: 5000, y: 100, glyph: 'inn', size: 1, inside: true, reach: 8, at: 'inn' },
    ];
  s.paint(view(1), { marks });
  assert.deepEqual(s.glyphs, [['town', 100, 100]]);
  assert.equal(s.hits.length, 0);
  s.paint(view(2), { marks });
  assert.deepEqual(s.hits, [
    { x: 200, y: 200, r: 8, at: 'town' },
    { x: 400, y: 200, r: 8, at: 'fight' },
  ]);
});

test('names come in their order, the picked one before all, the visitor only while there is one', () => {
  const s = sheet(),
    names = [
      { text: 'Fen', x: 300, y: 300, px: 10, picked: 'first' },
      { text: 'Sea', x: 500, y: 200, px: 10, on: true, picked: 'always' },
      { visitor: true, text: 'here', px: 10 },
      { text: 'Fen', x: 300, y: 300, px: 10 },
      { text: 'Hut', x: 400, y: 400, px: 10, from: 3 },
      { text: 'Far', x: 4000, y: 300, px: 10, inView: true, look: { must: true } },
    ];
  s.paint(view(1), { names });
  assert.deepEqual([...new Set(s.drawn.texts.splice(0))], ['Sea', 'Fen']);
  s.paint(view(1), { names, picked: 'Fen', visitor: { x: 100, y: 400 } });
  assert.deepEqual([...new Set(s.drawn.texts)], ['Fen', 'Sea', 'here']);
});

test('a picked town is named over its pin, or by its own mark where the pin says nothing: once either way', () => {
  const names = [{ text: 'Weir', x: 300, y: 300, px: 10, look: { must: true }, picked: 'first' }],
    timesNamed = pick => {
      const s = sheet();
      s.paint(view(1), { names, picked: 'Weir', pick });
      return s.drawn.texts.filter(text => text === 'Weir').length;
    };
  assert.equal(timesNamed({ x: 300, y: 300, name: 'Weir' }), 1);
  assert.equal(timesNamed({ x: 300, y: 300, name: null }), 1);
});
