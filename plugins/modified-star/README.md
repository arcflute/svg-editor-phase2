# modified-star

在 SVG 结构树中为与保存基准有差异的节点及其祖先追加 `*`。插件使用 TypeScript 和 ESM，无第三方运行时依赖。

## 构建与测试

在仓库根目录使用 Node.js 22.15+（22.x）和 npm 10+ 执行以下命令。

```sh
npm --prefix plugins/modified-star ci
npm --prefix plugins/modified-star test
```

包内测试先构建，再通过包名导入编译结果。只构建时使用 `npm --prefix plugins/modified-star run build`。入口为 `dist/index.js`，类型声明为 `dist/index.d.ts`。根项目的构建命令不会生成插件入口。

根项目安装依赖后可运行 `node --import tsx tests/p2/E/demo-star.ts`。演示使用内存存储，不修改实际 SVG 文件。

## 装配

默认导出的 `activate(context, options)` 同步调用 `context.register('decorators', 'modified-star', instance)`。当前不使用 options。每个会话单独激活，注册结束后将同一个实例传给 `EditorSession` 的观察者列表及 `TreeDecorators`。先注册再执行 init 或 read，确保收到第一份基准。插件不读取活动文档，也不执行文件操作。

`onDocumentState` 接收只读的当前树与基准树，`decorate` 按节点 ID 返回星号或空串。规则和边界见仓库的 `doc/p2/E/ADR-02-modified-star.md`。
