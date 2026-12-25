// Text reporter for the WebGL program census produced by `roamwright/tools/program-census.cjs`.
'use strict';

const PARALLEL_DIRECTIVE = '#extension GL_KHR_parallel_shader_compile : enable';
const round = (ms, digits = 1) => (ms === undefined ? '-' : (+ms).toFixed(digits));

/**
 * Formats a human-readable summary of program links, driver questions, frame waits, busy main-thread stretches,
 * and near-duplicate shader twins.
 *
 * @param {object} result Census object from `window.programCensus()`.
 * @param {Array<object|null>} twins Nearest-twin entries from `window.programTwins()`.
 * @param {object} [options]
 * @param {number} [options.salt=0]
 * @param {number} [options.twinLines=14]
 * @param {Function} [options.log=console.log]
 */
function reportProgramCensus(result, twins, { salt = 0, twinLines = 14, log = console.log } = {}) {
  const { programs, steps, questions, frames, barTimes, arrival } = result;
  const draws = (result.slowDraws || []).slice().sort((a, b) => b.ms - a.ms),
    byTarget = new Map();
  for (const draw of draws) {
    const place = byTarget.get(draw.into) || { draws: 0, ms: 0 };
    place.draws++;
    place.ms += draw.ms;
    byTarget.set(draw.into, place);
  }
  log(
    `the draws the page waited in (2 ms or more): ${draws.length}, ${round(draws.reduce((a, d) => a + d.ms, 0))} ms in all; by what they drew into: ${[
      ...byTarget,
    ]
      .map(([into, place]) => `${into} ${round(place.ms)} ms in ${place.draws}`)
      .join('; ')}`,
  );
  for (const draw of draws.slice(0, 30))
    log(
      `  ${draw.ms.toFixed(1).padStart(7)} ms  program #${draw.order ?? '-'}  into ${draw.into}  in "${draw.step}"${
        draw.mesh ? '  drawing ' + draw.mesh : ''
      }`,
    );
  if (result.eagerErrors?.length) log(`the eager warming threw ${result.eagerErrors.length} times: ${result.eagerErrors[0].slice(0, 300)}`);
  const byStep = new Map();
  const row = step => {
    if (!byStep.has(step)) byStep.set(step, { linked: 0, links: 0, questions: 0, asked: 0, frames: 0 });
    return byStep.get(step);
  };
  let linked = 0,
    asked = 0,
    waited = 0;
  for (const program of programs) {
    linked += program.linkMs || 0;
    row(program.linkStep).linked++;
    row(program.linkStep).links += program.linkMs || 0;
  }
  for (const q of questions) {
    asked += q.ms;
    const place = row(q.step);
    place.questions += q.ms;
    place.asked++;
  }
  for (const f of frames) {
    waited += f.ms;
    row(f.step).frames += f.ms;
  }
  log(`steps ${JSON.stringify(steps)}`);
  const holds = text => programs.filter(program => program.lines.some(line => line.includes(text))).length;
  log(
    `${programs.length} programs (${holds(PARALLEL_DIRECTIVE)} hold the parallel compile directive${salt ? `, ${holds('main_' + salt)} hold main_${salt}` : ''}): ${round(
      linked,
    )} ms handing their links to the driver, ${round(asked)} ms in ${questions.length} questions the page asked the driver (a link only queued is waited for there), ${round(
      waited,
    )} ms waiting for frames to be drawn`,
  );
  for (const [step, place] of byStep)
    log(
      `  "${step}": ${place.linked} linked (${round(place.links)} ms), ${place.asked} questions ${round(place.questions)} ms, frames ${round(
        place.frames,
      )} ms`,
    );
  const slow = questions.filter(q => q.ms >= 2).sort((a, b) => b.ms - a.ms);
  log(`the slowest questions (2 ms or more; ${slow.length} of ${questions.length}):`);
  for (const q of slow.slice(0, 40))
    log(
      `  ${q.ms.toFixed(1).padStart(7)} ms  ${q.name.padEnd(20)} program #${q.order ?? '-'}  in "${q.step}"${q.mesh ? '  drawing ' + q.mesh : ''}`,
    );
  const slowFrames = frames.filter(f => f.ms >= 2);
  log(`waits for a frame of 2 ms or more: ${slowFrames.length}, ${round(slowFrames.reduce((a, f) => a + f.ms, 0))} ms in all`);
  for (const f of slowFrames.slice(0, 12)) log(`  ${f.ms.toFixed(1).padStart(7)} ms  in "${f.step}"`);
  const last = barTimes && Object.keys(barTimes.began).at(-1);
  if (last && barTimes.ended[last] !== undefined) {
    const began = barTimes.began[last],
      ended = barTimes.ended[last],
      ready = programs.map(program => program.readyAt).filter(at => at !== undefined),
      drawn = programs.map(program => program.drawnAt).filter(at => at !== undefined && at >= began && at <= ended),
      linkedCount = programs.filter(program => program.linkAt >= began).length;
    const within = ready.filter(at => at >= began && at <= ended);
    log(
      `"${last}": the bar shows it from ${began} to ${ended} ms (${ended - began} ms); ${linkedCount} programs linked in it; links reported complete in it: ${within.length}, the last at ${
        within.length ? Math.max(...within) : '-'
      } ms (${within.length ? Math.max(...within) - began : '-'} ms into the step); the last link handed over before it was reported complete at ${
        ready.length ? Math.max(...ready.filter(at => at <= ended)) : '-'
      } ms; ${drawn.length} programs first drawn in it, the last at ${drawn.length ? Math.max(...drawn) : '-'} ms; ${Math.round(
        ended - (drawn.length ? Math.max(...drawn) : began),
      )} ms from the last of those to the end`,
    );
  }
  if (barTimes)
    for (const [label, at] of Object.entries(barTimes.began)) log(`  bar "${label}": ${at} to ${barTimes.ended[label] ?? '-'} ms`);
  if (arrival?.length) log(`the page's own measures (name, start ms, duration ms): ${JSON.stringify(arrival)}`);
  if (last && barTimes.ended[last] !== undefined) {
    const began = barTimes.began[last],
      ended = barTimes.ended[last],
      held = (result.busy || []).filter(b => b.from >= began && b.from <= ended),
      inside = (result.drawTime || []).filter(place => place.step === last);
    log(
      `"${last}" lasted ${ended - began} ms; its thread was held ${held.length} times for 16 ms or more, ${held.reduce((a, b) => a + b.ms, 0)} ms in all; it spent ${round(
        inside.reduce((a, place) => a + place.ms, 0),
      )} ms inside ${inside.reduce((a, place) => a + place.draws, 0)} draw calls`,
    );
    for (const b of held.filter(b => b.ms >= 40))
      log(
        `  held from ${String(b.from - began).padStart(5)} ms into the step for ${String(b.ms).padStart(5)} ms: ${b.draws} ms of it in draw calls, ${b.questions} ms in questions to the driver`,
      );
    const other = (result.calls || []).slice().sort((a, b) => b.most - a.most);
    log(
      `calls on the graphics context that took 0.2 ms or more (no draw and no question of those above), by the longest of each: ${other
        .slice(0, 12)
        .map(
          k =>
            `${k.name} ${k.most} ms (${k.n} calls, ${k.ms} ms in all${
              k.at >= began && k.at <= ended ? ', its longest ' + (k.at - began) + ' ms into the step' : ''
            })`,
        )
        .join('; ')}`,
    );
  }
  const readyAfter = programs.filter(program => program.readyAt === undefined).length;
  log(`${programs.length - readyAfter} links reported complete by the end of the run, ${readyAfter} never asked or never complete`);
  if (last && barTimes.ended[last] !== undefined) {
    const asks = questions.filter(q => q.name === 'getProgramParameter' && q.answer !== undefined && q.at >= barTimes.began[last]);
    const polls = [...new Set(asks.map(q => q.at))].sort((a, b) => a - b),
      done = asks
        .filter(q => q.answer === true)
        .map(q => q.at)
        .sort((a, b) => a - b);
    const gaps = polls
      .slice(1)
      .map((at, i) => at - polls[i])
      .sort((a, b) => a - b);
    log(
      `"${last}": ${polls.length} polls on whether programs are complete, from ${polls.length ? polls[0] - barTimes.began[last] : '-'} to ${
        polls.length ? polls.at(-1) - barTimes.began[last] : '-'
      } ms into the step; between polls: median ${gaps.length ? gaps[Math.floor(gaps.length / 2)] : '-'} ms, the longest ${
        gaps.at(-1) ?? '-'
      } ms; a program first reported complete at ${done.length ? done[0] - barTimes.began[last] : '-'} ms, a quarter of them by ${
        done.length ? done[Math.floor(done.length / 4)] - barTimes.began[last] : '-'
      } ms, the last at ${done.length ? done.at(-1) - barTimes.began[last] : '-'} ms; polls still answered "not complete" after ${
        asks.filter(q => q.answer === false && done.length && q.at > done[0]).length
      } programs had been reported complete`,
    );
  }
  const measuredStages = programs.some(program => program.vertexCompileMs !== undefined || program.fragmentCompileMs !== undefined);
  if (measuredStages) log('Compile and link columns measure CPU submission in ms. Ready is the first observed positive completion poll.');
  if (programs.some(program => program.fenceMs !== undefined))
    log('Draw ms is the first draw to its asynchronous fence; a one-program fence prices that pipeline.');
  const columns = measuredStages ? ' vertex fragment     link' : '  link ms';
  log(`order   id ${columns}    at  ready at  drawn at  draw ms  used  program [linked in] (users)`);
  for (const program of programs) {
    const name = program.name || program.type;
    const stages = measuredStages
      ? `${round(program.vertexCompileMs, 2).padStart(7)} ${round(program.fragmentCompileMs, 2).padStart(8)} `
      : '';
    log(
      `  ${String(program.order).padStart(3)} ${String(program.id).padStart(5)} ${stages}${round(program.linkMs).padStart(8)} ${String(program.linkAt ?? '-').padStart(6)} ${String(program.readyAt ?? '-').padStart(9)} ${String(program.drawnAt ?? '-').padStart(9)} ${round(program.firstDrawMs).padStart(7)} ${String(program.usedTimes).padStart(4)}  ${name}${program.usedTimes ? '' : ' (never drawn)'} [${program.linkStep}]${program.linkedInDraw ? ' LINKED IN A DRAW: ' + program.linkedInDraw : ''}`,
    );
    for (const user of program.users) log(`         ${user}`);
  }
  const alike = twins.filter(twin => twin && twin.lines <= +twinLines);
  log(`twins (differing in at most ${twinLines} lines): ${alike.length} of ${twins.length}`);
  for (const twin of alike) {
    const program = programs[twin.order],
      other = programs[twin.twin];
    log(
      `  #${program.order} ${program.name || program.type} ~ #${other.order} ${other.name || other.type}: ${
        twin.lines
      } lines differ; key parts here ${JSON.stringify(twin.keyHere)} there ${JSON.stringify(twin.keyThere)}`,
    );
    for (const line of twin.here) log(`      + ${line.trim().slice(0, 160)}`);
    for (const line of twin.there) log(`      - ${line.trim().slice(0, 160)}`);
  }
}

module.exports = { PARALLEL_DIRECTIVE, reportProgramCensus };
