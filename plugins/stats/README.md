# @svgframe/plugin-stats

独立命令插件包，为 SVG 编辑器提供 `stats` 只读图形统计命令。插件采用 TypeScript 与 ESM（NodeNext），仅声明最小结构端口，不依赖仓库内核实现或全局安装器。

## 统计规则与输出格式

- 从画布根节点的直接子节点开始，按当前子节点顺序执行深度优先前序遍历。
- 仅统计非容器叶子节点（`container === false`）的逻辑图形类型 `kind`，输出类型顺序按首次出现顺序排列，不同片段间以两个空格分隔。
- 容器节点（`container === true`，如普通 `g` 与 `box`）不计入叶子类型和 `total`，只计入 `containers`（含空容器）；根画布 SVG 不计入 `containers`。`box` 内部叶子节点照常计数并计入 `total`。
- 空文档输出 `(total 0, containers 0)`。
- 共同样例（根下依次为 `g`（含 `box(rect, text)`）与 `rect`）输出：`rect: 2  text: 1  (total 3, containers 2)`。
- 统计为纯只读查询，不修改文档内容、dirty 状态或 undo/redo 历史栈。

## 独立安装、构建与测试

在仓库根目录使用 Node.js 22.15+（22.x）与 npm 10+ 执行：

```sh
npm --prefix plugins/stats ci
npm --prefix plugins/stats run typecheck
npm --prefix plugins/stats test
```

仅构建产物到 `plugins/stats/dist/` 可运行 `npm --prefix plugins/stats run build`。入口文件为 `dist/index.js`，类型声明为 `dist/index.d.ts`。

## 装配与交接状态

- `package.json` 声明 `"contributes": { "commands": ["stats"] }`。
- 默认导出 `StatsPlugin` 实例，`activate(context, _options)` 同步调用 `context.register('commands', 'stats', new StatsCommandProvider())`。
- 两种装配使用相同的包。用 `git diff --name-status p2/demo-final/stats-code^ p2/demo-final/stats-code` 检查代码接入。将两处 `-code` 换成 `-config` 检查配置接入。
