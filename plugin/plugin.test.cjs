const test = require('node:test');
const assert = require('node:assert/strict');
const {transformSync, transformFileSync} = require('@babel/core');
const options = {configFile: false, babelrc: false, parserOpts: {plugins: ['jsx']}, plugins: [[require('./index.cjs'), {allowAdapters: true}]]};

test('React createElement converts div and span and preserves dynamic components, props and children', () => {
  const react = require('react');
  const native = {View: function View() {}, Text: function Text() {}};
  const source = `
    import R, {createElement as make} from 'react';
    import * as ReactNS from 'react';
    export const div = props => make('div', props, 'first', R.createElement('span', null, 'second'));
    export const dynamic = (getType, ...args) => ReactNS.createElement(getType(), ...args);
    export const shadow = R => R.createElement('div');
    export const local = make => make('span');
  `;
  function evaluate(code, load) {
    const exports = {};
    require('node:vm').compileFunction(code, ['exports', 'require'])(exports, load);
    return exports;
  }
  for (const platform of ['ios', 'android', 'web']) {
    const caller = {name: 'metro', platform};
    const runtime = platform !== 'web' && evaluate(transformFileSync('plugin/runtime.jsx', {caller}).code, id => {
      if (id === 'react-native') return native;
      if (id === 'react-native-svg') return {};
      return require(id);
    });
    const {code} = transformSync(source, {filename: 'demo/create-element.jsx', caller});
    const api = evaluate(code, id => id === '@subiz/babel-plugin-astryx-native/runtime' ? runtime : require(id));
    const view = platform === 'web' ? 'div' : runtime.Div;
    const text = platform === 'web' ? 'span' : runtime.Inline;
    const ref = react.createRef();
    const el = api.div({key: 'one', ref});
    assert.equal(el.type, view);
    assert.equal(el.key, 'one');
    assert.equal(el.props.ref, ref);
    assert.equal(el.props.children[0], 'first');
    assert.equal(el.props.children[1].type, text);
    assert.equal(el.props.children[1].props.children, 'second');
    const Custom = () => null;
    for (const [tag, expected] of [['span', text], ['div', view], [Custom, Custom], [react.Fragment, react.Fragment]]) {
      let calls = 0;
      const element = api.dynamic(() => { calls++; return tag; }, null, 'child');
      assert.equal(calls, 1);
      assert.equal(element.type, expected);
      assert.equal(element.props.children, 'child');
    }
    assert.equal(api.shadow({createElement: tag => tag}), 'div');
    assert.equal(api.local(tag => tag), 'span');
  }
});

