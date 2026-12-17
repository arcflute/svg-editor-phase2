# SVG Outline · 扩展演示与设计分析

本扩展为本地 SVG 提供两项功能。资源管理器通过 `[]` 标记文件，原生大纲按源码顺序显示元素，并从节点跳到对应的开始标签。两项功能独立运行，无需启动 CLI 或加载 CLI 插件。

[安装与调试](../../../extensions/svg-outline/README.md) · [演示样例](../../../extensions/svg-outline/tests/fixtures) · [Phase 1 模块依赖图](phase1-architecture.puml)

## A.1 · 在资源管理器识别文件

在扩展开发宿主中打开 `tests/fixtures`，展开名为 `folder.svg` 的目录。观察文件名行最右侧的徽章。小写后缀的 `example.svg` 和大写后缀的 `child.SVG` 都有 `[]`，目录 `folder.svg` 和 `notes.txt` 没有。截图中的 `U` 是 Git 的未跟踪标记，和扩展提供的徽章相互独立。

![扩展开发宿主中，example.svg 和 child.SVG 右侧显示方括号，目录和纯文本文件没有方括号](images/explorer.png)

[文件装饰提供器](../../../extensions/svg-outline/src/SvgFileDecorationProvider.ts) 先检查 URI 的 `file` 协议和后缀，再用 `stat().isFile()` 区分普通文件和目录。符号链接跟随目标判断。路径失效、无权访问或检查不通过时返回 `undefined`。成功时只返回徽章、提示文字和 `propagate: false`，不将标记传播到上级目录。此路径不读取文件内容，也不改名或写入文件。

## A.2 · 从大纲跳到源码

同一台机器的普通 VS Code 窗口以文本方式打开 [navigation.svg](../../../extensions/svg-outline/tests/fixtures/navigation.svg) 时显示“找不到符号”。在加载本扩展的开发宿主中，展开 `svg → g#流程`，点击 `rect#start`。下图中大纲选中该节点，面包屑以该节点结尾，状态栏为第 3 行第 6 列。第 4 行才出现 `id="start"`，因此可区分跳转到标签名和跳转到属性这两种结果。

