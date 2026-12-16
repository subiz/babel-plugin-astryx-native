const fs = require('node:fs');
const path = require('node:path');

const sourceComponents = new Map([
  ['Stack', 'Stack'], ['HStack', 'HStack'], ['VStack', 'VStack'],
  ['RadioList', 'RadioList'], ['RadioListItem', 'RadioList'],
  ['Switch', 'Switch'],
  ['Divider', 'Divider'], ['MetadataList', 'MetadataList'], ['MetadataListItem', 'MetadataList'],
]);

// Resolve from the importing app, including when several Astryx versions are installed.
function sourceEntry(component, filename = path.join(process.cwd(), 'index.js')) {
  return packageSource('./' + sourceComponents.get(component), filename);
}

function packageSource(subpath, filename) {
  const entry = require.resolve('@astryxdesign/core/' + subpath.slice(2), {paths: [path.dirname(filename)]});
  let dir = path.dirname(entry);
  while (dir !== path.dirname(dir)) {
    const manifest = path.join(dir, 'package.json');
    if (fs.existsSync(manifest)) {
      const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
      if (pkg.name === '@astryxdesign/core') {
        const target = pkg.exports?.[subpath]?.source;
        if (!target) throw Error('Astryx ' + pkg.version + ' has no source export for ' + subpath);
        const relative = path.relative(path.dirname(filename), path.resolve(dir, target)).split(path.sep).join('/');
        return relative.startsWith('.') ? relative : './' + relative;
      }
    }
    dir = path.dirname(dir);
  }
  throw Error('Cannot locate the Astryx source for ' + entry);
}

// Follow the installed barrel's actual re-export. This avoids loading unrelated
// browser helpers and keeps changes to the exported binding visible on upgrades.
function singleReexport(importPath, filename, babel) {
  const {source, specifiers} = importPath.node;
  if (source.value !== '../utils' || specifiers.length !== 1 || !specifiers[0].imported) return;
  const directory = path.resolve(path.dirname(filename), source.value);
  const barrel = path.join(directory, 'index.ts');
  if (!fs.existsSync(barrel)) return;
  const ast = babel.parseSync(fs.readFileSync(barrel, 'utf8'), {
    filename: barrel, babelrc: false, configFile: false, parserOpts: {plugins: ['typescript']},
  });
  for (const statement of ast.program.body) {
    if (statement.type !== 'ExportNamedDeclaration' || !statement.source) continue;
    const binding = statement.specifiers.find(item => item.exported.name === specifiers[0].imported.name);
    if (binding?.local?.name && statement.source.value.startsWith('.')) {
      source.value = path.posix.join(source.value, statement.source.value);
      specifiers[0].imported.name = binding.local.name;
      return;
    }
  }
}

// These browser surfaces own a top-layer window or a second React root.
// Keep the calling component's state machine and present its content on mobile.
const nativeSurfaces = new Map([
  ['hooks/useClickableContainer', ['useClickableContainer', 'useClickableContainerProxy']],
  ['theme/useTheme', ['useTheme', 'useThemeName']],
  ['BottomSheet/BottomSheet', 'BottomSheet'],
  ['Dialog/Dialog', 'Dialog'],
  ['Drawer/Drawer', 'Drawer'],
  ['Layer/LayerProvider', 'LayerProvider'],
  ['Toast/useToast', 'useToast'],
  ['hooks/useAnnounce', 'useAnnounce'],
  ['hooks/useAnnounceRenderedText', 'useAnnounceRenderedText'],
  // Anchored popovers have no native presentation: menus and popovers open as Astryx's own bottom sheet.
  ['hooks/useAdaptivePresentation', 'useAdaptivePresentation'],
  // Phones have no hover: a tooltip is never shown, and its wrapper around the trigger is left out.
  ['Tooltip/Tooltip', 'Tooltip'],
]);

// Where a surface's native version lives, when not in surfaces.jsx: the clickable container reads presses, which
// the native hosts own.
const nativeSurfaceModules = new Map([
  ['hooks/useClickableContainer', '@subiz/babel-plugin-astryx-native/dom'],
]);

