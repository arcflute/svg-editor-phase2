# Phase 2 集成验收

[返回运行指南](../../README.md) · [扩展前](../B/phase1-architecture.puml) · [扩展后](phase2.puml) · [最终指标](../../../docs/metrics/phase2.md)

## 从真实历史定位功能

所有成员的原提交随 33 个双亲合并点进入 develop。最终整合在其上保留历史，将早期 D03、E01 修复沿原提交合入，并补齐端口、组合根和真实包验证。演示分支单独展示接入差异，时间和作者对应集成人的复现实验。它们与成员的开发提交分别追溯。

| 里程碑 | 真实提交 | 复核内容 |
|---|---|---|
| VS Code 实践 | `6ff87d528a0d2a046d8c657d9886e2f5c6cdce8b` | #31，文件徽章、大纲、演示及复用分析 |
| 命令插件 | `428b85638746a6d02c89cda8ddfa20b40335edb3` | #27 至 #28，stats、dir 与目录适配 |
| 复合图形 | `3dd160cd1dac2f2bf24cb2003684cd562345c39d` | #16 至 #19，结构保护、读回和属性 |
| 树标签 | `7c4775d016c101224d0c023d019590dc8917c60a` | #8 和 #9，dirty 与类型并存 |
| 33 个 PR 汇合 | `72f02d87982bb5c4b43a711f031939f8e22ca09e` | #30 合入，含回放、指标和所有成员原提交 |
| 接入框架 | `817101a1589cc862ee41aa74bada402d957370de` | 沿 #7 构建框架后在汇合点接入，保留原双亲 |
| 双装配 | `d55fc928f913421994f2bf567b603bc5f668fd14` | 两入口启用五个包 |
| 运行时加固 | `a88928cd672902875567e515fd47b7195e905f59` | 冻结端口、形状返回值校验、统一编译产物 |
| 无可选包的复验父提交 | `90b24cfc9fb65f3c016def656158827cc7e79629` | 从 #7 衍生，内核与提交候选一致，见框架指标 |
| 验收源码 | `ea0c777f7937c04c58118a3af62004dcffaf496b` | 以下变更仅归档说明与指标 |

## 五组独立接入

每组两条普通提交共享一个真实父提交，父提交中没有本组包。代码侧只在包外修改 `src/bootstrap/codePlugins.ts`，配置侧只修改 `plugins.config.json`。下一组的公共父提交保留前一组包并启用两条入口。两边用完全相同的包目录树，和交付源码一致。新增包中的 package.json 定义导出、contributes 及脚本，锁文件固定依赖，tsconfig 限定编译输入，各包 README 与测试解释契约。box 另含 build.mjs，使产物引用同一个编译后的领域类。无根依赖元数据变更混入单包接入。

| 包 | 入口 | 父提交 | 接入提交 | 分支 |
|---|---|---|---|---|
| stats | code | `90b24cfc9fb65f3c016def656158827cc7e79629` | `4f1d936c0d2cf9e315b530f982040086d7db129b` | `p2/demo-final/stats-code` |
| stats | config | `90b24cfc9fb65f3c016def656158827cc7e79629` | `2b0a71cafc56b727bc3317e0d75517b0ead07617` | `p2/demo-final/stats-config` |
| dir | code | `1975b332f42519fb8ac781287d330ae5c8f3ae5d` | `904148ae23589b51d98f826e98ef611824c06bad` | `p2/demo-final/dir-code` |
| dir | config | `1975b332f42519fb8ac781287d330ae5c8f3ae5d` | `a811125eca4ce161c1d0fcdecb7f76c469c8a36e` | `p2/demo-final/dir-config` |
| box | code | `2017b0c52b8092ab3ad5f16fcc31d64f1bbda021` | `7625399739b11ed39e17c0fbe92feb524ae09b8d` | `p2/demo-final/box-code` |
| box | config | `2017b0c52b8092ab3ad5f16fcc31d64f1bbda021` | `99a20d7fa2cc4f143b4e4a493a9c2bddd3007eaa` | `p2/demo-final/box-config` |
| box-type | code | `f36c496763c8294bbddd907291a5ed5a14371b4b` | `2b62c949ac1efe052ade753b56c1e2dce0c455f6` | `p2/demo-final/box-type-code` |
| box-type | config | `f36c496763c8294bbddd907291a5ed5a14371b4b` | `48394f6b2a68b9cfd98f997b2c3156266706cf2c` | `p2/demo-final/box-type-config` |
| modified-star | code | `a6dd20f3e1d9fca9e118281b6bdd9a7cc405e54b` | `67e69f50e1b66b3fbba5bd77785a83a5055cf537` | `p2/demo-final/modified-star-code` |
| modified-star | config | `a6dd20f3e1d9fca9e118281b6bdd9a7cc405e54b` | `d1bde9f658a9b797fe67584ce7514c362243b306` | `p2/demo-final/modified-star-config` |

以下命令在有上述 Git 对象的完整仓库执行。将 C 设为其他行的接入 SHA 即可切换样本。每组最后一条命令应无输出。每条演示分支只构建已经出现的包，先运行根目录 npm ci，再逐包 npm ci 和 npm run build，最后运行根目录 npm run build。代码侧使用 --code，配置侧使用 --config plugins.config.json。

