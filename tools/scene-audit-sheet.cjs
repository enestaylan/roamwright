// Contact sheet rendering and console/JSON reporting for `scene-audit.cjs`.
'use strict';
const fs = require('fs');
const path = require('path');
const { ERROR_KINDS, FAILED, NO_CAST_DRAWN, NO_CAST_PIXELS, PAGE_ERROR, describeError } = require('./scene-audit-beat.cjs');

const SHEET_WIDEST_PX = 4000;
const CELL_W = 640;
const LABEL_H = 28;
const PAD = 10;
const HEADER_H = 92;

/** Colour palette used to highlight flagged and failed tiles on audit contact sheets. */
const TONE = {
  plain: { bar: '#1b2028', text: '#e6edf3' },
  [NO_CAST_DRAWN]: { bar: '#5a1f1f', text: '#ffd7d5' },
  [NO_CAST_PIXELS]: { bar: '#5a4a16', text: '#ffe9a8' },
  failed: { bar: '#5a1f1f', text: '#ffd7d5' },
};

const imageAsDataUrl = file => 'data:image/jpeg;base64,' + fs.readFileSync(file).toString('base64');

/**
 * Draws one labelled audit contact sheet onto a 2D canvas inside a blank page and returns base64 JPEG.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {object} sheet Layout, header, rows, and tone palette.
 * @returns {Promise<string>}
 */
function drawAuditSheetInPage(sheet) {
  const { rows, cols, cellW, cellH, labelH, pad, headerH, heading, legend, tone, fonts } = sheet;
  const canvas = document.createElement('canvas');
  canvas.width = sheet.width;
  canvas.height = sheet.height;
  const g = canvas.getContext('2d');
  g.fillStyle = '#0f1216';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.textBaseline = 'middle';
  g.font = fonts.heading;
  g.fillStyle = '#e6edf3';
  g.fillText(heading, pad, pad + 14);
  g.font = fonts.note;
  g.fillStyle = '#9aa7b4';
  g.fillText(legend, pad, pad + 46);
  const wrap = (text, maxW) => {
    const lines = [];
    let line = '';
    for (const word of text.split(' ')) {
      if (line && g.measureText(line + ' ' + word).width > maxW) {
        lines.push(line);
        line = word;
      } else line = line ? line + ' ' + word : word;
    }
    if (line) lines.push(line);
    return lines;
  };
  return (async () => {
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const y = headerH + r * (cellH + labelH + pad);
      for (let c = 0; c < cols; c++) {
        const x = pad + c * (cellW + pad);
        const cell = row.cells ? row.cells[c] : null;
        g.fillStyle = '#07080a';
        g.fillRect(x, y, cellW, cellH);
        if (cell?.image) {
          const img = new Image();
          img.src = cell.image;
          await img.decode();
          g.drawImage(img, x, y, cellW, cellH);
        }
        const colors = tone[cell?.tone] || tone.plain;
        g.fillStyle = colors.bar;
        g.fillRect(x, y + cellH, cellW, labelH);
        g.fillStyle = colors.text;
        g.font = fonts.note;
        g.fillText(cell?.label ?? '', x + 8, y + cellH + labelH / 2);
      }
      if (row.note) {
        const free = row.cells ? row.cells.findIndex(cell => !cell) : 0;
        const x = pad + Math.max(0, free) * (cellW + pad);
        g.font = fonts.note;
        const lines = wrap(row.note, cellW - 24).slice(0, 5);
        g.fillStyle = 'rgba(15, 18, 22, 0.92)';
        g.fillRect(x + 6, y + 6, cellW - 12, 20 + lines.length * 20);
        g.fillStyle = tone.failed.text;
        lines.forEach((line, i) => g.fillText(line, x + 14, y + 26 + i * 20));
      }
    }
    return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
  })();
}

/**
 * Renders one or more labelled contact sheets for a land's audited scenes from stills on disk.
 *
 * @param {object} options
 * @param {object} options.browser Playwright browser instance.
 * @param {Function} options.within Timeout helper `(ms, label, promise) => Promise`.
 * @param {string} options.outDir Output directory for JPEG sheets.
 * @param {{ width: number, height: number }} options.viewport Captured still dimensions.
 * @param {string} options.land Land identifier.
 * @param {object[]} options.results Audited scene results for this land.
 * @param {object} options.report Overall audit report metadata (`beats`, `rows`, `at`).
 * @returns {Promise<string[]>} Paths of written sheet files.
 */