// A surface one Astryx module presents its own way on mobile: DropdownMenu's touch menu opens in the gorhom sheet,
// which drags and snaps to its rows like a platform action sheet.
const nativeSurfaceOverrides = new Map([
  ['DropdownMenu/MenuBottomSheet', new Map([['BottomSheet/BottomSheet', '@subiz/babel-plugin-astryx-native/menu-sheet']])],
]);

function adaptNativeSurface(statement, filename, t) {
  const declaration = statement.node;
  const source = declaration.source?.value;
  if (!source?.startsWith('.') || declaration.importKind === 'type' || declaration.exportKind === 'type') return;
  const target = path.resolve(path.dirname(filename), source).split(path.sep).join('/');
  const targetKey = target.split('/@astryxdesign/core/src/')[1];
  const binding = nativeSurfaces.get(targetKey);
  if (!binding) return;
  const importer = filename.split(path.sep).join('/').split('/@astryxdesign/core/src/')[1]?.replace(/\.[jt]sx?$/, '');
  const surfaceModule = nativeSurfaceOverrides.get(importer)?.get(targetKey) ?? nativeSurfaceModules.get(targetKey) ??
    '@subiz/babel-plugin-astryx-native/surfaces';
  const names = [].concat(binding);
  const moved = declaration.specifiers.filter(spec => spec.importKind !== 'type' && spec.exportKind !== 'type' &&
    names.includes((spec.imported ?? spec.local)?.name));
  if (!moved.length) return;
  const replacement = t.stringLiteral(surfaceModule);
  if (moved.length === declaration.specifiers.length) {
    declaration.source = replacement;
  } else {
    declaration.specifiers = declaration.specifiers.filter(spec => !moved.includes(spec));
    statement.insertBefore(statement.isImportDeclaration() ? t.importDeclaration(moved, replacement)
      : t.exportNamedDeclaration(null, moved, replacement));
  }
}

function adaptNativeButtonLoading(program, filename, t) {
  if (!/[/\\]@astryxdesign[/\\]core[/\\]src[/\\]Button[/\\]Button\.tsx$/.test(filename)) return;
  const styles = program.scope.getBinding('loadingStyles')?.path.get('init.arguments.0');
  if (!styles?.isObjectExpression()) {
    throw program.buildCodeFrameError('Update the Astryx Native Button loading transform for this version of Astryx.');
  }
  for (const name of ['hiddenContent', 'hiddenContentDelayed']) {
    const rule = styles.get('properties').find(property => property.isObjectProperty() &&
      property.get('key').isIdentifier({name}))?.get('value');
    if (!rule?.isObjectExpression()) {
      throw program.buildCodeFrameError('Cannot translate the Astryx Button loading style ' + name);
    }
    // Hide the in-flow content as a group so the overlay keeps the same frame.
    rule.unshiftContainer('properties', t.objectProperty(t.identifier('opacity'), t.numericLiteral(0)));
  }
}

// Keep Switch's state machine and FieldLabel/FieldStatus. Only its browser
// input/track presentation changes: UIKit/Android own the drag and animation.
function adaptNativeSwitch(program, filename, t) {
  if (!/[/\\]@astryxdesign[/\\]core[/\\]src[/\\]Switch[/\\]Switch\.tsx$/.test(filename)) return;
  const component = program.get('body').find(path => path.isExportNamedDeclaration() &&
    path.node.declaration?.id?.name === 'Switch')?.get('declaration');
  const surface = component?.scope.getBinding('switchElement')?.path.get('init');
  let input, indicator;
  surface?.traverse({
    JSXElement(path) {
      if (path.node.openingElement.name.name === 'input') input = t.cloneNode(path.node, true);
    },
    LogicalExpression(path) {
      if (t.isIdentifier(path.node.left, {name: 'isBusy'}) &&
          t.isJSXElement(path.node.right) && path.node.right.openingElement.name.name === 'Spinner') {
        indicator = t.cloneNode(path.node, true);
      }
    },
  });
  const result = component?.get('body.body').find(path => path.isReturnStatement());
  if (!input || !indicator || !result) {
    throw program.buildCodeFrameError('Update the Astryx Native Switch presentation transform for this version of Astryx.');
  }
  const control = program.scope.generateUidIdentifier('SwitchInput');
  const field = program.scope.generateUidIdentifier('ChoiceField');
  input.openingElement.name = t.jsxIdentifier(control.name);
  const attribute = (name, value) => t.jsxAttribute(t.jsxIdentifier(name), t.jsxExpressionContainer(value));
  for (const name of ['label', 'description', 'descriptionID', 'disabledMessage', 'isDisabled', 'size']) {
    input.openingElement.attributes.push(attribute(name, t.identifier(name)));
  }
  input.openingElement.attributes.push(attribute('status', t.identifier('status')),
    attribute('indicator', indicator));
  surface.replaceWith(input);
  result.node.argument = t.jsxElement(t.jsxOpeningElement(t.jsxIdentifier(field.name),
    [attribute('control', t.identifier('switchElement'))]), t.jsxClosingElement(t.jsxIdentifier(field.name)),
    [result.node.argument]);
  program.unshiftContainer('body', t.importDeclaration([
    t.importSpecifier(control, t.identifier('SwitchInput')),
    t.importSpecifier(field, t.identifier('ChoiceField')),
  ], t.stringLiteral('@subiz/babel-plugin-astryx-native/controls')));
}

