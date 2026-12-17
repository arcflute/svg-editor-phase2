import { readdirSync } from 'node:fs';
import type { DirectoryEntry, DirectoryEntryKind, DirectoryPort } from './DirPorts.js';

function classifyDirent(dirent: {
  isDirectory(): boolean;
  isFile(): boolean;
  isSymbolicLink(): boolean;
}): DirectoryEntryKind {
  if (dirent.isDirectory()) return 'directory';
  if (dirent.isFile()) return 'file';
  if (dirent.isSymbolicLink()) return 'symlink';
  return 'other';
}

/** Adapter bridging Node's filesystem APIs (`node:fs` + `process.cwd`) to DirectoryPort. */
export class NodeDirectoryAdapter implements DirectoryPort {
  public constructor(private readonly resolveCwd: () => string = () => process.cwd()) {}

  public currentPath(): string {
    return this.resolveCwd();
  }

  public readEntries(path: string): readonly DirectoryEntry[] {
    // Reading Dirent records does not follow symlinks or traverse link targets.
    const dirents = readdirSync(path, { withFileTypes: true });
    const entries: DirectoryEntry[] = [];
    for (const dirent of dirents) {
      if (dirent.name === '.' || dirent.name === '..') continue;
      entries.push(Object.freeze({ name: dirent.name, kind: classifyDirent(dirent) }));
    }
    return Object.freeze(entries);
  }
}
