import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { countLines, loadMapping, readSnapshot } from './snapshot.ts'

let repo: string
let base: string
let head: string
const source = 'src/domain/核心 文件.ts'
const ignored = [
  'tests/helper.ts', 'plugins/box/test/activation.test.ts', 'extensions/svg-outline/tests/helper.ts',
  'src/domain/a.test.ts', 'src/domain/types.d.ts', 'vitest.config.ts',
  'plugins/box/node_modules/pkg/index.ts', 'extensions/svg-outline/dist/app.js',
  'docs/metrics/report.ts', 'tools/metrics/lines.ts',
]
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))

function git(...args: string[]) {
  return execFileSync('git', [
    '-c', 'user.name=Metrics Test', '-c', 'user.email=metrics@example.invalid',
    '-c', 'commit.gpgSign=false', '-c', 'core.autocrlf=false', ...args,
  ], {
    cwd: repo, encoding: 'utf8',
    env: { ...env, GIT_CONFIG_GLOBAL: join(repo, 'no-config'), GIT_CONFIG_NOSYSTEM: '1' },
  }).trim()
}

function write(path: string, text: string) {
  const file = join(repo, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
  return file
}

function cli(...args: string[]) {
  return spawnSync(process.execPath, [
    '--experimental-strip-types', join(import.meta.dirname, 'lines.ts'), '--repo', repo, ...args,
  ], { encoding: 'utf8', env })
}

beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), '指标 测试-'))
  git('init', '-q')
  write(source, 'function step(x: boolean) {\r\n  return x }')
  write('src/domain/removed.ts', 'const old = () => 0\n')
  git('add', '-A')
  git('commit', '-qm', 'baseline')
  base = git('rev-parse', 'HEAD')
  git('tag', '-a', 'baseline', '-m', 'annotated baseline')

  rmSync(join(repo, 'src/domain/removed.ts'))
  write(source, 'function step(x: boolean) {\r\n  if (x) return 1\r\n  return 0 }\r\n')
  write('src/bootstrap/main.ts', 'const main = () => 1\n')
  write('plugins/box/src/index.ts', 'function box(x) { return x ? 1 : 0 }')
  write('extensions/svg-outline/src/extension.ts', 'function show(x) {\n  return x ?? 1 }\n')
  write('unknown/new.ts', 'const other = () => 0')
  for (const path of ignored) write(path, 'const excluded = ;\n')
  write('src/domain/binary.ts', 'a\0b')
  git('add', '-A')
  git('commit', '-qm', 'candidate')
  head = git('rev-parse', 'HEAD')
  write(source, 'const dirty = ;')
  write('src/domain/untracked.ts', 'dirty')
}, 20_000)

afterAll(() => {
  if (repo) rmSync(repo, { recursive: true, force: true })
})

it('空文件计零行，注释、空行和混合换行按物理行统计', () => {
  expect(countLines('')).toBe(0)
  expect(countLines('// 注释\r\n\r第二行\n')).toBe(3)
})

it('解析附注标签，按提交读取 CRLF 和无末尾换行的文件', () => {
  const snapshot = readSnapshot(repo, 'baseline')
  expect(snapshot.sha).toBe(base)
  expect(snapshot.files).toHaveLength(2)
  expect(snapshot.files).toContainEqual(expect.objectContaining({ path: source, group: 'core', lines: 2 }))
  expect(snapshot.files).toContainEqual(expect.objectContaining({ path: 'src/domain/removed.ts', lines: 1 }))
})

it('按路径分列扩展和未分类文件，排除非生产文件、已删除文件与工作区变化', () => {
  const { sha, files, excluded } = readSnapshot(repo, 'HEAD')
  expect(sha).toBe(head)
  expect(Object.fromEntries(files.map(f => [f.path, [f.group, f.lines]]))).toEqual({
    [source]: ['core', 3],
    'src/bootstrap/main.ts': ['assembly', 1],
    'plugins/box/src/index.ts': ['plugin', 1],
    'extensions/svg-outline/src/extension.ts': ['extension', 2],
    'unknown/new.ts': ['unclassified', 1],
  })
  expect(files.every(f => f.role.trim().length > 0)).toBe(true)
  expect([...excluded.values()].reduce((n, count) => n + count, 0)).toBe(ignored.length + 1)
})

