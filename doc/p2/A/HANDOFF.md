# A 组长交接

**当前状态**　A01-R1 已完成四项修订和本地复验。组长已反馈 CLI 验收通过，待 ChatGPT 最终审核。详见文末 A01-R1 记录。

## A 接管后的 E01 同步边界修复（2026-12-17，本地待复核）

此条独立于 A01 历史记录。修复从 E01 的已提交版本分出，只补记 A 的实测，保留 E 的提交与交接。尚未向 GitHub 写入，组长本人验收和 ChatGPT 独立复核均待确认。

- 来源为 [#3](https://github.com/arcflute/svg-editor-phase2/pull/3) 的 `p2/E/01-attribute-handler`，原 head 为 `e588a5ae017b112eef0dc7446a06aceb3478fd91`。A 的本地分支为 `p2/A/fix-e01-sync`，实现与测试提交为 `3d04dc386df25af69c6ad94e5836782afa406d4d`。本分支不引入其他角色后续提交。
- 集成对照点为 [#20](https://github.com/arcflute/svg-editor-phase2/pull/20) 已于北京时间 2026-12-15 23:36:27 合入的 `704d519f6c2793fc790ad96afd1468b1f9528796`。双亲依次为 `2f0c12f739fc3faa7a0a65bafd0d444b6073459d` 和 `9e545b02e00fa4e3e26d5e8e1b56f06040f89679`，tree 为 `3c4c67187208f4aeb59fa094cfcbeb0209ee3cc9`，与 R1 一致。组长先前反馈 A06-R1 严格测试 15/15，ChatGPT 先前独立复审核对 Node 22.15.0 和 22.24.0 全量各 471/471。这些结果仅对应 A06。
- 缺陷与取舍。旧版只看对象的 `then`，遮蔽该属性后，原生 Promise 可通过 `apply` 并提交候选。参考 A03-R1 宿主及 C 的命令分派，在 `src/application/AttributeHandlers.ts` 的两个调用点共用的检查中先用 `node:util/types` 的 `isPromise`，用原型方法观察成功与失败并丢弃两个结果，避免再次读取兑现值。对象或函数形式的其他 thenable 只判断并拒绝，不调用其 `then`。不依赖宿主，不改事务或回退规则。处理器自身脱离返回值的异步副作用、恶意篡改原生 Promise 构造器或代理封装不在此保证内。
- Codex 在 macOS arm64、Node 22.24.0、npm 10.9.9 上实测。原 #3 自带 22 文件 404/404。新增 `tests/p2/A/AttributeHandlerSync.test.ts` 先在原实现运行，9 项中 6 项失败。构建产物的严格子进程原版 4/10，遮蔽的成功和失败均误提交为蓝色、undo 2、redo 0。遮蔽拒绝时 `handles` 与 `apply` 子进程都退出 1。
- 修复后执行 `npm run typecheck`、`NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/p2/A/AttributeHandlerSync.test.ts --reporter=verbose`、`NODE_OPTIONS=--unhandled-rejections=strict npm test`、`npm run build` 均退出 0，分别为 9/9 和 23 文件 413/413。构建后严格子进程 10/10，全部退出 0、stderr 为空。同步成功为蓝色、2、0。异步报 `attribute handlers must be synchronous` 并保持红色、1、1，下一事件循环端口关闭，redo 和后续编辑可用，兑现值二次读取及自定义 then 调用均为 0。
- 另在独立本地候选上验证。首批 13 项不含 E，tree 为 `d183b85ae253d31a3251a6f7cfbcee7b247ed6bc`。在该候选上试合上述修复实现、#4、#6、#7，逐步严格执行 A 新测试和 E 测试，依次为 20/20、24/24、36/36、51/51。组合全量 37 文件 551/551，类型检查、构建、10 个严格子进程及与 final 的三组 CLI 字节对照均通过。未触及 #8、#9。
- 后续由组长决定是否以专门修复 PR 先更新 #3 来源分支，复审新 head 后再处理 #3。不得先把旧缺陷并入 develop。无远端修复 PR 或正式修复合并时间可填。

### E01-R1 · 在检查返回值前关闭同步编辑端口（2026-12-17）

ChatGPT 对上版提出修订。已核实本地 `p2/A/fix-e01-sync` 的送审点 `22a47236611256f2317c51164bd1fe07409bae36` 尚未包含本次改动。A 追加实现和测试 `9b0717c1ee87c405575340f3a2ce7649cd051305`，交接前 tree 为 `5734f0a18d767b7e9bb83a6697ded831bde60d49`。原 #3 未改动。

- 第一轮自审对照 `EditPort` 的生命周期。旧代码在 `apply` 返回后仍允许返回值的 getter 使用端口。对象或函数返回值都能让命令回显蓝色，实际与 redo 却为绿色。独立检查还发现 Proxy 的 `has` 陷阱和原生 Promise 的构造器 getter 可在检查过程中继续写入。
- Codex 在 macOS arm64、Node 22.24.0、npm 10.9.9 上重新构建送审版，`verify-port.mjs` 0/6。先仅添加 `tests/p2/A/AttributeHandlerSync.test.ts` 的三例，原 9 项通过，新 3 项失败。两项命令均退出 1。采纳审核补丁，在 `src/application/AttributeHandlers.ts` 中 `apply` 正常返回后立即撤销端口，保留 `finally` 应对直接抛错，保留原有 Promise 检查。
- 执行 `npm run typecheck`、`NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/p2/A/AttributeHandlerSync.test.ts --reporter=verbose`、严格全量及 `npm run build` 通过，专项 12/12，23 文件 416/416。端口 6/6，回调 14/14，严格子进程 10/10，额外边界由 1/3 到 3/3。捕获过期访问后回显、文档、redo 均为蓝色，未捕获时拒绝编辑，原红色和旧 redo 保留。
- 第二轮自审在隔离检出上把实现试合到原 #3。只读核实 develop 为 `704d519f6c2793fc790ad96afd1468b1f9528796`，与固定快照相同。PR 接口显示的旧 base 字段未用于取代分支实际引用。加修订后 E01 的根项目 494/494。旧 13 项树仅作离线对照，依次加入更新的 #3、#4、#6、#7，严格专项 23、27、39、54 项均通过，最终 554/554，交接前组合 tree 为 `27789ff091418a955d0d0ef939c862905fcbd5f4`。额外检查 #4 首错保留、失败零通知及旧 redo，`E01+E02+E04` 子进程退出 0。三组 CLI 字节与 final 一致。
- 另在首批 11 项加修订后的 #14 和 #15 的独立副本中试合更新的 E01，537/537。各组互不相加。本次只收紧同步端口，未提供进程隔离，未修订或验收 #6、#7 自身的异步问题。首批正式范围仍截止 #12。交接后的新 head 待组长本人验收和 ChatGPT 独立复审。远端无本次修订、PR 或合并时间，须另获授权后再更新并复核 #3 来源。

## A01 初次提交时的记录

**当前状态**　A01 已提交 [PR #1](https://github.com/arcflute/svg-editor-phase2/pull/1)，本地回归和两轮自审完成，待组长人工复现与独立审核。下一步由组长决定是否合入，合入后核验并公布统一起点。尚未开始 A02。

## A01 统一 Phase 2 开发基线与协作规则

| 项目 | 记录 |
|---|---|
| 成员与分支 | arcflute（A），`p2/A/01-baseline` → `develop` |
| 父基线 | `9a797701ca09756ccd634caa7d82cc9ce0ca34cd` |
| 实现提交 | `8871c76a8338bbb29d03d041404e7416c9412cf5` |
| 依赖及顺序 | A00 已完成，无依赖 PR。B–E 待本 PR 合入、组长核实并公布 SHA 后从同一起点并行开发。F 独立。 |
| 上一 PR 与最早允许时间 | 已分页核对本人在两个项目仓库的全部状态，均无历史 PR，首次可直接创建。 |
| 本次 PR 与北京时间 | [#1](https://github.com/arcflute/svg-editor-phase2/pull/1) · 2026-12-14 20:23:49（UTC+8），GitHub `created_at` 为 `2026-12-14T12:23:49Z` |
| 下次最早北京时间 | 2026-12-14 20:43:49（UTC+8），新建前仍须复查本人跨两库最新记录。 |
| 首次远端回读 | `develop` ← `p2/A/01-baseline`，创建时 head 为 `3437f9c0adc5721655194c0723eed612165369f8`，仅下述 3 份文档，未返回 GitHub 检查项。此后仅回填本交接。 |

### 范围与验收

- [AGENTS.md](../../../AGENTS.md) 切换到 Phase 2，撤销旧授权，明确角色、兼容要求、单功能 PR、两库计时、依赖分支及逐次交接。
- [BASELINE.md](../BASELINE.md) 记录来源、原标签与分支方法。核对 `final` 原对象为 `4181ae0f487f7a4d9e4937b5fdf1d1ada356d9de`，解析提交与父基线相同，位于 `origin/develop` 历史内。
- `doc/p2/A/HANDOFF.md` 记录本轮实测与审核状态。未变更业务代码、测试、锁文件、原题或构建配置。

本轮只约定行为，无新增可调用接口。示例为 D 的 box 处理器通过 E 提供的候选编辑端口，将 `set n1 label "开始"` 转为对 `n1-label` 的 text 写入，一次 undo 整体恢复。这是后续协作场景，未作为本次 CLI 已实现能力。A 后续统一接入四个端口，在 `src/bootstrap/main.ts` 装配。当前无需成员改动启动文件。

### Codex 本地实测（2026-12-14）

macOS 26.6，`darwin arm64`。官方 Node.js v22.24.0 压缩包的 SHA-256 校验通过，npm 10.9.9。干净父基线上依次执行以下检查。

| 命令 | 退出码 | 观察 |
|---|---:|---|
| `npm ci` | 0 | 安装 44 个包，锁文件未变。npm 提示审计端点将退役。 |
| `npm run typecheck` | 0 | TypeScript 无诊断 |
| `npm test` | 0 | Vitest 5.0.5，21 个文件、393 项通过，0 项失败 |
| `npm run build` | 0 | 生成 `dist/bootstrap/main.js` |
| `node dist/bootstrap/main.js` | 0 | 三次树依次包含 r1、无子节点、恢复同一 r1，stderr 为空 |

复现时在项目根目录完成上述构建，再执行以下命令。

```sh
printf '%s\n' init 'create rect r1 10 20 100 50 red' tree undo tree redo tree | node dist/bootstrap/main.js
```

本地用 `spawnSync` 传入同样的 UTF-8、LF 输入及 EOF，分开捕获 stdout 和 stderr 的原始 Buffer。以提示符和画布标题划分三段树内容，逐字节断言两次矩形行一致且中间为空，避免把撤销摘要中的 r1 误判为树节点。实现提交后复跑冒烟结果一致。本次运行真实 CLI，没有替身，没有执行后续插件联调。

### 两轮自审与人工待核

1. 对照两期题面、v4 和原分派、工厂、会话代码，发现旧阶段推送授权及固定映射限制已过期。采纳分开记录历史事实与新职责的建议，保留只读来源、默认 19 命令与六图形、失败原子性。明确可按职责增补小组交付文档。
2. 从 B–E 视角检查，单写祖先关系会让旧 final 也满足条件，单列宿主职责还可能让成员等待公共声明。补充完整 SHA 和旧基线检查，在 zsh 与 sh 中验证旧起点被拒绝。列出各角色可独立运行的用例、最小结构与替身边界。实际开工 SHA 只能在合入后核实。

组长本人尚未确认。请复现上面的会话，观察三次 tree 和错误流，核查 AI 建议、角色边界和基线方法。实际审核意见和修改按原 PR 续记。未合入的 head 不可作为全组起点。

## A01-R1 审核修订（2026-12-14）

沿用 [PR #1](https://github.com/arcflute/svg-editor-phase2/pull/1) 和 `p2/A/01-baseline` → `develop`。上轮审核 head 为 `97eb420ddb71f821b67df2cfd95a94823a0f8761`。本轮仅修订原三份文档，不新建 PR，不重置计时。

### ChatGPT 独立审核与修订依据

组长转达的审核结论为主体通过，提出以下四项修订。

1. 原祖先检查会接受普通合并的侧分支提交。保留原校验，增加 `origin/develop` 第一父链检查，要求起点与组长公布的 A01 实际合并结果完整 SHA 一致。
2. 交接路径按仓库区分。A–E 用 `doc/p2/<角色>/HANDOFF.md`，F 在独立仓库用 `docs/HANDOFF.md`。
3. 按 v4 的候选文档事务边界和组长确认的冲突策略，零命中沿用原白名单，单命中在候选内编辑，多命中在写入前拒绝，执行失败完整回滚且不回退。E 后续用 ADR 和测试落实。本轮只约定行为。
4. A 逐轮交叉审核，B–F 在已有授权内完成本项、测试、交接并核实 PR 创建成功后可继续，不必等待合并。单功能 PR、20 分钟间隔及依赖分支规则保持有效。

### 组长本人验收

组长反馈已亲自运行 A01 最小 CLI 用例，三次 `tree` 依次看到矩形、撤销后矩形消失、重做后矩形恢复，进程退出码为 0。此项更新上轮人工复现的待确认状态。

### Codex 自动复验

- 在独立临时仓库模拟双亲合并，提取基线文档的开工命令，仅替换克隆地址和待测 SHA。旧版在 sh、zsh 中均误放行 PR head 和中间实现提交。
- 修订版在 sh、zsh 各通过 7 项，共 14/14。正确合并提交在合入时及 develop 前进后均能建分支，HEAD 与指定值一致。旧 final、未合并分支、不完整 SHA、合并前 PR head 和中间实现提交均退出 1，未建个人分支。
- 额外对照中，后续主线提交本身也能通过第一父链检查。因此仍须逐位比对组长公布值。未在真实仓库修改共享分支或标签。
- `git diff --check`、`npm run typecheck`、`npm test`、`npm run build` 均退出 0。Vitest 21 个文件、393 项通过，0 项失败。另用构建后的真实 CLI 复验三次树输出，字节断言通过，stderr 为空，退出 0。

待 ChatGPT 最终审核。合入及公布基线由组长另行决定。
