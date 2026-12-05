// Keep Chrome's native compressed trace so frame identifiers retain all 64 bits.
'use strict';
const { createReadStream, createWriteStream } = require('node:fs');
const { rm } = require('node:fs/promises');
const { createInterface } = require('node:readline');
const { pipeline } = require('node:stream/promises');
const { createGunzip } = require('node:zlib');

// Chrome's JSON trace writer emits one event per line. Only these events enter the
// presentation guard. The unmodified archive includes all renderer and GPU events.
const GUARD_EVENT =
  /"name":"(?:city\.(?:start|end)\.(?:-?1|held\d+)|Display::FrameDisplayed|DirectRenderer::DrawFrame ProcessForOverlays|DisplayScheduler::BeginFrame)"/;

async function* readHandle(session, handle) {
  try {
    for (;;) {
      const { data, eof, base64Encoded } = await session.send('IO.read', { handle, size: 512 * 1024 });
      if (data) yield Buffer.from(data, base64Encoded ? 'base64' : 'utf8');
      if (eof) break;
    }
  } finally {
    await session.send('IO.close', { handle });
  }
}

/** Start an optional Chrome performance recording. Call the returned function after the flight to
 * write the native gzip archive and feed its presentation events to the ordinary flight parser. */
async function beginFlightRecording(session, file, collect) {
  await session.send('Tracing.start', {
    traceConfig: {
      includedCategories: ['viz', 'benchmark', 'blink.user_timing', 'cc', 'gpu', 'graphics.pipeline', 'devtools.timeline', 'toplevel'],
      traceBufferSizeInKb: 256 * 1024,
    },
    transferMode: 'ReturnAsStream',
    streamFormat: 'json',
    streamCompression: 'gzip',
  });
  return async () => {
    const done = new Promise(resolve => session.once('Tracing.tracingComplete', resolve));
    await session.send('Tracing.end');
    const { stream, dataLossOccurred } = await done;
    if (dataLossOccurred) {
      if (stream) await session.send('IO.close', { handle: stream });
      throw new Error('Chrome dropped flight trace data');
    }
    try {
      await pipeline(readHandle(session, stream), createWriteStream(file));
      const input = createGunzip();
      const lines = createInterface({ input, crlfDelay: Infinity });
      const readEvents = async () => {
        for await (const line of lines) {
          if (GUARD_EVENT.test(line)) collect({ value: [JSON.parse(line.replace(/,$|\],"metadata":.*$|\]}$/, ''))] });
        }
      };
      await Promise.all([pipeline(createReadStream(file), input), readEvents()]);
    } catch (error) {
      await rm(file, { force: true });
      throw error;
    }
  };
}

module.exports = { beginFlightRecording };
