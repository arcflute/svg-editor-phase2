import { readFileSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, resolve, sep } from 'node:path';

export interface ConfiguredPlugin {
  /** Original spelling for diagnostics, even when target is an absolute path. */
  readonly module: string;
  readonly target: string;
  readonly options?: unknown;
}

const empty = Object.freeze([]);
const absent = Object.freeze({ kind: 'absent', plugins: empty });
const invalid = Object.freeze({ kind: 'invalid', plugins: empty, diagnostic: 'error: invalid plugin config' });

export type PluginConfig = typeof absent | typeof invalid | {
  readonly kind: 'valid';
  readonly directory: string;
  readonly plugins: readonly ConfiguredPlugin[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function targetFor(directory: string, name: string): string {
  const relative = name === '.' || name === '..' || name.startsWith('./') || name.startsWith('../');
  return relative ? resolve(directory, name) : name;
}

/** Read only the explicit config. No module lookup or activation happens here. */
export function readPluginConfig(file?: string, cwd?: string): PluginConfig {
  if (file === undefined) return absent;

  let data: unknown;
  let directory: string;
  try {
    // Let the filesystem reject invalid paths such as "config.json/" before normalization.
    const path = isAbsolute(file) ? file : `${cwd || '.'}${sep}${file}`;
    const text = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path));
    data = JSON.parse(text);
    // A symlink followed by ".." can reach a different parent than path.resolve predicts.
    directory = realpathSync.native(dirname(path));
  } catch {
    return invalid;
  }

  if (!isRecord(data) || !Object.hasOwn(data, 'plugins') || !Array.isArray(data.plugins)) return invalid;

  // Publish only after the entire list passes, so a bad suffix cannot run a valid prefix.
  const plugins: ConfiguredPlugin[] = [];
  for (const item of data.plugins) {
    if (!isRecord(item)) return invalid;
    if (Object.hasOwn(item, 'enabled')) {
      if (item.enabled === false) continue;
      if (item.enabled !== true) return invalid;
    }
    if (!Object.hasOwn(item, 'module') || typeof item.module !== 'string' || !item.module.trim()) return invalid;
    const entry = { module: item.module, target: targetFor(directory, item.module) };
    plugins.push(Object.freeze(Object.hasOwn(item, 'options') ? { ...entry, options: item.options } : entry));
  }
  return Object.freeze({ kind: 'valid', directory, plugins: Object.freeze(plugins) });
}
