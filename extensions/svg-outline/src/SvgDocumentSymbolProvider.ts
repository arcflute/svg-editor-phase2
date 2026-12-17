import { SaxesParser } from 'saxes';
import { DocumentSymbol, Range, SymbolKind, type DocumentSymbolProvider, type TextDocument } from 'vscode';

export class SvgDocumentSymbolProvider implements DocumentSymbolProvider {
  provideDocumentSymbols(document: TextDocument): DocumentSymbol[] {
    const source = document.getText();
    const roots: DocumentSymbol[] = [];
    const stack: DocumentSymbol[] = [];
    const parser = new SaxesParser({ xmlns: true });
    let isSvg = false;

    parser.on('opentag', tag => {
      const parent = stack.at(-1);
      if (!parent) isSvg = tag.local === 'svg';
      const id = tag.attributes.id?.value.trim();
      const label = id ? `${tag.name}#${id}` : tag.name;
      // saxes 的 position 是 > 后的 UTF-16 偏移。XML 属性中的 < 必须转义。
      const start = source.lastIndexOf('<', parser.position - 1);
      const opening = new Range(document.positionAt(start), document.positionAt(parser.position));
      const nameRange = new Range(
        document.positionAt(start + 1),
        document.positionAt(start + 1 + tag.name.length),
      );
      const kind = parent ? SymbolKind.Field : SymbolKind.Module;
      const symbol = new DocumentSymbol(label, '', kind, opening, nameRange);
      if (parent && stack.length > 1) parent.kind = SymbolKind.Namespace;
      (parent?.children ?? roots).push(symbol);
      stack.push(symbol);
    });

    parser.on('closetag', tag => {
      // 自闭合标签同样触发 closetag，下一项仍挂在原父节点下。
      const symbol = stack.pop();
      if (symbol && !tag.isSelfClosing) {
        symbol.range = new Range(symbol.range.start, document.positionAt(parser.position));
      }
    });

    try {
      parser.write(source).close();
    } catch {
      // XML 暂时不完整时，避免把半棵树交给大纲。
      return [];
    }
    return isSvg ? roots : [];
  }
}
