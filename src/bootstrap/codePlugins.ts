import type { CodePlugin } from './assembleCodePlugins.js';
import type { Extensions } from './editor.js';
import plugin0 from '../../plugins/stats/dist/index.js';
import manifest0 from '../../plugins/stats/package.json' with { type: 'json' };

export const plugins: readonly CodePlugin<Extensions>[] = [
  { plugin: plugin0, manifest: manifest0 },
];
