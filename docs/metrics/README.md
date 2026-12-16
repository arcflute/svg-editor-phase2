# 从 Git 历史核对源码行数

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
