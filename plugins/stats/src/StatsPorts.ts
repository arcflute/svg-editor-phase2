/** Read-only node projection shared across plugin boundaries; canvas root id is null. */
export interface NodeInfo {
  readonly id: string | null;
  readonly kind: string;
  readonly displayKind: string;
  readonly container: boolean;
  readonly children: readonly NodeInfo[];
}

export interface CommandToken {
  readonly value: string;
  readonly quoted: boolean;
}

export interface CommandExecutionContext {
  root(): NodeInfo;
}

export interface CommandExecutable {
  execute(context: CommandExecutionContext): readonly string[];
}

export interface CommandProvider {
  readonly name: string;
  readonly syntax: string;
  readonly description: string;
  readonly requiresDocument?: boolean;
  parse(args: readonly CommandToken[], context?: unknown): CommandExecutable;
}

export interface CommandRegistration {
  register(category: 'commands', name: 'stats', implementation: CommandProvider): void;
}
