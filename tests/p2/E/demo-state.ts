import { isDeepStrictEqual } from 'node:util';
import { CommandDispatcher } from '../../../src/application/CommandDispatcher.js';
import { EditorSession } from '../../../src/application/EditorSession.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import { XmlSvgCodec } from '../../../src/infrastructure/XmlSvgCodec.js';

// Use memory so a failed save is reproducible without touching anyone's files.
const files = new Map<string, string>();
const factory = new ShapeFactory();
let count = 0;
const session = new EditorSession(factory, {
  resolve: path => path,
  read: path => files.get(path)!,
  writeAtomic(path, xml) {
    if (path === 'fail.svg') throw new Error('simulated write failure');
    files.set(path, xml);
  },
}, new XmlSvgCodec(factory), [{
  onDocumentState({ kind, current, baseline }) {
    const state = isDeepStrictEqual(current, baseline) ? '与基准一致' : '与基准不同';
    console.log(`${++count} ${kind}  当前=${current.nodes[0]?.shape.style.fill ?? '空'}  基准=${baseline.nodes[0]?.shape.style.fill ?? '空'}  ${state}`);
  },
}]);
const dispatcher = new CommandDispatcher(session, factory);
const run = (line: string) => dispatcher.execute(new Tokenizer().tokenize(line));
run('init');
run('create rect r 1 2 3 4 red');
run('save ok.svg');
run('set r fill blue');
const before = count;
try { run('save fail.svg'); }
catch (error) {
  if (!(error instanceof Error) || error.message !== 'cannot write file: fail.svg') throw error;
  console.log(`模拟保存失败，新增通知 ${count - before} 条，默认路径仍为 ${session.readDefaultPath()}`);
}
run('undo');
run('redo');
run('read ok.svg');
