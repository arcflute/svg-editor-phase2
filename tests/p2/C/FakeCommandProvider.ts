import type { CommandParseContext } from '../../../src/application/CommandContext.js';
import type { CommandDescription } from '../../../src/application/CommandDescription.js';
import type { CommandExecutable, CommandProvider } from '../../../src/application/CommandProvider.js';
import type { CommandToken } from '../../../src/application/CommandToken.js';
import type { ShapeTypeDescription } from '../../../src/domain/ShapeTypeDescription.js';
import { FakeCommand } from './FakeCommand.js';

export interface FakeCommandParseRecord {
  readonly args: readonly CommandToken[];
  readonly commands: readonly CommandDescription[];
  readonly shapes: readonly ShapeTypeDescription[];
}

export interface FakeCommandProviderOptions {
  readonly name: string;
  readonly syntax: string;
  readonly description: string;
  readonly requiresDocument?: boolean;
  readonly readRoot?: boolean;
  readonly lines?: readonly string[];
  readonly onParse?: (args: readonly CommandToken[], context: CommandParseContext) => CommandExecutable | undefined;
}

/** Test double CommandProvider verifying receiver binding, argument forwarding, and parse context. */
export class FakeCommandProvider implements CommandProvider {
  readonly #marker = 'fake-provider-instance';
  readonly #readRoot: boolean;
  readonly #lines: readonly string[];
  readonly #onParse: FakeCommandProviderOptions['onParse'];
  readonly #parses: FakeCommandParseRecord[] = [];
  readonly #commands: FakeCommand[] = [];

  public name: string;
  public syntax: string;
  public description: string;
  public readonly requiresDocument?: boolean;

  public constructor(options: FakeCommandProviderOptions) {
    this.name = options.name;
    this.syntax = options.syntax;
    this.description = options.description;
    if (options.requiresDocument !== undefined) this.requiresDocument = options.requiresDocument;
    this.#readRoot = options.readRoot ?? false;
    this.#lines = Object.freeze([...(options.lines ?? [options.name])]);
    this.#onParse = options.onParse;
  }

  public get parses(): readonly FakeCommandParseRecord[] {
    return Object.freeze([...this.#parses]);
  }

  public get createdCommands(): readonly FakeCommand[] {
    return Object.freeze([...this.#commands]);
  }

  public parse(args: readonly CommandToken[], context: CommandParseContext): CommandExecutable {
    if (this.#marker !== 'fake-provider-instance') {
      throw new Error('receiver lost in FakeCommandProvider.parse');
    }
    this.#parses.push(Object.freeze({
      args,
      commands: context.commands(),
      shapes: context.shapes(),
    }));
    if (this.#onParse !== undefined) {
      const custom = this.#onParse(args, context);
      if (custom !== undefined) return custom;
    }
    const command = new FakeCommand({
      args,
      readRoot: this.#readRoot,
      lines: this.#lines,
    });
    this.#commands.push(command);
    return command;
  }
}
