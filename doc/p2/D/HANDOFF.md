# D 组交接记录

**当前进度**　chinacodeking（jhcoding）· D01 已完成实现与测试，本地复验通过，[PR #11](https://github.com/arcflute/svg-editor-phase2/pull/11) 已创建（目标 `develop`）；待成员本人确认。下一步 D02。

## D01 · 通用 ShapeProvider 注册、构造与参数描述

| 项目 | 记录 |
|---|---|
| 成员与角色 | chinacodeking（jhcoding），角色 D |
| 分支与目标 | `p2/D/01-shape-provider` → `develop` |
| 父基线 | `1cdd4c231d9ecf05c8f7e09989fc2a2ddbfc0558`（A01 合并提交；已核实位于 `origin/develop` 第一父链，原 `final` 是祖先） |
| 实现及测试提交 | [`e782315f9f60240426428f15a9435dc1c5ddc3cc`](https://github.com/arcflute/svg-editor-phase2/commit/e782315f9f60240426428f15a9435dc1c5ddc3cc) |
| 依赖及顺序 | 无待合前置 PR。D01 是本角色首个 PR；后续 D02–D04 依赖本步接口，D05–D08 为独立 box 分支链。 |
| 上一 PR 与最早时间 | 已分页查 `arcflute/svg-editor-phase2` 与 `arcflute/dsh-plugin` 两个仓库中本人（chinacodeking）全部状态 PR，均无记录（查询时间 2026-12-15 16:14:02 北京时间）；本次为首次创建，无需等待前置间隔。以下均为北京时间（UTC+8）。 |
| 本次 PR 与创建时间 | [PR #11](https://github.com/arcflute/svg-editor-phase2/pull/11) · 2026-12-15 16:14:09（UTC+8，GitHub `created_at` 为 `2026-12-15T08:14:09Z`），目标 `develop`，来源分支 `p2/D/01-shape-provider`。 |
| 创建后回读 | OPEN、非草稿；`develop` ← `p2/D/01-shape-provider`；创建时 head 为 `d30db488c637017dc8941579cde93124d725ae43`；6 个变更文件含 `doc/p2/D/HANDOFF.md`；检查任务 0 项、提交状态 0 项（未取得 CI 通过结果）。回填提交后最终 head 以分支推送结果为准。 |
| 下次最早新建 PR | 2026-12-15 16:34:09（UTC+8）；新建前须再次分页查询两仓库本人全部状态 PR。 |
| 修改文件 | `src/domain/ShapeProvider.ts`（新增）、`src/domain/ShapeFactory.ts`、`tests/p2/D/ShapeProvider.test.ts`、`tests/p2/D/FakeShape.ts`、`tests/p2/D/FakeShapeProvider.ts`、本文件。 |

### 行为、接口与接入

1. 新增内核接口 [ShapeProvider.ts](../../../src/domain/ShapeProvider.ts)，包含逻辑类型名 `type`、有序位置参数 `parameters` 与构造方法 `create(id, attributes, children?)`。构造方法返回可独立挂接的 `Shape`，由提供者校验自身属性，并遵守非容器拒绝子节点、失败前不接管调用方子树等约定。
2. [ShapeFactory.ts](../../../src/domain/ShapeFactory.ts) 增加可选构造参数 `readonly ShapeProvider[]`。未传参数时保留原六种内置图形的行为；**显式传入数组（包括空数组）即进入 provider 模式**，工厂的类型集合恰为传入的提供者。构造时按传入顺序复制并冻结参数描述；重复类型、空白类型或非数组参数分别报 `DomainError('DUPLICATE_SHAPE_PROVIDER', 'duplicate shape provider: <type>')`、`DomainError('INVALID_SHAPE_PROVIDER', 'shape provider type must not be empty')`、`DomainError('INVALID_SHAPE_PROVIDER', 'shape provider <type> parameters must be an array')`。这些是装配期错误，不是 CLI 新错误通道。
3. 未知类型在两种模式下继续报原有 `DomainError('UNKNOWN_SHAPE_TYPE', 'unknown shape type: <type> (is the plugin loaded?)')`。provider 模式的 `create` 只把中性属性与子节点交给对应提供者，不在工厂内重新按类型分派；`describe`、`descriptions` 供原有 `create` 参数解析与 `help` 复用。
4. 未修改任何共享命令、会话、启动文件或 XML 代码。`CreateCommand`、`CommandDispatcher`、`HelpCommand` 原样消费工厂接口；本步新增测试通过真实 `EditorSession` 与 `CommandDispatcher` 验证了自定义类型 `note` 的 `init`、`create`、`help` 路径。

公开形状提供者的最小示例：

```ts
import { ShapeFactory } from '../domain/ShapeFactory.js';
import type { ShapeProvider } from '../domain/ShapeProvider.js';

const note: ShapeProvider = {
  type: 'note',
  parameters: [
    { name: 'width', attribute: 'width', kind: 'number' },
    { name: 'caption', attribute: 'text', kind: 'text' },
  ],
  // 由真实插件实现：校验 attributes，必要时采用 children，并构造具体 Shape
  create: (id, attributes, children) => createNoteShape(id, attributes, children),
};

const factory = new ShapeFactory([note]);
factory.describe('note');
const shape = factory.create('note', 'n1', { width: 24, text: 'Hello' });
```

`createNoteShape` 示例仅表示插件自有构造入口，不在本步生产代码中。

接入边界：

- A 后续把 `shapes` 类别绑定为 `ShapeProvider`，对 `type`、`parameters`、`create` 做运行时校验，并用已提交的提供者数组构造工厂。建议注册名等于 `provider.type`。
- 本步默认无参构造仍使用旧的六种内置定义，因此当前 CLI 行为未变；provider 模式目前由测试替身和调用方显式传参使用。D02 将把六种默认图形迁为显式提供者并提供默认图形注册函数，再供 A 接入，本步不提前改动启动装配。
- 本步不包含 XML 识别/读回和默认六图形迁移；这些属于 D02/D03。

### 验证与复现

环境：Windows 11（`Microsoft Windows NT 10.0.26200.0`）、Node.js v22.24.0、npm 10.9.9、Git 2.54.0.windows.1、Vitest 5.0.5。运行仓库脚本时须让 Node 22 位于 `PATH`，避免 npm 脚本由系统其他 Node 主版本执行；本机 Node 进程写入系统 Temp 受限，复验时把 `TEMP`/`TMP` 指向工作区外的本地临时目录。未修改仓库配置或锁文件。

| 检查 | 实际结果 |
|---|---|
| `npm run typecheck` | 退出 0 |
| `npm test -- tests/p2/D/ShapeProvider.test.ts --reporter=verbose` | 1 文件 5/5 通过 |
| `npm test` | 22 文件 398/398 通过（基线为 21 文件 393 项） |
| `npm run build` | 退出 0 |
| `git diff --check` | 退出 0 |
| 编译入口冒烟 | 退出 0，stderr 0 字节；固定输入的 stdout SHA-256 为 `0f77f2465a0738b0a3f01c134920bfa98828206738eb3cfc21a81cdc2efa2663` |

复现命令：

```sh
npm ci
npm run typecheck
npm test -- tests/p2/D/ShapeProvider.test.ts --reporter=verbose
npm test
npm run build
git diff --check
printf '%s\n' init 'create rect r1 10 20 100 50 red' 'create text t1 20 45 "你好 SVG"' tree help | node dist/bootstrap/main.js
```

新增 5 项测试覆盖：显式提供者顺序与冻结元数据；构造时转发属性与子节点；未知类型、空白/重复提供者、非法参数数组；无参构造保留六种内置；真实 `create`/`help` 命令消费自定义提供者元数据。替身仅存在于 `tests/p2/D/`，不进入生产代码；`FakeShapeProvider` 使用真实 `DomainError` 验证非容器拒绝子节点。

### AI 建议、复查与人工确认

- AI 完成实现并做本地复查，重点是：默认无参构造与旧行为隔离、显式空数组不回退内置、元数据在构造时复制冻结（后续修改原数组不影响工厂）、重复与非法注册先失败、自定义类型经现有 `create`/`help` 命令实际走通、以及未违反 D 的可写范围。
- 选择“provider 模式显式启用、默认六图形暂留”的拆分方式，是为了满足本步只实现通用注册与构造，把默认迁移留给 D02；本步没有修改共享命令/会话/启动文件。
- 未引入新的依赖或锁文件变化，未上传任务包、凭据或构建产物。
- **成员本人（chinacodeking）人工复核待确认**；以上为本机真实执行结果，不以 AI 自检替代成员本人确认。

### 待联调与下一步

- 需 A 在最终装配中绑定 `ShapeProvider` 守卫、收集已注册 shapes 并按提供者顺序构造工厂；当前不要直接把启动入口切到空提供者数组。
- D02 将交付六种内置图形的 `ShapeProvider` 实现与默认图形注册函数，保持原 `create` 参数、输出与 CLI 行为逐字节兼容，并为本步接口补默认实现。
- D03 再为读回扩展提供者能力；读回降级策略和 ADR 在后续步骤落实。
