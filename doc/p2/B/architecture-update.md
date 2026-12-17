# 联调后更新 CLI 架构图

集成图见[Phase 2 依赖关系](../A/phase2.puml)。以下为 B 原交接的制图步骤。

由 A 使用与[指标复算](../../../docs/metrics/README.md)一致的集成提交画图。保留 `final` 的[基线图源](phase1-architecture.puml)和[预览](phase1-architecture.png)。下文的 D08 仅演示如何核对依赖，尚未集成其他分支。

## 1. 确定版本和模块

在仓库根目录的同一个 PowerShell 会话中运行。正式复核时将 `$ref` 换成已联调的提交号。命令读取 Git 对象，未提交的代码不计入图中。

```powershell
$ref = 'e317921768ca439d7589292f96eeafdd4a77c26b'
$base = git rev-parse --verify 'refs/tags/final^{commit}'
$sha = git rev-parse --verify "$ref^{commit}"
if ($base -ne '9a797701ca09756ccd634caa7d82cc9ce0ca34cd' -or !$sha) { throw '请核对基线和候选' }
$base
$sha
git ls-tree --name-only $sha
git ls-tree -r --name-only $sha -- src plugins |
  Where-Object { $_ -match '^(src/|plugins/[^/]+/src/)' } |
  ForEach-Object { ($_ -split '/')[0..1] -join '/' } | Sort-Object -Unique
git diff --name-status $base $sha -- src plugins package.json tsconfig.json
```

按 `src` 一级目录和各插件包划分模块。检查顶层目录与指标清单，若生产源码另有入口，同步扩展上面的路径和下方 `$paths`。排除测试、依赖、构建产物、指标工具及独立运行的 VS Code 扩展。

## 2. 从源码确认依赖

```powershell
$paths = 'src', ':(glob)plugins/*/src/**'
git grep -nE '(^|[^[:alnum:]_])(import|from|require)([^[:alnum:]_]|$)' $sha -- $paths
git grep -nE 'assemble|readPluginConfig|\.activate\(|\.register\(|\.commit\(|\.discard\(' $sha -- $paths
git show "${sha}:src/bootstrap/main.ts"
git ls-tree -r --name-only $sha | Where-Object { $_ -like '*.json' -and $_ -notlike '*-lock.json' }
```

搜索结果只用于定位。用 `git show "${sha}:src/cli/CliShell.ts"` 这样的命令查看完整文件，补查跨行导入、转导出、路径别名及包入口。为每条边在图源注释中留一处文件和行号。

| 核对内容 | 画图规则 |
| --- | --- |
| 静态导入 | 箭头从导入方指向被导入方。按候选的 TypeScript 配置区分类型与值，核实 NodeNext 下的 `.js` 路径对应的源码。忽略模块内部边，同向去重。仅类型导入用 `..>`，存在运行时导入用 `-->`。 |
| 构造注入 | 从入口追到实际创建、传参和调用点。用注释说明注入对象与回调，保留静态导入方向。例如 CLI 只按类型导入分派器，也能调用注入实例的 `execute`。 |
| 插件边界 | 沿命令、图形、属性和树装饰器各查一次注册与消费。核对插件使用的公开接口、内核和加载器有无直接依赖具体插件。发现越界时标出真实路径并反馈。 |
| 运行时装配 | 分别追踪代码提供的实例和配置指定的模块。核对配置文件所在目录、启用项、顺序、选项、动态加载、清单与实际注册名、激活成功提交及失败回滚。把实测启动命令和配置路径写在图旁，动态调用单独标注，避免误画成静态导入。 |

**D08 例子**　`plugins/box/src/Box.ts` 按值导入 `Group`，按类型导入 `Shape`，合并为一条从 `plugins/box` 指向 `src/domain` 的实线。`plugins/box/src/index.ts` 定义了三个注册项，但 `main.ts` 以无参 `new ShapeFactory()` 使用六个默认提供器，未加载 box。仅凭插件目录或测试通过，不能画出启动时启用 box 的调用链。

## 3. 渲染并挂接总文档

建议 A 新建 `doc/p2/A/phase2-architecture.puml`，沿用基线的配色、图例和 `!pragma layout smetana`。在注释中写入完整 `$sha`，图注显示短提交号。逐项核对组件职责和连线，删去已失效的旧说明。

```powershell
$jar = Read-Host '输入本机 plantuml.jar 的完整路径'
$diagram = 'doc/p2/A/phase2-architecture.puml'
java -jar $jar -charset UTF-8 -checkonly $diagram
if ($LASTEXITCODE -ne 0) { throw '请先修正 PlantUML 源文件' }
java -jar $jar -charset UTF-8 -tpng $diagram
if ($LASTEXITCODE -ne 0) { throw '架构图渲染失败' }
```

打开同目录 PNG，检查中文、方向和图例。在 `doc/README.md` 的架构对比小节并列引用 `p2/B/phase1-architecture` 与 `p2/A/phase2-architecture` 的 `.png` 和 `.puml`，说明哪些固定依赖发生了变化。预览总文档，确认两幅图和两个源文件链接都能打开。若候选源码或装配配置再变，重新核对同一版本的图和指标。
