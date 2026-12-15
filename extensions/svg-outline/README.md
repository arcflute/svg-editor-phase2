# SVG Outline · B01 文件标记

在 VS Code 桌面版的资源管理器中，本地 `.svg` 文件显示 `[]`。扩展名忽略大小写。只有 `file:` 资源参与检查，目录、失效路径和非本地资源都跳过。标记只出现在文件旁，不传递到父目录。文件链接跟随目标判断。

## 开发运行

在仓库根目录打开 PowerShell。使用 Node.js 22.15 或更高的 22.x、npm 10 或更高版本、VS Code 1.100 或更高的 1.x 版本。

```powershell
Set-Location .\extensions\svg-outline
npm.cmd ci
npm.cmd run check
code --new-window --extensionDevelopmentPath="$($PWD.Path)" .\tests\fixtures
```

`check` 依次做类型检查、Vitest 测试和编译。VS Code 会在新窗口加载 `dist/extension.js`，在启动完成后请求文件标记。修改源码后重新运行 `npm.cmd run check`，在扩展开发宿主中执行“开发人员: 重新加载窗口”。

## 人工验收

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
