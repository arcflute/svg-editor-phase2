import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import type { CancellationToken, DocumentSymbol, Position, Range, SymbolKind, TextDocument } from 'vscode';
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

function editableDocument(text: string) {
  const document = {
    getText: () => text,
    positionAt(offset: number) {
      if (offset < 0 || offset > text.length) throw new RangeError('文档偏移越界');
      const parts = text.slice(0, offset).split(/\r\n?|\n/);
      return { line: parts.length - 1, character: parts.at(-1)!.length };
    },
  };
  return {
    document: document as TextDocument,
    edit(next: string) { text = next; },
  };
}

function outline(text: string) {
  return new SvgDocumentSymbolProvider().provideDocumentSymbols(editableDocument(text).document);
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

describe('SVG 编辑刷新与恢复', () => {
  it('同一文档未保存时改名、换行、增删节点，名称和定位一起更新', async () => {
    const original = await readFile(new URL('./fixtures/editing.svg', import.meta.url), 'utf8');
    const { document, edit } = editableDocument(original);
    const provider = new SvgDocumentSymbolProvider();
    const refresh = () => provider.provideDocumentSymbols(document);
    const first = refresh();
    expect(tree(first)).toEqual([['svg', [['g#scene', ['rect#before']]]]]);

    const renamed = original.replace('before', 'after').replace('    <rect', '\n    <rect');
    edit(renamed);
    expect(refresh()[0]?.children[0]?.children).toMatchObject([{
      name: 'rect#after', selectionRange: { start: { line: 3, character: 5 } },
    }]);
    edit(renamed.replace('</g>', '<circle id="new"/></g>'));
    expect(tree(refresh())).toEqual([['svg', [['g#scene', ['rect#after', 'circle#new']]]]]);
    edit('<svg>\r\n<text>中文🚀</text><circle id="new"/>\r\n</svg>');
    const last = refresh();
    expect(tree(last)).toEqual([['svg', ['text', 'circle#new']]]);
    expect(last[0]?.children[1]?.selectionRange.start).toEqual({ line: 1, character: 18 });
    expect(tree(first)).toEqual([['svg', [['g#scene', ['rect#before']]]]]);
  });

  it.each([
    '',
    '<svg><g><rect/></g></svg',
    '<svg><rect/><path id="',
    '<svg><rect/><g></svg>',
    '<svg><rect/><!--',
    '<svg><rect/></svg>extra',
  ])('残缺或无效的 XML %j 不留下部分节点，修复后立即可用', broken => {
    const { document, edit } = editableDocument('<svg><rect id="old"/></svg>');
    const provider = new SvgDocumentSymbolProvider();
    const refresh = () => provider.provideDocumentSymbols(document);
    expect(tree(refresh())).toEqual([['svg', ['rect#old']]]);
    edit(broken);
    expect(refresh()).toEqual([]);
    edit('<svg><path id="fixed"/></svg>');
    expect(tree(refresh())).toEqual([['svg', ['path#fixed']]]);
  });

  it('同一提供器处理两个文档，临时错误不会影响另一个文档', () => {
    const provider = new SvgDocumentSymbolProvider();
    const a = editableDocument('<svg><g>');
    const b = editableDocument('<svg id="b"/>');
    expect(provider.provideDocumentSymbols(a.document)).toEqual([]);
    expect(tree(provider.provideDocumentSymbols(b.document))).toEqual(['svg#b']);
    a.edit('<svg id="a"/>');
    expect(tree(provider.provideDocumentSymbols(a.document))).toEqual(['svg#a']);
  });

  it('已取消的请求跳过读取，后一次请求仍能显示当前内容', () => {
    const provider = new SvgDocumentSymbolProvider();
    const { document } = editableDocument('<svg/>');
    const read = vi.spyOn(document, 'getText');
    const cancelled = { isCancellationRequested: true } as CancellationToken;
    expect(provider.provideDocumentSymbols(document, cancelled)).toEqual([]);
    expect(read).not.toHaveBeenCalled();
    expect(tree(provider.provideDocumentSymbols(document))).toEqual(['svg']);
  });

  it('仅将 XML 解析错误视作临时空大纲，宿主定位异常仍能被发现', () => {
    const { document } = editableDocument('<svg/>');
    vi.spyOn(document, 'positionAt').mockImplementation(() => { throw new RangeError('偏移错误'); });
    expect(() => new SvgDocumentSymbolProvider().provideDocumentSymbols(document)).toThrow('偏移错误');
  });
});
