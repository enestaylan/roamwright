/**
 * How well the people a film is about can be read: the brightness of each filmed face beside that of the picture round it, and of
 * the whole picture, at moments spread over a played scene. By numbers, so that two builds of a night compare.
 *
 * A face is a head turned to the camera and tall enough to be looked at. What stands in front of one is not known: the middle value
 * over a film says more than any single moment.
 */
'use strict';

const FACE = {
  least: 14, // pixels a face must be tall to be judged
  most: 3, // faces taken of a moment, the largest first
  metres: 0.23, // a face's height,
  over: 0.08, // and its middle's height over the head's joint
  dark: 40, // a face under this brightness (0 to 255) is not read,
  apart: 6, // nor one that differs from its ground by less than this and is itself under `dim`
  dim: 60,
};

/**
 * Plays the scene on to each of `times` and reads its faces. Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, times: number[], face: object, settle?: number, frame?: number }} arg `settle`: seconds drawn before each
 *   moment, for the eye's adaptation to follow; `frame`: seconds between two drawn frames.
 * @returns {Promise<{ t: number, day: number, picture: number, top: number, faces: { id: string, tall: number, face: number, ground: number }[] }[]>}
 */
async function readFacesInPage({ debug, times, face, settle = 2, frame = 1 / 15 }) {
  const app = window[debug],
    { camera, renderer, director } = app,
    screen = renderer.domElement,
    copy = document.createElement('canvas'),
    out = [];
  copy.width = 960;
  copy.height = Math.round((960 * screen.height) / screen.width);
  const pen = copy.getContext('2d', { willReadFrequently: true });
  let pixels = null;

  function brightness(x0, y0, x1, y1, leaveOut = null) {
    let sum = 0,
      count = 0;
    for (let y = Math.max(0, Math.round(y0)); y < Math.min(copy.height, y1); y++)
      for (let x = Math.max(0, Math.round(x0)); x < Math.min(copy.width, x1); x++) {
        if (leaveOut && x >= leaveOut[0] && x < leaveOut[2] && y >= leaveOut[1] && y < leaveOut[3]) continue;
        const at = (y * copy.width + x) * 4;
        sum += 0.2126 * pixels[at] + 0.7152 * pixels[at + 1] + 0.0722 * pixels[at + 2];
        count++;
      }
    return count ? sum / count : 0;
  }

  function faceOf(actor) {
    if (!actor.active || !actor.head?.matrixWorld || !actor.group?.visible) return null;
    actor.group.updateWorldMatrix(true, true);
    const e = actor.head.matrixWorld.elements,
      c = camera.matrixWorld.elements;
    if (e[8] * (c[12] - e[12]) + e[9] * (c[13] - e[13]) + e[10] * (c[14] - e[14]) <= 0) return null;
    const v = camera.matrixWorldInverse.elements,
      p = camera.projectionMatrix.elements,
      [x, y, z] = [e[12], e[13] + face.over, e[14]],
      ahead = -(v[2] * x + v[6] * y + v[10] * z + v[14]);
    if (ahead < 0.2) return null;
    const px = ((p[0] * (v[0] * x + v[4] * y + v[8] * z + v[12])) / ahead - p[8] + 1) * 0.5 * copy.width,
      py = (1 - (p[5] * (v[1] * x + v[5] * y + v[9] * z + v[13])) / ahead + p[9]) * 0.5 * copy.height,
      tall = (face.metres * p[5] * copy.height) / 2 / ahead;
    if (tall < face.least || px < tall || py < tall || px > copy.width - tall || py > copy.height - tall) return null;
    return { id: actor.id, px, py, tall };
  }

  for (const t of times) {
    app.state.measuring = true;
    let last = performance.now();
    while (director.ev && !director.ending && director.t < t) {
      app.step(Math.min(frame, Math.max(1e-3, t - director.t)));
      if (t - director.t < settle) app.draw();
      if (performance.now() - last > 30) {
        await new Promise(resolve => setTimeout(resolve, 0));
        last = performance.now();
      }
    }
    if (!director.ev || director.ending) break;
    app.draw();
    pen.drawImage(screen, 0, 0, copy.width, copy.height);
    pixels = pen.getImageData(0, 0, copy.width, copy.height).data;
    const faces = app.actorList
      .map(faceOf)
      .filter(Boolean)
      .sort((a, b) => b.tall - a.tall)
      .slice(0, face.most)
      .map(({ id, px, py, tall }) => {
        const inner = [px - tall * 0.3, py - tall * 0.4, px + tall * 0.3, py + tall * 0.4],
          clear = [px - tall, py - tall, px + tall, py + tall];
        return {
          id,
          tall: Math.round(tall),
          face: Math.round(brightness(...inner)),
          ground: Math.round(brightness(px - tall * 2.2, py - tall * 2, px + tall * 2.2, py + tall, clear)),
        };
      });
    out.push({
      t: +director.t.toFixed(1),
      day: +(app.env?.day ?? -1).toFixed(2),
      picture: Math.round(brightness(0, 0, copy.width, copy.height)),
      top: Math.round(brightness(0, 0, copy.width, copy.height * 0.2)),
      faces,
    });
  }
  return out;
}

const middleOf = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[sorted.length >> 1] : null;
};

/** Whether a face cannot be read: dark itself, or dim and no brighter or darker than what lies behind it. */
const unread = ({ face, ground }) => face < FACE.dark || (face < FACE.dim && Math.abs(face - ground) < FACE.apart);

/**
 * One film's moments in one row.
 * @param {object[]} moments What `readFacesInPage` gave.
 * @returns {{ faces: number, unread: number, face: number | null, ground: number | null, picture: number | null, top: number | null, day: number | null }}
 */
function faceLight(moments) {
  const faces = moments.flatMap(moment => moment.faces);
  return {
    faces: faces.length,
    unread: faces.filter(unread).length,
    face: middleOf(faces.map(one => one.face)),
    ground: middleOf(faces.map(one => one.ground)),
    picture: middleOf(moments.map(one => one.picture)),
    top: middleOf(moments.map(one => one.top)),
    day: middleOf(moments.map(one => one.day)),
  };
}

module.exports = { FACE, faceLight, readFacesInPage, unread };
