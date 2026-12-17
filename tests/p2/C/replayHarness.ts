import { argv, stderr, stdin, stdout } from 'node:process';
import type { CommandNodeInfo } from '../../../src/application/CommandContext.js';
import { CommandDispatcher } from '../../../src/application/CommandDispatcher.js';
import type { CommandProvider } from '../../../src/application/CommandProvider.js';
import type { TreeNodeView } from '../../../src/application/DocumentView.js';
import { EditorSession } from '../../../src/application/EditorSession.js';
import { registerDefaultCommands } from '../../../src/application/defaultCommands.js';
import { CliShell } from '../../../src/cli/CliShell.js';
import { ShapeFactory } from '../../../src/domain/ShapeFactory.js';
import { FileDocumentStore } from '../../../src/infrastructure/FileDocumentStore.js';
import { XmlSvgCodec } from '../../../src/infrastructure/XmlSvgCodec.js';
import dirPlugin from '../../../plugins/dir/src/index.js';
import statsPlugin from '../../../plugins/stats/src/index.js';

function toCommandNodeInfo(node: TreeNodeView): CommandNodeInfo {
  const kind = node.shape.type;
  return Object.freeze({
    id: node.shape.id,
    kind,
    displayKind: kind,
    container: kind === 'g' || kind === 'box',
    children: Object.freeze(node.children.map(toCommandNodeInfo)),
  });
}

function readSessionRoot(session: EditorSession): CommandNodeInfo {
  const tree = session.readTree();
  return Object.freeze({
    id: null,
    kind: 'svg',
    displayKind: 'svg',
    container: true,
    children: Object.freeze(tree.nodes.map(toCommandNodeInfo)),
  });
}

function parseHarnessFlags(rawArgs: readonly string[]): { readonly disablePlugins: boolean } {
  let disablePlugins = false;
  for (let i = 0; i < rawArgs.length; i++) {
    const flag = rawArgs[i];
    if (flag === '--disable-plugins') {
      disablePlugins = true;
    } else if (flag === '--mode') {
      if (i + 1 >= rawArgs.length) throw new Error('missing value for --mode');
      i++;
    } else {
      throw new Error(`unknown harness option: ${flag}`);
    }
  }
  return { disablePlugins };
}

/** Test-only CLI harness combining Role C default commands, stats, and dir before A07 wires main.ts. */
async function main(): Promise<void> {
  const flags = parseHarnessFlags(argv.slice(2));
  const factory = new ShapeFactory();
  const session = new EditorSession(factory, new FileDocumentStore(), new XmlSvgCodec(factory));
  const commands: CommandProvider[] = [];

  registerDefaultCommands((_name, provider) => {
    commands.push(provider);
  }, session, factory);

  if (!flags.disablePlugins) {
    const context = {
      register(category: 'commands', _name: string, implementation: CommandProvider): void {
        if (category !== 'commands') {
          throw new Error(`unexpected plugin category: ${category}`);
        }
        commands.push(implementation);
      },
    };
    statsPlugin.activate(context as never);
    dirPlugin.activate(context as never);
  }

  const dispatcher = new CommandDispatcher(session, factory, {
    commands,
    readRoot: () => readSessionRoot(session),
  });
  const shell = new CliShell(stdin, stdout, stderr, dispatcher, false);
  await shell.run();
}

try {
  await main();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  stderr.write(`error: ${message}\n`);
  process.exitCode = 1;
}
