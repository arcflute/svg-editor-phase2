# ADR-01 单插件的清单校验时机与失败处理

A03 采用，供后续总文档引用。实现见 [PluginHost](../../../src/host/PluginHost.ts) 和 [ContributionManifest](../../../src/host/ContributionManifest.ts)，验证见 [独立测试](../../../tests/host/PluginHost.test.ts)。

## 题面要求

Phase 2 第 6 节要求代码装配和配置装配共用注册与校验路径。按四类名称集合核对 `contributes`，缺省类别为空。同类重名、清单不符或激活失败时撤销当前插件的全部注册，保留已成功插件，允许继续加载。诊断遵守题面格式。

## 团队决策

**时机。** 两个入口都将已取得的实例、名称、声明和可选参数交给同一个 `PluginHost.activate`。每次独立创建 A02 stage。调用插件前复制声明，避免插件改写清单绕过校验。以实例方法同步调用，原样传入 options。插件拿到的冻结对象只有 `register`，调用结束立即关闭。只用 `stage.names` 读取本轮名字，逐类核对通过才一次提交，提交时沿用 A02 的重名复查。这样既能发现漏注册，也不会把其他插件的贡献算入本轮。

**声明。** 要求 `contributes` 是普通对象或空原型对象，允许 `{}`，整体缺失按非法结构处理。只接受四类自有数据属性，值须为无空洞的字符串数组。未知类别、访问器、同类重复名称和非法值均在调用插件前拒绝。名称必须是非空且非纯空白的字符串，保留原文、大小写和边界空白，跨类允许同名。比较和显示只对副本按 UTF-16 码元排序，保留实际登记顺序。显示为紧凑 JSON，固定按 shapes、commands、attributes、decorators 排列，转义行分隔符。

**运行时。** 拒绝非法类别及名称、数组、null 和非对象实现。宿主按类别注入同步类型守卫，以接口行为判断，只有显式返回 true 才通过。[组合根](../../../src/bootstrap/editor.ts)在登记时校验行为，冻结端口元数据并绑定回调接收者，避免插件稍后改名影响分派。图形创建与读回另查同步返回值、领域实例与请求 ID。宿主不会冻结、复制或回滚插件实例、options 及任意外部副作用。

**同步边界（A03-R1）。** 返回原生 Promise 时拒绝本批。宿主直接调用 `Promise.prototype.then`，即使实例遮蔽了 `then` 也能观察。成功和失败回调均返回 `undefined`，分别丢弃兑现值和拒绝原因。省略成功回调会把兑现值传给派生 Promise，可能再次读取并调用兑现后才添加的 `then`，让宿主自己引入未处理拒绝。其他带可调用 `then` 的返回值同样被拒绝，宿主不调用其 `then`。

此处理仅覆盖宿主能够正常挂接观察回调的原生 Promise。若插件篡改 `constructor` 或 `Symbol.species` 使原生方法无法挂接，或把拒绝的 Promise 藏在代理对象中，宿主无法保证处理该拒绝。注册回滚不提供进程级隔离。

## 诊断和优先级

宿主成功返回 `undefined`，失败返回一条完整诊断。调用方只需输出一次并继续下一个插件，不再添加前缀。按下列顺序处理。

1. 声明结构非法时跳过激活，使用清单不符格式，declared 为 `invalid`，registered 为四类空数组。
2. 首次注册错误立即关闭本批，优先于插件后续抛错、异步返回和名称差异。先校验参数与实现，再交给注册表查重。重名（含提交时竞争）返回 `error: duplicate registration: <category>/<name>`。捕获或修改异常不能恢复本批。
3. 无效注册、守卫或插件抛错、异步返回使用 `error: plugin failed to activate: <name> (<reason>)`。无效参数和异步返回的原因为 `invalid registration`、`asynchronous activation is not supported`。取 Error 消息或抛出的字符串，将换行转为空格、去除开头的 error 前缀。空消息、其他值或不可读取的异常用 `unknown error`。
4. 正常返回后逐类比较，缺项、多项或错类均返回 `error: plugin manifest mismatch: <name> (declared: …, registered: …)`。全匹配后才尝试提交。
