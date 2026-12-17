# Git 源文件清单、行数与圈复杂度变化

- 基准提交 9a797701ca09756ccd634caa7d82cc9ce0ca34cd
- 候选提交 067f7fd046740c0d45caf7418d4fcbf8b03a9a84
- 工具版本为 Git Metrics 1.1、TypeScript 5.9.3、Node.js v22.24.0、git version 2.50.1 (Apple Git-155)
- 分类规则 SHA-256 为 cbf37bc0c6e1815ff9599dda75983aca4bbac2326d69de20fa751ca367f9064a

## 统计口径

按 Git 中的 TypeScript 和 JavaScript 源文件统计物理行，包含注释和空行。CRLF、LF 和 CR 各算一次换行，末行无换行也计入，空文件为零行。
增量为候选值减基准值。CLI 合计只包含内核、装配处和插件。扩展和未分类源码另列。文件按完整路径对应，改名按删除和新增处理。

## 分类汇总

| 范围 | 基准文件 | 候选文件 | 文件增量 | 基准行 | 候选行 | 行数增量 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 内核 | 57 | 86 | +29 | 1922 | 3049 | +1127 |
| 装配处 | 1 | 7 | +6 | 18 | 387 | +369 |
| 插件 | 0 | 22 | +22 | 0 | 605 | +605 |
| **CLI 合计** | 58 | 115 | +57 | 1940 | 4041 | +2101 |
| VS Code 扩展 | 0 | 3 | +3 | 0 | 98 | +98 |
| 未分类 | 0 | 3 | +3 | 0 | 471 | +471 |

## 圈复杂度增量

按语法树统计，圈复杂度（CC）等于有函数体的函数数加决定点数。嵌套函数单独计数，模块顶层只计决定点。增量为候选 CC 减基准 CC。

每个 if、循环、catch、非默认 case、三元表达式、短路运算、逻辑赋值和可选链中的每个 ?. 各计一个决定点。签名、类型和注释不计。

| 范围 | 基准函数 | 基准决定点 | 基准 CC | 候选函数 | 候选决定点 | 候选 CC | CC 增量 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 内核 | 328 | 250 | 578 | 445 | 432 | 877 | +299 |
| 装配处 | 0 | 2 | 2 | 33 | 110 | 143 | +141 |
| 插件 | 0 | 0 | 0 | 49 | 87 | 136 | +136 |
| **CLI 合计** | 328 | 252 | 580 | 527 | 629 | 1156 | +576 |
| VS Code 扩展 | 0 | 0 | 0 | 6 | 21 | 27 | +27 |
| 未分类 | 0 | 0 | 0 | 22 | 112 | 134 | +134 |

## 内核

