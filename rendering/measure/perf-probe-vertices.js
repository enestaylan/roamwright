/**
 * Prices the vertex-to-fragment outputs of the near meshes, and their screen-space triangle density. An opt-in measurement for the
 * self-measuring probe (`perf-probe.js`), not a production material variant.
 *
 * ```js
 * const parts = vertexOutputCuts().map(([leftOut]) => leftOut);
 * ```
 *
 * @level page
 * @need what the numbers handed from the vertex shader to the pixels cost
 * @module
 */

import * as THREE from 'three';
import { releaseRetainedArrays } from '../../geometry/meshes/geometry-view.js';
import { countedCut, materialPartCuts, shaderCutVariants } from './perf-probe-cuts.js';
import { nearUninstancedMeshes } from './perf-probe-meshes.js';
import { captureMainPassMeshes, measureTriangleDensity, meshCensusName } from './perf-probe-vertices-density.js';

const POSITION = ['vViewPosition', 'vWorldPosition'];
const SHADOWS = ['vSunShadowWorldPosition', 'vSunShadowWorldNormal', 'vDirectionalShadowCoord', 'vPointShadowCoord', 'vSpotLightCoord'];
const PROJECTED = ['vL', 'vLN', 'vHalf', 'vSeed', 'vCW', 'vWy', 'vLamp', 'vLeaf', 'vSk'];
const FRAGMENT_START = 'vec4 diffuseColor = vec4( diffuse, opacity );';

function expand(text, ...chunks) {
  let expanded = text;
  for (const chunk of chunks) expanded = expanded.replace(`#include <${chunk}>`, THREE.ShaderChunk[chunk]);
  return expanded;
}

function demote(text, names, initialise = null) {
  if (!names.length) return text;
  const pattern = new RegExp(`\\bvarying\\s+(vec[234]|float)\\s+(${names.join('|')})(\\s*\\[[^\\]]+\\])?\\s*;`, 'g');
  return text.replace(pattern, (_whole, type, name, array = '') => {
    const value = initialise && !array ? initialise(name, type) : null;
    return `${type} ${name}${array}${value ? ` = ${value}` : ''};`;
  });
}

function addCommon(text, declarations) {
  return text.replace('#include <common>', `#include <common>\n${declarations}`);
}

function injectStart(text, statements) {
  return text.replace(FRAGMENT_START, `${FRAGMENT_START}\n${statements}`);
}

function uvNames(text) {
  return [...text.matchAll(/\bvarying\s+vec2\s+(v\w*Uv)\s*;/g)].map(match => match[1]);
}

function projectedValue(name) {
  if (name === 'vLN') return 'vec3(0.0, 1.0, 0.0)';
  if (name === 'vHalf') return 'vec3(1000.0)';
  if (name === 'vL') return 'vec3(0.0)';
  if (name === 'vCW') return 'vec2(0.0)';
  return '0.0';
}

function positionFragment(text) {
  let cut = demote(expand(text, 'envmap_pars_fragment'), POSITION);
  cut = addCommon(
    cut,
    `uniform mat4 probeViewFromClip;
uniform vec4 probeViewport;
vec3 probeViewPosition() {
  vec2 ndc = (gl_FragCoord.xy - probeViewport.xy) * probeViewport.zw - 1.0;
  vec4 view = probeViewFromClip * vec4(ndc, gl_FragCoord.z * 2.0 - 1.0, 1.0);
  return view.xyz / view.w;
}`,
  );
  return injectStart(
    cut,
    `vViewPosition = -probeViewPosition();
#if defined(USE_TRANSMISSION) || defined(ENV_WORLDPOS)
vWorldPosition = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz;
#endif`,
  );
}

function shadowFragment(text) {
  let cut = demote(expand(text, 'shadowmap_pars_fragment'), SHADOWS);
  cut = addCommon(
    cut,
    `#if NUM_SPOT_LIGHT_COORDS > 0
uniform mat4 spotLightMatrix[NUM_SPOT_LIGHT_COORDS];
#endif
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
#endif
#if defined(USE_SHADOWMAP) && NUM_POINT_LIGHT_SHADOWS > 0
uniform mat4 pointShadowMatrix[NUM_POINT_LIGHT_SHADOWS];
#endif`,
  );
  // The stock vertex chunk is evaluated with the same world position and normal, but now in the fragment. Its shadow-matrix
  // uniforms are shared with the vertex stage; only the interpolators are removed.
  const coordinates = THREE.ShaderChunk.shadowmap_vertex.replace('#ifdef HAS_NORMAL', '#if 1');
  return injectStart(
    cut,
    `{
vec4 mvPosition = vec4(-vViewPosition, 1.0);
vec4 worldPosition = vec4(cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz, 1.0);
#ifdef FLAT_SHADED
vec3 transformedNormal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
#else
vec3 transformedNormal = normalize(vNormal);
#endif
${coordinates}
}`,
  );
}

