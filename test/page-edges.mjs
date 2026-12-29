// What stands round the view of a world, in a browser: at a desk by its keys and its buttons, and on a phone held upright, whose page lies on its
// side, by its fingers.
import assert from 'node:assert/strict';

const PHONE = { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

const stands = page => page.waitForFunction(() => window.ROAMWRIGHT?.state.mode === 'play');
const isHidden = (page, id) => page.evaluate(name => document.getElementById(name).hidden, id);
const goingOf = page => page.evaluate(() => window.ROAMWRIGHT.world.visitor.going());
const eyeOf = page => page.evaluate(() => window.ROAMWRIGHT.world.camera.position.toArray());

/** A finger put down at a place of the screen, moved and lifted, as the browser tells it. */
async function drag(page, [x0, y0], [x1, y1], ms) {
  const session = await page.context().newCDPSession(page),
    touch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', [{ x: x0, y: y0 }]);
  await touch('touchMove', [{ x: x1, y: y1 }]);
  await page.waitForTimeout(ms);
  const isShown = await page.locator('.vc-stick').isVisible();
  await touch('touchEnd', []);
  return isShown;
}

async function checkDesk(page, address) {
  await page.goto(address);
  await stands(page);
  assert.equal(await isHidden(page, 'debug'), false, 'the numbers show at a desk');
  await page.waitForFunction(() => /fps[^]*threads/.test(document.getElementById('debug-t').textContent));
  await page.keyboard.press('F3');
  assert.equal(await isHidden(page, 'debug'), true);
  assert.equal(await goingOf(page), 'fly', 'a world opens in the air');
  await page.keyboard.press('KeyF');
  assert.equal(await goingOf(page), 'walk');
  await page.keyboard.press('KeyF');
  assert.equal(await goingOf(page), 'fly');
  assert.ok(await page.evaluate(() => document.getElementById('b-fly').classList.contains('on')));
  assert.match(await page.locator('#toast').textContent(), /fl/i, 'and a message says so');
  await page.locator('#b-map').click();
  assert.ok(await page.evaluate(() => window.ROAMWRIGHT.world.map.isOpen()));
  await page.keyboard.press('KeyM');
  await page.keyboard.press('Slash');
  assert.ok(await page.evaluate(() => document.activeElement?.matches('input')), 'the search takes what is written');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#q-own').textContent(), 'Automatic');
}

async function checkPhone(page, address) {
  await page.goto(address);
  await stands(page);
  const { turned, canvas, limit } = await page.evaluate(() => ({
    turned: document.body.classList.contains('turned'),
    canvas: [window.ROAMWRIGHT.renderer.domElement.width, window.ROAMWRIGHT.renderer.domElement.height],
    limit: [1920, 1080],
  }));
  assert.ok(turned, 'held upright, the page lies on its side');
  assert.ok(canvas[0] > canvas[1] && canvas[0] <= limit[0] && canvas[1] <= limit[1], `${canvas}`);
  assert.equal(await isHidden(page, 'debug'), true);
  assert.equal(await goingOf(page), 'fly', 'a world opens in the air');
  await page.locator('#b-fly').tap();
  assert.equal(await goingOf(page), 'walk');
  assert.equal(await page.locator('.vc-lift').isVisible(), false, 'who walks has nothing to rise by');
  const from = await eyeOf(page);
  // the page's lower left, where its left thumb lies, is the screen's upper left; its way up is the screen's right
  assert.ok(await drag(page, [100, 160], [160, 160], 1500), 'the stick is under the thumb');
  const to = await eyeOf(page);
  assert.ok(Math.hypot(to[0] - from[0], to[2] - from[2]) > 1, 'and the visitor walks');
  assert.equal(await page.locator('.vc-stick').isVisible(), false);
  await page.locator('#b-fly').tap();
  assert.equal(await goingOf(page), 'fly');
  assert.equal(await page.locator('.vc-lift').isVisible(), true);
  await page.locator('#b-controls').tap();
  assert.match(await page.locator('.kg-list').textContent(), /Thumb on the lower left/);
}

/**
 * @param {(options?: object) => Promise<import('playwright').Page>} openPage A page in a context of its own.
 * @param {string} address A world of `createWorld`.
 */
export async function checkPageEdges(openPage, address) {
  for (const [check, options] of [
    [checkDesk, { viewport: { width: 1600, height: 900 } }],
    [checkPhone, PHONE],
  ]) {
    const page = await openPage(options);
    await check(page, address);
    assert.deepEqual(page.errors, []);
    await page.context().close();
  }
}
