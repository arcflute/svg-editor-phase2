import { isPromise } from 'node:util/types';
import { CanvasCommand } from './CanvasCommand.js';
import { SaveCommand } from './SaveCommand.js';
import { ReadCommand } from './ReadCommand.js';
import { BackCommand } from './BackCommand.js';
import { FrontCommand } from './FrontCommand.js';
import { AddToCommand } from './AddToCommand.js';
import { UngroupCommand } from './UngroupCommand.js';
import { GroupCommand } from './GroupCommand.js';
import { CreateCommand } from './CreateCommand.js';
import { DeleteCommand } from './DeleteCommand.js';
import { HelpCommand } from './HelpCommand.js';
import { InitCommand } from './InitCommand.js';
import { MoveCommand } from './MoveCommand.js';
import { ScaleCommand } from './ScaleCommand.js';
import { SetCommand } from './SetCommand.js';
import { InputError } from './InputError.js';
import { ShowCommand } from './ShowCommand.js';
import { TreeCommand } from './TreeCommand.js';
import { UndoCommand } from './UndoCommand.js';
import { RedoCommand } from './RedoCommand.js';
import type { Command } from './Command.js';
import type { CommandExecutionContext, CommandNodeInfo, CommandParseContext } from './CommandContext.js';
import type { CommandDescription } from './CommandDescription.js';
import type { CommandExecutable, CommandProvider } from './CommandProvider.js';
import type { CommandToken } from './CommandToken.js';
import type { EditorSession } from './EditorSession.js';
import type { ShapeFactory } from '../domain/ShapeFactory.js';

interface CommandDefinition {
  readonly syntax: string;
  readonly description: string;
  readonly requiresDocument?: boolean;
  readonly parse?: (args: readonly CommandToken[]) => Command;
}

interface RegisteredCommand {
  readonly provider: CommandProvider;
  readonly syntax: string;
  readonly description: string;
  readonly requiresDocument: boolean;
}

export interface CommandDispatcherOptions {
  readonly commands?: readonly CommandProvider[];
  readonly readRoot?: () => CommandNodeInfo;
}

function isAsyncLike(value: unknown): boolean {
  if (isPromise(value)) {
    // Consume rejections and drop fulfillment values so late `then` hooks do not trigger unhandled rejections.
    void Promise.prototype.then.call(value, () => undefined, () => undefined);
    return true;
  }
  return value !== null && (typeof value === 'object' || typeof value === 'function') &&
    'then' in value && typeof value.then === 'function';
}

function isExecutable(value: unknown): value is CommandExecutable {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    'execute' in value && typeof value.execute === 'function';
}

function isStringArray(value: unknown): value is readonly string[] {
  if (!Array.isArray(value)) return false;
  for (let i = 0; i < value.length; i++) {
    if (!(i in value) || typeof value[i] !== 'string') return false;
  }
  return true;
}

function isProviderArray(value: CommandDispatcherOptions | readonly CommandProvider[]): value is readonly CommandProvider[] {
  return Array.isArray(value);
}

function freezeArgs(tokens: readonly CommandToken[]): readonly CommandToken[] {
  return Object.freeze(tokens.map(token => Object.freeze({ value: token.value, quoted: token.quoted })));
}

/** The sole command-name dispatch over legacy built-ins or explicitly registered providers. */
export class CommandDispatcher {
  readonly #definitions: ReadonlyMap<string, CommandDefinition>;
  readonly #providers: ReadonlyMap<string, RegisteredCommand> | undefined;
  readonly #providerDescriptions: readonly CommandDescription[] | undefined;
  readonly #readRoot: (() => CommandNodeInfo) | undefined;

