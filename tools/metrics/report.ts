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

function complexitySummary(name: string, from: Source[], to: Source[]): string {
  function sum(files: Source[]) {
    let functions = 0;
    let decisions = 0;
    for (const file of files) {
      if (!file.score) throw new Error('缺少圈复杂度数据 ' + file.path);
      functions += file.score.functions;
      decisions += file.score.decisions;
    }
    return { functions, decisions, complexity: functions + decisions };
  }
  const a = sum(from);
  const b = sum(to);
  return '| ' + [name, a.functions, a.decisions, a.complexity, b.functions, b.decisions,
    b.complexity, delta(b.complexity - a.complexity)].join(' | ') + ' |';
}

function cell(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('\\', '&#92;').replaceAll('|', '&#124;').replaceAll(String.fromCharCode(96), '&#96;')
    .replaceAll('\n', '\\n').replaceAll('\r', '\\r').replaceAll('\t', '\\t');
}

export function report(base: Snapshot, head: Snapshot, mapping: Rule[], parserVersion?: string): string {
  const digest = createHash('sha256').update(JSON.stringify(mapping)).digest('hex');
  const git = execFileSync('git', ['--version'], { encoding: 'utf8' }).trim();
  const rows = [
    parserVersion ? '# Git 源文件清单、行数与圈复杂度变化' : '# Git 源文件清单与行数变化', '',
    '- 基准提交 ' + base.sha, '- 候选提交 ' + head.sha,
    '- 工具版本为 ' + (parserVersion ? 'Git Metrics 1.1、TypeScript ' + parserVersion : 'Git LOC 1.0')
      + '、Node.js ' + process.version + '、' + git,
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
  function byGroup(format: typeof summary): void {
    for (const group of groups) {
      rows.push(format(label[group], base.files.filter(f => f.group === group), head.files.filter(f => f.group === group)));
      if (group === 'plugin') rows.push(format('**CLI 合计**',
        base.files.filter(f => cli.has(f.group)), head.files.filter(f => cli.has(f.group))));
    }
  }
  byGroup(summary);
  if (parserVersion) {
    rows.push('', '## 圈复杂度增量', '',
      '按语法树统计，圈复杂度（CC）等于有函数体的函数数加决定点数。嵌套函数单独计数，模块顶层只计决定点。增量为候选 CC 减基准 CC。', '',
      '每个 if、循环、catch、非默认 case、三元表达式、短路运算、逻辑赋值和可选链中的每个 ?. 各计一个决定点。签名、类型和注释不计。', '',
      '| 范围 | 基准函数 | 基准决定点 | 基准 CC | 候选函数 | 候选决定点 | 候选 CC | CC 增量 |',
      '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
    byGroup(complexitySummary);
  }

  for (const group of groups) {
    rows.push('', '## ' + label[group], '');
    const members = paths.filter(path => (after.get(path) ?? before.get(path))?.group === group);
    if (!members.length) { rows.push('无。'); continue; }
    if (parserVersion) {
      rows.push('| 文件 | 职责 | 基准行 | 候选行 | 行数增量 | 基准 CC | 候选 CC | CC 增量 |',
        '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |');
    } else {
      rows.push('| 文件 | 职责 | 基准行 | 候选行 | 增量 |', '| --- | --- | ---: | ---: | ---: |');
    }
    for (const path of members) {
      const old = before.get(path);
      const current = after.get(path);
      const change = (current?.lines ?? 0) - (old?.lines ?? 0);
      const fields = [cell(path), cell(current?.role ?? old!.role),
        old?.lines ?? '—', current?.lines ?? '—', delta(change)];
      if (parserVersion) {
        const a = old?.score?.complexity;
        const b = current?.score?.complexity;
        fields.push(a ?? '—', b ?? '—', delta((b ?? 0) - (a ?? 0)));
      }
      rows.push('| ' + fields.join(' | ') + ' |');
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
