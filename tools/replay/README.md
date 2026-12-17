# tools/replay 黑盒字节比较器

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

## 用法与自测

运行比较器自带单元测试：

```sh
node --test tools/replay/compare.test.mjs
```

A09 双装配回放示例（日志自动写入系统临时目录，不污染当前工作目录）：

```sh
node tools/replay/compare.mjs \
  --cmd-a "node dist/bootstrap/main.js" \
  --cmd-b "node dist/bootstrap/main.js --config plugins.config.json" \
  --input examples/transcript.commands.txt \
  --fixture-dir examples
```
