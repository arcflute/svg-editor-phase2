# 从 Git 历史核对行数和圈复杂度

## 本次交付

[框架报告](framework.md)对应无插件演示父提交 `90b24cfc9fb65f3c016def656158827cc7e79629`。[完整报告](phase2.md)对应源码提交 `ea0c777f7937c04c58118a3af62004dcffaf496b`，此后只归档文档。使用下列命令输出到仓库外，可避免改写归档。用最终检出点替换候选号时，提交号会变化。测试与样例不计入生产代码，未分类的三项是回放工具，扩展单列。

```sh
node --experimental-strip-types tools/metrics/lines.ts --base final --head ea0c777f7937c04c58118a3af62004dcffaf496b --complexity --out ../phase2-check.md
```

## 复算圈复杂度

在仓库根目录使用 Node.js 22.15+，先用 `npm ci` 安装锁文件中的开发依赖。加上 `--complexity` 会加载 TypeScript 编译器，生成包含逐文件职责、行数和圈复杂度（CC）的清单。省略该选项时仅计算行数，无需安装依赖。

以下两个例子使用同一 `final` 基线。候选分别是 [D08 的插件实现](complexity.md) 和 [B06 的独立扩展](complexity-extension.md)。前者展示内核与插件变化，后者验证扩展不会改变 CLI 总数。两个试算版本均未代表最终集成结果。

```sh
node --experimental-strip-types tools/metrics/lines.ts --complexity --base final --head e317921768ca439d7589292f96eeafdd4a77c26b --out docs/metrics/complexity.md
node --experimental-strip-types tools/metrics/lines.ts --complexity --base final --head f3b3b0a6e95a179d9f47b8f64a9c01aace6268b2 --out docs/metrics/complexity-extension.md
```

### 核对计数方法

脚本只解析 Git 中的文本，不执行候选代码。按文件汇总有实现的函数个数与决定点个数，二者之和作为该文件的 CC。新增、删除文件在缺失一侧按零参与差值计算。各组先独立求和，再用候选总值减去基准总值。

- 普通函数、箭头函数、方法、构造器、访问器各计 1。嵌套函数独立计数。无实现的声明、重载签名、注释、字符串以及类型表达式不计。
- 每个 `if`（含 `else if`）、循环、`catch`、非默认 `case`、三元表达式各计 1。每处短路运算（`&&`、`||`、`??`）、对应的逻辑赋值及可选链 `?.` 各计 1。顶层只算决定点，不额外增加文件基数。默认参数本身、`else`、`default`、`finally` 不加分。
- 例如 `const read = x => x?.value ?? 0` 包含一个箭头函数和两个决定点，CC 为 3。语法解析出错时会报告 Git 提交、路径和位置，并保留原报告。该步骤不做跨文件类型检查。

### 联调完成后

组长确认本地已有目标提交，核对分组、未分类项和缺失职责。用实际集成提交替代候选，或在 `p2` 标签可用后运行下列命令。用输出中的同一对提交号按[架构图更新步骤](../../doc/p2/B/architecture-update.md)复核模块与装配，再将结果链接至总文档。

```sh
node --experimental-strip-types tools/metrics/lines.ts --complexity --base final --head p2 --map tools/metrics/groups.json --out docs/metrics/integrated.md
```

## 仅复算行数

[试算清单](lines.md) 比较 `final` 和 B05 交接提交。两个版本的 CLI 源码相同，新增的 VS Code 扩展单独列出。该清单用于验证计数方法，联调完成后需用实际集成提交重新生成。

## 运行

在仓库根目录运行。使用项目指定的 Node.js 22.15+ 和 Git 即可生成报告。Node 22.15 可能提示 Type Stripping 仍处于实验阶段。

```sh
node --experimental-strip-types tools/metrics/lines.ts --base final --head 12b7e1379dce5256687973b5fb14afb0c6d407f8 --out docs/metrics/lines.md
```

- `--base`、`--head` 接受本地可解析为提交的标签、分支、提交号或 Git 版本表达式。核对集成时可将候选改为实际的集成提交或已有的 `p2` 标签。
- `--repo` 指定另一份本地仓库，默认使用当前目录。只读取 Git 树和 blob，不切换分支，未提交的改动不会进入结果。
- `--map` 指定完整的分类 JSON，默认使用 [groups.json](../../tools/metrics/groups.json)。两个版本共用同一份规则。相对的映射和输出路径都以执行命令的目录为准。
- 省略 `--out` 时输出到终端。指定时请选用已有目录下的报告路径，成功后会覆盖同名文件。版本或映射无效时命令返回非零状态。

## 如何核对分类

以仓库根目录为起点，用正斜线分隔路径。末尾有斜线的规则匹配目录，其余规则精确匹配文件。最长匹配优先，区分大小写。下面是一份独立映射的例子。

```json
{
  "src/": "core",
  "src/bootstrap/": "assembly",
  "plugins/": "plugin",
  "extensions/": "extension"
}
```

默认映射逐项列出已知的内核目录，便于发现新增模块。内核包括领域、应用、CLI、基础设施、宿主和注册表，装配处负责启动和接线。插件按各包的生产源码统计。`extensions/` 始终单列。CLI 总行数只相加内核、装配处与插件三组。未匹配的源码列为「未分类」，需复核后补规则。

文件职责取自 [roles.json](../../tools/metrics/roles.json)，依据源码按路径维护。缺失的说明显示「待补充职责」。两个版本的文件路径、分类、行数和差值由脚本生成。清单中的长横线表示文件在该版本中不存在，数字 0 表示存在但内容为空。重命名按旧路径删除、新路径增加处理。

## 计数与排除

- 统计 TS、JS 及其 JSX、ESM 和 CommonJS 源文件的物理行，包含注释和空行。LF、CRLF 和 CR 各计一次，非空末行没有换行符时也计一行。行数增量是候选减基准，不能反映等行数替换的工作量。
- 先排除子模块、符号链接、`tools/metrics/` 和 `docs/metrics/`。排除第三方依赖、构建与覆盖率输出、声明、生成文件、测试和测试数据、常见工具配置及其他后缀。含 NUL 字节的源码视为二进制。完整规则见 [snapshot.ts](../../tools/metrics/snapshot.ts)。每个排除项只归入第一个命中的原因。
- 使用 UTF-8 路径及文本。单次 Git 批量输出上限为 128 MiB。要逐字节重现报告，请使用相同提交、脚本、职责表、分类规则及 Node.js 和 Git 版本。

## 自测

安装根目录锁定的开发依赖后运行以下命令。指标测试在临时仓库创建两次提交并验证结果，不修改项目的 Git 历史。

```sh
node node_modules/typescript/bin/tsc -p tools/metrics
node node_modules/vitest/vitest.mjs run --root tools/metrics
```
