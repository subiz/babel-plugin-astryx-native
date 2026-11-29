const fs = require('node:fs');
const path = require('node:path');

const sourceComponents = new Map([
  ['Stack', 'Stack'], ['HStack', 'HStack'], ['VStack', 'VStack'],
  ['RadioList', 'RadioList'], ['RadioListItem', 'RadioList'],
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
  ['theme/useTheme', ['useTheme', 'useThemeName']],
  ['BottomSheet/BottomSheet', 'BottomSheet'],
  ['Dialog/Dialog', 'Dialog'],
  ['Layer/LayerProvider', 'LayerProvider'],
  ['Toast/useToast', 'useToast'],
  ['hooks/useAnnounce', 'useAnnounce'],
  ['hooks/useAnnounceRenderedText', 'useAnnounceRenderedText'],
]);

function adaptNativeSurface(statement, filename, t) {
  const declaration = statement.node;
  const source = declaration.source?.value;
  if (!source?.startsWith('.') || declaration.importKind === 'type' || declaration.exportKind === 'type') return;
  const target = path.resolve(path.dirname(filename), source).split(path.sep).join('/');
  const binding = nativeSurfaces.get(target.split('/@astryxdesign/core/src/')[1]);
  if (!binding) return;
  const names = [].concat(binding);
  const moved = declaration.specifiers.filter(spec => spec.importKind !== 'type' && spec.exportKind !== 'type' &&
    names.includes((spec.imported ?? spec.local)?.name));
  if (!moved.length) return;
  const replacement = t.stringLiteral('@subiz/babel-plugin-astryx-native/surfaces');
  if (moved.length === declaration.specifiers.length) {
    declaration.source = replacement;
  } else {
    declaration.specifiers = declaration.specifiers.filter(spec => !moved.includes(spec));
    statement.insertBefore(statement.isImportDeclaration() ? t.importDeclaration(moved, replacement)
      : t.exportNamedDeclaration(null, moved, replacement));
  }
}

module.exports = {adaptNativeSurface, packageSource, sourceComponents, sourceEntry, singleReexport};
