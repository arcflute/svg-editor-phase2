# A 组长交接

**集成交接**　A07–A10 已完成本地联合验收，发布待组长确认。见[集成报告](INTEGRATION.md)。下文的分支和审核状态保留当时记录。

## 原阶段记录

**当前状态**　A06-R1 已修复 ESM 具名导出 `then` 引发的加载中断，沿用 [PR #20](https://github.com/arcflute/svg-editor-phase2/pull/20) → `develop`。本地回归通过。A06 组长本人验收、ChatGPT 对 R1 的独立复审均待确认。未合并，未开始 A07。

## A06 初次提交时的记录

**当前状态**　A06 按配置加载插件、失败分类、两轮自审和本地回归已完成，[PR #20](https://github.com/arcflute/svg-editor-phase2/pull/20) 已创建，目标为 `develop`。组长本人验收与 ChatGPT 独立审核均待确认。未合并，未开始 A07。

## A05 提交时的记录

**当前状态**　A05 配置读取、校验与回退验证已完成，两轮自审及回归通过。[PR #13](https://github.com/arcflute/svg-editor-phase2/pull/13) 已创建，目标为 `develop`。组长本人验收和 ChatGPT 独立审核均待确认。未合并，未开始 A06。

## A04 提交时的记录

**当前状态**　A04 代码装配入口、测试和两轮自审已完成，[PR #10](https://github.com/arcflute/svg-editor-phase2/pull/10) 已创建，目标为 `develop`。组长本人验收与 ChatGPT 独立审核均待确认。未合并，未开始 A05。

## A03-R1 提交时的记录

**当前状态**　A03-R1 已修复宿主观察 Promise 时引入的未处理拒绝，本机复现及回归通过。沿用 [PR #5](https://github.com/arcflute/svg-editor-phase2/pull/5)，组长本人验收和 ChatGPT 对修订后 head 的独立复审均待确认。未合并，未开始 A04。

## A03 初次提交时的记录

**当前状态**　A03 共享插件激活与清单校验已实现，独立测试、回归及两轮自审完成。[PR #5](https://github.com/arcflute/svg-editor-phase2/pull/5) 已创建，目标为 `develop`。A03 本人验收及 ChatGPT 独立审核待确认，未开始 A04。

## A02 提交时的记录

**当前状态**　A02 公共注册表与四类暂存已实现，独立测试、全量回归和两轮自审通过。[PR #2](https://github.com/arcflute/svg-editor-phase2/pull/2) 已创建，目标为 `develop`。A02 待组长本人确认和 ChatGPT 独立审核，未开始 A03。

## A01-R1 提交时的记录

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

## A 接管第二轮 · D03 XML 兼容性（2026-12-17，本地待复核）

本条是独立修复记录。保留 A01 旧交接和 D 的全部记录。本轮未写入 GitHub，未批准、改目标或合并 PR，未进入 A07。组长本人验收、ChatGPT 对本次补丁的独立审核均待确认。

- 来源为 [#14](https://github.com/arcflute/svg-editor-phase2/pull/14) 的 `p2/D/03-xml-readback`，head `839b9ca5ef23af1a81555004f86f26a390fea44c`。A 本地分支 `p2/A/fix-d03-xml-compat` 的实现和测试提交为 `47a38c67e4795641d867c8ddb41fc9cf7083f962`。该分支不含 E01、#15 或其他待合成员分支。
- 首批限 #21、#22、#23、#24、#31、#32、#33、#25、#26、#11、#12。自 A06 `704d519f6c2793fc790ad96afd1468b1f9528796` 独立重演，累计 tree `d8bb9d3d1f9d48dfec2a13bd305066d983a4e7b6` 与保留副本一致。新版只读预检退出 0，无可见 CI。纯候选根 492/492（含严格复测 43），扩展 31/31，指标 19/19，XML 11/11。此前的 13 项方案已撤回。
- 原因与反例。原 #14 把未知容器标记一律降级，且将原有未知 g 拒绝用例改为 rect。原自带 406/406，独立 XML 对照仅 7/11。真实会话先读入已有文件并建立 1 次 undo 与 1 次 redo。读取带未知标记的文件后，旧实现替换了活动文档、默认路径及历史，继续无参数保存会抹掉原文件标记。初加测试 4 项失败，最终测试单独覆盖到原实现时 77 项中 8 项失败。
- 文件与接口。`src/infrastructure/XmlSvgCodec.ts` 保留单参数构造，第二参数可注入可信同步规则 `(elementName, dataKind) => boolean`，替换默认规则。`src/infrastructure/legacySvg.ts` 仅声明旧文件格式 `g` 与 `box` 的精确组合。只有普通容器、单行非空标记且规则明确返回 true 才能降级。已注册的专用读取器先处理，失败向上传播。其他标记报 `unsupported data-kind`，解码失败发生在会话提交之前。未调整领域、加载器或分派器，未引入插件。
- 保留普通 g、旧 box 警告及子树。拒绝空白、跨行标记及错误叶子标记。降级警告中的 ID 换行仅在展示时替换为空格，文档 ID 原样保留。首版过早拒绝标记会遮蔽负宽度、未知子节点等原诊断。扩展反例后将降级判定放在普通形状验证之后，保持原错误优先级。恢复 g 断言并保留 rect，widget 改为显式注入，同时验证默认拒绝。
- Codex 本机实测（macOS arm64，Node 22.24.0，npm 10.9.9）。`npm run typecheck`、`npm test -- tests/application/DocumentCommands.test.ts tests/infrastructure/XmlSvgCodec.test.ts tests/p2/D/XmlProviderReadback.test.ts --reporter=verbose`、`npm test`、`npm run build` 通过，专项 77/77，独立分支 24 文件 416/416。独立 XML 工具 11/11，额外编解码对照 24/24。三组 CLI 的退出码、双流及保存字节与 final 相同。
- 另在纯 11 项候选上本地试合修复实现，再合入 [#15](https://github.com/arcflute/svg-editor-phase2/pull/15) 的 `f224b9a243aa30f86d1ccbc529a540fb66d5c7c6`，无冲突，32 文件 510/510，严格专项 43/43，XML 11/11 与额外 24/24，CLI 三组一致。#15 没有改回 XML。E01 独立保留在 `22a47236611256f2317c51164bd1fe07409bae36`，另行构建并复验属性回调 14/14。
- 后续由组长决定是否以专门修复 PR 先更新 #14 来源，再复审 #14 的新 head。不得先合有缺陷的旧版。#15 须等修复后 #14 正式合入再改目标复核。

### D03-R1 · 恢复普通 SVG 节点的首条错误顺序（2026-12-17）

ChatGPT 对上版提出修订。A 在本地 `p2/A/fix-d03-xml-compat` 从送审点 `3dfc80c2103db621e6a3a1d5c6b4b0b469c69235` 追加实现与测试 `ce2e896da0717ac6dbcf25317dc7b74a61da924c`。交接前 tree 为 `032424391757730211ffa5e94e4d54e9eeff1d1e`。本次记录接续上段，原 #14 和 #15 均未改动。

- 第一轮自审对照独立构建的 Phase 1 `final`。普通节点先解析数值和文本，再递归构造子树，最后创建父实例并校验降级。送审版提前递归，`<svg><g stroke-width="bad"><path/></g></svg>` 先报未知 path，遮蔽父节点的有限数值错误。另以计数读取器验证，父值或文本非法时，子读取器也已被错误调用。
- Codex 在 macOS arm64、Node 22.24.0、npm 10.9.9 上先构建送审版。6,144 组定向对照中，864 组首错不同，接受与拒绝判定无差异。CLI 字节仅 8/12 相同，保存与 redo 仍为 12/12。先只添加 `tests/infrastructure/XmlSvgCodec.test.ts` 四例，专项 77 过 4 败。上述三项各退出 1。
- 采纳审核补丁。在 `src/infrastructure/XmlSvgCodec.ts` 分离普通节点属性解析，保持专用读取器接收已构造子树，专用失败继续传播，保留标记策略、ID 预留和公开接口。执行 `npm run typecheck`、严格模式 `npm test -- tests/application/DocumentCommands.test.ts tests/infrastructure/XmlSvgCodec.test.ts tests/p2/D/XmlProviderReadback.test.ts`、严格全量及 `npm run build` 通过，专项 81/81，24 文件 420/420。严格模式设置 `NODE_OPTIONS=--unhandled-rejections=strict`。
- 第二轮自审检查顺序和兼容性。6,144 组零差异，CLI 完整匹配及保存与 redo 各 12/12，专用读取与策略 26/26，旧 XML 对照 11/11 和 24/24，另测父子调用顺序等由 4/6 到 6/6。基础、19 命令及错误回放的双流和保存内容与 final 一致。
- 在隔离检出上先将本次实现试合到原 #14，再试合到截至 #12 的 11 项快照，根项目 511/511。再加 #15 后 514/514，未覆盖 XML 修复。额外副本叠加 E01-R1 实现后 537/537，保留 A 两项交接以及 D、E 原记录。组合计数各自独立。未引入可选插件，未进入 A07。
- 本地仅验证上述输入及同步读取契约。交接后的新 head 待组长本人验收和 ChatGPT 独立复审。远端无本次修订、PR 或合并时间。后续须先获授权更新 #14 来源并复审，再按依赖处理 #15。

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

## A01 合并结果与统一起点

组长已合并 [PR #1](https://github.com/arcflute/svg-editor-phase2/pull/1)，并反馈 ChatGPT 复核通过。Codex 在 A02 开工时复查 GitHub 与本地对象，PR 状态为 MERGED，目标为 `develop`，合并时间为 2026-12-14 20:51:54（北京时间）。

- 统一起点和本次获取的 `origin/develop` 均为 `1cdd4c231d9ecf05c8f7e09989fc2a2ddbfc0558`，在第一父提交链上。
- 第一父提交为 `9a797701ca09756ccd634caa7d82cc9ce0ca34cd`，第二父提交为 `628d3902e34a5f6c42f3a2977038b560c9c1ed0b`，树为 `2083db625188de36dc501254f47942355c1cbf69`。原始 `final` 标签对象未变，解析提交仍为第一父提交。

## A02 公共注册表与四类暂存

| 项目 | 记录 |
|---|---|
| 成员与分支 | arcflute（A），`p2/A/02-plugin-registry` → `develop` |
| 真实父基线 | `1cdd4c231d9ecf05c8f7e09989fc2a2ddbfc0558`，从已核实的 `origin/develop` 新建分支 |
| 实现及测试提交 | [`7fb75b9c8d8951cdfa7d2715680c47e887283b17`](https://github.com/arcflute/svg-editor-phase2/commit/7fb75b9c8d8951cdfa7d2715680c47e887283b17) |
| 依赖与顺序 | A01 已合入，A02 无待合父 PR。由组长审核后决定合入，A03 另行授权。 |
| 上一 PR 与计时 | 分页检查两个小组仓库本人全部状态。上一项 [#1](https://github.com/arcflute/svg-editor-phase2/pull/1) 创建于 2026-12-14 20:23:49，本次最早 20:43:49（北京时间，间隔 1200 秒）。 |
| 本次 PR 与北京时间 | [#2](https://github.com/arcflute/svg-editor-phase2/pull/2) · 2026-12-14 21:09:23（UTC+8），GitHub `created_at` 为 `2026-12-14T13:09:23Z` |
| 下次最早北京时间 | 2026-12-14 21:29:23（UTC+8），新建前须再查本人跨两库最新记录。 |
| 创建后回读 | OPEN，`develop` ← `p2/A/02-plugin-registry`，创建时 head 为 `2e23828264d891925b3806ceda3331fe257856ad`。9 个文件的 Git 对象 ID 和交接内容与本地一致。GitHub 返回 0 个检查任务、0 条提交状态，未提供 CI 通过证据。本次回填提交仅更新本文件。 |

### 接口与边界

- [Registration.ts](../../../src/registry/Registration.ts) 定义 `Category` 和 `Registration<T>`，`T` 将 shapes、commands、attributes、decorators 映射到各自的实现类型。插件只拿冻结的 `context`，唯一方法为 `register(category, name, implementation)`。
- [PluginRegistry.ts](../../../src/registry/PluginRegistry.ts) 中，`begin()` 为一个插件创建一个独立的 `RegistrationStage<T>`。宿主用 `stage.names(category)` 读取本轮名称，选择 `commit()` 或 `discard()`。结束后拒绝迟到写入和重复提交。失败后可安全调用 `discard()` 清理，不撤销已提交记录。
- `registry.get(category, name)` 返回已提交实例或 `undefined`。两种 `names(category)` 均返回冻结快照。正式名称按提交顺序排列，同一批同类按注册顺序排列。保留实例身份，原子性限于注册记录，不回滚插件对象自身的副作用。
- 同类同名时抛 [DuplicateRegistrationError](../../../src/registry/DuplicateRegistrationError.ts)。消息体为 `duplicate registration: <category>/<name>`，宿主输出时只加一次前缀，例如 `error: duplicate registration: commands/draw`。捕获异常不能恢复本轮提交资格。并存会话在提交时重新检查当前正式表，四类候选表全部成功后才整体替换。
- 其余变更是下述测试、四个测试替身及本交接 `doc/p2/A/HANDOFF.md`。未修改插件、启动入口、业务代码、依赖、锁文件或构建配置。

下例沿用测试文件中的 `Extensions` 和 `TestCommand`。仅将 `stage.context` 交给注册方。

```ts
const registry = new PluginRegistry<Extensions>();
const stage = registry.begin();
const command = new TestCommand();
stage.context.register('commands', 'draw', command);
stage.names('commands');            // ['draw']
registry.get('commands', 'draw');   // undefined
stage.commit();
registry.get('commands', 'draw');   // command
```

### Codex 独立测试与回归（2026-12-14）

[PluginRegistry.test.ts](../../../tests/registry/PluginRegistry.test.ts) 使用 `tests/registry/fixtures/` 中的 `TestShape.ts`、`TestCommand.ts`、`TestAttribute.ts`、`TestDecorator.ts`。仅验证注册原语。以下为最终运行的 12 项断言摘要。

| 用例 | 实际断言 | 结果 |
|---|---|---|
| 1 四类同名 | 各类暂存可查，正式查询为空。一次提交返回各自原实例，类型与类别对应 | 通过 |
| 2 整体丢弃 | 丢弃后四类新项均查不到，旧实例仍在 | 通过 |
| 3 本轮重复 | 暂存四类后再次登记 commands/draw，捕获异常后仍不能提交或追加，四类正式名称均为空 | 通过 |
| 4 正式重名 | attributes/color 保留原实例，诊断精确且只有一个前缀，本轮图形丢弃，后续新会话可再注册 | 通过 |
| 5 诊断隔离 | 改写捕获的错误消息后，宿主提交仍收到原始 shapes/s 诊断 | 通过 |
| 6 非法输入 | 数组类别、继承属性名、数字名称、空实现都使本轮失效，先前暂存不泄漏 | 通过 |
| 7 实例隔离 | 两个注册表可独立使用同一键，各自返回不同实例 | 通过 |
| 8 顺序与快照 | 同类顺序为 z、a、m，两种快照拒绝改写且不随新增项变化 | 通过 |
| 9、10 结束上下文 | 分别提交、丢弃后，脱离上下文保存的 register、暂存读取、再次提交均失败。只有提交保留原项 | 2 项通过 |
| 11 并存冲突 | 最后一类 decorators/d 被另一会话先提交，前三类无部分写入，保留胜方实例，拒绝再次写入 | 通过 |
| 12 并存无冲突 | 逆序提交时两项都保留，名称按实际提交顺序返回 | 通过 |

macOS 26.6，darwin arm64，Node.js v22.24.0，npm 10.9.9，Vitest 5.0.5。根目录复现命令如下。

```sh
npm ci
npm test -- tests/registry/PluginRegistry.test.ts --reporter=verbose
npm run typecheck
npm test
npm run build
printf '%s\n' init 'create rect r1 10 20 100 50 red' tree undo tree redo tree | node dist/bootstrap/main.js
```

- `npm ci` 退出 0，安装 44 个包，锁文件未变。第一版独立 10/10，全量 22 个文件 403 项通过。自审补充的两个反例修正前均失败，修正后独立 12/12，全量 22 个文件 405 项通过，比 A01 多 1 个测试文件、12 项。类型检查、构建和 `git diff --check` 通过。
- 构建后的真实 CLI 退出 0，stderr 为 0 字节。用 `spawnSync` 传入同样输入和 EOF，分离三段树正文，逐字节断言长度为 49、0、49，第一和第三段均为 `└── rect#r1  x=10 y=20 w=100 h=50 fill=red` 加换行。

### 两轮自审、后续接入和人工待核

1. 检查重名、跨类原子性、生命周期和可变状态。实际复现数组类别被隐式转换，以及插件改写捕获的错误后影响宿主。先检查类别为字符串再查自有键，失败时清空暂存并独立重建诊断。两项失败测试和构建后探针均复验通过。
2. 从 C、D、E 和后续宿主角度检查。注册模块只引用本目录，未引入正式端口或接入启动路径。补充接口注释、四类返回类型和结束后暂存不可读断言。另用 TypeScript 内存编译将现有 Command 与三个替身绑定，合法调用通过。错配实现、未知类别、上下文提交和丢弃、两种快照改写共 6 个反例均被拒绝，未计入 Vitest 项数。
3. A03 另行实现真实激活、清单集合比较与异常处理。后续由 A 在宿主绑定 C、D、E 的真实端口并校验具体实现，最终在 `src/bootstrap/main.ts` 接线。现有启动路径不使用注册表，尚未验证真实插件、禁用行为、双装配或加载流程。
4. **待组长本人确认**。请在本分支执行上面的独立测试命令，核对跨类重名和并存冲突用例，复查 AI 的诊断隔离及原子提交方案。A01 本人 CLI 验收仅适用于 A01。A02 待 ChatGPT 独立审核。

## A02 验收与合并结果

- **组长本人**于 2026-12-14 21:38:56（北京时间，启动时间）在 MacBook 的 A02 分支运行 `npm test -- tests/registry/PluginRegistry.test.ts --reporter=verbose`，1 个文件 12/12 通过，包括跨类别回滚、并存提交冲突、结束后迟到写入。
- **ChatGPT 独立复核**通过 A02 实现，审核 head 为 `b93953bf07eafd32ff06c5a99dc9d54090c3b292`。据组长反馈及 [PR #2](https://github.com/arcflute/svg-editor-phase2/pull/2) 验收记录，Linux x64 下独立验证了 405 项测试、类型检查、构建、CLI 字节对照和额外 24 种三会话组合。以上独立复核不计入 GitHub 站内评审或 CI。
- **Codex 远端核实**。#2 的状态为 MERGED，2026-12-14 21:46:12（北京时间）以普通合并提交 [`3e8f53a153d7936f9ad84c402b799c214aa0ed45`](https://github.com/arcflute/svg-editor-phase2/commit/3e8f53a153d7936f9ad84c402b799c214aa0ed45) 合入 `develop`。第一父为 A01 起点 `1cdd4c231d9ecf05c8f7e09989fc2a2ddbfc0558`，第二父为上述 head。A03 开工时两次合并均在最新 `origin/develop` 第一父链。B–E 的 A01 起点不变。

## A03 共享插件激活与清单校验

| 项目 | 记录 |
|---|---|
| 成员与分支 | arcflute（A），`p2/A/03-plugin-activation` → `develop` |
| 父基线 | `3e8f53a153d7936f9ad84c402b799c214aa0ed45`，从最新 `origin/develop` 创建，A02 合入后没有新增主线提交 |
| 实现、独立测试与 ADR | [`43a4c05ee92969f882807d41b099ba1101869996`](https://github.com/arcflute/svg-editor-phase2/commit/43a4c05ee92969f882807d41b099ba1101869996) |
| 依赖与顺序 | A02 已合入，无待合父 PR。待交叉审核，合并及后续步骤另行决定。 |
| 上一 PR 与计时 | [#2](https://github.com/arcflute/svg-editor-phase2/pull/2) 创建于 2026-12-14 21:09:23（北京时间），加 1200 秒，本次最早 21:29:23。创建前按两库本人全部状态复查。 |
| 本次 PR 与北京时间 | [#5](https://github.com/arcflute/svg-editor-phase2/pull/5) · 2026-12-14 22:04:14（UTC+8），GitHub `created_at` 为 `2026-12-14T14:04:14Z`。 |
| 下次最早北京时间 | 2026-12-14 22:24:14（UTC+8）。新建前须再查本人跨两库最新记录。 |
| 创建后回读 | OPEN，`develop` ← `p2/A/03-plugin-activation`，创建时 head 为 `9a9a651c99f42e0da9aba10b36eabd0b403dc0f0`。6 个文件对象和交接内容与本地一致。检查任务和提交状态均为 0，无 CI 通过证据。回填仅修改本文件。 |

### 文件、接口和调用

- [PluginHost.ts](../../../src/host/PluginHost.ts) 提供 `PluginHost<T>`、`Plugin<T>` 和按类别注入的同步类型守卫 `Validators<T>`。对一个已获得的实例调用 `activate(name, plugin, contributes, options?)`，成功返回 `undefined`，失败返回一条带 `error: ` 的完整诊断。宿主不输出，未来调用端只输出一次。
- [ContributionManifest.ts](../../../src/host/ContributionManifest.ts) 在调用插件前复制并校验声明，调用结束后仅从 A02 的 `stage.names` 读取本批实际名称。四类独立比较，缺省类别为空，在副本上排序，不改变注册顺序。判定规则和诊断优先级见 [ADR-01](ADR-01-manifest-validation.md)。
- [PluginHost.test.ts](../../../tests/host/PluginHost.test.ts) 和 [TestPlugin.ts](../../../tests/host/TestPlugin.ts) 复用 A02 四个类替身。另更新本文件 `doc/p2/A/HANDOFF.md`。A02 原语与测试、入口、正式端口、依赖及锁文件均未修改。

下例采用测试中的 `Extensions`、`validators` 与类替身。后续两种入口均可在取得实例后调用同一操作。

```ts
const registry = new PluginRegistry<Extensions>();
const host = new PluginHost(registry, validators);
const plugin = new TestPlugin(ctx => ctx.register('commands', 'draw', new TestCommand()));
const diagnostic = host.activate('demo', plugin, { commands: ['draw'] }, { value: 4 });
// diagnostic === undefined，registry.get('commands', 'draw') 返回原实例。
```

每次激活独占一个 stage。保留插件接收者和 options 引用，插件只拿冻结的 register 上下文。拒绝错误类别、非字符串、空白名、空值、数组和不满足对应行为的实现。登记失败即丢弃本批。同步调用结束立即关闭上下文，返回 Promise 时处理拒绝并拒绝整批。清单、登记或激活失败后可继续调用同一宿主。

### Codex 本地实测（2026-12-14）

MacBook，macOS 26.6，darwin arm64，Node.js v22.24.0，npm 10.9.9，Vitest 5.0.5。在仓库根目录执行以下命令。

```sh
npm ci
npm test -- tests/host/PluginHost.test.ts --reporter=verbose
npm test -- tests/registry/PluginRegistry.test.ts --reporter=verbose
npm run typecheck
npm test
npm run build
git diff --check
printf '%s\n' init 'create rect r1 10 20 100 50 red' tree undo tree redo tree | node dist/bootstrap/main.js
```

| 检查 | 实际结果 |
|---|---|
| 安装与基线 | 安装 44 个包。未改动父基线上实测 22 个文件、405/405 通过。 |
| 独立测试 | A03 21/21，另以 `NODE_OPTIONS=--unhandled-rejections=strict` 验证通过。A02 12/12 通过。 |
| 全量与构建 | 23 个文件，426/426 通过，增量 1 个文件、21 项。类型检查、构建、差异检查通过。 |
| 真实 CLI | 退出 0，stderr 0 字节。三次树正文逐字节断言为 49、0、49，首尾均为相同 r1 矩形。 |

关键反例包括 P 成功，Q 暂存四类后抛错，逐类保留 P 原实例与顺序，R 成功复用 Q 的所有名称。另验证清单错类、缺项、多项、激活中改写原声明、同批重名、与正式记录冲突、提交时竞争、吞掉注册异常、旧上下文、非 Error 和 Promise。三种失败诊断均按完整字符串断言。

### 自审、边界与待确认事项

1. **失败路径与生命周期。** 初版 17 项通过，首次类型检查发现抛错守卫替身缺少类型谓词，补全后通过。追加反例复现异常值本身不可读取时可能误提交，以及原生 Promise 隐藏 then 时漏检。修正为先关闭并丢弃，再安全提取首个诊断。用 Node 原生 Promise 检测和原型方法观察拒绝。构建后探针确认残留名称为空，未处理拒绝计数由 1 降为 0。
2. **复用、诊断与类型。** 复现 Unicode 行分隔符使 JSON 诊断跨行，改为转义后验证单行。补测捕获重名后返回拒绝的 Promise，保留重名诊断。上述三个失败反例修正后全部通过。TypeScript 内存编译接受有无 options 两种调用，拒绝守卫缺失、守卫错配、错误实现及四种上下文越权，共 7 个负例，未计入 Vitest。生产模块只依赖 Node、注册表与宿主内代码。
3. **待联调。** 由 A 后续绑定 C 的命令、D 的图形、E 的属性和装饰器端口及守卫，登记时验证实现，不能保证其后行为不变。原子性仅覆盖注册记录，不撤销插件外部副作用。未接入真实插件、组合根、配置解析或模块加载。下一步须另获授权。
4. **A03 待组长本人验收和 ChatGPT 独立审核。** 请复现上述 A03 独立测试并核对 P/Q/R、吞错及 Promise 用例。A02 本人验收仅适用于 A02。

## A03-R1 观察 Promise 时丢弃兑现值（2026-12-14）

arcflute（A）沿用 [PR #5](https://github.com/arcflute/svg-editor-phase2/pull/5)，`p2/A/03-plugin-activation` → `develop`。创建时间仍为 2026-12-14 22:04:14（北京时间）。原父基线为 `3e8f53a153d7936f9ad84c402b799c214aa0ed45`，本轮从已审 head `3751cacb474a853c62402bc83e9779ce476ee932` 追加[修复及测试提交 `bb95511e3eb9220008d5be7accfd452443d90745`](https://github.com/arcflute/svg-editor-phase2/commit/bb95511e3eb9220008d5be7accfd452443d90745)，随后仅补记本交接。

### 独立复核与修订依据

据组长转达，ChatGPT 在原 head 的 Linux x64、Node.js 22.24.0、npm 10.9.9 环境复核 426 项测试，并独立验证 128 组 P/Q/R 回滚，均通过。另发现 Q 已回滚、R 已成功注册后，宿主观察链仍可能使 Node 进程退出。128 组结果仅来自该次独立复核。

[PluginHost.ts](../../../src/host/PluginHost.ts) 的 `asynchronous()` 曾省略成功回调。若插件在原生 Promise 兑现后给兑现值加上 `then`，派生 Promise 会再次解析该值。调用新增的 `then` 时抛错会使宿主产生未处理拒绝。现用原生 `Promise.prototype.then.call`，成功和失败回调均返回 `undefined`。保留同步拒绝异步返回、首次重名优先、整批回滚和迟到写入拒绝。

[PluginHost.test.ts](../../../tests/host/PluginHost.test.ts) 新增一例，用不抛错的 getter 计数，等到下一轮事件循环再断言读取次数为 0，且 R 仍持有原实例。[ADR-01](ADR-01-manifest-validation.md) 补充支持边界。仅处理宿主自己派生的观察链，不调用自定义 thenable 的 then，不提供进程隔离。若插件篡改 `constructor`、`Symbol.species` 导致观察无法挂接，或通过代理隐藏拒绝的 Promise，不保证处理该插件的拒绝。

### Codex 在 MacBook 上的复现与复验

macOS 26.6，darwin arm64，Node.js v22.24.0，npm 10.9.9。原 head 上运行 `npm ci` 安装 44 个包，锁文件未变。修复前后均先执行 `npm run build`，再分别以 `node --unhandled-rejections=strict --input-type=module` 和 `node --input-type=module` 启动独立进程。Q 暂存 tmp，返回用空对象兑现的 Promise，在兑现后给对象添加会抛错的 then。验证 Q 失败、tmp 回滚，R 可复用同名，再等到下一轮检查调用次数。测试未设置全局异常监听器。

| 检查 | 修复前 | 修复后 |
|---|---|---|
| getter 单例 | 期望 0、实际 1，退出 1 | 读取 0 次，R 实例保持，退出 0 |
| 严格模式子进程 | 打印 `Q rolled back, R registered`，stderr 报 `Error: late then invoked`，退出 1 | 依次打印 `Q rolled back, R registered` 和 `next turn OK`，stderr 0 字节，退出 0 |
| 默认模式子进程 | 同样在 R 注册后报 `Error: late then invoked`，退出 1 | 同样到达 `next turn OK`，stderr 0 字节，退出 0 |

```sh
npm test -- tests/host/PluginHost.test.ts -t 'does not inspect the fulfillment value of an unsupported native Promise again' --reporter=verbose
NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/host/PluginHost.test.ts --reporter=verbose
npm run typecheck
npm test -- tests/registry/PluginRegistry.test.ts
npm test
npm run build
git diff --check
printf '%s\n' init 'create rect r1 10 20 100 50 red' tree undo tree redo tree | node dist/bootstrap/main.js
```

- 新增单例 1/1，严格模式宿主 22/22，注册表 12/12，全量 23 个文件 427/427。类型检查、构建和差异检查均通过。
- 构建后 CLI 退出 0，stderr 0 字节，三次树正文 49、0、49 字节，首尾一致。stdout SHA-256 为 `011c30b29639e33b95c564f3b830f7a3a237c545b5161d600c62a1d1f99ae334`。
- **组长本人验收与 ChatGPT 对新 head 的独立复审均待确认。** 请在修订版本核对新增单例及严格模式宿主测试。

## A03-R1 验收与合并结果

- **组长本人**于北京时间 2026-12-14 23:25:24 在 MacBook 核对 R1 head、tree 和工作树后启动严格模式宿主测试。Vitest 5.0.5 通过 1 个文件 22/22，含新增的 Promise 兑现值不再读取回归。该时间为启动时间。
- **ChatGPT 独立复审**通过 R1 `9bb4c3d3b66be854b1d81171a64c36f198706216`。Linux x64 上原反例默认、严格模式都从退出 1 变为退出 0，stderr 为空。严格宿主 22/22、注册表 12/12、全量 427/427，类型检查、构建和 CLI 字节对照通过。以上两项与 GitHub 评审及 CI 分开记录。
- **Codex 本轮核实**　GitHub [PR #5](https://github.com/arcflute/svg-editor-phase2/pull/5) 于北京时间 2026-12-14 23:32:17 合入 `develop`，合并提交 `70630e6e9586424b36b06e951933dc75559e15ef`。第一父为 A02 `3e8f53a153d7936f9ad84c402b799c214aa0ed45`，第二父为上述 R1。合并 tree `fd12b3a14abb43fcc774dc4765a4b374ecf19764` 与 R1 完全一致。A01、A02、A03 均在 `origin/develop` 第一父链，原始 `final` 剥离提交仍是祖先。

## A04 代码装配入口（2026-12-15）

### 范围与交付

- A（组长）从核实的 `origin/develop` 新建 `p2/A/04-code-assembly`，目标 `develop`。父基线为 #5 实际合并提交 `70630e6e9586424b36b06e951933dc75559e15ef`，开工时其后无新增提交。依赖的 A02、A03 已合入，无其他成员分支依赖。
- 实现与测试 [`892937d81605ebc600dad602c2e03bb90db7738b`](https://github.com/arcflute/svg-editor-phase2/commit/892937d81605ebc600dad602c2e03bb90db7738b)。只新增 `src/bootstrap/assembleCodePlugins.ts`、`tests/bootstrap/assembleCodePlugins.test.ts`，更新 `doc/p2/A/HANDOFF.md`。
- 上一项 [PR #5](https://github.com/arcflute/svg-editor-phase2/pull/5) 创建于北京时间 2026-12-14 22:04:14。两库全部状态 PR 按本人筛选，最早可于 2026-12-14 22:24:14 创建本次 PR。
- [PR #10](https://github.com/arcflute/svg-editor-phase2/pull/10) 创建于北京时间 2026-12-15 15:40:37（GitHub `2026-12-15T07:40:37Z`）。按此次创建时间加 1200 秒，本人下次最早可于北京时间 2026-12-15 16:00:37 新建 PR。
- 创建后首次回读为 OPEN、非草稿，分支与目标一致，初始 head `07a200c51dcf52253a663cc34a7f51afe6272b1c`。GitHub 三份文件的对象 ID 均与本地一致。检查任务和提交状态各 0 项，汇总 `pending`，未取得 CI 通过结果。

### 组合根调用约定

依照题面 §6，调用方把已取得的插件实例和同一包的清单配对。`CodePlugin<T>` 只需要清单中的 `name`、`contributes`，声明独立于实际注册。下例供后续组合根使用，`host` 绑定本次启动共用的注册表和四类守卫。

```ts
import { assembleCodePlugins } from './assembleCodePlugins.js';

const diagnostics = assembleCodePlugins(host, [
  { manifest: packageJson, plugin: instance, options },
  { manifest: otherPackageJson, plugin: otherInstance, enabled: false },
]);
for (const message of diagnostics) reportErrorLine(message);
```

- 构建后从仓库根导入 `./dist/bootstrap/assembleCodePlugins.js`。仅显式 `enabled: false` 跳过，除开关外不读该项，不激活、校验、占名或报告。静态导入和实例构造可能已在进入函数前求值。启用项约定为可直接读取的普通数据，不支持惰性工厂或抛错的字段访问器。
- 每个启用项顺序调用一次 `host.activate(manifest.name, plugin, manifest.contributes, options)`，原样保留实例与 options。沿用 [ADR-01](ADR-01-manifest-validation.md) 的同步校验及注册回滚。仅回滚当前插件的注册，不能撤销插件任意外部副作用。
- 返回本次调用独立的冻结只读诊断列表。调用方将每条原文写入错误通道一次，不再加前缀。成功无输出，失败继续。重复使用同一宿主保留已注册项，重名仍报错。独立宿主配独立注册表时互不影响。

### Codex 在 MacBook 的实测

macOS ARM64，Node.js v22.24.0、npm 10.9.9、Vitest 5.0.5。按锁文件安装，未改依赖与构建配置。

```sh
npm ci
NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/bootstrap/assembleCodePlugins.test.ts --reporter=verbose
NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/host/PluginHost.test.ts --reporter=verbose
npm test -- tests/registry/PluginRegistry.test.ts
npm run typecheck
npm test
npm run build
git diff --check
printf '%s\n' init 'create rect r1 10 20 100 50 red' tree undo tree redo tree | node dist/bootstrap/main.js
```

| 项目 | 实际父基线 | A04 |
|---|---|---|
| 装配独立测试，严格拒绝模式 | 尚无入口 | 1 文件 6/6 |
| 严格模式宿主、注册表 | 22/22、12/12 | 22/22、12/12 |
| 全量 | 23 文件 427/427 | 24 文件 433/433，净增 6 项 |
| 类型检查、构建 | 通过 | 通过 |
| CLI | 退出 0，stderr 为空 | 退出 0，stderr 为空 |

- 两次 CLI 的三段树正文均为 49、0、49 字节，首尾相同。stdout 303 字节，SHA-256 `011c30b29639e33b95c564f3b830f7a3a237c545b5161d600c62a1d1f99ae334`。
- 新增 6 项首次执行和复验均通过。覆盖空列表与禁用访问器、四类原实例与冻结输入、P/D/Q/R 回滚继续、清单不符与重名及吞错的诊断顺序、R1 兑现值与迟到写入、重复调用与独立宿主。
- 核心反例实际调用 P、Q、R。D 跳过，Q 在两个类别暂存后抛错，仅返回 `error: plugin failed to activate: Q (broken)`。R 复用两个名称，P 的实例和顺序保留。

### 两轮自审与待联调

1. 核对先读开关、顺序、次数、共享状态与失败路径。在临时副本逐一改成提前解构、跳过缺省项、反序、失败重试、失败即停、重复前缀和每项另建注册表。原版 6/6，七种错误各被至少一项测试检出。首次辅助脚本误从标准输出读 Vitest JSON，改读报告文件后完成验证。未发现需修改的运行时逻辑。
2. 将嵌套清单类型简化为按 `Category` 映射的可选只读列表。内存编译探针接受含额外包信息的只读清单，拒绝六种写入和错误类型。仅用类型导入，构建产物单独导入退出 0、双流为空。以真实宿主及注册表实测三个位置各取成功、禁用、抛错或清单不符的 64 种组合，全通过。类型调整后重跑独立、全量、构建、CLI 和上述探针通过。临时实验不计入仓库测试数。

测试复用 `TestPlugin` 与四类夹具，守卫仅用于本地替身。A05/A06 的配置及模块加载仍待后续授权，激活继续共用 `PluginHost.activate`。A07 由 A 在 `src/bootstrap/main.ts` 组合根绑定正式端口、守卫和错误通道。本轮未接线，CLI 行为不变。

**A04 组长本人验收及 ChatGPT 独立审核均待确认。** 本人可核对 head、tree 和干净工作树后运行上述装配独立测试，重点观察禁用项、失败后继续与 R1 回归。

## A04 验收与合并结果

- **组长本人**于北京时间 2026-12-15 15:57:38 在 MacBook 核对分支、head、tree 和干净工作树后启动严格模式装配测试。Vitest 5.0.5，1 文件 6/6 通过，耗时 93 ms。确认 D 被跳过，P、Q、R 依次激活，Q 失败后 R 复用名称，兑现值未被再次读取，迟到写入被拒绝。
- **ChatGPT 独立复核**通过已审 head `990663f75433c30e6806f6778059788f86dd3de7`。Linux x64 上全量 24 文件 433/433，另从构建产物核验 1296 组组合通过。组合验证单独统计。组长验收和独立复核均属站外记录。
- **Codex 本轮核实**　GitHub [PR #10](https://github.com/arcflute/svg-editor-phase2/pull/10) 于北京时间 2026-12-15 16:12:01 合入 `develop`，正式合并提交 [`4b9289dfb6ef6450adbb48d036fec2cbd2aafc05`](https://github.com/arcflute/svg-editor-phase2/commit/4b9289dfb6ef6450adbb48d036fec2cbd2aafc05)。第一父为 A03 `70630e6e9586424b36b06e951933dc75559e15ef`，第二父为上述已审 head，合并 tree `98af8a1be85a4a301e6550c5a3a86e86284de34d` 与已审 tree 相同。A01 至 A04 均在第一父链，原始 `final` 可追溯。独立克隆复测结果见下表。

## A05 配置解析、选项与非法配置回退（2026-12-15）

### 版本和范围

- A（组长），`p2/A/05-plugin-config` → `develop`。从最新 `origin/develop` 的 A04 合并点 `4b9289dfb6ef6450adbb48d036fec2cbd2aafc05` 起步，其后无新增提交。#10 已合入，不依赖其他成员的待审分支。
- 实现与测试 [`886645041f1e9f7e4d11948e372e32f3b500e57c`](https://github.com/arcflute/svg-editor-phase2/commit/886645041f1e9f7e4d11948e372e32f3b500e57c)。新增 `src/bootstrap/readPluginConfig.ts` 和 `tests/bootstrap/readPluginConfig.test.ts`，更新 `doc/p2/A/HANDOFF.md`。
- 分页查两库本人全部状态 PR，上一项 [#10](https://github.com/arcflute/svg-editor-phase2/pull/10) 创建于北京时间 2026-12-15 15:40:37，本次最早可于 16:00:37 创建。
- [PR #13](https://github.com/arcflute/svg-editor-phase2/pull/13) 创建于北京时间 2026-12-15 16:48:15（GitHub `2026-12-15T08:48:15Z`）。据此加 1200 秒，本人下次最早可于北京时间 2026-12-15 17:08:15 新建 PR。
- 首次回读为 OPEN、非草稿，目标 `develop`，初始 head `4356c554dae0a3e954d1f20281ff18f2463dad26`。三份文件的 Git 对象 ID、tree 及正文均与本地预期一致。检查任务和提交状态均为 0，汇总 `pending`，无可见 CI 检查。

### 入口与契约

从仓库根 `npm run build` 后可在 Node ESM 中调用。函数不打印，调用方遇到无效配置只报告一次。

```js
import { readPluginConfig } from './dist/bootstrap/readPluginConfig.js';

const config = readPluginConfig('plugins.config.json');
if (config.kind === 'invalid') console.error(config.diagnostic);
const optional = config.plugins;
```

**题面 §6** 要求按原顺序装入、完全跳过禁用项，并以配置文件所在目录为相对路径基准。JSON 语法或结构错误时，整份可选列表失效，诊断为 `error: invalid plugin config`，保留内置能力。与 [ADR-01](ADR-01-manifest-validation.md) 的单插件激活失败分开处理。

- `readPluginConfig(file?, cwd?)` 先以 `unknown` 接收 JSON。顶层需有 `plugins` 数组，条目须为非数组对象。检查自有 `enabled`，缺省或 `true` 启用，`false` 立即跳过，其他类型非法。启用项要求 `module` 为非空且非纯空白字符串。全部通过后才返回有序列表，保留重复项。
- **工程选择**　未指定文件返回 `absent`，不搜索默认文件。有效配置返回 `valid` 和 `directory`，允许空数组。显式读取失败、非法 UTF-8、语法或结构无效均返回 `invalid`、空列表和一条诊断，不外泄路径。忽略未知字段，拼错的可选字段也会被忽略。结果、列表和条目浅冻结，`options` 的嵌套内容不冻结、不合并，保留缺省与 `null`、`false`、`0`、空字符串等差异。
- 相对配置文件按传入的 `cwd` 或进程工作目录读取。取配置路径所在目录的实际路径，保留原始 `module` 供报错。`.`、`..`、`./` 和 `../` 形式按该目录计算 `target`，其余标识原样保留，包括裸包、作用域包、包子路径。只读取配置文件和确定配置目录，不探测或执行目标。

### Codex 本地复验

MacBook ARM64，Node.js v22.24.0、npm 10.9.9、Vitest 5.0.5。父基线使用独立全新克隆，以下装配、宿主、注册表、全量、构建和 CLI 均在两侧执行。配置独立测试仅在 A05 执行。

```sh
npm ci
npm run typecheck
npm test -- tests/bootstrap/readPluginConfig.test.ts --reporter=verbose
NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/bootstrap/assembleCodePlugins.test.ts --reporter=verbose
NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/host/PluginHost.test.ts
npm test -- tests/registry/PluginRegistry.test.ts
npm test
npm run build
git diff --check
printf '%s\n' init 'create rect r1 10 20 100 50 red' tree undo tree redo tree | node dist/bootstrap/main.js
```

| 项目 | A04 正式合并点 | A05 |
|---|---|---|
| 配置独立测试 | 尚无入口 | 1 文件 23/23 |
| 严格装配、严格宿主、注册表 | 6/6、22/22、12/12 | 6/6、22/22、12/12 |
| 全量 | 24 文件 433/433 | 25 文件 456/456，增加 23 项 |
| 锁文件安装、类型检查、构建、差异检查 | 通过 | 通过 |
| CLI | 退出 0，stderr 空 | 退出 0，stderr 空 |

- 两次 CLI 树正文均为 49、0、49 字节，首尾相同。stdout 303 字节，SHA-256 `011c30b29639e33b95c564f3b830f7a3a237c545b5161d600c62a1d1f99ae334`。
- 以真实临时文件、A02 注册表、A03 宿主、A04 入口和测试实例验证。P、非法 Q、R 导致零可选调用，原默认命令仍可执行。P、禁用 D、R 只激活 P 和 R。合法配置中间插件抛错则只撤销该插件，后续继续。
- 构建产物单独导入退出 0、双流为空。两个不同 cwd 的 Node 子进程读取同一配置结果逐字节一致。不同配置目录产生不同目标。目标缺失或含求值即抛错的模块也可解析。坏配置的测试消费者得到一条精确诊断、零可选调用并继续执行默认能力。

### 两轮自审及待联调

1. 初版独立测试 21/21，类型检查发现测试侧诊断数组被推断为单一字面量，改为 `string[]` 后通过。另测 45 种非法项位置和 9 种禁用项位置，原子回退和短路均符合预期。实测文件名末尾加斜杠时系统返回 ENOTDIR，初版预先规范化却读到有效文件。新增回归先失败，改为按原路径读取后通过。
2. 用目录符号链接后接 `..` 复现读取文件正确、插件基准目录错误。新增回归先失败，改用 `realpathSync.native` 确认配置所在目录，两个路径反例及全部回归通过。另验 UTF-8 BOM、嵌套选项独立读取、包标识、无导入副作用及跨 cwd 行为。临时实验不计入 Vitest 总数。

**后续边界**　由 A 后续在 A06 使用 `directory` 和各项 `target` 实施模块查找与加载，诊断使用原始 `module`。取得实例和清单后沿用 `host.activate(manifest.name, instance, manifest.contributes, item.options)`。本轮未实现加载、激活循环或 CLI `--config` 接线。默认能力保留由测试消费者验证，真实启动联调待后续步骤。

**A05 组长本人验收与 ChatGPT 独立审核均待确认。** 本人可核对分支、head、tree 和干净工作树后执行配置独立测试，重点核查整份失败、禁用短路和相对路径。

## A05 验收及正式合并补记

下列时间均为北京时间。验收对象为 A05 已审 head `05360603dc555bc6c4900945e54c2b3dbe191a00`。

- **组长本人**于 2026-12-15 19:09:05 在 MacBook 核对分支、HEAD、tree 和干净工作树后，运行 `npm test -- tests/bootstrap/readPluginConfig.test.ts --reporter=verbose`。Vitest 5.0.5，1 文件 23/23，109 ms。覆盖整份失效、禁用短路、options、末尾斜杠和符号链接后接 `..`。本人运行范围为这 23 项。
- **ChatGPT 独立审核**通过。Linux x64、Node.js 22.24.0、npm 10.9.9。A04 基线 433/433，A05 全量 25 文件 456/456，配置 23/23、严格装配 6/6、严格宿主 22/22、注册表 12/12。类型检查、构建、独立导入和 CLI 字节对照通过。另验构建产物 4096 组组合，1296 组合法、2800 组整份回退，测试内置命令始终保留。另验 19 组配置路径和 16 次子进程读取。额外实验不计入 Vitest。
- **Codex 本轮复核**　GitHub [#13](https://github.com/arcflute/svg-editor-phase2/pull/13) 已由 arcflute 合入 `develop`。GitHub `mergedAt` 为 2026-12-15 21:11:31，Git 提交时间为 21:11:30。[正式合并提交](https://github.com/arcflute/svg-editor-phase2/commit/2f0c12f739fc3faa7a0a65bafd0d444b6073459d) 为 `2f0c12f739fc3faa7a0a65bafd0d444b6073459d`。第一父 `4b9289dfb6ef6450adbb48d036fec2cbd2aafc05`，第二父 `05360603dc555bc6c4900945e54c2b3dbe191a00`。tree `d9e9fd5ee234955bb8db6f16d1100b48037edf50` 与第二父一致，两者文件差异为空。
- 实际父基线独立检出后，`git fsck --full --strict`、`git diff --check HEAD^1 HEAD`、下表存量测试和 CLI 回放通过。A01 到 A05 均在 `origin/develop` 第一父链。原始 `final` 对象 `4181ae0f487f7a4d9e4937b5fdf1d1ada356d9de` 剥离为 `9a797701ca09756ccd634caa7d82cc9ce0ca34cd`，可从基线追溯。

## A06 · A 组长 · 按配置顺序加载插件

- 分支 `p2/A/06-plugin-loader` → `develop`，从已核实的 `origin/develop` 即 A05 合并点 `2f0c12f739fc3faa7a0a65bafd0d444b6073459d` 建立，无其他增量。依赖已合入的 A02–A05，无待合成员分支依赖。
- [实现及测试](https://github.com/arcflute/svg-editor-phase2/commit/9376e9cdaa820e904a4c1ca0afec6da4b1bf59cc) `9376e9cdaa820e904a4c1ca0afec6da4b1bf59cc`。本步仅改 `src/bootstrap/assembleConfiguredPlugins.ts`、`src/bootstrap/resolvePlugin.ts`、`tests/bootstrap/assembleConfiguredPlugins.test.ts` 和本交接。无 CLI、其他角色、依赖、锁文件和构建配置变化。
- 两库分页核对全部状态后，上次本人 [#13](https://github.com/arcflute/svg-editor-phase2/pull/13) 创建于 2026-12-15 16:48:15，本次最早允许时间为 2026-12-15 17:08:15。
- **本次 PR**　[#20](https://github.com/arcflute/svg-editor-phase2/pull/20) 创建于 2026-12-15 21:49:35，下一次最早允许新建于 2026-12-15 22:09:35。首次回读 OPEN、非草稿，base 为上述父基线，head 为首次交接 `712638e7d45c2866d2e05fc0cbe3b723b35ab55c`。4 个文件与本地一致，0 个检查任务、0 条提交状态，聚合 pending，无可见 CI。

### 组合根调用

```ts
import { readPluginConfig } from './bootstrap/readPluginConfig.js';
import { assembleConfiguredPlugins } from './bootstrap/assembleConfiguredPlugins.js';

// host 已绑定默认能力使用的注册表。file 可为 undefined。
const diagnostics = await assembleConfiguredPlugins(host, readPluginConfig(file));
for (const message of diagnostics) report(message);
```

构建后从 `dist/bootstrap/assembleConfiguredPlugins.js` 导入。返回 `Promise<readonly string[]>`，装配端不打印或退出。上述相对导入以 `dist/` 为起点。调用者一次输出每条诊断，然后继续启动。尚未接入真实 CLI `--config`。

### 课程第 6 节与本步工程选择

- **题面行为**　A05 的 absent 和空表静默结束，invalid 仅返回原有的 `error: invalid plugin config`。禁用项在 A05 已剔除。对合法列表逐项定位、等待模块求值，再调用同一 `host.activate(name, instance, contributes, item.options)`。不并发预取，不去重。保留 this、嵌套对象引用、缺省与显式 null、false、0、空串。相同 URL 可命中 Node 模块缓存，每个启用项仍独立激活。
- **定位**　诊断取原 `item.module`，仅把换行符替换为空格。相对路径用 A05 产生的绝对 `target`，文件以真实路径转 URL，向上取最近清单并拒绝宿主根清单。目录包读取自己的 package.json，优先通过包名自引用按 exports 选根入口，否则要求 main 指向确切的包内相对文件，不猜扩展名。拒绝越出包根的入口。空格、中文、#、% 均用真实文件验证。
- **包名**　裸包、作用域包及子路径从 `config.directory` 依 Node ESM 的 import 条件及 exports 约束解析。用 `findPackageJSON` 定位包清单，无须公开 package.json 子路径。另验未设 exports 的 main 包。实测本机 Node 22 默认忽略 `import.meta.resolve` 的第二参数，因此只在同步解析本请求时用 [registerHooks](https://nodejs.org/api/module.html#moduleregisterhooksoptions) 指定父 URL，在 finally 注销后才导入。仅在根查找报缺失时用 `createRequire(...).resolve.paths` 辅助检查目录项和断链，不用 require 选择入口。
- **失败分类**　确认顶层目标不存在才给 `error: plugin not found: <module>`。模块成功导入而没有 default 时给 `error: plugin has no default export: <module>`。工程选择为损坏的包清单或 name、非法入口、未公开子路径、断链、非法默认实例、依赖缺失、依赖或入口求值失败统一给 `error: plugin failed to load: <module>`。即使求值抛出的异常带有缺失模块错误码也按加载失败处理。默认实例必须是有可调用 activate 的非数组对象。
- **共享宿主**　清单的 contributes 原样交给 A03，声明无效或不匹配、激活异常、重复注册与 Promise 拒绝沿用 [ADR-01](./ADR-01-manifest-validation.md) 和 A03-R1。宿主调用在加载异常处理之外，每项失败只保留一条原诊断，后续项继续。注册回滚不撤销模块求值或插件自身的外部副作用。

### Codex 在 MacBook 的实测

macOS 26.6 arm64，Node.js v22.24.0、npm 10.9.9、Vitest 5.0.5。用独立副本测父基线，另从实现提交全新检出执行 `npm ci` 和 `npm test`，测试前后均无 dist，全量通过、工作树干净。加载测试在临时目录自行编译，使用真实 Node、临时 ESM 包、A02 注册表、A03 宿主与测试守卫。

| 命令 | A05 合并点 | A06 实现 |
|---|---|---|
| `npm ci`、`npm run typecheck`、`npm run build` | 通过 | 通过 |
| `NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/bootstrap/assembleConfiguredPlugins.test.ts --reporter=verbose` | 尚无 | 10/10 |
| `npm test -- tests/bootstrap/readPluginConfig.test.ts --reporter=verbose` | 23/23 | 23/23 |
| `NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/bootstrap/assembleCodePlugins.test.ts` | 6/6 | 6/6 |
| `NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/host/PluginHost.test.ts` | 22/22 | 22/22 |
| `npm test -- tests/registry/PluginRegistry.test.ts` | 12/12 | 12/12 |
| `npm test` | 25 文件 456/456 | 26 文件 466/466 |
| `git diff --check`、文件范围和敏感信息检查 | 基线差异检查通过 | 通过 |

- 独立导入真实 dist 退出 0、双流为空。另在不同 cwd 运行 3 组严格模式子进程，均退出 0。P、非法 Q、R 仅报一次配置错误，求值记录为空，stdout 为 `ready`。P、禁用 D、R 按序求值并激活 P 和 R，stderr 为空。连续顶层缺失、依赖缺失、激活抛错时依次得到 not found、failed to load、failed to activate 各一条，R 复用已撤销名称。后两组 stdout 均为 `ready 0 false`。默认命令来自测试消费者。
- 父基线和实现均用 `printf '%s\n' init 'create rect r1 10 20 100 50 red' tree undo tree redo tree | node dist/bootstrap/main.js` 的相同输入字节回放原 CLI。退出 0、stderr 为空，树正文 49/0/49 字节且首尾一致，stdout 303 字节，SHA-256 `011c30b29639e33b95c564f3b830f7a3a237c545b5161d600c62a1d1f99ae334`。

### 两轮自审、风险和待收件

1. **定位和清单**　最初 Vitest 源码转换下的临时包用例失败，同包在原生 Node 成功。改用临时编译后的原生模块，避免依赖仓库 dist。8 项通过后补测断链与 main 文件末尾斜杠，复现断链误报不存在、斜杠被规范化后误加载。改为检查链接本身并在真实路径转换前验证原 main。新增反例通过。另验两个配置目录的同名包各自生效、宿主根清单不被借用、import 条件优先于错误的 require 入口，禁用项零求值。
2. **顺序和失败边界**　用相同插件实例对照 A04 与 A06，清单不符、跨类暂存后抛错、重名及吞掉重名异常的逐字诊断和顺序一致。P 的实例不变，R 可复用两类名称。Promise 兑现值未二次读取，迟到写入被拒，下一项成功。删除测试中非空断言，显式检查每次激活记录，严格测试及全量复验通过。搜索并逐行核对生产模块，仅按入口 URL 动态导入、调用共享宿主，无具体插件映射、特殊分支、领域反向依赖或全局异常监听。未发现需改动 A02–A05 的问题。

**限制和待联调**　针对可信本地包和项目 Node 22 环境。同步解析钩子只在本次同步调用期间生效，未验证第三方加载钩子共存。无插件沙箱或执行超时。待接收 C 的命令注册与分派端口、D 的图形提供者与工厂端口、E 的属性事务和树展示端口及各自交接。A07 待授权后绑定四类正式类型、守卫、默认注册和 CLI 启动。真实插件及双装配接入证明留待后续。

**A06 组长本人验收与 ChatGPT 独立审核均待确认。** 本人可核对分支、HEAD、tree 和干净工作树后，运行表中严格模式 A06 测试，重点观察缺失与加载失败分类、失败后继续和默认命令。

## A06-R1 · A 组长 · 隔离 ESM 具名导出 then

- 沿用 [PR #20](https://github.com/arcflute/svg-editor-phase2/pull/20)，北京时间 2026-12-15 21:49:35 创建，`p2/A/06-plugin-loader` → `develop`。原父基线 `2f0c12f739fc3faa7a0a65bafd0d444b6073459d`，初审 head `e316cbd03b4937c82e59180ae09278bf1d8e847b`，tree `a31ecdf527e399083ea3012a84566401203bef80`。
- [R1 修复及测试](https://github.com/arcflute/svg-editor-phase2/commit/d46d428cb06d6d619f1381e6dc0402ba640b6f03) `d46d428cb06d6d619f1381e6dc0402ba640b6f03` 直接接在初审 head 后，仅改 `src/bootstrap/assembleConfiguredPlugins.ts`、`tests/bootstrap/assembleConfiguredPlugins.test.ts`，另提交本交接。原 A06 交接与测试数字按当时版本保留。
- **ChatGPT 初审反馈**　在 Linux x64 的 Node 22.24.0 和 22.15.0 上，旧版原测试均为 466/466，额外对照均有 3 项失败。临时验证副本采用静态命名空间包装后两端对照均为 4/4，22.24.0 原有回归通过。该实验与本机实测、对正式 R1 的复审分别记录。

### Codex 在 MacBook 的复现与修正

macOS 26.6 arm64、Node.js 22.24.0、npm 10.9.9。原 head 按锁安装并构建，原全量 26 文件 466/466 通过。原生动态导入兑现时会调用模块命名空间的可调用 `then`，发生在共享宿主收到实例前。同一附录脚本在旧版退出 1，修复后退出 0。

| 子进程 | 旧版实测 | R1 实测 |
|---|---|---|
| control | 退出 0，缺默认导出，p、r | 退出 0，缺默认导出，p、r |
| missing | 退出 13，顶层 await 未决，无结果输出 | 退出 0，缺默认导出，p、r |
| hasDefault | 退出 0，then 调用 1 次，误报缺默认导出，p、r | 退出 0，无诊断，p、q、r |
| throwingThen | 退出 0，then 调用 1 次，误报加载失败，p、r | 退出 0，无诊断，p、q、r |

R1 四组子进程 stderr 均为空，then 调用次数均为 0。前两组各只返回一次 `error: plugin has no default export: ./q`。五项新增 Vitest 用例先在旧实现得到 1 通过、4 失败（重导出同样退出 13），修复后 5/5。每组均断言实际激活顺序、注册顺序、诊断全文、调用次数、R 的命令执行结果及子进程输出。6 秒超时仅用于保护测试进程。

### 两轮自审及回归

1. **Promise 边界**　采纳并实测初审建议。只把已定位的文件 URL 经 `JSON.stringify` 转义后放进固定的 `export * as pluginNamespace from …` 语句，转为 Base64 的 data URL。包装模块只导出 pluginNamespace。同步取内部命名空间检查 default，不让它被再次 await 或作为异步函数的返回值。未改 A03-R1、插件实例或全局异常处理。
2. **加载语义**　新增重导出用例结合相对依赖、顶层 await、重复项，Q 只求值一次、激活两次，第二次只报重名，R 仍成功。另用真实 dist 在含中文、空格、#、%、问号和引号的目录验证同一入口的包名、导出别名和文件路径，求值一次、激活三次。星号重导出的 then 和默认实例上的 then 均未调用。import 条件、未公开子路径、options 引用和错误顺序验证通过。无需更改包定位或宿主。

- `npm ci`、`npm run typecheck`、`npm test`、`npm run build`、`git diff --check` 通过。按 A06 原交接中的独立测试路径复验，严格配置装配 15/15、配置读取 23/23、严格代码装配 6/6、严格宿主 22/22、注册表 12/12。全量 26 文件 471/471，较初审增加 5 项。
- dist 入口独立导入退出 0、双流为空。原 CLI 回放退出 0、stderr 空，树正文 49/0/49 字节且首尾相同，stdout 303 字节，SHA-256 `011c30b29639e33b95c564f3b830f7a3a237c545b5161d600c62a1d1f99ae334`。
- 单独复现新增用例可执行 `NODE_OPTIONS=--unhandled-rejections=strict npm test -- tests/bootstrap/assembleConfiguredPlugins.test.ts --reporter=verbose -t 'never calls a named then export'`。

**边界和待核项**　使用 Node 原生 data URL 模块，每个不同入口 URL 对应一个可缓存的包装模块。插件自身未决的顶层 await 仍可阻塞加载，未添加运行超时或隔离。未在本机发现可用的 Node 22.15.0，留待独立复核。A06 组长本人验收与 ChatGPT 对新 head 的复审均待确认。

## A 统一集成与验证
已在独立副本完成现有 PR 的整合、修复与双模式回归。详见 [交接与证据](INTEGRATION.md)。本条记录仅确认本地自动化结果，远端发布和人工验收单独核对。

## A06 验收与 A07–A10 集中交付

- 组长提供的验收记录显示，北京时间 2026-12-15 23:09:44 在 Mac 启动 A06-R1 严格测试，15/15，含五条具名 then 回归。ChatGPT 对同一 head 在 Linux 的 Node 22.15.0 和 22.24.0 各复核 471 项及额外 24 组。上述结果与 GitHub 站内检查分开。
- [#20 合并对象](https://github.com/arcflute/svg-editor-phase2/commit/704d519f6c2793fc790ad96afd1468b1f9528796) 为 `704d519f6c2793fc790ad96afd1468b1f9528796`，本轮从 Git 历史核实提交时间为北京时间 2026-12-15 23:36:26。双亲依次为 `2f0c12f739fc3faa7a0a65bafd0d444b6073459d`、`9e545b02e00fa4e3e26d5e8e1b56f06040f89679`，tree 为 `3c4c67187208f4aeb59fa094cfcbeb0209ee3cc9`。
- 本轮 Codex 在完整克隆的 `p2/A/submission` 上从 #30 汇合点继续。A07 绑定四类端口与 CLI，保留 D03-R1 和 E01-R1 提交。A08 核对五组独立包的接入边界。A09 复验真实回放、禁用、失败恢复与组合。A10 更新[总文档](../../README.md)、依赖图、指标、扩展及独立 F 演示依据。
- [验证记录与两轮自审](INTEGRATION.md)绑定源码 `ea0c777f7937c04c58118a3af62004dcffaf496b`。发布前在仓库根运行 `sh tools/verify.sh`，核对本次十条演示引用。远端同步、p2 附注标签以及组长对本次综合版本的确认留作独立操作。
