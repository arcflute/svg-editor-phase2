# box 图形与属性插件

`@svgframe/plugin-shape-box` 为 CLI 注册逻辑类型 `box`（显示/序列化类型为 `g`）以及两个属性处理器：

| 类别 | 注册名 | 作用 |
|---|---|---|
| shapes | `box` | 构造带 `<id>-rect`、`<id>-label` 的复合图形，并声明 XML 标记 `data-kind="box"` |
| attributes | `box-fill` | 将 box 的 `fill` 写入派生的矩形 |
| attributes | `box-label` | 将 box 的 `label` 写入派生的文字 |

默认导出提供同步的 `activate(context, options)`，每次激活创建新的提供者与处理器实例；`package.json` 的 `contributes` 与注册路径使用同一组名称。`Box` 序列化为 `<g id="…" data-kind="box">` 并包含必要的矩形和文字；未加载本插件的编辑器把该标记降级为普通 `g` 并警告；加载插件时遇到缺失必要子部件、类型错误、未知外层属性、非空白文本或重复 ID 的输入会拒绝整个读入。详细决策见 [ADR-01](../../doc/p2/D/ADR-01-box-readback.md)。

## 独立检查

使用 Node.js 22.15+（22.x）与 npm 10+，在仓库根目录执行：

```sh
npm --prefix plugins/box ci
npm --prefix plugins/box run build
npm --prefix plugins/box run typecheck
npm --prefix plugins/box test
```

插件测试只使用测试内的假注册上下文、假编辑端口和本包提供的实现，不依赖其他插件或宿主装配；测试运行器为 Node `node:test`，通过 `tsx` 加载 TypeScript 源。包入口当前指向 `src/index.ts`，并从内核领域模块导入公开类与端口；A 最终需要提供稳定的公共导出/构建路径与正式守卫，并在代码和配置两种装配中加载本包。

## 接入要点

- **逻辑/显示类型**：`Box` 的显示类型是 `g`，`describe().kind` 为 `box`；A 应把 `ShapeKinds.kindOf` 传入 E 的 `kindOf` 注入点，不要只按显示类型识别 box。
- **XML 识别**：`BoxProvider` 声明 `displayKind='g'`、`dataKind='box'` 并提供 `readElement`；加载 box 且读入损坏的 box 时选择拒绝整个读入，不降级。
- **属性处理器**：`BoxFillHandler`/`BoxLabelHandler` 只依赖 `NodeInfo`/`EditPort` 结构（见 `src/AttributePorts.ts`）；A/E 应把它们绑定到真实 `AttributeHandlers` 的候选文档端口与事务守卫，处理器本身不重入 `set`、不创建历史、不吞错误。
- **命令摘要**：D 的 `CreateCommand` 已用提供者逻辑类型输出 `box#…` 与显示子件摘要；其余共享命令仍是既有 `shape.type` 实现，若要复现 §6.1 B 的 `box#` 摘要，A/C 需使用逻辑类型映射。
- **独立包边界**：本包不导入 `src/bootstrap`、`src/host`、`src/registry`、其他插件或 E 的内部实现；当前类型端口是 v4 约定的最小结构镜像，最终公共导出由 A 收口。
