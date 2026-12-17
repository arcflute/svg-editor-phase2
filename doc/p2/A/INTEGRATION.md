# SVG Phase 2 集成与复现

## 普通提交节点

| 节点 | 提交 |
|---|---|
VS Code 实践 | 6ff87d528a0d2a046d8c657d9886e2f5c6cdce8b
现有 PR 汇总 | 72f02d87982bb5c4b43a711f031939f8e22ca09e
内核与装配框架 | 477af55e543f206fdc158171bec70bc6e7589582
插件包与构建 | a8ad989a5a280934b8f5c9b1de6eda4e32ede5ce
双模式接入与回归文档 | 067f7fd046740c0d45caf7418d4fcbf8b03a9a84

## 两种接入方式的差异

下表各组从同一父提交开始。使用 `git diff --name-only <父提交> <演示提交>` 检查包目录以外的改动。代码模式只改 `src/bootstrap/codePlugins.ts`，配置模式只改 `plugins.config.json`。每组的构建产物均在相同工作目录下回放并比较输出。

| 插件 | 方式 | 父提交 | 演示提交 | 分支 |
|---|---|---|---|---|
stats | code | 477af55e543f206fdc158171bec70bc6e7589582 | 2e881636c6cfd6405fae37e8e812f5ca46da68a6 | p2/demo/stats-code
stats | config | 477af55e543f206fdc158171bec70bc6e7589582 | 610d91dbfe25a39eacf1b802c63ae948b0fc86db | p2/demo/stats-config
dir | code | 166dfacf2dc491916d479fa1aafd59c7c5ec8b60 | fa9a99ad6520bb6b3b2066b3d5bb69885a07d3f3 | p2/demo/dir-code
dir | config | 166dfacf2dc491916d479fa1aafd59c7c5ec8b60 | b8b3a38f90ac12a77c006ff902978679158b2abe | p2/demo/dir-config
box | code | 78f47e9dbe52651f18648b1a60e77e7ab0268191 | 0131f54877c0f0ae7d35993fada5b07e8c90e799 | p2/demo/box-code
box | config | 78f47e9dbe52651f18648b1a60e77e7ab0268191 | e35fbbafb4b74f53efbdb418109d924147cf4a6d | p2/demo/box-config
box-type | code | 57bba2677f8c183a73c0acda29b146d5927e1f63 | fee9175467b703f8366452f19823585d1a55730d | p2/demo/box-type-code
box-type | config | 57bba2677f8c183a73c0acda29b146d5927e1f63 | 030aa45468df475af8e416af72f83427dd2ceeda | p2/demo/box-type-config
modified-star | code | 575bb56cc572cfa14ae3aa0dc7b392a59ac95abc | f28ca2b9177db07b70a75c678001b5430b3134f6 | p2/demo/modified-star-code
modified-star | config | 575bb56cc572cfa14ae3aa0dc7b392a59ac95abc | 8cdf7b271cba73f5362bc46334fe5405a1511158 | p2/demo/modified-star-config

## 修订及验证

恢复旧 XML 的拒绝与降级边界、首个错误顺序。属性编辑回调结束立即关闭编辑端口。树装饰器与文档观察者的异常异步返回值由宿主隔离。

本次集成执行了根项目、插件、指标工具、扩展自动化测试与回放。命令见 [构建说明](../../README.md)。VS Code 界面证据见 [扩展说明](../B/extension.md)。

指标取自 Git 中的框架提交和最终代码提交，指标归档提交只增加文档。最终代码提交之后如有代码改动，请重新生成指标。
