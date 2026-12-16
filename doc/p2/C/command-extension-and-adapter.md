# 角色 C · `Command` 扩展点、`dir` 适配器与回放素材核对清单

本文汇总角色 C（命令分发、`stats`、`dir` 与回放工具）在最终交付时对应题面与 [lab2-C/PLAN.md](../../../lab2-C/PLAN.md) 的代码级核对清单，所有路径、符号名与错误消息均核对自当前仓库源码与实测输出。

---

## 一、`Command` 扩展点清单（对应题面第 1 节交付物）

### 1.1 接口名称、所在文件与职责

| 接口 / 抽象类 | 定义文件 | 职责说明 |
|---|---|---|
| `CommandProvider` | [CommandProvider.ts](../../../src/application/CommandProvider.ts) | 命令扩展点主契约：声明只读元数据 `name`、`syntax`、`description`、`requiresDocument?: boolean`，以及同步解析入口 `parse(args, context): CommandExecutable`。 |
| `CommandExecutable` | [CommandProvider.ts](../../../src/application/CommandProvider.ts) | `parse` 返回的同步可执行命令对象：`execute(context: CommandExecutionContext): readonly string[]`。 |
| `CommandParseContext` | [CommandContext.ts](../../../src/application/CommandContext.ts) | 解析期作用域只读上下文：`commands(): readonly CommandDescription[]` 与 `shapes(): readonly ShapeTypeDescription[]`（供 `help` 等动态生成说明）。 |
| `CommandExecutionContext` | [CommandContext.ts](../../../src/application/CommandContext.ts) | 执行期作用域只读上下文：`root(): CommandNodeInfo`，隔离领域内部对象，仅向命令插件暴露画布只读树投影。 |
| `CommandNodeInfo` | [CommandContext.ts](../../../src/application/CommandContext.ts) | 只读树节点投影（`id: string \| null`、`kind`、`displayKind`、`container`、`children`），结构与交接约定 `NodeInfo` 兼容。 |
| `CommandDispatcherOptions` | [CommandDispatcher.ts](../../../src/application/CommandDispatcher.ts) | `CommandDispatcher` 构造配置 `{ commands?: readonly CommandProvider[]; readRoot?: () => CommandNodeInfo }`。 |
| `BuiltinCommandSpec`、`BuiltinCommandProvider`、`SessionCommandAdapter` | [BuiltinCommandProvider.ts](../../../src/application/BuiltinCommandProvider.ts)、[SessionCommandAdapter.ts](../../../src/application/SessionCommandAdapter.ts) | 包装 Phase 1 抽象基类 [Command](../../../src/application/Command.ts) 及其 19 条具体实现，将其适配为 `CommandProvider` / `CommandExecutable`。 |

### 1.2 内核与组合根调用位置（精确文件名与函数名）

| 模块 | 文件路径 | 调用函数 / 方法 | 具体行为 |
|---|---|---|---|
| 启动入口（组合根） | [main.ts](../../../src/bootstrap/main.ts) | 顶层模块入口 | 构造 `ShapeFactory`、`EditorSession`、`CommandDispatcher` 与 `CliShell` 并调用 `shell.run()`（A07 接线后于此注入 `defaultCommandProviders` + 插件命令及 `readRoot`）。 |
| CLI 传输层 | [CliShell.ts](../../../src/cli/CliShell.ts) | `CliShell.run` | 逐行经 `Tokenizer.tokenize` 分词后调用 `this.dispatcher.execute(tokens)`；捕获异常并写 `error: <message>\n` 到 `errorOutput`，主进程继续运行。 |
| 命令分发器构造与注册 | [CommandDispatcher.ts](../../../src/application/CommandDispatcher.ts) | `CommandDispatcher.constructor`、`CommandDispatcher.registerProviders` | 接收自定义 `commands` 或回退调用 `defaultCommandProviders(this.session, this.factory)`；遍历并校验每个 `CommandProvider` 契约，按注册顺序写入私有只读 `#providers`（`ReadonlyMap`）与 `#descriptions`。 |
| 命令查询接口 | [CommandDispatcher.ts](../../../src/application/CommandDispatcher.ts) | `CommandDispatcher.descriptions`、`CommandDispatcher.names`、`CommandDispatcher.has` | 对内/外只读暴露已注册命令描述、命令名列表及是否存在判断。 |
| 命令解析与执行 | [CommandDispatcher.ts](../../../src/application/CommandDispatcher.ts) | `CommandDispatcher.execute`、`CommandDispatcher.executeProvider`、`CommandDispatcher.parseWithScopedContext`、`CommandDispatcher.runWithScopedContext` | 空行/`#` 注释返回 `[]`；查表分发、检查 `requiresDocument` → `this.session.ensureDocument()`；创建并在 `finally` 关闭 `CommandParseContext` / `CommandExecutionContext`；强制同步调用 `provider.parse` 与 `executable.execute` 并返回冻结 `string[]`。 |
| 默认命令注册与动态 `help` | [defaultCommands.ts](../../../src/application/defaultCommands.ts) | `defaultCommandProviders`、`registerDefaultCommands`、`builtinSpecs` | 生成并注册 Phase 1 全部 19 条内置 `BuiltinCommandProvider`；`help` 的 `parse` 函数从 `context.commands()` 与 `context.shapes()` 读取实时命令与图形列表传入 `HelpCommand.parse`（[HelpCommand.ts](../../../src/application/HelpCommand.ts)）。 |

