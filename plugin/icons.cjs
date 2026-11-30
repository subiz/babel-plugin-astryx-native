const runtime = '@subiz/babel-plugin-astryx-native/icons';

function addNativeIconResolver(program, filename, t) {
  if (!/[/\\]@astryxdesign[/\\]core[/\\]src[/\\]Icon[/\\]globalIconRegistry\.tsx$/.test(filename)) return;
  const selector = program.scope.getBinding('selectIconEntry')?.path;
  const fallback = selector?.get('body.body').find(statement => statement.isReturnStatement());
  const entry = fallback?.get('argument.properties').find(property =>
    property.isObjectProperty() && property.get('key').isIdentifier({name: 'entry'}));
  if (!entry || !entry.get('value').isLogicalExpression({operator: '??'})) {
    throw program.buildCodeFrameError('Update the Astryx Native icon resolver for this version of Astryx.');
  }

  const resolveIcon = program.scope.generateUidIdentifier('resolveNativeIcon');
  program.unshiftContainer('body', t.importDeclaration(
    [t.importSpecifier(resolveIcon, t.identifier('resolveNativeIcon'))],
    t.stringLiteral(runtime),
  ));
  const value = entry.get('value');
  value.replaceWith(t.logicalExpression('??', t.callExpression(t.cloneNode(resolveIcon), [t.identifier('name')]), value.node));
}

module.exports = {addNativeIconResolver};
