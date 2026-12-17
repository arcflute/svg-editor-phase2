# @svgframe/plugin-dir

独立命令插件包，为 SVG 编辑器提供 `dir` 目录查看命令。插件采用 TypeScript 与 ESM（NodeNext），通过适配器模式隔离文件系统访问，不依赖仓库内核实现或全局安装器。

## 适配器模式结构与职责

| 模式角色 | 模块与类型 | 职责说明 |
|---|---|---|
| Target（目标接口） | `src/DirPorts.ts` · `DirectoryPort` | 声明中立的当前工作目录路径读取 `currentPath()` 与直接子项读取 `readEntries(path)` 契约，不暴露 Node 特定对象。 |
| Adaptee（被适配者） | `node:fs` (`readdirSync`)、`process.cwd()` | 提供底层操作系统目录枚举（`Dirent`）与进程当前工作目录路径。 |
| Adapter（适配器） | `src/NodeDirectoryAdapter.ts` · `NodeDirectoryAdapter` | 实现 `DirectoryPort`，调用 `readdirSync(path, { withFileTypes: true })` 将 `Dirent` 映射为冻结的 `DirectoryEntry` 并过滤 `.` / `..`。 |
| Client（调用方） | `src/DirCommand.ts` · `DirCommand`、`src/DirCommandProvider.ts` · `DirCommandProvider` | 仅依赖 `DirectoryPort` 执行分组排序、格式化与错误转换，可注入内存测试替身或真实适配器。 |

## 输出格式、排序与样例差异说明

- 不接收参数（多余参数抛出 `usage: dir`）；不依赖 SVG 文档（未 `init`/`read` 也可执行），不改变文档内容、dirty 状态、当前工作目录或 undo/redo 历史。
- 仅列出当前目录的直接子项，不递归展开；包含以 `.` 开头的隐藏项，不包含 `.` 和 `..`。
- 分组顺序：**目录（`[DIR]`）在前 → 普通文件（`[FILE]`）在后 → 符号链接（`[LINK]`）→ 其他特殊项（`[OTHER]`）**；各组内部按名称 Unicode 码点升序稳定排序。
- **格式与题面样例差异**：题面正文明确要求「目录和普通文件分别使用 `[DIR]`、`[FILE]` 标记，标记后用**两个空格**连接名称」，而题面示例片段中的 `[FILE] demo.svg` 仅显示了一个空格。本实现与所有测试均严格遵循正文规则，在每个标记后使用**两个空格**（如 `[DIR]  docs`、`[FILE]  demo.svg`）。
- 空目录输出 `(empty directory)`；读取失败抛出 `cannot read directory: <path>`（经 CLI 错误通道输出 `error: cannot read directory: <path>`），随后可继续执行其他命令。

## 符号链接与特殊项策略

- `NodeDirectoryAdapter` 使用 `readdirSync(path, { withFileTypes: true })` 读取目录项本身（等同 `lstat` 语义），**不追踪也不遍历符号链接的目标**，避免循环链接或断链导致的意外失败。
- 符号链接统一显示为 `[LINK]  <name>`，排在普通文件之后；FIFO、Socket、设备节点等其他特殊项统一显示为 `[OTHER]  <name>`，排在符号链接之后。

## 独立安装、构建与测试

在仓库根目录使用 Node.js 22.15+（22.x）与 npm 10+ 执行：

```sh
npm --prefix plugins/dir ci
npm --prefix plugins/dir run typecheck
npm --prefix plugins/dir test
```

仅构建产物到 `plugins/dir/dist/` 可运行 `npm --prefix plugins/dir run build`。入口文件为 `dist/index.js`，类型声明为 `dist/index.d.ts`。

## 装配与交接状态

- `package.json` 声明 `"contributes": { "commands": ["dir"] }`。
- 默认导出 `DirPlugin` 实例，`activate(context, options)` 支持通过 `options.directory` 注入自定义 `DirectoryPort` 或 `options.cwd` 覆盖目录；默认使用 `new NodeDirectoryAdapter()`（读取进程当前 `process.cwd()`）。
- 两种装配使用相同的包。用 `git diff --name-status p2/demo-final/dir-code^ p2/demo-final/dir-code` 检查代码接入。将两处 `-code` 换成 `-config` 检查配置接入。
