# C 角色交接记录

**当前状态**　C02（迁移旧 19 条内置命令并接入动态 `help`）已完成本地实现、单元测试、回归与 CLI SHA-256 验证，[PR #26](https://github.com/arcflute/svg-editor-phase2/pull/26) 已创建（`p2/C/02-builtin-commands` → `p2/C/01-command-dispatcher`，`createdAt` 为北京时间 `2026-12-16 14:13:21`）并完成回填。待满 20 分钟间隔（不早于北京时间 `2026-12-16 14:33:21`）后进入 **C03**（独立 `plugins/stats/` 包）。

## C01 · 通用命令注册分发

| 项目 | 记录 |
|---|---|
| 成员与角色 | `crazykunkun`（本地 Git 作者 `linyc`），角色 C（命令分发、stats、dir 与回放工具） |
| 本步编号 | C01（通用命令注册分发，验证替身注册与未知命令） |
| 分支与目标 | `p2/C/01-command-dispatcher` → `develop` |
| 父基线 | `1cdd4c231d9ecf05c8f7e09989fc2a2ddbfc0558`（A01 合并提交；已核实 `final` 标签 `4181ae0f487f7a4d9e4937b5fdf1d1ada356d9de` 解析提交 `9a797701ca09756ccd634caa7d82cc9ce0ca34cd` 为其祖先且位于 `origin/develop` 第一父链） |
| 实现提交 SHA | `9ff9ecc158704112025eb8659497e5f4f108b783` |
| 依赖 PR | 无前置待合 PR（直接基于已合入的 A01 统一起点） |
| 改动文件 | `src/application/CommandContext.ts`（新增）、`src/application/CommandProvider.ts`（新增）、`src/application/CommandDispatcher.ts`（修改）、`tests/p2/C/FakeCommand.ts`（新增）、`tests/p2/C/FakeCommandProvider.ts`（新增）、`tests/p2/C/CommandDispatcher.test.ts`（新增）、`doc/p2/C/HANDOFF.md`（本文件） |
| 上一 PR 与最早允许时间 | 已查询 `arcflute/svg-editor-phase2` 与 `arcflute/dsh-plugin` 两个仓库中 `crazykunkun` 全部状态 PR，均无历史记录，首次可直接创建 |
| 本次 PR URL 与创建时间 | [#25](https://github.com/arcflute/svg-editor-phase2/pull/25) · `2026-12-16 13:44:15`（UTC+8，GitHub `createdAt` 为 `2026-12-16T05:44:15Z`）；下一次新建 PR 最早北京时间：`2026-12-16 14:04:15`（UTC+8，须再查两库最新记录） |
| 首次远端回读 | `OPEN`、非草稿，`develop` ← `p2/C/01-command-dispatcher`，初始 head 为 `d58e671bee53d8b4a2f3e5a0c6ec2a9e5895f399`，7 个变更文件含 `doc/p2/C/HANDOFF.md`（不含 `lab2-C/`）。回填提交仅更新本文件 |

### 本次功能与验收条件

1. 在应用层内核新增命令扩展点端口 [CommandContext.ts](../../../src/application/CommandContext.ts) 与 [CommandProvider.ts](../../../src/application/CommandProvider.ts)，由内核定义 `CommandProvider`、`CommandExecutable`、`CommandParseContext`、`CommandExecutionContext` 与只读投影 `CommandNodeInfo`。
2. 重构 [CommandDispatcher.ts](../../../src/application/CommandDispatcher.ts)，支持按传入的 `CommandProvider` 列表（或 `CommandDispatcherOptions`）进行通用命令注册与分发；同时在不传 `commands` 时保留 Phase 1 原 19 条内置命令默认表，确保现有 `main.ts` 及全部已有回归测试兼容通过。
3. 验收行为已覆盖：
   - 空提供者表 `[]` 时，`names()` / `descriptions()` 均为空，所有内置命令（`init`、`help`、`tree`）及未知命令 / 原型键名（`stats`、`dir`、`toString`、`constructor`、`__proto__` 等）均报 `error: unknown command: <name>`（由 `InputError` 经 `CliShell` 错误通道输出）。
   - 替身提供者与可执行命令保持接收者 `this`、冻结参数快照及引号标记，区分大小写，空输入行或整行 `#` 注释返回空列表。
   - `requiresDocument: true` 在调用 `parse` 前执行无文档守卫（`no document. use 'init' or 'read' first`）；查询/只读命令成功或抛错均不修改文档树与历史栈。
   - 作用域化的 `CommandParseContext` 与 `CommandExecutionContext` 在 `parse` / `execute` 返回或抛错后立即关闭，迟到调用报 `command parse context is closed` / `command execution context is closed`；未配置 `readRoot` 时调用 `context.root()` 报 `document root reader is not configured`。
   - 注册期校验并拒绝重复命令名、空/空白/非字符串字段、非布尔 `requiresDocument`、非函数 `parse` 与无效选项对象；执行期拒绝异步 `Promise`/thenable 返回值及非命令对象、非字符串数组或稀疏数组返回值。

### 公开接口与调用示例

- `src/application/CommandContext.ts`：
  - `CommandNodeInfo`：只读节点投影（`id: string | null`、`kind`、`displayKind`、`container`、`children`），结构与团队交接约定 `NodeInfo` 一致。
  - `CommandParseContext`：`commands(): readonly CommandDescription[]`、`shapes(): readonly ShapeTypeDescription[]`。
  - `CommandExecutionContext`：`root(): CommandNodeInfo`。
- `src/application/CommandProvider.ts`：
  - `CommandExecutable`：`execute(context: CommandExecutionContext): readonly string[]`。
  - `CommandProvider`：`name`、`syntax`、`description`、`requiresDocument?: boolean`、`parse(args, context): CommandExecutable`。
- `src/application/CommandDispatcher.ts`：
  - `CommandDispatcherOptions`：`{ commands?: readonly CommandProvider[]; readRoot?: () => CommandNodeInfo }`。
  - 新增只读查询方法：`descriptions()`、`names()`、`has(name)`。

最小调用示例（以测试替身验证）：

```ts
const provider = new FakeCommandProvider({
  name: 'ping',
  syntax: 'ping [text]',
  description: 'echo stub arguments',
  lines: ['pong'],
});
const dispatcher = new CommandDispatcher(session, factory, {
  commands: [provider],
  readRoot: () => sampleRoot,
});
dispatcher.execute([{ value: 'ping', quoted: false }]); // ['pong']
```

### 环境、真实测试命令与结果

- 环境：macOS (`darwin arm64`)，Node.js `v22.24.0`（满足 `>=22.15.0 <23`），npm `10.9.9`，Vitest `5.0.5`。
- 说明：此前在本机默认 Node `v24.18.0` 上运行未改动的 `develop`（`704d519`）基线时，`readline` 在无尾随换行符 EOF 下会抛出 `ERR_USE_AFTER_CLOSE` 导致 7 项进程测试失败；通过 `nvm` 安装并使用仓库要求的 Node `v22.24.0` 后，干净 A01 基线与 C01 均全部通过。

| 检查项 | 命令 | 结果 | 状态 |
|---|---|---|---|
| A01 干净基线全量回归 | `npm run typecheck && npm test && npm run build` | 21 文件 393/393 通过，构建成功 | 通过 |
| C01 独立严格模式测试 | `NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/p2/C/CommandDispatcher.test.ts --reporter=verbose` | 1 文件 8/8 通过 | 通过 |
| 类型检查 | `npm run typecheck` | 退出码 0，无诊断 | 通过 |
| 全量测试回归 | `npm test` | 22 文件 401/401 通过（较基线 +1 文件 +8 项） | 通过 |
| 生产构建 | `npm run build` | 退出码 0，生成 `dist/` | 通过 |
| 差异空白检查 | `git diff --check` | 退出码 0 | 通过 |
| 构建后 CLI 冒烟回放 | `printf '%s\n' init 'create rect r1 10 20 100 50 red' tree undo tree redo tree \| node dist/bootstrap/main.js` | 退出码 0，stderr 为空，三次树输出与基线一致 | 通过 |
| C02 默认 19 命令迁移、`stats`、`dir`、`tools/replay`、A07 宿主接线 | — | — | 未执行 / 待后续步骤与联调 |

### AI 建议核查与人工确认

- **AI 建议与检查修正**：
  1. 初次执行 `npm run typecheck` 发现 3 处类型错误：`CommandDispatcherOptions | readonly CommandProvider[]` 直接用 `Array.isArray` 无法正确窄化 `readonly` 数组；且测试中 `{ ...valid, name: 123 }` 扩展类实例时丢失原型方法 `parse`。添加 `isProviderArray` 类型守卫及非对象 `options` 运行时校验，并改写测试构造方式后，`typecheck` 与全量 22 文件 401/401 复验通过。
  2. 为满足跨角色接口独立且不与 E01 的 `src/application/NodeInfo.ts` 冲突，将只读树投影命名为 `CommandNodeInfo` 放在 `src/application/CommandContext.ts`（结构与交接约定 `NodeInfo` 完全兼容）。
  3. 参考同组 Promise 边界防护，使用 `node:util/types` 的 `isPromise` 与 `Promise.prototype.then.call` 吞掉被拒绝 Promise 的异常，经 `NODE_OPTIONS=--unhandled-rejections=strict` 实测无未处理拒绝退出。
- **人工核查状态**：成员本人（`crazykunkun`）已于 2026-12-16 13:38（北京时间）审阅并确认认可 C01 改动（独立仓库测试命令仍由 Codex 在 Node `v22.24.0` 下实测 8/8 通过）。

### 风险、替身范围与后续集成说明（交 A / 下一步）

- **替身与范围**：本步仅使用 `tests/p2/C/FakeCommand.ts` 与 `tests/p2/C/FakeCommandProvider.ts` 验证通用注册分发契约；未修改 `src/bootstrap/main.ts`、`EditorSession.ts`、`HelpCommand.ts` 或任何具体旧命令类（旧 19 命令将在 C02 迁移）。
- **组长 A07 集成要点**：
  1. `src/host/PluginHost.ts` 的 `Validators['commands']` 需绑定校验 `CommandProvider`（检查非空 `name`/`syntax`/`description`、`requiresDocument` 为可选布尔、`parse` 为函数）。
  2. 将 `PluginRegistry.get('commands', name)` 收集的命令数组（由 C02 提供的默认内置命令注册表 + 已激活插件命令）传入 `new CommandDispatcher(session, factory, { commands, readRoot })`；其中 `readRoot` 由 A07 从真实 `SvgDocument` / 逻辑类型映射组装为 `CommandNodeInfo` 树。
  3. 保留了双参数构造 `new CommandDispatcher(session, factory)` 的兼容模式，在 A07 接线前不破坏现有启动入口与测试。
- **下一步**：完成 C01 PR 创建与时间回填后，间隔至少 20 分钟进入 **C02**（把 19 条旧内置命令拆出 `CommandDispatcher`、接入动态 `help` 与默认命令注册函数）。

---

## C02 · 迁移旧命令并接入动态 help

| 项目 | 记录 |
|---|---|
| 成员与角色 | `crazykunkun`（本地 Git 作者 `linyc`），角色 C（命令分发、stats、dir 与回放工具） |
| 本步编号 | C02（迁移旧命令并接入动态 `help`，验证旧语法、顺序和禁用） |
| 分支与目标 | `p2/C/02-builtin-commands` → `p2/C/01-command-dispatcher`（因 PR #25 尚未合入而连锁指向父分支；父 PR 合入后改指 `develop`） |
| 父基线 | `d725cc0fca2e027a408e05183bb4d04480ab0258`（`p2/C/01-command-dispatcher` 最终回填提交） |
| 实现提交 SHA | `2cbaa17ca412908e7794c71234c419e97a89a760` |
| 依赖 PR | 依赖 [PR #25](https://github.com/arcflute/svg-editor-phase2/pull/25)（须先合并 PR #25，再将本 PR 目标改指 `develop` 并复核差异） |
| 改动文件 | `src/application/SessionCommandAdapter.ts`（新增）、`src/application/BuiltinCommandProvider.ts`（新增）、`src/application/defaultCommands.ts`（新增）、`src/application/CommandDispatcher.ts`（修改）、`tests/p2/C/DefaultCommands.test.ts`（新增）、`doc/p2/C/HANDOFF.md`（本文件） |
| 上一 PR 与最早允许时间 | 已分页查询 `arcflute/svg-editor-phase2` 与 `arcflute/dsh-plugin` 中 `crazykunkun` 全部状态 PR；上一项 [#25](https://github.com/arcflute/svg-editor-phase2/pull/25) 创建于北京时间 `2026-12-16 13:44:15`（`2026-12-16T05:44:15Z`），本次最早允许时间 `2026-12-16 14:04:15`（已于 UTC `2026-12-16T06:07:30Z` 核实满足 ≥ 1200 秒） |
| 本次 PR URL 与创建时间 | [#26](https://github.com/arcflute/svg-editor-phase2/pull/26) · `2026-12-16 14:13:21`（UTC+8，GitHub `createdAt` 为 `2026-12-16T06:13:21Z`）；下一次新建 PR 最早北京时间：`2026-12-16 14:33:21`（UTC+8，须再查两库最新记录） |
| 首次远端回读 | `OPEN`、非草稿，`p2/C/01-command-dispatcher` ← `p2/C/02-builtin-commands`，初始 head 为 `76a2db82d02e8c6ad4a16a8023c02eb3798368cc`，6 个变更文件含 `doc/p2/C/HANDOFF.md`（不含 `lab2-C/`）。回填提交仅更新本文件 |

### 本次功能与验收条件

1. 将 Phase 1 的 19 条内置命令定义表从 [CommandDispatcher.ts](../../../src/application/CommandDispatcher.ts) 拆出至 [defaultCommands.ts](../../../src/application/defaultCommands.ts)，通过 [BuiltinCommandProvider.ts](../../../src/application/BuiltinCommandProvider.ts) 与 [SessionCommandAdapter.ts](../../../src/application/SessionCommandAdapter.ts) 复用原有 `Command` 实现、静态 `syntax` 与 `parse` 参数校验规则。
2. [CommandDispatcher.ts](../../../src/application/CommandDispatcher.ts) 移除全部 19 个具体命令类导入和私有 `#definitions` 表，仅保留统一的 `CommandProvider` 注册与分发通道；未传入自定义命令列表时默认使用 `defaultCommandProviders(session, factory)`。
3. `help` 通过 `CommandParseContext.commands()` 与 `context.shapes()` 动态读取已注册命令列表，保持原有 19 条顺序与格式，追加插件命令时按注册顺序出现在 `redo` 之后，禁用指定命令时从 `help` 消失并在执行时统一报 `error: unknown command: <name>`。
4. 未编辑 `src/bootstrap/main.ts`、`EditorSession.ts`、`HelpCommand.ts`、`CreateCommand.ts`、`SetCommand.ts`、`TreeCommand.ts` 或其他既有命令类。

### 公开接口与调用示例

- `src/application/defaultCommands.ts`：
  - `defaultCommandProviders(session: EditorSession, factory: ShapeFactory): readonly CommandProvider[]`
  - `registerDefaultCommands(register: (name: string, provider: CommandProvider) => void, session: EditorSession, factory: ShapeFactory): void`
- `src/application/BuiltinCommandProvider.ts`：`BuiltinCommandProvider`、`BuiltinCommandSpec`、`BuiltinCommandParser`
- `src/application/SessionCommandAdapter.ts`：`SessionCommandAdapter`

A07 组合根接入参考片段（先注册默认命令，再注册已启用插件命令，最后注入 `CommandDispatcher`）：

```ts
registerDefaultCommands((name, provider) => ctx.register('commands', name, provider), session, factory);
// 再经 PluginHost 激活可选插件，汇总 registry.names('commands').map(n => registry.get('commands', n)!)
const dispatcher = new CommandDispatcher(session, factory, { commands, readRoot });
```

注：组长 A07 在接线 `set` 与 `tree` 扩展点时，若采用 E 的 `AttributeHandlers` 与 `TreeDecorators`，可在 `defaultCommands.ts`（或装配侧工厂）为 `set` 与 `tree` 解析包装对应可选依赖；当前本步保持原命令签名不变以免提前引入跨角色耦合。

### 环境、真实测试命令与结果

- 环境：macOS (`darwin arm64`)，Node.js `v22.24.0`（`npm 10.9.9`），Vitest `5.0.5`。

| 检查项 | 命令 | 结果 | 状态 |
|---|---|---|---|
| C01+C02 角色独立测试 | `NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/p2/C/ --reporter=verbose` | 2 文件 13/13 通过（C01 8 项 + C02 5 项） | 通过 |
| 类型检查 | `npm run typecheck` | 退出码 0，无诊断 | 通过 |
| 全量测试回归 | `npm test` | 23 文件 406/406 通过（较 C01 +1 文件 +5 项） | 通过 |
| 生产构建 | `npm run build` | 退出码 0 | 通过 |
| 差异空白检查 | `git diff --check` | 退出码 0 | 通过 |
| 构建后 CLI 冒烟回放 | `init / create rect r1 ... / tree / undo / tree / redo / tree \| node dist/bootstrap/main.js` | 退出码 0，stderr 为空（0 字节），stdout 303 字节且 SHA-256 为 `011c30b29639e33b95c564f3b830f7a3a237c545b5161d600c62a1d1f99ae334`（与 A01–A06 基线逐字节一致） | 通过 |
| `stats`、`dir`、`tools/replay`、A07 真实装配 | — | — | 未执行 / 待后续步骤与联调 |

### AI 建议核查与人工确认

- **AI 建议与检查修正**：
  1. 初版 `DefaultCommands.test.ts` 中对顶层分组 `g2` 调用了 `ungroup g2`，触发领域规则 `cannot ungroup top-level container: g2` 导致该项用例失败；修正为将嵌套在 `g1` 内的 `t2`、`r1` 编组后再 `ungroup g2`，端到端流程测试通过。
  2. 为 `CommandDispatcher` 移除全部 19 条具体命令依赖后，通过默认调用 `defaultCommandProviders` 保持 `src/bootstrap/main.ts` 及原有测试无需修改即可跑通并输出与基线完全一致的字节哈希。
- **人工核查状态**：**待本人确认**（本步由定时任务自动执行并验证；请本人复跑 `PATH="/Users/tomato/.nvm/versions/node/v22.24.0/bin:$PATH" npm test -- tests/p2/C/ --reporter=verbose` 核对）。

### 风险、替身范围与后续集成说明

- **替身与范围**：动态 `help` 追加命令测试使用 `FakeCommandProvider` 模拟 `stats`；真实 `stats` 插件包在 **C03** 交付。
- **组长 A07 集成要点**：调用 `registerDefaultCommands(register, session, factory)` 注册默认 19 条命令；如需禁用某条内置命令，可在装配列表中过滤该命令名。
- **下一步**：完成 C02 PR 创建与回填后，间隔 ≥ 20 分钟进入 **C03**（开发独立插件包 `plugins/stats/`）。
