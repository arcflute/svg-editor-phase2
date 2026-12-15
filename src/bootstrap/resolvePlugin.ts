import { lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { createRequire, findPackageJSON, isBuiltin, registerHooks } from 'node:module';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

interface PluginEntry {
  readonly url: URL;
  readonly name: string;
  readonly contributes: unknown;
}

// Node 22 ignores import.meta.resolve's parent argument without an experimental flag.
// Override the parent only for this synchronous lookup. No hook spans an import or await.
function resolveImport(id: string, parent: URL): URL {
  const hook = registerHooks({
    resolve(request, context, next) {
      if (request !== id || context.parentURL !== import.meta.url) return next(request, context);
      return next(request, { ...context, parentURL: parent.href });
    },
  });
  try {
    return new URL(import.meta.resolve(id));
  } finally {
    hook.deregister();
  }
}

function packageManifest(id: string, parent: URL): string | undefined {
  if (isBuiltin(id) || id.startsWith('#') || id.includes(':')) throw new Error('Invalid package identifier');
  try {
    // Only probe the package root. Neither exports, main nor any dependency runs here.
    return findPackageJSON(id, parent);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ERR_MODULE_NOT_FOUND') {
      // Confirm absence, including dangling links. These paths never select the entry or conditions.
      const root = id.split('/').slice(0, id.startsWith('@') ? 2 : 1).join('/');
      const paths = createRequire(parent).resolve.paths(root);
      if (paths?.every(folder => !lstatSync(join(folder, root), { throwIfNoEntry: false }))) return undefined;
    }
    throw error;
  }
}

function readManifest(path: string) {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path));
  const data: unknown = JSON.parse(text);
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      !('name' in data) || typeof data.name !== 'string' || !data.name.trim()) {
    throw new Error('Invalid package manifest');
  }
  return {
    name: data.name,
    contributes: 'contributes' in data ? data.contributes : undefined,
    main: 'main' in data ? data.main : undefined,
    exports: 'exports' in data ? data.exports : undefined,
  };
}

interface Location {
  readonly manifest: string;
  readonly url?: URL;
}

function locate(target: string, directory: string): Location | undefined {
  if (!isAbsolute(target)) {
    const parent = pathToFileURL(join(directory, 'package.json'));
    const manifest = packageManifest(target, parent);
    return manifest ? { manifest, url: resolveImport(target, parent) } : undefined;
  }

  const link = lstatSync(target, { throwIfNoEntry: false });
  if (!link) return undefined;
  const info = link.isSymbolicLink() ? statSync(target) : link;
  if (info.isDirectory()) return { manifest: join(target, 'package.json') };
  if (!info.isFile()) throw new Error('Invalid entry');

  const url = pathToFileURL(realpathSync.native(target));
  const manifest = findPackageJSON(url);
  if (!manifest || manifest === findPackageJSON(import.meta.url)) throw new Error('Missing plugin manifest');
  return { manifest, url };
}

// A directory cannot be imported directly. A package self-reference honors its exports.
function directoryEntry(root: string, manifest: ReturnType<typeof readManifest>): URL {
  if (manifest.exports != null) return resolveImport(manifest.name, pathToFileURL(join(root, 'package.json')));
  const main = manifest.main;
  if (typeof main !== 'string' || !main.trim() || isAbsolute(main)) throw new Error('Invalid main');
  const file = root + sep + main;
  if (!statSync(file).isFile()) throw new Error('Invalid entry');
  return pathToFileURL(realpathSync.native(file));
}

/** Only an absent top-level request returns undefined. A broken package is a load failure. */
export function resolvePlugin(target: string, directory: string): PluginEntry | undefined {
  const location = locate(target, directory);
  if (!location) return undefined;
  const root = realpathSync.native(dirname(location.manifest));
  const manifest = readManifest(location.manifest);
  const url = location.url ?? directoryEntry(root, manifest);
  const entry = realpathSync.native(fileURLToPath(url));
  const within = relative(root, entry);
  if (within === '..' || within.startsWith('..' + sep) || isAbsolute(within) || !statSync(entry).isFile()) {
    throw new Error('Invalid package entry');
  }
  return { url, name: manifest.name, contributes: manifest.contributes };
}
