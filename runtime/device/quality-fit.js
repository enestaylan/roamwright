/**
 * Finds, while the world is shown, the best preset the device can hold: it times the graphics card once a second and moves a step down
 * or up.
 *
 * ```js
 * const page = { state, post, store, emit, noteLog: console.log },
 *   card = createGpuTiming(renderer),
 *   fit = createQualityFit({ ...page, ...card, deviceQuality, applyQuality, setDrawScale, warmShaders });
 * fit.startQuality();
 * ```
 *
 * @level part
 * @need a picture that keeps its frame rate on every device
 * @module
 */

import { createQualityPatience } from './quality-patience.js';
import { createOfferScale } from './quality-offer.js';
import { CEILING_MS, LEVEL_VERDICTS, TRIAL_VERDICTS, createQualityReckoning } from './quality-reckoning.js';
import { BY_HAND, LEVELS, presetOf } from './quality-store.js';

const HELD_BACK = 2.5, // frames that come this many times slower than they cost are held back by the browser (a page not in front, a power saver), not by the work
  ROOM = 0.8, // a preset that costs less than this share of a frame holds the target with room to spare
  PROBE_MS = 500, // how often a frame is timed
  LATE_PROBE_MS = 200, // and while frames are late, for the answer is then wanted sooner
  WINDOW = 5, // the timed frames a verdict is drawn from (their median)
  VERDICTS = 3, // the late verdicts that step the preset down, within five seconds: one heavy view or one hitch does not
  UNPROVEN_VERDICTS = 2, // and those that do for a level just gone up to, which was only reckoned to hold …
  CLEARLY_LATE = 0.92, // … or one, with less than this share of the frames that would do; and one after a step down, for the load is known
  FAR_TOO_SLOW = 2, // a frame that costs so many times what it may needs no second verdict
  // The card's time mostly holds the script's too, for the card is waited for from when the script began: the script is the slow side where it
  // takes more than this share of it.
  SCRIPT_LEADS = 0.7,
  LOOKED_AT_MS = 1000, // a late frame waits no longer than this for a moment at which nobody sees the picture change
  BACK_MS = 6000, // nor longer than this what one load took away and is to come back
  HELD_MS = 60000, // a level that has held for so long is where the next page opens, and what was missed before is forgotten
  SETTLE_MS = 3000, // allow uploads and shader compilation to settle after reconfiguration
  LEVEL_SETTLE_MS = 500, // a step on a ladder has little of either
  ARRIVAL_SETTLE_MS = 10000, // initial asset uploads may take longer than a preset change
  GIVEN_UP_MS = 60000; // after a level could not be made ready nothing is timed, and so no other is tried, for so long

