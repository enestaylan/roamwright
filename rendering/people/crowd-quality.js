/**
 * What a world's quality settings say of its crowds, for `createCrowdUpdater`, which asks anew in every frame.
 *
 * ```js
 * const settings = { crowd: 0.8, crowdMaxLod: 3 },
 *   asks = crowdQuality(settings); // spread into the options of `createCrowdUpdater`
 * settings.crowd = 0.4; // the next frame shows fewer people
 * ```
 *
 * @need a crowd that thins out and grows simpler as the visitor chooses a lower quality
 * @level place
 * @module
 */

// The updater's question by the setting that answers it.
const SETTINGS = Object.freeze({
  crowd: 'getCrowdQuality',
  crowdDetail: 'getDetailScale',
  crowdMaxLod: 'getMaxLod',
  crowdMaxRigged: 'getMaxRigged',
  staggerLightPoses: 'getStaggerLightPoses',
  crowdRemoteScale: 'getRemoteScale',
  crowdCastWithin: 'getCastWithin',
  crowdPressFrom: 'getPressFrom',
  crowdMassFrom: 'getMassFrom',
  crowdMassEvery: 'getMassEvery',
  crowdDepthFirst: 'getDepthFirst',
  crowdLeast: 'getLeastRange',
  crowdPressed: 'getPressed',
});

/**
 * @param {Record<string, any>} quality The settings, which may change as the visitor chooses another quality: `crowd` the share of the people shown,
 *   `crowdDetail`, `crowdMaxLod`, `crowdMaxRigged`, `staggerLightPoses`, `crowdRemoteScale`, `crowdCastWithin`, `crowdPressFrom`, `crowdMassFrom`,
 *   `crowdMassEvery`, `crowdDepthFirst`, `crowdLeast` and `crowdPressed`, each as the updater's `get…` of that name tells it. One that is left out keeps the
 *   updater's usual value.
 * @returns {Record<string, () => any>} Options of `createCrowdUpdater`.
 */
export const crowdQuality = quality =>
  Object.fromEntries(
    Object.entries(SETTINGS)
      .filter(([setting]) => setting in quality)
      .map(([setting, ask]) => [ask, () => quality[setting]]),
  );
