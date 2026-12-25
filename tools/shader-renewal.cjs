// Browser-independent CLI flags for first-visit shader renewal. The canonical page function is rendering/loading/shader-renewal.js;
// load it before handing it to Playwright's addInitScript (its source must stand alone in the page).
'use strict';

async function loadRenewShaders() {
  return (await import('../rendering/loading/shader-renewal.js')).renewShaders;
}

// The switches a tool takes for the above, and its other arguments without them:
//   --fresh[=<n>]  every shader made new for each page the tool loads (numbered from <n>, or from the clock), a first visit's
//   --parallel     the driver asked for parallel shader compile in every shader
function renewalFlags(argv) {
  let start;
  const parallel = argv.some(word => word === '--parallel'),
    rest = argv.filter(word => !/^--fresh(=[0-9]+)?$/.test(word) && word !== '--parallel');
  for (const word of argv) {
    const match = /^--fresh(?:=([0-9]+))?$/.exec(word);
    if (match) start = match[1] === undefined ? Date.now() % 1000000 : +match[1];
  }
  return { fresh: start !== undefined, start, parallel, rest };
}

// The salt for the <n>th page a tool loads under --fresh: never one an earlier page of the run had.
const saltFor = (renewal, n) => renewal.start + n;

module.exports = { loadRenewShaders, renewalFlags, saltFor };
