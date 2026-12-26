// What a series of first visits to the places of two builds comes to: every visit beside the medians of its side, as a table.
//
//   node visit-summary.cjs <folder> [visits a side=6] [--sides=before,after] [--route=location/]
//
// The folder holds a report for each visit, `cold-<place>-<side>-<round>-report.json`, as a watch set into the page writes it:
// { route, kind, fresh, readyMs, preparationMs, programsAtReady, programsAtEnd, frames: [{ at, ms }], errors: [] }. Which places there
// are comes from the reports: a place a world adds joins by itself. The tables go to <folder>/visit-summary.md, a line for each side
// to the output.
'use strict';
const files = require('node:fs');
const path = require('node:path');
const { median } = require('./program-pricer.cjs');

const SIDES = ['before', 'after'];

/**
 * Reads the reports of a folder.
 *
 * @param {string} folder Where they lie.
 * @param {object} [options]
 * @param {string[]} [options.sides=['before', 'after']] What the two builds are called in the reports' names.
 * @param {string} [options.route='location/'] What stands before a place's name in its address.
 * @returns {object[]} Each report with its `file`, `place`, `side` and `round`; an error when there is none, or when one is of
 *   another place or of a visit that was not a first one to its end.
 */
function readReports(folder, { sides = SIDES, route = 'location/' } = {}) {
  const named = new RegExp(`^cold-([a-z0-9-]+)-(${sides.join('|')})-(\\d+)-report\\.json$`),
    found = files
      .readdirSync(folder)
      .filter(name => named.test(name))
      .sort();
  if (!found.length) throw new Error(`no reports of first visits in ${folder}`);
  return found.map(name => {
    const [, place, side, round] = name.match(named),
      report = JSON.parse(files.readFileSync(path.join(folder, name), 'utf8'));
    if (report.route !== route + place) throw new Error(`${name} opened ${report.route || 'no requested place'}`);
    if (!report.fresh || !(report.readyMs > 0) || !(report.programsAtReady > 0)) throw new Error(`${name} is not a completed first visit`);
    return { ...report, file: name, place, side, round: +round };
  });
}

/**
 * Puts the visits together by place, kind and side.
 *
 * @param {object[]} reports What {@link readReports} gave.
 * @param {number} [expected=6] How many visits each side of each place must have.
 * @returns {object[]} `{ place, kind, side, visits, medianReadyMs, medianPreparationMs, frames, longestFrameMs }` each.
 */
function summarize(reports, expected = 6) {
  const groups = Map.groupBy(reports, ({ place, kind, side }) => `${place}:${kind}:${side}`);
  return [...groups]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([key, visits]) => {
      const [place, kind, side] = key.split(':');
      if (visits.length !== expected) throw new Error(`${key} has ${visits.length} visits, expected ${expected}`);
      visits.sort((first, second) => first.round - second.round);
      const frames = visits.flatMap(visit => visit.frames);
      return {
        place,
        kind,
        side,
        visits,
        medianReadyMs: median(visits.map(visit => visit.readyMs)),
        medianPreparationMs: median(visits.map(visit => visit.preparationMs)),
        frames,
        longestFrameMs: frames.length ? Math.max(...frames.map(frame => frame.ms)) : 0,
      };
    });
}

/**
 * Writes the summary as Markdown: a table of its visits for each place and side, and a line of medians under it.
 *
 * @param {object[]} groups What {@link summarize} gave.
 * @returns {string}
 */
function markdown(groups) {
  const lines = [];
  for (const group of groups) {
    lines.push(
      `### ${group.place} (${group.kind})`,
      '',
      '| Side | Round | Ready ms | Preparation ms | Frames over 50 ms (at ms: length ms) | Programs at ready / end | Errors |',
      '| --- | ---: | ---: | ---: | --- | ---: | --- |',
    );
    for (const visit of group.visits) {
      const frames = visit.frames.map(frame => `${frame.at}: ${frame.ms}`).join(', ') || 'none';
      lines.push(
        `| ${group.side} | ${visit.round} | ${visit.readyMs} | ${visit.preparationMs} | ${frames} | ${visit.programsAtReady} / ${visit.programsAtEnd} | ${visit.errors.length} |`,
      );
    }
    lines.push(
      '',
      `- ${group.side}: median ready ${group.medianReadyMs} ms, preparation ${group.medianPreparationMs} ms over ${group.visits.length} visits; ${group.frames.length} frames over 50 ms, longest ${group.longestFrameMs} ms.`,
      '',
    );
  }
  return lines.join('\n');
}

function main(words) {
  const told = Object.fromEntries(words.filter(word => word.startsWith('--')).map(word => word.slice(2).split('='))),
    [folder = '.', expected = 6] = words.filter(word => !word.startsWith('--'));
  const groups = summarize(readReports(folder, { sides: told.sides?.split(','), route: told.route }), +expected),
    output = path.resolve(folder, 'visit-summary.md');
  files.writeFileSync(output, markdown(groups));
  for (const { place, kind, side, visits, medianReadyMs, medianPreparationMs, frames } of groups)
    console.log(
      `${place} ${kind} ${side}: ${visits.length} visits, ready ${medianReadyMs} ms, preparation ${medianPreparationMs} ms, ${frames.length} frames over 50 ms`,
    );
  console.log(`written ${output}`);
}

module.exports = { markdown, readReports, summarize };
if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`FAILED ${error.message}`);
    process.exitCode = 1;
  }
}
