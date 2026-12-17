# D 组交接记录

**集成交接**　XML 兼容、box 构建、读回与复合节点保护已联调。见[集成报告](../A/INTEGRATION.md)。下文的分支和审核状态保留当时记录。

## 原阶段记录

**当前进度**　chinacodeking（jhcoding）· D01–D08 均已实现，本机复验通过，[PR #19](https://github.com/arcflute/svg-editor-phase2/pull/19) 已创建（暂以 D07 分支为依赖目标）；D01 [PR #11](https://github.com/arcflute/svg-editor-phase2/pull/11)、D02 [PR #12](https://github.com/arcflute/svg-editor-phase2/pull/12)、D03 [PR #14](https://github.com/arcflute/svg-editor-phase2/pull/14)、D04 [PR #15](https://github.com/arcflute/svg-editor-phase2/pull/15)、D05 [PR #16](https://github.com/arcflute/svg-editor-phase2/pull/16)、D06 [PR #17](https://github.com/arcflute/svg-editor-phase2/pull/17)、D07 [PR #18](https://github.com/arcflute/svg-editor-phase2/pull/18) 仍开放且未合并。A 接入证明与成员本人人工复核待后续完成。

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

## D02 · 六种默认图形迁移为显式 ShapeProvider

| 项目 | 记录 |
|---|---|
| 成员与角色 | chinacodeking（jhcoding），角色 D |
| 分支与目标 | `p2/D/02-default-shapes` → `p2/D/01-shape-provider`（因依赖 #11 暂指向父分支；#11 合入后改指 `develop` 并复查差异） |
| 父基线 | `dcf9977c4f767c191133471236917ce70156933e`（D01 [PR #11](https://github.com/arcflute/svg-editor-phase2/pull/11) 分支 head；已核对远端分支） |
| 实现及测试提交 | [`98bbe5264a35e2d44e29567f928d9112ec4af2f8`](https://github.com/arcflute/svg-editor-phase2/commit/98bbe5264a35e2d44e29567f928d9112ec4af2f8) |
| 依赖及顺序 | 依赖 D01 的 `ShapeProvider`/`ShapeFactory` 接口；须先合入 [PR #11](https://github.com/arcflute/svg-editor-phase2/pull/11)。D01 尚未合入，故本 PR 暂以 D01 分支为目标。 |
| 上一 PR 与最早时间 | 上一 PR 为 [PR #11](https://github.com/arcflute/svg-editor-phase2/pull/11)，创建于 2026-12-15 16:14:09（北京时间）；加 1200 秒后最早可于 2026-12-15 16:34:09（北京时间）新建本 PR。以下均为北京时间（UTC+8）。 |
| 本次 PR 与创建时间 | [PR #12](https://github.com/arcflute/svg-editor-phase2/pull/12) · 2026-12-15 16:34:32（UTC+8，GitHub `created_at` 为 `2026-12-15T08:34:32Z`），目标分支暂为 `p2/D/01-shape-provider`。 |
| 创建后回读 | OPEN、非草稿；`p2/D/01-shape-provider` ← `p2/D/02-default-shapes`；创建时 head 为 `f5de1eb2aaa9213a58665b2d422983eecabf6ed7`；11 个变更文件含 `doc/p2/D/HANDOFF.md`；检查任务 0 项、提交状态 0 项（未取得 CI 通过结果）。D01 合入后须把本 PR 改指 `develop` 并复查差异。 |
| 下次最早新建 PR | 2026-12-15 16:54:32（UTC+8）；新建前须再次分页查询两仓库本人全部状态 PR。 |
| 修改文件 | `src/domain/ShapeFactory.ts`、新增的 `BuiltinShapeProvider.ts`、`RectProvider.ts`、`CircleProvider.ts`、`EllipseProvider.ts`、`LineProvider.ts`、`TextProvider.ts`、`GroupProvider.ts`、`defaultShapes.ts`、`tests/p2/D/DefaultShapeProviders.test.ts`、本文件。 |

### 行为、接口与接入

- `ShapeFactory` 现在始终通过注册的提供者完成 `create`/`describe`/`descriptions`，不再保留按类型构造或参数表的内核分支。无参构造使用 `defaultShapeProviders()`；显式传入数组时只使用传入提供者，空数组仍保持无图形类型。
- 六个内置提供者继承 [BuiltinShapeProvider.ts](../../../src/domain/BuiltinShapeProvider.ts)，按原有顺序校验必需几何、拒绝非容器子节点、应用属性（含可选样式），并保持先验证属性再接管子树的旧行为；构造结果、参数元数据、缺省样式和错误文本与 D01 基线一致。
- [defaultShapes.ts](../../../src/domain/defaultShapes.ts) 导出两个显式注册入口：`defaultShapeProviders()` 返回按 `rect, circle, ellipse, line, text, g` 顺序的新提供者实例；`registerDefaultShapes(register)` 以 `(name, provider)` 回调逐个调用。A 可如下接线（`stage` 为 A 的注册上下文）：

```ts
registerDefaultShapes((name, provider) => stage.context.register('shapes', name, provider));
// 待 A 的注册表提交后，按其顺序收集：
const factory = new ShapeFactory(providersFromRegistry);
```

- 本步没有修改共享命令、会话、启动入口、XML、依赖或锁文件；A 后续绑定运行时守卫和最终装配。
- 默认 CLI 仍由 `new ShapeFactory()` 获得六种默认图形；XML 读回仍使用同一个工厂。D03 再为提供者补 XML 识别/读回能力，D05 起在独立分支提供 box 包。

### 验证与复现

环境同 D01：Windows 11（`Microsoft Windows NT 10.0.26200.0`）、Node.js v22.24.0、npm 10.9.9、Vitest 5.0.5；运行脚本时 Node 22 位于 `PATH`，本机 `TEMP`/`TMP` 指向工作区外的临时目录。未修改仓库配置或锁文件。

| 检查 | 实际结果 |
|---|---|
| `npm run typecheck` | 退出 0 |
| `npm test -- tests/p2/D/DefaultShapeProviders.test.ts --reporter=verbose` | 1 文件 3/3 通过 |
| `npm test` | 23 文件 401/401 通过（D01 基线为 22 文件 398 项） |
| `npm run build` | 退出 0 |
| `git diff --check` | 退出 0 |
| 编译入口兼容冒烟 | 退出 0，stderr 0 字节；与 D01 相同的固定输入 stdout SHA-256 完全相同（`0f77f2465a0738b0a3f01c134920bfa98828206738eb3cfc21a81cdc2efa2663`） |

复现命令：

```sh
npm run typecheck
npm test -- tests/p2/D/DefaultShapeProviders.test.ts --reporter=verbose
npm test
npm run build
git diff --check
printf '%s\n' init 'create rect r1 10 20 100 50 red' 'create text t1 20 45 "你好 SVG"' tree help | node dist/bootstrap/main.js
```

新增 3 项测试覆盖：六个默认提供者的注册顺序/名称/类型一致；无参工厂的六类构造结果与参数元数据兼容；经注册回调收集提供者后再构造工厂时的容器子节点、样式传播及旧错误文本。原有 398 项回归（含全部领域、应用、XML 与 CLI 回放测试）全部通过。

### AI 建议、复查与人工确认

- AI 采用共享抽象基类 `BuiltinShapeProvider` 承载六种图形共用的构造模板，避免把逻辑重复到六个提供者；复查时逐项对照了旧 `ShapeFactory.create` 的构造、容器检查、属性应用和子树接管顺序。
- 本步确认 `ShapeFactory` 内已没有六种具体类的类型表或构造分支；默认六图形通过 `ShapeProvider` 实例和显式注册函数提供。
- **成员本人（chinacodeking）人工复核待确认**；以上为 AI 在本机真实执行的结果。PR 暂以父分支为目标，待 #11 合入后改指 `develop` 并重新核对差异。

### 待联调与下一步

- 需 A 绑定 `ShapeProvider` 运行时守卫，按注册表提交后的顺序收集提供者并构造工厂；若继续使用 `new ShapeFactory()`，其内部会调用 `defaultShapeProviders()`，但最终装配应优先使用 A 注册表收集的提供者以包含插件（例如后续 box）。
- D03 将扩展提供者的通用 XML 识别、读回与缺插件降级，并保持六种默认图形的旧 XML 往返与无专用插件降级行为。

## D03 · 通用 XML 识别、读回与降级

| 项目 | 记录 |
|---|---|
| 成员与角色 | chinacodeking（jhcoding），角色 D |
| 分支与目标 | `p2/D/03-xml-readback` → `p2/D/02-default-shapes`（依赖链暂指向 D02 分支；D01/D02 合入后改指 `develop` 并复查差异） |
| 父基线 | `5969dd9e39518686443d393e3b9881b147aeae68`（D02 分支 head） |
| 实现及测试提交 | [`fbc0e143e9a74cfc443e52f8a2c27678bb24e32a`](https://github.com/arcflute/svg-editor-phase2/commit/fbc0e143e9a74cfc443e52f8a2c27678bb24e32a) |
| 依赖及顺序 | 依赖 D01/D02（[PR #11](https://github.com/arcflute/svg-editor-phase2/pull/11)、[PR #12](https://github.com/arcflute/svg-editor-phase2/pull/12)）；合并顺序为先 #11、再 #12、再本 PR。 |
| 上一 PR 与最早时间 | 上一 PR 为 [PR #12](https://github.com/arcflute/svg-editor-phase2/pull/12)，创建于 2026-12-15 16:34:32（北京时间）；最早可于 2026-12-15 16:54:32（北京时间）新建本 PR。以下均为北京时间（UTC+8）。 |
| 本次 PR 与创建时间 | [PR #14](https://github.com/arcflute/svg-editor-phase2/pull/14) · 2026-12-15 16:54:53（UTC+8，GitHub `created_at` 为 `2026-12-15T08:54:53Z`），目标分支暂为 `p2/D/02-default-shapes`。 |
| 创建后回读 | OPEN、非草稿；`p2/D/02-default-shapes` ← `p2/D/03-xml-readback`；创建时 head 为 `2632cf7d3e78f5ef0a9d6aaf6a911571517f0512`；8 个变更文件含 `doc/p2/D/HANDOFF.md`；检查任务 0 项、提交状态 0 项（未取得 CI 通过结果）。父 PR 合入后须改指 `develop` 并复查差异。 |
| 下次最早新建 PR | 2026-12-15 17:14:53（UTC+8）；新建前须再次分页查询两仓库本人全部状态 PR。 |
| 修改文件 | `src/domain/ShapeReadContext.ts`（新增）、`ShapeProvider.ts`、`ShapeFactory.ts`、`src/infrastructure/XmlSvgCodec.ts`、`tests/infrastructure/XmlSvgCodec.test.ts`、`tests/p2/D/BadgeProvider.ts`（新增）、`tests/p2/D/XmlProviderReadback.test.ts`（新增）、本文件。 |

### 行为、接口与接入

- `ShapeProvider` 增加可选元数据：`displayKind`（序列化元素名/显示类型，缺省为 `type`）、`dataKind`（`data-kind` 标记）和 `readElement(context)`（自定义读回钩子）。新增中立的 [ShapeReadContext.ts](../../../src/domain/ShapeReadContext.ts)：`id`、已去掉 `id`/`data-kind` 的原始字符串 `attributes`、原始 `text`、已构造的 `children`。未提供 `readElement` 时由 XML 适配层按原 `parameters` 规则读回并调用 `create`；提供时由提供者自行校验属性与文本，读回失败直接抛出，不回落普通读法。
- `ShapeFactory` 在构造时校验可选元数据并为每个提供者建立 `(displayKind, dataKind?)` 索引；重复身份报 `DomainError('DUPLICATE_XML_PROVIDER', 'duplicate XML provider: <displayKind> (<dataKind>)')`，空白显示/数据标记报 `INVALID_SHAPE_PROVIDER`。新增公开查询 `xmlProvider(elementName, dataKind?)`，XML 适配层只通过它选择提供者，不在内核枚举类型。
- `XmlSvgCodec` 移除 `box` 专用分支。读回时先按 `displayKind` + `data-kind` 查专用提供者；找不到专用但存在普通元素提供者时，先按普通提供者构造，再要求其为容器并输出 `warning: imported <dataKind> <id> as ordinary <elementName>`（`box` 情形与原 `warning: imported box <id> as ordinary g` 逐字一致）；非容器或空白标记报 `unsupported data-kind`。自动 ID、显式 ID 双遍检查与警告顺序保持不变。
- **行为扩展须知**：旧实现对 `<g data-kind="unknown">` 报 `unsupported data-kind`；现在任何普通容器上的未声明 `data-kind` 都按通用规则降级并警告。否则未加载插件时无法降级 `box`，只能在内核重新写死 `box`。共享测试 [XmlSvgCodec.test.ts](../../../tests/infrastructure/XmlSvgCodec.test.ts) 已把该拒绝用例改为“容器外/非容器的 data-kind”检查；此变更需 A/组长知悉并在根文档/ADR 中汇总。
- 本步未实现提供者写回钩子与 box 序列化/读回；D05/D06 将使用 `displayKind='g'`、`dataKind='box'` 与 `readElement`。A 的运行时校验需接受新增可选字段，并可将 `ShapeProvider.displayKind` 作为显示类型映射的取值来源；D 后续会给出完整映射说明。
- 未修改共享命令、会话、启动入口、依赖或锁文件。

### 验证与复现

环境同前：Windows 11、Node.js v22.24.0、npm 10.9.9、Vitest 5.0.5。未修改仓库配置或锁文件。

| 检查 | 实际结果 |
|---|---|
| `npm run typecheck` | 退出 0 |
| `npm test -- tests/p2/D/XmlProviderReadback.test.ts --reporter=verbose` | 1 文件 5/5 通过 |
| `npm test` | 24 文件 406/406 通过（D02 基线 23 文件 401 项） |
| `npm test -- tests/infrastructure/XmlSvgCodec.test.ts` | 1 文件 38/38 通过 |
| `npm run build` | 退出 0 |
| `git diff --check` | 退出 0 |
| 编译入口兼容冒烟 | 退出 0，stderr 0 字节；stdout SHA-256 仍为 `0f77f2465a0738b0a3f01c134920bfa98828206738eb3cfc21a81cdc2efa2663` |

复现命令：

```sh
npm run typecheck
npm test -- tests/p2/D/XmlProviderReadback.test.ts --reporter=verbose
npm test
npm run build
git diff --check
printf '%s\n' init 'create rect r1 10 20 100 50 red' 'create text t1 20 45 "你好 SVG"' tree help | node dist/bootstrap/main.js
```

新增 5 项测试覆盖：带 `displayKind`/`dataKind` 的替身提供者经 `readElement` 接收原始属性、文本与已构造子节点；未声明 `data-kind` 的容器降级并警告、空白标记拒绝；提供者读回抛错时不回落；重复序列化身份拒绝；空白显示/数据标记拒绝。替换了共享 XML 测试中旧的未知标记拒绝行，并新增非容器标记拒绝行。

### AI 建议、复查与人工确认

- AI 复查了 ID 警告顺序、根属性/命名空间/文本校验、六类默认 XML 往返和旧 CLI 字节输出；确认 `XmlSvgCodec` 不再出现 `box` 字面量，box 专属逻辑留待插件与提供者。
- 识别与降级采用声明式的 `displayKind`/`dataKind` 索引，而非按标签逐个分支；`readElement` 保留提供者对结构和失败策略的控制，满足后续 box 的“完整拒绝或提供者自行决定降级”要求（D06 将把选择写入 ADR）。
- **成员本人（chinacodeking）人工复核待确认**；以上为 AI 在本机实际执行的结果。共享测试行为变更需 A/组长审阅。

### 待联调与下一步

- 需 A 为 `ShapeProvider` 守卫增加可选字段校验，并确认共享测试变更与根文档的语义说明；集成时可在创建插件上下文前完成 `registerDefaultShapes`。
- D04 将实现通用子树 ID 检查与结构保护（供后续 box 必需子件使用）；D05/D06 实现 box 包构造、整体操作、序列化与读回。

## D04 · 通用子树 ID 检查与结构保护

| 项目 | 记录 |
|---|---|
| 成员与角色 | chinacodeking（jhcoding），角色 D |
| 分支与目标 | `p2/D/04-structure-guards` → `p2/D/03-xml-readback`（依赖链暂指向 D03 分支；父 PR 合入后改指 `develop` 并复查差异） |
| 父基线 | `839b9ca5ef23af1a81555004f86f26a390fea44c`（D03 分支 head） |
| 实现及测试提交 | [`046633b093c8006552ece5955db40807ed0206e3`](https://github.com/arcflute/svg-editor-phase2/commit/046633b093c8006552ece5955db40807ed0206e3) |
| 依赖及顺序 | 依赖 D01/D02/D03（[PR #11](https://github.com/arcflute/svg-editor-phase2/pull/11)、[PR #12](https://github.com/arcflute/svg-editor-phase2/pull/12)、[PR #14](https://github.com/arcflute/svg-editor-phase2/pull/14)）；合并顺序依次为 #11 → #12 → #14 → 本 PR。 |
| 上一 PR 与最早时间 | 上一 PR 为 [PR #14](https://github.com/arcflute/svg-editor-phase2/pull/14)，创建于 2026-12-15 16:54:53（北京时间）；最早可于 2026-12-15 17:14:53（北京时间）新建本 PR。以下均为北京时间（UTC+8）。 |
| 本次 PR 与创建时间 | [PR #15](https://github.com/arcflute/svg-editor-phase2/pull/15) · 2026-12-15 17:15:26（UTC+8，GitHub `created_at` 为 `2026-12-15T09:15:26Z`），目标分支暂为 `p2/D/03-xml-readback`。 |
| 创建后回读 | OPEN、非草稿；`p2/D/03-xml-readback` ← `p2/D/04-structure-guards`；创建时 head 为 `cce4c317175e49f9c37abaf16233dbd39954d904`；4 个变更文件含 `doc/p2/D/HANDOFF.md`；检查任务 0 项、提交状态 0 项（未取得 CI 通过结果）。父 PR 合入后须改指 `develop` 并复查差异。 |
| 下次最早新建 PR | 2026-12-15 17:35:26（UTC+8）；新建前须再次分页查询两仓库本人全部状态 PR。 |
| 修改文件 | `src/domain/TreeNode.ts`、`tests/p2/D/GuardedGroup.ts`（新增）、`tests/p2/D/StructureProtection.test.ts`（新增）、本文件。 |

### 行为、接口与接入

- [TreeNode.ts](../../../src/domain/TreeNode.ts) 增加两个默认无操作的受保护钩子：`assertCanDetachChild(childId)`（子节点被移出/摘除前由直接父节点决定是否否决）与 `assertCanUngroup()`（节点自身被解组前决定是否否决）。子类可覆盖并提供自己的 `DomainError` 与文案。
- 钩子在**任何树/索引修改前**调用：`removeNode` 检查直接父节点；`reparentNode` 仅在换父级时检查旧父节点（同一父级内的 front/back/addto 重排仍允许）；`groupNodes` 对每个被选节点检查其原父节点；`ungroupNode` 先检查被解组节点自身（置于顶层容器限制之前），再检查其父节点是否允许摘除。删除整个受保护容器本身仍允许（由该容器父节点决定），只有直接摘除受保护子节点被拒绝。
- 子树 ID 检查沿用并验证既有通用能力：`insertNode` 与 `initializeRoot` 在修改前扫描整个新增子树的索引冲突与子树内部重复 ID，失败时节点保持 detached、文档不变。本步用 detached 复合子树增加冲突/内部重复/成功后可用性的测试；未改变现有 ID 规则与错误文本。
- 不修改共享命令、会话、启动入口、依赖或锁文件；不新增任何类型枚举。`box` 后续在自身容器类中覆盖这两个钩子即可保护 `<id>-rect`/`<id>-label` 并拒绝 `ungroup`。
- 测试替身 [GuardedGroup.ts](../../../tests/p2/D/GuardedGroup.ts) 保护直接子节点 `p`，并抛出 `cannot detach required child: p` 与 `cannot ungroup composite shape: g`。这些文案由形状子类决定；box 的最终文案将在 D05/D08 固定为原题要求。

### 验证与复现

环境同前：Windows 11、Node.js v22.24.0、npm 10.9.9、Vitest 5.0.5。未修改仓库配置或锁文件。

| 检查 | 实际结果 |
|---|---|
| `npm run typecheck` | 退出 0 |
| `npm test -- tests/p2/D/StructureProtection.test.ts --reporter=verbose` | 1 文件 3/3 通过 |
| `npm test` | 25 文件 409/409 通过（D03 基线 24 文件 406 项） |
| `npm run build` | 退出 0 |
| `git diff --check` | 退出 0 |
| 编译入口兼容冒烟 | 退出 0，stderr 0 字节；stdout SHA-256 仍为 `0f77f2465a0738b0a3f01c134920bfa98828206738eb3cfc21a81cdc2efa2663` |

复现命令：

```sh
npm run typecheck
npm test -- tests/p2/D/StructureProtection.test.ts --reporter=verbose
npm test
npm run build
git diff --check
printf '%s\n' init 'create rect r1 10 20 100 50 red' 'create text t1 20 45 "你好 SVG"' tree help | node dist/bootstrap/main.js
```

新增 3 项测试覆盖：受保护子节点的 remove/reparent/group 全部被否决且文档、索引和 detached 容器不变；composite 自身 ungroup 被否决（即使位于根级）；受保护容器子节点 ungroup 时触发父级摘除守卫；冲突 ID、子树内部重复 ID 在插入前失败且无残留，合法复合子树随后可正常插入。

### AI 建议、复查与人工确认

- AI 复查了钩子调用顺序与失败原子性：所有钩子在树/索引写入前调用；`ungroup` 的先自身后父级顺序使 composite 的专用文案优先于顶层容器限制，同时保持普通顶层组原错误；同父重排与删除整个 composite 不被误拦截。
- `TreeNode` 的 ID 扫描原本已是通用能力；本步用复合子树测试明确验证了“新增子树 ID 预检、内部重复、失败无残留”，未伪造新的 ID API，也未改变原有错误消息。
- **成员本人（chinacodeking）人工复核待确认**；以上为 AI 在本机实际执行的结果。

### 待联调与下一步

- 需 A/其他角色知悉：后续 box 的容器类将覆盖 `assertCanDetachChild` 与 `assertCanUngroup`；这些是受保护钩子而非新增公共命令。
- D05 将新增 `plugins/box/` 的 `BoxProvider` 与可加载入口，使用 `displayKind='g'`、`dataKind='box'` 和本步结构钩子；随后 D06 补序列化/读回/损坏拒绝，D07 补 `box-fill`/`box-label` 处理器。

## D05 · box 包的构造、派生 ID 与整体操作

| 项目 | 记录 |
|---|---|
| 成员与角色 | chinacodeking（jhcoding），角色 D |
| 分支与目标 | `p2/D/05-box-package` → `p2/D/04-structure-guards`（依赖链暂指向 D04 分支；父 PR 合入后改指 `develop` 并复查差异） |
| 父基线 | `f224b9a243aa30f86d1ccbc529a540fb66d5c7c6`（D04 分支 head） |
| 实现及测试提交 | [`b215d4efa10e00117c584429f402dee9fb36611f`](https://github.com/arcflute/svg-editor-phase2/commit/b215d4efa10e00117c584429f402dee9fb36611f) |
| 依赖及顺序 | 依赖 D01–D04（[PR #11](https://github.com/arcflute/svg-editor-phase2/pull/11)、[PR #12](https://github.com/arcflute/svg-editor-phase2/pull/12)、[PR #14](https://github.com/arcflute/svg-editor-phase2/pull/14)、[PR #15](https://github.com/arcflute/svg-editor-phase2/pull/15)）；合并顺序依次为 #11 → #12 → #14 → #15 → 本 PR。 |
| 上一 PR 与最早时间 | 上一 PR 为 [PR #15](https://github.com/arcflute/svg-editor-phase2/pull/15)，创建于 2026-12-15 17:15:26（北京时间）；最早可于 2026-12-15 17:35:26（北京时间）新建本 PR。以下均为北京时间（UTC+8）。 |
| 本次 PR 与创建时间 | [PR #16](https://github.com/arcflute/svg-editor-phase2/pull/16) · 2026-12-15 17:35:59（UTC+8，GitHub `created_at` 为 `2026-12-15T09:35:59Z`），目标分支暂为 `p2/D/04-structure-guards`。 |
| 创建后回读 | OPEN、非草稿；`p2/D/04-structure-guards` ← `p2/D/05-box-package`；创建时 head 为 `63203c3bba19bbd18a852919c911b203c21de8f3`；9 个变更文件含 `doc/p2/D/HANDOFF.md`；检查任务 0 项、提交状态 0 项（未取得 CI 通过结果）。父 PR 合入后须改指 `develop` 并复查差异。 |
| 下次最早新建 PR | 2026-12-15 17:55:59（UTC+8）；新建前须再次分页查询两仓库本人全部状态 PR。 |
| 修改文件 | `src/application/CreateCommand.ts`、`src/domain/ShapeDescription.ts`、`src/domain/ShapeKinds.ts`（新增）、`plugins/box/package.json`（新增）、`plugins/box/src/Box.ts`（新增）、`BoxProvider.ts`（新增）、`index.ts`（新增）、`tests/p2/D/BoxPackage.test.ts`（新增）、本文件。 |

### 行为、接口与接入

- 新增 [ShapeKinds.ts](../../../src/domain/ShapeKinds.ts)：`ShapeKinds.kindOf(description)` 返回 `description.kind ?? description.type`，作为 D 提供的“形状描述 → 逻辑类型”映射；`ShapeDescription` 增加可选 `kind`。`Box` 继承 `Group`，显示/序列化类型保持 `g`，`describe()` 增加 `kind: 'box'`。A 可把 `ShapeKinds.kindOf` 传给 E 的 `AttributeHandlers`/`TreeDecorators`，逻辑类型为 `box`、显示类型为 `g`；未改 E 的代码。
- [BoxProvider.ts](../../../plugins/box/src/BoxProvider.ts)：注册名 `box`，参数 `x/y/w/h/label`（`w→width`、`h→height`、`label` 为必填引用文本）；构造 `rect#<id>-rect`（默认 `fill=#4a90d9`）与 `text#<id>-label`（坐标 `x+20`、`y+h/2+5`，文本为 label），顺序为先矩形后文字，并允许追加调用方提供的子节点。派生 ID 冲突由文档整子树 ID 检查拒绝并整条命令回滚。
- [Box.ts](../../../plugins/box/src/Box.ts) 复用 D04 结构钩子：直接删除/移出 `<id>-rect` 或 `<id>-label` 报 `cannot detach required child: <id>`，`ungroup box` 报 `cannot ungroup composite shape: <id>`（与原题 §4.4/§4.2 文案一致）；删除整个 box、移动/缩放 box、收编到组、嵌套 `create box … in <box>` 均正常。上述行为由真实 `ShapeFactory`、`EditorSession` 与 `CommandDispatcher` 验证。
- [CreateCommand.ts](../../../src/application/CreateCommand.ts) 使用提供者的逻辑类型输出摘要；当显示类型与逻辑类型不同时追加显示子树细节。`create box n1 120 100 160 60 "开始"` 的实际输出为 `box#n1 created (g#n1 + rect#n1-rect + text#n1-label)`，内置六图形的输出不变。`move/delete/scale/group` 等共享命令的摘要仍使用 `shape.type`（显示类型 `g`）；要让 §6.1 B 的 `box#` 摘要完整复现，A/C 集成需用 `ShapeKinds.kindOf` 一类的逻辑类型映射。此点列入待联调，不在本步改他人命令。
- 新增 [package.json](../../../plugins/box/package.json)（名称 `@svgframe/plugin-shape-box`，当前 `contributes` 仅含 `shapes: ["box"]`）与 [index.ts](../../../plugins/box/src/index.ts)：默认导出同步 `activate(context, options)`，每次激活注册新的 `shapes/box` 提供者实例。D06 将补 `displayKind='g'`、`dataKind='box'`、`readElement` 与序列化；D07 将补 `box-fill`/`box-label` 处理器及 manifest attributes；因此本步尚未声明 XML 身份，避免在读到 `data-kind="box"` 时因尚无读回逻辑而与 `g` 提供者冲突。
- 已知中间状态：D05 尚未实现读回、保存往返、fill/label 传播；这些分别属于 D06/D07。`Box` 作为 Group 的移动/缩放/删除/分组/嵌套、派生 ID 冲突原子性与结构保护已实现。插件包入口当前指向 TypeScript 源文件，并相对导入内核领域模块；最终公共导出/编译路径与宿主加载由 A 收口，D08 做独立包与边界核验。

### 验证与复现

环境同前：Windows 11、Node.js v22.24.0、npm 10.9.9、Vitest 5.0.5。未修改根依赖或锁文件。

| 检查 | 实际结果 |
|---|---|
| `npm run typecheck` | 退出 0（包含被测试导入的 `plugins/box/src`） |
| `npm test -- tests/p2/D/BoxPackage.test.ts --reporter=verbose` | 1 文件 6/6 通过 |
| `npm test` | 26 文件 415/415 通过（D04 基线 25 文件 409 项） |
| `npm run build` | 退出 0（根构建仍只含 `src`） |
| `git diff --check` | 退出 0 |
| 编译入口兼容冒烟 | 退出 0，stderr 0 字节；未加载 box 时 stdout SHA-256 仍为 `0f77f2465a0738b0a3f01c134920bfa98828206738eb3cfc21a81cdc2efa2663` |

复现命令：

```sh
npm run typecheck
npm test -- tests/p2/D/BoxPackage.test.ts --reporter=verbose
npm test
npm run build
git diff --check
```

新增 6 项测试覆盖：插件激活注册 fresh `shapes/box`；工厂参数元数据与 box 子件布局/逻辑类型；真实 `create` 命令的 box 摘要与树查询；整体 move/group/嵌套/undo 与拒绝 ungroup；必要子件的删除/移出/分组守卫；box 自身、派生 rect/label ID 冲突时的整条命令回滚与无残留。

### AI 建议、复查与人工确认

- AI 依据 §4.4 与 §6.1 B 的两个样例确定默认 `fill=#4a90d9`、标签位置 `x+20, y+h/2+5`、矩形/文字顺序和 box 创建摘要；三个样例数值（n1/n2）均可复算。`y` 的居中公式是从两处高度为 60 的例子推得的项目选择，已记录，待成员/教师如有新样例再校准。
- 逻辑/显示类型采用 `ShapeDescription.kind` + `ShapeKinds.kindOf` + `shape.type=g`，与 E 已交付的 `TreeDecorators`/`AttributeHandlers` 注入式 `kindOf` 接口一致。已有 box 创建摘要精确匹配原题示例；其他命令摘要的逻辑类型显示留待 A/C 统一接线。
- 复查了历史克隆链：`Box.clone` 保留真实类与 kind；move/delete/undo 后重新查询 box 仍为逻辑 box；失败操作不改变文档（测试覆盖）。
- **成员本人（chinacodeking）人工复核待确认**；以上为 AI 在本机实际执行的结果。

### 待联调与下一步

- A 需为 box 提供/确认内核公开导出路径与插件加载方式（当前包入口为 TS 源、相对导入内核）；D08 将据此补齐独立包验证与边界核验。A/C 需在共享命令摘要与 E 的 `kindOf` 注入处使用 `ShapeKinds.kindOf` 以复现 `box#` 逻辑名称。
- D06 将补 `displayKind='g'`、`dataKind='box'`、`readElement`、保存/读回与损坏拒绝；D07 补 `box-fill`/`box-label` 处理器与 `attributes` 清单；D08 补完整 box 契约测试、读回 ADR 与独立包边界/接入证明。

## D06 · box 序列化、读回与损坏拒绝

| 项目 | 记录 |
|---|---|
| 成员与角色 | chinacodeking（jhcoding），角色 D |
| 分支与目标 | `p2/D/06-box-xml` → `p2/D/05-box-package`（依赖链暂指向 D05 分支；父 PR 合入后改指 `develop` 并复查差异） |
| 父基线 | `6f6992a076a2c3dd869ea4e770c44e2eb42068b2`（D05 分支 head） |
| 实现及测试提交 | [`5d53360d9bf64f4b9aa70aabf50df275126c0cad`](https://github.com/arcflute/svg-editor-phase2/commit/5d53360d9bf64f4b9aa70aabf50df275126c0cad) |
| 依赖及顺序 | 依赖 D01–D05（PR #11、#12、#14、#15、#16）；合并顺序依次为 #11 → #12 → #14 → #15 → #16 → 本 PR。 |
| 上一 PR 与最早时间 | 上一 PR 为 [PR #16](https://github.com/arcflute/svg-editor-phase2/pull/16)，创建于 2026-12-15 17:35:59（北京时间）；最早可于 2026-12-15 17:55:59（北京时间）新建本 PR（实现与验证完成时已满足）。以下均为北京时间（UTC+8）。 |
| 本次 PR 与创建时间 | [PR #17](https://github.com/arcflute/svg-editor-phase2/pull/17) · 2026-12-15 18:23:53（UTC+8，GitHub `created_at` 为 `2026-12-15T10:23:53Z`），目标分支暂为 `p2/D/05-box-package`。 |
| 创建后回读 | OPEN、非草稿；`p2/D/05-box-package` ← `p2/D/06-box-xml`；创建时 head 为 `3c4e268ec3ebf096fa2510147da89596e3530cfa`；4 个变更文件含 `doc/p2/D/HANDOFF.md`；检查任务 0 项、提交状态 0 项（未取得 CI 通过结果）。父 PR 合入后须改指 `develop` 并复查差异。 |
| 下次最早新建 PR | 2026-12-15 18:43:53（UTC+8）；新建前须再次分页查询两仓库本人全部状态 PR。 |
| 修改文件 | `plugins/box/src/Box.ts`、`plugins/box/src/BoxProvider.ts`、`tests/p2/D/BoxXml.test.ts`（新增）、本文件。 |

### 行为、接口与接入

- `BoxProvider` 现在声明 `displayKind='g'`、`dataKind='box'` 与 `readElement(context)`，由 D03 的通用 XML 识别路径选中；内核 XML 适配层和 `ShapeProvider` 接口在本步没有新增类型分支。
- `Box.toElement()` 覆盖序列化：在 `id`（及已有样式）之后追加 `data-kind="box"`，保持 `<g id="…" data-kind="box">` 结构；嵌套 box 递归保留标记。普通未加载 box 插件时仍由 D03 通用降级读取为 `g` 并输出 `warning: imported box <id> as ordinary g`，再保存会丢弃标记。
- 已加载插件时读回校验：必须存在直接子节点 `<id>-rect`（类型 `rect`）与 `<id>-label`（类型 `text`）；允许额外/嵌套子节点并保持其顺序。外层只接受 `fill` / `stroke` / `stroke-width`（数值按 XML 规则解析），未知外层属性、非空白文本、缺失或类型错误的必需部件均报错。选择**拒绝整个读入**（不是警告后降级），符合“不得生成不完整 box 对象”；重复显式 ID 仍由 XML 双遍预扫描在构造前拒绝。读入失败保持原文档和会话状态（含 EditorSession 测试）。
- 带外层样式的 box 可保存再读回并逐字节复现同一 XML；嵌套 box 与额外子节点读回后仍为真实 `Box` 实例，子件顺序与父级关系保持。
- `tests/p2/D/BoxXml.test.ts` 覆盖序列化标记、样式往返、嵌套、缺插件降级、缺件/错类型/多余文本/未知属性/重复 ID 拒绝以及失败时原文档保留。

### 验证与复现

环境同前：Windows 11、Node.js v22.24.0、npm 10.9.9、Vitest 5.0.5。未修改根依赖或锁文件。

| 检查 | 实际结果 |
|---|---|
| `npm run typecheck` | 退出 0 |
| `npm test -- tests/p2/D/BoxXml.test.ts --reporter=verbose` | 1 文件 5/5 通过 |
| `npm test` | 27 文件 420/420 通过（D05 基线 26 文件 415 项） |
| `npm run build` | 退出 0 |
| `git diff --check` | 退出 0 |
| 编译入口兼容冒烟 | 退出 0，stderr 0 字节；未加载 box 时 stdout SHA-256 仍为 `0f77f2465a0738b0a3f01c134920bfa98828206738eb3cfc21a81cdc2efa2663` |

复现命令：

```sh
npm run typecheck
npm test -- tests/p2/D/BoxXml.test.ts --reporter=verbose
npm test
npm run build
git diff --check
```

### AI 建议、复查与人工确认

- AI 复查了保存/读回逐字节一致、样式属性顺序、嵌套 box 的递归构造及父级归属、缺插件降级文案、异常输入路径与 EditorSession 失败后的状态保持；未发现需要修改的运行时逻辑。
- 对已安装插件但 box 结构损坏的情形，本步明确选择“拒绝整个读入”，不在读入阶段静默降级；将在 D08 的读回 ADR 中正式记录该选择及理由。
- **成员本人（chinacodeking）人工复核待确认**；以上为 AI 在本机实际执行的结果。

### 待联调与下一步

- A 的 `ShapeProvider` 运行时守卫需接受 `displayKind`、`dataKind`、`readElement`；插件包当前入口仍为 TS 源并相对导入内核，最终公共导出/构建路径由 A 收口，D08 做独立包边界核验。
- D07 将在同一插件包注册 `box-fill`、`box-label` 处理器，更新 manifest 的 `attributes`；D08 补完整契约测试、读回 ADR、独立包验收与总交接。

## D07 · box-fill 与 box-label 属性处理器

| 项目 | 记录 |
|---|---|
| 成员与角色 | chinacodeking（jhcoding），角色 D |
| 分支与目标 | `p2/D/07-box-handlers` → `p2/D/06-box-xml`（依赖链暂指向 D06 分支；父 PR 合入后改指 `develop` 并复查差异） |
| 父基线 | `3c1b3a4df303faa0208f711c7af84f15e601e4d6`（D06 分支 head） |
| 实现及测试提交 | [`5b810c30a5ca4220034d58b71446fdd94ec5a5a2`](https://github.com/arcflute/svg-editor-phase2/commit/5b810c30a5ca4220034d58b71446fdd94ec5a5a2) |
| 依赖及顺序 | 依赖 D01–D06（PR #11、#12、#14、#15、#16、#17）；合并顺序依次为 #11 → #12 → #14 → #15 → #16 → #17 → 本 PR。 |
| 上一 PR 与最早时间 | 上一 PR 为 [PR #17](https://github.com/arcflute/svg-editor-phase2/pull/17)，创建于 2026-12-15 18:23:53（北京时间）；最早可于 2026-12-15 18:43:53（北京时间）新建本 PR。以下均为北京时间（UTC+8）。 |
| 本次 PR 与创建时间 | [PR #18](https://github.com/arcflute/svg-editor-phase2/pull/18) · 2026-12-15 18:44:33（UTC+8，GitHub `created_at` 为 `2026-12-15T10:44:33Z`），目标分支暂为 `p2/D/06-box-xml`。 |
| 创建后回读 | OPEN、非草稿；`p2/D/06-box-xml` ← `p2/D/07-box-handlers`；创建时 head 为 `054a642019b74d64a1a12d53f10b0c63ea7a0e71`；8 个变更文件含 `doc/p2/D/HANDOFF.md`；检查任务 0 项、提交状态 0 项（未取得 CI 通过结果）。父 PR 合入后须改指 `develop` 并复查差异。 |
| 下次最早新建 PR | 2026-12-15 19:04:33（UTC+8）；新建前须再次分页查询两仓库本人全部状态 PR。 |
| 修改文件 | `plugins/box/package.json`、`plugins/box/src/index.ts`、`plugins/box/src/AttributePorts.ts`（新增）、`BoxFillHandler.ts`（新增）、`BoxLabelHandler.ts`（新增）、`tests/p2/D/BoxAttributeHandlers.test.ts`（新增）、`tests/p2/D/BoxPackage.test.ts`（激活用例扩展）、本文件。 |

### 行为、接口与接入

- `index.ts` 默认导出的同步 `activate` 现在注册三个 fresh 实例：`shapes/box`（`BoxProvider`）、`attributes/box-fill`（`BoxFillHandler`）、`attributes/box-label`（`BoxLabelHandler`）。`plugins/box/package.json` 的 `contributes` 同步为 `shapes: ["box"]` 与 `attributes: ["box-fill", "box-label"]`，与注册完全一致。
- [BoxFillHandler.ts](../../../plugins/box/src/BoxFillHandler.ts) 仅在 `target.kind === 'box'` 且属性为 `fill` 时匹配；`apply` 只调用候选文档公开端口 `edit.setAllowed("<id>-rect", "fill", value)`。[BoxLabelHandler.ts](../../../plugins/box/src/BoxLabelHandler.ts) 仅在逻辑 kind 为 `box` 且属性为 `label` 时匹配；`apply` 只调用 `edit.setAllowed("<id>-label", "text", value)`。处理器只使用逻辑 kind（忽略 `displayKind`），不调用 `find`、不重新进入顶层 `set`、不创建独立历史；目标缺 id 时抛错，候选端口抛错原样传播，不回退普通属性处理。
- [AttributePorts.ts](../../../plugins/box/src/AttributePorts.ts) 是 v4 `NodeInfo` / `EditPort` / `AttributeHandler` 的最小结构镜像，供当前独立分支类型检查和假端口测试；A 在最终接线时应把插件实例绑定到 E 的真实公开端口与校验守卫，不引入对 E 内部实现的依赖。E 负责候选文档匹配、冲突拒绝、失败回滚和单一 undo 单元；本步未修改 E 或共享命令。

### 验证与复现

环境同前：Windows 11、Node.js v22.24.0、npm 10.9.9、Vitest 5.0.5。未修改根依赖或锁文件。

| 检查 | 实际结果 |
|---|---|
| `npm run typecheck` | 退出 0 |
| `npm test -- tests/p2/D/BoxAttributeHandlers.test.ts tests/p2/D/BoxPackage.test.ts --reporter=verbose` | 2 文件 9/9 通过 |
| `npm test` | 28 文件 423/423 通过（D06 基线 27 文件 420 项） |
| `npm run build` | 退出 0 |
| `git diff --check` | 退出 0 |
| 编译入口兼容冒烟 | 退出 0，stderr 0 字节；未加载 box 时 stdout SHA-256 仍为 `0f77f2465a0738b0a3f01c134920bfa98828206738eb3cfc21a81cdc2efa2663` |

复现命令：

```sh
npm run typecheck
npm test -- tests/p2/D/BoxAttributeHandlers.test.ts tests/p2/D/BoxPackage.test.ts --reporter=verbose
npm test
npm run build
git diff --check
```

新增 3 项属性处理器测试覆盖：仅按逻辑 kind 匹配 fill/label 并忽略显示类型；在假 `EditPort` 上分别把 fill/label 写入派生 rect/text 且不调用 `find`；候选端口抛错原样传播、box 目标缺 id 时拒绝。激活用例更新为验证三类 fresh 注册实例和名称顺序。

### AI 建议、复查与人工确认

- AI 核对了 E 的 v4 端口形状与本插件的结构声明，确认 `handles`/`apply` 的参数和返回值兼容；用读取即抛错的 `find` 和会抛错的 `setAllowed` 验证处理器只做唯一的候选子件写入且不吞错。对无 id 的 box 目标增加显式失败，避免拼出 `null-rect`/`null-label`。
- 当前真实 CLI 的 `set` 仍未接入 E 的 `AttributeHandlers`（A/C/E 最终装配时接入）；本步按任务要求用假端口独立验证，不修改他人代码。
- **成员本人（chinacodeking）人工复核待确认**；以上为 AI 在本机实际执行的结果。

### 待联调与下一步

- A 需将插件的三注册项（形状与两个属性处理器）通过公共端口/守卫与实际宿主绑定；当前插件 `package.json` 入口仍指向 TS 源并使用相对内核导入，公共导出/构建路径待收口。
- D08 将补完整 box 契约测试（属性处理器与真实候选文档的对接由 A/E 联调）、读回 ADR、插件独立包验证、manifest/注册一致性与总交接索引。

## D08 · box 完整契约、读回 ADR 与包边界核验

| 项目 | 记录 |
|---|---|
| 成员与角色 | chinacodeking（jhcoding），角色 D |
| 分支与目标 | `p2/D/08-box-acceptance` → `p2/D/07-box-handlers`（依赖链最后一步；父 PR 合入后改指 `develop` 并复查差异） |
| 父基线 | `c8deccee2a5e558bab7073f540641c77ff678ff5`（D07 分支 head，含 PR #18 回填） |
| 实现、测试与文档提交 | [`8c2e54bfd188c1e2603711203a70e01e2da31978`](https://github.com/arcflute/svg-editor-phase2/commit/8c2e54bfd188c1e2603711203a70e01e2da31978)（独立包测试/配置/锁文件、ADR、D08 契约测试与 root manifest 核对）；补充契约用例 [`f8d94f8f6b88b687c4b3ce557dd4e725ec2b51f2`](https://github.com/arcflute/svg-editor-phase2/commit/f8d94f8f6b88b687c4b3ce557dd4e725ec2b51f2)（整体缩放及 undo） |
| 依赖及顺序 | 依赖 D01–D07（[PR #11](https://github.com/arcflute/svg-editor-phase2/pull/11)、[#12](https://github.com/arcflute/svg-editor-phase2/pull/12)、[#14](https://github.com/arcflute/svg-editor-phase2/pull/14)、[#15](https://github.com/arcflute/svg-editor-phase2/pull/15)、[#16](https://github.com/arcflute/svg-editor-phase2/pull/16)、[#17](https://github.com/arcflute/svg-editor-phase2/pull/17)、[#18](https://github.com/arcflute/svg-editor-phase2/pull/18)）；合并顺序依次为 #11 → #12 → #14 → #15 → #16 → #17 → #18 → 本 PR。 |
| 上一 PR 与最早时间 | 上一 PR 为 [PR #18](https://github.com/arcflute/svg-editor-phase2/pull/18)，创建于 2026-12-15 18:44:33（北京时间）；最早可于 2026-12-15 19:04:33（北京时间）新建本 PR。以下均为北京时间（UTC+8）。 |
| 本次 PR 与创建时间 | [PR #19](https://github.com/arcflute/svg-editor-phase2/pull/19) · 2026-12-15 19:05:10（UTC+8，GitHub `created_at` 为 `2026-12-15T11:05:10Z`），目标分支暂为 `p2/D/07-box-handlers`。 |
| 创建后回读 | OPEN、非草稿；`p2/D/07-box-handlers` ← `p2/D/08-box-acceptance`；创建时 head 为 `fc46e7c46976e70976fcdcc00121c6425f685e5a`；10 个变更文件含 ADR、交接、插件独立包测试与 `BoxContract.test.ts`；`mergeable_state=clean`；检查任务 0 项、提交状态 0 项（未取得 CI 通过结果）。父 PR 合入后须改指 `develop` 并复查差异。 |
| 下次最早新建 PR | 不适用（D08 为角色 D 最后一步，无后续 D PR）。 |
| 修改文件 | `plugins/box/package.json`、`plugins/box/package-lock.json`（新增）、`plugins/box/tsconfig.json`（新增）、`plugins/box/README.md`（新增）、`plugins/box/test/activation.test.ts`（新增）、`plugins/box/test/contract.test.ts`（新增）；`tests/p2/D/BoxContract.test.ts`（新增）、`tests/p2/D/BoxPackage.test.ts`（manifest 核对）；`doc/p2/D/ADR-01-box-readback.md`（新增）；本文件。 |

### 最终交付与包边界

- 新增 [ADR-01-box-readback.md](ADR-01-box-readback.md)，正式记录序列化身份、无插件降级、有插件时的必要子件、损坏拒绝（选择拒绝而非降级）、重复 ID、失败原子性及其影响。
- 新增 [BoxContract.test.ts](../../../tests/p2/D/BoxContract.test.ts)：整体删除/克隆/嵌套子节点保护与 ID 复用；放大后派生子件同步变化且一次 undo 还原；通过 EditorSession + 内存 store 完成真实 `save`/`read` 后仍为受保护 `Box` 实例；后续读到损坏 box 时保持原文档与默认路径。
- `BoxPackage.test.ts` 的激活用例增加对 `plugins/box/package.json` 的读取，核对 manifest `contributes` 与实际注册名一致；插件独立测试也做同样的核对。
- `plugins/box` 现在具备独立 npm 配置：本地 `tsconfig.json`、`node:test` + `tsx` 测试脚本、devDependencies（`@types/node`、`tsx`、`typescript`）与锁文件；[README.md](../../../plugins/box/README.md) 记录独立命令、接入要点与当前边界。`npm --prefix plugins/box ci` 实测安装 6 个包，类型检查与 6 项独立测试通过。独立测试只依赖本包、内核 `src/domain` 公开类/类型与测试内替身，不依赖其他插件或宿主装配。
- 包边界静态核验：`plugins/box/src` 的内核导入全部指向 `src/domain/*`；未导入 `src/bootstrap`、`src/host`、`src/registry`、其他插件或 E 的实现；`src/` 内无 `plugin-shape-box`、`plugins/box`、`data-kind="box"` 或 `kind='box'` 的硬编码引用。`AttributePorts.ts` 仍为 v4 `NodeInfo`/`EditPort`/`AttributeHandler` 的最小结构镜像，等待 A/E 提供公共端口并接线。
- 未修改根依赖或根锁文件；`plugins/box/node_modules` 由忽略规则排除，没有提交。

### 验证与复现

环境：Windows 11、Node.js v22.24.0、npm 10.9.9、Vitest 5.0.5。以下均为本机实际执行结果。

| 检查 | 实际结果 |
|---|---|
| `npm run typecheck`（根） | 退出 0 |
| `npm test -- tests/p2/D --reporter=verbose` | 8 文件 34/34 通过（D 全部专项测试） |
| `npm test -- tests/p2/D/BoxContract.test.ts --reporter=verbose` | 1 文件 4/4 通过 |
| `npm test`（根全量） | 29 文件 427/427 通过（D07 基线 28 文件 423 项；D 新增 8 个测试文件累计 34 项） |
| `npm run build` | 退出 0 |
| 编译入口兼容冒烟 | 退出 0，stderr 0 字节；未加载 box 时 stdout SHA-256 仍为 `0f77f2465a0738b0a3f01c134920bfa98828206738eb3cfc21a81cdc2efa2663` |
| `npm --prefix plugins/box ci` | 退出 0（added 6 packages） |
| `npm --prefix plugins/box run typecheck` | 退出 0 |
| `npm --prefix plugins/box test` | 6/6 通过（激活/清单 3 项 + 契约/端口 3 项） |
| `git diff --check` | 退出 0 |
| 包边界 `git grep` 检查 | 仅见 `plugins/box` → `src/domain` 导入；内核 `src/` 无 box/插件引用；无宿主/其他插件交叉导入 |

复现命令：

```sh
npm run typecheck
npm test -- tests/p2/D/BoxContract.test.ts --reporter=verbose
npm test
npm run build
git diff --check
npm --prefix plugins/box ci
npm --prefix plugins/box run typecheck
npm --prefix plugins/box test
```

### AI 建议、复查与人工确认

- AI 复查了整体操作覆盖缺口，补上“整体缩放 + undo”契约测试；复核了独立包测试运行时（Node `node:test` + `tsx`，不依赖根 `node_modules`）、锁文件可重建安装、manifest 与注册一致性及导入边界。
- 包入口仍是 `src/index.ts`，内核导入为相对路径，公共导出/构建/加载方式是本步明确留下的 A 接入项；本机未能在真实配置装配和代码装配中加载 box 插件，也未运行带真实 `AttributeHandlers`/`SetCommand`/CLI 的 box 全流程。该缺口不由本地测试替代或宣称通过。
- **成员本人（chinacodeking）人工复核待确认**；以上全部为 AI 在本机实际执行的结果，没有人工复现记录，也没有 CI 检查结果。

### 待联调与下一步

- D08 PR #19 已创建并回填链接/时间；随后进入 A 接入证明与团队验收阶段。
- A 需完成 ShapeProvider 运行时守卫/公共导出、插件在代码与配置两种装配中的加载、E 真实端口与 `AttributeHandlers` 事务接线、共享命令逻辑类型摘要、双装配一致性与 §6.1 B 端到端验收；清单见下文“A 接入证明清单”。

## D 组最终交接与验收索引

### PR 索引（堆叠依赖链）

| 步骤 | 主题 | 分支 | PR | 创建时间（UTC+8） | 实现及测试提交 | 全量测试通过数 |
|---|---|---|---|---|---|---|
| D01 | 通用 ShapeProvider 注册、构造与参数描述 | `p2/D/01-shape-provider` | [PR #11](https://github.com/arcflute/svg-editor-phase2/pull/11) | 2026-12-15 16:14:09 | `e782315f9f60240426428f15a9435dc1c5ddc3cc` | 398 |
| D02 | 六种默认图形迁移为显式 ShapeProvider | `p2/D/02-default-shapes` | [PR #12](https://github.com/arcflute/svg-editor-phase2/pull/12) | 2026-12-15 16:34:32 | `98bbe5264a35e2d44e29567f928d9112ec4af2f8` | 401 |
| D03 | 通用 XML 识别、读回与降级 | `p2/D/03-xml-readback` | [PR #14](https://github.com/arcflute/svg-editor-phase2/pull/14) | 2026-12-15 16:54:53 | `fbc0e143e9a74cfc443e52f8a2c27678bb24e32a` | 406 |
| D04 | 通用子树 ID 检查与结构保护 | `p2/D/04-structure-guards` | [PR #15](https://github.com/arcflute/svg-editor-phase2/pull/15) | 2026-12-15 17:15:26 | `046633b093c8006552ece5955db40807ed0206e3` | 409 |
| D05 | box 包的构造、派生 ID 与整体操作 | `p2/D/05-box-package` | [PR #16](https://github.com/arcflute/svg-editor-phase2/pull/16) | 2026-12-15 17:35:59 | `b215d4efa10e00117c584429f402dee9fb36611f` | 415 |
| D06 | box 序列化、读回与损坏拒绝 | `p2/D/06-box-xml` | [PR #17](https://github.com/arcflute/svg-editor-phase2/pull/17) | 2026-12-15 18:23:53 | `5d53360d9bf64f4b9aa70aabf50df275126c0cad` | 420 |
| D07 | box-fill 与 box-label 属性处理器 | `p2/D/07-box-handlers` | [PR #18](https://github.com/arcflute/svg-editor-phase2/pull/18) | 2026-12-15 18:44:33 | `5b810c30a5ca4220034d58b71446fdd94ec5a5a2` | 423 |
| D08 | 完整契约、读回 ADR 与包边界核验 | `p2/D/08-box-acceptance` | [PR #19](https://github.com/arcflute/svg-editor-phase2/pull/19) | 2026-12-15 19:05:10 | `8c2e54bfd188c1e2603711203a70e01e2da31978` / `f8d94f8f6b88b687c4b3ce557dd4e725ec2b51f2` | 427（另插件独立 6 项） |

- D01 的 PR 目标为 `develop`；D02–D08 依次以上一 D 分支为目标。**截至 2026-12-15 19:05（北京时间）查询，D01–D08（PR #11、#12、#14、#15、#16、#17、#18、#19）均 OPEN、未合并**；按规则须由组长/A 依序合并父项，之后把下一 PR 改指 `develop` 并复查差异，再由授权人决定合并。D 不合并、不清理父分支。
- D 分支基于 Phase 2 起点/A01 线，**未包含 A04/A05 及 E 的实现**；与最新 `develop` 的集成差异、以及 E 端口/命令的真实接线，必须由 A 在合并和接入阶段处理并复核。当前堆叠 PR 的“可合并”只说明相对父分支无冲突，不等于集成验收通过。
- 创建与回读时检查任务/提交状态均为 0；没有 CI 通过结果，也没有人工复核记录。D08 PR #19 创建后已按要求追加回填提交并更新本表和顶部状态；最终 head 与回填校验结果见 PR #19 回读记录。

### 安装、运行与回归

环境：Windows 11、Node.js v22.24.0、npm 10.9.9、Vitest 5.0.5；使用仓库锁定的依赖，未使用系统 Node v24。根 `package.json`/`package-lock.json` 在 D 各步中未改变；`plugins/box` 自带的 devDependencies 与锁文件单独维护。

```sh
# 根工程（当前工作区已安装根 node_modules；全新环境可用 npm ci 复原）
npm run typecheck
npm test
npm run build

# box 插件独立包
npm --prefix plugins/box ci
npm --prefix plugins/box run typecheck
npm --prefix plugins/box test
```

入口兼容冒烟：向 `node dist/bootstrap/main.js` 依次输入 `init`、`create rect r1 10 20 100 50 red`、`create text t1 20 45 "你好 SVG"`、`tree`、`help`，退出码 0、stderr 0 字节、stdout SHA-256 为 `0f77f2465a0738b0a3f01c134920bfa98828206738eb3cfc21a81cdc2efa2663`。该基线在 D01–D08 全程保持不变；它未加载 box 插件，因此不代表 box 集成 CLI 已验收。

最终全量：根 29 个测试文件 427 项通过；独立插件 6 项通过；根与插件类型检查、根构建、`git diff --check` 均退出 0。

### 需求覆盖与测试证据

| 验收项 | 覆盖测试/证据 | 结果与边界 |
|---|---|---|
| 通用 ShapeProvider 注册、构造、参数描述、重复/非法拒绝 | `tests/p2/D/ShapeProvider.test.ts`、`DefaultShapeProviders.test.ts`、`XmlProviderReadback.test.ts` | 通过；未知类型/重复注册/非法声明走错误通道 |
| 六种默认图形显式提供者与默认行为保持 | 默认提供者测试、根全量 427 项、入口哈希 | 通过；默认六图形与 19 命令基线未变 |
| XML 通用识别、provider 读回、未知标记容器降级 | `XmlProviderReadback.test.ts`；D03 共享 XML 测试调整说明 | 通过；D03 将有意行为变化记录在本文件与 PR #14 |
| 子树 ID 预检、失败原子性、重复 ID | D04 `StructureProtection.test.ts`、D05 ID 冲突用例、D06/D08 重复 ID 与损坏读入用例 | 通过；失败不留下不完整子树，原文档保持 |
| box 构造、参数/默认样式、派生 rect/label ID 与位置 | `BoxPackage.test.ts`（创建、布局、CLI create 摘要） | 通过；默认填充/标签位置为原题样例推得的项目选择 |
| 整体 move/scale/delete/group/嵌套/undo 与保护范围 | `BoxPackage.test.ts`、`BoxContract.test.ts`（含缩放+undo、仅保护必要子件、删除后 ID 复用） | 通过；真实 CLI 双装配待 A |
| box 私有子件删除/移出/分组/ungroup 拒绝 | `BoxPackage.test.ts`、D04 通用钩子测试 | 通过；`cannot detach required child` / `cannot ungroup composite shape` |
| 保存/读回、嵌套与额外子件、外层样式往返、确定性 XML | `BoxXml.test.ts`、`BoxContract.test.ts`（EditorSession + 内存 store） | 通过；显示为 `g` + `data-kind="box"`，读回为真实 `Box` |
| 缺插件降级、损坏拒绝、缺件/错类型/杂散文本/未知属性 | `BoxXml.test.ts` | 通过；缺插件警告后普通 `g`；有插件选择拒绝整个读入 |
| 读入失败时原文档/默认路径/会话保持 | `BoxXml.test.ts`、`BoxContract.test.ts` | 通过 |
| box-fill/box-label 匹配、派生写入、失败传播 | `BoxAttributeHandlers.test.ts`、`plugins/box/test/contract.test.ts` | 通过；仅假端口/结构端口，真实 E 事务接入待 A |
| AttributePorts 与 manifest/注册一致性、独立包 | `plugins/box/test/activation.test.ts`、root `BoxPackage.test.ts` manifest 断言、`npm --prefix plugins/box ...` | 通过；本地端口结构镜像与当前 TS 入口边界待 A 收口 |
| 完整 §6.1 B CLI 场景、真实 `set`/树标签/统计/双装配 | 由 A 接入证明完成 | **未完成/待 A**；D 分支不含 A/E 最终装配，不能宣称通过 |

### A 接入证明清单

以下为 D 交接给 A/组长的最终接入项；完成后再由团队成员做总体验收：

1. **公共导出与守卫**：导出/确认 `ShapeProvider`（含可选 `displayKind`、`dataKind`、`readElement`）、`ShapeReadContext`、`ShapeDescription`（含 `kind`）、`ShapeKinds.kindOf`，以及 `defaultShapeProviders()`/`registerDefaultShapes` 的最终公共路径；运行时守卫需接受并校验 box 的形状与属性注册。
2. **双装配加载**：在代码装配与配置装配中都能加载 `@svgframe/plugin-shape-box` 默认导出的 `activate`，核对 `shapes: ["box"]` 与 `attributes: ["box-fill", "box-label"]`，并保持未配置时六图形/19 命令/错误与历史语义不变。当前包入口与相对内核导入需转为 A 的公共导出/构建或受支持加载方式。
3. **类型与端口接线**：把 `ShapeKinds.kindOf` 注入 E 的树标签/属性处理端口，使 box 显示 `g` 但逻辑为 `box`；将 `BoxFillHandler`/`BoxLabelHandler` 绑定到 E 的真实 `AttributeHandler`/`EditPort`，替换插件内 `AttributePorts.ts` 的最小结构镜像；确保 `set` 的候选校验、冲突/缺子件失败、单一 undo 单元与无残留符合事务规则。
4. **命令摘要**：D 的 `CreateCommand` 已输出 `box#… created (g#… + rect#… + text#…)`；shared `move`/`delete`/`scale`/`group` 等仍使用 `shape.type`，A/C 需用逻辑类型映射，才能完整复现 §6.1 B 的 `box#` 输出。
5. **XML 端到端**：真实 CLI 加载 box 时 save/read 往返为受保护 `Box`；未加载时降级警告且再次保存无 `data-kind`；损坏 box 拒绝且不改活动文档/历史；重复 ID 拒绝。D03 的容器未知标记降级变化需同步团队文档。
6. **验收场景**：在 A 的集成测试与真实 CLI 中复现 §6.1 B 的创建、分组、移动、`set fill`/`set label`、树/统计、save/read、undo/redo；给出 PR、测试名、实际输出与观察证据；若发现与 D 约定不一致，回写 D 交接或开修复 PR。

### 已知限制、假设与待人工确认

- **未完成 A 接入证明**：截至 D08，内核公共导出路径、模块加载/构建、E 真实端口与 `AttributeHandlers` 接线、共享命令逻辑类型摘要、CLI 双装配均未由 D 完成或验证；这是当前最大的验收缺口。
- **逻辑/显示类型分离**：box 显示/序列化为 `g`，逻辑为 `box`；A/C/E 必须统一使用 `ShapeKinds.kindOf` 与 provider 身份，否则会出现树标签、`set` 匹配或命令摘要不一致。
- **D03 行为变化**：未声明 `data-kind` 的容器从拒绝改为降级警告，共享 XML 测试已调整；这是支持插件未知类型降级的必然选择，需 A 纳入总文档。
- **插件入口与类型端口**：`plugins/box` 当前入口为 TS 源、相对导入内核领域模块；`AttributePorts` 是本地结构镜像。独立测试通过 `tsx` 运行；最终生产加载/公共导出路径仍需 A 收口。
- **项目选择/假设**：默认矩形填充 `#4a90d9`、标签坐标 `x+20, y+h/2+5`、必要子件为直接子节点且允许额外/嵌套子节点、损坏 box 选择拒绝而非降级；这些均来自题面样例或 D 的 ADR 决定，仍待成员/教师复核。
- **验证性质**：所有命令在本机由 AI 执行（Windows、Node 22.24.0、npm 10.9.9、Vitest 5.0.5），没有 CI 检查通过记录，没有真实截图；**成员本人（chinacodeking）人工复核与关键用例复现待确认**。D 不合并 PR、不推送共享分支、不改写历史。
