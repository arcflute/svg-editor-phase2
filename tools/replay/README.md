# tools/replay 黑盒字节比较器与三类回放素材

用于对比任意两个 CLI 启动命令在相同输入与初始工作目录前提下的黑盒输出，校验：

- 进程退出码与终止信号是否一致
- `stdout` 原始字节是否逐字节相同（精确检出单个空格、行尾换行符等微小差异）
- `stderr` 原始字节是否逐字节相同

所有比较报告与原始字节流产物（`a.stdout.bin`、`b.stdout.bin`、`a.stderr.bin`、`b.stderr.bin`、`report.json`）均写入**工作目录之外**的日志目录；工具强制拒绝位于 `cwd` 或其子目录内的 `--log-dir`，避免日志污染 `dir` 命令输出结果。

## 参数说明

| 参数 | 说明 |
|---|---|
| `--cmd-a <command>` / `--cmd-a-json <json-array>` | 启动命令 A（如 `"node dist/bootstrap/main.js"`） |
| `--cmd-b <command>` / `--cmd-b-json <json-array>` | 启动命令 B（如 `"node dist/bootstrap/main.js --config plugins.config.json"`） |
| `--input <file>` | 会话输入文件路径（原始字节传入 stdin；缺省从标准输入读取） |
| `--empty-input` | 传入 0 字节 stdin |
| `--cwd <dir>` | 两个命令共用的工作目录（只读场景下使用） |
| `--fixture-dir <dir>` | 将固定目录各自复制到临时隔离工作目录分别运行 A 与 B（含 `save` 写操作时推荐） |
| `--log-dir <dir>` | 外部日志输出目录（禁止与 `cwd` 相同或位于其内部；省略时自动在系统临时目录创建） |
| `--timeout <ms>` | 单次子进程超时（毫秒，默认 `15000`） |
| `--json` | 以 JSON 输出对比结果 |

## 退出码

- `0`：退出状态、信号、`stdout` 与 `stderr` 全量逐字节一致
- `1`：退出状态、信号、`stdout` 或 `stderr` 任一项存在差异
- `2`：参数非法、日志目录位于 `cwd` 内、文件不存在或子进程启动/执行报错

## 三类回放素材（纯输入与预期分离）

每组素材的 `input.txt` 只保留命令与整行 `#` 注释（无 `svg>` 提示符或示例输出）；初始工作目录文件与预期结果分开保存在各自 `fixture/` 与 `expected.*` 中：

| 会话目录 | 覆盖场景 | 纯输入文件 | 初始夹具目录 | 预期参考与复现说明 |
|---|---|---|---|---|
| `tools/replay/sessions/phase1-basic/` | Phase 1 §6 基础兼容性会话（禁用新增插件对照 `final`） | `input.txt` | `fixture/`（含 `other.svg`） | `expected.stdout.txt`、`expected.stderr.txt`、`expected.md` |
| `tools/replay/sessions/box-workflow/` | Phase 1 §6.1 版本 B `box` 流程图（供 A09 双装配对照） | `input.txt` | `fixture/`（含 `workdir.txt`） | `expected.md` |
| `tools/replay/sessions/new-commands/` | 新增命令 `stats` 与 `dir` 会话（排序、隐藏项、只读、历史不变） | `input.txt` | `fixture/`（含 `.hidden-note`、`demo.svg`、`docs/sample.svg`、`plugins/stub.txt`） | `expected.md` |

## 自测与三类会话复现命令

请在仓库根目录使用 Node.js 22.15+（22.x）运行：

```sh
# 1. 比较器自带单元测试
node --test tools/replay/compare.test.mjs

# 2. 构建后用 phase1-basic 对比默认 CLI 与禁用插件装配（并与 expected.stdout.txt / final 一致）
npm run build
node tools/replay/compare.mjs \
  --cmd-a "node dist/bootstrap/main.js" \
  --cmd-b "node --import ./node_modules/tsx/dist/loader.mjs ./tests/p2/C/replayHarness.ts --disable-plugins" \
  --input tools/replay/sessions/phase1-basic/input.txt \
  --fixture-dir tools/replay/sessions/phase1-basic/fixture

# 3. 用角色 C 测试装配运行含真实 stats/dir 插件的 new-commands 会话
node tools/replay/compare.mjs \
  --cmd-a "node --import ./node_modules/tsx/dist/loader.mjs ./tests/p2/C/replayHarness.ts --mode a" \
  --cmd-b "node --import ./node_modules/tsx/dist/loader.mjs ./tests/p2/C/replayHarness.ts --mode b" \
  --input tools/replay/sessions/new-commands/input.txt \
  --fixture-dir tools/replay/sessions/new-commands/fixture

# 4. box-workflow 当前用替身验证对比器通道，A09 联调时切换为真实双入口
node tools/replay/compare.mjs \
  --cmd-a-json '["node","-e","process.stdout.write(\"g#n1 (box)\\n\")"]' \
  --cmd-b-json '["node","-e","process.stdout.write(\"g#n1 (box)\\n\")"]' \
  --input tools/replay/sessions/box-workflow/input.txt \
  --fixture-dir tools/replay/sessions/box-workflow/fixture
```

### A09 真实双装配对比命令（方式 A vs 方式 B `--config`）

组长完成 A07–A09 装配后，对三组素材统一传入方式 A（默认代码装配）与方式 B（`--config plugins.config.json`）：

```sh
npm run build
npm --prefix plugins/stats run build
npm --prefix plugins/dir run build

# 分别替换 --input 与 --fixture-dir 执行 phase1-basic（需禁用新增插件对照 final）、box-workflow、new-commands
node tools/replay/compare.mjs \
  --cmd-a "node dist/bootstrap/main.js" \
  --cmd-b "node dist/bootstrap/main.js --config plugins.config.json" \
  --input tools/replay/sessions/new-commands/input.txt \
  --fixture-dir tools/replay/sessions/new-commands/fixture
```
