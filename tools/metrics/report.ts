import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { groups, type Group, type Rule, type Snapshot, type Source } from './snapshot.ts';

const label: Record<Group, string> = {
  core: '内核', assembly: '装配处', plugin: '插件', extension: 'VS Code 扩展', unclassified: '未分类'
};
const cli = new Set<Group>(['core', 'assembly', 'plugin']);
const delta = (n: number) => n > 0 ? '+' + n : String(n);
const total = (files: Source[]) => files.reduce((n, file) => n + file.lines, 0);

function summary(name: string, from: Source[], to: Source[]): string {
  const before = total(from);
  const after = total(to);
  return ['| ' + name, from.length, to.length, delta(to.length - from.length),
    before, after, delta(after - before) + ' |'].join(' | ');
}

function cell(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('\\', '&#92;').replaceAll('|', '&#124;').replaceAll(String.fromCharCode(96), '&#96;')
    .replaceAll('\n', '\\n').replaceAll('\r', '\\r').replaceAll('\t', '\\t');
}

export function report(base: Snapshot, head: Snapshot, mapping: Rule[]): string {
  const digest = createHash('sha256').update(JSON.stringify(mapping)).digest('hex');
  const git = execFileSync('git', ['--version'], { encoding: 'utf8' }).trim();
  const rows = [
    '# Git 源文件清单与行数变化', '',
    '- 基准提交 ' + base.sha, '- 候选提交 ' + head.sha,
    '- 工具版本为 Git LOC 1.0、Node.js ' + process.version + '、' + git,
    '- 分类规则 SHA-256 为 ' + digest, '',
    '## 统计口径', '',
    '按 Git 中的 TypeScript 和 JavaScript 源文件统计物理行，包含注释和空行。CRLF、LF 和 CR 各算一次换行，末行无换行也计入，空文件为零行。',
    '增量为候选值减基准值。CLI 合计只包含内核、装配处和插件。扩展和未分类源码另列。文件按完整路径对应，改名按删除和新增处理。', '',
    '## 分类汇总', '',
    '| 范围 | 基准文件 | 候选文件 | 文件增量 | 基准行 | 候选行 | 行数增量 |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: |'
  ];
  const before = new Map(base.files.map(file => [file.path, file]));
  const after = new Map(head.files.map(file => [file.path, file]));
  const paths = [...new Set([...before.keys(), ...after.keys()])].sort();
  for (const group of groups) {
    rows.push(summary(label[group], base.files.filter(f => f.group === group), head.files.filter(f => f.group === group)));
    if (group === 'plugin') rows.push(summary('**CLI 合计**',
      base.files.filter(f => cli.has(f.group)), head.files.filter(f => cli.has(f.group))));
  }

  for (const group of groups) {
    rows.push('', '## ' + label[group], '');
    const members = paths.filter(path => (after.get(path) ?? before.get(path))?.group === group);
    if (!members.length) { rows.push('无。'); continue; }
    rows.push('| 文件 | 职责 | 基准行 | 候选行 | 增量 |', '| --- | --- | ---: | ---: | ---: |');
    for (const path of members) {
      const old = before.get(path);
      const current = after.get(path);
      const change = (current?.lines ?? 0) - (old?.lines ?? 0);
      rows.push('| ' + [cell(path), cell(current?.role ?? old!.role),
        old?.lines ?? '—', current?.lines ?? '—', delta(change)].join(' | ') + ' |');
    }
  }

  rows.push('', '## 排除项', '', '依次应用固定排除规则，每个条目只归入首个匹配项。下表仅列出命中的规则。', '',
    '| 原因 | 基准条目 | 候选条目 |', '| --- | ---: | ---: |');
  const reasons = new Set([...base.excluded.keys(), ...head.excluded.keys()]);
  for (const reason of [...reasons].sort()) {
    rows.push('| ' + [reason, base.excluded.get(reason) ?? 0, head.excluded.get(reason) ?? 0].join(' | ') + ' |');
  }
  const sum = (s: Snapshot) => [...s.excluded.values()].reduce((a, b) => a + b, 0);
  rows.push('| 合计 | ' + sum(base) + ' | ' + sum(head) + ' |', '');
  return rows.join('\n');
}
