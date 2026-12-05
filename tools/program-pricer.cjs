// Prices shader programs one at a time on a device, with nothing else compiling: how long each takes to link (the driver's
// compile, waited for with KHR_parallel_shader_compile) and to draw first (the pipeline built for that draw). A page's own
// census (program-census.cjs) sees the same programs linking side by side and waiting on one another, so the time it gives a
// program is partly its neighbours'; here each is alone.
//
// Each round renames every program's main with one salt for the round, so no cache serves a program from an earlier round,
// while two programs sharing a shader stage share it within a round, as on a cold visit. Rounds take the programs in turned
// orders, so no program always follows the same neighbour. Give two versions of one program as two entries to price a change
// of shader text by turns, each with `alone: true` so that neither is served the stage it shares with the other.
//
// Usage: write the text `pricerScript` returns for the programs (each `{ label, vertex, fragment }`) to a file, and run the
// simulator with it as `SIM_INIT_SCRIPT` (tools/ios-sim.sh), which writes the page's report to `<name>-report.json`. The page
// is refused its own WebGL context while it prices (`exclusive`), so the address it opens does not matter.
//
// The report: { userAgent, rounds, exclusive, programs: [{ label, linkMs, drawMs, medianLinkMs, medianDrawMs, error? }] }.
'use strict';

/**
 * Give a shader's text a main function named for `salt`: the same work in other text, which no shader cache has seen. A
 * shader already renamed this way (a census taken with renewed shaders) has its old salt replaced.
 *
 * @param {string} text GLSL source of one shader stage.
 * @param {string} salt Letters and digits to put in the function's name.
 * @returns {string} The renamed source.
 */
function saltSource(text, salt) {
  const renewed = /#define main main_(\w+)/.exec(text);
  if (renewed) return text.split(`main_${renewed[1]}`).join(`main_${salt}`);
  if (!/void\s+main\s*\(\s*\)/.test(text)) return text;
  // the directive goes after #version, which must stay the first line
  const version = /^\s*#version[^\n]*\n/.exec(text);
  const head = version ? version[0] : '';
  return `${head}#define main main_${salt}\n${text.slice(head.length)}\n#undef main\nvoid main() { main_${salt}(); }\n`;
}

/**
 * The middle of a list of numbers (the mean of the two middle ones for an even count), or null for none.
 *
 * @param {number[]} values Measurements.
 * @returns {number | null} Their median.
 */
function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * The order the programs are taken in a round: started at a different place each round and reversed every other round.
 *
 * @param {number} count How many programs.
 * @param {number} round The round, from zero.
 * @returns {number[]} Program indices in the order to price them.
 */
function roundOrder(count, round) {
  const start = count ? (round * Math.max(1, Math.floor(count / 3))) % count : 0;
  const order = [];
  for (let i = 0; i < count; i++) order.push((start + i) % count);
  return round % 2 ? order.reverse() : order;
}