| 文件 | 职责 | 基准行 | 候选行 | 行数增量 | 基准 CC | 候选 CC | CC 增量 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| src/application/AddToCommand.ts | 将已有图形移入指定分组 | 17 | 18 | +1 | 3 | 3 | 0 |
| src/application/ArgumentParser.ts | 校验命令参数并按图形参数定义解析属性值 | 42 | 42 | 0 | 19 | 19 | 0 |
| src/application/AttributeHandler.ts | 约定属性处理器如何匹配目标并执行修改 | — | 8 | +8 | — | 0 | 0 |
| src/application/AttributeHandlers.ts | 匹配唯一的属性处理器，无匹配时按内置规则赋值 | — | 103 | +103 | — | 34 | +34 |
| src/application/BackCommand.ts | 将图形移到同级图形的最底层 | 17 | 17 | 0 | 3 | 3 | 0 |
| src/application/BuiltinCommandProvider.ts | 将现有命令解析器绑定到编辑会话 | — | 39 | +39 | — | 4 | +4 |
| src/application/CanvasCommand.ts | 查询或设置当前画布的宽度和高度 | 15 | 15 | 0 | 4 | 4 | 0 |
| src/application/Command.ts | 定义命令在编辑会话中执行并返回文本行的接口 | 5 | 5 | 0 | 0 | 0 | 0 |
| src/application/CommandContext.ts | 定义命令在解析和执行期可读取的上下文 | — | 22 | +22 | — | 0 | 0 |
| src/application/CommandDescription.ts | 定义命令帮助所用的语法、说明和实现状态 | 5 | 5 | 0 | 0 | 0 | 0 |
| src/application/CommandDispatcher.ts | 按名称查找命令，检查文档状态并解析执行 | 77 | 190 | +113 | 28 | 68 | +40 |
| src/application/CommandProvider.ts | 声明命令提供者和可执行对象接口 | — | 16 | +16 | — | 0 | 0 |
| src/application/CommandToken.ts | 记录命令词的文本值及其是否带引号 | 5 | 5 | 0 | 0 | 0 | 0 |
| src/application/CreateCommand.ts | 按类型创建图形并插入文档根节点或指定分组 | 40 | 43 | +3 | 10 | 12 | +2 |
| src/application/DeleteCommand.ts | 按标识删除图形及其整棵子树 | 20 | 21 | +1 | 3 | 3 | 0 |
| src/application/DocumentStateObserver.ts | 定义操作成功后的文档状态通知及当前和基线快照 | — | 14 | +14 | — | 0 | 0 |
| src/application/DocumentStore.ts | 定义路径解析、文档读取和原子写入接口 | 6 | 6 | 0 | 0 | 0 | 0 |
| src/application/DocumentView.ts | 定义文档树和单个图形详情的只读视图 | 16 | 17 | +1 | 0 | 0 | 0 |
| src/application/EditCommand.ts | 将编辑交给会话执行，约定对文档副本的修改方式 | 22 | 22 | 0 | 3 | 3 | 0 |
| src/application/EditPort.ts | 限定属性处理器查找节点和修改允许属性的权限 | — | 9 | +9 | — | 0 | 0 |
| src/application/EditorSession.ts | 管理当前文档、文件路径和历史记录，协调编辑与读写 | 126 | 184 | +58 | 34 | 60 | +26 |
| src/application/FrontCommand.ts | 将图形移到同级图形的最顶层 | 17 | 17 | 0 | 3 | 3 | 0 |
| src/application/GroupCommand.ts | 创建分组并将指定的已有图形编入组内 | 22 | 22 | 0 | 4 | 4 | 0 |
| src/application/HelpCommand.ts | 根据命令和图形参数说明生成帮助文本 | 29 | 29 | 0 | 6 | 6 | 0 |
| src/application/HistoryEntry.ts | 保存单次编辑前后的文档快照、命令和输出 | 22 | 22 | 0 | 5 | 5 | 0 |
| src/application/HistoryManager.ts | 管理撤销栈和重做栈，限制跨文档操作回退 | 55 | 55 | 0 | 10 | 10 | 0 |
| src/application/HistoryStatus.ts | 定义可撤销和可重做次数及历史操作受限状态 | 6 | 6 | 0 | 0 | 0 | 0 |
| src/application/InitCommand.ts | 按默认或指定画布尺寸初始化空文档 | 20 | 20 | 0 | 5 | 5 | 0 |
| src/application/InputError.ts | 标识命令输入或执行条件不符合要求的错误 | 6 | 6 | 0 | 1 | 1 | 0 |
| src/application/MoveCommand.ts | 按水平和垂直偏移量平移指定图形 | 24 | 25 | +1 | 3 | 3 | 0 |
| src/application/NodeInfo.ts | 向插件提供节点标识、逻辑类型、显示类型和子树的只读信息 | — | 8 | +8 | — | 0 | 0 |
| src/application/ReadCommand.ts | 解析文件路径并请求会话载入 SVG 文档 | 14 | 14 | 0 | 3 | 3 | 0 |
| src/application/RedoCommand.ts | 请求会话恢复最近一次被撤销的编辑 | 15 | 15 | 0 | 2 | 2 | 0 |
| src/application/SaveCommand.ts | 将当前文档保存到指定路径或沿用已有路径 | 14 | 14 | 0 | 4 | 4 | 0 |
| src/application/ScaleCommand.ts | 按给定倍率缩放指定图形的几何数据 | 21 | 22 | +1 | 3 | 3 | 0 |
| src/application/SessionCommandAdapter.ts | 将会话命令适配为统一的命令执行接口 | — | 16 | +16 | — | 2 | +2 |
| src/application/SetCommand.ts | 解析目标、属性名和值并更新图形属性 | 28 | 29 | +1 | 4 | 3 | -1 |
| src/application/ShowCommand.ts | 查询并展示指定图形的属性和父节点 | 19 | 19 | 0 | 3 | 3 | 0 |
| src/application/SvgCodec.ts | 定义 SVG 文本与文档之间的编解码接口及读取警告 | 6 | 6 | 0 | 0 | 0 | 0 |
| src/application/TextPresenter.ts | 将文档树和图形详情格式化为终端文本 | 61 | 64 | +3 | 25 | 27 | +2 |
| src/application/TreeCommand.ts | 展示整个文档或以指定图形为根的子树 | 19 | 21 | +2 | 4 | 4 | 0 |
| src/application/TreeDecorator.ts | 约定树节点的单行附加标签及可选的状态观察接口 | — | 7 | +7 | — | 0 | 0 |
| src/application/TreeDecorators.ts | 遍历文档视图，按注册顺序校验并拼接节点标签 | — | 54 | +54 | — | 17 | +17 |
| src/application/UndoCommand.ts | 请求会话撤销最近一次可回退的编辑 | 15 | 15 | 0 | 2 | 2 | 0 |
| src/application/UngroupCommand.ts | 解散指定分组并将其子节点移回上一层 | 17 | 17 | 0 | 3 | 3 | 0 |
| src/application/defaultCommands.ts | 按帮助顺序注册内置命令并注入运行时端口 | — | 78 | +78 | — | 27 | +27 |
| src/cli/CliShell.ts | 逐行读取命令，调用分发器并输出结果或错误 | 48 | 48 | 0 | 6 | 6 | 0 |
| src/cli/Tokenizer.ts | 切分命令行，处理双引号、转义字符和整行注释 | 41 | 41 | 0 | 20 | 20 | 0 |
| src/domain/BuiltinShapeProvider.ts | 统一内置图形的构造流程、属性赋值和容器校验 | — | 24 | +24 | — | 6 | +6 |
| src/domain/Circle.ts | 表示由圆心和半径确定的圆并支持复制 | 17 | 17 | 0 | 7 | 7 | 0 |
| src/domain/CircleProvider.ts | 声明圆的创建参数并构造圆形对象 | — | 21 | +21 | — | 3 | +3 |
| src/domain/DomainError.ts | 封装领域规则校验失败的错误码和说明 | 6 | 6 | 0 | 1 | 1 | 0 |
| src/domain/Ellipse.ts | 表示由中心和两个轴向半径确定的椭圆并支持复制 | 20 | 20 | 0 | 8 | 8 | 0 |
| src/domain/EllipseProvider.ts | 声明椭圆的创建参数并构造椭圆对象 | — | 21 | +21 | — | 3 | +3 |
| src/domain/GeometricShape.ts | 为几何图形提供共用的属性更新、平移和缩放逻辑 | 29 | 29 | 0 | 8 | 8 | 0 |
| src/domain/Geometry.ts | 校验坐标和尺寸，为平移、缩放及属性更新生成新的几何值 | 63 | 63 | 0 | 20 | 20 | 0 |
| src/domain/Group.ts | 容纳子图形，并将平移、缩放和复制操作应用到子树 | 15 | 15 | 0 | 7 | 7 | 0 |
| src/domain/GroupProvider.ts | 声明分组参数并用子图形构造分组 | — | 15 | +15 | — | 3 | +3 |
| src/domain/Line.ts | 表示由两个端点确定的线段并支持复制 | 20 | 20 | 0 | 8 | 8 | 0 |
| src/domain/LineProvider.ts | 声明线段的创建参数并构造线段对象 | — | 21 | +21 | — | 3 | +3 |
| src/domain/Rect.ts | 表示矩形的位置和宽高并支持复制 | 20 | 20 | 0 | 8 | 8 | 0 |
| src/domain/RectProvider.ts | 声明矩形的创建参数并构造矩形对象 | — | 21 | +21 | — | 3 | +3 |
| src/domain/Shape.ts | 统一图形标识、样式、属性访问、变换和元素转换 | 112 | 112 | 0 | 45 | 45 | 0 |
| src/domain/ShapeDescription.ts | 定义图形标识、类型、几何数据、属性和样式的只读描述 | 14 | 16 | +2 | 0 | 0 | 0 |
| src/domain/ShapeElement.ts | 定义与 XML 库无关的元素名称、属性、文本和子树结构 | 7 | 7 | 0 | 0 | 0 | 0 |
| src/domain/ShapeFactory.ts | 按类型构造图形并提供对应的创建参数说明 | 86 | 76 | -10 | 20 | 23 | +3 |
| src/domain/ShapeKinds.ts | 从图形描述中识别插件使用的逻辑类型 | — | 8 | +8 | — | 2 | +2 |
| src/domain/ShapeProvider.ts | 定义图形类型的参数、创建方式和可选的元素还原接口 | — | 27 | +27 | — | 0 | 0 |
| src/domain/ShapeReadContext.ts | 定义还原图形所需的标识、原始属性、文本和子图形 | — | 12 | +12 | — | 0 | 0 |
| src/domain/ShapeStyle.ts | 定义填充色、描边色和描边宽度等样式字段 | 5 | 5 | 0 | 0 | 0 | 0 |
| src/domain/ShapeTypeDescription.ts | 描述图形类型及其参数顺序、属性映射、值类型和可选性 | 11 | 11 | 0 | 0 | 0 | 0 |
| src/domain/SvgDocument.ts | 管理画布尺寸和图形树，提供查找、增删、分组与排序操作 | 76 | 76 | 0 | 25 | 25 | 0 |
| src/domain/Text.ts | 管理文本图形的位置与文字内容并支持复制 | 34 | 34 | 0 | 12 | 12 | 0 |
| src/domain/TextProvider.ts | 声明文本图形的创建参数并构造文本对象 | — | 20 | +20 | — | 3 | +3 |
| src/domain/TreeNode.ts | 维护父子关系、节点顺序和标识索引，校验树结构变更 | 234 | 243 | +9 | 90 | 94 | +4 |
| src/domain/Validation.ts | 统一校验数值、缩放倍率、文本和节点插入位置 | 47 | 47 | 0 | 19 | 19 | 0 |
| src/domain/defaultShapes.ts | 按固定顺序创建并注册六种内置图形提供器 | — | 20 | +20 | — | 3 | +3 |
| src/host/ContributionManifest.ts | 校验插件声明并比对声明与实际注册的扩展名称 | — | 62 | +62 | — | 26 | +26 |
| src/host/PluginHost.ts | 同步激活插件并校验注册内容，失败时丢弃本次注册 | — | 114 | +114 | — | 42 | +42 |
| src/infrastructure/FileDocumentStore.ts | 读取 UTF-8 文件并通过同目录临时文件原子替换目标 | 28 | 28 | 0 | 7 | 7 | 0 |
| src/infrastructure/XmlElement.ts | 定义 XML 解析过程中暂存元素属性和子节点的数据结构 | 7 | 7 | 0 | 0 | 0 | 0 |
| src/infrastructure/XmlSvgCodec.ts | 解析 SVG 为文档并收集警告，将文档编码为 XML | 139 | 196 | +57 | 70 | 81 | +11 |
| src/infrastructure/legacySvg.ts | 识别可按旧版容器兼容读取的标记 | — | 4 | +4 | — | 2 | +2 |
| src/registry/DuplicateRegistrationError.ts | 报告同一扩展类别中的重名注册错误 | — | 8 | +8 | — | 1 | +1 |
| src/registry/PluginRegistry.ts | 按类别暂存、提交或丢弃插件注册，并查询已注册实现 | — | 106 | +106 | — | 28 | +28 |
| src/registry/Registration.ts | 定义图形、命令、属性和装饰器四类扩展的注册接口 | — | 6 | +6 | — | 0 | 0 |

