import { argv, stdin, stdout, stderr } from 'node:process';
import { CliShell } from '../cli/CliShell.js';
import { createEditor } from './editor.js';
import { readPluginConfig } from './readPluginConfig.js';

const args = argv.slice(2);
const report = (message: string) => { stderr.write(message + '\n'); };
const editor = args.length === 1 && args[0] === '--code'
  ? await createEditor({ code: (await import('./codePlugins.js')).plugins }, report)
  : await createEditor({ config: args.length === 0 ? readPluginConfig() : args.length === 2 && args[0] === '--config'
    ? readPluginConfig(args[1])
    : { kind: 'invalid', plugins: [], diagnostic: 'error: invalid plugin config' } }, report);
for (const message of editor.diagnostics) report(message);
const shell = new CliShell(stdin, stdout, stderr, editor.dispatcher, Boolean(stdin.isTTY && stdout.isTTY));

try {
  await shell.run();
} catch {
  stderr.write('error: CLI input/output failure\n');
  process.exitCode = 1;
}