/**
 * Fits the quality preset (and, optionally, the share of the picture the world is drawn at) to what the device holds, by timing
 * two frames a second on the graphics card and stepping down after slow verdicts or up after roomy ones.
 *
 * - A visitor who chose nothing follows the device: slow frames step the preset down within some seconds, and room steps it up again.
 * - It does not swing: what a preset costs beside the one below it is remembered from when both were seen, and one that would not hold
 *   the target is not tried again until the preset below has become so much cheaper (a lighter place, a cooler device). What was seen only
 *   while stepping down is a guess, for the load may have ended just then: it does not keep the preset away for good. And each miss makes it
 *   wait longer ({@link runtime/device/quality-patience!createQualityPatience | createQualityPatience}).
 * - A card that has lowered its clock shows no room. Where every frame is in time for longer, a preset that this page has had, or the
 *   one guessed for the device, is tried all the same.
 * - With a `ladder` there are levels between two presets. A slow device goes down to the first of them reckoned to hold, by what is slow, its
 *   card or its script, and never past a preset in one go; where the reckoning was wrong, to the preset itself. With room it goes up one at a
 *   time, while nobody sees it (`isUnseen`).
 * - What a load took away comes back in strides: as far as it is reckoned to hold, or by one level, three, nine, where the card shows no room. A
 *   stride that does not hold is taken back.
 * - One change at a time, and never while `mayChange` says no. It says that the page took it (`byItself`), so that the world can keep back
 *   what would hold a frame: a change of its shaders.
 * - A preset above the one guessed for the device is on trial while the page is shown: a page that is lost meanwhile (a phone short of
 *   memory) has the next one stay below it (`keepTrial` and `keptTooMuch` of the store).
 * - A preset of `byHand` stands above them all and is no step of the fit: `chooseQuality` alone puts it to use, nothing is stepped down or drawn
 *   smaller while it is, and no slow frame counts against it. The fit may say that the device has room for one (`offers`), and no more.
 *
 * @param {object} options
 * @param {boolean} [options.adaptiveResolution=true] False fits presets at the application's native output size only (saved
 *   scales are preserved).
 * @param {number} [options.targetFps=60] The frame rate the fit holds.
 * @param {number} [options.slowFps=57] Fewer frames than this shown in a second miss the target.
 * @param {number[]} [options.scales=[1, 0.85, 0.75, 0.67]] The shares of each side of the picture the world may be drawn at,
 *   largest first.
 * @param {string[]} [options.scaledPresets=['medium']] The presets drawn smaller before the fit steps down (a preset chosen by
 *   hand always is); each is also tried from below at its smallest share, then drawn larger as frames allow.
 * @param {readonly string[]} [options.byHand=BY_HAND] The presets that only the visitor's own choice takes.
 * @param {(name: string) => void} [options.renew] Loads the page again where the visitor stands, behind its loading bar. With it a preset of
 *   `byHand` is taken and left by a new page, the choice already kept, so that a page is built whole for the one or the other.
 * @param {{ level: string, share: number } | null} [options.offers] A preset of `byHand` that may be suggested, never taken by the page: where
 *   the highest preset is in time for some twenty seconds and the quickest tenth of its frames cost less than this share of one, by both the card
 *   and the script. Not the middle one: a strong card lowers its clock until its work fills the frame, but none draws faster than it can. {@link runtime/device/quality-offer!offerFor | offerFor}
 *   gives it for a desktop, and none for a phone or a tablet.
 * The other options bind the application: its state, post-processing, the card's fences, the kept choices, and its callbacks.
 * @param {object} options.state The world's settings as they are now, with the preset in use.
 * @param {object} options.post The finishing passes the timed frame goes through.
 * @param {() => boolean} options.cardBlocks Whether waiting for the card holds the page's own thread, which changes how a frame is
 *   timed.
 * @param {() => Promise<{ at: number, prompt: boolean }>} options.cardDone Kept when the card has finished what it was given, with the
 *   time.
 * @param {object} options.store Where the choice and the fit are kept ({@link runtime/device/quality-store!createQualityStore |
 *   createQualityStore}).
 * @param {string} options.deviceQuality The preset guessed for the device before any frame was timed.
 * @param {(name: string, options?: { byItself: boolean }) => void} options.applyQuality Puts a preset to use;
 *   `byItself`: the page took it, in the middle of a visit, and not the visitor. What would hold a frame may then be left for the next page.
 * @param {(share: number, later?: boolean) => void} options.setDrawScale Sets the share of each side of the picture the world is drawn
 *   at.
 * @param {() => void} options.warmShaders Compiles what the new preset draws with.
 * @param {ReturnType<typeof import('./quality-ladder.js').createQualityLadder> | null} [options.ladder] The levels between the presets.
 *   `applyQuality` is then given their names too, and `store` is to know them (its `levels`).
 * @param {() => string[]} [options.idle] The ladder's steps with nothing to give up in this place, by name (reflections, where there is no
 *   water): no late frame is mended by them.
 * @param {(now: number, up: boolean) => boolean} [options.isUnseen] Whether the picture may change at this frame without being seen to: the
 *   lens turns, or the view is cut. Asked at each frame while a change waits, `up` for one that nothing presses. What one load alone took
 *   away does not wait for such a moment longer than six seconds.
 * @param {() => boolean} [options.mayRise] False while more may not be drawn whatever the frames show: the world is still drawn at less than its size.
 * @param {() => boolean} [options.mayChange] False while no change may be seen (the first seconds of a film): no frame is timed then.
 * @param {EventTarget & { visibilityState?: string } | null} [options.page] What tells that the page is hidden, shown or left.
 * @param {(name: string, value: any) => void} options.emit Tells the page of a change.
 * @param {(kind: string, text: string) => void} options.noteLog Writes a line into the diagnostic log.
 * @returns {object} `cardTime` is called round each drawn frame, `chooseQuality` when a visitor picks a preset by hand; `levelNow` is the
 *   level in use, a preset or one of the ladder's; `suggestedQuality` the preset Automatic draws with, and `recommendedQuality` what to tell a
 *   visitor would suit the device, which may be the one of `offers`; the rest starts, stops and reads the fit.
 */
