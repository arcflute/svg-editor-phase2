import plugin from '../../../plugins/box-type/src/index.js';
import { AttributeHandlers } from '../../../src/application/AttributeHandlers.js';
import { SetCommand } from '../../../src/application/SetCommand.js';
import { TreeCommand } from '../../../src/application/TreeCommand.js';
import type { TreeDecorator } from '../../../src/application/TreeDecorator.js';
import { TreeDecorators } from '../../../src/application/TreeDecorators.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import type { ShapeDescription } from '../../../src/domain/ShapeDescription.js';
import { starEditor } from './starEditor.js';

// Test substitutes for D's kind mapping and label handler. The document still contains ordinary groups.
const kindOf = (shape: ShapeDescription) => shape.type === 'g' && shape.id === 'n1' ? 'box' : shape.type;
const handlers = new AttributeHandlers([{
  handles: (node, attr) => node.kind === 'box' && attr === 'label',
  apply: (edit, node, _attr, value) => edit.setAllowed(node.id + '-label', 'text', value),
}], kindOf);

export function boxScene() {
  const { session, run, errors, star } = starEditor();
  const labels: TreeDecorator[] = [];
  plugin.activate({ register: (_category, _name, label) => labels.push(label) });
  if (labels.length !== 1) throw new Error('expected one type label');
  const box = labels[0]!;
  run('init');
  run('create g flowchart');
  run('create g n1 in flowchart');
  run('create rect n1-rect 120 100 160 60 red in n1');
  run('create text n1-label 140 135 "处理数据" in n1');
  run('create rect outside 1 2 3 4 blue');
  run('save base.svg');

  const editLabel = () => SetCommand.parse(
    new Tokenizer().tokenize('n1 label "处理数据 v2"'), handlers,
  ).execute(session);
  const tree = (order: readonly TreeDecorator[] = [box, star], id?: string) =>
    new TreeCommand(id, new TreeDecorators(order, kindOf)).execute(session);
  return { box, star, session, run, tree, editLabel, errors };
}
