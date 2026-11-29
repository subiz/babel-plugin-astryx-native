module.exports = api => {
  const platform = api.caller(caller => caller?.platform);
  return {
    presets: ['babel-preset-expo'],
    overrides: platform === 'ios' || platform === 'android' ? [{
      test: [/[/\\]demo[/\\]/, /[/\\](?:plugin|@subiz[/\\]babel-plugin-astryx-native)[/\\](?:fields|layout)\.jsx$/],
      exclude: [/[/\\](AccountDemo\.jsx|ButtonGallery\.jsx|ReportScheduler\.tsx)$/, /[/\\]demo[/\\](?:Card\.jsx|SupportInbox\.tsx|ConnectedAccount\.tsx)$/],
      plugins: [['@subiz/babel-plugin-astryx-native', {transformJSX: true}]],
    }, {
      test: /[/\\]demo[/\\](AccountDemo\.jsx|ButtonGallery\.jsx|ReportScheduler\.tsx)$/,
      plugins: [['@subiz/babel-plugin-astryx-native', {transformJSX: true, allowAdapters: true}]],
    }, {
      test: /[/\\]demo[/\\](?:Card\.jsx|SupportInbox\.tsx|ConnectedAccount\.tsx)$/,
      plugins: [['@subiz/babel-plugin-astryx-native', {compilePackageSource: true, transformJSX: true}]],
    }, {
      test: [/[/\\]@heroicons[/\\]react[/\\]/, /[/\\]recharts[/\\]es6[/\\]/],
      plugins: [['@subiz/babel-plugin-astryx-native', {domHosts: true, transformJSX: true}]],
    }, {
      test: /[\\/]@astryxdesign[\\/]core[\\/]src[\\/](?:Divider|MetadataList|Stack|HStack|VStack)[\\/]/,
      plugins: [['@subiz/babel-plugin-astryx-native', {astryxSource: true, transformJSX: true, allowAdapters: false}]],
    }, {
      test: /[/\\]@astryxdesign[/\\]core[/\\]src[/\\]/,
      exclude: /[/\\]src[/\\](?:Divider|MetadataList|Stack|HStack|VStack)[/\\]/,
      plugins: [['@subiz/babel-plugin-astryx-native', {astryxSource: true, domHosts: true, transformJSX: true}]],
    }] : [],
  };
};
