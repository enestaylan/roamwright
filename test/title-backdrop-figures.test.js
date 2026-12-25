import assert from 'node:assert/strict';
import test from 'node:test';
import {
  drawWingedBeast,
  paintDuneShore,
  paintDustColumn,
  paintFarShip,
  paintFloatingMountain,
  wingBeat,
} from '../rendering/pages/title-backdrop-figures.js';
import { mulberry32 } from '../math/numbers/random.js';

// A context that writes down the points drawn to and the colours set.
function recorder() {
  const seen = { points: [], colours: [], fills: 0 },
    to = (...at) => seen.points.push(at.slice(-2)),
    gradient = () => ({ addColorStop: (_at, colour) => seen.colours.push(colour) }),
    context = { createLinearGradient: gradient, createRadialGradient: gradient, moveTo: to, lineTo: to, quadraticCurveTo: to };
  for (const name of ['beginPath', 'closePath', 'save', 'restore', 'clip', 'stroke', 'ellipse', 'fillRect']) context[name] = () => {};
  context.fill = () => seen.fills++;
  for (const name of ['fillStyle', 'strokeStyle'])
    Object.defineProperty(context, name, { set: colour => typeof colour === 'string' && seen.colours.push(colour) });
  return { context, seen };
}
function painted(paint) {
  const { context, seen } = recorder();
  let size;
  paint((width, height, draw) => {
    size = [width, height];
    draw(context, width, height);
    return size;
  });
  assert.ok(seen.points.flat().every(Number.isFinite));
  return { ...seen, size };
}
const createPath = () => ({ moveTo() {}, lineTo() {}, closePath() {} });

test('each figure is painted in the colours asked for', () => {
  const colours = {
    dust: painted(createSprite => paintDustColumn(80, 200, mulberry32(1), { puff: [1, 2, 3], light: [4, 5, 6], createSprite })).colours,
    shore: painted(createSprite => paintDuneShore(400, 60, mulberry32(1), { water: ['navy', 'teal'], glint: 'gold', createSprite }))
      .colours,
    ship: painted(createSprite => paintFarShip(40, mulberry32(1), { hull: 'black', sails: ['red', 'blue'], createSprite })).colours,
    mountain: painted(createSprite => paintFloatingMountain(90, mulberry32(1), { edge: 'pink', createPath, createSprite })).colours,
  };
  assert.ok(colours.dust.includes('rgba(1,2,3,0)') && colours.dust.includes('rgba(4,5,6,0.3)'));
  for (const colour of ['navy', 'teal', 'gold']) assert.ok(colours.shore.includes(colour));
  assert.ok(colours.ship.includes('black') && colours.ship.includes('red') && !colours.ship.includes('#4a4440'));
  assert.ok(colours.mountain.includes('pink'));
});

test('a column of dust has as many billows as asked, and widens as it climbs', () => {
  const column = puffs => painted(createSprite => paintDustColumn(100, 300, mulberry32(2), { puffs, createSprite }));
  assert.equal(column(20).colours.length - column(10).colours.length, 20);
  const { points } = column(0),
    wide = height => {
      const across = points.filter(([, y]) => Math.abs(y - height) < 1).map(([x]) => x);
      return Math.max(...across) - Math.min(...across);
    };
  assert.ok(wide(0) > 2 * wide(300));
});

test('a ship keeps within its picture, and some have two masts', () => {
  const fills = new Set();
  for (let seed = 0; seed < 12; seed++) {
    const ship = painted(createSprite => paintFarShip(50, mulberry32(seed), { createSprite }));
    assert.ok(ship.points.every(([x, y]) => x >= 0 && x <= 50 && y >= 0 && y <= 45));
    fills.add(ship.fills);
  }
  assert.equal(fills.size, 2);
});

test('a beast glides on raised wings and beats between', () => {
  const held = wingBeat(0, { beat: 1, glide: 4, phase: -Math.PI / 2, raise: 0.4 });
  assert.deepEqual(held, { flap: 0.4, bend: 0.4 });
  let least = 1,
    most = -1;
  for (let t = 0; t < 8; t += 0.02) {
    const { flap } = wingBeat(t, { beat: 1, glide: 4 });
    least = Math.min(least, flap);
    most = Math.max(most, flap);
  }
  assert.ok(least < -0.9 && most > 0.9);
});

test('a drawn beast is as great as its span, its wingtips where they are asked to be', () => {
  const highest = flap => {
    const { context, seen } = recorder();
    drawWingedBeast(context, { x: 200, y: 100, span: 60, flap, bend: flap });
    assert.ok(seen.points.every(([x]) => Math.abs(x - 200) <= 30));
    return Math.min(...seen.points.map(([, y]) => y));
  };
  assert.ok(highest(1) < highest(0) && highest(0) < 100);
});
