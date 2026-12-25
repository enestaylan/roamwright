// How large a picture is, read from its own first bytes: a page's card and a picture in a page say it before it is fetched.
import { readFileSync } from 'node:fs';

/**
 * The width and height a PNG or JPEG file says it has.
 *
 * @param {string | Buffer} file The file's path, or its bytes.
 * @returns {{ width: number, height: number }}
 */
export function pictureSize(file) {
  const bytes = typeof file === 'string' ? readFileSync(file) : file;
  if (bytes.readUInt32BE(0) === 0x89504e47) return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  for (let at = 2; at < bytes.length - 9 && bytes[at] === 0xff; at += 2 + bytes.readUInt16BE(at + 2)) {
    const marker = bytes[at + 1];
    // the frame headers (SOF0 to SOF15), without the three other tables that share their range
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
      return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) };
  }
  throw new Error(`${typeof file === 'string' ? file : 'picture'}: neither a PNG nor a JPEG with a size`);
}
