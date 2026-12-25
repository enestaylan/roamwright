// Audit raw HTTP responses against a precompressed static build.
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { verifyAssetEncodings } from './precompress.mjs';

const curl = promisify(execFile);
const ACCEPTS = ['br', 'gzip, deflate, br, zstd'];

/**
 * Verifies that a host serves the Brotli copies of the static build byte for byte: the one form of a lasting file that is sent. Curl
 * leaves content encoding in place, so even a second compression of a correctly decodable file is a mismatch.
 *
 * @param {object} options
 * @param {string} options.siteRoot Static site directory.
 * @param {string} options.origin Serving origin.
 * @param {[string, string][]} options.assets Site-relative paths paired with media types.
 */
export async function verifyAssetDelivery({ siteRoot, origin, assets }) {
  for (const [path, mediaType] of assets) {
    const file = join(siteRoot, path);
    verifyAssetEncodings(file);
    const url = new URL(path, origin).href;
    await Promise.all(
      ACCEPTS.map(async accept => {
        const expected = await readFile(`${file}.br`);
        const { stdout } = await curl(
          'curl',
          [
            '--fail',
            '--silent',
            '--show-error',
            '--max-time',
            '15',
            '--suppress-connect-headers',
            '--include',
            '--header',
            `Accept-Encoding: ${accept}`,
            url,
          ],
          { encoding: 'buffer', maxBuffer: expected.length + 64 * 1024 },
        );
        const separator = stdout.indexOf('\r\n\r\n');
        const [status, ...lines] = stdout.subarray(0, separator).toString().split('\r\n');
        const label = `${url} (Accept-Encoding: ${accept})`;
        if (separator < 0 || !/^HTTP\/\S+ 200(?: |$)/.test(status)) throw new Error(`${label}: ${status}`);
        const headers = new Headers();
        for (const line of lines) {
          const colon = line.indexOf(':');
          headers.append(line.slice(0, colon), line.slice(colon + 1));
        }
        if ((headers.get('content-encoding') ?? '').toLowerCase() !== 'br') {
          throw new Error(`${label}: unexpected Content-Encoding ${headers.get('content-encoding')}`);
        }
        if (headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== mediaType) {
          throw new Error(`${label}: unexpected Content-Type ${headers.get('content-type')}`);
        }
        if (!stdout.subarray(separator + 4).equals(expected)) throw new Error(`${label}: response bytes differ from the static build`);
      }),
    );
  }
}
