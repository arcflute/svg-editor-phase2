# ADR-01 box 的 XML 读回、降级与损坏拒绝

- 状态：D06 采用，D08 汇总记录。
- 范围：角色 D 的 `box` 复合图形、`ShapeProvider` XML 读回扩展与 `XmlSvgCodec` 通用降级路径。
- 依据：Phase 1 原题 §4.4、§6.1 B；v4 任务包 D03/D06/D08 验收要求。
- 实现：[Box.ts](../../../plugins/box/src/Box.ts)、[BoxProvider.ts](../../../plugins/box/src/BoxProvider.ts)、[XmlSvgCodec.ts](../../../src/infrastructure/XmlSvgCodec.ts)、[ShapeFactory.ts](../../../src/domain/ShapeFactory.ts)。

## 背景

`box` 是插件提供的逻辑类型（kind `box`），在 SVG 中显示/序列化为普通 `<g>`，以外层属性 `data-kind="box"` 标识。要求同时满足：

1. 未加载 box 插件时，`<g data-kind="box">` 仍可作为普通 `g` 读入并警告，不能因未知类型丢失整个文档。
2. 加载 box 插件时，按 `data-kind` 还原真实 `box` 类型，包含必要矩形与文字子件。
3. 已加载插件但读入的 box 缺失必要子部件或类型错误时，不得生成不完整的 box 对象。
4. 重复 ID、失败读入不得改变原文档；内核不得为新类型增加枚举分支。

## 决策

### 1. 序列化身份与逻辑/显示类型

- `Box` 继承 `Group`，显示/序列化类型保持 `g`；`Box.describe()` 增加 `kind: 'box'`。`ShapeKinds.kindOf(description)` 统一返回 `description.kind ?? description.type`，供 A 注入 E 的 `kindOf`/树标签等端口。
- `BoxProvider` 声明 `type='box'`、`displayKind='g'`、`dataKind='box'`。`ShapeFactory` 按 `(displayKind, dataKind?)` 建立和校验 XML 提供者索引；重复身份与空白值在装配期失败。
- `Box.toElement()` 在既有属性之后追加 `data-kind="box"`。`XmlSvgCodec.encode` 继续只做通用元素遍历，不存在 box 专用分支；读取时由 `ShapeFactory.xmlProvider(elementName, dataKind)` 通用解析到提供者。嵌套 box 递归保留标记。

### 2. 无插件降级

- D03 的通用规则：普通元素上的未声明 `data-kind` 若存在对应普通元素提供者，先按普通提供者构造；只有结果为容器时，追加 `warning: imported <dataKind> <id> as ordinary <elementName>`；非容器或空白标记报 `unsupported data-kind`。因此未加载时 `warning: imported box <id> as ordinary g` 与原行为逐字一致。
- 这是对 Phase 1 `data-kind=unknown` 在容器上直接拒绝的有意扩展：不扩展就无法在不写死 `box` 的前提下让 box 在缺插件时降级。共享 XML 测试已从“容器未知标记拒绝”改为“非容器标记拒绝”，容器未知标记由 D03/D06 测试覆盖。A 需在根文档中同步说明。
- 降级读入的 box 是普通 `Group`；再次保存时 `data-kind` 丢失，这是语义降级的预期结果，不视为静默丢失受支持模型数据。

### 3. 已加载插件的读回与损坏拒绝

- 命中 `(displayKind='g', dataKind='box')` 时调用 `BoxProvider.readElement`。它接收已解析的 `id`、去掉 `id`/`data-kind` 的原始字符串属性、原始文本、已构造的直接子节点。
- 必要结构：直接子节点必须存在 `<id>-rect`（类型 `rect`）和 `<id>-label`（类型 `text`）。允许额外普通子节点与嵌套 box；子节点顺序原样保留，不强制必要子件在首两位。外层只允许 `fill`、`stroke`、`stroke-width`（数值按 XML 数字规则解析），非空白文本与未知外层属性拒绝。
- 缺失必要子件或子件类型错误时，选择**拒绝整个读入**，不生成 box，也不在该处降级为普通 `g`。理由：插件已声明识别该标记，错误意味着文档损坏；拒绝可让用户明确看到问题，避免保存时丢失 box 语义后才发现。题面允许“拒绝或警告后降级”，本包不提供自动降级路径；如需降级，应移除/禁用插件后重读。
- 任何提供者的 `readElement` 抛错都不回落普通提供者；异常经 `XmlSvgCodec.decode` 传播，命令层按单行错误通道报告。
- 显式重复 ID 由 XML 首遍全文件预扫描在构造前拒绝；自动 ID 仍按原标签计数。`SvgDocument`/`TreeNode` 在真正挂接前再次校验整棵新增子树的 ID 冲突与内部重复，失败保持所有节点 detached。

### 4. 失败原子性

`EditorSession.read` 仅在 `decode` 成功且候选文档构造完成后才替换活动文档、默认路径和历史禁用状态；`decode`/`readElement` 失败时原文档、路径、undo/redo 两栈与禁用位不变。D06 的 EditorSession 测试与 D08 的保存—损坏读回测试直接覆盖该路径。

## 影响

- 未加载插件：box 保持无害降级，但语义降级不可回写；`data-kind` 丢失。
- 加载插件：损坏 box 会被拒绝，必须修正 SVG 或禁用插件后降级读入。嵌套/额外子节点、外层样式与确定性往返受支持。
- 新复合图形可复用同样的提供者声明（`displayKind`/`dataKind`/`readElement`）与形状类多态 `toElement()`，无需在 XML 适配层枚举类型。
- `AttributeHandler` 的 `box-fill`/`box-label` 只经候选文档 `EditPort.setAllowed` 写入派生子件，不参与 XML 读回判定；其匹配逻辑、失败行为和事务接入见 D07 交接与插件 README。

## 验证

- [BoxXml.test.ts](../../../tests/p2/D/BoxXml.test.ts)：标记序列化、外层样式往返、嵌套/额外子节点、无插件降级、缺件/错类型/杂散文本/未知属性/重复 ID 拒绝、EditorSession 失败保持原文档。
- [BoxContract.test.ts](../../../tests/p2/D/BoxContract.test.ts)：删除复合体后 ID 复用与异构子节点移除、session 保存读回后仍为受保护 `Box`、损坏读回保持当前文档与默认路径。
- [plugins/box/test](../../../plugins/box/test/)：独立包测试验证激活、manifest 一致、Provider 创建/读回与处理器端口行为。
