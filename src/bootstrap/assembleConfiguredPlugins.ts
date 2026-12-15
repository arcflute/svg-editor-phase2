import type { Plugin, PluginHost } from '../host/PluginHost.js';
import type { Category } from '../registry/Registration.js';
import type { PluginConfig } from './readPluginConfig.js';
import { resolvePlugin } from './resolvePlugin.js';

type Extensions = Record<Category, object>;

function isPlugin<T extends Extensions>(value: unknown): value is Plugin<T> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) &&
    'activate' in value && typeof value.activate === 'function';
}

async function load<T extends Extensions>(target: string, directory: string, label: string) {
  try {
    const entry = resolvePlugin(target, directory);
    if (!entry) return `error: plugin not found: ${label}`;
    // Only the wrapper crosses the promise boundary. A plugin may export a callable "then".
    const source = 'export * as pluginNamespace from ' + JSON.stringify(entry.url.href) + ';';
    const wrapper = 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
    const namespace: unknown = (await import(wrapper)).pluginNamespace;
    if (!namespace || typeof namespace !== 'object' || !('default' in namespace)) {
      return `error: plugin has no default export: ${label}`;
    }
    const plugin: unknown = namespace.default;
    if (!isPlugin<T>(plugin)) throw new TypeError('Invalid plugin instance');
    return { plugin, name: entry.name, contributes: entry.contributes };
  } catch {
    return `error: plugin failed to load: ${label}`;
  }
}

/** Resolve, evaluate and activate one item before starting the next. The caller owns output. */
export async function assembleConfiguredPlugins<T extends Extensions>(
  host: PluginHost<T>,
  config: PluginConfig,
): Promise<readonly string[]> {
  if (config.kind === 'invalid') return Object.freeze([config.diagnostic]);
  const diagnostics: string[] = [];
  if (config.kind === 'valid') {
    for (const item of config.plugins) {
      const label = item.module.replace(/[\r\n\u2028\u2029]/gu, ' ');
      const loaded = await load<T>(item.target, config.directory, label);
      const diagnostic = typeof loaded === 'string' ? loaded :
        host.activate(loaded.name, loaded.plugin, loaded.contributes, item.options);
      if (diagnostic !== undefined) diagnostics.push(diagnostic);
    }
  }
  return Object.freeze(diagnostics);
}
