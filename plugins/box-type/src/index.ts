import { BoxTypeLabel } from './BoxTypeLabel.js';

interface Registration {
  register(category: 'decorators', name: 'box-type-label', implementation: BoxTypeLabel): void;
}

export default {
  activate(context: Registration, _options?: unknown): void {
    context.register('decorators', 'box-type-label', new BoxTypeLabel());
  },
};
