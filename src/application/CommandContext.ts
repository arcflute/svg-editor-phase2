import type { CommandDescription } from './CommandDescription.js';
import type { ShapeTypeDescription } from '../domain/ShapeTypeDescription.js';

/** Read-only document node projection for command plugins (root id is null). */
export interface CommandNodeInfo {
  readonly id: string | null;
  readonly kind: string;
  readonly displayKind: string;
  readonly container: boolean;
  readonly children: readonly CommandNodeInfo[];
}

/** Scoped read-only metadata passed while parsing a registered command. */
export interface CommandParseContext {
  commands(): readonly CommandDescription[];
  shapes(): readonly ShapeTypeDescription[];
}

/** Scoped read-only document access passed while executing a registered command. */
export interface CommandExecutionContext {
  root(): CommandNodeInfo;
}