## 装配处

| 文件 | 职责 | 基准行 | 候选行 | 行数增量 | 基准 CC | 候选 CC | CC 增量 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| src/bootstrap/assembleCodePlugins.ts | 按声明顺序激活代码中配置的插件实例并收集诊断信息 | — | 29 | +29 | — | 4 | +4 |
| src/bootstrap/assembleConfiguredPlugins.ts | 按配置顺序逐个解析、加载并激活插件 | — | 49 | +49 | — | 18 | +18 |
| src/bootstrap/codePlugins.ts | 声明代码模式使用的插件实例和清单 | — | 20 | +20 | — | 0 | 0 |
| src/bootstrap/editor.ts | 构造注册表、校验器、编辑会话及分派器 | — | 100 | +100 | — | 39 | +39 |
| src/bootstrap/main.ts | 组装图形工厂、存储、编解码器和编辑会话，启动命令行 | 18 | 21 | +3 | 2 | 9 | +7 |
| src/bootstrap/readPluginConfig.ts | 读取并校验指定的插件配置，整理模块路径和选项 | — | 62 | +62 | — | 25 | +25 |
| src/bootstrap/resolvePlugin.ts | 定位插件模块入口并读取插件清单中的声明 | — | 106 | +106 | — | 48 | +48 |

## 插件

