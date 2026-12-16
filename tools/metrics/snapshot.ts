import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import type { Score } from './complexity.ts';

export const groups = ['core', 'assembly', 'plugin', 'extension', 'unclassified'] as const;
export type Group = typeof groups[number];
export type Rule = [string, Exclude<Group, 'unclassified'>];
export type Source = { path: string; group: Group; role: string; lines: number; score?: Score };
export type Snapshot = { sha: string; files: Source[]; excluded: Map<string, number> };

const roles: Record<string, string> = JSON.parse(readFileSync(new URL('./roles.json', import.meta.url), 'utf8'));

export function loadMapping(file: string | URL = new URL('./groups.json', import.meta.url)): Rule[] {
  const data = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  if (!data || typeof data !== 'object' || Array.isArray(data) || !Object.keys(data).length) {
    throw new Error('分类映射必须是非空 JSON 对象');
  }
  const rules: Rule[] = [];
  for (const [path, group] of Object.entries(data)) {
    if (!path || path.includes('\\') || /(^|\/)\.{1,2}(\/|$)|^\/|\/\/|^[A-Za-z]:/.test(path)
        || !['core', 'assembly', 'plugin', 'extension'].includes(String(group)) || typeof group !== 'string') {
      throw new Error('分类映射无效，检查路径和类别 ' + path);
    }
    if (path.startsWith('extensions/') && group !== 'extension') {
      throw new Error('extensions/ 必须单列');
    }
    rules.push([path, group as Rule[1]]);
  }
  return rules.sort(([a], [b]) => b.length - a.length);
}

function classify(path: string, rules: Rule[]): Group {
  if (path.startsWith('extensions/')) return 'extension';
  return rules.find(([key]) => key.endsWith('/') ? path.startsWith(key) : path === key)?.[1] ?? 'unclassified';
}

function exclude(path: string): string | undefined {
  if (/^(docs|tools)\/metrics\//.test(path)) return '指标脚本及报告';
  if (/(^|\/)(node_modules|vendor|third_party|\.yarn|\.pnpm)\//i.test(path)) return '第三方依赖';
  if (/(^|\/)(dist|build|out|target|coverage|generated|\.cache|\.vite)\//i.test(path)
      || /\.(d\.[cm]?ts|generated\.[cm]?[jt]sx?|min\.[cm]?js)$/i.test(path)) return '构建产物、生成代码和声明';
  if (/(^|\/)(tests?|__tests__|__mocks__|fixtures|specs?)\//i.test(path)
      || /\.(test|spec)\.[cm]?[jt]sx?$/i.test(path)) return '测试和样例数据';
  if (/(^|\/)(vite|vitest|jest|eslint|rollup|webpack|prettier)\.config\.[cm]?[jt]s$/i.test(path)) return '工具配置';
  if (!/\.[cm]?[jt]sx?$/i.test(path)) return '非 TypeScript 或 JavaScript 文件';
}

export function countLines(text: string): number {
  if (!text) return 0;
  return (text.match(/\r\n?|\n/g)?.length ?? 0) + (/\r$|\n$/.test(text) ? 0 : 1);
}

// Git 输出用 NUL 切路径，用对象头中的字节长度切正文，避免中文和换行干扰边界。
export function readSnapshot(repo: string, ref: string, rules = loadMapping(),
  analyze?: (path: string, text: string) => Score): Snapshot {
  const git = (args: string[], input?: string) => execFileSync('git', ['-C', repo, ...args], {
    input, maxBuffer: 128 * 1024 * 1024, windowsHide: true, stdio: 'pipe'
  });
  const sha = git(['rev-parse', '--verify', '--end-of-options', ref + '^{commit}']).toString().trim();
  const excluded = new Map<string, number>();
  const skip = (why: string) => excluded.set(why, (excluded.get(why) ?? 0) + 1);
  const entries: { oid: string; path: string }[] = [];
  const tree = git(['ls-tree', '-rz', '--full-tree', sha]).toString('utf8');
  for (const record of tree.split('\0')) {
    if (!record) continue;
    const tab = record.indexOf('\t');
    const [mode, kind, oid] = record.slice(0, tab).split(' ');
    if (!oid || tab < 0) throw new Error('Git 树条目无效');
    const path = record.slice(tab + 1);
    const reason = kind !== 'blob' || mode === '120000' ? '子模块及符号链接' : exclude(path);
    if (reason) skip(reason);
    else entries.push({ oid, path });
  }

  const files: Source[] = [];
  if (entries.length) {
    const batch = git(['cat-file', '--batch'], entries.map(e => e.oid + '\n').join(''));
    let offset = 0;
    for (const { oid, path } of entries) {
      const newline = batch.indexOf(10, offset);
      const [id, kind, size] = batch.toString('ascii', offset, newline).split(' ');
      const end = newline + 1 + Number(size);
      if (newline < 0 || id !== oid || kind !== 'blob' || batch[end] !== 10) {
        throw new Error('无法读取 Git 对象 ' + oid);
      }
      const data = batch.subarray(newline + 1, end);
      offset = end + 1;
      if (data.includes(0)) { skip('二进制内容'); continue; }
      const text = data.toString('utf8');
      const file: Source = { path, group: classify(path, rules), lines: countLines(text),
        role: roles[path] ?? '待补充职责' };
      if (analyze) {
        try { file.score = analyze(path, text); }
        catch (error) {
          throw new Error(sha + ' ' + (error instanceof Error ? error.message : String(error)));
        }
      }
      files.push(file);
    }
  }
  return { sha, files, excluded };
}
