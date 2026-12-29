// One bar and one count from the choice of a place to the moment the visitor stands there.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createArrivalCount } from '../runtime/loading/arrival-count.js';
import { createLoadingBar, loadingBarHtml } from '../runtime/loading/loading-page.js';
import { bootPage, BOOT_WORDS } from '../runtime/loading/page-boot.js';
import { fakePage } from '../tools/fake-page.mjs';

/** A page as it opens in a tab that keeps `kept`: its first script has run, and `bar` is the world's own. */
function openPage(kept, address, opened = 'navigate', told = null) {
  const host = fakePage(),
    url = new URL(address, 'https://haven.test');
  host.document.body.innerHTML = loadingBarHtml();
  if (told) host.document.body.dataset.arrivalSteps = String(told);
  Object.assign(host, {
    location: { pathname: url.pathname, search: url.search, replace() {} },
    sessionStorage: {
      getItem: key => kept[key] ?? null,
      setItem: (key, value) => (kept[key] = value),
      removeItem: key => delete kept[key],
    },
    performance: { getEntriesByType: () => [{ type: opened }] },
    setTimeout() {},
  });
  const steps = { place: 9, panel: 2 },
    times = { show: 200, wait: 6000, giveUp: 20000 };
  bootPage(host, { keep: 'haven', ready: 'haven', panels: ['map'], keepsPanel: [], base: '/', words: BOOT_WORDS, steps, times });
  const element = host.document.getElementById('load'),
    count = createArrivalCount({ key: 'haven:arrival', storage: () => host.sessionStorage });
  const read = () => {
    const [, step, steps, text] = element.querySelector('span').textContent.match(/^(\d+) of (\d+) · (.+)$/);
    return {
      step: +step,
      steps: +steps,
      text,
      width: 100 * parseFloat(element.querySelector('i').style.transform.match(/scaleX\((.+)\)/)[1]),
    };
  };
  return { bar: createLoadingBar({ element, count }), read };
}
const LAND = ['The ground', 'The town', 'The people', 'The light'];

/** The bar's lines while a page raises its land and takes the visitor to the quay; `until` stops it before that step of the land. */
function raise({ bar, read }, until = LAND.length) {
  const lines = [read()],
    show = (...told) => (bar.show(...told), lines.push(read()));
  show(1, 2, 'Making ready');
  for (let i = 0; i < until; i++) show(i + 1, LAND.length, LAND[i]);
  if (until < LAND.length) return lines;
  bar.handOn();
  show(1, 2, 'Going to the quay', { isLast: true });
  show(2, 2, 'Looking round', { isLast: true });
  return lines;
}
function onlyRises(lines) {
  for (const [i, line] of lines.entries()) {
    assert.ok(line.step <= line.steps && line.width <= 100.001);
    const before = lines[i - 1];
    if (!before) continue;
    assert.ok(line.step >= before.step && line.width >= before.width - 1e-6, `${JSON.stringify(before)} then ${JSON.stringify(line)}`);
    assert.equal(line.steps, before.steps);
  }
  const { step, steps, width } = lines.at(-1);
  assert.deepEqual([step, Math.round(width)], [steps, 100], 'the last step fills the bar');
}

test('from the choice of a land over the load of its page to the quay the count only rises', () => {
  const kept = {},
    left = openPage(kept, '/');
  left.bar.show(1, 9, 'Crossing to the north');
  kept['haven:crossing'] = JSON.stringify({ land: 'north' });
  const lines = [left.read(), ...raise(openPage(kept, '/'))];
  assert.equal(lines[1].text, 'Crossing to the north', 'the new page begins with the line the visitor was reading');
  onlyRises(lines);
  assert.deepEqual(
    lines.map(({ step }) => step),
    [1, 1, 2, 3, 4, 5, 6, 8, 9],
  );
});

test('a place opened by its own address is one count too, and the next journey another', () => {
  const kept = {},
    page = openPage(kept, '/place/quay');
  onlyRises(raise(page));
  page.bar.hide();
  assert.equal(kept['haven:arrival'], undefined);
  page.bar.show(1, 2, 'Going to the mill', { isLast: true });
  assert.deepEqual(page.read(), { step: 1, steps: 2, text: 'Going to the mill', width: 50 });
});

test('a page that is lost on the way and loaded again goes on where the bar stood', () => {
  const kept = {},
    lost = raise(openPage(kept, '/place/quay'), 3);
  onlyRises([...lost, ...raise(openPage(kept, '/place/quay', 'reload'))]);
  raise(openPage(kept, '/place/quay'), 3);
  assert.equal(openPage(kept, '/place/mill').read().step, 1, 'another address is another arrival');
  const crossing = JSON.stringify({ land: 'north', tried: true });
  kept['haven:crossing'] = crossing;
  const again = raise(openPage(kept, '/'), 2);
  onlyRises([...again, ...raise(openPage(kept, '/'))]);
});

test('a job longer than was thought makes the row longer, and the bar still goes on', () => {
  const count = createArrivalCount(),
    seen = [count.step(1, 3, 'Leaving')];
  for (let i = 1; i <= 5; i++) seen.push(count.step(i, 5, `Work ${i}`));
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i].step > seen[i - 1].step && seen[i].share > seen[i - 1].share);
  assert.deepEqual(seen.at(-1), { step: 6, steps: 6, share: 1 });
  assert.deepEqual(count.step(5, 5, 'Work 5'), seen.at(-1), 'the same words are the same step');
});

test("an address's own page tells how far its place is, and the first line counts to it", () => {
  const read = (address, told) => openPage({}, address, 'navigate', told).read().steps;
  assert.equal(read('/location/quay/', 13), 13);
  assert.equal(read('/location/quay/', null), 9);
  assert.equal(read('/map/', 13), 2, 'a panel over the title raises no land');
});
