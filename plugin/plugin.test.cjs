const test = require('node:test');
const assert = require('node:assert/strict');
const {transformSync, transformFileSync} = require('@babel/core');
const options = {configFile: false, babelrc: false, parserOpts: {plugins: ['jsx']}, plugins: [[require('./index.cjs'), {allowAdapters: true}]]};

test('React createElement converts div, span and img and preserves dynamic components, props and children', () => {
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
      if (id === 'react-native-svg' || id === 'expo-image') return {};
      return require(id);
    });
    const {code} = transformSync(source, {filename: 'demo/create-element.jsx', caller});
    const api = evaluate(code, id => id === '@subiz/babel-plugin-astryx-native/runtime' ? runtime : require(id));
    const view = platform === 'web' ? 'div' : runtime.Div;
    const text = platform === 'web' ? 'span' : runtime.Inline;
    const image = platform === 'web' ? 'img' : runtime.NativeImage;
    const ref = react.createRef();
    const el = api.div({key: 'one', ref});
    assert.equal(el.type, view);
    assert.equal(el.key, 'one');
    assert.equal(el.props.ref, ref);
    assert.equal(el.props.children[0], 'first');
    assert.equal(el.props.children[1].type, text);
    assert.equal(el.props.children[1].props.children, 'second');
    const Custom = () => null;
    for (const [tag, expected] of [['span', text], ['div', view], ['img', image], [Custom, Custom], [react.Fragment, react.Fragment]]) {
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
      format: 'cjs', platform: 'node', external: ['react', 'react-native', 'react-native-svg', 'expo-image'],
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
      if (id === 'react-native-svg' || id === 'expo-image') return {};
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

test('the plugin maps Selector imports to the native sheet fields in both app modes', () => {
  const input = `import {Selector as Menu, SelectorOption} from '@astryxdesign/core/Selector';
    import {MultiSelector as List} from '@astryxdesign/core';
    <><Menu/><List/></>;`;
  for (const compilePackageSource of [false, true]) {
    const code = transformSync(compilePackageSource ? input : input.replace(', SelectorOption', ''), {
      ...options, filename: 'demo/example.jsx',
      plugins: [[require('./index.cjs'), {compilePackageSource}]],
    }).code;
    assert.match(code, /import { Selector as Menu } from "@subiz\/babel-plugin-astryx-native\/fields"/);
    assert.match(code, /import { MultiSelector as List } from "@subiz\/babel-plugin-astryx-native\/fields"/);
    if (compilePackageSource) assert.match(code, /import { SelectorOption } from ".*core\/src\/Selector\/index\.ts"/);
  }
});

test('the source demo forbids component replacements in both mobile builds', () => {
  for (const platform of ['android', 'ios']) {
    const filename = require('node:path').resolve('demo/SourceDemo.jsx');
    const config = {filename, caller: {name: 'metro', platform}};
    const {code} = transformFileSync(filename, config);
    assert.match(code, /core\/src\/MetadataList\/index\.ts/);
    assert.doesNotMatch(code, /astryx-native\/(?:runtime|fields|layout)|\.Fallback\b/);
    const compiledSwitch = transformSync("import {Switch} from '@astryxdesign/core/Switch'; <Switch/>", config).code;
    assert.match(compiledSwitch, /core\/src\/Switch\/index\.ts/);
    assert.doesNotMatch(compiledSwitch, /astryx-native\/fields/);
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

test('Astryx Timestamp drops its lazy hover card on native and keeps it on web', () => {
  const path = require('node:path');
  const {packageSource} = require('./source.cjs');
  const demo = path.resolve('demo/SourceDemo.jsx');
  const filename = path.resolve(path.dirname(demo), path.dirname(packageSource('./Timestamp', demo)), 'Timestamp.tsx');
  for (const platform of ['android', 'ios', 'web']) {
    const {code} = transformFileSync(filename, {caller: {name: 'metro', platform}});
    assert.match(code, /LazyTimestampHoverCard/);
    if (platform === 'web') assert.match(code, /import\(['"]\.\/TimestampHoverCard['"]\)/);
    else assert.doesNotMatch(code, /TimestampHoverCard['"]/);
  }
});

test('a pressed host answers Element.matches from its own props', () => {
  const native = {I18nManager: {}, useWindowDimensions: () => ({width: 320, height: 640}),
    useColorScheme: () => 'light', StyleSheet: {flatten: style => style}};
  const runtime = nativeModule('plugin/runtime.jsx', native);
  const {hostMatches} = nativeModule('plugin/dom.jsx', native, {'./runtime': runtime, './media': {}});
  const either = ':disabled, [aria-disabled="true"]';
  assert.equal(hostMatches('button', {}, either), false);
  assert.equal(hostMatches('button', {disabled: true}, either), true);
  assert.equal(hostMatches('div', {disabled: true}, ':disabled'), false);
  assert.equal(hostMatches('button', {'aria-disabled': 'true'}, either), true);
  assert.equal(hostMatches('button', {'aria-disabled': true}, either), true);
  assert.equal(hostMatches('button', {'aria-disabled': 'false'}, either), false);
  assert.equal(hostMatches('button', {role: 'menuitem'}, "button[role='menuitem']"), true);
  assert.equal(hostMatches('button', {role: 'menuitem'}, 'a[role]'), false);
  assert.equal(hostMatches('button', {className: 'x'}, '[class]'), true);
  assert.equal(hostMatches('button', {}, 'div > button, :focus-visible'), false);
});

test('a clickable container runs its onClick and opens its href from a native press', () => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const native = {I18nManager: {}, useWindowDimensions: () => ({width: 320, height: 640}),
    useColorScheme: () => 'light', StyleSheet: {flatten: style => style}, Linking: {openURL: async () => {}}};
  const runtime = nativeModule('plugin/runtime.jsx', native);
  const {useClickableContainer} = nativeModule('plugin/dom.jsx', native, {'./runtime': runtime, './media': {}});
  const visited = [];
  const press = options => {
    let result;
    function Probe() { result = useClickableContainer(options); return null; }
    renderToStaticMarkup(React.createElement(runtime.RelativeLinkHandler.Provider, {value: href => visited.push(href)},
      React.createElement(Probe)));
    let prevented = false;
    result.onClick({get defaultPrevented() { return prevented; }, preventDefault() { prevented = true; }});
    return result;
  };
  const clicks = [];
  const result = press({onClick: () => clicks.push('card'), containerRef: {current: null}});
  assert.deepEqual(clicks, ['card']);
  assert.equal(result.onMouseUp, undefined);
  press({onClick: () => clicks.push('disabled'), disabled: true});
  assert.deepEqual(clicks, ['card']);
  press({href: '/records/8263'});
  press({href: '/blocked', onClick: event => event.preventDefault()});
  press({href: 'javascript:alert(1)'});
  assert.deepEqual(visited, ['/records/8263']);
});

test('Astryx DropdownMenu loads its touch sheet up front on native and opens it in the gorhom sheet', () => {
  const path = require('node:path');
  const {packageSource} = require('./source.cjs');
  const demo = path.resolve('demo/SourceDemo.jsx');
  const dir = path.resolve(path.dirname(demo), path.dirname(packageSource('./DropdownMenu', demo)));
  for (const platform of ['android', 'ios', 'web']) {
    const caller = {name: 'metro', platform};
    const lazy = transformFileSync(path.join(dir, 'lazyMenuBottomSheet.ts'), {caller}).code;
    const sheet = transformFileSync(path.join(dir, 'MenuBottomSheet.tsx'), {caller}).code;
    if (platform === 'web') {
      assert.match(lazy, /import\(['"]\.\/MenuBottomSheet['"]\)/);
      assert.match(lazy, /import\(['"]\.\/MenuBottomSheetActionList['"]\)/);
      assert.doesNotMatch(sheet, /menu-sheet/);
      assert.match(sheet, /BottomSheet\/BottomSheet['"]/);
      continue;
    }
    assert.doesNotMatch(lazy, /import\(/);
    assert.match(lazy, /require\(['"]\.\/MenuBottomSheet['"]\)/);
    assert.match(lazy, /require\(['"]\.\/MenuBottomSheetActionList['"]\)/);
    assert.match(lazy, /\.lazy\)\(/);
    assert.match(sheet, /require\(['"]@subiz\/babel-plugin-astryx-native\/menu-sheet['"]\)/);
    assert.doesNotMatch(sheet, /BottomSheet\/BottomSheet['"]/);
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
    if (id === 'react-native-svg' || id === 'expo-image') return {};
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

test('logical borders become React Native start/end and top/bottom borders', () => {
  const react = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const caller = {name: 'metro', platform: 'android'};
  const {code} = transformFileSync('plugin/runtime.jsx', {caller});
  const runtime = {};
  require('node:vm').compileFunction(code, ['exports', 'require'])(runtime, id => {
    if (id === 'react-native') return {StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'};
    if (id === 'react-native-svg' || id === 'expo-image') return {};
    return require(id);
  });
  let box;
  function Probe({style}) {
    box = runtime.useStyles(style).box;
    return null;
  }
  const render = style => renderToStaticMarkup(react.createElement(runtime.ThemeProvider,
    {tokens: {light: {'--border-width': 1, '--line': '#ccc'}}}, react.createElement(Probe, {style})));
  // Astryx-style timeline rail: a line drawn by the inline start border, dashed for what is still to come.
  render({borderInlineStartWidth: 'var(--border-width)', borderInlineStartStyle: 'dashed',
    borderInlineStartColor: 'var(--line)', borderBlockEndWidth: 2, borderBlockEndColor: 'red'});
  assert.deepEqual(box, {borderStartWidth: 1, borderStyle: 'dashed', borderStartColor: '#ccc',
    borderBottomWidth: 2, borderBottomColor: 'red'});
  render({borderLeftWidth: 1, borderLeftStyle: 'solid', borderLeftColor: 'blue'});
  assert.deepEqual(box, {borderLeftWidth: 1, borderLeftColor: 'blue'});
});

test('native layout resolves an inherited calculated inset before using the var fallback', () => {
  const react = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const caller = {name: 'metro', platform: 'android'};
  const {code} = transformFileSync('plugin/runtime.jsx', {caller});
  const runtime = {};
  require('node:vm').compileFunction(code, ['exports', 'require'])(runtime, id => {
    if (id === 'react-native') return {StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'};
    if (id === 'react-native-svg' || id === 'expo-image') return {};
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
  const mocks = {'react-native': native, 'react-native-svg': {}, 'expo-image': {}, ...modules};
  if (file === 'plugin/dom.jsx') mocks['./controls'] = nativeModule('plugin/controls.jsx', native, {
    './runtime': modules['./runtime'] ?? nativeModule('plugin/runtime.jsx', native),
  });
  require('node:vm').compileFunction(code, ['exports', 'require'])(exports, id => mocks[id] ?? require(id));
  return exports;
}

test('createTheme initializes at import time and applies scoped variable defaults on native', () => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const source = `
    import * as stylex from '@stylexjs/stylex';
    import {createTheme} from '@stylexjs/stylex';
    export const colors = stylex.defineVars({
      '--accent': 'light-dark(rgba(1, 2, 3, 1), #fff)',
      foreground: 'var(--accent)',
    });
    export const defaults = stylex.createTheme(colors, {});
    export const custom = createTheme(colors, {'--accent': '#123'});
  `;
  for (const platform of ['ios', 'android']) {
    const native = {useColorScheme: () => 'light', StyleSheet: {flatten: value => value}};
    const runtime = nativeModule('plugin/runtime.jsx', native);
    const {code} = transformSync(source, {filename: 'demo/Card.jsx', caller: {name: 'metro', platform}});
    const fixture = {};
    require('node:vm').compileFunction(code, ['exports', 'require'])(fixture, id =>
      id === '@subiz/babel-plugin-astryx-native/runtime' ? runtime : require(id));
    function Label({styles}) {
      return runtime.useStyles(runtime.stylex.props(...styles, {color: fixture.colors.foreground}).style).text.color;
    }
    const render = (scheme, ...styles) => renderToStaticMarkup(React.createElement(runtime.ThemeProvider,
      {scheme}, React.createElement(Label, {styles})));
    assert.equal(renderToStaticMarkup(React.createElement(Label, {styles: []})), 'rgba(1, 2, 3, 1)');
    assert.equal(render('dark'), '#fff');
    assert.equal(render('dark', {'--unrelated': '1px'}), '#fff');
    const tokens = {dark: {'--accent': '#456'}};
    assert.equal(renderToStaticMarkup(React.createElement(runtime.ThemeProvider, {scheme: 'dark', tokens},
      React.createElement(Label, {styles: []}))), '#456');
    assert.equal(render('light', fixture.defaults), 'rgba(1, 2, 3, 1)');
    assert.equal(render('dark', fixture.defaults), '#fff');
    assert.equal(render('dark', fixture.defaults, fixture.custom), '#123');
    assert.equal(render('dark', fixture.custom, fixture.defaults), '#fff');
  }
});

test('img JSX renders Expo Image in both native host modes', () => {
  const {renderToStaticMarkup} = require('react-dom/server');
  const fixture = 'export const picture = props => <img {...props}/>';
  const images = [];
  const native = {I18nManager: {}, useWindowDimensions: () => ({width: 320, height: 640}),
    useColorScheme: () => 'light', StyleSheet: {flatten: style => style}};
  const runtime = nativeModule('plugin/runtime.jsx', native, {
    'expo-image': {Image: props => { images.push(props); return null; }},
  });
  const dom = nativeModule('plugin/dom.jsx', native, {'./runtime': runtime, './media': {}});
  for (const filename of ['demo/SourceDemo.jsx', 'demo/Card.jsx']) {
    const config = {filename, caller: {name: 'metro', platform: 'ios'}};
    const {code} = transformSync(fixture, config);
    const exports = {};
    const mocks = {'@subiz/babel-plugin-astryx-native/runtime': runtime, '@subiz/babel-plugin-astryx-native/dom': dom};
    require('node:vm').compileFunction(code, ['exports', 'require'])(exports, id => mocks[id] ?? require(id));
    const props = {src: 'https://example.org/avatar.png', alt: 'Portrait', width: 80, height: '32',
      onError() {}, onLoad() {}, style: {width: '48px', objectFit: 'cover'}};
    renderToStaticMarkup(exports.picture(props));
    const image = images.pop();
    assert.equal(image.source, props.src);
    assert.equal(image.contentFit, 'cover');
    assert.deepEqual(image.style, {width: 48, height: 32});
    assert.equal(image.accessible, true);
    assert.equal(image.accessibilityLabel, 'Portrait');
    assert.equal(image.onError, props.onError);
    assert.equal(image.onLoad, props.onLoad);
    renderToStaticMarkup(exports.picture({src: 12, alt: ''}));
    const decorative = images.pop();
    assert.equal(decorative.source, 12);
    assert.equal(decorative.accessible, false);
    assert.equal(decorative.contentFit, 'fill');
  }
});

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
  const inputHeight = 'max(var(--size-element-lg), calc(var(--text-body-size) * var(--text-body-leading) + 2 * var(--border-width)))';
  renderToStaticMarkup(host('div', {id: 'page', onLayout, ref},
    host('button', {id: 'row', onClick}, 'Open'),
    host('div', {id: 'input-row', style: {height: {
      default: inputHeight,
      '@media (pointer: coarse)': {
        '@supports (-webkit-touch-callout: none)': '40px',
      },
    }}}),
    host('input', {id: 'choice', type: 'checkbox', checked: false, onChange}),
    host('input', {id: 'subject', onChange, style: {lineHeight: 24}}),
    host('textarea', {id: 'message', style: {lineHeight: 24}}),
    React.createElement(SourceHost, {elementType: 'div', id: 'source', ref})));
  assert.equal(captured.get('page').ref, ref);
  assert.equal(captured.get('source').ref, undefined);
  assert.equal(captured.get('page').onLayout, onLayout);
  assert.equal(captured.get('input-row').style.height, 36);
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

test('inline links stay inside the native text flow and forward presses', t => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const captured = new Map();
  const capture = name => props => {
    if (props.nativeID) captured.set(props.nativeID, {name, props});
    return props.children;
  };
  const viewport = {width: 380, height: 800};
  const native = {View: capture('View'), Text: capture('Text'), Pressable: capture('Pressable'),
    I18nManager: {}, Platform: {OS: 'android'}, Dimensions: {get: () => viewport},
    useWindowDimensions: () => viewport, StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'};
  const runtime = nativeModule('plugin/runtime.jsx', native);
  const media = nativeModule('plugin/media.js', native);
  const {createSourceElement: host} = nativeModule('plugin/dom.jsx', native, {'./runtime': runtime, './media': media});
  const onClick = t.mock.fn();
  const navigate = t.mock.fn();
  const style = {display: 'inline', color: '#0066ff'};
  const paragraph = host('div', null,
    host('span', null, 'Read ', host('button', {id: 'terms', className: 'astryx-link custom', style, onClick},
      host('span', null, 'the terms')), ' and ',
    host('a', {id: 'privacy', href: '/privacy', style: {color: '#0066ff'}, onClick}, 'the privacy policy'), ', see ',
    host('a', {id: 'docs', href: '/docs', style: {display: 'inline-flex', color: '#0066ff'}, onClick},
      host('span', null, 'the docs')), '.'),
    host('button', {id: 'standalone', className: 'astryx-link', style, onClick}, 'Learn more'));
  const markup = renderToStaticMarkup(React.createElement(runtime.RelativeLinkHandler.Provider, {value: navigate}, paragraph));
  assert.match(markup, /Read the terms and the privacy policy, see the docs\./);
  for (const id of ['terms', 'privacy', 'docs']) {
    const {name, props} = captured.get(id);
    assert.equal(name, 'Text');
    assert.equal(props.accessibilityRole, 'link');
    assert.equal(props.style.color, '#0066ff');
    props.onPress({currentTarget: id, stopPropagation() {}});
  }
  assert.equal(captured.get('standalone').name, 'Pressable');
  assert.deepEqual(navigate.mock.calls.map(call => call.arguments), [['/privacy'], ['/docs']]);
  assert.deepEqual(onClick.mock.calls.map(({arguments: args}) => args[0].currentTarget), ['terms', 'privacy', 'docs']);
});

test('a percentage height fills a parent sized by its aspect ratio', () => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const captured = new Map();
  const capture = name => props => {
    if (props.nativeID) captured.set(props.nativeID, {name, props});
    return props.children ?? null;
  };
  const viewport = {width: 380, height: 800};
  const native = {View: capture('View'), Text: capture('Text'), Pressable: capture('Pressable'),
    I18nManager: {}, Platform: {OS: 'android'}, Dimensions: {get: () => viewport},
    useWindowDimensions: () => viewport, StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'};
  const runtime = nativeModule('plugin/runtime.jsx', native, {'expo-image': {Image: capture('Image')}});
  const media = nativeModule('plugin/media.js', native);
  const {createSourceElement: host} = nativeModule('plugin/dom.jsx', native, {'./runtime': runtime, './media': media});
  const fill = {display: 'block', width: '100%', height: '100%'};
  renderToStaticMarkup(host('div', {style: {width: 64}},
    host('div', {id: 'square', style: {position: 'relative', width: '100%', aspectRatio: '1'}},
      host('div', {id: 'frame', style: fill}, host('img', {id: 'image', src: 'https://example.org/a.png', alt: 'a', style: fill}))),
    host('div', {id: 'auto'}, host('div', {id: 'content', style: fill}))));
  const style = id => [captured.get(id).props.style].flat(Infinity).filter(Boolean).reduce((a, s) => ({...a, ...s}), {});
  assert.equal(captured.get('image').name, 'Image');
  assert.equal(style('frame').height, '100%');
  assert.equal(style('image').height, '100%');
  assert.equal(style('content').height, undefined);
});

test('a plain inline-flex link in a line joins the text; a token or a link with an icon keeps its box', t => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const captured = new Map();
  const capture = name => props => {
    if (props.nativeID) captured.set(props.nativeID, {name, props});
    return props.children;
  };
  const viewport = {width: 380, height: 800};
  const native = {View: capture('View'), Text: capture('Text'), Pressable: capture('Pressable'),
    I18nManager: {}, Platform: {OS: 'ios'}, Dimensions: {get: () => viewport},
    useWindowDimensions: () => viewport, StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'};
  const runtime = nativeModule('plugin/runtime.jsx', native);
  const media = nativeModule('plugin/media.js', native);
  const {createSourceElement: host} = nativeModule('plugin/dom.jsx', native, {'./runtime': runtime, './media': media});
  const onClick = t.mock.fn();
  // Astryx Link as a button: inline-flex, its chrome reset, one label.
  const link = {display: 'inline-flex', alignItems: 'center', backgroundColor: 'transparent', borderStyle: 'none',
    padding: 0, color: '#666'};
  const token = {display: 'inline-flex', paddingInline: 6, backgroundColor: '#eee', borderRadius: 4};
  const line = host('span', null, 'Kiều Thanh · hôm qua · ',
    host('button', {id: 'edit', className: 'astryx-link', style: link, onClick}, host('span', null, 'Chỉnh sửa')),
    ' · ',
    host('button', {id: 'token', style: token, onClick}, host('span', null, 'Sale_trial')),
    ' · ',
    host('button', {id: 'external', className: 'astryx-link', style: link, onClick},
      host('span', null, 'Docs'), host('svg', {id: 'icon', width: 12, height: 12})));
  renderToStaticMarkup(line);
  const edit = captured.get('edit');
  assert.equal(edit.name, 'Text');
  assert.equal(edit.props.accessibilityRole, 'link');
  edit.props.onPress({currentTarget: 'edit', stopPropagation() {}});
  assert.equal(onClick.mock.callCount(), 1);
  assert.notEqual(captured.get('token').name, 'Text');
  assert.notEqual(captured.get('external').name, 'Text');
});

test('display: contents draws no box, so a wrapped run stays in its line of text', () => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const captured = new Map();
  const capture = name => props => {
    if (props.nativeID) captured.set(props.nativeID, {name, props});
    return props.children;
  };
  const viewport = {width: 380, height: 800};
  const native = {View: capture('View'), Text: capture('Text'), Pressable: capture('Pressable'),
    I18nManager: {}, Platform: {OS: 'ios'}, Dimensions: {get: () => viewport},
    useWindowDimensions: () => viewport, StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'};
  const runtime = nativeModule('plugin/runtime.jsx', native);
  const media = nativeModule('plugin/media.js', native);
  const {createSourceElement: host} = nativeModule('plugin/dom.jsx', native, {'./runtime': runtime, './media': media});
  // Astryx Tooltip around a Text: <div style="display: contents"><span>…</span></div>, in a line of text.
  const markup = renderToStaticMarkup(host('span', {id: 'line', style: {color: '#666'}}, 'bởi Kiều Thanh · ',
    host('div', {id: 'tooltip', style: {display: 'contents'}}, host('span', {id: 'stay'}, '8 ngày 1 giờ'))));
  assert.match(markup, /bởi Kiều Thanh · 8 ngày 1 giờ/);
  assert.equal(captured.has('tooltip'), false);
  assert.equal(captured.get('stay').name, 'Text');
  assert.equal(captured.get('line').name, 'Text');
});

test('iOS text areas center their text on the line and take the theme typeface for a CSS font stack', () => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const fields = [];
  const viewport = {width: 380, height: 800};
  const native = {View: props => props.children ?? null, Text: props => props.children ?? null,
    TextInput: props => { fields.push(props); return null; }, Pressable: props => props.children ?? null,
    I18nManager: {}, Platform: {OS: 'ios'}, Dimensions: {get: () => viewport},
    useWindowDimensions: () => viewport, StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'};
  const runtime = nativeModule('plugin/runtime.jsx', native);
  const media = nativeModule('plugin/media.js', native);
  const {createSourceElement: host} = nativeModule('plugin/dom.jsx', native, {'./runtime': runtime, './media': media});
  const fonts = {400: 'AstryxInter-400', 600: 'AstryxInter-600'};
  renderToStaticMarkup(React.createElement(runtime.ThemeProvider, {tokens: {light: {}}, fonts},
    host('textarea', {placeholder: 'Thêm bình luận', rows: 1, style: {paddingBlock: 4, fontSize: 16, lineHeight: 24,
      fontFamily: 'Inter, Arial, "Noto Sans", sans-serif'}})));
  const [box, text] = fields[0].style;
  // (24 − 16 × 1.21) / 2 ≈ 2.32 moves from the top padding to the bottom one.
  assert.ok(Math.abs(box.paddingTop - 1.68) < 0.01);
  assert.ok(Math.abs(box.paddingBottom - 6.32) < 0.01);
  assert.equal(text.fontFamily, 'AstryxInter-400');
  assert.equal(runtime.fontStyle({fontFamily: 'ui-monospace, Menlo, monospace'}, fonts).fontFamily, 'ui-monospace, Menlo, monospace');
});

test('clamped text keeps its line count on native, also inside an inline slot', () => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const captured = new Map();
  const capture = name => props => {
    if (props.nativeID) captured.set(props.nativeID, {name, props});
    return props.children;
  };
  const viewport = {width: 380, height: 800};
  const native = {View: capture('View'), Text: capture('Text'), Pressable: capture('Pressable'),
    I18nManager: {}, Platform: {OS: 'ios'}, Dimensions: {get: () => viewport},
    useWindowDimensions: () => viewport, StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'};
  const runtime = nativeModule('plugin/runtime.jsx', native);
  const media = nativeModule('plugin/media.js', native);
  const {createSourceElement: host} = nativeModule('plugin/dom.jsx', native, {'./runtime': runtime, './media': media});
  const single = {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'};
  const multi = {display: '-webkit-box', overflow: 'hidden', WebkitBoxOrient: 'vertical', WebkitLineClamp: 3};
  const Clamp = React.createContext(false);
  renderToStaticMarkup(host('div', null,
    // An Item label slot around a caller's Text with maxLines={1}.
    host('span', {id: 'slot'}, host('span', {id: 'title', style: single}, 'A long task title')),
    host('span', {id: 'clamped', style: multi}, 'Three lines at most'),
    // Mixed inline content stays one text flow.
    host('span', {id: 'flow'}, 'Read ', host('b', {id: 'bold'}, 'this'), '.'),
    // Text behind a context provider (Astryx Text's clamp context) is still the span's own text.
    host('span', {id: 'provided'}, React.createElement(Clamp, {value: true}, '20/12'))));
  assert.equal(captured.get('slot').name, 'View');
  assert.equal(captured.get('title').name, 'Text');
  assert.equal(captured.get('title').props.numberOfLines, 1);
  assert.equal(captured.get('clamped').props.numberOfLines, 3);
  assert.equal(captured.get('flow').name, 'Text');
  assert.equal(captured.get('bold').name, 'Text');
  assert.equal(captured.get('bold').props.numberOfLines, undefined);
  assert.equal(captured.get('provided').name, 'Text');
});

// surfaces.jsx with React Native, the safe area and @gorhom/bottom-sheet stubbed; `captured` holds the last props
// of each stub by name.
function surfacesModule(os = 'ios') {
  const React = require('react');
  const captured = {};
  const stub = name => props => {
    captured[name] = props;
    return React.createElement(React.Fragment, null, props.children);
  };
  const native = {AccessibilityInfo: {}, Modal: stub('Modal'), Platform: {OS: os}, Pressable: stub('Pressable'),
    SafeAreaView: stub('SafeAreaView'), ScrollView: stub('ScrollView'), View: stub('View'),
    useWindowDimensions: () => ({width: 390, height: 800})};
  const gorhom = {__esModule: true, default: stub('Sheet'), BottomSheetBackdrop: stub('Backdrop'),
    BottomSheetScrollView: stub('SheetScroll')};
  const module = nativeModule('plugin/surfaces.jsx', native, {
    './runtime': {useTheme: () => ({tokens: {'--color-background-surface': '#fff', '--radius-container': 16,
      '--spacing-4': 16, '--color-border': '#ddd'}})},
    './layout': {ToastProvider: () => null, useToast: () => null},
    '@gorhom/bottom-sheet': gorhom,
    'react-native-gesture-handler': {GestureHandlerRootView: stub('GestureRoot')},
    'react-native-screens': {FullWindowOverlay: stub('Overlay')},
    'react-native-safe-area-context': {useSafeAreaInsets: () => ({top: 47, bottom: 34, left: 0, right: 0})},
    './sheet-scale': nativeModule('plugin/sheet-scale.jsx', native),
  });
  return {module, captured};
}

test('Astryx BottomSheet opens as a gorhom sheet over the whole screen on native', () => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const {module: {BottomSheet}, captured} = surfacesModule();
  const onOpenChange = () => {};
  assert.equal(renderToStaticMarkup(React.createElement(BottomSheet, {isOpen: false, onOpenChange, label: 'Menu'}, 'x')), '');
  const markup = renderToStaticMarkup(React.createElement(BottomSheet,
    {isOpen: true, onOpenChange, label: 'Menu', height: 'hug'}, 'Cần làm'));
  assert.match(markup, /Cần làm/);
  // iOS: a window overlay that takes touches only where the sheet draws (a Modal would take them all).
  assert.equal(captured.Modal, undefined);
  assert.equal(captured.Overlay.unstable_accessibilityContainerViewIsModal, true);
  assert.equal(captured.GestureRoot.pointerEvents, 'box-none');
  assert.equal(typeof captured.Sheet.onAnimate, 'function');
  assert.equal(captured.Sheet.enablePanDownToClose, true);
  assert.equal(captured.Sheet.enableDynamicSizing, true);
  assert.equal(captured.Sheet.maxDynamicContentSize, 720);
  assert.equal(captured.Sheet.backgroundStyle.borderTopLeftRadius, 16);
  assert.equal(typeof captured.Sheet.backdropComponent, 'function');
  assert.deepEqual(captured.SheetScroll.contentContainerStyle, {paddingHorizontal: 16, paddingTop: 16, paddingBottom: 50});
  assert.equal(captured.SheetScroll.accessibilityLabel, 'Menu');
  // A required sheet cannot be dragged away; a tall one rests at 90% of the screen; padding 0 keeps the home inset.
  renderToStaticMarkup(React.createElement(BottomSheet,
    {isOpen: true, onOpenChange, label: 'Form', purpose: 'required', height: 'tall', padding: 0, hasScrim: false}, 'x'));
  assert.equal(captured.Sheet.enablePanDownToClose, false);
  assert.equal(captured.Sheet.enableDynamicSizing, false);
  assert.deepEqual(captured.Sheet.snapPoints, ['90%']);
  assert.equal(captured.Sheet.backdropComponent, null);
  assert.deepEqual(captured.SheetScroll.contentContainerStyle, {paddingHorizontal: 0, paddingTop: 0, paddingBottom: 34});
});

test('Android keeps the bottom sheet in a Modal', () => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const {module: {BottomSheet}, captured} = surfacesModule('android');
  renderToStaticMarkup(React.createElement(BottomSheet, {isOpen: true, onOpenChange: () => {}, label: 'Menu'}, 'x'));
  assert.equal(captured.Overlay, undefined);
  assert.equal(captured.Modal.animationType, 'none');
  assert.equal(captured.Modal.visible, true);
});

test('icons inside a mobile sheet take one size up', () => {
  const path = require('node:path');
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const {packageSource} = require('./source.cjs');
  const filename = path.resolve('demo', path.dirname(packageSource('./Icon', path.resolve('demo/App.jsx'))), 'Icon.tsx');
  const {code} = transformSync("import {useIconSize} from './IconDefaultSizeContext';\nexport function size(p) { return useIconSize(p); }", {
    configFile: false, babelrc: false, filename,
    plugins: [[require('./index.cjs'), {astryxSource: true, domHosts: true, transformJSX: true}]],
  });
  assert.match(code, /from ['"]@subiz\/babel-plugin-astryx-native\/surfaces['"]/);
  assert.match(code, /_useSheetIconSize\(useIconSize\(p\)\)/);
  const {SheetIconScale, useSheetIconSize} = nativeModule('plugin/sheet-scale.jsx', {});
  const sizes = [];
  const Probe = ({size}) => (sizes.push(useSheetIconSize(size)), null);
  renderToStaticMarkup(React.createElement(React.Fragment, null,
    React.createElement(Probe, {size: 'sm'}),
    React.createElement(SheetIconScale, null,
      React.createElement(Probe, {size: 'xsm'}), React.createElement(Probe, {size: 'sm'}),
      React.createElement(Probe, {size: 'md'}), React.createElement(Probe, {size: 'lg'}))));
  assert.deepEqual(sizes, ['sm', 'sm', 'md', 'lg', 'lg']);
});

test('a menu row picked in the sheet acts once the sheet is gone', () => {
  const path = require('node:path');
  const {packageSource} = require('./source.cjs');
  const filename = path.resolve('demo', path.dirname(packageSource('./DropdownMenu', path.resolve('demo/App.jsx'))),
    'MenuBottomSheetActionList.tsx');
  const {code} = transformSync('export function f(onSelect, item, event) { onSelect({...item, onClick: undefined}, event); onSelect(item, event); }', {
    configFile: false, babelrc: false, filename,
    plugins: [[require('./index.cjs'), {astryxSource: true, domHosts: true, transformJSX: true}]],
  });
  assert.match(code, /from ['"]@subiz\/babel-plugin-astryx-native\/surfaces['"]/);
  assert.match(code, /onSelect\(_afterSheetsItem\(item\), event\)/);
  const {module: {afterSheets, afterSheetsItem}} = surfacesModule();
  const ran = [];
  // No sheet on screen: at once. A row that keeps the sheet open, or has no action, is left as it is.
  afterSheets(() => ran.push('now'));
  afterSheetsItem({onClick: event => ran.push(event)}).onClick('row');
  const keepOpen = {hasCloseOnSelect: false, onClick: () => {}};
  assert.equal(afterSheetsItem(keepOpen), keepOpen);
  assert.deepEqual(afterSheetsItem({id: 'x'}), {id: 'x'});
  assert.deepEqual(ran, ['now', 'row']);
});

test('tooltips on native are their trigger alone', () => {
  const path = require('node:path');
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const {packageSource} = require('./source.cjs');
  const filename = path.resolve('demo', path.dirname(packageSource('./Tooltip', path.resolve('demo/App.jsx'))), 'index.ts');
  const {code} = transformSync("export {Tooltip} from './Tooltip';", {
    configFile: false, babelrc: false, filename,
    plugins: [[require('./index.cjs'), {astryxSource: true, domHosts: true, transformJSX: true}]],
  });
  assert.match(code, /export \{\s*Tooltip\s*\} from ['"]@subiz\/babel-plugin-astryx-native\/surfaces['"]/);
  // surfaces.jsx re-exports runtime.jsx's Tooltip.
  assert.match(require('node:fs').readFileSync('plugin/surfaces.jsx', 'utf8'), /export \{Tooltip\} from '\.\/runtime'/);
  const {Tooltip} = nativeModule('plugin/runtime.jsx', {StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'});
  assert.equal(renderToStaticMarkup(React.createElement(Tooltip, {content: 'Vào lúc 9:00'}, 'Trigger')), 'Trigger');
  assert.equal(renderToStaticMarkup(React.createElement(Tooltip, {content: 'Sibling', anchorRef: {current: null}})), '');
});

test('anchored presentations open as the Astryx bottom sheet on native', () => {
  const path = require('node:path');
  const {packageSource} = require('./source.cjs');
  const filename = path.resolve('demo', path.dirname(packageSource('./DropdownMenu', path.resolve('demo/App.jsx'))), 'DropdownMenu.tsx');
  const {code} = transformSync("import {useAdaptivePresentation} from '../hooks/useAdaptivePresentation';", {
    configFile: false, babelrc: false, filename,
    plugins: [[require('./index.cjs'), {astryxSource: true, domHosts: true, transformJSX: true}]],
  });
  assert.match(code, /from ['"]@subiz\/babel-plugin-astryx-native\/surfaces['"]/);
  // The sheet itself loads from the main bundle, not a split chunk.
  const lazy = transformSync("const loadSheet = async () => import('./MenuBottomSheet');", {
    configFile: false, babelrc: false, filename,
    plugins: [[require('./index.cjs'), {astryxSource: true, domHosts: true, transformJSX: true}]],
  }).code;
  assert.match(lazy, /Promise\.resolve\(\)\.then\(\(\) => require\(['"]\.\/MenuBottomSheet['"]\)\)/);
  assert.doesNotMatch(lazy, /import\(/);
  const {useAdaptivePresentation} = surfacesModule().module;
  assert.equal(useAdaptivePresentation('popover'), 'bottom-sheet');
  assert.equal(useAdaptivePresentation('adaptive'), 'bottom-sheet');
  assert.equal(useAdaptivePresentation('bottom-sheet'), 'bottom-sheet');
});

test('pressed hosts answer simple selector tests from their props', t => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const captured = new Map();
  const capture = name => props => {
    if (props.nativeID) captured.set(props.nativeID, {name, props});
    return props.children;
  };
  const viewport = {width: 380, height: 800};
  const native = {View: capture('View'), Text: capture('Text'), Pressable: capture('Pressable'),
    I18nManager: {}, Platform: {OS: 'ios'}, Dimensions: {get: () => viewport},
    useWindowDimensions: () => viewport, StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'};
  const runtime = nativeModule('plugin/runtime.jsx', native);
  const media = nativeModule('plugin/media.js', native);
  const {createSourceElement: host} = nativeModule('plugin/dom.jsx', native, {'./runtime': runtime, './media': media});
  const answers = [];
  const onClick = event => answers.push([
    event.currentTarget.matches(':disabled, [aria-disabled="true"]'),
    event.currentTarget.matches('[aria-haspopup="menu"]'),
    event.currentTarget.measure(),
    // Item's row click: the pressed host contains itself, is a button, and has no parent.
    event.currentTarget.contains(event.target),
    event.target.closest('button, a, input') === event.target,
    event.target.closest('li'),
    event.target.parentElement,
  ]);
  renderToStaticMarkup(host('div', null,
    host('button', {id: 'trigger', 'aria-haspopup': 'menu', onClick}, 'Status')));
  const node = {measure() { return this === node ? 'native' : 'detached'; }};
  captured.get('trigger').props.onPress({currentTarget: node, stopPropagation() {}});
  assert.deepEqual(answers, [[false, true, 'native', true, true, null, null]]);
});

test('text fields report focus and blur to the upstream field', () => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const captured = new Map();
  const capture = name => props => {
    if (props.nativeID) captured.set(props.nativeID, {name, props});
    return props.children ?? null;
  };
  const viewport = {width: 380, height: 800};
  const native = {View: capture('View'), Text: capture('Text'), Pressable: capture('Pressable'),
    TextInput: capture('TextInput'), I18nManager: {}, Platform: {OS: 'ios'}, Dimensions: {get: () => viewport},
    useWindowDimensions: () => viewport, StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'};
  const runtime = nativeModule('plugin/runtime.jsx', native);
  const media = nativeModule('plugin/media.js', native);
  const {createSourceElement: host} = nativeModule('plugin/dom.jsx', native, {'./runtime': runtime, './media': media});
  const seen = [];
  renderToStaticMarkup(host('div', null, host('textarea', {id: 'comment', value: '',
    onFocus: event => seen.push(['focus', event.target.matches('textarea'), event.relatedTarget]),
    onBlur: event => seen.push(['blur', event.currentTarget === event.target])})));
  const field = captured.get('comment');
  assert.equal(field.name, 'TextInput');
  const node = {};
  field.props.onFocus({type: 'focus', currentTarget: node});
  field.props.onBlur({type: 'blur', currentTarget: node});
  assert.deepEqual(seen, [['focus', true, null], ['blur', true]]);
});

test('native anchors dispatch relative hrefs to the app and absolute URLs to Linking', t => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const openURL = t.mock.fn(async () => {});
  const navigate = t.mock.fn();
  let onPress;
  const viewport = {width: 380, height: 800};
  const native = {I18nManager: {}, Platform: {OS: 'ios'}, Linking: {openURL},
    Pressable: props => { onPress = props.onPress; return null; },
    useWindowDimensions: () => viewport, StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'};
  const runtime = nativeModule('plugin/runtime.jsx', native);
  const media = nativeModule('plugin/media.js', native);
  const {createHostElement: host} = nativeModule('plugin/dom.jsx', native, {'./runtime': runtime, './media': media});
  function press(href, props, handler = navigate) {
    const link = host('a', {href, ...props}, 'Read');
    renderToStaticMarkup(handler ? React.createElement(runtime.RelativeLinkHandler.Provider, {value: handler}, link) : link);
    onPress({stopPropagation() {}, preventDefault() { this.defaultPrevented = true; }});
  }
  const relative = ['/docs', '../help', '?page=2', '#terms', '//example.org/path'];
  for (const href of relative) press(href);
  const absolute = ['https://example.org/docs', 'mailto:help@example.org', 'demo+app://docs'];
  for (const href of absolute) press(href);
  for (const href of ['/docs', absolute[0]]) {
    press(href, {onClick: event => event.preventDefault()});
    press(href, {'aria-disabled': true});
  }
  const warning = t.mock.method(console, 'warn', () => {});
  press('/docs', {}, null);
  assert.match(warning.mock.calls[0].arguments[0], /RelativeLinkHandler/);
  assert.deepEqual(navigate.mock.calls.map(call => call.arguments[0]), relative);
  assert.deepEqual(openURL.mock.calls.map(call => call.arguments[0]), absolute);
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

test('Switch keeps upstream behavior and replaces only its browser control on mobile', () => {
  const filename = 'node_modules/@astryxdesign/core/src/Switch/Switch.tsx';
  for (const platform of ['ios', 'android', 'web']) {
    const {code} = transformFileSync(filename, {caller: {name: 'metro', platform}});
    assert.match(code, /useOptimistic/);
    assert.match(code, /changeAction/);
    assert.match(code, /defaultPrevented/);
    assert.match(code, /FieldLabel/);
    assert.match(code, /FieldStatus/);
    if (platform === 'web') {
      assert.doesNotMatch(code, /astryx-native\/controls/);
      assert.match(code, /["']input["']/);
    } else {
      assert.match(code, /astryx-native\/controls/);
      assert.match(code, /SwitchInput/);
      assert.match(code, /ChoiceField/);
      assert.doesNotMatch(code, /elementType:\s*["']input["']/);
    }
  }
  for (const source of ['@astryxdesign/core', '@astryxdesign/core/Switch']) {
    for (const allowAdapters of [false, true]) {
      const {code} = transformSync(`import {Switch as Toggle} from '${source}'; <Toggle/>;`, {
        ...options, filename: 'demo/SourceDemo.jsx',
        plugins: [[require('./index.cjs'), {allowAdapters}]],
      });
      assert.match(code, /core\/src\/Switch\/index\.ts/);
      assert.doesNotMatch(code, /astryx-native\/fields/);
    }
  }
});

test('native Switch and its labels share cancellable events, accessibility and busy guards', t => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  const switches = [], presses = [];
  const native = {I18nManager: {}, Platform: {OS: 'ios'},
    Dimensions: {get: () => ({width: 320, height: 640})},
    useWindowDimensions: () => ({width: 320, height: 640}),
    useColorScheme: () => 'light', StyleSheet: {flatten: style => style},
    View: props => props.children, Text: props => props.children,
    Switch: props => {switches.push(props); return null;},
    Pressable: props => {presses.push(props); return props.children;},
  };
  const runtime = nativeModule('plugin/runtime.jsx', native);
  const controls = nativeModule('plugin/controls.jsx', native, {'./runtime': runtime});
  const media = nativeModule('plugin/media.js', native);
  // Use the same scope in both modules, as Metro does.
  const {code} = transformFileSync('plugin/dom.jsx', {caller: {name: 'metro', platform: 'ios'}});
  const dom = {};
  const mocks = {'react-native': native, 'react-native-svg': {}, './runtime': runtime, './media': media, './controls': controls};
  require('node:vm').compileFunction(code, ['exports', 'require'])(dom, id => mocks[id] ?? require(id));
  const onChange = t.mock.fn(event => event.preventDefault());
  const onFocus = t.mock.fn(), onBlur = t.mock.fn();
  const props = {id: 'setting', name: 'notifications', checked: false, label: 'Notifications',
    description: 'Receive updates', descriptionID: 'description', onChange, onFocus, onBlur,
    status: {type: 'error', message: 'Choose a setting'}, size: 'sm'};
  const render = extra => {
    switches.length = 0; presses.length = 0;
    const control = React.createElement(controls.SwitchInput, {...props, ...extra});
    return renderToStaticMarkup(React.createElement(controls.ChoiceField, {control}, control,
      dom.createSourceElement('label', {htmlFor: props.id}, 'Notifications'),
      dom.createSourceElement('span', {id: 'description'}, 'Receive updates'),
      dom.createSourceElement('span', {id: 'status'}, 'Choose a setting')));
  };
  assert.equal(render(), 'NotificationsReceive updatesChoose a setting');
  const input = switches[0];
  assert.equal(input.accessibilityRole, 'switch');
  assert.equal(input.accessibilityLabel, 'Notifications');
  assert.equal(input.accessibilityHint, 'Receive updates. Choose a setting');
  assert.equal(input.onFocus, onFocus);
  assert.equal(input.onBlur, onBlur);
  assert.deepEqual(input.style, {opacity: 1, transform: [{scale: 0.8}]});
  const nativeEvent = {nativeEvent: {value: true}, preventDefault: t.mock.fn(), stopPropagation: t.mock.fn()};
  input.onChange(nativeEvent);
  const event = onChange.mock.calls[0].arguments[0];
  assert.deepEqual(event.target, {id: 'setting', name: 'notifications', type: 'checkbox', checked: true, value: 'on'});
  assert.equal(event.currentTarget, event.target);
  assert.equal(event.defaultPrevented, true);
  assert.equal(event.isDefaultPrevented(), true);
  assert.equal(nativeEvent.preventDefault.mock.calls.length, 1);
  // Only the label and description forward activation; status is not clickable.
  assert.equal(presses.length, 2);
  for (const label of presses) {
    assert.equal(label.accessible, false);
    assert.equal(label.importantForAccessibility, 'no-hide-descendants');
    assert.equal(label.focusable, false);
    label.onPress(nativeEvent);
  }
  assert.equal(onChange.mock.calls.length, 3);
  for (const extra of [
    {isDisabled: true, 'aria-disabled': 'true', disabledMessage: 'Managed by admin'},
    {'aria-busy': true},
  ]) {
    render(extra);
    assert.equal(switches[0].disabled, true);
    switches[0].onChange(nativeEvent);
    for (const label of presses) label.onPress(nativeEvent);
    assert.equal(onChange.mock.calls.length, 3);
    if (extra.isDisabled) assert.match(switches[0].accessibilityHint, /Managed by admin/);
    else assert.equal(switches[0].accessibilityState.busy, true);
  }
  render({checked: true, 'aria-labelledby': 'external-label'});
  assert.equal(switches[0].value, true);
  assert.equal(switches[0].accessibilityLabelledBy, 'external-label');
  switches[0].onChange(nativeEvent);
  assert.equal(onChange.mock.calls.length, 3, 'unchanged native values do not emit changes');
});

test('a vertical scroll view keeps its end in view when it shrinks near the end, and the reader\'s place elsewhere', () => {
  const React = require('react');
  const {renderToStaticMarkup} = require('react-dom/server');
  let scroll = null;
  const scrolled = [];
  const layouts = [];
  const pass = props => props.children;
  const viewport = {width: 380, height: 800};
  const native = {View: pass, Text: pass, Pressable: pass,
    ScrollView: ({ref, ...props}) => {
      if (ref) ref.current = {scrollToEnd: options => scrolled.push(options)};
      scroll = props;
      return props.children;
    },
    I18nManager: {}, Platform: {OS: 'ios'}, Dimensions: {get: () => viewport},
    useWindowDimensions: () => viewport, StyleSheet: {flatten: style => style}, useColorScheme: () => 'light'};
  const runtime = nativeModule('plugin/runtime.jsx', native);
  const media = nativeModule('plugin/media.js', native);
  const {createSourceElement: host} = nativeModule('plugin/dom.jsx', native, {'./runtime': runtime, './media': media});
  // Astryx LayoutContent: a div that scrolls on the block axis; the caller's onLayout still runs.
  renderToStaticMarkup(host('div', {style: {overflowY: 'auto'}, onLayout: event => layouts.push(event)}, 'x'));
  const layout = height => scroll.onLayout({nativeEvent: {layout: {height}}});
  const scrollTo = y => scroll.onScroll({nativeEvent: {contentOffset: {y}}});
  scroll.onContentSizeChange(380, 1300);
  layout(700);
  // At the end (1300 - 600 - 700 = 0): the composer opens and the keyboard rises, the end stays in view.
  scrollTo(600);
  layout(600);
  assert.deepEqual(scrolled, [{animated: false}]);
  // Near the end (1300 - 650 - 600 = 50 ≤ 96): still kept.
  scrollTo(650);
  layout(300);
  assert.equal(scrolled.length, 2);
  // Far from the end, or growing back: the offset is kept.
  layout(600);
  scrollTo(0);
  layout(300);
  assert.equal(scrolled.length, 2);
  assert.equal(layouts.length, 5);
});
