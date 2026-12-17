# A 组长交接

**当前状态**　A01-R1 已完成四项修订和本地复验。组长已反馈 CLI 验收通过，待 ChatGPT 最终审核。详见文末 A01-R1 记录。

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
