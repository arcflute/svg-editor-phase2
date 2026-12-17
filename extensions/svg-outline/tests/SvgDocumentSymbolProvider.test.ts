import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import type { DocumentSymbol, Position, Range, SymbolKind, TextDocument } from 'vscode';
import { SvgDocumentSymbolProvider } from '../src/SvgDocumentSymbolProvider.js';

// 单元测试只替代宿主 API。解析 XML、构建 children 均走扩展代码。
vi.mock('vscode', () => ({
  SymbolKind: { Module: 1, Namespace: 2, Field: 7 },
  Range: function (start: Position, end: Position) {
    return { start, end };
  },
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
  const document = {
    getText: () => text,
    positionAt(offset: number) {
      if (offset < 0 || offset > text.length) throw new RangeError('文档偏移越界');
      const parts = text.slice(0, offset).split(/\r\n?|\n/);
      return { line: parts.length - 1, character: parts.at(-1)!.length };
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

describe('SVG 大纲源码定位', () => {
  it('同一行的无 id 同名元素各自定位，范围不含相邻标签和空白', () => {
    const [root] = outline('<svg> <rect/><rect/> </svg>');
    expect(root?.children).toMatchObject([
      {
        range: { start: { character: 6 }, end: { character: 13 } },
        selectionRange: { start: { character: 7 }, end: { character: 11 } },
      },
      {
        range: { start: { character: 13 }, end: { character: 20 } },
        selectionRange: { start: { character: 14 }, end: { character: 18 } },
      },
    ]);
  });

  it.each(['\n', '\r\n'])('多行开始标签、嵌套元素和结束标签精确配对，换行 %j', eol => {
    const [root] = outline(['<svg>', '  <g', '    id="组">', '    <path/>', '  </g>  ', '</svg>'].join(eol));
    expect(root?.children[0]).toMatchObject({
      range: { start: { line: 1, character: 2 }, end: { line: 4, character: 6 } },
      selectionRange: { start: { line: 1, character: 3 }, end: { line: 1, character: 4 } },
      children: [{
        range: { start: { line: 3, character: 4 }, end: { line: 3, character: 11 } },
        selectionRange: { start: { line: 3, character: 5 }, end: { line: 3, character: 9 } },
      }],
    });
  });

  it('中文和表情后的标签按 UTF-16 定位，标签名保留命名空间前缀', () => {
    const [root] = outline('<svg xmlns:s="http://www.w3.org/2000/svg">\n<text>开始🚀</text><s:path id="路径"/>\n</svg>');
    expect(root?.children[1]).toMatchObject({
      name: 's:path#路径',
      selectionRange: { start: { line: 1, character: 18 }, end: { line: 1, character: 24 } },
    });
  });

  it('忽略注释与 CDATA 中的同名标签，属性中的大于号不截断范围', () => {
    const before = '\uFEFF<svg><!-- <rect/> --><![CDATA[<rect/>]]>';
    const element = '<rect data-note="a > b &lt; c"/>';
    const [root] = outline(before + element + '</svg>');
    expect(root?.children).toMatchObject([{
      range: { start: { character: before.length }, end: { character: before.length + element.length } },
      selectionRange: { start: { character: before.length + 1 }, end: { character: before.length + 5 } },
    }]);
  });

  it('示例中每个选择范围只包含标签名，且完整范围包住全部子节点', async () => {
    const text = await readFile(new URL('./fixtures/navigation.svg', import.meta.url), 'utf8');
    const lines = text.split('\n');
    const offset = (p: Position) => lines.slice(0, p.line).reduce((n, line) => n + line.length + 1, p.character);
    function verify(symbol: DocumentSymbol, from: number, to: number) {
      const start = offset(symbol.range.start);
      const end = offset(symbol.range.end);
      const a = offset(symbol.selectionRange.start);
      const b = offset(symbol.selectionRange.end);
      expect(start).toBeGreaterThanOrEqual(from);
      expect(end).toBeLessThanOrEqual(to);
      expect(text[start]).toBe('<');
      expect(text[end - 1]).toBe('>');
      expect(a).toBe(start + 1);
      expect(b).toBeLessThan(end);
      expect(text.slice(a, b)).toBe(symbol.name.split('#')[0]);
      for (const child of symbol.children) verify(child, start, end);
    }
    const [root] = outline(text);
    expect(root?.children[0]?.children.map(s => s.name)).toEqual([
      'rect#start', 'text', 'circle#终点', 'rect#left', 'rect#right',
    ]);
    verify(root!, 0, text.length);
  });
});
