# Session 2 (`box-workflow`) 预期行为与复现说明

本目录仅将纯输入命令放在 [input.txt](input.txt) 中（无 `svg>` 提示符与示例输出）；工作目录隔离占位文件放在 [fixture/workdir.txt](fixture/workdir.txt)；预期行为单独保存在本文件中。

## 预期业务行为检查点（对照 `phase_cli_1.md` §4.4 与 §6.1 版本 B）

1. `init 800 600`：创建 800×600 画布。
2. `create box n1 120 100 160 60 "开始"` 与 `create box n2 520 100 160 60 "处理数据"`：
   - 生成复合图形 `box#n1` / `box#n2`（各含派生矩形 `<id>-rect` 与文本 `<id>-label`）。
3. `create line arrow1 280 130 520 130 black` 与 `group flowchart n1 n2 arrow1`：
   - 创建连接线并收编进 `g#flowchart`（3 个直接子节点）。
4. `move n2 0 100` 与 `undo`：
   - 容器语义整体平移 `box#n2`（连同子部件），一次 `undo` 完整恢复。
5. `set n2 fill #f5a623` 与 `set n2 label "处理数据 v2"` 及随后 `undo`：
   - `fill` 传播写到 `n2-rect` 的 `fill`，`label` 传播写到 `n2-label` 的 `text`，一次 `undo` 恢复原标题 `"处理数据"`。
6. `tree`：
   - 启用 `box-type-label` 树标签插件时，`g#n1` / `g#n2` 标题行应呈现 `(box)` 标注（如 `g#n1 (box)`）；若仅启用 `box` 而禁用树标签，或按 D/E 最终约定格式，以方式 A 与方式 B 启用完全相同插件集合/顺序/选项时**退出码、`stdout` 与 `stderr` 逐字节一致**为最终判据。
7. `save flowchart-box.svg`：
   - 保存为包含 8 个元素的 SVG（序列化为 `<g id="n1" data-kind="box">` 等），仅写入 `--fixture-dir` 复制出的隔离临时工作目录，不污染源仓目录。

> 说明：`plugins/box`（角色 D）与 `plugins/box-type` / `plugins/modified-star`（角色 E）不在角色 C 的分支范围内，因此本文件记录语义检查点而不臆测跨角色最终字面字节；A09 联调时由方式 A 与方式 B 双装配交叉对比定标。

## 复现命令

### 1. 当前 C06 阶段工具校验（用替身入口验证流程与单空格检出）

```sh
# 相同替身入口对 box-workflow 会话比对（预期退出码 0，MATCH）
node tools/replay/compare.mjs \
  --cmd-a-json '["node","-e","process.stdout.write(\"g#n1 (box)\\n\")"]' \
  --cmd-b-json '["node","-e","process.stdout.write(\"g#n1 (box)\\n\")"]' \
  --input tools/replay/sessions/box-workflow/input.txt \
  --fixture-dir tools/replay/sessions/box-workflow/fixture

# 单空格差异探测示例（"g#n1 (box)" vs "g#n1  (box)"，预期退出码 1，MISMATCH，byte offset 5）
node tools/replay/compare.mjs \
  --cmd-a-json '["node","-e","process.stdout.write(\"g#n1 (box)\\n\")"]' \
  --cmd-b-json '["node","-e","process.stdout.write(\"g#n1  (box)\\n\")"]' \
  --input tools/replay/sessions/box-workflow/input.txt \
  --fixture-dir tools/replay/sessions/box-workflow/fixture
```

### 2. A09 真实双装配对比命令（组长集成 `plugins/box`、`plugins/box-type`、`plugins/modified-star` 后）

```sh
npm run build
node tools/replay/compare.mjs \
  --cmd-a "node dist/bootstrap/main.js" \
  --cmd-b "node dist/bootstrap/main.js --config plugins.config.json" \
  --input tools/replay/sessions/box-workflow/input.txt \
  --fixture-dir tools/replay/sessions/box-workflow/fixture
```
