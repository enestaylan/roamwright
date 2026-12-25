// What a tool asks of git, for a run on a machine that has a copy of the checkout without its history: the same run is made here
// first, up to its questions, and git's answers go along with the copy as plain files. A tool that may run there asks git through this file.
//
//   GIT_ANSWERS_TO=<folder>      asks git, and keeps each answer in the folder
//   GIT_ANSWERS_FROM=<folder>    answers from the folder alone
//
// Both runs begin in the same folder of the checkout: an answer is found by the question and by where its repository lies from there.
'use strict';
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const files = require('node:fs');
const path = require('node:path');
const { withInput } = require('./with-input.cjs');

/**
 * Asks git, or the folder of answers that came along.
 *
 * @param {string} tree The repository's folder, or one in it.
 * @param {string[]} args What stands after `git`.
 * @param {string} [input=''] What git reads.
 * @returns {Buffer} Its answer; an error when git fails, or when the question was not asked before the copy was sent.
 */
function askGit(tree, args, input = '') {
  const { GIT_ANSWERS_TO: to, GIT_ANSWERS_FROM: from } = process.env;
  const where = path.relative(files.realpathSync('.'), files.realpathSync(tree));
  const kept = path.join(
    to || from || '',
    createHash('sha1')
      .update(JSON.stringify([where, args, input]))
      .digest('hex'),
  );
  if (from) {
    if (files.existsSync(kept)) return files.readFileSync(kept);
    throw new Error(`git ${args.join(' ')} in ${where || '.'}: not asked before this copy was sent`);
  }
  const answer = withInput(input, stdin =>
    execFileSync('git', ['-C', tree, ...args], { maxBuffer: 1 << 30, stdio: [stdin, 'pipe', 'pipe'] }),
  );
  if (to) {
    files.mkdirSync(to, { recursive: true });
    files.writeFileSync(kept, answer);
  }
  return answer;
}

module.exports = { askGit };
