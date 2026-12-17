# Phase 2 开发基线

## 先确认起点

A01 交付协作规则和行为约定。**A01 合入后，组长核实 PR #1 的实际合并结果与远端 `develop`，向 A–E 公布该合并结果的完整 40 位提交 SHA。团队起点必须与这个值完全一致。** 此前不要用下表中的旧基线或 A01 的 PR head 分发任务。F 原计划从 dsh-plugin 独立开始，实际交付见 [dsh-multimodel-supervisor](https://github.com/pdker1/dsh-multimodel-supervisor)。本节保留 A01 的历史约定。

| A00 核实的历史来源 | Git 对象 ID |
|---|---|
| [只读个人源](https://github.com/arcflute/svg-editor-cli) 的 `main` | `9a797701ca09756ccd634caa7d82cc9ce0ca34cd` |
| 原附注标签 `refs/tags/final` | `4181ae0f487f7a4d9e4937b5fdf1d1ada356d9de` |
| `refs/tags/final^{commit}` | `9a797701ca09756ccd634caa7d82cc9ce0ca34cd` |
| 小组库初始 `main`、`develop` 和 A01 父基线 | `9a797701ca09756ccd634caa7d82cc9ce0ca34cd` |

源历史共 12 个提交，`final` 快照 110 个文件。原始标签对象、作者、提交时间与历史保持不变。新工作遵守[仓库规则](../../AGENTS.md)。

## 从公布的 SHA 开工

先确认自己在小组库有推送权限。以下示例在新目录中使用，运行前把 `BASE` 换成公布的值、`BRANCH` 换成本人的分支名。已有工作副本先检查远端、工作树及已有分支，避免重复创建或覆盖。

```sh
(
  set -e
  BASE='<组长公布的完整提交 SHA>'
  BRANCH='p2/C/01-command'
  printf '%s\n' "$BASE" | grep -Eq '^[0-9a-f]{40}$'
  git clone --branch develop https://github.com/arcflute/svg-editor-phase2.git
  cd svg-editor-phase2
  git remote -v
  git remote get-url --push --all origin
  test "$(git rev-parse refs/tags/final)" = '4181ae0f487f7a4d9e4937b5fdf1d1ada356d9de'
  test "$(git rev-parse "$BASE"'^{commit}')" = "$BASE"
  test "$BASE" != "$(git rev-parse 'refs/tags/final^{commit}')"
  git merge-base --is-ancestor 'refs/tags/final^{commit}' "$BASE"
  git merge-base --is-ancestor "$BASE" origin/develop
  git rev-list --first-parent origin/develop | grep -Fx "$BASE" >/dev/null
  git switch --no-track -c "$BRANCH" "$BASE"
  git rev-parse HEAD
)
```

普通合并会使 PR head 和分支内的中间提交也成为 `develop` 的祖先。`--first-parent` 只沿第一父提交链回溯，排除这些仅经侧分支可达的提交。`develop` 后续前进时，原合并提交仍可通过检查。第一父链上还会有其他提交，祖先关系和第一父链都不能单独证明某个 SHA 就是指定起点。

请逐位核对 `git rev-parse HEAD` 输出与组长公布的 A01 实际合并 SHA。即使 `develop` 前进，也不要用它的最新值替换公布值。命令块在子 shell 中运行，成功后用 `cd svg-editor-phase2` 进入工作副本。若不匹配或任一检查失败，先核查原因，不移动标签或共享分支。

## B–E 并行开工

公布起点后，按各自 v4 任务包执行 B01、C01、D01、E01，无需等待 A02–A06。下表是独立验证的例子，首项范围以本人任务包为准。

| 角色 | 现在可以用什么验证 | 哪些工作留给联调 |
|---|---|---|
| B | 在独立扩展目录用小型 SVG 样例验证文件标记或大纲，用实际扩展宿主验证 UI | CLI 插件加载不参与扩展启动，截图和指标分别交付 |
| C | 给命令分派注入测试命令和最小命令目录，验证解析、帮助、未知命令及默认行为 | A 注入真实注册表，C 交默认命令注册函数和回放入口 |
| D | 给工厂注入测试提供者，验证参数描述、构造、缺失类型与默认类型兼容 | A 统一装配，box 专用属性逻辑可先用假编辑端口验证 |
| E | 用假处理器测试无匹配回退、单匹配、多匹配冲突和部分写入后失败回滚 | 后续与 D 的 box 核对内部节点效果，再由 A 注入真实插件 |

公共声明缺失时，在本人负责的内核端口或测试内声明最小结构，通过依赖注入使用测试替身。不要导入尚不存在的文件、复制生产内核或改写组合根。交接注明替身覆盖范围、签名差异、真实依赖和需要 A 接入的函数。各人只验本轮负责的行为。

## 复现默认 CLI

使用 Node.js `>=22.15.0 <23`、npm `>=10` 和仓库锁文件。在工作副本根目录安装本机依赖，不跨平台复制 `node_modules`。

```sh
node --version
npm --version
node -p 'process.platform + " " + process.arch'
npm ci
npm run typecheck
npm test
npm run build
printf '%s\n' init 'create rect r1 10 20 100 50 red' tree undo tree redo tree | node dist/bootstrap/main.js
```

三次树输出应依次出现矩形、仅有画布、恢复同一矩形。错误流应为空，进程正常退出。开发入口为 `npm run cli`。根构建只编译 `src`，Vitest 默认查找 `tests/**/*.test.ts`，独立扩展和插件须交自己的验证命令。

## 从现有实现到四个扩展点

以下为 v4 的最小协作约定，描述后续交付的行为。A01 不新增运行时 API。已有组合根为 `src/bootstrap/main.ts`，A 统一维护最终公共类型、导出路径、构造注入、宿主和默认能力装配。内核定义接口或抽象类，继续复用现有领域行为。

| 扩展点 | 交付人和现有入口 | 行为约定 |
|---|---|---|
| `Command` | C，`CommandDispatcher.execute`、`Command.execute` | 命令名、参数规则和帮助来自同一注册来源。C 交默认命令注册函数。查询不改变历史，`stats` 通过 `root()` 读取只读 `NodeInfo`，`dir` 通过适配器读取进程当前目录，不要求文档。 |
| `ShapeProvider` | D，`ShapeFactory.create/describe`、`XmlSvgCodec.decode` | D 交默认图形注册函数、参数描述、创建和读回规则、逻辑类型映射。创建与导入共用提供者，未启用 box 时标记组按普通 g 读回。 |
| `AttributeHandler` | E，`SetCommand.apply`、`EditorSession.executeEdit` | 先只读匹配，再按下述组内约定处理。E 负责将匹配、冲突拒绝和失败回滚写入后续 ADR，并用测试验证。 |
| `TreeDecorator` | E，`TreeCommand.execute`、`TextPresenter.tree` | 按约定顺序为每行追加标签，顺序、dirty 语义和祖先传播写入 ADR。标签状态封装在实例中，修改标记还要观察内容和保存点。禁用后 `tree` 原始输出逐字节不变。 |

### 数据与事务

对一次 `set`，先完成只读匹配，再决定是否写入。组内约定如下。

| 匹配结果 | 处理方式 |
|---|---|
| 零命中 | 沿用 Phase 1 属性白名单和原有错误规则。 |
| 单命中 | 只调用该处理器的 `apply`，在本次候选文档内完成编辑。 |
| 多命中 | 在任何修改发生前拒绝本次操作，不调用任何 `apply`，不走默认处理。 |

处理器执行失败时，报告错误并丢弃整个候选文档，完整回滚已发生的局部写入。活动文档和 undo、redo 两栈保持不变，不回退到默认处理。

- `NodeInfo` 为只读投影。`id` 是字符串，根为 `null`。`kind` 区分逻辑类型（含 `g` 与 `box`），`displayKind` 用于显示。布尔值 `container` 明示容器身份，空组也是容器。`children` 保持原序，只读递归。根画布不计入容器数。
- `handles(target, attr)` 对只读 `NodeInfo` 做布尔判断，属性名和传入值均为字符串。`apply(edit, target, attr, value)` 通过 `EditPort` 操作本次候选。`find(id)` 返回节点投影或 `undefined`，`setAllowed(id, attr, value)` 只在同一候选内按白名单写入。拒绝缺失目标和非法值，禁止重新调用顶层 set 或单独提交历史。一次成功 set 只生成一个 undo 单元，redo 整体恢复。
- D 在 box 包内提供专用处理器。对逻辑 box 的 `fill` 写 `<id>-rect` 的 `fill`，对 `label` 写 `<id>-label` 的 `text`。E 维护通用事务，内核不为 label 扩充白名单。子节点缺失或写入出错时禁止回退重试。

### 插件入口与名称

每个包声明可加载入口，默认导出带 `activate(ctx, options)` 的实例。调用 `ctx.register(category, name, implementation)` 注册对应类别的类实例。`package.json` 的 `contributes` 按类别列出名称，缺省类别视为空集。

| 包目录 | 类别与注册名 |
|---|---|
| `plugins/stats` | `commands` → `stats` |
| `plugins/dir` | `commands` → `dir` |
| `plugins/box` | `shapes` → `box`，`attributes` → `box-fill`、`box-label` |
| `plugins/modified-star` | `decorators` → `modified-star` |
| `plugins/box-type` | `decorators` → `box-type-label` |

代码和配置两种装配共用激活、运行时校验和提交路径，顺序和选项相同。配置相对路径以配置文件所在目录为准，禁用项完全跳过。激活期间只暂存，待激活完成后逐类核对名称集合并一次提交，同类重名、清单不符或激活失败时丢弃当前插件的全部注册。先前插件保持有效，继续后续加载。激活结束后上下文不可再写。

可用仅记录注册调用的假 ctx 做独立测试。跨角色示例为根下依次放 g 和 rect，g 内放 box，box 内放 rect 和 text。统计应为 `rect: 2  text: 1  (total 3, containers 2)`。修改 label 后内部文字改变，一次 undo 恢复。禁用类型标签不应影响编辑。

## 保留独立接入证明

先集成通用扩展点和默认能力。禁用可选插件，对照 `final` 验证原 19 条命令、`rect/circle/ellipse/line/text/g` 六图形及输出。保留各插件独立开发分支链、原作者、历史与来源 PR，待 A 协调接入。

每个插件选同一个尚无该插件的父提交 P，分别保留代码与配置两条演示分支。两侧插件文件相同，代码侧仅另改一个组合根，配置侧仅另改配置，内核、加载器和既有插件零变化。必要测试、文档和依赖元数据逐项解释。记录 P、两端实际接入提交 C、来源 PR 及分支，将变量 `C` 设为对应接入提交，分别检查 `git diff --name-status "$C"'^' "$C"`，不能用后续交接提交代替 C。对同一输入和工作目录固定插件、顺序与选项，比较退出码及 stdout、stderr 原始字节。保留证据，主线只收一次插件实现。