async function writeAuditSheets({ browser, within, outDir, viewport, land, results, report }) {
  const cols = report.beats.length;
  const cellW = Math.max(160, Math.min(CELL_W, Math.floor((SHEET_WIDEST_PX - PAD * (cols + 1)) / cols)));
  const cellH = Math.round((cellW * viewport.height) / viewport.width);
  const split = results.length > report.rows;
  const files = [];
  const sheetContext = await within(30000, 'a blank page for the sheets', browser.newContext({ viewport: { width: 1480, height: 900 } }));
  try {
    const sheetPage = await sheetContext.newPage();
    for (let from = 0, part = 1; from < results.length; from += report.rows, part++) {
      const partResults = results.slice(from, from + report.rows);
      const rows = partResults.map(result => ({
        cells: report.beats.map((_, i) => {
          const beat = result.beats[i];
          if (!beat?.still) return null;
          const label =
            `${result.id} @ ${beat.t} s   cast ${beat.active}/${beat.onScreen}/${beat.tris}   ${Math.round(beat.fps)} fps` +
            `   shown ${beat.shown}${beat.px < 0 ? '' : `   px ${beat.px}`}`;
          return { label, tone: beat.flags?.[0] || 'plain', image: imageAsDataUrl(beat.still) };
        }),
        note: result.status === 'ok' ? '' : `${result.id}  FAILED: ${result.reason}`,
      }));
      const sheet = {
        rows,
        cols,
        cellW,
        cellH,
        labelH: LABEL_H,
        pad: PAD,
        headerH: HEADER_H,
        tone: TONE,
        fonts: { heading: '600 22px system-ui, -apple-system, sans-serif', note: '600 15px system-ui, -apple-system, sans-serif' },
        width: PAD + cols * (cellW + PAD),
        height: HEADER_H + rows.length * (cellH + LABEL_H + PAD) + PAD,
        heading: `scene audit  ·  land ${land}  ·  scenes ${from + 1}-${from + partResults.length} of ${results.length}  ·  ${report.at}`,
        legend:
          'cast active/on-screen/triangles   fps   shown: figures not hidden   px: pixels the cast covers (at the noise floor with triangles drawn: drawn but not seen)' +
          '      red: NO-CAST-DRAWN   amber: NO-CAST-PIXELS',
      };
      const file = path.join(outDir, split ? `audit-${land}-${part}.jpg` : `audit-${land}.jpg`);
      const encoded = await within(180000, 'the sheet being drawn', sheetPage.evaluate(drawAuditSheetInPage, sheet)).catch(error => {
        console.log(`  sheet ${path.basename(file)} could not be drawn: ${describeError(error)}`);
        return null;
      });
      if (!encoded) continue;
      fs.writeFileSync(file, Buffer.from(encoded, 'base64'));
      files.push(file);
    }
  } finally {
    await sheetContext.close().catch(() => {});
  }
  return files;
}

/**
 * Formats one scene's audit line for console output.
 *
 * @param {object} result Scene audit result record.
 * @param {number} seconds Wall seconds spent auditing the scene.
 * @returns {string}
 */
function formatAuditRow(result, seconds) {
  const beats = result.beats.map(beat => {
    const pixels = beat.px >= 0 ? ` px${beat.px}` : beat.unread ? ` px unread: ${beat.unread.slice(0, 60)}` : '';
    const mark = !beat.flags?.length ? '' : beat.flags.includes(NO_CAST_DRAWN) ? ' !' : ' ~';
    return `(${beat.t}: ${beat.active}/${beat.onScreen}/${beat.tris} ${Math.round(beat.fps)}fps${pixels})${mark}`;
  });
  const shown = result.beats.map(beat => beat.shown);
  const hidden = result.beats.some((beat, i) => shown[i] < beat.active) ? `  shown ${shown.join('/')}` : '';
  const errored = result.problems.some(p => ERROR_KINDS.includes(p.kind)) ? ' !' : '';
  const problems = result.beats.length ? `  problems: ${result.problems.length}${errored}` : '';
  const head = `${result.id.padEnd(18)}${result.land.padEnd(6)}${String(result.dur).padStart(3)}s  `;
  return result.status === 'ok'
    ? `${head}${beats.join(' ')}${hidden}${problems}  ${seconds.toFixed(1)}s`
    : `${head}${beats.join(' ')}${hidden}  FAILED: ${result.reason}`;
}

