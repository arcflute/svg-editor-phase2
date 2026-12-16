import { DirCommand } from './DirCommand.js';
import type { CommandExecutable, CommandProvider, CommandToken, DirectoryPort } from './DirPorts.js';

/** CommandProvider implementation for the optional dir command plugin. */
export class DirCommandProvider implements CommandProvider {
  public readonly name = 'dir';
  public readonly syntax = 'dir';
  public readonly description = 'list current directory';
  public readonly requiresDocument = false;

  public constructor(private readonly directory: DirectoryPort) {}

  public parse(args: readonly CommandToken[]): CommandExecutable {
    if (args.length !== 0) {
      throw new Error(`usage: ${this.syntax}`);
    }
    return new DirCommand(this.directory);
  }
}
