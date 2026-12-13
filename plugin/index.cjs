const {adaptNativeButtonLoading, adaptNativeIconSize, adaptNativeMenuBottomSheet, adaptNativeMenuSelect, adaptNativeSpinner,
  adaptNativeSwitch, adaptNativeSurface, adaptNativeTimestamp, packageSource, sourceComponents, sourceEntry,
  singleReexport} = require('./source.cjs');
const runtime = '@subiz/babel-plugin-astryx-native/runtime';
const nativeSelectors = new Set(['Selector', 'MultiSelector']);
const tags = {
  form: 'NativeForm', div: 'Div', section: 'Div', main: 'Div', header: 'Div', span: 'Inline',
  p: 'Inline', h1: 'Inline', h2: 'Inline', button: 'NativePressable', img: 'NativeImage',
  dl: 'DefinitionList', dt: 'DefinitionTerm', dd: 'DefinitionValue',
  svg: 'Svg', path: 'Path', circle: 'Circle',
};
const components = new Set(['Button', 'Tooltip', 'Text', 'TextInput', 'FormLayout']);

const adapterModules = new Map();
for (const [module, names] of Object.entries({
  fields: ['Banner', 'CheckboxList', 'CheckboxListItem', 'DateInput', 'Field', 'FieldStatus',
    'SegmentedControl', 'SegmentedControlItem', 'TextArea', 'TimeInput'],
  layout: ['Center', 'Dialog', 'DialogHeader', 'Layout', 'LayoutContent', 'LayoutFooter', 'LayoutHeader',
    'StackItem', 'Step', 'Stepper', 'VisuallyHidden', 'useToast'],
})) {
  for (const name of names) adapterModules.set(name, '@subiz/babel-plugin-astryx-native/' + module);
}

