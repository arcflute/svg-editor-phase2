import type { ShapeProvider } from '../../../src/domain/ShapeProvider.js';
import { BoxProvider } from './BoxProvider.js';

interface Registration {
  register(category: 'shapes', name: 'box', implementation: ShapeProvider): void;
}

export default {
  activate(context: Registration, _options?: unknown): void {
    context.register('shapes', 'box', new BoxProvider());
  },
};