function normalFragment(text) {
  return injectStart(
    demote(expand(text, 'normal_pars_fragment'), ['vNormal']),
    '#ifndef FLAT_SHADED\nvNormal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));\n#endif',
  );
}

function tangentFragment(text) {
  const withoutVaryings = demote(expand(text, 'normal_pars_fragment'), ['vTangent', 'vBitangent']),
    derivativeFrame = THREE.ShaderChunk.normal_fragment_begin.replaceAll('#ifdef USE_TANGENT', '#if 0');
  return withoutVaryings.replace('#include <normal_fragment_begin>', derivativeFrame);
}

function uvFragment(text) {
  const expanded = expand(text, 'uv_pars_fragment'),
    names = uvNames(expanded);
  return demote(expanded, names, () => 'vec2(0.0)');
}

function fogFragment(text) {
  return injectStart(demote(expand(text, 'fog_pars_fragment'), ['vFogDepth']), '#ifdef USE_FOG\nvFogDepth = vViewPosition.z;\n#endif');
}

function colourFragment(text) {
  const expanded = expand(text, 'color_pars_fragment');
  if (!/varying\s+vec[34]\s+vColor\s*;/.test(expanded)) return text;
  return demote(expanded, ['vColor'], (_name, type) => `${type}(1.0)`);
}

function projectedFragment(text) {
  return demote(text, PROJECTED, projectedValue);
}

function vertexWithout(names, ...chunks) {
  return text => demote(expand(text, ...chunks), names);
}

function uvVertex(text) {
  const expanded = expand(text, 'uv_pars_vertex');
  return demote(expanded, uvNames(expanded));
}

/**
 * The varying-output trials for {@link measureNearVertexOutputs}. Every cut demotes the varying in both shader stages, so the
 * interpolator can be optimised away; merely deleting its vertex assignment would leave it live. Position, shadow and fog
 * values are reconstructed per fragment. Normal, tangent, UV, colour and projected groups are diagnostic bounds, not
 * equivalent picture candidates.
 *
 * @returns {Array<[string, string, { after?: Function, vertex?: Function, compile?: Function }]>}
 */
export function vertexOutputCuts() {
  const cuts = [
    [
      'without the view and world-position outputs',
      'position',
      { after: positionFragment, vertex: vertexWithout(POSITION, 'envmap_pars_vertex') },
    ],
    [
      'with shadow coordinates rebuilt per fragment',
      'shadows',
      { after: shadowFragment, vertex: vertexWithout(SHADOWS, 'shadowmap_pars_vertex') },
    ],
    [
      'with a derivative normal instead of its output',
      'normal',
      { after: normalFragment, vertex: vertexWithout(['vNormal'], 'normal_pars_vertex') },
    ],
    [
      'with a derivative tangent frame instead of its outputs',
      'tangent',
      { after: tangentFragment, vertex: vertexWithout(['vTangent', 'vBitangent'], 'normal_pars_vertex') },
    ],
    ['without the extra UV outputs (pinned coordinates)', 'uvs', { after: uvFragment, vertex: uvVertex }],
    ['with fog depth rebuilt per fragment', 'fog', { after: fogFragment, vertex: vertexWithout(['vFogDepth'], 'fog_pars_vertex') }],
    [
      'without the vertex-colour output (a white diagnostic colour)',
      'colour',
      { after: colourFragment, vertex: vertexWithout(['vColor'], 'color_pars_vertex') },
    ],
    [
      'without the projected-surface outputs (pinned local coordinates)',
      'projection',
      { after: projectedFragment, vertex: vertexWithout(PROJECTED) },
    ],
  ];
  const wanted = new Set(['flat', 'flat-position']);
  for (const row of materialPartCuts()) if (wanted.has(row[1])) cuts.push(row);
  return cuts;
}

/**
 * Measures the near meshes' varying groups and projected triangle density by turns against their original materials. The
 * unchanged-copy control runs first. `tell` receives one line per mesh and a totals row; the return value holds the FPS rows.
 * The census covers every eligible near mesh, while only Standard materials enter the Standard-output trials.
 * Zero changed shader texts and failed compilations are printed so neither can be mistaken for a performance finding. Source
 * arrays retained for the census are released in `finally`, including when a diagnostic fails.
 *
 * @param {{ byTurns: Function }} sampler Frame sampler from `createFrameSampler`.
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer Active renderer.
 * @param {THREE.Scene} options.scene Scene to inspect.
 * @param {THREE.Camera} options.camera Held camera.
 * @param {number} [options.worldScale=1] Main-pass drawing scale inside the output picture, for the density census.
 * @param {(text: string) => void} options.tell Census and diagnostic writer.
 * @param {(ms: number) => Promise<void>} options.wait
 * @param {string[] | null} [options.only=null] Trial keys to run; the control always runs. `['census']` skips every material trial.
 * @param {number} [options.rebuiltMs=2000] Compile/settle wait for each variant.
 * @returns {Promise<string[]>} One by-turns line per selected trial.
 */
