import { ModifiedStar } from './ModifiedStar.js';

interface Registration {
  register(category: 'decorators', name: 'modified-star', implementation: ModifiedStar): void;
}

export default {
  activate(context: Registration, _options?: unknown): void {
    context.register('decorators', 'modified-star', new ModifiedStar());
  },
};
