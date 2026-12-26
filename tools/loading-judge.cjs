/**
 * The judge of a loading bar: what a page shows at one moment, and whether a visitor who waited always saw that something loads, and what.
 * `loading-gaps.cjs` plays the arrivals.
 * @module
 */
'use strict';

const SAMPLE_MS = 200;

/**
 * What the page shows now. It runs in the page, so it stands by itself.
 * @param {{ contract: string, waiting?: string }} marks The name of the page's contract, and the words a wiki shows until it is there.
 * @returns {object} The bar and its words, the title, the curtain, the open panel, the space and the scene.
 */
function readPageSample({ contract, waiting }) {
  const load = document.getElementById('load');
  const loadText = document.getElementById('load-text');
  const loadBar = document.getElementById('load-bar');
  const title = document.getElementById('title');
  const fade = document.getElementById('fade');
  const app = window[contract] || null;

  const titleStyle = title ? getComputedStyle(title) : null;
  const titleVisible = !!(title && !title.hidden && !title.classList.contains('gone') && parseFloat(titleStyle.opacity || '1') > 0.05);
  const titleGone = !title || title.hidden || title.classList.contains('gone');

  const fadeInline = fade ? fade.style.opacity : '';
  const fadeOpacity = fade ? parseFloat(getComputedStyle(fade).opacity || '0') : 0;
  const curtainDown = fadeInline === '1';

  const openPanel = [...document.querySelectorAll('.pf-panel')].find(el => !el.hidden);
  const panelId = openPanel ? openPanel.id : null;

  let barShown = false;
  let barHost = null;
  let barCovered = false;
  if (load) {
    barHost = load.parentNode ? load.parentNode.id || load.parentNode.tagName.toLowerCase() : null;
    if (!load.hidden) {
      const ls = getComputedStyle(load);
      const inTitle = load.parentNode === title;
      const visibleSelf = ls.display !== 'none' && ls.visibility !== 'hidden' && parseFloat(ls.opacity || '1') > 0.05;
      const rect = load.getBoundingClientRect();
      const hasBox = rect.width > 0 && rect.height > 0;
      const hostVisible = !inTitle || (!title.hidden && parseFloat(titleStyle.opacity || '1') > 0.05);
      barCovered = !!(inTitle && openPanel);
      barShown = visibleSelf && hasBox && hostVisible && !barCovered;
    }
  }

  const barText = (loadText?.textContent || '').trim();
  const barWidth = loadBar?.style?.width || '';
  const barFailed = !!(load && load.classList.contains('ld-failed'));
  const hasWords = /[A-Za-z]{3,}/.test(barText);
  const hasStep = /^\d+\s+of\s+\d+\s+·\s+\S/.test(barText);

  const mode = app?.state?.mode ?? 'booting';
  const space = app?.space?.id ?? null;
  const sceneId = app?.director?.ev?.id ?? null;
  const sceneReady = !!app?.director?.ready;
  const scenePreparing = !!app?.director?.preparing;

  let panelLoading = null;
  const panelKind = /(wiki|graph|map)$/.exec(panelId || '')?.[1];
  if (panelKind === 'wiki') {
    const text = (openPanel.querySelector('.rw-body')?.textContent || '').trim();
    if (!text || (waiting && text.includes(waiting))) panelLoading = 'wiki';
  } else if (panelKind === 'graph') {
    const canvas = openPanel.querySelector('canvas');
    const status = openPanel.querySelector('.rwg-status');
    if (!canvas || canvas.width === 0 || (status && !status.hidden)) panelLoading = 'graph';
  } else if (panelKind === 'map') {
    const sheet = document.querySelector('.wm-sheet');
    const places = document.querySelector('.wm-list');
    if (!(places && !places.hidden) && (!sheet || sheet.width === 0)) panelLoading = 'map';
  }

  return {
    barShown,
    barHost,
    barCovered,
    barText,
    barWidth,
    barFailed,
    hasWords,
    hasStep,
    mode,
    space,
    panelId,
    panelLoading,
    titleVisible,
    titleGone,
    curtainDown,
    fadeOpacity: Math.round(fadeOpacity * 100) / 100,
    sceneId,
    sceneReady,
    scenePreparing,
    crossing: document.body.classList.contains('crossing'),
    url: location.pathname + location.search,
  };
}

/**
 * Samples a page by itself from its first moment, for a phone's simulator: it sends what it saw to the address where its server waits.
 * It runs in the page, so it stands by itself.
 */
