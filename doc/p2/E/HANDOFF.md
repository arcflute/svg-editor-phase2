# E 组交接记录

**当前进度**　LWJLYQ · E01 已完成实现及本地检查，[PR #3](https://github.com/arcflute/svg-editor-phase2/pull/3) 已创建，等待评审。成员本人已确认 E01 验收通过，下一步为 E02 属性事务。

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
