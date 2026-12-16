import ts from 'typescript';

export const parserVersion = ts.version;
export type Score = { functions: number; decisions: number; complexity: number };

const shortCircuit = new Set<ts.SyntaxKind>([
  ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken,
  ts.SyntaxKind.AmpersandAmpersandEqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken
]);

function isDecision(node: ts.Node): boolean {
  if (ts.isBinaryExpression(node)) return shortCircuit.has(node.operatorToken.kind);
  if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node) || ts.isCallExpression(node)) {
    return node.questionDotToken !== undefined;
  }
  return ts.isIfStatement(node) || ts.isConditionalExpression(node) || ts.isCaseClause(node)
    || ts.isCatchClause(node) || ts.isForStatement(node) || ts.isForInStatement(node)
    || ts.isForOfStatement(node) || ts.isDoStatement(node) || ts.isWhileStatement(node);
}

// 只对 Git 对象中的文本做语法检查，禁止编译器从工作区补读导入文件。
function parse(path: string, text: string): ts.SourceFile {
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.Latest, allowJs: true, jsx: ts.JsxEmit.Preserve,
    noEmit: true, noLib: true, noResolve: true, types: []
  };
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const host = ts.createCompilerHost(options);
  host.getSourceFile = name => name === path ? source : undefined;
  host.readFile = () => undefined;
  host.fileExists = name => name === path;
  const program = ts.createProgram([path], options, host);
  const [problem] = program.getSyntacticDiagnostics(source);
  if (problem) {
    const { line, character } = source.getLineAndCharacterOfPosition(problem.start ?? 0);
    throw new Error([path, line + 1, character + 1].join(':') + ' ' +
      ts.flattenDiagnosticMessageText(problem.messageText, '\n'));
  }
  return source;
}

export function measure(path: string, text: string): Score {
  let functions = 0;
  let decisions = 0;
  function visit(node: ts.Node): void {
    // 在一棵树上遍历一次，嵌套函数的分支不再计入外层函数。
    if (ts.isFunctionLike(node) && 'body' in node && node.body) functions++;
    if (isDecision(node)) decisions++;
    ts.forEachChild(node, visit);
  }
  visit(parse(path, text));
  return { functions, decisions, complexity: functions + decisions };
}
