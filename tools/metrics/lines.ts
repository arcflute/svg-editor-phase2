import { parseArgs } from 'node:util';
import { writeFileSync } from 'node:fs';
import { loadMapping, readSnapshot } from './snapshot.ts';
import { report } from './report.ts';

const usage = 'node --experimental-strip-types tools/metrics/lines.ts --base <ref> --head <ref> [--repo <目录>] [--map <JSON 文件>] [--out <Markdown 文件>]';

function run(): void {
  const { values } = parseArgs({ options: {
    base: { type: 'string' }, head: { type: 'string' }, repo: { type: 'string', default: '.' },
    map: { type: 'string' }, out: { type: 'string' }, help: { type: 'boolean', short: 'h' }
  } });
  if (values.help) { console.log(usage); return; }
  if (!values.base || !values.head) throw new Error('请提供两个有效的 Git 版本。\n' + usage);
  const mapping = loadMapping(values.map);
  const base = readSnapshot(values.repo, values.base, mapping);
  const head = readSnapshot(values.repo, values.head, mapping);
  const markdown = report(base, head, mapping);
  if (values.out) {
    writeFileSync(values.out, markdown, 'utf8');
    console.log('已生成 ' + values.out + '，基准 ' + base.files.length + ' 个文件，候选 ' + head.files.length + ' 个文件。');
  } else {
    process.stdout.write(markdown);
  }
}

try {
  run();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
