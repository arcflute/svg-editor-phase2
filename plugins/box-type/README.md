# box-type 树标签

`@svgframe/plugin-box-type` 只读取节点的逻辑类型。严格匹配 `kind === 'box'` 时返回 `(box)`，其余返回空串。显示为 `g` 的普通分组即使包含矩形和文字也不会被误标。插件无状态，不需要文档通知或其他标签包。

## 独立构建和测试

使用 Node.js 22.15+（22.x）和 npm 10+，在仓库根目录运行以下命令。

```sh
npm --prefix plugins/box-type ci
npm --prefix plugins/box-type test
```

测试先构建 `dist/index.js` 和类型声明，再从包入口加载。开发依赖只有 TypeScript。单独构建使用 `npm --prefix plugins/box-type run build`。

## 接入

代码装配和配置装配都由宿主读取清单、校验注册并处理失败。默认导出提供同步的 `activate(context, options)`，忽略 options，每次注册一个新的 `decorators/box-type-label` 实例。注册异常交给宿主。禁用时跳过激活。

将宿主按注册顺序收集的标签和图形提供者的逻辑类型映射传给 `TreeDecorators`。同一行可显示 `g#n1 (box) *` 或 `g#n1 * (box)`。空格由树后缀端口添加。默认 CLI 没有装配此插件。

根项目执行过 `npm ci` 后运行 `node --import tsx tests/p2/E/demo-box-type.ts`。演示用测试映射和模拟的 label 处理器代替真实 box 插件，使用内存存储。真实装配请参见 [E 组交接](../../doc/p2/E/HANDOFF.md)。
