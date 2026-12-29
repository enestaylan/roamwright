/**
 * Running counts of what recorded frames hand the card and the page. These helpers allocate only when a phase starts or ends.
 *
 * ```js
 * const totals = emptyTotals();
 * ```
 *
 * @level page
 * @need how many draws and bytes the frames of a while took on average
 * @module
 */

/** What a frame record counts in numbers and bytes, summed over the frames recorded: the rest of a record is of one frame alone. */
const TOTAL_FIELDS = [
  'bufferStores',
  'bufferStoreBytes',
  'bufferWrites',
  'bufferWriteBytes',
  'copies',
  'copyBytes',
  'textures',
  'textureBytes',
  'links',
  'draws',
  'targetChanges',
  'workers',
  'workerBytes',
];

/**
 * A snapshot of nothing, the point a recorder's running totals start from and the `since` of a whole run.
 *
 * @returns {{ frames: number }} Every field of the totals at zero.
 */
export function emptyTotals() {
  return { frames: 0 };
}

/**
 * Adds one frame's record to running totals without making a per-frame object.
 *
 * @param {object} totals Running totals from `emptyTotals`.
 * @param {object} frame The frame record to add.
 */
export function addFrameTotals(totals, frame) {
  totals.frames++;
  for (const key of TOTAL_FIELDS) totals[key] = (totals[key] || 0) + frame[key];
}

/**
 * The running totals of the frames recorded since a snapshot.
 *
 * @param {object} totals Every frame since the recorder started.
 * @param {object} [since] A snapshot taken earlier: only what was recorded after it is counted (a field it lacks counts as none).
 * @returns {{ frames: number }} `frames`, and each count and byte count of the period.
 */
export function totalsSince(totals, since = emptyTotals()) {
  const period = { frames: totals.frames - (since.frames || 0) };
  for (const key of TOTAL_FIELDS) period[key] = (totals[key] || 0) - (since[key] || 0);
  return period;
}

/**
 * What one frame handed the card and the page on average over a period, in the fields a mean tells something of.
 *
 * @param {{ frames: number }} period The totals of a period (`totalsSince`).
 * @returns {{ frames: number, draws: number, targetSwitches: number, bufferBytes: number, bufferWrites: number, textureWrites: number,
 *   textureBytes: number, links: number, workerReplies: number }} Each a frame's mean, rounded to one decimal; all zero where no frame was recorded.
 */
export function frameAverage(period) {
  const frames = period.frames || 1;
  const round = value => +(value / frames).toFixed(1);
  return {
    frames: period.frames || 0,
    draws: round(period.draws || 0),
    targetSwitches: round(period.targetChanges || 0),
    bufferWrites: round((period.bufferStores || 0) + (period.bufferWrites || 0)),
    bufferBytes: Math.round(((period.bufferStoreBytes || 0) + (period.bufferWriteBytes || 0)) / frames),
    textureWrites: round(period.textures || 0),
    textureBytes: Math.round((period.textureBytes || 0) / frames),
    links: round(period.links || 0),
    workerReplies: round(period.workers || 0),
  };
}

/**
 * Describes a frame's mean in the words of the burst record: what a frame hands the card and the page.
 *
 * @param {ReturnType<typeof frameAverage>} average A period's mean (`frameAverage`).
 * @returns {string}
 */
export function formatFrameAverage(average) {
  const size = bytes =>
    bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : bytes >= 1024 ? `${Math.round(bytes / 1024)} KB` : `${bytes} B`;
  return (
    `each frame handed the card ${average.draws} draws and ${average.targetSwitches} target switches, ${average.bufferWrites} buffer writes ` +
    `of ${size(average.bufferBytes)}, ${average.textureWrites} texture writes of ${size(average.textureBytes)}, ${average.links} links; ` +
    `${average.workerReplies} worker replies`
  );
}
