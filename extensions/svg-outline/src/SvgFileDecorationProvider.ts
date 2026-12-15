import { stat } from 'node:fs/promises';
import type { FileDecoration, FileDecorationProvider, Uri } from 'vscode';

export class SvgFileDecorationProvider implements FileDecorationProvider {
  async provideFileDecoration(
    uri: Pick<Uri, 'scheme' | 'fsPath'>,
  ): Promise<FileDecoration | undefined> {
    if (uri.scheme !== 'file' || !uri.fsPath.toLowerCase().endsWith('.svg')) {
      return undefined;
    }

    // 目录也可以用 .svg 结尾，只在确认是文件后显示标记。
    try {
      const entry = await stat(uri.fsPath);
      if (!entry.isFile()) return undefined;
    } catch {
      // 刷新期间文件可能已被移走，或当前用户无法读取它的状态。
      return undefined;
    }

    return { badge: '[]', tooltip: 'SVG 文件', propagate: false };
  }
}
