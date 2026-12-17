import type { ShapeProvider } from '../../../src/domain/ShapeProvider.js';
import type { AttributeHandler } from './AttributePorts.js';
import { BoxFillHandler } from './BoxFillHandler.js';
import { BoxLabelHandler } from './BoxLabelHandler.js';
import { BoxProvider } from './BoxProvider.js';

interface Registration {
  register(category: 'shapes', name: 'box', implementation: ShapeProvider): void;
  register(category: 'attributes', name: 'box-fill' | 'box-label', implementation: AttributeHandler): void;
}

export default {
  activate(context: Registration, _options?: unknown): void {
    context.register('shapes', 'box', new BoxProvider());
    context.register('attributes', 'box-fill', new BoxFillHandler());
    context.register('attributes', 'box-label', new BoxLabelHandler());
  },
};
