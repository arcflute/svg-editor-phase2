import { SaxesParser } from 'saxes';
import { isLegacySvgContainer } from './legacySvg.js';
import { ShapeFactory } from '../domain/ShapeFactory.js';
import { SvgDocument } from '../domain/SvgDocument.js';
import { DomainError } from '../domain/DomainError.js';
import { InputError } from '../application/InputError.js';
import type { Shape } from '../domain/Shape.js';
import type { ShapeProvider } from '../domain/ShapeProvider.js';
import type { ShapeReadContext } from '../domain/ShapeReadContext.js';
import type { ShapeElement } from '../domain/ShapeElement.js';
import type { SvgCodec } from '../application/SvgCodec.js';
import type { XmlElement } from './XmlElement.js';

interface ProviderSelection {
  readonly provider: ShapeProvider;
  readonly downgrade: string | undefined;
}

function validMarker(value: string): boolean {
  return value.trim().length > 0 && !/[\r\n\u0085\u2028\u2029]/u.test(value);
}

export class XmlSvgCodec implements SvgCodec {
  private static readonly namespace = 'http://www.w3.org/2000/svg';
  public constructor(
    private readonly factory: ShapeFactory,
    private readonly allowLegacyContainer: (elementName: string, dataKind: string) => boolean = isLegacySvgContainer,
  ) {}

  public decode(xml: string): Readonly<{ document: SvgDocument; warnings: readonly string[] }> {
    const root = this.parse(xml);
    if (root.name !== 'svg') throw new InputError('expected SVG root element');
    for (const name of Object.keys(root.attributes)) {
      if (!['width', 'height', 'viewBox'].includes(name)) throw new InputError(`unsupported SVG root attribute: ${name}`);
    }
    const width = this.number(root.attributes.width ?? '800', 'width');
    const height = this.number(root.attributes.height ?? '600', 'height');
    if (root.text.trim() !== '') throw new InputError('unexpected text in SVG root');
    if (root.attributes.viewBox !== undefined) {
      const box = root.attributes.viewBox.trim().split(/[\s,]+/).map(value => this.number(value, 'viewBox'));
      if (box.length !== 4 || box[0] !== 0 || box[1] !== 0 || box[2] !== width || box[3] !== height) {
        throw new InputError('unsupported viewBox: expected 0 0 width height');
      }
    }
    const reserved = new Set<string>();
    const reserve = (node: XmlElement): void => {
      const id = node.attributes.id;
      if (id !== undefined) {
        if (id.trim() === '') throw new InputError('id must not be empty');
        if (reserved.has(id)) throw new InputError(`id already exists: ${id}`);
        reserved.add(id);
      }
      node.children.forEach(reserve);
    };
    root.children.forEach(reserve);
    const counters = new Map<string, number>();
    const warnings: string[] = [];
    const construct = (node: XmlElement): Shape => {
      const dataKind = node.attributes['data-kind'];
      const selection = this.selectProvider(node.name, dataKind);
      let id = node.attributes.id;
      if (id === undefined) {
        let number = counters.get(node.name) ?? 1;
        do { id = `${node.name}${number++}`; } while (reserved.has(id));
        counters.set(node.name, number);
        reserved.add(id);
        warnings.push(`warning: assigned id ${id} to unnamed <${node.name}>`);
      }
      const rawAttributes: Record<string, string> = Object.create(null) as Record<string, string>;
      for (const [key, value] of Object.entries(node.attributes)) {
        if (key === 'id' || key === 'data-kind') continue;
        rawAttributes[key] = value;
      }
      let shape: Shape;
      if (selection.provider.readElement !== undefined) {
        const context: ShapeReadContext = Object.freeze({
          id,
          attributes: Object.freeze({ ...rawAttributes }),
          text: node.text,
          children: Object.freeze(node.children.map(construct)),
        });
        shape = selection.provider.readElement(context);
      } else {
        // Phase 1 parses the parent's scalar values and text before constructing children.
        const attributes = this.readGenericAttributes(selection.provider, node, id, rawAttributes);
        shape = this.factory.create(selection.provider.type, id, attributes, node.children.map(construct));
      }
      if (selection.downgrade !== undefined) {
        // Preserve Phase 1 validation order. Never discard an unrecognized marker on save.
        if (!shape.isContainer || !validMarker(selection.downgrade) ||
            this.allowLegacyContainer(node.name, selection.downgrade) !== true) {
          throw new InputError(`unsupported data-kind: ${selection.downgrade}`);
        }
        const warningId = id.replace(/[\r\n\u0085\u2028\u2029]/gu, ' ');
        warnings.push(`warning: imported ${selection.downgrade} ${warningId} as ordinary ${node.name}`);
      }
      return shape;
    };
    const document = new SvgDocument(width, height, root.children.map(construct));
    return Object.freeze({ document, warnings: Object.freeze(warnings) });
  }

