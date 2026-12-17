import { CommandDispatcher } from '../application/CommandDispatcher.js';
import { boundCommands, type CommandBindings } from '../application/defaultCommands.js';
import type { CommandProvider } from '../application/CommandProvider.js';
import type { CommandNodeInfo } from '../application/CommandContext.js';
import type { TreeNodeView } from '../application/DocumentView.js';
import { EditorSession } from '../application/EditorSession.js';
import { ShapeFactory } from '../domain/ShapeFactory.js';
import { FileDocumentStore } from '../infrastructure/FileDocumentStore.js';
import { XmlSvgCodec } from '../infrastructure/XmlSvgCodec.js';
import { PluginHost, type Validators } from '../host/PluginHost.js';
import { PluginRegistry } from '../registry/PluginRegistry.js';
import type { Category } from '../registry/Registration.js';
import { assembleCodePlugins, type CodePlugin } from './assembleCodePlugins.js';
import { assembleConfiguredPlugins } from './assembleConfiguredPlugins.js';
import type { PluginConfig } from './readPluginConfig.js';

export type Extensions = {
  commands: CommandProvider;
  shapes: never;
  attributes: never;
  decorators: never;
};

function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

const validators: Validators<Extensions> = {
  commands(value, key): value is CommandProvider {
    const p = value as Partial<CommandProvider>;
    return p.name === key && text(p.syntax) && text(p.description) && typeof p.parse === 'function' &&
      (p.requiresDocument === undefined || typeof p.requiresDocument === 'boolean');
  },
  shapes: (_): _ is never => false,
  attributes: (_): _ is never => false,
  decorators: (_): _ is never => false,
};

function project(node: TreeNodeView): CommandNodeInfo {
  return Object.freeze({ id: node.shape.id, kind: node.shape.type, displayKind: node.shape.type,
    container: node.container, children: Object.freeze(node.children.map(project)) });
}

export async function createEditor(input: { code: readonly CodePlugin<Extensions>[] } | { config: PluginConfig }) {
  const registry = new PluginRegistry<Extensions>();
  const values = <K extends Category>(category: K): Extensions[K][] => registry.names(category).map(key => {
    const value = registry.get(category, key);
    if (!value) throw new Error('committed registration missing');
    return value;
  });
  let bindings: CommandBindings;
  const defaults = registry.begin();
  for (const command of boundCommands(() => bindings)) defaults.context.register('commands', command.name, command);
  defaults.commit();
  const host = new PluginHost(registry, validators);
  const diagnostics = 'code' in input
    ? assembleCodePlugins(host, input.code)
    : await assembleConfiguredPlugins(host, input.config);

  const factory = new ShapeFactory();
  const session = new EditorSession(factory, new FileDocumentStore(), new XmlSvgCodec(factory));
  bindings = { factory, session };
  const dispatcher = new CommandDispatcher(session, factory, {
    commands: values('commands'),
    readRoot: () => Object.freeze({ id: null, kind: 'svg', displayKind: 'svg', container: false,
      children: Object.freeze(session.readTree().nodes.map(project)) }),
  });
  return { dispatcher, diagnostics };
}
