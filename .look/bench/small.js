import { createWorld } from 'roamwright';
export default async q => {
  const t = performance.now();
  window.T = {};
  const w = await createWorld({
    name: 'bench',
    title: false,
    houses: 10,
    roads: [
      {
        line: [
          [-80, 0],
          [80, 0],
        ],
        width: 7,
      },
    ],
    stuffs: q.get('stuffs') === '0' ? false : {},
    sky: { hour: 9.5, dayMinutes: 0 },
    build: world => {
      T.build = performance.now() - t;
      for (const k of ['stuffs', 'trees', 'sky', 'people']) world[k]?.ready?.then?.(() => (T[k] = performance.now() - t));
    },
  });
  T.stand = performance.now() - t;
  window.world = w;
};
