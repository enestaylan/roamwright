/** Children at tag keep to their ground, go round what stands on it, and it is not always the same one who is after the others. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { insidePolygon } from '../math/plane/polygon.js';
import { TAG_GAME, createTagGame } from '../motion/towns/tag-game.js';

const AREA = [[0, 0], [14, 0], [14, 9], [0, 9]], // prettier-ignore
  TREE = { x: 7, z: 4.5, r: 0.6 },
  play = o =>
    createTagGame({ area: AREA, count: 5, looks: ['boy', 'girl'], blocks: [TREE], heightAt: (x, z) => x * 0.1 + z * 0, seed: 3, ...o });

test('they run about on their own ground and catch one another', () => {
  const game = play(),
    were = new Set(),
    went = game.figures.map(() => 0);
  for (let i = 0; i < 60 * 120; i++) {
    const before = game.figures.map(({ ax, az }) => [ax, az]);
    game.update(1 / 60, 12);
    were.add(game.after());
    for (const [n, { ax, az, ground, speed }] of game.figures.entries()) {
      const step = Math.hypot(ax - before[n][0], az - before[n][1]);
      went[n] += step;
      for (let j = 0; j < n; j++) {
        const other = game.figures[j];
        assert.ok(Math.hypot(ax - other.ax, az - other.az) >= 0.4, 'they tag at arm’s length');
      }
      assert.ok(insidePolygon(AREA, ax, az) && Math.hypot(ax - TREE.x, az - TREE.z) > TREE.r, `${n} at ${ax} ${az}`);
      assert.ok(Math.abs(ground - ax * 0.1) < 1e-9 && speed <= TAG_GAME.pace);
      assert.ok(step < 0.12, `a step of ${step} m in a sixtieth`);
    }
  }
  assert.ok(were.size >= 3, `${were.size} were after the others`);
  assert.ok(
    went.every(far => far > 40),
    String(went.map(Math.round)),
  );
});

test('out of hours nobody is there', () => {
  const game = play({ hours: [[15, 0], [15.1, 1], [19, 1], [19.1, 0]], hour: 10 }); // prettier-ignore
  assert.ok(game.figures.every(({ out }) => out === 0));
  game.update(1 / 60, 16);
  assert.ok(game.figures.every(({ out, look }) => out === 1 && look));
});
