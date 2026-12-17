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

独立测试通过 Node 的测试运行器和 tsx 使用源码、注册替身和编辑端口替身。生产入口为 `dist/index.js`，声明为 `dist/index.d.ts`。先编译本包，再编译 CLI。启动时两者都使用仓库根 `dist/domain/` 下同一套领域类，避免不同模块实例的树节点私有字段互不兼容。请使用编译后的 CLI，不要将源码启动器与编译版插件混用。

## 接入与读回

- Box 继承公开的 Group，`describe().kind` 返回逻辑名 box。组合根向属性和树扩展注入 ShapeKinds.kindOf。create 与 move 显示逻辑名，tree 中的 g 可由独立标签插件标注。
- BoxProvider 匹配 `g` 和 `data-kind="box"`，校验直接子部件。派生 ID 冲突、缺件和类型错误均拒绝整个操作。
- BoxFillHandler 和 BoxLabelHandler 只通过 EditPort 改候选子件。执行中失败由宿主丢弃候选。移出、删除必要子件及解散复合节点受结构约束保护。
- 接入差异可以在共同父提交上比较 `p2/demo-final/box-code` 和 `p2/demo-final/box-config`，分别查看相对于各自第一父的变更。