module.exports = function astryxNative(babel) {
  const t = babel.types;
  return {
    name: 'astryx-native',
    visitor: {
      Program: {
        enter(program, state) {
          const imports = program.get('body').filter(path => path.isImportDeclaration());
          const relevant = imports.some(({node}) => /^@astryxdesign\/core(?:\/|$)/.test(node.source.value) ||
            (!state.opts.compilePackageSource && node.source.value === '@stylexjs/stylex'));
          if (!relevant && !state.opts.transformJSX) return;
          const dom = state.opts.compilePackageSource || state.opts.domHosts;
          const sourceHosts = state.opts.astryxSource || state.opts.domHosts;
          const domNames = new Map();
          const domHelper = name => {
            if (!domNames.has(name)) domNames.set(name, program.scope.generateUidIdentifier(name));
            return t.cloneNode(domNames.get(name));
          };
          const names = new Map();
          const helper = name => {
            if (!names.has(name)) names.set(name, program.scope.generateUidIdentifier(name));
            return t.cloneNode(names.get(name));
          };
          const warn = (path, feature) => {
            console.warn('[astryx-native] ' + state.filename + ':' + (path.node.loc?.start.line ?? '?') + ' — ' + feature);
          };
          if (dom && state.opts.astryxSource) {
            adaptNativeButtonLoading(program, state.filename, t);
            adaptNativeSpinner(program, state.filename, t, runtime);
            adaptNativeIconSize(program, state.filename, t);
            adaptNativeMenuSelect(program, state.filename, t);
            adaptNativeSwitch(program, state.filename, t);
            adaptNativeTimestamp(program, state.filename, t);
            adaptNativeMenuBottomSheet(program, state.filename, t);
            for (const path of program.get('body')) {
              if (!path.isImportDeclaration() && !path.isExportNamedDeclaration()) continue;
              adaptNativeSurface(path, state.filename, t);
            }
          }
          for (const path of imports) {
            const source = path.node.source.value;
            if (state.opts.astryxSource) singleReexport(path, state.filename, babel);
            if (dom && source === 'react-dom' && path.node.specifiers.every(spec =>
              ['createPortal', 'flushSync'].includes(spec.imported?.name))) {
              path.node.source.value = '@subiz/babel-plugin-astryx-native/dom';
              continue;
            }
            if (source === '@stylexjs/stylex') {
              for (const spec of path.get('specifiers')) {
                if (!spec.isImportSpecifier()) {
                  spec.replaceWith(t.importSpecifier(spec.node.local, t.identifier('stylex')));
                }
              }
              path.node.source.value = runtime;
              continue;
            }
            if (!/^@astryxdesign\/core(?:\/|$)/.test(source) || path.node.importKind === 'type') continue;
            if (!state.opts.astryxSource) {
              // The browser selector opens an anchored DOM layer. Use the native sheet for app imports.
              const selectors = path.get('specifiers').filter(spec => !spec.isImportNamespaceSpecifier() &&
                spec.node.importKind !== 'type' &&
                nativeSelectors.has(spec.node.imported?.name ?? source.split('/').pop()));
              if (selectors.length) {
                const nativeImports = selectors.map(spec => t.importSpecifier(spec.node.local,
                  t.identifier(spec.node.imported?.name ?? source.split('/').pop())));
                path.insertBefore(t.importDeclaration(nativeImports, t.stringLiteral('@subiz/babel-plugin-astryx-native/fields')));
                for (const spec of selectors) spec.remove();
                if (!path.node.specifiers.length) {
                  path.remove();
                  continue;
                }
              }
            }
            if ((state.opts.compilePackageSource || state.opts.astryxSource) && source.startsWith('@astryxdesign/core/')) {
              path.node.source.value = packageSource('./' + source.slice('@astryxdesign/core/'.length), state.filename);
              continue;
            }
            const additional = new Map();
            for (const spec of path.get('specifiers')) {
              if (spec.node.importKind === 'type') continue;
              if (spec.isImportNamespaceSpecifier()) throw spec.buildCodeFrameError('Use named Astryx imports.');
              const name = spec.node.imported?.name ?? source.split('/').pop();
              const fromSource = sourceComponents.has(name);
              if (!fromSource && state.opts.allowAdapters !== true) {
                throw spec.buildCodeFrameError(name + ' is not compiled from Astryx source.');
              }
              const module = fromSource ? sourceEntry(name, state.filename) : adapterModules.get(name);
              if (module) {
                if (!additional.has(module)) additional.set(module, []);
                additional.get(module).push(t.importSpecifier(spec.node.local, t.identifier(name)));
                spec.remove();
              } else if (components.has(name)) {
                spec.replaceWith(t.importSpecifier(spec.node.local, t.identifier(name)));
              } else if (/^[A-Z]/.test(name)) {
                warn(spec, 'Chưa hỗ trợ ' + name + ', chỉ render children');
                spec.replaceWith(t.importSpecifier(spec.node.local, t.identifier('Fallback')));
              } else {
                throw spec.buildCodeFrameError('Unsupported Astryx value import: ' + source + '. Use named component imports.');
              }
            }
            for (const [module, specs] of additional) {
              path.insertBefore(t.importDeclaration(specs, t.stringLiteral(module)));
            }
            if (additional.size && !path.node.specifiers.length) path.remove();
            else path.node.source.value = runtime;
          }
          program.traverse({
            ReferencedIdentifier(path) {
              if (!dom || !path.isIdentifier() || path.findParent(p => p.isTSType() || p.isTSInterfaceDeclaration() || p.isTSTypeAliasDeclaration())) return;
              const {name} = path.node;
              if (name !== 'window' || path.scope.getBinding(name)) return;
              path.replaceWith(domHelper('nativeWindow'));
              path.skip();
            },
            CallExpression(path) {
              const callee = path.get('callee');
              // Astryx loads presentations on demand (bottom sheets, tooltips). A native app ships one bundle, and
              // Metro's split loading of these chunks fails in a dev client: require them from the main bundle.
              if (state.opts.astryxSource && callee.isImport() && path.node.arguments.length === 1 &&
                  t.isStringLiteral(path.node.arguments[0])) {
                path.replaceWith(t.callExpression(t.memberExpression(t.callExpression(
                  t.memberExpression(t.identifier('Promise'), t.identifier('resolve')), []), t.identifier('then')),
                [t.arrowFunctionExpression([], t.callExpression(t.identifier('require'), [path.node.arguments[0]]))]));
                return;
              }
              const fromReactDefault = callee.isMemberExpression()
                && (callee.get('object').referencesImport('react', 'default') || callee.get('object').referencesImport('react', '*'))
                && t.isStringLiteral(callee.toComputedKey(), {value: 'createElement'});
              const init = callee.isMemberExpression() && callee.get('object').isIdentifier()
                && path.scope.getBinding(callee.node.object.name)?.path.node.init;
              const fromReactRequire = t.isCallExpression(init) && t.isIdentifier(init.callee, {name: 'require'}) &&
                t.isStringLiteral(init.arguments[0], {value: 'react'}) && t.isStringLiteral(callee.toComputedKey(), {value: 'createElement'});
              if (fromReactRequire || fromReactDefault || callee.referencesImport('react', 'createElement')) {
                callee.replaceWith(dom ? domHelper(sourceHosts ? 'createSourceElement' : 'createHostElement') : helper('createNativeElement'));
              }
            },
            JSXElement(path) {
              const {openingElement: open, closingElement: close} = path.node;
              if (dom && t.isJSXIdentifier(open.name)) {
                const tag = open.name.name;
                const binding = path.scope.getBinding(tag);
                if (/^[a-z]/.test(tag) || binding && (binding.kind === 'param' || binding.path.isVariableDeclarator())) {
                  const name = domHelper(sourceHosts ? 'SourceHost' : 'Host').name;
                  open.attributes.unshift(t.jsxAttribute(t.jsxIdentifier('elementType'),
                    t.jsxExpressionContainer(/^[a-z]/.test(tag) ? t.stringLiteral(tag) : t.identifier(tag))));
                  open.name = t.jsxIdentifier(name);
                  if (close) close.name = t.jsxIdentifier(name);
                  return;
                }
              }
              if (!t.isJSXIdentifier(open.name) || !/^[a-z]/.test(open.name.name)) return;
              const tag = open.name.name;
              if (!tags[tag]) warn(path, 'Chưa hỗ trợ thẻ <' + tag + '>, giữ nội dung bằng View');
              const name = helper(tags[tag] ?? 'Div').name;
              open.name = t.jsxIdentifier(name);
              if (close) close.name = t.jsxIdentifier(name);
            },
          });
          if (domNames.size) program.unshiftContainer('body', t.importDeclaration(
            Array.from(domNames, ([name, local]) => t.importSpecifier(local, t.identifier(name))),
            t.stringLiteral('@subiz/babel-plugin-astryx-native/dom'),
          ));
          if (names.size) program.unshiftContainer('body', t.importDeclaration(
            Array.from(names, ([name, local]) => t.importSpecifier(local, t.identifier(name))), t.stringLiteral(runtime),
          ));
        },
      },
    },
  };
};