export function createQualityFit({
  state,
  post,
  cardBlocks,
  cardDone,
  store,
  deviceQuality,
  applyQuality,
  setDrawScale,
  warmShaders,
  emit,
  noteLog,
  ladder = null,
  idle = () => [],
  isUnseen = () => true,
  mayRise = () => true,
  mayChange = () => true,
  page = globalThis.document ?? null,
  adaptiveResolution = true,
  targetFps = 60,
  slowFps = 57,
  scales = [1, 0.85, 0.75, 0.67],
  scaledPresets = ['medium'],
  byHand = BY_HAND,
  renew = null,
  offers = null,
}) {
  const frameMs = 1000 / targetFps;
  const { keepChoice, keepFit, keepScale, keptChoice, keptFit, keptOnce, keptScale } = store;
  let levels = ladder?.orders.card ?? LEVELS; // every level from the lowest, in the order of the side that is slow
  const patience = createQualityPatience();
  const isByHand = level => byHand.includes(level);
  const isPreset = level => presetOf(level) === level;
  const fit = {
    level: null, // the level in use: the state's preset, or one of the ladder's above it
    wanted: null, // the level that waits for a moment at which nobody sees it come: { to, up, until }
    running: false,
    chosen: null, // the preset chosen by hand, if it is not the suggested one
    suggested: 'high',
    changedAt: 0, // when the preset in use was taken, or last missed the target, on the frames' clock; 0 until its first verdict
    lateAt: -Infinity, // when a verdict last found frames late
    loaded: 0, // what the level in use cost at first, where a late frame led to it; 0 where none did
    settledAt: 0, // from when on frames count, after a change
    rose: null, // the level that the one in use was taken from, if by a step up that the page made by itself
    fell: false, // whether it was taken by a step down
    proven: false, // whether it has held for some seconds since
    stride: 1, // the levels the next step back up may go at once, where nothing shows how far there is room
    costs: [], // the timed frames of the window, in milliseconds
    timing: null, // the frame being timed: when its script began, and when the card had finished what came before it
    frames: 0, // the frames drawn since the window began, and when it began
    since: 0,
    next: 0, // when the next frame is timed
    slow: 0, // verdicts in a row that the preset is too heavy, and that it leaves room
    roomy: 0,
    ample: [], // what frames of the highest preset were read to cost, the last of them (quality-offer.js)
    offered: offers && store.keptOffer?.() === offers.level, // whether the device was seen to have room for the preset of `offers`
    steady: 0, // verdicts with every frame in time since the last that was too heavy, whatever the frames seemed to cost
    scaleAt: 0, // the index in scales of the share the world is drawn at
    scaleTop: 0, // the largest share worth trying for now (its index), and when the larger ones may be tried again
    scaleTopUntil: 0,
    top: levels.length - 1, // the highest preset this device may be given: below one a page was lost with
    whole: false, // the page opened on the lowest preset, with all it changes, or the next one will
    before: null, // the last verdict of the preset left, to compare with the first of the one taken: { at, cost }
    // How many times what the preset below it costs a preset was seen to cost (0 while not known), and until when that is believed.
    dearer: levels.map(() => ({ times: 0, until: Infinity })),
    held: -1, // the highest preset that has held the target on this page, for some seconds at least
  };

  // Where the world was put to another preset past the fit (a measurement), that one.
  const levelNow = () => (fit.level && presetOf(fit.level) === state.quality ? fit.level : state.quality);
  const { above, below, compared, isUnproven } = createQualityReckoning({
    fit,
    ladder,
    patience,
    frameMs,
    idle,
    levelNow,
    levelsNow: () => levels,
    deviceQuality,
  });
  const weighOffer = createOfferScale({ fit, offers, store, frameMs, slowFps, tell: () => emit('quality', state.quality) });
  // At a preset the two orders of a ladder meet: there the one of the side that is slow is taken, and nothing changes in the picture.
  function followSide({ card, script }) {
    const order = ladder?.orders[script > card * SCRIPT_LEADS ? 'script' : 'card'];
    if (!order || order === levels || !isPreset(levelNow()) || !isPreset(fit.suggested) || order.length !== levels.length) return;
    levels = order;
    for (let at = 0; at < levels.length; at++) if (!isPreset(levels[at])) fit.dearer[at].times = 0;
  }

  // Applies a preset, drawn at scales[scaleAt], and begins timing afresh once the world has been made again for it.
  function change(name, scaleAt = 0, { byItself = false } = {}) {
    const isSmall = ![levelNow(), name].includes(levels[0]) && ladder?.timesOf(levelNow(), name),
      settles = isSmall ? LEVEL_SETTLE_MS : SETTLE_MS; // the lowest preset changes the most, and builds shaders for it
    fit.scaleAt = adaptiveResolution ? scaleAt : 0;
    if (adaptiveResolution) setDrawScale(scales[fit.scaleAt], true); // applyQuality sizes the picture
    fit.level = name;
    applyQuality(name, { byItself });
    if (adaptiveResolution) keepScale(name, scales[fit.scaleAt]);
    warmShaders();
    onTrial();
    fit.changedAt = 0;
    fit.rose = null;
    fit.fell = fit.proven = false;
    fit.loaded = 0;
    rest(settles);
  }
  // A preset above the one guessed for the device is written down while the page is shown, and struck out as it is hidden or left:
  // a page that finds it still written was lost with it.
  function onTrial(shown = page?.visibilityState !== 'hidden') {
    store.keepTrial?.(shown && !fit.chosen && levels.indexOf(levelNow()) > levels.indexOf(deviceQuality()) ? levelNow() : null);
  }
  page?.addEventListener?.('visibilitychange', () => onTrial());
  globalThis.addEventListener?.('pagehide', () => onTrial(false));
  globalThis.addEventListener?.('pageshow', () => onTrial());
  // The next page opens on the lowest preset only where its figures alone did not do (`openWhole`).
  const keepFitting = level => keepFit(levels[Math.max(1, level)]);
  // The page takes a preset by itself.
  function follow(name, scaleAt = 0) {
    fit.suggested = name;
    // the next page opens on a level of a ladder only once it has held for a while (`verdict`)
    if (!ladder || levels.indexOf(name) < levels.indexOf(keptFit())) keepFitting(levels.indexOf(name));
    change(name, scaleAt, { byItself: true });
  }
  // The lowest preset's figures did not bring the target: the next page opens on it, and so with all it changes. This one keeps what
  // it draws with, for new shaders in the middle of a visit hold the picture for seconds.
  function openWhole() {
    fit.whole = true;
    keepFit(levels[0]);
  }
  // The world is drawn at scales[at] of each side.
  function setScale(at) {
    fit.scaleAt = at;
    keepScale(state.quality, scales[at]);
    setDrawScale(scales[at]); // a resize, which begins the timing afresh
  }
  // May the fit draw the world smaller rather than step down? Where post-processing draws it, at a preset scaled by choice, or
  // at a preset chosen by hand.
  const scalable = () => adaptiveResolution && post.on && !isByHand(levelNow()) && (!!fit.chosen || scaledPresets.includes(state.quality));
  function rest(settles = SETTLE_MS) {
    fit.timing = null;
    fit.costs.length = 0;
    fit.frames = 0;
    fit.slow = fit.roomy = fit.steady = 0;
    fit.ample = [];
    fit.wanted = null;
    fit.next = fit.settledAt = performance.now() + settles;
  }
  // Exclude initial uploads and compilation from steady-state frame timings.
  function settleQuality() {
    rest(ARRIVAL_SETTLE_MS);
  }
  // A picture of another size is another load, and the change itself costs frames (a phone turned on its side): what was
  // timed before it is forgotten.

  const holders = new Set();

  // Opens with the preset chosen by hand, else the one that fitted last time, else the guess from the device; or, on a page that
  // loaded itself afresh because the card dropped its picture, with the lower one that page asked for, for this page only.
  function startQuality() {
    const chosen = keptChoice(),
      kept = keptFit() ?? deviceQuality(),
      tooMuch = store.keptTooMuch?.();
    if (ladder && !levels.includes(kept)) levels = ladder.orders.script;
    const lost = Math.max(...Object.values(ladder?.orders ?? { levels }).map(order => order.indexOf(tooMuch)));
    fit.top = lost > 0 ? lost - 1 : levels.length - 1;
    let opens = Math.min(levels.indexOf(kept), fit.top);
    while (ladder && opens > 0 && !ladder.mayOpen(levels[opens])) opens--;
    fit.suggested = levels[opens];
    fit.chosen = chosen;
    fit.running = holders.size === 0;
    const name = keptOnce(true) ?? fit.chosen ?? fit.suggested;
    fit.scaleAt = adaptiveResolution && !isByHand(name) ? Math.max(0, scales.indexOf(keptScale(name))) : 0;
    if (adaptiveResolution) setDrawScale(scales[fit.scaleAt], true);
    fit.level = name;
    applyQuality(name);
    fit.whole = name === levels[0];
    rest();
  }
  // The preset Automatic draws with on this device, and what the visitor is told would suit it.
  const suggestedQuality = () => presetOf(fit.suggested);
  const recommendedQuality = () => (fit.offered ? offers.level : suggestedQuality());
  // A preset chosen by hand is kept in the browser and holds on every later visit, whatever the device is found to hold and
  // whichever build is out; null goes back to following the device.
  function chooseQuality(name) {
    fit.chosen = name;
    keepChoice(name);
    const to = name ?? fit.suggested;
    if (renew && isByHand(to) !== isByHand(levelNow())) renew(to);
    else change(to);
  }
  // What a level draws with could not be made ready: the page goes on at `level`, the one it has, chosen as before.
  function stayAt(level, chosen) {
    if (levels.includes(level) && levels.indexOf(fit.level) > levels.indexOf(level))
      patience.missed(levels.indexOf(fit.level), { inVain: true }); // it is long before it is tried again
    Object.assign(fit, { level, chosen, wanted: null });
    if (!chosen) fit.suggested = level;
    onTrial();
    rest(GIVEN_UP_MS);
    emit('quality', presetOf(level));
  }
  // How long the graphics card worked on the frame timed last, in milliseconds; null until one has been timed.
  const cardTime = () => fit.card ?? null;
  // The preset chosen by hand, if one was.
  const chosenQuality = () => fit.chosen;
  // Stops or resumes the fitting for a named holder (for example `'measure'` or `'pace'`).
  // Fitting resumes only once every active holder has released its hold, so frame pacing cannot
  // accidentally release a preset locked by an active measurement.
  function holdQualityFor(who, held) {
    if (held) holders.add(who);
    else holders.delete(who);
    fit.running = holders.size === 0;
    rest();
  }
  // Stops or resumes the fitting for measurements (`'measure'` holder).
  const holdQuality = held => holdQualityFor('measure', held);
  // The suggestion moves to levels[level]: applied, unless another preset was chosen by hand.
  function suggest(level) {
    const name = levels[level];
    if (name === fit.suggested) return;
    if (fit.chosen || levelNow() === name) {
      fit.suggested = name;
      keepFitting(level);
      emit('quality', state.quality); // only the suggestion shown beside it changes
    } else if (level > levels.indexOf(levelNow()) && scaledPresets.includes(name))
      follow(name, scales.length - 1); // a scaled preset is tried from below at its smallest, and drawn larger as frames allow
    else follow(name);
  }
  const mayTake = ({ up, until }, now) => (!up || mayRise()) && (isUnseen(now, up) || now >= until);
  // The same, at the first moment nobody sees it, or after `waits` at the latest.
  function suggestUnseen(to, now, waits) {
    const wanted = { to, up: to > levels.indexOf(levelNow()), until: now + waits };
    if (!ladder || fit.chosen || mayTake(wanted, now)) take(wanted);
    else fit.wanted = wanted;
  }
  function take({ to, up }) {
    const from = levelNow();
    suggest(to);
    if (levelNow() === from) return; // chosen by hand: only the suggestion moved
    fit.rose = up ? from : null;
    fit.fell = !up;
  }
  // Called at the start of every frame: is this one to be timed? If so, a fence goes into the card's queue before it.
  function probeDue(now) {
    if (!fit.running) return false;
    if (!mayChange()) {
      rest(); // what is drawn meanwhile counts for and against no preset
      return false;
    }
    if (fit.wanted && mayTake(fit.wanted, now)) {
      take(fit.wanted);
      return false;
    }
    if (now < fit.settledAt) return false;
    if (fit.frames++ === 0) fit.since = now;
    if (now < fit.next || fit.timing) return false;
    fit.timing = { began: performance.now(), before: cardDone() };
    return true;
  }
  // A timed frame has been handed over (it began at `now` on the frame clock). Its cost is known once the card has drawn it:
  // from when the script began, or from when the card was free of earlier frames if that came later, until the card was done.
  function probed(now) {
    const timing = fit.timing,
      handed = performance.now();
    if (!timing) return; // the frame itself stopped the fitting or began it afresh, as by a resize or a hold
    Promise.all([timing.before, cardDone()]).then(([before, after]) => {
      if (fit.timing !== timing) return; // the fitting was stopped or begun afresh meanwhile
      fit.timing = null;
      if (before.gaveUp || after.gaveUp) {
        fit.next = now + PROBE_MS; // no answer from the card this time: nothing is learnt from this frame
        return;
      }
      const script = handed - timing.began,
        // where the wait stops the script, the time between the two waits is the script's work and then the card's
        card = cardBlocks() ? after.at - before.at - script : after.at - (before.prompt ? timing.began : before.at);
      fit.card = Math.max(0, card);
      if (isByHand(levelNow())) {
        fit.next = now + PROBE_MS; // the card's time is told, and nothing follows from it
        return;
      }
      verdict({ cost: Math.max(script, card), card, script }, now);
    });
  }
  // Frames too slow for the preset: a performance problem in the page's log, with what was measured and what the fit does.
  function slowNoted(cost, fps, at) {
    const down = levels[below(at, cost)];
    const does =
      scalable() && fit.scaleAt < scales.length - 1
        ? `drawn smaller, at ${scales[fit.scaleAt + 1]} of each side`
        : at > 0
          ? `stepped down to ${down}${fit.chosen ? ' as suggested (the preset chosen by hand stays)' : ''}`
          : fit.whole || fit.chosen
            ? 'already at the lowest preset'
            : store.opensAt
              ? `already at the lowest preset; the next page opens at ${store.opensAt}`
              : 'the next page opens on the lowest preset';
    noteLog(
      'perf',
      `frames too slow: ${cost.cost.toFixed(1)} ms a frame (card ${cost.card.toFixed(1)}, script ${cost.script.toFixed(1)}), ${fps.toFixed(0)} shown a second, at ${levelNow()} drawn at ${scales[fit.scaleAt]}: ${does}`,
    );
  }
  // The level in use has missed the target. The steps down that one load makes are one miss.
  function missed(at) {
    if (fit.chosen) return; // it stays, however late it is
    if (fit.rose) patience.missed(at, { inVain: !fit.proven });
    else if (!fit.fell || fit.proven) patience.missed(at);
    fit.stride = 1;
  }
  // Frames that wait for each other in the card's queue are read as longer than they are: none costs more than the time between two frames.
  const noDearerThan = (between, { cost, card, script }) => ({
    cost: Math.min(cost, Math.max(between, frameMs)),
    card: Math.min(card, Math.max(between, frameMs)),
    script,
  });
  // A timed frame's cost joins the window. When the window is full, its verdict.
  function verdict(frame, now) {
    const fps = ((fit.frames - 1) * 1000) / (now - fit.since);
    fit.costs.push(frame);
    fit.next = now + (fps < slowFps && !fit.chosen ? LATE_PROBE_MS : PROBE_MS);
    if (fit.costs.length < WINDOW) return;
    const asRead = fit.costs.sort((first, second) => first.cost - second.cost)[WINDOW >> 1],
      read = asRead.cost,
      middle = noDearerThan(1000 / fps, asRead),
      { cost } = middle,
      reads = fit.costs.map(timed => timed.cost),
      at = levels.indexOf(levelNow());
    fit.costs.length = 0;
    fit.frames = 0;
    // too heavy: fewer than sixty frames are being shown, and not because the browser holds back frames that cost little
    const isSlow = cost > frameMs * ROOM && fps < slowFps && 1000 / fps < cost * HELD_BACK;
    fit.slow = isSlow
      ? fit.slow +
        (cost > frameMs * FAR_TOO_SLOW ? VERDICTS : isUnproven() && (fit.fell || fps < slowFps * CLEARLY_LATE) ? UNPROVEN_VERDICTS : 1)
      : Math.max(0, fit.slow - 1); // under a load at the limit every third second or so is in time, and does not undo the late ones
    const isLate = isSlow && fit.slow >= (isUnproven() ? UNPROVEN_VERDICTS : VERDICTS);
    fit.roomy = cost < frameMs * ROOM ? fit.roomy + 1 : 0;
    if (at === levels.length - 1 && fit.scaleAt === 0) weighOffer(reads, isLate, fps);
    if (isSlow && fit.wanted?.up) fit.wanted = null; // the room it was to fill is gone
    if (isSlow) fit.steady = 0;
    else if (fps >= slowFps) fit.steady++;
    if (!fit.before) onTrial(); // the page has stood a while: the guess, which asks the card, holds up nothing now
    compared(at, cost, now);
    if (fit.steady >= LEVEL_VERDICTS) {
      fit.proven = true;
      fit.held = Math.max(fit.held, at);
    }
    fit.changedAt ||= now;
    if (fit.fell) fit.loaded ||= read;
    if (isSlow) fit.changedAt = fit.lateAt = now;
    else if (now - fit.changedAt > HELD_MS) {
      patience.stood(at);
      fit.rose = null;
      fit.fell = false;
      fit.stride = 1;
      if (ladder && !fit.chosen && at > levels.indexOf(keptFit())) keepFitting(at);
    }
    if (now > fit.scaleTopUntil) fit.scaleTop = 0;
    if (isLate) {
      followSide(middle);
      slowNoted(middle, fps, at);
    }
    if (isLate && scalable() && fit.scaleAt < scales.length - 1) {
      fit.slow = 0;
      fit.scaleTop = fit.scaleAt + 1;
      fit.scaleTopUntil = now + CEILING_MS;
      setScale(fit.scaleAt + 1);
    } else if (isLate && at === 0) {
      fit.slow = 0; // nothing below it: no preset has missed, so nothing keeps the ones above away for longer
      if (!fit.chosen && !fit.whole) openWhole();
    } else if (isLate) {
      fit.slow = 0;
      const to = below(at, middle);
      const waits = fit.fell && isUnproven() ? 0 : LOOKED_AT_MS; // it was seen to change a moment ago
      missed(at);
      suggestUnseen(Math.min(levels.indexOf(fit.suggested), to), now, waits);
    } else if (fit.roomy >= TRIAL_VERDICTS && fit.scaleAt > fit.scaleTop) {
      fit.roomy = 0;
      setScale(fit.scaleAt - 1);
    } else if (fit.chosen) {
      if (cost <= frameMs && at > levels.indexOf(fit.suggested)) suggest(at); // chosen by hand above the suggestion, and it holds
    } else if (fit.scaleAt === 0 && !fit.wanted) {
      followSide(middle);
      const to = above(at, middle, read, now);
      if (to > at) suggestUnseen(to, now, to <= fit.held && patience.isFirst() ? BACK_MS : Infinity);
    }
  }
  return {
    cardTime,
    chooseQuality,
    chosenQuality,
    holdQuality,
    holdQualityFor,
    levelNow,
    probeDue,
    probed,
    recommendedQuality,
    settleQuality,
    startQuality,
    stayAt,
    suggestedQuality,
    rest,
  };
}
