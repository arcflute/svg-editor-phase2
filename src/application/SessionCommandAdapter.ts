import type { Command } from './Command.js';
import type { CommandExecutionContext } from './CommandContext.js';
import type { CommandExecutable } from './CommandProvider.js';
import type { EditorSession } from './EditorSession.js';

/** Adapts a Phase 1 Command instance to the CommandExecutable extension contract. */
export class SessionCommandAdapter implements CommandExecutable {
  public constructor(
    private readonly command: Command,
    private readonly session: EditorSession,
  ) {}

  public execute(_context: CommandExecutionContext): readonly string[] {
    return this.command.execute(this.session);
  }
}