test('upstream stacks render token spacing, logical padding, text and scrollable overflow on native', async () => {
  const path = require('node:path');
  const {renderToStaticMarkup} = require('react-dom/server');
  const fixture = `
    import {Stack, HStack, VStack} from '@astryxdesign/core/Stack';
    export const stack = <Stack width={120} padding={2} paddingInlineStart={1}>label</Stack>;
    export const row = <HStack as="span" gap={2} justify="between" align="center"/>;
    export const iconTile = <HStack xstyle={{display: 'grid', placeItems: 'center', width: 24, height: 24}}><Stack width={16} height={16}/></HStack>;
    export const column = <VStack isScrollable gap={1}/>;
  `;
  for (const platform of ['ios', 'android']) {
    const config = {caller: {name: 'metro', platform, supportsStaticESM: true}};
    const entry = transformSync(fixture, {...config, filename: 'demo/SourceDemo.jsx'}).code;
    const build = await require('esbuild').build({
      stdin: {contents: entry, resolveDir: path.resolve('demo')}, bundle: true, write: false,
      format: 'cjs', platform: 'node', external: ['react', 'react-native', 'react-native-svg'],
      plugins: [{name: 'native-source', setup(build) {
        build.onLoad({filter: /[/\\](?:@astryxdesign[/\\]core[/\\]src[/\\].*\.tsx?|plugin[/\\]runtime\.jsx)$/},
          ({path: file}) => ({contents: transformFileSync(file, config).code}));
      }}],
    });
    const hosts = [];
    const host = name => props => { hosts.push({name, ...props}); return props.children; };
    const native = {View: host('View'), Text: host('Text'), ScrollView: host('ScrollView'),
      useColorScheme: () => 'light', StyleSheet: {flatten: value => Object.assign({}, ...[value].flat(Infinity))}};
    const bundled = {exports: {}};
    require('node:vm').compileFunction(build.outputFiles[0].text, ['module', 'require'])(bundled, id => {
      if (id === 'react-native') return native;
      if (id === 'react-native-svg') return {};
      return require(id);
    });
    assert.equal(renderToStaticMarkup(bundled.exports.stack), 'label');
    assert.deepEqual(hosts.map(x => x.name), ['View', 'Text']);
    assert.equal(hosts[0].style.flexDirection, 'column');
    assert.equal(hosts[0].style.width, 120);
    assert.equal(hosts[0].style.paddingInlineStart, 4);
    assert.equal(hosts[0].style.paddingBlockEnd, 8);
    hosts.length = 0;
    renderToStaticMarkup(bundled.exports.row);
    assert.equal(hosts[0].name, 'View');
    assert.equal(hosts[0].style.flexDirection, 'row');
    assert.equal(hosts[0].style.columnGap, 8);
    assert.equal(hosts[0].style.alignItems, 'center');
    assert.equal(hosts[0].style.justifyContent, 'space-between');
    hosts.length = 0;
    renderToStaticMarkup(bundled.exports.iconTile);
    assert.equal(hosts[0].style.alignItems, 'center');
    assert.equal(hosts[0].style.justifyContent, 'center');
    assert.equal(hosts[1].style.width, 16);
    hosts.length = 0;
    renderToStaticMarkup(bundled.exports.column);
    assert.equal(hosts[0].name, 'ScrollView');
    assert.equal(hosts[0].horizontal, false);
    assert.equal(hosts[0].contentContainerStyle.rowGap, 4);
  }
});

