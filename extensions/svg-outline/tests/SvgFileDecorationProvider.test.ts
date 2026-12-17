import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SvgFileDecorationProvider } from '../src/SvgFileDecorationProvider.js';

const fixtures = new URL('./fixtures/', import.meta.url);
const provider = new SvgFileDecorationProvider();

function resource(name: string, scheme = 'file') {
  return { scheme, fsPath: fileURLToPath(new URL(name, fixtures)) };
}

describe('SVG 文件标记', () => {
  it.each(['example.svg', 'folder.svg/child.SVG'])('为 %s 加标记且不向父目录传播', async name => {
    const badge = await provider.provideFileDecoration(resource(name));
    expect(badge).toMatchObject({ badge: '[]', propagate: false });
  });

  it.each(['notes.txt', 'folder.svg', 'missing.svg'])('跳过 %s', async name => {
    expect(await provider.provideFileDecoration(resource(name))).toBeUndefined();
  });

  it.each(['untitled', 'git', 'vscode-remote'])('跳过 %s 资源，即使存在同名本地文件', async scheme => {
    const uri = resource('example.svg', scheme);
    expect(await provider.provideFileDecoration(uri)).toBeUndefined();
  });

  it('多次请求标记后保留原文件名和每个字节', async () => {
    const uri = resource('example.svg');
    const names = await readdir(fixtures);
    const bytes = await readFile(uri.fsPath);
    await provider.provideFileDecoration(uri);
    await provider.provideFileDecoration(uri);
    expect(await readdir(fixtures)).toEqual(names);
    expect(await readFile(uri.fsPath)).toEqual(bytes);
  });
});
