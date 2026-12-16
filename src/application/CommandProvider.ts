import type { CommandExecutionContext, CommandParseContext } from './CommandContext.js';
import type { CommandToken } from './CommandToken.js';

/** Executable command object produced by a CommandProvider. */
export interface CommandExecutable {
  execute(context: CommandExecutionContext): readonly string[];
}

/** Kernel extension point for one registered command. */
export interface CommandProvider {
  readonly name: string;
  readonly syntax: string;
  readonly description: string;
  readonly requiresDocument?: boolean;
  parse(args: readonly CommandToken[], context: CommandParseContext): CommandExecutable;
}
