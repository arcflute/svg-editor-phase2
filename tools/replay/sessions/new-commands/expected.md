# Session 3 (`new-commands`) 预期输出与复现说明

本目录将纯输入命令放在 [input.txt](input.txt)，将只读固定工作目录夹具放在 [fixture/](fixture/)，预期输出与复现命令保存在本文件中。比较器运行时的日志目录（`--log-dir` 或默认 `os.tmpdir()` 临时目录）严格位于工作目录之外，保证工作目录内容自始至终保持不变。

## 固定目录 [fixture/](fixture/) 结构与三次 `dir` 预期输出

`fixture/` 的直接子项固定为 `.hidden-note`、`demo.svg`、`docs/`、`plugins/`（含 `docs/sample.svg` 与 `plugins/stub.txt`）。未初始化前、删除图形后以及执行 `read docs/sample.svg` 之后，三次 `dir` 的 `stdout` 片段均须完全一致：

```text
[DIR]  docs
[DIR]  plugins
[FILE]  .hidden-note
[FILE]  demo.svg
```

规则核对：目录在前、文件在后，隐藏文件 `.hidden-note` 保留且 `.`/`..` 过滤，组内按 Unicode 码点升序排列，每个标记后均为**两个空格**。

## 预期错误输出（`stderr`）

在执行 `init` / `read` 之前调用 `stats`（第 2 条有效命令），`stderr` 输出：

```text
error: no document. use 'init' or 'read' first
```

其余命令均正常执行，会话结束退出码为 `0`。

## 动态 `help` 与六次 `stats` 预期输出

1. `help`：列出全部 19 条内置命令后，按注册顺序追加：
   - `  stats — show shape statistics`
   - `  dir — list current directory`
   （注：若 A09 同时启用 `box` 等图形插件，`Built-in create forms:` 段也会包含对应图形行；双装配只需保持插件集合、顺序与选项一致即可逐字节匹配。）
2. 空画布 `init 800 600` 后 `stats`：
   `(total 0, containers 0)`
3. 创建 `outer(c1, t1, r2)`、`r1`、`emptyGroup` 后 `stats`（按深度优先首次出现顺序，仅 `g` 计入 `containers` 且 `emptyGroup` 也计入）：
   `circle: 1  text: 1  rect: 2  (total 4, containers 2)`
4. `delete r2` 后 `stats`：
   `circle: 1  text: 1  rect: 1  (total 3, containers 2)`
5. `undo` 后 `stats`（验证前序 `stats` 与 `dir` 未污染 undo 栈，仍可直接撤销 `delete r2`）：
   `circle: 1  text: 1  rect: 2  (total 4, containers 2)`
6. `redo` 后 `stats`：
   `circle: 1  text: 1  rect: 1  (total 3, containers 2)`
7. `read docs/sample.svg` 后 `stats`（同时验证后续 `dir` 仍列出根工作目录而非 `docs/`）：
   `rect: 1  text: 1  circle: 1  (total 3, containers 1)`

## 复现命令

### 1. 当前 C06 阶段用角色 C 测试装配对比（含真实 `plugins/stats` + `plugins/dir`）

```sh
node tools/replay/compare.mjs \
  --cmd-a "node --import ./node_modules/tsx/dist/loader.mjs ./tests/p2/C/replayHarness.ts --mode a" \
  --cmd-b "node --import ./node_modules/tsx/dist/loader.mjs ./tests/p2/C/replayHarness.ts --mode b" \
  --input tools/replay/sessions/new-commands/input.txt \
  --fixture-dir tools/replay/sessions/new-commands/fixture
```

如使用只读 `--cwd tools/replay/sessions/new-commands/fixture` 共享同一目录运行：由于 `--log-dir` 默认创建在 `os.tmpdir()` 下，外部日志同样不会进入该夹具目录，原目录文件列表完全不变。

### 2. A09 真实双装配对比命令（方式 A vs 方式 B `--config`）

```sh
npm run build
npm --prefix plugins/stats run build
npm --prefix plugins/dir run build
node tools/replay/compare.mjs \
  --cmd-a "node dist/bootstrap/main.js" \
  --cmd-b "node dist/bootstrap/main.js --config plugins.config.json" \
  --input tools/replay/sessions/new-commands/input.txt \
  --fixture-dir tools/replay/sessions/new-commands/fixture
```
