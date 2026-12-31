// Whoever walks looks where they go: round a sharp turn, back the way they came, and at any rate of frames. They turn as fast as a person does and go on in the new direction.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createFootLayer } from '../motion/towns/foot-net.js';
import { createFootSteps, stepOver } from '../motion/towns/foot-steps.js';
import { createOpenWalkers } from '../motion/towns/open-walkers.js';
import { footWay } from '../motion/towns/pavement-ways.js';

const CORNERS = {
    'a right angle': [[0, 0], [12, 0], [12, 14]],
    'a sharp turn': [[0, 0], [12, 0], [4, 5], [-6, 12]],
    'back the way they came': [[0, 0], [8, 0], [-8, 0.6]],
  }, // prettier-ignore
  AWAY = Math.cos(1); // facing more than a radian off their way

/** Seconds somebody goes on while they face elsewhere, over how many they go, and the fastest they turn. */
function facing(figures, step, seconds, fps) {
  let [away, on, fastest] = [0, 0, 0];
  for (let i = 0; i < seconds * fps; i++) {
    const was = figures().map(({ ax, az, yaw }) => [ax, az, yaw]);
    step(1 / fps);
    for (const [n, { ax, az, yaw }] of figures().entries()) {
      const [dx, dz] = [ax - was[n][0], az - was[n][1]];
      fastest = Math.max(fastest, Math.abs(Math.atan2(Math.sin(yaw - was[n][2]), Math.cos(yaw - was[n][2]))) * fps);
      if (Math.hypot(dx, dz) * fps < 0.3) continue; // (a shuffle as they turn)
      on += 1 / fps;
      if (Math.cos(Math.atan2(dx, dz) - yaw) < AWAY) away += 1 / fps;
    }
  }
  return { away, on, fastest };
}

for (const [name, line] of Object.entries(CORNERS))
  test(`round ${name} one faces the way one goes, at every rate of frames`, () => {
    for (const fps of [30, 60, 120, 10]) {
      const layer = createFootLayer({ heightAt: () => 0 }),
        way = footWay();
      for (const [x, z] of line) layer.put(way, x, z);
      const figure = { ax: 0, az: 0, ground: 0, yaw: Math.PI / 2, out: 1, travel: 0, speed: 0 },
        walker = { way, gone: 0, slowed: 1, dodge: 0, party: { members: [{ n: 0 }] } },
        steps = createFootSteps({ heightAt: () => 0, figures: [figure] });
      const { away, on, fastest } = facing(
        () => [figure],
        dt => {
          steps.begin();
          if (walker.gone < way.at.at(-1) - 0.3) steps.go(walker, figure, 1.3, dt);
        },
        way.at.at(-1) / 1.3 + 3,
        fps,
      );
      assert.ok(on > 10 && walker.gone >= way.at.at(-1) - 0.3, `${fps} a second: they went on for ${on.toFixed(1)} s`);
      assert.ok(away < 0.35, `${fps} a second: ${away.toFixed(1)} s of ${on.toFixed(1)} facing elsewhere`);
      assert.ok(fastest < 6, `${fps} a second: they spin at ${fastest.toFixed(1)} radians a second`);
    }
  });

test('nor does anybody in open lanes go sideways or backwards', () => {
  const walkers = createOpenWalkers({
    ways: [{ line: [[-14, 0], [0, 0], [-12, 4], [-14, 0]], width: 3 }, { line: [[-14, 0], [-30, 0]], width: 2 }],
    ...{ heightAt: () => 0, count: 12, seed: 4 },
  }); // prettier-ignore
  let now = 0;
  const { away, on } = facing(
    () => walkers.figures,
    dt => walkers.update(dt, (now += dt)),
    120,
    60,
  );
  assert.ok(on > 300 && away < 0.03 * on, `${away.toFixed(0)} s of ${on.toFixed(0)}`);
});

test('their feet hold the ground down a steep way and on a flight of stairs, at every rate of frames', () => {
  const ramp = x => -Math.min(4, Math.max(0, x - 2)),
    stairs = x => -0.16 * Math.min(12, Math.max(0, Math.floor((x - 2) / 0.3) + 1));
  for (const [name, heightAt, most, mean] of [
    ['a steep way', ramp, 0.12, 0.03],
    ['stairs', stairs, 0.15, 0.05],
  ])
    for (const [turned, fps] of [1, -1].flatMap(way => [30, 60, 120].map(rate => [way, rate]))) {
      const ground = x => turned * heightAt(x),
        figure = { ax: 0, az: 0, ground: 0, travel: 0 },
        gaps = [];
      while (figure.ax < 5.4) {
        figure.ax += 1.1 / fps;
        stepOver(figure, 1.1 / fps, ground);
        if (figure.ax > 2) gaps.push(figure.ground - ground(figure.ax));
      }
      const off = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
      assert.ok(Math.max(...gaps.map(Math.abs)) < most, `${name}: ${Math.max(...gaps.map(Math.abs)).toFixed(2)} m off the ground`);
      assert.ok(Math.abs(off) < mean, `${name}: ${off.toFixed(3)} m off it in the mean`);
    }
});
