# E 组交接记录

**当前进度**　LWJLYQ · E01 至 [E04 #7](https://github.com/arcflute/svg-editor-phase2/pull/7) 已通过本人验收。E05 独立星号插件已通过本地验证，[草稿 PR #8](https://github.com/arcflute/svg-editor-phase2/pull/8) 已创建，成员本人验收通过。下一步为 E06 类型标签和总交接。

## E01 · set 的属性处理器匹配与冲突拒绝

| 项目 | 记录 |
|---|---|
| 分支与目标 | `p2/E/01-attribute-handler` → `develop` |
| 基线与依赖 | [A01 #1](https://github.com/arcflute/svg-editor-phase2/pull/1) 已合入，起点 `1cdd4c231d9ecf05c8f7e09989fc2a2ddbfc0558`，已核实原始 final 标签、祖先关系和 develop 第一父链。无待合入的前置 PR。 |
| 实现及测试 | [`41305dc`](https://github.com/arcflute/svg-editor-phase2/commit/41305dcdac742637ad69ebf5969eed57f2442c90) · `41305dcdac742637ad69ebf5969eed57f2442c90` |
| 上一 PR 与最早时间 | 已分页查两个项目仓库的全部状态，LWJLYQ 无此前 PR，首次可直接创建。所有时间均为北京时间（UTC+8）。 |
| 本次 PR 与创建时间 | [PR #3](https://github.com/arcflute/svg-editor-phase2/pull/3) · 2026-12-14 21:28:19。已核实目标 develop、来源分支及 7 个变更文件含本交接。创建后 GitHub 未返回检查项。 |
| 下次最早新建 PR | 2026-12-14 21:48:19，创建前须再查两库记录。 |
| 修改文件 | `src/application/` 下的 `SetCommand.ts`、`AttributeHandlers.ts`、`AttributeHandler.ts`、`EditPort.ts`、`NodeInfo.ts`，另有 `tests/p2/E/AttributeHandler.test.ts` 和本文件。 |

### 行为与接入

`EditorSession.executeEdit` 沿用原有候选文档。由 `SetCommand.apply` 先定位目标，再调用 `AttributeHandlers.set`。匹配只读取递归冻结的节点信息。空组依旧是容器，逻辑类型由传入的映射提供，显示类型沿用图形类型。

| 验收条件 | 行为及证据 |
|---|---|
| 禁用或零命中 | 调用原有 `Shape.attributeKind`、`ArgumentParser.number` 和 `Shape.set`。保留数值格式与 `error: unknown attribute: label` 等原有错误。 |
| 单命中 | 仅执行一次 `apply`，值保留原字符串。测试中的模拟卡片可把标题写入真实子文本。 |
| 多命中 | 第二次命中即抛出 `multiple attribute handlers for <id>.<attr>`。两个处理器均未执行，原样式不变。 |
| 违约与失败 | 非布尔匹配、异步处理、过期编辑端口均报错。处理器抛错沿用 CLI 单行错误通道，候选被丢弃，不重试默认写入。 |

`AttributeHandler.handles(target, attr)` 和 `apply(edit, target, attr, value)` 使用 v4 的 `NodeInfo` 与 `EditPort`。同步调用期间，`edit.find(id)` 返回只读描述或 `undefined`，`edit.setAllowed(id, attr, value)` 仅对白名单字段写入同一候选，不重入匹配。调用结束后端口关闭。

接入示例（由装配侧提供已提交的处理器数组和逻辑类型映射）：

```ts
const attributes = new AttributeHandlers(handlers, kindOf);
const command = SetCommand.parse(args, attributes);
command.execute(session);
```

1. A 在 `src/bootstrap/main.ts` 的装配处收集已注册的属性处理器并传入 D 的 `kindOf(ShapeDescription)` 映射。当前构造器复制注册列表，须在注册完成后构造。
2. C 在默认命令注册的 set 解析入口传入上例第二个参数。基线入口是 `src/application/CommandDispatcher.ts` 构造函数中的 set 定义。省略该参数时 CLI 继续使用原白名单。
3. D 提供真实复合图形与属性处理器。当前测试直接注入假处理器和逻辑类型映射，使用真实组、矩形、文字和会话。宿主装配、真实 box 联调和 E02 的非空双栈故障验证尚未执行。

### 验证与复现

macOS arm64，Node.js 22.24.0，npm 10.9.9。运行 `npm ci --no-audit --no-fund` 后，基线类型检查、构建和 21 个文件的 393 项测试均通过。

| E01 检查 | 结果 |
|---|---|
| `npm test -- tests/p2/E/AttributeHandler.test.ts --reporter=verbose` | 11/11 通过 |
| `npm run typecheck`、`npm test`、`npm run build` | 均退出 0，22 个文件的 404 项测试全部通过 |
| `git diff --check` 与 `git diff --cached --check` | 通过 |
| 下列命令回放 | 基线与 E01 的 stdout、stderr 分别计算 SHA-256，两个通道均一致，退出码均为 0。 |

```sh
printf '%s\n' init 'create rect r1 10 20 100 50 red' 'set r1 width 1e2' 'set r1 fill blue' 'set r1 label "new"' tree undo tree redo tree | node dist/bootstrap/main.js
```

预期宽度显示为 100，label 报未知属性，三次树中的颜色依次为 blue、red、blue。插件场景请运行独立测试中的 `rejects two matches`，确认两个 apply 均未发生且矩形仍为红色。

**AI 建议与检验**　初版仅约定同步 apply。复核 TypeScript 的 void 回调后发现 async 函数也能通过编译，可能在命令返回后继续写入。增加运行时检查及过期端口测试。独立测试由 10 项增至 11 项，异步处理器写入后命令被拒绝，原颜色保持不变。以上为自动验证。

**本人验收（LWJLYQ）**　已亲自运行 E01 的 11 项测试，全部通过。CLI 手动验证符合预期，非法 label 被拒绝，颜色保持蓝色，撤销后恢复红色。本人认可同步处理器设计，保留异步拒绝和过期端口保护。

## E02 · 候选文档的原子提交与失败回滚

| 项目 | 记录 |
|---|---|
| 成员及范围 | LWJLYQ · E · Phase 2 §3.2–3.4 的属性事务，使用模拟复合处理器。 |
| 分支与目标 | `p2/E/02-transaction` → `p2/E/01-attribute-handler`，最终目标 `develop`。 |
| 基线与依赖 | 统一起点 `1cdd4c231d9ecf05c8f7e09989fc2a2ddbfc0558`，父分支 E01 已验收提交 `e588a5ae017b112eef0dc7446a06aceb3478fd91`。 |
| 实现及测试 | [`a744f4ccaf5127a592e80142ce9c2d5c622ace65`](https://github.com/arcflute/svg-editor-phase2/commit/a744f4ccaf5127a592e80142ce9c2d5c622ace65) |
| 上一 PR 与最早时间 | [E01 #3](https://github.com/arcflute/svg-editor-phase2/pull/3) 创建于 2026-12-14 21:28:19，本次最早 2026-12-14 21:48:19。以下均为北京时间（UTC+8）。 |
| 本次 PR 与创建时间 | [E02 #4](https://github.com/arcflute/svg-editor-phase2/pull/4) · 2026-12-14 21:54:49，与 #3 相隔 26 分 30 秒。已核实来源、临时目标及 5 个变更文件含本交接。GitHub 创建时未返回检查项。 |
| 下次最早新建 PR | 2026-12-14 22:14:49，新建前须复查两库。 |
| 修改文件 | `src/application/AttributeHandlers.ts`、`src/application/EditPort.ts`、`tests/p2/E/AttributeTransaction.test.ts`、[事务 ADR](ADR-01-attribute-transaction.md) 和本交接。 |

### 契约与集成顺序

`SetCommand.apply` 继续调用 `AttributeHandlers.set`。禁用或零命中仍走原白名单。单命中时，`AttributeHandlers.apply` 将同一候选交给同步端口。例如在一次处理器调用中依次执行 `edit.setAllowed('r', 'fill', 'blue')` 和 `edit.setAllowed('t', 'text', 'new')`，成功后仅由 `EditorSession.executeEdit` 提交一次。重做直接恢复结果快照。

端口抛错后，后续访问和正常返回都会再次抛出首个端口错误。处理器直接抛错也会中止命令。候选丢弃，不调用默认处理器、不清空 redo。错误经 `src/cli/CliShell.ts` 的 `run` 输出为单行，如 `error: width must be non-negative`。未命中的可选查询 `find` 仍返回 `undefined`。

先合入 #3，再由组长把 E02 改指 `develop`，复查差异后再清理父分支。不要把 E02 合回 E01。沿用 E01 接线要求，A 在 `src/bootstrap/main.ts` 的装配处收集处理器及类型映射，C 的 set 解析入口将它们经 `AttributeHandlers` 传入 `SetCommand.parse`。D 的真实 box 待联调。E02 没有新增装配参数。

### 验收与复现

macOS arm64，Node.js 22.24.0，npm 10.9.9。复用已安装依赖。

| 检查 | 实测结果 |
|---|---|
| `npm test -- tests/p2/E/AttributeTransaction.test.ts --reporter=verbose` | E01 上初测 3 通过、1 失败，修复后 4/4 通过。 |
| `npm run typecheck`、`npm test`、`npm run build` | 全部退出 0，23 个文件，408/408 通过。 |
| E01 上述 CLI 回放命令 | 构建后 stdout 与 stderr 的 SHA-256 均与原基线一致。三次颜色为 blue、red、blue，非法 label 被拒绝。 |
| `git diff --check`、`git diff --cached --check` | 实现及测试通过。 |

1. 正常提交同时更新矩形和文字，原 redo 分支清空。一次 undo 恢复两项，一次 redo 恢复新值与输出，处理器仅调用一次。
2. 失败前已有两条 undo 和一条 redo。部分写入后抛错，树、路径、保存内容及历史状态均不变。分别在保存内容相同和不同的情形执行 redo、undo、undo、redo，逐次核对内容。失败后留存端口的读写均被拒绝。
3. 测试使用真实会话、图形和 XML 编码器，替换文件存储、处理器及逻辑类型映射。dirty 由测试与成功保存时的完整树比较。E04 的状态通知、E05 的星号插件及真实 box 均未在此验收。

**AI 建议与复核**　原有候选机制可处理直接抛错，初测发现处理器捕获第二次非法写入后仍可正常返回。保留会话和历史的原有提交边界，在端口记住首次失败。复验确认合法重试也无法提交部分更改，原 redo 仍可执行，下条独立命令可成功。

**本人验收（LWJLYQ）**　E02 的 4 项测试全部通过，CLI 行为符合预期。本人认可原子提交和失败回滚设计。

## E03 · 通用树行标签

| 项目 | 记录 |
|---|---|
| 成员及范围 | LWJLYQ · E · Phase 2 §2、§5 的 TreeDecorator 调用与无标签兼容性。 |
| 分支与目标 | `p2/E/03-tree-decorator` → `p2/E/02-transaction`，最终目标 `develop`。 |
| 基线与依赖 | 统一起点 `1cdd4c231d9ecf05c8f7e09989fc2a2ddbfc0558`，沿用 E02 的累计交接，父提交 `97f3a91a905ed9a5ea3e34ef672eb5938693ddbe`。 |
| 实现、测试与演示 | [`f6114ba5e1babd7035862aeb761d0f17bd8ce50b`](https://github.com/arcflute/svg-editor-phase2/commit/f6114ba5e1babd7035862aeb761d0f17bd8ce50b) |
| 上一 PR 与最早时间 | [E02 #4](https://github.com/arcflute/svg-editor-phase2/pull/4) 创建于 2026-12-14 21:54:49，本次最早 2026-12-14 22:14:49。均为北京时间（UTC+8）。 |
| 本次 PR 与创建时间 | [E03 #6](https://github.com/arcflute/svg-editor-phase2/pull/6) · 2026-12-14 23:03:46，与 #4 相隔 1 小时 8 分 57 秒。已核实来源、临时目标和 9 个变更文件含本交接。GitHub 创建时未返回检查项。 |
| 下次最早新建 PR | 2026-12-14 23:23:46，创建前须复查两库。 |
| 修改文件 | `src/application/` 下的 `TreeDecorator.ts`、`TreeDecorators.ts`、`TreeCommand.ts`、`EditorSession.ts`、`DocumentView.ts`、`TextPresenter.ts`，以及 `tests/p2/E/TreeDecorator.test.ts`、`tests/p2/E/demo-tree.ts` 和本交接。 |

### 调用与契约

`TreeCommand.execute` 获取当次的只读树。由 `TreeDecorators.suffixes` 为每个可见节点按注册顺序调用一次各实现的 `decorate(node: NodeInfo): string`，再由 `TextPresenter.tree` 和 `summary` 在原行末尾追加结果。接口示例如下。

```ts
const decorators = new TreeDecorators(registeredDecorators, kindOf);
const lines = TreeCommand.parse(args, decorators).execute(session);
```

- 全树从 `id: null` 的 svg 画布开始，画布不计入图形容器。`tree <id>` 仅处理该子树。节点及子节点数组递归冻结。显示名保留原类型，逻辑类型由注入映射提供。空组通过 `Shape.isContainer` 识别。
- 同步标签去除首尾空白，跳过空标签，每个有效标签前加一个空格。禁用时不调用类型映射，保留原始输出。两个模拟标签互不依赖，调换注册顺序即可调换显示顺序。
- 非字符串、异步返回、控制字符或换行会触发 `error: tree decorator must return a single-line string`。标签抛错时整次查询失败，由 `CliShell.run` 统一报告，不输出半棵树，不改变文档及历史。
- A 在 `src/bootstrap/main.ts` 的装配处按 `registry.names('decorators')` 顺序取得已提交实例，传入 D 的逻辑类型映射。C 在默认 tree 命令解析处将上例的 decorators 作为 `TreeCommand.parse` 第二参。基线入口为 `src/application/CommandDispatcher.ts` 构造函数。列表在构建时复制，须在注册结束后构建。
- 请组长依次合入 #3、#4、E03。每次父项合入后先将相应子 PR 改指 `develop` 并复核差异，随后再考虑清理父分支。勿将子项合回待审父分支。

### 验收与复现

macOS arm64，Node.js 22.24.0，npm 10.9.9。使用已有锁定依赖。

| 检查 | 本地实测 |
|---|---|
| `npm test -- tests/p2/E/TreeDecorator.test.ts --reporter=verbose` | 实现前缺少 TreeDecorators 模块，测试无法加载。实现后 12/12 通过。 |
| `npm run typecheck`、`npm test`、`npm run build` | 均退出 0。24 个测试文件，420/420 通过。 |
| `node --import tsx tests/p2/E/demo-tree.ts` | 三次组行依次为 `└── g#outer`、`└── g#outer [A] [B]`、`└── g#outer [B] [A]`。画布、中文文本和缩进一致。 |
| `git diff --check` 与 `git diff --cached --check` | 实现、测试及演示通过。 |

从 `final^{commit}`（`9a797701ca09756ccd634caa7d82cc9ce0ca34cd`）导出源码至临时目录并用相同 TypeScript 编译。将下列输入分别送入两份构建的 `node dist/bootstrap/main.js`，直接比较原始字节。两次退出码均为 0，stdout 的 1782 字节、stderr 的 30 字节分别完全相同。错误流仅有预期的缺失节点错误。

```sh
node dist/bootstrap/main.js <<'INPUT'
init
tree
create g outer
create rect r -1 2.5 100 50 #4a90d9 in outer
create circle c 10 20 3 red in outer
create ellipse e 10 20 3 4 in outer
create line l 1 2 3 4 #ffffff in outer
create g inner in outer
create text t 10 20 "  空格 中文  " in inner
create g empty
tree
tree outer
tree inner
tree t
tree empty
tree missing
undo
tree
redo
tree
INPUT
```

**AI 建议与复核**　复核后将图形行的标签拼接统一放入 `summary`，避免子树首行和普通行使用两套格式。除字符串断言外，使用独立构建的 final 对照 CLI，覆盖六图形、空画布、空组、中文空格、整树与子树、错误及撤销重做。

**边界与本人验收**　当前使用模拟标签和类型映射，默认 CLI 未装配真实插件。E04 的保存状态通知、E05/E06 的独立标签及宿主接线待后续完成。成员本人已确认 E03 的 12 项测试全部通过，标签演示符合预期，认可按注册顺序拼接的设计。

## E04 · 保存基准及通用状态通知

| 项目 | 记录 |
|---|---|
| 成员及范围 | LWJLYQ · E · 为 Phase 2 §5 的标签提供只读内容与保存基准。 |
| 分支与目标 | `p2/E/04-document-state` → `p2/E/03-tree-decorator`，最终目标 `develop`。 |
| 基线与依赖 | 统一起点 `1cdd4c231d9ecf05c8f7e09989fc2a2ddbfc0558`，沿用 E03 的树视图、标签接口及累计交接，父提交 `8ed764493034635289f2b978eb70c297c6d85929`。 |
| 实现、测试与演示 | [`b7d10e75f9c5e9d8190376df566820a7b3519618`](https://github.com/arcflute/svg-editor-phase2/commit/b7d10e75f9c5e9d8190376df566820a7b3519618) |
| 上一 PR 与最早时间 | [E03 #6](https://github.com/arcflute/svg-editor-phase2/pull/6) 创建于 2026-12-14 23:03:46，本次最早 2026-12-14 23:23:46。以下均为北京时间（UTC+8）。 |
| 本次 PR 与创建时间 | [E04 #7](https://github.com/arcflute/svg-editor-phase2/pull/7) · 2026-12-15 00:35:20，与 #6 相隔 1 小时 31 分 34 秒。已核实来源、临时目标及 6 个变更文件含本交接。GitHub 创建时未返回检查项。 |
| 下次最早新建 PR | 2026-12-15 00:55:20，新建前须复查两库。 |
| 修改文件 | `src/application/EditorSession.ts`、`src/application/DocumentStateObserver.ts`、`src/application/TreeDecorator.ts`、`tests/p2/E/DocumentState.test.ts`、`tests/p2/E/demo-state.ts` 和本交接。 |

### 提交顺序与基准

`EditorSession.commit` 先为已启用的观察者准备冻结的完整树和事件。保存时再执行原子写入。只有写入成功，才替换文档、历史、默认路径和基准，最后由 `notify` 调用各观察者。每个成功的状态操作发布一次，通知里没有可变领域对象。观察者按内容比较 `current` 和 `baseline`，撤销回保存点时两个快照的引用可以不同。

| 操作 | 通知和基准 |
|---|---|
| `init`、`read`、`save` | 各自成功后以新建、读入或保存的完整内容建立基准。 |
| `edit`、`undo`、`redo`、`canvas` 调整尺寸 | 更新当前内容，保留基准。画布尺寸、嵌套属性、顺序和删除均可由快照观察。 |
| 只读查询或失败 | 不发布事件。编码、路径解析、快照准备、写入等失败保留原状态及历史。 |
| 无观察者 | 不额外生成通知用快照，保留既有 CLI 输出与历史语义。 |

### 接口与接线

`DocumentStateObserver.onDocumentState(event)` 为同步调用。事件字段为 `kind`、`current`、`baseline`。标签可选实现此方法，旧标签无需改动。请 A 在 `src/bootstrap/main.ts` 构造会话前完成注册，从已提交的标签中筛选观察者，传入和渲染端相同的实例。每个会话独立装配，按注册顺序传入。示例中的 `report` 由装配侧提供。

```ts
const observers = decorators.filter(
  (d): d is TreeDecorator & DocumentStateObserver => typeof d.onDocumentState === 'function',
);
const session = new EditorSession(factory, store, codec, observers, report);
```

通知抛错、异步返回或重入提交时，错误交给可选的第五参数报告。异步与重入分别报 `document state observers must be synchronous` 和 `cannot change document during notification`。提交已完成，单个观察者异常不回滚保存，也不阻止后续观察者。未接报告函数时不会在 CLI 增加输出。启用观察者需要为每次提交遍历完整树，观察者自行产生的外部副作用无法撤销。

先按 #3、#4、#6 的依赖关系合入。组长在父项合入后将对应子 PR 改指 `develop`，复查差异再清理父分支。请勿将 E04 合回 E03。

### 本地验证与复现

macOS arm64，Node.js 22.24.0，npm 10.9.9，使用已有锁定依赖。

| 检查 | 结果 |
|---|---|
| `npm test -- tests/p2/E/DocumentState.test.ts --reporter=verbose` | 父分支未发事件，首批 12 项均失败。实现后 12 项通过，补充读入异常、异步观察者和禁用场景后 15/15 通过。 |
| `npm run typecheck`、`npm test`、`npm run build` | 均退出 0，25 个文件共 435/435 通过。 |
| `node --import tsx tests/p2/E/demo-state.ts` | 共 7 条通知。模拟写入失败时新增 0 条，默认路径仍为 ok.svg。撤销恢复红色，重做变蓝，重新读入恢复红色。 |
| `git diff --check`、`git diff --cached --check` | 实现、测试和演示均通过。 |

独立编译 `final^{commit}`（`9a797701ca09756ccd634caa7d82cc9ce0ca34cd`），分别在空临时目录下用两个版本的构建入口执行以下输入，不创建 missing 目录以触发真实写入失败。退出码均为 0，标准输出 503 字节、错误输出 43 字节、ok.svg 195 字节，三者分别逐字节一致。

```text
init
create rect r 1 2 3 4 red
save ok.svg
set r fill blue
save missing/fail.svg
tree
undo
tree
redo
tree
read ok.svg
tree
```

**AI 建议与复核**　把快照生成安排在文件替换之前，防止快照异常发生在写盘之后。故障注入验证快照失败未生成新文件、未发成功通知，旧基准和 redo 仍可用。另验证保存回调能读到已落盘的内容、更新后的路径和已清空的历史。

**本人验收（LWJLYQ）**　成员本人已确认 E04 的 15 项测试全部通过，状态通知演示符合预期，认可保存基准和观察者模式的设计。专项测试与演示用内存存储和模拟观察者，真实 CLI 文件回放未装配观察者。A 的宿主接线待联调。

## E05 · 独立 modified-star 插件

| 项目 | 记录 |
|---|---|
| 成员及范围 | LWJLYQ · E · Phase 2 §5 的星号标记、实例隔离、祖先传播及 [ADR-02](ADR-02-modified-star.md)。 |
| 分支与目标 | `p2/E/05-modified-star` → `p2/E/04-document-state`，最终目标 `develop`。 |
| 起点与依赖 | 统一起点 `1cdd4c231d9ecf05c8f7e09989fc2a2ddbfc0558`，依赖 E03 树行后缀和 E04 状态通知，父提交 `df36819592c168a436628ceef5830d1f1cb2e4e4`。 |
| 插件实现及测试 | [`c9f91bb42683f7757618519ea5a085b283148da3`](https://github.com/arcflute/svg-editor-phase2/commit/c9f91bb42683f7757618519ea5a085b283148da3) |
| 上一 PR 与最早时间 | [E04 #7](https://github.com/arcflute/svg-editor-phase2/pull/7) 创建于 2026-12-15 00:35:20，本次最早 2026-12-15 00:55:20。均为北京时间（UTC+8）。 |
| 本次 PR 与创建时间 | [E05 #8](https://github.com/arcflute/svg-editor-phase2/pull/8) · 2026-12-15 15:04:03，与 #7 相隔 14 小时 28 分 43 秒。已核实来源、临时目标及 12 个变更文件含本交接。GitHub 创建时未返回检查项。 |
| 下次最早新建 PR | 2026-12-15 15:24:03，创建前须复查两库。 |
| 文件 | `plugins/modified-star/` 的 `src/index.ts`、`src/ModifiedStar.ts`、清单、锁文件、tsconfig、README 和 `test/activation.test.mjs`，`tests/p2/E/` 下的 `ModifiedStar.test.ts`、`starEditor.ts`、`demo-star.ts`，另有 ADR-02 和本交接。 |

### 行为与调用

每次 `activate(context, options)` 都以 `decorators/modified-star` 注册一个新实例。options 当前不使用。包名为 `@svgframe/plugin-modified-star`，编译入口为 `dist/index.js`。包内只用公开快照的最小结构与 Node 标准库，无运行时第三方依赖。开发依赖及锁文件仅服务于独立编译。

- `src/application/EditorSession.ts` 的 `notify` 在提交后调用 `onDocumentState({ current, baseline })`。新增节点立即标星，修改传播到所有祖先和画布。手动改回或撤销回保存点会消除对应标记。删除和重排影响子列表所属容器。跨组移动还标记移动的节点和两侧受影响的祖先。
- `TreeCommand.execute` 通过 `TreeDecorators.suffixes` 调用同一实例的 `decorate(node)`，按注册顺序向 `TextPresenter.tree` 提供后缀。插件只返回星号或空串。失败操作不刷新标记。禁用时不注册实例。
- 注册失败向宿主传播。实测重复注册返回 `error: duplicate registration: decorators/modified-star`，保留原实例。通知异常和非法标签沿用 E04、E03 处理。比较仅覆盖公开快照，每次通知需要遍历基准和当前树。

### 安装与验证

macOS arm64，Node.js 22.24.0，npm 10.9.9。以下命令在仓库根目录运行，根项目已安装锁定依赖。

| 检查 | 本地实测 |
|---|---|
| `npm --prefix plugins/modified-star ci`、`npm --prefix plugins/modified-star test` | 使用缓存首次安装后，另在临时副本执行 `npm ci --offline --ignore-scripts --no-audit --no-fund`。独立编译和包入口测试 3/3 通过。 |
| `npm test -- tests/p2/E/ModifiedStar.test.ts --reporter=verbose` | 实现前因入口尚不存在而无法加载，完成后 11/11 通过。使用模拟注册上下文和内存存储、真实图形、XML 编解码、会话与树命令。 |
| `npm run typecheck`、`npm test`、`npm run build` | 均通过，根项目 26 个测试文件共 446/446 通过。独立包的 3 项另计。 |
| `node --import tsx tests/p2/E/demo-star.ts` | 新建全标，保存清空，改色只标矩形、父组和画布。模拟保存失败时保留，undo 清空，redo 恢复。 |
| `git diff --exit-code df36819 c9f91bb -- src` | 差异为空。实现提交仅新增插件、测试及 ADR。暂存与提交后空白检查均通过。 |

在隔离目录运行 `npm pack` 并离线安装产物，使用 develop 的 `70630e6e9586424b36b06e951933dc75559e15ef` 所含 PluginHost、PluginRegistry，临时注入标签验证函数。验证清单激活、重复注册拒绝、真实文件写入与写入失败、undo 和 redo。另按 E04 的输入对比默认 CLI 与独立编译的 final，stdout 503 字节、stderr 43 字节、保存 SVG 195 字节，各自完全一致。

**AI 建议与核查**　按内容比较并在实例中只保存标记集合。复核时特意检查了遍历提前结束可能漏标后续兄弟的情况。包入口测试验证两个子节点同时变化时均标星，替换某个节点、重排和两个会话相同 ID 的用例也通过。

**集成顺序**　组长先按 #3、#4、#6、#7 的依赖顺序合入。每次父项合入后将对应子 PR 改指 `develop` 并复核差异。保留本插件原始分支和实现提交，勿将 E05 合回 E04。A 在 `src/bootstrap/main.ts` 的装配处先激活插件，再按注册顺序把同一实例传给 E04 观察列表和 E03 渲染端。示例见 `tests/p2/E/starEditor.ts`。默认 CLI 未启用该插件，正式代码装配与配置装配的两份接入证明待 A 协调。临时宿主验证仅覆盖上述场景。

**本人验收（LWJLYQ）**　成员本人已确认 E05 的 3 项独立测试和 11 项专项测试全部通过，星号演示符合预期，认可按保存内容判断修改状态及向祖先传播的设计。
