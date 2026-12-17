import { SessionCommandAdapter } from './SessionCommandAdapter.js';
import type { Command } from './Command.js';
import type { CommandParseContext } from './CommandContext.js';
import type { CommandExecutable, CommandProvider } from './CommandProvider.js';
import type { CommandToken } from './CommandToken.js';
import type { EditorSession } from './EditorSession.js';

export type BuiltinCommandParser = (args: readonly CommandToken[], context: CommandParseContext) => Command;

export interface BuiltinCommandSpec {
  readonly name: string;
  readonly syntax: string;
  readonly description: string;
  readonly requiresDocument?: boolean;
  readonly parse: BuiltinCommandParser;
}

/** CommandProvider wrapper preserving Phase 1 Command parsers and descriptions. */
export class BuiltinCommandProvider implements CommandProvider {
  public readonly name: string;
  public readonly syntax: string;
  public readonly description: string;
  public readonly requiresDocument: boolean;
  readonly #parse: BuiltinCommandParser;
  readonly #session: () => EditorSession;

  public constructor(spec: BuiltinCommandSpec, session: EditorSession | (() => EditorSession)) {
    this.name = spec.name;
    this.syntax = spec.syntax;
    this.description = spec.description;
    this.requiresDocument = spec.requiresDocument === true;
    this.#parse = spec.parse;
    this.#session = typeof session === 'function' ? session : () => session;
  }

  public parse(args: readonly CommandToken[], context: CommandParseContext): CommandExecutable {
    return new SessionCommandAdapter(this.#parse(args, context), this.#session());
  }
}
