import type { Plugin, PluginHost } from '../host/PluginHost.js';
import type { Category } from '../registry/Registration.js';

type Extensions = Record<Category, object>;

export interface CodePlugin<T extends Extensions> {
  readonly manifest: {
    readonly name: string;
    readonly contributes: { readonly [K in Category]?: readonly string[] };
  };
  readonly plugin: Plugin<T>;
  readonly enabled?: boolean;
  readonly options?: unknown;
}

/** Activate static instances in declaration order. The caller reports each diagnostic once. */
export function assembleCodePlugins<T extends Extensions>(
  host: PluginHost<T>,
  entries: readonly CodePlugin<T>[],
): readonly string[] {
  const diagnostics: string[] = [];
  for (const entry of entries) {
    if (entry.enabled === false) continue;
    const { manifest, plugin, options } = entry;
    const diagnostic = host.activate(manifest.name, plugin, manifest.contributes, options);
    if (diagnostic !== undefined) diagnostics.push(diagnostic);
  }
  return Object.freeze(diagnostics);
}
