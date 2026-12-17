import type { CommandExecutable, DirectoryEntry, DirectoryEntryKind, DirectoryPort } from './DirPorts.js';

const KIND_ORDER: Readonly<Record<DirectoryEntryKind, number>> = {
  directory: 0,
  file: 1,
  symlink: 2,
  other: 3,
};

const KIND_TAG: Readonly<Record<DirectoryEntryKind, string>> = {
  directory: '[DIR]',
  file: '[FILE]',
  symlink: '[LINK]',
  other: '[OTHER]',
};

function compareEntries(left: DirectoryEntry, right: DirectoryEntry): number {
  const rankDiff = KIND_ORDER[left.kind] - KIND_ORDER[right.kind];
  if (rankDiff !== 0) return rankDiff;
  if (left.name < right.name) return -1;
  if (left.name > right.name) return 1;
  return 0;
}

/** Client of DirectoryPort that sorts direct entries and formats lines without touching Node fs directly. */
export class DirCommand implements CommandExecutable {
  public constructor(private readonly directory: DirectoryPort) {}

  public execute(): readonly string[] {
    let targetPath = '.';
    try {
      const resolved = this.directory.currentPath();
      if (typeof resolved === 'string' && resolved.length > 0) targetPath = resolved;
    } catch {
      throw new Error('cannot read directory: .');
    }

    let rawEntries: readonly DirectoryEntry[];
    try {
      rawEntries = this.directory.readEntries(targetPath);
    } catch {
      throw new Error(`cannot read directory: ${targetPath}`);
    }

    const entries = rawEntries.filter(entry => entry.name !== '.' && entry.name !== '..');
    if (entries.length === 0) return Object.freeze(['(empty directory)']);

    const sorted = [...entries].sort(compareEntries);
    // Specification prose requires two spaces after every tag (e.g. "[DIR]  name", "[FILE]  name").
    return Object.freeze(sorted.map(entry => `${KIND_TAG[entry.kind]}  ${entry.name}`));
  }
}
