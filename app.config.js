// Expo Go caches release-mode bundles by experience. Isolate each visual check.
module.exports = ({config}) => {
  const capture = process.env.EXPO_PUBLIC_GALLERY_CAPTURE;
  return capture ? {...config, slug: config.slug + '-verify-' + capture.slice(1)} : config;
};
