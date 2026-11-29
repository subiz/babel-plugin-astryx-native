const {getDefaultConfig} = require('expo/metro-config');
const config = getDefaultConfig(__dirname);

// Use Recharts' ES modules so Babel can translate its React DOM and SVG imports.
config.resolver.resolveRequest = (context, name, platform) => {
  const native = platform === 'ios' || platform === 'android';
  const entry = native && name === 'recharts' ? 'recharts/es6/index' : name;
  return context.resolveRequest(context, entry, platform);
};
module.exports = config;
