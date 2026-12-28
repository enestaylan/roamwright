import { todaysBodies, todaysCrowd } from './geometry/people/crowd-today.js';
import { CROWD_DYE, CROWD_PANTS, crowdArrays } from './geometry/people/crowd-weld.js';
import { TODAY_LOOKS } from './geometry/people/looks-today.js';
const crowd = todaysCrowd({ looks: TODAY_LOOKS }),
  looks = Object.fromEntries(crowd.looks);
for (const lod of [0, 1, 2]) {
  const body = todaysBodies()(
    { c1: CROWD_DYE, c2: CROWD_PANTS, shirt: CROWD_DYE, skin: 0xededed, hair: 0x0000e7, ...looks[TODAY_LOOKS[4].name] },
    481 + 4 * 29,
    lod,
  );
  const a = crowdArrays(body.parts, null, { hands: body.handSkin });
  const T = {};
  for (let i = 0; i < a.position.length; i += 3) {
    const v = i / 3,
      c = [...a.color.slice(i, i + 3)];
    if (a.position[i + 1] > 1.45 && a.aPalette[v] === 0 && c[2] > c[0] + 4 && c[2] > 60) {
      const k = 'tag ' + a.aTag[v] + ' joint ' + a.aJoints[v * 2];
      (T[k] ??= []).push(c.join() + ' y' + a.position[i + 1].toFixed(2) + ' z' + a.position[i + 2].toFixed(2));
    }
  }
  console.log(
    lod,
    TODAY_LOOKS[4].name,
    Object.entries(T)
      .map(([k, v]) => k + ': ' + v.length + ' ' + v.slice(0, 6).join(' | '))
      .join('\n'),
  );
}
