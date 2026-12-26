// Runs a child that reads a long input to its end. The input lies in a file: handed over by Node's own `input`, through a socket, its end
// was lost now and then on a loaded machine, and the two then waited for each other for good.
'use strict';
const files = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');

/**
 * Lays a text in a file for as long as a child reads it.
 *
 * @template Answer
 * @param {string | Buffer} input What the child reads.
 * @param {(stdin: number) => Answer} run Runs the child to its end; `stdin` is the open file, for the first place of the child's `stdio`.
 * @returns {Answer} What `run` gave.
 */
function withInput(input, run) {
  const folder = files.mkdtempSync(path.join(tmpdir(), 'input-'));
  try {
    const file = path.join(folder, 'input');
    files.writeFileSync(file, input);
    const stdin = files.openSync(file);
    try {
      return run(stdin);
    } finally {
      files.closeSync(stdin);
    }
  } finally {
    files.rmSync(folder, { recursive: true, force: true });
  }
}

module.exports = { withInput };
