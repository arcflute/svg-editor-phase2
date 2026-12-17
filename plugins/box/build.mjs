// Emit this package only. Built .js must share the CLI's domain constructors.
import ts from 'typescript';
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';

const fail = d => { throw new Error(ts.flattenDiagnosticMessageText(d.messageText, '\n')); };
const config = ts.readConfigFile('tsconfig.json', ts.sys.readFile);
if (config.error) fail(config.error);
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd());
if (parsed.errors.length) fail(parsed.errors[0]);
const program = ts.createProgram(parsed.fileNames, {
  ...parsed.options, noEmit: false, noEmitOnError: true, declaration: true, rootDir: resolve('../..'),
  outDir: resolve('dist'),
});
const errors = ts.getPreEmitDiagnostics(program);
if (errors.length) fail(errors[0]);
mkdirSync('dist', { recursive: true });
for (const file of program.getSourceFiles()) {
  if (file.isDeclarationFile || dirname(resolve(file.fileName)) !== resolve('src')) continue;
  const result = program.emit(file, (path, data) => {
    const source = path.endsWith('.js')
      ? data.replace(/(from ['"])\.\.\/\.\.\/\.\.\/src\/domain\//g, '$1../../../dist/domain/')
      : data;
    writeFileSync(resolve('dist', basename(path)), source);
  });
  if (result.diagnostics.length) fail(result.diagnostics[0]);
  if (result.emitSkipped) throw new Error('box emit failed');
}
