# SVG Outline · 文件标记与原生大纲

在 VS Code 桌面版的资源管理器中，本地 `.svg` 文件显示 `[]`。扩展名忽略大小写。只有 `file:` 资源参与检查，目录、失效路径和非本地资源都跳过。标记只出现在文件旁，不传递到父目录。文件链接跟随目标判断。

将本地 SVG 作为文本打开后，资源管理器下方的“大纲”列出根元素、容器和叶子。含有非空 `id` 的节点显示为 `标签名#id`，其他节点只显示标签名。同名元素分别保留。

## 选择运行方式

只想试用时，可以直接安装已构建的 `svg-outline.vsix`。在 VS Code 的“扩展”视图点击右上角的“…”并选择“从 VSIX 安装”，选中本地安装包。安装后在普通窗口打开一个 SVG 文本文件。若要修改源码，建议直接用下面的开发宿主运行，避免同时载入安装版和开发版。

### 从源码启动和调试

在仓库根目录打开 PowerShell。使用 Node.js 22.15 或更高的 22.x、npm 10 或更高版本、VS Code 1.100 或更高的 1.x 版本。

```powershell
Set-Location .\extensions\svg-outline
npm.cmd ci
npm.cmd run check
code --new-window --extensionDevelopmentPath="$($PWD.Path)" .\tests\fixtures
```

`check` 依次做类型检查、Vitest 测试和编译。检查新窗口标题中是否有“扩展开发宿主”。若只看到了普通的 `fixtures` 窗口，在同一终端改用 `code --new-window --extensionDevelopmentPath="$($PWD.Path)" .\tests`，在新窗口展开 `fixtures`。等待扩展激活，打开 `navigation.svg`，将编辑器切换成“文本编辑器”。

要断点调试，先在扩展目录运行 `npm.cmd run build -- --sourceMap`，再用 `code --new-window .` 单独打开该目录。在 `src/extension.ts` 的 `activate` 函数或两个提供器的首行设置断点，按 F5 选择“SVG Outline · 打开测试样例”。[调试配置](.vscode/launch.json) 会打开 `tests`，展开 `fixtures` 选择样例。修改源码后重新编译并重启调试会话。

### 生成本地安装包

