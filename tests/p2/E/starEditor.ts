import plugin from '../../../plugins/modified-star/src/index.js';
import { CommandDispatcher } from '../../../src/application/CommandDispatcher.js';
import type { DocumentStateObserver } from '../../../src/application/DocumentStateObserver.js';
import { EditorSession } from '../../../src/application/EditorSession.js';
import { TreeCommand } from '../../../src/application/TreeCommand.js';
import type { TreeDecorator } from '../../../src/application/TreeDecorator.js';
import { TreeDecorators } from '../../../src/application/TreeDecorators.js';
import { Tokenizer } from '../../../src/cli/Tokenizer.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import { XmlSvgCodec } from '../../../src/infrastructure/XmlSvgCodec.js';

/** Substitute only the host registration and storage. Use the same instance for both E03 and E04. */
export function starEditor() {
  const registered: (TreeDecorator & DocumentStateObserver)[] = [];
  plugin.activate({
    register(category, name, instance) {
      if (category !== 'decorators' || name !== 'modified-star') throw new Error('unexpected contribution');
      registered.push(instance);
    },
  });
  if (registered.length !== 1) throw new Error('expected exactly one decorator');
  const files = new Map<string, string>();
  const errors: unknown[] = [];
  const factory = new ShapeFactory();
  const session = new EditorSession(factory, {
    resolve: path => path,
    read: path => {
      if (!files.has(path)) throw new Error('missing');
      return files.get(path)!;
    },
    writeAtomic(path, xml) {
      if (path === 'fail.svg') throw new Error('simulated write failure');
      files.set(path, xml);
    },
  }, new XmlSvgCodec(factory), registered, error => { errors.push(error); });
  const dispatcher = new CommandDispatcher(session, factory);
  const tokenizer = new Tokenizer();
  const decorators = new TreeDecorators(registered);
  const run = (line: string) => dispatcher.execute(tokenizer.tokenize(line));
  const tree = (id?: string) => new TreeCommand(id, decorators).execute(session);
  return { run, tree, session, errors, files, star: registered[0]! };
}
