import { isPromise } from 'node:util/types';
import { Shape } from '../domain/Shape.js';
import { InputError } from '../application/InputError.js';
import { TreeDecorators } from '../application/TreeDecorators.js';
import type { TreeDecorator } from '../application/TreeDecorator.js';
import type { DocumentStateObserver } from '../application/DocumentStateObserver.js';
import { AttributeHandlers } from '../application/AttributeHandlers.js';
import type { AttributeHandler } from '../application/AttributeHandler.js';
import { CommandDispatcher } from '../application/CommandDispatcher.js';
import { boundCommands, type CommandBindings } from '../application/defaultCommands.js';
import type { CommandProvider } from '../application/CommandProvider.js';
import type { CommandNodeInfo } from '../application/CommandContext.js';
import type { TreeNodeView } from '../application/DocumentView.js';
import { EditorSession } from '../application/EditorSession.js';
import { ShapeKinds } from '../domain/ShapeKinds.js';
import { registerDefaultShapes } from '../domain/defaultShapes.js';
import type { ShapeProvider } from '../domain/ShapeProvider.js';
import { ShapeFactory } from '../domain/ShapeFactory.js';
import { FileDocumentStore } from '../infrastructure/FileDocumentStore.js';
import { XmlSvgCodec } from '../infrastructure/XmlSvgCodec.js';
import { PluginHost, type Bindings, type Validators } from '../host/PluginHost.js';
import { PluginRegistry } from '../registry/PluginRegistry.js';
import type { Category } from '../registry/Registration.js';
import { assembleCodePlugins, type CodePlugin } from './assembleCodePlugins.js';
import { assembleConfiguredPlugins } from './assembleConfiguredPlugins.js';
import type { PluginConfig } from './readPluginConfig.js';

export type Extensions = {
  commands: CommandProvider;
  shapes: ShapeProvider;
  attributes: AttributeHandler;
  decorators: TreeDecorator;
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
  shapes(value, key): value is ShapeProvider {
    const p = value as Partial<ShapeProvider>;
    return p.type === key && typeof p.create === 'function' &&
      (p.readElement === undefined || typeof p.readElement === 'function') &&
      Array.isArray(p.parameters) && Array.from(p.parameters).every(param => param && text(param.name) &&
        text(param.attribute) && ['number', 'text', 'paint'].includes(param.kind) &&
        (param.optional === undefined || typeof param.optional === 'boolean'));
  },
  attributes(value): value is AttributeHandler {
    const p = value as Partial<AttributeHandler>;
    return typeof p.handles === 'function' && typeof p.apply === 'function';
  },
  decorators(value): value is TreeDecorator {
    const p = value as Partial<TreeDecorator>;
    return typeof p.decorate === 'function' &&
      (p.onDocumentState === undefined || typeof p.onDocumentState === 'function');
  },
};

// Shape results join a tree with private links. Reject foreign objects before touching the index.
function checkedShape(result: unknown, id: string): Shape {
  if (isPromise(result)) {
    void Promise.prototype.then.call(result, () => undefined, () => undefined);
    throw new InputError('shape provider must be synchronous');
  }
  if (!(result instanceof Shape) || result.id !== id) throw new InputError('invalid shape provider result');
  return result;
}

// Copy registration metadata only. Bind callbacks to the original instance so private fields
// and shared decorator/observer state keep their identity even across both loading modes.
const ports: Bindings<Extensions> = {
  commands(p) {
    return Object.freeze({ name: p.name, syntax: p.syntax, description: p.description,
      requiresDocument: p.requiresDocument ?? false, parse: p.parse.bind(p) });
  },
  shapes(p) {
    const create = p.create.bind(p);
    const read = p.readElement?.bind(p);
    const provider: ShapeProvider = {
      type: p.type, parameters: Object.freeze(p.parameters.map(param => Object.freeze({ ...param }))),
      ...(p.displayKind === undefined ? {} : { displayKind: p.displayKind }),
      ...(p.dataKind === undefined ? {} : { dataKind: p.dataKind }),
      create: (id, attributes, children) => checkedShape(create(id, attributes, children), id),
      ...(read && { readElement: context => checkedShape(read(context), context.id) }),
    };
    return Object.freeze(provider);
  },
  attributes: p => Object.freeze({ handles: p.handles.bind(p), apply: p.apply.bind(p) }),
  decorators: p => Object.freeze({ decorate: p.decorate.bind(p),
    ...(p.onDocumentState && { onDocumentState: p.onDocumentState.bind(p) }) }),
};

function project(node: TreeNodeView): CommandNodeInfo {
  return Object.freeze({ id: node.shape.id, kind: ShapeKinds.kindOf(node.shape), displayKind: node.shape.type,
    container: node.container, children: Object.freeze(node.children.map(project)) });
}

export async function createEditor(input: { code: readonly CodePlugin<Extensions>[] } | { config: PluginConfig },
  report: (message: string) => void = () => {}) {
  // Reject ambiguous XML mappings while the plugin can still be rolled back in full.
  const registry = new PluginRegistry<Extensions>(next => { new ShapeFactory(next.shapes); });
  const values = <K extends Category>(category: K): Extensions[K][] => registry.names(category).map(key => {
    const value = registry.get(category, key);
    if (!value) throw new Error('committed registration missing');
    return value;
  });
  let bindings: CommandBindings;
  const defaults = registry.begin();
  for (const command of boundCommands(() => bindings)) defaults.context.register('commands', command.name, command);
  registerDefaultShapes((name, provider) => defaults.context.register('shapes', name, provider));
  defaults.commit();
  const host = new PluginHost(registry, validators, ports);
  const diagnostics = 'code' in input
    ? assembleCodePlugins(host, input.code)
    : await assembleConfiguredPlugins(host, input.config);

  const factory = new ShapeFactory(values('shapes'));
  const labels = values('decorators');
  const observers = labels.filter((label): label is TreeDecorator & DocumentStateObserver =>
    typeof label.onDocumentState === 'function');
  const decorators = new TreeDecorators(labels, ShapeKinds.kindOf);
  const session = new EditorSession(factory, new FileDocumentStore(), new XmlSvgCodec(factory), observers,
    () => report('error: document state observer failed'));
  const attributes = new AttributeHandlers(values('attributes'), ShapeKinds.kindOf);
  bindings = { factory, session, attributes, decorators };
  const dispatcher = new CommandDispatcher(session, factory, {
    commands: values('commands'),
    readRoot: () => Object.freeze({ id: null, kind: 'svg', displayKind: 'svg', container: false,
      children: Object.freeze(session.readTree().nodes.map(project)) }),
  });
  return { dispatcher, diagnostics };
}
