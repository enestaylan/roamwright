import assert from 'node:assert/strict';
import test from 'node:test';
import { splitCrag } from '../geometry/rooms/split-crag-part.js';
import { standing } from '../geometry/props/craft.js';
import { GB } from '../geometry/builder/builder.js';
import { carvedOutcrop } from '../geometry/land/carved-outcrop.js';
import { buildLogTrack } from '../geometry/props/timber-deck.js';
import { deckTop } from '../motion/solids/spaces.js';

test('a relief changes only the front of the stone and all its coordinates are finite', () => {
  const carve = reliefs => {
    const rock = new GB();
    carvedOutcrop(rock, {
      width: 12,
      depth: 4,
      height: 6,
      ground: () => 0,
      noise: () => 0.5,
      colour: [0.3, 0.3, 0.3],
      reliefs,
      columns: 24,
      rows: 12,
    });
    return rock.parts().position;
  };
  const plain = carve([]),
    relief = carve([{ x: 0, y: 2, width: 2, height: 2, depth: 1, marks: [[0, 0, 1, 1, 1]] }]);
  assert.equal(plain.length, relief.length);
  let proud = 0;
  for (let i = 2; i < plain.length; i += 3) {
    assert.ok(Number.isFinite(relief[i]));
    if (plain[i] < 0) assert.equal(plain[i], relief[i]);
    proud = Math.max(proud, relief[i] - plain[i]);
  }
  assert.ok(proud > 0.8);
});
test('a log track supports its full width at the grade of every span', () => {
  const kit = { wood: new GB(), rubble: new GB() };
  const decks = buildLogTrack(kit, {
    points: [
      [0, 1, 0],
      [0, 3, 10],
      [10, 2, 10],
    ],
    ground: () => 0,
    width: 4,
    random: () => 0.5,
  });
  assert.equal(decks.length, 2);
  assert.ok(Math.abs(deckTop(decks, 1.98, 5) - 2.03) < 1e-6);
  assert.ok(Math.abs(deckTop(decks, 5, 10) - 2.53) < 1e-6);
  assert.equal(deckTop(decks, 2.1, 4), -Infinity);
  assert.ok(kit.wood.count && kit.rubble.count);
});

test('the clay kiln is open into its dark firing chamber', async () => {
  const { buildClayKiln } = await import('../geometry/towns/clay-kiln.js');
  const rubble = new GB();
  buildClayKiln({ rubble }, { radius: 2, height: 3 });
  const { position } = rubble.parts();
  let atCrown = 0;
  for (let i = 0; i < position.length; i += 3) {
    if (position[i + 1] > 2.9) atCrown++;
    if (position[i + 1] < 0 && position[i + 2] > 0) assert.ok(Math.abs(position[i]) > 0.3);
  }
  assert.ok(atCrown > 0);
});

test('a split crag follows a slope when turned and cuts cracks only into its face', () => {
  function face(cracks) {
    const builder = new GB(),
      at = standing(7, 1, 5, Math.PI / 2),
      groundAt = x => 1 + (x - 7) / 4,
      { foot } = splitCrag(builder, { at, groundAt, deep: 8, cracks, columns: 60, rows: 15 });
    assert.deepEqual(foot.at.elements.slice(12, 15), [11, 2, 5]);
    return builder.parts().position;
  }
  const plain = face(0),
    cut = face(8);
  assert.ok(cut.every(Number.isFinite));
  assert.ok(cut.some((v, i) => i % 3 === 0 && v < plain[i] - 0.3));
  for (let i = 0; i < plain.length; i += 3) if (plain[i] < 6) assert.equal(cut[i], plain[i]);
});
