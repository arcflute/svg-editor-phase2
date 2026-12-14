export type Category = 'shapes' | 'commands' | 'attributes' | 'decorators';

/** The only capability passed to a plugin. The host supplies the four concrete types. */
export interface Registration<T extends Record<Category, object>> {
  register<K extends Category>(category: K, name: string, implementation: T[K]): void;
}
