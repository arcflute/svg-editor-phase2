import { parseArgs } from 'node:util';
import { writeFileSync } from 'node:fs';
import { loadMapping, readSnapshot } from './snapshot.ts';
import { report } from './report.ts';

const usage = 'node --experimental-strip-types tools/metrics/lines.ts --base <ref> --head <ref> [--complexity] [--repo <目录>] [--map <JSON 文件>] [--out <Markdown 文件>]';

async function run(): Promise<void> {
  const { values } = parseArgs({ options: {
    complexity: { type: 'boolean' },
    base: { type: 'string' }, head: { type: 'string' }, repo: { type: 'string', default: '.' },
    map: { type: 'string' }, out: { type: 'string' }, help: { type: 'boolean', short: 'h' }
  } });
  if (values.help) { console.log(usage); return; }
  if (!values.base || !values.head) throw new Error('请提供两个有效的 Git 版本。\n' + usage);
  const mapping = loadMapping(values.map);
  const analysis = values.complexity ? await import('./complexity.ts') : undefined;
  const base = readSnapshot(values.repo, values.base, mapping, analysis?.measure);
  const head = readSnapshot(values.repo, values.head, mapping, analysis?.measure);
  const markdown = report(base, head, mapping, analysis?.parserVersion);
  if (values.out) {
    writeFileSync(values.out, markdown, 'utf8');
    console.log('已生成 ' + values.out + '，基准 ' + base.files.length + ' 个文件，候选 ' + head.files.length + ' 个文件。');
  } else {
    process.stdout.write(markdown);
  }
}

try {
  await run();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
