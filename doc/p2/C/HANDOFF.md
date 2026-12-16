# C 角色交接记录

**当前状态**　C05（`tools/replay/` 黑盒字节比较器及自测）已完成本地实现、自测、根集成测试与真实 CLI 双运行字节比对验证，[PR #29](https://github.com/arcflute/svg-editor-phase2/pull/29) 已创建（`p2/C/05-replay-comparator` → `p2/C/04-dir-plugin`，`createdAt` 为北京时间 `2026-12-16 15:39:22`）并完成回填。待满 20 分钟间隔（不早于北京时间 `2026-12-16 15:59:22`）后进入最后一步 **C06**（三类回放素材、复现命令、扩展点/适配器总说明与完整交接汇总）。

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

---

## C03 · 独立 `stats` 命令插件包

| 项目 | 记录 |
|---|---|
| 成员与角色 | `crazykunkun`（本地 Git 作者 `linyc`），角色 C（命令分发、stats、dir 与回放工具） |
| 本步编号 | C03（独立 `stats` 包，验证遍历顺序、容器计数、空树和历史不变） |
| 分支与目标 | `p2/C/03-stats-plugin` → `p2/C/02-builtin-commands`（因 PR #26 尚未合入而连锁指向父分支；父链 PR #25 → PR #26 合入后再将本 PR 改指 `develop`，**待组长制作接入证明**） |
| 父基线 | `7802556a9c24ce8e870a47afcc273d4aeaba607c`（`p2/C/02-builtin-commands` 最终回填提交） |
| 实现提交 SHA | `1d9ab07483b2f137ac0fc6b34e12ca6f637e4f1e` |
| 依赖 PR | 连锁依赖 [PR #26](https://github.com/arcflute/svg-editor-phase2/pull/26)（及父项 [PR #25](https://github.com/arcflute/svg-editor-phase2/pull/25)） |
| 改动文件 | `plugins/stats/package.json`、`plugins/stats/package-lock.json`、`plugins/stats/tsconfig.json`、`plugins/stats/README.md`、`plugins/stats/src/StatsPorts.ts`、`plugins/stats/src/StatsCommand.ts`、`plugins/stats/src/StatsCommandProvider.ts`、`plugins/stats/src/StatsPlugin.ts`、`plugins/stats/src/index.ts`、`plugins/stats/test/stats.test.mjs`、`tests/p2/C/StatsPlugin.test.ts`、`doc/p2/C/HANDOFF.md` |
| 上一 PR 与最早允许时间 | 已分页查询 `arcflute/svg-editor-phase2` 与 `arcflute/dsh-plugin` 中 `crazykunkun` 全部状态 PR；上一项 [#26](https://github.com/arcflute/svg-editor-phase2/pull/26) 创建于北京时间 `2026-12-16 14:13:21`（`2026-12-16T06:13:21Z`），本次最早允许时间 `2026-12-16 14:33:21`（已于 UTC `2026-12-16T06:36:16Z` 核实满足 ≥ 1200 秒） |
| 本次 PR URL 与创建时间 | [#27](https://github.com/arcflute/svg-editor-phase2/pull/27) · `2026-12-16 14:42:18`（UTC+8，GitHub `createdAt` 为 `2026-12-16T06:42:18Z`）；下一次新建 PR 最早北京时间：`2026-12-16 15:02:18`（UTC+8，须再查两库最新记录） |
| 首次远端回读 | `OPEN`、非草稿，`p2/C/02-builtin-commands` ← `p2/C/03-stats-plugin`，初始 head 为 `c2a7fae7301aa06f0f309b91fbb069442004c281`，12 个变更文件含 `doc/p2/C/HANDOFF.md`（不含 `lab2-C/`、`dist/`、`node_modules/`）。回填提交仅更新本文件 |

### 本次功能与验收条件

1. 新增完全独立的插件包 `plugins/stats/`（包名 `@svgframe/plugin-stats`，`contributes: { commands: ["stats"] }`），只依赖包内 `StatsPorts.ts` 声明的结构端口，不导入仓库生产内核或宿主代码。
2. [StatsCommand.ts](../../../plugins/stats/src/StatsCommand.ts) 从画布 `root().children` 按子节点当前顺序深度优先前序遍历：
   - 非容器叶子节点（`container === false`）按 `kind` 首次出现顺序累计计数并计入 `total`，类型与总计片段间用两个空格分隔；
   - 容器节点（`container === true`，含 `g` 与 `box` 及空容器）只计入 `containers`，根 SVG 不计入，`box` 内部叶子正常计数；
   - 空文档输出 `(total 0, containers 0)`，共同样例输出 `rect: 2  text: 1  (total 3, containers 2)`，使用 `Map` 避免原型属性名冲突；
   - 查询成功或参数错误（`usage: stats`）均只读不写，不改变文档或 undo/redo 历史栈。
3. 未修改根启动文件 `src/bootstrap/main.ts`、`src/application/*` 或任何已有插件；**待组长在接入证明中按方式 A/B 接入本包**。

### 公开接口与调用示例

- 清单与入口：`plugins/stats/package.json`（`"main": "./dist/index.js"`, `"exports": { ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" } }`, `"contributes": { "commands": ["stats"] }`）。
- 默认导出：`StatsPlugin` 实例，实现 `activate(context, _options)`，同步调用 `context.register('commands', 'stats', new StatsCommandProvider())`。
- 独立包构建与测试：

```sh
npm --prefix plugins/stats ci
npm --prefix plugins/stats run typecheck
npm --prefix plugins/stats test
```

### 环境、真实测试命令与结果

- 环境：macOS (`darwin arm64`)，Node.js `v22.24.0`（`npm 10.9.9`），Vitest `5.0.5`。

| 检查项 | 命令 | 结果 | 状态 |
|---|---|---|---|
| 独立包类型检查 | `npm --prefix plugins/stats run typecheck` | 退出码 0 | 通过 |
| 独立包构建与 `node:test` | `npm --prefix plugins/stats test` | 构建成功，`node --test` 6/6 通过 | 通过 |
| 角色 C 严格测试 | `NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/p2/C/ --reporter=verbose` | 3 文件 17/17 通过（含 C03 4 项集成测试） | 通过 |
| 根项目类型检查 | `npm run typecheck` | 退出码 0 | 通过 |
| 根项目全量测试 | `npm test` | 24 文件 410/410 通过（较 C02 +1 文件 +4 项） | 通过 |
| 根项目构建与差异检查 | `npm run build && git diff --check` | 退出码 0 | 通过 |
| 构建后 CLI 冒烟回放 | `node dist/bootstrap/main.js` | 退出码 0，stderr 0 字节，stdout 303 字节，SHA-256 `011c30b29639e33b95c564f3b830f7a3a237c545b5161d600c62a1d1f99ae334` | 通过 |
| 真实宿主方式 A/B 加载证明、`dir`、`tools/replay` | — | — | 未执行 / 待组长制作接入证明与后续步骤 |

### AI 建议核查与人工确认

- **AI 建议与检查修正**：
  1. 独立包测试 `plugins/stats/test/stats.test.mjs` 初次运行时，`orders leaf types by depth-first first-appearance order across containers and siblings` 用例预期总计误写为 `total 4`（实际 1 circle + 2 rect + 1 text + 1 line = 5）导致失败；核对样例节点数并更正为 `total 5` 后 6/6 全部通过。
  2. 为兼容根 `tsconfig.json` 与独立包构建，根 Vitest 集成测试直接从 `plugins/stats/src/index.js` 导入，而独立包内导出 `./dist/index.js` 供 A06 ESM 加载器与 `node --test` 在构建后直接加载。
- **人工核查状态**：**待本人确认**（本步由定时任务自动执行并验证；请本人复跑 `PATH="/Users/tomato/.nvm/versions/node/v22.24.0/bin:$PATH" npm --prefix plugins/stats test && PATH="/Users/tomato/.nvm/versions/node/v22.24.0/bin:$PATH" npm test -- tests/p2/C/StatsPlugin.test.ts --reporter=verbose` 核对）。

### 风险、替身范围与后续集成说明

- **替身与范围**：`tests/p2/C/StatsPlugin.test.ts` 中含 `box` 的共同样例通过构造只读 `CommandNodeInfo` 替身验证（当前分支未合入 D 的 `box` 插件）；独立 `plugins/stats` 测试使用假 `Registration` 上下文。
- **组长接入提醒**：使用方式 B（`plugins.config.json`）加载 `./plugins/stats` 前须先执行 `npm --prefix plugins/stats ci && npm --prefix plugins/stats run build` 生成 `plugins/stats/dist/index.js`；并将真实 `SvgDocument` 转换为 `CommandNodeInfo`（`g` 与 `box` 置 `container: true`）通过 `readRoot` 传入 `CommandDispatcher`。
- **下一步**：完成 C03 PR 创建与回填后，间隔 ≥ 20 分钟进入 **C04**（独立 `plugins/dir/` 插件包）。

---

## C04 · 独立 `dir` 命令插件包与目录适配器

| 项目 | 记录 |
|---|---|
| 成员与角色 | `crazykunkun`（本地 Git 作者 `linyc`），角色 C（命令分发、stats、dir 与回放工具） |
| 本步编号 | C04（独立 `dir` 包，包含目录端口、适配器和真实临时目录验证） |
| 分支与目标 | `p2/C/04-dir-plugin` → `p2/C/03-stats-plugin`（因 PR #27 尚未合入而连锁指向父分支；父链 PR #25 → PR #26 → PR #27 合入后再将本 PR 改指 `develop`，**待组长制作接入证明**） |
| 父基线 | `f0890488fa21be2826a425d6561dfeb1e78c3467`（`p2/C/03-stats-plugin` 最终回填提交） |
| 实现提交 SHA | `deae629a62724dccc87e2d1e5e2a574c39831470` |
| 依赖 PR | 连锁依赖 [PR #27](https://github.com/arcflute/svg-editor-phase2/pull/27)（及父链 [PR #25](https://github.com/arcflute/svg-editor-phase2/pull/25)、[PR #26](https://github.com/arcflute/svg-editor-phase2/pull/26)） |
| 改动文件 | `plugins/dir/package.json`、`plugins/dir/package-lock.json`、`plugins/dir/tsconfig.json`、`plugins/dir/README.md`、`plugins/dir/src/DirPorts.ts`、`plugins/dir/src/NodeDirectoryAdapter.ts`、`plugins/dir/src/DirCommand.ts`、`plugins/dir/src/DirCommandProvider.ts`、`plugins/dir/src/DirPlugin.ts`、`plugins/dir/src/index.ts`、`plugins/dir/test/dir.test.mjs`、`tests/p2/C/DirPlugin.test.ts`、`doc/p2/C/HANDOFF.md` |
| 上一 PR 与最早允许时间 | 已分页查询 `arcflute/svg-editor-phase2` 与 `arcflute/dsh-plugin` 中 `crazykunkun` 全部状态 PR；上一项 [#27](https://github.com/arcflute/svg-editor-phase2/pull/27) 创建于北京时间 `2026-12-16 14:42:18`（`2026-12-16T06:42:18Z`），本次最早允许时间 `2026-12-16 15:02:18`（已于 UTC `2026-12-16T07:05:26Z` 核实满足 ≥ 1200 秒） |
| 本次 PR URL 与创建时间 | [#28](https://github.com/arcflute/svg-editor-phase2/pull/28) · `2026-12-16 15:10:30`（UTC+8，GitHub `createdAt` 为 `2026-12-16T07:10:30Z`）；下一次新建 PR 最早北京时间：`2026-12-16 15:30:30`（UTC+8，须再查两库最新记录） |
| 首次远端回读 | `OPEN`、非草稿，`p2/C/03-stats-plugin` ← `p2/C/04-dir-plugin`，初始 head 为 `c013b3ebe5ba6d44f694b2a9a99409cfdc219ff6`，13 个变更文件含 `doc/p2/C/HANDOFF.md`（不含 `lab2-C/`、`dist/`、`node_modules/`）。回填提交仅更新本文件 |

### 本次功能与适配器模式说明

1. 新增完全独立的插件包 `plugins/dir/`（`@svgframe/plugin-dir`，`"contributes": { "commands": ["dir"] }`），仅依赖包内 `DirPorts.ts`，不导入仓库生产内核或宿主代码。
2. **适配器模式角色对应**：
   - **Target**：`DirectoryPort`（[DirPorts.ts](../../../plugins/dir/src/DirPorts.ts)），定义 `currentPath(): string` 与 `readEntries(path: string): readonly DirectoryEntry[]`；
   - **Adaptee**：Node `node:fs`（`readdirSync(path, { withFileTypes: true })`）与 `process.cwd()`；
   - **Adapter**：`NodeDirectoryAdapter`（[NodeDirectoryAdapter.ts](../../../plugins/dir/src/NodeDirectoryAdapter.ts)），将 Node `Dirent` 映射为冻结的 `DirectoryEntry`（`directory` / `file` / `symlink` / `other`），过滤 `.` 和 `..`；
   - **Client**：`DirCommand` 与 `DirCommandProvider`（[DirCommand.ts](../../../plugins/dir/src/DirCommand.ts)、[DirCommandProvider.ts](../../../plugins/dir/src/DirCommandProvider.ts)），不直接依赖 `node:fs` 或 `process`。
3. **格式化规则与题面样例差异**：
   - 正文规定 `[DIR]`、`[FILE]` 标记后用**两个空格**连接名称；题面示例块中 `[FILE] demo.svg` 仅有一个空格，本实现严格按正文规则对所有条目输出两个空格（`[DIR]  <name>`、`[FILE]  <name>`、`[LINK]  <name>`、`[OTHER]  <name>`）并以此为测试断言依据（详见 [plugins/dir/README.md](../../../plugins/dir/README.md)）。
   - 组顺序：`[DIR]` → `[FILE]` → `[LINK]` → `[OTHER]`，组内按 Unicode 码点升序稳定排序；包含 `.` 开头隐藏项，排除 `.` 与 `..`；空目录输出 `(empty directory)`；读取失败报 `cannot read directory: <path>`（CLI 加 `error: ` 前缀）并可继续执行后续命令。
4. **符号链接与状态不变策略**：
   - `NodeDirectoryAdapter` 使用 `readdirSync(..., { withFileTypes: true })`（不追随符号链接目标，不遍历链接目录），符号链接统一标记 `[LINK]  <name>`（包括断链），其他特殊文件标记 `[OTHER]  <name>`。
   - `requiresDocument = false`，未 `init`/`read` 即可执行；`read`/`save` 不改变工作目录，成功或失败均不修改文档、dirty 状态、undo/redo 栈或 IO 撤销屏障。
5. 未修改根启动文件 `src/bootstrap/main.ts`、`src/application/*` 或 `plugins/stats/*`；**待组长在接入证明中按方式 A/B 接入本包**。

### 公开接口与调用示例

- 清单与入口：`plugins/dir/package.json`（`"main": "./dist/index.js"`, `"exports": { ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" } }`, `"contributes": { "commands": ["dir"] }`）。
- 默认导出：`DirPlugin` 实例，`activate(context, options?)` 支持通过 `options.directory` 注入替身/适配器或 `options.cwd` 覆盖工作目录；无参时默认使用 `new NodeDirectoryAdapter()`（`process.cwd()`）。

```sh
npm --prefix plugins/dir ci
npm --prefix plugins/dir run typecheck
npm --prefix plugins/dir test
```

### 环境、真实测试命令与结果

- 环境：macOS (`darwin arm64`)，Node.js `v22.24.0`（`npm 10.9.9`），Vitest `5.0.5`。

| 检查项 | 命令 | 结果 | 状态 |
|---|---|---|---|
| 独立 `dir` 包类型检查 | `npm --prefix plugins/dir run typecheck` | 退出码 0 | 通过 |
| 独立 `dir` 包构建与 `node:test` | `npm --prefix plugins/dir test` | 构建成功，`node --test` 4/4 通过（覆盖替身双空格、排序、隐藏项、失败恢复与真实临时目录/符号链接/断链） | 通过 |
| 独立 `stats` 包回归 | `npm --prefix plugins/stats test` | 6/6 通过 | 通过 |
| 角色 C 严格测试 | `NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/p2/C/ --reporter=verbose` | 4 文件 20/20 通过（含 C04 3 项集成测试） | 通过 |
| 根项目类型检查与全量测试 | `npm run typecheck && npm test` | 25 文件 413/413 通过（较 C03 +1 文件 +3 项） | 通过 |
| 根项目构建与差异检查 | `npm run build && git diff --check` | 退出码 0 | 通过 |
| 构建后 CLI 冒烟回放 | `node dist/bootstrap/main.js` | 退出码 0，stderr 0 字节，stdout 303 字节，SHA-256 `011c30b29639e33b95c564f3b830f7a3a237c545b5161d600c62a1d1f99ae334` | 通过 |
| `tools/replay`、真实宿主方式 A/B 加载证明 | — | — | 未执行 / 待后续步骤与组长制作接入证明 |

### AI 建议核查与人工确认

- **AI 建议与检查核对**：
  1. 核对题面 2.2 节正文与代码样例后，确认正文规定「标记后用两个空格连接名称」而样例 `[FILE] demo.svg` 少了一个空格；采纳按正文统一输出两个空格并在 `plugins/dir/README.md` 与本交接注明差异。
  2. 为覆盖真实文件与符号链接/断链行为，在独立包 `dir.test.mjs` 使用 `mkdtempSync` 创建含隐藏目录、隐藏文件、普通文件、文件软链、目录软链和断链的真实临时目录验证 `NodeDirectoryAdapter` 一次全部通过，且目录内容只读不变。
- **人工核查状态**：**待本人确认**（本步由定时任务自动执行并验证；请本人复跑 `PATH="/Users/tomato/.nvm/versions/node/v22.24.0/bin:$PATH" npm --prefix plugins/dir test && PATH="/Users/tomato/.nvm/versions/node/v22.24.0/bin:$PATH" npm test -- tests/p2/C/DirPlugin.test.ts --reporter=verbose` 核对）。

### 风险、替身范围与后续集成说明

- **替身与范围**：`plugins/dir/test/dir.test.mjs` 既包含内存 `DirectoryPort` 替身（覆盖反转输入稳定排序与读失败恢复），也包含真实 `NodeDirectoryAdapter` 临时目录测试；根集成测试通过 `options.cwd` 隔离临时工作目录与文档目录。
- **组长接入提醒**：方式 B 加载 `./plugins/dir` 前须执行 `npm --prefix plugins/dir ci && npm --prefix plugins/dir run build` 生成 `plugins/dir/dist/index.js`；生产启动时不传 `options.cwd` 即可默认读取 CLI 进程 `process.cwd()`。
- **下一步**：完成 C04 PR 创建与回填后，间隔 ≥ 20 分钟进入 **C05**（`tools/replay/` 黑盒字节比较器及自测）。

---

## C05 · 黑盒字节比较器及自测

| 项目 | 记录 |
|---|---|
| 成员与角色 | `crazykunkun`（本地 Git 作者 `linyc`），角色 C（命令分发、stats、dir 与回放工具） |
| 本步编号 | C05（字节比较器及自测，验证空格差异及退出码） |
| 分支与目标 | `p2/C/05-replay-comparator` → `p2/C/04-dir-plugin`（因 PR #28 尚未合入而连锁指向父分支；父链 PR #25 → #26 → #27 → #28 合入后再改指 `develop`） |
| 父基线 | `337a05e40bdba4c74f7362708e4a6a8c892b61b1`（`p2/C/04-dir-plugin` 最终回填提交） |
| 实现提交 SHA | `be96ce2f41b2608a3d12d3aad082407eb4a064bf` |
| 依赖 PR | 连锁依赖 [PR #28](https://github.com/arcflute/svg-editor-phase2/pull/28)（及父链 [PR #25](https://github.com/arcflute/svg-editor-phase2/pull/25)、[PR #26](https://github.com/arcflute/svg-editor-phase2/pull/26)、[PR #27](https://github.com/arcflute/svg-editor-phase2/pull/27)） |
| 改动文件 | `tools/replay/ByteDiff.mjs`、`tools/replay/SessionComparator.mjs`、`tools/replay/compare.mjs`、`tools/replay/compare.test.mjs`、`tools/replay/README.md`、`tests/p2/C/ReplayComparator.test.ts`、`doc/p2/C/HANDOFF.md` |
| 上一 PR 与最早允许时间 | 已分页查询 `arcflute/svg-editor-phase2` 与 `arcflute/dsh-plugin` 中 `crazykunkun` 全部状态 PR；上一项 [#28](https://github.com/arcflute/svg-editor-phase2/pull/28) 创建于北京时间 `2026-12-16 15:10:30`（`2026-12-16T07:10:30Z`），本次最早允许时间 `2026-12-16 15:30:30`（已于 UTC `2026-12-16T07:33:35Z` 核实满足 ≥ 1200 秒） |
| 本次 PR URL 与创建时间 | [#29](https://github.com/arcflute/svg-editor-phase2/pull/29) · `2026-12-16 15:39:22`（UTC+8，GitHub `createdAt` 为 `2026-12-16T07:39:22Z`）；下一次新建 PR 最早北京时间：`2026-12-16 15:59:22`（UTC+8，须再查两库最新记录） |
| 首次远端回读 | `OPEN`、非草稿，`p2/C/04-dir-plugin` ← `p2/C/05-replay-comparator`，初始 head 为 `c8fe42abfdd44a59d64eb0ce8c6e5652c2d348d6`，7 个变更文件含 `doc/p2/C/HANDOFF.md`（不含 `lab2-C/`）。回填提交仅更新本文件 |

### 本次功能与验收条件

1. 在 `tools/replay/` 实现无第三方依赖的 Node 22 原生 ESM 黑盒字节比较器：
   - [ByteDiff.mjs](../../../tools/replay/ByteDiff.mjs)：使用 `Buffer.compare` 与 SHA-256 逐字节对比 `stdout` / `stderr` 原始字节流；任何差异均精准定位首个差异字节偏移、1-based 行号/列号、十六进制字节值及上下文片段（涵盖单空格 `[FILE] demo.svg` vs `[FILE]  demo.svg`、尾空格、`\r\n` vs `\n`）。
   - [SessionComparator.mjs](../../../tools/replay/SessionComparator.mjs)：接收任意两条命令与相同 `Buffer` 输入，校验退出状态/信号与双流原始字节；内置 `canonicalizePath` 与 `isPathInsideOrEqual` 解析符号链接路径（如 macOS `/var` → `/private/var`），强制拒绝位于 `cwd` 或 `fixtureDir` 内部的 `--log-dir`（防污染 `dir` 输出），默认在 `os.tmpdir()` 生成日志目录；支持 `--fixture-dir` 分别复制到隔离临时工作目录执行 A/B 并自动清理。
   - [compare.mjs](../../../tools/replay/compare.mjs)：CLI 入口，支持 `--cmd-a` / `--cmd-a-json`、`--cmd-b` / `--cmd-b-json`、`--input` / `--empty-input`、`--cwd`、`--fixture-dir`、`--log-dir`、`--timeout`、`--json`；退出码严格为 `0`（完全一致）、`1`（状态/信号/stdout/stderr 任意字节差异）、`2`（参数或日志路径非法、启动失败）。
2. 未修改 `src/*`、`plugins/*` 或根构建配置。

### 公开接口与调用示例

组长 A09 真实双装配对比调用示例：

```sh
node tools/replay/compare.mjs \
  --cmd-a "node dist/bootstrap/main.js" \
  --cmd-b "node dist/bootstrap/main.js --config plugins.config.json" \
  --input <session-file> \
  --fixture-dir <fixture-dir>
```

### 环境、真实测试命令与结果

- 环境：macOS (`darwin arm64`)，Node.js `v22.24.0`（`npm 10.9.9`），Vitest `5.0.5`。

| 检查项 | 命令 | 结果 | 状态 |
|---|---|---|---|
| 比较器自带自测 | `node --test tools/replay/compare.test.mjs` | 5/5 通过（覆盖单空格/尾空格/CRLF、退出码 0/1/2、`logDir` 防污染、夹具目录隔离） | 通过 |
| 插件包回归 | `npm --prefix plugins/stats test && npm --prefix plugins/dir test` | `stats` 6/6、`dir` 4/4 通过 | 通过 |
| 角色 C 严格测试 | `NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/p2/C/ --reporter=verbose` | 5 文件 24/24 通过（含 C05 4 项 Vitest 集成测试） | 通过 |
| 根项目类型检查与全量测试 | `npm run typecheck && npm test` | 26 文件 417/417 通过（较 C04 +1 文件 +4 项） | 通过 |
| 根项目构建与差异检查 | `npm run build && git diff --check` | 退出码 0 | 通过 |
| 黑盒比较器真实 CLI 冒烟对照 | `node tools/replay/compare.mjs --cmd-a "node dist/bootstrap/main.js" --cmd-b "node dist/bootstrap/main.js" --input <tmp> --log-dir <tmp-log>` | 退出码 0，`MATCH`，`stdout` 303 字节 SHA-256 `011c30b29639e33b95c564f3b830f7a3a237c545b5161d600c62a1d1f99ae334`，`stderr` 0 字节 | 通过 |
| C06 三类回放素材与 A09 真实双装配入口对比 | — | — | 未执行 / 待 C06 与 A09 |

### AI 建议核查与人工确认

- **AI 建议与检查修正**：
  1. 初稿在 `.mjs` 模块 `ByteDiff.mjs` 与 `SessionComparator.mjs` 误写了 TypeScript `public` 关键字，自审发现后立即移除为标准 JS ESM 方法。
  2. 初次运行自测发现两点：其一 `[FILE] demo.svg` 与 `[FILE]  demo.svg` 首个差异字节在偏移 `7`（`0x64` vs `0x20`）而非 `6`；其二 `normalizeCommand` 不应拒绝后续位置参数中的空字符串（如 `node -e ""`），仅要求命令数组非空且 `argv[0]` 非空字符串。修正后全部自测与全量回归一次通过。
- **人工核查状态**：**待本人确认**（本步由定时任务自动执行并验证；请本人复跑 `PATH="/Users/tomato/.nvm/versions/node/v22.24.0/bin:$PATH" node --test tools/replay/compare.test.mjs && PATH="/Users/tomato/.nvm/versions/node/v22.24.0/bin:$PATH" npm test -- tests/p2/C/ReplayComparator.test.ts --reporter=verbose` 核对）。

### 风险、替身范围与后续集成说明

- **替身与范围**：单空格/状态码差异测试使用 `node -e` 假入口验证；真实双入口比较（方式 A vs 方式 B `--config`）由 **C06** 先准备三类素材并以 `final`/单入口预验证，最终由 **A09** 传入真实双入口。
- **下一步**：完成 C05 PR 创建与回填后，间隔 ≥ 20 分钟进入 **C06**（三类回放素材与最终总交接）。