### 1.3 已有实现清单

- **内置默认命令（19 条，[defaultCommands.ts](../../../src/application/defaultCommands.ts)）**：`init`、`read`、`save`、`canvas`、`create`、`delete`、`move`、`scale`、`set`、`group`、`ungroup`、`addto`、`front`、`back`、`tree`、`show`、`help`、`undo`、`redo`。
- **可选命令插件 `stats`（[plugins/stats/](../../../plugins/stats/)）**：`StatsPlugin` → `StatsCommandProvider` + `StatsCommand`，声明 `"contributes": { "commands": ["stats"] }`。
- **可选命令插件 `dir`（[plugins/dir/](../../../plugins/dir/)）**：`DirPlugin` → `DirCommandProvider` + `DirCommand`，声明 `"contributes": { "commands": ["dir"] }`，经 `DirectoryPort` + `NodeDirectoryAdapter` 读取进程工作目录。

### 1.4 禁用可选命令插件时的行为

- 仅传入默认 19 条命令（或启用 `CommandDispatcher` 默认参数不加可选插件）时，`CLI` 正常启动；`help` 仅按 Phase 1 原始顺序列出 19 条内置命令。
- 对 Phase 1 §6 会话 [tools/replay/sessions/phase1-basic/input.txt](../../../tools/replay/sessions/phase1-basic/input.txt) 运行禁用可选插件入口，退出码、`stdout`（`1079` 字节）与 `stderr`（`106` 字节）与 Phase 1 `final` 标签（`9a797701ca09756ccd634caa7d82cc9ce0ca34cd`）**逐字节一致**。
- 在禁用插件下输入 `stats` 或 `dir`（以及未注册名称或 JS 原型键名如 `toString`、`__proto__`），统一抛出 `InputError('unknown command: <name>')`，CLI 标准错误输出 `error: unknown command: <name>`，不改变文档状态或退出进程。

### 1.5 违反契约时的 framework 报错（核对自 [CommandDispatcher.ts](../../../src/application/CommandDispatcher.ts) 与 [CliShell.ts](../../../src/cli/CliShell.ts)）