  public constructor(
    private readonly session: EditorSession,
    private readonly factory: ShapeFactory,
    options?: CommandDispatcherOptions | readonly CommandProvider[],
  ) {
    this.#definitions = new Map<string, CommandDefinition>([
      ['init', { syntax: InitCommand.syntax, description: 'create an empty canvas', parse: args => InitCommand.parse(args) }],
      ['read', { syntax: ReadCommand.syntax, description: 'read SVG', parse: args => ReadCommand.parse(args) }],
      ['save', { syntax: SaveCommand.syntax, description: 'save SVG', requiresDocument: true, parse: args => SaveCommand.parse(args) }],
      ['canvas', { syntax: CanvasCommand.syntax, description: 'query or resize canvas', requiresDocument: true, parse: args => CanvasCommand.parse(args) }],
      ['create', { syntax: CreateCommand.syntax, description: 'create a shape', requiresDocument: true, parse: args => CreateCommand.parse(args, this.factory) }],
      ['delete', { syntax: DeleteCommand.syntax, description: 'delete a subtree', requiresDocument: true, parse: args => DeleteCommand.parse(args) }],
      ['move', { syntax: MoveCommand.syntax, description: 'translate a shape', requiresDocument: true, parse: args => MoveCommand.parse(args) }],
      ['scale', { syntax: ScaleCommand.syntax, description: 'scale geometry', requiresDocument: true, parse: args => ScaleCommand.parse(args) }],
      ['set', { syntax: SetCommand.syntax, description: 'set an attribute', requiresDocument: true, parse: args => SetCommand.parse(args) }],
      ['group', { syntax: GroupCommand.syntax, description: 'group existing shapes', requiresDocument: true, parse: args => GroupCommand.parse(args) }],
      ['ungroup', { syntax: UngroupCommand.syntax, description: 'ungroup a nested container', requiresDocument: true, parse: args => UngroupCommand.parse(args) }],
      ['addto', { syntax: AddToCommand.syntax, description: 'reparent a shape', requiresDocument: true, parse: args => AddToCommand.parse(args) }],
      ['front', { syntax: FrontCommand.syntax, description: 'move to front among siblings', requiresDocument: true, parse: args => FrontCommand.parse(args) }],
      ['back', { syntax: BackCommand.syntax, description: 'move to back among siblings', requiresDocument: true, parse: args => BackCommand.parse(args) }],
      ['tree', { syntax: TreeCommand.syntax, description: 'show document or subtree', requiresDocument: true, parse: args => TreeCommand.parse(args) }],
      ['show', { syntax: ShowCommand.syntax, description: 'show attributes and parent', requiresDocument: true, parse: args => ShowCommand.parse(args) }],
      ['help', { syntax: HelpCommand.syntax, description: 'show commands', parse: args => HelpCommand.parse(args, this.descriptions(), this.factory.descriptions()) }],
      ['undo', { syntax: UndoCommand.syntax, description: 'undo an edit', requiresDocument: true, parse: args => UndoCommand.parse(args) }],
      ['redo', { syntax: RedoCommand.syntax, description: 'redo an edit', requiresDocument: true, parse: args => RedoCommand.parse(args) }],
    ]);

    if (options !== undefined && (options === null || typeof options !== 'object')) {
      throw new InputError('invalid command dispatcher options');
    }
    const normalized: CommandDispatcherOptions = options === undefined
      ? {}
      : isProviderArray(options) ? { commands: options } : options;

    const readRoot = normalized.readRoot;
    if (readRoot !== undefined && typeof readRoot !== 'function') {
      throw new InputError('document root reader must be a function');
    }
    this.#readRoot = readRoot;

    const commands = normalized.commands;
    if (commands !== undefined) {
      const registered = this.registerProviders(commands);
      this.#providers = registered.providers;
      this.#providerDescriptions = registered.descriptions;
    } else {
      this.#providers = undefined;
      this.#providerDescriptions = undefined;
    }
  }

  public execute(tokens: readonly CommandToken[]): readonly string[] {
    const name = tokens[0]?.value;
    if (name === undefined) return Object.freeze([]);
    if (this.#providers !== undefined) return this.executeProvider(name, tokens.slice(1));
    const definition = this.#definitions.get(name);
    if (definition === undefined) throw new InputError(`unknown command: ${name}`);
    if (definition.parse === undefined) throw new InputError(`command not implemented yet: ${name}`);
    if (definition.requiresDocument) this.session.ensureDocument();
    return definition.parse(tokens.slice(1)).execute(this.session);
  }

  public descriptions(): readonly CommandDescription[] {
    if (this.#providerDescriptions !== undefined) return this.#providerDescriptions;
    return Object.freeze([...this.#definitions.values()].map(definition => Object.freeze({
      syntax: definition.syntax, description: definition.description, implemented: definition.parse !== undefined,
    })));
  }

  public names(): readonly string[] {
    return Object.freeze([...(this.#providers ?? this.#definitions).keys()]);
  }

  public has(name: string): boolean {
    return (this.#providers ?? this.#definitions).has(name);
  }

  private executeProvider(name: string, rawArgs: readonly CommandToken[]): readonly string[] {
    const entry = this.#providers!.get(name);
    if (entry === undefined) throw new InputError(`unknown command: ${name}`);
    if (entry.requiresDocument) this.session.ensureDocument();

    const parsed = this.parseWithScopedContext(name, entry.provider, freezeArgs(rawArgs));
    if (isAsyncLike(parsed)) throw new InputError(`command ${name} parse must be synchronous`);
    if (!isExecutable(parsed)) throw new InputError(`command ${name} parse must return a command`);

    const output = this.runWithScopedContext(parsed);
    if (isAsyncLike(output)) throw new InputError(`command ${name} execute must be synchronous`);
    if (!isStringArray(output)) throw new InputError(`command ${name} must return string lines`);
    return Object.freeze([...output]);
  }

  private parseWithScopedContext(name: string, provider: CommandProvider, args: readonly CommandToken[]): unknown {
    let open = true;
    const context: CommandParseContext = Object.freeze({
      commands: () => {
        if (!open) throw new InputError('command parse context is closed');
        return this.descriptions();
      },
      shapes: () => {
        if (!open) throw new InputError('command parse context is closed');
        return this.factory.descriptions();
      },
    });
    try {
      return provider.parse(args, context);
    } finally {
      open = false;
    }
  }

  private runWithScopedContext(executable: CommandExecutable): unknown {
    let open = true;
    const context: CommandExecutionContext = Object.freeze({
      root: () => {
        if (!open) throw new InputError('command execution context is closed');
        if (this.#readRoot === undefined) throw new InputError('document root reader is not configured');
        return this.#readRoot();
      },
    });
    try {
      return executable.execute(context);
    } finally {
      open = false;
    }
  }

  private registerProviders(providers: readonly CommandProvider[]): {
    readonly providers: ReadonlyMap<string, RegisteredCommand>;
    readonly descriptions: readonly CommandDescription[];
  } {
    if (!Array.isArray(providers)) throw new InputError('command providers must be an array');
    const entries = new Map<string, RegisteredCommand>();
    const descriptions: CommandDescription[] = [];
    for (const provider of providers) {
      if (provider === null || typeof provider !== 'object' || Array.isArray(provider)) {
        throw new InputError('invalid command provider');
      }
      const { name, syntax, description, requiresDocument, parse } = provider;
      if (typeof name !== 'string' || name.trim().length === 0) {
        throw new InputError('command name must not be empty');
      }
      if (entries.has(name)) throw new InputError(`duplicate command: ${name}`);
      if (typeof syntax !== 'string' || syntax.trim().length === 0) {
        throw new InputError(`command ${name} syntax must not be empty`);
      }
      if (typeof description !== 'string' || description.trim().length === 0) {
        throw new InputError(`command ${name} description must not be empty`);
      }
      if (requiresDocument !== undefined && typeof requiresDocument !== 'boolean') {
        throw new InputError(`command ${name} requiresDocument must be a boolean`);
      }
      if (typeof parse !== 'function') {
        throw new InputError(`command ${name} parse must be a function`);
      }
      entries.set(name, Object.freeze({
        provider,
        syntax,
        description,
        requiresDocument: requiresDocument === true,
      }));
      descriptions.push(Object.freeze({ syntax, description, implemented: true }));
    }
    return { providers: entries, descriptions: Object.freeze(descriptions) };
  }
}
