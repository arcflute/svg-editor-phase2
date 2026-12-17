# SVG 编辑器 · Phase 2

在终端创建、编辑和保存 SVG。默认保留 Phase 1 的 19 条命令与六种图形。通过代码或 JSON 配置启用五个插件，可统计图形、列出目录、编辑复合框并标记未保存的修改。

## 从干净检出运行

使用 Node.js 22.15 至 22.x、npm 10+、Git、Python 3.9+ 和 POSIX shell。在仓库根目录执行。脚本按锁文件重装各项目依赖，构建五个包、CLI 与 VS Code 扩展，同时执行测试与双入口回放。

```sh
sh tools/verify.sh
node dist/bootstrap/main.js --config plugins.config.json
```

输入下面几行。首次查看时框有 `(box)` 和 `*` 两个标记。保存后星号消失。文件会写入当前目录，请在没有同名文件的目录里尝试。

```text
init
create box demo 10 20 160 56 "Hello"
set demo fill orange
stats
tree
save demo.svg
tree
```

使用 `help` 查看命令，按 Ctrl+D 结束。构建后，`npm run cli` 启动兼容模式，`npm run cli -- --code` 使用代码装配。原始输出比对直接调用 Node，避免 npm 的脚本横幅。

- [验收入口、运行方式与架构](doc/README.md)
- [接入证明及回归证据](doc/p2/A/INTEGRATION.md)
- [VS Code 扩展示例和演示](extensions/svg-outline/README.md)
- [从 Git 生成的行数和圈复杂度](docs/metrics/phase2.md)
- [独立交付的 DSH 插件](https://github.com/pdker1/dsh-multimodel-supervisor) 使用单独的 Node 环境。
