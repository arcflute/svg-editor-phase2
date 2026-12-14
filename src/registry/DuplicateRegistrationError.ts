import type { Category } from './Registration.js';

export class DuplicateRegistrationError extends Error {
  public constructor(category: Category, name: string) {
    super(`duplicate registration: ${category}/${name}`);
    this.name = 'DuplicateRegistrationError';
  }
}