| 文件 | 职责 | 基准行 | 候选行 | 行数增量 | 基准 CC | 候选 CC | CC 增量 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| plugins/box-type/src/BoxTypeLabel.ts | 为逻辑类型为 box 的树节点追加 (box) 标签 | — | 5 | +5 | — | 2 | +2 |
| plugins/box-type/src/index.ts | 激活插件并注册 box 类型标签装饰器 | — | 11 | +11 | — | 1 | +1 |
| plugins/box/build.mjs | 编译复合图形包并复用宿主领域类 | — | 28 | +28 | — | 11 | +11 |
| plugins/box/src/AttributePorts.ts | 声明 box 属性处理器所需的节点信息与编辑接口 | — | 21 | +21 | — | 0 | 0 |
| plugins/box/src/Box.ts | 维护 box 组合图形，保护必要子节点并保留序列化类型标记 | — | 41 | +41 | — | 9 | +9 |
| plugins/box/src/BoxFillHandler.ts | 将 box 的填充色同步到内部矩形 | — | 13 | +13 | — | 4 | +4 |
| plugins/box/src/BoxLabelHandler.ts | 将 box 的标签值写入内部文本节点 | — | 13 | +13 | — | 4 | +4 |
| plugins/box/src/BoxProvider.ts | 创建或从 SVG 还原带矩形和文本的 box 组合图形 | — | 74 | +74 | — | 16 | +16 |
| plugins/box/src/index.ts | 注册 box 图形提供器及填充色和标签处理器 | — | 18 | +18 | — | 1 | +1 |
| plugins/dir/src/DirCommand.ts | 分组排序并输出目录条目 | — | 52 | +52 | — | 14 | +14 |
| plugins/dir/src/DirCommandProvider.ts | 校验目录命令参数并创建命令 | — | 19 | +19 | — | 3 | +3 |
| plugins/dir/src/DirPlugin.ts | 注册目录命令并解析适配器选项 | — | 37 | +37 | — | 21 | +21 |
| plugins/dir/src/DirPorts.ts | 定义目录端口和目录项投影 | — | 38 | +38 | — | 0 | 0 |
| plugins/dir/src/NodeDirectoryAdapter.ts | 用 Node 文件系统接口实现目录读取 | — | 33 | +33 | — | 11 | +11 |
| plugins/dir/src/index.ts | 导出目录插件默认实例 | — | 20 | +20 | — | 0 | 0 |
| plugins/modified-star/src/ModifiedStar.ts | 比对当前文档与基线，为变化节点及其祖先添加星号 | — | 58 | +58 | — | 21 | +21 |
| plugins/modified-star/src/index.ts | 激活插件并注册修改状态星号装饰器 | — | 11 | +11 | — | 1 | +1 |
| plugins/stats/src/StatsCommand.ts | 按深度优先首次出现顺序统计叶节点和容器 | — | 37 | +37 | — | 14 | +14 |
| plugins/stats/src/StatsCommandProvider.ts | 校验统计命令参数并创建命令 | — | 17 | +17 | — | 2 | +2 |
| plugins/stats/src/StatsPlugin.ts | 注册统计命令提供者 | — | 9 | +9 | — | 1 | +1 |
| plugins/stats/src/StatsPorts.ts | 定义统计所需的只读节点与命令端口 | — | 33 | +33 | — | 0 | 0 |
| plugins/stats/src/index.ts | 导出统计插件默认实例 | — | 17 | +17 | — | 0 | 0 |

