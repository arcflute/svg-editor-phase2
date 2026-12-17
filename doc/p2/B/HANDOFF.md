# B · VS Code 扩展与指标工具交接

**集成交接**　VS Code 扩展、样例与指标已纳入联合验收。见[集成报告](../A/INTEGRATION.md)。下文的分支和审核状态保留当时记录。

## 原阶段记录

**当前进度**　B01 至 B07 共 7 条 PR 均已提交，完整索引见文末。最后一条 [B07 #33](https://github.com/arcflute/svg-editor-phase2/pull/33) 已提交圈复杂度增量、两组复算示例与架构图更新说明。待组长按依赖顺序评审合并，联调后用同一集成提交更新图和指标。

## B01 · SVG 文件标记及过滤

| 项目 | 记录 |
| --- | --- |
| 成员与分支 | cyy251（B），`p2/B/01-svg-marker` → `develop` |
| 基线 | [A01 #1](https://github.com/arcflute/svg-editor-phase2/pull/1) 合并提交 `1cdd4c231d9ecf05c8f7e09989fc2a2ddbfc0558` |
| 实现提交 | `d0e58e7680e7deb12f048379cc812df6bf847b9e`，共 11 个扩展文件 |
| 依赖与顺序 | A01 已合入，无待合并的依赖 PR。扩展可独立运行 |
| 上一条 PR 与最早允许时间 | 2026-12-16（北京时间）创建前核对了两个项目仓库的全部状态。未查到 cyy251 的历史 PR，首次创建无需等待 |
| 本次 PR | [#21](https://github.com/arcflute/svg-editor-phase2/pull/21) · 2026-12-16 00:44:42（北京时间），GitHub 创建时间为 `2026-12-15T16:44:42Z` |
| 首次核对 | `p2/B/01-svg-marker` → `develop`，分支头为 `d0930c726a518ccd63833979b6dff75620a1d044`。变更共 12 个文件，含本交接文档，PR 处于 Open 状态 |
| 下次最早新建 PR | 按 #21 创建时间加 20 分钟，为 2026-12-16 01:04:42（北京时间）。新建前复核本人在两个项目仓库的最新记录 |

### 功能与接入

在 VS Code 桌面版资源管理器中，给本地 SVG 文件加上 `[]`，扩展名忽略大小写。目录和其他类型的文件不显示该标记。请求标记只查询文件状态，保留原文件名和内容。

- [扩展入口](../../../extensions/svg-outline/src/extension.ts) 在 `onStartupFinished` 后由宿主调用 `activate(context)`，通过 `window.registerFileDecorationProvider` 注册提供器，将注册句柄交给 `context.subscriptions` 回收。
- [文件装饰提供器](../../../extensions/svg-outline/src/SvgFileDecorationProvider.ts) 接收 `provideFileDecoration(uri)` 调用。例如本地 `example.svg` 返回 `{ badge: '[]', tooltip: 'SVG 文件', propagate: false }`，目录 `folder.svg` 返回 `undefined`。
- [扩展目录](../../../extensions/svg-outline/) 内包含独立 npm 清单及锁文件、两份 TypeScript 配置、入口与提供器、[测试和样例](../../../extensions/svg-outline/tests/)及[运行说明](../../../extensions/svg-outline/README.md)。组长可单独验证并合入，无需修改 CLI 的装配入口。

### 本人复现与验收

在 Windows x64 的 PowerShell 中从仓库根目录进入扩展目录。使用 Node.js 24.21.0、npm 11.19.0，安装锁定依赖后执行以下命令。

```powershell
Set-Location .\extensions\svg-outline
npm.cmd run check
code --new-window --extensionDevelopmentPath="$($PWD.Path)" .\tests\fixtures
```

本机检查通过，Vitest 显示 1 个测试文件和 9 项测试全部通过，随后 TypeScript 编译正常结束。扩展开发宿主中打开 `fixtures`，展开 `folder.svg`，在欢迎页仍打开时观察资源管理器。

| 资源 | 预期 | 实际观察 |
| --- | --- | --- |
| `example.svg` | 显示标记 | 显示 `[]` |
| `folder.svg/child.SVG` | 大写后缀也显示标记 | 显示 `[]` |
| `folder.svg` 目录 | 跳过目录 | 无 `[]` |
| `notes.txt` | 跳过文本文件 | 无 `[]` |

本人提供的测试终端和扩展开发宿主截图支持以上记录。截图中同时出现的 `U` 是 Git 的未跟踪标识。公开演示截图按 B05 计划整理。

### AI 建议与核查

文件名后缀无法区分 `folder.svg` 目录和 SVG 文件。实现采用后缀预筛选，等待 `stat` 返回文件状态后用 `isFile()` 判断类型，并关闭对父级的标记传播。用同后缀目录及其中的 `child.SVG` 对照验证，只有子文件显示标记。自动化测试还比较了多次请求前后的文件名和文件字节。

### 独立验证与边界

| 检查 | 结果 |
| --- | --- |
| 独立目录复装 | 使用已填充的 npm 缓存执行 `npm.cmd ci --offline --ignore-scripts --no-audit --no-fund`，安装成功 |
| Node 22.15.0 | 分别执行本地 `tsc --noEmit -p tsconfig.json`、`vitest run tests`、`tsc -p tsconfig.build.json`，类型检查、9 项测试和编译通过 |
| Node 24.21.0 | `npm.cmd run check` 通过 |
| 编译入口与仓库样例 | 用模拟的 VS Code 注册接口加载编译入口，读取仓库 `examples/` 中的真实文件状态，验证注册与释放。仅 `demo.svg`、`flowchart.svg`、`other.svg` 返回标记，另外六项无标记 |

本步仅处理 `file:` 资源，文件链接按其目标类型判断。路径失效或无法取得文件状态时跳过该项。远程、虚拟资源和 Web 扩展宿主不在本步支持范围内。若界面没有显示徽章，先检查 `explorer.decorations.badges`。

## B02 · SVG 原生大纲层级与 id

| 项目 | 记录 |
| --- | --- |
| 成员与分支 | cyy251（B），`p2/B/02-svg-outline`，暂以 `p2/B/01-svg-marker` 为目标，最终合入 `develop` |
| 父分支基线 | `adb095dea85560c842e8901099213b54d28a79a5`，含 B01 的 PR 记录 |
| 实现提交 | `da178e6605d487bb728a4bfc571d9c9756c71ee7`，共 7 个扩展文件 |
| 上一条 PR | [B01 #21](https://github.com/arcflute/svg-editor-phase2/pull/21)，北京时间 2026-12-16 00:44:42 创建 |
| 最早新建时间 | 北京时间 2026-12-16 01:04:42。准备交接时核对了两个项目仓库，cyy251 的最新 PR 为 #21 |
| 本次 PR | [#22](https://github.com/arcflute/svg-editor-phase2/pull/22) · 2026-12-16 01:54:52（北京时间），GitHub 创建时间为 `2026-12-15T17:54:52Z` |
| 首次核对 | `p2/B/02-svg-outline` → `p2/B/01-svg-marker`，分支头为 `27985f41ceba0286c5df0856d0d5e7451462eebd`。创建时共 2 个提交，8 个变更文件，含本交接文档。PR 处于 Open，分支无冲突，GitHub 未运行自动检查 |
| 下次最早新建 PR | 按 #22 创建时间加 20 分钟，为 2026-12-16 02:14:52（北京时间）。新建前复核本人在两个项目仓库的最新记录 |

**合并顺序**　B02 复用 B01 的扩展入口和独立包。请先合并 #21，再将 B02 的目标改为 `develop`，核对差异仅含本步扩展与交接变更后再合并。改目标前保留 B01 分支。

### 接口与文件

- [扩展入口](../../../extensions/svg-outline/src/extension.ts) 保留 B01 文件装饰，通过 `languages.registerDocumentSymbolProvider` 注册本地 SVG 文档符号提供器，文件扩展名忽略大小写。
- [SvgDocumentSymbolProvider](../../../extensions/svg-outline/src/SvgDocumentSymbolProvider.ts) 的 `provideDocumentSymbols(document)` 从 `document.getText()` 读取当前文本，按开闭标签维护父子关系，向原生大纲返回 `DocumentSymbol[]`。有非空 id 时显示 `标签名#id`，否则只显示标签名。
- 扩展的 `package.json` 与 `package-lock.json` 增加运行时依赖 `saxes@6.0.0`。安装步骤见[扩展 README](../../../extensions/svg-outline/README.md)，另附[单元测试](../../../extensions/svg-outline/tests/SvgDocumentSymbolProvider.test.ts)和[样例 SVG](../../../extensions/svg-outline/tests/fixtures/outline.svg)。

### 复现与核查

在仓库根目录使用 PowerShell 执行以下命令。

```powershell
Set-Location .\extensions\svg-outline
npm.cmd ci
npm.cmd run check
code --new-window --extensionDevelopmentPath="$($PWD.Path)" .\tests\fixtures
```

- 本机类型检查和编译通过，Vitest 共 2 个测试文件、15 项通过（大纲 6 项、文件标记回归 9 项）。独立副本在 Node 22.15.0 与 24.21.0 下也通过检查。
- 在扩展开发宿主中以文本方式打开 `outline.svg`。实际观察到 `svg` 根节点、`g#flow` 下两个同名 `rect` 和分组外的 `circle#end`。单元测试另核对了 `g#start` 下的 `rect#box` 与无 id 的 `text`。
- AI 建议按源码顺序向父节点的 `children` 追加元素。用两个同名兄弟验证没有按名称去重，用自闭合元素验证后续节点仍属于原父级。单元测试替代 VS Code 宿主接口，XML 解析使用真实的 `saxes`。通过模拟宿主加载编译入口，核对仓库 `demo.svg`、`flowchart.svg`、`other.svg` 的层级和顺序，分别得到 6、9、8 个元素。

本步提供行级范围，无新增 CLI 接口或跨成员联调依赖。下一步 B03 验证精确源码定位与选择范围，编辑刷新及残缺 XML 恢复留待 B04 验收。

## B03 · 从大纲定位到 SVG 源码

| 项目 | 记录 |
| --- | --- |
| 成员与分支 | cyy251（B），`p2/B/03-svg-navigation`，暂以 `p2/B/02-svg-outline` 为目标，最终合入 `develop` |
| 父分支基线 | `441d190e2837c23c6c891d0bfa295bae074d111b`，含 B02 交接记录 |
| 实现提交 | `c143613caa2c9f5fae22f8d1c70561711272f94b`，共 4 个扩展文件 |
| 上一条 PR | [B02 #22](https://github.com/arcflute/svg-editor-phase2/pull/22)，北京时间 2026-12-16 01:54:52 创建 |
| 最早新建时间 | 2026-12-16 02:14:52（北京时间） |
| 本次 PR | [#23](https://github.com/arcflute/svg-editor-phase2/pull/23) · 2026-12-16 11:27:33（北京时间），GitHub 创建时间为 `2026-12-16T03:27:33Z` |
| 首次核对 | `p2/B/03-svg-navigation` → `p2/B/02-svg-outline`，分支头为 `28b82f7b035b8f3021208d20a8c7724d46991e66`。创建时共 2 个提交、5 个变更文件，含本交接文档。PR 处于 Open，分支无冲突，GitHub 未运行自动检查 |
| 下次最早新建 PR | 按 #23 创建时间加 20 分钟，为 2026-12-16 11:47:33（北京时间）。新建前复核本人在两个项目仓库的最新记录 |

**合并顺序**　B03 依赖 #22 的大纲节点。先合并 #21，再将 #22 改指 `develop` 并合并。合并 #22 后请将 B03 改指 `develop`，确认只保留本步差异后再合并。修改目标前保留相应的父分支。

### 改动与接口

- [SvgDocumentSymbolProvider.ts](../../../extensions/svg-outline/src/SvgDocumentSymbolProvider.ts) 的 `provideDocumentSymbols(document)` 从当前文档读取文本。用 `saxes` 提供的 UTF-16 偏移和 `document.positionAt()` 生成行列位置。每个节点的 `range` 覆盖整个元素，`selectionRange` 只覆盖开始标签名，含命名空间前缀，由原生大纲执行跳转。
- [单元测试](../../../extensions/svg-outline/tests/SvgDocumentSymbolProvider.test.ts) 新增 6 项定位测试。[navigation.svg](../../../extensions/svg-outline/tests/fixtures/navigation.svg) 和[扩展 README](../../../extensions/svg-outline/README.md) 提供复现样例和验收步骤。扩展入口、依赖、CLI 和其他成员接口均无改动。

### 验证与复现

在仓库根目录使用 PowerShell 执行以下命令。

```powershell
Set-Location .\extensions\svg-outline
npm.cmd ci
npm.cmd run check
code --new-window --extensionDevelopmentPath="$($PWD.Path)" .\tests\fixtures
```

- 本机 `npm.cmd run check` 类型检查、21 项测试和编译通过，包括文件标记 9 项、大纲与定位 12 项。独立复装时默认子进程在沙箱内遇到 `spawn EPERM`，改用 `--pool=threads`，Node 22.15.0 和 24.21.0 下 21 项均通过，类型检查及编译通过。
- AI 建议改用源码偏移。先用原实现运行新增测试，原 15 项通过，6 项新增用例失败，复现了同一行两个矩形共用整行范围的问题。改动后复验多行属性、LF 与 CRLF、中文及表情、命名空间、同名元素与范围包含关系。测试替代 VS Code 宿主接口，XML 解析使用实际的 `saxes`。
- 在扩展开发宿主中以文本方式打开 `navigation.svg`。若跳转后显示图像预览，切回文本编辑器再检查大纲。成员已确认可跳转。复核位置为 `rect#start` 第 3 行、`circle#终点` 第 6 行、`rect#left` 与 `rect#right` 第 7 行的两个不同位置。上述四处行列也已用模拟宿主加载编译入口逐项验证。

无需额外接线。下一步 B04 验证编辑后的大纲刷新、残缺 XML 和恢复。

## B04 · 编辑刷新与残缺 XML 恢复

| 项目 | 记录 |
| --- | --- |
| 成员与分支 | cyy251（B），`p2/B/04-svg-refresh`，暂以 `p2/B/03-svg-navigation` 为目标，最终合入 `develop` |
| 父分支基线 | `c6988c4fce49cff4302846fb5ae83fc49cdffc4b`，含 B03 的 PR 记录 |
| 实现提交 | `a7fd9615596d4c381b1170d43be6954a2c1daef7`，共 4 个扩展文件 |
| 上一条 PR | [B03 #23](https://github.com/arcflute/svg-editor-phase2/pull/23)，北京时间 2026-12-16 11:27:33 创建 |
| 最早新建时间 | 2026-12-16 11:47:33（北京时间），按 #23 的 GitHub 创建时间加 20 分钟 |
| 本次 PR | [#24](https://github.com/arcflute/svg-editor-phase2/pull/24) · 2026-12-16 11:56:12（北京时间），GitHub 创建时间为 `2026-12-16T03:56:12Z` |
| 首次核对 | `p2/B/04-svg-refresh` → `p2/B/03-svg-navigation`，分支头为 `92038b9b2d7ef1b31f81cb00915cac9e1aacd68c`。创建时 2 个提交、5 个变更文件，包含本交接文档。PR 为 Open，无冲突，GitHub 检查数为 0 |
| 下次最早新建 PR | 2026-12-16 12:16:12（北京时间）。创建前复核本人在两个项目仓库的最新记录 |

### 行为与接口

- [SvgDocumentSymbolProvider.ts](../../../extensions/svg-outline/src/SvgDocumentSymbolProvider.ts) 保留原生大纲的刷新机制。VS Code 调用 `provideDocumentSymbols(document, token)` 时，已取消的请求直接返回空数组。其他请求读取当前编辑区文本，独立生成名称、层级和源码位置。空文档或 XML 解析失败时返回空数组，修复后下次请求重新生成整棵树。
- [单元测试](../../../extensions/svg-outline/tests/SvgDocumentSymbolProvider.test.ts) 增加 10 项，覆盖未保存编辑、增删节点、位置更新、残缺和无效 XML、恢复、文档隔离、请求取消及宿主异常。演示样例见 [editing.svg](../../../extensions/svg-outline/tests/fixtures/editing.svg)，操作步骤见 [扩展 README](../../../extensions/svg-outline/README.md) 的 B04 小节。

### 验证与复现

在仓库根目录使用 PowerShell 复现。新窗口中以文本方式打开 `editing.svg`，关闭自动保存，逐步观察“大纲”。

```powershell
Set-Location .\extensions\svg-outline
npm.cmd ci
npm.cmd run check
code --new-window --extensionDevelopmentPath="$($PWD.Path)" .\tests\fixtures
```

| 操作 | 扩展开发宿主实测结果（成员确认） |
| --- | --- |
| 打开样例并展开大纲 | `svg` → `g#scene` → `rect#before` |
| 不保存，将 `before` 改成 `after`，在矩形上方插入空行 | 节点变为 `rect#after`，点击后定位到第 4 行 |
| 删除 `</svg>` 的最后一个 `>` | 大纲暂时清空，编辑器保持可用 |
| 撤销删除 | 大纲恢复，重新显示 `rect#after` |

- AI 建议沿用 VS Code 的刷新机制，跳过已取消的请求，并仅对解析器报告的 XML 错误返回空大纲。先把新测试放到 B03 上运行，31 项中 29 项通过，失败的两项分别复现了取消后仍解析、定位异常被忽略。调整后全部通过。
- 独立环境用 Node.js 24.21.0 执行 `npm.cmd run typecheck`、`npm.cmd test -- --pool=threads`、`npm.cmd run build`。在 Node.js 22.15.0 下也用项目内的 TypeScript 和 Vitest 复测。两个环境的类型检查、31 项测试和编译均通过，包含文件标记 9 项及大纲 22 项。单元测试模拟 VS Code API，使用实际的 `saxes` 解析器。
- 在 Node.js 22.15.0 下用模拟宿主加载编译入口，核对 6 份 SVG 的 LF、CRLF 定位，并完成 1,924 轮截断或删除单个 UTF-16 码元后再修复的测试。原始样例保持不变。

### 集成与限制

B04 依赖 [#23](https://github.com/arcflute/svg-editor-phase2/pull/23)。按 #21、#22、#23 的顺序合入 `develop`，每次先把下一条 PR 的目标改为 `develop` 并复核差异，再删除对应父分支。合并 #23 后同样处理 B04。组长无需修改扩展入口或 CLI。当前按请求解析完整文本，超大文档的刷新耗时尚未测量。

## B05 · 扩展安装、A.3 演示与重构前架构图

| 项目 | 记录 |
| --- | --- |
| 成员与分支 | cyy251（B），`p2/B/05-svg-docs`，暂以 `p2/B/04-svg-refresh` 为目标，最终合入 `develop` |
| 父分支基线 | `dc58783cb0e0e4e278e2e062c2713303035f4f19`，含 B04 的 PR 记录 |
| 实现提交 | `0641fddbf0362c06b50ebc927c01bcbf9c580703`，共 9 个文件 |
| 上一条 PR | [B04 #24](https://github.com/arcflute/svg-editor-phase2/pull/24)，北京时间 2026-12-16 11:56:12 创建 |
| 最早新建时间 | 2026-12-16 12:16:12（北京时间） |
| 本次 PR | [#31](https://github.com/arcflute/svg-editor-phase2/pull/31) · 2026-12-16 20:08:09（北京时间），GitHub 创建时间为 `2026-12-16T12:08:09Z` |
| 首次核对 | `p2/B/05-svg-docs` → `p2/B/04-svg-refresh`，分支头为 `51a16405f7c8c6afa68c773769df418552bb06ac`。创建时 2 个提交、10 个变更文件，包含本交接文档。PR 为 Open，无冲突，GitHub 检查数为 0 |
| 下次最早新建 PR | 2026-12-16 20:28:09（北京时间），创建前核对本人在两个项目仓库的最新记录 |

### 内容与集成

- [扩展 README](../../../extensions/svg-outline/README.md) 给出源码启动、断点调试、VSIX 打包和安装步骤。扩展目录的 `.vscode/launch.json` 提供 F5 启动配置，`.vscodeignore` 限定包内容，`package.json` 补充仓库地址。继续使用 B01 至 B04 的样例和原有两个提供器，无新增运行依赖或 CLI 改动。
- [A.3 设计说明](extension.md) 记录了宿主与扩展的调用方向、Decorator 和 Adapter 的区别，以及旧解码器、模型和遍历的复用边界。附成员提供的 [Explorer 标记](images/explorer.png) 和 [大纲定位](images/navigation.png) 两张原图，异常输入证据见 B04。
- [重构前 PlantUML](phase1-architecture.puml) 和 [渲染图](phase1-architecture.png) 来自 `final^{commit}` 的 58 个 TypeScript 文件。将 40 条跨目录导入按方向合并，得到 5 个模块和 8 条依赖。已用 PlantUML 1.2025.4 渲染并检查。
- 请组长在 `doc/README.md` 的第一部分及重构前架构小节分别链接 `p2/B/extension.md` 和 `p2/B/phase1-architecture.puml`。无需修改函数。合并时遵循 #21 → #22 → #23 → #24 → B05 的顺序，父 PR 合入后先将后续 PR 改指 `develop` 并复核差异，再删除父分支。

### 验证与限制

在 `extensions/svg-outline` 运行 `npm.cmd ci` 和 `npm.cmd run check`，按扩展 README 的命令启动、打包和安装。验收时，在文本编辑器内打开 `tests/fixtures/navigation.svg`，展开原生大纲并点击 `rect#start`。

- 独立解压验证中，Node.js 24.21.0 和 npm 11.19.0 离线复装后 `npm.cmd run check` 通过。Node.js 22.15.0 直接调用项目 TypeScript 和 Vitest（线程池）复验，类型检查、31 项测试、带源码映射的编译均通过。
- 用 `@vscode/vsce@4.1.1` 生成 VSIX，在独立用户数据和扩展目录通过 VS Code 1.151.0 的 `--install-extension` 安装，`--list-extensions --show-versions` 显示 `cyy251.svg-outline@1.0.0`。以模拟宿主加载已安装的编译入口，验证两个提供器的注册、文件过滤、定位、恢复和释放。VSIX 供本地验收，未发布，也不提交二进制包。
- AI 建议将界面效果和包内依赖分开核对。普通窗口打开同一 SVG 时未找到符号。成员在开发宿主点击 `rect#start` 后，状态栏显示第 3 行第 6 列，恰为标签名起点。截图来自开发宿主。未单独验证 VSIX 安装后的图形界面或 F5 断点命中。

## B06 · Git 历史文件清单与分类行数

| 项目 | 记录 |
| --- | --- |
| 成员与分支 | cyy251（B），`p2/B/06-git-metrics`，依赖 `p2/B/05-svg-docs` 的累计交接，最终合入 `develop` |
| 父分支基线 | `12b7e1379dce5256687973b5fb14afb0c6d407f8`，含 B05 的 PR 记录 |
| 实现提交 | `85456d538f688ff93275bb20f4f532f96684b20a`，共 9 个文件 |
| 上一条 PR | [B05 #31](https://github.com/arcflute/svg-editor-phase2/pull/31)，北京时间 2026-12-16 20:08:09 创建 |
| 最早新建时间 | 2026-12-16 20:28:09（北京时间） |
| 本次 PR | [#32](https://github.com/arcflute/svg-editor-phase2/pull/32) · 2026-12-17 00:48:09（北京时间），GitHub 创建时间为 `2026-12-16T16:48:09Z` |
| 首次核对 | `p2/B/06-git-metrics` → `p2/B/05-svg-docs`，分支头为 `44d02f129cacfbb90c0f1d45cb2c2a554f6d5145`。创建时 2 个提交、10 个变更文件，包含本交接文档。PR 为 Open，无合并冲突 |
| 下次最早新建 PR | 2026-12-17 01:08:09（北京时间） |

### 范围和复现

- `tools/metrics/` 包含 `lines.ts`、`snapshot.ts`、`report.ts`、`groups.json`、`roles.json`、`lines.test.ts` 和 `tsconfig.json`。从 Git 提交读取源码，输出逐文件职责、三类 CLI 行数和净增量。扩展、未分类和排除项单列。CLI 源码、扩展和锁文件未改动。
- [运行说明](../../../docs/metrics/README.md) 和 [试算清单](../../../docs/metrics/lines.md) 对应 `final` 和 B05。仓库根目录运行 `node --experimental-strip-types tools/metrics/lines.ts --base final --head 12b7e1379dce5256687973b5fb14afb0c6d407f8` 可核对清单。用 `--repo` 选择仓库，`--map` 指定分类文件，`--out` 保存报告。
- Git 中两版的 `src` 树相同，CLI 均为 58 文件、1,940 行。B05 扩展新增 3 文件、98 行。两版均无未分类源码。该结果只验证统计口径，集成后还需重新生成。

### 验证与交接

- Windows 独立副本使用 Node.js 22.15.0、Git 2.56.1.windows.1、TypeScript 5.9.3、Vitest 5.0.5。`node node_modules/typescript/bin/tsc -p tools/metrics` 和 `node node_modules/vitest/vitest.mjs run --root tools/metrics` 通过，7 项测试覆盖真实两次提交、未提交修改、删除、中文路径、换行、映射、排除与失败保护。重新解压试算，报告按字节一致。
- 原 CLI 首次离线运行时缺少 `tsx`，12 项子进程测试未能启动。用 `npm ci --ignore-scripts` 补齐锁定依赖后，`npm run typecheck`、`npm test`（393 项）和 `npm run build` 均通过，编译后入口的建组和树形输出已验证。
- AI 建议用两个真实 Git 提交区分历史和工作区，并用另一份实现交叉核算。已核对 `final` 各组行数和扩展范围，另用含插件的提交 `e3179217` 复算，插件 6 文件、180 行。成员需复核职责表和待集成模块分类。
- 依次合入 #21、#22、#23、#24、#31 后，将本 PR 改指 `develop` 并复核差异。组长联调后检查新增路径，必要时更新 `groups.json` 与 `roles.json`，按实际候选提交重跑并在 `doc/README.md` 链接结果。无需修改 CLI 函数。圈复杂度和最终架构图更新方法留给 B07。

## B07 · 圈复杂度增量与最终交接

| 项目 | 记录 |
| --- | --- |
| 成员与分支 | cyy251（B），`p2/B/07-complexity`，依赖 `p2/B/06-git-metrics` 的统计脚本，最终合入 `develop` |
| 父分支基线 | `f3b3b0a6e95a179d9f47b8f64a9c01aace6268b2`，包含 B06 的 PR 记录 |
| 实现提交 | `0f032202e44226c1a9474bf94aedb661d31e89ba`，共 10 个文件 |
| 上一条 PR | [B06 #32](https://github.com/arcflute/svg-editor-phase2/pull/32)，北京时间 2026-12-17 00:48:09 创建 |
| 最早新建时间 | 2026-12-17 01:08:09（北京时间） |
| 本次 PR | [#33](https://github.com/arcflute/svg-editor-phase2/pull/33) · 2026-12-17 01:29:39（北京时间），GitHub 创建时间为 `2026-12-16T17:29:39Z` |
| 首次核对 | `p2/B/07-complexity` → `p2/B/06-git-metrics`，分支头为 `463686e7ab479037e68b9eb9ae6e08764c4c9b36`。创建时 2 个提交、11 个变更文件，包含本交接文档。PR 为 Open，无合并冲突 |

### PR 索引与合并顺序

| 步骤 | PR | 验收内容 |
| --- | --- | --- |
| B01 | [#21](https://github.com/arcflute/svg-editor-phase2/pull/21) | Explorer 文件标记与过滤 |
| B02 | [#22](https://github.com/arcflute/svg-editor-phase2/pull/22) | 大纲层级、顺序与 ID |
| B03 | [#23](https://github.com/arcflute/svg-editor-phase2/pull/23) | 精确定位与 Unicode |
| B04 | [#24](https://github.com/arcflute/svg-editor-phase2/pull/24) | 编辑刷新及恢复 |
| B05 | [#31](https://github.com/arcflute/svg-editor-phase2/pull/31) | 安装、界面证据与基线图 |
| B06 | [#32](https://github.com/arcflute/svg-editor-phase2/pull/32) | Git 文件职责与分类行数 |
| B07 | [#33](https://github.com/arcflute/svg-editor-phase2/pull/33) | 圈复杂度与图表更新方法 |

依上表顺序合入。父 PR 合入后先让下一条 PR 改指 `develop`，复核差异后再删除父分支。本步不改动 CLI、插件或扩展运行代码。

### 复算与证据

- 在 `tools/metrics/` 新增 `complexity.ts` 与 `complexity.test.ts`，更新 `lines.ts`、`snapshot.ts`、`report.ts`、`lines.test.ts`。在 `docs/metrics/` 更新 [README](../../../docs/metrics/README.md)，提交两个脚本生成的清单。新增[架构图更新步骤](architecture-update.md)。
- 在根目录执行 `npm ci` 后运行 `node --experimental-strip-types tools/metrics/lines.ts --complexity --base final --head f3b3b0a6e95a179d9f47b8f64a9c01aace6268b2`。可用 `--repo`、`--map`、`--out` 选择本地仓库、映射和报告。缺省不计算圈复杂度。语法错误报告提交、路径及位置，非零退出并保留旧报告。
- [D08 插件试算](../../../docs/metrics/complexity.md) 的 CLI 从 580 到 660，内核增加 46，插件增加 34，装配处不变。[B06 扩展试算](../../../docs/metrics/complexity-extension.md) 的 CLI 增量为 0，独立扩展为 27。两例均基于 `final`，待联调后复算正式增量。
- AI 建议按 TypeScript 语法树计数，避免注释误算和嵌套重复。通过真实 Git 两提交测试、独立脚本复核和解压后重新生成验证。单独比较 Git 对象确认原行数报告内容一致，Windows 工作区换行可能不同。计数口径详见运行说明。职责及新增目录分类仍需成员复核。

### 安装、启动与最终测试矩阵

Windows 隔离目录，Node.js 22.15.0、TypeScript 5.9.3、Vitest 5.0.5。按锁文件离线安装依赖，未新增依赖。

| 范围 | 验证方式 | 结果 |
| --- | --- | --- |
| CLI | 根目录 `npm run typecheck`、`npm test`、`npm run build`，再运行 `node dist/bootstrap/main.js` | 393 项通过，建组和树形输出正常 |
| 指标 | `node node_modules/typescript/bin/tsc -p tools/metrics` 和 `node node_modules/vitest/vitest.mjs run --root tools/metrics` | 19 项通过，两份生成清单均可按字节复现 |
| 扩展 | 在 `extensions/svg-outline` 运行 `npm ci` 和 `npm run check` | 31 项通过，类型检查和编译通过 |
| 开发宿主 | 用 VS Code 打开扩展目录，按 F5，用文本编辑器打开样例 | 已有[文件标记](images/explorer.png)与[第 3 行定位](images/navigation.png)截图，编辑和恢复见 B04 |
| 安装与设计 | 按[安装说明](../../../extensions/svg-outline/README.md)打包并安装 VSIX，参见 [A.3](extension.md) | B05 已核验安装记录。安装版图形界面与 F5 断点命中未单独核验 |

### 交接结论

B 的七步实现及分项检查已完成。组长 A 联调后需用真实候选提交核对未分类项和职责、复算指标，按[更新步骤](architecture-update.md)对照[基线图](phase1-architecture.png)生成新图，在 `doc/README.md` 链接指标、两版图和 A.3。无需修改 CLI 函数。最终集成、正式标签和评审合并状态由组长确认。
