// A group on a narrow way and a walker whose line crosses an obstacle.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createFootLayer } from '../motion/towns/foot-net.js';
import { createFootSteps } from '../motion/towns/foot-steps.js';
import { createPlacePeople, PLACE_PEOPLE } from '../motion/towns/place-people.js';

const heightAt = () => 0,
  way = { x: [0, 12], z: [0, 0], y: [0, 0], at: [0, 12] },
  standing = ax => ({ ax, az: 0, out: 1, ground: 0, speed: 0, travel: 0, yaw: Math.PI / 2 }),
  reaches = (figures, clear, dt) => {
    const [figure] = figures,
      steps = createFootSteps({ heightAt, figures, clear }),
      walker = { way, gone: 0, slowed: 1, dodge: 0, party: { members: figures.map((_, n) => ({ n })) } };
    let least = Infinity;
    for (let i = 0; i < 18 / dt && walker.gone < 11; i++) {
      const { ax, az } = figure;
      steps.begin();
      steps.go(walker, figure, 1.3, dt);
      least = Math.min(least, Math.hypot(figure.ax - 5, figure.az));
      assert.ok(Math.hypot(figure.ax - ax, figure.az - az) <= 1.3 * dt + 1e-6, 'a stride at most');
    }
    assert.ok(figure.ax > 10, 'the way is clear again');
    return least;
  };

test('even a group put down halfway along a narrow path has shoulder room from the first frame', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { figures } = createPlacePeople({
      ways: [{ line: [[0, 0], [20, 0]], width: 0.8 }], // prettier-ignore
      doors: [{ x: 0, z: 0, yaw: Math.PI / 2 }, { x: 20, z: 0, yaw: -Math.PI / 2 }], // prettier-ignore
      heightAt,
      count: 3,
      hour: 12,
      seed,
      manners: { ...PLACE_PEOPLE, together: [0, 0, 1], settlers: 0 },
    });
    assert.equal(figures.filter(f => f.out).length, 3);
    for (const a of figures)
      for (const b of figures) if (a !== b) assert.ok(Math.hypot(a.ax - b.ax, a.az - b.az) >= 0.4, 'friends start apart');
  }
});

test('who catches up with a stopped companion goes past beside them even after waiting', () => {
  for (const hz of [30, 60]) assert.ok(reaches([standing(0), standing(5)], undefined, 1 / hz) >= 0.4);
});

test('who meets a planter across their line walks round it without stepping inside or jumping back', () => {
  const { clear } = createFootLayer({ heightAt, blocks: [{ x: 5, z: 0, r: 1.5 }] });
  for (const hz of [30, 60]) assert.ok(reaches([standing(0)], clear, 1 / hz) >= 1.4);
});

test('a final place inside a planter is refused even after waiting', () => {
  for (const hz of [30, 60]) {
    const figure = standing(3.5),
      { clear } = createFootLayer({ heightAt, blocks: [{ x: 5, z: 0, r: 1.5 }] }),
      steps = createFootSteps({ heightAt, figures: [figure], clear });
    for (let frame = 0; frame < 6 * hz && !figure.isBarred; frame++) {
      steps.begin();
      steps.creep(figure, 4.8, 0, 1 / hz);
      assert.ok(figure.ax <= 3.6, 'nobody steps into it');
    }
    assert.ok(figure.isBarred, 'they can choose a different place');
  }
});

test('unrelated parties placed on the same path leave room between them', () => {
  const figures = [standing(0), standing(0)],
    steps = createFootSteps({ heightAt, figures });
  for (const n of [0, 1]) steps.putPartyAlong([{ way, n }], 0.5, 0.7);
  assert.ok(Math.abs(figures[0].ax - figures[1].ax) >= 0.4);
});

test('two companions taking one detour keep apart from the bend to the end', () => {
  for (const hz of [30, 60]) {
    const figures = [standing(0), standing(0.6)],
      steps = createFootSteps({ heightAt, figures }),
      members = figures.map((_, n) => ({ way, n, gone: 0, slowed: 1, dodge: 0 }));
    for (const member of members) {
      member.party = { members };
      figures[member.n].goesRound = {
        gone: 6,
        points: [
          [3, 0.5],
          [6, 0],
        ],
      };
    }
    for (let i = 0; i < 7 * hz; i++) {
      steps.begin();
      for (const m of members) steps.go(m, figures[m.n], m.n ? 1.1 : 1.6, 1 / hz);
      const [a, b] = figures;
      assert.ok(Math.hypot(a.ax - b.ax, a.az - b.az) >= 0.4);
    }
    assert.ok(figures.every(f => f.ax > 6));
  }
});

test('a detour occupied by somebody standing still is replanned before a queue forms', () => {
  for (const hz of [30, 60]) {
    const figures = [standing(0), standing(3)],
      steps = createFootSteps({ heightAt, figures }),
      walker = { way, gone: 0, slowed: 1, dodge: 0, party: { members: [{ n: 0 }] } },
      [f] = figures;
    f.goesRound = { gone: 6, points: [[6, 0]] };
    let waited = 0;
    for (let i = 0; i < 9 * hz; i++) {
      steps.begin();
      steps.go(walker, f, 1.3, 1 / hz);
      assert.ok(Math.hypot(f.ax - 3, f.az) >= 0.4);
      waited = f.speed < 0.1 ? waited + 1 : 0;
      assert.ok(waited < 2 * hz, 'stopped for two seconds');
    }
    assert.ok(f.ax > 8);
  }
});

test('the last steps to a chair wait for a crossing waiter', () => {
  const figures = [standing(0), standing(0.62)],
    steps = createFootSteps({ heightAt, figures });
  for (let frame = 0; frame < 90; frame++) {
    if (frame === 30) figures[1].out = 0;
    steps.begin();
    steps.creep(figures[0], 1, 0, 1 / 30);
    if (figures[1].out) assert.ok(figures[1].ax - figures[0].ax >= 0.4);
  }
  assert.equal(figures[0].ax, 1);
});
