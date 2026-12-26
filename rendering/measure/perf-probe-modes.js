/**
 * The measurements a page can be asked for by name (`?probe=<name>`), each of one question: which part of the ground's shader costs what, what
 * the passes of the picture cost, how many frames are shown, and so on.
 *
 * @level world
 * @module
 */
import { parseLowTrials } from '../../runtime/frames/perf-probe.js';
import { measureVisibleStalls } from './frame-stalls.js';
import { measureWholeSceneBrdf } from './perf-probe-cuts.js';
import { measureNearDensity } from './perf-probe-density.js';
import { measureNearDraws } from './perf-probe-draws.js';
import { measureMeshFamilies } from './perf-probe-families.js';
import { measureMeshKinds, measureNearLightParts, measureNearMaterialParts } from './perf-probe-meshes.js';
import { measureGroundParts, measureLowTrials, measurePassEveryOther } from './perf-probe-passes.js';
import { measureNearVertexOutputs } from './perf-probe-vertices.js';

const listOf = (query, name) => query.get(name)?.split(',') ?? null;
const drawnHow = post => (post.on ? 'through the passes' : 'drawn straight to the screen');

async function measureGround({ query, sampler, renderer, scene, wait, rebuiltMs, groundDefineCuts, note }) {
  const pieces = scene.getObjectsByProperty('name', 'ground'),
    told = await measureGroundParts(sampler, {
      renderer,
      ground: pieces,
      worn: pieces.map(piece => piece.material),
      lightAlone: query.get('probe') === 'light',
      wait,
      rebuiltMs,
      defineCuts: groundDefineCuts,
    });
  for (const part of told.split('; ')) note(`: ${part}`);
}

async function measurePasses({ sampler, post, setPost, resize, rebuiltMs, note }) {
  if (!post.on) return;
  const { samples, taa, bloom } = post,
    smoothed = on => () => {
      setPost(true, samples, on);
      resize();
    };
  note(`: without the smoothing over frames ${await sampler.byTurns(smoothed(false), smoothed(taa), rebuiltMs)}`);
  const unbloomed = await sampler.byTurns(
    () => (post.bloom.enabled = false),
    () => (post.bloom.enabled = true),
  );
  note(`: without the bloom ${unbloomed}`);
  if (bloom) note(`: its bloom drawn every other frame ${await measurePassEveryOther(sampler, { pass: post.bloom })}`);
}

async function countFrames({ query, sampler: { shown }, state, post, applyQuality, wait, settleMs, note, noteLog }) {
  const counts = async () => [await shown(), await shown(), await shown()].join(' ');
  note(`, ${drawnHow(post)}: ${await counts()} frames shown`);
  const next = query.get('then');
  if (!next) return;
  applyQuality(next);
  await wait(settleMs);
  noteLog('note', `probe, then at ${state.quality} within the visit, ${drawnHow(post)}: ${await counts()} frames shown`);
}

async function measureLows({ query, sampler, state, presets, lowGroups, applyQuality, setFarShadow, note, ...times }) {
  const { wait, settleMs, rebuiltMs, recompiledMs } = times,
    told = await measureLowTrials(sampler, {
      own: presets[state.quality],
      qualityName: state.quality,
      trials: parseLowTrials(query.get('set'), presets, lowGroups),
      applyQuality,
      setFarShadow,
      ...{ wait, settleMs, rebuiltMs, recompiledMs },
      byTurnsMode: Number(query.get('turns')) > 0,
    });
  for (const part of told) note(`: ${part}`);
}

// A trial by turns of the meshes near the eye: what it finds as it goes on is told at once, and its sums at the end.
const nearMeshes = (measure, asked) => async tools => {
  const { sampler, note } = tools,
    told = await measure(sampler, { ...asked(tools), tell: part => note(`: ${part}`) });
  for (const part of told) note(`, by turns: ${part}`);
};
const viewOf = ({ renderer, scene, camera, wait, rebuiltMs }) => ({ renderer, scene, camera, wait, rebuiltMs });

/**
 * What each name measures. Every function takes the tools of `runSelfProbe` (`rendering/measure/perf-probe.js`): what it was given with its
 * defaults filled in, `sampler`, and `note(text)`, which writes a line that begins with the quality.
 * @type {Readonly<Record<string, (tools: object) => Promise<void>>>}
 */
export const PROBE_MODES = Object.freeze({
  ground: measureGround,
  light: measureGround,
  passes: measurePasses,
  async stalls({ scene, renderer, state, viewportWidth, viewportHeight, holdSize, noteLog, wait, stallMs, clock, note }) {
    const view = { scene, renderer, state, viewportWidth, viewportHeight, holdSize };
    for (const part of await measureVisibleStalls({ ...view, noteLog, wait, stallMs, clock })) note(`: ${part}`);
  },
  async mediumbrdf(tools) {
    const { query, sampler, note } = tools,
      told = await measureWholeSceneBrdf(sampler, { ...viewOf(tools), only: listOf(query, 'cuts'), scope: query.get('scope') ?? 'all' });
    for (const part of told) note(`, by turns: ${part}`);
  },
  async meshlight(tools) {
    const told = await measureNearLightParts(tools.sampler, viewOf(tools));
    for (const part of told.split('; ')) tools.note(`, by turns: ${part}`);
  },
  meshmaterial: nearMeshes(measureNearMaterialParts, tools => ({ ...viewOf(tools), only: listOf(tools.query, 'cuts') })),
  vertices: nearMeshes(measureNearVertexOutputs, tools => ({
    ...viewOf(tools),
    worldScale: tools.post.scale,
    only: listOf(tools.query, 'cuts'),
  })),
  density: nearMeshes(measureNearDensity, tools => ({
    ...viewOf(tools),
    getFrame: tools.getFrame,
    worldScale: tools.post.scale,
    only: listOf(tools.query, 'cuts'),
  })),
  draws: nearMeshes(measureNearDraws, tools => ({ ...viewOf(tools), getFrame: tools.getFrame, only: listOf(tools.query, 'trials') })),
  meshes: nearMeshes(measureMeshKinds, ({ scene, camera, wait, rebuiltMs }) => ({ scene, camera, wait, rebuiltMs })),
  async families({ query, sampler, scene, fxScene, renderer, note }) {
    const tell = part => note(`, by turns: ${part}`), // told as each trial ends
      heaviest = Number(query.get('heaviest')) || undefined;
    await measureMeshFamilies(sampler, scene, query.get('group'), fxScene, { tell, only: listOf(query, 'only'), renderer, heaviest });
  },
  count: countFrames,
  burst: countFrames,
  lows: measureLows,
});