function adaptNativeSpinner(program, filename, t, runtime) {
  if (!/[/\\]@astryxdesign[/\\]core[/\\]src[/\\]Spinner[/\\]Spinner\.tsx$/.test(filename)) return;
  const nativeSpinner = program.scope.generateUidIdentifier('NativeSpinner');
  let replaced = false;
  program.traverse({
    ConditionalExpression(expression) {
      if (!expression.get('test').isIdentifier({name: 'ThemeSpinner'}) ||
          !expression.get('alternate').isJSXFragment()) return;
      expression.get('alternate').replaceWith(t.jsxElement(
        t.jsxOpeningElement(t.jsxIdentifier(nativeSpinner.name), [
          t.jsxAttribute(t.jsxIdentifier('frameSize'), t.jsxExpressionContainer(t.identifier('frameSize'))),
        ], true), null, [],
      ));
      replaced = true;
    },
  });
  if (!replaced) throw program.buildCodeFrameError('Update the Astryx Native spinner transform for this version of Astryx.');
  program.unshiftContainer('body', t.importDeclaration(
    [t.importSpecifier(nativeSpinner, t.identifier('NativeSpinner'))], t.stringLiteral(runtime),
  ));
}

// Timestamp keeps its formatting, live updates, link and text upstream. Only its hover card goes: that card opens on
// mouse hover or keyboard focus, which touch screens do not have, and it is loaded with a dynamic import(). On native
// the chunk would be fetched next to `location.origin` (an app may define a fake `location`), and the card's
// popover layer has no mobile presentation. The lazy card becomes a component that renders nothing, so the chunk
// is never bundled nor requested.
function adaptNativeTimestamp(program, filename, t) {
  if (!/[/\\]@astryxdesign[/\\]core[/\\]src[/\\]Timestamp[/\\]Timestamp\.tsx$/.test(filename)) return;
  let replaced = false;
  program.traverse({
    VariableDeclarator(declarator) {
      if (!declarator.get('id').isIdentifier({name: 'LazyTimestampHoverCard'})) return;
      const init = declarator.get('init');
      // React's lazy() up to Astryx 0.7.18, its own lazySurface() since.
      if (!init.isCallExpression() || !['lazy', 'lazySurface'].some(name => init.get('callee').isIdentifier({name}))) return;
      let loadsCard = false;
      init.traverse({
        CallExpression(call) {
          const source = call.node.arguments[0];
          if (call.get('callee').isImport() && t.isStringLiteral(source, {value: './TimestampHoverCard'})) loadsCard = true;
        },
      });
      if (!loadsCard) return;
      init.replaceWith(t.arrowFunctionExpression([], t.nullLiteral()));
      replaced = true;
    },
  });
  if (!replaced) throw program.buildCodeFrameError('Update the Astryx Native Timestamp transform for this version of Astryx.');
}

