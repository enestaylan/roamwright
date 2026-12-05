'use strict';
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const { gzipSync } = require('node:zlib');
const { beginFlightRecording } = require('./flight-recording.cjs');

test('native Chrome archive preserves wide identifiers and feeds the same presentation events to the guard', async t => {
  const folder = mkdtempSync(join(tmpdir(), 'flight-recording-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const file = join(folder, 'flight.json.gz');
  const archive = gzipSync(
    '{"traceEvents":[\n' +
      '{"name":"city.start.-1","ts":200},\n' +
      '{"name":"Graphics.Pipeline","args":{"surface_frame_trace_id":887766554433221199}},\n' +
      '{"name":"Display::FrameDisplayed","ts":212}],"metadata":\n{"clock-domain":"mock"}}',
  );
  const session = new EventEmitter();
  let closed = false,
    offset = 0;
  session.send = async (method, params) => {
    if (method === 'Tracing.start') assert.equal(params.transferMode, 'ReturnAsStream');
    if (method === 'Tracing.end') session.emit('Tracing.tracingComplete', { stream: 'capture' });
    if (method === 'IO.close') closed = true;
    if (method === 'IO.read') {
      assert.equal(params.handle, 'capture');
      const chunk = archive.subarray(offset, offset + 11);
      offset += chunk.byteLength;
      return { data: chunk.toString('base64'), base64Encoded: true, eof: offset === archive.length };
    }
  };
  const events = [];
  const finish = await beginFlightRecording(session, file, ({ value }) => events.push(...value));
  await finish();
  assert.deepEqual(events, [
    { name: 'city.start.-1', ts: 200 },
    { name: 'Display::FrameDisplayed', ts: 212 },
  ]);
  assert.deepEqual(readFileSync(file), archive);
  assert.equal(closed, true);
});
