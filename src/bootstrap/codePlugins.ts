import type { CodePlugin } from './assembleCodePlugins.js';
import type { Extensions } from './editor.js';
import plugin0 from '../../plugins/stats/dist/index.js';
import manifest0 from '../../plugins/stats/package.json' with { type: 'json' };
import plugin1 from '../../plugins/dir/dist/index.js';
import manifest1 from '../../plugins/dir/package.json' with { type: 'json' };
import plugin2 from '../../plugins/box/dist/index.js';
import manifest2 from '../../plugins/box/package.json' with { type: 'json' };
import plugin3 from '../../plugins/box-type/dist/index.js';
import manifest3 from '../../plugins/box-type/package.json' with { type: 'json' };
import plugin4 from '../../plugins/modified-star/dist/index.js';
import manifest4 from '../../plugins/modified-star/package.json' with { type: 'json' };

export const plugins: readonly CodePlugin<Extensions>[] = [
  { plugin: plugin0, manifest: manifest0 },
  { plugin: plugin1, manifest: manifest1 },
  { plugin: plugin2, manifest: manifest2 },
  { plugin: plugin3, manifest: manifest3 },
  { plugin: plugin4, manifest: manifest4 },
];