function watchSimLoading({ sampleMs, durationMs, reportAddress, readSource, marks }) {
  const readSample = eval('(' + readSource + ')');
  const t0 = performance.now();
  const samples = [];
  let sent = false;
  const finish = () => {
    if (sent) return;
    sent = true;
    clearInterval(timer);
    fetch(reportAddress, {
      method: 'POST',
      body: JSON.stringify({ url: location.href, samples }),
    }).catch(() => {});
  };
  const take = () => {
    const t = Math.round(performance.now() - t0);
    if (!document.body) {
      samples.push({
        t,
        mode: 'booting',
        barShown: false,
        barText: '',
        hasWords: false,
        hasStep: false,
        beforeBody: true,
      });
      return;
    }
    const s = readSample(marks);
    s.t = t;
    samples.push(s);
    const donePlay = s.mode === 'play' && s.titleGone && !s.curtainDown && !s.scenePreparing && !s.panelLoading;
    const doneScene = s.mode === 'scene' && s.sceneReady && !s.curtainDown && !s.scenePreparing;
    const donePanel = s.mode === 'choosing' && s.panelId && !s.panelLoading;
    if ((donePlay || doneScene || donePanel) && t > 1500 && samples.length >= 6) {
      // keep sampling 1.2 s after reveal to catch any overstay of the loading bar
      if (!window.__simRevealAt) window.__simRevealAt = t;
      if (t - window.__simRevealAt >= 1200) finish();
    } else if (t >= durationMs) finish();
  };
  const timer = setInterval(take, sampleMs);
  take();
}

/** The script that has a page watch its own loading, for the phone simulator (`ios-sim.sh`). */
const phoneScript = marks =>
  `(${watchSimLoading.toString()})(${JSON.stringify({
    sampleMs: SAMPLE_MS,
    durationMs: 45000,
    reportAddress: '/__roamwright-report',
    readSource: readPageSample.toString(),
    marks,
  })});\n`;

/**
 * What one sample shows.
 * @param {object} sample As `readPageSample` gives it.
 * @param {{ expectLoading?: (sample: object) => boolean, scriptMissing?: boolean }} [opts] `expectLoading`: the page still stands where
 *   it was before what was asked of it; `scriptMissing`: its script is kept from it.
 * @returns {{ loading: boolean, revealed: boolean, why: string }} Whether something is awaited, and whether the visitor stands there already.
 */
function classify(sample, opts = {}) {
  if (sample.navigating) return { loading: true, revealed: false, why: 'navigating' };
  if (sample.mode === 'booting')
    return {
      loading: true,
      revealed: false,
      why: opts.scriptMissing ? 'script-missing' : 'booting',
    };
  if (sample.mode === 'title') return { loading: true, revealed: false, why: 'raising-land' };
  if (sample.mode === 'preparing') return { loading: true, revealed: false, why: 'preparing' };
  if (sample.scenePreparing || (sample.sceneId && !sample.sceneReady)) return { loading: true, revealed: false, why: 'scene-prep' };
  if (sample.curtainDown) return { loading: true, revealed: false, why: 'curtain-down' };
  if (sample.panelLoading) return { loading: true, revealed: false, why: `panel-${sample.panelLoading}` };
  if (opts.expectLoading && opts.expectLoading(sample)) return { loading: true, revealed: false, why: 'pending-arrival' };

  const revealed =
    (sample.mode === 'play' && sample.titleGone && !sample.curtainDown && !sample.scenePreparing && !sample.panelLoading) ||
    (sample.mode === 'scene' && sample.sceneReady && !sample.curtainDown && !sample.scenePreparing) ||
    (sample.mode === 'choosing' && !sample.panelLoading && !sample.curtainDown && !opts.scriptMissing);
  return { loading: false, revealed, why: revealed ? 'shown' : 'idle' };
}

// Where the bar's count goes back before the visitor stands anywhere: one arrival has one count, which only rises.
function fallsOf(samples, opts) {
  const falls = [];
  let last = null;
  for (const s of samples) {
    const step = s.barShown ? /^(\d+) of \d+/.exec(s.barText) : null;
    if (step && last && +step[1] < last.step) falls.push({ t: s.t, from: last.text, to: s.barText });
    if (step) last = { step: +step[1], text: s.barText };
    else if (classify(s, opts).revealed) last = null;
  }
  return falls;
}

