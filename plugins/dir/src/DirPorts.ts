export type DirectoryEntryKind = 'directory' | 'file' | 'symlink' | 'other';

export interface DirectoryEntry {
  readonly name: string;
  readonly kind: DirectoryEntryKind;
}

/** Adapter Target interface isolating directory listing from OS filesystem APIs. */
export interface DirectoryPort {
  currentPath(): string;
  readEntries(path: string): readonly DirectoryEntry[];
}

export interface CommandToken {
  readonly value: string;
  readonly quoted: boolean;
}

export interface CommandExecutable {
  execute(context?: unknown): readonly string[];
}

export interface CommandProvider {
  readonly name: string;
  readonly syntax: string;
  readonly description: string;
  readonly requiresDocument?: boolean;
  parse(args: readonly CommandToken[], context?: unknown): CommandExecutable;
}

export interface CommandRegistration {
  register(category: 'commands', name: 'dir', implementation: CommandProvider): void;
}

export interface DirPluginOptions {
  readonly directory?: DirectoryPort;
  readonly cwd?: string | (() => string);
}
