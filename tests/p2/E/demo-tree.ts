import { TreeCommand } from '../../../src/application/TreeCommand.js';
import type { TreeDecorator } from '../../../src/application/TreeDecorator.js';
import { TreeDecorators } from '../../../src/application/TreeDecorators.js';
import { createEditor } from '../../helpers/createEditor.js';

// Manual E03 demonstration. These labels are local to this session.
const { session, run } = createEditor();
run('init');
run('create g outer');
run('create text t 1 2 "你好" in outer');

const a: TreeDecorator = { decorate: node => node.id === 'outer' ? '[A]' : '' };
const b: TreeDecorator = { decorate: node => node.id === 'outer' ? '[B]' : '' };
for (const list of [[], [a, b], [b, a]]) {
  const command = TreeCommand.parse([], new TreeDecorators(list));
  console.log(command.execute(session).join('\n'));
}
