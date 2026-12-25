// What a herd costs a frame, in one build and in another by turns in one browser, so that both are timed on the same Mac at the same minutes:
//   <address> <build> [<address> <build> ...] [--rounds=4] [--size=3840x2160] [--quality=high] [--hour=0.42]
// It goes to the nearest herd of that build in each world, waits until it is drawn, and prints the middle of the rounds' `bench()` figures:
// milliseconds a frame to the card's own fence, and of those the script's.
'use strict';
const { goToHerdInPage } = require('./herd-walk.cjs');

const DEFAULTS = { rounds: 4, size: '3840x2160', quality: 'high', hour: 0.42 };

/**
 * @param {string[]} [argv=[]]
 * @returns {{ places: Array<{ address: string, build: string }>, rounds: number, size: string, quality: string, hour: number }}
 */
function parseHerdBenchArgs(argv = []) {
  const words = argv.filter(arg => !arg.startsWith('--')),
    options = { ...DEFAULTS };
  for (const arg of argv.filter(arg => arg.startsWith('--'))) {
    const [flag, value] = arg.slice(2).split('=');
    if (!(flag in DEFAULTS) || value === undefined) throw new Error(`Unknown option: ${arg}`);
    options[flag] = typeof DEFAULTS[flag] === 'number' ? +value : value;
  }
  if (!words.length || words.length % 2) throw new Error('give an address and a build for each herd');
  return { ...options, places: words.flatMap((address, i) => (i % 2 ? [] : [{ address, build: words[i + 1] }])) };
}

const middle = list => list.slice().sort((a, b) => a - b)[list.length >> 1];

async function opened(browser, driver, url, { build, size, quality, hour }) {
  const [width, height] = size.split('x').map(Number),
    page = await browser.newPage({ viewport: { width, height } });
  await driver.applyStorage(page, { quality, muted: '1' });
  await driver.enter(page, url, { titledMs: 600000 });
  let found = null;
  for (let i = 0, drawn = false; !drawn && i < 60; i++) {
    found = await page.evaluate(goToHerdInPage, { debug: driver.contract, build, hour });
    await page.waitForTimeout(2000);
    drawn =
      !!found &&
      (await page.evaluate(([d, c]) => !!window[d].crowds[c].herd?.all.some(mesh => mesh.parent?.visible), [driver.contract, found.crowd]));
  }
  if (!found) throw new Error(`no herd of '${build}' at ${url}`);
  return { page, beasts: found.beasts };
}

/**
 * @param {object} driver A page driver (`createPageDriver`).
 * @param {{ argv?: string[], other?: string }} [options] `other`: the second build's address.
 * @returns {Promise<void>}
 */
async function runHerdBench(driver, { argv = [], other = '' } = {}) {
  const { places, rounds, ...options } = parseHerdBenchArgs(argv),
    browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    for (const { address, build } of places) {
      const url = driver.routeUrl(address),
        builds = [];
      if (other) builds.push(['other', await opened(browser, driver, url.replace(driver.BASE, other), { ...options, build })]);
      builds.push(['this', await opened(browser, driver, url, { ...options, build })]);
      const read = builds.map(() => []);
      for (let round = 0; round < rounds; round++)
        for (const i of round % 2 ? [...builds.keys()].reverse() : builds.keys())
          read[i].push(await builds[i][1].page.evaluate(debug => window[debug].bench(40), driver.contract));
      builds.forEach(([name, { beasts }], i) => {
        const of = key => middle(read[i].map(one => one[key])).toFixed(2),
          all = key => read[i].map(one => one[key].toFixed(2)).join(' ');
        console.log(`${address} ${build} ${name}: ${beasts} beasts, frame ${of('ms')} ms (${all('ms')}), script ${of('cpu')} ms (${all('cpu')}), calls ${read[i][0].calls ?? '-'}`); // prettier-ignore
      });
      for (const [, { page }] of builds) await page.close();
    }
  } finally {
    await browser.close();
  }
}

module.exports = { parseHerdBenchArgs, runHerdBench };