/**
 * The faults of an arrival, from its samples in order.
 * @param {object[]} samples Each with its time `t` in milliseconds.
 * @param {object} [opts] As `classify`, and:
 * @param {number} [opts.maxGapMs=300] How long a fault may last before it counts.
 * @param {number} [opts.sampleMs] The time between two samples.
 * @param {boolean} [opts.requireStep=false] The bar must say its step too ("2 of 7 · ...").
 * @returns {{ gaps: object[], overstays: object[], noStepSpans: object[], falls: object[], barTexts: string[], totalMs: number }} Waits
 *   without the bar and its words, the bar over a place already shown, the bar without its step, a count that went back; all words seen.
 */
function analyzeTimeline(samples, opts = {}) {
  const { maxGapMs = 300, sampleMs = SAMPLE_MS, requireStep = false } = opts;
  const gaps = [];
  const overstays = [];
  const noStepSpans = [];

  const collect = (predicate, target, detailOf) => {
    let open = null;
    for (let i = 0; i < samples.length; i++) {
      const sample = samples[i];
      const hit = predicate(sample);
      if (hit && !open) {
        open = { start: sample.t, first: sample, last: sample, count: 1 };
      } else if (hit && open) {
        open.last = sample;
        open.count++;
      } else if (!hit && open) {
        const dur = sample.t - open.start;
        if (dur > maxGapMs)
          target.push({
            start: open.start,
            end: sample.t,
            ms: dur,
            ...detailOf(open.first, open.last),
          });
        open = null;
      }
    }
    if (open) {
      const dur = open.last.t - open.start + (open.count > 1 ? sampleMs : 0);
      if (dur > maxGapMs)
        target.push({
          start: open.start,
          end: open.last.t,
          ms: dur,
          ...detailOf(open.first, open.last),
        });
    }
  };

  collect(
    s => {
      const c = classify(s, opts);
      return c.loading && !(s.barShown && (s.hasWords || s.barFailed) && (!requireStep || s.hasStep || s.barFailed));
    },
    gaps,
    (first, last) => ({
      why: classify(first, opts).why,
      mode: first.mode,
      barShown: first.barShown,
      barCovered: !!first.barCovered,
      barText: first.barText || last.barText || '(none)',
    }),
  );

  collect(
    s => {
      const c = classify(s, opts);
      return c.revealed && s.barShown && !s.barFailed;
    },
    overstays,
    (first, last) => ({
      mode: first.mode,
      space: first.space,
      scene: first.sceneId,
      barText: first.barText || last.barText || '(none)',
    }),
  );

  collect(
    s => {
      const c = classify(s, opts);
      return c.loading && s.barShown && s.hasWords && !s.hasStep && !s.barFailed;
    },
    noStepSpans,
    first => ({ why: classify(first, opts).why, barText: first.barText }),
  );

  const barTexts = [...new Set(samples.filter(s => s.barShown && s.barText).map(s => s.barText))];
  return {
    gaps,
    overstays,
    noStepSpans,
    falls: fallsOf(samples, opts),
    barTexts,
    totalMs: samples.at(-1)?.t ?? 0,
  };
}

/** The arrivals of a run as a Markdown table. */
function formatTable(results, { prefix, maxGapMs = 300 }) {
  const lines = [];
  lines.push(`Loading gaps (${prefix}, max ${maxGapMs} ms):`);
  const over = `(>${maxGapMs} ms)`;
  lines.push(`| Arrival | Total ms | Gaps ${over} | Overstays ${over} | No-step ${over} | Bar words seen |`);
  lines.push('| --- | ---: | --- | --- | --- | --- |');
  for (const result of results) {
    const gapText = result.timedOut
      ? `TIMEOUT (${result.triggerError || 'not done'})`
      : result.gaps.length
        ? result.gaps.map(g => `${g.ms} ms @${g.start}-${g.end} (${g.why}, mode=${g.mode}${g.barCovered ? ', covered' : ''})`).join('; ')
        : 'none';
    const overText = result.overstays.length
      ? result.overstays.map(o => `${o.ms} ms @${o.start}-${o.end} (${o.mode}: "${o.barText}")`).join('; ')
      : 'none';
    const noStepText = result.noStepSpans.length ? result.noStepSpans.map(n => `${n.ms} ms ("${n.barText}")`).join('; ') : 'none';
    const words = result.barTexts.slice(0, 4).join(' -> ') || '(none)';
    lines.push(`| ${result.name} | ${result.totalMs} | ${gapText} | ${overText} | ${noStepText} | ${words} |`);
  }
  return lines.join('\n');
}

module.exports = { SAMPLE_MS, readPageSample, phoneScript, classify, analyzeTimeline, formatTable };
