// A page driver without a browser, for the tests of tools: what a tool runs in the page runs here in Node, against a world made of plain
// objects, and no wait takes time. A tool whose page functions read only the page contract is tested whole with it.
//
//   const driver = fakeDriver({ space: { id: 'valley' }, ... }, { onWait: ms => ... });
//   await myTool(driver, { address: 'location/mill' });
//   driver.did      // [['open', 'location/mill'], ['wait', 3000], ['key down', 'KeyW'], ['still', 'out/mill.jpg'], ...]
'use strict';

/**
 * Makes the driver.
 *
 * @param {object} world What the page's contract holds.
 * @param {object} [options]
 * @param {(ms: number) => void} [options.onWait] Called at every wait of the tool, for the world to move on.
 * @param {Record<string, unknown>} [options.globals={}] Other globals of the page: its `document`, its `location`.
 * @param {Record<string, object>} [options.devtools={}] What the browser's own tools answer, by the command's name.
 * @returns {object} The part of `createPageDriver` a tool uses, and `did`: what it did, in order, each `[deed, about what]`.
 */
function fakeDriver(world, { onWait = () => {}, globals = {}, devtools = {} } = {}) {
  const contract = 'WORLD',
    did = [],
    place = { window: { [contract]: world, ...globals }, ...globals }, // one page: what it is given stays
    page = {
      async evaluate(run, arg) {
        const before = Object.fromEntries(Object.keys(place).map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
        for (const name in place) Object.defineProperty(globalThis, name, { value: place[name], configurable: true, writable: true });
        try {
          return await run(arg);
        } finally {
          for (const name in before)
            if (before[name]) Object.defineProperty(globalThis, name, before[name]);
            else delete globalThis[name];
        }
      },
      async waitForTimeout(ms) {
        did.push(['wait', ms]);
        onWait(ms);
      },
      async screenshot({ path }) {
        did.push(['still', path]);
      },
      keyboard: { down: async key => did.push(['key down', key]), up: async key => did.push(['key up', key]) },
      addStyleTag: async ({ content }) => did.push(['style', content]),
      route: async pattern => did.push(['route', pattern]),
    },
    context = {
      close: async () => did.push(['close', 'visit']),
      addInitScript: async () => did.push(['init script', '']),
      newCDPSession: async () => ({
        send: async command => {
          did.push(['devtools', command]);
          return devtools[command];
        },
      }),
    };
  return {
    did,
    contract,
    chromium: { launch: async () => ({}) },
    GPU: {},
    BASE: 'http://this.test/',
    OUT: 'out',
    canvasSelector: '#c',
    longRun() {},
    async openWorld(_browser, { address = '', base = 'http://this.test/', prepare } = {}) {
      did.push(['open', base === this.BASE ? address : base + address]);
      await prepare?.(context, page);
      return { context, page };
    },
    closeBrowser: async () => did.push(['close', 'browser']),
  };
}

module.exports = { fakeDriver };