// Runs in the page: stands on its own with page globals only, since its source is sent into the page as text.
function pricePrograms({ programs, rounds, settleMs, reportAddress, exclusive, saltSource, roundOrder, median }) {
  // With `exclusive` the page's own scripts are refused a WebGL context, so nothing of theirs compiles beside the pricing.
  const getContext = HTMLCanvasElement.prototype.getContext;
  let ours = null;
  if (exclusive)
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      if (this !== ours && /webgl/i.test(String(kind))) return null;
      return getContext.call(this, kind, ...rest);
    };
  const nextTask = () =>
    new Promise(resolve => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => resolve();
      channel.port2.postMessage(0);
    });
  const send = body => fetch(reportAddress, { method: 'POST', body: JSON.stringify(body) });

  // Every sampler gets a unit of its own: two samplers of different kinds on one unit make the draw an error, and nothing drawn.
  function bindSamplers(gl, program) {
    const kinds = new Set([
      gl.SAMPLER_2D,
      gl.SAMPLER_3D,
      gl.SAMPLER_CUBE,
      gl.SAMPLER_2D_SHADOW,
      gl.SAMPLER_2D_ARRAY,
      gl.SAMPLER_2D_ARRAY_SHADOW,
      gl.SAMPLER_CUBE_SHADOW,
      gl.INT_SAMPLER_2D,
      gl.INT_SAMPLER_3D,
      gl.INT_SAMPLER_CUBE,
      gl.INT_SAMPLER_2D_ARRAY,
      gl.UNSIGNED_INT_SAMPLER_2D,
      gl.UNSIGNED_INT_SAMPLER_3D,
      gl.UNSIGNED_INT_SAMPLER_CUBE,
      gl.UNSIGNED_INT_SAMPLER_2D_ARRAY,
    ]);
    const units = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS);
    let unit = 0;
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(program, i);
      if (!kinds.has(info.type)) continue;
      const base = info.name.replace(/\[0\]$/, '');
      for (let element = 0; element < info.size; element++) {
        const location = gl.getUniformLocation(program, info.size > 1 ? `${base}[${element}]` : info.name);
        if (location && unit < units) gl.uniform1i(location, unit++);
      }
    }
  }

  async function priceOne(gl, parallel, entry, salt) {
    const vertex = gl.createShader(gl.VERTEX_SHADER),
      fragment = gl.createShader(gl.FRAGMENT_SHADER),
      program = gl.createProgram();
    const began = performance.now();
    gl.shaderSource(vertex, saltSource(entry.vertex, salt));
    gl.shaderSource(fragment, saltSource(entry.fragment, salt));
    gl.compileShader(vertex);
    gl.compileShader(fragment);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (parallel) while (!gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) await nextTask();
    const linked = performance.now();
    const result = { linkMs: linked - began };
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      result.error = gl.getProgramInfoLog(program) || gl.getShaderInfoLog(fragment) || gl.getShaderInfoLog(vertex) || 'not linked';
    } else {
      gl.useProgram(program);
      bindSamplers(gl, program);
      const drawFrom = performance.now();
      // no attributes are enabled, so every vertex reads (0, 0, 0, 1): a triangle that covers nothing, drawn with the
      // triangle pipeline a mesh would use
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      while (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) await nextTask();
      result.drawMs = performance.now() - drawFrom;
      gl.deleteSync(sync);
      gl.useProgram(null);
    }
    gl.deleteProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    return result;
  }

  async function run() {
    await new Promise(resolve => setTimeout(resolve, settleMs));
    ours = document.createElement('canvas');
    ours.width = ours.height = 1;
    const gl = ours.getContext('webgl2', { antialias: false, depth: true, stencil: false });
    if (!gl) throw new Error('no WebGL2 context');
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const prices = programs.map(entry => ({ label: entry.label, linkMs: [], drawMs: [] }));
    const visit = Date.now().toString(36);
    for (let round = 0; round < rounds; round++) {
      const salt = `p${visit}r${round}`;
      const order = roundOrder(programs.length, round);
      for (let i = 0; i < order.length; i++) {
        const index = order[i];
        const entry = programs[index];
        const result = await priceOne(gl, parallel, entry, entry.alone ? `${salt}e${index}` : salt);
        prices[index].linkMs.push(+result.linkMs.toFixed(1));
        if (result.drawMs !== undefined) prices[index].drawMs.push(+result.drawMs.toFixed(1));
        if (result.error) prices[index].error = String(result.error).slice(0, 500);
        await nextTask();
      }
    }
    for (const price of prices) {
      price.medianLinkMs = median(price.linkMs);
      price.medianDrawMs = median(price.drawMs);
    }
    await send({ userAgent: navigator.userAgent, parallel: !!parallel, rounds, exclusive, programs: prices });
  }

  run().catch(error => send({ error: String(error && error.stack ? error.stack : error) }));
}

/**
 * The script to put into a page before its own scripts: after `settleMs` it prices every program alone, `rounds` times, and
 * posts the report to `reportAddress` (`scripts/serve.py`'s `SERVE_REPORT`).
 *
 * @param {object} options
 * @param {Array<{ label: string, vertex: string, fragment: string, alone?: boolean }>} options.programs The programs' shader
 *   texts; one marked `alone` shares no stage with another entry (its salt is its own).
 * @param {number} [options.rounds=3] How many times each program is priced.
 * @param {number} [options.settleMs=8000] How long the page is left to settle first (its own start-up compiles finished).
 * @param {string} [options.reportAddress='/__roamwright-report'] Where the report is posted.
 * @param {boolean} [options.exclusive=true] Refuse the page's own scripts a WebGL context, so that the page compiles nothing of
 *   its own beside the pricing (the page then does not draw).
 * @returns {string} JavaScript source that runs the pricing when evaluated in the page.
 */
function pricerScript({ programs, rounds = 3, settleMs = 8000, reportAddress = '/__roamwright-report', exclusive = true }) {
  const options = `{ programs: ${JSON.stringify(programs)}, rounds: ${rounds | 0}, settleMs: ${settleMs | 0}, reportAddress: ${JSON.stringify(
    reportAddress,
  )}, exclusive: ${!!exclusive}, saltSource: ${saltSource}, roundOrder: ${roundOrder}, median: ${median} }`;
  return `(${pricePrograms})(${options});\n`;
}

/**
 * Split a census program's source (its vertex and fragment shaders joined, as `program-census.cjs` records `lines`) into its
 * two stages.
 *
 * @param {string[]} lines The program's source lines.
 * @returns {{ vertex: string, fragment: string }} The two shader texts.
 */
function stagesOfCensusProgram(lines) {
  const text = lines.join('\n');
  const second = text.indexOf('#version', text.indexOf('#version') + 1);
  if (second < 0) throw new Error('a census program holds both stages, each opening with #version');
  return { vertex: text.slice(0, second), fragment: text.slice(second) };
}

module.exports = { median, pricerScript, pricePrograms, roundOrder, saltSource, stagesOfCensusProgram };