export async function measureNearVertexOutputs(sampler, options) {
  try {
    return await measureVertexOutputs(sampler, options);
  } finally {
    releaseRetainedArrays();
  }
}

async function measureVertexOutputs(sampler, { renderer, scene, camera, worldScale = 1, tell, wait, only = null, rebuiltMs = 2000 }) {
  const near = nearUninstancedMeshes(scene, camera),
    lit = near.filter(mesh => mesh.material?.isMeshStandardMaterial && !mesh.material.uniforms),
    worn = lit.map(mesh => mesh.material),
    size = renderer.getDrawingBufferSize(new THREE.Vector2()),
    width = Math.max(1, Math.round(size.x * worldScale)),
    height = Math.max(1, Math.round(size.y * worldScale));
  camera.updateMatrixWorld();
  const drawn = await captureMainPassMeshes(renderer, camera, wait);
  let ordinal = 0;
  const census = await measureTriangleDensity(near, camera, width, height, {
    tell(mesh, row) {
      const onScreenShare = (row.onScreen / (row.triangles || 1)) * 100,
        subpixelShare = (row.subpixel / (row.onScreen || 1)) * 100,
        centre = row.centre?.map(value => value.toFixed(1)).join(',') ?? 'unknown';
      tell(
        `${meshCensusName(mesh, ordinal++)}: ${row.triangles} triangles, ${row.onScreen} on screen (${onScreenShare.toFixed(1)}%), ` +
          `${row.subpixel} under one pixel (${subpixelShare.toFixed(1)}%), ${row.clipped} near-clipped; ` +
          `screen ${row.width.toFixed(1)} x ${row.height.toFixed(1)} px at ${width} x ${height}; ` +
          `centre (${centre}), ${row.distance === null ? 'unknown' : row.distance.toFixed(1)} m; ${row.drawn ? 'drawn' : 'not drawn'}`,
      );
    },
    wait,
    renderer,
    drawn,
    yieldMs: 60,
  });
  for (const [label, totals] of [
    ['density totals', census.totals],
    ['main-drawn density totals', census.drawnTotals],
  ])
    tell(
      `${label}: ${totals.triangles} triangles, ${totals.onScreen} on screen, ` +
        `${totals.subpixel} under one pixel (${((totals.subpixel / (totals.onScreen || 1)) * 100).toFixed(1)}%), ` +
        `${totals.clipped} near-clipped`,
    );
  if (lit.length !== near.length)
    tell(`${near.length - lit.length} near meshes without their own Standard material censused but left out of the output trials`);
  if (only?.includes('census')) return [];
  const viewFromClip = camera.projectionMatrixInverse.clone(),
    definitions = [['a copy of itself (the check: the same)', 'same', {}], ...vertexOutputCuts()],
    trials = definitions
      .filter(([, key]) => key === 'same' || !only || only.includes(key))
      .map(([what, key, cut]) => {
        const tally = { programs: 0 },
          copies = shaderCutVariants(lit, key, {
            ...cut,
            after: countedCut(cut.after, tally),
            vertex: countedCut(cut.vertex, tally),
            compile(shader, copy) {
              cut.compile?.(shader, copy);
              if (key === 'position') {
                shader.uniforms.probeViewFromClip = { value: viewFromClip };
                const viewport = renderer.getContext().getParameter(renderer.getContext().VIEWPORT);
                shader.uniforms.probeViewport = {
                  value: new THREE.Vector4(viewport[0], viewport[1], 2 / viewport[2], 2 / viewport[3]),
                };
              }
            },
          });
        return { key, what, copies, note: () => (cut.after || cut.vertex ? `${tally.programs} shader texts cut` : '') };
      }),
    wear = materials => () => lit.forEach((mesh, at) => (mesh.material = materials[at]));
  for (const trial of trials) {
    wear(trial.copies)();
    await wait(rebuiltMs);
  }
  wear(worn)();
  const told = [];
  for (const { what, copies, note } of trials) {
    const failed = new Set(copies.filter(copy => renderer.properties.get(copy).currentProgram?.diagnostics?.runnable === false)),
      notes = [note(), failed.size ? `${failed.size} copies did not compile` : ''].filter(Boolean).join(', ');
    told.push(`${what}${notes ? ` (${notes})` : ''} ${await sampler.byTurns(wear(copies), wear(worn))}`);
  }
  wear(worn)();
  for (const copy of new Set(trials.flatMap(trial => trial.copies))) copy.dispose();
  return told;
}