| 违约场景 | 检查位置（函数） | 内核抛出异常与精确消息 | CLI `stderr` 输出说明 |
|---|---|---|---|
| 构造 `options` 为 `null` 或非对象 | `CommandDispatcher.constructor` | `InputError`: `invalid command dispatcher options` | 启动期装配失败 |
| `readRoot` 已传入但非函数 | `CommandDispatcher.constructor` | `InputError`: `document root reader must be a function` | 启动期装配失败 |
| `commands` 列表非数组 | `CommandDispatcher.registerProviders` | `InputError`: `command providers must be an array` | 启动期装配失败 |
| `provider` 为 `null`、数组或非对象 | `CommandDispatcher.registerProviders` | `InputError`: `invalid command provider` | 启动期装配失败 |
| `provider.name` 非字符串或空白 | `CommandDispatcher.registerProviders` | `InputError`: `command name must not be empty` | 启动期装配失败 |
| `commands` 内存在重复命令名 | `CommandDispatcher.registerProviders` | `InputError`: `duplicate command: <name>` | （A06 宿主同类别重名在 `PluginHost` 侧按 `error: duplicate registration: commands/<name>` 拒绝并回滚） |
| `provider.syntax` 非字符串或空白 | `CommandDispatcher.registerProviders` | `InputError`: `command <name> syntax must not be empty` | 启动期装配失败 |
| `provider.description` 非字符串或空白 | `CommandDispatcher.registerProviders` | `InputError`: `command <name> description must not be empty` | 启动期装配失败 |
| `provider.requiresDocument` 存在但非布尔值 | `CommandDispatcher.registerProviders` | `InputError`: `command <name> requiresDocument must be a boolean` | 启动期装配失败 |
| `provider.parse` 不是函数 | `CommandDispatcher.registerProviders` | `InputError`: `command <name> parse must be a function` | 启动期装配失败 |
| 调用未注册命令 | `CommandDispatcher.executeProvider` | `InputError`: `unknown command: <name>` | `error: unknown command: <name>` |
| `requiresDocument: true` 但无活动文档 | `CommandDispatcher.executeProvider` → `EditorSession.ensureDocument` | `InputError`: `no document. use 'init' or 'read' first`（在调用 `parse` 前拦截） | `error: no document. use 'init' or 'read' first` |
| `parse` 返回 Promise 或 thenable | `CommandDispatcher.executeProvider`（结合 `isAsyncLike`） | 吞掉潜在 rejection 后抛 `InputError`: `command <name> parse must be synchronous` | `error: command <name> parse must be synchronous` |
| `parse` 返回 `null`/数组/非对象或缺少 `execute` 函数 | `CommandDispatcher.executeProvider`（结合 `isExecutable`） | `InputError`: `command <name> parse must return a command` | `error: command <name> parse must return a command` |
| `execute` 返回 Promise 或 thenable | `CommandDispatcher.executeProvider`（结合 `isAsyncLike`） | 吞掉潜在 rejection 后抛 `InputError`: `command <name> execute must be synchronous` | `error: command <name> execute must be synchronous` |
| `execute` 返回非数组、稀疏数组或含非字符串项 | `CommandDispatcher.executeProvider`（结合 `isStringArray`） | `InputError`: `command <name> must return string lines` | `error: command <name> must return string lines` |
| `parse` 结束后继续调用 `context.commands()` 或 `shapes()` | `CommandDispatcher.parseWithScopedContext` | `InputError`: `command parse context is closed` | `error: command parse context is closed` |
| `execute` 结束后继续调用 `context.root()` | `CommandDispatcher.runWithScopedContext` | `InputError`: `command execution context is closed` | `error: command execution context is closed` |
| 未注入 `readRoot` 却调用 `context.root()` | `CommandDispatcher.runWithScopedContext` | `InputError`: `document root reader is not configured` | `error: document root reader is not configured` |

---

## 二、`dir` 适配器模式与格式策略核对（核对自 [plugins/dir/](../../../plugins/dir/)）

### 2.1 适配器模式角色对应

| 适配器模式角色 | 文件路径 | 符号 / 模块 | 职责与边界 |
|---|---|---|---|
| **Target（目标接口）** | [DirPorts.ts](../../../plugins/dir/src/DirPorts.ts) | `DirectoryPort`（含 `DirectoryEntry`、`DirectoryEntryKind`） | 向命令业务暴露平台无关的 `currentPath(): string` 与 `readEntries(path: string): readonly DirectoryEntry[]`。 |
| **Adaptee（被适配者）** | Node 运行时 | `node:fs` (`readdirSync`)、`process.cwd()` | 提供底层 OS 目录读取（`Dirent`）与进程工作目录查询。 |
| **Adapter（适配器）** | [NodeDirectoryAdapter.ts](../../../plugins/dir/src/NodeDirectoryAdapter.ts) | `NodeDirectoryAdapter` | 实现 `DirectoryPort`；调用 `readdirSync(path, { withFileTypes: true })` 并将每个 `Dirent` 映射为冻结的 `DirectoryEntry`，同时过滤 `.` 与 `..`。 |
| **Client（调用方）** | [DirCommand.ts](../../../plugins/dir/src/DirCommand.ts)、[DirCommandProvider.ts](../../../plugins/dir/src/DirCommandProvider.ts) | `DirCommand`、`DirCommandProvider` | 只依赖 `DirectoryPort` 接口完成排序、双空格格式化、空目录提示与失败报错转换，可零改动注入内存替身或真实适配器。 |

