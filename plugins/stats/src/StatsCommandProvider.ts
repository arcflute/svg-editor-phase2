import { StatsCommand } from './StatsCommand.js';
import type { CommandExecutable, CommandProvider, CommandToken } from './StatsPorts.js';

/** CommandProvider implementation for the optional stats command plugin. */
export class StatsCommandProvider implements CommandProvider {
  public readonly name = 'stats';
  public readonly syntax = 'stats';
  public readonly description = 'show shape statistics';
  public readonly requiresDocument = true;

  public parse(args: readonly CommandToken[]): CommandExecutable {
    if (args.length !== 0) {
      throw new Error(`usage: ${this.syntax}`);
    }
    return new StatsCommand();
  }
}