it('外部映射中精确文件优先于父目录', () => {
  const file = write('分类.json', JSON.stringify({ 'src/': 'core', [source]: 'assembly' }))
  const { files } = readSnapshot(repo, head, loadMapping(file))
  expect(files.find(f => f.path === source)?.group).toBe('assembly')
  expect(files.find(f => f.path === 'src/bootstrap/main.ts')?.group).toBe('core')
})

it('拒绝空映射、未知分类名及把扩展计入 CLI 的映射', () => {
  expect(() => loadMapping(write('empty.json', '{}'))).toThrow()
  expect(() => loadMapping(write('invalid.json', '{"src/":"other"}'))).toThrow()
  expect(() => loadMapping(write('conflict.json', '{"extensions/":"core"}'))).toThrow()
})

it('命令行报告记录两个提交和 CLI 合计', () => {
  const out = join(repo, '统计 结果.md')
  const result = cli('--base', 'baseline', '--head', 'HEAD', '--out', out)
  expect(result.status, result.stderr).toBe(0)
  const report = readFileSync(out, 'utf8')
  expect(report).toContain(base)
  expect(report).toContain(head)
  expect(report).toContain('| **CLI 合计** | 2 | 3 | +1 | 3 | 5 | +2 |')
  expect(report).toContain('| VS Code 扩展 | 0 | 1 | +1 | 0 | 2 | +2 |')
  expect(report).toContain('| src/domain/removed.ts | 待补充职责 | 1 | — | -1 |')
  expect(report).toContain('| 未分类 | 0 | 1 | +1 | 0 | 1 | +1 |')
  expect(report).toContain('| 指标脚本及报告 | 0 | 2 |')
}, 15_000)

it('圈复杂度只读取已提交源码，按分类计算增删和净变化', () => {
  const result = cli('--base', 'baseline', '--head', head, '--complexity')
  expect(result.status, result.stderr).toBe(0)
  expect(result.stdout).toContain('| **CLI 合计** | 2 | 0 | 2 | 3 | 2 | 5 | +3 |')
  expect(result.stdout).toContain('| 插件 | 0 | 0 | 0 | 1 | 1 | 2 | +2 |')
  expect(result.stdout).toContain('| VS Code 扩展 | 0 | 0 | 0 | 1 | 1 | 2 | +2 |')
  expect(result.stdout).toContain('| 未分类 | 0 | 0 | 0 | 1 | 0 | 1 | +1 |')
  expect(result.stdout).toContain('| src/domain/removed.ts | 待补充职责 | 1 | — | -1 | 1 | — | -1 |')
  expect(result.stdout).toContain('| ' + source + ' | 待补充职责 | 2 | 3 | +1 | 1 | 2 | +1 |')
}, 20_000)

it('反向比较也使用外部映射，两次读取同一提交所得增量为零', () => {
  const map = write('custom.json', JSON.stringify({ 'src/': 'core', 'unknown/': 'plugin' }))
  const reverse = cli('--base', head, '--head', base, '--complexity', '--map', map)
  expect(reverse.status, reverse.stderr).toBe(0)
  expect(reverse.stdout).toContain('| **CLI 合计** | 3 | 1 | 4 | 2 | 0 | 2 | -2 |')
  expect(reverse.stdout).toContain('| 插件 | 1 | 0 | 1 | 0 | 0 | 0 | -1 |')
  const same = cli('--base', base, '--head', 'baseline', '--complexity')
  expect(same.status, same.stderr).toBe(0)
  expect(same.stdout).toContain('| **CLI 合计** | 2 | 0 | 2 | 2 | 0 | 2 | 0 |')
}, 30_000)

it('无效的候选 ref 使脚本非零退出并保留原报告', () => {
  const out = write('保留.md', '原有内容')
  const result = cli('--base', base, '--head', 'missing-ref', '--out', out)
  expect(result.status).toBeGreaterThan(0)
  expect(result.stderr.trim()).not.toBe('')
  expect(readFileSync(out, 'utf8')).toBe('原有内容')
})