### 2.2 符号链接策略、特殊项、双空格核对与不变性

- **符号链接与特殊项策略**：`NodeDirectoryAdapter` 采用 `readdirSync(path, { withFileTypes: true })` 基于 `Dirent` 自身类型分类，**不 `stat`/追随符号链接目标、不递归遍历**；所有符号链接（含指向目录、文件及断链）统一输出 `[LINK]  <name>`，其余特殊文件（如 FIFO、Socket、设备节点）输出 `[OTHER]  <name>`。
- **分组与排序规则**：顺序为 `[DIR]` → `[FILE]` → `[LINK]` → `[OTHER]`，同组内按名称 Unicode 码点升序稳定排序；保留以 `.` 开头的隐藏项，过滤 `.` 与 `..`；空目录输出 `(empty directory)`。
- **正文规则 vs 题面代码样例差异核对**：题面 2.2 正文明确要求「目录和普通文件分别使用 `[DIR]`、`[FILE]` 标记，**标记后用两个空格连接名称**」，而示例块第 152 行写作 `[FILE] demo.svg`（仅一个空格）。实现严格按照正文规则统一对所有标记输出**两个空格**（如 `[DIR]  docs`、`[FILE]  demo.svg`），已在 [plugins/dir/README.md](../../../plugins/dir/README.md) 与测试中显式说明。
- **无文档、失败恢复与状态不变性**：`requiresDocument = false`，未 `init`/`read` 即可使用；`read`/`save` 不修改 `process.cwd()`；目录不可读时抛出 `cannot read directory: <path>`（经 CLI 错误通道输出 `error: cannot read directory: <path>`），参数非法抛出 `usage: dir`，两者均保持文档、dirty 状态、undo/redo 栈与 IO 撤销屏障不变，随后命令继续正常执行。

---

## 三、三类回放素材核对摘要（对应题面第 6 节与 C06）

1. **纯输入与预期分离检查**：[phase1-basic/input.txt](../../../tools/replay/sessions/phase1-basic/input.txt)、[box-workflow/input.txt](../../../tools/replay/sessions/box-workflow/input.txt)、[new-commands/input.txt](../../../tools/replay/sessions/new-commands/input.txt) 三份输入文件均只包含命令与整行 `#` 注释，不含 `svg>` 提示符或示例输出；初始工作目录文件（`fixture/`）与预期参考输出（`expected.stdout.txt` / `expected.stderr.txt` / `expected.md`）独立存放。
2. **日志不污染工作目录检查**：`tools/replay/compare.mjs` 默认把产物写入 `os.tmpdir()` 临时目录，并强制拒绝落在 `cwd` 或 `fixtureDir` 内部的 `--log-dir`（退出码 `2`），保证 `dir` 在整场回放前后观察到的目录内容固定不变。
3. **预验证与 A09 对接状态**：
   - `phase1-basic`：已在 Node `v22.24.0` 下对照 `refs/tags/final^{commit}`（`9a797701ca09756ccd634caa7d82cc9ce0ca34cd`）实测逐字节一致（`MATCH`）；
   - `new-commands`：已用角色 C 测试装配入口（`tests/p2/C/replayHarness.ts` 加载 `plugins/stats` + `plugins/dir`）实测自比 `MATCH`、输出 6 次 `stats` 与 3 次不变 `dir`；
   - `box-workflow`：已在 `tools/replay` 下以替身入口验证通道与单空格检出（偏移 5 退 1），**待 A09 组装 D 的 `box` 与 E 的标签插件后用真实双入口复验**。
