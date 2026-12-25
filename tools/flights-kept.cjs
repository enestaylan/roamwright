// The short flights over two builds that a stopped run had flown, kept on the host that flew them: the next run over the same two pages
// flies only what is missing. A run that comes to its verdict keeps nothing, so no page is ever judged twice by the same flights.
'use strict';
const { createHash } = require('node:crypto');
const { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } = require('node:fs');
const path = require('node:path');

const KEPT_MS = 86400000;

/** @returns {Promise<string>} What names a page: its document and the scripts it names, which name every other file by its content. */
async function pageOf(url) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url} answered ${answer.status}`);
  const document = await answer.text(),
    scripts = new Set([...document.matchAll(/"([^":\s]+\.js)"/g)].map(([, script]) => new URL(script, url).href)),
    texts = await Promise.all([...scripts].map(script => fetch(script).then(reply => reply.text())));
  return createHash('sha256')
    .update([document, ...texts].join('\n'))
    .digest('hex');
}

/**
 * @param {string} folder Where the flights are kept.
 * @param {string[]} builds The two builds' addresses, the candidate's first.
 * @param {string} [how=''] What else the flights depend on, such as how long a leg is.
 * @param {(url: string) => Promise<string>} [nameOf=pageOf]
 * @returns {Promise<{ candidate: object, reference: object, add: Function, drop: Function }>} The flights kept, by city: whole pairs,
 *   and a first flight of the candidate alone. `add(side, city, flight)` keeps one more, `drop()` forgets them all.
 */
async function keptFlights(folder, builds, how = '', nameOf = pageOf) {
  const pages = await Promise.all(builds.map(nameOf));
  const file = path.join(
    folder,
    `${createHash('sha256')
      .update([...pages, how].join(' '))
      .digest('hex')
      .slice(0, 24)}.jsonl`,
  );
  mkdirSync(folder, { recursive: true });
  for (const name of readdirSync(folder)) {
    const old = path.join(folder, name);
    if (Date.now() - (statSync(old, { throwIfNoEntry: false })?.mtimeMs ?? Infinity) > KEPT_MS) rmSync(old, { force: true });
  }
  const flights = { candidate: {}, reference: {} };
  for (const line of existsSync(file) ? readFileSync(file, 'utf8').split('\n') : [])
    try {
      const { side, city, flight } = JSON.parse(line);
      (flights[side][city] ??= []).push(flight);
    } catch {
      // the stop came while it was written
    }
  for (const city of new Set([...Object.keys(flights.candidate), ...Object.keys(flights.reference)])) {
    const [here, there] = [flights.candidate[city] ?? [], flights.reference[city] ?? []];
    here.length = Math.min(here.length, Math.max(1, there.length));
    there.length = Math.min(here.length, there.length);
    if (!here.length) delete flights.candidate[city];
    if (!there.length) delete flights.reference[city];
  }
  return {
    ...flights,
    add: (side, city, flight) => appendFileSync(file, `${JSON.stringify({ side, city, flight })}\n`),
    drop: () => rmSync(file, { force: true }),
  };
}

module.exports = { keptFlights, pageOf };