完成依赖安装和检查后，在 `extensions/svg-outline` 中执行以下命令。首次打包需要联网下载固定版本的 [VS Code 打包工具](https://code.visualstudio.com/api/working-with-extensions/publishing-extension#packaging-extensions)。

```powershell
npx.cmd --yes --package=@vscode/vsce@4.1.1 vsce package --skip-license --baseContentUrl https://github.com/arcflute/svg-editor-phase2/blob/develop/extensions/svg-outline/ --out ./dist/svg-outline.vsix
code --install-extension .\dist\svg-outline.vsix
code --list-extensions --show-versions | Select-String 'cyy251.svg-outline'
```

预期看到 `cyy251.svg-outline@1.0.0`。如需卸载，运行 `code --uninstall-extension cyy251.svg-outline`。本包供本地验收，仓库未提供扩展单独的许可证文件，打包时使用 `--skip-license`。构建结果放在 Git 忽略的 `dist/`。安装包包含编译入口、两个提供器、运行依赖 `saxes` 和 `xmlchars`、说明以及 `tests/fixtures` 中的演示文件。

| 目标 | 样例与操作 | 预期结果 |
| --- | --- | --- |
| 验证标记 | 对比 `example.svg`、`folder.svg`、`folder.svg/child.SVG`、`notes.txt` | 仅两个 SVG 文件有 `[]` |
| 验证层级 | 以文本方式打开 `outline.svg` | `g#flow` 中有嵌套分组和两个无 id 的同名矩形 |
| 验证跳转 | 点击 `navigation.svg` 的 `rect#start` | 光标落在第 3 行的标签名 |
| 验证恢复 | 在 `editing.svg` 副本中删除、补回文件末尾的 `>` | 大纲暂时清空，修复后恢复 |

仓库中的 [A.3 演示与设计说明](../../doc/p2/B/extension.md) 包含实测截图、注册过程、模式分析和旧代码的复用边界。

## B01 文件标记验收

在新开的扩展开发宿主中，先保持所有文件关闭，展开 `folder.svg`。确认资源管理器的徽章设置 `explorer.decorations.badges` 已启用。

| 资源 | 预期结果 |
| --- | --- |
| `example.svg` | 右侧显示 `[]`，悬停提示包含“SVG 文件” |
| `folder.svg` 目录 | 无标记 |
| `folder.svg/child.SVG` | 右侧显示 `[]` |
| `notes.txt` | 无标记 |

保留能看到上述四项的截图。原项目样例也可以用以下命令打开。检查三个 SVG 和文本文件的差异。

```powershell
code --new-window --extensionDevelopmentPath="$($PWD.Path)" ..\..\examples
git status --short -- ..\..\examples
```

如果启动前仓库样例目录干净，检查后也应无输出。文件装饰只查询路径和文件状态，不解析 SVG 内容。

## B02 大纲验收

1. 在普通 VS Code 窗口中用文本编辑器打开仓库的 `examples/flowchart.svg`，展开“大纲”，记录原来显示的内容。若已安装其他 XML 或 SVG 扩展，记录其影响。
2. 在扩展开发宿主中打开 `tests/fixtures/outline.svg`。若显示图像，右击编辑器标签页，选择“重新打开编辑器的方式”中的“文本编辑器”。
3. 展开资源管理器下方的“大纲”，按位置排序，逐级展开 `svg`、`g#flow` 和 `g#start`。检查下列结构并保留截图。

```text
svg
├─ g#flow
│  ├─ g#start
│  │  ├─ rect#box
│  │  └─ text
│  ├─ rect
│  └─ rect
└─ circle#end
```

4. 使用上面的仓库样例命令打开 `flowchart.svg`，检查 `g#flowchart` 下依次出现 `g#node1`、`g#node2` 和 `line#arrow1`。对比普通窗口的观察结果。

扩展通过 `registerDocumentSymbolProvider` 接入原生大纲，使用 `saxes` 解析编辑器当前文本。开始标签按顺序挂入父节点，结束标签退出当前层。自闭合标签也有对应的结束事件。

## B03 大纲源码定位

在扩展开发宿主中用文本编辑器打开 [navigation.svg](tests/fixtures/navigation.svg)，在“大纲”中展开 `svg` 和 `g#流程`。依次点击下面的节点，观察光标所在的标签。

| 节点 | 预期位置 |
| --- | --- |
| `rect#start` | 第 3 行的 `rect`，其 id 和其余属性分布在第 4、5 行 |
| `circle#终点` | 第 6 行的 `circle`，在“开始🚀”和 `</text>` 之后 |
| `rect#left`、`rect#right` | 第 7 行左、右两个不同的 `rect`，往返点击时光标在两处切换 |

每个符号的 `range` 从开始标签的 `<` 延伸到匹配的结束标签或自闭合标签的 `>` 之后。`selectionRange` 只覆盖开始标签里的完整标签名，包含可能的命名空间前缀。大纲里的 `#id` 用于区分节点。扩展把解析器的 UTF-16 偏移交给 `TextDocument.positionAt` 换算行列，由原生大纲负责跳转。

## B04 编辑刷新与 XML 恢复

在扩展开发宿主中，用**文本编辑器**打开 [editing.svg](tests/fixtures/editing.svg) 的临时副本。关闭自动保存，展开“大纲”里的 `svg` 和 `g#scene`。每步都等大纲刷新后再继续，全程无需保存或重启。

| 操作 | 预期结果 |
| --- | --- |
| 打开文件 | `g#scene` 下有 `rect#before`，点击后定位到第 3 行 |
| 把 `before` 改成 `after`，在整行 `<rect` 上方插入一个空行 | 原节点变为 `rect#after`，点击后定位到第 4 行 |
| 删除最后一个 `</svg>` 的 `>`，保留其余内容 | XML 残缺时大纲暂时清空，编辑器仍然可用 |
| 在编辑区按一次 `Ctrl+Z` 补回 `>` | 重新展开后看到 `rect#after`，点击仍定位到第 4 行 |

测试结束后关闭临时副本并放弃修改。若误入图像预览，右击标签页，选择“重新打开编辑器的方式”中的“文本编辑器”。

VS Code 请求文档符号时，扩展从 `document.getText()` 读取当前内容，包含尚未保存的编辑。每次独立构建符号树，已取消的请求跳过读取。遇到 XML 语法错误时丢弃本次构建的整棵树。下次请求会重新解析，修复后的名称和位置会一起更新。

## Mac 扩展宿主复验

在主仓库根目录完成 `sh tools/verify.sh` 后执行。只打开本仓库自带且已核查的临时样例，使用独立用户目录。不要把路径改成其他工作区。

```zsh
(
  set -eu
  VS_WORK=$(mktemp -d "${TMPDIR:-/tmp}/vsc-XXXXXX")
  echo "$VS_WORK"
  touch "$VS_WORK/.svg-host-test"
  cp -R extensions/svg-outline/tests/fixtures "$VS_WORK/fixtures"
  CODE="/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code"
  "$CODE" --user-data-dir="$VS_WORK/profile" --extensions-dir="$VS_WORK/no-extensions" --disable-extensions --disable-telemetry --disable-updates --disable-workspace-trust --skip-welcome --skip-release-notes --extensionDevelopmentPath="$PWD/extensions/svg-outline" --extensionTestsPath="$PWD/extensions/svg-outline/tests/host.cjs" --new-window "$VS_WORK/fixtures" > "$VS_WORK/run.log" 2>&1 || { tail -15 "$VS_WORK/run.log"; exit 1; }
  for i in {1..20}; do [[ -s "$VS_WORK/host-result.json" ]] && break; sleep 1; done
  cat "$VS_WORK/host-result.json"
)
```

查看 `host-result.json`。脚本通过开发宿主检查扩展激活、文件徽章提供器、原生符号命令返回的选择位置、未保存的重命名与移动、残缺 XML 及修复后恢复。实际徽章颜色、界面布局和点击跳转可按[演示与截图](../../doc/p2/B/extension.md)人工核对。