## VS Code 扩展

| 文件 | 职责 | 基准行 | 候选行 | 行数增量 | 基准 CC | 候选 CC | CC 增量 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| extensions/svg-outline/src/SvgDocumentSymbolProvider.ts | 解析编辑中的 SVG，构建大纲层级并计算源码定位范围 | — | 62 | +62 | — | 21 | +21 |
| extensions/svg-outline/src/SvgFileDecorationProvider.ts | 识别本地 SVG 文件并提供资源管理器标记 | — | 23 | +23 | — | 5 | +5 |
| extensions/svg-outline/src/extension.ts | 注册文件标记和大纲提供器，交由 VS Code 管理其生命周期 | — | 13 | +13 | — | 1 | +1 |

## 未分类

| 文件 | 职责 | 基准行 | 候选行 | 行数增量 | 基准 CC | 候选 CC | CC 增量 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| tools/replay/ByteDiff.mjs | 报告原始数据的首个差异字节 | — | 74 | +74 | — | 17 | +17 |
| tools/replay/SessionComparator.mjs | 隔离运行两个进程并比较输出和状态 | — | 227 | +227 | — | 72 | +72 |
| tools/replay/compare.mjs | 解析回放参数并生成比对报告 | — | 170 | +170 | — | 45 | +45 |

## 排除项

依次应用固定排除规则，每个条目只归入首个匹配项。下表仅列出命中的规则。

| 原因 | 基准条目 | 候选条目 |
| --- | ---: | ---: |
| 工具配置 | 1 | 1 |
| 指标脚本及报告 | 0 | 13 |
| 测试和样例数据 | 22 | 84 |
| 非 TypeScript 或 JavaScript 文件 | 29 | 91 |
| 合计 | 52 | 189 |
