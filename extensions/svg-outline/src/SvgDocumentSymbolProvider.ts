import { SaxesParser } from 'saxes';
import { DocumentSymbol, SymbolKind, type DocumentSymbolProvider, type TextDocument } from 'vscode';

export class SvgDocumentSymbolProvider implements DocumentSymbolProvider {
  provideDocumentSymbols(document: TextDocument): DocumentSymbol[] {
    const roots: DocumentSymbol[] = [];
    const stack: DocumentSymbol[] = [];
    const parser = new SaxesParser({ xmlns: true });
    let startLine = 0;
    let isSvg = false;

    parser.on('opentagstart', () => {
      // saxes 读过标签名后的分隔符才触发事件。分隔符为换行时，标签名在上一行。
      startLine = parser.line - 1;
      if (parser.column === 0) startLine--;
    });

    parser.on('opentag', tag => {
      const parent = stack.at(-1);
      if (!parent) isSvg = tag.local === 'svg';
      const id = tag.attributes.id?.value.trim();
      const label = id ? `${tag.name}#${id}` : tag.name;
      const header = document.lineAt(startLine).range;
      const kind = parent ? SymbolKind.Field : SymbolKind.Module;
      const symbol = new DocumentSymbol(label, '', kind, header, header);
      if (parent && stack.length > 1) parent.kind = SymbolKind.Namespace;
      (parent?.children ?? roots).push(symbol);
      stack.push(symbol);
    });

    parser.on('closetag', () => {
      // 自闭合标签同样触发 closetag，下一项仍挂在原父节点下。
      const symbol = stack.pop();
      if (symbol) symbol.range = symbol.range.union(document.lineAt(parser.line - 1).range);
    });

    try {
      parser.write(document.getText()).close();
    } catch {
      // XML 暂时不完整时，避免把半棵树交给大纲。
      return [];
    }
    return isSvg ? roots : [];
  }
}