/**
 * Prints the formatted summary of all audited scenes and flagged defects.
 *
 * @param {object} report Complete audit report object.
 * @param {string} outDir Output directory path.
 * @param {Function} [log=console.log]
 */
function printAuditSummary(report, outDir, log = console.log) {
  const results = report.scenes;
  const beats = results.flatMap(r => r.beats);
  const slow = results.filter(r => r.status === 'ok' && r.problems.some(p => p.kind === 'perf'));
  log(
    `\n== summary: ${results.length} scenes in ${report.lands.length} lands, ${beats.length} beats read, ` +
      `${results.filter(r => r.status !== 'ok').length} failed, wall ${report.wall.toFixed(1)} min`,
  );
  log(`stills: ${outDir}   readings: ${path.join(outDir, 'audit.json')}`);
  log(`sheets: ${report.sheets.map(file => path.basename(file)).join('  ') || 'none'}`);
  for (const [flag, title] of [
    [NO_CAST_DRAWN, 'a beat with a cast active but no cast figure on screen or no cast triangle in the frame'],
    [NO_CAST_PIXELS, "cast triangles in the frame, but hiding the cast changed no more pixels than the frame's own flicker"],
    [PAGE_ERROR, 'errors or warnings in the page log or console while the scene played'],
  ]) {
    const found = results.filter(r => r.flags.includes(flag));
    log(`\n${flag}: ${found.length} scenes  (${title})`);
    for (const r of found) {
      const detail =
        flag === PAGE_ERROR
          ? r.problems
              .filter(p => ERROR_KINDS.includes(p.kind))
              .slice(0, 3)
              .map(p => `${p.kind}${p.n > 1 ? ` x${p.n}` : ''}: ${p.text.slice(0, 150)}`)
              .join('\n' + ' '.repeat(18))
          : r.beats
              .filter(b => b.flags.includes(flag))
              .map(
                b =>
                  `${b.t}s: ${b.onScreen} of ${b.active} on screen, ${b.shown} shown, ${b.submitted} submitted, ${b.tris} tris${
                    b.px < 0 ? '' : `, px ${b.px} (noise ${b.noise})`
                  }`,
              )
              .join(';  ');
      log(`  ${r.id.padEnd(18)}${detail}`);
    }
  }
  if (slow.length) {
    log(
      `\nperf notes in the page log (slow frames, slow loading; not errors): ${slow.reduce((n, r) => n + r.problems.filter(p => p.kind === 'perf').length, 0)} in ${slow.length} scenes`,
    );
  }
  const failed = results.filter(r => r.status !== 'ok');
  if (failed.length) {
    log(`\nFAILED: ${failed.length} scenes`);
    for (const r of failed) log(`  ${r.id.padEnd(18)}${r.reason}`);
  }
}

/**
 * Atomically writes the audit JSON report to `<outDir>/audit.json`.
 *
 * @param {string} outDir
 * @param {object} report
 */
function saveAuditReport(outDir, report) {
  const file = path.join(outDir, 'audit.json');
  fs.writeFileSync(file + '.tmp', JSON.stringify(report, null, 1));
  fs.renameSync(file + '.tmp', file);
}

/**
 * Constructs a standardised failed scene record.
 *
 * @param {object} scene Catalog scene entry.
 * @param {string} reason Failure reason text.
 * @returns {object}
 */
function failedAuditResult(scene, reason) {
  return {
    id: scene.id,
    land: scene.land,
    space: scene.space,
    dur: scene.dur,
    title: scene.title,
    status: 'failed',
    reason,
    beats: [],
    problems: [],
    flags: [FAILED],
  };
}

module.exports = {
  TONE,
  drawAuditSheetInPage,
  writeAuditSheets,
  formatAuditRow,
  printAuditSummary,
  saveAuditReport,
  failedAuditResult,
};