// DropdownMenu's touch sheet and its rows load with a dynamic import(). On native the chunk is fetched next to
// `location.origin` (an app may define a fake `location`, which then serves its web page instead: "1:1:invalid
// expression"), so the menu never opens. The sheet is the menu itself on mobile, so it stays: both modules are
// imported up front and each import() resolves to the module already loaded. The upstream loaders, lazy() and
// Suspense keep working unchanged.
function adaptNativeMenuBottomSheet(program, filename, t) {
  if (!/[/\\]@astryxdesign[/\\]core[/\\]src[/\\]DropdownMenu[/\\]lazyMenuBottomSheet\.ts$/.test(filename)) return;
  const modules = new Map([['./MenuBottomSheet', null], ['./MenuBottomSheetActionList', null]]);
  program.traverse({
    CallExpression(call) {
      const source = call.node.arguments[0];
      if (!call.get('callee').isImport() || !t.isStringLiteral(source) || !modules.has(source.value)) return;
      if (!modules.get(source.value)) {
        modules.set(source.value, program.scope.generateUidIdentifier(source.value.slice(2)));
      }
      call.replaceWith(t.callExpression(t.memberExpression(t.identifier('Promise'), t.identifier('resolve')),
        [t.cloneNode(modules.get(source.value))]));
    },
  });
  if ([...modules.values()].some(id => !id)) {
    throw program.buildCodeFrameError('Update the Astryx Native menu sheet transform for this version of Astryx.');
  }
  for (const [source, id] of modules) {
    program.unshiftContainer('body', t.importDeclaration([t.importNamespaceSpecifier(id)], t.stringLiteral(source)));
  }
}

// Icons inside a mobile touch sheet take one size up (sheet-scale.jsx): Icon's resolved size passes through
// useSheetIconSize. Upstream still resolves the size (prop, contextual default, 'md').
function adaptNativeIconSize(program, filename, t) {
  if (!/[/\\]@astryxdesign[/\\]core[/\\]src[/\\]Icon[/\\]Icon\.tsx$/.test(filename)) return;
  const sheetSize = program.scope.generateUidIdentifier('useSheetIconSize');
  let replaced = false;
  program.traverse({
    CallExpression(call) {
      if (!call.get('callee').isIdentifier({name: 'useIconSize'})) return;
      if (call.parentPath.isCallExpression() && call.parentPath.get('callee').isIdentifier({name: sheetSize.name})) return;
      call.replaceWith(t.callExpression(t.cloneNode(sheetSize), [call.node]));
      replaced = true;
    },
  });
  if (!replaced) throw program.buildCodeFrameError('Update the Astryx Native icon size transform for this version of Astryx.');
  program.unshiftContainer('body', t.importDeclaration(
    [t.importSpecifier(sheetSize, t.identifier('useSheetIconSize'))],
    t.stringLiteral('@subiz/babel-plugin-astryx-native/surfaces'),
  ));
}

// A menu row picked in the bottom sheet runs its action once the sheet is gone (surfaces afterSheets), so an action
// that presents something native (a picker, a share sheet) is not lost behind the sheet's dismissal on iOS.
function adaptNativeMenuSelect(program, filename, t) {
  if (!/[/\\]@astryxdesign[/\\]core[/\\]src[/\\]DropdownMenu[/\\]MenuBottomSheetActionList\.tsx$/.test(filename)) return;
  const deferred = program.scope.generateUidIdentifier('afterSheetsItem');
  let replaced = 0;
  program.traverse({
    CallExpression(call) {
      if (!call.get('callee').isIdentifier({name: 'onSelect'})) return;
      const [item] = call.get('arguments');
      if (!item?.isIdentifier({name: 'item'})) return;
      item.replaceWith(t.callExpression(t.cloneNode(deferred), [item.node]));
      replaced += 1;
    },
  });
  if (!replaced) throw program.buildCodeFrameError('Update the Astryx Native menu select transform for this version of Astryx.');
  program.unshiftContainer('body', t.importDeclaration(
    [t.importSpecifier(deferred, t.identifier('afterSheetsItem'))],
    t.stringLiteral('@subiz/babel-plugin-astryx-native/surfaces'),
  ));
}


module.exports = {adaptNativeButtonLoading, adaptNativeIconSize, adaptNativeMenuBottomSheet, adaptNativeMenuSelect, adaptNativeSpinner,
  adaptNativeSwitch, adaptNativeSurface, adaptNativeTimestamp, packageSource, sourceComponents, sourceEntry,
  singleReexport};
