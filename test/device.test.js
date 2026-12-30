import assert from 'node:assert/strict';
import test from 'node:test';
import { coresToUse, describeDevice, readDevice } from '../runtime/device/device.js';
import { workerCapacity } from '../runtime/workers/pool.js';
import { createDeviceQuality } from '../runtime/device/device-quality.js';

const page = ({ touchPoints = 0, coarse = false, fine = true, width = 1440, height = 900, memory, cores } = {}) => ({
  navigator: { maxTouchPoints: touchPoints, deviceMemory: memory, hardwareConcurrency: cores },
  screen: { width, height },
  matchMedia: query => ({ matches: query === '(pointer:coarse)' ? coarse : query === '(any-pointer:fine)' ? fine : false }),
});

test('a phone, a tablet and a desktop are told apart, and what each is geared to', () => {
  const phone = readDevice(page({ touchPoints: 5, coarse: true, fine: false, width: 390, height: 840 }));
  assert.deepEqual([phone.kind, phone.aim, phone.touch, phone.handheld], ['phone', 'performance', true, true]);
  const turned = readDevice(page({ touchPoints: 5, coarse: true, fine: false, width: 840, height: 390 }));
  assert.equal(turned.kind, 'phone', 'on its side it is the same phone');
  const tablet = readDevice(page({ touchPoints: 5, coarse: true, fine: false, width: 768, height: 1024 }));
  assert.deepEqual([tablet.kind, tablet.aim, tablet.touch, tablet.handheld], ['tablet', 'quality', true, true]);
  const desk = readDevice(page({ memory: 16, cores: 10 }));
  assert.deepEqual([desk.kind, desk.aim, desk.touch, desk.handheld], ['desktop', 'quality', false, false]);
  assert.equal(desk.memoryGB, 16);
  assert.equal(desk.cores, 10);
  const touchLaptop = readDevice(page({ touchPoints: 10 }));
  assert.deepEqual([touchLaptop.kind, touchLaptop.touch, touchLaptop.handheld], ['desktop', true, false]);
  const tabletWithTrackpad = readDevice(page({ touchPoints: 5, coarse: true, fine: true, width: 768, height: 1024 }));
  assert.equal(tabletWithTrackpad.kind, 'desktop', 'a fine pointer makes it a desk');
});

test('a page works with fewer cores where whoever opened it said so, and still knows its device for what it is', () => {
  const scope = { navigator: { hardwareConcurrency: 10 }, roamwrightCores: 3 };
  assert.deepEqual([coresToUse(scope), workerCapacity(coresToUse(scope)), readDevice(scope).cores], [3, 2, 10]);
  assert.equal(coresToUse({ ...scope, roamwrightCores: 24 }), 10, 'never more than there are');
  assert.equal(coresToUse({ navigator: scope.navigator }), 10, 'a visitor`s page has them all');
  assert.equal(coresToUse({}), undefined);
});

test('with nothing to read a device is a desktop, and a caller may draw the phone`s line elsewhere', () => {
  assert.equal(readDevice({}).kind, 'desktop');
  assert.equal(describeDevice().kind, 'desktop');
  assert.equal(describeDevice({ touch: true, coarsePointer: true, finePointer: false, shortSide: 700 }).kind, 'tablet');
  assert.equal(describeDevice({ touch: true, coarsePointer: true, finePointer: false, shortSide: 700, phoneShortSide: 800 }).kind, 'phone');
});

test('the first guess at a preset takes a device`s description', () => {
  const gl = { RENDERER: 1, getExtension: () => null, getParameter: () => 'Apple GPU' };
  const renderer = { getContext: () => gl };
  const guess = device => createDeviceQuality({ renderer, device }).deviceQuality();
  assert.equal(guess(describeDevice({ memoryGB: 16, cores: 10 })), 'high');
  assert.equal(guess(describeDevice({ memoryGB: 16, cores: 4 })), 'medium');
  assert.equal(guess(describeDevice({ touch: true, coarsePointer: true, finePointer: false, shortSide: 390, memoryGB: 8 })), 'medium');
  assert.equal(guess(describeDevice({ touch: true, coarsePointer: true, finePointer: false, shortSide: 390, memoryGB: 4 })), 'low');
  assert.equal(guess(describeDevice({ memoryGB: 2 })), 'low');
});