```sh
C=4f1d936c0d2cf9e315b530f982040086d7db129b
git diff --name-status "$C^" "$C"
git ls-tree "$C^" -- plugins/stats
git rev-parse "$C:plugins/stats" HEAD:plugins/stats
git diff --exit-code "$C^" "$C" -- src plugins ':(exclude)plugins/stats' ':(exclude)src/bootstrap/codePlugins.ts'
```

配置侧应额外把 `src/bootstrap/codePlugins.ts` 纳入无差异检查。检查 [resolvePlugin](../../../src/bootstrap/resolvePlugin.ts) 和 [assembleConfiguredPlugins](../../../src/bootstrap/assembleConfiguredPlugins.ts) 的 import、包定位与条件分支可见，加载器只依赖配置和包清单。具体静态包列表仅在代码入口。十个演示检出均独立安装、构建，在同一固定目录下按组回放，五对 stdout 相同，退出码 0 且 stderr 为空。

## 实际验证与取舍

在 macOS arm64、Node.js 22.24.0、npm 10.9.9 执行。各套件统计互相独立。运行 `sh tools/verify.sh` 复验仓库内自动化部分。

| 检查 | 结果 |
|---|---|
| 框架对照 | 40 文件 586 项，[无插件框架报告](../../../docs/metrics/framework.md)单列 |
| CLI 全量 | 50 文件 636 项，较初始整合 632 项增加 4 项端口回归 |
| 插件独立测试 | stats 6、dir 4、box 6、box-type 4、modified-star 3 |
| 回放比较器、指标、扩展 | 依次 5、19、31 项 |
| 兼容性外部对照 | final 与无参数模式下 19 条命令、6 种图形、错误流、保存与重读逐字节匹配。6,144 组 XML 的接受性、成功结果和首条错误无差异 |
| 扩展宿主 | 本机 VS Code 1.151.0 启动隔离开发宿主，确认激活、两项文件徽章提供器结果、原生符号位置（rect#start 第 3 行第 6 列）、无 id 文本、编辑后位置更新及残缺 XML 修复。截图来自 B 的原有演示，当前核验为自动化 |
| 依赖 | 对根与扩展的开发依赖 Vite 8.3.5 告警评估后锁定 8.3.7。CLI 无开发服务器入口。更新后两个项目和五个包的 npm audit 在本次查询时均为零项 |

[真实回放](../../../tools/replay/verify-integration.py)在相同目录重置输入文件后执行两条 CLI，日志在该目录外。以下各组退出 0，比较 stdout、stderr 和所有落盘文件。错误流中含有意输入的错误。

| 会话 | stdout 字节 | stderr 字节 | 文件检查 |
|---|---:|---:|---|
| phase1-basic | 1091 | 106 | demo.svg 413 字节，另用无插件模式核对 final |
| box-workflow | 900 | 0 | flowchart-box.svg 601 字节，保留两个 box |
| new-commands | 2279 | 47 | 固定目录含隐藏项，三次 dir 相同，未写入 |

[组合验证](../../../tools/replay/verify-modes.py)穷举 32 种启停组合，独立核对统计、目录、装饰结果与禁用标记。禁用所有可选项后，对照默认启动与基础会话。四次无效编辑均保留子节点和 redo。兼容模式的矩形创建、撤销、恢复为 49、0、49 字节，stdout 共 303 字节。

1. **失败路径自审**。重命名已登记的命令、从 create 或 readElement 返回拒绝的 Promise 均曾让消费者退出 1。保存名称及绑定后的方法，拒绝异步或错误 ID 的形状结果后，同样三组外部探针均退出 0，stats 与 tree 可继续执行。属性端口关闭、装饰器与观察者在严格模式下另测 28 项组合和 6 项端口用例。
2. **装配与复现自审**。npm 的源码入口曾混用两套领域类，导致 box 创建失败。统一用编译后的入口，再验证两条装配路径和无可选包框架。检查表明框架与提交候选的 src 只在代码插件表不同。修复仓库外任务包链接、过时说明，保留各人历史。各包的变动均在十条最终演示分支重新核对。

加载器只用于可信包。激活阶段回滚注册，无法回滚模块自身外部副作用。同步激活不能防止插件的顶层 await 永久挂起。VS Code 最终主题与点击效果可用[截图和演示步骤](../B/extension.md)现场复核。

## F 独立交付

[DSH Multi-Model Supervisor](https://github.com/pdker1/dsh-multimodel-supervisor) 的 main 快照为 `6ac861549bb38e07954778b1df9bdb89a7dd7ef8`，包版本 0.1.0，需要 Node.js ≥24.9.0 和 DSH 0.2.2-rc.5。它有独立安装环境，未加入 SVG 依赖图。可用[验收指南](https://github.com/pdker1/dsh-multimodel-supervisor/blob/6ac861549bb38e07954778b1df9bdb89a7dd7ef8/docs/ACCEPTANCE.md)演示任务计划与执行分工。

本轮只读比对 README、package.json、验收与[交接记录](https://github.com/pdker1/dsh-multimodel-supervisor/blob/6ac861549bb38e07954778b1df9bdb89a7dd7ef8/docs/HANDOFF.md)的 Git 对象。成员记录包含 53 项测试、SDK 与客户端渲染、隔离安装和卸载，以及本地 Web 首页与脚本 HTTP 200。真实模型协作、审查返工、费用与历史回放仍需独立授权及模型环境，本轮未接触凭据或发起模型请求。
