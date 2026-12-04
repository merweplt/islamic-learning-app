const ts = require('typescript');
const crypto = require('node:crypto');
// Ignore presentation only. Event handlers, effects, audio calls, navigation,
// reader preferences, Arabic strings and font calculations remain in the digest.
function readerBehavior(source) {
  const file = ts.createSourceFile('reader.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const transformed = ts.transform(file, [context => {
    const visit = node => {
      if (ts.isImportDeclaration(node)) return undefined;
      // SDK 58 / RN 0.88 renames the ref type without changing runtime behavior.
      // Canonicalize only this type reference; executable identifiers stay intact.
      if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName) && node.typeName.text === 'ScrollViewInstance') return ts.factory.createTypeReferenceNode('ScrollView', node.typeArguments);
      if (ts.isVariableStatement(node) && node.declarationList.declarations.every(d => d.initializer && ts.isCallExpression(d.initializer) && /^(useAppTheme|useAppStyles|useScreenStyles)$/.test(d.initializer.expression.getText(file)))) return undefined;
      if (ts.isVariableStatement(node) && node.declarationList.declarations.some(d => d.initializer && ts.isCallExpression(d.initializer) && /^(StyleSheet.create|createThemedStyles)$/.test(d.initializer.expression.getText(file)))) return undefined;
      if (ts.isJsxAttribute(node) && /^(style|colors|color|placeholderTextColor|trackColor|thumbColor|tintColor)$/.test(node.name.getText(file))) return undefined;
      return ts.visitEachChild(node, visit, context);
    };
    return node => ts.visitNode(node, visit);
  }]);
  const printed = ts.createPrinter({ removeComments: true }).printFile(transformed.transformed[0]);
  transformed.dispose();
  return crypto.createHash('sha256').update(printed.replace(/\r\n/g, '\n')).digest('hex');
}
module.exports = { readerBehavior };