test('the demo config transforms standalone SVG on native and preserves it on web', () => {
  const icon = platform => transformFileSync('demo/Plus.jsx', {caller: {name: 'metro', platform}}).code;
  for (const platform of ['ios', 'android']) {
    const native = icon(platform);
    assert.match(native, /@subiz\/babel-plugin-astryx-native\/runtime/);
    assert.doesNotMatch(native, /["'](?:svg|path)["']/);
  }
  const web = icon('web');
  assert.match(web, /["']svg["']/);
  assert.doesNotMatch(web, /@subiz\/babel-plugin-astryx-native/);
});

test('the actual gallery uses the native runtime and retains all eight original props', () => {
  const {code} = transformFileSync('demo/ButtonGallery.jsx', options);
  assert.doesNotMatch(code, /from ['"]@astryxdesign\/core|@stylexjs\/stylex|<svg\b|<path\b/);
  assert.match(code, /from "@subiz\/babel-plugin-astryx-native\/runtime"/);
  assert.match(code, /<VStack/);
  assert.match(code, /<HStack/);
  assert.match(code, /<Text/);
  assert.equal((code.match(/label: '/g) ?? []).length, 8);
});

test('keeps aliases and chooses fresh names for DOM primitives', () => {
  const {code} = transformSync(`import {Button as B} from '@astryxdesign/core/Button';
    const _Div = 42; const node = <div><B label="Lưu"/><span>{_Div}</span></div>;`, options);
  assert.match(code, /Button as B/);
  assert.match(code, /Div as _Div2/);
  assert.match(code, /<_Inline>/);
});

test('ignores unrelated JSX and preserves children of unsupported components', t => {
  const plain = transformSync('const app = <div/>', options).code;
  assert.match(plain, /<div/);
  const warn = t.mock.method(console, 'warn', () => {});
  const {code} = transformSync(`import {Table, Tooltip} from '@astryxdesign/core';
    const table = <Tooltip content="hint"><Table>text</Table></Tooltip>;`, options);
  assert.match(code, /Fallback as Table/);
  assert.match(code, /<Table>text<\/Table>/);
  assert.equal(warn.mock.calls.length, 1);
  assert.match(warn.mock.calls[0].arguments[0], /Table/);
});

test('the shared Playground TSX resolves native controls, mixed Stack imports and the toast hook', () => {
  for (const platform of ['ios', 'android']) {
    const {code} = transformFileSync('demo/ReportScheduler.tsx', {caller: {name: 'metro', platform}});
    assert.doesNotMatch(code, /\.Fallback\b/);
    assert.match(code, /@astryxdesign\/core\/src\/MetadataList\/index\.ts/);
    assert.match(code, /@astryxdesign\/core\/src\/RadioList\/index\.ts/);
    for (const name of ['useToast', 'LayoutContent', 'HStack', 'StackItem', 'DateInput', 'MultiSelector']) {
      assert.ok(code.includes('.' + name), name);
    }
  }
});

test('the default rejects adapters and metadata reads the installed component bodies', () => {
  const strict = {...options, plugins: [require('./index.cjs')], filename: 'demo/example.jsx'};
  assert.throws(() => transformSync("import {Button} from '@astryxdesign/core/Button'; <Button/>", strict),
    /Button is not compiled from Astryx source/);
  const {code} = transformSync("import {MetadataListItem as Item} from '@astryxdesign/core/MetadataList'; <Item/>", strict);
  assert.match(code, /core\/src\/MetadataList\/index\.ts/);
  assert.doesNotMatch(code, /astryx-native\/fields/);
  const path = require('node:path');
  const {sourceEntry} = require('./source.cjs');
  const entry = sourceEntry('MetadataListItem', strict.filename);
  const filename = path.resolve('demo', path.dirname(entry), 'MetadataListItem.tsx');
  const compiled = transformFileSync(filename, {caller: {name: 'metro', platform: 'android'}}).code;
  assert.match(compiled, /\.DefinitionTerm/);
  assert.match(compiled, /\.DefinitionValue/);
  assert.match(compiled, /MetadataListContext/);
  assert.doesNotMatch(compiled, /["'](?:dt|dd)["']/);
});

test('the source demo forbids component replacements in both mobile builds', () => {
  for (const platform of ['android', 'ios']) {
    const filename = require('node:path').resolve('demo/SourceDemo.jsx');
    const config = {filename, caller: {name: 'metro', platform}};
    const {code} = transformFileSync(filename, config);
    assert.match(code, /core\/src\/MetadataList\/index\.ts/);
    assert.doesNotMatch(code, /astryx-native\/(?:runtime|fields|layout)|\.Fallback\b/);
    assert.throws(() => transformSync("import {Switch} from '@astryxdesign/core/Switch'; <Switch/>", config),
      /Switch is not compiled from Astryx source/);
  }
});

test('Astryx Button hides the loading content as a group on native', () => {
  const path = require('node:path');
  const {packageSource} = require('./source.cjs');
  const demo = path.resolve('demo/SourceDemo.jsx');
  const filename = path.resolve(path.dirname(demo), path.dirname(packageSource('./Button', demo)), 'Button.tsx');
  for (const platform of ['android', 'ios', 'web']) {
    const {code} = transformFileSync(filename, {caller: {name: 'metro', platform}});
    for (const rule of ['hiddenContent', 'hiddenContentDelayed']) {
      const opacity = new RegExp('\\b' + rule + ':\\s*\\{[^}]*opacity:\\s*0');
      if (platform === 'web') assert.doesNotMatch(code, opacity);
      else assert.match(code, opacity);
    }
  }
});

test('Astryx Spinner keeps its themed indicator and uses ActivityIndicator by default on native', () => {
  const path = require('node:path');
  const {compileFunction} = require('node:vm');
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const {packageSource} = require('./source.cjs');
  const demo = path.resolve('demo/SourceDemo.jsx');
  const filename = path.resolve(path.dirname(demo), path.dirname(packageSource('./Spinner', demo)), 'Spinner.tsx');
  for (const platform of ['android', 'ios', 'web']) {
    const {code} = transformFileSync(filename, {caller: {name: 'metro', platform}});
    assert.match(code, /ThemeSpinner/);
    if (platform === 'web') {
      assert.doesNotMatch(code, /NativeSpinner/);
      assert.match(code, /["']circle["']/);
    } else {
      assert.match(code, /NativeSpinner/);
      assert.doesNotMatch(code, /["']circle["']/);
    }
  }

  const indicators = [];
  const native = {
    useColorScheme: () => 'light',
    ActivityIndicator: props => { indicators.push(props); return null; },
  };
  const {code} = transformFileSync('plugin/runtime.jsx', {caller: {name: 'metro', platform: 'android'}});
  const runtime = {};
  compileFunction(code, ['exports', 'require'])(runtime, id => {
    if (id === 'react-native') return native;
    if (id === 'react-native-svg') return {};
    return require(id);
  });
  const {Theme, Typography, NativeSpinner} = runtime;
  const render = tokens => renderToStaticMarkup(React.createElement(
    Theme.Provider, {value: {tokens}},
    React.createElement(Typography.Provider, {value: {color: '#ffffff'}},
      React.createElement(NativeSpinner, {frameSize: 14}),
    ),
  ));
  render({'--spinner-color': 'currentColor'});
  render({
    '--spinner-color': 'var(--color-text-secondary)',
    '--color-text-secondary': '#555555',
    '--_spinner-box-size': 'calc(18px + 3px * 2)',
  });
  assert.deepEqual(indicators, [
    {accessible: false, color: '#ffffff', size: 14},
    {accessible: false, color: '#555555', size: 24},
  ]);
});

test('named native icons use the plugin Tabler catalog before falling back to Astryx defaults', () => {
  const path = require('node:path');
  const {compileFunction} = require('node:vm');
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const {packageSource} = require('./source.cjs');
  const demo = path.resolve('demo/SourceDemo.jsx');
  const filename = path.resolve(path.dirname(demo), path.dirname(packageSource('./Icon', demo)), 'globalIconRegistry.tsx');
  const Typography = React.createContext({});
  const bridge = {};
  const tabler = Object.fromEntries([
    'IconAlertCircle', 'IconAlignLeftJustified', 'IconCircleCheck', 'IconConfetti', 'IconFileTypePdf', 'IconHeart', 'IconLayout2',
    'IconMail', 'IconPhoneCall', 'IconRobot', 'IconRocket', 'IconSearch', 'IconWorld',
  ].map(glyph => [glyph, ({color, size}) => React.createElement('svg', {'data-glyph': glyph, color, width: size})]));
  const runtime = transformFileSync('plugin/icons.jsx', {caller: {name: 'metro', platform: 'android'}}).code;
  compileFunction(runtime, ['exports', 'require'])(bridge, id => {
    if (id === './runtime') return {Typography};
    if (id === '@tabler/icons-react-native') return tabler;
    return require(id);
  });
  const render = node => renderToStaticMarkup(React.createElement(
    Typography.Provider, {value: {color: '#123456', fontSize: 20}}, node,
  ));
  const mocks = {
    '@subiz/babel-plugin-astryx-native/icons': bridge,
    './defaultIcons': {defaultIcons: {close: 'default close', search: 'default search'}},
    '../theme/themeRegistry': {},
    '../utils/devWarning': {warnOnce() {}},
    '../utils/sharedForReact': {sharedForReact: (_, _version, create) => create()},
  };

  for (const platform of ['android', 'ios', 'web']) {
    const mobile = platform !== 'web';
    const {code} = transformFileSync(filename, {
      configFile: false, babelrc: false, presets: ['babel-preset-expo'],
      caller: {name: 'metro', platform},
      plugins: mobile ? [[require('./index.cjs'), {astryxSource: true, domHosts: true, transformJSX: true}]] : [],
    });
    const loaded = {};
    compileFunction(code, ['exports', 'require'])(loaded, id => mocks[id] ?? require(id));
    const getIcon = loaded.getIcon;
    assert.equal(getIcon('close'), 'default close');
    assert.equal(getIcon('missing'), undefined);
    assert.equal(getIcon('mail', {icons: {mail: 'theme mail'}}), 'theme mail');

    if (mobile) {
      const mail = render(getIcon('mail'));
      assert.match(mail, /data-glyph="IconMail"/);
      assert.match(mail, /color="#123456"/);
      assert.match(mail, /width="20"/);
      for (const [name, glyph] of Object.entries({
        circleCheck: 'IconCircleCheck', 'circle-alert': 'IconAlertCircle', fileTypePDF: 'IconFileTypePdf',
        layout2: 'IconLayout2', search: 'IconSearch', phoneCall: 'IconPhoneCall', knowledgeWebsite: 'IconWorld',
        heart: 'IconHeart', rocket: 'IconRocket', confetti: 'IconConfetti', robot: 'IconRobot',
        'align-justified': 'IconAlignLeftJustified',
      })) {
        assert.match(render(getIcon(name)), new RegExp('data-glyph="' + glyph + '"'));
      }
      loaded.registerIcons({mail: 'app-wide mail'});
      assert.equal(getIcon('mail'), 'app-wide mail');
    } else {
      assert.equal(getIcon('mail'), undefined);
      assert.equal(getIcon('search'), 'default search');
    }
  }
});

test('Divider uses the installed source in strict and preview builds', () => {
  const path = require('node:path');
  const {sourceEntry} = require('./source.cjs');
  for (const platform of ['ios', 'android']) {
    const caller = {name: 'metro', platform};
    for (const filename of ['demo/SourceDemo.jsx', 'demo/ReportScheduler.tsx']) {
      const {code} = transformSync("import {Divider as Rule} from '@astryxdesign/core/Divider'; export default () => <Rule/>;", {filename, caller});
      assert.match(code, /core\/src\/Divider\/index\.ts/);
      assert.doesNotMatch(code, /astryx-native\/fields/);
    }
    const entry = sourceEntry('Divider', path.resolve('demo/SourceDemo.jsx'));
    const source = path.resolve('demo', path.dirname(entry), 'Divider.tsx');
    const {code} = transformFileSync(source, {caller});
    assert.match(code, /\.Div\b/);
    assert.match(code, /separator/);
    assert.doesNotMatch(code, /["']div["']/);
  }
  for (const tokens of Object.values(require('./neutral.json'))) assert.ok(tokens['--border-width'] > 0);
});

test('the support inbox resolves the installed table, controls and hooks on both mobile platforms', () => {
  for (const platform of ['android', 'ios']) {
    const caller = {name: 'metro', platform};
    const {code} = transformFileSync('demo/SupportInbox.tsx', {caller});
    for (const subpath of ['Table', 'TabList', 'Tokenizer', 'BottomSheet', 'hooks']) {
      assert.ok(code.includes('@astryxdesign/core/src/' + subpath + '/index.ts'));
    }
    assert.match(code, /useSurfaceWidth/);
    assert.doesNotMatch(code, /astryx-native\/(?:layout|fields)|\.Fallback\b/);
    const icon = transformFileSync(require.resolve('@heroicons/react/24/outline/InboxIcon'), {caller}).code;
    assert.match(icon, /createSourceElement/);
  }
});

test('connected accounts compiles upstream controls and renders the mobile chart with native SVG', () => {
  for (const platform of ['android', 'ios']) {
    const caller = {name: 'metro', platform};
    const {code} = transformFileSync('demo/ConnectedAccount.tsx', {caller});
    for (const name of ['Collapsible', 'SegmentedControl', 'Table']) {
      assert.ok(code.includes('@astryxdesign/core/src/' + name + '/index.ts'));
    }
    assert.doesNotMatch(code, /astryx-native\/(?:layout|fields)|\.Fallback\b/);
    const chart = transformFileSync('demo/ChartFrame.native.tsx', {caller}).code;
    assert.match(chart, /react-native-svg/);
    assert.doesNotMatch(chart, /require\(["']recharts["']\)/);
  }
});

test('native layout resolves an inherited calculated inset before using the var fallback', () => {
  const react = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const caller = {name: 'metro', platform: 'android'};
  const {code} = transformFileSync('plugin/runtime.jsx', {caller});
  const runtime = {};
  require('node:vm').compileFunction(code, ['exports', 'require'])(runtime, id => {
    if (id === 'react-native') return {StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'};
    if (id === 'react-native-svg') return {};
    return require(id);
  });
  function Indicator() {
    return runtime.useStyles({bottom: 'var(--offset, -1px)'}).box.bottom;
  }
  const render = tokens => renderToStaticMarkup(react.createElement(runtime.ThemeProvider,
    {tokens: {light: tokens}}, react.createElement(Indicator)));
  assert.equal(render({}), '-1');
  assert.equal(render({'--offset': 'calc(-1 * (var(--space) + var(--border)))', '--space': 4, '--border': 1}), '-5');
});

function nativeModule(file, native, modules = {}) {
  const caller = {name: 'metro', platform: 'android'};
  const {code} = transformFileSync(file, {caller});
  const exports = {};
  require('node:vm').compileFunction(code, ['exports', 'require'])(exports, id =>
    modules[id] ?? (id === 'react-native' ? native : id === 'react-native-svg' ? {} : require(id)));
  return exports;
}

test('native presses, input values and layout reach the caller directly', t => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const captured = new Map();
  const capture = props => { captured.set(props.nativeID, props); return props.children; };
  const viewport = {width: 380, height: 800};
  const native = {View: capture, Text: capture, Pressable: capture, TextInput: capture, I18nManager: {}, Platform: {OS: 'ios'},
    Dimensions: {get: () => viewport}, useWindowDimensions: () => viewport,
    StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'};
  const runtime = nativeModule('plugin/runtime.jsx', native);
  const media = nativeModule('plugin/media.js', native);
  const {createHostElement: host, SourceHost} = nativeModule('plugin/dom.jsx', native, {'./runtime': runtime, './media': media});
  const onLayout = t.mock.fn(), onClick = t.mock.fn(), onChange = t.mock.fn();
  const ref = React.createRef();
  renderToStaticMarkup(host('div', {id: 'page', onLayout, ref},
    host('button', {id: 'row', onClick}, 'Open'),
    host('input', {id: 'choice', type: 'checkbox', checked: false, onChange}),
    host('input', {id: 'subject', onChange, style: {lineHeight: 24}}),
    host('textarea', {id: 'message', style: {lineHeight: 24}}),
    React.createElement(SourceHost, {elementType: 'div', id: 'source', ref})));
  assert.equal(captured.get('page').ref, ref);
  assert.equal(captured.get('source').ref, undefined);
  assert.equal(captured.get('page').onLayout, onLayout);
  const event = {currentTarget: 42, target: 99, stopPropagation: t.mock.fn()};
  captured.get('row').onPress(event);
  const click = onClick.mock.calls[0].arguments[0];
  assert.equal(click.currentTarget, 42);
  assert.equal(click.target, 42);
  captured.get('choice').onPress(event);
  assert.equal(onChange.mock.calls[0].arguments[0].target.checked, true);
  const subjectStyle = Object.assign({}, ...captured.get('subject').style);
  assert.equal(subjectStyle.minHeight, 24);
  assert.equal(subjectStyle.lineHeight, undefined);
  assert.equal(Object.assign({}, ...captured.get('message').style).lineHeight, 24);
  captured.get('subject').onChangeText('Hello');
  assert.equal(onChange.mock.calls[1].arguments[0].target.value, 'Hello');
});

test('media listeners follow native dimensions and release subscriptions', t => {
  let width = 400, resized;
  const remove = t.mock.fn();
  const {nativeWindow} = nativeModule('plugin/media.js', {Dimensions: {
    get: () => ({width, height: 800}),
    addEventListener(type, callback) { resized = callback; return {remove}; },
  }});
  const media = nativeWindow.matchMedia('(min-width: 600px)');
  const listener = t.mock.fn();
  media.addEventListener('change', listener);
  assert.equal(media.matches, false);
  width = 700;
  resized();
  resized();
  assert.equal(listener.mock.callCount(), 1);
  assert.equal(listener.mock.calls[0].arguments[0].matches, true);
  media.removeEventListener('change', listener);
  assert.equal(remove.mock.callCount(), 1);
});
