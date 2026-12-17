# Session 1 (`phase1-basic`) 预期输出与 `final` 逐字节基线核对

本目录将纯输入命令放在 [input.txt](input.txt)（不含 `svg>` 提示符与示例输出），初始 SVG 文件放在 [fixture/other.svg](fixture/other.svg)（原样拷贝自 `examples/other.svg`），真实预期流保存在 [expected.stdout.txt](expected.stdout.txt) 与 [expected.stderr.txt](expected.stderr.txt)。

## 与 `final`（`9a797701ca09756ccd634caa7d82cc9ce0ca34cd`）实测对照结果

使用临时分离工作树检出 `refs/tags/final^{commit}`（`9a797701ca09756ccd634caa7d82cc9ce0ca34cd`），通过 `tools/replay/compare.mjs` 以隔离复制的工作目录运行 [input.txt](input.txt)，与当前仓库构建入口 `node dist/bootstrap/main.js` 逐字节比对：

- **比较器退出码**：`0`（`MATCH`）
- **输入字节长度**：`420` 字节
- **进程退出状态 / 信号**：`0` vs `0`（`signal: null` vs `null`）
- **`stdout`（[expected.stdout.txt](expected.stdout.txt)）**：`1079` 字节，SHA-256 `bac2812f71d13d18d60fd5870f18b37a9214ebfddf53dd729997317302893da2`（零字节差异）
- **`stderr`（[expected.stderr.txt](expected.stderr.txt)）**：`106` 字节，SHA-256 `fafb518382996d2465b20b0cc5d08906277464707621725505b4368bf26f1f89`（两条预期业务错误：`cannot group a container into its own descendant: markers`、`undo not allowed after io command`；进程未退出，零字节差异）

> 注：以上统计直接来自 Node 22.24.0 下 `tools/replay/compare.mjs --json` 对 `final` 与当前 `dist/bootstrap/main.js` 的真实运行输出。

## 复现命令

### 1. 用角色 C 当前入口复验 `phase1-basic`（禁用可选插件）

```sh
npm run build
node tools/replay/compare.mjs \
  --cmd-a "node dist/bootstrap/main.js" \
  --cmd-b "node --import ./node_modules/tsx/dist/loader.mjs ./tests/p2/C/replayHarness.ts --disable-plugins" \
  --input tools/replay/sessions/phase1-basic/input.txt \
  --fixture-dir tools/replay/sessions/phase1-basic/fixture
```

### 2. 对照原始 `final` 提交复验（临时工作树在仓库外创建并在完成后清理）

```sh
git worktree add --detach /tmp/svg-final-verify 'refs/tags/final^{commit}'
ln -s "$(pwd)/node_modules" /tmp/svg-final-verify/node_modules
node tools/replay/compare.mjs \
  --cmd-a-json "[\"$(command -v node)\",\"--import\",\"$(pwd)/node_modules/tsx/dist/loader.mjs\",\"/tmp/svg-final-verify/src/bootstrap/main.ts\"]" \
  --cmd-b "node dist/bootstrap/main.js" \
  --input tools/replay/sessions/phase1-basic/input.txt \
  --fixture-dir tools/replay/sessions/phase1-basic/fixture
rm -f /tmp/svg-final-verify/node_modules
git worktree remove --force /tmp/svg-final-verify
```

### 3. A09 禁用新增可选插件时的双装配对比命令

```sh
node tools/replay/compare.mjs \
  --cmd-a "node dist/bootstrap/main.js" \
  --cmd-b "node dist/bootstrap/main.js --config plugins.empty.config.json" \
  --input tools/replay/sessions/phase1-basic/input.txt \
  --fixture-dir tools/replay/sessions/phase1-basic/fixture
```
