// Quality in a browser: a first visit is Automatic and its level moves by the frames; a level chosen by hand stands still, whatever the
// frames cost, and is there when the page is opened again; Automatic chosen again takes the kept choice away; where the browser keeps nothing
// a choice holds for the page.
import assert from 'node:assert/strict';

const CHOICE = /:quality$/, // the key of the visitor's choice
  LEVELS = ['low', 'medium', 'high'];

const stands = page => page.waitForFunction(() => window.ROAMWRIGHT?.state.mode === 'play');
const levelOf = page => page.evaluate(() => window.ROAMWRIGHT.world.quality.levelNow());
const rankOf = level => LEVELS.indexOf(level.split('+')[0]);
const keptChoice = page =>
  page.evaluate(key => Object.entries(localStorage).find(([name]) => new RegExp(key).test(name))?.[1] ?? null, CHOICE.source);

/** Makes each frame's script take so many milliseconds more; 0 for none. */
const load = (page, ms) =>
  page.evaluate(spent => {
    const { world } = window.ROAMWRIGHT,
      { timing } = world.quality;
    // between the two calls by which a frame is timed
    window.dueAsIs ??= timing.due;
    timing.due = now => {
      const isDue = window.dueAsIs(now),
        until = performance.now() + spent;
      while (performance.now() < until);
      return isDue;
    };
  }, ms);

/** Chooses a level where the visitor does, in the settings: '' stands for Automatic. */
async function choose(page, level) {
  await page.keyboard.press('KeyO');
  await page.locator('[data-row="quality"] select').selectOption(level);
  await page.keyboard.press('KeyO');
}

/**
 * @param {() => Promise<import('playwright').Page>} openPage A page in a context of its own.
 * @param {string} address A world of `createWorld`.
 */
export async function checkKeptQuality(openPage, address) {
  const page = await openPage();
  await page.goto(address);
  await stands(page);
  const first = await levelOf(page);
  assert.equal(await page.evaluate(() => window.ROAMWRIGHT.world.quality.chosenQuality()), null, 'a first visit is Automatic');
  assert.equal(await keptChoice(page), null);
  await load(page, 45);
  await page.waitForFunction(was => window.ROAMWRIGHT.world.quality.levelNow() !== was, first);
  const slower = await levelOf(page);
  assert.ok(rankOf(slower) < rankOf(first) || slower.includes('+'), `slow frames bring it down: ${first} to ${slower}`);

  await choose(page, 'high');
  assert.equal(await levelOf(page), 'high');
  assert.equal(await keptChoice(page), 'high');
  await page.waitForFunction(() => /Suggested/.test(document.getElementById('q-own').textContent)); // the page says that it is a choice
  assert.equal(await page.locator('#q-now').textContent(), 'Quality: High');
  await page.waitForTimeout(6000);
  assert.equal(await levelOf(page), 'high', 'a choice stands still, however slow it is');
  await page.reload();
  await stands(page);
  assert.equal(await levelOf(page), 'high', 'and is there when the page is opened again');
  assert.equal(await page.evaluate(() => window.ROAMWRIGHT.world.quality.chosenQuality()), 'high');

  await choose(page, '');
  assert.equal(await keptChoice(page), null, 'Automatic keeps no choice');
  assert.equal(await page.evaluate(() => window.ROAMWRIGHT.world.quality.chosenQuality()), null);
  assert.deepEqual(page.errors, []);
  await page.context().close();

  const bare = await openPage();
  await bare.addInitScript(() => {
    for (const name of ['localStorage', 'sessionStorage'])
      Object.defineProperty(window, name, {
        get() {
          throw new DOMException('no storage here', 'SecurityError');
        },
      });
  });
  await bare.goto(address);
  await stands(bare);
  await choose(bare, 'low');
  assert.equal(await levelOf(bare), 'low', 'without storage a choice holds for the page');
  assert.deepEqual(bare.errors, []);
  await bare.context().close();
}
