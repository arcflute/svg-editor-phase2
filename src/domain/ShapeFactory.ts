import { DomainError } from './DomainError.js';
import { defaultShapeProviders } from './defaultShapes.js';
import type { Shape } from './Shape.js';
import type { ShapeProvider } from './ShapeProvider.js';
import type { ShapeTypeDescription } from './ShapeTypeDescription.js';

interface ProviderDefinition {
  readonly provider: ShapeProvider;
  readonly description: ShapeTypeDescription;
}

/** Central type-name dispatch over registered ShapeProvider instances. */
export class ShapeFactory {
  readonly #providerDefinitions: ReadonlyMap<string, ProviderDefinition>;
  readonly #providerDescriptions: readonly ShapeTypeDescription[];
  readonly #xmlProviders: ReadonlyMap<string, ShapeProvider>;

  /** Explicit providers replace the six default providers; an empty array leaves no registered types. */
  public constructor(providers: readonly ShapeProvider[] = defaultShapeProviders()) {
    const definitions = new Map<string, ProviderDefinition>();
    const descriptions: ShapeTypeDescription[] = [];
    const xmlProviders = new Map<string, ShapeProvider>();
    for (const provider of providers) {
      const type = provider.type;
      if (typeof type !== 'string' || type.trim().length === 0) {
        throw new DomainError('INVALID_SHAPE_PROVIDER', 'shape provider type must not be empty');
      }
      if (definitions.has(type)) throw new DomainError('DUPLICATE_SHAPE_PROVIDER', `duplicate shape provider: ${type}`);
      if (!Array.isArray(provider.parameters)) {
        throw new DomainError('INVALID_SHAPE_PROVIDER', `shape provider ${type} parameters must be an array`);
      }
      const displayKind = provider.displayKind ?? type;
      if (typeof displayKind !== 'string' || displayKind.trim().length === 0) {
        throw new DomainError('INVALID_SHAPE_PROVIDER', `shape provider ${type} display kind must not be empty`);
      }
      const dataKind = provider.dataKind;
      if (dataKind !== undefined && (typeof dataKind !== 'string' || dataKind.trim().length === 0)) {
        throw new DomainError('INVALID_SHAPE_PROVIDER', `shape provider ${type} data kind must not be empty`);
      }
      const xmlKey = `${displayKind}\u0000${dataKind ?? ''}`;
      if (xmlProviders.has(xmlKey)) {
        throw new DomainError('DUPLICATE_XML_PROVIDER', `duplicate XML provider: ${displayKind}${dataKind === undefined ? '' : ` (${dataKind})`}`);
      }
      xmlProviders.set(xmlKey, provider);
      const description: ShapeTypeDescription = Object.freeze({
        type,
        parameters: Object.freeze(provider.parameters.map(parameter => Object.freeze({ ...parameter }))),
      });
      definitions.set(type, Object.freeze({ provider, description }));
      descriptions.push(description);
    }
    this.#providerDefinitions = definitions;
    this.#providerDescriptions = Object.freeze(descriptions);
    this.#xmlProviders = xmlProviders;
  }

  public create(type: string, id: string, attributes: Readonly<Record<string, unknown>> = {}, children: readonly Shape[] = []): Shape {
    return this.providerDefinition(type).provider.create(id, attributes, children);
  }

  public describe(type: string): ShapeTypeDescription { return this.providerDefinition(type).description; }

  public descriptions(): readonly ShapeTypeDescription[] { return this.#providerDescriptions; }

  public xmlProvider(elementName: string, dataKind?: string): ShapeProvider | undefined {
    return this.#xmlProviders.get(`${elementName}\u0000${dataKind ?? ''}`);
  }

  private providerDefinition(type: string): ProviderDefinition {
    const definition = this.#providerDefinitions.get(type);
    if (definition === undefined) {
      throw new DomainError('UNKNOWN_SHAPE_TYPE', `unknown shape type: ${type} (is the plugin loaded?)`);
    }
    return definition;
  }
}
