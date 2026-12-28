import { createWorld } from 'roamwright';
export default async q => {
  window.T = {};
  const t = performance.now();
  const w = await createWorld({
    name: 'bench',
    title: false,
    ...(q.get('g') === '0' && { grass: false }),
    ...(q.get('stuffs') === '0' && { stuffs: false }),
    houses: 8,
    roads: [
      {
        line: [
          [-80, 0],
          [80, 0],
        ],
        width: 5,
      },
    ],
    sky: { hour: +(q.get('h') ?? 9.5), dayMinutes: 0, weather: false },
    land: {
      country: q.get('c') ?? 'meadow',
      ways: [
        {
          line: [
            [-60, 30],
            [-30, 22],
            [-8, 26],
            [10, 10],
            [14, 3],
          ],
        },
        {
          line: [
            [-52, 3],
            [-40, 18],
            [-44, 60],
          ],
          width: 1.6,
        },
      ],
      areas: [
        { x: -20, z: 40, radius: 9, soft: 8, damp: 1, dry: 0 },
        { x: -40, z: 34, radius: 5, stony: 1, worn: 0.6 },
      ],
    },
  });
  T.stand = performance.now() - t;
  window.world = w;
  const e = document.createElement('style');
  e.textContent = 'body>*:not(canvas){display:none!important}';
  document.head.append(e);
  window.at = [-52, 1.7, 12, -30, 0.5, 26];
  w.visitor.update = () => {
    const c = w.camera,
      [x, y, z, a, b, d] = at;
    const g = w.ground(x, z) ?? 0;
    c.position.set(x, g + y, z);
    c.lookAt(a, g + b, d);
  };
};