  private selectProvider(elementName: string, dataKind: string | undefined): ProviderSelection {
    if (dataKind !== undefined && validMarker(dataKind)) {
      const specialized = this.factory.xmlProvider(elementName, dataKind);
      if (specialized !== undefined) return { provider: specialized, downgrade: undefined };
    }
    const provider = this.factory.xmlProvider(elementName);
    if (provider === undefined) {
      throw new DomainError('UNKNOWN_SHAPE_TYPE', `unknown shape type: ${elementName} (is the plugin loaded?)`);
    }
    return { provider, downgrade: dataKind };
  }

  private readGenericAttributes(provider: ShapeProvider, node: XmlElement, id: string,
    rawAttributes: Readonly<Record<string, string>>): Readonly<Record<string, string | number>> {
    const description = this.factory.describe(provider.type);
    const textParameter = description.parameters.find(parameter => parameter.kind === 'text');
    const numbers = new Set(description.parameters.filter(parameter => parameter.kind === 'number').map(parameter => parameter.attribute));
    numbers.add('stroke-width');
    const attributes: Record<string, string | number> = Object.create(null) as Record<string, string | number>;
    for (const [key, value] of Object.entries(rawAttributes)) {
      if (key === textParameter?.attribute) throw new InputError(`text content must be an XML text node: ${id}`);
      attributes[key] = numbers.has(key) ? this.number(value, key) : value;
    }
    if (textParameter !== undefined) attributes[textParameter.attribute] = node.text;
    else if (node.text.trim() !== '') throw new InputError(`unexpected text in <${node.name}>`);
    return attributes;
  }

  public encode(document: SvgDocument): string {
    const elements = document.roots.map(shape => this.writeElement(shape.toElement(), 1)).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="${XmlSvgCodec.namespace}" width="${document.width}" height="${document.height}" viewBox="0 0 ${document.width} ${document.height}">\n${elements}${elements ? '\n' : ''}</svg>\n`;
  }

  private parse(xml: string): XmlElement {
    const roots: XmlElement[] = [];
    const stack: XmlElement[] = [];
    const parser = new SaxesParser({ xmlns: true, defaultXMLVersion: '1.0', forceXMLVersion: true });
    parser.on('error', error => { throw new InputError(`invalid XML: ${error.message}`); });
    parser.on('doctype', () => { throw new InputError('DOCTYPE is not supported'); });
    parser.on('processinginstruction', () => { throw new InputError('XML processing instructions are not supported'); });
    parser.on('xmldecl', declaration => {
      if (declaration.version !== '1.0' || (declaration.encoding && declaration.encoding.toUpperCase() !== 'UTF-8')) {
        throw new InputError('only XML 1.0 with UTF-8 encoding is supported');
      }
    });
    parser.on('opentag', tag => {
      if (tag.uri !== '' && tag.uri !== XmlSvgCodec.namespace) throw new InputError(`unsupported namespace: ${tag.uri}`);
      const attributes: Record<string, string> = Object.create(null) as Record<string, string>;
      for (const attribute of Object.values(tag.attributes)) {
        if (attribute.uri === 'http://www.w3.org/2000/xmlns/') continue;
        if (attribute.uri !== '') throw new InputError(`unsupported attribute namespace: ${attribute.name}`);
        attributes[attribute.local] = attribute.value;
      }
      const node: XmlElement = { name: tag.local, attributes, children: [], text: '' };
      (stack.at(-1)?.children ?? roots).push(node);
      stack.push(node);
    });
    parser.on('closetag', () => { stack.pop(); });
    const append = (text: string): void => {
      const current = stack.at(-1);
      if (current !== undefined) current.text += text;
    };
    parser.on('text', append);
    parser.on('cdata', append);
    parser.write(xml).close();
    if (roots.length !== 1) throw new InputError('expected one SVG root element');
    return roots[0]!;
  }

  private writeElement(element: ShapeElement, depth: number): string {
    const indent = '  '.repeat(depth);
    const attributes = Object.entries(element.attributes).map(([name, value]) => `${name}="${this.escape(String(value))}"`).join(' ');
    const start = `${indent}<${element.name} ${attributes}`;
    if (element.text !== undefined) return `${start}>${this.escape(element.text)}</${element.name}>`;
    if (element.children.length === 0) return `${start}/>`;
    return `${start}>\n${element.children.map(child => this.writeElement(child, depth + 1)).join('\n')}\n${indent}</${element.name}>`;
  }

  private escape(value: string): string {
    if (/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(value)) {
      throw new InputError('value contains a character not allowed in XML 1.0');
    }
    return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;').replaceAll("'", '&apos;')
      .replaceAll('\r', '&#13;').replaceAll('\n', '&#10;').replaceAll('\t', '&#9;');
  }

  private number(value: string, name: string): number {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim()) || !Number.isFinite(Number(value))) {
      throw new InputError(`${name} must be a finite number`);
    }
    return Number(value);
  }
}
