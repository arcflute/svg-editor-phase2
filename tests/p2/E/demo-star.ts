import { starEditor } from './starEditor.js';

const { run, tree, errors } = starEditor();
run('init');
run('create g card');
run('create rect r 1 2 3 4 red in card');
run('create text t 5 6 "标题" in card');

function show(title: string): void {
  console.log(title);
  console.log(tree().join('\n'));
}

show('1 新建图形');
run('save scene.svg');
show('2 保存成功');
run('set r fill blue');
show('3 修改矩形颜色');
try { run('save fail.svg'); }
catch (error) {
  if (!(error instanceof Error) || error.message !== 'cannot write file: fail.svg') throw error;
  show('4 模拟保存失败');
}
run('undo');
show('5 撤销回保存点');
run('redo');
show('6 重做');
if (errors.length) throw errors[0];
