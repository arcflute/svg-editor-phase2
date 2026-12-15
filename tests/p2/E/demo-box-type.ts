import { boxScene } from './boxScene.js';

const { run, tree, editLabel, box, star, errors } = boxScene();
function show(title: string, lines = tree()): void {
  console.log(title);
  console.log(lines.join('\n'));
}

show('1 已保存，测试映射将 g#n1 视为 box');
editLabel();
show('2 修改文字，先注册类型再注册星号');
show('3 反向注册，查看 n1 子树', tree([star, box], 'n1'));
show('4 仅启用星号', tree([star], 'n1'));
run('undo');
show('5 撤销回保存点');
run('redo');
show('6 重做');
run('save changed.svg');
show('7 再次保存');
if (errors.length) throw errors[0];
