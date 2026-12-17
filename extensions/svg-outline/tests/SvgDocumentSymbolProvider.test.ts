import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import type { DocumentSymbol, Range, SymbolKind, TextDocument } from 'vscode';
import { SvgDocumentSymbolProvider } from '../src/SvgDocumentSymbolProvider.js';

// 单元测试只替代宿主 API。解析 XML、构建 children 均走扩展代码。
vi.mock('vscode', () => ({
  SymbolKind: { Module: 1, Namespace: 2, Field: 7 },
  DocumentSymbol: class {
    children: DocumentSymbol[] = [];

    constructor(
      public name: string,
      public detail: string,
      public kind: SymbolKind,
      public range: Range,
      public selectionRange: Range,
    ) {}
  },
}));

function outline(text: string) {
  const lines = text.split(/\r\n?|\n/);
  const document = {
    getText: () => text,
    lineAt(line: number) {
      const value = lines[line];
      if (value === undefined) throw new RangeError('文档行号越界');
      const range = {
        start: { line, character: 0 },
        end: { line, character: value.length },
        union(other: Range) {
          return { start: this.start, end: other.end };
        },
      };
      return { range };
    },
  };
  return new SvgDocumentSymbolProvider().provideDocumentSymbols(document as TextDocument);
}

function tree(symbols: DocumentSymbol[]): unknown[] {
  return symbols.map(s => s.children.length ? [s.name, tree(s.children)] : s.name);
}

describe('SVG 原生大纲', () => {
  it('按源码顺序保留根、嵌套分组、无 id 的同名兄弟以及分组外的节点', async () => {
    const svg = await readFile(new URL('./fixtures/outline.svg', import.meta.url), 'utf8');
    expect(tree(outline(svg))).toEqual([
      ['svg', [
        ['g#flow', [['g#start', ['rect#box', 'text']], 'rect', 'rect']],
        'circle#end',
      ]],
    ]);
  });

  it('自闭合元素不吞掉后续同名节点，空 id 仅显示标签名', () => {
    const svg = '<svg id="画布"><g/><g id="右"/><g id=""/><g id="  "/></svg>';
    expect(tree(outline(svg))).toEqual([['svg#画布', ['g', 'g#右', 'g', 'g']]]);
  });

  it('仅显示 XML 元素，忽略声明、注释和 CDATA 中形似标签的文本', () => {
    const svg = '<?xml version="1.0"?><svg><!-- <path/> --><text><![CDATA[<g/>]]></text></svg>';
    expect(tree(outline(svg))).toEqual([['svg', ['text']]]);
  });

  it('保留命名空间前缀并解码 id 中的字符引用', () => {
    const svg = '<s:svg xmlns:s="http://www.w3.org/2000/svg"><s:path id="p&#49;"/></s:svg>';
    expect(tree(outline(svg))).toEqual([['s:svg', ['s:path#p1']]]);
  });

  it('容器范围覆盖子元素，选择范围留在容器内部', () => {
    const [root] = outline('<svg>\r\n  <g\r\n    id="box">\r\n    <path/>\r\n  </g>\r\n</svg>');
    expect(root).toMatchObject({
      range: { start: { line: 0 }, end: { line: 5 } },
      children: [{
        name: 'g#box',
        range: { start: { line: 1 }, end: { line: 4 } },
        selectionRange: { start: { line: 1 }, end: { line: 1 } },
        children: [{ name: 'path' }],
      }],
    });
  });

  it('不为其他 XML 根节点提供 SVG 大纲', () => {
    expect(outline('<doc><svg/></doc>')).toEqual([]);
  });
});