![大纲选中 rect#start，源码停在第 3 行的 rect，状态栏为第 3 行第 6 列](images/navigation.png)

| 复核场景 | 操作与判据 |
| --- | --- |
| 层级和无 id 元素 | 打开 [outline.svg](../../../extensions/svg-outline/tests/fixtures/outline.svg)。`g#flow` 下依次为 `g#start` 和两个独立的 `rect`，`text` 只有标签名，`circle#end` 在分组外。 |
| 中文、表情和同一行的两个元素 | 打开 `navigation.svg`，点击 `circle#终点` 应落到第 6 行。交替点击 `rect#left` 和 `rect#right`，位置应在第 7 行的两个开始标签之间切换。 |
| 未保存的编辑 | 打开 [editing.svg](../../../extensions/svg-outline/tests/fixtures/editing.svg) 的临时副本，关闭自动保存。把 `before` 改成 `after`，在矩形上方加一空行。大纲显示 `rect#after`，点击跳到第 4 行。 |
| 残缺 XML 与恢复 | 删除最后一个 `</svg>` 的 `>`，大纲暂时清空。撤销删除后恢复 `rect#after`，无需保存或重开文件。 |

**异常输入的验证依据**　成员在开发宿主中完成了改名、移行、删去结尾字符和撤销四步，结果见 [B04 交接记录](HANDOFF.md)。[大纲测试](../../../extensions/svg-outline/tests/SvgDocumentSymbolProvider.test.ts) 复用同一提供器和可编辑文档，先得到 `rect#old`，再输入残缺文本，最后修复为包含 `path#fixed` 的文档。空文档、结束标签未写完、属性引号未闭合、嵌套不匹配、未结束注释、根后多余文本六种情况均应先返回空数组，修复后只显示新节点。测试替代了 VS Code 接口，XML 解析使用实际的 `saxes`。截图展示正常界面，异常处理另由上述实测和测试验证。

## A.3 · 谁注册，谁调用，谁显示

扩展的 [package.json](../../../extensions/svg-outline/package.json) 声明 `onStartupFinished` 和入口 `dist/extension.js`。VS Code 激活扩展时调用 [activate(context)](../../../extensions/svg-outline/src/extension.ts)，扩展创建两个提供器，注册后把返回的两个可释放对象放入 `context.subscriptions`，由宿主在停用时释放。

| 注册动作 | VS Code 何时回调 | 扩展返回的内容与宿主行为 |
| --- | --- | --- |
| `window.registerFileDecorationProvider` | Explorer 需要某项的装饰信息时，传入 URI 调用 `provideFileDecoration`。 | 扩展返回 `FileDecoration` 或 `undefined`。Explorer 将徽章与文件名、图标及其他来源的装饰一起呈现。 |
| `languages.registerDocumentSymbolProvider` | 对匹配 `file` 和 `**/*.[sS][vV][gG]` 的文档请求符号时，传入文档和取消令牌调用 `provideDocumentSymbols`。 | 扩展返回 `DocumentSymbol[]`。VS Code 绘制大纲、管理展开和选中状态，并按符号位置跳转。 |

[符号提供器](../../../extensions/svg-outline/src/SvgDocumentSymbolProvider.ts) 跳过进入回调时已取消的请求。其他请求从 `document.getText()` 取得当前文本，重新建立解析器和栈。开始标签生成节点并挂入父节点，结束事件弹栈并补齐范围。自闭合元素也触发结束事件，同名兄弟按出现顺序分别保留。解析器报告 XML 语法错误时丢弃本次结果，其他定位或对象构造异常继续向上抛出。扩展不依赖保存事件，也不保留上次解析到一半的树。

- **范围与定位**　`range` 覆盖整段元素和子树，`selectionRange` 只覆盖开始标签名。开始位置从解析器偏移向前找到标签的 `<`，不搜索 id。通过 `document.positionAt` 将 UTF-16 偏移换成行列，中文、表情和 CRLF 不必手工换算。
- **Decorator（装饰器）**　经典结构要求包装对象和被包装对象实现同一组件接口，包装对象保存原对象并转发请求。这里提供器没有持有或包裹 Explorer 文件节点，也不转发文件操作。相似点是保留原有对象并增加显示信息，实际组合发生在宿主绘制界面时。
- **Adapter（适配器）**　宿主要求的是 `DocumentSymbolProvider`，而 `saxes` 发出开始和结束事件。提供器在每次调用内组合解析器、文档和栈，把事件、属性、偏移转换为宿主能消费的树和范围。这是对象适配的做法。文件提供器也把 URI 与文件状态转换为宿主需要的装饰描述。
- **注册与回调**　扩展主动注册，宿主决定调用时机。扩展无需接管资源管理器、创建第二棵自定义侧栏树或直接移动光标。每次完整重建便于隔离编辑错误，代价是大文件需要重复解析，当前没有增量解析或大文件延迟指标。

相关接口见 [VS Code 文件装饰 API](https://code.visualstudio.com/api/references/vscode-api#FileDecorationProvider) 和 [文档符号 API](https://code.visualstudio.com/api/references/vscode-api#DocumentSymbolProvider)。

## Phase 1 的复用边界

以下对照固定在 [final 提交 9a797701](https://github.com/arcflute/svg-editor-phase2/tree/9a797701ca09756ccd634caa7d82cc9ce0ca34cd)。旧 CLI 的输入是待导入的完整图形文档，大纲的输入可能是刚键入半个属性的编辑缓冲区。两者需要保留的信息不同。

| 旧实现 | 可以沿用 | 直接用于大纲时会丢失的内容 |
| --- | --- | --- |
| [XmlSvgCodec.parse / decode](https://github.com/arcflute/svg-editor-phase2/blob/9a797701ca09756ccd634caa7d82cc9ce0ca34cd/src/infrastructure/XmlSvgCodec.ts) 与 [XmlElement](https://github.com/arcflute/svg-editor-phase2/blob/9a797701ca09756ccd634caa7d82cc9ce0ca34cd/src/infrastructure/XmlElement.ts) | 同样接收字符串，可沿用 `saxes` 的标签事件和栈。 | 私有解析方法使用 `tag.local`，临时节点只保留名称、属性、子元素和文本。前缀和源码区间已丢失，解析失败会抛出 `InputError`。 |
| [ShapeFactory](https://github.com/arcflute/svg-editor-phase2/blob/9a797701ca09756ccd634caa7d82cc9ce0ca34cd/src/domain/ShapeFactory.ts)、[Shape](https://github.com/arcflute/svg-editor-phase2/blob/9a797701ca09756ccd634caa7d82cc9ce0ca34cd/src/domain/Shape.ts) 与 [TreeNode](https://github.com/arcflute/svg-editor-phase2/blob/9a797701ca09756ccd634caa7d82cc9ce0ca34cd/src/domain/TreeNode.ts) | 有序父子关系适合表示分组。 | 旧工厂只定义六种图形，模型依赖非空、唯一的 id。大纲需要保留无 id、重复标签和模型未支持的元素，不能替用户生成名字。 |
| [TreeCommand](https://github.com/arcflute/svg-editor-phase2/blob/9a797701ca09756ccd634caa7d82cc9ce0ca34cd/src/application/TreeCommand.ts) → [EditorSession.readTree / describeTree](https://github.com/arcflute/svg-editor-phase2/blob/9a797701ca09756ccd634caa7d82cc9ce0ca34cd/src/application/EditorSession.ts) → [TextPresenter](https://github.com/arcflute/svg-editor-phase2/blob/9a797701ca09756ccd634caa7d82cc9ce0ca34cd/src/application/TextPresenter.ts) | 可借鉴按子节点顺序递归遍历的方式。 | 会话从已导入的图形模型生成视图，展示器输出带缩进的文本行。用文本反推标签范围并不可靠，尤其是同一行的重复标签。 |

例如，导入 `<svg><rect x="0" y="0" width="1" height="1"/></svg>` 时，旧解码器会补出 `rect1` 并警告。大纲要显示原文对应的 `rect`。又如 `<svg><path/></svg>` 可以产生 `path` 符号，旧工厂却会拒绝该图形类型。因此现阶段共享解析库和遍历思路，扩展不导入 CLI 领域类。若将来要共享实现，可先抽出带原始标签名和偏移的事件层，由两端各自决定语义校验与出错策略。

## 重构前的模块依赖

![final 中的五个 CLI 模块及其导入方向](phase1-architecture.png)

[PlantUML 源文件](phase1-architecture.puml) 按 `final:src` 下的五个一级目录分组。58 个 TypeScript 文件中有 40 条跨目录导入，按起点和终点去重得到 8 条边。同一对模块同时出现运行时和类型导入时只画实线。`cli` 对 `application` 是类型导入，实际的分派器由 `bootstrap` 注入。`infrastructure` 实现应用层端口，也会在运行时使用 `InputError`。图仅描述该基线，新增的 VS Code 扩展独立运行。

在仓库根目录准备好 Java 和 PlantUML 后，用以下命令可重绘图片。将 `plantuml.jar` 替换为本机的 JAR 路径。图使用内置 Smetana 布局。

```powershell
java -jar plantuml.jar -charset UTF-8 -tpng doc/p2/B/phase1-architecture.puml
```
