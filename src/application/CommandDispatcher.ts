import { isPromise } from 'node:util/types';
import { InputError } from './InputError.js';
import { defaultCommandProviders } from './defaultCommands.js';
import type { CommandExecutionContext, CommandNodeInfo, CommandParseContext } from './CommandContext.js';
import type { CommandDescription } from './CommandDescription.js';
import type { CommandExecutable, CommandProvider } from './CommandProvider.js';
import type { CommandToken } from './CommandToken.js';
import type { EditorSession } from './EditorSession.js';
import type { ShapeFactory } from '../domain/ShapeFactory.js';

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

/** The sole command-name dispatch over registered CommandProvider instances. */
export class CommandDispatcher {
  readonly #providers: ReadonlyMap<string, RegisteredCommand>;
  readonly #descriptions: readonly CommandDescription[];
  readonly #readRoot: (() => CommandNodeInfo) | undefined;

  public constructor(
    private readonly session: EditorSession,
    private readonly factory: ShapeFactory,
    options?: CommandDispatcherOptions | readonly CommandProvider[],
  ) {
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

    const commands = normalized.commands ?? defaultCommandProviders(this.session, this.factory);
    const registered = this.registerProviders(commands);
    this.#providers = registered.providers;
    this.#descriptions = registered.descriptions;
  }

  public execute(tokens: readonly CommandToken[]): readonly string[] {
    const name = tokens[0]?.value;
    if (name === undefined) return Object.freeze([]);
    return this.executeProvider(name, tokens.slice(1));
  }

  public descriptions(): readonly CommandDescription[] {
    return this.#descriptions;
  }

  public names(): readonly string[] {
    return Object.freeze([...this.#providers.keys()]);
  }

  public has(name: string): boolean {
    return this.#providers.has(name);
  }

  private executeProvider(name: string, rawArgs: readonly CommandToken[]): readonly string[] {
    const entry = this.#providers.get(name);
    if (entry === undefined) throw new InputError(`unknown command: ${name}`);
    if (entry.requiresDocument) this.session.ensureDocument();

    const parsed = this.parseWithScopedContext(entry.provider, freezeArgs(rawArgs));
    if (isAsyncLike(parsed)) throw new InputError(`command ${name} parse must be synchronous`);
    if (!isExecutable(parsed)) throw new InputError(`command ${name} parse must return a command`);

    const output = this.runWithScopedContext(parsed);
    if (isAsyncLike(output)) throw new InputError(`command ${name} execute must be synchronous`);
    if (!isStringArray(output)) throw new InputError(`command ${name} must return string lines`);
    return Object.freeze([...output]);
  }

  private parseWithScopedContext(provider: CommandProvider, args: readonly CommandToken[]): unknown {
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
